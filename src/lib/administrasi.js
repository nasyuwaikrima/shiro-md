// Fitur administrasi & surat-menyurat: surat kuasa, izin/sakit sekolah,
// nomor surat otomatis, arsip dokumen digital, surat pengunduran diri,
// daftar hadir PDF, berita acara, kode klasifikasi arsip, pengingat
// pembayaran invoice, memo internal, checklist & estimasi perjalanan dinas.
// Persisten per chat dalam satu JsonStore (administrasi.json) namespaced:
// { [chatId]: { nosurat, arsip, invoice } }. Dipakai command .kuasa /
// .izinsekolah / .nosurat / .arsip / .resign / .hadirpdf / .beritaacara /
// .klasifikasi / .invoice / .memo / .dinas.

import { randomUUID } from 'node:crypto';
import path from 'node:path';
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import { DATA_DIR } from '../paths.js';
import { JsonStore } from '../infrastructure/storage/json-store.js';

const DAY_MS = 86_400_000;
const WIB_OFFSET_MS = 7 * 60 * 60_000;
const BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
const ROMAWI = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'];
const HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];

export const KODE_SURAT = ['SK', 'RT', 'UND', 'LPJ'];
export const ARSIP_KATEGORI = ['surat', 'keuangan', 'keanggotaan', 'kegiatan', 'lain'];
export const ARSIP_MAX = 200;
export const INVOICE_AKTIF_MAX = 50;
export const HADIR_PESERTA_MAX = 50;
export const MEMO_ISI_MAX = 8;
export const DINAS_HARI_MAX = 30;

const store = new JsonStore({ file: path.join(DATA_DIR, 'administrasi.json') });
const db = store.load();
const save = () => store.write(db);
function bersih(v) { return String(v ?? '').replace(/\s+/g, ' ').trim(); }

