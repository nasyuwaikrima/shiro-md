// Test fitur keluarga & kesehatan (keluarga.js): panduan lansia, pengingat
// obat lansia, infeksi lansia, stimulasi AUD, imunisasi dewasa, gizi hamil,
// kontrol kehamilan (ANC), persalinan, log pertumbuhan, pubertas, screen
// time, P3K tersedak, checklist sekolah, nifas, jadwal terapi, dan pencatat
// alergi & riwayat keluarga. Fitur persisten dijalankan via importWithTestData.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { importWithTestData } from '../helper.js';

const { keluarga } = await importWithTestData(['src/lib/keluarga.js']);

// Waktu WIB tetap: Senin, 5 Januari 2026, 10.00 WIB.
const TS_SENIN = Date.UTC(2026, 0, 5, 3);
const TS_HAMIL = Date.UTC(2024, 1, 15); // 15 Februari 2024 (untuk HPHT 2024-01-01)

// ── #561 panduan lansia ────────────────────────────────────────────────────

test('lansiaPanduan: bank >=8 topik, topik & alias dikenal, output formatLansia dengan tanda bahaya', () => {
  assert.ok(keluarga.lansiaTopik().length >= 8);
  const m = keluarga.lansiaPanduan('mobilitas');
  assert.equal(m.topik, 'mobilitas');
  assert.ok(m.poin.length >= 4);
  assert.match(m.teks, /Mobilitas & pencegahan jatuh/);
  assert.match(m.teks, /Tanda bahaya/);
  assert.match(m.teks, /dokter, puskesmas, atau bidan/);

  const jatuh = keluarga.lansiaPanduan('jatuh'); // alias → mobilitas
  assert.equal(jatuh.topik, 'mobilitas');

  const dem = keluarga.lansiaPanduan('demensia');
  assert.match(dem.teks, /demensia|Demensia/i);

  assert.throws(() => keluarga.lansiaPanduan('wakanda'), /Pilihan:.*mobilitas/);
  assert.throws(() => keluarga.lansiaPanduan(), /tidak dikenal/);
});

// ── #563 infeksi lansia ────────────────────────────────────────────────────

test('infeksiLansiaPanduan: hand hygiene, vaksinasi flu & pneumokokus, perawatan luka, gigi, kemih + tanda infeksi', () => {
  const p = keluarga.infeksiLansiaPanduan();
  const judul = p.bagian.map((b) => b.judul).join(' | ');
  assert.match(judul, /Cuci tangan/);
  assert.match(judul, /Vaksinasi/);
  assert.match(judul, /Perawatan luka/);
  assert.match(judul, /Gigi & mulut/);
  assert.match(judul, /Kandung kemih/);
  assert.ok(p.bagian.every((b) => b.poin.length >= 3));
  const vaksin = p.bagian.find((b) => b.judul === 'Vaksinasi lansia');
  assert.match(vaksin.poin.join(' '), /influenza.*tahunan|influenza tahunan/i);
  assert.match(vaksin.poin.join(' '), /pneumokokus/i);
  assert.ok(p.tandaInfeksi.length >= 4);
  assert.match(p.teks, /119|puskesmas|dokter/i);
});

// ── #564 stimulasi AUD ─────────────────────────────────────────────────────

test('stimulasiAud: 5 kelompok usia, 4 aspek x 3 aktivitas, disclaimer deteksi dini puskesmas', () => {
  for (const usia of ['0-1', '1-2', '2-3', '3-4', '4-5']) {
    const s = keluarga.stimulasiAud(usia);
    assert.equal(s.usia, usia);
    assert.deepEqual(Object.keys(s.aspek).sort(), ['bicaraBahasa', 'motorikHalus', 'motorikKasar', 'sosialEmosi']);
    assert.ok(Object.values(s.aspek).every((p) => p.length >= 3));
    assert.match(s.teks, /Puskesmas.*deteksi.*dini|deteksi & intervensi dini/i);
    assert.match(s.teks, /dokter, puskesmas, atau bidan/);
  }
  const th = keluarga.stimulasiAud('3 tahun'); // varian penulisan
  assert.equal(th.usia, '3-4');
  assert.throws(() => keluarga.stimulasiAud('9-10'), /Pilihan: 0-1, 1-2, 2-3, 3-4, 4-5/);
});

