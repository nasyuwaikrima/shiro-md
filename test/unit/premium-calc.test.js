// Test kalkulator premium lokal: parsing angka, hitungan, dan gate premium.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { importWithTestData } from '../helper.js';

const { 'premium-calc': calc, utility } = await importWithTestData([
  'src/lib/premium-calc.js',
  'src/commands/utility.js',
]);

test('parseAngka: ribuan titik dan desimal koma/titik', () => {
  assert.equal(calc.parseAngka('Rp 1.000.000'), 1000000);
  assert.equal(calc.parseAngka('1.000.000'), 1000000);
  assert.equal(calc.parseAngka('1.500,5'), 1500.5);
  assert.equal(calc.parseAngka('65.5'), 65.5);
  assert.ok(Number.isNaN(calc.parseAngka('')));
});

test('zakatMal: di bawah nisab tidak wajib, di atas nisab 2,5%', () => {
  const rendah = calc.zakatMal(50_000_000);
  assert.equal(rendah.wajib, false);
  assert.equal(rendah.zakat, 0);

  const kena = calc.zakatMal(100_000_000);
  assert.equal(kena.wajib, true);
  assert.equal(kena.zakat, 2_500_000);
  assert.throws(() => calc.zakatMal(-1), /Harta/);
});

test('cicilan: bunga 0 dan anuitas', () => {
  const nol = calc.cicilan(12_000_000, 0, 12);
  assert.equal(nol.perBulan, 1_000_000);
  assert.equal(nol.totalBunga, 0);

  const anuitas = calc.cicilan(10_000_000, 12, 12);
  assert.equal(anuitas.perBulan, 888_488);
  assert.equal(anuitas.totalBayar, 10_661_855);
  assert.equal(anuitas.totalBunga, 661_855);
  assert.throws(() => calc.cicilan(1000, 1, 0), /Tenor/);
});

test('bmi: kategori dan batas validasi', () => {
  assert.deepEqual(calc.bmi(70, 175), { bmi: 22.9, kategori: 'Normal' });
  assert.equal(calc.bmi(45, 170).kategori, 'Kurang');
  assert.equal(calc.bmi(80, 170).kategori, 'Berlebih');
  assert.equal(calc.bmi(100, 170).kategori, 'Obesitas');
  assert.throws(() => calc.bmi(0, 170), /Berat/);
});

test('diskon: potongan dan harga bayar', () => {
  assert.deepEqual(calc.diskon(200_000, 15), {
    harga: 200_000,
    persen: 15,
    potongan: 30_000,
    bayar: 170_000,
  });
  assert.throws(() => calc.diskon(1000, 150), /Diskon/);
});

function ctxHitung(text, overrides = {}) {
  const sent = {
    reply: /** @type {string[]} */ ([]),
    kartu: /** @type {any[]} */ ([]),
    premium: /** @type {string[]} */ ([]),
  };
  const parts = String(text).trim().split(/\s+/).filter(Boolean);
  const ctx = {
    m: { chat: '6281@s.whatsapp.net', sender: '6281@s.whatsapp.net', key: { id: 'x' } },
    sock: { sendMessage: async () => ({}) },
    text: parts.slice(1).join(' '),
    args: parts.slice(1),
    command: 'hitung',
    isPremium: true,
    isOwner: false,
    reply: async (t) => sent.reply.push(t),
    alert: {
      card: async (c) => {
        sent.kartu.push(c);
        return {};
      },
      premiumAlert: async (t) => sent.premium.push(t),
    },
    ...overrides,
  };
  return { ctx, sent };
}

test('.hitung zakat: pengguna free ditolak dengan promo premium', async () => {
  const { ctx, sent } = ctxHitung('hitung zakat 100000000', { isPremium: false });
  await utility.handle(ctx);
  assert.equal(sent.premium.length, 1);
  assert.match(sent.premium[0], /premium/i);
  assert.equal(sent.kartu.length, 0);
});

test('.hitung zakat: premium dapat kartu hasil', async () => {
  const { ctx, sent } = ctxHitung('hitung zakat 100.000.000');
  await utility.handle(ctx);
  assert.equal(sent.kartu.length, 1);
  assert.match(sent.kartu[0].body, /2\.500\.000/);
});

test('.hitung cicilan/bmi/diskon: hasil dan input salah', async () => {
  const cicilan = ctxHitung('hitung cicilan 10000000 12 12');
  await utility.handle(cicilan.ctx);
  assert.match(cicilan.sent.kartu[0].body, /888\.488/);

  const bmi = ctxHitung('hitung bmi 70 175');
  await utility.handle(bmi.ctx);
  assert.match(bmi.sent.kartu[0].body, /22\.9/);
  assert.match(bmi.sent.kartu[0].body, /Normal/);

  const diskon = ctxHitung('hitung diskon 200000 15');
  await utility.handle(diskon.ctx);
  assert.match(diskon.sent.kartu[0].body, /170\.000/);

  const kurang = ctxHitung('hitung bmi 70');
  await utility.handle(kurang.ctx);
  assert.match(kurang.sent.reply[0], /Format: \.hitung bmi/);

  const ppn = ctxHitung('hitung ppn 1000000');
  await utility.handle(ppn.ctx);
  assert.match(ppn.sent.kartu[0].body, /110\.000/);
  assert.match(ppn.sent.kartu[0].body, /1\.110\.000/);

  const pph = ctxHitung('hitung pph 120000000');
  await utility.handle(pph.ctx);
  assert.match(pph.sent.kartu[0].body, /9\.000\.000/);
  assert.match(pph.sent.kartu[0].body, /Neto/);

  const thr = ctxHitung('hitung thr 6000000 8');
  await utility.handle(thr.ctx);
  assert.match(thr.sent.kartu[0].body, /4\.000\.000/);

  const thrSalah = ctxHitung('hitung thr 6000000 13');
  await utility.handle(thrSalah.ctx);
  assert.match(thrSalah.sent.reply[0], /❌ Masa kerja harus 0-12/);
});