function wajib(nilai, label, max = 100) {
  const s = bersih(nilai);
  if (!s) throw new Error(`${label} wajib diisi.`);
  if (s.length > max) throw new Error(`${label} maksimal ${max} karakter.`);
  return s;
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

/** Ambil namespace fitur untuk satu chat (dibuat bila belum ada). */
function ruang(chatId, key, def) {
  if (!db[chatId] || typeof db[chatId] !== 'object') db[chatId] = {};
  if (db[chatId][key] === undefined) db[chatId][key] = def();
  return db[chatId][key];
}

function wibToday(now = Date.now()) {
  const d = new Date(now + WIB_OFFSET_MS);
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`;
}

function tanggalCantik(nilai) {
  const s = bersih(nilai);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  const [y, mo, tgl] = s.split('-').map(Number);
  const d = new Date(Date.UTC(y, mo - 1, tgl));
  return Number.isNaN(d.getTime()) ? s : `${HARI[d.getUTCDay()]}, ${tgl} ${BULAN[mo - 1]} ${y}`;
}

/** Gabung baris, buang baris kosong kembar & trim ujung. */
function gabung(baris) {
  return baris.filter((b, i) => b !== '' || (baris[i - 1] ?? 'x') !== '').join('\n').trim();
}

/** Identitas satu pihak surat: nama wajib, NIK & alamat opsional. */
function pihak(obj, label) {
  const d = obj ?? {};
  return { nama: wajib(d.nama, `Nama ${label}`), nik: bersih(d.nik).slice(0, 30), alamat: bersih(d.alamat).slice(0, 150) };
}

function blokPihak(p) {
  return [`Nama   : ${p.nama}`, p.nik ? `NIK    : ${p.nik}` : '', p.alamat ? `Alamat : ${p.alamat}` : ''];
}

/** Tabel ttd dua pihak (code block agar rata di WhatsApp). */
function ttdDua(labelKiri, labelKanan, namaKiri, namaKanan) {
  const kol = (s) => s.slice(0, 26).padEnd(26);
  return ['```', `${kol(labelKiri)}${labelKanan}`, '', `${kol('(____________)')}(____________)`, `${kol(namaKiri)}${namaKanan}`, '```'];
}

function daftarNomor(items, mulai = 1) { return items.map((s, i) => `${i + mulai}. ${s}`); }

// ── 1. Surat kuasa ─────────────────────────────────────────────────────────

/**
 * Surat kuasa formal: identitas pihak, pasal urusan, penutup, blok ttd dua pihak.
 * @param {{ pemberi?: { nama?: unknown, nik?: unknown, alamat?: unknown }, penerima?: { nama?: unknown, nik?: unknown, alamat?: unknown }, urusan?: unknown, tanggal?: unknown }} data
 * @returns {string} teks surat siap kirim
 */
export function suratKuasa(data) {
  const d = data ?? {};
  const pemberi = pihak(d.pemberi, 'pemberi kuasa'), penerima = pihak(d.penerima, 'penerima kuasa');
  const urusan = wajib(d.urusan, 'Urusan yang dikuasakan', 300);
  return gabung([
    `*SURAT KUASA*`, ``,
    `Yang bertanda tangan di bawah ini:`, ``,
    `*Pemberi Kuasa*`,
    ...blokPihak(pemberi),
    ``,
    `Selanjutnya disebut *Pemberi Kuasa*, dengan ini memberikan kuasa kepada:`, ``,
    `*Penerima Kuasa*`,
    ...blokPihak(penerima),
    ``,
    `untuk dan atas nama Pemberi Kuasa mengurus serta menyelesaikan:`, ``,
    `*Urusan: ${urusan}*`, ``,
    `Pemberian kuasa ini mencakup menandatangani dokumen, mengambil dan menyerahkan berkas, serta melakukan tindakan lain yang diperlukan sepanjang berkaitan dengan urusan dimaksud.`, ``,
    `Demikian surat kuasa ini dibuat dengan sebenarnya untuk dipergunakan sebagaimana mestinya.`, ``,
    tanggalCantik(d.tanggal), ``,
    ...ttdDua('Pemberi Kuasa', 'Penerima Kuasa', pemberi.nama, penerima.nama),
  ]);
}

// ── 2. Surat izin & keterangan sakit sekolah ───────────────────────────────

/**
 * Surat izin/sakit tidak masuk sekolah atas nama orang tua/wali.
 * @param {{ jenis?: 'izin'|'sakit', namaSiswa?: unknown, kelas?: unknown, tanggal?: unknown, alasan?: unknown, orangTua?: unknown }} data
 * @returns {string}
 */
export function suratIzinSekolah(data) {
  const d = data ?? {};
  const jenis = bersih(d.jenis).toLowerCase();
  if (jenis !== 'izin' && jenis !== 'sakit') throw new Error('Jenis surat harus izin atau sakit.');
  const namaSiswa = wajib(d.namaSiswa, 'Nama siswa', 60), kelas = wajib(d.kelas, 'Kelas', 20);
  const tanggal = tanggalCantik(wajib(d.tanggal, 'Tanggal', 40)), alasan = wajib(d.alasan, 'Alasan', 200);
  const orangTua = wajib(d.orangTua, 'Nama orang tua/wali', 60);
  const kalimat = jenis === 'sakit'
    ? `sedang sakit (${alasan}) sehingga tidak dapat mengikuti kegiatan belajar mengajar pada tanggal tersebut.`
    : `tidak dapat masuk sekolah pada tanggal tersebut karena ${alasan}.`;
  return gabung([
    `*SURAT IZIN TIDAK MASUK SEKOLAH*`, ``,
    `Dengan hormat,`, ``,
    `Saya yang bertanda tangan di bawah ini, orang tua/wali dari:`, ``,
    `Nama Siswa : ${namaSiswa}`,
    `Kelas      : ${kelas}`, ``,
    `memberitahukan bahwa anak kami ${kalimat}`, ``,
    `Kami mohon Bapak/Ibu Wali Kelas berkenan memberikan izin dan pencatatan kehadiran sesuai kondisi. Atas perhatiannya, saya ucapkan terima kasih.`, ``,
    `Hormat saya,`,
    `Orang Tua/Wali`, ``,
    `*${orangTua}*`, ``,
    tanggal,
  ]);
}

/**
 * Surat keterangan sakit untuk keperluan cetak/ajukan.
 * @param {{ nama?: unknown, hariSakit?: number|string, diagnosa?: unknown, dokter?: unknown }} data
 * @returns {string} teks surat siap kirim
 */
export function suratSakitCetak(data) {
  const d = data ?? {};
  const nama = wajib(d.nama, 'Nama', 60);
  const hari = angkaInt(d.hariSakit, 'Hari sakit harus angka 1-30.', 1, 30);
  const diagnosa = bersih(d.diagnosa), dokter = bersih(d.dokter);
  return gabung([
    `*SURAT KETERANGAN SAKIT*`, ``,
    `Yang bertanda tangan di bawah ini menerangkan bahwa:`, ``,
    `Nama       : ${nama}`,
    `Lama Sakit : ${hari} hari`,
    diagnosa ? `Diagnosa   : ${diagnosa}` : '',
    dokter ? `Dokter     : ${dokter}` : '',
    ``,
    `dalam kondisi tidak sehat sehingga tidak dapat melakukan aktivitas kerja/sekolah selama periode tersebut, dan dianjurkan istirahat hingga kondisi membaik.`, ``,
    `Surat keterangan ini dibuat untuk dipergunakan sebagaimana mestinya.`, ``,
    `Dokter Pemeriksa,`, ``,
    `( ${dokter || '.......................'} )`,
  ]);
}

// ── 3. Nomor surat otomatis ────────────────────────────────────────────────

/**
 * Terbitkan nomor surat `001/KODE/III/2026`. Counter naik per kode per tahun.
 * @param {string} chatId @param {{ kode?: string, bulan?: number|string, tahun?: number|string }} data
 * @returns {{ nomor: string, urut: number, kode: string, bulan: number, tahun: number }}
 */
export function nomorSurat(chatId, data = {}) {
  const d = data ?? {};
  const kode = bersih(d.kode).toUpperCase();
  if (!KODE_SURAT.includes(kode)) throw new Error(`Kode surat harus salah satu: ${KODE_SURAT.join(', ')}.`);
  const sekarang = new Date(Date.now() + WIB_OFFSET_MS);
  const bulan = d.bulan == null ? sekarang.getUTCMonth() + 1 : angkaInt(d.bulan, 'Bulan harus angka 1-12.', 1, 12);
  const tahun = d.tahun == null ? sekarang.getUTCFullYear() : angkaInt(d.tahun, 'Tahun harus angka 1990-2100.', 1990, 2100);
  /** @type {Record<string, Record<string, number>>} */
  const buku = ruang(chatId, 'nosurat', () => ({}));
  const perTahun = (buku[tahun] = buku[tahun] || {});
  const urut = (perTahun[kode] || 0) + 1;
  perTahun[kode] = urut;
  save();
  return { nomor: `${String(urut).padStart(3, '0')}/${kode}/${ROMAWI[bulan - 1]}/${tahun}`, urut, kode, bulan, tahun };
}

/**
 * Rekap pemakaian nomor surat per kode (satu tahun atau semua).
 * @param {string} chatId @param {number|string} [tahun]
 * @returns {Array<{ tahun: number, kode: string, terpakai: number }>} urut tahun desc, kode asc
 */
export function nomorList(chatId, tahun) {
  const hasil = [];
  for (const [th, perKode] of Object.entries(db[chatId]?.nosurat || {})) {
    if (tahun != null && Number(th) !== angkaInt(tahun, 'Tahun harus angka 1990-2100.', 1990, 2100)) continue;
    for (const [kode, terpakai] of Object.entries(/** @type {Record<string, number>} */ (perKode))) {
      hasil.push({ tahun: Number(th), kode, terpakai });
    }
  }
  return hasil.sort((a, b) => b.tahun - a.tahun || a.kode.localeCompare(b.kode));
}

/** Reset counter nomor surat satu tahun (panggil dengan cek admin). @returns {boolean} */
export function nomorReset(chatId, tahun) {
  const th = angkaInt(tahun, 'Tahun harus angka 1990-2100.', 1990, 2100);
  const buku = db[chatId]?.nosurat;
  if (!buku || !buku[th]) return false;
  delete buku[th];
  save();
  return true;
}

/** @param {Array<{ tahun: number, kode: string, terpakai: number }>|null} list */
export function formatNosurat(list) {
  if (!list) return '';
  if (!list.length) return '🔢 *Nomor Surat*\n◉ (belum ada nomor terbit)';
  return `🔢 *Nomor Surat*\n${list.map((r) => `◉ ${r.kode} ${r.tahun} — ${r.terpakai} surat terbit`).join('\n')}`;
}

// ── 4. Arsip dokumen digital ───────────────────────────────────────────────

/**
 * Simpan dokumen ke arsip chat (maks 200 entri per chat).
 * @param {string} chatId @param {{ judul?: unknown, kategori?: string, ref?: unknown, catatan?: unknown }} data
 * @returns {{ id: string, judul: string, kategori: string, ref: string, catatan: string, tanggal: string, ts: number }}
 */
export function arsipTambah(chatId, data = {}) {
  const d = data ?? {};
  const judul = wajib(d.judul, 'Judul dokumen', 120), kategori = bersih(d.kategori).toLowerCase();
  if (!ARSIP_KATEGORI.includes(kategori)) throw new Error(`Kategori harus salah satu: ${ARSIP_KATEGORI.join(', ')}.`);
  /** @type {Array<{ id: string }>} */ const list = ruang(chatId, 'arsip', () => []);
  if (list.length >= ARSIP_MAX) throw new Error(`Arsip penuh (maks ${ARSIP_MAX} dokumen per chat). Hapus yang lama dulu.`);
  const rec = {
    id: unikId(list, 'ar', 3), judul, kategori, ref: bersih(d.ref).slice(0, 40),
    catatan: bersih(d.catatan).slice(0, 200),
    tanggal: wibToday(), ts: Date.now(),
  };
  list.push(rec);
  save();
  return { ...rec };
}

/** Cari arsip: substring judul + catatan, tidak peduli besar/kecil. @param {string} chatId @param {string} kata */
export function arsipCari(chatId, kata) {
  const k = bersih(kata).toLowerCase();
  if (!k) throw new Error('Kata kunci pencarian wajib diisi.');
  return (db[chatId]?.arsip || []).filter((r) => `${r.judul} ${r.catatan}`.toLowerCase().includes(k)).map((r) => ({ ...r }));
}

/** Daftar arsip satu kategori. @param {string} chatId @param {string} kategori */
export function arsipByKategori(chatId, kategori) {
  const kat = bersih(kategori).toLowerCase();
  if (!ARSIP_KATEGORI.includes(kat)) throw new Error(`Kategori harus salah satu: ${ARSIP_KATEGORI.join(', ')}.`);
  return (db[chatId]?.arsip || []).filter((r) => r.kategori === kat).map((r) => ({ ...r }));
}

/** Hapus arsip by id. @param {string} chatId @param {string} ref id arsip @returns {boolean} */
export function arsipHapus(chatId, ref) {
  const id = bersih(ref).toLowerCase();
  const list = db[chatId]?.arsip || [];
  const idx = list.findIndex((r) => r.id.toLowerCase() === id);
  if (idx < 0) throw new Error('Arsip tidak ditemukan. Cek id di .arsip list.');
  list.splice(idx, 1);
  save();
  return true;
}

/** @param {Array<{ id: string, judul: string, kategori: string, catatan: string, tanggal: string }>|null} list */
export function formatArsip(list) {
  if (!list) return '';
  if (!list.length) return '🗂️ *Arsip Dokumen*\n◉ (kosong)';
  const baris = list.slice(0, 25).map((r) => `◉ \`${r.id}\` [${r.kategori}] ${r.judul}${r.catatan ? ` — ${r.catatan}` : ''} (${r.tanggal})`).join('\n');
  const sisa = list.length > 25 ? `\n… +${list.length - 25} arsip lain` : '';
  return `🗂️ *Arsip Dokumen* (${list.length})\n${baris}${sisa}`;
}

