// Fitur kesehatan harian (data tanam & in-memory, tanpa jaringan): log makanan
// per pengguna, persen lemak tubuh metode US Navy, skor risiko diabetes gaya
// FINDRISC-lite, peregangan & senam pagi, jadwal olahraga mingguan, log tidur,
// dan MPASI. Semua edukasi umum, bukan diagnosis; keluhan serius tetap ke
// dokter/puskesmas.
// Dipakai command .logmakan, .lemak, .diabetes, .senam, .olahraga2, .sleeplog,
// dan .mpasi.

const WIB_MS = 7 * 3_600_000;

/** Batas log makanan per hari WIB. */
export const MAX_LOG_HARI = 20;
/** Batas entri log tidur yang tersimpan per pengguna. */
export const MAX_TIDUR_ENTRI = 30;

export const DISCLAIMER_SEHAT3 = 'Fitur ini bersifat edukasi umum, bukan diagnosis atau resep medis; bila ada keluhan atau kondisi khusus, periksa ke dokter atau puskesmas.';

const angka = (nilai) => Number(nilai).toLocaleString('id-ID', { maximumFractionDigits: 2 });

/** @param {number} nilai */
const bulat1 = (nilai) => Number(nilai.toFixed(1));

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

/** Tanggal & jam WIB (UTC+7); hari berganti pukul 00.00 WIB, bukan UTC. @param {unknown} waktu @returns {{ tanggal: string, jam: string }} */
function waktuWib(waktu) {
  const n = Number(waktu);
  if (!Number.isFinite(n)) throw new Error('Waktu harus angka timestamp.');
  const d = new Date(n + WIB_MS);
  return { tanggal: d.toISOString().slice(0, 10), jam: d.toISOString().slice(11, 16) };
}

/** @param {unknown} userId @returns {string} */
function cekUserId(userId) {
  const id = String(userId ?? '').trim();
  if (!id) throw new Error('User ID wajib diisi.');
  return id;
}

// --- #366 log makanan harian (in-memory per pengguna) ---

/** @typedef {{ id: number, makanan: string, kalori: number, tanggal: string, jam: string, t: number }} EntriLogMakan */

/** @type {Map<string, EntriLogMakan[]>} */
const logMakanMap = new Map();
let idLogTerakhir = 0;

/** Catat satu makanan ke log harian pengguna (maks 20 entri per hari WIB, id otomatis). */
/** @param {unknown} userId @param {{ makanan?: unknown, kalori?: unknown }} [data] @param {{ now?: number }} [opts] @returns {EntriLogMakan} */
export function logMakan(userId, data = {}, { now = Date.now() } = {}) {
  const id = cekUserId(userId);
  const makanan = String(data.makanan ?? '').trim();
  if (!makanan || makanan.length > 60) throw new Error('Nama makanan wajib diisi (maks 60 karakter).');
  const kalori = cekRentang(data.kalori, 'Kalori', 1, 5000, { bulat: true });
  const waktu = waktuWib(now);
  const daftar = logMakanMap.get(id) ?? [];
  if (daftar.filter((e) => e.tanggal === waktu.tanggal).length >= MAX_LOG_HARI) {
    throw new Error(`Log makan hari ini sudah ${MAX_LOG_HARI} entri (maks/hari). Bersihkan dulu dengan .logmakan bersih.`);
  }
  /** @type {EntriLogMakan} */
  const entri = { id: ++idLogTerakhir, makanan, kalori, tanggal: waktu.tanggal, jam: waktu.jam, t: Number(now) };
  daftar.push(entri);
  logMakanMap.set(id, daftar);
  return entri;
}

/** Log makan hari WIB ini: total kalori + daftar entri (null bila belum ada). @param {unknown} userId @param {number} [now] @returns {{ tanggal: string, jumlah: number, total: number, makan: EntriLogMakan[] } | null} */
export function logHari(userId, now = Date.now()) {
  const waktu = waktuWib(now);
  const hari = (logMakanMap.get(cekUserId(userId)) ?? []).filter((e) => e.tanggal === waktu.tanggal);
  if (hari.length === 0) return null;
  return { tanggal: waktu.tanggal, jumlah: hari.length, total: hari.reduce((t, e) => t + e.kalori, 0), makan: hari };
}

/** Hapus log makan hari WIB ini saja; catatan hari sebelumnya tetap tersimpan. @param {unknown} userId @param {number} [now] @returns {{ tanggal: string, dihapus: number, sisa: number }} */
export function logBersih(userId, now = Date.now()) {
  const waktu = waktuWib(now);
  const daftar = logMakanMap.get(cekUserId(userId)) ?? [];
  const sisa = daftar.filter((e) => e.tanggal !== waktu.tanggal);
  logMakanMap.set(String(userId ?? '').trim(), sisa);
  return { tanggal: waktu.tanggal, dihapus: daftar.length - sisa.length, sisa: sisa.length };
}

/** @param {ReturnType<typeof logHari>} hasil @returns {string} */
export function formatLogHari(hasil) {
  if (!hasil) return 'Belum ada log makan hari ini. Catat dengan .logmakan <nama makanan> <kalori>.';
  return [
    `🍛 *Log Makanan ${hasil.tanggal}*`,
    `◉ Total : ${angka(hasil.total)} kkal dari ${hasil.jumlah} entri`,
    ...hasil.makan.map((e) => `◉ ${e.jam.replace(':', '.')} — ${e.makanan} (${angka(e.kalori)} kkal)`),
    '', '_Kalori adalah perkiraan yang kamu isi sendiri; pakai label kemasan atau aplikasi gizi bila butuh angka teliti._',
  ].join('\n');
}

