// Test fitur toko grup: pembukuan, stok, orderan, kupon, dan iuran kas.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { importWithTestData } from '../helper.js';

const { toko } = await importWithTestData(['src/lib/toko.js']);

const G_JUAL = '1203630jual@g.us';
const G_JUAL2 = '1203630jual2@g.us';
const G_TRIM = '1203630trim@g.us';
const G_STOK = '1203630stok@g.us';
const G_STOK2 = '1203630stok2@g.us';
const G_STOK3 = '1203630stok3@g.us';
const G_ORD = '1203630order@g.us';
const G_ORD2 = '1203630order2@g.us';
const G_KUPON = '1203630kupon@g.us';
const G_KUPON2 = '1203630kupon2@g.us';
const G_IURAN = '1203630iuran@g.us';
const G_IURAN2 = '1203630iuran2@g.us';
const G_LAIN = '1203630lain@g.us';

function bulanWibSekarang() {
  const d = new Date(Date.now() + 7 * 3600_000);
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
}

test('pembukuan: tambah → rekap omzet/laba/item terlaris per rentang', () => {
  const a = toko.pembukuanTambah(G_JUAL, { item: 'Kaos Polos', qty: 2, harga: 50_000, modal: 30_000 });
  assert.match(a.id, /^tr-[0-9a-f]{6}$/);
  assert.match(a.tanggal, /^\d{4}-\d{2}-\d{2}$/);
  toko.pembukuanTambah(G_JUAL, { item: 'Kaos Polos', qty: 1, harga: 50_000 });
  toko.pembukuanTambah(G_JUAL, { item: 'Kemeja', qty: 2, harga: 100_000, modal: 60_000 });

  const semua = toko.pembukuanRekap(G_JUAL);
  assert.equal(semua.jumlah, 3);
  assert.equal(semua.omzet, 350_000);
  assert.equal(semua.laba, 170_000);
  assert.equal(semua.itemTerlaris, 'Kaos Polos');
  assert.equal(semua.rentang, 'semua');

  const hari = toko.pembukuanRekap(G_JUAL, { rentang: 'hari' });
  assert.equal(hari.jumlah, 3);
  assert.equal(hari.omzet, 350_000);
  const minggu = toko.pembukuanRekap(G_JUAL, { rentang: 'minggu' });
  assert.equal(minggu.jumlah, 3);

  const kosong = toko.pembukuanRekap(G_LAIN);
  assert.deepEqual(kosong, { rentang: 'semua', omzet: 0, laba: 0, jumlah: 0, itemTerlaris: null });
});

test('pembukuan: validasi item/qty/harga/modal/rentang', () => {
  assert.throws(() => toko.pembukuanTambah(G_JUAL2, { item: '', qty: 1, harga: 1000 }), /wajib 1-60/);
  assert.throws(() => toko.pembukuanTambah(G_JUAL2, { item: 'x'.repeat(61), qty: 1, harga: 1000 }), /wajib 1-60/);
  assert.throws(() => toko.pembukuanTambah(G_JUAL2, { item: 'A', qty: 0, harga: 1000 }), /Qty harus/);
  assert.throws(() => toko.pembukuanTambah(G_JUAL2, { item: 'A', qty: 10_000, harga: 1000 }), /Qty harus/);
  assert.throws(() => toko.pembukuanTambah(G_JUAL2, { item: 'A', qty: 1, harga: -1 }), /Harga harus/);
  assert.throws(() => toko.pembukuanTambah(G_JUAL2, { item: 'A', qty: 1, harga: 1000, modal: -5 }), /Modal harus/);
  assert.throws(() => toko.pembukuanRekap(G_JUAL2, { rentang: 'tahun' }), /Rentang harus/);
  const gratis = toko.pembukuanTambah(G_JUAL2, { item: 'Sample', qty: 1, harga: 0 });
  assert.equal(gratis.harga, 0);
});

test('pembukuan: trim di 500 transaksi, yang terlama dibuang', () => {
  for (let i = 0; i < 505; i++) {
    toko.pembukuanTambah(G_TRIM, { item: `Item ${i}`, qty: 1, harga: 1000 });
  }
  const rekap = toko.pembukuanRekap(G_TRIM);
  assert.equal(rekap.jumlah, 500);
  assert.equal(rekap.omzet, 500_000);
  // Item 0-4 sudah ter-trim; penyintas pertama adalah Item 5.
  assert.equal(rekap.itemTerlaris, 'Item 5');
});

