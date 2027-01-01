// Fitur kelola komunitas grup (10 fitur, tanpa jaringan): pencatat prestasi &
// portofolio anggota, papan apresiasi member bulanan, bank kontak penting,
// panduan struktur pengurus, template AD/ART, checklist pembentukan komunitas,
// panduan grup diskusi sehat, pencatat sanksi & teguran, inventaris atribut &
// perlengkapan, dan template kode etik. Fitur persisten dipisah per file
// JsonStore (prestasi.json, apresiasi.json, kontak.json, sanksi.json,
// atribut.json) dengan bentuk { [chatId]: ... }; lima fitur lainnya murni
// generator teks panduan.
// Dipakai command .prestasi / .apresiasi / .kontak / .pengurus / .adart /
// .bentukkomunitas / .grupsehat / .sanksi / .atribut / .kodeetik.

import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { DATA_DIR } from '../paths.js';
import { JsonStore } from '../infrastructure/storage/json-store.js';

const WIB_MS = 7 * 3_600_000;

/** File data prestasi & portofolio anggota. */
export const PRESTASI_DB = path.join(DATA_DIR, 'prestasi.json');
/** File data papan apresiasi bulanan. */
export const APRESIASI_DB = path.join(DATA_DIR, 'apresiasi.json');
/** File data bank kontak penting komunitas. */
export const KONTAK_DB = path.join(DATA_DIR, 'kontak.json');
/** File data sanksi & teguran anggota. */
export const SANKSI_DB = path.join(DATA_DIR, 'sanksi.json');
/** File data inventaris atribut & perlengkapan. */
export const ATRIBUT_DB = path.join(DATA_DIR, 'atribut.json');

/** Batas catatan prestasi per grup. */
export const PRESTASI_MAX = 300;
/** Level prestasi yang dikenali. */
export const PRESTASI_LEVEL = ['kabupaten', 'provinsi', 'nasional', 'internasional'];
/** Batas nominasi per member per periode apresiasi. */
export const APRESIASI_NOMINASI_MAKS = 3;
/** Batas arsip periode apresiasi per grup. */
export const APRESIASI_ARSIP_MAKS = 12;
/** Batas kontak penting per grup. */
export const KONTAK_MAX = 100;
/** Kategori kontak yang dikenali. */
export const KONTAK_KATEGORI = ['kesehatan', 'keamanan', 'darurat', 'jasa', 'lainnya'];
/** Batas catatan sanksi per grup. */
export const SANKSI_MAX = 200;
/** Tingkat sanksi yang dikenali. */
export const SANKSI_TINGKAT = ['teguran', 'peringatan', 'skorsing'];
/** Batas item inventaris per grup. */
export const ATRIBUT_MAX = 150;
/** Kondisi barang yang dikenali. */
export const ATRIBUT_KONDISI = ['baik', 'perlu_reparasi', 'rusak'];
/** Batas jumlah unit per item atribut. */
export const ATRIBUT_JUMLAH_MAKS = 10_000;
/** Batas daftar nilai pada kode etik. */
export const KODE_ETIK_NILAI_MAKS = 8;

const prestasiStore = new JsonStore({ file: PRESTASI_DB });
const apresiasiStore = new JsonStore({ file: APRESIASI_DB });
const kontakStore = new JsonStore({ file: KONTAK_DB });
const sanksiStore = new JsonStore({ file: SANKSI_DB });
const atributStore = new JsonStore({ file: ATRIBUT_DB });

const dbPrestasi = prestasiStore.load();
const dbApresiasi = apresiasiStore.load();
const dbKontak = kontakStore.load();
const dbSanksi = sanksiStore.load();
const dbAtribut = atributStore.load();

const savePrestasi = () => prestasiStore.write(dbPrestasi);
const saveApresiasi = () => apresiasiStore.write(dbApresiasi);
const saveKontak = () => kontakStore.write(dbKontak);
const saveSanksi = () => sanksiStore.write(dbSanksi);
const saveAtribut = () => atributStore.write(dbAtribut);

const NAMA_BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];

/** @type {Record<string, any>} */
const LEVEL_PRESTASI = {
  kabupaten: { label: 'Kabupaten/Kota', ikon: '🟢' },
  provinsi: { label: 'Provinsi', ikon: '🟡' },
  nasional: { label: 'Nasional', ikon: '🔵' },
  internasional: { label: 'Internasional', ikon: '🌍' },
};

/** @type {Record<string, any>} */
const KATEGORI_KONTAK = {
  kesehatan: { label: 'Kesehatan', ikon: '🏥' },
  keamanan: { label: 'Keamanan', ikon: '🛡️' },
  darurat: { label: 'Darurat', ikon: '🚨' },
  jasa: { label: 'Jasa', ikon: '🔧' },
  lainnya: { label: 'Lainnya', ikon: '📌' },
};

/** @type {Record<string, any>} */
const TINGKAT_SANKSI = {
  teguran: { label: 'Teguran lisan', ikon: '⚠️', lanjut: 'Kalau berulang, naik ke peringatan tertulis.' },
  peringatan: { label: 'Peringatan tertulis', ikon: '⛔', lanjut: 'Kalau berulang lagi, naik ke skorsing.' },
  skorsing: { label: 'Skorsing', ikon: '🚫', lanjut: 'Keputusan lanjut (pencabutan/pengucuran) lewat musyawarah pengurus.' },
};

/** @type {Record<string, any>} */
const KONDISI_ATRIBUT = {
  baik: { label: 'Baik', ikon: '✅' },
  perlu_reparasi: { label: 'Perlu reparasi', ikon: '🛠️' },
  rusak: { label: 'Rusak', ikon: '❌' },
};

// ── helper umum ─────────────────────────────────────────────────────────────

/** @param {unknown} chatId @returns {string} */
function cekChatId(chatId) {
  const id = String(chatId ?? '').trim();
  if (!id) throw new Error('chatId wajib diisi.');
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

/** @param {unknown} teks @returns {string} huruf kecil tanpa tanda baca */
function norm(teks) {
  return String(teks ?? '').toLowerCase().replace(/[^a-z0-9]+/g, '');
}

/** @param {unknown} nilai @returns {string} huruf kecil, spasi dirapikan */
function kecil(nilai) {
  return String(nilai ?? '').trim().toLowerCase();
}

/** Pilih satu nilai dari daftar pilihan; menerima beda spasi/strip/kapital. @param {unknown} nilai @param {string} nama @param {string[]} pilihan @returns {string} */
function pilih(nilai, nama, pilihan) {
  const k = norm(nilai);
  const cocok = pilihan.find((p) => norm(p) === k);
  if (!k || !cocok) throw new Error(`${nama} harus salah satu dari: ${pilihan.join(', ')}.`);
  return cocok;
}

/** Tanggal WIB (UTC+7) hari ini dalam format YYYY-MM-DD. @param {number} [now] @returns {string} */
function wibTanggal(now = Date.now()) {
  return new Date(Number(now) + WIB_MS).toISOString().slice(0, 10);
}

/** Validasi tanggal 'YYYY-MM-DD' — harus tanggal kalender sungguhan. @param {unknown} iso @param {string} nama @returns {string} */
function tanggalValidIso(iso, nama) {
  const s = String(iso ?? '').trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) throw new Error(`${nama} harus format YYYY-MM-DD, contoh 2026-05-10.`);
  const t = Date.parse(`${s}T00:00:00Z`);
  if (!Number.isFinite(t) || new Date(t).toISOString().slice(0, 10) !== s) throw new Error(`${nama} tidak valid: ${s} bukan tanggal nyata.`);
  return s;
}

/** Validasi bulan 'YYYY-MM'. @param {unknown} v @returns {string} */
function bulanValid(v) {
  const s = String(v ?? '').trim();
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(s)) throw new Error('Bulan wajib format YYYY-MM (01-12), contoh 2026-01.');
  return s;
}

/** Validasi nomor telepon: 5-20 digit, boleh diawali + dan dipisah spasi/strip. @param {unknown} v @returns {string} */
function nomorTeleponValid(v) {
  const s = String(v ?? '').trim();
  const padat = s.replace(/[\s-]/g, '');
  if (!/^\+?\d{5,20}$/.test(padat)) throw new Error('Nomor wajib 5-20 digit (boleh diawali +, dipisah spasi/strip).');
  return s;
}

/** '2026-01' → 'Januari 2026'. @param {string} ym @returns {string} */
function bulanIndo(ym) {
  const [y, b] = String(ym).split('-').map(Number);
  if (!y || !b || b < 1 || b > 12) return String(ym);
  return `${NAMA_BULAN[b - 1]} ${y}`;
}

