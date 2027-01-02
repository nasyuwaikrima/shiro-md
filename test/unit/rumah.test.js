// Test fitur rumah & dapur: stok bahan + kedaluwarsa, belanja, meal plan,
// konversi masak, katering, tips simpan, tanam, hama, pakan, dan akuakultur.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { importWithTestData } from '../helper.js';

const { rumah } = await importWithTestData(['src/lib/rumah.js']);

const U = '628120rumah@s.whatsapp.net';
const U2 = '628120rumah2@s.whatsapp.net';
const G = '1203630rumah@g.us';
const G2 = '1203630rumah2@g.us';
const G3 = '1203630rumah3@g.us';

const DAY = 86_400_000;
// 2026-01-10 11:00 WIB — dasar tetap untuk test kedaluwarsa.
const KINI = Date.UTC(2026, 0, 10, 4, 0, 0);

/** LCG deterministik sebagai stub rand untuk mealPlan. */
function buatRand(seed) {
  let s = seed;
  return () => {
    s = (s * 1103515245 + 12345) % 2147483648;
    return s / 2147483648;
  };
}

test('dapur: add → pakai → list → kedaluwarsa (now param) → minus error', () => {
  rumah.__setDapurNow(KINI);
  try {
    const a = rumah.dapurAdd(U, 'Beras Pandan', 5, { satuan: 'kg', kedaluwarsaHari: 2 });
    assert.match(a.id, /^dp-[0-9a-f]{3}$/);
    assert.equal(a.kedaluwarsa, '2026-01-12');
    assert.equal(a.sisaHari, 2);

    const pakai = rumah.dapurPakai(U, 'beras pandan', 2); // ref nama case-insensitive
    assert.equal(pakai.jumlah, 3);
    assert.throws(() => rumah.dapurPakai(U, a.id, 4), /tidak cukup \(sisa 3\)/);
    assert.throws(() => rumah.dapurPakai(U, 'Tidak Ada', 1), /tidak ditemukan/);

    rumah.dapurAdd(U, 'Telur', 12, { satuan: 'butir', kedaluwarsaHari: 3 });
    rumah.dapurAdd(U, 'Susu UHT', 2, { satuan: 'liter' });
    assert.throws(() => rumah.dapurAdd(U, 'BERAS PANDAN', 1), /sudah ada di stok dapur/);
    assert.throws(() => rumah.dapurAdd(U, '', 1), /Nama bahan wajib/);
    assert.throws(() => rumah.dapurAdd(U, 'Garam', 0), /Jumlah harus angka/);
    assert.throws(() => rumah.dapurAdd(U, 'Garam', 1, { kedaluwarsaHari: 0 }), /Kedaluwarsa harus/);

    rumah.__setDapurNow(KINI + 3 * DAY); // beras lewat 1 hari, telur H-0, susu masih 7 hari
    const kad = rumah.dapurKedaluwarsa(U);
    assert.equal(kad.length, 2);
    const beras = kad.find((i) => i.nama === 'Beras Pandan');
    const telur = kad.find((i) => i.nama === 'Telur');
    assert.equal(beras?.sisaHari, -1);
    assert.equal(beras?.status, 'lewat');
    assert.equal(telur?.sisaHari, 0);
    assert.equal(telur?.status, 'hari ini');
    assert.equal(rumah.dapurList(U).length, 3);
  } finally {
    rumah.__setDapurNow(0);
  }
});

test('dapur: batas 80 item per chat', () => {
  for (let i = 0; i < 80; i++) rumah.dapurAdd(U2, `bahan-${i}`, 1);
  assert.throws(() => rumah.dapurAdd(U2, 'bahan-80', 1), /Maksimal 80 bahan/);
  assert.equal(rumah.dapurList(U2).length, 80);
});

test('belanja: add → cek → total → clear selesai lalu semua', () => {
  const a = rumah.belanjaAdd(G, 'Minyak Goreng 2L', { qty: 2, harga: 36_000 });
  assert.match(a.id, /^bl-[0-9a-f]{3}$/);
  assert.equal(a.dibeli, false);
  rumah.belanjaAdd(G, 'Gula Pasir', { qty: 1, harga: 15_000 });

  const cek = rumah.belanjaCek(G, 'minyak goreng 2l');
  assert.equal(cek.dibeli, true);
  assert.equal(cek.totalCek, 72_000);
  assert.equal(rumah.belanjaList(G).length, 2);

  const n = rumah.belanjaClear(G, { hanyaSelesai: true });
  assert.equal(n, 1);
  assert.equal(rumah.belanjaList(G).length, 1);

  rumah.belanjaAdd(G, 'Telur', { qty: 1 });
  assert.equal(rumah.belanjaClear(G), 2);
  assert.equal(rumah.belanjaList(G).length, 0);

  assert.throws(() => rumah.belanjaAdd(G, ''), /wajib 1-60/);
  assert.throws(() => rumah.belanjaAdd(G, 'X', { qty: 0 }), /Qty harus/);
  assert.throws(() => rumah.belanjaAdd(G, 'X', { harga: -1 }), /Harga harus/);
  assert.throws(() => rumah.belanjaCek(G, 'bl-tidak-ada'), /tidak ditemukan/);
});

