// Test latihan pernapasan lokal: pola/alias, panduan langkah, dan command
// premium .napas.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { importWithTestData } from '../helper.js';

const { napas, utility } = await importWithTestData([
  'src/lib/napas.js',
  'src/commands/utility.js',
]);

test('resolvePola: alias dan daftar pola', () => {
  assert.equal(napas.resolvePola('Tenang'), 'tenang');
  assert.equal(napas.resolvePola('kotak'), 'tenang');
  assert.equal(napas.resolvePola('4-7-8'), '478');
  assert.equal(napas.resolvePola('tidur'), '478');
  assert.equal(napas.resolvePola('relaksasi'), 'relax');
  assert.equal(napas.resolvePola('ngawur'), null);
  assert.equal(napas.resolvePola(''), null);

  const list = napas.listPola();
  assert.equal(list.length, 4);
  assert.ok(list.every((p) => p.totalDetik > 0));
  assert.equal(list.find((p) => p.key === 'tenang').ronde, 4);
});

test('formatNapas: langkah bernomor, ronde, dan disclaimer', () => {
  const out = napas.formatNapas('tenang');
  assert.match(out, /🌬️ \*Latihan Napas — Kotak \(box breathing\)\*/);
  assert.ok(out.includes('1. Tarik napas lewat hidung — 4 detik'));
  assert.ok(out.includes('4. Tahan (paru kosong) — 4 detik'));
  assert.ok(out.includes('Ulangi : 4 kali (16 detik/ronde)'));
  assert.match(out, /bukan terapi medis/);

  const pola478 = napas.formatNapas('478');
  assert.ok(pola478.includes('Tahan napas — 7 detik'));
  assert.ok(pola478.includes('Buang napas lewat mulut — 8 detik'));

  assert.throws(() => napas.formatNapas('ngawur'), /Pola "ngawur" tidak dikenal/);
});

function ctxNapas(text, overrides = {}) {
  const sent = {
    reply: /** @type {string[]} */ ([]),
    premium: /** @type {string[]} */ ([]),
  };
  const trimmed = String(text).trim();
  const head = trimmed.match(/^(\S+)(?:\s+([\s\S]*))?$/);
  const rest = head?.[2] || '';
  const parts = rest ? rest.split(/\s+/).filter(Boolean) : [];
  const ctx = {
    m: { chat: '6281@s.whatsapp.net', sender: '6281@s.whatsapp.net', key: { id: 'x' } },
    sock: { sendMessage: async () => ({}) },
    text: rest,
    args: parts,
    command: (head?.[1] || '').toLowerCase(),
    isPremium: true,
    isOwner: false,
    reply: async (t) => sent.reply.push(t),
    alert: {
      card: async () => ({}),
      premiumAlert: async (t) => sent.premium.push(t),
    },
    ...overrides,
  };
  return { ctx, sent };
}

test('.napas: pengguna free ditolak dengan promo premium', async () => {
  for (const cmd of ['napas tenang', 'napas 478', 'napas', 'napas list']) {
    const { ctx, sent } = ctxNapas(cmd, { isPremium: false });
    await utility.handle(ctx);
    assert.equal(sent.premium.length, 1, cmd);
    assert.match(sent.premium[0], /premium/i);
    assert.equal(sent.reply.length, 0, cmd);
  }
});

test('.napas: list, pola, alias, dan validasi', async () => {
  const list = ctxNapas('napas list');
  await utility.handle(list.ctx);
  assert.match(list.sent.reply[0], /Pola Napas/);
  assert.ok(list.sent.reply[0].includes('tenang — Kotak (box breathing)'));
  assert.ok(list.sent.reply[0].includes('.napas 478'));

  const tenang = ctxNapas('napas tenang');
  await utility.handle(tenang.ctx);
  assert.match(tenang.sent.reply[0], /🌬️ \*Latihan Napas — Kotak/);
  assert.match(tenang.sent.reply[0], /bukan terapi medis/);

  const alias = ctxNapas('napas tidur');
  await utility.handle(alias.ctx);
  assert.match(alias.sent.reply[0], /4-7-8 \(membantu tidur\)/);

  const salah = ctxNapas('napas ngawur');
  await utility.handle(salah.ctx);
  assert.match(salah.sent.reply[0], /❌ Pola "ngawur" tidak dikenal/);
});