// ── 5. Surat pengunduran diri ──────────────────────────────────────────────

/**
 * Surat resign formal: ucapan terima kasih, permintaan proses, ttd. Tanggal
 * efektif bebas — teks menyarankan notice period.
 * @param {{ nama?: unknown, jabatan?: unknown, perusahaan?: unknown, tanggalEfektif?: unknown, alasan?: unknown, admin?: unknown }} data
 * @returns {string}
 */
export function suratResign(data) {
  const d = data ?? {};
  const nama = wajib(d.nama, 'Nama', 60), jabatan = wajib(d.jabatan, 'Jabatan', 60);
  const perusahaan = wajib(d.perusahaan, 'Perusahaan', 80);
  const tanggalEfektif = tanggalCantik(wajib(d.tanggalEfektif, 'Tanggal efektif', 40));
  const admin = bersih(d.admin);
  return gabung([
    `*SURAT PENGUNDURAN DIRI*`, ``,
    `Kepada Yth.`,
    `Bapak/Ibu Pimpinan *${perusahaan}*`,
    `di Tempat`, ``,
    `Dengan hormat,`, ``,
    `Saya yang bertanda tangan di bawah ini:`, ``,
    `Nama    : ${nama}`,
    `Jabatan : ${jabatan}`, ``,
    `dengan ini menyampaikan pengunduran diri dari jabatan ${jabatan} di ${perusahaan}, efektif mulai *${tanggalEfektif}*.`, ``,
    bersih(d.alasan), ``,
    `Saya mengucapkan terima kasih atas kesempatan, bimbingan, dan kerja sama yang diberikan selama saya bekerja. Saya berkomitmen menyelesaikan kewajiban dan serah terima pekerjaan sebelum tanggal efektif. Sebagai bentuk sopan santun, surat ini sebaiknya disampaikan minimal 14 hari sebelum tanggal efektif atau sesuai notice period pada kontrak.`, ``,
    `Mohon Bapak/Ibu berkenan memproses pengunduran diri ini sesuai ketentuan yang berlaku.`, ``,
    `Hormat saya,`, ``,
    `*${nama}*`,
    ``,
    admin ? `Mengetahui,\n\n\n*${admin}*` : '',
  ]);
}

