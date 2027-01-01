// Fitur acara & kegiatan komunitas per grup (9 fitur, tanpa jaringan):
// bingkai foto acara / twibbon (sharp), tracker target donasi persisten,
// checklist tugas panitia persisten, panduan MC, template proposal
// sponsorship, kalkulator biaya acara per peserta, surat izin keramaian
// PDF (pdf-lib), QR check-in kehadiran (bwip-js) dengan buku hadir
// persisten, dan papan informasi event tersemat persisten.
// Data persisten terpisah per fitur: donasi.json, panitia.json,
// acaraqr.json, papan.json — masing-masing namespaced per chatId.
// Dipakai command .twibbon .donasi .panitia .mcpanduan .sponsor .biayaacara
// .izinkeramaian .qrcheckin .papan.

import path from 'node:path';
import sharp from 'sharp';
import bwipjs from 'bwip-js';
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import { DATA_DIR } from '../paths.js';
import { JsonStore } from '../infrastructure/storage/json-store.js';

const WIB_MS = 7 * 3_600_000;
const DAY_MS = 86_400_000;

/** File data tracker donasi komunitas. */
export const DONASI_DB = path.join(DATA_DIR, 'donasi.json');
/** File data checklist tugas panitia. */
export const PANITIA_DB = path.join(DATA_DIR, 'panitia.json');
/** File data buku hadir check-in QR. */
export const CHECKIN_DB = path.join(DATA_DIR, 'acaraqr.json');
/** File data papan informasi event tersemat. */
export const PAPAN_DB = path.join(DATA_DIR, 'papan.json');

export const DONASI_NAMA_MAKS = 40;
export const DONASI_TARGET_MIN = 10_000;
export const DONASI_TARGET_MAKS = 10_000_000_000;
export const DONASI_TOP = 5;
export const PANITIA_TUGAS_MAKS = 50;
export const CHECKIN_NAMA_MAKS = 40;
export const TWIBBON_SISI = 1080;
export const TWIBBON_BINGKAI = 40;
export const TWIBBON_STRIP = 150;
export const TWIBBON_WARNA_DEFAULT = '#1e3a8a';
export const MC_JENIS = ['pengajian', 'pernikahan', 'seminar', 'syukuran'];
export const SPONSOR_PAKET_MAKS = 8;
export const BIAYA_KOMPONEN_MAKS = 30;
export const BIAYA_PESERTA_MAKS = 10_000;
export const PAPAN_CATATAN_MAKS = 160;
/** Awalan payload QR check-in: SHIRO-ACARA:<chatId>:<nama>. */
export const QR_AWALAN = 'SHIRO-ACARA';

/** Bank tugas panitia standar — biar panitia baru tidak mulai dari nol. */
export const PANITIA_BANK = [
  { tugas: 'Venue', catatan: 'Booking tempat & izin pemakaian' },
  { tugas: 'Konsumsi', catatan: 'Katering, snack, dan air minum' },
  { tugas: 'Dokumentasi', catatan: 'Foto, video, dan caption laporan' },
  { tugas: 'Sound', catatan: 'Sewa sound system & operator' },
  { tugas: 'Transport', catatan: 'Antar-jemput tamu & logistik' },
  { tugas: 'Surat izin', catatan: 'Izin keramaian ke lurah/kapolsek' },
  { tugas: 'Banner', catatan: 'Desain, cetak, dan pasang atribut' },
];

const HEX_RE = /^#[0-9a-f]{6}$/i;
const ASCII_RE = /^[\x20-\x7e]+$/;

const NAMA_BULAN = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli',
  'Agustus', 'September', 'Oktober', 'November', 'Desember',
];

const angka = (nilai) => Number(nilai).toLocaleString('id-ID', { maximumFractionDigits: 2 });

const rupiah = (nilai) => `Rp ${Math.round(Number(nilai) || 0).toLocaleString('id-ID')}`;

/** Salin dalam (JSON) supaya pemanggil tidak memegang referensi db. */
function salin(x) { return JSON.parse(JSON.stringify(x)); }

/** @param {unknown} nilai @param {string} nama @param {number} min @param {number} max @param {{ bulat?: boolean }} [opts] @returns {number} */
function cekRentang(nilai, nama, min, max, { bulat = false } = {}) {
  let n = Number(nilai);
  if (!Number.isFinite(n) || n < min || n > max) throw new Error(`${nama} harus angka ${angka(min)}-${angka(max)}.`);
  if (bulat) n = Math.round(n);
  return n;
}

/** @param {unknown} nilai @param {string} pesan @param {number} min @param {number} max @returns {string} */
function cekTeks(nilai, pesan, min, max) {
  const s = String(nilai ?? '').trim();
  if (s.length < min || s.length > max) throw new Error(pesan);
  return s;
}

/** @param {unknown} chatId @returns {string} */
function cekChatId(chatId) {
  const id = String(chatId ?? '').trim();
  if (!id || id.length > 60) throw new Error('Chat ID wajib diisi (maks 60 karakter).');
  return id;
}

/** Tanggal WIB (UTC+7) hari ini dalam format YYYY-MM-DD. @param {number} [now] @returns {string} */
function wibTanggal(now = Date.now()) {
  return new Date(Number(now) + WIB_MS).toISOString().slice(0, 10);
}

/** Tanggal & jam WIB dari timestamp. @param {number} now @returns {{ tanggal: string, jam: string }} */
function waktuWib(now) {
  const d = new Date(Number(now) + WIB_MS);
  return { tanggal: d.toISOString().slice(0, 10), jam: d.toISOString().slice(11, 16).replace(':', '.') };
}

/** Validasi tanggal 'YYYY-MM-DD' — harus tanggal kalender sungguhan. @param {unknown} iso @param {string} nama @returns {string} */
function tanggalValidIso(iso, nama) {
  const s = String(iso ?? '').trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) throw new Error(`${nama} harus format YYYY-MM-DD, contoh 2026-05-10.`);
  const t = Date.parse(`${s}T00:00:00Z`);
  if (!Number.isFinite(t) || new Date(t).toISOString().slice(0, 10) !== s) throw new Error(`${nama} tidak valid: ${s} bukan tanggal nyata.`);
  return s;
}

/** @param {string} iso @returns {string} "10 Mei 2026" */
function tanggalIndo(iso) {
  const [t, b, h] = String(iso).split('-').map(Number);
  if (!t || !b || !h || b < 1 || b > 12) return String(iso);
  return `${h} ${NAMA_BULAN[b - 1]} ${t}`;
}

/** @param {number} menit @returns {string} jam "19.05" (menit dibungkus 24 jam) */
function fmtJam(menit) {
  const m = ((Math.round(menit) % 1440) + 1440) % 1440;
  return `${String(Math.floor(m / 60)).padStart(2, '0')}.${String(m % 60).padStart(2, '0')}`;
}

/** Bungkus teks jadi baris ≤maxChars (patah di spasi). @param {unknown} teks @param {number} maxChars @returns {string[]} */
function bungkusTeks(teks, maxChars) {
  const kata = String(teks ?? '').split(/\s+/).filter(Boolean);
  const baris = [];
  let cur = '';
  for (const k of kata) {
    if (!cur) cur = k;
    else if (`${cur} ${k}`.length <= maxChars) cur = `${cur} ${k}`;
    else { baris.push(cur); cur = k; }
  }
  if (cur) baris.push(cur);
  return baris;
}

