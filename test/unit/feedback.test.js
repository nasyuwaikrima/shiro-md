// Test pacing/feedback: jeda acak, animasi react jam, urutan rangkaian.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { importWithTestData } from '../helper.js';

const { feedback } = await importWithTestData(['src/lib/feedback.js']);

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** Mock sock + alert yang mencatat panggilan berurutan. */
function mockCtx() {
  const calls = [];
  const ctx = {
    sock: {
      sendMessage: async (_j, c) => {
        if (c.react) calls.push(`react:${c.react.text}`);
        else calls.push('send:lain');
      },
      sendPresenceUpdate: async (m) => calls.push(`presence:${m}`),
    },
    alert: {
      sendProcessingSticker: async () => {
        calls.push('sticker');
        return true;
      },
      proccessAlert: async () => {
        calls.push('fallback-alert');
        return {};
      },
    },
    m: { key: { remoteJid: 'j', id: '1' }, chat: 'j' },
  };
  return { ctx, calls };
}

const emojiValid = (c) =>
  c.startsWith('react:') && feedback.REACT_ANIMASI.includes(c.slice(6));

test('jeda: nilai acak dihormati rentang [min, max]', async () => {
  const t0 = Date.now();
  await feedback.jeda([10, 40]);
  const dt = Date.now() - t0;
  assert.ok(dt >= 8 && dt < 200, `durasi ${dt}ms di luar rentang wajar`);
});

test('REACT_ANIMASI: mulai pasir, lanjut jarum jam', () => {
  assert.equal(feedback.REACT_ANIMASI[0], '⏳');
  assert.ok(feedback.REACT_ANIMASI.includes('⌛'));
  assert.ok(feedback.REACT_ANIMASI.includes('🕐'));
});

test('lightFeedback: ⏳ + animasi + typing, stop menghentikan tick', async () => {
  const { ctx, calls } = mockCtx();
  const stop = await feedback.lightFeedback(ctx);

  assert.equal(calls[0], 'react:⏳');
  assert.ok(calls.includes('presence:composing'));
  // Semua react hanya pakai emoji dari daftar animasi
  for (const c of calls.filter((c) => c.startsWith('react:'))) {
    assert.ok(emojiValid(c), `emoji ilegal: ${c}`);
  }

  stop();
  const n = calls.length;
  await sleep(700); // lebih panjang dari interval 500ms
  assert.equal(calls.length, n, 'tick masih jalan setelah stop()');
});

test('startFeedback + endFeedback: animasi berhenti sebelum ✅ final', async () => {
  const { ctx, calls } = mockCtx();
  await feedback.startFeedback(ctx);
  await feedback.endFeedback(ctx, true);

  // Emoji pembuka & penutup
  assert.equal(calls[0], 'react:⏳');
  assert.equal(calls.at(-1), 'react:✅');

  // Urutan non-react tetap: sticker → composing → paused
  const nonReact = calls.filter((c) => !c.startsWith('react:'));
  assert.deepEqual(nonReact, ['sticker', 'presence:composing', 'presence:paused']);

  // Semua react hanya dari daftar animasi + ✅
  for (const c of calls.filter((c) => c.startsWith('react:'))) {
    assert.ok(emojiValid(c) || c === 'react:✅', `emoji ilegal: ${c}`);
  }

  // endFeedback sudah stop animasi — tidak ada tick menyusul
  const n = calls.length;
  await sleep(700);
  assert.equal(calls.length, n);
});

test('endFeedback gagal → ❌', async () => {
  const { ctx, calls } = mockCtx();
  await feedback.lightFeedback(ctx);
  await feedback.endFeedback(ctx, false);
  assert.equal(calls.at(-1), 'react:❌');
});

test('sticker hilang → fallback alert (dekorasi tidak mematikan)', async () => {
  const { ctx, calls } = mockCtx();
  ctx.alert.sendProcessingSticker = async () => false;
  await feedback.startFeedback(ctx);
  await feedback.endFeedback(ctx, true);
  assert.ok(calls.includes('fallback-alert'));
  assert.equal(calls.at(-1), 'react:✅');
});
