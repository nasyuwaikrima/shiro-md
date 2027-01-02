// Fitur utilitas API jaringan ringan (tanpa dependensi tambahan): voice note
// TTS dari URL Google Translate tak resmi (pure URL builder, command mengirim
// sebagai audio/ptt), terjemahan otomatis MyMemory, kamus KBBI Kemdikbud,
// jadwal golden hour fotografi (sunrise-sunset.org), dan panduan pasang surut
// air laut Indonesia (bank statis + opsi endpoint kustom).
// Semua fungsi jaringan menerima opsi { fetchImpl } supaya test bisa inject
// mock tanpa jaringan nyata; fetch bawaan memakai AbortSignal.timeout(10.000).
// Parser HTML/JSON murni operasi string (regex/split).

const WIB_MS = 7 * 3_600_000;

/** Batas panjang teks TTS. */
export const TTS_MAKS_KARAKTER = 500;

/** Batas panjang teks terjemahan (dipotong otomatis). */
export const TERJEMAH_MAKS_KARAKTER = 1000;

/** Panjang jendela golden hour (menit) sejak terbit / sebelum tenggelam. */
export const GOLDEN_MENIT = 60;

/**
 * Disclaimer pasang surut: arahkan ke data resmi Geospatial/BMKG.
 * @type {string}
 */
export const DISCLAIMER_PASANG_SURUT =
  'Data resmi tinggi muka laut: Badan Informasi Geospasial (tides.big.go.id) dan BMKG. Panduan di atas pola umum perairan Indonesia, bukan prediksi untuk titik lokasi tertentu.';

/** URL dasar API TTS Google Translate tak resmi (client tw-ob). */
export const TTS_API = 'https://translate.google.com/translate_tts';

/** URL dasar API MyMemory Translate (JSON, tanpa API key). */
export const TERJEMAH_API = 'https://api.mymemory.translated.net/get';

/** URL dasar KBBI Kemdikbud (HTML). */
export const KBBI_BASE = 'https://kbbi.kemdikbud.go.id/entri';

/** URL dasar API sunrise-sunset.org (JSON, waktu UTC bila formatted=0). */
export const SUNRISE_API = 'https://api.sunrise-sunset.org/json';

/**
 * Bank bahasa umum TTS Google Translate (kode Google, bukan ISO penuh).
 * @type {Record<string, { nama: string }>}
 */
export const BANK_BAHASA_TTS = {
  id: { nama: 'Indonesia' },
  en: { nama: 'Inggris' },
  ja: { nama: 'Jepang' },
  ar: { nama: 'Arab' },
  su: { nama: 'Sunda' },
  jv: { nama: 'Jawa' },
  ms: { nama: 'Melayu' },
  ko: { nama: 'Korea' },
  'zh-CN': { nama: 'Mandarin (Sederhana)' },
  th: { nama: 'Thai' },
  hi: { nama: 'Hindi' },
  de: { nama: 'Jerman' },
  fr: { nama: 'Prancis' },
  es: { nama: 'Spanyol' },
  it: { nama: 'Italia' },
  nl: { nama: 'Belanda' },
  pt: { nama: 'Portugis' },
  ru: { nama: 'Rusia' },
};

/** @type {Record<string, string>} Alias umum bahasa TTS. */
const ALIAS_TTS = {
  indonesia: 'id', english: 'en', inggris: 'en', jepang: 'ja', japan: 'ja',
  arab: 'ar', sunda: 'su', jawa: 'jv', melayu: 'ms', korea: 'ko',
  mandarin: 'zh-CN', cina: 'zh-CN', china: 'zh-CN', zh: 'zh-CN', cn: 'zh-CN',
  thai: 'th', hindi: 'hi', jerman: 'de', german: 'de', prancis: 'fr',
  france: 'fr', spanyol: 'es', italia: 'it', belanda: 'nl', rusia: 'ru',
  portugis: 'pt',
};

