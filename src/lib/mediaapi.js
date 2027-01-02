// Fitur API islam & musik via layanan publik tanpa kunci: jadwal sholat +
// arah kiblat (api.myquran.com — sumber Kemenag), Al-Qur'an teks/tafsir/
// murottal (equran.id), imsakiyah & Ramadan, hadits acak (api.hadith.gading.dev),
// kamus Inggris-Indonesia (dictionaryapi.dev), lirik lagu (lrclib), radio
// online & rekomendasi genre (radio-browser), info artis (MusicBrainz), dan
// resep masakan + estimasi kalori (TheMealDB + bank gizi lokal).
// Semua fungsi menerima opsi { fetchImpl } (default globalThis.fetch) supaya
// test berjalan tanpa jaringan. Fetch gagal, status selain 200, atau JSON
// rusak dilempar sebagai "Layanan <nama> sedang tidak bisa dihubungi, coba
// lagi nanti." — batas waktu tiap permintaan 10 detik.
// Dipakai command .sholat, .kiblat, .quran, .imsakiyah, .hadits, .kamus,
// .lirik, .radio, .radiogenre, .artis, dan .resep.

const MYQURAN = 'https://api.myquran.com/v2';
const EQURAN = 'https://equran.id/api/v2';
const HADITS_API = 'https://api.hadith.gading.dev';
const KAMUS_API = 'https://api.dictionaryapi.dev/api/v2/entries/en';
const LRCLIB = 'https://lrclib.net/api';
const RADIO_API = 'https://de1.api.radio-browser.info/json';
const MB_API = 'https://musicbrainz.org/ws/2';
const MEALDB_API = 'https://www.themealdb.com/api/json/v1/1';

const NAMA_SHOLAT = 'Jadwal Sholat';
const NAMA_QURAN = "Al-Qur'an";
const NAMA_HADITS = 'Hadits';
const NAMA_KAMUS = 'Kamus';
const NAMA_LIRIK = 'Lirik';
const NAMA_RADIO = 'Radio';
const NAMA_MB = 'MusicBrainz';
const NAMA_RESEP = 'Resep';

const WIB_MS = 7 * 3_600_000;

// Kaaba 21.4225° N, 39.8262° E — target rumus bearing lingkaran besar.
const KAABA_LAT = 21.4225;
const KAABA_LON = 39.8262;

const CATATAN_KIBLAT = 'Diukur dari utara sejati searah jarum jam; kompas membaca utara magnetik, ada selisih deklinasi beberapa derajat.';

/** @type {string[]} */
const MATA_ANGIN = ['Utara', 'Timur Laut', 'Timur', 'Tenggara', 'Selatan', 'Barat Daya', 'Barat', 'Barat Laut'];

// --- helper umum ---

/** @param {string} nama @returns {Error} */
function layananError(nama) {
  return new Error(`Layanan ${nama} sedang tidak bisa dihubungi, coba lagi nanti.`);
}

/** @typedef {{ fetchImpl?: typeof fetch }} OpsiFetch */

/** @param {OpsiFetch} [opts] @returns {typeof fetch} */
function pilihFetch(opts = {}) {
  const f = opts?.fetchImpl ?? globalThis.fetch;
  if (typeof f !== 'function') throw new Error('fetch tidak tersedia di lingkungan ini.');
  return /** @type {typeof fetch} */ (f);
}

/** Fetch + parsing JSON dengan signal timeout 10 detik; semua kegagalan jadi pesan seragam. @param {typeof fetch} doFetch @param {string} url @param {string} nama @param {Record<string, string>} [headers] @returns {Promise<any>} @throws {Error} */
async function ambilJson(doFetch, url, nama, headers = {}) {
  let res;
  try {
    res = await doFetch(url, { signal: AbortSignal.timeout(10_000), headers: { accept: 'application/json', ...headers } });
  } catch {
    throw layananError(nama);
  }
  if (!res || res.status !== 200) throw layananError(nama);
  try {
    return await res.json();
  } catch {
    throw layananError(nama);
  }
}

/** @param {unknown} teks @returns {string} */
function norm(teks) {
  return String(teks ?? '').toLowerCase().replace(/[^a-z0-9]+/g, '').trim();
}

/** @param {unknown} nilai @param {string} nama @param {number} [maks] @returns {string} @throws {Error} */
function wajibTeks(nilai, nama, maks = 120) {
  const s = String(nilai ?? '').trim();
  if (!s) throw new Error(`${nama} wajib diisi.`);
  if (s.length > maks) throw new Error(`${nama} maksimal ${maks} karakter.`);
  return s;
}

/** @param {unknown} teks @param {number} maks @returns {string} */
function potong(teks, maks) {
  const s = String(teks ?? '').trim();
  return s.length <= maks ? s : `${s.slice(0, maks - 1).trimEnd()}…`;
}

/** @param {unknown} nilai @returns {string} */
function angka(nilai) {
  return Number(nilai).toLocaleString('id-ID', { maximumFractionDigits: 2 });
}

/** "HH:mm" dari API ditampilkan "HH.mm". @param {unknown} jam @returns {string} */
function jamTitik(jam) {
  return String(jam ?? '-').replace(':', '.');
}

/** Tanggal YYYY-MM-DD hari ini menurut WIB (bukan UTC). @returns {string} */
function hariIniWib() {
  return new Date(Date.now() + WIB_MS).toISOString().slice(0, 10);
}

/** @param {number} derajat @returns {string} */
function namaMataAngin(derajat) {
  const d = ((Number(derajat) % 360) + 360) % 360;
  return MATA_ANGIN[Math.round(d / 45) % 8];
}

/** @param {unknown} detik @returns {string|null} "m:ss" atau null bila bukan angka */
function formatDurasi(detik) {
  const d = Number(detik);
  if (!Number.isFinite(d) || d <= 0) return null;
  return `${Math.floor(d / 60)}:${String(Math.round(d % 60)).padStart(2, '0')}`;
}

/** @type {Intl.DisplayNames | null} */
let penampilWilayah = null;

/** Kode negara ISO → nama Indonesia (fallback: nama mentah dari API). @param {unknown} kode @param {unknown} fallback @returns {string} */
function namaNegaraId(kode, fallback) {
  const k = String(kode ?? '').trim();
  if (/^[A-Za-z]{2}$/.test(k)) {
    try {
      penampilWilayah ??= new Intl.DisplayNames(['id'], { type: 'region' });
      const nama = penampilWilayah.of(k.toUpperCase());
      if (nama && nama !== k.toUpperCase()) return nama;
    } catch {
      // ICU tidak tersedia → pakai nama mentah dari API.
    }
  }
  return String(fallback ?? '').trim() || k.toUpperCase() || 'Tidak diketahui';
}

// --- #2 jadwal sholat + arah kiblat (api.myquran.com) ---

