// Kamus peribahasa & ungkapan lokal (tanpa jaringan): data tanam + pencarian
// teks/arti, pilihan acak, pilihan harian deterministik WIB, dan daftar
// berhalaman. Dipakai command .peribahasa / .pepatah / .ungkapan.

import { wibDate } from './quotes.js';

export const PERIBAHASA_KIND_LABELS = {
  peribahasa: 'Peribahasa',
  ungkapan: 'Ungkapan',
};

export const PERIBAHASA = [
  // Peribahasa
  { text: 'Ada udang di balik batu', meaning: 'Ada maksud tersembunyi di balik suatu perbuatan.', kind: 'peribahasa' },
  { text: 'Air beriak tanda tak dalam', meaning: 'Orang yang banyak bicara biasanya kurang ilmunya.', kind: 'peribahasa' },
  { text: 'Air tenang menghanyutkan', meaning: 'Orang pendiam yang diam-diam berilmu tinggi.', kind: 'peribahasa' },
  { text: 'Air susu dibalas air tuba', meaning: 'Kebaikan dibalas dengan keburukan.', kind: 'peribahasa' },
  { text: 'Alah bisa karena biasa', meaning: 'Segala sesuatu menjadi mudah bila sudah terbiasa.', kind: 'peribahasa' },
  { text: 'Anak ayam kehilangan induk', meaning: 'Kebingungan karena kehilangan pemimpin atau tumpuan.', kind: 'peribahasa' },
  { text: 'Bagai air di daun talas', meaning: 'Tidak punya pendirian tetap dan mudah terombang-ambing.', kind: 'peribahasa' },
  { text: 'Bagai kacang lupa kulitnya', meaning: 'Lupa asal-usul setelah meraih kesuksesan.', kind: 'peribahasa' },
  { text: 'Bagai katak dalam tempurung', meaning: 'Berwawasan sempit karena jarang bergaul dengan dunia luar.', kind: 'peribahasa' },
  { text: 'Bagai menegakkan benang basah', meaning: 'Usaha yang mustahil untuk berhasil.', kind: 'peribahasa' },
  { text: 'Bagai pinang dibelah dua', meaning: 'Dua orang yang sangat mirip atau cocok sekali.', kind: 'peribahasa' },
  { text: 'Berat sama dipikul, ringan sama dijinjing', meaning: 'Suka dan duka ditanggung bersama-sama.', kind: 'peribahasa' },
  { text: 'Berdiri di atas kaki sendiri', meaning: 'Mandiri dan tidak bergantung pada orang lain.', kind: 'peribahasa' },
  { text: 'Besar pasak daripada tiang', meaning: 'Pengeluaran lebih besar daripada pendapatan.', kind: 'peribahasa' },
  { text: 'Buah jatuh tidak jauh dari pohonnya', meaning: 'Sifat anak tidak jauh berbeda dari sifat orang tuanya.', kind: 'peribahasa' },
  { text: 'Cepat kaki ringan tangan', meaning: 'Cekatan dan suka menolong.', kind: 'peribahasa' },
  { text: 'Dalam laut bisa diduga, dalam hati siapa tahu', meaning: 'Isi hati seseorang tidak dapat diketahui dari luar.', kind: 'peribahasa' },
  { text: 'Di mana bumi dipijak, di situ langit dijunjung', meaning: 'Menyesuaikan diri dengan adat dan kebiasaan tempat tinggal.', kind: 'peribahasa' },
  { text: 'Duduk sama rendah, berdiri sama tinggi', meaning: 'Sederajat dan sejajar, tidak ada yang merasa lebih tinggi.', kind: 'peribahasa' },
  { text: 'Elang takkan menangkap lalat', meaning: 'Orang besar tidak akan merebut rezeki orang kecil.', kind: 'peribahasa' },
  { text: 'Gajah berjuang sama gajah, pelanduk mati di tengah-tengah', meaning: 'Pihak yang lemah menjadi korban perselisihan orang besar.', kind: 'peribahasa' },
  { text: 'Gajah di pelupuk mata tidak tampak, kuman di seberang lautan tampak', meaning: 'Kesalahan kecil orang lain lebih terlihat daripada kesalahan besar sendiri.', kind: 'peribahasa' },
  { text: 'Hangat-hangat tahi ayam', meaning: 'Semangat yang hanya sebentar lalu cepat padam.', kind: 'peribahasa' },
  { text: 'Harimau mati meninggalkan belang, gajah mati meninggalkan gading', meaning: 'Orang baik akan meninggalkan nama baik setelah meninggal.', kind: 'peribahasa' },
  { text: 'Hati gajah sama dilapah, hati kuman sama dicecah', meaning: 'Pembagian yang adil sesuai porsi masing-masing.', kind: 'peribahasa' },
  { text: 'Hidup segan mati tak mau', meaning: 'Hidup tanpa semangat dan tanpa tujuan.', kind: 'peribahasa' },
  { text: 'Ilmu padi semakin berisi semakin merunduk', meaning: 'Semakin berilmu seseorang semakin rendah hati.', kind: 'peribahasa' },
  { text: 'Jauh berjalan banyak dilihat, lama hidup banyak dirasai', meaning: 'Pengalaman membuat orang menjadi bijak.', kind: 'peribahasa' },
  { text: 'Jer basuki mawa bea', meaning: 'Keberhasilan membutuhkan pengorbanan (peribahasa Jawa).', kind: 'peribahasa' },
  { text: 'Kalah jadi abu, menang jadi arang', meaning: 'Pertengkaran tidak pernah menguntungkan kedua pihak.', kind: 'peribahasa' },
  { text: 'Karena nila setitik rusak susu sebelanga', meaning: 'Kesalahan kecil dapat merusak nama baik keseluruhan.', kind: 'peribahasa' },
  { text: 'Kecil teranja-anja besar terbawa-bawa', meaning: 'Kebiasaan masa kecil terbawa sampai dewasa.', kind: 'peribahasa' },
  { text: 'Lain ladang lain belalang, lain lubuk lain ikannya', meaning: 'Setiap daerah atau lingkungan punya adat dan kebiasaan berbeda.', kind: 'peribahasa' },
  { text: 'Lempar batu sembunyi tangan', meaning: 'Menyalahkan orang lain setelah sendiri berbuat salah.', kind: 'peribahasa' },
  { text: 'Lidah tak bertulang', meaning: 'Bicara tanpa pertimbangan dan mudah berjanji.', kind: 'peribahasa' },
  { text: 'Malang tak berbau', meaning: 'Musibah bisa datang tanpa tanda-tanda terlebih dahulu.', kind: 'peribahasa' },
  { text: 'Memancing di air keruh', meaning: 'Mencari keuntungan dari keadaan yang sedang kacau.', kind: 'peribahasa' },
  { text: 'Menggarami laut', meaning: 'Usaha yang sia-sia dan tidak mungkin berhasil.', kind: 'peribahasa' },
  { text: 'Menjilat ludah sendiri', meaning: 'Menarik kembali ucapan atau janji yang sudah dikeluarkan.', kind: 'peribahasa' },
  { text: 'Musuh dalam selimut', meaning: 'Musuh yang ada di dekat kita tetapi tidak tampak.', kind: 'peribahasa' },
  { text: 'Nasi sudah menjadi bubur', meaning: 'Perbuatan yang sudah terlanjur tidak bisa diperbaiki lagi.', kind: 'peribahasa' },
  { text: 'Patah tumbuh hilang berganti', meaning: 'Yang gugur atau berhenti akan selalu ada penggantinya.', kind: 'peribahasa' },
  { text: 'Rajin pangkal pandai', meaning: 'Kebiasaan rajin membuat seseorang menjadi pandai.', kind: 'peribahasa' },
  { text: 'Sambil menyelam minum air', meaning: 'Mengerjakan dua hal atau lebih sekaligus dalam satu kesempatan.', kind: 'peribahasa' },
  { text: 'Sedikit demi sedikit lama-lama menjadi bukit', meaning: 'Usaha kecil yang konsisten lama-kelamaan berbuah besar.', kind: 'peribahasa' },
  { text: 'Sekali merengkuh dayung dua tiga pulau terlampaui', meaning: 'Satu usaha dapat menyelesaikan beberapa hal sekaligus.', kind: 'peribahasa' },
  { text: 'Setali tiga uang', meaning: 'Sama saja, tidak ada bedanya.', kind: 'peribahasa' },
  { text: 'Sudah jatuh tertimpa tangga', meaning: 'Mendapat musibah bertubi-tubi tanpa henti.', kind: 'peribahasa' },
  { text: 'Tak ada gading yang tak retak', meaning: 'Tidak ada manusia yang sempurna.', kind: 'peribahasa' },
  { text: 'Tak kenal maka tak sayang', meaning: 'Perkenalan lebih dulu menumbuhkan kedekatan dan kasih sayang.', kind: 'peribahasa' },
  { text: 'Tong kosong nyaring bunyinya', meaning: 'Orang yang bodoh sering kali banyak bicara.', kind: 'peribahasa' },
  // Ungkapan
  { text: 'Banting tulang', meaning: 'Bekerja keras dengan tenaga penuh.', kind: 'ungkapan' },
  { text: 'Banting setir', meaning: 'Mendadak pindah haluan atau cara.', kind: 'ungkapan' },
  { text: 'Batu loncatan', meaning: 'Sarana atau pijakan untuk mencapai tujuan yang lebih tinggi.', kind: 'ungkapan' },
  { text: 'Besar kepala', meaning: 'Sombong dan merasa lebih hebat dari orang lain.', kind: 'ungkapan' },
  { text: 'Buah bibir', meaning: 'Bahan pembicaraan orang banyak.', kind: 'ungkapan' },
  { text: 'Gulung tikar', meaning: 'Bangkrut hingga usahanya berhenti.', kind: 'ungkapan' },
  { text: 'Kambing hitam', meaning: 'Orang yang disalahkan atas kesalahan orang lain.', kind: 'ungkapan' },
  { text: 'Keras kepala', meaning: 'Tidak mau menurut nasihat atau pendapat orang lain.', kind: 'ungkapan' },
  { text: 'Kutu buku', meaning: 'Orang yang gemar sekali membaca.', kind: 'ungkapan' },
  { text: 'Muka tembok', meaning: 'Tidak tahu malu.', kind: 'ungkapan' },
  { text: 'Naik darah', meaning: 'Menjadi marah.', kind: 'ungkapan' },
  { text: 'Panjang tangan', meaning: 'Suka mencuri.', kind: 'ungkapan' },
  { text: 'Ringan tangan', meaning: 'Suka menolong, atau suka memukul (tergantung konteks).', kind: 'ungkapan' },
  { text: 'Tangan kanan', meaning: 'Orang kepercayaan utama.', kind: 'ungkapan' },
];

