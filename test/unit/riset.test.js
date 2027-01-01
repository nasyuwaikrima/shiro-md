// Test fitur riset & statistik (riset.js): generator angka acak ber-seed,
// kalkulator Slovin, statistik deskriptif, korelasi Pearson, tabel frekuensi,
// persentil & kuartil, kuesioner Likert PDF, rekap kuesioner persisten per
// grup, panduan metodologi, kamus istilah statistik, konverter satuan ilmiah,
// stok pakaian keluarga persisten, laundry, resep hemat, catering mingguan,
// dan panduan simpan rempah. Fitur persisten dijalankan via importWithTestData.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { importWithTestData } from '../helper.js';

const { riset } = await importWithTestData(['src/lib/riset.js']);
const dataDir = () => process.env.SHIRO_DATA_DIR ?? '';

const G1 = '1203630riset1@g.us';
const G2 = '1203630riset2@g.us';
const U1 = '6281110001';
const U2 = '6281110002';

// ── #642 generator angka acak ber-seed ─────────────────────────────────────

test('acakSeed: seed sama deterministik, seed beda berbeda, rentang & jumlah dipatuhi', () => {
  const a = riset.acakSeed(42, { min: 1, max: 60, jumlah: 7 });
  const b = riset.acakSeed(42, { min: 1, max: 60, jumlah: 7 });
  const c = riset.acakSeed('42', { min: 1, max: 60, jumlah: 7 });
  assert.deepEqual(a.angka, b.angka);
  assert.equal(a.teks, b.teks);
  assert.deepEqual(a.angka, c.angka); // seed numerik via string tetap sama
  assert.notDeepEqual(riset.acakSeed(43, { min: 1, max: 60, jumlah: 7 }).angka, a.angka);
  assert.equal(a.angka.length, 7);
  assert.ok(a.angka.every((x) => x >= 1 && x <= 60));
  assert.ok(a.teks.includes('Seed : 42'));

  const teks = riset.acakSeed('undian-rw05', { jumlah: 5 });
  assert.equal(teks.angka.length, 5);
  assert.deepEqual(riset.acakSeed('undian-rw05', { jumlah: 5 }).angka, teks.angka);

  assert.throws(() => riset.acakSeed(''), /Seed wajib diisi/);
  assert.throws(() => riset.acakSeed(1, { min: 10, max: 10 }), /lebih kecil/);
  assert.throws(() => riset.acakSeed(1, { jumlah: 0 }), /Jumlah angka harus/);
});

// ── #643 kalkulator sampel Slovin ──────────────────────────────────────────

test('slovinKalk: rumus dibulatkan ke atas + tabel contoh + error validasi', () => {
  const h = riset.slovinKalk({ populasi: 100 });
  assert.equal(h.sampel, 80);
  assert.equal(h.margin, 0.05);
  const baris500 = h.tabel.find((t) => t.populasi === 500);
  assert.equal(baris500.sampel, 223);
  assert.ok(h.teks.includes('223'));
  assert.ok(h.teks.includes('Rumus'));

  assert.equal(riset.slovinKalk({ populasi: 100, margin: 0.1 }).sampel, 50);
  assert.equal(riset.slovinKalk({ populasi: 1 }).sampel, 1);

  assert.throws(() => riset.slovinKalk({ populasi: 0 }), /Populasi harus angka/);
  assert.throws(() => riset.slovinKalk({ populasi: 500, margin: 0.5 }), /Margin of error harus/);
});

// ── #644 statistik deskriptif ──────────────────────────────────────────────