test('stok: add, masuk, keluar, dan alert kurang', () => {
  const a = toko.stokAdd(G_STOK, 'Benang Hitam', 10, { min: 3 });
  assert.match(a.id, /^st-[0-9a-f]{3}$/);
  assert.equal(a.kurang, false);
  toko.stokAdd(G_STOK, 'Kancing', 3); // default min 5 → langsung kurang

  toko.stokMasuk(G_STOK, 'benang hitam', 5); // ref nama case-insensitive
  toko.stokMasuk(G_STOK, a.id, 2);
  const benang = toko.stokList(G_STOK).find((i) => i.nama === 'Benang Hitam');
  assert.equal(benang?.jumlah, 17);

  const keluar = toko.stokKeluar(G_STOK, a.id, 15);
  assert.equal(keluar.jumlah, 2);

  const list = toko.stokList(G_STOK);
  assert.equal(list.length, 2);
  assert.equal(list.find((i) => i.nama === 'Benang Hitam')?.kurang, true);
  assert.equal(list.find((i) => i.nama === 'Kancing')?.kurang, true);
});

test('stok: tolak minus, duplikat nama, item tak ada, dan validasi', () => {
  toko.stokAdd(G_STOK2, 'Kain', 5);
  assert.throws(() => toko.stokKeluar(G_STOK2, 'Kain', 6), /Stok Kain tidak cukup \(sisa 5\)/);
  assert.equal(toko.stokList(G_STOK2)[0]?.jumlah, 5);
  assert.throws(() => toko.stokAdd(G_STOK2, 'kain', 1), /sudah terdaftar/);
  assert.throws(() => toko.stokMasuk(G_STOK2, 'Ritsleting', 1), /tidak ditemukan/);
  assert.throws(() => toko.stokKeluar(G_STOK2, 'or-tidak-ada', 1), /tidak ditemukan/);
  assert.throws(() => toko.stokAdd(G_STOK2, '', 1), /Nama item wajib/);
  assert.throws(() => toko.stokAdd(G_STOK2, 'A', -1), /Jumlah stok harus/);
  assert.throws(() => toko.stokAdd(G_STOK2, 'A', 1, { min: -2 }), /Minimal stok harus/);
  assert.throws(() => toko.stokMasuk(G_STOK2, 'Kain', 0), /Jumlah harus angka 1-1000000/);
});

test('stok: batas 100 item per grup', () => {
  for (let i = 0; i < 100; i++) toko.stokAdd(G_STOK3, `bahan-${i}`, 1);
  assert.throws(() => toko.stokAdd(G_STOK3, 'bahan-100', 1), /Maksimal 100 item stok/);
});

test('orderan: buat + pipeline status valid + list + rekap', () => {
  const o = toko.orderanBuat(G_ORD, { pelanggan: 'Bu Ratna', ringkasan: 'Seragam 12 set', total: 1_800_000 });
  assert.match(o.id, /^or-[0-9a-f]{3}$/);
  assert.equal(o.status, 'baru');
  for (const s of ['proses', 'jadi', 'kirim', 'selesai']) {
    assert.equal(toko.orderanStatus(G_ORD, o.id, s).status, s);
  }
  const o2 = toko.orderanBuat(G_ORD, { pelanggan: 'Pak Deni', ringkasan: 'Jas 1 set', total: 900_000 });
  toko.orderanStatus(G_ORD, o2.id, 'proses');

  assert.equal(toko.orderanList(G_ORD).length, 2);
  assert.equal(toko.orderanList(G_ORD, 'selesai').length, 1);
  assert.equal(toko.orderanList(G_ORD, 'selesai')[0]?.pelanggan, 'Bu Ratna');

  const rekap = toko.orderanRekap(G_ORD);
  assert.equal(rekap.perStatus.selesai, 1);
  assert.equal(rekap.perStatus.proses, 1);
  assert.equal(rekap.perStatus.baru, 0);
  assert.equal(rekap.jumlahAktif, 1);
  assert.equal(rekap.nilaiAktif, 900_000);
});

test('orderan: tolak lompat status, status asing, batal, dan order tak ada', () => {
  const o = toko.orderanBuat(G_ORD2, { pelanggan: 'Ibu Lilis', ringkasan: 'Gamis 3 pcs', total: 450_000 });
  assert.throws(() => toko.orderanStatus(G_ORD2, o.id, 'jadi'), /Urutan status/);
  assert.throws(() => toko.orderanStatus(G_ORD2, o.id, 'selesai'), /Urutan status/);
  assert.throws(() => toko.orderanStatus(G_ORD2, o.id, 'ngaco'), /Status harus salah satu/);
  assert.throws(() => toko.orderanStatus(G_ORD2, 'or-tidak-ada', 'proses'), /tidak ditemukan/);
  assert.throws(() => toko.orderanList(G_ORD2, 'hilang'), /Status harus salah satu/);

  assert.equal(toko.orderanStatus(G_ORD2, o.id, 'batal').status, 'batal');

  const done = toko.orderanBuat(G_ORD2, { pelanggan: 'Pak Aan', ringkasan: 'Kemeja 2 pcs', total: 200_000 });
  for (const s of ['proses', 'jadi', 'kirim', 'selesai']) toko.orderanStatus(G_ORD2, done.id, s);
  assert.throws(() => toko.orderanStatus(G_ORD2, done.id, 'batal'), /tidak bisa dibatalkan/);
  assert.throws(() => toko.orderanStatus(G_ORD2, done.id, 'baru'), /sudah selesai/);
  const rekap = toko.orderanRekap(G_ORD2);
  assert.equal(rekap.perStatus.batal, 1);
  assert.equal(rekap.perStatus.selesai, 1);
  assert.equal(rekap.nilaiAktif, 0);
});