// ── #565 imunisasi dewasa ──────────────────────────────────────────────────

test('imunisasiDewasa: tabel vaksin wajib ada + disclaimer cek puskesmas/RS', () => {
  const r = keluarga.imunisasiDewasa();
  const gab = r.vaksin.map((v) => v.nama).join(' | ');
  assert.match(gab, /Tetanus Difteri/);
  assert.match(gab, /Hepatitis B/);
  assert.match(gab, /Influenza/);
  assert.match(gab, /HPV/);
  assert.match(gab, /MMR/);
  assert.match(gab, /Pneumokokus/);
  assert.match(r.teks, /setiap tahun|Setiap tahun/);
  assert.match(r.teks, /60\+/);
  assert.match(r.teks, /puskesmas\/RS/);
});

// ── #566 gizi ibu hamil ────────────────────────────────────────────────────

test('giziHamil: trimester default 1, trimester 2-3, zat penting & makanan dihindari + disclaimer bidan', () => {
  const g1 = keluarga.giziHamil();
  assert.equal(g1.trimester, 1);
  assert.match(g1.teks, /Asam folat|asam folat/);
  assert.match(g1.teks, /bidan\/dokter/);

  const g2 = keluarga.giziHamil(2);
  assert.match(g2.kalori, /340 kkal/);
  assert.match(g2.teks, /zat besi/i);
  assert.match(g2.teks, /kembung|sarden/);

  const g3 = keluarga.giziHamil('3');
  assert.match(g3.kalori, /450 kkal/);
  assert.match(g3.hindari, /asin|preeklampsia/);
  assert.equal(g3.zatPenting.length, 4);

  assert.throws(() => keluarga.giziHamil(4), /Trimester harus angka 1-3/);
});

// ── #568 persiapan persalinan ──────────────────────────────────────────────

test('persalinanSiap: tas bersalin, tanda persalinan, faskes + kendaraan siaga + disclaimer rencana', () => {
  const r = keluarga.persalinanSiap();
  assert.equal(r.tas.length >= 5 && r.tanda.length >= 3 && r.siaga.length >= 4, true);
  assert.match(r.teks, /buku KIA/i);
  assert.match(r.teks, /ketuban pecah/i);
  assert.match(r.teks, /kendaraan siaga/i);
  assert.match(r.teks, /dibicarakan dengan bidan\/dokter/);
  assert.throws(() => keluarga.persalinanSiap(7), /Trimester harus angka 1-3/);
});

// ── #570 pubertas ──────────────────────────────────────────────────────────

test('pubertasPanduan: putra & putri, kebersihan menstruasi sopan, tidur & layar, disclaimer orang tua', () => {
  const p = keluarga.pubertasPanduan('putri');
  assert.match(p.teks, /Menstruasi pertama/);
  assert.match(p.teks, /ganti pembalut tiap 4-6 jam/);
  assert.match(p.teks, /Tidur 8-10 jam/);
  assert.match(p.teks, /bicara ke orang tua/i);

  const l = keluarga.pubertasPanduan('putra');
  assert.match(l.teks, /Mimpi basah/);
  assert.match(l.teks, /deodoran/);

  assert.equal(keluarga.pubertasPanduan('cowok').jenis, 'putra'); // alias
  assert.throws(() => keluarga.pubertasPanduan('robot'), /Pilihan: putra, putri/);
});

// ── #572 P3K tersedak ──────────────────────────────────────────────────────

