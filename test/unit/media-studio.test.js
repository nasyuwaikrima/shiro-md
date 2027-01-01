// Test studio media lokal: efek foto, meme, kolase, wallpaper, thumbnail,
// QR/barcode, QR berlogo, dan GIF ke stiker WEBP.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import sharp from 'sharp';
import { importWithTestData } from '../helper.js';

const { 'media-studio': mediaStudio, 'qr-studio': qrStudio, 'sticker-gif': stickerGif } =
  await importWithTestData([
    'src/lib/media-studio.js',
    'src/lib/qr-studio.js',
    'src/lib/sticker-gif.js',
  ]);

/** Gambar uji JPEG polos. */
async function buatGambar(width = 100, height = 100, warna = 'red') {
  return sharp({ create: { width, height, channels: 3, background: warna } })
    .jpeg()
    .toBuffer();
}

const PNG_MAGIC = '89504e47';

/** GIF89a valid 1×1 (palet hitam-putih). */
const GIF_MINI = Buffer.from(
  'R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7',
  'base64',
);

test('efekFoto: semua jenis menghasilkan JPEG & validasi jenis', async () => {
  const src = await buatGambar();
  for (const jenis of mediaStudio.EFEK_FOTO_LIST) {
    const out = await mediaStudio.efekFoto(src, jenis);
    const meta = await sharp(out).metadata();
    assert.equal(meta.format, 'jpeg', jenis);
    assert.equal(meta.width, 100, jenis);
    assert.equal(meta.height, 100, jenis);
  }
  await assert.rejects(
    () => mediaStudio.efekFoto(src, 'ngawur'),
    /Jenis efek tidak dikenal.*grayscale, sepia/,
  );
});

test('memeCaption: teks atas & bawah jadi PNG, teks wajib', async () => {
  const src = await buatGambar(400, 300);
  const out = await mediaStudio.memeCaption(src, 'teks atas', 'teks bawah');
  const meta = await sharp(out).metadata();
  assert.equal(meta.format, 'png');
  assert.equal(meta.width, 400);
  assert.equal(meta.height, 300);

  const hanyaAtas = await mediaStudio.memeCaption(src, 'teks atas');
  const metaAtas = await sharp(hanyaAtas).metadata();
  assert.equal(metaAtas.format, 'png');
  assert.equal(metaAtas.width, 400);

  const panjang = await mediaStudio.memeCaption(src, 'kata '.repeat(16).trim());
  const metaPanjang = await sharp(panjang).metadata();
  assert.equal(metaPanjang.format, 'png');

  await assert.rejects(() => mediaStudio.memeCaption(src, ''), /Teks atas wajib diisi/);
  await assert.rejects(() => mediaStudio.memeCaption(src, 'a'.repeat(101)), /maksimal 100/);
});

test('kolaseFoto: grid 2 & 6 gambar dengan gap, validasi jumlah & kolom', async () => {
  const src = await buatGambar(320, 240);
  const dua = await mediaStudio.kolaseFoto([src, src]);
  const meta = await sharp(dua).metadata();
  assert.equal(meta.format, 'jpeg');
  assert.equal(meta.width, 2 * 500 + 8);
  assert.equal(meta.height, 500);

  const enam = await mediaStudio.kolaseFoto([src, src, src, src, src, src], { kolom: 3 });
  const meta6 = await sharp(enam).metadata();
  assert.equal(meta6.format, 'jpeg');
  assert.equal(meta6.width, 3 * 500 + 2 * 8);
  assert.equal(meta6.height, 2 * 500 + 8);

  await assert.rejects(() => mediaStudio.kolaseFoto([src]), /butuh 2-6 gambar/);
  await assert.rejects(
    () => mediaStudio.kolaseFoto([src, src, src, src, src, src, src]),
    /butuh 2-6 gambar/,
  );
  await assert.rejects(() => mediaStudio.kolaseFoto([src, src], { kolom: 5 }), /Kolom harus/);
});

test('wallpaperKutipan: 1080×1350 PNG + penulis + validasi', async () => {
  const out = await mediaStudio.wallpaperKutipan({
    teks: 'Kerja rapi itu seni yang dilatih tiap hari',
    penulis: 'Bu Sari',
  });
  const meta = await sharp(out).metadata();
  assert.equal(meta.format, 'png');
  assert.equal(meta.width, 1080);
  assert.equal(meta.height, 1350);

  const tanpaPenulis = await mediaStudio.wallpaperKutipan({ teks: 'x' });
  const meta2 = await sharp(tanpaPenulis).metadata();
  assert.equal(meta2.format, 'png');
  assert.equal(meta2.width, 1080);

  await assert.rejects(
    () => mediaStudio.wallpaperKutipan({ teks: '   ' }),
    /Teks kutipan wajib diisi/,
  );
  await assert.rejects(
    () => mediaStudio.wallpaperKutipan({ teks: 'a'.repeat(301) }),
    /maksimal 300/,
  );
  await assert.rejects(
    () => mediaStudio.wallpaperKutipan({ teks: 'hai', warna: 'merah' }),
    /harus kode hex/,
  );
});

