// Devkit: 13 util developer murni (URL, JWT, cron, HTTP, timestamp, UUID,
// password, warna, char/entity, minify, commit, subnet, README) — tanpa DB,
// tanpa jaringan, tanpa dependensi eksternal.

import { randomUUID } from 'node:crypto';

// ---- URL encode/decode (#184) ----
/** @param {string} text @returns {string} */
export function urlEncode(text) {
  return encodeURIComponent(String(text ?? ''));
}

/** @param {string} data @returns {string} */
export function urlDecode(data) {
  const raw = String(data ?? '').trim();
  if (!raw) throw new Error('Input decode kosong.');
  try {
    return decodeURIComponent(raw);
  } catch {
    throw new Error('Encoding URL tidak valid — ada tanda % yang tidak diikuti kode heksadesimal.');
  }
}

/** Format hasil encode+decode untuk balasan chat. @param {string} data @returns {string} */
export function formatUrl(data) {
  const raw = String(data ?? '');
  let decoded;
  try {
    decoded = urlDecode(raw);
  } catch {
    decoded = '(gagal decode — cek tanda %)';
  }
  return `🔗 *URL Encode/Decode*\n◉ Asli    : ${raw}\n◉ Encoded : ${urlEncode(raw)}\n◉ Decoded : ${decoded}`;
}

// ---- JWT decoder (#185) ----
/** @param {string} seg @returns {string} */
function b64urlDecode(seg) {
  const b64 = seg.replace(/-/g, '+').replace(/_/g, '/');
  const pad = '='.repeat((4 - (b64.length % 4)) % 4);
  return Buffer.from(b64 + pad, 'base64').toString('utf8');
}

/** Decode payload JWT tanpa verifikasi tanda tangan (inspeksi cepat saja). @param {string} token @returns {{ header: Record<string, unknown>, payload: Record<string, unknown>, tandaTangan: string, kadaluarsa: number | null, sisaHari: number | null }} */
export function jwtDecode(token) {
  const raw = String(token ?? '').trim();
  if (!raw) throw new Error('Token JWT kosong.');
  const bagian = raw.split('.');
  if (bagian.length !== 3) {
    throw new Error(`Token JWT harus 3 bagian dipisah titik (header.payload.signature), dapat ${bagian.length}.`);
  }
  /** @type {Record<string, unknown>} */
  let header;
  /** @type {Record<string, unknown>} */
  let payload;
  try {
    header = JSON.parse(b64urlDecode(bagian[0]));
    payload = JSON.parse(b64urlDecode(bagian[1]));
  } catch {
    throw new Error('Header atau payload JWT bukan JSON base64url yang valid.');
  }
  const exp = typeof payload.exp === 'number' ? payload.exp : null;
  const sisaHari = exp === null ? null : Number(((exp * 1000 - Date.now()) / 86_400_000).toFixed(1));
  return { header, payload, tandaTangan: bagian[2], kadaluarsa: exp, sisaHari };
}

// ---- Cron explainer (#186) ----
const HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
const BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
const CRON_MAKS_SCAN = 366 * 24 * 60;

/** Parse satu field cron: wildcard, langkah per n, angka, rentang a-b, koma. @param {string} field @param {number} min @param {number} max @param {string} label @returns {Set<number>} */
function parseFieldCron(field, min, max, label) {
  const out = new Set();
  for (const part of field.split(',')) {
    const m = part.match(/^(?:\*(?:\/(\d+))?|(\d+)(?:-(\d+))?(?:\/(\d+))?)$/);
    if (!m) throw new Error(`Field ${label} tidak valid: "${part}".`);
    const step = Number(m[1] || m[4] || 1);
    if (step === 0) throw new Error(`Step 0 tidak boleh di field ${label}.`);
    const lo = part.startsWith('*') ? min : Number(m[2]);
    const hi = part.startsWith('*') ? max : m[3] ? Number(m[3]) : lo;
    if (lo < min || hi > max || lo > hi) throw new Error(`Rentang ${lo}-${hi} di luar batas ${min}-${max} untuk field ${label}.`);
    for (let v = lo; v <= hi; v += step) out.add(v);
  }
  if (!out.size) throw new Error(`Field ${label} tidak punya nilai.`);
  if (label === 'hari' && out.delete(7)) out.add(0);
  return out;
}

/** @param {Set<number>} set @returns {number[]} */
function urutSet(set) {
  return [...set].sort((a, b) => a - b);
}

/** Ringkas daftar angka jadi "0, 15, 30" atau rentang "9-17". @param {number[]} arr @param {((v: number) => string) | null} [nama] @returns {string} */
function rentangRingkas(arr, nama = null) {
  const label = nama ?? ((v) => String(v));
  const parts = [];
  let i = 0;
  while (i < arr.length) {
    let j = i;
    while (j + 1 < arr.length && arr[j + 1] === arr[j] + 1) j++;
    if (j - i >= 2) parts.push(`${label(arr[i])}-${label(arr[j])}`);
    else for (let k = i; k <= j; k++) parts.push(label(arr[k]));
    i = j + 1;
  }
  return parts.join(', ');
}

