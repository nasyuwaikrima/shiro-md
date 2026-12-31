// Test Automation Phase 6 — pengumuman terjadwal, lockdown otomatis.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { importWithTestData } from '../helper.js';

const { automation } = await importWithTestData(['src/lib/automation.js']);

test('announce sekali: jatuh tempo sekali lalu hilang', () => {
  const now = 1_700_000_000_000;
  const rec = automation.scheduleAnnouncement({
    chat: 'g-a@g.us', text: 'Rapat jam 20.00', durationMs: 60_000, now,
  });
  assert.ok(rec.id);
  assert.equal(automation.listAnnouncements('g-a@g.us').length, 1);
  assert.equal(automation.runDue(now + 30_000).announcements.length, 0);
  const due = automation.runDue(now + 60_000);
  assert.equal(due.announcements.length, 1);
  assert.equal(due.announcements[0].text, 'Rapat jam 20.00');
  assert.equal(automation.listAnnouncements('g-a@g.us').length, 0);
});

test('announce berulang: dijadwalkan maju, tidak dobel walau telat', () => {
  const now = 1_700_000_000_000;
  automation.scheduleAnnouncement({
    chat: 'g-b@g.us', text: 'Promo', durationMs: 60_000, intervalMs: 60_000, now,
  });
  const due = automation.runDue(now + 60_000 * 5 + 500);
  assert.equal(due.announcements.length, 1);
  const list = automation.listAnnouncements('g-b@g.us');
  assert.equal(list.length, 1);
  assert.equal(list[0].nextAt, now + 60_000 * 6); // maju ke jadwal berikutnya
});

test('cancel & isolasi per chat', () => {
  const now = 1_700_000_000_000;
  const rec = automation.scheduleAnnouncement({
    chat: 'g-c@g.us', text: 'Halo', durationMs: 60_000, now,
  });
  assert.equal(automation.listAnnouncements('g-lain@g.us').length, 0);
  assert.equal(automation.cancelAnnouncement('g-lain@g.us', rec.id), false);
  assert.equal(automation.cancelAnnouncement('g-c@g.us', rec.id), true);
  assert.equal(automation.cancelAnnouncement('g-c@g.us', rec.id), false);
});

test('lockdown: aktif sampai durasi habis lalu masuk daftar unlock', () => {
  const now = 1_700_000_000_000;
  const rec = automation.startLockdown('g-d@g.us', 120_000, { by: 'admin@s.whatsapp.net', now });
  assert.equal(rec.until, now + 120_000);
  assert.ok(automation.getLockdown('g-d@g.us'));
  assert.equal(automation.runDue(now + 60_000).unlocks.length, 0);
  assert.deepEqual(automation.runDue(now + 120_000).unlocks, ['g-d@g.us']);
  assert.equal(automation.getLockdown('g-d@g.us'), null);

  automation.startLockdown('g-e@g.us', 60_000, { now });
  assert.ok(automation.endLockdown('g-e@g.us'));
  assert.equal(automation.endLockdown('g-e@g.us'), null);
});
