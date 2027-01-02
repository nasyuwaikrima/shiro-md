// Fitur hiburan film & anime (5 fitur dalam satu modul):
// - #13  cari anime + jadwal rilis per hari (API Jikan/MyAnimeList, tanpa key)
// - #39  cari info film (proxy Jikan tipe movie; OMDb/TMDb wajib API key, dan
//        Jikan tidak punya endpoint /v4/movies — padanannya /v4/anime?type=movie,
//        sehingga cakupannya film ANIMASI saja)
// - #135 top film animasi mingguan — label jujur: box office bioskop (pendapatan
//        tiket per minggu) butuh sumber berlisensi/berbayar (mis. Comscore), jadi
//        dipakai peringkat film animasi teratas versi MyAnimeList tanpa key
// - #40  jadwal TV: parser tabel HTML murni (jadwalTvScrape, bisa dites offline)
//        + fetcher ke URL pilihan pemilik server, karena situs jadwal TV publik
//        rawan berubah struktur
// - #136 jadwal konser/event tahunan Indonesia: bank statis selalu tersedia +
//        endpoint kustom opsional lewat { endpoint } (fallback statis tetap jalan
//        bila endpoint gagal)
// Semua fungsi jaringan menerima { fetchImpl } (default globalThis.fetch) supaya
// test bisa mock tanpa internet; timeout 10 detik; fetch gagal / status bukan 200
// / JSON rusak → "Layanan <nama> sedang tidak bisa dihubungi, coba lagi nanti."
// Siap dipakai handler command .anime, .jadwalanime, .film, .topfilm, .jadwaltv,
// dan .event.

const WIB_MS = 7 * 3_600_000;
const TIMEOUT_MS = 10_000;
const JIKAN_V4 = 'https://api.jikan.moe/v4';
const USER_AGENT = 'ShiroMD/2.0 (+https://shirocloud.nasyuwaikrima.cv)';
const MAKS_CARI = 5;
const MAKS_JADWAL = 10;
const MAKS_BARIS_TV = 40;

/** @typedef {(url: string, init?: any) => Promise<any>} FetchFn */
/** @typedef {{ fetchImpl?: FetchFn, now?: number }} OpsiFetch */
/** @typedef {OpsiFetch & { endpoint?: string }} OpsiEvent */

/** @param {string} nama @returns {Error} */
const gagalLayanan = (nama) => new Error(`Layanan ${nama} sedang tidak bisa dihubungi, coba lagi nanti.`);

/** @param {OpsiFetch} [opts] @returns {FetchFn} */
function ambilFetch(opts) {
  return /** @type {FetchFn} */ (opts?.fetchImpl ?? globalThis.fetch);
}

/** @param {string} url @param {string} nama @param {OpsiFetch} [opts] @returns {Promise<any>} */
async function ambilJson(url, nama, opts = {}) {
  let res;
  try {
    res = await ambilFetch(opts)(url, { signal: AbortSignal.timeout(TIMEOUT_MS), headers: { 'User-Agent': USER_AGENT } });
  } catch { throw gagalLayanan(nama); }
  if (!res || res.status !== 200) throw gagalLayanan(nama);
  try { return await res.json(); } catch { throw gagalLayanan(nama); }
}

/** @param {string} url @param {string} nama @param {OpsiFetch} [opts] @returns {Promise<string>} */
async function ambilTeks(url, nama, opts = {}) {
  let res;
  try {
    res = await ambilFetch(opts)(url, { signal: AbortSignal.timeout(TIMEOUT_MS), headers: { 'User-Agent': USER_AGENT } });
  } catch { throw gagalLayanan(nama); }
  if (!res || res.status !== 200) throw gagalLayanan(nama);
  try { return await res.text(); } catch { throw gagalLayanan(nama); }
}

/** @param {unknown} nilai @returns {string} */
const rapi = (nilai) => String(nilai ?? '').trim();

/** @param {unknown} teks @param {number} [maks] @returns {string} potongan memotong di batas kata */
function potongTeks(teks, maks = 180) {
  const s = String(teks ?? '').replace(/\s+/g, ' ').trim();
  if (s.length <= maks) return s;
  const potong = s.slice(0, maks);
  const spasi = potong.lastIndexOf(' ');
  return `${potong.slice(0, spasi > maks * 0.6 ? spasi : maks)}…`;
}

