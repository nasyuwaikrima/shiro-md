// Test command rumah tangga.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { importWithTestData } from '../helper.js';

const { utility } = await importWithTestData(['src/lib/rumah2.js', 'src/commands/utility.js']);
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

test('rumah2: pengguna free ditolak (yang premium)', async () => {
  for (const cmd of ['koleksi', 'tanamhias', 'resepsaya']) {
    const { ctx: c, sent } = ctx(cmd, { isPremium: false });
    await handle(c);
    assert.equal(sent.premium.length, 1, cmd);
  }
});

test('.perkakas & .ukuranbaju & .jahitdasar', async () => {
  const perkakas = ctx('perkakas bor');
  await handle(perkakas.ctx);
  assert.match(perkakas.sent.reply[0], /Melubangi/);

  const perkakasSalah = ctx('perkakas mesin ufo');
  await handle(perkakasSalah.ctx);
  assert.match(perkakasSalah.sent.reply[0], /❌/);

  const baju = ctx('ukuranbaju dada=90 pinggang=75 pinggul=96');
  await handle(baju.ctx);
  assert.match(baju.sent.reply[0], /M/);

  const jahit = ctx('jahitdasar');
  await handle(jahit.ctx);
  assert.match(jahit.sent.reply[0], /Backstitch/);
});

test('.diy & .listrikaman & .furnitur & .tararuang', async () => {
  const diy = ctx('diy kain perca');
  await handle(diy.ctx);
  assert.match(diy.sent.reply[0], /✂️/);

  const listrik = ctx('listrikaman korslet');
  await handle(listrik.ctx);
  assert.match(listrik.sent.reply[0], /kebakaran|teknisi/i);

  const furnitur = ctx('furnitur rotan');
  await handle(furnitur.ctx);
  assert.match(furnitur.sent.reply[0], /anyaman/);

  const tata = ctx('tararuang apartemen 5000000');
  await handle(tata.ctx);
  assert.match(tata.sent.reply[0], /60-30-10/);
});

test('.koleksi: tambah, list, rekap, hapus', async () => {
  const tambah = ctx('koleksi tambah Kaset Nokia | gadget | baik | 50000');
  await handle(tambah.ctx);
  assert.match(tambah.sent.reply[0], /Kaset Nokia/);

  const list = ctx('koleksi list');
  await handle(list.ctx);
  assert.match(list.sent.reply[0], /Kaset Nokia/);

  const rekap = ctx('koleksi rekap');
  await handle(rekap.ctx);
  assert.match(rekap.sent.reply[0], /50\.000/);

  const hapus = ctx('koleksi hapus kl-1');
  await handle(hapus.ctx);
  assert.match(hapus.sent.reply[0], /hapus|Sisa/i);
});

test('.tanamhias: tambah, jadwal, siram, hapus', async () => {
  const tambah = ctx('tanamhias tambah Monstera 3 seminggu sekali');
  await handle(tambah.ctx);
  assert.match(tambah.sent.reply[0], /Monstera/);

  const jatah = ctx('tanamhias');
  await handle(jatah.ctx);
  assert.match(jatah.sent.reply[0], /Monstera|Jadwal/);

  const siram = ctx('tanamhias siram Monstera');
  await handle(siram.ctx);
  assert.match(siram.sent.reply[0], /disiram/);

  const hapus = ctx('tanamhias hapus Monstera');
  await handle(hapus.ctx);
  assert.match(hapus.sent.reply[0], /hapus/i);
});

test('.alatmasak & .panensimpan', async () => {
  const masak = ctx('alatmasak airfryer ayam');
  await handle(masak.ctx);
  assert.match(masak.sent.reply[0], /180°C/);

  const panen = ctx('panensimpan cabai');
  await handle(panen.ctx);
  assert.match(panen.sent.reply[0], /pekan/);
});

test('.resepsaya: tambah, cari, hapus', async () => {
  const tambah = ctx('resepsaya tambah Sambal Ibu | terasi cabai gula | Tumis terasi lalu ulek');
  await handle(tambah.ctx);
  assert.match(tambah.sent.reply[0], /Sambal Ibu/);

  const cari = ctx('resepsaya cari terasi');
  await handle(cari.ctx);
  assert.match(cari.sent.reply[0], /Sambal Ibu/);

  const cariKosong = ctx('resepsaya');
  await handle(cariKosong.ctx);
  assert.match(cariKosong.sent.reply[0], /Sambal Ibu/);

  const hapus = ctx('resepsaya hapus Sambal Ibu');
  await handle(hapus.ctx);
  assert.match(hapus.sent.reply[0], /hapus/i);
});

test('.jadwalbersih & .declutter & .panganaman', async () => {
  const bersih = ctx('jadwalbersih 4 120');
  await handle(bersih.ctx);
  assert.match(bersih.sent.reply[0], /giliran penghuni #4/);

  const declutter = ctx('declutter dapur');
  await handle(declutter.ctx);
  assert.match(declutter.sent.reply[0], /alat satu fungsi/);

  const pangan = ctx('panganaman danger zone');
  await handle(pangan.ctx);
  assert.match(pangan.sent.reply[0], /5-60°C/);
});
