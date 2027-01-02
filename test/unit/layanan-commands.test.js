// Test command layanan publik (bank statis + mock fetch).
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

test('layanan: .resi & .kereta & .lowongan & .beasiswa', async () => {
  const resi = ctx('resi jne | JX0123456789');
  await handle(resi.ctx);
  assert.match(resi.sent.reply[0], /jne\.co\.id|JX0123456789/i);

  const kereta = ctx('kereta jakarta');
  await handle(kereta.ctx);
  assert.match(kereta.sent.reply[0], /Argo|Bandung|kai\.id/i);

  const lowongan = ctx('lowongan programmer');
  await handle(lowongan.ctx);
  assert.match(lowongan.sent.reply[0], /programmer|JobStreet|Glints/i);

  const beasiswa = ctx('beasiswa lpdp');
  await handle(beasiswa.ctx);
  assert.match(beasiswa.sent.reply[0], /LPDP/i);
});

test('layanan: .imei & .tariftol & .krl & .transjakarta & .kapal', async () => {
  const imei = ctx('imei 490154203237518');
  await handle(imei.ctx);
  assert.match(imei.sent.reply[0], /valid|Luhn|490154/i);

  const imeiSalah = ctx('imei 490154203237519');
  await handle(imeiSalah.ctx);
  assert.match(imeiSalah.sent.reply[0], /Tidak valid/i);

  const tol = ctx('tariftol cipularang');
  await handle(tol.ctx);
  assert.match(tol.sent.reply[0], /Golongan|Rp/i);

  const krl = ctx('krl bogor');
  await handle(krl.ctx);
  assert.match(krl.sent.reply[0], /Bogor|Commuter|operasional/i);

  const tj = ctx('transjakarta 1');
  await handle(tj.ctx);
  assert.match(tj.sent.reply[0], /Koridor|Blok/i);

  const kapal = ctx('kapal merak');
  await handle(kapal.ctx);
  assert.match(kapal.sent.reply[0], /Bakauheni|ferizy/i);

  const bus = ctx('bus bandung');
  await handle(bus.ctx);
  assert.match(bus.sent.reply[0], /Jakarta–Bandung|Cipularang/i);

  const busSalah = ctx('bus planet mars');
  await handle(busSalah.ctx);
  assert.match(busSalah.sent.reply[0], /❌/);
});

test('layanan: input salah → pesan jelas', async () => {
  const resiSalah = ctx('resi kurirmisterius | ABC123');
  await handle(resiSalah.ctx);
  assert.match(resiSalah.sent.reply[0], /❌/);

  const imeiPendek = ctx('imei 123');
  await handle(imeiPendek.ctx);
  assert.match(imeiPendek.sent.reply[0], /Tidak valid/i);
});
