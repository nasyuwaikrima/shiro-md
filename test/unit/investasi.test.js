// Test kalkulator investasi: dividen, SBN, DCA, risk/reward, jurnal trading
// persisten, position sizing, emas, pelunasan utang, inflasi, net worth, KUR.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { importWithTestData } from '../helper.js';

const { investasi } = await importWithTestData(['src/lib/investasi.js']);

const DATA_DIR = process.env.SHIRO_DATA_DIR ?? '';
const USER = '62810@s.whatsapp.net';

test('dividenHitung & passiveIncome: proyeksi yield dan modal dibutuhkan', () => {
  const d = investasi.dividenHitung({ modal: 100_000_000, yieldPersen: 6 });
  assert.equal(d.perTahun, 6_000_000);
  assert.equal(d.perBulan, 500_000);
  assert.equal(d.yieldWajar, true);
  assert.match(d.catatan, /wajar/i);

  const tinggi = investasi.dividenHitung({ modal: 10_000_000, yieldPersen: 20 });
  assert.equal(tinggi.yieldWajar, false);
  assert.match(tinggi.catatan, /value trap/i);

  const p = investasi.passiveIncome({ targetBulanan: 5_000_000, yieldPersen: 6 });
  assert.equal(p.perTahun, 60_000_000);
  assert.equal(p.modalDibutuhkan, 1_000_000_000);

  assert.throws(() => investasi.passiveIncome({ targetBulanan: 5_000_000, yieldPersen: 0 }), /Yield/);
  assert.throws(() => investasi.dividenHitung({ modal: -1, yieldPersen: 5 }), /Modal/);
});

test('sbnYield: kupon atas nominal, yield efektif atas harga beli', () => {
  const par = investasi.sbnYield({ nominal: 10_000_000, kuponPersen: 6.5, tenorTahun: 5 });
  assert.equal(par.kuponPerTahun, 650_000);
  assert.equal(par.kuponPerBulan, 54_167);
  assert.equal(par.yieldPersen, 6.5);
  assert.equal(par.totalKupon, 3_250_000);

  const diskon = investasi.sbnYield({
    nominal: 10_000_000,
    kuponPersen: 6.5,
    hargaBeli: 9_500_000,
    tenorTahun: 5,
  });
  assert.equal(diskon.yieldPersen, 6.84);

  assert.throws(() => investasi.sbnYield({ nominal: 10_000_000, kuponPersen: 6.5, tenorTahun: 0 }), /Tenor/);
});

test('sbnSimulasi: kupon tidak majemuk, tabel per tahun sederhana', () => {
  const s = investasi.sbnSimulasi({ modal: 10_000_000, kuponPersen: 6.5, tahun: 3 });
  assert.equal(s.kuponPerTahun, 650_000);
  assert.equal(s.totalKupon, 1_950_000);
  assert.equal(s.tabel.length, 3);
  assert.deepEqual(s.tabel[2], { tahun: 3, kupon: 650_000, totalKupon: 1_950_000 });
  assert.match(s.catatan, /tidak otomatis majemuk/i);
});

test('dcaSimulasi: kasus manual 1jt × 2 bulan, harga 100→200', () => {
  const d = investasi.dcaSimulasi({ setoranBulanan: 1_000_000, bulan: 2, hargaAwal: 100, hargaAkhir: 200 });
  assert.equal(d.totalSetoran, 2_000_000);
  assert.equal(d.unitTotal, 15_000);
  assert.equal(d.rataRataHarga, 133.33);
  assert.equal(d.nilaiAkhir, 3_000_000);
  assert.equal(d.profit, 1_000_000);
  assert.equal(d.profitPersen, 50);

  const satu = investasi.dcaSimulasi({ setoranBulanan: 100_000, bulan: 1, hargaAwal: 50, hargaAkhir: 50 });
  assert.equal(satu.unitTotal, 2_000);

  assert.throws(
    () => investasi.dcaSimulasi({ setoranBulanan: 100_000, bulan: 2, hargaAwal: 0, hargaAkhir: 100 }),
    /Harga awal/,
  );
});

