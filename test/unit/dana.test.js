// Test kalkulator keuangan pribadi: renovasi, anggaran, dana darurat,
// asuransi jiwa, denda pajak, kartu kredit, pernikahan, pensiun, dan rumah.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  parseAngka,
  renovasiHitung, formatRenovasi,
  budgeting, budgetCek, formatBudgeting, formatBudgetCek,
  danaDarurat, formatDanaDarurat,
  asuransiJiwa, formatAsuransiJiwa,
  dendaPajak, formatDendaPajak,
  kreditKartu, formatKreditKartu,
  nikahHitung, formatNikah,
  pensiunHitung, formatPensiun,
  rumahBiaya, formatRumahBiaya,
} from '../../src/lib/dana.js';

test('parseAngka: format chat ribuan dan desimal', () => {
  assert.equal(parseAngka('Rp 2.500.000'), 2_500_000);
  assert.equal(parseAngka('1.000.000'), 1_000_000);
  assert.equal(parseAngka('2,5'), 2.5);
  assert.ok(Number.isNaN(parseAngka('')));
});

test('renovasiHitung: 3 tingkat, rincian material/jasa, dan item tambahan', () => {
  const ringan = renovasiHitung({ luasM2: 50, tingkat: 'ringan' });
  assert.equal(ringan.tarifPerM2, 750_000);
  assert.equal(ringan.biayaRenovasi, 37_500_000);
  assert.equal(ringan.material, 20_625_000);
  assert.equal(ringan.jasa, 16_875_000);
  assert.equal(ringan.total, 37_500_000);

  assert.equal(renovasiHitung({ luasM2: 50, tingkat: 'sedang' }).biayaRenovasi, 125_000_000);
  assert.equal(renovasiHitung({ luasM2: 50, tingkat: 'berat' }).biayaRenovasi, 275_000_000);

  const plus = renovasiHitung({
    luasM2: 50,
    tingkat: 'ringan',
    item: [
      { nama: 'Kolam renang', biaya: 50_000_000 },
      { nama: 'Carport', biaya: 12_500_000 },
    ],
  });
  assert.equal(plus.totalItem, 62_500_000);
  assert.equal(plus.total, 100_000_000);

  assert.throws(() => renovasiHitung({ luasM2: 5, tingkat: 'ringan' }), /angka 6-5\.000/);
  assert.throws(() => renovasiHitung({ luasM2: 5_500, tingkat: 'ringan' }), /angka 6-5\.000/);
  assert.throws(() => renovasiHitung({ luasM2: 50, tingkat: 'mewah' }), /Tingkat renovasi/);
});

test('budgeting: default 50/30/20, kustom, dan total persen >100 error', () => {
  const def = budgeting({ penghasilan: 10_000_000 });
  assert.equal(def.kebutuhan, 5_000_000);
  assert.equal(def.tabungan, 3_000_000);
  assert.equal(def.hiburan, 2_000_000);
  assert.equal(def.sisa, 0);
  assert.ok(def.saran.length > 0);

  const kustom = budgeting({
    penghasilan: 10_000_000, kebutuhanPersen: 60, tabunganPersen: 30, hiburanPersen: 10,
  });
  assert.equal(kustom.kebutuhan, 6_000_000);
  assert.equal(kustom.tabungan, 3_000_000);
  assert.equal(kustom.hiburan, 1_000_000);
  assert.equal(kustom.sisaPersen, 0);

  assert.throws(() => budgeting({
    penghasilan: 10_000_000, kebutuhanPersen: 60, tabunganPersen: 30, hiburanPersen: 20,
  }), /melebihi 100/);
});

test('budgetCek: status aman/waspada/boros dan sisa', () => {
  const aman = budgetCek({ penghasilan: 10_000_000, kebutuhanNyata: 4_000_000 });
  assert.equal(aman.status, 'aman');
  assert.equal(aman.rasioPersen, 40);
  assert.equal(aman.sisa, 6_000_000);

  assert.equal(budgetCek({ penghasilan: 10_000_000, kebutuhanNyata: 7_000_000 }).status, 'waspada');
  assert.equal(budgetCek({ penghasilan: 10_000_000, kebutuhanNyata: 9_000_000 }).status, 'boros');

  const minus = budgetCek({ penghasilan: 10_000_000, kebutuhanNyata: 12_000_000 });
  assert.equal(minus.status, 'boros');
  assert.equal(minus.sisa, -2_000_000);
});

