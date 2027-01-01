// Test generator nama bayi lokal: alias gender, filter gender/awalan, cari
// nama/arti, pemilihan acak tanpa duplikat, dan command premium .namabayi.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { importWithTestData } from '../helper.js';

const { 'nama-bayi': namaBayi, utility } = await importWithTestData([
  'src/lib/nama-bayi.js',
  'src/commands/utility.js',
]);

test('resolveGender & data bank: alias, jumlah seimbang, arti tidak kosong', () => {
  assert.equal(namaBayi.resolveGender('L'), 'l');
  assert.equal(namaBayi.resolveGender('laki-laki'), 'l');
  assert.equal(namaBayi.resolveGender('pria'), 'l');
  assert.equal(namaBayi.resolveGender('cowok'), 'l');
  assert.equal(namaBayi.resolveGender('P'), 'p');
  assert.equal(namaBayi.resolveGender('perempuan'), 'p');
  assert.equal(namaBayi.resolveGender('wanita'), 'p');
  assert.equal(namaBayi.resolveGender('cewek'), 'p');
  assert.equal(namaBayi.resolveGender('ngawur'), null);
  assert.equal(namaBayi.resolveGender(''), null);

  const laki = namaBayi.NAMA_BAYI.filter((n) => n.gender === 'l');
  const perempuan = namaBayi.NAMA_BAYI.filter((n) => n.gender === 'p');
  assert.equal(laki.length, 40);
  assert.equal(perempuan.length, 40);
  assert.ok(namaBayi.NAMA_BAYI.every((n) => n.nama && n.arti));
  assert.equal(
    new Set(namaBayi.NAMA_BAYI.map((n) => n.nama)).size,
    namaBayi.NAMA_BAYI.length,
  );
});

test('filterNamaBayi & searchNamaBayi: gender, awalan, cari arti/nama', () => {
  const lakiA = namaBayi.filterNamaBayi({ gender: 'l', prefix: 'a' });
  assert.equal(lakiA.length, 9);
  assert.ok(lakiA.every((n) => n.gender === 'l' && n.nama.startsWith('A')));

  assert.equal(namaBayi.filterNamaBayi({ prefix: 'zz' }).length, 0);
  assert.equal(namaBayi.filterNamaBayi({}).length, 80);

  const cahaya = namaBayi.searchNamaBayi('cahaya');
  assert.ok(cahaya.some((n) => n.nama === 'Cahaya'));
  assert.ok(cahaya.some((n) => n.nama === 'Cahyo'));

  const bunga = namaBayi.searchNamaBayi('bunga');
  assert.ok(bunga.length >= 3);
  assert.ok(bunga.every((n) => /bunga/i.test(n.nama) || /bunga/i.test(n.arti)));

  const multi = namaBayi.searchNamaBayi('bunga melati');
  assert.ok(multi.some((n) => n.nama === 'Melati'));
  assert.ok(multi.some((n) => n.nama === 'Yasmin'));

  assert.deepEqual(namaBayi.searchNamaBayi(''), []);
  assert.deepEqual(namaBayi.searchNamaBayi('xyzxyz'), []);
  assert.ok(namaBayi.searchNamaBayi('a', { limit: 3 }).length <= 3);
});

test('generateNamaBayi: tanpa duplikat, hormati count, dan batas 1-10', () => {
  const acak = namaBayi.generateNamaBayi({ rand: () => 0 });
  assert.equal(acak.items.length, 5);
  assert.equal(acak.total, 80);
  assert.equal(acak.items[0].nama, 'Aditya');
  assert.equal(new Set(acak.items.map((n) => n.nama)).size, 5);

  const laki = namaBayi.generateNamaBayi({ gender: 'l', rand: () => 0.999 });
  assert.equal(laki.total, 40);
  assert.ok(laki.items.every((n) => n.gender === 'l'));

  const awalan = namaBayi.generateNamaBayi({
    gender: 'l',
    prefix: 'a',
    count: 5,
    rand: () => 0,
  });
  assert.equal(awalan.total, 9);
  assert.equal(awalan.items.length, 5);
  assert.ok(awalan.items.every((n) => n.nama.startsWith('A')));

  const semua = namaBayi.generateNamaBayi({ gender: 'l', prefix: 'a', count: 20 });
  assert.equal(semua.items.length, 9);

  const nol = namaBayi.generateNamaBayi({ count: 0 });
  assert.equal(nol.items.length, namaBayi.NAMA_BAYI_DEFAULT_COUNT);

  const kosong = namaBayi.generateNamaBayi({ prefix: 'zz' });
  assert.equal(kosong.items.length, 0);
  assert.equal(kosong.total, 0);
});

test('formatNamaBayiList: judul gender, awalan, dan label jenis', () => {
  const items = namaBayi.filterNamaBayi({ gender: 'l', prefix: 'a' }).slice(0, 2);
  const out = namaBayi.formatNamaBayiList(items, { gender: 'l', prefix: 'a' });
  assert.match(out, /👶 \*Nama Bayi Laki-laki\* · awalan "a"/);
  assert.ok(out.includes('1. *Aditya* (Laki-laki) — Matahari'));
  assert.ok(out.includes('2. *Adi* (Laki-laki) — Pertama, utama'));

  const netral = namaBayi.formatNamaBayiList(items);
  assert.match(netral, /👶 \*Nama Bayi\*\n/);
});

