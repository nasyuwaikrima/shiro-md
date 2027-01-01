// Test cek ejaan & kata baku lokal: bank nonbaku → baku, cek per kata,
// perbaikan teks, dan command premium .ejaan.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { importWithTestData } from '../helper.js';

const { ejaan, utility } = await importWithTestData([
  'src/lib/ejaan.js',
  'src/commands/utility.js',
]);

test('Bank KATA_BAKU: pasangan valid dan tidak ada entri identitas', () => {
  const keys = Object.keys(ejaan.KATA_BAKU);
  assert.ok(keys.length >= 50);
  assert.ok(keys.every((k) => ejaan.KATA_BAKU[k] && ejaan.KATA_BAKU[k] !== k));
  assert.ok(ejaan.KATA_BAKU.apotik === 'apotek');
  assert.ok(ejaan.KATA_BAKU.resiko === 'risiko');
  assert.ok(ejaan.KATA_BAKU.dimana === 'di mana');
  assert.ok(ejaan.KATA_BAKU['kerjasama'] === 'kerja sama');
});

test('cekEjaan: deteksi kata nonbaku, unik, abaikan kata baku', () => {
  const hasil = ejaan.cekEjaan('silahkan datang ke apotik dekat sini');
  assert.deepEqual(
    hasil.map((h) => h.nonbaku),
    ['silahkan', 'apotik'],
  );
  assert.equal(hasil[0].baku, 'silakan');
  assert.equal(hasil[1].baku, 'apotek');

  const ulang = ejaan.cekEjaan('resiko resiko RISIKO');
  assert.deepEqual(
    ulang.map((h) => h.nonbaku),
    ['resiko'],
  );

  const bersih = ejaan.cekEjaan('silakan datang ke apotek');
  assert.deepEqual(bersih, []);

  assert.deepEqual(ejaan.cekEjaan(''), []);
  assert.deepEqual(ejaan.cekEjaan(null), []);

  const duaKata = ejaan.cekEjaan('kerjasama dimana saja');
  assert.deepEqual(
    duaKata.map((h) => `${h.nonbaku}=${h.baku}`),
    ['kerjasama=kerja sama', 'dimana=di mana'],
  );
});

test('perbaikiEjaan: ganti nonbaku, pertahankan kapitalisasi posisi, dua kata', () => {
  assert.equal(
    ejaan.perbaikiEjaan('silahkan datang ke apotik'),
    'silakan datang ke apotek',
  );
  assert.equal(
    ejaan.perbaikiEjaan('Apotik itu punya resiko kerjasama'),
    'Apotek itu punya risiko kerja sama',
  );
  assert.equal(
    ejaan.perbaikiEjaan('teks sudah baku'),
    'teks sudah baku',
  );
  assert.equal(ejaan.perbaikiEjaan(null), '');
});

function ctxEjaan(text, overrides = {}) {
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
    quoted: null,
    ...overrides,
  };
  return { ctx, sent };
}

test('ejaan/baku: pengguna free ditolak dengan promo premium', async () => {
  for (const cmd of ['ejaan silahkan', 'baku apotik', 'ejaan']) {
    const { ctx, sent } = ctxEjaan(cmd, { isPremium: false });
    await utility.handle(ctx);
    assert.equal(sent.premium.length, 1, cmd);
    assert.match(sent.premium[0], /premium/i);
    assert.equal(sent.reply.length, 0, cmd);
  }
});

test('.ejaan: temuan, perbaikan, teks baku, reply pesan, dan batas', async () => {
  const temuan = ctxEjaan('ejaan silahkan ambil obat di apotik dengan ijin');
  await utility.handle(temuan.ctx);
  assert.match(temuan.sent.reply[0], /✍️ \*Cek Ejaan\* \(3 perbaikan\)/);
  assert.ok(temuan.sent.reply[0].includes('silahkan → silakan'));
  assert.ok(temuan.sent.reply[0].includes('apotik → apotek'));
  assert.ok(temuan.sent.reply[0].includes('ijin → izin'));
  assert.ok(temuan.sent.reply[0].includes('silakan ambil obat di apotek dengan izin'));
  assert.match(temuan.sent.reply[0], /Bank lokal EYD/);

  const baku = ctxEjaan('ejaan ini teks sudah baku semua');
  await utility.handle(baku.ctx);
  assert.match(baku.sent.reply[0], /✅ \*Ejaan sudah baku\*/);

  const dariReply = ctxEjaan('ejaan', { quoted: { text: 'resiko kerjasama dimana' } });
  await utility.handle(dariReply.ctx);
  assert.ok(dariReply.sent.reply[0].includes('resiko → risiko'));
  assert.ok(dariReply.sent.reply[0].includes('dimana → di mana'));

  const alias = ctxEjaan('baku nasehat ijin');
  await utility.handle(alias.ctx);
  assert.ok(alias.sent.reply[0].includes('nasehat → nasihat'));
  assert.ok(alias.sent.reply[0].includes('ijin → izin'));

  const bantuan = ctxEjaan('ejaan bantuan');
  await utility.handle(bantuan.ctx);
  assert.match(bantuan.sent.reply[0], /Format:/);
  assert.match(bantuan.sent.reply[0], /\.ejaan <teks>/);

  const kepanjangan = ctxEjaan(`ejaan ${'a'.repeat(1001)}`);
  await utility.handle(kepanjangan.ctx);
  assert.match(kepanjangan.sent.reply[0], /Maksimal 1000 karakter/);
});
