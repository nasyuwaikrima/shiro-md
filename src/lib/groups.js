// Database grup — tier free/premium + pengaturan per grup (roadmap fase 7).
//
// data/groups.json: { "<gid>": { tier, premiumUntil, antilink,
// customWelcome, addedAt } }
//
// Tier:
// - free     → semua command group dasar (promote/kick/tagall/close/link).
//              Menyentuh fitur premium → premiumAlert berisi promosi upgrade
//              (akses bot tetap gratis, fitur ekstra yang berbayar).
// - premium  → antilink, welcome custom. Bisa berbasis waktu (sewa).
//
// Kedaluwarsa premium dicek lazy (tiap isPremiumGroup) + sweep berkala.

import { GROUPS_DB } from '../paths.js';
import { JsonStore } from '../infrastructure/storage/json-store.js';
import { hasEntitlement } from './subscription.js';

// JsonStore: atomic write, recovery dari .bak saat korup, snapshot migrasi.
const store = new JsonStore({ file: GROUPS_DB });
const db = store.load();

function save() {
  store.write(db);
}

/** Data grup — dibuat otomatis (tier free) kalau belum ada. */
export function getGroup(id) {
  if (!db[id]) {
    db[id] = {
      tier: 'free',
      premiumUntil: null,
      antilink: false,
      antilinkStrict: false,
      antispam: false,
      antiflood: false,
      punishment: null,
      mediaControl: {},
      rules: null,
      locked: false,
      customWelcome: null,
      customGoodbye: null,
      quietStart: null,
      quietEnd: null,
      botMode: 'all',
      addedAt: Date.now(),
    };
    save();
  }
  return db[id];
}

/**
 * Grup premium? Kedaluwarsa (sewa habis) diturunkan ke free otomatis.
 * M3 compatibility mode: langganan Group Pro aktif = premium efektif
 * tanpa menyentuh tier groups.json (jalur legacy tetap bekerja).
 */
export function isPremiumGroup(id) {
  const g = getGroup(id);
  if (g.tier === 'premium') {
    if (!g.premiumUntil || Date.now() < g.premiumUntil) return true;
    g.tier = 'free';
    g.premiumUntil = null;
    save();
  }
  // Legacy hangus/free → langganan Group Pro yang memutuskan (fail-closed).
  return hasEntitlement(id, 'groupPremium');
}

/**
 * Set grup premium. durationMs null/undefined = permanen.
 * Return sisa waktu premium (epoch ms) — null kalau permanen.
 */
export function setGroupPremium(id, durationMs) {
  const g = getGroup(id);
  g.tier = 'premium';
  g.premiumUntil = durationMs == null ? null : Date.now() + durationMs;
  save();
  return g.premiumUntil;
}

/** Turunkan ke free. Return true kalau memang tadinya premium. */
export function unsetGroupPremium(id) {
  const g = getGroup(id);
  if (g.tier === 'free' && !g.premiumUntil) return false;
  g.tier = 'free';
  g.premiumUntil = null;
  save();
  return true;
}

export function setAntilink(id, on) {
  const g = getGroup(id);
  g.antilink = !!on;
  if (!on) g.antilinkStrict = false;
  save();
  return g.antilink;
}

export function setAntilinkStrict(id, on) {
  const g = getGroup(id);
  g.antilinkStrict = !!on;
  if (on) g.antilink = true;
  save();
  return g.antilinkStrict;
}

export function setAntispam(id, on) {
  const g = getGroup(id);
  g.antispam = !!on;
  save();
  return g.antispam;
}

export function setAntiflood(id, on) {
  const g = getGroup(id);
  g.antiflood = !!on;
  save();
  return g.antiflood;
}

export function setPunishment(id, punishment) {
  const g = getGroup(id);
  g.punishment = punishment || null;
  save();
  return g.punishment;
}

export const MEDIA_CONTROL_KEYS = [
  'text', 'image', 'video', 'audio', 'document', 'sticker',
  'location', 'contact', 'poll', 'forward', 'mention',
];
export const MEDIA_CONTROL_MODES = ['all', 'admin', 'off'];

export function setRules(id, text) {
  const g = getGroup(id);
  g.rules = text ? String(text).slice(0, 1500) : null;
  save();
  return g.rules;
}

export function setLocked(id, on) {
  const g = getGroup(id);
  g.locked = !!on;
  save();
  return g.locked;
}

export const BACKUP_KEYS = [
  'antilink', 'antilinkStrict', 'antispam', 'antiflood', 'punishment',
  'mediaControl', 'customWelcome', 'customGoodbye', 'quietStart',
  'quietEnd', 'botMode', 'rules', 'locked',
];

/** Backup konfigurasi SHIRO grup (JSON-safe) untuk restore/migrasi. */
export function exportGroupBackup(id) {
  const g = getGroup(id);
  const config = {};
  for (const k of BACKUP_KEYS) config[k] = g[k] ?? null;
  return { v: 1, at: Date.now(), config };
}

