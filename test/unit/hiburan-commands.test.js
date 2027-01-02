// Test command hiburan (mock fetch, tanpa jaringan).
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

test('hiburan: pengguna free ditolak', async () => {
  for (const cmd of ['anime', 'film']) {
    const { ctx: c, sent } = ctx(cmd, { isPremium: false });
    await handle(c);
    assert.equal(sent.premium.length, 1, cmd);
  }
});

test('.anime & .animewed & .film & .topfilm (mock fetch global)', async () => {
  // Mock globalThis.fetch supaya command test bisa jalan tanpa jaringan.
  const fetchAsli = globalThis.fetch;
  const jsonAnime = { data: [{ mal_id: 5114, title: 'Fullmetal Alchemist: Brotherhood', year: 2009, score: 9.09, episodes: 64, status: 'Finished Airing', synopsis: 'Dua saudara mencari batu filsuf.' }] };
  const jsonJadwal = { data: [{ mal_id: 21, title: 'One Piece', episodes: null, score: 8.7, status: 'Currently Airing', synopsis: 'Bajak laut topi jerami.' }] };
  /** @type {any} */
  const mockFetch = async (url) => {
    const u = String(url);
    if (u.includes('/schedules')) return { status: 200, ok: true, json: async () => jsonJadwal };
    return { status: 200, ok: true, json: async () => jsonAnime };
  };
  globalThis.fetch = /** @type {any} */ (mockFetch);
  try {
    const anime = ctx('anime fullmetal');
    await handle(anime.ctx);
    assert.match(anime.sent.reply[0], /Fullmetal|9\.09/i);

    const jadwal = ctx('animewed sabtu');
    await handle(jadwal.ctx);
    assert.match(jadwal.sent.reply[0], /One Piece/);

    const film = ctx('film fullmetal');
    await handle(film.ctx);
    assert.ok(film.sent.reply[0].length > 10);

    const top = ctx('topfilm');
    await handle(top.ctx);
    assert.ok(top.sent.reply[0].length > 10);
  } finally {
    globalThis.fetch = fetchAsli;
  }
});

test('.anime: layanan mati → pesan Indonesia', async () => {
  const fetchAsli = globalThis.fetch;
  globalThis.fetch = /** @type {any} */ (async () => ({ status: 500, ok: false, json: async () => ({}) }));
  try {
    const { ctx: c, sent } = ctx('anime fullmetal');
    await handle(c);
    assert.match(sent.reply[0], /❌|tidak bisa dihubungi/i);
  } finally {
    globalThis.fetch = fetchAsli;
  }
});

test('.jadtv (parser murni) & .eventjadwal (bank statis)', async () => {
  const html = '<table><tr><td>19:00</td><td>Berita Utama</td></tr><tr><td>20:30</td><td>Sinema Indonesia</td></tr></table>';
  const jad = ctx(`jadtv ${html}`);
  await handle(jad.ctx);
  assert.match(jad.sent.reply[0], /19:00|Berita/i);

  const jadSalah = ctx('jadtv <div>tanpa tabel</div>');
  await handle(jadSalah.ctx);
  assert.match(jadSalah.sent.reply[0], /Struktur|❌/i);

  const event = ctx('eventjadwal Yogyakarta');
  await handle(event.ctx);
  assert.match(event.sent.reply[0], /Yogyakarta|Prambanan|tahunan/i);
});
