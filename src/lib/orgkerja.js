// Fitur organisasi & kerja tim (8 fitur, tanpa jaringan): outline pitch deck,
// wizard analisis SWOT, buku kas operasional, formulir pendaftaran acara (PDF),
// notulen rapat, tugas tim, ringkasan prioritas deadline, dan template LPJ.
// Data persisten per chat dalam satu JsonStore (orgkerja.json) namespaced per
// fitur: { [chatId]: { swot, kas, notulen, tugas } }.
// Dipakai command .pitch / .swot / .kas / .formulirpdf / .notulen / .tugas /
// .prioritas / .lpj.

import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { DATA_DIR } from '../paths.js';
import { JsonStore } from '../infrastructure/storage/json-store.js';
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';

const DAY_MS = 86_400_000;
const WIB_OFFSET_MS = 7 * 60 * 60_000;

export const ORGKERJA_DB = path.join(DATA_DIR, 'orgkerja.json');

export const KAS_MAX = 500;
export const KAS_JUMLAH_MAX = 10_000_000_000;
export const KAS_RENTANG = ['7', '30', 'semua'];
export const NOTULEN_MAX = 50;
export const TUGAS_AKTIF_MAX = 100;
export const PRIORITAS = ['tinggi', 'sedang', 'rendah'];
export const SWOT_KUNCI = ['S', 'W', 'O', 'T'];

/** Urutan topik wizard SWOT: S → W → O → T. */
export const SWOT_TOPIK = [
  { kunci: 'S', label: 'Kekuatan (Strengths)', petunjuk: 'Tulis kekuatan internal tim/usaha, satu per baris.' },
  { kunci: 'W', label: 'Kelemahan (Weaknesses)', petunjuk: 'Tulis kelemahan internal, satu per baris.' },
  { kunci: 'O', label: 'Peluang (Opportunities)', petunjuk: 'Tulis peluang dari luar (pasar, tren), satu per baris.' },
  { kunci: 'T', label: 'Ancaman (Threats)', petunjuk: 'Tulis ancaman dari luar (kompetitor, regulasi), satu per baris.' },
];

const store = new JsonStore({ file: ORGKERJA_DB });
const db = store.load();
const save = () => store.write(db);

/** @typedef {{ id: string, jenis: 'masuk'|'keluar', jumlah: number, keterangan: string, tanggal: string, ts: number }} KasRec */
/** @typedef {{ id: string, topik: string, peserta: string[], poin: string[], tindakLanjut: string[], tanggal: string, ts: number }} NotulenRec */
/** @typedef {{ id: string, judul: string, penanggung: string, deadline: string|null, prioritas: string, selesai: boolean, dibuat: string, ts: number, selesaiPada: string|null }} TugasRec */
/** @typedef {{ kunci: string, label: string, items: TugasRec[] }} GrupPrioritas */
/** @typedef {{ langkah: number, jawaban: Record<string, string[]>, mulai: number }} SwotState */
/** @typedef {{ namaKegiatan: string, tanggal: string, pendahuluan: string, pelaksanaan: string, anggaran: { masuk: Array<{ nama: string, nilai: number }>, keluar: Array<{ nama: string, nilai: number }>, subtotalMasuk: number, subtotalKeluar: number, selisih: number }, capaian: string[], kendala: string[], penutup: string }} LpjDoc */

function teks(nilai, pesan, min, maks) {
  const s = String(nilai ?? '').trim();
  if (s.length < min || s.length > maks) throw new Error(pesan);
  return s;
}

function angkaInt(nilai, pesan, min, maks) {
  const n = Math.round(Number(nilai));
  if (!Number.isFinite(n) || n < min || n > maks) throw new Error(pesan);
  return n;
}

