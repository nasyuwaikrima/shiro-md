// Fitur bencana & cuaca: gempa terkini BMKG, gempa global USGS (M4.5+ 24 jam),
// peringatan dini cuaca BMKG, status gunung berapi, banjir PetaBencana, hotspot
// karhutla, panduan pemadaman PLN, prakiraan cuaca 7 hari, dan kualitas udara +
// indeks UV (Open-Meteo). API publik dipakai bila tersedia; layanan tanpa API
// resmi (PVMBG, PLN, hotspot) memakai bank statis yang diberi label jujur,
// bukan data real-time. Semua fungsi jaringan menerima opts { fetchImpl } agar
// bisa di-mock tanpa jaringan; fetch gagal atau status != 200 melempar error
// seragam 'Layanan <nama> sedang tidak bisa dihubungi, coba lagi nanti.'.

const WIB_MS = 7 * 3_600_000;
const TIMEOUT_MS = 10_000;

const URL_AUTOGEMPA = 'https://data.bmkg.go.id/DataMKG/TEWS/autogempa.json';
const URL_GEMPA_GLOBAL = 'https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/4.5_day.geojson';
const URL_PERINGATAN_BMKG = 'https://data.bmkg.go.id/DataMKG/TEWS/peringatandini.xml';
const URL_PETABENCANA = 'https://data.petabencana.id/floods';

const NAMA_HARI_ID = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];

/**
 * Opsi jaringan untuk semua fungsi fetch di modul ini. fetchImpl dipakai test
 * untuk mock tanpa jaringan; endpoint dipakai layanan tanpa API resmi.
 *
 * @typedef {{ fetchImpl?: ((url: string, init?: Record<string, any>) => Promise<any>), endpoint?: string, now?: number }} FetchOpts
 */

/** @param {unknown} teks @returns {string} */
function norm(teks) {
  return String(teks ?? '').toLowerCase().replace(/[^a-z0-9]+/g, '').trim();
}

/** @param {unknown} nilai @returns {string} */
const angka = (nilai) => Number(nilai).toLocaleString('id-ID', { maximumFractionDigits: 2 });

/** @param {string} nama @returns {Error} */
function errLayanan(nama) {
  return new Error(`Layanan ${nama} sedang tidak bisa dihubungi, coba lagi nanti.`);
}

/** @param {string} url @param {FetchOpts} [opts] @param {string} [nama] @returns {Promise<string>} */
async function fetchTeks(url, opts = {}, nama = 'layanan') {
  try {
    const res = await (opts.fetchImpl ?? globalThis.fetch)(url, { signal: AbortSignal.timeout(TIMEOUT_MS) });
    if (!res || res.status !== 200) throw errLayanan(nama);
    return await res.text();
  } catch (e) {
    if (e instanceof Error && e.message.startsWith('Layanan ')) throw e;
    throw errLayanan(nama);
  }
}

/** @param {string} url @param {FetchOpts} [opts] @param {string} [nama] @returns {Promise<any>} */
async function fetchJson(url, opts = {}, nama = 'layanan') {
  const teks = await fetchTeks(url, opts, nama);
  try {
    return JSON.parse(teks);
  } catch {
    throw errLayanan(nama);
  }
}

/** Ambil isi satu tag XML-ish (toleran prefiks namespace & atribut). @param {string} blok @param {string} tag @returns {string} */
function xmlAmbil(blok, tag) {
  const m = new RegExp(`<(?:[\\w.]+:)?${tag}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/(?:[\\w.]+:)?${tag}\\s*>`, 'i').exec(blok);
  return m ? m[1].trim() : '';
}

/** Coba beberapa nama tag secara berurutan, kembalikan isi pertama yang tidak kosong. @param {string} blok @param {string[]} nama @returns {string} */
function xmlAmbilBeberapa(blok, nama) {
  for (const n of nama) {
    const isi = xmlAmbil(blok, n);
    if (isi) return isi;
  }
  return '';
}

/** "6.10 LS" → -6.10 ; "106.50 BT" → 106.50 ; "2.95 UT" → 2.95. @param {unknown} teks @returns {number} */
function parseSumbu(teks) {
  const m = /(-?\d+(?:[.,]\d+)?)\s*(UT|LS|BT|BB|N|S|E|W)?/i.exec(String(teks ?? '').trim());
  if (!m) return NaN;
  let v = Number(m[1].replace(',', '.'));
  const arah = (m[2] ?? '').toUpperCase();
  if (arah === 'LS' || arah === 'S' || arah === 'BB' || arah === 'W') v = -v;
  return v;
}

/** Timestamp epoch ms → "YYYY-MM-DD HH.mm WIB". @param {unknown} epochMs @returns {string} */
function teksWaktuWib(epochMs) {
  const d = new Date(Number(epochMs) + WIB_MS);
  if (Number.isNaN(d.getTime())) return String(epochMs);
  const iso = d.toISOString();
  return `${iso.slice(0, 10)} ${iso.slice(11, 16)} WIB`;
}

/** Jam sekarang (atau opts.now) dalam WIB, format "YYYY-MM-DDTHH:00" untuk cocok dengan baris hourly Open-Meteo. @param {number} now @returns {string} */
function jamWibString(now) {
  return `${new Date(now + WIB_MS).toISOString().slice(0, 13)}:00`;
}

