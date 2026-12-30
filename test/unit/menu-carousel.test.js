// Test menu carousel: .menu / .menu <kategori> / .allmenu mengirim payload
// interactive.carousel dengan gambar kartu + tombol command, dan tetap
// fallback ke teks kalau server menolak carousel.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { importWithTestData } from '../helper.js';

const { menu, carousel } = await importWithTestData([
  'src/lib/menu.js',
  'src/lib/carousel.js',
]);

function mockSock({ rejectInteractive = false } = {}) {
  const terkirim = [];
  return {
    terkirim,
    sendMessage: async (jid, content, opts) => {
      if (rejectInteractive && content.interactive) throw new Error('ditolak');
      terkirim.push({ jid, content, opts });
      return { key: { id: 'x' } };
    },
  };
}

function ctxWith(sock) {
  return {
    sock,
    m: { chat: '6280@s.whatsapp.net', key: { id: 'x' } },
    user: { limit: 20, limitMax: 20, balance: 100 },
    isOwner: false,
    isPremium: false,
    pushname: 'Tes',
    reply: async () => {},
  };
}

test('.menu: satu kartu (banner + status + dropdown Buka Menu), bukan carousel', async () => {
  const sock = mockSock();
  await menu.renderMainMenu(ctxWith(sock));

  const pesan = sock.terkirim[0].content;
  const { body, footer, header, nativeFlow, carousel } = pesan.interactive;
  assert.match(body, /Status Kamu/);
  assert.match(body, /Info Bot/);
  assert.equal(footer, '◇ Shiro MD ◇');
  assert.ok(header?.image?.url, 'banner header berupa URL gambar');
  // Menu utama bukan carousel lagi — carousel hanya untuk .allmenu.
  assert.equal(carousel, undefined);

  const tombol = nativeFlow.buttons[0];
  assert.equal(tombol.type, 'single_select');
  assert.equal(tombol.title, '📂 Buka Menu');
  assert.ok(tombol.sections.length >= 5, 'section per kategori');
  const semuaBaris = tombol.sections.flatMap((s) => s.rows);
  assert.ok(semuaBaris.some((r) => r.id.startsWith('.')), 'baris = command');
  assert.ok(semuaBaris.every((r) => r.id && r.title));
});

test('.menu tools: detail kategori berupa carousel halaman fitur', async () => {
  const sock = mockSock();
  await menu.renderCategory(ctxWith(sock), 'tools');

  const pesan = sock.terkirim[0].content;
  const cards = pesan.interactive.carousel.cards;
  assert.ok(cards.length >= 1);
  const semua = cards.map((c) => c.body).join('\n');
  assert.match(semua, /\.kalk/);
  assert.match(semua, /\.sticker/);
  assert.equal(cards[0].buttons[0].id, '.menu');
});

test('.allmenu: carousel semua kategori lengkap', async () => {
  const sock = mockSock();
  await menu.renderAllMenu(ctxWith(sock));

  const pesan = sock.terkirim[0].content;
  const cards = pesan.interactive.carousel.cards;
  const semua = cards.map((c) => c.body).join('\n');
  assert.match(pesan.interactive.body, /Semua Menu/i);
  assert.match(semua, /\.menu/);
  assert.match(semua, /\.owner|\.saldo/);

  // Kartu pertama ringkasan, kartu berikutnya satu per kategori.
  assert.ok(cards.length >= 8);
  assert.match(cards[0].body, /Ringkasan Kategori/);
  assert.match(cards[0].body, /Cara Pakai/);
  assert.equal(cards[1].buttons[0].id.startsWith('.menu '), true);
  for (const card of cards.slice(1)) {
    assert.ok(Buffer.isBuffer(card.header.image));
    assert.ok(card.body.length < 1024, 'body kartu muat batas WhatsApp');
    assert.equal(card.buttons[0].type, 'quick_reply');
  }
});

test('interactive ditolak → .menu fallback teks tetap terkirim', async () => {
  const sock = mockSock({ rejectInteractive: true });
  await menu.renderMainMenu(ctxWith(sock));

  assert.equal(sock.terkirim.length, 1);
  assert.equal(sock.terkirim[0].content.text !== undefined, true);
  assert.match(sock.terkirim[0].content.text, /Status Kamu/);
  assert.match(sock.terkirim[0].content.text, /Info Bot/);
});

test('sendCarousel: kartu tanpa gambar disaring, kosong → null', async () => {
  const sock = mockSock();
  const kosong = await carousel.sendCarousel(sock, '6280@s.whatsapp.net', {
    cards: [{ body: 'tanpa gambar' }],
  });
  assert.equal(kosong, null);
  assert.equal(sock.terkirim.length, 0);

  const gambar = Buffer.from('img');
  const ok = await carousel.sendCarousel(sock, '6280@s.whatsapp.net', {
    body: 'pilih',
    cards: [
      { body: 'satu', header: { image: gambar }, buttons: [] },
      { body: 'tanpa gambar' },
    ],
  });
  assert.equal(ok.key.id, 'x');
  const cards = sock.terkirim[0].content.interactive.carousel.cards;
  assert.equal(cards.length, 1);
  assert.equal(cards[0].buttons[0].id, '.menu'); // default quick reply
});
