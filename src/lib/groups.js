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
import { sanitizeSmartModeration } from './smart-moderation.js';
import { GRB_PREFIX, newShiroId, isShiroGroupId } from './shiro-ids.js';

// JsonStore: atomic write, recovery dari .bak saat korup, snapshot migrasi.
const store = new JsonStore({ file: GROUPS_DB });
const db = store.load();

function save() {
  store.write(db);
}

function clonePlain(v) {
  return v && typeof v === 'object' && !Array.isArray(v) ? structuredClone(v) : v;
}

function mergeLayer(out, layer) {
  for (const [k, v] of Object.entries(layer || {})) {
    if (!(k in out)) {
      out[k] = clonePlain(v);
      continue;
    }
    const cur = out[k];
    if (v && typeof v === 'object' && !Array.isArray(v) &&
      cur && typeof cur === 'object' && !Array.isArray(cur)) {
      out[k] = mergeLayer({ ...cur }, v);
    } else {
      out[k] = clonePlain(v);
    }
  }
  return out;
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
      entrySecurity: null,
      smartModeration: null,
      sharedBlacklist: false,
      shiroId: null,
      addedAt: Date.now(),
    };
    save();
  }
  return db[id];
}

/**
 * SHIRO ID grup (M19) — `shiro-grb-xxxxxxxx`, di-generate sekali saat
 * pertama disentuh (`.id`, pendaftaran organisasi, dashboard) lalu
 * tersimpan permanen di record grup. Lazy: grup yang tidak pernah
 * referensi tidak memboroskan field.
 */
export function ensureShiroId(id) {
  if (!id || !id.endsWith('@g.us')) return null;
  const g = getGroup(id);
  if (isShiroGroupId(g.shiroId)) return g.shiroId;
  const taken = new Set(Object.values(db).map((x) => x.shiroId).filter(Boolean));
  let candidate = newShiroId(GRB_PREFIX);
  for (let i = 0; i < 5 && taken.has(candidate); i++) {
    candidate = newShiroId(GRB_PREFIX);
  }
  g.shiroId = candidate;
  save();
  return candidate;
}

/** SHIRO ID grup (baca saja — null bila belum ada). */
export function getShiroId(id) {
  return db[id]?.shiroId || null;
}

/** `shiro-grb-*` → JID grup. Null bila format salah / tidak dikenal. */
export function findByShiroId(ref) {
  const r = String(ref || '').trim();
  if (!isShiroGroupId(r)) return null;
  const hit = Object.entries(db).find(([, g]) => g.shiroId === r);
  return hit ? hit[0] : null;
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

export const ENTRY_SECURITY_DEFAULTS = {
  joinApproval: false,
  verification: false,
  verifyGraceMs: 86_400_000,
  newMemberRestrictMs: 0,
  joinCooldownMs: 600_000,
  cooldownAction: 'flag',
  antiRaid: { enabled: false, threshold: 5, windowMs: 60_000, action: 'alert' },
};

const clampInt = (v, min, max, fallback) => {
  const n = Number(v);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, Math.floor(n)));
};

/** Normalisasi policy entry security — input liar diabaikan, fail-safe default. */
export function sanitizeEntrySecurity(input) {
  const src = input && typeof input === 'object' && !Array.isArray(input) ? input : {};
  const raid = src.antiRaid && typeof src.antiRaid === 'object' ? src.antiRaid : {};
  const d = ENTRY_SECURITY_DEFAULTS;
  return {
    joinApproval: src.joinApproval === true,
    verification: src.verification === true,
    verifyGraceMs: clampInt(src.verifyGraceMs, 60_000, 30 * 86_400_000, d.verifyGraceMs),
    newMemberRestrictMs: clampInt(src.newMemberRestrictMs, 0, 7 * 86_400_000, d.newMemberRestrictMs),
    joinCooldownMs: clampInt(src.joinCooldownMs, 0, 7 * 86_400_000, d.joinCooldownMs),
    cooldownAction: src.cooldownAction === 'kick' ? 'kick' : 'flag',
    antiRaid: {
      enabled: raid.enabled === true,
      threshold: clampInt(raid.threshold, 2, 100, d.antiRaid.threshold),
      windowMs: clampInt(raid.windowMs, 5_000, 3600_000, d.antiRaid.windowMs),
      action: raid.action === 'kick' ? 'kick' : 'alert',
    },
  };
}

