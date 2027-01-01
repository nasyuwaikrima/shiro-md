// Fitur islami paket 3 (tanpa jaringan & tanpa dep baru): kuis tajwid & fiqih,
// tracker puasa sunnah/qadha, pembagian daging kurban, tata cara sholat
// sunnah, mahfudzot, dan makhraj hijaiyah. Tracker tersimpan di
// data/ibadah.json (JsonStore) namespaced `puasa:<userId>` — aman restart.
// Teks dari sumber umum (hisnul muslim, kitab tajwid & fiqih populer) —
// selalu sarankan rujuk ustadz/kitab untuk detail hukum.
// Dipakai command .islamkuis / .catatpuasa / .kurban / .sunnah / .mahfudzot /
// .makhraj.

import { randomUUID } from 'node:crypto';
import path from 'node:path';
import { DATA_DIR } from '../paths.js';
import { JsonStore } from '../infrastructure/storage/json-store.js';

const WIB_OFFSET_MS = 7 * 60 * 60_000;
const BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
const CATATAN_RUJUK = 'Rujuk ustadz/kitab untuk detail hukum & bacaan.';

function norm(v) { return String(v ?? '').toLowerCase().replace(/\s+/g, ' ').trim(); }
function bulat2(n) { return Math.round(n * 100) / 100; }

