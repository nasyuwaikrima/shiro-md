// Test media3: 18 fitur media desain (#603-#620): infografis, chart CSV,
// spanduk, backdrop meeting, slide, label kemasan, mockup HP & kaos, kartu
// nama + vCard QR, avatar pixel, wallpaper 4K, brosur lipat tiga, story,
// thumbnail marketplace, enhance, GIF teks berjalan, logo teks, poster
// motivasi, ID card (+ QR).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import sharp from 'sharp';

import {
  infografisBuat, chartBuat, spandukBuat, backdropBuat, slideBuat,
  labelKemasanBuat, mockupHp, mockupKaos, kartuNamaBuat, vCardQrBuat,
  avatarPixelBuat, wallpaperPolaBuat, brosurBuat, storyBuat,
  thumbnailMarketplaceBuat, enhanceBuat, gifTeksPerintah, logoTeksBuat,
  posterMotivasiBuat, idCardBuat, idCardQrBuat, INFOGRAFIS_MAKS_POIN,
  SPANDUK_UKURAN, WALLPAPER_POLA, LOGO_GAYA, CHART_JENIS, SLIDE_TEMA,
} from '../../src/lib/media3.js';

const PNG_MAGIC = Buffer.from([0x89, 0x50, 0x4e, 0x47]);

/** PNG uji polos. */
async function buatPng(width = 50, height = 50, warna = 'red') {
  return sharp({ create: { width, height, channels: 3, background: warna } }).png().toBuffer();
}

/** Pastikan buffer PNG valid (magic bytes) + ukuran benar. */
async function cekMeta(buffer, lebar, tinggi) {
  assert.ok(buffer.subarray(0, 4).equals(PNG_MAGIC), 'magic bytes PNG');
  const meta = await sharp(buffer).metadata();
  if (lebar) assert.equal(meta.width, lebar);
  if (tinggi) assert.equal(meta.height, tinggi);
  return meta;
}

// ---------------- #603 infografis ----------------

test('infografisBuat: 1080x1350, header + poin bernomor + footer', async () => {
  const h = await infografisBuat({
    judul: 'Panduan Gampar Cepat',
    poin: ['Siapkan bahan', 'Ukur tepung & gula', 'Aduk sampai rata, lalu tuang ke loyang'],
    warna: '#0f766e',
  });
  await cekMeta(h.buffer, 1080, 1350);
  assert.equal(h.info.jumlahPoin, 3);
  assert.equal(h.info.lebar, 1080);
  assert.match(h.teks, /Infografis "Panduan Gampar Cepat"/);
  assert.match(h.teks, /3 poin/);
});

test('infografisBuat: poin panjang & kata tak putus tidak error; validasi ditolak', async () => {
  const h = await infografisBuat({ judul: 'Judul', poin: ['a'.repeat(60), 'kata sangat panjang '.repeat(3).trim()] });
  assert.equal(h.info.jumlahPoin, 2);
  await assert.rejects(() => infografisBuat({ judul: 'x', poin: [] }), /1-6 item/);
  await assert.rejects(() => infografisBuat({ judul: 'x', poin: ['a', 'b', 'c', 'd', 'e', 'f', 'g'] }), /1-6 item/);
  await assert.rejects(() => infografisBuat({ judul: 'x', poin: 'bukan array' }), /1-6 item/);
  await assert.rejects(() => infografisBuat({ judul: '', poin: ['a'] }), /Judul wajib diisi/);
  assert.equal(INFOGRAFIS_MAKS_POIN, 6);
});

// ---------------- #604 chart CSV ----------------

test('chartBuat: bar chart 1080x720 dari CSV valid, skala cantik', async () => {
  const h = await chartBuat('Jan,120\nFeb,80\nMar,240\nApr,60', { judul: 'Penjualan' });
  await cekMeta(h.buffer, 1080, 720);
  assert.equal(h.info.jenis, 'bar');
  assert.equal(h.info.jumlahData, 4);
  assert.equal(h.info.nilaiMax, 240);
  assert.equal(h.info.skalaMaks, 250);
  assert.match(h.teks, /batang/);
});