test('statistikDeskriptif: angka exact untuk [2,4,6] + validasi minimal 2 angka', () => {
  const h = riset.statistikDeskriptif([2, 4, 6]);
  assert.equal(h.n, 3);
  assert.equal(h.mean, 4);
  assert.equal(h.median, 4);
  assert.equal(h.sd, 2);
  assert.equal(h.varians, 4);
  assert.equal(h.min, 2);
  assert.equal(h.max, 6);
  assert.equal(h.range, 4);
  assert.deepEqual(h.modus, [2, 4, 6]);
  assert.ok(h.teks.includes('Simpangan baku'));

  const genap = riset.statistikDeskriptif([1, 2, 3, 4]);
  assert.equal(genap.median, 2.5);

  assert.throws(() => riset.statistikDeskriptif([5]), /minimal 2 angka/i);
  assert.throws(() => riset.statistikDeskriptif([1, 'a', 3]), /angka valid/);
  assert.throws(() => riset.statistikDeskriptif('bukan array'), /minimal 2 angka/i);
});

// ── #645 korelasi Pearson ──────────────────────────────────────────────────

test('pearsonKalk: r exact untuk data linear sempurna + validasi', () => {
  const naik = riset.pearsonKalk([1, 2, 3], [2, 4, 6]);
  assert.equal(naik.r, 1);
  assert.equal(naik.arah, 'positif');
  assert.equal(naik.kekuatan, 'sangat kuat');

  const turun = riset.pearsonKalk([1, 2, 3], [6, 4, 2]);
  assert.equal(turun.r, -1);
  assert.equal(turun.arah, 'negatif');

  const lemah = riset.pearsonKalk([1, 2, 3, 4], [2, 5, 1, 4]);
  assert.ok(Math.abs(lemah.r) < 0.2);
  assert.equal(lemah.kekuatan, 'sangat lemah');

  assert.throws(() => riset.pearsonKalk([1, 2], [1, 2]), /minimal 3 pasangan/i);
  assert.throws(() => riset.pearsonKalk([1, 2, 3], [1, 2]), /harus sama/);
  assert.throws(() => riset.pearsonKalk([5, 5, 5], [1, 2, 3]), /konstan/);
});

// ── #646 tabel distribusi frekuensi ────────────────────────────────────────

test('frekuensiTabel: Sturges default, frekuensi & kumulatif konsisten', () => {
  const data = [12, 15, 22, 30, 33, 40, 55, 60, 78, 95];
  const h = riset.frekuensiTabel(data);
  assert.equal(h.kelas, 5); // ceil(1 + 3.322 × log10(10)) = 5
  assert.equal(h.tabel.length, 5);
  assert.equal(h.tabel.reduce((t, k) => t + k.frekuensi, 0), 10);
  assert.equal(h.tabel[h.tabel.length - 1].kumulatif, 10);
  assert.ok(h.teks.includes('Sturges'));
  assert.ok(h.teks.includes('kumulatif'));

  const k3 = riset.frekuensiTabel(data, { jumlahKelas: 3 });
  assert.equal(k3.tabel.length, 3);
  assert.equal(k3.tabel.reduce((t, k) => t + k.frekuensi, 0), 10);
  assert.equal(k3.tabel[2].kumulatif, 10);

  assert.throws(() => riset.frekuensiTabel([7, 7, 7, 7]), /bervariasi/);
  assert.throws(() => riset.frekuensiTabel([1, 2]), /minimal 3 angka/i);
  assert.throws(() => riset.frekuensiTabel(data, { jumlahKelas: 99 }), /Jumlah kelas harus/);
});

// ── #647 persentil & kuartil ───────────────────────────────────────────────

test('persentilKalk & kuartilKalk: interpolasi linear exact + validasi', () => {
  const data = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
  assert.equal(riset.persentilKalk(data, 25).nilai, 3.25);
  assert.equal(riset.persentilKalk(data, 50).nilai, 5.5);
  assert.equal(riset.persentilKalk(data, 0).nilai, 1);
  assert.equal(riset.persentilKalk(data, 100).nilai, 10);

  const k = riset.kuartilKalk(data);
  assert.equal(k.q1, 3.25);
  assert.equal(k.q2, 5.5);
  assert.equal(k.q3, 7.75);
  assert.equal(k.iqr, 4.5);
  assert.deepEqual(k.outlier, []);
  assert.ok(k.teks.includes('IQR'));

  const outliers = riset.kuartilKalk([1, 2, 3, 4, 5, 100]);
  assert.deepEqual(outliers.outlier, [100]);

  assert.throws(() => riset.persentilKalk(data, 150), /Persentil harus/);
  assert.throws(() => riset.persentilKalk(data, null), /wajib diisi/);
  assert.throws(() => riset.kuartilKalk([1]), /minimal 2 angka/i);
});