function wibToday(now = Date.now()) {
  const d = new Date(now + WIB_OFFSET_MS);
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`;
}

/** Geser tanggal ISO 'YYYY-MM-DD' sebanyak n hari (aman lewat UTC). */
function geserHari(iso, n) {
  return new Date(new Date(`${iso}T00:00:00Z`).getTime() + n * DAY_MS).toISOString().slice(0, 10);
}

function unikId(items, prefix, len) {
  const ada = new Set(items.map((r) => r.id));
  let id = `${prefix}-${randomUUID().slice(0, len)}`;
  while (ada.has(id)) id = `${prefix}-${randomUUID().slice(0, len)}`;
  return id;
}

/** Salin dalam (JSON) supaya pemanggil tidak memegang referensi db. */
function salin(x) { return JSON.parse(JSON.stringify(x)); }

function namaSama(a, b) { return String(a).toLowerCase() === String(b).toLowerCase(); }

/** Ambil namespace fitur untuk satu chat (dibuat bila belum ada). */
function ruang(chatId, key, def) {
  if (!db[chatId] || typeof db[chatId] !== 'object') db[chatId] = {};
  if (db[chatId][key] === undefined) db[chatId][key] = def();
  return db[chatId][key];
}

/**
 * Normalisasi array teks: bersihkan, buang kosong, cek jumlah & panjang entri.
 * @param {unknown} arr @param {string} label @param {number} minItem @param {number} maksItem @param {number} maksChar
 * @returns {string[]}
 */
function daftarTeks(arr, label, minItem, maksItem, maksChar) {
  if (!Array.isArray(arr)) throw new Error(`${label} wajib berupa array teks.`);
  const out = arr.map((v) => String(v ?? '').trim()).filter(Boolean).map((v) => v.slice(0, maksChar));
  if (out.length < minItem) throw new Error(`${label} minimal ${minItem} entri.`);
  if (out.length > maksItem) throw new Error(`${label} maksimal ${maksItem} entri.`);
  return out;
}

const rp = (n) => Math.round(Number(n) || 0).toLocaleString('id-ID');

// ── #328 Outline pitch deck ────────────────────────────────────────────────

/**
 * Outline pitch deck 10 slide standar (Cover s.d. Ask); slide Market & Model
 * Bisnis diisi dari input, slide opsional berisi petunjuk pengisian.
 * @param {{ usaha?: string, masalah?: string, solusi?: string, target?: string, model?: string }} p
 * @returns {{ usaha: string, masalah: string, solusi: string, target: string, model: string, slide: Array<{ no: number, judul: string, isi: string }> }}
 */
export function pitchDeck({ usaha, masalah, solusi, target, model } = {}) {
  const u = teks(usaha, 'Nama usaha wajib 1-60 karakter.', 1, 60);
  const m = teks(masalah, 'Masalah wajib 1-200 karakter.', 1, 200);
  const s = teks(solusi, 'Solusi wajib 1-200 karakter.', 1, 200);
  const t = String(target ?? '').trim().slice(0, 120) || 'Target pasar belum diisi — siapa yang paling butuh solusi ini?';
  const md = String(model ?? '').trim().slice(0, 120) || 'Model pendapatan belum diisi — jual produk, langganan, komisi, atau iklan?';
  const slide = [
    { no: 1, judul: 'Cover', isi: `${u} — ringkasan bisnis dalam 10 slide` },
    { no: 2, judul: 'Problem', isi: m },
    { no: 3, judul: 'Solution', isi: s },
    { no: 4, judul: 'Market', isi: t },
    { no: 5, judul: 'Product', isi: `Produk/layanan inti yang mewujudkan solusi: ${s}` },
    { no: 6, judul: 'Traction', isi: 'Isi bukti adopsi: jumlah pengguna, pendapatan awal, atau mitra yang sudah ada.' },
    { no: 7, judul: 'Model Bisnis', isi: md },
    { no: 8, judul: 'Tim', isi: 'Isi tim inti dan perannya; sebutkan keahlian yang masih dicari.' },
    { no: 9, judul: 'Keuangan', isi: 'Isi proyeksi 12 bulan: biaya utama, titik balik modal (BEP), dan asumsi penjualan.' },
    { no: 10, judul: 'Ask', isi: 'Isi kebutuhan saat ini: dana, mitra, atau mentor — beserta rencana penggunaannya.' },
  ];
  return { usaha: u, masalah: m, solusi: s, target: t, model: md, slide };
}

/** @param {ReturnType<typeof pitchDeck>|null} deck */
export function formatPitchDeck(deck) {
  if (!deck) return '';
  const baris = deck.slide.map((s) => `◉ Slide ${s.no} — *${s.judul}*: ${s.isi}`);
  return `🚀 *Outline Pitch Deck — ${deck.usaha}*\n${baris.join('\n')}`;
}

// ── #329 Analisis SWOT (wizard) ────────────────────────────────────────────

/**
 * Kombinasi S-W-O-T menjadi 3 saran strategi sederhana dari kombinasi kuadran.
 * @param {Record<string, string[]>} jawaban
 * @returns {{ matriks: Record<string, string[]>, saran: string[] }}
 */
function swotHasil(jawaban) {
  const matriks = { S: [...jawaban.S], W: [...jawaban.W], O: [...jawaban.O], T: [...jawaban.T] };
  const [s, w, o, t] = [matriks.S, matriks.W, matriks.O, matriks.T];
  /** @type {string[]} */
  const saran = [];
  if (s.length && o.length) saran.push(`SO: manfaatkan "${s[0]}" untuk mengejar peluang "${o[0]}".`);
  if (w.length && o.length) saran.push(`WO: bereskan "${w[0]}" supaya peluang "${o[0]}" tidak lepas.`);
  if (s.length && t.length) saran.push(`ST: pakai kekuatan "${s[0]}" menghadapi ancaman "${t[0]}".`);
  if (w.length && t.length) saran.push(`WT: kurangi kelemahan "${w[0]}" sebelum ancaman "${t[0]}" membesar.`);
  while (saran.length < 3) saran.push('Lengkapi kuadran yang masih kosong agar saran strategi makin spesifik.');
  return { matriks, saran: saran.slice(0, 3) };
}

/** Tampilan state wizard untuk dikirim ke chat. */
function swotView(state) {
  return { langkah: state.langkah, topik: { ...SWOT_TOPIK[state.langkah] }, jawaban: salin(state.jawaban), mulai: state.mulai };
}

/** Mulai sesi analisis SWOT untuk chat (satu sesi per chat).
 * @param {string} chatId
 * @returns {{ selesai: false, langkah: number, topik: { kunci: string, label: string, petunjuk: string }, jawaban: Record<string, string[]>, mulai: number }} */
export function swotMulai(chatId) {
  if (db[chatId]?.swot) throw new Error('Masih ada sesi SWOT berjalan di chat ini. Lanjutkan lewat .swot jawab.');
  /** @type {SwotState} */
  const state = { langkah: 0, jawaban: { S: [], W: [], O: [], T: [] }, mulai: Date.now() };
  if (!db[chatId] || typeof db[chatId] !== 'object') db[chatId] = {};
  db[chatId].swot = state;
  save();
  return { selesai: false, ...swotView(state) };
}

/** Simpan jawaban topik berjalan (bisa multi-baris) lalu maju ke topik berikutnya;
 * setelah T selesai, kembalikan matriks + 3 saran strategi.
 * @param {string} chatId
 * @param {string} teksJawaban
 * @returns {object} { selesai: false, langkah, topik, jawaban } atau { selesai: true, matriks, saran } */
export function swotJawab(chatId, teksJawaban) {
  const state = db[chatId]?.swot;
  if (!state) throw new Error('Tidak ada sesi SWOT di chat ini. Mulai dulu lewat .swot mulai.');
  const isi = String(teksJawaban ?? '').trim();
  if (!isi) throw new Error(`Jawaban kosong — ${SWOT_TOPIK[state.langkah].petunjuk}`);
  const baris = isi.split(/\r?\n/).map((s) => s.trim()).filter(Boolean).map((s) => s.slice(0, 80));
  if (!baris.length) throw new Error('Isi minimal satu poin jawaban.');
  if (baris.length > 10) baris.length = 10;
  state.jawaban[SWOT_TOPIK[state.langkah].kunci] = baris;
  state.langkah += 1;
  if (state.langkah >= SWOT_KUNCI.length) {
    const hasil = swotHasil(state.jawaban);
    delete db[chatId].swot;
    save();
    return { selesai: true, ...hasil };
  }
  save();
  return { selesai: false, ...swotView(state) };
}

/** Sesi SWOT berjalan untuk chat — null bila tidak ada.
 * @param {string} chatId
 * @returns {object|null} */
export function swotStatus(chatId) {
  const state = db[chatId]?.swot;
  return state ? swotView(state) : null;
}

const SWOT_LABEL = { S: 'Kekuatan', W: 'Kelemahan', O: 'Peluang', T: 'Ancaman' };

/** @param {{ matriks?: Record<string, string[]>, saran?: string[] }|null} hasil */
export function formatSwotHasil(hasil) {
  if (!hasil?.matriks) return '';
  const kuadran = SWOT_KUNCI.map((k) => {
    const isi = (hasil.matriks?.[k] || []).map((v) => `◉ ${v}`);
    return [`*${SWOT_LABEL[k]} (${k})*`, ...(isi.length ? isi : ['◉ (kosong)'])].join('\n');
  });
  return ['🧭 *Hasil Analisis SWOT*', ...kuadran, '', '*Saran strategi:*', ...(hasil.saran || []).map((s) => `◉ ${s}`)].join('\n');
}

/** @param {{ langkah?: number, topik?: { label?: string, petunjuk?: string }, jawaban?: Record<string, string[]> }|null} state */
export function formatSwotStatus(state) {
  if (!state?.topik) return '';
  const j = state.jawaban || {};
  const hitung = (k) => (Array.isArray(j[k]) ? j[k].length : 0);
  return [
    '🧭 *Analisis SWOT berjalan*',
    `◉ Sedang ditanya : ${state.topik.label}`,
    `◉ ${state.topik.petunjuk}`,
    `◉ Langkah : ${(state.langkah ?? 0) + 1}/4`,
    `◉ Terisi : S ${hitung('S')} • W ${hitung('W')} • O ${hitung('O')} • T ${hitung('T')}`,
  ].join('\n');
}

// ── #330 Buku kas operasional ──────────────────────────────────────────────

/** Total masuk/keluar/saldo dari daftar transaksi kas. */
function ringkasKas(list) {
  const masuk = list.reduce((a, t) => a + (t.jenis === 'masuk' ? t.jumlah : 0), 0);
  const keluar = list.reduce((a, t) => a + (t.jenis === 'keluar' ? t.jumlah : 0), 0);
  return { masuk, keluar, saldo: masuk - keluar, jumlahTransaksi: list.length };
}

/** Catat transaksi kas masuk/keluar; buku penuh (500) ditolak, bukan dibuang,
 * supaya saldo tidak berubah diam-diam.
 * @param {string} chatId
 * @param {{ jenis?: string, jumlah?: number, keterangan?: string }} data
 * @returns {KasRec} */
export function kasCatat(chatId, { jenis, jumlah, keterangan } = {}) {
  const j = String(jenis ?? '').trim().toLowerCase();
  if (j !== 'masuk' && j !== 'keluar') throw new Error('Jenis kas harus "masuk" atau "keluar".');
  const n = angkaInt(jumlah, `Jumlah kas harus angka 1-${KAS_JUMLAH_MAX}.`, 1, KAS_JUMLAH_MAX);
  const ket = teks(keterangan, 'Keterangan wajib 1-100 karakter.', 1, 100);
  /** @type {KasRec[]} */
  const list = ruang(chatId, 'kas', () => []);
  if (list.length >= KAS_MAX) throw new Error(`Buku kas penuh (maks ${KAS_MAX} transaksi). Rekap dan arsipkan dulu.`);
  /** @type {KasRec} */
  const rec = {
    id: unikId(list, 'ks', 4), jenis: /** @type {'masuk'|'keluar'} */ (j), jumlah: n, keterangan: ket, tanggal: wibToday(), ts: Date.now(),
  };
  list.push(rec);
  save();
  return salin(rec);
}

/** Saldo kas keseluruhan chat.
 * @param {string} chatId
 * @returns {{ masuk: number, keluar: number, saldo: number, jumlahTransaksi: number }} */
export function kasSaldo(chatId) {
  return ringkasKas(db[chatId]?.kas || []);
}

/** Rekap kas dalam rentang hari ('7' | '30' | 'semua'): total masuk/keluar,
 * saldo akhir keseluruhan, dan 5 transaksi terakhir (terbaru dulu).
 * @param {string} chatId
 * @param {{ rentang?: string }} [p]
 * @returns {{ rentang: string, totalMasuk: number, totalKeluar: number, saldo: number, transaksi: KasRec[] }} */
export function kasRekap(chatId, { rentang } = {}) {
  const r = rentang == null || String(rentang).trim() === '' ? 'semua' : String(rentang).trim().toLowerCase();
  if (!KAS_RENTANG.includes(r)) throw new Error('Rentang rekap harus "7", "30", atau "semua".');
  const list = db[chatId]?.kas || [];
  const dalam = list.filter((t) => r === 'semua' || t.ts >= Date.now() - Number(r) * DAY_MS);
  const total = ringkasKas(dalam);
  return {
    rentang: r, totalMasuk: total.masuk, totalKeluar: total.keluar,
    saldo: ringkasKas(list).saldo, transaksi: dalam.slice(-5).reverse().map(salin),
  };
}

/** @param {{ masuk?: number, keluar?: number, saldo?: number, jumlahTransaksi?: number }|null} s */
export function formatKasSaldo(s) {
  if (!s) return '';
  return [
    '💰 *Saldo Kas*',
    `◉ Masuk : Rp ${rp(s.masuk)}`,
    `◉ Keluar : Rp ${rp(s.keluar)}`,
    `◉ Saldo : Rp ${rp(s.saldo)}`,
    `◉ Transaksi tercatat : ${s.jumlahTransaksi ?? 0}`,
  ].join('\n');
}

/** @param {{ rentang?: string, totalMasuk?: number, totalKeluar?: number, saldo?: number, transaksi?: KasRec[] }|null} r */
export function formatKasRekap(r) {
  if (!r) return '';
  const label = r.rentang === 'semua' ? 'semua waktu' : `${r.rentang} hari terakhir`;
  const trx = r.transaksi || [];
  return [
    `📊 *Rekap Kas (${label})*`,
    `◉ Total masuk : Rp ${rp(r.totalMasuk)}`,
    `◉ Total keluar : Rp ${rp(r.totalKeluar)}`,
    `◉ Saldo akhir : Rp ${rp(r.saldo)}`,
    '',
    '*5 transaksi terakhir:*',
    ...(trx.length
      ? trx.map((t) => `◉ ${t.tanggal} \`${t.id}\` ${t.jenis === 'masuk' ? '+' : '-'} Rp ${rp(t.jumlah)} — ${t.keterangan}`)
      : ['◉ (belum ada transaksi)']),
  ].join('\n');
}

