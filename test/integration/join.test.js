// Test .join — bot masuk grup lewat link invite.
// Kebijakan akses: owner bot bebas; pelanggan aktif dapat kuota mingguan
// (joinQuota); free dilarang total.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { importWithTestData } from '../helper.js';

const { group, config, subscription, users } = await importWithTestData([
  'src/commands/group.js',
  'src/config.js',
  'src/lib/subscription.js',
  'src/lib/users.js',
]);

function buatCtx(overrides = {}) {
  /** @type {{ reply: any[], ownerAlert: any[], premiumAlert: any[], limitAlert: any[], invite: any[], meta: any[] }} */
  const calls = { reply: [], ownerAlert: [], premiumAlert: [], limitAlert: [], invite: [], meta: [] };
  const ctx = {
    m: { chat: '120363@g.us', key: { id: 'x' } },
    sock: {
      groupAcceptInvite: async (code) => {
        calls.invite.push(code);
        return '999888@g.us';
      },
      groupMetadata: async (jid) => {
        calls.meta.push(jid);
        return { subject: 'Grup Join Tes' };
      },
    },
    conn: {},
    command: 'join',
    text: '',
    args: [],
    q: '',
    quoted: null,
    mess: config.mess,
    isGroup: false,
    isOwner: true,
    isAdmins: false,
    isBotAdmins: false,
    participants: [],
    groupMetadata: {},
    groupName: null,
    groupOwner: null,
    botNumber: '6280@s.whatsapp.net',
    reply: async (teks) => {
      calls.reply.push(teks);
    },
    alert: {
      ownerAccesAlert: async (teks) => {
        calls.ownerAlert.push(teks);
      },
      premiumAlert: async (teks) => {
        calls.premiumAlert.push(teks);
      },
      limitAlert: async (teks) => {
        calls.limitAlert.push(teks);
      },
      send: async () => {},
      card: async () => {},
    },
    ...overrides,
  };
  if (overrides.sock) {
    ctx.sock = {
      groupAcceptInvite: async (code) => {
        calls.invite.push(code);
        return '999888@g.us';
      },
      groupMetadata: async (jid) => {
        calls.meta.push(jid);
        return { subject: 'Grup Join Tes' };
      },
      ...overrides.sock,
    };
  }
  return { ctx, calls };
}

test('.join: link penuh → kode terextract, join sukses dengan nama grup', async () => {
  const { ctx, calls } = buatCtx({ text: 'https://chat.whatsapp.com/AbC123xYz' });
  const handled = await group.handle(ctx);

  assert.equal(handled, true);
  assert.deepEqual(calls.invite, ['AbC123xYz']);
  assert.equal(calls.meta.length, 1);
  assert.equal(calls.reply.length, 1);
  assert.match(calls.reply[0], /Berhasil join \*Grup Join Tes\*/);
});

test('.join: format .../invite/<kode> juga kepakai', async () => {
  const { ctx, calls } = buatCtx({ text: 'https://chat.whatsapp.com/invite/KoDe99aa' });
  await group.handle(ctx);

  assert.deepEqual(calls.invite, ['KoDe99aa']);
});

test('.join: kode mentah → dipakai apa adanya (spasi dibuang)', async () => {
  const { ctx, calls } = buatCtx({ text: 'AbC 123xYz' });
  await group.handle(ctx);

  assert.deepEqual(calls.invite, ['AbC123xYz']);
});

test('.join: tanpa input → contoh pemakaian, tidak memanggil invite', async () => {
  const { ctx, calls } = buatCtx({ text: '' });
  await group.handle(ctx);

  assert.equal(calls.invite.length, 0);
  assert.match(calls.reply[0], /Contoh: \.join https:\/\/chat\.whatsapp\.com\/xxxx/);
});

test('.join: link domain lain ditolak', async () => {
  const { ctx, calls } = buatCtx({ text: 'https://example.com/abc' });
  await group.handle(ctx);

  assert.equal(calls.invite.length, 0);
  assert.match(calls.reply[0], /tidak valid/i);
});

