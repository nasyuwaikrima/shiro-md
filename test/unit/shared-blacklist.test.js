// Test shared blacklist antar grup: normalisasi target, store persisten,
// opt-in per grup (groups.json + backup/restore), dan command .blacklist.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { importWithTestData } from '../helper.js';

const { groups, 'shared-blacklist': bl, group } = await importWithTestData([
  'src/lib/groups.js',
  'src/lib/shared-blacklist.js',
  'src/commands/group.js',
]);

test('normalizeSharedTarget: nomor lokal → 62, JID dipertahankan, invalid null', () => {
  assert.equal(bl.normalizeSharedTarget('0812-3456-789'), '628123456789@s.whatsapp.net');
  assert.equal(bl.normalizeSharedTarget('+62 812 3456 789'), '628123456789@s.whatsapp.net');
  assert.equal(bl.normalizeSharedTarget('62812@s.whatsapp.net'), '62812@s.whatsapp.net');
  assert.equal(bl.normalizeSharedTarget('ABC123@LID'), 'abc123@lid');
  assert.equal(bl.normalizeSharedTarget('12345'), null);
  assert.equal(bl.normalizeSharedTarget(''), null);
  assert.equal(bl.normalizeSharedTarget(null), null);
});

test('addSharedBan/get/remove/list: upsert per JID, urut terbaru, field dibatasi', () => {
  const now = 1_700_000_000_000;
  assert.equal(bl.addSharedBan('', { reason: 'x' }), null);
  assert.equal(bl.getSharedBan('bukan nomor'), null);
  assert.equal(bl.removeSharedBan('628999999999'), false);

  const first = bl.addSharedBan('081234567890', {
    reason: `  spam ${'x'.repeat(300)}  `,
    by: 'admin1@s.whatsapp.net',
    sourceChat: 'g-a@g.us',
    sourceName: 'Grup A',
    now,
  });
  assert.equal(first.jid, '6281234567890@s.whatsapp.net');
  assert.equal(first.reason.length, bl.MAX_SHARED_REASON);
  assert.ok(first.reason.startsWith('spam'));
  assert.equal(first.at, now);
  assert.equal(first.updatedAt, now);
  assert.equal(first.sourceName, 'Grup A');

  const second = bl.addSharedBan('082222222222', {
    reason: 'link',
    by: 'admin2@s.whatsapp.net',
    sourceChat: 'g-b@g.us',
    sourceName: 'Grup B',
    now: now + 1000,
  });
  assert.equal(bl.countSharedBans(), 2);
  assert.deepEqual(
    bl.listSharedBans(10).map((x) => x.jid),
    [second.jid, first.jid],
  );
  assert.deepEqual(bl.listSharedBans(1).map((x) => x.jid), [second.jid]);

  // Update entri yang sama → jumlah tetap, alasan & waktu berganti.
  const updated = bl.addSharedBan('6281234567890', {
    reason: 'alasan baru',
    by: 'admin3@s.whatsapp.net',
    sourceChat: 'g-c@g.us',
    sourceName: 'Grup C',
    now: now + 5000,
  });
  assert.equal(bl.countSharedBans(), 2);
  assert.equal(updated.reason, 'alasan baru');
  assert.equal(bl.getSharedBan('081234567890')?.sourceName, 'Grup C');
  assert.deepEqual(
    bl.listSharedBans(10).map((x) => x.jid),
    [updated.jid, second.jid],
  );

  assert.equal(bl.removeSharedBan('081234567890', { by: 'admin3@s.whatsapp.net' }), true);
  assert.equal(bl.getSharedBan('6281234567890'), null);
  assert.equal(bl.removeSharedBan('081234567890'), false);
  assert.equal(bl.countSharedBans(), 1);
});

