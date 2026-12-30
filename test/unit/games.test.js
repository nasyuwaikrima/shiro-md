// Test engine tebak: sesi per-chat, deteksi jawaban, reward, timer safety.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { importWithTestData } from '../helper.js';

const { games, users } = await importWithTestData([
  'src/lib/games.js',
  'src/lib/users.js',
]);

test('mulai sesi: soal ada, dobel mulai ditolak', () => {
  const s = games.mulaiTebak('g1');
  assert.ok(s.question);
  assert.ok(s.answer);
  assert.ok(s.endsAt > Date.now() + 55_000);
  assert.equal(games.mulaiTebak('g1'), null);
  games.akhiriTebak('g1');
});

test('jawaban salah → null (chat biasa lolos)', () => {
  games.mulaiTebak('g2');
  const ctx = { m: { chat: 'g2', body: 'kambing' }, prefix: '', sender: 'u1' };
  assert.equal(games.cekJawaban(ctx), null);
  games.akhiriTebak('g2');
});

test('jawaban benar (dengan tanda baca/kapital) → reward + gameWins', () => {
  const s = games.mulaiTebak('g3');
  users.createUser('u-winner');
  const ctx = {
    m: { chat: 'g3', body: `  ${s.answerTeks}?!  ` },
    prefix: '',
    sender: 'u-winner',
  };
  const win = games.cekJawaban(ctx);
  assert.ok(win);
  assert.ok(win.balance >= 150 && win.balance <= 300);
  assert.equal(win.exp, games.REWARD_EXP);
  assert.equal(users.getUser('u-winner').gameWins, 1);
  assert.equal(games.soalAktif('g3'), null); // sesi ditutup
});

test('jawaban dengan prefix diabaikan (command, bukan jawaban)', () => {
  games.mulaiTebak('g4');
  const ctx = { m: { chat: 'g4', body: '.menu' }, prefix: '.', sender: 'u2' };
  assert.equal(games.cekJawaban(ctx), null);
  games.akhiriTebak('g4');
});

test('akhiriTebak menghapus sesi', () => {
  const s = games.mulaiTebak('g5');
  assert.equal(games.akhiriTebak('g5').id, s.id);
  assert.equal(games.soalAktif('g5'), null);
});