/** @param {unknown} teks @returns {string} sinopsis bebas tag HTML & kredit MAL */
function bersihkanSinopsis(teks) {
  return String(teks ?? '')
    .replace(/<[^>]*>/g, ' ')
    .replace(/\[written by mal rewrite\]/gi, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/** @type {Record<string, string>} */
const STATUS_ID = {
  'currently airing': 'Tayang (on-going)',
  'finished airing': 'Selesai tayang',
  'not yet aired': 'Belum tayang',
};

/** @param {unknown} status @returns {string|null} */
function terjemahStatus(status) {
  const s = rapi(status);
  if (!s) return null;
  return STATUS_ID[s.toLowerCase()] ?? s;
}

/** @param {unknown} durasi @returns {string|null} "1 hr 48 min" → "1 jam 48 menit" */
function terjemahDurasi(durasi) {
  const s = rapi(durasi);
  if (!s) return null;
  const jam = /(\d+)\s*hr/i.exec(s);
  const menit = /(\d+)\s*min/i.exec(s);
  if (!jam && !menit) return s;
  return [jam ? `${jam[1]} jam` : null, menit ? `${menit[1]} menit` : null].filter(Boolean).join(' ');
}

/** @param {unknown} jam @returns {string|null} "23:30" JST → "21.30" WIB */
function jstKeWib(jam) {
  const m = /^(\d{1,2}):(\d{2})$/.exec(rapi(jam));
  if (!m) return null;
  const menit = (Number(m[1]) * 60 + Number(m[2]) - 120 + 1440) % 1440;
  return `${String(Math.floor(menit / 60)).padStart(2, '0')}.${String(menit % 60).padStart(2, '0')}`;
}

/** @param {unknown} n @returns {string} 2_400_000 → "2,4 jt"; 150_000 → "150 rb" */
function angkaSingkat(n) {
  const x = Number(n);
  if (!Number.isFinite(x) || x < 0) return '-';
  if (x >= 1_000_000) return `${(x / 1_000_000).toFixed(1).replace('.', ',').replace(/,0$/, '')} jt`;
  if (x >= 1_000) return `${Math.round(x / 1_000)} rb`;
  return String(Math.round(x));
}

// --- #13a cari anime ---

/** @typedef {{ judul: string, judulInggris: string|null, skor: number|null, episode: number|null, status: string|null, tahun: number|null, sinopsis: string, url: string|null }} HasilAnime */
/** @typedef {{ judul: string, sumber: string, jumlah: number, hasil: HasilAnime[], teks: string }} HasilCariAnime */

/** Cari anime di MyAnimeList (Jikan v4, tanpa API key). */
/** @param {unknown} judul @param {OpsiFetch} [opts] @returns {Promise<HasilCariAnime>} */
export async function animeCari(judul, opts = {}) {
  const q = rapi(judul);
  if (!q) throw new Error('Judul anime wajib diisi.');
  if (q.length > 100) throw new Error('Judul anime maksimal 100 karakter.');
  const data = await ambilJson(`${JIKAN_V4}/anime?q=${encodeURIComponent(q)}&limit=${MAKS_CARI}&sfw=true`, 'anime', opts);
  const daftar = Array.isArray(data?.data) ? data.data : [];
  /** @type {HasilAnime[]} */
  const hasil = daftar.map((a) => ({
    judul: rapi(a?.title) || '-',
    judulInggris: rapi(a?.title_english) || null,
    skor: Number.isFinite(Number(a?.score)) && a?.score !== null ? Number(a.score) : null,
    episode: Number.isInteger(a?.episodes) ? a.episodes : null,
    status: terjemahStatus(a?.status),
    tahun: Number.isInteger(a?.year) ? a.year : null,
    sinopsis: potongTeks(bersihkanSinopsis(a?.synopsis)),
    url: rapi(a?.url) || null,
  }));
  const teks = hasil.length === 0
    ? `🎬 Anime "${q}" tidak ditemukan di MyAnimeList. Coba ejaan lain atau judul bahasa aslinya.`
    : [
        `🎬 *Hasil Cari Anime "${q}"* (sumber MyAnimeList)`,
        ...hasil.map((h, i) => [
          `◉ ${i + 1}. *${h.judul}*${h.tahun ? ` (${h.tahun})` : ''} — ${h.skor != null ? `skor ${h.skor.toFixed(2)}` : 'belum diskor'} • ${h.episode != null ? `${h.episode} episode` : 'episode tidak diketahui'}${h.status ? ` • ${h.status}` : ''}`,
          `  Sinopsis: ${h.sinopsis || 'tidak tersedia'}`,
        ]).flat(),
      ].join('\n');
  return { judul: q, sumber: 'MyAnimeList (Jikan)', jumlah: hasil.length, hasil, teks };
}

// --- #13b jadwal rilis anime per hari ---

const NAMA_HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];

/** @type {Record<string, string>} nama hari (ID/EN, huruf kecil) → filter Jikan */
const HARI_KE_FILTER = {
  senin: 'monday', selasa: 'tuesday', rabu: 'wednesday', kamis: 'thursday',
  jumat: 'friday', sabtu: 'saturday', minggu: 'sunday',
  monday: 'monday', tuesday: 'tuesday', wednesday: 'wednesday', thursday: 'thursday',
  friday: 'friday', saturday: 'saturday', sunday: 'sunday',
};

/** @type {Record<string, string>} filter Jikan → nama hari Indonesia */
const FILTER_KE_HARI = {
  monday: 'Senin', tuesday: 'Selasa', wednesday: 'Rabu', thursday: 'Kamis',
  friday: 'Jumat', saturday: 'Sabtu', sunday: 'Minggu',
};

/** @param {unknown} hari @param {OpsiFetch} [opts] @returns {{ namaHari: string, filterJikan: string }} */
function resolveHari(hari, opts = {}) {
  const s = rapi(hari);
  if (!s) {
    const t = Number(opts.now ?? Date.now());
    const namaHari = NAMA_HARI[new Date((Number.isFinite(t) ? t : Date.now()) + WIB_MS).getUTCDay()];
    return { namaHari, filterJikan: HARI_KE_FILTER[namaHari.toLowerCase()] };
  }
  const kunci = s.toLowerCase().replace(/[^a-z]/g, '');
  const filterJikan = HARI_KE_FILTER[kunci];
  if (!filterJikan) throw new Error(`Hari "${s}" tidak dikenal. Pilihan: Senin-Minggu, atau kosongkan untuk hari ini.`);
  return { namaHari: FILTER_KE_HARI[filterJikan], filterJikan };
}

/** @typedef {{ judul: string, jamJst: string|null, jamWib: string|null, skor: number|null, episode: number|null, studio: string|null, url: string|null }} EntriJadwalAnime */
/** @typedef {{ hari: string, filterJikan: string, sumber: string, jumlah: number, hasil: EntriJadwalAnime[], teks: string }} HasilJadwalAnime */

/** Daftar anime yang tayang di hari tertentu (Jikan v4/schedules, maks 10). */
/** @param {unknown} [hari] @param {OpsiFetch} [opts] @returns {Promise<HasilJadwalAnime>} */
export async function animeJadwal(hari, opts = {}) {
  const { namaHari, filterJikan } = resolveHari(hari, opts);
  const data = await ambilJson(`${JIKAN_V4}/schedules?filter=${filterJikan}&limit=${MAKS_JADWAL}&sfw=true`, 'jadwal anime', opts);
  const daftar = Array.isArray(data?.data) ? data.data.slice(0, MAKS_JADWAL) : [];
  /** @type {EntriJadwalAnime[]} */
  const hasil = daftar.map((a) => {
    const jam = rapi(a?.broadcast?.time);
    const jamJst = jam && !/^unknown$/i.test(jam) ? jam : null;
    return {
      judul: rapi(a?.title) || '-',
      jamJst,
      jamWib: jstKeWib(jamJst),
      skor: Number.isFinite(Number(a?.score)) && a?.score !== null ? Number(a.score) : null,
      episode: Number.isInteger(a?.episodes) ? a.episodes : null,
      studio: Array.isArray(a?.studios) && a.studios.length
        ? a.studios.map((s) => rapi(s?.name)).filter(Boolean).join(', ') || null
        : null,
      url: rapi(a?.url) || null,
    };
  });
  const teks = hasil.length === 0
    ? `📺 Tidak ada data anime tayang hari ${namaHari} (atau sumbernya kosong). Coba hari lain.`
    : [
        `📺 *Jadwal Anime Hari ${namaHari}* (${hasil.length} judul, sumber MyAnimeList)`,
        ...hasil.map((h, i) => `◉ ${i + 1}. *${h.judul}* — ${h.jamWib ? `±${h.jamWib} WIB (${h.jamJst} JST)` : 'jam tayang belum diumumkan'} • ${h.skor != null ? `skor ${h.skor.toFixed(2)}` : 'belum diskor'} • ${h.episode != null ? `${h.episode} episode` : 'episode ?'}${h.studio ? ` • ${h.studio}` : ''}`),
        '_Jam WIB dihitung dari JST (WIB = JST − 2 jam); jadwal bisa berubah, cek halaman anime di MyAnimeList._',
      ].join('\n');
  return { hari: namaHari, filterJikan, sumber: 'MyAnimeList (Jikan)', jumlah: hasil.length, hasil, teks };
}

// --- #39 cari info film (proxy film animasi, tanpa key) ---

/** OMDb — sumber info film paling umum — mewajibkan API key, dan Jikan tidak
 * menyediakan endpoint /v4/movies. Padanan gratis tanpa key: /v4/anime dengan
 * type=movie, sehingga cakupannya terbatas pada film ANIMASI (anime movie).
 * Untuk film bioskop umum (live-action) dibutuhkan API ber-key seperti OMDb/TMDb. */

/** @typedef {{ judul: string, tahun: number|null, skor: number|null, durasi: string|null, sinopsis: string, url: string|null }} HasilFilm */
/** @typedef {{ judul: string, sumber: string, batasan: string, jumlah: number, hasil: HasilFilm[], teks: string }} HasilCariFilm */

const BATASAN_FILM = 'Cakupan terbatas film animasi (anime movie) karena sumber gratis tanpa API key; film bioskop umum butuh API ber-key (OMDb/TMDb).';

/** Cari info film animasi (Jikan v4, type=movie, tanpa API key). */
/** @param {unknown} judul @param {OpsiFetch} [opts] @returns {Promise<HasilCariFilm>} */
export async function filmCari(judul, opts = {}) {
  const q = rapi(judul);
  if (!q) throw new Error('Judul film wajib diisi.');
  if (q.length > 100) throw new Error('Judul film maksimal 100 karakter.');
  const data = await ambilJson(`${JIKAN_V4}/anime?q=${encodeURIComponent(q)}&type=movie&limit=${MAKS_CARI}&sfw=true`, 'film', opts);
  const daftar = Array.isArray(data?.data) ? data.data : [];
  /** @type {HasilFilm[]} */
  const hasil = daftar.map((a) => {
    const tayang = rapi(a?.aired?.from);
    return {
      judul: rapi(a?.title) || '-',
      tahun: Number.isInteger(a?.year) ? a.year : (/^\d{4}/.test(tayang) ? Number(tayang.slice(0, 4)) : null),
      skor: Number.isFinite(Number(a?.score)) && a?.score !== null ? Number(a.score) : null,
      durasi: terjemahDurasi(a?.duration),
      sinopsis: potongTeks(bersihkanSinopsis(a?.synopsis)),
      url: rapi(a?.url) || null,
    };
  });
  const teks = hasil.length === 0
    ? `🎥 Film "${q}" tidak ditemukan. Catatan: pencarian ini hanya mencakup film animasi (anime movie).`
    : [
        `🎥 *Hasil Cari Film "${q}"* — film animasi (sumber MyAnimeList)`,
        ...hasil.map((h, i) => [
          `◉ ${i + 1}. *${h.judul}*${h.tahun ? ` (${h.tahun})` : ''} — ${h.skor != null ? `skor ${h.skor.toFixed(2)}` : 'belum diskor'}${h.durasi ? ` • ${h.durasi}` : ''}`,
          `  Sinopsis: ${h.sinopsis || 'tidak tersedia'}`,
        ]).flat(),
        `_${BATASAN_FILM}_`,
      ].join('\n');
  return { judul: q, sumber: 'MyAnimeList (Jikan)', batasan: BATASAN_FILM, jumlah: hasil.length, hasil, teks };
}

// --- #135 top film animasi mingguan (pengganti jujur box office) ---

/** Box office bioskop mingguan (pendapatan tiket) hanya tersedia lewat sumber
 * berlisensi/berbayar (mis. Comscore); Box Office Mojo tidak punya API resmi
 * gratis. Yang stabil dan tanpa key: Jikan /top/anime?type=movie — dipakai
 * dengan LABEL JUJUR "Top film animasi minggu ini (sumber MyAnimeList)". */

/** @typedef {{ peringkat: number|null, judul: string, skor: number|null, tahun: number|null, pengguna: string, url: string|null }} EntriTopFilm */
/** @typedef {{ label: string, sumber: string, jumlah: number, hasil: EntriTopFilm[], teks: string }} HasilTopFilm */

export const LABEL_TOP_FILM = 'Top film animasi minggu ini (sumber MyAnimeList)';

/** Daftar film animasi teratas versi MyAnimeList — BUKAN box office bioskop. */
/** @param {OpsiFetch} [opts] @returns {Promise<HasilTopFilm>} */
export async function boxOffice(opts = {}) {
  const data = await ambilJson(`${JIKAN_V4}/top/anime?type=movie&limit=${MAKS_JADWAL}&sfw=true`, 'box office', opts);
  const daftar = Array.isArray(data?.data) ? data.data.slice(0, MAKS_JADWAL) : [];
  /** @type {EntriTopFilm[]} */
  const hasil = daftar.map((a) => ({
    peringkat: Number.isInteger(a?.rank) ? a.rank : null,
    judul: rapi(a?.title) || '-',
    skor: Number.isFinite(Number(a?.score)) && a?.score !== null ? Number(a.score) : null,
    tahun: Number.isInteger(a?.year) ? a.year : null,
    pengguna: angkaSingkat(a?.members),
    url: rapi(a?.url) || null,
  }));
  const teks = hasil.length === 0
    ? `🏆 Data ${LABEL_TOP_FILM} kosong, coba lagi nanti.`
    : [
        `🏆 *${LABEL_TOP_FILM}*`,
        ...hasil.map((h, i) => `◉ ${h.peringkat ?? i + 1}. *${h.judul}*${h.tahun ? ` (${h.tahun})` : ''} — ${h.skor != null ? `skor ${h.skor.toFixed(2)}` : 'belum diskor'} • ${h.pengguna} pengguna MAL`),
        '_Ini BUKAN box office bioskop: data pendapatan tiket mingguan butuh sumber berlisensi (berbayar), jadi dipakai peringkat film animasi teratas versi MyAnimeList._',
      ].join('\n');
  return { label: LABEL_TOP_FILM, sumber: 'MyAnimeList (Jikan)', jumlah: hasil.length, hasil, teks };
}

// --- #40 jadwal TV (parser HTML generik + fetcher URL bebas) ---

/** @typedef {{ header: string[], baris: string[][] }} TabelJadwal */
/** @typedef {{ ok: boolean, jumlahTabel: number, tabel: TabelJadwal[], pesan: string|null }} HasilScrapeTv */

const PESAN_STRUKTUR_BERUBAH = 'Struktur halaman sumber berubah atau halamannya bukan tabel jadwal — tidak ada tabel yang bisa dibaca. Periksa URL-nya atau arahkan pemilik server ke situs jadwal yang lain.';

/** @param {number} kode @returns {string} */
function karakterAman(kode) {
  return Number.isFinite(kode) && kode > 0 && kode <= 0x10ffff ? String.fromCodePoint(kode) : '';
}

/** @param {unknown} html @returns {string} isi sel: buang tag, uraikan entitas umum, rapikan spasi */
function bersihkanHtml(html) {
  return String(html ?? '')
    .replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => karakterAman(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => karakterAman(Number(d)))
    .replace(/&nbsp;?/gi, ' ')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#0?39;|&apos;|&rsquo;/gi, "'")
    .replace(/&amp;/gi, '&')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Parser tabel jadwal TV generik (fungsi murni, tanpa jaringan): membaca semua
 * <table> di HTML, baris <th> jadi header. Batasan: tabel bersarang tidak
 * dipecah; struktur situs berubah → hasil ok:false + pesan jelas. */
/** @param {unknown} htmlString @returns {HasilScrapeTv} */
export function jadwalTvScrape(htmlString) {
  const s = String(htmlString ?? '');
  const potongan = s.match(/<table[\s\S]*?<\/table>/gi) ?? [];
  /** @type {TabelJadwal[]} */
  const tabel = [];
  for (const potong of potongan) {
    /** @type {string[]|null} */
    let header = null;
    /** @type {string[][]} */
    const baris = [];
    for (const tr of potong.match(/<tr[\s\S]*?<\/tr>/gi) ?? []) {
      const sel = [...tr.matchAll(/<t([hd])[^>]*>([\s\S]*?)<\/t\1>/gi)].map((m) => bersihkanHtml(m[2]));
      if (sel.length === 0 || sel.every((c) => !c)) continue;
      if (header === null && /<th[\s>]/i.test(tr)) header = sel;
      else baris.push(sel);
    }
    if (header !== null || baris.length > 0) tabel.push({ header: header ?? [], baris });
  }
  if (tabel.length === 0) return { ok: false, jumlahTabel: 0, tabel: [], pesan: PESAN_STRUKTUR_BERUBAH };
  return { ok: true, jumlahTabel: tabel.length, tabel, pesan: null };
}

/** @param {string} url @param {TabelJadwal[]} tabel @returns {string} */
function teksJadwalTv(url, tabel) {
  let sisa = MAKS_BARIS_TV;
  let dipotong = 0;
  const blok = tabel.map((t, i) => {
    const garis = [
      ...(t.header.length ? [t.header.join(' | ')] : []),
      ...t.baris.map((b) => b.join(' | ')),
    ];
    const diambil = garis.slice(0, Math.max(0, sisa));
    sisa -= diambil.length;
    dipotong += garis.length - diambil.length;
    return [`◉ *Tabel ${i + 1}* (${garis.length} baris)`, ...diambil.map((g) => `◉ ${g}`)];
  }).flat();
  return [
    `📺 *Jadwal TV* — sumber: ${url}`,
    ...blok,
    dipotong > 0 ? `_(+${dipotong} baris lain dipotong)_` : null,
  ].filter(Boolean).join('\n');
}

/** Ambil halaman jadwal TV dari URL pilihan pemilik server lalu parse tabelnya.
 * Parser-nya generik, jadi bisa diarahkan ke situs jadwal TV lokal/apapun yang
 * berformat tabel HTML; bila struktur berubah, hasil tetap terkirim dengan
 * pesan "struktur berubah" yang jelas. */
/** @param {unknown} url @param {OpsiFetch} [opts] @returns {Promise<{ url: string, ok: boolean, jumlahTabel: number, tabel: TabelJadwal[], pesan: string|null, teks: string }>} */
export async function jadwalTv(url, opts = {}) {
  const u = rapi(url);
  if (!u) throw new Error('URL halaman jadwal TV wajib diisi.');
  if (!/^https?:\/\//i.test(u)) throw new Error('URL harus diawali http:// atau https://.');
  const html = await ambilTeks(u, 'jadwal TV', opts);
  const hasil = jadwalTvScrape(html);
  const teks = hasil.ok
    ? teksJadwalTv(u, hasil.tabel)
    : `📺 *Jadwal TV*\n${hasil.pesan}\n_Sumber: ${u}_`;
  return { url: u, ok: hasil.ok, jumlahTabel: hasil.jumlahTabel, tabel: hasil.tabel, pesan: hasil.pesan, teks };
}

// --- #136 jadwal konser/event tahunan Indonesia ---

/** Tidak ada API publik konser/event Indonesia yang stabil dan tanpa key, jadi
 * dasarnya bank statis jadwal TAHUNAN (bulan kira-kira tetap tiap tahun) dengan
 * label "jadwal tahunan, cek tiket.com untuk terbaru". Bila pemilik server punya
 * endpoint sendiri (mis. hasil scrape internal), isi { endpoint } — bila endpoint
 * gagal/berubah format, fallback statis tetap dipakai. */

/** @typedef {{ nama: string, kota: string, waktu: string, bulan: number[], jenis: string }} EntriBankEvent */
/** @typedef {{ nama: string, kota: string, waktu: string, jenis: string, berlangsung: boolean|null }} EntriEvent */
/** @typedef {{ sumber: string, label: string, kota: string|null, jumlah: number, hasil: EntriEvent[], catatan: string|null, teks: string }} HasilEvent */

export const LABEL_EVENT = 'Jadwal tahunan, cek tiket.com untuk terbaru';

/** @type {Record<string, any>} bank jadwal tahunan: kunci kota → daftar event */
const BANK_EVENT = {
  jakarta: [
    { nama: 'Java Jazz Festival', waktu: 'Mei', bulan: [5], jenis: 'festival musik' },
    { nama: 'Jakarta Fair Kemayoran', waktu: 'Juni–Juli', bulan: [6, 7], jenis: 'pameran & hiburan' },
    { nama: 'WE THE FEST', waktu: 'Juli', bulan: [7], jenis: 'festival musik' },
  ],
  denpasar: [
    { nama: 'Pesta Kesenian Bali', waktu: 'Juni–Juli', bulan: [6, 7], jenis: 'festival seni budaya' },
    { nama: 'Sanur Village Festival', waktu: 'Agustus', bulan: [8], jenis: 'festival budaya' },
  ],
  yogyakarta: [
    { nama: 'Prambanan Jazz Festival', waktu: 'Juli', bulan: [7], jenis: 'konser musik' },
    { nama: 'Art Jog', waktu: 'Juli', bulan: [7], jenis: 'pameran seni' },
  ],
  solo: [
    { nama: 'Solo Batik Carnival', waktu: 'Juli–Agustus', bulan: [7, 8], jenis: 'karnaval budaya' },
  ],
  jember: [
    { nama: 'Jember Fashion Carnaval', waktu: 'Agustus', bulan: [8], jenis: 'karnaval fashion' },
  ],
  surabaya: [
    { nama: 'Surabaya Vaganza', waktu: 'Desember', bulan: [12], jenis: 'festival musik & hiburan' },
  ],
  lampung: [
    { nama: 'Festival Krakatau', waktu: 'Agustus', bulan: [8], jenis: 'festival budaya & olahraga' },
  ],
};

/** @type {Record<string, string>} alias kota → kunci bank */
const KOTA_ALIAS = {
  bali: 'denpasar', jogja: 'yogyakarta', yogya: 'yogyakarta',
  surakarta: 'solo', bandarlampung: 'lampung',
};

/** @type {Record<string, string>} kunci bank → nama kota tampilan */
const KOTA_TAMPIL = {
  jakarta: 'Jakarta', denpasar: 'Denpasar (Bali)', yogyakarta: 'Yogyakarta',
  solo: 'Solo (Surakarta)', jember: 'Jember', surabaya: 'Surabaya', lampung: 'Lampung',
};

/** @param {unknown} kota @returns {string} */
const normKota = (kota) => String(kota ?? '').toLowerCase().replace(/[^a-z]/g, '');

/** @param {string|null} kunciKota @returns {EntriEvent[]} isi bank (sudah difilter kota) dengan nama kota tampilan */
function isiBankEvent(kunciKota) {
  const kunci = kunciKota ? (KOTA_ALIAS[kunciKota] ?? kunciKota) : null;
  const daftarKota = kunci ? [kunci] : Object.keys(BANK_EVENT);
  /** @type {EntriEvent[]} */
  const hasil = [];
  for (const k of daftarKota) {
    for (const e of /** @type {EntriBankEvent[]} */ (BANK_EVENT[k] ?? [])) {
      hasil.push({ nama: e.nama, kota: KOTA_TAMPIL[k] ?? k, waktu: e.waktu, jenis: e.jenis, berlangsung: null });
    }
  }
  return hasil;
}

/** @param {any} e @returns {EntriEvent|null} petakan respons endpoint kustom (ID/EN) ke bentuk standar */
function petakanEvent(e) {
  const nama = rapi(e?.nama ?? e?.name ?? e?.title);
  if (!nama) return null;
  return {
    nama,
    kota: rapi(e?.kota ?? e?.city ?? e?.lokasi) || '-',
    waktu: rapi(e?.waktu ?? e?.tanggal ?? e?.date) || '-',
    jenis: rapi(e?.jenis ?? e?.type ?? e?.kategori) || 'event',
    berlangsung: null,
  };
}

/** Jadwal konser/event Indonesia: bank statis tahunan, atau endpoint kustom
 * { endpoint } bila dikonfigurasi (fallback statis selalu ada). */
/** @param {unknown} [kota] @param {OpsiEvent} [opts] @returns {Promise<HasilEvent>} */
export async function eventJadwal(kota, opts = {}) {
  const kunci = normKota(kota);
  const kunciBank = kunci ? (KOTA_ALIAS[kunci] ?? kunci) : null;
  if (kunci && !BANK_EVENT[kunciBank ?? '']) {
    throw new Error(`Kota "${rapi(kota)}" belum ada di daftar. Kota tersedia: ${Object.values(KOTA_TAMPIL).join(', ')} (alias: bali, jogja).`);
  }

  /** @type {EntriEvent[]} */
  let hasil = [];
  let sumber = 'statis';
  /** @type {string|null} */
  let catatan = null;

  if (opts.endpoint) {
    try {
      const res = await ambilFetch(opts)(String(opts.endpoint), { signal: AbortSignal.timeout(TIMEOUT_MS), headers: { 'User-Agent': USER_AGENT } });
      if (!res || res.status !== 200) throw new Error('status bukan 200');
      const data = /** @type {any} */ (await res.json());
      const arr = Array.isArray(data) ? data : Array.isArray(data?.data) ? data.data : null;
      if (!arr) throw new Error('format tidak dikenal');
      hasil = arr.map(petakanEvent).filter((e) => e !== null);
      if (hasil.length === 0) throw new Error('daftar kosong');
      if (kunci) hasil = hasil.filter((e) => normKota(e.kota).includes(kunci));
      sumber = String(opts.endpoint);
    } catch {
      catatan = 'Endpoint kustom gagal atau formatnya tidak sesuai — menampilkan bank jadwal statis.';
    }
  }

  if (sumber === 'statis') {
    hasil = isiBankEvent(kunciBank);
    const bulan = new Date((Number.isFinite(Number(opts.now)) ? Number(opts.now) : Date.now()) + WIB_MS).getUTCMonth() + 1;
    for (const e of hasil) {
      const bank = /** @type {EntriBankEvent} */ ((BANK_EVENT[kunciBank ?? ''] ?? []).find((x) => x.nama === e.nama) ?? null);
      e.berlangsung = bank ? bank.bulan.includes(bulan) : null;
    }
  }

  const kotaTampil = kunciBank ? KOTA_TAMPIL[kunciBank] ?? rapi(kota) : null;
  const teks = hasil.length === 0
    ? `🎪 Belum ada data event${kotaTampil ? ` untuk ${kotaTampil}` : ''}. ${LABEL_EVENT}.`
    : [
        `🎪 *Jadwal Konser & Event*${kotaTampil ? ` — ${kotaTampil}` : ''}`,
        `_${LABEL_EVENT}._`,
        ...hasil.map((e, i) => `◉ ${i + 1}. *${e.nama}* — ${e.waktu} • ${e.jenis} • ${e.kota}${e.berlangsung === true ? ' ▶ biasanya berlangsung bulan ini' : ''}`),
        `◉ Sumber : ${sumber === 'statis' ? 'bank jadwal tahunan statis' : sumber}`,
        ...(catatan ? [`_${catatan}_`] : []),
      ].join('\n');
  return { sumber, label: LABEL_EVENT, kota: kotaTampil, jumlah: hasil.length, hasil, catatan, teks };
}
