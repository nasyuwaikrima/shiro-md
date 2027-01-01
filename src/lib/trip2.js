// Fitur perjalanan & gaya hidup hijau (11 fitur, tanpa jaringan): kalkulator
// galon air minum & LPG 3 kg rumah, jurnal perjalanan persisten per pengguna,
// estimasi waktu tempuh + jadwal istirahat, panduan visa & dokumen bagi warga
// Indonesia, panduan transportasi bandara, berkendara aman saat hujan,
// panduan evakuasi bencana (edukasi umum ala BNPB), kalkulator penghematan
// listrik, panduan kompos & daur ulang, pencatat tantangan aksi hijau
// persisten, dan checklist perjalanan dengan anak. Data tanam & statis;
// angka rupiah adalah estimasi edukasi 2024-2025, bukan kutipan resmi.
// Dipakai command .galon .lpg .jurnaltrip .waktutempuh .visa .bandara
// .hujan .evakuasi .listrikhemat .kompos .daurulang .aksihijau .checklistanak.

import path from 'node:path';
import { DATA_DIR } from '../paths.js';
import { JsonStore } from '../infrastructure/storage/json-store.js';

const WIB_MS = 7 * 3_600_000;
const DAY_MS = 86_400_000;

/** Batas catatan jurnal perjalanan per pengguna. */
export const MAX_JURNAL = 200;
/** File data jurnal perjalanan. */
export const JURNAL_DB = path.join(DATA_DIR, 'jurnal.json');
/** File data tantangan aksi hijau. */
export const AKSIHIJAU_DB = path.join(DATA_DIR, 'aksihijau.json');

const LITER_PER_GALON = 19;
const LITER_AIR_PER_ORANG_HARI = 2;
const HARGA_GALON_DEFAULT = 21_000;
const KG_LPG_PER_ORANG_HARI = 0.06;
const TARIF_LPG_DEFAULT = 21_000;
const TARIF_LISTRIK_DEFAULT = 1444.7;
const JAM_ANTAR_ISTIRAHAT = 2;

const DISCLAIMER_VISA = '_Ringkasan kebijakan 2024-2025 dan bisa berubah kapan saja — selalu cek situs resmi kedutaan/imigrasi negara tujuan terbaru sebelum terbang._';
const DISCLAIMER_EVAKUASI = '_Edukasi umum bergaya sosialisasi BNPB/BPBD — saat kejadian nyata, ikuti instruksi resmi petugas, sirene, dan peringatan dini setempat._';
const DISCLAIMER_ANAK = '_Checklist edukasi umum, bukan saran medis; dosis obat anak sesuaikan usia & berat badan — konsultasikan ke dokter atau apoteker._';

const NAMA_BULAN = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli',
  'Agustus', 'September', 'Oktober', 'November', 'Desember',
];

const angka = (nilai, maksDesimal = 2) => Number(nilai).toLocaleString('id-ID', { maximumFractionDigits: maksDesimal });

const rp = (nilai, desimal = 0) =>
  Number(nilai).toLocaleString('id-ID', { minimumFractionDigits: desimal, maximumFractionDigits: desimal });

const rupiah = (nilai) => `Rp ${Math.round(nilai).toLocaleString('id-ID')}`;

/** Salin dalam (JSON) supaya pemanggil tidak memegang referensi db. */
function salin(x) { return JSON.parse(JSON.stringify(x)); }

/** @param {unknown} nilai @param {string} nama @param {number} min @param {number} max @param {{ bulat?: boolean }} [opts] @returns {number} */
function cekRentang(nilai, nama, min, max, { bulat = false } = {}) {
  let n = Number(nilai);
  if (!Number.isFinite(n) || n < min || n > max) throw new Error(`${nama} harus angka ${angka(min)}-${angka(max)}.`);
  if (bulat) n = Math.round(n);
  return n;
}

/** @param {unknown} teks */
function norm(teks) {
  return String(teks ?? '').toLowerCase().replace(/[^a-z0-9]+/g, '').trim();
}

/** @param {unknown} userId @returns {string} */
function cekUserId(userId) {
  const id = String(userId ?? '').trim();
  if (!id) throw new Error('User ID wajib diisi.');
  return id;
}

/** Tanggal WIB (UTC+7) hari ini dalam format YYYY-MM-DD. @param {number} [now] @returns {string} */
function wibTanggal(now = Date.now()) {
  return new Date(Number(now) + WIB_MS).toISOString().slice(0, 10);
}

/** Validasi tanggal 'YYYY-MM-DD' — harus tanggal kalender sungguhan. @param {unknown} iso @param {string} nama @returns {string} */
function tanggalValidIso(iso, nama) {
  const s = String(iso ?? '').trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) throw new Error(`${nama} harus format YYYY-MM-DD, contoh 2026-05-10.`);
  const t = Date.parse(`${s}T00:00:00Z`);
  if (!Number.isFinite(t) || new Date(t).toISOString().slice(0, 10) !== s) throw new Error(`${nama} tidak valid: ${s} bukan tanggal nyata.`);
  return s;
}

/** Validasi jam 'HH:mm' 00:00-23:59. @param {unknown} nilai @param {string} nama @returns {string} */
function cekJamHm(nilai, nama) {
  const s = String(nilai ?? '').trim();
  if (!/^([01]?\d|2[0-3]):([0-5]\d)$/.test(s)) throw new Error(`${nama} harus format HH:mm, contoh 07:00.`);
  return s;
}

/** @param {string} iso @returns {string} */
function tanggalIndo(iso) {
  const [t, b, h] = String(iso).split('-').map(Number);
  if (!t || !b || !h || b < 1 || b > 12) return String(iso);
  return `${h} ${NAMA_BULAN[b - 1]} ${t}`;
}

/** @param {number} menit @returns {string} durasi "8 j 20 m" */
function durasi(menit) {
  const m = Math.round(menit);
  return `${Math.floor(m / 60)} j ${m % 60} m`;
}

/** @param {number} menit @returns {string} jam "07.00" (menit dibungkus 24 jam) */
function fmtJam(menit) {
  const m = ((Math.round(menit) % 1440) + 1440) % 1440;
  return `${String(Math.floor(m / 60)).padStart(2, '0')}.${String(m % 60).padStart(2, '0')}`;
}

/** @param {string} iso @param {number} delta @returns {string} tanggal digeser n hari */
function geserHari(iso, delta) {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + delta);
  return d.toISOString().slice(0, 10);
}

/** Cari entri bank via kunci ternormalisasi + alias; error Indonesia + daftar pilihan. @param {unknown} nilai @param {string} nama @param {Record<string, any>} bank @param {Record<string, string>} alias @param {string} daftarPilihan @returns {{ kunci: string, data: any }} */
function cariBank(nilai, nama, bank, alias, daftarPilihan) {
  const kunci = norm(nilai);
  const terpetakan = alias[kunci] ?? kunci;
  if (!kunci || !bank[terpetakan]) {
    throw new Error(`"${String(nilai ?? '')}" tidak ada di bank ${nama}. Pilihan: ${daftarPilihan}.`);
  }
  return { kunci: terpetakan, data: bank[terpetakan] };
}

// --- #470 kalkulator galon air minum & LPG 3 kg rumah ---

/** Estimasi kebutuhan galon air minum (asumsi 2 L/orang/hari, galon 19 L dibulatkan ke atas). */
/** @param {{ jumlahOrang?: unknown, hari?: unknown, hargaGalon?: unknown }} [p]
 * @returns {{ jumlahOrang: number, hari: number, literPerHari: number, liter: number, literPerGalon: number, galon: number, hargaGalon: number, biaya: number, teks: string }} */
export function galonKalk(p = {}) {
  const masukan = p ?? {};
  const orang = cekRentang(masukan.jumlahOrang, 'Jumlah orang', 1, 100, { bulat: true });
  const hari = cekRentang(masukan.hari, 'Jumlah hari', 1, 365, { bulat: true });
  const harga = cekRentang(masukan.hargaGalon ?? HARGA_GALON_DEFAULT, 'Harga galon isi ulang', 1_000, 200_000);
  const literPerHari = orang * LITER_AIR_PER_ORANG_HARI;
  const liter = literPerHari * hari;
  const galon = Math.ceil(liter / LITER_PER_GALON);
  const biaya = galon * Math.round(harga);
  const teks = [
    '💧 *Estimasi Galon Air Minum*', '',
    `◉ Pemakaian : ${angka(orang)} orang × ${angka(hari)} hari × 2 L = ${angka(liter)} liter`,
    `◉ Galon 19 L dibutuhkan : *${angka(galon)} galon* (dibulatkan ke atas)`,
    `◉ Perkiraan biaya : ${rupiah(biaya)} (${rupiah(harga)} × ${angka(galon)} galon)`, '',
    '_Perhitungan hanya untuk air minum — air masak, wudhu, dan mandi tidak masuk. Sisipkan 1 galon cadangan bila perjalanan ramai._',
  ].join('\n');
  return { jumlahOrang: orang, hari, literPerHari, liter, literPerGalon: LITER_PER_GALON, galon, hargaGalon: Math.round(harga), biaya, teks };
}

/** Estimasi pemakaian LPG 3 kg per bulan (asumsi 0,06 kg/orang/hari masak) + biaya bulanan. */
/** @param {{ jumlahOrang?: unknown, pemakaianHari?: unknown, tarif?: unknown }} [p] jumlahOrang 1-30; pemakaianHari = hari masak per bulan 1-31; tarif = harga per tabung 3 kg
 * @returns {{ jumlahOrang: number, pemakaianHari: number, kgPerBulan: number, kgPerHari: number, tabung: number, tarif: number, biayaBulan: number, hariPerTabung: number, teks: string }} */
