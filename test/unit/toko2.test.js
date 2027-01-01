// Test fitur toko online bagian 2 (toko2): ide domain, ROAS & budget iklan,
// packing, template deskripsi/S&K/privasi/FAQ, checklist luncur & kepatuhan,
// langganan, refund, email follow-up, live selling, lead & prospek (persisten
// lead.json), forecast penjualan (persisten penjualan.json), dan afiliasi.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { importWithTestData } from '../helper.js';

const toko2 = (await importWithTestData(['src/lib/toko2.js'])).toko2;

// Waktu WIB tetap: 2026-01-01 07:00 WIB.
const TS_JAN1 = Date.UTC(2026, 0, 1);

const LEAD1 = '62811lead1@s.whatsapp.net';
const LEADKOSONG = '62811leadkosong@s.whatsapp.net';
const LEADCAP = '62811leadcap@s.whatsapp.net';
const PENJ1 = '62811penj1@s.whatsapp.net';
const PENJKOSONG = '62811penjkosong@s.whatsapp.net';
const PENJCAP = '62811penjcap@s.whatsapp.net';

test('domainIde: >=10 ide, pola kata+shop & TLD .com/.id masuk, skor terurut turun', () => {
  const d = toko2.domainIde('batik');
  assert.ok(d.ide.length >= 10, 'minimal 10 ide');
  assert.ok(d.ide.every((x) => /^[a-z0-9-]+\.(id|com|co\.id|my\.id|biz\.id|shop|store)$/.test(x.domain)));
  assert.ok(d.ide.some((x) => x.domain === 'batikshop.com'));
  assert.ok(d.ide.some((x) => x.domain === 'batikshop.id'));
  assert.ok(d.ide.every((x, i) => i === 0 || d.ide[i - 1].skor >= x.skor), 'skor urut turun');
  assert.ok(d.ide[0].skor >= 50 && d.ide[0].skor <= 100);
  assert.match(d.teks, /batikshop\.com/);
  assert.match(d.teks, /Tips memilih/);

  // Kata dua suku: dasar gabungan + kata pertama jadi kandidat.
  const d2 = toko2.domainIde('Batik Nusantara');
  assert.ok(d2.dasar.includes('batiknusantara'));
  assert.ok(d2.ide.some((x) => x.domain.startsWith('getbatik')));

  assert.throws(() => toko2.domainIde('a'), /Kata kunci/);
  assert.throws(() => toko2.domainIde(''), /Kata kunci wajib diisi/);
});

test('roasKalk: omzet 5jt biaya 1jt → ROAS 5, laba 1jt (hpp 60%), margin 20%, BEP 1,67x', () => {
  const r = toko2.roasKalk({ omzetIklan: 5_000_000, biayaIklan: 1_000_000 });
  assert.equal(r.roas, 5);
  assert.equal(r.hppNominal, 3_000_000);
  assert.equal(r.laba, 1_000_000);
  assert.equal(r.margin, 20);
  assert.equal(r.bepRoas, 1.67);
  assert.equal(r.targetRoaS, 3);
  assert.equal(r.capai, true);
  assert.equal(r.status, 'tercapai');
  assert.match(r.teks, /\*5x\*/);
  assert.match(r.teks, /Rp 1.000.000/);

  const rugi = toko2.roasKalk({ omzetIklan: 1_000_000, biayaIklan: 1_000_000, hppPersen: 80, targetRoaS: 3 });
  assert.equal(rugi.laba, -800_000);
  assert.equal(rugi.capai, false);
  assert.match(rugi.teks, /belum tercapai/);
});

test('roasKalk: validasi argumen', () => {
  assert.throws(() => toko2.roasKalk({ omzetIklan: 0, biayaIklan: 1 }), /Omzet dari iklan harus angka/);
  assert.throws(() => toko2.roasKalk({ omzetIklan: 100, biayaIklan: 0 }), /Biaya iklan harus angka/);
  assert.throws(() => toko2.roasKalk({ omzetIklan: 100, biayaIklan: 1, hppPersen: 96 }), /HPP \+ ongkir \(%\) harus angka/);
  assert.throws(() => toko2.roasKalk({ omzetIklan: 100, biayaIklan: 1, targetRoaS: 0.5 }), /Target ROAS harus angka/);
});

