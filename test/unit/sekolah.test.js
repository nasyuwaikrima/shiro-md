// Test 15 fitur sekolah di src/lib/sekolah.js: presensi (#531), nilai &
// ranking (#532), kartu ujian PDF (#533), undangan wali (#534), jadwal guru
// + bentrok (#535), poin pelanggaran (#536), rapor ringkas (#537), proker
// OSIS (#538), perpustakaan (#539), peminjaman buku (#540), proposal
// (#541), kalkulator IPK (#542), jadwal kuliah & ujian (#543), surat
// keterangan aktif (#544), dan kuis sastra Indonesia (#545).
// Fitur persisten dijalankan dengan importWithTestData (data terpisah).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { importWithTestData } from '../helper.js';

const { sekolah } = await importWithTestData(['src/lib/sekolah.js']);

const G_PRE = '120363010sek-pres@g.us';
const G_PRE2 = '120363010sek-pres2@g.us';
const G_PRE3 = '120363010sek-pres3@g.us';
const G_NIL = '120363010sek-nil@g.us';
const G_NIL2 = '120363010sek-nil2@g.us';
const G_NIL3 = '120363010sek-nil3@g.us';
const G_JG = '120363010sek-jg@g.us';
const G_JG2 = '120363010sek-jg2@g.us';
const G_JG3 = '120363010sek-jg3@g.us';
const G_PLG = '120363010sek-plg@g.us';
const G_PLG2 = '120363010sek-plg2@g.us';
const G_PRK = '120363010sek-prk@g.us';
const G_PRP = '120363010sek-prp@g.us';
const G_PRP2 = '120363010sek-prp2@g.us';
const G_PRP3 = '120363010sek-prp3@g.us';
const CH_SASTRA = '120363010sek-sastra@g.us';
const CH_SASTRA2 = '120363010sek-sastra2@g.us';
const U_KUL = '628120000001';

const DAY = 86_400_000;
// Kamis 1 Januari 2026 00:00 UTC = 07:00 WIB.
const T0 = Date.UTC(2026, 0, 1);

// ── #531 Presensi ────────────────────────────────────────────────────

test('presensi: catat campuran status, catat ulang mengubah status', () => {
  assert.throws(() => sekolah.presensiCatat(G_PRE, '12-01-2026', ['Budi']), /YYYY-MM-DD/);
  assert.throws(() => sekolah.presensiCatat(G_PRE, '2026-01-12', []), /Daftar hadir/);
  assert.throws(() => sekolah.presensiCatat(G_PRE, '2026-01-12', ['Budi=telat']), /Status kehadiran/);
  assert.throws(() => sekolah.presensiCatat(G_PRE, '2026-01-12', ['=hadir']), /Nama siswa/);

  const r1 = sekolah.presensiCatat(G_PRE, '2026-01-12', ['Budi', 'Ani=sakit', 'Citra=izin', 'Dewi=alfa']);
  assert.equal(r1.jumlahSiswa, 4);
  assert.equal(r1.hadir, 1);
  assert.equal(r1.sakit, 1);
  assert.equal(r1.izin, 1);
  assert.equal(r1.alfa, 1);

  const r2 = sekolah.presensiCatat(G_PRE, '2026-01-12', ['Budi=izin']);
  assert.equal(r2.jumlahSiswa, 4);
  assert.equal(r2.hadir, 0);
  assert.equal(r2.izin, 2);
  const budi = r2.entri.find((e) => e.nama === 'Budi');
  assert.equal(budi.status, 'izin');
});

test('presensi: rekap harian & gabungan persentase per siswa', () => {
  sekolah.presensiCatat(G_PRE2, '2026-01-12', ['Budi', 'Ani=sakit']);
  sekolah.presensiCatat(G_PRE2, '2026-01-13', ['Budi', 'Ani', 'Citra=alfa']);

  const harian = sekolah.presensiRekap(G_PRE2, '2026-01-12');
  assert.equal(harian.mode, 'harian');
  assert.equal(harian.jumlahSiswa, 2);
  assert.equal(harian.hadir, 1);
  assert.equal(harian.persenHadir, 50);
  assert.match(harian.teks, /◉ Budi — hadir/);

  const gab = sekolah.presensiRekap(G_PRE2);
  assert.equal(gab.mode, 'gabungan');
  assert.equal(gab.totalHari, 2);
  const budi = gab.siswa.find((s) => s.nama === 'Budi');
  assert.equal(budi.persenHadir, 100);
  const ani = gab.siswa.find((s) => s.nama === 'Ani');
  assert.equal(ani.persenHadir, 50);
  const citra = gab.siswa.find((s) => s.nama === 'Citra');
  assert.equal(citra.persenHadir, 0);
  assert.match(gab.teks, /Rekap Presensi \(2 hari\)/);

  assert.throws(() => sekolah.presensiRekap(G_PRE2, '2026-02-01'), /Tidak ada presensi/);
});

