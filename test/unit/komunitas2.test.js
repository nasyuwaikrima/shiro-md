// Test fitur kelola komunitas (komunitas2.js): prestasi anggota, papan
// apresiasi bulanan, bank kontak penting, panduan struktur pengurus, template
// AD/ART, checklist pembentukan, panduan grup sehat, sanksi & teguran,
// inventaris atribut, dan template kode etik.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { importWithTestData } from '../helper.js';

const { komunitas2 } = await importWithTestData(['src/lib/komunitas2.js']);
const DATA_DIR = process.env.SHIRO_DATA_DIR ?? '';

const G_PRS = '1203630km2prestasi@g.us';
const G_PRS_MAX = '1203630km2prsmax@g.us';
const G_APR = '1203630km2apresiasi@g.us';
const G_APR_TIE = '1203630km2aprtie@g.us';
const G_APR_KOSONG = '1203630km2aprkosong@g.us';
const G_KTK = '1203630km2kontak@g.us';
const G_KTK_MAX = '1203630km2ktkmax@g.us';
const G_SNK = '1203630km2sanksi@g.us';
const G_SNK_MAX = '1203630km2snkmax@g.us';
const G_ATR = '1203630km2atribut@g.us';
const G_ATR_MAX = '1203630km2atrmax@g.us';
const G_LAIN = '1203630km2lain@g.us';

test('prestasi: tambah → list filter → rekap → hapus + validasi + grup terpisah', () => {
  assert.throws(() => komunitas2.prestasiTambah(G_PRS, { nama: '', prestasi: 'Juara 1', level: 'kabupaten' }), /Nama anggota/);
  assert.throws(() => komunitas2.prestasiTambah(G_PRS, { nama: 'Rina', prestasi: 'Ju', level: 'kabupaten' }), /Prestasi wajib/);
  assert.throws(() => komunitas2.prestasiTambah(G_PRS, { nama: 'Rina', prestasi: 'Juara 1 futsal', level: 'dunia' }), /Level prestasi harus salah satu/);
  assert.throws(() => komunitas2.prestasiTambah(G_PRS, { nama: 'Rina', prestasi: 'Juara 1 futsal', level: 'nasional', tahun: 'dua ribuan' }), /Tahun harus angka/);
  assert.throws(() => komunitas2.prestasiTambah(G_PRS, { nama: 'Rina', prestasi: 'Juara 1 futsal', level: 'nasional', tahun: 2101 }), /1980-2100/);

  const a = komunitas2.prestasiTambah(G_PRS, { nama: 'Rina', prestasi: 'Juara 2 lari 5K', level: 'provinsi', tahun: 2025 });
  assert.match(a.id, /^prs-/);
  assert.equal(a.level, 'provinsi');
  assert.equal(a.levelLabel, 'Provinsi');
  assert.match(a.teks, /🏆 \*Prestasi Tercatat\*/);
  assert.match(a.teks, /◉ Anggota : Rina/);
  const b = komunitas2.prestasiTambah(G_PRS, { nama: 'Rina', prestasi: 'MVP turnamen voli', level: 'kabupaten' });
  assert.equal(b.tahun, null);
  const c = komunitas2.prestasiTambah(G_PRS, { nama: 'Budi', prestasi: 'Juara 1 catur O2SN', level: 'nasional', tahun: 2026 });

  const semua = komunitas2.prestasiList(G_PRS);
  assert.equal(semua.total, 3);
  assert.equal(semua.terfilter, 3);
  const rina = komunitas2.prestasiList(G_PRS, 'RINA');
  assert.equal(rina.terfilter, 2);
  assert.ok(rina.items.every((r) => r.nama === 'Rina'));
  assert.match(rina.teks, /🏆 \*Prestasi Komunitas — RINA\*/);
  assert.equal(komunitas2.prestasiList(G_PRS, 'sari').terfilter, 0);

  const rekap = komunitas2.prestasiRekap(G_PRS);
  assert.equal(rekap.total, 3);
  assert.equal(rekap.anggota, 2);
  assert.equal(rekap.perLevel.provinsi, 1);
  assert.equal(rekap.perLevel.kabupaten, 1);
  assert.equal(rekap.perLevel.nasional, 1);
  assert.equal(rekap.perLevel.internasional, 0);
  assert.equal(rekap.top[0].nama, 'Rina');
  assert.equal(rekap.top[0].jumlah, 2);
  assert.match(rekap.teks, /👤 \*Paling berprestasi\*/);

  // Grup lain tidak melihat data grup ini.
  assert.equal(komunitas2.prestasiList(G_LAIN).total, 0);

  const h = komunitas2.prestasiHapus(G_PRS, c.id);
  assert.equal(h.dihapus.nama, 'Budi');
  assert.equal(h.sisa, 2);
  assert.throws(() => komunitas2.prestasiHapus(G_PRS, 'prs-tidakada'), /tidak ditemukan/);
  assert.equal(komunitas2.prestasiRekap(G_PRS).total, 2);
});