/** Patch policy entry security grup (disimpan di groups.json base). */
export function setEntrySecurity(id, patch) {
  const g = getGroup(id);
  const cur = sanitizeEntrySecurity(g.entrySecurity);
  const merged = { ...cur, ...(patch && typeof patch === 'object' ? patch : {}) };
  if (patch?.antiRaid && typeof patch.antiRaid === 'object') {
    merged.antiRaid = { ...cur.antiRaid, ...patch.antiRaid };
  }
  g.entrySecurity = sanitizeEntrySecurity(merged);
  save();
  return g.entrySecurity;
}

/** Gabungan config berjenjang dengan merge objek nested (mediaControl,
 * punishment, entrySecurity) — overlay parsial tidak menghapus key lain. */
export function mergeConfigLayers(...layers) {
  return layers.reduce((acc, layer) => mergeLayer(acc, layer), {});
}

/** Apply policy penuh ke config dasar grup (dipakai policy engine M9). */
export function applyGroupPolicy(id, policy) {
  const g = getGroup(id);
  const p = policy && typeof policy === 'object' && !Array.isArray(policy) ? policy : {};
  g.antilink = p.antilink === true;
  g.antilinkStrict = g.antilink && p.antilinkStrict === true;
  g.antispam = p.antispam === true;
  g.antiflood = p.antiflood === true;
  g.punishment = null;
  if (p.punishment && typeof p.punishment === 'object') {
    g.punishment = parsePunishment(
      `warn:${p.punishment.warn} mute:${p.punishment.mute} kick:${p.punishment.kick}`,
    );
  }
  g.mediaControl = {};
  if (p.mediaControl && typeof p.mediaControl === 'object' && !Array.isArray(p.mediaControl)) {
    for (const [k, v] of Object.entries(p.mediaControl)) {
      if (MEDIA_CONTROL_KEYS.includes(k) && (v === 'admin' || v === 'off')) {
        g.mediaControl[k] = v;
      }
    }
  }
  g.customWelcome = p.customWelcome ? String(p.customWelcome).slice(0, 1500) : null;
  g.customGoodbye = p.customGoodbye ? String(p.customGoodbye).slice(0, 1500) : null;
  g.quietStart = Number.isInteger(p.quietStart) && p.quietStart >= 0 && p.quietStart <= 23 ? p.quietStart : null;
  g.quietEnd = Number.isInteger(p.quietEnd) && p.quietEnd >= 0 && p.quietEnd <= 23 ? p.quietEnd : null;
  g.botMode = p.botMode === 'admin' ? 'admin' : 'all';
  g.rules = p.rules ? String(p.rules).slice(0, 1500) : null;
  g.locked = p.locked === true;
  g.entrySecurity = p.entrySecurity ? sanitizeEntrySecurity(p.entrySecurity) : null;
  g.smartModeration = p.smartModeration ? sanitizeSmartModeration(p.smartModeration) : null;
  save();
  return getGroup(id);
}

/** Atur smart moderation (merge sebagian dengan konfigurasi tersimpan). */
export function setSmartModeration(id, patch) {
  const g = getGroup(id);
  const cur = sanitizeSmartModeration(g.smartModeration) || null;
  const merged = { ...(cur || {}), ...(patch && typeof patch === 'object' ? patch : {}) };
  g.smartModeration = sanitizeSmartModeration(merged);
  save();
  return g.smartModeration;
}

export const WORDFILTER_MAX_WORDS = 50;
export const WORDFILTER_MAX_LEN = 40;

