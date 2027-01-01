// Trivia & fakta harian lokal (tanpa jaringan): bank fakta 6 kategori,
// bank kuis pilihan ganda, sesi kuis per chat (TTL 10 menit), dan pemilihan
// deterministik per tanggal WIB. Dipakai command .trivia / .fakta / .kuis.

import { wibDate } from './quotes.js';

export const TRIVIA_CATEGORIES = {
  sains: 'Sains',
  indonesia: 'Indonesia',
  sejarah: 'Sejarah',
  geografi: 'Geografi',
  teknologi: 'Teknologi',
  alam: 'Alam',
};

const CATEGORY_ALIASES = {
  ipa: 'sains',
  science: 'sains',
  fisika: 'sains',
  biologi: 'sains',
  kimia: 'sains',
  indo: 'indonesia',
  nkri: 'indonesia',
  history: 'sejarah',
  geo: 'geografi',
  dunia: 'geografi',
  tech: 'teknologi',
  komputer: 'teknologi',
  it: 'teknologi',
  nature: 'alam',
  hewan: 'alam',
  tumbuhan: 'alam',
};

export const FACTS = [
  // sains
  { category: 'sains', text: 'Di permukaan laut, air mendidih pada suhu 100°C atau 212°F.' },
  { category: 'sains', text: 'Cahaya Matahari membutuhkan sekitar 8 menit 20 detik untuk mencapai Bumi.' },
  { category: 'sains', text: 'DNA manusia tersusun dari sekitar 3 miliar pasangan basa.' },
  { category: 'sains', text: 'Jantung manusia rata-rata berdetak lebih dari 100 ribu kali dalam sehari.' },
  { category: 'sains', text: 'Madu murni bisa bertahan lama karena kadar airnya rendah dan sifatnya asam.' },
  // indonesia
  { category: 'indonesia', text: 'Indonesia terdiri dari lebih dari 17.000 pulau dan sekitar 1.300 suku bangsa.' },
  { category: 'indonesia', text: 'Candi Borobudur di Magelang adalah candi Buddha terbesar di dunia.' },
  { category: 'indonesia', text: 'Bahasa Indonesia banyak menyerap kata dari Sanskerta, Arab, Belanda, dan Portugis.' },
  { category: 'indonesia', text: 'Danau Toba di Sumatera Utara adalah danau vulkanik terbesar di dunia.' },
  { category: 'indonesia', text: 'Rendang dari Sumatera Barat masuk daftar makanan terenak dunia versi CNN Travel.' },
  // sejarah
  { category: 'sejarah', text: 'Proklamasi Kemerdekaan Indonesia dibacakan pada 17 Agustus 1945 di Jalan Pegangsaan Timur 56, Jakarta.' },
  { category: 'sejarah', text: 'Sumpah Pemuda diikrarkan pada 28 Oktober 1928 di Batavia, kini Jakarta.' },
  { category: 'sejarah', text: 'Perang Dunia II resmi berakhir di Asia Pasifik pada 2 September 1945 di atas kapal USS Missouri.' },
  { category: 'sejarah', text: 'Piramida Giza di Mesir dibangun sekitar 2560 SM pada masa Kerajaan Mesir Kuno.' },
  { category: 'sejarah', text: 'Tembok Besar China dibangun dan diperluas selama berabad-abad, terutama pada masa Dinasti Ming.' },
  // geografi
  { category: 'geografi', text: 'Gunung Everest setinggi 8.848,86 meter adalah gunung tertinggi di dunia di atas permukaan laut.' },
  { category: 'geografi', text: 'Samudra Pasifik adalah samudra terluas sekaligus terdalam di Bumi.' },
  { category: 'geografi', text: 'Sungai Amazon di Amerika Selatan memiliki debit air terbesar di dunia.' },
  { category: 'geografi', text: 'Greenland adalah pulau terbesar di dunia, bukan benua.' },
  { category: 'geografi', text: 'Garis Khatulistiwa melintasi Indonesia, antara lain melalui kota Pontianak.' },
  // teknologi
  { category: 'teknologi', text: 'World Wide Web ditemukan oleh Tim Berners-Lee pada tahun 1989.' },
  { category: 'teknologi', text: 'Alamat IPv4 terdiri dari 32 bit atau sekitar 4,3 miliar alamat.' },
  { category: 'teknologi', text: 'WhatsApp pertama kali dirilis pada tahun 2009.' },
  { category: 'teknologi', text: 'Bahasa pemrograman Python dinamai dari acara komedi Monty Python, bukan dari ular.' },
  { category: 'teknologi', text: 'Enkripsi end-to-end di WhatsApp aktif secara default sejak tahun 2016.' },
  // alam
  { category: 'alam', text: 'Paus biru adalah hewan terbesar yang pernah hidup di Bumi.' },
  { category: 'alam', text: 'Kupu-kupu mengalami metamorfosis sempurna: telur, larva, pupa, lalu dewasa.' },
  { category: 'alam', text: 'Lebah madu dapat melihat cahaya ultraviolet sehingga mengenali pola bunga.' },
  { category: 'alam', text: 'Kunang-kunang memancarkan cahaya lewat reaksi kimia yang disebut bioluminesensi.' },
  { category: 'alam', text: 'Cumi-cumi raksasa memiliki mata terbesar di antara hewan, seukuran bola voli.' },
];