/** Cari kota di daftar myquran; angka dipakai langsung sebagai id lokasi Kemenag. @param {unknown} kota @param {typeof fetch} doFetch @returns {Promise<{ id: string, lokasi: string, daerah: string }>} @throws {Error} */
async function pilihKota(kota, doFetch) {
  const k = wajibTeks(kota, 'Nama kota', 60);
  if (/^\d{1,4}$/.test(k)) return { id: k, lokasi: k, daerah: '' };
  const daftar = await ambilJson(doFetch, `${MYQURAN}/sholat/kota/semua`, NAMA_SHOLAT);
  const q = norm(k);
  const items = Array.isArray(daftar?.data) ? daftar.data : [];
  const skor = (/** @type {Record<string, any>} */ item) => {
    const lok = norm(item?.lokasi);
    const dae = norm(item?.daerah);
    if (lok && lok === q) return 0;
    if (lok && (lok.includes(q) || q.includes(lok))) return 1;
    if (dae && (dae === q || dae.includes(q))) return 2;
    return 9;
  };
  const ketemu = items
    .map((/** @type {Record<string, any>} */ item, /** @type {number} */ i) => ({ item, i, s: skor(item) }))
    .filter((/** @type {{ s: number }} */ x) => x.s < 9)
    .sort((/** @type {{ s: number, i: number }} */ a, /** @type {{ s: number, i: number }} */ b) => a.s - b.s || a.i - b.i)[0];
  if (!ketemu) throw new Error(`Kota "${k}" tidak ditemukan. Gunakan nama kota/kabupaten, mis. "kudus" atau "jakarta selatan", atau kode lokasi Kemenag seperti 1301.`);
  return { id: String(ketemu.item.id), lokasi: String(ketemu.item.lokasi ?? k), daerah: String(ketemu.item.daerah ?? '') };
}

/** @typedef {{ id: string, kota: string, daerah: string, tanggal: string, tanggalTeks: string, jadwal: Record<string, any>, arahRespons: any }} HasilJadwal */

/** Ambil jadwal satu kota/hari dari myquran (dipakai sholatJadwal & imsakiyah). @param {unknown} kota @param {unknown} tanggal @param {typeof fetch} doFetch @returns {Promise<HasilJadwal>} @throws {Error} */
async function ambilJadwal(kota, tanggal, doFetch) {
  const tg = tanggal == null || String(tanggal).trim() === '' ? hariIniWib() : String(tanggal).trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(tg)) throw new Error('Tanggal harus format YYYY-MM-DD, contoh 2027-01-02.');
  const info = await pilihKota(kota, doFetch);
  const body = await ambilJson(doFetch, `${MYQURAN}/sholat/jadwal/${info.id}/${tg}`, NAMA_SHOLAT);
  const jadwal = body?.data?.jadwal;
  if (!jadwal || typeof jadwal !== 'object' || Array.isArray(jadwal)) {
    throw new Error(`Jadwal ${info.lokasi} tanggal ${tg} tidak tersedia (data Kemenag mungkin belum mencakup tanggal itu).`);
  }
  return {
    id: String(body?.data?.id ?? info.id),
    kota: String(body?.data?.lokasi ?? info.lokasi),
    daerah: String(body?.data?.daerah ?? info.daerah),
    tanggal: tg,
    tanggalTeks: String(jadwal.tanggal ?? tg),
    jadwal,
    arahRespons: body?.data?.arah ?? null,
  };
}

/**
 * Arah kiblat dari koordinat: bearing lingkaran besar menuju Kaaba (21.4225, 39.8262).
 * @param {unknown} lat derajat lintang, -90 sampai 90.
 * @param {unknown} lon derajat bujur, -180 sampai 180.
 * @returns {{ derajat: number, mataAngin: string, catatan: string }}
 * @throws {Error} bila koordinat bukan angka dalam rentang valid.
 */
export function arahKiblat(lat, lon) {
  const lt = Number(lat);
  const ln = Number(lon);
  if (!Number.isFinite(lt) || lt < -90 || lt > 90) throw new Error('Latitude harus angka -90 sampai 90.');
  if (!Number.isFinite(ln) || ln < -180 || ln > 180) throw new Error('Longitude harus angka -180 sampai 180.');
  const rad = Math.PI / 180;
  const dLon = (KAABA_LON - ln) * rad;
  const y = Math.sin(dLon);
  const x = Math.cos(lt * rad) * Math.tan(KAABA_LAT * rad) - Math.sin(lt * rad) * Math.cos(dLon);
  const derajat = Math.round((((Math.atan2(y, x) / rad) + 360) % 360) * 10) / 10;
  return { derajat, mataAngin: namaMataAngin(derajat), catatan: CATATAN_KIBLAT };
}

/** Prioritas arah kiblat: koordinat opts.lat/lon → field `arah` respons → null. @param {{ lat?: unknown, lon?: unknown }} opts @param {any} arahRespon @returns {{ derajat: number, mataAngin: string, catatan: string } | null} */
function kiblatDari(opts, arahRespon) {
  const lt = Number(opts?.lat);
  const ln = Number(opts?.lon);
  if (Number.isFinite(lt) && Number.isFinite(ln)) return arahKiblat(lt, ln);
  const arah = /** @type {Record<string, any>} */ (arahRespon);
  const der = typeof arahRespon === 'number' ? arahRespon : Number(arah?.derajat ?? arah?.derajatKiblat ?? NaN);
  if (!Number.isFinite(der)) return null;
  return { derajat: Math.round(der * 10) / 10, mataAngin: namaMataAngin(der), catatan: CATATAN_KIBLAT };
}

/**
 * Jadwal sholat satu kota/hari dari api.myquran.com (sumber Kemenag RI) + arah kiblat.
 * Kiblat dihitung dari koordinat bila opts.lat & opts.lon diisi; kalau tidak,
 * dipakai field `arah` dari respons bila ada.
 * @param {unknown} kota nama kota/kabupaten (mis. "kudus", "jakarta selatan") atau kode lokasi Kemenag (mis. 1301).
 * @param {unknown} [tanggal] opsional, format YYYY-MM-DD; kosong = hari ini WIB.
 * @param {{ fetchImpl?: typeof fetch, lat?: unknown, lon?: unknown }} [opts]
 * @returns {Promise<{ id: string, kota: string, daerah: string, tanggal: string, tanggalTeks: string, jadwal: { imsak: string, subuh: string, terbit: string, dzuhur: string, ashar: string, maghrib: string, isya: string }, kiblat: { derajat: number, mataAngin: string, catatan: string } | null, teks: string }>}
 * @throws {Error} kota tidak dikenal, tanggal salah format, jadwal tidak tersedia, atau layanan tidak bisa dihubungi.
 */
