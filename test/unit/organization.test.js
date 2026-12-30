// Test modul organization — CRUD organisasi/workspace/grup, merge config,
// dan backward compatibility dengan data groups.json lama.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { importWithTestData } from '../helper.js';

const { organization, groups } = await importWithTestData([
  'src/lib/organization.js',
  'src/lib/groups.js',
]);

test('createOrganization: valid → owner ternormalisasi PN, input kosong ditolak', () => {
  const org = organization.createOrganization('Komunitas Shiro', '628111');
  assert.equal(org.nama, 'Komunitas Shiro');
  assert.equal(org.owner, '628111@s.whatsapp.net');
  assert.deepEqual(org.workspaces, {});

  assert.equal(organization.createOrganization('', '628111'), null);
  assert.equal(organization.createOrganization('X', ''), null);
});

test('loadOrganization: ada & tidak ada', () => {
  const org = organization.createOrganization('Org Kedua', '628222');
  assert.equal(organization.loadOrganization(org.id).nama, 'Org Kedua');
  assert.equal(organization.loadOrganization('org-tidakada'), null);
});

test('addWorkspace: valid, org tidak dikenal, input kosong', () => {
  const org = organization.createOrganization('Org WS', '628333');
  const ws = organization.addWorkspace(org.id, 'Divisi Event', '628444');
  assert.equal(ws.nama, 'Divisi Event');
  assert.equal(ws.admin, '628444@s.whatsapp.net');
  assert.deepEqual(ws.groups, {});

  assert.equal(organization.addWorkspace('org-tidakada', 'X', '628444'), null);
  assert.equal(organization.addWorkspace(org.id, '', '628444'), null);
});

test('addGroup: daftar, duplikat lintas workspace ditolak, ws tidak dikenal', () => {
  const org = organization.createOrganization('Org Grup', '628555');
  const ws = organization.addWorkspace(org.id, 'Regional', '628555');
  const gid = '1203630@g.us';

  const entry = organization.addGroup(ws.id, gid, 'Grup Regional A');
  assert.equal(entry.nama, 'Grup Regional A');
  assert.ok(entry.addedAt > 0);

  // satu grup hanya boleh di satu workspace — config jadi tidak ambigu
  const ws2 = organization.addWorkspace(org.id, 'Cabang', '628555');
  assert.equal(organization.addGroup(ws2.id, gid, 'dup'), null);
  assert.equal(organization.addGroup('ws-tidakada', '999@g.us', 'X'), null);
});

test('getGroupConfig: grup di luar organisasi → murni data groups.json', () => {
  groups.setAntilink('777@g.us', true);
  const cfg = organization.getGroupConfig('777@g.us');
  assert.equal(cfg.tier, 'free');
  assert.equal(cfg.antilink, true);
  assert.equal(cfg.premiumUntil, null);
});

test('updateGroupConfig: overlay menang atas basis groups.json & persisten', () => {
  const org = organization.createOrganization('Org Config', '628666');
  const ws = organization.addWorkspace(org.id, 'Utama', '628666');
  const gid = '888@g.us';
  organization.addGroup(ws.id, gid, 'Grup Config');

  groups.setAntilink(gid, true);
  const merged = organization.updateGroupConfig(gid, { antilink: false, tagLimit: 3 });
  assert.equal(merged.antilink, false); // overlay menimpa basis
  assert.equal(merged.tier, 'free'); // basis groups.json tetap terbaca
  assert.equal(merged.tagLimit, 3);

  assert.equal(organization.getGroupConfig(gid).tagLimit, 3);
});

test('updateGroupConfig: grup tak terdaftar / config invalid → null', () => {
  assert.equal(organization.updateGroupConfig('444@g.us', { a: 1 }), null);

  const org = organization.createOrganization('Org Invalid', '628777');
  const ws = organization.addWorkspace(org.id, 'W', '628777');
  organization.addGroup(ws.id, '555@g.us', 'G');
  assert.equal(organization.updateGroupConfig('555@g.us', null), null);
});

test('config berjenjang: org → ws → grup, paling spesifik menang', () => {
  const o = organization.createOrganization('Org Tingkat', '628001');
  assert.ok(o);
  const wsA = organization.addWorkspace(o.id, 'WS A', '628001');
  const wsB = organization.addWorkspace(o.id, 'WS B', '628001');
  assert.ok(wsA && wsB);
  organization.addGroup(wsA.id, 'gA1@g.us', 'A1');
  organization.addGroup(wsA.id, 'gA2@g.us', 'A2');
  organization.addGroup(wsB.id, 'gB1@g.us', 'B1');

  // tingkat org → berlaku untuk semua grup
  organization.updateOrgConfig(o.id, { antilink: true });
  assert.equal(organization.getGroupConfig('gA1@g.us').antilink, true);
  assert.equal(organization.getGroupConfig('gA2@g.us').antilink, true);
  assert.equal(organization.getGroupConfig('gB1@g.us').antilink, true);

  // tingkat ws menimpa org untuk grup di ws itu saja
  organization.updateWorkspaceConfig(wsA.id, { antilink: false });
  assert.equal(organization.getGroupConfig('gA1@g.us').antilink, false);
  assert.equal(organization.getGroupConfig('gB1@g.us').antilink, true);

  // tingkat grup menimpa semuanya
  organization.updateGroupConfig('gA1@g.us', { antilink: true });
  assert.equal(organization.getGroupConfig('gA1@g.us').antilink, true);
  assert.equal(organization.getGroupConfig('gA2@g.us').antilink, false);

  // hapus di tingkat bawah → turun ke nilai tingkat atas
  organization.updateGroupConfig('gA1@g.us', { antilink: null });
  assert.equal(organization.getGroupConfig('gA1@g.us').antilink, false);
  organization.updateWorkspaceConfig(wsA.id, { antilink: null });
  assert.equal(organization.getGroupConfig('gA1@g.us').antilink, true); // kembali ke org
});

