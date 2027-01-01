// Test toolkit gambar lokal (sharp): resize, crop, compress, watermark,
// convert, info, dan command premium .gambar.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import sharp from 'sharp';
import { importWithTestData } from '../helper.js';

const { 'image-tool': imageTool, utility } = await importWithTestData([
  'src/lib/image-tool.js',
  'src/commands/utility.js',
]);

/** PNG uji 100×80 merah polos. */
async function buatGambar() {
  return sharp({
    create: { width: 100, height: 80, channels: 3, background: { r: 200, g: 40, b: 40 } },
  })
    .png()
    .toBuffer();
}

test('resizeImage: lebar saja (aspect ratio), lebar+tinggi (cover), validasi', async () => {
  const src = await buatGambar();
  const lebar = await imageTool.resizeImage(src, { width: 50 });
  const meta = await sharp(lebar).metadata();
  assert.equal(meta.width, 50);
  assert.equal(meta.height, 40);

  const kotak = await imageTool.resizeImage(src, { width: 60, height: 60 });
  const metaKotak = await sharp(kotak).metadata();
  assert.equal(metaKotak.width, 60);
  assert.equal(metaKotak.height, 60);

  await assert.rejects(
    () => imageTool.resizeImage(src, { width: 5 }),
    /Lebar harus angka 16-3000/,
  );
  await assert.rejects(
    () => imageTool.resizeImage(src, { width: 5000 }),
    /Lebar harus angka 16-3000/,
  );
  await assert.rejects(
    () => imageTool.resizeImage(src, { width: 100, height: 'besar' }),
    /Tinggi harus angka 16-3000/,
  );
});

test('cropImage: dimensi persis center + validasi', async () => {
  const src = await buatGambar();
  const hasil = await imageTool.cropImage(src, { width: 40, height: 80 });
  const meta = await sharp(hasil).metadata();
  assert.equal(meta.width, 40);
  assert.equal(meta.height, 80);

  await assert.rejects(
    () => imageTool.cropImage(src, { width: 10, height: 80 }),
    /Lebar harus angka 16-3000/,
  );
  await assert.rejects(
    () => imageTool.cropImage(src, { width: 100, height: 8000 }),
    /Tinggi harus angka 16-3000/,
  );
});

test('compressImage: JPEG kualitas + validasi rentang', async () => {
  const src = await buatGambar();
  const hasil = await imageTool.compressImage(src, { quality: 30 });
  const meta = await sharp(hasil).metadata();
  assert.equal(meta.format, 'jpeg');

  await assert.rejects(
    () => imageTool.compressImage(src, { quality: 5 }),
    /Kualitas harus angka 10-95/,
  );
  await assert.rejects(
    () => imageTool.compressImage(src, { quality: 100 }),
    /Kualitas harus angka 10-95/,
  );
});

test('watermarkImage: dimensi tetap, teks wajib, maks 60 karakter', async () => {
  const src = await buatGambar();
  const hasil = await imageTool.watermarkImage(src, { text: '© Shiro MD' });
  const meta = await sharp(hasil).metadata();
  assert.equal(meta.width, 100);
  assert.equal(meta.height, 80);

  await assert.rejects(
    () => imageTool.watermarkImage(src, { text: '   ' }),
    /Teks watermark tidak boleh kosong/,
  );
  await assert.rejects(
    () => imageTool.watermarkImage(src, { text: 'x'.repeat(61) }),
    /maksimal 60 karakter/,
  );
});

test('convertImage: jpeg/png/webp dan format tidak dikenal', async () => {
  const src = await buatGambar();
  for (const [format, expect] of [
    ['jpeg', 'jpeg'],
    ['png', 'png'],
    ['webp', 'webp'],
  ]) {
    const out = await imageTool.convertImage(src, { format });
    const meta = await sharp(out).metadata();
    assert.equal(meta.format, expect);
  }
  await assert.rejects(
    () => imageTool.convertImage(src, { format: 'bmp' }),
    /Format "bmp" tidak dikenal/,
  );
});

test('imageInfo & ekstensiFormat', async () => {
  const info = await imageTool.imageInfo(await buatGambar());
  assert.equal(info.width, 100);
  assert.equal(info.height, 80);
  assert.equal(info.format, 'png');
  assert.ok(info.sizeBytes > 0);
  assert.equal(imageTool.ekstensiFormat('jpeg'), 'jpg');
  assert.equal(imageTool.ekstensiFormat('png'), 'png');
});

