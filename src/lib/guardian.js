// Guardian Engine — satu pintu evaluasi keamanan grup (Pillar 01).
//
// Event pesan masuk → policy grup (warisan Organization > Workspace >
// Group lewat getGroupConfig) → deteksi (antilink / antilink strict /
// antispam / antiflood) → warning engine → punishment engine (warn →
// mute → kick sesuai ambang) → incident log.
//
// data/guardian.json:
//   warnings: { "<chat>": { "<jid>": [{ at, by, reason, type, expiresAt }] } }
//   mutes:    { "<chat>": { "<jid>": { at, until, by, reason } } }
//
// Batasan yang disadari: WhatsApp tidak menyediakan "restrict member"
// untuk bot biasa, jadi mute di sini = mute internal bot (member tidak
// bisa memakai command SHIRO) — bukan mute kirim pesan di platform.

import { GUARDIAN_DB } from '../paths.js';
import { JsonStore } from '../infrastructure/storage/json-store.js';
import { getGroupConfig, resolveGroupOrg } from './organization.js';
import { isPremiumGroup, parsePunishment, sanitizeWordFilter, matchWord } from './groups.js';
import { recordIncident } from './incidents.js';
import {
  analyzeRisk,
  decideAction,
  sanitizeSmartModeration,
} from './smart-moderation.js';

export { parsePunishment };

const WARN_TTL = 7 * 24 * 3600_000;
const MUTE_DURATION = 60 * 60_000;
const MAX_WARN_PER_MEMBER = 20;

const SPAM_WINDOW = 30_000;
const SPAM_REPEAT = 3;
const FLOOD_WINDOW = 10_000;
const FLOOD_MAX = 8;

export const DEFAULT_PUNISHMENT = { warn: 1, mute: 3, kick: 5 };

const store = new JsonStore({ file: GUARDIAN_DB });
const db = store.load();
if (!db.warnings) db.warnings = {};
if (!db.mutes) db.mutes = {};
if (!db.bans) db.bans = {};

function save() {
  store.write(db);
}

const key = (jid) => String(jid || '').trim();

/** Normalisasi target: PN JID dipakai apa adanya; identifier lain dirawat. */
const targetKey = (jid) => {
  const s = key(jid);
  if (s.endsWith('@s.whatsapp.net') || s.endsWith('@lid') || s.endsWith('@g.us')) return s;
  const digit = s.replace(/[^0-9]/g, '');
  return digit ? `${digit}@s.whatsapp.net` : s;
};

/** Guardian aktif untuk grup ini? (Group Pro atau terdaftar organisasi) */
export function guardianActive(chat) {
  if (!chat) return false;
  return isPremiumGroup(chat) || Boolean(resolveGroupOrg(chat));
}

/** Policy efektif grup — warisan berjenjang dari getGroupConfig. */
export function guardianPolicy(chat) {
  const cfg = getGroupConfig(chat);
  const punishment =
    cfg.punishment && typeof cfg.punishment === 'object'
      ? {
          warn: Number(cfg.punishment.warn) || DEFAULT_PUNISHMENT.warn,
          mute: Number(cfg.punishment.mute) || DEFAULT_PUNISHMENT.mute,
          kick: Number(cfg.punishment.kick) || DEFAULT_PUNISHMENT.kick,
        }
      : { ...DEFAULT_PUNISHMENT };
  return {
    antilink: Boolean(cfg.antilink),
    antilinkStrict: Boolean(cfg.antilinkStrict),
    antispam: Boolean(cfg.antispam),
    antiflood: Boolean(cfg.antiflood),
    mediaControl: cfg.mediaControl && typeof cfg.mediaControl === 'object' ? cfg.mediaControl : {},
    punishment,
    smartModeration: sanitizeSmartModeration(cfg.smartModeration),
    wordFilter: sanitizeWordFilter(cfg.wordFilter),
  };
}

// ---- Warning engine ----

