// Test Entry Security (M8) — join approval, verifikasi, anti-raid,
// join cooldown, new member restriction, audit kejadian join.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { importWithTestData } from '../helper.js';

const { 'subscription-plan': plan, subscription, groups, incidents, 'entry-security': entry } =
  await importWithTestData([
    'src/lib/subscription-plan.js',
    'src/lib/subscription.js',
    'src/lib/groups.js',
    'src/lib/organization.js',
    'src/lib/incidents.js',
    'src/lib/entry-security.js',
  ]);

function aktifkan(chat) {
  const sub = subscription.createSubscription({
    subjectType: 'group',
    subjectId: chat,
    planId: 'group_monthly',
  });
  subscription.activateSubscription(sub.id);
}

test('policy defaults aman, isolasi per grup, validasi input liar', () => {
  const chat = 'g-entry-pol@g.us';
  const other = 'g-entry-pol-lain@g.us';
  const p = entry.entryPolicy(chat);
  assert.equal(p.joinApproval, false);
  assert.equal(p.verification, false);
  assert.equal(p.newMemberRestrictMs, 0);
  assert.equal(p.antiRaid.enabled, false);
  assert.equal(p.antiRaid.action, 'alert');

  groups.setEntrySecurity(chat, {
    verification: true,
    newMemberRestrictMs: 5000,
    antiRaid: { enabled: true, threshold: 3, windowMs: 60_000, action: 'hack' },
  });
  const q = entry.entryPolicy(chat);
  assert.equal(q.verification, true);
  assert.equal(q.antiRaid.threshold, 3);
  assert.equal(q.antiRaid.action, 'alert'); // nilai liar → alert
  assert.equal(entry.entryPolicy(other).verification, false); // isolasi

  // backup mencakup entrySecurity & input liar tidak crash
  const backup = groups.exportGroupBackup(chat);
  assert.equal(backup.config.entrySecurity.verification, true);
  const restored = groups.importGroupBackup(other, {
    config: { entrySecurity: { verification: true, antiRaid: { threshold: 9999 } } },
  });
  assert.equal(restored.entrySecurity.verification, true);
  assert.equal(restored.entrySecurity.antiRaid.threshold, 100);
});

test('verifikasi member baru & new member restriction fail-closed', () => {
  const chat = 'g-entry-ver@g.us';
  aktifkan(chat);
  groups.setEntrySecurity(chat, {
    verification: true,
    verifyGraceMs: 60_000,
  });
  const now = 1_700_000_000_000;
  const jid = 'baru@s.whatsapp.net';
  const res = entry.registerJoin(chat, jid, { now });
  assert.equal(res.flags.includes('lid_only'), false);
  assert.equal(entry.isNewMemberRestricted(chat, jid, now + 1000), true);
  assert.equal(entry.memberStatus(chat, jid, now).member.verified, false);

  entry.verifyMember(chat, jid, { by: 'admin@s.whatsapp.net', now: now + 2000 });
  assert.equal(entry.isNewMemberRestricted(chat, jid, now + 3000), false);

  // tanpa verify, grace habis → tidak lagi dibatasi
  const jid2 = 'baru2@s.whatsapp.net';
  entry.registerJoin(chat, jid2, { now });
  assert.equal(entry.isNewMemberRestricted(chat, jid2, now + 59_000), true);
  assert.equal(entry.isNewMemberRestricted(chat, jid2, now + 61_000), false);

  // grup free → tidak pernah dibatasi (fail-closed tanpa entitlement)
  const freeChat = 'g-entry-free@g.us';
  entry.registerJoin(freeChat, jid, { now });
  assert.equal(entry.isNewMemberRestricted(freeChat, jid, now + 1000), false);

  const verified = incidents.listIncidents(10).find((i) => i.type === 'verify');
  assert.equal(verified.actor, 'admin@s.whatsapp.net');
  assert.equal(verified.target, jid);
});

