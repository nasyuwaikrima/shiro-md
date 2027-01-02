// Test command budaya & teks kreatif.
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

test('budaya: pengguna free ditolak (yang premium)', async () => {
  for (const cmd of ['provinsi', 'tts']) {
    const { ctx: c, sent } = ctx(cmd, { isPremium: false });
    await handle(c);
    assert.equal(sent.premium.length, 1, cmd);
  }
});

test('.provinsi: kuis ibu kota', async () => {
  const mulai = ctx('provinsi 3');
  await handle(mulai.ctx);
  assert.match(mulai.sent.reply[0], /A\./);
  assert.match(mulai.sent.reply[0], /provinsi|Provinsi/i);

  const jawab = ctx('provinsi A');
  await handle(jawab.ctx);
  assert.match(jawab.sent.reply[0], /Benar|Salah|selesai/i);

  const batal = ctx('provinsi batal');
  await handle(batal.ctx);
  assert.match(batal.sent.reply[0], /dibatalkan|Tidak ada/);
});

test('.slang & .gaya & .fabel', async () => {
  const slang = ctx('slang mager');
  await handle(slang.ctx);
  assert.match(slang.sent.reply[0], /Arti/i);

  const slangSalah = ctx('slang zzzqqq');
  await handle(slangSalah.ctx);
  assert.match(slangSalah.sent.reply[0], /❌/);

  const gaya = ctx('gaya santai Saya tidak tahu begitu');
  await handle(gaya.ctx);
  assert.match(gaya.sent.reply[0], /nggak|Santai/i);

  const formal = ctx('gaya formal aku udah pergi gitu');
  await handle(formal.ctx);
  assert.match(formal.sent.reply[0], /Formal|tidak|sudah/i);

  const fabel = ctx('fabel kancil');
  await handle(fabel.ctx);
  assert.match(fabel.sent.reply[0], /Moril/i);
});

test('.tts: mulai, jawab, status, batal', async () => {
  const mulai = ctx('tts');
  await handle(mulai.ctx);
  assert.match(mulai.sent.reply[0], /Mendatar|petunjuk|Petunjuk/i);

  const salah = ctx('tts 1 zzz');
  await handle(salah.ctx);
  assert.match(salah.sent.reply[0], /Belum tepat|Benar/);

  const status = ctx('tts status');
  await handle(status.ctx);
  assert.ok(status.sent.reply[0].length > 10);

  const batal = ctx('tts batal');
  await handle(batal.ctx);
  assert.match(batal.sent.reply[0], /dibatalkan|Tidak ada/);
});

test('.jadwalpel & .adat & .rumahadat & .tradisi', async () => {
  const jadwal = ctx('jadwalpel matematika,IPA,IPS,Bindo 5 6');
  await handle(jadwal.ctx);
  assert.match(jadwal.sent.reply[0], /Senin/i);

  const adat = ctx('adat Batak');
  await handle(adat.ctx);
  assert.match(adat.sent.reply[0], /Ulos|Batak/i);

  const rumah = ctx('rumahadat Jawa');
  await handle(rumah.ctx);
  assert.match(rumah.sent.reply[0], /Jawa/i);

  const tradisi = ctx('tradisi congklak');
  await handle(tradisi.ctx);
  assert.match(tradisi.sent.reply[0], /ongklak/i);

  const salah = ctx('adat Planet Krypton');
  await handle(salah.ctx);
  assert.match(salah.sent.reply[0], /❌/);
});
