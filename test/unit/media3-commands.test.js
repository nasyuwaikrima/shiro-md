// Test command media desain.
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

const kirimGambar = (hasil) => hasil.sent.images.filter((i) => i.image);

async function buatPng() {
  const sharp = (await import('sharp')).default;
  return sharp({ create: { width: 50, height: 50, channels: 3, background: '#0ea5e9' } }).png().toBuffer();
}

test('media3: pengguna free ditolak (yang premium)', async () => {
  for (const cmd of ['infografis', 'spanduk', 'chart', 'kartunama']) {
    const { ctx: c, sent } = ctx(cmd, { isPremium: false });
    await handle(c);
    assert.equal(sent.premium.length, 1, cmd);
  }
});

test('.infografis & .chart & .spanduk & .slide & .logoteks (buffer)', async () => {
  const info = ctx('infografis Tips Hemat | catat pemasukan;siapkan dana darurat;hindari utang konsumtif');
  await handle(info.ctx);
  assert.equal(kirimGambar(info).length, 1);

  const chart = ctx('chart Jan,120\nFeb,150 | bar | Penjualan');
  await handle(chart.ctx);
  assert.equal(kirimGambar(chart).length, 1);

  const spanduk = ctx('spanduk Buka Warung Baru | Murah & Enak | 4x1');
  await handle(spanduk.ctx);
  assert.equal(kirimGambar(spanduk).length, 1);

  const slide = ctx('slide Laporan Bulan Januari | omzet naik;pelanggan puas | 3 | gelap');
  await handle(slide.ctx);
  assert.equal(kirimGambar(slide).length, 1);

  const logo = ctx('logoteks SHIRO | tebal');
  await handle(logo.ctx);
  assert.equal(kirimGambar(logo).length, 1);
});

test('.backdrop & .mockuphp & .storyig & .enhance (media)', async () => {
  const media = await buatPng();
  const base = { mime: 'image/jpeg', quoted: { download: async () => media } };

  const backdrop = ctx('backdrop Budi Santoso', base);
  await handle(backdrop.ctx);
  assert.equal(kirimGambar(backdrop).length, 1);

  const hp = ctx('mockuphp', base);
  await handle(hp.ctx);
  assert.equal(kirimGambar(hp).length, 1);

  const story = ctx('storyig Diskon Hari Ini | cek katalog', base);
  await handle(story.ctx);
  assert.equal(kirimGambar(story).length, 1);

  const enhance = ctx('enhance', base);
  await handle(enhance.ctx);
  assert.equal(kirimGambar(enhance).length, 1);
});

test('.kartunama & .vcardqr & .avatarpixel & .wallpaperpola & .idcard (buffer)', async () => {
  const kartu = ctx('kartunama Rina Wijaya | Owner | Toko Rina | 081234567890');
  await handle(kartu.ctx);
  assert.equal(kirimGambar(kartu).length, 1);

  const vcard = ctx('vcardqr Rina | 081234567890');
  await handle(vcard.ctx);
  assert.equal(kirimGambar(vcard).length, 1);

  const avatar = ctx('avatarpixel shiro');
  await handle(avatar.ctx);
  assert.equal(kirimGambar(avatar).length, 1);

  const wallpaper = ctx('wallpaperpola polkadot | #38bdf8');
  await handle(wallpaper.ctx);
  assert.equal(kirimGambar(wallpaper).length, 1);

  const idcard = ctx('idcard Budi | Seminar Komunitas | Panitia');
  await handle(idcard.ctx);
  assert.equal(kirimGambar(idcard).length, 1);
});

test('.brosur & .gifteks & error path', async () => {
  const brosur = ctx('brosur Event Komunitas | Tentang | Acara | Daftar | #0f766e');
  await handle(brosur.ctx);
  assert.equal(kirimGambar(brosur).length, 1);

  const gif = ctx('gifteks Diskon 50%');
  await handle(gif.ctx);
  assert.match(gif.sent.reply[0], /ffmpeg/);

  const gifSalah = ctx('gifteks');
  await handle(gifSalah.ctx);
  assert.match(gifSalah.sent.reply[0], /❌/);

  const chartSalah = ctx('chart bukan-csv');
  await handle(chartSalah.ctx);
  assert.match(chartSalah.sent.reply[0], /❌/);
});
