// Fitur temuan lokasi terdekat via Overpass API (OpenStreetMap) tanpa
// dependensi tambahan: fasilitas kesehatan, SPBU, rest area, wisata, kuliner,
// penginapan, ATM/bank, masjid, dan toilet umum. Satu helper `overpassCari`
// membangun query `node(around:...)` lalu 9 fungsi tipis memetakan satu tag
// masing-masing. Hasil diurutkan berdasarkan jarak haversine dari titik user,
// maksimal 8 lokasi, tiap lokasi dilengkapi link Google Maps.
// Semua fungsi menerima opsi { fetchImpl, radiusM } supaya test bisa inject
// mock tanpa jaringan nyata; fetch bawaan memakai AbortSignal.timeout(15.000)
// karena Overpass sering lambat merespons.

/** Endpoint resmi Overpass API (interpreter). */
export const ENDPOINT_OVERPASS = 'https://overpass-api.de/api/interpreter';

/** Radius pencarian default (meter). */
export const RADIUS_BAWAAN = 2000;

/** Batas lokasi yang ditampilkan setelah diurutkan terdekat. */
export const MAKS_HASIL = 8;

const SALAH_OVERPASS = 'Layanan Overpass sedang tidak bisa dihubungi, coba lagi nanti.';

/**
 * @typedef {Object} TempatTemuan
 * @property {string} nama Nama lokasi dari tag `name` ("(tanpa nama)" bila kosong).
 * @property {number} lat
 * @property {number} lon
 * @property {number} jarakM Jarak haversine dari titik user (meter, dibulatkan).
 * @property {string} mapsUrl Link Google Maps ke koordinat lokasi.
 * @property {string} jamBuka Tag `opening_hours` (string kosong bila tidak ada).
 * @property {string} telepon Tag `phone`/`contact:phone` (string kosong bila tidak ada).
 * @property {string} merek Tag `brand` (string kosong bila tidak ada).
 */

/**
 * @typedef {Object} HasilCari
 * @property {string} endpoint Endpoint Overpass yang dipakai.
 * @property {string} kueri Query lengkap yang dikirim di body `data=`.
 * @property {number} radiusM Radius efektif pencarian (meter).
 * @property {{ lat: number, lon: number }} pusat Titik acuan pencarian.
 * @property {number} jumlah Jumlah lokasi pada daftar.
 * @property {TempatTemuan[]} daftar Lokasi terurut terdekat (maks MAKS_HASIL).
 */

/**
 * @typedef {Object} HasilTemuan
 * @property {string} label Nama kategori lokasi dalam bahasa Indonesia.
 * @property {string} endpoint Endpoint Overpass yang dipakai.
 * @property {string} kueri Query lengkap yang dikirim di body `data=`.
 * @property {number} radiusM Radius efektif pencarian (meter).
 * @property {{ lat: number, lon: number }} pusat Titik acuan pencarian.
 * @property {number} jumlah Jumlah lokasi pada daftar.
 * @property {TempatTemuan[]} daftar Lokasi terurut terdekat (maks MAKS_HASIL).
 * @property {string} teks Teks siap kirim ke WhatsApp.
 */

/** @param {unknown} [opts] @returns {Record<string, any>} */
function opsi(opts) {
  return opts && typeof opts === 'object' ? /** @type {Record<string, any>} */ (opts) : {};
}

/** @typedef {(url: string, init?: any) => Promise<any>} FetchFungsi */

/** @param {unknown} nilai @param {string} nama @param {number} min @param {number} max @returns {number} */
function cekAngka(nilai, nama, min, max) {
  const n = Number(nilai);
  if (!Number.isFinite(n) || n < min || n > max) throw new Error(`${nama} harus angka ${min}-${max}.`);
  return n;
}

/** Radius: default 2000, dipatok 50-50000 meter. @param {unknown} [nilai] @returns {number} */
function cekRadius(nilai) {
  if (nilai == null || nilai === '') return RADIUS_BAWAAN;
  const r = Math.round(Number(nilai));
  if (!Number.isFinite(r) || r < 50 || r > 50_000) throw new Error('Radius harus angka 50-50000 meter.');
  return r;
}

/** Jarak haversine dua titik koordinat (meter, dibulatkan). @param {number} lat1 @param {number} lon1 @param {number} lat2 @param {number} lon2 @returns {number} */
export function jarakMeter(lat1, lon1, lat2, lon2) {
  const rad = Math.PI / 180;
  const dLat = (lat2 - lat1) * rad;
  const dLon = (lon2 - lon1) * rad;
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * Math.sin(dLon / 2) ** 2;
  return Math.round(2 * 6_371_000 * Math.asin(Math.sqrt(Math.min(1, a))));
}

