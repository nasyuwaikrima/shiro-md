// Bank soal latihan sekolah lokal (data tanam, tanpa jaringan): pilihan
// ganda SD/SMP/SMA per mapel dengan kunci + penjelasan, sesi per chat
// (TTL 10 menit), dan pengecekan jawaban A-D/angka/teks.
// Dipakai command .soal / .latihan.

export const SOAL_JENJANG = {
  sd: 'SD',
  smp: 'SMP',
  sma: 'SMA',
};

export const SOAL_MAPEL = {
  matematika: 'Matematika',
  ipa: 'IPA',
  ips: 'IPS',
  bahasa: 'Bahasa',
};

const JENJANG_ALIASES = {
  sd: 'sd',
  sekolahdasar: 'sd',
  dasar: 'sd',
  elementary: 'sd',
  smp: 'smp',
  sekolahmenengahpertama: 'smp',
  pertama: 'smp',
  junior: 'smp',
  sma: 'sma',
  sekolahmenengahatas: 'sma',
  atas: 'sma',
  senior: 'sma',
};

const MAPEL_ALIASES = {
  matematika: 'matematika',
  mtk: 'matematika',
  math: 'matematika',
  ipa: 'ipa',
  sains: 'ipa',
  science: 'ipa',
  fisika: 'ipa',
  biologi: 'ipa',
  ips: 'ips',
  sejarah: 'ips',
  geo: 'ips',
  sosial: 'ips',
  bahasa: 'bahasa',
  bindo: 'bahasa',
  indonesia: 'bahasa',
};

