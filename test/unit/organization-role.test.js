// Test matriks peran .org — owner bot > owner organisasi > admin workspace
// > tanpa peran. Fail-closed: peran tak dikenali selalu ditolak.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { importWithTestData } from '../helper.js';

const { organization: orgCmd, subscription } = await importWithTestData([
  'src/commands/organization.js',
  'src/lib/subscription.js',
]);
const org = await import('../../src/lib/organization.js');

// Fitur org premium-gated — semua aktor peran diberi langganan aktif
// supaya test murni soal matriks peran organisasi, bukan gate premium.
for (const nomor of ['628111', '628222', '628333', '628555', '628888', '628999']) {
  const sub = subscription.createSubscription({
    subjectType: 'user',
    subjectId: `${nomor}@s.whatsapp.net`,
    planId: 'individual_monthly',
  });
  subscription.activateSubscription(sub.id);
}

const ORG = '1203650@g.us';
const GA = '1203651@g.us'; // ws1
const GB = '1203652@g.us'; // ws1
const GC = '1203653@g.us'; // ws2

// --- Setup data via lib (sekali, dipakai seluruh file) ---
const orgDb = org.createOrganization('Org Peran', '628111');
assert.ok(orgDb);
const ws1 = org.addWorkspace(orgDb.id, 'WS Satu', '628222');
const ws2 = org.addWorkspace(orgDb.id, 'WS Dua', '628333');
assert.ok(ws1 && ws2);
org.addGroup(ws1.id, GA, 'Grup A');
org.addGroup(ws1.id, GB, 'Grup B');
org.addGroup(ws2.id, GC, 'Grup C');

function buatCtx(overrides = {}) {
  /** @type {{ reply: any[], premiumAlert: any[], limitAlert: any[] }} */
  const sent = { reply: [], premiumAlert: [], limitAlert: [] };
  const ctx = {
    m: { chat: GA, key: { id: 'x' }, sender: '628999@s.whatsapp.net' },
    args: [],
    command: 'org',
    reply: async (t) => {
      sent.reply.push(t);
    },
    alert: {
      premiumAlert: async (t) => {
        sent.premiumAlert.push(t);
      },
      limitAlert: async (t) => {
        sent.limitAlert.push(t);
      },
    },
    isOwner: false,
    isGroup: true,
    groupName: 'Grup',
    senderNumber: '628999',
    senderPn: '628999@s.whatsapp.net',
    ...overrides,
  };
  return { ctx, sent };
}

test('gate premium: user tanpa langganan ditolak sebelum matriks peran', async () => {
  const free = buatCtx({
    senderNumber: '629000',
    senderPn: '629000@s.whatsapp.net',
    args: ['daftar'],
  });
  await orgCmd.handle(free.ctx);
  assert.equal(free.sent.reply.length, 0);
  assert.equal(free.sent.premiumAlert.length, 1);
  assert.match(free.sent.premiumAlert[0], /organisasi/i);
});

test('lib role: owner, ws-admin, tanpa peran; LID fail-closed', () => {
  assert.equal(org.roleInOrganization('628111@s.whatsapp.net', orgDb.id), 'owner');
  assert.equal(org.roleInOrganization('628222@s.whatsapp.net', orgDb.id), 'ws-admin');
  assert.equal(org.roleInOrganization('628999@s.whatsapp.net', orgDb.id), null);
  // owner tersimpan sebagai digit LID → tidak cocok (fail-closed)
  assert.equal(org.roleInOrganization('628999@s.whatsapp.net', 'org-tidakada'), null);
  assert.equal(org.isWorkspaceAdmin('628222@s.whatsapp.net', ws1.id), true);
  assert.equal(org.isWorkspaceAdmin('628222@s.whatsapp.net', ws2.id), false);
});

test('user tanpa peran: info & set ditolak', async () => {
  const info = buatCtx({ args: ['info'] });
  await orgCmd.handle(info.ctx);
  assert.match(info.sent.reply[0], /Struktur organisasi hanya tampil/);

  const set = buatCtx({ args: ['set', 'antilink', 'on'] });
  await orgCmd.handle(set.ctx);
  assert.match(set.sent.reply[0], /admin workspace \/ owner organisasi/);
  assert.equal(org.getGroupConfig(GA).antilink, false);
});

test('admin ws: set grup OK, setorg ditolak, grup lintas ws ditolak', async () => {
  const admin = { senderNumber: '628222', senderPn: '628222@s.whatsapp.net' };

  const info = buatCtx({ ...admin, args: ['info'] });
  await orgCmd.handle(info.ctx);
  assert.match(info.sent.reply[0], /Peranmu: ws-admin/);

  const set = buatCtx({ ...admin, args: ['set', 'antilink', 'on'] });
  await orgCmd.handle(set.ctx);
  assert.match(set.sent.reply[0], /tersimpan/);
  assert.equal(org.getGroupConfig(GA).antilink, true);

  const setorg = buatCtx({ ...admin, args: ['setorg', 'antilink', 'off'] });
  await orgCmd.handle(setorg.ctx);
  assert.match(setorg.sent.reply[0], /owner organisasi/);

  const lintas = buatCtx({
    ...admin,
    m: { chat: '1203659@g.us', key: { id: 'x' } },
    args: ['grup', 'WS Dua'],
  });
  await orgCmd.handle(lintas.ctx);
  assert.match(lintas.sent.reply[0], /di luar area admin/);

  const sedashboard = buatCtx({
    ...admin,
    m: { chat: '1203658@g.us', key: { id: 'x' } },
    args: ['grup', 'WS Satu'],
  });
  await orgCmd.handle(sedashboard.ctx);
  assert.match(sedashboard.sent.reply[0], /masuk/);
});