/** '2026-01-17' → '17 Januari 2026'. @param {string} iso @returns {string} */
function tanggalIndo(iso) {
  const [t, b, h] = String(iso).split('-').map(Number);
  if (!t || !b || !h || b < 1 || b > 12) return String(iso);
  return `${h} ${NAMA_BULAN[b - 1]} ${t}`;
}

/** Salin dalam (JSON) supaya pemanggil tidak memegang referensi db. @param {unknown} x @returns {any} */
function salin(x) {
  return JSON.parse(JSON.stringify(x));
}

/** Daftar item grup; dibuat bila belum ada/bukan array. @param {any} db @param {unknown} chatId @returns {any[]} */
function daftar(db, chatId) {
  const cid = cekChatId(chatId);
  if (!Array.isArray(db[cid])) db[cid] = [];
  return db[cid];
}

/** Id unik pendek untuk satu daftar. @param {any[]} items @param {string} prefix @param {number} len @returns {string} */
function unikId(items, prefix, len) {
  const ada = new Set(items.map((r) => r.id));
  let id = `${prefix}-${randomUUID().slice(0, len)}`;
  while (ada.has(id)) id = `${prefix}-${randomUUID().slice(0, len)}`;
  return id;
}

/** Cari index record berdasarkan id atau lempar error Indonesia. @param {any[]} items @param {unknown} id @param {string} label @returns {number} */
function idxAtauError(items, id, label) {
  const kunci = String(id ?? '').trim();
  const idx = items.findIndex((r) => r.id === kunci);
  if (idx < 0) throw new Error(`${label} dengan id '${kunci}' tidak ditemukan. Lihat daftar untuk id yang benar.`);
  return idx;
}

// ── 1. #593 pencatat prestasi & portofolio anggota ──────────────────────────

/**
 * Catat satu prestasi/portofolio anggota grup (id 'prs-xxx', maks 300/grup).
 * @param {unknown} chatId
 * @param {{ nama?: unknown, prestasi?: unknown, tahun?: unknown, level?: unknown }} [p]
 * @returns {{ id: string, nama: string, prestasi: string, tahun: number|null, level: string, levelLabel: string, tanggal: string, teks: string }}
 */
export function prestasiTambah(chatId, p = {}) {
  const data = p ?? {};
  const nama = teks(data.nama, 'Nama anggota wajib 1-40 karakter.', 1, 40);
  const prestasi = teks(data.prestasi, 'Prestasi wajib 3-120 karakter.', 3, 120);
  const level = pilih(data.level, 'Level prestasi', PRESTASI_LEVEL);
  const tahun = data.tahun == null || data.tahun === ''
    ? null
    : angkaInt(data.tahun, 'Tahun harus angka 1980-2100.', 1980, 2100);
  const list = daftar(dbPrestasi, chatId);
  if (list.length >= PRESTASI_MAX) {
    throw new Error(`Kapasitas prestasi grup penuh (${PRESTASI_MAX} catatan). Hapus yang lama dengan .prestasi hapus <id>.`);
  }
  /** @type {any} */
  const rec = { id: unikId(list, 'prs', 5), nama, prestasi, tahun, level, tanggal: wibTanggal() };
  list.push(rec);
  savePrestasi();
  return {
    ...salin(rec),
    levelLabel: LEVEL_PRESTASI[level].label,
    teks: [
      '🏆 *Prestasi Tercatat*',
      `◉ Anggota : ${nama}`,
      `◉ Prestasi : ${prestasi}`,
      `◉ Level : ${LEVEL_PRESTASI[level].label}`,
      `◉ Tahun : ${tahun ?? '—'}`,
      `◉ Id : \`${rec.id}\` (simpan untuk hapus)`,
    ].join('\n'),
  };
}

/**
 * Daftar prestasi grup; bisa disaring per nama anggota (tidak peka huruf besar).
 * @param {unknown} chatId
 * @param {unknown} [nama]
 * @returns {{ filter: string|null, total: number, terfilter: number, items: any[], teks: string }}
 */
export function prestasiList(chatId, nama = '') {
  const list = daftar(dbPrestasi, chatId);
  const f = kecil(nama);
  const items = (f ? list.filter((r) => kecil(r.nama).includes(f)) : list).map((r) => ({ ...salin(r), levelLabel: LEVEL_PRESTASI[r.level]?.label ?? r.level }));
  const baris = [`🏆 *Prestasi Komunitas${f ? ` — ${String(nama).trim()}` : ''}*`];
  if (!items.length) baris.push(f ? `◉ Tidak ada prestasi untuk nama "${String(nama).trim()}".` : '◉ (belum ada prestasi tercatat)');
  else for (const r of items) {
    baris.push(`◉ ${LEVEL_PRESTASI[r.level]?.ikon ?? '•'} *${r.nama}* — ${r.prestasi} (${r.levelLabel}${r.tahun ? ` ${r.tahun}` : ''}) \`${r.id}\``);
  }
  return { filter: f || null, total: list.length, terfilter: items.length, items, teks: baris.join('\n') };
}

/**
 * Rekap prestasi grup: total, jumlah anggota, rincian per level, top anggota.
 * @param {unknown} chatId
 * @returns {{ total: number, anggota: number, perLevel: Record<string, number>, top: Array<{ nama: string, jumlah: number }>, teks: string }}
 */
export function prestasiRekap(chatId) {
  const list = daftar(dbPrestasi, chatId);
  const perLevel = {};
  for (const lv of PRESTASI_LEVEL) perLevel[lv] = 0;
  const perNama = {};
  for (const r of list) {
    perLevel[r.level] = (perLevel[r.level] ?? 0) + 1;
    perNama[r.nama] = (perNama[r.nama] ?? 0) + 1;
  }
  const top = Object.entries(perNama)
    .map(([nama, jumlah]) => ({ nama, jumlah }))
    .sort((a, b) => b.jumlah - a.jumlah || a.nama.localeCompare(b.nama))
    .slice(0, 3);
  const teksJadi = [
    '🏆 *Rekap Prestasi Komunitas*',
    `◉ Total : ${list.length} prestasi dari ${Object.keys(perNama).length} anggota`,
    ...PRESTASI_LEVEL.map((lv) => `◉ ${LEVEL_PRESTASI[lv].label} : ${perLevel[lv] ?? 0}`),
    '',
    '👤 *Paling berprestasi*',
    ...(top.length ? top.map((t) => `◉ ${t.nama} — ${t.jumlah} prestasi`) : ['◉ (belum ada data)']),
  ].join('\n');
  return { total: list.length, anggota: Object.keys(perNama).length, perLevel, top, teks: teksJadi };
}

/**
 * Hapus satu catatan prestasi berdasarkan id.
 * @param {unknown} chatId
 * @param {unknown} id
 * @returns {{ id: string, dihapus: any, sisa: number, teks: string }}
 */
export function prestasiHapus(chatId, id) {
  const list = daftar(dbPrestasi, chatId);
  const idx = idxAtauError(list, id, 'Catatan prestasi');
  const [dihapus] = list.splice(idx, 1);
  savePrestasi();
  return {
    id: dihapus.id,
    dihapus: salin(dihapus),
    sisa: list.length,
    teks: `🗑️ *Prestasi Dihapus*\n◉ \`${dihapus.id}\` — ${dihapus.nama}: ${dihapus.prestasi}\n◉ Sisa catatan : ${list.length}`,
  };
}

// ── 2. #594 papan apresiasi member bulanan ──────────────────────────────────

/** @typedef {{ bulan: string, ketua: string, status: 'aktif'|'tutup', nominasi: Record<string, { nama: string, alasan: string[] }>, dibuat: string, ditutup: string|null, pemenang?: string[]|null }} PeriodeApresiasi */

/** Ruang data apresiasi grup: { periode, arsip }. @param {unknown} chatId @returns {any} */
function ruangApresiasi(chatId) {
  const cid = cekChatId(chatId);
  if (typeof dbApresiasi[cid] !== 'object' || dbApresiasi[cid] === null || Array.isArray(dbApresiasi[cid])) {
    dbApresiasi[cid] = { periode: null, arsip: [] };
  }
  if (!Array.isArray(dbApresiasi[cid].arsip)) dbApresiasi[cid].arsip = [];
  return dbApresiasi[cid];
}

/** Hitung rekap nominasi satu periode. @param {any} periode @returns {{ totalNama: number, totalNominasi: number, perNama: Array<{ nama: string, jumlah: number }> }} */
function hitungApresiasi(periode) {
  const perNama = Object.values(periode.nominasi ?? {})
    .map((e) => ({ nama: e.nama, jumlah: e.alasan.length }))
    .sort((a, b) => b.jumlah - a.jumlah || a.nama.localeCompare(b.nama));
  return { totalNama: perNama.length, totalNominasi: perNama.reduce((t, p) => t + p.jumlah, 0), perNama };
}