test('riskReward: rasio, kelayakan, dan validasi urutan harga', () => {
  const rr = investasi.riskReward({ entry: 5000, stop: 4800, target: 5600 });
  assert.equal(rr.riskPerUnit, 200);
  assert.equal(rr.rewardPerUnit, 600);
  assert.equal(rr.rr, 3);
  assert.equal(rr.layak, true);

  const tipis = investasi.riskReward({ entry: 5000, stop: 4800, target: 5200 });
  assert.equal(tipis.rr, 1);
  assert.equal(tipis.layak, false);

  assert.throws(() => investasi.riskReward({ entry: 5000, stop: 5000, target: 6000 }), /Stop loss/);
  assert.throws(() => investasi.riskReward({ entry: 5000, stop: 4800, target: 5000 }), /Target/);
});

test('jurnalCatat: win/loss otomatis, rekap winRate, bersih, persisten di file', () => {
  const w1 = investasi.jurnalCatat(USER, { aset: 'BBCA', arah: 'buy', masuk: 100, keluar: 110, lot: 10 });
  assert.match(w1.id, /^jt-/);
  assert.equal(w1.profit, 100);
  assert.equal(w1.hasil, 'win');

  const w2 = investasi.jurnalCatat(USER, { aset: 'BBRI', arah: 'sell', masuk: 100, keluar: 90, lot: 10 });
  assert.equal(w2.profit, 100);
  assert.equal(w2.hasil, 'win');

  const l1 = investasi.jurnalCatat(USER, { aset: 'TLKM', arah: 'buy', masuk: 100, keluar: 95, lot: 10, catatan: 'salah entry' });
  assert.equal(l1.profit, -50);
  assert.equal(l1.hasil, 'loss');

  assert.throws(
    () => investasi.jurnalCatat(USER, { aset: 'GOOG', arah: 'hold', masuk: 100, keluar: 110 }),
    /Arah harus buy atau sell/,
  );

  const rekap = investasi.jurnalRekap(USER);
  assert.equal(rekap.total, 3);
  assert.equal(rekap.win, 2);
  assert.equal(rekap.loss, 1);
  assert.equal(rekap.winRate, 66.67);
  assert.equal(rekap.profitTotal, 150);
  assert.equal(rekap.terbesarMenang, 100);
  assert.equal(rekap.terbesarRugi, -50);

  const file = JSON.parse(readFileSync(join(DATA_DIR, 'trading-journal.json'), 'utf8'));
  assert.equal(file[USER].length, 3);
  assert.equal(file[USER][0].aset, 'TLKM');

  assert.equal(investasi.jurnalBersih(USER), true);
  assert.equal(investasi.jurnalBersih(USER), false);
  assert.equal(investasi.jurnalRekap(USER).total, 0);
  const fileKosong = JSON.parse(readFileSync(join(DATA_DIR, 'trading-journal.json'), 'utf8'));
  assert.equal(USER in fileKosong, false);
});

test('positionSizing: kasus manual risiko 1% entry 5000 stop 4800', () => {
  const s = investasi.positionSizing({ modal: 10_000_000, risikoPersen: 1, entry: 5000, stop: 4800 });
  assert.equal(s.risikoRupiah, 100_000);
  assert.equal(s.risikoPerUnit, 200);
  assert.equal(s.unit, 500);
  assert.equal(s.nilaiPosisi, 2_500_000);
  assert.equal(s.pctModal, 25);

  const risiko1 = investasi.positionSizing({ modal: 5_000_000, entry: 100, stop: 99 });
  assert.equal(risiko1.risikoPersen, 1);
  assert.equal(risiko1.risikoRupiah, 50_000);
  assert.equal(risiko1.unit, 50_000);

  assert.throws(() => investasi.positionSizing({ modal: 50_000, entry: 100, stop: 90 }), /Modal harus angka/);
  assert.throws(() => investasi.positionSizing({ modal: 1_000_000, risikoPersen: 15, entry: 100, stop: 90 }), /Risiko per trade/);
  assert.throws(() => investasi.positionSizing({ modal: 1_000_000, entry: 100, stop: 110 }), /Stop loss/);
});

