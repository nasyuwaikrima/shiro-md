// Fitur toko grup: pembukuan penjualan, stok, orderan, kupon, dan iuran kas —
// semuanya persisten per grup via JsonStore (data/<domain>.json), aman restart.
// Dipakai command .jual / .stok / .orderan / .kupon / .iuran.

import { randomUUID } from 'node:crypto';
import { PEMBUKUAN_DB, STOK_DB, ORDERAN_DB, KUPON_DB, IURAN_DB } from '../paths.js';
import { JsonStore } from '../infrastructure/storage/json-store.js';

const DAY_MS = 86_400_000;
const WIB_OFFSET_MS = 7 * 60 * 60_000;

export const PEMBUKUAN_MAX = 500;
export const STOK_MAX = 100;
export const IURAN_ANGGOTA_MAX = 200;
/** Urutan wajib pipeline orderan. */
export const ORDERAN_STATUS = ['baru', 'proses', 'jadi', 'kirim', 'selesai'];

/**
 * @typedef {Object} TransaksiPenjualan
 * @property {string} id ID 'tr-xxxxxx'
 * @property {string} tanggal 'YYYY-MM-DD' WIB
 * @property {string} item
 * @property {number} qty
 * @property {number} harga
 * @property {number} modal
 * @property {number} ts epoch ms
 */

/**
 * @typedef {Object} RekapPembukuan
 * @property {string} rentang 'hari'|'minggu'|'semua'
 * @property {number} omzet
 * @property {number} laba
 * @property {number} jumlah
 * @property {string|null} itemTerlaris
 */

/**
 * @typedef {Object} ItemStok
 * @property {string} id ID 'st-xxx'
 * @property {string} nama
 * @property {number} jumlah
 * @property {number} min
 * @property {boolean} [kurang] stok di bawah min
 */

/**
 * @typedef {Object} OrderanToko
 * @property {string} id ID 'or-xxx'
 * @property {string} pelanggan
 * @property {string} ringkasan
 * @property {number} total
 * @property {'baru'|'proses'|'jadi'|'kirim'|'selesai'|'batal'} status
 * @property {string} tanggal 'YYYY-MM-DD' WIB
 * @property {number} ts epoch ms
 */

/**
 * @typedef {Object} RekapOrderan
 * @property {Record<string, number>} perStatus
 * @property {number} nilaiAktif nilai order belum selesai/batal
 * @property {number} jumlahAktif
 */

/**
 * @typedef {Object} KuponToko
 * @property {string} kode 'KUP-XXXXXX'
 * @property {'persen'|'nominal'} tipe
 * @property {number} potongan
 * @property {number|null} maksPakai null = tanpa batas
 * @property {number|null} masaHari null = tanpa masa berlaku
 * @property {string|null} habis tanggal kedaluwarsa 'YYYY-MM-DD' WIB
 * @property {string} dibuat tanggal buat 'YYYY-MM-DD' WIB
 * @property {number} pakai
 * @property {number} ts epoch ms
 */

/**
 * @typedef {Object} BayarIuran
 * @property {number} jumlah
 * @property {string} tanggal 'YYYY-MM-DD' WIB
 * @property {number} ts epoch ms
 */

/**
 * @typedef {Object} AnggotaIuran
 * @property {number} nominal
 * @property {Record<string, BayarIuran>} bayar key 'YYYY-MM'
 */

/**
 * @typedef {Object} RekapIuran
 * @property {string} bulan 'YYYY-MM'
 * @property {number} sudahBayar jumlah orang
 * @property {number} nominalSudah
 * @property {number} belumBayar jumlah orang
 * @property {number} nominalBelum
 * @property {Array<{ nomor: string, nominal: number }>} daftarBelum
 */

function buatStore(file) {
  const store = new JsonStore({ file });
  const db = store.load();
  return { db, save: () => store.write(db) };
}