/** @param {number} n @returns {string} */
const angka = (n) => Number(n).toLocaleString('id-ID');

/** @param {number} n @returns {string} */
const koordinat = (n) => Number(n).toFixed(5);

/**
 * Sifatkan satu atau beberapa selector tag Overpass (tanpa kurung siku) menjadi
 * rangkaian `[...]` untuk query. Contoh: ['amenity=place_of_worship', 'religion=muslim']
 * → `[amenity=place_of_worship][religion=muslim]`.
 * @param {unknown} pilih
 * @returns {string}
 */
function susunSelector(pilih) {
  const daftar = Array.isArray(pilih) ? pilih : [pilih];
  const bersih = daftar.map((s) => String(s ?? '').trim()).filter(Boolean);
  if (bersih.length === 0) throw new Error('Tag pencarian lokasi wajib diisi.');
  return bersih.map((s) => `[${s}]`).join('');
}

/**
 * Helper inti: cari node OSM di sekitar satu titik lewat Overpass API.
 * POST ke interpreter dengan body `data=[out:json];node(around:{radius},{lat},{lon})[{tag}];out 10;`
 * lalu urutkan hasil berdasarkan jarak haversine dan ambil maksimal 8.
 * @param {unknown} lat Latitude titik user (-90 sampai 90).
 * @param {unknown} lon Longitude titik user (-180 sampai 180).
 * @param {string | string[]} pilih Selector tag Overpass tanpa kurung siku, boleh beberapa.
 * @param {{ fetchImpl?: unknown, radiusM?: unknown, endpoint?: unknown }} [opts]
 * @returns {Promise<HasilCari>}
 */
export async function overpassCari(lat, lon, pilih, opts) {
  const o = opsi(opts);
  const latt = cekAngka(lat, 'Latitude', -90, 90);
  const lont = cekAngka(lon, 'Longitude', -180, 180);
  const radiusM = cekRadius(o.radiusM);
  const endpoint = String(o.endpoint || ENDPOINT_OVERPASS).trim();
  const kueri = `[out:json];node(around:${radiusM},${latt},${lont})${susunSelector(pilih)};out 10;`;

  const impl = o.fetchImpl ?? globalThis.fetch;
  if (typeof impl !== 'function') throw new Error('Fungsi fetch tidak tersedia di lingkungan ini.');
  const init = {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: `data=${kueri}`,
    ...(o.fetchImpl == null && typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout === 'function'
      ? { signal: AbortSignal.timeout(15_000) }
      : {}),
  };

  let res;
  try {
    res = await /** @type {FetchFungsi} */ (impl)(endpoint, init);
  } catch {
    throw new Error(SALAH_OVERPASS);
  }
  if (!res || res.ok === false || Number(res.status) !== 200) throw new Error(SALAH_OVERPASS);

  let teks = '';
  try {
    teks = await res.text();
  } catch {
    throw new Error(SALAH_OVERPASS);
  }
  let data;
  try {
    data = JSON.parse(String(teks));
  } catch {
    throw new Error(SALAH_OVERPASS);
  }
  const elemen = /** @type {Record<string, any>} */ (data)?.elements;
  if (!data || typeof data !== 'object' || !Array.isArray(elemen)) throw new Error(SALAH_OVERPASS);

  const daftar = elemen
    .map((el) => {
      const e = /** @type {Record<string, any>} */ (el);
      const tags = e.tags && typeof e.tags === 'object' ? /** @type {Record<string, any>} */ (e.tags) : {};
      const elat = Number(e.lat);
      const elon = Number(e.lon);
      /** @type {TempatTemuan} */
      const tempat = {
        nama: String(tags.name ?? '').trim() || '(tanpa nama)',
        lat: elat,
        lon: elon,
        jarakM: jarakMeter(latt, lont, elat, elon),
        mapsUrl: `https://maps.google.com/?q=${elat},${elon}`,
        jamBuka: String(tags.opening_hours ?? '').trim(),
        telepon: String(tags.phone ?? tags['contact:phone'] ?? '').trim(),
        merek: String(tags.brand ?? '').trim(),
      };
      return tempat;
    })
    .filter((t) => Number.isFinite(t.lat) && Number.isFinite(t.lon))
    .sort((a, b) => a.jarakM - b.jarakM)
    .slice(0, MAKS_HASIL);

  return { endpoint, kueri, radiusM, pusat: { lat: latt, lon: lont }, jumlah: daftar.length, daftar };
}

