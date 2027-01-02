// Test command keuangan pribadi: .renovasi .budget .danadarurat .asuransijiwa .dendapajak .kreditkartu .nikah .pensiun .rumahbiaya
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { importWithTestData } from '../helper.js';

const { utility } = await importWithTestData(['src/commands/utility.js']);
const handle = utility.handle;

function ctx(text, overrides = {}) {
  const sent = {
    reply: /** @type {string[]} */ ([]),
    premium: /** @type {string[]} */ ([]),
  };
  const trimmed = String(text).trim();
  const head = trimmed.match(/^(\S+)(?:\s+([\s\S]*))?$/);
  const rest = head?.[2] || '';
  const parts = rest ? rest.split(/\s+/).filter(Boolean) : [];
  const c = {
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
  return { ctx: c, sent };
}

test('dana: pengguna free ditolak', async () => {
  for (const cmd of ['renovasi', 'budget', 'danadarurat', 'asuransijiwa', 'dendapajak', 'kreditkartu', 'nikah', 'pensiun', 'rumahbiaya']) {
    const { ctx: c, sent } = ctx(cmd, { isPremium: false });
    await handle(c);
    assert.equal(sent.premium.length, 1, cmd);
  }
});

test('.renovasi & .budget', async () => {
  const renov = ctx('renovasi 120 sedang');
  await handle(renov.ctx);
  assert.match(renov.sent.reply[0], /Rp 300\.000\.000/); // 120 × 2.5jt

  const denganItem = ctx('renovasi 50 ringat?');
  await handle(denganItem.ctx);
  assert.match(denganItem.sent.reply[0], /❌/); // tingkat salah tulis

  const budget = ctx('budget 10000000');
  await handle(budget.ctx);
  assert.match(budget.sent.reply[0], /Rp 5\.000\.000/); // 50% kebutuhan

  const cek = ctx('budget cek 10000000 7000000');
  await handle(cek.ctx);
  assert.match(cek.sent.reply[0], /waspada/i);

  const budgetSalah = ctx('budget 10000000 60 60 20');
  await handle(budgetSalah.ctx);
  assert.match(budgetSalah.sent.reply[0], /❌/);
});

test('.danadarurat & .asuransijiwa & .dendapajak', async () => {
  const dd = ctx('danadarurat 3000000 freelance');
  await handle(dd.ctx);
  assert.match(dd.sent.reply[0], /Rp 27\.000\.000/); // 9 bulan

  const asuransi = ctx('asuransijiwa 120000000 2');
  await handle(asuransi.ctx);
  assert.match(asuransi.sent.reply[0], /Rp 1\.200\.000\.000/); // 10×

  const denda = ctx('dendapajak 2000000 45');
  await handle(denda.ctx);
  assert.match(denda.sent.reply[0], /Rp 80\.000/); // 2 bulan × 2% × 2jt
  assert.match(denda.sent.reply[0], /bulan/i);
});

test('.kreditkartu & .nikah & .pensiun & .rumahbiaya', async () => {
  const kartu = ctx('kreditkartu 5000000');
  await handle(kartu.ctx);
  assert.match(kartu.sent.reply[0], /Rp 500\.000/); // min 10%

  const nikah = ctx('nikah standar');
  await handle(nikah.ctx);
  assert.match(nikah.sent.reply[0], /Rp 50\.000\.000/);

  const pensiun = ctx('pensiun 30 55 3000000');
  await handle(pensiun.ctx);
  assert.match(pensiun.sent.reply[0], /Rp/);

  const rumah = ctx('rumahbiaya 1000000000');
  await handle(rumah.ctx);
  assert.match(rumah.sent.reply[0], /Rp 1\.075\.000\.000/); // harga + 7.5%

  const rumahJual = ctx('rumahbiaya 1000000000 jual 3');
  await handle(rumahJual.ctx);
  assert.match(rumahJual.sent.reply[0], /Rp 970\.000\.000/); // harga − 3%
});
