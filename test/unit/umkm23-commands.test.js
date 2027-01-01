// Test command UMKM keuangan (umkm2) & operasional (umkm3).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { importWithTestData } from '../helper.js';

const { utility } = await importWithTestData(['src/lib/umkm2.js', 'src/lib/umkm3.js', 'src/commands/utility.js']);
const handle = utility.handle;

function ctx(text, overrides = {}) {
  const sent = {
    reply: /** @type {string[]} */ ([]),
    premium: /** @type {string[]} */ ([]),
    images: /** @type {Buffer[]} */ ([]),
  };
  const trimmed = String(text).trim();
  const head = trimmed.match(/^(\S+)(?:\s+([\s\S]*))?$/);
  const rest = head?.[2] || '';
  const parts = rest ? rest.split(/\s+/).filter(Boolean) : [];
  const c = {
    m: { chat: '6281@s.whatsapp.net', sender: '628100@s.whatsapp.net', key: { id: 'x' } },
    sock: {
      sendMessage: async (_c, payload) => {
        if (payload.image) sent.images.push(payload.image);
        return {};
      },
    },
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

test('umkm2/3: pengguna free ditolak', async () => {
  for (const cmd of ['sahamtax', 'polis', 'pinjol', 'kartuku', 'crm', 'loyal', 'komisi', 'deskripsi', 'ongkir', 'komplain', 'kontrak', 'suratjalan', 'bazar', 'ramadan', 'bundling', 'retur']) {
    const { ctx: c, sent } = ctx(cmd, { isPremium: false });
    await handle(c);
    assert.equal(sent.premium.length, 1, cmd);
  }
});

test('.sahamtax & .pinjol & .komisi', async () => {
  const saham = ctx('sahamtax 1000 1100 100');
  await handle(saham.ctx);
  assert.match(saham.sent.reply[0], /Rp 14\.300/); // 0.13% × 11.000.000

  const pinjol = ctx('pinjol 0.3');
  await handle(pinjol.ctx);
  assert.match(pinjol.sent.reply[0], /109/); // 0.3% × 365
  assert.match(pinjol.sent.reply[0], /OJK/i);

  const komisi = ctx('komisi 5000000 5 3000000:100000,10000000:300000');
  await handle(komisi.ctx);
  assert.match(komisi.sent.reply[0], /Rp 350\.000/); // 5% + bonus tier
});

test('.polis & .kartuku & .crm & .loyal', async () => {
  const addPolis = ctx('polis add kesehatan 350000 15 Prudential');
  await handle(addPolis.ctx);
  const refPolis = addPolis.sent.reply[0].match(/`[a-z]{2}-[a-z0-9]+`/)?.[0]?.replaceAll('`', '');
  const list = ctx('polis list');
  await handle(list.ctx);
  assert.match(list.sent.reply[0], /kesehatan/i);

  const klaim = ctx(`polis klaim ${refPolis} 2000000 dirawat`);
  await handle(klaim.ctx);
  assert.match(klaim.sent.reply[0], /diajukan/i);

  await handle(ctx('kartuku add BCA 25 50000000 3000000').ctx);
  const kartu = ctx('kartuku list');
  await handle(kartu.ctx);
  assert.match(kartu.sent.reply[0], /BCA/i);

  await handle(ctx('crm add Budi').ctx);
  await handle(ctx('crm order Budi Seragam 350000').ctx);
  const info = ctx('crm info Budi');
  await handle(info.ctx);
  assert.match(info.sent.reply[0], /Rp 350\.000/);

  await handle(ctx('loyal 628100').ctx);
  const beli = ctx('loyal beli 628100 250000');
  await handle(beli.ctx);
  assert.match(beli.sent.reply[0], /25 poin/); // floor(250000/10000)

  const tukar = ctx('loyal tukar 628100 5');
  await handle(tukar.ctx);
  assert.match(tukar.sent.reply[0], /-5 poin/);
  assert.match(tukar.sent.reply[0], /saldo \d+/);
});

test('.deskripsi & .ongkir & .komplain & .kontrak', async () => {
  const deskripsi = ctx('deskripsi Sambal Bawang 200ml|tanpa MSG;pedas level 3|makanan|lengkap');
  await handle(deskripsi.ctx);
  assert.match(deskripsi.sent.reply[0], /Sambal/);
  assert.match(deskripsi.sent.reply[0], /tanpa MSG/);

  const ongkir = ctx('ongkir 50 50 50 2');
  await handle(ongkir.ctx);
  assert.match(ongkir.sent.reply[0], /21/); // tagih kg

  const komplain = ctx('komplain barang rusak');
  await handle(komplain.ctx);
  assert.match(komplain.sent.reply[0], /rusak|maaf/i);

  const kontrak = ctx('kontrak Rani|Toko Shiro|Desain feed|2000000|dp|2027-02-15');
  await handle(kontrak.ctx);
  assert.match(kontrak.sent.reply[0], /Rp 1\.000\.000/); // DP 50%
});

test('.suratjalan & .bazar & .ramadan & .bundling & .retur', async () => {
  const sj = ctx('suratjalan Budi|Kain Katun:5; Benang:12|Toko Shiro');
  await handle(sj.ctx);
  assert.match(sj.sent.reply[0], /SJ-/);

  const bazar = ctx('bazar 14 promosi');
  await handle(bazar.ctx);
  assert.match(bazar.sent.reply[0], /H-|promosi/i);

  const ramadan = ctx('ramadan makanan');
  await handle(ramadan.ctx);
  assert.match(ramadan.sent.reply[0], /Ramadan|Lebaran/i);

  const bundling = ctx('bundling Sambal:25000; Kerupuk:15000|10|18000|gratis');
  await handle(bundling.ctx);
  assert.match(bundling.sent.reply[0], /Rp 40\.000/); // subtotal 40rb − 10% + ongkir 0

  await handle(ctx('retur catat Gamis:2:rusak:ganti').ctx);
  const rekap = ctx('retur');
  await handle(rekap.ctx);
  assert.match(rekap.sent.reply[0], /Gamis|rusak/i);

  const salah = ctx('ongkir 500 50 50 2');
  await handle(salah.ctx);
  assert.match(salah.sent.reply[0], /❌/);
});
