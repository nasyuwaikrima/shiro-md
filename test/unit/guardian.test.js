// Test Guardian Engine Phase 1 — antispam, antiflood, antilink strict,
// warning & punishment engine, insiden, isolasi policy per grup.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { importWithTestData } from '../helper.js';

const { guardian, groups, subscription, incidents } = await importWithTestData([
  'src/lib/subscription-plan.js',
  'src/lib/subscription.js',
  'src/lib/groups.js',
  'src/lib/guardian.js',
  'src/lib/incidents.js',
]);

function aktifkanGrup(id, planId = 'group_monthly') {
  const sub = subscription.createSubscription({
    subjectType: 'group', subjectId: id, planId,
  });
  subscription.activateSubscription(sub.id);
}

const base = (chat, extra = {}) => ({
  chat,
  sender: 'pelanggar@s.whatsapp.net',
  target: 'pelanggar@s.whatsapp.net',
  isBotAdmin: true,
  text: 'halo',
  now: Date.now(),
  ...extra,
});

test('parsePunishment: valid, urutan salah ditolak, token liar ditolak', () => {
  assert.deepEqual(guardian.parsePunishment('warn:1 mute:3 kick:5'), {
    warn: 1, mute: 3, kick: 5,
  });
  assert.deepEqual(guardian.parsePunishment('warn:2 mute:4'), {
    warn: 2, mute: 4, kick: 5,
  });
  assert.equal(guardian.parsePunishment('warn:5 mute:2 kick:9'), null);
  assert.equal(guardian.parsePunishment('warn:0 mute:1 kick:2'), null);
  assert.equal(guardian.parsePunishment('ban:2'), null);
  assert.equal(guardian.parsePunishment(''), null);
});

test('grup free: guardian tidak bertindak walau policy tersimpan', () => {
  const chat = 'g-free@g.us';
  groups.setAntispam(chat, true);
  let now = Date.now();
  const texts = ['sama', 'sama', 'sama'];
  let hasil = null;
  for (const text of texts) {
    hasil = guardian.evaluate(base(chat, { text, now }));
    now += 500;
  }
  assert.equal(guardian.guardianActive(chat), false);
  assert.equal(hasil, null);
  assert.equal(guardian.warningCount(chat, 'pelanggar@s.whatsapp.net'), 0);
});

test('bot bukan admin / admin grup lolos: tidak ada tindakan tanpa hak', () => {
  const chat = 'g-rights@g.us';
  aktifkanGrup(chat);
  groups.setAntilink(chat, true);
  const link = { text: 'https://chat.whatsapp.com/abcdefgh' };

  assert.equal(guardian.evaluate(base(chat, { ...link, isBotAdmin: false })), null);
  assert.equal(guardian.evaluate(base(chat, { ...link, isAdmin: true })), null);
  assert.equal(guardian.warningCount(chat, 'pelanggar@s.whatsapp.net'), 0);

  const hasil = guardian.evaluate(base(chat, link));
  assert.equal(hasil.type, 'antilink');
  assert.equal(hasil.action, 'warn');
});

test('antilink strict: blokir semua URL; antilink biasa hanya link WA', () => {
  const chat = 'g-strict@g.us';
  aktifkanGrup(chat);
  groups.setAntilink(chat, true);
  // link non-WA lolos saat mode WA saja
  assert.equal(
    guardian.evaluate(base(chat, { sender: 'u1@s.whatsapp.net', text: 'cek https://contoh.com/promo' })),
    null,
  );

  groups.setAntilinkStrict(chat, true);
  assert.equal(groups.getGroup(chat).antilink, true);
  const hasil = guardian.evaluate(
    base(chat, { sender: 'u2@s.whatsapp.net', text: 'cek https://contoh.com/promo' }),
  );
  assert.equal(hasil.type, 'antilink_strict');
});