test('opt-in per grup tersimpan di groups.json dan ikut backup/restore', () => {
  const a = 'g-bl-a@g.us';
  const b = 'g-bl-b@g.us';
  assert.equal(groups.isSharedBlacklistEnabled(a), false);
  assert.equal(groups.setSharedBlacklist(a, true), true);
  assert.equal(groups.isSharedBlacklistEnabled(a), true);
  assert.equal(groups.setSharedBlacklist(a, false), false);
  assert.equal(groups.isSharedBlacklistEnabled(a), false);

  groups.setSharedBlacklist(a, true);
  const backup = groups.exportGroupBackup(a);
  assert.equal(backup.config.sharedBlacklist, true);
  assert.equal(groups.isSharedBlacklistEnabled(b), false);
  groups.importGroupBackup(b, backup);
  assert.equal(groups.isSharedBlacklistEnabled(b), true);

  // Restore backup lama tanpa key sharedBlacklist tidak mengubah nilai.
  groups.importGroupBackup(b, { v: 1, config: { antilink: true } });
  assert.equal(groups.isSharedBlacklistEnabled(b), true);
});

function buatCtx(text, overrides = {}) {
  /** @type {{ reply: string[], adminAlert: string[], premium: string[] }} */
  const sent = { reply: [], adminAlert: [], premium: [] };
  const parts = String(text).trim().split(/\s+/).filter(Boolean);
  const ctx = {
    m: { chat: 'g-bl@g.us', key: { id: 'x' }, sender: 'admin1@s.whatsapp.net' },
    sock: { sendMessage: async () => ({ key: { id: 'y' } }) },
    text: parts.slice(1).join(' '),
    args: parts.slice(1),
    command: parts[0].toLowerCase(),
    isGroup: true,
    isOwner: false,
    isAdmins: true,
    isBotAdmins: true,
    senderPn: 'admin1@s.whatsapp.net',
    pushname: 'Admin',
    botNumber: '628000000000@s.whatsapp.net',
    groupName: 'Grup Uji',
    mess: { group: 'Khusus grup', admin: 'Khusus admin' },
    can: () => false,
    reply: async (t) => sent.reply.push(t),
    alert: {
      send: async (msg, title) => sent.adminAlert.push(title || msg),
      premiumAlert: async (msg) => sent.premium.push(msg),
      card: async () => ({}),
    },
    ...overrides,
  };
  return { ctx, sent };
}

test('.blacklist: grup free ditolak, member biasa tidak bisa kelola', async () => {
  const free = buatCtx('blacklist');
  await group.handle(free.ctx);
  assert.equal(free.sent.premium.length, 1);

  const chat = 'g-bl-admin@g.us';
  groups.setGroupPremium(chat, null);
  const member = buatCtx('blacklist on', {
    m: { chat, key: { id: 'x' }, sender: 'member@s.whatsapp.net' },
    isAdmins: false,
    senderPn: 'member@s.whatsapp.net',
  });
  await group.handle(member.ctx);
  assert.equal(member.sent.adminAlert.length, 1);
  assert.equal(member.sent.reply.length, 0);
});

test('.blacklist: toggle on/off, status, dan grup organisasi boleh opt-in', async () => {
  const chat = 'g-bl-toggle@g.us';
  groups.setGroupPremium(chat, null);

  const status = buatCtx('blacklist', { m: { chat, key: { id: 'x' }, sender: 'admin1@s.whatsapp.net' } });
  await group.handle(status.ctx);
  assert.match(status.sent.reply[0], /Status grup ini: NONAKTIF/);
  assert.match(status.sent.reply[0], /Format:/);

  const on = buatCtx('blacklist on', { m: { chat, key: { id: 'x' }, sender: 'admin1@s.whatsapp.net' } });
  await group.handle(on.ctx);
  assert.match(on.sent.reply[0], /AKTIF di grup ini/);
  assert.match(on.sent.reply[0], /false positive/);
  assert.equal(groups.isSharedBlacklistEnabled(chat), true);

  const status2 = buatCtx('blacklist status', { m: { chat, key: { id: 'x' }, sender: 'admin1@s.whatsapp.net' } });
  await group.handle(status2.ctx);
  assert.match(status2.sent.reply[0], /Status grup ini: AKTIF/);

  const off = buatCtx('blacklist off', { m: { chat, key: { id: 'x' }, sender: 'admin1@s.whatsapp.net' } });
  await group.handle(off.ctx);
  assert.match(off.sent.reply[0], /dinonaktifkan/);
  assert.equal(groups.isSharedBlacklistEnabled(chat), false);

  // Grup organisasi (tanpa tier premium) tetap boleh memakai fitur.
  const orgChat = 'g-bl-org@g.us';
  const orgOn = buatCtx('blacklist on', {
    m: { chat: orgChat, key: { id: 'x' }, sender: 'admin1@s.whatsapp.net' },
    organization: { id: 'org-1' },
  });
  await group.handle(orgOn.ctx);
  assert.match(orgOn.sent.reply[0], /AKTIF di grup ini/);
  assert.equal(groups.isSharedBlacklistEnabled(orgChat), true);

  const unknown = buatCtx('blacklist ngawur', { m: { chat, key: { id: 'x' }, sender: 'admin1@s.whatsapp.net' } });
  await group.handle(unknown.ctx);
  assert.match(unknown.sent.reply[0], /Subcommand tidak dikenal/);
});

