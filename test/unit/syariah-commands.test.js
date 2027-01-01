// Test command keuangan syariah (utility + grup arisan/titipan).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { importWithTestData } from '../helper.js';

const { groups, utility, group } = await importWithTestData([
  'src/lib/groups.js',
  'src/lib/syariah.js',
  'src/commands/utility.js',
  'src/commands/group.js',
]);
const handle = utility.handle;
const handleGrup = group.handle;

let CHAT = 'g-syariah@g.us';
let n = 0;

function grupBaru() {
  CHAT = `g-syariah${++n}@g.us`;
  groups.setGroupPremium(CHAT, null);
  return CHAT;
}

function ctx(text, overrides = {}) {
  const sent = {
    reply: /** @type {string[]} */ ([]),
    premium: /** @type {string[]} */ ([]),
    adminAlert: /** @type {string[]} */ ([]),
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
    isGroup: true,
    mess: { group: 'Khusus grup', admin: 'Khusus admin' },
    can: () => false,
    reply: async (t) => sent.reply.push(t),
    alert: {
      card: async () => ({}),
      premiumAlert: async (t) => sent.premium.push(t),
      send: async (t) => sent.adminAlert.push(t),
    },
    ...overrides,
  };
  return { ctx: c, sent };
}

test('syariah: pengguna free ditolak (yang premium)', async () => {
  for (const cmd of ['murabahah', 'zakatku', 'sedekahku', 'investsyariah', 'qurban']) {
    const { ctx: c, sent } = ctx(`${cmd} 1000000`, { isPremium: false });
    await handle(c);
    assert.equal(sent.premium.length, 1, cmd);
  }
});

test('.murabahah & .mudharabah', async () => {
  const { ctx: c, sent } = ctx('murabahah 10000000 2000000 10 12');
  await handle(c);
  assert.match(sent.reply[0], /10\.800\.000|733\.333/);

  const { ctx: c2, sent: s2 } = ctx('mudharabah 10000000 40 2000000');
  await handle(c2);
  assert.match(s2.reply[0], /800\.000|1\.200\.000/);
});

test('.zakattani & .zakatternak', async () => {
  const { ctx: c, sent } = ctx('zakattani padi 1000 hujan');
  await handle(c);
  assert.match(sent.reply[0], /50|zakat/i);

  const { ctx: c2, sent: s2 } = ctx('zakatternak kambing 50');
  await handle(c2);
  assert.match(s2.reply[0], /1 kambing|wajib/i);

  const salah = ctx('zakattani padi 50 hujan');
  await handle(salah.ctx);
  assert.match(salah.sent.reply[0], /belum|nisab|tidak wajib/i);
});

test('.zakatku: catat, rekap, hapus', async () => {
  const { ctx: c, sent } = ctx('zakatku catat zakat 500000 momen');
  await handle(c);
  assert.match(sent.reply[0], /500\.000/);

  const rekap = ctx('zakatku rekap');
  await handle(rekap.ctx);
  assert.match(rekap.sent.reply[0], /zakat|total/i);

  const hapus = ctx('zakatku hapus zk-xxx');
  await handle(hapus.ctx);
  assert.ok(hapus.sent.reply[0]);
});

test('.wasiat & .qurban & .ribacek & .biayasekolah', async () => {
  const { ctx: c, sent } = ctx('wasiat 300000000 100000000');
  await handle(c);
  assert.match(sent.reply[0], /aman|1\/3|100\.000\.000/i);

  const qurban = ctx('qurban kambing 1 sapi 1');
  await handle(qurban.ctx);
  assert.match(qurban.sent.reply[0], /26\.800\.000|patungan/i);

  const riba = ctx('ribacek');
  await handle(riba.ctx);
  assert.match(riba.sent.reply[0], /riba|Riba|kartu|bunga/i);

  const sekolah = ctx('biayasekolah sd negeri provinsi');
  await handle(sekolah.ctx);
  assert.match(sekolah.sent.reply[0], /SD|Rp|per tahun/i);
});

test('.sedekahku & .investsyariah & .tabungankuliah & .nafkah', async () => {
  const target = ctx('sedekahku target 1000000');
  await handle(target.ctx);
  assert.match(target.sent.reply[0], /1\.000\.000/);

  const catat = ctx('sedekahku catat 100000 rutin');
  await handle(catat.ctx);
  assert.match(catat.sent.reply[0], /100\.000/);

  const progres = ctx('sedekahku');
  await handle(progres.ctx);
  assert.ok(progres.sent.reply[0].length > 5);

  const invest = ctx('investsyariah emas 2000000');
  await handle(invest.ctx);
  assert.match(invest.sent.reply[0], /2\.000\.000/);

  const rekap = ctx('investsyariah rekap');
  await handle(rekap.ctx);
  assert.ok(rekap.sent.reply[0].length > 5);

  const tabungan = ctx('tabungankuliah 10 10000000');
  await handle(tabungan.ctx);
  assert.match(tabungan.sent.reply[0], /18\.5|Rp/i);

  const nafkah = ctx('nafkah 5000000 makan=40 tabungan=20');
  await handle(nafkah.ctx);
  assert.match(nafkah.sent.reply[0], /alokasi|tabungan|nafkah/i);
});

test('.arisan & .titipan (grup premium)', async () => {
  grupBaru();
  const buat = ctx('arisan buat Sakinah 5 200000', { m: { chat: CHAT, sender: '628100@s.whatsapp.net', key: { id: 'x' } } });
  await handleGrup(buat.ctx);
  assert.match(buat.sent.reply[0], /Arisan Sakinah/);

  const ikut = ctx('arisan ikut Budi', { m: { chat: CHAT, sender: '628100@s.whatsapp.net', key: { id: 'x' } } });
  await handleGrup(ikut.ctx);
  assert.match(ikut.sent.reply[0], /Budi/);

  const status = ctx('arisan status', { m: { chat: CHAT, sender: '628100@s.whatsapp.net', key: { id: 'x' } } });
  await handleGrup(status.ctx);
  assert.match(status.sent.reply[0], /1\.000\.000|pot/i);

  const titipan = ctx('titipan masuk Budi 500000 patungan bakso', { m: { chat: CHAT, sender: '628100@s.whatsapp.net', key: { id: 'x' } } });
  await handleGrup(titipan.ctx);
  assert.match(titipan.sent.reply[0], /500\.000/);

  const saldo = ctx('titipan saldo', { m: { chat: CHAT, sender: '628100@s.whatsapp.net', key: { id: 'x' } } });
  await handleGrup(saldo.ctx);
  assert.match(saldo.sent.reply[0], /Budi|saldo|500/i);
});
