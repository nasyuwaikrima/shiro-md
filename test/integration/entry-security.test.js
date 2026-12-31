// Integration test M8: event group-participants.update → participants.js
// → entry-security (join log, verifikasi, anti-raid) → incidents.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { importWithTestData } from '../helper.js';

const {
  subscription, groups, incidents, 'entry-security': entry, participants,
} = await importWithTestData([
  'src/lib/subscription-plan.js',
  'src/lib/subscription.js',
  'src/lib/groups.js',
  'src/lib/organization.js',
  'src/lib/incidents.js',
  'src/lib/entry-security.js',
  'src/lib/participants.js',
  'src/config.js',
]);

const GroupParticipants = participants.default;

function aktifkan(chat) {
  const sub = subscription.createSubscription({
    subjectType: 'group',
    subjectId: chat,
    planId: 'group_monthly',
  });
  subscription.activateSubscription(sub.id);
}

function mockConn(extra = {}) {
  const terkirim = [];
  const kicked = [];
  return {
    terkirim,
    kicked,
    user: { id: '628000000000:1@s.whatsapp.net' },
    groupMetadata: async () => ({
      subject: 'Grup Entry',
      joinApprovalMode: false,
      participants: [
        { id: '628000000000@s.whatsapp.net', admin: 'admin' },
        { id: '628777@s.whatsapp.net', admin: 'superadmin' },
      ],
    }),
    profilePictureUrl: async () => {
      throw new Error('tanpa foto');
    },
    sendMessage: async (jid, content, opts) => {
      terkirim.push({ jid, content, opts });
      return { id: 'x' };
    },
    groupParticipantsUpdate: async (jid, targets, action) => {
      kicked.push({ jid, targets, action });
      return targets.map((t) => ({ jid: t, status: '200' }));
    },
    ...extra,
  };
}

test('join event tercatat: member baru restricted sampai verify, welcome tetap terkirim', async () => {
  const chat = '120363800001@g.us';
  aktifkan(chat);
  groups.setEntrySecurity(chat, { verification: true, verifyGraceMs: 60_000 });
  const conn = mockConn();
  const jid = '628123450001@s.whatsapp.net';

  await GroupParticipants(conn, {
    id: chat,
    participants: [{ id: jid, pn: jid }],
    action: 'add',
    author: null,
  });

  assert.equal(conn.terkirim.length, 1); // welcome tetap jalan
  assert.equal(entry.isNewMemberRestricted(chat, jid), true);
  const joinInc = incidents.incidentsByChat(chat, { limit: 20 }).find((i) => i.type === 'join');
  assert.ok(joinInc);
  assert.equal(joinInc.target, jid);

  entry.verifyMember(chat, jid, { by: '628777@s.whatsapp.net' });
  assert.equal(entry.isNewMemberRestricted(chat, jid), false);
});

test('anti-raid via event peserta: bot admin → kick target burst & audit ok', async () => {
  const chat = '120363800002@g.us';
  aktifkan(chat);
  groups.setEntrySecurity(chat, {
    antiRaid: { enabled: true, threshold: 2, windowMs: 60_000, action: 'kick' },
  });
  const conn = mockConn();

  await GroupParticipants(conn, {
    id: chat,
    participants: ['628123450011@s.whatsapp.net'],
    action: 'add',
    author: '628999999999@s.whatsapp.net',
  });
  assert.equal(conn.kicked.length, 0);

  await GroupParticipants(conn, {
    id: chat,
    participants: ['628123450012@s.whatsapp.net'],
    action: 'add',
    author: '628999999999@s.whatsapp.net',
  });
  assert.equal(conn.kicked.length, 1);
  assert.equal(conn.kicked[0].action, 'remove');
  assert.deepEqual(conn.kicked[0].targets, ['628123450012@s.whatsapp.net']);
  assert.ok(
    incidents.incidentsByChat(chat, { limit: 30 }).some(
      (i) => i.type === 'join_raid' && i.result === 'ok',
    ),
  );
});

test('grup free: event join tidak membuat catatan entry-security', async () => {
  const chat = '120363800003@g.us';
  const conn = mockConn();
  await GroupParticipants(conn, {
    id: chat,
    participants: ['628123450021@s.whatsapp.net'],
    action: 'add',
  });
  const inc = incidents.incidentsByChat(chat, { limit: 20 }).filter((i) => i.type === 'join');
  assert.equal(inc.length, 0);
  assert.equal(entry.memberStatus(chat, '628123450021@s.whatsapp.net').member, null);
});

test('join request + approve lewat API mock: pending dan insiden konsisten', async () => {
  const chat = '120363800004@g.us';
  aktifkan(chat);
  const req = '628123450031@s.whatsapp.net';
  const res = entry.handleJoinRequest(
    {
      id: chat,
      participant: req,
      participantPn: req,
      author: '628123450030@s.whatsapp.net',
      method: 'invite_link',
      action: 'created',
    },
    Date.now(),
  );
  assert.equal(res.jid, req);
  assert.equal(entry.listPending(chat).length, 1);

  const sock = {
    groupRequestParticipantsUpdate: async (jid, targets, action) => {
      assert.equal(action, 'approve');
      return targets.map((t) => ({ jid: t, status: '200' }));
    },
  };
  const decided = await entry.decideJoinRequests(sock, chat, [req], 'approve', {
    by: '628123450030@s.whatsapp.net',
  });
  assert.equal(decided.ok, true);
  assert.equal(entry.listPending(chat).length, 0);
  const list = incidents.incidentsByChat(chat, { limit: 20 }).map((i) => i.type);
  assert.ok(list.includes('join_request'));
  assert.ok(list.includes('join_approve'));
});