test('.blacklist: add/del/cek/list lewat nomor, mention, validasi bot & kosong', async () => {
  const chat = 'g-bl-kelola@g.us';
  groups.setGroupPremium(chat, null);
  const base = { m: { chat, key: { id: 'x' }, sender: 'admin1@s.whatsapp.net' } };

  const kosong = buatCtx('blacklist cek 081333444555', base);
  await group.handle(kosong.ctx);
  assert.match(kosong.sent.reply[0], /tidak ada di blacklist bersama/);

  const add = buatCtx('blacklist add 081333444555 spam link', base);
  await group.handle(add.ctx);
  assert.match(add.sent.reply[0], /@6281333444555 masuk blacklist bersama/);
  assert.match(add.sent.reply[0], /Alasan: spam link/);
  assert.match(add.sent.reply[0], /belum aktif/);
  const rec = bl.getSharedBan('6281333444555');
  assert.equal(rec?.reason, 'spam link');
  assert.equal(rec?.sourceName, 'Grup Uji');

  const addUlang = buatCtx('blacklist add 081333444555 alasan baru', base);
  await group.handle(addUlang.ctx);
  assert.match(addUlang.sent.reply[0], /diperbarui di blacklist bersama/);
  assert.equal(bl.getSharedBan('6281333444555')?.reason, 'alasan baru');

  const addMention = buatCtx('blacklist add spam', {
    m: {
      chat,
      key: { id: 'x' },
      sender: 'admin1@s.whatsapp.net',
      mentionedJid: ['628444555666@s.whatsapp.net'],
    },
  });
  await group.handle(addMention.ctx);
  assert.match(addMention.sent.reply[0], /@628444555666 masuk blacklist bersama/);
  assert.equal(bl.getSharedBan('628444555666')?.reason, 'spam');

  const addDiri = buatCtx('blacklist add 628000000000', base);
  await group.handle(addDiri.ctx);
  assert.match(addDiri.sent.reply[0], /Bot tidak bisa ditambahkan/);

  const addKosong = buatCtx('blacklist add', base);
  await group.handle(addKosong.ctx);
  assert.match(addKosong.sent.reply[0], /Siapa yang mau ditambahkan/);

  const cek = buatCtx('blacklist cek 081333444555', base);
  await group.handle(cek.ctx);
  assert.match(cek.sent.reply[0], /Alasan: alasan baru/);
  assert.match(cek.sent.reply[0], /Sumber: Grup Uji/);
  assert.match(cek.sent.reply[0], /Oleh\s+: admin1/);

  const list = buatCtx('blacklist list', base);
  await group.handle(list.ctx);
  assert.match(list.sent.reply[0], /Blacklist Bersama/);
  assert.match(list.sent.reply[0], /@6281333444555 — alasan baru/);
  assert.match(list.sent.reply[0], /@628444555666 — spam/);

  const del = buatCtx('blacklist del 081333444555', base);
  await group.handle(del.ctx);
  assert.match(del.sent.reply[0], /dihapus dari blacklist bersama/);
  assert.equal(bl.getSharedBan('6281333444555'), null);

  const delLagi = buatCtx('blacklist hapus 081333444555', base);
  await group.handle(delLagi.ctx);
  assert.match(delLagi.sent.reply[0], /tidak ada di blacklist bersama/);
});
