// Test ringkasan teks heuristik lokal: pemecahan kalimat, kata kunci,
// batas jumlah kalimat/panjang, edge case, dan command .ringkas premium.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { importWithTestData } from '../helper.js';

const { summarize, utility } = await importWithTestData([
  'src/lib/summarize.js',
  'src/commands/utility.js',
]);

const SAMPLE = [
  'Teknologi informasi mengubah cara kerja kantor.',
  'Banyak perusahaan memakai teknologi untuk efisiensi.',
  'Teknologi juga membantu komunikasi tim.',
  'Di sisi lain, istirahat tetap penting bagi pekerja.',
  'Kopi favorit semua orang di kantor.',
  'Teknologi tanpa manusia tidak berguna.',
].join(' ');

test('splitSentences & tokenizeWords: titik, baris baru, spasi, dan lowercase', () => {
  assert.deepEqual(
    summarize.splitSentences('Halo dunia. Apa kabar!  Baik?  \nBaris baru…'),
    ['Halo dunia.', 'Apa kabar!', 'Baik?', 'Baris baru…'],
  );
  assert.deepEqual(summarize.splitSentences('   '), []);
  assert.deepEqual(summarize.splitSentences(''), []);
  assert.deepEqual(summarize.splitSentences(null), []);
  assert.deepEqual(
    summarize.tokenizeWords('Halo, Dunia! 2027 di Jakarta.'),
    ['halo', 'dunia', '2027', 'di', 'jakarta'],
  );
});

test('summarizeText: memilih kalimat penting berurutan + kata kunci', () => {
  const res = summarize.summarizeText(SAMPLE);
  assert.equal(res.ok, true);
  assert.equal(res.sentences, 6);
  assert.equal(res.usedSentences, 3);
  assert.equal(res.keywords[0], 'teknologi');
  assert.equal(res.originalLength, SAMPLE.length);
  assert.equal(res.summaryLength, res.summary.length);
  assert.equal(
    res.ratio,
    Math.round((res.summaryLength / res.originalLength) * 100),
  );
  assert.ok(res.summaryLength <= summarize.DEFAULT_MAX_LENGTH);
  assert.ok(res.summary.includes('Teknologi informasi mengubah cara kerja kantor.'));
  assert.ok(res.summary.includes('Banyak perusahaan memakai teknologi untuk efisiensi.'));
  assert.ok(res.summary.includes('Teknologi juga membantu komunikasi tim.'));
  assert.equal(res.summary.includes('Kopi favorit'), false);
  // Urutan kalimat asli dipertahankan.
  assert.ok(
    res.summary.indexOf('Teknologi informasi') <
      res.summary.indexOf('Banyak perusahaan'),
  );
});

test('summarizeText: batas maxSentences, maxLength, dan pemotongan', () => {
  const satu = summarize.summarizeText(SAMPLE, { maxSentences: 1 });
  assert.equal(satu.usedSentences, 1);
  assert.equal(satu.summary, 'Teknologi informasi mengubah cara kerja kantor.');

  const sepuluh = Array.from(
    { length: 10 },
    (_, i) => `Kalimat ${i + 1} membahas teknologi data yang penting untuk tim.`,
  ).join(' ');
  const pendek = summarize.summarizeText(sepuluh, {
    maxSentences: 5,
    maxLength: 120,
  });
  assert.equal(pendek.ok, true);
  assert.equal(pendek.sentences, 10);
  assert.ok(pendek.usedSentences >= 1 && pendek.usedSentences <= 5);
  assert.ok(pendek.summaryLength <= 120);

  const panjang = summarize.summarizeText('kata '.repeat(200).trim(), {
    maxSentences: 1,
    maxLength: 120,
  });
  assert.equal(panjang.ok, true);
  assert.ok(panjang.summaryLength <= 120);
  assert.ok(panjang.summary.endsWith('…'));

  const negatif = summarize.summarizeText(SAMPLE, {
    maxSentences: -5,
    maxLength: -10,
  });
  assert.equal(negatif.ok, true);
  assert.equal(negatif.usedSentences, 1);
  assert.ok(negatif.summaryLength <= 120);
});

