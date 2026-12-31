// Integration test .grouphealth (M13): gate premium/admin, laporan skor,
// dan kejujuran "belum ada data".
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
} = await importWithTestData([
  'src/commands/group.js',
  'src/config.js',
  'src/lib/subscription.js',
  'src/lib/groups.js',
  'src/lib/incidents.js',
  'src/lib/analytics-store.js',
]);

function aktifkan(chat) {
  const sub = subscription.createSubscription({
    subjectType: 'group',
    subjectId: chat,
    planId: 'group_monthly',
  });
  subscription.activateSubscription(sub.id);
}

/** @param {any} [opts] */
function buatCtx(opts = {}) {
  const { chat = '120363940001@g.us', args = [], ...over } = opts;
  /** @type {{ reply: any[], adminAlert: any[], premiumAlert: any[] }} */
  const calls = { reply: [], adminAlert: [], premiumAlert: [] };
  /** @type {any} */
  const ctx = {
    m: { chat, sender: '628100@s.whatsapp.net', key: { id: 'x' }, mentionedJid: [] },
    sock: { sendMessage: async () => ({}) },
    conn: {},
    command: 'grouphealth',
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
    groupMetadata: { subject: 'Grup Health' },
    groupName: 'Grup Health',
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

test('.grouphealth di grup free ditolak; non-admin ditolak', async () => {
  const free = '120363940002@g.us';
  const a = buatCtx({ chat: free });
  await groupCmd.handle(a.ctx);
  assert.equal(a.calls.premiumAlert.length, 1);

  const pro = '120363940003@g.us';
  aktifkan(pro);
  const b = buatCtx({ chat: pro, isAdmins: false });
  await groupCmd.handle(b.ctx);
  assert.equal(b.calls.adminAlert.length, 1);
});

test('.grouphealth premium tanpa data → jujur belum ada data', async () => {
  const chat = '120363940004@g.us';
  aktifkan(chat);
  const { ctx, calls } = buatCtx({ chat });
  await groupCmd.handle(ctx);
  assert.match(calls.reply[0], /Belum ada data tercatat/);
  assert.match(calls.reply[0], /tidak ada data historis yang direkayasa/);
});

test('.grouphealth dengan data → skor + faktor + saran', async () => {
  const chat = '120363940005@g.us';
  aktifkan(chat);
  groups.setAntilink(chat, true);
  groups.setAntispam(chat, true);

  for (let i = 0; i < 30; i++) store.recordMessage(chat);
  store.recordMembership(chat, 'join', { count: 4 });
  store.recordMembership(chat, 'leave', { count: 1 });
  incidents.recordIncident({ type: 'antilink', chat, target: 'nakal@s.whatsapp.net' });

  const { ctx, calls } = buatCtx({ chat });
  await groupCmd.handle(ctx);
  const teks = calls.reply[0];
  assert.match(teks, /Group Health/);
  assert.match(teks, /Proteksi \(bobot 30\)/);
  assert.match(teks, /Stabilitas member/);
  assert.match(teks, /Beban moderasi/);
  assert.match(teks, /Konsentrasi risiko/);
  assert.match(teks, /Window 7 hari/);
  assert.match(teks, /tanpa identitas member/);
  // proteksi 2/5 → ada saran perbaikan
  assert.match(teks, /Saran:/);
});
