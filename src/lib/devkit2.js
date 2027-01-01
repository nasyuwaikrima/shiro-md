// Devkit2: 10 util developer lanjutan (transposer chord, SRT, JSON Schema,
// regex bank, SQL, user-agent, WCAG, dummy data, grafik ASCII, mock API) —
// fungsi murni, tanpa DB, tanpa jaringan, tanpa dependensi eksternal.

/** @param {number} n @returns {string} */
function pad(n) {
  return String(n).padStart(2, '0');
}

/** @template T @param {T[]} arr @param {() => number} rand @returns {T} */
function pilih(arr, rand) {
  return arr[Math.floor(rand() * arr.length)];
}

/** @param {number} min @param {number} max @param {() => number} rand @returns {number} */
function angkaAntara(min, max, rand) {
  return min + Math.floor(rand() * (max - min + 1));
}

/** @param {string} hex @returns {{ r: number, g: number, b: number }} */
function hexRgb(hex) {
  const raw = String(hex ?? '').trim().replace(/^#/, '');
  if (!/^[0-9a-f]{3}$|^[0-9a-f]{6}$/i.test(raw)) {
    throw new Error(`Format HEX tidak valid: "${hex}". Pakai #RGB atau #RRGGBB, mis. #ff0000.`);
  }
  const penuh = raw.length === 3 ? [...raw].map((c) => c + c).join('') : raw;
  return { r: parseInt(penuh.slice(0, 2), 16), g: parseInt(penuh.slice(2, 4), 16), b: parseInt(penuh.slice(4, 6), 16) };
}

/** Tanggal acak 2020-2027 dalam format YYYY-MM-DD. @param {() => number} rand @returns {string} */
function tanggalAcak(rand) {
  const awal = Date.UTC(2020, 0, 1);
  const akhir = Date.UTC(2027, 11, 31);
  return new Date(awal + Math.floor(rand() * (akhir - awal + 1))).toISOString().slice(0, 10);
}

// ---- #280 Transposer chord ----
const NADA_KRENIK = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const NADA_MOL = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];
/** @type {Record<string, number>} */
const PC_DASAR = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const CHORD_TOKEN = /^([(\[])?([A-G])([#b])?(M|maj|min|m|sus|dim|aug|add)?(\d+)?(?:\/([A-G])([#b]?))?([.,;:!?)\]]*)$/;

/** Pitch class 0-11 satu nada (huruf + aksidental) setelah digeser `offset` semitone.
 * @param {string} nada @param {string | undefined} aks @param {number} offset @returns {number} */
function pcDari(nada, aks, offset) {
  return (((PC_DASAR[nada] ?? 0) + (aks === '#' ? 1 : aks === 'b' ? -1 : 0) + offset) % 12 + 12) % 12;
}

/** @param {string} tok @param {number} offset @param {boolean} naik @returns {string} */
function geserTokenChord(tok, offset, naik) {
  const m = tok.match(CHORD_TOKEN);
  if (!m) return tok;
  const tabel = naik ? NADA_KRENIK : NADA_MOL;
  const root = tabel[pcDari(m[2], m[3], offset)];
  const bass = m[6] ? `/${tabel[pcDari(m[6], m[7], offset)]}` : '';
  return `${m[1] ?? ''}${root}${m[4] ?? ''}${m[5] ?? ''}${bass}${m[8] ?? ''}`;
}

/** Daftar chord unik sesuai urutan kemunculan di teks (lirik, chord sheet, atau keduanya).
 * @param {string} teks @returns {string[]} */
export function chordList(teks) {
  const raw = String(teks ?? '');
  if (!raw.trim()) throw new Error('Teks chord kosong.');
  const hasil = [];
  for (const baris of raw.split('\n')) {
    for (const tok of baris.split(/\s+/)) {
      if (!tok) continue;
      const m = tok.match(CHORD_TOKEN);
      if (!m) continue;
      const chord = `${m[2]}${m[3] ?? ''}${m[4] ?? ''}${m[5] ?? ''}${m[6] ? `/${m[6]}${m[7] ?? ''}` : ''}`;
      if (!hasil.includes(chord)) hasil.push(chord);
    }
  }
  return hasil;
}

/** Transposisi semua chord di lirik ±N semitone. Token chord: huruf A-G + #/b + suffix
 * (m/maj/min/sus/dim/aug/add/angka) + slash bass. Nada krenek saat naik, mol saat turun.
 * @param {string} lirik
 * @param {number} semi Jumlah semitone 0-11; boleh negatif (turun) bila `naik` tidak diberikan.
 * @param {{ naik?: boolean }} [opts] Paksa arah: true = krenek, false = mol.
 * @returns {string} */
export function transposeChord(lirik, semi, opts = {}) {
  const teks = String(lirik ?? '');
  if (!teks.trim()) throw new Error('Lirik chord kosong.');
  if (typeof semi !== 'number' || !Number.isInteger(semi) || Math.abs(semi) > 11) {
    throw new Error(`Semitone harus angka bulat -11..11, dapat ${semi}.`);
  }
  const { naik } = opts ?? {};
  const arahNaik = naik === undefined ? semi >= 0 : Boolean(naik);
  const offset = naik === undefined ? semi : arahNaik ? Math.abs(semi) : -Math.abs(semi);
  return teks
    .split('\n')
    .map((b) => b.split(/(\s+)/).map((t) => geserTokenChord(t, offset, arahNaik)).join(''))
    .join('\n');
}

// ---- #282 SRT ↔ teks ----
/** @param {number} totalDetik @returns {string} */
function formatWaktuSrt(totalDetik) {
  const ms = Math.max(0, Math.round(totalDetik * 1000));
  return `${pad(Math.floor(ms / 3_600_000))}:${pad(Math.floor(ms / 60_000) % 60)}:${pad(Math.floor(ms / 1000) % 60)},${String(ms % 1000).padStart(3, '0')}`;
}

/** Ambil teks polos dari SRT: buang nomor urut & timestamp, sisakan isi tiap blok.
 * @param {string} srt @returns {string} */
export function srtKeTeks(srt) {
  const raw = String(srt ?? '');
  if (!raw.trim()) throw new Error('Input SRT kosong.');
  const blok = raw.split(/\r?\n\r?\n/).filter((b) => b.trim());
  const hasil = [];
  for (let i = 0; i < blok.length; i++) {
    const baris = blok[i].split(/\r?\n/);
    const idx = baris.findIndex((l) => l.includes('-->'));
    if (idx === -1) throw new Error(`SRT tidak valid: blok ke-${i + 1} tidak punya baris timestamp "-->".`);
    hasil.push(baris.slice(idx + 1).join('\n').trim());
  }
  return hasil.join('\n\n');
}

/** Bungkus teks jadi SRT valid: tiap blok (dipisah baris kosong) jadi satu cue
 * berdurasi `durasiDetik`, berurutan dari 00:00:00,000.
 * @param {string} teks @param {{ durasiDetik?: number }} [opts] @returns {string} */
export function teksKeSrt(teks, { durasiDetik = 3 } = {}) {
  const raw = String(teks ?? '');
  if (!raw.trim()) throw new Error('Teks untuk SRT kosong.');
  const durasi = Number(durasiDetik ?? 3);
  if (!Number.isFinite(durasi) || durasi <= 0) throw new Error(`Durasi harus angka detik lebih dari 0, dapat ${durasiDetik}.`);
  return raw
    .split(/\r?\n\s*\r?\n/)
    .filter((b) => b.trim())
    .map((isi, i) => {
      const mulai = i * durasi;
      return `${i + 1}\n${formatWaktuSrt(mulai)} --> ${formatWaktuSrt(mulai + durasi)}\n${isi.trim()}`;
    })
    .join('\n\n');
}

// ---- #293 Validator JSON Schema sederhana ----
const TIPE_JSON = ['string', 'number', 'boolean', 'array', 'object', 'null'];

/** @param {any} v @param {string} tipe @returns {boolean} */
function cocokTipe(v, tipe) {
  if (tipe === 'null') return v === null;
  if (tipe === 'array') return Array.isArray(v);
  if (tipe === 'object') return typeof v === 'object' && v !== null && !Array.isArray(v);
  if (tipe === 'number') return typeof v === 'number' && Number.isFinite(v);
  return typeof v === tipe;
}

/** @param {any} v @param {{ type?: string, required?: string[], properties?: Record<string, any>, items?: any, enum?: any[], minimum?: number, maximum?: number, minLength?: number, maxLength?: number, minItems?: number }} sk @param {string} path @param {string[]} errors @returns {void} */
function cekNilai(v, sk, path, errors) {
  const tipe = typeof sk.type === 'string' ? sk.type : null;
  if (tipe && TIPE_JSON.includes(tipe) && !cocokTipe(v, tipe)) {
    errors.push(`${path} harus ${tipe}.`);
    return;
  }
  if (Array.isArray(sk.enum) && !sk.enum.includes(v)) {
    errors.push(`${path} harus salah satu dari ${sk.enum.join(', ')}.`);
  }
  if (tipe === 'string') {
    if (typeof sk.minLength === 'number' && v.length < sk.minLength) errors.push(`${path} minimal ${sk.minLength} karakter.`);
    if (typeof sk.maxLength === 'number' && v.length > sk.maxLength) errors.push(`${path} maksimal ${sk.maxLength} karakter.`);
  }
  if (tipe === 'number') {
    if (typeof sk.minimum === 'number' && v < sk.minimum) errors.push(`${path} harus minimal ${sk.minimum}.`);
    if (typeof sk.maximum === 'number' && v > sk.maximum) errors.push(`${path} harus maksimal ${sk.maximum}.`);
  }
  if (tipe === 'array') {
    if (typeof sk.minItems === 'number' && v.length < sk.minItems) errors.push(`${path} minimal ${sk.minItems} item.`);
    if (sk.items) v.forEach((/** @type {any} */ item, /** @type {number} */ i) => cekNilai(item, sk.items, `${path}[${i}]`, errors));
  }
  if (tipe === 'object') {
    for (const k of sk.required ?? []) {
      if (!Object.hasOwn(v, k)) errors.push(`${path}.${k} wajib ada.`);
    }
    for (const [k, sub] of Object.entries(sk.properties ?? {})) {
      if (Object.hasOwn(v, k)) cekNilai(v[k], sub, `${path}.${k}`, errors);
    }
  }
}

/** Validasi data terhadap JSON Schema sederhana: type, required[], properties, items,
 * enum, minimum/maximum, minLength/maxLength, minItems. Pesan error path-aware.
 * @param {any} data
 * @param {{ type?: string, required?: string[], properties?: Record<string, any>, items?: any, enum?: any[], minimum?: number, maximum?: number, minLength?: number, maxLength?: number, minItems?: number }} schema
 * @returns {{ valid: boolean, errors: string[] }} */
export function jsonValidate(data, schema) {
  if (!schema || typeof schema !== 'object' || Array.isArray(schema)) {
    throw new Error('Schema harus object berisi type/properties/required, dst.');
  }
  const errors = [];
  cekNilai(data, schema, 'data', errors);
  return { valid: errors.length === 0, errors };
}

// ---- #294 Bank regex siap pakai ----
/** @type {Array<{ nama: string, regex: RegExp, contoh: string, arti: string }>} */
const REGEX_BANK = [
  { nama: 'email', regex: /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/, contoh: 'budi.santoso@mail.co.id', arti: 'Alamat email standar (nama@domain.ekstensi).' },
  { nama: 'url', regex: /https?:\/\/[^\s"'<>]+/, contoh: 'https://contoh.id/artikel?hal=2', arti: 'URL http/https sampai spasi atau tanda kutip.' },
  { nama: 'domain', regex: /\b(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}\b/i, contoh: 'tokoku.co.id', arti: 'Nama domain dengan ekstensi minimal 2 huruf.' },
  { nama: 'ipv4', regex: /\b(?:(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)\.){3}(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)\b/, contoh: '192.168.1.10', arti: 'Alamat IPv4 dengan oktaf 0-255.' },
  { nama: 'tanggal-iso', regex: /\b\d{4}-\d{2}-\d{2}\b/, contoh: '2027-01-15', arti: 'Tanggal ISO 8601 tahun-bulan-tanggal.' },
  { nama: 'tanggal-id', regex: /\b[0-3]?\d[/\-][01]?\d[/\-]\d{2,4}\b/, contoh: '15/01/2027', arti: 'Tanggal gaya Indonesia tanggal/bulan/tahun.' },
  { nama: 'waktu', regex: /\b(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d)?\b/, contoh: '14:30', arti: 'Jam 24 jam HH:mm dengan detik opsional.' },
  { nama: 'hp-id', regex: /(?:\+62|62|0)8[1-9]\d{6,10}/, contoh: '081234567890', arti: 'Nomor ponsel Indonesia format 08xx atau +62 8xx.' },
  { nama: 'plat-nomor', regex: /\b[A-Z]{1,2}\s?\d{1,4}\s?[A-Z]{0,3}\b/, contoh: 'B 1234 XYZ', arti: 'Plat nomor kendaraan Indonesia.' },
  { nama: 'nik', regex: /\b\d{16}\b/, contoh: '3171234567890001', arti: 'NIK KTP 16 digit.' },
  { nama: 'no-rekening', regex: /\b\d{10,16}\b/, contoh: '1234567890', arti: 'Nomor rekening bank 10-16 digit.' },
  { nama: 'postal-id', regex: /\b[1-9]\d{4}\b/, contoh: '10110', arti: 'Kode pos Indonesia 5 digit.' },
  { nama: 'slug', regex: /^[a-z0-9]+(?:-[a-z0-9]+)*$/, contoh: 'judul-artikel-keren', arti: 'Slug URL huruf kecil dipisah tanda minus.' },
  { nama: 'hex-color', regex: /#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})\b/, contoh: '#1a2b3c', arti: 'Kode warna HEX CSS 3 atau 6 digit.' },
  { nama: 'hex-angka', regex: /\b0x[0-9a-fA-F]+\b/, contoh: '0xFF00AA', arti: 'Bilangan heksadesimal berawalan 0x.' },
  { nama: 'base64', regex: /^[A-Za-z0-9+/]+={0,2}$/, contoh: 'aGVsbG8=', arti: 'String base64 (huruf, angka, +, /, padding =).' },
  { nama: 'html-tag', regex: /<\/?[a-zA-Z][a-zA-Z0-9]*(?:\s[^<>]*)?>/, contoh: '<div class="kartu">', arti: 'Tag HTML pembuka/penutup dengan atribut.' },
  { nama: 'koordinat', regex: /-?\d{1,3}\.\d+,\s?-?\d{1,3}\.\d+/, contoh: '-6.2000, 106.8166', arti: 'Pasangan koordinat lintang,bujur desimal.' },
  { nama: 'hashtag', regex: /#[A-Za-z0-9_]+/, contoh: '#pagiCeria', arti: 'Hashtag media sosial tanpa spasi.' },
  { nama: 'mention', regex: /@[A-Za-z0-9_.]+/, contoh: '@budi_santoso', arti: 'Mention username dengan awalan @.' },
  { nama: 'kartu-kredit', regex: /\b(?:\d{4}[ -]?){3}\d{4}\b/, contoh: '4111 1111 1111 1111', arti: 'Nomor kartu kredit 16 digit berkelompok 4.' },
  { nama: 'semver', regex: /\b\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?(?:\+[0-9A-Za-z.-]+)?\b/, contoh: '1.4.2-beta.1', arti: 'Versi semantik major.minor.patch (+prarilis).' },
  { nama: 'uuid', regex: /\b[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}\b/, contoh: '550e8400-e29b-41d4-a716-446655440000', arti: 'UUID format 8-4-4-4-12.' },
  { nama: 'md5', regex: /\b[0-9a-fA-F]{32}\b/, contoh: 'd41d8cd98f00b204e9800998ecf8427e', arti: 'Hash MD5 32 digit heksadesimal.' },
  { nama: 'emoji', regex: /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u, contoh: '🔥', arti: 'Emoji umum blok simbol dan piktograf.' },
  { nama: 'link-wa', regex: /(?:wa\.me\/|api\.whatsapp\.com\/send\?phone=)\d{8,15}/, contoh: 'https://wa.me/6281234567890', arti: 'Tautan chat WhatsApp wa.me atau api.whatsapp.com.' },
  { nama: 'uang-rp', regex: /Rp\s?\d{1,3}(?:\.\d{3})+(?:,\d{2})?/, contoh: 'Rp1.250.000', arti: 'Nominal rupiah dengan pemisah ribuan titik.' },
];

/** Cari regex di bank berdasar nama. @param {string} nama @returns {{ nama: string, regex: RegExp, contoh: string, arti: string }} */
export function regexCari(nama) {
  const key = String(nama ?? '').trim().toLowerCase();
  const entri = REGEX_BANK.find((r) => r.nama === key);
  if (!entri) {
    throw new Error(`Regex "${nama}" tidak ada di bank. Pilihan: ${REGEX_BANK.map((r) => r.nama).join(', ')}.`);
  }
  return entri;
}

/** Uji teks terhadap regex bank; `groups` berisi named capture group bila ada.
 * @param {string} nama @param {string} teks @returns {{ match: boolean, cocok: string | null, groups: Record<string, string> | null }} */
export function regexTes(nama, teks) {
  const { regex } = regexCari(nama);
  const m = regex.exec(String(teks ?? ''));
  return { match: Boolean(m), cocok: m ? m[0] : null, groups: m?.groups ?? null };
}

// ---- #295 Formatter SQL ----
const SQL_KATA = [
  'INSERT INTO', 'GROUP BY', 'ORDER BY', 'INNER JOIN', 'LEFT JOIN', 'RIGHT JOIN',
  'FULL JOIN', 'CROSS JOIN', 'UNION ALL', 'SELECT', 'FROM', 'WHERE', 'HAVING',
  'LIMIT', 'OFFSET', 'VALUES', 'UPDATE', 'SET', 'DELETE', 'JOIN', 'ON', 'AND',
  'OR', 'NOT', 'AS', 'DISTINCT',
];

/** Rapikan SQL sederhana: keyword utama jadi huruf besar, newline sebelum klausa,
 * ON/AND/OR di-indent. Isi string literal dibiarkan utuh.
 * @param {string} sql @returns {string} */
export function sqlFormat(sql) {
  const raw = String(sql ?? '').trim();
  if (!raw) throw new Error('SQL kosong.');
  const simpan = [];
  const aman = raw.replace(/'(?:[^']|'')*'|"(?:[^"]|"")*"/g, (m) => {
    simpan.push(m);
    return `\u0000${simpan.length - 1}\u0000`;
  });
  let rata = aman.replace(/\s+/g, ' ');
  for (const kata of SQL_KATA) {
    rata = rata.replace(new RegExp(`\\b${kata}\\b`, 'gi'), kata);
  }
  rata = rata
    .replace(/\b(FROM|WHERE|GROUP BY|ORDER BY|HAVING|LIMIT|OFFSET|VALUES|SET|INNER JOIN|LEFT JOIN|RIGHT JOIN|FULL JOIN|CROSS JOIN|JOIN)\b/g, '\n$1')
    .replace(/\b(ON|AND|OR)\b/g, '\n  $1')
    .replace(/ +\n/g, '\n');
  return rata.replace(/\u0000(\d+)\u0000/g, (_, i) => simpan[Number(i)]).trim();
}

// ---- #296 Parser user-agent ----
/** @type {Array<[string, RegExp]>} */
const UA_BOT = [
  ['Googlebot', /Googlebot(?:\/([\d.]+))?/i],
  ['Bingbot', /bingbot(?:\/([\d.]+))?/i],
  ['WhatsApp', /WhatsApp\/([\d.]+)/i],
  ['TelegramBot', /TelegramBot(?:\/([\d.]+))?/i],
  ['Facebook', /facebookexternalhit(?:\/([\d.]+))?/i],
];
/** @type {Array<[string, RegExp]>} */
const UA_BROWSER = [
  ['Edge', /Edg(?:e|A|iOS)?\/([\d.]+)/],
  ['Opera', /(?:OPR|Opera)[\s/]([\d.]+)/],
  ['Firefox', /(?:Firefox|FxiOS)\/([\d.]+)/],
  ['Chrome', /(?:Chrome|CriOS)\/([\d.]+)/],
  ['Safari', /Version\/([\d.]+).*Safari/],
  ['Postman', /PostmanRuntime\/([\d.]+)/i],
  ['curl', /curl\/([\d.]+)/],
  ['wget', /Wget\/([\d.]+)/],
];

/** @param {string} ua @returns {string} */
function osDariUa(ua) {
  if (/iPhone|iPad|iPod/i.test(ua)) return 'iOS';
  if (/Android/i.test(ua)) return 'Android';
  if (/Windows/i.test(ua)) return 'Windows';
  if (/Mac OS X|Macintosh/i.test(ua)) return 'macOS';
  if (/Linux|X11/i.test(ua)) return 'Linux';
  return 'unknown';
}

/** Bedah string user-agent jadi info browser, OS, dan jenis perangkat.
 * UA tak dikenal atau kosong tetap menghasilkan objek (tanpa error).
 * @param {string} ua @returns {{ browser: string, versi: string | null, os: string, perangkat: 'desktop' | 'mobile' | 'bot' | 'unknown', bot: boolean }} */
export function uaParse(ua) {
  const raw = String(ua ?? '').trim();
  if (!raw) return { browser: 'unknown', versi: null, os: 'unknown', perangkat: 'unknown', bot: false };
  for (const [nama, re] of UA_BOT) {
    const m = raw.match(re);
    if (m) return { browser: nama, versi: m[1] ?? null, os: osDariUa(raw), perangkat: 'bot', bot: true };
  }
  for (const [nama, re] of UA_BROWSER) {
    const m = raw.match(re);
    if (m) {
      const os = osDariUa(raw);
      const perangkat = /Mobile|iPhone|iPad|Android/i.test(raw) ? 'mobile' : os !== 'unknown' ? 'desktop' : 'unknown';
      return { browser: nama, versi: m[1] ?? null, os, perangkat, bot: false };
    }
  }
  const os = osDariUa(raw);
  return { browser: 'unknown', versi: null, os, perangkat: os !== 'unknown' ? 'desktop' : 'unknown', bot: false };
}

// ---- #297 Kontras WCAG ----
/** Luminance relatif WCAG (0 = hitam, 1 = putih) dari warna HEX.
 * @param {string} h @returns {number} */
export function hexKeLum(h) {
  const { r, g, b } = hexRgb(h);
  const lin = (/** @type {number} */ c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

/** Rasio kontras WCAG dua warna HEX + level keterbacaan.
 * @param {string} warna1 @param {string} warna2
 * @returns {{ rasio: number, level: 'AAA' | 'AA' | 'AA-large' | 'gagal', lulusTeksNormal: boolean, lulusTeksBesar: boolean }} */
export function kontrasWCAG(warna1, warna2) {
  const l1 = hexKeLum(warna1);
  const l2 = hexKeLum(warna2);
  const hi = Math.max(l1, l2);
  const lo = Math.min(l1, l2);
  const rasio = Math.round(((hi + 0.05) / (lo + 0.05)) * 100) / 100;
  const level = rasio >= 7 ? 'AAA' : rasio >= 4.5 ? 'AA' : rasio >= 3 ? 'AA-large' : 'gagal';
  return { rasio, level, lulusTeksNormal: rasio >= 4.5, lulusTeksBesar: rasio >= 3 };
}

// ---- #298 Dummy data ----
const NAMA_DEPAN = ['Budi', 'Siti', 'Agus', 'Dewi', 'Rudi', 'Ani', 'Joko', 'Sri', 'Andi', 'Rina', 'Bambang', 'Wati', 'Eko', 'Nur', 'Hendra', 'Maya', 'Fajar', 'Lestari', 'Doni', 'Putri'];
const NAMA_BELAKANG = ['Santoso', 'Wijaya', 'Saputra', 'Hidayat', 'Nugroho', 'Pratama', 'Wibowo', 'Firmansyah', 'Kurniawan', 'Halim', 'Suryana', 'Maulana', 'Setiawan', 'Gunawan', 'Hartono', 'Susanto', 'Kusuma', 'Purnama', 'Anggara', 'Ramadhan'];
const DOMAIN_EMAIL = ['gmail.com', 'yahoo.co.id', 'mail.co.id'];
const JALAN = ['Jl. Merdeka', 'Jl. Sudirman', 'Jl. Gatot Subroto', 'Jl. Diponegoro', 'Jl. Ahmad Yani', 'Jl. Gajah Mada', 'Jl. Hayam Wuruk', 'Jl. Cempaka', 'Jl. Melati', 'Jl. Kenanga'];
const KOTA = ['Jakarta Pusat', 'Bandung', 'Surabaya', 'Yogyakarta', 'Semarang', 'Medan', 'Makassar', 'Denpasar'];
const PERUSAHAAN = ['PT Maju Jaya', 'PT Sentosa Abadi', 'CV Karya Mandiri', 'PT Nusantara Tech', 'PT Bumi Persada', 'CV Sinar Harapan', 'PT Delta Prima', 'PT Cahaya Timur', 'CV Mitra Usaha', 'PT Garuda Mas'];
const FIELD_DUMMY = ['nama', 'email', 'hp', 'alamat', 'umur', 'tanggal', 'perusahaan'];

/** @param {string} field @param {() => number} rand @returns {string | number} */
function nilaiDummy(field, rand) {
  switch (field) {
    case 'nama':
      return `${pilih(NAMA_DEPAN, rand)} ${pilih(NAMA_BELAKANG, rand)}`;
    case 'email':
      return `${pilih(NAMA_DEPAN, rand).toLowerCase()}.${pilih(NAMA_BELAKANG, rand).toLowerCase()}${angkaAntara(10, 99, rand)}@${pilih(DOMAIN_EMAIL, rand)}`;
    case 'hp':
      return `628${String(angkaAntara(0, 99_999_999, rand)).padStart(8, '0')}`;
    case 'alamat':
      return `${pilih(JALAN, rand)} No.${angkaAntara(1, 150, rand)}, ${pilih(KOTA, rand)} ${angkaAntara(10000, 99999, rand)}`;
    case 'umur':
      return angkaAntara(17, 70, rand);
    case 'tanggal':
      return tanggalAcak(rand);
    default:
      return pilih(PERUSAHAAN, rand);
  }
}

/** Susun array dummy data orang Indonesia. `rand` bisa diinjeksi agar hasil deterministik.
 * @param {{ jumlah?: number, locale?: string, fields?: string[], rand?: () => number }} [opts]
 * @returns {Array<Record<string, string | number>>} */
export function dummyData(opts = {}) {
  const { jumlah = 1, locale = 'id', fields, rand = Math.random } = opts ?? {};
  if (locale !== 'id') throw new Error(`Locale "${locale}" belum tersedia — pakai "id".`);
  if (!Number.isInteger(jumlah) || jumlah < 1 || jumlah > 100) throw new Error(`Jumlah harus angka bulat 1-100, dapat ${jumlah}.`);
  const daftar = fields ?? ['nama', 'email', 'hp', 'umur'];
  if (daftar.length === 0) throw new Error('Fields dummy kosong — isi minimal satu field.');
  for (const f of daftar) {
    if (!FIELD_DUMMY.includes(f)) throw new Error(`Field "${f}" tidak dikenal. Pilihan: ${FIELD_DUMMY.join(', ')}.`);
  }
  if (typeof rand !== 'function') throw new Error('rand harus fungsi.');
  return Array.from({ length: jumlah }, () => {
    /** @type {Record<string, string | number>} */
    const obj = {};
    for (const f of daftar) obj[f] = nilaiDummy(f, rand);
    return obj;
  });
}

// ---- #299 Grafik ASCII ----
/** Bar chart vertikal pakai █ (terisi) dan ░ (kosong) plus sumbu nilai & label kolom.
 * @param {{ data?: number[], tinggi?: number, label?: string[] }} [opts] @returns {string} */
export function grafikAscii(opts = {}) {
  const { data, tinggi = 8, label } = opts ?? {};
  if (!Array.isArray(data) || data.length === 0) throw new Error('Data grafik kosong — isi array angka ≥ 0.');
  if (data.length > 40) throw new Error(`Maksimal 40 bar, dapat ${data.length}.`);
  for (let i = 0; i < data.length; i++) {
    if (typeof data[i] !== 'number' || !Number.isFinite(data[i]) || data[i] < 0) {
      throw new Error(`data[${i}] harus angka ≥ 0, dapat ${data[i]}.`);
    }
  }
  const tg = tinggi ?? 8;
  if (!Number.isInteger(tg) || tg < 6 || tg > 20) throw new Error(`Tinggi harus angka bulat 6-20, dapat ${tinggi}.`);
  if (label !== undefined && (!Array.isArray(label) || label.length !== data.length)) {
    throw new Error('Jumlah label harus sama dengan jumlah data.');
  }
  const maks = Math.max(...data);
  const lebarNilai = String(Math.round(maks)).length;
  const lebarBar = 3;
  const baris = [];
  for (let i = 0; i < tg; i++) {
    const penuh = maks === 0 ? data.map(() => false) : data.map((v) => v * tg >= (tg - i) * maks - 1e-9);
    const sel = penuh.map((p) => (p ? '█'.repeat(lebarBar) : '░'.repeat(lebarBar)));
    const kiri = i === 0 ? String(Math.round(maks)).padStart(lebarNilai) : i === tg - 1 ? '0'.padStart(lebarNilai) : ' '.repeat(lebarNilai);
    baris.push(`${kiri} │ ${sel.join(' ')}`);
  }
  if (label) {
    baris.push(`${' '.repeat(lebarNilai + 3)}${label.map((l) => String(l).slice(0, lebarBar).padEnd(lebarBar)).join(' ')}`);
  }
  return baris.join('\n');
}

/** Sparkline satu baris pakai blok ▁▂▃▄▅▆▇█ (min → ▁, maks → █).
 * @param {number[]} data @returns {string} */
export function sparkline(data) {
  if (!Array.isArray(data) || data.length === 0) throw new Error('Data sparkline kosong.');
  for (const v of data) {
    if (typeof v !== 'number' || !Number.isFinite(v)) throw new Error(`Nilai sparkline harus angka, dapat ${v}.`);
  }
  const min = Math.min(...data);
  const maks = Math.max(...data);
  if (maks === min) return '▄'.repeat(data.length);
  const BLOK = '▁▂▃▄▅▆▇█';
  return data.map((v) => BLOK[Math.min(7, Math.floor(((v - min) / (maks - min)) * 8))]).join('');
}

// ---- #300 Mock API dari skema ----
const TIPE_MOCK = ['nama', 'email', 'angka', 'boolean', 'tanggal', 'uuid'];
const HEXA = '0123456789abcdef';

/** @param {string} tipe @param {() => number} rand @returns {string | number | boolean} */
function nilaiMock(tipe, rand) {
  if (tipe === 'nama') return `${pilih(NAMA_DEPAN, rand)} ${pilih(NAMA_BELAKANG, rand)}`;
  if (tipe === 'email') {
    return `${pilih(NAMA_DEPAN, rand).toLowerCase()}.${pilih(NAMA_BELAKANG, rand).toLowerCase()}${angkaAntara(10, 99, rand)}@${pilih(DOMAIN_EMAIL, rand)}`;
  }
  if (tipe === 'angka') return angkaAntara(1, 1000, rand);
  if (tipe === 'boolean') return rand() < 0.5;
  if (tipe === 'tanggal') return tanggalAcak(rand);
  const hex = (/** @type {number} */ n) => Array.from({ length: n }, () => HEXA[Math.floor(rand() * 16)]).join('');
  return `${hex(8)}-${hex(4)}-4${hex(3)}-${'89ab'[Math.floor(rand() * 4)]}${hex(3)}-${hex(12)}`;
}

/** Bikin body JSON dummy dari skema endpoint: { path, method?, fields: [{ nama, tipe }] }.
 * Tipe: nama, email, angka, boolean, tanggal, uuid. `rand` bisa diinjeksi.
 * @param {{ path?: string, method?: string, fields?: Array<{ nama?: string, tipe?: string }> }} schema
 * @param {{ rand?: () => number }} [opts]
 * @returns {Record<string, string | number | boolean>} */
export function mockApi(schema, opts = {}) {
  if (!schema || typeof schema !== 'object') throw new Error('Schema mock API kosong.');
  const { rand = Math.random } = opts ?? {};
  const path = String(schema.path ?? '').trim();
  if (!path.startsWith('/')) throw new Error(`Path mock harus diawali "/", dapat "${schema.path}".`);
  if (typeof rand !== 'function') throw new Error('rand harus fungsi.');
  const fields = schema.fields;
  if (!Array.isArray(fields) || fields.length === 0) throw new Error('Fields mock API kosong — isi minimal satu field.');
  /** @type {Record<string, string | number | boolean>} */
  const body = {};
  for (const f of fields) {
    const nama = String(f?.nama ?? '').trim();
    if (!nama) throw new Error('Setiap field mock butuh "nama".');
    const tipe = String(f?.tipe ?? '');
    if (!TIPE_MOCK.includes(tipe)) {
      throw new Error(`Tipe "${tipe}" tidak dikenal di field "${nama}". Pilihan: ${TIPE_MOCK.join(', ')}.`);
    }
    body[nama] = nilaiMock(tipe, rand);
  }
  return body;
}

/** Bungkus hasil mockApi jadi respons HTTP: { status: 200, body }.
 * @param {{ path?: string, method?: string, fields?: Array<{ nama?: string, tipe?: string }> }} schema
 * @param {{ rand?: () => number }} [opts]
 * @returns {{ status: number, body: Record<string, string | number | boolean> }} */
export function mockResponse(schema, opts = {}) {
  return { status: 200, body: mockApi(schema, opts) };
}
