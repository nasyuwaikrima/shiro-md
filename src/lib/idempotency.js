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

import fs from 'node:fs';
import path from 'node:path';
import { DATA_DIR } from '../paths.js';
import { createLogger } from '../infrastructure/logger/logger.js';

const log = createLogger('idempotency');

const IDEMPOTENCY_DB = path.join(DATA_DIR, 'idempotency.json');

/** Berapa lama key dianggap terkunci (menutup jendela redelivery). */
const KEY_TTL_MS = 24 * 3600_000;
/** Cap entri — evicts terlama saat lewat (memory & file terikat). */
const MAX_KEYS = 5000;

if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });

/** @type {Map<string, number>} key → expiry epoch ms */
let db = new Map();

function load() {
  try {
    const raw = JSON.parse(fs.readFileSync(IDEMPOTENCY_DB, 'utf8'));
    const now = Date.now();
    for (const [key, expiresAt] of Object.entries(raw)) {
      if (typeof expiresAt === 'number' && expiresAt > now) {
        db.set(key, expiresAt);
      }
    }
  } catch {
    // belum ada / korup — mulai kosong (file lama tidak berisi data kritis)
  }
}

function save() {
  const obj = Object.fromEntries(db);
  const tmp = `${IDEMPOTENCY_DB}.tmp-${process.pid}`;
  fs.writeFileSync(tmp, JSON.stringify(obj, null, 2));
  fs.renameSync(tmp, IDEMPOTENCY_DB);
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