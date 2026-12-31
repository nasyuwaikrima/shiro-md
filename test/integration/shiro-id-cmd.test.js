// Integration test .id (M19): SHIRO ID grup (shiro-grb-*) & user
// (shiro-us-*) — menggantikan JID panjang di command `.org`.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { importWithTestData } from '../helper.js';

const { utility, users, config } = await importWithTestData([
  'src/commands/utility.js',
  'src/lib/users.js',
  'src/config.js',
]);

/** @param {any} [overrides] */
function buatCtx(overrides = {}) {
  /** @type {{ reply: any[] }} */
  const sent = { reply: [] };
  /** @type {any} */
  const ctx = {
    m: { chat: '1203672@g.us', sender: '628700@s.whatsapp.net', key: { id: 'x' } },
    sock: {},
    conn: {},
    command: 'id',
    text: '',
    args: [],
    q: '',
    quoted: null,
    mime: '',
    mess: config.mess,
    isGroup: true,
    isOwner: false,
    reply: async (t) => {
      sent.reply.push(t);
    },
    alert: {
      send: async () => {},
      ownerAccesAlert: async () => {},
      premiumAlert: async () => {},
      card: async () => {},
    },
    ...overrides,
  };
  return { ctx, sent };
}

test('.id di grup → ID shiro-grb + JID', async () => {
  const { ctx, sent } = buatCtx();
  await utility.handle(ctx);
  assert.match(sent.reply[0], /SHIRO ID/);
  assert.match(sent.reply[0], /shiro-grb-[0-9a-f]{8}/);
  assert.match(sent.reply[0], /1203672@g\.us/);
});

test('.id di DM → ID shiro-us + nama bila dikenal', async () => {
  users.updateIdentity('628700@s.whatsapp.net', { name: 'Sri' });
  const { ctx, sent } = buatCtx({ isGroup: false });
  await utility.handle(ctx);
  assert.match(sent.reply[0], /shiro-us-[0-9a-f]{8}/);
  assert.match(sent.reply[0], /\*Sri\*/);
});

test('.id konsisten: ID grup tidak berubah saat dipanggil ulang', async () => {
  const pertama = buatCtx();
  await utility.handle(pertama.ctx);
  const kedua = buatCtx();
  await utility.handle(kedua.ctx);
  const ambil = (teks) => teks.match(/shiro-grb-[0-9a-f]{8}/)?.[0];
  assert.ok(ambil(pertama.sent.reply[0]));
  assert.equal(ambil(pertama.sent.reply[0]), ambil(kedua.sent.reply[0]));
});
