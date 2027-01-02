// Kuota API harian per pengguna dengan bobot per fitur. Tujuan: melindungi
// provider API publik dari spam (terutama premium user yang lewat dari limit
// harian global handler). Bebas gagal-terbuka: user belum terdaftar (test /
// owner flow) tetap lolos.
// Pakai: const q = apiPakai(userId, BOBOT.aichat); bila !q.ok → tolak dengan
// pesan q.pesan. Reset otomatis tiap ganti tanggal WIB.
// Dipakai command .aichat, .gambarai, .cuacadetail, dan teman-temannya.

import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';

const DATA_DIR = process.env.SHIRO_DATA_DIR || 'data';
const FILE = join(DATA_DIR, 'apiquota.json');

/** Batas poin API per hari per pengguna. */
export const API_QUOTA_HARIAN = 60;

/** Bobot poin per fitur (kunci = command tanpa titik). @type {Record<string, number>} */
export const BOBOT_API = {
  aichat: 5,
  gambarai: 5,
  cuacadetail: 2,
  film: 2,
  topfilm: 2,
  anime: 2,
  kripto: 2,
  saham: 2,
  animewed: 1,
  udara: 1,
  gempa: 1,
  gempaglobal: 1,
  peringatan: 1,
  banjir: 1,
  hotspot: 1,
  indeks: 1,
  kurs: 1,
  kurskonvert: 1,
  berita: 1,
  beritatech: 1,
  esports: 1,
  beritadaerah: 1,
  pengumuman: 1,
  hiburanberita: 1,
  cekfakta: 1,
  wayback: 1,
};

const BOBOT_BAWAAN = 1;

/** @type {Record<string, { tanggal: string, poin: number }>} */
let db = muat();

function muat() {
  try {
    if (!existsSync(FILE)) return {};
    return JSON.parse(readFileSync(FILE, 'utf8'));
  } catch {
    return {};
  }
}

function simpan() {
  mkdirSync(DATA_DIR, { recursive: true });
  writeFileSync(FILE, JSON.stringify(db, null, 2));
}

function tanggalWib(now = Date.now()) {
  return new Date(now + 7 * 3_600_000).toISOString().slice(0, 10);
}

/**
 * Pakai kuota API. @param {unknown} userId @param {number} [bobot] @param {{ now?: number }} [opts]
 * @returns {{ ok: boolean, sisa: number, limit: number, terpakai: number, pesan: string }}
 */
export function apiPakai(userId, bobot = 1, { now = Date.now() } = {}) {
  const id = String(userId ?? '').trim();
  if (!id) return { ok: true, sisa: API_QUOTA_HARIAN, limit: API_QUOTA_HARIAN, terpakai: 0, pesan: '' };
  const bobotEfe = Math.max(1, Math.round(Number(bobot) || 1));
  const hariIni = tanggalWib(now);
  const rec = db[id];
  if (!rec || rec.tanggal !== hariIni) {
    db[id] = { tanggal: hariIni, poin: bobotEfe };
    simpan();
    return { ok: true, sisa: API_QUOTA_HARIAN - bobotEfe, limit: API_QUOTA_HARIAN, terpakai: bobotEfe, pesan: '' };
  }
  if (rec.poin + bobotEfe > API_QUOTA_HARIAN) {
    return {
      ok: false,
      sisa: 0,
      limit: API_QUOTA_HARIAN,
      terpakai: rec.poin,
      pesan: `⛔ Kuota API harian habis (${rec.poin}/${API_QUOTA_HARIAN} poin).\nReset otomatis besok 00:00 WIB — atau kurangi fitur berbobot tinggi (.aichat 5, .gambarai 5).`,
    };
  }
  rec.poin += bobotEfe;
  simpan();
  return { ok: true, sisa: API_QUOTA_HARIAN - rec.poin, limit: API_QUOTA_HARIAN, terpakai: rec.poin, pesan: '' };
}

/** Cek sisa tanpa memotong. @param {unknown} userId */
export function apiSisa(userId) {
  const rec = db[String(userId ?? '').trim()];
  const terpakai = rec && rec.tanggal === tanggalWib() ? rec.poin : 0;
  return { sisa: Math.max(0, API_QUOTA_HARIAN - terpakai), limit: API_QUOTA_HARIAN, terpakai };
}

/** Reset manual (test/debug). @param {unknown} userId */
export function apiQuotaReset(userId) {
  delete db[String(userId ?? '').trim()];
  simpan();
}
