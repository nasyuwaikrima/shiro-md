// Test Policy Management (M9) — template, merge berjenjang, apply multi-grup,
// preview, import/export, riwayat versi & rollback, policy org/workspace.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { importWithTestData } from '../helper.js';

const {
  subscription, groups, organization, incidents, 'policy': policy,
} = await importWithTestData([
  'src/lib/subscription.js',
  'src/lib/groups.js',
  'src/lib/organization.js',
  'src/lib/incidents.js',
  'src/lib/policy.js',
]);

function aktifkan(chat) {
  const sub = subscription.createSubscription({
    subjectType: 'group',
    subjectId: chat,
    planId: 'group_monthly',
  });
  subscription.activateSubscription(sub.id);
}

test('template: daftar valid, getTemplate case-insensitive, tak dikenal null', () => {
  const all = policy.listTemplates();
  assert.equal(all.length, 6);
  for (const t of all) {
    assert.equal(typeof t.name, 'string');
    assert.equal(typeof t.policy.antilink, 'boolean');
    assert.equal(typeof t.policy.entrySecurity.antiRaid.threshold, 'number');
  }
  const strict = policy.getTemplate('STRICT-SECURITY');
  assert.ok(strict);
  assert.equal(strict.policy.locked, true);
  assert.equal(strict.policy.entrySecurity.antiRaid.action, 'kick');
  assert.equal(policy.getTemplate('tidak-ada'), null);
});

test('normalizePolicy: input liar/kosong tidak crash, fallback ke base', () => {
  const p = policy.normalizePolicy({
    antilink: 'ya',
    antilinkStrict: true,
    punishment: 'warn:9 mute:2 kick:1',
    mediaControl: { image: 'off', video: 'ngawur', unknown: 'off' },
    quietStart: 99,
    quietEnd: 5,
    botMode: 'hack',
    entrySecurity: { antiRaid: { enabled: true, threshold: 9999, action: 'bogus' } },
  });
  assert.equal(p.antilink, false);
  assert.equal(p.antilinkStrict, false);
  assert.equal(p.punishment, null); // warn > mute → invalid → fallback
  assert.deepEqual(p.mediaControl, { image: 'off' });
  assert.equal(p.quietStart, null);
  assert.equal(p.quietEnd, null);
  assert.equal(p.botMode, 'all');
  assert.equal(p.entrySecurity.antiRaid.enabled, true);
  assert.equal(p.entrySecurity.antiRaid.threshold, 100);
  assert.equal(p.entrySecurity.antiRaid.action, 'alert');

  const kosong = policy.normalizePolicy(null);
  assert.equal(kosong.botMode, 'all');
  assert.equal(kosong.entrySecurity.joinApproval, false);
});

test('merge config berjenjang: overlay parsial tidak menghapus key nested', () => {
  const org = organization.createOrganization('Org Merge', '628001');
  const ws = organization.addWorkspace(org.id, 'WS Merge', '628001');
  const gid = 'g-merge@g.us';
  organization.addGroup(ws.id, gid, 'Grup Merge');

  groups.setMediaControl(gid, 'image', 'off');
  groups.setMediaControl(gid, 'video', 'off');
  groups.setEntrySecurity(gid, { verification: true, newMemberRestrictMs: 60_000 });

  organization.updateOrgConfig(org.id, {
    mediaControl: { sticker: 'admin' },
    entrySecurity: { antiRaid: { enabled: true, threshold: 3 } },
  });
  organization.updateWorkspaceConfig(ws.id, {
    mediaControl: { poll: 'admin' },
  });

  const cfg = organization.getGroupConfig(gid);
  assert.equal(cfg.mediaControl.image, 'off'); // key base tidak terhapus
  assert.equal(cfg.mediaControl.video, 'off');
  assert.equal(cfg.mediaControl.sticker, 'admin');
  assert.equal(cfg.mediaControl.poll, 'admin');
  assert.equal(cfg.entrySecurity.verification, true); // key base tetap
  assert.equal(cfg.entrySecurity.newMemberRestrictMs, 60_000);
  assert.equal(cfg.entrySecurity.antiRaid.enabled, true);
  assert.equal(cfg.entrySecurity.antiRaid.threshold, 3);
  assert.equal(cfg.entrySecurity.antiRaid.action, 'alert'); // default aman

  const p = policy.policyOf(gid);
  assert.equal(p.mediaControl.image, 'off');
  assert.equal(p.entrySecurity.verification, true);
  assert.equal(p.entrySecurity.antiRaid.enabled, true);
});