test('presensi: hapus tanggal lalu rekap kosong', () => {
  sekolah.presensiCatat(G_PRE3, '2026-01-12', ['Budi', 'Ani']);
  const h = sekolah.presensiHapus(G_PRE3, '2026-01-12');
  assert.equal(h.tanggal, '2026-01-12');
  assert.equal(h.dihapus, 2);
  assert.throws(() => sekolah.presensiRekap(G_PRE3), /Belum ada data presensi/);
  assert.throws(() => sekolah.presensiHapus(G_PRE3, '2026-01-12'), /tidak ada presensi/i);
});

// ── #532 Nilai & ranking ─────────────────────────────────────────────

test('nilai: catat, update bila sama, ranking + podium', () => {
  assert.throws(() => sekolah.nilaiCatat(G_NIL, { nama: 'Budi', mapel: 'MTK', nilai: 120 }), /0-100/);
  assert.throws(() => sekolah.nilaiCatat(G_NIL, { nama: 'Budi', mapel: '', nilai: 90 }), /Nama mapel/);

  const a = sekolah.nilaiCatat(G_NIL, { nama: 'Budi', mapel: 'Matematika', nilai: 90 });
  assert.equal(a.diperbarui, false);
  sekolah.nilaiCatat(G_NIL, { nama: 'Ani', mapel: 'Matematika', nilai: 80 });
  const upd = sekolah.nilaiCatat(G_NIL, { nama: 'Budi', mapel: 'Matematika', nilai: 95 });
  assert.equal(upd.diperbarui, true);
  assert.equal(upd.nilai, 95);

  const mk = sekolah.nilaiRanking(G_NIL, 'matematika');
  assert.equal(mk.mapel, 'Matematika');
  assert.equal(mk.jumlahSiswa, 2);
  assert.equal(mk.ranking[0].nama, 'Budi');
  assert.equal(mk.ranking[0].rataRata, 95);
  assert.equal(mk.ranking[1].nama, 'Ani');
  assert.match(mk.teks, /🥇/);
  assert.match(mk.teks, /🥈/);
  assert.throws(() => sekolah.nilaiRanking(G_NIL, 'biologi'), /Belum ada nilai untuk mapel/);
});

test('nilai: ranking gabungan semua mapel', () => {
  sekolah.nilaiCatat(G_NIL2, { nama: 'Budi', mapel: 'MTK', nilai: 90 });
  sekolah.nilaiCatat(G_NIL2, { nama: 'Budi', mapel: 'B.Indo', nilai: 70 });
  sekolah.nilaiCatat(G_NIL2, { nama: 'Ani', mapel: 'MTK', nilai: 60 });

  const all = sekolah.nilaiRanking(G_NIL2);
  assert.equal(all.mapel, null);
  assert.equal(all.ranking[0].nama, 'Budi');
  assert.equal(all.ranking[0].rataRata, 80);
  assert.equal(all.ranking[0].jumlahNilai, 2);
  assert.equal(all.ranking[1].rataRata, 60);
  assert.match(all.teks, /semua mapel/);
});

test('nilai: hapus satu mapel lalu semua mapel', () => {
  sekolah.nilaiCatat(G_NIL3, { nama: 'Budi', mapel: 'MTK', nilai: 90 });
  sekolah.nilaiCatat(G_NIL3, { nama: 'Budi', mapel: 'BIO', nilai: 70 });

  const del = sekolah.nilaiHapus(G_NIL3, 'budi', 'mtk');
  assert.equal(del.dihapus, 1);
  assert.equal(sekolah.nilaiRanking(G_NIL3).ranking[0].rataRata, 70);
  assert.throws(() => sekolah.nilaiHapus(G_NIL3, 'budi', 'mtk'), /Tidak ada nilai mapel/);

  const delAll = sekolah.nilaiHapus(G_NIL3, 'Budi');
  assert.equal(delAll.dihapus, 1);
  assert.throws(() => sekolah.nilaiHapus(G_NIL3, 'Budi'), /Belum ada nilai/);
});

// ── #533 Kartu ujian PDF ─────────────────────────────────────────────

test('kartu ujian PDF: buffer %PDF, ukuran >1000, jadwal tabel', async () => {
  const hasil = await sekolah.kartuUjianPdf({
    namaSekolah: 'SMA Negeri 1 Surakarta',
    nama: 'Budi Santoso',
    nomorPeserta: '2026-0135',
    kelas: 'XII IPA 2',
    ruang: 'R-05',
    jadwal: [
      { tanggal: 'Senin, 11 Mei 2026', jam: '07.30-09.30', mapel: 'Bahasa Indonesia' },
      { tanggal: 'Selasa, 12 Mei 2026', jam: '07.30-10.00', mapel: 'Matematika Wajib' },
    ],
  });
  assert.equal(hasil.nama, 'Budi Santoso');
  assert.ok(hasil.buffer instanceof Uint8Array);
  assert.equal(Buffer.from(hasil.buffer.slice(0, 5)).toString('latin1'), '%PDF-');
  assert.ok(hasil.buffer.length > 1000);

  const tanpaJadwal = await sekolah.kartuUjianPdf({
    namaSekolah: 'SMA Negeri 2 Klaten', nama: 'Ani', nomorPeserta: 'N-002', kelas: 'XII IPS 1',
  });
  assert.equal(Buffer.from(tanpaJadwal.buffer.slice(0, 4)).toString('latin1'), '%PDF');
  assert.ok(tanpaJadwal.buffer.length > 1000);

  await assert.rejects(() => sekolah.kartuUjianPdf({ namaSekolah: 'SMA 2' }), /Nama siswa/);
  await assert.rejects(
    () => sekolah.kartuUjianPdf({ namaSekolah: 'SMA 2', nama: 'A', nomorPeserta: '1', kelas: 'X', jadwal: [{ tanggal: '', jam: '07:00', mapel: 'MTK' }] }),
    /Tanggal jadwal/,
  );
});

