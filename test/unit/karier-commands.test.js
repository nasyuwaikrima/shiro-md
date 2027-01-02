// Test command karier & edukasi.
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

test('karier: pengguna free ditolak (yang premium)', async () => {
  for (const cmd of ['tps', 'toefl', 'outline', 'belajar', 'motivasi', 'rekomendasi']) {
    const { ctx: c, sent } = ctx(cmd, { isPremium: false });
    await handle(c);
    assert.equal(sent.premium.length, 1, cmd);
  }
});

test('.it: lookup, acak, error', async () => {
  const ok = ctx('it api');
  await handle(ok.ctx);
  assert.match(ok.sent.reply[0], /API|api/i);

  const acak = ctx('it acak');
  await handle(acak.ctx);
  assert.ok(acak.sent.reply[0].length > 20);

  const salah = ctx('it zzzqqq');
  await handle(salah.ctx);
  assert.match(salah.sent.reply[0], /❌/);
});

test('.tps: mulai, jawab, batal', async () => {
  const mulai = ctx('tps 3');
  await handle(mulai.ctx);
  assert.match(mulai.sent.reply[0], /1\/3|A\./);

  const jawab = ctx('tps A');
  await handle(jawab.ctx);
  assert.match(jawab.sent.reply[0], /Benar|Salah|2\/3/i);

  const batal = ctx('tps batal');
  await handle(batal.ctx);
  assert.match(batal.sent.reply[0], /dibatalkan|Tidak ada/);
});

test('.toefl: mulai & jawab', async () => {
  const mulai = ctx('toefl 2');
  await handle(mulai.ctx);
  assert.match(mulai.sent.reply[0], /A\./);

  const jawab = ctx('toefl B');
  await handle(jawab.ctx);
  assert.match(jawab.sent.reply[0], /Benar|Salah/i);
});

test('.outline & .belajar & .jurusan & .wawancara', async () => {
  const outline = ctx('outline dampak media sosial 4');
  await handle(outline.ctx);
  assert.match(outline.ctx ? outline.sent.reply[0] : '', /tesis|Tesis|paragraf|Paragraf/i);

  const belajar = ctx('belajar mtk,fisika 2027-06-15 3 60');
  await handle(belajar.ctx);
  assert.match(belajar.sent.reply[0], /mtk|fisika/i);

  const jurusan = ctx('jurusan informatika');
  await handle(jurusan.ctx);
  assert.match(jurusan.sent.reply[0], /informatika|Informatika/i);

  const cocok = ctx('jurusan cocok menulis');
  await handle(cocok.ctx);
  assert.match(cocok.sent.reply[0], /komunikasi|DKV/i);

  const wawancara = ctx('wawancara gaji');
  await handle(wawancara.ctx);
  assert.match(wawancara.sent.reply[0], /gaji|Gaji/i);
});

test('.motivasi & .rekomendasi: validasi & teks', async () => {
  const motivasi = ctx('motivasi Budi; Universitas Negeri; Statistika; S1 matematika IPK 3.5; Suka data; Rajin');
  await handle(motivasi.ctx);
  assert.match(motivasi.ctx ? motivasi.sent.reply[0] : '', /Budi/);
  assert.match(motivasi.sent.reply[0], /Statistika/);

  const kosong = ctx('motivasi ;;;');
  await handle(kosong.ctx);
  assert.match(kosong.sent.reply[0], /❌/);

  const rekomen = ctx('rekomendasi Budi; Pak Hasan; Kepala Lab; Dosen pembimbing; Teliti; Disiplin');
  await handle(rekomen.ctx);
  assert.match(rekomen.sent.reply[0], /Budi/);
  assert.match(rekomen.sent.reply[0], /Hasan/);
});