test('biayaIklanKalk: target 6jt @ ROAS 3 → budget 2jt + skenario 2x/3x/4x', () => {
  const b = toko2.biayaIklanKalk({ targetOmzet: 6_000_000, roasTarget: 3 });
  assert.equal(b.budget, 2_000_000);
  assert.deepEqual(b.skenario.map((s) => s.roas), [2, 3, 4]);
  assert.deepEqual(b.skenario.map((s) => s.budget), [3_000_000, 2_000_000, 1_500_000]);
  assert.match(b.teks, /Rp 2.000.000/);

  assert.throws(() => toko2.biayaIklanKalk({ targetOmzet: 6_000_000, roasTarget: 60 }), /ROAS target harus angka 1-50/);
});

test('packingKalk: default 1500+500+1000 bubble → 3.000/order, 100 order = 300rb, hemat polymailer 120rb', () => {
  const pk = toko2.packingKalk({ jumlahOrder: 100 });
  assert.equal(pk.biayaKemasanPerOrder, 1_500);
  assert.equal(pk.labelPerOrder, 500);
  assert.equal(pk.bubblePerOrder, 1_000);
  assert.equal(pk.perOrder, 3_000);
  assert.equal(pk.biayaBulan, 300_000);
  assert.equal(pk.hematPoliPerOrder, 1_200);
  assert.equal(pk.hematBulan, 120_000);
  assert.ok(pk.saran.length >= 3);
  assert.match(pk.teks, /Rp 300.000/);
  assert.match(pk.teks, /Saran hemat/);

  const tanpaBubble = toko2.packingKalk({ jumlahOrder: 100, bubbleWrap: false });
  assert.equal(tanpaBubble.perOrder, 2_000);
  assert.equal(tanpaBubble.biayaBulan, 200_000);

  assert.throws(() => toko2.packingKalk({ jumlahOrder: 0 }), /Jumlah order per bulan harus angka 1-100.000/);
});

test('deskripsiTokoTemplate: varian formal & santai memuat namaToko + keunggulan', () => {
  const d = toko2.deskripsiTokoTemplate({
    namaToko: 'Kain Laris',
    jenisUsaha: 'batik tulis & kain',
    keunggulan: ['cap tangan asli Pekalongan', 'kirim same day JABODETABEK'],
  });
  assert.match(d.formal, /Kain Laris/);
  assert.match(d.formal, /batik tulis & kain/);
  assert.match(d.formal, /cap tangan asli Pekalongan/);
  assert.match(d.santai, /Kain Laris/);
  assert.match(d.santai, /kirim same day JABODETABEK/);
  assert.match(d.teks, /VARIAN FORMAL/);
  assert.match(d.teks, /VARIAN SANTAI/);

  const def = toko2.deskripsiTokoTemplate({ namaToko: 'Toko Contoh' });
  assert.equal(def.keunggulan.length, 3);
  assert.throws(() => toko2.deskripsiTokoTemplate({ namaToko: 'Toko Contoh', keunggulan: ['ab'] }), /Keunggulan ke-1/);
});

test('syaratKetentuanBuat: S&K memuat namaToko, bagian bayar/kirim/retur/garansi, placeholder, disclaimer hukum', () => {
  const sk = toko2.syaratKetentuanBuat({ namaToko: 'Kain Laris', kategoriUsaha: 'fashion' });
  assert.match(sk.teks, /Kain Laris/);
  assert.match(sk.teks, /Pembayaran/);
  assert.match(sk.teks, /Pengiriman/);
  assert.match(sk.teks, /Retur/);
  assert.match(sk.teks, /Garansi/);
  assert.ok(sk.placeholder.includes('[nomor WhatsApp]'));
  assert.ok(sk.placeholder.includes('[lama garansi]'));
  assert.match(sk.teks, /bukan nasihat hukum/);
  assert.match(sk.teks, /\[nama bank & nomor rekening\]/);
  assert.throws(() => toko2.syaratKetentuanBuat({}), /Nama toko wajib diisi/);
});

