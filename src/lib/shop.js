// Pesanan katalog grup — data runtime di data/shop-orders.json.
// Status: pending → done | cancelled. Cap 500 entri (FIFO) supaya file
// tidak membengkak; riwayat lama cukup di log.

import { randomUUID } from 'node:crypto';
import { SHOP_ORDERS_DB } from '../paths.js';
import { JsonStore } from '../infrastructure/storage/json-store.js';

const MAX_ORDERS = 500;
const store = new JsonStore({ file: SHOP_ORDERS_DB });
const db = store.load();

function save() {
  store.write(db);
}

function orderId(now) {
  return `ord-${now.toString(36)}-${randomUUID().slice(0, 4)}`;
}

/**
 * Buat pesanan baru dari produk katalog.
 * @param {{ chat: string, buyer: string, productId: string, productName: string,
 *   price: number, qty: number, note?: string, buyerName?: string, now?: number }} data
 */
export function createOrder({
  chat,
  buyer,
  productId,
  productName,
  price,
  qty,
  note = '',
  buyerName = '',
  now = Date.now(),
}) {
  if (!chat || !buyer || !productId) return null;
  const jumlah = Math.floor(Number(qty));
  const harga = Math.round(Number(price));
  if (!Number.isInteger(jumlah) || jumlah < 1 || jumlah > 999) return null;
  if (!Number.isFinite(harga) || harga < 0) return null;

  const id = orderId(now);
  db[id] = {
    id,
    chat,
    buyer: String(buyer),
    buyerName: String(buyerName || '').slice(0, 60),
    productId: String(productId),
    productName: String(productName || '').slice(0, 60),
    price: harga,
    qty: jumlah,
    total: harga * jumlah,
    note: String(note || '').trim().slice(0, 200),
    status: 'pending',
    createdAt: now,
    updatedAt: now,
  };

  const keys = Object.keys(db);
  for (const k of keys.slice(0, Math.max(0, keys.length - MAX_ORDERS))) {
    delete db[k];
  }
  save();
  return db[id];
}

/**
 * Daftar pesanan chat (terbaru dulu), filter status opsional.
 * @param {string} chat
 * @param {{ status?: string|null, limit?: number }} [opts]
 */
export function listOrders(chat, { status = null, limit = 50 } = {}) {
  const n = Math.min(Math.max(1, Number(limit) || 50), 200);
  return Object.values(db)
    .filter((o) => o.chat === chat && (!status || o.status === status))
    .sort((a, b) => b.createdAt - a.createdAt || b.id.localeCompare(a.id))
    .slice(0, n);
}

export function getOrder(chat, id) {
  const o = db[id];
  return o && o.chat === chat ? o : null;
}

/** Ubah status pesanan: done | cancelled. Return record atau null. */
export function updateOrderStatus(chat, id, status, now = Date.now()) {
  const o = db[id];
  if (!o || o.chat !== chat) return null;
  if (status !== 'done' && status !== 'cancelled') return null;
  if (o.status !== 'pending') return null;
  o.status = status;
  o.updatedAt = now;
  save();
  return o;
}