export function lpgKalk(p = {}) {
  const masukan = p ?? {};
  const orang = cekRentang(masukan.jumlahOrang ?? 1, 'Jumlah orang', 1, 30, { bulat: true });
  const hariMasak = cekRentang(masukan.pemakaianHari ?? 30, 'Hari masak per bulan', 1, 31, { bulat: true });
  const tarif = Math.round(cekRentang(masukan.tarif ?? TARIF_LPG_DEFAULT, 'Tarif tabung 3 kg', 1_000, 200_000));
  const kgPerHari = Math.round(orang * KG_LPG_PER_ORANG_HARI * 1000) / 1000;
  const kgPerBulan = Math.round(kgPerHari * hariMasak * 100) / 100;
  const tabung = Math.ceil(kgPerBulan / 3);
  const biayaBulan = tabung * tarif;
  const hariPerTabung = Math.floor(3 / kgPerHari);
  const teks = [
    '🔥 *Estimasi LPG Tabung 3 kg*', '',
    `◉ Pemakaian : ±${angka(kgPerBulan)} kg/bulan (0,06 kg × ${angka(orang)} orang × ${angka(hariMasak)} hari masak)`,
    `◉ Tabung 3 kg : *${angka(tabung)} tabung* per bulan`,
    `◉ Biaya bulanan : ${rupiah(biayaBulan)} (${rupiah(tarif)} × ${angka(tabung)} tabung)`,
    `◉ Satu tabung tahan : ±${angka(hariPerTabung)} hari untuk ${angka(orang)} orang`, '',
    '_Harga resmi LPG 3 kg ditetapkan pemerintah dan beda tiap wilayah/pengecer — sesuaikan tarif dengan harga di tempatmu._',
  ].join('\n');
  return { jumlahOrang: orang, pemakaianHari: hariMasak, kgPerBulan, kgPerHari, tabung, tarif, biayaBulan, hariPerTabung, teks };
}

// --- #471 jurnal perjalanan & review (persisten per userId, jurnal.json) ---

const jurnalStore = new JsonStore({ file: JURNAL_DB });
const jurnalDb = jurnalStore.load();
const simpanJurnal = () => jurnalStore.write(jurnalDb);

/** @typedef {{ id: number, kota: string, tanggal: string, rating: number, catatan: string, t: number }} EntriJurnal */

/** Tambah catatan jurnal perjalanan (maks 200 entri per pengguna, id otomatis per pengguna). */
/** @param {unknown} userId @param {{ kota?: unknown, tanggal?: unknown, rating?: unknown, catatan?: unknown }} [data] @param {{ now?: number }} [opts] @returns {EntriJurnal} */
export function jurnalTambah(userId, data = {}, { now = Date.now() } = {}) {
  const id = cekUserId(userId);
  const masukan = data ?? {};
  const kota = String(masukan.kota ?? '').trim();
  if (!kota || kota.length > 60) throw new Error('Kota wajib diisi (maks 60 karakter).');
  const rating = cekRentang(masukan.rating, 'Rating', 1, 5, { bulat: true });
  const tanggal = masukan.tanggal == null ? wibTanggal(now) : tanggalValidIso(masukan.tanggal, 'Tanggal');
  const catatan = String(masukan.catatan ?? '').trim().slice(0, 300);
  const daftar = jurnalDb[id] ?? [];
  if (daftar.length >= MAX_JURNAL) {
    throw new Error(`Jurnal penuh (maks ${MAX_JURNAL} catatan). Hapus catatan lama dulu bila ingin menambah.`);
  }
  /** @type {EntriJurnal} */
  const entri = { id: daftar.reduce((m, e) => Math.max(m, Number(e.id)), 0) + 1, kota, tanggal, rating, catatan, t: Number(now) };
  daftar.push(entri);
  jurnalDb[id] = daftar;
  simpanJurnal();
  return salin(entri);
}

/** Daftar jurnal perjalanan pengguna, terbaru dulu (array kosong bila belum ada). @param {unknown} userId @returns {EntriJurnal[]} */
export function jurnalList(userId) {
  const daftar = jurnalDb[cekUserId(userId)] ?? [];
  return salin(daftar).slice().reverse();
}

/** Rekap jurnal: total trip, jumlah kota unik, rata-rata rating, dan rating tertinggi. @param {unknown} userId @returns {{ total: number, kotaUnik: number, kota: string[], rataRating: number, ratingTertinggi: number, kotaTerbaik: string, catatanTerakhir: string, teks: string }} */
export function jurnalRekap(userId) {
  const daftar = jurnalDb[cekUserId(userId)] ?? [];
  if (daftar.length === 0) throw new Error('Belum ada jurnal perjalanan. Catat dulu satu trip.');
  const kotaUnik = [...new Set(daftar.map((e) => String(e.kota).toLowerCase()))];
  const rata = daftar.reduce((t, e) => t + Number(e.rating), 0) / daftar.length;
  const terbaik = daftar.reduce((a, b) => (Number(b.rating) > Number(a.rating) ? b : a));
  const terakhir = daftar[daftar.length - 1];
  const r = {
    total: daftar.length,
    kotaUnik: kotaUnik.length,
    kota: kotaUnik,
    rataRating: Math.round(rata * 100) / 100,
    ratingTertinggi: Number(terbaik.rating),
    kotaTerbaik: String(terbaik.kota),
    catatanTerakhir: String(terakhir.kota),
  };
  return { ...r, teks: formatJurnalRekap(r) };
}

/** Hapus satu catatan jurnal berdasar id. @param {unknown} userId @param {unknown} idJurnal @returns {{ dihapus: EntriJurnal, sisa: number }} */
export function jurnalHapus(userId, idJurnal) {
  const id = cekUserId(userId);
  const daftar = jurnalDb[id] ?? [];
  const target = daftar.find((e) => Number(e.id) === Number(idJurnal));
  if (!target) throw new Error(`Catatan id ${String(idJurnal ?? '?')} tidak ditemukan di jurnal kamu.`);
  const sisa = daftar.filter((e) => e !== target);
  jurnalDb[id] = sisa;
  simpanJurnal();
  return { dihapus: salin(target), sisa: sisa.length };
}

/** @param {EntriJurnal[]} daftar @returns {string} */
export function formatJurnalList(daftar) {
  if (!daftar || daftar.length === 0) {
    return '📔 *Jurnal Perjalanan*\n\nBelum ada catatan. Tambahkan trip pertamamu dengan kota, rating 1-5, dan catatan singkat.';
  }
  return [
    `📔 *Jurnal Perjalanan* (${daftar.length} trip)`, '',
    ...daftar.map((e) => [
      `◉ #${e.id} — ${tanggalIndo(e.tanggal)} — *${e.kota}* — ${'★'.repeat(Number(e.rating))}${'☆'.repeat(5 - Number(e.rating))} (${e.rating}/5)`,
      e.catatan ? `  “${e.catatan}”` : '',
    ].filter(Boolean).join('\n')),
  ].join('\n');
}

/** @param {{ total: number, kotaUnik: number, kota: string[], rataRating: number, ratingTertinggi: number, kotaTerbaik: string }} hasil @returns {string} */
export function formatJurnalRekap(hasil) {
  return [
    '📊 *Rekap Jurnal Perjalanan*', '',
    `◉ Total trip : ${angka(hasil.total)}`,
    `◉ Kota unik : ${angka(hasil.kotaUnik)} — ${hasil.kota.join(', ')}`,
    `◉ Rata-rata rating : ${angka(hasil.rataRating)} dari 5`,
    `◉ Trip favorit : ${hasil.kotaTerbaik} (${hasil.ratingTertinggi}/5)`, '',
    '_Review pribadi — bandingkan dengan pengalaman orang lain sebelum jadi acuan._',
  ].join('\n');
}

// --- #473 estimasi waktu tempuh & jadwal istirahat ---

/** Rencana waktu tempuh: kecepatan rata-rata + istirahat 15 menit tiap 2 jam nyetir + jadwal jam. */
/** @param {{ km?: unknown, kecepatan?: unknown, istirahatMenit?: unknown, berangkat?: unknown }} [p] km 1-3000; kecepatan 20-120; istirahatMenit = durasi tiap jeda (default 15); berangkat = jam HH:mm (default 07:00)
 * @returns {{ km: number, kecepatan: number, jamNyetir: number, istirahatMenit: number, jumlahIstirahat: number, totalMenit: number, totalJam: number, berangkat: string, tiba: string, tibaHariPlus: number, jadwal: Array<{ jenis: 'nyetir'|'istirahat', segmenKe: number, mulai: string, selesai: string, menit: number }>, teks: string }} */
export function waktuTempuh(p = {}) {
  const masukan = p ?? {};
  const km = cekRentang(masukan.km, 'Jarak tempuh', 1, 3000);
  const kecepatan = cekRentang(masukan.kecepatan ?? 60, 'Kecepatan rata-rata', 20, 120);
  const istirahatMenit = cekRentang(masukan.istirahatMenit ?? 15, 'Durasi istirahat', 0, 120, { bulat: true });
  const berangkat = masukan.berangkat == null ? '07:00' : cekJamHm(masukan.berangkat, 'Jam berangkat');
  const [j, m] = berangkat.split(':').map(Number);
  let menit = j * 60 + m;
  const nyetirTotal = Math.round((km / kecepatan) * 60);
  const segmen = Math.ceil(nyetirTotal / (JAM_ANTAR_ISTIRAHAT * 60));
  const jumlahIstirahat = segmen - 1;
  const totalMenit = nyetirTotal + jumlahIstirahat * istirahatMenit;
  /** @type {Array<{ jenis: 'nyetir'|'istirahat', segmenKe: number, mulai: string, selesai: string, menit: number }>} */
  const jadwal = [];
  let sisa = nyetirTotal;
  let seg = 1;
  while (sisa > 0) {
    const nyetir = Math.min(sisa, JAM_ANTAR_ISTIRAHAT * 60);
    const mulai = menit;
    menit += nyetir;
    jadwal.push({ jenis: 'nyetir', segmenKe: seg, mulai: fmtJam(mulai), selesai: fmtJam(menit), menit: nyetir });
    sisa -= nyetir;
    if (sisa > 0 && istirahatMenit > 0) {
      const jedaMulai = menit;
      menit += istirahatMenit;
      jadwal.push({ jenis: 'istirahat', segmenKe: seg, mulai: fmtJam(jedaMulai), selesai: fmtJam(menit), menit: istirahatMenit });
    }
    seg++;
  }
  const berangkatJam = fmtJam(j * 60 + m);
  const tiba = fmtJam(j * 60 + m + totalMenit);
  const tibaHariPlus = Math.floor((j * 60 + m + totalMenit) / 1440);
  const tibaTeks = tibaHariPlus > 0 ? `${tiba} (+${tibaHariPlus} hari)` : tiba;
  const teks = [
    '🛣️ *Estimasi Waktu Tempuh*', '',
    `◉ Jarak : ${angka(km)} km @ ${angka(kecepatan)} km/jam → nyetir ±${durasi(nyetirTotal)}`,
    `◉ Istirahat : ${angka(jumlahIstirahat)} kali × ${angka(istirahatMenit)} menit (tiap ${JAM_ANTAR_ISTIRAHAT} jam nyetir)`,
    `◉ Total perjalanan : *${durasi(totalMenit)}*`,
    `◉ Berangkat ${berangkatJam} → tiba ±${tibaTeks}`, '',
    '*Rencana perjalanan:*',
    ...jadwal.map((s) => `◉ ${s.mulai}-${s.selesai} — ${s.jenis === 'nyetir' ? `nyetir (${durasi(s.menit)})` : `istirahat (${durasi(s.menit)})`}`), '',
    `_${tibaHariPlus > 0 ? 'Perjalanan melewati tengah malam — pisah dua hari atau gantian mengemudi lebih aman. ' : ''}Pakai sabuk/helm, jangan mengebut untuk menebus waktu, dan rencanakan titik isi bahan bakar._`,
  ].join('\n');
  return {
    km, kecepatan,
    jamNyetir: Math.round((nyetirTotal / 60) * 100) / 100,
    istirahatMenit, jumlahIstirahat, totalMenit,
    totalJam: Math.round((totalMenit / 60) * 100) / 100,
    berangkat: berangkatJam,
    tiba, tibaHariPlus, jadwal, teks,
  };
}