export const PERIBAHASA_PAGE_SIZE = 8;
export const PERIBAHASA_SEARCH_LIMIT = 6;

function norm(value) {
  return String(value ?? '').toLowerCase().replace(/\s+/g, ' ').trim();
}

export function resolvePeribahasaKind(input) {
  const key = norm(input);
  if (!key) return null;
  if (key === 'peribahasa' || key === 'pepatah' || key === 'proverb') return 'peribahasa';
  if (key === 'ungkapan' || key === 'idiom' || key === 'frasa') return 'ungkapan';
  return null;
}

/**
 * Cari peribahasa/ungkapan berdasarkan teks atau arti (semua kata harus cocok).
 * @param {string} query
 * @param {{ limit?: number, kind?: string | null }} [opts]
 */
export function searchPeribahasa(query, { limit = PERIBAHASA_SEARCH_LIMIT, kind = null } = {}) {
  const tokens = norm(query).split(' ').filter(Boolean);
  if (!tokens.length) return [];
  const pool = kind ? PERIBAHASA.filter((p) => p.kind === kind) : PERIBAHASA;
  const max = Math.max(1, Math.min(20, Number(limit) || PERIBAHASA_SEARCH_LIMIT));
  const matches = [];
  for (const entry of pool) {
    const haystack = `${norm(entry.text)} ${norm(entry.meaning)}`;
    if (tokens.every((tok) => haystack.includes(tok))) {
      matches.push(entry);
    }
  }
  return matches.slice(0, max);
}

