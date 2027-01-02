// Test command studio media & QR lokal di utility.js.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { importWithTestData } from '../helper.js';
import sharp from 'sharp';

const { utility } = await importWithTestData(['src/commands/utility.js']);
const handle = utility.handle;

const GIF_1X1 = Buffer.from(
  'R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7',
  'base64',
);

async function gambar() {
  return sharp({ create: { width: 64, height: 64, channels: 3, background: 'red' } })
    .png()
    .toBuffer();
}

function ctx(text, overrides = {}) {
  const sent = {
    reply: /** @type {string[]} */ ([]),
    premium: /** @type {string[]} */ ([]),
    images: /** @type {Buffer[]} */ ([]),
    stickers: /** @type {Buffer[]} */ ([]),
  };
  const trimmed = String(text).trim();
  const head = trimmed.match(/^(\S+)(?:\s+([\s\S]*))?$/);
  const rest = head?.[2] || '';
  const parts = rest ? rest.split(/\s+/).filter(Boolean) : [];
  const c = {
    m: { chat: '6281@s.whatsapp.net', sender: '6281@s.whatsapp.net', key: { id: 'x' } },
    sock: {
      sendMessage: async (_chat, payload) => {
        if (payload.image) sent.images.push(payload.image);
        if (payload.sticker) sent.stickers.push(payload.sticker);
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
    quoted: null,
    mime: '',
    ...overrides,
  };
  return { ctx: c, sent };
}

const MEDIA = { mime: 'image/png', quoted: { download: async () => gambar() } };

test('command media: pengguna free ditolak dengan promo premium', async () => {
  for (const cmd of ['efek', 'meme', 'kolase', 'wallpaper', 'thumbnail', 'qrlogo', 'qrdecode', 'sticker2']) {
    const { ctx: c, sent } = ctx(cmd, { isPremium: false });
    await handle(c);
    assert.equal(sent.premium.length, 1, cmd);
    assert.match(sent.premium[0], /premium/i);
    assert.equal(sent.images.length + sent.stickers.length, 0, cmd);
  }
});

test('.efek: daftar jenis tanpa argumen, gambar diproses dengan argumen', async () => {
  const bantuan = ctx('efek');
  await handle(bantuan.ctx);
  assert.match(bantuan.sent.reply[0], /grayscale/);

  const proses = ctx('efek sepia', MEDIA);
  await handle(proses.ctx);
  assert.equal(proses.sent.images.length, 1);
  assert.match(proses.sent.images[0].toString('hex').slice(0, 4), /ffd8/); // JPEG

  const salah = ctx('efek neon', MEDIA);
  await handle(salah.ctx);
  assert.match(salah.sent.reply[0], /❌/);
});

test('.meme & .kolase: gambar keluar dari gambar yang direply', async () => {
  const meme = ctx('meme HIDUP ITU|SERU', MEDIA);
  await handle(meme.ctx);
  assert.equal(meme.sent.images.length, 1);

  const tanpaTeks = ctx('meme', MEDIA);
  await handle(tanpaTeks.ctx);
  assert.match(tanpaTeks.sent.reply[0], /Format:/);

  const kolase = ctx('kolase', MEDIA);
  await handle(kolase.ctx);
  assert.equal(kolase.sent.images.length, 1);
  const meta = await sharp(kolase.sent.images[0]).metadata();
  assert.ok(meta.width >= 500);
});

test('.wallpaper & .thumbnail: render gambar dari teks', async () => {
  const wp = ctx('wallpaper Pelan-pelan tapi terus|Shiro');
  await handle(wp.ctx);
  assert.equal(wp.sent.images.length, 1);
  const meta = await sharp(wp.sent.images[0]).metadata();
  assert.equal(meta.width, 1080);
  assert.equal(meta.height, 1350);

  const wpKosong = ctx('wallpaper');
  await handle(wpKosong.ctx);
  assert.match(wpKosong.sent.reply[0], /Format:/);

  const th = ctx('thumbnail Tutorial Jahit Tas|Untuk pemula');
  await handle(th.ctx);
  assert.equal(th.sent.images.length, 1);
  const metaTh = await sharp(th.sent.images[0]).metadata();
  assert.equal(metaTh.width, 1280);
  assert.equal(metaTh.height, 720);
});

test('.qr: generator lokal bwip-js, tanpa jaringan', async () => {
  const ok = ctx('qr https://shiro.md');
  await handle(ok.ctx);
  assert.equal(ok.sent.images.length, 1);
  const meta = await sharp(ok.sent.images[0]).metadata();
  assert.equal(meta.format, 'png');

  const kosong = ctx('qr');
  await handle(kosong.ctx);
  assert.match(kosong.sent.reply[0], /Contoh:/);
});

test('.qrlogo: QR tint dengan logo opsional', async () => {
  const polos = ctx('qrlogo wa.me/628xxx');
  await handle(polos.ctx);
  assert.equal(polos.sent.images.length, 1);

  const berlogo = ctx('qrlogo wa.me/628xxx', MEDIA);
  await handle(berlogo.ctx);
  assert.equal(berlogo.sent.images.length, 1);

  const kosong = ctx('qrlogo');
  await handle(kosong.ctx);
  assert.match(kosong.sent.reply[0], /Format:/);
});

test('.qrdecode: decoder belum tersedia dengan pesan jelas', async () => {
  const c = ctx('qrdecode', MEDIA);
  await handle(c.ctx);
  assert.match(c.sent.reply[0], /Decoder QR belum tersedia/);
});

test('.sticker2: GIF jadi stiker, non-GIF ditolak', async () => {
  const gif = ctx('sticker2', { mime: 'image/gif', quoted: { download: async () => GIF_1X1 } });
  await handle(gif.ctx);
  assert.equal(gif.sent.stickers.length, 1);

  const bukan = ctx('sticker2', MEDIA);
  await handle(bukan.ctx);
  assert.match(bukan.sent.reply[0], /GIF/);
});
