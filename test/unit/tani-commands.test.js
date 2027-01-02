// Test command tani & ternak.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { importWithTestData } from '../helper.js';

const { utility } = await importWithTestData(['src/lib/tani.js', 'src/commands/utility.js']);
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

test('tani: pengguna free ditolak (yang premium)', async () => {
  for (const cmd of ['pupuk', 'tanamluas', 'produksi', 'pengamatan']) {
    const { ctx: c, sent } = ctx(cmd, { isPremium: false });
    await handle(c);
    assert.equal(sent.premium.length, 1, cmd);
  }
});

test('.bibit & .hidroponik & .ayamkampung & .ikanbudidaya & .pakanikan & .poc', async () => {
  const bibit = ctx('bibit cabai');
  await handle(bibit.ctx);
  assert.match(bibit.sent.reply[0], /Semaikan/);

  const hidro = ctx('hidroponik nft');
  await handle(hidro.ctx);
  assert.match(hidro.sent.reply[0], /Pipa PVC|pompa/);

  const ayam = ctx('ayamkampung telur');
  await handle(ayam.ctx);
  assert.match(ayam.sent.reply[0], /120-150 butir/);

  const ikan = ctx('ikanbudidaya lele');
  await handle(ikan.ctx);
  assert.match(ikan.sent.reply[0], /60-90 hari/);

  const pakan = ctx('pakanikan pelet');
  await handle(pakan.ctx);
  assert.match(pakan.sent.reply[0], /28-32%/);

  const poc = ctx('poc empok');
  await handle(poc.ctx);
  assert.match(poc.sent.reply[0], /14-21 hari/);
});

test('.pupuk & .tanamluas & .irigasi & .ternakharga & .bobottaksir', async () => {
  const pupuk = ctx('pupuk padi | 10000 | vegetatif');
  await handle(pupuk.ctx);
  assert.match(pupuk.sent.reply[0], /Urea: 100/);

  const tanam = ctx('tanamluas 100 | 100 | 50x50');
  await handle(tanam.ctx);
  assert.match(tanam.sent.reply[0], /40\.000/);

  const irigasi = ctx('irigasi 1 | padi | 5');
  await handle(irigasi.ctx);
  assert.match(irigasi.sent.reply[0], /3\.47/);

  const ternak = ctx('ternakharga sapi | 400 | per_kg | 45000');
  await handle(ternak.ctx);
  assert.match(ternak.sent.reply[0], /18\.000\.000/);

  const taksir = ctx('bobottaksir 180 | 150');
  await handle(taksir.ctx);
  assert.match(taksir.sent.reply[0], /448\.8/);
});

test('.produksi: catat, rekap, hapus', async () => {
  const catat = ctx('produksi 100');
  await handle(catat.ctx);
  assert.match(catat.sent.reply[0], /tercatat|diperbarui/);

  const rekap = ctx('produksi rekap');
  await handle(rekap.ctx);
  assert.match(rekap.sent.reply[0], /Total telur/);

  const rekapSalah = ctx('produksi rekap 999');
  await handle(rekapSalah.ctx);
  assert.ok(rekapSalah.sent.reply[0]);
});

test('.mendaki & .jalur & .kemah & .pengamatan', async () => {
  const mendaki = ctx('mendaki semeru');
  await handle(mendaki.ctx);
  assert.match(mendaki.sent.reply[0], /3676/);

  const jalur = ctx('jalur merbabu | Selo');
  await handle(jalur.ctx);
  assert.match(jalur.sent.reply[0], /5-6 jam/);

  const kemah = ctx('kemah 3 6');
  await handle(kemah.ctx);
  assert.match(kemah.sent.reply[0], /Leave No Trace/);

  const catat = ctx('pengamatan catat burung | Kuntul | Rawa Pening');
  await handle(catat.ctx);
  assert.match(catat.sent.reply[0], /Kuntul/);

  const rekap = ctx('pengamatan rekap');
  await handle(rekap.ctx);
  assert.match(rekap.sent.reply[0], /Kuntul/);

  const jenisSalah = ctx('pengamatan catat kupu | Morpho');
  await handle(jenisSalah.ctx);
  assert.match(jenisSalah.sent.reply[0], /❌/);
});
