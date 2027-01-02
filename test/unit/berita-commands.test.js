// Test command berita (mock fetch global, tanpa jaringan).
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

const RSS = `<?xml version="1.0"?><rss><channel>
<item><title>Pemerintah umumkan kebijakan ekonomi baru</title><description>Pemerintah memastikan distribusi bahan pangan aman.</description><pubDate>Tue, 30 Dec 2025 09:00:00 +0700</pubDate><link>https://www.antaranews.com/berita/1</link></item>
<item><title>Harga BBM &amp; kualitas udara jadi perhatian</title><description>DPR bahas subsidi energi.</description><pubDate>Tue, 30 Dec 2025 08:00:00 +0700</pubDate><link>https://www.antaranews.com/berita/2</link></item>
</channel></rss>`;

function pasangMock() {
  const fetchAsli = globalThis.fetch;
  const resText = (body) => ({ status: 200, ok: true, text: async () => body, json: async () => JSON.parse(body) });
  globalThis.fetch = /** @type {any} */ (async (url) => {
    const u = String(url);
    if (u.includes('wayback')) {
      return resText(JSON.stringify({ archived_snapshots: { closest: { url: 'https://web.archive.org/web/2025/https://contoh.id', timestamp: '20251230' } } }));
    }
    return resText(RSS);
  });
  return fetchAsli;
}

test('berita: .berita & .beritatech & .esports & .pengumuman & .hiburanberita', async () => {
  const fetchAsli = pasangMock();
  try {
    const berita = ctx('berita antara');
    await handle(berita.ctx);
    assert.match(berita.sent.reply[0], /Pemerintah umumkan|Antara/i);

    const tech = ctx('beritatech');
    await handle(tech.ctx);
    assert.ok(tech.sent.reply[0].length > 10);

    const esports = ctx('esports');
    await handle(esports.ctx);
    assert.ok(esports.sent.reply[0].length > 10);

    const pengumuman = ctx('pengumuman');
    await handle(pengumuman.ctx);
    assert.ok(pengumuman.sent.reply[0].length > 10);

    const hiburan = ctx('hiburanberita');
    await handle(hiburan.ctx);
    assert.ok(hiburan.sent.reply[0].length > 10);
  } finally {
    globalThis.fetch = fetchAsli;
  }
});

test('berita: .beritadaerah & .cekfakta & .wayback', async () => {
  const fetchAsli = pasangMock();
  try {
    const daerah = ctx('beritadaerah jogja');
    await handle(daerah.ctx);
    assert.match(daerah.sent.reply[0], /Jogja|Yogyakarta|berita/i);

    const fakta = ctx('cekfakta banjir');
    await handle(fakta.ctx);
    assert.match(fakta.ctx && fakta.sent.reply[0], /cekfakta|banjir|cek fakta/i);

    const wayback = ctx('wayback https://contoh.id');
    await handle(wayback.ctx);
    assert.match(wayback.sent.reply[0], /web\.archive\.org|arsip/i);
  } finally {
    globalThis.fetch = fetchAsli;
  }
});

test('berita: layanan mati → pesan Indonesia', async () => {
  const fetchAsli = globalThis.fetch;
  globalThis.fetch = /** @type {any} */ (async () => ({ status: 500, ok: false, text: async () => '', json: async () => ({}) }));
  try {
    const { ctx: c, sent } = ctx('berita antara');
    await handle(c);
    assert.match(sent.reply[0], /❌|tidak bisa dihubungi/i);
  } finally {
    globalThis.fetch = fetchAsli;
  }
});
