// Test Analytics Lanjutan (M10) — agregat harian, retensi 90 hari,
// privasi (tanpa isi/identitas), pembanding periode, insiden hook.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { importWithTestData } from '../helper.js';

const {
  'analytics-store': store,
  incidents,
  analytics,
} = await importWithTestData([
  'src/lib/analytics-store.js',
  'src/lib/incidents.js',
  'src/lib/analytics.js',
]);

const DAY = 86_400_000;
const NOW = Date.UTC(2026, 11, 31, 10, 0, 0); // 17:00 WIB

test('pencatatan agregat: pesan, command, join/leave, jam WIB, isolasi chat', () => {
  const chat = 'g-anak1@g.us';
  const other = 'g-anak-lain@g.us';
  store.recordMessage(chat, { now: NOW });
  store.recordMessage(chat, { now: NOW });
  store.recordMessage(chat, { now: NOW });
  store.recordMessage(other, { now: NOW });
  assert.equal(store.recordCommand(chat, { now: NOW }), true);
  store.recordMembership(chat, 'join', { count: 2, now: NOW });
  store.recordMembership(chat, 'leave', { now: NOW });
  store.recordIncidentMetric(chat, 'antilink', { now: NOW });
  store.recordIncidentMetric(chat, 'antilink', { now: NOW });
  store.recordIncidentMetric(chat, 'warn', { now: NOW });

  // non-grup diabaikan (privasi: DM tidak masuk agregat grup)
  assert.equal(store.recordMessage('628123@s.whatsapp.net', { now: NOW }), false);
  assert.equal(store.recordIncidentMetric('628123@s.whatsapp.net', 'x', { now: NOW }), false);

  const s = store.analyticsSummary(chat, { days: 7, now: NOW });
  assert.equal(s.trackingSince, '2026-12-31');
  assert.equal(s.messages, 3);
  assert.equal(s.commands, 1);
  assert.equal(s.joins, 2);
  assert.equal(s.leaves, 1);
  assert.equal(s.netMembers, 1);
  assert.equal(s.incidents, 3);
  assert.deepEqual(s.byType, { antilink: 2, warn: 1 });
  assert.equal(s.activeDays, 1);
  assert.equal(s.hours['17'], 3);
  assert.equal(s.previous, null); // belum ada pembanding

  // isolasi chat lain
  const o = store.analyticsSummary(other, { days: 7, now: NOW });
  assert.equal(o.messages, 1);
  assert.equal(o.incidents, 0);

  // non-grup tidak punya data
  assert.equal(store.analyticsSummary('628123@s.whatsapp.net', { now: NOW }).trackingSince, null);
});

test('dailySeries: hanya sejak pencatatan, hari kosong di dalam rentang = nol, bukan dikarang', () => {
  const chat = 'g-anak-series@g.us';
  store.recordMessage(chat, { now: NOW });
  store.recordMembership(chat, 'join', { now: NOW - DAY });

  const res = store.dailySeries(chat, { days: 7, now: NOW });
  assert.equal(res.trackingSince, '2026-12-30');
  assert.equal(res.series.length, 2);
  assert.equal(res.series[0].date, '2026-12-30');
  assert.equal(res.series[0].joins, 1);
  assert.equal(res.series[0].messages, 0);
  assert.equal(res.series[1].date, '2026-12-31');
  assert.equal(res.series[1].messages, 1);

  // window lebih pendek dari trackingSince tidak menyertakan hari sebelum ada data
  const pendek = store.dailySeries(chat, { days: 1, now: NOW });
  assert.deepEqual(pendek.series.map((d) => d.date), ['2026-12-31']);

  // chat tanpa data → series kosong
  assert.deepEqual(store.dailySeries('g-kosong@g.us', { now: NOW }).series, []);
});

