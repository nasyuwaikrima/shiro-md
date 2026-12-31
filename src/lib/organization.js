// Lapisan struktur komunitas — Organization → Workspace → Groups (Pillar 03).
//
// data/organizations.json: {
//   "<orgId>": { id, nama, owner, createdAt, config, workspaces: {
//     "<wsId>": { id, nama, admin, createdAt, config, groups: {
//       "<gid>": { nama, addedAt, config } } } } }
//
// Batasan yang disadari (pragmatic):
// - Satu grup WhatsApp hanya boleh terdaftar di SATU workspace — resolusi
//   ctx.organization di handler jadi O(1) keputusan, config tidak ambigu.
// - Pengaturan fitur lama (tier, antilink, customWelcome) tetap milik
//   groups.json; `config` di sini cuma overlay yang digabung saat baca.
// - Config berjenjang: organisasi → workspace → grup. Yang paling
//   spesifik menang — .org setorg antilink on menyalakan untuk seluruh
//   org, grup tertentu masih bisa menimpa dengan .org set.
// - Pencarian grup scan linear atas data organisasi — volume komunitas
//   kecil (puluhan workspace), jauh dari ambang 5000 entri.

import { randomUUID } from 'node:crypto';
import { ORG_DB } from '../paths.js';
import { JsonStore } from '../infrastructure/storage/json-store.js';
import { getGroup as getBaseGroup, mergeConfigLayers, ensureShiroId } from './groups.js';

// JsonStore: atomic write, recovery dari .bak saat korup, snapshot migrasi.
const store = new JsonStore({ file: ORG_DB });
const db = store.load();

function save() {
  store.write(db);
}

/** Samakan format akun dengan modul data lain — PN JID (pola bans.js). */
const pn = (jid) => `${String(jid).replace(/[^0-9]/g, '')}@s.whatsapp.net`;

function newId(prefix) {
  return `${prefix}-${randomUUID().slice(0, 8)}`;
}

function cleanName(nama) {
  return String(nama || '').trim().slice(0, 100);
}

/** Lokasi grup terdaftar: { org, ws, entry } — null bila berdiri sendiri. */
function findGroupLocation(groupId) {
  for (const org of Object.values(db)) {
    for (const ws of Object.values(org.workspaces || {})) {
      const entry = (ws.groups || {})[groupId];
      if (entry) return { org, ws, entry };
    }
  }
  return null;
}

/** Baca data organisasi — null kalau id tidak dikenal. */
export function loadOrganization(orgId) {
  return db[orgId] || null;
}

/** Buat organisasi baru. Return null bila nama/owner kosong. */
export function createOrganization(nama, owner) {
  const name = cleanName(nama);
  if (!name || !owner) return null;
  const org = {
    id: newId('org'),
    nama: name,
    owner: pn(owner),
    createdAt: Date.now(),
    config: {},
    workspaces: {},
  };
  db[org.id] = org;
  save();
  return org;
}

/** Tambah workspace ke organisasi. Return workspace atau null. */
export function addWorkspace(orgId, nama, admin) {
  const org = db[orgId];
  const name = cleanName(nama);
  if (!org || !name || !admin) return null;
  const ws = {
    id: newId('ws'),
    nama: name,
    admin: pn(admin),
    createdAt: Date.now(),
    config: {},
    groups: {},
  };
  org.workspaces[ws.id] = ws;
  save();
  return ws;
}

/**
 * Daftarkan grup WhatsApp ke workspace. Ditolak (null) bila workspace
 * tidak dikenal atau grup sudah terdaftar di organisasi manapun.
 */
export function addGroup(workspaceId, groupId, nama) {
  if (!workspaceId || !groupId || findGroupLocation(groupId)) return null;
  for (const org of Object.values(db)) {
    const ws = (org.workspaces || {})[workspaceId];
    if (!ws) continue;
    const entry = {
      nama: cleanName(nama) || groupId,
      addedAt: Date.now(),
      config: {},
    };
    ws.groups[groupId] = entry;
    save();
    // M19: grup terdaftar selalu punya SHIRO ID ramah (shiro-grb-*) —
    // bisa direferensikan dari private chat tanpa menempel JID.
    ensureShiroId(groupId);
    return entry;
  }
  return null;
}