/** @param {{ raw: string[], minute: Set<number>, hour: Set<number>, dom: Set<number>, month: Set<number>, dow: Set<number> }} f @returns {string} */
function deskripsiCron(f) {
  const [rm, rh, rd, rmn, rw] = f.raw;
  if (f.raw.every((x) => x === '*')) return 'Setiap menit';
  if (/^\*\/(\d+)$/.test(rm) && [rh, rd, rmn, rw].every((x) => x === '*')) return `Setiap ${Number(rm.slice(2))} menit`;
  if (/^\*\/(\d+)$/.test(rh) && rm === '0' && [rd, rmn, rw].every((x) => x === '*')) return `Setiap ${Number(rh.slice(2))} jam`;

  const urutM = urutSet(f.minute);
  const urutH = urutSet(f.hour);
  const bagian = [];
  if (rh !== '*' && rm !== '*') {
    if (urutH.length === 1 && urutM.length === 1) {
      bagian.push(`jam ${String(urutH[0]).padStart(2, '0')}:${String(urutM[0]).padStart(2, '0')}`);
    } else {
      const mStr = /^\*\/(\d+)$/.test(rm) ? `setiap ${Number(rm.slice(2))} menit` : `menit ${rentangRingkas(urutM)}`;
      bagian.push(`jam ${rentangRingkas(urutH)} ${mStr}`);
    }
  } else if (rh !== '*') {
    bagian.push(`setiap menit jam ${rentangRingkas(urutH)}`);
  } else if (rm !== '*') {
    bagian.push(/^\*\/(\d+)$/.test(rm) ? `setiap ${Number(rm.slice(2))} menit` : `menit ${rentangRingkas(urutM)}`);
  }
  if (rw !== '*') {
    const d = urutSet(f.dow);
    bagian.push(d.length === 1 ? `setiap ${HARI[d[0]]}` : rentangRingkas(d, (v) => HARI[v]));
  }
  if (rd !== '*') bagian.push(`tanggal ${rentangRingkas(urutSet(f.dom))}`);
  if (rmn !== '*') bagian.push(`bulan ${rentangRingkas(urutSet(f.month), (v) => BULAN[v - 1])}`);
  const teks = bagian.join(' ');
  return teks.charAt(0).toUpperCase() + teks.slice(1);
}

/** Jelaskan cron 5 field (menit jam tanggal bulan hari) & hitung 5 jadwal berikutnya (iterasi per menit, waktu server). @param {string} expr @param {{ now?: number | Date }} [opts] @returns {{ deskripsi: string, next5: string[] }} */
export function cronExplain(expr, { now } = {}) {
  const raw = String(expr ?? '').trim().replace(/\s+/g, ' ');
  if (!raw) throw new Error('Ekspresi cron kosong.');
  const fields = raw.split(' ');
  if (fields.length !== 5) {
    throw new Error(`Format cron harus 5 field (menit jam tanggal bulan hari), dapat ${fields.length}.`);
  }
  const minute = parseFieldCron(fields[0], 0, 59, 'menit');
  const hour = parseFieldCron(fields[1], 0, 23, 'jam');
  const dom = parseFieldCron(fields[2], 1, 31, 'tanggal');
  const month = parseFieldCron(fields[3], 1, 12, 'bulan');
  const dow = parseFieldCron(fields[4], 0, 7, 'hari');
  const domWc = fields[2] === '*', dowWc = fields[4] === '*';

  const base = now instanceof Date ? now.getTime() : typeof now === 'number' ? now : Date.now();
  const mulai = Math.floor(base / 60_000) + 1;
  /** @type {Date[]} */
  const cocok = [];
  for (let i = 0; i < CRON_MAKS_SCAN && cocok.length < 5; i++) {
    const t = new Date((mulai + i) * 60_000);
    if (!minute.has(t.getMinutes()) || !hour.has(t.getHours())) continue;
    if (!month.has(t.getMonth() + 1)) continue;
    const domOk = dom.has(t.getDate()), dowOk = dow.has(t.getDay());
    if (!(domWc && dowWc ? true : domWc ? dowOk : dowWc ? domOk : domOk || dowOk)) continue;
    cocok.push(t);
  }
  if (cocok.length < 5) throw new Error('Tidak ada jadwal yang cocok dalam 366 hari ke depan.');

  const pad2 = (n) => String(n).padStart(2, '0');
  const next5 = cocok.map((t) => `${pad2(t.getDate())}-${pad2(t.getMonth() + 1)}-${t.getFullYear()} ${pad2(t.getHours())}:${pad2(t.getMinutes())}`);
  return { deskripsi: deskripsiCron({ raw: fields, minute, hour, dom, month, dow }), next5 };
}

