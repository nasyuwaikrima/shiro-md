// STRESS: flood pesan massal — antrean tetap bounded, statistik konsisten,
// dedupe memori terikat, dan seluruh task selesai tanpa bocor.
import test from 'node:test';
import assert from 'node:assert/strict';
import { MessageQueue } from '../../src/core/message-queue.js';
import { MessageDeduplicator } from '../../src/core/message-deduplicator.js';

const tick = () => new Promise((r) => setImmediate(r));

test('5000 pesan / 50 chat: semua task selesai, statistik konsisten', async () => {
  const q = new MessageQueue({ concurrency: 8, perChatLimit: 50, taskTimeoutMs: 30_000 });
  let selesai = 0;
  const tasks = [];
  const mulai = Date.now();

  for (let chat = 0; chat < 50; chat++) {
    for (let i = 0; i < 100; i++) {
      tasks.push(
        q.enqueue({
          chatId: `chat-${chat}`,
          id: `m-${chat}-${i}`,
          run: async () => {
            selesai++;
            await tick();
          },
        }),
      );
    }
  }

  const hasil = await Promise.all(tasks.map((t) => t.promise));
  const s = q.getStats();

  assert.equal(s.enqueued, 5000);
  assert.equal(selesai + s.dropped + s.failed + s.timedOut, 5000, 'semua task harus punya nasib');
  assert.equal(s.pending, 0);
  assert.equal(s.active, 0);
  assert.equal(hasil.every((h) => h.status === 'done' || h.status === 'dropped'), true);
  assert.ok(Date.now() - mulai < 30_000, 'flood harus tuntas cepat');
});

test('antrean per chat tetap di batas saat flood satu chat', async () => {
  const q = new MessageQueue({ concurrency: 1, perChatLimit: 10 });
  const blocker = q.enqueue({ chatId: 'panas', run: () => new Promise((r) => setTimeout(r, 30)) });
  const tasks = [];
  for (let i = 0; i < 500; i++) {
    tasks.push(q.enqueue({ chatId: 'panas', id: `m${i}`, run: async () => {} }));
  }
  await blocker.promise;
  await Promise.all(tasks.map((t) => t.promise));
  const s = q.getStats();
  assert.ok(s.dropped >= 500 - 10 - 8, `drop harus mendekati kelebihan limit: ${s.dropped}`);
  assert.equal(s.pending, 0);
});

test('dedupe 20 ribu key: memori terikat cap, duplikat recent tetap tertahan', () => {
  const d = new MessageDeduplicator({ maxKeys: 2000, purgeIntervalMs: 0 });
  for (let i = 0; i < 20_000; i++) d.isDuplicate(`chat:${i}`);
  assert.ok(d.size <= 2000, `size harus <= cap: ${d.size}`);
  // Key terakhir masih tercatat → redelivery baru tertahan.
  assert.equal(d.isDuplicate('chat:19999'), true);
});