/** Normalisasi daftar kata terlarang — lowercase, dedup, cap jumlah/panjang. */
export function sanitizeWordFilter(input) {
  const src = input && typeof input === 'object' && !Array.isArray(input) ? input : {};
  const raw = Array.isArray(src.words) ? src.words : [];
  const seen = new Set();
  const words = [];
  for (const w of raw) {
    const s = String(w || '').trim().toLowerCase().slice(0, WORDFILTER_MAX_LEN);
    if (!s || seen.has(s)) continue;
    seen.add(s);
    words.push(s);
    if (words.length >= WORDFILTER_MAX_WORDS) break;
  }
  return { enabled: src.enabled === true, words };
}

/** Set word filter grup (merge sebagian — pola setSmartModeration). */
export function setWordFilter(id, patch) {
  const g = getGroup(id);
  const cur = sanitizeWordFilter(g.wordFilter);
  const merged = { ...cur, ...(patch && typeof patch === 'object' ? patch : {}) };
  g.wordFilter = sanitizeWordFilter(merged);
  save();
  return g.wordFilter;
}

/** Baca word filter dasar grup (overlay org/workspace digabung getGroupConfig). */
export function getWordFilter(id) {
  return sanitizeWordFilter(getGroup(id)?.wordFilter);
}

export const FAQ_MAX_ITEMS = 50;
export const FAQ_MAX_KEY = 60;
export const FAQ_MAX_ANSWER = 500;

/** Normalisasi FAQ grup — key lowercase, buang duplikat/kosong, cap ukuran. */
export function sanitizeFaq(input) {
  const src = input && typeof input === 'object' && !Array.isArray(input) ? input : {};
  const raw = Array.isArray(src.items) ? src.items : [];
  const seen = new Set();
  /** @type {Array<{ key: string, answer: string }>} */
  const items = [];
  for (const it of raw) {
    const key = String(it?.key || '').trim().toLowerCase().slice(0, FAQ_MAX_KEY);
    const answer = String(it?.answer || '').trim().slice(0, FAQ_MAX_ANSWER);
    if (!key || !answer || seen.has(key)) continue;
    seen.add(key);
    items.push({ key, answer });
    if (items.length >= FAQ_MAX_ITEMS) break;
  }
  return { enabled: src.enabled === true, items };
}

/** Set FAQ grup (merge sebagian — pola setWordFilter). */
export function setFaq(id, patch) {
  const g = getGroup(id);
  const cur = sanitizeFaq(g.faq);
  const merged = { ...cur, ...(patch && typeof patch === 'object' ? patch : {}) };
  g.faq = sanitizeFaq(merged);
  save();
  return g.faq;
}

/** Baca FAQ grup. */
export function getFaq(id) {
  return sanitizeFaq(getGroup(id)?.faq);
}

/** Cocokkan teks dengan FAQ — utuh per kata, key terpanjang menang. */
export function matchFaq(text, items) {
  const t = String(text || '').toLowerCase();
  if (!t) return null;
  const urut = [...(items || [])].sort(
    (a, b) => String(b.key).length - String(a.key).length,
  );
  for (const item of urut) {
    const w = String(item?.key || '').trim().toLowerCase();
    if (!w) continue;
    const esc = w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    if (new RegExp(`(^|[^0-9a-z])${esc}($|[^0-9a-z])`).test(t)) return item;
  }
  return null;
}

/** Balasan FAQ siap kirim untuk chat + teks, atau null bila tidak cocok. */
export function getFaqReply(id, text) {
  const faq = getFaq(id);
  if (!faq.enabled) return null;
  return matchFaq(text, faq.items)?.answer ?? null;
}

export const CATALOG_MAX_ITEMS = 50;
export const CATALOG_NAME_MAX = 60;
export const CATALOG_NOTE_MAX = 120;

function slugProduk(name) {
  const s = String(name || '')
    .trim()
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 30);
  return s || 'produk';
}

