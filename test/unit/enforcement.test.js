// Test M3 enforcement — subscription jadi lapisan gate premium & kuota,
// jalur legacy (users.premium / tier groups.json) tetap bekerja.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { importWithTestData } from '../helper.js';

const { users, groups, subscription } = await importWithTestData([
  'src/lib/users.js',
  'src/lib/groups.js',
  'src/lib/subscription.js',
]);

const DAY = 86_400_000;

function aktifkan(subjectType, subjectId, planId) {
  const sub = subscription.createSubscription({ subjectType, subjectId, planId });
  return subscription.activateSubscription(sub.id);
}

test('kuota paket: limit habis → top-up langsung dari dailyLimit', () => {
  let ok = true;
  for (let i = 0; i < 20; i++) ok = users.kurangiLimit('ku1@test');
  assert.equal(ok, true);
  assert.equal(users.kurangiLimit('ku1@test'), false); // limit default 20 habis

  aktifkan('user', 'ku1@test', 'individual_monthly');
  assert.equal(users.kurangiLimit('ku1@test'), true); // top-up 100 tanpa nunggu reset
});

test('reset harian: dasar = max(limitMax, dailyLimit); tanpa paket = legacy', () => {
  const u = users.createUser('ku2@test');
  u.limitMax = 20;
  u.limitResetAt = Date.now() - 1000;
  users.getUser('ku2@test');
  assert.equal(u.limit, 20); // belum langganan → perilaku lama utuh

  aktifkan('user', 'ku2@test', 'individual_monthly');
  u.limitResetAt = Date.now() - 1000;
  users.getUser('ku2@test');
  assert.equal(u.limit, 100); // kuota paket mengangkat dasar reset
});

test('langganan user expired → kuota kembali legacy (fail-closed)', () => {
  const sub = aktifkan('user', 'ku3@test', 'individual_monthly');
  assert.equal(users.kurangiLimit('ku3@test'), true);

  subscription.getEntitlements('ku3@test', sub.startsAt + 40 * DAY); // picu lazy expire
  const u = users.getUser('ku3@test');
  u.limit = 0;
  users.saveDB();
  assert.equal(users.kurangiLimit('ku3@test'), false);
});

test('premium grup via langganan: tier legacy tetap free, gate terbuka', () => {
  assert.equal(groups.isPremiumGroup('g1@g.us'), false);

  aktifkan('group', 'g1@g.us', 'group_monthly');
  assert.equal(groups.isPremiumGroup('g1@g.us'), true);
  assert.equal(groups.getGroup('g1@g.us').tier, 'free'); // tier tak tersentuh
});

test('legacy tetap bekerja: sewa aktif → true; hangus → downgrade ke free', () => {
  groups.setGroupPremium('g2@g.us', 60_000);
  assert.equal(groups.isPremiumGroup('g2@g.us'), true);

  groups.setGroupPremium('g3@g.us', -1000);
  assert.equal(groups.isPremiumGroup('g3@g.us'), false);
  assert.equal(groups.getGroup('g3@g.us').tier, 'free');
});

test('legacy hangus tapi punya langganan → premium efektif tetap jalan', () => {
  groups.setGroupPremium('g4@g.us', -1000);
  aktifkan('group', 'g4@g.us', 'group_monthly');
  assert.equal(groups.isPremiumGroup('g4@g.us'), true);
});

test('langganan grup expired → gate tertutup (fail-closed)', () => {
  const sub = aktifkan('group', 'g5@g.us', 'group_monthly');
  assert.equal(groups.isPremiumGroup('g5@g.us'), true);

  subscription.getEntitlements('g5@g.us', sub.startsAt + 40 * DAY);
  assert.equal(groups.isPremiumGroup('g5@g.us'), false);
});
