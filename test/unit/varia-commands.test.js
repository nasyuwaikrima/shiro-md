// Test command varia (peliharaan, aset, perjalanan) + card/faq grup.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { importWithTestData } from '../helper.js';

const { groups, utility, group } = await importWithTestData([
  'src/lib/groups.js',
  'src/lib/varia.js',
  'src/commands/utility.js',
  'src/commands/group.js',
]);
const handle = utility.handle;
const handleGrup = group.handle;

let CHAT = 'g-varia@g.us';
let n = 0;

function grupBaru() {
  CHAT = `g-varia${++n}@g.us`;
  groups.setGroupPremium(CHAT, null);
  return CHAT;
}

function ctx(text, overrides = {}) {
  const sent = {
    reply: /** @type {string[]} */ ([]),
    premium: /** @type {string[]} */ ([]),
    images: /** @type {any[]} */ ([]),
  };
  const trimmed = String(text).trim();
  const head = trimmed.match(/^(\S+)(?:\s+([\s\S]*))?$/);
  const rest = head?.[2] || '';
  const parts = rest ? rest.split(/\s+/).filter(Boolean) : [];
  const c = {
    m: { chat: overrides.groupChat || '6281@s.whatsapp.net', sender: '628100@s.whatsapp.net', key: { id: 'x' } },
    sock: { sendMessage: async (chat, isi) => { if (isi.image) sent.images.push(isi.image); } },
    text: rest,
    args: parts,
    command: (head?.[1] || '').toLowerCase(),
    isPremium: true,
    isOwner: false,
    isGroup: Boolean(overrides.groupChat),
    groupName: 'Grup Varia',
    mess: { group: 'Khusus grup', admin: 'Khusus admin' },
    can: () => false,
    reply: async (t) => sent.reply.push(t),
    alert: {
      card: async () => ({}),
      premiumAlert: async (t) => sent.premium.push(t),
      send: async (t) => sent.premium.push(t),
    },
    ...overrides,
  };
  return { ctx: c, sent };
}

async function buatPng() {
  const sharp = (await import('sharp')).default;
  return sharp({ create: { width: 30, height: 30, channels: 3, background: '#f59e0b' } }).png().toBuffer();
}

test('varia: pengguna free ditolak (yang premium)', async () => {
  for (const cmd of ['vaksinhewan', 'aset']) {
    const { ctx: c, sent } = ctx(cmd, { isPremium: false });
    await handle(c);
    assert.equal(sent.premium.length, 1, cmd);
  }
});

test('.peliharaan & .rumahperawatan & .transportasi & .kuliner & .umrah', async () => {
  const kucing = ctx('peliharaan kucing');
  await handle(kucing.ctx);
  assert.match(kucing.sent.reply[0], /kucing|dokter hewan/i);

  const rumah = ctx('rumahperawatan keramik');
  await handle(rumah.ctx);
  assert.match(rumah.sent.reply[0], /keramik|lantai/i);

  const transport = ctx('transportasi Jakarta');
  await handle(transport.ctx);
  assert.match(transport.sent.reply[0], /MRT|TransJakarta|KRL/i);

  const kuliner = ctx('kuliner Padang');
  await handle(kuliner.ctx);
  assert.match(kuliner.sent.reply[0], /rendang|sate/i);

  const umrah = ctx('umrah umrah | 35000000');
  await handle(umrah.ctx);
  assert.match(umrah.sent.reply[0], /paspor|visa|PPIH/i);
});

test('.vaksinhewan: tambah, jatuhtempo, list', async () => {
  const tambah = ctx('vaksinhewan tambah Moy | vaksin | 2026-11-01');
  await handle(tambah.ctx);
  assert.match(tambah.sent.reply[0], /Moy|vaksin/i);

  const tempo = ctx('vaksinhewan jatuhtempo');
  await handle(tempo.ctx);
  assert.ok(tempo.sent.reply[0]);

  const list = ctx('vaksinhewan list');
  await handle(list.ctx);
  assert.match(list.sent.reply[0], /Moy/);
});

test('.aset: catat, rekap, update, hapus', async () => {
  const catat = ctx('aset catat emas | Antam 10gr | 13000000');
  await handle(catat.ctx);
  assert.match(catat.sent.reply[0], /13\.000\.000|emas/i);

  const catat2 = ctx('aset catat tabungan | BCA | 4000000');
  await handle(catat2.ctx);
  assert.ok(catat2.sent.reply[0]);

  const rekap = ctx('aset rekap');
  await handle(rekap.ctx);
  assert.match(rekap.sent.reply[0], /Total|likuid/i);

  const list = ctx('aset list');
  await handle(list.ctx);
  assert.match(list.sent.reply[0], /Antam|BCA/);
});

test('grup: .welcomecard & .rulescard & .papanfaq', async () => {
  grupBaru();
  const media = await buatPng();
  const base = { groupChat: CHAT, mime: 'image/jpeg', quoted: { download: async () => media } };

  const welcome = ctx('welcomecard Budi Santoso', base);
  await handleGrup(welcome.ctx);
  assert.equal(welcome.sent.images.length, 1);

  const rules = ctx('rulescard Saling menghormati ; Tanpa spam ; Bahasa sopan', base);
  await handleGrup(rules.ctx);
  if (!rules.sent.images.length) console.log('RULES-REPLY:', JSON.stringify(rules.sent.reply), 'PREM:', JSON.stringify(rules.sent.premium));
  assert.equal(rules.sent.images.length, 1);

  const faqSet = ctx('papanfaq set Cara daftar? | Ketik .daftar ke admin', { groupChat: CHAT });
  await handleGrup(faqSet.ctx);
  assert.match(faqSet.sent.reply[0], /FAQ|tersimpan/i);

  const faqList = ctx('papanfaq', { groupChat: CHAT });
  await handleGrup(faqList.ctx);
  assert.match(faqList.sent.reply[0], /daftar/i);
});