test('privasiBuat: data dikumpulkan/penggunaan/berbagi/hak pembeli + disclaimer', () => {
  const pr = toko2.privasiBuat({ namaToko: 'Kain Laris' });
  assert.match(pr.teks, /Kain Laris/);
  assert.match(pr.teks, /Data yang kami kumpulkan/);
  assert.match(pr.teks, /Berbagi data/);
  assert.match(pr.teks, /Hak pembeli/);
  assert.match(pr.teks, /TIDAK menjual atau menyewakan data/);
  assert.match(pr.teks, /bukan nasihat hukum/);
  assert.deepEqual(pr.placeholder, ['[kontak admin/email toko]']);
  assert.throws(() => toko2.privasiBuat({}), /Nama toko wajib diisi/);
});

test('luncurChecklist: 3 fase, >=18 item, timeline ada; jenis salah ditolak dengan daftar', () => {
  const lc = toko2.luncurChecklist('kursus');
  assert.equal(lc.fase.length, 3);
  assert.ok(lc.totalItem >= 18);
  assert.deepEqual(lc.fase.map((f) => f.fase), ['pra-rilis', 'rilis', 'pasca-rilis']);
  assert.match(lc.teks, /PRA-RILIS/);
  assert.match(lc.teks, /kursus/);
  assert.match(lc.timeline.total, /minggu/);

  const def = toko2.luncurChecklist();
  assert.equal(def.jenis, 'ebook');
  assert.ok(def.totalItem >= 18);

  const app = toko2.luncurChecklist('aplikasi');
  assert.ok(app.fase[0].items.some((i) => /APK/i.test(i)));

  assert.throws(() => toko2.luncurChecklist('film'), /Jenis harus salah satu dari: ebook, kursus, template, aplikasi\./);
});

test('langgananKalk: 50rb @100 member, diskon 17% → tahunan 41.500/bulan, founding 27%, proyeksi bertahap', () => {
  const l = toko2.langgananKalk({ biayaBulanan: 50_000, targetMember: 100, diskonTahunanPersen: 17 });
  assert.equal(l.tahunan.perBulan, 41_500);
  assert.equal(l.tahunan.total, 498_000);
  assert.equal(l.tahunan.hemat, 102_000);
  assert.equal(l.founding.diskon, 27);
  assert.equal(l.founding.perBulan, 36_500);
  assert.equal(l.founding.total, 438_000);
  assert.equal(l.pendapatanPenuh, 4_745_000); // 100 × (0,7×50rb + 0,3×41,5rb)
  assert.deepEqual(l.proyeksi.map((p) => p.member), [30, 60, 100]);
  assert.deepEqual(l.proyeksi.map((p) => p.pendapatan), [1_423_500, 2_847_000, 4_745_000]);
  assert.match(l.teks, /Rp 41.500\/bulan/);
  assert.match(l.teks, /Bulan ke-12/);

  assert.throws(() => toko2.langgananKalk({ biayaBulanan: 500, targetMember: 10 }), /Biaya bulanan harus angka 1.000-10.000.000/);
  assert.throws(() => toko2.langgananKalk({ biayaBulanan: 50_000, targetMember: 10, diskonTahunanPersen: 60 }), /Diskon tahunan \(%\) harus angka 0-50/);
});

test('refundKalk: rugi per kasus — retur, rusak, salah kirim, dibatalkan; penanggung mempengaruhi', () => {
  const returPenjual = toko2.refundKalk({ hargaBarang: 200_000, biayaKirim: 20_000, jenis: 'retur', penanggung: 'penjual' });
  assert.equal(returPenjual.refundPembeli, 200_000);
  assert.equal(returPenjual.rugiPenjual, 20_000);

  const returPembeli = toko2.refundKalk({ hargaBarang: 200_000, biayaKirim: 20_000, jenis: 'retur', penanggung: 'pembeli' });
  assert.equal(returPembeli.rugiPenjual, 0);

  const rusak = toko2.refundKalk({ hargaBarang: 200_000, biayaKirim: 20_000, jenis: 'rusak' });
  assert.equal(rusak.penanggung, 'penjual');
  assert.equal(rusak.refundPembeli, 220_000);
  assert.equal(rusak.rugiPenjual, 240_000); // harga + ongkir + ongkir pulang

  const salahPenjual = toko2.refundKalk({ hargaBarang: 200_000, biayaKirim: 20_000, jenis: 'salah_kirim' });
  assert.equal(salahPenjual.rugiPenjual, 60_000); // 3× ongkir

  const salahPembeli = toko2.refundKalk({ hargaBarang: 200_000, biayaKirim: 20_000, jenis: 'salah_kirim', penanggung: 'pembeli' });
  assert.equal(salahPembeli.rugiPenjual, 40_000); // 2× ongkir

  const batal = toko2.refundKalk({ hargaBarang: 200_000, biayaKirim: 20_000, jenis: 'dibatalkan' });
  assert.equal(batal.refundPembeli, 220_000);
  assert.equal(batal.rugiPenjual, 0);

  assert.ok(rusak.teks.includes('*Rp 240.000*'));
  assert.match(rusak.saran, /video unboxing/);
  assert.throws(() => toko2.refundKalk({ hargaBarang: 200_000, jenis: 'hilang' }), /Jenis kasus harus salah satu dari/);
  assert.throws(() => toko2.refundKalk({ hargaBarang: 500, jenis: 'retur' }), /Harga barang harus angka 1.000-1.000.000.000/);
});

