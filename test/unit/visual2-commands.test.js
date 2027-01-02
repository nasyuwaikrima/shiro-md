// Test command media visual 2.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { importWithTestData } from '../helper.js';

const { utility } = await importWithTestData(['src/commands/utility.js']);
const handle = utility.handle;

function ctx(text, overrides = {}) {
  const sent = {
    reply: /** @type {string[]} */ ([]),
    premium: /** @type {string[]} */ ([]),
    images: /** @type {Buffer[]} */ ([]),
    documents: /** @type {{ fileName?: string }[]} */ ([]),
  };
  const trimmed = String(text).trim();
  const head = trimmed.match(/^(\S+)(?:\s+([\s\S]*))?$/);
  const rest = head?.[2] || '';
  const parts = rest ? rest.split(/\s+/).filter(Boolean) : [];
  const c = {
    m: { chat: '6281@s.whatsapp.net', sender: '6281@s.whatsapp.net', key: { id: 'x' } },
    sock: {
      sendMessage: async (_c, payload) => {
        if (payload.image) sent.images.push(payload.image);
        if (payload.document) sent.documents.push({ fileName: payload.fileName });
        return {};
      },
    },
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

test('visual2: pengguna free ditolak', async () => {
  for (const cmd of ['feed', 'banner', 'batik', 'logo', 'sertifikatbatch']) {
    const { ctx: c, sent } = ctx(cmd, { isPremium: false });
    await handle(c);
    assert.equal(sent.premium.length, 1, cmd);
  }
});

test('.feed & .banner: gambar keluar', async () => {
  const feed = ctx('feed promo|Bedak jerawat|Rp 89.000|hijau');
  await handle(feed.ctx);
  assert.equal(feed.sent.images.length, 1);

  const feedKosong = ctx('feed');
  await handle(feedKosong.ctx);
  assert.match(feedKosong.sent.reply[0], /Format:/);

  const banner = ctx('banner Penjahit Nusantara|Belajar jahit bareng|ungu');
  await handle(banner.ctx);
  assert.equal(banner.sent.images.length, 1);
});

test('.batik & .logo: 4 motif & 3 bentuk', async () => {
  for (const motif of ['kawung', 'parang', 'truntum', 'mega']) {
    const b = ctx(`batik ${motif}`);
    await handle(b.ctx);
    assert.equal(b.sent.images.length, 1, motif);
  }

  const salah = ctx('batik geometrik-modern');
  await handle(salah.ctx);
  assert.match(salah.sent.reply[0], /❌/);

  for (const bentuk of ['lingkaran', 'kotak', 'perisai']) {
    const l = ctx(`logo BJ|${bentuk}`);
    await handle(l.ctx);
    assert.equal(l.sent.images.length, 1, bentuk);
  }

  const logoSalah = ctx('logo BUDI');
  await handle(logoSalah.ctx);
  assert.match(logoSalah.sent.reply[0], /❌/);
});

test('.sertifikatbatch: PDF multi-penerima', async () => {
  const ok = ctx('sertifikatbatch Pelatihan Jahit|12 Januari 2027|Siti Aminah;Budi Santoso;Citra|Sanggar Benang');
  await handle(ok.ctx);
  assert.equal(ok.sent.documents.length, 1);
  assert.match(ok.sent.reply[0], /terkirim/i);

  const kurang = ctx('sertifikatbatch Acara|12 Januari 2027');
  await handle(kurang.ctx);
  assert.match(kurang.sent.reply[0], /Format:|❌/);
});
