// Owner Center API (M16) — koleksi data READ-ONLY untuk dashboard.
// Tidak ada fungsi di sini yang menulis/mengubah data; semua menarik
// dari sumber yang sudah ada (connection monitor, queue, groups.json,
// subscriptions.json, incidents.json, agregat analytics).

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { connectionMonitor } from '../core/connection.js';
import { messageQueue } from '../core/message-processing.js';
import { listGroupIds, getGroup, isPremiumGroup, getShiroId } from '../lib/groups.js';
import { guardianStatus } from '../lib/guardian.js';
import { listSubscriptions } from '../lib/subscription.js';
import { listOrders } from '../lib/billing.js';
import { listIncidents } from '../lib/incidents.js';
import { analyticsSummary } from '../lib/analytics-store.js';
import { healthScore } from '../lib/analytics.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../..');

function pkgVersion() {
  try {
    return JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8')).version || null;
  } catch {
    return null;
  }
}

const clamp = (v, min, max, fallback) => {
  const n = Number(v);
  return Number.isFinite(n) ? Math.min(Math.max(min, Math.floor(n)), max) : fallback;
};

export function collectStatus() {
  const mem = process.memoryUsage();
  return {
    version: pkgVersion(),
    node: process.version,
    uptimeSec: Math.round(process.uptime()),
    memoryRssMB: Math.round((mem.rss / 1_000_000) * 10) / 10,
    connection: connectionMonitor.stats(),
    queue: messageQueue.getStats(),
    time: new Date().toISOString(),
  };
}

const MAX_GROUPS = 200;

export function collectGroups() {
  const ids = listGroupIds();
  const groups = ids.slice(0, MAX_GROUPS).map((id) => {
    const g = getGroup(id);
    const st = guardianStatus(id);
    const p = st.policy || {};
    const h = healthScore(id);
    return {
      id,
      shiroId: getShiroId(id),
      tier: g.tier,
      premiumActive: isPremiumGroup(id),
      premiumUntil: g.premiumUntil ?? null,
      protections: {
        antilink: Boolean(p.antilink),
        antilinkStrict: Boolean(p.antilinkStrict),
        antispam: Boolean(p.antispam),
        antiflood: Boolean(p.antiflood),
        mediaControl: Object.keys(p.mediaControl || {}),
        smartModeration: Boolean(p.smartModeration?.enabled),
      },
      quiet: { start: g.quietStart ?? null, end: g.quietEnd ?? null },
      guardian: { active: st.active, mutes: st.mutes, bans: st.bans },
      health: h.score == null ? null : { score: h.score, level: h.level },
    };
  });
  return { count: groups.length, truncated: ids.length > MAX_GROUPS, groups };
}

export function collectSubscriptions() {
  return {
    subscriptions: listSubscriptions(MAX_GROUPS).map((s) => ({
      id: s.id,
      subjectType: s.subjectType,
      subjectId: s.subjectId,
      planId: s.planId,
      status: s.status,
      startsAt: s.startsAt ?? null,
      expiresAt: s.expiresAt ?? null,
      cancelAtPeriodEnd: Boolean(s.cancelAtPeriodEnd),
    })),
    pendingOrders: listOrders({ status: 'pending' }),
  };
}

export function collectIncidents(params = {}) {
  const limit = clamp(params.limit, 1, 100, 30);
  return { limit, incidents: listIncidents(limit) };
}

export function collectAnalytics(params = {}) {
  const days = clamp(params.days, 1, 90, 7);
  const groups = [];
  for (const id of listGroupIds().slice(0, MAX_GROUPS)) {
    const s = analyticsSummary(id, { days });
    if (!s.trackingSince) continue; // belum ada data — tidak dikarang
    groups.push({
      id,
      days,
      from: s.from,
      to: s.to,
      messages: s.messages,
      commands: s.commands,
      joins: s.joins,
      leaves: s.leaves,
      netMembers: s.netMembers,
      incidents: s.incidents,
      activeDays: s.activeDays,
    });
  }
  return { days, count: groups.length, groups };
}