/**
 * Susun teks WhatsApp: header + daftar lokasi bernomor dengan jarak dan link
 * maps; bila kosong, tampilkan pesan saran perbesar radius.
 * @param {string} judul Judul beremoji untuk baris pertama.
 * @param {string} label Nama kategori untuk pesan kosong.
 * @param {{ lat: number, lon: number }} pusat Titik acuan pencarian.
 * @param {number} radiusM Radius efektif pencarian.
 * @param {TempatTemuan[]} daftar
 * @returns {string}
 */
function formatTeksTemuan(judul, label, pusat, radiusM, daftar) {
  const kepala = [
    `${judul}`,
    `◉ Pusat : ${koordinat(pusat.lat)}, ${koordinat(pusat.lon)} (radius ${angka(radiusM)} m)`,
  ];
  if (daftar.length === 0) {
    return [...kepala, `◉ Tidak ada ${label} ditemukan dalam radius ${angka(radiusM)} m — perbesar radius atau geser titik.`].join('\n');
  }
  const blok = daftar.map((t, i) => [
    `◉ ${i + 1}. *${t.nama}* — ${angka(t.jarakM)} m`,
    ...(t.jamBuka ? [`   Jam : ${t.jamBuka}`] : []),
    ...(t.telepon ? [`   Telp : ${t.telepon}`] : []),
    ...(t.merek ? [`   Merek : ${t.merek}`] : []),
    `   ${t.mapsUrl}`,
  ].join('\n'));
  return [...kepala, `◉ Ditemukan : ${daftar.length} lokasi terdekat`, '', ...blok].join('\n');
}

/** Kerangka bersama 9 fungsi tipis: panggil helper lalu format teks. @param {unknown} lat @param {unknown} lon @param {string | string[]} pilih @param {{ emoji: string, judul: string, label: string }} tampilan @param {{ fetchImpl?: unknown, radiusM?: unknown, endpoint?: unknown }} [opts] @returns {Promise<HasilTemuan>} */
async function cariTemuan(lat, lon, pilih, tampilan, opts) {
  const hasil = await overpassCari(lat, lon, pilih, opts);
  return {
    label: tampilan.label,
    endpoint: hasil.endpoint,
    kueri: hasil.kueri,
    radiusM: hasil.radiusM,
    pusat: hasil.pusat,
    jumlah: hasil.jumlah,
    daftar: hasil.daftar,
    teks: formatTeksTemuan(`${tampilan.emoji} *${tampilan.judul}*`, tampilan.label, hasil.pusat, hasil.radiusM, hasil.daftar),
  };
}

/**
 * #119 Fasilitas kesehatan terdekat: rumah sakit + klinik (amenity=hospital|clinic).
 * @param {unknown} lat Latitude titik user (-90 sampai 90).
 * @param {unknown} lon Longitude titik user (-180 sampai 180).
 * @param {{ fetchImpl?: unknown, radiusM?: unknown, endpoint?: unknown }} [opts]
 * @returns {Promise<HasilTemuan>}
 */
export function faskesTerdekat(lat, lon, opts) {
  return cariTemuan(lat, lon, ['amenity~"^(hospital|clinic)$"'], { emoji: '🏥', judul: 'Fasilitas Kesehatan Terdekat', label: 'fasilitas kesehatan (rumah sakit/klinik)' }, opts);
}

/**
 * #202 SPBU terdekat (amenity=fuel).
 * @param {unknown} lat Latitude titik user (-90 sampai 90).
 * @param {unknown} lon Longitude titik user (-180 sampai 180).
 * @param {{ fetchImpl?: unknown, radiusM?: unknown, endpoint?: unknown }} [opts]
 * @returns {Promise<HasilTemuan>}
 */
export function spbuTerdekat(lat, lon, opts) {
  return cariTemuan(lat, lon, ['amenity=fuel'], { emoji: '⛽', judul: 'SPBU Terdekat', label: 'SPBU' }, opts);
}

/**
 * #203 Rest area jalan tol terdekat (highway=services|rest_area).
 * @param {unknown} lat Latitude titik user (-90 sampai 90).
 * @param {unknown} lon Longitude titik user (-180 sampai 180).
 * @param {{ fetchImpl?: unknown, radiusM?: unknown, endpoint?: unknown }} [opts]
 * @returns {Promise<HasilTemuan>}
 */
export function restAreaTerdekat(lat, lon, opts) {
  return cariTemuan(lat, lon, ['highway~"^(services|rest_area)$"'], { emoji: '🛣️', judul: 'Rest Area Terdekat', label: 'rest area' }, opts);
}

