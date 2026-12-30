// Test kebijakan akses — kuota mingguan (kelola grup & join), free vs
// premium, dan kebijakan bot keluar dari grup yang tidak diperpanjang.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { importWithTestData } from '../helper.js';

const { 'subscription-plan': plan, subscription, users } = await importWithTestData([
  'src/lib/subscription-plan.js',
  'src/lib/subscription.js',
  'src/lib/users.js',
]);

const DAY = 86_400_000;

test('free: kelola grup dapat kuota kecil, join nol, org tertutup', () => {
  assert.equal(subscription.quotaOf('free1@test', 'groupManageQuota'), 5);
  assert.equal(subscription.quotaOf('free1@test', 'joinQuota'), 0);
  assert.equal(subscription.hasEntitlement('free1@test', 'orgAccess'), false);
  assert.equal(subscription.quotaOf('free1@test', 'fiturTakDikenal'), 0); // fail-closed
});

test('pelanggan: kuota & orgAccess sesuai paket', () => {
  const sub = subscription.createSubscription({
    subjectType: 'user', subjectId: 'p1@test', planId: 'individual_monthly',
  });
  subscription.activateSubscription(sub.id);

  assert.equal(subscription.quotaOf('p1@test', 'groupManageQuota'), 200);
  assert.equal(subscription.quotaOf('p1@test', 'joinQuota'), 2);
  assert.equal(subscription.hasEntitlement('p1@test', 'orgAccess'), true);
  assert.equal(plan.getPlan('trial_3day').entitlements.joinQuota, 1);
});

test('pakaiKuotaMingguan: habis diblok, reset Senin membuka lagi', () => {
  assert.equal(users.pakaiKuotaMingguan('q1@test', 'join', 2), true);
  assert.equal(users.pakaiKuotaMingguan('q1@test', 'join', 2), true);
  assert.equal(users.pakaiKuotaMingguan('q1@test', 'join', 2), false);

  // majukan window → reset otomatis
  const u = users.getUser('q1@test');
  u.weekly.join.resetAt = Date.now() - 1000;
  users.saveDB();
  assert.equal(users.pakaiKuotaMingguan('q1@test', 'join', 2), true);
  assert.equal(users.pakaiKuotaMingguan('q1@test', 'join', 0), false); // max 0 = tertutup
});

test('bot keluar: grup hangus + grace lewat masuk daftar; legacy dikecualikan', () => {
  // grup langganan biasa → hangus (lazy) → masuk daftar pending leave
  const sub = subscription.createSubscription({
    subjectType: 'group', subjectId: 'g-a@g.us', planId: 'group_monthly',
  });
  subscription.activateSubscription(sub.id);
  subscription.getEntitlements('g-a@g.us', Date.now() + 40 * DAY); // 30 hari + 3 grace → expired
  assert.ok(
    subscription.expiredGroupsPendingLeave().some((s) => s.subjectId === 'g-a@g.us'),
  );

  // sub user tidak pernah masuk daftar
  const us = subscription.createSubscription({
    subjectType: 'user', subjectId: 'u-a@test', planId: 'individual_monthly',
  });
  subscription.activateSubscription(us.id);
  subscription.getEntitlements('u-a@test', Date.now() + 40 * DAY);
  assert.ok(!subscription.expiredGroupsPendingLeave().some((s) => s.subjectId === 'u-a@test'));

  // legacy: true dikecualikan — keputusan grup lama milik owner
  const legacy = subscription.activateLegacy({
    subjectType: 'group', subjectId: 'g-legacy@g.us', planId: 'group_monthly', days: 3,
  });
  subscription.getEntitlements('g-legacy@g.us', Date.now() + 40 * DAY);
  assert.ok(!subscription.expiredGroupsPendingLeave().some((s) => s.id === legacy.id));

  // setelah ditandai left → keluar dari daftar
  const entri = subscription.expiredGroupsPendingLeave().find((s) => s.subjectId === 'g-a@g.us');
  subscription.markGroupLeft(entri.id);
  assert.ok(!subscription.expiredGroupsPendingLeave().some((s) => s.subjectId === 'g-a@g.us'));
});
