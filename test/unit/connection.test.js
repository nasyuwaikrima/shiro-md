// Test connection monitor: transisi state machine, transisi invalid diabaikan,
// counter reconnect + reset pasca-online stabil, watchdog degraded, fatal stop.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ConnectionMonitor, ConnState } from '../../src/core/connection.js';

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

test('siklus normal: idle → connecting → online → reconnecting → online', () => {
  const m = new ConnectionMonitor();
  assert.equal(m.state, ConnState.IDLE);
  m.markConnecting();
  assert.equal(m.state, ConnState.CONNECTING);
  m.markOnline();
  assert.equal(m.state, ConnState.ONLINE);
  m.markDisconnected(408);
  assert.equal(m.state, ConnState.RECONNECTING);
  m.markOnline();
  assert.equal(m.state, ConnState.ONLINE);
  assert.equal(m.stats().reconnects, 1);
});

test('transisi invalid diabaikan — state tidak korup', () => {
  const m = new ConnectionMonitor();
  // idle → online tanpa connecting tidak diizinkan.
  m.markOnline();
  assert.equal(m.state, ConnState.IDLE);
  // stopped tidak punya transisi keluar.
  m.markStopped();
  m.markConnecting();
  m.markOnline();
  assert.equal(m.state, ConnState.STOPPED);
});

test('close berulang tanpa online tidak menggandakan counter', () => {
  const m = new ConnectionMonitor();
  m.markConnecting();
  m.markOnline();
  m.markDisconnected(408);
  m.markDisconnected(500); // reconnecting → reconnecting (retry)
  m.markDisconnected(503);
  assert.equal(m.state, ConnState.RECONNECTING);
  m.markOnline();
  assert.equal(m.stats().reconnects, 1, 'satu incident = satu reconnect');
});

test('counter reset setelah online stabil, lalu hitung incident baru', async () => {
  const m = new ConnectionMonitor({ stableMs: 30 });
  m.markConnecting();
  m.markOnline();
  m.markDisconnected(408);
  m.markOnline();
  assert.equal(m.stats().reconnects, 1);

  await wait(50); // online stabil > stableMs
  m.markDisconnected(408);
  m.markOnline();
  assert.equal(m.stats().reconnects, 1, 'incident baru mulai dari 1, bukan 2');
});

test('fatal stop: state fatal, transisi lain dikecualikan stopped', () => {
  const m = new ConnectionMonitor();
  m.markConnecting();
  m.markOnline();
  m.markDisconnected(401, { fatal: true, reason: 'loggedOut' });
  assert.equal(m.state, ConnState.FATAL);
  assert.equal(m.stats().fatalReason, 'loggedOut');
  m.markOnline(); // diabaikan
  assert.equal(m.state, ConnState.FATAL);
  m.markStopped();
  assert.equal(m.state, ConnState.STOPPED);
});

test('watchdog: degraded setelah grace period, hook terpanggil, pulih saat online', async () => {
  let hookCalls = 0;
  const m = new ConnectionMonitor({ watchdogMs: 20 });
  m.setDegradeHook(() => hookCalls++);
  m.markConnecting();
  m.markOnline();
  m.markDisconnected(408);
  assert.equal(m.stats().degraded, false);

  await wait(50);
  assert.equal(m.stats().degraded, true);
  assert.equal(hookCalls, 1);

  m.markOnline();
  assert.equal(m.stats().degraded, false);
  assert.equal(hookCalls, 1, 'hook tidak terpanggil ulang setelah pulih');
});

test('watchdog tidak menyala untuk close fatal', async () => {
  let hookCalls = 0;
  const m = new ConnectionMonitor({ watchdogMs: 20 });
  m.setDegradeHook(() => hookCalls++);
  m.markConnecting();
  m.markDisconnected(440, { fatal: true });
  await wait(50);
  assert.equal(hookCalls, 0);
  assert.equal(m.stats().degraded, false);
});

test('stats membawa konteks diagnostik & history terbatas', () => {
  const m = new ConnectionMonitor({ historyLimit: 5 });
  m.markConnecting();
  m.markOnline();
  m.markDisconnected(515);
  m.markOnline();

  const s = m.stats();
  assert.equal(s.state, ConnState.ONLINE);
  assert.equal(s.reconnects, 1);
  assert.equal(s.lastDisconnectCode, 515);
  assert.ok((s.lastOnlineAt ?? 0) > 0);
  assert.ok((s.onlineSinceMs ?? 0) >= 0);

  const h = m.history();
  assert.ok(h.length <= 5, `history harus dibatasi: ${h.length}`);
  assert.equal(h.at(-1).to, ConnState.ONLINE);
});