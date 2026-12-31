// Entry Security (M8) — keamanan sisi member masuk: join approval,
// verifikasi member baru, anti-raid, join cooldown, new member restriction,
// suspicious join flags, dan audit kejadian join.
//
// Policy dibaca dari config efektif getGroupConfig(chat).entrySecurity
// (warisan org → workspace → grup). State runtime di data/entry.json.
// Semua aksi WhatsApp butuh bot admin; gagal API dikembalikan sebagai
// { ok: false, error } dan dicatat dengan result 'failed' — tidak ditelan.

import { ENTRY_DB } from '../paths.js';
import { JsonStore } from '../infrastructure/storage/json-store.js';
import { getGroupConfig, resolveGroupOrg } from './organization.js';
import { isPremiumGroup, sanitizeEntrySecurity } from './groups.js';
import { recordIncident } from './incidents.js';

const RETENTION_MS = 7 * 86_400_000;
const LEFT_KEEP_MS = 86_400_000;

const store = new JsonStore({ file: ENTRY_DB });
const db = store.load();
if (!db.members) db.members = {};
if (!db.joinLog) db.joinLog = {};
if (!db.pending) db.pending = {};

function save() {
  store.write(db);
}

/** Ambil JID kanonik dari string / objek peserta Baileys. */
export function jidOf(p) {
  if (!p) return '';
  if (typeof p === 'string') return key(p);
  const raw = p.pn || p.jid || p.phone_number || p.phoneNumber || p.id || p.lid || '';
  return key(raw);
}

function key(jid) {
  const s = String(jid || '').trim();
  if (!s) return '';
  if (s.endsWith('@s.whatsapp.net') || s.endsWith('@lid') || s.endsWith('@g.us')) return s;
  const digit = s.replace(/[^0-9]/g, '');
  return digit ? `${digit}@s.whatsapp.net` : s;
}

/** Entry security aktif hanya untuk grup premium/organisasi (fail-closed). */
export function isEntryActive(chat) {
  if (!chat) return false;
  return isPremiumGroup(chat) || Boolean(resolveGroupOrg(chat));
}

/** Policy efektif entry security grup (default aman bila kosong). */
export function entryPolicy(chat) {
  const raw = getGroupConfig(chat)?.entrySecurity;
  return sanitizeEntrySecurity(raw);
}

function pruneLog(chat, now) {
  const list = db.joinLog[chat];
  if (!list) return false;
  const alive = list.filter((e) => e.at >= now - RETENTION_MS);
  if (alive.length === list.length) return false;
  if (alive.length) db.joinLog[chat] = alive;
  else delete db.joinLog[chat];
  return true;
}

/** Catat member baru masuk (murni state + audit; aksi kick di pemanggil). */
/**
 * @param {string} chat
 * @param {string} jidInput
 * @param {{ author?: string|null, source?: string, method?: string|null,
 *   addedByNonAdmin?: boolean, now?: number }} [opts]
 */
