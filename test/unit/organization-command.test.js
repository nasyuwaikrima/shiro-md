// Test command .org — CRUD organisasi dari chat, config overlay, dan
// gate owner. Lib organization diimport langsung (env data dir sudah
// diset importWithTestData) karena basename-nya bentrok dengan command.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { importWithTestData } from '../helper.js';

const { organization: orgCmd, subscription } = await importWithTestData([
  'src/commands/organization.js',
  'src/lib/subscription.js',
]);
const org = await import('../../src/lib/organization.js');
const groupsLib = await import('../../src/lib/groups.js');

// Fitur org kini premium-gated — aktor test diberi langganan aktif agar
// gate lolos dan test tetap murni soal peran organisasi.
for (const nomor of ['628999', '628777']) {
  const sub = subscription.createSubscription({
    subjectType: 'user',
    subjectId: `${nomor}@s.whatsapp.net`,
    planId: 'individual_monthly',
  });
  subscription.activateSubscription(sub.id);
}

const GID = '1203630@g.us';

function buatCtx(overrides = {}) {
  /** @type {{ reply: any[], ownerAlert: any[], premiumAlert: any[], limitAlert: any[] }} */
  const sent = { reply: [], ownerAlert: [], premiumAlert: [], limitAlert: [] };
  const ctx = {
    m: { chat: GID, key: { id: 'x' }, sender: '628999@s.whatsapp.net' },
    args: [],
    command: 'org',
    reply: async (t) => {
      sent.reply.push(t);
    },
    alert: {
      ownerAccesAlert: async (t) => {
        sent.ownerAlert.push(t);
      },
      premiumAlert: async (t) => {
        sent.premiumAlert.push(t);
      },
      limitAlert: async (t) => {
        sent.limitAlert.push(t);
      },
    },
    isOwner: true,
    isGroup: true,
    groupName: 'Grup Uji',
    senderNumber: '628999',
    senderPn: '628999@s.whatsapp.net',
    mess: { owner: 'Maaf hanya untuk owner bot' },
    ...overrides,
  };
  return { ctx, sent };
}

// Test pertama — db masih kosong (test berbagi satu data-dir per file).
test('.org daftar saat kosong → petunjuk buat', async () => {
  const kosong = buatCtx({ args: ['daftar'] });
  const handled = await orgCmd.handle(kosong.ctx);
  assert.equal(handled, true);
  assert.match(kosong.sent.reply[0], /Belum ada organisasi/);
});

test('command lain tidak disentuh modul ini', async () => {
  const { ctx, sent } = buatCtx({ command: 'menu' });
  assert.equal(await orgCmd.handle(ctx), false);
  assert.equal(sent.reply.length, 0);
});

test('.org buat → organisasi ada, owner = senderNumber PN', async () => {
  const { ctx, sent } = buatCtx({ args: ['buat', 'Komunitas', 'Shiro'] });
  const handled = await orgCmd.handle(ctx);
  assert.equal(handled, true);
  assert.match(sent.reply[0], /dibuat/);

  const [o] = org.listOrganizations();
  assert.equal(o.nama, 'Komunitas Shiro');
  assert.equal(o.owner, '628999@s.whatsapp.net');
});

test('.org buat tanpa nama → petunjuk format', async () => {
  const { ctx, sent } = buatCtx({ args: ['buat'] });
  await orgCmd.handle(ctx);
  assert.match(sent.reply[0], /Format/);
});

test('.org buat oleh user biasa → self-service, cap 3 organisasi', async () => {
  const mk = (nama) =>
    buatCtx({
      isOwner: false,
      senderNumber: '628777',
      senderPn: '628777@s.whatsapp.net',
      args: ['buat', nama],
    });
  for (const nama of ['Org User 1', 'Org User 2', 'Org User 3']) {
    await orgCmd.handle(mk(nama).ctx);
  }
  const penuh = mk('Org User 4');
  await orgCmd.handle(penuh.ctx);
  assert.match(penuh.sent.reply[0], /Maksimal 3 organisasi/);
  assert.equal(
    org.listOrganizations().filter((o) => o.owner === '628777@s.whatsapp.net').length,
    3,
  );
});

test('.org daftar → menampilkan org & workspace', async () => {
  const orgDb = org.findOrganization('Komunitas Shiro');
  assert.ok(orgDb);
  org.addWorkspace(orgDb.id, 'WS Daftar', '628999');

  const terisi = buatCtx({ args: ['daftar'] });
  await orgCmd.handle(terisi.ctx);
  assert.match(terisi.sent.reply[0], /Komunitas Shiro/);
  assert.match(terisi.sent.reply[0], /WS Daftar/);
});