function ctxNamaBayi(text, overrides = {}) {
  const sent = {
    reply: /** @type {string[]} */ ([]),
    premium: /** @type {string[]} */ ([]),
  };
  const trimmed = String(text).trim();
  const head = trimmed.match(/^(\S+)(?:\s+([\s\S]*))?$/);
  const rest = head?.[2] || '';
  const parts = rest ? rest.split(/\s+/).filter(Boolean) : [];
  const ctx = {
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
  return { ctx, sent };
}

test('namabayi: pengguna free ditolak dengan promo premium', async () => {
  for (const cmd of ['namabayi', 'namabayi l a', 'babyname', 'namabayi cari cahaya']) {
    const { ctx, sent } = ctxNamaBayi(cmd, { isPremium: false });
    await utility.handle(ctx);
    assert.equal(sent.premium.length, 1, cmd);
    assert.match(sent.premium[0], /premium/i);
    assert.equal(sent.reply.length, 0, cmd);
  }
});

test('.namabayi: default, gender, awalan, jumlah, dan validasi', async () => {
  const def = ctxNamaBayi('namabayi');
  await utility.handle(def.ctx);
  assert.match(def.sent.reply[0], /👶 \*Nama Bayi\*/);
  assert.equal((def.sent.reply[0].match(/^\d+\. \*/gm) || []).length, 5);
  assert.match(def.sent.reply[0], /Menampilkan 5 dari 80 nama/);

  const laki = ctxNamaBayi('namabayi l');
  await utility.handle(laki.ctx);
  assert.match(laki.sent.reply[0], /Nama Bayi Laki-laki/);
  assert.ok(laki.sent.reply[0].includes('(Laki-laki)'));

  const perempuan = ctxNamaBayi('namabayi cewek 3');
  await utility.handle(perempuan.ctx);
  assert.match(perempuan.sent.reply[0], /Nama Bayi Perempuan/);
  assert.equal((perempuan.sent.reply[0].match(/^\d+\. \*/gm) || []).length, 3);

  const awalan = ctxNamaBayi('namabayi l a 5');
  await utility.handle(awalan.ctx);
  assert.match(awalan.sent.reply[0], /awalan "a"/);
  assert.match(awalan.sent.reply[0], /Menampilkan 5 dari 9 nama/);

  const awalanSaja = ctxNamaBayi('namabayi se');
  await utility.handle(awalanSaja.ctx);
  assert.match(awalanSaja.sent.reply[0], /awalan "se"/);
  assert.ok(awalanSaja.sent.reply[0].includes('*Sekar*'));

  const alias = ctxNamaBayi('babyname p 2');
  await utility.handle(alias.ctx);
  assert.match(alias.sent.reply[0], /Nama Bayi Perempuan/);

  const kosong = ctxNamaBayi('namabayi x');
  await utility.handle(kosong.ctx);
  assert.match(kosong.sent.reply[0], /Tidak ada nama bayi awalan "x"/);

  const jumlahSalah = ctxNamaBayi('namabayi l 20');
  await utility.handle(jumlahSalah.ctx);
  assert.match(jumlahSalah.sent.reply[0], /Jumlah harus 1-10/);

  const bukanAngka = ctxNamaBayi('namabayi l a 5 7');
  await utility.handle(bukanAngka.ctx);
  assert.match(bukanAngka.sent.reply[0], /Format:/);

  const awalanSalah = ctxNamaBayi('namabayi l a1');
  await utility.handle(awalanSalah.ctx);
  assert.match(awalanSalah.sent.reply[0], /Awalan "a1" tidak valid/);

  const angkaSalah = ctxNamaBayi('namabayi l a sepuluh');
  await utility.handle(angkaSalah.ctx);
  assert.match(angkaSalah.sent.reply[0], /Jumlah "sepuluh" tidak valid/);

  const bantuan = ctxNamaBayi('namabayi bantuan');
  await utility.handle(bantuan.ctx);
  assert.match(bantuan.sent.reply[0], /\.namabayi l\|p \[awalan\] \[1-10\]/);
});

test('.namabayi cari: nama/arti, multi-kata, kosong, dan batas panjang', async () => {
  const cari = ctxNamaBayi('namabayi cari cahaya');
  await utility.handle(cari.ctx);
  assert.match(cari.sent.reply[0], /Cari Nama: "cahaya"/);
  assert.ok(cari.sent.reply[0].includes('*Cahaya*'));
  assert.ok(cari.sent.reply[0].includes('*Cahyo*'));

  const arti = ctxNamaBayi('namabayi cari bunga melati');
  await utility.handle(arti.ctx);
  assert.ok(arti.sent.reply[0].includes('*Melati*'));
  assert.ok(arti.sent.reply[0].includes('*Yasmin*'));

  const kosong = ctxNamaBayi('namabayi cari xyzxyz');
  await utility.handle(kosong.ctx);
  assert.match(kosong.sent.reply[0], /Tidak ada nama bayi yang cocok/);

  const tanpaKata = ctxNamaBayi('namabayi cari');
  await utility.handle(tanpaKata.ctx);
  assert.match(tanpaKata.sent.reply[0], /\.namabayi cari <kata>/);

  const panjang = ctxNamaBayi(`namabayi cari ${'a'.repeat(61)}`);
  await utility.handle(panjang.ctx);
  assert.match(panjang.sent.reply[0], /maksimal 60 karakter/);
});
