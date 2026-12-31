// Policy Management (M9) — template kebijakan grup, import/export,
// multi-group policy, preview, versioning & rollback.
//
// Policy = kumpulan key konfigurasi Group Control yang sudah dikenal
// (BACKUP_KEYS): antilink/antispam/antiflood, punishment, mediaControl,
// customWelcome/customGoodbye, quiet hours, botMode, rules, locked,
// entrySecurity. Disimpan di sumber yang sama dengan config grup
// (groups.json / overlay organisasi) — tidak ada store policy kedua.
// Riwayat versi di data/policies.json (cap 20 per scope).

import { randomUUID } from 'node:crypto';
import { POLICIES_DB } from '../paths.js';
import { JsonStore } from '../infrastructure/storage/json-store.js';
import {
  ENTRY_SECURITY_DEFAULTS,
  MEDIA_CONTROL_KEYS,
  BACKUP_KEYS,
  parsePunishment,
  sanitizeEntrySecurity,
  applyGroupPolicy,
} from './groups.js';
import { sanitizeSmartModeration } from './smart-moderation.js';
import {
  getGroupConfig,
  updateGroupConfig,
  updateOrgConfig,
  updateWorkspaceConfig,
} from './organization.js';
import { recordIncident } from './incidents.js';

const MAX_VERSIONS = 20;

const store = new JsonStore({ file: POLICIES_DB });
const db = store.load();
if (!db.versions) db.versions = {};

function save() {
  store.write(db);
}

export const POLICY_DEFAULTS = {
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
  rules: null,
  locked: false,
  entrySecurity: { ...ENTRY_SECURITY_DEFAULTS, antiRaid: { ...ENTRY_SECURITY_DEFAULTS.antiRaid } },
  smartModeration: null,
};

const plain = (v) => Boolean(v) && typeof v === 'object' && !Array.isArray(v);

function pickBool(src, key, fallback) {
  return typeof src[key] === 'boolean' ? src[key] : Boolean(fallback);
}

function pickString(src, key, fallback) {
  if (!(key in src)) return fallback ?? null;
  const v = src[key];
  if (v == null || v === '') return null;
  if (typeof v !== 'string') return fallback ?? null;
  const s = v.trim().slice(0, 1500);
  return s || null;
}

function pickHour(src, key, fallback) {
  if (!(key in src)) return fallback ?? null;
  const v = src[key];
  if (v == null) return null;
  return Number.isInteger(v) && v >= 0 && v <= 23 ? v : fallback ?? null;
}

function pickPunishment(src, fallback) {
  if (!('punishment' in src)) return fallback ?? null;
  const v = src.punishment;
  if (v == null) return null;
  if (typeof v === 'string') return parsePunishment(v) || fallback || null;
  if (!plain(v)) return fallback ?? null;
  const p = parsePunishment(`warn:${v.warn} mute:${v.mute} kick:${v.kick}`);
  return p || fallback || null;
}

function pickMediaControl(src, fallback) {
  if (!('mediaControl' in src)) return { ...(plain(fallback) ? fallback : {}) };
  const out = {};
  if (!plain(src.mediaControl)) return out;
  for (const k of [...MEDIA_CONTROL_KEYS].sort()) {
    const mode = src.mediaControl[k];
    if (mode === 'admin' || mode === 'off') out[k] = mode;
  }
  return out;
}

function pickSmartModeration(src, fallback) {
  if (!('smartModeration' in src)) return sanitizeSmartModeration(fallback);
  if (src.smartModeration == null) return null;
  return sanitizeSmartModeration(src.smartModeration) || sanitizeSmartModeration(fallback);
}

function pickEntrySecurity(src, fallback) {
  const base = sanitizeEntrySecurity(fallback);
  if (!('entrySecurity' in src)) return base;
  const raw = plain(src.entrySecurity) ? src.entrySecurity : {};
  const raid = { ...base.antiRaid, ...(plain(raw.antiRaid) ? raw.antiRaid : {}) };
  return sanitizeEntrySecurity({ ...base, ...raw, antiRaid: raid });
}

/**
 * Normalisasi policy lengkap. Key tak dikenal / nilai liar diabaikan
 * (pakai fallback/base) — tidak pernah crash.
 *
 * @param {any} input
 * @param {any} [base]
 */
