// Subscription Core (M2) — satu-satunya pemilik data langganan.
//
// data/subscriptions.json: {
//   "<subId>": { id, subjectType, subjectId, planId, status,
//                startsAt, expiresAt, graceUntil, cancelAtPeriodEnd,
//                notified: { h7, h3, h1, grace },  // M6 reminder state
//                claimedBy, leftAt, legacy,        // trial & lifecycle
//                createdAt, updatedAt } }
//
// Kontrak (ARCHITECTURE.md §11):
// - Sumber kebenaran entitlement berbayar — premium.json/tier lama adalah
//   legacy yang dimigrasikan (M7), bukan sumber paralel.
// - Kedaluwursa lazy (cek saat baca, `now` bisa disuntik untuk test)
//   + sweepSubscriptions() berkala — tidak bergantung restart.
// - Fail-closed: pending/expired/cancelled tidak mendapat entitlement.
// - Perubahan status wajib ke incident log (audit).

import { randomUUID } from 'node:crypto';
import { SUBSCRIPTIONS_DB } from '../paths.js';
import { JsonStore } from '../infrastructure/storage/json-store.js';
import { getPlan } from './subscription-plan.js';
import { recordIncident } from './incidents.js';

const DAY = 86_400_000;

export const SUB_STATUS = {
  PENDING: 'pending',
  ACTIVE: 'active',
  GRACE: 'grace',
  EXPIRED: 'expired',
  CANCELLED: 'cancelled',
};

// State machine — transisi di luar tabel ini ditolak (ilegal).
const TRANSITIONS = {
  pending: ['active', 'cancelled'],
  active: ['grace', 'expired', 'cancelled'],
  grace: ['active', 'expired', 'cancelled'],
  expired: ['active'],
  cancelled: ['active'],
};

const store = new JsonStore({ file: SUBSCRIPTIONS_DB });
const db = store.load();

function save() {
  store.write(db);
}

function newId() {
  return `sub-${Date.now().toString(36)}-${randomUUID().slice(0, 4)}`;
}

function audit(sub, detail) {
  recordIncident({
    type: 'subscription',
    actor: sub.subjectId,
    target: sub.id,
    detail: `${sub.status} — ${detail}`.slice(0, 200),
  });
}

/** Transisi status dengan validasi state machine + audit. */
function transit(sub, to, detail) {
  if (sub.status === to) return sub; // idempotent
  if (!TRANSITIONS[sub.status]?.includes(to)) return null;
  const from = sub.status;
  sub.status = to;
  sub.updatedAt = Date.now();
  audit(sub, `${from} → ${to}: ${detail}`);
  return sub;
}

/**
 * Buat subscription PENDING untuk subject+plan. Ditolak (null) bila plan
 * tidak ada, target tidak cocok, atau subject masih punya sub aktif/grace.
 *
 * @param {{ subjectType: string, subjectId: string, planId: string }} data
 */
export function createSubscription(data) {
  const plan = getPlan(data?.planId);
  if (!plan) return null;
  if (data.subjectType !== plan.target) return null;
  const duplikat = Object.values(db).find(
    (s) => s.subjectId === data.subjectId &&
      (s.status === 'active' || s.status === 'grace'),
  );
  if (duplikat) return null;

  const id = newId();
  const now = Date.now();
  db[id] = {
    id,
    subjectType: data.subjectType,
    subjectId: data.subjectId,
    planId: plan.id,
    status: SUB_STATUS.PENDING,
    startsAt: null,
    expiresAt: null,
    graceUntil: null,
    cancelAtPeriodEnd: false,
    notified: {},
    createdAt: now,
    updatedAt: now,
  };
  save();
  audit(db[id], 'dibuat, menunggu aktivasi');
  return db[id];
}

/** Semua subscription (terbaru diupdate dulu) — sumber Owner Center (M16). */
export function listSubscriptions(limit = 200) {
  const n = Math.min(Math.max(1, Number(limit) || 200), 500);
  return Object.values(db)
    .sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0))
    .slice(0, n);
}

export function getSubscription(id) {
  return db[id] || null;
}

/** Sub aktif/grace/cancel-at-period-end milik subject — lazy transisi dulu. */
export function getActiveSubscription(subjectId, now = Date.now()) {
  for (const sub of Object.values(db)) {
    if (sub.subjectId !== subjectId) continue;
    if (sub.status === 'active' && now >= sub.expiresAt) {
      lazilyExpire(sub, now);
    }
    if (sub.status === 'grace' && now >= sub.graceUntil) {
      transit(sub, SUB_STATUS.EXPIRED, 'grace period berakhir');
      save();
    }
    // cancelAtPeriodEnd: hak berjalan sampai akhir periode yang dibayar
    if (
      sub.status === 'cancelled' && sub.cancelAtPeriodEnd && now < sub.expiresAt
    ) return sub;
    if (sub.status === 'active' || sub.status === 'grace') return sub;
  }
  return null;
}