// ── #534 Undangan wali ───────────────────────────────────────────────

test('undangan wali: teks formal lengkap dengan detail acara', () => {
  const u = sekolah.undanganWaliBuat({
    namaSekolah: 'SMP Negeri 5 Yogyakarta', acara: 'Rapat Pleno Kelas',
    tanggal: 'Jumat, 20 Maret 2026', tempat: 'Aula sekolah', namaSiswa: 'Budi Santoso',
  });
  assert.match(u.teks, /SURAT UNDANGAN ORANG TUA\/WALI SISWA/);
  assert.match(u.teks, /Kepada Yth\./);
  assert.match(u.teks, /Rapat Pleno Kelas/);
  assert.match(u.teks, /Jumat, 20 Maret 2026/);
  assert.match(u.teks, /Aula sekolah/);
  assert.match(u.teks, /Budi Santoso/);
  assert.match(u.teks, /Hormat kami,/);

  const tanpaSiswa = sekolah.undanganWaliBuat({ namaSekolah: 'SMP 5', acara: 'Class Meeting', tanggal: '2 April 2026', tempat: 'Lapangan' });
  assert.match(tanpaSiswa.teks, /Bapak\/Ibu Orang Tua\/Wali Siswa/);
  assert.throws(() => sekolah.undanganWaliBuat({ namaSekolah: 'X', acara: '', tanggal: 't', tempat: 'p' }), /Nama acara/);
});

// ── #535 Jadwal guru ─────────────────────────────────────────────────

test('jadwal guru: tambah, list filter, hapus', () => {
  assert.throws(() => sekolah.jadwalGuru(G_JG, { guru: 'Bu Sari', hari: 'mingguX', jamMulai: '07:00', jamSelesai: '08:00', kelas: 'VII-A' }), /Hari/);
  assert.throws(() => sekolah.jadwalGuru(G_JG, { guru: 'Bu Sari', hari: 'senin', jamMulai: '10:00', jamSelesai: '09:00', kelas: 'VII-A' }), /lebih awal/);
  assert.throws(() => sekolah.jadwalGuru(G_JG, { guru: 'Bu Sari', hari: 'senin', jamMulai: '09:70', jamSelesai: '10:00', kelas: 'VII-A' }), /HH:mm/);

  const s1 = sekolah.jadwalGuru(G_JG, { guru: 'Bu Sari', hari: 'senin', jamMulai: '07:00', jamSelesai: '09:00', kelas: 'VII-A' });
  assert.match(s1.id, /^jg-/);
  sekolah.jadwalGuru(G_JG, { guru: 'Pak Budi', hari: 'Senin', jamMulai: '9:30', jamSelesai: '10:30', kelas: 'VII-B' });

  const semua = sekolah.jadwalGuruList(G_JG);
  assert.equal(semua.total, 2);
  assert.equal(semua.items[0].guru, 'Bu Sari');
  const sari = sekolah.jadwalGuruList(G_JG, 'bu sari');
  assert.equal(sari.total, 1);
  assert.match(sari.teks, /Bu Sari/);

  sekolah.jadwalGuruHapus(G_JG, s1.id);
  assert.equal(sekolah.jadwalGuruList(G_JG).total, 1);
  assert.throws(() => sekolah.jadwalGuruHapus(G_JG, s1.id), /tidak ditemukan/);
});

