// Test fitur perjalanan & gaya hidup hijau (trip2): kalkulator galon/LPG,
// jurnal perjalanan persisten, waktu tempuh, panduan visa & bandara,
// berkendara hujan, evakuasi bencana, hemat listrik, kompos & daur ulang,
// tantangan aksi hijau persisten, dan checklist perjalanan dengan anak.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { importWithTestData } from '../helper.js';

const { trip2 } = await importWithTestData(['src/lib/trip2.js']);

const U1 = '628123jurnal@s.whatsapp.net';
const U2 = '628123jurnal200@s.whatsapp.net';
const HJ = '62877hijau@s.whatsapp.net';
const HJ2 = '62877hijau2@s.whatsapp.net';

// Waktu WIB tetap: 2026-01-01 07:00 WIB.
const TS_JAN1 = Date.UTC(2026, 0, 1);

test('galonKalk: 2 orang 7 hari = 28 L → 2 galon (dibulatkan ke atas); 4 orang = 3 galon', () => {
  const g2 = trip2.galonKalk({ jumlahOrang: 2, hari: 7 });
  assert.equal(g2.liter, 28);
  assert.equal(g2.galon, 2);
  assert.equal(g2.biaya, 42_000);
  assert.equal(g2.hargaGalon, 21_000);
  assert.match(g2.teks, /28 liter/);
  assert.match(g2.teks, /\*2 galon\*/);

  const g4 = trip2.galonKalk({ jumlahOrang: 4, hari: 7 });
  assert.equal(g4.liter, 56);
  assert.equal(g4.galon, 3); // ceil(56/19) = 3
  assert.equal(g4.biaya, 63_000);

  const g4c = trip2.galonKalk({ jumlahOrang: 4, hari: 7, hargaGalon: 20_000 });
  assert.equal(g4c.biaya, 60_000);
});

test('galonKalk: validasi argumen', () => {
  assert.throws(() => trip2.galonKalk({ jumlahOrang: 0, hari: 7 }), /Jumlah orang harus angka 1-100/);
  assert.throws(() => trip2.galonKalk({ jumlahOrang: 4, hari: 400 }), /Jumlah hari harus angka 1-365/);
  assert.throws(() => trip2.galonKalk({ jumlahOrang: 4, hari: 7, hargaGalon: 500 }), /Harga galon isi ulang/);
});

test('lpgKalk: kg/bulan, jumlah tabung, dan biaya bulanan', () => {
  const l1 = trip2.lpgKalk({});
  assert.equal(l1.jumlahOrang, 1);
  assert.equal(l1.kgPerBulan, 1.8);
  assert.equal(l1.tabung, 1);
  assert.equal(l1.biayaBulan, 21_000);
  assert.equal(l1.hariPerTabung, 50);
  assert.match(l1.teks, /1,8 kg\/bulan/);

  const l4 = trip2.lpgKalk({ jumlahOrang: 4, pemakaianHari: 30, tarif: 21_000 });
  assert.equal(l4.kgPerBulan, 7.2);
  assert.equal(l4.tabung, 3);
  assert.equal(l4.biayaBulan, 63_000);
  assert.equal(l4.hariPerTabung, 12);

  assert.throws(() => trip2.lpgKalk({ jumlahOrang: 0 }), /Jumlah orang harus angka 1-30/);
  assert.throws(() => trip2.lpgKalk({ pemakaianHari: 32 }), /Hari masak per bulan harus angka 1-31/);
});

test('waktuTempuh: 240 km @ 80 km/jam → nyetir 3 jam + 1 istirahat 15 menit, tiba 10.15', () => {
  const w = trip2.waktuTempuh({ km: 240, kecepatan: 80 });
  assert.equal(w.jamNyetir, 3);
  assert.equal(w.jumlahIstirahat, 1);
  assert.equal(w.totalMenit, 195);
  assert.equal(w.totalJam, 3.25);
  assert.equal(w.berangkat, '07.00');
  assert.equal(w.tiba, '10.15');
  assert.equal(w.tibaHariPlus, 0);
  assert.deepEqual(w.jadwal.map((s) => s.jenis), ['nyetir', 'istirahat', 'nyetir']);
  assert.deepEqual(w.jadwal.map((s) => s.selesai), ['09.00', '09.15', '10.15']);
  assert.match(w.teks, /\*3 j 15 m\*/);

  // 500 km @ default 60 km/jam → nyetir 500 menit, 4 jeda → total 560 menit.
  const w2 = trip2.waktuTempuh({ km: 500 });
  assert.equal(w2.kecepatan, 60);
  assert.equal(w2.jumlahIstirahat, 4);
  assert.equal(w2.totalMenit, 560);
});