test('antispam: pesan sama 3x dalam jendela → warn; eskalasi warn→mute→kick', () => {
  const chat = 'g-spam@g.us';
  aktifkanGrup(chat);
  groups.setAntispam(chat, true);
  groups.setPunishment(chat, { warn: 1, mute: 3, kick: 5 });
  const sender = 'spammer@s.whatsapp.net';
  let now = Date.now();

  const actions = [];
  for (let i = 0; i < 5; i++) {
    // 3 pesan identik per siklus (repeat count tetap ≥ 3 setelahnya)
    for (let j = 0; j < 3; j++) {
      const hasil = guardian.evaluate(base(chat, { sender, target: sender, text: 'PROMO!!!', now }));
      now += 1000;
      if (hasil) {
        actions.push(hasil.action);
        break;
      }
    }
  }
  assert.deepEqual(actions, ['warn', 'warn', 'mute', 'mute', 'kick']);
  assert.equal(guardian.isMuted(chat, sender, now), true);
  assert.equal(guardian.warningCount(chat, sender, now), 5);

  // insiden terekam & bisa ditelusuri per member
  assert.equal(incidents.countByIncident('antispam', { chat, target: sender }), 5);
  assert.equal(guardian.listWarnings(chat, sender, now).length, 5);
});

test('antiflood: 8 pesan dalam 10 detik → deteksi; pesan biasa tidak', () => {
  const chat = 'g-flood@g.us';
  aktifkanGrup(chat);
  groups.setAntiflood(chat, true);
  const sender = 'flooder@s.whatsapp.net';
  const now = Date.now();

  for (let i = 0; i < 7; i++) {
    assert.equal(
      guardian.evaluate(base(chat, { sender, target: sender, text: `pesan ${i}`, now })),
      null,
    );
  }
  const hasil = guardian.evaluate(base(chat, { sender, target: sender, text: 'pesan 7', now }));
  assert.equal(hasil.type, 'antiflood');
  assert.equal(hasil.action, 'warn');
});

test('antispam: teks beda tidak dianggap spam', () => {
  const chat = 'g-beda@g.us';
  aktifkanGrup(chat);
  groups.setAntispam(chat, true);
  const sender = 'wajar@s.whatsapp.net';
  let now = Date.now();
  for (const text of ['satu', 'dua', 'tiga', 'empat']) {
    assert.equal(guardian.evaluate(base(chat, { sender, target: sender, text, now })), null);
    now += 2000;
  }
});

test('warning manual: tambah, lihat, cabut, kedaluwarsa otomatis', () => {
  const chat = 'g-warn@g.us';
  const target = 'anggota@s.whatsapp.net';
  const now = Date.now();
  assert.equal(guardian.addWarning(chat, target, { by: 'admin@s.whatsapp.net', reason: 'spam', now }), 1);
  assert.equal(guardian.addWarning(chat, target, { by: 'admin@s.whatsapp.net', reason: 'toxic', now }), 2);
  assert.equal(guardian.listWarnings(chat, target, now).length, 2);
  assert.equal(guardian.removeWarning(chat, target, { now }), 1);
  assert.equal(guardian.removeWarning(chat, target, { now }), 0);
  assert.equal(guardian.removeWarning(chat, target, { now }), -1);

  guardian.addWarning(chat, target, { by: 'admin@s.whatsapp.net', reason: 'lagi', now });
  const delapanHari = now + 8 * 86_400_000;
  assert.equal(guardian.warningCount(chat, target, delapanHari), 0);
});

test('mute internal: aktif sampai waktu habis, bisa dicabut', () => {
  const chat = 'g-mute@g.us';
  const target = 'diam@s.whatsapp.net';
  const now = Date.now();
  guardian.muteMember(chat, target, 60_000, { by: 'guardian', reason: 'spam', now });
  assert.equal(guardian.isMuted(chat, target, now + 1000), true);
  assert.equal(guardian.isMuted(chat, target, now + 60_001), false);
  assert.equal(guardian.getMute(chat, target, now), null);

  guardian.muteMember(chat, target, 60_000, { now });
  assert.equal(guardian.unmuteMember(chat, target), true);
  assert.equal(guardian.unmuteMember(chat, target), false);
});

