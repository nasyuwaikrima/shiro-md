// Game engine tambahan: family100, susunkata, asotika.
// Pola sama dengan games.js: sesi per chat, jawaban bebas, timeout.

import { addBalance, addExp, createUser } from './users.js';

export const GAME_DURATION = 90_000; // 90 detik untuk game lebih kompleks

// Sesi aktif per game: chatId → { id, answers, answered, question, endsAt, timer }
const sessions = {
  family100: new Map(),
  susunkata: new Map(),
  asotika: new Map(),
};

/** Normalisasi jawaban untuk perbandingan. */
const normalize = (s) =>
  String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '');

// ==================== FAMILY 100 ====================

const FAMILY100_QUESTIONS = [
  { q: 'Sebutkan 5 benda yang ada di dapur!', answers: ['kitchen', 'dapur', 'panci', 'piring', 'sendok', 'garpu', 'pisau', 'kompor', 'kulkas', 'microwave', 'oven', 'blender', 'syrup', 'gelas', 'mangkuk', 'sugar', 'gula', 'rice', 'nasi', 'vegetable', 'sayur', 'meat', 'daging', 'spice', 'bumbu'] },
  { q: 'Sebutkan 5 negara di Asia!', answers: ['indonesia', 'malaysia', 'singapura', 'thailand', 'vietnam', 'jepang', 'korea', 'china', 'cina', 'india', 'filipina', 'philippines', 'laos', 'kamboja', 'myanmar', 'brunei', 'timor', 'nepal', 'bangladesh', 'pakistan', 'srilanka'] },
  { q: 'Sebutkan 5 hewan yang bisa terbang!', answers: ['burung', 'bird', 'pesawat', 'plane', 'kelawar', 'bat', 'serangga', 'insect', 'lebah', 'bee', 'kupu', 'butterfly', 'nyamuk', 'mosquito', 'lalat', 'fly', 'elang', 'eagle', 'merpati', 'pigeon', 'bebek', 'duck', 'ayam', 'chicken', 'untadata', 'pterosaur'] },
  { q: 'Sebutkan 5 warna!', answers: ['merah', 'red', 'biru', 'blue', 'hijau', 'green', 'kuning', 'yellow', 'hitam', 'black', 'putih', 'white', 'ungu', 'purple', 'oranye', 'orange', 'coklat', 'brown', 'abu', 'gray', 'pink', 'merah muda', 'magenta', 'tosca', 'teal'] },
  { q: 'Sebutkan 5 buah!', answers: ['apel', 'apple', 'jeruk', 'orange', 'pisang', 'banana', 'mangga', 'mango', 'anggur', 'grape', 'semangka', 'watermelon', 'melon', 'pepaya', 'papaya', 'nanas', 'pineapple', 'rambutan', 'durian', 'manggis', 'salak', 'stroberi', 'strawberry', 'blueberry', 'kiwi'] },
];

export function mulaiFamily100(chatId) {
  const existing = sessions.family100.get(chatId);
  if (existing) return null;

  const q = FAMILY100_QUESTIONS[Math.floor(Math.random() * FAMILY100_QUESTIONS.length)];
  const sesi = {
    id: Date.now(),
    question: q.q,
    answers: q.answers.map(normalize),
    answered: [],
    endsAt: Date.now() + GAME_DURATION,
    timer: null,
  };
  sessions.family100.set(chatId, sesi);
  return sesi;
}

export function family100Aktif(chatId) {
  return sessions.family100.get(chatId) || null;
}

export function akhiriFamily100(chatId) {
  const sesi = sessions.family100.get(chatId);
  if (sesi?.timer) clearTimeout(sesi.timer);
  sessions.family100.delete(chatId);
  return sesi || null;
}

export function pasangTimerFamily100(chatId, sesi, fn) {
  const timer = setTimeout(fn, GAME_DURATION);
  timer.unref?.();
  if (sessions.family100.get(chatId)?.id === sesi.id) {
    sessions.family100.get(chatId).timer = timer;
  }
}