// ---- HTTP status & header (#187) ----
/** @type {Record<number, [string, string]>} */
const HTTP_STATUS = {
  100: ['Continue', 'Kirim sisa body request.'], 101: ['Switching Protocols', 'Ganti protokol (WebSocket).'],
  103: ['Early Hints', 'Pramuat resource lebih awal.'], 200: ['OK', 'Request sukses.'],
  201: ['Created', 'Resource dibuat; cek header Location.'], 202: ['Accepted', 'Diterima, belum selesai diproses.'],
  203: ['Non-Authoritative Information', 'Meta dari cache/proxy.'], 204: ['No Content', 'Sukses tanpa body.'],
  206: ['Partial Content', 'Bagian resource dikirim (range/resume).'], 300: ['Multiple Choices', 'Beberapa representasi tersedia.'],
  301: ['Moved Permanently', 'URL pindah permanen; perbarui tautan.'], 302: ['Found', 'Redirect sementara (biasanya GET).'],
  303: ['See Other', 'Ambil resource lain dengan GET.'], 304: ['Not Modified', 'Cache masih valid (etag cocok).'],
  307: ['Temporary Redirect', 'Redirect sementara, method dipertahankan.'], 308: ['Permanent Redirect', 'Redirect permanen, method dipertahankan.'],
  400: ['Bad Request', 'Sintaks request salah.'], 401: ['Unauthorized', 'Kirim kredensial valid.'],
  402: ['Payment Required', 'Dicadangkan untuk pembayaran/kuota.'], 403: ['Forbidden', 'Ditolak meski kredensial valid; cek izin.'],
  404: ['Not Found', 'Resource tidak ada; periksa URL/method.'], 405: ['Method Not Allowed', 'Method tidak didukung; lihat Allow.'],
  406: ['Not Acceptable', 'Tak ada representasi sesuai Accept.'], 407: ['Proxy Authentication Required', 'Autentikasi ke proxy dulu.'],
  408: ['Request Timeout', 'Client terlalu lama mengirim.'], 409: ['Conflict', 'Bentrok dengan kondisi terkini.'],
  410: ['Gone', 'Resource dihapus permanen.'], 411: ['Length Required', 'Wajib Content-Length.'],
  412: ['Precondition Failed', 'Syarat header If-* tak terpenuhi.'], 413: ['Payload Too Large', 'Body melebihi batas server.'],
  414: ['URI Too Long', 'URL kepanjangan; pindah query ke body.'], 415: ['Unsupported Media Type', 'Content-Type tak didukung endpoint.'],
  416: ['Range Not Satisfiable', 'Rentang di luar ukuran file.'], 417: ['Expectation Failed', 'Header Expect tak bisa dipenuhi.'],
  418: ["I'm a Teapot", 'Easter egg RFC 2324.'], 422: ['Unprocessable Entity', 'Sintaks benar, isi gagal validasi.'],
  425: ['Too Early', 'Request terlalu dini (risiko replay).'], 426: ['Upgrade Required', 'Ganti protokol dulu (Upgrade).'],
  428: ['Precondition Required', 'Wajib If-Match supaya bebas race.'], 429: ['Too Many Requests', 'Rate limit kena; lihat Retry-After.'],
  431: ['Request Header Fields Too Large', 'Header kebesaran.'], 451: ['Unavailable For Legal Reasons', 'Diblokir alasan hukum.'],
  500: ['Internal Server Error', 'Bug di server; cek log.'], 501: ['Not Implemented', 'Server belum mendukung fitur ini.'],
  502: ['Bad Gateway', 'Respons upstream tak valid.'], 503: ['Service Unavailable', 'Overload/maintenance; coba lagi nanti.'],
  504: ['Gateway Timeout', 'Upstream tidak menjawab tepat waktu.'], 505: ['HTTP Version Not Supported', 'Versi HTTP tak didukung.'],
  507: ['Insufficient Storage', 'Server kehabisan ruang simpan.'], 511: ['Network Authentication Required', 'Wajib login jaringan dulu.'],
};
const KELAS_STATUS = 'Kelas yang ada: 1xx informasi, 2xx sukses, 3xx redirect, 4xx error klien, 5xx error server.';

/** Arti & tips kode status HTTP. @param {number | string} kode @returns {{ kode: number, arti: string, kelas: string, tips: string }} */
export function httpStatus(kode) {
  const num = Number(kode);
  if (!Number.isInteger(num) || num < 100 || num > 599) {
    throw new Error(`Kode status harus angka bulat 100-599, dapat ${kode}. ${KELAS_STATUS}`);
  }
  const entri = Object.hasOwn(HTTP_STATUS, num) ? HTTP_STATUS[num] : null;
  if (!entri) throw new Error(`Kode ${num} tidak ada di bank. ${KELAS_STATUS}`);
  const kelas = num < 200 ? '1xx Informasi' : num < 300 ? '2xx Sukses' : num < 400 ? '3xx Redirect' : num < 500 ? '4xx Error klien' : '5xx Error server';
  return { kode: num, arti: entri[0], kelas, tips: entri[1] };
}

/** @type {Record<string, string>} */
const HTTP_HEADERS = {
  accept: 'Format respons yang diterima client (mis. application/json).', 'accept-encoding': 'Kompresi yang diterima client (gzip, br, dst).',
  'access-control-allow-credentials': 'Izinkan kredensial (cookie) pada request CORS.', 'access-control-allow-headers': 'Header request yang diizinkan lewat CORS.',
  'access-control-allow-methods': 'Method HTTP yang diizinkan lewat CORS.', 'access-control-allow-origin': 'Origin yang boleh mengakses resource (CORS).',
  'access-control-max-age': 'Lama cache hasil preflight CORS (detik).', authorization: 'Kredensial autentikasi (Bearer token, Basic, dst).',
  'cache-control': 'Kebijakan cache: max-age, no-cache, no-store, dst.', connection: 'Kelola koneksi TCP (keep-alive / close).',
  'content-disposition': 'Cara menyajikan body: inline atau attachment (+filename).', 'content-encoding': 'Kompresi body (gzip, deflate, br).',
  'content-length': 'Ukuran body dalam byte.', 'content-security-policy': 'Kebijakan sumber daya untuk mencegah XSS/injection.',
  'content-type': 'Format isi body (text/html, application/json, dst).', cookie: 'Cookie yang dikirim client ke server.',
  date: 'Waktu respons dibuat (format RFC 1123).', etag: 'Penanda versi resource untuk validasi cache.',
  expires: 'Waktu kedaluwarsa respons dari cache.', host: 'Nama host & port tujuan request.',
  'if-none-match': 'Validasi cache via etag — respons 304 bila sama.', 'last-modified': 'Waktu terakhir resource diubah.',
  location: 'URL tujuan redirect atau lokasi resource baru (201).', origin: 'Origin yang memicu request (penting untuk CORS).',
  pragma: 'Cache-Control versi HTTP/1.0, umumnya no-cache.', range: 'Minta sebagian isi resource (byte range).',
  referer: 'Halaman asal request.', 'retry-after': 'Lama client harus menunggu sebelum mencoba lagi.',
  server: 'Perangkat lunak server (nginx, cloudflare, dst).', 'set-cookie': 'Cookie yang ditanam server ke browser.',
  'strict-transport-security': 'Paksa HTTPS (HSTS) dengan max-age.', 'user-agent': 'Identifikasi aplikasi/browser client.',
  vary: 'Header penentu variasi cache.', 'www-authenticate': 'Challenge autentikasi pada respons 401.',
  'x-content-type-options': 'nosniff — larang browser menebak MIME.', 'x-forwarded-for': 'IP asli client di balik proxy.',
  'x-frame-options': 'Larang framing halaman (klikjacking): DENY/SAMEORIGIN.', 'x-requested-with': 'Penanda request AJAX (mis. XMLHttpRequest).',
};

