// Test message queue: urutan per-chat, batas concurrency, bound per chat
// (buang terlama), timeout membebaskan slot, kegagalan tidak memblokir,
// fairness round-robin, dan statistik.
import test from 'node:test';
import assert from 'node:assert/strict';
import { MessageQueue } from '../../src/core/message-queue.js';

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

test('pesan dalam satu chat dieksekusi berurutan (FIFO)', async () => {
  const q = new MessageQueue({ concurrency: 4 });
  const urutan = [];
  const tasks = [];
  for (let i = 0; i < 5; i++) {
    tasks.push(
      q.enqueue({
        chatId: 'chatA',
        id: `m${i}`,
        run: async () => {
          urutan.push(i);
          await wait(5);
        },
      }),
    );
  }
  await Promise.all(tasks.map((t) => t.promise));
  assert.deepEqual(urutan, [0, 1, 2, 3, 4]);
});

test('concurrency global tidak terlampaui', async () => {
  const q = new MessageQueue({ concurrency: 2 });
  let aktif = 0;
  let maks = 0;
  const tasks = [];
  for (let i = 0; i < 8; i++) {
    tasks.push(
      q.enqueue({
        chatId: `chat${i}`, // chat berbeda → boleh paralel
        run: async () => {
          aktif++;
          maks = Math.max(maks, aktif);
          await wait(10);
          aktif--;
        },
      }),
    );
  }
  await Promise.all(tasks.map((t) => t.promise));
  assert.ok(maks <= 2, `concurrency jebol: maks ${maks}`);
});

test('antrean per chat terbatas — task terlama dibuang saat flood', async () => {
  const q = new MessageQueue({ concurrency: 1, perChatLimit: 3 });
  const mulai = [];
  // Task pertama menahan slot; sisanya menumpuk di antrean chat yang sama.
  const blocker = q.enqueue({
    chatId: 'flood',
    run: () => wait(60),
  });
  const tasks = [];
  for (let i = 0; i < 6; i++) {
    tasks.push(
      q.enqueue({
        chatId: 'flood',
        id: `m${i}`,
        run: async () => {
          mulai.push(i);
        },
      }),
    );
  }
  await blocker.promise;
  await Promise.all(tasks.map((t) => t.promise));
  // 6 task masuk antrean limit 3 → hanya 3 terakhir yang survive, terlama dibuang.
  assert.equal(q.getStats().dropped, 3);
  assert.deepEqual(mulai.sort((a, b) => a - b), [3, 4, 5]);
});

test('task timeout membebaskan slot dan status timeout tercatat', async () => {
  const q = new MessageQueue({ concurrency: 1, taskTimeoutMs: 30 });
  const macet = q.enqueue({ chatId: 'c', run: () => wait(5000) });
  const hasil = await macet.promise;
  assert.equal(hasil.status, 'timeout');
  assert.equal(q.getStats().timedOut, 1);

  // Slot harus bebas untuk task berikutnya.
  const setelah = q.enqueue({ chatId: 'c', run: () => 'ok' });
  assert.equal((await setelah.promise).status, 'done');
});

test('task gagal tidak memblokir antrean — status failed, antrean lanjut', async () => {
  const q = new MessageQueue({ concurrency: 1 });
  const gagal = q.enqueue({
    chatId: 'c',
    run: () => {
      throw new Error('boom');
    },
  });
  const setelah = q.enqueue({ chatId: 'c', run: () => 'ok' });
  const [r1, r2] = await Promise.all([gagal.promise, setelah.promise]);
  assert.equal(r1.status, 'failed');
  assert.ok(r1.error instanceof Error);
  assert.equal(r2.status, 'done');
  assert.equal(q.getStats().failed, 1);
});

test('rejection telat setelah timeout tidak jadi unhandledRejection', async () => {
  const q = new MessageQueue({ concurrency: 1, taskTimeoutMs: 20 });
  const task = q.enqueue({
    chatId: 'c',
    run: () =>
      new Promise((_, reject) => setTimeout(() => reject(new Error('telat')), 60)),
  });
  const hasil = await task.promise;
  assert.equal(hasil.status, 'timeout');
  await wait(100); // biarkan rejection telat muncul — test akan gagal kalau tidak tertangkap
});

test('fairness: chat yang flood tidak membuat chat lain kelaparan', async () => {
  const q = new MessageQueue({ concurrency: 1, perChatLimit: 50 });
  const dieksekusi = [];
  const blocker = q.enqueue({ chatId: 'busy', run: () => wait(40) });

  // Flood chat 'busy' 10 pesan, lalu 1 pesan chat 'sepi'.
  const flood = [];
  for (let i = 0; i < 10; i++) {
    flood.push(
      q.enqueue({ chatId: 'busy', run: async () => dieksekusi.push('busy') }),
    );
  }
  const sepi = q.enqueue({
    chatId: 'sepi',
    run: async () => dieksekusi.push('sepi'),
  });

  await blocker.promise;
  await Promise.all([...flood, sepi].map((t) => t.promise));
  // 'sepi' boleh muncul setelah maksimal beberapa task 'busy', bukan setelah 10.
  assert.ok(dieksekusi.includes('sepi'));
  assert.ok(dieksekusi.indexOf('sepi') < 8, `sepi terlambat: ${dieksekusi.join(',')}`);
});

test('stop() membuang antrean dan menerima enqueue baru sebagai dropped', async () => {
  const q = new MessageQueue({ concurrency: 1 });
  const blocker = q.enqueue({ chatId: 'c', run: () => wait(30) });
  const antre = q.enqueue({ chatId: 'c', run: () => 'never' });
  q.stop();
  assert.equal((await antre.promise).status, 'dropped');
  const baru = q.enqueue({ chatId: 'c', run: () => 'never' });
  assert.equal((await baru.promise).status, 'dropped');
  await blocker.promise;
});

test('getStats menghitung enqueued/processed dengan benar', async () => {
  const q = new MessageQueue({ concurrency: 2 });
  const tasks = [
    q.enqueue({ chatId: 'a', run: () => 1 }),
    q.enqueue({ chatId: 'b', run: () => 2 }),
  ];
  await Promise.all(tasks.map((t) => t.promise));
  const s = q.getStats();
  assert.equal(s.enqueued, 2);
  assert.equal(s.processed, 2);
  assert.equal(s.pending, 0);
  assert.equal(s.active, 0);
});