/**
 * Konfigurasi efektif grup: basis groups.json ditimpa berjenjang —
 * config organisasi, lalu workspace, lalu grup (paling spesifik menang).
 * Grup di luar organisasi tetap dapat data groups.json utuh — fitur
 * lama tidak menyentuh file baru.
 */
export function getGroupConfig(groupId) {
  if (!groupId) return {};
  const base = getBaseGroup(groupId) || {};
  const loc = findGroupLocation(groupId);
  // Merge nested (mediaControl, entrySecurity, punishment) supaya overlay
  // parsial tidak menghapus key lain — objek primitive tetap ditimpa utuh.
  return mergeConfigLayers(
    base,
    loc?.org.config || {},
    loc?.ws.config || {},
    loc?.entry.config || {},
  );
}

/**
 * Gabungkan config baru (shallow merge, nilai baru menang) ke grup
 * terdaftar. Nilai null MENGHAPUS key dari overlay (kembali ke basis
 * groups.json). Return config efektif; null bila grup belum terdaftar
 * atau config bukan objek.
 */
export function updateGroupConfig(groupId, config) {
  const loc = findGroupLocation(groupId);
  if (!loc || config === null || typeof config !== 'object') return null;
  for (const [k, v] of Object.entries(config)) {
    if (v === null) delete loc.entry.config[k];
    else loc.entry.config[k] = v;
  }
  save();
  return getGroupConfig(groupId);
}

/**
 * Ringkasan keanggotaan grup untuk ctx.organization — null bila grup
 * berdiri sendiri. Tidak menyentuh groups.json (pure lookup).
 */
export function resolveGroupOrg(groupId) {
  const loc = findGroupLocation(groupId);
  if (!loc) return null;
  return {
    orgId: loc.org.id,
    orgNama: loc.org.nama,
    workspaceId: loc.ws.id,
    workspaceNama: loc.ws.nama,
  };
}

/** Semua organisasi urut waktu dibuat — untuk .org daftar. */
export function listOrganizations() {
  return Object.values(db).sort((a, b) => a.createdAt - b.createdAt);
}

/** Semua JID grup yang terdaftar di workspace organisasi mana pun. */
export function listOrganizationGroupIds() {
  const ids = [];
  for (const org of Object.values(db)) {
    for (const ws of Object.values(org.workspaces || {})) {
      ids.push(...Object.keys(ws.groups || {}));
    }
  }
  return [...new Set(ids)];
}

/**
 * Cari organisasi by id (boleh tanpa prefiks `org-`) atau nama persis
 * (case-insensitive). Null bila tidak ada.
 */
export function findOrganization(idOrNama) {
  const q = String(idOrNama || '').trim().toLowerCase();
  if (!q) return null;
  for (const org of Object.values(db)) {
    if (org.id === q || org.id === `org-${q}` || org.nama.toLowerCase() === q) {
      return org;
    }
  }
  return null;
}

/**
 * Cari workspace lintas organisasi by id (boleh tanpa prefiks `ws-`)
 * atau nama persis. Return { org, ws } — ws id unik global, jadi hasil
 * selalu tunggal. Null bila tidak ada.
 */
export function findWorkspace(idOrNama) {
  const q = String(idOrNama || '').trim().toLowerCase();
  if (!q) return null;
  for (const org of Object.values(db)) {
    for (const ws of Object.values(org.workspaces || {})) {
      if (ws.id === q || ws.id === `ws-${q}` || ws.nama.toLowerCase() === q) {
        return { org, ws };
      }
    }
  }
  return null;
}

/** Lepaskan grup dari workspace-nya. Return true bila memang terdaftar. */
export function removeGroup(groupId) {
  const loc = findGroupLocation(groupId);
  if (!loc) return false;
  delete loc.ws.groups[groupId];
  save();
  return true;
}

/**
 * Pindahkan grup ke workspace lain DALAM organisasi yang sama (config
 * entry ikut — overlay tidak hilang). Return { org, from, to }; null
 * bila grup/ws tidak valid, lintas organisasi, atau ws tujuan sama.
 */
