// Test command riset & statistik (user + grup).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { importWithTestData } from '../helper.js';

const { groups, utility, group } = await importWithTestData([
  'src/lib/groups.js',
  'src/lib/riset.js',
  'src/commands/utility.js',
  'src/commands/group.js',
]);
const handle = utility.handle;
const handleGrup = group.handle;

let CHAT = 'g-riset@g.us';
let n = 0;

function grupBaru() {
  CHAT = `g-riset${++n}@g.us`;
  groups.setGroupPremium(CHAT, null);
  return CHAT;
}

function ctx(text, overrides = {}) {
  const sent = {
    reply: /** @type {string[]} */ ([]),
    premium: /** @type {string[]} */ ([]),
    files: /** @type {any[]} */ ([]),
  };
  const trimmed = String(text).trim();
  const head = trimmed.match(/^(\S+)(?:\s+([\s\S]*))?$/);
  const rest = head?.[2] || '';
  const parts = rest ? rest.split(/\s+/).filter(Boolean) : [];
  const c = {
    m: { chat: overrides.groupChat || '6281@s.whatsapp.net', sender: '6281@s.whatsapp.net', key: { id: 'x' } },
    sock: { sendMessage: async (chat, isi) => sent.files.push(isi) },
    text: rest,
    args: parts,
    command: (head?.[1] || '').toLowerCase(),
    isPremium: true,
    isOwner: false,
    isGroup: Boolean(overrides.groupChat),
    mess: { group: 'Khusus grup', admin: 'Khusus admin' },
    can: () => false,
    reply: async (t) => sent.reply.push(t),
    alert: {
      card: async () => ({}),
      premiumAlert: async (t) => sent.premium.push(t),
      send: async (t) => sent.premium.push(t),
    },
    ...overrides,
  };
  return { ctx: c, sent };
}

test('riset: pengguna free ditolak (yang premium)', async () => {
  for (const cmd of ['kuesionerpdf', 'stokpakaian']) {
    const { ctx: c, sent } = ctx(cmd, { isPremium: false });
    await handle(c);
    assert.equal(sent.premium.length, 1, cmd);
  }
});

test('.acakseed & .slovin & .statdata & .korelasi', async () => {
  const seed = ctx('acakseed 42 | 1-60 | 5');
  await handle(seed.ctx);
  assert.match(seed.sent.reply[0], /\d/);

  const slovin = ctx('slovin 100');
  await handle(slovin.ctx);
  assert.match(slovin.sent.reply[0], /80/);

  const stat = ctx('statdata 2 4 6');
  await handle(stat.ctx);
  assert.match(stat.sent.reply[0], /4/);

  const korelasi = ctx('korelasi 1 2 3 | 2 4 6');
  await handle(korelasi.ctx);
  assert.match(korelasi.sent.reply[0], /1|sangat kuat/);

  const korelasiSalah = ctx('korelasi 1 2 | 1');
  await handle(korelasiSalah.ctx);
  assert.match(korelasiSalah.sent.reply[0], /❌/);
});

test('.frekuensi & .persentil & .kuartil', async () => {
  const freq = ctx('frekuensi 10 20 20 30 40 50');
  await handle(freq.ctx);
  assert.match(freq.sent.reply[0], /kelas|frekuensi/i);

  const persen = ctx('persentil 25 1 2 3 4 5 6 7 8 9 10');
  await handle(persen.ctx);
  assert.match(persen.sent.reply[0], /3,25|25/);

  const kuartil = ctx('kuartil 1 2 3 4 5 6 7 8 9 10');
  await handle(kuartil.ctx);
  assert.match(kuartil.sent.reply[0], /IQR|4,5/);
});

test('.kuesionerpdf: PDF dikirim', async () => {
  const pdf = ctx('kuesionerpdf Kepuasan Anggota | Skala 1-5 | Pelayanan ramah;Fasilitas cukup');
  await handle(pdf.ctx);
  assert.equal(pdf.sent.files.length, 1);
  assert.ok(Buffer.isBuffer(pdf.sent.files[0].document));
  assert.match(pdf.sent.files[0].document.slice(0, 5).toString(), /%PDF/);
});

test('.metodologi & .istilahstat & .satuanilmiah', async () => {
  const metode = ctx('metodologi kualitatif');
  await handle(metode.ctx);
  assert.match(metode.sent.reply[0], /kualitatif|desain/i);

  const istilah = ctx('istilahstat p-value');
  await handle(istilah.ctx);
  assert.match(istilah.ctx && istilah.sent.reply[0], /signifik|p-value|peluang/i);

  const istilahSalah = ctx('istilahstat galaksi');
  await handle(istilahSalah.ctx);
  assert.match(istilahSalah.sent.reply[0], /❌/);

  const satuan = ctx('satuanilmiah 100 C F');
  await handle(satuan.ctx);
  assert.match(satuan.sent.reply[0], /212/);
});

test('.stokpakaian & .laundry & .resephemat & .catering & .rempah', async () => {
  const stok = ctx('stokpakaian tambah Ayah | kaos | L | 5');
  await handle(stok.ctx);
  assert.match(stok.sent.reply[0], /Ayah|kaos/i);

  const list = ctx('stokpakaian list');
  await handle(list.ctx);
  assert.match(list.sent.reply[0], /kaos/);

  const laundry = ctx('laundry 4 2');
  await handle(laundry.ctx);
  assert.match(laundry.sent.reply[0], /selasa|jumat|sesi/i);

  const hemat = ctx('resephemat 30000');
  await handle(hemat.ctx);
  assert.match(hemat.sent.reply[0], /Rp|cocok/i);

  const catering = ctx('catering 20 15000 umum');
  await handle(catering.ctx);
  assert.match(catering.sent.reply[0], /senin|menu|total/i);

  const rempah = ctx('rempah jahe');
  await handle(rempah.ctx);
  assert.match(rempah.sent.reply[0], /jahe/i);
});

test('grup: .kuesioner siklus penuh', async () => {
  grupBaru();
  const base = { groupChat: CHAT };
  const buat = ctx('kuesioner buat Kepuasan Layanan | Pelayanan ramah;Fasilitas cukup', base);
  await handleGrup(buat.ctx);
  assert.match(buat.sent.reply[0], /Kepuasan|pertanyaan/i);

  const jawab = ctx('kuesioner jawab Rina | 5 4', base);
  await handleGrup(jawab.ctx);
  assert.ok(jawab.sent.reply[0]);

  const jawab2 = ctx('kuesioner jawab Budi | 4 3', base);
  await handleGrup(jawab2.ctx);
  assert.ok(jawab2.sent.reply[0]);

  const rekap = ctx('kuesioner rekap', base);
  await handleGrup(rekap.ctx);
  assert.match(rekap.sent.reply[0], /4,5|Rina|rata/i);

  const tutup = ctx('kuesioner tutup', base);
  await handleGrup(tutup.ctx);
  assert.match(tutup.sent.reply[0], /Ditutup/);
});