test('owner org: setorg berlaku lintas workspace; ws baru dibuat', async () => {
  const pemilik = { senderNumber: '628111', senderPn: '628111@s.whatsapp.net' };

  const setorg = buatCtx({ ...pemilik, m: { chat: GC, key: { id: 'x' } }, args: ['setorg', 'antilink', 'on'] });
  await orgCmd.handle(setorg.ctx);
  assert.match(setorg.sent.reply[0], /semua grup di organisasi ini/);
  // berlaku untuk grup di ws lain yang tidak punya override
  assert.equal(org.getGroupConfig(GB).antilink, true);
  assert.equal(org.getGroupConfig(GC).antilink, true);

  const wsBaru = buatCtx({ ...pemilik, args: ['ws', 'Org Peran', 'WS Tiga'] });
  await orgCmd.handle(wsBaru.ctx);
  assert.match(wsBaru.sent.reply[0], /ditambahkan/);
});

test('.org daftar untuk ws-admin → hanya org yang dikelola', async () => {
  org.createOrganization('Org Orang Lain', '628555');

  const admin = buatCtx({
    senderNumber: '628222',
    senderPn: '628222@s.whatsapp.net',
    args: ['daftar'],
  });
  await orgCmd.handle(admin.ctx);
  assert.match(admin.sent.reply[0], /Org Peran/);
  assert.doesNotMatch(admin.sent.reply[0], /Org Orang Lain/);

  const asing = buatCtx({ senderNumber: '628555', senderPn: '628555@s.whatsapp.net', args: ['daftar'] });
  await orgCmd.handle(asing.ctx);
  assert.match(asing.sent.reply[0], /Org Orang Lain/);
  assert.doesNotMatch(asing.sent.reply[0], /Org Peran/);
});

test('.org owner: hanya bot-owner, transfer memperbaiki peran', async () => {
  const bukan = buatCtx({ senderNumber: '628222', senderPn: '628222@s.whatsapp.net', args: ['owner', 'Org Peran', '628888'] });
  await orgCmd.handle(bukan.ctx);
  assert.match(bukan.sent.reply[0], /hanya lewat owner bot/);

  const legit = buatCtx({ isOwner: true, args: ['owner', 'Org Peran', '628888'] });
  await orgCmd.handle(legit.ctx);
  // M19: owner ditampilkan ramah (@digits / nama), bukan JID mentah.
  assert.match(legit.sent.reply[0], /kini @628888/);
  assert.equal(org.roleInOrganization('628888@s.whatsapp.net', orgDb.id), 'owner');
  // 628111 kehilangan role owner, tapi tetap ws-admin (WS Tiga dibuatnya)
  assert.equal(org.roleInOrganization('628111@s.whatsapp.net', orgDb.id), 'ws-admin');
});

test('.org pindah: ws-admin ditolak, owner org berhasil & config ikut', async () => {
  const GMOVE = '1203660@g.us';
  org.addGroup(ws1.id, GMOVE, 'Grup Pindah');
  org.updateGroupConfig(GMOVE, { antilink: true });

  const admin = { senderNumber: '628222', senderPn: '628222@s.whatsapp.net' };
  const tolakan = buatCtx({
    ...admin,
    m: { chat: GMOVE, key: { id: 'x' } },
    args: ['pindah', 'WS Dua'],
  });
  await orgCmd.handle(tolakan.ctx);
  assert.match(tolakan.sent.reply[0], /owner organisasi/);
  const sebelum = org.resolveGroupOrg(GMOVE);
  assert.ok(sebelum);
  assert.equal(sebelum.workspaceId, ws1.id);

  // ownership Org Peran sudah ditransfer ke 628888 (test .org owner di atas)
  const pemilik = { senderNumber: '628888', senderPn: '628888@s.whatsapp.net' };
  const ok = buatCtx({
    ...pemilik,
    m: { chat: GMOVE, key: { id: 'x' } },
    args: ['pindah', 'WS Dua'],
  });
  await orgCmd.handle(ok.ctx);
  assert.match(ok.sent.reply[0], /pindah dari \*WS Satu\* ke \*WS Dua\*/);
  const sesudah = org.resolveGroupOrg(GMOVE);
  assert.ok(sesudah);
  assert.equal(sesudah.workspaceId, ws2.id);
  // config overlay ikut pindah
  assert.equal(org.getGroupConfig(GMOVE).antilink, true);
});

test('.org dashboard → pohon org + badge fitur, difilter per peran', async () => {
  const owner = buatCtx({ isOwner: true, args: ['dash'] });
  await orgCmd.handle(owner.ctx);
  assert.match(owner.sent.reply[0], /📊 Dashboard/);
  assert.match(owner.sent.reply[0], /Org Peran/);
  assert.match(owner.sent.reply[0], /WS Satu/);
  assert.match(owner.sent.reply[0], /⚡antilink/); // config org antilink on
  assert.match(owner.sent.reply[0], /grup terdaftar/);

  // user tanpa peran → kosong, bukan data orang lain
  const asing = buatCtx({ senderNumber: '628999', senderPn: '628999@s.whatsapp.net', args: ['dashboard'] });
  await orgCmd.handle(asing.ctx);
  assert.match(asing.sent.reply[0], /Belum ada organisasi yang bisa kamu lihat/);
  assert.doesNotMatch(asing.sent.reply[0], /Org Peran/);
});
