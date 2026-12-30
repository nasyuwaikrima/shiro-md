// Test preferensi .senyap — tagall/hidetag menghormati opt-out per user.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { importWithTestData } from '../helper.js';

const { group, users } = await importWithTestData([
  'src/commands/group.js',
  'src/lib/users.js',
]);

function buatCtx(overrides = {}) {
  const terkirim = [];
  const ctx = {
    command: 'tagall',
    args: [],
    text: 'rapat',
    q: 'rapat',
    m: { chat: 'g@us', key: { id: 'x' } },
    sock: {
      sendMessage: async (j, c) => {
        terkirim.push(c);
      },
    },
    participants: [
      { id: '6281@s.whatsapp.net' },
      { id: '6282@s.whatsapp.net' }, // akan .senyap
      { id: '6283@s.whatsapp.net' },
    ],
    reply: async () => {},
    alert: { send: async () => {} },
    mess: { group: 'khusus grup', admin: 'admin only', botadmin: 'bot admin' },
    isGroup: true,
    isAdmins: true,
    isOwner: false,
    isBotAdmins: true,
    ...overrides,
  };
  return { ctx, terkirim };
}

test('tagall: anggota yang .senyap tidak di-tag', async () => {
  users.toggleMention('6282@s.whatsapp.net');

  const { ctx, terkirim } = buatCtx();
  const handled = await group.handle(ctx);
  assert.equal(handled, true);

  const mentions = terkirim[0].mentions;
  assert.ok(mentions.includes('6281@s.whatsapp.net'));
  assert.ok(!mentions.includes('6282@s.whatsapp.net'));
  assert.ok(mentions.includes('6283@s.whatsapp.net'));
  // teks juga tidak menyebut nomor yang senyap
  assert.doesNotMatch(terkirim[0].text, /@6282/);
});

test('hidetag: preferensi yang sama berlaku', async () => {
  const { ctx, terkirim } = buatCtx({ command: 'h', q: 'info singkat' });
  await group.handle(ctx);
  assert.ok(!terkirim[0].mentions.includes('6282@s.whatsapp.net'));
});

test('opt-out bersifat global per user, bukan per grup', async () => {
  // 6282 tetap senyap walau profil dicek ulang (getUser dari users.json)
  assert.equal(users.getUser('6282@s.whatsapp.net').mentionOff, true);
  users.toggleMention('6282@s.whatsapp.net');
  assert.equal(users.getUser('6282@s.whatsapp.net').mentionOff, false);
});