test('chartBuat: line chart; CSV salah kolom, kurang baris, nilai bukan angka ditolak', async () => {
  const h = await chartBuat('Senin,10\nSelasa,20', { jenis: 'line' });
  await cekMeta(h.buffer, 1080, 720);
  assert.equal(h.info.jenis, 'line');
  await assert.rejects(() => chartBuat('Jan,10'), /minimal 2 baris/);
  await assert.rejects(() => chartBuat('Jan,10,5\nFeb,20'), /tepat 2 kolom/);
  await assert.rejects(() => chartBuat('Jan,abc\nFeb,20'), /bukan angka/);
  await assert.rejects(() => chartBuat('Jan,-5\nFeb,20'), /harus 0 atau lebih/);
  await assert.rejects(() => chartBuat('Jan,1\nFeb,2', { jenis: 'pie' }), /bar, line/);
});

// ---------------- #605 spanduk ----------------

test('spandukBuat: 3x1 → 3000x1000, 5x1 → 5000x1000 + info cetak cm', async () => {
  const h = await spandukBuat({ teks: 'GRAND OPENING', subTeks: 'Diskon 30% semua produk', ukuran: '3x1' });
  await cekMeta(h.buffer, 3000, 1000);
  assert.equal(h.info.cetakCm, '300x100');
  assert.equal(h.info.dpi, 100);
  const h5 = await spandukBuat({ teks: 'LUMBUNG PAK MIN', ukuran: '5x1', warna: '#b91c1c' });
  await cekMeta(h5.buffer, 5000, 1000);
  assert.equal(h5.info.cetakCm, '500x100');
  assert.equal(SPANDUK_UKURAN['4x1'].lebarPx, 4000);
  await assert.rejects(() => spandukBuat({ teks: 'x', ukuran: '2x3' }), /3x1, 4x1, 5x1/);
  await assert.rejects(() => spandukBuat({ teks: '' }), /Teks spanduk wajib diisi/);
});

// ---------------- #606 backdrop ----------------

test('backdropBuat: 1920x1080 foto blur + overlay + teks nama; warna salah ditolak', async () => {
  const src = await buatPng(300, 200, '#22c55e');
  const h = await backdropBuat(src, { teks: 'Andi Pratama' });
  await cekMeta(h.buffer, 1920, 1080);
  assert.equal(h.info.teks, 'Andi Pratama');
  assert.equal(h.info.overlayWarna, '#1e293b');
  await assert.rejects(() => backdropBuat(src, { overlayWarna: 'biru' }), /kode hex 6 digit/);
  await assert.rejects(() => backdropBuat(Buffer.alloc(0)), /buffer yang tidak kosong/);
});

// ---------------- #607 slide ----------------

test('slideBuat: terang & gelap 1920x1080 dengan isi + nomor; tema & isi ditolak', async () => {
  const src = { judul: 'Rencana Produksi Q3', isi: ['Tambah 2 mesin jahit', 'Latih 5 tukang baru', 'Evaluasi tiap pekan'], nomor: 3 };
  const terang = await slideBuat(src);
  await cekMeta(terang.buffer, 1920, 1080);
  assert.equal(terang.info.tema, 'terang');
  assert.equal(terang.info.jumlahIsi, 3);
  assert.equal(terang.info.nomor, 3);
  const gelap = await slideBuat({ judul: 'Judul', tema: 'gelap' });
  await cekMeta(gelap.buffer, 1920, 1080);
  assert.equal(gelap.info.jumlahIsi, 0);
  await assert.rejects(() => slideBuat({ judul: 'x', tema: 'neon' }), /terang, gelap/);
  await assert.rejects(() => slideBuat({ judul: 'x', isi: ['1', '2', '3', '4', '5'] }), /maksimal 4 poin/);
  await assert.rejects(() => slideBuat({ judul: 'x', nomor: 0 }), /1-999/);
  assert.equal(SLIDE_TEMA.length, 2);
});

// ---------------- #608 label kemasan ----------------

