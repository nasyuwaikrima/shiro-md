// Test command trip & properti.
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

test('trip: pengguna free ditolak', async () => {
  for (const cmd of ['servis', 'inspeksi', 'pindah', 'rumahaman', 'bahan', 'itinerary', 'packing', 'liburan', 'beacukai']) {
    const { ctx: c, sent } = ctx(cmd, { isPremium: false });
    await handle(c);
    assert.equal(sent.premium.length, 1, cmd);
  }
});

test('.servis: jadwal, biaya, total tahunan', async () => {
  const jadwal = ctx('servis motor 24500 22500');
  await handle(jadwal.ctx);
  assert.match(jadwal.sent.reply[0], /27\.000|25\.000|servis/i);

  const biaya = ctx('servis mobil biaya tuneup');
  await handle(biaya.ctx);
  assert.match(biaya.sent.reply[0], /Rp 800\.000/);

  const total = ctx('servis motor biaya');
  await handle(total.ctx);
  assert.match(total.sent.reply[0], /Rp 1\.020\.000/);

  const salah = ctx('servis kapal 100');
  await handle(salah.ctx);
  assert.match(salah.sent.reply[0], /❌/);
});

test('.inspeksi & .rumahaman & .pindah', async () => {
  const inspeksi = ctx('inspeksi');
  await handle(inspeksi.ctx);
  assert.match(inspeksi.sent.reply[0], /STNK|mesin/i);

  const aman = ctx('rumahaman');
  await handle(aman.ctx);
  assert.match(aman.sent.reply[0], /112/);
  assert.match(aman.sent.reply[0], /113/);

  const pindah = ctx('pindah 2027-02-01 3');
  await handle(pindah.ctx);
  assert.match(pindah.sent.reply[0], /H-14|H-7|H-1/i);
  assert.match(pindah.sent.reply[0], /kardus/i);

  const pindahSalah = ctx('pindah bukan-tanggal');
  await handle(pindahSalah.ctx);
  assert.match(pindahSalah.sent.reply[0], /❌/);
});

test('.bahan & .itinerary & .packing & .liburan & .beacukai', async () => {
  const cat = ctx('bahan cat 60 2');
  await handle(cat.ctx);
  assert.match(cat.sent.reply[0], /kaleng/i);

  const itin = ctx('itinerary Yogyakarta 3 kuliner');
  await handle(itin.ctx);
  assert.match(itin.sent.reply[0], /Yogyakarta/i);
  assert.match(itin.sent.reply[0], /Hari 1|hari 1/i);

  const packing = ctx('packing luarnegeri 5');
  await handle(packing.ctx);
  assert.match(packing.sent.reply[0], /paspor/i);

  const packingDom = ctx('packing domestik 3');
  await handle(packingDom.ctx);
  assert.ok(!packingDom.sent.reply[0].includes('paspor'));

  const liburan = ctx('liburan 4 3 2000000 300000 100000');
  await handle(liburan.ctx);
  assert.match(liburan.sent.reply[0], /per orang|Per orang/i);

  const beacukai = ctx('beacukai 800');
  await handle(beacukai.ctx);
  assert.match(beacukai.sent.reply[0], /300|pajak|Pajak/i);

  const beacukaiInfo = ctx('beacukai');
  await handle(beacukaiInfo.ctx);
  assert.match(beacukaiInfo.sent.reply[0], /500/i);

  const salah = ctx('bahan marmer 100');
  await handle(salah.ctx);
  assert.match(salah.sent.reply[0], /❌/);
});
