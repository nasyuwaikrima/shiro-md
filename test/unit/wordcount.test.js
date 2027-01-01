// Test word counter & keterbacaan lokal: statistik kata/kalimat/paragraf,
// top kata, keterbacaan, dan command premium .wordcount.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { importWithTestData } from '../helper.js';

const { wordcount, utility } = await importWithTestData([
  'src/lib/wordcount.js',
  'src/commands/utility.js',
]);

test('tingkatKeterbacaan: tiga tingkat heuristik', () => {
  assert.equal(wordcount.tingkatKeterbacaan(8).label, 'Mudah dibaca');
  assert.equal(wordcount.tingkatKeterbacaan(8).emoji, '🟢');
  assert.equal(wordcount.tingkatKeterbacaan(14).label, 'Sedang');
  assert.equal(wordcount.tingkatKeterbacaan(14).emoji, '🟡');
  assert.equal(wordcount.tingkatKeterbacaan(25).label, 'Rumit — pecah kalimatnya');
  assert.equal(wordcount.tingkatKeterbacaan(25).emoji, '🔴');
});

test('analisisTeks: kata, karakter, kalimat, paragraf, unik, top kata', () => {
  const teks = [
    'Teknologi berkembang pesat. Banyak orang memakai teknologi.',
    '',
    'Teknologi membantu kerja sehari-hari.',
  ].join('\n');
  const a = wordcount.analisisTeks(teks);
  assert.equal(a.jumlahKata, 12);
  assert.equal(a.jumlahKalimat, 3);
  assert.equal(a.jumlahParagraf, 2);
  assert.equal(a.jumlahKarakter, teks.length);
  assert.equal(a.jumlahKarakterTanpaSpasi, teks.replace(/\s/g, '').length);
  assert.equal(a.kataTerpanjang, 'berkembang');
  assert.ok(a.kataUnik > 0);
  assert.equal(a.topKata[0].kata, 'teknologi');
  assert.equal(a.topKata[0].jumlah, 3);
  assert.equal(a.menitBaca, 1);
  assert.ok(a.rataKataPerKalimat > 0);

  const kosong = wordcount.analisisTeks('');
  assert.equal(kosong.jumlahKata, 0);
  assert.equal(kosong.jumlahKalimat, 0);
  assert.equal(kosong.jumlahParagraf, 0);
  assert.equal(kosong.kataTerpanjang, '');
  assert.deepEqual(kosong.topKata, []);
  assert.equal(kosong.menitBaca, 1);

  const satuKata = wordcount.analisisTeks('halo');
  assert.equal(satuKata.jumlahKata, 1);
  assert.equal(satuKata.jumlahKalimat, 1);
  assert.equal(satuKata.kataTerpanjang, 'halo');

  const wpm = wordcount.analisisTeks('kata '.repeat(400).trim(), { wpm: 400 });
  assert.equal(wpm.jumlahKata, 400);
  assert.equal(wpm.menitBaca, 1);
});

test('formatWordcount: baris statistik dan top kata', () => {
  const a = wordcount.analisisTeks('Teknologi berkembang pesat. Teknologi membantu.');
  const out = wordcount.formatWordcount(a);
  assert.match(out, /📊 \*Statistik Teks\*/);
  assert.ok(out.includes('Kata        : 5 (unik 4)'));
  assert.ok(out.includes('Sering muncul: teknologi (2×)'));
  assert.match(out, /Waktu baca  : ±1 menit/);
  assert.match(out, /Keterbacaan : 🟢|🟡|🔴/);
  assert.equal(wordcount.formatWordcount(null), '');
});

function ctxWc(text, overrides = {}) {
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
    quoted: null,
    ...overrides,
  };
  return { ctx, sent };
}

test('wordcount/hitungkata: pengguna free ditolak dengan promo premium', async () => {
  for (const cmd of ['wordcount halo dunia', 'hitungkata halo', 'wordcount']) {
    const { ctx, sent } = ctxWc(cmd, { isPremium: false });
    await utility.handle(ctx);
    assert.equal(sent.premium.length, 1, cmd);
    assert.match(sent.premium[0], /premium/i);
    assert.equal(sent.reply.length, 0, cmd);
  }
});

test('.wordcount: statistik, alias, reply pesan, dan batas', async () => {
  const dasar = ctxWc('wordcount Teknologi berkembang pesat. Banyak orang memakai teknologi.');
  await utility.handle(dasar.ctx);
  assert.match(dasar.sent.reply[0], /📊 \*Statistik Teks\*/);
  assert.ok(dasar.sent.reply[0].includes('Kata        : 7 (unik 6)'));
  assert.match(dasar.sent.reply[0], /Sering muncul: teknologi \(2×\)/);
  assert.match(dasar.sent.reply[0], /Lokal & heuristik/);

  const alias = ctxWc('hitungkata Halo dunia.');
  await utility.handle(alias.ctx);
  assert.ok(alias.sent.reply[0].includes('Kata        : 2 (unik 2)'));

  const dariReply = ctxWc('wordcount', { quoted: { text: 'Teknologi membantu kerja.' } });
  await utility.handle(dariReply.ctx);
  assert.ok(dariReply.sent.reply[0].includes('Kata        : 3 (unik 3)'));

  const bantuan = ctxWc('wordcount');
  await utility.handle(bantuan.ctx);
  assert.match(bantuan.sent.reply[0], /Format:/);
  assert.match(bantuan.sent.reply[0], /\.wordcount <teks>/);

  const kepanjangan = ctxWc(`wordcount ${'a'.repeat(12001)}`);
  await utility.handle(kepanjangan.ctx);
  assert.match(kepanjangan.sent.reply[0], /Maksimal 12000 karakter/);
});
