// Integration test .smartmod (M11): gate premium/admin, status, toggle,
// ambang, uji risiko, dan insiden config tercatat.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { importWithTestData } from '../helper.js';

const {
  group, config, subscription, groups, incidents,
} = await importWithTestData([
  'src/commands/group.js',
  'src/config.js',
  'src/lib/subscription.js',
  'src/lib/groups.js',
  'src/lib/incidents.js',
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
  const { chat = '120363920001@g.us', args = [], ...over } = opts;
  /** @type {{ reply: any[], adminAlert: any[], premiumAlert: any[] }} */
  const calls = { reply: [], adminAlert: [], premiumAlert: [] };
  /** @type {any} */
  const ctx = {
    m: { chat, sender: '628100@s.whatsapp.net', key: { id: 'x' }, mentionedJid: [] },
    sock: { sendMessage: async () => ({}) },
    conn: {},
    command: 'smartmod',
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
    groupMetadata: { subject: 'Grup Smart' },
    groupName: 'Grup Smart',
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

test('.smartmod di grup free ditolak; non-admin ditolak', async () => {
  const free = '120363920002@g.us';
  const a = buatCtx({ chat: free, args: ['on'] });
  await group.handle(a.ctx);
  assert.equal(a.calls.premiumAlert.length, 1);

  const pro = '120363920003@g.us';
  aktifkan(pro);
  const b = buatCtx({ chat: pro, args: ['on'], isAdmins: false });
  await group.handle(b.ctx);
  assert.equal(b.calls.adminAlert.length, 1);
  assert.equal(groups.getGroup(pro).smartModeration, null);
});

test('.smartmod on/off + status + insiden config', async () => {
  const chat = '120363920004@g.us';
  aktifkan(chat);

  const on = buatCtx({ chat, args: ['on'] });
  await group.handle(on.ctx);
  assert.match(on.calls.reply[0], /diaktifkan/);
  assert.equal(groups.getGroup(chat).smartModeration.enabled, true);

  const st = buatCtx({ chat, args: ['status'] });
  await group.handle(st.ctx);
  assert.match(st.calls.reply[0], /Smart Moderation.*AKTIF/);

  const off = buatCtx({ chat, args: ['off'] });
  await group.handle(off.ctx);
  assert.equal(groups.getGroup(chat).smartModeration.enabled, false);

  const inc = incidents.incidentsByChat(chat, { limit: 5 })
    .filter((i) => i.type === 'config' && i.target === 'smartmod');
  assert.equal(inc.length, 2);
});

test('.smartmod ai / escalate / threshold validasi + tercatat', async () => {
  const chat = '120363920005@g.us';
  aktifkan(chat);

  const ai = buatCtx({ chat, args: ['ai', 'on'] });
  await group.handle(ai.ctx);
  assert.match(ai.calls.reply[0], /Sinyal AI diaktifkan/);
  assert.equal(groups.getGroup(chat).smartModeration.ai, true);

  const esc = buatCtx({ chat, args: ['escalate', 'off'] });
  await group.handle(esc.ctx);
  assert.equal(groups.getGroup(chat).smartModeration.autoEscalate, false);

  const buruk = buatCtx({ chat, args: ['threshold', '90', '80'] });
  await group.handle(buruk.ctx);
  assert.match(buruk.calls.reply[0], /Format: \.smartmod threshold/);

  const ok = buatCtx({ chat, args: ['threshold', '60', '85'] });
  await group.handle(ok.ctx);
  assert.match(ok.calls.reply[0], /mute 60 · kick 85/);
  assert.deepEqual(
    { muteAt: groups.getGroup(chat).smartModeration.muteAt, kickAt: groups.getGroup(chat).smartModeration.kickAt },
    { muteAt: 60, kickAt: 85 },
  );

  const aneh = buatCtx({ chat, args: ['ngawur'] });
  await group.handle(aneh.ctx);
  assert.match(aneh.calls.reply[0], /Subcommand tidak dikenal/);
});

test('.smartmod test: uji teks tanpa eksekusi hukuman', async () => {
  const chat = '120363920006@g.us';
  aktifkan(chat);
  const { ctx, calls } = buatCtx({ chat, args: ['test', 'slot gacor transfer bonus jackpot'] });
  await group.handle(ctx);
  assert.match(calls.reply[0], /Uji Risiko/);
  assert.match(calls.reply[0], /skor \d+\/100/);
  // murni analisis — tidak ada warning yang muncul
  const kosong = buatCtx({ chat, args: ['test'] });
  await group.handle(kosong.ctx);
  assert.match(kosong.calls.reply[0], /Format: \.smartmod test/);
});