test('tersedakP3k: balita tepukan+tekanan dada, anak Heimlich, tanda bahaya 119, disclaimer edukasi', () => {
  const b = keluarga.tersedakP3k('balita');
  assert.match(b.teks, /5 tepukan.*5 tekanan dada|5 tepukan kuat/);
  assert.match(b.teks, /tengkurap/);
  assert.match(b.teks, /119/);
  assert.match(b.teks, /IGD bila tidak membaik/);
  assert.match(b.teks, /pelatihan P3K resmi/);

  const a = keluarga.tersedakP3k('anak');
  assert.match(a.teks, /Heimlich/);
  assert.match(a.teks, /di atas pusar/);
  assert.ok(a.tandaBahaya.length >= 3);

  assert.equal(keluarga.tersedakP3k('bayi').usia, 'balita'); // alias
  assert.throws(() => keluarga.tersedakP3k('dewasa'), /Pilihan: balita, anak/);
});

// ── #573 checklist sekolah ─────────────────────────────────────────────────

test('sekolahSiapChecklist: 4 jenjang, estimasi rupiah, kelas opsional, dokumen + error', () => {
  for (const j of ['tk', 'sd', 'smp', 'sma']) {
    const c = keluarga.sekolahSiapChecklist({ jenjang: j });
    assert.match(c.estimasi, /^Rp /);
    assert.ok(c.alatTulis.length >= 3 && c.dokumen.length >= 3);
    assert.match(c.teks, /Estimasi biaya awal/);
  }
  const sd = keluarga.sekolahSiapChecklist({ jenjang: 'SD', kelas: '3' });
  assert.equal(sd.label, 'SD');
  assert.match(sd.teks, /SD 3/);
  assert.match(sd.teks, /akta kelahiran/i);
  assert.throws(() => keluarga.sekolahSiapChecklist({ jenjang: 'kuliah' }), /Pilihan: tk, sd, smp, sma/);
});

// ── #574 nifas ─────────────────────────────────────────────────────────────

test('nifasPanduan: minggu 1-6, tanda bahaya demam & pendaran, disclaimer bidan/dokter', () => {
  const m1 = keluarga.nifasPanduan();
  assert.equal(m1.minggu, 1);
  assert.match(m1.teks, /Jahitan/);
  assert.match(m1.teks, /Demam/);
  assert.match(m1.teks, /pendaran berat/i);
  assert.match(m1.teks, /bidan|puskesmas/);

  const m6 = keluarga.nifasPanduan(6);
  assert.match(m6.teks, /42 hari/);
  assert.match(m6.teks, /KB/);

  const m3 = keluarga.nifasPanduan('3');
  assert.match(m3.teks, /Kegel/);
  assert.throws(() => keluarga.nifasPanduan(7), /Minggu nifas harus angka 1-6/);
});

// ── #562 pengingat obat lansia (persisten: obat.json) ──────────────────────

test('obat lansia: tambah, daftar per sesi, tandai minum, hapus + error Indonesia', () => {
  const U = '628111obat@s.whatsapp.net';
  assert.throws(() => keluarga.obatTambah(U, { nama: 'Amlodipin' }), /Jadwal obat wajib diisi/);
  assert.throws(() => keluarga.obatTambah(U, { nama: 'Amlodipin', jadwal: 'subuh' }), /subuh tidak dikenal/);

  const o1 = keluarga.obatTambah(U, { nama: 'Amlodipin', dosis: '5 mg', jadwal: 'Pagi, Sore' });
  assert.deepEqual(o1.jadwal, ['pagi', 'sore']);
  keluarga.obatTambah(U, { nama: 'Metformin', dosis: '500 mg', jadwal: 'pagi,siang' });

  assert.throws(() => keluarga.obatTambah(U, { nama: 'amlodipin', jadwal: 'pagi' }), /sudah terdaftar/);

  const list = keluarga.obatList(U, TS_SENIN);
  assert.equal(list.tanggal, '2026-01-05');
  assert.equal(list.sesi.pagi.length, 2);
  assert.equal(list.sesi.malam.length, 0);
  assert.match(list.teks, /Amlodipin — 5 mg/);
  assert.match(list.teks, /⬜ Amlodipin/);

  const minum = keluarga.obatMinum(U, 'Amlodipin', 'pagi', TS_SENIN);
  assert.match(minum.teks, /tercatat diminum/);
  assert.throws(() => keluarga.obatMinum(U, 'Amlodipin', 'pagi', TS_SENIN), /sudah ditandai diminum hari ini/);
  assert.throws(() => keluarga.obatMinum(U, 'Amlodipin', 'malam', TS_SENIN), /tidak dijadwalkan sesi malam/);
  assert.throws(() => keluarga.obatMinum(U, 'Paracetamol', 'pagi'), /tidak ditemukan/);

  const list2 = keluarga.obatList(U, TS_SENIN);
  const amlodipinPagi = list2.sesi.pagi.find((o) => o.nama === 'Amlodipin');
  assert.ok(amlodipinPagi.diminum.includes('pagi'));
  assert.match(list2.teks, /✅ Amlodipin/);

  const hapus = keluarga.obatHapus(U, 'Metformin');
  assert.equal(hapus.sisa, 1);
  assert.throws(() => keluarga.obatHapus(U, 'Metformin'), /tidak ditemukan/);
});