/** @param {string} t "YYYY-MM-DD" @returns {string} nama hari Indonesia */
function namaHariDariTanggal(t) {
  const d = new Date(`${t}T00:00:00Z`);
  return Number.isNaN(d.getTime()) ? t : NAMA_HARI_ID[d.getUTCDay()] ?? t;
}

/** Kode cuaca WMO (Open-Meteo) → teks Indonesia ringkas. @param {unknown} kode @returns {string} */
function teksKodeCuaca(kode) {
  const k = Number(kode);
  if (k === 0) return 'Cerah';
  if (k >= 1 && k <= 3) return 'Cerah berawan';
  if (k === 45 || k === 48) return 'Berkabut';
  if (k >= 51 && k <= 67) return 'Gerimis';
  if (k >= 71 && k <= 77) return 'Salju';
  if (k >= 80 && k <= 82) return 'Hujan lebat';
  if (k >= 95 && k <= 99) return 'Badai petir';
  return 'Cuaca tidak diketahui';
}

// --- #1 gempa terkini BMKG (autogempa.json; JSON resmi, toleran juga XML-ish) ---

/**
 * Parse body autogempa BMKG: utamakan JSON resmi (Infogempa.gempa), jatuh ke
 * ekstraksi tag XML-ish bila body berupa XML. Body rusak total → error layanan.
 *
 * @param {unknown} body
 * @returns {Record<string, any>}
 */
function ambilGempaBmkg(body) {
  const teks = String(body ?? '').trim();
  /** @type {Record<string, any>} */
  let raw = {};
  if (teks.startsWith('{')) {
    try {
      const j = JSON.parse(teks);
      raw = j?.Infogempa?.gempa ?? {};
    } catch {
      throw errLayanan('gempa BMKG');
    }
  }
  const ambil = (tag) => String(raw?.[tag] ?? xmlAmbil(teks, tag) ?? '').trim();
  const hasil = {
    tanggal: ambil('Tanggal'), jam: ambil('Jam'), coordinates: ambil('Coordinates'),
    lintang: ambil('Lintang'), bujur: ambil('Bujur'), magnitude: ambil('Magnitude'),
    kedalaman: ambil('Kedalaman'), wilayah: ambil('Wilayah'), potensi: ambil('Potensi'),
    dirasakan: ambil('Dirasakan'),
  };
  if (!hasil.tanggal && !hasil.wilayah) throw errLayanan('gempa BMKG');
  return hasil;
}

/** @param {Record<string, any>} g @returns {{ lat: number, lon: number }} */
function koordinatGempa(g) {
  const c = String(g.coordinates ?? '').trim();
  if (c.includes(',')) {
    const [a, b] = c.split(',');
    const lat = Number(a);
    const lon = Number(b);
    if (Number.isFinite(lat) && Number.isFinite(lon)) return { lat, lon };
  }
  return { lat: parseSumbu(g.lintang), lon: parseSumbu(g.bujur) };
}

/**
 * Gempa terkini BMKG (autogempa.json): waktu, wilayah, magnitudo, kedalaman,
 * potensi tsunami, link peta Google Maps dari koordinat.
 *
 * @param {FetchOpts} [opts]
 * @returns {Promise<{ sumber: string, tanggal: string, jam: string, coordinates: string, lintang: string, bujur: string, magnitude: string, kedalaman: string, wilayah: string, potensi: string, dirasakan: string, lat: number, lon: number, peta: string, teks: string }>}
 */
export async function gempaTerkini(opts = {}) {
  const g = ambilGempaBmkg(await fetchTeks(URL_AUTOGEMPA, opts, 'gempa BMKG'));
  const { lat, lon } = koordinatGempa(g);
  const peta = `https://maps.google.com/?q=${lat},${lon}`;
  const teks = [
    '🌍 *Gempa Terkini BMKG*',
    '',
    `◉ Waktu : ${g.tanggal || '-'} ${g.jam}`.trim(),
    `◉ Wilayah : ${g.wilayah || '-'}`,
    `◉ Magnitudo : ${g.magnitude || '-'} — Kedalaman ${g.kedalaman || '-'}`,
    `◉ Koordinat : ${g.lintang || '-'}, ${g.bujur || '-'} (${lat}, ${lon})`,
    `◉ Potensi : ${g.potensi || '-'}`,
    `◉ Dirasakan : ${g.dirasakan || '-'}`,
    `◉ Peta : ${peta}`,
    '',
    '_Sumber: BMKG (data.bmkg.go.id) — data awal gempa, bisa diperbarui._',
  ].join('\n');
  return {
    sumber: 'BMKG', tanggal: g.tanggal, jam: g.jam, coordinates: g.coordinates,
    lintang: g.lintang, bujur: g.bujur, magnitude: g.magnitude, kedalaman: g.kedalaman,
    wilayah: g.wilayah, potensi: g.potensi, dirasakan: g.dirasakan, lat, lon, peta, teks,
  };
}

// --- #33 gempa global USGS (M4.5+ dalam 24 jam) ---

/**
 * Gempa global M4.5+ 24 jam terakhir dari USGS GeoJSON: maks 10 kejadian,
 * urut paling baru dulu, waktu ditampilkan dalam WIB.
 *
 * @param {FetchOpts} [opts]
 * @returns {Promise<{ sumber: string, jumlah: number, total: number, gempa: Array<{ tempat: string, magnitudo: number, waktu: string, lat: number, lon: number, kedalamanKm: number }>, teks: string }>}
 */
