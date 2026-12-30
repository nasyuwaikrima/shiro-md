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