test('kupon: buat, pakai, kuota habis, list, hapus', () => {
  const k = toko.kuponBuat(G_KUPON, { potongan: 10, tipe: 'persen', maksPakai: 1, masaHari: 30 });
  assert.match(k.kode, /^KUP-[A-Z0-9]{6}$/);
  assert.match(k.habis, /^\d{4}-\d{2}-\d{2}$/);
  assert.equal(k.pakai, 0);

  const pakai = toko.kuponPakai(G_KUPON, k.kode.toLowerCase()); // lookup bebas kapital
  assert.equal(pakai.potongan, 10);
  assert.equal(pakai.pakai, 1);
  assert.throws(() => toko.kuponPakai(G_KUPON, k.kode), /Kuota pakai kupon sudah habis/);

  const nominal = toko.kuponBuat(G_KUPON, { potongan: 5_000, tipe: 'nominal' });
  assert.equal(toko.kuponPakai(G_KUPON, nominal.kode).potongan, 5_000);
  assert.equal(toko.kuponList(G_KUPON).length, 2);

  assert.equal(toko.kuponHapus(G_KUPON, nominal.kode), true);
  assert.equal(toko.kuponHapus(G_KUPON, nominal.kode), false);
  assert.throws(() => toko.kuponPakai(G_KUPON, nominal.kode), /Kupon tidak ditemukan/);
});

test('kupon: validasi potongan, maksPakai, masaHari, tipe', () => {
  assert.throws(() => toko.kuponBuat(G_KUPON, { potongan: 101, tipe: 'persen' }), /Potongan persen harus angka 1-100/);
  assert.throws(() => toko.kuponBuat(G_KUPON, { potongan: 50, tipe: 'nominal' }), /Potongan nominal harus Rp 100-10\.000\.000/);
  assert.throws(() => toko.kuponBuat(G_KUPON, { potongan: 10, tipe: 'persen', maksPakai: 0 }), /Maks pakai harus angka 1-9999/);
  assert.throws(() => toko.kuponBuat(G_KUPON, { potongan: 10, tipe: 'persen', masaHari: 366 }), /Masa berlaku harus 1-365 hari/);
  assert.throws(() => toko.kuponBuat(G_KUPON, { potongan: 10, tipe: 'diskon' }), /Tipe kupon harus persen atau nominal/);
});

test('kupon: kedaluwarsa sesuai tanggal H+masaHari WIB', () => {
  const k = toko.kuponBuat(G_KUPON2, { potongan: 20, tipe: 'persen', masaHari: 1 });
  toko.kuponPakai(G_KUPON2, k.kode); // hari-H masih berlaku

  toko.__setKuponNow(Date.now() + 2 * 86_400_000);
  try {
    assert.throws(() => toko.kuponPakai(G_KUPON2, k.kode), /kedaluwarsa/);
  } finally {
    toko.__setKuponNow(0);
  }
});

test('iuran: anggota, bayar, tagihan, rekap', () => {
  toko.iuranAnggota(G_IURAN, '628111', 20_000);
  const update = toko.iuranAnggota(G_IURAN, '628111', 25_000);
  assert.equal(update.baru, false);
  assert.equal(update.nominal, 25_000);
  toko.iuranAnggota(G_IURAN, '628222', 20_000);
  toko.iuranAnggota(G_IURAN, '628333', 30_000);

  assert.equal(toko.iuranTagihan(G_IURAN, '2026-01').length, 3);

  const bayar = toko.iuranBayar(G_IURAN, '628111', '2026-01');
  assert.equal(bayar.jumlah, 25_000);
  assert.match(bayar.tanggal, /^\d{4}-\d{2}-\d{2}$/);
  toko.iuranBayar(G_IURAN, '628222', '2026-01');

  assert.deepEqual(toko.iuranTagihan(G_IURAN, '2026-01'), [{ nomor: '628333', nominal: 30_000 }]);

  const rekap = toko.iuranRekap(G_IURAN, '2026-01');
  assert.equal(rekap.bulan, '2026-01');
  assert.equal(rekap.sudahBayar, 2);
  assert.equal(rekap.nominalSudah, 45_000);
  assert.equal(rekap.belumBayar, 1);
  assert.equal(rekap.nominalBelum, 30_000);

  const kini = bulanWibSekarang();
  toko.iuranBayar(G_IURAN, '628333', kini);
  const rekapKini = toko.iuranRekap(G_IURAN);
  assert.equal(rekapKini.bulan, kini);
  assert.equal(rekapKini.sudahBayar, 1);
  assert.equal(rekapKini.nominalSudah, 30_000);
});