test('updateOrgConfig / updateWorkspaceConfig: input invalid & org tak dikenal', () => {
  assert.equal(organization.updateOrgConfig('org-tidakada', { a: 1 }), null);
  assert.equal(organization.updateWorkspaceConfig('ws-tidakada', { a: 1 }), null);

  const o = organization.createOrganization('Org Level Invalid', '628002');
  assert.ok(o);
  assert.equal(organization.updateOrgConfig(o.id, null), null);
  assert.deepEqual(organization.updateOrgConfig(o.id, { x: 1 }), { x: 1 });
});

test('resolveGroupOrg: terdaftar → ringkasan org+ws, di luar → null', () => {
  const org = organization.createOrganization('Org Resolve', '628888');
  const ws = organization.addWorkspace(org.id, 'WS Resolve', '628888');
  organization.addGroup(ws.id, '999@g.us', 'G Resolve');

  const loc = organization.resolveGroupOrg('999@g.us');
  assert.equal(loc.orgId, org.id);
  assert.equal(loc.orgNama, 'Org Resolve');
  assert.equal(loc.workspaceId, ws.id);
  assert.equal(organization.resolveGroupOrg('000@g.us'), null);
});

test('moveGroup: pindah dalam org, config ikut; lintas org & ws sama ditolak', () => {
  const o = organization.createOrganization('Org Pindah', '628001');
  const wsA = organization.addWorkspace(o.id, 'WS A', '628001');
  const wsB = organization.addWorkspace(o.id, 'WS B', '628001');
  assert.ok(wsA && wsB);
  organization.addGroup(wsA.id, 'move@g.us', 'G Pindah');
  organization.updateGroupConfig('move@g.us', { antilink: true });

  const hasil = organization.moveGroup('move@g.us', wsB.id);
  assert.ok(hasil);
  assert.equal(hasil.to.id, wsB.id);
  assert.equal(Object.keys(wsA.groups).length, 0);
  assert.equal(organization.resolveGroupOrg('move@g.us').workspaceId, wsB.id);
  // config overlay ikut pindah — tidak hilang
  assert.equal(organization.getGroupConfig('move@g.us').antilink, true);

  // ws tujuan sama → null; lintas organisasi → null; grup liar → null
  assert.equal(organization.moveGroup('move@g.us', wsB.id), null);
  const orgLain = organization.createOrganization('Org Lain Pindah', '628002');
  const wsLain = organization.addWorkspace(orgLain.id, 'WS Lain', '628002');
  assert.equal(organization.moveGroup('move@g.us', wsLain.id), null);
  assert.equal(organization.moveGroup('liar@g.us', wsA.id), null);
});

test('isQuietHours: rentang harian, wrap tengah malam, mati', () => {
  const o = organization.createOrganization('Org Quiet', '628001');
  const ws = organization.addWorkspace(o.id, 'WSQ', '628001');
  organization.addGroup(ws.id, 'quiet@g.us', 'G');
  const wib = (h) => Date.UTC(2026, 0, 1, h - 7); // jam WIB → ms

  // belum diset → mati
  assert.equal(organization.isQuietHours('quiet@g.us', wib(23)), false);

  organization.updateOrgConfig(o.id, { quietStart: 22, quietEnd: 6 });
  assert.equal(organization.isQuietHours('quiet@g.us', wib(23)), true);
  assert.equal(organization.isQuietHours('quiet@g.us', wib(2)), true);
  assert.equal(organization.isQuietHours('quiet@g.us', wib(6)), false); // end eksklusif
  assert.equal(organization.isQuietHours('quiet@g.us', wib(12)), false);

  organization.updateOrgConfig(o.id, { quietStart: 9, quietEnd: 17 });
  assert.equal(organization.isQuietHours('quiet@g.us', wib(10)), true);
  assert.equal(organization.isQuietHours('quiet@g.us', wib(18)), false);

  // start == end → mati; hapus key → turun ke basis (null) → mati
  organization.updateOrgConfig(o.id, { quietStart: 9, quietEnd: 9 });
  assert.equal(organization.isQuietHours('quiet@g.us', wib(10)), false);
  organization.updateOrgConfig(o.id, { quietStart: null, quietEnd: null });
  assert.equal(organization.isQuietHours('quiet@g.us', wib(10)), false);
});