/** Arti header HTTP umum (huruf besar/kecil diabaikan). @param {string} nama @returns {string} */
export function httpHeaderArti(nama) {
  const key = String(nama ?? '').trim().toLowerCase().replace(/\s+/g, '-');
  if (!key) throw new Error('Nama header kosong.');
  if (!Object.hasOwn(HTTP_HEADERS, key)) {
    const contoh = Object.keys(HTTP_HEADERS).slice(0, 8).join(', ');
    throw new Error(`Header "${nama}" tidak ada di bank. Contoh yang ada: ${contoh}, dst.`);
  }
  return HTTP_HEADERS[key];
}

// ---- Unix timestamp (#188) ----
/** @param {number} ms @returns {string} */
function formatWib(ms) {
  const dtf = new Intl.DateTimeFormat('id-ID', {
    timeZone: 'Asia/Jakarta', day: '2-digit', month: '2-digit', year: 'numeric',
    hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23',
  });
  /** @type {Record<string, string>} */
  const parts = {};
  for (const p of dtf.formatToParts(new Date(ms))) parts[p.type] = p.value;
  return `${parts.day}-${parts.month}-${parts.year} ${parts.hour}:${parts.minute}:${parts.second}`;
}

/** @param {number} ms @returns {string} */
function relatifWaktu(ms) {
  const selisih = Date.now() - ms;
  const abs = Math.abs(selisih);
  const arah = selisih >= 0 ? 'lalu' : 'lagi';
  if (abs < 60_000) return `${Math.max(1, Math.floor(abs / 1000))} detik ${arah}`;
  if (abs < 3_600_000) return `${Math.floor(abs / 60_000)} menit ${arah}`;
  if (abs < 86_400_000) return `${Math.floor(abs / 3_600_000)} jam ${arah}`;
  const hari = Math.floor(abs / 86_400_000);
  if (hari < 31) return `${hari} hari ${arah}`;
  if (hari < 365) return `${Math.floor(hari / 30)} bulan ${arah}`;
  return `${Math.floor(hari / 365)} tahun ${arah}`;
}

/** Konversi Unix timestamp detik (10 digit) atau milidetik (13 digit); 0 & negatif diterima. @param {number | string} input @returns {{ iso: string, wib: string, relatif: string, unixDetik: number, unixMilik: number }} */
export function unixKonversi(input) {
  const raw = String(input ?? '').trim();
  if (!/^-?\d+$/.test(raw)) {
    throw new Error('Timestamp harus angka bulat, mis. 1700000000 (detik) atau 1700000000000 (milidetik).');
  }
  const num = Number(raw);
  const digit = raw.replace(/^-/, '').replace(/^0+(?=\d)/, '').length;
  const milik = digit >= 13 ? num : num * 1000;
  const date = new Date(milik);
  if (Number.isNaN(date.getTime())) throw new Error('Timestamp di luar rentang tanggal yang bisa dihitung.');
  return {
    iso: date.toISOString(),
    wib: formatWib(milik),
    relatif: relatifWaktu(milik),
    unixDetik: Math.floor(milik / 1000),
    unixMilik: milik,
  };
}

/** Timestamp saat ini dalam beberapa format. @returns {{ iso: string, wib: string, unixDetik: number, unixMilik: number }} */
export function unixSekarang() {
  const milik = Date.now();
  return { iso: new Date(milik).toISOString(), wib: formatWib(milik), unixDetik: Math.floor(milik / 1000), unixMilik: milik };
}

// ---- UUID (#189) ----
/** Buat UUID: 'v4' penuh (crypto.randomUUID) atau 'short' 8 karakter. @param {string} [variant] @returns {string} */
export function uuidBuat(variant = 'v4') {
  const key = String(variant ?? 'v4').toLowerCase();
  if (key === 'v4') return randomUUID();
  if (key === 'short') return randomUUID().slice(0, 8);
  throw new Error(`Varian UUID "${variant}" tidak dikenal. Pilihan: v4, short.`);
}

/** Cek format UUID standar 8-4-4-4-12. @param {string} s @returns {boolean} */
export function uuidValid(s) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(s ?? '').trim());
}

// ---- Kekuatan password (#190) ----
const PASSWORD_UMUM = [
  '123456', 'password', '123456789', '12345678', '12345', 'qwerty', 'abc123',
  'password1', 'iloveyou', 'admin', 'welcome', 'monkey', 'dragon', 'letmein',
  'football', 'princess', 'login', 'master', 'sunshine', 'password123',
];
const LABEL_SKOR = ['Sangat lemah', 'Lemah', 'Cukup', 'Kuat', 'Sangat kuat'];

