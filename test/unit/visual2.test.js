// Test studio visual lanjutan: feed Instagram, banner grup, pola batik,
// logo inisial, dan sertifikat batch PDF.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import sharp from 'sharp';
import { PDFDocument } from 'pdf-lib';
import {
  FEED_JENIS,
  FEED_WARNA,
  BATIK_MOTIF,
  LOGO_BENTUK,
  feedDesain,
  bannerGrup,
  polaBatik,
  logoInisial,
  sertifikatBatch,
} from '../../src/lib/visual2.js';

const PNG_MAGIC = '89504e47';

test('feedDesain: tiga jenis menghasilkan PNG 1080×1080', async () => {
  assert.equal(Object.keys(FEED_WARNA).length, 6);
  for (const jenis of FEED_JENIS) {
    const out = await feedDesain({
      judul: 'Bedak Jerawat Aman untuk Kuliah',
      sub:
        jenis === 'tips'
          ? 'Cuci muka dulu; pakai toner ringan; krim malam tiap jam 9'
          : 'Rp 89.000',
      jenis,
      warna: 'hijau',
    });
    assert.equal(out.subarray(0, 4).toString('hex'), PNG_MAGIC, jenis);
    const meta = await sharp(out).metadata();
    assert.equal(meta.format, 'png', jenis);
    assert.equal(meta.width, 1080, jenis);
    assert.equal(meta.height, 1080, jenis);
  }
});

test('feedDesain: default quote tanpa sub tetap valid', async () => {
  const out = await feedDesain({ judul: 'Hari baik dimulai dari niat' });
  const meta = await sharp(out).metadata();
  assert.equal(meta.format, 'png');
  assert.equal(meta.width, 1080);
  assert.equal(meta.height, 1080);
});

test('feedDesain: jenis, warna, dan judul invalid ditolak', async () => {
  await assert.rejects(
    () => feedDesain({ judul: 'tes', jenis: 'ngawur' }),
    /Jenis feed "ngawur" tidak dikenal.*quote, promo, tips/,
  );
  await assert.rejects(
    () => feedDesain({ judul: 'tes', warna: 'emerald' }),
    /Warna feed "emerald" tidak dikenal/,
  );
  await assert.rejects(() => feedDesain({ judul: '   ' }), /Judul feed wajib diisi/);
  await assert.rejects(() => feedDesain({ judul: 'a'.repeat(121) }), /maksimal 120/);
});

test('bannerGrup: 1500×500 PNG dengan & tanpa tagline', async () => {
  const out = await bannerGrup({
    namaGrup: 'Penjahit Nusantara',
    tagline: 'Belajar jahit bareng dari nol sampai jago',
    warna: 'ungu',
  });
  assert.equal(out.subarray(0, 4).toString('hex'), PNG_MAGIC);
  const meta = await sharp(out).metadata();
  assert.equal(meta.format, 'png');
  assert.equal(meta.width, 1500);
  assert.equal(meta.height, 500);

  const polos = await bannerGrup({ namaGrup: 'Grup Jual Beli RT 05' });
  const meta2 = await sharp(polos).metadata();
  assert.equal(meta2.format, 'png');
  assert.equal(meta2.width, 1500);
  assert.equal(meta2.height, 500);
});

test('bannerGrup: nama kosong & lebih dari 40 karakter ditolak', async () => {
  await assert.rejects(() => bannerGrup({ namaGrup: '   ' }), /Nama grup wajib diisi/);
  await assert.rejects(() => bannerGrup({ namaGrup: 'a'.repeat(41) }), /maksimal 40 karakter/);
  await assert.rejects(
    () => bannerGrup({ namaGrup: 'Grup', warna: 'hitam' }),
    /Warna banner "hitam" tidak dikenal/,
  );
});

test('polaBatik: empat motif menghasilkan PNG persegi', async () => {
  for (const motif of BATIK_MOTIF) {
    const out = await polaBatik({ motif, ukuran: 900 });
    assert.equal(out.subarray(0, 4).toString('hex'), PNG_MAGIC, motif);
    const meta = await sharp(out).metadata();
    assert.equal(meta.format, 'png', motif);
    assert.equal(meta.width, 900, motif);
    assert.equal(meta.height, 900, motif);
  }
  const besar = await polaBatik({ motif: 'mega', ukuran: 2000 });
  const metaBesar = await sharp(besar).metadata();
  assert.equal(metaBesar.width, 2000);
  assert.equal(metaBesar.height, 2000);

  const warna = await polaBatik({
    motif: 'parang',
    warnaDasar: '#101820',
    warnaMotif: '#f59e0b',
  });
  const metaWarna = await sharp(warna).metadata();
  assert.equal(metaWarna.format, 'png');
});

