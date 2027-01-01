// Fitur riset & statistik (16 fitur, tanpa jaringan): generator angka acak
// ber-seed (mulberry32), kalkulator sampel Slovin, statistik deskriptif,
// korelasi Pearson, tabel distribusi frekuensi (aturan Sturges), persentil &
// kuartil (interpolasi linear), pembuat kuesioner skala Likert PDF (pdf-lib),
// rekap hasil kuesioner persisten per grup, panduan metodologi penelitian
// (BAB III ringkas), kamus istilah statistik, konverter satuan ilmiah,
// pencatat stok pakaian & ukuran keluarga persisten per pengguna, jadwal &
// checklist laundry, resep masakan hemat sesuai budget, panduan menu catering
// mingguan, dan panduan menyimpan bumbu & rempah.
// Data persisten terpisah per fitur: kuesioner.json (per chatId) dan
// stokpakaian.json (per userId). Angka rupiah & biaya bahan adalah estimasi
// edukasi pasar 2026, bukan harga resmi.
// Dipakai command .acakseed .slovin .statistik .korelasi .frekuensi
// .persentil .kuesioner .kuesionerrekap .metodologi .istilahstat
// .satuanilmiah .stokpakaian .laundry .resephemat .catering .rempah.

import path from 'node:path';
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import { DATA_DIR } from '../paths.js';
import { JsonStore } from '../infrastructure/storage/json-store.js';

const WIB_MS = 7 * 3_600_000;

/** File data rekap kuesioner per grup. */
export const KUESIONER_DB = path.join(DATA_DIR, 'kuesioner.json');
/** File data stok pakaian keluarga per pengguna. */
export const STOKPAKAIAN_DB = path.join(DATA_DIR, 'stokpakaian.json');

/** Skala Likert tetap untuk kuesioner persisten. */
export const KUESIONER_SKALA = 5;
/** Batas jumlah pertanyaan kuesioner. */
export const KUESIONER_PERTANYAAN_MAKS = 20;
/** Jenis pakaian yang bisa dicatat. */
export const STOKPAKAIAN_JENIS = ['kaos', 'kemeja', 'celana', 'jaket', 'rok', 'gamis'];
/** Ukuran pakaian yang dikenal. */
export const STOKPAKAIAN_UKURAN = ['S', 'M', 'L', 'XL', 'XXL'];
/** Batas entri stok pakaian per pengguna. */
export const STOKPAKAIAN_MAKS = 100;

const angka = (nilai, maksDesimal = 2) => Number(nilai).toLocaleString('id-ID', { maximumFractionDigits: maksDesimal });
const rupiah = (nilai) => `Rp ${Math.round(Number(nilai) || 0).toLocaleString('id-ID')}`;
/** @param {number} x @param {number} [d] */
const bulat = (x, d = 4) => Number(Number(x).toFixed(d));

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
function cekTeks(nilai, pesan, min, maks) {
  const s = String(nilai ?? '').trim();
  if (s.length < min || s.length > maks) throw new Error(pesan);
  return s;
}

/** @param {unknown} nilai @param {string} nama @param {number} min @param {number} max @param {{ bulat?: boolean }} [opts] @returns {number} */
function cekRentang(nilai, nama, min, max, { bulat: bulatkan = false } = {}) {
  let n = Number(nilai);
  if (!Number.isFinite(n) || n < min || n > max) throw new Error(`${nama} harus angka ${angka(min)}-${angka(max)}.`);
  if (bulatkan) n = Math.round(n);
  return n;
}

/** @param {unknown[]} arr @param {string} pesan @returns {number[]} */
function cekArrayAngka(arr, pesan) {
  const v = arr.map(Number);
  if (v.some((x) => !Number.isFinite(x))) throw new Error(pesan);
  return v;
}

/** Salin dalam (JSON) supaya pemanggil tidak memegang referensi db. */
function salin(x) { return JSON.parse(JSON.stringify(x)); }

/** @param {string} a @param {string} b */
function namaSama(a, b) { return a.toLowerCase() === b.toLowerCase(); }