/** Ukur kekuatan password (skor 0-4) beserta saran perbaikan. @param {string} pw @returns {{ skor: number, label: string, saran: string[] }} */
export function kekuatanPassword(pw) {
  const raw = String(pw ?? '');
  if (!raw) throw new Error('Password kosong — tulis dulu yang mau diukur.');
  if (raw.length < 6) return { skor: 0, label: LABEL_SKOR[0], saran: ['Minimal 6 karakter, lebih baik 12+.'] };

  const adaKecil = /[a-z]/.test(raw);
  const adaBesar = /[A-Z]/.test(raw);
  const adaAngka = /\d/.test(raw);
  const adaSimbol = /[^a-zA-Z0-9]/.test(raw);
  const umum = PASSWORD_UMUM.includes(raw.toLowerCase());
  let skor = (raw.length >= 8 ? 1 : 0) + (raw.length >= 12 ? 1 : 0)
    + (adaKecil && adaBesar ? 1 : 0) + (adaAngka ? 1 : 0) + (adaSimbol ? 1 : 0);
  skor = Math.min(4, umum ? Math.max(0, skor - 2) : skor);

  const saran = [];
  if (raw.length < 12) saran.push('Panjangkan minimal 12 karakter.');
  if (!adaKecil) saran.push('Tambahkan huruf kecil.');
  if (!adaBesar) saran.push('Tambahkan huruf besar.');
  if (!adaAngka) saran.push('Tambahkan angka.');
  if (!adaSimbol) saran.push('Tambahkan simbol (mis. # ! ? %).');
  if (umum) saran.push('Hindari password yang sangat umum dipakai.');
  return { skor, label: LABEL_SKOR[skor], saran };
}

// ---- Konversi warna (#191) ----
/** @type {Record<string, string>} */
const NAMA_WARNA = {
  hitam: '#000000', black: '#000000', putih: '#ffffff', white: '#ffffff',
  merah: '#ff0000', red: '#ff0000', hijau: '#008000', green: '#008000',
  biru: '#0000ff', blue: '#0000ff', kuning: '#ffff00', yellow: '#ffff00',
  cyan: '#00ffff', aqua: '#00ffff', magenta: '#ff00ff', fuchsia: '#ff00ff',
  'abu-abu': '#808080', gray: '#808080', grey: '#808080', silver: '#c0c0c0',
  maroon: '#800000', olive: '#808000', navy: '#000080', teal: '#008080',
  ungu: '#800080', purple: '#800080', oranye: '#ffa500', orange: '#ffa500',
};

/** @type {Record<string, string>} */
const HEX_KE_NAMA = {};
for (const [nama, hex] of Object.entries(NAMA_WARNA)) {
  if (!HEX_KE_NAMA[hex]) HEX_KE_NAMA[hex] = nama;
}

/** @param {string} hex @returns {{ r: number, g: number, b: number }} */
export function hexKeRgb(hex) {
  const raw = String(hex ?? '').trim().replace(/^#/, '');
  if (!/^[0-9a-f]{3}$|^[0-9a-f]{6}$/i.test(raw)) {
    throw new Error(`Format HEX tidak valid: "${hex}". Pakai #RGB atau #RRGGBB, mis. #ff0000.`);
  }
  const penuh = raw.length === 3 ? [...raw].map((c) => c + c).join('') : raw;
  return { r: parseInt(penuh.slice(0, 2), 16), g: parseInt(penuh.slice(2, 4), 16), b: parseInt(penuh.slice(4, 6), 16) };
}

/** @param {number} r @param {number} g @param {number} b @returns {{ h: number, s: number, l: number }} */
export function rgbKeHsl(r, g, b) {
  for (const v of [r, g, b]) {
    if (!Number.isFinite(v) || v < 0 || v > 255) throw new Error(`Komponen RGB ${v} di luar rentang 0-255.`);
  }
  const rn = r / 255, gn = g / 255, bn = b / 255;
  const maks = Math.max(rn, gn, bn), mins = Math.min(rn, gn, bn);
  const l = (maks + mins) / 2;
  let h = 0, s = 0;
  if (maks !== mins) {
    const d = maks - mins;
    s = l > 0.5 ? d / (2 - maks - mins) : d / (maks + mins);
    if (maks === rn) h = (gn - bn) / d + (gn < bn ? 6 : 0);
    else if (maks === gn) h = (bn - rn) / d + 2;
    else h = (rn - gn) / d + 4;
    h *= 60;
  }
  return { h: Math.round(h), s: Math.round(s * 100), l: Math.round(l * 100) };
}

/** @param {number} h @param {number} s @param {number} l @returns {{ r: number, g: number, b: number }} */
export function hslKeRgb(h, s, l) {
  if (!Number.isFinite(h) || h < 0 || h > 360) throw new Error(`Hue ${h} di luar rentang 0-360.`);
  if (!Number.isFinite(s) || s < 0 || s > 100) throw new Error(`Saturasi ${s} di luar rentang 0-100.`);
  if (!Number.isFinite(l) || l < 0 || l > 100) throw new Error(`Lightness ${l} di luar rentang 0-100.`);
  const hn = h / 30, sn = s / 100, ln = l / 100;
  const k = (n) => (n + hn) % 12;
  const a = sn * Math.min(ln, 1 - ln);
  const f = (n) => ln - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  return { r: Math.round(f(0) * 255), g: Math.round(f(8) * 255), b: Math.round(f(4) * 255) };
}

/** @param {number} r @param {number} g @param {number} b @returns {string} */
function rgbKeHex(r, g, b) {
  return `#${[r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('')}`;
}

/** Parse warna dari nama umum, #hex, rgb(r,g,b), atau hsl(h,s%,l%); hasil semua format. @param {string} input @returns {{ input: string, hex: string, rgb: string, hsl: string, nama: string | null, r: number, g: number, b: number, h: number, s: number, l: number }} */
export function warnaKonversi(input) {
  const raw = String(input ?? '').trim();
  if (!raw) throw new Error('Input warna kosong.');
  const key = raw.toLowerCase();
  /** @type {string | null} */
  let hex = null;
  if (Object.hasOwn(NAMA_WARNA, key)) {
    hex = NAMA_WARNA[key];
  } else if (/^#?[0-9a-f]{3}$|^#?[0-9a-f]{6}$/.test(key)) {
    const { r, g, b } = hexKeRgb(key);
    hex = rgbKeHex(r, g, b);
  } else {
    const mRgb = key.match(/^rgb\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})\s*\)$/);
    const mHsl = key.match(/^hsl\(\s*(\d{1,3})\s*,\s*(\d{1,3})%\s*,\s*(\d{1,3})%\s*\)$/);
    if (mRgb) hex = rgbKeHex(Number(mRgb[1]), Number(mRgb[2]), Number(mRgb[3]));
    else if (mHsl) {
      const { r, g, b } = hslKeRgb(Number(mHsl[1]), Number(mHsl[2]), Number(mHsl[3]));
      hex = rgbKeHex(r, g, b);
    }
  }
  if (!hex) {
    if (raw.startsWith('#')) throw new Error(`Kode HEX tidak valid: "${raw}". Pakai #RGB atau #RRGGBB, mis. #ff0000.`);
    throw new Error(`Format warna "${raw}" tidak dikenal. Pakai nama (mis. merah), #hex, rgb(r,g,b), atau hsl(h,s%,l%).`);
  }
  const { r, g, b } = hexKeRgb(hex);
  const { h, s, l } = rgbKeHsl(r, g, b);
  return {
    input: raw, hex, rgb: `rgb(${r},${g},${b})`, hsl: `hsl(${h},${s}%,${l}%)`,
    nama: Object.hasOwn(HEX_KE_NAMA, hex) ? HEX_KE_NAMA[hex] : null,
    r, g, b, h, s, l,
  };
}