test('labelKemasanBuat: 900x1200 foto + nama + komposisi + berat', async () => {
  const src = await buatPng(200, 300, '#f59e0b');
  const h = await labelKemasanBuat(src, {
    namaProduk: 'Keripik Singkong Balado',
    komposisi: 'Singkong, cabai balado, minyak kelapa, garam laut',
    berat: '250 g',
  });
  await cekMeta(h.buffer, 900, 1200);
  assert.equal(h.info.namaProduk, 'Keripik Singkong Balado');
  assert.equal(h.info.berat, '250 g');
  assert.match(h.teks, /250 g/);
  await assert.rejects(() => labelKemasanBuat(src, { namaProduk: '  ' }), /Nama produk wajib diisi/);
  await assert.rejects(() => labelKemasanBuat(src, { namaProduk: 'x', komposisi: 'y'.repeat(121) }), /maksimal 120/);
});

// ---------------- #609 mockup HP & kaos ----------------

test('mockupHp: 1080x2160 dengan layar 900x2020', async () => {
  const src = await buatPng(400, 800, '#3b82f6');
  const h = await mockupHp(src);
  await cekMeta(h.buffer, 1080, 2160);
  assert.equal(h.info.layar, '900x2020');
  assert.match(h.teks, /Mockup HP/);
  await assert.rejects(() => mockupHp(/** @type {any} */ ('bukan buffer')), /buffer yang tidak kosong/);
});

test('mockupKaos: 1200x1200 foto di dada; warna hex divalidasi', async () => {
  const src = await buatPng(100, 100, '#ef4444');
  const h = await mockupKaos(src, { warna: '#1d4ed8' });
  await cekMeta(h.buffer, 1200, 1200);
  assert.equal(h.info.warna, '#1d4ed8');
  await assert.rejects(() => mockupKaos(src, { warna: 'merah' }), /kode hex 6 digit/);
});

// ---------------- #610 kartu nama + vCard QR ----------------

test('kartuNamaBuat: 1080x600 identitas rapi; telepon & email divalidasi', async () => {
  const h = await kartuNamaBuat({
    nama: 'Siti Rahmawati',
    jabatan: 'Pemilik',
    perusahaan: 'Konveksi Siti',
    telepon: '+6281234567890',
    email: 'siti@konveksi.id',
  });
  await cekMeta(h.buffer, 1080, 600);
  assert.equal(h.info.telepon, '+6281234567890');
  assert.equal(h.info.perusahaan, 'Konveksi Siti');
  await assert.rejects(() => kartuNamaBuat({ nama: 'A', telepon: 'telepon' }), /tidak valid/);
  await assert.rejects(() => kartuNamaBuat({ nama: 'A', telepon: '0812' }), /tidak valid/);
  await assert.rejects(() => kartuNamaBuat({ nama: 'A', telepon: '+6281234567890', email: 'bukan-email' }), /Email tidak valid/);
  await assert.rejects(() => kartuNamaBuat({ nama: '', telepon: '+6281234567890' }), /Nama wajib diisi/);
});

test('vCardQrBuat: PNG QR via bwip-js dengan isi MECARD', async () => {
  const h = await vCardQrBuat({
    nama: 'Budi Santoso',
    telepon: '+6281200001111',
    email: 'budi@toko.id',
    perusahaan: 'Toko Budi',
  });
  await cekMeta(h.buffer);
  assert.ok(h.buffer.length > 500, 'QR PNG tidak kosong');
  assert.equal(h.info.format, 'MECARD');
  assert.match(h.info.isi, /^MECARD:N:Budi Santoso;TEL:\+6281200001111;EMAIL:budi@toko\.id;ORG:Toko Budi;;$/);
  await assert.rejects(() => vCardQrBuat({ nama: 'A', telepon: '08123', email: 'salah@' }), /Email tidak valid/);
  await assert.rejects(() => vCardQrBuat({ nama: '', telepon: '+6281200001111' }), /Nama wajib diisi/);
});

// ---------------- #611 avatar pixel ----------------