// --- #367 persen lemak tubuh (US Navy, lingkar pinggang) ---

/** @typedef {{ kategori: string, dari: number, hingga: number|null }} AmbangLemak */

/** @type {Record<string, AmbangLemak[]>} Ambang persen lemak umum (ACE) per jenis kelamin. */
const AMBANG_LEMAK = {
  l: [
    { kategori: 'Essential', dari: 2, hingga: 5 }, { kategori: 'Athlet', dari: 6, hingga: 13 },
    { kategori: 'Fitness', dari: 14, hingga: 17 }, { kategori: 'Average', dari: 18, hingga: 24 },
    { kategori: 'Obese', dari: 25, hingga: null },
  ],
  p: [
    { kategori: 'Essential', dari: 10, hingga: 13 }, { kategori: 'Athlet', dari: 14, hingga: 20 },
    { kategori: 'Fitness', dari: 21, hingga: 24 }, { kategori: 'Average', dari: 25, hingga: 31 },
    { kategori: 'Obese', dari: 32, hingga: null },
  ],
};

/** @type {Record<string, string>} */
const AMBANG_LEMAK_TEKS = {
  l: '(pria): Essential 2-5, Athlet 6-13, Fitness 14-17, Average 18-24, Obese ≥25',
  p: '(wanita): Essential 10-13, Athlet 14-20, Fitness 21-24, Average 25-31, Obese ≥32',
};

/** @param {unknown} jenisKelamin @returns {'l'|'p'} */
function resolveKelamin(jenisKelamin) {
  const k = norm(jenisKelamin);
  if (['l', 'lk', 'laki', 'lakilaki', 'lelaki', 'pria', 'cowok', 'm'].includes(k)) return 'l';
  if (['p', 'pr', 'perempuan', 'wanita', 'cewek', 'f'].includes(k)) return 'p';
  throw new Error(`Jenis kelamin "${String(jenisKelamin ?? '')}" tidak dikenal. Pilihan: l (laki-laki), p (perempuan).`);
}

/** Persen lemak tubuh metode US Navy dari lingkar pinggang, leher, tinggi (+pinggul wajib untuk wanita). */
/** @param {{ jenisKelamin?: unknown, pinggangCm?: unknown, leherCm?: unknown, tinggiCm?: unknown, pinggulCm?: unknown }} p
 * @returns {{ jenisKelamin: 'l'|'p', pinggangCm: number, leherCm: number, tinggiCm: number, pinggulCm: number|null, persenLemak: number, kategori: string, ambang: string, catatan: string }} */
export function lemakPinggang(p = {}) {
  const masukan = p ?? {};
  const kelamin = resolveKelamin(masukan.jenisKelamin);
  const pinggang = cekRentang(masukan.pinggangCm, 'Lingkar pinggang', 40, 200);
  const leher = cekRentang(masukan.leherCm, 'Lingkar leher', 20, 100);
  const tinggi = cekRentang(masukan.tinggiCm, 'Tinggi badan', 100, 250);
  const pinggul = kelamin === 'p' ? cekRentang(masukan.pinggulCm, 'Lingkar pinggul (wajib untuk wanita)', 40, 250) : null;
  if (pinggang <= leher) throw new Error('Lingkar pinggang harus lebih besar dari lingkar leher.');
  const raw = kelamin === 'l'
    ? 495 / (1.0324 - 0.19077 * Math.log10(pinggang - leher) + 0.15456 * Math.log10(tinggi)) - 450
    : 495 / (1.29579 - 0.35004 * Math.log10(pinggang + (pinggul ?? 0) - leher) + 0.221 * Math.log10(tinggi)) - 450;
  const persen = bulat1(raw);
  const kategori = AMBANG_LEMAK[kelamin].find((a) => persen >= a.dari && (a.hingga === null || persen <= a.hingga))?.kategori
    ?? AMBANG_LEMAK[kelamin][AMBANG_LEMAK[kelamin].length - 1].kategori;
  return {
    jenisKelamin: kelamin, pinggangCm: pinggang, leherCm: leher, tinggiCm: tinggi, pinggulCm: pinggul,
    persenLemak: persen, kategori, ambang: AMBANG_LEMAK_TEKS[kelamin],
    catatan: 'Formula US Navy; akurasi ±3-4% dibanding alat laboratorium. Ukur pagi hari, meter menempel kulit tanpa menekan, pinggang di titik terlebar (±2 cm di atas pusar).',
  };
}

/** @param {ReturnType<typeof lemakPinggang>|null} hasil @returns {string} */
export function formatLemak(hasil) {
  if (!hasil) return '';
  const lingkar = hasil.jenisKelamin === 'l'
    ? `pinggang ${hasil.pinggangCm}, leher ${hasil.leherCm}, tinggi ${hasil.tinggiCm} cm (pria)`
    : `pinggang ${hasil.pinggangCm}, pinggul ${hasil.pinggulCm}, leher ${hasil.leherCm}, tinggi ${hasil.tinggiCm} cm (wanita)`;
  return [
    '📏 *Persen Lemak Tubuh (US Navy)*', '',
    `◉ Lingkar : ${lingkar}`,
    `◉ Persen lemak : ±${angka(hasil.persenLemak)}%`,
    `◉ Kategori : *${hasil.kategori}*`,
    `◉ Ambang ${hasil.ambang}`, '', `_${hasil.catatan} ${DISCLAIMER_SEHAT3}_`,
  ].join('\n');
}

