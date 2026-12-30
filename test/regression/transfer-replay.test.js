// REGRESSION R-01/F-01: redelivery WhatsApp sempat menggandakan .tf.
// Skenario: pesan transfer yang sama diproses dua kali (restart di antara
// keduanya) — saldo HARUS pindah sekali, bukan dua kali.
import test from 'node:test';
import assert from 'node:assert/strict';
import { importWithTestData } from '../helper.js';

const { users, idempotency } = await importWithTestData([
  'src/lib/users.js',
  'src/lib/idempotency.js',
]);

// Alur command .tf (src/commands/economy.js): klaim key pesan → transfer.
function prosesTransfer(m, msgId, dari, ke, nominal) {
  if (!idempotency.claimOperation(`${m.chat}:${msgId}`)) {
    return { ok: false, reason: 'replay' };
  }
  return users.transferBalance(dari, ke, nominal);
}

test('redelivery pesan .tf yang sama tidak menggandakan transfer', () => {
  users.createUser('pengirim@s.whatsapp.net');
  users.createUser('penerima@s.whatsapp.net');
  users.addBalance('pengirim@s.whatsapp.net', 1000);

  const m = { chat: 'chat-1' };
  const pertama = prosesTransfer(m, 'MSG-ABC', 'pengirim@s.whatsapp.net', 'penerima@s.whatsapp.net', 100);
  const replay = prosesTransfer(m, 'MSG-ABC', 'pengirim@s.whatsapp.net', 'penerima@s.whatsapp.net', 100);

  assert.equal(pertama.ok, true);
  assert.equal(replay.ok, false);
  assert.equal(replay.reason, 'replay');

  const saldo = users.getUser('penerima@s.whatsapp.net').balance;
  assert.equal(saldo, 100, 'saldo harus pindah sekali, bukan 200');
  assert.equal(users.getUser('pengirim@s.whatsapp.net').balance, 900);
});

test('pesan berbeda (id lain) tetap diproses normal', () => {
  users.createUser('pengirim@s.whatsapp.net');
  users.addBalance('pengirim@s.whatsapp.net', 500);
  users.createUser('penerima2@s.whatsapp.net');

  const m = { chat: 'chat-1' };
  // Key MSG-ABC sudah diklaim test pertama — replay harus tetap tertolak.
  assert.equal(prosesTransfer(m, 'MSG-ABC', 'pengirim@s.whatsapp.net', 'penerima2@s.whatsapp.net', 100).ok, false);
  assert.equal(prosesTransfer(m, 'MSG-XYZ', 'pengirim@s.whatsapp.net', 'penerima2@s.whatsapp.net', 100).ok, true);
  assert.equal(users.getUser('penerima2@s.whatsapp.net').balance, 100);
});