/** @param {unknown} teks @returns {string} teks aman untuk SVG */
function escapeXml(teks) {
  return String(teks ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/** @param {unknown} teks @returns {string} slug aman untuk nama file */
function slugFile(teks) {
  return String(teks ?? '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'acara';
}

// ── 1. #407 Bingkai foto acara / twibbon (sharp, murni in-memory) ──────────

/**
 * Validasi & normalisasi warna hex bingkai.
 * @param {unknown} nilai
 * @param {string} bawaan
 * @returns {string}
 */
function cekWarna(nilai, bawaan) {
  if (nilai === null || nilai === undefined || nilai === '') return bawaan;
  const w = String(nilai).trim();
  if (!HEX_RE.test(w)) throw new Error(`Warna harus kode hex 6 digit, contoh ${bawaan}.`);
  return w;
}

/**
 * Buat bingkai foto acara (twibbon) 1080×1080 PNG: foto di-fit cover
 * persegi, bingkai 40 px warna solid, dan strip bawah berisi judul acara
 * (opsional teks kecil di bawahnya). Murni di-memory, tanpa file sementara.
 * @param {Buffer|Uint8Array} gambar Buffer gambar sumber (PNG/JPG/WebP).
 * @param {{ judul?: unknown, warna?: unknown, teksBawah?: unknown }} [p] judul wajib 1-40 karakter; warna hex (default #1e3a8a); teksBawah maks 40 karakter.
 * @returns {Promise<Buffer>} PNG buffer siap dikirim sebagai stiker/foto.
 */
export async function twibbonBuat(gambar, p = {}) {
  const masukan = p ?? {};
  if (typeof gambar !== 'object' || gambar === null || !('byteLength' in gambar) || gambar.byteLength === 0) {
    throw new Error('Input wajib Buffer gambar (PNG/JPG/WebP).');
  }
  const judul = cekTeks(masukan.judul, 'Judul acara wajib 1-40 karakter.', 1, 40);
  const warna = cekWarna(masukan.warna, TWIBBON_WARNA_DEFAULT);
  const bawah = masukan.teksBawah == null || masukan.teksBawah === ''
    ? ''
    : cekTeks(masukan.teksBawah, 'Teks bawah maksimal 40 karakter.', 1, 40);

  let dasar;
  try {
    const meta = await sharp(gambar).metadata();
    if (!meta.format || !meta.width || !meta.height) throw new Error('format tidak dikenal');
    dasar = await sharp(gambar).resize(TWIBBON_SISI, TWIBBON_SISI, { fit: 'cover' }).png().toBuffer();
  } catch {
    throw new Error('Input bukan gambar yang valid (PNG/JPG/WebP).');
  }

  const stripY = TWIBBON_SISI - TWIBBON_STRIP;
  const bagian = [
    `<rect x="0" y="0" width="${TWIBBON_SISI}" height="${TWIBBON_BINGKAI}" fill="${warna}"/>`,
    `<rect x="0" y="${TWIBBON_SISI - TWIBBON_BINGKAI}" width="${TWIBBON_SISI}" height="${TWIBBON_BINGKAI}" fill="${warna}"/>`,
    `<rect x="0" y="0" width="${TWIBBON_BINGKAI}" height="${TWIBBON_SISI}" fill="${warna}"/>`,
    `<rect x="${TWIBBON_SISI - TWIBBON_BINGKAI}" y="0" width="${TWIBBON_BINGKAI}" height="${TWIBBON_SISI}" fill="${warna}"/>`,
    `<rect x="0" y="${stripY}" width="${TWIBBON_SISI}" height="${TWIBBON_STRIP}" fill="${warna}"/>`,
  ];

  const barisJudul = bungkusTeks(judul, 26).slice(0, 2);
  if (barisJudul.length === 2 && bungkusTeks(judul, 26).length > 2) {
    barisJudul[1] = `${barisJudul[1].slice(0, 24)}…`;
  }
  const fontJudul = barisJudul.length > 1 ? 38 : 48;
  let yJudul = barisJudul.length > 1 ? 985 : 1012;
  if (bawah) yJudul = barisJudul.length > 1 ? 968 : 996;
  for (const b of barisJudul) {
    bagian.push(
      `<text x="${TWIBBON_SISI / 2}" y="${yJudul}" font-family="sans-serif" font-size="${fontJudul}" font-weight="bold" fill="#ffffff" text-anchor="middle">${escapeXml(b)}</text>`,
    );
    yJudul += fontJudul * 1.15;
  }
  if (bawah) {
    bagian.push(
      `<text x="${TWIBBON_SISI / 2}" y="1054" font-family="sans-serif" font-size="24" fill="#ffffff" fill-opacity="0.85" text-anchor="middle">${escapeXml(bawah)}</text>`,
    );
  }

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${TWIBBON_SISI}" height="${TWIBBON_SISI}">${bagian.join('')}</svg>`;
  return sharp(dasar).composite([{ input: Buffer.from(svg) }]).png().toBuffer();
}

// ── 2. #408 Tracker target donasi komunitas (persisten, donasi.json) ──────

const donasiStore = new JsonStore({ file: DONASI_DB });
const donasiDb = /** @type {Record<string, any>} */ (donasiStore.load());
const simpanDonasi = () => donasiStore.write(donasiDb);

/** @typedef {{ tujuan: string, target: number, tenggat: string|null, donatur: Array<{ nama: string, rupiah: number, tanggal: string, t: number }>, dibuat: string }} DonasiSlot */

/**
 * Set (atau perbarui) target donasi grup. Daftar donatur yang sudah masuk
 * tetap tersimpan bila target diperbarui, bukan diganti baru.
 * @param {unknown} chatId
 * @param {{ tujuan?: unknown, targetRupiah?: unknown, tenggat?: unknown }} [p] tujuan 1-80 karakter; targetRupiah 10.000-10 M; tenggat opsional YYYY-MM-DD.
 * @returns {DonasiSlot} salinan slot donasi setelah diset.
 */
export function donasiSet(chatId, p = {}) {
  const id = cekChatId(chatId);
  const masukan = p ?? {};
  const tujuan = cekTeks(masukan.tujuan, 'Tujuan donasi wajib 1-80 karakter.', 1, 80);
  const target = cekRentang(masukan.targetRupiah, 'Target rupiah', DONASI_TARGET_MIN, DONASI_TARGET_MAKS, { bulat: true });
  const tenggat = masukan.tenggat == null || masukan.tenggat === ''
    ? null
    : tanggalValidIso(masukan.tenggat, 'Tenggat');
  /** @type {DonasiSlot} */
  const slot = donasiDb[id] ?? { tujuan: '', target: 0, tenggat: null, donatur: [], dibuat: wibTanggal() };
  slot.tujuan = tujuan;
  slot.target = target;
  slot.tenggat = tenggat;
  donasiDb[id] = slot;
  simpanDonasi();
  return salin(slot);
}

/**
 * Catat satu donasi masuk untuk target donasi aktif grup.
 * @param {unknown} chatId
 * @param {unknown} nama nama donatur 1-40 karakter (panggil ulang dengan nama sama = donasi lagi).
 * @param {unknown} nominal nominal 1-10.000.000.000.
 * @param {unknown} [tanggal] opsional YYYY-MM-DD (default hari WIB ini).
 * @returns {{ nama: string, rupiah: number, tanggal: string, terkumpul: number, persen: number, jumlahDonasi: number, teks: string }}
 */
export function donasiMasuk(chatId, nama, nominal, tanggal) {
  const id = cekChatId(chatId);
  const slot = donasiDb[id];
  if (!slot) throw new Error('Belum ada target donasi di grup ini. Set dulu lewat .donasi set <tujuan> <target>.');
  const nm = cekTeks(nama, `Nama donatur wajib 1-${DONASI_NAMA_MAKS} karakter.`, 1, DONASI_NAMA_MAKS);
  const nilai = cekRentang(nominal, 'Nominal donasi', 1, DONASI_TARGET_MAKS, { bulat: true });
  const tgl = tanggal == null || tanggal === '' ? wibTanggal() : tanggalValidIso(tanggal, 'Tanggal donasi');
  slot.donatur.push({ nama: nm, rupiah: nilai, tanggal: tgl, t: Date.now() });
  simpanDonasi();
  const terkumpul = slot.donatur.reduce((t, d) => t + d.rupiah, 0);
  const persen = slot.target > 0 ? Math.min(100, Math.round((terkumpul / slot.target) * 100)) : 0;
  return {
    nama: nm,
    rupiah: nilai,
    tanggal: tgl,
    terkumpul,
    persen,
    jumlahDonasi: slot.donatur.length,
    teks: `💰 Donasi tercatat: ${nm} — ${rupiah(nilai)} (terkumpul ${rupiah(terkumpul)} = ${persen}% dari target).`,
  };
}

/**
 * Rekap donasi grup: terkumpul, persen, sisa, top 5 donatur (agregat per
 * nama), dan sisa hari menuju tenggat.
 * @param {unknown} chatId
 * @returns {{ tujuan: string, target: number, terkumpul: number, sisa: number, persen: number, tenggat: string|null, sisaHari: number|null, jumlahDonasi: number, top: Array<{ nama: string, total: number }>, teks: string }}
 */
export function donasiStatus(chatId) {
  const id = cekChatId(chatId);
  const slot = donasiDb[id];
  if (!slot) throw new Error('Belum ada target donasi di grup ini. Set dulu lewat .donasi set <tujuan> <target>.');
  const terkumpul = slot.donatur.reduce((t, d) => t + d.rupiah, 0);
  const persen = slot.target > 0 ? Math.min(100, Math.round((terkumpul / slot.target) * 100)) : 0;
  const agregat = new Map();
  for (const d of slot.donatur) {
    const k = String(d.nama).toLowerCase();
    const ada = agregat.get(k);
    if (ada) ada.total += d.rupiah;
    else agregat.set(k, { nama: String(d.nama), total: d.rupiah });
  }
  const top = [...agregat.values()].sort((a, b) => b.total - a.total).slice(0, DONASI_TOP);
  const sisa = Math.max(0, slot.target - terkumpul);
  let sisaHari = /** @type {number|null} */ (null);
  let tenggatTeks = 'belum ditetapkan';
  if (slot.tenggat) {
    sisaHari = Math.round(
      (Date.parse(`${slot.tenggat}T00:00:00Z`) - Date.parse(`${wibTanggal()}T00:00:00Z`)) / DAY_MS,
    );
    tenggatTeks = `${tanggalIndo(slot.tenggat)} (${sisaHari >= 0 ? `H-${sisaHari}` : `lewat ${-(sisaHari ?? 0)} hari`})`;
  }
  const baris = [
    '💰 *Donasi Komunitas*',
    `◉ Tujuan : ${slot.tujuan}`,
    `◉ Terkumpul : ${rupiah(terkumpul)} dari ${rupiah(slot.target)} (${persen}%)`,
    `◉ Sisa : ${rupiah(sisa)}`,
    `◉ Tenggat : ${tenggatTeks}`,
  ];
  if (terkumpul >= slot.target) baris.push('◉ Status : *target tercapai — terima kasih!*');
  baris.push(top.length ? '◉ Top donatur :' : '◉ Top donatur : (belum ada)');
  top.forEach((d, i) => baris.push(`  ${i + 1}. ${d.nama} — ${rupiah(d.total)}`));
  baris.push(`◉ Total ${agregat.size} donatur, ${slot.donatur.length} catatan donasi`);
  return {
    tujuan: slot.tujuan,
    target: slot.target,
    terkumpul,
    sisa,
    persen,
    tenggat: slot.tenggat,
    sisaHari,
    jumlahDonasi: slot.donatur.length,
    top,
    teks: baris.join('\n'),
  };
}

/**
 * Hapus target donasi grup beserta seluruh catatan donasinya.
 * @param {unknown} chatId
 * @returns {{ dihapus: true, tujuan: string, terkumpul: number, jumlahDonasi: number }}
 */
export function donasiHapus(chatId) {
  const id = cekChatId(chatId);
  const slot = donasiDb[id];
  if (!slot) throw new Error('Tidak ada donasi aktif untuk dihapus di grup ini.');
  const terkumpul = slot.donatur.reduce((t, d) => t + d.rupiah, 0);
  delete donasiDb[id];
  simpanDonasi();
  return { dihapus: true, tujuan: slot.tujuan, terkumpul, jumlahDonasi: slot.donatur.length };
}

// ── 3. #409 Checklist panitia acara (persisten, panitia.json) ─────────────

const panitiaStore = new JsonStore({ file: PANITIA_DB });
const panitiaDb = /** @type {Record<string, any>} */ (panitiaStore.load());
const simpanPanitia = () => panitiaStore.write(panitiaDb);

/** @typedef {{ id: number, tugas: string, penanggung: string, tenggat: string|null, selesai: boolean, dibuat: string, selesaiPada: string|null }} PanitiaRec */

/**
 * Tambah satu tugas panitia (id otomatis per grup).
 * @param {unknown} chatId
 * @param {{ tugas?: unknown, penanggung?: unknown, tenggat?: unknown }} [p] tugas 1-60 karakter; penanggung jawab 1-40 karakter; tenggat opsional YYYY-MM-DD.
 * @returns {PanitiaRec}
 */
export function panitiaTugas(chatId, p = {}) {
  const id = cekChatId(chatId);
  const masukan = p ?? {};
  const tugas = cekTeks(masukan.tugas, 'Nama tugas wajib 1-60 karakter.', 1, 60);
  const penanggung = cekTeks(masukan.penanggung, 'Penanggung jawab wajib 1-40 karakter.', 1, 40);
  const tenggat = masukan.tenggat == null || masukan.tenggat === ''
    ? null
    : tanggalValidIso(masukan.tenggat, 'Tenggat');
  const slot = panitiaDb[id] ?? (panitiaDb[id] = []);
  if (slot.filter((t) => !t.selesai).length >= PANITIA_TUGAS_MAKS) {
    throw new Error(`Tugas belum selesai sudah ${PANITIA_TUGAS_MAKS} (maks). Selesaikan atau hapus dulu.`);
  }
  /** @type {PanitiaRec} */
  const rec = {
    id: slot.reduce((m, t) => Math.max(m, Number(t.id)), 0) + 1,
    tugas,
    penanggung,
    tenggat,
    selesai: false,
    dibuat: wibTanggal(),
    selesaiPada: null,
  };
  slot.push(rec);
  simpanPanitia();
  return salin(rec);
}

/**
 * Tandai tugas panitia selesai berdasar id.
 * @param {unknown} chatId
 * @param {unknown} idTugas
 * @returns {{ selesai: PanitiaRec, teks: string }}
 */
export function panitiaSelesai(chatId, idTugas) {
  const id = cekChatId(chatId);
  const slot = panitiaDb[id] ?? [];
  const target = slot.find((t) => Number(t.id) === Number(idTugas));
  if (!target) throw new Error(`Tugas id ${String(idTugas ?? '?')} tidak ditemukan. Cek daftar lewat .panitia list.`);
  target.selesai = true;
  target.selesaiPada = wibTanggal();
  simpanPanitia();
  return { selesai: salin(target), teks: `✅ [✓] ${target.tugas} — ${target.penanggung} ditandai selesai.` };
}

/**
 * Daftar tugas panitia: tugas belum selesai lebih dulu, lalu yang selesai.
 * @param {unknown} chatId
 * @returns {{ belum: PanitiaRec[], selesai: PanitiaRec[], teks: string }}
 */
export function panitiaList(chatId) {
  const id = cekChatId(chatId);
  const slot = panitiaDb[id] ?? [];
  const belum = salin(slot.filter((t) => !t.selesai));
  const selesai = salin(slot.filter((t) => t.selesai));
  if (slot.length === 0) {
    return { belum, selesai, teks: '📋 *Tugas Panitia Acara*\nBelum ada tugas. Tambah lewat .panitia tugas <tugas> — <penanggung jawab>, atau lihat contoh lewat .panitia contoh.' };
  }
  const baris = [`📋 *Tugas Panitia Acara*`, `◉ Belum selesai (${belum.length}) :`];
  for (const t of belum) {
    baris.push(`  ${t.id}. [ ] ${t.tugas} — ${t.penanggung}${t.tenggat ? ` (tenggat ${tanggalIndo(t.tenggat)})` : ''}`);
  }
  baris.push(`◉ Selesai (${selesai.length}) :`);
  for (const t of selesai) baris.push(`  ${t.id}. [✓] ${t.tugas} — ${t.penanggung}`);
  return { belum, selesai, teks: baris.join('\n') };
}

/**
 * Hapus satu tugas panitia berdasar id (selesai atau belum).
 * @param {unknown} chatId
 * @param {unknown} idTugas
 * @returns {{ dihapus: PanitiaRec, sisa: number }}
 */
export function panitiaHapus(chatId, idTugas) {
  const id = cekChatId(chatId);
  const slot = panitiaDb[id] ?? [];
  const idx = slot.findIndex((t) => Number(t.id) === Number(idTugas));
  if (idx === -1) throw new Error(`Tugas id ${String(idTugas ?? '?')} tidak ditemukan. Cek daftar lewat .panitia list.`);
  const [dihapus] = slot.splice(idx, 1);
  simpanPanitia();
  return { dihapus: salin(dihapus), sisa: slot.length };
}

/**
 * Tampilkan bank tugas panitia standar (venue, konsumsi, dst).
 * @returns {{ bank: Array<{ tugas: string, catatan: string }>, teks: string }}
 */
export function panitiaBank() {
  const teks = [
    '🧰 *Bank Tugas Panitia Standar*',
    ...PANITIA_BANK.map((b, i) => `${i + 1}. ${b.tugas} — ${b.catatan}`),
    '',
    '_Ambil salah satu lewat .panitia tugas <tugas> — <penanggung jawab>._',
  ].join('\n');
  return { bank: salin(PANITIA_BANK), teks };
}

// ── 4. #410 Panduan MC acara (murni) ──────────────────────────────────────

const MC_DATA = /** @type {Record<string, any>} */ ({
  pengajian: {
    label: 'Pengajian / Kajian',
    pembuka: 'Assalamualaikum warahmatullahi wabarakatuh. Yang kami hormati ustadz pembina, pengurus, dan hadirin sekalian — selamat datang di majelis ilmu hari ini. Sebelum masuk ke materi, kita awali dengan tilawah Al-Qur\'an.',
    transisi: 'Sekian sesi tanya jawab. Selanjutnya kita persilakan ustadz untuk menutup dengan doa — mohon hadirin ikhtilatkan doa bersama.',
    rundown: [
      { mulai: 1140, durasiMenit: 10, judul: 'Pembukaan & sambutan pengurus', catatan: 'Sambut hadirin dan sebutkan susunan acara singkat' },
      { mulai: 1150, durasiMenit: 15, judul: "Tilawah Al-Qur'an & terjemahan", catatan: 'Panggil qari sesuai daftar; siapkan mikrofon cadangan' },
      { mulai: 1165, durasiMenit: 45, judul: 'Taushiyah / kajian utama', catatan: 'Sebut nama ustadz & tema kajian dengan jelas' },
      { mulai: 1210, durasiMenit: 20, judul: 'Sesi tanya jawab', catatan: 'Tampung pertanyaan lewat pengampu, batasi 2 menit per orang' },
      { mulai: 1230, durasiMenit: 10, judul: 'Doa penutup', catatan: 'Persilakan ustadz atau pengajin doa' },
      { mulai: 1240, durasiMenit: 15, judul: 'Konsumsi & pamit', catatan: 'Info letak konsumsi dan piket kebersihan' },
    ],
  },
  pernikahan: {
    label: 'Pernikahan / Walimah',
    pembuka: 'Assalamualaikum warahmatullahi wabarakatuh. Hadirin yang dimuliakan, selamat datang di resepsi pernikahan — mari kita awali dengan doa bersama memohonkan keberkahan untuk kedua mempelai.',
    transisi: 'Kita persilakan penghulu untuk membacakan nasihat bagi kedua mempelai — mohon hadirin merapatkan baris.',
    rundown: [
      { mulai: 540, durasiMenit: 15, judul: 'Pembukaan & sambutan keluarga', catatan: 'Sambut tamu, sebut nama kedua mempelai & orang tua' },
      { mulai: 555, durasiMenit: 15, judul: 'Prosesi pengantin masuk & foto bersama', catatan: 'Sepakati isyarat masuk dengan panitia musik' },
      { mulai: 570, durasiMenit: 10, judul: 'Pembacaan ayat suci & nasihat', catatan: 'Persilakan penghulu atau keluarga besar' },
      { mulai: 580, durasiMenit: 20, judul: 'Sambutan perwakilan keluarga & doa', catatan: 'Batas waktu tiap sambutan agar tamu tidak menunggu lama' },
      { mulai: 600, durasiMenit: 30, judul: 'Ramah tamah & buku tamu', catatan: 'Ingatkan tamu mengisi buku tamu sebelum berpamitan' },
      { mulai: 630, durasiMenit: 10, judul: 'Penutup & pamit pengantin', catatan: 'Ucapkan terima kasih atas kehadiran tamu' },
    ],
  },
  seminar: {
    label: 'Seminar / Pelatihan',
    pembuka: 'Assalamualaikum dan selamat pagi Bapak-Ibu sekalian. Selamat datang di seminar hari ini; sebelum masuk materi, izinkan kami membacakan susunan acara dan aturan main sesi tanya jawab.',
    transisi: 'Terima kasih kepada pemateri sesi pertama. Sambil menunggu sesi berikutnya, kita buka tanya jawab — silakan angkat tangan dan sebutkan nama sebelum bertanya.',
    rundown: [
      { mulai: 480, durasiMenit: 15, judul: 'Registrasi & pembukaan', catatan: 'Konfirmasi daftar hadir dan bagikan materi cetak' },
      { mulai: 495, durasiMenit: 10, judul: 'Sambutan panitia & foto grup pembuka', catatan: 'Sebut tujuan acara dan manfaat bagi peserta' },
      { mulai: 505, durasiMenit: 60, judul: 'Sesi 1 — materi utama', catatan: 'Perkenalkan pemateri: nama, latar belakang, dan topik' },
      { mulai: 565, durasiMenit: 20, judul: 'Tanya jawab sesi 1', catatan: 'Siapkan 2 pertanyaan pancingan bila peserta diam' },
      { mulai: 585, durasiMenit: 15, judul: 'Istirahat & networking', catatan: 'Info letak konsumsi, toilet, dan waktu kembali' },
      { mulai: 600, durasiMenit: 60, judul: 'Sesi 2 — studi kasus / praktik', catatan: 'Bagi peserta ke kelompok kecil bila perlu' },
      { mulai: 660, durasiMenit: 20, judul: 'Tanya jawab sesi 2 & kesimpulan', catatan: 'Rangkum poin penting bersama pemateri' },
      { mulai: 680, durasiMenit: 10, judul: 'Penutup & pembagian sertifikat', catatan: 'Info tindak lanjut dan grup komunitas' },
    ],
  },
  syukuran: {
    label: 'Syukuran / Hajatan Keluarga',
    pembuka: 'Assalamualaikum warahmatullahi wabarakatuh. Alhamdulillah, pada kesempatan baik ini kita berkumpul untuk bersyukur bersama keluarga besar — selamat datang dan terima kasih atas waktunya.',
    transisi: 'Setelah doa bersama, kita lanjut ke acara inti tasyakuran — mohon keluarga tetap di tempat karena ada pembagian konsumsi.',
    rundown: [
      { mulai: 1170, durasiMenit: 10, judul: 'Pembukaan & sambutan tuan rumah', catatan: 'Sambut tamu dan sampaikan maksud syukuran' },
      { mulai: 1180, durasiMenit: 15, judul: 'Tahlil / dzikir bersama', catatan: 'Siapkan buku yasin & jaga tempo agar tidak mengantuk' },
      { mulai: 1195, durasiMenit: 20, judul: 'Doa bersama', catatan: 'Persilakan ustadz setempat atau sesepuh keluarga' },
      { mulai: 1215, durasiMenit: 10, judul: 'Kesyukuran — potong tumpeng & ucapan', catatan: 'Beri kesempatan 2-3 ucapan singkat dari keluarga' },
      { mulai: 1225, durasiMenit: 25, judul: 'Makan bersama', catatan: 'Atur antrean pelayan agar semua kebagian' },
      { mulai: 1250, durasiMenit: 10, judul: 'Penutup & pamit', catatan: 'Bagi saja-saja/souvenir sambil saling berpamitan' },
    ],
  },
});

const MC_ALIAS = /** @type {Record<string, string>} */ ({
  pengajian: 'pengajian', kajian: 'pengajian', majelis: 'pengajian', tabligh: 'pengajian',
  pernikahan: 'pernikahan', nikahan: 'pernikahan', walimah: 'pernikahan', resepsi: 'pernikahan',
  seminar: 'seminar', webinar: 'seminar', pelatihan: 'seminar', workshop: 'seminar',
  syukuran: 'syukuran', hajatan: 'syukuran', tahlil: 'syukuran', kondangan: 'syukuran',
});

const MC_TIPS = [
  'Bicara dari perut, bukan tenggorokan — volume stabil tanpa terasa berteriak.',
  'Beri jeda 1-2 detik setiap ganti segmen; hadirin butuh waktu untuk pindah fokus.',
  'Uji mikrofon 10 menit sebelum acara dan hafal letak tombol mute.',
  'Hafalkan nama pembicara beserta gelarnya — salah sebut paling cepat menyalahi suasana.',
  'Minum air hangat, hindari es — suara cepat serak di ruangan ber-AC.',
];

/**
 * Panduan MC acara: rundown contoh 6-8 segmen beserta jam, kalimat pembuka,
 * kalimat transisi antar segmen, dan tips suara.
 * @param {unknown} [jenis] 'pengajian' | 'pernikahan' | 'seminar' | 'syukuran' (default pengajian).
 * @returns {{ jenis: string, label: string, pembuka: string, transisi: string, rundown: Array<{ mulai: string, selesai: string, durasiMenit: number, judul: string, catatan: string }>, totalMenit: number, tips: string[], teks: string }}
 */
export function mcPanduan(jenis = 'pengajian') {
  const kunci = MC_ALIAS[String(jenis ?? 'pengajian').trim().toLowerCase()];
  if (!kunci) {
    throw new Error(`Jenis acara "${String(jenis ?? '')}" tidak dikenal. Pilihan: ${MC_JENIS.join(', ')}.`);
  }
  const data = MC_DATA[kunci];
  const rundown = data.rundown.map((s) => ({
    mulai: fmtJam(s.mulai),
    selesai: fmtJam(s.mulai + s.durasiMenit),
    durasiMenit: s.durasiMenit,
    judul: s.judul,
    catatan: s.catatan,
  }));
  const totalMenit = data.rundown.reduce((t, s) => t + s.durasiMenit, 0);
  const baris = [
    `🎤 *Panduan MC — ${data.label}*`,
    `◉ Pembuka contoh : "${data.pembuka}"`,
    '',
    `◉ Rundown (${rundown.length} segmen, ±${totalMenit} menit) :`,
    ...rundown.map((s, i) => `${i + 1}. ${s.mulai}-${s.selesai} ${s.judul} (${s.durasiMenit} m) — ${s.catatan}`),
    '',
    `◉ Transisi contoh : "${data.transisi}"`,
    '◉ Tips suara :',
    ...MC_TIPS.map((t) => `- ${t}`),
    '',
    '_Panduan contoh — sesuaikan urutan, durasi, dan adab dengan ketentuan penyelenggara acara._',
  ];
  return { jenis: kunci, label: data.label, pembuka: data.pembuka, transisi: data.transisi, rundown, totalMenit, tips: [...MC_TIPS], teks: baris.join('\n') };
}

// ── 5. #411 Template proposal sponsorship (murni) ─────────────────────────

/**
 * Susun draft proposal sponsorship teks lengkap: tentang acara, manfaat
 * sponsor, daftar paket, dan kontak panitia.
 * @param {{ acara?: unknown, tanggal?: unknown, tempat?: unknown, targetPengunjung?: unknown, paket?: unknown }} [p] acara 1-80 karakter; tanggal YYYY-MM-DD; tempat 1-80 karakter; targetPengunjung opsional; paket opsional Array<{ nama, harga }> maks 8.
 * @returns {{ teks: string, acara: string, tanggal: string, tanggalIndo: string, tempat: string, targetPengunjung: number|null, paket: Array<{ nama: string, harga: number }> }}
 */
export function sponsorshipBuat(p = {}) {
  const masukan = p ?? {};
  const acara = cekTeks(masukan.acara, 'Nama acara wajib 1-80 karakter.', 1, 80);
  const tanggal = tanggalValidIso(masukan.tanggal, 'Tanggal acara');
  const tempat = cekTeks(masukan.tempat, 'Tempat acara wajib 1-80 karakter.', 1, 80);
  const target = masukan.targetPengunjung == null || masukan.targetPengunjung === ''
    ? null
    : cekRentang(masukan.targetPengunjung, 'Target pengunjung', 1, 1_000_000, { bulat: true });
  /** @type {Array<{ nama: string, harga: number }>} */
  let paket = [];
  if (masukan.paket != null) {
    if (!Array.isArray(masukan.paket)) throw new Error('Paket wajib berupa array { nama, harga }.');
    if (masukan.paket.length > SPONSOR_PAKET_MAKS) throw new Error(`Maksimal ${SPONSOR_PAKET_MAKS} paket sponsorship.`);
    paket = masukan.paket.map((it, i) => ({
      nama: cekTeks(it?.nama, `Nama paket ke-${i + 1} wajib 1-30 karakter.`, 1, 30),
      harga: cekRentang(it?.harga, `Harga paket ke-${i + 1}`, 0, DONASI_TARGET_MAKS, { bulat: true }),
    }));
  }
  const tglIndo = tanggalIndo(tanggal);
  const teks = [
    '📄 *PROPOSAL SPONSORSHIP*',
    `*${acara}*`,
    `◉ Tanggal : ${tglIndo}`,
    `◉ Tempat : ${tempat}`,
    `◉ Estimasi pengunjung : ${target ? `${angka(target)} orang` : 'menyesuaikan (isi setelah survei)'}`,
    '',
    '*1. Tentang Acara*',
    `${acara} adalah kegiatan komunitas yang akan diselenggarakan pada ${tglIndo} di ${tempat}${target ? ` dan dihadiri sekitar ${angka(target)} pengunjung` : ''}. Acara ini menjadi ajang silaturahmi sekaligus sarana bermanfaat bagi warga sekitar. Lengkapi paragraf ini dengan profil komunitas dan tujuan acara.`,
    '',
    '*2. Manfaat untuk Sponsor*',
    `◉ Eksposur brand pada banner, backdrop, dan papan sponsor selama acara`,
    `◉ Sebutan sponsor di pengumuman grup WhatsApp dan caption dokumentasi`,
    `◉ Bufet/booth produk atau selebaran langsung ke pengunjung${target ? ` (±${angka(target)} orang)` : ''}`,
    `◉ Foto & video dokumentasi berlogo sponsor yang bisa dipakai ulang`,
    '',
    '*3. Paket Sponsorship*',
    ...(paket.length
      ? paket.map((k) => `◉ ${k.nama} — ${rupiah(k.harga)}`)
      : ['◉ (belum ada paket — usulkan 2-3 paket lengkap dengan nominal dan benefitnya)']),
    '',
    '*4. Kontak Penyelenggara*',
    '◉ Nama PIC : (isi nama & jabatan panitia)',
    '◉ WhatsApp : 08xx-xxxx-xxxx',
    '◉ Sekretariat : (isi alamat komunitas/instansi)',
    '',
    '_Template awal — lengkapi profil komunitas, rincian anggaran, dan logo sebelum dikirim ke calon sponsor._',
  ].join('\n');
  return { teks, acara, tanggal, tanggalIndo: tglIndo, tempat, targetPengunjung: target, paket };
}

// ── 6. #412 Kalkulator biaya acara per peserta (murni) ────────────────────

const RENCANA_PER_ORANG = /** @type {Record<string, number>} */ ({
  venue: 15_000,
  konsumsi: 25_000,
  dokumentasi: 5_000,
  souvenir: 10_000,
  lainnya: 5_000,
});

/**
 * Hitung total biaya acara, saran buffer 10%, dan biaya per peserta.
 * @param {{ jumlahPeserta?: unknown, komponen?: unknown }} [p] jumlahPeserta 1-10.000; komponen Array<{ nama, total }> 1-30 item, total 0-10 M per komponen.
 * @returns {{ jumlahPeserta: number, komponen: Array<{ nama: string, total: number }>, total: number, buffer10: number, totalDenganBuffer: number, perPeserta: number, iuranSaran: number, teks: string }}
 */
export function biayaAcaraKalk(p = {}) {
  const masukan = p ?? {};
  const jumlah = cekRentang(masukan.jumlahPeserta, 'Jumlah peserta', 1, BIAYA_PESERTA_MAKS, { bulat: true });
  if (!Array.isArray(masukan.komponen) || masukan.komponen.length === 0) {
    throw new Error('Komponen biaya wajib array minimal 1 item { nama, total }.');
  }
  if (masukan.komponen.length > BIAYA_KOMPONEN_MAKS) {
    throw new Error(`Maksimal ${BIAYA_KOMPONEN_MAKS} komponen biaya.`);
  }
  const komponen = masukan.komponen.map((it, i) => ({
    nama: cekTeks(it?.nama, `Nama komponen ke-${i + 1} wajib 1-40 karakter.`, 1, 40),
    total: cekRentang(it?.total, `Total komponen "${String(it?.nama ?? '?').slice(0, 20)}"`, 0, DONASI_TARGET_MAKS, { bulat: true }),
  }));
  const total = komponen.reduce((s, k) => s + k.total, 0);
  const buffer10 = Math.round(total * 0.1);
  const totalDenganBuffer = total + buffer10;
  const perPeserta = Math.round(total / jumlah);
  const iuranSaran = Math.ceil(totalDenganBuffer / jumlah / 500) * 500;
  const teks = [
    `🧮 *Biaya Acara per Peserta* (${angka(jumlah)} orang)`,
    '◉ Komponen :',
    ...komponen.map((k, i) => `  ${i + 1}. ${k.nama} — ${rupiah(k.total)}`),
    `◉ Total : ${rupiah(total)}`,
    `◉ Saran buffer 10% : ${rupiah(buffer10)} (antisipasi biaya tak terduga)`,
    `◉ Total + buffer : ${rupiah(totalDenganBuffer)}`,
    `◉ Per peserta : ${rupiah(perPeserta)} → saran iuran bulat ${rupiah(iuranSaran)}`,
    '',
    '_Angka hanya estimasi — rapatkan dengan realisasi harga vendor setempat._',
  ].join('\n');
  return { jumlahPeserta: jumlah, komponen, total, buffer10, totalDenganBuffer, perPeserta, iuranSaran, teks };
}

/**
 * Template rencana biaya acara: komponen umum (venue, konsumsi, dokumentasi,
 * souvenir, lainnya) dengan estimasi rupiah per peserta, lalu totalnya.
 * @param {unknown} jumlahPeserta 1-10.000.
 * @returns {{ jumlahPeserta: number, komponen: Array<{ nama: string, per: number, total: number }>, total: number, buffer10: number, totalDenganBuffer: number, perPeserta: number, iuranSaran: number, teks: string }}
 */
export function biayaAcaraRencana(jumlahPeserta) {
  const n = cekRentang(jumlahPeserta, 'Jumlah peserta', 1, BIAYA_PESERTA_MAKS, { bulat: true });
  const komponen = Object.entries(RENCANA_PER_ORANG).map(([nama, per]) => ({ nama, per, total: per * n }));
  const hasil = biayaAcaraKalk({ jumlahPeserta: n, komponen });
  const teks = [
    `🗓️ *Rencana Biaya Acara* (${angka(n)} orang)`,
    '◉ Komponen umum :',
    ...komponen.map((k, i) => `  ${i + 1}. ${k.nama} — ${rupiah(k.per)}/orang → ${rupiah(k.total)}`),
    `◉ Total : ${rupiah(hasil.total)}`,
    `◉ Saran buffer 10% : ${rupiah(hasil.buffer10)}`,
    `◉ Total + buffer : ${rupiah(hasil.totalDenganBuffer)}`,
    `◉ Per peserta : ${rupiah(hasil.perPeserta)} → saran iuran bulat ${rupiah(hasil.iuranSaran)}`,
    '',
    '_Estimasi edukasi 2025, bukan harga resmi — cek harga vendor di daerahmu, lalu sesuaikan komponennya lewat kalkulator biaya._',
  ].join('\n');
  return { jumlahPeserta: n, komponen, total: hasil.total, buffer10: hasil.buffer10, totalDenganBuffer: hasil.totalDenganBuffer, perPeserta: hasil.perPeserta, iuranSaran: hasil.iuranSaran, teks };
}

// ── 7. #413 Surat izin keramaian PDF (pdf-lib, murni) ─────────────────────

const A4 = /** @type {[number, number]} */ ([595, 842]);
const SURAT_MARGIN = 56;
const SURAT_INK = rgb(0.06, 0.09, 0.16);
const SURAT_ABU = rgb(0.35, 0.4, 0.5);

/** Bungkus teks PDF berdasar lebar nyata font. @param {string} teks @param {import('pdf-lib').PDFFont} font @param {number} size @param {number} maxWidth @returns {string[]} */
function bungkusTeksPanjang(teks, font, size, maxWidth) {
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
 * Buat surat izin keramaian resmi dalam PDF A4: kop penyelenggara, judul +
 * nomor placeholder, data kegiatan, isi permohonan, tanda tangan ketua
 * panitia dan kolom mengetahui lurah/kapolsek.
 * @param {{ namaAcara?: unknown, tanggal?: unknown, tempat?: unknown, penyelenggara?: unknown, ketua?: unknown, jumlahPeserta?: unknown }} [p] semua wajib kecuali dicatat; tanggal YYYY-MM-DD; jumlahPeserta 1-100.000.
 * @returns {Promise<{ buffer: Buffer, nama: string }>} buffer PDF dan nama file saran.
 */
export async function izinKeramaianPdf(p = {}) {
  const masukan = p ?? {};
  const namaAcara = cekTeks(masukan.namaAcara, 'Nama acara wajib 1-80 karakter.', 1, 80);
  const tanggal = tanggalValidIso(masukan.tanggal, 'Tanggal acara');
  const tempat = cekTeks(masukan.tempat, 'Tempat acara wajib 1-80 karakter.', 1, 80);
  const penyelenggara = cekTeks(masukan.penyelenggara, 'Nama penyelenggara wajib 1-80 karakter.', 1, 80);
  const ketua = cekTeks(masukan.ketua, 'Nama ketua panitia wajib 1-60 karakter.', 1, 60);
  const jumlah = cekRentang(masukan.jumlahPeserta, 'Jumlah peserta', 1, 100_000, { bulat: true });

  const doc = await PDFDocument.create();
  doc.setTitle(`Surat Izin Keramaian ${namaAcara}`);
  doc.setAuthor(penyelenggara);
  const page = doc.addPage(A4);
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const width = page.getWidth() - SURAT_MARGIN * 2;
  const tengah = (t, y, size, f, color) =>
    page.drawText(t, { x: SURAT_MARGIN + (width - f.widthOfTextAtSize(t, size)) / 2, y, size, font: f, color });

  let y = page.getHeight() - SURAT_MARGIN;
  tengah(penyelenggara.toUpperCase(), y - 16, 15, bold, SURAT_INK);
  tengah('(sekretariat: alamat & kontak — lengkapi sebelum cetak)', y - 32, 9, font, SURAT_ABU);
  page.drawLine({ start: { x: SURAT_MARGIN, y: y - 42 }, end: { x: SURAT_MARGIN + width, y: y - 42 }, thickness: 1.5, color: SURAT_INK });
  tengah('SURAT IZIN KERAMAIAN', y - 66, 14, bold, SURAT_INK);
  tengah('Nomor: ............/............/..........', y - 82, 10, font, SURAT_ABU);

  y -= 116;
  const paragraf = (t, yMulai) => {
    let yy = yMulai;
    for (const line of bungkusTeksPanjang(t, font, 10, width)) {
      page.drawText(line, { x: SURAT_MARGIN, y: yy, size: 10, font, color: SURAT_INK, lineHeight: 14 });
      yy -= 14;
    }
    return yy;
  };
  y = paragraf(
    `Yang bertanda tangan di bawah ini, ketua panitia dari ${penyelenggara}, dengan ini mengajukan permohonan izin keramaian untuk penyelenggaraan kegiatan berikut:`,
    y,
  ) - 6;

  const dataSurat = [
    ['Nama Acara', namaAcara],
    ['Hari / Tanggal', tanggalIndo(tanggal)],
    ['Tempat', tempat],
    ['Penyelenggara', penyelenggara],
    ['Jumlah Peserta', `sekitar ${angka(jumlah)} orang`],
  ];
  for (const [label, nilai] of dataSurat) {
    y -= 18;
    page.drawText(label, { x: SURAT_MARGIN, y, size: 10, font: bold, color: SURAT_INK });
    const barisNilai = bungkusTeksPanjang(nilai, font, 10, width - 160);
    barisNilai.forEach((line, i) => page.drawText(line, { x: SURAT_MARGIN + 160, y: y - i * 13, size: 10, font, color: SURAT_INK }));
    y -= (barisNilai.length - 1) * 13;
  }

  y -= 10;
  y = paragraf(
    'Kegiatan akan diselenggarakan secara tertib; panitia berkomitmen mematuhi ketentuan keamanan, ketertiban umum, dan kebersihan lingkungan sekitar. Kami memohon izin, bimbingan, dan pengawasan dari pihak yang berwajib. Atas perhatian dan kerja samanya, kami sampaikan terima kasih.',
    y,
  );

  const yTtd = Math.min(420, y - 30);
  const xKanan = SURAT_MARGIN + width - 170;
  page.drawText('Ketua Panitia,', { x: SURAT_MARGIN, y: yTtd, size: 10, font, color: SURAT_INK });
  page.drawText('Mengetahui,', { x: xKanan, y: yTtd, size: 10, font, color: SURAT_INK });
  page.drawText('Lurah / Kapolsek setempat', { x: xKanan, y: yTtd - 13, size: 9, font, color: SURAT_ABU });
  page.drawLine({ start: { x: SURAT_MARGIN, y: yTtd - 62 }, end: { x: SURAT_MARGIN + 150, y: yTtd - 62 }, thickness: 0.75, color: SURAT_INK });
  page.drawText(ketua, { x: SURAT_MARGIN, y: yTtd - 76, size: 10, font: bold, color: SURAT_INK });
  page.drawLine({ start: { x: xKanan, y: yTtd - 62 }, end: { x: xKanan + 150, y: yTtd - 62 }, thickness: 0.75, color: SURAT_INK });
  page.drawText('( ........................................ )', { x: xKanan, y: yTtd - 76, size: 10, font, color: SURAT_INK });

  return {
    buffer: Buffer.from(await doc.save()),
    nama: `surat-izin-keramaian-${slugFile(namaAcara)}.pdf`,
  };
}

// ── 8. #414 QR check-in kehadiran (bwip-js + buku hadir persisten) ────────

const checkinStore = new JsonStore({ file: CHECKIN_DB });
const checkinDb = /** @type {Record<string, any>} */ (checkinStore.load());
const simpanCheckin = () => checkinStore.write(checkinDb);

/** @typedef {{ nama: string, t: number }} CheckinRec */

/** Validasi komponen payload QR: ASCII printable tanpa titik dua. @param {unknown} nilai @param {string} label @returns {string} */
function cekBagianQr(nilai, label) {
  const s = String(nilai ?? '').trim();
  if (!s || s.length > CHECKIN_NAMA_MAKS) throw new Error(`${label} wajib 1-${CHECKIN_NAMA_MAKS} karakter.`);
  if (!ASCII_RE.test(s)) throw new Error(`${label} hanya boleh huruf, angka, dan simbol ASCII.`);
  if (s.includes(':')) throw new Error(`${label} tidak boleh mengandung titik dua (:).`);
  return s;
}

/**
 * Susun payload check-in: SHIRO-ACARA:<chatId>:<nama>[:<data>].
 * @param {unknown} chatId
 * @param {unknown} nama 1-40 karakter ASCII tanpa titik dua.
 * @param {unknown} [data] opsional info tambahan (mis. meja/sesi).
 * @returns {string}
 */
export function qrCheckinPayload(chatId, nama, data) {
  const cid = cekChatId(chatId);
  const nm = cekBagianQr(nama, 'Nama check-in');
  const extra = data == null || data === '' ? '' : `:${cekBagianQr(data, 'Data tambahan')}`;
  return `${QR_AWALAN}:${cid}:${nm}${extra}`;
}

/**
 * Buat QR PNG check-in kehadiran berisi payload SHIRO-ACARA:<chatId>:<nama>.
 * @param {unknown} chatId
 * @param {unknown} nama 1-40 karakter ASCII tanpa titik dua.
 * @param {{ data?: unknown }} [p] data opsional yang ikut tercetak di payload.
 * @returns {Promise<Buffer>} PNG buffer QR siap dikirim ke grup.
 */
export async function qrCheckinBuat(chatId, nama, p = {}) {
  const payload = qrCheckinPayload(chatId, nama, p?.data);
  let png;
  try {
    png = await bwipjs.toBuffer({ bcid: 'qrcode', text: payload, scale: 6, paddingwidth: 4, backgroundcolor: 'FFFFFF' });
  } catch (err) {
    const pesan = err instanceof Error ? err.message : String(err);
    throw new Error(`Gagal membuat QR check-in: ${pesan}`);
  }
  return Buffer.from(png);
}

/**
 * Parse & validasi payload QR check-in untuk satu grup.
 * @param {unknown} payload teks hasil scan QR.
 * @param {unknown} chatId grup yang memverifikasi.
 * @returns {{ valid: boolean, alasan?: string, chatId?: string, nama?: string, data?: string|null }}
 */
export function qrCheckinValid(payload, chatId) {
  const s = String(payload ?? '').trim();
  const cid = String(chatId ?? '').trim();
  if (!s.startsWith(`${QR_AWALAN}:`)) {
    return { valid: false, alasan: 'Payload bukan QR check-in acara (harus diawali SHIRO-ACARA:).' };
  }
  const bagian = s.split(':');
  if (bagian.length < 3 || !bagian[1] || !bagian[2]) {
    return { valid: false, alasan: 'Format payload tidak lengkap (SHIRO-ACARA:<chatId>:<nama>).' };
  }
  if (!cid || bagian[1] !== cid) {
    return { valid: false, alasan: 'QR ini diterbitkan untuk grup lain.' };
  }
  return {
    valid: true,
    chatId: bagian[1],
    nama: bagian[2],
    data: bagian.length > 3 ? bagian.slice(3).join(':') : null,
  };
}

/**
 * Tandai satu orang hadir di buku hadir grup (nama sama hanya tercatat
 * sekali — panggilan ulang hanya mengembalikan status).
 * @param {unknown} chatId
 * @param {unknown} nama nama peserta 1-60 karakter.
 * @param {{ now?: number }} [opts] waktu injeksi untuk test.
 * @returns {{ nama: string, sudah: boolean, totalHadir: number, tanggal: string, jam: string, teks: string }}
 */
export function checkinCatat(chatId, nama, { now = Date.now() } = {}) {
  const cid = cekChatId(chatId);
  const nm = cekTeks(nama, 'Nama peserta wajib 1-60 karakter.', 1, 60);
  const slot = checkinDb[cid] ?? (checkinDb[cid] = { hadir: /** @type {Record<string, CheckinRec>} */ ({}) });
  const kunci = nm.toLowerCase();
  const sudah = Boolean(slot.hadir[kunci]);
  if (!sudah) {
    slot.hadir[kunci] = { nama: nm, t: Number(now) };
    simpanCheckin();
  }
  const totalHadir = Object.keys(slot.hadir).length;
  const waktu = waktuWib(now);
  const teks = sudah
    ? `✅ *Check-in* — ${nm} sudah tercatat hadir sebelumnya (total ${totalHadir} orang).`
    : [
        '✅ *Check-in tercatat*',
        `◉ Nama : ${nm}`,
        `◉ Waktu : ${waktu.tanggal.split('-').reverse().join('/')} ${waktu.jam} WIB`,
        `◉ Total hadir : ${totalHadir} orang`,
      ].join('\n');
  return { nama: nm, sudah, totalHadir, tanggal: waktu.tanggal, jam: waktu.jam, teks };
}

// ── 9. #415 Papan informasi event tersemat (persisten, papan.json) ────────

const papanStore = new JsonStore({ file: PAPAN_DB });
const papanDb = /** @type {Record<string, any>} */ (papanStore.load());
const simpanPapan = () => papanStore.write(papanDb);

/** @typedef {{ acara: string, tanggal: string, tempat: string, catatan: string, dipasang: string }} PapanRec */

/**
 * Pasang (atau ganti) papan informasi event yang tersemat di grup — satu
 * papan per grup, set ulang menimpa isi lama.
 * @param {unknown} chatId
 * @param {{ acara?: unknown, tanggal?: unknown, tempat?: unknown, catatan?: unknown }} [p] acara 1-80 karakter; tanggal YYYY-MM-DD; tempat 1-80 karakter; catatan opsional maks 160 karakter.
 * @returns {PapanRec}
 */
export function papanSet(chatId, p = {}) {
  const id = cekChatId(chatId);
  const masukan = p ?? {};
  const acara = cekTeks(masukan.acara, 'Nama acara wajib 1-80 karakter.', 1, 80);
  const tanggal = tanggalValidIso(masukan.tanggal, 'Tanggal acara');
  const tempat = cekTeks(masukan.tempat, 'Tempat acara wajib 1-80 karakter.', 1, 80);
  const catatan = masukan.catatan == null || masukan.catatan === ''
    ? ''
    : cekTeks(masukan.catatan, `Catatan maksimal ${PAPAN_CATATAN_MAKS} karakter.`, 1, PAPAN_CATATAN_MAKS);
  /** @type {PapanRec} */
  const rec = { acara, tanggal, tempat, catatan, dipasang: wibTanggal() };
  papanDb[id] = rec;
  simpanPapan();
  return salin(rec);
}

/**
 * Tampilkan papan informasi event grup dalam teks rapi.
 * @param {unknown} chatId
 * @returns {{ acara: string, tanggal: string, tanggalIndo: string, tempat: string, catatan: string, dipasang: string, teks: string }}
 */
export function papanTampil(chatId) {
  const id = cekChatId(chatId);
  const rec = papanDb[id];
  if (!rec) throw new Error('Belum ada papan informasi event di grup ini. Pasang lewat .papan <acara> — <tanggal> — <tempat>.');
  const teks = [
    '📌 *PAPAN INFORMASI EVENT*',
    `◉ Acara : ${rec.acara}`,
    `◉ Tanggal : ${tanggalIndo(rec.tanggal)}`,
    `◉ Tempat : ${rec.tempat}`,
    ...(rec.catatan ? [`◉ Catatan : ${rec.catatan}`] : []),
    `◉ Terpasang : ${tanggalIndo(rec.dipasang)}`,
  ].join('\n');
  return { ...salin(rec), tanggalIndo: tanggalIndo(rec.tanggal), teks };
}

/**
 * Lepas papan informasi event dari grup.
 * @param {unknown} chatId
 * @returns {{ dihapus: true, acara: string }}
 */
export function papanHapus(chatId) {
  const id = cekChatId(chatId);
  const rec = papanDb[id];
  if (!rec) throw new Error('Tidak ada papan informasi yang bisa dilepas di grup ini.');
  delete papanDb[id];
  simpanPapan();
  return { dihapus: true, acara: rec.acara };
}
