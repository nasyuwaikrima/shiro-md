// Fitur UMKM (12 fitur, tanpa jaringan): hitung profit reseller/dropship,
// pencatat langganan bulanan (persisten umkm.json), caption promosi, ide nama
// usaha, katalog PDF, poster diskon, template balasan CS, kalender konten
// medsos, template SOP, link wa.me + QR, target omzet & BEP, dan template
// email penawaran bisnis.
// Dipakai command .reseller / .langganan / .caption / .namausaha / .katalogpdf /
// .posterdiskon / .cs / .konten / .sop / .walink / .bep / .emailb2b.

import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { DATA_DIR } from '../paths.js';
import { JsonStore } from '../infrastructure/storage/json-store.js';
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import bwipjs from 'bwip-js';
import sharp from 'sharp';
import { bungkusTeks } from './kartu.js';

export const UMKM_LANGGANAN_MAX = 30;
export const UMKM_KATALOG_MAX = 40;
export const UMKM_POSTER_LEBAR = 1080;
export const UMKM_POSTER_TINGGI = 1350;
export const UMKM_WA_MAKS_PESAN = 500;
export const UMKM_EMAIL_MAKS_POIN = 10;

export const JENIS_USAHA = ['makanan', 'fashion', 'jasa', 'teknologi'];
/** @typedef {'makanan'|'fashion'|'jasa'|'teknologi'} JenisUsaha */
/** @typedef {'lucu'|'formal'|'hard-selling'} GayaCaption */
/** @typedef {'promo'|'edukasi'|'behind the scene'|'testimoni'} JenisKonten */

export const CAPTION_GAYA = ['lucu', 'formal', 'hard-selling'];
export const SOP_JENIS = ['kemas-kirim', 'cs-chat', 'stok-opname', 'retur', 'keuangan-harian', 'produksi'];

const DAY_MS = 86_400_000;
const WIB_OFFSET_MS = 7 * 60 * 60_000;
export const UMKM_DB = path.join(DATA_DIR, 'umkm.json');

const umkmStore = new JsonStore({ file: UMKM_DB });
const umkmDb = umkmStore.load();

function simpan() {
  umkmStore.write(umkmDb);
}

function bersih(v) {
  return String(v ?? '').replace(/\s+/g, ' ').trim();
}

function rupiah(n) {
  return `Rp ${Math.round(Math.abs(n)).toLocaleString('id-ID')}`;
}

function angkaInt(nilai, pesan, min, maks) {
  const n = Math.round(Number(nilai));
  if (!Number.isFinite(n) || n < min || n > maks) throw new Error(pesan);
  return n;
}

function wajibTeks(nilai, label, maks) {
  const s = bersih(nilai);
  if (!s) throw new Error(`${label} wajib diisi.`);
  if (s.length > maks) throw new Error(`${label} maksimal ${maks} karakter.`);
  return s;
}

function unikId(items, prefix, len) {
  const ada = new Set(items.map((r) => r.ref));
  let id = `${prefix}-${randomUUID().slice(0, len)}`;
  while (ada.has(id)) id = `${prefix}-${randomUUID().slice(0, len)}`;
  return id;
}