/** Normalisasi katalog produk grup — id unik dari nama, harga bulat >= 0. */
export function sanitizeCatalog(input) {
  const src = input && typeof input === 'object' && !Array.isArray(input) ? input : {};
  const raw = Array.isArray(src.items) ? src.items : [];
  const seen = new Set();
  /** @type {Array<{ id: string, name: string, price: number, note: string }>} */
  const items = [];
  for (const it of raw) {
    const name = String(it?.name || '').trim().slice(0, CATALOG_NAME_MAX);
    const price = Math.round(Number(it?.price));
    if (!name || !Number.isFinite(price) || price < 0) continue;
    let id = String(it?.id || slugProduk(name)).trim().toLowerCase().slice(0, 30) || slugProduk(name);
    let n = 2;
    while (seen.has(id)) id = `${slugProduk(name)}-${n++}`.slice(0, 30);
    seen.add(id);
    items.push({
      id,
      name,
      price,
      note: String(it?.note || '').trim().slice(0, CATALOG_NOTE_MAX),
    });
    if (items.length >= CATALOG_MAX_ITEMS) break;
  }
  return { items };
}

/** Set katalog produk grup (merge sebagian — pola setFaq). */
export function setCatalog(id, patch) {
  const g = getGroup(id);
  const cur = sanitizeCatalog(g.catalog);
  const merged = { ...cur, ...(patch && typeof patch === 'object' ? patch : {}) };
  g.catalog = sanitizeCatalog(merged);
  save();
  return g.catalog;
}

export function getCatalog(id) {
  return sanitizeCatalog(getGroup(id)?.catalog);
}

/** Cari produk berdasarkan id (case-insensitive) atau nama persis. */
export function findProduct(id, ref) {
  const key = String(ref || '').trim().toLowerCase();
  if (!key) return null;
  const items = getCatalog(id).items;
  return items.find((it) => it.id === key || it.name.toLowerCase() === key) || null;
}

export const ATTENDANCE_CODE_RE = /^[a-z0-9]{3,16}$/;
export const ATTENDANCE_TITLE_MAX = 80;
export const ATTENDANCE_MAX_PRESENT = 500;

function sanitizeAttendanceEntry(input) {
  const jid = String(input?.jid || '').trim().slice(0, 80);
  if (!jid) return null;
  const at = Number(input?.at);
  return {
    jid,
    name: String(input?.name || '').trim().slice(0, 60),
    at: Number.isFinite(at) ? Math.round(at) : 0,
  };
}

/** Normalisasi sesi absensi event grup. Return null bila sesi tidak valid. */
export function sanitizeAttendance(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return null;
  const code = String(input.code || '').trim().toLowerCase();
  if (!ATTENDANCE_CODE_RE.test(code)) return null;
  const startedAt = Number(input.startedAt);
  const endsAt = Number(input.endsAt);
  if (!Number.isFinite(startedAt) || !Number.isFinite(endsAt) || endsAt <= startedAt) return null;
  const seen = new Set();
  /** @type {Array<{ jid: string, name: string, at: number }>} */
  const present = [];
  for (const it of Array.isArray(input.present) ? input.present : []) {
    const entry = sanitizeAttendanceEntry(it);
    if (!entry || seen.has(entry.jid)) continue;
    seen.add(entry.jid);
    present.push(entry);
    if (present.length >= ATTENDANCE_MAX_PRESENT) break;
  }
  return {
    code,
    title: String(input.title || '').trim().slice(0, ATTENDANCE_TITLE_MAX) || 'Absensi',
    startedAt: Math.round(startedAt),
    endsAt: Math.round(endsAt),
    by: String(input.by || '').slice(0, 80),
    present,
  };
}

export function getAttendance(id) {
  return sanitizeAttendance(getGroup(id)?.attendance);
}

/** Simpan atau hapus sesi absensi grup (null = hapus). */
export function setAttendance(id, value) {
  const g = getGroup(id);
  const clean = sanitizeAttendance(value);
  if (clean) g.attendance = clean;
  else delete g.attendance;
  save();
  return clean;
}

export const FORM_TITLE_MAX = 80;
export const FORM_FIELD_MAX = 120;
export const FORM_ANSWER_MAX = 300;
export const FORM_MAX_FIELDS = 8;
export const FORM_MAX_RESPONSES = 200;

