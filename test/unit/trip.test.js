// Test travel & properti: servis kendaraan, inspeksi bekas, pindahan rumah,
// keamanan rumah, bahan bangunan, itinerary, packing, budget, bea cukai.
// Import langsung, murni, tanpa jaringan.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  servisJadwal,
  servisBiaya,
  servisTotal,
  inspeksiBekas,
  checklistPindah,
  kardusEstimasi,
  keamananRumah,
  kontakDarurat,
  bangunanHitung,
  itinerary,
  travelChecklist,
  budgetLiburan,
  beacukaiInfo,
  beacukaiHitung,
  formatServisJadwal,
  formatServisBiaya,
  formatServisTotal,
  formatInspeksiBekas,
  formatChecklistPindah,
  formatKardusEstimasi,
  formatKeamananRumah,
  formatKontakDarurat,
  formatBangunan,
  formatItinerary,
  formatTravelChecklist,
  formatBudgetLiburan,
  formatBeacukai,
} from '../../src/lib/trip.js';

test('servisJadwal: status aman, segera, dan lewat plus item servis', () => {
  const aman = servisJadwal({ kmSekarang: 1_000, kmServisTerakhir: 0, jenis: 'motor' });
  assert.equal(aman.intervalKm, 2_500);
  assert.equal(aman.kmServisBerikut, 2_500);
  assert.equal(aman.kmLagi, 1_500);
  assert.equal(aman.status, 'aman');
  assert.ok(aman.items.length > 0);
  assert.equal(aman.items[0].item, 'Oli mesin');

  const segera = servisJadwal({ kmSekarang: 2_100, kmServisTerakhir: 0, jenis: 'motor' });
  assert.equal(segera.kmLagi, 400);
  assert.equal(segera.status, 'segera');

  const batas = servisJadwal({ kmSekarang: 2_000, kmServisTerakhir: 0, jenis: 'motor' });
  assert.equal(batas.kmLagi, 500);
  assert.equal(batas.status, 'segera');

  const lewat = servisJadwal({ kmSekarang: 3_000, kmServisTerakhir: 0, jenis: 'motor' });
  assert.equal(lewat.kmLagi, -500);
  assert.equal(lewat.status, 'lewat');

  const mobil = servisJadwal({ kmSekarang: 10_000, kmServisTerakhir: 5_000, jenis: 'mobil' });
  assert.equal(mobil.kmServisBerikut, 12_500);
  assert.equal(mobil.kmLagi, 2_500);
  assert.equal(mobil.status, 'aman');
});

test('servisJadwal: validasi jenis, rentang km, dan urutan km', () => {
  assert.throws(
    () => servisJadwal({ kmSekarang: 100, kmServisTerakhir: 0, jenis: 'kapal' }),
    /Jenis kendaraan harus salah satu dari: motor, mobil/,
  );
  assert.throws(
    () => servisJadwal({ kmSekarang: 600_000, kmServisTerakhir: 0, jenis: 'motor' }),
    /KM sekarang harus angka 0-500\.000/,
  );
  assert.throws(
    () => servisJadwal({ kmSekarang: 100, kmServisTerakhir: 500, jenis: 'motor' }),
    /tidak boleh lebih kecil/,
  );
});

test('servisBiaya: bank harga motor & mobil dengan rincian yang menjumlah', () => {
  const oliMotor = servisBiaya({ jenis: 'motor', paket: 'oli' });
  assert.equal(oliMotor.total, 80_000);
  assert.equal(
    oliMotor.rincian.reduce((s, r) => s + r.jumlah, 0),
    oliMotor.total,
  );

  const besarMobil = servisBiaya({ jenis: 'mobil', paket: 'besar' });
  assert.equal(besarMobil.total, 2_000_000);
  assert.equal(
    besarMobil.rincian.reduce((s, r) => s + r.jumlah, 0),
    besarMobil.total,
  );

  const tuneupMobil = servisBiaya({ jenis: 'mobil', paket: 'tuneup' });
  assert.equal(tuneupMobil.total, 800_000);

  assert.throws(() => servisBiaya({ jenis: 'motor', paket: 'krom' }), /Paket servis/);
  assert.throws(() => servisBiaya({ jenis: 'becak', paket: 'oli' }), /Jenis kendaraan/);
});