test('policy terisolasi per grup & bisa diwariskan dari organisasi', async () => {
  const organization = await import('../../src/lib/organization.js');
  const gA = 'g-iso-a@g.us';
  const gB = 'g-iso-b@g.us';
  aktifkanGrup(gA);
  aktifkanGrup(gB);
  groups.setAntispam(gA, true);
  groups.setPunishment(gA, { warn: 2, mute: 4, kick: 6 });

  const a = guardian.guardianPolicy(gA);
  const b = guardian.guardianPolicy(gB);
  assert.equal(a.antispam, true);
  assert.equal(b.antispam, false);
  assert.deepEqual(a.punishment, { warn: 2, mute: 4, kick: 6 });
  assert.deepEqual(b.punishment, { warn: 1, mute: 3, kick: 5 });

  // Warisan organisasi → workspace → grup lewat getGroupConfig
  const org = organization.createOrganization('Komunitas', 'owner@s.whatsapp.net');
  assert.ok(org);
  const ws = organization.addWorkspace(org.id, 'Umum', 'admin@s.whatsapp.net');
  assert.ok(ws);
  organization.addGroup(ws.id, 'g-warisan@g.us', 'Grup Warisan');
  organization.updateOrgConfig(org.id, { antiflood: true });
  const warisan = guardian.guardianPolicy('g-warisan@g.us');
  assert.equal(warisan.antiflood, true);
  // override grup menang atas org
  organization.updateGroupConfig('g-warisan@g.us', { antiflood: false });
  assert.equal(guardian.guardianPolicy('g-warisan@g.us').antiflood, false);
});

test('phase 2: ban internal grup, unban, isolasi per grup, audit', () => {
  const chat = 'g-ban@g.us';
  const other = 'g-ban-lain@g.us';
  const target = 'banned@s.whatsapp.net';
  const rec = guardian.banMember(chat, target, { by: 'admin@s.whatsapp.net', reason: 'spam' });
  assert.equal(rec.reason, 'spam');
  assert.ok(guardian.getGroupBan(chat, target));
  assert.equal(guardian.getGroupBan(other, target), null); // isolasi grup
  assert.equal(incidents.listIncidents(10).some((i) => i.type === 'gbanned' && i.target === target), true);
  assert.equal(guardian.unbanMember(chat, target), true);
  assert.equal(guardian.unbanMember(chat, target), false);
  assert.equal(guardian.getGroupBan(chat, target), null);
});

test('phase 2: resetMember membersihkan warning, mute, ban sekaligus', () => {
  const chat = 'g-reset@g.us';
  const target = 'kotor@s.whatsapp.net';
  const now = Date.now();
  guardian.addWarning(chat, target, { by: 'admin@s.whatsapp.net', reason: 'a', now });
  guardian.muteMember(chat, target, 60_000, { by: 'admin@s.whatsapp.net', now });
  guardian.banMember(chat, target, { by: 'admin@s.whatsapp.net', reason: 'b', now });
  const before = guardian.resetMember(chat, target, { by: 'admin@s.whatsapp.net', now });
  assert.deepEqual(before, { warnings: 1, mute: true, ban: true });
  assert.equal(guardian.warningCount(chat, target, now), 0);
  assert.equal(guardian.isMuted(chat, target, now), false);
  assert.equal(guardian.getGroupBan(chat, target), null);
  // riwayat insiden tetap ada (audit tidak ikut terhapus)
  assert.ok(incidents.incidentsByTarget(chat, target, 10).some((i) => i.type === 'resetmember'));
});

test('phase 3: media control per jenis — admin/off/all, isolasi grup', () => {
  const chat = 'g-media@g.us';
  const other = 'g-media-lain@g.us';
  aktifkanGrup(chat);
  aktifkanGrup(other);
  groups.setMediaControl(chat, 'image', 'admin');
  groups.setMediaControl(chat, 'document', 'off');
  groups.setMediaControl(chat, 'sticker', 'all');

  const img = guardian.evaluate(base(chat, { sender: 'm1@s.whatsapp.net', mtype: 'imageMessage', text: '' }));
  assert.equal(img.type, 'content');
  assert.equal(img.action, 'warn');
  assert.match(img.reason, /image hanya boleh admin/);

  const doc = guardian.evaluate(base(chat, { sender: 'm2@s.whatsapp.net', mtype: 'documentMessage', text: '' }));
  assert.match(doc.reason, /document dinonaktifkan/);

  // sticker all → bebas
  assert.equal(
    guardian.evaluate(base(chat, { sender: 'm3@s.whatsapp.net', mtype: 'stickerMessage', text: '' })),
    null,
  );
  // admin grup bebas
  assert.equal(
    guardian.evaluate(base(chat, { sender: 'adm@s.whatsapp.net', isAdmin: true, mtype: 'imageMessage' })),
    null,
  );
  // grup lain tidak terpengaruh
  assert.equal(
    guardian.evaluate(base(other, { sender: 'm4@s.whatsapp.net', mtype: 'imageMessage', text: '' })),
    null,
  );
  // input liar ditolak
  assert.equal(groups.setMediaControl(chat, 'image', 'hacked'), null);
  assert.equal(groups.setMediaControl(chat, 'video', 'bebas'), null);
});