// --- #368 skor risiko diabetes (FINDRISC-lite, edukasi) ---

/** @type {Record<'rendah'|'sedang'|'tinggi', string[]>} */
const SARAN_DIABETES = {
  rendah: [
    'Pertahankan berat badan sehat dan aktivitas fisik ±150 menit per minggu.',
    'Batasi minuman manis, gorengan, dan jajan malam.',
    'Ikut medical check-up berkala sesuai usia.',
  ],
  sedang: [
    'Bila berat badan berlebih, target turun 5-7% dalam 6 bulan — risikonya turun jauh.',
    'Jalan cepat 30 menit sehari, minimal 5 hari seminggu.',
    'Cek gula darah puasa; bila ≥126 mg/dL atau ada gejala (sering haus, sering kencing, berat turun), periksa ke dokter.',
  ],
  tinggi: [
    'Periksakan gula darah (puasa, 2 jam setelah makan, atau HbA1c) di puskesmas/klinik.',
    'Mulai sekarang: kurangi gula & karbohidrat olahan, tambah sayur, gerak rutin.',
    'Bila sudah terdiagnosis prediabetes/diabetes, jalani program dari dokter tanpa menunggu gejala.',
  ],
};

/** Poin riwayat keluarga: 0 tidak ada; 3 keluarga jauh (kakek/nenek/om/tante); 5 keluarga dekat (orang tua/saudara kandung). @param {unknown} nilai @returns {number} */
function skorKeluarga(nilai) {
  if (nilai == null || nilai === false) return 0;
  if (nilai === true) return 5;
  const k = norm(nilai);
  if (['tidak', 'tidakada'].includes(k)) return 0;
  if (['jauh', 'kakek', 'nenek', 'om', 'tante', 'sepupu'].includes(k)) return 3;
  return 5;
}

/** @param {unknown} nilai @returns {0|2} */
function skorYaTidak(nilai) {
  if (nilai == null || nilai === false) return 0;
  if (nilai === true) return 2;
  return ['tidak', 'tidakada', 'false', '0'].includes(norm(nilai)) ? 0 : 2;
}

/** Poin aktivitas fisik: 0 aktif rutin; 1 sedang/kadang; 2 tidak aktif (default bila kosong). @param {unknown} nilai @returns {0|1|2} */
function skorAktif(nilai) {
  if (nilai === true) return 0;
  if (nilai == null || nilai === false) return 2;
  const k = norm(nilai);
  if (['aktif', 'rutin', 'ya', 'sering', 'true'].includes(k)) return 0;
  if (['sedang', 'kadang', 'jarang'].includes(k)) return 1;
  return 2;
}

/** Skor risiko diabetes tipe 2 gaya FINDRISC versi ringkas (maks 16): umur 0-4, IMT 0-3, keluarga 0-5, hipertensi 0-2, aktivitas 0-2. */
/** @param {{ umur?: unknown, bmi?: unknown, riwayatKeluarga?: unknown, hipertensi?: unknown, aktifFisik?: unknown }} p
 * @returns {{ skor: number, maks: 16, kategori: 'rendah'|'sedang'|'tinggi', rincian: { umur: number, bmi: number, keluarga: number, hipertensi: number, aktivitas: number }, saran: string[], disclaimer: string }} */
export function risikoDiabetes(p = {}) {
  const masukan = p ?? {};
  const umur = cekRentang(masukan.umur, 'Umur', 10, 100, { bulat: true });
  const bmi = cekRentang(masukan.bmi, 'IMT/BMI', 12, 60);
  const pUmur = umur < 45 ? 0 : umur < 55 ? 1 : umur < 65 ? 2 : umur < 75 ? 3 : 4;
  const pBmi = bmi < 25 ? 0 : bmi < 30 ? 1 : bmi < 35 ? 2 : 3;
  const pKeluarga = skorKeluarga(masukan.riwayatKeluarga);
  const pHipertensi = skorYaTidak(masukan.hipertensi);
  const pAktif = skorAktif(masukan.aktifFisik);
  const skor = pUmur + pBmi + pKeluarga + pHipertensi + pAktif;
  const kategori = skor >= 12 ? 'tinggi' : skor >= 6 ? 'sedang' : 'rendah';
  return {
    skor, maks: 16, kategori,
    rincian: { umur: pUmur, bmi: pBmi, keluarga: pKeluarga, hipertensi: pHipertensi, aktivitas: pAktif },
    saran: SARAN_DIABETES[kategori],
    disclaimer: `Skor ini alat edukasi gaya FINDRISC versi ringkas, bukan diagnosis diabetes. ${DISCLAIMER_SEHAT3}`,
  };
}

/** @param {ReturnType<typeof risikoDiabetes>|null} hasil @returns {string} */
export function formatDiabetes(hasil) {
  if (!hasil) return '';
  const r = hasil.rincian;
  return [
    '🩸 *Skor Risiko Diabetes (FINDRISC-lite)*', '',
    `◉ Umur : +${r.umur}`, `◉ IMT : +${r.bmi}`, `◉ Riwayat keluarga : +${r.keluarga}`,
    `◉ Hipertensi : +${r.hipertensi}`, `◉ Aktivitas fisik kurang : +${r.aktivitas}`,
    `◉ Skor : ${hasil.skor} dari ${hasil.maks} — kategori *${hasil.kategori}*`, '',
    ...hasil.saran.map((s) => `◉ ${s}`), '', `_${hasil.disclaimer}_`,
  ].join('\n');
}