/** @param {unknown} teks @returns {string} slug aman untuk nama file */
function slugFile(teks) {
  return String(teks ?? '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'riset';
}

/** Tanggal WIB (UTC+7) hari ini dalam format YYYY-MM-DD. @param {number} [now] @returns {string} */
function wibTanggal(now = Date.now()) {
  return new Date(Number(now) + WIB_MS).toISOString().slice(0, 10);
}

// ── 1. #642 Generator angka acak ber-seed (murni) ──────────────────────────

/** Hash FNV-1a 32-bit agar seed berupa teks juga deterministik. @param {string} teks @returns {number} */
function hashSeed(teks) {
  let h = 0x811c9dc5;
  for (let i = 0; i < teks.length; i++) {
    h ^= teks.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/** PRNG mulberry32 — urutan keluaran hanya ditentukan oleh seed. @param {number} seed @returns {() => number} */
function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), a | 1);
    t = (t + Math.imul(t ^ (t >>> 7), t | 61)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Generator angka acak deterministik: seed sama selalu menghasilkan deret yang
 * sama (cocok untuk undian/qr yang perlu diverifikasi ulang).
 * @param {unknown} seed angka atau teks apa pun (teks di-hash FNV-1a).
 * @param {{ min?: unknown, max?: unknown, jumlah?: unknown }} [opts] min/maks batas hasil; jumlah 1-100 (default 10).
 * @returns {{ seed: unknown, min: number, max: number, jumlah: number, angka: number[], teks: string }}
 */
export function acakSeed(seed, opts = {}) {
  const o = opts ?? {};
  const s = String(seed ?? '').trim();
  if (!s) throw new Error('Seed wajib diisi (angka atau teks).');
  const lo = cekRentang(o.min ?? 0, 'Batas minimum', -1e12, 1e12);
  const hi = cekRentang(o.max ?? 100, 'Batas maksimum', -1e12, 1e12);
  if (lo >= hi) throw new Error('Batas minimum harus lebih kecil dari batas maksimum.');
  const n = cekRentang(o.jumlah ?? 10, 'Jumlah angka', 1, 100, { bulat: true });
  const seedNum = /^-?\d+(\.\d+)?$/.test(s) ? Number(s) : hashSeed(s);
  const rand = mulberry32(seedNum);
  const hasil = [];
  for (let i = 0; i < n; i++) hasil.push(Math.round((lo + rand() * (hi - lo)) * 100) / 100);
  const teks = [
    '🎲 *Angka Acak Ber-seed*', '',
    `◉ Seed : ${s} | Rentang : ${angka(lo)} - ${angka(hi)} | Jumlah : ${angka(n)}`, '',
    `◉ ${hasil.map((x) => angka(x)).join(', ')}`, '',
    '_Seed sama selalu menghasilkan deret yang sama — simpan seed untuk memverifikasi ulang hasil undian._',
  ].join('\n');
  return { seed, min: lo, max: hi, jumlah: n, angka: hasil, teks };
}

// ── 2. #643 Kalkulator sampel penelitian (Slovin, murni) ───────────────────

const POPULASI_CONTOH = [50, 100, 200, 300, 500, 1000, 5000, 10000];

/**
 * Hitung sampel minimal rumus Slovin n = N/(1+N·e²) dibulatkan ke atas,
 * disertai tabel contoh populasi umum pada margin yang dipilih.
 * @param {{ populasi?: unknown, margin?: unknown }} [p] populasi 1-10.000.000; margin 0,01-0,3 (default 0,05).
 * @returns {{ populasi: number, margin: number, sampel: number, tabel: Array<{ populasi: number, sampel: number }>, teks: string }}
 */
export function slovinKalk(p = {}) {
  const masukan = p ?? {};
  const N = cekRentang(masukan.populasi, 'Populasi', 1, 10_000_000, { bulat: true });
  const e = cekRentang(masukan.margin ?? 0.05, 'Margin of error', 0.01, 0.3);
  const sampel = Math.ceil(N / (1 + N * e * e));
  const tabel = POPULASI_CONTOH.map((n) => ({ populasi: n, sampel: Math.ceil(n / (1 + n * e * e)) }));
  const teks = [
    '📐 *Kalkulator Sampel Penelitian (Rumus Slovin)*', '',
    `◉ Populasi : ${angka(N)}`,
    `◉ Margin of error : ${angka(e * 100)}%`,
    `◉ Sampel minimal : *${angka(sampel)} responden* (dibulatkan ke atas)`, '',
    'Rumus : n = N / (1 + N × e²)',
    'dengan n = sampel, N = populasi, e = margin of error.', '',
    `*Tabel contoh populasi umum (margin ${angka(e * 100)}%):*`,
    ...tabel.map((t) => `◉ ${angka(t.populasi)} populasi → ${angka(t.sampel)} sampel`), '',
    '_Margin 5% lazim untuk skripsi/tesis; pakai 10% bila waktu dan biaya penelitian terbatas._',
  ].join('\n');
  return { populasi: N, margin: e, sampel, tabel, teks };
}

// ── 3. #644 Statistik deskriptif (murni) ───────────────────────────────────

/**
 * Statistik deskriptif lengkap: mean, median, modus, min-max, range, dan
 * simpangan baku/varians sampel (pembagi n-1). Wajib minimal 2 angka.
 * @param {unknown} nilaiArray array angka (min 2, semua harus angka valid).
 * @returns {{ n: number, mean: number, median: number, modus: number[], min: number, max: number, range: number, sd: number, varians: number, teks: string }}
 */
export function statistikDeskriptif(nilaiArray) {
  if (!Array.isArray(nilaiArray) || nilaiArray.length < 2) {
    throw new Error('Kirim minimal 2 angka untuk statistik deskriptif, contoh: 80 85 90.');
  }
  const v = cekArrayAngka(nilaiArray, 'Semua nilai harus angka valid.');
  const n = v.length;
  const sorted = [...v].sort((a, b) => a - b);
  const mean = v.reduce((t, x) => t + x, 0) / n;
  const median = n % 2 ? sorted[(n - 1) / 2] : (sorted[n / 2 - 1] + sorted[n / 2]) / 2;
  const freq = new Map();
  for (const x of v) freq.set(x, (freq.get(x) ?? 0) + 1);
  const maksFreq = Math.max(...freq.values());
  const modus = [...freq.entries()].filter(([, f]) => f === maksFreq).map(([x]) => x).sort((a, b) => a - b);
  const min = sorted[0];
  const max = sorted[n - 1];
  const range = max - min;
  const varians = v.reduce((t, x) => t + (x - mean) ** 2, 0) / (n - 1);
  const sd = Math.sqrt(varians);
  const teks = [
    '📊 *Statistik Deskriptif*', '',
    `◉ n : ${angka(n)} data`,
    `◉ Mean (rata-rata) : ${angka(bulat(mean))}`,
    `◉ Median : ${angka(bulat(median))}`,
    `◉ Modus : ${modus.map((x) => angka(bulat(x))).join(', ')}${modus.length > 1 ? ' (multimodal)' : ''}`,
    `◉ Min : ${angka(bulat(min))} | Max : ${angka(bulat(max))} | Range : ${angka(bulat(range))}`,
    `◉ Simpangan baku (sampel) : ${angka(bulat(sd))}`,
    `◉ Varians (sampel) : ${angka(bulat(varians))}`, '',
    '_SD & varians memakai pembagi n-1 (data sampel). Untuk data populasi penuh, pembaginya n._',
  ].join('\n');
  return { n, mean: bulat(mean), median: bulat(median), modus, min, max, range, sd: bulat(sd), varians: bulat(varians), teks };
}

// ── 4. #645 Kalkulator korelasi Pearson (murni) ────────────────────────────

/** @param {number} r @returns {string} */
function kekuatanKorelasi(r) {
  const a = Math.abs(r);
  if (a >= 0.8) return 'sangat kuat';
  if (a >= 0.6) return 'kuat';
  if (a >= 0.4) return 'sedang';
  if (a >= 0.2) return 'lemah';
  return 'sangat lemah';
}

/**
 * Korelasi Pearson r antara dua variabel: kekuatan (sangat lemah sampai
 * sangat kuat) dan arah (positif/negatif/netral). Data konstan ditolak.
 * @param {unknown} xArray array angka variabel x (min 3).
 * @param {unknown} yArray array angka variabel y — panjang harus sama dengan x.
 * @returns {{ n: number, r: number, kekuatan: string, arah: string, teks: string }}
 */
export function pearsonKalk(xArray, yArray) {
  if (!Array.isArray(xArray) || !Array.isArray(yArray)) throw new Error('Data x dan y wajib berupa array angka.');
  if (xArray.length !== yArray.length) {
    throw new Error(`Panjang data x (${xArray.length}) dan y (${yArray.length}) harus sama.`);
  }
  if (xArray.length < 3) throw new Error('Korelasi Pearson butuh minimal 3 pasangan data.');
  const x = cekArrayAngka(xArray, 'Semua nilai x harus angka valid.');
  const y = cekArrayAngka(yArray, 'Semua nilai y harus angka valid.');
  const n = x.length;
  const mx = x.reduce((t, v) => t + v, 0) / n;
  const my = y.reduce((t, v) => t + v, 0) / n;
  let sxy = 0, sxx = 0, syy = 0;
  for (let i = 0; i < n; i++) {
    const dx = x[i] - mx;
    const dy = y[i] - my;
    sxy += dx * dy;
    sxx += dx * dx;
    syy += dy * dy;
  }
  if (sxx === 0 || syy === 0) {
    throw new Error('Korelasi tidak terdefinisi: salah satu data nilainya konstan (simpangan baku 0).');
  }
  const r = bulat(sxy / Math.sqrt(sxx * syy), 6);
  const arah = r > 0 ? 'positif' : r < 0 ? 'negatif' : 'netral (tidak ada hubungan linear)';
  const teks = [
    '🔗 *Korelasi Pearson*', '',
    `◉ n : ${angka(n)} pasangan data`,
    `◉ r : ${angka(r, 3)} (rentang -1 sampai 1)`,
    `◉ Kekuatan : ${kekuatanKorelasi(r)}`,
    `◉ Arah : ${arah}`, '',
    '_Korelasi hanya menunjukkan hubungan linear, bukan sebab-akibat. |r| 0,8-1 sangat kuat, 0,6-0,8 kuat, 0,4-0,6 sedang, 0,2-0,4 lemah, 0-0,2 sangat lemah._',
  ].join('\n');
  return { n, r, kekuatan: kekuatanKorelasi(r), arah, teks };
}

// ── 5. #646 Tabel distribusi frekuensi (murni) ─────────────────────────────

/**
 * Tabel distribusi frekuensi dengan interval kelas. Jumlah kelas default
 * dihitung dengan aturan Sturges k = ceil(1 + 3,322·log10 n). Kelas terakhir
 * memakai batas atas inklusif.
 * @param {unknown} nilaiArray array angka (min 3, harus bervariasi).
 * @param {{ jumlahKelas?: unknown }} [opts] jumlahKelas 2-20 (default Sturges).
 * @returns {{ n: number, min: number, max: number, kelas: number, lebar: number, tabel: Array<{ no: number, dari: number, hingga: number, frekuensi: number, kumulatif: number }>, teks: string }}
 */
export function frekuensiTabel(nilaiArray, opts = {}) {
  const o = opts ?? {};
  if (!Array.isArray(nilaiArray) || nilaiArray.length < 3) {
    throw new Error('Tabel frekuensi butuh minimal 3 angka.');
  }
  const v = cekArrayAngka(nilaiArray, 'Semua nilai harus angka valid.');
  const n = v.length;
  const min = Math.min(...v);
  const max = Math.max(...v);
  if (min === max) throw new Error('Semua nilai sama — tabel frekuensi butuh data yang bervariasi.');
  const k = o.jumlahKelas == null
    ? Math.ceil(1 + 3.322 * Math.log10(n))
    : cekRentang(o.jumlahKelas, 'Jumlah kelas', 2, 20, { bulat: true });
  const lebar = (max - min) / k;
  const tabel = [];
  let kumulatif = 0;
  for (let i = 0; i < k; i++) {
    const dari = min + i * lebar;
    const hingga = dari + lebar;
    const frekuensi = v.filter((x) => (i < k - 1 ? x >= dari && x < hingga : x >= dari && x <= max)).length;
    kumulatif += frekuensi;
    tabel.push({ no: i + 1, dari: bulat(dari, 2), hingga: bulat(hingga, 2), frekuensi, kumulatif });
  }
  const teks = [
    '📈 *Tabel Distribusi Frekuensi*', '',
    `◉ n : ${angka(n)} data | Rentang : ${angka(bulat(min, 2))} - ${angka(bulat(max, 2))} (${angka(bulat(max - min, 2))})`,
    `◉ Kelas : ${angka(k)}${o.jumlahKelas == null ? ' (aturan Sturges)' : ''} | Lebar kelas : ${angka(bulat(lebar, 2))}`, '',
    ...tabel.map((t) => `◉ Kelas ${t.no} : ${angka(t.dari)} - ${angka(t.hingga)} → ${t.frekuensi} data (kumulatif ${t.kumulatif})`), '',
    '_Interval memakai [dari, hingga); kelas terakhir menampung nilai maksimum._',
  ].join('\n');
  return { n, min, max, kelas: k, lebar: bulat(lebar, 2), tabel, teks };
}

// ── 6. #647 Persentil & kuartil (murni) ────────────────────────────────────

/** Kuartil internal metode interpolasi linear (PERCENTILE.INC). @param {number[]} sorted @param {number} p @returns {number} */
function persenInterpolasi(sorted, p) {
  const idx = ((sorted.length - 1) * p) / 100;
  const lo = Math.floor(idx);
  const hi = Math.ceil(idx);
  return bulat(sorted[lo] + (idx - lo) * (sorted[hi] - sorted[lo]), 4);
}

/** Siapkan data terurut untuk persentil/kuartil. @param {unknown} nilaiArray @returns {number[]} */
function siapkanUrut(nilaiArray) {
  if (!Array.isArray(nilaiArray) || nilaiArray.length < 2) {
    throw new Error('Kirim minimal 2 angka untuk kalkulasi persentil/kuartil.');
  }
  const v = cekArrayAngka(nilaiArray, 'Semua nilai harus angka valid.');
  return [...v].sort((a, b) => a - b);
}

/**
 * Persentil ke-p dengan interpolasi linear: posisi = (n-1) × p/100.
 * @param {unknown} nilaiArray array angka (min 2).
 * @param {unknown} p persentil 0-100.
 * @returns {{ p: number, nilai: number, posisi: number, teks: string }}
 */
export function persentilKalk(nilaiArray, p) {
  if (p == null) throw new Error('Persentil wajib diisi (0-100).');
  const persen = cekRentang(p, 'Persentil', 0, 100);
  const sorted = siapkanUrut(nilaiArray);
  const posisi = bulat(((sorted.length - 1) * persen) / 100, 2);
  const hasil = persenInterpolasi(sorted, persen);
  const teks = [
    `🎯 *Persentil ke-${angka(persen)}*`, '',
    `◉ Data : ${angka(sorted.length)} angka`,
    `◉ Posisi : (${angka(sorted.length)}-1) × ${angka(persen)}% = ${angka(posisi)}`,
    `◉ Hasil : *${angka(hasil)}*`, '',
    '_Metode interpolasi linear: nilai = data[floor(posisi)] + desimal × (data[ceil(posisi)] - data[floor(posisi)])._',
  ].join('\n');
  return { p: persen, nilai: hasil, posisi, teks };
}

/**
 * Kuartil Q1/Q2/Q3 + IQR dan deteksi outlier (1,5×IQR).
 * @param {unknown} nilaiArray array angka (min 2).
 * @returns {{ q1: number, q2: number, q3: number, iqr: number, batasBawah: number, batasAtas: number, outlier: number[], teks: string }}
 */
export function kuartilKalk(nilaiArray) {
  const sorted = siapkanUrut(nilaiArray);
  const q1 = persenInterpolasi(sorted, 25);
  const q2 = persenInterpolasi(sorted, 50);
  const q3 = persenInterpolasi(sorted, 75);
  const iqr = bulat(q3 - q1, 4);
  const batasBawah = bulat(q1 - 1.5 * iqr, 4);
  const batasAtas = bulat(q3 + 1.5 * iqr, 4);
  const outlier = sorted.filter((x) => x < batasBawah || x > batasAtas);
  const teks = [
    '📦 *Kuartil (Q1, Q2, Q3)*', '',
    `◉ Q1 : ${angka(q1)} | Q2 (median) : ${angka(q2)} | Q3 : ${angka(q3)}`,
    `◉ IQR (Q3 - Q1) : ${angka(iqr)}`,
    `◉ Batas outlier : < ${angka(batasBawah)} atau > ${angka(batasAtas)}`,
    `◉ Outlier terdeteksi : ${outlier.length ? outlier.map((x) => angka(bulat(x))).join(', ') : 'tidak ada'}`, '',
    '_Boxplot memakai IQR; titik di luar 1,5×IQR dari kuartil dianggap pencilan._',
  ].join('\n');
  return { q1, q2, q3, iqr, batasBawah, batasAtas, outlier, teks };
}

// ── 7. #648 Pembuat kuesioner skala Likert PDF (pdf-lib, murni) ────────────

const A4 = /** @type {[number, number]} */ ([595, 842]);
const KU_MARGIN = 50;
const KU_INK = rgb(0.08, 0.11, 0.2);
const KU_ABU = rgb(0.42, 0.47, 0.56);
const KU_GARIS = rgb(0.72, 0.76, 0.84);
const KU_HEADER_BG = rgb(0.9, 0.93, 0.97);
const PDF_AMAN_RE = /[^\x20-\x7E\u00A0-\u00FF\u20AC\u2018\u2019\u201C\u201D\u2013\u2014\u2022]/g;

/** Ganti karakter di luar WinAnsi (emoji dll) — pdf-lib melempar error bila tidak. @param {unknown} teks @returns {string} */
function teksAmanPdf(teks) {
  return String(teks ?? '').replace(/[\r\n\t]+/g, ' ').replace(PDF_AMAN_RE, '?').trim();
}

/** Bungkus teks PDF berdasar lebar nyata font. @param {string} teks @param {import('pdf-lib').PDFFont} font @param {number} size @param {number} maxWidth @returns {string[]} */
function bungkusTeksPdf(teks, font, size, maxWidth) {
  const kata = String(teks ?? '').split(/\s+/).filter(Boolean);
  const baris = [];
  let cur = '';
  for (const k of kata) {
    const next = cur ? `${cur} ${k}` : k;
    if (font.widthOfTextAtSize(next, size) <= maxWidth) cur = next;
    else { if (cur) baris.push(cur); cur = k; }
  }
  if (cur) baris.push(cur);
  return baris;
}

/**
 * Buat lembar kuesioner skala Likert PDF A4: judul, petunjuk skala, kolom
 * identitas responden, tabel pertanyaan × kolom skor 1..skala berisi kotak
 * centang, ucapan terima kasih, dan blok tanda tangan peneliti (bila diisi).
 * @param {{ judul?: unknown, petunjuk?: unknown, pertanyaan?: unknown, skala?: unknown, peneliti?: unknown }} [p]
 *        judul wajib; pertanyaan 1-30 butir (tiap butir maks 150 karakter); skala 2-10 (default 5); peneliti opsional.
 * @returns {Promise<{ buffer: Buffer, nama: string }>} buffer PDF dan nama file saran.
 */
export async function kuesionerPdf(p = {}) {
  const masukan = p ?? {};
  const jd = teksAmanPdf(cekTeks(masukan.judul, 'Judul kuesioner wajib 1-100 karakter.', 1, 100));
  if (!Array.isArray(masukan.pertanyaan)) throw new Error('Pertanyaan wajib berupa array teks.');
  const daftar = masukan.pertanyaan
    .map((q) => teksAmanPdf(String(q ?? '').trim()).slice(0, 150))
    .filter(Boolean);
  if (daftar.length < 1 || daftar.length > 30) throw new Error('Kuesioner butuh 1-30 pertanyaan.');
  const sk = cekRentang(masukan.skala ?? 5, 'Skala Likert', 2, 10, { bulat: true });
  const pj = masukan.petunjuk == null
    ? (sk === 5
      ? 'Beri tanda centang (v) pada kolom skor yang paling sesuai: 1 = sangat tidak setuju, 2 = tidak setuju, 3 = netral, 4 = setuju, 5 = sangat setuju.'
      : `Beri tanda centang (v) pada kolom skor yang paling sesuai, dari 1 (paling tidak setuju) sampai ${sk} (paling setuju).`)
    : teksAmanPdf(cekTeks(masukan.petunjuk, 'Petunjuk wajib 1-300 karakter.', 1, 300));
  const penyusun = masukan.peneliti == null ? '' : teksAmanPdf(cekTeks(masukan.peneliti, 'Nama peneliti wajib 1-60 karakter.', 1, 60));

  const doc = await PDFDocument.create();
  doc.setTitle(`Kuesioner ${jd}`);
  if (penyusun) doc.setAuthor(penyusun);
  let page = doc.addPage(A4);
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const W = page.getWidth() - KU_MARGIN * 2;
  const colNo = 26;
  const colSkala = 40;
  const colTanya = W - colNo - colSkala * sk;
  const tengah = (t, yy, size, f, color) =>
    page.drawText(t, { x: KU_MARGIN + (W - f.widthOfTextAtSize(t, size)) / 2, y: yy, size, font: f, color });

  let y = page.getHeight() - KU_MARGIN;
  tengah(jd, y - 18, 14, bold, KU_INK);
  tengah('LEMBAR KUESIONER PENELITIAN', y - 34, 9, font, KU_ABU);
  page.drawLine({ start: { x: KU_MARGIN, y: y - 44 }, end: { x: KU_MARGIN + W, y: y - 44 }, thickness: 1.2, color: KU_INK });

  y -= 58;
  for (const line of bungkusTeksPdf(pj, font, 9, W)) {
    page.drawText(line, { x: KU_MARGIN, y, size: 9, font, color: KU_ABU, lineHeight: 12 });
    y -= 12;
  }
  y -= 6;
  page.drawText('Nama (opsional) : ........................................', { x: KU_MARGIN, y, size: 9, font, color: KU_INK });
  page.drawText('Tanggal : ......./......./........', { x: KU_MARGIN + 270, y, size: 9, font, color: KU_INK });
  y -= 24;

  const barisPertanyaan = daftar.map((q) => bungkusTeksPdf(q, font, 9, colTanya - 8));

  const tulisHeader = () => {
    const h = 20;
    const sel = (x, width) =>
      page.drawRectangle({ x, y: y - h, width, height: h, color: KU_HEADER_BG, borderColor: KU_GARIS, borderWidth: 0.75 });
    sel(KU_MARGIN, colNo);
    sel(KU_MARGIN + colNo, colTanya);
    for (let s = 1; s <= sk; s++) {
      const x = KU_MARGIN + colNo + colTanya + (s - 1) * colSkala;
      sel(x, colSkala);
      const label = String(s);
      page.drawText(label, { x: x + (colSkala - font.widthOfTextAtSize(label, 9)) / 2, y: y - h + 6, size: 9, font: bold, color: KU_INK });
    }
    page.drawText('No', { x: KU_MARGIN + 7, y: y - h + 6, size: 9, font: bold, color: KU_INK });
    page.drawText('Pertanyaan', { x: KU_MARGIN + colNo + 5, y: y - h + 6, size: 9, font: bold, color: KU_INK });
    y -= h;
  };
  const halamanBaru = () => {
    page = doc.addPage(A4);
    y = page.getHeight() - KU_MARGIN;
    tulisHeader();
  };

  tulisHeader();
  daftar.forEach((q, i) => {
    const tinggi = Math.max(30, barisPertanyaan[i].length * 12 + 10);
    if (y - tinggi < KU_MARGIN + 30) halamanBaru();
    page.drawRectangle({ x: KU_MARGIN, y: y - tinggi, width: colNo, height: tinggi, borderColor: KU_GARIS, borderWidth: 0.75 });
    const noLabel = String(i + 1);
    page.drawText(noLabel, { x: KU_MARGIN + (colNo - font.widthOfTextAtSize(noLabel, 9)) / 2, y: y - 12, size: 9, font, color: KU_INK });
    page.drawRectangle({ x: KU_MARGIN + colNo, y: y - tinggi, width: colTanya, height: tinggi, borderColor: KU_GARIS, borderWidth: 0.75 });
    barisPertanyaan[i].forEach((line, j) =>
      page.drawText(line, { x: KU_MARGIN + colNo + 5, y: y - 12 - j * 12, size: 9, font, color: KU_INK }));
    for (let s = 0; s < sk; s++) {
      const x = KU_MARGIN + colNo + colTanya + s * colSkala;
      page.drawRectangle({ x, y: y - tinggi, width: colSkala, height: tinggi, borderColor: KU_GARIS, borderWidth: 0.75 });
      page.drawRectangle({ x: x + (colSkala - 11) / 2, y: y - tinggi + (tinggi - 11) / 2, width: 11, height: 11, borderColor: KU_ABU, borderWidth: 1 });
    }
    y -= tinggi;
  });

  y -= 40;
  if (y < KU_MARGIN + 90) halamanBaru();
  tengah('Terima kasih atas partisipasi dan kejujuran Anda dalam mengisi kuesioner ini.', y, 10, bold, KU_INK);

  if (penyusun) {
    y -= 70;
    const xTtd = KU_MARGIN + W - 180;
    page.drawText('Peneliti,', { x: xTtd, y, size: 10, font, color: KU_INK });
    page.drawLine({ start: { x: xTtd, y: y - 44 }, end: { x: xTtd + 170, y: y - 44 }, thickness: 0.75, color: KU_INK });
    page.drawText(penyusun, { x: xTtd, y: y - 58, size: 10, font: bold, color: KU_INK });
  }

  return { buffer: Buffer.from(await doc.save()), nama: `kuesioner-${slugFile(jd)}.pdf` };
}

// ── 8. #649 Rekap hasil kuesioner (persisten per chatId, kuesioner.json) ───

const kuesionerStore = new JsonStore({ file: KUESIONER_DB });
const kuesionerDb = /** @type {Record<string, any>} */ (kuesionerStore.load());
const simpanKuesioner = () => kuesionerStore.write(kuesionerDb);

/** @typedef {{ judul: string, pertanyaan: string[], skala: number, jawaban: Array<{ nama: string, jawaban: number[], t: number }>, status: 'aktif'|'tutup', dibuat: string, ditutup: string|null }} KuesionerRec */

/** @param {unknown} chatId @param {{ wajibAda?: boolean }} [opts] @returns {KuesionerRec|null} */
function ambilKuesioner(chatId, { wajibAda = true } = {}) {
  const id = cekChatId(chatId);
  const rec = kuesionerDb[id] ?? null;
  if (!rec && wajibAda) throw new Error('Belum ada kuesioner di grup ini. Buat dulu dengan .kuesioner buat.');
  return rec;
}

/** Buat kuesioner aktif untuk satu grup (satu aktif per grup; tutup dulu bila masih ada). @param {unknown} chatId @param {{ judul?: unknown, pertanyaan?: unknown }} [p] @returns {KuesionerRec} */
export function kuesionerBuat(chatId, p = {}) {
  const masukan = p ?? {};
  const jd = cekTeks(masukan.judul, 'Judul kuesioner wajib 1-80 karakter.', 1, 80);
  if (!Array.isArray(masukan.pertanyaan)) throw new Error('Pertanyaan wajib berupa array teks.');
  const daftar = masukan.pertanyaan.map((q) => String(q ?? '').trim()).filter(Boolean);
  if (daftar.length < 1 || daftar.length > KUESIONER_PERTANYAAN_MAKS) {
    throw new Error(`Kuesioner butuh 1-${KUESIONER_PERTANYAAN_MAKS} pertanyaan.`);
  }
  if (daftar.some((q) => q.length > 120)) throw new Error('Tiap pertanyaan maksimal 120 karakter.');
  const ada = ambilKuesioner(chatId, { wajibAda: false });
  if (ada && ada.status === 'aktif') {
    throw new Error(`Masih ada kuesioner aktif "${ada.judul}". Tutup dulu dengan .kuesioner tutup.`);
  }
  /** @type {KuesionerRec} */
  const rec = {
    judul: jd, pertanyaan: daftar, skala: KUESIONER_SKALA, jawaban: [],
    status: 'aktif', dibuat: wibTanggal(), ditutup: null,
  };
  kuesionerDb[cekChatId(chatId)] = rec;
  simpanKuesioner();
  return salin(rec);
}

/** Simpan (atau perbarui) jawaban satu orang; panjang jawaban & rentang skala divalidasi. @param {unknown} chatId @param {unknown} nama @param {unknown} jawaban @returns {{ nama: string, jumlahJawaban: number, diganti: boolean, teks: string }} */
export function kuesionerJawab(chatId, nama, jawaban) {
  const rec = ambilKuesioner(chatId);
  if (!rec) throw new Error('Belum ada kuesioner di grup ini. Buat dulu dengan .kuesioner buat.');
  if (rec.status !== 'aktif') throw new Error(`Kuesioner "${rec.judul}" sudah ditutup — jawaban tidak diterima.`);
  const nm = cekTeks(nama, 'Nama pengisi wajib 1-40 karakter.', 1, 40);
  const jumlah = rec.pertanyaan.length;
  if (!Array.isArray(jawaban) || jawaban.length !== jumlah) {
    const dapat = Array.isArray(jawaban) ? jawaban.length : 'bukan array';
    throw new Error(`Jawaban harus ${jumlah} angka sesuai jumlah pertanyaan (dapat ${dapat}).`);
  }
  const nilai = jawaban.map((j, i) => {
    const n = Math.round(Number(j));
    if (!Number.isFinite(n) || n < 1 || n > rec.skala) {
      throw new Error(`Jawaban nomor ${i + 1} harus angka bulat 1-${rec.skala}, dapat ${String(j ?? '')}.`);
    }
    return n;
  });
  const lama = rec.jawaban.findIndex((j) => namaSama(j.nama, nm));
  if (lama >= 0) rec.jawaban[lama] = { nama: nm, jawaban: nilai, t: Date.now() };
  else rec.jawaban.push({ nama: nm, jawaban: nilai, t: Date.now() });
  simpanKuesioner();
  const teks = [
    '✅ *Jawaban Kuesioner Tersimpan*', '',
    `◉ Nama : ${nm}`,
    `◉ Pertanyaan terjawab : ${angka(jumlah)} dari ${angka(jumlah)}`,
    `◉ Status : ${lama >= 0 ? 'jawaban lama diperbarui' : 'jawaban baru'}`,
  ].join('\n');
  return { nama: nm, jumlahJawaban: rec.jawaban.length, diganti: lama >= 0, teks };
}

/** Rekap jawaban kuesioner: rata-rata + distribusi per pertanyaan dan kesimpulan tertinggi/terendah. @param {unknown} chatId @returns {{ judul: string, status: string, responden: number, skala: number, perPertanyaan: Array<{ no: number, pertanyaan: string, rata: number, distribusi: Record<string, number> }>, tertinggi: any, terendah: any, kesimpulan: string, teks: string }} */
export function kuesionerRekap(chatId) {
  const rec = ambilKuesioner(chatId);
  if (!rec) throw new Error('Belum ada kuesioner di grup ini. Buat dulu dengan .kuesioner buat.');
  if (rec.jawaban.length === 0) throw new Error('Belum ada jawaban untuk kuesioner ini.');
  const perPertanyaan = rec.pertanyaan.map((q, i) => {
    const nilai = rec.jawaban.map((j) => Number(j.jawaban[i]));
    const rata = Math.round((nilai.reduce((t, x) => t + x, 0) / nilai.length) * 100) / 100;
    /** @type {Record<string, number>} */
    const distribusi = {};
    for (let s = 1; s <= rec.skala; s++) distribusi[String(s)] = nilai.filter((x) => x === s).length;
    return { no: i + 1, pertanyaan: String(q), rata, distribusi };
  });
  const tertinggi = perPertanyaan.reduce((a, b) => (b.rata > a.rata ? b : a));
  const terendah = perPertanyaan.reduce((a, b) => (b.rata < a.rata ? b : a));
  const kesimpulan = tertinggi.no === terendah.no
    ? `Semua pertanyaan berada di rata-rata ${angka(tertinggi.rata)} — hasil seragam.`
    : `Tertinggi: "${tertinggi.pertanyaan}" (${angka(tertinggi.rata)}) — pertahankan. Terendah: "${terendah.pertanyaan}" (${angka(terendah.rata)}) — perlu perbaikan.`;
  const teks = [
    `📋 *Rekap Kuesioner: ${rec.judul}*`,
    `◉ Status : ${rec.status} | Responden : ${angka(rec.jawaban.length)} orang`,
    `◉ Skala : 1-${rec.skala}`, '',
    '*Per pertanyaan:*',
    ...perPertanyaan.map((p) => {
      const dist = Object.entries(p.distribusi).map(([s, c]) => `${s}×${c}`).join(' ');
      return `◉ ${p.no}. ${p.pertanyaan}\n   Rata-rata ${angka(p.rata)} | distribusi ${dist}`;
    }), '',
    `◉ ${kesimpulan}`,
  ].join('\n');
  return { judul: rec.judul, status: rec.status, responden: rec.jawaban.length, skala: rec.skala, perPertanyaan, tertinggi, terendah, kesimpulan, teks };
}

/** Tutup kuesioner aktif — setelah ini jawaban baru ditolak, data tetap bisa direkap. @param {unknown} chatId @returns {{ judul: string, responden: number, ditutup: string, teks: string }} */
export function kuesionerTutup(chatId) {
  const rec = ambilKuesioner(chatId);
  if (!rec) throw new Error('Belum ada kuesioner di grup ini. Buat dulu dengan .kuesioner buat.');
  if (rec.status === 'tutup') throw new Error('Kuesioner sudah ditutup sebelumnya.');
  rec.status = 'tutup';
  rec.ditutup = wibTanggal();
  simpanKuesioner();
  const teks = [
    '🔒 *Kuesioner Ditutup*', '',
    `◉ Judul : ${rec.judul}`,
    `◉ Responden : ${angka(rec.jawaban.length)} orang`,
    `◉ Ditutup : ${rec.ditutup}`,
  ].join('\n');
  return { judul: rec.judul, responden: rec.jawaban.length, ditutup: rec.ditutup, teks };
}

/** Hapus permanen data kuesioner grup (aktif maupun yang sudah ditutup). @param {unknown} chatId @returns {{ dihapus: boolean, judul: string, teks: string }} */
export function kuesionerHapus(chatId) {
  const rec = ambilKuesioner(chatId);
  if (!rec) throw new Error('Belum ada kuesioner di grup ini. Buat dulu dengan .kuesioner buat.');
  delete kuesionerDb[cekChatId(chatId)];
  simpanKuesioner();
  const teks = [
    '🗑️ *Kuesioner Dihapus*', '',
    `◉ "${rec.judul}" beserta ${angka(rec.jawaban.length)} jawaban dihapus dari grup ini.`,
  ].join('\n');
  return { dihapus: true, judul: rec.judul, teks };
}

// ── 9. #650 Panduan metodologi penelitian (murni) ──────────────────────────

/** @type {Record<string, any>} */
const METODOLOGI_BANK = {
  kuantitatif: {
    label: 'Kuantitatif',
    desain: 'Pilih desain sesuai tujuan: survei cross-sectional (satu waktu), pre-experiment, quasi-experiment, atau eksperimen murni. Tuliskan definisi operasional variabel bebas, terikat, dan kontrol.',
    populasiSampel: 'Tetapkan populasi target, lalu hitung sampel minimal dengan rumus Slovin n = N/(1+N·e²) pada margin of error 5%. Tarik sampel secara random (simple random atau stratified) bila populasi heterogen.',
    instrumen: 'Kuesioner skala Likert 1-5 atau angket tertutup. Uji validitas isi (expert judgement) dan validitas butir (korelasi product moment, r hitung > r tabel), lalu reliabilitas Cronbach Alpha ≥ 0,7.',
    analisis: 'Statistik deskriptif (mean, median, modus, SD) untuk gambaran data; uji prasyarat (normalitas, homogenitas); lalu uji hipotesis sesuai tujuan: t-test, korelasi Pearson, regresi linear, atau ANOVA pada taraf signifikansi 5%.',
    checklist: [
      'Rumusan masalah & hipotesis terukur (H0 dan H1 jelas)',
      'Populasi, sampel, dan teknik sampling tertulis lengkap',
      'Instrumen sudah diuji validitas & reliabilitas',
      'Teknik analisis sesuai skala data + uji prasyarat disebut',
      'Etika penelitian: izin lokasi & persetujuan responden',
    ],
  },
  kualitatif: {
    label: 'Kualitatif',
    desain: 'Pilih desain: studi kasus, fenomenologi, etnografi, atau grounded theory. Keabsahan data memakai triangulasi sumber, teknik, dan waktu — bukan uji statistik.',
    populasiSampel: 'Istilah populasi-sampel diganti subjek/informan: dipilih purposive atau snowball sampai data jenuh (tidak muncul informasi baru). Jelaskan kriteria pemilihannya.',
    instrumen: 'Instrumen utama adalah peneliti sendiri (human instrument), dibantu pedoman wawancara semi-terstruktur, lembar observasi, dan dokumentasi. Lakukan pilot wawancara lalu revisi pedoman.',
    analisis: 'Model interaktif Miles & Huberman: data reduction, data display, conclusion drawing/verification; kodifikasi terbuka menuju tema. Sertakan member check dan audit trail.',
    checklist: [
      'Pertanyaan riset terbuka, bukan hipotesis statistik',
      'Subjek/informan + teknik purposive + kriteria kejenuhan data dijelaskan',
      'Pedoman wawancara/observasi dilampirkan',
      'Teknik keabsahan data (triangulasi, member check) dijelaskan',
      'Rencana analisis & pengelolaan data (rekaman, transkrip) siap',
    ],
  },
  mix: {
    label: 'Metode Campuran (Mix Methods)',
    desain: 'Gunakan desain campuran concurrent (kuantitatif & kualitatif paralel) atau sequential (kualitatif dulu lalu kuantitatif, atau sebaliknya); jelaskan alasan penggabungannya.',
    populasiSampel: 'Bagian kuantitatif: populasi + sampel Slovin; bagian kualitatif: informan purposive. Tuliskan keduanya terpisah pada subbab populasi dan sampel.',
    instrumen: 'Kombinasi kuesioner Likert (kuantitatif) dan pedoman wawancara/FGD (kualitatif). Validitas & reliabilitas instrumen kuantitatif tetap wajib; pedoman kualitatif diuji keterbacaan.',
    analisis: 'Analisis kuantitatif (deskriptif + inferensial) dan kualitatif (Miles & Huberman) dijalankan terpisah, lalu digabung pada pembahasan lewat triangulasi metode untuk menjawab rumusan masalah.',
    checklist: [
      'Justifikasi kenapa butuh metode campuran',
      'Diagram/alur desain (sequential atau paralel) jelas',
      'Dua instrumen terlampir dengan uji kelayakan masing-masing',
      'Teknik analisis dua jalur + titik penggabungan data',
      'Validasi silang antar metode (triangulasi metode) direncanakan',
    ],
  },
};

/**
 * Ringkasan BAB III metodologi penelitian per jenis: desain, populasi-sampel
 * (terkait rumus Slovin), instrumen, teknik analisis, dan checklist.
 * @param {unknown} [jenis] 'kualitatif' | 'kuantitatif' | 'mix' (default kuantitatif).
 * @returns {{ jenis: string, label: string, teks: string }}
 */
export function metodologiPanduan(jenis = 'kuantitatif') {
  const kunci = METODOLOGI_BANK[norm(jenis)];
  if (!kunci) {
    throw new Error(`Jenis penelitian "${String(jenis ?? '')}" tidak dikenal. Pilihan: kualitatif, kuantitatif, mix.`);
  }
  const teks = [
    `📚 *Panduan Metodologi (BAB III) — ${kunci.label}*`, '',
    `◉ *Desain* : ${kunci.desain}`,
    `◉ *Populasi & Sampel* : ${kunci.populasiSampel}`,
    `◉ *Instrumen* : ${kunci.instrumen}`,
    `◉ *Teknik Analisis* : ${kunci.analisis}`, '',
    '*Checklist sebelum proposal diajukan:*',
    ...kunci.checklist.map((c) => `☐ ${c}`), '',
    '_Ringkasan edukasi umum — sesuaikan dengan pedoman resmi institusimu._',
  ].join('\n');
  return { jenis: norm(jenis), label: kunci.label, teks };
}

// ── 10. #651 Kamus istilah statistik (murni) ───────────────────────────────

/** @type {Record<string, any>} */
const ISTILAH_BANK = {
  populasi: { label: 'Populasi', definisi: 'Seluruh objek/subjek yang menjadi sasaran penelitian dan memiliki ciri yang ditentukan.', contoh: 'Seluruh 1.200 siswa SMA Negeri di satu kota tahun 2026.' },
  sampel: { label: 'Sampel', definisi: 'Bagian populasi yang benar-benar diteliti; jumlahnya dihitung dengan rumus Slovin atau tabel Krejcie-Morgan.', contoh: '300 siswa yang dipilih acak dari 1.200 siswa.' },
  mean: { label: 'Mean (Rata-rata)', definisi: 'Rata-rata hitung: jumlah seluruh nilai dibagi banyak data; peka terhadap nilai ekstrem.', contoh: 'Mean dari 2, 4, 6 adalah (2+4+6)/3 = 4.' },
  median: { label: 'Median', definisi: 'Nilai tengah data setelah diurutkan; tahan terhadap outlier.', contoh: 'Median dari 3, 5, 20 adalah 5.' },
  modus: { label: 'Modus', definisi: 'Nilai yang paling sering muncul; bisa lebih dari satu atau tidak ada sama sekali.', contoh: 'Modus dari 7, 7, 8, 9 adalah 7.' },
  sd: { label: 'Simpangan Baku (SD)', definisi: 'Ukuran sebaran data terhadap mean; makin kecil berarti data makin homogen.', contoh: 'Data 2, 4, 6 punya simpangan baku sampel 2.' },
  varians: { label: 'Varians', definisi: 'Rata-rata kuadrat selisih data ke mean (SD kuadrat); dasar uji ANOVA.', contoh: 'Varians sampel dari 2, 4, 6 adalah 4.' },
  korelasi: { label: 'Korelasi', definisi: 'Ukuran kekuatan & arah hubungan dua variabel (Pearson r: -1 sampai 1); tidak membuktikan sebab-akibat.', contoh: 'r = 0,85 untuk jam belajar vs nilai uji: korelasi positif sangat kuat.' },
  regresi: { label: 'Regresi', definisi: 'Teknik memodelkan/memprediksi hubungan variabel bebas ke variabel terikat; hasilnya persamaan garis.', contoh: 'Y = 60 + 5X: tiap tambahan 1 jam belajar, nilai naik 5 poin.' },
  hipotesis: { label: 'Hipotesis', definisi: 'Jawaban sementara atas rumusan masalah yang masih harus diuji secara statistik.', contoh: 'Ada pengaruh media sosial terhadap prestasi belajar.' },
  h0: { label: 'H0 (Hipotesis Nol)', definisi: 'Hipotesis nol: menyatakan tidak ada efek/hubungan/perbedaan; inilah yang diuji dan dicoba ditolak.', contoh: 'H0: tidak ada perbedaan nilai kelas A dan kelas B.' },
  h1: { label: 'H1 (Hipotesis Alternatif)', definisi: 'Hipotesis alternatif: menyatakan ada efek/hubungan/perbedaan; diterima bila H0 ditolak.', contoh: 'H1: ada perbedaan nilai kelas A dan kelas B.' },
  signifikansi: { label: 'Signifikansi (alpha)', definisi: 'Taraf kemungkinan menolak H0 padahal H0 benar; umumnya 5% atau 1%.', contoh: 'Alpha 0,05 berarti risiko salah menolak H0 sebesar 5%.' },
  pvalue: { label: 'P-Value', definisi: 'Peluang memperoleh data semilih itu bila H0 benar; p < alpha berarti H0 ditolak (hasil signifikan).', contoh: 'p = 0,02 < 0,05 → hasil signifikan.' },
  outlier: { label: 'Outlier', definisi: 'Nilai ekstrem yang jauh dari kumpulan data lain; bisa data sah atau kesalahan input.', contoh: 'Umur responden 190 tahun jelas outlier akibat salah input.' },
  kuartil: { label: 'Kuartil', definisi: 'Tiga nilai yang membagi data terurut menjadi 4 bagian sama (Q1, Q2, Q3); dasar boxplot.', contoh: 'IQR = Q3 - Q1 dipakai deteksi outlier 1,5×IQR.' },
  persentil: { label: 'Persentil', definisi: 'Nilai yang membagi data terurut menjadi 100 bagian; persentil ke-60 berarti 60% data di bawahnya.', contoh: 'Nilai ujian di persentil 90: lebih tinggi dari 90% peserta.' },
  sampling: { label: 'Sampling', definisi: 'Teknik menarik sampel: probabilitas (random, stratified, cluster) atau non-probabilitas (purposive, quota).', contoh: 'Stratified random sampling per tingkat kelas.' },
  validitas: { label: 'Validitas', definisi: 'Tingkat ketepatan instrumen mengukur apa yang seharusnya diukur.', contoh: 'Butir soal valid bila r hitung > r tabel.' },
  reliabilitas: { label: 'Reliabilitas', definisi: 'Tingkat konsistensi hasil pengukuran bila diulang; umum diukur dengan Cronbach Alpha.', contoh: 'Alpha 0,85 → instrumen konsisten/reliabel.' },
};

/** @type {Record<string, string>} */
const ISTILAH_ALIAS = {
  ratarata: 'mean', simpanganbaku: 'sd', ragam: 'varians', ho: 'h0', ha: 'h1',
  pv: 'pvalue', pearson: 'korelasi', korelasipearson: 'korelasi', regresilinear: 'regresi',
  signifikan: 'signifikansi', tekniksampling: 'sampling', hipotesisnol: 'h0',
  hipotesisalternatif: 'h1', ratabaku: 'sd',
};

/**
 * Kamus istilah statistik (20 istilah, definisi + contoh). Tanpa argumen
 * mengembalikan daftar; istilah tak dikenal melempar error berisi pilihan.
 * @param {unknown} [istilah] nama istilah, contoh 'p-value' atau 'simpangan baku'.
 * @returns {{ total: number, daftar?: string[], istilah?: string, label?: string, definisi?: string, contoh?: string, teks: string }}
 */
export function istilahStatistik(istilah) {
  const semua = Object.keys(ISTILAH_BANK);
  const daftarLabel = semua.map((k) => ISTILAH_BANK[k].label);
  if (istilah == null || String(istilah).trim() === '') {
    const teks = [
      `📖 *Kamus Istilah Statistik* — ${semua.length} istilah tersedia.`, '',
      'Kirim dengan nama istilah, contoh: .istilahstat p-value', '',
      `◉ ${daftarLabel.join(' | ')}`,
    ].join('\n');
    return { total: semua.length, daftar: semua, teks };
  }
  const kunci = ISTILAH_ALIAS[norm(istilah)] ?? norm(istilah);
  const data = ISTILAH_BANK[kunci];
  if (!data) {
    throw new Error(`"${String(istilah)}" tidak ada di kamus istilah statistik. Pilihan: ${semua.join(', ')}.`);
  }
  const teks = [
    `📖 *${data.label}*`, '',
    `◉ Definisi : ${data.definisi}`,
    `◉ Contoh : ${data.contoh}`,
  ].join('\n');
  return { total: semua.length, istilah: kunci, label: data.label, definisi: data.definisi, contoh: data.contoh, teks };
}

// ── 11. #652 Konverter satuan ilmiah (murni) ───────────────────────────────

/** @type {Record<string, any>} */
const SATUAN_BANK = {
  panjang: { basis: 'm', satuan: { mm: 0.001, cm: 0.01, m: 1, km: 1000, inchi: 0.0254, kaki: 0.3048, mil: 1609.344 } },
  massa: { basis: 'kg', satuan: { mg: 0.000001, g: 0.001, kg: 1, ton: 1000, pon: 0.45359237, ons: 0.1 } },
  volume: { basis: 'l', satuan: { ml: 0.001, l: 1, galon: 19, m3: 1000 } },
  suhu: { basis: 'c', satuan: { c: 1, f: 1, k: 1 } },
  energi: { basis: 'j', satuan: { j: 1, kj: 1000, kal: 4.184, kkal: 4184 } },
  kecepatan: { basis: 'kmh', satuan: { kmh: 1, ms: 3.6, mph: 1.609344 } },
};

/** @type {Record<string, string>} */
const SATUAN_ALIAS = {
  meter: 'm', sentimeter: 'cm', milimeter: 'mm', kilometer: 'km',
  inch: 'inchi', inches: 'inchi', feet: 'kaki', foot: 'kaki', ft: 'kaki',
  mile: 'mil', miles: 'mil', gram: 'g', kilogram: 'kg', pounds: 'pon', lb: 'pon', lbs: 'pon',
  liter: 'l', litre: 'l', gallon: 'galon',
  celsius: 'c', celcius: 'c', fahrenheit: 'f', kelvin: 'k',
  joule: 'j', kilojoule: 'kj', cal: 'kal', kcal: 'kkal', kalori: 'kal', kilokalori: 'kkal',
  kmjam: 'kmh', kmj: 'kmh', kph: 'kmh', mdetik: 'ms', kmperjam: 'kmh',
  meterkubik: 'm3', hektoliter: 'm3',
};

/** @type {Record<string, string>} */
const SATUAN_LABEL = {
  mm: 'mm', cm: 'cm', m: 'm', km: 'km', inchi: 'inchi', kaki: 'kaki', mil: 'mil',
  mg: 'mg', g: 'g', kg: 'kg', ton: 'ton', pon: 'pon', ons: 'ons',
  ml: 'ml', l: 'L', galon: 'galon', m3: 'm³',
  c: '°C', f: '°F', k: 'K',
  j: 'J', kj: 'kJ', kal: 'kal', kkal: 'kkal',
  kmh: 'km/jam', ms: 'm/s', mph: 'mph',
};

const DAFTAR_SATUAN = 'panjang (mm, cm, m, km, inchi, kaki, mil), massa (mg, g, kg, ton, pon, ons), volume (ml, L, galon, m³), suhu (°C, °F, K), energi (J, kJ, kal, kkal), kecepatan (km/jam, m/s, mph)';

/** @param {unknown} nilai @param {string} pos @returns {{ kategori: string, kunci: string, label: string }} */
function cariSatuan(nilai, pos) {
  const k = norm(nilai);
  const key = SATUAN_ALIAS[k] ?? k;
  for (const [kategori, data] of Object.entries(SATUAN_BANK)) {
    if (data.satuan[key] !== undefined) return { kategori, kunci: key, label: SATUAN_LABEL[key] ?? key };
  }
  throw new Error(`Satuan "${pos}: ${String(nilai ?? '')}" tidak dikenal. Kategori yang tersedia: ${DAFTAR_SATUAN}.`);
}

/** @param {number} n @param {string} dari @param {string} ke @returns {number} */
function suhuKonvert(n, dari, ke) {
  const c = dari === 'c' ? n : dari === 'f' ? ((n - 32) * 5) / 9 : n - 273.15;
  return ke === 'c' ? c : ke === 'f' ? (c * 9) / 5 + 32 : c + 273.15;
}

/**
 * Konversi satuan ilmiah antar-satuan dalam kategori yang sama; suhu memakai
 * rumus khusus (C/F/K), kategori lain faktor linear ke satuan basis.
 * @param {unknown} nilai angka yang dikonversi.
 * @param {unknown} dari satuan asal, contoh 'km', '°C', 'km/jam'.
 * @param {unknown} ke satuan tujuan.
 * @returns {{ nilai: number, dari: string, ke: string, kategori: string, hasil: number, teks: string }}
 */
export function satuanKonvert(nilai, dari, ke) {
  if (nilai == null || String(nilai).trim() === '' || !Number.isFinite(Number(nilai))) {
    throw new Error('Nilai yang dikonversi harus angka valid.');
  }
  const n = Number(nilai);
  const a = cariSatuan(dari, 'asal');
  const b = cariSatuan(ke, 'tujuan');
  if (a.kategori !== b.kategori) {
    throw new Error(`"${a.label}" (${a.kategori}) tidak bisa dikonversi ke "${b.label}" (${b.kategori}) — pilih dua satuan dalam kategori yang sama. Kategori: ${DAFTAR_SATUAN}.`);
  }
  const bank = SATUAN_BANK[a.kategori];
  const hasil = a.kategori === 'suhu'
    ? bulat(suhuKonvert(n, a.kunci, b.kunci), 6)
    : bulat((n * bank.satuan[a.kunci]) / bank.satuan[b.kunci], 6);
  const teks = [
    '🔁 *Konversi Satuan*', '',
    `◉ ${angka(n)} ${a.label} = *${angka(hasil, 6)} ${b.label}*`,
    `◉ Kategori : ${a.kategori}`,
    ...(a.kategori === 'suhu' ? ['', '_Suhu memakai rumus khusus (C/F/K), bukan faktor perkalian._'] : []),
  ].join('\n');
  return { nilai: n, dari: a.label, ke: b.label, kategori: a.kategori, hasil, teks };
}

// ── 12. #653 Stok pakaian & ukuran keluarga (persisten per userId) ─────────

const stokStore = new JsonStore({ file: STOKPAKAIAN_DB });
const stokDb = /** @type {Record<string, any>} */ (stokStore.load());
const simpanStok = () => stokStore.write(stokDb);

/** @typedef {{ id: number, pemilik: string, jenis: string, ukuran: string, jumlah: number, catatan: string, t: number }} StokPakaianRec */

/** @param {unknown} userId @returns {StokPakaianRec[]} */
function daftarStok(userId) {
  const id = cekUserId(userId);
  if (!Array.isArray(stokDb[id])) stokDb[id] = [];
  return stokDb[id];
}

/** Catat tambahan stok pakaian; pemilik+jenis+ukuran yang sama otomatis digabung. @param {unknown} userId @param {{ pemilik?: unknown, jenis?: unknown, ukuran?: unknown, jumlah?: unknown, catatan?: unknown }} [p] @returns {{ id: number, pemilik: string, jenis: string, ukuran: string, jumlah: number, catatan: string, digabung: boolean, total: number, teks: string }} */
export function stokPakaianTambah(userId, p = {}) {
  const masukan = p ?? {};
  const items = daftarStok(userId);
  const pm = cekTeks(masukan.pemilik, 'Nama pemilik wajib 1-30 karakter.', 1, 30);
  const jn = String(masukan.jenis ?? '').toLowerCase().trim();
  if (!STOKPAKAIAN_JENIS.includes(jn)) {
    throw new Error(`Jenis pakaian "${String(masukan.jenis ?? '')}" tidak dikenal. Pilihan: ${STOKPAKAIAN_JENIS.join(', ')}.`);
  }
  const uk = String(masukan.ukuran ?? '').toUpperCase().trim();
  if (!STOKPAKAIAN_UKURAN.includes(uk)) {
    throw new Error(`Ukuran "${String(masukan.ukuran ?? '')}" tidak dikenal. Pilihan: ${STOKPAKAIAN_UKURAN.join(', ')}.`);
  }
  const jm = cekRentang(masukan.jumlah, 'Jumlah', 1, 1000, { bulat: true });
  const ct = String(masukan.catatan ?? '').trim().slice(0, 100);
  if (items.length >= STOKPAKAIAN_MAKS) {
    throw new Error(`Stok penuh (maks ${STOKPAKAIAN_MAKS} entri per pengguna). Hapus item lama dulu.`);
  }
  let digabung = false;
  let entri = items.find((it) => namaSama(it.pemilik, pm) && it.jenis === jn && it.ukuran === uk);
  if (entri) {
    entri.jumlah += jm;
    if (ct) entri.catatan = ct;
    entri.t = Date.now();
    digabung = true;
  } else {
    entri = { id: items.reduce((m, e) => Math.max(m, Number(e.id)), 0) + 1, pemilik: pm, jenis: jn, ukuran: uk, jumlah: jm, catatan: ct, t: Date.now() };
    items.push(entri);
  }
  simpanStok();
  const total = items.reduce((t, e) => t + Number(e.jumlah), 0);
  const teks = [
    '👕 *Stok Pakaian Dicatat*', '',
    `◉ Item : ${entri.pemilik} — ${entri.jenis} ukuran ${entri.ukuran}`,
    `◉ Jumlah : ${angka(entri.jumlah)} buah (${digabung ? 'digabung ke entri lama' : 'entri baru'})`,
    `◉ Total stok keluarga : ${angka(total)} buah`,
    ...(entri.catatan ? [`◉ Catatan : ${entri.catatan}`] : []),
  ].join('\n');
  return { id: Number(entri.id), pemilik: entri.pemilik, jenis: entri.jenis, ukuran: entri.ukuran, jumlah: entri.jumlah, catatan: entri.catatan, digabung, total, teks };
}

/** Daftar stok pakaian keluarga, bisa disaring per pemilik (array kosong bila belum ada). @param {unknown} userId @param {unknown} [pemilik] @returns {StokPakaianRec[]} */
export function stokPakaianList(userId, pemilik) {
  const items = daftarStok(userId);
  const filter = pemilik == null || String(pemilik).trim() === ''
    ? null
    : String(pemilik).trim().toLowerCase();
  const hasil = filter ? items.filter((it) => namaSama(it.pemilik, filter)) : items;
  return salin(hasil);
}

/** Kurangi stok satu item per ID; item habis otomatis dihapus dari daftar. @param {unknown} userId @param {unknown} id @param {unknown} jumlah @returns {{ id: number, sisa: number, dihapus: boolean, pemilik: string, jenis: string, ukuran: string, teks: string }} */
export function stokPakaianKurang(userId, id, jumlah) {
  const items = daftarStok(userId);
  const itemId = cekRentang(id, 'ID item', 1, 1e9, { bulat: true });
  const idx = items.findIndex((it) => Number(it.id) === itemId);
  if (idx < 0) throw new Error(`Item stok ID ${angka(itemId)} tidak ditemukan. Lihat daftar dulu dengan .stokpakaian list.`);
  const kur = cekRentang(jumlah, 'Jumlah dikurangi', 1, 1000, { bulat: true });
  const it = items[idx];
  if (kur > it.jumlah) {
    throw new Error(`Stok tidak cukup: ${it.pemilik} (${it.jenis} ${it.ukuran}) tersisa ${angka(it.jumlah)} buah.`);
  }
  it.jumlah -= kur;
  let dihapus = false;
  if (it.jumlah === 0) {
    items.splice(idx, 1);
    dihapus = true;
  } else {
    it.t = Date.now();
  }
  simpanStok();
  const teks = [
    '📉 *Stok Pakaian Dikurangi*', '',
    `◉ ${it.pemilik} — ${it.jenis} ${it.ukuran} : -${angka(kur)} buah`,
    `◉ Sisa : ${dihapus ? 'habis (entri dihapus)' : `${angka(it.jumlah)} buah`}`,
  ].join('\n');
  return { id: itemId, sisa: it.jumlah, dihapus, pemilik: it.pemilik, jenis: it.jenis, ukuran: it.ukuran, teks };
}

/** Hapus satu item stok per ID. @param {unknown} userId @param {unknown} id @returns {{ dihapus: boolean, pemilik: string, jenis: string, ukuran: string, jumlah: number, teks: string }} */
export function stokPakaianHapus(userId, id) {
  const items = daftarStok(userId);
  const itemId = cekRentang(id, 'ID item', 1, 1e9, { bulat: true });
  const idx = items.findIndex((it) => Number(it.id) === itemId);
  if (idx < 0) throw new Error(`Item stok ID ${angka(itemId)} tidak ditemukan. Lihat daftar dulu dengan .stokpakaian list.`);
  const [it] = items.splice(idx, 1);
  simpanStok();
  const teks = [
    '🗑️ *Item Stok Dihapus*', '',
    `◉ ${it.pemilik} — ${it.jenis} ${it.ukuran} (${angka(it.jumlah)} buah) dihapus.`,
  ].join('\n');
  return { dihapus: true, pemilik: it.pemilik, jenis: it.jenis, ukuran: it.ukuran, jumlah: it.jumlah, teks };
}

/** Rekap stok per pemilik: total buah + rincian jenis/ukuran. @param {unknown} userId @returns {{ totalSemua: number, item: number, perPemilik: Array<{ pemilik: string, total: number, rincian: string[] }>, teks: string }} */
export function stokPakaianRekap(userId) {
  const items = daftarStok(userId);
  if (items.length === 0) throw new Error('Belum ada stok pakaian. Tambah dulu dengan .stokpakaian tambah.');
  /** @type {Map<string, { pemilik: string, total: number, rincian: string[] }>} */
  const kelompok = new Map();
  for (const it of items) {
    const k = String(it.pemilik).toLowerCase();
    let g = kelompok.get(k);
    if (!g) {
      g = { pemilik: String(it.pemilik), total: 0, rincian: [] };
      kelompok.set(k, g);
    }
    g.total += Number(it.jumlah);
    g.rincian.push(`${it.jenis} ${it.ukuran} ×${angka(it.jumlah)}`);
  }
  const perPemilik = [...kelompok.values()];
  const totalSemua = items.reduce((t, e) => t + Number(e.jumlah), 0);
  const teks = [
    '🧺 *Rekap Stok Pakaian Keluarga*', '',
    ...perPemilik.map((g) => `◉ ${g.pemilik} : ${angka(g.total)} buah — ${g.rincian.join(', ')}`),
    `◉ Total keseluruhan : ${angka(totalSemua)} buah, ${angka(items.length)} item`,
  ].join('\n');
  return { totalSemua, item: items.length, perPemilik, teks };
}

// ── 13. #654 Jadwal & checklist laundry (murni) ────────────────────────────

/** @type {Record<number, string[]>} */
const LAUNDRY_HARI = {
  1: ['rabu'],
  2: ['selasa', 'jumat'],
  3: ['senin', 'kamis', 'sabtu'],
  4: ['senin', 'rabu', 'jumat', 'minggu'],
  5: ['senin', 'selasa', 'rabu', 'jumat', 'sabtu'],
  6: ['senin', 'selasa', 'rabu', 'kamis', 'jumat', 'sabtu'],
  7: ['senin', 'selasa', 'rabu', 'kamis', 'jumat', 'sabtu', 'minggu'],
};

const LAUNDRY_JENIS = ['putih', 'warna', 'handuk', 'sprei'];

const LAUNDRY_CHECKLIST = [
  'Sortir pakaian putih & berwarna',
  'Pretreat noda membandel dengan sabun batang',
  'Muat mesin ¾ kapasitas, takar deterjen',
  'Jemur dibalik, kibaskan sebelum dijemur',
  'Lipat & simpan maksimal 24 jam setelah kering',
];

const LAUNDRY_TIPS = [
  'Takar deterjen sesuai kapasitas mesin — lebih banyak tidak membuat lebih bersih, justru nyangkut di kain.',
  'Cucian harian cukup air dingin; air panas khusus sprei saat ada anggota keluarga yang sakit.',
  'Noda basah dibersihkan segera dengan sabun batang supaya tidak perlu cuci ulang penuh.',
  'Pakaian berwarna dijemur di tempat teduh agar tidak cepat pudar dan umurnya panjang.',
  'Bilasan terakhir bisa dipakai ulang sebagai bilasan pertama cucian berikutnya.',
];

/** @param {number} f @returns {string[]} */
function jenisLaundry(f) {
  if (f === 1) return [LAUNDRY_JENIS.join(' + ')];
  if (f === 2) return ['putih + warna', 'handuk + sprei'];
  if (f === 3) return ['putih', 'warna + handuk', 'sprei'];
  return Array.from({ length: f }, (_, i) => LAUNDRY_JENIS[i % 4]);
}

/**
 * Jadwal cuci seminggu (hari + jenis cucian) sesuai frekuensi, checklist
 * tiap sesi, dan tips hemat deterjen.
 * @param {{ jumlahOrang?: unknown, frekuensi?: unknown }} [p] jumlahOrang 1-20; frekuensi sesi/minggu 1-7 (default 2).
 * @returns {{ jumlahOrang: number, frekuensi: number, estimasiKg: number, sesi: Array<{ hari: string, jenis: string, checklist: string[] }>, teks: string }}
 */
export function laundryChecklist(p = {}) {
  const masukan = p ?? {};
  const orang = cekRentang(masukan.jumlahOrang, 'Jumlah orang', 1, 20, { bulat: true });
  const f = cekRentang(masukan.frekuensi ?? 2, 'Frekuensi cuci per minggu', 1, 7, { bulat: true });
  const hari = LAUNDRY_HARI[f];
  const jenis = jenisLaundry(f);
  const sesi = hari.map((h, i) => ({ hari: h, jenis: jenis[i], checklist: LAUNDRY_CHECKLIST }));
  const estimasiKg = Math.round(orang * 2.5);
  const teks = [
    '🧺 *Jadwal & Checklist Laundry Seminggu*', '',
    `◉ Jumlah orang : ${angka(orang)} | Frekuensi : ${angka(f)} sesi/minggu`,
    `◉ Estimasi beban cucian : ±${angka(estimasiKg)} kg/minggu`, '',
    '*Jadwal:*',
    ...sesi.map((s) => `◉ ${s.hari.charAt(0).toUpperCase() + s.hari.slice(1)} — cucian ${s.jenis}`),
    '',
    '*Checklist tiap sesi:*',
    ...LAUNDRY_CHECKLIST.map((c) => `☐ ${c}`),
    '',
    '*Tips hemat deterjen:*',
    ...LAUNDRY_TIPS.map((t) => `◉ ${t}`),
  ].join('\n');
  return { jumlahOrang: orang, frekuensi: f, estimasiKg, sesi, teks };
}

// ── 14. #655 Resep masakan hemat sesuai budget (murni) ─────────────────────

/** @type {any[]} */
const RESEP_BANK = [
  { nama: 'Orek tempe kecap', biaya: 12000, porsiDasar: 4, bahan: ['1 papan tempe (Rp 10.000)', 'kecap manis, cabai, bawang (Rp 2.000)'], langkah: ['Goreng tempe iris setengah kering, tiriskan', 'Tumis bawang & cabai, masukkan kecap + sedikit air', 'Masukkan tempe, aduk sampai mengental'] },
  { nama: 'Bubur kacang hijau', biaya: 14000, porsiDasar: 4, bahan: ['250 g kacang hijau (Rp 8.000)', 'gula merah & santan (Rp 5.000)', 'jahe, daun pandan (Rp 1.000)'], langkah: ['Rebus kacang hijau sampai lembut ±40 menit', 'Masukkan gula merah, jahe, dan pandan', 'Kuah santan dimasak terpisah, siram saat saji'] },
  { nama: 'Tumis kangkung telur', biaya: 15000, porsiDasar: 4, bahan: ['1 ikat kangkung (Rp 5.000)', '3 butir telur (Rp 6.000)', 'bawang putih, cabai, kecap (Rp 4.000)'], langkah: ['Panaskan minyak, tumis bawang & cabai hingga wangi', 'Masukkan kangkung, tumis api besar 2 menit', 'Orak-arik telur, gabungkan, bumbui kecap'] },
  { nama: 'Tumis tahu tempe kecap', biaya: 14500, porsiDasar: 4, bahan: ['3 tahu + ½ papan tempe (Rp 10.000)', 'kecap, cabai, bawang (Rp 4.500)'], langkah: ['Potong & goreng setengah tahu-tempe', 'Tumis bawang + cabai, masukkan kecap & sedikit air', 'Masukkan tahu-tempe, aduk sampai mengental'] },
  { nama: 'Sambal goreng kentang', biaya: 16000, porsiDasar: 4, bahan: ['5 kentang (Rp 10.000)', 'bawang merah-putih, cabai (Rp 4.000)', 'pala & minyak (Rp 2.000)'], langkah: ['Goreng kentang dadu setengah matang', 'Tumis bumbu halus sampai matang', 'Masukkan kentang, aduk dengan sedikit air'] },
  { nama: 'Sup jagung telur', biaya: 17000, porsiDasar: 4, bahan: ['2 jagung manis (Rp 8.000)', '2 butir telur (Rp 4.000)', 'maizena, kaldu jamur, daun bawang (Rp 5.000)'], langkah: ['Serut jagung, rebus dengan air & kaldu 15 menit', 'Larutkan maizena untuk mengentalkan', 'Tuang telur kocok sambil diaduk, tabur daun bawang'] },
  { nama: 'Nasi goreng sayur', biaya: 18000, porsiDasar: 4, bahan: ['2 piring nasi dingin (Rp 4.000)', '2 telur + wortel + daun bawang (Rp 9.000)', 'bumbu halus & kecap (Rp 5.000)'], langkah: ['Tumis bumbu halus hingga wangi', 'Masukkan telur, aduk hingga berbiji', 'Masukkan nasi & sayur, bumbui kecap, aduk 5 menit'] },
  { nama: 'Sayur asem + tahu goreng', biaya: 19000, porsiDasar: 4, bahan: ['kacang panjang, jagung, labu siam, melinjo (Rp 12.000)', 'bumbu sayur asem + asam jawa (Rp 4.000)', '4 tahu (Rp 3.000)'], langkah: ['Rebus sayur keras dengan bumbu geprek 15 menit', 'Masukkan asam jawa & kacang panjang', 'Goreng tahu sebagai teman makan'] },
  { nama: 'Sayur sop telur', biaya: 20000, porsiDasar: 4, bahan: ['wortel, kentang, kol, buncis (Rp 12.000)', '3 telur rebus (Rp 6.000)', 'bumbu & kaldu jamur (Rp 2.000)'], langkah: ['Rebus air + bumbu aromatik', 'Masukkan wortel & kentang 10 menit', 'Tambah kol, buncis, telur, bumbui, matikan api'] },
  { nama: 'Telur balado', biaya: 21000, porsiDasar: 4, bahan: ['5 butir telur (Rp 10.000)', 'cabai, tomat, bawang (Rp 8.000)', 'minyak & gula (Rp 3.000)'], langkah: ['Rebus & goreng telur, belah dua', 'Blender cabai-tomat-bawang, tumis sampai pecah minyak', 'Masukkan telur, bumbui gula-garam'] },
  { nama: 'Tempe & tahu bacem', biaya: 24000, porsiDasar: 4, bahan: ['1 papan tempe + 4 tahu (Rp 12.000)', 'gula merah, kecap, bumbu (Rp 8.000)', 'minyak goreng (Rp 4.000)'], langkah: ['Rebus tempe/tahu dengan bumbu & gula merah 20 menit', 'Diamkan agar bumbu meresap', 'Goreng setengah kering'] },
  { nama: 'Mie goreng sayur', biaya: 17500, porsiDasar: 4, bahan: ['2 bungkus mie telur (Rp 7.000)', 'kol, wortel, sawi (Rp 8.000)', 'bumbu & kecap (Rp 2.500)'], langkah: ['Rebus mie setengah matang, tiriskan', 'Tumis sayur + bumbu', 'Masukkan mie, kecap, aduk api besar 3 menit'] },
  { nama: 'Capcay kuah sederhana', biaya: 28000, porsiDasar: 4, bahan: ['sawi, wortel, bunga kol (Rp 15.000)', 'bakso/sisikan ayam (Rp 9.000)', 'bumbu & maizena (Rp 4.000)'], langkah: ['Tumis bawang putih, masukkan protein', 'Sayur keras dulu, lalu daun', 'Beri air & kaldu, kental dengan maizena'] },
  { nama: 'Nasi uduk sederhana', biaya: 25000, porsiDasar: 4, bahan: ['1 kg beras (Rp 14.000)', 'santan & serundeng (Rp 8.000)', 'bumbu uduk + daun (Rp 3.000)'], langkah: ['Masak beras + santan + bumbu di rice cooker', 'Aduk di awal agar santan tidak pecah', 'Sajikan dengan serundeng & tahu goreng'] },
];

/**
 * Pilih resep hemat Indonesia yang total biaya bahannya masuk budget, urut
 * dari nilai terbaik (biaya per porsi termurah). Bila tidak ada yang pas,
 * beri saran resep termurah terdekat.
 * @param {unknown} budgetRupiah budget total dalam rupiah.
 * @param {{ porsi?: unknown }} [opts] jumlah porsi 1-50 (default 4).
 * @returns {{ budget: number, porsi: number, pas: boolean, cocok: any[], saran: any[], teks: string }}
 */
export function resepHemat(budgetRupiah, opts = {}) {
  const o = opts ?? {};
  const budget = cekRentang(budgetRupiah, 'Budget', 1, 5_000_000, { bulat: true });
  const porsi = cekRentang(o.porsi ?? 4, 'Jumlah porsi', 1, 50, { bulat: true });
  const semua = RESEP_BANK.map((r) => {
    const estimasi = Math.round((r.biaya * porsi) / r.porsiDasar);
    return { ...r, estimasi, perPorsi: Math.round(estimasi / porsi) };
  }).sort((a, b) => a.perPorsi - b.perPorsi || a.estimasi - b.estimasi);
  const cocok = semua.filter((r) => r.estimasi <= budget);
  const judul = `🍳 *Resep Hemat — Budget ${rupiah(budget)} (${angka(porsi)} porsi)*`;

  if (cocok.length === 0) {
    const saran = semua.slice(0, 3);
    const teks = [
      judul, '',
      `Budget belum cukup untuk satu resep pun — yang termurah ${rupiah(saran[0].estimasi)}.`, '',
      '*Resep termurah terdekat:*',
      ...saran.map((r, i) => `◉ ${i + 1}. ${r.nama} — ${rupiah(r.estimasi)} (${rupiah(r.perPorsi)}/porsi)`), '',
      `_${porsi > 1 ? 'Kurangi jumlah porsi atau ' : ''}naikkan budget ke ±${rupiah(saran[0].estimasi)}._`,
    ].join('\n');
    return { budget, porsi, pas: false, cocok: [], saran, teks };
  }

  const tampil = cocok.slice(0, 3);
  const detail = (r, i) => [
    `◉ ${i + 1}. *${r.nama}* — ${rupiah(r.estimasi)} total (${rupiah(r.perPorsi)}/porsi)`,
    `   Bahan : ${r.bahan.join('; ')}`,
    `   Langkah : ${r.langkah.map((l, j) => `${j + 1}) ${l}`).join(' ')}`,
  ];
  const teks = [
    judul, '',
    ...tampil.flatMap(detail),
    '',
    `◉ Cocok : ${angka(cocok.length)} resep dalam batas budget (${tampil.length} terbaik ditampilkan).`, '',
    '_Biaya bahan estimasi pasar 2026, belum termasuk beras & bumbu dapur wajib (garam, minyak, bawang)._',
  ].join('\n');
  return { budget, porsi, pas: true, cocok, saran: [], teks };
}

// ── 15. #656 Panduan menu catering mingguan (murni) ────────────────────────

const CATERING_HARI = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];

