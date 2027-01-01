// Fitur sekolah & kampus (15 fitur, tanpa jaringan): pencatat presensi siswa
// per kelas (#531), rekap nilai & ranking kelas (#532), pembuat kartu ujian
// PDF (#533), template undangan orang tua/wali (#534), jadwal pelajaran guru
// + deteksi bentrok (#535), pencatat poin pelanggaran BK (#536), rapor
// ringkas (#537), pencatat proker OSIS (#538), inventaris perpustakaan
// (#539), peminjaman buku (#540), template proposal kegiatan (#541),
// kalkulator IPK & target studi (#542), pencatat jadwal kuliah & UTS/UAS
// (#543), template surat keterangan aktif (#544), dan kuis sastra Indonesia
// (#545). Fitur #531-532, #535-536, #538-540, #543 persisten JSON; #533
// menghasilkan PDF di-memory dengan pdf-lib; sisanya murni teks.
// Dipakai command .presensi .nilai .kartuujian .undanganwali .jadwalguru
// .pelanggaran .rapor .proker .perpus .pinjambuku .proposal .ipk .kuliah
// .surataktif .sastra.

import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import { DATA_DIR } from '../paths.js';
import { JsonStore } from '../infrastructure/storage/json-store.js';

const WIB_MS = 7 * 3_600_000;
const DAY_MS = 86_400_000;

/** File data presensi siswa (#531). */
export const PRESENSI_DB = path.join(DATA_DIR, 'presensi.json');
/** File data nilai & ranking (#532). */
export const NILAI_DB = path.join(DATA_DIR, 'nilai.json');
/** File data jadwal guru (#535). */
export const JADWAL_GURU_DB = path.join(DATA_DIR, 'jadwalguru.json');
/** File data poin pelanggaran (#536). */
export const PELANGGARAN_DB = path.join(DATA_DIR, 'pelanggaran.json');
/** File data proker OSIS (#538). */
export const PROKER_DB = path.join(DATA_DIR, 'proker.json');
/** File data perpustakaan & peminjaman buku (#539-540). */
export const PERPUS_DB = path.join(DATA_DIR, 'perpus.json');
/** File data jadwal kuliah & ujian (#543). */
export const KULIAH_DB = path.join(DATA_DIR, 'kuliah.json');

export const PRESENSI_STATUS = ['hadir', 'sakit', 'izin', 'alfa'];
export const PRESENSI_MAKS_SISWA = 100;
export const NILAI_MAKS_SISWA = 200;
export const RAPOR_BATAS = { A: 85, B: 75, C: 60, D: 0 };
export const RAPOR_MAKS_MAPEL = 30;
export const KARTU_UJIAN_MAKS_JADWAL = 16;
export const JADWAL_GURU_MAKS = 200;
export const PELANGGARAN_MAKS = 500;
export const PROKER_STATUS = ['rencana', 'jalan', 'selesai'];
export const PROKER_MAKS = 200;
export const PERPUS_MAKS_JUDUL = 100;
export const PERPUS_MAKS_STOK = 10_000;
export const BUKU_PINJAM_HARI_DEFAULT = 7;
export const BUKU_PINJAM_HARI_MAKS = 90;
export const BUKU_MAKS_PINJAM = 300;
export const IPK_MAKS_MK = 100;
export const KULIAH_MAKS = 100;
export const UJIAN_MAKS = 60;
export const SASTRA_TTL = 10 * 60_000;

/** Nama hari yang sah untuk jadwal. */
export const HARI = ['senin', 'selasa', 'rabu', 'kamis', 'jumat', 'sabtu', 'minggu'];

/** Urutan hari untuk sortir daftar jadwal. */
const HARI_URUT = { senin: 0, selasa: 1, rabu: 2, kamis: 3, jumat: 4, sabtu: 5, minggu: 6 };

/** Bank jenis pelanggaran standar BK dengan poin default. */
export const PELANGGARAN_BANK = {
  'terlambat masuk sekolah': 10,
  'tidak memakai atribut lengkap': 10,
  'rambut/atribut tidak sesuai aturan': 5,
  'tidak mengikuti upacara': 10,
  'tidak mengerjakan tugas': 10,
  'membuang sampah tidak pada tempatnya': 5,
  'mencontek saat ulangan': 30,
  'bolos / tidak masuk tanpa keterangan': 25,
  'merokok di lingkungan sekolah': 50,
  'membawa rokok atau minuman keras': 75,
  'berkelahi dengan siswa lain': 75,
  'membawa barang terlarang': 75,
  'perundungan (bullying)': 100,
  'melawan guru atau staf sekolah': 100,
};

/** Kategori status pelanggaran berdasar total poin. */
export const PELANGGARAN_KATEGORI = [
  { nama: 'Aman', min: 0 },
  { nama: 'Peringatan', min: 15 },
  { nama: 'Skorsing', min: 50 },
  { nama: 'Usultan', min: 100 },
];

/** Bobot huruf predikat kuliah yang diterima kalkulator IPK. */
export const IPK_HURUF = { A: 4, AB: 3.5, B: 3, BC: 2.5, C: 2, D: 1, E: 0 };

// ── Util bersama ─────────────────────────────────────────────────────

const presensiStore = new JsonStore({ file: PRESENSI_DB });
const presensiDb = /** @type {Record<string, any>} */ (presensiStore.load());
const simpanPresensi = () => presensiStore.write(presensiDb);

const nilaiStore = new JsonStore({ file: NILAI_DB });
const nilaiDb = /** @type {Record<string, any>} */ (nilaiStore.load());
const simpanNilai = () => nilaiStore.write(nilaiDb);

const jadwalStore = new JsonStore({ file: JADWAL_GURU_DB });
const jadwalDb = /** @type {Record<string, any>} */ (jadwalStore.load());
const simpanJadwal = () => jadwalStore.write(jadwalDb);

const pelanggaranStore = new JsonStore({ file: PELANGGARAN_DB });
const pelanggaranDb = /** @type {Record<string, any>} */ (pelanggaranStore.load());
const simpanPelanggaran = () => pelanggaranStore.write(pelanggaranDb);

const prokerStore = new JsonStore({ file: PROKER_DB });
const prokerDb = /** @type {Record<string, any>} */ (prokerStore.load());
const simpanProker = () => prokerStore.write(prokerDb);

const perpusStore = new JsonStore({ file: PERPUS_DB });
const perpusDb = /** @type {Record<string, any>} */ (perpusStore.load());
const simpanPerpus = () => perpusStore.write(perpusDb);