export function normalizePolicy(input, base = POLICY_DEFAULTS) {
  const src = plain(input) ? input : {};
  const b = normalizeBase(base);
  const quietStart = pickHour(src, 'quietStart', b.quietStart);
  const quietEnd = pickHour(src, 'quietEnd', b.quietEnd);
  const out = {
    antilink: false,
    antilinkStrict: false,
    antispam: pickBool(src, 'antispam', b.antispam),
    antiflood: pickBool(src, 'antiflood', b.antiflood),
    punishment: pickPunishment(src, b.punishment),
    mediaControl: pickMediaControl(src, b.mediaControl),
    customWelcome: pickString(src, 'customWelcome', b.customWelcome),
    customGoodbye: pickString(src, 'customGoodbye', b.customGoodbye),
    quietStart: quietStart != null && quietEnd != null ? quietStart : null,
    quietEnd: quietStart != null && quietEnd != null ? quietEnd : null,
    botMode: src.botMode === 'admin' || src.botMode === 'all' ? src.botMode : b.botMode,
    rules: pickString(src, 'rules', b.rules),
    locked: pickBool(src, 'locked', b.locked),
    entrySecurity: pickEntrySecurity(src, b.entrySecurity),
    smartModeration: pickSmartModeration(src, b.smartModeration),
  };
  out.antilink = pickBool(src, 'antilink', b.antilink);
  out.antilinkStrict = out.antilink && pickBool(src, 'antilinkStrict', b.antilinkStrict);
  return out;
}

const baseCache = new WeakMap();
function normalizeBase(base) {
  const marker = plain(base) ? base : POLICY_DEFAULTS;
  if (baseCache.has(marker)) return baseCache.get(marker);
  const safe = {
    antilink: marker.antilink === true,
    antilinkStrict: marker.antilinkStrict === true,
    antispam: marker.antispam === true,
    antiflood: marker.antiflood === true,
    punishment: marker.punishment && typeof marker.punishment === 'object'
      ? parsePunishment(`warn:${marker.punishment.warn} mute:${marker.punishment.mute} kick:${marker.punishment.kick}`)
      : null,
    mediaControl: pickMediaControl(marker, {}),
    customWelcome: typeof marker.customWelcome === 'string' ? marker.customWelcome : null,
    customGoodbye: typeof marker.customGoodbye === 'string' ? marker.customGoodbye : null,
    quietStart: Number.isInteger(marker.quietStart) ? marker.quietStart : null,
    quietEnd: Number.isInteger(marker.quietEnd) ? marker.quietEnd : null,
    botMode: marker.botMode === 'admin' ? 'admin' : 'all',
    rules: typeof marker.rules === 'string' ? marker.rules : null,
    locked: marker.locked === true,
    entrySecurity: sanitizeEntrySecurity(marker.entrySecurity),
    smartModeration: sanitizeSmartModeration(marker.smartModeration),
  };
  baseCache.set(marker, safe);
  return safe;
}

const asPolicy = (raw) => {
  if (!plain(raw)) return null;
  if (plain(raw.policy)) return raw.policy;
  if (plain(raw.config)) return raw.config;
  return raw;
};