test('waktuTempuh: validasi km, kecepatan, dan jam berangkat', () => {
  assert.throws(() => trip2.waktuTempuh({ km: 0 }), /Jarak tempuh harus angka 1-3\.000/);
  assert.throws(() => trip2.waktuTempuh({ km: 3_500 }), /Jarak tempuh harus angka 1-3\.000/);
  assert.throws(() => trip2.waktuTempuh({ km: 100, kecepatan: 10 }), /Kecepatan rata-rata harus angka 20-120/);
  assert.throws(() => trip2.waktuTempuh({ km: 100, kecepatan: 150 }), /Kecepatan rata-rata/);
  assert.throws(() => trip2.waktuTempuh({ km: 100, berangkat: '25:00' }), /Jam berangkat harus format HH:mm/);
});

test('visaPanduan: bank negara, status, alias, dan error daftar', () => {
  const sg = trip2.visaPanduan('Singapura');
  assert.equal(sg.status, 'bebas');
  assert.match(sg.biaya, /Rp 0/);
  assert.match(sg.teks, /SGAC/);
  assert.match(sg.teks, /kedutaan\/imigrasi/);

  const au = trip2.visaPanduan('australia');
  assert.equal(au.status, 'konsuler');
  assert.match(au.biaya, /AUD 190/);

  const sc = trip2.visaPanduan('Schengen');
  assert.equal(sc.status, 'konsuler');
  assert.match(sc.biaya, /EUR 90/);

  const umrah = trip2.visaPanduan('umrah'); // alias → Arab Saudi
  assert.equal(umrah.nama, 'Arab Saudi (Umrah)');
  assert.equal(umrah.status, 'evisa');

  assert.throws(() => trip2.visaPanduan('wakanda'), /Pilihan:.*Singapura.*Australia/);
});

test('bandaraPanduan: via kode, via nama, dan error daftar', () => {
  const cgk = trip2.bandaraPanduan('CGK');
  assert.equal(cgk.kode, 'CGK');
  assert.match(cgk.opsi[0].jenis, /Kereta bandara/);
  assert.match(cgk.opsi[0].biaya, /Rp 100\.000/);
  assert.match(cgk.teks, /Skytrain/);

  const kno = trip2.bandaraPanduan('Kualanamu');
  assert.equal(kno.kode, 'KNO');

  const sub = trip2.bandaraPanduan('surabaya');
  assert.equal(sub.kode, 'SUB');

  assert.throws(() => trip2.bandaraPanduan('bandara handil'), /Pilihan:.*CGK.*YIA/);
});

test('berkendaraHujan: default motor, mobil, dan penutup tunda perjalanan', () => {
  const m = trip2.berkendaraHujan();
  assert.equal(m.jenis, 'motor');
  assert.ok(m.tips.some((t) => t.includes('knalpot')));
  assert.match(m.teks, /tunda perjalanan/);

  const mb = trip2.berkendaraHujan('mobil');
  assert.equal(mb.jenis, 'mobil');
  assert.ok(mb.tips.some((t) => t.includes('Aquaplaning')));
  assert.ok(mb.tips.some((t) => t.includes('defogger')));

  assert.throws(() => trip2.berkendaraHujan('kapal'), /Pilihan: motor, mobil/);
});

test('evakuasiPanduan: SEBELUM/SAAT/SESUDAH + tas siaga, alias, dan error', () => {
  const g = trip2.evakuasiPanduan('gempa');
  assert.equal(g.label, 'Gempa bumi');
  assert.ok(g.sebelum.length >= 3);
  assert.ok(g.saat.length >= 3);
  assert.ok(g.sesudah.length >= 3);
  assert.ok(g.tasSiaga.length >= 5);
  assert.match(g.teks, /\*SEBELUM\*/);
  assert.match(g.teks, /\*SAAT\*/);
  assert.match(g.teks, /\*SESUDAH\*/);
  assert.match(g.teks, /tas siaga/);

  const gunung = trip2.evakuasiPanduan('gunung api'); // alias
  assert.equal(gunung.label, 'Gunung meletus');

  const bank = trip2.BANK_EVAKUASI;
  assert.equal(Object.keys(bank).length, 6);

  assert.throws(() => trip2.evakuasiPanduan('badai'), /Pilihan:.*Longsor/);
});

