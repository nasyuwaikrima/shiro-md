// SHIRO Coin — mata uang pra-bayar komunitas (fondasi monetisasi, Pillar 05).
//
// data/coins.json: {
//   "<jid>": { balance, tx: [ { id, at, type, amount, source, note } ] } }
//
// Kontrak (ARCHITECTURE.md §10):
// - Coin = unit pra-bayar. Konversi SATU ARAH coin → saldo lewat
//   users.addBalance (pemilik saldo tetap users.js).
// - Payment gateway sengaja TERAKHIR: sumber coin saat ini = grant manual
//   owner (.coinadd). Nanti gateway hanya menambah source 'gateway' —
//   ledger & konversi tidak berubah.
// - Setiap perubahan masuk ledger (audit) — pergerakan uang tidak boleh
//   senyap. Ledger per user dibatasi 50 entri terakhir.
//
// Identitas: key sama dengan users.json (m.sender untuk operasi sendiri,
// PN untuk grant owner) — konsisten dengan pola ekonomi existing.

import { randomUUID } from 'node:crypto';
import { COINS_DB } from '../paths.js';
import { JsonStore } from '../infrastructure/storage/json-store.js';
import { addBalance } from './users.js';

const MAX_TX_PER_USER = 50;

/** 1 SHIRO Coin = 100 saldo. Satu konstanta — diubah berarti kebijakan harga. */
export const COIN_TO_SALDO = 100;

const store = new JsonStore({ file: COINS_DB });
const db = store.load();

function save() {
  store.write(db);
}

function akun(id) {
  if (!db[id]) db[id] = { balance: 0, tx: [] };
  return db[id];
}

/** Jumlah coin valid: integer > 0. */
function valid(amount) {
  return Number.isInteger(amount) && amount > 0;
}

export function coinBalance(id) {
  return db[id]?.balance ?? 0;
}

/** Ledger terbaru dulu (maks `limit`). Untuk .coinhistory & audit. */
export function coinHistory(id, limit = 10) {
  return (db[id]?.tx ?? []).slice(0, Math.min(Math.max(1, limit), 50));
}

/**
 * Tambah coin (grant manual owner, reward, atau nanti: pembelian gateway).
 * Return { balance, txId }; null bila jumlah tidak valid.
 *
 * @param {string} id
 * @param {number} amount
 * @param {{ source?: string, note?: string }} [meta]
 */
export function addCoins(id, amount, { source = 'manual', note = '-' } = {}) {
  if (!id || !valid(amount)) return null;
  const akunUser = akun(id);
  const txId = `cx-${Date.now().toString(36)}-${randomUUID().slice(0, 4)}`;
  akunUser.balance += amount;
  akunUser.tx.unshift({
    id: txId,
    at: Date.now(),
    type: 'add',
    amount,
    source: String(source).slice(0, 24),
    note: String(note).slice(0, 120),
  });
  akunUser.tx = akunUser.tx.slice(0, MAX_TX_PER_USER);
  save();
  return { balance: akunUser.balance, txId };
}

/**
 * Konversi coin → saldo (satu arah). Coin dipotong dulu, saldo masuk via
 * users.addBalance. Return { coins, saldoAdded, saldo } — null bila
 * jumlah tidak valid atau coin tidak cukup.
 *
 * @param {string} id
 * @param {number} amount
 */
export function convertToSaldo(id, amount) {
  if (!id || !valid(amount)) return null;
  const akunUser = akun(id);
  if (akunUser.balance < amount) return null;

  akunUser.balance -= amount;
  akunUser.tx.unshift({
    id: `cx-${Date.now().toString(36)}-${randomUUID().slice(0, 4)}`,
    at: Date.now(),
    type: 'convert',
    amount: -amount,
    source: 'convert',
    note: `${amount} coin → ${amount * COIN_TO_SALDO} saldo`,
  });
  akunUser.tx = akunUser.tx.slice(0, MAX_TX_PER_USER);

  const saldoAdded = amount * COIN_TO_SALDO;
  addBalance(id, saldoAdded);
  save();
  return { coins: amount, saldoAdded, saldo: coinBalance(id) };
}
