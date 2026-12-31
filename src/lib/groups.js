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