// --- #472 panduan visa & dokumen perjalanan (paspor Indonesia, 2024-2025) ---

/** @type {Record<string, any>} */
const LABEL_STATUS_VISA = {
  bebas: 'Bebas visa',
  voa: 'Visa on arrival (VoA)',
  evisa: 'E-visa (online)',
  konsuler: 'Visa konsuler (kedutaan/VFS)',
};

/** @type {Record<string, any>} Bank panduan visa untuk pemegang paspor biasa Indonesia. */
const BANK_VISA = {
  singapura: {
    nama: 'Singapura', status: 'bebas', durasi: 'maks 30 hari', biaya: 'Rp 0 (bebas visa)',
    dokumen: [
      'Paspor biasa berlaku min. 6 bulan',
      'SG Arrival Card (SGAC) — gratis, elektronik, maks 3 hari sebelum tiba',
      'Tiket pulang & bukti akomodasi bila diminta',
    ],
    catatan: 'SGAC gratis — hindari situs pihak ketiga yang memungut biaya. Rokok elektronik & sebagian barang dilarang masuk.',
  },
  malaysia: {
    nama: 'Malaysia', status: 'bebas', durasi: 'maks 30 hari', biaya: 'Rp 0 (bebas visa)',
    dokumen: [
      'Paspor biasa berlaku min. 6 bulan',
      'Malaysia Digital Arrival Card (MDAC) — gratis, online maks 3 hari sebelum tiba',
      'Tiket pulang & bukti akomodasi',
    ],
    catatan: 'Bebas visa untuk kunjungan wisata/bisnis singkat; kerja dan sekolah tetap butuh visa.',
  },
  thailand: {
    nama: 'Thailand', status: 'bebas', durasi: 'maks 60 hari (sejak Juli 2024)', biaya: 'Rp 0 (bebas visa)',
    dokumen: [
      'Paspor biasa berlaku min. 6 bulan',
      'Thailand Digital Arrival Card (TDAC) — wajib sejak Mei 2025, gratis',
      'Tiket pulang & bukti akomodasi bila diminta',
    ],
    catatan: 'Bebas visa 60 hari termasuk untuk pemegang paspor Indonesia; bila butuh lebih lama tersedia e-visa turis.',
  },
  jepang: {
    nama: 'Jepang', status: 'bebas', durasi: 'kunjungan singkat — lama tinggal mengikuti stempel imigrasi', biaya: 'Rp 0 (bebas visa, paspor biasa biometrik)',
    dokumen: [
      'Paspor biasa biometrik (e-passport)',
      'Tiket pulang & rencana perjalanan bila diminta',
      'Kartu pabean (customs declaration) diisi saat tiba',
    ],
    catatan: 'Bebas visa untuk paspor biometrik (wisata/bisnis singkat); kerja & sekolah tetap butuh visa — cek MOFA/e-visa Jepang terbaru.',
  },
  koreaselatan: {
    nama: 'Korea Selatan', status: 'konsuler', durasi: 'visa C-3, tinggal hingga 90 hari', biaya: '±Rp 800 ribu-1,3 juta (visa tunggal ±USD 50, multi ±USD 80)',
    dokumen: [
      'Formulir visa + paspor + foto',
      'Bukti keuangan (rekening 3 bulan terakhir) & surat kerja/sekolah',
      'Itinerary + booking pesawat & hotel',
    ],
    catatan: 'Indonesia tidak tercakup K-ETA — visa diajukan ke kedutaan/konsulat Korea; proses umumnya 1-2 minggu.',
  },
  turki: {
    nama: 'Turki', status: 'evisa', durasi: 'maks 30 hari', biaya: '±Rp 700 ribu-1 juta (±USD 40-60)',
    dokumen: [
      'Paspor berlaku min. 6 bulan',
      'E-visa dari situs resmi evisa.gov.tr',
      'Tiket pulang & bukti akomodasi bila diminta',
    ],
    catatan: 'Ajukan e-visa langsung di situs resmi — situs perantara memungut biaya jauh lebih mahal.',
  },
  saudi: {
    nama: 'Arab Saudi (Umrah)', status: 'evisa', durasi: 'umrah di luar musim haji', biaya: 'visa umrah ±Rp 1,5-2 juta (SAR 300 + asuransi); paket PPIH 9 hari ±Rp 28-35 juta',
    dokumen: [
      'Paspor berlaku min. 6 bulan',
      'Visa umrah via Nusuk atau melalui PPIH (PPIU) resmi',
      'Vaksin meningitis (ACWY) + asuransi perjalanan',
    ],
    catatan: 'Jamaah Indonesia umumnya berangkat lewat PPIH resmi terdaftar Kemenag; visa umrah tidak berlaku saat musim haji.',
  },
  australia: {
    nama: 'Australia', status: 'konsuler', durasi: 'Visitor visa (subclass 600)', biaya: '±Rp 2 juta (AUD 190, sejak Juli 2024)',
    dokumen: [
      'Paspor + formulir online via ImmiAccount',
      'Bukti keuangan & pekerjaan/studi',
      'Itinerary + bukti ikatan sosial di Indonesia',
    ],
    catatan: 'Wajib biometrik di VFS Jakarta/Surabaya; proses bervariasi 1-6 minggu — ajukan jauh sebelum keberangkatan.',
  },
  schengen: {
    nama: 'Schengen (Eropa)', status: 'konsuler', durasi: 'maks 90 hari dalam periode 180 hari', biaya: '±Rp 1,6 juta (EUR 90 sejak Juni 2024) + biaya layanan VFS/TLS',
    dokumen: [
      'Paspor berlaku 3 bulan setelah rencana pulang + formulir',
      'Asuransi perjalanan min. EUR 30.000',
      'Booking hotel/pesawat, itinerary, bukti keuangan & surat kerja',
    ],
    catatan: 'Ajukan ke kedutaan negara tujuan utama (maks 6 bulan, minimal 15 hari sebelum berangkat); wajib rekam biometrik VIS.',
  },
  as: {
    nama: 'Amerika Serikat', status: 'konsuler', durasi: 'visa B1/B2 (umumnya berlaku 10 tahun; lama tinggal ditentukan petugas)', biaya: '±Rp 3 juta (biaya MRV USD 185)',
    dokumen: [
      'Formulir DS-160 online + paspor + foto digital',
      'Bukti bayar MRV & jadwal interview di kedutaan',
      'Dokumen pendukung: keuangan, pekerjaan, ikatan sosial',
    ],
    catatan: 'Interview di Kedutaan AS Jakarta wajib; pembayaran tidak menjamin visa disetujui.',
  },
  china: {
    nama: 'China', status: 'konsuler', durasi: 'visa L wisata (masa tinggal sesuai visa)', biaya: '±Rp 700 ribu-1,5 juta tergantung jenis & jumlah entri',
    dokumen: [
      'Paspor + formulir online (COVA) + foto',
      'Itinerary + booking pesawat & hotel',
      'Diajukan lewat CVASC (biro layanan resmi untuk Indonesia)',
    ],
    catatan: 'Kebijakan bebas visa China untuk sebagian negara belum mencakup Indonesia (per awal 2025) — cek terbaru.',
  },
  timorleste: {
    nama: 'Timor Leste', status: 'voa', durasi: 'maks 30 hari', biaya: '±Rp 500 ribu (US$30) di bandara/perbatasan',
    dokumen: [
      'Paspor berlaku min. 6 bulan',
      'Bukti dana & tiket keluar',
      'Bukti penginapan bila diminta',
    ],
    catatan: 'VoA tersedia di Bandara Dili dan sebagian pos perbatasan; kunjungan panjang ajukan visa sebelumnya.',
  },
  maladewa: {
    nama: 'Maladewa', status: 'bebas', durasi: 'maks 30 hari (visa wisata gratis saat tiba)', biaya: 'Rp 0 (visa gratis saat tiba)',
    dokumen: [
      'Paspor berlaku min. 6 bulan',
      'Traveler Declaration (IMUGA) — gratis, 96 jam sebelum tiba',
      'Bukti booking resort/penginapan & dana cukup',
    ],
    catatan: 'Tanpa bukti akomodasi resmi bisa ditolak masuk — siapkan bukti pemesanan.',
  },
};

const VISA_ALIAS = {
  korea: 'koreaselatan', arabsaudi: 'saudi', umrah: 'saudi', mekah: 'saudi',
  amerika: 'as', amerikaserikat: 'as', usa: 'as', eropa: 'schengen',
};
const DAFTAR_VISA = Object.values(BANK_VISA).map((v) => v.nama).join(', ');

/** Panduan visa & dokumen perjalanan bagi pemegang paspor Indonesia (bank 13 negara/area, data ringkas 2024-2025). */
/** @param {unknown} negaraTujuan
 * @returns {{ kunci: string, nama: string, status: 'bebas'|'voa'|'evisa'|'konsuler', statusLabel: string, durasi: string, biaya: string, dokumen: string[], catatan: string, disclaimer: string, teks: string }} */
