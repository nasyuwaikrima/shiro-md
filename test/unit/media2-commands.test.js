// Test command media kreatif.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { importWithTestData } from '../helper.js';

const { utility } = await importWithTestData(['src/commands/utility.js']);
const handle = utility.handle;

function ctx(text, overrides = {}) {
  const sent = {
    reply: /** @type {string[]} */ ([]),
    premium: /** @type {string[]} */ ([]),
    images: /** @type {any[]} */ ([]),
  };
  const trimmed = String(text).trim();
  const head = trimmed.match(/^(\S+)(?:\s+([\s\S]*))?$/);
  const rest = head?.[2] || '';
  const parts = rest ? rest.split(/\s+/).filter(Boolean) : [];
  const c = {
    m: { chat: '6281@s.whatsapp.net', sender: '6281@s.whatsapp.net', key: { id: 'x' } },
    sock: { sendMessage: async (chat, isi) => sent.images.push(isi) },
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
  return { ctx: c, sent };
}

test('media2: pengguna free ditolak (yang premium)', async () => {
  for (const cmd of ['paspor', 'hapusbg', 'polaroid', 'siluet']) {
    const { ctx: c, sent } = ctx(cmd, { isPremium: false, mime: 'image/jpeg', quoted: { download: async () => Buffer.from('x') } });
    await handle(c);
    assert.equal(sent.premium.length, 1, cmd);
  }
});

test('.paspor & .cropvert & .watermark & .polaroid (buffer gambar)', async () => {
  const buatPng = async () => {
    const sharp = (await import('sharp')).default;
    return sharp({ create: { width: 60, height: 60, channels: 3, background: '#22c55e' } }).png().toBuffer();
  };
  const media = await buatPng();
  const base = { mime: 'image/jpeg', quoted: { download: async () => media } };

  const paspor = ctx('paspor 3x4', base);
  await handle(paspor.ctx);
  assert.equal(sentImages(paspor).length, 1);

  const crop = ctx('cropvert tengah', base);
  await handle(crop.ctx);
  assert.equal(sentImages(crop).length, 1);

  const wm = ctx('watermark SHIRO', base);
  await handle(wm.ctx);
  assert.equal(sentImages(wm).length, 1);

  const pol = ctx('polaroid Kenangan', base);
  await handle(pol.ctx);
  assert.equal(sentImages(pol).length, 1);
});

function sentImages(hasil) {
  return hasil.sent.images.filter((i) => i.image);
}

test('.slideshow & .framevid & .audiopotong & .audiotempo & .kartugif (generator ffmpeg)', async () => {
  const slide = ctx('slideshow /tmp/a.jpg /tmp/b.jpg');
  await handle(slide.ctx);
  assert.match(slide.sent.reply[0], /ffmpeg/);

  const frame = ctx('framevid /tmp/video.mp4');
  await handle(frame.ctx);
  assert.match(frame.sent.reply[0], /ffmpeg/);

  const potong = ctx('audiopotong /tmp/lagu.mp3 30 45');
  await handle(potong.ctx);
  assert.match(potong.sent.reply[0], /libopus|ffmpeg/);

  const tempo = ctx('audiotempo /tmp/lagu.mp3 1.5');
  await handle(tempo.ctx);
  assert.match(tempo.sent.reply[0], /atempo|asetrate|ffmpeg/);

  const gif = ctx('kartugif /tmp/f1.png /tmp/f2.png');
  await handle(gif.ctx);
  assert.match(gif.sent.reply[0], /gif|ffmpeg/i);
});

test('.metronom & .chord & .hashtag & .biomedsos & .carousel', async () => {
  const metro = ctx('metronom 120 4');
  await handle(metro.ctx);
  assert.match(metro.sent.reply[0], /500|DUM|ketukan/i);

  const chord = ctx('chord Am');
  await handle(chord.ctx);
  assert.match(chord.sent.reply[0], /x02210|A C E/);

  const chordSalah = ctx('chord H9#');
  await handle(chordSalah.ctx);
  assert.match(chordSalah.sent.reply[0], /❌/);

  const tag = ctx('hashtag kopi susu');
  await handle(tag.ctx);
  assert.match(tag.sent.reply[0], /#/);

  const bio = ctx('biomedsos Rina | masak rendang');
  await handle(bio.ctx);
  assert.match(bio.sent.reply[0], /Rina/);

  const carousel = ctx('carousel jual bakso | 4');
  await handle(carousel.ctx);
  assert.match(carousel.sent.reply[0], /slide|Slide/i);
});

test('.ucapanbesar & .checksum', async () => {
  const ucapan = ctx('ucapanbesar idul fitri | Bapak Ibu | Keluarga Besar SHIRO');
  await handle(ucapan.ctx);
  assert.match(ucapan.sent.reply[0], /Idul|Fitri|lebaran/i);

  const ucapanSalah = ctx('ucapanbesar hari piring');
  await handle(ucapanSalah.ctx);
  assert.match(ucapanSalah.sent.reply[0], /❌/);

  const checksum = ctx('checksum halo dunia');
  await handle(checksum.ctx);
  assert.match(checksum.sent.reply[0], /[0-9a-f]{64}/i);
});
