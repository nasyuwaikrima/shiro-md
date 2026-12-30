// Test SHIRO Coin — ledger, konversi ke saldo, validasi, gate owner.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { importWithTestData } from '../helper.js';

const { coins, users, coin, incidents } = await importWithTestData([
  'src/lib/coins.js',
  'src/lib/users.js',
  'src/commands/coin.js',
  'src/lib/incidents.js',
]);

test('addCoins: balance naik + ledger tercatat', () => {
  const r = coins.addCoins('u1@test', 10, { source: 'manual-owner', note: 'tes' });
  assert.equal(r.balance, 10);
  assert.equal(coins.coinBalance('u1@test'), 10);
  assert.equal(coins.coinHistory('u1@test', 1)[0].type, 'add');
  assert.equal(coins.coinHistory('u1@test', 1)[0].source, 'manual-owner');
});

test('addCoins: 0 / negatif / pecahan / bukan angka → null tanpa efek', () => {
  assert.equal(coins.addCoins('u2@test', 0), null);
  assert.equal(coins.addCoins('u2@test', -5), null);
  assert.equal(coins.addCoins('u2@test', 2.5), null);
  assert.equal(coins.addCoins('u2@test', '10'), null);
  assert.equal(coins.coinBalance('u2@test'), 0);
});

test('convertToSaldo: kurs 1:100, coin berkurang, saldo users.js bertambah', () => {
  coins.addCoins('u3@test', 5);
  const r = coins.convertToSaldo('u3@test', 2);
  assert.equal(r.coins, 2);
  assert.equal(r.saldoAdded, 200); // 2 × COIN_TO_SALDO(100)
  assert.equal(coins.coinBalance('u3@test'), 3);
  assert.equal(users.getUser('u3@test').balance, 200);
  assert.equal(coins.coinHistory('u3@test', 1)[0].type, 'convert');
});

test('convertToSaldo: tidak cukup / tidak valid → null tanpa efek samping', () => {
  assert.equal(coins.convertToSaldo('u3@test', 99), null);
  assert.equal(coins.convertToSaldo('u3@test', 0), null);
  assert.equal(coins.convertToSaldo('u3@test', -1), null);
  assert.equal(coins.coinBalance('u3@test'), 3);
  assert.equal(users.getUser('u3@test').balance, 200);
});

test('ledger: cap 50 entri terakhir per user', () => {
  for (let i = 0; i < 55; i++) coins.addCoins('cap@test', 1);
  assert.equal(coins.coinBalance('cap@test'), 55);
  assert.equal(coins.coinHistory('cap@test', 50).length, 50);
});

test('.coinadd: bukan owner ditolak; owner grant → coin masuk + incident', async () => {
  const sent = [];
  const mk = (isOwner, args) => ({
    command: 'coinadd',
    args,
    m: { chat: 'c', key: { id: 'x' } },
    reply: async (t) => {
      sent.push(t);
    },
    isOwner,
    senderNumber: '628111',
    senderPn: '628111@s.whatsapp.net',
  });

  await coin.handle(mk(false, ['6282@s.whatsapp.net', '5']));
  assert.match(sent[0], /owner bot/);
  assert.equal(coins.coinBalance('6282@s.whatsapp.net'), 0);

  await coin.handle(mk(true, ['6282@s.whatsapp.net', '5']));
  assert.equal(coins.coinBalance('6282@s.whatsapp.net'), 5);
  const inc = incidents.listIncidents(1)[0];
  assert.equal(inc.type, 'coin-grant');
  assert.equal(inc.target, '6282@s.whatsapp.net');
  assert.match(inc.detail, /5 coin/);
});

test('.coin: tampilkan balance & kurs', async () => {
  const sent = [];
  await coin.handle({
    command: 'coin',
    m: { chat: 'c', key: { id: 'x' }, sender: 'u1@test' },
    reply: async (t) => {
      sent.push(t);
    },
  });
  assert.match(sent[0], /Coin kamu: \*10\*/);
  assert.match(sent[0], /1 coin = 100 saldo/);
});