test('prestasi: batas 300 catatan per grup', () => {
  for (let i = 0; i < 300; i++) {
    komunitas2.prestasiTambah(G_PRS_MAX, { nama: `Anggota ${i}`, prestasi: `Juara ke-${i}`, level: 'kabupaten' });
  }
  assert.equal(komunitas2.prestasiList(G_PRS_MAX).total, 300);
  assert.throws(
    () => komunitas2.prestasiTambah(G_PRS_MAX, { nama: 'Kepala 301', prestasi: 'Juara ke-301', level: 'kabupaten' }),
    /Kapasitas prestasi grup penuh \(300 catatan\)/,
  );
});

test('apresiasi: set → nominasi (maks 3) → status → tutup pemenang benar → arsip', () => {
  const awal = komunitas2.apresiasiStatus(G_APR);
  assert.equal(awal.status, 'tidak_ada');

  assert.throws(() => komunitas2.apresiasiSet(G_APR, { bulan: '2026-13' }), /YYYY-MM/);
  assert.throws(() => komunitas2.apresiasiSet(G_APR, { bulan: 'januari' }), /YYYY-MM/);

  const buka = komunitas2.apresiasiSet(G_APR, { bulan: '2026-01', ketua: 'Dewi' });
  assert.equal(buka.status, 'aktif');
  assert.equal(buka.ketua, 'Dewi');
  assert.equal(buka.diperbarui, false);
  assert.match(buka.teks, /Januari 2026/);

  // Bulan sama → update ketua saja, data nominasi tidak hilang.
  const update = komunitas2.apresiasiSet(G_APR, { bulan: '2026-01', ketua: 'Sari' });
  assert.equal(update.diperbarui, true);
  assert.equal(update.ketua, 'Sari');
  assert.throws(() => komunitas2.apresiasiSet(G_APR, { bulan: '2026-02' }), /Masih ada periode apresiasi aktif/);

  assert.throws(() => komunitas2.apresiasiNominasi(G_APR, 'Rina', 'ha'), /Alasan nominasi/);
  const n1 = komunitas2.apresiasiNominasi(G_APR, 'Rina', 'Rajin bantu kegiatan');
  assert.equal(n1.jumlah, 1);
  komunitas2.apresiasiNominasi(G_APR, 'rina', 'Sabar saat moderasi'); // nama case-insensitive
  komunitas2.apresiasiNominasi(G_APR, 'Rina', 'Sopan ke anggota baru');
  assert.throws(() => komunitas2.apresiasiNominasi(G_APR, 'Rina', 'Keempat kali'), /maks 3/);
  assert.throws(() => komunitas2.apresiasiNominasi(G_APR, '', 'Alasan'), /Nama anggota/);
  komunitas2.apresiasiNominasi(G_APR, 'Budi', 'Datang tepat waktu');

  const status = komunitas2.apresiasiStatus(G_APR);
  assert.equal(status.status, 'aktif');
  assert.equal(status.totalNama, 2);
  assert.equal(status.totalNominasi, 4);
  assert.equal(status.perNama[0].nama, 'Rina');
  assert.equal(status.perNama[0].jumlah, 3);

  const tutup = komunitas2.apresiasiTutup(G_APR);
  assert.equal(tutup.status, 'tutup');
  assert.deepEqual(tutup.pemenang, ['Rina']);
  assert.equal(tutup.jumlahPemenang, 1);
  assert.equal(tutup.totalNominasi, 4);
  assert.equal(tutup.alasanPemenang.Rina.length, 3);
  assert.match(tutup.teks, /🥇 \*Pemenang: Rina\*/);
  assert.match(tutup.teks, /Papan Apresiasi Member — Januari 2026/);

  const arsip = komunitas2.apresiasiStatus(G_APR);
  assert.equal(arsip.status, 'tutup');
  assert.deepEqual(arsip.pemenang, ['Rina']);
  assert.throws(() => komunitas2.apresiasiTutup(G_APR), /Tidak ada periode apresiasi aktif/);
  assert.throws(() => komunitas2.apresiasiNominasi(G_APR, 'Rina', 'Setelah tutup'), /Tidak ada periode apresiasi aktif/);
});

