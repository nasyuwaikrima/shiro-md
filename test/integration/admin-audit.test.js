// Integration test .audit (M14): gate admin, laporan agregat per actor,
// dan jawaban jujur saat belum ada aktivitas.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { importWithTestData } from '../helper.js';

const {
  group: groupCmd,
  config,
  incidents,
} = await importWithTestData([
  'src/commands/group.js',
  'src/config.js',
  'src/lib/incidents.js',
]);

/** @param {any} [opts] */
function buatCtx(opts = {}) {
  const { chat = '120363950001@g.us', args = [], ...over } = opts;
  /** @type {{ reply: any[], adminAlert: any[] }} */
  const calls = { reply: [], adminAlert: [] };
  /** @type {any} */
  const ctx = {
    m: { chat, sender: '628100@s.whatsapp.net', key: { id: 'x' }, mentionedJid: [] },
    sock: { sendMessage: async () => ({}) },
    conn: {},
    command: 'audit',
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
    groupMetadata: { subject: 'Grup Audit' },
    groupName: 'Grup Audit',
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
      premiumAlert: async () => {},
      card: async () => {},
    },
    ...over,
  };
  return { ctx, calls };
}

test('.audit non-admin ditolak', async () => {
  const { ctx, calls } = buatCtx({ isAdmins: false });
  await groupCmd.handle(ctx);
  assert.equal(calls.adminAlert.length, 1);
});

test('.audit format hari liar ditolak', async () => {
  const { ctx, calls } = buatCtx({ args: ['abc'] });
  await groupCmd.handle(ctx);
  assert.match(calls.reply[0], /Format: \.audit/);
});

test('.audit chat sepi → jawaban jujur', async () => {
  const { ctx, calls } = buatCtx({ chat: '120363950002@g.us' });
  await groupCmd.handle(ctx);
  assert.match(calls.reply[0], /Belum ada aktivitas tercatat/);
});

test('.audit dengan data → agregat per admin + aksi sistem terpisah', async () => {
  const chat = '120363950003@g.us';
  const admin = '628111@s.whatsapp.net';
  incidents.recordIncident({ type: 'config', chat, actor: admin, target: 'setname', detail: 'x' });
  incidents.recordIncident({ type: 'kick', chat, actor: admin, target: 'nakal@s.whatsapp.net', detail: 'y' });
  incidents.recordIncident({ type: 'antilink', chat, actor: 'guardian', target: 'z@s.whatsapp.net', detail: 'auto' });

  const { ctx, calls } = buatCtx({ chat });
  await groupCmd.handle(ctx);
  const teks = calls.reply[0];
  assert.match(teks, /Audit Aktivitas Admin — 7 hari/);
  assert.match(teks, /Aksi otomatis \(guardian\/bot\): 1/);
  assert.match(teks, /@628111 — 2 aksi/);
  assert.match(teks, /config 1 · kick 1/);
  assert.match(teks, /incident log/);
});