/** Normalisasi formulir pendaftaran grup. Return null bila tidak valid. */
export function sanitizeForm(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return null;
  const title = String(input.title || '').trim().slice(0, FORM_TITLE_MAX);
  const fields = (Array.isArray(input.fields) ? input.fields : [])
    .map((f) => String(f ?? '').trim().slice(0, FORM_FIELD_MAX))
    .filter(Boolean)
    .slice(0, FORM_MAX_FIELDS);
  if (!title || !fields.length) return null;
  const seen = new Set();
  /** @type {Array<{ jid: string, name: string, answers: string[], at: number }>} */
  const responses = [];
  for (const raw of Array.isArray(input.responses) ? input.responses : []) {
    const jid = String(raw?.jid || '').trim().slice(0, 80);
    if (!jid || seen.has(jid)) continue;
    seen.add(jid);
    const answers = (Array.isArray(raw?.answers) ? raw.answers : [])
      .slice(0, fields.length)
      .map((a) => String(a ?? '').trim().slice(0, FORM_ANSWER_MAX));
    while (answers.length < fields.length) answers.push('');
    const at = Number(raw?.at);
    responses.push({
      jid,
      name: String(raw?.name || '').trim().slice(0, 60),
      answers,
      at: Number.isFinite(at) ? Math.round(at) : 0,
    });
    if (responses.length >= FORM_MAX_RESPONSES) break;
  }
  const createdAt = Number(input.createdAt);
  return {
    title,
    fields,
    open: input.open === true,
    createdAt: Number.isFinite(createdAt) ? Math.round(createdAt) : 0,
    responses,
  };
}

export function getForm(id) {
  return sanitizeForm(getGroup(id)?.form);
}

/** Simpan atau hapus formulir grup (null = hapus). */
export function setForm(id, value) {
  const g = getGroup(id);
  const clean = sanitizeForm(value);
  if (clean) g.form = clean;
  else delete g.form;
  save();
  return clean;
}

/** Simpan jawaban pendaftar — satu respons per JID (kirim ulang = perbarui). */
export function saveFormResponse(id, { jid, name = '', answers, now = Date.now() }) {
  const form = getForm(id);
  if (!form || !form.open || !jid) return null;
  const rawAnswers = Array.isArray(answers) ? answers : [];
  if (rawAnswers.length < form.fields.length) return null;
  const entry = {
    jid: String(jid).slice(0, 80),
    name: String(name || '').trim().slice(0, 60),
    answers: rawAnswers
      .slice(0, form.fields.length)
      .map((a) => String(a ?? '').trim().slice(0, FORM_ANSWER_MAX)),
    at: Number.isFinite(Number(now)) ? Math.round(Number(now)) : Date.now(),
  };
  const idx = form.responses.findIndex((r) => r.jid === entry.jid);
  let updated = false;
  if (idx >= 0) {
    form.responses[idx] = entry;
    updated = true;
  } else {
    if (form.responses.length >= FORM_MAX_RESPONSES) return null;
    form.responses.push(entry);
  }
  const saved = setForm(id, form);
  return { updated, count: saved?.responses.length ?? form.responses.length, entry };
}

/** AFK status per grup (in-memory + file persistence via groups.json). */
const afkStore = new Map();

export function getAfkStatus(id) {
  return afkStore.get(id) || { isAfk: false, reason: '' };
}

export function setAfkStatus(id, status) {
  afkStore.set(id, status);
  // persist ke groups.json biar tidak hilang restart
  const g = getGroup(id);
  if (g) {
    g.afk = status;
    save();
  }
}

export function clearAfkStatus(id) {
  afkStore.delete(id);
  const g = getGroup(id);
  if (g && g.afk) {
    delete g.afk;
    save();
  }
}

/**
 * Cocokkan teks dengan kata terlarang — case-insensitive dengan batas kata,
 * jadi "pak" tidak kena "paket". Return kata yang match atau null.
 */
export function matchWord(text, words) {
  const t = String(text || '').toLowerCase();
  if (!t) return null;
  for (const raw of words) {
    const w = String(raw || '').trim().toLowerCase();
    if (!w) continue;
    const esc = w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    if (new RegExp(`(^|[^0-9a-z])${esc}($|[^0-9a-z])`).test(t)) return w;
  }
  return null;
}