/**
 * Bank bahasa target terjemahan MyMemory (langpair kanan).
 * @type {Record<string, { nama: string }>}
 */
export const BANK_BAHASA_TERJEMAH = {
  id: { nama: 'Indonesia' },
  en: { nama: 'Inggris' },
  ja: { nama: 'Jepang' },
  ar: { nama: 'Arab' },
  ko: { nama: 'Korea' },
  zh: { nama: 'Mandarin' },
  ms: { nama: 'Melayu' },
  jv: { nama: 'Jawa' },
  su: { nama: 'Sunda' },
  th: { nama: 'Thai' },
  hi: { nama: 'Hindi' },
  vi: { nama: 'Vietnam' },
  tl: { nama: 'Filipina' },
  de: { nama: 'Jerman' },
  fr: { nama: 'Prancis' },
  es: { nama: 'Spanyol' },
  it: { nama: 'Italia' },
  nl: { nama: 'Belanda' },
  pt: { nama: 'Portugis' },
  ru: { nama: 'Rusia' },
};

/**
 * Panduan pola pasang surut perairan Indonesia (bank statis; tidak ada API
 * publik sederhana yang gratis dan tanpa kunci).
 * @type {string[]}
 */
export const POLA_PASANG_SURUT = [
  'Mayoritas perairan Indonesia memakai tipe campuran mendekati harang tunggal (dominan harian): pasang dan surut masing-masing umumnya 2 kali sehari dengan tinggi tidak selalu sama.',
  'Satu siklus penuh rata-rata ±12 jam 25 menit, jadi jadwal pasang bergeser ±50 menit lebih lambat setiap hari.',
  'Pasang tertinggi (pasang purnama/spring tide) terjadi sekitar purnama dan bulan baru; pasang terendah (pasang mati/neap tide) sekitar kuartal pertama dan ketiga.',
];

/**
 * Amplitudo pasang surut umum menurut perairan (pola umum, bukan data titik).
 * @type {string[]}
 */
export const AMPLITUDO_PASANG = [
  'Laut Jawa: umumnya ±0,8-1,5 m.',
  'Selat sempit dan pesisir timur Sumatra: bisa lebih besar dari 2 m saat pasang purnama.',
  'Perairan timur Indonesia dan laut dalam lepas pantai: amplitudo cenderung lebih kecil.',
  'Teluk dan muara dangkal: pasang bisa diredam atau justru diperbesar bentuk pantai.',
];

/**
 * Tabel faktor yang memengaruhi tinggi pasang surut.
 * @type {Array<{ kondisi: string, efek: string }>}
 */
export const FAKTOR_PASANG = [
  { kondisi: 'Bulan purnama / bulan baru', efek: 'Pasang purnama (spring tide): pasang tertinggi dan surut terendah; puncaknya biasanya ±1-2 hari setelah fase bulan.' },
  { kondisi: 'Kuartal pertama / ketiga', efek: 'Pasang mati (neap tide): selisih pasang-surut paling kecil dalam sebulan.' },
  { kondisi: 'Angin kencang & musim', efek: 'Angin barat/timur menaikkan atau menurunkan muka laut ±0,2-0,5 m di atas/bawah prediksi astronomi.' },
  { kondisi: 'Tekanan udara rendah (badai)', efek: 'Muka laut naik (storm surge), terutama pesisir utara Jawa dan timur Sumatra.' },
  { kondisi: 'Bentuk pantai & teluk dangkal', efek: 'Amplitudo diperbesar (konvergensi teluk) atau diredam (teluk terbuka lebar).' },
];

/** Tips foto golden hour. @type {string[]} */
export const TIPS_GOLDEN_HOUR = [
  'Datang 30 menit sebelum jendela mulai; cahaya terbaik sering hanya 15-20 menit.',
  'Potret lawan cahaya (backlight) untuk outline hangat, atau posisi matahari di samping untuk bayangan panjang.',
  'Foto siluet di pantai/bukit saat matahari hampir tenggelam; kunci eksposur di langit.',
  'Langit berawan tipis justru bagus: awan memantulkan warna jingga dan meredam kontras.',
];

