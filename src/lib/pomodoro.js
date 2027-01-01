// Timer Pomodoro & stopwatch lokal (sesi di memori per chat, tanpa jaringan):
// pomodoro dua fase (fokus → istirahat) dan stopwatch start/stop.
// `now` bisa diinjeksi untuk test. Dipakai command .pomodoro / .stopwatch.

export const POMODORO_FOCUS_MIN = { min: 1, max: 120, default: 25 };
export const POMODORO_BREAK_MIN = { min: 1, max: 30, default: 5 };

/** @type {Map<string, { chat: string, focusMin: number, breakMin: number, phase: string, startedAt: number, endsAt: number }>} */
const pomodoroSessions = new Map();

/** @type {Map<string, { chat: string, startedAt: number }>} */
const stopwatchSessions = new Map();

function cekRentang(nilai, nama, batas) {
  const n = Math.round(Number(nilai));
  if (!Number.isFinite(n) || n < batas.min || n > batas.max) {
    throw new Error(`${nama} harus angka ${batas.min}-${batas.max} menit.`);
  }
  return n;
}

/** Format durasi ms → "1 jam 5 menit 10 detik" (nol dibuang). */
export function formatDurasi(ms) {
  const total = Math.max(0, Math.round(ms / 1000));
  const jam = Math.floor(total / 3600);
  const menit = Math.floor((total % 3600) / 60);
  const detik = total % 60;
  const bagian = [];
  if (jam) bagian.push(`${jam} jam`);
  if (menit) bagian.push(`${menit} menit`);
  if (detik || !bagian.length) bagian.push(`${detik} detik`);
  return bagian.join(' ');
}

/**
 * Mulai sesi pomodoro untuk chat (menimpa sesi lama).
 * @param {string} chat
 * @param {{ focusMin?: number, breakMin?: number, now?: number }} [opts]
 */
export function startPomodoro(chat, { focusMin = POMODORO_FOCUS_MIN.default, breakMin = POMODORO_BREAK_MIN.default, now = Date.now() } = {}) {
  const fokus = cekRentang(focusMin, 'Durasi fokus', POMODORO_FOCUS_MIN);
  const istirahat = cekRentang(breakMin, 'Durasi istirahat', POMODORO_BREAK_MIN);
  const session = {
    chat,
    focusMin: fokus,
    breakMin: istirahat,
    phase: 'fokus',
    startedAt: now,
    endsAt: now + fokus * 60_000,
  };
  pomodoroSessions.set(chat, session);
  return { ...session };
}

/**
 * Ambil sesi pomodoro aktif; fase maju otomatis, selesai → dihapus.
 * @param {string} chat
 * @param {number} [now]
 */
export function getPomodoro(chat, now = Date.now()) {
  const session = pomodoroSessions.get(chat);
  if (!session) return null;
  if (now < session.endsAt) {
    return { ...session, sisaMs: session.endsAt - now, done: false, faseBaru: false };
  }
  if (session.phase === 'fokus') {
    session.phase = 'istirahat';
    session.endsAt += session.breakMin * 60_000;
    pomodoroSessions.set(chat, session);
    if (now < session.endsAt) {
      return { ...session, sisaMs: session.endsAt - now, done: false, faseBaru: true };
    }
  }
  pomodoroSessions.delete(chat);
  return { ...session, sisaMs: 0, done: true, faseBaru: false };
}

/** Hentikan sesi pomodoro chat; return sesi yang dihapus atau null. */
export function stopPomodoro(chat) {
  const session = pomodoroSessions.get(chat);
  if (!session) return null;
  pomodoroSessions.delete(chat);
  return { ...session };
}

/**
 * Mulai stopwatch untuk chat (menimpa sesi lama).
 * @param {string} chat
 * @param {{ now?: number }} [opts]
 */
export function startStopwatch(chat, { now = Date.now() } = {}) {
  const session = { chat, startedAt: now };
  stopwatchSessions.set(chat, session);
  return { ...session };
}

/**
 * Ambil stopwatch aktif beserta durasi berjalan.
 * @param {string} chat
 * @param {number} [now]
 */
export function getStopwatch(chat, now = Date.now()) {
  const session = stopwatchSessions.get(chat);
  if (!session) return null;
  return { ...session, elapsedMs: Math.max(0, now - session.startedAt) };
}

/** Hentikan stopwatch; return durasi akhir atau null bila tidak ada. */
export function stopStopwatch(chat, now = Date.now()) {
  const session = stopwatchSessions.get(chat);
  if (!session) return null;
  stopwatchSessions.delete(chat);
  return { ...session, elapsedMs: Math.max(0, now - session.startedAt) };
}
