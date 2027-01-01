// Test fitur kesehatan harian (sehat3): log makanan per user (batas 20/hari
// WIB), persen lemak US Navy, risiko diabetes FINDRISC-lite, peregangan & senam
// pagi, jadwal olahraga mingguan, log tidur lintas tengah malam, dan MPASI.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as sehat3 from '../../src/lib/sehat3.js';

test('logMakan/logHari/logBersih: in-memory, batas hari WIB, bersih hari ini saja', () => {
  const u = 'test-logmakan-1';
  const d1 = Date.UTC(2026, 0, 1, 4, 0, 0); // 11.00 WIB 1 Jan
  const d2 = Date.UTC(2026, 0, 2, 4, 0, 0); // 11.00 WIB 2 Jan

  const e1 = sehat3.logMakan(u, { makanan: 'bubur ayam', kalori: 300 }, { now: d1 });
  assert.ok(Number.isInteger(e1.id) && e1.id > 0, 'id otomatis');
  assert.equal(e1.tanggal, '2026-01-01');
  assert.equal(e1.jam, '11:00');
  sehat3.logMakan(u, { makanan: 'nasi ayam', kalori: 650 }, { now: d1 + 3 * 3_600_000 });

  const hari1 = sehat3.logHari(u, d1);
  assert.ok(hari1);
  assert.equal(hari1.jumlah, 2);
  assert.equal(hari1.total, 950);
  assert.equal(hari1.makan[1].makanan, 'nasi ayam');

  assert.equal(sehat3.logHari(u, d2), null, 'hari berbeda = kosong');
  const e3 = sehat3.logMakan(u, { makanan: 'roti bakar', kalori: 250 }, { now: d2 });
  assert.equal(e3.tanggal, '2026-01-02');
  // Pukul 00.00 WIB ganti tanggal meski UTC masih 1 Jan
  const tengahMalam = Date.UTC(2026, 0, 1, 17, 0, 0);
  assert.equal(sehat3.logMakan(u, { makanan: 'susu', kalori: 150 }, { now: tengahMalam }).tanggal, '2026-01-02');

  const bersih = sehat3.logBersih(u, d2);
  assert.equal(bersih.dihapus, 2);
  assert.equal(sehat3.logHari(u, d2), null);
  const kemarin = sehat3.logHari(u, d1);
  assert.ok(kemarin);
  assert.equal(kemarin.jumlah, 2, 'log kemarin tetap ada');
});

test('logMakan: batas 20 entri per hari + validasi input', () => {
  const u = 'test-logmakan-batas';
  const now = Date.UTC(2026, 2, 1, 2, 0, 0);
  for (let i = 1; i <= 20; i++) {
    sehat3.logMakan(u, { makanan: `camilan ${i}`, kalori: 100 }, { now });
  }
  assert.throws(
    () => sehat3.logMakan(u, { makanan: 'kebab', kalori: 400 }, { now }),
    /sudah 20 entri/,
  );
  const besok = sehat3.logMakan(u, { makanan: 'kebab', kalori: 400 }, { now: now + 86_400_000 });
  assert.equal(besok.makanan, 'kebab', 'besok boleh log lagi');

  assert.throws(() => sehat3.logMakan(u, { makanan: '', kalori: 100 }), /Nama makanan wajib diisi/);
  assert.throws(() => sehat3.logMakan(u, { makanan: 'nasi', kalori: 0 }), /Kalori harus angka 1-5\.000/);
});

