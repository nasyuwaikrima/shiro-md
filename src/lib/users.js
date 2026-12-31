// Database user sederhana berbasis JSON — pondasi ekonomi Shiro:
// saldo, exp/level, limit harian, checkin streak, dan referral.
// File dibuat otomatis saat pertama kali dipakai.
//
// Tulis selalu atomic (tmp + rename) — crash di tengah penulisan tidak
// boleh meninggalkan users.json setengah jadi (database satu-satunya).

import { USERS_DB } from '../paths.js';
import { JsonStore } from '../infrastructure/storage/json-store.js';
import { getEntitlements } from './subscription.js';
import { US_PREFIX, newShiroId, isShiroUserId } from './shiro-ids.js';

// JsonStore: atomic write, recovery dari .bak saat korup, snapshot migrasi.
const store = new JsonStore({ file: USERS_DB });

let db = store.load();

/** Limit harian default user baru. */
export const LIMIT_MAX = 20;

/** Exp per command fitur (bukan owner). */
export const EXP_PER_COMMAND = 5;

/** Exp yang dibutuhkan untuk naik dari level `level`. */
export const expForNext = (level) => level * 250;

/** Reward saldo tiap naik level. */
export const LEVEL_UP_REWARD = 200;

// ---- Checkin ----
export const CHECKIN_BASE = 100;
export const CHECKIN_STREAK_BONUS = 25;
/** Streak ke-berapa berhenti bertambah (bonus maks = base + cap*bonus). */
export const CHECKIN_STREAK_CAP = 10;
export const CHECKIN_EXP = 50;
/** Tiap streak kelipatan berapa dapat bonus limit +1. */
export const CHECKIN_LIMIT_EVERY = 2;

// ---- Referral ----
export const REF_REWARD_REFERRER = { balance: 500, limit: 5, exp: 100 };
export const REF_REWARD_CLAIMER = { balance: 250, limit: 3, exp: 50 };
/** Umur akun maksimal (ms) untuk boleh klaim referral. */
export const REF_CLAIM_WINDOW = 7 * 24 * 3600_000;

// Abjad kode referral tanpa karakter rancu (0/O, 1/I/L).
const CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

/** Timestamp 00:00 WIB (UTC+7) berikutnya — momen reset limit. */
function nextWibMidnight() {
  const now = new Date();
  const wib = new Date(now.getTime() + 7 * 3600_000);
  return (
    Date.UTC(wib.getUTCFullYear(), wib.getUTCMonth(), wib.getUTCDate() + 1) -
    7 * 3600_000
  );
}

/** Tanggal hari ini (zona WIB) sebagai 'YYYY-MM-DD' — kunci streak. */
function wibToday() {
  return new Date(Date.now() + 7 * 3600_000).toISOString().slice(0, 10);
}

/** Tanggal kemarin (zona WIB) sebagai 'YYYY-MM-DD'. */
function wibYesterday() {
  return new Date(Date.now() + 7 * 3600_000 - 24 * 3600_000)
    .toISOString()
    .slice(0, 10);
}

/** Senin 00:00 WIB berikutnya — momen reset kuota mingguan. */
function nextMondayWib() {
  const now = new Date();
  const wib = new Date(now.getTime() + 7 * 3600_000);
  const daysAhead = ((8 - wib.getUTCDay()) % 7) || 7;
  return (
    Date.UTC(
      wib.getUTCFullYear(),
      wib.getUTCMonth(),
      wib.getUTCDate() + daysAhead,
    ) -
    7 * 3600_000
  );
}

/**
 * Pakai satu slot kuota mingguan (join, kelola grup, dll). Return false
 * bila kuota habis. Reset otomatis setiap Senin 00:00 WIB — angka `max`
 * ditentukan pemanggil dari entitlement (free → FREE_QUOTAS).
 */
export function pakaiKuotaMingguan(id, key, max) {
  if (!Number.isInteger(max) || max <= 0) return false;
  const user = createUser(id);
  user.weekly ??= {};
  const now = Date.now();
  let kuota = user.weekly[key];
  if (!kuota || now >= kuota.resetAt) {
    kuota = { count: 0, resetAt: nextMondayWib() };
    user.weekly[key] = kuota;
  }
  if (kuota.count >= max) return false;
  kuota.count += 1;
  saveDB();
  return true;
}

/** Reset limit harian 00:00 WIB — mutasi user bila waktunya telah tiba.
 *  Kuota paket (subscription) ikut: dasar = max(limitMax, dailyLimit). */
