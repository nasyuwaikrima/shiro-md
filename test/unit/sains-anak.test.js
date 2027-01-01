// Test eksperimen sains anak lokal: kategori/alias, pilihan acak per
// kategori, format lengkap, dan command premium .sains.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { importWithTestData } from '../helper.js';

const { 'sains-anak': sains, utility } = await importWithTestData([
  'src/lib/sains-anak.js',
  'src/commands/utility.js',
]);

test('resolveKategori & listKategori: alias dan jumlah per kategori', () => {
  assert.equal(sains.resolveKategori('Fisika'), 'fisika');
  assert.equal(sains.resolveKategori('physics'), 'fisika');
  assert.equal(sains.resolveKategori('chemistry'), 'kimia');
  assert.equal(sains.resolveKategori('bio'), 'biologi');
  assert.equal(sains.resolveKategori('cuaca'), 'udara');
  assert.equal(sains.resolveKategori('ngawur'), null);
  assert.equal(sains.resolveKategori(''), null);

  const list = sains.listKategori();
  assert.equal(list.length, 4);
  assert.deepEqual(
    list.map((k) => k.key),
    ['fisika', 'kimia', 'biologi', 'udara'],
  );
  assert.ok(list.every((k) => k.jumlah === 2));
  assert.equal(list[0].label, 'Fisika');
});

test('randomEksperimen: bank lengkap, filter kategori, dan rand terinjeksi', () => {
  const semua = sains.EKSPERIMEN;
  assert.equal(semua.length, 8);
  assert.ok(semua.every((e) => e.nama && e.bahan.length && e.langkah.length >= 3 && e.penjelasan && e.aman.length));

  const fisika = sains.randomEksperimen('fisika', () => 0);
  assert.equal(fisika.kategori, 'fisika');
  assert.equal(fisika.nama, semua.find((e) => e.kategori === 'fisika').nama);

  const kimiaTerakhir = sains.randomEksperimen('kimia', () => 0.999);
  const kimiaBank = semua.filter((e) => e.kategori === 'kimia');
  assert.equal(kimiaTerakhir.nama, kimiaBank.at(-1).nama);

  const acak = sains.randomEksperimen(null, () => 0);
  assert.equal(acak.nama, semua[0].nama);

  const cloned = sains.randomEksperimen(null, () => 0);
  assert.notEqual(cloned, semua[0]);
  assert.deepEqual(cloned, semua[0]);

  assert.equal(sains.randomEksperimen('ngawur'), null);
});

test('formatEksperimen: judul, kategori, bahan, langkah, penjelasan, aman', () => {
  const item = sains.randomEksperimen('kimia', () => 0);
  const out = sains.formatEksperimen(item);
  assert.ok(out.includes(`🔬 *${item.nama}*`));
  assert.match(out, /_Kategori: Kimia_/);
  assert.match(out, /🧺 \*Bahan\*/);
  assert.match(out, /1\. /);
  assert.match(out, /📋 \*Langkah\*/);
  assert.match(out, /💡 \*Kenapa bisa\?\*/);
  assert.match(out, /⚠️ \*Aman\*/);
  assert.match(out, /karbon dioksida|tegangan permukaan/);
  assert.equal(sains.formatEksperimen(null), '');
});

function ctxSains(text, overrides = {}) {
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

test('sains/eksperimen: pengguna free ditolak dengan promo premium', async () => {
  for (const cmd of ['sains', 'sains fisika', 'eksperimen kimia', 'sains list']) {
    const { ctx, sent } = ctxSains(cmd, { isPremium: false });
    await utility.handle(ctx);
    assert.equal(sent.premium.length, 1, cmd);
    assert.match(sent.premium[0], /premium/i);
    assert.equal(sent.reply.length, 0, cmd);
  }
});

test('.sains: acak, kategori, list, bantuan, dan validasi kategori', async () => {
  const acak = ctxSains('sains');
  await utility.handle(acak.ctx);
  assert.match(acak.sent.reply[0], /🔬 \*/);
  assert.match(acak.sent.reply[0], /🧺 \*Bahan\*/);
  assert.match(acak.sent.reply[0], /📋 \*Langkah\*/);
  assert.match(acak.sent.reply[0], /⚠️ \*Aman\*/);
  assert.match(acak.sent.reply[0], /_Acak · \.sains <kategori>/);

  const kategori = ctxSains('sains biologi');
  await utility.handle(kategori.ctx);
  assert.match(kategori.sent.reply[0], /_Kategori: Biologi_/);
  assert.match(kategori.sent.reply[0], /_Acak dari Biologi · \.sains biologi lagi/);

  const alias = ctxSains('eksperimen udara');
  await utility.handle(alias.ctx);
  assert.match(alias.sent.reply[0], /_Kategori: Udara & cuaca_/);

  const list = ctxSains('sains list');
  await utility.handle(list.ctx);
  assert.match(list.sent.reply[0], /Kategori Eksperimen/);
  assert.ok(list.sent.reply[0].includes('fisika — Fisika (2 eksperimen)'));
  assert.ok(list.sent.reply[0].includes('udara — Udara & cuaca (2 eksperimen)'));

  const bantuan = ctxSains('sains bantuan');
  await utility.handle(bantuan.ctx);
  assert.match(bantuan.sent.reply[0], /Format:/);
  assert.match(bantuan.sent.reply[0], /\.sains <kategori>/);

  const salah = ctxSains('sains ngawur');
  await utility.handle(salah.ctx);
  assert.match(salah.sent.reply[0], /tidak dikenal/);
  assert.match(salah.sent.reply[0], /fisika, kimia, biologi, udara/);
});
