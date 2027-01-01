// Statistik chat grup lanjutan — lokal per grup di data/chat-stats.json.
//
// Isi pesan tidak disimpan; hanya hitungan per pengirim, jam WIB, dan
// frekuensi kata (stopword dibuang). Data tetap di disk bot dan tidak
// dikirim ke layanan luar. Retensi 30 hari, dibersihkan sweeper.

import { CHAT_STATS_DB } from '../paths.js';
import { JsonStore } from '../infrastructure/storage/json-store.js';
import { analyticsSummary } from './analytics-store.js';

export const CHAT_STATS_RETENTION_DAYS = 30;
const DAY = 86_400_000;
const WIB = 7 * 3600_000;
const MAX_SENDERS = 300;
const MAX_WORDS = 500;
const MAX_WORDS_PER_MESSAGE = 40;

const STOPWORDS = new Set([
  'yang', 'dengan', 'untuk', 'dari', 'dalam', 'pada', 'adalah', 'akan',
  'sudah', 'belum', 'tidak', 'bukan', 'karena', 'tetapi', 'tapi', 'kalau',
  'kalo', 'seperti', 'lebih', 'masih', 'hanya', 'sama', 'atau', 'bisa',
  'juga', 'saja', 'aja', 'udah', 'sudah', 'lagi', 'biar', 'supaya', 'kita',
  'kami', 'kamu', 'saya', 'mereka', 'dia', 'ini', 'itu', 'apa', 'siapa',
  'kapan', 'mana', 'bagaimana', 'gimana', 'kenapa', 'mengapa', 'semua',
  'tiap', 'setiap', 'banyak', 'sedikit', 'sekali', 'banget', 'bgt', 'dong',
  'sih', 'deh', 'kah', 'lah', 'pun', 'nya', 'http', 'https', 'www', 'com',
  'the', 'and', 'for', 'you', 'that', 'this', 'with', 'have', 'from',
]);

const store = new JsonStore({ file: CHAT_STATS_DB });
const db = store.load();
if (!db.days) db.days = {};

function save() {
  store.write(db);
}

/** Tanggal WIB 'YYYY-MM-DD' untuk kunci bucket harian. */
export function chatStatsDayKey(now = Date.now()) {
  return new Date(now + WIB).toISOString().slice(0, 10);
}

function getDayBucket(chat, now, create = false) {
  if (!chat || typeof chat !== 'string' || !chat.endsWith('@g.us')) return null;
  const day = chatStatsDayKey(now);
  let dayMap = db.days[day];
  if (!dayMap) {
    if (!create) return null;
    dayMap = db.days[day] = {};
  }
  let bucket = dayMap[chat];
  if (!bucket) {
    if (!create) return null;
    bucket = dayMap[chat] = { messages: 0, senders: {}, names: {}, hours: {}, words: {} };
  }
  return bucket;
}

/** Token kata populer dari teks — huruf kecil, min 4 huruf, tanpa stopword. */
export function extractWords(text) {
  const tokens = String(text || '').toLowerCase().match(/[a-z]{4,}/g) || [];
  /** @type {string[]} */
  const out = [];
  for (const w of tokens) {
    if (STOPWORDS.has(w)) continue;
    out.push(w);
    if (out.length >= MAX_WORDS_PER_MESSAGE) break;
  }
  return out;
}

function bumpCapped(map, key, max) {
  if (!(key in map) && Object.keys(map).length >= max) return;
  map[key] = (map[key] || 0) + 1;
}

/** Catat satu pesan grup untuk statistik lokal. */
export function recordChatMessage(
  chat,
  { sender = '', name = '', text = '', now = Date.now() } = {},
) {
  const b = getDayBucket(chat, now, true);
  if (!b) return false;
  b.messages = (b.messages || 0) + 1;
  const hour = new Date(now + WIB).getUTCHours();
  b.hours[hour] = (b.hours[hour] || 0) + 1;
  const jid = String(sender || '').trim().slice(0, 80);
  if (jid) {
    bumpCapped(b.senders, jid, MAX_SENDERS);
    if (name) b.names[jid] = String(name).trim().slice(0, 60);
  }
  for (const w of extractWords(text)) bumpCapped(b.words, w, MAX_WORDS);
  save();
  return true;
}