// ── #333 Formulir pendaftaran acara (PDF) ──────────────────────────────────

/** Karakter di luar WinAnsi dibuang/diganti agar pdf-lib tidak gagal encode. */
function pdfAman(v) {
  return String(v ?? '').replace(/[\u2018\u2019]/g, "'").replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014]/g, '-').replace(/[^\u0020-\u007E\u00A1-\u00FF]/g, '');
}

/** Buat formulir pendaftaran acara PDF A4: judul acara, kolom field dengan garis
 * isian, dan footer penyelenggara.
 * @param {{ namaAcara?: string, fields?: string[], tanggal?: string, penyelenggara?: string }} p
 * @returns {Promise<Uint8Array>} */
export async function formulirPdf({ namaAcara, fields, tanggal, penyelenggara } = {}) {
  const acara = teks(namaAcara, 'Nama acara wajib 1-60 karakter.', 1, 60);
  if (!Array.isArray(fields)) throw new Error('Fields wajib berupa array teks.');
  if (fields.length < 3 || fields.length > 12) throw new Error('Jumlah field formulir harus 3-12.');
  const kolom = fields.map((f, i) => teks(f, `Field ke-${i + 1} wajib 1-40 karakter.`, 1, 40));
  const tgl = String(tanggal ?? '').trim().slice(0, 40);
  const panitia = String(penyelenggara ?? '').trim().slice(0, 60);

  const doc = await PDFDocument.create();
  doc.setTitle(`Formulir ${acara}`);
  doc.setAuthor(panitia || acara);
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const tinta = rgb(0.06, 0.09, 0.16), abu = rgb(0.42, 0.47, 0.55);
  const aksen = rgb(0.96, 0.62, 0.04), garis = rgb(0.7, 0.74, 0.79);

  const LEBAR = 595, TINGGI = 842, M = 48;
  const page = doc.addPage([LEBAR, TINGGI]);
  let y = TINGGI - M;

  let ukuranJudul = 18;
  while (ukuranJudul > 10 && bold.widthOfTextAtSize(pdfAman(acara), ukuranJudul) > LEBAR - 2 * M) ukuranJudul -= 1;
  page.drawText(pdfAman(acara), { x: M, y: y - ukuranJudul, size: ukuranJudul, font: bold, color: tinta });
  y -= ukuranJudul + 14;
  page.drawText(pdfAman('Formulir Pendaftaran'), { x: M, y, size: 10, font, color: abu });
  if (tgl) page.drawText(pdfAman(tgl), { x: LEBAR - M - font.widthOfTextAtSize(pdfAman(tgl), 10), y, size: 10, font, color: abu });
  y -= 12;
  page.drawLine({ start: { x: M, y }, end: { x: LEBAR - M, y }, thickness: 2, color: aksen });
  y -= 34;

  for (const label of kolom) {
    page.drawText(pdfAman(label), { x: M, y, size: 10.5, font: bold, color: tinta });
    page.drawLine({ start: { x: M, y: y - 16 }, end: { x: LEBAR - M, y: y - 16 }, thickness: 0.75, color: garis });
    y -= 42;
  }

  page.drawText(pdfAman(panitia || `Panitia ${acara}`), { x: M, y: 32, size: 9, font, color: abu });
  return doc.save();
}