/** @type {Record<string, any>} */
const CATERING_BANK = {
  umum: {
    label: 'Umum',
    utama: [{ nama: 'Nasi putih', biaya: 3000 }, { nama: 'Nasi merah', biaya: 3500 }],
    sayur: [{ nama: 'Sayur sop', biaya: 2500 }, { nama: 'Tumis kangkung', biaya: 2000 }, { nama: 'Capcay', biaya: 3500 }, { nama: 'Tumis buncis', biaya: 2750 }],
    lauk: [{ nama: 'Telur balado', biaya: 3500 }, { nama: 'Tempe orek', biaya: 2500 }, { nama: 'Ayam goreng', biaya: 7000 }, { nama: 'Ikan kembung bumbu kuning', biaya: 6000 }, { nama: 'Perkedel kentang', biaya: 3000 }, { nama: 'Tahu bacem', biaya: 2750 }],
  },
  pedas: {
    label: 'Pedas',
    utama: [{ nama: 'Nasi putih', biaya: 3000 }, { nama: 'Nasi uduk', biaya: 3500 }],
    sayur: [{ nama: 'Sayur asem pedas', biaya: 2250 }, { nama: 'Tumis kangkung terasi', biaya: 2500 }, { nama: 'Lodeh terong', biaya: 3000 }, { nama: 'Tumis buncis sambal', biaya: 2750 }],
    lauk: [{ nama: 'Ayam rica-rica', biaya: 7500 }, { nama: 'Telur balado', biaya: 3500 }, { nama: 'Ikan kembung rica', biaya: 6000 }, { nama: 'Tempe penyet sambal bawang', biaya: 3000 }, { nama: 'Goreng ati ampela pedas', biaya: 5500 }],
  },
  sehat: {
    label: 'Sehat',
    utama: [{ nama: 'Nasi putih', biaya: 3000 }, { nama: 'Nasi merah', biaya: 3500 }],
    sayur: [{ nama: 'Bening bayam jagung', biaya: 2500 }, { nama: 'Tumis brokoli', biaya: 4000 }, { nama: 'Capcay kuah bening', biaya: 3500 }, { nama: 'Lalapan ketimun-tomat', biaya: 2500 }],
    lauk: [{ nama: 'Ayam kukus bumbu', biaya: 6500 }, { nama: 'Ikan patin bakar', biaya: 7000 }, { nama: 'Tahu tempe kecap', biaya: 2750 }, { nama: 'Telur pindang', biaya: 3500 }, { nama: 'Tumis tahu jamur', biaya: 3500 }],
  },
};

