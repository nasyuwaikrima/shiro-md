// Test absensi event grup: sanitasi sesi, siklus buka/hadir/rekap/tutup,
// gate admin dan grup premium.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { importWithTestData } from '../helper.js';

const { groups, attendance, group } = await importWithTestData([
  'src/lib/groups.js',
  'src/lib/attendance.js',
  'src/commands/group.js',
]);

function buatCtx(text, overrides = {}) {
  /** @type {{ reply: string[], adminAlert: string[], premium: string[] }} */
  const sent = { reply: [], adminAlert: [], premium: [] };
  const parts = String(text).trim().split(/\s+/).filter(Boolean);
  const ctx = {
    m: { chat: 'g-absen@g.us', key: { id: 'x' }, sender: 'admin1@s.whatsapp.net' },
    sock: { sendMessage: async () => ({ key: { id: 'y' } }) },
    text: parts.slice(1).join(' '),
    args: parts.slice(1),
    command: parts[0].toLowerCase(),
    isGroup: true,
    isOwner: false,
    isAdmins: true,
    isBotAdmins: true,
    senderPn: 'admin1@s.whatsapp.net',
    pushname: 'Admin',
    mess: { group: 'Khusus grup', admin: 'Khusus admin' },
    can: () => false,
    reply: async (t) => sent.reply.push(t),
    alert: {
      send: async (msg, title) => sent.adminAlert.push(title || msg),
      premiumAlert: async (msg) => sent.premium.push(msg),
      card: async () => ({}),
    },
    ...overrides,
  };
  return { ctx, sent };
}

test('sanitizeAttendance: tolak sesi invalid, dedupe hadir, rapikan judul', () => {
  assert.equal(groups.sanitizeAttendance(null), null);
  assert.equal(groups.sanitizeAttendance({ code: 'ab', startedAt: 1, endsAt: 2 }), null);
  assert.equal(groups.sanitizeAttendance({ code: 'abc', startedAt: 10, endsAt: 10 }), null);
  const clean = groups.sanitizeAttendance({
    code: 'RAPAT1',
    title: '',
    startedAt: 1000,
    endsAt: 61000,
    present: [
      { jid: 'a@s.whatsapp.net', name: 'Ani', at: 2000 },
      { jid: 'a@s.whatsapp.net', name: 'Ani lagi', at: 3000 },
      { jid: '', name: 'Tanpa JID' },
    ],
  });
  assert.equal(clean.code, 'rapat1');
  assert.equal(clean.title, 'Absensi');
  assert.equal(clean.present.length, 1);
  assert.equal(clean.present[0].name, 'Ani');
});

test('openAttendance & markAttendance: validasi, kode salah, duplikat, kedaluwarsa', () => {
  const now = 1_700_000_000_000;
  const chat = 'g-lib@g.us';
  assert.equal(attendance.openAttendance(chat, { code: 'x', minutes: 30, now }), null);
  assert.equal(attendance.openAttendance(chat, { code: 'abc', minutes: 0, now }), null);
  assert.equal(attendance.openAttendance(chat, { code: 'abc', minutes: 9999, now }), null);
  assert.equal(attendance.markAttendance(chat, { code: 'abc', jid: 'a@s.whatsapp.net', now }).status, 'none');

  const open = attendance.openAttendance(chat, {
    code: 'Hadir01', minutes: 30, title: 'Rapat', by: 'admin@s.whatsapp.net', now,
  });
  assert.equal(open.code, 'hadir01');
  assert.equal(open.endsAt, now + 30 * 60_000);
  assert.equal(
    attendance.openAttendance(chat, { code: 'baru', minutes: 10, now: now + 60_000 }),
    null,
  );

  const salah = attendance.markAttendance(chat, { code: 'salah', jid: 'a@s.whatsapp.net', now });
  assert.equal(salah.status, 'wrong');
  const ok = attendance.markAttendance(chat, {
    code: 'hadir01', jid: 'a@s.whatsapp.net', name: 'Ani', now: now + 1000,
  });
  assert.equal(ok.status, 'ok');
  assert.equal(ok.total, 1);
  const dup = attendance.markAttendance(chat, {
    code: 'hadir01', jid: 'a@s.whatsapp.net', now: now + 2000,
  });
  assert.equal(dup.status, 'duplicate');
  const exp = attendance.markAttendance(chat, {
    code: 'hadir01', jid: 'b@s.whatsapp.net', now: open.endsAt,
  });
  assert.equal(exp.status, 'expired');

  const closed = attendance.closeAttendance(chat, now + 5000);
  assert.equal(closed.present.length, 1);
  assert.equal(groups.getAttendance(chat), null);
  assert.equal(
    attendance.openAttendance(chat, { code: 'baru', minutes: 10, now: open.endsAt + 1 })?.code,
    'baru',
  );
});

