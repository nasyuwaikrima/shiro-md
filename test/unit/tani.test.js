// Test lib tani & ternak (murni + persisten produksi/pengamatan).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { importWithTestData } from '../helper.js';

const { tani } = await importWithTestData(['src/lib/tani.js']);

test('bibit: daftar, detail, error', () => {
  assert.match(tani.bibitPanduan('').teks, /cabai/);
  assert.match(tani.bibitPanduan('cabai').teks, /Semaikan/);
  assert.throws(() => tani.bibitPanduan('strawberry'), /tidak ada di bank/);
});

test('pupuk: dosis per fase & error', () => {
  const padi = tani.pupukKalk({ komoditas: 'padi', luasM2: 10000, fase: 'vegetatif' });
  assert.equal(padi.kebutuhan.urea, 100);
  assert.ok(padi.biaya > 0);
  const generatif = tani.pupukKalk({ komoditas: 'jagung', luasM2: 5000, fase: 'generatif' });
  assert.equal(generatif.kebutuhan.urea, 75);
  assert.throws(() => tani.pupukKalk({ komoditas: 'apel', luasM2: 1000 }), /tidak ada/);
  assert.throws(() => tani.pupukKalk({ komoditas: 'padi', luasM2: 1 }), /10-1.000.000/);
});

test('tanam luas: populasi grid & error', () => {
  const r = tani.tanamLuasKalk({ panjangM: 100, lebarM: 100, jarakTanam: '50x50' });
  assert.equal(r.bibit, 40000);
  assert.equal(r.perHa, 40000);
  const r2 = tani.tanamLuasKalk({ panjangM: 10, lebarM: 10, jarakTanam: '40x25' });
  assert.ok(r2.bibit > 0);
  assert.throws(() => tani.tanamLuasKalk({ panjangM: 100, lebarM: 100, jarakTanam: '99x99' }), /tidak dikenal/);
  assert.throws(() => tani.tanamLuasKalk({ panjangM: -5, lebarM: 10 }), /1-10.000/);
});

test('hidroponik: daftar & detail & ppm', () => {
  assert.match(tani.hidroponikPanduan('').teks, /1050/);
  const rakit = tani.hidroponikPanduan('rakit_apung');
  assert.match(rakit.teks, /Styrofoam/);
  assert.throws(() => tani.hidroponikPanduan('aeroponik'), /tidak ada di bank/);
});

test('irigasi: debit & error', () => {
  const r = tani.irigasiKalk({ luasHa: 1, komoditas: 'padi', et0: 5 });
  assert.equal(r.mmPerHari, 30);
  assert.equal(r.literPerDetik, 3.47);
  assert.throws(() => tani.irigasiKalk({ luasHa: 0 }), /0,01-10.000/);
});

test('ayam kampung: bank & detail', () => {
  assert.match(tani.ayamKampungPanduan('').teks, /pedaging|telur/);
  assert.match(tani.ayamKampungPanduan('telur').teks, /120-150 butir/);
  assert.throws(() => tani.ayamKampungPanduan('bebek).teks'), /tidak ada di bank/);
});

test('produksi persisten: catat, rekap, hapus', () => {
  tani.produksiCatat('u-tani', { telur: 100 }, { now: Date.now() - 3 * 86_400_000 });
  tani.produksiCatat('u-tani', { telur: 120 });
  const rekap = tani.produksiRekap('u-tani', 7);
  assert.equal(rekap.totalTelur, 220);
  assert.match(rekap.teks, /█/);
  const perbarui = tani.produksiCatat('u-tani', { telur: 130 });
  assert.equal(perbarui.diperbarui, true);
  assert.throws(() => tani.produksiRekap('u-kosong', 7), /Belum ada catatan/);
  const hapus = tani.produksiHapus('u-tani', tani.produksiRekap('u-tani').teks ? new Date(Date.now() + 7 * 3_600_000).toISOString().slice(0, 10) : '');
  assert.ok(hapus);
});