test('obat lansia: batas 30 obat per pengguna & file obat.json tersimpan', () => {
  const U = '628111obatmax@s.whatsapp.net';
  for (let i = 1; i <= keluarga.OBAT_MAX; i++) {
    keluarga.obatTambah(U, { nama: `Obat ${i}`, jadwal: 'pagi' });
  }
  assert.throws(() => keluarga.obatTambah(U, { nama: 'Obat 31', jadwal: 'pagi' }), /penuh \(maks 30\)/);
  const isi = JSON.parse(readFileSync(keluarga.OBAT_DB, 'utf8'));
  assert.equal(isi[U].length, keluarga.OBAT_MAX);
});

// ── #567 kontrol kehamilan (persisten: hamil.json) + HPL Naegele ───────────

test('hamil: HPL Naegele exact (HPHT 2024-01-01 → 2024-10-08), usia kehamilan, jadwal K1-K6, kontrol, hapus', () => {
  const U = '628222hamil@s.whatsapp.net';
  assert.throws(() => keluarga.hamilJadwal(U), /Belum ada data kehamilan/);

  const mulai = keluarga.hamilMulai(U, '2024-01-01', TS_HAMIL);
  assert.equal(mulai.hpht, '2024-01-01');
  assert.equal(mulai.hpl, '2024-10-08');
  assert.equal(mulai.usiaKehamilan.minggu, 6);
  assert.equal(mulai.usiaKehamilan.hari, 3);
  assert.match(mulai.teks, /8 Oktober 2024/);

  assert.throws(() => keluarga.hamilMulai(U, '2024-02-30'), /bukan tanggal nyata/);
  assert.throws(() => keluarga.hamilMulai(U, '2030-01-01'), /tidak boleh di masa depan/);
  assert.throws(() => keluarga.hamilMulai(U, '2023-01-01'), /melewati HPL/);

  const jadwal = keluarga.hamilJadwal(U, TS_HAMIL);
  assert.equal(jadwal.jadwal.length, 6);
  assert.deepEqual(jadwal.jadwal.map((j) => j.kode), ['K1', 'K2', 'K3', 'K4', 'K5', 'K6']);
  assert.match(jadwal.jadwal[0].status, /belum waktunya/);
  assert.match(jadwal.teks, /6 minggu 3 hari/);

  const k = keluarga.hamilKontrol(U); // otomatis kontrol terdekat → K1
  assert.equal(k.kode, 'K1');
  const k2 = keluarga.hamilKontrol(U, 'k2');
  assert.equal(k2.kode, 'K2');
  assert.throws(() => keluarga.hamilKontrol(U, 'K9'), /Pilihan: K1, K2, K3, K4, K5, K6/);

  const jadwal2 = keluarga.hamilJadwal(U, TS_HAMIL);
  assert.match(jadwal2.jadwal[0].status, /terlaksana/);

  const hapus = keluarga.hamilHapus(U);
  assert.equal(hapus.dihapus.hpl, '2024-10-08');
  assert.throws(() => keluarga.hamilHapus(U), /Tidak ada data kehamilan/);
});

