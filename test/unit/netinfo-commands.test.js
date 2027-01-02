// Test command net info (mock fetch global, tanpa jaringan).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { importWithTestData } from '../helper.js';

const { utility } = await importWithTestData(['src/commands/utility.js']);
const handle = utility.handle;

function ctx(text, overrides = {}) {
  const sent = {
    reply: /** @type {string[]} */ ([]),
    premium: /** @type {string[]} */ ([]),
    images: /** @type {any[]} */ ([]),
  };
  const trimmed = String(text).trim();
  const head = trimmed.match(/^(\S+)(?:\s+([\s\S]*))?$/);
  const rest = head?.[2] || '';
  const parts = rest ? rest.split(/\s+/).filter(Boolean) : [];
  const c = {
    m: { chat: '6281@s.whatsapp.net', sender: '6281@s.whatsapp.net', key: { id: 'x' } },
    sock: { sendMessage: async (chat, isi) => sent.images.push(isi) },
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

function pasangMock() {
  const fetchAsli = globalThis.fetch;
  const resJson = (obj) => ({ status: 200, ok: true, text: async () => JSON.stringify(obj), json: async () => obj });
  const resStatus = (n) => ({ status: n, ok: n < 300, text: async () => '', json: async () => ({}) });
  globalThis.fetch = /** @type {any} */ (async (url) => {
    const u = String(url);
    if (u.includes('ipwho.is')) return resJson({ ip: '1.2.3.4', country: 'Indonesia', city: 'Jakarta', connection: { isp: 'Telkom', asn: 7713 }, timezone: { id: 'Asia/Jakarta' } });
    if (u.includes('rdap.org')) return resJson({ ldhName: 'example.com', entities: [{ roles: ['registrar'], vcardArray: ['vcard', [['fn', {}, 'text', 'PT PANDI']]] }], events: [{ eventAction: 'expiration', eventDate: '2026-08-14T11:00:00Z' }], nameservers: [{ ldhName: 'NS1.EXAMPLE.COM' }] });
    if (u.includes('api.github.com/repos/') && u.includes('/releases/latest')) return resJson({ tag_name: 'v2.0.0', name: 'Rilis besar', published_at: '2026-01-01T00:00:00Z', body: 'Perbaikan stabil' });
    if (u.includes('api.github.com/repos/')) return resJson({ full_name: 'shiro-md/shiro-md', owner: { login: 'shiro-md' }, stargazers_count: 100, forks_count: 20, open_issues_count: 3, language: 'JavaScript', description: 'Bot WA', html_url: 'https://github.com/shiro-md/shiro-md' });
    if (u.includes('github.com') || u.includes('gitlab.com')) return resStatus(200);
    if (u.includes('instagram.com') || u.includes('tiktok.com')) return resStatus(404);
    if (u.includes('wallhaven')) return resJson({ data: [{ path: 'https://w/1.jpg', url: 'https://wallhaven.cc/w/1', resolution: '1920x1080' }, { path: 'https://w/2.jpg', url: 'https://wallhaven.cc/w/2', resolution: '2560x1440' }] });
    if (u.includes('pollinations.ai/text')) return { status: 200, ok: true, text: async () => 'Jawaban AI singkat.' };
    if (u.includes('contoh.id')) return { status: 200, ok: true, text: async () => '<html><title>Contoh Situs</title><meta name="description" content="Deskripsi situs contoh"></html>' };
    return resStatus(404);
  });
  return fetchAsli;
}

test('netinfo: .ipwhois & .domaincek & .githubstats & .githubrelease', async () => {
  const fetchAsli = pasangMock();
  try {
    const ip = ctx('ipwhois 1.2.3.4');
    await handle(ip.ctx);
    assert.match(ip.sent.reply[0], /Telkom|Jakarta/i);

    const domain = ctx('domaincek example.com');
    await handle(domain.ctx);
    assert.match(domain.sent.reply[0], /PANDI|openssl/i);

    const stats = ctx('githubstats shiro-md/shiro-md');
    await handle(stats.ctx);
    assert.match(stats.sent.reply[0], /100|JavaScript/i);

    const release = ctx('githubrelease shiro-md/shiro-md');
    await handle(release.ctx);
    assert.match(release.sent.reply[0], /v2\.0\.0/);
  } finally {
    globalThis.fetch = fetchAsli;
  }
});

test('netinfo: .usernamecek & .screenshot & .preview & .wallpaperweb & .stikerweb', async () => {
  const fetchAsli = pasangMock();
  try {
    const username = ctx('usernamecek budi.santoso');
    await handle(username.ctx);
    assert.match(username.sent.reply[0], /Diambil|Tersedia/i);

    const screenshot = ctx('screenshot https://contoh.id');
    await handle(screenshot.ctx);
    assert.match(screenshot.sent.reply[0], /thum\.io/);

    const preview = ctx('preview https://contoh.id');
    await handle(preview.ctx);
    assert.match(preview.sent.reply[0], /Contoh Situs/);

    const wp = ctx('wallpaperweb gunung');
    await handle(wp.ctx);
    assert.match(wp.sent.reply[0], /1920x1080|wallhaven/i);

    const stiker = ctx('stikerweb lucu');
    await handle(stiker.ctx);
    assert.match(stiker.sent.reply[0], /LINE|Telegram/i);
  } finally {
    globalThis.fetch = fetchAsli;
  }
});

test('netinfo: .gambarai & .aichat (premium)', async () => {
  const fetchAsli = pasangMock();
  try {
    const { ctx: c, sent } = ctx('gambarai kucing astronot', { isPremium: false });
    await handle(c);
    assert.equal(sent.premium.length, 1);

    const gambar = ctx('gambarai kucing astronot');
    await handle(gambar.ctx);
    assert.equal(gambar.sent.images.length, 1);

    const ai = ctx('aichat apa itu fotosintesis');
    await handle(ai.ctx);
    assert.match(ai.sent.reply[0], /fotosintesis|AI/i);
  } finally {
    globalThis.fetch = fetchAsli;
  }
});

test('netinfo: layanan mati → pesan Indonesia', async () => {
  const fetchAsli = globalThis.fetch;
  globalThis.fetch = /** @type {any} */ (async () => ({ status: 500, ok: false, text: async () => '', json: async () => ({}) }));
  try {
    const { ctx: c, sent } = ctx('ipwhois 1.2.3.4');
    await handle(c);
    assert.match(sent.reply[0], /❌|tidak bisa dihubungi/i);
  } finally {
    globalThis.fetch = fetchAsli;
  }
});
