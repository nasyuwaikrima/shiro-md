// Test command game grup: .kata .hewan .liga .streak .skor .catur .duel
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { importWithTestData } from '../helper.js';

const { utility } = await importWithTestData(['src/commands/utility.js']);
const handle = utility.handle;
const { kataDaerahAktif, hewanAktif } = await import('../../src/lib/games-more3.js');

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

test('game3: pengguna free ditolak', async () => {
  for (const cmd of ['bahasa', 'hewan', 'liga', 'skor', 'catur', 'duel']) {
    const { ctx: c, sent } = ctx(cmd, { isPremium: false });
    await handle(c);
    assert.equal(sent.premium.length, 1, cmd);
  }
});

test('.kata & .hewan: mulai, jawab dari sesi, selesai', async () => {
  const kata = ctx('bahasa');
  await handle(kata.ctx);
  assert.match(kata.sent.reply[0], /kata daerah/i);
  const sesiKata = kataDaerahAktif('6281@s.whatsapp.net');
  assert.ok(sesiKata);
  const benar = ctx(`bahasa ${sesiKata.jawaban}`);
  await handle(benar.ctx);
  assert.match(benar.sent.reply[0], /BENAR/);

  const hewan = ctx('hewan');
  await handle(hewan.ctx);
  assert.match(hewan.sent.reply[0], /Tebak hewan/i);
  const sesiHewan = hewanAktif('6281@s.whatsapp.net');
  assert.ok(sesiHewan);
  const salah = ctx('hewan zebra');
  await handle(salah.ctx);
  assert.match(salah.sent.reply[0], /Salah/);
});

test('.liga & .streak & .skor', async () => {
  const mulai = ctx('liga mulai Musim Uji');
  await handle(mulai.ctx);
  assert.match(mulai.sent.reply[0], /dimulai/i);

  const catat = ctx('liga catat 1 50');
  await handle(catat.ctx);
  assert.match(catat.sent.reply[0], /total 50/);

  const top = ctx('liga top');
  await handle(top.ctx);
  assert.match(top.sent.reply[0], /628100|1\./);

  const akhiri = ctx('liga akhiri');
  await handle(akhiri.ctx);
  assert.match(akhiri.sent.reply[0], /Juara/);

  const streak = ctx('streak 1');
  await handle(streak.ctx);
  assert.match(streak.sent.reply[0], /streak/i);
  const dobel = ctx('streak 1');
  await handle(dobel.ctx);
  assert.match(dobel.sent.reply[0], /❌/);

  await handle(ctx('skor set tictactoe 1 5').ctx);
  const skor = ctx('skor top tictactoe');
  await handle(skor.ctx);
  assert.match(skor.sent.reply[0], /🎯/);
});

test('.catur & .duel', async () => {
  const catur = ctx('catur');
  await handle(catur.ctx);
  assert.match(catur.sent.reply[0], /Mate in 1|♟️/);
  assert.match(catur.sent.reply[0], /♔|♚/);

  // Salah dulu 2× → solusi terungkap
  await handle(ctx('catur a7a8').ctx);
  const salah2 = ctx('catur b2b3');
  await handle(salah2.ctx);
  assert.match(salah2.sent.reply[0], /Solusinya|solusi/i);

  await handle(ctx('duel batal').ctx);
  const duel = ctx('duel 1 2');
  await handle(duel.ctx);
  assert.match(duel.sent.reply[0], /Duel kuis/i);

  const jawab = ctx('duel A');
  await handle(jawab.ctx);
  assert.match(jawab.sent.reply[0], /Benar|Salah/);

  const status = ctx('duel status');
  await handle(status.ctx);
  assert.match(status.sent.reply[0], /Skor/);
});
