// STRESS / FAILURE INJECTION: sistem harus TETAP HIDUP saat komponen
// individual rusak — plugin macet, plugin melempar, task reject telat,
// dan storage gagal tulis. Tidak satu pun boleh menjatuhkan proses.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { MessageQueue } from '../../src/core/message-queue.js';
import { PluginRegistry } from '../../src/core/plugin-runtime.js';
import { JsonStore } from '../../src/infrastructure/storage/json-store.js';

// Rejection telat = calon unhandledRejection; di test ini harus menjatuhkan
// test runner, bukan senyap.
let unhandled = null;
const onUnhandled = (err) => (unhandled = err);
process.on('unhandledRejection', onUnhandled);
test.after(() => process.off('unhandledRejection', onUnhandled));

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

test('plugin macet + plugin melempar: registry tetap hidup, health mencatat', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'shiro-inject-'));
  fs.writeFileSync(
    path.join(dir, 'macet.js'),
    "export default function h() { return new Promise(() => {}); }\nh.command = ['macet'];",
  );
  fs.writeFileSync(
    path.join(dir, 'lempar.js'),
    "export default async function h() { throw new Error('boom'); }\nh.command = ['lempar'];",
  );
  fs.writeFileSync(
    path.join(dir, 'sehat.js'),
    "export default async function h(m, ctx) { await ctx.reply('ok'); }\nh.command = ['sehat'];",
  );
  const reg = new PluginRegistry({ dir, scanIntervalMs: 0, execTimeoutMs: 40 });
  await reg.refresh({ force: true });
  assert.equal(reg.list().length, 3);

  const replies = [];
  const ctx = { reply: async (t) => replies.push(t) };
  assert.equal(await reg.handle({}, 'macet', ctx), true);
  assert.equal(await reg.handle({}, 'lempar', ctx), true);
  assert.equal(await reg.handle({}, 'sehat', ctx), true);
  assert.deepEqual(replies, ['ok'], 'plugin sehat tetap jalan setelah sesamanya rusak');

  const health = reg.health();
  assert.equal(health.length, 3);
});

test('task queue reject SETELAH timeout: tidak jadi unhandledRejection, antrean lanjut', async () => {
  const q = new MessageQueue({ concurrency: 1, taskTimeoutMs: 20 });
  const macet = q.enqueue({
    chatId: 'c',
    run: () => new Promise((_, reject) => setTimeout(() => reject(new Error('telat')), 60)),
  });
  const hasil = await macet.promise;
  assert.equal(hasil.status, 'timeout');

  const setelah = q.enqueue({ chatId: 'c', run: () => 'ok' });
  assert.equal((await setelah.promise).status, 'done');

  await wait(120); // beri kesempatan rejection telat muncul
  assert.equal(unhandled, null, `unhandledRejection bocor: ${unhandled}`);
});

test('storage gagal tulis (direktori read-only): error jelas, proses hidup, pulih setelah izin normal', (t) => {
  if (process.getuid?.() === 0) {
    t.skip('root mengabaikan izin file — injeksi EACCES tidak valid');
    return;
  }
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'shiro-inject-db-'));
  const file = path.join(dir, 'db.json');
  const store = new JsonStore({ file });
  store.load();
  store.write({ v: 1 });

  fs.chmodSync(dir, 0o500); // read+execute, tanpa tulis → rename/write EACCES
  try {
    assert.throws(() => store.write({ v: 2 }));
    // Proses tidak mati; store masih bisa membaca data terakhir yang sehat.
    assert.deepEqual(JSON.parse(fs.readFileSync(file, 'utf8')), { v: 1 });
  } finally {
    fs.chmodSync(dir, 0o700);
  }

  // Setelah izin pulih, tulis berikutnya sukses.
  store.write({ v: 3 });
  assert.deepEqual(JSON.parse(fs.readFileSync(file, 'utf8')), { v: 3 });
});