// --- #369 peregangan & senam pagi ---

/** @typedef {{ gerakan: string, durasiDetik: number }} GerakanDasar */

/** @type {Record<string, GerakanDasar[]>} */
const BANK_PEREGANGAN = {
  pagi: [
    { gerakan: 'Tarik napas dalam sambil mengangkat kedua lengan ke atas', durasiDetik: 30 },
    { gerakan: 'Menunduk lalu buka dada (cat-cow berdiri)', durasiDetik: 40 },
    { gerakan: 'Putar dan miringkan leher kiri-kanan perlahan', durasiDetik: 30 },
    { gerakan: 'Regangkan dada & bahu, jari terkunci di belakang punggung', durasiDetik: 40 },
    { gerakan: 'Miringkan badan ke kiri & kanan, tangan di pinggang', durasiDetik: 40 },
    { gerakan: 'Menunduk menyentuh ujung kaki (hamstring)', durasiDetik: 40 },
    { gerakan: 'Jongkat ringan membuka pinggul', durasiDetik: 30 },
    { gerakan: 'Mars di tempat untuk mengaktifkan tubuh', durasiDetik: 30 },
  ],
  kerja: [
    { gerakan: 'Putar bahu ke belakang 10 kali', durasiDetik: 30 },
    { gerakan: 'Miringkan kepala ke bahu (regang leher), ganti sisi', durasiDetik: 40 },
    { gerakan: 'Regangkan pergelangan tangan & jari, ganti tangan', durasiDetik: 40 },
    { gerakan: 'Berdiri, regangkan kedua lengan ke atas', durasiDetik: 40 },
    { gerakan: 'Putaran badan sambil duduk (spinal twist), ganti sisi', durasiDetik: 40 },
    { gerakan: 'Berdiri lalu duduk tanpa menolong tangan 10 kali', durasiDetik: 40 },
    { gerakan: 'Jalan di tempat atau keliling ruangan', durasiDetik: 60 },
  ],
  olahraga: [
    { gerakan: 'Jogging di tempat', durasiDetik: 60 },
    { gerakan: 'Putaran lengan maju-mundur (arm circles)', durasiDetik: 40 },
    { gerakan: 'High knees ringan', durasiDetik: 40 },
    { gerakan: 'Lunge berjalan dengan putaran badan', durasiDetik: 60 },
    { gerakan: 'Ayun kaki depan-belakang, ganti kaki', durasiDetik: 40 },
    { gerakan: 'Squat lambat pemanasan', durasiDetik: 40 },
    { gerakan: 'Langkah samping ringan (side shuffle)', durasiDetik: 40 },
    { gerakan: 'Lompat kecil (ankle hops) untuk mengaktifkan betis', durasiDetik: 40 },
  ],
  malam: [
    { gerakan: 'Duduk santai, napas 4-7-8 (tarik 4, tahan 7, buang 8)', durasiDetik: 60 },
    { gerakan: 'Dagu ke dada (regang leher belakang)', durasiDetik: 40 },
    { gerakan: 'Duduk di tumit, lengan lurus ke depan (child pose)', durasiDetik: 60 },
    { gerakan: 'Berbaring, lutut jatuh ke kiri-kanan (supine twist)', durasiDetik: 60 },
    { gerakan: 'Regang hamstring berbaring pakai handuk, ganti kaki', durasiDetik: 60 },
    { gerakan: 'Pada kaki (butterfly pose)', durasiDetik: 40 },
    { gerakan: 'Berbaring, napas perut untuk menenangkan', durasiDetik: 60 },
  ],
};

/** @type {Record<string, string>} */
const LABEL_PEREGANGAN = {
  pagi: 'Peregangan pagi (bangun)', kerja: 'Peregangan sela kerja di meja',
  olahraga: 'Pemanasan sebelum olahraga', malam: 'Peregangan malam sebelum tidur',
};

/** Rangkaian peregangan sesuai konteks (6-8 gerakan bernomor). */
/** @param {unknown} konteks 'pagi'|'kerja'|'olahraga'|'malam'
 * @returns {{ konteks: string, label: string, gerakan: Array<{ no: number, gerakan: string, durasiDetik: number }>, totalDetik: number, catatan: string }} */
export function peregangan(konteks) {
  const k = norm(konteks);
  const bank = BANK_PEREGANGAN[k];
  if (!bank) throw new Error(`Konteks "${String(konteks ?? '')}" tidak dikenal. Pilihan: pagi, kerja, olahraga, malam.`);
  const gerakan = bank.map((g, i) => ({ no: i + 1, gerakan: g.gerakan, durasiDetik: g.durasiDetik }));
  return {
    konteks: k, label: LABEL_PEREGANGAN[k] ?? 'Peregangan', gerakan,
    totalDetik: bank.reduce((t, g) => t + g.durasiDetik, 0),
    catatan: 'Tahan tiap posisi tanpa memantul; jangan sampai nyeri tajam dan napas tetap lancar, bukan ditahan.',
  };
}