test('splitBill: pembulatan ke atas, tanpa pembulatan, dan validasi', () => {
  const s = calc.splitBill(250_000, 4, { pembulatan: 1000 });
  assert.equal(s.perOrang, 63_000);
  assert.equal(s.kumpul, 252_000);
  assert.equal(s.sisa, 2_000);

  const bulat = calc.splitBill(200_000, 4);
  assert.equal(bulat.perOrang, 50_000);
  assert.equal(bulat.sisa, 0);

  const naik = calc.splitBill(100_000, 3, { pembulatan: 1000 });
  assert.equal(naik.perOrang, 34_000);
  assert.equal(naik.kumpul, 102_000);
  assert.equal(naik.sisa, 2_000);

  assert.throws(() => calc.splitBill(0, 3), /Total tagihan/);
  assert.throws(() => calc.splitBill(100_000, 0), /Jumlah orang harus 1-500/);
  assert.throws(() => calc.splitBill(100_000, 3, { pembulatan: -5 }), /Pembulatan/);
});

test('hppMargin: harga jual dari HPP + margin, validasi rentang', () => {
  const h = calc.hppMargin(15_000, 5_000, { margin: 30 });
  assert.equal(h.hpp, 20_000);
  assert.equal(h.hargaJual, 26_000);
  assert.equal(h.laba, 6_000);

  const tanpaMargin = calc.hppMargin(10_000, 0);
  assert.equal(tanpaMargin.margin, 30);
  assert.equal(tanpaMargin.hargaJual, 13_000);

  assert.throws(() => calc.hppMargin(-1, 0), /Modal per unit/);
  assert.throws(() => calc.hppMargin(1000, 'x'), /Biaya per unit/);
  assert.throws(() => calc.hppMargin(1000, 0, { margin: 900 }), /Margin/);
});

test('investasiMajemuk: bunga majemuk + tabel checkpoint', () => {
  const inv = calc.investasiMajemuk(1_000_000, 100_000, 12, 12);
  assert.ok(inv.saldoAkhir > inv.totalSetoran);
  assert.equal(inv.totalBunga, inv.saldoAkhir - inv.totalSetoran);
  assert.ok(inv.tabel.at(-1).bulan === 12);
  assert.ok(inv.tabel.at(-1).saldo === inv.saldoAkhir);
  const tanpaSetoran = calc.investasiMajemuk(1_000_000, 0, 12, 12);
  assert.equal(tanpaSetoran.totalSetoran, 1_000_000);
  assert.ok(tanpaSetoran.saldoAkhir > 1_000_000);

  assert.throws(() => calc.investasiMajemuk(-5, 0, 12, 12), /Setoran awal/);
  assert.throws(() => calc.investasiMajemuk(0, 100_000, 200, 12), /Bunga tahunan harus 0-100/);
  assert.throws(() => calc.investasiMajemuk(0, 100_000, 12, 0), /Tenor harus 1-600/);
});

test('ppn/pph21/thrProrata: pajak barang, lapisan progresif, THR prorata', () => {
  const t = calc.ppn(1_000_000);
  assert.equal(t.persen, 11);
  assert.equal(t.pajak, 110_000);
  assert.equal(t.total, 1_110_000);
  const kustom = calc.ppn(1_000_000, { persen: 10 });
  assert.equal(kustom.pajak, 100_000);
  assert.throws(() => calc.ppn(-5), /Harga/);
  assert.throws(() => calc.ppn(1000, { persen: 200 }), /PPN harus 0-100/);

  const pph = calc.pph21(120_000_000);
  assert.equal(pph.pajak, 12_000_000);
  assert.equal(pph.neto, 108_000_000);
  assert.equal(pph.rincian[0].persen, 5);
  assert.equal(pph.rincian[0].pajak, 3_000_000);
  assert.equal(pph.rincian[1].persen, 15);
  assert.equal(pph.rincian[1].pajak, 9_000_000);

  const besar = calc.pph21(600_000_000);
  const totalLapis = besar.rincian.reduce((s, r) => s + r.pajak, 0);
  assert.equal(besar.pajak, totalLapis);
  assert.ok(besar.rincian.length >= 4);

  const nol = calc.pph21(0);
  assert.equal(nol.pajak, 0);
  assert.equal(nol.rincian.length, 0);
  assert.throws(() => calc.pph21(-1), /Penghasilan bruto/);

  const thr = calc.thrProrata(6_000_000, 8);
  assert.equal(thr.thr, 4_000_000);
  assert.equal(thr.proporsi, 67);
  const setahun = calc.thrProrata(6_000_000, 12);
  assert.equal(setahun.thr, 6_000_000);
  assert.throws(() => calc.thrProrata(0, 12), /Gaji bulanan/);
  assert.throws(() => calc.thrProrata(6_000_000, 13), /Masa kerja harus 0-12/);
});

test('.hitung ekspresi biasa tetap gratis untuk semua pengguna', async () => {
  const { ctx, sent } = ctxHitung('hitung (12 + 8) * 3', { isPremium: false });
  await utility.handle(ctx);
  assert.equal(sent.premium.length, 0);
  assert.equal(sent.kartu.length, 1);
  assert.match(sent.kartu[0].body, /60/);
});
