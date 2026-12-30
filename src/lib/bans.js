// Sistem ban user — permanen atau berbasis waktu (roadmap fase 6).
//
// data/bans.json: { "<pnJid>": { reason, by, at, until } }
// until = null → permanen; until = epoch ms → otomatis bebas lewat waktu.
// Kedaluwarsa dicek lazy (tiap getBan) + sweep berkala dari index.js.
//
// Kenapa dikunci ke PN JID (@s.whatsapp.net): ban menyasar akun, dan
// handler sudah me-mapping LID → PN sebelum pengecekan.

import { BANS_DB } from '../paths.js';
import { JsonStore } from '../infrastructure/storage/json-store.js';
import { recordIncident } from './incidents.js';

// JsonStore: atomic write, recovery dari .bak saat korup, snapshot migrasi.
const store = new JsonStore({ file: BANS_DB });
const db = store.load();

function save() {
  store.write(db);
}

/** Normalisasi ke PN JID. */
const pn = (jid) => `${String(jid).replace(/[^0-9]/g, '')}@s.whatsapp.net`;

/**
 * Parse token durasi: "30m", "2h", "7d" → ms. "perm"/"permanen" → null.
 * Token tidak valid/absen → undefined (pemanggil memutuskan artinya).
 */
export function parseDuration(token) {
  if (token == null || token === '') return undefined;
  const t = String(token).toLowerCase().trim();
  if (t === 'perm' || t === 'permanen') return null;
  const m = t.match(/^(\d+)(m|h|d|j)$/);
  if (!m) return undefined;
  const n = parseInt(m[1], 10);
  const unit = { m: 60_000, h: 3_600_000, d: 86_400_000, j: 3_600_000 }[m[2]];
  return n * unit;
}

/** Sisa waktu ban dalam bentuk "7h 20j 5m" (atau 'permanen'). */
export function sisaWaktu(until) {
  if (!until) return 'permanen';
  let s = Math.max(0, Math.floor((until - Date.now()) / 1000));
  const d = Math.floor(s / 86400); s %= 86400;
  const h = Math.floor(s / 3600); s %= 3600;
  const mnt = Math.floor(s / 60);
  const parts = [];
  if (d) parts.push(`${d}h`);
  if (h) parts.push(`${h}j`);
  if (mnt || !parts.length) parts.push(`${mnt}m`);
  return parts.join(' ');
}

/**
 * Ban user. durationMs null = permanen. Return record ban-nya.
 * Pemanggil yang mencegah ban owner/bot — modul ini murni data.
 *
 * @param {string} jid
 * @param {{ durationMs?: number|null, reason?: string, by?: string }} [opts]
 */
export function banUser(jid, { durationMs = null, reason = '-', by = 'owner' } = {}) {
  const id = pn(jid);
  const record = {
    reason: String(reason || '-').slice(0, 200),
    by: pn(by),
    at: Date.now(),
    until: durationMs == null ? null : Date.now() + durationMs,
  };
  db[id] = record;
  save();
  recordIncident({
    type: 'ban',
    actor: record.by,
    target: id,
    detail: durationMs == null ? 'permanen' : 'sementera',
  });
  return record;
}

/** Cabut ban. Return true kalau memang tadinya dibanned. */
export function unbanUser(jid) {
  const id = pn(jid);
  if (!db[id]) return false;
  delete db[id];
  save();
  recordIncident({ type: 'unban', target: id, detail: 'ban dicabut' });
  return true;
}

/** Ban aktif untuk JID ini (lazy-expire), atau null. */
export function getBan(jid) {
  const id = pn(jid);
  const record = db[id];
  if (!record) return null;
  if (record.until && Date.now() >= record.until) {
    delete db[id];
    save();
    return null;
  }
  return record;
}

/** Semua ban aktif — sekaligus bersihkan yang kedaluwarsa. */
export function listBans() {
  const out = [];
  for (const [id, record] of Object.entries(db)) {
    if (record.until && Date.now() >= record.until) {
      delete db[id];
      continue;
    }
    out.push({ jid: id, ...record });
  }
  if (Object.keys(db).length) save();
  return out;
}

/** Sweep kedaluwarsa — dipasang berkala di index.js. */
export function sweepBans() {
  listBans();
}

// ---- Cooldown notifikasi: user banned yang iseng nge-spam tidak bikin
// bot ikut spam balasan. Satu kabar per 5 menit. ----
const NOTIFY_COOLDOWN = 5 * 60_000;
const lastNotify = new Map();

/** Kabari user banned sekarang? (true = lewat cooldown) */
export function bolehNotifikasi(jid) {
  const id = pn(jid);
  const last = lastNotify.get(id) || 0;
  if (Date.now() - last < NOTIFY_COOLDOWN) return false;
  lastNotify.set(id, Date.now());
  return true;
}
