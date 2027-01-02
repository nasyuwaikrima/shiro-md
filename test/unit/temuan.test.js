// Test fitur temuan lokasi terdekat via Overpass API: helper overpassCari
// (query body, status non-200, JSON rusak, urut jarak, maks 8, link maps) dan
// 9 fungsi tipis per tag. Semua test inject mock fetch — tanpa jaringan nyata.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  ENDPOINT_OVERPASS,
  MAKS_HASIL,
  RADIUS_BAWAAN,
  atmTerdekat,
  faskesTerdekat,
  jarakMeter,
  kulinerTerdekat,
  masjidTerdekat,
  overpassCari,
  penginapanTerdekat,
  restAreaTerdekat,
  spbuTerdekat,
  toiletTerdekat,
  wisataTerdekat,
} from '../../src/lib/temuan.js';

/** Mock fetch: catat url+init tiap panggilan, jawab lewat responder. @param {(ctx: { url: string, init: any, body: string }) => any} responder @returns {{ impl: (url: string, init?: any) => Promise<any>, panggilan: Array<{ url: string, init: any, body: string }> }} */
function buatFetch(responder) {
  const panggilan = [];
  const impl = async (url, init) => {
    const alamat = String(url);
    const isi = { url: alamat, init, body: String(init?.body ?? '') };
    panggilan.push(isi);
    return responder(isi);
  };
  return { impl, panggilan };
}

/** Balasan Overpass JSON 200. @param {unknown} data @returns {(ctx: any) => Response} */
const overpassRes = (data) => () => new Response(JSON.stringify(data), { status: 200 });

/** Node OSM contoh. @param {number} id @param {string} nama @param {number} lat @param {number} lon @param {Record<string, string>} [tags] @returns {Record<string, any>} */
const nodeOsm = (id, nama, lat, lon, tags = {}) => ({ type: 'node', id, lat, lon, tags: { name: nama, ...tags } });

/** Titik user (Monas) & 5 element contoh dengan jarak bervariasi. */
const LAT = -6.2;
const LON = 106.816666;
const ELEMENTS_LIMA = [
  nodeOsm(1, 'RS Paling Jauh', -6.3, 106.82, { amenity: 'hospital', phone: '021-555' }),
  nodeOsm(2, 'Klinik Paling Dekat', -6.2001, 106.8167, { amenity: 'clinic', opening_hours: '24/7', brand: 'Klinik Sehat' }),
  nodeOsm(3, 'RS Tengah', -6.25, 106.818, { amenity: 'hospital' }),
  nodeOsm(4, '', -6.21, 106.817, { amenity: 'clinic' }),
  nodeOsm(5, 'Klinik Dua', -6.22, 106.819, { amenity: 'clinic' }),
];
const OVERPASS_LIMA = { version: 0.6, generator: 'Overpass API 0.7', elements: ELEMENTS_LIMA };

test('jarakMeter: jarak haversine sesuai dan selalu bilangan bulat meter', () => {
  assert.equal(jarakMeter(-6.2, 106.816666, -6.2, 106.816666), 0);
  assert.equal(jarakMeter(-6.2, 106.816666, -6.2, 106.826666), 1105, '0,01° bujur di lintang -6,2 dikali cos(lintang)');
  assert.equal(jarakMeter(-6.2, 106.816666, -6.3, 106.816666), 11119, '±11 km untuk 0,1 derajat lintang');
});

test('overpassCari: POST ke endpoint Overpass, body berisi koordinat, radius, tag, dan out 10', async () => {
  const m = buatFetch(overpassRes(OVERPASS_LIMA));
  const hasil = await overpassCari(LAT, LON, ['amenity~"^(hospital|clinic)$"'], { fetchImpl: m.impl });
  assert.equal(m.panggilan.length, 1);
  assert.equal(m.panggilan[0].url, ENDPOINT_OVERPASS);
  assert.equal(m.panggilan[0].init.method, 'POST');
  assert.equal(m.panggilan[0].init.headers['Content-Type'], 'application/x-www-form-urlencoded');
  assert.equal(m.panggilan[0].body, `data=[out:json];node(around:${RADIUS_BAWAAN},${LAT},${LON})[amenity~"^(hospital|clinic)$"];out 10;`);
  assert.equal(hasil.kueri, `[out:json];node(around:${RADIUS_BAWAAN},${LAT},${LON})[amenity~"^(hospital|clinic)$"];out 10;`);
  assert.deepEqual(hasil.pusat, { lat: LAT, lon: LON });
  assert.equal(hasil.radiusM, RADIUS_BAWAAN);
});