export const SOAL = [
  // SD — Matematika
  { jenjang: 'sd', mapel: 'matematika', question: '7 × 8 = ...', options: ['54', '56', '64', '48'], answer: 1, explain: '7 × 8 = 56.' },
  { jenjang: 'sd', mapel: 'matematika', question: '144 : 12 = ...', options: ['11', '12', '13', '14'], answer: 1, explain: '12 × 12 = 144.' },
  { jenjang: 'sd', mapel: 'matematika', question: 'Keliling persegi dengan sisi 7 cm adalah...', options: ['14 cm', '21 cm', '28 cm', '49 cm'], answer: 2, explain: 'Keliling persegi = 4 × sisi = 4 × 7 = 28 cm.' },
  { jenjang: 'sd', mapel: 'matematika', question: '25% dari 200 adalah...', options: ['25', '40', '50', '75'], answer: 2, explain: '25% × 200 = 200 : 4 = 50.' },
  // SD — IPA
  { jenjang: 'sd', mapel: 'ipa', question: 'Air yang mendidih berubah menjadi...', options: ['Es', 'Uap', 'Embun', 'Salju'], answer: 1, explain: 'Air mendidih (100°C) menguap menjadi uap air.' },
  { jenjang: 'sd', mapel: 'ipa', question: 'Bagian tumbuhan yang menyerap air dari tanah adalah...', options: ['Daun', 'Batang', 'Akar', 'Bunga'], answer: 2, explain: 'Akar menyerap air dan zat hara dari tanah.' },
  { jenjang: 'sd', mapel: 'ipa', question: 'Planet terdekat dengan Matahari adalah...', options: ['Venus', 'Bumi', 'Merkurius', 'Mars'], answer: 2, explain: 'Merkurius adalah planet terdekat Matahari.' },
  { jenjang: 'sd', mapel: 'ipa', question: 'Sumber cahaya alami utama bagi Bumi adalah...', options: ['Bulan', 'Lampu', 'Matahari', 'Lilin'], answer: 2, explain: 'Matahari adalah sumber cahaya alami utama.' },
  // SMP — Matematika
  { jenjang: 'smp', mapel: 'matematika', question: 'Hasil dari 2³ + 3² = ...', options: ['15', '17', '21', '23'], answer: 1, explain: '2³ = 8 dan 3² = 9, jadi 8 + 9 = 17.' },
  { jenjang: 'smp', mapel: 'matematika', question: 'Gradien garis y = 2x + 3 adalah...', options: ['2', '3', '5', '1/2'], answer: 0, explain: 'Pada y = mx + c, gradien m = 2.' },
  { jenjang: 'smp', mapel: 'matematika', question: 'Rata-rata dari 4, 6, 8, 10 adalah...', options: ['6', '7', '8', '9'], answer: 1, explain: '(4+6+8+10) : 4 = 28 : 4 = 7.' },
  // SMP — IPA
  { jenjang: 'smp', mapel: 'ipa', question: 'Satuan gaya dalam SI adalah...', options: ['Joule', 'Watt', 'Newton', 'Pascal'], answer: 2, explain: 'Gaya diukur dalam newton (N).' },
  { jenjang: 'smp', mapel: 'ipa', question: 'Rumus kimia air adalah...', options: ['CO2', 'H2O', 'O2', 'NaCl'], answer: 1, explain: 'Air tersusun dari 2 atom H dan 1 atom O (H2O).' },
  { jenjang: 'smp', mapel: 'ipa', question: 'Organel sel yang dijuluki "powerhouse" adalah...', options: ['Inti sel', 'Ribosom', 'Mitokondria', 'Vakuola'], answer: 2, explain: 'Mitokondria memproduksi energi (ATP) untuk sel.' },
  // SMP — IPS
  { jenjang: 'smp', mapel: 'ips', question: 'Ibu kota Provinsi Jawa Barat adalah...', options: ['Bandung', 'Semarang', 'Surabaya', 'Serang'], answer: 0, explain: 'Ibu kota Jawa Barat adalah Bandung.' },
  { jenjang: 'smp', mapel: 'ips', question: 'Proklamasi Kemerdekaan Indonesia dibacakan pada tahun...', options: ['1942', '1945', '1948', '1950'], answer: 1, explain: 'Proklamasi dibacakan 17 Agustus 1945.' },
  // SMP — Bahasa
  { jenjang: 'smp', mapel: 'bahasa', question: '"Kami pergi ke sekolah setiap pagi." Kalimat ini termasuk kalimat...', options: ['Tanya', 'Perintah', 'Berita', 'Seru'], answer: 2, explain: 'Kalimat berita memberi keterangan peristiwa.' },
  { jenjang: 'smp', mapel: 'bahasa', question: 'Antonim (lawan kata) dari "rajin" adalah...', options: ['Malas', 'Tekun', 'Gigih', 'Sibuk'], answer: 0, explain: 'Lawan kata rajin adalah malas.' },
  // SMA — Matematika
  { jenjang: 'sma', mapel: 'matematika', question: 'Turunan pertama dari f(x) = x² adalah...', options: ['x', '2x', 'x²/2', '2'], answer: 1, explain: 'Aturan pangkat: d/dx x² = 2x.' },
  { jenjang: 'sma', mapel: 'matematika', question: 'Nilai sin 30° adalah...', options: ['1/2', '√2/2', '√3/2', '1'], answer: 0, explain: 'sin 30° = 1/2.' },
  { jenjang: 'sma', mapel: 'matematika', question: 'Peluang muncul mata dadu genap pada satu lemparan adalah...', options: ['1/6', '1/3', '1/2', '2/3'], answer: 2, explain: 'Ada 3 mata genap dari 6 kemungkinan = 3/6 = 1/2.' },
  // SMA — IPA
  { jenjang: 'sma', mapel: 'ipa', question: 'Percepatan gravitasi Bumi sekitar...', options: ['8,9 m/s²', '9,8 m/s²', '10,8 m/s²', '12 m/s²'], answer: 1, explain: 'Gravitasi Bumi ≈ 9,8 m/s².' },
  { jenjang: 'sma', mapel: 'ipa', question: 'Hukum Ohm menyatakan V = ...', options: ['I × R', 'I / R', 'R / I', 'I + R'], answer: 0, explain: 'Tegangan V = arus (I) × hambatan (R).' },
  { jenjang: 'sma', mapel: 'ipa', question: 'Molekul penyimpan informasi genetika adalah...', options: ['RNA', 'DNA', 'ATP', 'Protein'], answer: 1, explain: 'DNA menyimpan informasi genetika makhluk hidup.' },
  // SMA — IPS
  { jenjang: 'sma', mapel: 'ips', question: 'ASEAN didirikan pada tahun...', options: ['1957', '1967', '1977', '1987'], answer: 1, explain: 'ASEAN berdiri 8 Agustus 1967 di Bangkok.' },
  { jenjang: 'sma', mapel: 'ips', question: 'Ibu kota Kerajaan Majapahit adalah...', options: ['Kutai', 'Trowulan', 'Tarumanegara', 'Demak'], answer: 1, explain: 'Pusat Majapahit berada di Trowulan, Mojokerto.' },
  // SMA — Bahasa
  { jenjang: 'sma', mapel: 'bahasa', question: 'Penulisan kata baku yang benar adalah...', options: ['Apotik', 'Apotek', 'Apotick', 'Apothek'], answer: 1, explain: 'Bentuk baku menurut KBBI adalah "apotek".' },
  { jenjang: 'sma', mapel: 'bahasa', question: 'Ungkapan "tangan kanan" bermakna...', options: ['Pemarah', 'Orang kepercayaan', 'Pencuri', 'Pendiam'], answer: 1, explain: 'Tangan kanan berarti orang kepercayaan.' },
];