export async function gempaGlobal(opts = {}) {
  const data = await fetchJson(URL_GEMPA_GLOBAL, opts, 'gempa global USGS');
  const fitur = Array.isArray(data?.features) ? data.features : [];
  const gempa = fitur
    .filter((f) => f?.geometry?.coordinates)
    .map((f) => ({
      tempat: String(f.properties?.place ?? 'lokasi tidak diketahui'),
      magnitudo: Number(f.properties?.mag ?? 0),
      waktu: teksWaktuWib(f.properties?.time),
      lat: Number(f.geometry.coordinates[1] ?? 0),
      lon: Number(f.geometry.coordinates[0] ?? 0),
      kedalamanKm: Number(f.geometry.coordinates[2] ?? 0),
      t: Number(f.properties?.time ?? 0),
    }))
    .sort((a, b) => b.t - a.t)
    .slice(0, 10);
  const teks = [
    `🌐 *Gempa Global M4.5+ (24 jam)* — ${gempa.length} kejadian terbaru`,
    '',
    ...(gempa.length > 0
      ? gempa.map((g) => `◉ ${g.waktu} — M${g.magnitudo.toFixed(1)} — ${g.tempat} (${g.lat}, ${g.lon})`)
      : ['◉ Tidak ada gempa M4.5+ dalam 24 jam terakhir.']),
    '',
    '_Sumber: USGS (earthquake.usgs.gov); magnitudo bisa berubah saat revisi._',
  ].join('\n');
  return { sumber: 'USGS', jumlah: gempa.length, total: fitur.length, gempa, teks };
}

// --- #31 peringatan dini cuaca (endpoint BMKG tidak stabil → parser generik) ---

/**
 * Parser murni blok <Warning> dari XML peringatan dini (toleran nama tag &
 * huruf besar/kecil): tanggal terbit, jenis peringatan, area, level, berlaku.
 *
 * @param {unknown} xmlString
 * @returns {Array<{ tanggal: string, jenis: string, area: string, level: string, berlaku: string }>}
 */
export function parsePeringatan(xmlString) {
  const teks = String(xmlString ?? '');
  const cocok = teks.match(/<(?:[\w.]+:)?Warning(?:\s[^>]*)?>[\s\S]*?<\/(?:[\w.]+:)?Warning\s*>/gi);
  const blok = cocok ? [...cocok] : [];
  return blok.map((b) => ({
    tanggal: xmlAmbilBeberapa(b, ['IssueDateTime', 'IssueDate', 'Issue', 'Tanggal', 'Date']),
    jenis: xmlAmbilBeberapa(b, ['WarningType', 'Type', 'Jenis']),
    area: xmlAmbilBeberapa(b, ['AreaDesc', 'Area', 'Region', 'Wilayah']),
    level: xmlAmbilBeberapa(b, ['Severity', 'Level', 'Tingkat']),
    berlaku: xmlAmbilBeberapa(b, ['Expires', 'ValidUntil', 'BerlakuHingga']),
  }));
}

/**
 * Peringatan dini cuaca: fetch endpoint (default XML BMKG, bisa dioverride via
 * opts.endpoint) lalu parse blok <Warning>. Bila tidak ada peringatan aktif,
 * balas pesan kosong + disclaimer cek bmkg.go.id.
 *
 * @param {FetchOpts} [opts]
 * @returns {Promise<{ ada: boolean, jumlah: number, sumber: string, peringatan: Array<{ tanggal: string, jenis: string, area: string, level: string, berlaku: string }>, teks: string }>}
 */
export async function peringatanCuaca(opts = {}) {
  const endpoint = opts.endpoint ?? URL_PERINGATAN_BMKG;
  const xml = await fetchTeks(endpoint, opts, 'peringatan dini cuaca BMKG');
  const peringatan = parsePeringatan(xml);
  if (peringatan.length === 0) {
    const teks = [
      '🌤️ *Peringatan Dini Cuaca BMKG*',
      '',
      '◉ Tidak ada peringatan dini cuaca aktif saat ini.',
      '',
      '_Peringatan bisa terbit sewaktu-waktu; selalu cek bmkg.go.id untuk keadaan terbaru._',
    ].join('\n');
    return { ada: false, jumlah: 0, sumber: endpoint, peringatan, teks };
  }
  const teks = [
    `⚠️ *Peringatan Dini Cuaca BMKG* (${peringatan.length} peringatan)`,
    '',
    ...peringatan.map((p) => `◉ ${[p.tanggal, p.jenis, p.area].filter(Boolean).join(' — ')}${p.level ? ` (${p.level})` : ''}`),
    '',
    '_Peringatan resmi diterbitkan BMKG; cek bmkg.go.id untuk pembaruan terbaru._',
  ].join('\n');
  return { ada: true, jumlah: peringatan.length, sumber: endpoint, peringatan, teks };
}

// --- #34 status gunung berapi (PVMBG tanpa API JSON publik → bank statis) ---