export async function sholatJadwal(kota, tanggal = null, opts = {}) {
  const doFetch = pilihFetch(opts);
  const hasil = await ambilJadwal(kota, tanggal, doFetch);
  const j = hasil.jadwal;
  const jadwal = {
    imsak: jamTitik(j.imsak), subuh: jamTitik(j.subuh), terbit: jamTitik(j.terbit),
    dzuhur: jamTitik(j.dzuhur), ashar: jamTitik(j.ashar), maghrib: jamTitik(j.maghrib), isya: jamTitik(j.isya),
  };
  const kiblat = kiblatDari(opts, hasil.arahRespons);
  const baris = [
    `🕌 *Jadwal Sholat — ${hasil.kota}${hasil.daerah ? `, ${hasil.daerah}` : ''}*`,
    `◉ Tanggal : ${hasil.tanggalTeks} (${hasil.tanggal})`,
    `◉ Imsak : ${jadwal.imsak}`,
    `◉ Subuh : ${jadwal.subuh}`,
    `◉ Terbit : ${jadwal.terbit}`,
    `◉ Dzuhur : ${jadwal.dzuhur}`,
    `◉ Ashar : ${jadwal.ashar}`,
    `◉ Maghrib : ${jadwal.maghrib}`,
    `◉ Isya : ${jadwal.isya}`,
  ];
  if (kiblat) baris.push(`◉ Arah kiblat : ${angka(kiblat.derajat)}° (${kiblat.mataAngin})`);
  if (kiblat) baris.push('', `_${kiblat.catatan}_`);
  baris.push('', '_Sumber jadwal: Kemenag RI (api.myquran.com); jam mengikuti waktu setempat._');
  return { id: hasil.id, kota: hasil.kota, daerah: hasil.daerah, tanggal: hasil.tanggal, tanggalTeks: hasil.tanggalTeks, jadwal, kiblat, teks: baris.join('\n') };
}

// --- #121 imsakiyah & Ramadan (api.myquran.com) ---

/**
 * Jadwal imsakiyah (imsak, subuh, dzuhur, ashar, maghrib, isya) satu kota/hari
 * dari API sholat yang sama (api.myquran.com), lengkap catatan Ramadan.
 * @param {unknown} kota nama kota/kabupaten atau kode lokasi Kemenag.
 * @param {unknown} [tanggal] opsional, format YYYY-MM-DD; kosong = hari ini WIB.
 * @param {OpsiFetch} [opts]
 * @returns {Promise<{ id: string, kota: string, daerah: string, tanggal: string, tanggalTeks: string, jadwal: { imsak: string, subuh: string, dzuhur: string, ashar: string, maghrib: string, isya: string }, teks: string }>}
 * @throws {Error} kota tidak dikenal, tanggal salah format, jadwal tidak tersedia, atau layanan tidak bisa dihubungi.
 */
export async function imsakiyah(kota, tanggal = null, opts = {}) {
  const doFetch = pilihFetch(opts);
  const hasil = await ambilJadwal(kota, tanggal, doFetch);
  const j = hasil.jadwal;
  const jadwal = {
    imsak: jamTitik(j.imsak), subuh: jamTitik(j.subuh), dzuhur: jamTitik(j.dzuhur),
    ashar: jamTitik(j.ashar), maghrib: jamTitik(j.maghrib), isya: jamTitik(j.isya),
  };
  const teks = [
    `🌙 *Imsakiyah — ${hasil.kota}${hasil.daerah ? `, ${hasil.daerah}` : ''}*`,
    `◉ Tanggal : ${hasil.tanggalTeks} (${hasil.tanggal})`,
    `◉ Imsak : ${jadwal.imsak}`,
    `◉ Subuh : ${jadwal.subuh}`,
    `◉ Dzuhur : ${jadwal.dzuhur}`,
    `◉ Ashar : ${jadwal.ashar}`,
    `◉ Maghrib : ${jadwal.maghrib}`,
    `◉ Isya : ${jadwal.isya}`,
    '',
    '_Saat Ramadan jadwal ini jadi patokan puasa: akhiri sahur sebelum imsak (jeda ±2 menit), buka puasa saat azan maghrib._',
  ].join('\n');
  return { id: hasil.id, kota: hasil.kota, daerah: hasil.daerah, tanggal: hasil.tanggal, tanggalTeks: hasil.tanggalTeks, jadwal, teks };
}

// --- #3 Al-Qur'an + tafsir + audio (equran.id) ---

/** Terjemahkan nama surat → nomor (1-114); angka dipakai langsung. @param {unknown} surat @param {typeof fetch} doFetch @returns {Promise<number>} @throws {Error} */
async function pilihSurat(surat, doFetch) {
  const s = wajibTeks(surat, 'Nama/nomor surat', 60);
  if (/^\d{1,3}$/.test(s)) {
    const n = Number(s);
    if (n < 1 || n > 114) throw new Error('Nomor surat harus 1-114.');
    return n;
  }
  const daftar = await ambilJson(doFetch, `${EQURAN}/surat`, NAMA_QURAN);
  const q = norm(s);
  const items = Array.isArray(daftar?.data) ? daftar.data : [];
  const ketemu = items.find((/** @type {Record<string, any>} */ x) => norm(x?.namaLatin) === q)
    ?? items.find((/** @type {Record<string, any>} */ x) => {
      const l = norm(x?.namaLatin);
      return l.includes(q) || q.includes(l);
    });
  if (!ketemu) throw new Error(`Surat "${s}" tidak dikenal. Gunakan nomor 1-114 atau nama Latin, mis. "Al-Fatihah".`);
  return Number(ketemu.nomor);
}

/**
 * Info surat Al-Qur'an dari equran.id: teks arab, latin, terjemahan, tafsir
 * singkat, dan audio murottal. Tanpa `ayat` → 3 ayat pertama; dengan `ayat`
 * → ayat tersebut + tafsir dari endpoint /tafsir/{nomor}/{ayat}.
 * @param {unknown} surat nomor 1-114 atau nama Latin (mis. "Al-Kautsar").
 * @param {unknown} [ayat] opsional, nomor ayat 1..jumlahAyat.
 * @param {OpsiFetch} [opts]
 * @returns {Promise<{ nomor: number, nama: string, namaLatin: string, arti: string, tempatTurun: string, jumlahAyat: number, mode: 'surat'|'ayat', ayat: Array<{ nomor: number, arab: string, latin: string, terjemahan: string }>, tafsir: string|null, audio: string|null, teks: string }>}
 * @throws {Error} surat/ayat tidak dikenal atau layanan tidak bisa dihubungi.
 */
