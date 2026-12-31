// Test event grup (welcome/goodbye/promote/demote) — desain pesan biasa v2:
// semua event = kartu interaktif bentuk .groupinfo (header foto grup /
// fallback banner, kotak, mention PN, tanpa kutipan).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { importWithTestData } from '../helper.js';

const { participants, config, users, store } = await importWithTestData([
  'src/lib/participants.js',
  'src/config.js',
  'src/lib/users.js',
  'src/core/store.js',
]);
const organization = await import('../../src/lib/organization.js');

const GroupParticipants = participants.default;

function mockConn(overrides = {}) {
  const terkirim = [];
  return {
    terkirim,
    groupMetadata: async () => ({
      subject: 'Shiro Group',
      participants: [{}, {}, {}],
    }),
    profilePictureUrl: async () => {
      throw new Error('grup tanpa foto');
    },
    sendMessage: async (j, c, o) => {
      terkirim.push({ jid: j, content: c, opts: o });
      return { id: 'x' };
    },
    ...overrides,
  };
}

const event = {
  id: '120363@g.us',
  participants: ['6281@s.whatsapp.net'],
  action: 'add',
};

test('welcome: kartu ke grup, header fallback banner, mention PN', async () => {
  const conn = mockConn();
  await GroupParticipants(conn, event);

  assert.equal(conn.terkirim.length, 1);
  const { jid, content, opts } = conn.terkirim[0];
  assert.equal(jid, event.id);
  assert.equal(opts?.quoted, undefined);

  const kartu = content.interactive;
  assert.equal(kartu.header.image.url, config.thumbnail); // foto grup gagal → banner
  assert.match(kartu.body, /【 Shiro Group 】/);
  assert.match(kartu.body, /👋 Welcome/);
  assert.match(kartu.body, /@6281 join/);
  assert.equal(kartu.footer, '◇ ꜱʜɪʀᴏ ʙᴏᴛ ◇');
  assert.deepEqual(content.contextInfo.mentionedJid, ['6281@s.whatsapp.net']);
});

test('welcome: foto grup asli dipakai sebagai header', async () => {
  const conn = mockConn({
    profilePictureUrl: async () => 'http://pp/grup.jpg',
  });
  await GroupParticipants(conn, event);
  assert.equal(
    conn.terkirim[0].content.interactive.header.image.url,
    'http://pp/grup.jpg',
  );
});

test('welcome: config tingkat organisasi menimpa default grup', async () => {
  const o = organization.createOrganization('Org Welcome', '628111');
  assert.ok(o);
  const ws = organization.addWorkspace(o.id, 'WS', '628111');
  assert.ok(ws);
  organization.addGroup(ws.id, event.id, 'Grup Welcome');
  organization.updateOrgConfig(o.id, {
    customWelcome: 'Halo {user}, selamat datang di {grup}! Total {total}.',
  });

  const conn = mockConn();
  await GroupParticipants(conn, event);
  const kartu = conn.terkirim[0].content.interactive;
  assert.match(kartu.body, /Halo @6281, selamat datang di Shiro Group! Total 3\./);
  assert.doesNotMatch(kartu.body, /👋 Welcome/);
});

test('goodbye: kartu perpisahan + sisa member', async () => {
  const conn = mockConn();
  await GroupParticipants(conn, { ...event, action: 'remove' });

  const kartu = conn.terkirim[0].content.interactive;
  assert.match(kartu.body, /👋 Goodbye/);
  assert.match(kartu.body, /@6281 sudah keluar/);
  assert.match(kartu.body, /Sisa member: 2/);
});

test('goodbye: config organisasi custom dengan placeholder', async () => {
  // event.id sudah terdaftar di Org Welcome (test welcome di atas)
  const o = organization.findOrganization('Org Welcome');
  assert.ok(o);
  organization.updateOrgConfig(o.id, {
    customGoodbye: 'Dadah {user}! {grup} tinggal {total} orang.',
  });

  const conn = mockConn();
  await GroupParticipants(conn, { ...event, action: 'remove' });
  const kartu = conn.terkirim[0].content.interactive;
  assert.match(kartu.body, /Dadah @6281! Shiro Group tinggal 2 orang\./);
  assert.doesNotMatch(kartu.body, /👋 Goodbye/);
});

test('promote: mention author + target', async () => {
  const conn = mockConn();
  await GroupParticipants(conn, {
    ...event,
    action: 'promote',
    author: '6299@s.whatsapp.net',
  });

  const kartu = conn.terkirim[0].content.interactive;
  assert.match(kartu.body, /👑 Promote/);
  assert.match(kartu.body, /@6299 promote @6281/);
  assert.deepEqual(conn.terkirim[0].content.contextInfo.mentionedJid, [
    '6299@s.whatsapp.net',
    '6281@s.whatsapp.net',
  ]);
});

test('M19: welcome tampil nama pushname + resolve LID→PN untuk mention', async () => {
  users.updateIdentity('628555@s.whatsapp.net', {
    name: 'Budi',
    pn: '628555@s.whatsapp.net',
  });
  const conn = mockConn({
    signalRepository: {
      lidMapping: {
        getPNForLID: async (lid) =>
          String(lid).endsWith('999888@lid') ? '628555@s.whatsapp.net' : null,
      },
    },
  });
  await GroupParticipants(conn, {
    id: '120370@g.us',
    participants: ['999888@lid'],
    action: 'add',
  });

  const kartu = conn.terkirim[0].content.interactive;
  assert.match(kartu.body, /\*Budi\*/);
  assert.match(kartu.body, /@628555/);
  assert.doesNotMatch(kartu.body, /999888/);
  assert.deepEqual(conn.terkirim[0].content.contextInfo.mentionedJid, [
    '628555@s.whatsapp.net',
  ]);
});