function wibTanggal(now = Date.now()) { const d = new Date(now + WIB_OFFSET_MS); return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`; }

function errorDaftar(label, kunci, pilihan) {
  return new Error(`${label} tidak dikenal: "${String(kunci ?? '')}". Pilihan: ${pilihan.join(', ')}.`);
}

// ---------- 1. Kuis tajwid & fiqih (#387) ----------

/** @typedef {'tajwid'|'fiqih'} KuisIslamKategori */

/**
 * @typedef {Object} SoalIslam
 * @property {string} tanya
 * @property {string[]} opsi 3-4 pilihan.
 * @property {string} kunci Jawaban benar, harus salah satu isi opsi.
 * @property {KuisIslamKategori} kategori
 */

/** Bank soal MCQ tajwid & fiqih (rujukan: kitab tajwid & fiqih populer). */
export const KUIS_ISLAM_BANK = /** @type {SoalIslam[]} */ ([
  { tanya: 'Nun mati atau tanwin bertemu huruf ba dihukum?', opsi: ['Iqlab', 'Idgham bilaghunnah', 'Izhar halqi', 'Ikhfa'], kunci: 'Iqlab', kategori: 'tajwid' },
  { tanya: 'Izhar halqi terjadi bila nun mati/tanwin bertemu huruf?', opsi: ['Hamzah dan ain', 'Lam dan ra', 'Ya dan nun', 'Ba dan mim'], kunci: 'Hamzah dan ain', kategori: 'tajwid' },
  { tanya: 'Huruf qalqalah adalah?', opsi: ['ق ط ب ج د (qaf, tha, ba, jim, dal)', 'ي ن م و (ya, nun, mim, waw)', 'ل ر (lam, ra)', 'ء ه ع ح غ خ'], kunci: 'ق ط ب ج د (qaf, tha, ba, jim, dal)', kategori: 'tajwid' },
  { tanya: 'Mad thabi\'i dibaca berapa harakat?', opsi: ['2 harakat', '4-5 harakat', '6 harakat', '1 harakat'], kunci: '2 harakat', kategori: 'tajwid' },
  { tanya: 'Mim mati bertemu mim dihukum?', opsi: ['Idgham syafawi berghunnah', 'Izhar syafawi', 'Iqlab', 'Idgham bilaghunnah'], kunci: 'Idgham syafawi berghunnah', kategori: 'tajwid' },
  { tanya: 'Jumlah huruf ikhfa (nun mati/tanwin) ada?', opsi: ['15 huruf', '6 huruf', '10 huruf', '5 huruf'], kunci: '15 huruf', kategori: 'tajwid' },
  { tanya: 'Lam ta\'rif (al): lam syamsiah dibaca?', opsi: ['Diidgham (menyatu) dengan huruf sesudahnya', 'Dibaca jelas (dharah)', 'Diganti mim', 'Dipanjangkan 6 harakat'], kunci: 'Diidgham (menyatu) dengan huruf sesudahnya', kategori: 'tajwid' },
  { tanya: 'Sifat bersama huruf shad, dhad, tha, dza?', opsi: ['Menebal (isti\'la/itbaq)', 'Menipis (istifal saja)', 'Dengung (ghunnah)', 'Bersiul (shafir)'], kunci: "Menebal (isti'la/itbaq)", kategori: 'tajwid' },
  { tanya: 'Tanda waqaf mim (م) di akhir ayat artinya?', opsi: ['Wajib berhenti', 'Boleh berhenti atau lanjut', 'Tidak boleh berhenti', 'Lebih utama lanjut'], kunci: 'Wajib berhenti', kategori: 'tajwid' },
  { tanya: 'Nun mati bertemu huruf ya dihukum?', opsi: ['Idgham bighunnah', 'Idgham bilaghunnah', 'Izhar halqi', 'Ikhfa'], kunci: 'Idgham bighunnah', kategori: 'tajwid' },
  { tanya: 'Tanda waqaf jā\'iz (ج) artinya?', opsi: ['Boleh berhenti atau lanjut', 'Wajib berhenti', 'Haram berhenti', 'Wajib lanjut'], kunci: 'Boleh berhenti atau lanjut', kategori: 'tajwid' },
  { tanya: 'Ghunnah pada idgham bighunnah dibaca?', opsi: ['2 harakat', 'Langsung tanpa dengung', '6 harakat', '4 harakat'], kunci: '2 harakat', kategori: 'tajwid' },
  { tanya: 'Jumlah rakaat sholat fardhu subuh?', opsi: ['2', '3', '4', '5'], kunci: '2', kategori: 'fiqih' },
  { tanya: 'Jumlah rakaat sholat fardhu maghrib?', opsi: ['3', '2', '4', '5'], kunci: '3', kategori: 'fiqih' },
  { tanya: 'Yang membatalkan wudhu adalah?', opsi: ['Tidur pulas', 'Menoleh ke belakang', 'Mendengar adzan', 'Tersenyum saat sholat'], kunci: 'Tidur pulas', kategori: 'fiqih' },
  { tanya: 'Nisab zakat emas adalah?', opsi: ['85 gram', '65 gram', '100 gram', '50 gram'], kunci: '85 gram', kategori: 'fiqih' },
  { tanya: 'Kadar zakat fitrah adalah?', opsi: ['2,5 kg makanan pokok', '1 kg beras', '5 kg beras', '2,5 gram emas'], kunci: '2,5 kg makanan pokok', kategori: 'fiqih' },
  { tanya: 'Lempar jumrah dilakukan di?', opsi: ['Mina', 'Arafah', 'Muzdalifah', 'Marwah'], kunci: 'Mina', kategori: 'fiqih' },
  { tanya: 'Wuquf di Arafah dilakukan tanggal?', opsi: ['9 Dzulhijjah', '10 Dzulhijjah', '8 Dzulhijjah', '7 Dzulhijjah'], kunci: '9 Dzulhijjah', kategori: 'fiqih' },
  { tanya: 'Sujud syukur disunnahkan saat?', opsi: ['Menerima nikmat/kabar gembira', 'Sakit', 'Sebelum makan', 'Setelah sholat subuh'], kunci: 'Menerima nikmat/kabar gembira', kategori: 'fiqih' },
  { tanya: 'Hukum puasa Ramadhan?', opsi: ['Wajib', 'Sunnah', 'Mubah', 'Makruh'], kunci: 'Wajib', kategori: 'fiqih' },
  { tanya: 'Arah kiblat umat Islam adalah?', opsi: ["Ka'bah di Makkah", 'Masjid Nabawi', 'Baitul Maqdis', 'Bukit Shafa'], kunci: "Ka'bah di Makkah", kategori: 'fiqih' },
  { tanya: 'Mandi wajib (junub) dilakukan setelah?', opsi: ['Keluar mani/hadas besar', 'Muntah', 'Tertidur siang', 'Menyentuh ka\'bah'], kunci: 'Keluar mani/hadas besar', kategori: 'fiqih' },
  { tanya: 'Membayar zakat fitrah sebelum sholat Ied termasuk?', opsi: ['Waktu yang disunnahkan', 'Sunnah zakat mal', 'Tidak sah', 'Puasa qadha'], kunci: 'Waktu yang disunnahkan', kategori: 'fiqih' },
]);

export const ISLAM_KUIS_JUMLAH_DEFAULT = 5;
export const ISLAM_KUIS_JUMLAH_MAX = 20;
export const ISLAM_KUIS_TTL = 10 * 60_000;
const ISLAM_KUIS_HURUF = ['A', 'B', 'C', 'D'];

const LABEL_KUIS = { tajwid: 'Tajwid', fiqih: 'Fiqih', campur: 'Campuran' };

/**
 * @typedef {Object} IslamKuisState
 * @property {string} chat
 * @property {'campur'|KuisIslamKategori} kategori
 * @property {SoalIslam[]} soal
 * @property {number} idx
 * @property {number} benar
 * @property {number} salah
 * @property {Record<string, { benar: number, total: number }>} perKategori
 * @property {number} expiresAt
 */

/** @type {Map<string, IslamKuisState>} */
const sesiKuisIslam = new Map();

function acakUrutan(arr, rand) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

function sesiAktif(chatId, now = Date.now()) {
  const s = sesiKuisIslam.get(chatId);
  if (s && now > s.expiresAt) sesiKuisIslam.delete(chatId);
  return s && now <= s.expiresAt ? s : null;
}

function soalTampilan(s) {
  const soal = s.soal[s.idx];
  return { kategori: soal.kategori, nomor: s.idx + 1, total: s.soal.length, tanya: soal.tanya, opsi: soal.opsi };
}


/**
 * Mulai ronde kuis Islam (tajwid/fiqih) untuk satu chat; tanpa kategori = campur.
 * @param {string} chatId
 * @param {{ kategori?: 'tajwid'|'fiqih'|'', jumlah?: number, rand?: () => number, now?: number }} [opts]
 * @returns {{ kategori: KuisIslamKategori, nomor: number, total: number, tanya: string, opsi: string[] }}
 */
export function islamKuis(chatId, { kategori = '', jumlah = ISLAM_KUIS_JUMLAH_DEFAULT, rand = Math.random, now = Date.now() } = {}) {
  const aktif = sesiAktif(chatId, now);
  if (aktif) {
    throw new Error(`Masih ada kuis Islam berjalan (soal ${aktif.idx + 1}/${aktif.soal.length}). Ketik .islamkuis batal dulu.`);
  }
  const q = norm(kategori);
  if (q && q !== 'tajwid' && q !== 'fiqih') throw errorDaftar('Kategori kuis', kategori, ['tajwid', 'fiqih']);
  const pool = q ? KUIS_ISLAM_BANK.filter((s) => s.kategori === q) : KUIS_ISLAM_BANK;
  const n = Math.round(Number(jumlah ?? ISLAM_KUIS_JUMLAH_DEFAULT));
  if (!Number.isFinite(n) || n < 1) throw new Error('Jumlah soal harus angka 1-20.');
  if (n > ISLAM_KUIS_JUMLAH_MAX) throw new Error(`Jumlah soal maksimal ${ISLAM_KUIS_JUMLAH_MAX}.`);
  if (n > pool.length) throw new Error(`Jumlah soal melebihi bank (maksimal ${pool.length} soal ${q || 'campuran'}).`);
  /** @type {IslamKuisState} */
  const state = {
    chat: chatId,
    kategori: /** @type {'campur'|KuisIslamKategori} */ (q || 'campur'),
    soal: acakUrutan(pool, rand).slice(0, n),
    idx: 0,
    benar: 0,
    salah: 0,
    perKategori: { tajwid: { benar: 0, total: 0 }, fiqih: { benar: 0, total: 0 } },
    expiresAt: now + ISLAM_KUIS_TTL,
  };
  for (const s of state.soal) state.perKategori[s.kategori].total += 1;
  sesiKuisIslam.set(chatId, state);
  return soalTampilan(state);
}

/**
 * Jawab soal aktif dengan huruf (A-D), angka (1-4), atau teks jawaban.
 * Angka diprioritaskan sebagai nomor opsi — kunci berupa digit ('2'/'3')
 * harus dijawab lewat huruf. Return null bila tidak ada ronde, { error }
 * bila pilihan tak dikenal, selain itu hasil penilaian + soal berikut /
 * ringkasan akhir per kategori.
 * @param {string} chatId
 * @param {string|number} pilihan
 */
export function islamKuisJawab(chatId, pilihan) {
  const s = sesiAktif(chatId);
  if (!s) return null;
  const soal = s.soal[s.idx];
  const raw = String(pilihan ?? '').trim();
  let idx = -1;
  if (/^[a-d]$/i.test(raw)) idx = ISLAM_KUIS_HURUF.indexOf(raw.toUpperCase());
  else if (/^[1-4]$/.test(raw)) idx = Number(raw) - 1;
  else idx = soal.opsi.findIndex((o) => norm(o) === norm(raw));
  if (idx < 0 || idx >= soal.opsi.length) {
    const pilih = ISLAM_KUIS_HURUF.slice(0, soal.opsi.length).join('-');
    return { error: `Jawaban tidak dikenal: "${raw}". Pilih huruf ${pilih}.` };
  }
  const jawabanUser = soal.opsi[idx];
  const benar = jawabanUser === soal.kunci;
  if (benar) {
    s.benar += 1;
    s.perKategori[soal.kategori].benar += 1;
  } else {
    s.salah += 1;
  }
  const total = s.soal.length;
  const hasil = {
    benar,
    jawabanUser,
    jawabanBenar: soal.kunci,
    kategori: soal.kategori,
    skor: { benar: s.benar, salah: s.salah },
    nomor: s.idx + 1,
    total,
    sisa: total - s.idx - 1,
  };
  s.idx += 1;
  if (s.idx < total) {
    hasil.berikut = soalTampilan(s);
  } else {
    sesiKuisIslam.delete(chatId);
    hasil.selesai = true;
    const perKat = /** @type {Array<{ kategori: string, benar: number, total: number }>} */ (
      Object.entries(s.perKategori).map(([k, v]) => ({ kategori: k, ...v })).filter((v) => v.total > 0)
    );
    hasil.skorKategori = perKat;
    hasil.pesan = [
      `🏁 Kuis Islam (${LABEL_KUIS[s.kategori]}) selesai!`,
      `Skor: ${s.benar}/${total} (${Math.round((s.benar / total) * 100)}%)`,
      ...perKat.map((v) => `◉ ${LABEL_KUIS[v.kategori] ?? v.kategori}: ${v.benar}/${v.total} benar`),
    ].join('\n');
  }
  return hasil;
}

/** Hentikan ronde kuis Islam chat; true bila memang ada ronde yang dihapus. */
export function islamKuisBatal(chatId) {
  const ada = sesiKuisIslam.has(chatId);
  sesiKuisIslam.delete(chatId);
  return ada;
}

/**
 * @param {{ kategori: string, nomor: number, total: number, tanya: string, opsi: string[] } | null} tampilan
 * @returns {string}
 */
export function formatIslamKuis(tampilan) {
  if (!tampilan) return '';
  const opsi = tampilan.opsi.map((o, i) => `\n◉ ${ISLAM_KUIS_HURUF[i]}. ${o}`).join('');
  return `🟢 *Kuis Islam — ${LABEL_KUIS[tampilan.kategori] ?? tampilan.kategori}*\nSoal ${tampilan.nomor}/${tampilan.total}:\n${tampilan.tanya}${opsi}\nBalas dengan huruf jawaban, mis. .islamkuisjawab A`;
}

/**
 * @param {{ error?: string, benar?: boolean, jawabanBenar?: string, skor?: { benar: number, salah: number }, nomor?: number, total?: number, sisa?: number, selesai?: boolean, pesan?: string } | null} hasil
 * @returns {string}
 */
export function formatIslamKuisHasil(hasil) {
  if (!hasil) return '';
  if (hasil.error) return `❌ ${hasil.error}`;
  if (hasil.selesai) return `${hasil.pesan}\n◉ ${CATATAN_RUJUK}`;
  return [
    `${hasil.benar ? '✅ Benar!' : '❌ Salah.'} Jawaban: ${hasil.jawabanBenar}`,
    `◉ Skor sementara: ${hasil.skor?.benar ?? 0} benar / ${hasil.skor?.salah ?? 0} salah (soal ${hasil.nomor}/${hasil.total})`,
    `◉ Sisa soal: ${hasil.sisa}`,
  ].join('\n');
}

// ---------- 2. Tracker puasa sunnah & qadha (#388) ----------

const store = new JsonStore({ file: path.join(DATA_DIR, 'ibadah.json') });
const db = store.load();
const save = () => store.write(db);

function puasaUser(userId) {
  const key = `puasa:${userId}`;
  if (!db[key] || typeof db[key] !== 'object' || Array.isArray(db[key])) db[key] = { entri: [] };
  if (!Array.isArray(db[key].entri)) db[key].entri = [];
  return db[key];
}

/**
 * Catat puasa sunnah/qadha satu tanggal (dobel tanggal sama per jenis ditolak).
 * @param {string} userId
 * @param {{ jenis?: 'sunnah'|'qadha', tanggal?: string, keterangan?: string }} [opts]
 * @returns {{ id: string, jenis: 'sunnah'|'qadha', tanggal: string, keterangan: string, catat: string }}
 */
export function puasaCatat(userId, { jenis = 'sunnah', tanggal, keterangan = '' } = {}) {
  if (!String(userId ?? '').trim()) throw new Error('UserId wajib diisi.');
  const j = norm(jenis);
  if (j !== 'sunnah' && j !== 'qadha') throw new Error('Jenis puasa harus sunnah atau qadha.');
  const tgl = String(tanggal ?? '').trim() || wibTanggal();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(tgl)) throw new Error('Tanggal harus format YYYY-MM-DD.');
  const [y, m, d] = tgl.split('-').map(Number);
  const sah = new Date(Date.UTC(y, m - 1, d));
  if (sah.getUTCMonth() !== m - 1 || sah.getUTCDate() !== d) throw new Error(`Tanggal tidak sah: ${tgl}.`);
  const ket = String(keterangan ?? '').trim();
  if (ket.length > 100) throw new Error('Keterangan maksimal 100 karakter.');
  const u = puasaUser(userId);
  if (u.entri.some((e) => e.jenis === j && e.tanggal === tgl)) {
    throw new Error(`Puasa ${j} tanggal ${tgl} sudah dicatat.`);
  }
  const entri = { id: `p-${randomUUID().slice(0, 6)}`, jenis: /** @type {'sunnah'|'qadha'} */ (j), tanggal: tgl, keterangan: ket, catat: new Date().toISOString() };
  u.entri.push(entri);
  save();
  return entri;
}

/**
 * Rekap puasa per bulan dalam satu tahun + total; sisaQadha muncul bila
 * totalQadhaWajib diisi (dihitung dari seluruh catatan qadha, bukan satu tahun).
 * @param {string} userId
 * @param {{ tahun?: number, totalQadhaWajib?: number }} [opts]
 */
export function puasaRekap(userId, { tahun, totalQadhaWajib } = {}) {
  const u = puasaUser(userId);
  const t = Math.round(Number(tahun ?? new Date(Date.now() + WIB_OFFSET_MS).getUTCFullYear()));
  if (!Number.isFinite(t) || t < 1900 || t > 2100) throw new Error('Tahun harus angka 1900-2100.');
  const entri = u.entri.filter((e) => String(e.tanggal ?? '').startsWith(`${t}-`)).sort((a, b) => String(a.tanggal).localeCompare(String(b.tanggal)));
  const perBulan = BULAN.map((nama, i) => ({ bulan: i + 1, nama, sunnah: 0, qadha: 0 }));
  for (const e of entri) {
    const bulan = Number(String(e.tanggal).slice(5, 7)) - 1;
    if (perBulan[bulan] && (e.jenis === 'sunnah' || e.jenis === 'qadha')) perBulan[bulan][e.jenis] += 1;
  }
  const rekap = {
    userId,
    tahun: t,
    perBulan,
    totalSunnah: entri.filter((e) => e.jenis === 'sunnah').length,
    totalQadha: entri.filter((e) => e.jenis === 'qadha').length,
    totalQadhaSemua: u.entri.filter((e) => e.jenis === 'qadha').length,
    entri,
  };
  if (totalQadhaWajib !== undefined) {
    rekap.sisaQadha = Math.max(0, Math.round(Number(totalQadhaWajib)) - rekap.totalQadhaSemua);
  }
  return rekap;
}

/**
 * Hapus satu catatan puasa by id atau nomor urut (tanggal terlama = 1).
 * @param {string} userId
 * @param {string|number} ref
 * @returns {boolean}
 */
export function puasaHapus(userId, ref) {
  const u = puasaUser(userId);
  const raw = String(ref ?? '').trim();
  if (!raw) return false;
  let idx = u.entri.findIndex((e) => e.id === raw);
  if (idx < 0 && /^\d+$/.test(raw)) {
    const n = Number(raw);
    if (n >= 1 && n <= u.entri.length) idx = n - 1;
  }
  if (idx < 0) return false;
  u.entri.splice(idx, 1);
  save();
  return true;
}

/**
 * @param {{ tahun: number, perBulan: Array<{ nama: string, sunnah: number, qadha: number }>, totalSunnah: number, totalQadha: number, sisaQadha?: number } | null} rekap
 * @returns {string}
 */
export function formatPuasaRekap(rekap) {
  if (!rekap) return '';
  const bulan = rekap.perBulan.map((b) => `\n◉ ${b.nama.slice(0, 3)}: sunnah ${b.sunnah} · qadha ${b.qadha}`).join('');
  let out = `🌙 *Rekap Puasa ${rekap.tahun}*${bulan}\n◉ Total sunnah : ${rekap.totalSunnah}\n◉ Total qadha : ${rekap.totalQadha}`;
  if (rekap.sisaQadha !== undefined) out += `\n◉ Sisa qadha wajib: ${rekap.sisaQadha}`;
  return `${out}\n◉ ${CATATAN_RUJUK}`;
}

// ---------- 3. Pembagian daging kurban (#389) ----------

export const KURBAN_BAGIAN_SAPI = 7;

/**
 * Hitung pembagian daging kurban sesuai rasio syariat: kambing 1 = satu
 * keluarga, sapi per ekor 7 bagian; ideal 1/3 pemilik, 1/3 kerabat, 1/3 fakir miskin.
 * @param {{ beratKg?: number, jumlahSapi?: number, pembagian?: 'sapi'|'kambing' }} [opts]
 */
export function kurbanBagi({ beratKg, jumlahSapi = 1, pembagian = 'sapi' } = {}) {
  const berat = Number(beratKg);
  if (!Number.isFinite(berat) || berat < 10 || berat > 1000) {
    throw new Error('Berat karkas harus angka 10-1000 kg.');
  }
  const jenis = norm(pembagian);
  if (jenis !== 'sapi' && jenis !== 'kambing') throw errorDaftar('Jenis kurban', pembagian, ['sapi', 'kambing']);
  if (jenis === 'kambing') {
    return {
      jenis: 'kambing',
      jumlahEkor: 1,
      totalKg: bulat2(berat),
      totalBagian: 1,
      bagianKg: bulat2(berat),
      pembagianIdeal: { pemilik: bulat2(berat / 3), kerabat: bulat2(berat / 3), fakirMiskin: bulat2(berat / 3) },
      catatan: 'Kambing 1 ekor cukup untuk satu keluarga; bila ingin dibagi ikuti proporsi sepertiga. Rujuk ustadz untuk kasus khusus.',
    };
  }
  const n = Math.round(Number(jumlahSapi));
  if (!Number.isFinite(n) || n < 1 || n > 100) throw new Error('Jumlah sapi harus angka 1-100 ekor.');
  const totalKg = berat * n;
  const totalBagian = n * KURBAN_BAGIAN_SAPI;
  return {
    jenis: 'sapi',
    jumlahEkor: n,
    totalKg: bulat2(totalKg),
    totalBagian,
    bagianKg: bulat2(totalKg / totalBagian),
    pembagianIdeal: { pemilik: bulat2(totalKg / 3), kerabat: bulat2(totalKg / 3), fakirMiskin: bulat2(totalKg / 3) },
    catatan: `Sapi 1 ekor = ${KURBAN_BAGIAN_SAPI} bagian peserta; anjuran syariat 1/3 pemilik & keluarga, 1/3 kerabat/tetangga, 1/3 fakir miskin.`,
  };
}

/**
 * @param {{ jenis: string, jumlahEkor: number, totalKg: number, totalBagian: number, bagianKg: number, pembagianIdeal: { pemilik: number, kerabat: number, fakirMiskin: number }, catatan: string } | null} hasil
 * @returns {string}
 */
export function formatKurbanBagi(hasil) {
  if (!hasil) return '';
  return [
    `🕋 *Pembagian Daging Kurban (${hasil.jenis})*`,
    `◉ Total daging : ${hasil.totalKg} kg (${hasil.jumlahEkor} ekor)`,
    hasil.jenis === 'sapi'
      ? `◉ Bagian : ${hasil.totalBagian} bagian × ${hasil.bagianKg} kg`
      : `◉ Bagian : 1 keluarga (${hasil.bagianKg} kg utuh)`,
    `◉ Ideal pemilik & keluarga : ${hasil.pembagianIdeal.pemilik} kg`,
    `◉ Ideal kerabat/tetangga : ${hasil.pembagianIdeal.kerabat} kg`,
    `◉ Ideal fakir miskin : ${hasil.pembagianIdeal.fakirMiskin} kg`,
    `◉ ${hasil.catatan}`,
  ].join('\n');
}

// ---------- 4. Tata cara sholat sunnah (#390) ----------

/** @typedef {{ nama: string, jumlahRakaat: string, waktu: string, niat: string, keutamaan: string, doa?: string }} SunnahEntry */

/** Bank sholat sunnah populer (niat latin ringkas; rujuk kitab untuk bacaan penuh). */
export const SUNNAH_BANK = /** @type {SunnahEntry[]} */ ([
  { nama: 'Dhuha', jumlahRakaat: '2-8 (genap, dua-dua salam)', waktu: 'Setelah matahari terbit (±20 menit) sampai sebelum dzuhur', niat: "uṣallī sunnatadh-ḍuḥā rak'ataini lillāhi ta'ālā", keutamaan: 'Sunnah orang awwabin; diiringi sedekah pada tiap sendi pagi (HR. Muslim).' },
  { nama: 'Tahajud', jumlahRakaat: '2 (boleh ditambah genap)', waktu: 'Setelah bangun tidur malam, paling utama sepertiga terakhir', niat: "uṣallī sunnatat-tahajjudi rak'ataini lillāhi ta'ālā", keutamaan: 'Sholat sunnah paling utama; doa di sepertiga malam terakhir dikabulkan (HR. Bukhari & Muslim).' },
  { nama: 'Witir', jumlahRakaat: '1, 3, atau 5 (ganjil)', waktu: 'Setelah isya sampai sebelum subuh; paling utama akhir malam', niat: "uṣallī sunnatal-witri tsalāṡa rakaātin lillāhi ta'ālā", keutamaan: 'Sunnah muakkadah penutup sholat malam (HR. Bukhari & Muslim).' },
  { nama: 'Hajat', jumlahRakaat: '2', waktu: 'Kapan saja di luar waktu terlarang, saat ada kebutuhan penting', niat: "uṣallī sunnal-ḥājati rak'ataini lillāhi ta'ālā", keutamaan: 'Praktik memohon kebutuhan lalu berdoa; redaksi rakaatnya berbeda pendapat — rujuk ustadz.' },
  { nama: 'Istikharah', jumlahRakaat: '2', waktu: 'Kapan saja di luar waktu terlarang, sebelum mengambil keputusan', niat: "uṣallī sunnatal-istikārati rak'ataini lillāhi ta'ālā", keutamaan: 'Meminta Allah memilihkan yang terbaik (HR. Bukhari).', doa: "allāhumma innī astakhīruka bi'ilmika wa astaqdiruka biqudratik — Ya Allah, aku meminta pilihan-Mu dengan ilmu-Mu dan kekuatan-Mu; mudahkanlah bila ini baik bagiku, dan palingkangkan bila buruk." },
  { nama: 'Rawatib', jumlahRakaat: '12 (2 rakaat per waktu)', waktu: "Mengiringi 5 waktu: 2 sebelum subuh, 2 sebelum & 2 sesudah zuhur, 2 sebelum asar, 2 sesudah maghrib, 2 sebelum isya", niat: "uṣallī sunnar-rawātibi rak'ataini lillāhi ta'ālā", keutamaan: '12 rakaat sehari dirumahkan rumah di surga (HR. Muslim).' },
  { nama: 'Tarawih', jumlahRakaat: '8 atau 20 (dua-dua salam)', waktu: 'Malam bulan Ramadhan, setelah isya sebelum witir', niat: "uṣallī sunnatat-tarāwiḥi rak'ataini lillāhi ta'ālā", keutamaan: 'Sunnah muakkadah khusus Ramadhan; 8 atau 20 rakaat sesuai amalan masyarakat — saling menghormati.' },
  { nama: 'Awwabin', jumlahRakaat: '6 (dua-dua salam)', waktu: 'Antara maghrib dan isya', niat: "uṣallī sunnal-awwābīni sitta rakaātin lillāhi ta'ālā", keutamaan: '6 rakaat setelah maghrib disebut sholat awwabin (HR. Muslim).' },
  { nama: 'Tasbih', jumlahRakaat: '2 (atau 4)', waktu: 'Kapan saja di luar waktu terlarang', niat: "uṣallī sunnatat-tasbīḥi rak'ataini lillāhi ta'ālā", keutamaan: 'Berisi 75x tasbih per rakaat: subhanallah, walhamdulillah, wala ilaha illallah, wallahu akbar (HR. Ibnu Majah).' },
  { nama: 'Tawbah', jumlahRakaat: '2', waktu: 'Kapan saja di luar waktu terlarang, setelah beristighfar', niat: "uṣallī sunnatat-taubati rak'ataini lillāhi ta'ālā", keutamaan: 'Praktik sholat tobat populer; dalil langsungnya dinilai lemah sebagian ulama — rujuk ustadz.' },
  { nama: 'Tahiyatul Masjid', jumlahRakaat: '2', waktu: 'Saat masuk masjid sebelum duduk', niat: "uṣallī sunnatat-taḥiyyatil-masjidi rak'ataini lillāhi ta'ālā", keutamaan: 'Jangan duduk sebelum sholat 2 rakaat (HR. Bukhari & Muslim).' },
  { nama: 'Gerhana (Kusuf)', jumlahRakaat: '2 (panjang, tanpa azan)', waktu: 'Saat gerhana matahari terjadi', niat: "uṣallī sunnal-kusūfi rak'ataini lillāhi ta'ālā", keutamaan: 'Sholat jamaah saat gerhana matahari (HR. Bukhari).' },
]);

const SUNNAH_ALIAS = {
  duha: 'dhuha',
  dhuha: 'dhuha',
  tahajud: 'tahajud',
  tahajjad: 'tahajud',
  witir: 'witir',
  witer: 'witir',
  istikhorah: 'istikharah',
  istikarah: 'istikharah',
  taraweh: 'tarawih',
  terawih: 'tarawih',
  awabin: 'awwabin',
  taubat: 'tawbah',
  tobat: 'tawbah',
  kusuf: 'gerhana (kusuf)',
  'tahiyatul masjid': 'tahiyatul masjid',
};

/**
 * Detail satu sholat sunnah (cari per nama/alias, case-insensitive).
 * @param {string} nama
 * @returns {SunnahEntry}
 */
export function sunnahCara(nama) {
  const q = norm(nama);
  const pilihan = SUNNAH_BANK.map((s) => s.nama);
  if (!q) throw errorDaftar('Nama sholat sunnah', nama, pilihan);
  const key = SUNNAH_ALIAS[q] ?? q;
  const ketemu = SUNNAH_BANK.find((s) => norm(s.nama) === key || norm(s.nama).includes(q));
  if (!ketemu) throw errorDaftar('Nama sholat sunnah', nama, pilihan);
  return ketemu;
}

/** Daftar nama sholat sunnah yang tersedia. @returns {string[]} */
export function sunnahList() {
  return SUNNAH_BANK.map((s) => s.nama);
}

/**
 * @param {SunnahEntry | null} e
 * @returns {string}
 */
export function formatSunnahCara(e) {
  if (!e) return '';
  let out = `🕌 *Sholat Sunnah ${e.nama}*\n◉ Rakaat : ${e.jumlahRakaat}\n◉ Waktu : ${e.waktu}\n◉ Niat (latin): ${e.niat}\n◉ Keutamaan: ${e.keutamaan}`;
  if (e.doa) out += `\n◉ Doa istikharah (ringkas): ${e.doa}`;
  return `${out}\n◉ ${CATATAN_RUJUK}`;
}

// ---------- 5. Mahfudzot & mutiara Arab (#391) ----------

/** @typedef {{ teksArab: string, latin: string, arti: string, sumber: string }} MahfudzotEntry */

/** Bank mahfudzot/hadis-atsar populer yang dirassakan (rujuk kitab aslinya). */
export const MAHFUDZOT = /** @type {MahfudzotEntry[]} */ ([
  { teksArab: 'إِنَّمَا الْأَعْمَالُ بِالنِّيَّاتِ', latin: "innamal-a'malu binniyyat", arti: 'Sesungguhnya setiap amal tergantung niatnya.', sumber: 'HR. Bukhari & Muslim (pembuka Shahih Bukhari)' },
  { teksArab: 'مَنْ دَلَّ عَلَى خَيْرٍ فَلَهُ مِثْلُ أَجْرِ فَاعِلِهِ', latin: "man dalla 'ala khairin falahu mitslu ajri fa'ilihi", arti: 'Siapa menunjukkan kebaikan, baginya pahala seperti pahala pelakunya.', sumber: 'HR. Muslim' },
  { teksArab: 'مَنْ كَانَ يُؤْمِنُ بِاللّٰهِ وَالْيَوْمِ الْآخِرِ فَلْيَقُلْ خَيْرًا أَوْ لِيَصْمُتْ', latin: "man kana yu'minu billahi wal-yaumil-akhir falyaqul khairan au liyashmat", arti: 'Siapa beriman kepada Allah dan hari akhir, hendaklah berkata baik atau diam.', sumber: 'HR. Bukhari & Muslim' },
  { teksArab: 'الدِّينُ النَّصِيحَةُ', latin: 'ad-diinu an-nashihah', arti: 'Agama (adalah) nasihat.', sumber: 'HR. Muslim' },
  { teksArab: 'الطُّهُورُ شَطْرُ الْإِيمَانِ', latin: 'ath-thuhuru syathrul-iman', arti: 'Suci adalah separuh iman.', sumber: 'HR. Muslim' },
  { teksArab: 'لَا يُؤْمِنُ أَحَدُكُمْ حَتَّى يُحِبَّ لِأَخِيهِ مَا يُحِبُّ لِنَفْسِهِ', latin: "la yu'minu ahadukum hatta yuhibba li akhihi ma yuhibbu li nafsihi", arti: 'Iman seseorang belum sempurna hingga ia mencintai saudaranya seperti mencintai dirinya.', sumber: 'HR. Bukhari & Muslim' },
  { teksArab: 'الْمُسْلِمُ مَنْ سَلِمَ الْمُسْلِمُونَ مِنْ لِسَانِهِ وَيَدِهِ', latin: 'al-muslimu man salimal-muslimuna min lisanihi wa yadihi', arti: 'Orang muslim adalah yang diselamatkan muslim lain dari lisannya dan tangannya.', sumber: 'HR. Bukhari & Muslim' },
  { teksArab: 'أَكْمَلُ الْمُؤْمِنِينَ إِيمَانًا أَحْسَنُهُمْ خُلُقًا', latin: 'akmamul-mu\'minina imanan ahsanuhum khuluqan', arti: 'Iman mukmin yang paling sempurna adalah yang paling baik akhlaknya.', sumber: 'HR. Tirmidzi' },
  { teksArab: 'الْكَلِمَةُ الطَّيِّبَةُ صَدَقَةٌ', latin: 'al-kalimatuth-thayyibatu shadaqah', arti: 'Perkataan yang baik adalah sedekah.', sumber: 'HR. Bukhari & Muslim' },
  { teksArab: 'مَنْ لَا يَرْحَمْ لَا يُرْحَمْ', latin: 'man la yarham la yurham', arti: 'Siapa tidak menyayangi, ia tidak akan disayangi.', sumber: 'HR. Bukhari & Muslim' },
  { teksArab: 'خَيْرُ النَّاسِ أَنْفَعُهُمْ لِلنَّاسِ', latin: 'khairun-nasi anfa\'uhum lin-nas', arti: 'Sebaik-baik manusia adalah yang paling bermanfaat bagi manusia lain.', sumber: 'HR. Ath-Thabarani (dinilai hasan)' },
  { teksArab: 'مَنْ غَشَّ فَلَيْسَ مِنِّي', latin: 'man ghassha falaisa minni', arti: 'Siapa menipu, ia bukan golonganku.', sumber: 'HR. Muslim' },
  { teksArab: 'اَلسَّفَرُ قِطْعَةٌ مِنَ الْعَذَابِ', latin: "as-safaru qith'atun minal-'adzab", arti: 'Bersafar adalah sebagian siksaan (yang mencegang ibadah).', sumber: 'HR. Bukhari & Muslim' },
  { teksArab: 'اُقْرَؤُا الْقُرْآنَ فَإِنَّهُ يَأْتِي يَوْمَ الْقِيَامَةِ شَفِيعًا لِأَصْحَابِهِ', latin: "iqra'ul-qur'ana fa innahu ya'ti yaumal-qiyamati syafi'an li ashhabihi", arti: 'Bacalah Al-Qur\'an; ia datang di hari kiamat sebagai pemberi syafaat bagi pemiliknya.', sumber: 'HR. Muslim' },
  { teksArab: 'مَنْ سَلَكَ طَرِيقًا يَطْلُبُ فِيهِ عِلْمًا سَلَكَ اللّٰهُ بِهِ طَرِيقًا إِلَى الْجَنَّةِ', latin: "man salaka thariqan yatlubu fihi 'ilman salakallahu bihi thariqan ilal-jannah", arti: 'Siapa menempuh jalan mencari ilmu, Allah mudahkan baginya jalan menuju surga.', sumber: 'HR. Muslim' },
  { teksArab: 'الْمُؤْمِنُ الْقَوِيُّ خَيْرٌ وَأَحَبُّ إِلَى اللّٰهِ مِنَ الْمُؤْمِنِ الضَّعِيفِ', latin: "al-mu'minul-qawiyyu khairun wa ahabbu ilallahi minal-mu'minidh-dha'if", arti: 'Mukmin yang kuat lebih baik dan lebih dicintai Allah daripada mukmin yang lemah.', sumber: 'HR. Muslim' },
]);

/**
 * Satu mahfudzot; tanpa nomor → acak.
 * @param {number} [nomor] 1-N
 * @returns {MahfudzotEntry}
 */
export function mahfudzot(nomor = Math.ceil(Math.random() * MAHFUDZOT.length)) {
  const n = Math.round(Number(nomor));
  if (!Number.isFinite(n) || n < 1 || n > MAHFUDZOT.length) {
    throw new Error(`Nomor mahfudzot harus 1-${MAHFUDZOT.length}, dapat: ${nomor}.`);
  }
  return MAHFUDZOT[n - 1];
}

/**
 * Mahfudzot acak.
 * @param {() => number} [rand]
 * @returns {MahfudzotEntry}
 */
export function mahfudzotAcak(rand = Math.random) {
  return MAHFUDZOT[Math.floor(rand() * MAHFUDZOT.length)] ?? MAHFUDZOT[MAHFUDZOT.length - 1];
}

/** Daftar mahfudzot (nomor, latin, sumber). @returns {string[]} */
export function mahfudzotList() { return MAHFUDZOT.map((m, i) => `${i + 1}. ${m.latin} — ${m.sumber}`); }

/**
 * @param {MahfudzotEntry | null} e
 * @returns {string}
 */
export function formatMahfudzot(e) {
  if (!e) return '';
  const idx = MAHFUDZOT.indexOf(e);
  const nomor = idx >= 0 ? ` #${idx + 1}` : '';
  return `📜 *Mahfudzot${nomor}*\n${e.teksArab}\n_${e.latin}_\nArtinya: ${e.arti}\n◉ Sumber: ${e.sumber}\n◉ ${CATATAN_RUJUK}`;
}