test('.org ws → lookup by nama, org tak dikenal ditolak', async () => {
  org.createOrganization('Org WS', '628999');

  const gagal = buatCtx({ args: ['ws', 'TidakAda', 'X'] });
  await orgCmd.handle(gagal.ctx);
  assert.match(gagal.sent.reply[0], /tidak ditemukan/);

  const ok = buatCtx({ args: ['ws', 'Org WS', 'Regional', 'Timur'] });
  await orgCmd.handle(ok.ctx);
  assert.match(ok.sent.reply[0], /ditambahkan/);

  const o = org.findOrganization('Org WS');
  assert.ok(o);
  assert.equal(Object.values(o.workspaces).length, 1);
  assert.equal(Object.values(o.workspaces)[0].admin, '628999@s.whatsapp.net');
});

test('.org grup → daftar, duplikat ditolak jelas, DM wajib ref (M19)', async () => {
  const o = org.createOrganization('Org Grup', '628999');
  assert.ok(o);
  const ws = org.addWorkspace(o.id, 'WS Grup', '628999');
  assert.ok(ws);

  // M19: DM tidak lagi ditolak — tanpa ref, minta format yang benar.
  const diLuar = buatCtx({ args: ['grup', 'WS Grup'], isGroup: false });
  await orgCmd.handle(diLuar.ctx);
  assert.match(diLuar.sent.reply[0], /Sebutkan grupnya/);

  const ok = buatCtx({ args: ['grup', 'WS Grup'] });
  await orgCmd.handle(ok.ctx);
  assert.match(ok.sent.reply[0], /masuk/);
  const loc = org.resolveGroupOrg(GID);
  assert.ok(loc);
  assert.equal(loc.workspaceId, ws.id);

  const dobel = buatCtx({ args: ['grup', 'WS Grup'] });
  await orgCmd.handle(dobel.ctx);
  assert.match(dobel.sent.reply[0], /sudah terdaftar/);
});

test('.org dari DM (M19): daftar grup via shiro-id + set + info', async () => {
  const GDM = '1203661@g.us';
  const o = org.createOrganization('Org DM M19', '628999');
  assert.ok(o);
  const ws = org.addWorkspace(o.id, 'WS DM', '628999');
  assert.ok(ws);

  const sid = groupsLib.ensureShiroId(GDM);
  assert.match(sid, /^shiro-grb-[0-9a-f]{8}$/);

  // daftarkan dari DM via SHIRO ID
  const daftar = buatCtx({ isGroup: false, args: ['grup', 'WS DM', sid] });
  await orgCmd.handle(daftar.ctx);
  assert.match(daftar.sent.reply[0], /masuk/);
  assert.ok(org.resolveGroupOrg(GDM));

  // set dari DM: .org set <grup> <key> <value>
  const set = buatCtx({ isGroup: false, args: ['set', sid, 'antilink', 'on'] });
  await orgCmd.handle(set.ctx);
  assert.match(set.sent.reply[0], /tersimpan/);
  assert.equal(org.getGroupConfig(GDM).antilink, true);

  // info dari DM via ref — struktur + ID grup tampil
  const info = buatCtx({ isGroup: false, args: ['info', sid] });
  await orgCmd.handle(info.ctx);
  assert.match(info.sent.reply[0], /Org DM M19/);
  assert.match(info.sent.reply[0], new RegExp(sid));

  // set tanpa argumen di DM → petunjuk format DM
  const kosong = buatCtx({ isGroup: false, args: ['set'] });
  await orgCmd.handle(kosong.ctx);
  assert.match(kosong.sent.reply[0], /Dari DM/);

  // ref tak dikenal → ditolak jelas
  const salah = buatCtx({ isGroup: false, args: ['grup', 'WS DM', 'shiro-grb-00000000'] });
  await orgCmd.handle(salah.ctx);
  assert.match(salah.sent.reply[0], /tidak ditemukan/);

  // argumen pertama DM bukan ref grup yang valid → tidak ditemukan
  const bukanRef = buatCtx({ isGroup: false, args: ['set', 'antilink', 'on'] });
  await orgCmd.handle(bukanRef.ctx);
  assert.match(bukanRef.sent.reply[0], /Referensi grup \*antilink\* tidak ditemukan/);
});

test('.org info → struktur & belum terdaftar', async () => {
  const GID_INFO = '1203631@g.us';
  const belum = buatCtx({
    m: { chat: GID_INFO, key: { id: 'x' } },
    args: ['info'],
  });
  await orgCmd.handle(belum.ctx);
  assert.match(belum.sent.reply[0], /belum terdaftar/);

  const o = org.createOrganization('Org Info', '628999');
  assert.ok(o);
  const ws = org.addWorkspace(o.id, 'WS Info', '628999');
  assert.ok(ws);
  org.addGroup(ws.id, GID_INFO, 'Grup Uji');

  const sudah = buatCtx({ m: { chat: GID_INFO, key: { id: 'x' } } });
  await orgCmd.handle(sudah.ctx);
  assert.match(sudah.sent.reply[0], /Org Info/);
  assert.match(sudah.sent.reply[0], /WS Info/);
});

