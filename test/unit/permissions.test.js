// Test Permission System Phase 5 — role internal, matriks permission,
// override per member, kedaluwarsa, audit.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { importWithTestData } from '../helper.js';

const { permissions, incidents } = await importWithTestData([
  'src/lib/incidents.js',
  'src/lib/permissions.js',
]);

test('default: member biasa tidak punya permission; moderator punya dasar', () => {
  const chat = 'g-perm@g.us';
  assert.equal(permissions.can(chat, 'biasa@s.whatsapp.net', 'warn'), false);
  assert.equal(permissions.can(chat, 'biasa@s.whatsapp.net', 'kick'), false);
  // perm tak dikenal fail-closed
  assert.equal(permissions.can(chat, 'biasa@s.whatsapp.net', 'hack'), false);

  permissions.setMemberRole(chat, 'mod@s.whatsapp.net', 'moderator', {
    by: 'admin@s.whatsapp.net',
  });
  assert.equal(permissions.can(chat, 'mod@s.whatsapp.net', 'warn'), true);
  assert.equal(permissions.can(chat, 'mod@s.whatsapp.net', 'mute'), true);
  assert.equal(permissions.can(chat, 'mod@s.whatsapp.net', 'kick'), false);
  assert.equal(permissions.can(chat, 'mod@s.whatsapp.net', 'config'), false);
  assert.equal(permissions.can(chat, 'mod@s.whatsapp.net', 'ban'), false);
});

test('matriks permission bisa diubah per grup & terisolasi', () => {
  const chat = 'g-perm2@g.us';
  const other = 'g-perm2-lain@g.us';
  permissions.setMemberRole(chat, 'mod@s.whatsapp.net', 'moderator');
  permissions.setRolePermission(chat, 'kick', true, { by: 'admin@s.whatsapp.net' });
  permissions.setRolePermission(chat, 'warn', false, { by: 'admin@s.whatsapp.net' });

  assert.equal(permissions.can(chat, 'mod@s.whatsapp.net', 'kick'), true);
  assert.equal(permissions.can(chat, 'mod@s.whatsapp.net', 'warn'), false);
  assert.equal(permissions.roleMatrix(other).kick, false); // isolasi
  assert.equal(permissions.setRolePermission(chat, 'hack', true), null);
});

test('override member menang atas matriks role', () => {
  const chat = 'g-perm3@g.us';
  const mod = 'mod@s.whatsapp.net';
  permissions.setMemberRole(chat, mod, 'moderator');
  permissions.setMemberPermission(chat, mod, 'ban', true, { by: 'admin@s.whatsapp.net' });
  permissions.setMemberPermission(chat, mod, 'warn', false, { by: 'admin@s.whatsapp.net' });
  assert.equal(permissions.can(chat, mod, 'ban'), true);
  assert.equal(permissions.can(chat, mod, 'warn'), false);
  assert.equal(permissions.can(chat, mod, 'kick'), false);
  assert.equal(permissions.setMemberPermission(chat, mod, 'hack', true), null);
});

test('role kedaluwarsa otomatis dicabut; setrole member membersihkan record', () => {
  const chat = 'g-perm4@g.us';
  const mod = 'sementara@s.whatsapp.net';
  const now = Date.now();
  permissions.setMemberRole(chat, mod, 'moderator', { until: now + 60_000 });
  assert.equal(permissions.can(chat, mod, 'warn', now), true);
  assert.equal(permissions.can(chat, mod, 'warn', now + 60_001), false);
  assert.equal(permissions.getMemberRecord(chat, mod, now + 60_001), null);

  permissions.setMemberRole(chat, mod, 'moderator');
  permissions.setMemberRole(chat, mod, 'member');
  assert.equal(permissions.can(chat, mod, 'warn'), false);
  assert.equal(permissions.setMemberRole(chat, mod, 'admin', {}), null);
});

test('audit permission & role tercatat di incidents', () => {
  const chat = 'g-perm5@g.us';
  permissions.setMemberRole(chat, 'a@s.whatsapp.net', 'moderator', { by: 'admin@s.whatsapp.net' });
  permissions.setRolePermission(chat, 'kick', true, { by: 'admin@s.whatsapp.net' });
  permissions.setMemberPermission(chat, 'a@s.whatsapp.net', 'ban', true, {
    by: 'admin@s.whatsapp.net',
  });
  const list = incidents.listIncidents(20);
  assert.ok(list.some((i) => i.type === 'role' && i.chat === chat));
  assert.ok(list.some((i) => i.type === 'permission' && i.detail === 'kick on'));
  assert.ok(list.some((i) => i.type === 'permission' && i.detail === 'override ban on'));

  const desc = permissions.describePermissions(chat);
  assert.equal(desc.members.length, 1);
  assert.equal(desc.matrix.kick, true);
});
