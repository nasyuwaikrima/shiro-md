// Test Group Health Score (M13) — skor 0-100 dari 4 faktor terbobot,
// level, saran, dan kejujuran data (null bila belum ada tercatat).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { importWithTestData } from '../helper.js';

const {
  subscription,
  groups,
  guardian,
  incidents,
  'analytics-store': store,
  analytics,
} = await importWithTestData([
  'src/lib/subscription-plan.js',
  'src/lib/subscription.js',
  'src/lib/groups.js',
  'src/lib/guardian.js',
  'src/lib/incidents.js',
  'src/lib/analytics-store.js',
  'src/lib/analytics.js',
]);

const NOW = Date.UTC(2026, 11, 31, 10, 0, 0);

function aktifkan(chat) {
  const sub = subscription.createSubscription({
    subjectType: 'group',
    subjectId: chat,
    planId: 'group_monthly',
  });
  subscription.activateSubscription(sub.id);
}

test('healthScore: grup tanpa data → null, tidak mengarang', () => {
  const h = analytics.healthScore('g-h-sepi@g.us', { now: NOW });
  assert.equal(h.score, null);
  assert.equal(h.level, null);
  assert.deepEqual(h.factors, {});
});

test('healthScore: proteksi lengkap + sepi insiden + member stabil → sehat', () => {
  const chat = 'g-h-sehat@g.us';
  aktifkan(chat);
  groups.setAntilink(chat, true);
  groups.setAntispam(chat, true);
  groups.setAntiflood(chat, true);
  groups.setMediaControl(chat, 'image', 'admin');
  groups.setSmartModeration(chat, { enabled: true });

  // 50 pesan, 9 join / 1 keluar, 1 insiden → rate 2/100 pesan
  for (let i = 0; i < 50; i++) store.recordMessage(chat, { now: NOW });
  store.recordMembership(chat, 'join', { count: 9, now: NOW });
  store.recordMembership(chat, 'leave', { count: 1, now: NOW });
  incidents.recordIncident({ type: 'antilink', chat, target: 'x@s.whatsapp.net', now: NOW });

  const h = analytics.healthScore(chat, { now: NOW });
  assert.equal(h.factors.proteksi.score, 100);
  assert.match(h.factors.proteksi.detail, /5\/5/);
  assert.equal(h.factors.stabilitas.score, 90); // net +8 dari total 10
  assert.equal(h.factors.moderasi.score, 80); // 100 - 2*10
  assert.equal(h.factors.risiko.score, 100); // insiden tanpa warning menumpuk
  assert.ok(h.score >= 75, `skor sehat: ${h.score}`);
  assert.equal(h.level, 'sehat');
  assert.deepEqual(analytics.healthSuggestions(h.factors), []);
});

test('healthScore: tanpa proteksi + insiden tinggi + member kabur + warn menumpuk → kritis', () => {
  const chat = 'g-h-kritis@g.us';
  aktifkan(chat);
  // proteksi sengaja OFF semua

  for (let i = 0; i < 10; i++) store.recordMessage(chat, { now: NOW });
  store.recordMembership(chat, 'leave', { count: 6, now: NOW });
  store.recordMembership(chat, 'join', { count: 1, now: NOW });
  // 10 insiden moderasi / 10 pesan → rate 100 → skor moderasi 0
  for (let i = 0; i < 10; i++) {
    incidents.recordIncident({ type: 'antispam', chat, target: 'nakal@s.whatsapp.net', now: NOW });
  }
  // 2 member dengan warning >= 3 → risiko 100 - 2*20 = 60
  for (let i = 0; i < 4; i++) {
    guardian.addWarning(chat, 'nakal@s.whatsapp.net', { by: 'guardian', reason: 'spam', now: NOW });
  }
  for (let i = 0; i < 3; i++) {
    guardian.addWarning(chat, 'nakal2@s.whatsapp.net', { by: 'guardian', reason: 'link', now: NOW });
  }

  const h = analytics.healthScore(chat, { now: NOW });
  assert.equal(h.factors.proteksi.score, 0);
  assert.ok(h.factors.stabilitas.score < 20);
  assert.equal(h.factors.moderasi.score, 0);
  assert.equal(h.factors.risiko.score, 60);
  assert.ok(h.score < 50, `skor kritis: ${h.score}`);
  assert.equal(h.level, 'kritis');

  const saran = analytics.healthSuggestions(h.factors);
  assert.ok(saran.length >= 3);
  // terburuk dulu
  assert.match(saran[0], /skor 0\)/);
  assert.ok(saran.some((s) => /policy apply|antilink/i.test(s)));
});

test('healthScore: level perlu perhatian di antara 50-74', () => {
  const chat = 'g-h-mid@g.us';
  aktifkan(chat);
  groups.setAntilink(chat, true); // 1/5 proteksi → 20

  for (let i = 0; i < 20; i++) store.recordMessage(chat, { now: NOW });
  // insiden sedang: 4/20 pesan → rate 20 → moderasi 0? 100-200 <0 → 0. Pakai 1 insiden → rate 5 → 50
  incidents.recordIncident({ type: 'antilink', chat, target: 'y@s.whatsapp.net', now: NOW });

  const h = analytics.healthScore(chat, { now: NOW });
  // proteksi 20*0.3=6; stabilitas 100*0.25=25; moderasi 50*0.25=12.5; risiko 100*0.2=20 → ~63
  assert.ok(h.score >= 50 && h.score < 75, `skor mid: ${h.score}`);
  assert.equal(h.level, 'perlu perhatian');
});

test('healthScore: window days dihormati + active flag', () => {
  const chat = 'g-h-win@g.us';
  aktifkan(chat);
  store.recordMessage(chat, { now: NOW - 30 * 86_400_000 });
  const h = analytics.healthScore(chat, { days: 7, now: NOW });
  // catatan 30 hari lalu di luar window 7 hari → trackingSince ada tapi window kosong
  assert.ok(h.trackingSince);
  assert.equal(h.active, true);
  const h90 = analytics.healthScore(chat, { days: 90, now: NOW });
  assert.equal(h90.factors.stabilitas.detail, 'tanpa pergerakan member');
});
