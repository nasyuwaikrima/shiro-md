// Fitur komunitas grup: turnamen bracket, poin & ranking, jadwal piket,
// tiket helpdesk, kartu anggota, referral, template welcome, deteksi member
// pasif, export CSV, backup/restore config, template aturan & ide nama grup.
// Semua persisten per grup dalam satu JsonStore (komunitas.json) dengan
// namespacing per fitur: { [chatId]: { turnamen, poin, piket, ... } }.
// Dipakai command .turnamen / .poin / .piket / .tiket / .kartu / .referral /
// .welcome / .pasif / .export / .backup / .aturan / .namagrup.

import { randomUUID } from 'node:crypto';
import { KOMUNITAS_DB } from '../paths.js';
import { JsonStore } from '../infrastructure/storage/json-store.js';

const DAY_MS = 86_400_000;
const WIB_OFFSET_MS = 7 * 60 * 60_000;

export const POIN_MIN = -1000;
export const POIN_MAX = 1000;
export const POIN_RIWAYAT_MAX = 200;
export const POIN_ALASAN_MAX = 80;
export const PIKET_NAMA_MAX = 6;
export const TIKET_AKTIF_MAX = 50;
export const KARTU_ID_LEN = 4;
export const REFERRAL_KODE_MAX = 50;
export const WELCOME_MAX = 800;
export const PASIF_MEMBER_MAX = 500;
export const BACKUP_MAX_BYTES = 20 * 1024;

/** Urutan hari untuk piket (index = getUTCDay() WIB). */
export const HARI = ['minggu', 'senin', 'selasa', 'rabu', 'kamis', 'jumat', 'sabtu'];

/** Status valid tiket helpdesk. */
export const TIKET_STATUS = ['buka', 'proses', 'tutup'];

const store = new JsonStore({ file: KOMUNITAS_DB });
const db = store.load();
const save = () => store.write(db);

/**
 * @typedef {Object} PertandinganTurnamen
 * @property {number} ronde
 * @property {string} a
 * @property {string} b
 * @property {string|null} pemenang
 */

/**
 * @typedef {Object} Turnamen
 * @property {string} nama
 * @property {string[]} peserta
 * @property {number} ronde ronde yang sedang/lupa terakhir dimainkan
 * @property {Array<PertandinganTurnamen>} pertandingan
 * @property {'aktif'|'selesai'} status
 * @property {string|null} juara
 * @property {string} dibuat 'YYYY-MM-DD' WIB
 */

/** @typedef {{ poin: number, alasan: string, tanggal: string, ts: number }} RiwayatPoin */

/**
 * @typedef {Object} PoinAnggota
 * @property {number} total
 * @property {Array<RiwayatPoin>} riwayat
 */

/** @typedef {{ id: string, nomor: string, masalah: string, status: 'buka'|'proses'|'tutup', dibuat: string, ts: number, ditutup: string|null }} Tiket */

/**
 * @typedef {Object} KartuAnggota
 * @property {string} id 'ka-xxxx'
 * @property {string} nama
 * @property {string} jabatan
 * @property {string} nomor
 * @property {string} grup
 * @property {string} gabung 'YYYY-MM-DD' WIB
 */

/**
 * @typedef {Object} ReferralKode
 * @property {string} pemilik
 * @property {number} pakai
 * @property {string[]} pemakai
 * @property {string} dibuat
 */

/**
 * @typedef {Object} TemplateAturan
 * @property {number} index
 * @property {string} jenis
 * @property {string} judul
 * @property {string} teks
 */

/** @typedef {{ nama: string, deskripsi: string }} IdeNamaGrup */

/** @typedef {{ nomor: string, hariVacuum: number }} MemberPasif */