export async function quranCari(surat, ayat = null, opts = {}) {
  const doFetch = pilihFetch(opts);
  const nomor = await pilihSurat(surat, doFetch);
  const body = await ambilJson(doFetch, `${EQURAN}/surat/${nomor}`, NAMA_QURAN);
  const info = body?.data;
  if (!info?.namaLatin || !info?.jumlahAyat) throw new Error(`Surat nomor ${nomor} tidak ditemukan di layanan.`);
  const semua = Array.isArray(info.ayat) ? info.ayat : [];
  const ayatMinta = ayat == null || String(ayat).trim() === '' ? null : Number(ayat);
  if (ayatMinta !== null && (!Number.isInteger(ayatMinta) || ayatMinta < 1 || ayatMinta > Number(info.jumlahAyat))) {
    throw new Error(`Ayat harus bilangan 1-${info.jumlahAyat} untuk surat ${info.namaLatin}.`);
  }
  const ayatPilih = ayatMinta === null ? semua.slice(0, 3) : semua.filter((/** @type {Record<string, any>} */ a) => Number(a?.nomorAyat) === ayatMinta);
  /** @type {string|null} */
  let tafsir = null;
  if (ayatMinta !== null) {
    const tb = await ambilJson(doFetch, `${EQURAN}/tafsir/${nomor}/${ayatMinta}`, NAMA_QURAN);
    const t0 = Array.isArray(tb?.data?.tafsir) ? tb.data.tafsir[0] : null;
    tafsir = t0 ? potong(t0?.teks, 500) : null;
  }
  const audioFull = /** @type {Record<string, any>} */ (info.audioFull ?? {});
  const audioAyat = /** @type {Record<string, any>} */ (ayatPilih[0]?.audio ?? {});
  const audio = String(ayatMinta !== null ? (Object.values(audioAyat)[0] ?? Object.values(audioFull)[0] ?? '') : (Object.values(audioFull)[0] ?? '')) || null;
  const daftarAyat = ayatPilih.map((/** @type {Record<string, any>} */ a) => ({
    nomor: Number(a?.nomorAyat ?? 0),
    arab: potong(a?.teksArab, 900),
    latin: String(a?.teksLatin ?? ''),
    terjemahan: potong(a?.teksIndonesia, 400),
  }));
  const labelAyat = ayatMinta === null ? '3 ayat pertama' : `Ayat ${ayatMinta}`;
  const baris = [
    `📖 *QS ${info.namaLatin} (${nomor}) — ${info.arti ?? '-'}*`,
    `◉ ${info.jumlahAyat} ayat · Turun di ${info.tempatTurun ?? '-'} · ${labelAyat}`,
    '',
    ...daftarAyat.flatMap((a) => [
      `◉ Ayat ${a.nomor}`,
      a.arab,
      `◉ ${a.latin}`,
      `◉ "${a.terjemahan}"`,
      '',
    ]),
  ];
  if (tafsir) baris.push(`◉ Tafsir (ringkas) : ${tafsir}`);
  if (audio) baris.push(`◉ Murottal : ${audio}`);
  baris.push('', ayatMinta === null
    ? '_Menampilkan 3 ayat pertama; sebutkan nomor ayat untuk terjemahan + tafsir satu ayat. Sumber: equran.id._'
    : '_Tafsir ringkas dari equran.id; untuk kajian mendalam rujuk tafsir resmi._');
  return {
    nomor,
    nama: String(info.nama ?? ''),
    namaLatin: String(info.namaLatin),
    arti: String(info.arti ?? ''),
    tempatTurun: String(info.tempatTurun ?? ''),
    jumlahAyat: Number(info.jumlahAyat),
    mode: ayatMinta === null ? 'surat' : 'ayat',
    ayat: daftarAyat,
    tafsir,
    audio,
    teks: baris.join('\n'),
  };
}

// --- #125 hadits pilihan (api.hadith.gading.dev) ---

/** @typedef {{ nama: string, alias: string[], maks: number }} EntriKitab */

/** Bank 6 kitab + rentang nomor kasar untuk pemilihan acak. @type {Record<string, EntriKitab>} */
const BANK_HADITS = {
  bukhari: { nama: 'Shahih Bukhari', alias: ['bukhari', 'shahihbukhari', 'sb'], maks: 7563 },
  muslim: { nama: 'Shahih Muslim', alias: ['muslim', 'shahihmuslim', 'sm'], maks: 4930 },
  abudawud: { nama: 'Sunan Abu Dawud', alias: ['abudawud', 'abudaud', 'sunanabudawud', 'sunanabudaud', 'ad'], maks: 4590 },
  tirmidzi: { nama: 'Sunan At-Tirmidzi', alias: ['tirmidzi', 'tirmizi', 'attirmidzi', 'sunantirmidzi'], maks: 3956 },
  nasai: { nama: 'Sunan An-Nasai', alias: ['nasai', 'annasai', 'sunannasai'], maks: 5758 },
  ibumajah: { nama: 'Sunan Ibnu Majah', alias: ['ibumajah', 'ibnumajah', 'sunanibumajah', 'im'], maks: 4341 },
};

/** @param {Record<string, any>} data @returns {{ arab: string, terjemahan: string, nomor: number } | null} isi hadits dari data.hadiths (gading) atau data.contents (struktur lama) */
function isiHadits(data) {
  const entri = Array.isArray(data?.hadiths) && data.hadiths.length
    ? data.hadiths[0]
    : Array.isArray(data?.contents)
      ? data.contents[0]
      : (data?.contents ?? null);
  const arab = String(entri?.arab ?? entri?.arabic ?? '').trim();
  const terjemahan = String(entri?.id ?? entri?.terjemah ?? entri?.text ?? '').trim();
  if (!arab && !terjemahan) return null;
  return { arab: potong(arab, 1200), terjemahan: potong(terjemahan, 1000), nomor: Number(entri?.number ?? 0) };
}

/**
 * Hadits acak dari api.hadith.gading.dev: pilih kitab (default acak dari 6
 * kitab), pilih nomor acak sesuai rentang kasar, lalu fetch range n-n.
 * Struktur respons didukung: data.hadiths[{number,arab,id}] (gading) dan
 * data.contents (struktur lama).
 * @param {unknown} [periode] opsional, kitab pilihan: bukhari, muslim, abudawud, tirmidzi, nasai, ibumajah (boleh nama lengkapnya); kosong = acak.
 * @param {OpsiFetch} [opts]
 * @returns {Promise<{ kitab: string, kitabNama: string, nomor: number, arab: string, terjemahan: string, teks: string }>}
 * @throws {Error} kitab tidak dikenal, hadits tidak ditemukan, atau layanan tidak bisa dihubungi.
 */