/** Restore konfigurasi dari backup — hanya key dikenal, tipe divalidasi. */
export function importGroupBackup(id, backup) {
  const src = backup?.config;
  if (!src || typeof src !== 'object' || Array.isArray(src)) return null;
  const g = getGroup(id);
  for (const k of BACKUP_KEYS) {
    if (!(k in src)) continue;
    const v = src[k];
    if (k === 'mediaControl') {
      if (v && typeof v === 'object' && !Array.isArray(v)) {
        g.mediaControl ??= {};
        for (const [mk, mv] of Object.entries(v)) {
          if (MEDIA_CONTROL_KEYS.includes(mk) && (mv === 'admin' || mv === 'off')) {
            g.mediaControl[mk] = mv;
          }
        }
      }
    } else if (k === 'punishment') {
      if (v && typeof v === 'object') {
        const p = parsePunishmentLocal(v);
        if (p) g.punishment = p;
      } else g.punishment = null;
    } else if (k === 'botMode') {
      if (v === 'all' || v === 'admin') g.botMode = v;
    } else if (k === 'quietStart' || k === 'quietEnd') {
      g[k] = Number.isInteger(v) && v >= 0 && v <= 23 ? v : null;
    } else if (k === 'locked' || k === 'antilink' || k === 'antilinkStrict' ||
      k === 'antispam' || k === 'antiflood') {
      g[k] = Boolean(v);
    } else if (k === 'rules' || k === 'customWelcome' || k === 'customGoodbye') {
      g[k] = v ? String(v).slice(0, 1500) : null;
    }
  }
  save();
  return getGroup(id);
}

function parsePunishmentLocal(v) {
  const warn = Number(v.warn);
  const mute = Number(v.mute);
  const kick = Number(v.kick);
  if (![warn, mute, kick].every((n) => Number.isInteger(n) && n >= 1)) return null;
  if (warn > mute || mute > kick) return null;
  return { warn, mute, kick };
}

/** Atur kontrol konten per jenis (all = bebas, admin = hanya admin, off = dilarang). */
export function setMediaControl(id, key, mode) {
  if (!MEDIA_CONTROL_KEYS.includes(key)) return null;
  if (!MEDIA_CONTROL_MODES.includes(mode)) return null;
  const g = getGroup(id);
  g.mediaControl ??= {};
  if (mode === 'all') delete g.mediaControl[key];
  else g.mediaControl[key] = mode;
  save();
  return { key, mode };
}

export function setCustomWelcome(id, text) {
  const g = getGroup(id);
  g.customWelcome = text ? String(text).slice(0, 500) : null;
  save();
  return g.customWelcome;
}

export function setCustomGoodbye(id, text) {
  const g = getGroup(id);
  g.customGoodbye = text ? String(text).slice(0, 500) : null;
  save();
  return g.customGoodbye;
}

/**
 * Jam tenang per grup (jam WIB 0-23, boleh lewat tengah malam).
 * start/end null = mati. Validasi rentang di command, modul ini murni data.
 */
export function setQuiet(id, start, end) {
  const g = getGroup(id);
  g.quietStart = start ?? null;
  g.quietEnd = end ?? null;
  save();
  return { quietStart: g.quietStart, quietEnd: g.quietEnd };
}

/**
 * Mode bot grup: 'all' (semua member bisa perintah) | 'admin' (member
 * di-mute — bot hanya menuruti admin grup & owner bot). Setting tersimpan
 * apa adanya; EFektif hanya saat grup premium (fail-closed — hangus →
 * otomatis kembali 'all' sampai diperpanjang).
 */
export function setBotMode(id, mode) {
  const g = getGroup(id);
  if (mode !== 'all' && mode !== 'admin') return g.botMode;
  g.botMode = mode;
  save();
  return g.botMode;
}

/** Mode yang sedang berlaku — setting + syarat grup premium. */
export function effectiveBotMode(id) {
  const g = getGroup(id);
  if (g.botMode === 'admin' && isPremiumGroup(id)) return 'admin';
  return 'all';
}

/** Grup premium jalur LEGACY (tier groups.json) — sumber migrasi M7. */
export function listLegacyPremiumGroups() {
  return Object.entries(db)
    .filter(([, g]) => g.tier === 'premium')
    .map(([id, g]) => ({ id, premiumUntil: g.premiumUntil }));
}

/** Semua grup premium aktif (untuk banlist ala owner / debug). */
export function listPremiumGroups() {
  return Object.entries(db)
    .filter(([id]) => isPremiumGroup(id))
    .map(([id, g]) => ({ id, premiumUntil: g.premiumUntil }));
}

/** Sweep — dipasang berkala di index.js. */
export function sweepGroups() {
  for (const id of Object.keys(db)) isPremiumGroup(id);
}
