// Pencatat target tabungan lokal: saldo per pengguna tersimpan di
// data/tabungan.json (JsonStore) — aman restart. Dipakai command
// .tabungan / .nabung.

import { TABUNGAN_DB } from '../paths.js';
import { JsonStore } from '../infrastructure/storage/json-store.js';

export const TABUNGAN_TARGET_MIN = 10_000;
export const TABUNGAN_TARGET_MAX = 1_000_000_000;

const store = new JsonStore({ file: TABUNGAN_DB });
const db = store.load();

function save() {
  store.write(db);
}

function akun(id) {
  if (!db[id]) {
    db[id] = { target: 0, saldo: 0, nama: '', transaksi: [] };
  }
  return db[id];
}

function cekTarget(nilai) {
  const t = Math.round(Number(nilai));
  if (!Number.isFinite(t) || t < TABUNGAN_TARGET_MIN || t > TABUNGAN_TARGET_MAX) {
    throw new Error(`Target harus angka ${TABUNGAN_TARGET_MIN}-${TABUNGAN_TARGET_MAX}.`);
  }
  return t;
}

function cekJumlah(nilai) {
  const n = Math.round(Number(nilai));
  if (!Number.isFinite(n) || n <= 0 || n > TABUNGAN_TARGET_MAX) {
    throw new Error(`Jumlah harus angka 1-${TABUNGAN_TARGET_MAX}.`);
  }
  return n;
}

/**
 * Mulai sesi tabungan baru (reset saldo, set target & nama).
 * @param {string} userId
 * @param {{ target: number, nama?: string }} opts
 */
export function tabunganMulai(userId, { target, nama = '' }) {
  const t = cekTarget(target);
  const a = akun(userId);
  a.target = t;
  a.saldo = 0;
  a.nama = String(nama ?? '').trim().slice(0, 40);
  a.transaksi = [];
  save();
  return { ...a, persen: 0, sisa: t };
}

/**
 * Setor uang.
 * @param {string} userId
 * @param {{ jumlah: number, catatan?: string }} opts
 */
export function tabunganSetor(userId, { jumlah, catatan = '' }) {
  const n = cekJumlah(jumlah);
  const a = akun(userId);
  if (!a.target) throw new Error('Belum ada target. Mulai: .tabungan mulai <target> [nama]');
  a.saldo += n;
  a.transaksi.unshift({ tipe: 'setor', jumlah: n, catatan: String(catatan).slice(0, 40) });
  a.transaksi = a.transaksi.slice(0, 10);
  save();
  return { ...a, persen: Math.min(100, Math.round((a.saldo / a.target) * 100)), sisa: Math.max(0, a.target - a.saldo), selesai: a.saldo >= a.target };
}

/**
 * Tarik uang (saldo tidak di bawah 0).
 * @param {string} userId
 * @param {{ jumlah: number, catatan?: string }} opts
 */
export function tabunganTarik(userId, { jumlah, catatan = '' }) {
  const n = cekJumlah(jumlah);
  const a = akun(userId);
  if (!a.target) throw new Error('Belum ada target. Mulai: .tabungan mulai <target> [nama]');
  a.saldo = Math.max(0, a.saldo - n);
  a.transaksi.unshift({ tipe: 'tarik', jumlah: n, catatan: String(catatan).slice(0, 40) });
  a.transaksi = a.transaksi.slice(0, 10);
  save();
  return { ...a, persen: Math.min(100, Math.round((a.saldo / a.target) * 100)), sisa: Math.max(0, a.target - a.saldo) };
}

/** Status tabungan pengguna. */
export function tabunganStatus(userId) {
  const a = akun(userId);
  return {
    ...a,
    persen: a.target ? Math.min(100, Math.round((a.saldo / a.target) * 100)) : 0,
    sisa: Math.max(0, a.target - a.saldo),
    selesai: a.target > 0 && a.saldo >= a.target,
  };
}

/** Hapus seluruh data tabungan pengguna. */
export function tabunganHapus(userId) {
  if (!db[userId]) return false;
  delete db[userId];
  save();
  return true;
}

/** Format status untuk balasan chat. */
export function formatTabungan(status) {
  if (!status || !status.target) {
    return 'Belum ada target tabungan. Mulai: .tabungan mulai <target> [nama]';
  }
  const penuh = '▓'.repeat(Math.round((status.persen / 100) * 10));
  const kosong = '░'.repeat(10 - penuh.length);
  const rupiah = (n) => `Rp ${n.toLocaleString('id-ID')}`;
  const mutasi = status.transaksi
    .slice(0, 3)
    .map((t) => `• ${t.tipe === 'setor' ? '+' : '-'}${rupiah(t.jumlah)}${t.catatan ? ` (${t.catatan})` : ''}`)
    .join('\n');
  return (
    `💰 *Tabungan${status.nama ? ` — ${status.nama}` : ''}*\n` +
    `${penuh}${kosong} ${status.persen}%\n` +
    `◉ Saldo  : ${rupiah(status.saldo)}\n` +
    `◉ Target : ${rupiah(status.target)} (sisa ${rupiah(status.sisa)})\n` +
    (mutasi ? `◉ Mutasi terakhir:\n${mutasi}\n` : '') +
    (status.selesai ? '🎉 Target tercapai!' : 'Setor: .tabungan set <jumlah>')
  );
}
