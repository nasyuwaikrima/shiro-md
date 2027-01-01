// Test pengingat berulang & mood tracker: runDue (sekali/berulang/TTL),
// preset kesehatan, mood harian + streak, dan command premium.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { importWithTestData } from '../helper.js';

const { pengingat, mood, utility } = await importWithTestData([
  'src/lib/pengingat.js',
  'src/lib/mood.js',
  'src/commands/utility.js',
]);

const CHAT = '62810@s.whatsapp.net';
const USER = '62810@s.whatsapp.net';
const MENIT = 60_000;

test('tambahPengingat: sekali jalan, berulang, batas per chat, validasi', () => {
  const t0 = Date.UTC(2027, 0, 1, 8, 0, 0);
  pengingat.hapusPengingat(CHAT, null);
  pengingat.hapusPengingat(CHAT, null);
  const rec = pengingat.tambahPengingat({
    chat: CHAT, userId: USER, teks: 'minum obat', intervalMenit: 30, berulang: true, now: t0,
  });
  assert.equal(rec.intervalMs, 30 * MENIT);
  assert.equal(rec.nextAt, t0 + 30 * MENIT);
  assert.match(rec.id, /^rem-/);

  const sekali = pengingat.tambahPengingat({
    chat: CHAT, userId: USER, teks: 'angkat jemuran', intervalMenit: 5, now: t0,
  });
  assert.equal(sekali.intervalMs, null);

  assert.throws(
    () => pengingat.tambahPengingat({ chat: CHAT, userId: USER, teks: 'x', intervalMenit: 0, now: t0 }),
    /Interval harus angka 1-10080/,
  );
  assert.throws(
    () => pengingat.tambahPengingat({ chat: CHAT, userId: USER, teks: '', intervalMenit: 10, now: t0 }),
    /Teks pengingat wajib/,
  );

  for (let i = 0; i < 8; i++) {
    pengingat.tambahPengingat({
      chat: CHAT, userId: USER, teks: `tugas ${i}`, intervalMenit: 60, now: t0,
    });
  }
  assert.throws(
    () => pengingat.tambahPengingat({ chat: CHAT, userId: USER, teks: 'lebih', intervalMenit: 60, now: t0 }),
    /Maksimal 10 pengingat/,
  );
  pengingat.hapusPengingat(CHAT, null);
});

test('runDuePengingat: sekali jalan terhapus, berulang maju jadwal', () => {
  pengingat.hapusPengingat(CHAT, null);
  const t0 = Date.UTC(2027, 0, 1, 9, 0, 0);
  pengingat.tambahPengingat({ chat: CHAT, userId: USER, teks: 'sekali', intervalMenit: 10, now: t0 });
  pengingat.tambahPengingat({ chat: CHAT, userId: USER, teks: 'tiap jam', intervalMenit: 60, berulang: true, now: t0 });

  assert.equal(pengingat.runDuePengingat(t0 + 5 * MENIT).length, 0);

  const due = pengingat.runDuePengingat(t0 + 10 * MENIT + 1000);
  assert.equal(due.length, 1);
  assert.ok(due[0].teks === 'sekali' && !due[0].berulang);

  // Sekali jalan sudah hilang, berulang masih menunggu +60 menit.
  const tersisa = pengingat.listPengingat(CHAT, t0 + 11 * MENIT);
  assert.equal(tersisa.length, 1);
  assert.equal(tersisa[0].teks, 'tiap jam');
  assert.equal(tersisa[0].nextAt, t0 + 60 * MENIT);

  const dueLagi = pengingat.runDuePengingat(t0 + 61 * MENIT + 2000);
  assert.equal(dueLagi.length, 1);
  assert.equal(dueLagi[0].teks, 'tiap jam');
  assert.equal(
    pengingat.listPengingat(CHAT, t0 + 62 * MENIT)[0].nextAt,
    t0 + 61 * MENIT + 2000 + 60 * MENIT,
  );

  pengingat.hapusPengingat(CHAT, null);
});

test('hapusPengingat: by id dan semua', () => {
  const t0 = Date.UTC(2027, 0, 1, 10, 0, 0);
  pengingat.hapusPengingat(CHAT, null);
  const a = pengingat.tambahPengingat({ chat: CHAT, userId: USER, teks: 'a', intervalMenit: 30, berulang: true, now: t0 });
  pengingat.tambahPengingat({ chat: CHAT, userId: USER, teks: 'b', intervalMenit: 30, berulang: true, now: t0 });
  assert.equal(pengingat.hapusPengingat(CHAT, a.id), true);
  assert.equal(pengingat.listPengingat(CHAT, t0).length, 1);
  assert.equal(pengingat.hapusPengingat(CHAT, a.id), false);
  assert.equal(pengingat.hapusPengingat(CHAT, null), true);
  assert.equal(pengingat.listPengingat(CHAT, t0).length, 0);
});

