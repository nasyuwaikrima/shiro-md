// Test timer Pomodoro & stopwatch: sesi per chat, fase otomatis fokus →
// istirahat → selesai, formatDurasi, dan command premium .pomodoro/.stopwatch.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { importWithTestData } from '../helper.js';

const { pomodoro: lib, utility } = await importWithTestData([
  'src/lib/pomodoro.js',
  'src/commands/utility.js',
]);

const CHAT = '62810@s.whatsapp.net';

test('formatDurasi: jam/menit/detik dengan nol dibuang', () => {
  assert.equal(lib.formatDurasi(0), '0 detik');
  assert.equal(lib.formatDurasi(59_000), '59 detik');
  assert.equal(lib.formatDurasi(60_000), '1 menit');
  assert.equal(lib.formatDurasi(90_000), '1 menit 30 detik');
  assert.equal(lib.formatDurasi(3_900_000), '1 jam 5 menit');
  assert.equal(lib.formatDurasi(3_910_000), '1 jam 5 menit 10 detik');
});

test('startPomodoro/getPomodoro: fase maju otomatis lalu selesai', () => {
  const t0 = Date.UTC(2027, 0, 1, 8, 0, 0);
  const s = lib.startPomodoro(CHAT, { focusMin: 25, breakMin: 5, now: t0 });
  assert.equal(s.phase, 'fokus');
  assert.equal(s.endsAt, t0 + 25 * 60_000);

  const jalan = lib.getPomodoro(CHAT, t0 + 10 * 60_000);
  assert.equal(jalan.phase, 'fokus');
  assert.equal(jalan.sisaMs, 15 * 60_000);
  assert.equal(jalan.done, false);

  const akhirFokus = lib.getPomodoro(CHAT, t0 + 25 * 60_000);
  assert.equal(akhirFokus.phase, 'istirahat');
  assert.equal(akhirFokus.faseBaru, true);
  assert.equal(akhirFokus.sisaMs, 5 * 60_000);

  const istirahat = lib.getPomodoro(CHAT, t0 + 27 * 60_000);
  assert.equal(istirahat.phase, 'istirahat');
  assert.equal(istirahat.sisaMs, 3 * 60_000);

  const selesai = lib.getPomodoro(CHAT, t0 + 30 * 60_000);
  assert.equal(selesai.done, true);
  assert.equal(lib.getPomodoro(CHAT, t0 + 31 * 60_000), null);
});

test('startPomodoro: validasi rentang dan timpa sesi lama', () => {
  const t0 = Date.UTC(2027, 0, 1, 9, 0, 0);
  lib.startPomodoro(CHAT, { focusMin: 25, breakMin: 5, now: t0 });
  const baru = lib.startPomodoro(CHAT, { focusMin: 10, breakMin: 2, now: t0 });
  assert.equal(baru.focusMin, 10);
  assert.equal(lib.getPomodoro(CHAT, t0).focusMin, 10);

  assert.throws(
    () => lib.startPomodoro(CHAT, { focusMin: 0 }),
    /Durasi fokus harus angka 1-120 menit/,
  );
  assert.throws(
    () => lib.startPomodoro(CHAT, { focusMin: 121 }),
    /Durasi fokus harus angka 1-120 menit/,
  );
  assert.throws(
    () => lib.startPomodoro(CHAT, { breakMin: 31 }),
    /Durasi istirahat harus angka 1-30 menit/,
  );
  lib.stopPomodoro(CHAT);
  assert.equal(lib.getPomodoro(CHAT, t0), null);
  assert.equal(lib.stopPomodoro(CHAT), null);
});

test('stopwatch: mulai, berjalan, stop dengan hasil, dan batal', () => {
  const t0 = Date.UTC(2027, 0, 1, 10, 0, 0);
  const s = lib.startStopwatch(CHAT, { now: t0 });
  assert.equal(s.startedAt, t0);

  const jalan = lib.getStopwatch(CHAT, t0 + 65_000);
  assert.equal(jalan.elapsedMs, 65_000);

  const hasil = lib.stopStopwatch(CHAT, t0 + 125_000);
  assert.equal(hasil.elapsedMs, 125_000);
  assert.equal(lib.getStopwatch(CHAT, t0 + 130_000), null);
  assert.equal(lib.stopStopwatch(CHAT, t0), null);

  lib.startStopwatch(CHAT, { now: t0 });
  lib.stopStopwatch(CHAT, t0);
  assert.equal(lib.getStopwatch(CHAT, t0 + 1000), null);
});

function ctxTimer(text, overrides = {}) {
  const sent = {
    reply: /** @type {string[]} */ ([]),
    premium: /** @type {string[]} */ ([]),
  };
  const trimmed = String(text).trim();
  const head = trimmed.match(/^(\S+)(?:\s+([\s\S]*))?$/);
  const rest = head?.[2] || '';
  const parts = rest ? rest.split(/\s+/).filter(Boolean) : [];
  const ctx = {
    m: { chat: CHAT, sender: '6281@s.whatsapp.net', key: { id: 'x' } },
    sock: { sendMessage: async () => ({}) },
    text: rest,
    args: parts,
    command: (head?.[1] || '').toLowerCase(),
    isPremium: true,
    isOwner: false,
    reply: async (t) => sent.reply.push(t),
    alert: {
      card: async () => ({}),
      premiumAlert: async (t) => sent.premium.push(t),
    },
    ...overrides,
  };
  return { ctx, sent };
}