/** Parser ".setpunishment warn:1 mute:3 kick:5" → objek atau null. */
export function parsePunishment(input) {
  const tokens = String(input || '').trim().split(/\s+/).filter(Boolean);
  if (!tokens.length) return null;
  const out = { warn: 1, mute: 3, kick: 5 };
  for (const t of tokens) {
    const m = t.match(/^(warn|mute|kick):(\d+)$/i);
    if (!m) return null;
    const n = Number(m[2]);
    if (!Number.isInteger(n) || n < 1) return null;
    out[m[1].toLowerCase()] = n;
  }
  if (out.warn > out.mute || out.mute > out.kick) return null;
  return out;
}

export const BACKUP_KEYS = [
  'antilink', 'antilinkStrict', 'antispam', 'antiflood', 'punishment',
  'mediaControl', 'customWelcome', 'customGoodbye', 'quietStart',
  'quietEnd', 'botMode', 'rules', 'locked', 'entrySecurity', 'smartModeration',
  'wordFilter', 'faq', 'catalog', 'sharedBlacklist',
];

/** Opt-in grup ikut menegakkan shared blacklist antar grup. */
export function setSharedBlacklist(id, enabled) {
  const g = getGroup(id);
  g.sharedBlacklist = Boolean(enabled);
  save();
  return g.sharedBlacklist;
}

export function isSharedBlacklistEnabled(id) {
  return getGroup(id)?.sharedBlacklist === true;
}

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
        const p = parsePunishment(`warn:${v.warn} mute:${v.mute} kick:${v.kick}`);
        if (p) g.punishment = p;
      } else g.punishment = null;
    } else if (k === 'botMode') {
      if (v === 'all' || v === 'admin') g.botMode = v;
    } else if (k === 'quietStart' || k === 'quietEnd') {
      g[k] = Number.isInteger(v) && v >= 0 && v <= 23 ? v : null;
    } else if (k === 'locked' || k === 'antilink' || k === 'antilinkStrict' ||
      k === 'antispam' || k === 'antiflood' || k === 'sharedBlacklist') {
      g[k] = Boolean(v);
    } else if (k === 'rules' || k === 'customWelcome' || k === 'customGoodbye') {
      g[k] = v ? String(v).slice(0, 1500) : null;
    } else if (k === 'entrySecurity') {
      if (v && typeof v === 'object' && !Array.isArray(v)) {
        g.entrySecurity = sanitizeEntrySecurity(v);
      }
    } else if (k === 'smartModeration') {
      g.smartModeration = sanitizeSmartModeration(v);
    } else if (k === 'wordFilter') {
      if (v && typeof v === 'object' && !Array.isArray(v)) {
        g.wordFilter = sanitizeWordFilter(v);
      }
    } else if (k === 'faq') {
      if (v && typeof v === 'object' && !Array.isArray(v)) {
        g.faq = sanitizeFaq(v);
      }
    } else if (k === 'catalog') {
      if (v && typeof v === 'object' && !Array.isArray(v)) {
        g.catalog = sanitizeCatalog(v);
      }
    }
  }
  save();
  return getGroup(id);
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

/** Whitelist user — pesan dari mereka kebal lockdown/jam tenang. */
export function setWhitelist(id, list) {
  const g = getGroup(id);
  g.whitelist = Array.isArray(list) ? list.filter((j) => typeof j === 'string' && j.endsWith('@s.whatsapp.net')).slice(0, 50) : [];
  save();
  return g.whitelist;
}

export function getWhitelist(id) {
  return getGroup(id)?.whitelist || [];
}

export function addToWhitelist(id, jid) {
  const g = getGroup(id);
  g.whitelist ??= [];
  if (!g.whitelist.includes(jid)) {
    g.whitelist.push(jid);
    save();
  }
  return g.whitelist;
}

export function removeFromWhitelist(id, jid) {
  const g = getGroup(id);
  if (!g.whitelist) return [];
  g.whitelist = g.whitelist.filter((j) => j !== jid);
  save();
  return g.whitelist;
}

export function isWhitelisted(id, jid) {
  return getWhitelist(id).includes(jid);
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

/** Semua ID grup dalam db — sumber data Owner Center read-only (M16). */
export function listGroupIds() {
  return Object.keys(db);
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