// ── 6. Daftar hadir PDF & berita acara ─────────────────────────────────────

const A4 = /** @type {[number, number]} */ ([595, 842]);
const MARGIN = 40;
const INK = rgb(0.06, 0.09, 0.16);
const ABU = rgb(0.35, 0.4, 0.5);
const GARIS = rgb(0.85, 0.87, 0.9);

/** Karakter di luar WinAnsi dibuang/diganti agar pdf-lib tidak gagal encode. */
function pdfAman(teks) {
  return String(teks ?? '')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/[^\u0020-\u007E\u00A1-\u00FF]/g, '');
}

/** Normalisasi & validasi daftar peserta. @param {unknown[]} peserta */
function normalisasiPeserta(peserta, maks = HADIR_PESERTA_MAX) {
  const list = (Array.isArray(peserta) ? peserta : []).map((p) => bersih(p));
  if (!list.length) throw new Error('Minimal 1 peserta.');
  if (list.length > maks) throw new Error(`Maksimal ${maks} peserta.`);
  const kosong = list.findIndex((p) => !p);
  if (kosong >= 0) throw new Error(`Nama peserta ke-${kosong + 1} wajib diisi.`);
  return list.map((p) => p.slice(0, 60));
}

/**
 * PDF daftar hadir A4: kolom No/Nama/Tanda Tangan/Keterangan, garis per baris.
 * @param {{ judul?: unknown, tanggal?: unknown, peserta?: unknown[] }} data
 * @returns {Promise<Uint8Array>}
 */