test('servisTotal: frekuensi per tahun menghasilkan total & validasi tahun', () => {
  const motor = servisTotal('motor', 2027);
  assert.equal(motor.rincian.length, 3);
  assert.equal(motor.total, 1_020_000);

  const mobil = servisTotal('mobil', 2027);
  assert.equal(mobil.total, 3_600_000);

  assert.throws(() => servisTotal('motor', 1999), /Tahun harus angka 2\.000-2\.100/);
  assert.throws(() => servisTotal('perahu', 2027), /Jenis kendaraan/);
});

test('inspeksiBekas: 13 titik cek lengkap dengan cara & tanda bahaya', () => {
  const daftar = inspeksiBekas();
  assert.ok(daftar.length >= 12);
  for (const t of daftar) {
    assert.ok(t.titik.length > 0);
    assert.ok(t.cara.length > 0);
    assert.ok(t.tandaBahaya.length > 0);
  }
  const judul = daftar.map((t) => t.titik).join(' | ');
  assert.match(judul, /STNK/);
  assert.match(judul, /Kilometer/);
  assert.match(judul, /Test drive/);
  assert.match(judul, /Undercarriage/);
});

test('checklistPindah: timeline H-14 sampai H+1 dengan tanggal benar', () => {
  const h = checklistPindah({ hariH: '2027-01-15' });
  assert.equal(h.hariH, '2027-01-15');
  assert.equal(h.timeline.length, 7);
  assert.equal(h.timeline[0].fase, 'H-14');
  assert.equal(h.timeline[0].tanggal, '2027-01-01');
  assert.equal(h.timeline[4].fase, 'H-1');
  assert.equal(h.timeline[5].fase, 'H');
  assert.equal(h.timeline[5].tanggal, '2027-01-15');
  assert.equal(h.timeline[6].fase, 'H+1');
  assert.equal(h.timeline[6].tanggal, '2027-01-16');
  for (const fase of h.timeline) {
    assert.ok(fase.tugas.length > 0);
    assert.ok(fase.tanggalId.length > 0);
  }
  const tugasJoin = h.timeline.map((f) => f.tugas.join(' ')).join(' ');
  assert.match(tugasJoin, /De-clutter/);
  assert.match(tugasJoin, /kardus/i);
  assert.match(tugasJoin, /dokumen/i);

  assert.throws(() => checklistPindah({ hariH: '15-01-2027' }), /YYYY-MM-DD/);
  assert.throws(() => checklistPindah({ hariH: '2027-02-30' }), /bukan tanggal nyata/);
});

test('kardusEstimasi: bank 1-5 kamar, ekstrapolasi, dan validasi', () => {
  assert.deepEqual(
    { min: kardusEstimasi(1).min, max: kardusEstimasi(1).max },
    { min: 8, max: 12 },
  );
  assert.equal(kardusEstimasi(3).min, 25);
  assert.equal(kardusEstimasi(3).max, 40);
  assert.equal(kardusEstimasi(5).max, 75);

  const tujuh = kardusEstimasi(7);
  assert.equal(tujuh.min, 79);
  assert.equal(tujuh.max, 107);
  assert.match(tujuh.catatan, /Estimasi kasar/);

  assert.throws(() => kardusEstimasi(0), /Jumlah kamar harus angka 1-10/);
  assert.throws(() => kardusEstimasi(11), /Jumlah kamar/);
});

test('keamananRumah: minimal 10 tips dengan detail', () => {
  const h = keamananRumah();
  assert.ok(h.tips.length >= 10);
  for (const t of h.tips) {
    assert.ok(t.tip.length > 0);
    assert.ok(t.detail.length > 0);
  }
  const join = h.tips.map((t) => `${t.tip} ${t.detail}`).join(' ');
  assert.match(join, /gembok/i);
  assert.match(join, /lampu timer/i);
  assert.match(join, /tetangga/i);
});