/** @type {Record<string, any>} */
const BANK_VULKANIK = {
  merapi: { nama: 'Merapi', provinsi: 'Jawa Tengah - DI Yogyakarta', level: 'Level III (Siaga)', status: 'Siaga', catatan: 'Aktivitas efusif dengan awan panas guguran ke barat daya; jarak aman terus dievaluasi.' },
  semeru: { nama: 'Semeru', provinsi: 'Jawa Timur', level: 'Level IV (Awas)', status: 'Awas', catatan: 'Erupsi dengan awa panas; jarak aman 5 km dari puncak, waspada lahar di sungai berhulu Semeru.' },
  sinabung: { nama: 'Sinabung', provinsi: 'Sumatera Utara', level: 'Level II (Waspada)', status: 'Waspada', catatan: 'Aktivitas pascaerupsi masih tinggi; hindari radius sekitar puncak sesuai anjuran PVMBG.' },
  agung: { nama: 'Agung', provinsi: 'Bali', level: 'Level I (Normal)', status: 'Normal', catatan: 'Aktivitas normal dengan degasing rendah; tetap patuhi rambu di area kawah.' },
  raung: { nama: 'Raung', provinsi: 'Jawa Timur', level: 'Level II (Waspada)', status: 'Waspada', catatan: 'Aktivitas degasing/erupsi kecil; pendakian mengikuti ketentuan pengelola.' },
  krakatau: { nama: 'Krakatau (Anak Krakatau)', provinsi: 'Lampung - Banten', level: 'Level III (Siaga)', status: 'Siaga', catatan: 'Erupsi kecil-menengah berulang; jarak aman 2-5 km dari kawah, waspada gelombang di sekitar selat.' },
  marapi: { nama: 'Marapi', provinsi: 'Sumatera Barat', level: 'Level II (Waspada)', status: 'Waspada', catatan: 'Erupsi freatik bisa terjadi tanpa peringatan; tidak ada aktivitas dalam radius 3 km dari puncak.' },
  ruang: { nama: 'Ruang', provinsi: 'Sulawesi Utara', level: 'Level III (Siaga)', status: 'Siaga', catatan: 'Pascaerupsi besar 2024; waspada erupsi lanjutan dan awan panas di sekitar pulau.' },
};

const TANGGAL_DATA_VULKANIK = 'per Desember 2025';

/** @type {Record<string, any>} */
const ALIAS_VULKANIK = { anakkrakatau: 'krakatau' };

/** @param {unknown} nama @returns {string} */
function kunciVulkanik(nama) {
  let n = norm(nama);
  if (n.startsWith('gunung')) n = n.slice(6);
  return String(ALIAS_VULKANIK[n] ?? n);
}

/**
 * Status aktivitas gunung berapi. Tanpa endpoint → bank statis bot (≥8 gunung,
 * diberi tanggal data + disclaimer cek magma.esdm.go.id karena PVMBG belum
 * punya API JSON publik). Dengan opts.endpoint → JSON kustom berupa array atau
 * { gunung: [...] } dipakai sebagai data.
 *
 * @param {unknown} [gunung] nama gunung (boleh "Gunung Merapi", alias "anak krakatau")
 * @param {FetchOpts} [opts]
 * @returns {Promise<Record<string, any>>}
 */
export async function statusVulkanik(gunung, opts = {}) {
  let bank = BANK_VULKANIK;
  let tanggalData = TANGGAL_DATA_VULKANIK;
  let sumber = 'bank statis bot (PVMBG via magma.esdm.go.id)';
  if (opts.endpoint) {
    const data = await fetchJson(opts.endpoint, opts, 'status vulkanik');
    const daftar = Array.isArray(data) ? data : (Array.isArray(data?.gunung) ? data.gunung : []);
    if (daftar.length === 0) throw errLayanan('status vulkanik');
    /** @type {Record<string, any>} */
    const bankKustom = {};
    for (const g of daftar) {
      bankKustom[kunciVulkanik(g?.nama ?? g?.gunung)] = {
        nama: String(g?.nama ?? g?.gunung ?? '?'),
        provinsi: String(g?.provinsi ?? ''),
        level: String(g?.level ?? '?'),
        status: String(g?.status ?? g?.level ?? '?'),
        catatan: String(g?.catatan ?? ''),
      };
    }
    bank = bankKustom;
    tanggalData = !Array.isArray(data) && data?.tanggalData ? String(data.tanggalData) : 'dari endpoint kustom';
    sumber = `endpoint kustom (${opts.endpoint})`;
  }
  if (gunung == null || String(gunung).trim() === '') {
    const daftar = Object.values(bank);
    const teks = [
      `🌋 *Status Gunung Berapi* (${daftar.length} gunung, data ${tanggalData})`,
      '',
      ...daftar.map((g) => `◉ ${g.nama} (${g.provinsi || '-'}) — ${g.level}`),
      '',
      '_Status bisa naik/turun sewaktu-waktu; cek data resmi PVMBG di magma.esdm.go.id._',
    ].join('\n');
    return { semua: true, sumber, tanggalData, jumlah: daftar.length, gunung: daftar, teks };
  }
  const pilihan = bank[kunciVulkanik(gunung)];
  if (!pilihan) {
    throw new Error(`Gunung "${String(gunung).trim()}" tidak ada di bank data bot. Tersedia: ${Object.values(bank).map((g) => g.nama).join(', ')}.`);
  }
  const teks = [
    `🌋 *Status Gunung ${pilihan.nama}*`,
    '',
    `◉ Wilayah : ${pilihan.provinsi || '-'}`,
    `◉ Level : ${pilihan.level} — status *${pilihan.status}*`,
    `◉ Tanggal data : ${tanggalData}`,
    ...(pilihan.catatan ? [`◉ Catatan : ${pilihan.catatan}`] : []),
    '',
    '_Status bisa naik/turun sewaktu-waktu; cek data resmi PVMBG di magma.esdm.go.id._',
  ].join('\n');
  return { ...pilihan, sumber, tanggalData, teks };
}