/** @type {GerakanDasar[]} Senam pagi ringkas ala SKJ (tiap langkah 4×8 hitungan). */
const SENAM_PAGI = [
  { gerakan: 'Berdiri tegak, angkat lengan sambil tarik napas, turunkan sambil buang', durasiDetik: 30 },
  { gerakan: 'Tangan di atas kepala, condongkan badan ke kiri-kanan bergantian', durasiDetik: 30 },
  { gerakan: 'Tangan lurus ke depan, putar badan ke kiri-kanan', durasiDetik: 30 },
  { gerakan: 'Tangan di pinggang, gerakkan pinggang melingkar', durasiDetik: 30 },
  { gerakan: 'Lunge ke samping, kedua tangan sejajar bahu (regang paha)', durasiDetik: 40 },
  { gerakan: 'Jongkat dengan tumit menempel, lutut selebar bahu', durasiDetik: 30 },
  { gerakan: 'Push-up berdiri menumpu di dinding atau pohon', durasiDetik: 30 },
  { gerakan: 'Lari di tempat dengan lutut terangkat', durasiDetik: 40 },
];


/** Senam pagi ringkas 8 langkah gaya SKJ. */
/** @returns {ReturnType<typeof peregangan>} */
export function senamPagi() {
  const gerakan = SENAM_PAGI.map((g, i) => ({ no: i + 1, gerakan: g.gerakan, durasiDetik: g.durasiDetik }));
  return {
    konteks: 'senam', label: 'Senam pagi ringkas (gaya SKJ)', gerakan,
    totalDetik: SENAM_PAGI.reduce((t, g) => t + g.durasiDetik, 0),
    catatan: 'Lakukan tiap langkah dengan hitungan 4×8, gerakan santai tanpa terburu-buru. Bila badan masih kaku, mulai lebih perlahan.',
  };
}

/** @param {ReturnType<typeof peregangan>|null} hasil @returns {string} */
export function formatPeregangan(hasil) {
  if (!hasil) return '';
  return [
    `🤸 *${hasil.label}*`, '',
    ...hasil.gerakan.map((g) => `◉ ${g.no}. ${g.gerakan} — ${g.durasiDetik} detik`),
    '', `◉ Total : ±${Math.round(hasil.totalDetik / 60)} menit`,
    `_${hasil.catatan} ${DISCLAIMER_SEHAT3}_`,
  ].join('\n');
}

// --- #370 jadwal olahraga mingguan ---

const NAMA_HARI = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Minggu'];

/** @type {Record<string, string[]>} */
const SESI_JENIS = {
  kardio: [
    'Jalan cepat / lari ringan 30-45 menit (zona 2, masih bisa ngobrol)',
    'Sepeda statis / sepeda santai / renang 30-45 menit',
    'Interval ringan: 6 × (1 menit cepat + 2 menit santai)',
  ],
  beban: [
    'Tubuh atas: push-up + baris + bahu, 4 gerakan × 3 set',
    'Tubuh bawah: squat + lunge + hip hinge, 4 gerakan × 3 set',
    'Seluruh tubuh + inti (plank), 5 gerakan × 3 set',
  ],
};

/** Jadwal latihan 7 hari; hari latihan disebar rata dengan hari istirahat di sela. */
/** @param {{ hariAktif?: unknown, jenis?: unknown }} p hariAktif 1-7, jenis 'kardio'|'beban'|'campuran'
 * @returns {{ jenis: 'kardio'|'beban'|'campuran', hariAktif: number, hariIstirahat: number, jadwal: Array<{ hari: number, namaHari: string, jenis: 'latihan'|'istirahat', detail: string, menit: number }>, catatan: string }} */
export function jadwalOlahraga(p = {}) {
  const masukan = p ?? {};
  const hariAktif = cekRentang(masukan.hariAktif, 'Jumlah hari aktif', 1, 7, { bulat: true });
  const j = norm(masukan.jenis);
  const jenis = j === 'kardio' || j === 'beban' || j === 'campuran' ? j : null;
  if (!jenis) throw new Error(`Jenis latihan "${String(masukan.jenis ?? '')}" tidak dikenal. Pilihan: kardio, beban, campuran.`);
  const jadwal = [];
  const langkah = 7 / hariAktif;
  let sesiKe = 0;
  for (let hari = 1; hari <= 7; hari++) {
    if (sesiKe < hariAktif && hari === Math.floor((sesiKe + 0.5) * langkah) + 1) {
      sesiKe++;
      const idx = Math.floor((sesiKe - 1) / 2) % 3;
      const detail = jenis === 'campuran'
        ? (sesiKe % 2 === 1 ? SESI_JENIS.kardio[idx] : SESI_JENIS.beban[idx])
        : SESI_JENIS[jenis][(sesiKe - 1) % 3];
      jadwal.push({ hari, namaHari: NAMA_HARI[hari - 1], jenis: 'latihan', detail, menit: jenis === 'kardio' ? 40 : 45 });
    } else {
      jadwal.push({
        hari, namaHari: NAMA_HARI[hari - 1], jenis: 'istirahat',
        detail: 'Istirahat aktif: jalan santai, peregangan, atau urusan rumah yang bikin bergerak', menit: 0,
      });
    }
  }
  return {
    jenis, hariAktif, hariIstirahat: 7 - hariAktif, jadwal,
    catatan: 'Hari istirahat tetap bergerak ringan. Naikkan beban/durasi bertahap tiap 1-2 minggu; tidur & protein cukup mempercepat pemulihan.',
  };
}