export async function daftarHadirPdf(data) {
  const d = data ?? {};
  const judul = pdfAman(wajib(d.judul, 'Judul', 80));
  const tanggal = pdfAman(tanggalCantik(wajib(d.tanggal, 'Tanggal', 40)));
  const peserta = normalisasiPeserta(d.peserta ?? []);

  const doc = await PDFDocument.create();
  doc.setTitle(`Daftar Hadir ${judul}`);
  let page = doc.addPage(A4);
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const width = page.getWidth() - MARGIN * 2;
  const ROW = 24;
  const kolom = { no: MARGIN, nama: MARGIN + 34, ttd: MARGIN + width * 0.5, ket: MARGIN + width * 0.82 };

  /** Kepala tabel pada satu halaman; return posisi y baris pertama. */
  const kepala = (p, y) => {
    p.drawText(judul.toUpperCase(), { x: MARGIN, y: y - 16, size: 14, font: bold, color: INK });
    p.drawText(`Tanggal: ${tanggal}`, { x: MARGIN, y: y - 32, size: 10, font, color: ABU });
    y -= 46;
    p.drawText('NO', { x: kolom.no, y: y - 10, size: 9, font: bold, color: ABU }); p.drawText('NAMA', { x: kolom.nama, y: y - 10, size: 9, font: bold, color: ABU });
    p.drawText('TANDA TANGAN', { x: kolom.ttd, y: y - 10, size: 9, font: bold, color: ABU }); p.drawText('KETERANGAN', { x: kolom.ket, y: y - 10, size: 9, font: bold, color: ABU });
    y -= 16;
    p.drawLine({ start: { x: MARGIN, y }, end: { x: MARGIN + width, y }, thickness: 1, color: INK });
    return y;
  };

  let y = kepala(page, page.getHeight() - MARGIN);
  peserta.forEach((nama, i) => {
    if (y - ROW < MARGIN) {
      page = doc.addPage(A4);
      y = kepala(page, page.getHeight() - MARGIN);
    }
    y -= ROW;
    page.drawText(String(i + 1), { x: kolom.no, y: y - 4, size: 10, font, color: INK });
    page.drawText(pdfAman(nama), { x: kolom.nama, y: y - 4, size: 10, font, color: INK });
    page.drawLine({ start: { x: MARGIN, y: y - 10 }, end: { x: MARGIN + width, y: y - 10 }, thickness: 0.5, color: GARIS });
  });
  return doc.save();
}

/**
 * Teks berita acara formal: kepala nomor, daftar hadir, hasil kegiatan, ttd.
 * @param {{ nomor?: unknown, judul?: unknown, hari?: unknown, tanggal?: unknown, tempat?: unknown, peserta?: unknown[], hasil?: unknown[] }} data
 * @returns {string}
 */
export function beritaAcara(data) {
  const d = data ?? {};
  const nomor = wajib(d.nomor, 'Nomor berita acara', 60), judul = wajib(d.judul, 'Judul kegiatan', 100);
  const hari = wajib(d.hari, 'Hari', 20), tanggal = tanggalCantik(wajib(d.tanggal, 'Tanggal', 40));
  const tempat = wajib(d.tempat, 'Tempat', 80);
  const peserta = normalisasiPeserta(d.peserta ?? []);
  const hasil = (Array.isArray(d.hasil) ? d.hasil : []).map((h) => bersih(h));
  if (!hasil.length || hasil.some((h) => !h)) throw new Error('Hasil kegiatan wajib diisi (minimal 1 poin).');
  if (hasil.length > 15) throw new Error('Maksimal 15 poin hasil kegiatan.');
  return gabung([
    `*BERITA ACARA*`,
    `Nomor: ${nomor}`, ``,
    `Pada hari ${hari}, tanggal ${tanggal}, bertempat di ${tempat}, dilaksanakan kegiatan *${judul}* yang dihadiri oleh:`, ``,
    ...daftarNomor(peserta), ``,
    `Kegiatan berjalan sesuai agenda dan menghasilkan:`, ``,
    ...daftarNomor(hasil), ``,
    `Demikian berita acara ini dibuat dengan sebenarnya untuk dipergunakan sebagaimana mestinya.`, ``,
    ...ttdDua('Yang Membuat', 'Yang Menerima', '(................)', '(................)'),
  ]);
}

// ── 7. Kode klasifikasi arsip ──────────────────────────────────────────────

/** @typedef {{ kode: string, uraian: string, kata: string[] }} Klasifikasi */