test('kontakDarurat: nomor resmi faktual + slot kontak pribadi', () => {
  const h = kontakDarurat();
  const cari = (nomor) => {
    const ditemukan = h.nomorResmi.find((n) => n.nomor === nomor);
    assert.ok(ditemukan, `nomor ${nomor} harus terdaftar`);
    return ditemukan;
  };
  assert.equal(cari('112').layanan, 'Darurat nasional');
  assert.match(cari('110').layanan, /Kepolisian/);
  assert.match(cari('113').layanan, /Pemadam/);
  assert.match(cari('118').layanan, /Ambulans/);
  assert.match(cari('119').layanan, /kesehatan/i);
  assert.match(cari('115').layanan, /SAR/);

  const pribadi = kontakDarurat({ tetangga: '0812-1111-2222', keluarga: '0857-3333-4444' });
  assert.equal(pribadi.pribadi.length, 2);
  assert.equal(pribadi.pribadi[0].nama, 'tetangga');

  assert.throws(() => kontakDarurat({ tetangga: '' }), /nomor tidak kosong/);
  assert.throws(() => kontakDarurat({ '': '0812' }), /harus punya nomor/);
});

test('bangunanHitung: cat dibulatkan atas per kaleng', () => {
  const cat = bangunanHitung({ jenis: 'cat', luasM2: 60, lapis: 2 });
  assert.equal(cat.jumlah, 5);
  assert.equal(cat.satuan, 'kaleng 5 kg');

  const catDefault = bangunanHitung({ jenis: 'cat', luasM2: 50 });
  assert.equal(catDefault.lapis, 2);
  assert.equal(catDefault.jumlah, 4);

  const catTebal = bangunanHitung({ jenis: 'cat', luasM2: 50, lapis: 3 });
  assert.equal(catTebal.jumlah, Math.ceil((50 * 3) / 5 / 5));

  assert.throws(() => bangunanHitung({ jenis: 'cat', luasM2: 50, lapis: 5 }), /Jumlah lapis harus angka 1-4/);
});

test('bangunanHitung: keramik +10% waste dan semen per sak', () => {
  const keramik = bangunanHitung({ jenis: 'keramik', luasM2: 10 });
  assert.equal(keramik.jumlah, 44);
  assert.equal(keramik.satuan, 'buah');

  const keramikPecah = bangunanHitung({ jenis: 'keramik', luasM2: 7 });
  assert.equal(keramikPecah.jumlah, 31);

  const semen = bangunanHitung({ jenis: 'semen', luasM2: 10 });
  assert.equal(semen.jumlah, 3);
  assert.equal(semen.satuan, 'sak 50 kg');

  const semenPas = bangunanHitung({ jenis: 'semen', luasM2: 4 });
  assert.equal(semenPas.jumlah, 1);

  assert.throws(() => bangunanHitung({ jenis: 'bajaringan', luasM2: 10 }), /Jenis bahan harus salah satu/);
  assert.throws(() => bangunanHitung({ jenis: 'cat', luasM2: 0 }), /Luas harus angka 1-10\.000/);
});

test('itinerary: jadwal harian deterministik & minat invalid error', () => {
  const h = itinerary({ kota: 'Yogyakarta', hari: 3 });
  assert.equal(h.kota, 'Yogyakarta');
  assert.equal(h.jadwal.length, 3);
  assert.deepEqual(h.jadwal.map((j) => j.hari), [1, 2, 3]);
  for (const j of h.jadwal) {
    assert.ok(j.pagi.length > 0);
    assert.ok(j.siang.length > 0);
    assert.ok(j.malam.length > 0);
  }
  assert.equal(h.minat, 'campuran');
  assert.ok(h.catatanTransport.length > 0);
  assert.deepEqual(itinerary({ kota: 'Yogyakarta', hari: 3 }), h);

  const kuliner = itinerary({ kota: 'Bandung', hari: 2, minat: 'kuliner' });
  assert.ok(kuliner.jadwal.every((j) => j.minat === 'kuliner'));

  assert.throws(() => itinerary({ kota: 'Bandung', hari: 2, minat: 'ngawur' }), /Minat "ngawur" tidak dikenal/);
  assert.throws(() => itinerary({ kota: 'Bandung', hari: 8 }), /Jumlah hari harus angka 1-7/);
  assert.throws(() => itinerary({ kota: 'Y', hari: 2 }), /Nama kota harus diisi 2-40 karakter/);
});