test('apresiasi: seri dua pemenang + periode tanpa nominasi ditutup tanpa pemenang', () => {
  komunitas2.apresiasiSet(G_APR_TIE, { bulan: '2026-02' });
  komunitas2.apresiasiNominasi(G_APR_TIE, 'Ari', 'Aktif diskusi');
  komunitas2.apresiasiNominasi(G_APR_TIE, 'Bani', 'Bantu barang');
  const tie = komunitas2.apresiasiTutup(G_APR_TIE);
  assert.deepEqual(tie.pemenang, ['Ari', 'Bani']);
  assert.equal(tie.jumlahPemenang, 2);
  assert.match(tie.teks, /Pemenang \(seri\): Ari & Bani/);

  komunitas2.apresiasiSet(G_APR_KOSONG, { bulan: '2026-03', ketua: 'Ketua Kosong' });
  const kosong = komunitas2.apresiasiTutup(G_APR_KOSONG);
  assert.equal(kosong.pemenang, null);
  assert.equal(kosong.jumlahPemenang, 0);
  assert.match(kosong.teks, /belum ada nominasi — periode ditutup tanpa pemenang/);
});

test('kontak: tambah → cari nama/kategori → darurat → hapus + validasi', () => {
  assert.throws(() => komunitas2.kontakTambah(G_KTK, { nama: 'Puskesmas', kategori: 'hiburan', nomor: '0812345678' }), /Kategori kontak harus salah satu/);
  assert.throws(() => komunitas2.kontakTambah(G_KTK, { nama: 'Puskesmas', kategori: 'kesehatan', nomor: 'abc123' }), /Nomor wajib/);
  assert.throws(() => komunitas2.kontakTambah(G_KTK, { nama: 'Puskesmas', kategori: 'kesehatan', nomor: '12' }), /Nomor wajib/);

  const a = komunitas2.kontakTambah(G_KTK, { nama: 'Puskesmas Sukamaju', kategori: 'kesehatan', nomor: '+62 21 555 123', catatan: '24 jam' });
  assert.match(a.id, /^ktk-/);
  assert.equal(a.kategoriLabel, 'Kesehatan');
  assert.match(a.teks, /🏥 \*Puskesmas Sukamaju\*/);
  komunitas2.kontakTambah(G_KTK, { nama: 'Polsek Sukamaju', kategori: 'keamanan', nomor: '0812999888' });
  komunitas2.kontakTambah(G_KTK, { nama: 'Ambulans 24 Jam', kategori: 'darurat', nomor: '08124561190' });
  komunitas2.kontakTambah(G_KTK, { nama: 'PLN Kalimalang', kategori: 'darurat', nomor: '08131234123' });
  komunitas2.kontakTambah(G_KTK, { nama: 'Tukang pipa Pak Umar', kategori: 'jasa', nomor: '0813777666' });

  const byNama = komunitas2.kontakCari(G_KTK, 'pusk');
  assert.equal(byNama.terfilter, 1);
  assert.equal(byNama.items[0].nama, 'Puskesmas Sukamaju');
  const byKategori = komunitas2.kontakCari(G_KTK, 'darurat');
  assert.equal(byKategori.terfilter, 2);
  assert.equal(komunitas2.kontakCari(G_KTK, 'tidakadayangini').terfilter, 0);
  assert.match(komunitas2.kontakCari(G_KTK, 'tidakadayangini').teks, /tidak ada kontak yang cocok/);

  const darurat = komunitas2.kontakDarurat(G_KTK);
  assert.equal(darurat.total, 3); // 2 darurat + 1 kesehatan
  assert.ok(darurat.items.every((r) => r.kategori === 'darurat' || r.kategori === 'kesehatan'));
  assert.match(darurat.teks, /🚨 \*Kontak Darurat & Kesehatan\*/);
  assert.match(darurat.teks, /Puskesmas Sukamaju/);

  const h = komunitas2.kontakHapus(G_KTK, a.id);
  assert.equal(h.dihapus.kategori, 'kesehatan');
  assert.equal(h.sisa, 4);
  assert.throws(() => komunitas2.kontakHapus(G_KTK, 'ktk-tidakada'), /tidak ditemukan/);
  assert.equal(komunitas2.kontakCari(G_KTK).total, 4);
});

