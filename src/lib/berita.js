// Fitur berita (RSS & scrape ringan, tanpa dependensi tambahan): berita terkini
// dari bank portal nasional, berita teknologi & gawai, esports (saringan kata
// kunci game dari feed teknologi umum karena feed esports khusus sering
// nonaktif), berita daerah 6 kota, pengumuman kanal resmi pemerintah, berita
// hiburan, cek fakta turnbackhoax.id, dan pencarian arsip Wayback Machine.
// Semua fungsi jaringan menerima opsi { fetchImpl } supaya test bisa inject
// mock tanpa jaringan nyata; fetch bawaan memakai AbortSignal.timeout(10.000).
// Parser RSS/HTML murni operasi string (regex/split). Dipakai command .berita,
// .beritatech, .esports, .beritadaerah, .pengumuman, .hiburan, .cekfakta,
// dan .wayback.

const WIB_MS = 7 * 3_600_000;

/** Batas maksimal item per keluaran. */
export const MAX_ITEM = 10;

/** Jumlah item bila opsi `jumlah` tidak diisi. */
export const JUMLAH_BAWAAN = 5;

const MAKS_KARAKTER = 300;
const MAKS_LINK = 500;

/**
 * Bank sumber RSS berita terkini. URL resmi yang dipublikasikan tiap portal
 * (terverifikasi mengembalikan XML valid): Antara terkini.xml, CNN /rss,
 * Tempo rss.tempo.co/nasional. Feed RSS Kompas.com sudah ditutup sehingga
 * dipakai Google News dengan filter site:kompas.com; rss.detik.com tetap
 * di bank karena merupakan pola resmi yang dipublikasikan Detik.
 * @type {Record<string, { nama: string, feed: string }>}
 */
export const BANK_SUMBER = {
  antara: { nama: 'Antara News', feed: 'https://www.antaranews.com/rss/terkini.xml' },
  kompas: {
    nama: 'Kompas.com (via Google News)',
    feed: 'https://news.google.com/rss/search?q=site%3Akompas.com&hl=id&gl=ID&ceid=ID:id',
  },
  detik: { nama: 'Detik.com', feed: 'https://rss.detik.com/index.php/detikcom_terkini' },
  cnn: { nama: 'CNN Indonesia', feed: 'https://www.cnnindonesia.com/rss' },
  tempo: { nama: 'Tempo.co', feed: 'https://rss.tempo.co/nasional' },
};

/** @type {Record<string, string>} */
const ALIAS_SUMBER = {
  antaranews: 'antara', 'antara news': 'antara',
  'kompas.com': 'kompas',
  detikcom: 'detik', 'detik.com': 'detik',
  cnnindonesia: 'cnn', 'cnn indonesia': 'cnn',
  'tempo.co': 'tempo',
};

/**
 * Feed teknologi & gawai; urutan array = urutan fallback bila feed awal gagal.
 * Antara Tekno dan CNN Teknologi terverifikasi XML valid; DetikInet adalah
 * pola resmi rss.detik.com/index.php/inet.
 * @type {Array<{ nama: string, feed: string }>}
 */
const FEED_TECH = [
  { nama: 'Antara Tekno', feed: 'https://www.antaranews.com/rss/tekno.xml' },
  { nama: 'DetikInet', feed: 'https://rss.detik.com/index.php/inet' },
  { nama: 'CNN Indonesia Teknologi', feed: 'https://www.cnnindonesia.com/teknologi/rss' },
];

/**
 * Sumber esports: feed esports khusus (mis. Duniaku/Detik) sering nonaktif,
 * jadi dipakai feed teknologi umum yang rutin menulis berita game, lalu
 * disaring dengan KATA_ESPORTS.
 * @type {Array<{ nama: string, feed: string }>}
 */
const FEED_ESPORTS = [
  { nama: 'Antara Tekno', feed: 'https://www.antaranews.com/rss/tekno.xml' },
  { nama: 'DetikInet', feed: 'https://rss.detik.com/index.php/inet' },
  { nama: 'CNN Indonesia Teknologi', feed: 'https://www.cnnindonesia.com/teknologi/rss' },
];

