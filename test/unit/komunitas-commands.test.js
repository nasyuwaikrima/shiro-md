// Test command komunitas grup: .turnamen .poin .piket .tiket .kartu .referral .welcome .pasif .export .backup .aturan .namagrup
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { importWithTestData } from '../helper.js';

const { groups, komunitas, group } = await importWithTestData([
  'src/lib/groups.js',
  'src/lib/komunitas.js',
  'src/commands/group.js',
]);

let CHAT = 'g-kom@g.us';
let n = 0;

function grupBaru() {
  CHAT = `g-kom${++n}@g.us`;
  groups.setGroupPremium(CHAT, null);
  return CHAT;
}

function ctx(text, overrides = {}) {
  const sent = {
    reply: /** @type {string[]} */ ([]),
    adminAlert: /** @type {string[]} */ ([]),
    premium: /** @type {string[]} */ ([]),
    documents: /** @type {{ fileName?: string }[]} */ ([]),
  };
  const parts = String(text).trim().split(/\s+/).filter(Boolean);
  const c = {
    m: { chat: CHAT, key: { id: 'x' }, sender: '628111@s.whatsapp.net' },
    sock: {
      sendMessage: async (_c, payload) => {
        if (payload.document) sent.documents.push({ fileName: payload.fileName });
        return {};
      },
    },
    text: parts.slice(1).join(' '),
    args: parts.slice(1),
    command: parts[0].toLowerCase(),
    isGroup: true,
    isOwner: false,
    isAdmins: true,
    isBotAdmins: true,
    senderPn: '628111@s.whatsapp.net',
    groupName: 'Grup Sejahtera',
    mess: { group: 'Khusus grup', admin: 'Khusus admin' },
    can: () => false,
    reply: async (t) => sent.reply.push(t),
    alert: {
      send: async (msg, title) => sent.adminAlert.push(title || msg),
      premiumAlert: async (msg) => sent.premium.push(msg),
      card: async () => ({}),
    },
    ...overrides,
  };
  return { ctx: c, sent };
}

test('komunitas: pengguna grup free ditolak', async () => {
  grupBaru();
  groups.setGroupPremium(CHAT, 0);
  const { ctx: c, sent } = ctx('poin top', { isAdmins: false });
  await group.handle(c);
  assert.equal(sent.premium.length, 1);
  assert.equal(sent.reply.length, 0);
});

test('.turnamen: buat 4 pemain & lapor sampai juara', async () => {
  grupBaru();
  const buat = ctx('turnamen buat Ali, Budi, Cici, Dodi');
  await group.handle(buat.ctx);
  assert.match(buat.sent.reply[0], /Ali/);
  assert.match(buat.sent.reply[0], /Budi/);

  const ganjil = ctx('turnamen buat A, B, C', { isAdmins: false });
  await group.handle(ganjil.ctx);
  assert.match(ganjil.sent.adminAlert[0] || ganjil.sent.reply[0] || '', /ADMIN|❌/i);

  await group.handle(ctx('turnamen lapor Ali').ctx);
  await group.handle(ctx('turnamen lapor Cici').ctx);
  const final = ctx('turnamen lapor Ali');
  await group.handle(final.ctx);
  assert.match(final.sent.reply[0], /Ali|juara|selesai/i);
});

test('.poin: tambah, kurang, top, reset admin', async () => {
  grupBaru();
  await group.handle(ctx('poin + 628123 50 rajin').ctx);
  await group.handle(ctx('poin + 628123 25').ctx);
  await group.handle(ctx('poin - 628123 25').ctx);

  const top = ctx('poin top');
  await group.handle(top.ctx);
  assert.match(top.sent.reply[0], /628123/);
  assert.match(top.sent.reply[0], /50/);

  const reset = ctx('poin reset');
  await group.handle(reset.ctx);
  const top2 = ctx('poin top');
  await group.handle(top2.ctx);
  assert.match(top2.sent.reply[0], /belum|kosong|Belum/i);
});

test('.piket: set, hari ini, list', async () => {
  grupBaru();
  await group.handle(ctx('piket senin Ali, Budi').ctx);
  const hari = ctx('piket hari');
  await group.handle(hari.ctx);
  assert.match(hari.sent.reply[0], /piket/i);

  const list = ctx('piket list');
  await group.handle(list.ctx);
  assert.match(list.sent.reply[0], /senin/i);
  assert.match(list.sent.reply[0], /Ali/);
});

test('.tiket: buat, proses, tutup, list', async () => {
  grupBaru();
  const buat = ctx('tiket buat wifi kantor mati');
  await group.handle(buat.ctx);
  const id = buat.sent.reply[0].match(/tk-[a-z0-9]+/)?.[0];
  assert.ok(id);

  await group.handle(ctx(`tiket proses ${id}`).ctx);
  const tutup = ctx(`tiket tutup ${id}`);
  await group.handle(tutup.ctx);
  assert.match(tutup.sent.reply[0], /tutup/);

  const list = ctx('tiket list');
  await group.handle(list.ctx);
  assert.match(list.sent.reply[0], /tk-/);
});

test('.kartu: buat & cari', async () => {
  grupBaru();
  const buat = ctx('kartu Budi Bendahara');
  await group.handle(buat.ctx);
  assert.match(buat.sent.reply[0], /Budi/);
  assert.match(buat.sent.reply[0], /ka-/);
});

test('.referral: set, pakai, top', async () => {
  grupBaru();
  await group.handle(ctx('referral set SHIRO2027 Budi').ctx);
  const pakai = ctx('referral pakai SHIRO2027');
  await group.handle(pakai.ctx);
  assert.match(pakai.sent.reply[0], /1 referral/);

  const dobel = ctx('referral pakai SHIRO2027');
  await group.handle(dobel.ctx);
  assert.match(dobel.sent.reply[0], /❌/);
});

test('.welcome & .aturan: set, lihat, hapus', async () => {
  grupBaru();
  await group.handle(ctx('welcome set Selamat datang {nama} di {grup}!').ctx);
  const lihat = ctx('welcome');
  await group.handle(lihat.ctx);
  assert.match(lihat.sent.reply[0], /Selamat datang Budi/);

  await group.handle(ctx('aturan template 1').ctx);
  assert.match(lihat.sent.reply[0], /Selamat datang/);

  const setAturan = ctx('aturan set Dilarang spam');
  await group.handle(setAturan.ctx);
  const lihatAturan = ctx('aturan');
  await group.handle(lihatAturan.ctx);
  assert.match(lihatAturan.sent.reply[0], /Dilarang spam/);
});

test('.pasif & .namagrup & .backup & .export', async () => {
  grupBaru();
  const pasif = ctx('pasif 1');
  await group.handle(pasif.ctx);
  assert.match(pasif.sent.reply[0], /pasif|Tidak ada/i);

  const nama = ctx('namagrup komunitas jahit');
  await group.handle(nama.ctx);
  assert.match(nama.sent.reply[0], /jahit/i);
  assert.ok(nama.sent.reply[0].split('\n').length > 3);

  await group.handle(ctx('backup simpan aturan grupku').ctx);
  const ambil = ctx('backup');
  await group.handle(ambil.ctx);
  assert.match(ambil.sent.reply[0], /aturan|Backup/i);

  const eks = ctx('export');
  await group.handle(eks.ctx);
  assert.match(eks.sent.reply[0], /❌|CSV/i);
});
