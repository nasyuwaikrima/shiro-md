// Test Admin Activity Audit (M14) — agregasi insiden per actor manusia,
// pemisahan aksi sistem, window hari, dan limit peringkat.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { importWithTestData } from '../helper.js';

const { incidents, analytics } = await importWithTestData([
  'src/lib/incidents.js',
  'src/lib/analytics.js',
]);

const DAY = 86_400_000;
const NOW = Date.UTC(2026, 11, 31, 10, 0, 0);

const ADMIN_A = '628111@s.whatsapp.net';
const ADMIN_B = '628222@s.whatsapp.net';

test('adminAudit: agregasi per actor + top types + lastAt', () => {
  const chat = 'g-audit-1@g.us';
  incidents.recordIncident({ type: 'config', chat, actor: ADMIN_A, target: 'setname', detail: 'x' });
  incidents.recordIncident({ type: 'kick', chat, actor: ADMIN_A, target: 'nakal@s.whatsapp.net', detail: 'y' });
  incidents.recordIncident({ type: 'mute', chat, actor: ADMIN_B, target: 'nakal2@s.whatsapp.net', detail: 'z' });

  const a = analytics.adminAudit(chat, { now: NOW });
  assert.equal(a.admins.length, 2);
  // A lebih dulu: 2 aksi vs 1
  assert.equal(a.admins[0].actor, ADMIN_A);
  assert.equal(a.admins[0].total, 2);
  assert.deepEqual(a.admins[0].topTypes, [
    { type: 'config', count: 1 },
    { type: 'kick', count: 1 },
  ]);
  assert.ok(a.admins[0].lastAt > 0);
  assert.equal(a.admins[1].actor, ADMIN_B);
  assert.equal(a.systemActions, 0);
});

test('adminAudit: actor sistem (guardian/risk_engine/-) dipisah, bukan admin', () => {
  const chat = 'g-audit-2@g.us';
  incidents.recordIncident({ type: 'antilink', chat, actor: 'guardian', target: 'x@s.whatsapp.net', detail: 'a' });
  incidents.recordIncident({ type: 'risk_flag', chat, actor: 'risk_engine', target: 'y@s.whatsapp.net', detail: 'b' });
  incidents.recordIncident({ type: 'unban', chat, target: 'z@s.whatsapp.net', detail: 'c' }); // actor '-'
  incidents.recordIncident({ type: 'config', chat, actor: ADMIN_A, target: 't', detail: 'd' });

  const a = analytics.adminAudit(chat, { now: NOW });
  assert.equal(a.systemActions, 3);
  assert.equal(a.admins.length, 1);
  assert.equal(a.admins[0].actor, ADMIN_A);
});

test('adminAudit: window hari dihitung dari now + clamp 1-90', () => {
  const chat = 'g-audit-3@g.us';
  incidents.recordIncident({ type: 'config', chat, actor: ADMIN_A, target: 't', detail: 'x' });
  const a7 = analytics.adminAudit(chat, { days: 7, now: NOW });
  assert.equal(a7.windowDays, 7);
  assert.equal(a7.since, NOW - 7 * DAY);
  assert.equal(a7.admins[0].total, 1);
  // clamp liar: days 999 → 90; negatif → 1 (pola clamp analytics)
  assert.equal(analytics.adminAudit(chat, { days: 999, now: NOW }).windowDays, 90);
  assert.equal(analytics.adminAudit(chat, { days: -3, now: NOW }).windowDays, 1);
  assert.equal(analytics.adminAudit(chat, { days: 'abc', now: NOW }).windowDays, 7);
});

test('adminAudit: limit peringkat + insiden chat lain tidak ikut', () => {
  const chat = 'g-audit-4@g.us';
  const lain = 'g-audit-4-lain@g.us';
  for (let i = 0; i < 5; i++) {
    incidents.recordIncident({ type: 'config', chat, actor: `adm${i}@s.whatsapp.net`, target: 't', detail: 'x' });
  }
  incidents.recordIncident({ type: 'kick', chat: lain, actor: ADMIN_A, target: 't', detail: 'y' });

  const a = analytics.adminAudit(chat, { limit: 3 });
  assert.equal(a.admins.length, 3);
  assert.ok(!a.admins.some((r) => r.actor === ADMIN_B));
  assert.equal(a.systemActions, 0);
});

test('adminAudit: chat kosong → daftar kosong, tanpa error', () => {
  const a = analytics.adminAudit('g-audit-kosong@g.us', { now: NOW });
  assert.deepEqual(a.admins, []);
  assert.equal(a.systemActions, 0);
});