export const QUIZ = [
  // sains
  {
    category: 'sains',
    question: 'Planet terdekat dengan Matahari adalah...',
    options: ['Merkurius', 'Venus', 'Bumi', 'Mars'],
    answer: 0,
    explain: 'Merkurius mengorbit paling dekat dengan Matahari, sekitar 58 juta kilometer.',
  },
  {
    category: 'sains',
    question: 'Lambang kimia untuk emas adalah...',
    options: ['Ag', 'Au', 'Fe', 'Cu'],
    answer: 1,
    explain: 'Au berasal dari kata Latin aurum yang berarti emas.',
  },
  {
    category: 'sains',
    question: 'Bagian sel yang menjadi tempat sintesis protein adalah...',
    options: ['Ribosom', 'Mitokondria', 'Lisosom', 'Vakuola'],
    answer: 0,
    explain: 'Ribosom menerjemahkan mRNA menjadi rantai asam amino atau protein.',
  },
  {
    category: 'sains',
    question: 'Satuan pengukuran gaya dalam sistem SI adalah...',
    options: ['Joule', 'Watt', 'Newton', 'Pascal'],
    answer: 2,
    explain: 'Newton (N) adalah satuan gaya SI, sama dengan kg·m/s².',
  },
  // indonesia
  {
    category: 'indonesia',
    question: 'Candi Borobudur terletak di provinsi...',
    options: ['Jawa Barat', 'Jawa Tengah', 'Jawa Timur', 'DI Yogyakarta'],
    answer: 1,
    explain: 'Borobudur berada di Magelang, Jawa Tengah, di kaki bukit Menoreh.',
  },
  {
    category: 'indonesia',
    question: 'Proklamasi Kemerdekaan Indonesia dibacakan pada tanggal...',
    options: ['17 Agustus 1945', '1 Juni 1945', '18 Agustus 1945', '10 November 1945'],
    answer: 0,
    explain: 'Teks proklamasi dibacakan Soekarno pada 17 Agustus 1945 di Jakarta.',
  },
  {
    category: 'indonesia',
    question: 'Lagu Indonesia Raya ditulis oleh...',
    options: ['W.R. Supratman', 'Ismail Marzuki', 'Kusbini', 'C. Simanjuntak'],
    answer: 0,
    explain: 'Wage Rudolf Supratman menciptakan lagu Indonesia Raya pada tahun 1924.',
  },
  {
    category: 'indonesia',
    question: 'Selat yang memisahkan Pulau Jawa dan Sumatera adalah...',
    options: ['Selat Sunda', 'Selat Malaka', 'Selat Bali', 'Selat Lombok'],
    answer: 0,
    explain: 'Selat Sunda terletak di antara ujung barat Jawa dan ujung selatan Sumatera.',
  },
  // sejarah
  {
    category: 'sejarah',
    question: 'Sumpah Pemuda diikrarkan pada tahun...',
    options: ['1908', '1928', '1945', '1966'],
    answer: 1,
    explain: 'Sumpah Pemuda diikrarkan pada Kongres Pemuda II, 28 Oktober 1928.',
  },
  {
    category: 'sejarah',
    question: 'Peradaban Mesir Kuno terkenal dengan bangunan ikonik berupa...',
    options: ['Piramida', 'Colosseum', 'Menara Eiffel', 'Tembok Berlin'],
    answer: 0,
    explain: 'Piramida Giza adalah makam para firaun Mesir Kuno.',
  },
  {
    category: 'sejarah',
    question: 'Perang Dunia II berakhir di Eropa pada tahun...',
    options: ['1918', '1939', '1945', '1950'],
    answer: 2,
    explain: 'Jerman menyerah tanpa syarat pada Mei 1945, mengakhiri perang di Eropa.',
  },
  {
    category: 'sejarah',
    question: 'Kitab Negarakertagama yang menceritakan kejayaan Majapahit ditulis oleh...',
    options: ['Mpu Tantular', 'Mpu Prapanca', 'Mpu Sedah', 'Mpu Panuluh'],
    answer: 1,
    explain: 'Mpu Prapanca menulis Negarakertagama pada masa pemerintahan Hayam Wuruk.',
  },
  // geografi
  {
    category: 'geografi',
    question: 'Samudra terluas di dunia adalah...',
    options: ['Samudra Pasifik', 'Samudra Atlantik', 'Samudra Hindia', 'Samudra Arktik'],
    answer: 0,
    explain: 'Samudra Pasifik menutupi sekitar sepertiga permukaan Bumi.',
  },
  {
    category: 'geografi',
    question: 'Gunung tertinggi di dunia diukur dari permukaan laut adalah...',
    options: ['Kilimanjaro', 'Everest', 'Denali', 'Elbrus'],
    answer: 1,
    explain: 'Gunung Everest berketinggian 8.848,86 meter di atas permukaan laut.',
  },
  {
    category: 'geografi',
    question: 'Pulau terbesar di dunia adalah...',
    options: ['Greenland', 'Kalimantan', 'Madagaskar', 'Papua'],
    answer: 0,
    explain: 'Greenland adalah pulau terbesar; Australia dan Greenland dibedakan statusnya sebagai benua dan pulau.',
  },
  {
    category: 'geografi',
    question: 'Kota Pontianak di Kalimantan Barat dilalui garis...',
    options: ['Khatulistiwa', 'Balik Utara', 'Balik Selatan', 'Bujur 0 derajat'],
    answer: 0,
    explain: 'Pontianak dikenal sebagai kota yang dilalui garis Khatulistiwa (ekuator).',
  },
  // teknologi
  {
    category: 'teknologi',
    question: 'Penemu World Wide Web adalah...',
    options: ['Bill Gates', 'Tim Berners-Lee', 'Steve Jobs', 'Linus Torvalds'],
    answer: 1,
    explain: 'Tim Berners-Lee mengusulkan World Wide Web di CERN pada tahun 1989.',
  },
  {
    category: 'teknologi',
    question: 'Alamat IPv4 terdiri dari berapa bit?',
    options: ['16 bit', '32 bit', '64 bit', '128 bit'],
    answer: 1,
    explain: 'IPv4 memakai 32 bit yang ditulis sebagai empat oktet angka 0-255.',
  },
  {
    category: 'teknologi',
    question: 'Bahasa pemrograman Python dinamai dari...',
    options: ['nama ular', 'acara komedi Monty Python', 'nama penemunya', 'kota asal'],
    answer: 1,
    explain: 'Guido van Rossum menggemari acara Monty Python\u2019s Flying Circus.',
  },
  {
    category: 'teknologi',
    question: 'Kepanjangan HTML adalah...',
    options: [
      'HyperText Markup Language',
      'HighText Machine Language',
      'HyperTool Multi Language',
      'Home Tool Markup Language',
    ],
    answer: 0,
    explain: 'HTML adalah HyperText Markup Language, bahasa markup untuk halaman web.',
  },
  // alam
  {
    category: 'alam',
    question: 'Hewan terbesar yang pernah hidup di Bumi adalah...',
    options: ['Gajah Afrika', 'Paus biru', 'Brontosaurus', 'Hiu paus'],
    answer: 1,
    explain: 'Paus biru bisa mencapai panjang lebih dari 30 meter dan berat 150 ton.',
  },
  {
    category: 'alam',
    question: 'Cahaya yang dipancarkan kunang-kunang disebut...',
    options: ['Fluoresensi', 'Bioluminesensi', 'Fosforesensi', 'Refleksi'],
    answer: 1,
    explain: 'Bioluminesensi adalah produksi cahaya oleh reaksi kimia di dalam makhluk hidup.',
  },
  {
    category: 'alam',
    question: 'Proses tumbuhan membuat makanan dengan bantuan cahaya Matahari disebut...',
    options: ['Respirasi', 'Fotosintesis', 'Transpirasi', 'Fermentasi'],
    answer: 1,
    explain: 'Fotosintesis mengubah air dan karbon dioksida menjadi glukosa dengan bantuan cahaya.',
  },
  {
    category: 'alam',
    question: 'Urutan metamorfosis sempurna kupu-kupu yang benar adalah...',
    options: [
      'Telur → larva → pupa → dewasa',
      'Telur → pupa → larva → dewasa',
      'Telur → nimfa → dewasa',
      'Larva → telur → pupa → dewasa',
    ],
    answer: 0,
    explain: 'Kupu-kupu melewati empat tahap: telur, larva (ulat), pupa (kepompong), lalu dewasa.',
  },
];