// ── #334 Notulen & agenda rapat ────────────────────────────────────────────

/** Catat notulen rapat (maks 50 per chat, tanggal WIB).
 * @param {string} chatId
 * @param {{ topik?: string, peserta?: string[], poin?: string[], tindakLanjut?: string[] }} data
 * @returns {NotulenRec} */
export function notulenCatat(chatId, { topik, peserta, poin, tindakLanjut } = {}) {
  const top = teks(topik, 'Topik rapat wajib 1-80 karakter.', 1, 80);
  const pst = daftarTeks(peserta, 'Peserta', 1, 20, 40);
  const pn = daftarTeks(poin, 'Poin pembahasan', 1, 30, 120);
  const tl = tindakLanjut == null ? [] : daftarTeks(tindakLanjut, 'Tindak lanjut', 0, 20, 120);
  /** @type {NotulenRec[]} */
  const list = ruang(chatId, 'notulen', () => []);
  if (list.length >= NOTULEN_MAX) throw new Error(`Maksimal ${NOTULEN_MAX} notulen per chat. Hapus arsip lama dulu.`);
  /** @type {NotulenRec} */
  const rec = { id: unikId(list, 'nt', 4), topik: top, peserta: pst, poin: pn, tindakLanjut: tl, tanggal: wibToday(), ts: Date.now() };
  list.push(rec);
  save();
  return salin(rec);
}