// ---------- 6. Hijaiyah & makhraj (#392) ----------

/** @typedef {'halqi'|'lisan'|'syafatan'|'nasal'} MakhrajKelompok */

/**
 * @typedef {Object} HijaiyahEntry
 * @property {string} arab Karakter Arab.
 * @property {string} nama Nama latin (ح dan ه sama-sama "ha"-gelar; bedakan via karakter Arab).
 * @property {string} makhraj Tempat keluar suara.
 * @property {string} sifat
 * @property {MakhrajKelompok} kelompok
 */

/** Bank 28+1 huruf hijaiyah: makhraj ringkas per kelompok (halqi/lisan/syafatan/nasal). */
export const HIJAIYAH_MAKHRAJ = /** @type {HijaiyahEntry[]} */ ([
  { arab: 'ء', nama: 'hamzah', makhraj: 'Paling dalam tenggorokan (aqshal halq)', sifat: 'Keras (syiddah), menggelepar', kelompok: 'halqi' },
  { arab: 'ا', nama: 'alif', makhraj: 'Paling dalam tenggorokan (aqshal halq)', sifat: 'Lembut, huruf mad', kelompok: 'halqi' },
  { arab: 'ب', nama: 'ba', makhraj: 'Dua bibir rapat lalu terbuka', sifat: 'Qalqalah', kelompok: 'syafatan' },
  { arab: 'ت', nama: 'ta', makhraj: 'Ujung lidah pada pangkal dua gigi seri atas', sifat: 'Tanpa suara (majhura)', kelompok: 'lisan' },
  { arab: 'ث', nama: 'tsa', makhraj: 'Ujung lidah di antara gigi seri atas-bawah', sifat: 'Tanpa suara, lidah keluar sedikit', kelompok: 'lisan' },
  { arab: 'ج', nama: 'jim', makhraj: 'Tengah lidah menyentuh langit-langit', sifat: 'Qalqalah', kelompok: 'lisan' },
  { arab: 'ح', nama: 'ha', makhraj: 'Tengah tenggorokan (wasathul halq)', sifat: 'Berasap (haqs), tanpa suara', kelompok: 'halqi' },
  { arab: 'خ', nama: 'kha', makhraj: 'Pangkal tenggorokan bagian atas', sifat: 'Berdesar, menebal', kelompok: 'halqi' },
  { arab: 'د', nama: 'dal', makhraj: 'Ujung lidah pada pangkal gigi seri atas', sifat: 'Qalqalah', kelompok: 'lisan' },
  { arab: 'ذ', nama: 'dzal', makhraj: 'Ujung lidah di antara gigi seri atas-bawah', sifat: 'Lidah keluar sedikit', kelompok: 'lisan' },
  { arab: 'ر', nama: 'ra', makhraj: 'Ujung lidah menempel gigi seri atas, sedikit menggulung', sifat: 'Menebal (tafkhim)', kelompok: 'lisan' },
  { arab: 'ز', nama: 'zai', makhraj: 'Ujung lidah dekat gigi seri bawah dengan celah', sifat: 'Bersiul (ash-shafir)', kelompok: 'lisan' },
  { arab: 'س', nama: 'sin', makhraj: 'Ujung lidah dekat gigi seri bawah', sifat: 'Bersiul (ash-shafir)', kelompok: 'lisan' },
  { arab: 'ش', nama: 'syin', makhraj: 'Tengah lidah melebar ke langit-langit', sifat: 'Menebal, lebar (tafsyisy)', kelompok: 'lisan' },
  { arab: 'ص', nama: 'shad', makhraj: 'Ujung lidah dekat gigi seri bawah, lidah menebal', sifat: 'Menebal + bersiul', kelompok: 'lisan' },
  { arab: 'ض', nama: 'dhod', makhraj: 'Sisi (pihak) lidah menyentuh geraham atas', sifat: 'Menebal', kelompok: 'lisan' },
  { arab: 'ط', nama: 'tha', makhraj: 'Ujung lidah pada pangkal gigi seri atas, tertekan', sifat: 'Qalqalah + menebal', kelompok: 'lisan' },
  { arab: 'ظ', nama: 'dza', makhraj: 'Ujung lidah di antara gigi seri, menebal', sifat: 'Menebal, lidah keluar', kelompok: 'lisan' },
  { arab: 'ع', nama: 'ain', makhraj: 'Tengah tenggorokan (wasathul halq)', sifat: 'Menggelepar (jawariyyah)', kelompok: 'halqi' },
  { arab: 'غ', nama: 'ghain', makhraj: 'Pangkal tenggorokan bagian atas', sifat: 'Berdesar + menggelepar', kelompok: 'halqi' },
  { arab: 'ف', nama: 'fa', makhraj: 'Bibir bawah menyentuh ujung gigi seri atas', sifat: 'Berasap (haqs)', kelompok: 'syafatan' },
  { arab: 'ق', nama: 'qaf', makhraj: 'Pangkal lidah menyentuh langit-langit paling belakang', sifat: 'Qalqalah + keras', kelompok: 'lisan' },
  { arab: 'ك', nama: 'kaf', makhraj: 'Pangkal lidah sedikit di depan makhraj qaf', sifat: 'Berasap (haqs)', kelompok: 'lisan' },
  { arab: 'ل', nama: 'lam', makhraj: 'Sisi (pihak) lidah menyentuh geraham atas', sifat: 'Menebal (tafkhim)', kelompok: 'lisan' },
  { arab: 'م', nama: 'mim', makhraj: 'Dua bibir rapat dengan aliran hidung', sifat: 'Ghunnah (dengung)', kelompok: 'syafatan' },
  { arab: 'ن', nama: 'nun', makhraj: 'Ujung lidah pada pangkal gigi seri atas, lewat hidung', sifat: 'Ghunnah (dengung)', kelompok: 'nasal' },
  { arab: 'و', nama: 'waw', makhraj: 'Dua bibir dibulatkan maju', sifat: 'Lembut, huruf mad', kelompok: 'syafatan' },
  { arab: 'ه', nama: 'ha-akhir', makhraj: 'Ujung tenggorokan (paling dekat dada)', sifat: 'Berasap, terbuka', kelompok: 'halqi' },
  { arab: 'ي', nama: 'ya', makhraj: 'Tengah lidah menyentuh langit-langit', sifat: 'Lembut, huruf mad', kelompok: 'lisan' },
]);