export function visaPanduan(negaraTujuan) {
  const { kunci, data } = cariBank(negaraTujuan, 'negara', BANK_VISA, VISA_ALIAS, DAFTAR_VISA);
  const teks = [
    `🛂 *Panduan Visa — ${data.nama}*`,
    `◉ Status : *${LABEL_STATUS_VISA[data.status]}*`,
    `◉ Durasi : ${data.durasi}`,
    `◉ Biaya : ${data.biaya}`,
    '◉ Dokumen wajib :',
    ...data.dokumen.map((d) => `  ◉ ${d}`),
    `◉ Catatan : ${data.catatan}`, '',
    DISCLAIMER_VISA,
  ].join('\n');
  return {
    kunci, nama: data.nama, status: data.status, statusLabel: LABEL_STATUS_VISA[data.status],
    durasi: data.durasi, biaya: data.biaya, dokumen: [...data.dokumen], catatan: data.catatan,
    disclaimer: DISCLAIMER_VISA, teks,
  };
}

// --- #474 panduan transportasi bandara Indonesia ---

/** @type {Record<string, any>} Bank transportasi bandara → kota (estimasi 2024-2025). */
const BANK_BANDARA = {
  cgk: {
    kode: 'CGK', nama: 'Soekarno-Hatta', kota: 'Jakarta (Cengkareng)', jarakKm: 25,
    opsi: [
      { jenis: 'Kereta bandara (Skytrain)', detail: 'Stasiun bandara ↔ BNI City / Duri / Batuceper', biaya: 'Rp 100.000', waktu: '±50 menit' },
      { jenis: 'Bus DAMRI', detail: 'rute terbatas ke beberapa titik Jabodetabek', biaya: '±Rp 40-70 ribu', waktu: '1-2 jam (tergantung macet)' },
      { jenis: 'Taksi online/mobil', detail: 'ke pusat Jakarta', biaya: '±Rp 100-250 ribu', waktu: '40-90 menit; macet sore bisa 2 jam' },
    ],
    catatan: 'Macet puncak pagi & sore — kereta bandara paling stabil dilihat dari waktu.',
  },
  hlp: {
    kode: 'HLP', nama: 'Halim Perdanakusuma', kota: 'Jakarta Timur', jarakKm: 10,
    opsi: [
      { jenis: 'Taksi online/mobil', detail: 'ke pusat Jakarta', biaya: '±Rp 50-120 ribu', waktu: '20-45 menit (macet bisa 1 jam)' },
      { jenis: 'Bus DAMRI', detail: 'rute terbatas', biaya: '±Rp 40 ribu', waktu: '±45-60 menit' },
    ],
    catatan: 'Jadwal penerbangan di Halim lebih terbatas dibanding CGK — cek ulang terminal & maskapai.',
  },
  sub: {
    kode: 'SUB', nama: 'Juanda', kota: 'Surabaya (Sidoarjo)', jarakKm: 20,
    opsi: [
      { jenis: 'Kereta bandara', detail: 'Stasiun bandara ↔ Surabaya Pasar Turi', biaya: '±Rp 25.000', waktu: '±30-40 menit' },
      { jenis: 'Bus DAMRI', detail: 'rute Surabaya & sekitarnya', biaya: '±Rp 25.000', waktu: '±45 menit' },
      { jenis: 'Taksi online/mobil', detail: 'ke pusat Surabaya', biaya: '±Rp 60-100 ribu', waktu: '30-50 menit' },
    ],
    catatan: 'Jarak ke Surabaya tidak jauh; jalur tol dan kereta sama-sama nyaman di luar jam sibuk.',
  },
  dps: {
    kode: 'DPS', nama: 'I Gusti Ngurah Rai', kota: 'Denpasar/Bali', jarakKm: 13,
    opsi: [
      { jenis: 'Bus DAMRI', detail: 'rute terbatas (Ubung, Benoa, dll)', biaya: '±Rp 60-80 ribu', waktu: '±45-60 menit' },
      { jenis: 'Taksi online/mobil', detail: 'Kuta/Seminyak/Denpasar', biaya: '±Rp 80-150 ribu', waktu: '20-45 menit (macet bisa lebih)' },
      { jenis: 'Taksi online/mobil (jarak jauh)', detail: 'Canggu/Ubud', biaya: '±Rp 150-250 ribu', waktu: '1-1,5 jam' },
    ],
    catatan: 'Macet Bali berat di Ngurah Rai-Malla-Sempidi saat jam pulang kerja & hari raya.',
  },
  kno: {
    kode: 'KNO', nama: 'Kualanamu', kota: 'Medan', jarakKm: 30,
    opsi: [
      { jenis: 'Kereta bandara', detail: 'Stasiun bandara ↔ Stasiun Medan', biaya: '±Rp 100.000', waktu: '±40 menit' },
      { jenis: 'Bus DAMRI', detail: 'rute Medan & sekitarnya', biaya: '±Rp 25-40 ribu', waktu: '1-1,5 jam' },
      { jenis: 'Taksi online/mobil', detail: 'ke pusat Medan', biaya: '±Rp 100-150 ribu', waktu: '45-75 menit' },
    ],
    catatan: 'Kereta bandara paling andal — jalan tol KNO macet saat jam kerja.',
  },
  bpn: {
    kode: 'BPN', nama: 'Sepinggan', kota: 'Balikpapan', jarakKm: 8,
    opsi: [
      { jenis: 'Taksi online/mobil', detail: 'ke pusat Balikpapan', biaya: '±Rp 40-80 ribu', waktu: '15-30 menit' },
      { jenis: 'Bus DAMRI/angkutan kota', detail: 'rute terbatas', biaya: '±Rp 20-30 ribu', waktu: '±30-40 menit' },
    ],
    catatan: 'Jarak ke pusat kota dekat — taksi online paling praktis untuk bawa koper.',
  },
  upg: {
    kode: 'UPG', nama: 'Sultan Hasanuddin', kota: 'Makassar', jarakKm: 22,
    opsi: [
      { jenis: 'Taksi online/mobil', detail: 'ke pusat Makassar', biaya: '±Rp 60-100 ribu', waktu: '30-50 menit' },
      { jenis: 'Bus DAMRI', detail: 'rute terbatas', biaya: '±Rp 25-35 ribu', waktu: '±45-60 menit' },
    ],
    catatan: 'Jalur bandara-Makassar lancar di luar jam kerja; pagi bisa padat di jembatan.',
  },
  yia: {
    kode: 'YIA', nama: 'Yogyakarta International', kota: 'Kulon Progo', jarakKm: 45,
    opsi: [
      { jenis: 'Bus DAMRI/shuttle', detail: 'rute Jogja & kota sekitarnya', biaya: '±Rp 50-90 ribu', waktu: '±60-90 menit' },
      { jenis: 'Taksi online/mobil', detail: 'ke pusat Jogja', biaya: '±Rp 120-200 ribu', waktu: '60-90 menit' },
    ],
    catatan: 'Bandara jauh dari pusat kota — sisakan waktu ekstra; kereta bandara (Wo\'nosalu) beroperasi terbatas, cek jadwal terbaru.',
  },
};
const DAFTAR_BANDARA = Object.values(BANK_BANDARA).map((b) => `${b.kode} (${b.nama})`).join(', ');

/** Panduan transportasi dari/ke bandara: kereta bandara, bus, dan taksi online + estimasi biaya & waktu. */
/** @param {unknown} kodeAtauNama kode IATA (CGK) atau nama bandara ("Kualanamu")
 * @returns {{ kunci: string, kode: string, nama: string, kota: string, jarakKm: number, opsi: Array<{ jenis: string, detail: string, biaya: string, waktu: string }>, catatan: string, teks: string }} */
export function bandaraPanduan(kodeAtauNama) {
  const q = norm(kodeAtauNama);
  const kunci = Object.keys(BANK_BANDARA).find((k) => {
    const b = BANK_BANDARA[k];
    return k === q || norm(b.kode) === q || norm(b.nama) === q || norm(b.kota).split(/[()]/)[0].trim() === q
      || norm(b.nama).includes(q) || norm(b.kota).includes(q);
  });
  if (!q || !kunci) {
    throw new Error(`Bandara "${String(kodeAtauNama ?? '')}" tidak ada di bank panduan. Pilihan: ${DAFTAR_BANDARA}.`);
  }
  const data = BANK_BANDARA[kunci];
  const teks = [
    `🛬 *Bandara ${data.nama} (${data.kode})* → ${data.kota}`,
    `◉ Jarak ke kota : ±${angka(data.jarakKm)} km`, '',
    '*Pilihan transport:*',
    ...data.opsi.map((o, i) => `◉ ${i + 1}. ${o.jenis} — ${o.detail}\n  Biaya ${o.biaya} · ±${o.waktu}`),
    '', `_${data.catatan} Estimasi biaya & waktu 2024-2025, bukan tarif resmi._`,
  ].join('\n');
  return {
    kunci, kode: data.kode, nama: data.nama, kota: data.kota, jarakKm: data.jarakKm,
    opsi: salin(data.opsi), catatan: data.catatan, teks,
  };
}

// --- #478 panduan berkendara aman saat hujan ---

/** @type {Record<string, any>} */
const BANK_HUJAN = {
  motor: [
    'Jarak aman: beri jarak 2-3 detik dari kendaraan depan — jalan basah memperpanjang jarak pengereman.',
    'Ban: cek tekanan & tapak; ban botak/alur habis licin fatal di jalan basah, ganti sebelum musim hujan.',
    'Rem: pompa rem lebih awal dan ringan, gunakan rem depan-belakang seimbang; hindari rem mendadak di marka.',
    'Genangan: jangan lewati banjir yang melebihi knalpot — air masuk bikin mesin mati; jika mogok karena masuk air, jangan dipaksa distarter.',
    'Kaca helm: oles anti-kabut atau lapisan tipis cairan sabun lalu lap; buka ventilasi helm sedikit.',
    'Lampu: nyalakan lampu depan siang-malam dan beri sein lebih awal — penglihatan orang lain terbatas saat hujan.',
    'Licin: hindari marka putih, manhole, jalur berlumpur & rel; turunkan kecepatan dan hindari menyalip.',
  ],
  mobil: [
    'Jarak aman: lebarkan jarak 1,5-2× biasa (3-4 detik); hujan memperpanjang jarak pengereman.',
    'Aquaplaning: bila ban kehilangan cengkeraman — lepas gas pelan, pegang setir lurus, jangan rem mendadak atau belok kasar.',
    'Ban: sisa tapak minimal 1,6 mm (cek marka TWI) dan tekanan sesuai rekomendasi pabrikan.',
    'Rem: setelah melewati genangan, keringkan rem dengan menekan ringan sambil jalan pelan.',
    'Genangan: jangan paksa lewat air di atas setengah roda; masuk pelan gigi rendah, jaga RPM stabil, jangan berhenti di tengah genangan.',
    'Kaca berkabut: nyalakan AC ke mode kaca depan (defogger) + kaca belakang; buka sedikit jendela bila terus berkabut.',
    'Lampu: lampu depan menyala saat hujan; lampu hazard hanya untuk berhenti darurat, bukan saat masih melaju.',
    'Wiper: ganti bila sudah mulai gores/berisik — kaca buram saat hujan deras = nol visibilitas.',
  ],
};
const PENUTUP_HUJAN = '⚠️ Jika hujan ekstrem, tunda perjalanan — tiba lebih lambat jauh lebih baik daripada kecelakaan.';

