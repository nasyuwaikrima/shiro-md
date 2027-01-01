// Test katalog produk dan pesanan grup premium: sanitasi data, command
// .katalog/.order, gate admin/grup, serta siklus status pesanan.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { importWithTestData } from '../helper.js';

const { groups, group, shop } = await importWithTestData([
  'src/lib/groups.js',
  'src/commands/group.js',
  'src/lib/shop.js',
]);

function buatCtx(text, overrides = {}) {
  /** @type {{ reply: string[], adminAlert: string[], premium: string[] }} */
  const sent = { reply: [], adminAlert: [], premium: [] };
  const parts = String(text).trim().split(/\s+/).filter(Boolean);
  const ctx = {
    m: { chat: 'g-katalog@g.us', key: { id: 'x' }, sender: 'admin1@s.whatsapp.net' },
    sock: { sendMessage: async () => ({ key: { id: 'y' } }) },
    text: parts.slice(1).join(' '),
    args: parts.slice(1),
    command: 'katalog',
    isGroup: true,
    isOwner: false,
    isAdmins: true,
    isBotAdmins: true,
    senderPn: 'admin1@s.whatsapp.net',
    pushname: 'Admin',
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
  return { ctx, sent };
}

test('sanitizeCatalog: slug unik, harga bulat, buang entri tidak valid', () => {
  const catalog = groups.sanitizeCatalog({
    items: [
      { name: 'Keripik Singkong', price: '25000', note: 'Renyah' },
      { name: 'keripik singkong', price: 30000 },
      { name: '', price: 1000 },
      { name: 'Gratis', price: -1 },
      { name: 'Teh', price: 5000.4 },
    ],
  });
  assert.equal(catalog.items.length, 3);
  assert.deepEqual(catalog.items[0], {
    id: 'keripik-singkong',
    name: 'Keripik Singkong',
    price: 25000,
    note: 'Renyah',
  });
  assert.equal(catalog.items[1].id, 'keripik-singkong-2');
  assert.equal(catalog.items[2].price, 5000);
});

test('.katalog: grup free ditolak promo, member non-admin tidak bisa ubah', async () => {
  const free = buatCtx('katalog list');
  await group.handle(free.ctx);
  assert.equal(free.sent.premium.length, 1);

  const chat = 'g-katalog-admin@g.us';
  groups.setGroupPremium(chat, null);
  const member = buatCtx('katalog add Kopi | 15000', {
    m: { chat },
    isAdmins: false,
  });
  await group.handle(member.ctx);
  assert.equal(member.sent.adminAlert.length, 1);
  assert.equal(member.sent.reply.length, 0);
});

test('.katalog: admin bisa add, list, del, clear di grup premium', async () => {
  const chat = 'g-katalog-cmd@g.us';
  groups.setGroupPremium(chat, null);

  const add = buatCtx('katalog add Keripik | 25000 | Renyah', { m: { chat } });
  await group.handle(add.ctx);
  assert.match(add.sent.reply[0], /keripik/);
  assert.match(add.sent.reply[0], /25\.000/);

  const list = buatCtx('katalog list', { m: { chat } });
  await group.handle(list.ctx);
  assert.match(list.sent.reply[0], /keripik/);
  assert.match(list.sent.reply[0], /Renyah/);

  const del = buatCtx('katalog del keripik', { m: { chat } });
  await group.handle(del.ctx);
  assert.match(del.sent.reply[0], /Sisa 0 produk/);

  const kosong = buatCtx('katalog list', { m: { chat } });
  await group.handle(kosong.ctx);
  assert.match(kosong.sent.reply[0], /Katalog masih kosong/);
});

test('.katalog: backup/restore membawa katalog', () => {
  const chat = 'g-katalog-backup@g.us';
  groups.setCatalog(chat, {
    items: [{ name: 'Kopi', price: 15000, note: 'Panas' }],
  });
  const backup = groups.exportGroupBackup(chat);
  assert.equal(backup.config.catalog.items[0].id, 'kopi');

  groups.setCatalog(chat, { items: [] });
  groups.importGroupBackup(chat, backup);
  assert.deepEqual(groups.getCatalog(chat).items, backup.config.catalog.items);
});

test('.order: validasi produk, jumlah, dan buat pesanan pending', async () => {
  const chat = 'g-order@g.us';
  groups.setGroupPremium(chat, null);
  groups.setCatalog(chat, {
    items: [{ name: 'Keripik', price: 25000, note: 'Renyah' }],
  });

  const format = buatCtx('order keripik', { m: { chat }, command: 'order' });
  await group.handle(format.ctx);
  assert.match(format.sent.reply[0], /Format: \.order/);

  const qty = buatCtx('order keripik 0', { m: { chat }, command: 'order' });
  await group.handle(qty.ctx);
  assert.match(qty.sent.reply[0], /Jumlah harus/);

  const produk = buatCtx('order tidakada 1', { m: { chat }, command: 'order' });
  await group.handle(produk.ctx);
  assert.match(produk.sent.reply[0], /tidak ada di katalog/);

  const ok = buatCtx('order keripik 2 bungkus', {
    m: { chat },
    command: 'order',
    senderPn: 'buyer@s.whatsapp.net',
    pushname: 'Budi',
    isAdmins: false,
  });
  await group.handle(ok.ctx);
  assert.match(ok.sent.reply[0], /Pesanan dibuat/);
  assert.match(ok.sent.reply[0], /50\.000/);

  const pending = shop.listOrders(chat, { status: 'pending' });
  assert.equal(pending.length, 1);
  assert.equal(pending[0].buyerName, 'Budi');
  assert.equal(pending[0].note, 'bungkus');
  assert.equal(pending[0].total, 50000);
});

test('.order: admin lihat daftar, tandai selesai, batalkan; isolasi chat', async () => {
  const chat = 'g-order-admin@g.us';
  groups.setGroupPremium(chat, null);
  groups.setCatalog(chat, {
    items: [
      { name: 'Kopi', price: 15000 },
      { name: 'Teh', price: 10000 },
    ],
  });

  const o1 = buatCtx('order kopi 1', {
    m: { chat }, command: 'order', senderPn: 'a@s.whatsapp.net', isAdmins: false,
  });
  await group.handle(o1.ctx);
  const id1 = /ord-[a-z0-9-]+/.exec(o1.sent.reply[0])?.[0];
  assert.ok(id1);

  const o2 = buatCtx('order teh 3', {
    m: { chat }, command: 'order', senderPn: 'b@s.whatsapp.net', isAdmins: false,
  });
  await group.handle(o2.ctx);
  const id2 = /ord-[a-z0-9-]+/.exec(o2.sent.reply[0])?.[0];
  assert.ok(id2);

  const list = buatCtx('order list', { m: { chat }, command: 'order' });
  await group.handle(list.ctx);
  assert.match(list.sent.reply[0], /Pesanan pending \(2\)/);

  const member = buatCtx(`order done ${id1}`, {
    m: { chat }, command: 'order', isAdmins: false,
  });
  await group.handle(member.ctx);
  assert.equal(member.sent.adminAlert.length, 1);

  const done = buatCtx(`order done ${id1}`, { m: { chat }, command: 'order' });
  await group.handle(done.ctx);
  assert.match(done.sent.reply[0], /ditandai selesai/);

  const dobel = buatCtx(`order done ${id1}`, { m: { chat }, command: 'order' });
  await group.handle(dobel.ctx);
  assert.match(dobel.sent.reply[0], /sudah diproses/);

  const batal = buatCtx(`order batal ${id2}`, { m: { chat }, command: 'order' });
  await group.handle(batal.ctx);
  assert.match(batal.sent.reply[0], /dibatalkan/);

  assert.equal(shop.listOrders(chat, { status: 'pending' }).length, 0);
  assert.equal(shop.getOrder(chat, id1)?.status, 'done');
  assert.equal(shop.getOrder('g-lain@g.us', id1), null);
  assert.equal(shop.updateOrderStatus('g-lain@g.us', id1, 'cancelled'), null);
});