test('pomodoro/stopwatch: pengguna free ditolak dengan promo premium', async () => {
  for (const cmd of ['pomodoro mulai', 'stopwatch mulai', 'pomodoro', 'stopwatch']) {
    const { ctx, sent } = ctxTimer(cmd, { isPremium: false });
    await utility.handle(ctx);
    assert.equal(sent.premium.length, 1, cmd);
    assert.match(sent.premium[0], /premium/i);
    assert.equal(sent.reply.length, 0, cmd);
  }
});

test('.pomodoro: mulai, status, bentrok, stop, dan validasi', async () => {
  const mulai = ctxTimer('pomodoro mulai');
  await utility.handle(mulai.ctx);
  assert.match(mulai.sent.reply[0], /🍅 \*Pomodoro dimulai\*/);
  assert.ok(mulai.sent.reply[0].includes('Fokus     : 25 menit'));
  assert.ok(mulai.sent.reply[0].includes('Istirahat : 5 menit'));

  const bentrok = ctxTimer('pomodoro mulai 10');
  await utility.handle(bentrok.ctx);
  assert.match(bentrok.sent.reply[0], /Pomodoro masih jalan/);
  assert.match(bentrok.sent.reply[0], /\.pomodoro stop/);

  const status = ctxTimer('pomodoro status');
  await utility.handle(status.ctx);
  assert.match(status.sent.reply[0], /🍅 \*Pomodoro\*/);
  assert.match(status.sent.reply[0], /Faze|Fokus/);

  const kustom = ctxTimer('pomodoro mulai 10 2');
  lib.stopPomodoro(CHAT);
  await utility.handle(kustom.ctx);
  assert.ok(kustom.sent.reply[0].includes('Fokus     : 10 menit'));
  assert.ok(kustom.sent.reply[0].includes('Istirahat : 2 menit'));

  const salah = ctxTimer('pomodoro mulai 500');
  lib.stopPomodoro(CHAT);
  await utility.handle(salah.ctx);
  assert.match(salah.sent.reply[0], /❌ Durasi fokus harus angka 1-120 menit/);

  const mulaiLagi = ctxTimer('pomodoro mulai');
  await utility.handle(mulaiLagi.ctx);
  assert.match(mulaiLagi.sent.reply[0], /🍅 \*Pomodoro dimulai\*/);

  const stop = ctxTimer('pomodoro stop');
  await utility.handle(stop.ctx);
  assert.match(stop.sent.reply[0], /dihentikan/);

  const stopLagi = ctxTimer('pomodoro stop');
  await utility.handle(stopLagi.ctx);
  assert.match(stopLagi.sent.reply[0], /Tidak ada pomodoro aktif/);

  const kosong = ctxTimer('pomodoro status');
  await utility.handle(kosong.ctx);
  assert.match(kosong.sent.reply[0], /Tidak ada pomodoro aktif/);

  const bantuan = ctxTimer('pomodoro');
  await utility.handle(bantuan.ctx);
  assert.match(bantuan.sent.reply[0], /Format:/);
  assert.match(bantuan.sent.reply[0], /\.pomodoro mulai \[fokus/);
});

test('.stopwatch: mulai, status, stop, batal, dan validasi', async () => {
  const mulai = ctxTimer('stopwatch mulai');
  await utility.handle(mulai.ctx);
  assert.match(mulai.sent.reply[0], /⏱️ \*Stopwatch dimulai\./);

  const bentrok = ctxTimer('stopwatch mulai');
  await utility.handle(bentrok.ctx);
  assert.match(bentrok.sent.reply[0], /Stopwatch masih jalan/);

  const status = ctxTimer('stopwatch status');
  await utility.handle(status.ctx);
  assert.match(status.sent.reply[0], /Berjalan: /);

  const stop = ctxTimer('stopwatch stop');
  await utility.handle(stop.ctx);
  assert.match(stop.sent.reply[0], /⏱️ \*Hasil Stopwatch\*/);
  assert.match(stop.sent.reply[0], /Durasi: /);

  const stopLagi = ctxTimer('stopwatch stop');
  await utility.handle(stopLagi.ctx);
  assert.match(stopLagi.sent.reply[0], /Tidak ada stopwatch aktif/);

  lib.startStopwatch(CHAT, { now: Date.now() });
  const batal = ctxTimer('stopwatch batal');
  await utility.handle(batal.ctx);
  assert.match(batal.sent.reply[0], /dibatalkan/);

  const batalLagi = ctxTimer('stopwatch batal');
  await utility.handle(batalLagi.ctx);
  assert.match(batalLagi.sent.reply[0], /Tidak ada stopwatch aktif/);

  const bantuan = ctxTimer('stopwatch');
  await utility.handle(bantuan.ctx);
  assert.match(bantuan.sent.reply[0], /Format:/);
  assert.match(bantuan.sent.reply[0], /\.stopwatch mulai/);
});