/** Kedaluwursa: active → grace (masih dalam graceDays) → expired. */
function lazilyExpire(sub, now) {
  const plan = getPlan(sub.planId);
  const graceUntil = sub.expiresAt + (plan?.graceDays ?? 0) * DAY;
  if (now < graceUntil) {
    sub.status = SUB_STATUS.GRACE;
    sub.graceUntil = graceUntil;
    sub.updatedAt = now;
    audit(sub, 'masa aktif habis — masuk grace period');
    save();
  } else {
    transit(sub, SUB_STATUS.EXPIRED, `kedaluwarsa ${new Date(sub.expiresAt).toISOString()}`);
    save();
  }
}

/** Aktivasi PENDING (setelah pembayaran diverifikasi). Idempotent. */
export function activateSubscription(id) {
  const sub = db[id];
  if (!sub) return null;
  if (sub.status === SUB_STATUS.ACTIVE) return sub; // idempotent
  const plan = getPlan(sub.planId);
  const now = Date.now();
  sub.startsAt = now;
  sub.expiresAt = now + (plan?.durationDays ?? 30) * DAY;
  sub.cancelAtPeriodEnd = false;
  const hasil = transit(sub, SUB_STATUS.ACTIVE, `aktif s/d ${new Date(sub.expiresAt).toISOString()}`);
  if (hasil) save();
  return hasil;
}

/**
 * Perpanjang. Sub masih aktif → durasi ditambah dari expiry lama
 * (renewal tidak merugikan pelanggan setia); expired/grace → dari sekarang.
 */
export function renewSubscription(id, now = Date.now()) {
  const sub = db[id];
  if (!sub) return null;
  const plan = getPlan(sub.planId);
  if (!plan) return null;
  if (sub.status === SUB_STATUS.CANCELLED && !sub.cancelAtPeriodEnd) return null;

  const basis = sub.status === 'active' && sub.expiresAt > now ? sub.expiresAt : now;
  sub.expiresAt = basis + plan.durationDays * DAY;
  sub.cancelAtPeriodEnd = false;
  if (sub.status !== 'active') sub.status = SUB_STATUS.ACTIVE;
  sub.updatedAt = now;
  audit(sub, `diperpanjang s/d ${new Date(sub.expiresAt).toISOString()}`);
  save();
  return sub;
}

/** Batalkan — hak berjalan sampai akhir periode (cancelAtPeriodEnd). */
export function cancelSubscription(id, detail = 'dibatalkan pelanggan') {
  const sub = db[id];
  if (!sub) return null;
  sub.cancelAtPeriodEnd = true; // sisa masa aktif yang dibayar tetap dinikmati
  const hasil = transit(sub, SUB_STATUS.CANCELLED, detail);
  if (hasil) save();
  return hasil;
}

export function expireSubscription(id) {
  const sub = db[id];
  if (!sub) return null;
  const hasil = transit(sub, SUB_STATUS.EXPIRED, 'dihentikan manual/policy');
  if (hasil) save();
  return hasil;
}

/**
 * Entitlement resolver — gabungan status + plan + kebijakan.
 * Fail-closed: bukan active/grace → { active: false }.
 */
export function getEntitlements(subjectId, now = Date.now()) {
  const sub = getActiveSubscription(subjectId, now);
  if (!sub) return { active: false };
  const plan = getPlan(sub.planId) || { entitlements: {} };
  return {
    active: true,
    status: sub.status,
    planId: sub.planId,
    expiresAt: sub.expiresAt,
    ...plan.entitlements,
  };
}

export function hasEntitlement(subjectId, feature, now = Date.now()) {
  return Boolean(getEntitlements(subjectId, now)[feature]);
}

/**
 * Kuota fitur mingguan untuk non-pelanggan (free) — kecil, bukan nol
 * semuanya: kelola grup masih boleh dikit, join dilarang total.
 * Nol = fitur tertutup untuk free.
 */
export const FREE_QUOTAS = { groupManageQuota: 5, joinQuota: 0 };

/**
 * Grant premium user-level sebagai benefit include paket Group Pro —
 * bahasan untuk akun SHIRO pembeli/penklaim (global, seperti premium
 * individual), bukan member grup. Buyer yang sudah punya premium aktif
 * tidak ditimpa (null) — miliknya yang berlaku.
 */
export function grantIncludedPremium(buyerId, expiresAt, source) {
  if (!buyerId) return null;
  const granted = activateLegacy({
    subjectType: 'user',
    subjectId: buyerId,
    planId: 'individual_monthly',
    expiresAt,
  });
  if (granted) {
    recordIncident({
      type: 'subscription',
      actor: buyerId,
      target: granted.id,
      detail: `include ${source} — premium akun s/d ${new Date(expiresAt).toISOString()}`,
    });
  }
  return granted;
}

