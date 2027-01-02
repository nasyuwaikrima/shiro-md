// Test command game 4.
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

test('game4: pengguna free ditolak', async () => {
  for (const cmd of ['tebakmusik', 'tod', 'pola', 'memory', 'antonim2']) {
    const { ctx: c, sent } = ctx(cmd, { isPremium: false });
    await handle(c);
    assert.equal(sent.premium.length, 1, cmd);
  }
});

test('.tebakmusik & .tebakolahraga & .tebaklagu & .surya & .tebakarti & .tebakkota & .tebaktokoh: mulai + batal', async () => {
  for (const cmd of ['tebakmusik', 'tebakolahraga', 'tebaklagu', 'surya', 'tebakarti', 'tebakkota', 'tebaktokoh']) {
    const mulai = ctx(cmd);
    await handle(mulai.ctx);
    assert.match(mulai.sent.reply[0], /A\./, cmd);

    const batal = ctx(`${cmd} batal`);
    await handle(batal.ctx);
    assert.match(batal.sent.reply[0], /dibatalkan/, cmd);
  }
});

test('.tod: mulai, jawab, selesai', async () => {
  const mulai = ctx('tod');
  await handle(mulai.ctx);
  assert.match(mulai.sent.reply[0], /truth|dare/i);

  const jawab = ctx('tod dare');
  await handle(jawab.ctx);
  assert.ok(jawab.sent.reply[0].length > 10);

  const selesai = ctx('tod selesai');
  await handle(selesai.ctx);
  assert.match(selesai.sent.reply[0], /poin|selesai/i);
});

test('.wyr & .nhie', async () => {
  const wyr = ctx('wyr');
  await handle(wyr.ctx);
  assert.match(wyr.sent.reply[0], /A:|B:/i);

  const wyrJawab = ctx('wyr A');
  await handle(wyrJawab.ctx);
  assert.ok(wyrJawab.sent.reply[0].length > 10);

  const nhie = ctx('nhie');
  await handle(nhie.ctx);
  assert.match(nhie.sent.reply[0], /Belum pernah/i);

  const nhieJawab = ctx('nhie pernah');
  await handle(nhieJawab.ctx);
  assert.ok(nhieJawab.sent.reply[0].length > 10);
});

test('.pola & .memory & .simon', async () => {
  const pola = ctx('pola');
  await handle(pola.ctx);
  assert.match(pola.sent.reply[0], /\?|pola/i);

  const polaBatal = ctx('pola batal');
  await handle(polaBatal.ctx);

  const memory = ctx('memory');
  await handle(memory.ctx);
  assert.match(memory.sent.reply[0], /deret|urut|palet/i);

  const memoryBatal = ctx('memory batal');
  await handle(memoryBatal.ctx);

  const simon = ctx('simon');
  await handle(simon.ctx);
  assert.match(simon.sent.reply[0], /SIMON/i);

  const simonBatal = ctx('simon batal');
  await handle(simonBatal.ctx);
});

test('.matcerita & .bkg & .antonim2', async () => {
  const cerita = ctx('matcerita sd');
  await handle(cerita.ctx);
  assert.match(cerita.sent.reply[0], /Soal|soal|\?/);

  const ceritaBatal = ctx('matcerita batal');
  await handle(ceritaBatal.ctx);

  const bkg = ctx('bkg batu');
  await handle(bkg.ctx);
  assert.match(bkg.sent.reply[0], /batu|menang|kalah|seri/i);

  const bkgSkor = ctx('bkg skor');
  await handle(bkgSkor.ctx);
  assert.match(bkgSkor.sent.reply[0], /menang|seri/i);

  const antonim = ctx('antonim2');
  await handle(antonim.ctx);
  assert.ok(antonim.sent.reply[0].length > 5);

  const antonimBatal = ctx('antonim2 batal');
  await handle(antonimBatal.ctx);
});
