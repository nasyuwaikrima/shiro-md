// Test word cloud & laporan mingguan grup: SVG aman/PNG valid, laporan
// gabungan, dan gate command admin + grup premium.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { importWithTestData } from '../helper.js';

const { wordcloud, 'chat-stats': stats, 'analytics-store': analytics, groups, group } =
  await importWithTestData([
    'src/lib/wordcloud.js',
    'src/lib/chat-stats.js',
    'src/lib/analytics-store.js',
    'src/lib/groups.js',
    'src/commands/group.js',
  ]);

const DAY = 86_400_000;
const NOW = Date.UTC(2026, 11, 31, 10, 0, 0);

function buatCtx(text, overrides = {}) {
  /** @type {{ reply: string[], adminAlert: string[], premium: string[], sent: any[] }} */
  const sent = { reply: [], adminAlert: [], premium: [], sent: [] };
  const parts = String(text).trim().split(/\s+/).filter(Boolean);
  const ctx = {
    m: { chat: 'g-laporan@g.us', key: { id: 'x' }, sender: 'admin1@s.whatsapp.net' },
    sock: {
      sendMessage: async (jid, payload, opts) => {
        sent.sent.push({ jid, payload, opts });
        return { key: { id: 'y' } };
      },
    },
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

test('buildWordCloudSvg: escape XML, ukuran mengikuti frekuensi, kosong → null', () => {
  assert.equal(wordcloud.buildWordCloudSvg([], {}), null);
  const svg = wordcloud.buildWordCloudSvg(
    [
      { word: '<rapat>', count: 10 },
      { word: 'produksi', count: 2 },
      { word: '', count: 5 },
      { word: 'nol', count: 0 },
    ],
    { title: 'Kata & Populer' },
  );
  assert.ok(svg);
  assert.equal(svg.includes('<rapat>'), false);
  assert.equal(svg.includes('&lt;rapat&gt;'), true);
  assert.equal(svg.includes('Kata &amp; Populer'), true);
  assert.equal(svg.includes('nol'), false);
  const sizes = [...svg.matchAll(/font-size="(\d+)"/g)].map((m) => Number(m[1]));
  assert.equal(sizes[1] > sizes[2], true);
});

test('renderWordCloudPng: buffer PNG valid dan stabil', async () => {
  const png = await wordcloud.renderWordCloudPng(
    [
      { word: 'rapat', count: 5 },
      { word: 'produksi', count: 3 },
    ],
    { title: 'Kata populer' },
  );
  assert.ok(Buffer.isBuffer(png));
  assert.deepEqual([...png.subarray(0, 4)], [0x89, 0x50, 0x4e, 0x47]);
  assert.equal(await wordcloud.renderWordCloudPng([], {}), null);
});

test('weeklyReport: gabungan chat stats dan agregat aktivitas', () => {
  const chat = 'g-laporan-lib@g.us';
  stats.recordChatMessage(chat, {
    sender: 'a@s.whatsapp.net', name: 'Ani', text: 'rapat rapat produksi', now: NOW,
  });
  analytics.recordCommand(chat, { now: NOW });
  analytics.recordMembership(chat, 'join', { count: 2, now: NOW });
  analytics.recordMembership(chat, 'leave', { now: NOW });
  analytics.recordIncidentMetric(chat, 'warn', { now: NOW });

  const rep = stats.weeklyReport(chat, { days: 7, now: NOW });
  assert.equal(rep.days, 7);
  assert.equal(rep.messages, 1);
  assert.equal(rep.commands, 1);
  assert.equal(rep.joins, 2);
  assert.equal(rep.leaves, 1);
  assert.equal(rep.incidents, 1);
  assert.equal(rep.topSenders[0].name, 'Ani');
  assert.equal(rep.topWords[0].word, 'rapat');

  const kosong = stats.weeklyReport('g-laporan-kosong@g.us', { days: 7, now: NOW });
  assert.equal(kosong.trackingSince, null);
});

test('.laporan: gate admin & premium, validasi hari, output ringkasan', async () => {
  const free = buatCtx('laporan');
  await group.handle(free.ctx);
  assert.equal(free.sent.premium.length, 1);

  const chat = 'g-laporan-cmd@g.us';
  groups.setGroupPremium(chat, null);

  const member = buatCtx('laporan', { m: { chat }, isAdmins: false });
  await group.handle(member.ctx);
  assert.equal(member.sent.adminAlert.length, 1);

  const bad = buatCtx('laporan 0', { m: { chat } });
  await group.handle(bad.ctx);
  assert.match(bad.sent.reply[0], /Format: \.laporan/);

  const kosong = buatCtx('laporan', { m: { chat } });
  await group.handle(kosong.ctx);
  assert.match(kosong.sent.reply[0], /Belum ada data untuk laporan/);

  stats.recordChatMessage(chat, {
    sender: 'ani@s.whatsapp.net', name: 'Ani', text: 'produksi batik', now: Date.now(),
  });
  analytics.recordMembership(chat, 'join', { now: Date.now() });
  const ada = buatCtx('laporan 7', { m: { chat } });
  await group.handle(ada.ctx);
  assert.match(ada.sent.reply[0], /Laporan grup \(7 hari\)/);
  assert.match(ada.sent.reply[0], /Join: 1/);
  assert.match(ada.sent.reply[0], /1\. Ani/);
  assert.match(ada.sent.reply[0], /\.wordcloud 7/);
});

test('.wordcloud: gate admin & premium, validasi hari, kirim gambar PNG', async () => {
  const free = buatCtx('wordcloud');
  await group.handle(free.ctx);
  assert.equal(free.sent.premium.length, 1);

  const chat = 'g-wc-cmd@g.us';
  groups.setGroupPremium(chat, null);

  const member = buatCtx('wordcloud', { m: { chat }, isAdmins: false });
  await group.handle(member.ctx);
  assert.equal(member.sent.adminAlert.length, 1);

  const bad = buatCtx('wc 31', { m: { chat } });
  await group.handle(bad.ctx);
  assert.match(bad.sent.reply[0], /Format: \.wordcloud/);

  const kosong = buatCtx('wc', { m: { chat } });
  await group.handle(kosong.ctx);
  assert.match(kosong.sent.reply[0], /Belum ada kata populer/);

  stats.recordChatMessage(chat, {
    sender: 'ani@s.whatsapp.net', name: 'Ani', text: 'batik tulis batik', now: Date.now(),
  });
  const kirim = buatCtx('wc 7', { m: { chat } });
  await group.handle(kirim.ctx);
  assert.equal(kirim.sent.sent.length, 1);
  assert.equal(kirim.sent.sent[0].jid, chat);
  assert.ok(Buffer.isBuffer(kirim.sent.sent[0].payload.image));
  assert.match(kirim.sent.sent[0].payload.caption, /Word cloud grup — 7 hari/);
  assert.deepEqual([...kirim.sent.sent[0].payload.image.subarray(0, 4)], [0x89, 0x50, 0x4e, 0x47]);
});
