// Test fitur UMKM operasional: deskripsi produk, ongkir volumetrik, template
// komplain, kontrak freelance, surat jalan, checklist bazar, kalender promo
// Ramadan, bundling, dan pencatat retur in-memory per chat.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  deskripsiProduk, formatDeskripsiProduk,
  ongkirVolumetrik, formatOngkirVolumetrik,
  komplainTemplate, formatKomplain, KOMPLAIN_SITUASI,
  kontrakFreelance, formatKontrak,
  suratJalan, formatSuratJalan,
  bazarChecklist, formatBazarChecklist,
  promoRamadan, formatPromoRamadan,
  bundlingHitung, formatBundling,
  returCatat, returList, returRekap, returHapus,
  formatReturCatat, formatReturRekap,
  RETUR_MAX,
} from '../../src/lib/umkm3.js';

const CHAT = '628111umkm3@s.whatsapp.net';
const CHAT2 = '628222umkm3@s.whatsapp.net';

test('deskripsiProduk: gaya singkat & lengkap (spesifikasi), bullet fitur, CTA', () => {
  const singkat = deskripsiProduk({
    nama: 'Sambal Bawang 200ml',
    fitur: ['Tanpa MSG dan pengawet', 'Pedas level 3', 'Tahan 6 bulan'],
    kategori: 'Makanan kemasan',
  });
  assert.equal(singkat.gaya, 'singkat');
  assert.equal(singkat.fitur.length, 3);
  assert.ok(singkat.teks.includes('Sambal Bawang 200ml'));
  assert.ok(singkat.teks.includes('◉ Tanpa MSG dan pengawet'));
  assert.ok(singkat.teks.includes('Chat sekarang'));
  assert.ok(!singkat.teks.includes('Spesifikasi'));
  assert.ok(formatDeskripsiProduk(singkat).includes('singkat'));

  const lengkap = deskripsiProduk({
    nama: 'Gamis Ceruti Premium',
    fitur: ['Bahan ceruti adem', 'Jahitan rapi'],
    gaya: 'lengkap',
  });
  assert.equal(lengkap.gaya, 'lengkap');
  assert.match(lengkap.teks, /Spesifikasi/);
  assert.match(lengkap.teks, /Bahan\/material/);

  assert.throws(() => deskripsiProduk({ nama: 'X', fitur: [] }), /Minimal 1 fitur/);
  assert.throws(() => deskripsiProduk({ nama: 'X', fitur: ['', ' '] }), /Fitur ke-1 wajib/);
  assert.throws(
    () => deskripsiProduk({ nama: 'X', fitur: ['a'.repeat(101)] }),
    /maksimal 100 karakter/,
  );
  assert.throws(
    () => deskripsiProduk({ nama: 'X', fitur: ['1', '2', '3', '4', '5', '6', '7'] }),
    /Maksimal 6 fitur/,
  );
  assert.throws(() => deskripsiProduk({ nama: '', fitur: ['a'] }), /Nama produk wajib/);
  assert.throws(() => deskripsiProduk({ nama: 'a'.repeat(61), fitur: ['a'] }), /maksimal 60 karakter/);
  assert.throws(() => deskripsiProduk({ nama: 'X', fitur: ['a'], gaya: 'vendor' }), /Gaya deskripsi/);
});

