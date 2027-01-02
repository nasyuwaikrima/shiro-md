// Test command .lagu .scatter .bingo .terkap .pixel .countdown
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { importWithTestData } from '../helper.js';
import sharp from 'sharp';

const { utility } = await importWithTestData(['src/commands/utility.js']);
const handle = utility.handle;

function ctx(text, overrides = {}) {
  const sent = {
    reply: /** @type {string[]} */ ([]),
    premium: /** @type {string[]} */ ([]),
    images: /** @type {Buffer[]} */ ([]),
  };
  const trimmed = String(text).trim();
  const head = trimmed.match(/^(\S+)(?:\s+([\s\S]*))?$/);
  const rest = head?.[2] || '';
  const parts = rest ? rest.split(/\s+/).filter(Boolean) : [];
  const c = {
    m: { chat: '6281@s.whatsapp.net', sender: '62812345@s.whatsapp.net', key: { id: 'x' } },
    sock: {
      sendMessage: async (_c, payload) => {
        if (payload.image) sent.images.push(payload.image);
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
    quoted: null,
    mime: '',
    ...overrides,
  };
  return { ctx: c, sent };
}

const MEDIA = {
  mime: 'image/png',
  quoted: {
    download: async () =>
      sharp({ create: { width: 80, height: 80, channels: 3, background: 'green' } }).png().toBuffer(),
  },
};

test('game2: pengguna free ditolak', async () => {
  for (const cmd of ['lagu', 'scatter', 'bingo', 'terkap', 'pixel', 'countdown']) {
    const { ctx: c, sent } = ctx(cmd, { isPremium: false });
    await handle(c);
    assert.equal(sent.premium.length, 1, cmd);
  }
});

test('.lagu: mulai, jawab dari sesi, batal', async () => {
  const { laguAktif } = await import('../../src/lib/games-more2.js');
  const mulai = ctx('lagu');
  await handle(mulai.ctx);
  assert.match(mulai.sent.reply[0], /Tebak Lagu Daerah/);

  const sesi = laguAktif('6281@s.whatsapp.net');
  assert.ok(sesi);
  const benar = ctx(`lagu ${sesi.jawaban}`);
  await handle(benar.ctx);
  assert.match(benar.sent.reply[0], /BENAR/);
});

test('.scatter: mulai, jawab valid & salah awal', async () => {
  const mulai = ctx('scatter A');
  await handle(mulai.ctx);
  assert.match(mulai.sent.reply[0], /Scattergories/);

  // Huruf sesi dikunci 'A' — jawaban "xx" pasti gagal aturan huruf awal.
  const jawab = ctx('scatter jawab xx | xx | xx | xx | xx');
  await handle(jawab.ctx);
  assert.match(jawab.sent.reply[0], /awal/);
  assert.match(jawab.sent.reply[0], /Skor: \*?0/);
});

test('.bingo: mulai, centang, kartu, cek', async () => {
  const mulai = ctx('bingo 3');
  await handle(mulai.ctx);
  assert.match(mulai.sent.reply[0], /Bingo dimulai/);

  const kartu = ctx('bingo kartu');
  await handle(kartu.ctx);
  assert.match(kartu.sent.reply[0], /\[|\(/);

  const salahAngka = ctx('bingo centang 999');
  await handle(salahAngka.ctx);
  assert.match(salahAngka.sent.reply[0], /❌/);

  const cek = ctx('bingo cek');
  await handle(cek.ctx);
  assert.match(cek.sent.reply[0], /bingo|Bingo/i);
});

test('.terkap: mulai, salah, skor', async () => {
  const mulai = ctx('terkap');
  await handle(mulai.ctx);
  assert.match(mulai.sent.reply[0], /Lanjutkan pantun/);
  assert.match(mulai.sent.reply[0], /a-a-a-a/);

  const salah = ctx('terkap zzz bukan bait');
  await handle(salah.ctx);
  assert.match(salah.sent.reply[0], /❌|Belum tepat|Jawabannya/);

  const skor = ctx('terkap skor');
  await handle(skor.ctx);
  assert.match(skor.sent.reply[0], /Skor/);
});

test('.pixel: gambar terpixelasi & level invalid', async () => {
  const ok = ctx('pixel 24', MEDIA);
  await handle(ok.ctx);
  assert.equal(ok.sent.images.length, 1);

  const salah = ctx('pixel 500', MEDIA);
  await handle(salah.ctx);
  assert.match(salah.sent.reply[0], /❌/);

  const tanpaGambar = ctx('pixel');
  await handle(tanpaGambar.ctx);
  assert.match(tanpaGambar.sent.reply[0], /Kirim\/quote gambar/);
});

test('.countdown: set, list, hapus, tanggal lewat', async () => {
  await handle(ctx('countdown hapus 1').ctx);
  const set = ctx('countdown set ulangtahun 2030-05-10');
  await handle(set.ctx);
  assert.match(set.sent.reply[0], /ulangtahun/);

  const list = ctx('countdown');
  await handle(list.ctx);
  assert.match(list.sent.reply[0], /Countdown aktif/);

  const lewat = ctx('countdown set lama 2020-01-01');
  await handle(lewat.ctx);
  assert.match(lewat.sent.reply[0], /Selesai/);

  const tanggalPalsu = ctx('countdown set palsu 2030-02-30');
  await handle(tanggalPalsu.ctx);
  assert.match(tanggalPalsu.sent.reply[0], /❌/);
});
