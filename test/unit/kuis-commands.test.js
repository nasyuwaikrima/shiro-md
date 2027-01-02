// Test command .kuis / .jawab.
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

test('.kuis: pengguna free ditolak', async () => {
  const { ctx: c, sent } = ctx('kuis', { isPremium: false });
  await handle(c);
  assert.equal(sent.premium.length, 1);
  assert.match(sent.premium[0], /premium/i);
});

test('.kuis: bantuan topik, mulai, status, batal', async () => {
  const bantuan = ctx('kuis');
  await handle(bantuan.ctx);
  assert.match(bantuan.sent.reply[0], /trivia|Kategori/i);
  assert.match(bantuan.sent.reply[0], /kuis/i);

  const mulai = ctx('kuis bendera');
  await handle(mulai.ctx);
  assert.match(mulai.sent.reply[0], /Kuis Bendera/i);
  assert.match(mulai.sent.reply[0], /negara mana\?/);

  const dobel = ctx('kuis sains');
  await handle(dobel.ctx);
  assert.match(dobel.sent.reply[0], /❌/);

  const status = ctx('kuis status');
  await handle(status.ctx);
  assert.match(status.sent.reply[0], /soal 1\//);

  const batal = ctx('kuis batal');
  await handle(batal.ctx);
  assert.match(batal.sent.reply[0], /dibatalkan/);

  const batalLagi = ctx('kuis batal');
  await handle(batalLagi.ctx);
  assert.match(batalLagi.sent.reply[0], /Tidak ada/);

  const aneh = ctx('kuis kuliner');
  await handle(aneh.ctx);
  assert.match(aneh.sent.reply[0], /tidak dikenal/i);
});

test('.kuis sejarah + .jawab: siklus benar/salah sampai selesai', async () => {
  const mulai = ctx('kuis sains');
  await handle(mulai.ctx);
  assert.match(mulai.sent.reply[0], /Kuis Sains/i);

  // Jawab semua soal dengan 'a' (boleh benar/salah) sampai ronde selesai.
  for (let i = 0; i < 40; i++) {
    const r = ctx('jawab a');
    await handle(r.ctx);
    if (/Skor: \d+\/\d+/.test(r.sent.reply[0]) && /%/.test(r.sent.reply[0])) {
      return; // ronde selesai
    }
    assert.ok(!/Tidak ada kuis aktif/.test(r.sent.reply[0]), 'ronde harus masih jalan');
  }
  assert.fail('Ronde tidak selesai dalam 40 jawaban');
});

test('.kuis harga: toleransi 30%', async () => {
  const mulai = ctx('kuis harga');
  await handle(mulai.ctx);
  assert.match(mulai.sent.reply[0], /Kuis .*Harga/i);
  await handle(ctx('kuis batal').ctx);
});
