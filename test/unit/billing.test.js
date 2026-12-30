// Test billing manual (M4) — order state machine, idempotency, fail-closed.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { importWithTestData } from '../helper.js';

const { billing, subscription } = await importWithTestData([
  'src/lib/billing.js',
  'src/lib/subscription.js',
]);

const DAY = 86_400_000;

test('createOrder new: sub pending + order pending, amount = harga plan', () => {
  const order = billing.createOrder({
    subjectType: 'user', subjectId: 'b1@test', planId: 'individual_monthly', type: 'new',
  });
  assert.equal(order.status, 'pending');
  assert.equal(order.type, 'new');
  assert.equal(order.amount, 15000);

  const sub = subscription.getSubscription(order.subId);
  assert.equal(sub.status, 'pending');
});

test('idempotency: order pending kedua untuk subject sama → null', () => {
  assert.equal(
    billing.createOrder({ subjectType: 'user', subjectId: 'b1@test', planId: 'individual_monthly', type: 'new' }),
    null,
  );
});

test('createOrder fail-closed: plan salah, target salah, sub aktif', () => {
  assert.equal(
    billing.createOrder({ subjectType: 'user', subjectId: 'b2@test', planId: 'tidak_ada', type: 'new' }),
    null,
  );
  // plan group untuk subject user
  assert.equal(
    billing.createOrder({ subjectType: 'user', subjectId: 'b2@test', planId: 'group_monthly', type: 'new' }),
    null,
  );
  // b1 masih punya order pending — subject lain OK
  assert.ok(
    billing.createOrder({ subjectType: 'user', subjectId: 'b3@test', planId: 'individual_monthly', type: 'new' }),
  );
});

test('approveOrder new: sub aktif; approve ulang → null', () => {
  const order = billing.createOrder({
    subjectType: 'user', subjectId: 'b4@test', planId: 'individual_monthly', type: 'new',
  });
  const hasil = billing.approveOrder(order.id, 'owner@test');
  assert.equal(hasil.subscription.status, 'active');
  assert.equal(hasil.order.status, 'approved');
  assert.equal(hasil.order.resolvedBy, 'owner@test');

  assert.equal(billing.approveOrder(order.id, 'owner@test'), null);
  assert.equal(subscription.getEntitlements('b4@test').active, true);
});

test('alur renew: order renew → approve → expiry lama + 30 hari', () => {
  const lama = subscription.getSubscription(
    billing.approveOrder(
      billing.createOrder({ subjectType: 'user', subjectId: 'b5@test', planId: 'individual_monthly', type: 'new' }).id,
      'owner@test',
    ).subscription.id,
  );
  const expiryLama = lama.expiresAt;

  const orderRenew = billing.createOrder({
    subjectType: 'user', subjectId: 'b5@test', planId: 'individual_monthly', type: 'renew',
  });
  assert.equal(orderRenew.subId, lama.id);

  const hasil = billing.approveOrder(orderRenew.id, 'owner@test');
  assert.equal(hasil.subscription.expiresAt, expiryLama + 30 * DAY);
});

test('renew tanpa sub aktif → null; reject → sub tetap pending (fail-closed)', () => {
  assert.equal(
    billing.createOrder({ subjectType: 'user', subjectId: 'b6@test', planId: 'individual_monthly', type: 'renew' }),
    null,
  );

  const order = billing.createOrder({
    subjectType: 'user', subjectId: 'b7@test', planId: 'individual_monthly', type: 'new',
  });
  const ditolak = billing.rejectOrder(order.id, 'owner@test', 'bukti tidak valid');
  assert.equal(ditolak.status, 'rejected');
  assert.equal(subscription.getEntitlements('b7@test').active, false);

  // rejected → pending lagi (owner keliru reject), lalu approve
  assert.ok(billing.rejectOrder(order.id, 'owner@test') === null); // rejected tidak bisa direject
  const order2 = billing.createOrder({
    subjectType: 'user', subjectId: 'b7@test', planId: 'individual_monthly', type: 'new',
  });
  assert.ok(order2, 'setelah reject, subject boleh order lagi');
});

test('cancel oleh pelanggan → bebas order lagi; listOrders filter status', () => {
  const order = billing.createOrder({
    subjectType: 'group', subjectId: 'g-b8@g.us', planId: 'group_monthly', type: 'new',
  });
  assert.equal(billing.cancelOrder(order.id, 'g-b8@g.us').status, 'cancelled');
  assert.ok(
    billing.createOrder({ subjectType: 'group', subjectId: 'g-b8@g.us', planId: 'group_monthly', type: 'new' }),
  );

  const pending = billing.listOrders({ status: 'pending' });
  assert.ok(pending.every((o) => o.status === 'pending'));
});