/** @type {Array<Klasifikasi>} Bank kode klasifikasi arsip umum instansi. */
const KLASIFIKASI_BANK = [
  { kode: '000', uraian: 'Umum', kata: ['umum', 'serbaneka', 'macam'] },
  { kode: '100', uraian: 'Pemerintahan & Kewilayahan', kata: ['pemerintah', 'desa', 'kelurahan', 'kecamatan', 'kabupaten', 'rt', 'rw', 'warga'] },
  { kode: '111', uraian: 'Kepegawaian', kata: ['pegawai', 'karyawan', 'cpns', 'pns', 'honorer', 'pangkat', 'pensiun', 'tunjangan', 'kenaikan pangkat', 'surat keputusan', 'pengangkatan', 'pemberhentian', 'pelantikan', 'mutasi'] },
  { kode: '200', uraian: 'Keuangan', kata: ['keuangan', 'dana', 'uang', 'biaya', 'pembukuan', 'kas', 'pajak', 'retribusi', 'npwp'] },
  { kode: '211', uraian: 'Anggaran & Realisasi', kata: ['anggaran', 'realisasi', 'rkat', 'apbdes', 'rencana kerja'] },
  { kode: '212', uraian: 'Pembayaran & Tagihan', kata: ['pembayaran', 'tagihan', 'nota', 'kwitansi', 'invoice', 'reimburse', 'pelunasan'] },
  { kode: '300', uraian: 'Perlengkapan & Aset', kata: ['perlengkapan', 'aset', 'barang', 'belanja', 'pengadaan'] },
  { kode: '311', uraian: 'Inventaris Barang', kata: ['inventaris', 'stok', 'gudang', 'peminjaman barang', 'mutasi barang'] },
  { kode: '312', uraian: 'Gedung & Kendaraan', kata: ['gedung', 'kantor', 'kendaraan', 'mobil', 'motor', 'servis', 'perbaikan', 'sewa'] },
  { kode: '400', uraian: 'Keamanan & Ketertiban', kata: ['keamanan', 'ketertiban', 'linmas', 'ronda', 'siskamling', 'darurat', 'kebakaran'] },
  { kode: '411', uraian: 'Izin & Perizinan', kata: ['izin', 'perizinan', 'siup', 'imb', 'rekomendasi', 'pengantar'] },
  { kode: '500', uraian: 'Kegiatan', kata: ['kegiatan', 'acara', 'agenda', 'kerja bakti', 'gotong royong', 'lomba', 'perayaan', 'ulang tahun'] },
  { kode: '511', uraian: 'Rapat & Musyawarah', kata: ['rapat', 'musyawarah', 'notulen', 'sidang', 'koordinasi', 'rakor'] },
  { kode: '512', uraian: 'Pelatihan & Seminar', kata: ['pelatihan', 'seminar', 'workshop', 'diklat', 'bimtek', 'sosialisasi', 'webinar'] },
  { kode: '600', uraian: 'Pendidikan', kata: ['pendidikan', 'sekolah', 'belajar', 'kelas', 'akademik', 'ujian', 'nilai', 'rapor'] },
  { kode: '611', uraian: 'Siswa & Peserta Didik', kata: ['siswa', 'murid', 'peserta didik', 'presensi', 'wali murid'] },
  { kode: '700', uraian: 'Kesehatan', kata: ['kesehatan', 'klinik', 'puskesmas', 'posyandu', 'obat', 'imunisasi', 'vitamin'] },
  { kode: '711', uraian: 'Pelayanan Kesehatan', kata: ['pasien', 'pemeriksaan', 'berobat', 'sakit', 'rekam medis'] },
  { kode: '800', uraian: 'Persuratan & Tata Usaha', kata: ['persuratan', 'tata usaha', 'arsip', 'ekspedisi', 'dokumen'] },
  { kode: '811', uraian: 'Surat Masuk & Keluar', kata: ['surat masuk', 'surat keluar', 'surat menyurat', 'registrasi surat', 'agenda surat'] },
  { kode: '900', uraian: 'Hukum & Perjanjian', kata: ['hukum', 'perjanjian', 'sengketa', 'pidana', 'perdata', 'advokat'] },
  { kode: '911', uraian: 'Kontrak & Kerja Sama', kata: ['kontrak', 'kerja sama', 'mou', 'nota kesepahaman', 'moa', 'kemitraan'] },
];

/** Kata muncul sebagai kata utuh (multi-kata: substring). */
function kataAda(judulLower, kataLower) {
  if (kataLower.includes(' ')) return judulLower.includes(kataLower);
  return judulLower.split(/\W+/).includes(kataLower);
}

/** Cari kode klasifikasi by kata kunci (uraian/kode/keyword). @param {string} kata @returns {Array<Klasifikasi>} */
export function klasifikasiCari(kata) {
  const k = bersih(kata).toLowerCase();
  if (!k) throw new Error('Kata kunci klasifikasi wajib diisi.');
  return KLASIFIKASI_BANK.filter((r) => r.kode === k || r.uraian.toLowerCase().includes(k) || r.kata.some((w) => w.includes(k)))
    .map((r) => ({ ...r, kata: [...r.kata] }));
}

/** Seluruh bank kode klasifikasi. @returns {Array<Klasifikasi>} */
export function klasifikasiList() {
  return KLASIFIKASI_BANK.map((r) => ({ ...r, kata: [...r.kata] }));
}

/**
 * Usulkan kode klasifikasi untuk judul dokumen (by keyword, default 000 Umum).
 * @param {string} judulDokumen
 * @returns {{ kode: string, uraian: string, kata: string }} kode terbaik + keyword yang cocok
 */
export function usulKode(judulDokumen) {
  const judul = bersih(judulDokumen).toLowerCase();
  if (!judul) throw new Error('Judul dokumen wajib diisi.');
  let hasil = { kode: '000', uraian: 'Umum', kata: '' };
  for (const r of KLASIFIKASI_BANK) for (const w of r.kata) {
    if (kataAda(judul, w) && w.length > hasil.kata.length) hasil = { kode: r.kode, uraian: r.uraian, kata: w };
  }
  return hasil;
}