// --- #132 banjir PetaBencana ---

/** @type {Record<string, any>} */
const KOTA_PETABENCANA = {
  jbd: 'Jakarta', bdg: 'Bandung', sby: 'Surabaya', srk: 'Surakarta', mks: 'Makassar', tgr: 'Tangerang',
};

/** @type {Record<string, any>} */
const STATUS_BANJIR = {
  1: 'Tidak ada banjir dilaporkan',
  2: 'Banjir — tingkat tidak diketahui',
  3: 'Banjir ringan',
  4: 'Banjir sedang',
  5: 'Banjir berat',
};

/** @returns {string} daftar kota "Jakarta (jbd), ..." */
const daftarKotaBanjir = () => Object.entries(KOTA_PETABENCANA).map(([k, v]) => `${v} (${k})`).join(', ');

/** @param {unknown} kota @returns {string|null} kode kota PetaBencana */
function resolveKotaBanjir(kota) {
  const n = norm(kota);
  if (!n) return null;
  if (KOTA_PETABENCANA[n]) return n;
  const masuk = Object.entries(KOTA_PETABENCANA).find(([, nama]) => norm(nama) === n);
  return masuk ? masuk[0] : null;
}

/**
 * Laporan banjir per area dari PetaBencana (kota didukung API: jbd, bdg, sby,
 * srk, mks, tgr). Kota di luar daftar → error beserta daftar kota didukung.
 *
 * @param {unknown} [kota] nama atau kode kota ("jakarta", "jbd")
 * @param {FetchOpts} [opts]
 * @returns {Promise<{ kota: string, kode: string, jumlahArea: number, terdampak: number, area: Array<{ area: string, kecamatan: string, state: number, statusTeks: string, diperbarui: string }>, teks: string }>}
 */
export async function banjirKota(kota, opts = {}) {
  const kode = resolveKotaBanjir(kota);
  if (!kode) {
    throw new Error(`Kota "${String(kota ?? '').trim()}" tidak didukung. Kota yang didukung: ${daftarKotaBanjir()}.`);
  }
  const data = await fetchJson(`${URL_PETABENCANA}?city=${kode}`, opts, 'PetaBencana');
  const fitur = Array.isArray(data?.result?.features) ? data.result.features : (Array.isArray(data?.features) ? data.features : []);
  const namaKota = KOTA_PETABENCANA[kode];
  const area = fitur.map((f) => {
    const p = f?.properties ?? {};
    const state = Number(p.state ?? 1);
    return {
      area: String(p.area_name ?? p.areaName ?? '?'),
      kecamatan: String(p.parent_name ?? p.parentName ?? ''),
      state,
      statusTeks: STATUS_BANJIR[state] ?? 'Tidak diketahui',
      diperbarui: String(p.last_updated ?? p.lastUpdated ?? ''),
    };
  });
  const terdampak = area.filter((a) => a.state >= 2).length;
  const teks = area.length === 0
    ? [
        `🌊 *Banjir ${namaKota} (PetaBencana)*`,
        '',
        '◉ Tidak ada laporan banjir per area saat ini.',
        '',
        '_Laporan warga real-time via PetaBencana; cek petabencana.id untuk peta interaktif._',
      ].join('\n')
    : [
        `🌊 *Banjir ${namaKota} (PetaBencana)* — ${terdampak} area dilaporkan terdampak`,
        '',
        ...area.map((a) => `◉ ${a.area}${a.kecamatan ? ` (${a.kecamatan})` : ''} — ${a.statusTeks}`),
        '',
        '_Laporan warga real-time via PetaBencana; cek petabencana.id untuk peta interaktif._',
      ].join('\n');
  return { kota: namaKota, kode, jumlahArea: area.length, terdampak, area, teks };
}

// --- #133 titik panas karhutla (endpoint kustom CSV / bank contoh) ---

/**
 * Parser murni CSV hotspot (kolom lat,lon,confidence,datetime). Baris pertama
 * yang tidak berawal angka dianggap header; baris lat/lon rusak dilewati.
 *
 * @param {unknown} csvString
 * @returns {Array<{ lat: number, lon: number, confidence: number, datetime: string }>}
 */
export function parseHotspot(csvString) {
  const baris = String(csvString ?? '').split(/\r?\n/).map((b) => b.trim()).filter(Boolean);
  /** @type {Array<{ lat: number, lon: number, confidence: number, datetime: string }>} */
  const hasil = [];
  for (const [i, b] of baris.entries()) {
    const kolom = b.split(',').map((k) => k.trim());
    if (i === 0 && !/^-?\d/.test(kolom[0] ?? '')) continue;
    const lat = Number(kolom[0]);
    const lon = Number(kolom[1]);
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) continue;
    hasil.push({ lat, lon, confidence: Number(kolom[2]) || 0, datetime: kolom[3] ?? '' });
  }
  return hasil;
}

