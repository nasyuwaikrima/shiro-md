// Test FAQ auto-reply grup premium: sanitasi data, pencocokan kata utuh,
// command .faq, backup/restore, dan balasan siap kirim.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { importWithTestData } from '../helper.js';

const { groups, group } = await importWithTestData([
  'src/lib/groups.js',
  'src/commands/group.js',
]);

const JID = 'g-faq@g.us';

function buatCtx(text, overrides = {}) {
  /** @type {{ reply: string[], adminAlert: string[], premium: string[] }} */
  const sent = { reply: [], adminAlert: [], premium: [] };
  const parts = String(text).trim().split(/\s+/).filter(Boolean);
  const ctx = {
    m: { chat: JID, key: { id: 'x' }, sender: 'admin1@s.whatsapp.net' },
    sock: { sendMessage: async () => ({ key: { id: 'y' } }) },
    text: parts.slice(1).join(' '),
    args: parts.slice(1),
    command: 'faq',
    isGroup: true,
    isOwner: false,
    isAdmins: true,
    isBotAdmins: true,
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

test('sanitizeFaq: key lowercase, dedup, buang kosong, cap jawaban', () => {
  const faq = groups.sanitizeFaq({
    enabled: true,
    items: [
      { key: '  Jam Buka ', answer: ' 08.00–20.00 ' },
      { key: 'jam buka', answer: 'duplikat' },
      { key: '', answer: 'tanpa key' },
      { key: 'x', answer: 'a'.repeat(900) },
    ],
  });
  assert.equal(faq.enabled, true);
  assert.equal(faq.items.length, 2);
  assert.deepEqual(faq.items[0], { key: 'jam buka', answer: '08.00–20.00' });
  assert.equal(faq.items[1].answer.length, groups.FAQ_MAX_ANSWER);
});

test('matchFaq: utuh per kata, case-insensitive, frasa terpanjang menang', () => {
  const items = [
    { key: 'harga', answer: 'Mulai 50rb' },
    { key: 'harga grosir', answer: 'Hubungi admin' },
  ];
  assert.equal(groups.matchFaq('Berapa HARGA grosir?', items)?.answer, 'Hubungi admin');
  assert.equal(groups.matchFaq('harga', items)?.answer, 'Mulai 50rb');
  assert.equal(groups.matchFaq('hargailah', items), null);
  assert.equal(groups.matchFaq('', items), null);
});

test('getFaqReply: hanya menjawab saat enabled dan ada yang cocok', () => {
  const chat = 'g-faq-reply@g.us';
  groups.setFaq(chat, { items: [{ key: 'alamat', answer: 'Jl. Melati 3' }] });
  assert.equal(groups.getFaqReply(chat, 'alamat'), null); // masih OFF

  groups.setFaq(chat, { enabled: true });
  assert.equal(groups.getFaqReply(chat, 'minta alamat dong'), 'Jl. Melati 3');
  assert.equal(groups.getFaqReply(chat, 'alamatnya'), null);
  assert.equal(groups.getFaqReply(chat, 'halo'), null);
});

test('.faq: grup free ditolak dengan promo premium, non-admin ditolak', async () => {
  const free = buatCtx('faq add jam buka | Buka 08.00');
  await group.handle(free.ctx);
  assert.equal(free.sent.premium.length, 1);
  assert.match(free.sent.premium[0], /premium/i);

  groups.setGroupPremium(JID, null);
  const member = buatCtx('faq list', { isAdmins: false });
  await group.handle(member.ctx);
  assert.equal(member.sent.adminAlert.length, 1);
});

test('.faq: admin grup premium bisa add, list, del, on/off, clear', async () => {
  const chat = 'g-faq-cmd@g.us';
  groups.setGroupPremium(chat, null);

  const add = buatCtx('faq add Jam Buka | Buka 08.00-20.00', { m: { chat } });
  await group.handle(add.ctx);
  assert.match(add.sent.reply[0], /FAQ ditambahkan \(1\/50\)/);

  const dup = buatCtx('faq add jam buka | lain', { m: { chat } });
  await group.handle(dup.ctx);
  assert.match(dup.sent.reply[0], /sudah ada/);

  const tanpaPisah = buatCtx('faq add cuma kata', { m: { chat } });
  await group.handle(tanpaPisah.ctx);
  assert.match(tanpaPisah.sent.reply[0], /Format: \.faq add/);

  const on = buatCtx('faq on', { m: { chat } });
  await group.handle(on.ctx);
  assert.match(on.sent.reply[0], /ON/);
  assert.equal(groups.getFaqReply(chat, 'jam buka'), 'Buka 08.00-20.00');

  const list = buatCtx('faq list', { m: { chat } });
  await group.handle(list.ctx);
  assert.match(list.sent.reply[0], /jam buka → Buka 08\.00-20\.00/);

  const del = buatCtx('faq del jam buka', { m: { chat } });
  await group.handle(del.ctx);
  assert.match(del.sent.reply[0], /Sisa 0 entri/);

  const delLagi = buatCtx('faq del jam buka', { m: { chat } });
  await group.handle(delLagi.ctx);
  assert.match(delLagi.sent.reply[0], /tidak ada/);

  const off = buatCtx('faq off', { m: { chat } });
  await group.handle(off.ctx);
  assert.match(off.sent.reply[0], /OFF/);
});

test('.faq: backup/restore ikut membawa data FAQ', () => {
  const chat = 'g-faq-backup@g.us';
  groups.setFaq(chat, {
    enabled: true,
    items: [{ key: 'cs', answer: 'Admin saja' }],
  });
  const backup = groups.exportGroupBackup(chat);
  assert.equal(backup.config.faq.enabled, true);

  groups.setFaq(chat, { enabled: false, items: [] });
  assert.equal(groups.getFaq(chat).items.length, 0);

  groups.importGroupBackup(chat, backup);
  const restored = groups.getFaq(chat);
  assert.equal(restored.enabled, true);
  assert.deepEqual(restored.items, [{ key: 'cs', answer: 'Admin saja' }]);
});