test('meal: plan 7 hari × 3 makan, gaya invalid, deterministik dengan rand stub', () => {
  const rand = buatRand(42);
  const plan = rumah.mealPlan(G, { gaya: 'hemat', porsi: 2, rand });
  assert.equal(plan.gaya, 'hemat');
  assert.equal(plan.porsi, 2);
  assert.equal(plan.jadwal.length, 7);
  for (const h of plan.jadwal) {
    assert.ok(h.sarapan && h.siang && h.malam);
    assert.notEqual(h.sarapan, h.siang);
    assert.notEqual(h.siang, h.malam);
    assert.ok(h.biayaHari > 0);
  }
  assert.equal(plan.totalMinggu, plan.biayaPerPorsi * 2);

  const plan2 = rumah.mealPlan(G, { gaya: 'hemat', porsi: 1, rand: buatRand(42) });
  assert.deepEqual(
    plan2.jadwal.map((h) => [h.sarapan, h.siang, h.malam]),
    plan.jadwal.map((h) => [h.sarapan, h.siang, h.malam]),
  );

  assert.throws(() => rumah.mealPlan(G, { gaya: 'sultan' }), /Gaya makan harus/);
  assert.throws(() => rumah.mealPlan(G, { porsi: 0 }), /Porsi harus/);
});

test('meal: simpan plan aktif per chat + mealTampil', () => {
  const plan = rumah.mealPlan(G2, { gaya: 'sehat', porsi: 4, rand: () => 0 });
  const simpan = rumah.mealSimpan(G2, plan);
  assert.equal(simpan.jadwal.length, 7);

  const aktif = rumah.mealAktif(G2);
  assert.equal(aktif?.gaya, 'sehat');
  assert.equal(aktif?.jadwal[0].sarapan, plan.jadwal[0].sarapan);
  assert.equal(rumah.mealAktif(U), null);

  const tampil = rumah.mealTampil(aktif);
  assert.match(tampil, /🍽️ \*Meal Plan \(gaya sehat, 4 porsi\)\*/);
  assert.match(tampil, /◉ Hari 1: /);
  assert.match(tampil, /Estimasi per orang 7 hari: Rp/);
  assert.equal(rumah.mealTampil(null), '');
  assert.throws(() => rumah.mealSimpan(G2, /** @type {any} */ ({ jadwal: [] })), /Plan tidak valid/);
});

test('masak: konversi volume, takaran bahan, ons→gram, dan pair error', () => {
  assert.equal(rumah.masakKonversi(2, 'cangkir', 'ml').hasil, 480);
  assert.equal(rumah.masakKonversi(120, 'gram terigu', 'cangkir').hasil, 1);
  assert.equal(rumah.masakKonversi(1, 'cangkir', 'gram beras').hasil, 180);
  assert.equal(rumah.masakKonversi(3, 'ons', 'gram').hasil, 300);
  assert.equal(rumah.masakKonversi(1, 'kg', 'pon').hasil, 2);
  assert.equal(rumah.masakKonversi(1, 'sendok makan', 'sdt').hasil, 3);
  assert.equal(rumah.masakKonversi(1, 'gelas', 'ml').hasil, 200);

  assert.throws(() => rumah.masakKonversi(1, 'cangkir', 'gram'), /butuh takaran bahan/);
  assert.throws(() => rumah.masakKonversi(1, 'gelas', 'kg'), /butuh takaran bahan/);
  assert.throws(() => rumah.masakKonversi(1, 'kardus', 'ml'), /tidak dikenal/);
  assert.throws(() => rumah.masakKonversi(120, 'gram terigu', 'gram gula'), /harus sama/);
  assert.throws(() => rumah.masakKonversi(0, 'cangkir', 'ml'), /Jumlah harus angka/);
});

