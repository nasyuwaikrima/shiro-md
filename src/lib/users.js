// Database user sederhana berbasis JSON (limit, saldo, level, exp).
// File dibuat otomatis saat pertama kali dipakai.

import fs from 'node:fs';
import { DATA_DIR, USERS_DB } from '../paths.js';

if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
if (!fs.existsSync(USERS_DB)) fs.writeFileSync(USERS_DB, '{}');

let db = JSON.parse(fs.readFileSync(USERS_DB, 'utf8'));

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
  return db[id] || null;
}

export function createUser(id) {
  loadDB();
  if (!db[id]) {
    db[id] = {
      id,
      exp: 0,
      level: 1,
      balance: 0,
      limit: 20,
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
  const user = createUser(id);
  if (user.limit < amount) return false;
  user.limit -= amount;
  saveDB();
  return true;
}
