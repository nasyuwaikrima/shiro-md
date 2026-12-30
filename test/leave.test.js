// Test .leave — bot keluar dari grup (owner only, hanya di grup).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { importWithTestData } from './helper.js';

const { group, config } = await importWithTestData([
  'src/commands/group.js',
  'src/config.js',
]);

function buatCtx(overrides = {}) {
  const calls = { reply: [], ownerAlert: [], leave: [], card: [], send: [] };
  const ctx = {
    m: { chat: '120363@g.us', key: { id: 'x' } },
    sock: {
      groupLeave: async (chat) => {
        calls.leave.push(chat);
      },
    },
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
    groupMetadata: {},
    groupName: 'Grup Tes',
    groupOwner: null,
    botNumber: '6280@s.whatsapp.net',
    reply: async (teks) => {
      calls.reply.push(teks);
    },
    alert: {
      ownerAccesAlert: async (teks) => {
        calls.ownerAlert.push(teks);
      },
      send: async (teks) => {
        calls.send.push(teks);
      },
      card: async (opts) => {
        calls.card.push(opts);
      },
      queryAlert: async () => {},
    },
    ...overrides,
  };
  if (overrides.sock) {
    ctx.sock = {
      groupLeave: async (chat) => {
        calls.leave.push(chat);
      },
      ...overrides.sock,
    };
  }
  return { ctx, calls };
}

test('.leave: owner di grup → kartu pamit + tombol lalu keluar dari grup', async () => {
  const { ctx, calls } = buatCtx();
  const handled = await group.handle(ctx);

  assert.equal(handled, true);
  // Pamit sekarang lewat kartu interaktif (bukan reply teks polos).
  assert.equal(calls.card.length, 1);
  assert.match(calls.card[0].body, /keluar dari grup/i);
  assert.match(calls.card[0].body, /Grup Tes/);
  assert.match(calls.card[0].thumbUrl, /supremeowner/);
  assert.ok(calls.card[0].buttons.length >= 1);
  assert.equal(calls.reply.length, 0);
  assert.deepEqual(calls.leave, ['120363@g.us']);
});

test('.leave: di luar grup ditolak tanpa memanggil groupLeave', async () => {
  const { ctx, calls } = buatCtx({ isGroup: false });
  await group.handle(ctx);

  assert.equal(calls.leave.length, 0);
  // Penolakan group-only sekarang kartu (GROUP ONLY), bukan reply polos.
  assert.deepEqual(calls.send, [config.mess.group]);
});

test('.leave: non-owner ditolak dengan alert owner', async () => {
  const { ctx, calls } = buatCtx({ isOwner: false });
  await group.handle(ctx);

  assert.equal(calls.leave.length, 0);
  assert.deepEqual(calls.ownerAlert, [config.mess.owner]);
  assert.equal(calls.reply.length, 0);
});

test('.leave: groupLeave gagal → laporan error, tidak crash', async () => {
  const { ctx, calls } = buatCtx({
    sock: {
      groupLeave: async () => {
        throw new Error('network down');
      },
    },
  });
  const handled = await group.handle(ctx);

  assert.equal(handled, true);
  // Kartu pamit tetap terkirim dulu; laporan error lewat kartu GAGAL.
  assert.equal(calls.card.length, 1);
  assert.match(calls.send[0], /Gagal keluar dari grup: network down/);
});