/** Panduan berkendara aman saat hujan untuk motor atau mobil (jarak aman, ban, rem, genangan, kaca, lampu). */
/** @param {unknown} [jenis] 'motor' | 'mobil' (default motor)
 * @returns {{ jenis: 'motor'|'mobil', tips: string[], penutup: string, teks: string }} */
export function berkendaraHujan(jenis = 'motor') {
  const kunci = norm(jenis);
  if (kunci !== 'motor' && kunci !== 'mobil') {
    throw new Error(`Jenis kendaraan "${String(jenis ?? '')}" tidak dikenal. Pilihan: motor, mobil.`);
  }
  const tips = [...BANK_HUJAN[kunci]];
  const teks = [
    `🌧️ *Berkendara Aman Saat Hujan — ${kunci === 'motor' ? 'Motor' : 'Mobil'}*`, '',
    ...tips.map((t) => `◉ ${t}`),
    '', `_${PENUTUP_HUJAN}_`,
  ].join('\n');
  return { jenis: kunci, tips, penutup: PENUTUP_HUJAN, teks };
}

// --- #479 panduan evakuasi bencana (edukasi umum ala BNPB) ---

/** Isi tas siaga bencana untuk rumah tangga. @type {string[]} */
export const TAS_SIAGA = [
  'Dokumen penting (KTP, KK, akta, sertifikat) dalam plastik kedap air',
  'Air minum ±3 liter/orang/hari & makanan tahan lama',
  'P3K + obat pribadi yang rutin',
  'Senter & radio kecil + baterai cadangan',
  'Pakaian, jaket, dan selimut secukupnya',
  'Uang tunai + telepon & power bank',
  'Peluit, pisau multitool, dan peta jalur evakuasi',
  'Masker & perlengkapan kebersihan (sabun, tisu)',
];

/** @type {Record<string, any>} Panduan SEBELUM/SAAT/SESUDAH per jenis bencana (edukasi umum). */
export const BANK_EVAKUASI = {
  gempa: {
    nama: 'Gempa bumi',
    sebelum: [
      'Kenali jalur evakuasi & titik kumpul di rumah, kantor, dan sekolah',
      'Amankan lemari, rak, dan perabot berat ke dinding',
      'Latihan simulasi bersama keluarga: merunduk-berlindung-berpegang',
      'Siapkan tas siaga di tempat mudah dijangkau',
    ],
    saat: [
      'Merunduk, berlindung di bawah meja kokoh, berpegang sampai guncangan berhenti',
      'Jauhi kaca, jendela, lemari tinggi, dan lampu gantung',
      'Di luar ruangan: jauhi bangunan, tiang listrik, dan pohon',
      'Jangan pakai lift',
    ],
    sesudah: [
      'Cek diri & orang sekitar; tangani luka ringan dengan P3K',
      'Waspadai gempa susulan — jauhi bangunan rusak',
      'Matikan gas & listrik bila ada kerusakan atau bau gas',
      'Ikuti info resmi (BMKG/BPBD); gunakan telepon seperlunya',
    ],
  },
  banjir: {
    nama: 'Banjir',
    sebelum: [
      'Cari tahu zonasi banjir & jalur evakuasi ke tempat tinggi',
      'Pindahkan barang & dokumen ke tempat tinggi, bungkus plastik',
      'Matikan listrik sebelum air masuk rumah',
      'Siapkan tas siaga & stok air bersih',
    ],
    saat: [
      'Segera pindah ke tempat lebih tinggi, jangan tunggu air membesar',
      'Jangan lewat arus deras — air mengalir 15-30 cm saja bisa menjatuhkan orang dewasa',
      'Jauhi dinding yang retak & tiang listrik terendam',
      'Hormati perintah evakuasi petugas',
    ],
    sesudah: [
      'Masuk rumah hanya setelah dinyatakan aman; pastikan listrik aman dulu',
      'Buang makanan & obat yang terkena banjir',
      'Cuci & jemur barang; waspadai penyakit kulit, DBD, dan diare',
      'Laporkan kerusakan ke kelurahan/BPBD',
    ],
  },
  tsunami: {
    nama: 'Tsunami',
    sebelum: [
      'Tinggal di pesisir: hafal jalur evakuasi ke dataran tinggi',
      'Kenali tanda alami: gempa kuat/berlama-lama, air laut surut mendadak, suara gemuruh',
      'Siapkan peluit & tas siaga; sepakati titik kumpul keluarga',
    ],
    saat: [
      'Gempa kuat di pesisir → langsung menuju tempat tinggi, jangan tunggu sirene',
      'Sirene/peringatan dini bunyi → evakuasi mandiri segera',
      'Menuju dataran tinggi, bukan menyeberang dataran rendah yang jauh',
      'Bantu anak, lansia, dan difabel',
    ],
    sesudah: [
      'Tetap di tempat tinggi sampai info resmi menyatakan aman',
      'Gelombang lanjutan bisa datang berjam-jam — jangan turun mengecek harta benda',
      'Jauhi sungai & muara yang terbawa naik',
      'Lapor ke titik kumpul; cek diri & keluarga',
    ],
  },
  kebakaran: {
    nama: 'Kebakaran',
    sebelum: [
      'Siapkan APAR (cek masa berlaku) & peluit di tempat mudah dijangkau',
      'Jangan mencolok banyak steker ke satu colokan; matikan kompor sebelum tidur',
      'Kenali jalur tangga darurat & letak APR di gedung',
      'Latih rencana keluarga: siapa bawa apa & titik kumpul di luar',
    ],
    saat: [
      'Merunduk dan bergerak menunduk — asap berbahaya naik ke atas',
      'Keluar lewat tangga darurat, jangan pakai lift',
      'Tutup pintu di belakang untuk memperlambat api',
      'Terjebak: tutup celah pintu dengan kain basah, minta tolong di jendela dengan peluit/kain terang',
      'Api menyala di tubuh: berhenti, jatuh, gulingkan diri',
    ],
    sesudah: [
      'Jangan masuk lagi sampai Damkar menyatakan aman',
      'Cek cedera & paparan asap (sesak, batuk lama) — periksa ke fasilitas kesehatan',
      'Dokumentasikan kerusakan untuk klaim asuransi/bantuan',
      'Cek instalasi listrik & gas sebelum digunakan lagi',
    ],
  },
  gunung: {
    nama: 'Gunung meletus',
    sebelum: [
      'Pantau level aktivitas dari PVMBG/MAGMA Indonesia',
      'Kenali radius bahaya, jalur evakuasi, dan titik kumpul',
      'Siapkan masker/N95, kacamata pelindung, dan tas siaga',
    ],
    saat: [
      'Segera keluar dari radius bahaya sesuai perintah petugas',
      'Lindungi kepala & pernapasan dari hujan abu (masker, pelindung kepala)',
      'Jauhi lembah & sungai — rawan lahar dan banjir lahar hujan',
      'Di dalam ruangan: tutup pintu & jendela, dengarkan info resmi',
    ],
    sesudah: [
      'Jauhi area sampai status aktivitas turun',
      'Bersihkan atap dari abu — abu tebal bisa merobohkan atap',
      'Hindari sungai berlahar & air tak terlindung',
      'Pakai masker sampai abu benar-benar reda',
    ],
  },
  longsor: {
    nama: 'Longsor/gerakan tanah',
    sebelum: [
      'Waspadai tanda: retakan tanah/tembok, tiang listrik miring, mata air keruh mendadak',
      'Jangan memotong lereng atau menambah beban di tepi tebing',
      'Tanam kembali vegetasi di lereng gundul',
    ],
    saat: [
      'Dengar gemuruh atau tanah bergerak → segera menjauh dari jalur longsoran',
      'Pindah ke samping/atas lereng yang kokoh, bukan searah tanah turun',
      'Jangan kembali mengambil barang',
      'Terkubur sebagian: berteriak/pakai peluit, hemat energi',
    ],
    sesudah: [
      'Jauhi tepi lereng yang retak — bisa longsor lanjutan',
      'Laporkan ke kelurahan/BPBD dan dengarkan info resmi',
      'Jangan menyeberang area longsor & jalan retak',
      'Bantu evakuasi hanya bila aman dan terkoordinasi',
    ],
  },
};
const EVAKUASI_ALIAS = {
  gempabumi: 'gempa', gunungapi: 'gunung', gunungmeletus: 'gunung', meletus: 'gunung', merapi: 'gunung',
  banjirbandang: 'banjir', kebakaranrumah: 'kebakaran', gerakantanah: 'longsor', tanahlongsor: 'longsor',
};
const DAFTAR_EVAKUASI = Object.values(BANK_EVAKUASI).map((e) => e.nama).join(', ');

/** Panduan evakuasi bencana: langkah SEBELUM/SAAT/SESUDAH + isi tas siaga (edukasi umum ala BNPB). */
/** @param {unknown} jenis
 * @returns {{ jenis: string, label: string, sebelum: string[], saat: string[], sesudah: string[], tasSiaga: string[], disclaimer: string, teks: string }} */
export function evakuasiPanduan(jenis) {
  const { kunci, data } = cariBank(jenis, 'bencana', BANK_EVAKUASI, EVAKUASI_ALIAS, DAFTAR_EVAKUASI);
  const teks = [
    `🚨 *Panduan Evakuasi — ${data.nama}*`, '',
    '*SEBELUM*',
    ...data.sebelum.map((s) => `◉ ${s}`),
    '*SAAT*',
    ...data.saat.map((s) => `◉ ${s}`),
    '*SESUDAH*',
    ...data.sesudah.map((s) => `◉ ${s}`),
    '', '🎒 *Isi tas siaga:*',
    ...TAS_SIAGA.map((s) => `◉ ${s}`),
    '', DISCLAIMER_EVAKUASI,
  ].join('\n');
  return {
    jenis: kunci, label: data.nama, sebelum: [...data.sebelum], saat: [...data.saat],
    sesudah: [...data.sesudah], tasSiaga: [...TAS_SIAGA], disclaimer: DISCLAIMER_EVAKUASI, teks,
  };
}

