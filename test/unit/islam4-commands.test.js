// Test command islam keluarga (user + grup).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { importWithTestData } from '../helper.js';

const { groups, utility, group } = await importWithTestData([
  'src/lib/groups.js',
  'src/lib/islam4.js',
  'src/commands/utility.js',
  'src/commands/group.js',
]);
const handle = utility.handle;
const handleGrup = group.handle;

let CHAT = 'g-islam4@g.us';
let n = 0;

function grupBaru() {
  CHAT = `g-islam4${++n}@g.us`;
  groups.setGroupPremium(CHAT, null);
  return CHAT;
}

function ctx(text, overrides = {}) {
  const sent = {
    reply: /** @type {string[]} */ ([]),
    premium: /** @type {string[]} */ ([]),
  };
  const trimmed = String(text).trim();
  const head = trimmed.match(/^(\S+)(?:\s+([\s\S]*))?$/);
  const rest = head?.[2] || '';
  const parts = rest ? rest.split(/\s+/).filter(Boolean) : [];
  const c = {
    m: { chat: overrides.groupChat || '6281@s.whatsapp.net', sender: '6281@s.whatsapp.net', key: { id: 'x' } },
    sock: { sendMessage: async () => ({}) },
    text: rest,
    args: parts,
    command: (head?.[1] || '').toLowerCase(),
    isPremium: true,
    isOwner: false,
    isGroup: Boolean(overrides.groupChat),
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

test('islam4: pengguna free ditolak (yang premium)', async () => {
  for (const cmd of ['tebaksurat', 'hafalan']) {
    const { ctx: c, sent } = ctx(cmd, { isPremium: false });
    await handle(c);
    assert.equal(sent.premium.length, 1, cmd);
  }
});

test('.nikahpanduan & .sakinah & .tarbiyah & .aqiqah', async () => {
  const nikah = ctx('nikahpanduan akad');
  await handle(nikah.ctx);
  assert.match(nikah.sent.reply[0], /Akad|syarat/i);

  const sakinah = ctx('sakinah makan');
  await handle(sakinah.ctx);
  assert.match(sakinah.ctx && sakinah.sent.reply[0], /doa|adab|Bismillah/i);

  const tarbiyah = ctx('tarbiyah 4-6');
  await handle(tarbiyah.ctx);
  assert.match(tarbiyah.sent.reply[0], /prinsip|aktivitas|4/i);

  const aqiqah = ctx('aqiqah putri');
  await handle(aqiqah.ctx);
  assert.match(aqiqah.sent.reply[0], /1 kambing|putri/i);
});

test('.walimah & .jamakqashar & .doamusafir & .adatnikah & .prosesi', async () => {
  const walimah = ctx('walimah 10000000 100');
  await handle(walimah.ctx);
  assert.match(walimah.ctx && walimah.sent.reply[0], /menu|Rp/i);

  const jamaq = ctx('jamakqashar qashar');
  await handle(jamaq.ctx);
  assert.match(jamaq.ctx && jamaq.sent.reply[0], /rakaat|zuhur|madzhab/i);

  const musafir = ctx('doamusafir sebelum');
  await handle(musafir.ctx);
  assert.match(musafir.ctx && musafir.sent.reply[0], /dua? doa|musafir|subhanalladzi/i);

  const adat = ctx('adatnikah Jawa');
  await handle(adat.ctx);
  assert.match(adat.ctx && adat.sent.reply[0], /Jawa|midodareni|siraman/i);

  const adatSalah = ctx('adatnikah Planet Vulkan');
  await handle(adatSalah.ctx);
  assert.match(adatSalah.sent.reply[0], /❌/);

  const prosesi = ctx('prosesi siraman');
  await handle(prosesi.ctx);
  assert.match(prosesi.ctx && prosesi.sent.reply[0], /siraman/i);
});

test('.tebaksurat: mulai, jawab, batal', async () => {
  const mulai = ctx('tebaksurat');
  await handle(mulai.ctx);
  assert.match(mulai.sent.reply[0], /A\./);

  const jawab = ctx('tebaksurat A');
  await handle(jawab.ctx);
  assert.match(jawab.sent.reply[0], /Benar|Salah/);

  const batal = ctx('tebaksurat batal');
  await handle(batal.ctx);
  assert.match(batal.sent.reply[0], /dibatalkan|Tidak ada/);
});

test('.hafalan: set, murajaah, status', async () => {
  const set = ctx('hafalan set 30 | Al-Mulk | 1-30');
  await handle(set.ctx);
  assert.match(set.sent.reply[0], /Al-Mulk/);

  const idMatch = set.sent.reply[0].match(/[a-z]{3,6}-\w+/)?.[0] || '';
  const murajaah = ctx(`hafalan murajaah ${idMatch}`);
  await handle(murajaah.ctx);
  assert.ok(murajaah.sent.reply[0]);

  const status = ctx('hafalan status');
  await handle(status.ctx);
  assert.match(status.ctx && status.sent.reply[0], /Al-Mulk|streak|murajaah/i);
});

test('grup: .ramadankeluarga & .talikasih', async () => {
  grupBaru();
  const base = { groupChat: CHAT };
  const set = ctx('ramadankeluarga set 7', base);
  await handleGrup(set.ctx);
  assert.match(set.sent.reply[0], /Ramadan|7 hari/i);

  const cekin = ctx('ramadankeluarga cekin sahur', base);
  await handleGrup(cekin.ctx);
  assert.ok(cekin.sent.reply[0]);

  const status = ctx('ramadankeluarga status', base);
  await handleGrup(status.ctx);
  assert.match(status.sent.reply[0], /sahur|progres/i);

  const talikasih = ctx('talikasih catat Haji Amir | 500000 | amplop', base);
  await handleGrup(talikasih.ctx);
  assert.match(talikasih.sent.reply[0], /500\.000|Amir/i);

  const rekap = ctx('talikasih rekap', base);
  await handleGrup(rekap.ctx);
  assert.match(rekap.sent.reply[0], /500\.000|Amir/i);
});
