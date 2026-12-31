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
import {
  analyticsSummary,
  dailySeries,
  ANALYTICS_RETENTION_DAYS,
} from './analytics-store.js';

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

function percentChange(cur, prev) {
  if (prev == null) return null;
  if (prev === 0) return cur === 0 ? 0 : null;
  return Math.round(((cur - prev) / prev) * 100);
}

// Tipe insiden informasional/administratif — bukan aksi penegakan.
const INFO_INCIDENTS = new Set([
  'join', 'join_request', 'join_approve', 'join_reject', 'join_approval',
  'verify', 'unverify', 'policy', 'config', 'automation',
  'join_cooldown', 'unwarn', 'gunban', 'risk_flag',
  'bot_demoted', 'bot_removed', 'bot_promoted',
]);

function moderationTotals(byType) {
  let total = 0;
  const types = {};
  for (const [type, count] of Object.entries(byType || {})) {
    if (INFO_INCIDENTS.has(type)) continue;
    total += count;
    types[type] = count;
  }
  return { total, types };
}

/**
 * Insight analitik lanjutan — dari agregat harian M10 (bukan data insiden
 * yang terpotong cap FIFO) + daftar risiko dari guardian. `previous` dan
 * `deltas` null bila periode pembanding belum pernah tercatat.
 */
export function analyticsOverview(chat, { days = 7, now = Date.now() } = {}) {
  const sum = analyticsSummary(chat, { days, now });
  const warnings = warningLeaderboard(chat, now, 5);
  const peakHours = Object.entries(sum.hours)
    .map(([h, count]) => ({ hour: Number(h), count }))
    .filter((x) => x.count > 0)
    .sort((a, b) => b.count - a.count || a.hour - b.hour)
    .slice(0, 3);
  const mod = moderationTotals(sum.byType);
  const prevMod = sum.previous ? moderationTotals(sum.previous.byType) : null;
  return {
    ...sum,
    active: guardianActive(chat),
    retentionDays: ANALYTICS_RETENTION_DAYS,
    moderationIncidents: mod.total,
    moderationByType: mod.types,
    ratePer100: sum.messages > 0
      ? Math.round((mod.total / sum.messages) * 10000) / 100
      : null,
    peakHours,
    riskMembers: warnings.map((w) => ({
      jid: w.jid,
      warnings: w.count,
      risk: riskScore(w.count),
    })),
    deltas: sum.previous
      ? {
          messages: percentChange(sum.messages, sum.previous.messages),
          commands: percentChange(sum.commands, sum.previous.commands),
          joins: percentChange(sum.joins, sum.previous.joins),
          incidents: percentChange(mod.total, prevMod?.total ?? 0),
        }
      : null,
  };
}

/** Deret harian untuk .analytics trend — hanya hari yang sudah tercatat. */
export function analyticsTrend(chat, { days = 14, now = Date.now() } = {}) {
  return dailySeries(chat, { days, now });
}