test('avatarPixelBuat: 512x512 deterministik dengan seed sama; ukuran ditolak', async () => {
  const a = await avatarPixelBuat({ seed: 'konveksi-01' });
  const b = await avatarPixelBuat({ seed: 'konveksi-01' });
  await cekMeta(a.buffer, 512, 512);
  assert.equal(a.buffer.length, b.buffer.length);
  assert.deepEqual(a.buffer, b.buffer);
  assert.ok(a.info.selTerisi > 0);
  assert.equal(a.info.simetris, true);
  const c = await avatarPixelBuat({ seed: 'konveksi-02' });
  assert.notDeepEqual(a.buffer, c.buffer);
  const acak = await avatarPixelBuat();
  assert.ok(acak.info.seed.length > 0);
  const asim = await avatarPixelBuat({ seed: 'x', simetris: false, ukuran: 5 });
  assert.equal(asim.info.simetris, false);
  assert.equal(asim.info.ukuran, 5);
  await assert.rejects(() => avatarPixelBuat({ ukuran: 4 }), /5-12/);
  await assert.rejects(() => avatarPixelBuat({ ukuran: 13 }), /5-12/);
});

// ---------------- #612 wallpaper 4K ----------------

test('wallpaperPolaBuat: 3840x2160 polkadot & garis; pola asal ditolak', async () => {
  const h = await wallpaperPolaBuat({ pola: 'polkadot' });
  await cekMeta(h.buffer, 3840, 2160);
  assert.equal(h.info.label, '4K UHD');
  assert.equal(h.info.warna, '#38bdf8');
  const g = await wallpaperPolaBuat({ pola: 'garis', warna: '#f472b6', warnaDasar: '#0f172a' });
  await cekMeta(g.buffer, 3840, 2160);
  assert.equal(g.info.pola, 'garis');
  const s = await wallpaperPolaBuat({ pola: 'segitiga' });
  await cekMeta(s.buffer, 3840, 2160);
  await assert.rejects(() => wallpaperPolaBuat({ pola: 'kotak' }), /polkadot, garis, segitiga/);
  await assert.rejects(() => wallpaperPolaBuat({ warnaDasar: 'hitam' }), /kode hex 6 digit/);
  assert.equal(WALLPAPER_POLA.length, 3);
});

// ---------------- #613 brosur lipat tiga ----------------

test('brosurBuat: 2970x1287 3 panel (string pipa & object); panel kosong ditolak', async () => {
  const h = await brosurBuat({
    judul: 'Katalog Layanan Jahit',
    panel1: 'Seragam Kerja | Kuota minimal 12 potong, jadi 5 hari kerja',
    panel2: { judul: 'Kaos Custom', isi: 'Sablon digital & manual, bahan cotton combed 30s.' },
    panel3: 'Hubungi kami di WhatsApp +6281234567890 untuk konsultasi gratis.',
  });
  await cekMeta(h.buffer, 2970, 1287);
  assert.equal(h.info.panel, 3);
  assert.equal(h.info.lebarPanel, 990);
  await assert.rejects(() => brosurBuat({ judul: 'x', panel1: '', panel2: 'a', panel3: 'b' }), /Panel 1 wajib diisi/);
  await assert.rejects(() => brosurBuat({ judul: 'x', panel1: 'a', panel2: 'b' }), /wajib diisi/);
});

// ---------------- #614 story Instagram ----------------

test('storyBuat: 1080x1920 bar teks atas/bawah; tanpa teks → strip tipis', async () => {
  const src = await buatPng(500, 800, '#8b5cf6');
  const h = await storyBuat(src, { teksAtas: 'PROMO LEBARAN', teksBawah: 'Order sebelum 10 Maret' });
  await cekMeta(h.buffer, 1080, 1920);
  assert.equal(h.info.tinggiBarAtas, 170);
  assert.equal(h.info.tinggiBarBawah, 170);
  assert.equal(h.info.warnaBar, '#ef4444');
  const kosong = await storyBuat(src);
  await cekMeta(kosong.buffer, 1080, 1920);
  assert.equal(kosong.info.tinggiBarAtas, 30);
  assert.equal(kosong.info.tinggiBarBawah, 30);
  await assert.rejects(() => storyBuat(src, { warnaBar: 'xyz' }), /kode hex 6 digit/);
  await assert.rejects(() => storyBuat(src, { teksAtas: 'a'.repeat(53) }), /maksimal 52/);
});

// ---------------- #615 thumbnail marketplace ----------------