test('kontak: batas 100 kontak per grup', () => {
  for (let i = 0; i < 100; i++) {
    komunitas2.kontakTambah(G_KTK_MAX, { nama: `Kontak ${i}`, kategori: 'lainnya', nomor: `0812000${String(i).padStart(4, '0')}` });
  }
  assert.equal(komunitas2.kontakCari(G_KTK_MAX).total, 100);
  assert.throws(
    () => komunitas2.kontakTambah(G_KTK_MAX, { nama: 'Kelebihan', kategori: 'lainnya', nomor: '0812111222' }),
    /Kapasitas kontak grup penuh \(100 kontak\)/,
  );
});

test('sanksi: catat → status riwayat per tingkat → hapus + validasi', () => {
  assert.throws(() => komunitas2.sanksiCatat(G_SNK, { nama: 'Budi', pelanggaran: 'Spam berulang', tingkat: 'banned' }), /Tingkat sanksi harus salah satu/);
  assert.throws(() => komunitas2.sanksiCatat(G_SNK, { nama: 'Budi', pelanggaran: '  ', tingkat: 'teguran' }), /Pelanggaran wajib/);
  assert.throws(() => komunitas2.sanksiStatus(G_SNK, ''), /Nama anggota/);

  const a = komunitas2.sanksiCatat(G_SNK, { nama: 'Budi', pelanggaran: 'Promosi tanpa izin', tingkat: 'teguran' });
  assert.match(a.id, /^snk-/);
  assert.equal(a.tingkatLabel, 'Teguran lisan');
  assert.match(a.teks, /⚠️ \*Sanksi Tercatat\*/);
  assert.match(a.teks, /naik ke peringatan tertulis/);
  komunitas2.sanksiCatat(G_SNK, { nama: 'Budi', pelanggaran: 'Promosi lagi tanpa izin', tingkat: 'peringatan' });
  komunitas2.sanksiCatat(G_SNK, { nama: 'Rina', pelanggaran: 'SARA di grup', tingkat: 'skorsing' });

  const budi = komunitas2.sanksiStatus(G_SNK, 'BUDI');
  assert.equal(budi.nama, 'Budi');
  assert.equal(budi.total, 2);
  assert.equal(budi.perTingkat.teguran, 1);
  assert.equal(budi.perTingkat.peringatan, 1);
  assert.equal(budi.perTingkat.skorsing, 0);
  assert.equal(budi.riwayat.length, 2);
  assert.equal(budi.riwayat[0].tingkat, 'peringatan'); // terbaru dulu
  assert.match(budi.teks, /◉ Riwayat \(terbaru dulu\):/);

  const bersih = komunitas2.sanksiStatus(G_SNK, 'Candra');
  assert.equal(bersih.total, 0);
  assert.match(bersih.teks, /Belum pernah dicatat sanksi/);

  const h = komunitas2.sanksiHapus(G_SNK, a.id);
  assert.equal(h.dihapus.pelanggaran, 'Promosi tanpa izin');
  assert.equal(h.sisa, 2);
  assert.throws(() => komunitas2.sanksiHapus(G_SNK, 'snk-tidakada'), /tidak ditemukan/);
  assert.equal(komunitas2.sanksiStatus(G_SNK, 'budi').total, 1);
});

test('sanksi: batas 200 catatan per grup', () => {
  for (let i = 0; i < 200; i++) {
    komunitas2.sanksiCatat(G_SNK_MAX, { nama: `Anggota ${i % 10}`, pelanggaran: `Melanggar aturan ke-${i}`, tingkat: 'teguran' });
  }
  assert.equal(komunitas2.sanksiStatus(G_SNK_MAX, 'Anggota 0').total, 20);
  assert.throws(
    () => komunitas2.sanksiCatat(G_SNK_MAX, { nama: 'Kelebihan', pelanggaran: 'Satu lagi', tingkat: 'teguran' }),
    /Kapasitas catatan sanksi grup penuh \(200\)/,
  );
});