/** @param {ReturnType<typeof jadwalOlahraga>|null} hasil @returns {string} */
export function formatJadwalOlahraga(hasil) {
  if (!hasil) return '';
  return [
    `📅 *Jadwal Olahraga Seminggu* (${hasil.jenis}, ${hasil.hariAktif} hari latihan)`, '',
    ...hasil.jadwal.map((d) => `◉ ${d.namaHari} — ${d.jenis === 'latihan' ? `Latihan: ${d.detail} (±${d.menit} menit)` : d.detail}`),
    '', `_${hasil.catatan} ${DISCLAIMER_SEHAT3}_`,
  ].join('\n');
}

// --- #371 log tidur (in-memory per pengguna, maks 30 entri) ---

/** @typedef {{ tidur: string, bangun: string, durasiJam: number, kualitas: 'kurang'|'ideal'|'berlebih', tanggal: string, t: number }} EntriTidur */

/** @type {Map<string, EntriTidur[]>} */
const tidurMap = new Map();

const KUALITAS_TEKS = { kurang: '<6 jam', ideal: '6-8 jam', berlebih: '>8 jam' };

const REGEX_JAM = /^([01]?\d|2[0-3]):([0-5]\d)$/;

/** @param {unknown} nilai @param {string} nama @returns {number} menit sejak 00:00 */
function parseJamMenit(nilai, nama) {
  const m = REGEX_JAM.exec(String(nilai ?? '').trim());
  if (!m) throw new Error(`${nama} harus format HH:mm (contoh 22:30).`);
  return Number(m[1]) * 60 + Number(m[2]);
}

/** @param {number} menit @returns {string} */
function keTeksJam(menit) {
  return `${String(Math.floor(menit / 60)).padStart(2, '0')}:${String(menit % 60).padStart(2, '0')}`;
}

/** @param {number} jam @returns {'kurang'|'ideal'|'berlebih'} */
function kualitasTidur(jam) {
  return jam < 6 ? 'kurang' : jam <= 8 ? 'ideal' : 'berlebih';
}

/** Catat satu sesi tidur; durasi otomatis dihitung (melewati tengah malam tetap benar). Jam tidur = jam bangun dihitung 0 jam. */
/** @param {unknown} userId @param {{ jamTidur?: unknown, jamBangun?: unknown }} [data] @param {{ now?: number }} [opts] @returns {EntriTidur} */
export function tidurCatat(userId, data = {}, { now = Date.now() } = {}) {
  const id = cekUserId(userId);
  const tidurMin = parseJamMenit(data.jamTidur, 'Jam tidur');
  const bangunMin = parseJamMenit(data.jamBangun, 'Jam bangun');
  const durasiJam = bulat1(((bangunMin - tidurMin + 1440) % 1440) / 60);
  /** @type {EntriTidur} */
  const entri = {
    tidur: keTeksJam(tidurMin), bangun: keTeksJam(bangunMin), durasiJam,
    kualitas: kualitasTidur(durasiJam), tanggal: waktuWib(now).tanggal, t: Number(now),
  };
  const daftar = tidurMap.get(id) ?? [];
  daftar.push(entri);
  if (daftar.length > MAX_TIDUR_ENTRI) daftar.shift();
  tidurMap.set(id, daftar);
  return entri;
}

/** Rata-rata durasi 7 catatan tidur terakhir (null bila belum ada catatan). */
/** @param {unknown} userId @returns {{ jumlah: number, rataRata: number, kualitas: 'kurang'|'ideal'|'berlebih', totalCatatan: number } | null} */
export function tidurRata(userId) {
  const daftar = tidurMap.get(cekUserId(userId)) ?? [];
  if (daftar.length === 0) return null;
  const terakhir = daftar.slice(-7);
  const rata = terakhir.reduce((t, e) => t + e.durasiJam, 0) / terakhir.length;
  return { jumlah: terakhir.length, rataRata: bulat1(rata), kualitas: kualitasTidur(rata), totalCatatan: daftar.length };
}

/** @param {EntriTidur|null} entri @returns {string} */
export function formatTidurCatat(entri) {
  if (!entri) return '';
  return [
    '🛌 *Catatan Tidur*', '',
    `◉ Tidur ${entri.tidur.replace(':', '.')} → bangun ${entri.bangun.replace(':', '.')}`,
    `◉ Durasi : ${angka(entri.durasiJam)} jam — kualitas *${entri.kualitas}* (${KUALITAS_TEKS[entri.kualitas]})`,
    '', '_Jam tidur & bangun yang konsisten tiap hari memperbaiki kualitas tidur lebih dari sekadar panjangnya._',
  ].join('\n');
}

/** @param {ReturnType<typeof tidurRata>} hasil @returns {string} */
export function formatTidurRata(hasil) {
  if (!hasil) return 'Belum ada catatan tidur. Mulai dengan .sleeplog <jamTidur> <jamBangun>.';
  return [
    `📊 *Rata-rata Tidur* (${hasil.jumlah} catatan terakhir)`, '',
    `◉ Rata-rata durasi : ${angka(hasil.rataRata)} jam`,
    `◉ Kualitas : *${hasil.kualitas}* (${KUALITAS_TEKS[hasil.kualitas]})`,
    `◉ Total catatan : ${hasil.totalCatatan} (maks ${MAX_TIDUR_ENTRI})`,
    '', `_${DISCLAIMER_SEHAT3}_`,
  ].join('\n');
}