const MAKHRAJ_ALIAS = {
  hamza: 'hamzah',
  kho: 'kha',
  dzol: 'dzal',
  zal: 'dzal',
  za: 'zai',
  zay: 'zai',
  sy: 'syin',
  sad: 'shad',
  shod: 'shad',
  syad: 'shad',
  dhad: 'dhod',
  dod: 'dhod',
  tho: 'tha',
  dzha: 'dza',
  zoa: 'dza',
  ain: 'ain',
  ghoin: 'ghain',
  qof: 'qaf',
  wau: 'waw',
  'ha kecil': 'ha-akhir',
  'ha-kecil': 'ha-akhir',
};

const KELOMPOK_INFO = { halqi: 'Tenggorokan (halqi)', lisan: 'Lidah (lisan)', syafatan: 'Dua bibir (syafatani)', nasal: 'Dengung hidung (ghunnah)' };

/**
 * Info satu huruf hijaiyah; terima nama latin ("ba") atau karakter Arab ("ب").
 * @param {string} huruf
 * @returns {HijaiyahEntry}
 */
export function makhrajHuruf(huruf) {
  const raw = String(huruf ?? '').trim();
  const q = norm(raw);
  const target = MAKHRAJ_ALIAS[q] ?? q;
  const ketemu = HIJAIYAH_MAKHRAJ.find((e) => e.nama === target || e.arab === raw);
  if (!ketemu) {
    throw new Error(`Huruf hijaiyah tidak dikenal: "${raw}". Tulis nama latin (ba, qaf, ghain) atau karakter Arab (ب).`);
  }
  return ketemu;
}