/** @type {Array<{ provinsi: string, jumlah: number }>} */
const BANK_HOTSPOT_CONTOH = [
  { provinsi: 'Riau', jumlah: 128 },
  { provinsi: 'Kalimantan Tengah', jumlah: 96 },
  { provinsi: 'Sumatera Selatan', jumlah: 74 },
  { provinsi: 'Jambi', jumlah: 51 },
  { provinsi: 'Papua', jumlah: 43 },
  { provinsi: 'Kalimantan Barat', jumlah: 37 },
];

/**
 * Titik panas karhutla. BMKG/LAPAN belum punya endpoint JSON publik yang
 * stabil: dengan opts.endpoint bot fetch CSV (lat,lon,confidence,datetime) dan
 * merangkumnya; tanpa endpoint → bank contoh statistik nasional dengan label
 * jujur "contoh statis, bukan real-time" + rujukan LAPAN/BMKG.
 *
 * @param {FetchOpts} [opts]
 * @returns {Promise<Record<string, any>>}
 */
export async function hotspot(opts = {}) {
  if (opts.endpoint) {
    const csv = await fetchTeks(opts.endpoint, opts, 'hotspot karhutla');
    const titik = parseHotspot(csv);
    const kepercayaanTinggi = titik.filter((t) => t.confidence >= 80).length;
    const daftar = titik.slice(0, 10);
    const teks = [
      `🔥 *Hotspot Karhutla* (${titik.length} titik)`,
      '',
      `◉ Kepercayaan tinggi (≥80) : ${kepercayaanTinggi} titik`,
      ...(daftar.length > 0 ? ['◉ Titik (maks 10):', ...daftar.map((t) => `◉ ${t.lat}, ${t.lon} — conf ${t.confidence}${t.datetime ? ` — ${t.datetime}` : ''}`)] : ['◉ Tidak ada titik terbaca dari endpoint.']),
      '',
      '_Sumber: endpoint kustom. Data real-time resmi via LAPAN (sipongi.brin.go.id) / BMKG._',
    ].join('\n');
    return { sumber: opts.endpoint, jumlah: titik.length, kepercayaanTinggi, titik: daftar, teks };
  }
  const teks = [
    '🔥 *Hotspot Karhutla — statistik contoh*',
    '',
    '◉ DATA INI CONTOH STATIS, bukan pantauan real-time.',
    '◉ Contoh provinsi dengan hotspot terbanyak (ilustrasi musim kemarau):',
    ...BANK_HOTSPOT_CONTOH.map((p) => `◉ ${p.provinsi} — ${p.jumlah} titik (contoh)`),
    '',
    '_Data real-time hotspot via LAPAN (sipongi.brin.go.id) / BMKG; setel opts.endpoint (CSV) untuk data langsung._',
  ].join('\n');
  return { sumber: 'bank contoh statis', catatan: 'Contoh statis, bukan data real-time.', provinsi: BANK_HOTSPOT_CONTOH, teks };
}

// --- #134 jadwal pemadaman PLN (tanpa API publik → panduan statis) ---

const CARA_CEK_PEMADAMAN = [
  'Aplikasi PLN Mobile — menu Info Pemadaman (peta & jadwal per ID pelanggan).',
  'Situs pln.co.id — menu Informasi Pemadaman.',
  'Telepon 123 — call center PLN 24 jam.',
  'Papan pengumuman di gardu/pos PLN terdekat.',
];

/** @type {Record<string, any>} */
const BANK_PEMADAMAN_CONTOH = {
  jakarta: { wilayah: 'Jakarta', pola: 'Pemeliharaan rutin umumnya 09.00-15.00 WIB per feeder; pemberitahuan H-3 via PLN Mobile.' },
  bandung: { wilayah: 'Bandung', pola: 'Rotasi pemeliharaan kerap 08.00-14.00 WIB per penyulang; jadwal resmi di pln.co.id.' },
  surabaya: { wilayah: 'Surabaya', pola: 'Pemeliharaan biasanya 09.00-16.00 WIB per feeder; jadwal resmi di PLN Mobile.' },
  semarang: { wilayah: 'Semarang', pola: 'Rotasi pemeliharaan umumnya 08.00-15.00 WIB; tanggal tiap area beda sesuai penyulang.' },
  medan: { wilayah: 'Medan', pola: 'Pemeliharaan rutin umumnya 09.00-15.00 WIB; pemberitahuan via PLN Mobile & 123.' },
};

/**
 * Info pemadaman PLN. PLN tidak punya API publik: tanpa opts.endpoint bot
 * memberi panduan cara cek resmi + contoh pola rotasi umum (dilabeli jujur
 * sebagai ilustrasi); dengan opts.endpoint → JSON kustom { jadwal: [...] }.
 *
 * @param {unknown} [area] nama area/wilayah untuk penyaringan
 * @param {FetchOpts} [opts]
 * @returns {Promise<Record<string, any>>}
 */
