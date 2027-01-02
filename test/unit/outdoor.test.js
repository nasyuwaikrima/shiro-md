// Test fitur outdoor & alam (outdoor.js): fase bulan & kalender bulan,
// panduan menyelam, memancing, pencatat tangkapan persisten, navigasi,
// konverter GPS + haversine, waypoint persisten, cuaca ekstrem, checklist
// luar negeri, etika tempat ibadah, trail, dan index kenyamanan cuaca.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { importWithTestData } from '../helper.js';

const { outdoor } = await importWithTestData(['src/lib/outdoor.js']);

const U1 = '628123outdoor@s.whatsapp.net';
const U2 = '628123outdoor2@s.whatsapp.net';
const U3 = '628123outdoor3@s.whatsapp.net';
const U4 = '628123outdoor4@s.whatsapp.net';

// --- #674 fase bulan ---

test('faseBulan: 2024-01-11 bulan baru, 2024-01-25 purnama, 2024-01-18 separuh awal (akurasi ±1 hari)', () => {
  const baru = outdoor.faseBulan('2024-01-11');
  assert.equal(baru.fase, 'Baru');
  assert.ok(baru.iluminasiPersen < 5, `iluminasi baru = ${baru.iluminasiPersen}`);
  assert.match(baru.teks, /\*Baru\*/);
  assert.match(baru.teks, /Umur bulan/);

  const purnama = outdoor.faseBulan('2024-01-25');
  assert.equal(purnama.fase, 'Purnama');
  assert.ok(purnama.iluminasiPersen >= 95, `iluminasi purnama = ${purnama.iluminasiPersen}`);
  assert.ok(purnama.umurHari > 13 && purnama.umurHari < 16);

  const separuh = outdoor.faseBulan('2024-01-18'); // separuh awal nyata 18 Jan 2024
  assert.equal(separuh.fase, 'Separuh awal');
  assert.ok(separuh.iluminasiPersen > 40 && separuh.iluminasiPersen < 50);

  // 14 Jan 2024 bukan purnama: bulan berumur ±3 hari = sabit awal.
  const sabit = outdoor.faseBulan('2024-01-14');
  assert.equal(sabit.fase, 'Sabit awal');
  assert.ok(sabit.iluminasiPersen < 20);

  assert.throws(() => outdoor.faseBulan('2024-02-30'), /bukan tanggal nyata/);
  assert.throws(() => outdoor.faseBulan('14-01-2024'), /format YYYY-MM-DD/);
});

test('kalenderBulan(2024, 1): Baru 11 Januari & Purnama 26 Januari (WIB)', () => {
  const kal = outdoor.kalenderBulan(2024, 1);
  assert.equal(kal.namaBulan, 'Januari');
  assert.equal(kal.fase.length, 2);
  assert.deepEqual(kal.fase.map((f) => f.fase), ['Baru', 'Purnama']);
  assert.equal(kal.fase[0].tanggal, '2024-01-11');
  assert.equal(kal.fase[0].jamWib, '15.16');
  assert.equal(kal.fase[0].iluminasiPersen, 0);
  assert.equal(kal.fase[1].tanggal, '2024-01-26');
  assert.equal(kal.fase[1].iluminasiPersen, 100);
  assert.match(kal.teks, /11 Januari 2024/);
  assert.match(kal.teks, /26 Januari 2024/);

  assert.throws(() => outdoor.kalenderBulan(2024, 13), /Bulan harus angka 1-12/);
  assert.throws(() => outdoor.kalenderBulan(1800, 1), /Tahun harus angka 1\.900-2\.100/);
});

// --- #676 menyelam & #677 memancing ---

