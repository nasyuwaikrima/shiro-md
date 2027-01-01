// Test gambar ke ASCII art: mapping gelap→terang, invert, lebar, dan
// command premium .ascii.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import sharp from 'sharp';
import { importWithTestData } from '../helper.js';

const { 'ascii-art': ascii, utility } = await importWithTestData([
  'src/lib/ascii-art.js',
  'src/commands/utility.js',
]);

test('gambarKeAscii: hitam → karakter gelap, putih → spasi, dimensi lebar', async () => {
  const hitam = await sharp({
    create: { width: 48, height: 10, channels: 3, background: { r: 0, g: 0, b: 0 } },
  }).png().toBuffer();
  const putih = await sharp({
    create: { width: 48, height: 10, channels: 3, background: { r: 255, g: 255, b: 255 } },
  }).png().toBuffer();

  const outHitam = await ascii.gambarKeAscii(hitam, { width: 20 });
  const barisHitam = outHitam.split('\n');
  assert.equal(barisHitam.length, Math.round(10 * (20 / 48)) || 1);
  assert.ok(barisHitam[0].startsWith('@'));

  const outPutih = await ascii.gambarKeAscii(putih, { width: 20 });
  assert.ok(outPutih.split('\n')[0].trim() === '');

  // invert: putih jadi karakter gelap
  const outInvert = await ascii.gambarKeAscii(putih, { width: 20, invert: true });
  assert.ok(outInvert.split('\n')[0].startsWith('@'));
});

test('gambarKeAscii: validasi lebar dan non-gambar', async () => {
  const png = await sharp({
    create: { width: 10, height: 10, channels: 3, background: { r: 128, g: 128, b: 128 } },
  }).png().toBuffer();
  await assert.rejects(
    () => ascii.gambarKeAscii(png, { width: 5 }),
    /Lebar ASCII harus angka 16-100/,
  );
  await assert.rejects(
    () => ascii.gambarKeAscii(png, { width: 101 }),
    /Lebar ASCII harus angka 16-100/,
  );
  await assert.rejects(
    () => ascii.gambarKeAscii(Buffer.from('bukan gambar')),
    /Input buffer contains unsupported image format|unsupported/,
  );
});

function ctxAscii(text, overrides = {}) {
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

test('.ascii: pengguna free ditolak dengan promo premium', async () => {
  for (const cmd of ['ascii', 'ascii 30', 'ascii invert']) {
    const { ctx, sent } = ctxAscii(cmd, { isPremium: false });
    await utility.handle(ctx);
    assert.equal(sent.premium.length, 1, cmd);
    assert.match(sent.premium[0], /premium/i);
    assert.equal(sent.reply.length, 0, cmd);
  }
});

test('.ascii: hasil art, invert, tanpa gambar, dan bantuan', async () => {
  const png = await sharp({
    create: { width: 96, height: 40, channels: 3, background: { r: 0, g: 0, b: 0 } },
  }).png().toBuffer();
  const quotedImage = { download: async () => png, msg: {} };

  const dasar = ctxAscii('ascii', { mime: 'image/png', quoted: quotedImage });
  await utility.handle(dasar.ctx);
  assert.match(dasar.sent.reply[0], /🖥️ \*ASCII Art\*/);
  assert.ok(dasar.sent.reply[0].includes('```'));
  assert.ok(dasar.sent.reply[0].includes('@'));

  const invert = ctxAscii('ascii invert', { mime: 'image/png', quoted: quotedImage });
  await utility.handle(invert.ctx);
  assert.match(invert.sent.reply[0], /ASCII Art/);

  const lebar = ctxAscii('ascii 30', { mime: 'image/png', quoted: quotedImage });
  await utility.handle(lebar.ctx);
  assert.match(lebar.sent.reply[0], /ASCII Art/);

  const tanpaGambar = ctxAscii('ascii 30');
  await utility.handle(tanpaGambar.ctx);
  assert.match(tanpaGambar.sent.reply[0], /Kirim\/quote gambar dulu/);

  const lebarSalah = ctxAscii('ascii 200', { mime: 'image/png', quoted: quotedImage });
  await utility.handle(lebarSalah.ctx);
  assert.match(lebarSalah.sent.reply[0], /❌ Lebar ASCII harus angka 16-100/);

  const bantuan = ctxAscii('ascii bantuan');
  await utility.handle(bantuan.ctx);
  assert.match(bantuan.sent.reply[0], /Format:/);
  assert.match(bantuan.sent.reply[0], /\.ascii invert/);
});