test('jadwal guru: deteksi bentrok per guru dan per kelas', () => {
  sekolah.jadwalGuru(G_JG2, { guru: 'Bu Sari', hari: 'senin', jamMulai: '07:00', jamSelesai: '09:00', kelas: 'VII-A' });
  sekolah.jadwalGuru(G_JG2, { guru: 'Bu Sari', hari: 'Senin', jamMulai: '08:00', jamSelesai: '10:00', kelas: 'VII-B' });
  sekolah.jadwalGuru(G_JG2, { guru: 'Pak Dwi', hari: 'senin', jamMulai: '08:30', jamSelesai: '11:00', kelas: 'VII-B' });

  const b = sekolah.jadwalBentrok(G_JG2);
  assert.equal(b.jumlah, 2);
  assert.ok(b.bentrok.some((x) => x.jenis === 'guru' && x.guru === 'Bu Sari'));
  assert.ok(b.bentrok.some((x) => x.jenis === 'kelas' && x.kelasA === 'VII-B'));
  assert.match(b.teks, /\[guru\]/);
  assert.match(b.teks, /\[kelas\]/);

  // Sesi tanpa bentrok: jadwal berdempet (09:00 selesai = mulai) bukan bentrok.
  sekolah.jadwalGuru(G_JG3, { guru: 'Bu Sari', hari: 'senin', jamMulai: '07:00', jamSelesai: '08:00', kelas: 'VII-A' });
  sekolah.jadwalGuru(G_JG3, { guru: 'Pak Dwi', hari: 'senin', jamMulai: '08:00', jamSelesai: '09:00', kelas: 'VII-A' });
  const bersih = sekolah.jadwalBentrok(G_JG3);
  assert.equal(bersih.jumlah, 0);
  assert.match(bersih.teks, /Tidak ada bentrok/);
  assert.throws(() => sekolah.jadwalBentrok('120363010sek-jgkosong@g.us'), /Belum ada jadwal guru/);
});

// ── #536 Pelanggaran ─────────────────────────────────────────────────

test('pelanggaran: bank BK default, status kategori, hapus', () => {
  assert.throws(() => sekolah.pelanggaranCatat(G_PLG, { nama: 'Budi', jenis: 'Hal aneh' }), /tidak ada di bank BK/);
  assert.throws(() => sekolah.pelanggaranCatat(G_PLG, { nama: 'Budi', jenis: 'bolos', poin: 999 }), /Poin harus angka 1-500/);

  const r = sekolah.pelanggaranCatat(G_PLG, { nama: 'Budi', jenis: 'Bolos / Tidak Masuk Tanpa Keterangan' });
  assert.equal(r.poin, 25);
  const r2 = sekolah.pelanggaranCatat(G_PLG, { nama: 'Budi', jenis: 'Hal aneh', poin: 20 });
  assert.equal(r2.poin, 20);
  sekolah.pelanggaranCatat(G_PLG, { nama: 'Budi', jenis: 'terlambat masuk sekolah' });

  const st = sekolah.pelanggaranStatus(G_PLG, 'budi');
  assert.equal(st.totalPoin, 55);
  assert.equal(st.kategori, 'Skorsing');
  assert.equal(st.jumlah, 3);
  assert.match(st.teks, /Skorsing/);
  assert.throws(() => sekolah.pelanggaranStatus(G_PLG, 'Citra'), /Belum ada catatan/);

  const h = sekolah.pelanggaranHapus(G_PLG, r.id);
  assert.match(h.jenis, /Bolos/i);
  assert.equal(sekolah.pelanggaranStatus(G_PLG, 'budi').totalPoin, 30);
  assert.throws(() => sekolah.pelanggaranHapus(G_PLG, r.id), /tidak ditemukan/);
});

test('pelanggaran: ambang kategori Aman → Peringatan → Skorsing → Usultan', () => {
  const catat = (poin) => sekolah.pelanggaranCatat(G_PLG2, { nama: 'Ani', jenis: 'kerja bakti bolong', poin });
  assert.equal(sekolah.pelanggaranCatat(G_PLG2, { nama: 'Ani', jenis: 'terlambat masuk sekolah', poin: 14 }).poin, 14);
  assert.equal(sekolah.pelanggaranStatus(G_PLG2, 'Ani').kategori, 'Aman');
  catat(1);
  assert.equal(sekolah.pelanggaranStatus(G_PLG2, 'Ani').kategori, 'Peringatan');
  catat(35);
  assert.equal(sekolah.pelanggaranStatus(G_PLG2, 'Ani').kategori, 'Skorsing');
  catat(50);
  const st = sekolah.pelanggaranStatus(G_PLG2, 'Ani');
  assert.equal(st.totalPoin, 100);
  assert.match(st.kategori, /Usultan/);
  assert.match(st.teks, /Usultan/);
});

// ── #537 Rapor ───────────────────────────────────────────────────────

test('rapor: rata-rata, predikat, terbaik/terendah, saran', () => {
  assert.throws(() => sekolah.raporBuat({ nama: 'Budi', kelas: 'X-1', nilai: {} }), /Minimal satu/);
  assert.throws(() => sekolah.raporBuat({ nama: 'Budi', kelas: 'X-1', nilai: { MTK: 101 } }), /0-100/);

  const r = sekolah.raporBuat({
    nama: 'Budi', kelas: 'X-1',
    nilai: { Matematika: 95, 'Bahasa Indonesia': 78, IPA: 88 },
    waliKelas: 'Bu Sari', semester: 'Ganjil 2025/2026',
  });
  assert.equal(r.jumlahMapel, 3);
  assert.equal(r.rataRata, 87);
  assert.equal(r.predikat, 'A');
  assert.deepEqual(r.terbaik, { mapel: 'Matematika', nilai: 95 });
  assert.deepEqual(r.terendah, { mapel: 'Bahasa Indonesia', nilai: 78 });
  assert.match(r.teks, /RAPOR RINGKAS/);
  assert.match(r.teks, /Bu Sari/);
  assert.match(r.teks, /Ganjil 2025\/2026/);

  const d = sekolah.raporBuat({ nama: 'Citra', kelas: 'X-2', nilai: { MTK: 55, BIO: 60 } });
  assert.equal(d.predikat, 'D');
  assert.match(d.saran, /pendampingan/i);
  assert.match(d.teks, /Predikat D/);
});