test('danaDarurat: target 6/9/12 bulan sesuai status kerja dan progres', () => {
  const karyawan = danaDarurat({ pengeluaranBulanan: 2_000_000, statusKerja: 'karyawan' });
  assert.equal(karyawan.bulanIdeal, 6);
  assert.equal(karyawan.target, 12_000_000);
  assert.equal(karyawan.sisa, 12_000_000);
  assert.equal(karyawan.bulanKejar, 6);
  assert.equal(karyawan.status, 'belum');

  assert.equal(danaDarurat({ pengeluaranBulanan: 2_000_000, statusKerja: 'freelance' }).target, 18_000_000);
  assert.equal(danaDarurat({ pengeluaranBulanan: 2_000_000, statusKerja: 'usaha' }).target, 24_000_000);

  const setengah = danaDarurat({ pengeluaranBulanan: 2_000_000, statusKerja: 'karyawan', sudahTerkumpul: 6_000_000 });
  assert.equal(setengah.status, 'setengah');
  assert.equal(setengah.sisa, 6_000_000);

  const aman = danaDarurat({ pengeluaranBulanan: 2_000_000, statusKerja: 'karyawan', sudahTerkumpul: 12_000_000 });
  assert.equal(aman.status, 'aman');
  assert.equal(aman.sisa, 0);
  assert.equal(aman.bulanKejar, 0);

  assert.throws(() => danaDarurat({ pengeluaranBulanan: 2_000_000, statusKerja: 'bekerja' }), /Status kerja/);
});

test('asuransiJiwa: formula 10x penghasilan + utang - dana dan premi naik per umur', () => {
  const hasil = asuransiJiwa({
    penghasilanTahunan: 120_000_000, tanggungan: 2, utang: 200_000_000, dana: 50_000_000,
  });
  assert.equal(hasil.rekomendasi, 1_350_000_000);
  assert.equal(hasil.premiRate, 0.7);
  assert.equal(hasil.premiEstimasi, 9_450_000);

  const muda = asuransiJiwa({ penghasilanTahunan: 120_000_000, umur: 25 });
  const paruhBaya = asuransiJiwa({ penghasilanTahunan: 120_000_000, umur: 45 });
  const tua = asuransiJiwa({ penghasilanTahunan: 120_000_000, umur: 65 });
  assert.equal(muda.rekomendasi, 1_200_000_000);
  assert.ok(muda.premiEstimasi < hasil.premiEstimasi);
  assert.ok(hasil.premiEstimasi < paruhBaya.premiEstimasi);
  assert.ok(paruhBaya.premiEstimasi < tua.premiEstimasi);

  assert.throws(() => asuransiJiwa({ penghasilanTahunan: 120_000_000, tanggungan: 99 }), /tanggungan/i);
  assert.throws(() => asuransiJiwa({ penghasilanTahunan: 120_000_000, umur: 16 }), /Umur/);
});

test('dendaPajak: 2% per bulan penuh, cap 25%, dan hari 0', () => {
  const telat30 = dendaPajak({ pokokPajak: 2_000_000, hariTelat: 30 });
  assert.equal(telat30.bulanTelat, 1);
  assert.equal(telat30.denda, 40_000);
  assert.equal(telat30.total, 2_040_000);
  assert.equal(telat30.rincian.length, 1);

  const telat45 = dendaPajak({ pokokPajak: 2_000_000, hariTelat: 45 });
  assert.equal(telat45.bulanTelat, 2);
  assert.equal(telat45.denda, 80_000);
  assert.equal(telat45.total, 2_080_000);

  const nol = dendaPajak({ pokokPajak: 2_000_000, hariTelat: 0 });
  assert.equal(nol.bulanTelat, 0);
  assert.equal(nol.denda, 0);
  assert.equal(nol.rincian.length, 0);
  assert.equal(nol.total, 2_000_000);

  const cap = dendaPajak({ pokokPajak: 2_000_000, hariTelat: 3_650 });
  assert.equal(cap.bulanTelat, 122);
  assert.equal(cap.denda, 500_000);
  assert.equal(cap.denda, cap.cap);
  assert.equal(cap.total, 2_500_000);

  assert.throws(() => dendaPajak({ pokokPajak: 50_000, hariTelat: 30 }), /100\.000-500\.000\.000/);
  assert.throws(() => dendaPajak({ pokokPajak: 2_000_000, hariTelat: 4_000 }), /3\.650/);
});