/**
 * #204 Wisata terdekat (tourism=attraction).
 * @param {unknown} lat Latitude titik user (-90 sampai 90).
 * @param {unknown} lon Longitude titik user (-180 sampai 180).
 * @param {{ fetchImpl?: unknown, radiusM?: unknown, endpoint?: unknown }} [opts]
 * @returns {Promise<HasilTemuan>}
 */
export function wisataTerdekat(lat, lon, opts) {
  return cariTemuan(lat, lon, ['tourism=attraction'], { emoji: '🏖️', judul: 'Wisata Terdekat', label: 'tempat wisata' }, opts);
}

/**
 * #204 Kuliner terdekat: restoran + kafe (amenity=restaurant|cafe).
 * @param {unknown} lat Latitude titik user (-90 sampai 90).
 * @param {unknown} lon Longitude titik user (-180 sampai 180).
 * @param {{ fetchImpl?: unknown, radiusM?: unknown, endpoint?: unknown }} [opts]
 * @returns {Promise<HasilTemuan>}
 */
export function kulinerTerdekat(lat, lon, opts) {
  return cariTemuan(lat, lon, ['amenity~"^(restaurant|cafe)$"'], { emoji: '🍽️', judul: 'Kuliner Terdekat', label: 'restoran/kafe' }, opts);
}

/**
 * #205 Penginapan terdekat: hotel + guest house (tourism=hotel|guest_house).
 * @param {unknown} lat Latitude titik user (-90 sampai 90).
 * @param {unknown} lon Longitude titik user (-180 sampai 180).
 * @param {{ fetchImpl?: unknown, radiusM?: unknown, endpoint?: unknown }} [opts]
 * @returns {Promise<HasilTemuan>}
 */
export function penginapanTerdekat(lat, lon, opts) {
  return cariTemuan(lat, lon, ['tourism~"^(hotel|guest_house)$"'], { emoji: '🛏️', judul: 'Penginapan Terdekat', label: 'penginapan' }, opts);
}

/**
 * #206 ATM & bank terdekat (amenity=atm|bank).
 * @param {unknown} lat Latitude titik user (-90 sampai 90).
 * @param {unknown} lon Longitude titik user (-180 sampai 180).
 * @param {{ fetchImpl?: unknown, radiusM?: unknown, endpoint?: unknown }} [opts]
 * @returns {Promise<HasilTemuan>}
 */
export function atmTerdekat(lat, lon, opts) {
  return cariTemuan(lat, lon, ['amenity~"^(atm|bank)$"'], { emoji: '🏧', judul: 'ATM & Bank Terdekat', label: 'ATM/bank' }, opts);
}

/**
 * #207 Masjid terdekat (amenity=place_of_worship + religion=muslim).
 * @param {unknown} lat Latitude titik user (-90 sampai 90).
 * @param {unknown} lon Longitude titik user (-180 sampai 180).
 * @param {{ fetchImpl?: unknown, radiusM?: unknown, endpoint?: unknown }} [opts]
 * @returns {Promise<HasilTemuan>}
 */
export function masjidTerdekat(lat, lon, opts) {
  return cariTemuan(lat, lon, ['amenity=place_of_worship', 'religion=muslim'], { emoji: '🕌', judul: 'Masjid Terdekat', label: 'masjid' }, opts);
}

/**
 * #485 Toilet umum terdekat (amenity=toilets).
 * @param {unknown} lat Latitude titik user (-90 sampai 90).
 * @param {unknown} lon Longitude titik user (-180 sampai 180).
 * @param {{ fetchImpl?: unknown, radiusM?: unknown, endpoint?: unknown }} [opts]
 * @returns {Promise<HasilTemuan>}
 */
export function toiletTerdekat(lat, lon, opts) {
  return cariTemuan(lat, lon, ['amenity=toilets'], { emoji: '🚻', judul: 'Toilet Umum Terdekat', label: 'toilet umum' }, opts);
}

/**
 * #475 Stasiun/terminal terdekat (railway=station + amenity=bus_station).
 * @param {unknown} lat Latitude titik user (-90 sampai 90).
 * @param {unknown} lon Longitude titik user (-180 sampai 180).
 * @param {{ fetchImpl?: unknown, radiusM?: unknown, endpoint?: unknown }} [opts]
 * @returns {Promise<HasilTemuan>}
 */
export function terminalTerdekat(lat, lon, opts) {
  return cariTemuan(lat, lon, ['amenity=bus_station', 'railway=station'], { emoji: '🚉', judul: 'Stasiun & Terminal Terdekat', label: 'stasiun/terminal' }, opts);
}