test('katering: hitung + diskon volume 100 box + menu', () => {
  const r = rumah.kateringHitung({ orang: 100, paket: 'standar' });
  assert.equal(r.box, 100);
  assert.equal(r.diskon, 10);
  assert.equal(r.perBox, 22_500);
  assert.equal(r.total, 2_250_000);

  const r50 = rumah.kateringHitung({ orang: 60, paket: 'hemat', box: 50 });
  assert.equal(r50.diskon, 5);
  assert.equal(r50.perBox, 17_100);
  assert.equal(r50.total, 855_000);

  const r0 = rumah.kateringHitung({ orang: 10, paket: 'premium' });
  assert.equal(r0.diskon, 0);
  assert.equal(r0.perBox, 35_000);

  const menu = rumah.kateringMenu();
  assert.equal(menu.length, 3);
  assert.ok(menu.find((m) => m.paket === 'hemat' && m.harga === 18_000 && m.isi.length > 10));

  assert.throws(() => rumah.kateringHitung({ orang: 5, paket: 'sultan' }), /Pilihan: hemat/);
  assert.throws(() => rumah.kateringHitung({ orang: 0, paket: 'hemat' }), /Jumlah orang harus/);
});

test('tips simpan: beras + substring + error dengan daftar 5', () => {
  const t = rumah.tipsSimpan('beras');
  assert.equal(t.bahan, 'beras');
  assert.ok(t.simpan.length > 10);
  assert.ok(t.masaSimpan.length > 3);
  assert.ok(t.hatiHati);

  assert.equal(rumah.tipsSimpan('Sayur').bahan, 'sayur mayur');
  assert.equal(rumah.tipsSimpan('ikan kembung').bahan, 'ikan');

  assert.throws(() => rumah.tipsSimpan('martabak'), /belum ada di daftar tips/);
  assert.throws(() => rumah.tipsSimpan('martabak'), /beras, cabai, bawang, kentang, telur/);
});

test('tanam: info cabai + jadwalTanam bulan valid/transisi/invalid', () => {
  const t = rumah.tanamInfo('Cabai Rawit');
  assert.equal(t.nama, 'cabai');
  assert.ok(t.masaPanen && t.cara && t.media);
  assert.ok(t.siramPerHari >= 1);
  assert.ok(['hujan', 'kemarau', 'keduanya'].includes(t.musim));

  const j = rumah.jadwalTanam(1);
  assert.equal(j.musim, 'hujan');
  assert.ok(j.cocok.includes('bayam') && j.cocok.includes('kangkung'));

  const jTrans = rumah.jadwalTanam(10);
  assert.equal(jTrans.musim, 'transisi');
  assert.ok(jTrans.cocok.includes('pepaya') && jTrans.cocok.includes('lobak'));

  const jKemarau = rumah.jadwalTanam(7);
  assert.equal(jKemarau.musim, 'kemarau');
  assert.ok(jKemarau.cocok.includes('kemangi'));

  assert.throws(() => rumah.jadwalTanam(13), /Bulan harus angka 1-12/);
  assert.throws(() => rumah.tanamInfo('durian'), /belum ada di bank tanam/);
});

test('hama: info kutu daun + error daftar', () => {
  const h = rumah.hamaInfo('kutu daun');
  assert.equal(h.nama, 'kutu daun');
  assert.ok(h.gejala.length > 10);
  assert.ok(Array.isArray(h.penanganan) && h.penanganan.length >= 2);
  assert.ok(h.pencegahan.length > 10);

  assert.equal(rumah.hamaInfo('ulat').nama, 'ulat grayak');
  assert.throws(() => rumah.hamaInfo('belerang'), /belum ada di bank hama/);
  assert.throws(() => rumah.hamaInfo('belerang'), /kutu daun/);
});