test('thumbnailMarketplaceBuat: 1000x1000 strip harga + badge + format rupiah', async () => {
  const src = await buatPng(300, 300, '#14b8a6');
  const h = await thumbnailMarketplaceBuat(src, {
    judul: 'Gamis Premium Katun',
    hargaRupiah: 275000,
    badge: 'GRATIS ONGKIR',
  });
  await cekMeta(h.buffer, 1000, 1000);
  assert.equal(h.info.hargaTeks, 'Rp 275.000');
  assert.equal(h.info.badge, 'GRATIS ONGKIR');
  assert.match(h.teks, /Rp 275\.000/);
  const tanpaBadge = await thumbnailMarketplaceBuat(src, { judul: 'Hijab Instan', hargaRupiah: 50000, badge: '' });
  assert.equal(tanpaBadge.info.badge, '');
  await assert.rejects(() => thumbnailMarketplaceBuat(src, { judul: 'x', hargaRupiah: 'mahal' }), /Harga harus angka/);
  await assert.rejects(() => thumbnailMarketplaceBuat(src, { judul: '', hargaRupiah: 1000 }), /Judul produk wajib diisi/);
});

// ---------------- #616 enhance ----------------

test('enhanceBuat: dimensi tetap + info transform; rentang parameter dijaga', async () => {
  const src = await buatPng(320, 240, '#64748b');
  const h = await enhanceBuat(src, { kecerahan: 1.1, saturasi: 1.3, ketajaman: 1.5 });
  await cekMeta(h.buffer, 320, 240);
  assert.equal(h.info.kecerahan, 1.1);
  assert.equal(h.info.saturasi, 1.3);
  assert.equal(h.info.ketajaman, 1.5);
  const bawaan = await enhanceBuat(src);
  assert.equal(bawaan.info.kecerahan, 1.05);
  assert.equal(bawaan.info.saturasi, 1.15);
  await assert.rejects(() => enhanceBuat(src, { ketajaman: 10 }), /Ketajaman harus angka 0.5-3/);
  await assert.rejects(() => enhanceBuat(src, { kecerahan: 5 }), /Kecerahan harus angka 0.5-2/);
});

// ---------------- #617 GIF teks berjalan ----------------

test('gifTeksPerintah: sinkron, perintah ffmpeg drawtext scrolling; teks divalidasi', () => {
  const h = gifTeksPerintah('DISKON 30% HARI INI', { durasi: 8 });
  assert.ok(h.perintah.startsWith('ffmpeg'));
  assert.match(h.perintah, /drawtext=text='DISKON 30\\% HARI INI'/);
  assert.match(h.perintah, /x=w-t\*\(w\+tw\)\/8/);
  assert.match(h.perintah, /palettegen/);
  assert.match(h.perintah, /color=c=0x111827:s=1280x160:d=8:r=30/);
  assert.match(h.perintah, /fontcolor=0xffffff/);
  assert.match(h.teks, /teks berjalan|berjalan/i);
  const warna = gifTeksPerintah('halo', { warnaDasar: '#0f172a', warnaTeks: '#fbbf24' });
  assert.match(warna.perintah, /color=c=0x0f172a/);
  assert.match(warna.perintah, /fontcolor=0xfbbf24/);
  assert.throws(() => gifTeksPerintah(''), /Teks wajib diisi/);
  assert.throws(() => gifTeksPerintah('a'.repeat(81)), /maksimal 80/);
  assert.throws(() => gifTeksPerintah("teks 'kutip'"), /apostrof/);
  assert.throws(() => gifTeksPerintah('x', { durasi: 0 }), /Durasi harus angka 1-60/);
});

// ---------------- #618 logo teks ----------------

test('logoTeksBuat: 1000x400 tiga gaya; gaya asal ditolak', async () => {
  for (const gaya of LOGO_GAYA) {
    const h = await logoTeksBuat('SHIRO KONVEKSI', { gaya });
    await cekMeta(h.buffer, 1000, 400);
    assert.equal(h.info.gaya, gaya);
    assert.ok(h.info.fontPx >= 40);
  }
  const miring = await logoTeksBuat('AB', { gaya: 'miring', warna: '#b91c1c', latar: '#fef2f2' });
  assert.equal(miring.info.warna, '#b91c1c');
  assert.equal(miring.info.latar, '#fef2f2');
  await assert.rejects(() => logoTeksBuat('x', { gaya: 'neon' }), /minimal, tebal, miring/);
  await assert.rejects(() => logoTeksBuat(''), /Teks logo wajib diisi/);
  await assert.rejects(() => logoTeksBuat('a'.repeat(25)), /maksimal 24/);
});