test('overpassCari: beberapa selector digabung (masjid) dan radius+endpoint opsional dipakai', async () => {
  const m = buatFetch(overpassRes({ elements: [] }));
  const hasil = await overpassCari(LAT, LON, ['amenity=place_of_worship', 'religion=muslim'], {
    radiusM: 5000, endpoint: 'https://overpass.kumi.systems/api/interpreter', fetchImpl: m.impl,
  });
  assert.equal(m.panggilan[0].url, 'https://overpass.kumi.systems/api/interpreter');
  assert.equal(m.panggilan[0].body, `data=[out:json];node(around:5000,${LAT},${LON})[amenity=place_of_worship][religion=muslim];out 10;`);
  assert.equal(hasil.radiusM, 5000);
  assert.equal(hasil.jumlah, 0);
  assert.deepEqual(hasil.daftar, []);
});

test('overpassCari: 5 element diurutkan terdekat dulu, nama kosong diganti, tag wajib terbaca', async () => {
  const m = buatFetch(overpassRes(OVERPASS_LIMA));
  const hasil = await overpassCari(LAT, LON, 'amenity=hospital', { fetchImpl: m.impl });
  assert.equal(hasil.jumlah, 5);
  assert.deepEqual(hasil.daftar.map((t) => t.nama), [
    'Klinik Paling Dekat', '(tanpa nama)', 'Klinik Dua', 'RS Tengah', 'RS Paling Jauh',
  ]);
  const jarak = hasil.daftar.map((t) => t.jarakM);
  assert.deepEqual([...jarak].sort((a, b) => a - b), jarak, 'jarak menaik');
  const dekat = hasil.daftar[0];
  assert.equal(dekat.jamBuka, '24/7');
  assert.equal(dekat.merek, 'Klinik Sehat');
  assert.equal(dekat.mapsUrl, `https://maps.google.com/?q=${ELEMENTS_LIMA[1].lat},${ELEMENTS_LIMA[1].lon}`);
  assert.ok(hasil.daftar[4].telepon.length > 0, 'phone element terjauh terbaca');
  assert.ok(hasil.daftar[4].mapsUrl.startsWith('https://maps.google.com/?q='));
});

test('overpassCari: hasil dipatok maksimal 8 lokasi meski Overpass kirim banyak', async () => {
  const banyak = Array.from({ length: 15 }, (_, i) => nodeOsm(i + 1, `SPBU ${i + 1}`, LAT + (i + 1) * 0.001, LON, { amenity: 'fuel' }));
  const m = buatFetch(overpassRes({ elements: banyak }));
  const hasil = await overpassCari(LAT, LON, ['amenity=fuel'], { fetchImpl: m.impl });
  assert.equal(MAKS_HASIL, 8);
  assert.equal(hasil.jumlah, 8);
  assert.equal(hasil.daftar[0].nama, 'SPBU 1', 'terdekat tetap di urutan pertama');
  assert.ok(hasil.daftar.every((t) => t.mapsUrl.includes('maps.google.com')));
});

test('overpassCari: element tanpa lat/lon valid dibuang', async () => {
  const m = buatFetch(overpassRes({ elements: [nodeOsm(1, 'OK', LAT, LON), { type: 'node', id: 2, lat: 'rusak', lon: 106 }, { type: 'node', id: 3 }] }));
  const hasil = await overpassCari(LAT, LON, ['amenity=fuel'], { fetchImpl: m.impl });
  assert.equal(hasil.jumlah, 1);
  assert.equal(hasil.daftar[0].nama, 'OK');
});

test('overpassCari: status 500 → Error Indonesia', async () => {
  const m = buatFetch(() => new Response('ups', { status: 500 }));
  await assert.rejects(overpassCari(LAT, LON, ['amenity=fuel'], { fetchImpl: m.impl }),
    /Layanan Overpass sedang tidak bisa dihubungi, coba lagi nanti\./);
});

test('overpassCari: status 429 & ok:false → Error Indonesia', async () => {
  const m = buatFetch(() => ({ ok: false, status: 429, text: async () => 'rate limited' }));
  await assert.rejects(overpassCari(LAT, LON, ['amenity=fuel'], { fetchImpl: m.impl }),
    /Layanan Overpass sedang tidak bisa dihubungi/);
});

test('overpassCari: JSON rusak → Error Indonesia', async () => {
  const m = buatFetch(() => new Response('<html>gateway error tapi 200</html>', { status: 200 }));
  await assert.rejects(overpassCari(LAT, LON, ['amenity=fuel'], { fetchImpl: m.impl }),
    /Layanan Overpass sedang tidak bisa dihubungi/);
});

test('overpassCari: fetch melempar (jaringan mati) → Error Indonesia', async () => {
  const m = buatFetch(() => {
    throw new Error('ECONNREFUSED');
  });
  await assert.rejects(overpassCari(LAT, LON, ['amenity=fuel'], { fetchImpl: m.impl }),
    /Layanan Overpass sedang tidak bisa dihubungi/);
});