export async function pemadamanCari(area, opts = {}) {
  const areaNorm = area ? norm(area) : '';
  if (opts.endpoint) {
    const data = await fetchJson(opts.endpoint, opts, 'jadwal pemadaman PLN');
    const daftar = Array.isArray(data) ? data : (Array.isArray(data?.jadwal) ? data.jadwal : []);
    const semua = daftar.map((j) => ({
      wilayah: String(j?.wilayah ?? j?.area ?? '?'),
      tanggal: String(j?.tanggal ?? ''),
      jam: String(j?.jam ?? j?.waktu ?? ''),
      keterangan: String(j?.keterangan ?? ''),
    }));
    const jadwal = areaNorm
      ? semua.filter((j) => norm(j.wilayah).includes(areaNorm) || areaNorm.includes(norm(j.wilayah)))
      : semua;
    const teks = [
      `🔌 *Jadwal Pemadaman PLN*${area ? ` — ${String(area).trim()}` : ''}`,
      '',
      ...(jadwal.length > 0
        ? jadwal.map((j) => `◉ ${j.wilayah} — ${[j.tanggal, j.jam].filter(Boolean).join(' ')}${j.keterangan ? ` (${j.keterangan})` : ''}`)
        : [`◉ Tidak ada jadwal cocok untuk area "${String(area ?? '').trim()}".`]),
      '',
      `_Sumber: endpoint kustom (${opts.endpoint}) — konfirmasi jadwal resmi ke PLN Mobile / pln.co.id / 123._`,
    ].join('\n');
    return { sumber: `endpoint kustom (${opts.endpoint})`, area: area ? String(area).trim() : null, jadwal, cara: CARA_CEK_PEMADAMAN, teks };
  }
  const kena = areaNorm
    ? BANK_PEMADAMAN_CONTOH[areaNorm] ?? Object.values(BANK_PEMADAMAN_CONTOH).find((c) => areaNorm.includes(norm(c.wilayah))) ?? null
    : null;
  const contoh = kena ? [kena] : Object.values(BANK_PEMADAMAN_CONTOH);
  const teks = [
    `🔌 *Info Pemadaman PLN*${kena ? ` — ${kena.wilayah}` : area ? ` — ${String(area).trim()}` : ''}`,
    '',
    '◉ Sumber: panduan statis bot, BUKAN jadwal pemadaman resmi real-time.',
    '◉ Cara cek jadwal resmi:',
    ...CARA_CEK_PEMADAMAN.map((c, i) => `◉ ${i + 1}. ${c}`),
    '',
    ...(area && !kena ? [`◉ Area "${String(area).trim()}" belum ada di contoh bank bot.`] : []),
    '◉ Contoh pola rotasi umum (ilustrasi, bukan jadwal berlaku):',
    ...contoh.map((c) => `◉ ${c.wilayah} — ${c.pola}`),
    '',
    '_Konfirmasi selalu ke PLN Mobile, pln.co.id, atau telepon 123._',
  ].join('\n');
  return { sumber: 'panduan statis bot', area: area ? String(area).trim() : null, jadwal: contoh, cara: CARA_CEK_PEMADAMAN, teks };
}

// --- #8 cuaca detail + prakiraan 7 hari (Open-Meteo, dua fetch) ---

/** @param {unknown} lokasi @param {string} namaLayanan @param {FetchOpts} [opts] @returns {Promise<{ nama: string, lat: number, lon: number, wilayah: string }>} */
async function geocodeLokasi(lokasi, namaLayanan, opts = {}) {
  const data = await fetchJson(
    `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(String(lokasi ?? ''))}&count=1&language=id`,
    opts,
    namaLayanan,
  );
  const r = Array.isArray(data?.results) ? data.results[0] : null;
  if (!r) throw new Error(`Lokasi "${String(lokasi ?? '').trim()}" tidak ditemukan. Coba nama kota yang lebih umum, mis. "Yogyakarta".`);
  return {
    nama: String(r.name ?? lokasi),
    lat: Number(r.latitude),
    lon: Number(r.longitude),
    wilayah: [r.admin1, r.country].filter(Boolean).map(String).join(', '),
  };
}

/**
 * Cuaca detail + prakiraan 7 hari: geocoding lalu forecast Open-Meteo (dua
 * kali fetch), zona waktu WIB, kode cuaca WMO diterjemahkan ke teks Indonesia.
 *
 * @param {unknown} lokasi nama kota/daerah
 * @param {FetchOpts} [opts]
 * @returns {Promise<{ lokasi: string, wilayah: string, lat: number, lon: number, prakiraan: Array<{ tanggal: string, namaHari: string, kode: number, cuaca: string, tMaks: number, tMin: number, hujanMm: number }>, teks: string }>}
 */
export async function cuacaDetail(lokasi, opts = {}) {
  const nama = String(lokasi ?? '').trim();
  if (!nama) throw new Error('Nama lokasi wajib diisi, mis. "Yogyakarta".');
  const g = await geocodeLokasi(nama, 'cuaca Open-Meteo', opts);
  const data = await fetchJson(
    `https://api.open-meteo.com/v1/forecast?latitude=${g.lat}&longitude=${g.lon}` +
    `&daily=temperature_2m_max,temperature_2m_min,precipitation_sum,weathercode&timezone=Asia%2FJakarta`,
    opts,
    'cuaca Open-Meteo',
  );
  const d = data?.daily ?? {};
  const hari = Array.isArray(d.time) ? d.time : [];
  if (hari.length === 0) throw errLayanan('cuaca Open-Meteo');
  const prakiraan = hari.slice(0, 7).map((t, i) => {
    const kode = Number(d.weathercode?.[i] ?? -1);
    return {
      tanggal: String(t),
      namaHari: namaHariDariTanggal(String(t)),
      kode,
      cuaca: teksKodeCuaca(kode),
      tMaks: Number(d.temperature_2m_max?.[i] ?? NaN),
      tMin: Number(d.temperature_2m_min?.[i] ?? NaN),
      hujanMm: Number(d.precipitation_sum?.[i] ?? 0),
    };
  });
  const teks = [
    `🌦️ *Cuaca ${g.nama}*${g.wilayah ? ` (${g.wilayah})` : ''}`,
    `◉ Koordinat : ${g.lat}, ${g.lon}`,
    '',
    'Prakiraan 7 hari:',
    ...prakiraan.map((p) => `◉ ${p.namaHari}, ${p.tanggal} — ${p.cuaca}, ${Math.round(p.tMin)}-${Math.round(p.tMaks)}°C, hujan ${angka(p.hujanMm)} mm`),
    '',
    '_Perkiraan model global Open-Meteo (zona WIB); cuaca lokal bisa berbeda._',
  ].join('\n');
  return { lokasi: g.nama, wilayah: g.wilayah, lat: g.lat, lon: g.lon, prakiraan, teks };
}

