// Validasi struktur NIK KTP (16 digit): kode provinsi, kab/kota, kecamatan,
// tanggal lahir (kode tanggal+40 untuk perempuan), bulan, tahun, nomor urut.
// Hanya memeriksa struktur data, bukan keaslian dokumen. Tanpa jaringan.

/** Kode provinsi pada 2 digit pertama NIK (pembagian Dukcapil). */
export const KODE_PROVINSI = {
  '11': 'Aceh',
  '12': 'Sumatera Utara',
  '13': 'Sumatera Barat',
  '14': 'Riau',
  '15': 'Jambi',
  '16': 'Sumatera Selatan',
  '17': 'Bengkulu',
  '18': 'Lampung',
  '19': 'Kepulauan Bangka Belitung',
  '21': 'Kepulauan Riau',
  '31': 'DKI Jakarta',
  '32': 'Jawa Barat',
  '33': 'Jawa Tengah',
  '34': 'DI Yogyakarta',
  '35': 'Jawa Timur',
  '36': 'Banten',
  '51': 'Bali',
  '52': 'Nusa Tenggara Barat',
  '53': 'Nusa Tenggara Timur',
  '61': 'Kalimantan Barat',
  '62': 'Kalimantan Tengah',
  '63': 'Kalimantan Selatan',
  '64': 'Kalimantan Timur',
  '65': 'Kalimantan Utara',
  '71': 'Sulawesi Utara',
  '72': 'Sulawesi Tengah',
  '73': 'Sulawesi Selatan',
  '74': 'Sulawesi Tenggara',
  '75': 'Gorontalo',
  '76': 'Sulawesi Barat',
  '81': 'Maluku',
  '82': 'Maluku Utara',
  // 93-96 lahir dari pemekaran Papua 2022; 91/92 tetap dipakai NIK lama.
  '91': 'Papua',
  '92': 'Papua Barat',
  '93': 'Papua Selatan',
  '94': 'Papua Tengah',
  '95': 'Papua Pegunungan',
  '96': 'Papua Barat Daya',
};

/**
 * @typedef {Object} NikInfo
 * @property {string} provinsi Nama provinsi dari kode 2 digit.
 * @property {string} lahir Tanggal lahir terparse, format DD-MM-YYYY.
 * @property {'Laki-laki'|'Perempuan'} jenisKelamin
 * @property {number} umur Umur tahun penuh per hari ini.
 */

/**
 * @typedef {Object} HasilNik
 * @property {boolean} valid
 * @property {string} [alasan] Penyebab NIK ditolak (saat valid false).
 * @property {NikInfo} [info] Rincian hasil parse (saat valid true).
 */

function pad2(n) {
  return String(n).padStart(2, '0');
}

/**
 * Validasi struktur 16 digit NIK KTP.
 * @param {string} nik NIK yang mau diperiksa.
 * @returns {HasilNik}
 */
export function validasiNik(nik) {
  const s = String(nik ?? '').trim();
  if (!/^\d{16}$/.test(s)) {
    return { valid: false, alasan: 'NIK harus 16 digit angka.' };
  }
  const provinsi = KODE_PROVINSI[s.slice(0, 2)];
  if (!provinsi) {
    return { valid: false, alasan: `Kode provinsi "${s.slice(0, 2)}" tidak dikenal.` };
  }
  if (s.slice(2, 4) === '00') {
    return { valid: false, alasan: 'Kode kabupaten/kota tidak boleh 00.' };
  }
  if (s.slice(4, 6) === '00') {
    return { valid: false, alasan: 'Kode kecamatan tidak boleh 00.' };
  }
  const dd = Number(s.slice(6, 8));
  const mm = Number(s.slice(8, 10));
  const yy = Number(s.slice(10, 12));
  const priaSah = dd >= 1 && dd <= 31;
  const wanitaSah = dd >= 41 && dd <= 71;
  if (!priaSah && !wanitaSah) {
    return {
      valid: false,
      alasan: 'Kode tanggal lahir tidak valid (harus 01-31 untuk pria atau 41-71 untuk wanita).',
    };
  }
  if (mm < 1 || mm > 12) {
    return { valid: false, alasan: `Bulan lahir "${s.slice(8, 10)}" tidak valid.` };
  }
  const perempuan = wanitaSah;
  const hari = perempuan ? dd - 40 : dd;
  const yyKini = new Date().getFullYear() % 100;
  const tahun = yy <= yyKini ? 2000 + yy : 1900 + yy;
  const tgl = new Date(Date.UTC(tahun, mm - 1, hari));
  if (
    tgl.getUTCFullYear() !== tahun ||
    tgl.getUTCMonth() !== mm - 1 ||
    tgl.getUTCDate() !== hari
  ) {
    return {
      valid: false,
      alasan: `Tanggal lahir ${pad2(hari)}-${pad2(mm)} tidak ada di kalender.`,
    };
  }
  const kini = new Date();
  let umur = kini.getFullYear() - tahun;
  if (kini.getMonth() + 1 < mm || (kini.getMonth() + 1 === mm && kini.getDate() < hari)) {
    umur -= 1;
  }
  if (umur < 0) {
    return { valid: false, alasan: 'Tanggal lahir berada di masa depan.' };
  }
  if (umur > 120) {
    return { valid: false, alasan: 'Umur lebih dari 120 tahun, tidak wajar.' };
  }
  if (s.slice(12, 16) === '0000') {
    return { valid: false, alasan: 'Nomor urut tidak boleh 0000.' };
  }
  return {
    valid: true,
    info: {
      provinsi,
      lahir: `${pad2(hari)}-${pad2(mm)}-${tahun}`,
      jenisKelamin: perempuan ? 'Perempuan' : 'Laki-laki',
      umur,
    },
  };
}

/**
 * Format hasil validasi NIK untuk balasan chat.
 * @param {HasilNik} hasil
 * @returns {string}
 */
export function formatNik(hasil) {
  if (!hasil) return '';
  if (!hasil.valid || !hasil.info) {
    return `❌ NIK tidak valid: ${hasil.alasan || 'struktur tidak sesuai.'}`;
  }
  const info = hasil.info;
  return (
    `🪪 *Validasi NIK*\n` +
    `✅ Struktur NIK sesuai format KTP.\n` +
    `◉ Provinsi : ${info.provinsi}\n` +
    `◉ Lahir : ${info.lahir}\n` +
    `◉ Jenis kelamin : ${info.jenisKelamin}\n` +
    `◉ Umur : ${info.umur} tahun\n` +
    `_Catatan: pemeriksaan struktur saja, bukan keaslian dokumen._`
  );
}