function purgeWarnings(chat, jid, now) {
  const list = db.warnings[chat]?.[jid];
  if (!list) return [];
  const alive = list.filter((w) => !w.expiresAt || now < w.expiresAt);
  if (alive.length !== list.length) {
    db.warnings[chat][jid] = alive;
    if (!alive.length) delete db.warnings[chat][jid];
    save();
  }
  return alive;
}

function pushWarning(chat, jid, { by = 'guardian', reason = '-', type = 'manual', now = Date.now() } = {}) {
  db.warnings[chat] ??= {};
  const alive = purgeWarnings(chat, jid, now);
  alive.push({
    at: now,
    by: String(by).slice(0, 64),
    reason: String(reason || '-').slice(0, 200),
    type: String(type).slice(0, 24),
    expiresAt: now + WARN_TTL,
  });
  while (alive.length > MAX_WARN_PER_MEMBER) alive.shift();
  db.warnings[chat][jid] = alive;
  save();
  return alive.length;
}

/** Tambah warning manual (admin). Return jumlah warning aktif. */
export function addWarning(chat, target, { by = 'admin', reason = '-', now = Date.now() } = {}) {
  const jid = targetKey(target);
  const count = pushWarning(chat, jid, { by, reason, type: 'manual', now });
  recordIncident({
    type: 'warn',
    chat,
    actor: key(by),
    target: jid,
    detail: `warning ke-${count}: ${reason}`,
  });
  return count;
}

/** Hapus satu warning aktif terbaru. Return count tersisa atau -1 bila kosong. */
export function removeWarning(chat, target, { by = 'admin', now = Date.now() } = {}) {
  const jid = targetKey(target);
  const alive = purgeWarnings(chat, jid, now);
  if (!alive.length) return -1;
  alive.pop();
  if (alive.length) db.warnings[chat][jid] = alive;
  else delete db.warnings[chat]?.[jid];
  save();
  recordIncident({
    type: 'unwarn',
    chat,
    actor: key(by),
    target: jid,
    detail: `sisa warning ${alive.length}`,
  });
  return alive.length;
}

/** Daftar warning aktif (terlama dulu). */
export function listWarnings(chat, target, now = Date.now()) {
  return purgeWarnings(chat, targetKey(target), now).slice();
}

export function warningCount(chat, target, now = Date.now()) {
  return purgeWarnings(chat, targetKey(target), now).length;
}

// ---- Mute internal (per member per grup) ----

export function muteMember(chat, target, durationMs, { by = 'guardian', reason = '-', now = Date.now() } = {}) {
  const jid = targetKey(target);
  db.mutes[chat] ??= {};
  const record = {
    at: now,
    until: now + (durationMs ?? MUTE_DURATION),
    by: String(by).slice(0, 64),
    reason: String(reason || '-').slice(0, 200),
  };
  db.mutes[chat][jid] = record;
  save();
  return record;
}

export function unmuteMember(chat, target) {
  const jid = targetKey(target);
  if (!db.mutes[chat]?.[jid]) return false;
  delete db.mutes[chat][jid];
  if (!Object.keys(db.mutes[chat]).length) delete db.mutes[chat];
  save();
  return true;
}

export function getMute(chat, target, now = Date.now()) {
  const jid = targetKey(target);
  const record = db.mutes[chat]?.[jid];
  if (!record) return null;
  if (record.until && now >= record.until) {
    delete db.mutes[chat][jid];
    if (!Object.keys(db.mutes[chat]).length) delete db.mutes[chat];
    save();
    return null;
  }
  return record;
}

export function isMuted(chat, target, now = Date.now()) {
  return Boolean(getMute(chat, target, now));
}

export function listMutes(chat, now = Date.now()) {
  const out = [];
  for (const jid of Object.keys(db.mutes[chat] || {})) {
    if (getMute(chat, jid, now)) out.push({ jid, ...db.mutes[chat][jid] });
  }
  return out;
}

const lastMuteNotify = new Map();
const MUTE_NOTIFY_COOLDOWN = 5 * 60_000;

