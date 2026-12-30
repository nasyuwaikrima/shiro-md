// Idempotency store persisten untuk operasi sensitif (transfer saldo).
//
// Dedupe in-memory (core/message-deduplicator.js) tidak menjamin
// exactly-once setelah restart — pesan yang sama bisa diproses ulang
// setelah bot hidup lagi (redelivery history). Operasi ekonomi dikunci
// dengan key persisten: `claimOperation(key)` hanya berhasil SEKALI per
// key, tercatat di data/idempotency.json (atomic write, pola sama dengan
// bans/users).
//
// Key yang dipakai command: "<chatJid>:<messageId>" — id pesan WhatsApp
// unik per chat, jadi replay command yang sama (id sama) tertolak walau
// proses sudah restart. Entri kedaluwarsa dibuang saat load + sweep.

import path from 'node:path';
import { DATA_DIR } from '../paths.js';
import { JsonStore } from '../infrastructure/storage/json-store.js';
import { createLogger } from '../infrastructure/logger/logger.js';

const log = createLogger('idempotency');

const IDEMPOTENCY_DB = path.join(DATA_DIR, 'idempotency.json');

/** Berapa lama key dianggap terkunci (menutup jendela redelivery). */
const KEY_TTL_MS = 24 * 3600_000;
/** Cap entri — evicts terlama saat lewat (memory & file terikat). */
const MAX_KEYS = 5000;

const store = new JsonStore({ file: IDEMPOTENCY_DB });

/** @type {Map<string, number>} key → expiry epoch ms */
const db = new Map();

function load() {
  const raw = store.load();
  const now = Date.now();
  for (const [key, expiresAt] of Object.entries(raw)) {
    if (typeof expiresAt === 'number' && expiresAt > now) {
      db.set(key, expiresAt);
    }
  }
}

function save() {
  store.write(Object.fromEntries(db));
}

load();

/**
 * Klaim key: true = pertama kali (operasi BOLEH jalan); false = sudah
 * pernah diklaim dalam TTL (operasi HARUS dilewati — replay/duplikat).
 */
export function claimOperation(key) {
  if (!key) return false;
  const now = Date.now();

  const existing = db.get(key);
  if (existing && existing > now) return false;

  db.set(key, now + KEY_TTL_MS);
  while (db.size > MAX_KEYS) {
    const oldest = db.keys().next().value;
    if (oldest === undefined) break;
    db.delete(oldest);
  }
  save();
  return true;
}

/** Buang key kedaluwarsa — dipanggil sweep berkala dari index.js. */
export function sweepIdempotency() {
  const now = Date.now();
  let removed = 0;
  for (const [key, expiresAt] of db) {
    if (now >= expiresAt) {
      db.delete(key);
      removed++;
    }
  }
  if (removed) {
    save();
    log.debug(`${removed} key idempotency kedaluwarsa dibuang`);
  }
  return removed;
}