test('atribut: tambah → update → list filter/rekap → hapus + validasi', () => {
  assert.throws(() => komunitas2.atributTambah(G_ATR, { nama: 'Bendera', jumlah: 10, kondisi: 'lumayan' }), /Kondisi barang harus salah satu/);
  assert.throws(() => komunitas2.atributTambah(G_ATR, { nama: 'Bendera', jumlah: 0, kondisi: 'baik' }), /Jumlah harus angka/);
  assert.throws(() => komunitas2.atributTambah(G_ATR, { nama: 'Bendera', jumlah: 'banyak', kondisi: 'baik' }), /Jumlah harus angka/);

  const a = komunitas2.atributTambah(G_ATR, { nama: 'Bendera pasung', jumlah: 10, kondisi: 'baik' });
  assert.match(a.id, /^atr-/);
  assert.equal(a.kondisiLabel, 'Baik');
  assert.match(a.teks, /🎒 \*Inventaris Bertambah\*/);
  komunitas2.atributTambah(G_ATR, { nama: 'Tenda 4×4', jumlah: 4, kondisi: 'perlu_reparasi', penyimpanan: 'Gudang RT 05' });
  komunitas2.atributTambah(G_ATR, { nama: 'Speaker portable', jumlah: 1, kondisi: 'rusak' });

  assert.throws(() => komunitas2.atributUpdate(G_ATR, a.id, {}), /Tidak ada perubahan/);
  const up = komunitas2.atributUpdate(G_ATR, a.id, { jumlah: 12, kondisi: 'baik' });
  assert.equal(up.jumlah, 12);
  assert.equal(up.kondisi, 'baik');
  assert.match(up.teks, /🛠️ \*Inventaris Diperbarui\*/);

  const semua = komunitas2.atributList(G_ATR);
  assert.equal(semua.total, 3);
  assert.equal(semua.terfilter, 3);
  assert.equal(semua.totalUnit, 17); // 12 + 4 + 1
  assert.equal(semua.rekapPerKondisi.baik, 1);
  assert.equal(semua.rekapPerKondisi.perlu_reparasi, 1);
  assert.equal(semua.rekapPerKondisi.rusak, 1);
  assert.match(semua.teks, /Total : 3 item — 17 unit/);

  const rusak = komunitas2.atributList(G_ATR, 'rusak');
  assert.equal(rusak.terfilter, 1);
  assert.equal(rusak.items[0].nama, 'Speaker portable');
  assert.throws(() => komunitas2.atributList(G_ATR, 'hampir'), /Kondisi barang harus salah satu/);

  const h = komunitas2.atributHapus(G_ATR, a.id);
  assert.equal(h.dihapus.nama, 'Bendera pasung');
  assert.equal(h.sisa, 2);
  assert.throws(() => komunitas2.atributHapus(G_ATR, 'atr-tidakada'), /tidak ditemukan/);
  assert.equal(komunitas2.atributList(G_ATR).total, 2);
});

test('atribut: batas 150 item per grup', () => {
  for (let i = 0; i < 150; i++) {
    komunitas2.atributTambah(G_ATR_MAX, { nama: `Barang ${i}`, jumlah: 1, kondisi: 'baik' });
  }
  assert.equal(komunitas2.atributList(G_ATR_MAX).total, 150);
  assert.throws(
    () => komunitas2.atributTambah(G_ATR_MAX, { nama: 'Kelebihan', jumlah: 1, kondisi: 'baik' }),
    /Kapasitas inventaris grup penuh \(150 item\)/,
  );
});

