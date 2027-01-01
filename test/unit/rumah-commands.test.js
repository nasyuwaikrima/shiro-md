// Test command rumah & dapur.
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
    quoted: null,
    mime: '',
    ...overrides,
  };
  return { ctx: c, sent };
}

test('rumah: pengguna free ditolak (yang pakai premium gate)', async () => {
  for (const cmd of ['dapur', 'belanja', 'meal']) {
    const { ctx: c, sent } = ctx(cmd, { isPremium: false });
    await handle(c);
    assert.equal(sent.premium.length, 1, cmd);
  }
});

test('.dapur: tambah, pakai, kedaluwarsa', async () => {
  const tambah = ctx('dapur tambah beras 5 kg exp:1');
  await handle(tambah.ctx);
  assert.match(tambah.sent.reply[0], /beras/);

  const pakai = ctx('dapur pakai beras 2');
  await handle(pakai.ctx);
  assert.match(pakai.sent.reply[0], /sisa 3/);

  const kedaluwarsa = ctx('dapur kadaluarsa');
  await handle(kedaluwarsa.ctx);
  assert.match(kedaluwarsa.sent.reply[0], /beras|Tidak ada/);

  const minus = ctx('dapur pakai beras 99');
  await handle(minus.ctx);
  assert.match(minus.sent.reply[0], /❌/);
});

test('.belanja: tambah, cek, clear', async () => {
  await handle(ctx('belanja clear').ctx);
  const tambah = ctx('belanja tambah gula 2 18000');
  await handle(tambah.ctx);
  assert.match(tambah.sent.reply[0], /gula/);

  const cek = ctx('belanja cek gula');
  await handle(cek.ctx);
  assert.match(cek.sent.reply[0], /Rp 36\.000/);

  const list = ctx('belanja');
  await handle(list.ctx);
  assert.match(list.sent.reply[0], /sudah dibeli/i);
});

test('.meal: plan, tampil', async () => {
  const plan = ctx('meal hemat 2');
  await handle(plan.ctx);
  assert.match(plan.sent.reply[0], /Meal Plan/i);
  assert.match(plan.sent.reply[0], /Rp/);

  const tampil = ctx('meal tampil');
  await handle(tampil.ctx);
  assert.match(tampil.sent.reply[0], /Rp/);
});

test('.masak & .katering', async () => {
  const masak = ctx('masak 2 cangkir terigu ke gram');
  await handle(masak.ctx);
  assert.match(masak.sent.reply[0], /240/);

  const masakSalah = ctx('masak 2 cangkir ke kilometer');
  await handle(masakSalah.ctx);
  assert.match(masakSalah.sent.reply[0], /❌/);

  const katering = ctx('katering 100 standar');
  await handle(katering.ctx);
  assert.match(katering.sent.reply[0], /Rp 2\.250\.000/); // 100×25000 − 10%

  const menu = ctx('katering menu');
  await handle(menu.ctx);
  assert.match(menu.sent.reply[0], /hemat/i);
});

test('.simpan .tanam .hama .pakan .akua', async () => {
  const simpan = ctx('simpan cabai');
  await handle(simpan.ctx);
  assert.match(simpan.sent.reply[0], /cabai/i);

  const tanam = ctx('tanam cabai');
  await handle(tanam.ctx);
  assert.match(tanam.sent.reply[0], /panen/i);

  const jadwal = ctx('tanam jadwal 3');
  await handle(jadwal.ctx);
  assert.match(jadwal.sent.reply[0], /bulan 3/);

  const hama = ctx('hama kutu daun');
  await handle(hama.ctx);
  assert.match(hama.sent.reply[0], /penanganan/i);

  const pakan = ctx('pakan sapi 5 300 50000');
  await handle(pakan.ctx);
  assert.match(pakan.sent.reply[0], /kg/);

  const akua = ctx('akua nila');
  await handle(akua.ctx);
  assert.match(akua.sent.reply[0], /pH/i);

  const akuaCekOk = ctx('akua cek 28 7 nila');
  await handle(akuaCekOk.ctx);
  assert.match(akuaCekOk.ctx ? akuaCekOk.sent.reply[0] : '', /aman|⚠️/i);

  const salah = ctx('tanam naga');
  await handle(salah.ctx);
  assert.match(salah.sent.reply[0], /❌/);
});
