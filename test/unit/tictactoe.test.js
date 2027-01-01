// Test tic-tac-toe lawan bot: minimax tak terkalahkan, sesi per chat,
// langkah valid/invalid, dan command premium .ttt.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { importWithTestData } from '../helper.js';

const { tictactoe, utility } = await importWithTestData([
  'src/lib/tictactoe.js',
  'src/commands/utility.js',
]);

const CHAT = '62810@s.whatsapp.net';

test('langkahBot: blok langkah kemenangan pemain (minimax)', () => {
  // X di posisi 1 & 2 (indeks 0,1) — bot wajib blok indeks 2.
  const papan = ['X', 'X', '', '', 'O', '', '', '', ''];
  assert.equal(tictactoe.langkahBot(papan), 2);
  // X di posisi 7 & 8 (indeks 6,7) — bot wajib blok indeks 8.
  const bawah = ['', '', '', '', 'O', '', 'X', 'X', ''];
  assert.equal(tictactoe.langkahBot(bawah), 8);
  // Penuh → null
  assert.equal(tictactoe.langkahBot(['X', 'O', 'X', 'X', 'O', 'O', 'O', 'X', 'X']), null);
});

test('sesi: mulai, ambil, TTL, dan stop', () => {
  tictactoe.stopTtt(CHAT);
  const t0 = Date.UTC(2027, 0, 1, 8, 0, 0);
  tictactoe.mulaiTtt(CHAT, { now: t0 });
  assert.equal(tictactoe.getSesiTtt(CHAT, t0 + 1000).papan.length, 9);
  assert.equal(tictactoe.getSesiTtt(CHAT, t0 + tictactoe.TTT_SESSION_TTL), null);
  tictactoe.mulaiTtt(CHAT, { now: t0 });
  assert.equal(tictactoe.stopTtt(CHAT), true);
  assert.equal(tictactoe.stopTtt(CHAT), false);
  assert.equal(tictactoe.getSesiTtt(CHAT, t0), null);
});

test('langkahPemain: valid, posisi terisi, bot balas, kemenangan & seri', () => {
  tictactoe.stopTtt(CHAT);
  tictactoe.mulaiTtt(CHAT);
  const posisiSalah = tictactoe.langkahPemain(CHAT, 10);
  assert.match(posisiSalah.error, /Posisi harus angka 1-9/);

  const terisi = tictactoe.langkahPemain(CHAT, 0);
  assert.match(terisi.error, /Posisi harus angka 1-9/);

  const l1 = tictactoe.langkahPemain(CHAT, 5);
  assert.equal(l1.papan[4], 'X');
  assert.equal(l1.papan[l1.posisiBot - 1], 'O');
  assert.equal(l1.hasil, null);

  const bentrok = tictactoe.langkahPemain(CHAT, 5);
  assert.match(bentrok.error, /sudah terisi/);

  // Bot minimax tak terkalahkan: main optimal pemain → paling tidak seri.
  let selesai = l1.hasil !== null;
  let guard = 0;
  let hasilAkhir = null;
  while (!selesai && guard < 9) {
    const sesi = tictactoe.getSesiTtt(CHAT);
    const tersedia = sesi.papan.map((c, i) => (c ? null : i + 1)).filter(Boolean);
    if (!tersedia.length) break;
    const r = tictactoe.langkahPemain(CHAT, tersedia[0]);
    if (!r || r.error) break;
    if (r.hasil) {
      selesai = true;
      hasilAkhir = r.hasil;
    }
    guard++;
  }
  assert.notEqual(hasilAkhir, 'X');

  tictactoe.stopTtt(CHAT);
  const tanpaSesi = tictactoe.langkahPemain(CHAT, 1);
  assert.equal(tanpaSesi, null);
});

test('formatPapan: nomor kosong, X, O', () => {
  const papan = ['X', '', 'O', '', 'X', '', '', '', ''];
  const out = tictactoe.formatPapan(papan);
  assert.ok(out.includes('X | 2 | O'));
  assert.ok(out.includes('---------'));
  assert.ok(out.includes('4 | X | 6'));
  assert.ok(out.includes('7 | 8 | 9'));
});

function ctxTtt(text, overrides = {}) {
  const sent = {
    reply: /** @type {string[]} */ ([]),
    premium: /** @type {string[]} */ ([]),
  };
  const trimmed = String(text).trim();
  const head = trimmed.match(/^(\S+)(?:\s+([\s\S]*))?$/);
  const rest = head?.[2] || '';
  const parts = rest ? rest.split(/\s+/).filter(Boolean) : [];
  const ctx = {
    m: { chat: CHAT, sender: '6281@s.whatsapp.net', key: { id: 'x' } },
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
  return { ctx, sent };
}

test('ttt/tictactoe: pengguna free ditolak dengan promo premium', async () => {
  for (const cmd of ['ttt mulai', 'tictactoe 5', 'ttt', 'ttt stop']) {
    const { ctx, sent } = ctxTtt(cmd, { isPremium: false });
    await utility.handle(ctx);
    assert.equal(sent.premium.length, 1, cmd);
    assert.match(sent.premium[0], /premium/i);
    assert.equal(sent.reply.length, 0, cmd);
  }
});

test('.ttt: mulai, langkah, bot menang/tahan, stop, dan bantuan', async () => {
  tictactoe.stopTtt(CHAT);
  const mulai = ctxTtt('ttt mulai');
  await utility.handle(mulai.ctx);
  assert.match(mulai.sent.reply[0], /🎮 \*Tic-tac-toe\* — kamu X, bot O/);
  assert.ok(mulai.sent.reply[0].includes('1 | 2 | 3'));

  const langkah = ctxTtt('ttt 5');
  await utility.handle(langkah.ctx);
  assert.ok(langkah.sent.reply[0].includes('X |'));
  assert.match(langkah.sent.reply[0], /Giliranmu: \.ttt <1-9>|🤖|🎉|🤝/);

  const statusTanpaPerintah = ctxTtt('ttt 99');
  await utility.handle(statusTanpaPerintah.ctx);
  assert.match(statusTanpaPerintah.sent.reply[0], /❌ Posisi harus angka 1-9/);

  const tanpaSesi = ctxTtt('ttt 3');
  tictactoe.stopTtt(CHAT);
  await utility.handle(tanpaSesi.ctx);
  assert.match(tanpaSesi.sent.reply[0], /Tidak ada permainan aktif/);

  const alias = ctxTtt('tictactoe');
  await utility.handle(alias.ctx);
  assert.match(alias.sent.reply[0], /🎮 \*Tic-tac-toe\*/);

  const stop = ctxTtt('ttt stop');
  await utility.handle(stop.ctx);
  assert.match(stop.sent.reply[0], /dihentikan|Tidak ada permainan aktif/);

  const bantuan = ctxTtt('ttt bantuan');
  await utility.handle(bantuan.ctx);
  assert.match(bantuan.sent.reply[0], /Format:/);
  assert.match(bantuan.sent.reply[0], /\.ttt <1-9>/);
});