// ── #538 Proker OSIS ─────────────────────────────────────────────────

test('proker: tambah, update status, list filter, hapus', () => {
  assert.throws(() => sekolah.prokerTambah(G_PRK, { nama: 'X', bidang: 'B', penanggung: 'P', status: 'mati' }), /Status proker/);
  assert.throws(() => sekolah.prokerTambah(G_PRK, { nama: 'X', bidang: '', penanggung: 'P' }), /Bidang proker/);

  const p1 = sekolah.prokerTambah(G_PRK, { nama: 'Malam Kesenian', bidang: 'Seni', penanggung: 'Divisi Seni', target: 'Sebelum Maret', status: 'jalan' });
  assert.equal(p1.status, 'jalan');
  assert.match(p1.id, /^pr-/);
  const p2 = sekolah.prokerTambah(G_PRK, { nama: 'Bakti Sosial', bidang: 'Sosial', penanggung: 'Divisi Sosial' });
  assert.equal(p2.status, 'rencana');

  const upd = sekolah.prokerUpdate(G_PRK, p2.id, 'selesai');
  assert.equal(upd.status, 'selesai');
  assert.equal(sekolah.prokerList(G_PRK).total, 2);
  assert.equal(sekolah.prokerList(G_PRK, 'selesai').total, 1);
  assert.equal(sekolah.prokerList(G_PRK, 'rencana').total, 0);
  assert.throws(() => sekolah.prokerUpdate(G_PRK, 'pr-tidakada', 'jalan'), /tidak ditemukan/);
  assert.throws(() => sekolah.prokerUpdate(G_PRK, p1.id, 'beres'), /Status proker/);

  const h = sekolah.prokerHapus(G_PRK, p1.id);
  assert.equal(h.nama, 'Malam Kesenian');
  assert.equal(sekolah.prokerList(G_PRK).total, 1);
  assert.throws(() => sekolah.prokerHapus(G_PRK, p1.id), /tidak ditemukan/);
});

// ── #539 Inventaris perpustakaan ─────────────────────────────────────

test('perpus: buku add nambah stok judul sama, list filter, hapus', () => {
  assert.throws(() => sekolah.bukuAdd(G_PRP, { judul: 'X', jumlah: 0 }), /1-10000/);
  assert.throws(() => sekolah.bukuAdd(G_PRP, { judul: '', jumlah: 1 }), /Judul buku/);

  const b1 = sekolah.bukuAdd(G_PRP, { judul: 'Laskar Pelangi', penulis: 'Andrea Hirata', jumlah: 3 });
  assert.equal(b1.jumlah, 3);
  const b2 = sekolah.bukuAdd(G_PRP, { judul: 'laskar pelangi', jumlah: 2 });
  assert.equal(b2.jumlah, 5);
  sekolah.bukuAdd(G_PRP, { judul: 'Sitti Nurbaya', penulis: 'Marah Rusli', jumlah: 1 });

  const semua = sekolah.bukuList(G_PRP);
  assert.equal(semua.total, 2);
  assert.match(semua.teks, /Laskar Pelangi/);
  const filter = sekolah.bukuList(G_PRP, 'hirata');
  assert.equal(filter.total, 1);
  assert.equal(filter.buku[0].judul, 'Laskar Pelangi');
  assert.equal(sekolah.bukuList(G_PRP, 'zzz').total, 0);
  assert.throws(() => sekolah.bukuList('120363010sek-prpkosong@g.us'), /Belum ada buku/);
});

// ── #540 Peminjaman buku ─────────────────────────────────────────────

