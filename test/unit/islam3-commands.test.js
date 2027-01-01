// Test command islam praktik.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { importWithTestData } from '../helper.js';

const { islam3, utility } = await importWithTestData(['src/lib/islam3.js', 'src/commands/utility.js']);
const handle = utility.handle;
const USER = '62810@s.whatsapp.net';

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
    m: { chat: '6281@s.whatsapp.net', sender: USER, key: { id: 'x' } },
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

test('islam3: pengguna free ditolak (yang premium)', async () => {
  for (const cmd of ['islamkuis', 'jawabislam', 'catatpuasa', 'kurban']) {
    const { ctx: c, sent } = ctx(cmd, { isPremium: false });
    await handle(c);
    assert.equal(sent.premium.length, 1, cmd);
  }
});

test('.islamkuis & .jawabislam: siklus', async () => {
  const mulai = ctx('islamkuis fiqih 3');
  await handle(mulai.ctx);
  assert.match(mulai.sent.reply[0], /A\./);

  const jawab = ctx('jawabislam A');
  await handle(jawab.ctx);
  assert.match(jawab.sent.reply[0], /Benar|Salah/);

  const batal = ctx('islamkuis batal');
  await handle(batal.ctx);
  assert.match(batal.sent.reply[0], /dibatalkan|Tidak ada/);
});

test('.catatpuasa: sunnah, rekap, dobel, hapus', async () => {
  const catat = ctx('catatpuasa sunnah 2027-01-04 Senin');
  await handle(catat.ctx);
  assert.match(catat.sent.reply[0], /tercatat/i);

  const dobel = ctx('catatpuasa sunnah 2027-01-04');
  await handle(dobel.ctx);
  assert.match(dobel.sent.reply[0], /❌/);

  const rekap = ctx('catatpuasa rekap 2027');
  await handle(rekap.ctx);
  assert.match(rekap.sent.reply[0], /Sunnah|Qadha/i);

  const hapus = ctx('catatpuasa hapus 1');
  await handle(hapus.ctx);
  assert.match(hapus.sent.reply[0], /dihapus|Tidak/);
});

test('.kurban & .sunnah & .mahfudzot & .makhraj', async () => {
  const kurban = ctx('kurban 140 sapi 2');
  await handle(kurban.ctx);
  assert.match(kurban.sent.reply[0], /Rp |bagian|Bagian/i);

  const sunnah = ctx('sunnah dhuha');
  await handle(sunnah.ctx);
  assert.match(sunnah.sent.reply[0], /Dhuha|duha/i);

  const mahfudzot = ctx('mahfudzot 1');
  await handle(mahfudzot.ctx);
  assert.match(mahfudzot.sent.reply[0], /niyyat|niat/i);

  const makhraj = ctx('makhraj ba');
  await handle(makhraj.ctx);
  assert.match(makhraj.sent.reply[0], /bibir|makhraj|Makhraj/i);

  const kelompok = ctx('makhraj halqi');
  await handle(kelompok.ctx);
  assert.match(kelompok.sent.reply[0], /hamzah|أ|Halqi|halqi/i);

  const salah = ctx('kurban 5');
  await handle(salah.ctx);
  assert.match(salah.sent.reply[0], /❌/);
});
