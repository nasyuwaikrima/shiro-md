// Test command .gizi, .gizihitung, .p3k, .olahraga, .kamus.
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

test('sehat & kamus: pengguna free ditolak dengan promo premium', async () => {
  for (const cmd of ['gizi', 'gizihitung', 'p3k', 'olahraga', 'kamus']) {
    const { ctx: c, sent } = ctx(cmd, { isPremium: false });
    await handle(c);
    assert.equal(sent.premium.length, 1, cmd);
    assert.match(sent.premium[0], /premium/i);
  }
});

test('.gizi: lookup, list, dan saran', async () => {
  const tempe = ctx('gizi tempe');
  await handle(tempe.ctx);
  assert.match(tempe.sent.reply[0], /🥗 \*tempe/i);
  assert.match(tempe.sent.reply[0], /Kalori : \d+/);

  const list = ctx('gizi list');
  await handle(list.ctx);
  assert.match(list.sent.reply[0], /nasi/i);

  const aneh = ctx('gizi daging naga');
  await handle(aneh.ctx);
  assert.match(aneh.sent.reply[0], /tidak ada/i);
});

test('.gizihitung: total dua porsi + format salah', async () => {
  const ok = ctx('gizihitung nasi putih 200; telur rebus 100');
  await handle(ok.ctx);
  const out = ok.sent.reply[0];
  assert.match(out, /Total Gizi/);
  assert.match(out, /nasi putih 200 g/);
  assert.match(out, /Karbo/);

  const salah = ctx('gizihitung nasi putih');
  await handle(salah.ctx);
  assert.match(salah.sent.reply[0], /Format tiap porsi/);

  const panganAneh = ctx('gizihitung daging naga 100');
  await handle(panganAneh.ctx);
  assert.match(panganAneh.sent.reply[0], /❌/);
});

test('.p3k: daftar + langkah + disclaimer', async () => {
  const kosong = ctx('p3k');
  await handle(kosong.ctx);
  assert.match(kosong.sent.reply[0], /luka bakar/i);

  const bakar = ctx('p3k luka bakar');
  await handle(bakar.ctx);
  const out = bakar.sent.reply[0];
  assert.match(out, /1\. /);
  assert.match(out, /IGD/i);
  assert.match(out, /bukan pengganti medis/i);

  const aneh = ctx('p3k tertelan meteor');
  await handle(aneh.ctx);
  assert.match(aneh.sent.reply[0], /tidak ada/i);
});

test('.olahraga: tiga level + validasi', async () => {
  const pemula = ctx('olahraga pemula 3');
  await handle(pemula.ctx);
  assert.match(pemula.sent.reply[0], /Program \w+ \(3 hari\)/);
  assert.match(pemula.sent.reply[0], /H1/);

  const lanjut = ctx('olahraga lanjut');
  await handle(lanjut.ctx);
  assert.match(lanjut.sent.reply[0], /7 hari/);
  assert.match(lanjut.sent.reply[0], /push-up \d+×/i);

  const salah = ctx('olahraga naga');
  await handle(salah.ctx);
  assert.match(salah.sent.reply[0], /pemula/);
});

test('.kamus: list bahasa, frasa dua arah, validasi', async () => {
  const kosong = ctx('kamus');
  await handle(kosong.ctx);
  assert.match(kosong.sent.reply[0], /jawa/i);
  assert.match(kosong.sent.reply[0], /sunda/i);

  const listJawa = ctx('kamus jawa');
  await handle(listJawa.ctx);
  assert.match(listJawa.sent.reply[0], /→/);

  const cari = ctx('kamus jawa terima kasih');
  await handle(cari.ctx);
  assert.match(cari.sent.reply[0], /→/);

  const duaArah = ctx('kamus sunda dahar');
  await handle(duaArah.ctx);
  assert.match(duaArah.sent.reply[0], /→/);

  const bahasaSalah = ctx('kamus mandarin makan');
  await handle(bahasaSalah.ctx);
  assert.match(bahasaSalah.sent.reply[0], /Bahasa tidak dikenal/);
});