test('.absen: grup free ditolak, non-admin tidak bisa buka/rekap/tutup', async () => {
  const free = buatCtx('absen buka rapat 30m Rapat');
  await group.handle(free.ctx);
  assert.equal(free.sent.premium.length, 1);

  const chat = 'g-absen-admin@g.us';
  groups.setGroupPremium(chat, null);

  const memberBuka = buatCtx('absen buka rapat 30m Rapat', {
    m: { chat }, isAdmins: false,
  });
  await group.handle(memberBuka.ctx);
  assert.equal(memberBuka.sent.adminAlert.length, 1);
  assert.equal(memberBuka.sent.reply.length, 0);

  const memberRekap = buatCtx('absen rekap', { m: { chat }, isAdmins: false });
  await group.handle(memberRekap.ctx);
  assert.equal(memberRekap.sent.adminAlert.length, 1);
});

test('.absen: admin buka, member hadir lewat .absen/.hadir, rekap, lalu tutup', async () => {
  const chat = 'g-absen-flow@g.us';
  groups.setGroupPremium(chat, null);

  const kosong = buatCtx('absen', { m: { chat } });
  await group.handle(kosong.ctx);
  assert.match(kosong.sent.reply[0], /Belum ada absensi aktif/);

  const buka = buatCtx('absen buka rapat2026 2h Rapat Anggota', { m: { chat } });
  await group.handle(buka.ctx);
  assert.match(buka.sent.reply[0], /Rapat Anggota/);
  assert.match(buka.sent.reply[0], /rapat2026/);

  const dobel = buatCtx('absen buka lain 30m Lain', { m: { chat } });
  await group.handle(dobel.ctx);
  assert.match(dobel.sent.reply[0], /Gagal membuka absensi/);

  const status = buatCtx('absen', { m: { chat } });
  await group.handle(status.ctx);
  assert.match(status.sent.reply[0], /rapat2026/);

  const ani = buatCtx('absen rapat2026', {
    m: { chat },
    isAdmins: false,
    senderPn: 'ani@s.whatsapp.net',
    pushname: 'Ani',
  });
  await group.handle(ani.ctx);
  assert.match(ani.sent.reply[0], /Hadir tercatat: Ani \(1 orang\)/);

  const budi = buatCtx('hadir rapat2026', {
    m: { chat },
    isAdmins: false,
    senderPn: 'budi@s.whatsapp.net',
    pushname: 'Budi',
  });
  await group.handle(budi.ctx);
  assert.match(budi.sent.reply[0], /\(2 orang\)/);

  const ulang = buatCtx('absen hadir rapat2026', {
    m: { chat },
    isAdmins: false,
    senderPn: 'ani@s.whatsapp.net',
    pushname: 'Ani',
  });
  await group.handle(ulang.ctx);
  assert.match(ulang.sent.reply[0], /sudah tercatat hadir/);

  const salah = buatCtx('absen hadir keliru', {
    m: { chat }, isAdmins: false, senderPn: 'c@s.whatsapp.net',
  });
  await group.handle(salah.ctx);
  assert.match(salah.sent.reply[0], /Kode absensi salah/);

  const rekap = buatCtx('absen rekap', { m: { chat } });
  await group.handle(rekap.ctx);
  assert.match(rekap.sent.reply[0], /Hadir: 2 orang/);
  assert.match(rekap.sent.reply[0], /1\. Ani/);
  assert.match(rekap.sent.reply[0], /2\. Budi/);

  const tutup = buatCtx('absen tutup', { m: { chat } });
  await group.handle(tutup.ctx);
  assert.match(tutup.sent.reply[0], /ditutup · 2 hadir/);

  const tutupLagi = buatCtx('absen tutup', { m: { chat } });
  await group.handle(tutupLagi.ctx);
  assert.match(tutupLagi.sent.reply[0], /Tidak ada sesi absensi aktif/);
});

test('.absen: format durasi angka menit dan validasi argumen', async () => {
  const chat = 'g-absen-arg@g.us';
  groups.setGroupPremium(chat, null);

  const kurang = buatCtx('absen buka', { m: { chat } });
  await group.handle(kurang.ctx);
  assert.match(kurang.sent.reply[0], /Format: \.absen buka/);

  const durasiSalah = buatCtx('absen buka kode1 0', { m: { chat } });
  await group.handle(durasiSalah.ctx);
  assert.match(durasiSalah.sent.reply[0], /Gagal membuka absensi/);

  const menit = buatCtx('absen mulai kode2 45 Latihan', { m: { chat } });
  await group.handle(menit.ctx);
  assert.match(menit.sent.reply[0], /Durasi: 45 menit/);
  assert.equal(groups.getAttendance(chat)?.code, 'kode2');
});
