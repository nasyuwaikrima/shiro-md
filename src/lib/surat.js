// Template surat lokal (data tanam, tanpa jaringan): perjanjian kerjasama,
// sewa ruang, dan surat kuasa dengan placeholder yang diisi dari chat.
// Edukasi — bukan nasihat hukum. Dipakai command .surat.

import { wibDate } from './quotes.js';

export const SURAT_JENIS = {
  perjanjian: 'Perjanjian Kerjasama',
  sewa: 'Sewa Ruang',
  kuasa: 'Surat Kuasa',
};

const JENIS_ALIASES = {
  perjanjian: 'perjanjian',
  kerjasama: 'perjanjian',
  moa: 'perjanjian',
  sewa: 'sewa',
  kontrak: 'sewa',
  ruang: 'sewa',
  kuasa: 'kuasa',
  'suratkuasa': 'kuasa',
};

export const SURAT_MAX_NAMA = 40;

export function resolveSuratJenis(input) {
  const key = String(input ?? '').trim().toLowerCase();
  return JENIS_ALIASES[key] || null;
}

function tanggalIndonesia(now = Date.now()) {
  const { dateKey } = wibDate(now);
  const [y, mo, d] = dateKey.split('-').map(Number);
  const bulan = [
    'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
    'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
  ];
  return `${d} ${bulan[mo - 1]} ${y}`;
}

/**
 * Susun surat dari template dengan placeholder {NAMA}, {TANGGAL}, {TAHUN}.
 * @param {{ jenis: string, nama: string, lawan?: string, now?: number }} opts
 */
export function buatSurat({ jenis, nama, lawan = '', now = Date.now() }) {
  const key = resolveSuratJenis(jenis);
  if (!key) {
    throw new Error(`Jenis surat "${jenis}" tidak dikenal. Pilihan: ${Object.keys(SURAT_JENIS).join(', ')}`);
  }
  const pihak = String(nama ?? '').trim();
  if (!pihak) throw new Error('Nama pihak wajib diisi.');
  if (pihak.length > SURAT_MAX_NAMA) {
    throw new Error(`Nama maksimal ${SURAT_MAX_NAMA} karakter.`);
  }
  const pihakKedua = String(lawan ?? '').trim().slice(0, SURAT_MAX_NAMA);
  const tanggal = tanggalIndonesia(now);
  const tahun = tanggal.split(' ').pop();

  const template = {
    perjanjian: [
      `SURAT PERJANJIAN KERJASAMA`,
      ``,
      `Pada hari ini, ${tanggal}, kami yang bertanda tangan di bawah ini:`,
      `1. ${pihak}, selaku Pihak Pertama;`,
      `2. ${pihakKedua || '........................'}, selaku Pihak Kedua.`,
      ``,
      `Sepakat mengikat kerjasama dengan kesepakatan berikut:`,
      `1. Objek kerjasama disepakati kedua belah pihak secara tertulis.`,
      `2. Masa kerjasama berlaku satu tahun sejak tanggal ditandatangani dan dapat diperpanjang.`,
      `3. Kewajiban, hak, dan pembagian hasil diatur dalam lampiran perjanjian.`,
      `4. Perselisihan diselesaikan secara musyawarah; bila tidak tercapai, diselesaikan melalui jalur hukum.`,
      ``,
      `Demikian surat perjanjian ini dibuat dalam rangkap dua yang masing-masing berkekuatan hukum.`,
    ],
    sewa: [
      `SURAT PERJANJIAN SEWA RUANG`,
      ``,
      `Pada hari ini, ${tanggal}, kami yang bertanda tangan di bawah ini:`,
      `1. ${pihakKedua || '........................'}, selaku Pemilik Ruang;`,
      `2. ${pihak}, selaku Penyewa.`,
      ``,
      `Sepakat mengenai hal-hal berikut:`,
      `1. Objek sewa adalah ruang yang rincian dan luasnya tercantum dalam lampiran.`,
      `2. Lama sewa, nilai sewa, dan jadwal pembayaran disepakati kedua belah pihak.`,
      `3. Penyewa wajib menjaga kondisi ruang dan menanggung kerusakan akibat kelalaian.`,
      `4. Perpanjangan sewa wajib disepakati paling lambat 14 hari sebelum masa sewa berakhir.`,
      ``,
      `Demikian perjanjian sewa ini dibuat untuk dipergunakan sebagaimana mestinya.`,
    ],
    kuasa: [
      `SURAT KUASA`,
      ``,
      `Yang bertanda tangan di bawah ini, ${pihak}, selaku Pemberi Kuasa, dengan ini memberikan kuasa kepada ${pihakKedua || '........................'}, selaku Penerima Kuasa, untuk:`,
      `1. Mewakili Pemberi Kuasa dalam urusan yang disebutkan pada surat ini;`,
      `2. Menandatangani dokumen terkait urusan tersebut sepanjang tidak bertentangan dengan peraturan;`,
      `3. Melakukan tindakan lain yang diperlukan demi pelaksanaan kuasa ini.`,
      ``,
      `Kuasa ini berlaku sejak ${tanggal} sampai dicabut secara tertulis oleh Pemberi Kuasa.`,
      ``,
      `Demikian surat kuasa ini dibuat dengan sebenarnya untuk dipergunakan sebagaimana mestinya.`,
    ],
  }[key];

  return {
    jenis: key,
    label: SURAT_JENIS[key],
    pihak,
    tanggal,
    tahun,
    teks: template.join('\n'),
  };
}

/** Format surat untuk balasan chat. */
export function formatSurat(surat) {
  if (!surat) return '';
  return (
    `📄 *${surat.label}* — draft ${surat.tahun}\n` +
    '```\n' +
    `${surat.teks}\n` +
    '```\n' +
    '_Draft edukasi — bukan nasihat hukum. Minta review notaris/ahli hukum sebelum dipakai._'
  );
}
