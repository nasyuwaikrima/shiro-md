// Database user sederhana berbasis JSON (limit, saldo, level, exp).
// File dibuat otomatis saat pertama kali dipakai.

import fs from 'node:fs';
import { DATA_DIR, USERS_DB } from '../paths.js';

if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
if (!fs.existsSync(USERS_DB)) fs.writeFileSync(USERS_DB, '{}');

let db = JSON.parse(fs.readFileSync(USERS_DB, 'utf8'));

/** Limit harian default user baru. */
export const LIMIT_MAX = 20;

/** Timestamp 00:00 WIB (UTC+7) berikutnya — momen reset limit. */
function nextWibMidnight() {
  const now = new Date();
  const wib = new Date(now.getTime() + 7 * 3600_000);
  return (
    Date.UTC(wib.getUTCFullYear(), wib.getUTCMonth(), wib.getUTCDate() + 1) -
    7 * 3600_000
  );
}

/** Reset limit harian 00:00 WIB — mutasi user bila waktunya telah tiba. */
function applyDailyReset(user) {
  const now = Date.now();
  if (!user.limitResetAt || now >= user.limitResetAt) {
    user.limit = user.limitMax ?? LIMIT_MAX;
    user.limitResetAt = nextWibMidnight();
    saveDB();
  }
}

export function loadDB() {
  try {
    db = JSON.parse(fs.readFileSync(USERS_DB, 'utf8'));
  } catch {
    db = {};
  }
}

export function saveDB() {
  fs.writeFileSync(USERS_DB, JSON.stringify(db, null, 2));
}

export function getUser(id) {
  loadDB();
  const user = db[id];
  if (!user) return null;
  applyDailyReset(user);
  return user;
}

export function createUser(id) {
  loadDB();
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
    };
    saveDB();
  }
  return db[id];
}

export function addBalance(id, amount) {
  const user = createUser(id);
  user.balance += amount;
  saveDB();
}

/** Kurangi limit user. Return false kalau limit tidak cukup. */
export function kurangiLimit(id, amount = 1) {
  const user = getUser(id) ?? createUser(id);
  if (user.limit < amount) return false;
  user.limit -= amount;
  saveDB();
  return true;
}

/** Millisecond menuju reset limit berikutnya (00:00 WIB) — untuk menu. */
export function msUntilLimitReset() {
  return Math.max(0, nextWibMidnight() - Date.now());
}