function applyDailyReset(user) {
  const now = Date.now();
  if (!user.limitResetAt || now >= user.limitResetAt) {
    const kuota = Number(getEntitlements(user.id).dailyLimit) || 0;
    user.limit = Math.max(user.limitMax ?? LIMIT_MAX, kuota);
    user.limitResetAt = nextWibMidnight();
    saveDB();
  }
}

export function loadDB() {
  db = store.load();
}

// db in-memory = satu sumber kebenaran selama proses hidup; bot adalah
// penulis tunggal file ini. loadDB() dipanggil HANYA di init — memanggil
// ulang di tengah operasi membuat referensi user yang sudah dipegang
// pemanggil menjadi stale (mutasinya hilang saat saveDB menulis objek baru).

export function saveDB() {
  store.write(db);
}

export function getUser(id) {
  const user = db[id];
  if (!user) return null;
  applyDailyReset(user);
  return user;
}

export function createUser(id) {
  if (!db[id]) {
    db[id] = {
      id,
      exp: 0,
      level: 1,
      balance: 0,
      limit: LIMIT_MAX,
      limitMax: LIMIT_MAX,
      limitResetAt: nextWibMidnight(),
      premium: false,
      registered: true,
      joinDate: Date.now(),
      // Reward & engagement
      refCode: null,
      refBy: null,
      refCount: 0,
      checkinStreak: 0,
      checkinLast: null,
      gameWins: 0,
      // Reputasi (Batch 2) — bisa dipakai gate fitur premium
      reputation: 0,
      reputationAt: null,
      // Jam tenang per-user (M15 / Fase 02) — DM non-urgent (reminder
      // langganan) ditunda selama window ini; WIB 0-23, null = OFF.
      quietStart: null,
      quietEnd: null,
      // Identitas SHIRO (M19): ID ramah + pushname/PN hasil resolve —
      // dipakai tampilan nama di welcome & kartu organisasi.
      shiroId: newShiroId(US_PREFIX),
      name: null,
      pn: null,
    };
    saveDB();
  }
  return db[id];
}

/**
 * Simpan identitas user (M19): pushname + PN hasil resolve LID dari
 * handler. Hemat tulis — save hanya saat ada nilai baru.
 *
 * @param {string} id
 * @param {{ name?: string | null, pn?: string | null }} [ident]
 */
export function updateIdentity(id, { name, pn } = {}) {
  /** @type {any} */
  const user = db[id] ?? createUser(id);
  let changed = false;
  if (name && user.name !== String(name)) {
    user.name = String(name).slice(0, 100);
    changed = true;
  }
  if (pn && user.pn !== pn) {
    user.pn = pn;
    changed = true;
  }
  if (changed) saveDB();
  return user;
}

/** SHIRO ID user — generate lazy untuk user lawas (pra-M19). */
export function ensureUserShiroId(id) {
  /** @type {any} */
  const user = db[id] ?? createUser(id);
  if (!user.shiroId) {
    const taken = new Set(Object.values(db).map((u) => u.shiroId).filter(Boolean));
    let candidate = newShiroId(US_PREFIX);
    for (let i = 0; i < 5 && taken.has(candidate); i++) {
      candidate = newShiroId(US_PREFIX);
    }
    user.shiroId = candidate;
    saveDB();
  }
  return user.shiroId;
}

/**
 * Cari nama (pushname) user dari JID apa pun — key record, PN tersimpan,
 * atau cocok digit (era LID: key @lid vs owner @s.whatsapp.net domain
 * berbeda tapi digit sama). Null kalau belum pernah terlihat.
 */
export function findNameByJid(jid) {
  if (!jid) return null;
  const digits = String(jid).replace(/\D/g, '');
  for (const u of Object.values(db)) {
    if (!u.name) continue;
    if (u.id === jid || (u.pn && u.pn === jid)) return u.name;
    if (digits.length >= 6) {
      if (String(u.id).replace(/\D/g, '') === digits) return u.name;
      if (u.pn && String(u.pn).replace(/\D/g, '') === digits) return u.name;
    }
  }
  return null;
}

/** shiro-us-* atau JID → record user. Null kalau tidak dikenal. */
export function findUserByRef(ref) {
  const r = String(ref || '').trim();
  if (!r) return null;
  if (isShiroUserId(r)) {
    return Object.values(db).find((u) => u.shiroId === r) || null;
  }
  return db[r] || null;
}

/**
 * Tambah saldo. Jumlah negatif boleh (potong saldo) tapi saldo tidak
 * pernah minus — kembalikan saldo akhir.
 */
