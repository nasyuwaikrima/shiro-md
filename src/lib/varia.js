// Fitur varia (10 fitur sisa + helper, tanpa jaringan kecuali gambar lokal
// via sharp): welcome card bergambar untuk member baru, kartu aturan grup,
// papan FAQ tersemat per grup, panduan perawatan hewan peliharaan, pencatat
// vaksin & grooming hewan, tips perawatan rumah, pencatat portofolio aset,
// info transportasi umum lokal, pencari kuliner daerah, dan checklist
// umrah/haji. Persisten dalam tiga file: faqgrup.json (per grup),
// peliharaan.json dan aset.json (per pengguna); sisanya data tanam murni.
// Fungsi gambar: buffer masuk → { buffer, info, teks } keluar (pola media2).
// Dipakai command .welcomecard .rulescard .faq .peliharaan .vaksinhewan
// .rumahperawatan .aset .transportasi .kuliner .umrah.

import path from 'node:path';
import sharp from 'sharp';
import { DATA_DIR } from '../paths.js';
import { JsonStore } from '../infrastructure/storage/json-store.js';

const DAY_MS = 86_400_000;
const WIB_MS = 7 * 3_600_000;

/** Lebar kartu welcome (px). */
export const WELCOME_LEBAR = 1080;
/** Tinggi kartu welcome (px). */
export const WELCOME_TINGGI = 600;
/** Lebar kartu aturan grup (px). */
export const RULES_LEBAR = 1080;
/** Tinggi kartu aturan grup (px). */
export const RULES_TINGGI = 1350;

/** File data papan FAQ grup. */
export const FAQ_DB = path.join(DATA_DIR, 'faqgrup.json');
/** Batas FAQ tersemat per grup. */
export const FAQ_MAKS = 10;

/** File data catatan perawatan hewan. */
export const PELIHARAAN_DB = path.join(DATA_DIR, 'peliharaan.json');
/** Jenis perawatan hewan yang bisa dicatat. */
export const VAKSIN_JENIS = ['vaksin', 'grooming', 'obat_cacing', 'vet'];
/** Interval jatuh tempo per jenis perawatan (hari) sejak tanggal terakhir. */
export const INTERVAL_HARI = /** @type {Record<string, number>} */ ({ vaksin: 90, grooming: 30, obat_cacing: 90, vet: 180 });

/** File data portofolio aset. */
export const ASET_DB = path.join(DATA_DIR, 'aset.json');
/** Jenis aset yang didukung. */
export const ASET_JENIS = ['emas', 'saham', 'reksadana', 'properti', 'kendaraan', 'tabungan', 'crypto'];
/** Jenis aset yang dihitung likuid saat rekap diversifikasi. */
export const ASET_LIKUID = ['tabungan', 'emas', 'reksadana'];
/** Batas aset per pengguna. */
export const ASET_MAKS = 100;

/** Jenis ibadah yang didukung checklist. */
export const UMRAH_JENIS = ['umrah', 'haji'];

const UCAPAN_BAWAAN = 'Selamat bergabung!';
const RULES_MAKS = 10;

const DISCLAIMER_PELIHARAAN = '_Panduan ini untuk perawatan harian — kalau hewan terlihat sakit (nolak makan, lesu, atau perilaku berubah drastis), segera bawa ke dokter hewan._';
const DISCLAIMER_VAKSIN = '_Jadwal di bantu hitung otomatis dari tanggal terakhir — dosisi dan lanjutan tetap ikut anjuran dokter hewan._';
const DISCLAIMER_RUMAH = '_Frekuensi di atas patokan rumah tropis pada umumnya — sesuaikan dengan usia rumah, cuaca, dan kesibukanmu._';
const DISCLAIMER_ASET = '_Bukan saran investasi — ini rekap pencatatan pribadi; risiko keputusan jual/beli tetap di kamu._';
const DISCLAIMER_TRANSPORT = '_Tarif & rute per 2024-2025 dan bisa berubah — cek aplikasi resmi operator (Tije, Teman Bus, dsb.) sebelum berangkat._';
const DISCLAIMER_KULINER = '_Deskripsi edukasi umum — rasa, harga, dan keaslian berbeda di tiap penjual._';
const DISCLAIMER_IBADAH = '_Gunakan travel PPIH resmi yang terdaftar di Kemenag (ppih.kemenag.go.id). Angka di sini estimasi edukasi 2025, bukan tarif resmi._';

const NAMA_BULAN = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli',
  'Agustus', 'September', 'Oktober', 'November', 'Desember',
];

const rupiah = (nilai) => `Rp ${Math.round(Number(nilai) || 0).toLocaleString('id-ID')}`;

// ── Helper umum ─────────────────────────────────────────────────────────────

/** Salin dalam (JSON) supaya pemanggil tidak memegang referensi db. @template T @param {T} x @returns {T} */
function salin(x) { return JSON.parse(JSON.stringify(x)); }

/** @param {unknown} teks */
function norm(teks) {
  return String(teks ?? '').toLowerCase().replace(/[^a-z0-9]+/g, '').trim();
}

/** @param {unknown} userId @returns {string} */
function cekUserId(userId) {
  const id = String(userId ?? '').trim();
  if (!id) throw new Error('User ID wajib diisi.');
  return id;
}

/** @param {unknown} chatId @returns {string} */
function cekChatId(chatId) {
  const id = String(chatId ?? '').trim();
  if (!id) throw new Error('Chat ID wajib diisi.');
  return id;
}

/** @param {unknown} nilai @param {string} pesan @param {number} min @param {number} maks @returns {string} */
function teks(nilai, pesan, min, maks) {
  const s = String(nilai ?? '').trim();
  if (s.length < min || s.length > maks) throw new Error(pesan);
  return s;
}

/** @param {unknown} nilai @param {string} pesan @param {number} min @param {number} maks @returns {number} */
function angkaInt(nilai, pesan, min, maks) {
  const n = Math.round(Number(nilai));
  if (!Number.isFinite(n) || n < min || n > maks) throw new Error(pesan);
  return n;
}

/** @param {unknown} nilai @param {string} nama @param {number} min @param {number} max @returns {number} */
function cekRentang(nilai, nama, min, max) {
  const n = Number(nilai);
  if (!Number.isFinite(n) || n < min || n > max) {
    throw new Error(`${nama} harus angka ${min.toLocaleString('id-ID')}-${max.toLocaleString('id-ID')}.`);
  }
  return n;
}

const HEX_RE = /^#[0-9a-f]{6}$/i;

/** @param {unknown} nilai @param {string} nama @param {string} bawaan @returns {string} */
function cekHex(nilai, nama, bawaan) {
  if (nilai === null || nilai === undefined || nilai === '') return bawaan;
  const warna = String(nilai).trim();
  if (!HEX_RE.test(warna)) throw new Error(`${nama} harus kode hex 6 digit, contoh ${bawaan}.`);
  return warna.toLowerCase();
}

/** @param {unknown} buffer @param {string} [nama] @returns {Buffer} */
function cekBuffer(buffer, nama = 'Gambar') {
  const b = Buffer.isBuffer(buffer) ? buffer : buffer instanceof Uint8Array ? Buffer.from(buffer) : null;
  if (!b || b.length === 0) throw new Error(`${nama} wajib berupa buffer yang tidak kosong.`);
  return b;
}

/** @param {unknown} nilai @param {string} pesan @param {number} min @param {number} maks @returns {string} */
function cekTeksPendek(nilai, pesan, min, maks) {
  const s = String(nilai ?? '').trim();
  if (s.length < min || s.length > maks) throw new Error(pesan);
  return s;
}