// --- #372 MPASI (makanan pendamping ASI) ---

/** @typedef {{ menu: string, bahan: string[] }} MenuMpasi */

/** Bank menu MPASI rumahan per kelompok usia; masak tanpa garam/gula tambahan. */
/** @type {Record<string, MenuMpasi[]>} */
export const BANK_MPASI = {
  '6-8': [
    { menu: 'bubur beras ASI', bahan: ['beras', 'ASI'] }, { menu: 'bubur labu kuning', bahan: ['labu kuning', 'beras'] },
    { menu: 'bubur wortel kentang', bahan: ['wortel', 'kentang'] }, { menu: 'puree pisang', bahan: ['pisang ambon matang'] },
    { menu: 'bubur ayam lumat', bahan: ['dada ayam', 'beras'] }, { menu: 'bubur hati ayam', bahan: ['hati ayam', 'beras'] },
    { menu: 'bubur tempe lumat', bahan: ['tempe', 'beras'] }, { menu: 'bubur brokoli kentang', bahan: ['brokoli', 'kentang'] },
    { menu: 'bubur ikan nila', bahan: ['daging ikan nila', 'beras'] }, { menu: 'bubur kuning telur', bahan: ['kuning telur', 'beras'] },
    { menu: 'bubur tahu wortel', bahan: ['tahu', 'wortel', 'beras'] }, { menu: 'puree pepaya', bahan: ['pepaya matang'] },
    { menu: 'bubur labu siam jagung', bahan: ['labu siam', 'jagung manis'] }, { menu: 'puree alpukat', bahan: ['alpukat matang'] },
  ],
  '9-11': [
    { menu: 'nasi tim ayam wortel', bahan: ['nasi', 'ayam cincang', 'wortel'] }, { menu: 'nasi tim hati bayam', bahan: ['nasi', 'hati ayam', 'bayam'] },
    { menu: 'nasi tim ikan brokoli', bahan: ['nasi', 'ikan', 'brokoli'] }, { menu: 'nasi tim tempe tahu', bahan: ['nasi', 'tempe', 'tahu'] },
    { menu: 'bubur kacang hijau', bahan: ['kacang hijau', 'beras'] }, { menu: 'makaroni sup ayam', bahan: ['makaroni', 'ayam', 'wortel'] },
    { menu: 'telur dadar lembut cincang', bahan: ['telur'] }, { menu: 'nasi tim salmon labu', bahan: ['nasi', 'salmon', 'labu kuning'] },
    { menu: 'bubur daging sapi wortel', bahan: ['daging sapi giling', 'beras', 'wortel'] }, { menu: 'kentang tumbuk ayam', bahan: ['kentang', 'ayam cincang'] },
    { menu: 'pisang tumbuk yoghurt tawar', bahan: ['pisang', 'yoghurt tawar'] }, { menu: 'sup mie ayam sayur', bahan: ['mie lembut', 'ayam', 'sawi'] },
    { menu: 'nasi tim jagung telur', bahan: ['nasi', 'jagung manis', 'telur'] }, { menu: 'bubur udang wortel', bahan: ['udang cincang', 'beras', 'wortel'] },
  ],
  '12-24': [
    { menu: 'nasi ayam suwir kecap', bahan: ['nasi', 'ayam suwir', 'kecap'] }, { menu: 'nasi ikan nugget rumahan', bahan: ['nasi', 'ikan giling', 'tepung roti'] },
    { menu: 'nasi telur balado lembut', bahan: ['nasi', 'telur', 'tomat'] }, { menu: 'nasi sop daging sayur', bahan: ['nasi', 'daging sapi', 'wortel', 'kentang'] },
    { menu: 'nasi tempe bacem', bahan: ['nasi', 'tempe'] }, { menu: 'nasi perkedel jagung', bahan: ['nasi', 'jagung', 'wortel', 'telur'] },
    { menu: 'mi ayam sayur', bahan: ['mi', 'ayam', 'sawi'] }, { menu: 'nasi pepes ikan', bahan: ['nasi', 'ikan'] },
    { menu: 'bubur kacang hijau santan', bahan: ['kacang hijau', 'santan', 'gula jawa secukupnya'] },
    { menu: 'pancake pisang tanpa gula', bahan: ['pisang', 'telur', 'tepung terigu'] }, { menu: 'nasi bakso kecil rumahan', bahan: ['nasi', 'bakso sapi', 'sawi'] },
    { menu: 'nasi sayur lodeh lembut', bahan: ['nasi', 'labu siam', 'wortel', 'santan'] }, { menu: 'ubi rebus keju', bahan: ['ubi kuning', 'keju parut'] },
    { menu: 'nasi tumis tahu kangkung', bahan: ['nasi', 'tahu', 'kangkung'] },
  ],
};