/** @param {Array<Klasifikasi>|null} list */
export function formatKlasifikasi(list) {
  if (!list) return '';
  if (!list.length) return '🗃️ *Klasifikasi Arsip*\n◉ (kode tidak ditemukan)';
  return `🗃️ *Klasifikasi Arsip*\n${list.map((r) => `◉ ${r.kode} — ${r.uraian}`).join('\n')}`;
}

// ── 8. Pengingat pembayaran invoice ────────────────────────────────────────

/** Status jatuh tempo: 'jatuh tempo' | '≤3 hari' | 'aman'. */
function statusTempo(jatuhTempo, now) {
  const selisih = Math.round((Date.parse(jatuhTempo) - Date.parse(wibToday(now))) / DAY_MS);
  return selisih < 0 ? 'jatuh tempo' : selisih <= 3 ? '≤3 hari' : 'aman';
}

/** @typedef {{ id: string, pelanggan: string, jumlah: number, jatuhTempo: string, catatan: string, status: 'aktif'|'lunas', dibuat: string, ts: number, tanggalLunas: string|null }} Invoice */

/**
 * Catat invoice baru (maks 50 aktif per chat).
 * @param {string} chatId @param {{ pelanggan?: unknown, jumlah?: number|string, jatuhTempo?: unknown, catatan?: unknown }} data
 * @returns {Invoice}
 */
export function invoiceAdd(chatId, data = {}) {
  const d = data ?? {};
  const pelanggan = wajib(d.pelanggan, 'Nama pelanggan', 60), jatuhTempo = bersih(d.jatuhTempo);
  const jumlah = Math.round(Number(d.jumlah));
  if (!Number.isFinite(jumlah) || jumlah <= 0 || jumlah > 1_000_000_000_000) throw new Error('Jumlah invoice harus angka 1-1000000000000.');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(jatuhTempo) || Number.isNaN(Date.parse(jatuhTempo))) throw new Error('Jatuh tempo wajib format YYYY-MM-DD yang valid.');
  /** @type {Invoice[]} */ const list = ruang(chatId, 'invoice', () => []);
  if (list.filter((r) => r.status !== 'lunas').length >= INVOICE_AKTIF_MAX) {
    throw new Error(`Maksimal ${INVOICE_AKTIF_MAX} invoice aktif per chat. Lunaskan yang selesai dulu.`);
  }
  /** @type {Invoice} */
  /** @type {Invoice} */ const rec = {
    id: unikId(list, 'inv', 3), pelanggan, jumlah, jatuhTempo, catatan: bersih(d.catatan).slice(0, 150),
    status: 'aktif', dibuat: wibToday(), ts: Date.now(), tanggalLunas: null,
  };
  list.push(rec);
  save();
  return { ...rec };
}

/**
 * Daftar invoice belum lunas + status tempo; lunas ikut bila `semua`.
 * @param {string} chatId @param {number} [now] epoch ms — override untuk test @param {boolean} [semua]
 * @returns {Array<Invoice & { statusTempo?: string }>}
 */
export function invoiceList(chatId, now = Date.now(), semua = false) {
  return (db[chatId]?.invoice || []).filter((r) => semua || r.status !== 'lunas')
    .map((r) => ({ ...r, statusTempo: r.status === 'lunas' ? undefined : statusTempo(r.jatuhTempo, now) }));
}

/** Tandai invoice lunas (diarsipkan selesai). @param {string} chatId @param {string} ref id invoice @returns {Invoice} */
export function invoiceLunas(chatId, ref) {
  const id = bersih(ref).toLowerCase();
  const rec = (db[chatId]?.invoice || []).find((r) => r.id.toLowerCase() === id);
  if (!rec) throw new Error('Invoice tidak ditemukan. Cek id di .invoice list.');
  if (rec.status === 'lunas') throw new Error(`Invoice ${rec.id} sudah lunas.`);
  rec.status = 'lunas';
  rec.tanggalLunas = wibToday();
  save();
  return { ...rec };
}

/**
 * Rekap pembayaran: total tertagih (belum lunas) & terlambat.
 * @param {string} chatId @param {number} [now] epoch ms — override untuk test
 * @returns {{ totalTertagih: number, totalTerlambat: number, jumlahAktif: number, jumlahTerlambat: number, jumlahLunas: number }} nilai dalam rupiah
 */
export function invoiceRekap(chatId, now = Date.now()) {
  const list = db[chatId]?.invoice || [];
  const aktif = list.filter((r) => r.status !== 'lunas');
  const terlambat = aktif.filter((r) => statusTempo(r.jatuhTempo, now) === 'jatuh tempo');
  const jumlah = (arr) => arr.reduce((s, r) => s + r.jumlah, 0);
  return {
    totalTertagih: jumlah(aktif), totalTerlambat: jumlah(terlambat),
    jumlahAktif: aktif.length, jumlahTerlambat: terlambat.length, jumlahLunas: list.length - aktif.length,
  };
}