export async function haditsAcak(periode = null, opts = {}) {
  const doFetch = pilihFetch(opts);
  const p = norm(periode);
  /** @type {EntriKitab | null} */
  let kitab = null;
  if (p) {
    kitab = Object.values(BANK_HADITS).find((v) => v.alias.includes(p)) ?? null;
    if (!kitab) throw new Error(`Kitab "${String(periode)}" tidak dikenal. Pilihan: ${Object.keys(BANK_HADITS).join(', ')}.`);
  }
  let terakhir = '';
  for (let coba = 0; coba < 3; coba++) {
    const k = kitab ?? Object.values(BANK_HADITS)[Math.floor(Math.random() * Object.keys(BANK_HADITS).length)];
    const nomor = 1 + Math.floor(Math.random() * k.maks);
    const body = await ambilJson(doFetch, `${HADITS_API}/books/${Object.keys(BANK_HADITS).find((key) => BANK_HADITS[key] === k)}?range=${nomor}-${nomor}`, NAMA_HADITS);
    const isi = isiHadits(body?.data);
    if (isi) {
      const teks = [
        `📜 *Hadits Pilihan — ${k.nama}*`,
        `◉ Nomor : ${isi.nomor || nomor}`,
        '',
        isi.arab,
        '',
        `◉ Terjemah: "${isi.terjemahan}"`,
        '',
        '_Hadits acak (nomor & terjemahan dari api.hadith.gading.dev); untuk kajian sanad, rujuk kitab aslinya._',
      ].join('\n');
      return { kitab: Object.keys(BANK_HADITS).find((key) => BANK_HADITS[key] === k) ?? '', kitabNama: k.nama, nomor: isi.nomor || nomor, arab: isi.arab, terjemahan: isi.terjemahan, teks };
    }
    terakhir = `${k.nama} nomor ${nomor}`;
  }
  throw new Error(`Hadits acak tidak tersedia (percobaan terakhir: ${terakhir}). Coba lagi nanti.`);
}

// --- #97 kamus Inggris-Indonesia (api.dictionaryapi.dev) ---

/** @type {Record<string, string>} */
const JENIS_KATA = {
  noun: 'kata benda', verb: 'kata kerja', adjective: 'kata sifat', adverb: 'kata keterangan',
  pronoun: 'kata ganti', preposition: 'kata depan', conjunction: 'kata hubung',
  interjection: 'kata seru', exclamation: 'kata seru', determiner: 'kata penentu', numeral: 'kata bilangan',
};

/**
 * Kamus English→English (dictionaryapi.dev) dengan istilah Indonesia: arti,
 * bagian bicara, contoh, fonetik, dan URL audio pelafalan. Arah
 * Indonesia→Inggris belum didukung API ini (dicantumkan sebagai catatan).
 * @param {unknown} word kata bahasa Inggris (mis. "serendipity").
 * @param {OpsiFetch} [opts]
 * @returns {Promise<{ kata: string, fonetik: string|null, audio: string|null, arti: Array<{ jenis: string, definisi: string, contoh: string|null }>, teks: string }>}
 * @throws {Error} kata tidak valid, arti tidak ditemukan, atau layanan tidak bisa dihubungi.
 */