test('new member restriction manual (tanpa verifikasi) dan kebocoran grup lain', () => {
  const chat = 'g-entry-res@g.us';
  const other = 'g-entry-res-lain@g.us';
  aktifkan(chat);
  aktifkan(other);
  groups.setEntrySecurity(chat, { newMemberRestrictMs: 30_000 });
  const now = 1_700_000_000_000;
  const jid = 'restricted@s.whatsapp.net';
  entry.registerJoin(chat, jid, { now });
  assert.equal(entry.isNewMemberRestricted(chat, jid, now + 1000), true);
  assert.equal(entry.isNewMemberRestricted(other, jid, now + 1000), false);
  assert.equal(entry.isNewMemberRestricted(chat, jid, now + 31_000), false);
});

test('anti-raid: lonjakan join memicu flag burst & keputusan kick', () => {
  const chat = 'g-entry-raid@g.us';
  aktifkan(chat);
  groups.setEntrySecurity(chat, {
    antiRaid: { enabled: true, threshold: 3, windowMs: 60_000, action: 'kick' },
  });
  const now = 1_700_000_000_000;
  const a = entry.registerJoin(chat, 'raid1@s.whatsapp.net', { now });
  const b = entry.registerJoin(chat, 'raid2@s.whatsapp.net', { now: now + 1000 });
  const c = entry.registerJoin(chat, 'raid3@s.whatsapp.net', { now: now + 2000 });
  assert.equal(a.burst, false);
  assert.equal(b.burst, false);
  assert.equal(c.burst, true);
  assert.equal(c.shouldKick, true);
  assert.equal(c.flags.includes('raid_burst'), true);

  const raidInc = incidents.incidentsByChat(chat, { limit: 20 }).filter((i) => i.type === 'join_raid');
  assert.equal(raidInc.length, 1);
  assert.match(raidInc[0].detail, /3\/3/);

  // join di luar window tidak dihitung burst
  const d = entry.registerJoin(chat, 'raid4@s.whatsapp.net', { now: now + 120_000 });
  assert.equal(d.burst, false);
});

test('join cooldown: keluar lalu masuk lagi dalam window → flag & aksi sesuai policy', () => {
  const chat = 'g-entry-cool@g.us';
  aktifkan(chat);
  groups.setEntrySecurity(chat, { joinCooldownMs: 300_000, cooldownAction: 'kick' });
  const now = 1_700_000_000_000;
  const jid = 'bolak@s.whatsapp.net';
  entry.registerJoin(chat, jid, { now });
  entry.registerLeave(chat, jid, { now: now + 10_000 });
  const back = entry.registerJoin(chat, jid, { now: now + 20_000 });
  assert.equal(back.cooldown, true);
  assert.equal(back.shouldKick, true);
  assert.equal(back.flags.includes('cooldown_rejoin'), true);
  assert.ok(incidents.incidentsByChat(chat, { limit: 20 }).some((i) => i.type === 'join_cooldown'));

  // setelah window lewat tidak dianggap cooldown
  entry.registerLeave(chat, jid, { now: now + 30_000 });
  const late = entry.registerJoin(chat, jid, { now: now + 500_000 });
  assert.equal(late.cooldown, false);
});

test('processJoinEvent: fail-closed saat bukan grup premium/organisasi', async () => {
  const time = 1_700_000_000_000;
  const free = await entry.processJoinEvent({}, {
    chat: 'g-entry-free2@g.us',
    jids: ['x@s.whatsapp.net'],
    action: 'add',
    now: time,
  });
  assert.equal(free, null);
  assert.equal(entry.listPending('g-entry-free2@g.us').length, 0);
});