/**
 * Angka kuota efektif subject untuk sebuah fitur mingguan.
 * Pelanggan → entitlement paketnya; free → FREE_QUOTAS (fail-closed:
 * fitur yang tidak terdaftar = 0).
 */
export function quotaOf(subjectId, key, now = Date.now()) {
  const ent = getEntitlements(subjectId, now);
  if (ent.active) return Number(ent[key]) || 0;
  return FREE_QUOTAS[key] ?? 0;
}

/** Sweep kedaluwursa massal — dipasang berkala di index.js (M6). */
export function sweepSubscriptions(now = Date.now()) {
  for (const sub of Object.values(db)) {
    if (sub.status === 'active' && now >= sub.expiresAt) lazilyExpire(sub, now);
  }
}

/**
 * Migrasi premium legacy → subscription (M7). Idempotent: subject yang
 * masih punya sub aktif/grace dilewati (null). Provenance `legacy: true`
 * + audit; expiry: grup pakai premiumUntil nyata, user premium.json
 * tidak punya expiry → owner tentukan hari (default durasi plan).
 * Jalur lama TIDAK dimatikan otomatis — compatibility mode tetap jalan
 * sampai owner yakin lalu mengosongkan premium.json/tier manual.
 */
/**
 * @param {{ subjectType: string, subjectId: string, planId: string,
 *   days?: number | null, expiresAt?: number | null }} data
 */
export function activateLegacy({ subjectType, subjectId, planId, days, expiresAt }) {
  const plan = getPlan(planId);
  if (!plan || subjectType !== plan.target) return null;
  if (getActiveSubscription(subjectId)) return null;

  const id = newId();
  const now = Date.now();
  const hari = Number(days);
  const durasi = Number.isInteger(hari) && hari > 0 ? hari : plan.durationDays;
  const exp = Number.isInteger(expiresAt)
    ? expiresAt
    : now + durasi * DAY;
  db[id] = {
    id,
    subjectType,
    subjectId,
    planId,
    status: SUB_STATUS.ACTIVE,
    startsAt: now,
    expiresAt: exp,
    graceUntil: null,
    cancelAtPeriodEnd: false,
    notified: {},
    legacy: true,
    createdAt: now,
    updatedAt: now,
  };
  save();
  audit(db[id], `legacy_migration (${subjectId}) — aktivasi langsung tanpa order`);
  return db[id];
}

/**
 * Klaim trial gratis — khusus pengguna BARU: belum pernah punya record
 * subscription apa pun (aktif, expired, dibatalkan — semua dihitung,
 * anti-farming). Aktif langsung tanpa verifikasi owner karena harga 0.
 * Return { ok: true, sub } atau { ok: false, reason }.
 */
export function claimTrial({ subjectType, subjectId, planId = 'trial_3day' }) {
  const plan = getPlan(planId);
  if (!plan?.trial || subjectType !== plan.target) {
    return { ok: false, reason: 'plan' };
  }
  if (getActiveSubscription(subjectId)) {
    return { ok: false, reason: 'aktif' };
  }
  if (Object.values(db).some((s) => s.subjectId === subjectId)) {
    return { ok: false, reason: 'pernah' };
  }

  const id = newId();
  const now = Date.now();
  db[id] = {
    id,
    subjectType,
    subjectId,
    planId: plan.id,
    status: SUB_STATUS.ACTIVE,
    startsAt: now,
    expiresAt: now + plan.durationDays * DAY,
    graceUntil: null,
    cancelAtPeriodEnd: false,
    notified: {},
    createdAt: now,
    updatedAt: now,
  };
  save();
  audit(db[id], 'trial claim — aktif langsung tanpa order');
  return { ok: true, sub: db[id] };
}

/**
 * Grup yang harus ditinggalkan bot: langganan Group Pro EXPIRED (grace
 * 3 hari lewat tanpa perpanjang) dan belum ditandai leftAt. Beku fitur
 * sudah otomatis via entitlement fail-closed; ini kebijakan keluar.
 * Sub hasil migrasi legacy (legacy: true) TIDAK diejek keluar — keputusan
 * grup lama ada di tangan owner.
 */
export function expiredGroupsPendingLeave(now = Date.now()) {
  return Object.values(db).filter(
    (s) =>
      s.subjectType === 'group' &&
      s.status === SUB_STATUS.EXPIRED &&
      !s.leftAt &&
      s.legacy !== true,
  );
}

