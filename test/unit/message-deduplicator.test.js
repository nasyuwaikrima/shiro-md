// Test deduplication pesan: kunci pertama lolos, kedua tertahan, TTL
// berakhir lalu bisa lagi, cap memori eviction terlama.
import test from 'node:test';
import assert from 'node:assert/strict';
import { MessageDeduplicator } from '../../src/core/message-deduplicator.js';

test('key pertama bukan duplikat, key kedua duplikat', () => {
  const d = new MessageDeduplicator();
  assert.equal(d.isDuplicate('chat1:m1'), false);
  assert.equal(d.isDuplicate('chat1:m1'), true);
  assert.equal(d.isDuplicate('chat1:m2'), false);
});

test('key kosong tidak pernah dianggap duplikat', () => {
  const d = new MessageDeduplicator();
  assert.equal(d.isDuplicate(''), false);
  assert.equal(d.isDuplicate(null), false);
});

test('setelah TTL lewat, key yang sama boleh masuk lagi', async () => {
  const d = new MessageDeduplicator({ ttlMs: 30, purgeIntervalMs: 10 });
  assert.equal(d.isDuplicate('chat:m1'), false);
  assert.equal(d.isDuplicate('chat:m1'), true);
  await new Promise((r) => setTimeout(r, 50));
  assert.equal(d.isDuplicate('chat:m1'), false);
});

test('cap maxKeys evicts entri terlama — memori terikat', () => {
  const d = new MessageDeduplicator({ maxKeys: 3 });
  d.isDuplicate('a');
  d.isDuplicate('b');
  d.isDuplicate('c');
  d.isDuplicate('d'); // evict 'a'
  assert.equal(d.size, 3);
  assert.equal(d.isDuplicate('a'), false); // 'a' sudah terlempar → fresh
});

test('clear mengosongkan state', () => {
  const d = new MessageDeduplicator();
  d.isDuplicate('x');
  d.clear();
  assert.equal(d.size, 0);
  assert.equal(d.isDuplicate('x'), false);
});