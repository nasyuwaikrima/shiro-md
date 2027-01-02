// Test command utilitas API (mock fetch global, tanpa jaringan).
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

const HTML_KBBI = `<html><body><div id="d1"><h2><b>kamus</b></h2><ol><li><b>n</b> daftar kata atau istilah secara sistematis</li></ol></div></body></html>`;

function pasangMock() {
  const fetchAsli = globalThis.fetch;
  const resJson = (obj) => ({ status: 200, ok: true, text: async () => JSON.stringify(obj), json: async () => obj });
  const resText = (body) => ({ status: 200, ok: true, text: async () => body, json: async () => JSON.parse(body) });
  globalThis.fetch = /** @type {any} */ (async (url) => {
    const u = String(url);
    if (u.includes('mymemory')) return resJson({ responseData: { translatedText: 'Selamat pagi', match: 0.99 } });
    if (u.includes('kbbi.kemdikbud.go.id')) {
      if (u.toLowerCase().includes('zzzqqq')) return { status: 404, ok: false, text: async () => '' };
      return resText(HTML_KBBI);
    }
    if (u.includes('sunrise-sunset')) return resJson({ status: 'OK', results: { sunrise: '2026-01-02T22:00:00+00:00', sunset: '2026-01-02T10:53:00+00:00', solar_noon: '2026-01-02T04:26:00+00:00', day_length: '12:53:00' } });
    return { status: 404, ok: false, text: async () => '', json: async () => ({}) };
  });
  return fetchAsli;
}

test('utilapi: .tsstext (murni) & .terjemah', async () => {
  const tts = ctx('tsstext Selamat pagi dunia');
  await handle(tts.ctx);
  assert.match(tts.sent.reply[0], /translate\.google\.com\/translate_tts/);

  const ttsSalah = ctx('tsstext');
  await handle(ttsSalah.ctx);
  assert.match(ttsSalah.sent.reply[0], /❌/);

  const fetchAsli = pasangMock();
  try {
    const terjemah = ctx('terjemah Good morning | id');
    await handle(terjemah.ctx);
    assert.match(terjemah.sent.reply[0], /Selamat pagi/);
  } finally {
    globalThis.fetch = fetchAsli;
  }
});

test('utilapi: .kbbi & .goldenhour & .pasangsurut', async () => {
  const fetchAsli = pasangMock();
  try {
    const kbbi = ctx('kbbi kamus');
    await handle(kbbi.ctx);
    assert.match(kbbi.sent.reply[0], /daftar kata|kamus/i);

    const kbbiHilang = ctx('kbbi zzzqqqxxx');
    await handle(kbbiHilang.ctx);
    assert.match(kbbiHilang.sent.reply[0], /ejaan lain|tidak ditemukan/i);

    const golden = ctx('goldenhour -6.2 106.8 2026-01-02');
    await handle(golden.ctx);
    assert.match(golden.sent.reply[0], /05\.00|golden/i);

    const surut = ctx('pasangsurut -6.2 106.8');
    await handle(surut.ctx);
    assert.match(surut.sent.reply[0], /pasang|Pasang|amplitudo/i);
  } finally {
    globalThis.fetch = fetchAsli;
  }
});