test('M19: nama tak dikenal → fallback @digits (perilaku lama)', async () => {
  const conn = mockConn();
  await GroupParticipants(conn, {
    id: '120371@g.us',
    participants: ['628777@s.whatsapp.net'],
    action: 'add',
  });
  const kartu = conn.terkirim[0].content.interactive;
  assert.match(kartu.body, /@628777 join/);
  // bukan format `*Nama* (@digits)` — tanpa nama, label polos
  assert.doesNotMatch(kartu.body, /\(@628777\)/);
});

test('M20: welcome fallback pushname riwayat store + persisten', async () => {
  // Tanpa record user — nama hanya ada di riwayat pesan (skenario:
  // history-sync / pesan ter-drop queue / member lama pra-M19).
  store.storeMessage({
    key: {
      remoteJid: 'g-lain-m20@g.us',
      id: 'H1',
      participant: '628666@s.whatsapp.net',
      fromMe: false,
    },
    message: { conversation: 'hai' },
    pushName: 'Sari',
  });
  const conn = mockConn();
  await GroupParticipants(conn, {
    id: '120372@g.us',
    participants: ['628666@s.whatsapp.net'],
    action: 'add',
  });
  const kartu = conn.terkirim[0].content.interactive;
  assert.match(kartu.body, /\*Sari\*/);
  // Hasil dipersist ke record user — lookup berikutnya instan
  assert.equal(users.findNameByJid('628666@s.whatsapp.net'), 'Sari');
});

test('M15 batch: 3 member add sekaligus → SATU kartu, mention semuanya', async () => {
  const chat = '120366@g.us';
  const conn = mockConn();
  await GroupParticipants(conn, {
    id: chat,
    participants: ['6281@s.whatsapp.net', '6282@s.whatsapp.net', '6283@s.whatsapp.net'],
    action: 'add',
  });

  assert.equal(conn.terkirim.length, 1);
  const kartu = conn.terkirim[0].content.interactive;
  assert.match(kartu.body, /@6281, @6282, @6283 join/);
  assert.deepEqual(conn.terkirim[0].content.contextInfo.mentionedJid, [
    '6281@s.whatsapp.net',
    '6282@s.whatsapp.net',
    '6283@s.whatsapp.net',
  ]);
});

test('M15 batch: remove 2 member → satu kartu goodbye, sisa = total - 2', async () => {
  const chat = '120367@g.us';
  const conn = mockConn();
  await GroupParticipants(conn, {
    id: chat,
    participants: ['6281@s.whatsapp.net', '6282@s.whatsapp.net'],
    action: 'remove',
  });

  assert.equal(conn.terkirim.length, 1);
  const kartu = conn.terkirim[0].content.interactive;
  assert.match(kartu.body, /@6281, @6282 sudah keluar/);
  assert.match(kartu.body, /Sisa member: 1/); // meta mock 3 member - 2
});

test('M15 batch: promote 2 target → satu kartu; aturan grup sekali per event', async () => {
  const o = organization.createOrganization('Org Batch', '628111');
  assert.ok(o);
  const ws = organization.addWorkspace(o.id, 'WS Batch', '628111');
  assert.ok(ws);
  const chat = '120368@g.us';
  organization.addGroup(ws.id, chat, 'Grup Batch');
  organization.updateOrgConfig(o.id, { rules: '1. Jaga sopan santun' });

  const conn = mockConn();
  await GroupParticipants(conn, {
    id: chat,
    participants: ['6281@s.whatsapp.net', '6282@s.whatsapp.net'],
    action: 'promote',
    author: '6299@s.whatsapp.net',
  });
  assert.equal(conn.terkirim.length, 1);
  assert.match(conn.terkirim[0].content.interactive.body, /@6299 promote @6281, @6282/);

  // add 2 member → welcome SATU + rules SATU (dulu: 4 kartu)
  const conn2 = mockConn();
  await GroupParticipants(conn2, {
    id: chat,
    participants: ['6281@s.whatsapp.net', '6282@s.whatsapp.net'],
    action: 'add',
  });
  assert.equal(conn2.terkirim.length, 2);
  // judul kartu tampil di head body: 【 title 】
  const heads = conn2.terkirim.map((t) => t.content.interactive.body.split('\n')[0]);
  assert.deepEqual(heads, ['【 Shiro Group 】', '【 📜 Peraturan Grup 】']);
});

test('jam tenang: welcome disenyapkan (window mengikuti jam sekarang)', async () => {
  const h = new Date(Date.now() + 7 * 3600_000).getUTCHours();
  const o = organization.findOrganization('Org Welcome');
  assert.ok(o);
  organization.updateOrgConfig(o.id, { quietStart: h, quietEnd: (h + 1) % 24 });

  const conn = mockConn();
  await GroupParticipants(conn, event); // add di dalam jam tenang
  assert.equal(conn.terkirim.length, 0);

  organization.updateOrgConfig(o.id, { quietStart: null, quietEnd: null });
});