test('travelChecklist: domestik tanpa paspor, luar negeri lengkap', () => {
  const dn = travelChecklist({ jenis: 'domestik', hari: 3 });
  assert.equal(dn.jenis, 'domestik');
  assert.ok(!dn.kategori.dokumen.some((d) => /paspor/i.test(d)));
  const baju = dn.kategori.pakaian.find((p) => p.item === 'Baju');
  assert.ok(baju, 'kategori pakaian harus memuat Baju');
  assert.equal(baju.jumlah, 4);
  assert.ok(!dn.kategori.elektronik.some((d) => /adaptor/i.test(d)));

  const ln = travelChecklist({ jenis: 'luar negeri', hari: 5 });
  assert.equal(ln.jenis, 'luar negeri');
  assert.ok(ln.kategori.dokumen.some((d) => /paspor/i.test(d)));
  assert.ok(ln.kategori.dokumen.some((d) => /visa/i.test(d)));
  assert.ok(ln.kategori.dokumen.some((d) => /asuransi/i.test(d)));
  assert.ok(ln.kategori.elektronik.some((d) => /adaptor/i.test(d)));

  const alias = travelChecklist({ jenis: 'luarnegeri', hari: 5 });
  assert.equal(alias.jenis, 'luar negeri');

  assert.throws(() => travelChecklist({ jenis: 'antariksa', hari: 5 }), /Jenis perjalanan/);
  assert.throws(() => travelChecklist({ jenis: 'domestik', hari: 0 }), /Jumlah hari harus angka 1-90/);
});

test('budgetLiburan: total, per orang, default, dan validasi', () => {
  const h = budgetLiburan({
    orang: 4,
    hari: 3,
    transportasi: 2_000_000,
    penginapanPerMalam: 300_000,
    makanPerHari: 100_000,
    aktivitas: 400_000,
  });
  assert.equal(h.penginapan, 900_000);
  assert.equal(h.makan, 1_200_000);
  assert.equal(h.total, 4_500_000);
  assert.equal(h.perOrang, 1_125_000);

  const minim = budgetLiburan({ orang: 2, hari: 2, transportasi: 500_000, penginapanPerMalam: 200_000 });
  assert.equal(minim.makan, 0);
  assert.equal(minim.aktivitas, 0);
  assert.equal(minim.total, 900_000);
  assert.equal(minim.perOrang, 450_000);

  assert.throws(
    () => budgetLiburan({ orang: 2, hari: 31, transportasi: 500_000, penginapanPerMalam: 200_000 }),
    /Jumlah hari harus angka 1-30/,
  );
  assert.throws(
    () => budgetLiburan({ orang: 0, hari: 3, transportasi: 500_000, penginapanPerMalam: 200_000 }),
    /Jumlah orang harus angka 1-20/,
  );
});

test('beacukaiHitung: kelebihan di atas batas & estimasi pajak 10%', () => {
  const kena = beacukaiHitung(800);
  assert.equal(kena.kelebihan, 300);
  assert.equal(kena.estimasiPajak, 30);
  assert.equal(kena.estimasiPajakRp, 480_000);

  const aman = beacukaiHitung(400);
  assert.equal(aman.kelebihan, 0);
  assert.equal(aman.estimasiPajak, 0);

  const custom = beacukaiHitung(800, 300);
  assert.equal(custom.kelebihan, 500);
  assert.equal(custom.estimasiPajak, 50);
  assert.match(custom.catatan, /beacukai\.go\.id/);

  assert.throws(() => beacukaiHitung(0), /Nilai barang \(USD\) harus angka 1-1\.000\.000/);
  assert.throws(() => beacukaiHitung(800, -5), /Batas bebas pajak/);
});