const CATERING_TIPS = [
  'Belanja bahan basah 2x seminggu (Senin & Kamis); bahan kering cukup sekali di awal bulan.',
  'Bumbui protein mentah lalu bekukan per porsi — produksi pagi tinggal masak.',
  'Sayur daun dimasak maksimal sehari sebelum disajikan; sayur keras bisa kupas sore sebelumnya.',
  'Stok bumbu dasar merah & putih dibuat massal sekali blending per minggu.',
  'Catat sisa porsi tiap hari untuk menyusun rencana menu minggu berikutnya.',
];

/**
 * Susun menu catering 6 hari (Senin-Sabtu) × (utama + sayur + lauk) sesuai
 * budget per porsi; bila kombinasi melebihi budget, lauk/sayur digeser ke
 * opsi termurah. Termasuk total estimasi dan tips produksi batch.
 * @param {{ jumlahPorsi?: unknown, budgetPerPorsi?: unknown, selera?: unknown }} [p]
 *        jumlahPorsi = porsi per hari 1-500; budgetPerPorsi Rp 3.000-200.000 (default 15.000); selera umum|pedas|sehat.
 * @returns {{ jumlahPorsi: number, budgetPerPorsi: number, selera: string, hari: Array<{ hari: string, utama: string, sayur: string, lauk: string, biayaPerPorsi: number }>, biayaPerPorsiRata: number, totalMinggu: number, teks: string }}
 */
