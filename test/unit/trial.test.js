// Test trial 3 hari — khusus pengguna baru, sekali per nomor, anti-farming.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { importWithTestData } from '../helper.js';

const { 'subscription-plan': plan, subscription, billing } = await importWithTestData([
  'src/lib/subscription-plan.js',
  'src/lib/subscription.js',
  'src/lib/billing.js',
]);

const DAY = 86_400_000;

test('katalog baru: trial/mingguan/bulanan valid & isinya benar', () => {
  for (const p of plan.listPlans()) {
    assert.equal(plan.validatePlan(p).ok, true, `${p.id}: ${plan.validatePlan(p).errors}`);
  }
  const trial = plan.getPlan('trial_3day');
  assert.equal(trial.price, 0);
  assert.equal(trial.durationDays, 3);
  assert.equal(trial.trial, true);

  assert.equal(plan.getPlan('weekly').durationDays, 7);
  assert.equal(plan.getPlan('individual_monthly').durationDays, 30);
});

test('klaim pertama: aktif langsung 3 hari, entitlement premium jalan', () => {
  const hasil = subscription.claimTrial({ subjectType: 'user', subjectId: 't1@test' });
  assert.equal(hasil.ok, true);
  assert.equal(hasil.sub.status, 'active');
  assert.equal(hasil.sub.expiresAt - hasil.sub.startsAt, 3 * DAY);

  const ent = subscription.getEntitlements('t1@test');
  assert.equal(ent.active, true);
  assert.equal(ent.premiumFeatures, true);
  assert.equal(ent.dailyLimit, 30);
});

test('anti-farming: aktif → ditolak; expired → tetap ditolak (pernah)', () => {
  // masih aktif → reason 'aktif'
  assert.equal(
    subscription.claimTrial({ subjectType: 'user', subjectId: 't1@test' }).reason,
    'aktif',
  );

  // expired (record tetap ada) → reason 'pernah', bukan bisa klaim lagi
  subscription.getEntitlements('t1@test', Date.now() + 10 * DAY); // picu lazy expire
  assert.equal(
    subscription.claimTrial({ subjectType: 'user', subjectId: 't1@test' }).reason,
    'pernah',
  );
});

test('pengguna dengan langganan reguler tidak dapat trial', () => {
  const sub = subscription.createSubscription({
    subjectType: 'user', subjectId: 't2@test', planId: 'individual_monthly',
  });
  subscription.activateSubscription(sub.id);
  assert.equal(
    subscription.claimTrial({ subjectType: 'user', subjectId: 't2@test' }).reason,
    'aktif',
  );
});

test('trial tidak lewat order — fail-closed di billing', () => {
  assert.equal(
    billing.createOrder({ subjectType: 'user', subjectId: 't3@test', planId: 'trial_3day', type: 'new' }),
    null,
  );
});

test('plan trial dengan price ≠ 0 ditolak validatePlan', () => {
  const cek = plan.validatePlan({
    ...plan.getPlan('trial_3day'),
    price: 5000,
  });
  assert.equal(cek.ok, false);
  assert.match(cek.errors.join(), /gratis/);
});
