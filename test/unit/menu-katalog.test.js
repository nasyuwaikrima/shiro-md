// Test menu katalog dinamis.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { importWithTestData } from '../helper.js';

const { MENU_KATEGORI, menuKategoriDaftar, menuTampil } = await import('../../src/lib/menu-katalog.js');
const { utility } = await importWithTestData(['src/commands/utility.js']);
const handle = utility.handle;

test('menu: peta kategori valid', () => {
  const daftar = menuKategoriDaftar();
  assert.ok(daftar.length >= 15, `kategori cuma ${daftar.length}`);
  assert.ok(Object.values(MENU_KATEGORI).every((c) => Array.isArray(c) && c.length > 0));
  const total = Object.values(MENU_KATEGORI).reduce((t, c) => t + c.length, 0);
  assert.ok(total >= 900, `total command di menu ${total}`);
  // tidak ada command ganda antar kategori
  /** @type {string[]} */ const semua = Object.values(MENU_KATEGORI).flat();
  assert.equal(semua.length, new Set(semua).size, 'ada command ganda antar kategori');
});

test('menu: tampil daftar & satu kategori & salah', () => {
  const semua = menuTampil('');
  assert.match(semua.teks, /Kategori/);
  assert.match(semua.teks, /Kesehatan/);

  const satu = menuTampil('kesehatan');
  assert.match(satu.teks, /\.kalori|\.tdee/);
  assert.equal(satu.jumlah > 0, true);

  const salah = menuTampil('astrofisika');
  assert.match(salah.teks, /tidak ada|Pilihan/i);
});

test('menu: command .daftar ter-wire (premium)', async () => {
  const sent = { reply: /** @type {string[]} */ ([]), premium: /** @type {string[]} */ ([]) };
  const buat = (text, isPremium) => ({
    m: { chat: '6281@s.whatsapp.net', sender: '6281@s.whatsapp.net', key: { id: 'x' } },
    sock: { sendMessage: async () => ({}) },
    text,
    args: text ? text.split(/\s+/) : [],
    command: 'daftar',
    isPremium,
    isOwner: false,
    reply: async (t) => sent.reply.push(t),
    alert: { card: async () => ({}), premiumAlert: async (t) => sent.premium.push(t) },
  });
  await handle(buat('daftar', false));
  assert.equal(sent.premium.length, 1);

  await handle(buat('daftar game', true));
  assert.match(sent.reply[0], /Game/i);
});