export function cateringMingguan(p = {}) {
  const masukan = p ?? {};
  const porsi = cekRentang(masukan.jumlahPorsi, 'Jumlah porsi per hari', 1, 500, { bulat: true });
  const budget = cekRentang(masukan.budgetPerPorsi ?? 15_000, 'Budget per porsi', 3_000, 200_000);
  const kunci = norm(masukan.selera ?? 'umum');
  const bank = CATERING_BANK[kunci];
  if (!bank) throw new Error(`Selera "${String(masukan.selera ?? '')}" tidak dikenal. Pilihan: umum, pedas, sehat.`);
  const termurah = (arr) => [...arr].sort((a, b) => a.biaya - b.biaya)[0];
  const hari = [];
  let disesuaikan = 0;
  for (let i = 0; i < CATERING_HARI.length; i++) {
    let utama = bank.utama[i % bank.utama.length];
    let sayur = bank.sayur[i % bank.sayur.length];
    let lauk = bank.lauk[i % bank.lauk.length];
    const biaya = (u, s, l) => u.biaya + s.biaya + l.biaya;
    if (biaya(utama, sayur, lauk) > budget) {
      lauk = termurah(bank.lauk);
      disesuaikan++;
    }
    if (biaya(utama, sayur, lauk) > budget) sayur = termurah(bank.sayur);
    if (biaya(utama, sayur, lauk) > budget) utama = termurah(bank.utama);
    hari.push({ hari: CATERING_HARI[i], utama: utama.nama, sayur: sayur.nama, lauk: lauk.nama, biayaPerPorsi: biaya(utama, sayur, lauk) });
  }
  const rata = Math.round(hari.reduce((t, d) => t + d.biayaPerPorsi, 0) / CATERING_HARI.length);
  const total = hari.reduce((t, d) => t + d.biayaPerPorsi, 0) * porsi;
  const over = hari.filter((d) => d.biayaPerPorsi > budget).length;
  const teks = [
    `🍱 *Menu Catering 6 Hari — Selera ${bank.label}*`, '',
    `◉ Porsi/hari : ${angka(porsi)} | Budget : ${rupiah(budget)}/porsi`,
    `◉ Rata-rata biaya bahan : ${rupiah(rata)}/porsi`,
    `◉ Total estimasi 6 hari : ${rupiah(total)} (${angka(porsi)} porsi × 6 hari)`, '',
    '*Menu:*',
    ...hari.map((d) => `◉ ${d.hari} : ${d.utama} + ${d.sayur} + ${d.lauk} (${rupiah(d.biayaPerPorsi)}/porsi)`),
    ...(over ? ['', `⚠️ ${angka(over)} hari masih di atas budget — biaya bahan termurah untuk selera ini ${rupiah(termurah([...bank.utama, ...bank.sayur, ...bank.lauk]).biaya * 3 - termurah(bank.utama).biaya)}. Pertimbangkan menaikkan budget.`] : []),
    ...(disesuaikan && !over ? ['', `◉ ${angka(disesuaikan)} hari disesuaikan ke lauk termurah agar masuk budget.`] : []),
    '',
    '*Tips produksi batch:*',
    ...CATERING_TIPS.map((t) => `◉ ${t}`), '',
    '_Estimasi biaya bahan pasar 2026, belum termasuk gas, kemasan, dan upah produksi._',
  ].join('\n');
  return { jumlahPorsi: porsi, budgetPerPorsi: budget, selera: kunci, hari, biayaPerPorsiRata: rata, totalMinggu: total, teks };
}