const pembukuanStore = buatStore(PEMBUKUAN_DB);
const stokStore = buatStore(STOK_DB);
const orderanStore = buatStore(ORDERAN_DB);
const kuponStore = buatStore(KUPON_DB);
const iuranStore = buatStore(IURAN_DB);

function wibToday(now = Date.now()) {
  const d = new Date(now + WIB_OFFSET_MS);
  const mm = String(d.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(d.getUTCDate()).padStart(2, '0');
  return `${d.getUTCFullYear()}-${mm}-${dd}`;
}

function rupiah(n) {
  return `Rp ${Math.round(n).toLocaleString('id-ID')}`;
}

function angkaInt(nilai, pesan, min, max) {
  const n = Math.round(Number(nilai));
  if (!Number.isFinite(n) || n < min || n > max) throw new Error(pesan);
  return n;
}

function unikId(items, prefix, len) {
  const ada = new Set(items.map((r) => r.id));
  let id = `${prefix}-${randomUUID().slice(0, len)}`;
  while (ada.has(id)) id = `${prefix}-${randomUUID().slice(0, len)}`;
  return id;
}

// ── Pembukuan penjualan ────────────────────────────────────────────────────

/**
 * Catat penjualan. Modal opsional (default 0) untuk hitung laba.
 * @param {string} chatId
 * @param {{ item: string, qty: number, harga: number, modal?: number }} opts
 * @returns {TransaksiPenjualan}
 */
export function pembukuanTambah(chatId, { item, qty, harga, modal = 0 }) {
  const nama = String(item ?? '').trim();
  if (!nama || nama.length > 60) throw new Error('Nama item wajib 1-60 karakter.');
  const q = angkaInt(qty, 'Qty harus angka 1-9999.', 1, 9999);
  const h = angkaInt(harga, 'Harga harus angka 0-10000000000.', 0, 10_000_000_000);
  const m = angkaInt(modal, 'Modal harus angka 0-10000000000.', 0, 10_000_000_000);
  const list = pembukuanStore.db[chatId] || [];
  const rec = {
    id: unikId(list, 'tr', 6),
    tanggal: wibToday(),
    item: nama,
    qty: q,
    harga: h,
    modal: m,
    ts: Date.now(),
  };
  list.push(rec);
  pembukuanStore.db[chatId] = list.length > PEMBUKUAN_MAX ? list.slice(list.length - PEMBUKUAN_MAX) : list;
  pembukuanStore.save();
  return { ...rec };
}

/**
 * Rekap penjualan per rentang WIB: hari ini, 7 hari terakhir, atau semua.
 * @param {string} chatId
 * @param {{ rentang?: 'hari'|'minggu'|'semua' }} [opts]
 * @returns {RekapPembukuan}
 */
export function pembukuanRekap(chatId, { rentang = 'semua' } = {}) {
  if (rentang !== 'hari' && rentang !== 'minggu' && rentang !== 'semua') {
    throw new Error('Rentang harus hari, minggu, atau semua.');
  }
  const now = Date.now();
  const hariIni = wibToday(now);
  const cutoff = rentang === 'minggu' ? wibToday(now - 6 * DAY_MS) : '';
  let omzet = 0;
  let laba = 0;
  let jumlah = 0;
  const perItem = new Map();
  for (const t of pembukuanStore.db[chatId] || []) {
    if (rentang === 'hari' && t.tanggal !== hariIni) continue;
    if (rentang === 'minggu' && t.tanggal < cutoff) continue;
    jumlah += 1;
    omzet += t.qty * t.harga;
    laba += t.qty * (t.harga - t.modal);
    perItem.set(t.item, (perItem.get(t.item) || 0) + t.qty);
  }
  let itemTerlaris = null;
  let maxQty = 0;
  for (const [item, total] of perItem) {
    if (total > maxQty) {
      maxQty = total;
      itemTerlaris = item;
    }
  }
  return { rentang, omzet, laba, jumlah, itemTerlaris };
}

/**
 * Format rekap pembukuan untuk balasan chat.
 * @param {RekapPembukuan|null} rekap
 */
export function formatPembukuan(rekap) {
  if (!rekap) return '';
  const label = { hari: 'Hari ini', minggu: '7 hari terakhir', semua: 'Semua' }[rekap.rentang] || 'Semua';
  return (
    `📒 *Pembukuan (${label})*\n` +
    `◉ Omzet : ${rupiah(rekap.omzet)}\n` +
    `◉ Laba  : ${rupiah(rekap.laba)}\n` +
    `◉ Transaksi: ${rekap.jumlah}\n` +
    `◉ Item terlaris: ${rekap.itemTerlaris || '(kosong)'}`
  );
}

// ── Stok ───────────────────────────────────────────────────────────────────

/** @param {string} chatId @param {string} ref id atau nama (case-insensitive) */
function cariStok(chatId, ref) {
  const key = String(ref ?? '').trim().toLowerCase();
  return (stokStore.db[chatId] || []).find((i) => i.id.toLowerCase() === key || i.nama.toLowerCase() === key);
}

function wajibStok(chatId, ref) {
  const item = cariStok(chatId, ref);
  if (!item) throw new Error('Item stok tidak ditemukan. Cek nama/id di .stok.');
  return item;
}

/**
 * Tambah item stok baru (nama unik, case-insensitive).
 * @param {string} chatId
 * @param {string} nama
 * @param {number} jumlah
 * @param {{ min?: number }} [opts]
 * @returns {ItemStok}
 */
export function stokAdd(chatId, nama, jumlah, { min = 5 } = {}) {
  const n = String(nama ?? '').trim();
  if (!n || n.length > 40) throw new Error('Nama item wajib 1-40 karakter.');
  const j = angkaInt(jumlah, 'Jumlah stok harus angka 0-1000000.', 0, 1_000_000);
  const mn = angkaInt(min, 'Minimal stok harus angka 0-1000000.', 0, 1_000_000);
  const list = stokStore.db[chatId] || [];
  if (list.length >= STOK_MAX) throw new Error(`Maksimal ${STOK_MAX} item stok per grup.`);
  if (list.some((i) => i.nama.toLowerCase() === n.toLowerCase())) {
    throw new Error(`Item ${n} sudah terdaftar di stok.`);
  }
  const rec = { id: unikId(list, 'st', 3), nama: n, jumlah: j, min: mn };
  list.push(rec);
  stokStore.db[chatId] = list;
  stokStore.save();
  return { ...rec, kurang: rec.jumlah < rec.min };
}

/**
 * Catat barang masuk.
 * @param {string} chatId @param {string} ref @param {number} qty
 * @returns {ItemStok}
 */
export function stokMasuk(chatId, ref, qty) {
  const item = wajibStok(chatId, ref);
  const q = angkaInt(qty, 'Jumlah harus angka 1-1000000.', 1, 1_000_000);
  item.jumlah += q;
  stokStore.save();
  return { ...item, kurang: item.jumlah < item.min };
}

/**
 * Catat barang keluar. Stok tidak boleh minus.
 * @param {string} chatId @param {string} ref @param {number} qty
 * @returns {ItemStok}
 */
export function stokKeluar(chatId, ref, qty) {
  const item = wajibStok(chatId, ref);
  const q = angkaInt(qty, 'Jumlah harus angka 1-1000000.', 1, 1_000_000);
  if (item.jumlah - q < 0) {
    throw new Error(`Stok ${item.nama} tidak cukup (sisa ${item.jumlah}).`);
  }
  item.jumlah -= q;
  stokStore.save();
  return { ...item, kurang: item.jumlah < item.min };
}

/**
 * Daftar stok grup lengkap dengan flag kurang (stok < min).
 * @param {string} chatId
 * @returns {Array<ItemStok>}
 */
export function stokList(chatId) {
  return (stokStore.db[chatId] || []).map((i) => ({ ...i, kurang: i.jumlah < i.min }));
}

/**
 * Format daftar stok untuk balasan chat.
 * @param {Array<ItemStok>|null} items
 */
export function formatStok(items) {
  if (!items) return '';
  if (!items.length) return '📦 *Stok*\n◉ (kosong)';
  const rows = items
    .map((i) => `◉ \`${i.id}\` ${i.nama}: ${i.jumlah}${i.kurang ? ' ⚠️ kurang' : ''} (min ${i.min})`)
    .join('\n');
  return `📦 *Stok*\n${rows}`;
}

// ── Orderan ────────────────────────────────────────────────────────────────

/**
 * Buat orderan baru berstatus 'baru'.
 * @param {string} chatId
 * @param {{ pelanggan: string, ringkasan: string, total: number }} opts
 * @returns {OrderanToko}
 */
export function orderanBuat(chatId, { pelanggan, ringkasan, total }) {
  const pel = String(pelanggan ?? '').trim();
  if (!pel || pel.length > 40) throw new Error('Nama pelanggan wajib 1-40 karakter.');
  const ring = String(ringkasan ?? '').trim();
  if (!ring || ring.length > 100) throw new Error('Ringkasan orderan wajib 1-100 karakter.');
  const tot = angkaInt(total, 'Total harus angka 0-10000000000.', 0, 10_000_000_000);
  const list = orderanStore.db[chatId] || [];
  /** @type {OrderanToko} */
  const rec = {
    id: unikId(list, 'or', 3),
    pelanggan: pel,
    ringkasan: ring,
    total: tot,
    status: 'baru',
    tanggal: wibToday(),
    ts: Date.now(),
  };
  list.unshift(rec);
  orderanStore.db[chatId] = list;
  orderanStore.save();
  return { ...rec };
}

/**
 * Ubah status orderan: wajib urut baru→proses→jadi→kirim→selesai, atau
 * 'batal' dari status mana pun kecuali selesai.
 * @param {string} chatId @param {string} ref id orderan @param {string} status
 * @returns {OrderanToko}
 */
export function orderanStatus(chatId, ref, status) {
  const order = (orderanStore.db[chatId] || []).find((o) => o.id === String(ref ?? '').trim().toLowerCase());
  if (!order) throw new Error('Orderan tidak ditemukan. Cek id di .orderan list.');
  const next = String(status ?? '').trim().toLowerCase();
  if (next === 'batal') {
    if (order.status === 'selesai') throw new Error('Orderan yang selesai tidak bisa dibatalkan.');
  } else if (ORDERAN_STATUS.includes(next)) {
    if (order.status === 'selesai') throw new Error('Orderan sudah selesai, status tidak bisa diubah.');
    const wajib = ORDERAN_STATUS[ORDERAN_STATUS.indexOf(order.status) + 1];
    if (wajib !== next) {
      throw new Error(`Urutan status: baru → proses → jadi → kirim → selesai. Kini '${order.status}', lanjut ke '${wajib}' atau batal.`);
    }
  } else {
    throw new Error('Status harus salah satu: baru, proses, jadi, kirim, selesai, batal.');
  }
  order.status = next;
  orderanStore.save();
  return { ...order };
}

/**
 * Daftar orderan grup, opsional filter status.
 * @param {string} chatId
 * @param {OrderanToko['status']} [status]
 * @returns {Array<OrderanToko>}
 */
export function orderanList(chatId, status) {
  const list = orderanStore.db[chatId] || [];
  if (status == null) return list.map((o) => ({ ...o }));
  const valid = [...ORDERAN_STATUS, 'batal'];
  if (!valid.includes(status)) throw new Error('Status harus salah satu: baru, proses, jadi, kirim, selesai, batal.');
  return list.filter((o) => o.status === status).map((o) => ({ ...o }));
}

/**
 * Hitungan per status + nilai order aktif (belum selesai/batal).
 * @param {string} chatId
 * @returns {RekapOrderan}
 */
export function orderanRekap(chatId) {
  const perStatus = { baru: 0, proses: 0, jadi: 0, kirim: 0, selesai: 0, batal: 0 };
  let nilaiAktif = 0;
  let jumlahAktif = 0;
  for (const o of orderanStore.db[chatId] || []) {
    perStatus[o.status] = (perStatus[o.status] || 0) + 1;
    if (o.status !== 'selesai' && o.status !== 'batal') {
      nilaiAktif += o.total;
      jumlahAktif += 1;
    }
  }
  return { perStatus, nilaiAktif, jumlahAktif };
}

/**
 * Format daftar orderan untuk balasan chat.
 * @param {Array<OrderanToko>|null} list
 */
export function formatOrderan(list) {
  if (!list) return '';
  if (!list.length) return '📋 *Orderan*\n◉ (kosong)';
  const ikon = { baru: '🆕', proses: '🔧', jadi: '✅', kirim: '🚚', selesai: '🏁', batal: '❌' };
  const rows = list
    .slice(0, 20)
    .map((o) => `${ikon[o.status] || '◉'} \`${o.id}\` ${o.pelanggan} — ${rupiah(o.total)} [${o.status}]`)
    .join('\n');
  const sisa = list.length > 20 ? `\n… +${list.length - 20} orderan lain` : '';
  return `📋 *Orderan*\n${rows}${sisa}`;
}

/**
 * Format rekap orderan untuk balasan chat.
 * @param {RekapOrderan|null} rekap
 */
export function formatOrderanRekap(rekap) {
  if (!rekap) return '';
  const baris = [...ORDERAN_STATUS, 'batal'].map((s) => `◉ ${s}: ${rekap.perStatus[s] || 0}`).join('\n');
  return (
    `📊 *Rekap Orderan*\n${baris}\n` +
    `◉ Nilai aktif: ${rupiah(rekap.nilaiAktif)} (${rekap.jumlahAktif} order)`
  );
}

// ── Kupon ──────────────────────────────────────────────────────────────────

let kuponNowMs = 0;

/** Ganti "sekarang" modul kupon (epoch ms) — khusus test. 0 = jam nyata. */
export function __setKuponNow(ms) {
  kuponNowMs = Number(ms) || 0;
}

function kuponSekarang() {
  return kuponNowMs || Date.now();
}

const KUPON_KARAKTER = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';

function kodeKuponBaru(sudahAda) {
  let kode = '';
  do {
    kode = 'KUP-';
    for (let i = 0; i < 6; i++) {
      kode += KUPON_KARAKTER[Math.floor(Math.random() * KUPON_KARAKTER.length)];
    }
  } while (sudahAda.has(kode));
  return kode;
}

function normalKode(kode) {
  const key = String(kode ?? '').trim().toUpperCase();
  return key.startsWith('KUP-') ? key : `KUP-${key}`;
}

/**
 * Buat kupon diskon grup. maksPakai/masaHari kosong = tanpa batas/kedaluwarsa.
 * @param {string} chatId
 * @param {{ potongan: number, tipe: 'persen'|'nominal', maksPakai?: number, masaHari?: number }} opts
 * @returns {KuponToko}
 */
export function kuponBuat(chatId, { potongan, tipe, maksPakai, masaHari }) {
  if (tipe !== 'persen' && tipe !== 'nominal') throw new Error('Tipe kupon harus persen atau nominal.');
  const now = kuponSekarang();
  const pot = tipe === 'persen'
    ? angkaInt(potongan, 'Potongan persen harus angka 1-100.', 1, 100)
    : angkaInt(potongan, 'Potongan nominal harus Rp 100-10.000.000.', 100, 10_000_000);
  const maks = maksPakai == null ? null : angkaInt(maksPakai, 'Maks pakai harus angka 1-9999.', 1, 9999);
  const hari = masaHari == null ? null : angkaInt(masaHari, 'Masa berlaku harus 1-365 hari.', 1, 365);
  const list = kuponStore.db[chatId] || [];
  const rec = {
    kode: kodeKuponBaru(new Set(list.map((k) => k.kode))),
    tipe,
    potongan: pot,
    maksPakai: maks,
    masaHari: hari,
    habis: hari == null ? null : wibToday(now + hari * DAY_MS),
    dibuat: wibToday(now),
    pakai: 0,
    ts: now,
  };
  list.unshift(rec);
  kuponStore.db[chatId] = list;
  kuponStore.save();
  return { ...rec };
}

/**
 * Pakai kupon: naikkan hitungan pakai, tolak bila tak ada/kedaluwarsa/habis.
 * @param {string} chatId @param {string} kode
 * @returns {KuponToko}
 */
export function kuponPakai(chatId, kode) {
  const key = normalKode(kode);
  const rec = (kuponStore.db[chatId] || []).find((k) => k.kode === key);
  if (!rec) throw new Error('Kupon tidak ditemukan.');
  if (rec.habis && wibToday(kuponSekarang()) >= rec.habis) {
    throw new Error(`Kupon sudah kedaluwarsa (${rec.habis}).`);
  }
  if (rec.maksPakai != null && rec.pakai >= rec.maksPakai) {
    throw new Error('Kuota pakai kupon sudah habis.');
  }
  rec.pakai += 1;
  kuponStore.save();
  return { ...rec };
}

/**
 * Daftar kupon grup.
 * @param {string} chatId
 * @returns {Array<KuponToko>}
 */
export function kuponList(chatId) {
  return (kuponStore.db[chatId] || []).map((k) => ({ ...k }));
}

/**
 * Hapus kupon by kode.
 * @param {string} chatId @param {string} kode
 * @returns {boolean}
 */
export function kuponHapus(chatId, kode) {
  const key = normalKode(kode);
  const list = kuponStore.db[chatId] || [];
  const sisa = list.filter((k) => k.kode !== key);
  if (sisa.length === list.length) return false;
  kuponStore.db[chatId] = sisa;
  kuponStore.save();
  return true;
}

/**
 * Format daftar kupon untuk balasan chat.
 * @param {Array<KuponToko>|null} list
 */
export function formatKupon(list) {
  if (!list) return '';
  if (!list.length) return '🎟️ *Kupon*\n◉ (kosong)';
  const rows = list
    .slice(0, 20)
    .map((k) => {
      const nilai = k.tipe === 'persen' ? `${k.potongan}%` : rupiah(k.potongan);
      const kuota = k.maksPakai == null ? '∞' : `${k.pakai}/${k.maksPakai}`;
      const tempo = k.habis ? ` s.d. ${k.habis}` : '';
      return `◉ \`${k.kode}\` -${nilai} (pakai ${kuota})${tempo}`;
    })
    .join('\n');
  return `🎟️ *Kupon*\n${rows}`;
}

// ── Iuran kas ──────────────────────────────────────────────────────────────

function dataIuran(chatId) {
  if (!iuranStore.db[chatId]) iuranStore.db[chatId] = { anggota: {} };
  return iuranStore.db[chatId];
}

function cekBulan(bulan) {
  const b = String(bulan ?? '').trim();
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(b)) throw new Error('Bulan harus format YYYY-MM, contoh 2026-01.');
  return b;
}