const kuliahStore = new JsonStore({ file: KULIAH_DB });
const kuliahDb = /** @type {Record<string, any>} */ (kuliahStore.load());
const simpanKuliah = () => kuliahStore.write(kuliahDb);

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
/** Kunci objek standar: teks kecil tanpa spasi pinggir. */
function kunciTeks(x) {
  return String(x ?? '').trim().toLowerCase();
}
/** Normalisasi untuk pencarian: buang tanda baca, sisa kata-kata kecil. */
function norm(x) {
  return String(x ?? '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}
/** Salin dalam (JSON) supaya pemanggil tidak memegang referensi db. */
function salin(x) { return JSON.parse(JSON.stringify(x)); }
function wibTanggal(now = Date.now()) {
  return new Date(Number(now) + WIB_MS).toISOString().slice(0, 10);
}
/** Validasi tanggal 'YYYY-MM-DD' — harus tanggal kalender sungguhan. */
function tanggalValid(iso, pesan) {
  const s = String(iso ?? '').trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) throw new Error(pesan);
  const t = Date.parse(`${s}T00:00:00Z`);
  if (!Number.isFinite(t) || new Date(t).toISOString().slice(0, 10) !== s) throw new Error(pesan);
  return s;
}
/** Validasi jam 'HH:mm' 00:00-23:59. */
function jamValid(v, nama) {
  const s = String(v ?? '').trim();
  if (!/^([01]?\d|2[0-3]):[0-5]\d$/.test(s)) throw new Error(`${nama} harus format HH:mm, contoh 07:00.`);
  const [j, m] = s.split(':');
  return `${j.padStart(2, '0')}:${m}`;
}
function jamKeMenit(hhmm) {
  const [j, m] = String(hhmm).split(':').map(Number);
  return j * 60 + m;
}
/** Dua rentang jam [mulai, selesai) saling menembus. */
function tabrakanJam(a, b) {
  return jamKeMenit(a.jamMulai) < jamKeMenit(b.jamSelesai) && jamKeMenit(b.jamMulai) < jamKeMenit(a.jamSelesai);
}
function unikId(items, prefix, len) {
  const ada = new Set(items.map((r) => r.id));
  let id = `${prefix}-${randomUUID().slice(0, len)}`;
  while (ada.has(id)) id = `${prefix}-${randomUUID().slice(0, len)}`;
  return id;
}
/** @param {unknown} userId @returns {string} */
function cekUserId(userId) {
  const id = String(userId ?? '').trim();
  if (!id) throw new Error('User ID wajib diisi.');
  return id;
}
function hariValid(v) {
  const h = String(v ?? '').trim().toLowerCase();
  if (!HARI.includes(h)) throw new Error(`Hari "${String(v ?? '').trim()}" tidak dikenal. Pilihan: ${HARI.join(', ')}.`);
  return h;
}
function hariUrut(h) {
  return HARI_URUT[h] ?? 99;
}
/** Nilai ujian 0-100, dibulatkan maks 2 desimal. */
function cekNilai100(nilai, pesan = 'Nilai harus angka 0-100.') {
  let n = Number(nilai);
  if (!Number.isFinite(n) || n < 0 || n > 100) throw new Error(pesan);
  n = Math.round(n * 100) / 100;
  return n;
}
const satu = (n) => Number(n).toLocaleString('id-ID', { maximumFractionDigits: 1 });
const dua = (n) => Number(n).toLocaleString('id-ID', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
/** Acak urutan salinan array (Fisher-Yates); array asli tidak disentuh. */
function acakUrutan(items, rand) {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.min(i, Math.floor(rand() * (i + 1)));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}
/** @template T @param {T[]} items @param {(item: T) => string} ambil @returns {Map<string, T[]>} */
function kelompokkan(items, ambil) {
  /** @type {Map<string, T[]>} */
  const map = new Map();
  for (const it of items) {
    const k = ambil(it);
    const arr = map.get(k);
    if (arr) arr.push(it);
    else map.set(k, [it]);
  }
  return map;
}

// ── #531 Presensi siswa per kelas (presensi.json) ────────────────────

/** @typedef {'hadir'|'sakit'|'izin'|'alfa'} PresensiStatus */

function statusPresensi(v) {
  const k = String(v ?? '').trim().toLowerCase();
  if (!PRESENSI_STATUS.includes(k)) {
    throw new Error(`Status kehadiran "${String(v ?? '').trim()}" tidak dikenal. Pilihan: ${PRESENSI_STATUS.join(', ')}.`);
  }
  return /** @type {PresensiStatus} */ (k);
}

function rekapHarian(rec, tg) {
  const entri = Object.values(rec.entri).map((e) => ({ nama: e.nama, status: e.status }));
  const hitung = { hadir: 0, sakit: 0, izin: 0, alfa: 0 };
  for (const e of entri) hitung[e.status] += 1;
  return { tanggal: tg, jumlahSiswa: entri.length, ...hitung, entri };
}

/**
 * Catat presensi satu tanggal; entri siswa yang disebut ulang statusnya
 * diganti, siswa lain di tanggal sama tetap tersimpan. Format item daftar:
 * "nama" (dianggap hadir) atau "nama=hadir/sakit/izin/alfa".
 * @param {string} chatId
 * @param {string} tanggal YYYY-MM-DD.
 * @param {string[]} daftarHadir Daftar "nama" atau "nama=status".
 * @returns {{ tanggal: string, jumlahSiswa: number, hadir: number, sakit: number, izin: number, alfa: number, entri: Array<{ nama: string, status: PresensiStatus }> }}
 */
export function presensiCatat(chatId, tanggal, daftarHadir) {
  const tg = tanggalValid(tanggal, 'Tanggal presensi wajib format YYYY-MM-DD.');
  if (!Array.isArray(daftarHadir) || !daftarHadir.length) {
    throw new Error('Daftar hadir wajib array nama, contoh: ["Budi", "Ani=sakit"].');
  }
  if (!presensiDb[chatId] || typeof presensiDb[chatId] !== 'object') presensiDb[chatId] = {};
  const slot = presensiDb[chatId];
  const rec = slot[tg] || (slot[tg] = { entri: {}, dicatat: Date.now() });
  let masuk = 0;
  for (const baris of daftarHadir) {
    const raw = String(baris ?? '').trim();
    if (!raw) continue;
    const eq = raw.indexOf('=');
    const nama = eq >= 0 ? raw.slice(0, eq) : raw;
    const status = eq >= 0 ? raw.slice(eq + 1) : 'hadir';
    const nm = teks(nama, 'Nama siswa wajib diisi (maks 40 karakter).', 1, 40);
    const st = statusPresensi(status);
    const key = kunciTeks(nm);
    if (!rec.entri[key] && Object.keys(rec.entri).length >= PRESENSI_MAKS_SISWA) {
      throw new Error(`Maksimal ${PRESENSI_MAKS_SISWA} siswa per tanggal.`);
    }
    rec.entri[key] = { nama: nm, status: st };
    masuk += 1;
  }
  if (!masuk) throw new Error('Daftar hadir wajib diisi minimal satu siswa.');
  rec.dicatat = Date.now();
  simpanPresensi();
  return salin(rekapHarian(rec, tg));
}

/**
 * Rekap presensi: satu tanggal (detail harian + persen hadir) atau gabungan
 * seluruh tanggal (persentase hadir per siswa, urut tertinggi).
 * @param {string} chatId
 * @param {string} [tanggal] Opsional; bila diisi rekap harian tanggal itu.
 * @returns {{ mode: 'harian', tanggal: string, jumlahSiswa: number, hadir: number, sakit: number, izin: number, alfa: number, persenHadir: number, detail: Array<{ nama: string, status: PresensiStatus }>, teks: string } | { mode: 'gabungan', totalHari: number, tanggal: string[], jumlahSiswa: number, siswa: Array<{ nama: string, hadir: number, sakit: number, izin: number, alfa: number, total: number, persenHadir: number }>, teks: string }}
 */
export function presensiRekap(chatId, tanggal) {
  const slot = presensiDb[chatId];
  if (!slot || !Object.keys(slot).length) {
    throw new Error('Belum ada data presensi di grup ini. Catat dulu lewat .presensi <tanggal>.');
  }
  const tgl = tanggal == null || String(tanggal).trim() === '' ? null : tanggalValid(tanggal, 'Tanggal presensi wajib format YYYY-MM-DD.');
  if (tgl) {
    const rec = slot[tgl];
    if (!rec) throw new Error(`Tidak ada presensi tanggal ${tgl}.`);
    const hari = rekapHarian(rec, tgl);
    const persenHadir = hari.jumlahSiswa ? Math.round((hari.hadir / hari.jumlahSiswa) * 1000) / 10 : 0;
    return {
      mode: 'harian', ...hari, persenHadir, detail: hari.entri,
      teks: [
        `📅 *Presensi ${tgl}*`,
        `◉ Hadir : ${hari.hadir} | Sakit : ${hari.sakit} | Izin : ${hari.izin} | Alfa : ${hari.alfa}`,
        `◉ Kehadiran : ${satu(persenHadir)}% (${hari.hadir}/${hari.jumlahSiswa} siswa)`,
        ...hari.entri.map((e) => `◉ ${e.nama} — ${e.status}`),
      ].join('\n'),
    };
  }
  const tglList = Object.keys(slot).sort();
  /** @type {Map<string, { nama: string, hadir: number, sakit: number, izin: number, alfa: number }>} */
  const perNama = new Map();
  for (const tg of tglList) {
    for (const e of Object.values(slot[tg].entri)) {
      const key = kunciTeks(e.nama);
      const agg = perNama.get(key) || { nama: e.nama, hadir: 0, sakit: 0, izin: 0, alfa: 0 };
      agg[e.status] += 1;
      perNama.set(key, agg);
    }
  }
  const siswa = [...perNama.values()]
    .map((s) => {
      const total = s.hadir + s.sakit + s.izin + s.alfa;
      return { ...s, total, persenHadir: Math.round((s.hadir / tglList.length) * 1000) / 10 };
    })
    .sort((a, b) => b.persenHadir - a.persenHadir || a.nama.localeCompare(b.nama));
  return {
    mode: 'gabungan', totalHari: tglList.length, tanggal: tglList, jumlahSiswa: siswa.length, siswa,
    teks: [
      `📊 *Rekap Presensi (${tglList.length} hari)*`,
      ...siswa.map((s) => `◉ ${s.nama} : hadir ${satu(s.persenHadir)}% (${s.hadir}/${tglList.length}) — sakit ${s.sakit}, izin ${s.izin}, alfa ${s.alfa}`),
    ].join('\n'),
  };
}

/**
 * Hapus data presensi satu tanggal.
 * @param {string} chatId
 * @param {string} tanggal YYYY-MM-DD.
 * @returns {{ tanggal: string, dihapus: number }}
 */
export function presensiHapus(chatId, tanggal) {
  const tg = tanggalValid(tanggal, 'Tanggal presensi wajib format YYYY-MM-DD.');
  const slot = presensiDb[chatId];
  const rec = slot?.[tg];
  if (!rec) throw new Error(`Tidak ada presensi tanggal ${tg} untuk dihapus.`);
  const dihapus = Object.keys(rec.entri).length;
  delete slot[tg];
  if (!Object.keys(slot).length) delete presensiDb[chatId];
  simpanPresensi();
  return { tanggal: tg, dihapus };
}

// ── #532 Rekap nilai & ranking kelas (nilai.json) ────────────────────

/**
 * Catat nilai satu siswa untuk satu mapel (0-100); nama + mapel yang sama
 * memperbarui nilai sebelumnya, bukan menambah baris baru.
 * @param {string} chatId
 * @param {{ nama?: string, mapel?: string, nilai?: number|string }} data
 * @returns {{ nama: string, mapel: string, nilai: number, diperbarui: boolean }}
 */
export function nilaiCatat(chatId, { nama, mapel, nilai } = {}) {
  const nm = teks(nama, 'Nama siswa wajib 1-40 karakter.', 1, 40);
  const mp = teks(mapel, 'Nama mapel wajib 1-40 karakter.', 1, 40);
  const n = cekNilai100(nilai);
  if (!nilaiDb[chatId] || typeof nilaiDb[chatId] !== 'object') nilaiDb[chatId] = {};
  const slot = nilaiDb[chatId];
  const key = kunciTeks(mp);
  const mk = slot[key] || (slot[key] = { mapel: mp, siswa: {} });
  const ada = Boolean(mk.siswa[kunciTeks(nm)]);
  mk.siswa[kunciTeks(nm)] = { nama: nm, nilai: n };
  simpanNilai();
  return { nama: nm, mapel: mk.mapel, nilai: n, diperbarui: ada };
}

/**
 * Ranking kelas: rata-rata per siswa untuk satu mapel (atau gabungan semua
 * mapel), urut tertinggi; nilai rata-rata sama berbagi peringkat.
 * @param {string} chatId
 * @param {string} [mapel] Opsional; bila kosong gabungkan semua mapel.
 * @returns {{ mapel: string|null, jumlahSiswa: number, ranking: Array<{ peringkat: number, nama: string, rataRata: number, jumlahNilai: number, mapel: string[] }>, teks: string }}
 */
export function nilaiRanking(chatId, mapel) {
  const slot = nilaiDb[chatId];
  if (!slot || !Object.keys(slot).length) {
    throw new Error('Belum ada data nilai di grup ini. Catat dulu lewat .nilai <nama> <mapel> <angka>.');
  }
  const key = mapel == null || String(mapel).trim() === '' ? null : kunciTeks(mapel);
  const sumber = key
    ? (slot[key] ? [slot[key]] : [])
    : Object.values(slot);
  if (!sumber.length) throw new Error(`Belum ada nilai untuk mapel "${String(mapel).trim()}".`);
  /** @type {Map<string, { nama: string, total: number, jumlah: number, mapel: Set<string> }>} */
  const agg = new Map();
  for (const mk of sumber) {
    for (const s of Object.values(mk.siswa)) {
      const k = kunciTeks(s.nama);
      const a = agg.get(k) || { nama: s.nama, total: 0, jumlah: 0, mapel: new Set() };
      a.total += s.nilai;
      a.jumlah += 1;
      a.mapel.add(mk.mapel);
      agg.set(k, a);
    }
  }
  const daftar = [...agg.values()]
    .map((a) => ({ nama: a.nama, rataRata: Math.round((a.total / a.jumlah) * 100) / 100, jumlahNilai: a.jumlah, mapel: [...a.mapel].sort() }))
    .sort((a, b) => b.rataRata - a.rataRata || a.nama.localeCompare(b.nama));
  const ranking = daftar.map((d, i) => ({
    peringkat: i > 0 && d.rataRata === daftar[i - 1].rataRata ? ranking[i - 1].peringkat : i + 1,
    ...d,
  }));
  const label = key ? sumber[0].mapel : 'semua mapel';
  return {
    mapel: key ? sumber[0].mapel : null,
    jumlahSiswa: ranking.length,
    ranking,
    teks: [
      `🏆 *Peringkat Kelas* — ${label} (${ranking.length} siswa)`,
      ...ranking.map((r, i) => {
        const medali = ['🥇', '🥈', '🥉'][i] || '  ';
        return `◉ ${medali} ${r.peringkat}. ${r.nama} — ${satu(r.rataRata)} (${r.jumlahNilai} nilai)`;
      }),
    ].join('\n'),
  };
}

/**
 * Hapus nilai siswa: satu mapel (bila mapel diisi) atau seluruh mapelnya.
 * @param {string} chatId
 * @param {string} nama
 * @param {string} [mapel] Opsional; bila kosong hapus nilai siswa di semua mapel.
 * @returns {{ nama: string, mapel?: string, dihapus: number }}
 */
export function nilaiHapus(chatId, nama, mapel) {
  const nm = teks(nama, 'Nama siswa wajib diisi.', 1, 40);
  const slot = nilaiDb[chatId];
  if (!slot || !Object.keys(slot).length) throw new Error(`Belum ada nilai untuk siswa "${nm}".`);
  const key = kunciTeks(nm);
  if (mapel != null && String(mapel).trim() !== '') {
    const mk = slot[kunciTeks(mapel)];
    if (!mk || !mk.siswa[key]) throw new Error(`Tidak ada nilai mapel "${String(mapel).trim()}" untuk "${nm}".`);
    delete mk.siswa[key];
    if (!Object.keys(mk.siswa).length) delete slot[kunciTeks(mapel)];
    if (!Object.keys(slot).length) delete nilaiDb[chatId];
    simpanNilai();
    return { nama: nm, mapel: mk.mapel, dihapus: 1 };
  }
  let dihapus = 0;
  for (const [mkKey, mk] of Object.entries(slot)) {
    if (mk.siswa[key]) {
      delete mk.siswa[key];
      dihapus += 1;
      if (!Object.keys(mk.siswa).length) delete slot[mkKey];
    }
  }
  if (!dihapus) throw new Error(`Belum ada nilai untuk siswa "${nm}".`);
  if (!Object.keys(slot).length) delete nilaiDb[chatId];
  simpanNilai();
  return { nama: nm, dihapus };
}

// ── #533 Kartu ujian PDF (murni, di-memory) ──────────────────────────

const A4 = /** @type {[number, number]} */ ([595, 842]);
const MARGIN = 48;
const INK = rgb(0.06, 0.09, 0.16);
const ABU = rgb(0.35, 0.4, 0.5);
const GARIS = rgb(0.85, 0.87, 0.9);

function bersih(v) {
  return String(v ?? '').replace(/\s+/g, ' ').trim();
}
/** Font standar pdf-lib memakai WinAnsi — karakter di luar itu diganti aman. */
function teksPdfAman(s) {
  return String(s)
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/\u2013|\u2014/g, '-')
    .replace(/[^\x20-\x7E\u00A0-\u00FF\u2026]/g, '?');
}
function wrapLines(text, font, size, maxWidth) {
  const kata = String(text ?? '').split(/\s+/).filter(Boolean);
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
 * Buat kartu ujian siswa sebagai PDF A4 satu halaman (header sekolah,
 * identitas, tabel jadwal, tanda tangan panitia). PDF disusun di-memory.
 * @param {{ namaSekolah?: string, nama?: string, nomorPeserta?: string, kelas?: string, ruang?: string, jadwal?: Array<{ tanggal?: string, jam?: string, mapel?: string }> }} data
 * @returns {Promise<{ buffer: Uint8Array, nama: string }>}
 */
export async function kartuUjianPdf(data = {}) {
  const d = data ?? {};
  const sekolahNama = bersih(d.namaSekolah);
  if (!sekolahNama) throw new Error('Nama sekolah wajib diisi.');
  const nama = bersih(d.nama);
  if (!nama) throw new Error('Nama siswa wajib diisi.');
  const nomor = bersih(d.nomorPeserta);
  if (!nomor) throw new Error('Nomor peserta wajib diisi.');
  const kelas = bersih(d.kelas);
  if (!kelas) throw new Error('Kelas wajib diisi.');
  const ruang = bersih(d.ruang);
  const jadwal = (Array.isArray(d.jadwal) ? d.jadwal : []).map((j, i) => {
    const tg = bersih(j?.tanggal);
    if (!tg) throw new Error(`Tanggal jadwal ke-${i + 1} wajib diisi.`);
    const jam = bersih(j?.jam);
    if (!jam) throw new Error(`Jam jadwal ke-${i + 1} wajib diisi.`);
    const mp = bersih(j?.mapel);
    if (!mp) throw new Error(`Mata pelajaran jadwal ke-${i + 1} wajib diisi.`);
    return { tanggal: tg.slice(0, 30), jam: jam.slice(0, 15), mapel: mp.slice(0, 40) };
  });
  if (jadwal.length > KARTU_UJIAN_MAKS_JADWAL) {
    throw new Error(`Maksimal ${KARTU_UJIAN_MAKS_JADWAL} baris jadwal per kartu.`);
  }

  const doc = await PDFDocument.create();
  doc.setTitle(`Kartu Ujian ${teksPdfAman(nama)}`);
  doc.setAuthor(teksPdfAman(sekolahNama));
  const page = doc.addPage(A4);
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const width = page.getWidth() - MARGIN * 2;
  let y = page.getHeight() - MARGIN;

  const header = teksPdfAman(sekolahNama).toUpperCase();
  page.drawText(header, { x: MARGIN + (width - bold.widthOfTextAtSize(header, 15)) / 2, y: y - 15, size: 15, font: bold, color: INK });
  y -= 27;
  page.drawText('KARTU UJIAN', { x: MARGIN + (width - bold.widthOfTextAtSize('KARTU UJIAN', 20)) / 2, y: y - 20, size: 20, font: bold, color: INK });
  y -= 30;
  page.drawLine({ start: { x: MARGIN, y }, end: { x: MARGIN + width, y }, thickness: 1.5, color: INK });
  y -= 22;

  const ident = /** @type {Array<[string, string]>} */ ([
    ['Nama', teksPdfAman(nama)],
    ['Nomor Peserta', teksPdfAman(nomor)],
    ['Kelas', teksPdfAman(kelas)],
    ...(ruang ? [['Ruang', teksPdfAman(ruang)]] : []),
  ]);
  for (const [label, val] of ident) {
    page.drawText(label, { x: MARGIN, y: y - 11, size: 10, font, color: ABU });
    page.drawText(`: ${val}`, { x: MARGIN + 110, y: y - 11, size: 11, font: bold, color: INK });
    y -= 19;
  }
  y -= 6;

  if (jadwal.length) {
    page.drawText('JADWAL UJIAN', { x: MARGIN, y: y - 10, size: 9, font: bold, color: ABU });
    y -= 16;
    const kolom = { no: MARGIN, tanggal: MARGIN + width * 0.09, jam: MARGIN + width * 0.34, mapel: MARGIN + width * 0.54 };
    page.drawText('NO', { x: kolom.no, y: y - 10, size: 9, font: bold, color: ABU });
    page.drawText('TANGGAL', { x: kolom.tanggal, y: y - 10, size: 9, font: bold, color: ABU });
    page.drawText('JAM', { x: kolom.jam, y: y - 10, size: 9, font: bold, color: ABU });
    page.drawText('MATA PELAJARAN', { x: kolom.mapel, y: y - 10, size: 9, font: bold, color: ABU });
    y -= 15;
    page.drawLine({ start: { x: MARGIN, y }, end: { x: MARGIN + width, y }, thickness: 0.75, color: GARIS });
    y -= 6;
    let no = 0;
    for (const j of jadwal) {
      no += 1;
      const lebarMapel = MARGIN + width - kolom.mapel - 12;
      const baris = wrapLines(teksPdfAman(j.mapel), font, 10, lebarMapel);
      for (let li = 0; li < baris.length; li++) {
        if (y < MARGIN + 130) throw new Error('Jadwal terlalu panjang untuk satu halaman kartu ujian.');
        if (li === 0) {
          page.drawText(String(no), { x: kolom.no, y: y - 10, size: 10, font, color: INK });
          page.drawText(teksPdfAman(j.tanggal), { x: kolom.tanggal, y: y - 10, size: 10, font, color: INK });
          page.drawText(teksPdfAman(j.jam), { x: kolom.jam, y: y - 10, size: 10, font, color: INK });
        }
        page.drawText(baris[li], { x: kolom.mapel, y: y - 10, size: 10, font, color: INK });
        y -= 15;
      }
      page.drawLine({ start: { x: MARGIN, y }, end: { x: MARGIN + width, y }, thickness: 0.4, color: GARIS });
      y -= 3;
    }
  } else {
    page.drawText('(Jadwal ujian mengikuti pengumuman panitia.)', { x: MARGIN, y: y - 10, size: 9, font, color: ABU });
    y -= 20;
  }

  const yTtd = Math.max(y - 16, MARGIN + 90);
  page.drawText('Kartu ini wajib dibawa saat ujian dan ditunjukkan kepada pengawas.', { x: MARGIN, y: yTtd - 10, size: 9, font, color: ABU });
  const xTtd = MARGIN + width - 175;
  page.drawText('…………, …… ………… 20……', { x: xTtd, y: yTtd - 12, size: 10, font, color: INK });
  page.drawText('Ketua Panitia Ujian,', { x: xTtd, y: yTtd - 28, size: 10, font, color: INK });
  page.drawLine({ start: { x: xTtd, y: yTtd - 68 }, end: { x: xTtd + 175, y: yTtd - 68 }, thickness: 0.75, color: INK });
  page.drawText('( ………………………………… )', { x: xTtd, y: yTtd - 82, size: 10, font, color: INK });

  return { buffer: await doc.save(), nama };
}

// ── #534 Template undangan orang tua/wali (murni) ────────────────────

/**
 * Susun teks surat undangan formal untuk orang tua/wali siswa, siap kirim.
 * @param {{ namaSekolah?: string, acara?: string, tanggal?: string, tempat?: string, namaSiswa?: string }} data
 * @returns {{ teks: string, namaSekolah: string, acara: string, tanggal: string, tempat: string, namaSiswa: string }}
 */
export function undanganWaliBuat({ namaSekolah, acara, tanggal, tempat, namaSiswa } = {}) {
  const ns = teks(namaSekolah, 'Nama sekolah wajib diisi (maks 80 karakter).', 1, 80);
  const ac = teks(acara, 'Nama acara wajib diisi (maks 80 karakter).', 1, 80);
  const tg = teks(tanggal, 'Tanggal acara wajib diisi (maks 60 karakter).', 1, 60);
  const tp = teks(tempat, 'Tempat acara wajib diisi (maks 80 karakter).', 1, 80);
  const siswa = namaSiswa == null ? '' : String(namaSiswa).trim().slice(0, 60);
  const tujuan = siswa
    ? ['Kepada Yth.', 'Bapak/Ibu Orang Tua/Wali dari', siswa, 'di Tempat']
    : ['Kepada Yth.', 'Bapak/Ibu Orang Tua/Wali Siswa', 'di Tempat'];
  const teksSurat = [
    ns.toUpperCase(),
    'SURAT UNDANGAN ORANG TUA/WALI SISWA',
    '',
    'Nomor  : ……/……/20……',
    `Perihal: Undangan ${ac}`,
    '',
    ...tujuan,
    '',
    'Dengan hormat,',
    `Sehubungan dengan akan dilaksanakannya ${ac}, pihak ${ns} mengundang`,
    'Bapak/Ibu Orang Tua/Wali siswa untuk hadir pada:',
    '',
    `◉ Hari/Tanggal : ${tg}`,
    `◉ Acara        : ${ac}`,
    `◉ Tempat       : ${tp}`,
    '',
    'Merupakan suatu kehormatan bagi kami apabila Bapak/Ibu berkenan hadir',
    'tepat waktu. Kehadiran Bapak/Ibu sangat berarti bagi kemajuan belajar',
    'putra/putri Bapak/Ibu.',
    '',
    'Demikian surat undangan ini kami sampaikan. Atas perhatian dan',
    'kehadiran Bapak/Ibu, kami ucapkan terima kasih.',
    '',
    'Hormat kami,',
    'Kepala Sekolah,',
    '',
    '',
    '( …………………………………… )',
  ].join('\n');
  return { teks: teksSurat, namaSekolah: ns, acara: ac, tanggal: tg, tempat: tp, namaSiswa: siswa };
}

// ── #535 Jadwal pelajaran guru + deteksi bentrok (jadwalguru.json) ───

/** @typedef {{ id: string, guru: string, hari: string, jamMulai: string, jamSelesai: string, kelas: string, ts: number }} JadwalGuruRec */

/**
 * Tambah slot mengajar guru (bentrok dicek lewat jadwalBentrok, bukan
 * ditolak di sini, agar jadwal lama tetap bisa masuk dulu lalu dirapikan).
 * @param {string} chatId
 * @param {{ guru?: string, hari?: string, jamMulai?: string, jamSelesai?: string, kelas?: string }} data
 * @returns {JadwalGuruRec}
 */
export function jadwalGuru(chatId, { guru, hari, jamMulai, jamSelesai, kelas } = {}) {
  const g = teks(guru, 'Nama guru wajib 1-40 karakter.', 1, 40);
  const h = hariValid(hari);
  const mulai = jamValid(jamMulai, 'Jam mulai');
  const selesai = jamValid(jamSelesai, 'Jam selesai');
  if (jamKeMenit(mulai) >= jamKeMenit(selesai)) throw new Error('Jam mulai harus lebih awal dari jam selesai.');
  const kl = teks(kelas, 'Kelas wajib 1-20 karakter.', 1, 20);
  const list = Array.isArray(jadwalDb[chatId]) ? jadwalDb[chatId] : (jadwalDb[chatId] = []);
  if (list.length >= JADWAL_GURU_MAKS) throw new Error(`Maksimal ${JADWAL_GURU_MAKS} slot jadwal per grup.`);
  /** @type {JadwalGuruRec} */
  const rec = { id: unikId(list, 'jg', 4), guru: g, hari: h, jamMulai: mulai, jamSelesai: selesai, kelas: kl, ts: Date.now() };
  list.push(rec);
  simpanJadwal();
  return salin(rec);
}

/**
 * Deteksi semua bentrok: guru yang sama jam mengajarnya menumpuk di hari
 * yang sama, dan kelas yang sama diisi dua guru sekaligus.
 * @param {string} chatId
 * @returns {{ jumlah: number, bentrok: Array<{ jenis: 'guru'|'kelas', hari: string, guru: string, kelasA: string, kelasB: string, jamA: string, jamB: string, idA: string, idB: string }>, teks: string }}
 */
export function jadwalBentrok(chatId) {
  const list = jadwalDb[chatId] || [];
  if (!list.length) throw new Error('Belum ada jadwal guru di grup ini. Tambah dulu lewat .jadwalguru <guru> <hari> <jamMulai> <jamSelesai> <kelas>.');
  /** @type {Array<{ jenis: 'guru'|'kelas', hari: string, guru: string, kelasA: string, kelasB: string, jamA: string, jamB: string, idA: string, idB: string }>} */
  const bentrok = [];
  const periksa = (jenis, slots) => {
    for (let i = 0; i < slots.length; i++) {
      for (let j = i + 1; j < slots.length; j++) {
        const a = slots[i];
        const b = slots[j];
        if (tabrakanJam(a, b)) {
          bentrok.push({
            jenis, hari: a.hari, guru: a.guru,
            kelasA: a.kelas, kelasB: b.kelas,
            jamA: `${a.jamMulai}-${a.jamSelesai}`, jamB: `${b.jamMulai}-${b.jamSelesai}`,
            idA: a.id, idB: b.id,
          });
        }
      }
    }
  };
  for (const [, slots] of kelompokkan(list, (s) => `${kunciTeks(s.guru)}|${s.hari}`)) periksa('guru', slots);
  for (const [, slots] of kelompokkan(list, (s) => `${kunciTeks(s.kelas)}|${s.hari}`)) periksa('kelas', slots);
  bentrok.sort((a, b) => hariUrut(a.hari) - hariUrut(b.hari) || a.jamA.localeCompare(b.jamA));
  const teksList = bentrok.map((b) => b.jenis === 'guru'
    ? `◉ [guru] ${b.guru} bentrok ${b.hari} ${b.jamA} vs ${b.jamB} (${b.kelasA} / ${b.kelasB}) \`${b.idA}\` & \`${b.idB}\``
    : `◉ [kelas] ${b.kelasA} bentrok ${b.hari} ${b.jamA} vs ${b.jamB} (${b.guru} / guru lain) \`${b.idA}\` & \`${b.idB}\``);
  return {
    jumlah: bentrok.length,
    bentrok,
    teks: bentrok.length
      ? [`⚠️ *Jadwal Bentrok (${bentrok.length})*`, ...teksList].join('\n')
      : '✅ Tidak ada bentrok jadwal.',
  };
}

/**
 * Hapus satu slot jadwal guru berdasar id.
 * @param {string} chatId
 * @param {string} id
 * @returns {JadwalGuruRec}
 */
export function jadwalGuruHapus(chatId, id) {
  const list = jadwalDb[chatId] || [];
  const idx = list.findIndex((s) => s.id === String(id ?? '').trim());
  if (idx < 0) throw new Error(`Slot jadwal \`${String(id ?? '').trim()}\` tidak ditemukan. Cek lewat .jadwalguru list.`);
  const [rec] = list.splice(idx, 1);
  if (!list.length) delete jadwalDb[chatId];
  simpanJadwal();
  return salin(rec);
}

/**
 * Daftar jadwal guru (urut hari, lalu jam mulai); bisa difilter per guru.
 * @param {string} chatId
 * @param {string} [guru]
 * @returns {{ total: number, items: JadwalGuruRec[], teks: string }}
 */
export function jadwalGuruList(chatId, guru) {
  let list = jadwalDb[chatId] || [];
  if (guru != null && String(guru).trim() !== '') {
    const k = kunciTeks(guru);
    list = list.filter((s) => kunciTeks(s.guru) === k);
  }
  const items = list.map(salin).sort((a, b) => hariUrut(a.hari) - hariUrut(b.hari) || a.jamMulai.localeCompare(b.jamMulai));
  return {
    total: items.length,
    items,
    teks: items.length
      ? [`🗓️ *Jadwal Guru* (${items.length} slot)`, ...items.map((s) => `◉ ${s.hari} ${s.jamMulai}-${s.jamSelesai} — ${s.guru} (${s.kelas}) \`${s.id}\``)].join('\n')
      : 'Belum ada slot jadwal. Tambah dengan .jadwalguru <guru> <hari> <jamMulai> <jamSelesai> <kelas>.',
  };
}

// ── #536 Poin pelanggaran siswa (pelanggaran.json) ───────────────────

/** @typedef {{ id: string, nama: string, jenis: string, poin: number, tanggal: string, ts: number }} PelanggaranRec */

const BANK_NORM = /** @type {Record<string, number>} */ ({});
for (const [jenis, poin] of Object.entries(PELANGGARAN_BANK)) BANK_NORM[norm(jenis)] = poin;

/** Kategori status berdasar total poin (Aman <15, Peringatan 15-49, Skorsing 50-99, Usultan ≥100). @param {number} total @returns {string} */
function kategoriPoin(total) {
  if (total >= 100) return 'Usultan (usulan dikeluarkan)';
  if (total >= 50) return 'Skorsing';
  if (total >= 15) return 'Peringatan';
  return 'Aman';
}

/**
 * Catat pelanggaran siswa. Poin diambil dari bank BK bila tidak diisi;
 * jenis di luar bank wajib menyertakan poin eksplisit (1-500).
 * @param {string} chatId
 * @param {{ nama?: string, jenis?: string, poin?: number|string }} data
 * @returns {PelanggaranRec}
 */
export function pelanggaranCatat(chatId, { nama, jenis, poin } = {}) {
  const nm = teks(nama, 'Nama siswa wajib 1-40 karakter.', 1, 40);
  const jn = teks(jenis, 'Jenis pelanggaran wajib diisi (maks 60 karakter).', 1, 60);
  const poinBank = BANK_NORM[norm(jn)];
  let p = poin;
  if (p == null || String(p).trim() === '') {
    if (poinBank == null) {
      const contoh = Object.keys(PELANGGARAN_BANK).slice(0, 5).join(', ');
      throw new Error(`Jenis pelanggaran "${jn}" tidak ada di bank BK dan poin tidak diisi. Gunakan jenis baku (${contoh}, dan lainnya) atau isi poin manual 1-500.`);
    }
    p = poinBank;
  }
  const n = angkaInt(p, 'Poin harus angka 1-500.', 1, 500);
  const list = Array.isArray(pelanggaranDb[chatId]) ? pelanggaranDb[chatId] : (pelanggaranDb[chatId] = []);
  if (list.length >= PELANGGARAN_MAKS) throw new Error(`Maksimal ${PELANGGARAN_MAKS} catatan pelanggaran per grup.`);
  /** @type {PelanggaranRec} */
  const rec = { id: unikId(list, 'pg', 4), nama: nm, jenis: jn, poin: n, tanggal: wibTanggal(), ts: Date.now() };
  list.push(rec);
  simpanPelanggaran();
  return salin(rec);
}

/**
 * Status poin siswa: total, kategori (Aman/Peringatan/Skorsing/Usultan),
 * dan riwayat catatan terakhir (maks 10, terbaru dulu).
 * @param {string} chatId
 * @param {string} nama
 * @returns {{ nama: string, totalPoin: number, jumlah: number, kategori: string, riwayat: PelanggaranRec[], teks: string }}
 */
export function pelanggaranStatus(chatId, nama) {
  const nm = teks(nama, 'Nama siswa wajib diisi.', 1, 40);
  const list = (pelanggaranDb[chatId] || []).filter((r) => kunciTeks(r.nama) === kunciTeks(nm));
  if (!list.length) throw new Error(`Belum ada catatan pelanggaran untuk "${nm}".`);
  const totalPoin = list.reduce((t, r) => t + r.poin, 0);
  const kategori = kategoriPoin(totalPoin);
  const riwayat = list.slice(-10).reverse().map(salin);
  return {
    nama: list[list.length - 1].nama,
    totalPoin,
    jumlah: list.length,
    kategori,
    riwayat,
    teks: [
      `⚠️ *Status Pelanggaran ${list[0].nama}*`,
      `◉ Total poin : ${totalPoin}`,
      `◉ Kategori : ${kategori}`,
      `◉ Jumlah catatan : ${list.length}`,
      ...riwayat.map((r) => `◉ ${r.tanggal} \`${r.id}\` ${r.jenis} (+${r.poin} poin)`),
    ].join('\n'),
  };
}

/**
 * Hapus satu catatan pelanggaran berdasar id.
 * @param {string} chatId
 * @param {string} id
 * @returns {PelanggaranRec}
 */
export function pelanggaranHapus(chatId, id) {
  const list = pelanggaranDb[chatId] || [];
  const idx = list.findIndex((r) => r.id === String(id ?? '').trim());
  if (idx < 0) throw new Error(`Catatan pelanggaran \`${String(id ?? '').trim()}\` tidak ditemukan.`);
  const [rec] = list.splice(idx, 1);
  if (!list.length) delete pelanggaranDb[chatId];
  simpanPelanggaran();
  return salin(rec);
}

// ── #537 Rapor ringkas sederhana (murni) ─────────────────────────────

/** Predikat huruf dari nilai 0-100 (A ≥85, B ≥75, C ≥60, selain itu D). @param {number} n @returns {'A'|'B'|'C'|'D'} */
function predikatNilai(n) {
  if (n >= RAPOR_BATAS.A) return 'A';
  if (n >= RAPOR_BATAS.B) return 'B';
  if (n >= RAPOR_BATAS.C) return 'C';
  return 'D';
}

/**
 * Susun rapor ringkas: rata-rata, predikat A-D, nilai terbaik & terendah,
 * serta saran singkat sesuai predikat.
 * @param {{ nama?: string, kelas?: string, nilai?: Record<string, number|string>, waliKelas?: string, semester?: string }} data
 * @returns {{ teks: string, nama: string, kelas: string, semester: string, jumlahMapel: number, rataRata: number, predikat: string, terbaik: { mapel: string, nilai: number }, terendah: { mapel: string, nilai: number }, saran: string }}
 */
export function raporBuat({ nama, kelas, nilai, waliKelas, semester } = {}) {
  const nm = teks(nama, 'Nama siswa wajib diisi (maks 60 karakter).', 1, 60);
  const kl = teks(kelas, 'Kelas wajib diisi (maks 20 karakter).', 1, 20);
  if (!nilai || typeof nilai !== 'object' || Array.isArray(nilai)) {
    throw new Error('Nilai wajib objek mapel → angka, contoh: { matematika: 90 }.');
  }
  const entri = Object.entries(nilai).filter(([m]) => String(m ?? '').trim() !== '');
  if (!entri.length) throw new Error('Minimal satu nilai mapel, contoh: { matematika: 90 }.');
  if (entri.length > RAPOR_MAKS_MAPEL) throw new Error(`Maksimal ${RAPOR_MAKS_MAPEL} mapel per rapor.`);
  const daftar = entri.map(([m, v]) => {
    const n = cekNilai100(v, `Nilai ${String(m).trim()} harus angka 0-100.`);
    return { mapel: String(m).trim().slice(0, 40), nilai: n, predikat: predikatNilai(n) };
  });
  const rataRata = Math.round((daftar.reduce((t, d) => t + d.nilai, 0) / daftar.length) * 100) / 100;
  const predikat = predikatNilai(rataRata);
  const terbaik = daftar.reduce((a, b) => (b.nilai > a.nilai ? b : a));
  const terendah = daftar.reduce((a, b) => (b.nilai < a.nilai ? b : a));
  const saran = {
    A: 'Pertahankan prestasi; tantang diri menaikkan mapel yang masih di bawah rata-rata.',
    B: 'Sudah bagus — rapikan mapel bernilai terendah agar rata-rata naik ke predikat A.',
    C: 'Perbanyak latihan soal dan minta pendampingan guru di mapel dengan nilai paling rendah.',
    D: 'Butuh pendampingan belajar intensif; ajak orang tua berkoordinasi dengan wali kelas.',
  }[predikat];
  const wk = waliKelas == null ? '' : String(waliKelas).trim().slice(0, 40);
  const sem = semester == null ? '' : String(semester).trim().slice(0, 40);
  return {
    teks: [
      `📄 *RAPOR RINGKAS*${sem ? ` — ${sem}` : ''}`,
      `◉ Nama : ${nm} | Kelas : ${kl}`,
      `◉ Jumlah mapel : ${daftar.length} | Rata-rata : ${satu(rataRata)} (Predikat ${predikat})`,
      `◉ Nilai terbaik : ${terbaik.mapel} (${satu(terbaik.nilai)})`,
      `◉ Nilai terendah : ${terendah.mapel} (${satu(terendah.nilai)})`,
      ...(wk ? [`◉ Wali kelas : ${wk}`] : []),
      '*Nilai per mapel:*',
      ...daftar.map((d) => `◉ ${d.mapel} : ${satu(d.nilai)} (${d.predikat})`),
      `*Saran:* ${saran}`,
    ].join('\n'),
    nama: nm, kelas: kl, semester: sem, jumlahMapel: daftar.length,
    rataRata, predikat, terbaik: { mapel: terbaik.mapel, nilai: terbaik.nilai },
    terendah: { mapel: terendah.mapel, nilai: terendah.nilai }, saran,
  };
}

// ── #538 Program kerja OSIS (proker.json) ────────────────────────────

/** @typedef {{ id: string, nama: string, bidang: string, penanggung: string, target: string, status: 'rencana'|'jalan'|'selesai', tanggal: string, ts: number }} ProkerRec */

const PROKER_EMOJI = { rencana: '📋', jalan: '🚧', selesai: '✅' };

function statusProker(v) {
  const s = String(v ?? '').trim().toLowerCase();
  if (!PROKER_STATUS.includes(s)) throw new Error(`Status proker harus: ${PROKER_STATUS.join(', ')}.`);
  return /** @type {'rencana'|'jalan'|'selesai'} */ (s);
}

/**
 * Tambah program kerja OSIS baru (status default "rencana").
 * @param {string} chatId
 * @param {{ nama?: string, bidang?: string, penanggung?: string, target?: string, status?: string }} data
 * @returns {ProkerRec}
 */
export function prokerTambah(chatId, { nama, bidang, penanggung, target, status } = {}) {
  const nm = teks(nama, 'Nama proker wajib 1-80 karakter.', 1, 80);
  const bd = teks(bidang, 'Bidang proker wajib 1-40 karakter.', 1, 40);
  const pj = teks(penanggung, 'Penanggung jawab wajib 1-40 karakter.', 1, 40);
  const tg = target == null ? '' : String(target).trim().slice(0, 120);
  const st = status == null || String(status).trim() === '' ? 'rencana' : statusProker(status);
  const list = Array.isArray(prokerDb[chatId]) ? prokerDb[chatId] : (prokerDb[chatId] = []);
  if (list.length >= PROKER_MAKS) throw new Error(`Maksimal ${PROKER_MAKS} proker per grup.`);
  /** @type {ProkerRec} */
  const rec = { id: unikId(list, 'pr', 4), nama: nm, bidang: bd, penanggung: pj, target: tg, status: st, tanggal: wibTanggal(), ts: Date.now() };
  list.push(rec);
  simpanProker();
  return salin(rec);
}

/**
 * Ubah status proker: rencana → jalan → selesai.
 * @param {string} chatId
 * @param {string} id
 * @param {string} status
 * @returns {ProkerRec}
 */
export function prokerUpdate(chatId, id, status) {
  const st = statusProker(status);
  const list = prokerDb[chatId] || [];
  const rec = list.find((p) => p.id === String(id ?? '').trim());
  if (!rec) throw new Error(`Proker \`${String(id ?? '').trim()}\` tidak ditemukan. Cek lewat .proker list.`);
  rec.status = st;
  simpanProker();
  return salin(rec);
}

/**
 * Daftar proker (semua atau filter satu status).
 * @param {string} chatId
 * @param {string} [status]
 * @returns {{ total: number, status: string|null, items: ProkerRec[], teks: string }}
 */
export function prokerList(chatId, status) {
  let list = prokerDb[chatId] || [];
  const filter = status == null || String(status).trim() === '' ? null : statusProker(status);
  if (filter) list = list.filter((p) => p.status === filter);
  const items = list.map(salin);
  return {
    total: items.length,
    status: filter,
    items,
    teks: items.length
      ? [`📋 *Program Kerja OSIS* (${items.length} kegiatan)`, ...items.map((p) => `◉ ${PROKER_EMOJI[p.status]} ${p.nama} — ${p.bidang} | PIC: ${p.penanggung}${p.target ? ` | target: ${p.target}` : ''} \`${p.id}\``)].join('\n')
      : 'Belum ada proker yang cocok. Tambah dengan .proker add <nama> <bidang> <penanggung>.',
  };
}

/**
 * Hapus satu proker berdasar id.
 * @param {string} chatId
 * @param {string} id
 * @returns {ProkerRec}
 */
export function prokerHapus(chatId, id) {
  const list = prokerDb[chatId] || [];
  const idx = list.findIndex((p) => p.id === String(id ?? '').trim());
  if (idx < 0) throw new Error(`Proker \`${String(id ?? '').trim()}\` tidak ditemukan. Cek lewat .proker list.`);
  const [rec] = list.splice(idx, 1);
  if (!list.length) delete prokerDb[chatId];
  simpanProker();
  return salin(rec);
}

// ── #539 Inventaris perpustakaan (perpus.json: buku) ─────────────────

/** @typedef {{ judul: string, penulis: string, jumlah: number }} BukuRec */

function perpusChat(chatId) {
  if (!perpusDb[chatId] || typeof perpusDb[chatId] !== 'object') perpusDb[chatId] = {};
  const c = perpusDb[chatId];
  if (!c.buku || typeof c.buku !== 'object') c.buku = {};
  if (!Array.isArray(c.pinjam)) c.pinjam = [];
  return c;
}

function jumlahDipinjam(pinjamList, judulKey) {
  return pinjamList.filter((l) => l.judulKey === judulKey).length;
}

/**
 * Tambah stok buku (judul baru atau nambah jumlah yang sudah ada).
 * @param {string} chatId
 * @param {{ judul?: string, penulis?: string, jumlah?: number|string }} data
 * @returns {{ judul: string, penulis: string, jumlah: number, dipinjam: number, tersedia: number }}
 */
export function bukuAdd(chatId, { judul, penulis, jumlah } = {}) {
  const jd = teks(judul, 'Judul buku wajib 1-80 karakter.', 1, 80);
  const pen = teks(penulis ?? '', 'Nama penulis maks 60 karakter.', 0, 60);
  const n = angkaInt(jumlah, `Jumlah buku harus angka 1-${PERPUS_MAKS_STOK}.`, 1, PERPUS_MAKS_STOK);
  const c = perpusChat(chatId);
  const key = kunciTeks(jd);
  const ada = c.buku[key];
  if (!ada && Object.keys(c.buku).length >= PERPUS_MAKS_JUDUL) {
    throw new Error(`Maksimal ${PERPUS_MAKS_JUDUL} judul buku per grup.`);
  }
  if (ada) {
    ada.jumlah += n;
    if (pen) ada.penulis = pen;
  } else {
    c.buku[key] = { judul: jd, penulis: pen, jumlah: n };
  }
  simpanPerpus();
  const rec = c.buku[key];
  return { judul: rec.judul, penulis: rec.penulis, jumlah: rec.jumlah, dipinjam: jumlahDipinjam(c.pinjam, key), tersedia: rec.jumlah - jumlahDipinjam(c.pinjam, key) };
}

/**
 * Daftar buku perpustakaan (stok, dipinjam, tersedia); bisa disaring kata
 * kunci pada judul atau penulis.
 * @param {string} chatId
 * @param {string} [kata]
 * @returns {{ total: number, buku: Array<{ judul: string, penulis: string, jumlah: number, dipinjam: number, tersedia: number }>, teks: string }}
 */
export function bukuList(chatId, kata) {
  const c = perpusChat(chatId);
  const semuanya = Object.values(c.buku);
  if (!semuanya.length) throw new Error('Belum ada buku di perpustakaan. Tambah dulu lewat .perpus add <judul> <jumlah>.');
  const q = kata == null || String(kata).trim() === '' ? null : norm(kata);
  const items = semuanya
    .filter((b) => !q || norm(b.judul).includes(q) || norm(b.penulis).includes(q))
    .map((b) => {
      const dipinjam = jumlahDipinjam(c.pinjam, kunciTeks(b.judul));
      return { judul: b.judul, penulis: b.penulis, jumlah: b.jumlah, dipinjam, tersedia: b.jumlah - dipinjam };
    })
    .sort((a, b) => a.judul.localeCompare(b.judul));
  return {
    total: items.length,
    buku: items,
    teks: items.length
      ? [`📚 *Daftar Buku Perpustakaan* (${items.length} judul)`, ...items.map((b) => `◉ ${b.judul}${b.penulis ? ` — ${b.penulis}` : ''} | stok ${b.jumlah} | tersedia ${b.tersedia}`)].join('\n')
      : `Tidak ada buku yang cocok dengan kata "${String(kata).trim()}".`,
  };
}

/**
 * Hapus judul buku dari inventaris; ditolak bila masih ada pinjaman aktif.
 * @param {string} chatId
 * @param {string} judul
 * @returns {{ judul: string, dihapus: number }}
 */
export function bukuHapus(chatId, judul) {
  const jd = teks(judul, 'Judul buku wajib diisi.', 1, 80);
  const c = perpusChat(chatId);
  const key = kunciTeks(jd);
  const rec = c.buku[key];
  if (!rec) throw new Error(`Buku "${jd}" belum terdaftar. Cek lewat .perpus list.`);
  const aktif = jumlahDipinjam(c.pinjam, key);
  if (aktif > 0) throw new Error(`Masih ada ${aktif} pinjaman aktif untuk "${rec.judul}" — proses pengembalian dulu.`);
  delete c.buku[key];
  if (!Object.keys(c.buku).length && !c.pinjam.length) delete perpusDb[chatId];
  simpanPerpus();
  return { judul: rec.judul, dihapus: rec.jumlah };
}

// ── #540 Peminjaman buku (perpus.json: pinjam) ───────────────────────

/** @typedef {{ id: string, judul: string, judulKey: string, peminjam: string, jumlah: number, tPinjam: string, jatuhTempo: string, ts: number }} PinjamanRec */

/** Selisih hari kalender antara dua tanggal YYYY-MM-DD. @param {string} a @param {string} b @returns {number} */
function selisihHari(a, b) {
  return Math.round((Date.parse(`${a}T00:00:00Z`) - Date.parse(`${b}T00:00:00Z`)) / DAY_MS);
}

/**
 * Catat peminjaman buku: stok berkurang, tanggal jatuh tempo dihitung dari
 * lama pinjam (default 7 hari). Satu peminjam boleh meminjam satu judul
 * hanya satu salinan selama pinjamannya aktif.
 * @param {string} chatId
 * @param {string} judul
 * @param {string} namaPeminjam
 * @param {number|string} [hari] Lama pinjam, default 7 hari.
 * @param {{ now?: number }} [opts]
 * @returns {{ id: string, judul: string, peminjam: string, lamaHari: number, tanggalPinjam: string, jatuhTempo: string, sisaStok: number, teks: string }}
 */
export function bukuPinjam(chatId, judul, namaPeminjam, hari = BUKU_PINJAM_HARI_DEFAULT, { now = Date.now() } = {}) {
  const jd = teks(judul, 'Judul buku wajib diisi.', 1, 80);
  const pj = teks(namaPeminjam, 'Nama peminjam wajib 1-40 karakter.', 1, 40);
  const n = angkaInt(hari, `Lama pinjam harus angka 1-${BUKU_PINJAM_HARI_MAKS} hari.`, 1, BUKU_PINJAM_HARI_MAKS);
  const c = perpusChat(chatId);
  const key = kunciTeks(jd);
  const buku = c.buku[key];
  if (!buku) throw new Error(`Buku "${jd}" belum terdaftar. Cek lewat .perpus list.`);
  if (c.pinjam.length >= BUKU_MAKS_PINJAM) throw new Error(`Maksimal ${BUKU_MAKS_PINJAM} pinjaman aktif per grup.`);
  const aktif = c.pinjam.filter((l) => l.judulKey === key);
  const pinjamanPj = aktif.find((l) => kunciTeks(l.peminjam) === kunciTeks(pj));
  if (pinjamanPj) {
    throw new Error(`"${pj}" masih meminjam "${buku.judul}" (jatuh tempo ${pinjamanPj.jatuhTempo}). Kembalikan dulu.`);
  }
  if (aktif.length >= buku.jumlah) {
    throw new Error(`Stok "${buku.judul}" sudah habis dipinjam (${buku.jumlah} eksemplar).`);
  }
  const tPinjam = wibTanggal(now);
  const jatuhTempo = wibTanggal(Number(now) + n * DAY_MS);
  /** @type {PinjamanRec} */
  const rec = { id: unikId(c.pinjam, 'pj', 4), judul: buku.judul, judulKey: key, peminjam: pj, jumlah: 1, tPinjam, jatuhTempo, ts: Number(now) };
  c.pinjam.push(rec);
  simpanPerpus();
  const sisaStok = buku.jumlah - aktif.length - 1;
  return {
    id: rec.id, judul: rec.judul, peminjam: pj, lamaHari: n, tanggalPinjam: tPinjam, jatuhTempo, sisaStok,
    teks: [
      `📚 *Peminjaman Buku* \`${rec.id}\``,
      `◉ ${rec.judul} — ${pj}`,
      `◉ Pinjam : ${tPinjam}`,
      `◉ Jatuh tempo : ${jatuhTempo} (${n} hari)`,
      `◉ Sisa stok : ${sisaStok}`,
    ].join('\n'),
  };
}

/**
 * Terima pengembalian buku: stok balik, hitung keterlambatan dari jatuh
 * tempo (tanggal kembali dibanding tanggal jatuh tempo, WIB).
 * @param {string} chatId
 * @param {string} judul
 * @param {string} namaPeminjam
 * @param {{ now?: number }} [opts]
 * @returns {{ id: string, judul: string, peminjam: string, tanggalPinjam: string, jatuhTempo: string, tanggalKembali: string, telatHari: number, telat: boolean, sisaStok: number, teks: string }}
 */
export function bukuKembali(chatId, judul, namaPeminjam, { now = Date.now() } = {}) {
  const jd = teks(judul, 'Judul buku wajib diisi.', 1, 80);
  const pj = teks(namaPeminjam, 'Nama peminjam wajib diisi.', 1, 40);
  const c = perpusChat(chatId);
  const key = kunciTeks(jd);
  const idx = c.pinjam.findIndex((l) => l.judulKey === key && kunciTeks(l.peminjam) === kunciTeks(pj));
  if (idx < 0) throw new Error(`Tidak ditemukan pinjaman aktif "${jd}" atas nama "${pj}".`);
  const [rec] = c.pinjam.splice(idx, 1);
  if (!Object.keys(c.buku).length && !c.pinjam.length) delete perpusDb[chatId];
  simpanPerpus();
  const tKembali = wibTanggal(now);
  const telatHari = Math.max(0, selisihHari(tKembali, rec.jatuhTempo));
  const buku = c.buku[key];
  const sisaStok = buku ? buku.jumlah - jumlahDipinjam(c.pinjam, key) : 0;
  return {
    id: rec.id, judul: rec.judul, peminjam: rec.peminjam, tanggalPinjam: rec.tPinjam,
    jatuhTempo: rec.jatuhTempo, tanggalKembali: tKembali, telatHari, telat: telatHari > 0, sisaStok,
    teks: [
      `↩️ *Buku Dikembalikan* \`${rec.id}\``,
      `◉ ${rec.judul} — ${rec.peminjam}`,
      `◉ Pinjam : ${rec.tPinjam} | Kembali : ${tKembali}`,
      telatHari > 0 ? `◉ ⏰ Terlambat ${telatHari} hari dari jatuh tempo ${rec.jatuhTempo}` : `◉ Tepat waktu (jatuh tempo ${rec.jatuhTempo})`,
      `◉ Sisa stok : ${sisaStok}`,
    ].join('\n'),
  };
}

/**
 * Daftar pinjaman aktif yang sudah melewati jatuh tempo.
 * @param {string} chatId
 * @param {number} [now] Timestamp pembanding (default sekarang).
 * @returns {{ jumlah: number, daftar: Array<{ id: string, judul: string, peminjam: string, jatuhTempo: string, telatHari: number }>, teks: string }}
 */
export function bukuTelat(chatId, now = Date.now()) {
  const t = Number(now);
  if (!Number.isFinite(t)) throw new Error('Waktu pembanding harus angka timestamp.');
  const c = perpusChat(chatId);
  const hariIni = wibTanggal(t);
  const daftar = c.pinjam
    .filter((l) => l.jatuhTempo < hariIni)
    .map((l) => ({ id: l.id, judul: l.judul, peminjam: l.peminjam, jatuhTempo: l.jatuhTempo, telatHari: selisihHari(hariIni, l.jatuhTempo) }))
    .sort((a, b) => b.telatHari - a.telatHari);
  return {
    jumlah: daftar.length,
    daftar,
    teks: daftar.length
      ? [`⏰ *Pinjaman Telat* (${daftar.length})`, ...daftar.map((l) => `◉ ${l.judul} — ${l.peminjam} | jatuh tempo ${l.jatuhTempo} | telat ${l.telatHari} hari \`${l.id}\``)].join('\n')
      : '✅ Tidak ada pinjaman yang telat.',
  };
}

// ── #541 Template proposal kegiatan sekolah (murni) ──────────────────

/**
 * Susun kerangka proposal kegiatan sekolah lengkap (latar belakang, tujuan,
 * sasaran, susunan acara, RAB, penutup) dengan placeholder siap edit.
 * @param {{ namaKegiatan?: string, bidang?: string, anggaran?: number|string, tanggal?: string }} data
 * @returns {{ teks: string, namaKegiatan: string, bidang: string, tanggal: string, anggaran: string }}
 */
export function proposalSekolahBuat({ namaKegiatan, bidang, anggaran, tanggal } = {}) {
  const nm = teks(namaKegiatan, 'Nama kegiatan wajib diisi (maks 80 karakter).', 1, 80);
  const bd = bidang == null || String(bidang).trim() === '' ? 'Umum' : String(bidang).trim().slice(0, 40);
  const tg = tanggal == null || String(tanggal).trim() === '' ? '…………' : String(tanggal).trim().slice(0, 60);
  let anggaranStr = 'Rp …………';
  if (anggaran != null && String(anggaran).trim() !== '') {
    const ag = Number(anggaran);
    if (!Number.isFinite(ag) || ag < 0 || ag > 100_000_000_000) throw new Error('Anggaran harus angka 0-100000000000.');
    anggaranStr = `Rp ${Math.round(ag).toLocaleString('id-ID')}`;
  }
  return {
    teks: [
      'PROPOSAL KEGIATAN SEKOLAH',
      nm.toUpperCase(),
      '',
      `Bidang           : ${bd}`,
      `Hari/Tanggal     : ${tg}`,
      'Penanggung jawab : ……………………………………',
      '',
      'I. LATAR BELAKANG',
      `   Kegiatan ${nm} dilatarbelakangi oleh …………………………………………`,
      '   ………………………………………………………………………………. Kegiatan',
      '   ini diharapkan memberi manfaat ……………………………………….',
      '',
      'II. TUJUAN KEGIATAN',
      '   1. ………………………………………………………………',
      '   2. ………………………………………………………………',
      '   3. ………………………………………………………………',
      '',
      'III. SASARAN',
      `   1. Seluruh peserta kegiatan ${nm}, terdiri atas …………………`,
      '   2. ………………………………………………………………',
      '',
      'IV. SUSUNAN ACARA',
      '   Pukul 08.00-08.15  : Pembukaan dan sambutan kepala sekolah',
      '   Pukul 08.15-09.30  : …………………………………………',
      '   Pukul 09.30-selesai: …………………………………………',
      '',
      'V. RENCANA ANGGARAN BIAYA (RAB)',
      '   No  Uraian                              Jumlah',
      '   1   …………………………………………  Rp …………',
      '   2   …………………………………………  Rp …………',
      `   Total kebutuhan dana : ${anggaranStr}`,
      '',
      'VI. PENUTUP',
      `   Demikian proposal ${nm} ini kami susun. Besar harapan kami`,
      '   proposal ini dapat disetujui dan mendapat dukungan penuh dari',
      '   pihak sekolah maupun pihak lain yang terlibat.',
      '',
      '   ……………, …… ………… 20……',
      '   Ketua Pelaksana,',
      '',
      '',
      '   ( …………………………………… )',
    ].join('\n'),
    namaKegiatan: nm, bidang: bd, tanggal: tg, anggaran: anggaranStr,
  };
}

// ── #542 Kalkulator IPK & target studi (murni) ───────────────────────

/** Bobot dari huruf predikat atau angka langsung. @param {unknown} angka @param {number} i @returns {number} */
function bobotIpk(angka, i) {
  if (typeof angka === 'string' && angka.trim() !== '') {
    const k = angka.trim().toUpperCase();
    if (Object.prototype.hasOwnProperty.call(IPK_HURUF, k)) return IPK_HURUF[k];
    throw new Error(`Predikat mata kuliah ke-${i + 1} "${angka.trim()}" tidak dikenal. Gunakan ${Object.keys(IPK_HURUF).join('/')} atau angka 0-4.`);
  }
  const n = Number(angka);
  if (!Number.isFinite(n) || n < 0 || n > 4) {
    throw new Error(`Angka predikat mata kuliah ke-${i + 1} harus angka 0-4 atau huruf ${Object.keys(IPK_HURUF).join('/')}.`);
  }
  return Math.round(n * 100) / 100;
}

/** Predikat & saran dari IPK. @param {number} ipk @returns {{ predikat: string, saran: string }} */
function predikatIpk(ipk) {
  if (ipk >= 3.5) {
    return { predikat: 'Sangat Memuaskan', saran: 'Pertahankan; kunci target studi lanjut/beasiswa dengan mengangkat nilai mata kuliah SKS besar.' };
  }
  if (ipk >= 3) {
    return { predikat: 'Memuaskan', saran: 'Naikkan mata kuliah bernilai C ke B; target IPK 3,5 masih realistis bila konsisten.' };
  }
  if (ipk >= 2.5) {
    return { predikat: 'Baik', saran: 'Fokus pada mata kuliah SKS besar dan minta pendampingan dosen wali untuk merapikan nilai C.' };
  }
  if (ipk >= 2) {
    return { predikat: 'Cukup', saran: 'Susun rencana belajar per semester; prioritaskan mengulang mata kuliah bernilai D bila ada.' };
  }
  return { predikat: 'Kurang', saran: 'Konsultasikan rencana perbaikan dengan dosen wali; tunda beban SKS maksimal sampai IPK pulih.' };
}

/**
 * Hitung IPK berbobot SKS dari daftar mata kuliah; angka boleh huruf
 * (A/AB/B/BC/C/D/E) atau angka 0-4.
 * @param {{ nilai?: Array<{ sks?: number|string, angka?: number|string }> }} data
 * @returns {{ ipk: number, totalSks: number, totalPoin: number, predikat: string, saran: string, rincian: Array<{ mk: number, sks: number, angka: string, bobot: number, poin: number }>, teks: string }}
 */
export function ipkKalk({ nilai } = {}) {
  if (!Array.isArray(nilai) || !nilai.length) {
    throw new Error('Daftar nilai wajib array [{ sks, angka }], contoh: [{ sks: 3, angka: "A" }].');
  }
  if (nilai.length > IPK_MAKS_MK) throw new Error(`Maksimal ${IPK_MAKS_MK} mata kuliah per hitungan.`);
  const rincian = nilai.map((it, i) => {
    const sks = angkaInt(it?.sks, `SKS mata kuliah ke-${i + 1} harus angka 1-24.`, 1, 24);
    const bobot = bobotIpk(it?.angka, i);
    const labelAngka = typeof it?.angka === 'string' && it.angka.trim() !== '' ? it.angka.trim().toUpperCase() : dua(bobot);
    return { mk: i + 1, sks, angka: labelAngka, bobot, poin: Math.round(sks * bobot * 100) / 100 };
  });
  const totalSks = rincian.reduce((t, r) => t + r.sks, 0);
  const totalPoin = Math.round(rincian.reduce((t, r) => t + r.poin, 0) * 100) / 100;
  const ipk = Math.round((totalPoin / totalSks) * 100) / 100;
  const { predikat, saran } = predikatIpk(ipk);
  return {
    ipk, totalSks, totalPoin, predikat, saran, rincian,
    teks: [
      '🎓 *Kalkulator IPK*',
      `◉ Total SKS : ${totalSks} | Poin : ${dua(totalPoin)}`,
      `◉ IPK : ${dua(ipk)} — ${predikat}`,
      ...rincian.map((r) => `◉ MK${r.mk}: ${r.sks} SKS × ${r.angka}(${dua(r.bobot)}) = ${dua(r.poin)}`),
      `*Saran:* ${saran}`,
    ].join('\n'),
  };
}

/**
 * Simulasi target IPK: berapa IPK rata-rata yang harus diraih pada N SKS
 * berikutnya agar IPK akhir mencapai target. Bila kebutuhannya di atas 4,0,
 * hasilnya ditandai tidak mungkin dengan alokasi SKS itu.
 * @param {{ ipkSekarang?: number|string, sksLulus?: number|string, sksTarget?: number|string, ipkTarget?: number|string }} data
 * @returns {{ ipkButuh: number, mungkin: boolean, ipkSekarang: number, sksLulus: number, sksTarget: number, ipkTarget: number, teks: string }}
 */
export function ipkSimulasi({ ipkSekarang, sksLulus, sksTarget, ipkTarget } = {}) {
  const cekIpk = (v, nama) => {
    const n = Math.round(Number(v) * 100) / 100;
    if (!Number.isFinite(n) || n < 0 || n > 4) throw new Error(`${nama} harus angka 0-4.`);
    return n;
  };
  const ipkNow = cekIpk(ipkSekarang, 'IPK sekarang');
  const sks0 = angkaInt(sksLulus, 'SKS lulus harus angka 1-200.', 1, 200);
  const sksT = angkaInt(sksTarget, 'SKS target harus angka 1-200.', 1, 200);
  const ipkTgt = cekIpk(ipkTarget, 'IPK target');
  if (ipkTgt <= ipkNow) throw new Error('IPK target harus lebih besar dari IPK sekarang.');
  const butuh = Math.round(((ipkTgt * (sks0 + sksT) - ipkNow * sks0) / sksT) * 100) / 100;
  const mungkin = butuh <= 4;
  const barisHasil = mungkin
    ? `◉ IPK yang harus diraih di ${sksT} SKS berikutnya : ${dua(butuh)}`
    : `◉ Butuh IPK ${dua(butuh)} di ${sksT} SKS berikutnya — di atas 4,00, tidak mungkin dicapai`;
  const catatan = mungkin
    ? `_Rata-rata ${dua(butuh)} berarti setara ${butuh >= 3.75 ? 'A-/A' : butuh >= 3 ? 'B+/AB' : 'B'} di sebagian besar mata kuliah — prioritaskan SKS besar._`
    : '_Tambah alokasi SKS berikutnya atau turunkan target IPK sampai kebutuhannya masuk rentang 0-4._';
  return {
    ipkButuh: butuh, mungkin, ipkSekarang: ipkNow, sksLulus: sks0, sksTarget: sksT, ipkTarget: ipkTgt,
    teks: [
      '🎯 *Simulasi IPK*',
      `◉ IPK sekarang : ${dua(ipkNow)} (${sks0} SKS lulus)`,
      `◉ Target : ${dua(ipkTgt)} setelah +${sksT} SKS`,
      barisHasil,
      catatan,
    ].join('\n'),
  };
}

// ── #543 Jadwal kuliah & UTS/UAS (kuliah.json, per userId) ───────────

/** @typedef {{ id: string, hari: string, jamMulai: string, jamSelesai: string, mataKuliah: string, ruang: string, ts: number }} KuliahRec */
/** @typedef {{ id: string, mataKuliah: string, tanggal: string, jam: string, jenis: 'UTS'|'UAS', ts: number }} UjianRec */

function kuliahChat(userId) {
  const id = cekUserId(userId);
  if (!kuliahDb[id] || typeof kuliahDb[id] !== 'object') kuliahDb[id] = {};
  const c = kuliahDb[id];
  if (!Array.isArray(c.kuliah)) c.kuliah = [];
  if (!Array.isArray(c.ujian)) c.ujian = [];
  return c;
}

/**
 * Tambah jadwal kuliah; ditolak bila jamnya menumpuk kuliah lain pada hari
 * yang sama (rentang [mulai, selesai) saling menembus).
 * @param {string} userId
 * @param {{ hari?: string, jamMulai?: string, jamSelesai?: string, mataKuliah?: string, ruang?: string }} data
 * @returns {KuliahRec}
 */
export function kuliahAdd(userId, { hari, jamMulai, jamSelesai, mataKuliah, ruang } = {}) {
  const c = kuliahChat(userId);
  const h = hariValid(hari);
  const mulai = jamValid(jamMulai, 'Jam mulai');
  const selesai = jamValid(jamSelesai, 'Jam selesai');
  if (jamKeMenit(mulai) >= jamKeMenit(selesai)) throw new Error('Jam mulai harus lebih awal dari jam selesai.');
  const mk = teks(mataKuliah, 'Mata kuliah wajib 1-60 karakter.', 1, 60);
  const rg = teks(ruang ?? '', 'Nama ruang maks 30 karakter.', 0, 30);
  const bentrok = c.kuliah.find((k) => k.hari === h && tabrakanJam(k, { jamMulai: mulai, jamSelesai: selesai }));
  if (bentrok) {
    throw new Error(`Bentrok: ${h} ${bentrok.jamMulai}-${bentrok.jamSelesai} sudah ada kuliah "${bentrok.mataKuliah}".`);
  }
  if (c.kuliah.length >= KULIAH_MAKS) throw new Error(`Maksimal ${KULIAH_MAKS} jadwal kuliah per pengguna.`);
  /** @type {KuliahRec} */
  const rec = { id: unikId(c.kuliah, 'kl', 4), hari: h, jamMulai: mulai, jamSelesai: selesai, mataKuliah: mk, ruang: rg, ts: Date.now() };
  c.kuliah.push(rec);
  simpanKuliah();
  return salin(rec);
}

/**
 * Daftar jadwal kuliah (semua, atau filter satu hari), urut hari lalu jam.
 * @param {string} userId
 * @param {string} [hari]
 * @returns {{ total: number, items: KuliahRec[], teks: string }}
 */
export function kuliahList(userId, hari) {
  const c = kuliahChat(userId);
  let list = c.kuliah;
  if (hari != null && String(hari).trim() !== '') {
    const h = hariValid(hari);
    list = list.filter((k) => k.hari === h);
  }
  const items = list.map(salin).sort((a, b) => hariUrut(a.hari) - hariUrut(b.hari) || a.jamMulai.localeCompare(b.jamMulai));
  return {
    total: items.length,
    items,
    teks: items.length
      ? [`🎓 *Jadwal Kuliah* (${items.length})`, ...items.map((k) => `◉ ${k.hari} ${k.jamMulai}-${k.jamSelesai} — ${k.mataKuliah}${k.ruang ? ` (${k.ruang})` : ''} \`${k.id}\``)].join('\n')
      : 'Belum ada jadwal kuliah. Tambah dengan .kuliah add <hari> <jamMulai> <jamSelesai> <mataKuliah>.',
  };
}

/**
 * Tambah jadwal ujian UTS/UAS; ditolak bila sudah ada ujian lain pada
 * tanggal dan jam yang sama.
 * @param {string} userId
 * @param {{ mataKuliah?: string, tanggal?: string, jam?: string, jenis?: string }} data
 * @returns {UjianRec}
 */
export function ujianAdd(userId, { mataKuliah, tanggal, jam, jenis } = {}) {
  const c = kuliahChat(userId);
  const mk = teks(mataKuliah, 'Mata kuliah wajib 1-60 karakter.', 1, 60);
  const tg = tanggalValid(tanggal, 'Tanggal ujian wajib format YYYY-MM-DD.');
  const jm = jamValid(jam, 'Jam ujian');
  const jn = String(jenis ?? '').trim().toUpperCase();
  if (jn !== 'UTS' && jn !== 'UAS') throw new Error('Jenis ujian harus UTS atau UAS.');
  const bentrok = c.ujian.find((u) => u.tanggal === tg && u.jam === jm);
  if (bentrok) throw new Error(`Bentrok: sudah ada ujian "${bentrok.mataKuliah}" (${bentrok.jenis}) pada ${tg} pukul ${jm}.`);
  if (c.ujian.length >= UJIAN_MAKS) throw new Error(`Maksimal ${UJIAN_MAKS} jadwal ujian per pengguna.`);
  /** @type {UjianRec} */
  const rec = { id: unikId(c.ujian, 'uj', 4), mataKuliah: mk, tanggal: tg, jam: jm, jenis: /** @type {'UTS'|'UAS'} */ (jn), ts: Date.now() };
  c.ujian.push(rec);
  simpanKuliah();
  return salin(rec);
}

/**
 * Daftar jadwal ujian, urut tanggal lalu jam.
 * @param {string} userId
 * @returns {{ total: number, items: UjianRec[], teks: string }}
 */
export function ujianList(userId) {
  const c = kuliahChat(userId);
  const items = c.ujian.map(salin).sort((a, b) => a.tanggal.localeCompare(b.tanggal) || a.jam.localeCompare(b.jam));
  return {
    total: items.length,
    items,
    teks: items.length
      ? [`📝 *Jadwal Ujian* (${items.length})`, ...items.map((u) => `◉ ${u.tanggal} ${u.jam} — ${u.mataKuliah} (${u.jenis}) \`${u.id}\``)].join('\n')
      : 'Belum ada jadwal ujian. Tambah dengan .ujian add <mataKuliah> <tanggal> <jam> <UTS|UAS>.',
  };
}

/**
 * Hapus satu jadwal kuliah berdasar id.
 * @param {string} userId
 * @param {string} id
 * @returns {KuliahRec}
 */
export function kuliahHapus(userId, id) {
  const c = kuliahChat(userId);
  const idx = c.kuliah.findIndex((k) => k.id === String(id ?? '').trim());
  if (idx < 0) throw new Error(`Jadwal kuliah \`${String(id ?? '').trim()}\` tidak ditemukan. Cek lewat .kuliah list.`);
  const [rec] = c.kuliah.splice(idx, 1);
  simpanKuliah();
  return salin(rec);
}

/**
 * Hapus satu jadwal ujian berdasar id.
 * @param {string} userId
 * @param {string} id
 * @returns {UjianRec}
 */
export function ujianHapus(userId, id) {
  const c = kuliahChat(userId);
  const idx = c.ujian.findIndex((u) => u.id === String(id ?? '').trim());
  if (idx < 0) throw new Error(`Jadwal ujian \`${String(id ?? '').trim()}\` tidak ditemukan. Cek lewat .ujian list.`);
  const [rec] = c.ujian.splice(idx, 1);
  simpanKuliah();
  return salin(rec);
}

// ── #544 Template surat keterangan aktif (murni) ─────────────────────

/**
 * Susun surat keterangan siswa/mahasiswa aktif siap print (kop, nomor
 * surat placeholder, isi, tanda tangan).
 * @param {{ jenis?: string, nama?: string, nim?: string, kelas?: string, prodi?: string, keperluan?: string }} data
 * @returns {{ teks: string, jenis: 'sekolah'|'kampus', nama: string }}
 */
export function suratAktifBuat({ jenis, nama, nim, kelas, prodi, keperluan } = {}) {
  const j = String(jenis ?? '').trim().toLowerCase();
  if (j !== 'sekolah' && j !== 'kampus') throw new Error('Jenis surat harus "sekolah" atau "kampus".');
  const nm = teks(nama, 'Nama wajib diisi (maks 60 karakter).', 1, 60);
  const perlu = teks(keperluan, 'Keperluan wajib diisi (maks 200 karakter).', 1, 200);
  const nimS = nim == null ? '' : String(nim).trim().slice(0, 20);
  const kelasS = kelas == null ? '' : String(kelas).trim().slice(0, 20);
  const prodiS = prodi == null ? '' : String(prodi).trim().slice(0, 60);
  if (j === 'sekolah') {
    return {
      teks: [
        '[ KOP SURAT — lengkapi nama & alamat sekolah ]',
        '──────────────────────────────────────────',
        '',
        'Nomor    : ……/……/20……',
        'Lampiran : —',
        'Perihal  : Surat Keterangan Siswa Aktif',
        '',
        'Yang bertanda tangan di bawah ini, Kepala Sekolah, menerangkan bahwa:',
        '',
        `Nama          : ${nm}`,
        `Kelas         : ${kelasS || '…………'}`,
        'NIS/NISN      : …………',
        '',
        'adalah benar siswa aktif di sekolah kami pada tahun pelajaran ……/……',
        'sampai dengan tanggal surat ini dibuat dan belum diberhentikan.',
        '',
        `Surat keterangan ini dibuat untuk keperluan: ${perlu}.`,
        '',
        'Demikian surat keterangan ini dibuat agar dapat dipergunakan',
        'sebagaimana mestinya.',
        '',
        '…………, …… ………… 20……',
        'Kepala Sekolah,',
        '',
        '',
        '( …………………………………… )',
      ].join('\n'),
      jenis: 'sekolah', nama: nm,
    };
  }
  return {
    teks: [
      '[ KOP SURAT — lengkapi nama & alamat perguruan tinggi ]',
      '──────────────────────────────────────────',
      '',
      'Nomor    : ……/……/UN……/20……',
      'Lampiran : —',
      'Perihal  : Surat Keterangan Mahasiswa Aktif',
      '',
      `Yang bertanda tangan di bawah ini, Ketua Program Studi ${prodiS || '…………'},`,
      'menerangkan bahwa:',
      '',
      `Nama          : ${nm}`,
      `NIM           : ${nimS || '…………'}`,
      `Program Studi : ${prodiS || '…………'}`,
      '',
      `adalah benar mahasiswa aktif pada program studi ${prodiS || '…………'} semester`,
      '…… tahun akademik ……/…… sampai dengan tanggal surat ini dibuat.',
      '',
      `Surat keterangan ini dibuat untuk keperluan: ${perlu}.`,
      '',
      'Demikian surat keterangan ini dibuat agar dapat dipergunakan',
      'sebagaimana mestinya.',
      '',
      '…………, …… ………… 20……',
      `Ketua Program Studi ${prodiS || '…………'},`,
      '',
      '',
      '( …………………………………… )',
    ].join('\n'),
    jenis: 'kampus', nama: nm,
  };
}

// ── #545 Kuis sastra Indonesia (sesi per chat, TTL 10 menit) ─────────

/** @typedef {{ tanya: string, opsi: string[], kunci: number, bahas: string }} SoalSastra */
/** @typedef {{ nomor: number, total: number, tanya: string, opsi: string[] }} TampilSastra */
/** @typedef {{ nomor: number, total: number, benar: boolean, jawabanBenar: string, jawabanUser: string, skor: { benar: number, salah: number }, sisa: number, pembahasan: string, berikutnya?: TampilSastra, selesai?: boolean, pesan?: string }} HasilSastra */

/**
 * Bank soal sastra Indonesia: karya→pengarang, puisi→penyair, dan makna
 * peribahasa/ungkapan. Semua pilihan baku dan sengaja dirotasi posisinya.
 * @type {SoalSastra[]}
 */
export const SASTRA_SOAL = [
  { tanya: 'Novel "Layar Terkembang" ditulis oleh...', opsi: ['Sutan Takdir Alisjahbana', 'Armijn Pane', 'Abdul Muis'], kunci: 0, bahas: 'Layar Terkembang (1936) karya Sutan Takdir Alisjahbana, novel Angkatan Pujangga Baru.' },
  { tanya: 'Novel "Bumi Manusia" ditulis oleh...', opsi: ['Ahmad Tohari', 'Pramoedya Ananta Toer', 'Andrea Hirata'], kunci: 1, bahas: 'Bumi Manusia adalah buku pertama Tetralogi Buru karya Pramoedya Ananta Toer.' },
  { tanya: 'Novel "Sitti Nurbaya: Kasih Tak Sampai" ditulis oleh...', opsi: ['Marah Rusli', 'Nur Sutan Iskandar', 'Hamka'], kunci: 0, bahas: 'Sitti Nurbaya (1922) karya Marah Rusli, novel Angkatan Balai Pustaka.' },
  { tanya: 'Novel "Ronggeng Dukuh Paruk" ditulis oleh...', opsi: ['Eka Kurniawan', 'Ahmad Tohari', 'Pramoedya Ananta Toer'], kunci: 1, bahas: 'Ronggeng Dukuh Paruk (1982) karya Ahmad Tohari, kisah penari ronggeng Srintuk di Dukuh Paruk.' },
  { tanya: 'Novel "Laskar Pelangi" ditulis oleh...', opsi: ['Andrea Hirata', 'Hamka', 'Chairil Anwar'], kunci: 0, bahas: 'Laskar Pelangi (2005) karya Andrea Hirata, kisah sepuluh anak Belitung.' },
  { tanya: 'Novel "Saman" ditulis oleh...', opsi: ['Ayu Utami', 'Nh. Dini', 'Dee Lestari'], kunci: 0, bahas: 'Saman (1998) karya Ayu Utami memenangkan Sayembara Roman Dewan Kesenian Jakarta.' },
  { tanya: 'Puisi "Aku" ("Aku ini binatang jalang...") ditulis penyair...', opsi: ['Sapardi Djoko Damono', 'W.S. Rendra', 'Chairil Anwar'], kunci: 2, bahas: 'Puisi "Aku" (1943) karya Chairil Anwar, pelopor Angkatan 45.' },
  { tanya: 'Puisi "Hujan Bulan Juni" ditulis penyair...', opsi: ['Sapardi Djoko Damono', 'Taufiq Ismail', 'Amir Hamzah'], kunci: 0, bahas: 'Hujan Bulan Juni karya Sapardi Djoko Damono, terkenal dengan larik "tak ada yang lebih ayu dari ini".' },
  { tanya: 'Karya "Orang-orang Blitar" ditulis...', opsi: ['W.S. Rendra', 'Sapardi Djoko Damono', 'Chairil Anwar'], kunci: 0, bahas: 'Orang-orang Blitar adalah sketsa puisi karya W.S. Rendra tentang Bung Karno.' },
  { tanya: 'Novel "Belenggu" ditulis oleh...', opsi: ['Sutan Takdir Alisjahbana', 'Armijn Pane', 'Marah Rusli'], kunci: 1, bahas: 'Belenggu (1940) karya Armijn Pane, dianggap novel psikologis pertama Indonesia.' },
  { tanya: 'Novel "Salah Asuhan" ditulis oleh...', opsi: ['Abdul Muis', 'Armijn Pane', 'Nur Sutan Iskandar'], kunci: 0, bahas: 'Salah Asuhan (1928) karya Abdul Muis, mengangkat konflik kultural Hanafi-Hayati.' },
  { tanya: 'Novel "Negeri 5 Menara" ditulis oleh...', opsi: ['Ahmad Fuadi', 'Andrea Hirata', 'Habiburrahman El Shirazy'], kunci: 0, bahas: 'Negeri 5 Menara (2009) karya Ahmad Fuadi, kisah santri pesantren Manahijul Huda.' },
  { tanya: 'Novel "Ayat-Ayat Cinta" ditulis oleh...', opsi: ['Asma Nadia', 'Tere Liye', 'Habiburrahman El Shirazy'], kunci: 2, bahas: 'Ayat-Ayat Cinta (2004) karya Habiburrahman El Shirazy (Kang Abik).' },
  { tanya: 'Novel "Cantik Itu Luka" ditulis oleh...', opsi: ['Eka Kurniawan', 'Ahmad Fuadi', 'Ayu Utami'], kunci: 0, bahas: 'Cantik Itu Luka (2002) karya Eka Kurniawan, novel debut tentang Halimunda.' },
  { tanya: 'Novel "Laut Bercerita" ditulis oleh...', opsi: ['Leila S. Chudori', 'Pramoedya Ananta Toer', 'Ayu Utami'], kunci: 0, bahas: 'Laut Bercerita (2017) karya Leila S. Chudori, kisah Biru Laut dan kawan-kawan aktivis 1998.' },
  { tanya: 'Novel "Sang Pemimpi" ditulis oleh...', opsi: ['Ahmad Fuadi', 'Andrea Hirata', 'Tere Liye'], kunci: 1, bahas: 'Sang Pemimpi (2006) adalah kelanjutan Laskar Pelangi karya Andrea Hirata.' },
  { tanya: 'Novel "Perburuan" pemenang kontes roman BMKN 1949 ditulis oleh...', opsi: ['Mochtar Lubis', 'Abdul Muis', 'Pramoedya Ananta Toer'], kunci: 2, bahas: 'Perburuan adalah novel perdana Pramoedya Ananta Toer, pemenang Kontes Roman BMKN 1949.' },
  { tanya: 'Novel sejarah "Arok-Dedes" ditulis oleh...', opsi: ['Sutan Takdir Alisjahbana', 'Nur Sutan Iskandar', 'Hamka'], kunci: 0, bahas: 'Arok-Dedes (1934) adalah novel sejarah karya Sutan Takdir Alisjahbana.' },
  { tanya: 'Puisi "Padamu Jua" ditulis penyair...', opsi: ['Amir Hamzah', 'Chairil Anwar', 'Sapardi Djoko Damono'], kunci: 0, bahas: 'Padamu Jua karya Amir Hamzah dari kumpulan Nyanyi Sunyi (1937).' },
  { tanya: 'Novel "Ranah 3 Warna" ditulis oleh...', opsi: ['Tere Liye', 'Andrea Hirata', 'Ahmad Fuadi'], kunci: 2, bahas: 'Ranah 3 Warna (2011) karya Ahmad Fuadi, kelanjutan Negeri 5 Menara.' },
  { tanya: 'Arti peribahasa "seperti kacang lupa kulitnya" adalah...', opsi: ['suka lupa membalas budi', 'melupakan asal, sumber, dan teman', 'pekerjaan yang gagal di akhir'], kunci: 1, bahas: 'Kacang lupa kulitnya: melupakan asal, sumber, dan teman.' },
  { tanya: 'Orang yang disebut "panjang tangan" berarti...', opsi: ['rajin bekerja', 'suka menolong', 'suka mengambil barang yang bukan haknya'], kunci: 2, bahas: 'Panjang tangan: suka mengambil (mencuri) barang orang lain.' },
  { tanya: 'Arti ungkapan "buah tangan" adalah...', opsi: ['oleh-oleh', 'hasil panen', 'tanda pamit'], kunci: 0, bahas: 'Buah tangan: oleh-oleh, pemberian dari orang yang datang berkunjung.' },
  { tanya: 'Ungkapan "tumbuh seperti cendawan" berarti...', opsi: ['tumbuh dengan pelan dan kuat', 'muncul terlalu banyak sekaligus dengan cepat', 'berkembang di tempat tersembunyi'], kunci: 1, bahas: 'Tumbuh seperti cendawan: muncul terlalu banyak sekaligus dengan cepat.' },
  { tanya: 'Penyair yang menyebut dirinya "binatang jalang" dalam puisinya adalah...', opsi: ['W.S. Rendra', 'Chairil Anwar', 'Rivai Apin'], kunci: 1, bahas: 'Chairil Anwar — "Aku ini binatang jalang dari kumpulannya terbuang".' },
];

/** @type {Map<string, { soal: SoalSastra[], idx: number, benar: number, salah: number, expiresAt: number }>} */
const sastraSesi = new Map();

function ambilSastraSesi(chatId, now = Date.now()) {
  const key = String(chatId ?? '');
  const state = sastraSesi.get(key);
  if (!state) return null;
  if (now >= state.expiresAt) {
    sastraSesi.delete(key);
    return null;
  }
  return state;
}

function tampilSastra(state) {
  const soal = state.soal[state.idx];
  return { nomor: state.idx + 1, total: state.soal.length, tanya: soal.tanya, opsi: [...soal.opsi] };
}

/**
 * Mulai ronde kuis sastra Indonesia (default 5 soal A-C, TTL 10 menit).
 * Melempar Error bila masih ada ronde berjalan di chat itu.
 * @param {string} chatId
 * @param {{ jumlah?: number, rand?: () => number, now?: number }} [opts]
 * @returns {TampilSastra}
 */
export function sastraMulai(chatId, { jumlah = 5, rand = Math.random, now = Date.now() } = {}) {
  const key = String(chatId ?? '');
  const aktif = ambilSastraSesi(key, now);
  if (aktif) {
    throw new Error(`Masih ada kuis sastra berjalan (soal ${aktif.idx + 1}/${aktif.soal.length}). Ketik .sastra batal dulu.`);
  }
  angkaInt(jumlah, `Jumlah soal harus angka 1-${SASTRA_SOAL.length}.`, 1, SASTRA_SOAL.length);
  const state = {
    soal: acakUrutan(SASTRA_SOAL, rand).slice(0, jumlah).map(salin),
    idx: 0, benar: 0, salah: 0, expiresAt: Number(now) + SASTRA_TTL,
  };
  sastraSesi.set(key, state);
  return tampilSastra(state);
}

/**
 * Jawab soal kuis sastra aktif dengan huruf A-C, angka 1-3, atau teks opsi.
 * Return null bila tidak ada sesi, { error } bila pilihan tak dikenal.
 * @param {string} chatId
 * @param {string|number} pilihan
 * @returns {HasilSastra|{ error: string }|null}
 */
export function sastraJawab(chatId, pilihan) {
  const key = String(chatId ?? '');
  const state = ambilSastraSesi(key);
  if (!state) return null;
  const raw = String(pilihan ?? '').trim();
  const kecil = raw.toLowerCase();
  let idxOpsi = /^[a-c]$/.test(kecil) ? kecil.charCodeAt(0) - 97 : /^[1-3]$/.test(kecil) ? Number(kecil) - 1 : -1;
  const soal = state.soal[state.idx];
  if (idxOpsi < 0) idxOpsi = raw ? soal.opsi.findIndex((o) => o === raw) : -1;
  if (idxOpsi < 0 || idxOpsi >= soal.opsi.length) {
    return { error: 'Pilihan tidak dikenali. Jawab dengan huruf A-C atau tulis jawabannya.' };
  }
  const benar = idxOpsi === soal.kunci;
  if (benar) state.benar += 1;
  else state.salah += 1;
  const total = state.soal.length;
  state.idx += 1;
  const hasil = /** @type {HasilSastra} */ ({
    nomor: state.idx, total, benar,
    jawabanBenar: soal.opsi[soal.kunci], jawabanUser: soal.opsi[idxOpsi],
    skor: { benar: state.benar, salah: state.salah }, sisa: total - state.idx,
    pembahasan: soal.bahas,
  });
  if (state.idx >= total) {
    sastraSesi.delete(key);
    hasil.selesai = true;
    hasil.pesan = `🏁 Kuis sastra selesai!\n◉ Skor: ${state.benar}/${total} (${Math.round((state.benar / total) * 100)}%)`;
  } else {
    hasil.berikutnya = tampilSastra(state);
  }
  return hasil;
}

/** Hentikan ronde kuis sastra chat; return true bila ada ronde yang dihapus. @param {string} chatId @returns {boolean} */
export function sastraBatal(chatId) {
  return sastraSesi.delete(String(chatId ?? ''));
}

/** Format soal sastra aktif untuk balasan chat. @param {TampilSastra} t @returns {string} */
export function formatSastraSoal(t) {
  const opsi = t.opsi.map((o, i) => `${'ABC'[i]}. ${o}`).join('\n');
  return `📚 *Kuis Sastra Indonesia* — Soal ${t.nomor}/${t.total}\n◉ ${t.tanya}\n${opsi}\n_Balas huruf A-C • .sastra batal untuk berhenti_`;
}