/** Lihat satu notulen by id ('nt-xxxx') atau nomor urut terbaru (1 = terbaru).
 * @param {string} chatId
 * @param {string|number} ref
 * @returns {NotulenRec} */
export function notulenLihat(chatId, ref) {
  const list = db[chatId]?.notulen || [];
  if (!list.length) throw new Error('Belum ada notulen di chat ini.');
  const q = String(ref ?? '').trim();
  /** @type {NotulenRec|null} */
  let rec = null;
  if (/^\d+$/.test(q)) {
    const urut = list.map((r, i) => ({ r, i })).sort((a, b) => b.r.ts - a.r.ts || b.i - a.i).map((x) => x.r);
    rec = urut[Number(q) - 1] || null;
  } else {
    rec = list.find((r) => r.id.toLowerCase() === q.toLowerCase()) || null;
  }
  if (!rec) throw new Error('Notulen tidak ditemukan. Cek id lewat .notulen terakhir.');
  return salin(rec);
}

/** Notulen paling baru — null bila belum ada.
 * @param {string} chatId
 * @returns {NotulenRec|null} */
export function notulenTerakhir(chatId) {
  const list = db[chatId]?.notulen || [];
  if (!list.length) return null;
  return salin(list.reduce((a, b) => (b.ts >= a.ts ? b : a)));
}