test('ongkirVolumetrik: kasus manual 50×50×50, bulat atas, dan validasi', () => {
  const h = ongkirVolumetrik({ panjangCm: 50, lebarCm: 50, tinggiCm: 50, beratKg: 2 });
  assert.equal(h.beratAktual, 2);
  assert.equal(h.volumetrik, 20.833);
  assert.equal(h.tagihKg, 21);
  assert.equal(h.biaya, 210_000);
  assert.equal(h.tarifPerKg, 10_000);

  // Berat aktual lebih besar daripada volumetrik
  const berat = ongkirVolumetrik({ panjangCm: 10, lebarCm: 10, tinggiCm: 10, beratKg: 5, tarifPerKg: 12_500 });
  assert.equal(berat.volumetrik, 0.167);
  assert.equal(berat.tagihKg, 5);
  assert.equal(berat.biaya, 62_500);

  // Min kg default 1 dan kustom
  assert.equal(ongkirVolumetrik({ panjangCm: 1, lebarCm: 1, tinggiCm: 1, beratKg: 0.1 }).tagihKg, 1);
  assert.equal(
    ongkirVolumetrik({ panjangCm: 1, lebarCm: 1, tinggiCm: 1, beratKg: 0.1, minKg: 3 }).tagihKg,
    3,
  );

  assert.ok(formatOngkirVolumetrik(h).includes('21 kg'));

  assert.throws(
    () => ongkirVolumetrik({ panjangCm: 201, lebarCm: 50, tinggiCm: 50, beratKg: 2 }),
    /Panjang harus angka 1-200 cm/,
  );
  assert.throws(
    () => ongkirVolumetrik({ panjangCm: 50, lebarCm: 0, tinggiCm: 50, beratKg: 2 }),
    /Lebar harus angka 1-200 cm/,
  );
  // dimensi boleh desimal
  const desimal = ongkirVolumetrik({ panjangCm: 50.5, lebarCm: 50, tinggiCm: 50, beratKg: 2 });
  assert.equal(desimal.tagihKg, 22);
  assert.throws(
    () => ongkirVolumetrik({ panjangCm: 50, lebarCm: 50, tinggiCm: 50, beratKg: 0.05 }),
    /Berat harus angka 0,1-100 kg/,
  );
  assert.throws(
    () => ongkirVolumetrik({ panjangCm: 50, lebarCm: 50, tinggiCm: 50, beratKg: 101 }),
    /Berat harus angka 0,1-100 kg/,
  );
  assert.throws(
    () => ongkirVolumetrik({ panjangCm: 50, lebarCm: 50, tinggiCm: 50, beratKg: 2, tarifPerKg: 0 }),
    /Tarif per kg harus/,
  );
  assert.throws(
    () => ongkirVolumetrik({ panjangCm: 50, lebarCm: 50, tinggiCm: 50, beratKg: 2, minKg: -1 }),
    /Minimal tagih harus/,
  );
});

test('komplainTemplate: lookup substring, tindakan, dan error daftar pilihan', () => {
  const rusak = komplainTemplate('rusak');
  assert.equal(rusak.situasi, 'barang rusak');
  assert.match(rusak.teks, /Mohon maaf/);
  assert.ok(rusak.tindakan.length >= 3);
  assert.ok(formatKomplain(rusak).includes('Langkah internal'));

  assert.equal(komplainTemplate('barang rusak').situasi, 'barang rusak');
  assert.equal(komplainTemplate('paket belum sampai').situasi, 'belum sampai');
  assert.equal(komplainTemplate('mau refund dong').situasi, 'minta refund');
  assert.equal(komplainTemplate('salah ukuran').situasi, 'salah kirim');
  assert.equal(komplainTemplate('kemasan penyok').situasi, 'kemasan penyok');
  assert.equal(komplainTemplate('PELANGGAN MARAH').situasi, 'komplain emosional');

  assert.ok(KOMPLAIN_SITUASI.length >= 8);
  assert.throws(() => komplainTemplate('halo kak'), /Situasi komplain .* Pilihan: /);
  assert.throws(() => komplainTemplate(''), /Pilihan: /);
});