// --- #480 kalkulator penghematan listrik ---

/** Hitung konsumsi & biaya satu perangkat listrik per bulan (30 hari) + penghematan bila jam dipangkas. */
/** @param {{ perangkat?: unknown, watt?: unknown, jamPerHari?: unknown, tarif?: unknown, kurangiJam?: unknown }} [p] tarif default Rp 1.444,70/kWh (ilustrasi golongan 1.300 VA); kurangiJam default 2 jam/hari
 * @returns {{ perangkat: string, watt: number, jamPerHari: number, tarif: number, kwhBulan: number, biayaBulan: number, kurangiJam: number, hematKwh: number, hematRp: number, teks: string }} */
export function listrikHemat(p = {}) {
  const masukan = p ?? {};
  const perangkat = String(masukan.perangkat ?? '').trim();
  if (!perangkat || perangkat.length > 40) throw new Error('Nama perangkat wajib diisi (maks 40 karakter).');
  const watt = cekRentang(masukan.watt, 'Watt perangkat', 1, 10_000);
  const jam = cekRentang(masukan.jamPerHari, 'Jam pemakaian per hari', 0, 24);
  const tarif = cekRentang(masukan.tarif ?? TARIF_LISTRIK_DEFAULT, 'Tarif listrik per kWh', 100, 10_000);
  const kurangi = cekRentang(masukan.kurangiJam ?? Math.min(2, jam), 'Jam yang dikurangi', 0, jam);
  const kwh = Math.round(watt * jam * 30) / 1000;
  const biaya = Math.round(kwh * tarif);
  const hematKwh = Math.round(watt * kurangi * 30) / 1000;
  const hematRp = Math.round(hematKwh * tarif);
  const teks = [
    `⚡ *Biaya Listrik — ${perangkat}*`, '',
    `◉ Pemakaian : ${angka(watt)} W × ${angka(jam)} jam/hari × 30 hari = ${angka(kwh)} kWh/bulan`,
    `◉ Biaya : ${rupiah(biaya)}/bulan (tarif ${rp(tarif, 2)}/kWh)`,
    `◉ Hemat bila dikurangi ${angka(kurangi)} jam/hari : ${angka(hematKwh)} kWh = ${rupiah(hematRp)}/bulan`, '',
    '_Tarif adalah ilustrasi golongan 1.300 VA — cek tagihan PLN untuk tarif golonganmu._',
  ].join('\n');
  return { perangkat, watt, jamPerHari: jam, tarif, kwhBulan: kwh, biayaBulan: biaya, kurangiJam: kurangi, hematKwh, hematRp, teks };
}

/** Bandingkan biaya beberapa perangkat sekaligus, diurutkan dari yang termahal. */
/** @param {Array<{ perangkat?: unknown, watt?: unknown, jamPerHari?: unknown }>} daftar 1-20 perangkat
 * @param {{ tarif?: unknown }} [opts]
 * @returns {{ tarif: number, totalKwh: number, totalBiaya: number, daftar: Array<{ perangkat: string, watt: number, jamPerHari: number, kwhBulan: number, biayaBulan: number }>, teks: string }} */
export function listrikBanding(daftar, opts = {}) {
  if (!Array.isArray(daftar) || daftar.length < 1 || daftar.length > 20) {
    throw new Error('Daftar perangkat harus berupa array 1-20 item { perangkat, watt, jamPerHari }.');
  }
  const tarif = cekRentang(opts?.tarif ?? TARIF_LISTRIK_DEFAULT, 'Tarif listrik per kWh', 100, 10_000);
  const hitung = daftar.map((item) => {
    const nama = String(item?.perangkat ?? '').trim();
    if (!nama || nama.length > 40) throw new Error('Nama perangkat wajib diisi (maks 40 karakter).');
    const watt = cekRentang(item?.watt, `Watt perangkat "${nama}"`, 1, 10_000);
    const jam = cekRentang(item?.jamPerHari, `Jam pemakaian "${nama}"`, 0, 24);
    const kwh = Math.round(watt * jam * 30) / 1000;
    return { perangkat: nama, watt, jamPerHari: jam, kwhBulan: kwh, biayaBulan: Math.round(kwh * tarif) };
  });
  hitung.sort((a, b) => b.biayaBulan - a.biayaBulan);
  const totalKwh = Math.round(hitung.reduce((t, h) => t + h.kwhBulan, 0) * 100) / 100;
  const totalBiaya = hitung.reduce((t, h) => t + h.biayaBulan, 0);
  const teks = [
    '⚡ *Perbandingan Biaya Listrik/Bulan* (termahal dulu)', '',
    ...hitung.map((h, i) => `◉ ${i + 1}. ${h.perangkat} — ${angka(h.kwhBulan)} kWh — ${rupiah(h.biayaBulan)}`),
    `◉ Total : ${angka(totalKwh)} kWh — *${rupiah(totalBiaya)}*`, '',
    `_Tarif dipakai ${rp(tarif, 2)}/kWh (ilustrasi golongan 1.300 VA); kurangi jam perangkat teratas untuk hemat paling terasa._`,
  ].join('\n');
  return { tarif, totalKwh, totalBiaya, daftar: hitung, teks };
}

// --- #481 panduan kompos & daur ulang ---

/** @type {Record<string, any>} */
const BANK_KOMPOS = {
  takakura: {
    nama: 'Takakura (kotak kompos)',
    waktuJadi: '±1-2 bulan',
    rasio: '1 bagian hijau : 2 bagian cokelat',
    hijau: ['sisa sayur', 'kulit buah', 'ampas kopi/teh'],
    cokelat: ['daun kering', 'sekam/serbuk gergaji', 'kertas kering'],
    langkah: [
      'Siapkan kotak kayu/plastik berlubang kecil + bak penampung di bawahnya',
      'Lapisi dasar dengan serabut kelapa/kapas/kain basah sebagai starter',
      'Mulai dengan lapisan bahan cokelat, lalu masukkan sampah dapur yang sudah ditiriskan',
      'Campur rasio ±1 hijau : 2 cokelat; tambahkan larutan fermen/EM4 agar cepat matang',
      'Aduk tiap 3-4 hari; jaga kelembapan seperti kain diperas — tidak menetes',
      'Panen ±1-2 bulan: hitam kecokelatan, gembur, bau tanah',
    ],
    tips: 'Lalat & bau busuk datang bila bahan terlalu basah — tambah bahan cokelat dan aduk lebih sering.',
  },
  lubang: {
    nama: 'Lubang gali di tanah',
    waktuJadi: '±2-4 bulan',
    rasio: '1 bagian hijau : 2 bagian cokelat',
    hijau: ['sampah dapur', 'sisa makanan nabati'],
    cokelat: ['tanah galian', 'daun kering', 'sekam'],
    langkah: [
      'Pilih tanah agak tinggi & jauh dari sumber air, gali lubang 50-100 cm',
      'Lapisi dasar dengan daun kering/sekam',
      'Masukkan sampah organik, tutup tiap lapisan dengan tanah/daun kering',
      'Tutup lubang dengan papan/terpal supaya hujan tidak masuk',
      'Biarkan 2-4 bulan; tanda jadi: tidak bau busuk & bahan sudah hancur',
      'Gali, ayak, dan gunakan untuk tanaman',
    ],
    tips: 'Jangan masukkan daging, tulang, atau minyak — mengundang hewan dan lambat terurai.',
  },
  ember: {
    nama: 'Ember kompos aerob',
    waktuJadi: '±1-3 bulan',
    rasio: '1 bagian hijau : 2 bagian cokelat',
    hijau: ['sampah dapur ditiriskan', 'kulit buah'],
    cokelat: ['tanah/daun kering', 'sekam', 'arang sekam'],
    langkah: [
      'Siapkan ember bertutup dengan lubang kecil di dasar + ember penampung cairan',
      'Lapis dasar dengan tanah/daun kering 3-5 cm',
      'Selang-seling sampah dapur dan bahan kering (rasio 1 : 2); tutup tiap kali selesai',
      'Aduk tiap 3-5 hari; bila bau, tambah bahan kering',
      'Kumpulkan cairan dari dasar — encerkan 1 : 10 menjadi pupuk cair',
      'Kompos matang ±1-3 bulan: hitam, gembur, tidak bau',
    ],
    tips: 'Potong sampah dapur lebih kecil supaya cepat terurai.',
  },
};
const KOMPOS_ALIAS = { lubangtanah: 'lubang', galilubang: 'lubang', galitanah: 'lubang' };
const DAFTAR_KOMPOS = Object.values(BANK_KOMPOS).map((k) => k.nama.split(' (')[0].toLowerCase()).join(', ');

/** Panduan kompos rumahan: langkah, rasio bahan hijau/cokelat, dan perkiraan waktu jadi. */
/** @param {unknown} [metode] 'takakura' | 'lubang' | 'ember' (default takakura)
 * @returns {{ metode: string, label: string, waktuJadi: string, rasio: string, hijau: string[], cokelat: string[], langkah: string[], tips: string, teks: string }} */
export function komposPanduan(metode = 'takakura') {
  const { kunci, data } = cariBank(metode, 'metode kompos', BANK_KOMPOS, KOMPOS_ALIAS, DAFTAR_KOMPOS);
  const teks = [
    `🌱 *Kompos Rumahan — ${data.nama}*`, '',
    `◉ Rasio bahan : ${data.rasio}`,
    `◉ Bahan hijau : ${data.hijau.join(', ')}`,
    `◉ Bahan cokelat : ${data.cokelat.join(', ')}`,
    `◉ Waktu jadi : ${data.waktuJadi}`, '',
    '*Langkah:*',
    ...data.langkah.map((s, i) => `◉ ${i + 1}. ${s}`),
    '', `_${data.tips}_`,
  ].join('\n');
  return {
    metode: kunci, label: data.nama, waktuJadi: data.waktuJadi, rasio: data.rasio,
    hijau: [...data.hijau], cokelat: [...data.cokelat], langkah: [...data.langkah], tips: data.tips, teks,
  };
}