test('applyPolicy: terapkan template, versi bertambah, insiden policy tercatat', () => {
  const chat = 'g-policy-apply@g.us';
  aktifkan(chat);
  const res = policy.applyPolicy(chat, 'community-standard', {
    by: 'admin@s.whatsapp.net',
    now: 1_700_000_000_000,
  });
  assert.ok(res);
  assert.equal(res.version.v, 1);
  assert.equal(res.policy.antilink, true);
  assert.equal(res.policy.punishment.warn, 1);
  assert.equal(res.policy.entrySecurity.verification, true);
  assert.deepEqual(groups.getGroup(chat).entrySecurity.antiRaid, {
    enabled: true,
    threshold: 8,
    windowMs: 60_000,
    action: 'alert',
  });

  const inc = incidents.incidentsByChat(chat, { limit: 10 }).find((i) => i.type === 'policy');
  assert.ok(inc);
  assert.equal(inc.actor, 'admin@s.whatsapp.net');
  assert.match(inc.detail, /v1/);

  assert.equal(policy.applyPolicy(chat, 'tidak-ada'), null);
});

test('preview: template & JSON, tidak mengubah state, perbedaan dilaporkan', () => {
  const chat = 'g-policy-preview@g.us';
  const before = policy.policyOf(chat);
  const res = policy.previewPolicy(chat, 'strict-security');
  assert.ok(res);
  assert.ok(res.changes.some((c) => c.key === 'antilink' && c.to === true));
  assert.ok(res.changes.some((c) => c.key === 'locked' && c.to === true));
  assert.equal(policy.policyOf(chat).antilink, before.antilink);
  assert.equal(policy.listVersions(chat).length, 0);

  const jsonRes = policy.previewPolicy(chat, '{"antilink":true,"locked":true}');
  assert.ok(jsonRes);
  assert.ok(jsonRes.changes.some((c) => c.key === 'antilink' && c.to === true));
  assert.equal(policy.previewPolicy(chat, '{rusak'), null);
});

test('export/import: roundtrip JSON, garbage ditolak, key asing diabaikan', () => {
  const a = 'g-policy-exp-a@g.us';
  const b = 'g-policy-exp-b@g.us';
  policy.applyPolicy(a, 'education', { by: 'admin@s' });
  const exported = policy.exportPolicy(a, 1_700_000_000_000);
  assert.equal(exported.v, 1);
  assert.equal(exported.policy.antilinkStrict, true);
  assert.ok(exported.keys.includes('entrySecurity'));

  const imported = policy.importPolicy(b, JSON.stringify(exported), { by: 'admin@s' });
  assert.ok(imported);
  assert.match(imported.id, /^pol-/);
  assert.deepEqual(policy.policyOf(b).mediaControl, { sticker: 'admin', mention: 'admin' });
  assert.equal(policy.policyOf(b).quietStart, 22);
  assert.equal(policy.policyOf(b).quietEnd, 5);
  assert.equal(policy.policyOf(b).entrySecurity.newMemberRestrictMs, 3_600_000);

  assert.equal(policy.importPolicy(b, '{bukan json'), null);
  assert.equal(policy.importPolicy(b, '{"foo":1}') !== null, true);
});

test('applyPolicyMany: dedupe target, grup tidak valid tidak menggagalkan yang lain', () => {
  const g1 = 'g-policy-many1@g.us';
  const g2 = 'g-policy-many2@g.us';
  const results = policy.applyPolicyMany([g1, g2, g1, ''], 'gaming-community', {
    by: 'admin@s',
  });
  assert.equal(results.length, 2);
  assert.ok(results.every((r) => r.ok));
  assert.equal(policy.policyOf(g1).punishment.kick, 6);
  assert.equal(policy.policyOf(g2).entrySecurity.verification, false);
});