test('.join: user free dilarang total — premiumAlert, tidak invite', async () => {
  const { ctx, calls } = buatCtx({
    isOwner: false,
    senderPn: 'free-join@s.whatsapp.net',
    m: { chat: '120363@g.us', key: { id: 'x' }, sender: 'free-join@s.whatsapp.net' },
    text: 'https://chat.whatsapp.com/AbC123xYz',
  });
  await group.handle(ctx);

  assert.equal(calls.invite.length, 0);
  assert.equal(calls.premiumAlert.length, 1);
  assert.match(calls.premiumAlert[0], /pelanggan/i);
  assert.equal(calls.reply.length, 0);
});

test('.join: pelanggan aktif boleh — kuota mingguan terpakai', async () => {
  const pn = 'prem-join@s.whatsapp.net';
  const sub = subscription.createSubscription({
    subjectType: 'user', subjectId: pn, planId: 'individual_monthly',
  });
  subscription.activateSubscription(sub.id);

  const { ctx, calls } = buatCtx({
    isOwner: false,
    senderPn: pn,
    m: { chat: '120363@g.us', key: { id: 'x' }, sender: pn },
    text: 'https://chat.whatsapp.com/AbC123xYz',
  });
  await group.handle(ctx);

  assert.deepEqual(calls.invite, ['AbC123xYz']);
  assert.equal(calls.premiumAlert.length, 0);
});

test('.join: pelanggan dengan kuota habis → limitAlert, tidak invite', async () => {
  const pn = 'prem-penuh@s.whatsapp.net';
  const sub = subscription.createSubscription({
    subjectType: 'user', subjectId: pn, planId: 'individual_monthly',
  });
  subscription.activateSubscription(sub.id);
  users.pakaiKuotaMingguan(pn, 'join', 2);
  users.pakaiKuotaMingguan(pn, 'join', 2); // kuota joinQuota = 2 habis

  const { ctx, calls } = buatCtx({
    isOwner: false,
    senderPn: pn,
    m: { chat: '120363@g.us', key: { id: 'x' }, sender: pn },
    text: 'https://chat.whatsapp.com/AbC123xYz',
  });
  await group.handle(ctx);

  assert.equal(calls.invite.length, 0);
  assert.equal(calls.limitAlert.length, 1);
  assert.match(calls.limitAlert[0], /mingguan habis/);
});

test('.join: invite balikin null → pesan kode kedaluwarsa/penuh', async () => {
  const { ctx, calls } = buatCtx({
    text: 'https://chat.whatsapp.com/AbC123xYz',
    sock: {
      groupAcceptInvite: async () => null,
    },
  });
  await group.handle(ctx);

  // Pesan "kedaluwarsa/penuh" hanya muncul kalau invite dipanggil dan
  // balikin null — bukti jalur itu benar-benar dilalui.
  assert.match(calls.reply[0], /kedaluwarsa|penuh|persetujuan/i);
});

test('.join: invite gagal → laporan error, tidak crash', async () => {
  const { ctx, calls } = buatCtx({
    text: 'https://chat.whatsapp.com/AbC123xYz',
    sock: {
      groupAcceptInvite: async () => {
        throw new Error('network down');
      },
    },
  });
  const handled = await group.handle(ctx);

  assert.equal(handled, true);
  assert.equal(calls.reply.length, 1);
  assert.match(calls.reply[0], /Gagal join: network down/);
});

test('.join: metadata gagal setelah join → tetap konfirmasi pakai JID', async () => {
  const { ctx, calls } = buatCtx({
    text: 'https://chat.whatsapp.com/AbC123xYz',
    sock: {
      groupMetadata: async () => {
        throw new Error('metadata belum siap');
      },
    },
  });
  await group.handle(ctx);

  assert.equal(calls.reply.length, 1);
  assert.match(calls.reply[0], /999888@g\.us/);
});