test('harga ternak & taksiran Schoorl', () => {
  const sapi = tani.ternakHargaKalk({ jenis: 'sapi', beratKg: 400, hariPemeliharaan: 30 });
  assert.equal(sapi.hargaJual, 18_000_000);
  assert.equal(sapi.biayaPakan, 750_000);
  const ekor = tani.ternakHargaKalk({ jenis: 'kambing', beratKg: 40, skema: 'per_ekor', hargaEkor: 2_500_000 });
  assert.equal(ekor.hargaJual, 2_500_000);
  assert.throws(() => tani.ternakHargaKalk({ jenis: 'unta', beratKg: 100 }), /tidak dikenal/);
  assert.throws(() => tani.ternakHargaKalk({ jenis: 'sapi', beratKg: 400, skema: 'per_ekor' }), /hargaEkor/);
  const taksir = tani.bobotTaksiran({ lingkarDadaCm: 180, panjangBadanCm: 150 });
  assert.equal(taksir.berat, 448.8);
  assert.throws(() => tani.bobotTaksiran({ lingkarDadaCm: 10, panjangBadanCm: 150 }), /50-300/);
});

test('ikan & pakan & POC', () => {
  assert.match(tani.ikanBudidaya('').teks, /lele/);
  assert.match(tani.ikanBudidaya('lele').teks, /60-90 hari/);
  assert.throws(() => tani.ikanBudidaya('salmon'), /tidak ada di bank/);
  assert.match(tani.pakanIkanPanduan('magot').teks, /40-45%/);
  assert.match(tani.pakanIkanPanduan('').teks, /pelet/);
  assert.match(tani.pocPanduan('mol_banana').teks, /kalium/);
  assert.match(tani.pocPanduan('').teks, /empok/);
});

test('mendaki & jalur & kemah', () => {
  const semua = tani.mendakiPanduan('');
  assert.match(semua.teks, /semeru/);
  assert.match(semua.teks, /daftar resmi|SINDO|SIMABA/i);
  const prau = tani.mendakiPanduan('prau');
  assert.match(prau.teks, /2565/);
  assert.throws(() => tani.mendakiPanduan('gunung buntu'), /tidak ada di bank/);

  const jalur = tani.jalurPendakian('merbabu', 'Selo');
  assert.match(jalur.teks, /5-6 jam/);
  const jalurDefault = tani.jalurPendakian('semeru');
  assert.match(jalurDefault.teks, /Ranu Pani/);
  assert.throws(() => tani.jalurPendakian('tangkuban perahu'), /tidak tersedia/);
  assert.throws(() => tani.jalurPendakian('merbabu', 'jalur langit'), /tidak ada di/);

  const kemah = tani.kemahChecklist({ hari: 3, orang: 6 });
  assert.match(kemah.teks, /Leave No Trace/);
  assert.match(kemah.teks, /Rp/);
});

test('pengamatan persisten: catat, list, rekap, hapus', () => {
  tani.pengamatanCatat('u-pg', { jenis: 'burung', nama: 'Kuntul', lokasi: 'Rawa Pening' });
  tani.pengamatanCatat('u-pg', { jenis: 'burung', nama: 'Kuntul', lokasi: 'Rawa Pening' });
  tani.pengamatanCatat('u-pg', { jenis: 'tanaman', nama: 'Kantong Semar' });
  assert.equal(tani.pengamatanList('u-pg', 'burung').length, 2);
  const rekap = tani.pengamatanRekap('u-pg');
  assert.match(rekap.teks, /Kuntul — 2×/);
  assert.throws(() => tani.pengamatanCatat('u-pg', { jenis: 'kupu-kupu', nama: 'x' }), /burung atau tanaman/);
  assert.throws(() => tani.pengamatanCatat('u-pg', { jenis: 'burung', nama: '' }), /wajib diisi/);
  const hapus = tani.pengamatanHapus('u-pg', 'pg-1');
  assert.equal(hapus.sisa, 2);
  assert.throws(() => tani.pengamatanHapus('u-pg', 'pg-99'), /tidak ada/);
});

test('bank list lengkap', () => {
  const bank = tani.taniBankList();
  assert.ok(bank.bibit.length >= 8);
  assert.ok(bank.gunung.length >= 8);
  assert.ok(bank.ikan.length >= 5);
  assert.ok(bank.pakan.length >= 6);
});
