// Test command video (generator ffmpeg).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { importWithTestData } from '../helper.js';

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
    ...overrides,
  };
  return { ctx: c, sent };
}

test('.kompres & .videogif', async () => {
  const kompres = ctx('kompres /tmp/video.mp4 | tinggi | 1080p');
  await handle(kompres.ctx);
  assert.match(kompres.sent.reply[0], /ffmpeg/);
  assert.match(kompres.sent.reply[0], /crf 18/);

  const kompresSalah = ctx('kompres');
  await handle(kompresSalah.ctx);
  assert.match(kompresSalah.sent.reply[0], /❌/);

  const gif = ctx('videogif /tmp/klip.mp4 | 5 | 10');
  await handle(gif.ctx);
  assert.match(gif.sent.reply[0], /palettegen/);
});

test('.ekstrakaudio & .trim & .merge', async () => {
  const audio = ctx('ekstrakaudio /tmp/rekaman.mp4 | aac');
  await handle(audio.ctx);
  assert.match(audio.sent.reply[0], /-vn/);

  const trim = ctx('trim /tmp/panjang.mp4 | 10 | 25');
  await handle(trim.ctx);
  assert.match(trim.sent.reply[0], /-ss 10 -to 25|-ss 10/);

  const trimSalah = ctx('trim /tmp/v.mp4 | 30 | 10');
  await handle(trimSalah.ctx);
  assert.match(trimSalah.sent.reply[0], /❌/);

  const merge = ctx('merge /tmp/a.mp4 /tmp/b.mp4');
  await handle(merge.ctx);
  assert.match(merge.sent.reply[0], /concat/);

  const mergeSalah = ctx('merge /tmp/a.mp4');
  await handle(mergeSalah.ctx);
  assert.match(mergeSalah.sent.reply[0], /❌/);
});
