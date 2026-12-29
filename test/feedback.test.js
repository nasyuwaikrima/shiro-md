// Test pacing/feedback: jeda acak dalam rentang + urutan mock rangkaian.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { importWithTestData } from './helper.js';

const { feedback } = await importWithTestData(['src/lib/feedback.js']);

test('jeda: nilai acak dihormati rentang [min, max]', async () => {
  const t0 = Date.now();
  await feedback.jeda([10, 40]);
  const dt = Date.now() - t0;
  assert.ok(dt >= 8 && dt < 200, `durasi ${dt}ms di luar rentang wajar`);
});

test('lightFeedback: ⏳ + typing, tanpa sticker', async () => {
  const calls = [];
  const ctx = {
    sock: {
      sendMessage: async (_j, c) => calls.push(`send:${Object.keys(c)[0]}`),
      sendPresenceUpdate: async (m) => calls.push(`presence:${m}`),
    },
    m: { key: { remoteJid: 'j', id: '1' }, chat: 'j' },
  };
  await feedback.lightFeedback(ctx);
  assert.deepEqual(calls, ['send:react', 'presence:composing']);
});

test('startFeedback + endFeedback: rangkaian utuh dengan sticker', async () => {
  const calls = [];
  const ctx = {
    sock: {
      sendMessage: async (_j, c) => calls.push(`send:${Object.keys(c)[0]}`),
      sendPresenceUpdate: async (m) => calls.push(`presence:${m}`),
    },
    alert: {
      sendProcessingSticker: async () => {
        calls.push('sticker');
        return true;
      },
      proccessAlert: async () => calls.push('fallback-alert'),
    },
    m: { key: { remoteJid: 'j', id: '2' }, chat: 'j' },
  };
  await feedback.startFeedback(ctx);
  await feedback.endFeedback(ctx, true);
  assert.deepEqual(calls, [
    'send:react', // ⏳
    'sticker',
    'presence:composing',
    'presence:paused',
    'send:react', // ✅
  ]);
});

test('sticker hilang → fallback alert (dekorasi tidak mematikan)', async () => {
  const calls = [];
  const ctx = {
    sock: {
      sendMessage: async () => {},
      sendPresenceUpdate: async () => {},
    },
    alert: {
      sendProcessingSticker: async () => false,
      proccessAlert: async () => {
        calls.push('fallback-alert');
        return {};
      },
    },
    m: { key: { remoteJid: 'j', id: '3' }, chat: 'j' },
  };
  await feedback.startFeedback(ctx);
  assert.deepEqual(calls, ['fallback-alert']);
});
