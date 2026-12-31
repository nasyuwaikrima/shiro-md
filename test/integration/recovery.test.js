// Integration test Guardian Recovery (M12): event participants → DM owner
// saat bot dicabut admin/dikeluarkan, dan alur .leave → remove tanpa alarm.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { importWithTestData } from '../helper.js';

const {
  group: groupCmd,
  config,
  subscription,
  incidents,
  recovery,
  participants,
} = await importWithTestData([
  'src/commands/group.js',
  'src/config.js',
  'src/lib/subscription.js',
  'src/lib/recovery.js',
  'src/lib/incidents.js',
  'src/lib/participants.js',
]);

const GroupParticipants = participants.default;
const OWNER = `${String(config.owner[0]).replace(/[^0-9]/g, '')}@s.whatsapp.net`;
const BOT = '628000@s.whatsapp.net';

function aktifkan(chat) {
  const sub = subscription.createSubscription({
    subjectType: 'group',
    subjectId: chat,
    planId: 'group_monthly',
  });
  subscription.activateSubscription(sub.id);
}

function mockConn(chat) {
  const terkirim = [];
  return {
    terkirim,
    user: { id: `${BOT}:57@s.whatsapp.net` },
    groupMetadata: async () => ({
      subject: 'Grup Recovery Integration',
      joinApprovalMode: false,
      participants: [
        { id: BOT, admin: 'admin' },
        { id: '628777@s.whatsapp.net', admin: 'superadmin' },
      ],
    }),
    profilePictureUrl: async () => {
      throw new Error('tanpa foto');
    },
    sendMessage: async (jid, content) => {
      terkirim.push({ jid, content });
      return { id: 'x' };
    },
    groupParticipantsUpdate: async () => [],
  };
}

const dmOwner = (conn) => conn.terkirim.filter((t) => t.jid === OWNER);

test('bot dicabut admin di grup premium → owner dikabari + insiden', async () => {
  const chat = '120363930001@g.us';
  aktifkan(chat);
  const conn = mockConn(chat);

  await GroupParticipants(conn, {
    id: chat,
    participants: [BOT],
    action: 'demote',
    author: '628777@s.whatsapp.net',
  });

  const dm = dmOwner(conn);
  assert.equal(dm.length, 1);
  assert.match(dm[0].content.text, /Proteksi grup mati/);
  assert.match(dm[0].content.text, /Grup Recovery Integration/);

  const inc = incidents.incidentsByChat(chat, { limit: 5 })
    .find((i) => i.type === 'bot_demoted');
  assert.ok(inc);
  assert.equal(inc.actor, '628777@s.whatsapp.net');

  // replay event yang sama → cooldown, tidak kirim ulang
  await GroupParticipants(conn, {
    id: chat,
    participants: [BOT],
    action: 'demote',
    author: '628777@s.whatsapp.net',
  });
  assert.equal(dmOwner(conn).length, 1);
});

test('bot dipromosikan lagi → kabar pulih ke owner', async () => {
  const chat = '120363930002@g.us';
  aktifkan(chat);
  const conn = mockConn(chat);

  await GroupParticipants(conn, {
    id: chat,
    participants: [BOT],
    action: 'promote',
    author: '628777@s.whatsapp.net',
  });

  const dm = dmOwner(conn);
  assert.equal(dm.length, 1);
  assert.match(dm[0].content.text, /Proteksi pulih/);
  assert.ok(
    incidents.incidentsByChat(chat, { limit: 5 })
      .some((i) => i.type === 'bot_promoted'),
  );
});

test('grup free: bot dicabut admin → tanpa DM owner', async () => {
  const chat = '120363930003@g.us';
  const conn = mockConn(chat);

  await GroupParticipants(conn, {
    id: chat,
    participants: [BOT],
    action: 'demote',
    author: '628777@s.whatsapp.net',
  });

  assert.equal(dmOwner(conn).length, 0);
});

test('alur .leave → event remove tidak alarm owner (keluar sengaja)', async () => {
  const chat = '120363930004@g.us';
  aktifkan(chat);

  // 1. owner minta bot keluar
  /** @type {any} */
  const ctx = {
    m: { chat, key: { id: 'x' } },
    sock: { groupLeave: async () => {} },
    conn: {},
    command: 'leave',
    text: '',
    args: [],
    q: '',
    quoted: null,
    mess: config.mess,
    isGroup: true,
    isOwner: true,
    isAdmins: false,
    isBotAdmins: false,
    participants: [],
    groupMetadata: { subject: 'Grup Recovery Integration' },
    groupName: 'Grup Recovery Integration',
    groupOwner: null,
    botNumber: BOT,
    reply: async () => {},
    alert: {
      ownerAccesAlert: async () => {},
      send: async () => {},
      card: async () => {},
      premiumAlert: async () => {},
    },
  };
  const handled = await groupCmd.handle(ctx);
  assert.equal(handled, true);
  assert.equal(recovery.isIntentionalLeave(chat), true);

  // 2. event remove menyusul → redam, tanpa DM owner
  const conn = mockConn(chat);
  await GroupParticipants(conn, {
    id: chat,
    participants: [BOT],
    action: 'remove',
    author: '628777@s.whatsapp.net',
  });
  assert.equal(dmOwner(conn).length, 0);
  assert.equal(
    incidents.incidentsByChat(chat, { limit: 5 })
      .some((i) => i.type === 'bot_removed'),
    false,
  );

  // 3. remove NYATA setelahnya (tanda sudah terpakai) → alarm jalan
  const conn2 = mockConn(chat);
  await GroupParticipants(conn2, {
    id: chat,
    participants: [BOT],
    action: 'remove',
    author: '628777@s.whatsapp.net',
  });
  const dm = dmOwner(conn2);
  assert.equal(dm.length, 1);
  assert.match(dm[0].content.text, /Bot dikeluarkan/);
});