test('beacukaiInfo: poin edukatif & hitung opsional', () => {
  const info = beacukaiInfo();
  assert.equal(info.batasUsd, 500);
  assert.equal(info.tarifPersen, 10);
  assert.ok(info.poin.length >= 3);
  assert.equal(info.hitung, null);

  const denganNilai = beacukaiInfo(800);
  assert.ok(denganNilai.hitung, 'hitung harus terisi saat nilaiUSD diberikan');
  assert.equal(denganNilai.hitung.kelebihan, 300);
});

test('format*: bullet ◉, angka id-ID, dan disclaimer edukasi', () => {
  const jadwal = formatServisJadwal(servisJadwal({ kmSekarang: 3_000, kmServisTerakhir: 0, jenis: 'motor' }));
  assert.match(jadwal, /◉/);
  assert.match(jadwal, /Lewat jadwal/);
  assert.match(jadwal, /500 km lewat/);

  const biaya = formatServisBiaya(servisBiaya({ jenis: 'motor', paket: 'oli' }));
  assert.match(biaya, /◉/);
  assert.match(biaya, /Rp 60\.000/);
  assert.match(biaya, /Rp 80\.000/);

  const total = formatServisTotal(servisTotal('motor', 2027));
  assert.match(total, /◉/);
  assert.match(total, /Rp 1\.020\.000/);

  const inspeksi = formatInspeksiBekas(inspeksiBekas());
  assert.match(inspeksi, /◉/);
  assert.match(inspeksi, /STNK/);
  assert.match(inspeksi, /Bahaya/);

  const pindah = formatChecklistPindah(checklistPindah({ hariH: '2027-01-15' }));
  assert.match(pindah, /◉/);
  assert.match(pindah, /H-14/);
  assert.match(pindah, /15 Januari 2027/);
  assert.match(pindah, /H\+1/);

  const kardus = formatKardusEstimasi(kardusEstimasi(1));
  assert.match(kardus, /◉/);
  assert.match(kardus, /8-12 buah/);

  const aman = formatKeamananRumah(keamananRumah());
  assert.match(aman, /◉/);
  assert.match(aman, /Lampu timer/);

  const kontak = formatKontakDarurat(kontakDarurat({ tetangga: '0812-1111-2222' }));
  assert.match(kontak, /◉/);
  assert.match(kontak, /112/);
  assert.match(kontak, /113/);
  assert.match(kontak, /118/);
  assert.match(kontak, /119/);
  assert.match(kontak, /tetangga/);

  const bangunan = formatBangunan(bangunanHitung({ jenis: 'cat', luasM2: 60 }));
  assert.match(bangunan, /◉/);
  assert.match(bangunan, /5 kaleng 5 kg/);

  const rute = formatItinerary(itinerary({ kota: 'Yogyakarta', hari: 2 }));
  assert.match(rute, /◉/);
  assert.match(rute, /Itinerary Yogyakarta/);
  assert.match(rute, /Pagi :/);

  const packing = formatTravelChecklist(travelChecklist({ jenis: 'luar negeri', hari: 3 }));
  assert.match(packing, /◉/);
  assert.match(packing, /Paspor/);
  assert.match(packing, /× 4/);

  const budget = formatBudgetLiburan(budgetLiburan({
    orang: 4, hari: 3, transportasi: 2_000_000, penginapanPerMalam: 300_000,
    makanPerHari: 100_000, aktivitas: 400_000,
  }));
  assert.match(budget, /◉/);
  assert.match(budget, /Rp 4\.500\.000/);
  assert.match(budget, /Rp 1\.125\.000/);

  const cukai = formatBeacukai(beacukaiInfo(800));
  assert.match(cukai, /◉/);
  assert.match(cukai, /USD 300/);
  assert.match(cukai, /beacukai\.go\.id/);
});
