// Test kartu ucapan/poster/sertifikat lokal: SVG layout, bungkus teks,
// render PNG via sharp, dan command premium .kartu/.poster/.sertifikat.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import sharp from 'sharp';
import { importWithTestData } from '../helper.js';

const { kartu, utility } = await importWithTestData([
  'src/lib/kartu.js',
  'src/commands/utility.js',
]);

test('resolveKartuJenis: alias dan daftar jenis', () => {
  assert.equal(kartu.resolveKartuJenis('Ucapan'), 'ucapan');
  assert.equal(kartu.resolveKartuJenis('quote'), 'poster');
  assert.equal(kartu.resolveKartuJenis('piagam'), 'sertifikat');
  assert.equal(kartu.resolveKartuJenis('ngawur'), null);
  assert.equal(kartu.resolveKartuJenis(''), null);
  assert.equal(Object.keys(kartu.KARTU_JENIS).length, 3);
});

test('bungkusTeks: patah di spasi, kata panjang utuh, kosong', () => {
  assert.deepEqual(
    kartu.bungkusTeks('kerja keras tak akan mengkhianati hasil', 12),
    ['kerja keras', 'tak akan', 'mengkhianati', 'hasil'],
  );
  assert.deepEqual(kartu.bungkusTeks('   '), []);
  assert.deepEqual(kartu.bungkusTeks(''), []);
  const panjang = kartu.bungkusTeks('supercalifragilisticexpialidocious', 5);
  assert.deepEqual(panjang, ['supercalifragilisticexpialidocious']);
});

test('svgKartu: tiga jenis punya layout khas dan validasi', () => {
  const ucapan = kartu.svgKartu({ jenis: 'ucapan', teks: 'Selamat menikah, Budi & Sari!' });
  assert.ok(ucapan.includes('UCAPAN'));
  assert.ok(ucapan.includes('Selamat menikah, Budi &amp;'));
  assert.ok(ucapan.includes('Sari!'));

  const poster = kartu.svgKartu({
    jenis: 'poster',
    teks: 'Kerja keras tak akan mengkhianati hasil',
    sub: 'Anonim',
  });
  assert.ok(poster.includes('— Anonim'));

  const sertifikat = kartu.svgKartu({ jenis: 'sertifikat', teks: 'Budi Santoso', sub: 'Peserta terbaik' });
  assert.ok(sertifikat.includes('SERTIFIKAT'));
  assert.ok(sertifikat.includes('Peserta terbaik'));

  assert.throws(() => kartu.svgKartu({ jenis: 'ngawur', teks: 'x' }), /Jenis kartu/);
  assert.throws(() => kartu.svgKartu({ jenis: 'poster', teks: '   ' }), /Teks kartu wajib/);
  assert.throws(
    () => kartu.svgKartu({ jenis: 'poster', teks: 'x'.repeat(221) }),
    /maksimal 220 karakter/,
  );
  // Karakter XML berbahaya di-escape
  const aman = kartu.svgKartu({ jenis: 'poster', teks: '<script> & "quotes"' });
  assert.ok(aman.includes('&lt;script&gt; &amp; &quot;quotes&quot;'));
  assert.ok(!aman.includes('<script>'));
});

test('renderKartu: PNG 1080×1080 valid untuk tiga jenis', async () => {
  for (const jenis of ['ucapan', 'poster', 'sertifikat']) {
    const { buffer, jenis: resolved } = await kartu.renderKartu({
      jenis,
      teks: 'Teks uji render kartu',
    });
    const meta = await sharp(buffer).metadata();
    assert.equal(meta.format, 'png');
    assert.equal(meta.width, kartu.KARTU_LEBAR);
    assert.equal(meta.height, kartu.KARTU_TINGGI);
    assert.equal(resolved, jenis);
  }
});

function ctxKartu(text, overrides = {}) {
  const sent = {
    reply: /** @type {string[]} */ ([]),
    premium: /** @type {string[]} */ ([]),
    images: /** @type {{ buffer: Buffer }[]} */ ([]),
  };
  const trimmed = String(text).trim();
  const head = trimmed.match(/^(\S+)(?:\s+([\s\S]*))?$/);
  const rest = head?.[2] || '';
  const parts = rest ? rest.split(/\s+/).filter(Boolean) : [];
  const ctx = {
    m: { chat: '6281@s.whatsapp.net', sender: '6281@s.whatsapp.net', key: { id: 'x' } },
    sock: {
      sendMessage: async (_chat, payload) => {
        if (payload.image) sent.images.push({ buffer: payload.image });
        return {};
      },
    },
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

test('kartu/poster/sertifikat: pengguna free ditolak dengan promo premium', async () => {
  for (const cmd of ['kartu ucapan halo', 'poster kerja keras', 'sertifikat Budi', 'kartu']) {
    const { ctx, sent } = ctxKartu(cmd, { isPremium: false });
    await utility.handle(ctx);
    assert.equal(sent.premium.length, 1, cmd);
    assert.match(sent.premium[0], /premium/i);
    assert.equal(sent.reply.length, 0, cmd);
  }
});

test('.kartu: tiga jenis, keterangan, list, dan validasi', async () => {
  const ucapan = ctxKartu('kartu ucapan Selamat menikah, Budi & Sari!');
  await utility.handle(ucapan.ctx);
  assert.equal(ucapan.sent.images.length, 1);
  assert.match(ucapan.sent.reply[0], /🎨 \*Kartu Ucapan\* selesai — PNG 1080×1080/);

  const poster = ctxKartu('poster Kerja keras tak mengkhianati hasil | Anonim');
  await utility.handle(poster.ctx);
  assert.equal(poster.sent.images.length, 1);
  assert.match(poster.sent.reply[0], /🎨 \*Poster Kutipan\* selesai/);

  const sertifikat = ctxKartu('sertifikat Budi Santoso | Peserta terbaik');
  await utility.handle(sertifikat.ctx);
  assert.equal(sertifikat.sent.images.length, 1);
  assert.match(sertifikat.sent.reply[0], /🎨 \*Sertifikat\* selesai/);

  const list = ctxKartu('kartu list');
  await utility.handle(list.ctx);
  assert.match(list.sent.reply[0], /Jenis Kartu/);
  assert.ok(list.sent.reply[0].includes('ucapan — Kartu Ucapan'));

  const salah = ctxKartu('kartu ngawur teks');
  await utility.handle(salah.ctx);
  assert.match(salah.sent.reply[0], /Jenis "ngawur" tidak dikenal/);

  const tanpaTeks = ctxKartu('kartu ucapan');
  await utility.handle(tanpaTeks.ctx);
  assert.match(tanpaTeks.sent.reply[0], /Teks kartu wajib diisi/);

  const bantuan = ctxKartu('kartu bantuan');
  await utility.handle(bantuan.ctx);
  assert.match(bantuan.sent.reply[0], /Format:/);
  assert.match(bantuan.sent.reply[0], /\.kartu <jenis> <teks>/);
});
