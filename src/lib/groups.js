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

import fs from 'node:fs';
import { DATA_DIR, GROUPS_DB } from '../paths.js';

if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });

let db = (() => {
  try {
    return JSON.parse(fs.readFileSync(GROUPS_DB, 'utf8'));
  } catch {
    return {};
  }
})();

function save() {
  const tmp = `${GROUPS_DB}.tmp-${process.pid}`;
  fs.writeFileSync(tmp, JSON.stringify(db, null, 2));
  fs.renameSync(tmp, GROUPS_DB);
}

/** Data grup — dibuat otomatis (tier free) kalau belum ada. */
export function getGroup(id) {
  if (!db[id]) {
    db[id] = {
      tier: 'free',
      premiumUntil: null,
      antilink: false,
      customWelcome: null,
      addedAt: Date.now(),
    };
    save();
  }
  return db[id];
}

/**
 * Grup premium? Kedaluwarsa (sewa habis) diturunkan ke free otomatis.
 */
export function isPremiumGroup(id) {
  const g = getGroup(id);
  if (g.tier === 'premium') return true;
  if (g.tier === 'free' && g.premiumUntil) {
    // sisa jejak sewa — downgrade bila sudah lewat
    if (Date.now() >= g.premiumUntil) {
      g.premiumUntil = null;
      save();
      return false;
    }
    return true;
  }
  return false;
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
  save();
  return g.antilink;
}

export function setCustomWelcome(id, text) {
  const g = getGroup(id);
  g.customWelcome = text ? String(text).slice(0, 500) : null;
  save();
  return g.customWelcome;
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