test('.org set antilink on → overlay aktif; hapus via value `-`', async () => {
  const GID_SET = '1203632@g.us';
  const o = org.createOrganization('Org Set', '628999');
  assert.ok(o);
  const ws = org.addWorkspace(o.id, 'WS Set', '628999');
  assert.ok(ws);
  org.addGroup(ws.id, GID_SET, 'Grup Uji');
  const ctxChat = { m: { chat: GID_SET, key: { id: 'x' } } };

  const on = buatCtx({ ...ctxChat, args: ['set', 'antilink', 'on'] });
  await orgCmd.handle(on.ctx);
  assert.match(on.sent.reply[0], /tersimpan/);
  assert.equal(org.getGroupConfig(GID_SET).antilink, true);

  // M21: hapus eksplisit via `-` → kembali ke basis groups.json (false)
  const hapus = buatCtx({ ...ctxChat, args: ['set', 'antilink', '-'] });
  await orgCmd.handle(hapus.ctx);
  assert.match(hapus.sent.reply[0], /dihapus/);
  assert.equal(org.getGroupConfig(GID_SET).antilink, false);

  // M21: key angka (jam) tersimpan sebagai number
  const angka = buatCtx({ ...ctxChat, args: ['set', 'quietStart', '22'] });
  await orgCmd.handle(angka.ctx);
  assert.equal(org.getGroupConfig(GID_SET).quietStart, 22);
});

test('M21: .org set tanpa argumen → bantuan key & nilai lengkap', async () => {
  const { ctx, sent } = buatCtx({ args: ['set'] });
  await orgCmd.handle(ctx);
  const teks = sent.reply[0];
  assert.match(teks, /Key & nilai yang tersedia/);
  assert.match(teks, /antilinkStrict/);
  assert.match(teks, /punishment/);
  assert.match(teks, /Hapus key/);
  // arah ke command khusus untuk key bersarang / basis-only
  assert.match(teks, /\.mediacontrol/);
  assert.match(teks, /\.grouplock/);
});

test('M21: key tak dikenal ditolak + daftar key; key command khusus diarahkan', async () => {
  const GID_KEY = '1203635@g.us';
  const o = org.createOrganization('Org Key', '628999');
  const ws = o && org.addWorkspace(o.id, 'WS Key', '628999');
  if (ws) org.addGroup(ws.id, GID_KEY, 'Grup Uji');
  const ctxChat = { m: { chat: GID_KEY, key: { id: 'x' } } };

  const asing = buatCtx({ ...ctxChat, args: ['set', 'foo', 'on'] });
  await orgCmd.handle(asing.ctx);
  assert.match(asing.sent.reply[0], /tidak dikenal/);
  assert.match(asing.sent.reply[0], /antilink/);

  // key bersarang / basis-only → diarahkan ke command khusus, bukan disimpan
  const nested = buatCtx({ ...ctxChat, args: ['set', 'mediaControl', 'image', 'off'] });
  await orgCmd.handle(nested.ctx);
  assert.match(nested.sent.reply[0], /\.mediacontrol/);
  // tetap objek kosong bawaan — tidak ada overlay yang tersimpan
  assert.deepEqual(org.getGroupConfig(GID_KEY).mediaControl, {});

  const lock = buatCtx({ ...ctxChat, args: ['set', 'locked', 'on'] });
  await orgCmd.handle(lock.ctx);
  assert.match(lock.sent.reply[0], /\.grouplock/);
});

test('M21: value tidak diisi → bantuan key itu; nilai invalid ditolak dengan contoh', async () => {
  const GID_VAL = '1203636@g.us';
  const o = org.createOrganization('Org Val', '628999');
  const ws = o && org.addWorkspace(o.id, 'WS Val', '628999');
  if (ws) org.addGroup(ws.id, GID_VAL, 'Grup Uji');
  const ctxChat = { m: { chat: GID_VAL, key: { id: 'x' } } };

  // value kosong = bantuan (bukan hapus diam-diam) — config tak berubah
  const kosong = buatCtx({ ...ctxChat, args: ['set', 'antiflood'] });
  await orgCmd.handle(kosong.ctx);
  assert.match(kosong.sent.reply[0], /Key \*antiflood\*/);
  assert.match(kosong.sent.reply[0], /on \| off/);
  assert.equal(org.getGroupConfig(GID_VAL).antiflood, false);

  const salah = buatCtx({ ...ctxChat, args: ['set', 'antiflood', 'mungkin'] });
  await orgCmd.handle(salah.ctx);
  assert.match(salah.sent.reply[0], /harus on \| off/);

  const jamSalah = buatCtx({ ...ctxChat, args: ['set', 'quietStart', '99'] });
  await orgCmd.handle(jamSalah.ctx);
  assert.match(jamSalah.sent.reply[0], /jam 0-23/);
});