test('processJoinEvent: anti-raid kick hanya jika bot admin, outcome tercatat', async () => {
  const chat = 'g-entry-proc@g.us';
  aktifkan(chat);
  groups.setEntrySecurity(chat, {
    antiRaid: { enabled: true, threshold: 2, windowMs: 60_000, action: 'kick' },
  });
  const now = 1_700_000_000_000;

  // bot bukan admin → tidak ada panggilan API, insiden failed
  const calls = [];
  const sock = {
    groupParticipantsUpdate: async (...a) => calls.push(a),
  };
  await entry.processJoinEvent(sock, {
    chat, jids: ['p1@s.whatsapp.net'], action: 'add', botIsAdmin: false, now,
  });
  await entry.processJoinEvent(sock, {
    chat, jids: ['p2@s.whatsapp.net'], action: 'add', botIsAdmin: false, now: now + 1000,
  });
  assert.equal(calls.length, 0);
  assert.ok(
    incidents.incidentsByChat(chat, { limit: 30 }).some(
      (i) => i.type === 'join_raid' && i.result === 'failed' && /bukan admin/.test(i.detail),
    ),
  );

  // bot admin → API dipanggil dan sukses tercatat
  const chat2 = 'g-entry-proc2@g.us';
  aktifkan(chat2);
  groups.setEntrySecurity(chat2, {
    antiRaid: { enabled: true, threshold: 2, windowMs: 60_000, action: 'kick' },
  });
  const sockOk = { groupParticipantsUpdate: async (...a) => calls.push(a) };
  await entry.processJoinEvent(sockOk, {
    chat: chat2, jids: ['q1@s.whatsapp.net'], action: 'add', botIsAdmin: true, now,
  });
  await entry.processJoinEvent(sockOk, {
    chat: chat2, jids: ['q2@s.whatsapp.net'], action: 'add', botIsAdmin: true, now: now + 1000,
  });
  assert.equal(calls.length, 1);
  assert.deepEqual(calls[0], [chat2, ['q2@s.whatsapp.net'], 'remove']);
  assert.ok(
    incidents.incidentsByChat(chat2, { limit: 30 }).some(
      (i) => i.type === 'join_raid' && i.result === 'ok',
    ),
  );

  // API gagal → insiden failed, tidak throw
  const chat3 = 'g-entry-proc3@g.us';
  aktifkan(chat3);
  groups.setEntrySecurity(chat3, {
    antiRaid: { enabled: true, threshold: 2, windowMs: 60_000, action: 'kick' },
  });
  const sockFail = { groupParticipantsUpdate: async () => { throw new Error('forbidden'); } };
  await entry.processJoinEvent(sockFail, {
    chat: chat3, jids: ['r1@s.whatsapp.net'], action: 'add', botIsAdmin: true, now,
  });
  await entry.processJoinEvent(sockFail, {
    chat: chat3, jids: ['r2@s.whatsapp.net'], action: 'add', botIsAdmin: true, now: now + 1000,
  });
  assert.ok(
    incidents.incidentsByChat(chat3, { limit: 30 }).some(
      (i) => i.type === 'join_raid' && i.result === 'failed' && /forbidden/.test(i.detail),
    ),
  );
});