/** Papan apresiasi siap posting. @param {any} papan @returns {string} */
function formatPapan(papan) {
  const baris = [
    `👏 *Papan Apresiasi Member — ${bulanIndo(papan.bulan)}*`,
    `◉ Ketua periode : ${papan.ketua || '—'}`,
    `◉ Total nominasi : ${papan.totalNominasi} dari ${papan.totalNama} member`,
  ];
  if (!papan.pemenang?.length) {
    baris.push('', '◉ (belum ada nominasi — periode ditutup tanpa pemenang)');
    return baris.join('\n');
  }
  baris.push('');
  baris.push(papan.pemenang.length > 1
    ? `🥇 *Pemenang (seri): ${papan.pemenang.join(' & ')}*`
    : `🥇 *Pemenang: ${papan.pemenang[0]}*`);
  for (const nm of papan.pemenang) {
    const alasan = papan.alasanPemenang?.[nm] ?? [];
    if (alasan.length) baris.push(`◉ Alasan ${nm}:`, ...alasan.map((a) => `   ◦ "${a}"`));
  }
  return baris.join('\n');
}

/**
 * Buka/atur periode apresiasi bulanan (satu periode aktif per grup). Bila
 * periode aktif sudah ada dengan bulan sama, ketua diperbarui tanpa reset data.
 * @param {unknown} chatId
 * @param {{ bulan?: unknown, ketua?: unknown }} [p]
 * @returns {{ bulan: string, ketua: string, status: 'aktif', diperbarui: boolean, totalNama: number, totalNominasi: number, teks: string }}
 */
export function apresiasiSet(chatId, p = {}) {
  const data = p ?? {};
  const bulan = bulanValid(data.bulan);
  const ketua = data.ketua == null || data.ketua === '' ? '' : teks(data.ketua, 'Nama ketua wajib 1-40 karakter.', 1, 40);
  const r = ruangApresiasi(chatId);
  let diperbarui = false;
  if (r.periode && r.periode.status === 'aktif') {
    if (r.periode.bulan !== bulan) {
      throw new Error(`Masih ada periode apresiasi aktif (${bulanIndo(r.periode.bulan)}). Tutup dulu dengan .apresiasi tutup.`);
    }
    if (ketua) r.periode.ketua = ketua;
    diperbarui = true;
  } else {
    r.periode = { bulan, ketua, status: 'aktif', nominasi: {}, dibuat: wibTanggal(), ditutup: null };
  }
  saveApresiasi();
  const h = hitungApresiasi(r.periode);
  const teksJadi = [
    `👏 *Apresiasi Member — ${bulanIndo(r.periode.bulan)}*`,
    `◉ Status : periode aktif${diperbarui ? ' (diperbarui)' : ''}`,
    `◉ Ketua : ${r.periode.ketua || '—'}`,
    `◉ Nominasi : ${h.totalNominasi} dari ${h.totalNama} member`,
    `◉ Nominasi lewat .apresiasi <nama> | <alasan>`,
  ].join('\n');
  return { bulan: r.periode.bulan, ketua: r.periode.ketua, status: 'aktif', diperbarui, totalNama: h.totalNama, totalNominasi: h.totalNominasi, teks: teksJadi };
}

/**
 * Tambah satu nominasi untuk anggota pada periode aktif (maks 3 per member).
 * @param {unknown} chatId
 * @param {unknown} nama
 * @param {unknown} alasan
 * @returns {{ bulan: string, nama: string, jumlah: number, maks: number, totalNama: number, totalNominasi: number, teks: string }}
 */
export function apresiasiNominasi(chatId, nama, alasan) {
  const r = ruangApresiasi(chatId);
  if (!r.periode || r.periode.status !== 'aktif') {
    throw new Error('Tidak ada periode apresiasi aktif. Buka dulu dengan .apresiasi buka <YYYY-MM>.');
  }
  const nm = teks(nama, 'Nama anggota yang dinominasikan wajib 1-40 karakter.', 1, 40);
  const als = teks(alasan, 'Alasan nominasi wajib 3-200 karakter.', 3, 200);
  const kunci = kecil(nm);
  if (!r.periode.nominasi[kunci]) r.periode.nominasi[kunci] = { nama: nm, alasan: [] };
  const entri = r.periode.nominasi[kunci];
  if (entri.alasan.length >= APRESIASI_NOMINASI_MAKS) {
    throw new Error(`"${entri.nama}" sudah ${APRESIASI_NOMINASI_MAKS} nominasi di periode ini (maks ${APRESIASI_NOMINASI_MAKS}).`);
  }
  entri.alasan.push(als);
  saveApresiasi();
  const h = hitungApresiasi(r.periode);
  return {
    bulan: r.periode.bulan,
    nama: entri.nama,
    jumlah: entri.alasan.length,
    maks: APRESIASI_NOMINASI_MAKS,
    totalNama: h.totalNama,
    totalNominasi: h.totalNominasi,
    teks: [
      `👏 *Nominasi Masuk — ${bulanIndo(r.periode.bulan)}*`,
      `◉ ${entri.nama} — nominasi ke-${entri.alasan.length}/${APRESIASI_NOMINASI_MAKS}`,
      `◉ Alasan : "${als}"`,
    ].join('\n'),
  };
}

/**
 * Tutup periode aktif: tentukan pemenang (nominasi terbanyak; seri = semua
 * pemenang), arsipkan periode, dan kembalikan papan teks siap posting.
 * @param {unknown} chatId
 * @returns {{ bulan: string, ketua: string, status: 'tutup', pemenang: string[]|null, jumlahPemenang: number, totalNama: number, totalNominasi: number, perNama: Array<{ nama: string, jumlah: number }>, alasanPemenang: Record<string, string[]>, teks: string }}
 */
export function apresiasiTutup(chatId) {
  const r = ruangApresiasi(chatId);
  if (!r.periode || r.periode.status !== 'aktif') {
    throw new Error('Tidak ada periode apresiasi aktif untuk ditutup.');
  }
  const periode = r.periode;
  periode.status = 'tutup';
  periode.ditutup = wibTanggal();
  const h = hitungApresiasi(periode);
  const tertinggi = h.perNama[0]?.jumlah ?? 0;
  const pemenang = tertinggi > 0 ? h.perNama.filter((p) => p.jumlah === tertinggi).map((p) => p.nama) : null;
  const alasanPemenang = {};
  for (const nm of pemenang ?? []) {
    const entri = periode.nominasi[kecil(nm)];
    if (entri) alasanPemenang[nm] = [...entri.alasan];
  }
  r.arsip.unshift({ ...salin(periode), pemenang });
  if (r.arsip.length > APRESIASI_ARSIP_MAKS) r.arsip.length = APRESIASI_ARSIP_MAKS;
  r.periode = null;
  saveApresiasi();
  const teksJadi = formatPapan({ bulan: periode.bulan, ketua: periode.ketua, totalNama: h.totalNama, totalNominasi: h.totalNominasi, pemenang, alasanPemenang });
  return { bulan: periode.bulan, ketua: periode.ketua, status: 'tutup', pemenang, jumlahPemenang: pemenang ? pemenang.length : 0, totalNama: h.totalNama, totalNominasi: h.totalNominasi, perNama: h.perNama, alasanPemenang, teks: teksJadi };
}

/**
 * Status apresiasi grup: periode aktif, atau arsip periode terakhir.
 * @param {unknown} chatId
 * @returns {{ status: 'tidak_ada'|'aktif'|'tutup', bulan: string|null, ketua: string|null, totalNama: number, totalNominasi: number, perNama: Array<{ nama: string, jumlah: number }>, pemenang: string[]|null, teks: string }}
 */
export function apresiasiStatus(chatId) {
  const r = ruangApresiasi(chatId);
  if (r.periode && r.periode.status === 'aktif') {
    const h = hitungApresiasi(r.periode);
    const teksJadi = [
      `👏 *Apresiasi Member — ${bulanIndo(r.periode.bulan)}*`,
      '◉ Status : periode aktif (tutup dengan .apresiasi tutup)',
      `◉ Ketua : ${r.periode.ketua || '—'}`,
      `◉ Nominasi : ${h.totalNominasi} dari ${h.totalNama} member`,
      ...(h.perNama.length ? h.perNama.map((p) => `◉ ${p.nama} — ${p.jumlah} nominasi`) : ['◉ (belum ada nominasi)']),
    ].join('\n');
    return { status: 'aktif', bulan: r.periode.bulan, ketua: r.periode.ketua, totalNama: h.totalNama, totalNominasi: h.totalNominasi, perNama: h.perNama, pemenang: null, teks: teksJadi };
  }
  const terakhir = r.arsip[0] ?? null;
  if (!terakhir) {
    return {
      status: 'tidak_ada', bulan: null, ketua: null, totalNama: 0, totalNominasi: 0, perNama: [], pemenang: null,
      teks: '👏 *Apresiasi Member*\n◉ Belum ada periode apresiasi. Mulai dengan .apresiasi buka 2026-01',
    };
  }
  const h = hitungApresiasi(terakhir);
  const teksJadi = formatPapan({
    bulan: terakhir.bulan, ketua: terakhir.ketua, totalNama: h.totalNama, totalNominasi: h.totalNominasi,
    pemenang: terakhir.pemenang ?? null, alasanPemenang: Object.fromEntries(
      (terakhir.pemenang ?? []).map((nm) => [nm, terakhir.nominasi?.[kecil(nm)]?.alasan ?? []]),
    ),
  });
  return { status: 'tutup', bulan: terakhir.bulan, ketua: terakhir.ketua, totalNama: h.totalNama, totalNominasi: h.totalNominasi, perNama: h.perNama, pemenang: terakhir.pemenang ?? null, teks: teksJadi };
}

