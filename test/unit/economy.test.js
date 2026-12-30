// Test pondasi ekonomi: exp/level, saldo, bonus limit, checkin, referral.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { importWithTestData } from '../helper.js';

const { users } = await importWithTestData(['src/lib/users.js']);

test('user baru: struktur default lengkap', () => {
  const u = users.createUser('a1@test');
  assert.equal(u.level, 1);
  assert.equal(u.exp, 0);
  assert.equal(u.balance, 0);
  assert.equal(u.limit, users.LIMIT_MAX);
  assert.equal(u.refCode, null);
  assert.equal(u.gameWins, 0);
});

test('naik level: kurva level*250 + reward saldo', () => {
  const id = 'a2@test';
  users.createUser(id);
  let up;
  // 250 exp = 50 command (EXP_PER_COMMAND 5) → level 2
  for (let i = 0; i < 50; i++) up = users.addExp(id, users.EXP_PER_COMMAND);
  assert.equal(up.leveledUp, true);
  assert.equal(up.level, 2);
  assert.equal(up.reward, users.LEVEL_UP_REWARD);
  assert.equal(users.getUser(id).balance, users.LEVEL_UP_REWARD);
});

test('saldo tidak pernah minus', () => {
  const id = 'a3@test';
  users.createUser(id);
  users.addBalance(id, 100);
  users.addBalance(id, -500);
  assert.equal(users.getUser(id).balance, 0);
});

test('bonus limit menambah limit berjalan, bukan limitMax', () => {
  const id = 'a4@test';
  users.createUser(id);
  const before = users.getUser(id).limit; // snapshot — objek sama dimutasi
  users.addLimitBonus(id, 5);
  const after = users.getUser(id);
  assert.equal(after.limit, before + 5);
  assert.equal(after.limitMax, users.LIMIT_MAX);
});

test('checkin: sekali sehari, streak & reward benar', () => {
  const id = 'a5@test';
  users.createUser(id);
  const first = users.doCheckin(id);
  assert.equal(first.ok, true);
  assert.equal(first.streak, 1);
  assert.equal(first.reward.balance, users.CHECKIN_BASE);

  const again = users.doCheckin(id);
  assert.equal(again.already, true);
  assert.equal(again.ok, false);
});

test('referral: kode unik, klaim dua arah, guard lengkap', () => {
  const referrer = 'b1@test';
  const claimer = 'b2@test';
  users.createUser(referrer);
  users.createUser(claimer);

  const code = users.refCodeFor(referrer);
  assert.match(code, /^SHIRO-[A-Z0-9]{4}$/);

  const claim = users.claimReferral(claimer, code);
  assert.equal(claim.ok, true);

  const r = users.getUser(referrer);
  const c = users.getUser(claimer);
  assert.equal(r.refCount, 1);
  assert.equal(r.balance, users.REF_REWARD_REFERRER.balance);
  assert.equal(c.refBy, referrer);
  assert.equal(c.balance, users.REF_REWARD_CLAIMER.balance);

  // Guard
  assert.equal(users.claimReferral(claimer, code).reason, 'claimed');
  assert.equal(users.claimReferral(claimer, 'SHIRO-ZZZZ').reason, 'not-found');
  assert.equal(users.claimReferral(claimer, 'x').reason, 'format');
  assert.equal(
    users.claimReferral(referrer, users.refCodeFor(referrer)).reason,
    'self',
  );
});

test('persistence: atomic write terbaca kembali dari disk', () => {
  users.addBalance('c1@test', 777);
  users.loadDB();
  assert.equal(users.getUser('c1@test').balance, 777);
});

test('toggleMention: flip dua arah & persist', () => {
  assert.equal(users.toggleMention('u-mention@test'), true);
  assert.equal(users.getUser('u-mention@test').mentionOff, true);
  users.loadDB();
  assert.equal(users.getUser('u-mention@test').mentionOff, true);
  assert.equal(users.toggleMention('u-mention@test'), false);
  assert.equal(users.getUser('u-mention@test').mentionOff, false);
});