/** @type {Record<string, any>} Bank daur ulang per bahan (cara, hasil, dan estimasi nilai). */
const BANK_DAURULANG = {
  plastikpet: {
    nama: 'Plastik PET (botol bening)',
    cara: ['Kosongkan, bilas, dan keringkan — jangan diremas bulat', 'Pisahkan tutup dari badan botol', 'Setorkan ke bank sampah/pengepul PET'],
    jadi: 'Benang, tas daur ulang, wadah, dan bahan botol baru',
    nilai: '±Rp 2-5 ribu/kg di bank sampah',
    catatan: 'Botol kotor atau berbau sering ditolak atau dinilai lebih murah.',
  },
  kardus: {
    nama: 'Kardus/kertas bekas',
    cara: ['Lepaskan lakban & staples', 'Pipihkan dan ikat per tumpukan', 'Setorkan ke bank sampah/pengepul kertas'],
    jadi: 'Kertas & kardus baru, bahan kerajinan',
    nilai: '±Rp 1.500-2.500/kg',
    catatan: 'Kardus basah atau berminyak (mis. kotak pizza) tidak layak daur ulang.',
  },
  kaca: {
    nama: 'Botol & toples kaca',
    cara: ['Cuci bersih dan pisahkan dari sampah umum', 'Bungkus pecahan dengan kertas/kardus agar aman', 'Setorkan ke bank sampah atau olah jadi wadah'],
    jadi: 'Kaca baru (bisa didaur ulang tanpa batas), vas, toples kecil',
    nilai: '±Rp 500-1.000/kg — kecil, tapi mengurangi timbunan sampah',
    catatan: 'Sebagian bank sampah menolak kaca pecah — tanyakan dulu.',
  },
  kaleng: {
    nama: 'Kaleng aluminium & baja',
    cara: ['Cuci bersih sisa isi', 'Remas agar hemat ruang', 'Setorkan ke pengepul aluminium/bank sampah'],
    jadi: 'Kaleng baru, komponen kendaraan, bahan konstruksi',
    nilai: 'Aluminium ±Rp 8-15 ribu/kg; kaleng baja lebih murah',
    catatan: 'Kaleng semprot yang masih berisi gas jangan diremas — bahaya meledak.',
  },
  jelantah: {
    nama: 'Minyak jelantah',
    cara: ['Dinginkan lalu masukkan ke wadah tertutup (botol air bekas)', 'Jangan pernah dibuang ke saluran air atau tanah', 'Setorkan ke gerakan pengumpulan jelantah/pengepul resmi'],
    jadi: 'Biodiesel, sabun cuci, dan lilin',
    nilai: '±Rp 8-10 ribu/liter pada program pengumpulan jelantah',
    catatan: '1 liter jelantah yang dibuang sembarangan bisa mencemari ribuan liter air.',
  },
  elektronik: {
    nama: 'Elektronik bekas (e-waste)',
    cara: ['Hapus data pribadi dari HP/laptop dulu', 'Kumpulkan terpisah dari sampah rumah', 'Drop ke titik e-waste resmi (drop box operator telko, pengepul lisensi)'],
    jadi: 'Pemulihan logam berharga (tembaga, emas, aluminium) & komponen',
    nilai: 'Tergantung jenis; HP rusak masih bernilai puluhan ribu',
    catatan: 'Jangan dibakar atau dibongkar sembarangan — ada baterai & bahan berbahaya.',
  },
  baterai: {
    nama: 'Baterai & aki bekas',
    cara: ['Tempeli ujung baterai dengan lakban', 'Simpan kering & terpisah dari benda logam', 'Setorkan ke drop box e-waste/toko yang menerima'],
    jadi: 'Pemulihan logam lithium, nikel, dan timbal',
    nilai: 'Umumnya tidak dihargai — ini soal keamanan limbah B3',
    catatan: 'Baterai yang dibuang sembarangan memicu kebakaran di TPA; aki ditangani pengepul khusus.',
  },
  kain: {
    nama: 'Kain & pakaian bekas',
    cara: ['Pisahkan yang layak pakai dan tidak layak', 'Layak pakai → donasi/bazar', 'Tak layak → potong jadi kain lap/grain bag; sisanya ke pengepul tekstil'],
    jadi: 'Kain lap, karpet, grain bag, dan tekstil daur ulang',
    nilai: 'Pakaian layak laku di bazar; tak layak ±Rp 1-2 ribu/kg di pengepul',
    catatan: 'Keringkan pakaian basah dulu bila mau disetor — basah kuyup cepat berjamur.',
  },
};
const DAURULANG_ALIAS = {
  pet: 'plastikpet', botolplastik: 'plastikpet', plastik: 'plastikpet', botolpet: 'plastikpet',
  minyakjelantah: 'jelantah', minyak: 'jelantah', ewaste: 'elektronik', elektronikbekas: 'elektronik',
  pakaian: 'kain', kainbekas: 'kain',
};
const DAFTAR_DAURULANG = Object.values(BANK_DAURULANG).map((d) => d.nama).join(', ');

/** Info daur ulang per bahan: cara penanganan, produk hasil daur ulang, dan estimasi nilai. */
/** @param {unknown} bahan
 * @returns {{ kunci: string, label: string, cara: string[], jadi: string, nilai: string, catatan: string, teks: string }} */
export function daurUlangInfo(bahan) {
  const { kunci, data } = cariBank(bahan, 'bahan daur ulang', BANK_DAURULANG, DAURULANG_ALIAS, DAFTAR_DAURULANG);
  const teks = [
    `♻️ *Daur Ulang — ${data.nama}*`, '',
    '*Cara:*',
    ...data.cara.map((c, i) => `◉ ${i + 1}. ${c}`),
    `◉ Bisa jadi : ${data.jadi}`,
    `◉ Estimasi nilai : ${data.nilai}`,
    `◉ Catatan : ${data.catatan}`, '',
    '_Harga di bank sampah/pengepul berbeda tiap daerah — anggap perkiraan._',
  ].join('\n');
  return { kunci, label: data.nama, cara: [...data.cara], jadi: data.jadi, nilai: data.nilai, catatan: data.catatan, teks };
}

// --- #482 pencatat tantangan aksi hijau (persisten per userId, aksihijau.json) ---

/** @type {Record<string, any>} Bank tantangan aksi hijau beserta target hari. */
export const BANK_TANTANGAN = {
  plastik: { label: 'Plastik-free 7 hari', targetHari: 7, deskripsi: 'Tolak kantong plastik, sedotan, dan stirofoam; bawa tas belanja sendiri.' },
  transport: { label: 'Naik transport umum', targetHari: 7, deskripsi: 'Ganti motor/mobil pribadi dengan KRL, TransJakarta, atau angkutan kota.' },
  listrik: { label: 'Hemat listrik', targetHari: 14, deskripsi: 'Cabut colokan tak terpakai, matikan lampu siang, kurangi AC/TV 2 jam sehari.' },
  kompos: { label: 'Kompos sampah dapur', targetHari: 21, deskripsi: 'Pisahkan sampah organik dan olah jadi kompos tiap hari.' },
  tumbler: { label: 'Bawa tumbler', targetHari: 14, deskripsi: 'Selalu bawa botol minum isi ulang — tanpa air kemasan baru.' },
};
const HIJAU_ALIAS = {
  plastikfree7hari: 'plastik', plastikfree: 'plastik', antiplastik: 'plastik',
  naiktransportumum: 'transport', transportumum: 'transport',
  hematlistrik: 'listrik', botolminum: 'tumbler', bawatumbler: 'tumbler',
};
const DAFTAR_HIJAU = Object.values(BANK_TANTANGAN).map((t) => t.label).join(', ');

const aksiStore = new JsonStore({ file: AKSIHIJAU_DB });
const aksiDb = aksiStore.load();
const simpanAksi = () => aksiStore.write(aksiDb);

/** @typedef {{ kunci: string, label: string, deskripsi: string, mulai: string, targetHari: number, status: 'aktif'|'selesai', cekin: string[] }} RecordHijau */

/** Panjang rantai cekin berturut-turut yang berakhir di tanggal cekin terakhir. @param {string[]} tanggal @returns {number} */
function hitungStreak(tanggal) {
  const s = [...tanggal].sort();
  if (s.length === 0) return 0;
  let streak = 1;
  for (let i = s.length - 1; i > 0; i--) {
    if (s[i - 1] === geserHari(s[i], -1)) streak++;
    else break;
  }
  return streak;
}

/** Mulai tantangan aksi hijau untuk pengguna (satu tantangan aktif per pengguna). */
/** @param {unknown} userId @param {unknown} tantangan @param {{ now?: number }} [opts] @returns {RecordHijau} */
export function hijauMulai(userId, tantangan, { now = Date.now() } = {}) {
  const id = cekUserId(userId);
  const { kunci, data } = cariBank(tantangan, 'tantangan', BANK_TANTANGAN, HIJAU_ALIAS, DAFTAR_HIJAU);
  const lama = aksiDb[id];
  if (lama && lama.status === 'aktif') {
    throw new Error(`Masih ada tantangan "*${lama.label}*" berjalan (${Number(lama.cekin?.length ?? 0)}/${lama.targetHari} hari). Selesaikan dulu atau hapus lewat perintah hapus aksi hijau.`);
  }
  /** @type {RecordHijau} */
  const rec = {
    kunci, label: data.label, deskripsi: data.deskripsi,
    mulai: wibTanggal(now), targetHari: data.targetHari, status: 'aktif', cekin: [],
  };
  aksiDb[id] = rec;
  simpanAksi();
  return salin(rec);
}