test('kontrakFreelance: termin dp/selesai/per-tahap, section lengkap, validasi', () => {
  const dp = kontrakFreelance({
    pekerja: 'Rani Kreatif',
    pemberi: 'Toko Shiro',
    jenisPekerjaan: 'Desain 10 feed Instagram + 3 revisi',
    nilai: 2_000_000,
    termin: 'dp',
    tenggat: '2027-02-15',
  });
  assert.equal(dp.dpPersen, 50);
  assert.equal(dp.rincianBayar[0].nominal, 1_000_000);
  assert.equal(dp.rincianBayar[1].nominal, 1_000_000);
  assert.equal(dp.hakCipta, 'pekerja');
  assert.match(dp.teks, /KONTRAK KERJA FREELANCE/);
  assert.match(dp.teks, /Pemberi kerja : Toko Shiro/);
  assert.match(dp.teks, /Desain 10 feed Instagram/);
  assert.match(dp.teks, /2\.000\.000/);
  assert.match(dp.teks, /2027-02-15/);
  assert.match(dp.teks, /Hak cipta hasil kerja beralih ke pekerja/);
  assert.match(dp.teks, /PEMBATALAN/);
  assert.match(dp.teks, /bukan pengganti hukum/i);
  assert.equal(formatKontrak(dp), dp.teks);

  const dp25 = kontrakFreelance({
    pekerja: 'A', pemberi: 'B', jenisPekerjaan: 'C', nilai: 1_000_000,
    termin: 'dp', dpPersen: 25, tenggat: '2027-03-01', hakCipta: 'bersama',
  });
  assert.equal(dp25.rincianBayar[0].nominal, 250_000);
  assert.equal(dp25.hakCipta, 'bersama');

  const tahap = kontrakFreelance({
    pekerja: 'A', pemberi: 'B', jenisPekerjaan: 'Landing page', nilai: 1_000_000,
    termin: 'per-tahap', tenggat: '2027-03-01',
  });
  assert.equal(tahap.rincianBayar.reduce((s, r) => s + r.nominal, 0), 1_000_000);
  assert.equal(tahap.rincianBayar.length, 3);

  const selesai = kontrakFreelance({
    pekerja: 'A', pemberi: 'B', jenisPekerjaan: 'Video editing', nilai: 750_000,
    termin: 'selesai', tenggat: '2027-03-01',
  });
  assert.equal(selesai.dpPersen, 0);
  assert.equal(selesai.rincianBayar[0].nominal, 750_000);

  const base = { pekerja: 'A', pemberi: 'B', jenisPekerjaan: 'C', nilai: 100_000, tenggat: '2027-03-01' };
  assert.throws(() => kontrakFreelance({ ...base, termin: 'dicicil' }), /Termin pembayaran/);
  assert.throws(() => kontrakFreelance({ ...base, termin: 'dp', dpPersen: 100 }), /DP harus/);
  assert.throws(() => kontrakFreelance({ ...base, termin: 'selesai', tenggat: '30 Februari' }), /format YYYY-MM-DD/);
  assert.throws(() => kontrakFreelance({ ...base, termin: 'selesai', tenggat: '2027-02-30' }), /bukan tanggal valid/);
  assert.throws(
    () => kontrakFreelance({ ...base, termin: 'selesai', hakCipta: 'publik' }),
    /Hak cipta/,
  );
  assert.throws(() => kontrakFreelance({ ...base, termin: 'selesai', nilai: 0 }), /Nilai kontrak harus/);
  assert.throws(() => kontrakFreelance({ ...base, termin: 'selesai', pekerja: '' }), /Nama pekerja wajib/);
});

test('suratJalan: nomor otomatis SJ-XXXXXX, rincian item, dan tanda tangan', () => {
  const sj = suratJalan({
    penerima: 'Budi Santoso',
    pengirim: 'Toko Shiro',
    kendaraan: 'Pickup B 1234 XYZ',
    items: [
      { nama: 'Kain Katun 2m', qty: 5 },
      { nama: 'Benang sewing 12 warna', qty: 12 },
    ],
  });
  assert.match(sj.nomor, /^SJ-[A-Z0-9]{6}$/);
  assert.match(sj.tanggal, /^\d{4}-\d{2}-\d{2}$/);
  assert.equal(sj.totalPcs, 17);
  assert.match(sj.teks, /SURAT JALAN/);
  assert.match(sj.teks, /Budi Santoso/);
  assert.match(sj.teks, /Pickup B 1234 XYZ/);
  assert.match(sj.teks, /Kain Katun 2m — 5 pcs/);
  assert.match(sj.teks, /Penerima: _{20,}/);
  assert.match(sj.teks, /Pengirim: _{20,}/);
  assert.ok(formatSuratJalan(sj) === sj.teks);

  const manual = suratJalan({ nomor: 'SJ-2027-001', penerima: 'Wati', items: [{ nama: 'Kaos', qty: 1 }] });
  assert.equal(manual.nomor, 'SJ-2027-001');
  assert.ok(!manual.teks.includes('Kendaraan'));

  assert.throws(() => suratJalan({ penerima: '', items: [{ nama: 'X', qty: 1 }] }), /Nama penerima wajib/);
  assert.throws(() => suratJalan({ penerima: 'A', items: [] }), /Minimal 1 item/);
  assert.throws(() => suratJalan({ penerima: 'A', items: [{ nama: '', qty: 1 }] }), /Nama item ke-1 wajib/);
  assert.throws(() => suratJalan({ penerima: 'A', items: [{ nama: 'X', qty: 0 }] }), /Qty item ke-1 harus/);
  assert.throws(
    () => suratJalan({ penerima: 'A', items: Array.from({ length: 31 }, (_, i) => ({ nama: `item ${i}`, qty: 1 })) }),
    /Maksimal 30 item/,
  );
});