/**
 * Tambah/update tagihan wajib iuran bulanan anggota.
 * @param {string} chatId @param {string} nomor @param {number} nominal
 * @returns {{ nomor: string, nominal: number, baru: boolean }}
 */
export function iuranAnggota(chatId, nomor, nominal) {
  const no = String(nomor ?? '').trim();
  if (!no) throw new Error('Nomor anggota wajib diisi.');
  const n = angkaInt(nominal, 'Nominal iuran harus Rp 100-10.000.000.', 100, 10_000_000);
  const data = dataIuran(chatId);
  const baru = !data.anggota[no];
  if (baru && Object.keys(data.anggota).length >= IURAN_ANGGOTA_MAX) {
    throw new Error(`Maksimal ${IURAN_ANGGOTA_MAX} anggota iuran per grup.`);
  }
  data.anggota[no] = { nominal: n, bayar: data.anggota[no]?.bayar || {} };
  iuranStore.save();
  return { nomor: no, nominal: n, baru };
}

/**
 * Catat pembayaran iuran anggota untuk bulan 'YYYY-MM'.
 * @param {string} chatId @param {string} nomor @param {string} bulan
 * @returns {{ nomor: string, bulan: string, jumlah: number, tanggal: string, ts: number }}
 */
export function iuranBayar(chatId, nomor, bulan) {
  const b = cekBulan(bulan);
  const no = String(nomor ?? '').trim();
  const anggota = dataIuran(chatId).anggota[no];
  if (!anggota) throw new Error('Anggota belum terdaftar. Tambah dulu lewat .iuran anggota.');
  anggota.bayar[b] = { jumlah: anggota.nominal, tanggal: wibToday(), ts: Date.now() };
  iuranStore.save();
  return { nomor: no, bulan: b, ...anggota.bayar[b] };
}

