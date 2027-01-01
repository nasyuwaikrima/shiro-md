// Test kalkulator kehidupan harian: pajak & SIM kendaraan, biaya perjalanan,
// jejak karbon, tagihan listrik & air, konversi BBM. Import langsung, murni.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  pajakKendaraan,
  simJadwal,
  biayaPerjalanan,
  karbonHitung,
  listrikHitung,
  airHitung,
  bbmKonversi,
  bandingkanKonsumsi,
  formatPajakKendaraan,
  formatSimJadwal,
  formatPerjalanan,
  formatKarbon,
  formatListrik,
  formatAir,
  formatBbm,
  formatBandingKonsumsi,
} from '../../src/lib/harian.js';

const NOW = Date.UTC(2026, 0, 1);

test('pajakKendaraan: pokok PKB, SWDKLLJ, total, dan denda telat', () => {
  const bersih = pajakKendaraan({ njkb: 150_000_000 });
  assert.equal(bersih.pokok, 1_800_000);
  assert.equal(bersih.swdkllj, 35_000);
  assert.equal(bersih.total, 1_835_000);
  assert.equal(bersih.denda, null);

  const telat = pajakKendaraan({ njkb: 150_000_000, dendaHariTerlambat: 60 });
  assert.equal(telat.denda, 72_000);
  assert.equal(telat.total, 1_907_000);

  const cap = pajakKendaraan({ njkb: 150_000_000, dendaHariTerlambat: 400 });
  assert.equal(cap.denda, 450_000);

  assert.throws(() => pajakKendaraan({ njkb: 50_000 }), /NJKB/);
  assert.throws(() => pajakKendaraan({ njkb: 150_000_000, bobotPersen: 0 }), /Bobot pajak/);
});

test('simJadwal: aman saat sisa lebih dari 90 hari', () => {
  const h = simJadwal('2022-01-10', NOW);
  assert.equal(h.terbit, '2022-01-10');
  assert.equal(h.masaTahun, 5);
  assert.equal(h.kadaluarsa, '2027-01-10');
  assert.equal(h.sisaHari, 374);
  assert.equal(h.status, 'aman');
  assert.equal(h.denda, null);
});

test('simJadwal: segera di bawah 90 hari, batas tepat 90 tetap aman', () => {
  const segera = simJadwal('2021-03-20', NOW);
  assert.equal(segera.kadaluarsa, '2026-03-20');
  assert.equal(segera.sisaHari, 78);
  assert.equal(segera.status, 'segera');

  const batas = simJadwal('2021-04-01', NOW);
  assert.equal(batas.sisaHari, 90);
  assert.equal(batas.status, 'aman');
});

test('simJadwal: lewat masa berlaku dengan teks denda edukatif', () => {
  const h = simJadwal('2020-06-15', NOW);
  assert.equal(h.kadaluarsa, '2025-06-15');
  assert.ok(h.sisaHari < 0);
  assert.equal(h.status, 'lewat');
  assert.equal(typeof h.denda, 'string');
  assert.match(/** @type {string} */ (h.denda), /denda/i);
});

test('simJadwal: format salah, tanggal ngawur, dan masa depan ditolak', () => {
  assert.throws(() => simJadwal('10-01-2022', NOW), /YYYY-MM-DD/);
  assert.throws(() => simJadwal('2021-02-30', NOW), /bukan tanggal nyata/);
  assert.throws(() => simJadwal('2030-01-01', NOW), /masa depan/);
});

test('biayaPerjalanan: kasus manual lengkap dan per orang', () => {
  const h = biayaPerjalanan({
    jarakKm: 300,
    konsumsiKmLiter: 12,
    hargaBbm: 13_000,
    tolKm: 50,
    tolPerKm: 1_000,
    parkir: 20_000,
    makan: 100_000,
    orang: 4,
  });
  assert.equal(h.bbmLiter, 25);
  assert.equal(h.biayaBbm, 325_000);
  assert.equal(h.biayaTol, 50_000);
  assert.equal(h.biayaLain, 120_000);
  assert.equal(h.total, 495_000);
  assert.equal(h.perOrang, 123_750);
});

test('biayaPerjalanan: validasi rentang jarak, konsumsi, harga', () => {
  assert.throws(
    () => biayaPerjalanan({ jarakKm: 0, konsumsiKmLiter: 12, hargaBbm: 13_000 }),
    /Jarak harus angka 1-5\.000/,
  );
  assert.throws(
    () => biayaPerjalanan({ jarakKm: 6_000, konsumsiKmLiter: 12, hargaBbm: 13_000 }),
    /Jarak/,
  );
  assert.throws(
    () => biayaPerjalanan({ jarakKm: 100, konsumsiKmLiter: 0, hargaBbm: 13_000 }),
    /Konsumsi BBM harus angka 1-100/,
  );
  assert.throws(
    () => biayaPerjalanan({ jarakKm: 100, konsumsiKmLiter: 12, hargaBbm: 100 }),
    /Harga BBM/,
  );
});

test('karbonHitung: total penjumlahan faktor, ton/tahun, dan pohon', () => {
  const h = karbonHitung({ listrikKwh: 200, bensinLiter: 50, motorKm: 1_000 });
  assert.equal(h.totalKg, 385);
  assert.equal(h.tonTahun, 0.385);
  assert.equal(h.pohon, 20);
  assert.equal(h.rincian.length, 3);
  assert.equal(h.saran.length, 3);
  assert.throws(() => karbonHitung({}), /Minimal isi satu/);
  assert.throws(() => karbonHitung({ listrikKwh: 99_999 }), /Listrik harus angka 0-50\.000 kWh/);
});

