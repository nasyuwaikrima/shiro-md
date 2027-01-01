// Quote & kata mutiara harian — bank lokal tanpa jaringan.
// Quote harian dipilih deterministik dari tanggal WIB, jadi semua pengguna
// mendapat kutipan sama sepanjang hari dan berganti otomatis besok.

export const QUOTE_CATEGORIES = {
  motivasi: 'Motivasi',
  kerja: 'Kerja & Usaha',
  ilmu: 'Ilmu',
  sabar: 'Sabar',
  kehidupan: 'Kehidupan',
  bijak: 'Kata Bijak',
  cinta: 'Cinta',
};

export const QUOTES = [
  // motivasi
  { category: 'motivasi', author: 'Pepatah', text: 'Mulai dari yang bisa dikerjakan, kerjakan yang sudah dimulai.' },
  { category: 'motivasi', author: 'Confucius', text: 'Perjalanan seribu mil dimulai dari satu langkah.' },
  { category: 'motivasi', author: 'Pepatah', text: 'Keberanian bukan berarti tidak takut, melainkan tetap melangkah meski takut.' },
  { category: 'motivasi', author: 'Pepatah', text: 'Hari ini adalah kesempatan baru yang tidak datang dua kali.' },
  { category: 'motivasi', author: 'Pepatah', text: 'Kegagalan hanyalah cara belajar yang belum selesai.' },
  { category: 'motivasi', author: 'Pepatah', text: 'Jangan tunggu semangat datang; mulailah, lalu semangat mengikuti.' },

  // kerja
  { category: 'kerja', author: 'Pepatah', text: 'Kerja keras memang melelahkan, tetapi hasilnya tidak pernah ingkar.' },
  { category: 'kerja', author: 'Pepatah', text: 'Usaha yang kecil tapi rutin mengalahkan rencana besar yang hanya di atas kertas.' },
  { category: 'kerja', author: 'Pepatah', text: 'Pelanggan percaya pada janji yang ditepati, bukan pada kata yang indah.' },
  { category: 'kerja', author: 'Pepatah', text: 'Kualitas lahir dari kebiasaan kecil yang dikerjakan dengan sungguh-sungguh.' },
  { category: 'kerja', author: 'Pepatah', text: 'Hitung untung sebelum melangkah, tapi jangan lupa hitung risiko.' },
  { category: 'kerja', author: 'Pepatah', text: 'Rezeki yang halal datang lewat usaha yang jujur dan sabar.' },

  // ilmu
  { category: 'ilmu', author: 'Imam Syafi\'i', text: 'Ilmu tanpa amal seperti pohon tanpa buah.' },
  { category: 'ilmu', author: 'Ali bin Abi Thalib', text: 'Ilmu itu lebih baik daripada harta; ilmu menjaga pemiliknya, sedangkan harta dijaga pemiliknya.' },
  { category: 'ilmu', author: 'Pepatah', text: 'Bertanya tidak membuat bodoh, tetapi malu bertanya membuat tertinggal.' },
  { category: 'ilmu', author: 'Pepatah', text: 'Buku adalah guru yang tidak pernah marah ketika ditanya.' },
  { category: 'ilmu', author: 'Pepatah', text: 'Belajar satu jam setiap hari lebih baik daripada belajar semalam suntuk sekali setahun.' },
  { category: 'ilmu', author: 'Pepatah', text: 'Barangsiapa berjalan di jalan mencari ilmu, akan dimudahkan jalannya.' },

  // sabar
  { category: 'sabar', author: 'Pepatah Jawa', text: 'Alon-alon waton kelakon — pelan-pelan yang penting sampai.' },
  { category: 'sabar', author: 'Pepatah Arab', text: 'Ash-sabru miftahul faraj — kesabaran adalah kunci jalan keluar.' },
  { category: 'sabar', author: 'Pepatah', text: 'Yang cepat belum tentu sampai, yang sabar belum tentu tertinggal.' },
  { category: 'sabar', author: 'Pepatah', text: 'Badai paling keras pun akhirnya reda; tahan sebentar lagi.' },
  { category: 'sabar', author: 'Pepatah', text: 'Menahan diri saat marah lebih kuat daripada mengalahkan banyak lawan.' },
  { category: 'sabar', author: 'Pepatah', text: 'Sabar bukan menunggu tanpa usaha, melainkan berusaha tanpa mengeluh.' },

  // kehidupan
  { category: 'kehidupan', author: 'Pepatah Jawa', text: 'Urip iku urup — hidup adalah memberi cahaya bagi sekitarnya.' },
  { category: 'kehidupan', author: 'Pepatah', text: 'Kebahagiaan sering datang dari hal kecil yang jarang kita syukuri.' },
  { category: 'kehidupan', author: 'Pepatah', text: 'Kesehatan adalah modal yang jarang disadari sebelum berkurang.' },
  { category: 'kehidupan', author: 'Pepatah', text: 'Tidak semua pertanyaan perlu dijawab; kadang cukup didengar.' },
  { category: 'kehidupan', author: 'Pepatah', text: 'Waktu tidak bisa dikembalikan, tapi besok selalu bisa direncanakan.' },
  { category: 'kehidupan', author: 'Pepatah', text: 'Orang yang tidur nyenyak adalah orang yang menjaga hak orang lain.' },

  // bijak
  { category: 'bijak', author: 'Pepatah Jawa', text: 'Mikul dhuwur mendhem jero — menjunjung tinggi nama baik orang tua, menyimpan rapat aibnya.' },
  { category: 'bijak', author: 'Pepatah Jawa', text: 'Ojo gumunan, ojo kagetan — jangan mudah kagum dan jangan mudah kaget.' },
  { category: 'bijak', author: 'Pepatah', text: 'Dengarkan dulu sebelum berpendapat, pahami dulu sebelum menilai.' },
  { category: 'bijak', author: 'Pepatah', text: 'Kata yang baik lebih murah daripada hadiah, tetapi lebih berharga bagi penerimanya.' },
  { category: 'bijak', author: 'Pepatah', text: 'Jangan berjanji saat marah, jangan memutuskan saat takut.' },
  { category: 'bijak', author: 'Pepatah', text: 'Ilmu yang bermanfaat adalah ilmu yang membawa kebaikan bagi orang lain.' },

  // cinta
  { category: 'cinta', author: 'Pepatah', text: 'Cinta yang matang tidak hanya bertanya apakah aku bahagia, tetapi apakah kita bahagia.' },
  { category: 'cinta', author: 'Pepatah', text: 'Hubungan yang kuat dibangun oleh komunikasi, bukan tebakan.' },
  { category: 'cinta', author: 'Pepatah', text: 'Kasih sayang tumbuh dari rasa aman untuk jujur apa adanya.' },
  { category: 'cinta', author: 'Pepatah', text: 'Jagalah orang yang memilih tinggal, bukan yang hanya datang saat senang.' },
  { category: 'cinta', author: 'Pepatah', text: 'Cinta sejati terlihat dari kesediaan saling memaafkan tanpa terus mengungkit.' },
  { category: 'cinta', author: 'Pepatah', text: 'Mencintai berarti memberi ruang untuk bertumbuh, bukan mengikat.' },
];

