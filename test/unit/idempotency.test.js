// Test idempotency store: klaim sekali, replay tertolak, persisten lintas
// "restart" (reload modul), sweep kedaluwarsa.
import test from 'node:test';
import assert from 'node:assert/strict';
import { importWithTestData } from '../helper.js';

// SHIRO_DATA_DIR diset helper sebelum import — data uji terisolasi di direktori temp.
const { idempotency } = await importWithTestData(['src/lib/idempotency.js']);

test('klaim pertama berhasil, klaim kedua ditolak', () => {
  const key = 'chat1:MSG-1';
  assert.equal(idempotency.claimOperation(key), true);
  assert.equal(idempotency.claimOperation(key), false);
});

test('key berbeda saling bebas', () => {
  assert.equal(idempotency.claimOperation('chat2:MSG-9'), true);
  assert.equal(idempotency.claimOperation('chat2:MSG-9'), false);
  assert.equal(idempotency.claimOperation('chat3:MSG-9'), true);
});

test('key kosong tidak pernah bisa diklaim', () => {
  assert.equal(idempotency.claimOperation(''), false);
  assert.equal(idempotency.claimOperation(null), false);
});

test('state persisten ke disk — reload modul membaca kembali kunci', async () => {
  idempotency.claimOperation('persist:MSG-1');

  // Simulasi restart: import ulang modul dengan query berbeda (module baru,
  // direktori data sama).
  const { pathToFileURL } = await import('node:url');
  const { join, dirname } = await import('node:path');
  const fresh = await import(
    pathToFileURL(join(dirname(new URL(import.meta.url).pathname), '..', '..', 'src', 'lib', 'idempotency.js'))
      .href + '?restart=1'
  );
  assert.equal(fresh.claimOperation('persist:MSG-1'), false);
  assert.equal(fresh.claimOperation('persist:MSG-2'), true);
});

test('sweep tidak menghapus kunci yang masih hidup', () => {
  idempotency.claimOperation('hidup:MSG-1');
  const removed = idempotency.sweepIdempotency();
  assert.equal(removed, 0);
  assert.equal(idempotency.claimOperation('hidup:MSG-1'), false);
});