test('kreditKartu: minBayar, denda telat, dan simulasi 3 bulan menurun', () => {
  const hasil = kreditKartu({ tagihan: 5_000_000, bungaPersen: 2.5, hariTelat: 10 });
  assert.equal(hasil.minBayar, 500_000);
  assert.equal(hasil.bungaBulanan, 125_000);
  assert.equal(hasil.dendaTelat, 50_000);
  assert.equal(hasil.totalBayarMin, 675_000);

  assert.equal(hasil.simulasi.length, 3);
  assert.equal(hasil.simulasi[0].sisaAwal, 5_000_000);
  assert.equal(hasil.simulasi[0].sisaAkhir, 4_625_000);
  const sisa = hasil.simulasi.map((s) => s.sisaAkhir);
  assert.ok(sisa[0] > sisa[1]);
  assert.ok(sisa[1] > sisa[2]);
  assert.equal(hasil.sisa3Bulan, sisa[2]);

  const tanpaTelat = kreditKartu({ tagihan: 5_000_000 });
  assert.equal(tanpaTelat.dendaTelat, 0);
  assert.equal(tanpaTelat.totalBayarMin, 625_000);

  assert.throws(() => kreditKartu({ tagihan: 5_000 }), /Tagihan kartu kredit/);
  assert.throws(() => kreditKartu({ tagihan: 5_000_000, bungaPersen: 6 }), /0,5-5/);
});

test('nikahHitung: 3 paket, saran mahar, mahar custom, dan undangan', () => {
  const hemat = nikahHitung({ paket: 'hemat' });
  assert.equal(hemat.biayaPaket, 15_000_000);
  assert.equal(hemat.total, 15_000_000);
  assert.equal(hemat.mahar, 5_000_000);
  assert.equal(hemat.maharSaran, 5_000_000);
  assert.equal(hemat.rincian.length, 6);

  assert.equal(nikahHitung({ paket: 'standar' }).total, 50_000_000);
  const mewah = nikahHitung({ paket: 'mewah' });
  assert.equal(mewah.total, 150_000_000);
  assert.equal(mewah.mahar, 50_000_000);

  const custom = nikahHitung({ paket: 'hemat', mahar: 10_000_000, undangan: 200 });
  assert.equal(custom.mahar, 10_000_000);
  assert.equal(custom.biayaUndangan, 1_000_000);
  assert.equal(custom.total, 16_000_000);
  assert.equal(custom.totalDenganMahar, 26_000_000);

  const akad = nikahHitung({ paket: 'hemat', konsep: 'akad' });
  assert.equal(akad.total, 6_000_000);

  assert.throws(() => nikahHitung({ paket: 'sultan' }), /Paket nikah/);
  assert.throws(() => nikahHitung({ paket: 'hemat', konsep: 'nikah siri' }), /Konsep nikah/);
});