test('bazarChecklist: per jenis, filter fase terlewat, dan validasi', () => {
  const semua = bazarChecklist({ hariSisa: 30 });
  assert.equal(semua.jenis, 'semua');
  assert.deepEqual(semua.fases.map((f) => f.label), ['H-30', 'H-14', 'H-7', 'H-1', 'H', 'H+1']);

  const siap = bazarChecklist({ hariSisa: 90, jenis: 'siap' });
  assert.ok(siap.fases.every((f) => ['H-30', 'H-7', 'H-1'].includes(f.label)));
  assert.match(formatBazarChecklist(siap), /Stok & Perizinan/);

  const promosi = bazarChecklist({ hariSisa: 90, jenis: 'promosi' });
  assert.deepEqual(promosi.fases.map((f) => f.label), ['H-14']);

  const operasional = bazarChecklist({ hariSisa: 90, jenis: 'operasional' });
  assert.deepEqual(operasional.fases.map((f) => f.label), ['H', 'H+1']);

  // H-5 → fase H-30/H-14/H-7 sudah terlewat
  const dekat = bazarChecklist({ hariSisa: 5 });
  assert.deepEqual(dekat.fases.map((f) => f.label), ['H-1', 'H', 'H+1']);
  assert.match(formatBazarChecklist(dekat), /5 hari lagi/);

  const hariIni = bazarChecklist({ hariSisa: 0 });
  assert.deepEqual(hariIni.fases.map((f) => f.label), ['H', 'H+1']);

  const kosong = bazarChecklist({ hariSisa: 0, jenis: 'promosi' });
  assert.equal(kosong.fases.length, 0);
  assert.match(formatBazarChecklist(kosong), /Tidak ada fase tersisa/);

  assert.throws(() => bazarChecklist({ hariSisa: 91 }), /Hari sisa harus angka 0-90/);
  assert.throws(() => bazarChecklist({ hariSisa: -1 }), /Hari sisa harus angka 0-90/);
  assert.throws(() => bazarChecklist({ hariSisa: 10, jenis: 'kuliner' }), /Jenis checklist/);
});

test('promoRamadan: 6 fase ±, fokus per jenisUsaha, dan validasi', () => {
  const umum = promoRamadan();
  assert.equal(umum.jenisUsaha, 'umum');
  assert.equal(umum.fases.length, 6);
  assert.deepEqual(
    umum.fases.map((f) => f.fase),
    ['Persiapan', 'THR Sale', 'Ramadan Sale Mingguan', 'Minggu Terakhir Ramadan', 'Hari Lebaran', 'THR Kedua / Lebaran Ketiga'],
  );
  for (const f of umum.fases) {
    assert.ok(f.rentang.startsWith('±'), 'rentang harus relatif ±');
    assert.ok(f.ide.length >= 2);
  }
  assert.match(umum.catatan, /kalender hijriah/);
  assert.ok(formatPromoRamadan(umum).includes('Ramadan Sale Mingguan'));

  const makanan = promoRamadan({ jenisUsaha: 'makanan' });
  const fashion = promoRamadan({ jenisUsaha: 'fashion' });
  assert.notEqual(makanan.fokus, fashion.fokus);
  assert.ok(makanan.fokus.includes('berbuka'));

  assert.throws(() => promoRamadan({ jenisUsaha: 'otomotif' }), /Jenis usaha/);
});

test('bundlingHitung: subtotal, diskon, gratis ongkir, hemat, dan saran paket', () => {
  const h = bundlingHitung({
    items: [
      { nama: 'Sambal 200ml', harga: 25_000 },
      { nama: 'Kerupuk 500g', harga: 15_000 },
      { nama: 'Abon 100g', harga: 40_000 },
    ],
    diskonPersen: 10,
    gratisOngkir: true,
    ongkir: 18_000,
  });
  assert.equal(h.subtotal, 80_000);
  assert.equal(h.diskon, 8_000);
  assert.equal(h.ongkirFinal, 0);
  assert.equal(h.total, 72_000);
  assert.equal(h.hemat, 26_000);

  const hemat = h.saran.find((p) => p.paket === 'Paket Hemat');
  const lengkap = h.saran.find((p) => p.paket === 'Paket Lengkap');
  assert.ok(hemat && lengkap);
  assert.deepEqual(hemat.items, ['Kerupuk 500g', 'Sambal 200ml']);
  assert.equal(hemat.hemat, 2_000);
  assert.deepEqual(lengkap.items, ['Sambal 200ml', 'Kerupuk 500g', 'Abon 100g']);
  assert.equal(lengkap.hemat, 8_000);

  const teks = formatBundling(h);
  assert.ok(teks.includes('Paket Hemat') && teks.includes('Paket Lengkap'));
  assert.ok(teks.includes('GRATIS'));

  const tanpaDiskon = bundlingHitung({
    items: [{ nama: 'A', harga: 10_000 }, { nama: 'B', harga: 20_000 }],
    ongkir: 10_000,
  });
  assert.equal(tanpaDiskon.diskon, 0);
  assert.equal(tanpaDiskon.total, 40_000);
  assert.equal(tanpaDiskon.hemat, 0);

  assert.throws(
    () => bundlingHitung({ items: [{ nama: 'A', harga: 10_000 }] }),
    /Minimal 2 item/,
  );
  assert.throws(
    () => bundlingHitung({ items: Array.from({ length: 7 }, (_, i) => ({ nama: `i${i}`, harga: 1_000 })) }),
    /Maksimal 6 item/,
  );
  assert.throws(
    () => bundlingHitung({ items: [{ nama: 'A', harga: 0 }, { nama: 'B', harga: 1_000 }] }),
    /Harga item "A" harus/,
  );
  assert.throws(
    () => bundlingHitung({ items: [{ nama: 'A', harga: 1_000 }, { nama: 'B', harga: 1_000 }], diskonPersen: 101 }),
    /Diskon harus/,
  );
});

