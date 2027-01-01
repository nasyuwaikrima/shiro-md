// Test statistik chat grup lanjutan: agregasi pengirim, jam, kata populer,
// retensi, privasi file lokal, dan command .statistik.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { importWithTestData } from '../helper.js';

const { 'chat-stats': stats, groups, group } = await importWithTestData([
  'src/lib/chat-stats.js',
  'src/lib/groups.js',
  'src/commands/group.js',
]);

const DAY = 86_400_000;

function buatCtx(text, overrides = {}) {
  /** @type {{ reply: string[], adminAlert: string[], premium: string[] }} */
  const sent = { reply: [], adminAlert: [], premium: [] };
  const parts = String(text).trim().split(/\s+/).filter(Boolean);
  const ctx = {
    m: { chat: 'g-stats@g.us', key: { id: 'x' }, sender: 'admin1@s.whatsapp.net' },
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

test('recordChatMessage: agregasi pengirim, jam WIB, kata populer, tanpa simpan isi pesan', () => {
  const now = Date.UTC(2026, 11, 31, 13, 0, 0); // 20:00 WIB
  const chat = 'g-stats-rec@g.us';
  assert.equal(stats.recordChatMessage('628123@s.whatsapp.net', { now }), false);

  stats.recordChatMessage(chat, {
    sender: 'ani@s.whatsapp.net',
    name: 'Ani',
    text: 'Rapat kerja rapat kerja yang dan di',
    now,
  });
  stats.recordChatMessage(chat, {
    sender: 'ani@s.whatsapp.net',
    name: 'Ani Baru',
    text: 'Kerja sama tim produksi',
    now: now + 60_000,
  });
  stats.recordChatMessage(chat, {
    sender: 'budi@s.whatsapp.net',
    name: 'Budi',
    text: 'Produksi selesai',
    now: now + 120_000,
  });

  const s = stats.chatStats(chat, { days: 7, now: now + 180_000 });
  assert.equal(s.messages, 3);
  assert.equal(s.uniqueSenders, 2);
  assert.equal(s.activeDays, 1);
  assert.equal(s.topSenders[0].jid, 'ani@s.whatsapp.net');
  assert.equal(s.topSenders[0].count, 2);
  assert.equal(s.topSenders[0].name, 'Ani Baru');
  assert.equal(s.topHours[0].hour, 20);
  assert.equal(s.topHours[0].count, 3);
  const words = Object.fromEntries(s.topWords.map((w) => [w.word, w.count]));
  assert.equal(words.kerja, 3);
  assert.equal(words.rapat, 2);
  assert.equal(words.produksi, 2);
  assert.equal('yang' in words, false);
  assert.equal('dan' in words, false);

  const raw = readFileSync(join(String(process.env.SHIRO_DATA_DIR), 'chat-stats.json'), 'utf8');
  assert.equal(raw.includes('Rapat kerja'), false);
});

test('chatStats: filter window hari, isolasi chat, dan data kosong', () => {
  const now = Date.UTC(2026, 11, 31, 10, 0, 0);
  const chat = 'g-stats-window@g.us';
  stats.recordChatMessage(chat, {
    sender: 'a@s.whatsapp.net', name: 'A', text: 'lama sekali', now: now - 20 * DAY,
  });
  stats.recordChatMessage(chat, {
    sender: 'b@s.whatsapp.net', name: 'B', text: 'baru datang', now,
  });
  stats.recordChatMessage('g-stats-other@g.us', {
    sender: 'c@s.whatsapp.net', name: 'C', text: 'baru datang', now,
  });

  const pendek = stats.chatStats(chat, { days: 7, now });
  assert.equal(pendek.messages, 1);
  assert.equal(pendek.trackingSince, stats.chatStatsDayKey(now));
  assert.deepEqual(pendek.topSenders.map((x) => x.name), ['B']);

  const panjang = stats.chatStats(chat, { days: 30, now });
  assert.equal(panjang.messages, 2);
  assert.equal(panjang.trackingSince, stats.chatStatsDayKey(now - 20 * DAY));

  const kosong = stats.chatStats('g-tidak-ada@g.us', { days: 7, now });
  assert.equal(kosong.trackingSince, null);
  assert.equal(kosong.messages, 0);
  assert.deepEqual(kosong.topSenders, []);
});

test('extractWords & topWords: batas dan stopword', () => {
  const words = stats.extractWords('KERJA kerja, https://contoh.com dan YANG sama');
  assert.deepEqual(words, ['kerja', 'kerja', 'contoh']);
  const now = Date.UTC(2026, 11, 31, 10);
  const chat = 'g-stats-words@g.us';
  for (let i = 0; i < 5; i++) {
    stats.recordChatMessage(chat, {
      sender: 'a@s.whatsapp.net', text: 'mesin produksi kain', now,
    });
  }
  const top = stats.topWords(chat, { days: 7, limit: 2, now });
  assert.equal(top.length, 2);
  assert.equal(top[0].count, 5);
});

test('sweepChatStats: buang bucket lebih tua dari 30 hari', () => {
  const now = Date.UTC(2026, 11, 31, 10);
  const chat = 'g-stats-sweep@g.us';
  stats.recordChatMessage(chat, { sender: 'a@s.whatsapp.net', text: 'kuno', now: now - 40 * DAY });
  stats.recordChatMessage(chat, { sender: 'a@s.whatsapp.net', text: 'baru', now });
  assert.equal(stats.sweepChatStats(now), true);
  assert.equal(stats.sweepChatStats(now), false);
  const s = stats.chatStats(chat, { days: 30, now });
  assert.equal(s.messages, 1);
  assert.equal(readFileSync(join(String(process.env.SHIRO_DATA_DIR), 'chat-stats.json'), 'utf8').includes('kuno'), false);
});

test('.statistik: gate admin & grup premium, validasi hari, output ringkasan', async () => {
  const free = buatCtx('statistik 7');
  await group.handle(free.ctx);
  assert.equal(free.sent.premium.length, 1);

  const chat = 'g-stats-cmd@g.us';
  groups.setGroupPremium(chat, null);

  const member = buatCtx('statistik', { m: { chat }, isAdmins: false });
  await group.handle(member.ctx);
  assert.equal(member.sent.adminAlert.length, 1);

  const bad = buatCtx('statistik 99', { m: { chat } });
  await group.handle(bad.ctx);
  assert.match(bad.sent.reply[0], /Format: \.statistik/);

  const kosong = buatCtx('statistik', { m: { chat } });
  await group.handle(kosong.ctx);
  assert.match(kosong.sent.reply[0], /Belum ada data chat/);

  stats.recordChatMessage(chat, {
    sender: 'ani@s.whatsapp.net', name: 'Ani', text: 'rapat produksi rapat',
  });
  stats.recordChatMessage(chat, {
    sender: 'budi@s.whatsapp.net', name: 'Budi', text: 'produksi lancar',
  });
  const ada = buatCtx('statistik 7', { m: { chat } });
  await group.handle(ada.ctx);
  assert.match(ada.sent.reply[0], /Statistik chat \(7 hari\)/);
  assert.match(ada.sent.reply[0], /Total pesan: 2/);
  assert.match(ada.sent.reply[0], /1\. Ani — 1 pesan/);
  assert.match(ada.sent.reply[0], /rapat \(2\)/);
});