// ---- Unicode & HTML entity (#192) ----
/** @type {Record<string, string>} */
const CHAR_ENTITY = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

/** @type {Record<string, string>} */
const CHAR_NAMA = {
  ' ': 'spasi', '!': 'tanda seru', '"': 'tanda kutip', '#': 'pagar', '$': 'dolar', '%': 'persen',
  '&': 'dan (ampersand)', "'": 'apostrof', '(': 'kurung buka', ')': 'kurung tutup', '*': 'bintang', '+': 'plus',
  ',': 'koma', '-': 'minus', '.': 'titik', '/': 'garis miring', ':': 'titik dua', ';': 'titik koma',
  '<': 'kurang dari', '=': 'sama dengan', '>': 'lebih dari', '?': 'tanda tanya', '@': 'at', '[': 'kurung siku buka',
  ']': 'kurung siku tutup', '©': 'hak cipta', '®': 'merek terdaftar', '°': 'derajat', '×': 'tanda kali',
  '÷': 'tanda bagi', '€': 'euro', '—': 'em-dash',
};

/** @type {Record<string, string>} */
const ENTITY_NAMA = {
  amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', copy: '©', reg: '®',
  deg: '°', plusmn: '±', times: '×', divide: '÷', euro: '€', pound: '£', yen: '¥', sect: '§',
  middot: '·', bull: '•', mdash: '—', ndash: '–', hellip: '…', lsquo: '‘', rsquo: '’',
  ldquo: '“', rdquo: '”', laquo: '«', raquo: '»', trade: '™',
};

/** Info codepoint satu karakter: U+XXXX, desimal, entity HTML & nama umum. @param {string} ch @returns {{ char: string, unicode: string, decimal: number, htmlEntity: string | null, nama: string | null }} */
export function charKode(ch) {
  const chars = [...String(ch ?? '')];
  if (chars.length !== 1) throw new Error('Masukkan tepat satu karakter, mis. "&".');
  const cp = chars[0].codePointAt(0) ?? 0;
  return {
    char: chars[0],
    unicode: `U+${cp.toString(16).toUpperCase().padStart(4, '0')}`,
    decimal: cp,
    htmlEntity: Object.hasOwn(CHAR_ENTITY, chars[0]) ? CHAR_ENTITY[chars[0]] : null,
    nama: Object.hasOwn(CHAR_NAMA, chars[0]) ? CHAR_NAMA[chars[0]] : null,
  };
}

/** Decode HTML entity (&#123;, &#x1F600;, &amp; dst); entity tak dikenal dibiarkan. @param {string} s @returns {string} */
export function entityKeChar(s) {
  const raw = String(s ?? '');
  if (!raw.trim()) throw new Error('Input entity kosong.');
  return raw.replace(/&(#[0-9]+|#[xX][0-9a-fA-F]+|[a-zA-Z][a-zA-Z0-9]*);/g, (m, body) => {
    if (body.startsWith('#')) {
      const cp = /^#[xX]/.test(body) ? parseInt(body.slice(2), 16) : parseInt(body.slice(1), 10);
      if (Number.isInteger(cp) && cp >= 0 && cp <= 0x10ffff) {
        try { return String.fromCodePoint(cp); } catch { return m; }
      }
      return m;
    }
    const key = body.toLowerCase();
    return Object.hasOwn(ENTITY_NAMA, key) ? ENTITY_NAMA[key] : m;
  });
}

