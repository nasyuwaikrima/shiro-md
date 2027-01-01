// Generator nama bayi lokal (data tanam, tanpa jaringan): bank nama laki-laki
// dan perempuan beserta arti, filter jenis kelamin & awalan, pencarian, dan
// pemilihan acak tanpa duplikat. Dipakai command .namabayi.

export const GENDER_LABELS = {
  l: 'Laki-laki',
  p: 'Perempuan',
};

export const NAMA_BAYI = [
  // Laki-laki
  { nama: 'Aditya', arti: 'Matahari', gender: 'l' },
  { nama: 'Adi', arti: 'Pertama, utama', gender: 'l' },
  { nama: 'Agung', arti: 'Besar, mulia', gender: 'l' },
  { nama: 'Ahmad', arti: 'Terpuji', gender: 'l' },
  { nama: 'Aji', arti: 'Berharga, mulia', gender: 'l' },
  { nama: 'Akbar', arti: 'Besar', gender: 'l' },
  { nama: 'Andi', arti: 'Laki-laki yang gagah', gender: 'l' },
  { nama: 'Arif', arti: 'Bijaksana', gender: 'l' },
  { nama: 'Arya', arti: 'Bangsawan, mulia', gender: 'l' },
  { nama: 'Bagas', arti: 'Kuat, sehat', gender: 'l' },
  { nama: 'Bayu', arti: 'Angin', gender: 'l' },
  { nama: 'Bima', arti: 'Kuat, pemberani', gender: 'l' },
  { nama: 'Cahyo', arti: 'Cahaya', gender: 'l' },
  { nama: 'Darma', arti: 'Kewajiban, kebajikan', gender: 'l' },
  { nama: 'Dimas', arti: 'Pemuda yang tampan', gender: 'l' },
  { nama: 'Eko', arti: 'Satu, pertama', gender: 'l' },
  { nama: 'Fajar', arti: 'Waktu subuh', gender: 'l' },
  { nama: 'Farhan', arti: 'Gembira', gender: 'l' },
  { nama: 'Galih', arti: 'Hati, inti', gender: 'l' },
  { nama: 'Gilang', arti: 'Gemilang, bercahaya', gender: 'l' },
  { nama: 'Hadi', arti: 'Petunjuk, mulia', gender: 'l' },
  { nama: 'Hendra', arti: 'Pemberani', gender: 'l' },
  { nama: 'Ilham', arti: 'Petunjuk, inspirasi', gender: 'l' },
  { nama: 'Imam', arti: 'Pemimpin', gender: 'l' },
  { nama: 'Joko', arti: 'Laki-laki, pemuda', gender: 'l' },
  { nama: 'Kurnia', arti: 'Anugerah', gender: 'l' },
  { nama: 'Laksana', arti: 'Tanda, gambaran', gender: 'l' },
  { nama: 'Mahendra', arti: 'Raja besar', gender: 'l' },
  { nama: 'Nanda', arti: 'Kegembiraan', gender: 'l' },
  { nama: 'Nugroho', arti: 'Kekuasaan, wahyu', gender: 'l' },
  { nama: 'Pandu', arti: 'Pemimpin, pelopor', gender: 'l' },
  { nama: 'Prakoso', arti: 'Gagah, berani', gender: 'l' },
  { nama: 'Rahmat', arti: 'Kasih sayang', gender: 'l' },
  { nama: 'Raka', arti: 'Kakak laki-laki', gender: 'l' },
  { nama: 'Satria', arti: 'Ksatria, pemberani', gender: 'l' },
  { nama: 'Teguh', arti: 'Kuat, kokoh', gender: 'l' },
  { nama: 'Wahyu', arti: 'Petunjuk Tuhan', gender: 'l' },
  { nama: 'Yoga', arti: 'Bersatu, meditasi', gender: 'l' },
  { nama: 'Yusuf', arti: 'Tuhan menambah', gender: 'l' },
  { nama: 'Zaki', arti: 'Suci, bersih', gender: 'l' },
  // Perempuan
  { nama: 'Adinda', arti: 'Adik, kekasih', gender: 'p' },
  { nama: 'Aisyah', arti: 'Hidup, makmur', gender: 'p' },
  { nama: 'Anggun', arti: 'Elok dan menarik', gender: 'p' },
  { nama: 'Anindya', arti: 'Sempurna, tiada taranya', gender: 'p' },
  { nama: 'Anisa', arti: 'Wanita yang ramah', gender: 'p' },
  { nama: 'Aulia', arti: 'Orang mulia', gender: 'p' },
  { nama: 'Ayu', arti: 'Cantik', gender: 'p' },
  { nama: 'Bunga', arti: 'Bunga', gender: 'p' },
  { nama: 'Cahaya', arti: 'Sinar terang', gender: 'p' },
  { nama: 'Citra', arti: 'Gambaran, rupa', gender: 'p' },
  { nama: 'Dewi', arti: 'Dewi', gender: 'p' },
  { nama: 'Diah', arti: 'Wanita mulia', gender: 'p' },
  { nama: 'Dinda', arti: 'Adik perempuan', gender: 'p' },
  { nama: 'Endah', arti: 'Indah, cantik', gender: 'p' },
  { nama: 'Fitri', arti: 'Suci', gender: 'p' },
  { nama: 'Gita', arti: 'Nyanyian', gender: 'p' },
  { nama: 'Hana', arti: 'Kebahagiaan', gender: 'p' },
  { nama: 'Indah', arti: 'Cantik', gender: 'p' },
  { nama: 'Intan', arti: 'Berlian', gender: 'p' },
  { nama: 'Kartika', arti: 'Bintang', gender: 'p' },
  { nama: 'Laras', arti: 'Selaras, harmonis', gender: 'p' },
  { nama: 'Lestari', arti: 'Abadi, lestari', gender: 'p' },
  { nama: 'Mawar', arti: 'Bunga mawar', gender: 'p' },
  { nama: 'Melati', arti: 'Bunga melati', gender: 'p' },
  { nama: 'Nabila', arti: 'Mulia, terhormat', gender: 'p' },
  { nama: 'Nadia', arti: 'Pemberi harapan', gender: 'p' },
  { nama: 'Nirmala', arti: 'Suci, tanpa cela', gender: 'p' },
  { nama: 'Puspita', arti: 'Bunga', gender: 'p' },
  { nama: 'Putri', arti: 'Anak perempuan bangsawan', gender: 'p' },
  { nama: 'Rahma', arti: 'Kasih sayang', gender: 'p' },
  { nama: 'Ratna', arti: 'Permata', gender: 'p' },
  { nama: 'Rina', arti: 'Teduh, indah', gender: 'p' },
  { nama: 'Sari', arti: 'Inti, bunga', gender: 'p' },
  { nama: 'Sekar', arti: 'Bunga', gender: 'p' },
  { nama: 'Sinta', arti: 'Kasih sayang', gender: 'p' },
  { nama: 'Sri', arti: 'Kemuliaan, keindahan', gender: 'p' },
  { nama: 'Tari', arti: 'Tarian', gender: 'p' },
  { nama: 'Wulan', arti: 'Bulan', gender: 'p' },
  { nama: 'Yasmin', arti: 'Bunga melati', gender: 'p' },
  { nama: 'Zahra', arti: 'Bunga yang mekar', gender: 'p' },
];