function wibToday(now = Date.now()) {
  const d = new Date(now + WIB_OFFSET_MS);
  const mm = String(d.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(d.getUTCDate()).padStart(2, '0');
  return `${d.getUTCFullYear()}-${mm}-${dd}`;
}

function tanggalIso(d) {
  const mm = String(d.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(d.getUTCDate()).padStart(2, '0');
  return `${d.getUTCFullYear()}-${mm}-${dd}`;
}

function escapeXml(text) {
  return String(text ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function wajibUserId(userId) {
  return wajibTeks(userId, 'ID pengguna', 60);
}

// ── #233 Profit reseller/dropship ──────────────────────────────────────────

/**
 * Hitung profit reseller/dropship per unit & total, termasuk ongkir dua arah
 * dan fee marketplace.
 * @param {{ hargaJual: number, hpp: number, ongkirMasuk?: number, ongkirKeluar?: number, feePersen?: number, jumlah?: number }} opts
 * @returns {{ labaPerUnit: number, labaTotal: number, marginPersen: number, catatan: string }}
 */
export function resellerProfit(opts) {
  const d = opts ?? {};
  const jual = angkaInt(d.hargaJual, 'Harga jual harus angka 1-10000000.', 1, 10_000_000);
  const hpp = angkaInt(d.hpp, 'HPP harus angka 0-10000000.', 0, 10_000_000);
  const masuk = angkaInt(d.ongkirMasuk ?? 0, 'Ongkir masuk harus angka 0-10000000.', 0, 10_000_000);
  const keluar = angkaInt(d.ongkirKeluar ?? 0, 'Ongkir keluar harus angka 0-10000000.', 0, 10_000_000);
  const fee = angkaInt(d.feePersen ?? 0, 'Fee marketplace harus angka 0-50 persen.', 0, 50);
  const jumlah = angkaInt(d.jumlah ?? 1, 'Jumlah harus angka 1-9999.', 1, 9999);

  const feeNilai = Math.round((jual * fee) / 100);
  const labaPerUnit = jual - hpp - masuk - keluar - feeNilai;
  const labaTotal = labaPerUnit * jumlah;
  const marginPersen = Math.round((labaPerUnit / jual) * 1000) / 10;

  let catatan;
  if (labaPerUnit <= 0) {
    catatan = `Rugi ${rupiah(labaPerUnit)} per unit — naikkan harga jual atau tekan HPP/ongkir/fee.`;
  } else if (marginPersen < 10) {
    catatan = `Untung tipis (${marginPersen}%) — waspada biaya tambahan seperti retur atau kenaikan fee.`;
  } else {
    catatan = `Sehat: untung ${rupiah(labaPerUnit)} per unit dengan margin ${marginPersen}%.`;
  }
  return { labaPerUnit, labaTotal, marginPersen, catatan };
}

/**
 * Format hasil profit reseller untuk balasan chat.
 * @param {{ labaPerUnit: number, labaTotal: number, marginPersen: number, catatan: string }|null} hasil
 */
export function formatResellerProfit(hasil) {
  if (!hasil) return '';
  return (
    `💰 *Profit Reseller*\n` +
    `◉ Laba per unit : ${rupiah(hasil.labaPerUnit)}\n` +
    `◉ Laba total    : ${rupiah(hasil.labaTotal)}\n` +
    `◉ Margin        : ${hasil.marginPersen}%\n` +
    `◉ Catatan: ${hasil.catatan}`
  );
}

// ── #234 Pencatat langganan bulanan ────────────────────────────────────────

/**
 * @typedef {Object} Langganan
 * @property {string} ref ID 'lg-xxxxx'
 * @property {string} nama
 * @property {number} harga
 * @property {number} tanggalTagih 1-28
 * @property {boolean} aktif
 * @property {string} dibuat 'YYYY-MM-DD' WIB
 * @property {number} ts epoch ms
 */

/**
 * @typedef {Object} JatuhTempo
 * @property {string} ref
 * @property {string} nama
 * @property {number} tanggalTagih
 * @property {string} tanggal 'YYYY-MM-DD' WIB
 * @property {number} hariLagi 0 = hari ini
 */

/**
 * @typedef {Object} RekapLangganan
 * @property {number} total total bulanan langganan aktif
 * @property {number} jumlahAktif
 * @property {number} jumlahNonaktif
 * @property {JatuhTempo|null} jatuhTempo
 */

/** @param {string} userId */
function dataLangganan(userId) {
  const key = `lang:${userId}`;
  if (!umkmDb[key]) umkmDb[key] = [];
  return umkmDb[key];
}

/**
 * Tambah langganan bulanan (maks 30 per pengguna), persisten di umkm.json.
 * @param {string} userId
 * @param {{ nama: string, harga: number, tanggalTagih: number, aktif?: boolean }} opts
 * @returns {Langganan}
 */
export function langgananAdd(userId, opts) {
  const d = opts ?? {};
  const uid = wajibUserId(userId);
  const nama = wajibTeks(d.nama, 'Nama langganan', 60);
  const harga = angkaInt(d.harga, 'Harga langganan harus angka 0-10000000000.', 0, 10_000_000_000);
  const tanggalTagih = angkaInt(d.tanggalTagih, 'Tanggal tagih harus angka 1-28.', 1, 28);
  const list = dataLangganan(uid);
  if (list.length >= UMKM_LANGGANAN_MAX) {
    throw new Error(`Maksimal ${UMKM_LANGGANAN_MAX} langganan per pengguna.`);
  }
  const rec = {
    ref: unikId(list, 'lg', 5),
    nama,
    harga,
    tanggalTagih,
    aktif: d.aktif == null ? true : Boolean(d.aktif),
    dibuat: wibToday(),
    ts: Date.now(),
  };
  list.push(rec);
  simpan();
  return { ...rec };
}

/**
 * Daftar langganan pengguna.
 * @param {string} userId
 * @returns {Array<Langganan>}
 */
export function langgananList(userId) {
  const uid = wajibUserId(userId);
  return (umkmDb[`lang:${uid}`] || []).map((l) => ({ ...l }));
}

/**
 * Hapus langganan by ref (id atau nama, case-insensitive).
 * @param {string} userId @param {string} ref
 * @returns {boolean}
 */
export function langgananHapus(userId, ref) {
  const uid = wajibUserId(userId);
  const key = String(ref ?? '').trim().toLowerCase();
  const list = umkmDb[`lang:${uid}`] || [];
  const sisa = list.filter((l) => l.ref.toLowerCase() !== key && l.nama.toLowerCase() !== key);
  if (sisa.length === list.length) return false;
  umkmDb[`lang:${uid}`] = sisa;
  simpan();
  return true;
}

/**
 * Total bulanan langganan aktif + jatuh tempo terdekat (zona WIB).
 * @param {string} userId
 * @param {number} [now] epoch ms, default sekarang
 * @returns {RekapLangganan}
 */
export function langgananTotal(userId, now = Date.now()) {
  const uid = wajibUserId(userId);
  const list = umkmDb[`lang:${uid}`] || [];
  const aktif = list.filter((l) => l.aktif);
  const total = aktif.reduce((s, l) => s + l.harga, 0);

  const waktu = Number.isFinite(Number(now)) && Number(now) > 0 ? Number(now) : Date.now();
  const wib = new Date(waktu + WIB_OFFSET_MS);
  const tahun = wib.getUTCFullYear();
  const bulan = wib.getUTCMonth();
  const tgl = wib.getUTCDate();

  /** @type {JatuhTempo|null} */
  let terdekat = null;
  for (const l of aktif) {
    const t = l.tanggalTagih;
    let target;
    let hariLagi;
    if (t >= tgl) {
      target = new Date(Date.UTC(tahun, bulan, t));
      hariLagi = t - tgl;
    } else {
      target = new Date(Date.UTC(tahun, bulan + 1, t));
      const hariBulanIni = new Date(Date.UTC(tahun, bulan + 1, 0)).getUTCDate();
      hariLagi = hariBulanIni - tgl + t;
    }
    if (!terdekat || hariLagi < terdekat.hariLagi) {
      terdekat = { ref: l.ref, nama: l.nama, tanggalTagih: t, tanggal: tanggalIso(target), hariLagi };
    }
  }
  return { total, jumlahAktif: aktif.length, jumlahNonaktif: list.length - aktif.length, jatuhTempo: terdekat };
}

/**
 * Format daftar langganan untuk balasan chat.
 * @param {Array<Langganan>|null} list
 */
export function formatLangganan(list) {
  if (!list) return '';
  if (!list.length) return '🔁 *Langganan Bulanan*\n◉ (kosong)';
  const rows = list
    .map((l) => `◉ \`${l.ref}\` ${l.nama} — ${rupiah(l.harga)}, tagih tgl ${l.tanggalTagih}${l.aktif ? ' ✅' : ' ⏸️ (nonaktif)'}`)
    .join('\n');
  return `🔁 *Langganan Bulanan*\n${rows}`;
}

/**
 * Format rekap total langganan untuk balasan chat.
 * @param {RekapLangganan|null} rekap
 */
export function formatLanggananTotal(rekap) {
  if (!rekap) return '';
  const tempo = rekap.jatuhTempo
    ? `◉ Jatuh tempo terdekat: ${rekap.jatuhTempo.nama} — tgl ${rekap.jatuhTempo.tanggalTagih} (${rekap.jatuhTempo.tanggal}, ${rekap.jatuhTempo.hariLagi === 0 ? 'hari ini' : `${rekap.jatuhTempo.hariLagi} hari lagi`})`
    : '◉ Jatuh tempo terdekat: (tidak ada langganan aktif)';
  return (
    `🔁 *Total Langganan*\n` +
    `◉ Total bulanan: ${rupiah(rekap.total)} (${rekap.jumlahAktif} aktif, ${rekap.jumlahNonaktif} nonaktif)\n` +
    tempo
  );
}

// ── #235 Caption promosi ───────────────────────────────────────────────────

function hargaCaption(harga) {
  return harga == null ? '' : ` Rp ${harga.toLocaleString('id-ID')}`;
}

function promoCaption(promo) {
  return promo ? `\n🎁 ${promo}` : '';
}

/**
 * Buat 3 varian caption promosi siap kirim sesuai gaya.
 * @param {{ produk: string, harga?: number, promo?: string, gaya?: string }} opts
 * @returns {{ gaya: GayaCaption, captions: string[] }}
 */
export function captionPromo(opts) {
  const d = opts ?? {};
  const produk = wajibTeks(d.produk, 'Nama produk', 60);
  /** @type {number|null} */
  let harga = null;
  if (d.harga != null && String(d.harga).trim() !== '') {
    harga = angkaInt(d.harga, 'Harga harus angka 0-10000000000.', 0, 10_000_000_000);
  }
  const promo = d.promo == null ? '' : wajibTeks(d.promo, 'Promo', 60);
  const gaya = bersih(d.gaya || 'lucu').toLowerCase();
  if (!CAPTION_GAYA.includes(gaya)) {
    throw new Error(`Gaya caption "${gaya}" tidak dikenal. Pilihan: ${CAPTION_GAYA.join(', ')}.`);
  }
  const h = hargaCaption(harga);
  const p = promoCaption(promo);

  const bank = {
    lucu: [
      `🛒 Psst... ${produk} lagi jadi rebutan nih!${h}${p}\nYang belum punya, buruan chat sebelum keburu habis ya! 😄`,
      `😅 Warning: ${produk} ini bikin nagih.${h}${p}\nSekali coba biasanya balik lagi. Klik chat sekarang biar nggak nyesel kemudian!`,
      `🤫 Rahasia pelanggan setia: ${produk} stoknya cepat ludes.${h}${p}\nDM aja, kita urus cepat no ribet! 🙌`,
    ],
    formal: [
      `📦 ${produk} tersedia sekarang.${h}${p}\nSilakan hubungi kami melalui chat ini untuk pemesanan dan info ketersediaan stok terbaru.`,
      `✨ ${produk} — pilihan tepat untuk kebutuhan Anda.${h}${p}\nKami siap membantu proses pemesanan dengan cepat dan rapi.`,
      `📄 Info produk terbaru: ${produk}.${h}${p}\nPemesanan dapat dilakukan melalui chat ini. Stok terbatas, mohon konfirmasi lebih awal.`,
    ],
    'hard-selling': [
      `🔥 STOP SCROLL! ${produk} LAGI PROMO!${h}${p}\nStok terbatas — ORDER SEKARANG sebelum kehabisan! 🚀`,
      `⏳ SISA BEBERAPA PCS! ${produk}${h}${p}\nYang serius buruan chat. Besok bisa jadi sudah habis! 💥`,
      `💥 JANGAN SAMPAI NYESEL! ${produk} spesial hari ini.${h}${p}\nKlik chat, order langsung, stok kami amankan buat Anda!`,
    ],
  };

  return { gaya: /** @type {GayaCaption} */ (gaya), captions: [...bank[gaya]] };
}

/**
 * Format caption promosi untuk balasan chat.
 * @param {{ gaya: string, captions: string[] }|null} hasil
 */
export function formatCaption(hasil) {
  if (!hasil) return '';
  const bagian = hasil.captions
    .map((c, i) => `*Varian ${i + 1}*\n${c}`)
    .join('\n\n');
  return `💬 *Caption Promo — gaya ${hasil.gaya}*\n\n${bagian}`;
}

// ── #236 Ide nama usaha + tagline ──────────────────────────────────────────

const NAMA_BANK = {
  umum: {
    awalan: ['Rumah', 'Kios', 'Pusat', 'Mitra', 'Gudang', 'Corner'],
    tagline: [
      'Kebutuhan harian, harga tetap bersahabat.',
      'Pilihan lengkap, pelayanan ramah.',
      'Dari usaha kecil untuk kebutuhan terbaik Anda.',
      'Kualitas dijaga, harga tidak bikin dompet menangis.',
      'Pesan hari ini, langsung kami kerjakan.',
      'Mitra andalan untuk kebutuhan Anda.',
    ],
  },
  makanan: {
    awalan: ['Dapur', 'Warung', 'Kedai', 'Sambal', 'Cemilan', 'Porsi'],
    tagline: [
      'Masakan rumahan dengan rasa juara.',
      'Porsi murah, rasa bikin nagih.',
      'Bahan segar setiap hari, rasa konsisten.',
      'Cocok buat makan siang kantor maupun kamcosh.',
      'Pesan sekarang, sampai saat masih hangat.',
      'Setiap gigitan bikin balik lagi.',
    ],
  },
  fashion: {
    awalan: ['Gudang', 'Butik', 'Lemari', 'Thread', 'Koleksi', 'Lapis'],
    tagline: [
      'Gaya kekinian, harga ramah dompet.',
      'Bahan nyaman dipakai seharian.',
      'Outfit simple tapi tetap standout.',
      'Koleksi baru tiap bulan, stok selalu update.',
      'Tampil percaya diri tanpa merusak budget.',
      'Berkualitas dari jahitan sampai kemasan.',
    ],
  },
  jasa: {
    awalan: ['Studio', 'Kantor', 'Tim', 'Partner', 'Servis', 'Ruang'],
    tagline: [
      'Kerja rapi, deadline aman.',
      'Serah terima tepat waktu, revisi ramah.',
      'Fokus ke hasil yang Anda butuhkan.',
      'Satu pintu untuk semua kebutuhan proyek.',
      'Harga transparan, tanpa biaya kejutan.',
      'Dikerjakan teliti, dikawal sistem.',
    ],
  },
  teknologi: {
    awalan: ['Bit', 'Kode', 'Lab', 'Data', 'Nusa', 'Piksel'],
    tagline: [
      'Solusi digital untuk usaha yang mau naik kelas.',
      'Otomatasi kerja berulang, hemat waktu tim.',
      'Ringan dipakai, kuat di performa.',
      'Dibangun sederhana supaya gampang dirawat.',
      'Data rapi, keputusan makin tajam.',
      'Dari ide jadi produk yang jalan.',
    ],
  },
};

/**
 * 6 ide nama usaha + tagline dari kombinasi bank kata.
 * @param {string} tema tema/produk utama usaha (1-40 karakter)
 * @param {string} [jenis] makanan|fashion|jasa|teknologi (kosong = umum)
 * @returns {Array<{ nama: string, tagline: string }>}
 */
export function namaUsaha(tema, jenis = 'umum') {
  const temaBersih = wajibTeks(tema, 'Tema nama usaha', 40);
  const key = bersih(jenis || 'umum').toLowerCase();
  const bank = NAMA_BANK[key];
  if (!bank) {
    throw new Error(`Jenis usaha "${key}" tidak dikenal. Pilihan: ${JENIS_USAHA.join(', ')} (atau kosongkan).`);
  }
  return bank.awalan.map((awalan, i) => ({
    nama: `${awalan} ${temaBersih}`.slice(0, 60),
    tagline: bank.tagline[i % bank.tagline.length],
  }));
}

/**
 * Format ide nama usaha untuk balasan chat.
 * @param {Array<{ nama: string, tagline: string }>|null} ideas
 */
export function formatNamaUsaha(ideas) {
  if (!ideas) return '';
  if (!ideas.length) return '💡 *Ide Nama Usaha*\n◉ (kosong)';
  const rows = ideas.map((it) => `◉ *${it.nama}* — ${it.tagline}`).join('\n');
  return `💡 *6 Ide Nama Usaha*\n${rows}`;
}

// ── #237 Katalog PDF ───────────────────────────────────────────────────────

/** Karakter di luar WinAnsi dibuang/diganti agar pdf-lib tidak gagal encode. */
function pdfAman(teks) {
  return String(teks ?? '')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/[^\u0020-\u007E\u00A1-\u00FF]/g, '');
}

function wrapPdf(teks, font, size, maxWidth) {
  const kata = String(teks ?? '').split(/\s+/).filter(Boolean);
  const lines = [];
  let cur = '';
  for (const k of kata) {
    const next = cur ? `${cur} ${k}` : k;
    if (font.widthOfTextAtSize(next, size) <= maxWidth) cur = next;
    else {
      if (cur) lines.push(cur);
      cur = k;
    }
  }
  if (cur) lines.push(cur);
  return lines;
}

/**
 * @param {Array<{ nama?: unknown, harga?: unknown, desk?: unknown }>} items
 * @returns {Array<{ nama: string, harga: number, desk: string }>}
 */
function normalisasiKatalog(items) {
  if (!Array.isArray(items)) throw new Error('Items katalog wajib berupa array.');
  if (!items.length) throw new Error('Minimal 1 item katalog.');
  if (items.length > UMKM_KATALOG_MAX) {
    throw new Error(`Maksimal ${UMKM_KATALOG_MAX} item katalog.`);
  }
  return items.map((it, i) => {
    const nama = bersih(it?.nama);
    if (!nama) throw new Error(`Nama item ke-${i + 1} wajib diisi.`);
    if (nama.length > 60) throw new Error(`Nama item ke-${i + 1} maksimal 60 karakter.`);
    const harga = angkaInt(it?.harga, `Harga item ke-${i + 1} harus angka 0-10000000000.`, 0, 10_000_000_000);
    const desk = bersih(it?.desk).slice(0, 120);
    return { nama, harga, desk };
  });
}

/**
 * Render katalog produk jadi PDF A4 (header toko + tabel nama/harga/deskripsi).
 * @param {Array<{ nama: string, harga: number, desk?: string }>} items maks 40 item
 * @param {{ toko?: string }} [opts]
 * @returns {Promise<Uint8Array>}
 */
export async function katalogPdf(items, opts) {
  const d = opts ?? {};
  const namaToko = bersih(d.toko).slice(0, 40) || 'Toko Shiro';
  const daftar = normalisasiKatalog(items);

  const doc = await PDFDocument.create();
  doc.setTitle(`Katalog ${namaToko}`);
  doc.setAuthor(namaToko);
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const tinta = rgb(0.06, 0.09, 0.16);
  const abu = rgb(0.42, 0.47, 0.55);
  const aksen = rgb(0.96, 0.62, 0.04);
  const garis = rgb(0.88, 0.9, 0.93);

  const LEBAR = 595;
  const TINGGI = 842;
  const M = 44;
  let page = doc.addPage([LEBAR, TINGGI]);
  let y = TINGGI - M;

  page.drawText(pdfAman(namaToko.toUpperCase()), { x: M, y: y - 22, size: 20, font: bold, color: tinta });
  page.drawText(pdfAman('Katalog Produk'), { x: M, y: y - 38, size: 10, font, color: abu });
  const hariIni = wibToday();
  page.drawText(hariIni, { x: LEBAR - M - font.widthOfTextAtSize(hariIni, 10), y: y - 38, size: 10, font, color: abu });
  y -= 52;
  page.drawLine({ start: { x: M, y }, end: { x: LEBAR - M, y }, thickness: 2, color: aksen });
  y -= 16;

  const colNo = M;
  const colNama = M + 26;
  const lebarHarga = 90;
  const colHarga = M + 226;
  const colDesk = colHarga + lebarHarga + 14;
  const deskW = LEBAR - M - colDesk;

  const tulisHeaderTabel = () => {
    page.drawText('No', { x: colNo, y: y - 10, size: 9, font: bold, color: abu });
    page.drawText('Nama', { x: colNama, y: y - 10, size: 9, font: bold, color: abu });
    page.drawText('Harga', { x: colHarga + lebarHarga - bold.widthOfTextAtSize('Harga', 9), y: y - 10, size: 9, font: bold, color: abu });
    page.drawText('Deskripsi', { x: colDesk, y: y - 10, size: 9, font: bold, color: abu });
    y -= 16;
    page.drawLine({ start: { x: M, y }, end: { x: LEBAR - M, y }, thickness: 0.75, color: garis });
    y -= 6;
  };

  tulisHeaderTabel();

  daftar.forEach((it, idx) => {
    const namaLines = wrapPdf(pdfAman(it.nama), font, 9, 190);
    const deskLines = it.desk ? wrapPdf(pdfAman(it.desk), font, 8, deskW) : [];
    const tinggiBaris = Math.max(namaLines.length, deskLines.length, 1) * 11 + 8;
    if (y - tinggiBaris < M + 26) {
      page = doc.addPage([LEBAR, TINGGI]);
      y = TINGGI - M;
      tulisHeaderTabel();
    }
    page.drawText(String(idx + 1), { x: colNo, y: y - 10, size: 9, font, color: abu });
    namaLines.forEach((l, i) => page.drawText(l, { x: colNama, y: y - 10 - i * 11, size: 9, font, color: tinta }));
    const hrg = `Rp ${it.harga.toLocaleString('id-ID')}`;
    page.drawText(hrg, { x: colHarga + lebarHarga - font.widthOfTextAtSize(hrg, 9), y: y - 10, size: 9, font, color: tinta });
    deskLines.forEach((l, i) => page.drawText(l, { x: colDesk, y: y - 10 - i * 11, size: 8, font, color: abu }));
    y -= tinggiBaris;
    page.drawLine({ start: { x: M, y: y + 4 }, end: { x: LEBAR - M, y: y + 4 }, thickness: 0.5, color: garis });
  });

  const halaman = doc.getPages();
  halaman.forEach((p, i) => {
    const teks = `Halaman ${i + 1}/${halaman.length}`;
    p.drawText(teks, { x: LEBAR - M - font.widthOfTextAtSize(teks, 8), y: 24, size: 8, font, color: abu });
  });

  return doc.save();
}

// ── #238 Poster promo diskon ───────────────────────────────────────────────

/** @typedef {{ bg: string, aksen: string, teks: string, sub: string }} PaletPoster */
/** @type {Record<string, PaletPoster>} */
export const POSTER_WARNA = {
  merah: { bg: '#450a0a', aksen: '#ef4444', teks: '#fef2f2', sub: '#fca5a5' },
  jingga: { bg: '#431407', aksen: '#f97316', teks: '#fff7ed', sub: '#fdba74' },
  hijau: { bg: '#052e16', aksen: '#22c55e', teks: '#f0fdf4', sub: '#86efac' },
  biru: { bg: '#082f49', aksen: '#3b82f6', teks: '#f0f9ff', sub: '#7dd3fc' },
  ungu: { bg: '#2e1065', aksen: '#8b5cf6', teks: '#f5f3ff', sub: '#c4b5fd' },
  pink: { bg: '#500724', aksen: '#ec4899', teks: '#fdf2f8', sub: '#f9a8d4' },
};

/**
 * Render poster promo diskon 1080×1350 PNG (flat, warna solid).
 * @param {{ judul: string, diskonPersen: number, toko?: string, warna?: string }} opts
 * @returns {Promise<{ buffer: Buffer, judul: string, diskonPersen: number }>}
 */
export async function posterDiskon(opts) {
  const d = opts ?? {};
  const judul = wajibTeks(d.judul, 'Judul poster', 60);
  const diskon = angkaInt(d.diskonPersen, 'Diskon harus angka 1-99 persen.', 1, 99);
  const toko = bersih(d.toko).slice(0, 30) || 'Toko Shiro';
  const keyWarna = bersih(d.warna || 'merah').toLowerCase();
  const palet = POSTER_WARNA[keyWarna];
  if (!palet) {
    throw new Error(`Warna poster "${keyWarna}" tidak dikenal. Pilihan: ${Object.keys(POSTER_WARNA).join(', ')}.`);
  }

  const barisJudul = bungkusTeks(judul, 24);
  const tspanJudul = barisJudul
    .map((l, i) => `<tspan x="80" dy="${i === 0 ? 0 : 86}">${escapeXml(l)}</tspan>`)
    .join('');
  const svg =
    `<svg width="${UMKM_POSTER_LEBAR}" height="${UMKM_POSTER_TINGGI}" xmlns="http://www.w3.org/2000/svg">` +
    `<rect width="${UMKM_POSTER_LEBAR}" height="${UMKM_POSTER_TINGGI}" fill="${palet.bg}"/>` +
    `<rect x="80" y="110" width="180" height="10" fill="${palet.aksen}"/>` +
    `<rect x="80" y="170" width="560" height="250" rx="24" fill="${palet.aksen}"/>` +
    `<text x="360" y="240" text-anchor="middle" font-family="sans-serif" font-size="44" font-weight="bold" fill="${palet.bg}" letter-spacing="6">DISKON</text>` +
    `<text x="360" y="380" text-anchor="middle" font-family="sans-serif" font-size="120" font-weight="bold" fill="${palet.bg}">${diskon}%</text>` +
    `<text x="80" y="560" font-family="sans-serif" font-size="68" font-weight="bold" fill="${palet.teks}">${tspanJudul}</text>` +
    `<text x="80" y="1120" font-family="sans-serif" font-size="38" fill="${palet.sub}">Chat sekarang sebelum stok habis!</text>` +
    `<rect x="80" y="1180" width="920" height="3" fill="${palet.aksen}"/>` +
    `<text x="80" y="1260" font-family="sans-serif" font-size="44" font-weight="bold" fill="${palet.teks}">${escapeXml(toko)}</text>` +
    `</svg>`;
  const buffer = await sharp(Buffer.from(svg)).png().toBuffer();
  return { buffer, judul, diskonPersen: diskon };
}

// ── #239 Template balasan CS ───────────────────────────────────────────────

/** @typedef {{ key: string, judul: string, alias: string[], teks: string, catatan: string }} EntriCs */

/** @type {EntriCs[]} */
const CS_BANK = [
  {
    key: 'sapaan',
    judul: 'Sapaan Pembuka',
    alias: ['halo', 'salam', 'pembuka', 'greeting', 'selamat pagi'],
    teks:
      'Halo Kak! 👋 Terima kasih sudah menghubungi *{toko}*.\n' +
      'Ada yang bisa kami bantu? Kami siap bantu pilih produk, cek stok, sampai info promo hari ini. 😊',
    catatan: 'Ganti {toko} dengan nama toko. Balas cepat di menit pertama membuat pelanggan betah.',
  },
  {
    key: 'konfirmasi pesanan',
    judul: 'Konfirmasi Pesanan',
    alias: ['pesanan', 'order', 'po'],
    teks:
      'Terima kasih, pesanan Kakak sudah kami terima ✅\n' +
      '◉ Produk : {produk}\n' +
      '◉ Jumlah : {qty}\n' +
      '◉ Total  : {total}\n' +
      'Pesanan langsung masuk antrean. Kami kabari lagi begitu statusnya berubah ya, Kak!',
    catatan: 'Ganti {produk}, {qty}, {total}. Tulis ulang detail pesanan agar tidak ada salah paham.',
  },
  {
    key: 'ongkir',
    judul: 'Info Ongkir',
    alias: ['pengiriman', 'biaya kirim', 'ongkos kirim', 'kirim'],
    teks:
      'Untuk ongkir ya Kak, kami cek dulu sesuai alamat dan berat paket 🚚\n' +
      '◉ Jabodetabek: mulai Rp 10.000\n' +
      '◉ Luar kota : menyesuaikan kurir (JNE/J&T/SiCepat)\n' +
      'Kakak cukup kirim alamat lengkap + kecamatan, nanti kami balas estimasi ongkir & waktu sampainya.',
    catatan: 'Sesuaikan tarif dengan kurir yang benar-benar dipakai.',
  },
  {
    key: 'tunggu stok',
    judul: 'Tunggu Stok / Restock',
    alias: ['stok', 'restock', 'restok', 'habis'],
    teks:
      'Mohon maaf Kak, stok {produk} sedang kosong 🙏\n' +
      'Restock diprediksi masuk sekitar {tanggal}. Mau kami catat dulu? Begitu stok masuk, kami chat Kakak lebih dulu sebelum dibuka umum. 📦',
    catatan: 'Ganti {produk} & {tanggal}. Menawarkan waitlist menjaga pelanggan tidak pindah ke toko lain.',
  },
  {
    key: 'komplain',
    judul: 'Komplain Barang Rusak',
    alias: ['rusak', 'barang rusak', 'keluhan', 'cacat'],
    teks:
      'Waah mohon maaf banget Kak atas ketidaknyamanannya 🙏\n' +
      'Biar cepat ditangani, boleh kirim ke kami:\n' +
      '◉ Foto/video kondisi barang\n' +
      '◉ Nomor pesanan\n' +
      '◉ Kemasan (kalau ikut rusak)\n' +
      'Setelah data masuk, tim kami proses ganti unit / refund maksimal 1×24 jam. Terima kasih sudah melapor, Kak.',
    catatan: 'Jangan debat dulu soal penyebab. Data dulu, solusi menyusul.',
  },
  {
    key: 'minta diskon',
    judul: 'Pelanggan Minta Diskon',
    alias: ['diskon', 'nego', 'negosiasi', 'murah', 'potongan'],
    teks:
      'Terima kasih sudah menawar ya Kak 😊\n' +
      'Untuk produk ini kami sudah kasih harga paling pas, tapi ada opsi hematnya:\n' +
      '◉ Ambil 2 pcs → gratis ongkir\n' +
      '◉ Gabung grup pembeli → kupon Rp 15.000\n' +
      'Mau lewat jalur yang mana, Kak?',
    catatan: 'Tawarkan nilai tambah, bukan potongan harga mentah, supaya margin aman.',
  },
  {
    key: 'konfirmasi bayar',
    judul: 'Konfirmasi Pembayaran',
    alias: ['bayar', 'pembayaran', 'transfer', 'bukti transfer'],
    teks:
      'Sudah kami terima bukti pembayarannya, Kak ✅\n' +
      'Pembayaran diverifikasi dan pesanan masuk antrean siap kirim hari ini.\n' +
      'Invoice/bukti kami kirimkan di chat ini. Kalau butuh faktur resmi, kabari saja ya!',
    catatan: 'Selalu cek nominal masuk di rekening dulu sebelum konfirmasi.',
  },
  {
    key: 'resi',
    judul: 'Kirim Nomor Resi',
    alias: ['no resi', 'nomor resi', 'tracking', 'paket', 'dikirim'],
    teks:
      'Paket Kakak sudah dikirim ya! 🚚\n' +
      '◉ Kurir : {kurir}\n' +
      '◉ Resi  : {resi}\n' +
      '◉ Estimasi sampai: {estimasi}\n' +
      'Cek perjalanan paket lewat nomor resi di atas. Kalau lewat estimasi belum sampai, kabari kami, nanti kami chase kurirnya.',
    catatan: 'Ganti {kurir}, {resi}, {estimasi}. Follow up otomatis 2 hari setelah estimasi.',
  },
  {
    key: 'follow-up',
    judul: 'Follow Up Penawaran',
    alias: ['follow up', 'followup', 'tindak lanjut'],
    teks:
      'Halo Kak, semoga sehat selalu 😊\n' +
      'Kemarin {produk} yang Kakak tanyakan masih tersedia, tapi stok tinggal beberapa pcs.\n' +
      'Kalau Kakak mau lanjut order hari ini, kami siapkan dulu ya? Tinggal bilang "siap" saja. 🙌',
    catatan: 'Follow up maksimal 2× dalam 7 hari agar tidak terasa memaksa.',
  },
  {
    key: 'terima kasih',
    judul: 'Ucapan Terima Kasih',
    alias: ['makasih', 'thanks', 'thank you'],
    teks:
      'Terima kasih banyak sudah order di *{toko}* 🙏✨\n' +
      'Ulasan dari Kakak sangat berarti buat kami. Jangan lupa save nomor ini biar promo & restock langsung terkirim duluan. Sampai orderan berikutnya, Kak!',
    catatan: 'Ganti {toko}. Kirim juga setelah komplain selesai, bukan hanya setelah pembelian.',
  },
];

export const CS_SITUASI = CS_BANK.map((e) => e.key);

/**
 * @param {string} input
 * @returns {EntriCs|null}
 */
function cariCs(input) {
  const q = String(input ?? '').trim().toLowerCase();
  if (!q) return null;
  for (const it of CS_BANK) {
    if (it.key === q || it.judul.toLowerCase().includes(q) || q.includes(it.key)) return it;
    if (it.alias.some((a) => a === q || a.includes(q) || q.includes(a))) return it;
  }
  return null;
}

/**
 * Template balasan CS siap kirim. Lookup substring (kunci/alias/judul).
 * @param {string} situasi
 * @returns {{ situasi: string, teks: string, catatan: string }}
 */
export function csTemplate(situasi) {
  const entri = cariCs(situasi);
  if (!entri) {
    throw new Error(
      `Situasi CS "${bersih(situasi)}" tidak dikenal. Pilihan: ${CS_SITUASI.join(', ')}.`,
    );
  }
  return { situasi: entri.key, teks: entri.teks, catatan: entri.catatan };
}

/**
 * Format template CS untuk balasan chat.
 * @param {{ situasi: string, teks: string, catatan: string }|null} hasil
 */
export function formatCs(hasil) {
  if (!hasil) return '';
  return `🤝 *Template CS — ${hasil.situasi}*\n${hasil.teks}\n◉ Catatan: ${hasil.catatan}`;
}

// ── #240 Kalender konten medsos ────────────────────────────────────────────

const NAMA_BULAN = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
];

/** Ide dasar per jenisUsaha → jenis konten (2 ide tiap jenis, diputar). */
const KONTEN_IDE = {
  umum: {
    promo: [
      'Promo terbatas: diskon untuk produk terlaris minggu ini.',
      'Bundling hemat: beli 2 lebih irit, cocok buat stok bulanan.',
    ],
    edukasi: [
      'Tips memilih produk yang tepat sesuai kebutuhan.',
      'Mitos vs fakta seputar produk yang sering disalahpahami.',
    ],
    'behind the scene': [
      'Behind the scene: proses persiapan pesanan hari ini.',
      'Kenalan sama tim di balik layar usaha kita.',
    ],
    testimoni: [
      'Screenshot testimoni pelanggan + ucapan terima kasih.',
      'Cerita repeat order pelanggan setia.',
    ],
  },
  makanan: {
    promo: [
      'Promo rasa baru: diskon menu andalan hari ini saja.',
      'Bundling hemat: paket makan bareng untuk 2-4 orang.',
    ],
    edukasi: [
      'Tips simpan bahan agar awet lebih lama.',
      'Cara penyajian menu andalan biar makin nendang.',
    ],
    'behind the scene': [
      'Behind the scene: dapur pagi hari sebelum buka.',
      'Proses memilih bahan segar di pasar.',
    ],
    testimoni: [
      'Testimoni pelanggan soal menu favorit mereka.',
      'Reaksi pertama kali coba menu baru.',
    ],
  },
  fashion: {
    promo: [
      'Promo koleksi: diskon item paling dicari minggu ini.',
      'Bundling hemat: beli 2 potong lebih murah.',
    ],
    edukasi: [
      'Tips merawat bahan biar awet bertahun-tahun.',
      'Panduan mix and match outfit simple.',
    ],
    'behind the scene': [
      'Behind the scene: proses cutting bahan sampai jadi.',
      'Proses QC tiap potong sebelum dikirim.',
    ],
    testimoni: [
      'Testimoni pelanggan: bahan & fitting sesuai ekspektasi.',
      'Foto pelanggan pakai produk (minta izin dulu).',
    ],
  },
  jasa: {
    promo: [
      'Promo jasa: potongan harga untuk pemesanan minggu ini.',
      'Bundling layanan: gabung 2 jasa lebih hemat.',
    ],
    edukasi: [
      'Tahapan pengerjaan jasa dari brief sampai serah terima.',
      'Kesalahan umum saat memesan jasa dan cara menghindarinya.',
    ],
    'behind the scene': [
      'Behind the scene: sesi kerja tim hari ini.',
      'Proses revisi sampai klien puas.',
    ],
    testimoni: [
      'Studi kasus: masalah klien sebelum & sesudah pakai jasa.',
      'Ulasan klien lama yang balik lagi.',
    ],
  },
  teknologi: {
    promo: [
      'Promo layanan: diskon paket berlangganan bulan ini.',
      'Bundling lisensi: lebih irit buat tim kecil.',
    ],
    edukasi: [
      'Tips keamanan data sederhana untuk usaha kecil.',
      'Cara memilih tools yang pas buat tim kecil.',
    ],
    'behind the scene': [
      'Behind the scene: sprint mingguan tim pengembang.',
      'Demo fitur baru yang lagi dikerjakan.',
    ],
    testimoni: [
      'Testimoni pengguna soal fitur yang paling membantu.',
      'Metrik kepuasan pengguna bulan ini.',
    ],
  },
};

/** Hari spesial umum per bulan (tanggal tetap; Harlah variabel → cek kalender). */
const HARI_SPESIAL = {
  1: [
    { tanggal: 1, jenis: 'promo', ide: 'Konten Tahun Baru: ucapan semangat awal tahun + promo pembuka tahun.' },
    { tanggal: 25, jenis: 'promo', ide: 'Promo gajian: diskon akhir bulan untuk pelanggan yang baru menerima gaji.' },
  ],
  2: [
    { tanggal: 14, jenis: 'promo', ide: 'Promo Valentine: bundling couple atau hadiah pasangan.' },
    { tanggal: 25, jenis: 'promo', ide: 'Promo gajian: penawaran akhir bulan + gratis ongkir.' },
  ],
  3: [
    { tanggal: 8, jenis: 'edukasi', ide: 'Momentum Hari Perempuan Internasional: apresiasi pelanggan perempuan.' },
    { tanggal: 25, jenis: 'promo', ide: 'Promo gajian: paket hemat akhir bulan.' },
  ],
  4: [
    { tanggal: 21, jenis: 'edukasi', ide: 'Hari Kartini: cerita perjalanan berdirinya usaha Anda.' },
    { tanggal: 25, jenis: 'promo', ide: 'Promo gajian: diskon terbatas akhir bulan.' },
  ],
  5: [
    { tanggal: 1, jenis: 'behind the scene', ide: 'Hari Buruh: perkenalkan tim di balik layar usaha.' },
    { tanggal: 25, jenis: 'promo', ide: 'Promo gajian: bonus produk untuk pembelian di atas nominal tertentu.' },
  ],
  6: [
    { tanggal: 1, jenis: 'promo', ide: 'Cek kalender Harlah/Tahun Baru Islam bulan ini, siapkan promo penghormat.' },
    { tanggal: 25, jenis: 'promo', ide: 'Promo gajian: beli 1 gratis 1 untuk item pilihan.' },
  ],
  7: [
    { tanggal: 23, jenis: 'edukasi', ide: 'Hari Anak Nasional: tips memilih produk aman untuk anak.' },
    { tanggal: 25, jenis: 'promo', ide: 'Promo gajian: flash sale stok terbatas.' },
  ],
  8: [
    { tanggal: 17, jenis: 'promo', ide: 'Dirgahayu RI: diskon kemerdekaan + kuis berhadiah untuk pelanggan.' },
    { tanggal: 25, jenis: 'promo', ide: 'Promo gajian: paket hemat akhir bulan.' },
  ],
  9: [
    { tanggal: 1, jenis: 'promo', ide: 'Cek kalender Harlah bulan ini (Maulid dkk.), siapkan bundling penghormat.' },
    { tanggal: 25, jenis: 'promo', ide: 'Promo gajian: potongan harga untuk pelanggan repeat order.' },
  ],
  10: [
    { tanggal: 2, jenis: 'edukasi', ide: 'Hari Batik Nasional: cerita nilai budaya di balik produk Anda.' },
    { tanggal: 25, jenis: 'promo', ide: 'Promo gajian: diskon bertingkat sesuai jumlah belanja.' },
  ],
  11: [
    { tanggal: 11, jenis: 'promo', ide: 'Promo 11.11: flash sale tanggal kembar, hitung mundur di story.' },
    { tanggal: 25, jenis: 'promo', ide: 'Promo gajian: penawaran akhir bulan + sample gratis.' },
  ],
  12: [
    { tanggal: 12, jenis: 'promo', ide: 'Promo 12.12/Harbolnas: diskon tanggal kembar dengan kuota terbatas.' },
    { tanggal: 25, jenis: 'promo', ide: 'Promo gajian: penutup tahun + bundling hadiah liburan.' },
    { tanggal: 31, jenis: 'behind the scene', ide: 'Rekap pencapaian setahun: omzet, orderan, dan ucapan terima kasih pelanggan.' },
  ],
};

/**
 * Kalender konten medsos: 8-12 ide per bulan dengan tanggal spesifik.
 * @param {{ bulan: number, jenisUsaha?: string }} opts
 * @returns {{ bulan: number, namaBulan: string, jenisUsaha: string, items: Array<{ tanggal: number, jenis: JenisKonten, ide: string }> }}
 */
export function kontenKalender(opts) {
  const d = opts ?? {};
  const bulan = angkaInt(d.bulan, 'Bulan harus angka 1-12.', 1, 12);
  const jenisUsaha = bersih(d.jenisUsaha || 'umum').toLowerCase();
  if (!KONTEN_IDE[jenisUsaha]) {
    throw new Error(`Jenis usaha "${jenisUsaha}" tidak dikenal. Pilihan: ${[...JENIS_USAHA, 'umum'].join(', ')}.`);
  }

  /** @type {Array<{ tanggal: number, jenis: JenisKonten, ide: string }>} */
  const items = (HARI_SPESIAL[bulan] || []).map((s) => ({ ...s }));
  const siklus = ['promo', 'edukasi', 'behind the scene', 'testimoni'];
  const hitung = { promo: 0, edukasi: 0, 'behind the scene': 0, testimoni: 0 };
  const slot = [2, 5, 8, 11, 15, 18, 21, 24, 26, 28];
  for (let i = 0; i < slot.length && items.length < 12; i++) {
    const tgl = slot[i];
    if (items.some((s) => s.tanggal === tgl)) continue;
    const jenis = /** @type {JenisKonten} */ (siklus[i % siklus.length]);
    const bank = KONTEN_IDE[jenisUsaha][jenis];
    items.push({ tanggal: tgl, jenis, ide: bank[hitung[jenis] % bank.length] });
    hitung[jenis] += 1;
  }
  items.sort((a, b) => a.tanggal - b.tanggal);
  return { bulan, namaBulan: NAMA_BULAN[bulan - 1], jenisUsaha, items };
}

/**
 * Format kalender konten untuk balasan chat.
 * @param {{ bulan: number, namaBulan: string, jenisUsaha: string, items: Array<{ tanggal: number, jenis: string, ide: string }> }|null} hasil
 */
export function formatKontenKalender(hasil) {
  if (!hasil) return '';
  const rows = hasil.items.map((it) => `◉ ${it.tanggal} ${hasil.namaBulan} [${it.jenis}] ${it.ide}`).join('\n');
  return `🗓️ *Kalender Konten — ${hasil.namaBulan} (${hasil.jenisUsaha})*\n${rows}`;
}

// ── #241 Template SOP ──────────────────────────────────────────────────────

/** @typedef {{ key: string, judul: string, alias: string[], langkah: string[], catatan: string[] }} EntriSop */

/** @type {EntriSop[]} */
const SOP_BANK = [
  {
    key: 'kemas-kirim',
    judul: 'SOP Kemas & Kirim',
    alias: ['kemas', 'kirim', 'packing', 'pack'],
    langkah: [
      'Cek pesanan di catatan order: nama produk, varian, jumlah, alamat.',
      'Ambil stok sesuai pesanan, cek fisik (cacat/warna/ukuran) sebelum masuk kemasan.',
      'Bungkus dengan bubble wrap/paper sesuai standar toko, lalu segel.',
      'Tempel alamat, scan masuk sistem ekspedisi, simpan bukti.',
      'Foto barang + nomor resi, kirim ke pelanggan.',
      'Update status orderan jadi kirim.',
    ],
    catatan: [
      'Barang pecah belah dibungkus 2 lapis + diberi tanda rapuh.',
      'Batch kirim dikumpulkan pukul 15.00 agar kurir pickup sekali.',
    ],
  },
  {
    key: 'cs-chat',
    judul: 'SOP CS Chat',
    alias: ['chat', 'cs', 'layanan pelanggan', 'customer service'],
    langkah: [
      'Balas chat maksimal 5 menit di jam operasional (09.00-21.00).',
      'Buka dengan sapaan ramah + nama toko, tanyakan kebutuhan.',
      'Cek stok/harga di sistem sebelum menjawab, jangan nebak.',
      'Konfirmasi ulang pesanan (produk, jumlah, alamat) sebelum invoice.',
      'Kirim invoice + info pembayaran, catat di pembukuan.',
      'Setelah kirim, kirim resi + follow up 2 hari kemudian.',
    ],
    catatan: [
      'Chat pribadi & komplain diprioritaskan di atas broadcast.',
      'Semua janji ke pelanggan harus tercatat di chat, tidak lewat telepon.',
    ],
  },
  {
    key: 'stok-opname',
    judul: 'SOP Stok Opname',
    alias: ['opname', 'stok', 'cek stok', 'inventori'],
    langkah: [
      'Jadwalkan opname tiap akhir bulan, hentikan transaksi sementara.',
      'Siapkan daftar stok sistem sebagai pembanding.',
      'Hitung fisik rak per rak, isi kolom hitung fisik.',
      'Bandingkan dengan sistem, tandai selisih (lebih/kurang/rusak).',
      'Cari penyebab selisih: salah input, retur belum dicatat, atau hilang.',
      'Perbarui sistem sesuai fisik, catat penyesuaian di pembukuan.',
    ],
    catatan: [
      'Selisih di atas 2% wajib dilaporkan ke owner hari itu juga.',
      'Barang rusak dipisah ke rak khusus, jangan digabung stok jual.',
    ],
  },
  {
    key: 'retur',
    judul: 'SOP Retur Barang',
    alias: ['retur', 'return', 'tukar', 'garansi'],
    langkah: [
      'Terima permintaan retur, minta foto/video + nomor pesanan.',
      'Cek syarat retur: maksimal 3 hari sejak diterima, kondisi sesuai kebijakan.',
      'Setujui atau tolak dengan alasan jelas lewat chat resmi.',
      'Bila disetujui: minta barang dikirim balik, ongkir ditanggung sesuai kesalahan.',
      'Barang masuk gudang, cek fisik, catat di stok (masuk kembali/rusak).',
      'Proses ganti barang atau refund maksimal 2×24 jam setelah barang diterima.',
    ],
    catatan: [
      'Semua keputusan retur dicatat di catatan order agar pola komplain terlacak.',
      'Refund hanya ke rekening pemesan, tidak ke rekening lain.',
    ],
  },
  {
    key: 'keuangan-harian',
    judul: 'SOP Keuangan Harian',
    alias: ['keuangan', 'kas', 'uang', 'buku harian'],
    langkah: [
      'Catat semua transaksi masuk/keluar hari itu, jangan menunda ke besok.',
      'Pisahkan uang usaha dan uang pribadi (rekening berbeda).',
      'Rekap omzet, modal, dan laba harian sebelum tutup toko.',
      'Atur kas: sisakan kas kecil tetap, sisanya masuk rekening usaha.',
      'Cek tagihan jatuh tempo (supplier, iuran, cicatan) untuk 7 hari ke depan.',
      'Arsipkan bukti (nota, struk, screenshot transfer) per tanggal.',
    ],
    catatan: [
      'Omzet bukan laba — selalu bandingkan dengan modal keluar.',
      'Rekap harian dikirim ke owner tiap malam.',
    ],
  },
  {
    key: 'produksi',
    judul: 'SOP Produksi',
    alias: ['produksi', 'workshop', 'bikin barang'],
    langkah: [
      'Kumpulkan orderan masuk hari ini, urutkan berdasarkan deadline.',
      'Cek bahan baku untuk seluruh batch, kekurangan dicatat untuk belanja.',
      'Bagi tugas per orang/tahap, tuliskan target kuantitas harian.',
      'Produksi dengan QC di tiap tahap (bahan, proses, finishing).',
      'Catat hasil produksi (jadi/cacat) di lembar produksi harian.',
      'Serahkan barang jadi ke gudang jual + update jumlah stok.',
    ],
    catatan: [
      'Target harian ditulis terlihat di tempat kerja, bukan cuma di grup.',
      'Cacat produksi dianalisis penyebabnya tiap minggu supaya tidak berulang.',
    ],
  },
];

/**
 * @param {string} input
 * @returns {EntriSop|null}
 */
function cariSop(input) {
  const q = String(input ?? '').trim().toLowerCase();
  if (!q) return null;
  for (const it of SOP_BANK) {
    if (it.key === q || it.judul.toLowerCase().includes(q) || q.includes(it.key)) return it;
    if (it.alias.some((a) => a === q || a.includes(q) || q.includes(a))) return it;
  }
  return null;
}

/**
 * Template SOP bernomor dari bank (6 jenis). Lookup substring.
 * @param {string} jenis
 * @returns {{ jenis: string, judul: string, langkah: string[], catatan: string[] }}
 */
export function sopTemplate(jenis) {
  const entri = cariSop(jenis);
  if (!entri) {
    throw new Error(`Jenis SOP "${bersih(jenis)}" tidak dikenal. Pilihan: ${SOP_JENIS.join(', ')}.`);
  }
  return { jenis: entri.key, judul: entri.judul, langkah: [...entri.langkah], catatan: [...entri.catatan] };
}

/**
 * Format SOP untuk balasan chat (langkah bernomor).
 * @param {{ jenis: string, judul: string, langkah: string[], catatan: string[] }|null} hasil
 */
export function formatSop(hasil) {
  if (!hasil) return '';
  const langkah = hasil.langkah.map((l, i) => `${i + 1}. ${l}`).join('\n');
  const catatan = hasil.catatan.map((c) => `◉ Catatan: ${c}`).join('\n');
  return `📋 *${hasil.judul}*\n${langkah}\n${catatan}`;
}

// ── #242 Link wa.me + QR ───────────────────────────────────────────────────

/**
 * Buat link wa.me (normalisasi 0 → 62) + QR code PNG-nya.
 * @param {{ nomor: string, pesan?: string }} opts
 * @returns {{ url: string, nomor: string, pesan: string, qr: Promise<Buffer> }}
 */
export function waLink(opts) {
  const d = opts ?? {};
  const digits = String(d.nomor ?? '').replace(/\D/g, '');
  const norm = digits.startsWith('0')
    ? `62${digits.slice(1)}`
    : digits.startsWith('62')
      ? digits
      : `62${digits}`;
  if (norm.length < 9 || norm.length > 15) {
    throw new Error('Nomor WA wajib 9-15 digit (awalan 0 otomatis diganti 62).');
  }
  const pesan = String(d.pesan ?? '');
  if (pesan.length > UMKM_WA_MAKS_PESAN) {
    throw new Error(`Pesan maksimal ${UMKM_WA_MAKS_PESAN} karakter.`);
  }
  const url = pesan
    ? `https://wa.me/${norm}?text=${encodeURIComponent(pesan)}`
    : `https://wa.me/${norm}`;
  const qr = bwipjs
    .toBuffer({ bcid: 'qrcode', text: url, scale: 6, includetext: false })
    .then((png) => Buffer.from(png));
  return { url, nomor: norm, pesan, qr };
}

/**
 * Format link wa.me untuk balasan chat.
 * @param {{ url: string, nomor: string, pesan: string }|null} hasil
 */
export function formatWaLink(hasil) {
  if (!hasil) return '';
  return (
    `🔗 *Link WhatsApp*\n` +
    `◉ Nomor : ${hasil.nomor}\n` +
    `◉ URL   : ${hasil.url}\n` +
    `◉ Pesan : ${hasil.pesan || '(kosong)'}\n` +
    `◉ QR code dikirim sebagai gambar terpisah.`
  );
}

// ── #243 Target omzet & BEP ────────────────────────────────────────────────

/**
 * Hitung break even point: kontribusi per unit, BEP unit & rupiah.
 * @param {{ biayaTetap: number, hargaJual: number, biayaVariabel: number }} opts
 * @returns {{ bepUnit: number, bepRupiah: number, kontribusi: number, marginKontribusi: number }}
 */
export function bepHitung(opts) {
  const d = opts ?? {};
  const tetap = angkaInt(d.biayaTetap, 'Biaya tetap harus angka 0-10000000000.', 0, 10_000_000_000);
  const jual = angkaInt(d.hargaJual, 'Harga jual harus angka 1-10000000000.', 1, 10_000_000_000);
  const variabel = angkaInt(d.biayaVariabel, 'Biaya variabel harus angka 0-10000000000.', 0, 10_000_000_000);
  if (jual <= variabel) {
    throw new Error('Harga jual harus lebih besar dari biaya variabel, kalau tidak BEP tidak pernah tercapai.');
  }
  const kontribusi = jual - variabel;
  const bepUnit = Math.ceil(tetap / kontribusi);
  const bepRupiah = bepUnit * jual;
  const marginKontribusi = Math.round((kontribusi / jual) * 1000) / 10;
  return { bepUnit, bepRupiah, kontribusi, marginKontribusi };
}

/**
 * Target omzet bulan depan dari omzet bulan ini + persen growth.
 * @param {{ omzetBulan: number, targetPersen: number }} opts
 * @returns {{ omzetBulan: number, targetPersen: number, target: number, kenaikan: number }}
 */
export function omzetTarget(opts) {
  const d = opts ?? {};
  const omzet = angkaInt(d.omzetBulan, 'Omzet bulan ini harus angka 0-10000000000.', 0, 10_000_000_000);
  const persen = angkaInt(d.targetPersen, 'Target persen harus angka -90-500.', -90, 500);
  const target = Math.round(omzet * (1 + persen / 100));
  return { omzetBulan: omzet, targetPersen: persen, target, kenaikan: target - omzet };
}

/**
 * Format BEP untuk balasan chat.
 * @param {{ bepUnit: number, bepRupiah: number, kontribusi: number, marginKontribusi: number }|null} hasil
 */
export function formatBep(hasil) {
  if (!hasil) return '';
  return (
    `📈 *Break Even Point*\n` +
    `◉ Kontribusi/unit   : ${rupiah(hasil.kontribusi)}\n` +
    `◉ Margin kontribusi: ${hasil.marginKontribusi}%\n` +
    `◉ BEP              : ${hasil.bepUnit} unit (${rupiah(hasil.bepRupiah)})`
  );
}

/**
 * Format target omzet untuk balasan chat.
 * @param {{ omzetBulan: number, targetPersen: number, target: number, kenaikan: number }|null} hasil
 */
export function formatOmzetTarget(hasil) {
  if (!hasil) return '';
  const arah = hasil.targetPersen >= 0 ? `+${hasil.targetPersen}%` : `${hasil.targetPersen}%`;
  return (
    `🎯 *Target Omzet Bulan Depan*\n` +
    `◉ Omzet bulan ini : ${rupiah(hasil.omzetBulan)}\n` +
    `◉ Target (${arah}) : ${rupiah(hasil.target)}\n` +
    `◉ Kenaikan        : ${rupiah(hasil.kenaikan)}`
  );
}

// ── #244 Template email penawaran bisnis ───────────────────────────────────

/**
 * Email penawaran bisnis lengkap: subject, salam, body poin bernomor, closing.
 * @param {{ pengirim: string, penerima: string, topik: string, poin: string[] }} opts
 * @returns {{ subject: string, salam: string, body: string, closing: string, teks: string }}
 */
export function emailPenawaran(opts) {
  const d = opts ?? {};
  const dari = wajibTeks(d.pengirim, 'Nama pengirim', 60);
  const ke = wajibTeks(d.penerima, 'Nama penerima', 60);
  const topik = wajibTeks(d.topik, 'Topik penawaran', 80);
  const poin = (Array.isArray(d.poin) ? d.poin : []).map((p, i) => {
    const teks = bersih(p);
    if (!teks) throw new Error(`Poin ke-${i + 1} wajib diisi.`);
    if (teks.length > 200) throw new Error(`Poin ke-${i + 1} maksimal 200 karakter.`);
    return teks;
  });
  if (!poin.length) throw new Error('Minimal 1 poin penawaran.');
  if (poin.length > UMKM_EMAIL_MAKS_POIN) {
    throw new Error(`Maksimal ${UMKM_EMAIL_MAKS_POIN} poin penawaran.`);
  }

  const subject = `Penawaran Kerja Sama: ${topik}`;
  const salam = `Yth. Bapak/Ibu ${ke},`;
  const body = [
    'Dengan hormat,',
    '',
    `Perkenalkan, kami dari *${dari}*. Melalui email ini kami ingin menyampaikan penawaran terkait ${topik} untuk ${ke}. Berikut poin utama penawaran kami:`,
    '',
    ...poin.map((p, i) => `${i + 1}. ${p}`),
    '',
    'Kami terbuka untuk berdiskusi lebih lanjut, baik melalui email maupun pertemuan online sesuai waktu yang Bapak/Ibu tentukan.',
  ].join('\n');
  const closing = [
    'Atas perhatian dan kerja sama Bapak/Ibu, kami ucapkan terima kasih.',
    '',
    'Hormat kami,',
    '',
    `*${dari}*`,
  ].join('\n');
  return { subject, salam, body, closing, teks: `${salam}\n\n${body}\n\n${closing}` };
}

/**
 * Format email penawaran untuk balasan chat (subject + isi email utuh).
 * @param {{ subject: string, teks: string }|null} hasil
 */
export function formatEmailPenawaran(hasil) {
  if (!hasil) return '';
  return `📧 *${hasil.subject}*\n\n${hasil.teks}`;
}