// ── #648 pembuat kuesioner Likert PDF ──────────────────────────────────────

test('kuesionerPdf: magic %PDF, ukuran >1000 byte, multi halaman, validasi', async () => {
  const satu = await riset.kuesionerPdf({
    judul: 'Kepuasan Layanan Posyandu',
    pertanyaan: ['Pelayanan ramah', 'Waktu tunggu singkat', 'Petugas kompeten'],
    peneliti: 'Siti Aminah',
  });
  assert.ok(satu.buffer.subarray(0, 4).toString('latin1') === '%PDF');
  assert.ok(satu.buffer.length > 1000);
  assert.match(satu.nama, /^kuesioner-.*\.pdf$/);

  const kustom = await riset.kuesionerPdf({
    judul: 'Skala 1-7',
    petunjuk: 'Lingkari angka yang paling sesuai dengan pendapat Anda.',
    pertanyaan: ['Soal satu', 'Soal dua'],
    skala: 7,
  });
  assert.ok(kustom.buffer.subarray(0, 4).toString('latin1') === '%PDF');

  const banyak = await riset.kuesionerPdf({
    judul: 'Kuesioner Panjang',
    pertanyaan: Array.from({ length: 30 }, (_, i) => `Pertanyaan nomor ${i + 1} tentang layanan publik di wilayah kerja`),
  });
  assert.ok(banyak.buffer.length > 1000);

  await assert.rejects(() => riset.kuesionerPdf({ judul: 'X', pertanyaan: [] }), /1-30 pertanyaan/);
  await assert.rejects(() => riset.kuesionerPdf({ judul: 'X', pertanyaan: ['a'], skala: 1 }), /Skala Likert harus/);
  await assert.rejects(() => riset.kuesionerPdf({ judul: '', pertanyaan: ['a'] }), /Judul kuesioner wajib/);
});

// ── #649 rekap kuesioner (persisten per chatId) ────────────────────────────