/** Normalisasi nama kategori (lowercase, alias umum) → null bila tidak ada. */
export function resolveTriviaCategory(input) {
  const key = String(input ?? '').trim().toLowerCase().replace(/\s+/g, '_');
  if (!key) return null;
  if (Object.prototype.hasOwnProperty.call(TRIVIA_CATEGORIES, key)) return key;
  const mapped = CATEGORY_ALIASES[key];
  return mapped && Object.prototype.hasOwnProperty.call(TRIVIA_CATEGORIES, mapped)
    ? mapped
    : null;
}

/** Daftar kategori ringkas untuk bantuan. */
export function listTriviaCategories() {
  return Object.entries(TRIVIA_CATEGORIES).map(([key, label]) => ({ key, label }));
}

/** Fakta harian deterministik berdasarkan tanggal WIB. */
export function factOfDay(category = null, now = Date.now()) {
  const pool = category ? FACTS.filter((f) => f.category === category) : FACTS;
  const { dateKey, dayNumber } = wibDate(now);
  const offset = dayNumber % pool.length;
  return { ...pool[offset], dateKey, offset };
}

/** Fakta acak (opsional per kategori); rand bisa diinjeksi untuk test. */
export function randomFact(category = null, rand = Math.random) {
  const pool = category ? FACTS.filter((f) => f.category === category) : FACTS;
  const idx = Math.max(0, Math.min(pool.length - 1, Math.floor(rand() * pool.length)));
  return { ...pool[idx] };
}