// ── 3. #595 bank kontak penting komunitas ───────────────────────────────────

/**
 * Tambah kontak penting komunitas (id 'ktk-xxx', maks 100/grup).
 * @param {unknown} chatId
 * @param {{ nama?: unknown, kategori?: unknown, nomor?: unknown, catatan?: unknown }} [p]
 * @returns {{ id: string, nama: string, kategori: string, kategoriLabel: string, nomor: string, catatan: string, tanggal: string, teks: string }}
 */
export function kontakTambah(chatId, p = {}) {
  const data = p ?? {};
  const nama = teks(data.nama, 'Nama kontak wajib 1-50 karakter.', 1, 50);
  const kategori = pilih(data.kategori, 'Kategori kontak', KONTAK_KATEGORI);
  const nomor = nomorTeleponValid(data.nomor);
  const catatan = data.catatan == null || data.catatan === '' ? '' : teks(data.catatan, 'Catatan maksimal 80 karakter.', 1, 80);
  const list = daftar(dbKontak, chatId);
  if (list.length >= KONTAK_MAX) {
    throw new Error(`Kapasitas kontak grup penuh (${KONTAK_MAX} kontak). Hapus dengan .kontak hapus <id>.`);
  }
  /** @type {any} */
  const rec = { id: unikId(list, 'ktk', 5), nama, kategori, nomor, catatan, tanggal: wibTanggal() };
  list.push(rec);
  saveKontak();
  return {
    ...salin(rec),
    kategoriLabel: KATEGORI_KONTAK[kategori].label,
    teks: [
      '📇 *Kontak Tersimpan*',
      `◉ ${KATEGORI_KONTAK[kategori].ikon} *${nama}* (${KATEGORI_KONTAK[kategori].label})`,
      `◉ Nomor : ${nomor}`,
      ...(catatan ? [`◉ Catatan : ${catatan}`] : []),
      `◉ Id : \`${rec.id}\` (simpan untuk hapus)`,
    ].join('\n'),
  };
}

/**
 * Cari kontak berdasarkan nama atau kategori (potongan kata, tidak peka kapital).
 * Kata kosong mengembalikan semua kontak.
 * @param {unknown} chatId
 * @param {unknown} [kata]
 * @returns {{ kata: string, total: number, terfilter: number, items: any[], teks: string }}
 */
export function kontakCari(chatId, kata = '') {
  const list = daftar(dbKontak, chatId);
  const kNama = kecil(kata);
  const kKategori = norm(kata);
  const items = (kNama
    ? list.filter((r) => kecil(r.nama).includes(kNama) || norm(r.kategori).includes(kKategori))
    : list
  ).map((r) => ({ ...salin(r), kategoriLabel: KATEGORI_KONTAK[r.kategori]?.label ?? r.kategori }));
  const baris = [`📇 *Kontak Penting${kNama ? ` — "${String(kata).trim()}"` : ''}*`];
  if (!items.length) baris.push('◉ (tidak ada kontak yang cocok)');
  else for (const r of items) {
    baris.push(`◉ ${KATEGORI_KONTAK[r.kategori]?.ikon ?? '•'} *${r.nama}* — ${r.kategoriLabel} — ${r.nomor}${r.catatan ? ` (${r.catatan})` : ''} \`${r.id}\``);
  }
  return { kata: kecil(kata), total: list.length, terfilter: items.length, items, teks: baris.join('\n') };
}

/**
 * Hapus satu kontak berdasarkan id.
 * @param {unknown} chatId
 * @param {unknown} id
 * @returns {{ id: string, dihapus: any, sisa: number, teks: string }}
 */
export function kontakHapus(chatId, id) {
  const list = daftar(dbKontak, chatId);
  const idx = idxAtauError(list, id, 'Kontak');
  const [dihapus] = list.splice(idx, 1);
  saveKontak();
  return {
    id: dihapus.id,
    dihapus: salin(dihapus),
    sisa: list.length,
    teks: `🗑️ *Kontak Dihapus*\n◉ ${dihapus.nama} — ${dihapus.nomor}\n◉ Sisa kontak : ${list.length}`,
  };
}

/**
 * Daftar kontak kategori darurat & kesehatan saja — siap ditempel di grup.
 * @param {unknown} chatId
 * @returns {{ total: number, items: any[], teks: string }}
 */
export function kontakDarurat(chatId) {
  const list = daftar(dbKontak, chatId);
  const items = list
    .filter((r) => r.kategori === 'darurat' || r.kategori === 'kesehatan')
    .map((r) => ({ ...salin(r), kategoriLabel: KATEGORI_KONTAK[r.kategori]?.label ?? r.kategori }));
  const baris = ['🚨 *Kontak Darurat & Kesehatan*'];
  if (!items.length) baris.push('◉ (belum ada kontak darurat/kesehatan — tambah dengan .kontak tambah)');
  else for (const r of items) {
    baris.push(`◉ ${KATEGORI_KONTAK[r.kategori]?.ikon ?? '•'} *${r.nama}* — ${r.nomor}${r.catatan ? ` (${r.catatan})` : ''}`);
  }
  return { total: items.length, items, teks: baris.join('\n') };
}

// ── 4. #596 panduan struktur pengurus komunitas ─────────────────────────────

/** Jenis komunitas yang punya template struktur pengurus. */
export const PENGURUS_JENIS = ['karang_taruna', 'rt', 'masjid', 'sekolah', 'umkm'];

/** @type {Array<{ pos: string, tugas: string[] }>} */
const POS_INTI = [
  { pos: 'Ketua', tugas: [
    'Memimpin rapat & musyawarah, mengawal keputusan sampai dieksekusi',
    'Penanggung jawab akhir seluruh program dan nama komunitas',
    'Mewakili komunitas ke pihak luar (kelurahan, sponsor, komunitas lain)',
  ] },
  { pos: 'Wakil Ketua', tugas: [
    'Menggantikan ketua saat berhalangan dan mengawal program harian',
    'Mengoordinasikan seksi-seksi agar jadwal kegiatan tidak tabrakan',
  ] },
  { pos: 'Sekretaris', tugas: [
    'Menyimpan dokumen, data anggota, dan notulen setiap rapat',
    'Menangani surat-menyurat dan pengumuman resmi',
  ] },
  { pos: 'Bendahara', tugas: [
    'Mengelola kas: catat setiap masuk-keluar, simpan bukti',
    'Menyusun laporan keuangan rutin dan membukanya ke anggota',
    'Menagih iuran dengan santun dan tertib',
  ] },
];