test('listrikHemat: kWh/bulan, rupiah/bulan, dan penghematan kurangi jam', () => {
  const ac = trip2.listrikHemat({ perangkat: 'AC 1 PK', watt: 900, jamPerHari: 8 });
  assert.equal(ac.kwhBulan, 216);
  assert.equal(ac.biayaBulan, 312_055);
  assert.equal(ac.kurangiJam, 2);
  assert.equal(ac.hematKwh, 54);
  assert.equal(ac.hematRp, 78_014);
  assert.match(ac.teks, /216 kWh\/bulan/);
  assert.match(ac.teks, /1\.444,70\/kWh/);

  const tv = trip2.listrikHemat({ perangkat: 'TV', watt: 100, jamPerHari: 5, tarif: 1_444.7, kurangiJam: 3 });
  assert.equal(tv.kwhBulan, 15);
  assert.equal(tv.biayaBulan, 21_671);
  assert.equal(tv.hematKwh, 9);
  assert.equal(tv.hematRp, 13_002);

  assert.throws(() => trip2.listrikHemat({ perangkat: '', watt: 100, jamPerHari: 5 }), /Nama perangkat wajib/);
  assert.throws(() => trip2.listrikHemat({ perangkat: 'Setrika', watt: 300, jamPerHari: 25 }), /Jam pemakaian per hari harus angka 0-24/);
});

test('listrikBanding: diurutkan termahal dulu + total', () => {
  const b = trip2.listrikBanding([
    { perangkat: 'Lampu', watt: 10, jamPerHari: 5 },
    { perangkat: 'AC 1 PK', watt: 900, jamPerHari: 8 },
    { perangkat: 'Kulkas', watt: 100, jamPerHari: 24 },
  ]);
  assert.deepEqual(b.daftar.map((d) => d.perangkat), ['AC 1 PK', 'Kulkas', 'Lampu']);
  assert.equal(b.daftar[0].biayaBulan, 312_055);
  assert.equal(b.totalKwh, 289.5);
  assert.equal(b.totalBiaya, 418_240);
  assert.match(b.teks, /Total : 289,5 kWh/);

  assert.throws(() => trip2.listrikBanding([]), /array 1-20/);
  assert.throws(() => trip2.listrikBanding([{ perangkat: 'X', watt: 0, jamPerHari: 1 }]), /Watt perangkat "X"/);
});

test('komposPanduan & daurUlangInfo: langkah, rasio, waktu jadi, dan error bank', () => {
  const t = trip2.komposPanduan();
  assert.equal(t.metode, 'takakura');
  assert.equal(t.rasio, '1 bagian hijau : 2 bagian cokelat');
  assert.equal(t.langkah.length, 6);
  assert.match(t.waktuJadi, /bulan/);

  const l = trip2.komposPanduan('lubang');
  assert.equal(l.label, 'Lubang gali di tanah');
  assert.match(l.waktuJadi, /2-4 bulan/);

  assert.throws(() => trip2.komposPanduan('tong sampah'), /Pilihan:/);

  const pet = trip2.daurUlangInfo('plastik PET');
  assert.match(pet.label, /Plastik PET/);
  assert.ok(pet.cara.length >= 3);

  const jel = trip2.daurUlangInfo('jelantah');
  assert.match(jel.jadi, /Biodiesel/);
  assert.match(jel.teks, /saluran air/);

  const kasdus = trip2.daurUlangInfo('kardus');
  assert.match(kasdus.nilai, /\/kg/);

  assert.throws(() => trip2.daurUlangInfo('styrofoam'), /Pilihan:.*Baterai/);
});