export async function kamusEn(word, opts = {}) {
  const doFetch = pilihFetch(opts);
  const kata = wajibTeks(word, 'Kata', 60);
  if (!/^[A-Za-z][A-Za-z' -]*$/.test(kata)) throw new Error('Kata harus huruf Latin (boleh tanda petik/tanda hubung), contoh "serendipity".');
  const body = await ambilJson(doFetch, `${KAMUS_API}/${encodeURIComponent(kata.toLowerCase())}`, NAMA_KAMUS);
  const entri = Array.isArray(body) ? body[0] : null;
  const meanings = Array.isArray(entri?.meanings) ? entri.meanings : [];
  if (!entri || meanings.length === 0) throw new Error(`Arti kata "${kata}" tidak ditemukan di kamus. Coba bentuk dasarnya, mis. "run" bukan "running".`);
  const fonetikMentah = String(entri?.phonetic ?? entri?.phonetics?.find((/** @type {Record<string, any>} */ p) => p?.text)?.text ?? '').replace(/\//g, '');
  const audioMentah = String(entri?.phonetics?.find((/** @type {Record<string, any>} */ p) => p?.audio)?.audio ?? '');
  const audio = audioMentah ? (audioMentah.startsWith('//') ? `https:${audioMentah}` : audioMentah) : null;
  const arti = meanings.slice(0, 3).map((/** @type {Record<string, any>} */ m) => {
    const d = m?.definitions?.[0] ?? {};
    return {
      jenis: JENIS_KATA[String(m?.partOfSpeech ?? '').toLowerCase()] ?? String(m?.partOfSpeech ?? 'lainnya'),
      definisi: potong(d?.definition, 300),
      contoh: d?.example ? potong(d.example, 200) : null,
    };
  });
  const baris = [
    `📚 *Kamus EN — "${String(entri?.word ?? kata)}"*${fonetikMentah ? ` /${fonetikMentah}/` : ''}`,
    ...arti.flatMap((a, i) => [
      `◉ ${i + 1}. ${a.jenis}`,
      `◉    ${a.definisi}`,
      ...(a.contoh ? [`◉    Contoh: "${a.contoh}"`] : []),
    ]),
    ...(audio ? [`◉ Audio : ${audio}`] : []),
    '',
    '_Kamus English→English (dictionaryapi.dev) dengan istilah Indonesia; arah Indonesia→Inggris belum didukung API ini._',
  ];
  return { kata: String(entri?.word ?? kata), fonetik: fonetikMentah || null, audio, arti, teks: baris.join('\n') };
}

// --- #14 lirik lagu (lrclib.net) ---

/**
 * Cari lirik lagu di lrclib.net. Dengan `artis` → /api/get (pasangan
 * artist_name+track_name); tanpa `artis` → /api/search dan ambil hasil
 * teratas. Lirik tampil maksimal 20 baris + saran sumber resmi.
 * @param {unknown} judul judul lagu (mis. "Bento").
 * @param {unknown} [artis] opsional, nama artis.
 * @param {OpsiFetch} [opts]
 * @returns {Promise<{ judul: string, artis: string, album: string|null, durasiDetik: number|null, totalBaris: number, baris: string[], teks: string }>}
 * @throws {Error} lirik tidak ditemukan/instrumental atau layanan tidak bisa dihubungi.
 */
export async function lirikCari(judul, artis = null, opts = {}) {
  const doFetch = pilihFetch(opts);
  const t = wajibTeks(judul, 'Judul lagu', 120);
  const a = String(artis ?? '').trim();
  let body;
  if (a) {
    body = await ambilJson(doFetch, `${LRCLIB}/get?artist_name=${encodeURIComponent(a)}&track_name=${encodeURIComponent(t)}`, NAMA_LIRIK);
  } else {
    const hasil = await ambilJson(doFetch, `${LRCLIB}/search?track_name=${encodeURIComponent(t)}`, NAMA_LIRIK);
    if (!Array.isArray(hasil) || hasil.length === 0) throw new Error(`Lirik "${t}" tidak ditemukan. Coba tambahkan nama artis.`);
    body = hasil[0];
  }
  const plain = typeof body?.plainLyrics === 'string' ? body.plainLyrics : '';
  if (body?.instrumental === true || !plain.trim()) {
    throw new Error(`Lirik "${String(body?.trackName ?? t)}" tidak tersedia (instrumental atau tanpa lirik teks).`);
  }
  const semuaBaris = plain.replace(/\r/g, '').split('\n');
  const baris = semuaBaris.slice(0, 20);
  const sisa = semuaBaris.length - baris.length;
  const durasiTeks = formatDurasi(body?.duration);
  const teks = [
    `🎵 *Lirik — "${String(body?.trackName ?? t)}" — ${String(body?.artistName ?? a)}*`,
    `◉ Album : ${String(body?.albumName ?? '') || '-'}${durasiTeks ? ` · ${durasiTeks}` : ''}`,
    '',
    ...baris,
    ...(sisa > 0 ? [`(+${sisa} baris lainnya — tampil maksimal 20 baris)`] : []),
    '',
    '_Lirik komunitas dari lrclib; untuk penggunaan lain dengarkan/beli di platform resmi (Spotify, YouTube Music, kaset/CD legal)._',
  ].join('\n');
  return {
    judul: String(body?.trackName ?? t),
    artis: String(body?.artistName ?? a),
    album: body?.albumName ? String(body.albumName) : null,
    durasiDetik: Number.isFinite(Number(body?.duration)) && Number(body?.duration) > 0 ? Number(body.duration) : null,
    totalBaris: semuaBaris.length,
    baris,
    teks,
  };
}

// --- #150 radio online & #151 rekomendasi genre (radio-browser) ---

/** Search stasiun radio-browser → bentuk ringkas; stasiun lastcheckok=0 dibuang. @param {string} query @param {OpsiFetch} opts @returns {Promise<Array<{ uuid: string, nama: string, url: string, negara: string, bitrate: number, codec: string, tags: string, votes: number }>>} @throws {Error} */
async function cariStasiun(query, opts) {
  const doFetch = pilihFetch(opts);
  const body = await ambilJson(doFetch, `${RADIO_API}/stations/search?${query}`, NAMA_RADIO);
  return (Array.isArray(body) ? body : [])
    .filter((/** @type {Record<string, any>} */ s) => Number(s?.lastcheckok ?? 1) !== 0)
    .slice(0, 10)
    .map((/** @type {Record<string, any>} */ s) => ({
      uuid: String(s?.stationuuid ?? ''),
      nama: String(s?.name ?? '').trim() || '(tanpa nama)',
      url: String(s?.url_resolved || s?.url || ''),
      negara: namaNegaraId(s?.countrycode, s?.country),
      bitrate: Number(s?.bitrate) || 0,
      codec: String(s?.codec ?? ''),
      tags: String(s?.tags ?? ''),
      votes: Number(s?.votes) || 0,
    }));
}

/** @param {Array<{ nama: string, negara: string, bitrate: number, codec: string, url: string }>} hasil @returns {string[]} */
function barisStasiun(hasil) {
  return hasil.flatMap((s, i) => [
    `◉ ${i + 1}. ${s.nama} — ${s.negara}${s.bitrate ? ` · ${s.bitrate} kbps` : ''}${s.codec ? ` (${s.codec})` : ''}`,
    `◉    ${s.url}`,
  ]);
}

/**
 * Cari radio online di radio-browser (tampilkan URL stream, bukan stream).
 * Tanpa `kata` → 10 stasiun terpopuler (order=clickcount).
 * @param {unknown} [kata] kata kunci nama stasiun; kosong = populer.
 * @param {OpsiFetch} [opts]
 * @returns {Promise<{ kataKunci: string|null, jumlah: number, hasil: Array<{ uuid: string, nama: string, url: string, negara: string, bitrate: number, codec: string, tags: string, votes: number }>, teks: string }>}
 * @throws {Error} tidak ada hasil atau layanan tidak bisa dihubungi.
 */
export async function radioCari(kata = null, opts = {}) {
  const k = String(kata ?? '').trim();
  const query = k
    ? `name=${encodeURIComponent(k)}&limit=10&hidebroken=true`
    : 'order=clickcount&reverse=true&limit=10&hidebroken=true';
  const hasil = await cariStasiun(query, opts);
  if (hasil.length === 0) {
    throw new Error(k ? `Tidak ada radio yang cocok dengan "${k}". Coba kata kunci lain.` : 'Daftar radio populer tidak tersedia saat ini.');
  }
  const teks = [
    `📻 *Radio Online${k ? ` — "${k}"` : ' Terpopuler'}* (${hasil.length} stasiun)`,
    ...barisStasiun(hasil),
    '',
    '_Bot hanya menampilkan URL stream (radio-browser.info); putar lewat browser atau aplikasi radio._',
  ].join('\n');
  return { kataKunci: k || null, jumlah: hasil.length, hasil, teks };
}

/**
 * Rekomendasi stasiun radio per genre/tag (endpoint sama dengan radioCari,
 * filter tagList) — urut votes.
 * @param {unknown} genre genre/tag stasiun, mis. "jazz", "dangdut", "news".
 * @param {OpsiFetch} [opts]
 * @returns {Promise<{ genre: string, jumlah: number, hasil: Array<{ uuid: string, nama: string, url: string, negara: string, bitrate: number, codec: string, tags: string, votes: number }>, teks: string }>}
 * @throws {Error} genre kosong, tidak ada hasil, atau layanan tidak bisa dihubungi.
 */
export async function radioGenre(genre, opts = {}) {
  const g = wajibTeks(genre, 'Genre', 60);
  const hasil = await cariStasiun(`tagList=${encodeURIComponent(g.toLowerCase())}&order=votes&reverse=true&limit=10&hidebroken=true`, opts);
  if (hasil.length === 0) throw new Error(`Tidak ada radio dengan tag/genre "${g}". Coba tag bahasa Inggris, mis. jazz, news, rock.`);
  const teks = [
    `🎷 *Radio Genre "${g}"* (${hasil.length} stasiun)`,
    ...barisStasiun(hasil),
    '',
    '_Bot hanya menampilkan URL stream (radio-browser.info); putar lewat browser atau aplikasi radio._',
  ].join('\n');
  return { genre: g, jumlah: hasil.length, hasil, teks };
}

// --- #152 info album/artis (MusicBrainz) ---

/** @type {Record<string, string>} */
const TIPE_ARTIS = {
  Person: 'Penyanyi solo', Group: 'Grup/Band', Orchestra: 'Orkestra',
  Choir: 'Paduan suara', Character: 'Karakter fiksi', Other: 'Lainnya',
};

/** @param {Record<string, any>} ls @returns {string} */
function rentangAktif(ls) {
  const mulai = String(ls?.begin ?? '').trim();
  const selesai = String(ls?.end ?? '').trim();
  if (mulai && selesai) return `${mulai}-${selesai}`;
  if (mulai) return `${mulai}-sekarang`;
  return 'Tidak diketahui';
}

/**
 * Cari artis di MusicBrainz ws/2 (User-Agent wajib dikirim di header):
 * nama, negara, tipe, rentang aktif, dan alias. Maks 5 hasil teratas.
 * @param {unknown} artis nama artis/band (mis. "coldplay").
 * @param {OpsiFetch} [opts]
 * @returns {Promise<{ kataKunci: string, total: number, jumlah: number, hasil: Array<{ id: string, nama: string, skor: number, tipe: string, negara: string, mulai: string|null, selesai: string|null, aktif: string, alias: string[] }>, teks: string }>}
 * @throws {Error} artis tidak ditemukan atau layanan tidak bisa dihubungi.
 */
export async function musicBrainzCari(artis, opts = {}) {
  const doFetch = pilihFetch(opts);
  const nama = wajibTeks(artis, 'Nama artis', 100);
  const body = await ambilJson(doFetch, `${MB_API}/artist/?query=${encodeURIComponent(nama)}&fmt=json&limit=5`, NAMA_MB, {
    'user-agent': 'shiro-md/2.4 (bot WhatsApp; https://github.com/nasyuwaikrima/shiro-md)',
  });
  const artists = Array.isArray(body?.artists) ? body.artists : [];
  if (artists.length === 0) throw new Error(`Artis "${nama}" tidak ditemukan di MusicBrainz.`);
  const hasil = artists.slice(0, 5).map((/** @type {Record<string, any>} */ a) => {
    const ls = /** @type {Record<string, any>} */ (a?.['life-span'] ?? {});
    return {
      id: String(a?.id ?? ''),
      nama: String(a?.name ?? '').trim() || '(tanpa nama)',
      skor: Number(a?.score) || 0,
      tipe: TIPE_ARTIS[String(a?.type ?? '')] ?? 'Tidak diketahui',
      negara: namaNegaraId(a?.country, a?.area?.name),
      mulai: String(ls?.begin ?? '').trim() || null,
      selesai: String(ls?.end ?? '').trim() || null,
      aktif: rentangAktif(ls),
      alias: (Array.isArray(a?.aliases) ? a.aliases : [])
        .map((/** @type {Record<string, any>} */ x) => String(x?.name ?? '')).filter(Boolean).slice(0, 5),
    };
  });
  const teks = [
    `🎤 *MusicBrainz — "${nama}"* (${hasil.length} hasil teratas)`,
    ...hasil.flatMap((a, i) => [
      `◉ ${i + 1}. ${a.nama} — ${a.negara}`,
      `◉    ${a.tipe}${a.aktif !== 'Tidak diketahui' ? ` · aktif ${a.aktif}` : ''}${a.alias.length ? ` · alias: ${a.alias.join(', ')}` : ''}`,
    ]),
    '',
    '_Data MusicBrainz (CC BY-NC-SA 4.0); layanan dibatasi 1 permintaan per detik._',
  ].join('\n');
  return { kataKunci: nama, total: Number(body?.count) || hasil.length, jumlah: hasil.length, hasil, teks };
}

// --- #15 resep masakan + estimasi kalori (TheMealDB + bank gizi lokal) ---

/** @type {Record<string, string>} Peta bahan umum Indonesia → istilah TheMealDB (Inggris). */
const PETA_BAHAN_ID_EN = {
  ayam: 'chicken', sapi: 'beef', kambing: 'lamb', ikan: 'fish', udang: 'shrimp', telur: 'egg',
  nasi: 'rice', mie: 'noodles', mi: 'noodles', kentang: 'potato', roti: 'bread', susu: 'milk',
  keju: 'cheese', mentega: 'butter', minyak: 'oil', tahu: 'tofu', tempe: 'tempeh',
  'kacang merah': 'kidney beans', wortel: 'carrot', tomat: 'tomato', bayam: 'spinach',
  brokoli: 'broccoli', jamur: 'mushroom', jagung: 'corn', santan: 'coconut milk',
  bawang: 'onion', 'bawang merah': 'shallot', tepung: 'flour', gula: 'sugar',
};

/** Bank gizi lokal kasar: kkal per 100 g + asumsi porsi umum (gram). @type {Record<string, { per100g: number, porsi: number }>} */
const BANK_GIZI = {
  chicken: { per100g: 165, porsi: 150 },
  beef: { per100g: 250, porsi: 150 },
  lamb: { per100g: 282, porsi: 150 },
  pork: { per100g: 242, porsi: 150 },
  fish: { per100g: 130, porsi: 150 },
  salmon: { per100g: 208, porsi: 150 },
  shrimp: { per100g: 99, porsi: 120 },
  egg: { per100g: 155, porsi: 120 },
  rice: { per100g: 130, porsi: 200 },
  noodles: { per100g: 138, porsi: 200 },
  pasta: { per100g: 158, porsi: 200 },
  bread: { per100g: 265, porsi: 60 },
  flour: { per100g: 364, porsi: 60 },
  potato: { per100g: 77, porsi: 200 },
  milk: { per100g: 61, porsi: 200 },
  cheese: { per100g: 402, porsi: 40 },
  butter: { per100g: 717, porsi: 15 },
  oil: { per100g: 884, porsi: 15 },
  'olive oil': { per100g: 884, porsi: 15 },
  beans: { per100g: 132, porsi: 150 },
  lentils: { per100g: 116, porsi: 150 },
  chickpeas: { per100g: 164, porsi: 150 },
  tofu: { per100g: 76, porsi: 150 },
  onion: { per100g: 40, porsi: 80 },
  garlic: { per100g: 149, porsi: 10 },
  tomato: { per100g: 18, porsi: 100 },
  carrot: { per100g: 41, porsi: 80 },
  spinach: { per100g: 23, porsi: 80 },
  broccoli: { per100g: 34, porsi: 80 },
  mushroom: { per100g: 22, porsi: 80 },
  corn: { per100g: 86, porsi: 100 },
  'coconut milk': { per100g: 230, porsi: 60 },
  sugar: { per100g: 387, porsi: 15 },
  cream: { per100g: 340, porsi: 40 },
};

/** @param {unknown} bahan @returns {string} */
function terjemahBahan(bahan) {
  const s = String(bahan ?? '').trim().toLowerCase();
  return PETA_BAHAN_ID_EN[s] ?? s;
}

/** @param {string} nama @returns {string|null} kunci bank gizi yang cocok dengan nama bahan (Inggris) */
function kunciGizi(nama) {
  const n = String(nama ?? '').toLowerCase().replace(/[^a-z ]+/g, ' ').replace(/\s+/g, ' ').trim();
  if (!n) return null;
  if (BANK_GIZI[n]) return n;
  return Object.keys(BANK_GIZI).find((k) => n.includes(k) || k.includes(n)) ?? null;
}

/** Pasangan strIngredientN + strMeasureN (1-20) dari lookup TheMealDB. @param {Record<string, any>} m @returns {Array<{ nama: string, ukuran: string }>} */
function bahanUkuran(m) {
  const hasil = [];
  for (let i = 1; i <= 20; i++) {
    const nama = String(m?.[`strIngredient${i}`] ?? '').trim();
    if (!nama || nama.toLowerCase() === 'null') continue;
    const ukuran = String(m?.[`strMeasure${i}`] ?? '').trim();
    hasil.push({ nama, ukuran: !ukuran || ukuran.toLowerCase() === 'null' ? '-' : ukuran });
  }
  return hasil;
}

/** @typedef {{ id: string, nama: string, kategori: string|null, asal: string|null, bahan: Array<{ nama: string, ukuran: string }>, instruksi: string, youtube: string|null, thumbnail: string|null }} DetailResep */

/** @typedef {{ total: number, rincian: Array<{ bahan: string, porsiGram: number, per100g: number, kcal: number }>, dicocokkan: number, tidakDicocokkan: number, disclaimer: string }} EstimasiKalori */

/** Estimasi kalori per porsi dari bank gizi lokal; null bila tak ada bahan yang terbaca. @param {Array<{ nama: string, ukuran: string }>} komposisi @returns {EstimasiKalori | null} */
function estimasiKalori(komposisi) {
  const rincian = [];
  let total = 0;
  for (const b of komposisi) {
    const kunci = kunciGizi(b.nama);
    if (!kunci) continue;
    const g = BANK_GIZI[kunci];
    const kcal = Math.round((g.per100g * g.porsi) / 100);
    total += kcal;
    rincian.push({ bahan: b.nama, porsiGram: g.porsi, per100g: g.per100g, kcal });
  }
  if (rincian.length === 0) return null;
  return {
    total: Math.round(total / 10) * 10,
    rincian,
    dicocokkan: rincian.length,
    tidakDicocokkan: komposisi.length - rincian.length,
    disclaimer: 'Kalori estimasi kasar dari bank gizi lokal per porsi umum, bukan analisis gizi resmi.',
  };
}

/**
 * Cari resep di TheMealDB berdasarkan bahan (boleh beberapa, dipisah koma;
 * bahan pertama dipakai untuk filter & diambil detailnya). Bahan Indonesia
 * diterjemahkan ke istilah TheMealDB; kalori estimasi dari bank gizi lokal.
 * @param {unknown} bahan satu atau beberapa bahan, mis. "ayam, bawang".
 * @param {OpsiFetch} [opts]
 * @returns {Promise<{ bahan: string[], bahanCari: string, jumlah: number, daftar: Array<{ id: string, nama: string, thumbnail: string }>, detail: DetailResep | null, kalori: EstimasiKalori | null, teks: string }>}
 * @throws {Error} bahan kosong/terlalu banyak, resep tidak ditemukan, atau layanan tidak bisa dihubungi.
 */
export async function resepCari(bahan, opts = {}) {
  const doFetch = pilihFetch(opts);
  const daftarBahan = String(bahan ?? '').split(',').map((s) => s.trim()).filter(Boolean);
  if (daftarBahan.length === 0) throw new Error('Sebutkan minimal satu bahan, contoh: ayam, wortel.');
  if (daftarBahan.length > 5) throw new Error('Maksimal 5 bahan.');
  const bahanCari = terjemahBahan(daftarBahan[0]);
  const body = await ambilJson(doFetch, `${MEALDB_API}/filter.php?i=${encodeURIComponent(bahanCari)}`, NAMA_RESEP);
  const meals = Array.isArray(body?.meals) ? body.meals : [];
  if (meals.length === 0) throw new Error(`Tidak ada resep TheMealDB dengan bahan "${bahanCari}". Coba bahan lain (mis. chicken, beef, rice).`);
  const daftar = meals.slice(0, 5).map((/** @type {Record<string, any>} */ m) => ({
    id: String(m?.idMeal ?? ''),
    nama: String(m?.strMeal ?? '(tanpa nama)'),
    thumbnail: String(m?.strMealThumb ?? ''),
  }));
  /** @type {DetailResep | null} */
  let detail = null;
  /** @type {EstimasiKalori | null} */
  let kalori = null;
  const pertama = meals[0];
  if (pertama?.idMeal) {
    const bd = await ambilJson(doFetch, `${MEALDB_API}/lookup.php?i=${encodeURIComponent(String(pertama.idMeal))}`, NAMA_RESEP);
    const m = Array.isArray(bd?.meals) ? bd.meals[0] : null;
    if (m) {
      const komposisi = bahanUkuran(m);
      detail = {
        id: String(m?.idMeal ?? ''),
        nama: String(m?.strMeal ?? '(tanpa nama)'),
        kategori: String(m?.strCategory ?? '') || null,
        asal: String(m?.strArea ?? '') || null,
        bahan: komposisi,
        instruksi: potong(m?.strInstructions, 700),
        youtube: m?.strYoutube ? String(m.strYoutube) : null,
        thumbnail: String(m?.strMealThumb ?? '') || null,
      };
      kalori = estimasiKalori(komposisi);
    }
  }
  const baris = [
    `🍽 *Resep dengan "${bahanCari}"* (${daftar.length} dari ${meals.length} resep)`,
    ...daftar.map((m, i) => `◉ ${i + 1}. ${m.nama}`),
  ];
  if (detail) {
    baris.push(
      '',
      `📖 *${detail.nama}* (${detail.kategori ?? '-'} · ${detail.asal ?? '-'})`,
      '◉ Bahan:',
      ...detail.bahan.map((b) => `◉ — ${b.nama}: ${b.ukuran}`),
      `◉ Cara (ringkas): ${detail.instruksi}`,
      ...(detail.youtube ? [`◉ Video : ${detail.youtube}`] : []),
    );
  }
  if (kalori) {
    baris.push(
      `◉ Estimasi kalori : ±${angka(kalori.total)} kkal/porsi`,
      ...kalori.rincian.map((r) => `◉    ${r.bahan} ±${r.kcal} kkal (${r.porsiGram} g × ${r.per100g} kkal/100 g)`),
    );
  }
  baris.push('', '_Resep TheMealDB (bahan tercantum dalam bahasa Inggris). Kalori estimasi kasar dari bank gizi lokal per porsi umum, bukan analisis gizi resmi._');
  return { bahan: daftarBahan, bahanCari, jumlah: meals.length, daftar, detail, kalori, teks: baris.join('\n') };
}