function windowDays(chat, days, now) {
  const n = Math.min(Math.max(1, Math.floor(Number(days) || 7)), CHAT_STATS_RETENTION_DAYS);
  const fromKey = chatStatsDayKey(now - (n - 1) * DAY);
  const toKey = chatStatsDayKey(now);
  const rows = [];
  for (const day of Object.keys(db.days).sort()) {
    if (day < fromKey || day > toKey) continue;
    const bucket = db.days[day]?.[chat];
    if (bucket) rows.push({ day, bucket });
  }
  return { n, fromKey, toKey, rows };
}

function aggregate(rows) {
  const out = {
    messages: 0,
    activeDays: 0,
    senders: {},
    names: {},
    hours: {},
    words: {},
  };
  for (const { bucket } of rows) {
    out.messages += bucket.messages || 0;
    if ((bucket.messages || 0) > 0) out.activeDays += 1;
    for (const [jid, v] of Object.entries(bucket.senders || {})) {
      out.senders[jid] = (out.senders[jid] || 0) + v;
    }
    for (const [jid, v] of Object.entries(bucket.names || {})) out.names[jid] = v;
    for (const [h, v] of Object.entries(bucket.hours || {})) {
      out.hours[h] = (out.hours[h] || 0) + v;
    }
    for (const [w, v] of Object.entries(bucket.words || {})) {
      out.words[w] = (out.words[w] || 0) + v;
    }
  }
  return out;
}

/** Top pengirim dalam window hari — nama terbaru dipakai sebagai label. */
export function topSenders(chat, { days = 7, limit = 10, now = Date.now() } = {}) {
  const { rows } = windowDays(chat, days, now);
  const agg = aggregate(rows);
  const n = Math.min(Math.max(1, Math.floor(Number(limit) || 10)), 50);
  return Object.entries(agg.senders)
    .map(([jid, count]) => ({ jid, name: agg.names[jid] || '', count }))
    .sort((a, b) => b.count - a.count || a.jid.localeCompare(b.jid))
    .slice(0, n);
}

/** Jam tersibuk (0–23 WIB) dalam window hari. */
export function topHours(chat, { days = 7, now = Date.now() } = {}) {
  const { rows } = windowDays(chat, days, now);
  const agg = aggregate(rows);
  return Object.entries(agg.hours)
    .map(([hour, count]) => ({ hour: Number(hour), count }))
    .sort((a, b) => b.count - a.count || a.hour - b.hour);
}

/** Kata paling sering muncul dalam window hari. */
export function topWords(chat, { days = 7, limit = 15, now = Date.now() } = {}) {
  const { rows } = windowDays(chat, days, now);
  const agg = aggregate(rows);
  const n = Math.min(Math.max(1, Math.floor(Number(limit) || 15)), 50);
  return Object.entries(agg.words)
    .map(([word, count]) => ({ word, count }))
    .sort((a, b) => b.count - a.count || a.word.localeCompare(b.word))
    .slice(0, n);
}

/** Ringkasan lengkap statistik chat grup untuk command `.statistik`. */
export function chatStats(chat, { days = 7, now = Date.now() } = {}) {
  const { n, fromKey, toKey, rows } = windowDays(chat, days, now);
  const agg = aggregate(rows);
  return {
    chat,
    days: n,
    from: fromKey,
    to: toKey,
    trackingSince: rows.length ? rows[0].day : null,
    messages: agg.messages,
    activeDays: agg.activeDays,
    uniqueSenders: Object.keys(agg.senders).length,
    topSenders: topSenders(chat, { days: n, limit: 10, now }),
    topHours: topHours(chat, { days: n, now }),
    topWords: topWords(chat, { days: n, limit: 15, now }),
  };
}

/** Laporan mingguan grup — gabungan statistik chat + agregat aktivitas. */
export function weeklyReport(chat, { days = 7, now = Date.now() } = {}) {
  const s = chatStats(chat, { days, now });
  const a = analyticsSummary(chat, { days, now });
  return {
    ...s,
    commands: a.commands,
    joins: a.joins,
    leaves: a.leaves,
    incidents: a.incidents,
  };
}

/** Sweep retensi 30 hari. */
export function sweepChatStats(now = Date.now()) {
  const cutoff = chatStatsDayKey(now - (CHAT_STATS_RETENTION_DAYS - 1) * DAY);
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