test('listrikHitung: kasus manual 100 kWh dengan admin dan PPJ 3%', () => {
  const h = listrikHitung({ kwh: 100 });
  assert.equal(h.biayaKwh, 144_470);
  assert.equal(h.admin, 5_000);
  assert.equal(h.ppj, 4_484);
  assert.equal(h.total, 153_954);

  const kustom = listrikHitung({ kwh: 250, tarif: 1_444.7, admin: 2_500 });
  assert.equal(kustom.biayaKwh, 361_175);
  assert.throws(() => listrikHitung({ kwh: 0 }), /Pemakaian listrik harus angka 1-10\.000/);
  assert.throws(() => listrikHitung({ kwh: 20_000 }), /Pemakaian listrik/);
});

test('airHitung: blok progresif 15 m3 dan golongan niaga', () => {
  const h = airHitung({ m3: 15 });
  assert.deepEqual(h.rincianBlok, [
    { rentang: '0-10', m3: 10, tarifPerM3: 3_500, subtotal: 35_000 },
    { rentang: '11-20', m3: 5, tarifPerM3: 4_800, subtotal: 24_000 },
  ]);
  assert.equal(h.biayaAir, 59_000);
  assert.equal(h.admin, 5_000);
  assert.equal(h.total, 64_000);

  const niaga = airHitung({ m3: 25, golongan: 'usaha' });
  assert.equal(niaga.golongan, 'niaga');
  assert.equal(niaga.rincianBlok.length, 3);
  assert.equal(niaga.biayaAir, 169_500);
  assert.equal(niaga.total, 174_500);

  assert.throws(() => airHitung({ m3: 15, golongan: 'ngawur' }), /tidak dikenal/);
  assert.throws(() => airHitung({ m3: 0 }), /Pemakaian air harus angka 1-10\.000/);
});

test('bbmKonversi: km/liter, biaya total, dan biaya per km', () => {
  const h = bbmKonversi({ jarakKm: 400, liter: 32, hargaLiter: 13_000 });
  assert.equal(h.kmLiter, 12.5);
  assert.equal(h.biayaTotal, 416_000);
  assert.equal(h.biayaPerKm, 1_040);
  assert.throws(
    () => bbmKonversi({ jarakKm: 400, liter: 0, hargaLiter: 13_000 }),
    /BBM terpakai harus angka 0,1-1\.000/,
  );
});

test('bandingkanKonsumsi: hemat rupiah dan persen, kasus sama', () => {
  const h = bandingkanKonsumsi({ a: 12, b: 15, jarakKm: 600, hargaLiter: 13_000 });
  assert.equal(h.biayaA, 650_000);
  assert.equal(h.biayaB, 520_000);
  assert.equal(h.pemenang, 'b');
  assert.equal(h.hematRupiah, 130_000);
  assert.equal(h.hematPersen, 20);

  const sama = bandingkanKonsumsi({ a: 14, b: 14, jarakKm: 280, hargaLiter: 13_000 });
  assert.equal(sama.pemenang, 'sama');
  assert.equal(sama.hematRupiah, 0);
  assert.equal(sama.hematPersen, 0);

  assert.throws(
    () => bandingkanKonsumsi({ a: 12, b: 0, jarakKm: 600, hargaLiter: 13_000 }),
    /kendaraan B/,
  );
});

test('format*: bullet ◉, rupiah, dan disclaimer edukasi', () => {
  const pajak = formatPajakKendaraan(pajakKendaraan({ njkb: 150_000_000, dendaHariTerlambat: 60 }));
  assert.match(pajak, /◉/);
  assert.match(pajak, /Rp 1\.800\.000/);
  assert.match(pajak, /Rp 72\.000/);
  assert.match(pajak, /daerah berbeda-beda/);

  const perjalanan = formatPerjalanan(biayaPerjalanan({
    jarakKm: 300, konsumsiKmLiter: 12, hargaBbm: 13_000,
    tolKm: 50, tolPerKm: 1_000, parkir: 20_000, makan: 100_000, orang: 4,
  }));
  assert.match(perjalanan, /◉/);
  assert.match(perjalanan, /Rp 325\.000/);
  assert.match(perjalanan, /Rp 123\.750/);

  const sim = formatSimJadwal(simJadwal('2022-01-10', NOW));
  assert.match(sim, /◉/);
  assert.match(sim, /10 Januari 2027/);
  assert.match(sim, /Aman/);
  const telat = formatSimJadwal(simJadwal('2020-06-15', NOW));
  assert.match(telat, /denda/i);

  const karbon = formatKarbon(karbonHitung({ listrikKwh: 200, bensinLiter: 50, motorKm: 1_000 }));
  assert.match(karbon, /◉/);
  assert.match(karbon, /385 kg CO2/);
  assert.match(karbon, /20 pohon/);

  const listrik = formatListrik(listrikHitung({ kwh: 100 }));
  assert.match(listrik, /◉/);
  assert.match(listrik, /Rp 1\.444,70\/kWh/);
  assert.match(listrik, /Rp 153\.954/);

  const air = formatAir(airHitung({ m3: 15 }));
  assert.match(air, /◉/);
  assert.match(air, /Rp 3\.500/);
  assert.match(air, /Rp 64\.000/);

  const bbm = formatBbm(bbmKonversi({ jarakKm: 400, liter: 32, hargaLiter: 13_000 }));
  assert.match(bbm, /◉/);
  assert.match(bbm, /Rp 416\.000/);

  const banding = formatBandingKonsumsi(bandingkanKonsumsi({ a: 12, b: 15, jarakKm: 600, hargaLiter: 13_000 }));
  assert.match(banding, /◉/);
  assert.match(banding, /Rp 130\.000/);
  assert.match(banding, /20%/);
});