// ---------------- #619 poster motivasi ----------------

test('posterMotivasiBuat: 1080x1350 foto gelap + kutipan + penulis', async () => {
  const src = await buatPng(600, 400, '#334155');
  const h = await posterMotivasiBuat(src, {
    kutipan: 'Setelah jahitan berulang kali copot, jangan berhenti — tepi yang rapi lahir dari latihan.',
    penulis: 'Bu Sari',
  });
  await cekMeta(h.buffer, 1080, 1350);
  assert.equal(h.info.penulis, 'Bu Sari');
  assert.ok(h.info.barisKutipan >= 2);
  assert.match(h.teks, /Poster motivasi/);
  await assert.rejects(() => posterMotivasiBuat(src, { kutipan: '' }), /Kutipan wajib diisi/);
  await assert.rejects(() => posterMotivasiBuat(src, { kutipan: 'a'.repeat(151) }), /maksimal 150/);
  await assert.rejects(() => posterMotivasiBuat(Buffer.alloc(0), { kutipan: 'x' }), /buffer yang tidak kosong/);
});

// ---------------- #620 ID card (+ QR) ----------------

test('idCardBuat: 800x1200 header acara + inisial + kode; validasi wajib', async () => {
  const h = await idCardBuat({ nama: 'Dewi Lestari', acara: 'Workshop Jahit Pemula', jabatan: 'Peserta', kode: 'WSH-014' });
  await cekMeta(h.buffer, 800, 1200);
  assert.equal(h.info.acara, 'Workshop Jahit Pemula');
  assert.equal(h.info.kode, 'WSH-014');
  assert.equal(h.info.qr, false);
  await assert.rejects(() => idCardBuat({ nama: 'A' }), /Nama acara wajib diisi/);
  await assert.rejects(() => idCardBuat({ acara: 'x' }), /Nama wajib diisi/);
});

test('idCardQrBuat: kode wajib → QR bwip-js menempel di kartu', async () => {
  const h = await idCardQrBuat({ nama: 'Rian Hidayat', acara: 'Bazar UMKM 2027', kode: 'BZ-221' });
  await cekMeta(h.buffer, 800, 1200);
  assert.equal(h.info.qr, true);
  assert.equal(h.info.kode, 'BZ-221');
  assert.match(h.teks, /QR/);
  await assert.rejects(() => idCardQrBuat({ nama: 'A', acara: 'B' }), /Kode peserta wajib diisi/);
  await assert.rejects(() => idCardQrBuat({ nama: 'A', acara: 'B', kode: 'k'.repeat(21) }), /maksimal 20/);
});

// ---------------- validasi lintas fitur ----------------

test('chartBuat: CSV 13 baris ditolak (maks 12), label kosong ditolak', async () => {
  const banyak = Array.from({ length: 13 }, (_, i) => `t${i},${i}`).join('\n');
  await assert.rejects(() => chartBuat(banyak), /maksimal 12 baris/);
  await assert.rejects(() => chartBuat('Jan,10\n,20'), /Label di baris 2 wajib diisi/);
  await assert.rejects(() => chartBuat('Jan,10\nFeb,20', { judul: 'j'.repeat(61) }), /maksimal 60/);
  assert.equal(CHART_JENIS.join(','), 'bar,line');
});

test('avatarPixelBuat & kartuNamaBuat: seed/nama panjang tetap diproses tanpa error', async () => {
  const h = await avatarPixelBuat({ seed: 's'.repeat(64), ukuran: 12 });
  await cekMeta(h.buffer, 512, 512);
  assert.equal(h.info.ukuran, 12);
  await assert.rejects(() => avatarPixelBuat({ seed: 'x'.repeat(65) }), /maksimal 64/);
  const k = await kartuNamaBuat({ nama: 'Na'.repeat(20), telepon: '0812 3456 7890' });
  await cekMeta(k.buffer, 1080, 600);
});