test('menyelamPanduan: scuba menyebut tahan napas & sertifikasi, freedive menyebut buddy & hiperventilasi', () => {
  const sn = outdoor.menyelamPanduan();
  assert.equal(sn.jenis, 'snorkeling');
  assert.ok(sn.syarat.length >= 2 && sn.keselamatan.length >= 3 && sn.lokasi.length >= 4);
  assert.match(sn.teks, /Bunaken/);
  assert.match(sn.teks, /dive master/);

  const sc = outdoor.menyelamPanduan('scuba');
  assert.match(sc.teks, /JANGAN PERNAH menahan napas/);
  assert.match(sc.teks, /sertifikasi/i);
  assert.match(sc.teks, /Rp 4,5-7 juta/);

  const fd = outdoor.menyelamPanduan('freedive');
  assert.match(fd.teks, /BUDDY SYSTEM WAJIB/);
  assert.match(fd.teks, /hiperventilasi/);

  assert.throws(() => outdoor.menyelamPanduan('parasailing'), /Pilihan: snorkeling, freedive, scuba/);
});

test('memancingPanduan: umpan per ikan, waktu terbaik, dan fokus satu ikan', () => {
  const kolam = outdoor.memancingPanduan();
  assert.equal(kolam.target, 'kolam');
  assert.match(kolam.teks, /Pagi 06\.00-09\.00/);
  assert.match(kolam.teks, /nila/);

  const lele = outdoor.memancingPanduan('kolam', 'lele');
  assert.match(lele.umpan, /cacing/i);
  assert.equal(lele.ikan, 'lele');

  const tuna = outdoor.memancingPanduan('laut', 'tuna');
  assert.match(tuna.teks, /umpan hidup|lure/i);
  assert.match(tuna.teks, /BMKG/);

  assert.throws(() => outdoor.memancingPanduan('sumur'), /Pilihan: kolam, laut, sungai, rawa/);
  assert.throws(() => outdoor.memancingPanduan('kolam', 'hiu'), /Pilihan: nila, lele, patin, gurami, mujair, kakap, tuna/);
});

// --- #678 tangkapan (persisten) ---

test('tangkapanCatat: validasi ikan, jumlah, berat, dan tanggal masa depan', () => {
  assert.throws(() => outdoor.tangkapanCatat(U1, { ikan: '', jumlah: 2 }), /Nama ikan wajib diisi/);
  assert.throws(() => outdoor.tangkapanCatat(U1, { ikan: 'nila', jumlah: 0 }), /Jumlah ikan harus angka 1-9\.999/);
  assert.throws(() => outdoor.tangkapanCatat(U1, { ikan: 'nila', jumlah: 2, beratKg: 0 }), /Berat total \(kg\)/);
  assert.throws(() => outdoor.tangkapanCatat(U1, { ikan: 'nila', jumlah: 2, tanggal: '2030-01-01' }), /tidak boleh di masa depan/);
  assert.throws(() => outdoor.tangkapanCatat(U1, { ikan: 'nila', jumlah: 2, tanggal: '2024-13-40' }), /bukan tanggal nyata/);
});

