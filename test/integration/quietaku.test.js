// Integration test .quietaku (M15): status, set window, validasi, off —
// preferensi personal, tidak butuh grup.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { importWithTestData } from '../helper.js';

const {
  group: groupCmd,
  config,
  users,
} = await importWithTestData([
  'src/commands/group.js',
  'src/config.js',
  'src/lib/users.js',
]);

/** @param {any} [opts] */
function buatCtx(opts = {}) {
  const { sender = '628444@s.whatsapp.net', text = '', ...over } = opts;
  /** @type {{ reply: any[] }} */
  const calls = { reply: [] };
  /** @type {any} */
  const ctx = {
    m: { chat: sender, sender, key: { id: 'x' }, mentionedJid: [] },
    sock: { sendMessage: async () => ({}) },
    conn: {},
    command: 'quietaku',
    text,
    args: text ? text.split(/\s+/) : [],
    q: text,
    quoted: null,
    mess: config.mess,
    isGroup: false,
    isOwner: false,
    isAdmins: false,
    isBotAdmins: false,
    participants: [],
    groupMetadata: {},
    groupName: null,
    groupOwner: null,
    botNumber: '628000@s.whatsapp.net',
    reply: async (teks) => {
      calls.reply.push(teks);
    },
    alert: {
      send: async () => {},
      ownerAccesAlert: async () => {},
      premiumAlert: async () => {},
      card: async () => {},
    },
    ...over,
  };
  return { ctx, calls };
}

test('.quietaku status awal: OFF + petunjuk format', async () => {
  const { ctx, calls } = buatCtx();
  const handled = await groupCmd.handle(ctx);
  assert.notEqual(handled, false); // case menangani command (bukan fallback)
  assert.match(calls.reply[0], /Jam tenang kamu: OFF/);
  assert.match(calls.reply[0], /\.quietaku 22-6/);
});

test('.quietaku 22-6 → tersimpan per user; status berikutnya tampil', async () => {
  const sender = '628445@s.whatsapp.net';
  const set = buatCtx({ sender, text: '22-6' });
  await groupCmd.handle(set.ctx);
  assert.match(set.calls.reply[0], /22:00–6:00 WIB/);

  const u = users.getUser(sender);
  assert.equal(u.quietStart, 22);
  assert.equal(u.quietEnd, 6);

  const st = buatCtx({ sender });
  await groupCmd.handle(st.ctx);
  assert.match(st.calls.reply[0], /22:00–6:00 WIB/);
});

test('.quietaku validasi: format liar, jam di luar 0-23, mulai = selesai', async () => {
  const sender = '628446@s.whatsapp.net';
  const a = buatCtx({ sender, text: 'abc' });
  await groupCmd.handle(a.ctx);
  assert.match(a.calls.reply[0], /Format: \.quietaku 22-6/);

  const b = buatCtx({ sender, text: '25-6' });
  await groupCmd.handle(b.ctx);
  assert.match(b.calls.reply[0], /Jam harus 0-23/);

  const c = buatCtx({ sender, text: '5-5' });
  await groupCmd.handle(c.ctx);
  assert.match(c.calls.reply[0], /mulai ≠ selesai/);

  // input liar tidak menyimpan apa-apa (user pun tidak dibuat)
  assert.equal(users.getUser(sender), null);
});

test('.quietaku off → window dibuang', async () => {
  const sender = '628447@s.whatsapp.net';
  const set = buatCtx({ sender, text: '22-6' });
  await groupCmd.handle(set.ctx);
  assert.equal(users.getUser(sender).quietStart, 22); // window tersimpan

  const off = buatCtx({ sender, text: 'off' });
  await groupCmd.handle(off.ctx);
  assert.match(off.calls.reply[0], /dimatikan/);
  assert.equal(users.getUser(sender).quietStart, null);
});
