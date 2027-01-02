// Test command temuan terdekat (mock fetch global, tanpa jaringan).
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

const OVERPASS_JSON = {
  elements: [
    { type: 'node', id: 1, lat: -6.2001, lon: 106.8167, tags: { name: 'Masjid Al-Ikhlas', opening_hours: '24/7', phone: '021-111' } },
    { type: 'node', id: 2, lat: -6.22, lon: 106.819, tags: { name: 'Masjid Agung Contoh' } },
  ],
};

test('temuan: semua command Overpass berjalan (mock global)', async () => {
  const fetchAsli = globalThis.fetch;
  globalThis.fetch = /** @type {any} */ (async () => ({
    status: 200, ok: true,
    text: async () => JSON.stringify(OVERPASS_JSON),
    json: async () => OVERPASS_JSON,
  }));
  try {
    for (const cmd of ['faskes', 'spbu', 'restarea', 'wisatadekat', 'kulinerdekat', 'penginapan', 'atm', 'masjid', 'terminal', 'toilet']) {
      const { ctx: c, sent } = ctx(`${cmd} -6.2,106.8`);
      await handle(c);
      assert.match(sent.reply[0], /Al-Ikhlas|ditemukan|Tidak ada/i, cmd);
    }
  } finally {
    globalThis.fetch = fetchAsli;
  }
});

test('temuan: koordinat salah → pesan format', async () => {
  const { ctx: c, sent } = ctx('spbu bukan-koordinat');
  await handle(c);
  assert.match(sent.reply[0], /Format|lat,lon/i);
});

test('temuan: layanan mati → pesan Indonesia', async () => {
  const fetchAsli = globalThis.fetch;
  globalThis.fetch = /** @type {any} */ (async () => ({ status: 500, ok: false, text: async () => '', json: async () => ({}) }));
  try {
    const { ctx: c, sent } = ctx('masjid -6.2,106.8');
    await handle(c);
    assert.match(sent.reply[0], /❌|tidak bisa dihubungi/i);
  } finally {
    globalThis.fetch = fetchAsli;
  }
});
