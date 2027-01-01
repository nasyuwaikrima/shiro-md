// Test command toko grup: .jual, .stok, .orderan, .kupon, .iuran.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { importWithTestData } from '../helper.js';

const { groups, toko, group } = await importWithTestData([
  'src/lib/groups.js',
  'src/lib/toko.js',
  'src/commands/group.js',
]);

let CHAT = 'g-toko@g.us';
let chatUnik = 0;

/** Grup premium baru per test — data toko tidak saling menumpuk. */
function grupBaru() {
  CHAT = `g-toko${++chatUnik}@g.us`;
  groups.setGroupPremium(CHAT, null);
  return CHAT;
}

function ctx(text, overrides = {}) {
  /** @type {{ reply: string[], adminAlert: string[], premium: string[] }} */
  const sent = { reply: [], adminAlert: [], premium: [] };
  const parts = String(text).trim().split(/\s+/).filter(Boolean);
  const c = {
    m: { chat: CHAT, key: { id: 'x' }, sender: 'admin1@s.whatsapp.net' },
    sock: { sendMessage: async () => ({}) },
    text: parts.slice(1).join(' '),
    args: parts.slice(1),
    command: parts[0].toLowerCase(),
    isGroup: true,
    isOwner: false,
    isAdmins: true,
    isBotAdmins: true,
    senderPn: 'admin1@s.whatsapp.net',
    mess: { group: 'Khusus grup', admin: 'Khusus admin' },
    can: () => false,
    reply: async (t) => sent.reply.push(String(t)),
    alert: {
      send: async (msg, title) => sent.adminAlert.push(title || msg),
      premiumAlert: async (msg) => sent.premium.push(msg),
      card: async () => ({}),
    },
    ...overrides,
  };
  return { ctx: c, sent };
}


test('.jual: tambah & rekap harian', async () => {
  grupBaru();
  const tambah = ctx('jual tambah Seragam 2 85000 60000');
  await group.handle(tambah.ctx);
  assert.match(tambah.sent.reply[0], /Terjual: Seragam/);
  assert.match(tambah.sent.reply[0], /Rp 50\.000/); // laba (85-60)×2

  const rekap = ctx('jual hari');
  await group.handle(rekap.ctx);
  assert.match(rekap.sent.reply[0], /Rp 170\.000/); // omzet

  const salah = ctx('jual tambah Seragam banyak 85000');
  await group.handle(salah.ctx);
  assert.match(salah.sent.reply[0], /❌/);
});

test('.stok: tambah, masuk, keluar, alert kurang', async () => {
  grupBaru();
  const tambah = ctx('stok tambah Kain Batik 10 3');
  await group.handle(tambah.ctx);
  assert.match(tambah.sent.reply[0], /Stok: Kain Batik/);

  const keluar = ctx('stok keluar kain batik 8');
  await group.handle(keluar.ctx);
  assert.match(keluar.sent.reply[0], /stok 2/);
  assert.match(keluar.sent.reply[0], /⚠️/);

  const minus = ctx('stok keluar kain batik 5');
  await group.handle(minus.ctx);
  assert.match(minus.sent.reply[0], /❌/);

  const list = ctx('stok');
  await group.handle(list.ctx);
  assert.match(list.sent.reply[0], /Kain Batik/);
});

test('.orderan: buat, pipeline status, rekap', async () => {
  grupBaru();
  const baru = ctx('orderan baru Sari 250000 Seragam 3 pcs');
  await group.handle(baru.ctx);
  assert.match(baru.sent.reply[0], /Order or-/);
  assert.match(baru.sent.reply[0], /Rp 250\.000/);

  const idMatch = baru.sent.reply[0].match(/or-[a-z0-9]+/)?.[0];
  const proses = ctx(`orderan status ${idMatch} proses`);
  await group.handle(proses.ctx);
  assert.match(proses.sent.reply[0], /proses/);

  const lompat = ctx(`orderan status ${idMatch} selesai`);
  await group.handle(lompat.ctx);
  assert.match(lompat.sent.reply[0], /❌/);

  const rekap = ctx('orderan rekap');
  await group.handle(rekap.ctx);
  assert.match(rekap.sent.reply[0], /Rp 250\.000/); // nilai aktif
});

test('.kupon: buat, pakai, kuota, hapus', async () => {
  grupBaru();
  const buat = ctx('kupon buat persen 10 2 30');
  await group.handle(buat.ctx);
  assert.match(buat.sent.reply[0], /Kupon KUP-/);

  const kode = buat.sent.reply[0].match(/KUP-[A-Z0-9]+/)?.[0];
  const pakai = ctx(`kupon pakai ${kode}`);
  await group.handle(pakai.ctx);
  assert.match(pakai.sent.reply[0], /valid/i);
  assert.match(pakai.sent.reply[0], /Sisa kuota: 1/);

  await group.handle(ctx(`kupon pakai ${kode}`).ctx);
  const habis = ctx(`kupon pakai ${kode}`);
  await group.handle(habis.ctx);
  assert.match(habis.sent.reply[0], /❌/);

  const hapus = ctx(`kupon hapus ${kode}`);
  await group.handle(hapus.ctx);
  assert.match(hapus.sent.reply[0], /dihapus/);
});

test('.iuran: anggota, bayar, tagihan, rekap', async () => {
  grupBaru();
  const a1 = ctx('iuran anggota 628111 25000');
  await group.handle(a1.ctx);
  assert.match(a1.sent.reply[0], /ditambahkan/);

  const a2 = ctx('iuran anggota 628222 25000');
  await group.handle(a2.ctx);
  assert.match(a2.sent.reply[0], /Rp 25\.000/);

  const tagihan = ctx('iuran tagihan');
  await group.handle(tagihan.ctx);
  assert.match(tagihan.sent.reply[0], /2 orang/);
  assert.match(tagihan.sent.reply[0], /628111/);

  const bayar = ctx('iuran bayar 628111');
  await group.handle(bayar.ctx);
  assert.match(bayar.sent.reply[0], /lunas/);

  const rekap = ctx('iuran rekap');
  await group.handle(rekap.ctx);
  assert.match(rekap.sent.reply[0], /Rp 25\.000/); // nominal sudah bayar
});