test('buatThumbnail: 1280×720 PNG + sub judul + validasi', async () => {
  const out = await mediaStudio.buatThumbnail({
    judul: 'Tips Jahit Cepat',
    sub: 'untuk pemula',
  });
  const meta = await sharp(out).metadata();
  assert.equal(meta.format, 'png');
  assert.equal(meta.width, 1280);
  assert.equal(meta.height, 720);

  const tanpaSub = await mediaStudio.buatThumbnail({ judul: 'Judul Saja' });
  const meta2 = await sharp(tanpaSub).metadata();
  assert.equal(meta2.format, 'png');
  assert.equal(meta2.width, 1280);

  await assert.rejects(() => mediaStudio.buatThumbnail({ judul: '' }), /Judul wajib diisi/);
  await assert.rejects(() => mediaStudio.buatThumbnail({ judul: 'a'.repeat(121) }), /maksimal 120/);
  await assert.rejects(
    () => mediaStudio.buatThumbnail({ judul: 'ok', sub: 'b'.repeat(121) }),
    /maksimal 120/,
  );
});

test('buatQr & buatBarcode: PNG valid + validasi', async () => {
  const qr = await qrStudio.buatQr('https://benangku.id');
  assert.equal(qr.subarray(0, 4).toString('hex'), PNG_MAGIC);
  const metaQr = await sharp(qr).metadata();
  assert.equal(metaQr.format, 'png');

  const qrBesar = await qrStudio.buatQr('https://benangku.id', { scale: 16 });
  const metaBesar = await sharp(qrBesar).metadata();
  assert.ok((metaBesar.width ?? 0) > (metaQr.width ?? 0));

  const barcode = await qrStudio.buatBarcode('SHIRO-001');
  assert.equal(barcode.subarray(0, 4).toString('hex'), PNG_MAGIC);
  const barcode39 = await qrStudio.buatBarcode('SHIRO-001', { symbology: 'code39' });
  assert.equal(barcode39.subarray(0, 4).toString('hex'), PNG_MAGIC);

  await assert.rejects(() => qrStudio.buatQr('   '), /Teks QR wajib diisi/);
  await assert.rejects(() => qrStudio.buatQr('a'.repeat(1001)), /maksimal 1000/);
  await assert.rejects(() => qrStudio.buatBarcode(''), /Teks barcode wajib diisi/);
  await assert.rejects(
    () => qrStudio.buatBarcode('tes', { symbology: 'ngawur' }),
    /Simbologi barcode tidak dikenal/,
  );
});

test('decodeQr: selalu gagal dengan pesan jelas', async () => {
  await assert.rejects(
    () => qrStudio.decodeQr(Buffer.from('bukan qr')),
    /Decoder QR belum tersedia di server/,
  );
});

test('qrBerlogo: tanpa logo & dengan logo tetap PNG', async () => {
  const polos = await qrStudio.qrBerlogo({ data: 'https://benangku.id' });
  assert.equal(polos.subarray(0, 4).toString('hex'), PNG_MAGIC);
  const metaPolos = await sharp(polos).metadata();
  assert.equal(metaPolos.format, 'png');

  const logo = await sharp({
    create: { width: 80, height: 80, channels: 3, background: '#b91c1c' },
  })
    .png()
    .toBuffer();
  const denganLogo = await qrStudio.qrBerlogo({
    data: 'https://benangku.id',
    dark: '#1d4ed8',
    logo,
  });
  assert.equal(denganLogo.subarray(0, 4).toString('hex'), PNG_MAGIC);
  const metaLogo = await sharp(denganLogo).metadata();
  assert.equal(metaLogo.format, 'png');

  await assert.rejects(() => qrStudio.qrBerlogo({ data: '' }), /Teks QR wajib diisi/);
  await assert.rejects(
    () => qrStudio.qrBerlogo({ data: 'tes', dark: 'merah' }),
    /harus kode hex/,
  );
});

test('gifKeWebpSticker: GIF mini jadi WEBP, non-GIF ditolak', async () => {
  const out = await stickerGif.gifKeWebpSticker(GIF_MINI);
  const meta = await sharp(out).metadata();
  assert.equal(meta.format, 'webp');

  const outKecil = await stickerGif.gifKeWebpSticker(GIF_MINI, { maxSize: 64 });
  const metaKecil = await sharp(outKecil).metadata();
  assert.equal(metaKecil.format, 'webp');
  assert.equal(metaKecil.width, 64);

  const png = await sharp({
    create: { width: 100, height: 100, channels: 3, background: '#000000' },
  })
    .png()
    .toBuffer();
  await assert.rejects(() => stickerGif.gifKeWebpSticker(png), /Kirim file GIF/);
  await assert.rejects(() => stickerGif.gifKeWebpSticker(Buffer.from('bukan gambar')), /Kirim file GIF/);
});