test('catatMood & ringkasanMood: level 1-5, timpa harian, streak', () => {
  const t0 = Date.UTC(2027, 0, 1, 3, 0, 0);
  const hari1 = mood.catatMood(USER, { level: 4, catatan: 'produktif', now: t0 });
  assert.equal(hari1.emoji, '🙂');
  assert.equal(hari1.tanggal, '2027-01-01');

  const timpa = mood.catatMood(USER, { level: 5, catatan: '', now: t0 + MENIT });
  assert.equal(timpa.level, 5);
  const r = mood.ringkasanMood(USER, { now: t0 + 2 * MENIT });
  assert.equal(r.selesaiHariIni, true);
  assert.equal(r.daftar.at(-1).level, 5);
  assert.equal(r.daftar.filter((d) => d.tanggal === '2027-01-01').length, 1);

  mood.catatMood(USER, { level: 4, now: Date.UTC(2027, 0, 2, 3) });
  const streak = mood.ringkasanMood(USER, { now: Date.UTC(2027, 0, 2, 4) });
  assert.equal(streak.streak, 2);
  assert.equal(streak.rataRata, 4.5);

  assert.throws(() => mood.catatMood(USER, { level: 6 }), /Level mood harus angka 1-5/);
  assert.throws(() => mood.catatMood(USER, { level: 0 }), /Level mood harus angka 1-5/);

  const kosong = mood.ringkasanMood('user-lain', { now: t0 });
  assert.equal(kosong.terisi, 0);
  assert.equal(kosong.rataRata, 0);
  assert.equal(kosong.streak, 0);
});

test('formatMood: daftar 7 hari, rata-rata, hint catat', () => {
  const t0 = Date.UTC(2027, 0, 2, 3, 0, 0);
  mood.catatMood(USER, { level: 3, catatan: 'biasa aja', now: t0 });
  const out = mood.formatMood(mood.ringkasanMood(USER, { now: t0 + MENIT }));
  assert.match(out, /🧠 \*Mood Tracker\* \(terisi \d+\/7\)/);
  assert.ok(out.includes('Rata-rata :'));
  assert.match(out, /✅ Hari ini sudah tercatat/);
  assert.match(out, /biasa aja/);

});

function ctx(text, overrides = {}) {
  const sent = {
    reply: /** @type {string[]} */ ([]),
    premium: /** @type {string[]} */ ([]),
  };
  const trimmed = String(text).trim();
  const head = trimmed.match(/^(\S+)(?:\s+([\s\S]*))?$/);
  const rest = head?.[2] || '';
  const parts = rest ? rest.split(/\s+/).filter(Boolean) : [];
  const ctx = {
    m: { chat: CHAT, sender: USER, key: { id: 'x' } },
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

test('ingat/mood: pengguna free ditolak dengan promo premium', async () => {
  for (const cmd of ['ingat 30 minum', 'pengingat air', 'mood 4', 'mood status']) {
    const { ctx: c, sent } = ctx(cmd, { isPremium: false });
    await utility.handle(c);
    assert.equal(sent.premium.length, 1, cmd);
    assert.match(sent.premium[0], /premium/i);
    assert.equal(sent.reply.length, 0, cmd);
  }
});

test('.ingat: sekali, ulang, preset, list, hapus, dan validasi', async () => {
  pengingat.hapusPengingat(CHAT, null);

  const sekali = ctx('ingat 30 angkat jemuran');
  await utility.handle(sekali.ctx);
  assert.match(sekali.sent.reply[0], /⏰ \*Pengingat dibuat\* — sekali pada ±30 menit lagi/);
  assert.match(sekali.sent.reply[0], /angkat jemuran/);

  const ulang = ctx('ingat ulang 60 minum air');
  await utility.handle(ulang.ctx);
  assert.match(ulang.sent.reply[0], /berulang tiap 60 menit/);

  const preset = ctx('ingat air');
  await utility.handle(preset.ctx);
  assert.match(preset.sent.reply[0], /Pengingat air dibuat/);
  assert.match(preset.sent.reply[0], /minum air putih/);

  const list = ctx('ingat list');
  await utility.handle(list.ctx);
  assert.match(list.sent.reply[0], /Pengingat Aktif/);
  assert.ok(list.sent.reply[0].includes('berulang tiap 60 mnt'));

  const hapusId = list.sent.reply[0].match(/`(rem-[a-z0-9-]+)`/)?.[1];
  const hapus = ctx(`ingat hapus ${hapusId}`);
  await utility.handle(hapus.ctx);
  assert.match(hapus.sent.reply[0], /dihapus/);

  const hapusSemua = ctx('ingat hapus semua');
  await utility.handle(hapusSemua.ctx);
  assert.match(hapusSemua.sent.reply[0], /dihapus/);

  const kosong = ctx('ingat list');
  await utility.handle(kosong.ctx);
  assert.match(kosong.sent.reply[0], /Belum ada pengingat aktif/);

  const intervalSalah = ctx('ingat 0 jam tidur');
  await utility.handle(intervalSalah.ctx);
  assert.match(intervalSalah.sent.reply[0], /❌ Interval harus angka 1-10080/);

  const bantuan = ctx('ingat bantuan');
  await utility.handle(bantuan.ctx);
  assert.match(bantuan.sent.reply[0], /\.ingat air\|obat\|kontrol/);
});

test('.mood: catat, status, bantuan, dan validasi level', async () => {
  const catat = ctx('mood 4 hari produktif');
  await utility.handle(catat.ctx);
  assert.match(catat.sent.reply[0], /🙂 \*Mood tercatat — Baik\*/);
  assert.ok(catat.sent.reply[0].includes('hari produktif'));

  const status = ctx('mood status');
  await utility.handle(status.ctx);
  assert.match(status.sent.reply[0], /Mood Tracker/);
  assert.match(status.sent.reply[0], /Hari ini sudah tercatat/);

  const levelSalah = ctx('mood 9');
  await utility.handle(levelSalah.ctx);
  assert.match(levelSalah.sent.reply[0], /❌ Level mood harus angka 1-5/);

  const bantuan = ctx('mood bantuan');
  await utility.handle(bantuan.ctx);
  assert.match(bantuan.sent.reply[0], /\.mood <1-5> \[catatan\]/);
});