export function addBalance(id, amount) {
  const user = createUser(id);
  user.balance = Math.max(0, (user.balance ?? 0) + amount);
  saveDB();
  return user.balance;
}

/**
 * Bonus limit hari ini (mis. dari checkin/referral). Menambah limit
 * berjalan — TIDAK mengubah limitMax, jadi hilang saat reset harian
 * (bonus terpakai hari itu, tidak menumpuk selamanya).
 */
export function addLimitBonus(id, amount = 1) {
  const user = createUser(id);
  user.limit += amount;
  saveDB();
  return user.limit;
}

/**
 * Tambah exp; naik level otomatis + reward saldo per kenaikan.
 * Return { leveledUp, level, exp, reward } — reward total saldo yang
 * masuk bila naik level (0 kalau tidak).
 */
export function addExp(id, amount = EXP_PER_COMMAND) {
  const user = createUser(id);
  user.exp = Math.max(0, (user.exp ?? 0) + amount);

  let leveledUp = false;
  let reward = 0;
  while (user.exp >= expForNext(user.level)) {
    user.exp -= expForNext(user.level);
    user.level += 1;
    leveledUp = true;
    reward += LEVEL_UP_REWARD;
  }
  if (leveledUp) user.balance += reward;
  saveDB();
  return { leveledUp, level: user.level, exp: user.exp, reward };
}

/**
 * Checkin harian. Return:
 * - { ok:false, already:true, nextAt } — sudah checkin hari ini
 * - { ok:true, streak, reward: {balance, exp, limit} }
 */
export function doCheckin(id) {
  const user = createUser(id);
  const today = wibToday();

  if (user.checkinLast === today) {
    return { ok: false, already: true, nextAt: user.limitResetAt };
  }

  // Nyambung dengan kemarin → streak lanjut; bolong → mulai dari 1.
  user.checkinStreak =
    user.checkinLast === wibYesterday() ? (user.checkinStreak || 0) + 1 : 1;
  user.checkinLast = today;

  const bonusStreak = Math.min(user.checkinStreak, CHECKIN_STREAK_CAP);
  const balance = CHECKIN_BASE + CHECKIN_STREAK_BONUS * (bonusStreak - 1);
  const limit =
    user.checkinStreak % CHECKIN_LIMIT_EVERY === 0 ? 1 : 0;

  user.balance += balance;
  user.exp += CHECKIN_EXP;
  if (limit) user.limit += limit;
  saveDB();

  return {
    ok: true,
    streak: user.checkinStreak,
    reward: { balance, exp: CHECKIN_EXP, limit },
  };
}

/** Kode referral user — dibuat sekali dan tersimpan. */
export function refCodeFor(id) {
  const user = createUser(id);
  if (user.refCode) return user.refCode;

  const taken = new Set(
    Object.values(db)
      .map((u) => u.refCode)
      .filter(Boolean),
  );
  let code;
  do {
    code =
      'SHIRO-' +
      Array.from(
        { length: 4 },
        () => CODE_ALPHABET[Math.floor(Math.random() * CODE_ALPHABET.length)],
      ).join('');
  } while (taken.has(code));

  user.refCode = code;
  saveDB();
  return code;
}

/** Cari user berdasarkan kode referral (atau null). */
export function findReferrer(code) {
  const want = String(code || '').trim().toUpperCase();
  return Object.values(db).find((u) => u.refCode === want) || null;
}

/**
 * Klaim kode referral. Return:
 * - { ok:true, referrer }
 * - { ok:false, reason } — 'format' | 'not-found' | 'self' | 'claimed' |
 *   'too-old'
 */
export function claimReferral(id, code) {
  const user = createUser(id);
  const clean = String(code || '').trim().toUpperCase();
  if (!/^SHIRO-[A-Z0-9]{4}$/.test(clean)) return { ok: false, reason: 'format' };

  const referrer = findReferrer(clean);
  if (!referrer) return { ok: false, reason: 'not-found' };
  if (referrer.id === user.id) return { ok: false, reason: 'self' };
  if (user.refBy) return { ok: false, reason: 'claimed' };
  if (Date.now() - (user.joinDate ?? Date.now()) > REF_CLAIM_WINDOW) {
    return { ok: false, reason: 'too-old' };
  }

  user.refBy = referrer.id;
  user.balance += REF_REWARD_CLAIMER.balance;
  user.limit += REF_REWARD_CLAIMER.limit;
  user.exp += REF_REWARD_CLAIMER.exp;

  // Referrer boleh sudah tidak ada lagi di db (dihapus manual) — tetap
  // aman karena findReferrer mengembalikan objek dari db yang sama.
  referrer.refCount = (referrer.refCount || 0) + 1;
  referrer.balance += REF_REWARD_REFERRER.balance;
  referrer.limit += REF_REWARD_REFERRER.limit;
  referrer.exp += REF_REWARD_REFERRER.exp;

  saveDB();
  return { ok: true, referrer };
}