test('hamil: jadwal status terlewat & saatnya sekarang sesuai usia kehamilan', () => {
  const U = '628222hamil2@s.whatsapp.net';
  // HPHT 2025-09-01, now 2026-01-05 → 126 hari = 18 minggu.
  keluarga.hamilMulai(U, '2025-09-01', TS_SENIN);
  const jadwal = keluarga.hamilJadwal(U, TS_SENIN);
  assert.equal(jadwal.usiaKehamilan.minggu, 18);
  assert.equal(jadwal.usiaKehamilan.hari, 0);
  assert.match(jadwal.jadwal[0].status, /terlewat/);
  assert.match(jadwal.jadwal[1].status, /saatnya sekarang/);
  assert.match(jadwal.jadwal[2].status, /belum waktunya/);
});

// ── #569 log pertumbuhan (persisten: tumbuh.json) ──────────────────────────

test('tumbuh: log 2 entri, status selisih + banding WHO, hapus entri & anak + error', () => {
  const U = '628333tumbuh@s.whatsapp.net';
  assert.throws(() => keluarga.tumbuhLog(U, { namaAnak: 'Budi', usiaBulan: 12, tinggiCm: 75, beratKg: 900 }), /Berat \(kg\) harus angka 1-40/);

  const e1 = keluarga.tumbuhLog(U, { namaAnak: 'Budi', usiaBulan: 6, tinggiCm: 68, beratKg: 7.8 }, { now: TS_SENIN });
  assert.equal(e1.id, 1);
  assert.equal(e1.tanggal, '2026-01-05');
  const e2 = keluarga.tumbuhLog(U, { namaAnak: 'Budi', usiaBulan: 12, tinggiCm: 75, beratKg: 9.4 }, { now: TS_SENIN + 86_400_000 });
  assert.equal(e2.id, 2);
  keluarga.tumbuhLog(U, { namaAnak: 'Ani', usiaBulan: 3, tinggiCm: 60, beratKg: 5.5 }, { now: TS_SENIN });

  const s = keluarga.tumbuhStatus(U, 'Budi');
  assert.equal(s.terakhir.usiaBulan, 12);
  assert.equal(s.selisih.beratKg, 1.6);
  assert.equal(s.selisih.tinggiCm, 7);
  assert.match(s.banding.berat, /di sekitar median WHO \(9,3\)/);
  assert.match(s.banding.tinggi, /di sekitar median WHO/);
  assert.match(s.teks, /posyandu/);
  assert.match(s.teks, /Perbandingan kasar tabel WHO/);

  assert.throws(() => keluarga.tumbuhStatus(U, 'Cika'), /belum ada/);
  assert.throws(() => keluarga.tumbuhLog(U, { namaAnak: 'Budi', usiaBulan: 99, tinggiCm: 75, beratKg: 9 }), /Usia \(bulan\) harus angka 0-60/);

  const hapusEntri = keluarga.tumbuhHapus(U, 'Budi', 2);
  assert.equal(hapusEntri.sisa, 1);
  assert.throws(() => keluarga.tumbuhHapus(U, 'Budi', 5), /tidak ditemukan/);
  const hapusAnak = keluarga.tumbuhHapus(U, 'Budi');
  assert.equal(hapusAnak.dihapus.nama, 'Budi');
  assert.equal(keluarga.tumbuhStatus(U, 'Ani').nama, 'Ani'); // anak lain tetap ada
});

// ── #571 screen time (persisten: screen.json) ──────────────────────────────

