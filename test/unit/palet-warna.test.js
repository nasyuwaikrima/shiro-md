// Test palet warna dari gambar: dominan, hex/porsi, validasi, dan command
// premium .palet.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import sharp from 'sharp';
import { importWithTestData } from '../helper.js';

const { 'palet-warna': palet, utility } = await importWithTestData([
  'src/lib/palet-warna.js',
  'src/commands/utility.js',
]);

async function gambarDuaWarna() {
  const svg = Buffer.from(
    `<svg width="60" height="60" xmlns="http://www.w3.org/2000/svg">` +
      `<rect width="60" height="60" fill="#ff0000"/>` +
      `<rect width="30" height="60" fill="#0000ff"/>` +
      `</svg>`,
  );
  return sharp(svg).png().toBuffer();
}

test('paletWarna: warna dominan merah & biru, porsi ±50%', async () => {
  const p = await palet.paletWarna(await gambarDuaWarna(), { jumlah: 5 });
  const hexes = p.warna.map((w) => w.hex);
  assert.ok(hexes.includes('#ff0000'), JSON.stringify(hexes));
  assert.ok(hexes.includes('#0000ff'), JSON.stringify(hexes));
  const merah = p.warna.find((w) => w.hex === '#ff0000');
  assert.ok(merah.porsi > 40 && merah.porsi < 60);
  assert.deepEqual(merah.rgb, [255, 0, 0]);
  assert.ok(p.sampelPiksel > 0);
});

test('paletWarna: jumlah dibatasi 3-8 dan validasi', async () => {
  const img = await gambarDuaWarna();
  const sedikit = await palet.paletWarna(img, { jumlah: 3 });
  assert.ok(sedikit.warna.length >= 1 && sedikit.warna.length <= 3);
  const delapan = await palet.paletWarna(img, { jumlah: 8 });
  assert.ok(delapan.warna.length <= palet.PALET_MAX);
  await assert.rejects(() => palet.paletWarna(img, { jumlah: 20 }), /Jumlah warna harus 3-8/);
  await assert.rejects(() => palet.paletWarna(img, { jumlah: 1 }), /Jumlah warna harus 3-8/);
  await assert.rejects(() => palet.paletWarna(img, { jumlah: 2 }), /Jumlah warna harus 3-8/);
  await assert.rejects(() => palet.paletWarna(Buffer.from('bukan gambar')), /unsupported|Input buffer/);
});

test('formatPalet: hex, rgb, porsi', () => {
  const p = {
    warna: [
      { rgb: [255, 0, 0], hex: '#ff0000', porsi: 50 },
      { rgb: [0, 0, 255], hex: '#0000ff', porsi: 50 },
    ],
    sampelPiksel: 100,
  };
  const out = palet.formatPalet(p);
  assert.match(out, /🎨 \*Palet Warna\* \(2 dominan\)/);
  assert.ok(out.includes('`#ff0000` — rgb(255, 0, 0) · ±50%'));
  assert.equal(palet.formatPalet(null), '');
});

function ctxPalet(text, overrides = {}) {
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
    mime: '',
    ...overrides,
  };
  return { ctx, sent };
}

test('.palet: pengguna free ditolak dengan promo premium', async () => {
  for (const cmd of ['palet', 'palet 6']) {
    const { ctx, sent } = ctxPalet(cmd, { isPremium: false });
    await utility.handle(ctx);
    assert.equal(sent.premium.length, 1, cmd);
    assert.match(sent.premium[0], /premium/i);
    assert.equal(sent.reply.length, 0, cmd);
  }
});

test('.palet: hasil hex, jumlah kustom, tanpa gambar, dan validasi', async () => {
  const img = await gambarDuaWarna();
  const quotedImage = { download: async () => img, msg: {} };

  const dasar = ctxPalet('palet', { mime: 'image/png', quoted: quotedImage });
  await utility.handle(dasar.ctx);
  assert.match(dasar.sent.reply[0], /🎨 \*Palet Warna\*/);
  assert.ok(dasar.sent.reply[0].includes('#ff0000'));
  assert.match(dasar.sent.reply[0], /Lokal via sharp/);

  const kustom = ctxPalet('palet 3', { mime: 'image/png', quoted: quotedImage });
  await utility.handle(kustom.ctx);
  assert.match(kustom.sent.reply[0], /\(3 dominan\)|\(2 dominan\)/);

  const tanpaGambar = ctxPalet('palet 6');
  await utility.handle(tanpaGambar.ctx);
  assert.match(tanpaGambar.sent.reply[0], /Kirim\/quote gambar dulu/);

  const jumlahSalah = ctxPalet('palet 20', { mime: 'image/png', quoted: quotedImage });
  await utility.handle(jumlahSalah.ctx);
  assert.match(jumlahSalah.sent.reply[0], /❌ Jumlah warna harus 3-8/);
});