test('lemakPinggang: pria & wanita US Navy, kategori, dan validasi', () => {
  const pria = sehat3.lemakPinggang({ jenisKelamin: 'l', pinggangCm: 85, leherCm: 38, tinggiCm: 175 });
  assert.equal(pria.persenLemak, 16.9);
  assert.equal(pria.kategori, 'Fitness');
  assert.equal(pria.pinggulCm, null);

  const wanita = sehat3.lemakPinggang({
    jenisKelamin: 'perempuan', pinggangCm: 75, leherCm: 32, tinggiCm: 162, pinggulCm: 98,
  });
  assert.equal(wanita.persenLemak, 29.8);
  assert.equal(wanita.kategori, 'Average');
  assert.equal(wanita.pinggulCm, 98);

  const atlet = sehat3.lemakPinggang({
    jenisKelamin: 'p', pinggangCm: 62, leherCm: 30, tinggiCm: 160, pinggulCm: 85,
  });
  assert.equal(atlet.persenLemak, 17.4);
  assert.equal(atlet.kategori, 'Athlet');

  assert.throws(
    () => sehat3.lemakPinggang({ jenisKelamin: 'l', pinggangCm: 45, leherCm: 50, tinggiCm: 175 }),
    /Lingkar pinggang harus lebih besar/,
  );
  assert.throws(
    () => sehat3.lemakPinggang({ jenisKelamin: 'p', pinggangCm: 80, leherCm: 35, tinggiCm: 160 }),
    /Lingkar pinggul/,
  );
  assert.throws(
    () => sehat3.lemakPinggang({ jenisKelamin: 'x', pinggangCm: 80, leherCm: 35, tinggiCm: 160 }),
    /Jenis kelamin/,
  );
});

test('risikoDiabetes: 3 kategori + rincian + validasi rentang', () => {
  const rendah = sehat3.risikoDiabetes({ umur: 25, bmi: 22, riwayatKeluarga: false, hipertensi: false, aktifFisik: true });
  assert.equal(rendah.skor, 0);
  assert.equal(rendah.kategori, 'rendah');
  assert.equal(rendah.maks, 16);
  assert.ok(rendah.saran.length >= 3);

  const sedang = sehat3.risikoDiabetes({ umur: 55, bmi: 31, riwayatKeluarga: 'jauh', hipertensi: false, aktifFisik: true });
  assert.equal(sedang.skor, 7);
  assert.equal(sedang.kategori, 'sedang');

  const tinggi = sehat3.risikoDiabetes({ umur: 70, bmi: 37, riwayatKeluarga: true, hipertensi: true, aktifFisik: false });
  assert.equal(tinggi.skor, 15);
  assert.equal(tinggi.kategori, 'tinggi');
  assert.deepEqual(tinggi.rincian, { umur: 3, bmi: 3, keluarga: 5, hipertensi: 2, aktivitas: 2 });

  assert.throws(() => sehat3.risikoDiabetes({ umur: 9, bmi: 22 }), /Umur harus angka 10-100/);
  assert.throws(() => sehat3.risikoDiabetes({ umur: 101, bmi: 22 }), /Umur harus angka 10-100/);
  assert.throws(() => sehat3.risikoDiabetes({ umur: 30, bmi: 11 }), /IMT\/BMI harus angka 12-60/);
  assert.throws(() => sehat3.risikoDiabetes({ umur: 30, bmi: 61 }), /IMT\/BMI harus angka 12-60/);
});

test('peregangan: 4 konteks 6-8 gerakan + senamPagi 8 langkah + validasi', () => {
  for (const konteks of ['pagi', 'kerja', 'olahraga', 'malam']) {
    const h = sehat3.peregangan(konteks);
    assert.ok(h.gerakan.length >= 6 && h.gerakan.length <= 8, `${konteks}: ${h.gerakan.length} gerakan`);
    assert.ok(h.gerakan.every((g) => g.gerakan.length > 3 && g.durasiDetik >= 20));
    assert.deepEqual(h.gerakan.map((g) => g.no), h.gerakan.map((_, i) => i + 1), 'gerakan bernomor urut');
    assert.equal(h.totalDetik, h.gerakan.reduce((t, g) => t + g.durasiDetik, 0));
  }
  const senam = sehat3.senamPagi();
  assert.equal(senam.gerakan.length, 8);
  assert.match(senam.label, /Senam pagi/i);

  assert.throws(() => sehat3.peregangan('siang'), /Konteks "siang" tidak dikenal/);
  assert.throws(() => sehat3.peregangan(undefined), /tidak dikenal/);
});

