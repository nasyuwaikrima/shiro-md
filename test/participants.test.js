// Test handler event group-participants: Baileys 7 mengirim participants
// sebagai objek {id, pn, lid} — crash jid.split dulu (welcome diam saja).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { importWithTestData } from './helper.js';

const { participants, groups, users } = await importWithTestData([
  'src/lib/participants.js',
  'src/lib/groups.js',
  'src/lib/users.js',
]);

function mockConn() {
  const terkirim = [];
  return {
    terkirim,
    groupMetadata: async () => ({
      subject: 'Grup Jahit',
      participants: [{ id: 'a@s.whatsapp.net' }, { id: 'b@s.whatsapp.net' }],
    }),
    profilePictureUrl: async () => 'http://x/y.jpg',
    sendMessage: async (_j, c) => {
      terkirim.push(c);
      return {};
    },
  };
}

test('welcome: participants bentuk objek (Baileys 7) tidak crash & terkirim', async () => {
  const conn = mockConn();
  await participants.default(conn, {
    id: 'g@g.us',
    participants: [{ id: 'baru@s.whatsapp.net', pn: 'baru@s.whatsapp.net' }],
    action: 'add',
    author: 'admin@s.whatsapp.net',
  });
  assert.equal(conn.terkirim.length, 1);
  assert.match(conn.terkirim[0].text, /Selamat datang @baru di \*Grup Jahit\*/);
  assert.deepEqual(conn.terkirim[0].mentions, ['baru@s.whatsapp.net']);
});

test('welcome: participants bentuk string (bentuk lama) tetap jalan', async () => {
  const conn = mockConn();
  await participants.default(conn, {
    id: 'g@g.us',
    participants: ['baru@s.whatsapp.net'],
    action: 'add',
    author: 'admin@s.whatsapp.net',
  });
  assert.equal(conn.terkirim.length, 1);
});

test('goodbye terkirim saat action remove', async () => {
  const conn = mockConn();
  await participants.default(conn, {
    id: 'g@g.us',
    participants: ['pergi@s.whatsapp.net'],
    action: 'remove',
    author: 'admin@s.whatsapp.net',
  });
  assert.match(conn.terkirim[0].text, /Selamat tinggal @pergi/);
});

test('welcome custom per grup: placeholder {user} {grup} {total} terganti', async () => {
  groups.setCustomWelcome('g@g.us', 'Halo {user}, grup {grup} sekarang {total} orang');
  const conn = mockConn();
  await participants.default(conn, {
    id: 'g@g.us',
    participants: ['baru@s.whatsapp.net'],
    action: 'add',
    author: 'admin@s.whatsapp.net',
  });
  assert.equal(conn.terkirim[0].text, 'Halo @baru, grup Grup Jahit sekarang 2 orang');
  groups.setCustomWelcome('g@g.us', null);
});

test('JID LID: teks tetap terkirim, mention dibiarkan kosong (anti drop senyap)', async () => {
  const conn = mockConn();
  await participants.default(conn, {
    id: 'g@g.us',
    participants: ['99abc123@lid'],
    action: 'add',
    author: 'admin@s.whatsapp.net',
  });
  assert.equal(conn.terkirim.length, 1);
  assert.deepEqual(conn.terkirim[0].mentions, []);
});