/** @type {Record<string, any>} */
const BANK_PENGURUS = {
  karang_taruna: {
    label: 'Karang Taruna',
    seksi: [
      { pos: 'Seksi Kegiatan & Olahraga', tugas: ['Menyusun jadwal latihan, turnamen, dan event tahunan', 'Mengurus lapangan, peralatan, dan wasit'] },
      { pos: 'Seksi Sosial & Lingkungan', tugas: ['Menggerakkan kerja bakti, jumat bersih, dan aksi sosial'] },
    ],
    rapat: ['Rapat rutin 1× sebulan, malam hari supaya anggota yang bekerja bisa hadir', 'Evaluasi besar akhir tahun: program, kas, dan pemilihan pengurus baru'],
  },
  rt: {
    label: 'Rukun Tetangga (RT)',
    seksi: [
      { pos: 'Seksi Keamanan & Ketertiban', tugas: ['Menyusun jadwal ronda dan berkoordinasi dengan Linmas/polisi lingkungan'] },
      { pos: 'Seksi Sosial & Kerohanian', tugas: ['Mengurus tahlilan, pengajian, dan santunan warga sakit/duka'] },
      { pos: 'Seksi Kebersihan & Infrastruktur', tugas: ['Mengatur kerja bakti dan meneruskan laporan kerusakan jalan/drainase ke kelurahan'] },
    ],
    rapat: ['Rapat warga 1-2× sebulan; undangan tersebar minimal 3 hari sebelumnya', 'Rapat khusus (iuran, pembangunan) saat ada agenda, dengan notulen tertulis'],
  },
  masjid: {
    label: 'Dewan Kemakmuran Masjid (DKM)',
    seksi: [
      { pos: 'Seksi Ibadah', tugas: ['Mengatur imam, khatib, dan jadwal kajian rutin'] },
      { pos: 'Seksi Remaja (RISMA)', tugas: ['Membina anak-anak & remaja: TPQ, kegiatan malam minggu, olahraga'] },
      { pos: 'Seksi Pembangunan & Perawatan', tugas: ['Mengurus renovasi, kebersihan masjid, dan donasi pembangunan'] },
    ],
    rapat: ['Rapat ringkas pengurus inti mingguan, rapat besar sebulan sekali', 'Laporan kas dibacakan setiap rapat besar, walau jumlahnya kecil'],
  },
  sekolah: {
    label: 'Organisasi Sekolah (OSIS/Komunitas Siswa)',
    seksi: [
      { pos: 'Seksi Acara & Ekstrakurikuler', tugas: ['Menyelenggarakan MPLS, class meeting, pentas seni, dan lomba'] },
      { pos: 'Seksi Media & Publikasi', tugas: ['Mengelola mading, dokumentasi, dan media sosial sekolah'] },
    ],
    rapat: ['Rapat mingguan bersama pembina (guru) supaya program sinkron dengan sekolah', 'Proposal kegiatan disetujui pembina sebelum dieksekusi'],
  },
  umkm: {
    label: 'Komunitas UMKM',
    seksi: [
      { pos: 'Seksi Pelatihan & Kelas', tugas: ['Mengadakan kelas rutin: pemasaran, keuangan, legalitas (NIB, halal, PIRT)'] },
      { pos: 'Seksi Bazar & Kolaborasi', tugas: ['Mengurus booth bazar, kemitraan, dan kurasi produk anggota'] },
    ],
    rapat: ['Pertemuan 1× sebulan dengan tema spesifik, bukan sekadar silaturahmi', 'Sesi berbagi kendala bisnis: tiap anggota boleh bawa satu masalah nyata'],
  },
};

/**
 * Panduan struktur pengurus per jenis komunitas: pos inti, tugas tiap pos,
 * seksi tambahan, dan saran rapat rutin.
 * @param {unknown} [jenis]
 * @returns {{ jenis: string, label: string, pos: Array<{ pos: string, tugas: string[] }>, rapat: string[], teks: string }}
 */
export function strukturPengurusPanduan(jenis = 'karang_taruna') {
  const kunci = pilih(jenis, 'Jenis komunitas', PENGURUS_JENIS);
  const bank = BANK_PENGURUS[kunci];
  const pos = [...POS_INTI, ...bank.seksi].map((p) => ({ pos: p.pos, tugas: [...p.tugas] }));
  const teksJadi = [
    `🏛️ *Struktur Pengurus — ${bank.label}*`,
    '',
    ...pos.map((p) => [`◉ *${p.pos}*`, ...p.tugas.map((t) => `   ◦ ${t}`)]).flat(),
    '',
    '💬 *Saran rapat rutin*',
    ...bank.rapat.map((r) => `◉ ${r}`),
    '',
    '_Satu orang boleh memegang dua pos saat pengurus masih kecil; pisahkan begitu anggota bertambah._',
  ].join('\n');
  return { jenis: kunci, label: bank.label, pos, rapat: [...bank.rapat], teks: teksJadi };
}

// ── 5. #597 template AD/ART sederhana ───────────────────────────────────────

const DISCLAIMER_ADART = '⚠️ _Draf ini penyederhanaan untuk komunitas kecil — sesuaikan dengan kebutuhan musyawarah anggota serta peraturan & hukum setempat (untuk ormas, cek pendaftaran Kesbangpol)._';

/**
 * Buat draf Anggaran Dasar & Anggaran Rumah Tangga ringkas siap dirapikan
 * dalam musyawarah. Tanggal berdiri kosong memakai tanggal WIB hari ini.
 * @param {{ namaKomunitas?: unknown, bidang?: unknown, tanggalBerdiri?: unknown }} [p]
 * @returns {{ namaKomunitas: string, bidang: string, tanggalBerdiri: string, tanggalBerdiriIndo: string, pasalAd: number, pasalArt: number, disclaimer: string, teks: string }}
 */
export function adartBuat(p = {}) {
  const data = p ?? {};
  const nama = teks(data.namaKomunitas, 'Nama komunitas wajib 3-60 karakter.', 3, 60);
  const bidang = data.bidang == null || data.bidang === '' ? 'sosial & kemasyarakatan' : teks(data.bidang, 'Bidang kegiatan wajib 3-60 karakter.', 3, 60);
  const berdiri = data.tanggalBerdiri == null || data.tanggalBerdiri === '' ? wibTanggal() : tanggalValidIso(data.tanggalBerdiri, 'Tanggal berdiri');
  const indo = tanggalIndo(berdiri);
  const pasal = (no, judul, isi) => ['', `*Pasal ${no} — ${judul}*`, ...isi.map((b) => `◉ ${b}`)];
  const teksJadi = [
    `📜 *AD/ART — ${nama}*`,
    `Draf sederhana, siap dirapikan dalam musyawarah. Bidang: ${bidang}. Berdiri: ${indo}.`,
    '',
    '═══ *ANGGARAN DASAR* ═══',
    ...pasal(1, 'Nama & Kedudukan', [
      `Organisasi bernama ${nama}, bergerak di bidang ${bidang}.`,
      `Berdiri pada ${indo}, berkedudukan di tempat kegiatan rutin anggota.`,
    ]),
    ...pasal(2, 'Tujuan', [
      `Menjadi wadah kegiatan & aspirasi anggota di bidang ${bidang}.`,
      'Mengembangkan keterampilan, potensi, dan kepedulian sosial anggota.',
      'Mempererat silaturahmi dan semangat gotong royong antar anggota.',
    ]),
    ...pasal(3, 'Keanggotaan', [
      'Anggota adalah warga yang mendaftar dan disetujui pengurus.',
      'Hak: ikut seluruh kegiatan, bersuara, dan memilih dalam musyawarah.',
      'Kewajiban: taat AD/ART, menjaga nama baik komunitas, membayar iuran sesuai kesepakatan.',
    ]),
    ...pasal(4, 'Pengurus', [
      'Pengurus dipilih lewat musyawarah/mufakat atau voting suara terbanyak.',
      'Masa bakti 1-2 tahun dan dapat dipilih kembali.',
      'Susunan minimal: ketua, wakil ketua, sekretaris, bendahara, dan seksi kegiatan.',
    ]),
    ...pasal(5, 'Musyawarah & Keputusan', [
      'Rapat rutin diselenggarakan sekurang-kurangnya sekali sebulan.',
      'Keputusan sah lewat musyawarah mufakat; bila tidak tercapai, diputus voting suara terbanyak.',
      'Ketua memimpin rapat, sekretaris mencatat notulen.',
    ]),
    ...pasal(6, 'Perubahan & Pembubaran', [
      'AD/ART dapat diubah lewat musyawarah anggota dengan kehadiran minimal 2/3.',
      'Pembubaran hanya lewat rapat khusus dan keputusan mayoritas anggota.',
      'Sisa kas saat pembubaran ditentukan lewat musyawarah.',
    ]),
    '',
    '═══ *ANGGARAN RUMAH TANGGA* ═══',
    ...pasal(1, 'Keanggotaan', [
      'Pendaftaran anggota baru disetujui pengurus lalu diumumkan di grup.',
      'Anggota yang keluar menyampaikan alasan ke pengurus.',
      'Pengucuran anggota hanya setelah proses: teguran → peringatan → musyawarah.',
    ]),
    ...pasal(2, 'Pengurus', [
      'Pembagian tugas pengurus ditulis dan diketahui semua anggota.',
      'Rapat pengurus dilaksanakan sekali sebulan.',
      'Pengurus absen rapat 3× tanpa kabar dianggap mengundurkan diri.',
    ]),
    ...pasal(3, 'Kas & Iuran', [
      'Iuran bulanan besarnya sesuai kesepakatan musyawarah.',
      'Setiap kas masuk-keluar dicatat dan disimpan buktinya.',
      'Laporan kas dibacakan tiap rapat; pengeluaran di atas batas kesepakatan butuh persetujuan musyawarah.',
    ]),
    ...pasal(4, 'Kegiatan', [
      'Kegiatan disusun dengan jadwal, tempat, dan penanggung jawab yang jelas.',
      'Setelah kegiatan, dokumentasi dan laporan singkat dibagikan ke grup.',
    ]),
    ...pasal(5, 'Musyawarah', [
      'Rapat dibuka ketua dan ditutup dengan doa.',
      'Notulen dibagikan paling lambat 3 hari setelah rapat.',
    ]),
    '',
    DISCLAIMER_ADART,
  ].join('\n');
  return { namaKomunitas: nama, bidang, tanggalBerdiri: berdiri, tanggalBerdiriIndo: indo, pasalAd: 6, pasalArt: 5, disclaimer: DISCLAIMER_ADART, teks: teksJadi };
}