/**
 * Daftar huruf satu kelompok makhraj; "nasal" = huruf berghunnah (mim & nun).
 * @param {string} kelompok
 * @returns {{ kelompok: MakhrajKelompok, keterangan: string, huruf: HijaiyahEntry[] }}
 */
export function makhrajKelompok(kelompok) {
  const k = norm(kelompok);
  const valid = /** @type {MakhrajKelompok[]} */ (Object.keys(KELOMPOK_INFO));
  if (!valid.includes(/** @type {MakhrajKelompok} */ (k))) throw errorDaftar('Kelompok makhraj', kelompok, valid);
  const huruf = k === 'nasal'
    ? HIJAIYAH_MAKHRAJ.filter((e) => e.sifat.toLowerCase().includes('ghunnah'))
    : HIJAIYAH_MAKHRAJ.filter((e) => e.kelompok === k);
  return { kelompok: /** @type {MakhrajKelompok} */ (k), keterangan: KELOMPOK_INFO[k], huruf };
}

/**
 * @param {HijaiyahEntry | null} e
 * @returns {string}
 */
export function formatMakhrajHuruf(e) {
  if (!e) return '';
  return `🔤 *Huruf ${e.arab} (${e.nama})*\n◉ Makhraj : ${e.makhraj}\n◉ Sifat : ${e.sifat}\n◉ Kelompok: ${KELOMPOK_INFO[e.kelompok]}\n◉ ${CATATAN_RUJUK}`;
}

/**
 * @param {{ kelompok: string, keterangan: string, huruf: HijaiyahEntry[] } | null} hasil
 * @returns {string}
 */
export function formatMakhrajKelompok(hasil) {
  if (!hasil) return '';
  const daftar = hasil.huruf.map((e) => `\n◉ ${e.arab} ${e.nama} — ${e.makhraj}`).join('');
  return `🔤 *Makhraj ${hasil.keterangan}*${daftar}\n◉ ${CATATAN_RUJUK}`;
}
