// Fitur info jaringan & internet: cek IP/ISP/lokasi (ipwho.is), cek domain via
// RDAP (rdap.org) plus saran cek SSL manual, statistik & rilis repo GitHub,
// cek ketersediaan username 6 platform, preview/screenshot website (thum.io +
// parse meta), cari wallpaper (wallhaven) & bank tautan stiker, generator
// gambar AI (pollinations URL builder), dan chat AI cadangan (text.pollinations
// GET plain text). Tidak ada API berbayar/key; SSL tidak ada HTTP API gratis
// tanpa key jadi disertakan sebagai teks saran openssl.
// Semua fungsi jaringan menerima opsi { fetchImpl } supaya test bisa inject
// mock tanpa jaringan nyata; fetch bawaan memakai AbortSignal.timeout(10.000).
// Dipakai command .ipwhois, .domaincek, .githubstats, .githubrelease,
// .usernamecek, .screenshot, .preview, .wallpaper, .stiker, .gambarai, .aichat.

const WIB_MS = 7 * 3_600_000;

/** Jumlah wallpaper maksimum yang dikembalikan. */
export const JUMLAH_WALLPAPER = 5;

/** Batas panjang prompt gambar AI. */
export const PROMPT_MIN = 3;
export const PROMPT_MAKS = 500;

/** Batas jawaban AI chat sebelum dipotong. */
export const MAKS_JAWABAN = 1500;

/** Batas changelog rilis GitHub dalam teks. */
const MAKS_CHANGELOG = 300;

/** Pola username aman untuk pengecekan lintas platform. */
const RE_USERNAME = /^[a-zA-Z0-9._-]{2,30}$/;

/**
 * Bank platform pengecekan username; 200 = diambil, 404 = tersedia.
 * Instagram/TikTok kadang tetap 200 untuk nama bebas, jadi hasil bersifat
 * indikasi, bukan kepastian.
 * @type {Record<string, { nama: string, url: (n: string) => string }>}
 */
export const PLATFORM_USERNAME = {
  github: { nama: 'GitHub', url: (n) => `https://github.com/${n}` },
  gitlab: { nama: 'GitLab', url: (n) => `https://gitlab.com/${n}` },
  instagram: { nama: 'Instagram', url: (n) => `https://instagram.com/${n}` },
  tiktok: { nama: 'TikTok', url: (n) => `https://www.tiktok.com/@${n}` },
  reddit: { nama: 'Reddit', url: (n) => `https://www.reddit.com/user/${n}` },
  x: { nama: 'X (Twitter)', url: (n) => `https://x.com/${n}` },
};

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
      // Body berisi spasi saja dianggap kosong (pollinations kadang balas " ").
      if (typeof teks === 'string' && teks.trim().length > 0) return teks;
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