/** @param {NotulenRec|null} n */
export function formatNotulen(n) {
  if (!n) return '';
  const poin = (n.poin || []).map((p) => `  ◉ ${p}`);
  const lanjut = (n.tindakLanjut || []).map((p) => `  ◉ ${p}`);
  return [
    `📝 *Notulen \`${n.id}\` — ${n.tanggal}*`,
    `◉ Topik : ${n.topik}`,
    `◉ Peserta : ${(n.peserta || []).join(', ')}`,
    '◉ Poin pembahasan:',
    ...(poin.length ? poin : ['  ◉ (kosong)']),
    '◉ Tindak lanjut:',
    ...(lanjut.length ? lanjut : ['  ◉ (tidak ada)']),
  ].join('\n');
}

// ── #335 Tugas tim ─────────────────────────────────────────────────────────

const BOBOT_PRIORITAS = { tinggi: 0, sedang: 1, rendah: 2 };

/** Urutan tampil: deadline terdekat (kosong paling akhir) → prioritas → waktu input. */
function bandingTugas(a, b) {
  if (a.deadline !== b.deadline) {
    if (!a.deadline) return 1;
    if (!b.deadline) return -1;
    return a.deadline < b.deadline ? -1 : 1;
  }
  return (BOBOT_PRIORITAS[a.prioritas] ?? 3) - (BOBOT_PRIORITAS[b.prioritas] ?? 3) || a.ts - b.ts;
}

/** Tambah tugas (maks 100 tugas aktif per chat).
 * @param {string} chatId
 * @param {{ judul?: string, penanggung?: string, deadline?: string, prioritas?: string }} data
 * @returns {TugasRec} */
export function tugasAdd(chatId, { judul, penanggung, deadline, prioritas } = {}) {
  const j = teks(judul, 'Judul tugas wajib 1-80 karakter.', 1, 80);
  const p = teks(penanggung, 'Penanggung jawab wajib 1-30 karakter.', 1, 30);
  /** @type {string|null} */
  let dl = null;
  if (deadline != null && String(deadline).trim() !== '') {
    const s = String(deadline).trim();
    const d = new Date(`${s}T00:00:00Z`);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(s) || Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== s) {
      throw new Error('Deadline harus tanggal valid format YYYY-MM-DD.');
    }
    dl = s;
  }
  const pr = prioritas == null || String(prioritas).trim() === '' ? 'sedang' : String(prioritas).trim().toLowerCase();
  if (!PRIORITAS.includes(pr)) throw new Error(`Prioritas harus salah satu: ${PRIORITAS.join(', ')}.`);
  /** @type {TugasRec[]} */
  const list = ruang(chatId, 'tugas', () => []);
  if (list.filter((t) => !t.selesai).length >= TUGAS_AKTIF_MAX) {
    throw new Error(`Maksimal ${TUGAS_AKTIF_MAX} tugas aktif per chat. Selesaikan yang lama dulu.`);
  }
  /** @type {TugasRec} */
  const rec = {
    id: unikId(list, 'tg', 4), judul: j, penanggung: p, deadline: dl, selesai: false,
    prioritas: /** @type {'tinggi'|'sedang'|'rendah'} */ (pr), dibuat: wibToday(), ts: Date.now(), selesaiPada: null,
  };
  list.push(rec);
  save();
  return salin(rec);
}

/** Tandai tugas selesai by id atau nomor urut tugas aktif (1 = teratas list).
 * @param {string} chatId
 * @param {string|number} ref
 * @returns {TugasRec} */
export function tugasSelesai(chatId, ref) {
  /** @type {TugasRec[]} */
  const list = ruang(chatId, 'tugas', () => []);
  const aktif = list.filter((t) => !t.selesai);
  const q = String(ref ?? '').trim();
  /** @type {TugasRec|null} */
  let rec = null;
  if (/^\d+$/.test(q)) rec = aktif[Number(q) - 1] || null;
  else rec = aktif.find((t) => t.id.toLowerCase() === q.toLowerCase()) || null;
  if (!rec) {
    const done = list.find((t) => t.id.toLowerCase() === q.toLowerCase());
    if (done) throw new Error(`Tugas ${done.id} sudah ditandai selesai.`);
    throw new Error('Tugas tidak ditemukan. Cek id lewat .tugas list.');
  }
  rec.selesai = true;
  rec.selesaiPada = wibToday();
  save();
  return salin(rec);
}

