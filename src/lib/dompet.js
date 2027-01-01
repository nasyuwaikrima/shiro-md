// Pencatat keuangan pribadi (dompet) lokal: pemasukan/pengeluaran per
// pengguna, tersimpan di data/dompet.json (JsonStore) — aman restart.
// Dipakai command .dompet / .keuangan.

import { DOMPET_DB } from '../paths.js';
import { JsonStore } from '../infrastructure/storage/json-store.js';
import { wibDate } from './quotes.js';

export const DOMPET_TX_MAX = 50;
export const DOMPET_KATEGORI = ['makan', 'transport', 'belanja', 'tagihan', 'hiburan', 'lain'];

const store = new JsonStore({ file: DOMPET_DB });
const db = store.load();

function save() {
  store.write(db);
}

function akun(id) {
  if (!db[id]) db[id] = { saldo: 0, tx: [] };
  return db[id];
}

function rupiah(n) {
  return `Rp ${Math.round(n).toLocaleString('id-ID')}`;
}

/**
 * Catat mutasi. tipe 'masuk' | 'keluar'.
 * @param {string} userId
 * @param {{ tipe: 'masuk'|'keluar', jumlah: number, kategori?: string, catatan?: string }} opts
 */
export function dompetCatat(userId, { tipe, jumlah, kategori = 'lain', catatan = '' }) {
  if (tipe !== 'masuk' && tipe !== 'keluar') {
    throw new Error('Tipe mutasi harus masuk atau keluar.');
  }
  const n = Math.round(Number(jumlah));
  if (!Number.isFinite(n) || n <= 0 || n > 1_000_000_000) {
    throw new Error('Jumlah harus angka 1-1000000000.');
  }
  const kat = DOMPET_KATEGORI.includes(kategori) ? kategori : 'lain';
  const a = akun(userId);
  a.saldo += tipe === 'masuk' ? n : -n;
  const { dateKey } = wibDate();
  a.tx.unshift({ tipe, jumlah: n, kategori: kat, catatan: String(catatan).trim().slice(0, 40), tanggal: dateKey });
  a.tx = a.tx.slice(0, DOMPET_TX_MAX);
  save();
  return { saldo: a.saldo, mutasi: a.tx[0] };
}

/** Laporan: saldo + rekap kategori pengeluaran bulan WIB berjalan. */
export function dompetLaporan(userId) {
  const a = akun(userId);
  const { dateKey } = wibDate();
  const bulanIni = dateKey.slice(0, 7);
  const keluarPerKategori = new Map();
  let totalMasuk = 0;
  let totalKeluar = 0;
  for (const t of a.tx) {
    if (!t.tanggal.startsWith(bulanIni)) continue;
    if (t.tipe === 'masuk') totalMasuk += t.jumlah;
    else {
      totalKeluar += t.jumlah;
      keluarPerKategori.set(t.kategori, (keluarPerKategori.get(t.kategori) || 0) + t.jumlah);
    }
  }
  const rekap = [...keluarPerKategori.entries()]
    .sort((a2, b) => b[1] - a2[1])
    .map(([kategori, jumlah]) => ({ kategori, jumlah }));
  return { saldo: a.saldo, bulan: bulanIni, totalMasuk, totalKeluar, rekap, terakhir: a.tx.slice(0, 5) };
}

/** Hapus semua data dompet pengguna. */
export function dompetReset(userId) {
  if (!db[userId]) return false;
  delete db[userId];
  save();
  return true;
}

/** Format laporan untuk balasan chat. */
export function formatDompet(l) {
  if (!l) return '';
  const rekap = l.rekap.length
    ? l.rekap.map((r) => `◉ ${r.kategori}: ${rupiah(r.jumlah)}`).join('\n')
    : '◉ (belum ada pengeluaran bulan ini)';
  const terakhir = l.terakhir.length
    ? l.terakhir
        .map((t) => `• ${t.tipe === 'masuk' ? '+' : '-'}${rupiah(t.jumlah)} [${t.kategori}]${t.catatan ? ` ${t.catatan}` : ''}`)
        .join('\n')
    : '• (kosong)';
  return (
    `👛 *Dompet*\n` +
    `◉ Saldo: ${rupiah(l.saldo)}\n\n` +
    `📊 *Bulan ${l.bulan}*\n` +
    `◉ Masuk : ${rupiah(l.totalMasuk)}\n` +
    `◉ Keluar: ${rupiah(l.totalKeluar)}\n` +
    `${rekap}\n\n` +
    `🧾 *Terakhir*\n${terakhir}`
  );
}