/** @param {string} nama @returns {string} */
const salahLayanan = (nama) => `Layanan ${nama} sedang tidak bisa dihubungi, coba lagi nanti.`;

/** @param {unknown} [opts] @returns {Record<string, any>} */
function opsi(opts) {
  return opts && typeof opts === 'object' ? /** @type {Record<string, any>} */ (opts) : {};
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
      .replace(/&#x([0-9a-f]+);/gi, (_, h) => amanKode(parseInt(h, 16)))
      .replace(/&#(\d+);/g, (_, d) => amanKode(Number(d)));
  }
  return out;
}

const REGEX_TAG = /<\/?[a-zA-Z][^>]*>/g;

/** Buang tag HTML, script/style, dan entitas dari potongan HTML. @param {unknown} teks @returns {string} */
function bersihHtml(teks) {
  const murni = String(teks ?? '')
    .replace(/<(script|style)[^>]*>[\s\S]*?<\/\1\s*>/gi, '')
    .replace(REGEX_TAG, ' ');
  return decodeEntitas(murni).replace(REGEX_TAG, ' ').replace(/\s+/g, ' ').trim();
}

/** @param {unknown} teks @param {number} maks @returns {string} */
function potong(teks, maks) {
  const t = String(teks ?? '').trim();
  return t.length <= maks ? t : `${t.slice(0, maks - 1)}…`;
}

/** Validasi latitude/longitude; balikkan pasangan angka siap pakai. @param {unknown} lat @param {unknown} lon @returns {{ lat: number, lon: number }} */
function cekKoordinat(lat, lon) {
  const la = Number(lat);
  const lo = Number(lon);
  if (!Number.isFinite(la) || la < -90 || la > 90) throw new Error('Latitude harus angka -90 sampai 90. Contoh: -6.2 (Jakarta).');
  if (!Number.isFinite(lo) || lo < -180 || lo > 180) throw new Error('Longitude harus angka -180 sampai 180. Contoh: 106.816 (Jakarta).');
  return { lat: la, lon: lo };
}

/** @param {number} menit @returns {string} */
function keTeksJam(menit) {
  const n = ((Math.round(menit) % 1440) + 1440) % 1440;
  return `${String(Math.floor(n / 60)).padStart(2, '0')}.${String(n % 60).padStart(2, '0')}`;
}

// --- #20 text-to-speech (voice note) ---

/**
 * Cari kode bahasa TTS: kode bank, alias umum, atau kode 2 huruf apa pun.
 * @param {unknown} bahasa
 * @returns {{ kode: string, nama: string }}
 */
function resolveBahasaTts(bahasa) {
  const mentah = String(bahasa ?? '').trim();
  if (!mentah) return { kode: 'id', nama: 'Indonesia' };
  const k = mentah.toLowerCase();
  const alias = ALIAS_TTS[k];
  if (alias) return { kode: alias, nama: BANK_BAHASA_TTS[alias].nama };
  const cocok = Object.keys(BANK_BAHASA_TTS).find((kode) => kode.toLowerCase() === k);
  if (cocok) return { kode: cocok, nama: BANK_BAHASA_TTS[cocok].nama };
  throw new Error(`Bahasa "${mentah}" tidak dikenal. Pilihan: ${Object.keys(BANK_BAHASA_TTS).join(', ')}.`);
}

/**
 * Bangun URL voice note TTS Google Translate (endpoint tak resmi, client
 * tw-ob). Murni operasi string — tidak ada fetch; command mengirim URL ini
 * sebagai audio/ptt. Teks divalidasi 1-500 karakter.
 * @param {unknown} teks Teks yang mau diucapkan (1-500 karakter).
 * @param {{ bahasa?: unknown, fetchImpl?: unknown }} [opts] bahasa: kode bank BANK_BAHASA_TTS (default "id").
 * @returns {{ url: string, teks: string, bahasa: string, nama: string, karakter: number, maks: number, catatan: string }}
 */
export function ttsUrl(teks, opts) {
  const o = opsi(opts);
  const isi = String(teks ?? '').trim();
  if (!isi) throw new Error(`Teks wajib diisi (1-${TTS_MAKS_KARAKTER} karakter). Contoh: tts selamat pagi.`);
  if (isi.length > TTS_MAKS_KARAKTER) throw new Error(`Teks maksimal ${TTS_MAKS_KARAKTER} karakter untuk voice note TTS; saat ini ${isi.length} karakter.`);
  const { kode, nama } = resolveBahasaTts(o.bahasa);
  const url = `${TTS_API}?ie=UTF-8&q=${encodeURIComponent(isi)}&tl=${kode}&client=tw-ob`;
  return {
    url,
    teks: isi,
    bahasa: kode,
    nama,
    karakter: isi.length,
    maks: TTS_MAKS_KARAKTER,
    catatan: 'URL siap dikirim sebagai voice note (ptt/audio); hasil MP3 dari Google Translate TTS.',
  };
}

/**
 * Daftar bahasa TTS yang didukung command (id, en, ja, ar, su, jv, dan lainnya).
 * @param {{ fetchImpl?: unknown }} [opts] Tidak ada jaringan; opsi hanya untuk keseragaman tanda tangan.
 * @returns {{ jumlah: number, daftar: Array<{ kode: string, nama: string }>, teks: string }}
 */
export function ttsBahasa(opts) {
  opsi(opts);
  const daftar = Object.entries(BANK_BAHASA_TTS).map(([kode, v]) => ({ kode, nama: v.nama }));
  return {
    jumlah: daftar.length,
    daftar,
    teks: [
      `🗣️ *Bahasa TTS tersedia* (${daftar.length})`,
      ...daftar.map((b) => `◉ ${b.kode} — ${b.nama}`),
      '',
      '_Contoh: tts [bahasa=jv] jenengku iki_.',
    ].join('\n'),
  };
}

// --- #59 auto-translate (MyMemory) ---

/**
 * Normalisasi bahasa target terjemahan: kode bank, alias TTS, atau 2 huruf.
 * @param {unknown} target
 * @returns {{ kode: string, nama: string }}
 */
function resolveTarget(target) {
  const mentah = String(target ?? '').trim();
  if (!mentah) return { kode: 'id', nama: 'Indonesia' };
  const k = mentah.toLowerCase();
  const alias = ALIAS_TTS[k];
  if (alias) return { kode: alias, nama: BANK_BAHASA_TERJEMAH[alias]?.nama ?? alias };
  const cocok = Object.keys(BANK_BAHASA_TERJEMAH).find((kode) => kode.toLowerCase() === k);
  if (cocok) return { kode: cocok, nama: BANK_BAHASA_TERJEMAH[cocok].nama };
  if (/^[a-z]{2,3}(-[a-z0-9]{2,8})?$/i.test(mentah)) return { kode: k, nama: k.toUpperCase() };
  throw new Error(`Bahasa target "${mentah}" tidak dikenal. Pilihan: ${Object.keys(BANK_BAHASA_TERJEMAH).join(', ')}.`);
}

/**
 * Terjemah teks dengan deteksi bahasa otomatis via MyMemory
 * (api.mymemory.translated.net, JSON tanpa API key). Teks dipotong 1000
 * karakter; kualitas terjemahan (match) ikut dilaporkan bila tersedia.
 * @param {unknown} teks Teks sumber (maks 1000 karakter, lebih dipotong).
 * @param {unknown} [target] Kode bahasa tujuan (default "id").
 * @param {{ fetchImpl?: unknown }} [opts]
 * @returns {Promise<{ asal: string, target: string, namaTarget: string, hasil: string, kecocokan: number | null, karakter: number, sumber: string, catatan: string, teks: string }>}
 */
export async function terjemahTeks(teks, target, opts) {
  const o = opsi(opts);
  const isi = potong(teks, TERJEMAH_MAKS_KARAKTER);
  if (!isi) throw new Error('Teks yang mau diterjemahkan wajib diisi. Contoh: terjemah Good morning.');
  const { kode, nama } = resolveTarget(target);
  const api = `${TERJEMAH_API}?q=${encodeURIComponent(isi)}&langpair=auto|${encodeURIComponent(kode)}`;
  const data = await bacaJson(await ambilRes(api, o, 'MyMemory'), 'MyMemory');
  const hasil = String(data?.responseData?.translatedText ?? '').trim();
  if (!hasil || /MYMEMORY WARNING/i.test(hasil)) throw new Error(salahLayanan('MyMemory'));
  const mentah = Number(data?.responseData?.match);
  const kecocokan = Number.isFinite(mentah) && mentah > 0 ? mentah : null;
  return {
    asal: 'auto',
    target: kode,
    namaTarget: nama,
    hasil,
    kecocokan,
    karakter: isi.length,
    sumber: 'MyMemory (api.mymemory.translated.net)',
    catatan: 'Terjemahan mesin otomatis; hasil bisa kurang tepat untuk kalimat panjang atau istilah khusus.',
    teks: [
      '🌐 *Terjemahan (auto-deteksi)*',
      `◉ Asal : auto → ${nama} (${kode})`,
      `◉ Hasil : *${hasil}*`,
      ...(kecocokan != null ? [`◉ Kecocokan : ${Math.round(kecocokan * 100)}%`] : []),
      `◉ Sumber : MyMemory (mesin otomatis)`,
      '',
      `_${potong(isi, 300) === isi ? `Teks asal: "${isi}"` : `Teks asal (dipotong): "${potong(isi, 300)}"…`}_`,
    ].join('\n'),
  };
}

// --- #16 kamus KBBI ---

/**
 * Parser HTML KBBI murni regex: ambil entri utama (judul + daftar makna dari
 * penanda <li>, diprioritaskan di dalam wadah #d1). Parser defensif; bila
 * struktur situs berubah → Error dengan pesan jelas.
 * @param {unknown} htmlString HTML halaman entri KBBI.
 * @returns {{ judul: string, makna: string[], entri: string }}
 */
export function kbbiParse(htmlString) {
  const s = String(htmlString ?? '');
  const wadah = /<div[^>]*id=["']d1["'][^>]*>([\s\S]*?)(?=<div[^>]*id=["']d2["']|<\/body>|$)/i.exec(s);
  const ruang = wadah ? wadah[1] : s;
  const judulM = /<h2[^>]*>([\s\S]*?)<\/h2>/i.exec(ruang) ?? /<title[^>]*>([\s\S]*?)<\/title>/i.exec(s);
  const judul = bersihHtml(judulM?.[1] ?? '').replace(/^entri\s*/i, '');
  const blokOl = /<ol[^>]*>([\s\S]*?)<\/ol>/i.exec(ruang);
  const sumberLi = blokOl ? blokOl[1] : ruang;
  const makna = [];
  const re = /<li[^>]*>([\s\S]*?)<\/li>/gi;
  let m;
  while ((m = re.exec(sumberLi)) !== null) {
    const isi = bersihHtml(m[1]);
    if (isi) makna.push(isi);
    if (makna.length >= 10) break;
  }
  if (!judul || makna.length === 0) {
    throw new Error('Struktur situs KBBI berubah, entri tidak bisa dibaca. Coba lagi nanti atau cek langsung di kbbi.kemdikbud.go.id.');
  }
  return { judul, makna, entri: makna[0] };
}

/**
 * Cari definisi kata di KBBI Kemdikbud (HTML, parser regex murni).
 * Kata tidak terdaftar (404) bukan error: dibalas pesan ramah.
 * @param {unknown} kata Kata yang dicari (contoh: "kamus").
 * @param {{ fetchImpl?: unknown }} [opts]
 * @returns {Promise<{ kata: string, ditemukan: boolean, judul?: string, makna?: string[], jumlahMakna?: number, url: string, sumber: string, teks: string }>}
 */
export async function kbbiCari(kata, opts) {
  const o = opsi(opts);
  const isi = String(kata ?? '').trim();
  if (!isi) throw new Error('Kata yang dicari wajib diisi. Contoh: kbbi kamus.');
  const url = `${KBBI_BASE}/${encodeURIComponent(isi)}`;
  const { impl, init } = siapFetch(o);
  let res;
  try {
    res = await impl(url, init);
  } catch {
    throw new Error(salahLayanan('KBBI'));
  }
  if (!res) throw new Error(salahLayanan('KBBI'));
  if (Number(res.status) === 404) {
    return {
      kata: isi, ditemukan: false, url, sumber: 'KBBI Kemdikbud',
      teks: [
        `📖 *KBBI: ${isi}*`,
        '◉ Kata tidak ditemukan di KBBI (atau bukan kata baku).',
        `◉ Coba ejaan lain, atau cek langsung: ${url}`,
      ].join('\n'),
    };
  }
  if (res.ok === false || Number(res.status) !== 200) throw new Error(salahLayanan('KBBI'));
  const html = await bacaTeks(res, 'KBBI');
  if (/Tidak ditemukan kata|id=["']no-entri["']/i.test(html)) {
    return {
      kata: isi, ditemukan: false, url, sumber: 'KBBI Kemdikbud',
      teks: [
        `📖 *KBBI: ${isi}*`,
        '◉ Kata tidak ditemukan di KBBI (atau bukan kata baku).',
        `◉ Coba ejaan lain, atau cek langsung: ${url}`,
      ].join('\n'),
    };
  }
  const hasil = kbbiParse(html);
  return {
    kata: isi,
    ditemukan: true,
    judul: hasil.judul,
    makna: hasil.makna,
    jumlahMakna: hasil.makna.length,
    url,
    sumber: 'KBBI Kemdikbud',
    teks: [
      `📖 *KBBI: ${hasil.judul}*`,
      ...hasil.makna.slice(0, 5).map((mk, i) => `◉ ${i + 1}. ${mk}`),
      ...(hasil.makna.length > 5 ? [`◉ +${hasil.makna.length - 5} makna lainnya`] : []),
      `◉ Sumber : kbbi.kemdikbud.go.id`,
    ].join('\n'),
  };
}

// --- #673 golden hour & foto alam ---

/**
 * Waktu "H:MM:SS AM/PM", "HH:MM[:SS]", atau ISO UTC → menit sejak 00:00 UTC.
 * @param {unknown} nilai
 * @returns {number}
 */
function parseJamUtc(nilai) {
  const s = String(nilai ?? '').trim();
  let m = /T(\d{1,2}):(\d{2})/.exec(s);
  if (m) return Number(m[1]) * 60 + Number(m[2]);
  m = /^(\d{1,2}):(\d{2})(?::(\d{2}))?\s*(AM|PM)$/i.exec(s);
  if (m) {
    let jam = Number(m[1]) % 12;
    if (/PM/i.test(m[4])) jam += 12;
    return jam * 60 + Number(m[2]);
  }
  m = /^(\d{1,2}):(\d{2})/.exec(s);
  if (m) return Number(m[1]) * 60 + Number(m[2]);
  return NaN;
}

/** Menit UTC → menit zona waktu offset jam. @param {number} menitUtc @param {number} tz @returns {number} */
function geserZona(menitUtc, tz) {
  return menitUtc + tz * 60;
}

/**
 * Golden hour pagi & sore untuk koordinat dan tanggal (default hari ini WIB),
 * via API api.sunrise-sunset.org (JSON, waktu UTC dikonversi ke zona lokal).
 * Jendela golden hour: pagi = terbit sampai +60 menit, sore = -60 menit sampai
 * tenggelam. Termasuk tips foto.
 * @param {unknown} lat Latitude -90 sampai 90.
 * @param {unknown} lon Longitude -180 sampai 180.
 * @param {unknown} [tanggal] "YYYY-MM-DD" (default hari ini WIB).
 * @param {{ tzOffset?: unknown, fetchImpl?: unknown }} [opts] tzOffset: jam selisih UTC (default 7 = WIB).
 * @returns {Promise<{ tanggal: string, lat: number, lon: number, zona: string, sunrise: string, sunset: string, goldenPagi: { mulai: string, selesai: string }, goldenSore: { mulai: string, selesai: string }, tips: string[], sumber: string, teks: string }>}
 */
export async function goldenHour(lat, lon, tanggal, opts) {
  const o = opsi(opts);
  const koordinat = cekKoordinat(lat, lon);
  const tz = o.tzOffset == null ? 7 : Number(o.tzOffset);
  if (!Number.isInteger(tz) || tz < -12 || tz > 14) throw new Error('tzOffset harus bilangan bulat jam -12 sampai 14.');
  const tgl = String(tanggal ?? '').trim()
    || new Date(Date.now() + WIB_MS).toISOString().slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(tgl)) throw new Error('Tanggal harus format YYYY-MM-DD. Contoh: 2026-01-02.');
  const api = `${SUNRISE_API}?lat=${koordinat.lat}&lng=${koordinat.lon}&date=${tgl}&formatted=0`;
  const data = await bacaJson(await ambilRes(api, o, 'Sunrise-Sunset'), 'Sunrise-Sunset');
  if (data?.status !== 'OK' || !data?.results) throw new Error(salahLayanan('Sunrise-Sunset'));
  const hasil = /** @type {Record<string, any>} */ (data.results);
  const terbit = parseJamUtc(hasil.sunrise);
  const tenggelam = parseJamUtc(hasil.sunset);
  if (!Number.isFinite(terbit) || !Number.isFinite(tenggelam)) throw new Error(salahLayanan('Sunrise-Sunset'));
  const zona = `UTC${tz >= 0 ? '+' : ''}${tz}`;
  const pagiMulai = geserZona(terbit, tz);
  const pagiSelesai = pagiMulai + GOLDEN_MENIT;
  const soreSelesai = geserZona(tenggelam, tz);
  const soreMulai = soreSelesai - GOLDEN_MENIT;
  return {
    tanggal: tgl,
    lat: koordinat.lat,
    lon: koordinat.lon,
    zona,
    sunrise: keTeksJam(pagiMulai),
    sunset: keTeksJam(soreSelesai),
    goldenPagi: { mulai: keTeksJam(pagiMulai), selesai: keTeksJam(pagiSelesai) },
    goldenSore: { mulai: keTeksJam(soreMulai), selesai: keTeksJam(soreSelesai) },
    tips: [...TIPS_GOLDEN_HOUR],
    sumber: 'api.sunrise-sunset.org (UTC, dikonversi ke zona lokal)',
    teks: [
      `🌄 *Golden Hour ${tgl}* (${zona})`,
      `◉ Koordinat : ${koordinat.lat}, ${koordinat.lon}`,
      `◉ Matahari terbit : ${keTeksJam(pagiMulai)} — tenggelam : ${keTeksJam(soreSelesai)}`,
      `◉ Golden hour pagi : ${keTeksJam(pagiMulai)}-${keTeksJam(pagiSelesai)}`,
      `◉ Golden hour sore : ${keTeksJam(soreMulai)}-${keTeksJam(soreSelesai)}`,
      '',
      '◉ Tips foto:',
      ...TIPS_GOLDEN_HOUR.slice(0, 3).map((t) => `   ◦ ${t}`),
      `◉ Sumber : api.sunrise-sunset.org`,
    ].join('\n'),
  };
}

// --- #675 pasang surut air laut ---

/**
 * Info pasang surut air laut. Tidak ada API publik sederhana tanpa kunci,
 * jadi default memakai bank statis panduan pola perairan Indonesia (pola,
 * amplitudo, tabel faktor, disclaimer Geospatial/BMKG). Bila opts.endpoint
 * diisi, data diambil dari endpoint kustom itu (JSON array atau { data: [] }
 * berisi { waktu, tinggi }).
 * @param {unknown} lat Latitude -90 sampai 90.
 * @param {unknown} lon Longitude -180 sampai 180.
 * @param {{ endpoint?: unknown, fetchImpl?: unknown }} [opts]
 * @returns {Promise<{ lat: number, lon: number, sumber: string, pola?: string[], amplitudo?: string[], faktor?: Array<{ kondisi: string, efek: string }>, baris?: Array<{ waktu: string, tinggi: string }>, jumlah?: number, disclaimer: string, teks: string }>}
 */
export async function pasangSurut(lat, lon, opts) {
  const o = opsi(opts);
  const koordinat = cekKoordinat(lat, lon);
  const endpoint = String(o.endpoint ?? '').trim();
  if (endpoint) {
    const api = `${endpoint}${endpoint.includes('?') ? '&' : '?'}lat=${koordinat.lat}&lon=${koordinat.lon}`;
    const data = await bacaJson(await ambilRes(api, o, 'Pasang Surut'), 'Pasang Surut');
    const mentah = Array.isArray(data) ? data : Array.isArray(data?.data) ? data.data : null;
    if (!mentah || mentah.length === 0) {
      throw new Error('Struktur data endpoint pasang surut tidak dikenal (butuh array data berisi waktu dan tinggi).');
    }
    const baris = mentah.map((r) => {
      const b = /** @type {Record<string, any>} */ (r);
      const t = Number(b.tinggi);
      return {
        waktu: String(b.waktu ?? '').trim(),
        tinggi: Number.isFinite(t) ? t.toLocaleString('id-ID', { maximumFractionDigits: 2 }) : String(b.tinggi ?? '-'),
      };
    }).filter((b) => b.waktu);
    return {
      lat: koordinat.lat,
      lon: koordinat.lon,
      sumber: 'endpoint kustom',
      baris,
      jumlah: baris.length,
      disclaimer: DISCLAIMER_PASANG_SURUT,
      teks: [
        '🌊 *Pasang Surut Air Laut* (endpoint kustom)',
        `◉ Lokasi : ${koordinat.lat}, ${koordinat.lon}`,
        ...baris.slice(0, 12).map((b) => `◉ ${b.waktu} — ${b.tinggi} m`),
        '', `_${DISCLAIMER_PASANG_SURUT}_`,
      ].join('\n'),
    };
  }
  return {
    lat: koordinat.lat,
    lon: koordinat.lon,
    sumber: 'bank panduan pola umum',
    pola: [...POLA_PASANG_SURUT],
    amplitudo: [...AMPLITUDO_PASANG],
    faktor: FAKTOR_PASANG.map((f) => ({ ...f })),
    disclaimer: DISCLAIMER_PASANG_SURUT,
    teks: [
      '🌊 *Panduan Pasang Surut Air Laut*',
      `◉ Lokasi : ${koordinat.lat}, ${koordinat.lon}`,
      '◉ Pola umum Indonesia:',
      ...POLA_PASANG_SURUT.map((p) => `   ◦ ${p}`),
      '◉ Amplitudo umum:',
      ...AMPLITUDO_PASANG.map((a) => `   ◦ ${a}`),
      '◉ Faktor yang memengaruhi:',
      ...FAKTOR_PASANG.map((f) => `   ◦ *${f.kondisi}* — ${f.efek}`),
      '', `_${DISCLAIMER_PASANG_SURUT}_`,
    ].join('\n'),
  };
}
