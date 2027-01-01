// Dzikir/tasbih counter lokal: hitungan per pengguna tersimpan di
// data/dzikir.json (JsonStore) — aman restart. Dipakai command .dzikir.

import { DZIKIR_DB } from '../paths.js';
import { JsonStore } from '../infrastructure/storage/json-store.js';

export const DZIKIR_TARGET_DEFAULT = 33;
export const DZIKIR_TARGET_MAX = 1000;
export const DZIKIR_ZIKIR_DEFAULT = 'subhanallah';

const store = new JsonStore({ file: DZIKIR_DB });
const db = store.load();

function save() {
  store.write(db);
}

function akun(id) {
  if (!db[id]) {
    db[id] = { hitung: 0, target: DZIKIR_TARGET_DEFAULT, zikir: DZIKIR_ZIKIR_DEFAULT, total: 0 };
  }
  return db[id];
}

function cekTarget(target) {
  const t = Math.round(Number(target));
  if (!Number.isFinite(t) || t < 1 || t > DZIKIR_TARGET_MAX) {
    throw new Error(`Target harus angka 1-${DZIKIR_TARGET_MAX}.`);
  }
  return t;
}

/**
 * Mulai sesi dzikir baru (reset hitungan, set target & zikir).
 * @param {string} userId
 * @param {{ target?: number, zikir?: string }} [opts]
 */
export function dzikirMulai(userId, { target = DZIKIR_TARGET_DEFAULT, zikir = DZIKIR_ZIKIR_DEFAULT } = {}) {
  const t = cekTarget(target);
  const zikirBersih = String(zikir ?? DZIKIR_ZIKIR_DEFAULT).trim().slice(0, 30) || DZIKIR_ZIKIR_DEFAULT;
  const a = akun(userId);
  a.hitung = 0;
  a.target = t;
  a.zikir = zikirBersih;
  save();
  return { ...a, sisa: t };
}

/**
 * Tambah hitungan; selesai = true bila mencapai target.
 * @param {string} userId
 * @param {{ jumlah?: number }} [opts]
 */
export function dzikirTambah(userId, { jumlah = 1 } = {}) {
  const n = Math.round(Number(jumlah));
  if (!Number.isFinite(n) || n < 1 || n > 100) {
    throw new Error('Jumlah tambah harus angka 1-100.');
  }
  const a = akun(userId);
  a.hitung = Math.min(a.target, a.hitung + n);
  a.total += n;
  save();
  return { ...a, sisa: Math.max(0, a.target - a.hitung), selesai: a.hitung >= a.target };
}

/**
 * Kurangi hitungan (tidak di bawah 0).
 * @param {string} userId
 * @param {{ jumlah?: number }} [opts]
 */
export function dzikirKurang(userId, { jumlah = 1 } = {}) {
  const n = Math.round(Number(jumlah));
  if (!Number.isFinite(n) || n < 1 || n > 100) {
    throw new Error('Jumlah kurang harus angka 1-100.');
  }
  const a = akun(userId);
  a.hitung = Math.max(0, a.hitung - n);
  save();
  return { ...a, sisa: Math.max(0, a.target - a.hitung), selesai: a.hitung >= a.target };
}

/** Reset hitungan ke 0 (target & total tetap). */
export function dzikirReset(userId) {
  const a = akun(userId);
  a.hitung = 0;
  save();
  return { ...a, sisa: a.target };
}

/** Status dzikir pengguna. */
export function dzikirStatus(userId) {
  const a = akun(userId);
  return { ...a, sisa: Math.max(0, a.target - a.hitung), selesai: a.hitung >= a.target };
}

/** Format status untuk balasan chat. */
export function formatDzikir(status) {
  if (!status) return '';
  const penuh = '▓'.repeat(Math.round((status.hitung / status.target) * 10));
  const kosong = '░'.repeat(10 - penuh.length);
  return (
    `📿 *Dzikir: ${status.zikir}*\n` +
    `${penuh}${kosong} ${status.hitung}/${status.target}\n` +
    `◉ Sisa : ${status.sisa}\n` +
    `◉ Total sepanjang masa: ${status.total}\n` +
    (status.selesai ? '✅ Target tercapai! 🎉' : 'Tambah: .dzikir (+1) · .dzikir 10 (+10)')
  );
}
