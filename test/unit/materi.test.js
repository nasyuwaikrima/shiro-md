// Test ringkasan materi pelajaran lokal: bank topik, resolve topik/nomor,
// format rangkuman, dan command premium .materi.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { importWithTestData } from '../helper.js';

const { materi, utility } = await importWithTestData([
  'src/lib/materi.js',
  'src/commands/utility.js',
]);

test('Bank MATERI: 10 topik, poin lengkap, mapel dikenal', () => {
  assert.equal(materi.MATERI.length, 10);
  assert.ok(
    materi.MATERI.every(
      (m) => m.topik && m.jenjang && m.mapel && m.poin.length >= 4,
    ),
  );
  const mapel = new Set(materi.MATERI.map((m) => m.mapel));
  assert.deepEqual(
    [...mapel].sort(),
    ['Bahasa', 'IPA', 'IPS', 'Matematika'],
  );
});

test('resolveMateri: topik, sebagian, nomor, dan tidak ditemukan', () => {
  assert.equal(materi.resolveMateri('Fotosintesis').topik, 'fotosintesis');
  assert.equal(materi.resolveMateri('siklus').topik, 'siklus air');
  assert.equal(materi.resolveMateri('3').topik, 'tata surya');
  assert.equal(materi.resolveMateri('99'), null);
  assert.equal(materi.resolveMateri('ngawur'), null);
  assert.equal(materi.resolveMateri(''), null);
  assert.equal(materi.resolveMateri(null), null);
});

test('formatListMateri & formatMateri: daftar dan rangkuman bernomor', () => {
  const list = materi.formatListMateri();
  assert.match(list, /Materi Tersedia/);
  assert.ok(list.includes('1. fotosintesis — IPA (SD/SMP)'));
  assert.ok(list.includes('.materi <topik|nomor>'));

  const item = materi.resolveMateri('fotosintesis');
  const out = materi.formatMateri(item);
  assert.match(out, /📚 \*fotosintesis\* — IPA \(SD\/SMP\)/);
  assert.ok(out.includes('1. Fotosintesis = proses'));
  assert.match(out, /pelajari buku/);
  assert.equal(materi.formatMateri(null), '');
});

function ctxMateri(text, overrides = {}) {
  const sent = {
    reply: /** @type {string[]} */ ([]),
    premium: /** @type {string[]} */ ([]),
  };
  const trimmed = String(text).trim();
  const head = trimmed.match(/^(\S+)(?:\s+([\s\S]*))?$/);
  const rest = head?.[2] || '';
  const parts = rest ? rest.split(/\s+/).filter(Boolean) : [];
  const ctx = {
    m: { chat: '6281@s.whatsapp.net', sender: '6281@s.whatsapp.net', key: { id: 'x' } },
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

test('materi/pelajaran: pengguna free ditolak dengan promo premium', async () => {
  for (const cmd of ['materi fotosintesis', 'pelajaran 3', 'materi list', 'materi']) {
    const { ctx, sent } = ctxMateri(cmd, { isPremium: false });
    await utility.handle(ctx);
    assert.equal(sent.premium.length, 1, cmd);
    assert.match(sent.premium[0], /premium/i);
    assert.equal(sent.reply.length, 0, cmd);
  }
});

test('.materi: topik, nomor, list, bantuan, alias, dan tidak ditemukan', async () => {
  const topik = ctxMateri('materi fotosintesis');
  await utility.handle(topik.ctx);
  assert.match(topik.sent.reply[0], /📚 \*fotosintesis\* — IPA \(SD\/SMP\)/);
  assert.ok(topik.sent.reply[0].includes('klorofil'));

  const nomor = ctxMateri('materi 5');
  await utility.handle(nomor.ctx);
  assert.match(nomor.sent.reply[0], /📚 \*perang dunia 2\*/);

  const sebagian = ctxMateri('pelajaran kuadrat');
  await utility.handle(sebagian.ctx);
  assert.match(sebagian.sent.reply[0], /📚 \*persamaan kuadrat\*/);

  const list = ctxMateri('materi list');
  await utility.handle(list.ctx);
  assert.match(list.sent.reply[0], /Materi Tersedia/);
  assert.ok(list.sent.reply[0].includes('10. sistem pencernaan'));

  const bantuan = ctxMateri('materi bantuan');
  await utility.handle(bantuan.ctx);
  assert.match(bantuan.sent.reply[0], /Format:/);
  assert.match(bantuan.sent.reply[0], /\.materi <topik\|nomor>/);

  const tanpaArgs = ctxMateri('materi');
  await utility.handle(tanpaArgs.ctx);
  assert.match(tanpaArgs.sent.reply[0], /Materi Tersedia/);

  const salah = ctxMateri('materi ngawur');
  await utility.handle(salah.ctx);
  assert.match(salah.sent.reply[0], /tidak ada di bank materi/);
  assert.match(salah.sent.reply[0], /\.materi list/);
});
