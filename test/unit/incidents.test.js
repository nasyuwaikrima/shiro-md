// Test incident log — jejak audit aksi keamanan.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { importWithTestData } from '../helper.js';

const { incidents, bans } = await importWithTestData([
  'src/lib/incidents.js',
  'src/lib/bans.js',
]);

test('recordIncident: tersimpan dengan id unik, list terbaru dulu', () => {
  const a = incidents.recordIncident({
    type: 'antilink', chat: 'g1@g.us', actor: 'a@s', target: 't@s', detail: 'x',
  });
  const b = incidents.recordIncident({ type: 'ban', actor: 'o@s', target: 't@s', detail: 'permanen' });
  assert.ok(a && b && a !== b);

  const list = incidents.listIncidents(2);
  assert.equal(list[0].id, b); // terbaru dulu
  assert.equal(list[1].id, a);
  assert.equal(list[1].type, 'antilink');
  assert.equal(incidents.countIncidents(), 2);
});

test('recordIncident: tanpa type → null (dibuang)', () => {
  assert.equal(incidents.recordIncident({}), null);
});

test('cap FIFO 500: entri terlama dibuang, terbaru utuh', () => {
  for (let i = 0; i <= 500; i++) {
    incidents.recordIncident({
      type: 'tes', chat: 'c', actor: 'a', target: 't', detail: String(i),
    });
  }
  assert.equal(incidents.countIncidents(), 500);
  assert.equal(incidents.listIncidents(1)[0].detail, '500');
});

test('ban/unban lewat bans.js otomatis tercatat sebagai insiden', () => {
  bans.banUser('628100000777', { reason: 'spam', by: '628999' });
  bans.unbanUser('628100000777');

  const list = incidents.listIncidents(4);
  const tipe = list.map((i) => i.type);
  assert.ok(tipe.includes('ban') && tipe.includes('unban'));

  const unban = list.find((i) => i.type === 'unban');
  assert.equal(unban.target, '628100000777@s.whatsapp.net');
  const ban = list.find((i) => i.type === 'ban');
  assert.equal(ban.actor, '628999@s.whatsapp.net');
  assert.equal(ban.detail, 'permanen');
});

test('countByIncident: filter type + chat + target untuk eskalasi', () => {
  incidents.recordIncident({ type: 'antilink', chat: 'ga@g.us', target: 'u1@s', detail: '' });
  incidents.recordIncident({ type: 'antilink', chat: 'ga@g.us', target: 'u1@s', detail: '' });
  incidents.recordIncident({ type: 'antilink', chat: 'gb@g.us', target: 'u1@s', detail: '' });
  incidents.recordIncident({ type: 'ban', chat: 'ga@g.us', target: 'u1@s', detail: '' });

  // pelanggar sama di chat sama → 2 (dasar keputusan kick otomatis)
  assert.equal(incidents.countByIncident('antilink', { chat: 'ga@g.us', target: 'u1@s' }), 2);
  // tanpa filter chat → lintas grup ikut dihitung
  assert.equal(incidents.countByIncident('antilink', { target: 'u1@s' }), 3);
  // type berbeda tidak tercampur
  assert.equal(incidents.countByIncident('ban', { target: 'u1@s' }), 1);
  assert.equal(incidents.countByIncident('antilink', { chat: 'ga@g.us', target: 'lain@s' }), 0);
});

test('incidentStats: rincian per type dalam window, now bisa disuntik', () => {
  incidents.recordIncident({ type: 'antilink', chat: 'c', target: 't', detail: '' });
  incidents.recordIncident({ type: 'ban', chat: 'c', target: 't', detail: '' });

  const kini = Date.now();
  const stats = incidents.incidentStats(24, kini);
  assert.equal(stats.total >= 2, true);
  assert.ok(stats.per24.antilink >= 1);
  assert.ok(stats.per24.ban >= 1);

  // now dimajukan 25 jam → semua insiden lama keluar window
  const maju = incidents.incidentStats(24, kini + 25 * 3600_000);
  assert.equal(maju.dalamWindow, 0);
  assert.equal(maju.total, stats.total); // total tetap, window saja bergeser
});
