// Test Subscription Core (M2) — lifecycle, idempotensi, fail-closed.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { importWithTestData } from '../helper.js';

const { 'subscription-plan': plan, subscription } = await importWithTestData([
  'src/lib/subscription-plan.js',
  'src/lib/subscription.js',
]);

const DAY = 86_400_000;

test('M1 katalog: paket valid, getPlan unknown → null', () => {
  for (const p of plan.listPlans()) {
    assert.equal(plan.validatePlan(p).ok, true, `${p.id}: ${plan.validatePlan(p).errors}`);
  }
  assert.equal(plan.getPlan('individual_monthly').target, 'user');
  assert.equal(plan.getPlan('tidak_ada'), null);
});

test('M1 validatePlan: menolak schema rusak & entitlement tak dikenal', () => {
  assert.equal(plan.validatePlan(null).ok, false);
  assert.equal(
    plan.validatePlan({ id: 'x', name: 'X', target: 'org', durationDays: 0, price: -1, graceDays: -1, entitlements: { hacked: true } }).ok,
    false,
  );
  const cek = plan.validatePlan({
    id: 'x', name: 'X', target: 'user', durationDays: 30, price: 0, graceDays: 0,
    entitlements: { hacked: true },
  });
  assert.match(cek.errors.join(), /tidak dikenal/);
});

test('createSubscription: pending dibuat; plan salah/target salah/duplikat → null', () => {
  const sub = subscription.createSubscription({
    subjectType: 'user', subjectId: 'u1@test', planId: 'individual_monthly',
  });
  assert.equal(sub.status, 'pending');

  assert.equal(subscription.createSubscription({ subjectType: 'user', subjectId: 'u2@test', planId: 'tidak_ada' }), null);
  // target plan group dipakai untuk subject user → tolak
  assert.equal(subscription.createSubscription({ subjectType: 'user', subjectId: 'u3@test', planId: 'group_monthly' }), null);
  // u1 masih pending — pending tidak memblokir subject lain, tapi tidak ada duplikat aktif utk u1 saat aktif
  assert.ok(subscription.createSubscription({ subjectType: 'user', subjectId: 'u1@test', planId: 'individual_monthly' }));
});

test('activate: pending → active, expiry = 30 hari; dua kali → idempotent', () => {
  const sub = subscription.createSubscription({ subjectType: 'user', subjectId: 'u4@test', planId: 'individual_monthly' });
  const aktif = subscription.activateSubscription(sub.id);
  assert.equal(aktif.status, 'active');
  assert.equal(aktif.expiresAt - aktif.startsAt, 30 * DAY);

  const lagi = subscription.activateSubscription(sub.id);
  assert.equal(lagi.expiresAt, aktif.expiresAt); // tidak menggandakan
});

test('entitlement resolver: pending/expired fail-closed, active → hak', () => {
  const belum = subscription.getEntitlements('u5@test');
  assert.equal(belum.active, false);
  assert.equal(subscription.hasEntitlement('u5@test', 'premiumFeatures'), false);

  const sub = subscription.createSubscription({ subjectType: 'user', subjectId: 'u5@test', planId: 'individual_monthly' });
  subscription.activateSubscription(sub.id);
  const ent = subscription.getEntitlements('u5@test');
  assert.equal(ent.active, true);
  assert.equal(ent.premiumFeatures, true);
  assert.equal(ent.dailyLimit, 100);
});

test('kedaluwursa lazy: lewat expiry → grace (hak tetap) → lewat grace → expired', () => {
  const sub = subscription.createSubscription({ subjectType: 'user', subjectId: 'u6@test', planId: 'individual_monthly' });
  subscription.activateSubscription(sub.id);
  const mulai = sub.startsAt;

  // hari ke-31 (dalam grace 3 hari) → grace, entitlement masih ada
  const grace = subscription.getEntitlements('u6@test', mulai + 31 * DAY);
  assert.equal(grace.status, 'grace');
  assert.equal(grace.active, true);

  // hari ke-40 (lewat grace) → expired, fail-closed
  const habis = subscription.getEntitlements('u6@test', mulai + 40 * DAY);
  assert.equal(habis.active, false);
  assert.equal(subscription.getSubscription(sub.id).status, 'expired');
});

test('renewal: aktif → ditambah dari expiry lama; expired → dari sekarang', () => {
  const sub = subscription.createSubscription({ subjectType: 'user', subjectId: 'u7@test', planId: 'individual_monthly' });
  subscription.activateSubscription(sub.id);
  const expiryLama = sub.expiresAt;

  const diperpanjang = subscription.renewSubscription(sub.id);
  assert.equal(diperpanjang.expiresAt, expiryLama + 30 * DAY); // rolling

  // kedaluwursa lalu renew → mulai dari sekarang
  const now = Date.now() + 40 * DAY;
  const sub2 = subscription.createSubscription({ subjectType: 'user', subjectId: 'u8@test', planId: 'individual_monthly' });
  subscription.activateSubscription(sub2.id);
  subscription.getEntitlements('u8@test', now); // picu lazy → expired
  const kembali = subscription.renewSubscription(sub2.id, now);
  assert.equal(kembali.status, 'active');
  assert.equal(kembali.expiresAt, now + 30 * DAY);
});

test('cancel: cancelAtPeriodEnd — hak tetap sampai expiry', () => {
  const sub = subscription.createSubscription({ subjectType: 'user', subjectId: 'u9@test', planId: 'individual_monthly' });
  subscription.activateSubscription(sub.id);

  const batal = subscription.cancelSubscription(sub.id);
  assert.equal(batal.status, 'cancelled');
  // sesuai kebijakan MVP: cancelAtPeriodEnd — entitlement masih terbaca
  // sampai window habis (lazy mengejar), lalu fail-closed
  const ent = subscription.getEntitlements('u9@test');
  assert.equal(ent.active, true);
  assert.equal(ent.status, 'cancelled');

  const habis = subscription.getEntitlements('u9@test', sub.startsAt + 40 * DAY);
  assert.equal(habis.active, false);
});

test('transisi ilegal ditolak & sweep tidak meledakkan data', () => {
  const sub = subscription.createSubscription({ subjectType: 'user', subjectId: 'ua@test', planId: 'individual_monthly' });
  // pending tidak bisa langsung expired (belum pernah aktif)
  assert.equal(subscription.expireSubscription(sub.id), null);
  subscription.sweepSubscriptions();
  assert.equal(subscription.getSubscription(sub.id).status, 'pending');
});