function wibToday(now = Date.now()) {
  const d = new Date(now + WIB_OFFSET_MS);
  const mm = String(d.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(d.getUTCDate()).padStart(2, '0');
  return `${d.getUTCFullYear()}-${mm}-${dd}`;
}

function hariWib(now = Date.now()) {
  return HARI[new Date(now + WIB_OFFSET_MS).getUTCDay()];
}

function angkaInt(nilai, pesan, min, max) {
  const n = Math.round(Number(nilai));
  if (!Number.isFinite(n) || n < min || n > max) throw new Error(pesan);
  return n;
}

function teks(nilai, pesan, min, max) {
  const s = String(nilai ?? '').trim();
  if (s.length < min || s.length > max) throw new Error(pesan);
  return s;
}

function unikId(items, prefix, len) {
  const ada = new Set(items.map((r) => r.id));
  let id = `${prefix}-${randomUUID().slice(0, len)}`;
  while (ada.has(id)) id = `${prefix}-${randomUUID().slice(0, len)}`;
  return id;
}

/** Ambil namespace fitur untuk satu grup (dibuat bila belum ada). */
function ruang(chatId, key, def) {
  if (!db[chatId] || typeof db[chatId] !== 'object') db[chatId] = {};
  if (db[chatId][key] === undefined) db[chatId][key] = def();
  return db[chatId][key];
}

function namaSama(a, b) {
  return a.toLowerCase() === b.toLowerCase();
}

// ── 1. Turnamen mini (bracket) ─────────────────────────────────────────────

/**
 * Buat turnamen baru (bracket single elimination) untuk 2, 4, atau 8 pemain.
 * Satu turnamen aktif per grup.
 * @param {string} chatId
 * @param {string[]} namaPemain
 * @returns {Turnamen}
 */
export function turnamenBuat(chatId, namaPemain, namaTurnamen = '') {
  const peserta = [...new Set((Array.isArray(namaPemain) ? namaPemain : []).map((p) => String(p ?? '').trim()).filter(Boolean))];
  if (![2, 4, 8].includes(peserta.length)) {
    throw new Error('Jumlah pemain harus 2, 4, atau 8 — pemain ganjil tidak bisa dibuat bracket.');
  }
  const nama = namaTurnamen ? teks(namaTurnamen, 'Nama turnamen wajib 1-40 karakter.', 1, 40) : 'Turnamen Grup';
  const lama = db[chatId]?.turnamen;
  if (lama && lama.status === 'aktif') {
    throw new Error(`Masih ada turnamen aktif (${lama.nama}). Selesaikan dulu lewat .turnamen lapor.`);
  }
  /** @type {Array<PertandinganTurnamen>} */
  const pertandingan = [];
  for (let i = 0; i < peserta.length; i += 2) {
    pertandingan.push({ ronde: 1, a: peserta[i], b: peserta[i + 1], pemenang: null });
  }
  /** @type {Turnamen} */
  const t = {
    nama,
    peserta,
    ronde: 1,
    pertandingan,
    status: 'aktif',
    juara: null,
    dibuat: wibToday(),
  };
  db[chatId] = db[chatId] || {};
  db[chatId].turnamen = t;
  save();
  return JSON.parse(JSON.stringify(t));
}

/**
 * Lapor pemenang pertandingan aktif pertama. Saat semua match ronde selesai,
 * ronde berikutnya digenerate; juara ditetapkan saat final selesai.
 * @param {string} chatId
 * @param {string} pemain nama pemenang (harus peserta match aktif)
 * @returns {Turnamen}
 */
export function turnamenLapor(chatId, pemain) {
  const t = db[chatId]?.turnamen;
  if (!t) throw new Error('Belum ada turnamen di grup ini. Buat dulu lewat .turnamen buat.');
  if (t.status === 'selesai') throw new Error(`Turnamen sudah selesai. Juara: ${t.juara}.`);
  const match = t.pertandingan.find((m) => m.pemenang === null);
  if (!match) throw new Error('Tidak ada pertandingan aktif.');
  const nama = String(pemain ?? '').trim();
  if (!namaSama(nama, match.a) && !namaSama(nama, match.b)) {
    throw new Error(`Pertandingan aktif: ${match.a} vs ${match.b}. Lapor pemenangnya salah satu.`);
  }
  match.pemenang = namaSama(nama, match.a) ? match.a : match.b;
  const rondeIni = t.pertandingan.filter((m) => m.ronde === match.ronde);
  if (rondeIni.every((m) => m.pemenang !== null)) {
    const w = rondeIni.map((m) => m.pemenang);
    if (w.length === 1) {
      t.status = 'selesai';
      t.juara = /** @type {string} */ (w[0]);
    } else {
      t.ronde = match.ronde + 1;
      for (let i = 0; i < w.length; i += 2) {
        t.pertandingan.push({ ronde: t.ronde, a: w[i], b: w[i + 1], pemenang: null });
      }
    }
  }
  save();
  return JSON.parse(JSON.stringify(t));
}

/**
 * Status turnamen (objek) — null bila belum ada.
 * @param {string} chatId
 * @returns {Turnamen|null}
 */
export function turnamenStatus(chatId) {
  const t = db[chatId]?.turnamen;
  return t ? JSON.parse(JSON.stringify(t)) : null;
}

/**
 * Tampilan bracket teks turnamen.
 * @param {Turnamen|null} t
 */
export function formatTurnamen(t) {
  if (!t) return '';
  const baris = t.pertandingan.map((m) => {
    const skor = m.pemenang ? ` → *${m.pemenang}*` : '';
    return `◉ R${m.ronde}: ${m.a} vs ${m.b}${skor}`;
  });
  const judul = t.status === 'selesai' ? `🏆 *Turnamen ${t.nama}* — juara: *${t.juara}*` : `🏆 *Turnamen ${t.nama}* (ronde ${t.ronde})`;
  return `${judul}\n${baris.join('\n')}`;
}

// ── 2. Poin & ranking member ───────────────────────────────────────────────

/**
 * Catat poin (bisa minus) untuk member, dengan alasan opsional.
 * @param {string} chatId
 * @param {string} nomor
 * @param {number} poin integer -1000..1000
 * @param {string} [alasan] maks 80 karakter
 * @returns {{ nomor: string, total: number, perubahan: number, alasan: string }}
 */
export function poinCatat(chatId, nomor, poin, alasan = '') {
  const no = teks(nomor, 'Nomor member wajib diisi.', 1, 30);
  const n = Number(poin);
  if (!Number.isFinite(n) || !Number.isInteger(n) || n < POIN_MIN || n > POIN_MAX) {
    throw new Error(`Poin harus angka bulat ${POIN_MIN} sampai ${POIN_MAX}.`);
  }
  const als = String(alasan ?? '').trim().slice(0, POIN_ALASAN_MAX);
  /** @type {Record<string, PoinAnggota>} */
  const anggota = ruang(chatId, 'poin', () => ({}));
  const rec = anggota[no] || { total: 0, riwayat: [] };
  rec.total += n;
  rec.riwayat.push({ poin: n, alasan: als, tanggal: wibToday(), ts: Date.now() });
  if (rec.riwayat.length > POIN_RIWAYAT_MAX) rec.riwayat = rec.riwayat.slice(rec.riwayat.length - POIN_RIWAYAT_MAX);
  anggota[no] = rec;
  save();
  return { nomor: no, total: rec.total, perubahan: n, alasan: als };
}

/**
 * Peringkat member berdasar total poin.
 * @param {string} chatId
 * @param {number} [n] 1..25 (default 10)
 * @returns {Array<{ nomor: string, total: number }>}
 */
export function poinTop(chatId, n = 10) {
  const jumlah = angkaInt(n, 'Jumlah ranking harus angka 1-25.', 1, 25);
  const anggota = db[chatId]?.poin || {};
  return Object.entries(anggota)
    .map(([nomor, a]) => ({ nomor, total: a.total }))
    .sort((x, y) => y.total - x.total || x.nomor.localeCompare(y.nomor))
    .slice(0, jumlah);
}

/** Reset semua poin grup (panggil dari command layer dengan cek admin). */
export function poinReset(chatId) {
  if (!db[chatId]?.poin || !Object.keys(db[chatId].poin).length) return false;
  delete db[chatId].poin;
  save();
  return true;
}

/**
 * @param {Array<{ nomor: string, total: number }>|null} rows
 */
export function formatPoinTop(rows) {
  if (!rows) return '';
  if (!rows.length) return '📊 *Poin Member*\n◉ (belum ada yang dapat poin)';
  const baris = rows.map((r, i) => `◉ ${i + 1}. ${r.nomor} — ${r.total} poin`).join('\n');
  return `📊 *Poin Member*\n${baris}`;
}

// ── 3. Jadwal piket ────────────────────────────────────────────────────────

/**
 * Set daftar piket untuk satu hari (timpa jadwal lama hari itu).
 * @param {string} chatId
 * @param {string} hari 'senin'..'minggu'
 * @param {string[]} daftarNama maks 6 nama
 * @returns {{ hari: string, daftar: string[] }}
 */
export function piketSet(chatId, hari, daftarNama) {
  const h = String(hari ?? '').trim().toLowerCase();
  if (!HARI.includes(h)) throw new Error(`Hari harus salah satu: ${HARI.join(', ')}.`);
  const daftar = (Array.isArray(daftarNama) ? daftarNama : []).map((n) => String(n ?? '').trim()).filter(Boolean);
  if (!daftar.length) throw new Error('Daftar nama piket wajib diisi.');
  if (daftar.length > PIKET_NAMA_MAX) throw new Error(`Maksimal ${PIKET_NAMA_MAX} nama piket per hari.`);
  /** @type {Record<string, string[]>} */
  const jadwal = ruang(chatId, 'piket', () => ({}));
  jadwal[h] = daftar;
  save();
  return { hari: h, daftar: [...daftar] };
}

/**
 * Daftar piket hari ini (WIB).
 * @param {string} chatId
 * @param {number} [now] epoch ms — override untuk test
 * @returns {{ hari: string, daftar: string[] }}
 */
export function piketHariIni(chatId, now = Date.now()) {
  const h = hariWib(now);
  const daftar = db[chatId]?.piket?.[h] || [];
  return { hari: h, daftar: [...daftar] };
}

/**
 * Seluruh jadwal piket grup.
 * @param {string} chatId
 * @returns {Array<{ hari: string, daftar: string[] }>}
 */
export function piketList(chatId) {
  const jadwal = db[chatId]?.piket || {};
  return HARI.filter((h) => jadwal[h]?.length).map((h) => ({ hari: h, daftar: [...jadwal[h]] }));
}

/**
 * @param {{ hari: string, daftar: string[] }} jadwal
 */
export function formatPiket(jadwal) {
  if (!jadwal.daftar.length) return `🧹 *Piket ${jadwal.hari}*\n◉ (belum dijadwalkan)`;
  const baris = jadwal.daftar.map((n) => `◉ ${n}`).join('\n');
  return `🧹 *Piket ${jadwal.hari}*\n${baris}`;
}

// ── 4. Tiket helpdesk ──────────────────────────────────────────────────────

/**
 * Buat tiket bantuan baru (status 'buka'). Maks 50 tiket belum tutup per grup.
 * @param {string} chatId
 * @param {string} nomor
 * @param {string} masalah maks 150 karakter
 * @returns {Tiket}
 */
export function tiketBuat(chatId, nomor, masalah) {
  const no = teks(nomor, 'Nomor pelapor wajib diisi.', 1, 30);
  const isi = teks(masalah, 'Masalah wajib 1-150 karakter.', 1, 150);
  /** @type {Tiket[]} */
  const list = ruang(chatId, 'tiket', () => []);
  if (list.filter((t) => t.status !== 'tutup').length >= TIKET_AKTIF_MAX) {
    throw new Error(`Maksimal ${TIKET_AKTIF_MAX} tiket aktif per grup. Tutup yang selesai dulu.`);
  }
  /** @type {Tiket} */
  const rec = {
    id: unikId(list, 'tk', 3),
    nomor: no,
    masalah: isi,
    status: 'buka',
    dibuat: wibToday(),
    ts: Date.now(),
    ditutup: null,
  };
  list.push(rec);
  save();
  return { ...rec };
}

/** Cari tiket by id. @param {string} chatId @param {string} ref */
function cariTiket(chatId, ref) {
  const id = String(ref ?? '').trim().toLowerCase();
  const t = (db[chatId]?.tiket || []).find((r) => r.id.toLowerCase() === id);
  if (!t) throw new Error('Tiket tidak ditemukan. Cek id di .tiket list.');
  return t;
}

/**
 * Tutup tiket (status 'tutup').
 * @param {string} chatId @param {string} ref id tiket
 * @returns {Tiket}
 */
export function tiketTutup(chatId, ref) {
  const t = cariTiket(chatId, ref);
  t.status = 'tutup';
  t.ditutup = wibToday();
  save();
  return { ...t };
}

/**
 * Ubah status tiket.
 * @param {string} chatId @param {string} ref @param {'buka'|'proses'|'tutup'} status
 * @returns {Tiket}
 */
export function tiketSet(chatId, ref, status) {
  const next = String(status ?? '').trim().toLowerCase();
  if (!TIKET_STATUS.includes(next)) throw new Error('Status tiket harus: buka, proses, atau tutup.');
  const t = cariTiket(chatId, ref);
  t.status = /** @type {'buka'|'proses'|'tutup'} */ (next);
  t.ditutup = next === 'tutup' ? wibToday() : null;
  save();
  return { ...t };
}

/**
 * Daftar tiket, opsional filter status.
 * @param {string} chatId
 * @param {'buka'|'proses'|'tutup'} [status]
 * @returns {Array<Tiket>}
 */
export function tiketList(chatId, status) {
  const list = db[chatId]?.tiket || [];
  if (status == null) return list.map((t) => ({ ...t }));
  const s = String(status ?? '').trim().toLowerCase();
  if (!TIKET_STATUS.includes(s)) throw new Error('Status tiket harus: buka, proses, atau tutup.');
  return list.filter((t) => t.status === s).map((t) => ({ ...t }));
}

/**
 * @param {Array<Tiket>|null} list
 */
export function formatTiket(list) {
  if (!list) return '';
  if (!list.length) return '🎫 *Tiket*\n◉ (kosong)';
  const ikon = { buka: '🟢', proses: '🟡', tutup: '✅' };
  const baris = list.slice(0, 20).map((t) => `◉ ${ikon[t.status] || '🎫'} \`${t.id}\` [${t.status}] ${t.masalah} — ${t.nomor}`).join('\n');
  const sisa = list.length > 20 ? `\n… +${list.length - 20} tiket lain` : '';
  return `🎫 *Tiket*\n${baris}${sisa}`;
}

// ── 5. Kartu anggota digital ───────────────────────────────────────────────

/**
 * Simpan/perbarui kartu anggota (kunci: nomor). Tanggal gabung dipertahankan
 * bila kartu sudah ada. Return teks kartu siap kirim.
 * @param {string} chatId
 * @param {{ nama: string, jabatan?: string, nomor: string, grup?: string }} data
 * @returns {string} teks kartu
 */
export function kartuAnggota(chatId, { nama, jabatan = '', nomor, grup = '' }) {
  const nm = teks(nama, 'Nama wajib 1-40 karakter.', 1, 40);
  const no = teks(nomor, 'Nomor wajib diisi.', 1, 30);
  const gr = String(grup ?? '').trim().slice(0, 60);
  /** @type {Record<string, KartuAnggota>} */
  const kartu = ruang(chatId, 'kartu', () => ({}));
  const lama = kartu[no];
  const jb = String(jabatan ?? '').trim().slice(0, 40) || lama?.jabatan || 'Anggota';
  /** @type {KartuAnggota} */
  const rec = {
    id: lama?.id || unikId(Object.values(kartu), 'ka', KARTU_ID_LEN),
    nama: nm,
    jabatan: jb,
    nomor: no,
    grup: gr || lama?.grup || '',
    gabung: lama?.gabung || wibToday(),
  };
  kartu[no] = rec;
  save();
  return formatKartu(rec);
}

/**
 * Cari kartu anggota by nomor.
 * @param {string} chatId
 * @param {string} nomor
 * @returns {KartuAnggota|null}
 */
export function kartuCari(chatId, nomor) {
  const rec = (db[chatId]?.kartu || {})[String(nomor ?? '').trim()];
  return rec ? { ...rec } : null;
}

/**
 * @param {KartuAnggota|null} k
 */
export function formatKartu(k) {
  if (!k) return '';
  const baris = [
    '🪪 *KARTU ANGGOTA*',
    `◉ Nama    : *${k.nama}*`,
    `◉ Jabatan : ${k.jabatan}`,
    `◉ Nomor   : ${k.nomor}`,
  ];
  if (k.grup) baris.push(`◉ Grup    : ${k.grup}`);
  baris.push(`◉ ID      : \`${k.id}\``, `◉ Gabung  : ${k.gabung}`);
  return baris.join('\n');
}

// ── 6. Kode undangan + tracking referral ───────────────────────────────────

/**
 * Daftarkan kode referral milik satu member (kode unik per grup).
 * @param {string} chatId
 * @param {string} kode 4-12 alfanumerik
 * @param {string} pemilik nomor pemilik kode
 * @returns {{ kode: string, pemilik: string, pakai: number, pemakai: string[], dibuat: string }}
 */
export function referralSet(chatId, kode, pemilik) {
  const key = String(kode ?? '').trim().toUpperCase();
  if (!/^[A-Z0-9]{4,12}$/.test(key)) throw new Error('Kode referral wajib 4-12 huruf/angka tanpa spasi.');
  const own = teks(pemilik, 'Nomor pemilik kode wajib diisi.', 1, 30);
  /** @type {{ kode: Record<string, ReferralKode>, terpakai: Record<string, string> }} */
  const ref = ruang(chatId, 'referral', () => ({ kode: {}, terpakai: {} }));
  if (ref.kode[key] && !namaSama(ref.kode[key].pemilik, own)) {
    throw new Error(`Kode ${key} sudah dipakai member lain.`);
  }
  if (!ref.kode[key] && Object.keys(ref.kode).length >= REFERRAL_KODE_MAX) {
    throw new Error(`Maksimal ${REFERRAL_KODE_MAX} kode referral per grup.`);
  }
  ref.kode[key] = ref.kode[key] || { pemilik: own, pakai: 0, pemakai: [], dibuat: wibToday() };
  save();
  return { ...ref.kode[key], kode: key };
}

/**
 * Pakai kode referral oleh member baru: satu nomor hanya boleh sekali.
 * @param {string} chatId @param {string} kode @param {string} nomorBaru
 * @returns {{ kode: string, pemilik: string, pakai: number, nomor: string }}
 */
export function referralPakai(chatId, kode, nomorBaru) {
  const key = String(kode ?? '').trim().toUpperCase();
  const no = teks(nomorBaru, 'Nomor member baru wajib diisi.', 1, 30);
  /** @type {{ kode: Record<string, ReferralKode>, terpakai: Record<string, string> }} */
  const ref = db[chatId]?.referral;
  const rec = ref?.kode?.[key];
  if (!rec) throw new Error('Kode referral tidak ditemukan.');
  if (ref.terpakai[no]) throw new Error(`Nomor ${no} sudah pernah memakai kode ${ref.terpakai[no]}.`);
  if (namaSama(rec.pemilik, no)) throw new Error('Pemilik kode tidak bisa memakai kodenya sendiri.');
  rec.pakai += 1;
  rec.pemakai.push(no);
  ref.terpakai[no] = key;
  save();
  return { kode: key, pemilik: rec.pemilik, pakai: rec.pakai, nomor: no };
}

/**
 * Peringkat kode referral by jumlah pakai.
 * @param {string} chatId
 * @param {number} [n] 1..25 (default 10)
 * @returns {Array<{ kode: string, pemilik: string, pakai: number }>}
 */
export function referralTop(chatId, n = 10) {
  const jumlah = angkaInt(n, 'Jumlah ranking harus angka 1-25.', 1, 25);
  const kode = db[chatId]?.referral?.kode || {};
  return Object.entries(kode)
    .map(([k, r]) => ({ kode: k, pemilik: r.pemilik, pakai: r.pakai }))
    .sort((x, y) => y.pakai - x.pakai || x.kode.localeCompare(y.kode))
    .slice(0, jumlah);
}

/**
 * @param {Array<{ kode: string, pemilik: string, pakai: number }>|null} rows
 */
export function formatReferralTop(rows) {
  if (!rows) return '';
  if (!rows.length) return '🤝 *Referral*\n◉ (belum ada kode terdaftar)';
  const baris = rows.map((r, i) => `◉ ${i + 1}. \`${r.kode}\` — ${r.pemilik} (${r.pakai} pakai)`).join('\n');
  return `🤝 *Referral*\n${baris}`;
}

// ── 7. Auto-welcome DM panduan ─────────────────────────────────────────────

/**
 * Set template pesan welcome DM. Placeholder {nama} dan {grup} diganti saat render.
 * @param {string} chatId @param {string} teksTemplate maks 800 karakter
 * @returns {string}
 */
export function welcomeTemplateSet(chatId, teksTemplate) {
  const t = teks(teksTemplate, 'Template welcome wajib 1-800 karakter.', 1, WELCOME_MAX);
  ruang(chatId, 'welcome', () => ({})).template = t;
  save();
  return t;
}

/**
 * Ambil template welcome grup.
 * @param {string} chatId
 * @returns {string|null}
 */
export function welcomeTemplateGet(chatId) {
  const t = db[chatId]?.welcome?.template;
  return typeof t === 'string' ? t : null;
}

/** Hapus template welcome. @returns {boolean} */
export function welcomeTemplateHapus(chatId) {
  if (!db[chatId]?.welcome?.template) return false;
  delete db[chatId].welcome;
  save();
  return true;
}

/**
 * Render template welcome dengan placeholder {nama} & {grup}.
 * @param {string} chatId
 * @param {string} nama
 * @param {string} grup
 * @returns {string|null} null bila belum ada template
 */
export function welcomeRender(chatId, nama, grup) {
  const t = welcomeTemplateGet(chatId);
  if (t === null) return null;
  return t.replaceAll('{nama}', String(nama ?? '').trim()).replaceAll('{grup}', String(grup ?? '').trim());
}

// ── 8. Deteksi member pasif ────────────────────────────────────────────────

/**
 * Catat aktivitas member (dipanggil command layer tiap chat).
 * Saat kuota 500 member penuh, member paling lama tak aktif dilepas.
 * @param {string} chatId @param {string} nomor @param {number} [now] epoch ms
 */
export function pasifCatat(chatId, nomor, now = Date.now()) {
  const no = String(nomor ?? '').trim();
  if (!no) return;
  /** @type {Record<string, number>} */
  const ts = ruang(chatId, 'pasif', () => ({}));
  if (!ts[no] && Object.keys(ts).length >= PASIF_MEMBER_MAX) {
    let terlama = '';
    let minTs = Infinity;
    for (const [k, v] of Object.entries(ts)) {
      if (v < minTs) {
        minTs = v;
        terlama = k;
      }
    }
    delete ts[terlama];
  }
  ts[no] = now;
  save();
}

/**
 * Daftar member tanpa aktivitas >= hariMin hari.
 * @param {string} chatId
 * @param {number} [hariMin] 1..365 (default 7)
 * @param {number} [now] epoch ms — override untuk test
 * @returns {Array<MemberPasif>}
 */
export function pasifList(chatId, hariMin = 7, now = Date.now()) {
  const min = angkaInt(hariMin, 'Batas hari pasif harus angka 1-365.', 1, 365);
  const ts = db[chatId]?.pasif || {};
  const hasil = [];
  for (const [no, last] of Object.entries(ts)) {
    const hari = Math.floor((now - last) / DAY_MS);
    if (hari >= min) hasil.push({ nomor: no, hariVacuum: hari });
  }
  return hasil.sort((x, y) => y.hariVacuum - x.hariVacuum);
}

/**
 * @param {Array<MemberPasif>|null} rows @param {number} [hariMin]
 */
export function formatPasif(rows, hariMin = 7) {
  if (!rows) return '';
  if (!rows.length) return `😴 *Pasif >= ${hariMin} hari*\n◉ (semua member masih aktif)`;
  const baris = rows.slice(0, 20).map((r) => `◉ ${r.nomor} — vacuum ${r.hariVacuum} hari`).join('\n');
  const sisa = rows.length > 20 ? `\n… +${rows.length - 20} member lain` : '';
  return `😴 *Pasif >= ${hariMin} hari*\n${baris}${sisa}`;
}

// ── 9. Export anggota CSV ──────────────────────────────────────────────────

function csvAman(v) {
  const s = String(v ?? '');
  return /[",\n;]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s;
}

/**
 * Export data anggota gabungan (poin + pasif + jabatan kartu) sebagai CSV.
 * @param {string} chatId
 * @param {boolean} [poin] sertakan anggota/kolom dari data poin (default true)
 * @param {boolean} [pasif] sertakan anggota/kolom dari data pasif (default true)
 * @returns {string} CSV: nomor,poin,last_active,jabatan
 */
export function anggotaExport(chatId, poin = true, pasif = true) {
  if (!poin && !pasif) throw new Error('Pilih minimal satu sumber data (poin atau pasif).');
  const dataPoin = poin ? (db[chatId]?.poin || {}) : {};
  const dataPasif = pasif ? (db[chatId]?.pasif || {}) : {};
  const kartu = db[chatId]?.kartu || {};
  const semua = [...new Set([...Object.keys(dataPoin), ...Object.keys(dataPasif)])].sort();
  if (!semua.length) throw new Error('Belum ada data anggota (poin/pasif) di grup ini.');
  const baris = semua.map((no) => {
    const last = dataPasif[no] ? wibToday(dataPasif[no]) : '';
    return [no, dataPoin[no]?.total ?? 0, last, kartu[no]?.jabatan ?? ''].map(csvAman).join(',');
  });
  return ['nomor,poin,last_active,jabatan', ...baris].join('\n');
}

// ── 10. Backup/restore config grup ────────────────────────────────────────

/**
 * Simpan snapshot config grup (objek bebas dari command layer) sebagai JSON.
 * @param {string} chatId
 * @param {object} data
 * @returns {{ ukuran: number, ts: number }}
 */
export function grupConfigBackup(chatId, data) {
  let json;
  try {
    json = JSON.stringify(data);
  } catch {
    throw new Error('Data config tidak bisa di-serialize ke JSON.');
  }
  const bytes = Buffer.byteLength(json, 'utf8');
  if (bytes > BACKUP_MAX_BYTES) throw new Error(`Config terlalu besar (${bytes} byte). Maksimal 20KB.`);
  const slot = ruang(chatId, 'backup', () => ({}));
  slot.json = json;
  slot.ts = Date.now();
  save();
  return { ukuran: bytes, ts: slot.ts };
}

/**
 * Ambil snapshot tersimpan.
 * @param {string} chatId
 * @returns {{ json: string, ts: number }|null}
 */
export function grupConfigAmbil(chatId) {
  const b = db[chatId]?.backup;
  return b && typeof b.json === 'string' ? { json: b.json, ts: b.ts } : null;
}

/**
 * Pulihkan config dari string JSON: parse + validasi, lalu simpan sebagai
 * config aktif grup. Return objek hasil parse.
 * @param {string} chatId
 * @param {string} json
 * @returns {object}
 */
export function grupConfigRestore(chatId, json) {
  let data;
  try {
    data = JSON.parse(String(json ?? ''));
  } catch (err) {
    throw new Error(`JSON tidak valid: ${err instanceof Error ? err.message : 'parse gagal'}.`);
  }
  if (data === null || typeof data !== 'object' || Array.isArray(data)) {
    throw new Error('JSON config harus berupa objek (bukan array/null).');
  }
  const bytes = Buffer.byteLength(JSON.stringify(data), 'utf8');
  if (bytes > BACKUP_MAX_BYTES) throw new Error(`Config terlalu besar (${bytes} byte). Maksimal 20KB.`);
  const slot = ruang(chatId, 'backup', () => ({}));
  slot.json = JSON.stringify(data);
  slot.ts = Date.now();
  save();
  return data;
}

// ── 11. Template aturan & ide nama grup ────────────────────────────────────

/** @type {Array<TemplateAturan>} */
const ATURAN_BANK = [
  {
    index: 0,
    jenis: 'komunitas',
    judul: 'Aturan Komunitas',
    teks:
      '◉ Saling hormat — tanpa hinaan, SARA, atau ujaran kebencian.\n' +
      '◉ Diskusi tetap di topik; gunakan tag admin kalau butuh bantuan.\n' +
      '◉ Dilarang spam, iklan, atau promosi tanpa izin admin.\n' +
      '◉ Info penting dari admin wajib dibaca — cek pin pesan.\n' +
      '◉ Pelanggaran: teguran 1x → kick tanpa pemberitahuan.',
  },
  {
    index: 1,
    jenis: 'jual-beli',
    judul: 'Aturan Jual-Beli',
    teks:
      '◉ Penjual wajib cantumkan harga, kondisi barang, dan ongkir.\n' +
      '◉ Bukti kirim & penerimaan disimpan untuk menjaga transaksi.\n' +
      '◉ Dilarang menipu, money game, atau barang ilegal — langsung kick + blokir.\n' +
      '◉ Keluhan transaksi via admin, bukan perang mulut di grup.\n' +
      '◉ Testimoni boleh, fitnah dilarang.',
  },
  {
    index: 2,
    jenis: 'belajar',
    judul: 'Aturan Belajar',
    teks:
      '◉ Tanya dengan detail: apa yang sudah dicoba + error lengkap.\n' +
      '◉ Jawab dengan sopan; tidak ada pertanyaan yang terlalu bodoh.\n' +
      '◉ Screenshot kode > foto layar; paste teks pakai code block.\n' +
      '◉ Diskusi di luar topik pindah ke off-topic.\n' +
      '◉ Catatan/materi dari diskusi dikumpulkan admin tiap pekan.',
  },
];

/**
 * Ambil template aturan siap pakai.
 * @param {number} [index] 0..2 — kosong = semua template
 * @returns {TemplateAturan|Array<TemplateAturan>}
 */
export function aturanTemplate(index) {
  if (index == null) return ATURAN_BANK.map((t) => ({ ...t }));
  const i = angkaInt(index, 'Pilih template aturan dengan nomor 1-3.', 1, ATURAN_BANK.length);
  return { ...ATURAN_BANK[i - 1] };
}

/**
 * Simpan teks aturan kustom grup.
 * @param {string} chatId @param {string} teksAturan maks 2000 karakter
 * @returns {string}
 */
export function aturanSet(chatId, teksAturan) {
  const t = teks(teksAturan, 'Teks aturan wajib 1-2000 karakter.', 1, 2000);
  const slot = ruang(chatId, 'aturan', () => ({}));
  slot.teks = t;
  slot.diubah = Date.now();
  save();
  return t;
}

/**
 * Ambil teks aturan grup.
 * @param {string} chatId
 * @returns {string|null}
 */
export function aturanGet(chatId) {
  const t = db[chatId]?.aturan?.teks;
  return typeof t === 'string' ? t : null;
}

/** Hapus aturan grup. @returns {boolean} */
export function aturanHapus(chatId) {
  if (!db[chatId]?.aturan?.teks) return false;
  delete db[chatId].aturan;
  save();
  return true;
}

const NAMA_GRUP_BANK = {
  komunitas: [
    ['{t} Connect', 'Jaringan sesama penggiat {t} — kenalan, sharing, kolaborasi.'],
    ['Sahabat {t}', 'Komunitas hangat untuk pecinta {t} dari semua kalangan.'],
    ['{t} Nusantara', 'Rumah digital komunitas {t} seluruh Indonesia.'],
    ['Ngobrol {t}', 'Santai ngobrol {t} tiap malam, tanpa bebas tapi sopan.'],
    ['{t} Bersama', 'Gotong royong info & kegiatan seputar {t}.'],
    ['Kampung {t}', 'Kampung virtual warga {t}: rame, akrab, saling bantu.'],
  ],
  'jual-beli': [
    ['{t} Market', 'Pasar {t}: jual, beli, dan barang second aman terpantau.'],
    ['Jual Beli {t}', 'Threads wts/wtb khusus {t}, transaksi resmi tercatat.'],
    ['{t} Store ID', 'Etalase online {t} dengan reputasi penjual terbuka.'],
    ['Lapak {t}', 'Lapak serba ada {t} — harga jujur, no tipu-tipu.'],
    ['{t} Grosir', 'Hub grosir & reseller {t} untuk pembelian jumlah besar.'],
    ['Barter {t}', 'Tukar menukar barang {t} antar member terpercaya.'],
  ],
  belajar: [
    ['Kelas {t}', 'Kelas diskusi {t}: dari nol sampai bisa, bareng mentor.'],
    ['Belajar {t}', 'Sesi belajar {t} terjadwal dengan materi mingguan.'],
    ['{t} Study Club', 'Kelompok belajar {t} — PR dikerjakan bareng.'],
    ['Riset {t}', 'Wadah riset & tanya-jawab lanjutan seputar {t}.'],
    ['Ngoding {t}', 'Praktik langsung {t} tiap pekan, hasil dibagikan.'],
    ['{t} Bootcamp', 'Intensif {t} 30 hari, tugas & review dari senior.'],
  ],
  gaming: [
    ['{t} Squad', 'Squad {t} cari mabar rutin & push rank bareng.'],
    ['{t} Arena', 'Turnamen {t} internal tiap akhir pekan.'],
    ['GG {t}', 'Santai main {t}: win or lose, tetap kompak.'],
    ['{t} Legends', 'Tim elit {t} — modal skill, bukan toxic.'],
    ['Mabar {t}', 'Jadwal mabar {t} harian, slot dibagikan di grup.'],
    ['{t} Guild', 'Guild {t}: progres game bareng, no drama.'],
  ],
};

/** Jenis nama grup yang didukung. */
export const NAMA_GRUP_JENIS = Object.keys(NAMA_GRUP_BANK);

/**
 * Ide nama + deskripsi grup berdasar jenis dan tema.
 * @param {string} jenis komunitas | jual-beli | belajar | gaming
 * @param {string} tema kata kunci grup, mis. 'bulutangkis'
 * @returns {Array<IdeNamaGrup>} 6 ide
 */
export function namaGrupIde(jenis, tema) {
  const bank = NAMA_GRUP_BANK[String(jenis ?? '').trim().toLowerCase()];
  if (!bank) throw new Error(`Jenis harus salah satu: ${NAMA_GRUP_JENIS.join(', ')}.`);
  const t = teks(tema, 'Tema wajib 1-30 karakter.', 1, 30);
  return bank.map(([nama, deskripsi]) => ({
    nama: nama.replaceAll('{t}', t),
    deskripsi: deskripsi.replaceAll('{t}', t),
  }));
}

/**
 * Tampilan ide nama grup.
 * @param {Array<IdeNamaGrup>} ide
 * @param {string} jenis
 */
export function formatNamaGrup(ide, jenis) {
  const baris = ide.map((i, idx) => `◉ ${idx + 1}. *${i.nama}* — ${i.deskripsi}`).join('\n');
  return `💡 *Ide Nama Grup (${jenis})*\n${baris}`;
}