test('summarizeText: teks pendek dikembalikan utuh, stopword, dan input kosong', () => {
  const pendek = summarize.summarizeText('Halo dunia.');
  assert.equal(pendek.ok, true);
  assert.equal(pendek.summary, 'Halo dunia.');
  assert.equal(pendek.usedSentences, 1);
  assert.equal(pendek.ratio, 100);

  const dua = summarize.summarizeText('Satu dua tiga. Empat lima enam.');
  assert.equal(dua.summary, 'Satu dua tiga. Empat lima enam.');
  assert.equal(dua.usedSentences, 2);

  const stop = summarize.summarizeText('dan yang di ke dari');
  assert.equal(stop.ok, true);
  assert.equal(stop.summary, 'dan yang di ke dari');
  assert.deepEqual(stop.keywords, []);

  assert.equal(summarize.summarizeText('').ok, false);
  assert.equal(summarize.summarizeText('   \n  ').ok, false);
  assert.equal(summarize.summarizeText(null).ok, false);
});

function ctxRingkas(text, overrides = {}) {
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

test('.ringkas: pengguna free ditolak dengan promo premium', async () => {
  for (const cmd of ['ringkas halo dunia', 'ringkasan halo dunia', 'rangkum halo']) {
    const { ctx, sent } = ctxRingkas(cmd, { isPremium: false });
    await utility.handle(ctx);
    assert.equal(sent.premium.length, 1, cmd);
    assert.match(sent.premium[0], /premium/i);
    assert.equal(sent.reply.length, 0, cmd);
  }
});

test('.ringkas: ringkasan inline, jumlah kalimat, alias, dan reply pesan', async () => {
  const normal = ctxRingkas(`ringkas ${SAMPLE}`);
  await utility.handle(normal.ctx);
  const r1 = normal.sent.reply[0];
  assert.match(r1, /Ringkasan Teks/);
  assert.match(r1, /Kalimat : 6 → 3/);
  assert.ok(r1.includes('Kata kunci: teknologi'));
  assert.ok(r1.includes('Ringkasan heuristik lokal'));
  assert.ok(r1.includes('Banyak perusahaan memakai teknologi untuk efisiensi.'));

  const satu = ctxRingkas(`ringkas 1 ${SAMPLE}`);
  await utility.handle(satu.ctx);
  assert.match(satu.sent.reply[0], /Kalimat : 6 → 1/);
  assert.ok(satu.sent.reply[0].includes('Teknologi informasi mengubah cara kerja kantor.'));
  assert.equal(satu.sent.reply[0].includes('Banyak perusahaan'), false);

  const alias = ctxRingkas(`rangkum 2 ${SAMPLE}`);
  await utility.handle(alias.ctx);
  assert.match(alias.sent.reply[0], /Kalimat : 6 → 2/);

  const dariReply = ctxRingkas('ringkas 2', { quoted: { text: SAMPLE } });
  await utility.handle(dariReply.ctx);
  assert.match(dariReply.sent.reply[0], /Kalimat : 6 → 2/);
  assert.ok(dariReply.sent.reply[0].includes('teknologi'));

  const kosong = ctxRingkas('ringkas');
  await utility.handle(kosong.ctx);
  assert.match(kosong.sent.reply[0], /Format: \.ringkas/);
  assert.match(kosong.sent.reply[0], /reply pesan panjang/);

  const kepanjangan = ctxRingkas(`ringkas ${'a'.repeat(12001)}`);
  await utility.handle(kepanjangan.ctx);
  assert.match(kepanjangan.sent.reply[0], /terlalu panjang/);
  assert.match(kepanjangan.sent.reply[0], /Maksimal 12000 karakter/);
});