/** Encode karakter berisiko HTML (& < > " ') jadi entity. @param {string} s @returns {string} */
export function charKeEntity(s) {
  const raw = String(s ?? '');
  if (!raw) throw new Error('Teks kosong.');
  return raw.replace(/[&<>"']/g, (c) => CHAR_ENTITY[c]);
}

// ---- Minify (#193) ----
/** @param {string} asli @param {string} mini @returns {{ asli: string, mini: string, hematPersen: number }} */
function hasilMinify(asli, mini) {
  const hemat = asli.length ? Math.max(0, Math.round(((asli.length - mini.length) / asli.length) * 1000) / 10) : 0;
  return { asli, mini, hematPersen: hemat };
}

/** Minify CSS: buang komentar blok, padatkan whitespace & spasi sekitar : { } ; , */
export function minifyCss(css) {
  const raw = String(css ?? '');
  if (!raw.trim()) throw new Error('CSS kosong.');
  const mini = raw
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/\s+/g, ' ')
    .replace(/\s*([{}:;,>])\s*/g, '$1')
    .replace(/;}/g, '}')
    .trim();
  return hasilMinify(raw, mini);
}

/** Minify JS: buang komentar garis/blok & padatkan whitespace; isi string ' " ` aman (regex berkutip bisa salah baca). @param {string} js @returns {{ asli: string, mini: string, hematPersen: number }} */
export function minifyJs(js) {
  const raw = String(js ?? '');
  if (!raw.trim()) throw new Error('Kode JS kosong.');
  let out = '';
  /** @type {string | null} */
  let quote = null;
  let i = 0;
  while (i < raw.length) {
    const ch = raw[i];
    if (quote) {
      out += ch;
      if (ch === '\\') { out += raw[i + 1] ?? ''; i += 2; continue; }
      if (ch === quote) quote = null;
      i++;
      continue;
    }
    if (ch === '"' || ch === "'" || ch === '`') { quote = ch; out += ch; i++; continue; }
    if (ch === '/' && raw[i + 1] === '/') {
      i = raw.indexOf('\n', i);
      if (i === -1) break;
      continue;
    }
    if (ch === '/' && raw[i + 1] === '*') {
      const end = raw.indexOf('*/', i + 2);
      out += ' ';
      i = end === -1 ? raw.length : end + 2;
      continue;
    }
    if (/\s/.test(ch)) {
      let j = i;
      while (j < raw.length && /\s/.test(raw[j])) j++;
      out += raw.slice(i, j).includes('\n') ? '\n' : ' ';
      i = j;
      continue;
    }
    out += ch;
    i++;
  }
  return hasilMinify(raw, out.trim());
}

/** Minify HTML: buang komentar & whitespace antar tag; isi <pre>/<textarea> utuh. */
export function minifyHtml(html) {
  const raw = String(html ?? '');
  if (!raw.trim()) throw new Error('HTML kosong.');
  /** @type {string[]} */
  const blok = [];
  const dilindungi = raw.replace(/<(pre|textarea)\b[\s\S]*?<\/\1\s*>/gi, (m) => {
    blok.push(m);
    return `\u0000${blok.length - 1}\u0000`;
  });
  const mini = dilindungi
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/>\s+</g, '><')
    .replace(/\s{2,}/g, ' ')
    .trim()
    .replace(/\u0000(\d+)\u0000/g, (_, i) => blok[Number(i)]);
  return hasilMinify(raw, mini);
}

// ---- Conventional commit (#194) ----
export const COMMIT_TYPES = ['feat', 'fix', 'refactor', 'perf', 'chore', 'docs', 'test'];
export const COMMIT_SCOPES = ['pos', 'inventory', 'db', 'auth', 'ui', 'api', 'mobile'];

/** Panduan conventional commit proyek ini, siap kirim ke chat. @returns {string} */
export function commitHelp() {
  return [
    '📝 *Panduan Conventional Commit*',
    '',
    'Format : `type(scope): deskripsi` atau `type: deskripsi`',
    `Type   : ${COMMIT_TYPES.join(', ')}`,
    `Scope  : ${COMMIT_SCOPES.join(', ')} (opsional)`,
    'Aturan : deskripsi mulai huruf kecil, tanpa titik akhir, maks 72 karakter.',
    '',
    'Contoh:',
    '• feat(pos): tambah tombol simpan struk',
    '• fix(inventory): koreksi stok minus saat retur',
    '• refactor(auth): pisahkan middleware sesi',
    '• docs: perbarui panduan pasang bot',
    '• test(ui): tambah skenario dialog kategori',
  ].join('\n');
}

/** Validasi pesan commit terhadap konvensi proyek. @param {string} msg @returns {{ ok: boolean, alasan?: string }} */
export function commitValidasi(msg) {
  const raw = String(msg ?? '').trim();
  if (!raw) return { ok: false, alasan: 'Pesan commit kosong.' };
  if (/\(\)/.test(raw)) return { ok: false, alasan: 'Scope kosong — hapus tanda kurung atau isi scope-nya.' };
  const m = raw.match(/^([a-zA-Z]+)(?:\(([^)]*)\))?: (.+)$/);
  if (!m) return { ok: false, alasan: 'Format harus "type(scope): deskripsi" atau "type: deskripsi".' };
  const tipe = m[1];
  const scope = m[2] ?? '';
  const desc = m[3];
  if (tipe !== tipe.toLowerCase()) return { ok: false, alasan: `Type harus huruf kecil, jangan "${tipe}".` };
  if (!COMMIT_TYPES.includes(tipe)) return { ok: false, alasan: `Type "${tipe}" tidak dikenal. Pilihan: ${COMMIT_TYPES.join(', ')}.` };
  if (scope && !COMMIT_SCOPES.includes(scope)) return { ok: false, alasan: `Scope "${scope}" tidak dikenal. Pilihan: ${COMMIT_SCOPES.join(', ')}.` };
  if (/[A-Z]/.test(desc.charAt(0))) return { ok: false, alasan: 'Deskripsi harus mulai dengan huruf kecil.' };
  if (/[.!?]$/.test(desc)) return { ok: false, alasan: 'Deskripsi tidak boleh diakhiri titik.' };
  if (raw.length > 72) return { ok: false, alasan: `Maksimal 72 karakter, saat ini ${raw.length}.` };
  return { ok: true };
}