test('tangkapan persisten: catat → list (urut & filter hari) → rekap → hapus; batas 200', () => {
  const a = outdoor.tangkapanCatat(U2, { ikan: 'Nila', jumlah: 4, beratKg: 1.2, lokasi: 'kolam', umpan: 'cacing tanah' });
  const b = outdoor.tangkapanCatat(U2, { ikan: 'lele', jumlah: 3, beratKg: 2.0, umpan: 'pelet' });
  const c = outdoor.tangkapanCatat(U2, { ikan: 'nila', jumlah: 2, beratKg: 0.8, umpan: 'pelet' });
  assert.equal(a.id, 1); assert.equal(b.id, 2); assert.equal(c.id, 3);

  const list = outdoor.tangkapanList(U2);
  assert.equal(list.length, 3);
  assert.equal(list[0].ikan, 'nila'); // terbaru dulu
  assert.equal(list[0].id, 3);
  assert.deepEqual(list.map((e) => e.id), [3, 2, 1]);

  // Entri lama di luar rentang default 30 hari.
  outdoor.tangkapanCatat(U2, { ikan: 'mujair', jumlah: 1, tanggal: '2020-01-01' });
  assert.equal(outdoor.tangkapanList(U2).length, 3);
  assert.equal(outdoor.tangkapanList(U2, 30).length, 3);
  assert.equal(outdoor.tangkapanList(U2, 3650).length, 4);
  assert.match(outdoor.formatTangkapanList(outdoor.tangkapanList(U2), 30), /nila 2 ekor/);

  const rekap = outdoor.tangkapanRekap(U2);
  assert.equal(rekap.totalEntri, 4);
  assert.equal(rekap.totalIkan, 10); // 4+3+2+1
  assert.equal(rekap.totalBeratKg, 4.0);
  assert.equal(rekap.ikanFavorit, 'nila'); // 6 ekor
  assert.equal(rekap.jumlahIkanFavorit, 6);
  assert.equal(rekap.umpanTerbaik, 'pelet'); // 5 ekor > cacing tanah 4
  assert.match(rekap.teks, /Ikan favorit : nila/);
  assert.match(rekap.teks, /Umpan terbaik : pelet/);

  const hapus = outdoor.tangkapanHapus(U2, 2);
  assert.equal(hapus.dihapus.ikan, 'lele');
  assert.equal(hapus.sisa, 3);
  assert.equal(outdoor.tangkapanList(U2).length, 2); // mujair 2020 di luar rentang 30 hari
  assert.throws(() => outdoor.tangkapanHapus(U2, 2), /tidak ditemukan/);
  assert.throws(() => outdoor.tangkapanRekap('628999kosong@s.whatsapp.net'), /Belum ada catatan tangkapan/);

  // Batas 200 catatan per pengguna.
  for (let i = 0; i < 200; i++) outdoor.tangkapanCatat(U3, { ikan: 'nila', jumlah: 1 });
  assert.throws(() => outdoor.tangkapanCatat(U3, { ikan: 'nila', jumlah: 1 }), /penuh \(maks 200\)/);
  assert.equal(outdoor.tangkapanList(U3).length, 200);
});

// --- #679 navigasi & #680 GPS ---

test('navigasiPanduan: kompas, peta, azimuth (back azimuth), dan matahari/bintang', () => {
  const az = outdoor.navigasiPanduan('azimuth');
  assert.match(az.teks, /utara 0°/);
  assert.match(az.teks, /70° → pulang 250°/);

  const kompas = outdoor.navigasiPanduan('kompas');
  assert.match(kompas.teks, /UTARA MAGNETIS/);
  assert.match(kompas.teks, /deklinasi/);

  const peta = outdoor.navigasiPanduan('peta');
  assert.match(peta.teks, /1:25\.000/);
  assert.match(peta.teks, /kontur/i);

  const matahari = outdoor.navigasiPanduan('matahari');
  assert.match(matahari.teks, /bayangan tongkat/i);
  assert.match(matahari.teks, /Polaris/);

  assert.equal(outdoor.navigasiPanduan('AZIMUTH ').topik, 'azimuth');
  assert.throws(() => outdoor.navigasiPanduan('gps'), /Pilihan: kompas, peta, azimuth, matahari/);
});

test('gpsKonvert DMS→desimal: 6°12\'34.8"S = -6.209667; 106°49\'48"E = 106.83', () => {
  const lat = outdoor.gpsKonvert('6°12\'34.8"S', 'dms');
  assert.ok(Math.abs(lat.desimal - -6.209667) < 1e-6);
  assert.equal(lat.dms, '6°12\'34.8"S');
  assert.deepEqual([lat.derajat, lat.menit, lat.detik, lat.arah], [6, 12, 34.8, 'S']);
  assert.match(lat.teks, /-6\.209667/);

  const lon = outdoor.gpsKonvert('106°49\'48"E', 'dms');
  assert.ok(Math.abs(lon.desimal - 106.83) < 1e-6);
  assert.equal(lon.arah, 'E');

  const spasi = outdoor.gpsKonvert('6 12 34.8 s', 'dms');
  assert.ok(Math.abs(spasi.desimal - -6.209667) < 1e-6);

  assert.throws(() => outdoor.gpsKonvert('6°12\'34.8', 'dms'), /arah N\/S\/E\/W wajib/);
  assert.throws(() => outdoor.gpsKonvert('6°75\'0"S', 'dms'), /Menit dan detik harus 0-59/);
  assert.throws(() => outdoor.gpsKonvert('106°49\'48"N', 'dms'), /Derajat maksimal 90/); // arah N = lintang, 106 > 90
});

