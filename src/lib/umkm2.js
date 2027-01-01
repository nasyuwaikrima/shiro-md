// Fitur UMKM keuangan lanjutan (7 fitur, tanpa jaringan): pajak jual beli
// saham, pencatat polis & klaim asuransi (persisten polis.json), kalkulator
// bunga efektif pinjaman online, pengingat jatuh tempo kartu kredit
// (persisten kartu-kredit.json), CRM mini (persisten crm.json), program
// loyalitas pelanggan (persisten loyalitas.json), dan komisi reseller.
// Dipakai command .sahamtax / .polis / .pinjol / .kartuku / .crm / .loyal / .komisi.

import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { DATA_DIR } from '../paths.js';
import { JsonStore } from '../infrastructure/storage/json-store.js';

export const POLIS_DB = path.join(DATA_DIR, 'polis.json');
export const KARTU_KREDIT_DB = path.join(DATA_DIR, 'kartu-kredit.json');
export const CRM_DB = path.join(DATA_DIR, 'crm.json');
export const LOYALITAS_DB = path.join(DATA_DIR, 'loyalitas.json');

const DISCLAIMER = 'Estimasi edukasi — tarif & aturan resmi cek OJK/bursa (IDX).';
const DISCLAIMER_KOMISI =
  'Estimasi edukasi — komisi mengikuti kesepakatan reseller/merchant masing-masing.';

const WIB_OFFSET_MS = 7 * 60 * 60_000;

export const SAHAM_LEMBAR_PER_LOT = 100;
/** Persen pajak final jual (sell tax) — tarif edukasi generik T+2. */
export const SAHAM_TARIF_FINAL = 0.1;
/** Persen levyPX — tarif edukasi generik. */
export const SAHAM_TARIF_LEVY = 0.03;
/** Persen total pajak jual = final + levy. */
export const SAHAM_TARIF_TOTAL = 0.13;

export const POLIS_JENIS = ['jiwa', 'kesehatan', 'kendaraan', 'properti'];
export const POLIS_MAKS = 20;
export const POLIS_KLAIM_STATUS = ['diajukan', 'proses', 'cair', 'ditolak'];

/** Batas bunga harian pinjol legal versi OJK. */
export const PINJOL_MAKS_HARIAN = 0.4;

export const KARTU_MAKS = 8;
export const KARTU_SEGERA_HARI = 3;

export const CRM_MAKS = 100;
export const CRM_ORDER_MAKS = 500;

/** Rp belanja untuk 1 poin loyalitas. */
export const LOYAL_RP_PER_POIN = 10_000;
export const LOYAL_TIER = [
  { min: 0, nama: 'Bronze' },
  { min: 50, nama: 'Silver' },
  { min: 200, nama: 'Gold' },
  { min: 500, nama: 'Platinum' },
];

export const KOMISI_OMZET_MAKS = 10_000_000;

/** @typedef {'jiwa'|'kesehatan'|'kendaraan'|'properti'} JenisPolis */
/** @typedef {'diajukan'|'proses'|'cair'|'ditolak'} StatusKlaim */
/** @typedef {'Bronze'|'Silver'|'Gold'|'Platinum'} TierLoyal */

const polisStore = new JsonStore({ file: POLIS_DB });
const polisDb = polisStore.load();

const kartuStore = new JsonStore({ file: KARTU_KREDIT_DB });
const kartuDb = kartuStore.load();

const crmStore = new JsonStore({ file: CRM_DB });
const crmDb = crmStore.load();

const loyalStore = new JsonStore({ file: LOYALITAS_DB });
const loyalDb = loyalStore.load();

// ── Helper umum ─────────────────────────────────────────────────────────────

/** @param {unknown} v @returns {string} */
function bersih(v) {
  return String(v ?? '').replace(/\s+/g, ' ').trim();
}

/** @param {number} n @returns {string} */
function rupiah(n) {
  return `Rp ${Math.round(Math.abs(n)).toLocaleString('id-ID')}`;
}

/** Rupiah dengan tanda minus di depan untuk nilai negatif. */
/** @param {number} n @returns {string} */
function rupiahTanda(n) {
  return n < 0 ? `-Rp ${Math.round(Math.abs(n)).toLocaleString('id-ID')}` : `Rp ${Math.round(n).toLocaleString('id-ID')}`;
}

/** @param {number} n @param {number} [d] @returns {string} */
function angkaDes(n, d = 2) {
  return Number(n).toLocaleString('id-ID', { maximumFractionDigits: d });
}

/**
 * @param {unknown} nilai
 * @param {string} pesan
 * @param {number} min
 * @param {number} maks
 * @returns {number}
 */
function angkaInt(nilai, pesan, min, maks) {
  const n = Math.round(Number(nilai));
  if (!Number.isFinite(n) || n < min || n > maks) throw new Error(pesan);
  return n;
}

/** Seperti angkaInt tapi mempertahankan maksimal 4 desimal. */
/**
 * @param {unknown} nilai
 * @param {string} pesan
 * @param {number} min
 * @param {number} maks
 * @returns {number}
 */
function angkaDesimal(nilai, pesan, min, maks) {
  const n = Number(nilai);
  if (!Number.isFinite(n) || n < min || n > maks) throw new Error(pesan);
  return Math.round(n * 10_000) / 10_000;
}

/**
 * @param {unknown} nilai
 * @param {string} label
 * @param {number} maks
 * @returns {string}
 */
function wajibTeks(nilai, label, maks) {
  const s = bersih(nilai);
  if (!s) throw new Error(`${label} wajib diisi.`);
  if (s.length > maks) throw new Error(`${label} maksimal ${maks} karakter.`);
  return s;
}

/** @param {unknown} userId @returns {string} */
function wajibUserId(userId) {
  return wajibTeks(userId, 'ID pengguna', 60);
}