test('join request event & API approval: sukses/gagal tercatat, tidak throw', async () => {
  const chat = 'g-entry-req@g.us';
  aktifkan(chat);
  const now = 1_700_000_000_000;
  const ev = {
    id: chat,
    participant: 'req@s.whatsapp.net',
    participantPn: '628123@s.whatsapp.net',
    author: '628999@s.whatsapp.net',
    method: 'invite_link',
    action: 'created',
  };
  const res = entry.handleJoinRequest(ev, now);
  assert.equal(res.action, 'created');
  assert.equal(entry.listPending(chat).length, 1);
  assert.equal(entry.listPending(chat)[0].jid, '628123@s.whatsapp.net');
  entry.handleJoinRequest({ ...ev, action: 'revoked' }, now + 1000);
  assert.equal(entry.listPending(chat).length, 0);

  // nonaktif → null
  assert.equal(entry.handleJoinRequest({ ...ev, id: 'g-free-req@g.us' }, now), null);

  const reqJid = '628555@s.whatsapp.net';
  entry.handleJoinRequest({ ...ev, participant: reqJid, participantPn: reqJid }, now);
  const okSock = {
    groupRequestParticipantsList: async () => [{ jid: reqJid, t: now }],
    groupRequestParticipantsUpdate: async () => [{ jid: reqJid, status: '200' }],
  };
  const list = await entry.fetchPendingRequests(okSock, chat);
  assert.equal(list.ok, true);
  assert.equal(list.requests[0].jid, reqJid);

  const approved = await entry.decideJoinRequests(okSock, chat, [reqJid], 'approve', {
    by: 'admin@s.whatsapp.net',
  });
  assert.equal(approved.ok, true);
  assert.equal(approved.results[0].status, '200');
  assert.equal(entry.listPending(chat).length, 0);
  const inc = incidents.incidentsByChat(chat, { limit: 30 }).find((i) => i.type === 'join_approve');
  assert.equal(inc.result, 'ok');
  assert.equal(inc.actor, 'admin@s.whatsapp.net');

  // partial failure dicatat result failed
  const failSock = {
    groupRequestParticipantsUpdate: async () => [{ jid: reqJid, status: '403' }],
  };
  const partial = await entry.decideJoinRequests(failSock, chat, [reqJid], 'reject');
  assert.equal(partial.ok, true);
  assert.equal(
    incidents.incidentsByChat(chat, { limit: 30 }).find((i) => i.type === 'join_reject').result,
    'failed',
  );

  // API throw → { ok:false } + incident failed
  const throwSock = {
    groupRequestParticipantsUpdate: async () => { throw new Error('not-authorized'); },
    groupRequestParticipantsList: async () => { throw new Error('not-authorized'); },
  };
  const rejected = await entry.decideJoinRequests(throwSock, chat, [reqJid], 'approve');
  assert.equal(rejected.ok, false);
  assert.match(rejected.error, /not-authorized/);
  assert.equal((await entry.fetchPendingRequests(throwSock, chat)).ok, false);
});

test('setJoinApprovalMode: panggil API, sukses & gagal tercatat', async () => {
  const chat = 'g-entry-approval@g.us';
  aktifkan(chat);
  const seen = [];
  const okSock = { groupJoinApprovalMode: async (j, mode) => seen.push([j, mode]) };
  const ok = await entry.setJoinApprovalMode(okSock, chat, true, { by: 'admin@s' });
  assert.equal(ok.ok, true);
  assert.deepEqual(seen, [[chat, 'on']]);
  assert.equal(
    incidents.incidentsByChat(chat, { limit: 10 }).find((i) => i.type === 'join_approval').result,
    'ok',
  );

  const badSock = { groupJoinApprovalMode: async () => { throw new Error('forbidden'); } };
  const bad = await entry.setJoinApprovalMode(badSock, chat, false, { by: 'admin@s' });
  assert.equal(bad.ok, false);
  assert.match(bad.error, /forbidden/);
  const failed = incidents.incidentsByChat(chat, { limit: 10 }).filter((i) => i.type === 'join_approval')[0];
  assert.equal(failed.result, 'failed');
});

test('sweep entry security: prune log lama, pending lama, member left lama', async () => {
  const chat = 'g-entry-sweep@g.us';
  aktifkan(chat);
  groups.setEntrySecurity(chat, {
    antiRaid: { enabled: true, threshold: 2, windowMs: 86_400_000, action: 'alert' },
  });
  const now = 1_700_000_000_000;
  entry.registerJoin(chat, 'old@s.whatsapp.net', { now });
  entry.registerLeave(chat, 'old@s.whatsapp.net', { now: now + 1000 });
  entry.handleJoinRequest(
    { id: chat, participant: 'p-old@s.whatsapp.net', action: 'created' },
    now,
  );
  const jauh = now + 8 * 86_400_000;
  assert.equal(entry.sweepEntrySecurity(jauh), true);
  assert.equal(entry.listPending(chat).length, 0);
  assert.equal(entry.memberStatus(chat, 'old@s.whatsapp.net', jauh).member, null);

  // log lama sudah dibuang → join baru bukan burst (threshold 2, window 1 hari)
  const fresh = entry.registerJoin(chat, 'fresh@s.whatsapp.net', { now: jauh });
  assert.equal(fresh.burst, false);
});