/** Cekin harian tantangan aksi hijau (maks 1× per hari, tidak boleh sebelum mulai / masa depan). */
/** @param {unknown} userId @param {unknown} [tanggal] YYYY-MM-DD (default hari ini WIB) @param {{ now?: number }} [opts] @returns {{ tanggal: string, label: string, cekinCount: number, targetHari: number, streak: number, selesai: boolean, teks: string }} */
export function hijauCekin(userId, tanggal, { now = Date.now() } = {}) {
  const id = cekUserId(userId);
  const rec = aksiDb[id];
  if (!rec) throw new Error('Belum ada tantangan aksi hijau. Mulai dulu dengan memilih tantangan.');
  if (rec.status === 'selesai') throw new Error(`Tantangan "*${rec.label}*" sudah selesai. Mulai tantangan baru bila mau.`);
  const hariIni = wibTanggal(now);
  const t = tanggal == null ? hariIni : tanggalValidIso(tanggal, 'Tanggal');
  if (t < rec.mulai) throw new Error(`Cekin tidak boleh sebelum tanggal mulai (${tanggalIndo(rec.mulai)}).`);
  if (t > hariIni) throw new Error('Tidak bisa cekin untuk tanggal yang belum datang.');
  if (rec.cekin.includes(t)) throw new Error(`Sudah cekin untuk ${tanggalIndo(t)} — cekin hanya 1× per hari.`);
  rec.cekin.push(t);
  rec.cekin.sort();
  const cekinCount = rec.cekin.length;
  if (cekinCount >= rec.targetHari) rec.status = 'selesai';
  simpanAksi();
  const streak = hitungStreak(rec.cekin);
  const selesai = rec.status === 'selesai';
  const teks = [
    `✅ *Cekin Aksi Hijau — ${rec.label}*`,
    `◉ Tanggal : ${tanggalIndo(t)}`,
    `◉ Progress : ${angka(cekinCount)}/${angka(rec.targetHari)} hari (streak ${angka(streak)} hari berturut)`,
    `◉ Sisa : ${angka(Math.max(0, rec.targetHari - cekinCount))} hari`,
    ...(selesai ? ['◉ Status : *SELESAI* 🎉 — tantangan berhasil, mulai yang baru bila mau.'] : []),
    '', `_${rec.deskripsi}_`,
  ].join('\n');
  return { tanggal: t, label: rec.label, cekinCount, targetHari: rec.targetHari, streak, selesai, teks };
}

/** Status tantangan aksi hijau pengguna: progress, streak, dan sisa hari. @param {unknown} userId @param {{ now?: number }} [opts] @returns {{ kunci: string, label: string, deskripsi: string, mulai: string, targetHari: number, status: 'aktif'|'selesai', cekinCount: number, hariBerjalan: number, streak: number, sisaHari: number, selesai: boolean, teks: string }} */
export function hijauStatus(userId, { now = Date.now() } = {}) {
  const rec = aksiDb[cekUserId(userId)];
  if (!rec) throw new Error('Belum ada tantangan aksi hijau. Mulai dulu dengan memilih tantangan.');
  const hariIni = wibTanggal(now);
  const hariBerjalan = Math.max(1, Math.floor((Date.parse(`${hariIni}T00:00:00Z`) - Date.parse(`${rec.mulai}T00:00:00Z`)) / DAY_MS) + 1);
  const cekinCount = rec.cekin.length;
  const r = {
    kunci: rec.kunci, label: rec.label, deskripsi: rec.deskripsi, mulai: rec.mulai,
    targetHari: rec.targetHari, status: rec.status, cekinCount, hariBerjalan,
    streak: hitungStreak(rec.cekin),
    sisaHari: Math.max(0, rec.targetHari - cekinCount),
    selesai: rec.status === 'selesai',
  };
  return { ...r, teks: formatHijauStatus(r) };
}

/** Hapus tantangan aksi hijau pengguna (beserta seluruh riwayat cekin). @param {unknown} userId @returns {{ dihapus: boolean, label: string }} */
export function hijauHapus(userId) {
  const id = cekUserId(userId);
  const rec = aksiDb[id];
  if (!rec) throw new Error('Tidak ada tantangan aksi hijau untuk dihapus.');
  delete aksiDb[id];
  simpanAksi();
  return { dihapus: true, label: rec.label };
}

/** @param {{ label: string, deskripsi: string, mulai: string, targetHari: number, cekinCount: number, hariBerjalan: number, streak: number, sisaHari: number, selesai: boolean }} hasil @returns {string} */
export function formatHijauStatus(hasil) {
  return [
    `🌿 *Tantangan Aksi Hijau — ${hasil.label}*`,
    `◉ Status : *${hasil.selesai ? 'SELESAI 🎉' : 'Berjalan'}*`,
    `◉ Mulai : ${tanggalIndo(hasil.mulai)} (hari ke-${angka(hasil.hariBerjalan)})`,
    `◉ Progress : ${angka(hasil.cekinCount)}/${angka(hasil.targetHari)} hari cekin`,
    `◉ Streak terakhir : ${angka(hasil.streak)} hari berturut`,
    `◉ Sisa : ${angka(hasil.sisaHari)} hari cekin lagi`, '',
    `_${hasil.deskripsi}_`,
  ].join('\n');
}

// --- #484 checklist perjalanan dengan anak ---

/** @type {Record<string, any>} Bank item khusus per kelompok usia anak. */
const BANK_ANAK = {
  '0-2': {
    label: '0-2 tahun (bayi/balita)',
    items: [
      'Gendongan/stroller',
      'Car seat (bila perjalanan pakai mobil)',
      'Susu formula/ASI + botol & termos air matang',
      'Mainan penghibur (buku kain, boneka)',
      'Obat nyamuk/krim anti nyamuk yang aman untuk bayi',
      'Tikar/blanko untuk tidur di perjalanan',
    ],
  },
  '3-6': {
    label: '3-6 tahun',
    items: [
      'Baju cadangan ekstra (mudah kotor saat main)',
      'Pispot/atur jadwal toilet sebelum & sesudah perjalanan',
      'Mainan favorit & buku aktivitas',
      'Snack & buah potong',
      'Kartu identitas di saku: nama anak + nomor HP orang tua',
      'Sunscreen anak & topi',
      'Sepatu nyaman anti-slip',
    ],
  },
  '7-12': {
    label: '7-12 tahun',
    items: [
      'Ransel kecil yang dia siapkan sendiri (kamu cek ulang)',
      'Buku, crayon, atau permainan portabel',
      'Botol minum isi ulang',
      'Sunscreen & topi',
      'Kesepakatan titik kumpul bila terpisah di keramaian',
      'Charger/power bank keluarga',
    ],
  },
  '13-17': {
    label: '13-17 tahun (remaja)',
    items: [
      'Ransel sendiri — biarkan dia mengurus, kamu cek ulang',
      'Charger, power bank, & earphone',
      'Dokumen digital: foto KTP/paspor/tiket di HP',
      'Uang saku sendiri + kesepakatan pengeluaran',
      'Obat pribadi yang biasa dia pakai',
      'Sunscreen & botol minum',
    ],
  },
};

const OBAT_ANAK = [
  'Termometer digital',
  'Obat penurun panas anak (paracetamol sirup — dosis sesuai usia/berat)',
  'ORS/cairan elektrolit (diare atau dehidrasi)',
  'Plester, kain perban, dan antiseptik luka',
  'Obat gatal/alergi sesuai usia (tanya apoteker)',
  'Salep luka luar',
  'Tisu basah & hand sanitizer',
];

/** Checklist perjalanan dengan anak: item per kelompok usia (0-2, 3-6, 7-12, 13-17) + estimasi jumlah pakaian & obat. */
/** @param {{ usiaAnak?: unknown, hari?: unknown }} [p] usiaAnak 0-17 tahun; hari 1-30 hari perjalanan
 * @returns {{ usiaAnak: number, kelompok: string, labelKelompok: string, hari: number, baju: { atasan: number, bawah: number, dalam: number, kaosKaki: number, jaket: number, popok: number|null }, obat: string[], checklist: Array<{ kategori: string, item: string, jumlah: string|null }>, disclaimer: string, teks: string }} */
export function anakChecklist(p = {}) {
  const masukan = p ?? {};
  const usia = cekRentang(masukan.usiaAnak, 'Usia anak', 0, 17, { bulat: true });
  const hari = cekRentang(masukan.hari, 'Jumlah hari perjalanan', 1, 30, { bulat: true });
  const kunci = usia <= 2 ? '0-2' : usia <= 6 ? '3-6' : usia <= 12 ? '7-12' : '13-17';
  const bank = BANK_ANAK[kunci];
  const baju = {
    atasan: hari * 2 + 1,
    bawah: hari + 1,
    dalam: hari * 2 + 1,
    kaosKaki: hari + 1,
    jaket: 1,
    popok: kunci === '0-2' ? hari * 8 : null,
  };
  /** @type {Array<{ kategori: string, item: string, jumlah: string|null }>} */
  const checklist = [
    { kategori: 'pakaian', item: 'Baju atasan', jumlah: `${angka(baju.atasan)} potong (2/hari + cadangan)` },
    { kategori: 'pakaian', item: 'Baju bawah', jumlah: `${angka(baju.bawah)} potong` },
    { kategori: 'pakaian', item: 'Pakaian dalam', jumlah: `${angka(baju.dalam)} potong` },
    { kategori: 'pakaian', item: 'Kaos kaki', jumlah: `${angka(baju.kaosKaki)} pasang` },
    { kategori: 'pakaian', item: 'Jaket/selimut tipis', jumlah: '1' },
  ];
  if (baju.popok) checklist.push({ kategori: 'pakaian', item: 'Popok', jumlah: `±${angka(baju.popok)} pcs (6-8/hari)` });
  for (const item of bank.items) checklist.push({ kategori: 'khusus usia', item, jumlah: null });
  for (const item of OBAT_ANAK) checklist.push({ kategori: 'kesehatan', item, jumlah: null });
  checklist.push({ kategori: 'dokumen', item: 'Kartu keluarga/akta kelahiran (sering diminta penginapan & transport)', jumlah: null });
  checklist.push({ kategori: 'dokumen', item: 'Foto dokumen & tiket tersimpan di HP (cadangan)', jumlah: null });
  const teks = [
    `🧳 *Checklist Perjalanan dengan Anak* (${bank.label}, ${angka(hari)} hari)`, '',
    '*Pakaian & perlengkapan:*',
    ...checklist.filter((c) => c.kategori === 'pakaian').map((c) => `◉ ${c.item} : ${c.jumlah}`),
    `*Khusus usia ${bank.label}:*`,
    ...checklist.filter((c) => c.kategori === 'khusus usia').map((c) => `◉ ${c.item}`),
    '*Kesehatan (obat anak):*',
    ...checklist.filter((c) => c.kategori === 'kesehatan').map((c) => `◉ ${c.item}`),
    '*Dokumen:*',
    ...checklist.filter((c) => c.kategori === 'dokumen').map((c) => `◉ ${c.item}`),
    '', DISCLAIMER_ANAK,
  ].join('\n');
  return {
    usiaAnak: usia, kelompok: kunci, labelKelompok: bank.label, hari, baju, obat: [...OBAT_ANAK],
    checklist, disclaimer: DISCLAIMER_ANAK, teks,
  };
}