export function registerJoin(chat, jidInput, opts = {}) {
  const {
    author = null, source = 'add', method = null,
    addedByNonAdmin = false, now = Date.now(),
  } = opts;
  const jid = key(jidInput);
  if (!chat || !jid) return null;
  const policy = entryPolicy(chat);
  const prev = db.members[chat]?.[jid];
  const flags = [];

  const cooldown =
    Boolean(prev?.leftAt) &&
    policy.joinCooldownMs > 0 &&
    now - prev.leftAt <= policy.joinCooldownMs;
  if (cooldown) flags.push('cooldown_rejoin');
  if (addedByNonAdmin) flags.push('non_admin_add');
  if (method) flags.push(`method:${String(method).slice(0, 24)}`);
  if (jid.endsWith('@lid')) flags.push('lid_only');

  const log = db.joinLog[chat] || [];
  const joinCount =
    log.filter(
      (e) => e.action === 'add' && e.jid !== jid && now - e.at <= policy.antiRaid.windowMs,
    ).length + 1;
  const burst = policy.antiRaid.enabled && joinCount >= policy.antiRaid.threshold;
  if (burst) flags.push('raid_burst');

  db.members[chat] ??= {};
  db.members[chat][jid] = {
    joinedAt: now,
    verified: !policy.verification && policy.newMemberRestrictMs <= 0,
    verifiedBy: null,
    verifiedAt: policy.verification || policy.newMemberRestrictMs > 0 ? null : now,
    source,
    author: author ? key(author) : null,
    method: method || null,
    flags,
    leftAt: null,
  };
  db.joinLog[chat] ??= [];
  db.joinLog[chat].push({
    at: now,
    jid,
    author: author ? key(author) : null,
    method: method || null,
    action: source,
    flags,
  });
  pruneLog(chat, now);
  save();

  recordIncident({
    type: 'join',
    chat,
    actor: author ? key(author) : jid,
    target: jid,
    detail: `join via ${source}${flags.length ? ` · ${flags.join(',')}` : ''}`,
  });
  if (cooldown) {
    recordIncident({
      type: 'join_cooldown',
      chat,
      actor: 'guardian',
      target: jid,
      detail: `join ulang ${Math.round((now - prev.leftAt) / 1000)}s setelah keluar`,
    });
  }
  if (burst) {
    recordIncident({
      type: 'join_raid',
      chat,
      actor: 'guardian',
      target: jid,
      detail: `lonjakan join ${joinCount}/${policy.antiRaid.threshold} dalam ${Math.round(policy.antiRaid.windowMs / 1000)}s`,
    });
  }

  const shouldKick =
    (burst && policy.antiRaid.action === 'kick') ||
    (cooldown && policy.cooldownAction === 'kick');
  return { jid, flags, cooldown, burst, joinCount, shouldKick, policy };
}

/** Catat member keluar — dipakai deteksi join cooldown. */
export function registerLeave(chat, jidInput, { now = Date.now() } = {}) {
  const jid = key(jidInput);
  if (!chat || !jid) return null;
  db.members[chat] ??= {};
  const prev = db.members[chat][jid] || {
    joinedAt: null,
    verified: false,
    verifiedBy: null,
    verifiedAt: null,
    source: 'unknown',
    author: null,
    method: null,
    flags: [],
  };
  db.members[chat][jid] = { ...prev, leftAt: now };
  db.joinLog[chat] ??= [];
  db.joinLog[chat].push({ at: now, jid, author: null, method: null, action: 'remove', flags: [] });
  pruneLog(chat, now);
  if (db.pending[chat]?.[jid]) {
    delete db.pending[chat][jid];
    if (!Object.keys(db.pending[chat]).length) delete db.pending[chat];
  }
  save();
  return jid;
}

/**
 * Proses event group-participants.update dari handler/index.
 * Return null bila entry security tidak aktif (fail-closed, tidak ada aksi).
 */
/**
 * @param {any} sock
 * @param {{ chat?: string, jids?: string[], action?: string, author?: string|null,
 *   botIsAdmin?: boolean, addedByNonAdmin?: boolean, method?: string|null,
 *   now?: number }} opts
 */
export async function processJoinEvent(sock, opts = {}) {
  const {
    chat, jids = [], action, author = null, botIsAdmin = false,
    addedByNonAdmin = false, method = null, now = Date.now(),
  } = opts;
  if (!chat || !isEntryActive(chat)) return null;
  const list = jids.map(key).filter(Boolean);
  if (!list.length) return null;

  if (action === 'remove') {
    for (const jid of list) registerLeave(chat, jid, { now });
    return { action: 'remove', jids: list };
  }
  if (action !== 'add') return null;

  const results = [];
  const kickTargets = [];
  for (const jid of list) {
    const res = registerJoin(chat, jid, {
      author,
      source: 'add',
      method,
      addedByNonAdmin,
      now,
    });
    if (!res) continue;
    results.push(res);
    if (res.shouldKick) kickTargets.push(jid);
  }

  if (kickTargets.length) {
    if (!botIsAdmin) {
      recordIncident({
        type: 'join_raid',
        chat,
        actor: 'guardian',
        target: kickTargets[0],
        detail: 'aksi kick dilewati — bot bukan admin',
        result: 'failed',
      });
    } else {
      try {
        await sock.groupParticipantsUpdate(chat, kickTargets, 'remove');
        for (const jid of kickTargets) {
          recordIncident({
            type: 'join_raid',
            chat,
            actor: 'guardian',
            target: jid,
            detail: 'kick anti-raid/cooldown dieksekusi',
            result: 'ok',
          });
        }
      } catch (e) {
        recordIncident({
          type: 'join_raid',
          chat,
          actor: 'guardian',
          target: kickTargets[0],
          detail: `kick gagal: ${String(e?.message || e).slice(0, 100)}`,
          result: 'failed',
        });
      }
    }
  }

  return { action: 'add', jids: list, results, kickTargets };
}