test('jurnal: tambah → list → rekap → hapus (persisten per userId)', () => {
  assert.throws(() => trip2.jurnalRekap(U1), /Belum ada jurnal/);

  const e1 = trip2.jurnalTambah(U1, { kota: 'Yogyakarta', rating: 5, catatan: 'Malioboro jalan kaki sore hari' });
  assert.equal(e1.id, 1);
  assert.equal(e1.kota, 'Yogyakarta');
  assert.match(e1.tanggal, /^\d{4}-\d{2}-\d{2}$/);

  const e2 = trip2.jurnalTambah(U1, { kota: 'Bandung', tanggal: '2026-05-14', rating: 4 });
  assert.equal(e2.id, 2);

  const list = trip2.jurnalList(U1);
  assert.equal(list.length, 2);
  assert.equal(list[0].kota, 'Bandung'); // terbaru dulu
  assert.equal(list[1].id, 1);

  const rekap = trip2.jurnalRekap(U1);
  assert.equal(rekap.total, 2);
  assert.equal(rekap.kotaUnik, 2);
  assert.equal(rekap.rataRating, 4.5);
  assert.equal(rekap.kotaTerbaik, 'Yogyakarta');
  assert.match(rekap.teks, /Total trip : 2/);

  const hapus = trip2.jurnalHapus(U1, 1);
  assert.equal(hapus.dihapus.kota, 'Yogyakarta');
  assert.equal(hapus.sisa, 1);
  assert.equal(trip2.jurnalRekap(U1).total, 1);

  assert.throws(() => trip2.jurnalHapus(U1, 1), /tidak ditemukan/);
  assert.throws(() => trip2.jurnalHapus(U1, 'abc'), /tidak ditemukan/);
});

test('jurnal: validasi & batas 200 catatan', () => {
  assert.throws(() => trip2.jurnalTambah(U2, { kota: '', rating: 3 }), /Kota wajib diisi/);
  assert.throws(() => trip2.jurnalTambah(U2, { kota: 'X'.repeat(61), rating: 3 }), /maks 60 karakter/);
  assert.throws(() => trip2.jurnalTambah(U2, { kota: 'Medan', rating: 6 }), /Rating harus angka 1-5/);
  assert.throws(() => trip2.jurnalTambah(U2, { kota: 'Medan', rating: 0 }), /Rating harus angka 1-5/);
  assert.throws(() => trip2.jurnalTambah(U2, { kota: 'Medan', rating: 3, tanggal: '2026-02-30' }), /bukan tanggal nyata/);
  assert.throws(() => trip2.jurnalTambah(U2, { kota: 'Medan', rating: 3, tanggal: '31-12-2026' }), /YYYY-MM-DD/);

  for (let i = 0; i < 200; i++) {
    trip2.jurnalTambah(U2, { kota: `K-${i}`, rating: 3 });
  }
  assert.throws(() => trip2.jurnalTambah(U2, { kota: 'Kegemparan', rating: 3 }), /Jurnal penuh \(maks 200 catatan\)/);
  assert.equal(trip2.jurnalList(U2).length, 200);
});

test('hijau: mulai → cekin harian → status → hapus, termasuk error path', () => {
  assert.throws(() => trip2.hijauStatus(HJ), /Belum ada tantangan/);
  assert.throws(() => trip2.hijauCekin(HJ, '2026-01-01'), /Belum ada tantangan/);

  const mulai = trip2.hijauMulai(HJ, 'plastik-free 7 hari', { now: TS_JAN1 });
  assert.equal(mulai.kunci, 'plastik');
  assert.equal(mulai.label, 'Plastik-free 7 hari');
  assert.equal(mulai.targetHari, 7);
  assert.equal(mulai.mulai, '2026-01-01');
  assert.equal(mulai.status, 'aktif');

  assert.throws(() => trip2.hijauMulai(HJ, 'tumbler'), /Masih ada tantangan/);

  const c1 = trip2.hijauCekin(HJ, '2026-01-01');
  assert.equal(c1.cekinCount, 1);
  assert.equal(c1.streak, 1);
  assert.equal(c1.selesai, false);

  const c2 = trip2.hijauCekin(HJ, '2026-01-02');
  assert.equal(c2.streak, 2);

  assert.throws(() => trip2.hijauCekin(HJ, '2026-01-02'), /1× per hari/);
  assert.throws(() => trip2.hijauCekin(HJ, '2025-12-31'), /sebelum tanggal mulai/);
  assert.throws(() => trip2.hijauCekin(HJ, '2026-01-05', { now: Date.UTC(2026, 0, 4) }), /belum datang/);
  assert.throws(() => trip2.hijauCekin(HJ, '2026-13-01'), /bukan tanggal nyata/);

  const c4 = trip2.hijauCekin(HJ, '2026-01-04');
  assert.equal(c4.streak, 1); // rantai putus (1-2 Jan, lompat ke 4 Jan)

  const status = trip2.hijauStatus(HJ, { now: Date.UTC(2026, 0, 4) });
  assert.equal(status.cekinCount, 3);
  assert.equal(status.hariBerjalan, 4);
  assert.equal(status.sisaHari, 4);
  assert.equal(status.status, 'aktif');
  assert.match(status.teks, /Progress : 3\/7 hari cekin/);

  const hapus = trip2.hijauHapus(HJ);
  assert.equal(hapus.dihapus, true);
  assert.equal(hapus.label, 'Plastik-free 7 hari');
  assert.throws(() => trip2.hijauHapus(HJ), /Tidak ada tantangan/);
  assert.throws(() => trip2.hijauStatus(HJ), /Belum ada tantangan/);
});