/** Batasi pemberitahuan mute — satu kabar per 5 menit per member/grup. */
export function bolehNotifMute(chat, target, now = Date.now()) {
  const k = `${chat}|${targetKey(target)}`;
  const last = lastMuteNotify.get(k) || 0;
  if (now - last < MUTE_NOTIFY_COOLDOWN) return false;
  lastMuteNotify.set(k, now);
  return true;
}

// ---- Ban internal grup (per grup, beda dari ban global owner) ----
// Member yang dibanned di grup ini tidak bisa memakai command SHIRO di
// grup tersebut — tidak dikeluarkan dari WhatsApp. Gagal-closed saat
// guardian tidak aktif (handler cek guardianActive).

export function banMember(chat, target, { by = 'admin', reason = '-', now = Date.now() } = {}) {
  const jid = targetKey(target);
  db.bans[chat] ??= {};
  const record = {
    at: now,
    by: String(by).slice(0, 64),
    reason: String(reason || '-').slice(0, 200),
  };
  db.bans[chat][jid] = record;
  save();
  recordIncident({
    type: 'gbanned',
    chat,
    actor: key(by),
    target: jid,
    detail: `ban internal grup: ${record.reason}`,
  });
  return record;
}

export function unbanMember(chat, target, { by = 'admin' } = {}) {
  const jid = targetKey(target);
  if (!db.bans[chat]?.[jid]) return false;
  delete db.bans[chat][jid];
  if (!Object.keys(db.bans[chat]).length) delete db.bans[chat];
  save();
  recordIncident({
    type: 'gunban',
    chat,
    actor: key(by),
    target: jid,
    detail: 'ban internal dicabut',
  });
  return true;
}

export function getGroupBan(chat, target) {
  return db.bans[chat]?.[targetKey(target)] || null;
}

export function listGroupBans(chat) {
  return Object.entries(db.bans[chat] || {}).map(([jid, v]) => ({ jid, ...v }));
}

/** Reset seluruh data moderasi member di satu grup (warning, mute, ban). */
export function resetMember(chat, target, { by = 'admin', now = Date.now() } = {}) {
  const jid = targetKey(target);
  const before = {
    warnings: purgeWarnings(chat, jid, now).length,
    mute: Boolean(db.mutes[chat]?.[jid]),
    ban: Boolean(db.bans[chat]?.[jid]),
  };
  delete db.warnings[chat]?.[jid];
  if (db.warnings[chat] && !Object.keys(db.warnings[chat]).length) delete db.warnings[chat];
  delete db.mutes[chat]?.[jid];
  if (db.mutes[chat] && !Object.keys(db.mutes[chat]).length) delete db.mutes[chat];
  delete db.bans[chat]?.[jid];
  if (db.bans[chat] && !Object.keys(db.bans[chat]).length) delete db.bans[chat];
  save();
  recordIncident({
    type: 'resetmember',
    chat,
    actor: key(by),
    target: jid,
    detail: `reset moderasi (warning ${before.warnings}, mute ${before.mute}, ban ${before.ban})`,
  });
  return before;
}

// ---- Detection engine (state memori — pola perilaku, bukan data permanen) ----

const recent = new Map();

function pruneRecent(now) {
  if (recent.size <= 1000) return;
  const cutoff = now - FLOOD_WINDOW * 6;
  for (const [k, v] of recent) {
    if (v.lastAt < cutoff) recent.delete(k);
  }
}

const RE_WA_LINK = /chat\.whatsapp\.com\/(?:invite\/)?[A-Za-z0-9+/=_-]+/i;
const RE_URL = /(?:https?:\/\/|www\.)[^\s]+|\b[a-z0-9-]+\.(?:com|net|org|id|co|io|me|link|xyz|ly|gg|app|dev|info|biz|shop|store|site|online|ru|tk|top)(?:\/[^\s]*)?\b/i;