test('screen time: set, log harian, status sisa + rekomendasi WHO per usia, hapus + error', () => {
  const U = '628444screen@s.whatsapp.net';
  assert.throws(() => keluarga.screenLog(U, 30), /belum diatur/);

  keluarga.screenSet(U, { usiaAnak: 3, batasMenit: 60 });
  const log1 = keluarga.screenLog(U, 25, TS_SENIN);
  assert.deepEqual({ tambah: log1.tambah, total: log1.total, sisa: log1.sisa }, { tambah: 25, total: 25, sisa: 35 });
  const log2 = keluarga.screenLog(U, 40, TS_SENIN);
  assert.equal(log2.total, 65);
  assert.equal(log2.sisa, 0);
  assert.match(log2.teks, /habis/);

  const status = keluarga.screenStatus(U, TS_SENIN);
  assert.deepEqual({ batas: status.batas, total: status.total, sisa: status.sisa }, { batas: 60, total: 65, sisa: 0 });
  assert.match(status.rekomendasi, /2-4 tahun maksimal 1 jam \(60 menit\)/);
  assert.match(status.teks, /Screen Time Anak/);

  const balita = '628444screenbayi@s.whatsapp.net';
  keluarga.screenSet(balita, { usiaAnak: 1, batasMenit: 0 });
  assert.match(keluarga.screenStatus(balita, TS_SENIN).rekomendasi, /<2 tahun tidak dianjurkan/);
  const remaja = '628444screenremaja@s.whatsapp.net';
  keluarga.screenSet(remaja, { usiaAnak: 7, batasMenit: 120 });
  assert.match(keluarga.screenStatus(remaja, TS_SENIN).rekomendasi, /usia 5\+|5\+/i);

  assert.throws(() => keluarga.screenSet(U, { usiaAnak: 3, batasMenit: 5000 }), /Batas layar \(menit\) harus angka 0-1\.440/);
  const hapus = keluarga.screenHapus(U);
  assert.equal(hapus.dihapus.batasMenit, 60);
  assert.throws(() => keluarga.screenHapus(U), /Tidak ada pengaturan layar/);
  assert.throws(() => keluarga.screenStatus(U), /belum diatur/);
});

// ── #575 jadwal terapi (persisten: terapi.json) ────────────────────────────

test('terapi: tambah, list urut hari pekan, tandai selesai, hapus + error', () => {
  const U = '628555terapi@s.whatsapp.net';
  assert.throws(() => keluarga.terapiTambah(U, { jenis: 'Fisioterapi', hariPekan: 'senin', jam: '7.00' }), /Jam terapi harus format HH:mm/);
  assert.throws(() => keluarga.terapiTambah(U, { jenis: 'Fisioterapi', hariPekan: 'minggu,xyz', jam: '07:00' }), /xyz tidak dikenal/);

  const t1 = keluarga.terapiTambah(U, { jenis: 'Terapi wicara', hariPekan: 'rabu, senin', jam: '09:00', tempat: 'Klinik Ceria' });
  assert.equal(t1.id, 'trp-1');
  assert.deepEqual(t1.hariPekan, [1, 3]);
  const t2 = keluarga.terapiTambah(U, { jenis: 'Fisioterapi', hariPekan: 'jumat', jam: '08:00' });
  assert.equal(t2.id, 'trp-2');
  assert.throws(() => keluarga.terapiTambah(U, { jenis: 'terapi wicara', hariPekan: 'senin', jam: '09:00', tempat: 'Klinik Ceria' }), /sudah terdaftar/);

  const list = keluarga.terapiList(U, TS_SENIN); // hari ini senin
  assert.equal(list.daftar[0].jenis, 'Terapi wicara'); // senin < jumat
  assert.equal(list.daftar[1].jenis, 'Fisioterapi');
  assert.equal(list.daftar[0].hariNama, 'Senin, Rabu');
  assert.match(list.daftar[0].hariNama, /Senin, Rabu/);
  assert.match(list.teks, /⬜ belum/);

  const selesai = keluarga.terapiSelesai(U, 'TRP-1', TS_SENIN);
  assert.match(selesai.teks, /tercatat selesai/);
  assert.throws(() => keluarga.terapiSelesai(U, 'trp-1', TS_SENIN), /sudah ditandai selesai hari ini/);
  assert.throws(() => keluarga.terapiSelesai(U, 'trp-9'), /tidak ditemukan/);

  const list2 = keluarga.terapiList(U, TS_SENIN);
  assert.match(list2.teks, /✅ selesai/);

  const hapus = keluarga.terapiHapus(U, 'trp-2');
  assert.equal(hapus.dihapus.jenis, 'Fisioterapi');
  assert.equal(hapus.sisa, 1);
  assert.throws(() => keluarga.terapiHapus(U, 'trp-2'), /tidak ditemukan/);
});

