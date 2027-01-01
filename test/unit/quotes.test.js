// Test quote harian lokal: integritas bank data, pemilihan deterministik
// per tanggal WIB, kategori, acak, dan command .quote (gate premium).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { importWithTestData } from '../helper.js';

const { quotes, utility } = await importWithTestData([
  'src/lib/quotes.js',
  'src/commands/utility.js',
]);

async function withNow(ms, fn) {
  const orig = Date.now;
  Date.now = () => ms;
  try {
    return await fn();
  } finally {
    Date.now = orig;
  }
}

test('bank quote: kategori valid, tiap kategori cukup, tidak ada teks dobel', () => {
  const keys = Object.keys(quotes.QUOTE_CATEGORIES);
  assert.ok(quotes.QUOTES.length >= 35);
  const seen = new Set();
  for (const q of quotes.QUOTES) {
    assert.ok(q.text.length > 10);
    assert.ok(q.author.length > 0);
    assert.ok(keys.includes(q.category), `kategori ${q.category} tidak dikenal`);
    assert.equal(seen.has(q.text), false, `quote dobel: ${q.text}`);
    seen.add(q.text);
  }
  for (const key of keys) {
    const count = quotes.QUOTES.filter((q) => q.category === key).length;
    assert.ok(count >= 4, `kategori ${key} hanya ${count} quote`);
  }
  assert.deepEqual(quotes.listCategories().map((c) => c.key), keys);
});

test('resolveCategory: lowercase, alias umum, dan input tidak dikenal', () => {
  assert.equal(quotes.resolveCategory('Motivasi'), 'motivasi');
  assert.equal(quotes.resolveCategory('usaha'), 'kerja');
  assert.equal(quotes.resolveCategory('  bisnis '), 'kerja');
  assert.equal(quotes.resolveCategory('jodoh'), 'cinta');
  assert.equal(quotes.resolveCategory('pepatah'), 'bijak');
  assert.equal(quotes.resolveCategory('ngawur'), null);
  assert.equal(quotes.resolveCategory(''), null);
  assert.equal(quotes.resolveCategory(null), null);
});

test('wibDate & quoteOfDay: batas hari WIB, deterministik, berganti harian', () => {
  // 1 Jan 2027 16:59 UTC = 23:59 WIB · 17:00 UTC = 2 Jan 00:00 WIB.
  assert.equal(quotes.wibDate(Date.UTC(2027, 0, 1, 16, 59)).dateKey, '2027-01-01');
  assert.equal(quotes.wibDate(Date.UTC(2027, 0, 1, 17, 0)).dateKey, '2027-01-02');

  const pagi = Date.UTC(2027, 0, 1, 1);
  const malam = Date.UTC(2027, 0, 1, 16);
  const a = quotes.quoteOfDay(null, pagi);
  const b = quotes.quoteOfDay(null, malam);
  assert.equal(a.text, b.text);
  assert.equal(a.dateKey, '2027-01-01');
  assert.equal(a.offset, b.offset);

  const besok = quotes.quoteOfDay(null, pagi + 86_400_000);
  assert.equal(besok.dateKey, '2027-01-02');
  assert.notEqual(besok.text, a.text);

  const kerja1 = quotes.quoteOfDay('kerja', pagi);
  const kerja2 = quotes.quoteOfDay('kerja', malam);
  assert.equal(kerja1.category, 'kerja');
  assert.equal(kerja1.text, kerja2.text);
  // Tanggal sama → offset sama untuk kategori berbeda? minimal stabil per kategori.
  assert.ok(kerja1.offset >= 0 && kerja1.offset < countCategory('kerja'));
});

function countCategory(cat) {
  return quotes.QUOTES.filter((q) => q.category === cat).length;
}

test('randomQuote: hormati kategori dan fungsi rand', () => {
  const first = quotes.randomQuote('ilmu', () => 0);
  assert.equal(first.category, 'ilmu');
  const poolIlmu = quotes.QUOTES.filter((q) => q.category === 'ilmu');
  assert.equal(first.text, poolIlmu[0].text);

  const last = quotes.randomQuote('ilmu', () => 0.999999);
  assert.equal(last.text, poolIlmu[poolIlmu.length - 1].text);

  const all = quotes.randomQuote(null, () => 0.5);
  assert.ok(quotes.QUOTE_CATEGORIES[all.category]);
});

function ctxQuote(text, overrides = {}) {
  const sent = {
    reply: /** @type {string[]} */ ([]),
    premium: /** @type {string[]} */ ([]),
  };
  const parts = String(text).trim().split(/\s+/).filter(Boolean);
  const ctx = {
    m: { chat: '6281@s.whatsapp.net', sender: '6281@s.whatsapp.net', key: { id: 'x' } },
    sock: { sendMessage: async () => ({}) },
    text: parts.slice(1).join(' '),
    args: parts.slice(1),
    command: parts[0].toLowerCase(),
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

test('.quote: pengguna free ditolak dengan promo premium', async () => {
  const { ctx, sent } = ctxQuote('quote', { isPremium: false });
  await utility.handle(ctx);
  assert.equal(sent.premium.length, 1);
  assert.match(sent.premium[0], /premium/i);
  assert.equal(sent.reply.length, 0);
});

test('.quote: quote harian stabil, kategori, daftar, acak, dan alias', async () => {
  const now = Date.UTC(2027, 0, 1, 3);
  const expected = quotes.quoteOfDay(null, now);
  await withNow(now, async () => {
    const { ctx, sent } = ctxQuote('quote');
    await utility.handle(ctx);
    assert.match(sent.reply[0], /Quote harian · 2027-01-01/);
    assert.ok(sent.reply[0].includes(expected.text));
    assert.ok(sent.reply[0].includes(expected.author));
  });

  const kategori = ctxQuote('quote kerja');
  await utility.handle(kategori.ctx);
  assert.match(kategori.sent.reply[0], /Kutipan Kerja & Usaha/);

  const alias = ctxQuote('qotd sabar');
  await utility.handle(alias.ctx);
  assert.match(alias.sent.reply[0], /Kutipan Sabar/);

  const list = ctxQuote('quote list');
  await utility.handle(list.ctx);
  assert.match(list.sent.reply[0], /Kategori Quote/);
  assert.match(list.sent.reply[0], /motivasi/);
  assert.match(list.sent.reply[0], /cinta/);

  const acak = ctxQuote('quote acak ilmu');
  await utility.handle(acak.ctx);
  assert.match(acak.sent.reply[0], /Kutipan Ilmu/);
  assert.match(acak.sent.reply[0], /Acak/);

  const salah = ctxQuote('quote ngawur');
  await utility.handle(salah.ctx);
  assert.match(salah.sent.reply[0], /tidak dikenal/);
  assert.match(salah.sent.reply[0], /motivasi, kerja, ilmu/);
});
