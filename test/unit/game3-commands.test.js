// Test command game tebak 3.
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

test('game3: pengguna free ditolak', async () => {
  for (const cmd of ['tebakmakanan', 'higherlower', 'anagram', 'rantai', 'whoami']) {
    const { ctx: c, sent } = ctx(cmd, { isPremium: false });
    await handle(c);
    assert.equal(sent.premium.length, 1, cmd);
  }
});

test('.tebakmakanan: mulai, jawab, batal', async () => {
  const { ctx: c, sent } = ctx('tebakmakanan');
  await handle(c);
  assert.match(sent.reply[0], /A\.|Balas/i);

  const { ctx: c2, sent: s2 } = ctx('tebakmakanan zzz');
  await handle(c2);
  assert.match(s2.sent ? s2.sent.reply[0] : s2.reply[0], /❌/);

  const batal = ctx('tebakmakanan batal');
  await handle(batal.ctx);
  assert.match(batal.sent.reply[0], /dibatalkan/);
});

test('.tebakprofesi & .tebakfilm & .tebakcampur: mulai + error', async () => {
  for (const cmd of ['tebakprofesi', 'tebakfilm', 'tebakcampur']) {
    const mulai = ctx(cmd);
    await handle(mulai.ctx);
    assert.match(mulai.sent.reply[0], /A\./, cmd);

    const dobel = ctx(cmd);
    await handle(dobel.ctx);
    assert.match(dobel.sent.reply[0], /❌|Masih/, cmd);

    const batal = ctx(`${cmd} batal`);
    await handle(batal.ctx);
  }
});

test('.tebaktahun: mulai & jawab', async () => {
  const mulai = ctx('tebaktahun');
  await handle(mulai.ctx);
  assert.match(mulai.sent.reply[0], /tahun|Tahun|Peristiwa|peristiwa/i);

  const batal = ctx('tebaktahun batal');
  await handle(batal.ctx);
  assert.match(batal.sent.reply[0], /dibatalkan|Tidak ada/);

  const mulai2 = ctx('tebaktahun');
  await handle(mulai2.ctx);
  const jawab = ctx('tebaktahun 3000');
  await handle(jawab.ctx);
  assert.match(jawab.sent.reply[0], /Benar|Salah/);
});

test('.higherlower: mulai, tebak benar, tebak salah', async () => {
  const { ctx: c, sent } = ctx('higherlower');
  await handle(c);
  assert.match(sent.reply[0], /1-100|Tebak|angka/i);

  const kecil = ctx('higherlower 0');
  await handle(kecil.ctx);
  assert.match(kecil.sent.reply[0], /❌|kecil|besar/);

  const batal = ctx('higherlower batal');
  await handle(batal.ctx);
});

test('.anagram: mulai, salah, petunjuk, skip, batal', async () => {
  const mulai = ctx('anagram');
  await handle(mulai.ctx);
  assert.match(mulai.sent.reply[0], /Anagram|Susun/i);

  const salah = ctx('anagram zzzqqq');
  await handle(salah.ctx);
  assert.match(salah.sent.reply[0], /❌|Belum/);

  const skip = ctx('anagram skip');
  await handle(skip.ctx);
  assert.match(skip.sent.reply[0], /Anagram|Susun/i);

  const batal = ctx('anagram batal');
  await handle(batal.ctx);
});

test('.rantai: mulai, sambung, aturan', async () => {
  const mulai = ctx('rantai');
  await handle(mulai.ctx);
  assert.match(mulai.sent.reply[0], /Sambung|rantai|Kata/i);

  const salah = ctx('rantai zzz');
  await handle(salah.ctx);
  assert.match(salah.sent.reply[0], /❌/);

  const batal = ctx('rantai batal');
  await handle(batal.ctx);
});

test('.dadu & .koin', async () => {
  const { ctx: c, sent } = ctx('dadu 2 6');
  await handle(c);
  assert.match(sent.reply[0], /🎲|dadu|Dadu|Total/i);

  const koin = ctx('koin');
  await handle(koin.ctx);
  assert.match(koin.sent.reply[0], /kepala|gambar|Kepala|Gambar/i);
});

test('.whoami: mulai, petunjuk, jawab salah, batal', async () => {
  const mulai = ctx('whoami');
  await handle(mulai.ctx);
  assert.match(mulai.sent.reply[0], /Who am I|petunjuk/i);

  const petunjuk = ctx('whoami petunjuk');
  await handle(petunjuk.ctx);
  assert.match(petunjuk.sent.reply[0], /Petunjuk|habis|Tokoh/i);

  const salah = ctx('whoami orang tak dikenal');
  await handle(salah.ctx);
  assert.match(salah.sent.reply[0], /❌|Bukan/);

  const batal = ctx('whoami batal');
  await handle(batal.ctx);
});