/** GET satu URL + cek status; header opsional (GitHub mewajibkan User-Agent). @param {string} url @param {Record<string, any>} o @param {string} nama @param {Record<string, string>} [headers] @returns {Promise<any>} */
async function ambilRes(url, o, nama, headers) {
  const { impl, init } = siapFetch(o);
  const initAkhir = headers
    ? { ...(init ?? {}), headers: { .../** @type {Record<string, any>} */ (init ?? {}).headers, ...headers } }
    : init;
  let res;
  try {
    res = await impl(url, initAkhir);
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

/** @param {string} url @param {Record<string, any>} o @param {string} nama @param {Record<string, string>} [headers] @returns {Promise<any>} */
async function ambilJson(url, o, nama, headers) {
  return bacaJson(await ambilRes(url, o, nama, headers), nama);
}

/** @param {unknown} teks @param {number} maks @returns {string} */
function potong(teks, maks) {
  const t = String(teks ?? '').trim();
  return t.length <= maks ? t : `${t.slice(0, maks - 1)}…`;
}

/** @param {string} teks @returns {string} */
function rapikan(teks) {
  return String(teks ?? '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
}

/** Decode entitas HTML dasar (cukup untuk title/description). @param {string} teks @returns {string} */
function decodeEntitas(teks) {
  return teks
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'");
}

/** ISO/RFC date jadi "dd-mm-yyyy HH.mm" WIB; bila tak terbaca, apa adanya. @param {unknown} iso @returns {string} */
function formatTanggal(iso) {
  const s = String(iso ?? '').trim();
  if (!s) return '';
  const t = Date.parse(s);
  if (!Number.isFinite(t)) return s;
  const d = new Date(t + WIB_MS).toISOString();
  return `${d.slice(8, 10)}-${d.slice(5, 7)}-${d.slice(0, 4)} ${d.slice(11, 16).replace(':', '.')}`;
}

/** Terima "owner/repo", URL github.com, atau akhiran .git; balikkan owner/repo. @param {unknown} repo @returns {string} */
function bersihRepo(repo) {
  let r = String(repo ?? '').trim();
  if (!r) throw new Error('Nama repo wajib diisi. Contoh: githubstats verlln/shiro-md.');
  const dariUrl = /github\.com\/([^/\s]+)\/([^/\s#?]+)/i.exec(r);
  if (dariUrl) r = `${dariUrl[1]}/${dariUrl[2]}`;
  r = r.replace(/\.git$/i, '').replace(/^\/+|\/+$/g, '');
  if (!/^[^/\s]+\/[^/\s]+$/.test(r)) {
    throw new Error('Format repo harus pemilik/repo. Contoh: verlln/shiro-md.');
  }
  return r;
}

/** Buang skema/path dari input domain dan validasi minimal ada titik. @param {unknown} domain @returns {string} */
function bersihDomain(domain) {
  const d = String(domain ?? '').trim()
    .replace(/^[a-z][a-z0-9+.-]*:\/\//i, '')
    .split('/')[0]
    .toLowerCase();
  if (!d || !d.includes('.') || /\s/.test(d)) {
    throw new Error('Domain tidak valid. Contoh: domaincek example.com.');
  }
  return d;
}

/** Normalisasi URL: tambah https:// bila tanpa skema, lalu validasi. @param {unknown} url @returns {string} */
function normalUrl(url) {
  const asal = String(url ?? '').trim();
  if (!asal) throw new Error('URL wajib diisi. Contoh: https://example.com.');
  const calon = /^https?:\/\//i.test(asal) ? asal : `https://${asal}`;
  try {
    const u = new URL(calon);
    if (!u.hostname.includes('.')) throw new Error('host tidak valid');
    return u.href;
  } catch {
    throw new Error('URL tidak valid. Contoh: https://example.com.');
  }
}

// --- #9 cek IP / ISP / lokasi (ipwho.is, JSON tanpa key) ---

/**
 * Cek detail IP publik: ip, negara, kota, ISP, ASN, zona waktu. Tanpa argumen
 * IP berarti melihat IP pemanggil dari sisi server bot (bukan IP pengguna
 * WhatsApp), jadi command sebaiknya meneruskan opsi `ip` bila mau cek IP
 * tertentu. Data publik ditampilkan apa adanya dari ipwho.is.
 * @param {unknown} [ip] IPv4/IPv6; kosong = IP keluar server bot.
 * @param {{ ip?: unknown, fetchImpl?: unknown }} [opts]
 * @returns {Promise<{ ip: string, negara: string, kodeNegara: string, kota: string, isp: string, asn: string, zonaWaktu: string, url: string, teks: string }>}
 */
export async function ipWhois(ip, opts) {
  let o = opsi(opts);
  if (ip != null && typeof ip === 'object') {
    o = { .../** @type {Record<string, any>} */ (ip), ...o };
    ip = undefined;
  }
  const target = String(ip ?? o.ip ?? '').trim();
  const api = `https://ipwho.is/${encodeURIComponent(target)}`;
  const data = await ambilJson(api, o, 'IP Whois');
  if (!data || typeof data !== 'object' || data.success === false) {
    throw new Error(salahLayanan('IP Whois'));
  }
  const conn = /** @type {Record<string, any>} */ (data.connection ?? {});
  const zona = /** @type {Record<string, any>} */ (data.timezone ?? {});
  const hasil = {
    ip: String(data.ip ?? target ?? ''),
    negara: String(data.country ?? ''),
    kodeNegara: String(data.country_code ?? ''),
    kota: String(data.city ?? ''),
    isp: String(conn.isp ?? conn.org ?? ''),
    asn: conn.asn != null && conn.asn !== '' ? `AS${conn.asn}` : '',
    zonaWaktu: String(zona.id ?? ''),
    url: api,
    teks: '',
  };
  hasil.teks = [
    `🌐 *Info IP ${hasil.ip || target || 'kamu'}*`,
    `◉ IP : ${hasil.ip || '-'}`,
    `◉ Negara : ${hasil.negara || '-'}${hasil.kodeNegara ? ` (${hasil.kodeNegara})` : ''}`,
    `◉ Kota : ${hasil.kota || '-'}`,
    `◉ ISP : ${hasil.isp || '-'}`,
    `◉ ASN : ${hasil.asn || '-'}`,
    `◉ Zona waktu : ${hasil.zonaWaktu || '-'}`,
    '',
    '_Data publik dari ipwho.is, ditampilkan apa adanya. IP tanpa argumen adalah IP keluar server bot, bukan perangkatmu._',
  ].join('\n');
  return hasil;
}

// --- #11 cek domain: RDAP (registrar, tanggal, nameserver) + saran SSL ---

/** @param {Record<string, any>} data @returns {string} */
function rdapRegistrar(data) {
  const entities = Array.isArray(data.entities) ? data.entities : [];
  const reg = entities.find((en) => en && Array.isArray(en.roles) && en.roles.includes('registrar'));
  if (!reg) return '';
  const vcard = Array.isArray(reg.vcardArray) ? reg.vcardArray[1] : null;
  if (Array.isArray(vcard)) {
    const fn = vcard.find((e) => Array.isArray(e) && e[0] === 'fn' && typeof e[3] === 'string');
    if (fn) return String(fn[3]);
  }
  return String(reg.handle ?? '');
}

/** @param {Record<string, any>} data @param {string} jenis @returns {string} */
function rdapTanggal(data, jenis) {
  const events = Array.isArray(data.events) ? data.events : [];
  const ev = events.find((e) => e && e.eventAction === jenis);
  return formatTanggal(ev?.eventDate ?? '');
}

/** @param {Record<string, any>} data @returns {string} */
function rdapNameserver(data) {
  const ns = Array.isArray(data.nameservers) ? data.nameservers : [];
  return ns.map((n) => String(n?.ldhName ?? '').toLowerCase()).filter(Boolean).join(', ');
}

/**
 * Teks saran cara cek masa berlaku SSL lewat terminal (openssl s_client),
 * karena tidak ada HTTP API SSL gratis tanpa key. Dipanggil otomatis di
 * domainCek; juga dipakai terpisah bila hanya butuh caranya.
 * @param {unknown} [domain] Domain target; kosong memakai placeholder.
 * @returns {string}
 */
export function sslExpirySaran(domain) {
  const d = String(domain ?? '').trim();
  const host = d && d.includes('.') ? d : 'domain.com';
  return [
    `Cek masa berlaku SSL ${host} lewat terminal:`,
    `openssl s_client -connect ${host}:443 -servername ${host} </dev/null 2>/dev/null | openssl x509 -noout -dates`,
    'Tanpa terminal: buka domain di browser → ikon gembok → lihat tanggal kedaluwarsa sertifikat.',
  ].join('\n');
}

/**
 * Cek domain via RDAP rdap.org: registrar, tanggal dibuat/kedaluwarsa,
 * nameserver, status. Output menyertakan saran cek SSL manual karena tidak
 * ada HTTP API SSL gratis tanpa key.
 * @param {unknown} domain
 * @param {{ fetchImpl?: unknown }} [opts]
 * @returns {Promise<{ domain: string, registrar: string, dibuat: string, kedaluwarsa: string, nameserver: string, status: string, sslSaran: string, teks: string }>}
 */
export async function domainCek(domain, opts) {
  const o = opsi(opts);
  const target = bersihDomain(domain);
  const api = `https://rdap.org/domain/${encodeURIComponent(target)}`;
  const data = await ambilJson(api, o, 'RDAP');
  if (!data || typeof data !== 'object') throw new Error(salahLayanan('RDAP'));
  const status = Array.isArray(data.status) ? data.status.map(String).join(', ') : String(data.status ?? '');
  const hasil = {
    domain: String(data.ldhName ?? target),
    registrar: rdapRegistrar(data),
    dibuat: rdapTanggal(data, 'registration'),
    kedaluwarsa: rdapTanggal(data, 'expiration'),
    nameserver: rdapNameserver(data),
    status,
    sslSaran: sslExpirySaran(target),
    teks: '',
  };
  hasil.teks = [
    `🌐 *Cek Domain ${hasil.domain}*`,
    `◉ Registrar : ${hasil.registrar || 'tidak tercantum'}`,
    `◉ Dibuat : ${hasil.dibuat || 'tidak tercantum'}`,
    `◉ Kedaluwarsa : ${hasil.kedaluwarsa || 'tidak tercantum'}`,
    `◉ Nameserver : ${hasil.nameserver || 'tidak tercantum'}`,
    ...(hasil.status ? [`◉ Status : ${hasil.status}`] : []),
    '',
    '🔒 *SSL / Sertifikat*',
    `◉ Pengecekan SSL otomatis tidak tersedia (HTTP API gratis tanpa key tidak ada).`,
    ...hasil.sslSaran.split('\n').map((b) => `◉ ${b}`),
  ].join('\n');
  return hasil;
}

// --- #12 statistik & rilis repo GitHub (api.github.com, tanpa key) ---

/**
 * Statistik repo GitHub: bintang, fork, issue terbuka, bahasa utama, pemilik.
 * API GitHub mewajibkan header User-Agent; tanpa key berlaku batas laju 60
 * permintaan/jam per IP.
 * @param {unknown} repo "pemilik/repo" atau URL github.com.
 * @param {{ fetchImpl?: unknown }} [opts]
 * @returns {Promise<{ repo: string, pemilik: string, bintang: number, fork: number, issueTerbuka: number, bahasa: string, deskripsi: string, url: string, teks: string }>}
 */
export async function githubStats(repo, opts) {
  const o = opsi(opts);
  const target = bersihRepo(repo);
  const api = `https://api.github.com/repos/${target}`;
  const data = await ambilJson(api, o, 'GitHub', {
    'User-Agent': 'shiro-md-bot',
    Accept: 'application/vnd.github+json',
  });
  if (!data || typeof data !== 'object' || !data.full_name) throw new Error(salahLayanan('GitHub'));
  const pemilik = /** @type {Record<string, any>} */ (data.owner ?? {});
  const hasil = {
    repo: String(data.full_name),
    pemilik: String(pemilik.login ?? target.split('/')[0]),
    bintang: Number(data.stargazers_count ?? 0),
    fork: Number(data.forks_count ?? 0),
    issueTerbuka: Number(data.open_issues_count ?? 0),
    bahasa: String(data.language ?? 'tidak terdeteksi'),
    deskripsi: potong(data.description, 200),
    url: String(data.html_url ?? `https://github.com/${target}`),
    teks: '',
  };
  hasil.teks = [
    `🐙 *GitHub ${hasil.repo}*`,
    `◉ Pemilik : ${hasil.pemilik}`,
    `◉ Bintang : ${hasil.bintang.toLocaleString('id-ID')}`,
    `◉ Fork : ${hasil.fork.toLocaleString('id-ID')}`,
    `◉ Issue terbuka : ${hasil.issueTerbuka.toLocaleString('id-ID')}`,
    `◉ Bahasa utama : ${hasil.bahasa}`,
    ...(hasil.deskripsi ? [`◉ Deskripsi : ${hasil.deskripsi}`] : []),
    `◉ URL : ${hasil.url}`,
  ].join('\n');
  return hasil;
}

/**
 * Rilis terbaru sebuah repo GitHub: tag, nama rilis, tanggal, dan changelog
 * ringkas (dipotong) dari body rilis.
 * @param {unknown} repo "pemilik/repo" atau URL github.com.
 * @param {{ fetchImpl?: unknown }} [opts]
 * @returns {Promise<{ repo: string, tag: string, nama: string, tanggal: string, changelog: string, url: string, teks: string }>}
 */
export async function githubRelease(repo, opts) {
  const o = opsi(opts);
  const target = bersihRepo(repo);
  const api = `https://api.github.com/repos/${target}/releases/latest`;
  const data = await ambilJson(api, o, 'GitHub', {
    'User-Agent': 'shiro-md-bot',
    Accept: 'application/vnd.github+json',
  });
  if (!data || typeof data !== 'object' || !data.tag_name) {
    throw new Error(salahLayanan('GitHub'));
  }
  const hasil = {
    repo: target,
    tag: String(data.tag_name),
    nama: String(data.name ?? data.tag_name),
    tanggal: formatTanggal(data.published_at),
    changelog: potong(rapikan(data.body), MAKS_CHANGELOG),
    url: String(data.html_url ?? `https://github.com/${target}/releases`),
    teks: '',
  };
  hasil.teks = [
    `🚀 *Rilis Terbaru ${target}*`,
    `◉ Tag : ${hasil.tag}`,
    `◉ Nama : ${hasil.nama}`,
    `◉ Tanggal : ${hasil.tanggal || 'tidak tercantum'}`,
    `◉ Changelog : ${hasil.changelog || 'tidak ada catatan rilis'}`,
    `◉ URL : ${hasil.url}`,
  ].join('\n');
  return hasil;
}

// --- #44 cek ketersediaan username 6 platform ---

/** @param {number} status @returns {{ ket: string, diambil: boolean | null }} */
function labelStatus(status) {
  if (status === 200) return { ket: 'Diambil', diambil: true };
  if (status === 404) return { ket: 'Tersedia', diambil: false };
  if (status === 403 || status === 405 || status === 429) return { ket: 'Tidak pasti (dibatasi)', diambil: null };
  return { ket: `Tidak pasti (status ${status || '?'})`, diambil: null };
}

/** @param {string} platform @param {string} url @param {Record<string, any>} o @returns {Promise<{ platform: string, url: string, status: number, ket: string, diambil: boolean | null }>} */
async function cekSatuPlatform(platform, url, o) {
  const { impl, init } = siapFetch(o);
  try {
    const res = await impl(url, init);
    const status = res ? Number(res.status) : 0;
    return { platform, url, status, ...labelStatus(status) };
  } catch {
    return { platform, url, status: 0, ket: 'Tidak pasti (gagal dihubungi)', diambil: null };
  }
}

/**
 * Cek ketersediaan username di 6 platform (GitHub, GitLab, Instagram, TikTok,
 * Reddit, X) dengan fetch per URL profil: status 200 = diambil, 404 =
 * tersedia, selain itu tidak pasti (rate-limit/blokir). Hasil indikatif;
 * Instagram/TikTok bisa tetap 200 untuk nama bebas.
 * @param {unknown} nama Username 2-30 karakter (a-z, angka, . _ -).
 * @param {{ fetchImpl?: unknown }} [opts]
 * @returns {Promise<{ nama: string, jumlah: number, hasil: Array<{ platform: string, url: string, status: number, ket: string, diambil: boolean | null }>, teks: string }>}
 */
export async function usernameCek(nama, opts) {
  const o = opsi(opts);
  const target = String(nama ?? '').trim().replace(/^@/, '');
  if (!RE_USERNAME.test(target)) {
    throw new Error('Username tidak valid. Pakai 2-30 karakter huruf, angka, titik, garis bawah, atau strip.');
  }
  const hasil = [];
  for (const [kunci, p] of Object.entries(PLATFORM_USERNAME)) {
    const url = p.url(target);
    // Diurutkan satu per satu supaya kecil kemungkinan kena rate-limit platform.
    hasil.push(await cekSatuPlatform(p.nama, url, o));
  }
  const baris = hasil.map((h) => `◉ ${h.platform} : ${h.ket} — ${h.url.replace(/^https?:\/\//, '')}`);
  return {
    nama: target,
    jumlah: hasil.length,
    hasil,
    teks: [
      `👤 *Cek Username "${target}"*`,
      ...baris,
      '',
      '◉ status 200 = nama diambil, 404 = tersedia; selain itu tidak pasti.',
      '◉ Instagram & TikTok kadang tetap 200 walau nama bebas — anggap indikasi.',
      '◉ Cek 6 platform sekaligus bisa kena pembatasan laju; ulangi dengan jeda bila banyak "Tidak pasti".',
    ].join('\n'),
  };
}

// --- #19 screenshot website & preview meta URL ---

/**
 * Bangun URL screenshot/preview website dari layanan thum.io tanpa fetch:
 * kembalikan URL supaya command bisa kirim gambar langsung dari URL. Validasi
 * URL saja, tidak menyentuh jaringan.
 * @param {unknown} url
 * @returns {{ url: string, preview: string, teks: string }}
 */
export function screenshotCek(url) {
  const target = normalUrl(url);
  const preview = `https://image.thum.io/screenshot/${target}`;
  return {
    url: target,
    preview,
    teks: [
      '📸 *Screenshot Website*',
      `◉ URL : ${target}`,
      `◉ Preview : ${preview}`,
      '◉ Kirim URL preview di atas ke browser/bot untuk melihat tampilan halaman.',
    ].join('\n'),
  };
}

/**
 * Ambil halaman dan pecah <title> serta <meta name="description"> dengan regex
 * murni untuk preview ringkas.
 * @param {unknown} url
 * @param {{ fetchImpl?: unknown }} [opts]
 * @returns {Promise<{ url: string, judul: string, deskripsi: string, teks: string }>}
 */
export async function previewMeta(url, opts) {
  const o = opsi(opts);
  const target = normalUrl(url);
  const html = await ambilTeks(target, o, 'Preview');
  const judul = rapikan(decodeEntitas(/<title[^>]*>([\s\S]*?)<\/title>/i.exec(html)?.[1] ?? ''));
  let deskripsi = '';
  for (const tag of html.match(/<meta\b[^>]*>/gi) ?? []) {
    if (!/(?:name|property)\s*=\s*["']description["']/i.test(tag)) continue;
    const isi = /content\s*=\s*(["'])([\s\S]*?)\1/i.exec(tag);
    if (isi) {
      deskripsi = rapikan(decodeEntitas(isi[2]));
      break;
    }
  }
  return {
    url: target,
    judul,
    deskripsi,
    teks: [
      `🔗 *Preview ${target}*`,
      `◉ Judul : ${judul || 'tidak ditemukan'}`,
      `◉ Deskripsi : ${deskripsi || 'tidak ditemukan'}`,
    ].join('\n'),
  };
}

// --- #21 wallpaper (wallhaven) & bank tautan stiker ---

/**
 * Cari wallpaper di wallhaven.cc (JSON tanpa key): kembalikan sampai 5 URL
 * gambar lengkap dengan resolusi. Kategori foto+anime (100), purity SFW (100).
 * @param {unknown} kata
 * @param {{ jumlah?: unknown, fetchImpl?: unknown }} [opts]
 * @returns {Promise<{ kata: string, jumlah: number, daftar: Array<{ gambar: string, halaman: string, resolusi: string }>, teks: string }>}
 */
export async function wallpaperCari(kata, opts) {
  const o = opsi(opts);
  const q = String(kata ?? '').trim();
  if (!q) throw new Error('Kata kunci wallpaper wajib diisi. Contoh: wallpaper gunung.');
  const api = `https://wallhaven.cc/api/v1/search?q=${encodeURIComponent(q)}&categories=100&purity=100`;
  const data = await ambilJson(api, o, 'Wallhaven');
  const semuanya = Array.isArray(data?.data) ? data.data : [];
  const daftar = semuanya.slice(0, JUMLAH_WALLPAPER).map((w) => ({
    gambar: String(w?.path ?? ''),
    halaman: String(w?.url ?? ''),
    resolusi: String(w?.resolution ?? ''),
  })).filter((w) => w.gambar);
  return {
    kata: q,
    jumlah: daftar.length,
    daftar,
    teks: [
      `🖼️ *Wallpaper "${q}"*`,
      `◉ Sumber : wallhaven.cc (SFW)`,
      ...(daftar.length === 0 ? ['', '◉ Tidak ada wallpaper yang cocok dengan kata kunci ini.'] : [
        '',
        ...daftar.map((w, i) => `◉ ${i + 1}. ${w.resolusi || 'resolusi ?'}\n   ${w.gambar}`),
      ]),
    ].join('\n'),
  };
}

/**
 * Pencarian stiker tidak punya API publik stabil tanpa key, jadi fungsi ini
 * membangun bank tautan pencarian (LINE Store, Telegram, Pinterest) dari
 * kata kunci plus tips cara pakainya.
 * @param {unknown} kata
 * @returns {{ kata: string, daftar: Array<{ nama: string, url: string, catatan: string }>, teks: string }}
 */
export function stikerCari(kata) {
  const q = String(kata ?? '').trim();
  if (!q) throw new Error('Kata kunci stiker wajib diisi. Contoh: stiker kucing.');
  const enc = encodeURIComponent(q);
  const daftar = [
    {
      nama: 'LINE Store',
      url: `https://store.line.me/search/sticker?q=${enc}`,
      catatan: 'stiker resmi & kreator, tampilan pratinjau langsung',
    },
    {
      nama: 'Telegram',
      url: `https://t.me/addstickers/${q.replace(/[^a-zA-Z0-9_]/g, '')}`,
      catatan: 'buka di Telegram untuk lihat paket dengan nama mirip; untuk mencari, pakai bot stiker atau Google site:t.me/addstickers',
    },
    {
      nama: 'Pinterest',
      url: `https://id.pinterest.com/search/pins/?q=${enc}%20sticker`,
      catatan: 'banyak referensi stiker WA/foto, perlu simpan manual',
    },
  ];
  return {
    kata: q,
    daftar,
    teks: [
      `🩹 *Cari Stiker "${q}"*`,
      '◉ Tidak ada API stiker publik stabil tanpa key — pakai tautan pencarian ini:',
      ...daftar.map((s) => `◉ ${s.nama} : ${s.url}\n   ${s.catatan}`),
      '',
      '_Simpan stiker manual dari tautan di atas; WhatsApp perlu file webp/png._',
    ].join('\n'),
  };
}

// --- #46 generator gambar AI (pollinations URL builder) ---

/**
 * Bangun URL generator gambar AI pollinations.ai tanpa fetch: command tinggal
 * mengirim gambar dari URL. Prompt divalidasi 3-500 karakter.
 * @param {unknown} prompt
 * @returns {{ prompt: string, url: string, teks: string }}
 */
export function gambarAi(prompt) {
  const p = String(prompt ?? '').trim();
  if (p.length < PROMPT_MIN || p.length > PROMPT_MAKS) {
    throw new Error(`Prompt harus ${PROMPT_MIN}-${PROMPT_MAKS} karakter.`);
  }
  const url = `https://image.pollinations.ai/prompt/${encodeURIComponent(p)}?width=1024&height=1024&nologo=true`;
  return {
    prompt: p,
    url,
    teks: [
      '🎨 *Gambar AI*',
      `◉ Prompt : ${p}`,
      `◉ URL gambar : ${url}`,
      '',
      '_Tips: sebutkan gaya (realistis, anime, kartun), objek utama, dan latar agar hasil lebih sesuai. Proses render bisa beberapa detik._',
    ].join('\n'),
  };
}

// --- #47 chat AI cadangan (text.pollinations.ai, GET plain text) ---

/**
 * Chat AI cadangan lewat endpoint publik text.pollinations.ai (GET, balasan
 * teks polos). Jawaban dipotong 1500 karakter dan selalu disertai disclaimer.
 * @param {unknown} pertanyaan
 * @param {{ fetchImpl?: unknown }} [opts]
 * @returns {Promise<{ pertanyaan: string, jawaban: string, teks: string, disclaimer: string }>}
 */
export async function aiChat(pertanyaan, opts) {
  const o = opsi(opts);
  const tanya = String(pertanyaan ?? '').trim();
  if (!tanya) throw new Error('Pertanyaan wajib diisi. Contoh: aichat cara membuat nasi goreng.');
  const url = `https://text.pollinations.ai/${encodeURIComponent(tanya)}`;
  const jawabanMentah = await ambilTeks(url, o, 'AI Chat');
  const jawaban = potong(jawabanMentah, MAKS_JAWABAN);
  const disclaimer = 'AI bisa keliru, verifikasi info penting.';
  return {
    pertanyaan: tanya,
    jawaban,
    teks: [
      '🤖 *AI Chat*',
      `◉ Tanya : ${potong(tanya, 300)}`,
      `◉ Jawab : ${jawaban}`,
      '',
      `_${disclaimer}_`,
    ].join('\n'),
    disclaimer,
  };
}