// ---- Anti-spam pola (M18) ----
// Deterministik, tanpa AI — gate policy `antispam` yang sama:
// 1. Ring terkoordinasi: teks ternormalisasi identik dari >= 3 member
//    berbeda dalam jendela 60 dtk (antispam lama hanya menangkap
//    pengulangan per-pengirim).
// 2. Pola ekstrem satu pesan: run huruf >= 50 ATAU >= 30 emoji —
//    pemisah/whitespace/tanda baca TIDAK dihitung (format teks wajar).
const RING_WINDOW = 60_000;
const RING_MIN_LEN = 15;
const RING_SENDERS = 3;
const CHAR_RUN_MAX = 50;
const EMOJI_MAX = 30;

const rings = new Map(); // chat → Map<hash, { senders: Set<string>, at }>

function ringKey(text) {
  return String(text || '').toLowerCase().replace(/\s+/g, ' ').trim();
}

function hashCode(s) {
  let h = 5381;
  for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0;
  return String(h);
}

function textPatternSpam(text) {
  const t = String(text || '');
  let run = 0;
  let maxRun = 0;
  for (const ch of t) {
    if (/\p{L}/u.test(ch)) {
      run += 1;
      if (run > maxRun) maxRun = run;
    } else {
      run = 0;
    }
  }
  if (maxRun >= CHAR_RUN_MAX) return true;
  const emoji = t.match(/\p{Extended_Pictographic}/gu);
  return Boolean(emoji && emoji.length >= EMOJI_MAX);
}

/**
 * Evaluasi satu pesan grup. Return null bila tidak ada pelanggaran
 * (atau bot bukan admin — tanpa hak hapus, guardian tidak bertindak).
 *
 * @param {{ chat: string, sender: string, target?: string, isAdmin?: boolean,
 *   isOwner?: boolean, isBotAdmin?: boolean, text?: string, now?: number,
 *   mtype?: string, forwarded?: boolean, mentionCount?: number,
 *   aiRisk?: { score?: number, category?: string } | null }} event
 */