/** @param {unknown} teks */
function escapeXml(teks) {
  return String(teks ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * Pecah teks jadi baris ≤ maks karakter (kata utuh; kata super panjang dipotong).
 * @param {unknown} teks @param {number} maks @returns {string[]}
 */
function wrapTeks(teks, maks) {
  const kata = [];
  for (const k of String(teks ?? '').split(/\s+/).filter(Boolean)) {
    if (k.length > maks) for (let i = 0; i < k.length; i += maks) kata.push(k.slice(i, i + maks));
    else kata.push(k);
  }
  /** @type {string[]} */
  const baris = [];
  let saat = '';
  for (const k of kata) {
    if (!saat) saat = k;
    else if ((saat + ' ' + k).length <= maks) saat += ' ' + k;
    else {
      baris.push(saat);
      saat = k;
    }
  }
  if (saat) baris.push(saat);
  return baris;
}

/** Tanggal WIB (UTC+7) dalam format YYYY-MM-DD. @param {number} [now] @returns {string} */
function wibTanggal(now = Date.now()) {
  return new Date(Number(now) + WIB_MS).toISOString().slice(0, 10);
}

/** @param {string} iso @returns {string} */
function tanggalIndo(iso) {
  const [t, b, h] = String(iso).split('-').map(Number);
  if (!t || !b || !h || b < 1 || b > 12) return String(iso);
  return `${h} ${NAMA_BULAN[b - 1]} ${t}`;
}

/** Validasi tanggal 'YYYY-MM-DD' — harus tanggal kalender sungguhan. @param {unknown} iso @param {string} nama @returns {string} */
function tanggalValidIso(iso, nama) {
  const s = String(iso ?? '').trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) throw new Error(`${nama} harus format YYYY-MM-DD, contoh 2026-05-10.`);
  const t = Date.parse(`${s}T00:00:00Z`);
  if (!Number.isFinite(t) || new Date(t).toISOString().slice(0, 10) !== s) throw new Error(`${nama} tidak valid: ${s} bukan tanggal nyata.`);
  return s;
}

/** Id berikutnya = id terbesar + 1 (tetap stabil walau entri lama dihapus). @param {{ id: number }[]} daftar @returns {number} */
function idBerikut(daftar) {
  let maks = 0;
  for (const e of daftar) if (Number(e.id) > maks) maks = Number(e.id);
  return maks + 1;
}

/**
 * Peta alias bank data tanam: kunci ternormalisasi → kunci asli, plus alias ekstra.
 * @param {Record<string, any>} bank @param {Record<string, string>} ekstra @returns {Record<string, string>}
 */
function aliasDari(bank, ekstra) {
  /** @type {Record<string, string>} */
  const m = {};
  for (const k of Object.keys(bank)) m[norm(k)] = k;
  Object.assign(m, ekstra);
  return m;
}

/** Cari entri bank via kunci ternormalisasi + alias; error Indonesia + daftar pilihan. @param {unknown} nilai @param {string} nama @param {Record<string, any>} bank @param {Record<string, string>} alias @param {string} daftarPilihan @returns {{ kunci: string, data: any }} */
function cariBank(nilai, nama, bank, alias, daftarPilihan) {
  const kunci = norm(nilai);
  const dipetakan = alias[kunci] ?? kunci;
  if (!kunci || !bank[dipetakan]) {
    throw new Error(`"${String(nilai ?? '')}" tidak ada di bank ${nama}. Pilihan: ${daftarPilihan}.`);
  }
  return { kunci: dipetakan, data: bank[dipetakan] };
}

// ── 1. #169 Welcome card bergambar (murni, sharp → PNG 1080x600) ────────────

/**
 * Buat welcome card 1080x600 untuk member baru: latar gradien gelap,
 * avatar lingkaran, nama besar, nama grup, dan ucapan sambutan.
 * @param {Buffer | Uint8Array} avatarBuffer foto profil (PNG/JPG/WebP).
 * @param {{ nama?: unknown, grup?: unknown, ucapan?: unknown }} p nama wajib
 *   (1-40), nama grup wajib (1-60), ucapan opsional (1-80, bawaan
 *   'Selamat bergabung!').
 * @returns {Promise<{ buffer: Buffer, info: Record<string, any>, teks: string }>} PNG siap kirim.
 */
export async function welcomeCardBuat(avatarBuffer, p = {}) {
  const masukan = p ?? {};
  const b = cekBuffer(avatarBuffer, 'Avatar');
  const nm = cekTeksPendek(masukan.nama, 'Nama wajib 1-40 karakter.', 1, 40);
  const gr = cekTeksPendek(masukan.grup, 'Nama grup wajib 1-60 karakter.', 1, 60);
  const uc = cekTeksPendek(masukan.ucapan ?? UCAPAN_BAWAAN, 'Ucapan maksimal 80 karakter.', 1, 80);

  const D = 240;
  const ax = Math.round((WELCOME_LEBAR - D) / 2);
  const ay = 48;
  const cx = ax + D / 2;
  const cy = ay + D / 2;

  let avatarLingkaran;
  try {
    const avatarKotak = await sharp(b).resize(D, D, { fit: 'cover', position: 'centre' }).png().toBuffer();
    const mask = Buffer.from(
      `<svg width="${D}" height="${D}" xmlns="http://www.w3.org/2000/svg"><circle cx="${D / 2}" cy="${D / 2}" r="${D / 2}" fill="#ffffff"/></svg>`,
    );
    avatarLingkaran = await sharp(avatarKotak).composite([{ input: mask, blend: 'dest-in' }]).png().toBuffer();
  } catch {
    throw new Error('Avatar bukan gambar yang valid (PNG/JPG/WebP).');
  }

  const namaPenuh = wrapTeks(nm, 16);
  const barisNama = namaPenuh.slice(0, 2);
  if (namaPenuh.length > 2) barisNama[1] = `${barisNama[1].slice(0, 14)}…`;
  const duaBaris = barisNama.length === 2;
  const fontNama = duaBaris ? 52 : 68;
  const yNama1 = duaBaris ? 372 : 386;
  const yGrup = duaBaris ? 480 : 462;
  const yUcapan = duaBaris ? 532 : 522;

  const ucapanPenuh = wrapTeks(uc, 46);
  const barisUcapan = ucapanPenuh.slice(0, 2);
  if (ucapanPenuh.length > 2) barisUcapan[1] = `${barisUcapan[1].slice(0, 44)}…`;
  const grTampil = gr.length > 46 ? `${gr.slice(0, 45)}…` : gr;

  const latar = Buffer.from(
    `<svg width="${WELCOME_LEBAR}" height="${WELCOME_TINGGI}" xmlns="http://www.w3.org/2000/svg">` +
    `<defs><linearGradient id="latar" x1="0" y1="0" x2="1" y2="1">` +
    `<stop offset="0" stop-color="#0b1220"/><stop offset="0.55" stop-color="#111c33"/><stop offset="1" stop-color="#243b55"/>` +
    `</linearGradient></defs>` +
    `<rect width="${WELCOME_LEBAR}" height="${WELCOME_TINGGI}" fill="url(#latar)"/>` +
    `<circle cx="985" cy="70" r="150" fill="#ffffff" fill-opacity="0.05"/>` +
    `<circle cx="70" cy="565" r="180" fill="#ffffff" fill-opacity="0.05"/>` +
    `<rect x="0" y="${WELCOME_TINGGI - 14}" width="${WELCOME_LEBAR}" height="14" fill="#f59e0b"/>` +
    `</svg>`,
  );

  const teksSvg = Buffer.from(
    `<svg width="${WELCOME_LEBAR}" height="${WELCOME_TINGGI}" xmlns="http://www.w3.org/2000/svg">` +
    `<circle cx="${cx}" cy="${cy}" r="${D / 2 + 6}" fill="none" stroke="#ffffff" stroke-opacity="0.75" stroke-width="5"/>` +
    `<text x="${WELCOME_LEBAR / 2}" y="${yNama1}" font-family="sans-serif" font-size="${fontNama}" font-weight="bold" fill="#ffffff" text-anchor="middle">${escapeXml(barisNama[0])}</text>` +
    (duaBaris
      ? `<text x="${WELCOME_LEBAR / 2}" y="${yNama1 + 56}" font-family="sans-serif" font-size="${fontNama}" font-weight="bold" fill="#ffffff" text-anchor="middle">${escapeXml(barisNama[1])}</text>`
      : '') +
    `<text x="${WELCOME_LEBAR / 2}" y="${yGrup}" font-family="sans-serif" font-size="38" fill="#e2e8f0" text-anchor="middle">${escapeXml(grTampil)}</text>` +
    barisUcapan.map((line, i) =>
      `<text x="${WELCOME_LEBAR / 2}" y="${yUcapan + i * 36}" font-family="sans-serif" font-size="30" font-style="italic" fill="#cbd5e1" text-anchor="middle">${escapeXml(line)}</text>`).join('') +
    `</svg>`,
  );

  const bufferHasil = await sharp(latar).composite([
    { input: avatarLingkaran, left: ax, top: ay },
    { input: teksSvg, left: 0, top: 0 },
  ]).png().toBuffer();

  return {
    buffer: bufferHasil,
    info: { lebar: WELCOME_LEBAR, tinggi: WELCOME_TINGGI, nama: nm, grup: gr, ucapan: uc, barisNama: barisNama.length },
    teks: `🖼️ *Welcome card ${WELCOME_LEBAR}x${WELCOME_TINGGI} siap* — ${nm} masuk grup ${gr}.`,
  };
}

// ── 2. #170 Kartu aturan grup (murni, sharp → PNG 1080x1350) ────────────────

/**
 * Buat kartu aturan grup 1080x1350: header judul berwarna, daftar aturan
 * bernomor dengan wrap otomatis, dan footer ajakan menaati aturan.
 * @param {{ judul?: unknown, aturan?: unknown, warna?: unknown }} p judul
 *   opsional (1-40, bawaan 'Aturan Grup'), aturan wajib array 1-10 string
 *   (3-80 karakter per item), warna header opsional hex (bawaan #1e3a8a).
 * @returns {Promise<{ buffer: Buffer, info: Record<string, any>, teks: string }>} PNG siap kirim.
 */
export async function rulesCardBuat(p = {}) {
  const masukan = p ?? {};
  const j = cekTeksPendek(masukan.judul ?? 'Aturan Grup', 'Judul wajib 1-40 karakter.', 1, 40);
  if (!Array.isArray(masukan.aturan) || masukan.aturan.length === 0) {
    throw new Error('Aturan wajib berupa array 1-10 string.');
  }
  if (masukan.aturan.length > RULES_MAKS) throw new Error(`Maksimal ${RULES_MAKS} aturan.`);
  const daftar = masukan.aturan.map((v, i) => cekTeksPendek(v, `Aturan #${i + 1} wajib 3-80 karakter.`, 3, 80));
  const w = cekHex(masukan.warna, 'Warna', '#1e3a8a');

  const judulBaris = wrapTeks(j, 18).slice(0, 2);
  const duaBarisJudul = judulBaris.length === 2;
  const headerTinggi = duaBarisJudul ? 250 : 210;
  const fontJudul = duaBarisJudul ? 50 : 60;
  const judulY = duaBarisJudul ? [108, 164] : [Math.round(headerTinggi / 2) + 20];
  const FOOTER_TINGGI = 96;
  const footerY = RULES_TINGGI - FOOTER_TINGGI;

  /** @type {string[]} */
  const el = [
    `<rect width="${RULES_LEBAR}" height="${RULES_TINGGI}" fill="#f8fafc"/>`,
    `<rect width="${RULES_LEBAR}" height="${headerTinggi}" fill="${w}"/>`,
    ...judulBaris.map((line, i) =>
      `<text x="${RULES_LEBAR / 2}" y="${judulY[i]}" font-family="sans-serif" font-size="${fontJudul}" font-weight="bold" fill="#ffffff" text-anchor="middle">${escapeXml(line)}</text>`),
    `<rect x="${RULES_LEBAR / 2 - 90}" y="${headerTinggi - 26}" width="180" height="8" rx="4" fill="#ffffff" fill-opacity="0.7"/>`,
    `<rect x="0" y="${footerY}" width="${RULES_LEBAR}" height="${FOOTER_TINGGI}" fill="${w}"/>`,
    `<text x="${RULES_LEBAR / 2}" y="${footerY + 58}" font-family="sans-serif" font-size="32" fill="#ffffff" text-anchor="middle">Patuhi aturan agar nyaman bersama</text>`,
  ];

  let y = headerTinggi + 64;
  daftar.forEach((atur, i) => {
    const baris = wrapTeks(atur, 44);
    el.push(`<text x="88" y="${y}" font-family="sans-serif" font-size="34" font-weight="bold" fill="${w}">${i + 1}.</text>`);
    baris.forEach((line, li) => {
      el.push(`<text x="152" y="${y + li * 40}" font-family="sans-serif" font-size="30" fill="#0f172a">${escapeXml(line)}</text>`);
    });
    y += (baris.length - 1) * 40 + 52;
  });

  const svg = Buffer.from(`<svg width="${RULES_LEBAR}" height="${RULES_TINGGI}" xmlns="http://www.w3.org/2000/svg">${el.join('')}</svg>`);
  const bufferHasil = await sharp({
    create: { width: RULES_LEBAR, height: RULES_TINGGI, channels: 3, background: '#f8fafc' },
  }).composite([{ input: svg }]).png().toBuffer();

  return {
    buffer: bufferHasil,
    info: { lebar: RULES_LEBAR, tinggi: RULES_TINGGI, judul: j, jumlahAturan: daftar.length, warna: w },
    teks: `📜 *Kartu aturan ${RULES_LEBAR}x${RULES_TINGGI} siap* — ${daftar.length} aturan, judul "${j}".`,
  };
}

// ── 3. #171 Papan FAQ tersemat grup (persisten per chatId, faqgrup.json) ────

const faqStore = new JsonStore({ file: FAQ_DB });
const faqDb = /** @type {Record<string, any>} */ (faqStore.load());
const simpanFaq = () => faqStore.write(faqDb);

/** @typedef {{ pertanyaan: string, jawaban: string, dibuat: string, t: number }} EntriFaq */

/** Nomor tampilan = posisi di array (1-based), biar hapus-by-nomor selalu konsisten. @param {EntriFaq[]} daftar @returns {Array<EntriFaq & { id: number }>} */
function faqBernomor(daftar) {
  return daftar.map((e, i) => ({ ...e, id: i + 1 }));
}

/** @param {unknown} chatId @returns {EntriFaq[]} */
function faqDaftar(chatId) {
  const id = cekChatId(chatId);
  if (!Array.isArray(faqDb[id])) faqDb[id] = [];
  return faqDb[id];
}

/** Tambah FAQ tersemat ke papan grup (maks 10; nomor = posisi tampilan). @param {unknown} chatId @param {{ pertanyaan?: unknown, jawaban?: unknown }} [data] @returns {EntriFaq & { id: number }} */
export function faqSet(chatId, data = {}) {
  const daftar = faqDaftar(chatId);
  const masukan = data ?? {};
  const pertanyaan = teks(masukan.pertanyaan, 'Pertanyaan wajib 3-100 karakter.', 3, 100);
  const jawaban = teks(masukan.jawaban, 'Jawaban wajib 3-1000 karakter.', 3, 1000);
  if (daftar.length >= FAQ_MAKS) {
    throw new Error(`Papan FAQ penuh (maks ${FAQ_MAKS}). Hapus satu dulu bila ingin menambah.`);
  }
  const now = Date.now();
  /** @type {EntriFaq} */
  const entri = { pertanyaan, jawaban, dibuat: wibTanggal(now), t: now };
  daftar.push(entri);
  simpanFaq();
  return salin({ ...entri, id: daftar.length });
}

/** Papan FAQ grup: daftar tersemat + teks siap balas. @param {unknown} chatId @returns {{ jumlah: number, daftar: Array<EntriFaq & { id: number }>, teks: string }} */
export function faqList(chatId) {
  const daftar = faqBernomor(faqDaftar(chatId));
  const teksPapan = daftar.length
    ? [
        `📋 *Papan FAQ Grup* (${daftar.length}/${FAQ_MAKS})`,
        ...daftar.map((e) => `◉ ${e.id}. ${e.pertanyaan}\n   ↳ ${e.jawaban}`),
        '',
        '_Tersemat untuk member baru — hapus dengan nomor FAQ bila sudah basi._',
      ].join('\n')
    : [
        '📋 *Papan FAQ Grup* — masih kosong',
        `◉ Belum ada FAQ tersemat. Tambahkan pasangan pertanyaan & jawaban (maks ${FAQ_MAKS}).`,
      ].join('\n');
  return { jumlah: daftar.length, daftar, teks: teksPapan };
}

/** Cari FAQ grup yang pertanyaan atau jawabannya memuat kata kunci. @param {unknown} chatId @param {unknown} kata @returns {{ kata: string, jumlah: number, daftar: Array<EntriFaq & { id: number }>, teks: string }} */
export function faqCari(chatId, kata) {
  const k = teks(kata, 'Kata kunci wajib 1-50 karakter.', 1, 50).toLowerCase();
  const cocok = faqBernomor(faqDaftar(chatId)).filter(
    (e) => e.pertanyaan.toLowerCase().includes(k) || e.jawaban.toLowerCase().includes(k),
  );
  const teksHasil = cocok.length
    ? [
        `🔍 *Cari FAQ* "${k}" — ${cocok.length} cocok`,
        ...cocok.map((e) => `◉ ${e.id}. ${e.pertanyaan}\n   ↳ ${e.jawaban}`),
      ].join('\n')
    : `🔍 *Cari FAQ* "${k}" — tidak ada yang cocok. Lihat papan FAQ untuk daftar lengkap.`;
  return { kata: k, jumlah: cocok.length, daftar: cocok, teks: teksHasil };
}

/** Hapus satu FAQ per nomor tampilan (1-based). @param {unknown} chatId @param {unknown} index @returns {{ dihapus: EntriFaq & { id: number }, sisa: number }} */
export function faqHapus(chatId, index) {
  const daftar = faqDaftar(chatId);
  const pos = angkaInt(index, 'Nomor FAQ harus angka.', 1, FAQ_MAKS);
  if (!daftar[pos - 1]) throw new Error(`FAQ nomor ${pos} tidak ditemukan.`);
  const [dihapus] = daftar.splice(pos - 1, 1);
  simpanFaq();
  return { dihapus: { ...salin(dihapus), id: pos }, sisa: daftar.length };
}

/** Hapus seluruh FAQ grup sekaligus. @param {unknown} chatId @returns {{ dihapus: number }} */
export function faqHapusSemua(chatId) {
  const daftar = faqDaftar(chatId);
  const n = daftar.length;
  daftar.length = 0;
  if (n) simpanFaq();
  return { dihapus: n };
}

// ── 4. #221 Panduan perawatan hewan peliharaan (data tanam) ─────────────────

const PELIHARAAN_BANK = /** @type {Record<string, any>} */ ({
  kucing_anggora: {
    nama: 'Kucing Anggora',
    makanan: 'Dry food protein tinggi (min. 30%) 2x sehari ±40-60 gram, sesekali wet food atau ayam rebus tanpa bumbu; air matang selalu tersedia.',
    kandang: 'Tidak butuh kandang — kasur kucing di sudut tenang, box pasir ukuran besar (anggora suka mengubur dalam), scratch post biar sofa aman.',
    kebersihan: 'Sisir 3x seminggu (bulu panjang mudah kusut dan menggumpal), ganti pasir harian, potong kuku 2 minggu, mandi 1-2 bulan sekali.',
    tandaSakit: 'Tidak makan lebih dari 24 jam, muntah berulang, bulu rontok bergerombol, mata berair atau berlendir, bersembunyi terus-menerus.',
  },
  kucing_kampung: {
    nama: 'Kucing Kampung',
    makanan: 'Pakan kucing biasa atau nasi campur ikan/ayam rebus tanpa garam dan sambal, 2x sehari porsi sedang.',
    kandang: 'Bebas berkeliaran di rumah; siapkan box pasir sederhana dan alas tidur kain tua.',
    kebersihan: 'Sisir 1x seminggu, ganti pasir harian, periksa telinga dan kutu rutin, obat cacing tiap 3 bulan.',
    tandaSakit: 'Diare, kuku melengkung menusuk telapak, garuk-garuk terus (kutu), mata sayu dan berlendir.',
  },
  anjing_golden: {
    nama: 'Anjing Golden Retriever',
    makanan: 'Dry food anjing dewasa 2x sehari ±250-350 gram sesuai berat badan; jangan kasih cokelat, anggur, bawang, atau tulang ayam lancip.',
    kandang: 'Kenel beratap di area teduh plus halaman untuk lari; golden butuh jalan sore minimal 30 menit.',
    kebersihan: 'Mandi 2-4 minggu sekali, sisir 2-3x seminggu (lebih sering saat musim rontok), bersihkan telinga mingguan, potong kuku bulanan.',
    tandaSakit: 'Lemas, pincang, telinga bau dan kotor, tidak mau jalan, napas cepat walau udara tidak panas.',
  },
  hamster: {
    nama: 'Hamster',
    makanan: 'Seed mix hamster sebagai makanan pokok plus sekeping sayur (wortel, brokoli) atau buah tak asam; hindari jeruk, cokelat, dan makanan berbumbu.',
    kandang: 'Kandang minimal 60x40 cm dengan alas serbuk kayu 15-20 cm untuk menggali, roda lari solid (bukan kawat), botol minum otomatis.',
    kebersihan: 'Bersihkan kandang 1x seminggu, buang sisa sayur basi tiap hari, ganti air botol 2 hari sekali.',
    tandaSakit: 'Wet tail (pantat basah dan kotor), gemetar, bulu licin, lesu dan tidur terus di sudut.',
  },
  kelinci: {
    nama: 'Kelinci',
    makanan: 'Rumput kering (hay) tanpa batas sebagai makanan pokok plus pelet kelinci segelintir dan sayuran daun; jangan beri nasi, roti, atau sayur berair berlebihan.',
    kandang: 'Kandang luas minimal 100x60 cm berlantai rata (lantai kawat melukai kaki), keluarkan 2x sehari untuk lari-lari.',
    kebersihan: 'Bersihkan alas harian, potong kuku bulanan, sisir saat bulu rontok; periksa gigi karena kelinci giginya tumbuh terus.',
    tandaSakit: 'Tidak buang air 12-24 jam (bahaya, segera ke vet), gigi memanjang, mata berair, kepala miring.',
  },
  burung_lovebird: {
    nama: 'Burung Lovebird',
    makanan: 'Seed mix lovebird (milet, canary seed, jewel grass) plus jagung bonggol dan sekeping buah/sayur.',
    kandang: 'Sangkar minimal 50x50x60 cm dengan tenggeran kayu beda diameter; taruh di tempat terang tanpa matahari langsung dan angin kipas.',
    kebersihan: 'Korong dan alas sangkar bersihkan harian, kabutkan air 2x seminggu, jemur pagi 30-60 menit.',
    tandaSakit: 'Bulu menggelembung terus-menerus, dada kurus (tulang dada terasa), kotoran lengket di kloaka, suara hilang atau serak.',
  },
  ikan_cupang: {
    nama: 'Ikan Cupang',
    makanan: 'Pellet cupang 2x sehari 3-5 butir, selingan kutu air atau larva nyamuk; jangan berlebihan — perut buncit bikin sakit.',
    kandang: 'Akuarium minimal 10-20 liter per ekor (lebih luas lebih baik), air dikendamkan 24 jam, tanaman aquatic untuk bersembunyi, tutup rapat (cupang jinak lompat).',
    kebersihan: 'Siphon kotoran 2x seminggu, ganti 30-50% air tiap minggu, suhu stabil 24-28°C, filter kecil membantu.',
    tandaSakit: 'Sirip robek atau seperti diselimuti putih, mengapung miring, terengah-engah di permukaan, tubuh tumbuh jamur kapur.',
  },
  kura_kura: {
    nama: 'Kura-Kura',
    makanan: 'Pellet kura-kura plus sayuran hijau (kangkung, sawi) dan sesekali ikan kecil; anak makan harian, dewasa 2-3 hari sekali.',
    kandang: 'Terrarium atau box dengan kolam dangkal untuk berendam plus area kering berlampu UVB untuk basking.',
    kebersihan: 'Ganti air 1-2 hari sekali, sikat cangkang lembut bulanan, jemur matahari pagi 15-30 menit 2-3x seminggu.',
    tandaSakit: 'Cangkang lunak atau cekung (kurang kalsium/UVB), mata bengkak, tidak mau makan, bernapas dengan mulut terbuka.',
  },
  iguana: {
    nama: 'Iguana',
    makanan: '80% sayuran daun hijau (kangkung, sawi, daun bit), buah sedikit sebagai camilan; hindari protein hewani dan selada yang kurang gizi.',
    kandang: 'Terrarium tinggi minimal 120 cm dengan ranting panjat, lampu UVB menyala 10-12 jam, gradien suhu 28-35°C, kelembapan 60-80%.',
    kebersihan: 'Angkat kotoran harian, kabutkan air untuk kelembapan, ganti alas mingguan, mandikan air hangat 2x seminggu.',
    tandaSakit: 'Kulit kusam sulit berganti kulit, rahang atau kaki bengkak (penyakit tulang metabolisme), lesu, nolak makan berhari-hari.',
  },
  landak_mini: {
    nama: 'Landak Mini',
    makanan: 'Pakan landak protein tinggi plus jangkrik atau ulat hongkong, buah sedikit; hindari susu, makanan pedas, dan asin.',
    kandang: 'Kandang berlantai solid minimal 80x50 cm, roda lari tanpa celah (kaki gampang terjebak), alas kain flanel atau paper pellet 5 cm, suhu stabil 24-28°C.',
    kebersihan: 'Bersihkan kandang mingguan (landak sering kotor di roda), potong kuku bulanan, mandikan kaki saja — jangan direndam lama.',
    tandaSakit: 'Kurus cepat, nolak makan, kotoran hijau atau lunak, kuku pecah, gerak pincang, duri rontok berlebihan.',
  },
});

const PELIHARAAN_ALIAS = aliasDari(PELIHARAAN_BANK, {
  kucing: 'kucing_kampung',
  anggora: 'kucing_anggora',
  anjing: 'anjing_golden',
  golden: 'anjing_golden',
  rabbit: 'kelinci',
  burung: 'burung_lovebird',
  lovebird: 'burung_lovebird',
  ikan: 'ikan_cupang',
  cupang: 'ikan_cupang',
  kurakura: 'kura_kura',
  turtle: 'kura_kura',
  hedgehog: 'landak_mini',
});

/**
 * Panduan perawatan hewan peliharaan (10 hewan): makanan, kandang,
 * kebersihan, dan tanda sakit. Tanpa argumen → daftar pilihan.
 * @param {unknown} [hewan] nama hewan (mis. 'kucing anggora', 'cupang').
 * @returns {Record<string, any>} overview `{ jumlah, daftar, teks }` atau
 *   detail `{ kunci, nama, makanan, kandang, kebersihan, tandaSakit, teks }`.
 */
export function peliharaanPanduan(hewan) {
  const daftarNama = Object.keys(PELIHARAAN_BANK).map((k) => PELIHARAAN_BANK[k].nama);
  if (hewan === undefined || hewan === null || hewan === '') {
    return {
      jumlah: daftarNama.length,
      daftar: daftarNama,
      teks: [
        `🐾 *Panduan Peliharaan* — ${daftarNama.length} hewan tersedia`,
        `◉ Pilih : ${daftarNama.join(', ')}`,
        '',
        DISCLAIMER_PELIHARAAN,
      ].join('\n'),
    };
  }
  const { kunci, data } = cariBank(hewan, 'peliharaan', PELIHARAAN_BANK, PELIHARAAN_ALIAS, daftarNama.join(', '));
  return {
    kunci,
    nama: data.nama,
    makanan: data.makanan,
    kandang: data.kandang,
    kebersihan: data.kebersihan,
    tandaSakit: data.tandaSakit,
    teks: [
      `🐾 *Panduan Peliharaan — ${data.nama}*`,
      `◉ Makanan : ${data.makanan}`,
      `◉ Kandang : ${data.kandang}`,
      `◉ Kebersihan : ${data.kebersihan}`,
      `◉ Tanda sakit : ${data.tandaSakit}`,
      '',
      DISCLAIMER_PELIHARAAN,
    ].join('\n'),
  };
}

// ── 5. #222 Pencatat vaksin & grooming hewan (persisten per userId) ─────────

const peliharaanStore = new JsonStore({ file: PELIHARAAN_DB });
const peliharaanDb = /** @type {Record<string, any>} */ (peliharaanStore.load());
const simpanPeliharaan = () => peliharaanStore.write(peliharaanDb);

/** @typedef {{ id: number, namaHewan: string, jenis: string, tanggal: string, catatan: string, t: number }} EntriVaksin */

const JENIS_PERAWATAN_LABEL = /** @type {Record<string, string>} */ ({
  vaksin: 'vaksin',
  grooming: 'grooming',
  obat_cacing: 'obat cacing',
  vet: 'kunjungan vet',
});

/** @param {unknown} userId @returns {EntriVaksin[]} */
function vaksinDaftar(userId) {
  const id = cekUserId(userId);
  if (!Array.isArray(peliharaanDb[id])) peliharaanDb[id] = [];
  return peliharaanDb[id];
}

/** Tambah catatan perawatan hewan: vaksin, grooming, obat cacing, atau vet. @param {unknown} userId @param {{ namaHewan?: unknown, jenis?: unknown, tanggal?: unknown, catatan?: unknown }} [data] @returns {EntriVaksin} */
export function vaksinTambah(userId, data = {}) {
  const daftar = vaksinDaftar(userId);
  const masukan = data ?? {};
  const namaHewan = teks(masukan.namaHewan, 'Nama hewan wajib 2-40 karakter.', 2, 40);
  const jenis = String(masukan.jenis ?? '').trim().toLowerCase();
  if (!VAKSIN_JENIS.includes(jenis)) {
    throw new Error(`"${masukan.jenis ?? ''}" bukan jenis perawatan. Pilihan: ${VAKSIN_JENIS.join(', ')}.`);
  }
  const tanggal = tanggalValidIso(masukan.tanggal, 'Tanggal');
  const catatan = String(masukan.catatan ?? '').trim().slice(0, 200);
  /** @type {EntriVaksin} */
  const entri = { id: idBerikut(daftar), namaHewan, jenis, tanggal, catatan, t: Date.now() };
  daftar.push(entri);
  simpanPeliharaan();
  return salin(entri);
}

/** Daftar catatan perawatan hewan milik pengguna. @param {unknown} userId @returns {{ jumlah: number, daftar: EntriVaksin[], teks: string }} */
export function vaksinList(userId) {
  const daftar = salin(vaksinDaftar(userId));
  const teksDaftar = daftar.length
    ? [
        `💉 *Catatan Vaksin & Grooming Hewan* (${daftar.length})`,
        ...daftar.map((e) =>
          `◉ [#${e.id}] ${e.namaHewan} — ${JENIS_PERAWATAN_LABEL[e.jenis] ?? e.jenis} : ${tanggalIndo(e.tanggal)}${e.catatan ? ` (${e.catatan})` : ''}`),
        '',
        DISCLAIMER_VAKSIN,
      ].join('\n')
    : '💉 Belum ada catatan perawatan hewan. Tambahkan nama hewan, jenis perawatan, dan tanggalnya.';
  return { jumlah: daftar.length, daftar, teks: teksDaftar };
}

/** Entri yang sudah lewat interval sejak tanggal terakhir (vaksin/obat cacing 90 hari, grooming 30, vet 180). @param {unknown} userId @param {number} [now] timestamp ms acuan @returns {Record<string, any>} `{ kini, jumlah, daftar: [{...entri, jatuhTempo, lewatHari, terlambat }], teks }` */
export function vaksinJatuhTempo(userId, now = Date.now()) {
  const waktu = Number(now);
  const daftar = vaksinDaftar(userId).map((e) => {
    const terakhir = Date.parse(`${e.tanggal}T00:00:00Z`);
    const tempo = terakhir + (INTERVAL_HARI[e.jenis] ?? 90) * DAY_MS;
    return {
      ...salin(e),
      jatuhTempo: new Date(tempo).toISOString().slice(0, 10),
      lewatHari: Math.floor((waktu - tempo) / DAY_MS),
      terlambat: waktu >= tempo,
    };
  });
  const jatuhTempo = daftar.filter((e) => e.terlambat);
  const teksHasil = jatuhTempo.length
    ? [
        `⏰ *Jatuh Tempo Perawatan Hewan* (${jatuhTempo.length})`,
        ...jatuhTempo.map((e) =>
          `◉ ${e.namaHewan} — ${JENIS_PERAWATAN_LABEL[e.jenis] ?? e.jenis} : terakhir ${tanggalIndo(e.tanggal)}, tempo ${tanggalIndo(e.jatuhTempo)} (lewat ${e.lewatHari} hari)`),
        '',
        DISCLAIMER_VAKSIN,
      ].join('\n')
    : `⏰ *Jatuh Tempo Perawatan Hewan* — aman, belum ada yang lewat per ${wibTanggal(waktu)}.`;
  return { kini: wibTanggal(waktu), jumlah: jatuhTempo.length, daftar: jatuhTempo, teks: teksHasil };
}

/** Hapus satu catatan perawatan by id. @param {unknown} userId @param {unknown} id @returns {{ dihapus: EntriVaksin, sisa: number }} */
export function vaksinHapus(userId, id) {
  const daftar = vaksinDaftar(userId);
  const cari = angkaInt(id, 'ID catatan harus angka.', 1, Number.MAX_SAFE_INTEGER);
  const pos = daftar.findIndex((e) => e.id === cari);
  if (pos === -1) throw new Error(`Catatan #${cari} tidak ditemukan.`);
  const [dihapus] = daftar.splice(pos, 1);
  simpanPeliharaan();
  return { dihapus: salin(dihapus), sisa: daftar.length };
}

// ── 6. #223 Tips perawatan rumah (data tanam) ───────────────────────────────

const RUMAH_BANK = /** @type {Record<string, any>} */ ({
  kayu: {
    nama: 'Kayu & Mebel',
    frekuensi: 'Lap debu 1x minggu; poles 6-12 bulan sekali',
    cara: [
      'Lap dengan kain kering/microfiber — hindari kain basah yang tergenang',
      'Keringkan tumpahan air secepatnya (kayu mudah menggelembung dan melengkung)',
      'Oleskan polish kayu atau minyak zaitun tipis tiap 6-12 bulan',
      'Jauhkan dari sinar matahari langsung dan hembusan AC biar tidak retak',
    ],
    bahan: ['Kain microfiber', 'Polish kayu/minyak zaitun', 'Cuka + air 1:3 untuk noda ringan'],
  },
  keramik: {
    nama: 'Lantai Keramik',
    frekuensi: 'Sapu harian, pel 2 hari sekali; sikat nat 1x minggu',
    cara: [
      'Pel dengan air sabun lalu bilas sampai tidak licin',
      'Sikat celah (nat) dengan pasta soda kue dan cuka',
      'Pakai pembersih lantai berpenyegar sekali seminggu',
      'Keringkan setelah pel supaya tidak licin dan tidak lembap',
    ],
    bahan: ['Sabun cuci piring', 'Soda kue', 'Cuka putih', 'Sikat gigi bekas untuk nat'],
  },
  kamar_mandi: {
    nama: 'Kamar Mandi',
    frekuensi: 'Sikat 1-2 hari sekali; semprot anti jamur 1x minggu',
    cara: [
      'Sikat lantai dan dinding dengan cairan pembersih kamar mandi',
      'Rendam keran dan kerak sabun dengan cuka putih 15 menit lalu gosok',
      'Tuang cairan pembersih ke saluran air biar tidak bau',
      'Buka ventilasi setelah dipakai biar cepat kering dan tidak berjamur',
    ],
    bahan: ['Cairan pembersih kamar mandi', 'Cuka putih', 'Soda kue', 'Sikat lantai dan sikat WC'],
  },
  kulkas: {
    nama: 'Kulkas',
    frekuensi: 'Buang makanan kadaluarsa 1x minggu; bersih besar 1x 2 bulan',
    cara: [
      'Lap rak dan dinding kulkas dengan air hangat sabun cuci piring',
      'Cek dan bersihkan karet pintu — karet kotor bikin pintu bocor dingin',
      'Taburkan soda kue di sudut untuk menyerap bau',
      'Terapkan masuk duluan keluar duluan (FIFO) biar tidak ada yang mengeras',
    ],
    bahan: ['Air hangat + sabun cuci piring', 'Soda kue', 'Kain microfiber'],
  },
  ac: {
    nama: 'AC (Pendingin Ruangan)',
    frekuensi: 'Cuci filter 2-4 minggu sekali; service besar 3-6 bulan sekali',
    cara: [
      'Buka dan cuci filter dengan air mengalir, keringkan sebelum dipasang',
      'Bersihkan evaporator dan blower saat service besar (via teknisi)',
      'Pastikan saluran tetesan air (drip) tidak tersumbat biar tidak bocor',
      'Setel suhu 24-26°C — lebih hemat listrik dan tidak dingin menusuk',
    ],
    bahan: ['Kuas lembut/vacuum kecil', 'Sabun cair netral', 'Jasa teknisi untuk gas dan kelistrikan'],
  },
  taman: {
    nama: 'Taman & Tanaman',
    frekuensi: 'Siram pagi/sore; pangkas dan cabut gulma 1x minggu',
    cara: [
      'Siram sebelum jam 9 pagi atau setelah 4 sore biar air tidak menguap',
      'Cabut gulma sampai akar sebelum sempat berbunga',
      'Pangkas cabang mati/rimbun dan buang daun kuning',
      'Beri pupuk kompos 1x bulan; ganti tanah pot tiap 6-12 bulan',
    ],
    bahan: ['Kompos/pupuk kandang', 'Gunting pangkas', 'Mulsa sekam atau serbuk gergaji'],
  },
  atap: {
    nama: 'Atap & Talang',
    frekuensi: 'Periksa 1x 6 bulan — sebelum dan sesudah musim hujan',
    cara: [
      'Bersihkan talang dan genteng dari daun kering dan lumpur',
      'Ganti genteng retak atau bergeser segera sebelum bocor',
      'Semprot lumut dengan cairan anti lumut lalu sikat',
      'Periksa sambungan dan nok atap dari dalam plafon saat hujan',
    ],
    bahan: ['Sapu lidi panjang/sikat kawat', 'Cairan anti lumut', 'Waterproofing untuk retakan kecil'],
  },
  dinding: {
    nama: 'Dinding',
    frekuensi: 'Lap debu 1-2 minggu sekali; cek rembesan 1x 6 bulan',
    cara: [
      'Lap debu dengan kain kering atau vacuum bersikat lembut',
      'Cuci noda dengan air sabun lembut, bilas, lalu keringkan',
      'Tutup retakan kecil dengan putty/semen dinding, haluskan, cat ulang',
      'Kalau muncul jamur, cari dulu sumber lembapnya — jangan hanya ditutup cat',
    ],
    bahan: ['Kain microfiber', 'Sabun netral', 'Putty/semen instan', 'Cat anti-jamur'],
  },
});

const RUMAH_ALIAS = aliasDari(RUMAH_BANK, {
  km: 'kamar_mandi',
  mandi: 'kamar_mandi',
  lantai: 'keramik',
  mebel: 'kayu',
  furniture: 'kayu',
  genteng: 'atap',
  talang: 'atap',
});

/**
 * Tips perawatan rumah per area (8 area): cara rutin, frekuensi, bahan murah.
 * Tanpa argumen → daftar pilihan.
 * @param {unknown} [area] 'kayu'|'keramik'|'kamar_mandi'|'kulkas'|'ac'|'taman'|'atap'|'dinding'.
 * @returns {Record<string, any>} overview `{ jumlah, daftar, teks }` atau
 *   detail `{ kunci, nama, frekuensi, cara, bahan, teks }`.
 */
export function rumahPerawatan(area) {
  const daftarNama = Object.keys(RUMAH_BANK).map((k) => RUMAH_BANK[k].nama);
  if (area === undefined || area === null || area === '') {
    return {
      jumlah: daftarNama.length,
      daftar: daftarNama,
      teks: [
        `🏠 *Perawatan Rumah* — ${daftarNama.length} area tersedia`,
        `◉ Pilih : ${daftarNama.join(', ')}`,
        '',
        DISCLAIMER_RUMAH,
      ].join('\n'),
    };
  }
  const { kunci, data } = cariBank(area, 'perawatan rumah', RUMAH_BANK, RUMAH_ALIAS, daftarNama.join(', '));
  return {
    kunci,
    nama: data.nama,
    frekuensi: data.frekuensi,
    cara: salin(data.cara),
    bahan: salin(data.bahan),
    teks: [
      `🏠 *Perawatan Rumah — ${data.nama}*`,
      `◉ Frekuensi : ${data.frekuensi}`,
      '◉ Cara rutin :',
      ...data.cara.map((c, i) => `  ${i + 1}. ${c}`),
      `◉ Bahan murah : ${data.bahan.join(', ')}`,
      '',
      DISCLAIMER_RUMAH,
    ].join('\n'),
  };
}

// ── 7. #230 Pencatat portofolio aset (persisten per userId, aset.json) ──────

const asetStore = new JsonStore({ file: ASET_DB });
const asetDb = /** @type {Record<string, any>} */ (asetStore.load());
const simpanAset = () => asetStore.write(asetDb);

/** @typedef {{ id: number, jenis: string, nama: string, nilai: number, catatan: string, t: number }} EntriAset */

/** @param {unknown} userId @returns {EntriAset[]} */
function asetDaftar(userId) {
  const id = cekUserId(userId);
  if (!Array.isArray(asetDb[id])) asetDb[id] = [];
  return asetDb[id];
}

/** @param {EntriAset[]} daftar @param {unknown} id @returns {EntriAset} */
function asetCari(daftar, id) {
  const cari = angkaInt(id, 'ID aset harus angka.', 1, Number.MAX_SAFE_INTEGER);
  const entri = daftar.find((e) => e.id === cari);
  if (!entri) throw new Error(`Aset #${cari} tidak ditemukan.`);
  return entri;
}

/** Catat satu aset ke portofolio (maks 100 per pengguna, id otomatis). @param {unknown} userId @param {{ jenis?: unknown, nama?: unknown, nilaiRupiah?: unknown, catatan?: unknown }} [data] @returns {EntriAset} */
export function asetCatat(userId, data = {}) {
  const daftar = asetDaftar(userId);
  const masukan = data ?? {};
  const jenis = String(masukan.jenis ?? '').trim().toLowerCase();
  if (!ASET_JENIS.includes(jenis)) {
    throw new Error(`"${masukan.jenis ?? ''}" bukan jenis aset yang dikenal. Pilihan: ${ASET_JENIS.join(', ')}.`);
  }
  const nama = teks(masukan.nama, 'Nama aset wajib 2-60 karakter.', 2, 60);
  const nilai = cekRentang(masukan.nilaiRupiah, 'Nilai rupiah', 0, 1_000_000_000_000);
  const catatan = String(masukan.catatan ?? '').trim().slice(0, 200);
  if (daftar.length >= ASET_MAKS) {
    throw new Error(`Portofolio penuh (maks ${ASET_MAKS} aset). Hapus atau gabungkan aset lama dulu.`);
  }
  /** @type {EntriAset} */
  const entri = { id: idBerikut(daftar), jenis, nama, nilai: Math.round(nilai), catatan, t: Date.now() };
  daftar.push(entri);
  simpanAset();
  return salin(entri);
}

/** Daftar aset pengguna + teks ringkas berurut id. @param {unknown} userId @returns {{ jumlah: number, total: number, daftar: EntriAset[], teks: string }} */
export function asetList(userId) {
  const daftar = salin(asetDaftar(userId));
  const total = daftar.reduce((t, e) => t + e.nilai, 0);
  const teksDaftar = daftar.length
    ? [
        `💼 *Portofolio Aset* (${daftar.length} aset)`,
        ...daftar.map((e) => `◉ [#${e.id}] ${e.nama} (${e.jenis}) : ${rupiah(e.nilai)}${e.catatan ? ` — ${e.catatan}` : ''}`),
        `◉ Total : ${rupiah(total)}`,
        '',
        DISCLAIMER_ASET,
      ].join('\n')
    : '💼 Belum ada aset tercatat. Catat aset pertamamu: jenis, nama, dan nilai rupiah.';
  return { jumlah: daftar.length, total, daftar, teks: teksDaftar };
}

/** Rekap portofolio: total, persen per jenis, porsi likuid, saran diversifikasi. @param {unknown} userId @returns {Record<string, any>} */
export function asetRekap(userId) {
  const daftar = asetDaftar(userId);
  if (!daftar.length) {
    return {
      jumlah: 0,
      total: 0,
      perJenis: [],
      likuidTotal: 0,
      likuidPersen: 0,
      saran: 'Belum ada aset — catat dulu supaya rekap bisa dihitung.',
      teks: '💼 Belum ada aset tercatat. Catat aset dulu sebelum minta rekap.',
    };
  }
  const total = daftar.reduce((t, e) => t + e.nilai, 0);
  /** @type {Record<string, number>} */
  const nilaiPerJenis = {};
  for (const e of daftar) nilaiPerJenis[e.jenis] = (nilaiPerJenis[e.jenis] ?? 0) + e.nilai;
  const perJenis = Object.keys(nilaiPerJenis)
    .map((j) => ({
      jenis: j,
      jumlah: daftar.filter((e) => e.jenis === j).length,
      total: nilaiPerJenis[j],
      persen: Math.round((nilaiPerJenis[j] / total) * 1000) / 10,
    }))
    .sort((a, b) => b.total - a.total);
  const likuidTotal = perJenis.filter((p) => ASET_LIKUID.includes(p.jenis)).reduce((t, p) => t + p.total, 0);
  const likuidPersen = Math.round((likuidTotal / total) * 1000) / 10;
  const bulat1 = (n) => Number(n.toFixed(1));
  let saran;
  if (likuidPersen < 20) {
    saran = `Aset likuid baru ${bulat1(likuidPersen)}% — idealnya minimal 20% supaya ada dana cepat cair saat butuh.`;
  } else if (likuidPersen > 70) {
    saran = `Aset likuid ${bulat1(likuidPersen)}% — sangat aman tapi kurang produktif; pertimbangkan porsi ke aset jangka panjang.`;
  } else {
    saran = `Alokasi likuid ${bulat1(likuidPersen)}% sehat — pertahankan dan pantau nilainya tiap beberapa bulan.`;
  }
  const teksRekap = [
    '💼 *Rekap Portofolio Aset*',
    `◉ Total : ${rupiah(total)} dari ${daftar.length} aset`,
    ...perJenis.map((p) => `◉ ${p.jenis} : ${rupiah(p.total)} (${bulat1(p.persen)}%)`),
    `◉ Aset likuid : ${rupiah(likuidTotal)} (${bulat1(likuidPersen)}%) — ${ASET_LIKUID.join(', ')}`,
    `◉ Saran : ${saran}`,
    '',
    DISCLAIMER_ASET,
  ].join('\n');
  return { jumlah: daftar.length, total, perJenis, likuidTotal, likuidPersen, saran, teks: teksRekap };
}

/** Perbarui nilai rupiah satu aset by id. @param {unknown} userId @param {unknown} id @param {unknown} nilaiBaru @returns {Record<string, any>} entri terbaru + `nilaiLama` */
export function asetUpdate(userId, id, nilaiBaru) {
  const daftar = asetDaftar(userId);
  const entri = asetCari(daftar, id);
  const lama = entri.nilai;
  entri.nilai = Math.round(cekRentang(nilaiBaru, 'Nilai rupiah baru', 0, 1_000_000_000_000));
  simpanAset();
  return { ...salin(entri), nilaiLama: lama };
}

/** Hapus satu aset by id. @param {unknown} userId @param {unknown} id @returns {{ dihapus: EntriAset, sisa: number }} */
export function asetHapus(userId, id) {
  const daftar = asetDaftar(userId);
  const entri = asetCari(daftar, id);
  const pos = daftar.indexOf(entri);
  daftar.splice(pos, 1);
  simpanAset();
  return { dihapus: salin(entri), sisa: daftar.length };
}

// ── 8. #272 Info transportasi umum lokal (data tanam) ───────────────────────

const TRANSPORT_BANK = /** @type {Record<string, any>} */ ({
  jakarta: {
    nama: 'Jakarta',
    moda: [
      { nama: 'MRT Jakarta', rute: 'Lebak Bulus – Bundaran HI (13 stasiun)', tarif: 'Rp 3.000-14.000 sesuai jarak', tips: 'Bawa motor? Parkir di Lebak Bulus lalu lanjut MRT.' },
      { nama: 'LRT Jabodebek', rute: 'Cibubur / Bekasi Timur – Dukuh Atas', tarif: 'Rp 6.000-18.000 sesuai jarak', tips: 'Terhubung MRT dan KRL di Dukuh Atas.' },
      { nama: 'TransJakarta', rute: 'Banyak koridor BRT plus rute non-BRT lintas Jabodetabek', tarif: 'Rp 3.500 flat (Royaltrans Rp 20.000)', tips: 'Bayar dengan kartu e-money; transit dalam halte gratis.' },
      { nama: 'KRL Commuter Line', rute: 'Jalur Bogor, Depok, Tangerang, Cikarang, Maja, Rangkasbitung', tarif: 'Rp 3.000-10.000 sesuai jarak', tips: 'Wajib tap in dan tap out — jangan tertidur sampai lewat stasiun.' },
    ],
  },
  bandung: {
    nama: 'Bandung',
    moda: [
      { nama: 'Trans Metro Pasundan (BRT)', rute: 'Koridor BRT lintas Bandung Raya (Cibiru, Cicaheum, Stasiun Hall, Dago, Buahbatu)', tarif: '±Rp 5.000 flat', tips: 'Naik dari halte berlogo Trans Metro Pasundan; bayar tunai/kartu.' },
      { nama: 'KRL Bandung Raya', rute: 'Bandung – Padalarang dan Bandung – Cicalengka', tarif: '±Rp 5.000', tips: 'Praktis menembus macet Padalarang–Kota.' },
      { nama: 'Angkot kota', rute: 'Rute-jalur tersebar di seluruh kota', tarif: '±Rp 4.000-5.000', tips: 'Bilang "kiri" untuk turun; cek jurusan di kaca depan.' },
    ],
  },
  surabaya: {
    nama: 'Surabaya',
    moda: [
      { nama: 'Suroboyo Bus', rute: 'Rute melingkar pusat kota dan lintas kota', tarif: 'Gratis — bisa dibayar botol plastik bekas', tips: 'Sediakan botol plastik, naik dari halte berlogo Suroboyo Bus.' },
      { nama: 'Patas Merah Putih (PMS)', rute: 'Koridor patas antara lain ke Terminal Purabaya', tarif: '±Rp 10.000', tips: 'Lebih cepat dari angkot untuk rute panjang.' },
      { nama: 'KRL wilayah Surabaya', rute: 'Surabaya Kota/Pasar Turi – Sidoarjo/Bangil', tarif: '±Rp 6.000-10.000', tips: 'Cocok untuk komuter Sidoarjo–Surabaya.' },
    ],
  },
  yogyakarta: {
    nama: 'Yogyakarta',
    moda: [
      { nama: 'Trans Jogja', rute: 'Rute melingkar dan lintas kota (1A, 1B, 2A, 3A, 3B, 4A, dst.)', tarif: '±Rp 4.000 flat', tips: 'Halte beratap; bayar tunai ke petugas di dalam bus.' },
      { nama: 'KRL Yogyakarta', rute: 'Yogyakarta – Solo dan Yogyakarta – Kutoarjo', tarif: '±Rp 8.000', tips: 'Praktis Jogja–Solo; turun di Purwosari atau Solo Balapan.' },
      { nama: 'Becak & andong', rute: 'Wisata Malioboro, Keraton, dan Kota Gede', tarif: 'Negosiasi (±Rp 20.000-50.000)', tips: 'Sepakati harga sebelum jalan.' },
    ],
  },
  medan: {
    nama: 'Medan',
    moda: [
      { nama: 'Trans Koetaradja (BRT)', rute: 'Koridor BRT melintasi Medan dan Deli Serdang', tarif: '±Rp 5.000', tips: 'Naik dari halte bertanda Trans Koetaradja; operasional pagi-sore.' },
      { nama: 'Angkot kota', rute: 'Rute-jalur tersebar', tarif: '±Rp 4.000-5.000', tips: 'Bayar saat turun.' },
      { nama: 'Becak motor', rute: 'Rute pendek dan gang-gang kota', tarif: 'Negosiasi', tips: 'Sepakati harga dulu sebelum jalan.' },
    ],
  },
  makassar: {
    nama: 'Makassar',
    moda: [
      { nama: 'Petak pusat (bemo)', rute: 'Rute lingkar pusat kota dengan jalur tetap', tarif: '±Rp 5.000-7.000', tips: 'Kursi melingkar; naik-turun di sepanjang rute, tanya dulu jurusannya.' },
      { nama: 'Trans Mamminasata', rute: 'Koridor bus kota Makassar – Sungguminasa – Maros', tarif: '±Rp 5.000-10.000', tips: 'Cek halte Trans Mamminasata terdekat.' },
    ],
  },
  palembang: {
    nama: 'Palembang',
    moda: [
      { nama: 'LRT Sumatera Selatan', rute: 'Bandara SMB II – DJKA (melintasi Jakabaring)', tarif: 'Rp 7.000-10.000 sesuai jarak', tips: 'Paling cepat ke bandara dan Jakabaring Sport City.' },
      { nama: 'Bus Trans Musi', rute: 'Koridor bus kota melintasi sungai Musi', tarif: 'Gratis selama program gratifikasi berlaku', tips: 'Naik dari halte berlogo Trans Musi.' },
    ],
  },
  denpasar: {
    nama: 'Denpasar',
    moda: [
      { nama: 'Trans Metro Dewata', rute: 'Koridor menghubungkan bandara, kota, dan kawasan wisata', tarif: '±Rp 4.400 flat', tips: 'Naik di halte bus kota; cek arah koridor sebelum naik.' },
      { nama: 'Bemo/angkot', rute: 'Rute-jalur tersebar', tarif: '±Rp 5.000-10.000', tips: 'Bayar saat turun; jam terakhir lebih awal dari kota besar.' },
    ],
  },
  semarang: {
    nama: 'Semarang',
    moda: [
      { nama: 'Trans Semarang', rute: 'Koridor bus kota termasuk jalur wisata (Sam Poo Kong, Kota Lama)', tarif: '±Rp 4.000 flat', tips: 'Bayar tunai ke petugas; halte berpapan Trans Semarang.' },
      { nama: 'Andong kuda', rute: 'Wisata Kota Lama dan Lawang Sewu', tarif: 'Negosiasi (±Rp 20.000-50.000)', tips: 'Sepakati harga dan rute sebelum jalan.' },
    ],
  },
  solo: {
    nama: 'Solo (Surakarta)',
    moda: [
      { nama: 'Batik Solo Trans', rute: 'Koridor melingkar dan lintas kota (Kartasura, Palur)', tarif: '±Rp 3.000-4.000', tips: 'Cocok ke Keraton, Pasar Gede, dan Pasar Klewer.' },
      { nama: 'KRL Jogja – Solo (Prambanan Express)', rute: 'Solo Balapan – Yogyakarta/Lempuyangan', tarif: '±Rp 8.000', tips: 'Alternatif murah Jogja–Solo yang lancar.' },
      { nama: 'Becak', rute: 'Keliling pusat kota', tarif: '±Rp 10.000-20.000', tips: 'Tawar sebelum naik.' },
    ],
  },
});

const TRANSPORT_ALIAS = aliasDari(TRANSPORT_BANK, {
  jkt: 'jakarta',
  jogja: 'yogyakarta',
  yogya: 'yogyakarta',
  bali: 'denpasar',
  surakarta: 'solo',
  ujungpandang: 'makassar',
});

/**
 * Info transportasi umum lokal per kota (10 kota): moda, rute inti, tarif,
 * dan tips. Kota tidak dikenal → error + daftar pilihan.
 * @param {unknown} kota nama kota (mis. 'Jakarta', 'jogja').
 * @returns {Record<string, any>} overview `{ jumlah, daftar, teks }` bila
 *   kota kosong, atau detail `{ kunci, nama, moda, teks }`.
 */
export function transportLokal(kota) {
  const daftarNama = Object.keys(TRANSPORT_BANK).map((k) => TRANSPORT_BANK[k].nama);
  if (kota === undefined || kota === null || kota === '') {
    return {
      jumlah: daftarNama.length,
      daftar: daftarNama,
      teks: [
        `🚍 *Transportasi Umum Lokal* — ${daftarNama.length} kota tersedia`,
        `◉ Pilih : ${daftarNama.join(', ')}`,
        '',
        DISCLAIMER_TRANSPORT,
      ].join('\n'),
    };
  }
  const { kunci, data } = cariBank(kota, 'transportasi', TRANSPORT_BANK, TRANSPORT_ALIAS, daftarNama.join(', '));
  return {
    kunci,
    nama: data.nama,
    moda: salin(data.moda),
    teks: [
      `🚍 *Transportasi Umum ${data.nama}*`,
      ...data.moda.map((m) => `◉ ${m.nama} : ${m.rute}\n   Tarif ${m.tarif} — ${m.tips}`),
      '',
      DISCLAIMER_TRANSPORT,
    ].join('\n'),
  };
}

// ── 9. #274 Pencari kuliner khas daerah (data tanam) ────────────────────────

const KULINER_BANK = /** @type {Record<string, any>} */ ({
  padang: {
    nama: 'Padang',
    kuliner: [
      { nama: 'Rendang', deskripsi: 'Daging sapi dimasak santan dan rempah berjam-jam sampai kering, gurih dan tahan lama.' },
      { nama: 'Sate Padang', deskripsi: 'Sate daging dengan kuah kuning kental khas Minang, disiram bawang goreng.' },
      { nama: 'Nasi Padang', deskripsi: 'Nasi dengan puluhan pilihan lauk berkuah dan kering, pedas gurih.' },
      { nama: 'Gulai Ikan', deskripsi: 'Ikan segar berkuah santan kuning dengan rempah dan asam kandis.' },
    ],
  },
  bandung: {
    nama: 'Bandung',
    kuliner: [
      { nama: 'Batagor', deskripsi: 'Baso tahu goreng dengan bumbu kacang pedas manis, kulit tahu renyah.' },
      { nama: 'Nasi Timbel', deskripsi: 'Nasi dibungkus daun pisang, ditemani ayam goreng, sambal, dan sayur asem.' },
      { nama: 'Cilok', deskripsi: 'Bola tepung kenyal disundul tusuk, dicocol saus kacang pedas.' },
      { nama: 'Surabi', deskripsi: 'Panekuk tepung beras dimasak di cetakan tanah liat, disiram kinca gula merah.' },
    ],
  },
  jogja: {
    nama: 'Jogja',
    kuliner: [
      { nama: 'Gudeg', deskripsi: 'Nangka muda dimasak santan semalaman, disajikan dengan krecek, telur, dan ayam.' },
      { nama: 'Sate Klathak', deskripsi: 'Sate kambing ditusuk jeruji besi, dibakar hanya berbumbu garam dan kecap.' },
      { nama: 'Bakmi Jawa', deskripsi: 'Mie goreng atau rebus dengan telur dan ayam, dimasak di atas anglo arang.' },
      { nama: 'Kipo', deskripsi: 'Kue kecil kulit hijau isi gula merah dan kelapa sangrai khas Kotagede.' },
    ],
  },
  surabaya: {
    nama: 'Surabaya',
    kuliner: [
      { nama: 'Rawon', deskripsi: 'Sup daging berkuah hitam kluwek, disajikan dengan tauge pendek dan sambal.' },
      { nama: 'Rujak Cingur', deskripsi: 'Rujak sayur dan buah dengan cingur (moncong sapi), disiram bumbu petis kacang.' },
      { nama: 'Lontong Balap', deskripsi: 'Lontong, tauge, tahu, dan lentho disiram kuah kecambah, plus sate kerang.' },
      { nama: 'Semanggi Suroboyo', deskripsi: 'Semanggi air rebus dengan sambal petis kacang dan kerupuk gandum.' },
    ],
  },
  medan: {
    nama: 'Medan',
    kuliner: [
      { nama: 'Bika Ambon', deskripsi: 'Kue kuning berserat manis gurih dari adonan ragi santan, khas Medan (bukan Ambon).' },
      { nama: 'Soto Medan', deskripsi: 'Soto berkuah santan kuning dengan daging, bihun, perkedel, dan sambal.' },
      { nama: 'Roti Kahveci', deskripsi: 'Roti bakar tebal legendaris dengan selai kacang, mentega, dan keju.' },
      { nama: 'Es Teler', deskripsi: 'Potongan alpukat, nangka, dan kelapa muda dengan santan es kental manis.' },
    ],
  },
  makassar: {
    nama: 'Makassar',
    kuliner: [
      { nama: 'Coto Makassar', deskripsi: 'Sup daging dan jeroan berkuah gurih, disajikan dengan burasa dan sambal.' },
      { nama: 'Sop Konro', deskripsi: 'Iga sapi berkuah keluak gurih, atau versi bakar dengan sambal.' },
      { nama: 'Pisang Epe', deskripsi: 'Pisang kepok dipipihkan, dibakar, lalu disiram kuah gula merah cair.' },
      { nama: 'Pallubasa', deskripsi: 'Sup sapi kuah santan kental dengan kelapa sangrai, disajikan dengan burasa.' },
    ],
  },
  aceh: {
    nama: 'Aceh',
    kuliner: [
      { nama: 'Mie Aceh', deskripsi: 'Mie tebal tumis atau kuah pedas dengan daging atau seafood dan sayuran.' },
      { nama: 'Nasi Gurih', deskripsi: 'Nasi santan gurih khas Aceh, ditemani ayam goreng, telur, dan serundeng.' },
      { nama: 'Ayam Tangkap', deskripsi: 'Potongan ayam digoreng bersama daun temurui, pandan, dan cabai hijau.' },
      { nama: 'Kuah Beulangong', deskripsi: 'Gulai kepiting besar dimasak bersama dalam satu panci, pedas rempah.' },
    ],
  },
  bali: {
    nama: 'Bali',
    kuliner: [
      { nama: 'Babi Guling', deskripsi: 'Babi utuh dibumbui base genep dan dipanggang; kulit renyah, disajikan dengan sambal matah.' },
      { nama: 'Sate Lilit', deskripsi: 'Daging cincang berbumbu dililit di batang serai lalu dibakar.' },
      { nama: 'Nasi Campur Bali', deskripsi: 'Nasi dengan sate lilit, urap sayur, ayam suwir, dan sambal khas Bali.' },
      { nama: 'Bebek Betutu', deskripsi: 'Bebek berbumbu base genep dimasak lama sampai bumbu meresap sampai tulang.' },
    ],
  },
  semarang: {
    nama: 'Semarang',
    kuliner: [
      { nama: 'Lumpia Semarang', deskripsi: 'Gulungan kulit tipis isi rebung, telur, dan udang — hidang segar atau goreng.' },
      { nama: 'Tahu Pong', deskripsi: 'Tahu goreng berongga gurih, dicocol petis pedas dengan cabai rawit.' },
      { nama: 'Wingko Babat', deskripsi: 'Kue pipih kelapa dan ketan panggang, manis gurih dengan aroma kelapa.' },
      { nama: 'Bandeng Presto', deskripsi: 'Bandeng bumbu kuning dikukus tekanan tinggi sampai duri ikut lunak.' },
    ],
  },
  malang: {
    nama: 'Malang',
    kuliner: [
      { nama: 'Bakso Malang', deskripsi: 'Bakso lengkap dengan tahu isi, siomay, dan pangsit goreng berkuah bening.' },
      { nama: 'Cwiemie', deskripsi: 'Mie khas Malang direbus dengan topping sayur, ayam, dan pangsit rebus.' },
      { nama: 'Tahu Petis', deskripsi: 'Tahu goreng renyah dicocol petis (udang) hitam yang kental.' },
      { nama: 'Angsle', deskripsi: 'Wedang jahe panas berisi ketan, kacang-kacangan, roti, kismis, dan susu.' },
    ],
  },
  palembang: {
    nama: 'Palembang',
    kuliner: [
      { nama: 'Pempek', deskripsi: 'Adonan ikan giling dan tepung digoreng, disiram kuah cuko asam pedas manis.' },
      { nama: 'Tekwan', deskripsi: 'Bakso ikan mini dalam kuah bening gurih dengan jamur, soun, dan seledri.' },
      { nama: 'Mie Celor', deskripsi: 'Mie disiram kuah santan udang (ebi) kental gurih.' },
      { nama: 'Martabak HAR', deskripsi: 'Martabak tipis renyah dengan isian daging dan telur yang melimpah.' },
    ],
  },
  pontianak: {
    nama: 'Pontianak',
    kuliner: [
      { nama: 'Bubur Pedas', deskripsi: 'Bubur gurih pedas dari beras sangrai, rempah, kelapa, dan sayuran.' },
      { nama: 'Chai Kue', deskripsi: 'Kue kukus kenyal isi bangkuang atau kucai, ada kulit putih dan merah.' },
      { nama: 'Roti Tiam', deskripsi: 'Roti klasik toko roti Tionghoa Pontianak dengan isian srikaya, cokelat, atau keju.' },
      { nama: 'Ambuyat', deskripsi: 'Sagu hangat lengket dicocol kuah asam pedas, khas makan Dayak.' },
    ],
  },
  manado: {
    nama: 'Manado',
    kuliner: [
      { nama: 'Tinutuan (Bubur Manado)', deskripsi: 'Bubur campur labu, bayam, jagung, dan kangkung, ditemani ikan asin dan sambal roa.' },
      { nama: 'Cakalang Fufu', deskripsi: 'Ikan cakalang diasap sampai gurih, disajikan dengan dabu-dabu.' },
      { nama: 'Panada', deskripsi: 'Pastel goreng berisi cakalang pedas khas Manado.' },
      { nama: 'Dabu-dabu', deskripsi: 'Sambal segar potong tomat, cabai rawit, bawang, dan jeruk nipis.' },
    ],
  },
  betawi: {
    nama: 'Betawi (Jakarta)',
    kuliner: [
      { nama: 'Soto Betawi', deskripsi: 'Soto daging sapi berkuah santan gurih dengan tomat dan emping.' },
      { nama: 'Kerak Telor', deskripsi: 'Telur bebek dan ketan putih dimasak di wajan tanah liat, ditabur ebi dan bawang goreng.' },
      { nama: 'Nasi Uduk', deskripsi: 'Nasi santan wangi dengan tempe orek, semur, dan sambal kacang.' },
      { nama: 'Gado-gado Betawi', deskripsi: 'Sayuran rebus, lontong, dan telur disiram bumbu kacang kental dengan kerupuk.' },
    ],
  },
  lampung: {
    nama: 'Lampung',
    kuliner: [
      { nama: 'Seruit', deskripsi: 'Ikan goreng yang digonceng dengan sambal tempoyak dan lalapan.' },
      { nama: 'Sambal Tempoyak', deskripsi: 'Sambal dari durian fermentasi, asam pedas gurih.' },
      { nama: 'Lempok Durian', deskripsi: 'Dodol durian dimasak lama sampai kental, manis legit.' },
    ],
  },
});

const KULINER_ALIAS = aliasDari(KULINER_BANK, {
  jakarta: 'betawi',
  jkt: 'betawi',
  jogja: 'jogja',
  yogya: 'jogja',
  yogyakarta: 'jogja',
  minang: 'padang',
});

/**
 * Pencari kuliner khas daerah (15 daerah, 3-4 kuliner per daerah).
 * Daerah tidak dikenal → error + daftar pilihan.
 * @param {unknown} daerah nama daerah (mis. 'padang', 'Jakarta').
 * @returns {Record<string, any>} overview `{ jumlah, daftar, teks }` bila
 *   daerah kosong, atau detail `{ kunci, nama, kuliner, teks }`.
 */
export function kulinerDaerah(daerah) {
  const daftarNama = Object.keys(KULINER_BANK).map((k) => KULINER_BANK[k].nama);
  if (daerah === undefined || daerah === null || daerah === '') {
    return {
      jumlah: daftarNama.length,
      daftar: daftarNama,
      teks: [
        `🍜 *Kuliner Khas Daerah* — ${daftarNama.length} daerah tersedia`,
        `◉ Pilih : ${daftarNama.join(', ')}`,
        '',
        DISCLAIMER_KULINER,
      ].join('\n'),
    };
  }
  const { kunci, data } = cariBank(daerah, 'kuliner daerah', KULINER_BANK, KULINER_ALIAS, daftarNama.join(', '));
  return {
    kunci,
    nama: data.nama,
    kuliner: salin(data.kuliner),
    teks: [
      `🍜 *Kuliner Khas ${data.nama}*`,
      ...data.kuliner.map((k) => `◉ ${k.nama} — ${k.deskripsi}`),
      '',
      DISCLAIMER_KULINER,
    ].join('\n'),
  };
}

// ── 10. #276 Checklist & estimasi biaya umrah/haji (data tanam) ─────────────

const UMRAH_DATA = /** @type {Record<string, any>} */ ({
  umrah: {
    hari: 10,
    paketDefault: 35_000_000,
    makanHarian: 150_000,
    siwak: 20_000,
    simcard: 120_000,
    dokumen: [
      'Paspor dengan masa berlaku tersisa minimal 6 bulan',
      'Visa umrah (diurus travel PPIH resmi)',
      'Vaksin meningitis ACYW135 + sertifikat Internasional (ICA)',
      'Pas foto 3x4 latar putih minimal 4 lembar',
      'KTP, KK, dan identitas lain yang dipinta travel',
      'Tiket dan itinerary resmi dari travel',
    ],
    bekal: [
      'Ihram/mukena minimal 2 set',
      'Sandal anti slip dan sepatu slip on',
      'Pouch dokumen anti air (digantung di leher)',
      'Obat pribadi, vitamin, dan masker',
      'Siwak, termos tahan panas, botol minum kecil',
      'Koper 28-30 inch sesuai batas bagasi travel',
      'Jaket tipis (subuh di Mekah dingin) dan kaos dalam',
      'Sajadah lipat dan powerbank',
    ],
    manasik: [
      'Niat ihram di miqat + talbiyah "Labaikallahumma umratan"',
      'Tawaf 7 keliling Kabah dimulai sejajar Hajar Aswad',
      'Salat 2 rakaat di belakang Maqam Ibrahim (bila memungkinkan)',
      "Sa'i 7 putaran dari bukit Safa ke Marwah",
      'Tahallul: cukur atau kurangi rambut, larangan ihram batal',
    ],
  },
  haji: {
    hari: 40,
    paketDefault: 55_000_000,
    makanHarian: 120_000,
    siwak: 20_000,
    simcard: 120_000,
    dokumen: [
      'Paspor dengan masa berlaku tersisa minimal 6 bulan',
      'Visa haji (diurus Kemenag/PPIH)',
      'Vaksin meningitis ACYW135 + sertifikat Internasional (ICA)',
      'Pas foto 3x4 latar putih minimal 4 lembar',
      'KTP, KK, dan identitas lain',
      'Bukti pembayaran BPIH dan kartu asrama haji',
      'Buku catatan manasik dan buku doa',
    ],
    bekal: [
      'Ihram/mukena minimal 2 set',
      'Sandal anti slip dan sepatu slip on',
      'Pouch dokumen anti air (digantung di leher)',
      'Obat pribadi, vitamin, dan masker',
      'Siwak, termos tahan panas, botol minum kecil',
      'Koper 28-30 inch sesuai batas bagasi',
      'Bekal makan kering untuk wukuf dan mabit',
      'Jaket tipis dan selimut ringan (malam Mina dingin)',
      'Sajadah lipat dan powerbank',
    ],
    manasik: [
      'Ihram dan niat haji di miqat',
      'Wukuf di Padang Arafah 9 Dzulhijjah — doa dan dzikir sepanjang hari',
      'Mabit (menginap) di Muzdalifah sambil mengumpulkan kerikil',
      'Lontar jumrah di Mina: jumrah ula dan wusta, lalu aqabah 7x',
      'Nahar (menyembelih hadyu) kemudian tahallul (cukur rambut)',
      'Tawaf ifadhah dan Sa\'i',
      'Tawaf wada sebelum pulang',
    ],
  },
});

/**
 * Checklist & estimasi biaya umrah/haji: dokumen, bekal, manasik ringkas,
 * estimasi saku (makan, siwak, simcard, cadangan), dan total paket + saku.
 * @param {{ jenis?: unknown, paketRupiah?: unknown }} [p] jenis 'umrah'
 *   (bawaan) atau 'haji'; paketRupiah opsional untuk override harga paket.
 * @returns {Record<string, any>} `{ jenis, hari, paketRupiah, saku, totalEstimasi, dokumen, bekal, manasik, teks }`
 */
export function umrahChecklist(p = {}) {
  const masukan = p ?? {};
  const jenis = masukan.jenis == null || masukan.jenis === '' ? 'umrah' : String(masukan.jenis).trim().toLowerCase();
  if (!UMRAH_DATA[jenis]) {
    throw new Error(`Jenis "${masukan.jenis ?? ''}" tidak dikenal. Pilihan: ${UMRAH_JENIS.join(', ')}.`);
  }
  const d = UMRAH_DATA[jenis];
  const paket = masukan.paketRupiah == null
    ? d.paketDefault
    : cekRentang(masukan.paketRupiah, 'Paket rupiah', 1_000_000, 2_000_000_000);
  const makanTotal = d.hari * d.makanHarian;
  const subtotal = makanTotal + d.siwak + d.simcard;
  const cadangan = Math.round(subtotal * 0.15);
  const saku = {
    makanHarian: d.makanHarian,
    makanTotal,
    siwak: d.siwak,
    simcard: d.simcard,
    subtotal,
    cadangan,
    total: subtotal + cadangan,
  };
  const totalEstimasi = Math.round(paket) + saku.total;
  const teks = [
    `🕋 *Checklist ${jenis === 'umrah' ? 'Umrah' : 'Haji'}*`,
    `◉ Paket : ${rupiah(paket)}${masukan.paketRupiah == null ? ' (estimasi default)' : ''}`,
    `◉ Durasi : ±${d.hari} hari`,
    '◉ Biaya saku :',
    `   • Makan ${d.hari} hari × ${rupiah(d.makanHarian)} = ${rupiah(makanTotal)}`,
    `   • Siwak & keperluan kecil : ${rupiah(d.siwak)}`,
    `   • Simcard lokal : ${rupiah(d.simcard)}`,
    `   • Cadangan 15% : ${rupiah(cadangan)}`,
    `   • Total saku : ${rupiah(saku.total)}`,
    `◉ Total estimasi : ${rupiah(totalEstimasi)} (paket + saku)`,
    '◉ Dokumen :',
    ...d.dokumen.map((x, i) => `   ${i + 1}. ${x}`),
    '◉ Bekal :',
    ...d.bekal.map((x) => `   • ${x}`),
    '◉ Manasik ringkas :',
    ...d.manasik.map((x, i) => `   ${i + 1}. ${x}`),
    '',
    DISCLAIMER_IBADAH,
  ].join('\n');
  return {
    jenis,
    hari: d.hari,
    paketRupiah: Math.round(paket),
    saku,
    totalEstimasi,
    dokumen: salin(d.dokumen),
    bekal: salin(d.bekal),
    manasik: salin(d.manasik),
    teks,
  };
}