export function cekJawabanFamily100(ctx) {
  const sesi = sessions.family100.get(ctx.m.chat);
  if (!sesi) return null;

  if (ctx.prefix) return null;

  const jawaban = normalize(ctx.m.body);
  if (!sesi.answers.includes(jawaban)) return null;

  // Sudah dijawab?
  if (sesi.answered.includes(jawaban)) {
    return { correct: false, message: 'Jawaban itu sudah pernah dijawab!' };
  }

  sesi.answered.push(jawaban);

  // Semua terjawab?
  if (sesi.answered.length >= sesi.answers.length) {
    akhiriFamily100(ctx.m.chat);
    const balance = 200 + Math.floor(Math.random() * 100);
    addBalance(ctx.sender, balance);
    addExp(ctx.sender, 40);
    const user = createUser(ctx.sender);
    user.gameWins = (user.gameWins || 0) + 1;
    return { correct: true, complete: true, balance, message: 'Semua jawaban ditemukan!' };
  }

  // Reward per jawaban benar
  const balance = 20;
  addBalance(ctx.sender, balance);
  addExp(ctx.sender, 5);

  return { correct: true, balance, remaining: sesi.answers.length - sesi.answered.length };
}

// ==================== SUSUNKATA ====================

const SUSUNKATA_WORDS = [
  { scrambled: 'kucing', answer: 'kucing', hint: 'Hewan peliharaan yang suka mengeong' },
  { scrambled: 'rumah', answer: 'rumah', hint: 'Tempat tinggal' },
  { scrambled: 'sekolah', answer: 'sekolah', hint: 'Tempat belajar' },
  { scrambled: 'makan', answer: 'makan', hint: 'Kegiatan mengisi perut' },
  { scrambled: 'minum', answer: 'minum', hint: 'Kegiatan menghilangkan haus' },
  { scrambled: 'buku', answer: 'buku', hint: 'Tempat membaca cerita' },
  { scrambled: 'meja', answer: 'meja', hint: 'Furnitur untuk makan' },
  { scrambled: 'kursi', answer: 'kursi', hint: 'Furnitur untuk duduk' },
  { scrambled: 'pohon', answer: 'pohon', hint: 'Tumbuhan yang besar' },
  { scrambled: 'bunga', answer: 'bunga', hint: 'Bagian tumbuhan yang wangi' },
  { scrambled: 'laut', answer: 'laut', hint: 'Air asin yang luas' },
  { scrambled: 'gunung', answer: 'gunung', hint: 'Tempatan yang tinggi' },
  { scrambled: 'sungai', answer: 'sungai', hint: 'Air yang mengalir' },
  { scrambled: 'hujan', answer: 'hujan', hint: 'Air dari langit' },
  { scrambled: 'matahari', answer: 'matahari', hint: 'Bintang pengataan Bumi' },
];

export function mulaiSusunkata(chatId) {
  const existing = sessions.susunkata.get(chatId);
  if (existing) return null;

  const w = SUSUNKATA_WORDS[Math.floor(Math.random() * SUSUNKATA_WORDS.length)];
  // Acak huruf
  const scrambled = w.scrambled.split('').sort(() => Math.random() - 0.5).join('');
  
  const sesi = {
    id: Date.now(),
    question: `Susun kata ini: "${scrambled}"`,
    answer: w.answer,
    hint: w.hint,
    endsAt: Date.now() + GAME_DURATION,
    timer: null,
  };
  sessions.susunkata.set(chatId, sesi);
  return sesi;
}

export function susunkataAktif(chatId) {
  return sessions.susunkata.get(chatId) || null;
}

export function akhiriSusunkata(chatId) {
  const sesi = sessions.susunkata.get(chatId);
  if (sesi?.timer) clearTimeout(sesi.timer);
  sessions.susunkata.delete(chatId);
  return sesi || null;
}

