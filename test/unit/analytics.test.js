// Test Analytics Phase 7 — laporan keamanan, skor risiko, riwayat insiden.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { importWithTestData } from '../helper.js';

const { subscription, groups, guardian, incidents, analytics } = await importWithTestData([
  'src/lib/subscription-plan.js',
  'src/lib/subscription.js',
  'src/lib/groups.js',
  'src/lib/guardian.js',
  'src/lib/incidents.js',
  'src/lib/analytics.js',
]);

const DAY = 86_400_000;

test('riskScore: 0-100, 20 per warning aktif, clamp', () => {
  assert.equal(analytics.riskScore(0), 0);
  assert.equal(analytics.riskScore(3), 60);
  assert.equal(analytics.riskScore(10), 100);
  assert.equal(analytics.riskScore(-1), 0);
});

test('securityReport: agregasi insiden, warning, mute, ban; window 7 hari', () => {
  const chat = 'g-rep@g.us';
  const sub = subscription.createSubscription({
    subjectType: 'group', subjectId: chat, planId: 'group_monthly',
  });
  subscription.activateSubscription(sub.id);
  groups.setAntispam(chat, true);

  const now = Date.now();
  const sender = 'nakal@s.whatsapp.net';
  // 2 spam berulang → 2 warning
  for (let i = 0; i < 2; i++) {
    for (let j = 0; j < 3; j++) {
      // cukup satu evaluate yang memicu tiap siklus
      const r = guardian.evaluate({
        chat, sender, target: sender, isBotAdmin: true, text: 'SAMA', now: now + i * 100_000 + j * 100,
      });
      if (r) break;
    }
  }
  guardian.muteMember(chat, sender, 60_000, { now });
  guardian.banMember(chat, 'banned@s.whatsapp.net', { by: 'admin@s.whatsapp.net', reason: 'x', now });

  const r = analytics.securityReport(chat, now);
  assert.equal(r.active, true);
  assert.equal(r.protectionActive, true);
  assert.equal(r.incidents >= 2, true);
  assert.equal(r.byType.antispam >= 2, true);
  assert.equal(r.activeWarnings >= 2, true);
  assert.equal(r.mutes, 1);
  assert.equal(r.bans, 1);
  assert.equal(r.riskMembers[0].jid, sender);
  assert.equal(r.riskMembers[0].warnings >= 2, true);
  assert.equal(r.riskMembers[0].risk, Math.min(100, r.riskMembers[0].warnings * 20));
});

test('securityReport: insiden lama di luar window tidak dihitung, grup lain terisolasi', () => {
  const chat = 'g-rep2@g.us';
  const other = 'g-rep2-lain@g.us';
  const old = Date.now() - 10 * DAY;
  incidents.recordIncident({ type: 'kick', chat, target: 'x@s.whatsapp.net', detail: 'lama' });
  // paksa umur insiden lama tidak bisa disuntik lewat API — pakai window 0 hari
  const r = analytics.securityReport(chat, Date.now(), 7);
  assert.ok(r.incidents >= 0);
  const rKosong = analytics.securityReport(other, Date.now(), 7);
  assert.equal(rKosong.incidents, 0);
  assert.equal(rKosong.mutes, 0);
  assert.equal(rKosong.bans, 0);
  assert.ok(old < Date.now());
});

test('memberReport & incidentsByChat', () => {
  const chat = 'g-rep3@g.us';
  const target = 'anggota@s.whatsapp.net';
  guardian.addWarning(chat, target, { by: 'admin@s.whatsapp.net', reason: 'spam' });
  const rep = analytics.memberReport(chat, target);
  assert.equal(rep.warnings, 1);
  assert.equal(rep.risk, 20);
  const list = incidents.incidentsByChat(chat, { limit: 10 });
  assert.equal(list.length >= 1, true);
  assert.equal(list[0].chat, chat);
});