test('jadwalOlahraga: sebar latihan + rest day + validasi', () => {
  const j3 = sehat3.jadwalOlahraga({ hariAktif: 3, jenis: 'kardio' });
  assert.equal(j3.jadwal.length, 7);
  assert.equal(j3.jadwal.filter((d) => d.jenis === 'latihan').length, 3);
  assert.equal(j3.jadwal.filter((d) => d.jenis === 'istirahat').length, 4);
  const latihan = j3.jadwal.filter((d) => d.jenis === 'latihan');
  assert.ok(latihan.every((d) => d.menit >= 30 && d.detail.length > 10));

  const j7 = sehat3.jadwalOlahraga({ hariAktif: 7, jenis: 'beban' });
  assert.equal(j7.hariIstirahat, 0);
  const j1 = sehat3.jadwalOlahraga({ hariAktif: 1, jenis: 'campuran' });
  assert.equal(j1.hariIstirahat, 6);
  assert.equal(j1.jadwal.filter((d) => d.jenis === 'latihan').length, 1);

  assert.throws(() => sehat3.jadwalOlahraga({ hariAktif: 0, jenis: 'kardio' }), /Jumlah hari aktif harus angka 1-7/);
  assert.throws(() => sehat3.jadwalOlahraga({ hariAktif: 8, jenis: 'kardio' }), /Jumlah hari aktif harus angka 1-7/);
  assert.throws(() => sehat3.jadwalOlahraga({ hariAktif: 3, jenis: 'yoyo' }), /Jenis latihan "yoyo" tidak dikenal/);
});

test('tidurCatat: lintas tengah malam + kualitas + validasi format', () => {
  const u = 'test-tidur-1';
  const t1 = sehat3.tidurCatat(u, { jamTidur: '22:00', jamBangun: '05:30' });
  assert.equal(t1.durasiJam, 7.5);
  assert.equal(t1.kualitas, 'ideal');
  assert.equal(t1.tidur, '22:00');
  assert.equal(t1.bangun, '05:30');

  assert.equal(sehat3.tidurCatat(u, { jamTidur: '23:30', jamBangun: '05:00' }).kualitas, 'kurang');
  const t3 = sehat3.tidurCatat(u, { jamTidur: '21:00', jamBangun: '09:30' });
  assert.equal(t3.durasiJam, 12.5);
  assert.equal(t3.kualitas, 'berlebih');

  assert.throws(() => sehat3.tidurCatat(u, { jamTidur: '25:00', jamBangun: '06:00' }), /Jam tidur harus format HH:mm/);
  assert.throws(() => sehat3.tidurCatat(u, { jamTidur: '22:00', jamBangun: '6.30' }), /Jam bangun harus format HH:mm/);
  assert.throws(() => sehat3.tidurCatat(u, { jamTidur: '22:00', jamBangun: '05:61' }), /Jam bangun harus format HH:mm/);
});

test('tidurRata: rata-rata 7 catatan terakhir + null bila kosong + cap 30', () => {
  const u = 'test-tidur-rata';
  assert.equal(sehat3.tidurRata(u), null);

  sehat3.tidurCatat(u, { jamTidur: '22:00', jamBangun: '05:30' }); // 7.5 jam
  sehat3.tidurCatat(u, { jamTidur: '23:30', jamBangun: '05:00' }); // 5.5 jam
  const rata = sehat3.tidurRata(u);
  assert.ok(rata);
  assert.equal(rata.jumlah, 2);
  assert.equal(rata.rataRata, 6.5);
  assert.equal(rata.kualitas, 'ideal');

  for (let i = 0; i < 8; i++) sehat3.tidurCatat(u, { jamTidur: '01:00', jamBangun: '09:00' }); // 8 jam
  const rata8 = sehat3.tidurRata(u);
  assert.ok(rata8);
  assert.equal(rata8.jumlah, 7, 'hanya 7 catatan terakhir');
  assert.equal(rata8.totalCatatan, 10);
  assert.equal(rata8.rataRata, 8);
  assert.equal(rata8.kualitas, 'ideal');

  for (let i = 0; i < 30; i++) sehat3.tidurCatat(u, { jamTidur: '22:00', jamBangun: '06:00' });
  const penuh = sehat3.tidurRata(u);
  assert.ok(penuh);
  assert.equal(penuh.totalCatatan, 30, 'maks 30 entri tersimpan');
});

