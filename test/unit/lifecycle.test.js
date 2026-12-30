// Test lifecycle manager: urutan cleanup LIFO, isolasi cleanup gagal,
// timeout cleanup macet, state transisi. shutdown() tidak diuji langsung
// (memanggil process.exit) — runShutdown() adalah intinya.
import test from 'node:test';
import assert from 'node:assert/strict';

process.env.SHIRO_LOG_DIR = '/tmp/shiro-lifecycle-test-logs';
process.env.SHIRO_CLEANUP_TIMEOUT_MS = '300';

const {
  runtime,
  markRunning,
  onShutdown,
  runShutdown,
  __resetForTests,
} = await import('../../src/core/lifecycle.js');

test('markRunning menetapkan state running', () => {
  markRunning();
  assert.equal(runtime.state, 'running');
});

test('cleanup berjalan LIFO dan state menjadi stopped', async () => {
  __resetForTests();
  const urutan = [];
  onShutdown(() => urutan.push('a'), 'a');
  onShutdown(() => urutan.push('b'), 'b');
  onShutdown(() => urutan.push('c'), 'c');

  await runShutdown();

  assert.deepEqual(urutan, ['c', 'b', 'a']);
  assert.equal(runtime.state, 'stopped');
});

test('cleanup yang melempar tidak menahan cleanup lain', async () => {
  __resetForTests();
  let tercapai = false;
  onShutdown(() => {
    tercapai = true;
  }, 'setelah-gagal');
  onShutdown(() => {
    throw new Error('cleanup boom');
  }, 'gagal');

  await runShutdown();
  assert.ok(tercapai);
  assert.equal(runtime.state, 'stopped');
});

test('cleanup macet diputus timeout, shutdown tetap selesai', async () => {
  __resetForTests();
  onShutdown(() => new Promise(() => {}), 'macet');
  const mulai = Date.now();
  await runShutdown();
  assert.ok(Date.now() - mulai < 2000, 'harus putus di timeout, bukan selamanya');
});

test('runShutdown idempoten — panggilan kedua no-op', async () => {
  __resetForTests();
  let kali = 0;
  onShutdown(() => kali++, 'sekali');
  await runShutdown();
  await runShutdown();
  assert.equal(kali, 1);
});

test('unregister membatalkan cleanup yang belum jalan', async () => {
  __resetForTests();
  let dipanggil = false;
  const batal = onShutdown(() => (dipanggil = true), 'batal');
  batal();
  await runShutdown();
  assert.equal(dipanggil, false);
});

test('onShutdown menolak bukan function', () => {
  assert.throws(() => onShutdown('bukan-fn'), TypeError);
});