function pickIndex(length, rand = Math.random) {
  return Math.max(0, Math.min(length - 1, Math.floor(rand() * length)));
}

/**
 * @param {() => number} [rand]
 * @param {string | null} [kind]
 */
export function randomPeribahasa(rand = Math.random, kind = null) {
  const pool = kind ? PERIBAHASA.filter((p) => p.kind === kind) : PERIBAHASA;
  return pool[pickIndex(pool.length, rand)];
}

/**
 * @param {number} [now]
 * @param {string | null} [kind]
 */
export function peribahasaOfDay(now = Date.now(), kind = null) {
  const pool = kind ? PERIBAHASA.filter((p) => p.kind === kind) : PERIBAHASA;
  const { dateKey, dayNumber } = wibDate(now);
  const offset = dayNumber % pool.length;
  return { ...pool[offset], dateKey, offset };
}

export function getPeribahasaPage(page = 1) {
  const total = PERIBAHASA.length;
  const totalPages = Math.max(1, Math.ceil(total / PERIBAHASA_PAGE_SIZE));
  const current = Math.max(1, Math.min(totalPages, Math.floor(Number(page) || 1)));
  const start = (current - 1) * PERIBAHASA_PAGE_SIZE;
  return {
    page: current,
    totalPages,
    total,
    items: PERIBAHASA.slice(start, start + PERIBAHASA_PAGE_SIZE),
  };
}

export function formatPeribahasa(entry) {
  if (!entry) return '';
  const label = PERIBAHASA_KIND_LABELS[entry.kind] || 'Peribahasa';
  return `📖 *${label}*\n"${entry.text}"\n\nArtinya: ${entry.meaning}`;
}
