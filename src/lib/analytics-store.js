// Analitik lanjutan (M10) — agregat harian per grup di data/analytics.json.
//
// Privasi & retensi: hanya angka agregat (jumlah pesan, command, join,
// leave, insiden per tipe, histogram jam WIB). Tidak menyimpan isi pesan,
// nama, nomor, atau ID member. Retensi 90 hari, dibersihkan sweeper.
// Data mulai dicatat sejak fitur aktif — tidak ada backfill/rekayasa
// historis sebelum pencatatan dimulai.

import { ANALYTICS_DB } from '../paths.js';
import { JsonStore } from '../infrastructure/storage/json-store.js';

export const ANALYTICS_RETENTION_DAYS = 90;
const DAY = 86_400_000;
const WIB = 7 * 3600_000;

const store = new JsonStore({ file: ANALYTICS_DB });
const db = store.load();
if (!db.days) db.days = {};

function save() {
  store.write(db);
}

/** Tanggal WIB 'YYYY-MM-DD' untuk kunci bucket harian. */
export function analyticsDayKey(now = Date.now()) {
  return new Date(now + WIB).toISOString().slice(0, 10);
}

function emptyBucket() {
  return { messages: 0, commands: 0, joins: 0, leaves: 0, incidents: 0, byType: {}, hours: {} };
}

function getBucket(chat, now, create = false) {
  if (!chat || typeof chat !== 'string' || !chat.endsWith('@g.us')) return null;
  const day = analyticsDayKey(now);
  let dayMap = db.days[day];
  if (!dayMap) {
    if (!create) return null;
    dayMap = db.days[day] = {};
  }
  let bucket = dayMap[chat];
  if (!bucket) {
    if (!create) return null;
    bucket = dayMap[chat] = emptyBucket();
  }
  return bucket;
}

function bump(chat, field, now, count = 1) {
  const b = getBucket(chat, now, true);
  if (!b) return false;
  b[field] = (b[field] || 0) + count;
  save();
  return true;
}

/** Catat satu pesan grup + histogram jam WIB (tanpa isi/identitas). */
export function recordMessage(chat, { now = Date.now() } = {}) {
  const b = getBucket(chat, now, true);
  if (!b) return false;
  b.messages = (b.messages || 0) + 1;
  const hour = new Date(now + WIB).getUTCHours();
  b.hours[hour] = (b.hours[hour] || 0) + 1;
  save();
  return true;
}

/** Catat satu command yang tereksekusi di grup. */
export function recordCommand(chat, { now = Date.now() } = {}) {
  return bump(chat, 'commands', now);
}

/** Catat anggota masuk/keluar (kind: 'join' | 'leave'). */
export function recordMembership(chat, kind, { count = 1, now = Date.now() } = {}) {
  if (kind === 'join' || kind === 'add') return bump(chat, 'joins', now, count);
  if (kind === 'leave' || kind === 'remove') return bump(chat, 'leaves', now, count);
  return false;
}

/** Catat satu insiden (dipanggil incidents.js) — hanya angka + tipe. */
export function recordIncidentMetric(chat, type, { now = Date.now() } = {}) {
  const b = getBucket(chat, now, true);
  if (!b) return false;
  b.incidents = (b.incidents || 0) + 1;
  const t = String(type || 'lain').slice(0, 24);
  b.byType[t] = (b.byType[t] || 0) + 1;
  save();
  return true;
}

function earliestDay(chat) {
  for (const day of Object.keys(db.days).sort()) {
    if (db.days[day]?.[chat]) return day;
  }
  return null;
}

function emptyDay(date) {
  return {
    date, messages: 0, commands: 0, joins: 0, leaves: 0, incidents: 0, byType: {},
  };
}

/**
 * Deret harian untuk window `days` hari terakhir (termasuk hari ini WIB).
 * Hari sebelum pencatatan pertama tidak dikarang — `trackingSince` null
 * bila grup belum punya data sama sekali.
 */
export function dailySeries(chat, { days = 7, now = Date.now() } = {}) {
  const n = Math.min(Math.max(1, Math.floor(Number(days) || 7)), ANALYTICS_RETENTION_DAYS);
  const trackingSince = earliestDay(chat);
  if (!trackingSince) return { trackingSince: null, series: [] };

  const series = [];
  for (let i = n - 1; i >= 0; i--) {
    const at = now - i * DAY;
    const date = analyticsDayKey(at);
    if (date < trackingSince) continue;
    const b = getBucket(chat, at, false);
    if (!b) {
      series.push(emptyDay(date));
      continue;
    }
    series.push({
      date,
      messages: b.messages || 0,
      commands: b.commands || 0,
      joins: b.joins || 0,
      leaves: b.leaves || 0,
      incidents: b.incidents || 0,
      byType: { ...(b.byType || {}) },
    });
  }
  return { trackingSince, series };
}

function rangeTotals(chat, fromKey, toKey) {
  const out = {
    messages: 0, commands: 0, joins: 0, leaves: 0, incidents: 0,
    byType: {}, hours: {}, activeDays: 0,
  };
  for (const [day, dayMap] of Object.entries(db.days)) {
    if (day < fromKey || day > toKey) continue;
    const b = dayMap[chat];
    if (!b) continue;
    out.messages += b.messages || 0;
    out.commands += b.commands || 0;
    out.joins += b.joins || 0;
    out.leaves += b.leaves || 0;
    out.incidents += b.incidents || 0;
    if ((b.messages || 0) + (b.commands || 0) + (b.joins || 0) +
      (b.leaves || 0) + (b.incidents || 0) > 0) out.activeDays += 1;
    for (const [k, v] of Object.entries(b.byType || {})) {
      out.byType[k] = (out.byType[k] || 0) + v;
    }
    for (const [h, v] of Object.entries(b.hours || {})) {
      out.hours[h] = (out.hours[h] || 0) + v;
    }
  }
  return out;
}

/**
 * Ringkasan agregat current window + pembanding periode sebelumnya.
 * `previous` null bila periode sebelumnya belum tercakup pencatatan —
 * persentase tidak direkayasa dari data yang tidak pernah ada.
 */
export function analyticsSummary(chat, { days = 7, now = Date.now() } = {}) {
  const n = Math.min(Math.max(1, Math.floor(Number(days) || 7)), ANALYTICS_RETENTION_DAYS);
  const trackingSince = earliestDay(chat);
  const fromKey = analyticsDayKey(now - (n - 1) * DAY);
  const toKey = analyticsDayKey(now);
  const cur = rangeTotals(chat, fromKey, toKey);

  const prevToKey = analyticsDayKey(now - n * DAY);
  const prevFromKey = analyticsDayKey(now - (2 * n - 1) * DAY);
  const previous = trackingSince && trackingSince <= prevFromKey
    ? rangeTotals(chat, prevFromKey, prevToKey)
    : null;

  return {
    chat,
    days: n,
    trackingSince,
    from: fromKey,
    to: toKey,
    ...cur,
    netMembers: cur.joins - cur.leaves,
    previous,
  };
}

/** Sweep retensi: buang bucket harian lebih tua dari 90 hari. */
export function sweepAnalytics(now = Date.now()) {
  const cutoff = analyticsDayKey(now - (ANALYTICS_RETENTION_DAYS - 1) * DAY);
  let changed = false;
  for (const day of Object.keys(db.days)) {
    if (day < cutoff) {
      delete db.days[day];
      changed = true;
    }
  }
  if (changed) save();
  return changed;
}