export function evaluate(event) {
  const {
    chat, sender, isAdmin, isOwner, isBotAdmin, text, now = Date.now(),
    mtype = '', forwarded = false, mentionCount = 0,
  } = event;
  if (!chat || !sender) return null;
  if (isAdmin || isOwner) return null;
  if (!isBotAdmin) return null; // tanpa hak WhatsApp, tidak ada tindakan
  if (!guardianActive(chat)) return null;

  const policy = guardianPolicy(chat);
  const pesan = String(text || '');

  /** @type {{ type: string, reason: string } | null} */
  let violation = null;

  // Content control (Phase 3): media/text/forward/mention restriction
  const mc = policy.mediaControl;
  const jenis = [];
  const t = String(mtype || '').toLowerCase();
  if (/image/.test(t)) jenis.push('image');
  else if (/video/.test(t)) jenis.push('video');
  else if (/audio/.test(t)) jenis.push('audio');
  else if (/sticker/.test(t)) jenis.push('sticker');
  else if (/document/.test(t)) jenis.push('document');
  else if (/location/.test(t)) jenis.push('location');
  else if (/contact/.test(t)) jenis.push('contact');
  else if (/poll/.test(t)) jenis.push('poll');
  else if (t === 'conversation' || t === 'extendedtextmessage' || pesan.trim()) jenis.push('text');
  if (forwarded) jenis.push('forward');
  if (mentionCount > 0) jenis.push('mention');

  for (const j of jenis) {
    const mode = mc[j];
    if (mode === 'admin' || mode === 'off') {
      violation = {
        type: 'content',
        reason: `${j} ${mode === 'off' ? 'dinonaktifkan' : 'hanya boleh admin'}`,
      };
      break;
    }
  }

  if (!violation && policy.antilink && RE_WA_LINK.test(pesan)) {
    violation = { type: 'antilink', reason: 'link grup WhatsApp' };
  } else if (!violation && policy.antilinkStrict && RE_URL.test(pesan)) {
    violation = { type: 'antilink_strict', reason: 'tautan terdeteksi (antilink strict)' };
  }

  // Word filter: kata terlarang buatan admin — pencocokan batas kata,
  // hukuman lewat pipeline warning yang sama (warn → mute → kick).
  if (!violation && policy.wordFilter.enabled && policy.wordFilter.words.length) {
    const hit = matchWord(pesan, policy.wordFilter.words);
    if (hit) {
      violation = { type: 'wordfilter', reason: `kata terlarang "${hit}"` };
    }
  }

  const id = `${chat}|${sender}`;
  let state = recent.get(id);
  if (!state) {
    state = { times: [], lastText: null, textCount: 0, lastTextAt: 0, lastAt: 0 };
    recent.set(id, state);
  }
  state.times = state.times.filter((t) => now - t <= FLOOD_WINDOW);
  state.times.push(now);
  state.lastAt = now;

  if (!violation && policy.antispam && pesan.trim()) {
    if (state.lastText === pesan && now - state.lastTextAt <= SPAM_WINDOW) {
      state.textCount += 1;
    } else {
      state.lastText = pesan;
      state.textCount = 1;
    }
    state.lastTextAt = now;
    if (state.textCount >= SPAM_REPEAT) {
      violation = { type: 'antispam', reason: 'pesan berulang (spam)' };
    }
  } else if (pesan.trim()) {
    state.lastText = pesan;
    state.textCount = 1;
    state.lastTextAt = now;
  }

  if (!violation && policy.antiflood && state.times.length >= FLOOD_MAX) {
    violation = { type: 'antiflood', reason: 'flood pesan (terlalu cepat)' };
  }

  // Anti-spam pola (M18): pola ekstrem satu pesan dulu (lebih murah),
  // lalu ring terkoordinasi per hash teks ternormalisasi.
  if (!violation && policy.antispam && pesan.trim()) {
    if (textPatternSpam(pesan)) {
      violation = {
        type: 'antispam_pola',
        reason: 'pola teks ekstrem (pengulangan huruf/emoji)',
      };
    } else {
      const norm = ringKey(pesan);
      if (norm.length >= RING_MIN_LEN) {
        const h = hashCode(norm);
        let ring = rings.get(chat);
        if (ring) {
          for (const [k, v] of ring) {
            if (now - v.at > RING_WINDOW) ring.delete(k);
          }
          if (!ring.size) rings.delete(chat);
        }
        if (!rings.has(chat)) {
          ring = new Map();
          rings.set(chat, ring);
        }
        const ringId = targetKey(event.target || sender);
        const entry = ring.get(h);
        if (entry) {
          entry.senders.add(ringId);
          entry.at = now;
        } else {
          ring.set(h, { senders: new Set([ringId]), at: now });
        }
        if (ring.get(h).senders.size >= RING_SENDERS) {
          violation = {
            type: 'antispam_ring',
            reason: 'spam terkoordinasi (pesan identik dari beberapa member)',
          };
        }
      }
    }
  }

  pruneRecent(now);
  if (!violation) {
    // Smart Moderation (M11): pesan tanpa pelanggaran aturan tetap
    // dianalisis risiko. Policy engine hanya memberi flag audit (tidak
    // menghapus/menghukum) agar admin bisa meninjau.
    const smart = policy.smartModeration;
    if (smart?.enabled && pesan.trim()) {
      const jid = targetKey(event.target || sender);
      const warn = warningCount(chat, jid, now);
      const risk = analyzeRisk({ text: pesan, warnings: warn, ai: event.aiRisk });
      if (risk.score >= smart.muteAt && bolehFlag(chat, jid, now)) {
        recordIncident({
          type: 'risk_flag',
          chat,
          actor: 'risk_engine',
          target: jid,
          detail: `skor ${risk.score} (${risk.level}) — ${risk.reasons.join('; ')}`,
        });
        return {
          type: 'risk_flag',
          reason: 'pesan berisiko (tinjau admin)',
          action: 'flag',
          count: warn,
          target: jid,
          risk,
          riskLevel: risk.level,
          escalated: false,
        };
      }
    }
    return null;
  }

  return processViolation(
    chat, sender, violation, policy, now, event.target, event.text, event.aiRisk,
  );
}

