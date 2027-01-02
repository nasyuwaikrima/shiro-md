// Test command rute & mesin eksternal.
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

test('.rute: haversine fallback (tanpa jaringan)', async () => {
  const { ctx: c, sent } = ctx('rute -6.2,106.8 | -7.25,112.75 | 80');
  await handle(c);
  assert.match(sent.reply[0], /Jakarta|haversine|km/i);
});

test('.ocr & .whisper: generator perintah', async () => {
  const ocr = ctx('ocr /tmp/foto.jpg');
  await handle(ocr.ctx);
  assert.match(ocr.sent.reply[0], /tesseract "\/tmp\/foto\.jpg"/);

  const ocrSalah = ctx('ocr');
  await handle(ocrSalah.ctx);
  assert.match(ocrSalah.sent.reply[0], /❌/);

  const whisper = ctx('whisper /tmp/audio.mp3');
  await handle(whisper.ctx);
  assert.match(whisper.sent.reply[0], /whisper "\/tmp\/audio\.mp3" --model base/);

  const whisperSalah = ctx('whisper');
  await handle(whisperSalah.ctx);
  assert.match(whisperSalah.sent.reply[0], /❌/);
});