// --- #32 kualitas udara & indeks UV (Open-Meteo, dua fetch) ---

/** Kategori PM2.5 ringkas (µg/m³): Baik <50, Sedang 50-100, Tidak sehat >100. @param {unknown} pm25 @returns {string} */
export function kategoriPm25(pm25) {
  const v = Number(pm25);
  if (!Number.isFinite(v)) return 'Tidak diketahui';
  return v < 50 ? 'Baik' : v <= 100 ? 'Sedang' : 'Tidak sehat';
}

/** Kategori indeks UV (WHO): Rendah <3, Sedang 3-5, Tinggi 6-7, Sangat tinggi 8-10, Ekstrem ≥11. @param {unknown} uv @returns {string} */
export function kategoriUv(uv) {
  const v = Number(uv);
  if (!Number.isFinite(v)) return 'Tidak diketahui';
  return v < 3 ? 'Rendah' : v < 6 ? 'Sedang' : v < 8 ? 'Tinggi' : v < 11 ? 'Sangat tinggi' : 'Ekstrem';
}

/** @type {Record<string, any>} */
const SARAN_UDARA = {
  Baik: 'Udara aman untuk aktivitas di luar ruang.',
  Sedang: 'Kelompok sensitif (asma, lansia, balita) sebaiknya mengurangi aktivitas berat di luar ruang.',
  'Tidak sehat': 'Pakai masker N95 saat di luar, tutup jendela, dan kurangi olahraga luar ruang.',
};

/**
 * Kualitas udara & indeks UV: geocoding lalu air-quality Open-Meteo (dua kali
 * fetch). Nilai diambil pada jam WIB berjalan (opts.now untuk test); kategori
 * dari PM2.5 (Baik <50, Sedang 50-100, Tidak sehat >100 µg/m³) + kategori UV.
 *
 * @param {unknown} lokasi nama kota/daerah
 * @param {FetchOpts} [opts]
 * @returns {Promise<{ lokasi: string, wilayah: string, lat: number, lon: number, pm25: number, pm10: number, uvIndex: number, kategoriPm25: string, kategoriUv: string, saran: string, teks: string }>}
 */
export async function udaraCek(lokasi, opts = {}) {
  const nama = String(lokasi ?? '').trim();
  if (!nama) throw new Error('Nama lokasi wajib diisi, mis. "Bandung".');
  const g = await geocodeLokasi(nama, 'kualitas udara Open-Meteo', opts);
  const data = await fetchJson(
    `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${g.lat}&longitude=${g.lon}` +
    `&hourly=pm10,pm2_5,uv_index&timezone=Asia%2FJakarta`,
    opts,
    'kualitas udara Open-Meteo',
  );
  const h = data?.hourly ?? {};
  const waktu = Array.isArray(h.time) ? h.time.map(String) : [];
  if (waktu.length === 0) throw errLayanan('kualitas udara Open-Meteo');
  const jamCari = jamWibString(opts.now ?? Date.now());
  let idx = waktu.findIndex((t) => t.startsWith(jamCari));
  if (idx < 0) idx = 0;
  const pm25 = Number(h.pm2_5?.[idx] ?? NaN);
  const pm10 = Number(h.pm10?.[idx] ?? NaN);
  const uv = Number(h.uv_index?.[idx] ?? NaN);
  const kat = kategoriPm25(pm25);
  const katUv = kategoriUv(uv);
  const saran = [
    SARAN_UDARA[kat] ?? '',
    uv >= 6 ? 'UV tinggi: pakai pelindung matahari dan cari bayangan terutama pukul 10.00-16.00.' : '',
  ].filter(Boolean).join(' ');
  const teks = [
    `🌫️ *Kualitas Udara ${g.nama}*${g.wilayah ? ` (${g.wilayah})` : ''}`,
    '',
    `◉ PM2.5 : ${angka(pm25)} µg/m³ — kategori *${kat}*`,
    `◉ PM10 : ${angka(pm10)} µg/m³`,
    `◉ Indeks UV : ${angka(uv)} — kategori *${katUv}*`,
    `◉ Saran : ${saran}`,
    '',
    '_Perkiraan model global Open-Meteo, bukan sensor AQI resmi; kategori PM2.5 ringkas: Baik <50, Sedang 50-100, Tidak sehat >100 µg/m³._',
  ].join('\n');
  return { lokasi: g.nama, wilayah: g.wilayah, lat: g.lat, lon: g.lon, pm25, pm10, uvIndex: uv, kategoriPm25: kat, kategoriUv: katUv, saran, teks };
}
