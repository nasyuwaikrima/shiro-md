// Pencatat utang/piutang lokal: catatan per pengguna, jatuh tempo hari,
// tandai lunas, tersimpan di data/utang.json (JsonStore) — aman restart.
// Dipakai command .utang / .piutang.

import { randomUUID } from 'node:crypto';
import { UTANG_DB } from '../paths.js';
import { JsonStore } from '../infrastructure/storage/json-store.js';
import { wibDate } from './quotes.js';

export const UTANG_MAX = 30;
export const UTANG_JATUH_TEMPO_MAX_HARI = 3650;

const store = new JsonStore({ file: UTANG_DB });
const db = store.load();

function save() {
  store.write(db);
}

function cekJumlah(nilai) {
  const n = Math.round(Number(nilai));
  if (!Number.isFinite(n) || n <= 0 || n > 1_000_000_000) {
    throw new Error('Jumlah harus angka 1-1000000000.');
  }
  return n;
}

/**
 * Tambah catatan utang/piutang.
 * @param {{ userId: string, jenis: 'utang'|'piutang', nama: string, jumlah: number, jatuhTempoHari?: number }} opts
 */
export function utangTambah({ userId, jenis, nama, jumlah, jatuhTempoHari = 30 }) {
  if (jenis !== 'utang' && jenis !== 'piutang') {
    throw new Error('Jenis harus utang atau piutang.');
  }
  const pihak = String(nama ?? '').trim().slice(0, 40);
  if (!pihak) throw new Error('Nama pihak wajib diisi.');
  const n = cekJumlah(jumlah);
  const hari = Math.round(Number(jatuhTempoHari) || 30);
  if (!Number.isFinite(hari) || hari < 0 || hari > UTANG_JATUH_TEMPO_MAX_HARI) {
    throw new Error(`Jatuh tempo harus 0-${UTANG_JATUH_TEMPO_MAX_HARI} hari.`);
  }
  const items = db[userId] || [];
  if (items.filter((u) => !u.lunas).length >= UTANG_MAX) {
    throw new Error(`Maksimal ${UTANG_MAX} catatan aktif.`);
  }
  const { dateKey } = wibDate();
  const rec = {
    id: `ut-${randomUUID().slice(0, 6)}`,
    jenis,
    pihak,
    jumlah: n,
    tanggal: dateKey,
    jatuhTempo: hari,
    lunas: false,
  };
  db[userId] = [rec, ...items];
  save();
  return { ...rec };
}

/** Daftar utang/piutang pengguna (opsional filter lunas). */
export function utangList(userId, { hanyaAktif = false } = {}) {
  return (db[userId] || []).filter((u) => (hanyaAktif ? !u.lunas : true));
}

/**
 * Tandai lunas by id.
 * @param {string} userId @param {string} id
 */
export function utangLunas(userId, id) {
  const rec = (db[userId] || []).find((u) => u.id === id);
  if (!rec) return null;
  rec.lunas = true;
  save();
  return { ...rec };
}

/** Hapus catatan by id. */
export function utangHapus(userId, id) {
  const items = db[userId] || [];
  const sisa = items.filter((u) => u.id !== id);
  if (sisa.length === items.length) return false;
  db[userId] = sisa;
  save();
  return true;
}

/** Hapus semua catatan pengguna. */
export function utangHapusSemua(userId) {
  if (!db[userId]?.length) return false;
  delete db[userId];
  save();
  return true;
}

/** Rekap: total utang & piutang aktif + yang jatuh tempo/lewat. */
export function utangRekap(userId, now = Date.now()) {
  const items = utangList(userId, { hanyaAktif: true });
  const ms = 24 * 60 * 60 * 1000;
  const totalUtang = items.filter((u) => u.jenis === 'utang').reduce((s, u) => s + u.jumlah, 0);
  const totalPiutang = items.filter((u) => u.jenis === 'piutang').reduce((s, u) => s + u.jumlah, 0);
  const jatuhTempo = items.filter((u) => {
    const hari = Math.floor((now - new Date(`${u.tanggal}T00:00:00Z`).getTime()) / ms);
    return u.jatuhTempo > 0 && hari >= u.jatuhTempo;
  });
  return { items, totalUtang, totalPiutang, jatuhTempo };
}

/** Format rekap untuk balasan chat. */
export function formatUtang(rekap) {
  if (!rekap) return '';
  const rupiah = (n) => `Rp ${n.toLocaleString('id-ID')}`;
  const rows = rekap.items.length
    ? rekap.items
        .map((u) => {
          const tanda = u.jenis === 'utang' ? '🔻' : '🔺';
          const status = u.lunas ? '✅ lunas' : u.jatuhTempo > 0 ? `tempo ${u.jatuhTempo} hr` : 'tanpa tempo';
          return `${tanda} \`${u.id}\` ${u.pihak} — ${rupiah(u.jumlah)} (${status})`;
        })
        .join('\n')
    : '◉ (kosong)';
  return (
    `🧾 *Utang & Piutang*\n${rows}\n\n` +
    `🔻 Total utang aktif : ${rupiah(rekap.totalUtang)}\n` +
    `🔺 Total piutang aktif: ${rupiah(rekap.totalPiutang)}\n` +
    (rekap.jatuhTempo.length ? `⚠️ ${rekap.jatuhTempo.length} catatan jatuh tempo!\n` : '') +
    'Tandai lunas: .utang lunas <id>'
  );
}