/** Susun pesan commit jadi dari type + scope + ringkasan. @param {string} jenis @param {string} scope @param {string} ringkasan @returns {string} */
export function commitSaran(jenis, scope, ringkasan) {
  const tipe = String(jenis ?? '').trim().toLowerCase();
  if (!COMMIT_TYPES.includes(tipe)) throw new Error(`Type "${jenis}" tidak dikenal. Pilihan: ${COMMIT_TYPES.join(', ')}.`);
  const scopeBersih = String(scope ?? '').trim().toLowerCase();
  if (scopeBersih && !COMMIT_SCOPES.includes(scopeBersih)) throw new Error(`Scope "${scope}" tidak dikenal. Pilihan: ${COMMIT_SCOPES.join(', ')}.`);
  let desc = String(ringkasan ?? '').trim().replace(/\s+/g, ' ').replace(/\.+$/, '');
  if (!desc) throw new Error('Ringkasan perubahan wajib diisi.');
  desc = desc.charAt(0).toLowerCase() + desc.slice(1);
  const pesan = scopeBersih ? `${tipe}(${scopeBersih}): ${desc}` : `${tipe}: ${desc}`;
  if (pesan.length > 72) throw new Error(`Hasil ${pesan.length} karakter, melebihi batas 72. Persingkat ringkasannya.`);
  return pesan;
}

// ---- CIDR/subnet (#195) ----
/** Ubah IPv4 dotted quad jadi bilangan 32-bit. @param {string} ip @returns {number} */
export function ipKeInt(ip) {
  const parts = String(ip ?? '').trim().split('.');
  if (parts.length !== 4) throw new Error(`IP harus 4 oktaf dipisah titik, mis. 192.168.1.1 — dapat "${ip}".`);
  let n = 0;
  for (const p of parts) {
    if (!/^\d{1,3}$/.test(p)) throw new Error(`Oktaf "${p}" bukan angka valid.`);
    const v = Number(p);
    if (v > 255) throw new Error(`Oktaf ${v} di luar rentang 0-255.`);
    n = n * 256 + v;
  }
  return n;
}

/** @param {number} n @returns {string} */
export function intKeIp(n) {
  const num = Number(n);
  if (!Number.isInteger(num) || num < 0 || num > 0xffffffff) throw new Error('Angka di luar rentang IP (0 - 4294967295).');
  return [24, 16, 8, 0].map((s) => (num >>> s) & 255).join('.');
}

/** Info subnet IPv4 dari notasi CIDR, mis. 192.168.1.0/24. @param {string} cidr @returns {{ network: string, broadcast: string, mask: string, prefix: number, hostTotal: number, hostUsable: number, rentang: string }} */
export function subnetInfo(cidr) {
  const m = String(cidr ?? '').trim().match(/^([\d.]+)\/(\d{1,2})$/);
  if (!m) throw new Error(`Format CIDR harus "IP/prefix", mis. 192.168.1.0/24 — dapat "${cidr}".`);
  const prefix = Number(m[2]);
  if (prefix > 32) throw new Error(`Prefix ${prefix} melebihi batas 32.`);
  const ipInt = ipKeInt(m[1]);
  const maskInt = prefix === 0 ? 0 : (0xffffffff << (32 - prefix)) >>> 0;
  const network = (ipInt & maskInt) >>> 0;
  const broadcast = (network | (~maskInt >>> 0)) >>> 0;
  const hostTotal = 2 ** (32 - prefix);
  const hostUsable = prefix >= 31 ? hostTotal : hostTotal - 2;
  const rentang = prefix >= 31 ? `${intKeIp(network)} - ${intKeIp(broadcast)}` : `${intKeIp(network + 1)} - ${intKeIp(broadcast - 1)}`;
  return { network: intKeIp(network), broadcast: intKeIp(broadcast), mask: intKeIp(maskInt), prefix, hostTotal, hostUsable, rentang };
}

// ---- README generator (#197) ----
/** Susun draft README markdown dari isi package.json. @param {{ name?: string, version?: string, description?: string, scripts?: Record<string, string>, dependencies?: Record<string, string> }} pkg @returns {string} */
export function readmeDraft(pkg) {
  const data = pkg ?? {};
  const nama = String(data.name ?? '').trim();
  if (!nama) throw new Error('Field "name" wajib ada di package.json.');
  const versi = String(data.version ?? '').trim();
  const deskripsi = String(data.description ?? '').trim();
  const scripts = data.scripts && Object.keys(data.scripts).length ? data.scripts : null;
  const deps = data.dependencies && Object.keys(data.dependencies).length ? data.dependencies : null;

  const baris = [`# ${nama}${versi ? ` v${versi}` : ''}`];
  if (deskripsi) baris.push('', deskripsi);
  baris.push('', '## Install', '', '```bash', 'npm install', '```');
  if (scripts) {
    baris.push('', '## Scripts', '', '| Perintah | Isi |', '| --- | --- |');
    for (const [k, v] of Object.entries(scripts)) baris.push(`| \`${k}\` | \`${v}\` |`);
  }
  if (deps) {
    baris.push('', '## Dependensi', '', Object.keys(deps).map((d) => `- ${d}`).join('\n'));
  }
  baris.push('', '## Lisensi', '', 'Lisensi: [isi sesuai LICENSE proyek, mis. MIT].');
  return baris.join('\n');
}
