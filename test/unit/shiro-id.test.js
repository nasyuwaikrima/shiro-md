// Test SHIRO ID (M19) — format & idempotensi ID grup/user, penangkapan
// identitas (pushname/PN), dan lookup lintas domain JID (LID vs PN).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { importWithTestData } from '../helper.js';

const { users, groups, 'shiro-ids': ids } = await importWithTestData([
  'src/lib/shiro-ids.js',
  'src/lib/users.js',
  'src/lib/groups.js',
]);

test('shiro-ids: format prefix grup & user', () => {
  const grb = ids.newShiroId(ids.GRB_PREFIX);
  const us = ids.newShiroId(ids.US_PREFIX);
  assert.match(grb, /^shiro-grb-[0-9a-f]{8}$/);
  assert.match(us, /^shiro-us-[0-9a-f]{8}$/);
  assert.ok(ids.isShiroGroupId(grb));
  assert.ok(!ids.isShiroGroupId(us));
  assert.ok(ids.isShiroUserId(us));
  assert.ok(!ids.isShiroUserId('org-3988908d'));
});

test('users: createUser membawa shiroId; updateIdentity menangkap nama+PN', () => {
  const u = users.createUser('628111@s.whatsapp.net');
  assert.match(u.shiroId, /^shiro-us-[0-9a-f]{8}$/);
  assert.equal(u.name, null);

  users.updateIdentity('628111@s.whatsapp.net', { name: 'Budi', pn: '628111@s.whatsapp.net' });
  const u2 = users.getUser('628111@s.whatsapp.net');
  assert.equal(u2.name, 'Budi');
  assert.equal(u2.pn, '628111@s.whatsapp.net');
  assert.equal(u2.shiroId, u.shiroId, 'shiroId stabil lintas update');

  assert.equal(users.findNameByJid('628111@s.whatsapp.net'), 'Budi');
  assert.equal(users.findUserByRef(u.shiroId)?.id, '628111@s.whatsapp.net');
  assert.equal(users.findUserByRef('628111@s.whatsapp.net')?.name, 'Budi');
  assert.equal(users.findUserByRef('shiro-us-ffffffff'), null);
  assert.equal(users.findNameByJid(null), null);
});

test('users: findNameByJid cocok digit lintas domain (LID key vs PN lookup)', () => {
  users.createUser('131374996570330@lid');
  users.updateIdentity('131374996570330@lid', { name: 'Kontak Lama' });
  assert.equal(users.findNameByJid('131374996570330@s.whatsapp.net'), 'Kontak Lama');
  assert.equal(users.findNameByJid('131374996570330@lid'), 'Kontak Lama');
  assert.equal(users.findNameByJid('628999@s.whatsapp.net'), null);
});

test('users: ensureUserShiroId idempoten', () => {
  const a = users.ensureUserShiroId('628222@s.whatsapp.net');
  const b = users.ensureUserShiroId('628222@s.whatsapp.net');
  assert.match(a, /^shiro-us-/);
  assert.equal(a, b);
});

test('groups: ensureShiroId format, idempoten, reverse lookup', () => {
  const gid = '1203670@g.us';
  const sid = groups.ensureShiroId(gid);
  assert.match(sid, /^shiro-grb-[0-9a-f]{8}$/);
  assert.equal(groups.ensureShiroId(gid), sid, 'idempoten — tidak generate ulang');
  assert.equal(groups.getShiroId(gid), sid);
  assert.equal(groups.findByShiroId(sid), gid);
  assert.equal(groups.findByShiroId('shiro-grb-00000000'), null);
  assert.equal(groups.findByShiroId('bukan-id'), null);
  assert.equal(groups.ensureShiroId('628123@s.whatsapp.net'), null, 'bukan grup → null');
  assert.equal(groups.getShiroId('g-tak-terdaftar'), null);
});

test('groups: shiroId tidak ikut backup/restore config', () => {
  const gid = '1203671@g.us';
  const sid = groups.ensureShiroId(gid);
  const backup = groups.exportGroupBackup(gid);
  assert.equal('shiroId' in backup.config, false, 'identitas bukan bagian backup');
  assert.equal(groups.findByShiroId(sid), gid);
});