test('pensiunHitung: dana butuh, tabungan bulanan positif, dan validasi umur', () => {
  const hasil = pensiunHitung({ umurSekarang: 30, umurPensiun: 55, pengeluaranBulanan: 3_000_000 });
  assert.equal(hasil.danaButuh, 720_000_000);
  assert.ok(hasil.danaButuhNominal > hasil.danaButuh);
  assert.equal(hasil.danaButuhNominal, Math.round(720_000_000 * Math.pow(1.04, 25)));
  assert.ok(hasil.tabunganBulananButuh > 0);

  const siap = pensiunHitung({
    umurSekarang: 30, umurPensiun: 55, pengeluaranBulanan: 3_000_000, sudahTerkumpul: 2_000_000_000,
  });
  assert.equal(siap.status, 'siap');
  assert.equal(siap.tabunganBulananButuh, 0);

  assert.throws(
    () => pensiunHitung({ umurSekarang: 17, umurPensiun: 55, pengeluaranBulanan: 3_000_000 }),
    /angka 18-60/,
  );
  assert.throws(
    () => pensiunHitung({ umurSekarang: 55, umurPensiun: 55, pengeluaranBulanan: 3_000_000 }),
    /lebih tua/,
  );
  assert.throws(
    () => pensiunHitung({ umurSekarang: 30, umurPensiun: 25, pengeluaranBulanan: 3_000_000 }),
    /lebih tua/,
  );
});

test('rumahBiaya: beli total biaya 7,5% dari harga, jual 3%, dan validasi', () => {
  const beli = rumahBiaya({ harga: 1_000_000_000 });
  assert.equal(beli.jualBeli, 'beli');
  assert.equal(beli.rincian.length, 4);
  assert.equal(beli.totalBiaya, 75_000_000);
  assert.equal(beli.total, 1_075_000_000);

  const jual = rumahBiaya({ harga: 1_000_000_000, jualBeli: 'jual', tahunPunya: 3 });
  assert.equal(jual.totalBiaya, 30_000_000);
  assert.equal(jual.diterima, 970_000_000);
  assert.ok(jual.saran.some((s) => /subsidi/i.test(s)));

  const tua = rumahBiaya({ harga: 800_000_000, jualBeli: 'jual', tahunPunya: 7 });
  assert.ok(!tua.saran.some((s) => /subsidi/i.test(s)));

  assert.throws(() => rumahBiaya({ harga: 40_000_000 }), /50\.000\.000-50\.000\.000\.000/);
  assert.throws(() => rumahBiaya({ harga: 1_000_000_000, jualBeli: 'sewa' }), /beli, jual/);
});

test('semua format* menampilkan bullet ◉ dan disclaimer', () => {
  const contoh = {
    formatRenovasi: formatRenovasi(renovasiHitung({
      luasM2: 40, tingkat: 'sedang', item: [{ nama: 'Taman rooftop', biaya: 10_000_000 }],
    })),
    formatBudgeting: formatBudgeting(budgeting({ penghasilan: 8_000_000 })),
    formatBudgetCek: formatBudgetCek(budgetCek({ penghasilan: 8_000_000, kebutuhanNyata: 5_000_000 })),
    formatDanaDarurat: formatDanaDarurat(danaDarurat({ pengeluaranBulanan: 2_000_000, statusKerja: 'freelance' })),
    formatAsuransiJiwa: formatAsuransiJiwa(asuransiJiwa({ penghasilanTahunan: 100_000_000, tanggungan: 1 })),
    formatDendaPajak: formatDendaPajak(dendaPajak({ pokokPajak: 2_000_000, hariTelat: 45 })),
    formatKreditKartu: formatKreditKartu(kreditKartu({ tagihan: 5_000_000, hariTelat: 10 })),
    formatNikah: formatNikah(nikahHitung({ paket: 'standar', undangan: 400 })),
    formatPensiun: formatPensiun(pensiunHitung({
      umurSekarang: 30, umurPensiun: 55, pengeluaranBulanan: 3_000_000,
    })),
    formatRumahBiaya: formatRumahBiaya(rumahBiaya({ harga: 800_000_000, jualBeli: 'jual', tahunPunya: 7 })),
  };
  for (const [nama, teks] of Object.entries(contoh)) {
    assert.ok(teks.includes('◉'), `${nama} harus memuat bullet ◉`);
    assert.ok(teks.toLowerCase().includes('estimasi edukasi'), `${nama} harus memuat disclaimer`);
  }
  assert.equal(formatRenovasi(null), '');
  assert.equal(formatRumahBiaya(null), '');
});
