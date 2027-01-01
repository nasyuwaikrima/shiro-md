// Tic-tac-toe lawan bot lokal: papan 3×3, pemain X, bot O dengan minimax
// (tak terkalahkan), sesi per chat di memori. Dipakai command .ttt.

export const TTT_SESSION_TTL = 10 * 60_000;

const KEMENANGAN = [
  [0, 1, 2], [3, 4, 5], [6, 7, 8],
  [0, 3, 6], [1, 4, 7], [2, 5, 8],
  [0, 4, 8], [2, 4, 6],
];

/** @type {Map<string, { chat: string, papan: string[], startedAt: number, expiresAt: number }>} */
const sessions = new Map();

function pemenang(papan) {
  for (const [a, b, c] of KEMENANGAN) {
    if (papan[a] && papan[a] === papan[b] && papan[a] === papan[c]) {
      return papan[a];
    }
  }
  return papan.every((c) => c) ? 'seri' : null;
}

function langkahTersedia(papan) {
  return papan.map((c, i) => (c ? null : i)).filter((i) => i !== null);
}

function minimax(papan, giliranBot) {
  const hasil = pemenang(papan);
  if (hasil === 'O') return { skor: 10 };
  if (hasil === 'X') return { skor: -10 };
  if (hasil === 'seri') return { skor: 0 };
  const tersedia = langkahTersedia(papan);
  /** @type {{ skor: number, posisi: number } | null} */
  let terbaik = null;
  for (const i of tersedia) {
    papan[i] = giliranBot ? 'O' : 'X';
    const hasil = minimax(papan, !giliranBot);
    const skor = hasil ? hasil.skor : 0;
    papan[i] = '';
    if (terbaik === null || (giliranBot ? skor > terbaik.skor : skor < terbaik.skor)) {
      terbaik = { skor, posisi: i };
    }
  }
  return terbaik ?? { skor: 0, posisi: tersedia[0] ?? 0 };
}

/** Bot pilih posisi terbaik (minimax); acak antara skor sama biar tidak monoton. */
export function langkahBot(papan, rand = Math.random) {
  const tersedia = langkahTersedia(papan);
  if (!tersedia.length) return null;
  const dinilai = tersedia
    .map((i) => {
      papan[i] = 'O';
      const hasil = minimax(papan, false);
      papan[i] = '';
      return { posisi: i, skor: hasil ? hasil.skor : 0 };
    })
    .sort((a, b) => b.skor - a.skor || a.posisi - b.posisi);
  const terbaik = dinilai.filter((d) => d.skor === dinilai[0].skor);
  return terbaik[Math.floor(rand() * terbaik.length)].posisi;
}

/**
 * Mulai sesi tic-tac-toe untuk chat (menimpa sesi lama).
 * @param {string} chat
 * @param {{ now?: number }} [opts]
 */
export function mulaiTtt(chat, { now = Date.now() } = {}) {
  const session = {
    chat,
    papan: Array(9).fill(''),
    startedAt: now,
    expiresAt: now + TTT_SESSION_TTL,
  };
  sessions.set(chat, session);
  return { ...session };
}

/**
 * Sesi aktif untuk chat (null bila tidak ada / kedaluwarsa).
 * @param {string} chat
 * @param {number} [now]
 */
export function getSesiTtt(chat, now = Date.now()) {
  const session = sessions.get(chat);
  if (!session) return null;
  if (now >= session.expiresAt) {
    sessions.delete(chat);
    return null;
  }
  return session;
}

/** Hapus sesi; return true bila ada yang dihapus. */
export function stopTtt(chat) {
  return sessions.delete(chat);
}

/**
 * Langkah pemain X di posisi 1-9, lalu bot membalas.
 * Return { papan, hasil: null|'X'|'O'|'seri', posisiBot }
 * @param {string} chat
 * @param {number} posisi
 * @param {{ rand?: () => number }} [opts]
 */
export function langkahPemain(chat, posisi, { rand = Math.random } = {}) {
  const session = getSesiTtt(chat);
  if (!session) return null;
  const p = Math.round(Number(posisi));
  if (!Number.isInteger(p) || p < 1 || p > 9) {
    return { error: 'Posisi harus angka 1-9.' };
  }
  const papan = session.papan;
  if (papan[p - 1]) {
    return { error: `Posisi ${p} sudah terisi.` };
  }
  papan[p - 1] = 'X';
  let hasil = pemenang(papan);
  if (hasil) {
    sessions.delete(chat);
    return { papan: [...papan], hasil, posisiBot: null };
  }
  const bot = langkahBot(papan, rand);
  if (bot === null) {
    sessions.delete(chat);
    return { papan: [...papan], hasil: 'seri', posisiBot: null };
  }
  papan[bot] = 'O';
  hasil = pemenang(papan);
  if (hasil) {
    sessions.delete(chat);
    return { papan: [...papan], hasil, posisiBot: bot + 1 };
  }
  sessions.set(chat, session);
  return { papan: [...papan], hasil: null, posisiBot: bot + 1 };
}

/** Format papan untuk balasan chat. */
export function formatPapan(papan) {
  const tampil = papan.map((c, i) => c || String(i + 1));
  return (
    `${tampil[0]} | ${tampil[1]} | ${tampil[2]}\n` +
    `---------\n` +
    `${tampil[3]} | ${tampil[4]} | ${tampil[5]}\n` +
    `---------\n` +
    `${tampil[6]} | ${tampil[7]} | ${tampil[8]}`
  );
}