/** Kata kunci penanda berita esports/game di judul atau ringkasan. @type {string[]} */
export const KATA_ESPORTS = [
  'esport', 'e-sport', 'game', 'gaming', 'gamer', 'turnamen', 'mobile legends', 'mlbb',
  'pubg', 'valorant', 'dota', 'free fire', 'genshin', 'roblox', 'minecraft', 'league of legends',
];

/**
 * Feed hiburan/showbiz resmi; urutan array = urutan fallback.
 * @type {Array<{ nama: string, feed: string }>}
 */
const FEED_HIBURAN = [
  { nama: 'Antara Hiburan', feed: 'https://www.antaranews.com/rss/hiburan.xml' },
  { nama: 'DetikHot', feed: 'https://rss.detik.com/index.php/hot' },
  { nama: 'CNN Indonesia Hiburan', feed: 'https://www.cnnindonesia.com/hiburan/rss' },
];

/**
 * Bank berita daerah: bureau daerah Antara dengan RSS resmi
 * https://<kota>.antaranews.com/rss/<kota>-terkini.xml (jogja) atau
 * /rss/terkini.xml (kota lain), semuanya XML valid.
 * @type {Record<string, { nama: string, layanan: string, feed: string }>}
 */
export const BANK_DAERAH = {
  jogja: { nama: 'Jogja', layanan: 'Antara Jogja', feed: 'https://jogja.antaranews.com/rss/jogja-terkini.xml' },
  surabaya: { nama: 'Surabaya', layanan: 'Antara Jatim', feed: 'https://surabaya.antaranews.com/rss/terkini.xml' },
  medan: { nama: 'Medan', layanan: 'Antara Sumut', feed: 'https://medan.antaranews.com/rss/terkini.xml' },
  makassar: { nama: 'Makassar', layanan: 'Antara Sulsel', feed: 'https://makassar.antaranews.com/rss/terkini.xml' },
  semarang: { nama: 'Semarang', layanan: 'Antara Jateng', feed: 'https://semarang.antaranews.com/rss/terkini.xml' },
  bandung: { nama: 'Bandung', layanan: 'Antara Jabar', feed: 'https://bandung.antaranews.com/rss/terkini.xml' },
};

/** @type {Record<string, string>} */
const ALIAS_DAERAH = {
  yogyakarta: 'jogja', jogjakarta: 'jogja', diy: 'jogja',
  jatim: 'surabaya', sumut: 'medan', sulsel: 'makassar',
  jateng: 'semarang', jabar: 'bandung',
};

/**
 * Pengumuman pemerintah: feed resmi Setkab RI (WordPress) + cadangan Google
 * News dengan filter situs resmi .go.id.
 * @type {Array<{ nama: string, feed: string }>}
 */
const FEED_GOV = [
  { nama: 'Sekretariat Kabinet RI', feed: 'https://setkab.go.id/feed/' },
  {
    nama: 'Google News kanal go.id',
    feed: 'https://news.google.com/rss/search?q=site%3Ago.id+pengumuman&hl=id&gl=ID&ceid=ID:id',
  },
];

/** Feed RSS turnbackhoax.id (WordPress) untuk cek fakta. */
export const TURNBACKHOAX_FEED = 'https://turnbackhoax.id/feed/';

/** API resmi Wayback Machine (JSON). */
export const WAYBACK_API = 'https://archive.org/wayback/available';

/** Disclaimer wajib hasil cek fakta. */
export const DISCLAIMER_CEK_FAKTA = 'Cek fakta di atas diambil otomatis dari judul turnbackhoax.id; selalu cek ke sumber resmi (cekfakta.com).';

/**
 * @typedef {Object} ItemBerita
 * @property {string} judul Judul artikel (maks 300 karakter).
 * @property {string} ringkas Ringkasan dari description (maks 300 karakter).
 * @property {string} tanggal Tanggal terbit "dd-mm-yyyy HH.mm" WIB (string mentah bila tak terbaca).
 * @property {string} link URL artikel.
 */

