// Test Guardian Recovery (M12) — deteksi bot dicabut admin / dikeluarkan /
// dipromosikan lagi di grup aktif, insiden, DM owner, cooldown, dan
// redaman keluar sengaja (.leavegc).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { importWithTestData } from '../helper.js';

const {
  subscription, groups, guardian, incidents, recovery, config,
} = await importWithTestData([
  'src/lib/subscription-plan.js',
  'src/lib/subscription.js',
  'src/lib/groups.js',
  'src/lib/guardian.js',
  'src/lib/incidents.js',
  'src/lib/recovery.js',
  'src/config.js',
]);

const BOT = '628000@s.whatsapp.net';
const OWNER = `${String(config.owner[0]).replace(/[^0-9]/g, '')}@s.whatsapp.net`;

function aktifkan(chat) {
  const sub = subscription.createSubscription({
    subjectType: 'group', subjectId: chat, planId: 'group_monthly',
  });
  subscription.activateSubscription(sub.id);
}

function mockConn() {
  const dm = [];
  return {
    dm,
    user: { id: '628000000000:57@s.whatsapp.net' },
    sendMessage: async (jid, content) => {
      dm.push({ jid, content });
      return { id: 'x' };
    },
  };
}

const ev = (chat, extra = {}) => ({
  chat,
  subject: 'Grup Recovery',
  jids: [BOT],
  botIds: [BOT],
  author: '629999@s.whatsapp.net',
  now: Date.now(),
  ...extra,
});

test('detect: demote/remove/promote bot hanya di grup aktif', () => {
  const pro = 'g-rec-pro@g.us';
  const free = 'g-rec-free@g.us';
  aktifkan(pro);

  const d = recovery.detectBotRoleChange(ev(pro, { action: 'demote' }));
  assert.equal(d.kind, 'demoted');
  assert.match(d.text, /Proteksi grup mati/);
  assert.match(d.text, /Grup Recovery/);

  const r = recovery.detectBotRoleChange(ev(pro, { action: 'remove' }));
  assert.equal(r.kind, 'removed');
  assert.match(r.text, /dikeluarkan/);

  const p = recovery.detectBotRoleChange(ev(pro, { action: 'promote' }));
  assert.equal(p.kind, 'promoted');
  assert.match(p.text, /Proteksi pulih/);

  // grup free: tidak ada proteksi yang bisa mati → diam
  assert.equal(recovery.detectBotRoleChange(ev(free, { action: 'demote' })), null);
  // member lain yang dicabut bukan urusan bot
  assert.equal(
    recovery.detectBotRoleChange(ev(pro, { action: 'demote', jids: ['628123@s.whatsapp.net'] })),
    null,
  );
  // aksi add bukan peran
  assert.equal(recovery.detectBotRoleChange(ev(pro, { action: 'add' })), null);
});

test('detect: normalisasi device suffix & LID bot', () => {
  const chat = 'g-rec-norm@g.us';
  aktifkan(chat);
  // conn.user.id ber-device suffix; event memberi jid polos — harus tetap kena
  const d = recovery.detectBotRoleChange(ev(chat, {
    action: 'demote',
    botIds: ['628000000000:57@s.whatsapp.net'],
    jids: ['628000000000@s.whatsapp.net'],
  }));
  assert.equal(d?.kind, 'demoted');
});

test('handle: insiden + DM owner, cooldown per (grup,jenis)', async () => {
  const chat = 'g-rec-handle@g.us';
  aktifkan(chat);
  const conn = mockConn();

  const res = await recovery.handleBotRoleChange(conn, ev(chat, { action: 'demote' }));
  assert.equal(res.kind, 'demoted');
  assert.equal(res.notified, 1);
  assert.equal(conn.dm.length, 1);
  assert.equal(conn.dm[0].jid, OWNER);
  assert.match(conn.dm[0].content.text, /dicabut admin/);

  const inc = incidents.incidentsByChat(chat, { limit: 5 })[0];
  assert.equal(inc.type, 'bot_demoted');
  assert.equal(inc.actor, '629999@s.whatsapp.net');
  assert.match(inc.detail, /Grup Recovery/);

  // replay event sama dalam cooldown → tidak kirim ulang
  const kedua = await recovery.handleBotRoleChange(conn, ev(chat, { action: 'demote' }));
  assert.equal(kedua, null);
  assert.equal(conn.dm.length, 1);

  // jenis lain tidak terblokir cooldown
  const promote = await recovery.handleBotRoleChange(conn, ev(chat, { action: 'promote' }));
  assert.equal(promote.kind, 'promoted');
  assert.equal(conn.dm.length, 2);
});

test('handle: remove sengaja (.leavegc) redam alarm; TTL lewat → alarm jalan', async () => {
  const chat = 'g-rec-leave@g.us';
  aktifkan(chat);
  const now = Date.now();

  recovery.markIntentionalLeave(chat, now);
  assert.equal(recovery.isIntentionalLeave(chat, now + 1000), true);
  const senyap = await recovery.handleBotRoleChange(
    mockConn(), ev(chat, { action: 'remove', now: now + 1000 }),
  );
  assert.equal(senyap, null);
  // tanda terpakai → hilang
  assert.equal(recovery.isIntentionalLeave(chat, now + 2000), false);

  // remove tanpa tanda → alarm
  const conn = mockConn();
  const res = await recovery.handleBotRoleChange(conn, ev(chat, { action: 'remove', now: now + 3000 }));
  assert.equal(res.kind, 'removed');
  assert.equal(conn.dm.length, 1);

  // TTL kedaluwarsa → tidak redam lagi
  recovery.markIntentionalLeave(chat, now);
  assert.equal(recovery.isIntentionalLeave(chat, now + recovery.LEAVE_TTL + 1000), false);
});

test('handle: DM owner gagal → tetap return hasil, tidak melempar', async () => {
  const chat = 'g-rec-fail@g.us';
  aktifkan(chat);
  const conn = {
    sendMessage: async () => {
      throw new Error('network down');
    },
  };
  const res = await recovery.handleBotRoleChange(conn, ev(chat, { action: 'demote' }));
  assert.equal(res.kind, 'demoted');
  assert.equal(res.notified, 0);
  // insiden tetap tercatat walau notifikasi gagal
  assert.ok(incidents.incidentsByChat(chat, { limit: 5 }).some((i) => i.type === 'bot_demoted'));
});

test('ownerNotifyJids: roster + config.owner dedup', () => {
  const jids = recovery.ownerNotifyJids();
  assert.ok(jids.includes(OWNER));
  assert.equal(new Set(jids).size, jids.length);
});