/** @param {Array<Invoice & { statusTempo?: string }> | null} list */
export function formatInvoice(list) {
  if (!list) return '';
  if (!list.length) return '🧾 *Invoice*\n◉ (semua lunas / kosong)';
  const rupiah = (n) => n.toLocaleString('id-ID');
  const baris = list.slice(0, 25).map((r) => `◉ \`${r.id}\` ${r.pelanggan} — Rp ${rupiah(r.jumlah)} — tempo ${r.jatuhTempo}${r.statusTempo ? ` [${r.statusTempo}]` : ' [lunas]'}`).join('\n');
  const sisa = list.length > 25 ? `\n… +${list.length - 25} invoice lain` : '';
  return `🧾 *Invoice*\n${baris}${sisa}`;
}

// ── 9. Memo internal ───────────────────────────────────────────────────────

/**
 * Memo internal rapi: kepala MEMO, Dari/Kepada/Perihal, isi bernomor, ttd.
 * @param {{ dari?: unknown, kepada?: unknown, perihal?: unknown, isi?: unknown[], tanggal?: unknown }} data
 * @returns {string}
 */
export function memoInternal(data) {
  const d = data ?? {};
  const dari = wajib(d.dari, 'Dari (pengirim)', 60), kepada = wajib(d.kepada, 'Kepada (penerima)', 120);
  const perihal = wajib(d.perihal, 'Perihal', 100);
  const isi = (Array.isArray(d.isi) ? d.isi : []).map((p) => bersih(p));
  if (!isi.length || isi.some((p) => !p)) throw new Error('Isi memo wajib berupa 1-8 poin tak kosong.');
  if (isi.length > MEMO_ISI_MAX) throw new Error(`Isi memo maksimal ${MEMO_ISI_MAX} poin.`);
  const tanggal = tanggalCantik(bersih(d.tanggal) || wibToday());
  return gabung([
    `*MEMO INTERNAL*`, ``,
    `Dari    : ${dari}`,
    `Kepada  : ${kepada}`,
    `Perihal : ${perihal}`,
    `Tanggal : ${tanggal}`, ``,
    `--------------------------------------------------`, ``,
    ...daftarNomor(isi), ``,
    `--------------------------------------------------`, ``,
    `Hormat saya,`, ``,
    `*${dari}*`,
  ]);
}

// ── 10. Perjalanan dinas ───────────────────────────────────────────────────

/**
 * Checklist perjalanan dinas tiga fase: sebelum, selama, sesudah.
 * @param {{ tujuan?: unknown, hari?: number|string, transport?: unknown }} data
 * @returns {string}
 */
export function dinasChecklist(data) {
  const d = data ?? {};
  const tujuan = wajib(d.tujuan, 'Tujuan dinas', 80), transport = bersih(d.transport);
  const hari = angkaInt(d.hari, 'Lama dinas harus angka 1-30 hari.', 1, DINAS_HARI_MAX);
  return gabung([
    `*CHECKLIST PERJALANAN DINAS*`, ``,
    `◉ Tujuan    : ${tujuan}`,
    `◉ Durasi    : ${hari} hari`,
    `◉ Transport : ${transport || '—'}`, ``,
    `*Sebelum Berangkat*`,
    `◉ [ ] SPPD/surat tugas sudah ditandatangani`, `◉ [ ] Tiket pergi-pulang dipesan`,
    `◉ [ ] Tempat menginap dikonfirmasi`, `◉ [ ] Uang muka cair`, ``,
    `*Selama Dinas*`,
    `◉ [ ] Nota semua pengeluaran disimpan — wajib untuk reimburse`,
    `◉ [ ] Dokumentasi kegiatan`, `◉ [ ] Laporan singkat tiap hari`, ``,
    `*Sesudah Dinas*`,
    `◉ [ ] Ajukan reimburse (nota + formulir)`, `◉ [ ] Susun LPJ ringkas`, ``,
    `Estimasi biaya: .dinas biaya ${hari} <hotel/malam> [uang harian] [transport]`,
  ]);
}

/**
 * Estimasi biaya perjalanan dinas: hotel + uang harian per hari + transport.
 * @param {{ hari?: number|string, hotelPerMalam?: number|string, uangHarian?: number|string, transport?: number|string }} data
 * @returns {{ hari: number, biayaHotel: number, biayaHarian: number, biayaTransport: number, total: number }}
 */
export function dinasBiaya(data) {
  const d = data ?? {};
  const hari = angkaInt(d.hari, 'Lama dinas harus angka 1-30 hari.', 1, DINAS_HARI_MAX);
  const hotel = angkaInt(d.hotelPerMalam, 'Harga hotel/malam harus angka 0-100000000.', 0, 100_000_000);
  const harian = d.uangHarian == null ? 0 : angkaInt(d.uangHarian, 'Uang harian harus angka 0-100000000.', 0, 100_000_000);
  const transport = d.transport == null ? 0 : angkaInt(d.transport, 'Biaya transport harus angka 0-100000000.', 0, 100_000_000);
  return {
    hari, biayaHotel: hari * hotel, biayaHarian: hari * harian,
    biayaTransport: transport, total: hari * (hotel + harian) + transport,
  };
}