test('polaBatik: motif & ukuran invalid ditolak', async () => {
  await assert.rejects(
    () => polaBatik({ motif: 'ceplok' }),
    /Motif batik "ceplok" tidak dikenal.*kawung, parang, truntum, mega/,
  );
  await assert.rejects(
    () => polaBatik({ ukuran: 799 }),
    /Ukuran kanvas harus angka 800-2000/,
  );
  await assert.rejects(() => polaBatik({ ukuran: 2001 }), /800-2000/);
  await assert.rejects(
    () => polaBatik({ warnaDasar: 'cokelat' }),
    /Warna dasar harus kode hex/,
  );
  await assert.rejects(
    () => polaBatik({ warnaMotif: 'merah' }),
    /Warna motif harus kode hex/,
  );
});

test('logoInisial: tiga bentuk menghasilkan PNG 512×512', async () => {
  for (const bentuk of LOGO_BENTUK) {
    const out = await logoInisial({
      inisial: 'bj',
      bentuk,
      warna1: '#0f172a',
      warna2: '#f59e0b',
    });
    assert.equal(out.subarray(0, 4).toString('hex'), PNG_MAGIC, bentuk);
    const meta = await sharp(out).metadata();
    assert.equal(meta.format, 'png', bentuk);
    assert.equal(meta.width, 512, bentuk);
    assert.equal(meta.height, 512, bentuk);
  }
  const tigaHuruf = await logoInisial({ inisial: 'BEN' });
  const meta3 = await sharp(tigaHuruf).metadata();
  assert.equal(meta3.format, 'png');
  assert.equal(meta3.width, 512);
});

test('logoInisial: inisial invalid ditolak', async () => {
  await assert.rejects(() => logoInisial({ inisial: 'ABCD' }), /Inisial harus 1-3 huruf alfabet/);
  await assert.rejects(() => logoInisial({ inisial: 'B4' }), /1-3 huruf alfabet/);
  await assert.rejects(() => logoInisial({ inisial: '   ' }), /Inisial wajib diisi/);
  await assert.rejects(
    () => logoInisial({ inisial: 'AB', bentuk: 'segitiga' }),
    /Bentuk logo "segitiga" tidak dikenal/,
  );
});

test('sertifikatBatch: PDF gabungan, halaman per penerima', async () => {
  const satu = await sertifikatBatch({
    judulAcara: 'Pelatihan Jahit Dasar',
    tanggal: '12 Januari 2027',
    penerima: ['Siti Aminah'],
    penyelenggara: 'Sanggar Benang',
  });
  assert.equal(Buffer.from(satu.subarray(0, 4)).toString('latin1'), '%PDF');
  const doc1 = await PDFDocument.load(satu);
  assert.equal(doc1.getPageCount(), 1);

  const lima = await sertifikatBatch({
    judulAcara: 'Pelatihan Jahit Dasar',
    tanggal: '12 Januari 2027',
    penerima: ['Siti Aminah', 'Budi Santoso', 'Dewi Lestari', 'Ahmad Fauzi', 'Rina Marlina'],
  });
  const doc5 = await PDFDocument.load(lima);
  assert.equal(doc5.getPageCount(), 5);
  assert.ok(lima.length > satu.length, 'ukuran PDF naik sesuai jumlah penerima');
});

test('sertifikatBatch: penerima & field invalid ditolak', async () => {
  await assert.rejects(
    () => sertifikatBatch({ judulAcara: 'x', tanggal: 'y', penerima: 'bukan array' }),
    /Penerima wajib berupa array/,
  );
  await assert.rejects(
    () => sertifikatBatch({ judulAcara: 'x', tanggal: 'y', penerima: [] }),
    /Minimal 1 penerima/,
  );
  await assert.rejects(
    () =>
      sertifikatBatch({
        judulAcara: 'x',
        tanggal: 'y',
        penerima: Array.from({ length: 51 }, (_, i) => `Penerima ${i + 1}`),
      }),
    /Maksimal 50 penerima/,
  );
  await assert.rejects(
    () => sertifikatBatch({ judulAcara: 'x', tanggal: 'y', penerima: ['   ', 'Budi'] }),
    /Nama penerima ke-1 wajib diisi/,
  );
  await assert.rejects(
    () => sertifikatBatch({ judulAcara: 'x', tanggal: 'y', penerima: ['a'.repeat(61)] }),
    /maksimal 60 karakter/,
  );
  await assert.rejects(
    () => sertifikatBatch({ judulAcara: '', tanggal: 'y', penerima: ['Budi'] }),
    /Judul acara wajib diisi/,
  );
  await assert.rejects(
    () => sertifikatBatch({ judulAcara: 'x', tanggal: '', penerima: ['Budi'] }),
    /Tanggal acara wajib diisi/,
  );
});