test('persistensi: lima file json terbentuk dan berisi data per chatId', () => {
  const files = ['prestasi.json', 'apresiasi.json', 'kontak.json', 'sanksi.json', 'atribut.json'];
  for (const f of files) {
    const p = join(DATA_DIR, f);
    assert.ok(existsSync(p), `${f} harus ada di SHIRO_DATA_DIR`);
  }
  const prestasiDb = JSON.parse(readFileSync(join(DATA_DIR, 'prestasi.json'), 'utf8'));
  assert.ok(Array.isArray(prestasiDb[G_PRS]));
  assert.ok(prestasiDb[G_PRS].length >= 2);
  const apresiasiDb = JSON.parse(readFileSync(join(DATA_DIR, 'apresiasi.json'), 'utf8'));
  assert.equal(apresiasiDb[G_APR].periode, null);
  assert.ok(Array.isArray(apresiasiDb[G_APR].arsip));
  assert.equal(apresiasiDb[G_APR].arsip[0].status, 'tutup');
  const sanksiDb = JSON.parse(readFileSync(join(DATA_DIR, 'sanksi.json'), 'utf8'));
  assert.ok(Array.isArray(sanksiDb[G_SNK]));
  const atributDb = JSON.parse(readFileSync(join(DATA_DIR, 'atribut.json'), 'utf8'));
  assert.ok(Array.isArray(atributDb[G_ATR]));
  const kontakDb = JSON.parse(readFileSync(join(DATA_DIR, 'kontak.json'), 'utf8'));
  assert.ok(Array.isArray(kontakDb[G_KTK]));
});

test('strukturPengurusPanduan: 5 jenis punya pos inti + seksi + saran rapat', () => {
  for (const jenis of komunitas2.PENGURUS_JENIS) {
    const s = komunitas2.strukturPengurusPanduan(jenis);
    assert.equal(s.jenis, jenis);
    const namaPos = s.pos.map((p) => p.pos);
    for (const wajib of ['Ketua', 'Wakil Ketua', 'Sekretaris', 'Bendahara']) {
      assert.ok(namaPos.includes(wajib), `${jenis} harus punya pos ${wajib}`);
    }
    assert.ok(s.pos.length >= 6);
    assert.ok(s.pos.every((p) => p.tugas.length >= 1));
    assert.ok(s.rapat.length >= 2);
    assert.match(s.teks, /🏛️ \*Struktur Pengurus — /);
    assert.match(s.teks, /◉ \*Ketua\*/);
    assert.match(s.teks, /💬 \*Saran rapat rutin\*/);
  }
  assert.equal(komunitas2.strukturPengurusPanduan().jenis, 'karang_taruna');
  assert.throws(() => komunitas2.strukturPengurusPanduan('koperasi'), /Jenis komunitas harus salah satu dari/);
});

test('adartBuat: pasal AD/ART kunci, tanggal indo, default, dan disclaimer', () => {
  assert.throws(() => komunitas2.adartBuat({ namaKomunitas: 'AB' }), /Nama komunitas/);
  assert.throws(() => komunitas2.adartBuat({ namaKomunitas: 'Pemuda Harapan', tanggalBerdiri: '2021-02-30' }), /bukan tanggal nyata/);
  assert.throws(() => komunitas2.adartBuat({ namaKomunitas: 'Pemuda Harapan', tanggalBerdiri: '17-08-2020' }), /YYYY-MM-DD/);

  const d = komunitas2.adartBuat({ namaKomunitas: 'Pemuda Harapan', bidang: 'olahraga', tanggalBerdiri: '2020-08-17' });
  assert.equal(d.pasalAd, 6);
  assert.equal(d.pasalArt, 5);
  assert.equal(d.tanggalBerdiriIndo, '17 Agustus 2020');
  for (const kunci of ['ANGGARAN DASAR', 'ANGGARAN RUMAH TANGGA', 'Pasal 1 — Nama & Kedudukan', 'Pasal 6 — Perubahan & Pembubaran', 'Pemuda Harapan', '17 Agustus 2020', 'hukum setempat']) {
    assert.ok(d.teks.includes(kunci), `teks AD/ART harus memuat "${kunci}"`);
  }

  const murni = komunitas2.adartBuat({ namaKomunitas: 'Komunitas Baca' });
  assert.equal(murni.bidang, 'sosial & kemasyarakatan');
  assert.match(murni.tanggalBerdiri, /^\d{4}-\d{2}-\d{2}$/);
  assert.match(murni.disclaimer, /hukum setempat/);
});