test('riwayat versi: rollback mengembalikan policy, cap 20 versi', () => {
  const chat = 'g-policy-ver@g.us';
  const now = 1_700_000_000_000;
  policy.applyPolicy(chat, 'community-standard', { by: 'admin@s', now });
  policy.applyPolicy(chat, 'announcement-only', { by: 'admin@s', now: now + 1000 });
  let list = policy.listVersions(chat);
  assert.equal(list.length, 2);
  assert.equal(list[0].v, 1);
  assert.equal(list[1].v, 2);

  const rolled = policy.rollbackPolicy(chat, 1, { by: 'admin@s', now: now + 2000 });
  assert.ok(rolled);
  assert.equal(rolled.version.v, 3);
  assert.equal(policy.policyOf(chat).locked, false);
  assert.equal(policy.policyOf(chat).botMode, 'all');
  assert.equal(policy.policyOf(chat).punishment.warn, 1);

  for (let i = 0; i < 22; i++) {
    policy.applyPolicy(chat, 'education', { by: 'admin@s', now: now + 3000 + i });
  }
  list = policy.listVersions(chat);
  assert.equal(list.length, 20);
  assert.equal(list[list.length - 1].v, 25);
  assert.equal(policy.rollbackPolicy(chat, 999), null);
});

test('policy org/workspace: warisan berjenjang, override grup menang, rollback scope', () => {
  const org = organization.createOrganization('Org Policy', '628010');
  const ws = organization.addWorkspace(org.id, 'WS Policy', '628010');
  const gid = 'g-policy-org@g.us';
  organization.addGroup(ws.id, gid, 'Grup Org');

  const orgRes = policy.applyOrgPolicy(org.id, 'strict-security', { by: 'owner@s' });
  assert.ok(orgRes);
  assert.equal(orgRes.version.v, 1);
  assert.equal(policy.policyOf(gid).antilinkStrict, true);
  assert.equal(policy.policyOf(gid).entrySecurity.antiRaid.action, 'kick');

  // applyPolicy ke grup organisasi menulis overlay grup → menang atas org
  const grpRes = policy.applyPolicy(gid, 'gaming-community', { by: 'admin@s' });
  assert.ok(grpRes);
  assert.equal(policy.policyOf(gid).antilink, false);
  assert.equal(policy.policyOf(gid).entrySecurity.verification, false);
  assert.equal(policy.listVersions(gid).length, 1);

  // ws menimpa org, tapi overlay grup tetap menang
  policy.applyWorkspacePolicy(ws.id, 'marketplace', { by: 'owner@s' });
  assert.equal(policy.policyOf(gid).entrySecurity.verification, false); // dari grup
  assert.equal(policy.listVersions(`ws:${ws.id}`).length, 1);
  assert.equal(policy.listVersions(`org:${org.id}`).length, 1);

  // grup lain di ws yang sama ikut policy ws
  const gid2 = 'g-policy-org2@g.us';
  organization.addGroup(ws.id, gid2, 'Grup Org 2');
  assert.equal(policy.policyOf(gid2).entrySecurity.joinApproval, true); // marketplace
  assert.equal(policy.policyOf(gid2).punishment.kick, 4);

  // rollback ws ke v1 (marketplace) tetap tercatat versi baru
  const rb = policy.rollbackPolicy(`ws:${ws.id}`, 1, { by: 'owner@s' });
  assert.ok(rb);
  assert.equal(rb.version.v, 2);

  // daftar grup organisasi mencakup semua workspace
  const ids = organization.listOrganizationGroupIds();
  assert.ok(ids.includes(gid));
  assert.ok(ids.includes(gid2));

  assert.equal(policy.applyOrgPolicy('org-tidak-ada', 'education'), null);
  assert.equal(policy.applyWorkspacePolicy('ws-tidak-ada', 'education'), null);
});