test('pakan: sapi default 300 kg → 7.5 kg/hari + validasi jenis & jumlah', () => {
  const p = rumah.pakanHitung({ jenis: 'sapi', jumlah: 1 });
  assert.equal(p.jenis, 'sapi');
  assert.equal(p.bobotKg, 300);
  assert.equal(p.perHari, 7.5);
  assert.equal(p.perBulan, 225);
  assert.equal(p.hargaKg, 9_000);
  assert.equal(p.biayaEstimasi, 2_025_000);

  const broiler = rumah.pakanHitung({ jenis: 'broiler', jumlah: 100 });
  assert.equal(broiler.jenis, 'ayam broiler');
  assert.equal(broiler.perHari, 11);
  assert.equal(broiler.bobotKg, null);

  const kambing = rumah.pakanHitung({ jenis: 'kambing', jumlah: 2, bobotKg: 40 });
  assert.equal(kambing.perHari, 2.8);

  const custom = rumah.pakanHitung({ jenis: 'sapi', jumlah: 1, hargaKg: 10_000 });
  assert.equal(custom.hargaKg, 10_000);
  assert.equal(custom.biayaEstimasi, 2_250_000);

  assert.throws(() => rumah.pakanHitung({ jenis: 'kucing', jumlah: 1 }), /tidak dikenal/);
  assert.throws(() => rumah.pakanHitung({ jenis: '', jumlah: 1 }), /Sebutkan jenis ternak/);
  assert.throws(() => rumah.pakanHitung({ jenis: 'sapi', jumlah: 0 }), /Jumlah ternak harus/);
  assert.throws(() => rumah.pakanHitung({ jenis: 'sapi', jumlah: 10_001 }), /1-10000/);
  assert.throws(() => rumah.pakanHitung({ jenis: 'sapi', jumlah: 1, bobotKg: 0 }), /Bobot rata-rata/);
});

test('akua: info + cek suhu ok & peringatan + jenis error', () => {
  const info = rumah.akuaInfo('ikan nila');
  assert.equal(info.jenis, 'nila');
  assert.match(info.suhu, /26-30 °C/);
  assert.ok(info.padatTebar && info.oksigen && info.catatan);

  const cek = rumah.akuaCek(28, 7.2, 'ikan nila');
  assert.equal(cek.ok, true);
  assert.deepEqual(cek.peringatan, []);

  const buruk = rumah.akuaCek(35, 5, 'nila');
  assert.equal(buruk.ok, false);
  assert.equal(buruk.peringatan.length, 2);
  assert.match(buruk.peringatan[0], /terlalu tinggi/);
  assert.match(buruk.peringatan[1], /asam/);

  const dingin = rumah.akuaCek(15, 8, 'ikan mas');
  assert.equal(dingin.ok, false);
  assert.match(dingin.peringatan[0], /terlalu rendah/);

  assert.throws(() => rumah.akuaInfo('hiu'), /tidak dikenal/);
  assert.throws(() => rumah.akuaCek('x', 7, 'lele'), /harus angka/);
});

test('format: dapur & belanja pakai bullet ◉ dan flag kedaluwarsa', () => {
  rumah.__setDapurNow(KINI + 3 * DAY);
  const fd = rumah.formatDapur(rumah.dapurKedaluwarsa(U));
  rumah.__setDapurNow(0);
  assert.match(fd, /🍳 \*Stok Dapur\*/);
  assert.match(fd, /◉ `dp-/);
  assert.match(fd, /🚨/);
  assert.match(fd, /⚠️/);
  assert.match(rumah.formatDapur([]), /\(kosong\)/);
  assert.equal(rumah.formatDapur(null), '');

  rumah.belanjaAdd(G3, 'Kopi Bubuk', { qty: 1, harga: 20_000 });
  rumah.belanjaAdd(G3, 'Garam', { qty: 2, harga: 5_000 });
  const fb = rumah.formatBelanja(rumah.belanjaList(G3));
  assert.match(fb, /🛒 \*Daftar Belanja\*/);
  assert.match(fb, /Kopi Bubuk/);
  assert.match(fb, /Garam ×2 — Rp 10\.000/);
  assert.match(fb, /Belum dibeli: Rp 30\.000/);
  rumah.belanjaCek(G3, 'garam');
  assert.match(rumah.formatBelanja(rumah.belanjaList(G3)), /✅/);
  assert.match(rumah.formatBelanja([]), /\(kosong\)/);
  assert.equal(rumah.formatBelanja(null), '');
});

test('data chat terisolasi antar chat', () => {
  rumah.dapurAdd(U, 'Terigu Spesial', 1);
  assert.equal(rumah.dapurList(U2).some((i) => i.nama === 'Terigu Spesial'), false);
  rumah.belanjaAdd(U, 'Sikat Wc');
  assert.equal(rumah.belanjaList(G).some((i) => i.item === 'Sikat Wc'), false);
  const plan = rumah.mealPlan(U, { gaya: 'standar', porsi: 1, rand: () => 0.5 });
  rumah.mealSimpan(U, plan);
  assert.equal(rumah.mealAktif(G2)?.gaya, 'sehat');
  assert.equal(rumah.mealAktif(G2)?.porsi, 4);
  assert.equal(rumah.mealAktif(U)?.gaya, 'standar');
});