test('bentukKomunitasChecklist: 3 tahap dengan item kunci + error', () => {
  const ide = komunitas2.bentukKomunitasChecklist('ide');
  assert.equal(ide.tahap, 'ide');
  const teksIde = ide.items.map((i) => i.item).join(' | ');
  assert.ok(teksIde.includes('visi-misi'));
  assert.ok(teksIde.includes('calon inti'));

  const bentuk = komunitas2.bentukKomunitasChecklist('bentuk');
  const teksBentuk = bentuk.items.map((i) => i.item).join(' | ');
  assert.ok(teksBentuk.includes('Anggaran Dasar'));
  assert.ok(teksBentuk.includes('grup chat'));
  assert.ok(teksBentuk.includes('Bagi tugas'));

  const jalan = komunitas2.bentukKomunitasChecklist('jalan');
  const teksJalan = jalan.items.map((i) => i.item).join(' | ');
  assert.ok(teksJalan.includes('Rutinitas'));
  assert.ok(teksJalan.includes('Keuangan'));
  assert.ok(teksJalan.includes('Evaluasi'));

  for (const t of [ide, bentuk, jalan]) {
    assert.match(t.teks, /◉ ☐ /);
    assert.ok(t.catatan.length > 20);
  }
  assert.equal(komunitas2.bentukKomunitasChecklist().tahap, 'ide');
  assert.throws(() => komunitas2.bentukKomunitasChecklist('selesai'), /Tahap harus salah satu dari/);
});

test('grupSehatPanduan: 4 topik + contoh aturan siap posting + error', () => {
  const aturan = komunitas2.grupSehatPanduan('aturan');
  assert.equal(aturan.topik, 'aturan');
  assert.ok(aturan.isi.length >= 3);
  assert.match(aturan.contoh, /📌 \*Aturan Grup\*/);
  assert.match(aturan.contoh, /◉ Saling menghormati/);
  assert.match(aturan.contoh, /teguran 1× → peringatan → dikeluarkan/);
  assert.match(aturan.teks, /📌 \*Aturan Grup\*/);

  for (const topik of ['moderasi', 'konflik', 'spam']) {
    const g = komunitas2.grupSehatPanduan(topik);
    assert.equal(g.topik, topik);
    assert.ok(g.isi.length >= 4);
    assert.equal(g.contoh, null);
    assert.match(g.teks, /◉ /);
  }
  assert.equal(komunitas2.grupSehatPanduan().topik, 'aturan');
  assert.throws(() => komunitas2.grupSehatPanduan('iklan'), /Topik harus salah satu dari/);
});

test('kodeEtikBuat: placeholder terisi, nilai default/custom, sanksi bertingkat, disclaimer', () => {
  assert.throws(() => komunitas2.kodeEtikBuat({ namaKomunitas: '  ' }), /Nama komunitas/);
  assert.throws(() => komunitas2.kodeEtikBuat({ namaKomunitas: 'Komunitas X', nilai: 'jujur' }), /array teks/);
  assert.throws(() => komunitas2.kodeEtikBuat({ namaKomunitas: 'Komunitas X', nilai: ['x'] }), /Tiap nilai wajib 2-30/);
  assert.throws(() => komunitas2.kodeEtikBuat({ namaKomunitas: 'Komunitas X', nilai: Array.from({ length: 9 }, (_, i) => `Nilai ${i}`) }), /Maksimal 8 nilai/);

  const d = komunitas2.kodeEtikBuat({ namaKomunitas: 'Karang Taruna Muda' });
  assert.equal(d.namaKomunitas, 'Karang Taruna Muda');
  assert.equal(d.nilai.length, 4);
  assert.equal(d.bagian, 5);
  for (const kunci of [
    'Kode Etik — Karang Taruna Muda',
    '1. Nilai dasar',
    '2. Perilaku di grup chat',
    '3. Perilaku saat tatap muka',
    '4. Perilaku di media sosial',
    '5. Sanksi bertingkat',
    'teguran lisan/Dari admin lewat DM',
    'peringatan tertulis',
    'skorsing dari kegiatan 1-3 bulan',
    'dikeluarkan lewat musyawarah',
    'hukum setempat',
  ]) {
    assert.ok(d.teks.includes(kunci), `teks kode etik harus memuat "${kunci}"`);
  }

  const kustom = komunitas2.kodeEtikBuat({ namaKomunitas: 'Komunitas Baca', nilai: ['Disiplin', 'jujur', 'Disiplin '] });
  assert.deepEqual(kustom.nilai, ['Disiplin', 'jujur']);
  assert.ok(kustom.teks.includes('◉ Disiplin'));
  assert.ok(!kustom.teks.includes('Gotong royong — ')); // default tidak terbawa
  assert.match(kustom.disclaimer, /hukum setempat/);
});