const flagCooldown = new Map();
const FLAG_COOLDOWN = 5 * 60_000;

function bolehFlag(chat, jid, now) {
  const k = `${chat}|${jid}`;
  const last = flagCooldown.get(k) || 0;
  if (now - last < FLAG_COOLDOWN) return false;
  flagCooldown.set(k, now);
  return true;
}

/**
 * Process pelanggaran: catat warning → tentukan hukuman berdasarkan
 * ambang aktif → catat insiden. Return keputusan untuk handler supaya
 * eksekusi WhatsApp (hapus/kick) tetap di handler.
 */
function processViolation(chat, sender, violation, policy, now, explicitTarget, text, aiRisk) {
  const jid = targetKey(explicitTarget || sender);
  const count = pushWarning(chat, jid, {
    by: 'guardian',
    reason: violation.reason,
    type: violation.type,
    now,
  });

  const smart = policy.smartModeration;
  const risk = analyzeRisk({
    violationType: violation.type,
    reason: violation.reason,
    text,
    warnings: count,
    ai: aiRisk,
  });
  const decision = decideAction({
    risk,
    count,
    punishment: policy.punishment,
    smart,
  });
  const action = decision.action;

  if (action === 'mute') {
    muteMember(chat, jid, MUTE_DURATION, {
      by: 'guardian',
      reason: violation.reason,
      now,
    });
  }

  const riskNote = smart?.enabled
    ? ` [risiko ${risk.score}/${risk.level}${decision.escalated ? ', eskalasi' : ''}]`
    : '';
  recordIncident({
    type: violation.type,
    chat,
    actor: 'guardian',
    target: jid,
    detail: `${violation.reason} — pelanggaran ke-${count} → ${action}${riskNote}`,
  });

  return {
    type: violation.type,
    reason: violation.reason,
    action,
    base: decision.base,
    count,
    target: jid,
    risk,
    riskLevel: risk.level,
    escalated: decision.escalated,
  };
}

/** Peringkat warning aktif per member di satu grup (untuk .topwarn). */
export function warningLeaderboard(chat, now = Date.now(), limit = 10) {
  const out = [];
  for (const jid of Object.keys(db.warnings[chat] || {})) {
    const list = purgeWarnings(chat, jid, now);
    if (!list.length) continue;
    out.push({
      jid,
      count: list.length,
      lastAt: Math.max(...list.map((w) => w.at)),
      types: [...new Set(list.map((w) => w.type))],
    });
  }
  return out.sort((a, b) => b.count - a.count || b.lastAt - a.lastAt).slice(0, limit);
}

/** Ringkasan status guardian untuk .guardian. */
export function guardianStatus(chat, now = Date.now()) {
  const policy = guardianPolicy(chat);
  return {
    active: guardianActive(chat),
    policy,
    mutes: listMutes(chat, now).length,
    bans: listGroupBans(chat).length,
  };
}

/** Sweep kedaluwarsa — dipanggil berkala dari index.js. */
export function sweepGuardian(now = Date.now()) {
  let changed = false;
  for (const chat of Object.keys(db.warnings)) {
    for (const jid of Object.keys(db.warnings[chat])) {
      const before = db.warnings[chat][jid].length;
      purgeWarnings(chat, jid, now);
      if (db.warnings[chat]?.[jid]?.length !== before) changed = true;
    }
    if (!Object.keys(db.warnings[chat] || {}).length) delete db.warnings[chat];
  }
  for (const chat of Object.keys(db.mutes)) {
    for (const jid of Object.keys(db.mutes[chat])) {
      if (getMute(chat, jid, now)) continue;
      changed = true;
    }
  }
  if (changed) save();
}
