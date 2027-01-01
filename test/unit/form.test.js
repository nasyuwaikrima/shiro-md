// Test formulir pendaftaran grup: sanitasi data, wizard bertahap (timeout,
// batal, kirim ulang), dan command .form (gate premium/admin).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { importWithTestData } from '../helper.js';

const { groups, forms, group } = await importWithTestData([
  'src/lib/groups.js',
  'src/lib/forms.js',
  'src/commands/group.js',
]);

function buatCtx(text, overrides = {}) {
  /** @type {{ reply: string[], adminAlert: string[], premium: string[] }} */
  const sent = { reply: [], adminAlert: [], premium: [] };
  const parts = String(text).trim().split(/\s+/).filter(Boolean);
  const ctx = {
    m: { chat: 'g-form@g.us', key: { id: 'x' }, sender: 'admin1@s.whatsapp.net' },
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

test('sanitizeForm: tolak input invalid, rapikan field, dedupe respons', () => {
  assert.equal(groups.sanitizeForm(null), null);
  assert.equal(groups.sanitizeForm([]), null);
  assert.equal(groups.sanitizeForm({ title: '', fields: ['A'] }), null);
  assert.equal(groups.sanitizeForm({ title: 'Peserta', fields: [] }), null);
  assert.equal(groups.sanitizeForm({ title: 'Peserta', fields: ['   '] }), null);

  const clean = groups.sanitizeForm({
    title: '  Peserta  ',
    fields: [' Nama ', '', 'Kota'],
    open: 'ya',
    responses: [
      { jid: 'a@s.whatsapp.net', name: 'Ani', answers: ['Ani'], at: 100 },
      { jid: 'a@s.whatsapp.net', name: 'Ani dobel', answers: ['X'], at: 200 },
      { jid: '', name: 'Tanpa JID', answers: ['Y'] },
      { jid: 'b@s.whatsapp.net', answers: ['Budi', 'Bandung', 'extra'], at: 'x' },
    ],
  });
  assert.equal(clean.title, 'Peserta');
  assert.deepEqual(clean.fields, ['Nama', 'Kota']);
  assert.equal(clean.open, false);
  assert.equal(clean.responses.length, 2);
  assert.equal(clean.responses[0].name, 'Ani');
  assert.deepEqual(clean.responses[0].answers, ['Ani', '']);
  assert.equal(clean.responses[1].at, 0);
  assert.deepEqual(clean.responses[1].answers, ['Budi', 'Bandung']);
});

test('wizard formulir: mulai, jawab bertahap, batal, kedaluwarsa, timpa jawaban', () => {
  const chat = 'g-lib-form@g.us';
  const now = 1_700_000_000_000;
  const ani = 'ani@s.whatsapp.net';

  assert.equal(forms.startForm(chat, { jid: ani, now }).status, 'no-form');

  groups.setForm(chat, {
    title: 'Peserta',
    fields: ['Nama', 'Kota'],
    open: false,
    createdAt: now,
    responses: [],
  });
  assert.equal(forms.startForm(chat, { jid: ani, now }).status, 'closed');

  groups.setForm(chat, {
    title: 'Peserta',
    fields: ['Nama', 'Kota'],
    open: true,
    createdAt: now,
    responses: [],
  });

  const mulai = forms.startForm(chat, { jid: ani, name: 'Ani', now });
  assert.equal(mulai.status, 'started');
  assert.equal(mulai.question, 'Nama');
  assert.equal(mulai.number, 1);
  assert.equal(mulai.total, 2);

  const sudah = forms.startForm(chat, { jid: ani, now: now + 1000 });
  assert.equal(sudah.status, 'already');
  assert.equal(sudah.number, 1);

  const kosong = forms.answerForm(chat, { jid: ani, text: '   ', now: now + 1000 });
  assert.equal(kosong.status, 'empty');
  assert.equal(kosong.number, 1);

  const lanjut = forms.answerForm(chat, { jid: ani, text: 'Ani', now: now + 2000 });
  assert.equal(lanjut.status, 'next');
  assert.equal(lanjut.question, 'Kota');
  assert.equal(lanjut.number, 2);

  const batal = forms.answerForm(chat, { jid: ani, text: 'batal', now: now + 3000 });
  assert.equal(batal.status, 'cancelled');
  assert.equal(forms.hasFormSession(chat, ani, now + 3000), false);

  forms.startForm(chat, { jid: ani, name: 'Ani', now: now + 4000 });
  assert.equal(
    forms.answerForm(chat, { jid: ani, text: 'Ani', now: now + 5000 }).status,
    'next',
  );
  const selesai = forms.answerForm(chat, {
    jid: ani, text: 'Bandung', now: now + 6000,
  });
  assert.equal(selesai.status, 'done');
  assert.equal(selesai.updated, false);
  assert.equal(selesai.count, 1);
  assert.equal(groups.getForm(chat).responses[0].answers[1], 'Bandung');

  // Kirim ulang setelah sesi selesai → perbarui entri yang sama.
  forms.startForm(chat, { jid: ani, name: 'Ani Baru', now: now + 7000 });
  forms.answerForm(chat, { jid: ani, text: 'Ani Baru', now: now + 8000 });
  const ulang = forms.answerForm(chat, {
    jid: ani, text: 'Jakarta', now: now + 9000,
  });
  assert.equal(ulang.status, 'done');
  assert.equal(ulang.updated, true);
  assert.equal(ulang.count, 1);
  const form = groups.getForm(chat);
  assert.equal(form.responses.length, 1);
  assert.equal(form.responses[0].answers[0], 'Ani Baru');
  assert.equal(form.responses[0].answers[1], 'Jakarta');

  // Sesi kedaluwarsa setelah TTL tanpa jawaban.
  forms.startForm(chat, { jid: ani, now: now + 10_000 });
  const exp = forms.answerForm(chat, {
    jid: ani, text: 'Telat', now: now + 10_000 + forms.FORM_SESSION_TTL_MS,
  });
  assert.equal(exp.status, 'expired');
  assert.equal(forms.hasFormSession(chat, ani, now + 10_000 + forms.FORM_SESSION_TTL_MS), false);

  // Formulir ditutup saat sesi masih berjalan.
  forms.startForm(chat, { jid: ani, now: now + 20_000 });
  groups.setForm(chat, { ...groups.getForm(chat), open: false });
  const tutup = forms.answerForm(chat, { jid: ani, text: 'Ani', now: now + 21_000 });
  assert.equal(tutup.status, 'closed');
});

test('.form: grup free ditolak, member biasa tidak bisa kelola', async () => {
  const free = buatCtx('form buat Peserta | Nama');
  await group.handle(free.ctx);
  assert.equal(free.sent.premium.length, 1);

  const chat = 'g-form-admin@g.us';
  groups.setGroupPremium(chat, null);

  const memberBuat = buatCtx('form buat Peserta | Nama', {
    m: { chat },
    isAdmins: false,
    senderPn: 'member@s.whatsapp.net',
  });
  await group.handle(memberBuat.ctx);
  assert.equal(memberBuat.sent.adminAlert.length, 1);
  assert.equal(memberBuat.sent.reply.length, 0);

  const memberHasil = buatCtx('form hasil', {
    m: { chat },
    isAdmins: false,
    senderPn: 'member@s.whatsapp.net',
  });
  await group.handle(memberHasil.ctx);
  assert.equal(memberHasil.sent.adminAlert.length, 1);
});

test('.form: siklus buat, isi, lihat, hasil, tutup, buka, hapus', async () => {
  const chat = 'g-form-flow@g.us';
  groups.setGroupPremium(chat, null);

  const kosong = buatCtx('form lihat', { m: { chat } });
  await group.handle(kosong.ctx);
  assert.match(kosong.sent.reply[0], /Belum ada formulir/);

  const format = buatCtx('form buat Peserta', { m: { chat } });
  await group.handle(format.ctx);
  assert.match(format.sent.reply[0], /Format: \.form buat/);

  const buat = buatCtx('form buat Peserta | Nama lengkap | Asal kota', { m: { chat } });
  await group.handle(buat.ctx);
  assert.match(buat.sent.reply[0], /Formulir dibuat: \*Peserta\*/);

  const lihat = buatCtx('form lihat', { m: { chat } });
  await group.handle(lihat.ctx);
  assert.match(lihat.sent.reply[0], /BUKA/);
  assert.match(lihat.sent.reply[0], /1\. Nama lengkap/);
  assert.match(lihat.sent.reply[0], /2\. Asal kota/);

  const member = {
    m: { chat },
    isAdmins: false,
    senderPn: 'ani@s.whatsapp.net',
    pushname: 'Ani',
  };
  const isi = buatCtx('form isi', member);
  await group.handle(isi.ctx);
  assert.match(isi.sent.reply[0], /Soal 1\/2: Nama lengkap/);

  // Jawaban ditangani wizard lib (handler memanggil answerForm).
  const now = Date.now();
  forms.startForm(chat, { jid: 'ani@s.whatsapp.net', name: 'Ani', now });
  forms.answerForm(chat, { jid: 'ani@s.whatsapp.net', name: 'Ani', text: 'Ani', now });
  forms.answerForm(chat, {
    jid: 'ani@s.whatsapp.net', name: 'Ani', text: 'Bandung', now,
  });

  const hasil = buatCtx('form hasil', { m: { chat } });
  await group.handle(hasil.ctx);
  assert.match(hasil.sent.reply[0], /Pendaftar \*Peserta\* \(1\)/);
  assert.match(hasil.sent.reply[0], /1\) Nama lengkap: Ani/);
  assert.match(hasil.sent.reply[0], /2\) Asal kota: Bandung/);

  const tutup = buatCtx('form tutup', { m: { chat } });
  await group.handle(tutup.ctx);
  assert.match(tutup.sent.reply[0], /ditutup/);

  const isiTutup = buatCtx('form isi', member);
  await group.handle(isiTutup.ctx);
  assert.match(isiTutup.sent.reply[0], /sedang ditutup/);

  const buka = buatCtx('form buka', { m: { chat } });
  await group.handle(buka.ctx);
  assert.match(buka.sent.reply[0], /dibuka/);

  const hapus = buatCtx('form hapus', { m: { chat } });
  await group.handle(hapus.ctx);
  assert.match(hapus.sent.reply[0], /dihapus/);
  assert.equal(groups.getForm(chat), null);
});