/** Daftar tugas aktif (belum selesai), filter penanggung & prioritas opsional.
 * @param {string} chatId
 * @param {{ penanggung?: string, prioritas?: string }} [p]
 * @returns {Array<TugasRec>} */
export function tugasList(chatId, { penanggung, prioritas } = {}) {
  let list = (db[chatId]?.tugas || []).filter((t) => !t.selesai);
  if (penanggung != null && String(penanggung).trim() !== '') {
    const nama = String(penanggung).trim();
    list = list.filter((t) => namaSama(t.penanggung, nama));
  }
  if (prioritas != null && String(prioritas).trim() !== '') {
    const pr = String(prioritas).trim().toLowerCase();
    if (!PRIORITAS.includes(pr)) throw new Error(`Prioritas harus salah satu: ${PRIORITAS.join(', ')}.`);
    list = list.filter((t) => t.prioritas === pr);
  }
  return [...list].sort(bandingTugas).map(salin);
}

/** Tugas aktif dengan deadline sebelum hari ini (WIB dari `now`).
 * @param {string} chatId
 * @param {number} [now] epoch ms — override untuk test
 * @returns {Array<TugasRec>} */
export function tugasTerlambat(chatId, now = Date.now()) {
  const hari = wibToday(now);
  return (db[chatId]?.tugas || [])
    .filter((t) => !t.selesai && t.deadline && t.deadline < hari)
    .sort((a, b) => (String(a.deadline) < String(b.deadline) ? -1 : 1))
    .map(salin);
}

/** @param {Array<TugasRec>|null} list */
export function formatTugas(list) {
  if (!list) return '';
  if (!list.length) return '📋 *Tugas Tim*\n◉ (tidak ada tugas aktif)';
  const baris = list.map((t) => `◉ \`${t.id}\` ${t.judul} — ${t.penanggung}${t.deadline ? ` — deadline ${t.deadline}` : ''} [${t.prioritas}]`);
  return `📋 *Tugas Tim*\n${baris.join('\n')}`;
}

// ── #336 Pengingat deadline & prioritas ────────────────────────────────────

/** Fungsi murni: kelompokkan tugas aktif berlabel, urut terlambat → hari ini →
 * 3 hari → minggu ini → nanti → tanpa deadline; dalam grup prioritas tinggi dulu.
 * @param {Array<TugasRec>} tugas
 * @param {number} [now] epoch ms — override untuk test
 * @returns {Array<GrupPrioritas>} */
export function urutkanPrioritas(tugas, now = Date.now()) {
  const hari = wibToday(now);
  const d3 = geserHari(hari, 3);
  const d7 = geserHari(hari, 7);
  /** @type {Record<string, TugasRec[]>} */
  const kantong = { terlambat: [], hariIni: [], tigaHari: [], mingguIni: [], nanti: [], tanpaDeadline: [] };
  for (const t of Array.isArray(tugas) ? tugas : []) {
    if (!t || t.selesai) continue;
    const dl = t.deadline;
    if (!dl) kantong.tanpaDeadline.push(salin(t));
    else if (dl < hari) kantong.terlambat.push(salin(t));
    else if (dl === hari) kantong.hariIni.push(salin(t));
    else if (dl <= d3) kantong.tigaHari.push(salin(t));
    else if (dl <= d7) kantong.mingguIni.push(salin(t));
    else kantong.nanti.push(salin(t));
  }
  for (const k of Object.keys(kantong)) kantong[k].sort(bandingTugas);
  const label = [
    ['terlambat', '🔴 Terlambat'], ['hariIni', '🟠 Hari ini'], ['tigaHari', '🟡 3 hari'], ['mingguIni', '🟢 Minggu ini'],
    ['nanti', '🗓️ Nanti'], ['tanpaDeadline', '⚪ Tanpa deadline'],
  ];
  return label.filter(([k]) => kantong[k].length).map(([k, l]) => ({ kunci: k, label: l, items: kantong[k] }));
}

/** Ringkasan prioritas dari tugas aktif chat.
 * @param {string} chatId
 * @param {number} [now] epoch ms — override untuk test
 * @returns {Array<GrupPrioritas>} */
export function prioritasRingkas(chatId, now = Date.now()) {
  return urutkanPrioritas(db[chatId]?.tugas || [], now);
}

/** @param {Array<GrupPrioritas>|null} grup */
export function formatPrioritas(grup) {
  if (!grup) return '';
  if (!grup.length) return '⏰ *Prioritas Tugas*\n◉ (tidak ada tugas aktif)';
  const bagian = grup.map((g) => [
    `*${g.label}*`,
    ...g.items.map((t) =>
      `◉ \`${t.id}\` ${t.judul} — ${t.penanggung} (${t.deadline ? `deadline ${t.deadline}` : 'tanpa deadline'}, ${t.prioritas})`),
  ].join('\n'));
  return `⏰ *Prioritas Tugas*\n${bagian.join('\n')}`;
}

