// Integration test .policy (M9): gate premium/admin/owner + alur
// preview → apply → history → rollback lewat handler command.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { importWithTestData } from '../helper.js';

const {
  group, config, subscription, groups: groupStore, policy,
} = await importWithTestData([
  'src/commands/group.js',
  'src/config.js',
  'src/lib/subscription.js',
  'src/lib/groups.js',
  'src/lib/policy.js',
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
  const { chat = '120363900001@g.us', args = [], ...over } = opts;
  /** @type {{ reply: any[], adminAlert: any[], premiumAlert: any[], ownerAlert: any[] }} */
  const calls = { reply: [], adminAlert: [], premiumAlert: [], ownerAlert: [] };
  /** @type {any} */
  const ctx = {
    m: {
      chat,
      sender: over.sender || '628100@s.whatsapp.net',
      key: { id: 'x' },
      mentionedJid: [],
    },
    sock: { sendMessage: async () => ({}) },
    conn: {},
    command: 'policy',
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
    groupMetadata: { subject: 'Grup Policy' },
    groupName: 'Grup Policy',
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
      ownerAccesAlert: async (teks) => {
        calls.ownerAlert.push(teks);
      },
      premiumAlert: async (teks) => {
        calls.premiumAlert.push(teks);
      },
      card: async () => {},
    },
    ...over,
  };
  return { ctx, calls };
}

test('.policy apply di grup free ditolak & policy tidak berubah', async () => {
  const chat = '120363900002@g.us';
  const { ctx, calls } = buatCtx({ chat, args: ['apply', 'strict-security'] });
  const handled = await group.handle(ctx);
  assert.equal(handled, true);
  assert.equal(calls.premiumAlert.length, 1);
  assert.equal(policy.policyOf(chat).locked, false);
  assert.equal(policy.listVersions(chat).length, 0);
});

test('.policy apply oleh non-admin ditolak', async () => {
  const chat = '120363900003@g.us';
  aktifkan(chat);
  const { ctx, calls } = buatCtx({
    chat,
    args: ['apply', 'strict-security'],
    isAdmins: false,
  });
  await group.handle(ctx);
  assert.equal(calls.adminAlert.length, 1);
  assert.equal(policy.policyOf(chat).locked, false);
});

test('.policy alur admin: preview, apply, history, rollback', async () => {
  const chat = '120363900004@g.us';
  aktifkan(chat);

  const preview = buatCtx({ chat, args: ['preview', 'education'] });
  await group.handle(preview.ctx);
  assert.match(preview.calls.reply[0], /Preview Perubahan/);
  assert.equal(policy.policyOf(chat).antilinkStrict, false);

  const apply = buatCtx({ chat, args: ['apply', 'education'] });
  await group.handle(apply.ctx);
  assert.match(apply.calls.reply[0], /diterapkan ke 1 grup/);
  assert.equal(policy.policyOf(chat).antilinkStrict, true);
  assert.equal(policy.policyOf(chat).quietStart, 22);

  const apply2 = buatCtx({ chat, args: ['apply', 'gaming-community'] });
  await group.handle(apply2.ctx);
  assert.equal(policy.policyOf(chat).antilink, false);

  const show = buatCtx({ chat, args: ['show', 'current'] });
  await group.handle(show.ctx);
  assert.match(show.calls.reply[0], /antilink=off/);

  const history = buatCtx({ chat, args: ['history'] });
  await group.handle(history.ctx);
  assert.match(history.calls.reply[0], /v2/);

  const rollback = buatCtx({ chat, args: ['rollback', '1'] });
  await group.handle(rollback.ctx);
  assert.match(rollback.calls.reply[0], /Rollback ke v1 selesai/);
  assert.equal(policy.policyOf(chat).antilinkStrict, true);
  assert.equal(policy.policyOf(chat).quietStart, 22);

  const exported = buatCtx({ chat, args: ['export'] });
  await group.handle(exported.ctx);
  assert.match(exported.calls.reply[0], /Policy Export/);
  assert.ok(exported.calls.reply[0].includes('"antilinkStrict":true'));
});

test('.policy apply multi-grup khusus owner; admin biasa ditolak', async () => {
  const chat = '120363900005@g.us';
  const target = '120363900006@g.us';
  aktifkan(chat);

  const admin = buatCtx({ chat, args: ['apply', 'gaming-community', target] });
  await group.handle(admin.ctx);
  assert.equal(admin.calls.ownerAlert.length, 1);
  assert.equal(policy.listVersions(target).length, 0);

  const owner = buatCtx({
    chat,
    args: ['apply', 'gaming-community', target],
    isOwner: true,
  });
  await group.handle(owner.ctx);
  assert.match(owner.calls.reply[0], /diterapkan ke 1 grup/);
  assert.equal(policy.policyOf(target).antispam, true);
  assert.equal(policy.listVersions(target).length, 1);
  assert.equal(groupStore.getGroup(target).antispam, true);
});

test('.policy import JSON valid & invalid lewat command', async () => {
  const chat = '120363900007@g.us';
  aktifkan(chat);
  const bad = buatCtx({ chat, args: ['import', '{rusak'] });
  await group.handle(bad.ctx);
  assert.match(bad.calls.reply[0], /tidak valid/);

  const good = buatCtx({
    chat,
    args: ['import', '{"antilink":true,"locked":true,"entrySecurity":{"verification":true}}'],
  });
  await group.handle(good.ctx);
  assert.match(good.calls.reply[0], /Policy diimpor/);
  assert.equal(policy.policyOf(chat).antilink, true);
  assert.equal(policy.policyOf(chat).locked, true);
  assert.equal(policy.policyOf(chat).entrySecurity.verification, true);
});