function ctxGambar(text, overrides = {}) {
  const sent = {
    reply: /** @type {string[]} */ ([]),
    premium: /** @type {string[]} */ ([]),
    images: /** @type {{ mimetype?: string, buffer: Buffer }[]} */ ([]),
    documents: /** @type {{ fileName?: string, mimetype?: string, buffer: Buffer }[]} */ ([]),
  };
  const trimmed = String(text).trim();
  const head = trimmed.match(/^(\S+)(?:\s+([\s\S]*))?$/);
  const rest = head?.[2] || '';
  const parts = rest ? rest.split(/\s+/).filter(Boolean) : [];
  const ctx = {
    m: { chat: '6281@s.whatsapp.net', sender: '6281@s.whatsapp.net', key: { id: 'x' } },
    sock: {
      sendMessage: async (_chat, payload) => {
        if (payload.image) sent.images.push({ mimetype: payload.mimetype, buffer: payload.image });
        if (payload.document) sent.documents.push({ fileName: payload.fileName, mimetype: payload.mimetype, buffer: payload.document });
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
  return { ctx, sent };
}

test('.gambar: pengguna free ditolak dengan promo premium', async () => {
  for (const cmd of ['gambar resize 50', 'imgtool crop 100 100', 'gambar']) {
    const { ctx, sent } = ctxGambar(cmd, { isPremium: false });
    await utility.handle(ctx);
    assert.equal(sent.premium.length, 1, cmd);
    assert.match(sent.premium[0], /premium/i);
    assert.equal(sent.reply.length, 0, cmd);
  }
});

test('.gambar: resize, crop, compress, watermark, convert, dan validasi', async () => {
  const src = await buatGambar();
  const quotedImage = {
    download: async () => src,
    msg: {},
  };

  const resize = ctxGambar('gambar resize 50', { mime: 'image/png', quoted: quotedImage });
  await utility.handle(resize.ctx);
  assert.match(resize.sent.reply[0], /✅ \*Resize\*/);
  assert.ok(resize.sent.reply[0].includes('50×40'));
  assert.equal(resize.sent.images.length, 1);

  const crop = ctxGambar('gambar crop 60 40', { mime: 'image/png', quoted: quotedImage });
  await utility.handle(crop.ctx);
  assert.match(crop.sent.reply[0], /✅ \*Crop\*/);
  assert.ok(crop.sent.reply[0].includes('60×40'));

  const compress = ctxGambar('gambar compress 40', { mime: 'image/png', quoted: quotedImage });
  await utility.handle(compress.ctx);
  assert.match(compress.sent.reply[0], /✅ \*Compress \(JPEG\)\*/);
  assert.ok(compress.sent.reply[0].includes('jpeg'));

  const watermark = ctxGambar('gambar watermark © Shiro MD', { mime: 'image/png', quoted: quotedImage });
  await utility.handle(watermark.ctx);
  assert.match(watermark.sent.reply[0], /✅ \*Watermark\*/);

  const convert = ctxGambar('gambar convert webp', { mime: 'image/png', quoted: quotedImage });
  await utility.handle(convert.ctx);
  assert.match(convert.sent.reply[0], /🔄 \*Convert ke webp\*/);
  assert.equal(convert.sent.documents.length, 1);
  assert.equal(convert.sent.documents[0].fileName, 'convert.webp');

  const tanpaGambar = ctxGambar('gambar resize 50');
  await utility.handle(tanpaGambar.ctx);
  assert.match(tanpaGambar.sent.reply[0], /Kirim\/quote gambar dulu/);

  const resizeSalah = ctxGambar('gambar resize 5', { mime: 'image/png', quoted: quotedImage });
  await utility.handle(resizeSalah.ctx);
  assert.match(resizeSalah.sent.reply[0], /❌ Lebar harus angka 16-3000/);

  const cropTanpaTinggi = ctxGambar('gambar crop 100', { mime: 'image/png', quoted: quotedImage });
  await utility.handle(cropTanpaTinggi.ctx);
  assert.match(cropTanpaTinggi.sent.reply[0], /\.gambar crop <lebar> <tinggi>/);

  const kualitasSalah = ctxGambar('gambar compress 200', { mime: 'image/png', quoted: quotedImage });
  await utility.handle(kualitasSalah.ctx);
  assert.match(kualitasSalah.sent.reply[0], /❌ Kualitas harus angka 10-95/);

  const formatSalah = ctxGambar('gambar convert bmp', { mime: 'image/png', quoted: quotedImage });
  await utility.handle(formatSalah.ctx);
  assert.match(formatSalah.sent.reply[0], /❌ Format "bmp" tidak dikenal/);

  const subSalah = ctxGambar('gambar ngawur', { mime: 'image/png', quoted: quotedImage });
  await utility.handle(subSalah.ctx);
  assert.match(subSalah.sent.reply[0], /tidak dikenal/);

  const bantuan = ctxGambar('gambar');
  await utility.handle(bantuan.ctx);
  assert.match(bantuan.sent.reply[0], /Format:/);
  assert.match(bantuan.sent.reply[0], /\.gambar watermark <teks>/);
});