test('emailFollowup: 3 varian memuat produk & harga; kupon KODE10 memotong 10%', () => {
  const e = toko2.emailFollowup({ namaPembeli: 'Rina', produk: 'Hijab Instan premium', harga: 89_000 });
  assert.match(e.reminder, /Rina/);
  assert.match(e.reminder, /Hijab Instan premium/);
  assert.match(e.reminder, /Rp 89.000/);
  assert.match(e.insentif, /KODE10/);
  assert.equal(e.potongan, 8_900);
  assert.equal(e.hargaKupon, 80_100);
  assert.match(e.teks, /Rp 80.100/);
  assert.match(e.lastChance, /malam ini/);
  assert.match(e.teks, /REMINDER SOPAN/);
  assert.match(e.teks, /LAST CHANCE/);

  const anon = toko2.emailFollowup({ produk: 'Kaos polos', harga: 50_000 });
  assert.equal(anon.namaPembeli, 'Kak');

  assert.throws(() => toko2.emailFollowup({ produk: 'Kaos polos', harga: 500 }), /Harga produk harus angka 1.000/);
});

test('livesellingSkrip: 6 segmen berurutan 0-15 menit; stok dipakai di urgensi; platform divalidasi', () => {
  const s = toko2.livesellingSkrip({ produk: 'Keripik Singkong Balado', harga: 25_000, stok: 40, platform: 'tiktok' });
  assert.equal(s.segmen.length, 6);
  assert.deepEqual(s.segmen.map((x) => x.fase), ['Opening', 'Hook', 'Demo', 'Harga', 'Urgensi', 'Closing']);
  assert.equal(s.segmen[0].menit, '0-2');
  assert.equal(s.segmen[5].menit, '13-15');
  assert.match(s.teks, /Rp 25.000/);
  assert.match(s.teks, /40 pcs/);
  assert.equal(s.platformLabel, 'TikTok Live');

  const tanpaStok = toko2.livesellingSkrip({ produk: 'Keripik', harga: 25_000 });
  assert.equal(tanpaStok.stok, null);
  assert.equal(tanpaStok.platform, 'instagram');

  assert.throws(() => toko2.livesellingSkrip({ produk: 'Keripik', harga: 25_000, platform: 'youtube' }), /Platform harus salah satu dari/);
  assert.throws(() => toko2.livesellingSkrip({ produk: 'Keripik', harga: 500 }), /Harga produk harus angka 1.000-1.000.000.000/);
});

