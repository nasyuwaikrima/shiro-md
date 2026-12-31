// Integration test Analytics Lanjutan (M10): hook participants → agregat,
// gate premium/admin, laporan `.analytics` dan `.analytics trend`.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { importWithTestData } from '../helper.js';

const {
  group: groupCmd,
  config,
  subscription,
  groups,
  incidents,
  'analytics-store': store,
  participants,
} = await importWithTestData([
  'src/commands/group.js',
  'src/config.js',
  'src/lib/subscription.js',
  'src/lib/groups.js',
  'src/lib/incidents.js',
  'src/lib/analytics-store.js',
  'src/lib/participants.js',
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

function mockConn() {
  return {
    user: { id: '628000000000:1@s.whatsapp.net' },
    groupMetadata: async () => ({
      subject: 'Grup Analytics',
      joinApprovalMode: false,
      participants: [
        { id: '628000000000@s.whatsapp.net', admin: 'admin' },
        { id: '628777@s.whatsapp.net', admin: 'superadmin' },
      ],
    }),
    profilePictureUrl: async () => {
      throw new Error('tanpa foto');
    },
    sendMessage: async () => ({ id: 'x' }),
    groupParticipantsUpdate: async (jid, targets) =>
      targets.map((t) => ({ jid: t, status: '200' })),
  };
}

/** @param {any} [opts] */
function buatCtx(opts = {}) {
  const { chat = '120363910001@g.us', args = [], ...over } = opts;
  /** @type {{ reply: any[], adminAlert: any[], premiumAlert: any[] }} */
  const calls = { reply: [], adminAlert: [], premiumAlert: [] };
  /** @type {any} */
  const ctx = {
    m: { chat, sender: '628100@s.whatsapp.net', key: { id: 'x' }, mentionedJid: [] },
    sock: { sendMessage: async () => ({}) },
    conn: {},
    command: 'analytics',
    text: '',
    args,
    q: '',
    quoted: null,
    mess: config.mess,
    isGroup: true,
    isOwner: false,
    isAdmins: true,
    isBotAdmins: true,
    participants: [],
    groupMetadata: { subject: 'Grup Analytics' },
    groupName: 'Grup Analytics',
    groupOwner: '628999@s.whatsapp.net',
    botNumber: '628000@s.whatsapp.net',
    can: () => false,
    reply: async (teks) => {
      calls.reply.push(teks);
    },
    alert: {
      send: async (teks) => {
        calls.adminAlert.push(teks);
      },
      ownerAccesAlert: async () => {},
      premiumAlert: async (teks) => {
        calls.premiumAlert.push(teks);
      },
      card: async () => {},
    },
    ...over,
  };
  return { ctx, calls };
}

test('.analytics di grup free ditolak, non-admin ditolak', async () => {
  const free = '120363910002@g.us';
  const a = buatCtx({ chat: free });
  await groupCmd.handle(a.ctx);
  assert.equal(a.calls.premiumAlert.length, 1);

  const pro = '120363910003@g.us';
  aktifkan(pro);
  const b = buatCtx({ chat: pro, isAdmins: false });
  await groupCmd.handle(b.ctx);
  assert.equal(b.calls.adminAlert.length, 1);
});

test('hook participants → analytics: join tercatat & tampil di .analytics', async () => {
  const chat = '120363910004@g.us';
  aktifkan(chat);
  const conn = mockConn();
  await GroupParticipants(conn, {
    id: chat,
    participants: ['628123450101@s.whatsapp.net', '628123450102@s.whatsapp.net'],
    action: 'add',
    author: null,
  });
  await GroupParticipants(conn, {
    id: chat,
    participants: ['628123450102@s.whatsapp.net'],
    action: 'remove',
    author: null,
  });

  // pesan/command & insiden lewat API store/incidents
  store.recordMessage(chat);
  store.recordMessage(chat);
  store.recordCommand(chat);
  incidents.recordIncident({
    type: 'antilink',
    chat,
    actor: '628123450101@s.whatsapp.net',
    target: '628123450101@s.whatsapp.net',
    detail: 'link grup lain',
  });

  const { ctx, calls } = buatCtx({ chat, args: ['7d'] });
  await groupCmd.handle(ctx);
  const teks = calls.reply.join('\n');
  assert.match(teks, /Analytics Lanjutan — 7 hari/);
  assert.match(teks, /Member: \+2 join \/ -1 keluar · net \+1/);
  assert.match(teks, /Pesan: 2 · command: 1/);
  assert.match(teks, /Insiden moderasi: 1/);
  assert.match(teks, /antilink 1/);
  assert.match(teks, /tanpa isi pesan\/identitas member/);
  assert.match(teks, /Pembanding: belum tersedia/);

  const trend = buatCtx({ chat, args: ['trend', '7d'] });
  await groupCmd.handle(trend.ctx);
  assert.match(trend.calls.reply[0], /Tren 7 Hari/);
  assert.match(trend.calls.reply[0], /2 pesan/);
});

test('.analytics grup premium tanpa data: jujur belum ada data historis', async () => {
  const chat = '120363910005@g.us';
  aktifkan(chat);
  const { ctx, calls } = buatCtx({ chat });
  await groupCmd.handle(ctx);
  assert.match(calls.reply[0], /Belum ada data tercatat/);
  assert.match(calls.reply[0], /tidak ada data historis yang direkayasa/);

  const bad = buatCtx({ chat, args: ['999d'] });
  await groupCmd.handle(bad.ctx);
  assert.match(bad.calls.reply[0], /Format: \.analytics/);
});