// ── 6. #598 checklist pembentukan komunitas ─────────────────────────────────

/** Tahap checklist pembentukan komunitas. */
export const BENTUK_TAHAP = ['ide', 'bentuk', 'jalan'];

/** @type {Record<string, any>} */
const BANK_BENTUK = {
  ide: {
    label: 'Tahap Ide — sebelum komunitas dibentuk',
    items: [
      { item: 'Rumuskan visi-misi satu kalimat', detail: 'Kegiatan apa, untuk siapa, dan apa hasil nyatanya dalam 1 tahun?' },
      { item: 'Kumpulkan calon inti 3-5 orang', detail: 'Pilih yang bukan cuma ikut senang, tapi mau pegang tugas.' },
      { item: 'Cek komunitas serupa di sekitar', detail: 'Kalau sudah ada, gabung atau kolaborasi lebih baik daripada rebutan anggota.' },
      { item: 'Petakan kebutuhan & potensi anggota', detail: 'Siapa punya keterampilan, tempat, dana, atau waktu luang?' },
      { item: 'Tentukan skala awal yang kecil', detail: 'Mulai dari kegiatan bulanan sederhana; acara besar tunggu sampai rutin.' },
    ],
    catatan: 'Uji kecil: kalau calon inti tidak bisa sekumpul 2× dalam sebulan, tunda pembentukan — komunitas tanpa inti aktif biasanya mati dalam 3 bulan.',
  },
  bentuk: {
    label: 'Tahap Bentuk — saat komunitas diluncurkan',
    items: [
      { item: 'Sepakati Anggaran Dasar sederhana', detail: 'Tujuan, keanggotaan, cara mengambil keputusan — cukup satu halaman (lihat .adart).' },
      { item: 'Pilih nama & identitas', detail: 'Nama pendek mudah disebut; pastikan belum dipakai komunitas besar lain.' },
      { item: 'Buat grup chat resmi', detail: 'Satu grup utama; pasang aturan grup sejak hari pertama (lihat .grupsehat).' },
      { item: 'Bagi tugas pengurus inti', detail: 'Minimal ketua, sekretaris, bendahara — walaupun semuanya masih belajar.' },
      { item: 'Jalankan kegiatan perdana', detail: 'Kegiatan pertama menentukan kesan: buat sederhana dan tepat waktu.' },
    ],
    catatan: 'Catat tanggal berdiri dan foto bersama kegiatan perdana — berguna untuk dokumentasi & pendaftaran resmi kelak.',
  },
  jalan: {
    label: 'Tahap Jalan — menjaga komunitas tetap hidup',
    items: [
      { item: 'Rutinitas kegiatan tetap', detail: 'Jadwal yang bisa diandalkan (mingguan/bulanan) lebih penting daripada acara megah sesekali.' },
      { item: 'Keuangan tercatat & transparan', detail: 'Iuran/jimpitan masuk catatan, laporan kas dibacakan tiap rapat (lihat .kask).' },
      { item: 'Evaluasi berkala', detail: 'Tiga bulan sekali bahas: program mana yang jalan, yang gagal, dan siapa mengurus apa.' },
      { item: 'Regenerasi & apresiasi anggota', detail: 'Beri tugas baru ke anggota baru; apresiasi yang berkontribusi (lihat .apresiasi).' },
      { item: 'Dokumentasi & arsip', detail: 'Notulen, foto, dan daftar kontak penting tersimpan rapi (lihat .kontak).' },
    ],
    catatan: 'Tanda komunitas sehat: rapat tetap terisi, kas dilaporkan tanpa perlu ditanya, dan ada anggota baru yang berani pegang tugas.',
  },
};

/**
 * Checklist pembentukan komunitas per tahap (ide / bentuk / jalan).
 * @param {unknown} [tahap]
 * @returns {{ tahap: string, label: string, items: Array<{ item: string, detail: string }>, catatan: string, teks: string }}
 */
export function bentukKomunitasChecklist(tahap = 'ide') {
  const kunci = pilih(tahap, 'Tahap', BENTUK_TAHAP);
  const bank = BANK_BENTUK[kunci];
  const items = bank.items.map((i) => ({ item: i.item, detail: i.detail }));
  const teksJadi = [
    `✅ *Checklist Komunitas — ${bank.label}*`,
    '',
    ...items.map((i) => `◉ ☐ ${i.item}\n   ◦ ${i.detail}`),
    '',
    `_${bank.catatan}_`,
  ].join('\n');
  return { tahap: kunci, label: bank.label, items, catatan: bank.catatan, teks: teksJadi };
}

// ── 7. #599 panduan mengelola grup diskusi sehat ────────────────────────────

/** Topik panduan grup diskusi sehat. */
export const GRUPSEHAT_TOPIK = ['aturan', 'moderasi', 'konflik', 'spam'];

/** @type {Record<string, any>} */
const BANK_GRUPSEHAT = {
  aturan: {
    label: 'Aturan Grup (contoh siap posting)',
    isi: [
      'Aturan dibuat ringkas (5-8 poin) dan dikirim ulang tiap ada anggota baru.',
      'Sanksi bertahap ditulis jelas: teguran → peringatan → dikeluarkan dari grup.',
      'Aturan bukan hanya larangan; tulis juga yang didorong: share info, tanya-jawab, koordinasi kegiatan.',
    ],
    contoh: [
      '📌 *Aturan Grup*',
      '◉ Topik grup: [isi topik]. Obrolan di luar topik pindah ke grup santai.',
      '◉ Saling menghormati — tanpa SARA, hinaan, dan kata kasar.',
      '◉ Tanpa promosi/jualan tanpa izin admin.',
      '◉ Forward berita? Cek kebenarannya dulu — hoaks ikut tanggung dosa.',
      '◉ Melanggar: teguran 1× → peringatan → dikeluarkan.',
      '◉ Ada masalah pribadi? DM admin, jangan di grup.',
    ].join('\n'),
  },
  moderasi: {
    label: 'Moderasi tanpa memalukan',
    isi: [
      'Ingatkan lewat DM dulu sebelum menegur di grup — menjaga harga diri orang.',
      'Tegur perilakunya, bukan pribadinya: "belakangan sering promosi nih", bukan "kamu ganggu".',
      'Admin jangan bertindak saat emosi; tunggu sebentar, diskusi sesama admin bila perlu.',
      'Konsisten: aturan yang diumumkan berlaku untuk semua, termasuk teman dekat admin.',
      'Catat kasus berulang (tanggal & kejadian) supaya tindakan terasa berdasar, bukan pilih kasih.',
    ],
    contoh: null,
  },
  konflik: {
    label: 'Menangani konflik antar anggota',
    isi: [
      'Jangan biarkan bergulir di grup: panggil kedua pihak ke ruang privat.',
      'Dengar dua versi sampai selesai sebelum menyimpulkan siapa yang salah.',
      'Bawa ke musyawarah kecil dengan 1-2 anggota netral bila tidak selesai.',
      'Putuskan solusi konkret: permintaan maaf, kompromi kebiasaan, atau batasan interaksi.',
      'Setelah selesai, jangan buka ulang isu di grup — grup untuk kegiatan, bukan panggung dendam.',
    ],
    contoh: null,
  },
  spam: {
    label: 'Mengatasi spam & promosi liar',
    isi: [
      'Tentukan izin yang eksplisit: promosi boleh/tidak boleh, di hari atau sesi apa.',
      'Sediakan kanal terpisah: grup dagang khusus atau sesi promosi rutin (misal Jumat malam).',
      'Hapus pesan spam, lalu DM pembuatnya sekali dengan sopan sambil mengingatkan aturan.',
      'Yang berulang walau sudah ditegur: keluarkan dari grup, lalu info ke grup tanpa membakar situasi.',
      'Admin jangan jadi spammer juga: pengumuman sama berulang tiap jam itu bentuk spam yang sama.',
    ],
    contoh: null,
  },
};

/**
 * Panduan mengelola grup diskusi sehat per topik; topik 'aturan' menyertakan
 * contoh aturan siap posting.
 * @param {unknown} [topik]
 * @returns {{ topik: string, label: string, isi: string[], contoh: string|null, teks: string }}
 */