const TEMPLATES = {
  'community-standard': {
    name: 'Community Standard',
    description: 'Standar komunitas umum: antilink, antispam, antiflood, anti-raid alert.',
    policy: {
      antilink: true,
      antilinkStrict: false,
      antispam: true,
      antiflood: true,
      punishment: { warn: 1, mute: 3, kick: 5 },
      mediaControl: {},
      customWelcome: null,
      customGoodbye: null,
      quietStart: null,
      quietEnd: null,
      botMode: 'all',
      rules: 'Hormati sesama member. Dilarang spam, link grup lain, atau konten SARA.',
      locked: false,
      smartModeration: { enabled: true, autoEscalate: true, ai: false, muteAt: 70, kickAt: 90 },
      entrySecurity: {
        joinApproval: false,
        verification: true,
        verifyGraceMs: 86_400_000,
        newMemberRestrictMs: 0,
        joinCooldownMs: 600_000,
        cooldownAction: 'flag',
        antiRaid: { enabled: true, threshold: 8, windowMs: 60_000, action: 'alert' },
      },
    },
  },
  'gaming-community': {
    name: 'Gaming Community',
    description: 'Santai untuk komunitas game: antispam/flood, media bebas, anti-raid longgar.',
    policy: {
      antilink: false,
      antilinkStrict: false,
      antispam: true,
      antiflood: true,
      punishment: { warn: 2, mute: 4, kick: 6 },
      mediaControl: {},
      customWelcome: null,
      customGoodbye: null,
      quietStart: null,
      quietEnd: null,
      botMode: 'all',
      rules: 'Main fair, no toxic, no spam. Promo jualan hanya di grup yang diizinkan admin.',
      locked: false,
      smartModeration: { enabled: true, autoEscalate: true, ai: false, muteAt: 80, kickAt: 95 },
      entrySecurity: {
        joinApproval: false,
        verification: false,
        verifyGraceMs: 86_400_000,
        newMemberRestrictMs: 0,
        joinCooldownMs: 300_000,
        cooldownAction: 'flag',
        antiRaid: { enabled: true, threshold: 12, windowMs: 60_000, action: 'alert' },
      },
    },
  },
  marketplace: {
    name: 'Marketplace',
    description: 'Jual-beli: join approval, verifikasi, antilink, larangan forward/poll.',
    policy: {
      antilink: true,
      antilinkStrict: false,
      antispam: true,
      antiflood: true,
      punishment: { warn: 1, mute: 2, kick: 4 },
      mediaControl: { forward: 'off', poll: 'admin' },
      customWelcome: null,
      customGoodbye: null,
      quietStart: null,
      quietEnd: null,
      botMode: 'all',
      rules: 'Wajib ikuti format jualan. Dilarang spam, link luar tanpa izin, atau menipu pembeli.',
      locked: false,
      smartModeration: { enabled: true, autoEscalate: true, ai: false, muteAt: 65, kickAt: 85 },
      entrySecurity: {
        joinApproval: true,
        verification: true,
        verifyGraceMs: 43_200_000,
        newMemberRestrictMs: 0,
        joinCooldownMs: 1_800_000,
        cooldownAction: 'flag',
        antiRaid: { enabled: true, threshold: 6, windowMs: 60_000, action: 'alert' },
      },
    },
  },
  education: {
    name: 'Education',
    description: 'Kelas/discord belajar: strict link, sticker/mention admin, jam tenang.',
    policy: {
      antilink: true,
      antilinkStrict: true,
      antispam: true,
      antiflood: true,
      punishment: { warn: 2, mute: 3, kick: 5 },
      mediaControl: { sticker: 'admin', mention: 'admin' },
      customWelcome: null,
      customGoodbye: null,
      quietStart: 22,
      quietEnd: 5,
      botMode: 'all',
      rules: 'Fokus belajar. Dilarang share link, spam, atau mention semua member tanpa izin admin.',
      locked: false,
      smartModeration: { enabled: true, autoEscalate: true, ai: false, muteAt: 70, kickAt: 90 },
      entrySecurity: {
        joinApproval: true,
        verification: true,
        verifyGraceMs: 86_400_000,
        newMemberRestrictMs: 3_600_000,
        joinCooldownMs: 600_000,
        cooldownAction: 'flag',
        antiRaid: { enabled: true, threshold: 5, windowMs: 60_000, action: 'alert' },
      },
    },
  },
  'strict-security': {
    name: 'Strict Security',
    description: 'Keamanan ketat: antilink strict, media dibatasi, anti-raid kick, verifikasi.',
    policy: {
      antilink: true,
      antilinkStrict: true,
      antispam: true,
      antiflood: true,
      punishment: { warn: 1, mute: 2, kick: 3 },
      mediaControl: {
        forward: 'off',
        mention: 'admin',
        sticker: 'admin',
        poll: 'admin',
        location: 'admin',
        contact: 'admin',
      },
      customWelcome: null,
      customGoodbye: null,
      quietStart: null,
      quietEnd: null,
      botMode: 'admin',
      rules: 'Grup keamanan ketat. Pelanggaran ringan = warning, berulang = mute/kick.',
      locked: true,
      smartModeration: { enabled: true, autoEscalate: true, ai: false, muteAt: 60, kickAt: 80 },
      entrySecurity: {
        joinApproval: true,
        verification: true,
        verifyGraceMs: 21_600_000,
        newMemberRestrictMs: 3_600_000,
        joinCooldownMs: 1_800_000,
        cooldownAction: 'kick',
        antiRaid: { enabled: true, threshold: 4, windowMs: 60_000, action: 'kick' },
      },
    },
  },
  'announcement-only': {
    name: 'Announcement Only',
    description: 'Hanya admin yang boleh kirim konten; member hanya bisa perintah admin-only.',
    policy: {
      antilink: true,
      antilinkStrict: true,
      antispam: false,
      antiflood: false,
      punishment: { warn: 1, mute: 2, kick: 3 },
      mediaControl: {
        text: 'admin',
        image: 'admin',
        video: 'admin',
        audio: 'admin',
        document: 'admin',
        sticker: 'admin',
        location: 'admin',
        contact: 'admin',
        poll: 'admin',
        forward: 'off',
        mention: 'admin',
      },
      customWelcome: null,
      customGoodbye: null,
      quietStart: null,
      quietEnd: null,
      botMode: 'admin',
      rules: 'Grup pengumuman: hanya admin yang mengirim pesan.',
      locked: true,
      smartModeration: { enabled: false, autoEscalate: true, ai: false, muteAt: 70, kickAt: 90 },
      entrySecurity: {
        joinApproval: true,
        verification: false,
        verifyGraceMs: 86_400_000,
        newMemberRestrictMs: 0,
        joinCooldownMs: 0,
        cooldownAction: 'flag',
        antiRaid: { enabled: false, threshold: 10, windowMs: 60_000, action: 'alert' },
      },
    },
  },
};

