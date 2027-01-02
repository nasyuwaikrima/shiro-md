// Test command islam fiqih.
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

test('.fiqih & .haji & .manasik & .wird & .juzamma', async () => {
  const fiqih = ctx('fiqih tayammum');
  await handle(fiqih.ctx);
  assert.match(fiqih.sent.reply[0], /tayammum|Tayammum/i);

  const fiqihSalah = ctx('fiqih zzzqqq');
  await handle(fiqihSalah.ctx);
  assert.match(fiqihSalah.sent.reply[0], /❌/);

  const umrah = ctx('haji umrah');
  await handle(umrah.ctx);
  assert.match(umrah.sent.reply[0], /thawaf|Thawaf/i);

  const haji = ctx('haji haji');
  await handle(haji.ctx);
  assert.match(haji.sent.reply[0], /wukuf|Wukuf/i);

  const manasik = ctx('manasik talbiyah');
  await handle(manasik.ctx);
  assert.match(manasik.sent.reply[0], /labbaik|Labbaik/i);

  const wird = ctx('wird pagi');
  await handle(wird.ctx);
  assert.match(wird.sent.reply[0], /◉/);

  const juz = ctx('juzamma 78');
  await handle(juz.ctx);
  assert.match(juz.sent.reply[0], /An-Naba|Naba/i);
});

test('.tajwid: pelajari, kuis, jawab, batal', async () => {
  const pelajari = ctx('tajwid ikhfa');
  await handle(pelajari.ctx);
  assert.match(pelajari.sent.reply[0], /ikhfa|Ikhfa/i);

  const mulai = ctx('tajwid mulai');
  await handle(mulai.ctx);
  assert.match(mulai.sent.reply[0], /A\./);

  const jawab = ctx('tajwid A');
  await handle(jawab.ctx);
  assert.match(jawab.sent.reply[0], /Benar|Salah/i);

  const batal = ctx('tajwid batal');
  await handle(batal.ctx);
  assert.match(batal.sent.reply[0], /dibatalkan|Tidak ada/);

  const salah = ctx('tajwid zzzqqq');
  await handle(salah.ctx);
  assert.match(salah.sent.reply[0], /❌/);
});