export const SOAL_SESSION_TTL = 10 * 60_000;

export function resolveJenjang(input) {
  const key = String(input ?? '').trim().toLowerCase();
  return JENJANG_ALIASES[key] || null;
}

export function resolveMapel(input) {
  const key = String(input ?? '').trim().toLowerCase();
  return MAPEL_ALIASES[key] || null;
}

export function listSoalKategori() {
  return Object.entries(SOAL_JENJANG).map(([jenjang, label]) => ({
    jenjang,
    label,
    total: SOAL.filter((s) => s.jenjang === jenjang).length,
    mapel: Object.entries(SOAL_MAPEL)
      .map(([key, mapelLabel]) => ({
        key,
        label: mapelLabel,
        jumlah: SOAL.filter((s) => s.jenjang === jenjang && s.mapel === key).length,
      }))
      .filter((m) => m.jumlah > 0),
  }));
}

/**
 * Soal acak dengan filter opsional jenjang/mapel.
 * @param {{ jenjang?: string | null, mapel?: string | null, rand?: () => number }} [opts]
 */
export function randomSoal({ jenjang = null, mapel = null, rand = Math.random } = {}) {
  const j = jenjang ? resolveJenjang(jenjang) : null;
  const m = mapel ? resolveMapel(mapel) : null;
  const pool = SOAL.filter(
    (s) => (!j || s.jenjang === j) && (!m || s.mapel === m),
  );
  if (!pool.length) return null;
  const idx = Math.max(0, Math.min(pool.length - 1, Math.floor(rand() * pool.length)));
  return structuredClone(pool[idx]);
}

/**
 * Cocokkan jawaban: huruf A-D, angka 1-4, atau teks opsi. Return null bila
 * jawaban tidak dikenali.
 * @param {{ options: string[], answer: number, explain?: string }} soal
 * @param {string} input
 */
export function checkSoalAnswer(soal, input) {
  const raw = String(input ?? '').trim();
  if (!raw) return null;
  let idx = -1;
  if (/^[a-d]$/i.test(raw)) {
    idx = raw.toLowerCase().charCodeAt(0) - 97;
  } else if (/^[1-4]$/.test(raw)) {
    idx = Number(raw) - 1;
  } else {
    const target = raw.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
    idx = soal.options.findIndex(
      (opt) => opt.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim() === target,
    );
  }
  if (idx < 0 || idx >= soal.options.length) return null;
  return {
    correct: idx === soal.answer,
    index: idx,
    letter: 'ABCD'[idx],
    text: soal.options[idx],
    answerIndex: soal.answer,
    answerLetter: 'ABCD'[soal.answer],
    answerText: soal.options[soal.answer],
    explain: soal.explain || '',
  };
}

/** @type {Map<string, { chat: string, soal: any, startedAt: number, expiresAt: number }>} */
const sessions = new Map();

/**
 * Mulai sesi soal untuk chat (menimpa sesi lama).
 * @param {string} chat
 * @param {{ jenjang?: string | null, mapel?: string | null, rand?: () => number, now?: number }} [opts]
 */
export function startSoalSession(chat, { jenjang = null, mapel = null, rand = Math.random, now = Date.now() } = {}) {
  const soal = randomSoal({ jenjang, mapel, rand });
  if (!soal) return null;
  const session = {
    chat,
    soal,
    startedAt: now,
    expiresAt: now + SOAL_SESSION_TTL,
  };
  sessions.set(chat, session);
  return { ...session };
}

/**
 * Sesi soal aktif untuk chat (null bila tidak ada / kedaluwarsa).
 * @param {string} chat
 * @param {number} [now]
 */
export function getSoalSession(chat, now = Date.now()) {
  const session = sessions.get(chat);
  if (!session) return null;
  if (now >= session.expiresAt) {
    sessions.delete(chat);
    return null;
  }
  return session;
}

/** Hentikan sesi soal chat; return true bila ada yang dihapus. */
export function clearSoalSession(chat) {
  return sessions.delete(chat);
}
