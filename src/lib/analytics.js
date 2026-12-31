// Analitik & monitoring grup (Phase 7) — laporan keamanan dari insiden,
// warning, mute, dan ban internal. Tidak menyimpan data baru; membaca
// sumber yang sudah ada (incidents.json + guardian.json) supaya angka
// selalu konsisten dengan audit.

import { incidentsByChat } from './incidents.js';
import {
  guardianActive,
  guardianPolicy,
  listMutes,
  listGroupBans,
  warningLeaderboard,
  warningCount,
} from './guardian.js';

const DAY = 86_400_000;

/** Skor risiko sederhana 0-100 dari warning aktif (20 per warning). */
export function riskScore(activeWarnings) {
  return Math.min(100, Math.max(0, activeWarnings * 20));
}

/**
 * Laporan keamanan grup dalam window tertentu (default 7 hari).
 * @param {string} chat
 * @param {number} [now]
 * @param {number} [days]
 */
export function securityReport(chat, now = Date.now(), days = 7) {
  const since = now - days * DAY;
  const list = incidentsByChat(chat, { since, limit: 500 });
  const byType = {};
  for (const inc of list) byType[inc.type] = (byType[inc.type] || 0) + 1;

  const warnings = warningLeaderboard(chat, now, 50);
  const activeWarnings = warnings.reduce((sum, w) => sum + w.count, 0);
  const riskMembers = warnings.slice(0, 5).map((w) => ({
    jid: w.jid,
    warnings: w.count,
    risk: riskScore(w.count),
  }));

  return {
    active: guardianActive(chat),
    policy: guardianPolicy(chat),
    windowDays: days,
    incidents: list.length,
    byType,
    deleted: list.filter((i) => ['antilink', 'antilink_strict', 'antispam', 'antiflood', 'content'].includes(i.type)).length,
    warningsGiven: (byType.warn || 0),
    kicks: (byType.kick || 0),
    activeWarnings,
    mutes: listMutes(chat, now).length,
    bans: listGroupBans(chat).length,
    riskMembers,
    protectionActive: guardianActive(chat) && Boolean(
      guardianPolicy(chat).antilink ||
      guardianPolicy(chat).antilinkStrict ||
      guardianPolicy(chat).antispam ||
      guardianPolicy(chat).antiflood ||
      Object.keys(guardianPolicy(chat).mediaControl).length,
    ),
  };
}

/** Statistik satu member untuk .memberstats. */
export function memberReport(chat, target, now = Date.now()) {
  const activeWarnings = warningCount(chat, target, now);
  return {
    warnings: activeWarnings,
    risk: riskScore(activeWarnings),
  };
}
