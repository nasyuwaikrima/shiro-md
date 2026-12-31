// Test word filter — sanitasi daftar kata, pencocokan batas kata, dan
// integrasi guardian pipeline (violation → warning → insiden wordfilter).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { importWithTestData } from '../helper.js';

const { guardian, groups, subscription, incidents } = await importWithTestData([
  'src/lib/subscription-plan.js',
  'src/lib/subscription.js',
  'src/lib/groups.js',
  'src/lib/guardian.js',
  'src/lib/incidents.js',
]);

function aktifkanGrup(id, planId = 'group_monthly') {
  const sub = subscription.createSubscription({
    subjectType: 'group', subjectId: id, planId,
  });
  subscription.activateSubscription(sub.id);
}

const base = (chat, extra = {}) => ({
  chat,
  sender: 'pelanggar@s.whatsapp.net',
  target: 'pelanggar@s.whatsapp.net',
  isBotAdmin: true,
  text: 'halo',
  now: Date.now(),
  ...extra,
});

// ---- Sanitasi & pencocokan ----

test('sanitizeWordFilter: lowercase, dedup, cap panjang, input liar aman', () => {
  const hasil = groups.sanitizeWordFilter({
    enabled: true,
    words: ['Judi', ' judi ', '', 'slot', 'x'.repeat(80), null],
  });
  assert.equal(hasil.enabled, true);
  assert.deepEqual(hasil.words, ['judi', 'slot', 'x'.repeat(groups.WORDFILTER_MAX_LEN)]);

  assert.deepEqual(groups.sanitizeWordFilter(null), { enabled: false, words: [] });
  assert.deepEqual(groups.sanitizeWordFilter('bukan objek'), { enabled: false, words: [] });
  assert.deepEqual(groups.sanitizeWordFilter({ words: 'bukan array' }), { enabled: false, words: [] });
});

test('sanitizeWordFilter: cap jumlah kata', () => {
  const banyak = Array.from({ length: groups.WORDFILTER_MAX_WORDS + 20 }, (_, i) => `kata${i}`);
  const hasil = groups.sanitizeWordFilter({ words: banyak });
  assert.equal(hasil.words.length, groups.WORDFILTER_MAX_WORDS);
});

test('matchWord: batas kata — "pak" tidak kena "paket", case-insensitive', () => {
  assert.equal(groups.matchWord('beli paket murah', ['pak']), null);
  assert.equal(groups.matchWord('ayo PAK bersama', ['pak']), 'pak');
  assert.equal(groups.matchWord('(pak)', ['pak']), 'pak');
  assert.equal(groups.matchWord('judi online sekarang', ['judi online']), 'judi online');
  assert.equal(groups.matchWord('halo dunia', ['judi']), null);
  assert.equal(groups.matchWord('', ['judi']), null);
});

// ---- Set / get / backup ----

test('setWordFilter: merge sebagian + persist di groups.json', () => {
  const chat = 'g-wf-set@g.us';
  groups.setWordFilter(chat, { words: ['judi', 'slot'] });
  assert.deepEqual(groups.getWordFilter(chat), { enabled: false, words: ['judi', 'slot'] });

  groups.setWordFilter(chat, { enabled: true });
  assert.deepEqual(groups.getWordFilter(chat), { enabled: true, words: ['judi', 'slot'] });

  const backup = groups.exportGroupBackup(chat);
  assert.equal(backup.config.wordFilter.enabled, true);

  const chat2 = 'g-wf-restore@g.us';
  groups.importGroupBackup(chat2, backup);
  assert.deepEqual(groups.getWordFilter(chat2), { enabled: true, words: ['judi', 'slot'] });
});

// ---- Integrasi guardian ----

test('grup free: word filter tidak dieksekusi walau policy tersimpan', () => {
  const chat = 'g-wf-free@g.us';
  groups.setWordFilter(chat, { enabled: true, words: ['judi'] });
  assert.equal(guardian.guardianActive(chat), false);
  const hasil = guardian.evaluate(base(chat, { text: 'ayo main judi' }));
  assert.equal(hasil, null);
  assert.equal(guardian.warningCount(chat, 'pelanggar@s.whatsapp.net'), 0);
});

test('kata terlarang → violation wordfilter + warning + insiden', () => {
  const chat = 'g-wf-1@g.us';
  aktifkanGrup(chat);
  groups.setWordFilter(chat, { enabled: true, words: ['judi'] });

  const hasil = guardian.evaluate(base(chat, { text: 'channel judi terbaik' }));
  assert.ok(hasil);
  assert.equal(hasil.type, 'wordfilter');
  assert.match(hasil.reason, /judi/);
  assert.ok(['warn', 'mute', 'kick'].includes(hasil.action));
  assert.equal(guardian.warningCount(chat, 'pelanggar@s.whatsapp.net'), 1);

  const insiden = incidents.incidentsByChat(chat);
  assert.ok(insiden.some((i) => i.type === 'wordfilter'));
});

test('tanpa kata terlarang / filter OFF / admin → tidak ada tindakan', () => {
  const chat = 'g-wf-2@g.us';
  aktifkanGrup(chat);
  groups.setWordFilter(chat, { enabled: true, words: ['judi'] });

  assert.equal(guardian.evaluate(base(chat, { text: 'halo semua' })), null);
  assert.equal(guardian.evaluate(base(chat, { text: 'beli paket data' })), null);

  groups.setWordFilter(chat, { enabled: false });
  assert.equal(guardian.evaluate(base(chat, { text: 'ayo judi' })), null);

  groups.setWordFilter(chat, { enabled: true });
  assert.equal(
    guardian.evaluate(base(chat, { text: 'ayo judi', isAdmin: true })),
    null,
  );
  assert.equal(
    guardian.evaluate(base(chat, { text: 'ayo judi', isOwner: true })),
    null,
  );
});

test('eskalasi hukuman: pelanggaran berulang naik ke mute (pola guardian)', () => {
  const chat = 'g-wf-3@g.us';
  aktifkanGrup(chat);
  groups.setWordFilter(chat, { enabled: true, words: ['slot'] });
  groups.setPunishment(chat, { warn: 1, mute: 2, kick: 4 });

  let now = Date.now();
  const a = guardian.evaluate(base(chat, { text: 'slot gacor', now }));
  assert.equal(a.action, 'warn');
  now += 1000;
  const b = guardian.evaluate(base(chat, { text: 'slot gacor lagi', now }));
  assert.equal(b.action, 'mute');
});