/**
 * Preferensi per-user: ikut di-tag `.tagall`/`.hidetag` atau tidak.
 * Toggle — return status terbaru (true = senyap, tidak di-tag).
 */
export function toggleMention(id) {
  const user = createUser(id);
  user.mentionOff = !user.mentionOff;
  saveDB();
  return user.mentionOff;
}

/**
 * Jam tenang per-user (M15). start/end WIB 0-23, boleh lewat tengah
 * malam (22-6). null/null = OFF. Validasi longgar di sini — command
 * yang memfilter format; nilai liar diabaikan (tetap OFF).
 */
export function setQuietUser(id, start, end) {
  const user = createUser(id);
  const valid =
    Number.isInteger(start) && Number.isInteger(end) &&
    start >= 0 && start <= 23 && end >= 0 && end <= 23 &&
    start !== end;
  user.quietStart = valid ? start : null;
  user.quietEnd = valid ? end : null;
  saveDB();
  return { quietStart: user.quietStart, quietEnd: user.quietEnd };
}

/** True kalau user sedang di dalam jam tenangnya (WIB). User baru = false. */
export function isUserQuietHours(id, now = Date.now()) {
  const user = db[id];
  const { quietStart, quietEnd } = user || {};
  if (
    quietStart == null || quietEnd == null ||
    quietStart === quietEnd ||
    quietStart < 0 || quietStart > 23 || quietEnd < 0 || quietEnd > 23
  ) {
    return false;
  }
  const hour = new Date(now + 7 * 3600_000).getUTCHours();
  return quietStart < quietEnd
    ? hour >= quietStart && hour < quietEnd
    : hour >= quietStart || hour < quietEnd;
}

/** Kurangi limit user. Return false kalau limit tidak cukup.
 *  Kuota paket di-top-up langsung saat dibeli — tanpa nunggu reset. */
export function kurangiLimit(id, amount = 1) {
  const user = getUser(id) ?? createUser(id);
  const kuota = Number(getEntitlements(id).dailyLimit) || 0;
  if (kuota > user.limit) {
    user.limit = kuota;
    saveDB();
  }
  if (user.limit < amount) return false;
  user.limit -= amount;
  saveDB();
  return true;
}

/** Top user untuk leaderboard — by 'balance' atau 'level'. */
export function getLeaderboard(limit = 5, by = 'balance') {
  const key = by === 'level' ? 'level' : 'balance';
  return Object.values(db)
    .map((u) => ({
      id: u.id,
      balance: u.balance ?? 0,
      level: u.level ?? 1,
      exp: u.exp ?? 0,
      checkinStreak: u.checkinStreak ?? 0,
      gameWins: u.gameWins ?? 0,
    }))
    .sort(
      (a, b) =>
        b[key] - a[key] ||
        b.level - a.level ||
        b.exp - a.exp ||
        String(a.id).localeCompare(String(b.id)),
    )
    .slice(0, Math.max(1, limit));
}

/**
 * Transfer saldo antar user. Return:
 * - { ok:true, balance, targetBalance }
 * - { ok:false, reason:'invalid' | 'self' | 'insufficient' }
 */
export function transferBalance(fromId, toId, amount) {
  const nominal = Number(amount);
  if (!Number.isInteger(nominal) || nominal <= 0) {
    return { ok: false, reason: 'invalid' };
  }
  if (!fromId || !toId || fromId === toId) {
    return { ok: false, reason: 'self' };
  }

  const from = getUser(fromId) ?? createUser(fromId);
  if ((from.balance ?? 0) < nominal) {
    return { ok: false, reason: 'insufficient' };
  }
  const to = getUser(toId) ?? createUser(toId);
  from.balance -= nominal;
  to.balance = (to.balance ?? 0) + nominal;
  saveDB();
  return { ok: true, balance: from.balance, targetBalance: to.balance };
}

/** Millisecond menuju reset limit berikutnya (00:00 WIB) — untuk menu. */
export function msUntilLimitReset() {
  return Math.max(0, nextWibMidnight() - Date.now());
}
