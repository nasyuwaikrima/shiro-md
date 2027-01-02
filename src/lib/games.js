// Engine game tebak per-chat — pondasi reward (roadmap fase 5).
//
// Satu sesi per chat: soal math (generator) atau teka-teki (bank).
// Jawaban dikirim user sebagai teks bebas tanpa prefix — handler memanggil
// cekJawaban() untuk tiap pesan di chat yang sedang ada sesinya. Menang =
// saldo + exp + gameWins; timeout = jawaban diungkap, tanpa reward.

import { addBalance, addExp, createUser } from './users.js';

export const GAME_DURATION = 60_000;
export const REWARD_BALANCE = [150, 300];
export const REWARD_EXP = 30;

// Sesi aktif: chatId → { id, answer, answerTeks, question, endsAt, timer }
const sessions = new Map();

/** Normalisasi jawaban: huruf kecil, buang semua non-alphanumeric. */
const normalize = (s) =>
  String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '');

// Teka-teki singkat berbahasa Indonesia — jawaban satu kata biar
// normalisasi & deteksinya adil.
const TEBAKAN = [
  { q: 'Punya kota, tapi tak punya rumah. Punya gunung, tapi tak punya kaki. Apa aku?', a: 'peta' },
  { q: 'Semakin banyak diambil, semakin besar ukurannya. Apa itu?', a: 'lubang' },
  { q: 'Bisa jalan tanpa kaki dan menangis tanpa mata. Apa itu?', a: 'awan' },
  { q: 'Dipakai saat dingin, disimpan saat panas — selalu siap di lemari. Apa itu?', a: 'jaket' },
  { q: 'Punya gigi banyak tapi tidak bisa menggigit. Apa itu?', a: 'sisir' },
  { q: 'Dipotong tidak kurang, ditambah tidak bertambah. Apa itu?', a: 'air' },
  { q: 'Naik ke gunung mati, turun ke lembah hidup. Apa itu?', a: 'lampu' },
  { q: 'Kalau dipakai (dinyalakan) dia mati perlahan, kalau tidak dipakai dia utuh. Apa itu?', a: 'lilin' },
  { q: 'Selalu datang tapi tidak pernah sampai. Apa itu?', a: 'besok' },
  { q: 'Punya leher tapi tidak punya kepala. Apa itu?', a: 'botol' },
  { q: 'Satu ember di dalam ember, isinya tetap satu. Apa itu?', a: 'bayangan' },
  { q: 'Semakin dipakai semakin pendek, menulis di atas kertas. Apa itu?', a: 'pensil' },
];

/** Soal baru: math atau teka-teki. Return { question, answer, answerTeks }. */
function soalBaru() {
  if (Math.random() < 0.5) {
    let a = 5 + Math.floor(Math.random() * 46);
    let b = 2 + Math.floor(Math.random() * 19);
    if (a < b) [a, b] = [b, a]; // pengurangan tak boleh negatif — normalize membuang minus
    const ops = [
      { op: '+', f: (x, y) => x + y },
      { op: '-', f: (x, y) => x - y },
      { op: '×', f: (x, y) => x * y },
    ];
    const { op, f } = ops[Math.floor(Math.random() * ops.length)];
    const answer = f(a, b);
    return {
      question: `Berapa hasil dari *${a} ${op} ${b}*?`,
      answer: String(answer),
      answerTeks: String(answer),
    };
  }
  const t = TEBAKAN[Math.floor(Math.random() * TEBAKAN.length)];
  return { question: t.q, answer: normalize(t.a), answerTeks: t.a };
}

export function rewardBalance() {
  const [min, max] = REWARD_BALANCE;
  return min + Math.floor(Math.random() * (max - min + 1));
}

/**
 * Mulai sesi tebak di chat. Return sesi baru, atau null kalau masih
 * ada sesi yang belum selesai (pemanggil yang menyampaikannya ke user).
 */
export function mulaiTebak(chatId) {
  const existing = sessions.get(chatId);
  if (existing) return null;

  const soal = soalBaru();
  const sesi = {
    id: Date.now(),
    ...soal,
    endsAt: Date.now() + GAME_DURATION,
    timer: null,
  };
  sessions.set(chatId, sesi);
  return sesi;
}

/** Sesi aktif di chat (untuk timer timeout command), atau null. */
export function soalAktif(chatId) {
  return sessions.get(chatId) || null;
}

/** Akhiri sesi (timeout / paksa). Harus dipanggil juga oleh timer. */
export function akhiriTebak(chatId) {
  const sesi = sessions.get(chatId);
  if (sesi?.timer) clearTimeout(sesi.timer);
  sessions.delete(chatId);
  return sesi || null;
}

/** Daftarkan timer timeout — command yang memasangnya punya ctx kirim. */
export function pasangTimer(chatId, sesi, fn) {
  const timer = setTimeout(fn, GAME_DURATION);
  timer.unref?.(); // jangan biarkan proses ngambang gara-gara timer game
  if (sessions.get(chatId)?.id === sesi.id) sessions.get(chatId).timer = timer;
}

/**
 * Cek jawaban user untuk chat ini. Benar → reward diproses dan sesi
 * ditutup, return { balance, exp, streakTidakAda... }; salah / tidak ada
 * sesi → null (pesan lolos sebagai chat biasa).
 */
export function cekJawaban(ctx) {
  const sesi = sessions.get(ctx.m.chat);
  if (!sesi) return null;

  // Prefix jelas = dia sedang memanggil command, bukan menjawab.
  if (ctx.prefix) return null;
  if (normalize(ctx.m.body) !== sesi.answer) return null;

  akhiriTebak(ctx.m.chat);

  const balance = rewardBalance();
  addBalance(ctx.sender, balance);
  addExp(ctx.sender, REWARD_EXP);
  const user = createUser(ctx.sender);
  user.gameWins = (user.gameWins || 0) + 1;

  return { balance, exp: REWARD_EXP, soal: sesi };
}
