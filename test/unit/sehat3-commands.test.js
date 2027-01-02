// Test command kesehatan harian.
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
    m: { chat: '6281@s.whatsapp.net', sender: '628100@s.whatsapp.net', key: { id: 'x' } },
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

test('sehat3: pengguna free ditolak', async () => {
  for (const cmd of ['logmakan', 'lemak', 'diabetes', 'olahraga2', 'sleeplog', 'mpasi']) {
    const { ctx: c, sent } = ctx(cmd, { isPremium: false });
    await handle(c);
    assert.equal(sent.premium.length, 1, cmd);
  }
});

test('.logmakan: catat, lihat, bersih', async () => {
  const catat = ctx('logmakan nasi goreng 450');
  await handle(catat.ctx);
  assert.match(catat.sent.reply[0], /450/);

  const lihat = ctx('logmakan lihat');
  await handle(lihat.ctx);
  assert.match(lihat.sent.reply[0], /nasi goreng/);

  await handle(ctx('logmakan bersih').ctx);
  const kosong = ctx('logmakan lihat');
  await handle(kosong.ctx);
  assert.match(kosong.sent.reply[0], /Belum ada/);
});

test('.lemak & .diabetes', async () => {
  const laki = ctx('lemak l 85 38 175');
  await handle(laki.ctx);
  assert.match(laki.sent.reply[0], /%/i);

  const perempuan = ctx('lemak p 90 35 165 100');
  await handle(perempuan.ctx);
  assert.match(perempuan.sent.reply[0], /%/i);

  const salah = ctx('lemak l 30 38 175');
  await handle(salah.ctx);
  assert.match(salah.sent.reply[0], /❌/);

  const diabetes = ctx('diabetes 45 28 ya ya tidak');
  await handle(diabetes.ctx);
  assert.match(diabetes.sent.reply[0], /tinggi|sedang|rendah/i);

  const diabetesSehat = ctx('diabetes 20 21 tidak tidak ya');
  await handle(diabetesSehat.ctx);
  assert.match(diabetesSehat.sent.reply[0], /rendah/i);
});

test('.senam & .olahraga2 & .sleeplog & .mpasi', async () => {
  const pagi = ctx('senam pagi');
  await handle(pagi.ctx);
  assert.match(pagi.sent.reply[0], /1\./);

  const kerja = ctx('senam kerja');
  await handle(kerja.ctx);
  assert.match(kerja.sent.reply[0], /detik|durasi/i);

  const olahraga = ctx('olahraga2 4 kardio');
  await handle(olahraga.ctx);
  assert.match(olahraga.sent.reply[0], /istirahat|latihan/i);

  const tidur = ctx('sleeplog 22:00 05:30');
  await handle(tidur.ctx);
  assert.match(tidur.sent.reply[0], /7\.5|7,5/);

  const rata = ctx('sleeplog rata');
  await handle(rata.ctx);
  assert.match(rata.sent.reply[0], /rata/i);

  const mpasi = ctx('mpasi 8');
  await handle(mpasi.ctx);
  assert.match(mpasi.sent.reply[0], /makan/i);

  const prinsip = ctx('mpasi prinsip');
  await handle(prinsip.ctx);
  assert.match(prinsip.sent.reply[0], /7\./);

  const mpasiSalah = ctx('mpasi 100');
  await handle(mpasiSalah.ctx);
  assert.match(mpasiSalah.sent.reply[0], /❌/);
});
