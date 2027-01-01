// Test fitur UMKM keuangan lanjutan: pajak saham, polis & klaim asuransi,
// bunga efektif pinjol, pengingat kartu kredit, CRM mini, loyalitas, komisi.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { importWithTestData } from '../helper.js';

const { umkm2 } = await importWithTestData(['src/lib/umkm2.js']);
const U = umkm2;

const UID = '628111umkm2@s.whatsapp.net';
const CID = '628999umkm2@g.us';
const NOW = Date.UTC(2027, 0, 8); // 8 Januari 2027 (07.00 WIB)

function fileDb(nama) {
  const file = path.join(process.env.SHIRO_DATA_DIR || '', nama);
  assert.ok(fs.existsSync(file), `${nama} harus ada di disk`);
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

test('pajakSaham: kasus manual beli 100x1000 jual 100x1100 → pajak 0,13% = 143', () => {
  const h = U.pajakSaham({ hargaBeli: 1000, hargaJual: 1100 });
  assert.equal(h.lot, 1);
  assert.equal(h.lembar, 100);
  assert.equal(h.nilaiBeli, 100_000);
  assert.equal(h.nilaiJual, 110_000);
  assert.equal(h.profit, 10_000);
  assert.equal(h.pajakFinal, 110);
  assert.equal(h.levy, 33);
  assert.equal(h.pajak, 143);
  assert.equal(h.labaBersih, 9_857);
  assert.equal(h.rincian.length, 7);
  assert.ok(h.rincian.some((r) => r.nama === 'Laba bersih' && r.nilai === 9_857));

  const banyak = U.pajakSaham({ hargaBeli: 500, hargaJual: 600, lot: 10 });
  assert.equal(banyak.lembar, 1000);
  assert.equal(banyak.pajak, 780); // 0,13% dari 600.000
  assert.equal(banyak.labaBersih, 99_220);
});

test('pajakSaham: kasus rugi, pajak tetap ditarik, dan validasi rentang', () => {
  const rugi = U.pajakSaham({ hargaBeli: 1000, hargaJual: 900, lot: 2 });
  assert.equal(rugi.profit, -20_000);
  assert.equal(rugi.pajak, 234); // tetap ditarik dari nilai jual 180.000
  assert.equal(rugi.labaBersih, -20_234);

  assert.throws(() => U.pajakSaham({ hargaBeli: 49, hargaJual: 100 }), /Harga beli harus/);
  assert.throws(() => U.pajakSaham({ hargaBeli: 1000, hargaJual: 100_000_001 }), /Harga jual harus/);
  assert.throws(() => U.pajakSaham({ hargaBeli: 1000, hargaJual: 1100, lot: 0 }), /Lot harus/);
  assert.throws(() => U.pajakSaham({ hargaBeli: 1000, hargaJual: 1100, lot: 10_001 }), /Lot harus/);
  assert.throws(() => U.pajakSaham({ hargaBeli: 'x', hargaJual: 1100 }), /Harga beli harus/);
});

test('polis: siklus add → list → total premi, klaim diajukan → cair', () => {
  const p = U.polisAdd(UID, { jenis: 'kesehatan', premi: 350_000, tagihHari: 5, perusahaan: 'BPJS Kesehatan' });
  assert.match(p.ref, /^pl-[0-9a-f]{5}$/);
  assert.equal(p.jenis, 'kesehatan');
  assert.deepEqual(p.klaim, []);
  U.polisAdd(UID, { jenis: 'jiwa', premi: 150_000, tagihHari: 15 });

  const list = U.polisList(UID);
  assert.equal(list.length, 2);

  const total = U.polisTotal(UID);
  assert.equal(total.total, 500_000);
  assert.equal(total.jumlah, 2);
  assert.equal(total.jumlahKlaim, 0);

  const kl = U.polisKlaim(UID, p.ref, { jumlah: 2_000_000, kronologi: 'Dirawat inap 3 hari karena demam berdarah' });
  assert.match(kl.ref, /^kl-[0-9a-f]{5}$/);
  assert.equal(kl.status, 'diajukan');
  assert.equal(kl.polisRef, p.ref);
  assert.equal(U.polisTotal(UID).jumlahKlaim, 1);

  const proses = U.polisKlaimStatus(UID, kl.ref, 'proses');
  assert.equal(proses.status, 'proses');
  const cair = U.polisKlaimStatus(UID, kl.ref, 'cair');
  assert.equal(cair.status, 'cair');
  assert.equal(U.polisList(UID)[0].klaim[0].status, 'cair');

  // klaim lewat jenis polis
  const kl2 = U.polisKlaim(UID, 'jiwa', { jumlah: 1_000_000, kronologi: 'Manfaat meninggal dunia' });
  assert.equal(kl2.jenis, 'jiwa');
  const tolak = U.polisKlaimStatus(UID, kl2.ref, 'ditolak');
  assert.equal(tolak.status, 'ditolak');

  assert.throws(() => U.polisKlaimStatus(UID, kl.ref, 'hadiah'), /Status klaim .* tidak dikenal/);
  assert.throws(() => U.polisKlaimStatus(UID, 'kl-tidakada', 'cair'), /Klaim .* tidak ditemukan/);
  assert.throws(() => U.polisKlaim(UID, 'properti', { jumlah: 1_000_000, kronologi: 'x' }), /Polis "properti" tidak ditemukan/);
});

test('polis: validasi, maks 20, dan persisten di polis.json', () => {
  assert.throws(() => U.polisAdd(UID, { jenis: 'travel', premi: 100_000, tagihHari: 5 }), /Jenis polis .* tidak dikenal/);
  assert.throws(() => U.polisAdd(UID, { jenis: 'jiwa', premi: 500, tagihHari: 5 }), /Premi harus/);
  assert.throws(() => U.polisAdd(UID, { jenis: 'jiwa', premi: 100_000, tagihHari: 29 }), /Tanggal tagih harus/);
  assert.throws(() => U.polisKlaim(UID, 'jiwa', { jumlah: 100, kronologi: 'x' }), /Jumlah klaim harus/);
  assert.throws(() => U.polisKlaim(UID, 'jiwa', { jumlah: 100_000, kronologi: '' }), /Kronologi klaim wajib/);
  assert.throws(() => U.polisTotal(''), /ID pengguna wajib/);

  const U2 = '628222polis@s.whatsapp.net';
  for (let i = 0; i < 20; i++) {
    U.polisAdd(U2, { jenis: 'kendaraan', premi: 500_000, tagihHari: 10 });
  }
  assert.equal(U.polisList(U2).length, 20);
  assert.throws(() => U.polisAdd(U2, { jenis: 'kendaraan', premi: 500_000, tagihHari: 10 }), /Maksimal 20 polis/);

  const db = fileDb('polis.json');
  assert.ok(Array.isArray(db[`polis:${UID}`]));
  assert.ok(db[`polis:${UID}`].some((p) => p.jenis === 'kesehatan' && p.perusahaan === 'BPJS Kesehatan'));
  assert.equal(db[`polis:${UID}`][0].klaim[0].status, 'cair');
});

test('bungaEfektif: 0,3%/hari → 9%/bulan & 109,5%/tahun + peringatan OJK', () => {
  const h = U.bungaEfektif({ bungaHarian: 0.3 });
  assert.equal(h.input, 'harian');
  assert.equal(h.harian, 0.3);
  assert.equal(h.bulanan, 9);
  assert.equal(h.tahunan, 109.5);
  assert.equal(h.pokok, null);
  assert.equal(h.statusLegal, 'legal');
  assert.match(h.peringatan, /0,4%\/hari \(OJK\)/);

  const ilegal = U.bungaEfektif({ bungaHarian: 0.5 });
  assert.equal(ilegal.statusLegal, 'ilegal');
  assert.equal(ilegal.tahunan, 182.5);

  // flat bulanan → tahunan = flat × 12
  const flat = U.bungaEfektif({ flat: 2 });
  assert.equal(flat.input, 'bulanan');
  assert.equal(flat.harian, 0.0667);
  assert.equal(flat.bulanan, 2);
  assert.equal(flat.tahunan, 24);
});

test('bungaEfektif: hitungan rupiah dengan pokok+tenor, dan validasi', () => {
  const h = U.bungaEfektif({ pokok: 5_000_000, bungaHarian: 0.3, tenorHari: 30 });
  assert.equal(h.pokok, 5_000_000);
  assert.equal(h.bungaHarianRp, 15_000);
  assert.equal(h.bungaBulananRp, 450_000);
  assert.equal(h.totalBunga, 450_000);

  const tanpaTenor = U.bungaEfektif({ pokok: 1_000_000, flat: 5 });
  assert.equal(tanpaTenor.bungaBulananRp, 50_000);
  assert.equal(tanpaTenor.totalBunga, null);

  assert.throws(() => U.bungaEfektif({}), /Isi bungaHarian/);
  assert.throws(() => U.bungaEfektif({ bungaHarian: 0.3, flat: 9 }), /Pilih salah satu/);
  assert.throws(() => U.bungaEfektif({ bungaHarian: 0 }), /Bunga harian harus angka 0\.01-2/);
  assert.throws(() => U.bungaEfektif({ bungaHarian: 0.009 }), /Bunga harian harus/);
  assert.throws(() => U.bungaEfektif({ bungaHarian: 2.01 }), /Bunga harian harus/);
  assert.throws(() => U.bungaEfektif({ flat: 0.2 }), /Flat bulanan harus/);
  assert.throws(() => U.bungaEfektif({ flat: 61 }), /Flat bulanan harus/);
  assert.throws(() => U.bungaEfektif({ bungaHarian: 0.3, pokok: 100 }), /Pokok pinjaman harus/);
  assert.throws(() => U.bungaEfektif({ bungaHarian: 0.3, pokok: 1_000_000, tenorHari: 0 }), /Tenor harus/);
});

test('kartu: add → list status segera/aman (now injeksi) → update → hapus', () => {
  const k = U.kartuAdd(UID, { nama: 'BCA', tagihHari: 25, limit: 50_000_000, totalTagihan: 2_000_000 });
  assert.match(k.ref, /^kc-[0-9a-f]{5}$/);
  U.kartuAdd(UID, { nama: 'Mandiri', tagihHari: 10, totalTagihan: 1_000_000 });
  U.kartuAdd(UID, { nama: 'CIMB', tagihHari: 11 });
  U.kartuAdd(UID, { nama: 'BNI', tagihHari: 12 });
  assert.throws(() => U.kartuAdd(UID, { nama: 'bca', tagihHari: 1 }), /sudah terdaftar/);

  const list = U.kartuList(UID, NOW);
  assert.equal(list.length, 4);
  const bca = list.find((x) => x.nama === 'BCA');
  assert.equal(bca.hariLagi, 17);
  assert.equal(bca.status, 'aman');
  const mandiri = list.find((x) => x.nama === 'Mandiri');
  assert.equal(mandiri.hariLagi, 2);
  assert.equal(mandiri.status, 'segera');
  const cimb = list.find((x) => x.nama === 'CIMB');
  assert.equal(cimb.hariLagi, 3);
  assert.equal(cimb.status, 'segera'); // batas ≤3 hari
  const bni = list.find((x) => x.nama === 'BNI');
  assert.equal(bni.hariLagi, 4);
  assert.equal(bni.status, 'aman');

  const up = U.kartuUpdate(UID, 'bca', 3_500_000);
  assert.equal(up.totalTagihan, 3_500_000);
  assert.equal(up.status, 'aman');
  assert.equal(U.kartuList(UID, NOW).find((x) => x.nama === 'BCA').totalTagihan, 3_500_000);
  assert.throws(() => U.kartuUpdate(UID, 'kc-tidakada', 100), /Kartu .* tidak ditemukan/);
  assert.throws(() => U.kartuUpdate(UID, 'BCA', -1), /Total tagihan harus/);

  assert.equal(U.kartuHapus(UID, 'mandiri'), true);
  assert.equal(U.kartuHapus(UID, 'kc-tidakada'), false);
  assert.equal(U.kartuList(UID, NOW).length, 3);
});

test('kartu: validasi, maks 8, dan persisten di kartu-kredit.json', () => {
  assert.throws(() => U.kartuAdd(UID, { nama: '', tagihHari: 15 }), /Nama kartu wajib/);
  assert.throws(() => U.kartuAdd(UID, { nama: 'X', tagihHari: 29 }), /Tanggal tagih harus/);
  assert.throws(() => U.kartuAdd(UID, { nama: 'X', tagihHari: 15, limit: -5 }), /Limit kartu harus/);
  assert.throws(() => U.kartuList(''), /ID pengguna wajib/);

  const U3 = '628333kartu@s.whatsapp.net';
  for (let i = 0; i < 8; i++) {
    U.kartuAdd(U3, { nama: `Kartu ${i}`, tagihHari: 15 });
  }
  assert.equal(U.kartuList(U3, NOW).length, 8);
  assert.throws(() => U.kartuAdd(U3, { nama: 'Kelebihan', tagihHari: 15 }), /Maksimal 8 kartu/);

  const db = fileDb('kartu-kredit.json');
  assert.ok(Array.isArray(db[`kk:${UID}`]));
  assert.ok(db[`kk:${UID}`].some((k) => k.nama === 'BCA' && k.totalTagihan === 3_500_000));
});

test('crm: siklus add → order → info total & lastOrder → top → cari', () => {
  const p = U.crmAdd(UID, { nama: 'Bu Sari', hp: '0812-3456-7890', catatan: 'Langganan kain katun' });
  assert.equal(p.nama, 'Bu Sari');
  assert.deepEqual(p.orders, []);
  assert.throws(() => U.crmAdd(UID, { nama: 'bu sari' }), /Pelanggan "bu sari" sudah terdaftar/);
  U.crmAdd(UID, { nama: 'Pak Budi' });
  U.crmAdd(UID, { nama: 'Mbak Rina', catatan: 'Butuh kemeja tiap bulan' });

  const o1 = U.crmOrder(UID, 'bu sari', { item: 'Kain katun 2m', nilai: 120_000 });
  assert.match(o1.id, /^co-[0-9a-f]{5}$/);
  assert.equal(o1.nama, 'Bu Sari');
  assert.equal(o1.totalBelanja, 120_000);
  const o2 = U.crmOrder(UID, 'Bu Sari', { item: 'Jahit seragam', nilai: 380_000 });
  assert.equal(o2.jumlahOrder, 2);

  const info = U.crmInfo(UID, 'bu sari');
  assert.equal(info.nama, 'Bu Sari');
  assert.equal(info.hp, '0812-3456-7890');
  assert.equal(info.jumlahOrder, 2);
  assert.equal(info.totalBelanja, 500_000);
  assert.equal(info.lastOrder.item, 'Jahit seragam');
  assert.equal(info.lastOrder.nilai, 380_000);

  U.crmOrder(UID, 'Mbak Rina', { item: 'Kemeja 5pcs', nilai: 900_000 });
  const top = U.crmTop(UID, 2);
  assert.equal(top.length, 2);
  assert.equal(top[0].nama, 'Mbak Rina');
  assert.equal(top[0].totalBelanja, 900_000);
  assert.equal(top[1].nama, 'Bu Sari');

  const cari = U.crmCari(UID, 'sari');
  assert.equal(cari.length, 1);
  assert.equal(cari[0].nama, 'Bu Sari');
  assert.equal(cari[0].totalBelanja, 500_000);
  const cariHp = U.crmCari(UID, '0812');
  assert.equal(cariHp.length, 1);
  assert.equal(cariHp[0].nama, 'Bu Sari');

  assert.throws(() => U.crmOrder(UID, 'Tidak Ada', { item: 'x', nilai: 1000 }), /Pelanggan "Tidak Ada" tidak ditemukan/);
  assert.throws(() => U.crmInfo(UID, 'gelap'), /Pelanggan "gelap" tidak ditemukan/);
  assert.throws(() => U.crmAdd(UID, { nama: '' }), /Nama pelanggan wajib/);
  assert.throws(() => U.crmAdd(UID, { nama: 'X', hp: 'abc' }), /Nomor HP wajib/);
  assert.throws(() => U.crmOrder(UID, 'Bu Sari', { item: '', nilai: 1000 }), /Item order wajib/);
  assert.throws(() => U.crmOrder(UID, 'Bu Sari', { item: 'x', nilai: 0 }), /Nilai order harus/);
  assert.throws(() => U.crmCari(UID, ''), /Kata kunci pencarian wajib/);
});

test('crm: maks 100 pelanggan dan persisten di crm.json', () => {
  const U4 = '628444crm@s.whatsapp.net';
  for (let i = 0; i < 100; i++) {
    U.crmAdd(U4, { nama: `Pelanggan ${i}` });
  }
  assert.equal(U.crmTop(U4).length, 5); // default n=5, semua 0 belanja
  assert.throws(() => U.crmAdd(U4, { nama: 'Kelebihan' }), /Maksimal 100 pelanggan/);

  const db = fileDb('crm.json');
  assert.ok(Array.isArray(db[`crm:${UID}`]));
  assert.equal(db[`crm:${UID}`].length, 3);
  const sari = db[`crm:${UID}`].find((p) => p.nama === 'Bu Sari');
  assert.equal(sari.orders.length, 2);
  assert.match(sari.orders[0].id, /^co-/);
});

test('loyalitas: beli → poin → tukar → tier naik dari lifetime, poin kurang error', () => {
  const daftar = U.loyalAdd(CID, '628111000222');
  assert.equal(daftar.poin, 0);
  assert.equal(daftar.lifetime, 0);
  assert.equal(daftar.tier, 'Bronze');

  const b1 = U.loyalBeli(CID, '628111000222', 150_000);
  assert.equal(b1.poinDidapat, 15);
  assert.equal(b1.poin, 15);
  assert.equal(b1.lifetime, 15);
  assert.equal(b1.tier, 'Bronze');

  // nomor sama walau beda format (0 → 62)
  const b2 = U.loyalBeli(CID, '0811-1000-222', 400_000);
  assert.equal(b2.poinDidapat, 40);
  assert.equal(b2.poin, 55);
  assert.equal(b2.lifetime, 55);
  assert.equal(b2.tier, 'Silver'); // lifetime 55 → Silver

  const tukar = U.loyalTukar(CID, '628111000222', 30);
  assert.equal(tukar.poinDipakai, 30);
  assert.equal(tukar.poin, 25);
  assert.equal(tukar.lifetime, 55); // lifetime tidak berkurang
  assert.equal(tukar.tier, 'Silver');
  assert.throws(() => U.loyalTukar(CID, '628111000222', 100), /Poin tidak cukup: punya 25, mau tukar 100/);

  const b3 = U.loyalBeli(CID, '628111000222', 1_500_000);
  assert.equal(b3.poinDidapat, 150);
  assert.equal(b3.poin, 175);
  assert.equal(b3.lifetime, 205);

  // loyalAdd idempoten → balik data terkini
  const cek = U.loyalAdd(CID, '628111000222');
  assert.equal(cek.poin, 175);
  assert.equal(cek.lifetime, 205);
  assert.equal(cek.tier, 'Gold'); // lifetime 205 → Gold

  const gold = U.loyalBeli(CID, '628222000333', 2_000_000);
  assert.equal(gold.poinDidapat, 200);
  assert.equal(gold.tier, 'Gold');
  const platinum = U.loyalBeli(CID, '628555000666', 5_500_000);
  assert.equal(platinum.poinDidapat, 550);
  assert.equal(platinum.tier, 'Platinum');
  U.loyalAdd(CID, '628333000444'); // 0 poin

  const top = U.loyalTop(CID);
  assert.equal(top.length, 4);
  assert.equal(top[0].nomor, '628555000666');
  assert.equal(top[0].tier, 'Platinum');
  assert.equal(top[1].nomor, '628222000333');
  assert.equal(U.loyalTop(CID, 2).length, 2);

  assert.throws(() => U.loyalBeli(CID, '628111000222', 0), /Nilai belanja harus/);
  assert.throws(() => U.loyalBeli(CID, '628111000222', 'x'), /Nilai belanja harus/);
  assert.throws(() => U.loyalTukar(CID, '628111000222', 0), /Poin tukar harus/);
  assert.throws(() => U.loyalAdd(CID, 'abc'), /Nomor wajib/);
  assert.throws(() => U.loyalAdd('', '628111000222'), /ID chat wajib/);
  assert.throws(() => U.loyalTop(CID, 0), /Jumlah peringkat harus/);

  const db = fileDb('loyalitas.json');
  const anggota = db[`loyal:${CID}`];
  assert.equal(anggota['628111000222'].lifetime, 205);
  assert.equal(anggota['628111000222'].poin, 175);
});

test('komisi: hitung + tier bonus tertinggi yang tercapai + simulasi A vs B', () => {
  const h = U.komisiHitung({
    omzet: 8_000_000,
    komisiPersen: 5,
    tierBonus: [
      { min: 1_000_000, bonus: 100_000 },
      { min: 5_000_000, bonus: 500_000 },
      { min: 9_500_000, bonus: 1_000_000 }, // tidak tercapai
    ],
  });
  assert.equal(h.komisi, 400_000);
  assert.equal(h.bonus, 500_000);
  assert.equal(h.total, 900_000);
  assert.equal(h.tierTercapai.min, 5_000_000);

  // tier acuk urutan tetap dipilih yang min tertinggi
  const acuk = U.komisiHitung({
    omzet: 6_000_000,
    komisiPersen: 5,
    tierBonus: [
      { min: 5_000_000, bonus: 500_000 },
      { min: 1_000_000, bonus: 100_000 },
    ],
  });
  assert.equal(acuk.bonus, 500_000);

  const tanpaTier = U.komisiHitung({ omzet: 500_000, komisiPersen: 2.5 });
  assert.equal(tanpaTier.komisi, 12_500);
  assert.equal(tanpaTier.bonus, 0);
  assert.equal(tanpaTier.tierTercapai, null);

  const belum = U.komisiHitung({
    omzet: 500_000,
    komisiPersen: 5,
    tierBonus: [{ min: 1_000_000, bonus: 100_000 }],
  });
  assert.equal(belum.tierTercapai, null);
  assert.equal(belum.bonus, 0);

  const sim = U.komisiSimulasi({ omzetA: 2_000_000, omzetB: 6_000_000, komisiPersen: 5 });
  assert.equal(sim.komisiA, 100_000);
  assert.equal(sim.komisiB, 300_000);
  assert.equal(sim.selisih, 200_000);
  assert.equal(sim.komisiPersen, 5);

  assert.throws(() => U.komisiHitung({ omzet: 10_000_001, komisiPersen: 5 }), /Omzet harus angka 0-10000000/);
  assert.throws(() => U.komisiHitung({ omzet: -1, komisiPersen: 5 }), /Omzet harus/);
  assert.throws(() => U.komisiHitung({ omzet: 1_000_000, komisiPersen: 0.4 }), /Persen komisi harus angka 0\.5-50/);
  assert.throws(() => U.komisiHitung({ omzet: 1_000_000, komisiPersen: 51 }), /Persen komisi harus/);
  assert.throws(
    () => U.komisiHitung({ omzet: 1_000_000, komisiPersen: 5, tierBonus: [{ min: -1, bonus: 10 }] }),
    /Tier min harus/,
  );
  assert.throws(
    () => U.komisiHitung({ omzet: 1_000_000, komisiPersen: 5, tierBonus: [{ min: 100, bonus: -5 }] }),
    /Tier bonus harus/,
  );
  assert.throws(() => U.komisiSimulasi({ omzetA: 2_000_000, omzetB: 6_000_000, komisiPersen: 0.1 }), /Persen komisi harus/);
});

test('format*: bullet ◉, disclaimer edukasi, dan null → string kosong', () => {
  const fSaham = U.formatPajakSaham(U.pajakSaham({ hargaBeli: 1000, hargaJual: 1100 }));
  assert.ok(fSaham.includes('◉'));
  assert.match(fSaham, /Lot : 1 \(100 lembar\)/);
  assert.match(fSaham, /Laba bersih : Rp 9\.857/);
  assert.match(fSaham, /OJK|IDX|edukasi/i);

  const fBunga = U.formatBungaEfektif(U.bungaEfektif({ bungaHarian: 0.3 }));
  assert.ok(fBunga.includes('◉'));
  assert.match(fBunga, /109,5%/);
  assert.match(fBunga, /OJK/);
  const fIlegal = U.formatBungaEfektif(U.bungaEfektif({ bungaHarian: 0.9 }));
  assert.match(fIlegal, /ILEGAL/);

  const fKomisi = U.formatKomisi(U.komisiHitung({ omzet: 8_000_000, komisiPersen: 5 }));
  assert.ok(fKomisi.includes('◉'));
  assert.match(fKomisi, /Bonus tier/);
  assert.ok(U.formatKomisiSimulasi(U.komisiSimulasi({ omzetA: 2_000_000, omzetB: 6_000_000, komisiPersen: 5 })).includes('Selisih'));

  const fPolis = U.formatPolis(U.polisList(UID));
  assert.ok(fPolis.includes('◉'));
  assert.match(fPolis, /kesehatan/);
  const fPolisTotal = U.formatPolisTotal(U.polisTotal(UID));
  assert.match(fPolisTotal, /Rp 500\.000/);
  const klaim = U.polisList(UID)[0].klaim[0];
  assert.match(U.formatPolisKlaim({ ...klaim, polisRef: 'pl-x', jenis: 'kesehatan' }), /Status    : cair/);

  const fKartu = U.formatKartuKredit(U.kartuList(UID, NOW));
  assert.ok(fKartu.includes('◉'));
  assert.match(fKartu, /segera|aman/);
  assert.match(U.formatKartuKredit([]), /\(kosong\)/);

  const fCrm = U.formatCrmInfo(U.crmInfo(UID, 'bu sari'));
  assert.ok(fCrm.includes('◉'));
  assert.match(fCrm, /Rp 500\.000/);
  assert.ok(U.formatCrmTop(U.crmTop(UID)).includes('Mbak Rina'));
  assert.ok(U.formatCrmCari(U.crmCari(UID, 'sari')).includes('Bu Sari'));

  const fLoyal = U.formatLoyalitas(U.loyalAdd(CID, '628111000222'));
  assert.ok(fLoyal.includes('◉'));
  assert.match(fLoyal, /Gold/);
  assert.ok(U.formatLoyalTop(U.loyalTop(CID)).includes('Platinum'));

  for (const f of [
    U.formatPajakSaham,
    U.formatPolis,
    U.formatPolisTotal,
    U.formatPolisKlaim,
    U.formatBungaEfektif,
    U.formatKartuKredit,
    U.formatCrmInfo,
    U.formatCrmTop,
    U.formatCrmCari,
    U.formatLoyalitas,
    U.formatLoyalTop,
    U.formatKomisi,
    U.formatKomisiSimulasi,
  ]) {
    assert.equal(f(null), '');
  }
});
