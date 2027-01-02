// Test command edukasi & bahasa.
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

test('edukasi: pengguna free ditolak (yang premium)', async () => {
  for (const cmd of ['kbi', 'jawabkbi', 'latihaksara', 'jawabaksara', 'peribahasa2', 'jawabperibahasa', 'olim']) {
    const { ctx: c, sent } = ctx(cmd, { isPremium: false });
    await handle(c);
    assert.equal(sent.premium.length, 1, cmd);
  }
});

test('.kbi & .jawabkbi: siklus', async () => {
  const mulai = ctx('kbi 3');
  await handle(mulai.ctx);
  assert.match(mulai.sent.reply[0], /A\./);

  const jawab = ctx('jawabkbi A');
  await handle(jawab.ctx);
  assert.match(jawab.sent.reply[0], /Benar|Salah/);

  const batal = ctx('kbi batal');
  await handle(batal.ctx);
  assert.match(batal.sent.reply[0], /dibatalkan|Tidak ada/);
});

test('.latihaksara & .jawabaksara: opsi aksara Jawa', async () => {
  const mulai = ctx('latihaksara');
  await handle(mulai.ctx);
  assert.match(mulai.sent.reply[0], /1\.|aksara|Aksara/i);
  assert.ok(/\uA980-\uA9DF/.test('') || /[\uA980-\uA9DF]/.test(mulai.sent.reply[0]), 'harus ada glyph aksara Jawa');

  const jawab = ctx('jawabaksara 1');
  await handle(jawab.ctx);
  assert.match(jawab.sent.reply[0], /Benar|Salah/);
});

test('.kamujawa & .kamussunda & .kamudll', async () => {
  const jawa = ctx('kamujawa ana');
  await handle(jawa.ctx);
  assert.ok(jawa.sent.reply[0].length > 10);

  const sunda = ctx('kamussunda urang');
  await handle(sunda.ctx);
  assert.ok(sunda.sent.reply[0].length > 10);

  const jawaSalah = ctx('kamujawa zzzqqq');
  await handle(jawaSalah.ctx);
  assert.match(jawaSalah.sent.reply[0], /❌/);

  const list = ctx('kamudll');
  await handle(list.ctx);
  assert.match(list.sent.reply[0], /betawi|minang/i);

  const dll = ctx('kamudll minang makan');
  await handle(dll.ctx);
  assert.ok(dll.sent.reply[0].length > 5);
});

test('.peribahasa2 & .jawabperibahasa & .olim', async () => {
  const mulai = ctx('peribahasa2 3');
  await handle(mulai.ctx);
  assert.match(mulai.sent.reply[0], /A\./);

  const jawab = ctx('jawabperibahasa A');
  await handle(jawab.ctx);
  assert.match(jawab.sent.reply[0], /Benar|Salah/);

  const olim = ctx('olim sd');
  await handle(olim.ctx);
  assert.match(olim.sent.reply[0], /Soal 1/);

  const olimJawab = ctx('olim 1');
  await handle(olimJawab.ctx);
  assert.match(olimJawab.sent.reply[0], /Benar|Salah|angka/i);

  const olimBatal = ctx('olim batal');
  await handle(olimBatal.ctx);
  assert.match(olimBatal.sent.reply[0], /dibatalkan|Tidak ada/);

  const levelSalah = ctx('olim sma');
  await handle(levelSalah.ctx);
  assert.match(levelSalah.sent.reply[0], /Tidak ada|campur|Pilih/i);
});