test('kuesioner: siklus buat → jawab → rekap → tutup → hapus + file JSON', () => {
  const pertanyaan = ['Pelayanan ramah', 'Waktu tunggu singkat', 'Fasilitas nyaman'];
  const dibuat = riset.kuesionerBuat(G1, { judul: 'Kepuasan Layanan', pertanyaan });
  assert.equal(dibuat.status, 'aktif');
  assert.equal(dibuat.skala, 5);
  assert.match(dibuat.dibuat, /^\d{4}-\d{2}-\d{2}$/);
  assert.throws(() => riset.kuesionerBuat(G1, { judul: 'Lagi', pertanyaan }), /Masih ada kuesioner aktif/);

  const j1 = riset.kuesionerJawab(G1, 'Andi', [5, 2, 4]);
  assert.equal(j1.diganti, false);
  const j1g = riset.kuesionerJawab(G1, 'andi', [5, 2, 4]); // nama sama → ganti
  assert.equal(j1g.diganti, true);
  assert.equal(j1g.jumlahJawaban, 1);
  riset.kuesionerJawab(G1, 'Budi', [4, 3, 4]);
  riset.kuesionerJawab(G1, 'Cici', [5, 3, 4]);

  assert.throws(() => riset.kuesionerJawab(G1, 'Dedi', [0, 3, 4]), /angka bulat 1-5/);
  assert.throws(() => riset.kuesionerJawab(G1, 'Dedi', [6, 3, 4]), /angka bulat 1-5/);
  assert.throws(() => riset.kuesionerJawab(G1, 'Dedi', [1, 2]), /harus 3 angka/);
  assert.throws(() => riset.kuesionerJawab(G2, 'Eka', [1, 2, 3]), /Belum ada kuesioner/);

  const file = JSON.parse(readFileSync(join(dataDir(), 'kuesioner.json'), 'utf8'));
  assert.equal(file[G1].jawaban.length, 3);
  assert.equal(file[G1].status, 'aktif');

  const rekap = riset.kuesionerRekap(G1);
  assert.equal(rekap.responden, 3);
  assert.equal(rekap.perPertanyaan[0].rata, 4.67);
  assert.equal(rekap.perPertanyaan[1].rata, 2.67);
  assert.equal(rekap.perPertanyaan[2].rata, 4);
  assert.equal(rekap.perPertanyaan[0].distribusi['5'], 2);
  assert.equal(rekap.perPertanyaan[0].distribusi['4'], 1);
  assert.equal(rekap.tertinggi.no, 1);
  assert.equal(rekap.terendah.no, 2);
  assert.ok(rekap.kesimpulan.includes('Tertinggi'));
  assert.ok(rekap.teks.includes('Kepuasan Layanan'));

  const tutup = riset.kuesionerTutup(G1);
  assert.equal(tutup.responden, 3);
  assert.match(tutup.ditutup, /^\d{4}-\d{2}-\d{2}$/);
  assert.throws(() => riset.kuesionerTutup(G1), /sudah ditutup/);
  assert.throws(() => riset.kuesionerJawab(G1, 'Fani', [4, 4, 4]), /sudah ditutup/);
  assert.equal(riset.kuesionerRekap(G1).status, 'tutup');
  // Setelah ditutup, grup boleh membuat kuesioner baru (satu aktif per grup).
  const baru = riset.kuesionerBuat(G1, { judul: 'Kuesioner Baru', pertanyaan: ['a'] });
  assert.equal(baru.status, 'aktif');

  const hapus = riset.kuesionerHapus(G1);
  assert.equal(hapus.dihapus, true);
  const fileAkhir = JSON.parse(readFileSync(join(dataDir(), 'kuesioner.json'), 'utf8'));
  assert.equal(fileAkhir[G1], undefined);
  assert.throws(() => riset.kuesionerRekap(G1), /Belum ada kuesioner/);
});

test('kuesioner: grup tanpa data melempar error Indonesia di semua aksi', () => {
  for (const aksi of [
    () => riset.kuesionerJawab(G2, 'Eka', [1, 2, 3]),
    () => riset.kuesionerRekap(G2),
    () => riset.kuesionerTutup(G2),
    () => riset.kuesionerHapus(G2),
  ]) {
    assert.throws(aksi, /Belum ada kuesioner/);
  }
  assert.throws(() => riset.kuesionerBuat(G2, { judul: 'X', pertanyaan: [] }), /1-20 pertanyaan/);
  assert.throws(() => riset.kuesionerBuat(G2, { judul: 'X', pertanyaan: ['a'.repeat(130), 'b'] }), /120 karakter/);
});

// ── #650 panduan metodologi ────────────────────────────────────────────────

test('metodologiPanduan: tiga jenis lengkap + error pilihan', () => {
  const kuank = riset.metodologiPanduan('kuantitatif');
  assert.ok(kuank.teks.includes('Slovin'));
  assert.ok(kuank.teks.includes('Checklist'));
  const kual = riset.metodologiPanduan('KUALITATIF');
  assert.ok(kual.teks.includes('Triangulasi') || kual.teks.includes('triangulasi'));
  const mix = riset.metodologiPanduan('mix');
  assert.ok(mix.teks.includes('Mix Methods') || mix.teks.includes('campuran'));
  const bawaan = riset.metodologiPanduan();
  assert.equal(bawaan.jenis, 'kuantitatif');

  assert.throws(() => riset.metodologiPanduan('eksperimen'), /Pilihan: kualitatif, kuantitatif, mix/);
});

// ── #651 kamus istilah statistik ───────────────────────────────────────────

