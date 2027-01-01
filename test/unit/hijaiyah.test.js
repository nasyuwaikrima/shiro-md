// Test transliterasi Latin → Hijaiyah: harakat, sukun akhir, digraf, huruf
// khas p/g/v, angka Arab-Indi, peta karakter, dan command premium .hijaiyah.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { importWithTestData } from '../helper.js';

const { hijaiyah, utility } = await importWithTestData([
  'src/lib/hijaiyah.js',
  'src/commands/utility.js',
]);

test('toHijaiyah: harakat, sukun akhir, dan huruf tunggal', () => {
  assert.equal(hijaiyah.toHijaiyah('aku'), 'اَكُ');
  assert.equal(hijaiyah.toHijaiyah('batik'), 'بَتِكْ');
  assert.equal(hijaiyah.toHijaiyah('bismillah'), 'بِسْمِلْلَهْ');
  assert.equal(hijaiyah.toHijaiyah('a'), 'اَ');
  assert.equal(hijaiyah.toHijaiyah('i'), 'اِ');
  assert.equal(hijaiyah.toHijaiyah('u'), 'اُ');
  assert.equal(hijaiyah.toHijaiyah('o'), 'اُو');
  assert.equal(hijaiyah.toHijaiyah(''), '');
  assert.equal(hijaiyah.toHijaiyah(null), '');
});

test('toHijaiyah: digraf kh/sy/ng/ny dan huruf khas p/g/v', () => {
  assert.equal(hijaiyah.toHijaiyah('khitan'), 'خِتَنْ');
  assert.equal(hijaiyah.toHijaiyah('syukur'), 'شُكُرْ');
  assert.equal(hijaiyah.toHijaiyah('ngaji'), 'ڭَجِ');
  assert.equal(hijaiyah.toHijaiyah('gunung'), 'غُنُڭْ');
  assert.equal(hijaiyah.toHijaiyah('pustaka'), 'پُسْتَكَ');
  assert.equal(hijaiyah.toHijaiyah('vokal'), 'ڤُوكَلْ');
  assert.equal(hijaiyah.toHijaiyah('nyaman'), 'ڽَمَنْ');
  // x → ks
  assert.ok(hijaiyah.toHijaiyah('x').includes('ك'));
});

test('toHijaiyah: kalimat, angka Arab-Indi, dan tanda baca tetap', () => {
  assert.equal(hijaiyah.toHijaiyah('2027'), '٢٠٢٧');
  const kalimat = hijaiyah.toHijaiyah('saya makan nasi');
  assert.ok(kalimat.includes(' '));
  assert.equal(kalimat.split(' ').length, 3);
  const tanda = hijaiyah.toHijaiyah('aku, oke!');
  assert.ok(tanda.includes(','));
  assert.ok(tanda.includes('!'));
  assert.ok(hijaiyah.toHijaiyah('oke').includes('اُو'));
});

test('getHijaiyahTable: konsonan unik, vokal, dan angka', () => {
  const table = hijaiyah.getHijaiyahTable();
  assert.equal(table.label, 'Hijaiyah');
  assert.ok(table.consonants.some((c) => c.latin === 'p' && c.char === 'پ'));
  assert.ok(table.consonants.some((c) => c.latin === 'ng' && c.char === 'ڭ'));
  assert.ok(table.consonants.some((c) => c.latin === 'sy' && c.char === 'ش'));
  assert.equal(new Set(table.consonants.map((c) => c.char)).size, table.consonants.length);
  assert.ok(table.vowels.some((v) => v.latin === 'o' && v.char === 'اُو'));
  assert.equal(table.digits, '٠١٢٣٤٥٦٧٨٩');
});

function ctxHijaiyah(text, overrides = {}) {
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

test('hijaiyah/arab: pengguna free ditolak dengan promo premium', async () => {
  for (const cmd of ['hijaiyah aku', 'arab batik', 'hijaiyah peta', 'hijaiyah']) {
    const { ctx, sent } = ctxHijaiyah(cmd, { isPremium: false });
    await utility.handle(ctx);
    assert.equal(sent.premium.length, 1, cmd);
    assert.match(sent.premium[0], /premium/i);
    assert.equal(sent.reply.length, 0, cmd);
  }
});

test('.hijaiyah: transliterasi, peta, bantuan, alias, dan batas panjang', async () => {
  const dasar = ctxHijaiyah('hijaiyah aku');
  await utility.handle(dasar.ctx);
  assert.match(dasar.sent.reply[0], /🕌 \*Latin → Hijaiyah\*/);
  assert.ok(dasar.sent.reply[0].includes('aku'));
  assert.ok(dasar.sent.reply[0].includes('اَكُ'));
  assert.match(dasar.sent.reply[0], /transliterasi umum/);

  const kalimat = ctxHijaiyah('hijaiyah batik 2027');
  await utility.handle(kalimat.ctx);
  assert.ok(kalimat.sent.reply[0].includes('٢٠٢٧'));

  const peta = ctxHijaiyah('hijaiyah peta');
  await utility.handle(peta.ctx);
  assert.match(peta.sent.reply[0], /Peta Hijaiyah/);
  assert.ok(peta.sent.reply[0].includes('p پ'));
  assert.ok(peta.sent.reply[0].includes('ng ڭ'));
  assert.ok(peta.sent.reply[0].includes('o اُو'));
  assert.ok(peta.sent.reply[0].includes('٠١٢٣٤٥٦٧٨٩'));

  const alias = ctxHijaiyah('arab syukur');
  await utility.handle(alias.ctx);
  assert.ok(alias.sent.reply[0].includes('شُكُرْ'));

  const bantuan = ctxHijaiyah('hijaiyah');
  await utility.handle(bantuan.ctx);
  assert.match(bantuan.sent.reply[0], /Format:/);
  assert.match(bantuan.sent.reply[0], /\.hijaiyah <teks>/);

  const kepanjangan = ctxHijaiyah(`hijaiyah ${'a'.repeat(301)}`);
  await utility.handle(kepanjangan.ctx);
  assert.match(kepanjangan.sent.reply[0], /Maksimal 300 karakter/);
});