// ── #337 Template LPJ ──────────────────────────────────────────────────────

/** @param {unknown} items
 * @returns {Array<{ nama: string, nilai: number }>} */
function daftarAnggaran(items) {
  if (items == null) return [];
  if (!Array.isArray(items)) throw new Error('Item anggaran wajib berupa array { nama, nilai }.');
  return items.map((it, i) => {
    const nama = teks(it?.nama, `Nama item anggaran ke-${i + 1} wajib 1-40 karakter.`, 1, 40);
    const nilai = angkaInt(it?.nilai, `Nilai item "${nama}" harus angka 0-${KAS_JUMLAH_MAX}.`, 0, KAS_JUMLAH_MAX);
    return { nama, nilai };
  });
}

/** Susun kerangka LPJ lengkap: pendahuluan, pelaksanaan, anggaran (subtotal
 * masuk/keluar/selisih), capaian, kendala, dan penutup.
 * @param {{ namaKegiatan?: string, tanggal?: string, anggaran?: { masuk?: Array<{ nama?: string, nilai?: number }>, keluar?: Array<{ nama?: string, nilai?: number }> }, capaian?: string[], kendala?: string[] }} p
 * @returns {LpjDoc} */
export function lpjTemplate({ namaKegiatan, tanggal, anggaran, capaian, kendala } = {}) {
  const nama = teks(namaKegiatan, 'Nama kegiatan wajib 1-80 karakter.', 1, 80);
  const tgl = teks(tanggal, 'Tanggal kegiatan wajib 1-40 karakter.', 1, 40);
  if (anggaran != null && (typeof anggaran !== 'object' || Array.isArray(anggaran))) {
    throw new Error('Anggaran wajib berupa objek { masuk, keluar }.');
  }
  const masuk = daftarAnggaran(anggaran?.masuk);
  const keluar = daftarAnggaran(anggaran?.keluar);
  const subtotalMasuk = masuk.reduce((a, b) => a + b.nilai, 0);
  const subtotalKeluar = keluar.reduce((a, b) => a + b.nilai, 0);
  return {
    namaKegiatan: nama, tanggal: tgl,
    pendahuluan: `Laporan pertanggungjawaban kegiatan ${nama} pada ${tgl}: pelaksanaan, penggunaan anggaran, dan hasil kegiatan.`,
    pelaksanaan: `Kegiatan ${nama} dilaksanakan sesuai rencana; rincian waktu, tempat, dan pembagian peran dilaporkan panitia.`,
    anggaran: { masuk, keluar, subtotalMasuk, subtotalKeluar, selisih: subtotalMasuk - subtotalKeluar },
    capaian: daftarTeks(capaian ?? [], 'Capaian', 0, 15, 120),
    kendala: daftarTeks(kendala ?? [], 'Kendala', 0, 15, 120),
    penutup: 'Demikian laporan ini dibuat dengan sebenarnya sebagai bentuk tanggung jawab pelaksanaan kegiatan.',
  };
}

/** @param {LpjDoc|null} doc */
export function formatLpj(doc) {
  if (!doc?.anggaran) return '';
  const a = doc.anggaran;
  const item = (list) => list.map((it) => `  ◉ ${it.nama} : Rp ${rp(it.nilai)}`);
  return [
    `📋 *LPJ — ${doc.namaKegiatan}*`,
    `◉ Tanggal kegiatan : ${doc.tanggal}`,
    '',
    '*Pendahuluan*',
    `◉ ${doc.pendahuluan}`,
    '',
    '*Pelaksanaan*',
    `◉ ${doc.pelaksanaan}`,
    '',
    '*Anggaran*',
    ...(a.masuk.length ? ['◉ Kas masuk:', ...item(a.masuk)] : []),
    ...(a.keluar.length ? ['◉ Pengeluaran:', ...item(a.keluar)] : []),
    `◉ Subtotal masuk : Rp ${rp(a.subtotalMasuk)}`,
    `◉ Subtotal keluar : Rp ${rp(a.subtotalKeluar)}`,
    `◉ Selisih : Rp ${rp(a.selisih)} (${a.selisih >= 0 ? 'surplus' : 'defisit'})`,
    '',
    '*Capaian*',
    ...(doc.capaian.length ? doc.capaian.map((c) => `◉ ${c}`) : ['◉ (belum diisi)']),
    '',
    '*Kendala*',
    ...(doc.kendala.length ? doc.kendala.map((c) => `◉ ${c}`) : ['◉ (belum diisi)']),
    '',
    '*Penutup*',
    `◉ ${doc.penutup}`,
  ].join('\n');
}
