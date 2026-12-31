// Billing manual (M4/M5) — order sebagai jembatan pelanggan → owner.
//
// data/orders.json: { "<orderId>": { id, subId, subjectType, subjectId,
//   planId, type: 'new'|'renew', status, amount, createdAt, updatedAt,
//   resolvedBy, note } }
//
// Kontrak (ARCHITECTURE.md §11):
// - Pembayaran MVP manual: pelanggan minta (.subscribe/.renew) → order
//   PENDING → owner verifikasi (M5) → activate/renew subscription.
// - Idempotency: satu order PENDING per subject; order yang sudah
//   resolved tidak bisa diapprove/direject ulang (state machine).
// - Pergerakan uang wajib audit → incident log.

import { randomUUID } from 'node:crypto';
import { ORDERS_DB } from '../paths.js';
import { JsonStore } from '../infrastructure/storage/json-store.js';
import { getPlan } from './subscription-plan.js';
import {
  createSubscription,
  activateSubscription,
  renewSubscription,
  getActiveSubscription,
  grantIncludedPremium,
} from './subscription.js';
import { recordIncident } from './incidents.js';

export const ORDER_STATUS = {
  PENDING: 'pending',
  APPROVED: 'approved',
  REJECTED: 'rejected',
  CANCELLED: 'cancelled',
};

const TRANSITIONS = {
  pending: ['approved', 'rejected', 'cancelled'],
  approved: [],
  rejected: ['pending'], // boleh diaktifkan ulang bila keliru reject
  cancelled: ['pending'],
};

const store = new JsonStore({ file: ORDERS_DB });
const db = store.load();

function save() {
  store.write(db);
}

function newId() {
  return `ord-${Date.now().toString(36)}-${randomUUID().slice(0, 4)}`;
}

function audit(order, actor, detail) {
  recordIncident({
    type: 'order',
    actor: actor || order.subjectId,
    target: order.id,
    detail: `${order.status} — ${detail}`.slice(0, 200),
  });
}

/** Order PENDING milik subject (apa pun plan) — atau null. */
export function findPendingOrder(subjectId) {
  return (
    Object.values(db).find(
      (o) => o.subjectId === subjectId && o.status === 'pending',
    ) || null
  );
}

export function getOrder(id) {
  return db[id] || null;
}

export function listOrders(filter = {}) {
  return Object.values(db)
    .filter((o) => !filter.status || o.status === filter.status)
    .sort((a, b) => b.createdAt - a.createdAt);
}

/**
 * Buat order PENDING. type 'new' membuat subscription PENDING baru;
 * type 'renew' memakai sub aktif yang ada. Return null (fail-closed)
 * bila plan salah, target tak cocok, sub aktif untuk 'new', atau masih
 * ada order pending yang belum selesai.
 */
export function createOrder({ subjectType, subjectId, planId, type, boughtBy }) {
  const plan = getPlan(planId);
  if (!plan) return null;
  if (subjectType !== plan.target) return null;
  if (plan.trial) return null; // trial lewat claimTrial(), bukan order
  if (findPendingOrder(subjectId)) return null;

  let sub;
  if (type === 'new') {
    if (getActiveSubscription(subjectId)) return null;
    sub = createSubscription({ subjectType, subjectId, planId });
    if (!sub) return null;
  } else if (type === 'renew') {
    sub = getActiveSubscription(subjectId);
    if (!sub) return null;
  } else {
    return null;
  }

  const id = newId();
  const now = Date.now();
  db[id] = {
    id,
    subId: sub.id,
    subjectType,
    subjectId,
    planId: plan.id,
    type,
    status: ORDER_STATUS.PENDING,
    amount: plan.price,
    boughtBy: boughtBy || null,
    createdAt: now,
    updatedAt: now,
    resolvedBy: null,
    note: null,
  };
  save();
  audit(db[id], subjectId, `order ${type} ${plan.id} dibuat (Rp ${plan.price})`);
  return db[id];
}

/** Transisi status order dengan state machine + audit. */
function transit(order, to, actor, detail) {
  if (order.status === to) return null; // resolved tak bisa diproses ulang
  if (!TRANSITIONS[order.status]?.includes(to)) return null;
  order.status = to;
  order.updatedAt = Date.now();
  order.resolvedBy = actor;
  if (detail) order.note = String(detail).slice(0, 200);
  audit(order, actor, detail || `→ ${to}`);
  return order;
}

/**
 * Approve order (verifikasi pembayaran manual). 'new' → aktivasi sub;
 * 'renew' → perpanjang sub. Return { order, subscription } atau null.
 */
export function approveOrder(id, actor) {
  const order = db[id];
  if (!order || order.status !== ORDER_STATUS.PENDING) return null;

  let sub;
  if (order.type === 'renew') {
    sub = renewSubscription(order.subId);
  } else {
    sub = activateSubscription(order.subId);
  }
  if (!sub) return null;

  // Group Pro include premium untuk AKUN pembeli (bukan member grup) —
  // grant user-level dengan expiry yang sama dengan langganan grupnya.
  if (getPlan(order.planId)?.target === 'group' && order.boughtBy) {
    grantIncludedPremium(order.boughtBy, sub.expiresAt, order.planId);
  }

  const updated = transit(order, ORDER_STATUS.APPROVED, actor, `${order.type} ${order.planId} → ${sub.status}`);
  if (!updated) return null;
  save();
  return { order: updated, subscription: sub };
}

/** Tolak order — bukti bayar tidak valid / duplikat. */
export function rejectOrder(id, actor, note) {
  const order = db[id];
  if (!order) return null;
  const updated = transit(order, ORDER_STATUS.REJECTED, actor, note || 'ditolak owner');
  if (!updated) return null;
  save();
  return updated;
}

/** Batalkan order oleh pelanggan sendiri (belum diproses owner). */
export function cancelOrder(id, actor, note) {
  const order = db[id];
  if (!order) return null;
  const updated = transit(order, ORDER_STATUS.CANCELLED, actor, note || 'dibatalkan pelanggan');
  if (!updated) return null;
  save();
  return updated;
}