/**
 * @typedef {Object} HasilBerita
 * @property {string} sumber Kunci sumber atau kategori.
 * @property {string} nama Nama layanan sumber yang berhasil diambil.
 * @property {number} jumlah Jumlah item pada daftar.
 * @property {ItemBerita[]} daftar Daftar berita.
 * @property {string} teks Teks siap kirim ke WhatsApp.
 */

/** @param {string} nama @returns {string} */
const salahLayanan = (nama) => `Layanan ${nama} sedang tidak bisa dihubungi, coba lagi nanti.`;

/** @param {unknown} [opts] @returns {Record<string, any>} */
function opsi(opts) {
  return opts && typeof opts === 'object' ? /** @type {Record<string, any>} */ (opts) : {};
}

/** Jumlah item: default JUMLAH_BAWAAN, dipatok 1-MAX_ITEM. @param {unknown} [nilai] @returns {number} */
function cekJumlah(nilai) {
  if (nilai == null || nilai === '') return JUMLAH_BAWAAN;
  const n = Number(nilai);
  if (!Number.isFinite(n)) return JUMLAH_BAWAAN;
  return Math.min(MAX_ITEM, Math.max(1, Math.round(n)));
}

/** @typedef {(url: string, init?: any) => Promise<any>} FetchFungsi */

/** Siapkan fungsi fetch + init: fetchImpl dari opsi, atau fetch bawaan dengan timeout 10 detik. @param {Record<string, any>} o @returns {{ impl: FetchFungsi, init: Record<string, any> | undefined }} */
function siapFetch(o) {
  const impl = o.fetchImpl ?? globalThis.fetch;
  if (typeof impl !== 'function') throw new Error('Fungsi fetch tidak tersedia di lingkungan ini.');
  const init = o.fetchImpl == null && typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout === 'function'
    ? { signal: AbortSignal.timeout(10_000) }
    : undefined;
  return { impl: /** @type {FetchFungsi} */ (impl), init };
}

/** Baca body sebagai teks; body kosong atau gagal baca dianggap layanan rusak. @param {any} res @param {string} nama @returns {Promise<string>} */
async function bacaTeks(res, nama) {
  if (res && typeof res.text === 'function') {
    try {
      const teks = await res.text();
      if (typeof teks === 'string' && teks.length > 0) return teks;
    } catch {
      // jatuh ke error layanan di bawah
    }
  }
  throw new Error(salahLayanan(nama));
}

/** Baca body sebagai JSON lewat res.json() atau parse manual dari text(). @param {any} res @param {string} nama @returns {Promise<any>} */
async function bacaJson(res, nama) {
  if (res && typeof res.json === 'function') {
    try {
      return await res.json();
    } catch {
      // coba lewat text()
    }
  }
  try {
    return JSON.parse(await bacaTeks(res, nama));
  } catch {
    throw new Error(salahLayanan(nama));
  }
}

/** GET satu URL + cek status; balikkan response mentah untuk dibaca teks/json. @param {string} url @param {Record<string, any>} o @param {string} nama @returns {Promise<any>} */
async function ambilRes(url, o, nama) {
  const { impl, init } = siapFetch(o);
  let res;
  try {
    res = await impl(url, init);
  } catch {
    throw new Error(salahLayanan(nama));
  }
  if (!res || res.ok === false || Number(res.status) !== 200) throw new Error(salahLayanan(nama));
  return res;
}

/** @param {string} url @param {Record<string, any>} o @param {string} nama @returns {Promise<string>} */
async function ambilTeks(url, o, nama) {
  return bacaTeks(await ambilRes(url, o, nama), nama);
}

/** @param {number} kode @returns {string} */
function amanKode(kode) {
  return Number.isInteger(kode) && kode > 0 && kode <= 0x10ffff ? String.fromCodePoint(kode) : '';
}

