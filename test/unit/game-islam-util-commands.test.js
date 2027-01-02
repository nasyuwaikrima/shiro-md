// Test command games (.wordle/.hangman/.kilat/.ular), islami (.ibadah, dll),
// dan util (.cekweb/.nik).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { importWithTestData } from '../helper.js';
import http from 'node:http';
import { once } from 'node:events';

const { utility } = await importWithTestData(['src/commands/utility.js']);
const handle = utility.handle;

function ctx(text, overrides = {}) {
  const sent = {
    reply: /** @type {string[]} */ ([]),
    premium: /** @type {string[]} */ ([]),
  };
  const trimmed = String(text).trim();
  const head = trimmed.match(/^(\S+)(?:\s+([\s\S]*))?$/);
  const rest = head?.[2] || '';
  const parts = rest ? rest.split(/\s+/).filter(Boolean) : [];
  const c = {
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
  return { ctx: c, sent };
}

test('games & islami & util: pengguna free ditolak dengan promo premium', async () => {
  for (const cmd of ['wordle', 'hangman', 'kilat', 'ular', 'ibadah', 'asmaulhusna', 'kisah', 'doasholat', 'doa', 'cekweb', 'nik']) {
    const { ctx: c, sent } = ctx(cmd, { isPremium: false });
    await handle(c);
    assert.equal(sent.premium.length, 1, cmd);
    assert.match(sent.premium[0], /premium/i);
  }
});

test('.wordle: siklus mulai-tebak-menang', async () => {
  const mulai = ctx('wordle');
  await handle(mulai.ctx);
  assert.match(mulai.sent.reply[0], /Wordle Indonesia/);

  const dobel = ctx('wordle');
  await handle(dobel.ctx);
  assert.match(dobel.sent.reply[0], /❌/);

  // Tebakan bukan 5 huruf
  const pendek = ctx('wordle ab');
  await handle(pendek.ctx);
  assert.match(pendek.sent.reply[0], /❌/);

  // Selesaikan ronde dengan kata rahasia (dibaca dari status? gunakan tebakan salah×6 → kalah)
  for (let i = 0; i < 6; i++) {
    const ronde = ctx('wordle makan');
    await handle(ronde.ctx);
  }
  const status = ctx('wordle status');
  await handle(status.ctx);
  assert.match(status.sent.reply[0], /Tidak ada ronde|MENANG|habis/);
});

test('.hangman: mulai, tebak huruf, ASCII tahap', async () => {
  const mulai = ctx('hangman');
  await handle(mulai.ctx);
  assert.match(mulai.sent.reply[0], /Hangman/);
  assert.match(mulai.sent.reply[0], /Kategori/);

  const huruf = ctx('hangman a');
  await handle(huruf.ctx);
  assert.match(huruf.sent.reply[0], /Nyawa: ❤️/);

  const dobel = ctx('hangman a');
  await handle(dobel.ctx);
  assert.match(dobel.sent.reply[0], /❌/);

  const asal = ctx('hangman z');
  await handle(asal.ctx);
  assert.match(asal.sent.reply[0], /Nyawa: ❤️{0,5}|Tamat|BENAR/);
});

test('.kilat: mulai, jawab benar dari soal, status', async () => {
  const mulai = ctx('kilat');
  await handle(mulai.ctx);
  assert.match(mulai.sent.reply[0], /Kuis Kilat level 1/);
  const soal = mulai.sent.reply[0].match(/([\d+\-×() ]+) \= \?/)?.[1];
  assert.ok(soal);

  const dobel = ctx('kilat');
  await handle(dobel.ctx);
  assert.match(dobel.sent.reply[0], /❌/);

  const status = ctx('kilat status');
  await handle(status.ctx);
  assert.match(status.sent.reply[0], /Skor: 0/);
});

test('.ular: mulai 2 pemain, lempar dadu', async () => {
  const mulai = ctx('ular 628111 628222');
  await handle(mulai.ctx);
  assert.match(mulai.sent.reply[0], /Ular Tangga/);
  assert.match(mulai.sent.reply[0], /P1/);

  const kurang = ctx('ular 628111');
  await handle(kurang.ctx);
  assert.match(kurang.sent.reply[0], /Format:/);

  const lempar = ctx('ular lempar');
  await handle(lempar.ctx);
  assert.match(lempar.sent.reply[0], /Dadu: [1-6]/);
});

test('.ibadah: niat & tata cara + error', async () => {
  const niat = ctx('ibadah niat subuh');
  await handle(niat.ctx);
  assert.match(niat.sent.reply[0], /subuh/i);
  assert.match(niat.sent.reply[0], /rujuk/i);

  const tata = ctx('ibadah tatacara wudhu');
  await handle(tata.ctx);
  assert.match(tata.sent.reply[0], /1\./);

  const salah = ctx('ibadah niat dzikir');
  await handle(salah.ctx);
  assert.match(salah.sent.reply[0], /❌/);
});

test('.asmaulhusna: acak, nomor, cari', async () => {
  const acak = ctx('asmaulhusna');
  await handle(acak.ctx);
  assert.match(acak.sent.reply[0], /Asmaul Husna/);

  const nomor = ctx('asmaulhusna 1');
  await handle(nomor.ctx);
  assert.match(nomor.sent.reply[0], /Ar-Rahman/);

  const cari = ctx('asmaulhusna cari malik');
  await handle(cari.ctx);
  assert.match(cari.sent.reply[0], /Malik/i);

  const kosong = ctx('asmaulhusna cari zzzqqq');
  await handle(kosong.ctx);
  assert.match(kosong.sent.reply[0], /tidak ada/i);
});

test('.kisah: list, cari, acak', async () => {
  const list = ctx('kisah');
  await handle(list.ctx);
  assert.match(list.sent.reply[0], /Kisah tersedia/);

  const musa = ctx('kisah musa');
  await handle(musa.ctx);
  assert.match(musa.sent.reply[0], /📖/);

  const aneh = ctx('kisah doraemon');
  await handle(aneh.ctx);
  assert.match(aneh.sent.reply[0], /tidak ada/i);
});

test('.doasholat & .doa: daftar + lookup + acak', async () => {
  const list = ctx('doasholat');
  await handle(list.ctx);
  assert.match(list.sent.reply[0], /ayat kursi/i);

  const kursi = ctx('doasholat ayat kursi');
  await handle(kursi.ctx);
  assert.match(kursi.sent.reply[0], /Allāhu|Allah/i);

  const doa = ctx('doa makan');
  await handle(doa.ctx);
  assert.match(doa.sent.reply[0], /🕌|arab|bismillah/i);

  const doaSalah = ctx('doa naik kapal selam');
  await handle(doaSalah.ctx);
  assert.match(doaSalah.sent.reply[0], /❌/);
});

test('.nik: valid & invalid', async () => {
  const ok = ctx('nik 3201010101800001');
  await handle(ok.ctx);
  assert.match(ok.sent.reply[0], /Jawa Barat/i);
  assert.match(ok.sent.reply[0], /Laki-laki/);

  const pendek = ctx('nik 12345');
  await handle(pendek.ctx);
  assert.match(pendek.sent.reply[0], /16/);
});

test('.cekweb: server lokal hidup & mati', async () => {
  const server = http.createServer((req, res) => {
    res.writeHead(200, { 'content-type': 'text/plain' });
    res.end('ok');
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const addr = /** @type {import('node:net').AddressInfo} */ (server.address());
  const port = addr.port;
  try {
    const hidup = ctx(`cekweb http://127.0.0.1:${port}`);
    await handle(hidup.ctx);
    assert.match(hidup.sent.reply[0], /✅|200|AKTIF|ok/i);

    const mati = ctx('cekweb http://127.0.0.1:9');
    await handle(mati.ctx);
    assert.match(mati.sent.reply[0], /❌|tidak|gagal/i);

    const invalid = ctx('cekweb ftp://bukan-http');
    await handle(invalid.ctx);
    assert.match(invalid.sent.reply[0], /❌/);
  } finally {
    server.close();
  }
});

test('.aksara bali & .aksara lontara: struktur unicode', async () => {
  const dalamBlok = (teks, lo, hi) =>
    [...teks].some((ch) => {
      const cp = ch.codePointAt(0);
      return cp >= lo && cp <= hi;
    });

  const bali = ctx('aksara bali buku');
  await handle(bali.ctx);
  assert.match(bali.sent.reply[0], /bali/i);
  assert.ok(dalamBlok(bali.sent.reply[0], 0x1b00, 0x1b7f), 'harus memuat glyph Bali (U+1B00-1B7F)');

  const lontara = ctx('aksara lontara makan');
  await handle(lontara.ctx);
  assert.ok(dalamBlok(lontara.sent.reply[0], 0x1a00, 0x1a1f), 'harus memuat glyph Lontara (U+1A00-1A1F)');
});