test('istilahStatistik: bank ≥18, pencarian & alias, error daftar pilihan', () => {
  const daftar = riset.istilahStatistik();
  assert.ok(daftar.total >= 18);
  assert.ok(daftar.daftar.includes('pvalue'));
  assert.ok(daftar.daftar.includes('kuartil'));

  const sd = riset.istilahStatistik('sd');
  assert.ok(sd.definisi.includes('sebaran'));
  assert.ok(sd.contoh.length > 0);
  assert.ok(sd.teks.includes('Definisi'));

  assert.equal(riset.istilahStatistik('p-value').istilah, 'pvalue');
  assert.equal(riset.istilahStatistik('Simpangan Baku').istilah, 'sd');
  assert.equal(riset.istilahStatistik('ho').istilah, 'h0');
  assert.equal(riset.istilahStatistik('pearson').istilah, 'korelasi');

  assert.throws(() => riset.istilahStatistik('keju'), /tidak ada di kamus istilah statistik/);
  assert.throws(() => riset.istilahStatistik('keju'), /Pilihan: /);
});

// ── #652 konverter satuan ilmiah ───────────────────────────────────────────

test('satuanKonvert: suhu 100C=212F, round-trip, faktor linear, validasi', () => {
  assert.equal(riset.satuanKonvert(100, 'c', 'f').hasil, 212);
  assert.equal(riset.satuanKonvert(212, 'f', 'c').hasil, 100);
  assert.equal(riset.satuanKonvert(0, 'c', 'k').hasil, 273.15);
  assert.equal(riset.satuanKonvert(0, 'kelvin', 'c').hasil, -273.15);

  const asal = riset.satuanKonvert(5, 'km', 'mil');
  const balik = riset.satuanKonvert(asal.hasil, 'mil', 'km');
  assert.equal(balik.hasil, 5);

  assert.equal(riset.satuanKonvert(1, 'kg', 'g').hasil, 1000);
  assert.equal(riset.satuanKonvert(2, 'kkal', 'j').hasil, 8368);
  assert.equal(riset.satuanKonvert(1, 'galon', 'l').hasil, 19);
  assert.equal(riset.satuanKonvert(60, 'km/jam', 'm/s').hasil, 16.666667);
  assert.equal(riset.satuanKonvert(1, 'm', 'inchi').kategori, 'panjang');
  assert.equal(riset.satuanKonvert(1, 'ons', 'g').hasil, 100);

  assert.throws(() => riset.satuanKonvert(1, 'km', 'kg'), /kategori yang sama/);
  assert.throws(() => riset.satuanKonvert(1, 'tahun', 'km'), /tidak dikenal/);
  assert.throws(() => riset.satuanKonvert('x', 'km', 'm'), /angka valid/);
});

// ── #653 stok pakaian keluarga (persisten per userId) ──────────────────────

