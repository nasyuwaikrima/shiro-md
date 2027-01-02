// Test panel statistik owner.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { importWithTestData } from '../helper.js';

const { 'owner-panel': ownerPanel, utility } = await importWithTestData([
  'src/lib/users.js',
  'src/lib/groups.js',
  'src/commands/fitur/owner-panel.js',
  'src/commands/utility.js',
]);
const handle = utility.handle;

function ctx(overrides = {}) {
  const sent = { reply: /** @type {string[]} */ ([]), premium: /** @type {string[]} */ ([]) };
  return {
    ctx: {
      m: { chat: '6281@s.whatsapp.net', sender: '628100@s.whatsapp.net', key: { id: 'x' } },
      sock: { sendMessage: async () => ({}) },
      text: '',
      args: [],
      command: 'panelowner',
      isOwner: true,
      isPremium: false,
      isGroup: false,
      reply: async (t) => sent.reply.push(t),
      alert: { card: async () => ({}), premiumAlert: async (t) => sent.premium.push(t) },
      ...overrides,
    },
    sent,
  };
}

test('panelowner: owner melihat ringkasan lengkap', async () => {
  const { ctx: c, sent } = ctx();
  await handle(c);
  assert.match(sent.reply[0], /PANEL OWNER/);
  assert.match(sent.reply[0], /Uptime/);
  assert.match(sent.reply[0], /Pengguna/);
  assert.match(sent.reply[0], /700\/700/);
});

test('panelowner: non-owner ditolak', async () => {
  const { ctx: c, sent } = ctx({ isOwner: false });
  await handle(c);
  assert.match(sent.premium[0], /owner/i);
});

test('panelowner: return true supaya tidak jatuh ke case lain', async () => {
  const { ctx: c } = ctx();
  const hasil = await ownerPanel.default(c);
  assert.equal(hasil, true);
});