test('M21: punishment string → objek ambang; case-insensitive key', async () => {
  const GID_PUN = '1203637@g.us';
  const o = org.createOrganization('Org Pun', '628999');
  const ws = o && org.addWorkspace(o.id, 'WS Pun', '628999');
  if (ws) org.addGroup(ws.id, GID_PUN, 'Grup Uji');
  const ctxChat = { m: { chat: GID_PUN, key: { id: 'x' } } };

  const pun = buatCtx({ ...ctxChat, args: ['set', 'punishment', 'warn:2', 'mute:4', 'kick:6'] });
  await orgCmd.handle(pun.ctx);
  assert.match(pun.sent.reply[0], /tersimpan/);
  assert.deepEqual(org.getGroupConfig(GID_PUN).punishment, { warn: 2, mute: 4, kick: 6 });

  const punSalah = buatCtx({ ...ctxChat, args: ['set', 'punishment', 'warn:9', 'mute:1'] });
  await orgCmd.handle(punSalah.ctx);
  assert.match(punSalah.sent.reply[0], /urut naik/);

  // key case-insensitive → tersimpan dengan nama kanonik
  const casing = buatCtx({ ...ctxChat, args: ['set', 'antilinkstrict', 'on'] });
  await orgCmd.handle(casing.ctx);
  assert.equal(org.getGroupConfig(GID_PUN).antilinkStrict, true);
});

test('.org set di grup tak terdaftar → ditolak', async () => {
  const GID_BEBAS = '1203633@g.us';
  const { ctx, sent } = buatCtx({
    m: { chat: GID_BEBAS, key: { id: 'x' } },
    args: ['set', 'antilink', 'on'],
  });
  await orgCmd.handle(ctx);
  assert.match(sent.reply[0], /belum terdaftar/);
});

test('.org lepas → config organisasi tidak berlaku lagi', async () => {
  const GID_LEPAS = '1203634@g.us';
  const o = org.createOrganization('Org Lepas', '628999');
  assert.ok(o);
  const ws = org.addWorkspace(o.id, 'WS Lepas', '628999');
  assert.ok(ws);
  org.addGroup(ws.id, GID_LEPAS, 'Grup Uji');
  org.updateGroupConfig(GID_LEPAS, { antilink: true });

  const { ctx, sent } = buatCtx({
    m: { chat: GID_LEPAS, key: { id: 'x' } },
    args: ['lepas'],
  });
  await orgCmd.handle(ctx);
  assert.match(sent.reply[0], /dilepaskan/);
  assert.equal(org.resolveGroupOrg(GID_LEPAS), null);
});

test('.org setorg → semua grup dalam org; .org setws menimpa satu workspace', async () => {
  const o = org.createOrganization('Org Level Cmd', '628999');
  assert.ok(o);
  const ws1 = org.addWorkspace(o.id, 'WS L1', '628999');
  const ws2 = org.addWorkspace(o.id, 'WS L2', '628999');
  assert.ok(ws1 && ws2);
  org.addGroup(ws1.id, '1203640@g.us', 'G1');
  org.addGroup(ws2.id, '1203641@g.us', 'G2');

  const setorg = buatCtx({
    m: { chat: '1203640@g.us', key: { id: 'x' } },
    args: ['setorg', 'antilink', 'on'],
  });
  await orgCmd.handle(setorg.ctx);
  assert.match(setorg.sent.reply[0], /semua grup di organisasi ini/);
  assert.equal(org.getGroupConfig('1203641@g.us').antilink, true);

  const setws = buatCtx({
    m: { chat: '1203641@g.us', key: { id: 'x' } },
    args: ['setws', 'antilink', 'off'],
  });
  await orgCmd.handle(setws.ctx);
  assert.match(setws.sent.reply[0], /workspace ini/);
  // ws2 menimpa org untuk dirinya; ws1 tetap ikut config org
  assert.equal(org.getGroupConfig('1203641@g.us').antilink, false);
  assert.equal(org.getGroupConfig('1203640@g.us').antilink, true);
});

test('subcommand tidak dikenal → bantuan', async () => {
  const { ctx, sent } = buatCtx({ args: ['apalah'] });
  const handled = await orgCmd.handle(ctx);
  assert.equal(handled, true);
  assert.match(sent.reply[0], /Kelola Organisasi/);
});