test('emasHitung: dua mode gram dan budget', () => {
  const perGram = investasi.emasHitung({ gramBeli: 10, hargaGram: 1_300_000 });
  assert.equal(perGram.mode, 'gram');
  assert.equal(perGram.biaya, 13_000_000);

  const perBudget = investasi.emasHitung({ budget: 6_500_000, hargaGram: 1_300_000 });
  assert.equal(perBudget.mode, 'budget');
  assert.equal(perBudget.gram, 5);
  assert.equal(perBudget.biaya, 6_500_000);

  assert.throws(
    () => investasi.emasHitung({ gramBeli: 5, budget: 5_000_000, hargaGram: 1_300_000 }),
    /Pilih salah satu/,
  );
  assert.throws(() => investasi.emasHitung({ hargaGram: 1_300_000 }), /Isi gram beli atau budget/);
});

test('emasSimulasi: proyeksi nilai & kenaikan per tahun', () => {
  const e = investasi.emasSimulasi({ gram: 10, hargaSekarang: 1_300_000, targetHarga: 1_430_000, tahun: 2 });
  assert.equal(e.nilaiSekarang, 13_000_000);
  assert.equal(e.nilaiTarget, 14_300_000);
  assert.equal(e.kenaikan, 1_300_000);
  assert.equal(e.kenaikanPersen, 10);
  assert.equal(e.perTahunPersen, 5);

  const tanpaTahun = investasi.emasSimulasi({ gram: 1, hargaSekarang: 1_000_000, targetHarga: 1_100_000 });
  assert.equal(tanpaTahun.tahun, null);
  assert.equal(tanpaTahun.perTahunPersen, null);
  assert.throws(
    () => investasi.emasSimulasi({ gram: 1, hargaSekarang: 1_000_000, targetHarga: 1_100_000, tahun: 51 }),
    /Tahun harus 1-50/,
  );
});

test('pelunasanUtang: snowball vs avalanche, ekstra mempercepat & hemat bunga', () => {
  const daftar = [
    { nama: 'Kartu Kredit', sisa: 4_000_000, bungaPersen: 20, angsuranMin: 400_000 },
    { nama: 'KTA', sisa: 2_000_000, bungaPersen: 10, angsuranMin: 300_000 },
  ];
  const snow = investasi.pelunasanUtang({ utang: daftar, ekstraBulanan: 1_000_000, metode: 'snowball' });
  assert.equal(snow.urutan[0].nama, 'KTA');
  assert.equal(snow.urutan[1].bulanLunas, 5);
  assert.equal(snow.bulanLunas, 5);
  assert.equal(snow.totalBunga, 219_853);
  assert.ok(snow.tanpaEkstra.totalBunga > snow.totalBunga);
  assert.ok(snow.tanpaEkstra.bulanLunas > snow.bulanLunas);

  const aval = investasi.pelunasanUtang({ utang: daftar, ekstraBulanan: 1_000_000, metode: 'avalanche' });
  assert.equal(aval.urutan[0].nama, 'Kartu Kredit');
  assert.equal(aval.bulanLunas, 4);
  assert.equal(aval.totalBunga, 184_825);
  assert.ok(aval.totalBunga < snow.totalBunga);
  assert.ok(aval.urutan.every((u) => u.bulanLunas >= 1 && u.bulanLunas <= aval.bulanLunas));

  assert.throws(() => investasi.pelunasanUtang({ utang: [], ekstraBulanan: 0, metode: 'snowball' }), /1-20/);
  assert.throws(() => investasi.pelunasanUtang({ utang: daftar, metode: 'ngawur' }), /Metode harus snowball/);
});