test('stokPakaian: tambah/gabung → list → kurang → hapus → rekap + validasi', () => {
  const t1 = riset.stokPakaianTambah(U1, { pemilik: 'Ayah', jenis: 'kaos', ukuran: 'L', jumlah: 3, catatan: 'hadiah lebaran' });
  assert.equal(t1.digabung, false);
  assert.ok(t1.teks.includes('Ayah'));

  const t2 = riset.stokPakaianTambah(U1, { pemilik: 'ayah', jenis: 'Kaos', ukuran: 'l', jumlah: 2 });
  assert.equal(t2.digabung, true);
  assert.equal(t2.jumlah, 5);
  assert.equal(t2.id, t1.id);

  riset.stokPakaianTambah(U1, { pemilik: 'Ibu', jenis: 'rok', ukuran: 'M', jumlah: 2 });
  assert.equal(riset.stokPakaianList(U1).length, 2);
  assert.equal(riset.stokPakaianList(U1, 'ibu').length, 1);
  assert.equal(riset.stokPakaianList(U2).length, 0); // user lain terpisah

  const kurang = riset.stokPakaianKurang(U1, t1.id, 2);
  assert.equal(kurang.sisa, 3);
  assert.equal(kurang.dihapus, false);
  assert.throws(() => riset.stokPakaianKurang(U1, t1.id, 10), /Stok tidak cukup/);
  const habis = riset.stokPakaianKurang(U1, t1.id, 3);
  assert.equal(habis.dihapus, true);
  assert.throws(() => riset.stokPakaianKurang(U1, t1.id, 1), /tidak ditemukan/);
  assert.throws(() => riset.stokPakaianKurang(U1, 'abc', 1), /ID item harus/);

  const rekap = riset.stokPakaianRekap(U1);
  assert.equal(rekap.totalSemua, 2);
  assert.equal(rekap.perPemilik.length, 1);
  assert.equal(rekap.perPemilik[0].pemilik, 'Ibu');
  assert.ok(rekap.teks.includes('Total keseluruhan'));

  const hapus = riset.stokPakaianHapus(U1, 2);
  assert.equal(hapus.dihapus, true);
  assert.equal(riset.stokPakaianList(U1).length, 0);
  assert.throws(() => riset.stokPakaianRekap(U1), /Belum ada stok pakaian/);
  assert.throws(() => riset.stokPakaianHapus(U1, 2), /tidak ditemukan/);

  assert.throws(() => riset.stokPakaianTambah(U1, { pemilik: 'Adik', jenis: 'tas', ukuran: 'M', jumlah: 1 }), /Pilihan: kaos/);
  assert.throws(() => riset.stokPakaianTambah(U1, { pemilik: 'Adik', jenis: 'kaos', ukuran: 'ZZ', jumlah: 1 }), /Pilihan: S/);
  assert.throws(() => riset.stokPakaianTambah(U1, { pemilik: 'Adik', jenis: 'kaos', ukuran: 'M', jumlah: 0 }), /Jumlah harus/);
});

test('stokPakaian: data tertulis ke stokpakaian.json per userId', () => {
  riset.stokPakaianTambah(U2, { pemilik: 'Nenek', jenis: 'gamis', ukuran: 'XL', jumlah: 1 });
  const file = JSON.parse(readFileSync(join(dataDir(), 'stokpakaian.json'), 'utf8'));
  assert.equal(file[U2].length, 1);
  assert.equal(file[U2][0].pemilik, 'Nenek');
});

// ── #654 jadwal & checklist laundry ────────────────────────────────────────

test('laundryChecklist: jumlah sesi & jenis sesuai frekuensi + tips', () => {
  const f2 = riset.laundryChecklist({ jumlahOrang: 4, frekuensi: 2 });
  assert.equal(f2.sesi.length, 2);
  assert.deepEqual(f2.sesi.map((s) => s.hari), ['selasa', 'jumat']);
  assert.equal(f2.sesi[0].jenis, 'putih + warna');
  assert.equal(f2.sesi[1].jenis, 'handuk + sprei');
  assert.equal(f2.sesi[0].checklist.length, 5);
  assert.equal(f2.estimasiKg, 10);
  assert.ok(f2.teks.includes('deterjen'));

  const f4 = riset.laundryChecklist({ jumlahOrang: 2, frekuensi: 4 });
  assert.deepEqual(f4.sesi.map((s) => s.jenis), ['putih', 'warna', 'handuk', 'sprei']);

  const bawaan = riset.laundryChecklist({ jumlahOrang: 1 });
  assert.equal(bawaan.frekuensi, 2);
  assert.ok(bawaan.teks.includes('Checklist'));

  assert.throws(() => riset.laundryChecklist({ jumlahOrang: 0 }), /Jumlah orang harus/);
  assert.throws(() => riset.laundryChecklist({ jumlahOrang: 4, frekuensi: 8 }), /Frekuensi cuci per minggu harus/);
});

// ── #655 resep hemat ───────────────────────────────────────────────────────