/** Tandai bot sudah keluar dari grup (atau grup sudah tidak ada). */
export function markGroupLeft(subId, now = Date.now()) {
  const sub = db[subId];
  if (!sub) return null;
  sub.leftAt = now;
  sub.updatedAt = now;
  save();
  return sub;
}

/** Batas trial Group Pro per pengguna (claimedBy). */
export const GROUP_TRIAL_LIMIT = 3;

/**
 * Klaim trial Group Pro (7 hari) untuk sebuah grup — oleh pengguna
 * `actorId`. Aturan fail-closed:
 * - grup harus target group & belum punya sub aktif ('aktif')
 * - grup belum pernah punya record sub apa pun ('pernah')
 * - pengguna maksimal GROUP_TRIAL_LIMIT klaim trial grup ('cap')
 * Aktif langsung (harga 0), audit + provenance claimedBy.
 */
export function claimGroupTrial({ subjectType, subjectId, actorId, planId = 'group_trial' }) {
  const plan = getPlan(planId);
  if (!plan?.trial || subjectType !== plan.target) {
    return { ok: false, reason: 'plan' };
  }
  if (getActiveSubscription(subjectId)) {
    return { ok: false, reason: 'aktif' };
  }
  if (Object.values(db).some((s) => s.subjectId === subjectId)) {
    return { ok: false, reason: 'pernah' };
  }
  const sudahKlaim = Object.values(db).filter(
    (s) =>
      s.claimedBy === actorId &&
      s.subjectType === 'group' &&
      getPlan(s.planId)?.trial,
  ).length;
  if (sudahKlaim >= GROUP_TRIAL_LIMIT) {
    return { ok: false, reason: 'cap', used: sudahKlaim };
  }

  const id = newId();
  const now = Date.now();
  db[id] = {
    id,
    subjectType,
    subjectId,
    planId: plan.id,
    status: SUB_STATUS.ACTIVE,
    startsAt: now,
    expiresAt: now + plan.durationDays * DAY,
    graceUntil: null,
    cancelAtPeriodEnd: false,
    notified: {},
    claimedBy: actorId,
    createdAt: now,
    updatedAt: now,
  };
  save();
  audit(db[id], `trial group claim oleh ${actorId} — aktif langsung tanpa order`);
  // Include premium: akun penklaim dapat premium user-level sepanjang trial.
  grantIncludedPremium(actorId, db[id].expiresAt, `trial ${plan.id}`);
  return { ok: true, sub: db[id] };
}

/**
 * Reminder siklus hidup (M6) — H-7/H-3/H-1 + pemberitahuan masuk grace.
 * Return [[subjectId, text], ...] yang BELUM pernah dikirim per threshold
 * dan langsung ditandai terkirim (pengirim gagal = reminder hilang;
 * reminder threshold berikutnya tetap jalan — cukup, bukan data uang).
 * Lib tetap bebas sock: pemanggil (index.js) yang mengirim.
 *
 * M15: `opts.isQuiet(subjectId, now)` — predicate jam tenang per-user
 * (injeksi, bukan import — users.js sudah bergantung modul ini).
 * Subject yang sedang quiet TIDAK ditandai terkirim: reminder diulang
 * sweep berikutnya, bukan dibuang.
 *
 * @param {number} [now]
 * @param {{ isQuiet?: (subjectId: string, now: number) => boolean }} [opts]
 */
export function checkReminders(now = Date.now(), opts = {}) {
  const terkirim = [];
  for (const sub of Object.values(db)) {
    if (sub.status !== 'active' && sub.status !== 'grace') continue;
    if (typeof opts.isQuiet === 'function' && opts.isQuiet(sub.subjectId, now)) continue;
    sub.notified ??= {};
    const plan = getPlan(sub.planId);
    const nama = plan?.name || sub.planId;
    const tanya = `Perpanjang biar fitur tetap jalan: *.renew ${sub.planId}*`;

    if (sub.status === 'grace') {
      if (!sub.notified.grace) {
        sub.notified.grace = now;
        sub.updatedAt = now;
        terkirim.push([
          sub.subjectId,
          `⏳ Masa aktif *${nama}* habis — masih ada *${plan?.graceDays ?? 0} hari* grace.\n${tanya}`,
        ]);
      }
      continue;
    }

    const sisa = sub.expiresAt - now;
    for (const hari of [7, 3, 1]) {
      if (sisa <= hari * DAY && !sub.notified[`h${hari}`]) {
        sub.notified[`h${hari}`] = now;
        sub.updatedAt = now;
        terkirim.push([
          sub.subjectId,
          `💎 Paket *${nama}* berakhir *${Math.max(1, Math.ceil(sisa / DAY))} hari* lagi.\n${tanya}`,
        ]);
        break; // satu reminder terdekat per sweep
      }
    }
  }
  if (terkirim.length) save();
  return terkirim;
}