// ── 16. #657 Panduan menyimpan bumbu & rempah (murni) ──────────────────────

/** @type {Record<string, any>} */
const REMPAH_BANK = {
  bawangmerah: { label: 'Bawang Merah', cara: 'Simpan utuh di tempat kering berventilasi (keranjang anyaman), jangan dikulkas dalam kondisi lembap — mudah berjamur.', umur: '3-4 minggu', tips: 'Cincang sekaligus lalu bekukan dalam wadah kedap untuk stok 2 bulan.' },
  bawangputih: { label: 'Bawang Putih', cara: 'Simpan utuh tanpa dicuci di tempat gelap sejuk; pisahkan dari bawang merah agar tidak cepat lembap.', umur: '1-2 bulan (utuh)', tips: 'Kupas + rendam minyak goreng di toples, tahan 2-3 minggu di kulkas dan siap tumis.' },
  jahe: { label: 'Jahe', cara: 'Bungkus dengan tisu kering lalu simpan di kulkas; untuk stok lama kupas, irih, dan bekukan.', umur: '3 minggu kulkas, 3 bulan beku', tips: 'Jahe tua lebih tahan simpan daripada jahe muda.' },
  kunyit: { label: 'Kunyit', cara: 'Cuci, tiriskan sampai benar-benar kering, bungkus tisu, simpan di kulkas; alternatif parut dan bekukan per porsi.', umur: '2-3 minggu kulkas, 3 bulan beku', tips: 'Pakai sarung tangan saat mengupas agar kuningnya tidak menempel di tangan.' },
  lengkuas: { label: 'Lengkuas', cara: 'Simpan utuh tanpa dicuci di tempat sejuk, atau irih dan bekukan; geprek langsung saat dipakai.', umur: '2-3 minggu kulkas, 3 bulan beku', tips: 'Bagian muda (putih) untuk dihaluskan, bagian tua untuk menyegarkan arah rasa masakan.' },
  cabai: { label: 'Cabai', cara: 'Jangan dicuci; simpan kering di kulkas. Untuk stok lama blender dengan sedikit minyak atau bekukan cincangan.', umur: '1-2 minggu kulkas, 3 bulan beku', tips: 'Cabai agak lembek masih aman dimasak — cuci hanya tepat sebelum dipakai.' },
  kemiri: { label: 'Kemiri', cara: 'Sangrai sebentar lalu simpan di toples kedap di tempat kering; kupas lebih dulu mempermudah pemakaian.', umur: '1 bulan toples, 3 bulan beku', tips: 'Kemiri wajib disangrai/digoreng dulu supaya minyaknya keluar saat dihaluskan.' },
  ketumbarbubuk: { label: 'Ketumbar Bubuk', cara: 'Simpan di toples kedap, jauhkan dari kompor dan sinar matahari; biji utuh lebih awet daripada bubuk.', umur: '6-12 bulan (aroma menurun perlahan)', tips: 'Tandai tanggal beli di toples; ganti bila aromanya sudah tidak tercium.' },
  daunsalam: { label: 'Daun Salam', cara: 'Bungkus dengan tisu sedikit lembap dan simpan di kulkas; atau keringkan di tempat teduh lalu masuk toples.', umur: '1-2 minggu segar, 3 bulan kering', tips: 'Cuci hanya saat akan dipakai; daun kering cukup diremas sebelum masuk panci.' },
  sereh: { label: 'Sereh (Serai)', cara: 'Buang daun kering bagian luar, simpan batang di kulkas bagian sayur; irih cincang dan bekukan untuk stok.', umur: '2 minggu kulkas, 3 bulan beku', tips: 'Ketok/geprek batang sebelum dipakai agar aromanya keluar.' },
  kemangi: { label: 'Kemangi', cara: 'Bungkus tisu lembap lalu plastik berlubang, simpan di kulkas bagian sayur; jangan ditekan.', umur: '3-5 hari', tips: 'Cabut dari batangnya saat disimpan supaya layu lebih lambat.' },
  daunjeruk: { label: 'Daun Jeruk', cara: 'Simpan di kulkas dibungkus tisu lembap; untuk stok lama keringkan seperti daun salam.', umur: '1 minggu segar, 3 bulan kering', tips: 'Sobek sedikit tepi daun saat dipakai agar aromanya lebih keluar.' },
};

