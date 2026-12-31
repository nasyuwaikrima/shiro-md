// Automation grup (Phase 6) — pengumuman terjadwal + auto lockdown/unlock.
// Disimpan di data/automation.json supaya bertahan setelah restart; tick
// 60 detik di index.js (satu loop dengan reminder) memanggil runDue().
//
// Modul ini murni data + keputusan; aksi WhatsApp (kirim pesan, buka/
// tutup grup) dieksekusi pemanggil (index.js / command).

import { randomUUID } from 'node:crypto';
import { AUTOMATION_DB } from '../paths.js';
import { JsonStore } from '../infrastructure/storage/json-store.js';

const store = new JsonStore({ file: AUTOMATION_DB });
const db = store.load();
if (!db.announcements) db.announcements = {};
if (!db.lockdowns) db.lockdowns = {};

function save() {
  store.write(db);
}

const cleanText = (t) => String(t || '').trim().slice(0, 1000);

/**
 * Jadwalkan pengumuman. intervalMs null = sekali saja.
 * @param {{ chat: string, text: string, durationMs: number,
 *   intervalMs?: number|null, by?: string, now?: number }} opts
 */
export function scheduleAnnouncement({
  chat, text, durationMs, intervalMs = null, by = 'admin', now = Date.now(),
}) {
  const pesan = cleanText(text);
  if (!chat || !pesan) return null;
  if (!Number.isFinite(durationMs) || durationMs < 1000) return null;
  const id = `ann-${randomUUID().slice(0, 6)}`;
  const record = {
    id,
    chat,
    text: pesan,
    by: String(by),
    createdAt: now,
    nextAt: now + durationMs,
    intervalMs: intervalMs && intervalMs >= 60_000 ? Math.floor(intervalMs) : null,
  };
  db.announcements[id] = record;
  save();
  return record;
}

export function cancelAnnouncement(chat, id) {
  const rec = db.announcements[id];
  if (!rec || rec.chat !== chat) return false;
  delete db.announcements[id];
  save();
  return true;
}

export function listAnnouncements(chat) {
  return Object.values(db.announcements)
    .filter((a) => a.chat === chat)
    .sort((a, b) => a.nextAt - b.nextAt);
}

/** Kunci grup (tutup chat) sampai `until`. */
export function startLockdown(chat, durationMs, { by = 'admin', now = Date.now() } = {}) {
  if (!chat) return null;
  const until = now + (durationMs || 3600_000);
  const record = { chat, by: String(by), at: now, until };
  db.lockdowns[chat] = record;
  save();
  return record;
}

export function endLockdown(chat) {
  const rec = db.lockdowns[chat];
  if (!rec) return null;
  delete db.lockdowns[chat];
  save();
  return rec;
}

export function getLockdown(chat) {
  return db.lockdowns[chat] || null;
}

export function listLockdowns() {
  return Object.values(db.lockdowns);
}

/**
 * Hitung yang jatuh tempo: pengumuman dikirim ulang (berulang dijadwalkan
 * maju) dan lockdown yang waktunya habis → daftar unlock.
 */
export function runDue(now = Date.now()) {
  const announcements = [];
  for (const rec of Object.values(db.announcements)) {
    if (rec.nextAt > now) continue;
    announcements.push({ ...rec });
    if (rec.intervalMs) {
      while (rec.nextAt <= now) rec.nextAt += rec.intervalMs;
      save();
    } else {
      delete db.announcements[rec.id];
      save();
    }
  }
  const unlocks = [];
  for (const rec of Object.values(db.lockdowns)) {
    if (rec.until > now) continue;
    unlocks.push(rec.chat);
    delete db.lockdowns[rec.chat];
    save();
  }
  return { announcements, unlocks };
}