test('hijau: mencapai target → selesai, cekin ditolak, mulai tantangan baru', () => {
  const mulai = trip2.hijauMulai(HJ2, 'tumbler', { now: Date.UTC(2026, 1, 1) });
  assert.equal(mulai.targetHari, 14);

  for (let i = 0; i < 14; i++) {
    const t = new Date(Date.UTC(2026, 1, 1 + i)).toISOString().slice(0, 10);
    trip2.hijauCekin(HJ2, t);
  }
  const status = trip2.hijauStatus(HJ2);
  assert.equal(status.cekinCount, 14);
  assert.equal(status.selesai, true);
  assert.equal(status.status, 'selesai');

  assert.throws(() => trip2.hijauCekin(HJ2, '2026-02-15'), /sudah selesai/);

  const baru = trip2.hijauMulai(HJ2, 'kompos');
  assert.equal(baru.kunci, 'kompos');
  assert.equal(baru.cekin.length, 0);
  assert.equal(baru.status, 'aktif');

  assert.throws(() => trip2.hijauMulai(HJ2, 'diet keras'), /Pilihan:.*Plastik-free/);
});

test('jurnal & aksihijau: file JSON tertulis di SHIRO_DATA_DIR', () => {
  const dir = process.env.SHIRO_DATA_DIR;
  assert.ok(dir, 'SHIRO_DATA_DIR harus diset helper test');

  const jurnalRaw = JSON.parse(readFileSync(join(dir, 'jurnal.json'), 'utf8'));
  assert.ok(jurnalRaw[U1].length >= 1);
  assert.equal(jurnalRaw[U1][0].kota, 'Bandung');
  assert.equal(jurnalRaw[U2].length, 200);

  const aksiRaw = JSON.parse(readFileSync(join(dir, 'aksihijau.json'), 'utf8'));
  assert.equal(aksiRaw[HJ2].kunci, 'kompos');
  assert.equal(aksiRaw[HJ2].targetHari, 21);
});

test('anakChecklist: kelompok usia, estimasi pakaian, obat anak, dan validasi', () => {
  const a = trip2.anakChecklist({ usiaAnak: 4, hari: 5 });
  assert.equal(a.kelompok, '3-6');
  assert.equal(a.baju.atasan, 11); // 2/hari + 1 cadangan
  assert.equal(a.baju.bawah, 6);
  assert.equal(a.baju.dalam, 11);
  assert.equal(a.baju.kaosKaki, 6);
  assert.equal(a.baju.popok, null);
  assert.ok(a.obat.some((o) => o.includes('ORS')));
  assert.ok(a.checklist.some((c) => c.item.includes('titik kumpul') || c.item.includes('Kartu identitas')));
  assert.match(a.teks, /\*Checklist Perjalanan dengan Anak\*/);
  assert.match(a.teks, /konsultasikan ke dokter atau apoteker/);

  const b = trip2.anakChecklist({ usiaAnak: 1, hari: 5 });
  assert.equal(b.kelompok, '0-2');
  assert.equal(b.baju.popok, 40); // ±8 pcs/hari
  assert.ok(b.checklist.some((c) => c.item.includes('Car seat')));

  const r = trip2.anakChecklist({ usiaAnak: 15, hari: 3 });
  assert.equal(r.kelompok, '13-17');
  assert.equal(r.baju.atasan, 7);

  assert.throws(() => trip2.anakChecklist({ usiaAnak: 18, hari: 3 }), /Usia anak harus angka 0-17/);
  assert.throws(() => trip2.anakChecklist({ usiaAnak: 5, hari: 0 }), /Jumlah hari perjalanan harus angka 1-30/);
});