/**
 * Catat event group.join-request (created/revoked/rejected).
 * @param {{ id: string, participant?: string, participantPn?: string,
 *   author?: string, authorPn?: string, method?: string|null,
 *   action?: string }} event
 */
export function handleJoinRequest(event, now = Date.now()) {
  const { id: chat, participant, participantPn, author, authorPn, method, action } = event || {};
  if (!chat || !isEntryActive(chat)) return null;
  const jid = key(participantPn || participant);
  if (!jid) return null;
  if (action === 'created') {
    db.pending[chat] ??= {};
    db.pending[chat][jid] = {
      at: now,
      method: method || null,
      author: authorPn || author || null,
    };
  } else {
    if (db.pending[chat]?.[jid]) {
      delete db.pending[chat][jid];
      if (!Object.keys(db.pending[chat]).length) delete db.pending[chat];
    }
  }
  save();
  recordIncident({
    type: 'join_request',
    chat,
    actor: key(authorPn || author || jid),
    target: jid,
    detail: `${action || 'created'}${method ? ` via ${method}` : ''}`,
  });
  return { chat, jid, action: action || 'created', method: method || null };
}

export function listPending(chat) {
  return Object.entries(db.pending[chat] || {})
    .map(([jid, rec]) => ({ jid, ...rec }))
    .sort((a, b) => a.at - b.at);
}

/** Set mode join approval lewat API WhatsApp; state hanya diubah bila sukses. */
export async function setJoinApprovalMode(sock, chat, on, { by = 'admin' } = {}) {
  try {
    await sock.groupJoinApprovalMode(chat, on ? 'on' : 'off');
    recordIncident({
      type: 'join_approval',
      chat,
      actor: String(by),
      target: 'joinApproval',
      detail: `join approval ${on ? 'on' : 'off'}`,
      result: 'ok',
    });
    return { ok: true };
  } catch (e) {
    recordIncident({
      type: 'join_approval',
      chat,
      actor: String(by),
      target: 'joinApproval',
      detail: `gagal set join approval: ${String(e?.message || e).slice(0, 100)}`,
      result: 'failed',
    });
    return { ok: false, error: String(e?.message || e) };
  }
}

/** Ambil daftar pending join request dari WhatsApp. */
export async function fetchPendingRequests(sock, chat) {
  try {
    const raw = await sock.groupRequestParticipantsList(chat);
    const requests = (raw || [])
      .map((r) => {
        const jid = jidOf(r);
        return jid ? { jid, at: Number(r?.t || r?.timestamp) || null } : null;
      })
      .filter(Boolean);
    db.pending[chat] = {};
    for (const r of requests) {
      const prev = db.pending[chat][r.jid];
      db.pending[chat][r.jid] = { at: prev?.at || r.at || Date.now() };
    }
    if (!requests.length) delete db.pending[chat];
    save();
    return { ok: true, requests };
  } catch (e) {
    return { ok: false, error: String(e?.message || e), requests: [] };
  }
}

/** Approve/reject join request lewat API; return status per participant. */
export async function decideJoinRequests(sock, chat, targets, action, { by = 'admin' } = {}) {
  if (action !== 'approve' && action !== 'reject') {
    return { ok: false, error: 'aksi tidak dikenal', results: [] };
  }
  const list = (targets || []).map(key).filter(Boolean);
  if (!list.length) return { ok: false, error: 'tidak ada target', results: [] };
  const type = action === 'approve' ? 'join_approve' : 'join_reject';
  try {
    const raw = await sock.groupRequestParticipantsUpdate(chat, list, action);
    const results = (raw || []).map((r) => ({
      jid: jidOf(r),
      status: String(r?.status || '200'),
    }));
    for (const r of results) {
      if (r.status === '200') {
        if (db.pending[chat]?.[r.jid]) {
          delete db.pending[chat][r.jid];
          if (!Object.keys(db.pending[chat]).length) delete db.pending[chat];
        }
      }
      recordIncident({
        type,
        chat,
        actor: String(by),
        target: r.jid,
        detail: `${action} status ${r.status}`,
        result: r.status === '200' ? 'ok' : 'failed',
      });
    }
    save();
    return { ok: true, results };
  } catch (e) {
    recordIncident({
      type,
      chat,
      actor: String(by),
      target: list[0],
      detail: `${action} gagal: ${String(e?.message || e).slice(0, 100)}`,
      result: 'failed',
    });
    return { ok: false, error: String(e?.message || e), results: [] };
  }
}

