// Test lib rumah tangga (murni + persisten koleksi/tanamhias/resepsaya).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { importWithTestData } from '../helper.js';

const { rumah2 } = await importWithTestData(['src/lib/rumah2.js']);

test('perkakas: daftar & detail & error', () => {
  const daftar = rumah2.perkakasInfo('');
  assert.match(daftar.teks, /kunci pas/);
  const detail = rumah2.perkakasInfo('bor');
  assert.match(detail.teks, /Rp/);
  assert.throws(() => rumah2.perkakasInfo('mesin ufo'), /tidak ada di bank/);
});

test('ukuran baju: S-L & error kosong', () => {
  const r = rumah2.ukuranBaju({ lingkarDada: 90, lingkarPinggang: 74, lingkarPinggul: 96 });
  assert.equal(r.ukuran, 'M');
  assert.match(r.teks, /Tabel ukuran/);
  assert.throws(() => rumah2.ukuranBaju({}), /minimal satu/);
});

test('jahit dasar & DIY', () => {
  assert.match(rumah2.panduanJahitDasar().teks, /Backstitch/);
  const diy = rumah2.diyIde('kain perca');
  assert.match(diy.teks, /✂️/);
  const acak = rumah2.diyIde(undefined, () => 0);
  assert.match(acak.teks, /✂️/);
  const gagal = rumah2.diyIde('meteorit');
  assert.match(gagal.teks, /Bahan tidak dikenal/);
});

test('listrik aman: daftar, detail, disclaimer', () => {
  const daftar = rumah2.listrikPanduan('');
  assert.match(daftar.teks, /teknisi berlisensi/);
  const mcb = rumah2.listrikPanduan('MCB');
  assert.match(mcb.teks, /Miniature Circuit Breaker/);
  assert.throws(() => rumah2.listrikPanduan('petir'), /tidak ada di bank/);
});

test('furnitur & tata ruang', () => {
  assert.match(rumah2.furniturTips('rotan').teks, /anyaman/);
  assert.match(rumah2.furniturTips('').teks, /kayu jati/);
  const tr = rumah2.tataRuang({ jenisRumah: 'apartemen', anggaran: 5000000 });
  assert.match(tr.teks, /60-30-10/);
  assert.match(tr.teks, /5\.000\.000/);
});

test('koleksi hobi persisten', () => {
  const a = rumah2.koleksiTambah('u-kl', { nama: 'Kaset Nokia', kategori: 'gadget', nilaiRupiah: 50000 });
  assert.equal(a.id, 'kl-1');
  rumah2.koleksiTambah('u-kl', { nama: 'Perangko 1990', kategori: 'filateli', nilaiRupiah: 150000 });
  const rekap = rumah2.koleksiRekap('u-kl');
  assert.equal(rekap.total, 2);
  assert.match(rekap.teks, /200\.000/);
  const hapus = rumah2.koleksiHapus('u-kl', 'kl-1');
  assert.equal(hapus.sisa, 1);
  assert.throws(() => rumah2.koleksiHapus('u-kl', 'kl-99'), /tidak ditemukan/);
  assert.throws(() => rumah2.koleksiTambah('u-kl', { nama: '', kategori: 'x' }), /wajib diisi/);
});

test('tanaman hias persisten & jatuh tempo', () => {
  rumah2.tanamTambah('g-tanam', { nama: 'Monstera', intervalHari: 3 });
  rumah2.tanamTambah('g-tanam', { nama: 'Sanseviera', intervalHari: 10 });
  const tempo = rumah2.tanamJatuhTempo('g-tanam', Date.now() + 4 * 86_400_000);
  assert.match(tempo.teks, /Monstera/);
  assert.match(tempo.teks, /perlu siram/);
  const siram = rumah2.tanamSiram('g-tanam', 'monstera');
  assert.match(siram.teks, /disiram/);
  assert.throws(() => rumah2.tanamTambah('g-tanam', { nama: 'Monstera', intervalHari: 3 }), /sudah terdaftar/);
  assert.throws(() => rumah2.tanamTambah('g-tanam', { nama: 'Aloe', intervalHari: 500 }), /1-90 hari/);
  const hapus = rumah2.tanamHapus('g-tanam', 'Sanseviera');
  assert.equal(hapus.sisa, 1);
});

test('resep alat masak', () => {
  const af = rumah2.alatMasakResep('airfryer', 'ayam');
  assert.match(af.teks, /180°C/);
  const rc = rumah2.alatMasakResep('rice cooker');
  assert.match(rc.teks, /rice cooker/);
  assert.throws(() => rumah2.alatMasakResep('microwave kuno'), /Alat tidak dikenal/);
  assert.throws(() => rumah2.alatMasakResep('air fryer', 'durian'), /tidak ada untuk/);
});

test('panen simpan', () => {
  const cabai = rumah2.panenSimpan('cabai');
  assert.match(cabai.teks, /2-3 pekan/);
  assert.match(rumah2.panenSimpan('').teks, /bawang merah/);
  assert.throws(() => rumah2.panenSimpan('durian bangka'), /tidak ada di bank/);
});

test('buku resep pribadi persisten', () => {
  rumah2.resepTambah('u-rs', { nama: 'Sambal Terasi Ibu', bahan: 'terasi, cabai, gula', langkah: 'Tumis terasi, ulek bersama cabai' });
  rumah2.resepTambah('u-rs', { nama: 'Sop Buntut', bahan: 'buntut, pala', langkah: 'Rebus buntut 2 jam' });
  const cari = rumah2.resepCari('u-rs', 'terasi');
  assert.equal(cari.length, 1);
  assert.equal(rumah2.resepCari('u-rs', '').length, 2);
  assert.throws(() => rumah2.resepCari('u-rs', 'martabak'), /tidak ditemukan/);
  assert.throws(() => rumah2.resepTambah('u-rs', { nama: '', bahan: 'a', langkah: 'b' }), /wajib diisi/);
  const hapus = rumah2.resepHapus('u-rs', 'Sop Buntut');
  assert.equal(hapus.sisa, 1);
});

test('jadwal bersih & declutter & pangan', () => {
  const jb = rumah2.jadwalBersih({ jumlahPenghuni: 4, luas: 120 });
  assert.match(jb.teks, /giliran penghuni #4/);
  assert.match(jb.teks, /garasi/);
  const dc = rumah2.declutterTips('lemari');
  assert.match(dc.teks, /4 Box|donasi/i);
  const dcUmum = rumah2.declutterTips('');
  assert.match(dcUmum.teks, /Aturan 1 tahun/);
  const pg = rumah2.panganAman('danger zone');
  assert.match(pg.teks, /5-60°C/);
  assert.match(pg.teks, /lebih aman dibuang/);
  assert.throws(() => rumah2.panganAman('bintang'), /tidak ada di bank/);
});

test('bank list tersedia', () => {
  const bank = rumah2.rumah2BankList();
  assert.ok(bank.perkakas.length >= 10);
  assert.ok(bank.panen.length >= 10);
  assert.ok(bank.pangan.length >= 8);
});
