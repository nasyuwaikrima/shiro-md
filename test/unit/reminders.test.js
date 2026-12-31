// Test M6 reminders — H-7/H-3/H-1 sekali per threshold, grace notice,
// pending/expired tidak diingatkan.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { importWithTestData } from '../helper.js';

const { 'subscription-plan': plan, subscription } = await importWithTestData([
  'src/lib/subscription-plan.js',
  'src/lib/subscription.js',
]);

const DAY = 86_400_000;

function aktifkan(subjectId) {
  const sub = subscription.createSubscription({
    subjectType: 'user', subjectId, planId: 'individual_monthly',
  });
  return subscription.activateSubscription(sub.id);
}

test('reminder H-7 → H-3 → H-1: sekali per threshold, tanpa duplikat', () => {
  const sub = aktifkan('r1@test');

  // sisa 6 hari → reminder pertama
  const now7 = sub.startsAt + 24 * DAY;
  let out = subscription.checkReminders(now7);
  assert.equal(out.length, 1);
  assert.equal(out[0][0], 'r1@test');
  assert.match(out[0][1], /6 hari/);
  assert.match(out[0][1], /\.renew /);

  // sweep ulang di waktu sama → tidak dikirim ulang
  assert.equal(subscription.checkReminders(now7).length, 0);

  // sisa 2 hari → threshold H-3
  const now3 = sub.startsAt + 28 * DAY;
  out = subscription.checkReminders(now3);
  assert.equal(out.length, 1);
  assert.match(out[0][1], /2 hari/);

  // sisa setengah hari → threshold H-1
  const now1 = sub.startsAt + 29.5 * DAY;
  out = subscription.checkReminders(now1);
  assert.equal(out.length, 1);
  assert.match(out[0][1], /1 hari/);

  // semua threshold sudah terpakai → hening
  assert.equal(subscription.checkReminders(now1 + 3600_000).length, 0);
});

test('grace notice: sekali saat masuk grace, bukan ulang tiap sweep', () => {
  const sub = aktifkan('r2@test');
  const expired = sub.startsAt + 31 * DAY;
  subscription.getEntitlements(sub.subjectId, expired); // lazy → grace

  const out = subscription.checkReminders(expired);
  assert.equal(out.length, 1);
  assert.match(out[0][1], /grace/i);
  assert.equal(subscription.checkReminders(expired).length, 0);
});

test('M15: subject dalam jam tenang → reminder ditunda, tidak ditandai terkirim', () => {
  const sub = aktifkan('r5@test');
  const now7 = sub.startsAt + 24 * DAY;

  // quiet → skip tanpa menandai notified
  const quiet = subscription.checkReminders(now7, {
    isQuiet: (id) => id === 'r5@test',
  });
  assert.equal(quiet.length, 0);

  // sweep berikutnya (quiet selesai) → reminder keluar normal
  const out = subscription.checkReminders(now7);
  assert.equal(out.length, 1);
  assert.equal(out[0][0], 'r5@test');

  // sudah ditandai → tidak dobel
  assert.equal(subscription.checkReminders(now7).length, 0);
});

test('pending & expired hening; sub lain tetap diingatkan', () => {
  subscription.createSubscription({
    subjectType: 'user', subjectId: 'r3@test', planId: 'individual_monthly',
  }); // pending — tidak diingatkan

  const sub = aktifkan('r4@test');
  const out = subscription.checkReminders(sub.startsAt + 25 * DAY);
  assert.equal(out.length, 1);
  assert.equal(out[0][0], 'r4@test'); // r3 tidak ikut
});