/** Verifikasi / cabut verifikasi member baru (state internal bot). */
export function verifyMember(chat, jidInput, { by = 'admin', verified = true, now = Date.now() } = {}) {
  const jid = key(jidInput);
  if (!chat || !jid) return null;
  db.members[chat] ??= {};
  const prev = db.members[chat][jid] || {
    joinedAt: now,
    verified: false,
    verifiedBy: null,
    verifiedAt: null,
    source: 'manual',
    author: null,
    method: null,
    flags: [],
    leftAt: null,
  };
  db.members[chat][jid] = {
    ...prev,
    verified: Boolean(verified),
    verifiedBy: verified ? String(by) : null,
    verifiedAt: verified ? now : null,
  };
  save();
  recordIncident({
    type: verified ? 'verify' : 'unverify',
    chat,
    actor: String(by),
    target: jid,
    detail: verified ? 'member diverifikasi manual' : 'verifikasi dicabut manual',
  });
  return db.members[chat][jid];
}

/** Member baru dibatasi memakai command SHIRO sampai verified/grace habis. */
export function isNewMemberRestricted(chat, jidInput, now = Date.now()) {
  if (!isEntryActive(chat)) return false;
  const jid = key(jidInput);
  const member = db.members[chat]?.[jid];
  if (!member || member.leftAt || member.verified) return false;
  const policy = entryPolicy(chat);
  if (policy.verification) {
    return now - Number(member.joinedAt || 0) < policy.verifyGraceMs;
  }
  if (policy.newMemberRestrictMs <= 0) return false;
  return now - Number(member.joinedAt || 0) < policy.newMemberRestrictMs;
}

export function memberStatus(chat, jidInput, now = Date.now()) {
  const jid = key(jidInput);
  const member = db.members[chat]?.[jid] || null;
  return { jid, member, restricted: isNewMemberRestricted(chat, jid, now) };
}

/** Ringkasan entry security untuk .entrysecurity. */
export function entryStatus(chat, now = Date.now()) {
  const policy = entryPolicy(chat);
  const members = Object.values(db.members[chat] || {});
  const joinLog = (db.joinLog[chat] || []).filter((e) => e.at >= now - RETENTION_MS);
  return {
    active: isEntryActive(chat),
    policy,
    pending: listPending(chat),
    unverified: members.filter((m) => !m.verified && !m.leftAt).length,
    recentJoins: joinLog
      .filter((e) => e.action === 'add')
      .slice(-10)
      .reverse(),
  };
}

/** Sweep retensi log join, member sudah keluar, dan pending lama. */
export function sweepEntrySecurity(now = Date.now()) {
  let changed = false;
  for (const chat of Object.keys(db.joinLog)) {
    if (pruneLog(chat, now)) changed = true;
  }
  for (const chat of Object.keys(db.members)) {
    for (const [jid, m] of Object.entries(db.members[chat])) {
      if (m.leftAt && now - m.leftAt > LEFT_KEEP_MS) {
        delete db.members[chat][jid];
        changed = true;
      }
    }
    if (!Object.keys(db.members[chat]).length) {
      delete db.members[chat];
      changed = true;
    }
  }
  for (const chat of Object.keys(db.pending)) {
    for (const [jid, p] of Object.entries(db.pending[chat])) {
      if (p.at && now - p.at > RETENTION_MS) {
        delete db.pending[chat][jid];
        changed = true;
      }
    }
    if (!Object.keys(db.pending[chat]).length) {
      delete db.pending[chat];
      changed = true;
    }
  }
  if (changed) save();
  return changed;
}
