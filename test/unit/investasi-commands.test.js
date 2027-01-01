// Test command investasi: .dividen .sbn .dca .rr .jurnal .sizing .emas .lunasin .inflasi .networth .kur
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { importWithTestData } from '../helper.js';

const { investasi, utility } = await importWithTestData(['src/lib/investasi.js', 'src/commands/utility.js']);
const handle = utility.handle;
const USER = '62810@s.whatsapp.net';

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
    m: { chat: '6281@s.whatsapp.net', sender: USER, key: { id: 'x' } },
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

test('investasi: pengguna free ditolak', async () => {
  for (const cmd of ['dividen', 'sbn', 'dca', 'rr', 'jurnal', 'sizing', 'emas', 'lunasin', 'inflasi', 'networth', 'kur']) {
    const { ctx: c, sent } = ctx(cmd, { isPremium: false });
    await handle(c);
    assert.equal(sent.premium.length, 1, cmd);
  }
});

test('.dividen & .sbn & .dca & .rr', async () => {
  const div = ctx('dividen 10000000 5');
  await handle(div.ctx);
  assert.match(div.sent.reply[0], /Rp 500\.000/); // per tahun

  const target = ctx('dividen target 1000000 5');
  await handle(target.ctx);
  assert.match(target.sent.reply[0], /Rp 240\.000\.000/); // modal dibutuhkan

  const sbn = ctx('sbn 10000000 6 1');
  await handle(sbn.ctx);
  assert.match(sbn.sent.reply[0], /Rp 600\.000/);

  const dca = ctx('dca 1000000 2 100 200');
  await handle(dca.ctx);
  assert.match(dca.sent.reply[0], /15\.000|133/);

  const rr = ctx('rr 100 90 130');
  await handle(rr.ctx);
  assert.match(rr.sent.reply[0], /3/); // rr 3.0
});

test('.jurnal: catat, rekap, bersih', async () => {
  investasi.jurnalBersih(USER);
  await handle(ctx('jurnal catat BBCA buy 100 110').ctx);
  await handle(ctx('jurnal catat BBCA buy 100 120').ctx);
  const rekap = ctx('jurnal');
  await handle(rekap.ctx);
  assert.match(rekap.sent.reply[0], /win rate 100%/);
  assert.match(rekap.sent.reply[0], /Rp 30/);

  const bersih = ctx('jurnal bersih');
  await handle(bersih.ctx);
  assert.match(bersih.sent.reply[0], /dibersihkan/);
});

test('.sizing & .emas & .kur', async () => {
  const sizing = ctx('sizing 10000000 1 5000 4500');
  await handle(sizing.ctx);
  assert.match(sizing.sent.reply[0], /Rp 100\.000/); // risiko 1%

  const emas = ctx('emas 10 1300000');
  await handle(emas.ctx);
  assert.match(emas.sent.reply[0], /Rp 13\.000\.000/);

  const emasSim = ctx('emas sim 10 1300000 1500000 2');
  await handle(emasSim.ctx);
  assert.match(emasSim.sent.reply[0], /Rp 15\.000\.000/); // nilai target

  const kur = ctx('kur 10000000 6 12');
  await handle(kur.ctx);
  assert.match(kur.sent.reply[0], /Rp 860\.664/);
});

test('.lunasin & .inflasi & .networth', async () => {
  const lunasin = ctx('lunasin snowball 1000000 kartu;4000000;20;500000;gadget;2000000;10;300000');
  await handle(lunasin.ctx);
  assert.match(lunasin.sent.reply[0], /bulan/i);

  const inflasi = ctx('inflasi 1000000 10');
  await handle(inflasi.ctx);
  assert.match(inflasi.sent.reply[0], /Rp 708\.919|daya beli/i);

  const networth = ctx('networth aset motor;20000000;tabungan;5000000 hutang kpr;100000000');
  await handle(networth.ctx);
  assert.match(networth.sent.reply[0], /Rp -75\.000\.000|kategori/i);

  const salah = ctx('dca 1000000 2');
  await handle(salah.ctx);
  assert.match(salah.sent.reply[0], /❌/);
});