/** Decode entitas HTML (dua lintasan untuk &amp;lt; dsb.). @param {string} teks @returns {string} */
function decodeEntitas(teks) {
  let out = teks;
  for (let i = 0; i < 2; i++) {
    out = out
      .replace(/&nbsp;/gi, ' ')
      .replace(/&amp;/g, '&')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"')
      .replace(/&#39;|&apos;/g, "'")
      .replace(/&hellip;/gi, '…')
      .replace(/&#x([0-9a-f]+);/gi, (_, h) => amanKode(parseInt(h, 16)))
      .replace(/&#(\d+);/g, (_, d) => amanKode(Number(d)));
  }
  return out;
}

const REGEX_TAG = /<\/?[a-zA-Z][^>]*>/g;

/** Bersihkan CDATA, tag HTML, dan entitas dari isi tag RSS. @param {unknown} teks @returns {string} */
function bersih(teks) {
  const cdata = String(teks ?? '')
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/<(script|style)[^>]*>[\s\S]*?<\/\1\s*>/gi, '')
    .replace(REGEX_TAG, ' ')
    .replace(/\s+/g, ' ');
  return decodeEntitas(cdata).replace(REGEX_TAG, ' ').replace(/\s+/g, ' ').trim();
}

/** @param {string} isi @param {string} tag @returns {string} */
function ambilTag(isi, tag) {
  const m = new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)</${tag}>`, 'i').exec(isi);
  return m ? m[1] : '';
}

/** @param {unknown} teks @param {number} maks @returns {string} */
function potong(teks, maks) {
  const t = String(teks ?? '').trim();
  return t.length <= maks ? t : `${t.slice(0, maks - 1)}…`;
}

/** PubDate RSS jadi "dd-mm-yyyy HH.mm" WIB; bila tak terbaca, kembalikan apa adanya. @param {unknown} rfc @returns {string} */
function formatTanggal(rfc) {
  const s = String(rfc ?? '').trim();
  if (!s) return '';
  const t = Date.parse(s);
  if (!Number.isFinite(t)) return s;
  const iso = new Date(t + WIB_MS).toISOString();
  return `${iso.slice(8, 10)}-${iso.slice(5, 7)}-${iso.slice(0, 4)} ${iso.slice(11, 16).replace(':', '.')}`;
}

/** @param {string} isi @returns {ItemBerita} */
function buahItem(isi) {
  return {
    judul: potong(bersih(ambilTag(isi, 'title')), MAKS_KARAKTER),
    ringkas: potong(bersih(ambilTag(isi, 'description')), MAKS_KARAKTER),
    tanggal: formatTanggal(ambilTag(isi, 'pubDate')),
    link: potong(bersih(ambilTag(isi, 'link')), MAKS_LINK),
  };
}

/**
 * Parser RSS 2.0 murni operasi string: pecah per <item>, ambil title, pubDate,
 * description, dan link. Bila tidak ada <item>, hasilnya array kosong.
 * @param {unknown} xml
 * @returns {ItemBerita[]}
 */
export function parseRss(xml) {
  const bagian = String(xml ?? '').split(/<item[\s>]/i).slice(1);
  return bagian.map((b) => buahItem(b.split(/<\/item>/i)[0]));
}

/** Ambil satu feed RSS; feed tanpa <item> dianggap layanan rusak. @param {{ nama: string, feed: string }} sumber @param {Record<string, any>} o @returns {Promise<ItemBerita[]>} */
async function ambilFeed(sumber, o) {
  const daftar = parseRss(await ambilTeks(sumber.feed, o, sumber.nama));
  if (daftar.length === 0) throw new Error(salahLayanan(sumber.nama));
  return daftar;
}

/** Coba tiap feed sesuai urutan bank; feed pertama yang hidup dipakai. @param {Array<{ nama: string, feed: string }>} bank @param {Record<string, any>} o @returns {Promise<{ nama: string, daftar: ItemBerita[] }>} */
async function ambilFallback(bank, o) {
  /** @type {Error|undefined} */
  let terakhir;
  for (const sumber of bank) {
    try {
      return { nama: sumber.nama, daftar: await ambilFeed(sumber, o) };
    } catch (e) {
      terakhir = /** @type {Error} */ (e);
    }
  }
  throw terakhir ?? new Error(salahLayanan(bank[0]?.nama ?? 'Berita'));
}

/** Susun teks WhatsApp: header + daftar item dengan bullet ◉. @param {string} judul @param {string} sumberInfo @param {ItemBerita[]} daftar @param {string} [catatan] @returns {string} */
function formatTeks(judul, sumberInfo, daftar, catatan) {
  const blok = daftar.length === 0
    ? [`◉ ${catatan ?? 'Belum ada berita yang bisa diambil saat ini.'}`]
    : daftar.map((it, i) => [
      `◉ ${i + 1}. *${it.judul}*`,
      ...(it.ringkas ? [`   ${it.ringkas}`] : []),
      ...(it.tanggal ? [`   ${it.tanggal}`] : []),
      ...(it.link ? [`   ${it.link}`] : []),
    ].join('\n'));
  return [
    `📰 *${judul}*`,
    `◉ Sumber : ${sumberInfo}`,
    ...(daftar.length > 0 && catatan ? ['', `◉ ${catatan}`] : []),
    '',
    ...blok,
  ].join('\n');
}

/** @param {string} sumber @param {string} nama @param {string} judul @param {ItemBerita[]} daftar @param {string} [catatan] @returns {HasilBerita} */
function paketHasil(sumber, nama, judul, daftar, catatan) {
  return {
    sumber, nama, jumlah: daftar.length, daftar,
    teks: formatTeks(judul, nama, daftar, catatan),
  };
}

/**
 * Berita terkini dari satu sumber RSS nasional (default antara).
 * @param {unknown} [sumber] Kunci sumber: antara, kompas, detik, cnn, tempo.
 * @param {{ jumlah?: unknown, fetchImpl?: unknown }} [opts]
 * @returns {Promise<HasilBerita>}
 */
export async function beritaTerbaru(sumber, opts) {
  let o = opsi(opts);
  if (sumber != null && typeof sumber === 'object') {
    o = { .../** @type {Record<string, any>} */ (sumber), ...o };
    sumber = undefined;
  }
  const k = String(sumber ?? '').trim().toLowerCase() || 'antara';
  const kunci = ALIAS_SUMBER[k] ?? k;
  const bank = /** @type {Record<string, any>} */ (BANK_SUMBER)[kunci];
  if (!bank) {
    throw new Error(`Sumber "${String(sumber ?? '').trim()}" tidak dikenal. Pilihan: ${Object.keys(BANK_SUMBER).join(', ')}.`);
  }
  const daftar = (await ambilFeed(bank, o)).slice(0, cekJumlah(o.jumlah));
  return paketHasil(kunci, bank.nama, 'Berita Terkini', daftar);
}

/**
 * Berita teknologi & gawai dari feed tech resmi (fallback antar-sumber).
 * @param {{ jumlah?: unknown, fetchImpl?: unknown }} [opts]
 * @returns {Promise<HasilBerita>}
 */
export async function beritaTech(opts) {
  const o = opsi(opts);
  const { nama, daftar } = await ambilFallback(FEED_TECH, o);
  return paketHasil('teknologi', nama, 'Berita Teknologi & Gawai', daftar.slice(0, cekJumlah(o.jumlah)));
}

/** @param {ItemBerita} it @returns {boolean} */
function cocokEsports(it) {
  const gabung = `${it.judul} ${it.ringkas}`.toLowerCase();
  return KATA_ESPORTS.some((kata) => gabung.includes(kata));
}

/**
 * Berita esports: feed teknologi umum disaring kata kunci game. Bila tidak
 * ada yang cocok, daftar kosong (bukan error) dengan catatan di teks.
 * @param {{ jumlah?: unknown, fetchImpl?: unknown }} [opts]
 * @returns {Promise<HasilBerita>}
 */
export async function beritaEsports(opts) {
  const o = opsi(opts);
  const { nama, daftar } = await ambilFallback(FEED_ESPORTS, o);
  const cocok = daftar.filter(cocokEsports).slice(0, cekJumlah(o.jumlah));
  return paketHasil('esports', nama, 'Berita Esports & Game', cocok,
    'Hasil saringan kata kunci game dari feed teknologi umum; judul di luar topik bisa terlewat.');
}

/**
 * Berita daerah dari bureau Antara sesuai kota (default jogja).
 * @param {unknown} [kota] jogja, surabaya, medan, makassar, semarang, bandung.
 * @param {{ jumlah?: unknown, fetchImpl?: unknown }} [opts]
 * @returns {Promise<HasilBerita>}
 */
export async function beritaDaerah(kota, opts) {
  let o = opsi(opts);
  if (kota != null && typeof kota === 'object') {
    o = { .../** @type {Record<string, any>} */ (kota), ...o };
    kota = undefined;
  }
  const k = String(kota ?? '').trim().toLowerCase() || 'jogja';
  const kunci = ALIAS_DAERAH[k] ?? k;
  const bank = /** @type {Record<string, any>} */ (BANK_DAERAH)[kunci];
  if (!bank) {
    throw new Error(`Kota "${String(kota ?? '').trim()}" tidak dikenal. Pilihan: ${Object.keys(BANK_DAERAH).join(', ')}.`);
  }
  const daftar = (await ambilFeed({ nama: bank.layanan, feed: bank.feed }, o)).slice(0, cekJumlah(o.jumlah));
  return paketHasil('daerah', `${bank.layanan} (${bank.nama})`, `Berita Daerah ${bank.nama}`, daftar);
}

/**
 * Pengumuman pemerintah dari kanal resmi (Setkab RI; cadangan Google News
 * dengan filter site:go.id).
 * @param {{ jumlah?: unknown, fetchImpl?: unknown }} [opts]
 * @returns {Promise<HasilBerita>}
 */
export async function pengumumanGov(opts) {
  const o = opsi(opts);
  const { nama, daftar } = await ambilFallback(FEED_GOV, o);
  return paketHasil('pemerintah', nama, 'Pengumuman Pemerintah', daftar.slice(0, cekJumlah(o.jumlah)),
    'Ringkasan dari kanal resmi pemerintah; periksa situs terkait untuk dokumen asli.');
}

/**
 * Berita hiburan & showbiz dari feed showbiz resmi (fallback antar-sumber).
 * @param {{ jumlah?: unknown, fetchImpl?: unknown }} [opts]
 * @returns {Promise<HasilBerita>}
 */
export async function beritaHiburan(opts) {
  const o = opsi(opts);
  const { nama, daftar } = await ambilFallback(FEED_HIBURAN, o);
  return paketHasil('hiburan', nama, 'Berita Hiburan & Showbiz', daftar.slice(0, cekJumlah(o.jumlah)));
}

/** Label cek fakta dari judul: tanda kurung ([SALAH]/[Benar]) atau kata kunci hoax/fakta. @param {string} judul @returns {string} */
function labelCekFakta(judul) {
  const kurung = /\[([^\]]{2,24})\]/.exec(judul);
  if (kurung) return kurung[1].trim().toUpperCase();
  const t = judul.toLowerCase();
  if (/\bhoax|hoaks|salah|menyesatkan/.test(t)) return 'HOAKS';
  if (/\bbenar|fakta|sesuai/.test(t)) return 'FAKTA';
  return 'PERLU DICEK';
}

/** @param {string} kata @param {Array<ItemBerita & { label: string }>} daftar @returns {string} */
function formatCekFakta(kata, daftar) {
  const kepala = [`🔎 *Cek Fakta "${kata}"*`, '◉ Sumber : turnbackhoax.id (cekfakta.com)'];
  if (daftar.length === 0) {
    return [
      ...kepala, '',
      '◉ Tidak ada artikel cek fakta yang cocok dengan kata kunci ini di feed terbaru.',
      '', `_${DISCLAIMER_CEK_FAKTA}_`,
    ].join('\n');
  }
  const blok = daftar.map((it, i) => [
    `◉ ${i + 1}. *${it.judul.replace(/^\s*\[[^\]]+\]\s*/, '')}* (label: ${it.label})`,
    ...(it.ringkas ? [`   ${it.ringkas}`] : []),
    ...(it.tanggal ? [`   ${it.tanggal}`] : []),
    ...(it.link ? [`   ${it.link}`] : []),
  ].join('\n'));
  return [...kepala, `◉ Cocok : ${daftar.length} artikel`, '', ...blok, '', `_${DISCLAIMER_CEK_FAKTA}_`].join('\n');
}

/**
 * Cek fakta / hoax: cari artikel turnbackhoax.id yang judul atau ringkasannya
 * memuat kata kunci, lengkap dengan label (SALAH/FAKTA/dll) dari judul.
 * Bukan putusan akhir; disclaimer mengarah ke cekfakta.com.
 * @param {unknown} kataKunci
 * @param {{ jumlah?: unknown, fetchImpl?: unknown }} [opts]
 * @returns {Promise<{ kataKunci: string, sumber: string, jumlah: number, daftar: Array<ItemBerita & { label: string }>, teks: string, disclaimer: string }>}
 */
export async function cekFakta(kataKunci, opts) {
  const o = opsi(opts);
  const kata = String(kataKunci ?? '').trim();
  if (!kata) throw new Error('Kata kunci wajib diisi. Contoh: cekfakta vaksin.');
  const daftar = parseRss(await ambilTeks(TURNBACKHOAX_FEED, o, 'Turnbackhoax'));
  if (daftar.length === 0) throw new Error(salahLayanan('Turnbackhoax'));
  const kataKecil = kata.toLowerCase();
  const cocok = daftar
    .filter((it) => `${it.judul} ${it.ringkas}`.toLowerCase().includes(kataKecil))
    .slice(0, cekJumlah(o.jumlah))
    .map((it) => ({ ...it, label: labelCekFakta(it.judul) }));
  return {
    kataKunci: kata, sumber: 'turnbackhoax', jumlah: cocok.length, daftar: cocok,
    teks: formatCekFakta(kata, cocok), disclaimer: DISCLAIMER_CEK_FAKTA,
  };
}

/** Stempel Wayback "yyyymmddhhmmss" jadi "yyyy-mm-dd HH.mm"; bila lain bentuk, apa adanya. @param {unknown} stempel @returns {string} */
function formatStempel(stempel) {
  const s = String(stempel ?? '').trim();
  const m = /^(\d{4})(\d{2})(\d{2})(\d{2})?(\d{2})?/.exec(s);
  if (!m) return s;
  return `${m[1]}-${m[2]}-${m[3]} ${m[4] ?? '00'}.${m[5] ?? '00'}`;
}

/**
 * Cari snapshot terdekat sebuah URL di Wayback Machine lewat API
 * archive.org/wayback/available. Tidak ada arsip bukan error: tersedia false.
 * @param {unknown} url
 * @param {{ fetchImpl?: unknown }} [opts]
 * @returns {Promise<{ url: string, tersedia: boolean, arsip: string | null, timestamp: string | null, status: string | null, waktu: string, teks: string }>}
 */
export async function waybackCari(url, opts) {
  const o = opsi(opts);
  const asal = String(url ?? '').trim();
  if (!asal) throw new Error('URL wajib diisi. Contoh: wayback example.com.');
  const target = /^https?:\/\//i.test(asal) ? asal : `https://${asal}`;
  const api = `${WAYBACK_API}?url=${encodeURIComponent(target)}`;
  const data = await bacaJson(await ambilRes(api, o, 'Wayback Machine'), 'Wayback Machine');
  if (!data || typeof data !== 'object') throw new Error(salahLayanan('Wayback Machine'));
  const terdekat = /** @type {Record<string, any>} */ (data)?.archived_snapshots?.closest;
  if (!terdekat?.url) {
    return {
      url: target, tersedia: false, arsip: null, timestamp: null, status: null, waktu: '',
      teks: ['🕰️ *Arsip Wayback Machine*', `◉ URL : ${target}`, '', '◉ Belum ada arsip tersimpan untuk URL ini.'].join('\n'),
    };
  }
  const waktu = formatStempel(terdekat.timestamp);
  return {
    url: target,
    tersedia: true,
    arsip: String(terdekat.url),
    timestamp: String(terdekat.timestamp ?? ''),
    status: terdekat.status != null ? String(terdekat.status) : null,
    waktu,
    teks: [
      '🕰️ *Arsip Wayback Machine*',
      `◉ URL : ${target}`,
      `◉ Arsip : ${terdekat.url}`,
      `◉ Waktu : ${waktu}`,
      ...(terdekat.status != null ? [`◉ Status : ${terdekat.status}`] : []),
    ].join('\n'),
  };
}
