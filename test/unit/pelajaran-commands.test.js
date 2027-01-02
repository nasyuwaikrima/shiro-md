// Test command pelajaran & sains.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { importWithTestData } from '../helper.js';

const { utility } = await importWithTestData(['src/commands/utility.js']);
const handle = utility.handle;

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
    m: { chat: '6281@s.whatsapp.net', sender: '6281@s.whatsapp.net', key: { id: 'x' } },
    sock: { sendMessage: async () => ({}) },
    text: rest,
    args: parts,
    command: (head?.[1] || '').toLowerCase(),
    isPremium: true,
    isOwner: false,
    reply: async (t) => sent.reply.push(t),
    alert: {
      card: async () => ({}),
      premiumAlert: async (t) => sent.premium.push(t),
    },
    ...overrides,
  };
  return { ctx: c, sent };
}

test('pelajaran: pengguna free ditolak (yang premium)', async () => {
  for (const cmd of ['ujian', 'fisika']) {
    const { ctx: c, sent } = ctx(cmd, { isPremium: false });
    await handle(c);
    assert.equal(sent.premium.length, 1, cmd);
  }
});

test('.ujian: mulai, jawab, batal, validasi', async () => {
  const mulai = ctx('ujian smp9 matematika 2');
  await handle(mulai.ctx);
  assert.match(mulai.sent.reply[0], /A\./);

  const jawab = ctx('ujian A');
  await handle(jawab.ctx);
  assert.match(jawab.sent.reply[0], /Benar|Salah/i);

  const batal = ctx('ujian batal');
  await handle(batal.ctx);
  assert.match(batal.sent.reply[0], /dibatalkan|Tidak ada/);

  const salahJenjang = ctx('ujian kuliah mtk');
  await handle(salahJenjang.ctx);
  assert.match(salahJenjang.sent.reply[0], /❌/);
});

test('.rumus & .fisika & .unsur', async () => {
  const rumus = ctx('rumus lingkaran');
  await handle(rumus.ctx);
  assert.match(rumus.sent.reply[0], /2\s*π|πr|pi/i);

  const fisika = ctx('fisika kalor');
  await handle(fisika.ctx);
  assert.match(fisika.sent.reply[0], /Q|kalor|Kalor/i);

  const hitung = ctx('fisika hitung kecepatan s=100 t=2');
  await handle(hitung.ctx);
  assert.match(hitung.sent.reply[0], /50/);

  const unsur = ctx('unsur fe');
  await handle(unsur.ctx);
  assert.match(unsur.sent.reply[0], /26|Besi|besi/i);
});

test('.planet & .sejarahid & .sejarahdunia', async () => {
  const planet = ctx('planet bumi');
  await handle(planet.ctx);
  assert.match(planet.sent.reply[0], /Bumi|bumi/i);

  const sejarah = ctx('sejarahid 1945');
  await handle(sejarah.ctx);
  assert.match(sejarah.sent.reply[0], /1945/);
  assert.match(sejarah.sent.reply[0], /Kemerdekaan|Proklamasi|kemerdekaan/i);

  const rentang = ctx('sejarahid 1942-1949');
  await handle(rentang.ctx);
  assert.match(rentang.sent.reply[0], /◉/);

  const dunia = ctx('sejarahdunia 1945');
  await handle(dunia.ctx);
  assert.match(dunia.sent.reply[0], /1945/);
});