test('retur: catat → list → rekap → hapus per chat, maks 200, validasi', () => {
  assert.equal(returList(CHAT).length, 0);
  assert.equal(returRekap(CHAT).produkTerbanyak, null);

  const a = returCatat(CHAT, { produk: 'Gamis Ceruti', jumlah: 2, alasan: 'rusak', tindakan: 'ganti' });
  assert.match(a.ref, /^rt-[0-9a-f]{5}$/);
  assert.match(a.dibuat, /^\d{4}-\d{2}-\d{2}$/);
  returCatat(CHAT, { produk: 'Gamis Ceruti', alasan: 'rusak', tindakan: 'perbaiki' });
  returCatat(CHAT, { produk: 'Hijab Instan', jumlah: 3, alasan: 'expired', tindakan: 'refund' });
  returCatat(CHAT, { produk: 'Kaos Katun', alasan: 'salah', tindakan: 'ganti' });
  returCatat(CHAT2, { produk: 'Produk chat lain', alasan: 'lain', tindakan: 'refund' });

  assert.equal(returList(CHAT).length, 4);
  assert.equal(returList(CHAT2).length, 1);

  const rekap = returRekap(CHAT);
  assert.equal(rekap.jumlahCatatan, 4);
  assert.equal(rekap.totalUnit, 7);
  assert.equal(rekap.perAlasan.rusak.catatan, 2);
  assert.equal(rekap.perAlasan.rusak.unit, 3);
  assert.equal(rekap.perAlasan.expired.unit, 3);
  assert.equal(rekap.perTindakan.ganti.catatan, 2);
  assert.equal(rekap.perTindakan.refund.catatan, 1);
  assert.deepEqual(rekap.produkTerbanyak, { nama: 'Gamis Ceruti', unit: 3 });
  assert.ok(formatReturRekap(rekap).includes('Produk terbanyak: Gamis Ceruti'));
  assert.ok(formatReturCatat(a).includes(a.ref));

  assert.equal(returHapus(CHAT, a.ref), true);
  assert.equal(returHapus(CHAT, 'hijab instan'), true);
  assert.equal(returHapus(CHAT, 'rt-tidakada'), false);
  assert.equal(returList(CHAT).length, 2);
  assert.deepEqual(returRekap(CHAT).produkTerbanyak, { nama: 'Gamis Ceruti', unit: 1 });

  assert.throws(() => returCatat(CHAT, { produk: '', alasan: 'rusak', tindakan: 'ganti' }), /Nama produk wajib/);
  assert.throws(() => returCatat(CHAT, { produk: 'X', alasan: 'hilang', tindakan: 'ganti' }), /Alasan retur/);
  assert.throws(() => returCatat(CHAT, { produk: 'X', alasan: 'rusak', tindakan: 'dibuang' }), /Tindakan retur/);
  assert.throws(() => returCatat(CHAT, { produk: 'X', jumlah: 0, alasan: 'rusak', tindakan: 'ganti' }), /Jumlah retur harus/);
  assert.throws(() => returCatat('', { produk: 'X', alasan: 'rusak', tindakan: 'ganti' }), /ID chat wajib/);
  assert.throws(() => returRekap(''), /ID chat wajib/);

  for (let i = 0; i < RETUR_MAX - 2; i++) {
    returCatat(CHAT, { produk: `Item ${i}`, alasan: 'lain', tindakan: 'perbaiki' });
  }
  assert.equal(returList(CHAT).length, RETUR_MAX);
  assert.throws(
    () => returCatat(CHAT, { produk: 'Kelebihan', alasan: 'lain', tindakan: 'perbaiki' }),
    /Maksimal 200 catatan retur/,
  );
});