test('perpus: pinjam kurangi stok, due date, telat, kembali balikkan stok', () => {
  sekolah.bukuAdd(G_PRP2, { judul: 'Bumi Manusia', jumlah: 1 });
  const p = sekolah.bukuPinjam(G_PRP2, 'Bumi Manusia', 'Budi', 7, { now: T0 });
  assert.match(p.id, /^pj-/);
  assert.equal(p.tanggalPinjam, '2026-01-01');
  assert.equal(p.jatuhTempo, '2026-01-08');
  assert.equal(p.sisaStok, 0);
  assert.match(p.teks, /Jatuh tempo/);

  assert.throws(() => sekolah.bukuPinjam(G_PRP2, 'Bumi Manusia', 'Ani', 7, { now: T0 }), /habis dipinjam/);
  assert.throws(() => sekolah.bukuPinjam(G_PRP2, 'Bumi Manusia', 'Budi', 7, { now: T0 }), /masih meminjam/);
  assert.throws(() => sekolah.bukuPinjam(G_PRP2, 'Buku Lain', 'Ani', 7, { now: T0 }), /belum terdaftar/);

  const telat = sekolah.bukuTelat(G_PRP2, T0 + 9 * DAY);
  assert.equal(telat.jumlah, 1);
  assert.equal(telat.daftar[0].telatHari, 2);
  assert.match(telat.teks, /telat 2 hari/);

  const k = sekolah.bukuKembali(G_PRP2, 'Bumi Manusia', 'budi', { now: T0 + 9 * DAY });
  assert.equal(k.tanggalKembali, '2026-01-10');
  assert.equal(k.telatHari, 2);
  assert.equal(k.telat, true);
  assert.equal(k.sisaStok, 1);
  assert.match(k.teks, /Terlambat 2 hari/);
  assert.equal(sekolah.bukuTelat(G_PRP2, T0 + 9 * DAY).jumlah, 0);

  assert.throws(() => sekolah.bukuKembali(G_PRP2, 'Bumi Manusia', 'Budi', { now: T0 }), /Tidak ditemukan/);

  sekolah.bukuPinjam(G_PRP2, 'Bumi Manusia', 'Ani', 7, { now: T0 });
  const k2 = sekolah.bukuKembali(G_PRP2, 'Bumi Manusia', 'Ani', { now: T0 + 5 * DAY });
  assert.equal(k2.telat, false);
  assert.equal(k2.telatHari, 0);
});

test('perpus: hapus judul terhalang pinjaman aktif', () => {
  sekolah.bukuAdd(G_PRP3, { judul: 'Saman', jumlah: 2 });
  sekolah.bukuPinjam(G_PRP3, 'Saman', 'Budi', 7, { now: T0 });
  assert.throws(() => sekolah.bukuHapus(G_PRP3, 'Saman'), /pinjaman aktif/);

  sekolah.bukuKembali(G_PRP3, 'Saman', 'Budi', { now: T0 });
  const h = sekolah.bukuHapus(G_PRP3, 'Saman');
  assert.equal(h.judul, 'Saman');
  assert.equal(h.dihapus, 2);
  assert.throws(() => sekolah.bukuHapus(G_PRP3, 'Saman'), /belum terdaftar/);
});

// ── #541 Proposal ────────────────────────────────────────────────────

test('proposal: kerangka lengkap dengan anggaran terformat', () => {
  const p = sekolah.proposalSekolahBuat({ namaKegiatan: 'Pentas Seni', bidang: 'Seni', anggaran: 2_500_000, tanggal: 'April 2026' });
  for (const bagian of ['LATAR BELAKANG', 'TUJUAN KEGIATAN', 'SASARAN', 'SUSUNAN ACARA', 'RENCANA ANGGARAN BIAYA', 'PENUTUP']) {
    assert.match(p.teks, new RegExp(bagian));
  }
  assert.match(p.teks, /Pentas Seni/);
  assert.match(p.teks, /Rp 2\.500\.000/);
  assert.equal(p.anggaran, 'Rp 2.500.000');
  assert.equal(p.bidang, 'Seni');

  const kosong = sekolah.proposalSekolahBuat({ namaKegiatan: 'Class Meeting' });
  assert.equal(kosong.bidang, 'Umum');
  assert.equal(kosong.anggaran, 'Rp …………');
  assert.throws(() => sekolah.proposalSekolahBuat({ namaKegiatan: '' }), /Nama kegiatan/);
  assert.throws(() => sekolah.proposalSekolahBuat({ namaKegiatan: 'X', anggaran: -5 }), /Anggaran harus angka/);
});

// ── #542 IPK ─────────────────────────────────────────────────────────

test('ipk: kalkulator berbobot SKS dari huruf & angka', () => {
  assert.throws(() => sekolah.ipkKalk({ nilai: [] }), /Daftar nilai/);
  assert.throws(() => sekolah.ipkKalk({ nilai: [{ sks: 3, angka: 'Z' }] }), /tidak dikenal/);
  assert.throws(() => sekolah.ipkKalk({ nilai: [{ sks: 0, angka: 'A' }] }), /SKS/);
  assert.throws(() => sekolah.ipkKalk({ nilai: [{ sks: 3, angka: 5 }] }), /0-4/);

  // (3×4 + 3×2 + 2×3) / 8 SKS = 24/8 = 3,00
  const r = sekolah.ipkKalk({ nilai: [{ sks: 3, angka: 'A' }, { sks: 3, angka: 2 }, { sks: 2, angka: 'B' }] });
  assert.equal(r.ipk, 3);
  assert.equal(r.totalSks, 8);
  assert.equal(r.totalPoin, 24);
  assert.equal(r.predikat, 'Memuaskan');
  assert.match(r.teks, /IPK : 3,00/);

  const ab = sekolah.ipkKalk({ nilai: [{ sks: 4, angka: 'AB' }, { sks: 4, angka: 'BC' }] });
  assert.equal(ab.ipk, 3);
  assert.equal(ab.rincian[0].angka, 'AB');
});