test('gpsKonvert desimal→DMS dan round-trip ±1e-6', () => {
  const a = outdoor.gpsKonvert(-6.2094, 'desimal');
  assert.equal(a.dms, '6°12\'33.84"S');
  assert.equal(a.arah, 'S');

  const b = outdoor.gpsKonvert(106.83, 'desimal', { sumbu: 'lon' });
  assert.equal(b.dms, '106°49\'48"E');
  assert.equal(b.arah, 'E');

  const c = outdoor.gpsKonvert('6.2094 S', 'desimal');
  assert.ok(Math.abs(c.desimal - -6.2094) < 1e-9);

  // Round-trip DMS → desimal → DMS identik; desimal → DMS → desimal ≤ 1e-6.
  for (const teks of ['6°12\'34.8"S', '106°49\'48"E', '0°0\'0"N', '7°33\'25.41"S', '110°26\'14.6"E']) {
    const d1 = outdoor.gpsKonvert(teks, 'dms');
    const d2 = outdoor.gpsKonvert(d1.dms, 'dms');
    assert.equal(d2.dms, teks, `round-trip DMS gagal untuk ${teks}`);
    const kembali = outdoor.gpsKonvert(d1.desimal, 'desimal', { sumbu: d1.arah === 'N' || d1.arah === 'S' ? 'lat' : 'lon' });
    assert.equal(kembali.dms, d1.dms);
    assert.ok(Math.abs(kembali.desimal - d1.desimal) <= 1e-6);
  }

  assert.throws(() => outdoor.gpsKonvert('91 N', 'desimal'), /-90 sampai 90/);
  assert.throws(() => outdoor.gpsKonvert(200, 'desimal', { sumbu: 'lon' }), /-180 sampai 180/);
  assert.throws(() => outdoor.gpsKonvert(1, 'pol'), /Pilihan: dms, desimal/);
});

test('jarakHaversine: Jakarta–Surabaya ±667 km, Jakarta–Bandung ±121 km, nol & simetri', () => {
  const jsb = outdoor.jarakHaversine(-6.2, 106.8, -7.25, 112.75);
  assert.ok(jsb > 660 && jsb < 675, `JKT-SBY = ${jsb} km`);

  const jbd = outdoor.jarakHaversine(-6.2, 106.8, -6.9176, 107.6191);
  assert.ok(jbd > 115 && jbd < 126, `JKT-BDG = ${jbd} km`);

  assert.equal(outdoor.jarakHaversine(-6.2, 106.8, -6.2, 106.8), 0);
  assert.equal(outdoor.jarakHaversine(-6.2, 106.8, -7.25, 112.75), outdoor.jarakHaversine(-7.25, 112.75, -6.2, 106.8));
  assert.throws(() => outdoor.jarakHaversine(91, 0, 0, 0), /Lintang 1 harus angka -90-90/);
  assert.throws(() => outdoor.jarakHaversine(0, 181, 0, 0), /Bujur 1 harus angka -180-180/);
});

// --- #681 waypoint (persisten) ---