export function moveGroup(groupId, targetWorkspaceId) {
  const loc = findGroupLocation(groupId);
  if (!loc) return null;
  if (targetWorkspaceId === loc.ws.id) return null;
  const targetWs = (loc.org.workspaces || {})[targetWorkspaceId];
  if (!targetWs) return null;

  const entry = loc.ws.groups[groupId];
  delete loc.ws.groups[groupId];
  targetWs.groups[groupId] = entry;
  save();
  return { org: loc.org, from: loc.ws, to: targetWs };
}

/**
 * Config tingkat ORGANISASI — berlaku untuk semua grup di org itu
 * (kecuali ditimpa workspace/grup). Nilai null menghapus key.
 * Return salinan config org; null bila org tidak dikenal.
 */
export function updateOrgConfig(orgId, config) {
  const org = db[orgId];
  if (!org || config === null || typeof config !== 'object') return null;
  org.config = org.config || {};
  for (const [k, v] of Object.entries(config)) {
    if (v === null) delete org.config[k];
    else org.config[k] = v;
  }
  save();
  return { ...org.config };
}

/**
 * Config tingkat WORKSPACE — berlaku untuk semua grup di workspace itu
 * (menimpa org, ditimpa grup). Nilai null menghapus key.
 * Return salinan config ws; null bila workspace tidak dikenal.
 */
export function updateWorkspaceConfig(workspaceId, config) {
  for (const org of Object.values(db)) {
    const ws = (org.workspaces || {})[workspaceId];
    if (!ws) continue;
    ws.config = ws.config || {};
    for (const [k, v] of Object.entries(config)) {
      if (v === null) delete ws.config[k];
      else ws.config[k] = v;
    }
    save();
    return { ...ws.config };
  }
  return null;
}

/**
 * Peran akun dalam satu organisasi: 'owner' | 'ws-admin' | null.
 * JID dinormalisasi ke PN — owner tersimpan sebagai digit LID (data lama)
 * tidak akan cocok (fail-closed); perbaiki via `.org owner <org> <nomor>`.
 */
export function roleInOrganization(jid, orgId) {
  const org = db[orgId];
  if (!org || !jid) return null;
  const pnJid = pn(jid);
  if (org.owner === pnJid) return 'owner';
  for (const ws of Object.values(org.workspaces || {})) {
    if (ws.admin === pnJid) return 'ws-admin';
  }
  return null;
}

/** Admin dari workspace TERTENTU — bukan sekadar admin di org manapun. */
export function isWorkspaceAdmin(jid, workspaceId) {
  if (!jid) return false;
  const pnJid = pn(jid);
  for (const org of Object.values(db)) {
    const ws = (org.workspaces || {})[workspaceId];
    if (ws && ws.admin === pnJid) return true;
  }
  return false;
}

/**
 * Transfer kepemilikan organisasi (sekaligus repair data owner lama yang
 * tersimpan sebagai digit LID). Return org terbaru; null bila tidak ada.
 */
export function updateOrgOwner(orgId, jid) {
  const org = db[orgId];
  if (!org || !jid) return null;
  org.owner = pn(jid);
  save();
  return { ...org };
}

/**
 * Jam tenang berjenjang (quietStart/quietEnd jam WIB dari config efektif).
 * `now` bisa disuntik untuk test. Rentang boleh melewati tengah malam
 * (22 → 6); start == end dianggap mati.
 */
export function isQuietHours(groupId, now = Date.now()) {
  const cfg = getGroupConfig(groupId);
  const { quietStart, quietEnd } = cfg;
  if (
    quietStart == null || quietEnd == null ||
    quietStart === quietEnd ||
    quietStart < 0 || quietStart > 23 || quietEnd < 0 || quietEnd > 23
  ) {
    return false;
  }
  const hour = new Date(now + 7 * 3600_000).getUTCHours();
  return quietStart < quietEnd
    ? hour >= quietStart && hour < quietEnd
    : hour >= quietStart || hour < quietEnd;
}