export const NAMA_BAYI_MAX_COUNT = 10;
export const NAMA_BAYI_DEFAULT_COUNT = 5;

const GENDER_ALIASES = {
  l: 'l',
  lk: 'l',
  laki: 'l',
  'laki-laki': 'l',
  lakilaki: 'l',
  pria: 'l',
  cowok: 'l',
  boy: 'l',
  male: 'l',
  p: 'p',
  pr: 'p',
  perempuan: 'p',
  wanita: 'p',
  cewek: 'p',
  girl: 'p',
  female: 'p',
};

export function resolveGender(input) {
  const key = String(input ?? '').trim().toLowerCase();
  return GENDER_ALIASES[key] || null;
}

/**
 * Saring bank nama berdasarkan jenis kelamin dan awalan.
 * @param {{ gender?: string | null, prefix?: string | null }} [opts]
 */
export function filterNamaBayi({ gender = null, prefix = null } = {}) {
  const g = gender || null;
  const p = String(prefix ?? '').trim().toLowerCase();
  return NAMA_BAYI.filter(
    (item) =>
      (!g || item.gender === g) &&
      (!p || item.nama.toLowerCase().startsWith(p)),
  );
}

/**
 * Pilih nama bayi acak tanpa duplikat (maks 10).
 * @param {{ gender?: string | null, prefix?: string | null, count?: number, rand?: () => number }} [opts]
 */
export function generateNamaBayi({
  gender = null,
  prefix = null,
  count = NAMA_BAYI_DEFAULT_COUNT,
  rand = Math.random,
} = {}) {
  const pool = filterNamaBayi({ gender, prefix });
  const max = Math.max(
    1,
    Math.min(NAMA_BAYI_MAX_COUNT, Math.floor(Number(count) || NAMA_BAYI_DEFAULT_COUNT)),
  );
  const picked = [];
  const remaining = [...pool];
  while (picked.length < max && remaining.length) {
    const idx = Math.max(
      0,
      Math.min(remaining.length - 1, Math.floor(rand() * remaining.length)),
    );
    picked.push(remaining.splice(idx, 1)[0]);
  }
  return { items: picked, total: pool.length };
}

/**
 * Cari nama atau arti berdasarkan kata kunci (semua kata harus cocok).
 * @param {string} query
 * @param {{ limit?: number }} [opts]
 */
export function searchNamaBayi(query, { limit = 8 } = {}) {
  const tokens = String(query ?? '')
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean);
  if (!tokens.length) return [];
  const max = Math.max(1, Math.min(20, Number(limit) || 8));
  const matches = [];
  for (const item of NAMA_BAYI) {
    const haystack = `${item.nama} ${item.arti}`.toLowerCase();
    if (tokens.every((tok) => haystack.includes(tok))) matches.push(item);
  }
  return matches.slice(0, max);
}

/**
 * Format daftar nama bayi untuk balasan chat.
 * @param {{ nama: string, arti: string, gender: string }[]} items
 * @param {{ gender?: string | null, prefix?: string | null }} [opts]
 */
export function formatNamaBayiList(items, { gender = null, prefix = null } = {}) {
  const title = gender ? `Nama Bayi ${GENDER_LABELS[gender]}` : 'Nama Bayi';
  const awalan = prefix ? ` · awalan "${prefix}"` : '';
  const rows = items
    .map((item, i) => `${i + 1}. *${item.nama}* (${GENDER_LABELS[item.gender]}) — ${item.arti}`)
    .join('\n');
  return `👶 *${title}*${awalan}\n\n${rows}`;
}
