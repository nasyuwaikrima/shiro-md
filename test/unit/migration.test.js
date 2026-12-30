// Test M7 migrasi — activateLegacy: idempotent, expiry presisi, fail-closed.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { importWithTestData } from '../helper.js';

const { 'subscription-plan': plan, subscription } = await importWithTestData([
  'src/lib/subscription-plan.js',
  'src/lib/subscription.js',
]);

const DAY = 86_400_000;

test('activateLegacy user: aktif langsung, provenance legacy, durasi default plan', () => {
  const sub = subscription.activateLegacy({
    subjectType: 'user', subjectId: 'm1@test', planId: 'individual_monthly',
  });
  assert.equal(sub.status, 'active');
  assert.equal(sub.legacy, true);
  assert.equal(sub.expiresAt - sub.startsAt, 30 * DAY);
  assert.equal(subscription.getEntitlements('m1@test').active, true);
});

test('idempotent: subject yang sudah punya sub aktif → null (dilewati)', () => {
  assert.equal(
    subscription.activateLegacy({ subjectType: 'user', subjectId: 'm1@test', planId: 'individual_monthly' }),
    null,
  );
  // sub aktif dari jalur biasa juga memblokir
  const sub = subscription.createSubscription({
    subjectType: 'user', subjectId: 'm2@test', planId: 'individual_monthly',
  });
  subscription.activateSubscription(sub.id);
  assert.equal(
    subscription.activateLegacy({ subjectType: 'user', subjectId: 'm2@test', planId: 'individual_monthly' }),
    null,
  );
});

test('expiry presisi dari premiumUntil (grup) & argumen hari', () => {
  const premiumUntil = Date.now() + 17 * DAY;
  const grup = subscription.activateLegacy({
    subjectType: 'group', subjectId: 'g-m3@g.us', planId: 'group_monthly', expiresAt: premiumUntil,
  });
  assert.equal(grup.expiresAt, premiumUntil);

  const user = subscription.activateLegacy({
    subjectType: 'user', subjectId: 'm4@test', planId: 'individual_monthly', days: 365,
  });
  assert.equal(user.expiresAt - user.startsAt, 365 * DAY);
});

test('fail-closed: plan salah / target salah → null', () => {
  assert.equal(
    subscription.activateLegacy({ subjectType: 'user', subjectId: 'm5@test', planId: 'tidak_ada' }),
    null,
  );
  assert.equal(
    subscription.activateLegacy({ subjectType: 'user', subjectId: 'm5@test', planId: 'group_monthly' }),
    null,
  );
});
