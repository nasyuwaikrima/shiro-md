// Test command kalkulator harian: .kendaraan .perjalanan .karbon .listrik .tagihan .bbm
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

test('harian: pengguna free ditolak dengan promo premium', async () => {
  for (const cmd of ['kendaraan', 'perjalanan', 'karbon', 'listrik', 'tagihan', 'bbm']) {
    const { ctx: c, sent } = ctx(cmd, { isPremium: false });
    await handle(c);
    assert.equal(sent.premium.length, 1, cmd);
    assert.match(sent.premium[0], /premium/i);
  }
});

test('.kendaraan: pajak & sim + validasi', async () => {
  const pajak = ctx('kendaraan pajak 100000000 1.2 30');
  await handle(pajak.ctx);
  assert.match(pajak.sent.reply[0], /Rp 1\.200\.000/); // pokok NJKB × 1.2%

  const sim = ctx('kendaraan sim 2023-06-15');
  await handle(sim.ctx);
  assert.match(sim.sent.reply[0], /SIM/i);
  assert.match(sim.sent.reply[0], /lewat/i);

  const salah = ctx('kendaraan sim bukan-tanggal');
  await handle(salah.ctx);
  assert.match(salah.sent.reply[0], /❌/);
});

test('.perjalanan: total biaya & per orang', async () => {
  const ok = ctx('perjalanan 300 12 10000 80 1000 20000 50000 0 2');
  await handle(ok.ctx);
  const out = ok.sent.reply[0];
  assert.match(out, /Rp 250\.000/); // bbm = 300/12 × 10000
  assert.match(out, /per orang|Per orang/i);

  const salah = ctx('perjalanan 0 12 10000');
  await handle(salah.ctx);
  assert.match(salah.sent.reply[0], /❌/);
});

test('.karbon: total & pohon', async () => {
  const ok = ctx('karbon 150 20');
  await handle(ok.ctx);
  const out = ok.sent.reply[0];
  assert.match(out, /kg/);
  assert.match(out, /pohon/i);
});

test('.listrik & .tagihan air: blok dan total', async () => {
  const listrik = ctx('listrik 250');
  await handle(listrik.ctx);
  assert.match(listrik.sent.reply[0], /Rp 361\.175/); // 250×1444.7 + admin + ppj 3%

  const air = ctx('tagihan 15');
  await handle(air.ctx);
  assert.match(air.sent.reply[0], /Rp 64\.000/); // 10×3500 + 5×4800 + admin

  const airGol = ctx('tagihan 15 b');
  await handle(airGol.ctx);
  assert.ok(airGol.sent.reply[0] !== air.sent.reply[0]);

  const salah = ctx('tagihan 99999');
  await handle(salah.ctx);
  assert.match(salah.sent.reply[0], /❌/);
});

test('.bbm: konversi & banding', async () => {
  const konversi = ctx('bbm 300 20 10000');
  await handle(konversi.ctx);
  assert.match(konversi.sent.reply[0], /15/); // km/liter

  const banding = ctx('bbm banding 40 12 300 10000');
  await handle(banding.ctx);
  assert.match(banding.sent.reply[0], /hemat/i);

  const kurang = ctx('bbm banding 40 12');
  await handle(kurang.ctx);
  assert.match(kurang.sent.reply[0], /Format:/);
});