export function grupSehatPanduan(topik = 'aturan') {
  const kunci = pilih(topik, 'Topik', GRUPSEHAT_TOPIK);
  const bank = BANK_GRUPSEHAT[kunci];
  const isi = [...bank.isi];
  const baris = [`💬 *${bank.label}*`, '', ...isi.map((i) => `◉ ${i}`)];
  if (bank.contoh) baris.push('', bank.contoh);
  return { topik: kunci, label: bank.label, isi, contoh: bank.contoh, teks: baris.join('\n') };
}

// ── 8. #600 pencatat sanksi & teguran anggota ───────────────────────────────

/**
 * Catat satu sanksi/teguran anggota (id 'snk-xxx', maks 200/grup).
 * @param {unknown} chatId
 * @param {{ nama?: unknown, pelanggaran?: unknown, tingkat?: unknown }} [p]
 * @returns {{ id: string, nama: string, pelanggaran: string, tingkat: string, tingkatLabel: string, tanggal: string, teks: string }}
 */
export function sanksiCatat(chatId, p = {}) {
  const data = p ?? {};
  const nama = teks(data.nama, 'Nama anggota wajib 1-40 karakter.', 1, 40);
  const pelanggaran = teks(data.pelanggaran, 'Pelanggaran wajib 3-150 karakter.', 3, 150);
  const tingkat = pilih(data.tingkat, 'Tingkat sanksi', SANKSI_TINGKAT);
  const list = daftar(dbSanksi, chatId);
  if (list.length >= SANKSI_MAX) {
    throw new Error(`Kapasitas catatan sanksi grup penuh (${SANKSI_MAX}). Hapus dengan .sanksi hapus <id>.`);
  }
  /** @type {any} */
  const rec = { id: unikId(list, 'snk', 5), nama, pelanggaran, tingkat, tanggal: wibTanggal() };
  list.push(rec);
  saveSanksi();
  const meta = TINGKAT_SANKSI[tingkat];
  return {
    ...salin(rec),
    tingkatLabel: meta.label,
    teks: [
      `⚠️ *Sanksi Tercatat*`,
      `◉ Anggota : ${nama}`,
      `◉ Tingkat : ${meta.ikon} ${meta.label}`,
      `◉ Pelanggaran : ${pelanggaran}`,
      `◉ Id : \`${rec.id}\` (simpan untuk hapus)`,
      `◉ _${meta.lanjut}_`,
    ].join('\n'),
  };
}

/**
 * Status sanksi satu anggota: total, rincian per tingkat, dan riwayat
 * (terbaru di atas).
 * @param {unknown} chatId
 * @param {unknown} nama
 * @returns {{ nama: string, total: number, perTingkat: Record<string, number>, riwayat: any[], teks: string }}
 */
export function sanksiStatus(chatId, nama) {
  const f = kecil(teks(nama, 'Nama anggota yang dicek wajib 1-40 karakter.', 1, 40));
  const list = daftar(dbSanksi, chatId);
  const riwayat = list.filter((r) => kecil(r.nama) === f).map(salin).reverse();
  const perTingkat = {};
  for (const t of SANKSI_TINGKAT) perTingkat[t] = 0;
  for (const r of riwayat) perTingkat[r.tingkat] = (perTingkat[r.tingkat] ?? 0) + 1;
  const baris = [`⚠️ *Sanksi: ${riwayat[0]?.nama ?? String(nama).trim()}*`];
  if (!riwayat.length) {
    baris.push('◉ Belum pernah dicatat sanksi. ✔️');
  } else {
    baris.push(`◉ Total catatan : ${riwayat.length}`);
    for (const t of SANKSI_TINGKAT) baris.push(`◉ ${TINGKAT_SANKSI[t].ikon} ${TINGKAT_SANKSI[t].label} : ${perTingkat[t] ?? 0}`);
    baris.push('◉ Riwayat (terbaru dulu):');
    for (const r of riwayat) baris.push(`   ◦ ${r.tanggal} ${TINGKAT_SANKSI[r.tingkat]?.ikon ?? '•'} ${TINGKAT_SANKSI[r.tingkat]?.label ?? r.tingkat} — ${r.pelanggaran} \`${r.id}\``);
  }
  return { nama: riwayat[0]?.nama ?? String(nama).trim(), total: riwayat.length, perTingkat, riwayat, teks: baris.join('\n') };
}

/**
 * Hapus satu catatan sanksi berdasarkan id (misal bila terbukti keliru).
 * @param {unknown} chatId
 * @param {unknown} id
 * @returns {{ id: string, dihapus: any, sisa: number, teks: string }}
 */
export function sanksiHapus(chatId, id) {
  const list = daftar(dbSanksi, chatId);
  const idx = idxAtauError(list, id, 'Catatan sanksi');
  const [dihapus] = list.splice(idx, 1);
  saveSanksi();
  return {
    id: dihapus.id,
    dihapus: salin(dihapus),
    sisa: list.length,
    teks: `🗑️ *Catatan Sanksi Dihapus*\n◉ \`${dihapus.id}\` — ${dihapus.nama}: ${dihapus.pelanggaran}\n◉ Sisa catatan : ${list.length}`,
  };
}

// ── 9. #601 inventaris atribut & perlengkapan komunitas ─────────────────────

/**
 * Tambah item atribut/perlengkapan komunitas (id 'atr-xxx', maks 150/grup).
 * @param {unknown} chatId
 * @param {{ nama?: unknown, jumlah?: unknown, kondisi?: unknown, penyimpanan?: unknown }} [p]
 * @returns {{ id: string, nama: string, jumlah: number, kondisi: string, kondisiLabel: string, penyimpanan: string, tanggal: string, teks: string }}
 */
export function atributTambah(chatId, p = {}) {
  const data = p ?? {};
  const nama = teks(data.nama, 'Nama barang wajib 1-60 karakter.', 1, 60);
  const jumlah = angkaInt(data.jumlah, `Jumlah harus angka 1-${ATRIBUT_JUMLAH_MAKS.toLocaleString('id-ID')}.`, 1, ATRIBUT_JUMLAH_MAKS);
  const kondisi = pilih(data.kondisi, 'Kondisi barang', ATRIBUT_KONDISI);
  const penyimpanan = data.penyimpanan == null || data.penyimpanan === '' ? '' : teks(data.penyimpanan, 'Lokasi penyimpanan maksimal 60 karakter.', 1, 60);
  const list = daftar(dbAtribut, chatId);
  if (list.length >= ATRIBUT_MAX) {
    throw new Error(`Kapasitas inventaris grup penuh (${ATRIBUT_MAX} item). Hapus dengan .atribut hapus <id>.`);
  }
  /** @type {any} */
  const rec = { id: unikId(list, 'atr', 5), nama, jumlah, kondisi, penyimpanan, tanggal: wibTanggal() };
  list.push(rec);
  saveAtribut();
  const meta = KONDISI_ATRIBUT[kondisi];
  return {
    ...salin(rec),
    kondisiLabel: meta.label,
    teks: [
      '🎒 *Inventaris Bertambah*',
      `◉ *${nama}* — ${jumlah.toLocaleString('id-ID')} unit`,
      `◉ Kondisi : ${meta.ikon} ${meta.label}`,
      `◉ Simpan di : ${penyimpanan || '—'}`,
      `◉ Id : \`${rec.id}\` (simpan untuk hapus/update)`,
    ].join('\n'),
  };
}

/**
 * Perbarui jumlah dan/atau kondisi satu item inventaris.
 * @param {unknown} chatId
 * @param {unknown} id
 * @param {{ jumlah?: unknown, kondisi?: unknown }} [p]
 * @returns {{ id: string, nama: string, jumlah: number, kondisi: string, kondisiLabel: string, teks: string }}
 */
export function atributUpdate(chatId, id, p = {}) {
  const data = p ?? {};
  const ubahJumlah = data.jumlah != null && data.jumlah !== '';
  const ubahKondisi = data.kondisi != null && data.kondisi !== '';
  if (!ubahJumlah && !ubahKondisi) throw new Error('Tidak ada perubahan: isi jumlah dan/atau kondisi.');
  const list = daftar(dbAtribut, chatId);
  const idx = idxAtauError(list, id, 'Item inventaris');
  const rec = list[idx];
  if (ubahJumlah) rec.jumlah = angkaInt(data.jumlah, `Jumlah harus angka 1-${ATRIBUT_JUMLAH_MAKS.toLocaleString('id-ID')}.`, 1, ATRIBUT_JUMLAH_MAKS);
  if (ubahKondisi) rec.kondisi = pilih(data.kondisi, 'Kondisi barang', ATRIBUT_KONDISI);
  saveAtribut();
  const meta = KONDISI_ATRIBUT[rec.kondisi];
  return {
    ...salin(rec),
    kondisiLabel: meta.label,
    teks: [
      '🛠️ *Inventaris Diperbarui*',
      `◉ *${rec.nama}* — ${rec.jumlah.toLocaleString('id-ID')} unit`,
      `◉ Kondisi : ${meta.ikon} ${meta.label}`,
      `◉ Id : \`${rec.id}\``,
    ].join('\n'),
  };
}