/**
 * Daftar anggota yang belum bayar pada bulan tsb.
 * @param {string} chatId @param {string} bulan
 * @returns {Array<{ nomor: string, nominal: number }>}
 */
export function iuranTagihan(chatId, bulan) {
  const b = cekBulan(bulan);
  const anggota = dataIuran(chatId).anggota;
  return Object.entries(anggota)
    .filter(([, a]) => !a.bayar[b])
    .map(([no, a]) => ({ nomor: no, nominal: a.nominal }));
}

/**
 * Rekap iuran: sudah/belum bayar untuk bulan (default bulan WIB berjalan).
 * @param {string} chatId
 * @param {string} [bulan] 'YYYY-MM'
 * @returns {RekapIuran}
 */
export function iuranRekap(chatId, bulan) {
  const b = bulan == null ? wibToday().slice(0, 7) : cekBulan(bulan);
  const anggota = dataIuran(chatId).anggota;
  let sudahBayar = 0;
  let nominalSudah = 0;
  let nominalBelum = 0;
  const daftarBelum = [];
  for (const [no, a] of Object.entries(anggota)) {
    const bayar = a.bayar[b];
    if (bayar) {
      sudahBayar += 1;
      nominalSudah += bayar.jumlah;
    } else {
      nominalBelum += a.nominal;
      daftarBelum.push({ nomor: no, nominal: a.nominal });
    }
  }
  return { bulan: b, sudahBayar, nominalSudah, belumBayar: daftarBelum.length, nominalBelum, daftarBelum };
}

/**
 * Format rekap iuran untuk balasan chat.
 * @param {RekapIuran|null} rekap
 */
export function formatIuran(rekap) {
  if (!rekap) return '';
  const daftar = rekap.daftarBelum.length
    ? rekap.daftarBelum
        .slice(0, 15)
        .map((a) => `◉ ${a.nomor} — ${rupiah(a.nominal)}`)
        .join('\n') + (rekap.daftarBelum.length > 15 ? `\n… +${rekap.daftarBelum.length - 15} anggota lain` : '')
    : '◉ (semua anggota sudah bayar)';
  return (
    `💰 *Iuran ${rekap.bulan}*\n` +
    `◉ Sudah bayar: ${rekap.sudahBayar} orang — ${rupiah(rekap.nominalSudah)}\n` +
    `◉ Belum bayar: ${rekap.belumBayar} orang — ${rupiah(rekap.nominalBelum)}\n\n` +
    daftar
  );
}