test('ipk: simulasi target studi (mungkin & mustahil)', () => {
  const s = sekolah.ipkSimulasi({ ipkSekarang: 3, sksLulus: 100, sksTarget: 200, ipkTarget: 3.5 });
  assert.equal(s.ipkButuh, 3.75);
  assert.equal(s.mungkin, true);
  assert.match(s.teks, /3,75/);

  // (3.5×120 − 3×100) / 20 = 6 → di atas 4,0.
  const im = sekolah.ipkSimulasi({ ipkSekarang: 3, sksLulus: 100, sksTarget: 20, ipkTarget: 3.5 });
  assert.equal(im.ipkButuh, 6);
  assert.equal(im.mungkin, false);
  assert.match(im.teks, /tidak mungkin/);

  assert.throws(() => sekolah.ipkSimulasi({ ipkSekarang: 3.5, sksLulus: 100, sksTarget: 20, ipkTarget: 3 }), /lebih besar/);
  assert.throws(() => sekolah.ipkSimulasi({ ipkSekarang: 9, sksLulus: 100, sksTarget: 20, ipkTarget: 3.5 }), /0-4/);
});

// ── #543 Kuliah & ujian ──────────────────────────────────────────────

test('kuliah: add dengan deteksi bentrok jam, list, hapus', () => {
  const k1 = sekolah.kuliahAdd(U_KUL, { hari: 'Senin', jamMulai: '08:00', jamSelesai: '10:00', mataKuliah: 'Basis Data', ruang: 'R-101' });
  assert.match(k1.id, /^kl-/);
  assert.throws(() => sekolah.kuliahAdd(U_KUL, { hari: 'senin', jamMulai: '09:00', jamSelesai: '11:00', mataKuliah: 'Jaringan Komputer' }), /Bentrok: senin 08:00-10:00/);
  const k2 = sekolah.kuliahAdd(U_KUL, { hari: 'senin', jamMulai: '10:00', jamSelesai: '12:00', mataKuliah: 'Jaringan Komputer' });
  assert.notEqual(k2.id, k1.id);
  assert.throws(() => sekolah.kuliahAdd(U_KUL, { hari: 'rabu', jamMulai: '10:00', jamSelesai: '08:00', mataKuliah: 'X' }), /lebih awal/);

  assert.equal(sekolah.kuliahList(U_KUL, 'senin').total, 2);
  assert.equal(sekolah.kuliahList(U_KUL).total, 2);
  assert.throws(() => sekolah.kuliahList(U_KUL, 'mingguX'), /Hari/);

  sekolah.kuliahHapus(U_KUL, k1.id);
  assert.equal(sekolah.kuliahList(U_KUL).total, 1);
  assert.throws(() => sekolah.kuliahHapus(U_KUL, k1.id), /tidak ditemukan/);
});

test('ujian: add UTS/UAS, bentrok tanggal+jam, list, hapus', () => {
  const u1 = sekolah.ujianAdd(U_KUL, { mataKuliah: 'Basis Data', tanggal: '2026-04-10', jam: '08:00', jenis: 'uts' });
  assert.equal(u1.jenis, 'UTS');
  assert.throws(() => sekolah.ujianAdd(U_KUL, { mataKuliah: 'Jarkom', tanggal: '2026-04-10', jam: '08:00', jenis: 'UAS' }), /Bentrok: sudah ada ujian/);
  const u2 = sekolah.ujianAdd(U_KUL, { mataKuliah: 'Jaringan Komputer', tanggal: '2026-04-10', jam: '10:00', jenis: 'UAS' });
  assert.throws(() => sekolah.ujianAdd(U_KUL, { mataKuliah: 'X', tanggal: '2026-04-10', jam: '09:00', jenis: 'KUIS' }), /UTS atau UAS/);
  assert.throws(() => sekolah.ujianAdd(U_KUL, { mataKuliah: 'X', tanggal: '31-02-2026', jam: '09:00', jenis: 'UTS' }), /YYYY-MM-DD/);

  const list = sekolah.ujianList(U_KUL);
  assert.equal(list.total, 2);
  assert.equal(list.items[0].jam, '08:00');
  assert.match(list.teks, /\(UTS\)/);

  sekolah.ujianHapus(U_KUL, u1.id);
  assert.equal(sekolah.ujianList(U_KUL).total, 1);
  assert.throws(() => sekolah.ujianHapus(U_KUL, u1.id), /tidak ditemukan/);
});

// ── #544 Surat keterangan aktif ──────────────────────────────────────

