// Test command pasar & harga (mock fetch global, tanpa jaringan).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { importWithTestData } from '../helper.js';

const { utility } = await importWithTestData(['src/commands/utility.js']);
const handle = utility.handle;

function ctx(text, overrides = {}) {
  const sent = {
    reply: /** @type {string[]} */ ([]),
    premium: /** @type {string[]} */ ([]),
  };
  const trimmed = String(text).trim();
  const head = trimmed.match(/^(\S+)(?:\s+([\s\S]*))?$/);
  const rest = head?.[2] || '';
  const parts = rest ? rest.split(/\s+/).filter(Boolean) : [];
  const c = {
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
  return { ctx: c, sent };
}

const yahooMeta = (simbol, harga) => ({ chart: { result: [{ meta: { symbol: simbol, regularMarketPrice: harga, chartPreviousClose: harga * 0.99 }, indicators: { quote: [{ close: [harga * 0.98, harga * 0.99, null, harga] }] } }], error: null } });

function pasangMock() {
  const fetchAsli = globalThis.fetch;
  const resJson = (obj) => ({ status: 200, ok: true, text: async () => JSON.stringify(obj), json: async () => obj });
  globalThis.fetch = /** @type {any} */ (async (url) => {
    const u = String(url);
    if (u.includes('open.er-api.com')) return resJson({ result: 'success', rates: { IDR: 16250, USD: 1, EUR: 0.92 } });
    if (u.includes('coingecko')) return resJson({ bitcoin: { usd: 95000, idr: 1_540_000_000, usd_24h_change: 2.5, idr_24h_change: 2.4 }, ethereum: { usd: 3200, idr: 52_000_000, usd_24h_change: -1.2, idr_24h_change: -1.3 } });
    if (u.includes('chart/BBCA.JK')) return resJson(yahooMeta('BBCA.JK', 9500));
    if (u.includes('finance.yahoo.com')) return resJson(yahooMeta(u.includes('^JKSE') ? '^JKSE' : 'TEST.JK', u.includes('^JKSE') ? 7100 : 5000));
    if (u.includes('alternative.me')) return resJson({ data: [{ value: '72', value_classification: 'Greed' }] });
    return { status: 404, ok: false, text: async () => '', json: async () => ({}) };
  });
  return fetchAsli;
}

test('market: .kurs & .kurskonvert', async () => {
  const fetchAsli = pasangMock();
  try {
    const kurs = ctx('kurs');
    await handle(kurs.ctx);
    assert.match(kurs.sent.reply[0], /USD|IDR/i);

    const konvert = ctx('kurskonvert 100 USD IDR');
    await handle(konvert.ctx);
    assert.match(konvert.sent.reply[0], /1\.625\.000/);
  } finally {
    globalThis.fetch = fetchAsli;
  }
});

test('market: .kripto & .saham & .feargreed & .indeks', async () => {
  const fetchAsli = pasangMock();
  try {
    const kripto = ctx('kripto bitcoin');
    await handle(kripto.ctx);
    assert.match(kripto.sent.reply[0], /bitcoin|95\.000|1\.540/i);

    const saham = ctx('saham BBCA.JK');
    await handle(saham.ctx);
    assert.match(saham.sent.reply[0], /9\.500|BBCA/i);

    const fg = ctx('feargreed');
    await handle(fg.ctx);
    assert.match(fg.sent.reply[0], /72|Greed|serakah/i);

    const indeks = ctx('indeks');
    await handle(indeks.ctx);
    assert.match(indeks.sent.reply[0], /IHSG|7\.100/i);
  } finally {
    globalThis.fetch = fetchAsli;
  }
});

test('market: .hargapangan & .hargabangunan & .hargabekas & .linkproduk & .birate (statis)', async () => {
  const fetchAsli = pasangMock();
  try {
    const pangan = ctx('hargapangan beras');
    await handle(pangan.ctx);
    assert.match(pangan.sent.reply[0], /Beras|Rp/i);

    const bangunan = ctx('hargabangunan semen');
    await handle(bangunan.ctx);
    assert.match(bangunan.sent.reply[0], /Semen|Rp/i);

    const bekas = ctx('hargabekas beat');
    await handle(bekas.ctx);
    assert.match(bekas.sent.reply[0], /Beat|Rp/i);

    const link = ctx('linkproduk shopee | kaos polos');
    await handle(link.ctx);
    assert.match(link.sent.reply[0], /shopee\.co\.id\/search/);

    const birate = ctx('birate');
    await handle(birate.ctx);
    assert.match(birate.sent.reply[0], /4,75|BI-Rate/i);
  } finally {
    globalThis.fetch = fetchAsli;
  }
});

test('market: layanan mati → pesan Indonesia', async () => {
  const fetchAsli = globalThis.fetch;
  globalThis.fetch = /** @type {any} */ (async () => ({ status: 500, ok: false, text: async () => '', json: async () => ({}) }));
  try {
    const { ctx: c, sent } = ctx('kurs');
    await handle(c);
    assert.match(sent.reply[0], /❌|tidak bisa dihubungi/i);
  } finally {
    globalThis.fetch = fetchAsli;
  }
});