test('resepHemat: semua resep ≤ budget & urut per porsi + saran bila kecil', () => {
  const h = riset.resepHemat(30000, { porsi: 4 });
  assert.equal(h.pas, true);
  assert.ok(h.cocok.length >= 12);
  assert.ok(h.cocok.every((r) => r.estimasi <= 30000));
  for (let i = 1; i < h.cocok.length; i++) {
    assert.ok(h.cocok[i - 1].perPorsi <= h.cocok[i].perPorsi);
  }
  assert.ok(h.cocok[0].bahan.length >= 2);
  assert.ok(h.cocok[0].langkah.length >= 3);
  assert.ok(h.teks.includes('Budget'));
  assert.ok(h.teks.includes('Langkah'));

  const kecil = riset.resepHemat(5000, { porsi: 4 });
  assert.equal(kecil.pas, false);
  assert.equal(kecil.cocok.length, 0);
  assert.ok(kecil.saran.length >= 1);
  assert.ok(kecil.teks.includes('termurah'));

  const porsi2 = riset.resepHemat(20000, { porsi: 2 });
  assert.equal(porsi2.pas, true);
  assert.ok(porsi2.cocok.every((r) => r.estimasi <= 20000));

  assert.throws(() => riset.resepHemat('banyak'), /Budget harus angka/);
  assert.throws(() => riset.resepHemat(20000, { porsi: 0 }), /Jumlah porsi harus/);
});

// ── #656 menu catering mingguan ────────────────────────────────────────────

test('cateringMingguan: menu 6 hari ≤ budget + total estimasi + validasi', () => {
  const h = riset.cateringMingguan({ jumlahPorsi: 50, budgetPerPorsi: 15000, selera: 'umum' });
  assert.equal(h.hari.length, 6);
  assert.equal(h.hari[0].hari, 'Senin');
  assert.ok(h.hari.every((d) => d.biayaPerPorsi <= 15000));
  assert.equal(h.biayaPerPorsiRata, Math.round(h.hari.reduce((t, d) => t + d.biayaPerPorsi, 0) / 6));
  assert.equal(h.totalMinggu, h.hari.reduce((t, d) => t + d.biayaPerPorsi, 0) * 50);
  assert.ok(h.teks.includes('batch'));
  assert.ok(h.hari.every((d) => d.utama && d.sayur && d.lauk));

  for (const selera of ['pedas', 'sehat']) {
    const x = riset.cateringMingguan({ jumlahPorsi: 20, selera });
    assert.equal(x.hari.length, 6);
    assert.equal(x.selera, selera);
  }

  const ketat = riset.cateringMingguan({ jumlahPorsi: 10, budgetPerPorsi: 4000 });
  assert.equal(ketat.hari.length, 6);
  assert.ok(ketat.teks.includes('⚠️') || ketat.hari.every((d) => d.biayaPerPorsi <= 4000));

  assert.throws(() => riset.cateringMingguan({ jumlahPorsi: 50, selera: 'jepang' }), /Pilihan: umum, pedas, sehat/);
  assert.throws(() => riset.cateringMingguan({ jumlahPorsi: 0 }), /Jumlah porsi per hari harus/);
  assert.throws(() => riset.cateringMingguan({ jumlahPorsi: 50, budgetPerPorsi: 100 }), /Budget per porsi harus/);
});

// ── #657 panduan simpan bumbu & rempah ─────────────────────────────────────

test('simpanRempah: bank ≥10, cara + umur, alias, error daftar pilihan', () => {
  const daftar = riset.simpanRempah();
  assert.ok(daftar.total >= 10);
  assert.ok(daftar.daftar.includes('kunyit'));
  assert.ok(daftar.teks.includes('bumbu'));

  const jahe = riset.simpanRempah('jahe');
  assert.ok(jahe.cara.includes('kulkas'));
  assert.ok(jahe.umur.includes('bulan') || jahe.umur.includes('minggu'));
  assert.ok(jahe.tips.length > 0);
  assert.ok(jahe.teks.includes('Jahe'));

  assert.equal(riset.simpanRempah('serai').label, 'Sereh (Serai)');
  assert.equal(riset.simpanRempah('cabe').label, 'Cabai');
  assert.equal(riset.simpanRempah('Daun Salam').label, 'Daun Salam');

  assert.throws(() => riset.simpanRempah('keju'), /tidak ada di bank bumbu/);
  assert.throws(() => riset.simpanRempah('keju'), /Pilihan: /);
});