test('phase 3: text, forward, mention restriction', () => {
  const chat = 'g-teks@g.us';
  aktifkanGrup(chat);
  groups.setMediaControl(chat, 'text', 'admin');
  groups.setMediaControl(chat, 'forward', 'off');
  groups.setMediaControl(chat, 'mention', 'admin');

  const teks = guardian.evaluate(base(chat, { sender: 't1@s.whatsapp.net', text: 'halo semua' }));
  assert.equal(teks.type, 'content');
  assert.match(teks.reason, /text hanya boleh admin/);

  // media bukan teks → lolos aturan text (image bebas)
  assert.equal(
    guardian.evaluate(base(chat, { sender: 't2@s.whatsapp.net', mtype: 'imageMessage', text: '' })),
    null,
  );

  const fwd = guardian.evaluate(
    base(chat, { sender: 't3@s.whatsapp.net', mtype: 'imageMessage', text: '', forwarded: true }),
  );
  assert.match(fwd.reason, /forward dinonaktifkan/);

  const mention = guardian.evaluate(
    base(chat, { sender: 't4@s.whatsapp.net', mtype: 'imageMessage', text: '', mentionCount: 2 }),
  );
  assert.match(mention.reason, /mention hanya boleh admin/);
});

test('phase 4: rules, grouplock, backup & restore konfigurasi dengan validasi', () => {
  const chat = 'g-backup@g.us';
  const other = 'g-backup-lain@g.us';
  groups.setRules(chat, '1. Dilarang spam\n2. Dilarang link');
  groups.setLocked(chat, true);
  groups.setAntispam(chat, true);
  groups.setPunishment(chat, { warn: 2, mute: 4, kick: 6 });
  groups.setMediaControl(chat, 'image', 'admin');

  const backup = groups.exportGroupBackup(chat);
  assert.equal(backup.v, 1);
  assert.equal(backup.config.rules, '1. Dilarang spam\n2. Dilarang link');
  assert.equal(backup.config.locked, true);
  assert.equal(backup.config.mediaControl.image, 'admin');

  // restore ke grup lain — policy ikut pindah, grup asal tak tersentuh
  const restored = groups.importGroupBackup(other, backup);
  assert.ok(restored);
  assert.equal(restored.rules, backup.config.rules);
  assert.equal(restored.locked, true);
  assert.equal(restored.antispam, true);
  assert.deepEqual(restored.punishment, { warn: 2, mute: 4, kick: 6 });
  assert.equal(restored.mediaControl.image, 'admin');

  // input liar diabaikan, bukan crash
  const kotor = groups.importGroupBackup(other, {
    config: {
      punishment: { warn: 9, mute: 1, kick: 2 }, // urutan salah
      mediaControl: { image: 'hacked', video: 'off' },
      locked: 'ya',
    },
  });
  assert.ok(kotor);
  assert.deepEqual(kotor.punishment, { warn: 2, mute: 4, kick: 6 }); // tetap nilai sah sebelumnya
  assert.equal(kotor.mediaControl.image, 'admin');
  assert.equal(kotor.mediaControl.video, 'off');
  assert.equal(groups.importGroupBackup(other, null), null);
});

test('guardianStatus & sweep aman', () => {
  const chat = 'g-status@g.us';
  aktifkanGrup(chat);
  const s = guardian.guardianStatus(chat);
  assert.equal(s.active, true);
  assert.equal(s.mutes, 0);
  guardian.muteMember(chat, 'x@s.whatsapp.net', 1000, { now: Date.now() - 5000 });
  guardian.sweepGuardian(Date.now());
  assert.equal(guardian.listMutes(chat).length, 0);
});