test('waypoint persisten: tambah → list → jarak haversine → hapus; batas 100', () => {
  const w1 = outdoor.waypointTambah(U4, { nama: 'Basecamp Cibodas', lat: -6.7417, lon: 107.0117, keterangan: 'jalur Gede' });
  const w2 = outdoor.waypointTambah(U4, { nama: 'Puncak Gede', lat: -6.7728, lon: 106.9822 });
  assert.equal(w1.id, 1); assert.equal(w2.id, 2);
  assert.equal(w2.lat, -6.7728);

  const list = outdoor.waypointList(U4);
  assert.equal(list.length, 2);
  assert.equal(list[0].nama, 'Puncak Gede'); // terbaru dulu
  assert.match(outdoor.formatWaypointList(list), /Basecamp Cibodas — -6\.7417, 107\.0117/);

  const jarak = outdoor.waypointJarak(U4, 1, 2);
  const manual = outdoor.jarakHaversine(-6.7417, 107.0117, -6.7728, 106.9822);
  assert.equal(jarak.jarakKm, manual);
  assert.ok(jarak.jarakKm > 3 && jarak.jarakKm < 6, `jarak = ${jarak.jarakKm}`);
  assert.match(jarak.teks, /Basecamp Cibodas → Puncak Gede/);

  const hapus = outdoor.waypointHapus(U4, 1);
  assert.equal(hapus.dihapus.nama, 'Basecamp Cibodas');
  assert.equal(hapus.sisa, 1);
  assert.equal(outdoor.waypointList(U4).length, 1);

  assert.throws(() => outdoor.waypointTambah(U4, { nama: '', lat: 0, lon: 0 }), /Nama titik wajib diisi/);
  assert.throws(() => outdoor.waypointTambah(U4, { nama: 'X', lat: 95, lon: 0 }), /Lintang \(lat\) harus angka -90-90/);
  assert.throws(() => outdoor.waypointTambah(U4, { nama: 'X', lat: 0, lon: -181 }), /Bujur \(lon\) harus angka -180-180/);
  assert.throws(() => outdoor.waypointJarak(U4, 1, 2), /tidak ditemukan/);
  assert.throws(() => outdoor.waypointHapus(U4, 9), /Waypoint id 9 tidak ditemukan/);

  for (let i = 0; i < 100; i++) outdoor.waypointTambah('wp-batas', { nama: `titik ${i}`, lat: 0, lon: 0 });
  assert.throws(() => outdoor.waypointTambah('wp-batas', { nama: 'kelebihan', lat: 0, lon: 0 }), /Waypoint penuh \(maks 100\)/);
});

// --- #682 cuaca ekstrem ---

test('cuacaEkstremPanduan: 5 jenis lengkap SEBELUM/SAAT/SESUDAH + sumber BMKG; alias & error', () => {
  const jenis = ['banjir', 'angin_kencang', 'hujan_lebat', 'gelombang_laut', 'cuaca_panas'];
  for (const j of jenis) {
    const d = outdoor.cuacaEkstremPanduan(j);
    assert.ok(d.sebelum.length >= 2 && d.saat.length >= 2 && d.sesudah.length >= 2, `bobot ${j} kurang`);
    assert.ok(d.tandaBahaya.length >= 2);
    assert.match(d.teks, /BMKG/);
    assert.match(d.teks, /SEBELUM/);
    assert.match(d.teks, /SAAT KEJADIAN/);
    assert.match(d.teks, /SESUDAH/);
  }
  assert.match(outdoor.cuacaEkstremPanduan('banjir').teks, /15 cm arus deras/);
  assert.equal(outdoor.cuacaEkstremPanduan('angin kencang').jenis, 'angin_kencang'); // alias spasi
  assert.throws(() => outdoor.cuacaEkstremPanduan('tornado'), /Pilihan: banjir, angin_kencang, hujan_lebat, gelombang_laut, cuaca_panas/);
});

// --- #683 checklist luar negeri ---