/** @type {string[]} 7 prinsip umum pemberian MPASI (WHO/Kemenkes/IDAI). */
export const MPASI_PRINSIP = [
  'Berikan ASI terus sampai bayi berusia 2 tahun; mulai MPASI tepat di usia 6 bulan, bukan sebelum usia 4 bulan.',
  'Makan responsif: ikuti tanda lapar dan berhenti saat kenyang; jangan dipaksa habis atau ditipu.',
  'Naikkan tekstur bertahap: lumat (6 bulan) → cincang halus (9 bulan) → potongan lembut (12 bulan).',
  'Variasi tiap hari: karbohidrat, lauk hewani/nabati, sayur, dan buah; tambah minyak atau santan untuk energi.',
  'Tanpa gula, garam, penyedap, dan madu sebelum usia 1 tahun; batasi jajanan kemasan manis.',
  'Jaga kebersihan: cuci tangan, masak sampai matang, sajikan segar, simpan sisa makan di kulkas maksimal 24 jam.',
  'Cek tumbuh kembang tiap bulan di posyandu/puskesmas; bila berat badan stagnan atau turun, segera periksa.',
];

/** @type {Record<string, { kelompok: string, jumlahMakan: number, jumlahSelingan: number, asi: string }>} */
const INFO_MPASI = {
  '6-8': { kelompok: '6-8 bulan', jumlahMakan: 2, jumlahSelingan: 1, asi: 'ASI sesuai permintaan tetap utama (±8-12 kali/hari)' },
  '9-11': { kelompok: '9-11 bulan', jumlahMakan: 3, jumlahSelingan: 1, asi: 'ASI sesuai permintaan; MPASI mulai mengganti sebagian energi' },
  '12-24': { kelompok: '12-24 bulan', jumlahMakan: 3, jumlahSelingan: 2, asi: 'ASI sampai usia 2 tahun; MPASI keluarga jadi makan utama' },
};

/** @type {Record<string, string>} */
const TEKSTUR_MPASI = {
  '6-8': 'Tekstur lumat/bubur (puree). Tanpa garam, gula, penyedap, dan madu.',
  '9-11': 'Tekstur cincang halus; mulai kenalkan potongan lembut yang bisa digenggam.',
  '12-24': 'Menu keluarga dengan bumbu dikurangi; potongan kasar boleh, tetap tanpa gula tambahan.',
};

/** @type {Record<string, Array<{ waktu: string, jenis: string }>>} */
const SLOT_MPASI = {
  '6-8': [
    { waktu: 'Pagi ±09.00', jenis: 'Makan utama' }, { waktu: 'Sore ±15.00', jenis: 'Makan utama' },
    { waktu: 'Sela pagi/sore', jenis: 'Selingan buah' },
  ],
  '9-11': [
    { waktu: 'Pagi ±08.00', jenis: 'Makan utama' }, { waktu: 'Siang ±12.00', jenis: 'Makan utama' },
    { waktu: 'Malam ±18.00', jenis: 'Makan utama' }, { waktu: 'Sela siang', jenis: 'Selingan' },
  ],
  '12-24': [
    { waktu: 'Pagi ±08.00', jenis: 'Makan utama' }, { waktu: 'Sela pagi ±10.00', jenis: 'Selingan' },
    { waktu: 'Siang ±12.00', jenis: 'Makan utama' }, { waktu: 'Sela sore ±15.00', jenis: 'Selingan' },
    { waktu: 'Malam ±18.00', jenis: 'Makan utama' },
  ],
};

/** Jadwal makan MPASI sesuai usia: jumlah makan + contoh menu dari bank. */
/** @param {unknown} usiaBulan 6-24 bulan (bilangan bulat)
 * @returns {{ usiaBulan: number, kelompok: string, jumlahMakan: number, jumlahSelingan: number, asi: string, tekstur: string, jadwal: Array<{ waktu: string, jenis: string, contoh: string }>, catatan: string }} */
export function mpasiJadwal(usiaBulan) {
  const usia = Number(usiaBulan);
  if (!Number.isInteger(usia) || usia < 6 || usia > 24) throw new Error('Usia harus bilangan bulat 6-24 bulan.');
  const kunci = usia <= 8 ? '6-8' : usia <= 11 ? '9-11' : '12-24';
  const bank = BANK_MPASI[kunci];
  const info = INFO_MPASI[kunci];
  const jadwal = SLOT_MPASI[kunci].map((slot, i) => ({ ...slot, contoh: bank[(usia + i) % bank.length].menu }));
  return {
    usiaBulan: usia, kelompok: info.kelompok, jumlahMakan: info.jumlahMakan,
    jumlahSelingan: info.jumlahSelingan, asi: info.asi, tekstur: TEKSTUR_MPASI[kunci], jadwal,
    catatan: 'Kenalkan 1 bahan baru setiap 2-3 hari sambil amati reaksi alergi (ruam, muntah, diare). Bila muncul reaksi, hentikan bahan itu dan konsultasikan.',
  };
}

/** @returns {string[]} salinan 7 prinsip MPASI */
export function mpasiPrinsip() {
  return [...MPASI_PRINSIP];
}

/** @param {ReturnType<typeof mpasiJadwal>|null} hasil @returns {string} */
export function formatMpasi(hasil) {
  if (!hasil) return '';
  return [
    `🍼 *Jadwal MPASI — ${hasil.kelompok}* (usia ${hasil.usiaBulan} bulan)`, '',
    `◉ ASI : ${hasil.asi}`,
    `◉ Frekuensi : ${hasil.jumlahMakan} makan utama + ${hasil.jumlahSelingan} selingan`,
    ...hasil.jadwal.map((j) => `◉ ${j.waktu} (${j.jenis}) : ${j.contoh}`),
    `◉ Tekstur : ${hasil.tekstur}`, '', `_${hasil.catatan} ${DISCLAIMER_SEHAT3}_`,
  ].join('\n');
}