test('leadTambah/leadList: persisten, id naik, terbaru dulu, filter tahap; validasi error', () => {
  const a = toko2.leadTambah(LEAD1, { nama: 'Ibu Ratna', produk: 'Seragam kantor 20 pcs', nilai: 4_500_000, tahap: 'negosiasi' }, { now: TS_JAN1 });
  assert.equal(a.id, 1);
  assert.equal(a.tahap, 'negosiasi');
  assert.equal(a.dibuat, '2026-01-01');
  assert.equal(a.ts, TS_JAN1);

  toko2.leadTambah(LEAD1, { nama: 'Pak Deni', nilai: 7_500_000 }, { now: TS_JAN1 + 3_600_000 });
  toko2.leadTambah(LEAD1, { nama: 'Bu Sari', produk: 'Kaos polos 100 pcs', nilai: 3_000_000, tahap: 'closing' }, { now: TS_JAN1 + 7_200_000 });

  const semua = toko2.leadList(LEAD1);
  assert.deepEqual(semua.map((l) => l.id), [3, 2, 1]);
  assert.deepEqual(toko2.leadList(LEAD1, 'negosiasi').map((l) => l.nama), ['Ibu Ratna']);
  assert.equal(toko2.leadList(LEADKOSONG).length, 0);
  assert.equal(toko2.leadTambah(LEAD1, { nama: 'Tanpa Produk', nilai: 100 }).produk, '');
  assert.equal(toko2.leadTambah(LEAD1, { nama: 'Default Tahap', nilai: 0 }).tahap, 'baru');

  assert.throws(() => toko2.leadTambah(LEAD1, { nama: 'A', nilai: 100 }), /Nama prospek wajib diisi \(2-60 karakter\)/);
  assert.throws(() => toko2.leadTambah(LEAD1, { nama: 'Bohong Gede', nilai: -1 }), /Nilai deal harus angka/);
  assert.throws(() => toko2.leadTambah(LEAD1, { nama: 'Bohong Gede', nilai: 100, tahap: 'selesai' }), /Tahap harus salah satu dari: baru, negosiasi, closing, menang, kalah/);
  assert.throws(() => toko2.leadList(LEAD1, 'langgeng'), /Tahap harus salah satu dari/);
});

test('leadUpdate/leadRekap/leadHapus: pipeline & konversi benar; id tak ada → error; rekap kosong → error', () => {
  toko2.leadUpdate(LEAD1, 2, 'negosiasi');
  const up = toko2.leadUpdate(LEAD1, 1, 'menang');
  assert.equal(up.tahap, 'menang');
  assert.ok(up.ubah);
  toko2.leadUpdate(LEAD1, 2, 'kalah');

  const rekap = toko2.leadRekap(LEAD1);
  assert.equal(rekap.total, 5); // 3 awal + 2 dari test penambahan default
  assert.equal(rekap.totalNilai, 15_000_100); // 4.5jt + 7.5jt + 3jt + 100 + 0
  const perTahap = Object.fromEntries(rekap.pipeline.map((p) => [p.tahap, p.jumlah]));
  assert.equal(perTahap.menang, 1);
  assert.equal(perTahap.kalah, 1);
  assert.equal(perTahap.closing, 1);
  assert.equal(rekap.tertutup, 2);
  assert.equal(rekap.konversi, 50);
  assert.match(rekap.teks, /Total pipeline : 5 lead — Rp 15.000.100/);
  assert.match(rekap.teks, /tingkat menang 50%/);

  const hapus = toko2.leadHapus(LEAD1, 2);
  assert.equal(hapus.dihapus.nama, 'Pak Deni');
  assert.equal(hapus.sisa, 4);
  assert.throws(() => toko2.leadHapus(LEAD1, 2), /Lead id 2 tidak ditemukan/);
  assert.throws(() => toko2.leadUpdate(LEAD1, 99, 'menang'), /Lead id 99 tidak ditemukan/);
  assert.throws(() => toko2.leadRekap(LEADKOSONG), /Belum ada lead/);
  assert.throws(() => toko2.leadUpdate(LEAD1, 1, 'juara'), /Tahap baru harus salah satu dari/);
});

test('leadTambah: batas 200 per chatId', () => {
  for (let i = 1; i <= toko2.LEAD_MAX; i++) {
    toko2.leadTambah(LEADCAP, { nama: `Prospek ${i}`, nilai: 1_000 }, { now: TS_JAN1 });
  }
  assert.equal(toko2.leadList(LEADCAP).length, 200);
  assert.throws(() => toko2.leadTambah(LEADCAP, { nama: 'Kelebihan', nilai: 1_000 }), /Daftar lead penuh \(maks 200\)/);
});