test('overpassCari: koordinat dan radius tidak valid ditolak sebelum jaringan', async () => {
  const m = buatFetch(overpassRes(OVERPASS_LIMA));
  await assert.rejects(overpassCari(95, LON, ['amenity=fuel'], { fetchImpl: m.impl }), /Latitude harus angka -90-90\./);
  await assert.rejects(overpassCari(LAT, 200, ['amenity=fuel'], { fetchImpl: m.impl }), /Longitude harus angka -180-180\./);
  await assert.rejects(overpassCari(LAT, LON, ['amenity=fuel'], { radiusM: 99999, fetchImpl: m.impl }), /Radius harus angka 50-50000 meter\./);
  assert.equal(m.panggilan.length, 0, 'tidak ada request keluar');
});

/** Tabel 9 fungsi tipis: nama, fungsi, selector tag Overpass, dan judul beremoji. @type {Array<[string, (lat: unknown, lon: unknown, opts?: any) => Promise<any>, string, string]>} */
const TABEL_FITUR = [
  ['faskesTerdekat', faskesTerdekat, '[amenity~"^(hospital|clinic)$"]', '🏥 *Fasilitas Kesehatan Terdekat*'],
  ['spbuTerdekat', spbuTerdekat, '[amenity=fuel]', '⛽ *SPBU Terdekat*'],
  ['restAreaTerdekat', restAreaTerdekat, '[highway~"^(services|rest_area)$"]', '🛣️ *Rest Area Terdekat*'],
  ['wisataTerdekat', wisataTerdekat, '[tourism=attraction]', '🏖️ *Wisata Terdekat*'],
  ['kulinerTerdekat', kulinerTerdekat, '[amenity~"^(restaurant|cafe)$"]', '🍽️ *Kuliner Terdekat*'],
  ['penginapanTerdekat', penginapanTerdekat, '[tourism~"^(hotel|guest_house)$"]', '🛏️ *Penginapan Terdekat*'],
  ['atmTerdekat', atmTerdekat, '[amenity~"^(atm|bank)$"]', '🏧 *ATM & Bank Terdekat*'],
  ['masjidTerdekat', masjidTerdekat, '[amenity=place_of_worship][religion=muslim]', '🕌 *Masjid Terdekat*'],
  ['toiletTerdekat', toiletTerdekat, '[amenity=toilets]', '🚻 *Toilet Umum Terdekat*'],
];

for (const [nama, fungsi, tag, judul] of TABEL_FITUR) {
  test(`${nama}: query memakai tag ${tag} dan teks berformat bullet + link maps`, async () => {
    const m = buatFetch(overpassRes(OVERPASS_LIMA));
    const hasil = await fungsi(LAT, LON, { fetchImpl: m.impl });
    assert.ok(m.panggilan[0].body.includes(`node(around:2000,${LAT},${LON})${tag};out 10;`), 'selector tag masuk body');
    assert.ok(hasil.label.length > 0);
    assert.ok(hasil.teks.startsWith(judul), 'judul beremoji di baris pertama');
    assert.equal(hasil.jumlah, 5);
    assert.match(hasil.teks, /◉ Pusat : -6\.20000, 106\.81667 \(radius 2\.000 m\)/);
    assert.match(hasil.teks, /◉ Ditemukan : 5 lokasi terdekat/);
    assert.match(hasil.teks, /◉ 1\. \*Klinik Paling Dekat\* — \d[\d.]* m/);
    assert.match(hasil.teks, /   Jam : 24\/7/);
    assert.match(hasil.teks, /   Merek : Klinik Sehat/);
    assert.match(hasil.teks, /https:\/\/maps\.google\.com\/\?q=-6\.2001,106\.8167/);
    assert.match(hasil.teks, /◉ 5\. \*RS Paling Jauh\*/);
  });

  test(`${nama}: hasil kosong → pesan saran perbesar radius, bukan error`, async () => {
    const m = buatFetch(overpassRes({ elements: [] }));
    const hasil = await fungsi(LAT, LON, { fetchImpl: m.impl });
    assert.equal(hasil.jumlah, 0);
    assert.deepEqual(hasil.daftar, []);
    assert.match(hasil.teks, /Tidak ada .+ ditemukan dalam radius 2\.000 m — perbesar radius atau geser titik\./);
  });
}

test('faskesTerdekat: status 500 ikut memakai pesan Overpass Indonesia', async () => {
  const m = buatFetch(() => new Response('ups', { status: 500 }));
  await assert.rejects(faskesTerdekat(LAT, LON, { fetchImpl: m.impl }),
    /Layanan Overpass sedang tidak bisa dihubungi, coba lagi nanti\./);
});
