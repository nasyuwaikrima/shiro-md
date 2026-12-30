// Test ban (permanen + berbasis waktu) dan tier grup (free/premium).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { importWithTestData } from '../helper.js';

const { bans, groups } = await importWithTestData([
  'src/lib/bans.js',
  'src/lib/groups.js',
]);

test('parseDuration: semua bentuk wajar', () => {
  assert.equal(bans.parseDuration('30m'), 30 * 60_000);
  assert.equal(bans.parseDuration('2h'), 2 * 3_600_000);
  assert.equal(bans.parseDuration('7d'), 7 * 86_400_000);
  assert.equal(bans.parseDuration('5j'), 5 * 3_600_000); // j = jam (ID)
  assert.equal(bans.parseDuration('permanen'), null);
  assert.equal(bans.parseDuration('perm'), null);
  assert.equal(bans.parseDuration('abc'), undefined);
  assert.equal(bans.parseDuration(''), undefined);
});

test('ban permanen → sisa "permanen"', () => {
  bans.banUser('628100000001', { reason: 'spam', by: '628999' });
  const b = bans.getBan('628100000001');
  assert.equal(b.until, null);
  assert.equal(bans.sisaWaktu(b.until), 'permanen');
  assert.equal(b.reason, 'spam');
});

test('ban berbasis waktu → kadaluarsa otomatis (lazy)', async () => {
  bans.banUser('628100000002', { durationMs: 80, reason: 'tes' });
  assert.ok(bans.getBan('628100000002'));
  await new Promise((r) => setTimeout(r, 120));
  assert.equal(bans.getBan('628100000002'), null);
});

test('unban: ada & tidak ada', () => {
  bans.banUser('628100000003', {});
  assert.equal(bans.unbanUser('628100000003'), true);
  assert.equal(bans.unbanUser('628100000003'), false);
});

test('sisaWaktu: format jam+menit', () => {
  const until = Date.now() + 90 * 60_000;
  assert.equal(bans.sisaWaktu(until), '1j 30m');
});

test('cooldown notifikasi: kedua langsung ditolak', () => {
  assert.equal(bans.bolehNotifikasi('628100000004'), true);
  assert.equal(bans.bolehNotifikasi('628100000004'), false);
});

// ---- Grup ----

test('grup auto-create tier free', () => {
  const g = groups.getGroup('gc1@g.us');
  assert.equal(g.tier, 'free');
  assert.equal(g.antilink, false);
  assert.equal(g.customWelcome, null);
});

test('premium permanen & sewa kedaluwarsa otomatis', async () => {
  groups.setGroupPremium('gc2@g.us', null);
  assert.equal(groups.isPremiumGroup('gc2@g.us'), true);

  groups.setGroupPremium('gc3@g.us', 80);
  assert.equal(groups.isPremiumGroup('gc3@g.us'), true);
  await new Promise((r) => setTimeout(r, 120));
  assert.equal(groups.isPremiumGroup('gc3@g.us'), false);
});

test('unset premium, antilink & welcome custom tersimpan', () => {
  groups.setGroupPremium('gc4@g.us', null);
  assert.equal(groups.unsetGroupPremium('gc4@g.us'), true);
  assert.equal(groups.isPremiumGroup('gc4@g.us'), false);

  groups.setAntilink('gc1@g.us', true);
  assert.equal(groups.getGroup('gc1@g.us').antilink, true);

  groups.setCustomWelcome('gc1@g.us', 'Hai {user} di {grup}');
  assert.equal(groups.getGroup('gc1@g.us').customWelcome, 'Hai {user} di {grup}');
  assert.equal(groups.setCustomWelcome('gc1@g.us', null), null);

  groups.setCustomGoodbye('gc1@g.us', 'Dadah {user}');
  assert.equal(groups.getGroup('gc1@g.us').customGoodbye, 'Dadah {user}');
  assert.equal(groups.setCustomGoodbye('gc1@g.us', null), null);

  groups.setQuiet('gc1@g.us', 22, 6);
  assert.equal(groups.getGroup('gc1@g.us').quietStart, 22);
  assert.equal(groups.getGroup('gc1@g.us').quietEnd, 6);
  groups.setQuiet('gc1@g.us', null, null);
  assert.equal(groups.getGroup('gc1@g.us').quietStart, null);
});