// ── #576 alergi & riwayat keluarga (persisten: alergi.json) ────────────────

test('alergi & riwayat: tambah, list (berat dulu), hapus, disclaimer + error', () => {
  const U = '628666alergi@s.whatsapp.net';
  assert.throws(() => keluarga.alergiTambah(U, { namaAnggota: 'Ayah', alergen: 'Kacang', tingkat: 'ekstrem' }), /Pilihan: ringan, sedang, berat/);
  assert.throws(() => keluarga.alergiTambah(U, { namaAnggota: 'Ayah' }), /Alergen wajib diisi/);

  keluarga.alergiTambah(U, { namaAnggota: 'Ayah', alergen: 'Seafood', tingkat: 'ringan', reaksi: 'gatal' });
  keluarga.alergiTambah(U, { namaAnggota: 'Adik', alergen: 'Penisilin', tingkat: 'berat', reaksi: 'bengkak & napas sesak' });
  keluarga.alergiTambah(U, { namaAnggota: 'Ibu', alergen: 'Debu', tingkat: 'sedang' });
  assert.throws(() => keluarga.alergiTambah(U, { namaAnggota: 'ibu', alergen: 'debu' }), /sudah tercatat alergi/);

  const list = keluarga.alergiList(U);
  assert.deepEqual(list.daftar.map((a) => a.namaAnggota), ['Adik', 'Ibu', 'Ayah']);
  assert.match(list.teks, /Adik — Penisilin \(berat\)/);
  assert.match(list.teks, /Beritahu tenaga medis saat berobat/);

  keluarga.riwayatTambah(U, { namaAnggota: 'Ayah', kondisi: 'Hipertensi', tahun: 2019 });
  keluarga.riwayatTambah(U, { namaAnggota: 'Nenek', kondisi: 'Diabetes tipe 2' });
  const rList = keluarga.riwayatList(U);
  assert.equal(rList.daftar[0].kondisi, 'Diabetes tipe 2'); // terbaru dulu
  assert.equal(rList.daftar[1].tahun, 2019);
  assert.match(rList.teks, /sampaikan saat berobat/i);

  assert.throws(() => keluarga.alergiHapus(U, 'alg-9'), /tidak ditemukan/);
  const hAlergi = keluarga.alergiHapus(U, 'ALG-2');
  assert.equal(hAlergi.dihapus.alergen, 'Penisilin');
  assert.equal(hAlergi.sisa, 2);

  assert.throws(() => keluarga.riwayatHapus(U, 'rwt-9'), /tidak ditemukan/);
  const hRiwayat = keluarga.riwayatHapus(U, 'rwt-1');
  assert.equal(hRiwayat.dihapus.kondisi, 'Hipertensi');
  assert.equal(hRiwayat.sisa, 1);
});

// ── Persistensi nyata: file JSON ditulis di DATA_DIR test ──────────────────

test('persistensi: semua file fitur tersimpan (obat, hamil, tumbuh, screen, terapi, alergi)', () => {
  for (const file of [keluarga.OBAT_DB, keluarga.HAMIL_DB, keluarga.TUMBUH_DB, keluarga.SCREEN_DB, keluarga.TERAPI_DB, keluarga.ALERGI_DB]) {
    const isi = JSON.parse(readFileSync(file, 'utf8'));
    assert.equal(typeof isi, 'object');
    assert.ok(Object.keys(isi).length >= 1, `${file} harus berisi data`);
  }
});
