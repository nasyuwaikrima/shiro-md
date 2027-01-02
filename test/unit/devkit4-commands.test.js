// Test command devkit web & encode.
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

test('.metaseo: generate tag meta lengkap', async () => {
  const { ctx: c, sent } = ctx('metaseo Toko Kue Nusantara | Kue basah dan kering | https://kue.id | https://kue.id/foto.jpg');
  await handle(c);
  assert.match(sent.reply[0], /og:title/);
  assert.match(sent.reply[0], /Kue basah/);
});

test('.metaseo: tanpa argumen → pesan format', async () => {
  const { ctx: c, sent } = ctx('metaseo');
  await handle(c);
  assert.match(sent.reply[0], /❌/);
});

test('.mermaid: flow & jenis tak dikenal', async () => {
  const { ctx: c, sent } = ctx('mermaid flow A->B');
  await handle(c);
  assert.match(sent.reply[0], /graph TD/);

  const salah = ctx('mermaid ular');
  await handle(salah.ctx);
  assert.match(salah.sent.reply[0], /❌/);
});

test('.telpon: valid ID & invalid', async () => {
  const { ctx: c, sent } = ctx('telpon 081234567890');
  await handle(c);
  assert.match(sent.reply[0], /\+6281234567890/);

  const pendek = ctx('telpon 123');
  await handle(pendek.ctx);
  assert.match(pendek.sent.reply[0], /❌/);
});

test('.lorem & .terbilang & .terbilangrp & .romawi', async () => {
  const { ctx: c, sent } = ctx('lorem 2 3');
  await handle(c);
  assert.ok(sent.reply[0].split('\n\n').length === 2);

  const ter = ctx('terbilang 1500000');
  await handle(ter.ctx);
  assert.match(ter.sent.reply[0], /satu juta lima ratus ribu/i);

  const terRp = ctx('terbilangrp 1500000');
  await handle(terRp.ctx);
  assert.match(terRp.sent.reply[0], /Rp 1\.500\.000/);

  const romawi = ctx('romawi 2026');
  await handle(romawi.ctx);
  assert.match(romawi.sent.reply[0], /MMXXVI/);

  const romawiBalik = ctx('romawi MCMXCIV');
  await handle(romawiBalik.ctx);
  assert.match(romawiBalik.sent.reply[0], /1994/);
});

test('.b32 & .b58 & .rot13 round-trip', async () => {
  const enc = ctx('b32 enc halo');
  await handle(enc.ctx);
  const kode = enc.sent.reply[0].match(/`([^`]+)`/)?.[1] || '';
  const dec = ctx(`b32 dec ${kode}`);
  await handle(dec.ctx);
  assert.match(dec.sent.reply[0], /halo/);

  const b58 = ctx('b58 enc hello');
  await handle(b58.ctx);
  assert.match(b58.sent.reply[0], /Cn8eVZg/);

  const rot = ctx('rot13 halo');
  await handle(rot.ctx);
  assert.match(rot.sent.reply[0], /unyb/i);
});

test('.envkit: template node & error', async () => {
  const { ctx: c, sent } = ctx('envkit node');
  await handle(c);
  assert.match(sent.reply[0], /PORT/);

  const salah = ctx('envkit cobol');
  await handle(salah.ctx);
  assert.match(salah.sent.reply[0], /❌/);
});