/** @param {number} [now] @returns {string} */
function wibToday(now = Date.now()) {
  const d = new Date(now + WIB_OFFSET_MS);
  const mm = String(d.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(d.getUTCDate()).padStart(2, '0');
  return `${d.getUTCFullYear()}-${mm}-${dd}`;
}

/**
 * @param {string[]} taken
 * @param {string} prefix
 * @param {number} len
 * @returns {string}
 */
function idUnik(taken, prefix, len) {
  const ada = new Set(taken);
  let id = `${prefix}-${randomUUID().slice(0, len)}`;
  while (ada.has(id)) id = `${prefix}-${randomUUID().slice(0, len)}`;
  return id;
}

/** Selisih hari (WIB) ke tanggal tagih berikutnya; 0 = hari ini. */
/**
 * @param {number} tanggalTagih 1-28
 * @param {number} now epoch ms
 * @returns {number}
 */
function hariKeTagih(tanggalTagih, now) {
  const waktu = Number.isFinite(Number(now)) && Number(now) > 0 ? Number(now) : Date.now();
  const wib = new Date(waktu + WIB_OFFSET_MS);
  const tahun = wib.getUTCFullYear();
  const bulan = wib.getUTCMonth();
  const tgl = wib.getUTCDate();
  if (tanggalTagih >= tgl) return tanggalTagih - tgl;
  const hariBulanIni = new Date(Date.UTC(tahun, bulan + 1, 0)).getUTCDate();
  return hariBulanIni - tgl + tanggalTagih;
}

// ── #311 Pajak jual beli saham ──────────────────────────────────────────────

/**
 * @typedef {Object} RincianSaham
 * @property {string} nama
 * @property {number} nilai
 */

/**
 * @typedef {Object} HasilPajakSaham
 * @property {number} lot
 * @property {number} lembar
 * @property {number} nilaiBeli
 * @property {number} nilaiJual
 * @property {number} profit
 * @property {number} pajakFinal
 * @property {number} levy
 * @property {number} pajak
 * @property {number} labaBersih
 * @property {RincianSaham[]} rincian
 */

/**
 * Estimasi pajak jual saham: sell final tax 0,1% + levy 0,03% = total 0,13%
 * dari nilai jual (tarif edukasi generik T+2; pajak tetap ditarik walau rugi).
 * @param {{ hargaBeli: number, hargaJual: number, lot?: number }} opts
 * @returns {HasilPajakSaham}
 */
export function pajakSaham(opts) {
  const d = opts ?? {};
  const beli = angkaInt(d.hargaBeli, 'Harga beli harus angka 50-100000000.', 50, 100_000_000);
  const jual = angkaInt(d.hargaJual, 'Harga jual harus angka 50-100000000.', 50, 100_000_000);
  const lot = angkaInt(d.lot ?? 1, 'Lot harus angka 1-10000.', 1, 10_000);
  const lembar = lot * SAHAM_LEMBAR_PER_LOT;
  const nilaiBeli = beli * lembar;
  const nilaiJual = jual * lembar;
  const profit = nilaiJual - nilaiBeli;
  const pajakFinal = Math.round((nilaiJual * SAHAM_TARIF_FINAL) / 100);
  const levy = Math.round((nilaiJual * SAHAM_TARIF_LEVY) / 100);
  const pajak = pajakFinal + levy;
  const labaBersih = profit - pajak;
  /** @type {RincianSaham[]} */
  const rincian = [
    { nama: 'Nilai beli', nilai: nilaiBeli },
    { nama: 'Nilai jual', nilai: nilaiJual },
    { nama: 'Profit bruto', nilai: profit },
    { nama: 'Pajak final jual 0,1%', nilai: pajakFinal },
    { nama: 'Levy 0,03%', nilai: levy },
    { nama: 'Total pajak jual 0,13%', nilai: pajak },
    { nama: 'Laba bersih', nilai: labaBersih },
  ];
  return { lot, lembar, nilaiBeli, nilaiJual, profit, pajakFinal, levy, pajak, labaBersih, rincian };
}

/**
 * Format pajak saham untuk balasan chat.
 * @param {HasilPajakSaham|null} hasil
 */
export function formatPajakSaham(hasil) {
  if (!hasil) return '';
  const rows = hasil.rincian.map((r) => `◉ ${r.nama} : ${rupiahTanda(r.nilai)}`).join('\n');
  return (
    `📈 *Pajak Jual Saham*\n` +
    `◉ Lot : ${hasil.lot} (${hasil.lembar} lembar)\n` +
    `${rows}\n` +
    `◉ Catatan: pajak final jual tetap ditarik walau rugi.\n` +
    `_${DISCLAIMER}_`
  );
}

// ── #312 Pencatat polis & klaim asuransi ────────────────────────────────────

/**
 * @typedef {Object} KlaimPolis
 * @property {string} ref ID 'kl-xxxxx'
 * @property {number} jumlah
 * @property {string} kronologi
 * @property {StatusKlaim} status
 * @property {string} dibuat 'YYYY-MM-DD' WIB
 * @property {number} ts epoch ms
 */

/**
 * @typedef {Object} Polis
 * @property {string} ref ID 'pl-xxxxx'
 * @property {JenisPolis} jenis
 * @property {number} premi
 * @property {number} tagihHari 1-28
 * @property {string} perusahaan
 * @property {KlaimPolis[]} klaim
 * @property {string} dibuat 'YYYY-MM-DD' WIB
 * @property {number} ts epoch ms
 */

/** @typedef {KlaimPolis & { polisRef: string, jenis: JenisPolis }} InfoKlaim */

/**
 * @typedef {Object} RekapPolis
 * @property {number} total total premi bulanan
 * @property {number} jumlah
 * @property {number} jumlahKlaim
 */

/** @param {unknown} userId @returns {any[]} */
function dataPolis(userId) {
  const key = `polis:${userId}`;
  if (!polisDb[key]) polisDb[key] = [];
  return polisDb[key];
}

/** @returns {void} */
function simpanPolis() {
  polisStore.write(polisDb);
}

/**
 * Cari polis by ref id atau jenis (case-insensitive).
 * @param {unknown} userId
 * @param {unknown} ref
 * @returns {Polis}
 */
function cariPolis(userId, ref) {
  const key = bersih(ref).toLowerCase();
  const rec = (polisDb[`polis:${userId}`] || []).find(
    (p) => p.ref.toLowerCase() === key || p.jenis === key,
  );
  if (!rec) throw new Error(`Polis "${bersih(ref)}" tidak ditemukan.`);
  return rec;
}

/**
 * Tambah polis asuransi (maks 20 per pengguna), persisten di polis.json.
 * @param {string} userId
 * @param {{ jenis: string, premi: number, tagihHari: number, perusahaan?: string }} opts
 * @returns {Polis}
 */
export function polisAdd(userId, opts) {
  const d = opts ?? {};
  const uid = wajibUserId(userId);
  const jenisRaw = bersih(d.jenis).toLowerCase();
  if (!POLIS_JENIS.includes(jenisRaw)) {
    throw new Error(`Jenis polis "${bersih(d.jenis)}" tidak dikenal. Pilihan: ${POLIS_JENIS.join(', ')}.`);
  }
  const premi = angkaInt(d.premi, 'Premi harus angka 1000-1000000000.', 1000, 1_000_000_000);
  const tagihHari = angkaInt(d.tagihHari, 'Tanggal tagih harus angka 1-28.', 1, 28);
  const perusahaan = bersih(d.perusahaan).slice(0, 60);
  const list = dataPolis(uid);
  if (list.length >= POLIS_MAKS) {
    throw new Error(`Maksimal ${POLIS_MAKS} polis per pengguna.`);
  }
  const rec = {
    ref: idUnik(list.map((p) => p.ref), 'pl', 5),
    jenis: /** @type {JenisPolis} */ (jenisRaw),
    premi,
    tagihHari,
    perusahaan,
    klaim: [],
    dibuat: wibToday(),
    ts: Date.now(),
  };
  list.push(rec);
  simpanPolis();
  return { ...rec, klaim: [] };
}

/**
 * Daftar polis pengguna beserta riwayat klaimnya.
 * @param {string} userId
 * @returns {Array<Polis>}
 */
export function polisList(userId) {
  const uid = wajibUserId(userId);
  return (polisDb[`polis:${uid}`] || []).map((p) => ({
    ...p,
    klaim: p.klaim.map((k) => ({ ...k })),
  }));
}

/**
 * Ajukan klaim atas sebuah polis; status awal 'diajukan'.
 * @param {string} userId
 * @param {string} ref ref polis (id atau jenis)
 * @param {{ jumlah: number, kronologi: string }} opts
 * @returns {InfoKlaim}
 */
export function polisKlaim(userId, ref, opts) {
  const d = opts ?? {};
  const uid = wajibUserId(userId);
  const polis = cariPolis(uid, ref);
  const jumlah = angkaInt(d.jumlah, 'Jumlah klaim harus angka 1000-10000000000.', 1000, 10_000_000_000);
  const kronologi = wajibTeks(d.kronologi, 'Kronologi klaim', 300);
  const klaim = {
    ref: idUnik(polis.klaim.map((k) => k.ref), 'kl', 5),
    jumlah,
    kronologi,
    status: /** @type {StatusKlaim} */ ('diajukan'),
    dibuat: wibToday(),
    ts: Date.now(),
  };
  polis.klaim.push(klaim);
  simpanPolis();
  return { ...klaim, polisRef: polis.ref, jenis: polis.jenis };
}

/**
 * Ubah status klaim by ref klaim (dicari di semua polis milik pengguna).
 * @param {string} userId
 * @param {string} ref ref klaim 'kl-xxxxx'
 * @param {string} status diajukan|proses|cair|ditolak
 * @returns {InfoKlaim}
 */
export function polisKlaimStatus(userId, ref, status) {
  const uid = wajibUserId(userId);
  const st = bersih(status).toLowerCase();
  if (!POLIS_KLAIM_STATUS.includes(st)) {
    throw new Error(`Status klaim "${bersih(status)}" tidak dikenal. Pilihan: ${POLIS_KLAIM_STATUS.join(', ')}.`);
  }
  const kunci = bersih(ref).toLowerCase();
  for (const p of polisDb[`polis:${uid}`] || []) {
    const klaim = p.klaim.find((k) => k.ref.toLowerCase() === kunci);
    if (klaim) {
      klaim.status = /** @type {StatusKlaim} */ (st);
      simpanPolis();
      return { ...klaim, polisRef: p.ref, jenis: p.jenis };
    }
  }
  throw new Error(`Klaim "${bersih(ref)}" tidak ditemukan.`);
}

/**
 * Total premi bulanan semua polis pengguna.
 * @param {string} userId
 * @returns {RekapPolis}
 */
export function polisTotal(userId) {
  const uid = wajibUserId(userId);
  const list = polisDb[`polis:${uid}`] || [];
  return {
    total: list.reduce((s, p) => s + p.premi, 0),
    jumlah: list.length,
    jumlahKlaim: list.reduce((s, p) => s + p.klaim.length, 0),
  };
}

/**
 * Format daftar polis untuk balasan chat.
 * @param {Array<Polis>|null} list
 */
export function formatPolis(list) {
  if (!list) return '';
  if (!list.length) return '🪪 *Polis Asuransi*\n◉ (kosong)';
  const rows = list
    .map((p) => {
      const perusahaan = p.perusahaan ? ` (${p.perusahaan})` : '';
      const klaim = p.klaim.length ? ` — ${p.klaim.length} klaim` : '';
      return `◉ \`${p.ref}\` [${p.jenis}]${perusahaan} — premi ${rupiah(p.premi)}/bln, tagih tgl ${p.tagihHari}${klaim}`;
    })
    .join('\n');
  return `🪪 *Polis Asuransi*\n${rows}`;
}

/**
 * Format rekap total premi untuk balasan chat.
 * @param {RekapPolis|null} rekap
 */
export function formatPolisTotal(rekap) {
  if (!rekap) return '';
  return (
    `🪪 *Total Premi Asuransi*\n` +
    `◉ Total premi bulanan : ${rupiah(rekap.total)}\n` +
    `◉ Jumlah polis        : ${rekap.jumlah}\n` +
    `◉ Klaim tercatat      : ${rekap.jumlahKlaim}`
  );
}

/**
 * Format detail klaim untuk balasan chat.
 * @param {InfoKlaim|null} klaim
 */
export function formatPolisKlaim(klaim) {
  if (!klaim) return '';
  return (
    `🧾 *Klaim Asuransi*\n` +
    `◉ Ref       : \`${klaim.ref}\`\n` +
    `◉ Polis     : ${klaim.polisRef} (${klaim.jenis})\n` +
    `◉ Jumlah    : ${rupiah(klaim.jumlah)}\n` +
    `◉ Status    : ${klaim.status}\n` +
    `◉ Kronologi : ${klaim.kronologi}`
  );
}

// ── #314 Bunga efektif pinjaman online ──────────────────────────────────────

/**
 * @typedef {Object} HasilBunga
 * @property {number|null} pokok
 * @property {'harian'|'bulanan'} input
 * @property {number} harian persen per hari
 * @property {number} bulanan persen per bulan
 * @property {number} tahunan persen per tahun (APR)
 * @property {number|null} bungaHarianRp
 * @property {number|null} bungaBulananRp
 * @property {number|null} tenorHari
 * @property {number|null} totalBunga
 * @property {'legal'|'ilegal'} statusLegal
 * @property {string} peringatan
 */

/**
 * Konversi bunga flat pinjaman online ke harian/bulanan/tahunan (APR).
 * Isi salah satu: bungaHarian (mis. 0.3 = 0,3%/hari → APR = harian × 365)
 * atau flat bulanan (mis. 9 = 9%/bulan → tahunan = flat × 12).
 * @param {{ pokok?: number, bungaHarian?: number, tenorHari?: number, flat?: number }} opts
 * @returns {HasilBunga}
 */
export function bungaEfektif(opts) {
  const d = opts ?? {};
  const adaHarian = d.bungaHarian != null && String(d.bungaHarian).trim() !== '';
  const adaFlat = d.flat != null && String(d.flat).trim() !== '';
  if (!adaHarian && !adaFlat) {
    throw new Error('Isi bungaHarian (mis. 0.3 untuk 0,3%/hari) atau flat bulanan (mis. 9 untuk 9%/bulan).');
  }
  if (adaHarian && adaFlat) {
    throw new Error('Pilih salah satu: bungaHarian (%/hari) atau flat (%/bulan).');
  }

  /** @type {'harian'|'bulanan'} */
  let input;
  let harian;
  let bulanan;
  let tahunan;
  if (adaHarian) {
    input = 'harian';
    harian = angkaDesimal(d.bungaHarian, 'Bunga harian harus angka 0.01-2 (% per hari).', 0.01, 2);
    bulanan = Math.round(harian * 30 * 100) / 100;
    tahunan = Math.round(harian * 365 * 100) / 100;
  } else {
    input = 'bulanan';
    const flat = angkaDesimal(d.flat, 'Flat bulanan harus angka 0.3-60 (% per bulan).', 0.3, 60);
    bulanan = flat;
    harian = Math.round((flat / 30) * 10_000) / 10_000;
    tahunan = Math.round(flat * 12 * 100) / 100;
  }

  const adaPokok = d.pokok != null && String(d.pokok).trim() !== '';
  /** @type {number|null} */
  let pokok = null;
  /** @type {number|null} */
  let bungaHarianRp = null;
  /** @type {number|null} */
  let bungaBulananRp = null;
  /** @type {number|null} */
  let tenorHari = null;
  /** @type {number|null} */
  let totalBunga = null;
  if (adaPokok) {
    pokok = angkaInt(d.pokok, 'Pokok pinjaman harus angka 1000-10000000000.', 1000, 10_000_000_000);
    bungaHarianRp = Math.round((pokok * harian) / 100);
    bungaBulananRp = Math.round((pokok * bulanan) / 100);
    if (d.tenorHari != null && String(d.tenorHari).trim() !== '') {
      tenorHari = angkaInt(d.tenorHari, 'Tenor harus angka 1-3650 hari.', 1, 3650);
      totalBunga = bungaHarianRp * tenorHari;
    }
  }

  return {
    pokok,
    input,
    harian,
    bulanan,
    tahunan,
    bungaHarianRp,
    bungaBulananRp,
    tenorHari,
    totalBunga,
    statusLegal: /** @type {'legal'|'ilegal'} */ (harian <= PINJOL_MAKS_HARIAN ? 'legal' : 'ilegal'),
    peringatan: 'Pinjol legal maksimal bunga 0,4%/hari (OJK) — pinjam hanya dari lembaga berizin.',
  };
}

/**
 * Format bunga efektif untuk balasan chat.
 * @param {HasilBunga|null} hasil
 */
export function formatBungaEfektif(hasil) {
  if (!hasil) return '';
  const baris = [
    '💸 *Bunga Efektif Pinjaman*',
    '',
    `◉ Input : ${hasil.input === 'harian' ? `harian ${angkaDes(hasil.harian, 4)}%/hari` : `flat ${angkaDes(hasil.bulanan)}%/bulan`}`,
    `◉ Harian : ${angkaDes(hasil.harian, 4)}%`,
    `◉ Bulanan : ${angkaDes(hasil.bulanan)}%`,
    `◉ Tahunan (APR) : ${angkaDes(hasil.tahunan)}%`,
  ];
  if (hasil.pokok != null) {
    baris.push(
      `◉ Pokok : ${rupiah(hasil.pokok)}`,
      `◉ Bunga/hari : ${rupiah(hasil.bungaHarianRp ?? 0)}`,
      `◉ Bunga/bulan : ${rupiah(hasil.bungaBulananRp ?? 0)}`,
    );
    if (hasil.tenorHari != null && hasil.totalBunga != null) {
      baris.push(`◉ Total bunga ${hasil.tenorHari} hari : ${rupiah(hasil.totalBunga)}`);
    }
  }
  baris.push(
    `◉ Status : ${hasil.statusLegal === 'legal' ? 'legal (di bawah batas OJK)' : 'ILEGAL — di atas batas 0,4%/hari'}`,
    `◉ ${hasil.peringatan}`,
    '',
    `_${DISCLAIMER}_`,
  );
  return baris.join('\n');
}

// ── #315 Pengingat jatuh tempo kartu kredit ─────────────────────────────────

/**
 * @typedef {Object} KartuKredit
 * @property {string} ref ID 'kc-xxxxx'
 * @property {string} nama
 * @property {number} tagihHari 1-28
 * @property {number|null} limit
 * @property {number|null} totalTagihan
 * @property {string} dibuat 'YYYY-MM-DD' WIB
 * @property {number} ts epoch ms
 */

/** @typedef {{ hariLagi: number, status: 'segera'|'aman' }} StatusTempoKartu */
/** @typedef {KartuKredit & StatusTempoKartu} KartuStatus */

/** @param {unknown} userId @returns {any[]} */
function dataKartu(userId) {
  const key = `kk:${userId}`;
  if (!kartuDb[key]) kartuDb[key] = [];
  return kartuDb[key];
}

/** @returns {void} */
function simpanKartu() {
  kartuStore.write(kartuDb);
}

/**
 * Cari kartu by ref id atau nama (case-insensitive).
 * @param {any[]} list
 * @param {unknown} ref
 * @returns {KartuKredit|null}
 */
function cariKartu(list, ref) {
  const key = bersih(ref).toLowerCase();
  return list.find((k) => k.ref.toLowerCase() === key || k.nama.toLowerCase() === key) ?? null;
}

/**
 * Tambah kartu kredit (maks 8 per pengguna), persisten di kartu-kredit.json.
 * @param {string} userId
 * @param {{ nama: string, tagihHari: number, limit?: number, totalTagihan?: number }} opts
 * @returns {KartuKredit}
 */
export function kartuAdd(userId, opts) {
  const d = opts ?? {};
  const uid = wajibUserId(userId);
  const nama = wajibTeks(d.nama, 'Nama kartu', 40);
  const tagihHari = angkaInt(d.tagihHari, 'Tanggal tagih harus angka 1-28.', 1, 28);
  const limit = d.limit == null || String(d.limit).trim() === ''
    ? null
    : angkaInt(d.limit, 'Limit kartu harus angka 0-10000000000.', 0, 10_000_000_000);
  const totalTagihan = d.totalTagihan == null || String(d.totalTagihan).trim() === ''
    ? null
    : angkaInt(d.totalTagihan, 'Total tagihan harus angka 0-10000000000.', 0, 10_000_000_000);
  const list = dataKartu(uid);
  if (list.length >= KARTU_MAKS) {
    throw new Error(`Maksimal ${KARTU_MAKS} kartu per pengguna.`);
  }
  if (cariKartu(list, nama)) throw new Error(`Kartu "${nama}" sudah terdaftar.`);
  const rec = {
    ref: idUnik(list.map((k) => k.ref), 'kc', 5),
    nama,
    tagihHari,
    limit,
    totalTagihan,
    dibuat: wibToday(),
    ts: Date.now(),
  };
  list.push(rec);
  simpanKartu();
  return { ...rec };
}

/**
 * Daftar kartu + hitungan hari ke tanggal tagih berikutnya (zona WIB).
 * @param {string} userId
 * @param {number} [now] epoch ms, default sekarang
 * @returns {Array<KartuStatus>}
 */
export function kartuList(userId, now = Date.now()) {
  const uid = wajibUserId(userId);
  return (kartuDb[`kk:${uid}`] || []).map((k) => {
    const hariLagi = hariKeTagih(k.tagihHari, now);
    return {
      ...k,
      hariLagi,
      status: /** @type {'segera'|'aman'} */ (hariLagi <= KARTU_SEGERA_HARI ? 'segera' : 'aman'),
    };
  });
}

/**
 * Update total tagihan kartu by ref (id atau nama).
 * @param {string} userId
 * @param {string} ref
 * @param {number} totalTagihan
 * @returns {KartuStatus}
 */
export function kartuUpdate(userId, ref, totalTagihan) {
  const uid = wajibUserId(userId);
  const rec = cariKartu(dataKartu(uid), ref);
  if (!rec) throw new Error(`Kartu "${bersih(ref)}" tidak ditemukan.`);
  rec.totalTagihan = angkaInt(totalTagihan, 'Total tagihan harus angka 0-10000000000.', 0, 10_000_000_000);
  simpanKartu();
  const hariLagi = hariKeTagih(rec.tagihHari, Date.now());
  return {
    ...rec,
    hariLagi,
    status: /** @type {'segera'|'aman'} */ (hariLagi <= KARTU_SEGERA_HARI ? 'segera' : 'aman'),
  };
}

/**
 * Hapus kartu by ref (id atau nama, case-insensitive).
 * @param {string} userId
 * @param {string} ref
 * @returns {boolean}
 */
export function kartuHapus(userId, ref) {
  const uid = wajibUserId(userId);
  const key = bersih(ref).toLowerCase();
  const list = kartuDb[`kk:${uid}`] || [];
  const sisa = list.filter((k) => k.ref.toLowerCase() !== key && k.nama.toLowerCase() !== key);
  if (sisa.length === list.length) return false;
  kartuDb[`kk:${uid}`] = sisa;
  simpanKartu();
  return true;
}

/**
 * Format daftar kartu kredit untuk balasan chat.
 * @param {Array<KartuStatus>|null} list
 */
export function formatKartuKredit(list) {
  if (!list) return '';
  if (!list.length) return '💳 *Kartu Kredit*\n◉ (kosong)';
  const rows = list
    .map((k) => {
      const kapan = k.hariLagi === 0 ? 'hari ini' : `${k.hariLagi} hari lagi`;
      const tagihan = k.totalTagihan != null ? ` — tagihan ${rupiah(k.totalTagihan)}` : '';
      const limit = k.limit != null ? ` / limit ${rupiah(k.limit)}` : '';
      return `◉ \`${k.ref}\` ${k.nama} — tagih tgl ${k.tagihHari} (${kapan}, ${k.status})${tagihan}${limit}`;
    })
    .join('\n');
  return `💳 *Kartu Kredit*\n${rows}`;
}

// ── #319 CRM mini ───────────────────────────────────────────────────────────

/**
 * @typedef {Object} OrderCrm
 * @property {string} id ID 'co-xxxxx'
 * @property {string} item
 * @property {number} nilai
 * @property {number} ts epoch ms
 */

/**
 * @typedef {Object} PelangganCrm
 * @property {string} nama
 * @property {string} hp
 * @property {string} catatan
 * @property {OrderCrm[]} orders
 * @property {string} dibuat 'YYYY-MM-DD' WIB
 * @property {number} ts epoch ms
 */

/**
 * @typedef {Object} RekapCrm
 * @property {string} nama
 * @property {string} hp
 * @property {string} catatan
 * @property {number} jumlahOrder
 * @property {number} totalBelanja
 */

/** @typedef {OrderCrm & { nama: string, jumlahOrder: number, totalBelanja: number }} HasilOrderCrm */

/**
 * @typedef {Object} InfoCrm
 * @property {string} nama
 * @property {string} hp
 * @property {string} catatan
 * @property {string} dibuat
 * @property {number} jumlahOrder
 * @property {number} totalBelanja
 * @property {OrderCrm|null} lastOrder
 */

/** @param {unknown} userId @returns {any[]} */
function dataCrm(userId) {
  const key = `crm:${userId}`;
  if (!crmDb[key]) crmDb[key] = [];
  return crmDb[key];
}

/** @returns {void} */
function simpanCrm() {
  crmStore.write(crmDb);
}

/** Nomor HP opsional: jika diisi wajib 6-15 digit (tanda -/spasi diizinkan). */
/** @param {unknown} hp @returns {string} */
function hpValid(hp) {
  const s = bersih(hp);
  if (!s) return '';
  const digits = s.replace(/\D/g, '');
  if (digits.length < 6 || digits.length > 15) {
    throw new Error('Nomor HP wajib 6-15 digit (boleh ada tanda - atau spasi).');
  }
  return s;
}

/**
 * Cari pelanggan by nama (case-insensitive).
 * @param {any[]} list
 * @param {unknown} nama
 * @returns {PelangganCrm|null}
 */
function cariPelanggan(list, nama) {
  const key = bersih(nama).toLowerCase();
  return list.find((p) => p.nama.toLowerCase() === key) ?? null;
}

/** @param {PelangganCrm} p @returns {RekapCrm} */
function rekapPelanggan(p) {
  return {
    nama: p.nama,
    hp: p.hp,
    catatan: p.catatan,
    jumlahOrder: p.orders.length,
    totalBelanja: p.orders.reduce((s, o) => s + o.nilai, 0),
  };
}

/**
 * Tambah pelanggan (maks 100 per pengguna, nama unik case-insensitive),
 * persisten di crm.json.
 * @param {string} userId
 * @param {{ nama: string, hp?: string, catatan?: string }} opts
 * @returns {PelangganCrm}
 */
export function crmAdd(userId, opts) {
  const d = opts ?? {};
  const uid = wajibUserId(userId);
  const nama = wajibTeks(d.nama, 'Nama pelanggan', 60);
  const hp = hpValid(d.hp);
  const catatan = bersih(d.catatan).slice(0, 200);
  const list = dataCrm(uid);
  if (list.length >= CRM_MAKS) {
    throw new Error(`Maksimal ${CRM_MAKS} pelanggan per pengguna.`);
  }
  if (cariPelanggan(list, nama)) throw new Error(`Pelanggan "${nama}" sudah terdaftar.`);
  const rec = { nama, hp, catatan, orders: [], dibuat: wibToday(), ts: Date.now() };
  list.push(rec);
  simpanCrm();
  return { ...rec, orders: [] };
}

/**
 * Catat order pelanggan (pelanggan harus sudah terdaftar).
 * @param {string} userId
 * @param {string} nama
 * @param {{ item: string, nilai: number }} opts
 * @returns {HasilOrderCrm}
 */
export function crmOrder(userId, nama, opts) {
  const d = opts ?? {};
  const uid = wajibUserId(userId);
  const list = dataCrm(uid);
  const pelanggan = cariPelanggan(list, nama);
  if (!pelanggan) {
    throw new Error(`Pelanggan "${bersih(nama)}" tidak ditemukan. Daftar dulu sebelum catat order.`);
  }
  const item = wajibTeks(d.item, 'Item order', 60);
  const nilai = angkaInt(d.nilai, 'Nilai order harus angka 1-10000000000.', 1, 10_000_000_000);
  if (pelanggan.orders.length >= CRM_ORDER_MAKS) {
    throw new Error(`Maksimal ${CRM_ORDER_MAKS} order per pelanggan.`);
  }
  const order = {
    id: idUnik(list.flatMap((p) => p.orders.map((o) => o.id)), 'co', 5),
    item,
    nilai,
    ts: Date.now(),
  };
  pelanggan.orders.push(order);
  simpanCrm();
  return {
    ...order,
    nama: pelanggan.nama,
    jumlahOrder: pelanggan.orders.length,
    totalBelanja: rekapPelanggan(pelanggan).totalBelanja,
  };
}

/**
 * Detail pelanggan: total belanja + order terakhir.
 * @param {string} userId
 * @param {string} nama
 * @returns {InfoCrm}
 */
export function crmInfo(userId, nama) {
  const uid = wajibUserId(userId);
  const pelanggan = cariPelanggan(crmDb[`crm:${uid}`] || [], nama);
  if (!pelanggan) throw new Error(`Pelanggan "${bersih(nama)}" tidak ditemukan.`);
  const lastOrder = pelanggan.orders.length
    ? { ...pelanggan.orders[pelanggan.orders.length - 1] }
    : null;
  return {
    nama: pelanggan.nama,
    hp: pelanggan.hp,
    catatan: pelanggan.catatan,
    dibuat: pelanggan.dibuat,
    jumlahOrder: pelanggan.orders.length,
    totalBelanja: rekapPelanggan(pelanggan).totalBelanja,
    lastOrder,
  };
}

/**
 * Peringkat pelanggan by total belanja.
 * @param {string} userId
 * @param {number} [n] default 5
 * @returns {Array<RekapCrm>}
 */
export function crmTop(userId, n = 5) {
  const uid = wajibUserId(userId);
  const jumlah = angkaInt(n, 'Jumlah peringkat harus angka 1-100.', 1, 100);
  return (crmDb[`crm:${uid}`] || [])
    .map((p) => rekapPelanggan(p))
    .sort((a, b) => b.totalBelanja - a.totalBelanja || a.nama.localeCompare(b.nama))
    .slice(0, jumlah);
}

/**
 * Cari pelanggan by kata kunci di nama/hp/catatan.
 * @param {string} userId
 * @param {string} kata
 * @returns {Array<RekapCrm>}
 */
export function crmCari(userId, kata) {
  const uid = wajibUserId(userId);
  const q = wajibTeks(kata, 'Kata kunci pencarian', 60).toLowerCase();
  return (crmDb[`crm:${uid}`] || [])
    .filter(
      (p) =>
        p.nama.toLowerCase().includes(q) ||
        (p.hp && p.hp.toLowerCase().includes(q)) ||
        (p.catatan && p.catatan.toLowerCase().includes(q)),
    )
    .map((p) => rekapPelanggan(p));
}

/**
 * Format detail pelanggan CRM untuk balasan chat.
 * @param {InfoCrm|null} info
 */
export function formatCrmInfo(info) {
  if (!info) return '';
  const hp = info.hp ? `\n◉ HP      : ${info.hp}` : '';
  const catatan = info.catatan ? `\n◉ Catatan : ${info.catatan}` : '';
  const last = info.lastOrder
    ? `\n◉ Order terakhir : ${info.lastOrder.item} — ${rupiah(info.lastOrder.nilai)}`
    : '\n◉ Order terakhir : (belum ada)';
  return (
    `👤 *CRM — ${info.nama}*\n` +
    `◉ Total belanja : ${rupiah(info.totalBelanja)} (${info.jumlahOrder} order)${hp}${catatan}${last}`
  );
}

/**
 * Format peringkat pelanggan untuk balasan chat.
 * @param {Array<RekapCrm>|null} list
 */
export function formatCrmTop(list) {
  if (!list) return '';
  if (!list.length) return '🏆 *Pelanggan Teratas*\n◉ (kosong)';
  const rows = list
    .map((p, i) => `◉ ${i + 1}. ${p.nama} — ${rupiah(p.totalBelanja)} (${p.jumlahOrder} order)`)
    .join('\n');
  return `🏆 *Pelanggan Teratas*\n${rows}`;
}

/**
 * Format hasil pencarian CRM untuk balasan chat.
 * @param {Array<RekapCrm>|null} list
 */
export function formatCrmCari(list) {
  if (!list) return '';
  if (!list.length) return '🔍 *Hasil Pencarian CRM*\n◉ (tidak ketemu)';
  const rows = list
    .map((p) => `◉ ${p.nama}${p.hp ? ` (${p.hp})` : ''} — ${rupiah(p.totalBelanja)}`)
    .join('\n');
  return `🔍 *Hasil Pencarian CRM*\n${rows}`;
}

// ── #320 Program loyalitas ──────────────────────────────────────────────────

/**
 * @typedef {Object} AnggotaLoyal
 * @property {string} nomor nomor dinormalisasi (awalan 0 → 62)
 * @property {number} poin saldo poin yang bisa ditukar
 * @property {number} lifetime poin seumur hidup (dasar tier)
 * @property {string} dibuat 'YYYY-MM-DD' WIB
 * @property {number} ts epoch ms
 */

/** @typedef {AnggotaLoyal & { tier: TierLoyal }} AnggotaLoyalTier */
/** @typedef {AnggotaLoyal & { poinDidapat: number, tier: TierLoyal }} HasilLoyalBeli */
/** @typedef {AnggotaLoyal & { poinDipakai: number, tier: TierLoyal }} HasilLoyalTukar */

/** @param {unknown} chatId @returns {any} */
function dataLoyal(chatId) {
  const key = `loyal:${chatId}`;
  if (!loyalDb[key]) loyalDb[key] = {};
  return loyalDb[key];
}

/** @returns {void} */
function simpanLoyal() {
  loyalStore.write(loyalDb);
}

/** Normalisasi nomor: buang non-digit, awalan 0 diganti 62. */
/** @param {unknown} nomor @returns {string} */
function normNomor(nomor) {
  const digits = String(nomor ?? '').replace(/\D/g, '');
  const norm = digits.startsWith('0') ? `62${digits.slice(1)}` : digits;
  if (norm.length < 6 || norm.length > 15) {
    throw new Error('Nomor wajib 6-15 digit (awalan 0 otomatis diganti 62).');
  }
  return norm;
}

/**
 * Tier dari poin seumur hidup: 0-49 Bronze, 50-199 Silver, 200-499 Gold, ≥500 Platinum.
 * @param {number} lifetime
 * @returns {TierLoyal}
 */
export function loyalTier(lifetime) {
  let nama = LOYAL_TIER[0].nama;
  for (const t of LOYAL_TIER) {
    if (lifetime >= t.min) nama = t.nama;
  }
  return /** @type {TierLoyal} */ (nama);
}

/**
 * Daftarkan anggota loyalitas (idempoten — sudah terdaftar balik datanya).
 * @param {string} chatId
 * @param {string} nomor
 * @returns {AnggotaLoyalTier}
 */
export function loyalAdd(chatId, nomor) {
  const cid = wajibTeks(chatId, 'ID chat', 60);
  const key = normNomor(nomor);
  const db = dataLoyal(cid);
  if (!db[key]) {
    db[key] = { nomor: key, poin: 0, lifetime: 0, dibuat: wibToday(), ts: Date.now() };
    simpanLoyal();
  }
  const rec = db[key];
  return { ...rec, tier: loyalTier(rec.lifetime) };
}

/**
 * Catat belanja anggota → poin = floor(nilai / LOYAL_RP_PER_POIN).
 * @param {string} chatId
 * @param {string} nomor
 * @param {number} nilai total belanja rupiah
 * @returns {HasilLoyalBeli}
 */
export function loyalBeli(chatId, nomor, nilai) {
  const cid = wajibTeks(chatId, 'ID chat', 60);
  const key = normNomor(nomor);
  const nilaiInt = angkaInt(nilai, 'Nilai belanja harus angka 1-10000000000.', 1, 10_000_000_000);
  const db = dataLoyal(cid);
  if (!db[key]) {
    db[key] = { nomor: key, poin: 0, lifetime: 0, dibuat: wibToday(), ts: Date.now() };
  }
  const rec = db[key];
  const poinDidapat = Math.floor(nilaiInt / LOYAL_RP_PER_POIN);
  rec.poin += poinDidapat;
  rec.lifetime += poinDidapat;
  simpanLoyal();
  return { ...rec, poinDidapat, tier: loyalTier(rec.lifetime) };
}

/**
 * Tukar poin; lifetime tidak berkurang sehingga tier tetap.
 * @param {string} chatId
 * @param {string} nomor
 * @param {number} poin
 * @returns {HasilLoyalTukar}
 */
export function loyalTukar(chatId, nomor, poin) {
  const cid = wajibTeks(chatId, 'ID chat', 60);
  const key = normNomor(nomor);
  const pakai = angkaInt(poin, 'Poin tukar harus angka 1-1000000.', 1, 1_000_000);
  const db = dataLoyal(cid);
  if (!db[key]) {
    db[key] = { nomor: key, poin: 0, lifetime: 0, dibuat: wibToday(), ts: Date.now() };
  }
  const rec = db[key];
  if (rec.poin < pakai) {
    throw new Error(`Poin tidak cukup: punya ${rec.poin}, mau tukar ${pakai}. Belanja lagi untuk kumpul poin.`);
  }
  rec.poin -= pakai;
  simpanLoyal();
  return { ...rec, poinDipakai: pakai, tier: loyalTier(rec.lifetime) };
}

/**
 * Peringkat anggota by saldo poin.
 * @param {string} chatId
 * @param {number} [n] default 5
 * @returns {Array<AnggotaLoyalTier>}
 */
export function loyalTop(chatId, n = 5) {
  const cid = wajibTeks(chatId, 'ID chat', 60);
  const jumlah = angkaInt(n, 'Jumlah peringkat harus angka 1-100.', 1, 100);
  const db = dataLoyal(cid);
  return Object.values(db)
    .sort((a, b) => b.poin - a.poin || b.lifetime - a.lifetime)
    .slice(0, jumlah)
    .map((r) => ({ ...r, tier: loyalTier(r.lifetime) }));
}

/**
 * Format kartu anggota loyalitas untuk balasan chat.
 * @param {AnggotaLoyalTier|null} rec
 */
export function formatLoyalitas(rec) {
  if (!rec) return '';
  return (
    `⭐ *Loyalitas — ${rec.nomor}*\n` +
    `◉ Poin saat ini     : ${rec.poin}\n` +
    `◉ Poin seumur hidup: ${rec.lifetime}\n` +
    `◉ Tier             : ${rec.tier}\n` +
    `◉ 1 poin per ${rupiah(LOYAL_RP_PER_POIN)} belanja`
  );
}

/**
 * Format peringkat loyalitas untuk balasan chat.
 * @param {Array<AnggotaLoyalTier>|null} list
 */
export function formatLoyalTop(list) {
  if (!list) return '';
  if (!list.length) return '⭐ *Peringkat Loyalitas*\n◉ (kosong)';
  const rows = list.map((r, i) => `◉ ${i + 1}. ${r.nomor} — ${r.poin} poin (${r.tier})`).join('\n');
  return `⭐ *Peringkat Loyalitas*\n${rows}`;
}

// ── #321 Komisi reseller/affiliate ──────────────────────────────────────────

/**
 * @typedef {Object} TierBonus
 * @property {number} min omzet minimum untuk mencapai tier
 * @property {number} bonus bonus rupiah
 */

/**
 * @typedef {Object} HasilKomisi
 * @property {number} omzet
 * @property {number} komisiPersen
 * @property {number} komisi
 * @property {number} bonus
 * @property {number} total
 * @property {TierBonus|null} tierTercapai
 */

/**
 * @typedef {Object} HasilSimulasiKomisi
 * @property {number} omzetA
 * @property {number} omzetB
 * @property {number} komisiPersen
 * @property {number} komisiA
 * @property {number} komisiB
 * @property {number} selisih
 */

/**
 * Hitung komisi reseller/affiliate + bonus tier tertinggi yang tercapai.
 * @param {{ omzet: number, komisiPersen: number, tierBonus?: TierBonus[] }} opts
 * @returns {HasilKomisi}
 */
export function komisiHitung(opts) {
  const d = opts ?? {};
  const omzet = angkaInt(d.omzet, `Omzet harus angka 0-${KOMISI_OMZET_MAKS}.`, 0, KOMISI_OMZET_MAKS);
  const persen = angkaDesimal(d.komisiPersen, 'Persen komisi harus angka 0.5-50.', 0.5, 50);
  const komisi = Math.round((omzet * persen) / 100);
  const tiers = Array.isArray(d.tierBonus) ? d.tierBonus : [];
  if (tiers.length > 10) throw new Error('Maksimal 10 tier bonus.');
  /** @type {TierBonus|null} */
  let tierTercapai = null;
  let bonus = 0;
  for (const t of tiers) {
    const min = angkaInt(t?.min, `Tier min harus angka 0-${KOMISI_OMZET_MAKS}.`, 0, KOMISI_OMZET_MAKS);
    const hadiah = angkaInt(t?.bonus, 'Tier bonus harus angka 0-1000000000.', 0, 1_000_000_000);
    if (omzet >= min && (tierTercapai == null || min >= tierTercapai.min)) {
      tierTercapai = { min, bonus: hadiah };
      bonus = hadiah;
    }
  }
  return { omzet, komisiPersen: persen, komisi, bonus, total: komisi + bonus, tierTercapai };
}

/**
 * Bandingkan komisi dua skenario omzet dengan persen komisi yang sama.
 * @param {{ omzetA: number, omzetB: number, komisiPersen: number }} opts
 * @returns {HasilSimulasiKomisi}
 */
export function komisiSimulasi(opts) {
  const d = opts ?? {};
  const a = komisiHitung({ omzet: d.omzetA, komisiPersen: d.komisiPersen });
  const b = komisiHitung({ omzet: d.omzetB, komisiPersen: d.komisiPersen });
  return {
    omzetA: a.omzet,
    omzetB: b.omzet,
    komisiPersen: a.komisiPersen,
    komisiA: a.komisi,
    komisiB: b.komisi,
    selisih: b.komisi - a.komisi,
  };
}

/**
 * Format hasil komisi untuk balasan chat.
 * @param {HasilKomisi|null} hasil
 */
export function formatKomisi(hasil) {
  if (!hasil) return '';
  const baris = [
    '🤝 *Komisi Reseller/Affiliate*',
    '',
    `◉ Omzet : ${rupiah(hasil.omzet)}`,
    `◉ Komisi (${angkaDes(hasil.komisiPersen)}%) : ${rupiah(hasil.komisi)}`,
  ];
  if (hasil.tierTercapai) {
    baris.push(`◉ Bonus tier (omzet ≥ ${rupiah(hasil.tierTercapai.min)}) : ${rupiah(hasil.bonus)}`);
  } else {
    baris.push('◉ Bonus tier : - (belum ada tier tercapai)');
  }
  baris.push(`◉ Total : ${rupiah(hasil.total)}`, '', `_${DISCLAIMER_KOMISI}_`);
  return baris.join('\n');
}

/**
 * Format simulasi komisi A vs B untuk balasan chat.
 * @param {HasilSimulasiKomisi|null} hasil
 */
export function formatKomisiSimulasi(hasil) {
  if (!hasil) return '';
  return (
    `🤝 *Simulasi Komisi A vs B*\n` +
    `◉ Persen komisi : ${angkaDes(hasil.komisiPersen)}%\n` +
    `◉ Skenario A : ${rupiah(hasil.omzetA)} → komisi ${rupiah(hasil.komisiA)}\n` +
    `◉ Skenario B : ${rupiah(hasil.omzetB)} → komisi ${rupiah(hasil.komisiB)}\n` +
    `◉ Selisih : ${rupiahTanda(hasil.selisih)}\n` +
    `_${DISCLAIMER_KOMISI}_`
  );
}