test('pembanding periode: null bila belum tercakup penuh, dihitung bila sudah', () => {
  const chat = 'g-anak-prev@g.us';
  store.recordMessage(chat, { now: NOW, count: 1 });
  const onlyToday = store.analyticsSummary(chat, { days: 7, now: NOW });
  assert.equal(onlyToday.previous, null);

  const full = 'g-anak-prev2@g.us';
  // current: 25–31 Des; previous: 18–24 Des; rekam awal 18 Des agar cakupan penuh
  store.recordMessage(full, { now: NOW - 13 * DAY }); // 18 Des
  store.recordMessage(full, { now: NOW - 6 * DAY }); // 25 Des (current)
  store.recordMessage(full, { now: NOW }); // 31 Des (current)
  const s = store.analyticsSummary(full, { days: 7, now: NOW });
  assert.equal(s.messages, 2);
  assert.ok(s.previous);
  assert.equal(s.previous.messages, 1);

  const ov = analytics.analyticsOverview(full, { days: 7, now: NOW });
  assert.equal(ov.deltas.messages, 100);
  assert.equal(ov.ratePer100, 0);
});

test('insiden otomatis terhitung ke agregat tanpa membocorkan detail ke analytics.json', () => {
  const chat = 'g-anak-inc@g.us';
  incidents.recordIncident({
    type: 'antilink',
    chat,
    actor: 'rahasia-actor@s.whatsapp.net',
    target: 'rahasia-target@s.whatsapp.net',
    detail: 'isi pesan rahasia link',
    now: NOW,
  });
  const s = store.analyticsSummary(chat, { now: NOW });
  assert.equal(s.incidents, 1);
  assert.equal(s.byType.antilink, 1);

  const raw = readFileSync(
    join(String(process.env.SHIRO_DATA_DIR), 'analytics.json'),
    'utf8',
  );
  assert.equal(raw.includes('rahasia'), false);
  assert.equal(raw.includes('@s.whatsapp.net'), false);
  assert.ok(raw.includes('antilink'));
});

test('sweep retensi 90 hari: buang bucket lama, pertahankan batas retensi', () => {
  const chat = 'g-anak-sweep@g.us';
  // cutoff untuk NOW = hari ke-89 ke belakang
  const hariIni = Date.UTC(2026, 11, 31, 10);
  store.recordMessage(chat, { now: hariIni - 100 * DAY });
  store.recordMessage(chat, { now: hariIni - 89 * DAY });
  store.recordMessage(chat, { now: hariIni });

  assert.equal(store.sweepAnalytics(hariIni), true);
  assert.equal(store.sweepAnalytics(hariIni), false);

  const s = store.analyticsSummary(chat, { days: 90, now: hariIni });
  assert.equal(s.messages, 2); // hari -100 terhapus, -89 & 0 tersisa
  const oldKey = store.analyticsDayKey(hariIni - 100 * DAY);
  const raw = JSON.parse(readFileSync(join(String(process.env.SHIRO_DATA_DIR), 'analytics.json'), 'utf8'));
  assert.equal(Boolean(raw.days?.[oldKey]), false);
  assert.equal(store.ANALYTICS_RETENTION_DAYS, 90);
});

test('peakHours & ratePer100 di analyticsOverview', () => {
  const chat = 'g-anak-peak@g.us';
  const jam20 = Date.UTC(2026, 11, 31, 13); // 20:00 WIB
  const jam21 = Date.UTC(2026, 11, 31, 14); // 21:00 WIB
  store.recordMessage(chat, { now: jam20 });
  store.recordMessage(chat, { now: jam20 });
  store.recordMessage(chat, { now: jam21 });
  store.recordIncidentMetric(chat, 'antispam', { now: jam21 });
  const ov = analytics.analyticsOverview(chat, { days: 1, now: jam21 });
  assert.equal(ov.messages, 3);
  assert.equal(ov.incidents, 1);
  assert.equal(ov.moderationIncidents, 1);
  assert.equal(ov.ratePer100, 33.33);
  assert.deepEqual(ov.peakHours.map((h) => h.hour), [20, 21]);
  assert.equal(ov.retentionDays, 90);
});