test('luarNegeriChecklist: paspor 6 bulan, visa, asuransi, adaptor, bea cukai, disclaimer kedutaan', () => {
  const d = outdoor.luarNegeriChecklist({ hari: 5, negara: 'Jepang' });
  assert.equal(d.hari, 5);
  assert.equal(d.negara, 'Jepang');
  assert.match(d.teks, /minimal 6 bulan/);
  assert.match(d.teks, /Visa/);
  assert.match(d.teks, /Asuransi perjalanan/i);
  assert.match(d.teks, /Kartu kredit\/debit internasional/);
  assert.match(d.teks, /Adaptor steker/);
  assert.match(d.teks, /pabean|deklarasi/i);
  assert.match(d.teks, /situs kedutaan/i);
  assert.match(d.teks, /\(5 hari\)/);
  assert.match(d.bekal[0], /±5 set/);

  const lama = outdoor.luarNegeriChecklist({ hari: 30 });
  assert.match(lama.bekal[0], /±7 set/); // dibatasi 7 set + cuci di tempat
  assert.match(outdoor.luarNegeriChecklist({}).teks, /minimal 6 bulan/);
  assert.throws(() => outdoor.luarNegeriChecklist({ hari: 0 }), /Lama perjalanan \(hari\) harus angka 1-365/);
});

// --- #684 etika kunjungan ---

test('etikaKunjungan: masjid, pura (sarung & canang), dan semua 6 tempat punya teks lengkap', () => {
  const masjid = outdoor.etikaKunjungan('masjid');
  assert.match(masjid.pakaian, /aurat|kerudung/i);
  assert.match(masjid.teks, /Pakaian :/);

  const pura = outdoor.etikaKunjungan('pura');
  assert.match(pura.pakaian, /sarung/i);
  assert.match(pura.persembahan, /canang/);
  assert.match(pura.foto, /pelataran/);

  for (const t of ['masjid', 'gereja', 'pura', 'vihara', 'klenteng', 'kampung_adat']) {
    const d = outdoor.etikaKunjungan(t);
    assert.ok(d.pakaian && d.perilaku && d.foto && d.persembahan);
    assert.match(d.teks, /hormat/i);
  }
  assert.equal(outdoor.etikaKunjungan('Kampung Adat').tempat, 'kampung_adat');
  assert.throws(() => outdoor.etikaKunjungan('kuil'), /Pilihan: masjid, gereja, pura, vihara, klenteng, kampung_adat/);
});

// --- #675 trail & helper cuacaMini ---

test('trailPanduan: hiking vs trail run beda fokus; teks menyebut panduan pasangannya', () => {
  const hk = outdoor.trailPanduan();
  assert.equal(hk.jenis, 'hiking');
  assert.match(hk.teks, /Daypack/);
  assert.match(hk.teks, /Kabut = berhenti/);
  assert.match(hk.teks, /\.trail trail_run/);

  const tr = outdoor.trailPanduan('trail run'); // alias spasi
  assert.equal(tr.jenis, 'trail_run');
  assert.match(tr.teks, /cadence|frekuensi tinggi/i);
  assert.match(tr.teks, /\.trail hiking/);
  assert.ok(hk.label !== tr.label);

  assert.throws(() => outdoor.trailPanduan('axerobics'), /Pilihan: hiking, trail_run/);
});

test('cuacaMini: 30°C/70% terasa ±35°C kategori bahaya; 24°C/60% aman; validasi rentang', () => {
  const panas = outdoor.cuacaMini({ suhu: 30, kelembapan: 70 });
  assert.ok(Math.abs(panas.heatIndexC - 35.0) <= 1.5, `HI = ${panas.heatIndexC}`);
  assert.equal(panas.kategori, 'bahaya');
  assert.match(panas.teks, /Terasa seperti/);
  assert.match(panas.teks, /Rothfusz/);

  const nyaman = outdoor.cuacaMini({ suhu: 24, kelembapan: 60 });
  assert.equal(nyaman.heatIndexC, 24);
  assert.equal(nyaman.kategori, 'aman');

  const sangatPanas = outdoor.cuacaMini({ suhu: 33, kelembapan: 75 });
  assert.equal(sangatPanas.kategori, 'bahaya ekstrem');

  assert.throws(() => outdoor.cuacaMini({ suhu: 60, kelembapan: 50 }), /Suhu \(°C\) harus angka -10-55/);
  assert.throws(() => outdoor.cuacaMini({ suhu: 30, kelembapan: 120 }), /Kelembapan \(%\) harus angka 0-100/);
});