test('iuran: validasi nominal, bulan, anggota tak terdaftar, batas 200', () => {
  assert.throws(() => toko.iuranAnggota(G_IURAN2, '628999', 50), /Nominal iuran harus Rp 100-10\.000\.000/);
  assert.throws(() => toko.iuranAnggota(G_IURAN2, '', 10_000), /Nomor anggota wajib/);
  toko.iuranAnggota(G_IURAN2, '628888', 10_000);
  assert.throws(() => toko.iuranBayar(G_IURAN2, '628777', '2026-01'), /belum terdaftar/);
  assert.throws(() => toko.iuranBayar(G_IURAN2, '628888', '2026-13'), /YYYY-MM/);
  assert.throws(() => toko.iuranTagihan(G_IURAN2, 'januari'), /YYYY-MM/);
  assert.throws(() => toko.iuranRekap(G_IURAN2, '01-2026'), /YYYY-MM/);

  for (let i = 0; i < 199; i++) {
    toko.iuranAnggota(G_IURAN2, `6281${String(i).padStart(3, '0')}`, 10_000);
  }
  assert.throws(() => toko.iuranAnggota(G_IURAN2, '629999', 10_000), /Maksimal 200 anggota/);
  // Update anggota lama tetap bisa meski grup penuh.
  assert.equal(toko.iuranAnggota(G_IURAN2, '628888', 12_000).baru, false);
});

test('data grup terisolasi antar grup', () => {
  toko.stokAdd(G_LAIN, 'Isolasi Test', 1);
  assert.equal(toko.stokList(G_STOK).some((i) => i.nama === 'Isolasi Test'), false);
  assert.equal(toko.pembukuanRekap(G_LAIN).jumlah, 0);
  assert.equal(toko.orderanList(G_LAIN).length, 0);
  assert.equal(toko.kuponList(G_LAIN).length, 0);
  assert.deepEqual(toko.iuranTagihan(G_LAIN, '2026-01'), []);
  assert.equal(toko.orderanRekap(G_LAIN).nilaiAktif, 0);
});

test('format*: bullet ◉, judul tebal, dan format rupiah', () => {
  const fp = toko.formatPembukuan(toko.pembukuanRekap(G_JUAL));
  assert.match(fp, /📒 \*Pembukuan \(Semua\)\*/);
  assert.match(fp, /◉ Omzet : Rp 350\.000/);
  assert.match(fp, /◉ Laba  : Rp 170\.000/);
  assert.match(fp, /◉ Item terlaris: Kaos Polos/);
  assert.equal(toko.formatPembukuan(null), '');

  const fStok = toko.formatStok(toko.stokList(G_STOK));
  assert.match(fStok, /📦 \*Stok\*/);
  assert.match(fStok, /◉ `st-/);
  assert.match(fStok, /⚠️ kurang/);
  assert.match(toko.formatStok([]), /\(kosong\)/);
  assert.equal(toko.formatStok(null), '');

  const fOrd = toko.formatOrderan(toko.orderanList(G_ORD));
  assert.match(fOrd, /📋 \*Orderan\*/);
  assert.match(fOrd, /Bu Ratna — Rp 1\.800\.000 \[selesai\]/);
  assert.match(toko.formatOrderanRekap(toko.orderanRekap(G_ORD)), /◉ Nilai aktif: Rp 900\.000 \(1 order\)/);
  assert.equal(toko.formatOrderan(null), '');

  const fKupon = toko.formatKupon(toko.kuponList(G_KUPON));
  assert.match(fKupon, /🎟️ \*Kupon\*/);
  assert.match(fKupon, /`KUP-[A-Z0-9]{6}` -10% \(pakai 1\/1\)/);
  assert.equal(toko.formatKupon(null), '');

  const fIuran = toko.formatIuran(toko.iuranRekap(G_IURAN, '2026-01'));
  assert.match(fIuran, /💰 \*Iuran 2026-01\*/);
  assert.match(fIuran, /◉ Sudah bayar: 2 orang — Rp 45\.000/);
  assert.match(fIuran, /◉ Belum bayar: 1 orang — Rp 30\.000/);
  assert.match(fIuran, /◉ 628333 — Rp 30\.000/);
  assert.match(toko.formatIuran(toko.iuranRekap(G_LAIN, '2026-01')), /\(semua anggota sudah bayar\)/);
  assert.equal(toko.formatIuran(null), '');
});
