// Shared blacklist antar grup — daftar terpusat di data/shared-blacklist.json.
// Grup premium bisa opt-in (sharedBlacklist di groups.json) supaya member
// yang masuk daftar ini tidak bisa memakai command bot di grup tersebut.
// Admin & owner selalu dikecualikan (hati-hati false positive).

import { SHARED_BLACKLIST_DB } from '../paths.js';
import { JsonStore } from '../infrastructure/storage/json-store.js';
import { recordIncident } from './incidents.js';

export const MAX_SHARED_BANS = 500;
export const MAX_SHARED_REASON = 200;
export const MAX_SOURCE_NAME = 80;

const store = new JsonStore({ file: SHARED_BLACKLIST_DB });
const db = store.load();

function save() {
  store.write(db);
}

/** Normalisasi target ke PN JID (nomor lokal 08… → 62…). Null bila invalid. */
export function normalizeSharedTarget(jid) {
  const raw = String(jid ?? '').trim().toLowerCase();
  if (!raw) return null;
  if (raw.endsWith('@s.whatsapp.net') || raw.endsWith('@lid')) return raw;
  let digits = raw.replace(/\D/g, '');
  if (digits.length < 6) return null;
  if (digits.startsWith('0')) digits = `62${digits.slice(1)}`;
  return `${digits}@s.whatsapp.net`;
}

/** Tambah/update entri blacklist bersama. Return record atau null. */
export function addSharedBan(
  target,
  { reason = '-', by = 'admin', sourceChat = '', sourceName = '', now = Date.now() } = {},
) {
  const jid = normalizeSharedTarget(target);
  if (!jid) return null;
  const record = {
    jid,
    reason: String(reason || 'tanpa alasan').trim().slice(0, MAX_SHARED_REASON) || 'tanpa alasan',
    by: String(by || 'admin').slice(0, 80),
    sourceChat: String(sourceChat || '').slice(0, 120),
    sourceName: String(sourceName || '').trim().slice(0, MAX_SOURCE_NAME),
    at: Number.isFinite(Number(now)) ? Math.round(Number(now)) : Date.now(),
  };
  record.updatedAt = record.at;

  if (!db[jid] && Object.keys(db).length >= MAX_SHARED_BANS) {
    const oldest = Object.values(db).sort((a, b) => (a.at || 0) - (b.at || 0))[0];
    if (oldest && /** @type {any} */ (oldest).jid) delete db[/** @type {any} */ (oldest).jid];
  }
  db[jid] = record;
  save();
  recordIncident({
    type: 'sharedban',
    chat: record.sourceChat || undefined,
    actor: record.by,
    target: jid,
    detail: `blacklist bersama: ${record.reason}`,
  });
  return record;
}

export function getSharedBan(target) {
  const jid = normalizeSharedTarget(target);
  if (!jid) return null;
  const rec = db[jid];
  return rec ? { ...rec } : null;
}

export function removeSharedBan(target, { by = 'admin' } = {}) {
  const jid = normalizeSharedTarget(target);
  if (!jid || !db[jid]) return false;
  delete db[jid];
  save();
  recordIncident({
    type: 'sharedunban',
    actor: String(by || 'admin').slice(0, 80),
    target: jid,
    detail: 'blacklist bersama dicabut',
  });
  return true;
}

/** Daftar entri (terbaru dulu). */
export function listSharedBans(limit = 50) {
  const n = Math.min(Math.max(1, Number(limit) || 50), 500);
  return Object.values(db)
    .map((r) => ({ ...r }))
    .sort((a, b) => (b.at || 0) - (a.at || 0) || a.jid.localeCompare(b.jid))
    .slice(0, n);
}

export function countSharedBans() {
  return Object.keys(db).length;
}
