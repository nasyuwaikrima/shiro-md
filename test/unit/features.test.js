// Test fitur tambahan: kalkulator aman, transfer saldo, leaderboard,
// dan siklus pengingat in-memory.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { importWithTestData } from '../helper.js';

const { calc, users, reminders } = await importWithTestData([
  'src/lib/calc.js',
  'src/lib/users.js',
  'src/lib/reminders.js',
]);

test('kalk: operator, kurung, unary, fungsi, dan tolak input aneh', () => {
  assert.equal(calc.evaluate('1 + 2 * 3'), 7);
  assert.equal(calc.evaluate('(12 + 8) * 3'), 60);
  assert.equal(calc.evaluate('-5 + 2'), -3);
  assert.equal(calc.evaluate('2^3^2'), 512);
  assert.equal(calc.evaluate('sqrt(16) + abs(-2)'), 6);
  assert.throws(() => calc.evaluate('1 / 0'), /membagi dengan nol/);
  assert.throws(() => calc.evaluate('proses.exit(1)'), /tidak/);
  assert.throws(() => calc.evaluate(''), /kosong/);
});

test('users: transfer saldo atomik & guard', () => {
  const a = 'tf-a@test';
  const b = 'tf-b@test';
  users.createUser(a);
  users.createUser(b);
  users.addBalance(a, 500);

  assert.equal(users.transferBalance(a, a, 100).reason, 'self');
  assert.equal(users.transferBalance(a, b, 0).reason, 'invalid');
  assert.equal(users.transferBalance(a, b, 900).reason, 'insufficient');

  const ok = users.transferBalance(a, b, 200);
  assert.equal(ok.ok, true);
  assert.equal(ok.balance, 300);
  assert.equal(ok.targetBalance, 200);
  assert.equal(users.getUser(a).balance, 300);
  assert.equal(users.getUser(b).balance, 200);
});

test('users: leaderboard urut saldo dan level', () => {
  const x = 'lb-x@test';
  const y = 'lb-y@test';
  users.createUser(x);
  users.createUser(y);
  users.addBalance(x, 1000);
  users.addBalance(y, 50);
  users.addExp(y, 300); // naik level

  const byBalance = users.getLeaderboard(2, 'balance');
  assert.equal(byBalance[0].id, x);
  assert.equal(byBalance[0].balance, 1000);

  const byLevel = users.getLeaderboard(2, 'level');
  assert.equal(byLevel[0].id, y);
  assert.equal(byLevel[0].level, users.getUser(y).level);
  assert.ok(byLevel[0].level > 1);
});

test('reminders: tambah, daftar, batalkan, dan terpicu tepat waktu', async () => {
  const chat = '6281@test';
  const rec = reminders.addReminder({
    chatId: chat,
    text: 'minum obat',
    durationMs: 30_000,
    onFire: () => {},
  });
  assert.equal(reminders.listReminders(chat).length, 1);
  assert.equal(reminders.cancelReminder(chat, rec.id), true);
  assert.equal(reminders.listReminders(chat).length, 0);

  /** @type {any} */
  let fired = null;
  await /** @type {Promise<void>} */ (
    new Promise((resolve) => {
      reminders.addReminder({
        chatId: chat,
        text: 'cepat',
        durationMs: 15,
        onFire: (payload) => {
          fired = payload;
          resolve();
        },
      });
    })
  );
  assert.equal(fired.text, 'cepat');
  assert.equal(reminders.listReminders(chat).length, 0);
});
