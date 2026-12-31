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
    deleted: list.filter((i) => [
      'antilink', 'antilink_strict', 'antispam', 'antispam_ring',
      'antispam_pola', 'antiflood', 'content',
    ].includes(i.type)).length,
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
  'bot_demoted', 'bot_removed', 'bot_promoted', 'center',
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

// ---- Admin Activity Audit (M14) ----

// Actor sistem/bot/tanpa identitas — bukan admin manusia, dipisah dari audit.
const SYSTEM_ACTORS = new Set(['guardian', 'risk_engine', 'system', '-']);

/**
 * Audit aktivitas admin: agregasi insiden per actor manusia dalam
 * window hari. Actor sistem (guardian/risk_engine/system) dihitung
 * terpisah sebagai aksi otomatis. Sumber: incidents.json — tidak ada
 * data baru.
 *
 * @param {string} chat
 * @param {{ days?: number, now?: number, limit?: number }} [opts]
 */
export function adminAudit(chat, { days = 7, now = Date.now(), limit = 10 } = {}) {
  const n = Math.min(Math.max(1, Math.floor(Number(days) || 7)), 90);
  const since = now - n * DAY;
  const list = incidentsByChat(chat, { since, limit: 500 });
  const byActor = new Map();
  let systemActions = 0;
  for (const inc of list) {
    if (SYSTEM_ACTORS.has(inc.actor)) {
      systemActions++;
      continue;
    }
    let row = byActor.get(inc.actor);
    if (!row) {
      row = { actor: inc.actor, total: 0, types: {}, lastAt: 0 };
      byActor.set(inc.actor, row);
    }
    row.total++;
    row.types[inc.type] = (row.types[inc.type] || 0) + 1;
    if (inc.at > row.lastAt) row.lastAt = inc.at;
  }
  const admins = [...byActor.values()]
    .sort((a, b) => b.total - a.total || b.lastAt - a.lastAt)
    .slice(0, Math.min(Math.max(1, Number(limit) || 10), 50))
    .map((row) => ({
      ...row,
      topTypes: Object.entries(row.types)
        // deterministik: skor turun, lalu nama type naik (urutan insert
        // insiden bisa terbalik karena list newest-first).
        .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
        .slice(0, 3)
        .map(([type, count]) => ({ type, count })),
    }));
  return { windowDays: n, since, admins, systemActions };
}

// ---- Group Health Score (M13) ----

const HEALTH_WEIGHT = { proteksi: 30, stabilitas: 25, moderasi: 25, risiko: 20 };

const HEALTH_TIP = {
  proteksi: 'Jalankan .policy apply community-standard atau nyalakan antilink/antispam/antiflood',
  stabilitas: 'Member keluar lebih banyak dari yang masuk — cek .analytics trend',
  moderasi: 'Insiden moderasi tinggi — tinjau .topwarn dan .modlog',
  risiko: 'Ada member dengan warning menumpuk — review lewat .topwarn',
};

/**
 * Skor kesehatan grup 0-100 — faktor terbobot: proteksi (30), stabilitas
 * member (25), beban moderasi (25), konsentrasi risiko (20). score null
 * bila grup belum punya data tercatat sama sekali — tidak mengarang
 * historis.
 *
 * @param {string} chat
 * @param {{ days?: number, now?: number }} [opts]
 */
export function healthScore(chat, { days = 7, now = Date.now() } = {}) {
  const sum = analyticsSummary(chat, { days, now });
  if (!sum.trackingSince) {
    return {
      score: null,
      level: null,
      windowDays: days,
      trackingSince: null,
      active: guardianActive(chat),
      factors: {},
    };
  }

  const policy = guardianPolicy(chat);
  const mod = moderationTotals(sum.byType);

  // 1. Proteksi — berapa dari 5 proteksi standar yang menyala.
  const checks = [
    policy.antilink || policy.antilinkStrict,
    policy.antispam,
    policy.antiflood,
    Object.keys(policy.mediaControl || {}).length > 0,
    Boolean(policy.smartModeration?.enabled),
  ];
  const passed = checks.filter(Boolean).length;
  const proteksi = {
    score: Math.round((passed / checks.length) * 100),
    detail: `${passed}/${checks.length} proteksi aktif`,
  };

  // 2. Stabilitas member — rasio join vs leave dalam window.
  const total = sum.joins + sum.leaves;
  const net = sum.netMembers;
  const stabilitas = total === 0
    ? { score: 100, detail: 'tanpa pergerakan member' }
    : {
        score: Math.round((net / total + 1) * 50),
        detail: `+${sum.joins} join / -${sum.leaves} keluar (net ${net >= 0 ? '+' : ''}${net})`,
      };

  // 3. Beban moderasi — insiden penegakan per 100 pesan.
  const rate = sum.messages > 0 ? (mod.total / sum.messages) * 100 : 0;
  const moderasi = {
    score: sum.messages === 0 ? 100 : Math.max(0, Math.round(100 - rate * 10)),
    detail: `${Math.round(rate * 10) / 10} insiden moderasi / 100 pesan`,
  };

  // 4. Konsentrasi risiko — member dengan warning aktif menumpuk.
  const board = warningLeaderboard(chat, now, 50);
  const high = board.filter((w) => w.count >= 3).length;
  const mid = board.filter((w) => w.count === 2).length;
  const risiko = {
    score: Math.max(0, 100 - high * 20 - mid * 8),
    detail: high || mid ? `${high} risiko tinggi · ${mid} sedang` : 'bersih',
  };

  const factors = { proteksi, stabilitas, moderasi, risiko };
  const score = Math.round(
    (proteksi.score * HEALTH_WEIGHT.proteksi +
      stabilitas.score * HEALTH_WEIGHT.stabilitas +
      moderasi.score * HEALTH_WEIGHT.moderasi +
      risiko.score * HEALTH_WEIGHT.risiko) / 100,
  );
  const level = score >= 75 ? 'sehat' : score >= 50 ? 'perlu perhatian' : 'kritis';
  return {
    score,
    level,
    windowDays: days,
    trackingSince: sum.trackingSince,
    active: guardianActive(chat),
    factors,
  };
}

/** Saran perbaikan — faktor dengan skor di bawah 60, terburuk dulu. */
export function healthSuggestions(factors) {
  return Object.entries(factors || {})
    .filter(([, f]) => f && f.score < 60)
    .sort((a, b) => a[1].score - b[1].score)
    .map(([key, f]) => `${HEALTH_TIP[key] || key} (skor ${f.score})`);
}
