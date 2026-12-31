// Sistem permission internal grup (Phase 5) — role SHIRO tidak memberi
// hak administratif WhatsApp; hak bot di platform tetap dicek terpisah.
//
// data/permissions.json:
//   roles:   { "<chat>": { moderator: { warn: true, kick: false, ... } } }
//   members: { "<chat>": { "<jid>": { role, perms?: {perm: bool}, until?: number } } }
//
// Default: member tanpa role = tidak punya permission apa pun. Admin grup
// & owner bot selalu lolos (di handler, bukan di modul ini).

import { PERMISSIONS_DB } from '../paths.js';
import { JsonStore } from '../infrastructure/storage/json-store.js';
import { recordIncident } from './incidents.js';

export const PERMISSIONS = [
  'warn', 'mute', 'kick', 'ban', 'info', 'config', 'promote', 'add', 'tag',
];

export const DEFAULT_MODERATOR = {
  warn: true,
  mute: true,
  info: true,
  kick: false,
  ban: false,
  config: false,
  promote: false,
  add: false,
  tag: false,
};

const store = new JsonStore({ file: PERMISSIONS_DB });
const db = store.load();
if (!db.roles) db.roles = {};
if (!db.members) db.members = {};

function save() {
  store.write(db);
}

const targetKey = (jid) => {
  const s = String(jid || '').trim();
  if (s.endsWith('@s.whatsapp.net') || s.endsWith('@lid') || s.endsWith('@g.us')) return s;
  const digit = s.replace(/[^0-9]/g, '');
  return digit ? `${digit}@s.whatsapp.net` : s;
};

/** Matriks permission role moderator efektif di grup (default + override). */
export function roleMatrix(chat, role = 'moderator') {
  const stored = db.roles[chat]?.[role] || {};
  return { ...DEFAULT_MODERATOR, ...stored };
}

/** Atur permission role moderator di grup. Return matriks baru atau null. */
export function setRolePermission(chat, perm, on, { by = 'admin' } = {}) {
  if (!PERMISSIONS.includes(perm)) return null;
  db.roles[chat] ??= {};
  db.roles[chat].moderator ??= {};
  db.roles[chat].moderator[perm] = Boolean(on);
  save();
  recordIncident({
    type: 'permission',
    chat,
    actor: String(by),
    target: `moderator:${perm}`,
    detail: `${perm} ${on ? 'on' : 'off'}`,
  });
  return roleMatrix(chat);
}

/** Atur permission spesifik satu member (override di atas role-nya). */
export function setMemberPermission(chat, target, perm, on, { by = 'admin' } = {}) {
  if (!PERMISSIONS.includes(perm)) return null;
  const jid = targetKey(target);
  db.members[chat] ??= {};
  db.members[chat][jid] ??= { role: 'moderator' };
  db.members[chat][jid].perms ??= {};
  db.members[chat][jid].perms[perm] = Boolean(on);
  save();
  recordIncident({
    type: 'permission',
    chat,
    actor: String(by),
    target: jid,
    detail: `override ${perm} ${on ? 'on' : 'off'}`,
  });
  return db.members[chat][jid];
}

/** Set role internal member: 'moderator' | 'member'. */
export function setMemberRole(chat, target, role, { by = 'admin', until = null } = {}) {
  if (role !== 'moderator' && role !== 'member') return null;
  const jid = targetKey(target);
  db.members[chat] ??= {};
  if (role === 'member') {
    delete db.members[chat][jid];
    if (!Object.keys(db.members[chat]).length) delete db.members[chat];
  } else {
    db.members[chat][jid] = { role, until: until || null };
  }
  save();
  recordIncident({
    type: 'role',
    chat,
    actor: String(by),
    target: jid,
    detail: `role internal → ${role}`,
  });
  return role;
}

export function getMemberRecord(chat, target, now = Date.now()) {
  const jid = targetKey(target);
  const rec = db.members[chat]?.[jid];
  if (!rec) return null;
  if (rec.until && now >= rec.until) {
    delete db.members[chat][jid];
    if (!Object.keys(db.members[chat]).length) delete db.members[chat];
    save();
    return null;
  }
  return rec;
}

/**
 * Cek permission efektif member. Fail-closed: tidak ada record / role
 * tak dikenal / db rusak → false (admin/owner bypass di pemanggil).
 */
export function can(chat, target, perm, now = Date.now()) {
  if (!PERMISSIONS.includes(perm)) return false;
  const rec = getMemberRecord(chat, target, now);
  if (!rec || rec.role !== 'moderator') return false;
  const override = rec.perms?.[perm];
  if (typeof override === 'boolean') return override;
  return Boolean(roleMatrix(chat)[perm] ?? DEFAULT_MODERATOR[perm]);
}

/** Ringkasan permission untuk tampilan .permissions. */
export function describePermissions(chat, now = Date.now()) {
  const matrix = roleMatrix(chat);
  const members = Object.entries(db.members[chat] || {})
    .filter(([, rec]) => !rec.until || now < rec.until)
    .map(([jid, rec]) => ({ jid, ...rec }));
  return { matrix, members };
}