/** Daftar template tervalidasi. */
export function listTemplates() {
  return Object.entries(TEMPLATES).map(([id, t]) => ({
    id,
    name: t.name,
    description: t.description,
    policy: normalizePolicy(t.policy),
  }));
}

export function getTemplate(id) {
  const key = String(id || '').trim().toLowerCase();
  const t = TEMPLATES[key];
  if (!t) return null;
  return { id: key, name: t.name, description: t.description, policy: normalizePolicy(t.policy) };
}

/** Policy efektif grup (dari config berjenjang). */
export function policyOf(chat) {
  return normalizePolicy(getGroupConfig(chat) || {});
}

/** Simpan snapshot versi untuk satu scope; cap 20 versi terakhir. */
function pushVersion(scope, policy, { by = 'admin', source = 'apply', now = Date.now() } = {}) {
  db.versions[scope] ??= [];
  const list = db.versions[scope];
  const v = (list[list.length - 1]?.v || 0) + 1;
  const record = {
    v,
    at: now,
    by: String(by),
    source: String(source).slice(0, 64),
    policy: normalizePolicy(policy),
  };
  list.push(record);
  while (list.length > MAX_VERSIONS) list.shift();
  save();
  return record;
}

function resolvePolicy(raw) {
  if (typeof raw === 'string') {
    const t = getTemplate(raw);
    if (t) return t.policy;
    try {
      return asPolicy(JSON.parse(raw));
    } catch {
      return null;
    }
  }
  return asPolicy(raw);
}

/** Apply policy ke config dasar grup. Return { policy, requested, version }. */
export function applyPolicy(chat, raw, { by = 'admin', source = 'apply', now = Date.now() } = {}) {
  if (!chat) return null;
  const input = resolvePolicy(raw);
  if (!input) return null;
  const cur = policyOf(chat);
  const next = normalizePolicy(input, cur);
  // Grup di dalam organisasi: tulis ke overlay grup supaya policy menang
  // atas config org/workspace; grup mandiri cukup di groups.json base.
  if (!updateGroupConfig(chat, next)) applyGroupPolicy(chat, next);
  const effective = policyOf(chat);
  const version = pushVersion(chat, next, { by, source, now });
  recordIncident({
    type: 'policy',
    chat,
    actor: String(by),
    target: 'policy',
    detail: `${source} → v${version.v} (${typeof raw === 'string' ? raw : 'custom'})`,
  });
  return { policy: effective, requested: next, version };
}