export function pasangTimerSusunkata(chatId, sesi, fn) {
  const timer = setTimeout(fn, GAME_DURATION);
  timer.unref?.();
  if (sessions.susunkata.get(chatId)?.id === sesi.id) {
    sessions.susunkata.get(chatId).timer = timer;
  }
}

export function cekJawabanSusunkata(ctx) {
  const sesi = sessions.susunkata.get(ctx.m.chat);
  if (!sesi) return null;

  if (ctx.prefix) return null;

  const jawaban = normalize(ctx.m.body);
  if (jawaban !== normalize(sesi.answer)) return null;

  akhiriSusunkata(ctx.m.chat);

  const balance = 150 + Math.floor(Math.random() * 100);
  addBalance(ctx.sender, balance);
  addExp(ctx.sender, 35);
  const user = createUser(ctx.sender);
  user.gameWins = (user.gameWins || 0) + 1;

  return { correct: true, balance, message: 'Benar!' };
}

// ==================== ASOTIKA (EMOJI GUESSING) ====================

const ASOTIKA_PUZZLES = [
  { emoji: '👁️📖🐱', answer: 'buku', hint: 'Gabungan mata + baca + kucing?' },
  { emoji: '🌧️☔🏠', answer: 'hujan', hint: 'Musim + payung + rumah?' },
  { emoji: '🔥🍳🍳', answer: 'masak', hint: 'Api + wajan + telur?' },
  { emoji: '🌙⭐🌌', answer: 'malam', hint: 'Bulan + bintang + langit?' },
  { emoji: '🏃💨💨', answer: 'lari', hint: 'Orang + cepat + cepat?' },
  { emoji: '😴🛏️💤', answer: 'tidur', hint: 'Mengantuk + kasur + zzz?' },
  { emoji: '🍚🥢🇮🇩', answer: 'nasi', hint: 'Makanan + sumpit + negara?' },
  { emoji: '📱💬📞', answer: 'telepon', hint: 'Gadget + chat + panggil?' },
  { emoji: '🚗💨🛣️', answer: 'mobil', hint: 'Kendaraan + cepat + jalan?' },
  { emoji: '🌊🏄🏖️', answer: 'pantai', hint: 'Air + selancar + pasir?' },
];

export function mulaiAsotika(chatId) {
  const existing = sessions.asotika.get(chatId);
  if (existing) return null;

  const p = ASOTIKA_PUZZLES[Math.floor(Math.random() * ASOTIKA_PUZZLES.length)];
  
  const sesi = {
    id: Date.now(),
    question: p.emoji,
    answer: p.answer,
    hint: p.hint,
    endsAt: Date.now() + GAME_DURATION,
    timer: null,
  };
  sessions.asotika.set(chatId, sesi);
  return sesi;
}

export function asotikaAktif(chatId) {
  return sessions.asotika.get(chatId) || null;
}

export function akhiriAsotika(chatId) {
  const sesi = sessions.asotika.get(chatId);
  if (sesi?.timer) clearTimeout(sesi.timer);
  sessions.asotika.delete(chatId);
  return sesi || null;
}

export function pasangTimerAsotika(chatId, sesi, fn) {
  const timer = setTimeout(fn, GAME_DURATION);
  timer.unref?.();
  if (sessions.asotika.get(chatId)?.id === sesi.id) {
    sessions.asotika.get(chatId).timer = timer;
  }
}

export function cekJawabanAsotika(ctx) {
  const sesi = sessions.asotika.get(ctx.m.chat);
  if (!sesi) return null;

  if (ctx.prefix) return null;

  const jawaban = normalize(ctx.m.body);
  if (jawaban !== normalize(sesi.answer)) return null;

  akhiriAsotika(ctx.m.chat);

  const balance = 180 + Math.floor(Math.random() * 120);
  addBalance(ctx.sender, balance);
  addExp(ctx.sender, 40);
  const user = createUser(ctx.sender);
  user.gameWins = (user.gameWins || 0) + 1;

  return { correct: true, balance, message: 'Benar!' };
}