/** @type {Record<string, string>} */
const REMPAH_ALIAS = { cabe: 'cabai', rawit: 'cabai', serai: 'sereh' };

/**
 * Panduan menyimpan bumbu & rempah: cara simpan + umur + tips. Tanpa
 * argumen mengembalikan daftar; bumbu tak dikenal melempar error berisi
 * pilihan.
 * @param {unknown} [bumbu] nama bumbu, contoh 'cabai' atau 'daun salam'.
 * @returns {{ total: number, daftar?: string[], bumbu?: string, label?: string, cara?: string, umur?: string, tips?: string, teks: string }}
 */
export function simpanRempah(bumbu) {
  const semua = Object.keys(REMPAH_BANK);
  const daftarLabel = semua.map((k) => REMPAH_BANK[k].label);
  if (bumbu == null || String(bumbu).trim() === '') {
    const teks = [
      `🌿 *Bank Menyimpan Bumbu & Rempah* — ${semua.length} bumbu.`, '',
      'Kirim dengan nama bumbu, contoh: .rempah cabai', '',
      `◉ ${daftarLabel.join(', ')}`,
    ].join('\n');
    return { total: semua.length, daftar: semua, teks };
  }
  const kunci = REMPAH_ALIAS[norm(bumbu)] ?? norm(bumbu);
  const data = REMPAH_BANK[kunci];
  if (!data) {
    throw new Error(`"${String(bumbu)}" tidak ada di bank bumbu & rempah. Pilihan: ${daftarLabel.join(', ')}.`);
  }
  const teks = [
    `🌿 *Menyimpan ${data.label}*`, '',
    `◉ Cara : ${data.cara}`,
    `◉ Umur simpan : ${data.umur}`,
    `◉ Tips : ${data.tips}`,
  ].join('\n');
  return { total: semua.length, bumbu: kunci, label: data.label, cara: data.cara, umur: data.umur, tips: data.tips, teks };
}