/** Terapkan policy ke banyak grup (multi-group policy). */
export function applyPolicyMany(chats, raw, { by = 'admin', source = 'bulk', now = Date.now() } = {}) {
  const unique = [...new Set((chats || []).map((c) => String(c || '').trim()).filter(Boolean))];
  const results = [];
  for (const chat of unique) {
    const res = applyPolicy(chat, raw, { by, source, now });
    results.push({ chat, ok: Boolean(res), version: res?.version?.v || null });
  }
  return results;
}

/** Apply policy ke scope organisasi / workspace (berlaku untuk grup turunan). */
export function applyOrgPolicy(orgId, raw, { by = 'admin', source = 'org', now = Date.now() } = {}) {
  const input = resolvePolicy(raw);
  if (!orgId || !input) return null;
  const next = normalizePolicy(input);
  const res = updateOrgConfig(orgId, next);
  if (!res) return null;
  const version = pushVersion(`org:${orgId}`, next, { by, source, now });
  recordIncident({
    type: 'policy',
    chat: `org:${orgId}`,
    actor: String(by),
    target: 'policy',
    detail: `${source} → v${version.v} (${typeof raw === 'string' ? raw : 'custom'})`,
  });
  return { policy: normalizePolicy(res), version };
}

export function applyWorkspacePolicy(wsId, raw, { by = 'admin', source = 'workspace', now = Date.now() } = {}) {
  const input = resolvePolicy(raw);
  if (!wsId || !input) return null;
  const next = normalizePolicy(input);
  const res = updateWorkspaceConfig(wsId, next);
  if (!res) return null;
  const version = pushVersion(`ws:${wsId}`, next, { by, source, now });
  recordIncident({
    type: 'policy',
    chat: `ws:${wsId}`,
    actor: String(by),
    target: 'policy',
    detail: `${source} → v${version.v} (${typeof raw === 'string' ? raw : 'custom'})`,
  });
  return { policy: normalizePolicy(res), version };
}

/** Riwayat versi policy untuk scope (chat grup / org:<id> / ws:<id>). */
export function listVersions(scope) {
  return (db.versions[scope] || []).map((v) => ({ ...v, policy: normalizePolicy(v.policy) }));
}

/** Rollback ke snapshot versi tertentu; snapshot rollback dicatat sebagai versi baru. */
export function rollbackPolicy(scope, versionNo, { by = 'admin', now = Date.now() } = {}) {
  const versions = db.versions[scope] || [];
  const target = versions.find((v) => Number(v.v) === Number(versionNo));
  if (!target) return null;
  const source = `rollback:v${target.v}`;
  if (scope.startsWith('org:')) {
    return applyOrgPolicy(scope.slice(4), target.policy, { by, source, now });
  }
  if (scope.startsWith('ws:')) {
    return applyWorkspacePolicy(scope.slice(3), target.policy, { by, source, now });
  }
  return applyPolicy(scope, target.policy, { by, source, now });
}

/** Preview perubahan: bandingkan policy efektif sekarang vs target. */
export function previewPolicy(chat, raw) {
  const input = resolvePolicy(raw);
  if (!input) return null;
  const from = policyOf(chat);
  const to = normalizePolicy(input, from);
  const changes = [];
  for (const key of Object.keys(POLICY_DEFAULTS)) {
    const a = JSON.stringify(from[key]);
    const b = JSON.stringify(to[key]);
    if (a !== b) changes.push({ key, from: from[key], to: to[key] });
  }
  return { from, to, changes };
}

/** Export policy efektif grup (JSON-safe). */
export function exportPolicy(chat, now = Date.now()) {
  return {
    v: 1,
    at: now,
    keys: [...BACKUP_KEYS],
    policy: policyOf(chat),
  };
}

/** Import policy dari JSON (validasi ketat; field tak dikenal diabaikan). */
export function importPolicy(chat, json, { by = 'admin', now = Date.now() } = {}) {
  let data = json;
  if (typeof data === 'string') {
    try {
      data = JSON.parse(data);
    } catch {
      return null;
    }
  }
  const raw = asPolicy(data);
  if (!raw) return null;
  const res = applyPolicy(chat, raw, { by, source: 'import', now });
  if (res) res.id = `pol-${randomUUID().slice(0, 6)}`;
  return res;
}


