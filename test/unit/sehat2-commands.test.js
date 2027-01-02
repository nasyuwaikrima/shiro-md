// Test command kesehatan lanjutan.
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
    m: { chat: '6281@s.whatsapp.net', sender: '628123@s.whatsapp.net', key: { id: 'x' } },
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

test('sehat2: pengguna free ditolak', async () => {
  for (const cmd of ['1rm', 'tantangan', 'mealkalori', 'imtanak', 'tidursehat', 'detak']) {
    const { ctx: c, sent } = ctx(cmd, { isPremium: false });
    await handle(c);
    assert.equal(sent.premium.length, 1, cmd);
  }
});

test('.1rm & .zona & .mealkalori & .tidur & .imtanak', async () => {
  const rm = ctx('1rm 60 5');
  await handle(rm.ctx);
  assert.match(rm.sent.reply[0], /Epley|epley|rata/i);

  const progres = ctx('1rm 60 5 progres');
  await handle(progres.ctx);
  assert.match(progres.ctx ? progres.sent.reply[0] : '', /minggu|Minggu/i);

  const zona = ctx('detak 30 65');
  await handle(zona.ctx);
  assert.match(zona.sent.reply[0], /190/);

  const meal = ctx('mealkalori 2000 hemat');
  await handle(meal.ctx);
  assert.match(meal.ctx ? meal.sent.reply[0] : '', /Hari 1|kalori|Kalori/i);

  const tidur = ctx('tidursehat 5 30');
  await handle(tidur.ctx);
  assert.match(tidur.sent.reply[0], /tidur|Tidur/i);

  const tips = ctx('tidursehat tips');
  await handle(tips.ctx);
  assert.match(tips.sent.reply[0], /1\./);

  const imt = ctx('imtanak 18 l 9 75');
  await handle(imt.ctx);
  assert.match(imt.sent.reply[0], /gizi/i);

  const imtSalah = ctx('imtanak 999 l 9 75');
  await handle(imtSalah.ctx);
  assert.match(imtSalah.sent.reply[0], /❌/);
});

test('.tantangan & .obat & .alergi', async () => {
  const mulai = ctx('tantangan mulai pushup 500 7');
  await handle(mulai.ctx);
  assert.match(mulai.sent.reply[0], /pushup|Push/i);

  const catat = ctx('tantangan catat 100');
  await handle(catat.ctx);
  assert.match(catat.sent.reply[0], /total 100/);

  const status = ctx('tantangan');
  await handle(status.ctx);
  assert.match(status.sent.reply[0], /400|sisa/i);

  const obat = ctx('obat paracetamol');
  await handle(obat.ctx);
  assert.match(obat.sent.reply[0], /paracetamol|Paracetamol/i);

  const obatSalah = ctx('obat racun tikus ajaib');
  await handle(obatSalah.ctx);
  assert.match(obatSalah.sent.reply[0], /❌/);

  const alergi = ctx('alergi telur');
  await handle(alergi.ctx);
  assert.match(alergi.sent.reply[0], /gejala|Gejala/i);
});
