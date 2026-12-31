// Test Full Control Group Pro — trial 7 hari (batas 3 grup/pengguna),
// mode mute member fail-closed, fullControl entitlement.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { importWithTestData } from '../helper.js';

const { 'subscription-plan': plan, subscription, groups, billing } = await importWithTestData([
  'src/lib/subscription-plan.js',
  'src/lib/subscription.js',
  'src/lib/groups.js',
  'src/lib/billing.js',
]);

const DAY = 86_400_000;

test('katalog: group_trial valid 7 hari gratis; group_monthly punya fullControl', () => {
  for (const p of plan.listPlans()) {
    assert.equal(plan.validatePlan(p).ok, true, `${p.id}: ${plan.validatePlan(p).errors}`);
  }
  const trial = plan.getPlan('group_trial');
  assert.equal(trial.durationDays, 7);
  assert.equal(trial.price, 0);
  assert.equal(trial.trial, true);
  assert.equal(plan.getPlan('group_monthly').entitlements.fullControl, true);
});

test('klaim trial grup: aktif 7 hari, fullControl jalan, tercatat claimedBy', () => {
  const hasil = subscription.claimGroupTrial({
    subjectType: 'group', subjectId: 'g-fc1@g.us', actorId: 'admin1@s.whatsapp.net',
  });
  assert.equal(hasil.ok, true);
  assert.equal(hasil.sub.expiresAt - hasil.sub.startsAt, 7 * DAY);
  assert.equal(hasil.sub.claimedBy, 'admin1@s.whatsapp.net');

  const ent = subscription.getEntitlements('g-fc1@g.us');
  assert.equal(ent.fullControl, true);
  assert.equal(ent.groupPremium, true);
});

test('anti-farming: grup yang sudah aktif/pernah → ditolak', () => {
  assert.equal(
    subscription.claimGroupTrial({ subjectType: 'group', subjectId: 'g-fc1@g.us', actorId: 'admin2@s.whatsapp.net' }).reason,
    'aktif',
  );
  subscription.getEntitlements('g-fc1@g.us', Date.now() + 10 * DAY); // expired
  assert.equal(
    subscription.claimGroupTrial({ subjectType: 'group', subjectId: 'g-fc1@g.us', actorId: 'admin1@s.whatsapp.net' }).reason,
    'pernah',
  );
});

test('batas 3 grup per pengguna: ke-4 ditolak dengan reason cap', () => {
  const actor = 'raja-trial@s.whatsapp.net';
  for (let i = 1; i <= 3; i++) {
    const hasil = subscription.claimGroupTrial({
      subjectType: 'group', subjectId: `g-cap${i}@g.us`, actorId: actor,
    });
    assert.equal(hasil.ok, true, `klaim ke-${i}`);
  }
  const keempat = subscription.claimGroupTrial({
    subjectType: 'group', subjectId: 'g-cap4@g.us', actorId: actor,
  });
  assert.equal(keempat.ok, false);
  assert.equal(keempat.reason, 'cap');
  // pengguna lain masih bisa klaim grup baru
  assert.ok(subscription.claimGroupTrial({
    subjectType: 'group', subjectId: 'g-cap4@g.us', actorId: 'orang-lain@s.whatsapp.net',
  }).ok);
});

test('mode mute: efektif hanya selama grup premium (fail-closed)', () => {
  // default all; setting 'admin' tanpa premium → tetap all
  assert.equal(groups.setBotMode('g-mode@g.us', 'admin'), 'admin');
  assert.equal(groups.effectiveBotMode('g-mode@g.us'), 'all');

  // Group Pro aktif → mode admin efektif
  const sub = subscription.createSubscription({
    subjectType: 'group', subjectId: 'g-mode@g.us', planId: 'group_monthly',
  });
  subscription.activateSubscription(sub.id);
  assert.equal(groups.effectiveBotMode('g-mode@g.us'), 'admin');

  // langganan hangus (grace lewat) → otomatis kembali all
  subscription.getEntitlements('g-mode@g.us', Date.now() + 40 * DAY);
  assert.equal(groups.effectiveBotMode('g-mode@g.us'), 'all');
  // setting tersimpan — perpanjang → mode langsung efektif lagi
  subscription.renewSubscription(sub.id);
  assert.equal(groups.effectiveBotMode('g-mode@g.us'), 'admin');
});

test('setBotMode: input liar ditolak, nilai lama dipertahankan', () => {
  assert.equal(groups.setBotMode('g-mode@g.us', 'hacked'), 'admin');
  assert.equal(groups.setBotMode('g-mode2@g.us', 'admin'), 'admin');
  assert.equal(groups.setBotMode('g-mode2@g.us', undefined), 'admin');
});

test('group pro include premium untuk akun pembeli (user-level)', () => {
  const pembeli = 'pembeli@s.whatsapp.net';

  // Beli Group Pro via order — buyer tercatat di order, grant saat approve
  const order = billing.createOrder({
    subjectType: 'group', subjectId: 'g-buyer@g.us', planId: 'group_monthly',
    type: 'new', boughtBy: pembeli,
  });
  assert.equal(order.boughtBy, pembeli);
  billing.approveOrder(order.id, 'owner@s.whatsapp.net');
  assert.equal(subscription.hasEntitlement(pembeli, 'premiumFeatures'), true);

  // Expiry premium akun = expiry langganan grupnya
  const grup = subscription.getActiveSubscription('g-buyer@g.us');
  const akun = subscription.getActiveSubscription(pembeli);
  assert.equal(akun.expiresAt, grup.expiresAt);

  // Grup hangus → premium akun ikut habis (expiry sama, lewat di hari 70)
  subscription.getEntitlements('g-buyer@g.us', Date.now() + 70 * DAY);
  subscription.getEntitlements(pembeli, Date.now() + 70 * DAY);
  assert.equal(subscription.hasEntitlement(pembeli, 'premiumFeatures'), false);
});

test('trial group pro: penklaim dapat premium akun 7 hari', () => {
  const klaimer = 'klaimer@s.whatsapp.net';
  const hasil = subscription.claimGroupTrial({
    subjectType: 'group', subjectId: 'g-buyer2@g.us', actorId: klaimer,
  });
  assert.equal(hasil.ok, true);
  assert.equal(subscription.hasEntitlement(klaimer, 'premiumFeatures'), true);
  const akun = subscription.getActiveSubscription(klaimer);
  assert.equal(akun.expiresAt, hasil.sub.expiresAt);
});

test('pembeli yang sudah premium sendiri tidak ditimpa grant-nya', () => {
  const sendiri = subscription.activateLegacy({
    subjectType: 'user', subjectId: 'own-prem@s.whatsapp.net',
    planId: 'individual_monthly', days: 30,
  });
  const order = billing.createOrder({
    subjectType: 'group', subjectId: 'g-own@g.us', planId: 'group_monthly',
    type: 'new', boughtBy: 'own-prem@s.whatsapp.net',
  });
  billing.approveOrder(order.id, 'owner@s.whatsapp.net');
  const akun = subscription.getActiveSubscription('own-prem@s.whatsapp.net');
  assert.equal(akun.id, sendiri.id); // premium pribadinya yang tetap berlaku
});