test('mpasiJadwal & mpasiPrinsip: 3 rentang usia + bank >=12 menu + validasi', () => {
  const j6 = sehat3.mpasiJadwal(6);
  assert.equal(j6.kelompok, '6-8 bulan');
  assert.equal(j6.jumlahMakan, 2);
  assert.equal(j6.jumlahSelingan, 1);
  assert.ok(j6.jadwal.every((s) => s.contoh.length > 3));
  assert.ok(sehat3.BANK_MPASI['6-8'].length >= 12);

  const j10 = sehat3.mpasiJadwal(10);
  assert.equal(j10.kelompok, '9-11 bulan');
  assert.equal(j10.jumlahMakan, 3);
  assert.ok(sehat3.BANK_MPASI['9-11'].length >= 12);

  const j18 = sehat3.mpasiJadwal(18);
  assert.equal(j18.kelompok, '12-24 bulan');
  assert.equal(j18.jumlahMakan, 3);
  assert.equal(j18.jumlahSelingan, 2);
  assert.equal(j18.jadwal.length, 5);
  assert.ok(sehat3.BANK_MPASI['12-24'].length >= 12);

  assert.throws(() => sehat3.mpasiJadwal(5), /Usia harus bilangan bulat 6-24 bulan/);
  assert.throws(() => sehat3.mpasiJadwal(25), /Usia harus bilangan bulat 6-24 bulan/);
  assert.throws(() => sehat3.mpasiJadwal(7.5), /Usia harus bilangan bulat 6-24 bulan/);

  const prinsip = sehat3.mpasiPrinsip();
  assert.equal(prinsip.length, 7);
  prinsip.push('ubah-ubah');
  assert.equal(sehat3.mpasiPrinsip().length, 7, 'mengembalikan salinan, bukan referensi');
});

test('format* menghasilkan pesan dengan bullet ◉ dan disclaimer', () => {
  const log = sehat3.formatLogHari(sehat3.logHari('test-logmakan-1', Date.UTC(2026, 0, 1, 4, 0, 0)));
  assert.match(log, /◉ Total : 950 kkal dari 2 entri/);
  assert.match(sehat3.formatLogHari(null), /Belum ada log makan/);

  const lemak = sehat3.formatLemak(sehat3.lemakPinggang({ jenisKelamin: 'l', pinggangCm: 85, leherCm: 38, tinggiCm: 175 }));
  assert.match(lemak, /◉ Persen lemak : ±16,9%/);
  assert.match(lemak, /Fitness/);

  assert.match(
    sehat3.formatDiabetes(sehat3.risikoDiabetes({ umur: 70, bmi: 37, riwayatKeluarga: true, hipertensi: true, aktifFisik: false })),
    /bukan diagnosis/,
  );
  assert.match(sehat3.formatPeregangan(sehat3.senamPagi()), /◉ 1\. /);
  assert.match(sehat3.formatJadwalOlahraga(sehat3.jadwalOlahraga({ hariAktif: 3, jenis: 'kardio' })), /Senin — /);
  assert.match(sehat3.formatTidurCatat(sehat3.tidurCatat('test-tidur-fmt', { jamTidur: '22:00', jamBangun: '05:30' })), /7,5 jam/);
  assert.match(sehat3.formatTidurRata(sehat3.tidurRata('test-tidur-1')), /Rata-rata durasi/);
  assert.match(sehat3.formatTidurRata(null), /Belum ada catatan tidur/);
  assert.match(sehat3.formatMpasi(sehat3.mpasiJadwal(7)), /Jadwal MPASI/);
});