test('penjualanCatat: upsert bulan sama menimpa, urut naik; bulan & total divalidasi', () => {
  const e1 = toko2.penjualanCatat(PENJ1, '2025-07', 1_000_000, { now: TS_JAN1 });
  assert.equal(e1.bulan, '2025-07');
  toko2.penjualanCatat(PENJ1, '2025-07', 1_500_000);
  toko2.penjualanCatat(PENJ1, '2025-06', 900_000);
  const data = toko2.penjualanList(PENJ1);
  assert.equal(data.length, 2);
  assert.deepEqual(data.map((d) => d.bulan), ['2025-06', '2025-07']);
  assert.equal(data[1].total, 1_500_000);

  assert.throws(() => toko2.penjualanCatat(PENJ1, '2026-13', 100), /Bulan tidak valid/);
  assert.throws(() => toko2.penjualanCatat(PENJ1, 'Juni', 100), /Bulan harus format YYYY-MM/);
  assert.throws(() => toko2.penjualanCatat(PENJ1, '2026-01', -5), /Total penjualan harus angka 0-1.000.000.000.000/);
});

test('penjualanForecast: 6 bulan naik 1-6jt, jendela 3 → MA 5jt, tren naik, proyeksi 5jt & 5,33jt', () => {
  const total = [1, 2, 3, 4, 5, 6];
  total.forEach((t, i) => {
    toko2.penjualanCatat(PENJ1, `2025-${String(7 + i).padStart(2, '0')}`, t * 1_000_000, { now: TS_JAN1 });
  });
  const f = toko2.penjualanForecast(PENJ1, { jendela: 3 });
  assert.equal(f.jendela, 3);
  assert.equal(f.jumlahData, 7); // 2025-06, 2025-07 (upsert) + 2025-08 s/d 2025-12
  assert.equal(f.bulanTerakhir, '2025-12');
  assert.equal(f.ma, 5_000_000);
  assert.equal(f.maPrev, 2_000_000);
  assert.equal(f.delta, 3_000_000);
  assert.equal(f.tren, 'naik');
  assert.deepEqual(f.proyeksi.map((p) => p.bulan), ['2026-01', '2026-02']);
  assert.equal(f.proyeksi[0].nilai, 5_000_000);
  assert.equal(f.proyeksi[1].nilai, 5_333_333);
  assert.match(f.teks, /\*naik\*/);
  assert.match(f.teks, /Rp 5.333.333/);

  // Jendela default 3 bila opts kosong; fallback tren awal vs akhir jendela.
  const f2 = toko2.penjualanForecast(PENJ1, {});
  assert.equal(f2.jendela, 3);
  assert.equal(f2.tren, 'naik');
  assert.equal(f2.maPrev, 2_000_000);
});

test('penjualanForecast: tren turun terdeteksi; validasi data kurang/kosong; batas 36 bulan', () => {
  // Turun: 6 bulan 9jt → 4jt.
  const turun = [9, 8, 7, 6, 5, 4];
  turun.forEach((t, i) => toko2.penjualanCatat(PENJ1 + '2', `2025-${String(1 + i).padStart(2, '0')}`, t * 1_000_000, { now: TS_JAN1 }));
  const f = toko2.penjualanForecast(PENJ1 + '2', { jendela: 3 });
  assert.equal(f.tren, 'turun');
  assert.equal(f.ma, 5_000_000);
  assert.equal(f.maPrev, 8_000_000);

  assert.throws(() => toko2.penjualanForecast(PENJ1 + '2', { jendela: 7 }), /Butuh minimal 7 bulan data \(baru ada 6\)/);
  assert.throws(() => toko2.penjualanForecast(PENJKOSONG, {}), /Belum ada data penjualan/);
  assert.throws(() => toko2.penjualanForecast(PENJ1 + '2', { jendela: 1 }), /Jendela moving average harus angka 2-12/);

  for (let i = 0; i < toko2.PENJUALAN_MAKS; i++) {
    const idx = 2024 * 12 + i; // mulai 2024-01
    toko2.penjualanCatat(PENJCAP, `${Math.floor(idx / 12)}-${String((idx % 12) + 1).padStart(2, '0')}`, 100_000, { now: TS_JAN1 });
  }
  assert.equal(toko2.penjualanList(PENJCAP).length, 36);
  assert.throws(() => toko2.penjualanCatat(PENJCAP, '2027-01', 100_000), /Data penjualan penuh \(maks 36 bulan\)/);
  // Upsert bulan lama tetap boleh walau penuh.
  toko2.penjualanCatat(PENJCAP, '2024-01', 200_000);
  assert.equal(toko2.penjualanList(PENJCAP).length, 36);
});