/**
 * Daftar inventaris; bisa disaring per kondisi. Termasuk rekap per kondisi
 * dan total unit.
 * @param {unknown} chatId
 * @param {unknown} [kondisi]
 * @returns {{ filter: string|null, total: number, totalUnit: number, terfilter: number, rekapPerKondisi: Record<string, number>, items: any[], teks: string }}
 */
export function atributList(chatId, kondisi = '') {
  const list = daftar(dbAtribut, chatId);
  const rekapPerKondisi = {};
  for (const k of ATRIBUT_KONDISI) rekapPerKondisi[k] = 0;
  for (const r of list) rekapPerKondisi[r.kondisi] = (rekapPerKondisi[r.kondisi] ?? 0) + 1;
  const f = kondisi == null || kondisi === '' ? '' : pilih(kondisi, 'Kondisi barang', ATRIBUT_KONDISI);
  const items = (f ? list.filter((r) => r.kondisi === f) : list).map((r) => ({ ...salin(r), kondisiLabel: KONDISI_ATRIBUT[r.kondisi]?.label ?? r.kondisi }));
  const totalUnit = items.reduce((t, r) => t + Number(r.jumlah ?? 0), 0);
  const baris = [`🎒 *Inventaris Atribut Komunitas${f ? ` — ${KONDISI_ATRIBUT[f].label}` : ''}*`];
  if (!items.length) {
    baris.push(f ? `◉ Tidak ada item berkondisi "${KONDISI_ATRIBUT[f].label}".` : '◉ (belum ada item — tambah dengan .atribut tambah)');
  } else {
    baris.push(`◉ Total : ${items.length} item — ${totalUnit.toLocaleString('id-ID')} unit`);
    baris.push(`◉ ${KONDISI_ATRIBUT.baik.label} : ${rekapPerKondisi.baik ?? 0} — ${KONDISI_ATRIBUT.perlu_reparasi.label} : ${rekapPerKondisi.perlu_reparasi ?? 0} — ${KONDISI_ATRIBUT.rusak.label} : ${rekapPerKondisi.rusak ?? 0}`);
    for (const r of items) {
      baris.push(`◉ ${KONDISI_ATRIBUT[r.kondisi]?.ikon ?? '•'} *${r.nama}* — ${Number(r.jumlah).toLocaleString('id-ID')} unit, ${r.kondisiLabel}${r.penyimpanan ? `, simpan: ${r.penyimpanan}` : ''} \`${r.id}\``);
    }
  }
  return { filter: f || null, total: list.length, totalUnit, terfilter: items.length, rekapPerKondisi, items, teks: baris.join('\n') };
}

/**
 * Hapus satu item inventaris berdasarkan id (hilang, dilelang, musnah).
 * @param {unknown} chatId
 * @param {unknown} id
 * @returns {{ id: string, dihapus: any, sisa: number, teks: string }}
 */
export function atributHapus(chatId, id) {
  const list = daftar(dbAtribut, chatId);
  const idx = idxAtauError(list, id, 'Item inventaris');
  const [dihapus] = list.splice(idx, 1);
  saveAtribut();
  return {
    id: dihapus.id,
    dihapus: salin(dihapus),
    sisa: list.length,
    teks: `🗑️ *Item Dihapus*\n◉ ${dihapus.nama} — ${Number(dihapus.jumlah).toLocaleString('id-ID')} unit\n◉ Sisa item : ${list.length}`,
  };
}

// ── 10. #602 template kode etik komunitas ───────────────────────────────────

const NILAI_DASAR = ['Jujur & transparan', 'Saling menghormati', 'Gotong royong', 'Tanggung jawab'];

/** @type {Record<string, string>} */
const NILAI_TERANG = {
  'jujur & transparan': 'Kas, keputusan, dan informasi penting terbuka untuk semua anggota.',
  'saling menghormati': 'Berbeda pendapat boleh; merendahkan, mengejek, dan menghina tidak.',
  'gotong royong': 'Kerja berat dikerjakan bersama; hasilnya dinikmati bersama.',
  'tanggung jawab': 'Tugas yang diambil diselesaikan, atau dikembalikan dengan kabar jelas.',
};

const DISCLAIMER_KODE_ETIK = '⚠️ _Template awal — rapikan bersama anggota lewat musyawarah dan sesuaikan dengan kebutuhan komunitas serta hukum setempat._';

/**
 * Buat draf kode etik komunitas: nilai dasar, perilaku di grup chat, tatap
 * muka, media sosial, dan sanksi bertingkat. Nama komunitas terisi di teks.
 * @param {{ namaKomunitas?: unknown, nilai?: unknown }} [p]
 * @returns {{ namaKomunitas: string, nilai: string[], bagian: number, disclaimer: string, teks: string }}
 */
export function kodeEtikBuat(p = {}) {
  const data = p ?? {};
  const nama = teks(data.namaKomunitas, 'Nama komunitas wajib 3-60 karakter.', 3, 60);
  let nilai = [...NILAI_DASAR];
  if (data.nilai != null) {
    if (!Array.isArray(data.nilai)) throw new Error('Nilai wajib berupa array teks, contoh ["Disiplin", "Jujur"].');
    nilai = [];
    for (const v of data.nilai) {
      const s = teks(v, 'Tiap nilai wajib 2-30 karakter.', 2, 30);
      if (!nilai.some((x) => kecil(x) === kecil(s))) nilai.push(s);
    }
    if (!nilai.length) throw new Error('Daftar nilai tidak boleh kosong.');
    if (nilai.length > KODE_ETIK_NILAI_MAKS) throw new Error(`Maksimal ${KODE_ETIK_NILAI_MAKS} nilai — biar mudah diingat anggota.`);
  }
  const bagian = (no, judul, isi) => ['', `*${no}. ${judul}*`, ...isi.map((b) => `◉ ${b}`)];
  const teksJadi = [
    `🤝 *Kode Etik — ${nama}*`,
    'Kode etik ini mengikat semua anggota, termasuk pengurus.',
    '',
    '*1. Nilai dasar*',
    ...nilai.map((n) => `◉ ${n}${NILAI_TERANG[kecil(n)] ? ` — ${NILAI_TERANG[kecil(n)]}` : ''}`),
    ...bagian(2, 'Perilaku di grup chat', [
      'Tanpa ujaran kebencian (SARA), hinaan, dan ejekan pribadi.',
      'Tanpa spam dan promosi yang belum diizinkan admin.',
      'Cek fakta sebelum meneruskan berita; bila ragu, tanya dulu.',
      'Materi dewasa dan judi dalam bentuk apa pun dilarang.',
      'Masalah personal dengan sesama anggota diselesaikan lewat DM atau musyawarah, bukan drama di grup.',
    ]),
    ...bagian(3, 'Perilaku saat tatap muka', [
      'Datang tepat waktu dan mengerjakan bagian yang diambil.',
      'Menjaga fasilitas tempat kegiatan dan merapikan setelah selesai.',
      'Tidak memaksa opini, keyakinan, atau kebiasaan ke anggota lain.',
      'Minuman keras dan narkoba dilarang dalam kegiatan apa pun.',
      'Perilaku khilaf yang mencoreng nama komunitas menjadi tanggung jawab pribadi untuk dibenahi.',
    ]),
    ...bagian(4, 'Perilaku di media sosial', [
      'Saat mewakili komunitas, gunakan identitas yang jelas.',
      'Tidak mengunggah foto/video anggota tanpa izin.',
      'Tidak memfitnah atau berkomentar kasar atas nama komunitas.',
      'Kritik untuk komunitas disampaikan ke pengurus dulu, bukan langsung viral.',
    ]),
    ...bagian(5, 'Sanksi bertingkat', [
      'Pertama: teguran lisan/Dari admin lewat DM.',
      'Kedua: peringatan tertulis di grup.',
      'Ketiga: skorsing dari kegiatan 1-3 bulan.',
      'Berulang terus atau berat (kekerasan, penipuan, SARA): dikeluarkan lewat musyawarah pengurus & anggota.',
    ]),
    '',
    DISCLAIMER_KODE_ETIK,
  ].join('\n');
  return { namaKomunitas: nama, nilai, bagian: 5, disclaimer: DISCLAIMER_KODE_ETIK, teks: teksJadi };
}