const DAY_MS = 86_400_000;
const WIB_OFFSET_MS = 7 * 60 * 60_000;

/** Tanggal WIB 'YYYY-MM-DD' beserta nomor hari sejak epoch (UTC date). */
export function wibDate(now = Date.now()) {
  const shifted = new Date(now + WIB_OFFSET_MS);
  const year = shifted.getUTCFullYear();
  const month = shifted.getUTCMonth() + 1;
  const day = shifted.getUTCDate();
  const dateKey = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  const dayNumber = Math.floor(Date.UTC(year, month - 1, day) / DAY_MS);
  return { dateKey, dayNumber };
}

/** Normalisasi kategori (lowercase, alias umum) → null bila tidak ada. */
export function resolveCategory(input) {
  const key = String(input ?? '').trim().toLowerCase().replace(/\s+/g, '-');
  if (!key) return null;
  const aliases = {
    usaha: 'kerja',
    bisnis: 'kerja',
    jodoh: 'cinta',
    asmara: 'cinta',
    semangat: 'motivasi',
    pepatah: 'bijak',
    hikmah: 'bijak',
  };
  const mapped = aliases[key] || key;
  return Object.prototype.hasOwnProperty.call(QUOTE_CATEGORIES, mapped) ? mapped : null;
}

/** Daftar kategori ringkas untuk bantuan. */
export function listCategories() {
  return Object.entries(QUOTE_CATEGORIES).map(([key, label]) => ({ key, label }));
}

/** Quote harian deterministik berdasarkan tanggal WIB. */
export function quoteOfDay(category = null, now = Date.now()) {
  const pool = category ? QUOTES.filter((q) => q.category === category) : QUOTES;
  const { dateKey, dayNumber } = wibDate(now);
  const quote = pool[dayNumber % pool.length];
  return { ...quote, dateKey, offset: dayNumber % pool.length };
}

/** Quote acak (opsional per kategori); rand bisa diinjeksi untuk test. */
export function randomQuote(category = null, rand = Math.random) {
  const pool = category ? QUOTES.filter((q) => q.category === category) : QUOTES;
  const idx = Math.min(pool.length - 1, Math.floor(rand() * pool.length));
  return { ...pool[Math.max(0, idx)] };
}