test('inflasiNilai: 1jt setelah 10 tahun inflasi 3,5% ≈ 700rb', () => {
  const i = investasi.inflasiNilai({ nominal: 1_000_000, tahunLalu: 10 });
  assert.equal(i.inflasiPersen, 3.5);
  assert.ok(i.dayaBeli > 700_000 && i.dayaBeli < 715_000);
  assert.equal(i.dayaBeli, 708_919);
  assert.equal(i.kenaikanHarga, 1_410_599);
  assert.ok(i.hilangPersen > 29 && i.hilangPersen < 30);

  assert.throws(() => investasi.inflasiNilai({ nominal: 1_000_000, tahunLalu: 0 }), /Tahun harus 1-100/);
  assert.throws(() => investasi.inflasiNilai({ nominal: 1_000_000, tahunLalu: 101 }), /Tahun harus 1-100/);
});

test('netWorth: total, rasio utang, dan kategori sehat', () => {
  const nw = investasi.netWorth({
    aset: [
      { nama: 'Rumah', nilai: 500_000_000 },
      { nama: 'Emas', nilai: 50_000_000 },
    ],
    hutang: [{ nama: 'KPR', nilai: 200_000_000 }],
  });
  assert.equal(nw.totalAset, 550_000_000);
  assert.equal(nw.totalHutang, 200_000_000);
  assert.equal(nw.netWorth, 350_000_000);
  assert.equal(nw.rasioUtang, 36.36);
  assert.equal(nw.kategori, 'Sehat');

  const berat = investasi.netWorth({
    aset: [{ nama: 'Motor', nilai: 10_000_000 }],
    hutang: [{ nama: 'Paylater', nilai: 8_000_000 }],
  });
  assert.equal(berat.rasioUtang, 80);
  assert.equal(berat.kategori, 'Waspada');

  const bersih = investasi.netWorth();
  assert.deepEqual(bersih, { totalAset: 0, totalHutang: 0, netWorth: 0, rasioUtang: 0, sehat: true, kategori: 'Sehat' });

  assert.throws(
    () => investasi.netWorth({ aset: [{ nama: 'X', nilai: -1 }] }),
    /Nilai aset/,
  );
  const panjang = Array.from({ length: 51 }, (_, i) => ({ nama: `a${i}`, nilai: 1 }));
  assert.throws(() => investasi.netWorth({ aset: panjang }), /maksimal 50/);
});

test('kurSimulasi: angsuran anuitas, total bunga, tabel per tahun', () => {
  const kur = investasi.kurSimulasi({ pokok: 10_000_000, tenorBulan: 12 });
  assert.equal(kur.bungaPersen, 6);
  assert.equal(kur.angsuranPerBulan, 860_664);
  assert.equal(kur.totalBunga, 327_972);
  assert.equal(kur.totalBayar, 10_327_972);
  assert.equal(kur.tabel.length, 1);
  assert.equal(kur.tabel[0].sisa, 0);
  assert.equal(kur.tabel[0].pokok + kur.tabel[0].bunga, kur.tabel[0].total);

  const limaTahun = investasi.kurSimulasi({ pokok: 50_000_000, bungaPersen: 6, tenorBulan: 60 });
  assert.equal(limaTahun.tabel.length, 5);
  assert.equal(limaTahun.tabel[4].sisa, 0);
  assert.ok(limaTahun.angsuranPerBulan < limaTahun.tabel[0].total / 12);

  assert.throws(() => investasi.kurSimulasi({ pokok: 100_000, tenorBulan: 12 }), /Pokok KUR/);
  assert.throws(() => investasi.kurSimulasi({ pokok: 10_000_000, tenorBulan: 2 }), /Tenor harus 3-60/);
});