test('patuhChecklist: item NIB/OSS, SNI, halal, label, PPh final UMKM, komplain + disclaimer', () => {
  const pc = toko2.patuhChecklist();
  assert.ok(pc.item.length >= 6);
  assert.match(pc.teks, /NIB/);
  assert.match(pc.teks, /OSS/);
  assert.match(pc.teks, /SNI/);
  assert.match(pc.teks, /halal/);
  assert.match(pc.teks, /PPh final 0,5%/);
  assert.match(pc.teks, /Rp 500 juta\/tahun/);
  assert.match(pc.teks, /komplain/);
  assert.match(pc.teks, /bukan nasihat hukum/);
  assert.equal(pc.total, pc.item.length);
});

test('faqTemplate: 10 Q&A lengkap dengan namaToko', () => {
  const f = toko2.faqTemplate({ namaToko: 'Kain Laris', jenisUsaha: 'batik' });
  assert.equal(f.faq.length, 10);
  const topik = f.faq.map((x) => x.q).join(' ').toLowerCase();
  for (const kata of ['stok', 'pembayaran', 'kirim', 'retur', 'garansi', 'cod', 'resi', 'grosir', 'custom', 'komplain']) {
    assert.ok(topik.includes(kata), `FAQ harus menyentuh ${kata}`);
  }
  assert.match(f.teks, /Kain Laris/);
  assert.match(f.teks, /Q: Bisa COD/);
  assert.throws(() => toko2.faqTemplate({}), /Nama toko wajib diisi/);
});

test('afiliasiBuat/afiliasiLink/afiliasiValid: deterministik, tanpa O/0/I/1, URL utm benar', () => {
  const a = toko2.afiliasiBuat({ nama: 'Budi Santoso' });
  assert.equal(a.kode.length, 6);
  assert.equal(a.kode, toko2.afiliasiBuat({ nama: 'Budi Santoso' }).kode, 'nama sama → kode sama');
  assert.notEqual(a.kode, toko2.afiliasiBuat({ nama: 'Amelia Putri' }).kode);
  assert.ok(toko2.afiliasiValid(a.kode));
  assert.doesNotMatch(a.kode, /[O0I1]/);
  assert.equal(a.panjang, 6);

  const a8 = toko2.afiliasiBuat({ nama: 'Budi Santoso', panjang: 8 });
  assert.equal(a8.kode.length, 8);

  const l = toko2.afiliasiLink({ baseUrl: 'https://tokoku.id/promo/', kode: a.kode, produk: 'Seragam Kantor' });
  assert.equal(l.url, `https://tokoku.id/promo?ref=${a.kode}&utm_source=afiliasi&utm_medium=whatsapp&utm_campaign=seragam-kantor`);
  assert.equal(l.kampanye, 'seragam-kantor');
  assert.match(l.teks, /utm_source=afiliasi/);

  assert.equal(toko2.afiliasiValid('BUDS2K'), true);
  assert.equal(toko2.afiliasiValid('AKM8QZ9'), true);
  assert.equal(toko2.afiliasiValid('budi01'), false, 'huruf kecil ditolak');
  assert.equal(toko2.afiliasiValid('KODE-10'), false, 'tanda hubung ditolak');
  assert.equal(toko2.afiliasiValid('OOPSIE'), false, 'huruf O ditolak');
  assert.equal(toko2.afiliasiValid('ABC'), false, 'terlalu pendek');
  assert.equal(toko2.afiliasiValid(''), false);

  assert.throws(() => toko2.afiliasiLink({ baseUrl: 'tokoku.id', kode: 'BUDS2K' }), /Base URL harus dimulai http/);
  assert.throws(() => toko2.afiliasiLink({ baseUrl: 'https://tokoku.id', kode: 'budi01' }), /Kode afiliasi tidak valid/);
  assert.throws(() => toko2.afiliasiBuat({ nama: 'Budi', panjang: 3 }), /Panjang kode harus angka 4-12/);
});