/** Kuis acak (opsional per kategori); rand bisa diinjeksi untuk test. */
export function randomQuiz(category = null, rand = Math.random) {
  const pool = category ? QUIZ.filter((q) => q.category === category) : QUIZ;
  const idx = Math.max(0, Math.min(pool.length - 1, Math.floor(rand() * pool.length)));
  return structuredClone(pool[idx]);
}

/** Kuis harian deterministik berdasarkan tanggal WIB. */
export function quizOfDay(category = null, now = Date.now()) {
  const pool = category ? QUIZ.filter((q) => q.category === category) : QUIZ;
  const { dateKey, dayNumber } = wibDate(now);
  const offset = dayNumber % pool.length;
  return { ...structuredClone(pool[offset]), dateKey, offset };
}

/** Opsi kuis dalam format baris "A. ..." dst. */
export function formatQuizOptions(quiz) {
  return quiz.options.map((opt, i) => `${'ABCD'[i]}. ${opt}`);
}

function normText(value) {
  return String(value ?? '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

/**
 * Cocokkan jawaban pengguna dengan kuis: huruf A-D, angka 1-4, atau teks opsi.
 * Return null bila jawaban tidak dikenali.
 */
export function checkQuizAnswer(quiz, input) {
  const raw = String(input ?? '').trim();
  if (!raw) return null;
  let idx = -1;
  if (/^[a-d]$/i.test(raw)) {
    idx = raw.toLowerCase().charCodeAt(0) - 97;
  } else if (/^[1-4]$/.test(raw)) {
    idx = Number(raw) - 1;
  } else {
    const target = normText(raw);
    idx = quiz.options.findIndex((opt) => normText(opt) === target);
  }
  if (idx < 0 || idx >= quiz.options.length) return null;
  const answerIndex = quiz.answer;
  return {
    correct: idx === answerIndex,
    index: idx,
    letter: 'ABCD'[idx],
    text: quiz.options[idx],
    answerIndex,
    answerLetter: 'ABCD'[answerIndex],
    answerText: quiz.options[answerIndex],
    explain: quiz.explain || '',
  };
}

export const TRIVIA_SESSION_TTL = 10 * 60_000;
/** @type {Map<string, { quiz: any, chat: string, startedAt: number, expiresAt: number }>} */
const sessions = new Map();

/** Mulai sesi kuis untuk chat. Return sesi baru (menimpa sesi lama). */
export function startQuizSession(chat, { category = null, rand = Math.random, now = Date.now() } = {}) {
  const quiz = randomQuiz(category, rand);
  const session = {
    chat,
    quiz,
    startedAt: now,
    expiresAt: now + TRIVIA_SESSION_TTL,
  };
  sessions.set(chat, session);
  return session;
}

/** Sesi kuis aktif untuk chat (null bila tidak ada / sudah kedaluwarsa). */
export function getQuizSession(chat, now = Date.now()) {
  const session = sessions.get(chat);
  if (!session) return null;
  if (now >= session.expiresAt) {
    sessions.delete(chat);
    return null;
  }
  return session;
}

/** Hentikan sesi kuis chat. Return true bila ada sesi yang dihapus. */
export function clearQuizSession(chat) {
  return sessions.delete(chat);
}