test('surat aktif: template sekolah & kampus', () => {
  const s1 = sekolah.suratAktifBuat({ jenis: 'sekolah', nama: 'Budi Santoso', kelas: 'XII IPA 1', keperluan: 'pengajuan beasiswa' });
  assert.match(s1.teks, /Surat Keterangan Siswa Aktif/);
  assert.match(s1.teks, /Nomor    :/);
  assert.match(s1.teks, /Budi Santoso/);
  assert.match(s1.teks, /XII IPA 1/);
  assert.match(s1.teks, /pengajuan beasiswa/);
  assert.match(s1.teks, /Kepala Sekolah,/);

  const s2 = sekolah.suratAktifBuat({ jenis: 'kampus', nama: 'Ani Rahayu', nim: '20123456', prodi: 'Ilmu Komputer', keperluan: 'syarat magang' });
  assert.match(s2.teks, /Surat Keterangan Mahasiswa Aktif/);
  assert.match(s2.teks, /20123456/);
  assert.match(s2.teks, /Ilmu Komputer/);
  assert.match(s2.teks, /Ketua Program Studi/);

  assert.throws(() => sekolah.suratAktifBuat({ jenis: 'kantor', nama: 'X', keperluan: 'y' }), /"sekolah" atau "kampus"/);
  assert.throws(() => sekolah.suratAktifBuat({ jenis: 'sekolah', nama: 'X', keperluan: '' }), /Keperluan/);
});

// ── #545 Kuis sastra ─────────────────────────────────────────────────

test('sastra: bank minimal 20 soal valid', () => {
  assert.ok(sekolah.SASTRA_SOAL.length >= 20);
  const unik = new Set(sekolah.SASTRA_SOAL.map((s) => s.tanya));
  assert.equal(unik.size, sekolah.SASTRA_SOAL.length);
  for (const s of sekolah.SASTRA_SOAL) {
    assert.equal(s.opsi.length, 3);
    assert.ok(s.kunci >= 0 && s.kunci <= 2);
    assert.ok(s.bahas.length > 5);
  }
  // Jawaban kunci terverifikasi manual: karya → pengarang.
  const layar = sekolah.SASTRA_SOAL.find((s) => s.tanya.includes('Layar Terkembang'));
  assert.equal(layar.opsi[layar.kunci], 'Sutan Takdir Alisjahbana');
  const bumi = sekolah.SASTRA_SOAL.find((s) => s.tanya.includes('Bumi Manusia'));
  assert.equal(bumi.opsi[bumi.kunci], 'Pramoedya Ananta Toer');
});

test('sastra: mulai → jawab kunci dari bank → selesai → batal', () => {
  const t1 = sekolah.sastraMulai(CH_SASTRA);
  assert.equal(t1.total, 5);
  assert.equal(t1.opsi.length, 3);
  assert.throws(() => sekolah.sastraMulai(CH_SASTRA), /Masih ada kuis sastra berjalan/);

  const fmt = sekolah.formatSastraSoal(t1);
  assert.match(fmt, /Kuis Sastra Indonesia/);
  assert.match(fmt, /^C\. /m);
  assert.match(fmt, /batal/);

  // Kunci diambil dari state: soal aktif dicocokkan dengan bank.
  const soal1 = sekolah.SASTRA_SOAL.find((s) => s.tanya === t1.tanya);
  const h1 = sekolah.sastraJawab(CH_SASTRA, 'ABC'[soal1.kunci]);
  assert.equal(h1.benar, true);
  assert.equal(h1.skor.benar, 1);
  assert.equal(h1.pembahasan, soal1.bahas);

  const salah = sekolah.sastraJawab(CH_SASTRA, 'D');
  assert.ok(salah && salah.error);

  let res = h1;
  while (res && !res.selesai && res.berikutnya) {
    const s = sekolah.SASTRA_SOAL.find((q) => q.tanya === res.berikutnya.tanya);
    res = sekolah.sastraJawab(CH_SASTRA, 'ABC'[s.kunci]);
  }
  assert.equal(res.selesai, true);
  assert.match(res.pesan, /Skor: 5\/5/);
  assert.equal(sekolah.sastraJawab(CH_SASTRA, 'A'), null);
  assert.equal(sekolah.sastraBatal(CH_SASTRA), false);

  // Ronde baru, jawab satu soal lalu batalkan.
  sekolah.sastraMulai(CH_SASTRA);
  const h2 = sekolah.sastraJawab(CH_SASTRA, 'A');
  assert.equal(h2.nomor, 1);
  assert.equal(sekolah.sastraBatal(CH_SASTRA), true);
  assert.equal(sekolah.sastraJawab(CH_SASTRA, 'A'), null);
});

test('sastra: sesi kedaluwarsa sesuai TTL 10 menit', () => {
  sekolah.sastraMulai(CH_SASTRA2, { now: Date.now() - sekolah.SASTRA_TTL - 1 });
  assert.equal(sekolah.sastraJawab(CH_SASTRA2, 'A'), null);
  // Sesi kedaluwarsa otomatis terbuang — mulai lagi langsung berhasil.
  const t = sekolah.sastraMulai(CH_SASTRA2);
  assert.equal(t.nomor, 1);
  assert.equal(sekolah.sastraBatal(CH_SASTRA2), true);
});
