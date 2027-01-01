// Test dongeng anak lokal: bank cerita, resolve judul/nomor, sesi bertahap
// per paragraf + TTL, format bab, dan command premium .dongeng.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { importWithTestData } from '../helper.js';

const { dongeng, utility } = await importWithTestData([
  'src/lib/dongeng.js',
  'src/commands/utility.js',
]);

const CHAT = '62810@s.whatsapp.net';

test('Bank DONGENG: 6 cerita, 3+ paragraf, kategori dikenal', () => {
  assert.equal(dongeng.DONGENG.length, 6);
  assert.ok(
    dongeng.DONGENG.every(
      (d) => d.judul && d.kategori && d.paragraf.length >= 3 && d.paragraf.every((p) => p.length > 40),
    ),
  );
  assert.ok(dongeng.DONGENG.some((d) => d.kategori === 'Nusantara'));
  assert.ok(dongeng.DONGENG.some((d) => d.kategori === 'Fabel'));
});

test('resolveDongeng & randomDongeng: judul, sebagian, nomor, dan acak', () => {
  assert.equal(dongeng.resolveDongeng('Timun Mas').judul, 'Timun Mas');
  assert.equal(dongeng.resolveDongeng('kancil').judul, 'Kancil dan Buaya');
  assert.equal(dongeng.resolveDongeng('2').judul, 'Semut dan Merpati');
  assert.equal(dongeng.resolveDongeng('99'), null);
  assert.equal(dongeng.resolveDongeng('ngawur'), null);
  assert.equal(dongeng.resolveDongeng(''), null);

  const acak = dongeng.randomDongeng(() => 0);
  assert.equal(acak.judul, dongeng.DONGENG[0].judul);
  const terakhir = dongeng.randomDongeng(() => 0.999);
  assert.equal(terakhir.judul, dongeng.DONGENG.at(-1).judul);
});

test('Sesi dongeng: bertahap per paragraf sampai tamat, TTL, dan batal', () => {
  dongeng.clearDongengSession(CHAT);
  const t0 = Date.UTC(2027, 0, 1, 8, 0, 0);
  dongeng.startDongengSession(CHAT, { judul: 'Kancil dan Buaya', now: t0 });
  const s = dongeng.getDongengSession(CHAT, t0 + 1000);
  assert.equal(s.judul, 'Kancil dan Buaya');
  assert.equal(s.index, 0);

  const p2 = dongeng.paragrafLanjutan(CHAT, t0 + 2000);
  assert.equal(p2.selesai, false);
  assert.equal(p2.index, 1);
  assert.equal(p2.total, 3);

  const p3 = dongeng.paragrafLanjutan(CHAT, t0 + 3000);
  assert.equal(p3.selesai, false);
  assert.equal(p3.index, 2);

  const tamat = dongeng.paragrafLanjutan(CHAT, t0 + 4000);
  assert.equal(tamat.selesai, true);
  assert.equal(dongeng.getDongengSession(CHAT, t0 + 5000), null);

  dongeng.startDongengSession(CHAT, { judul: 'Timun Mas', now: t0 });
  assert.equal(dongeng.clearDongengSession(CHAT), true);
  assert.equal(dongeng.clearDongengSession(CHAT), false);

  dongeng.startDongengSession(CHAT, { judul: 'Timun Mas', now: t0 });
  assert.equal(dongeng.getDongengSession(CHAT, t0 + dongeng.DONGENG_SESSION_TTL), null);
});

test('formatBab & formatListDongeng: judul, bagian, hint lanjut/tamat', () => {
  const story = dongeng.DONGENG[0];
  const bab1 = dongeng.formatBab(story, 0);
  assert.match(bab1, /📖 \*Kancil dan Buaya\* _\(Fabel\)_ — bagian 1\/3/);
  assert.match(bab1, /Lanjut: \.dongeng lanjut/);
  assert.ok(bab1.includes(story.paragraf[0]));

  const babTerakhir = dongeng.formatBab(story, story.paragraf.length - 1);
  assert.match(babTerakhir, /bagian 3\/3/);
  assert.match(babTerakhir, /Tamat\. Dongeng lain/);
  assert.ok(babTerakhir.includes(story.paragraf.at(-1)));

  const list = dongeng.formatListDongeng();
  assert.match(list, /Dongeng Tersedia/);
  assert.ok(list.includes('1. Kancil dan Buaya — Fabel (3 bagian)'));
  assert.ok(list.includes('.dongeng acak'));
});

function ctxDongeng(text, overrides = {}) {
  const sent = {
    reply: /** @type {string[]} */ ([]),
    premium: /** @type {string[]} */ ([]),
  };
  const trimmed = String(text).trim();
  const head = trimmed.match(/^(\S+)(?:\s+([\s\S]*))?$/);
  const rest = head?.[2] || '';
  const parts = rest ? rest.split(/\s+/).filter(Boolean) : [];
  const ctx = {
    m: { chat: CHAT, sender: '6281@s.whatsapp.net', key: { id: 'x' } },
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
  return { ctx, sent };
}

test('dongeng/cerita: pengguna free ditolak dengan promo premium', async () => {
  for (const cmd of ['dongeng kancil', 'cerita acak', 'dongeng list', 'dongeng']) {
    const { ctx, sent } = ctxDongeng(cmd, { isPremium: false });
    await utility.handle(ctx);
    assert.equal(sent.premium.length, 1, cmd);
    assert.match(sent.premium[0], /premium/i);
    assert.equal(sent.reply.length, 0, cmd);
  }
});

test('.dongeng: list, mulai, lanjut sampai tamat, stop, dan validasi', async () => {
  dongeng.clearDongengSession(CHAT);
  const list = ctxDongeng('dongeng list');
  await utility.handle(list.ctx);
  assert.match(list.sent.reply[0], /Dongeng Tersedia/);
  assert.ok(list.sent.reply[0].includes('1. Kancil dan Buaya — Fabel (3 bagian)'));

  const mulai = ctxDongeng('dongeng kancil');
  await utility.handle(mulai.ctx);
  assert.match(mulai.sent.reply[0], /bagian 1\/3/);
  assert.match(mulai.sent.reply[0], /Lanjut: \.dongeng lanjut/);
  assert.match(mulai.sent.reply[0], /hangus 30 menit/);

  const lanjut = ctxDongeng('dongeng lanjut');
  await utility.handle(lanjut.ctx);
  assert.match(lanjut.sent.reply[0], /bagian 2\/3/);

  const lanjut2 = ctxDongeng('dongeng lanjut');
  await utility.handle(lanjut2.ctx);
  assert.match(lanjut2.sent.reply[0], /bagian 3\/3/);

  const tamat = ctxDongeng('dongeng lanjut');
  await utility.handle(tamat.ctx);
  assert.match(tamat.sent.reply[0], /Tamat!/);
  assert.match(tamat.sent.reply[0], /Dongeng lain: \.dongeng list/);

  const lanjutLagi = ctxDongeng('dongeng lanjut');
  await utility.handle(lanjutLagi.ctx);
  assert.match(lanjutLagi.sent.reply[0], /Tidak ada bacaan aktif/);

  const acak = ctxDongeng('dongeng acak');
  await utility.handle(acak.ctx);
  assert.match(acak.sent.reply[0], /bagian 1\//);
  dongeng.clearDongengSession(CHAT);

  const nomor = ctxDongeng('cerita 3');
  await utility.handle(nomor.ctx);
  assert.match(nomor.sent.reply[0], /📖 \*Timun Mas\*/);

  const tanpaArgs = ctxDongeng('dongeng');
  dongeng.clearDongengSession(CHAT);
  await utility.handle(tanpaArgs.ctx);
  assert.match(tanpaArgs.sent.reply[0], /Dongeng Tersedia/);

  const salah = ctxDongeng('dongeng ngawur');
  await utility.handle(salah.ctx);
  assert.match(salah.sent.reply[0], /tidak ditemukan/);
  assert.match(salah.sent.reply[0], /\.dongeng list/);

  const bantuan = ctxDongeng('dongeng bantuan');
  await utility.handle(bantuan.ctx);
  assert.match(bantuan.sent.reply[0], /Format:/);
  assert.match(bantuan.sent.reply[0], /\.dongeng <judul\|nomor>/);

  const stop = ctxDongeng('dongeng stop');
  await utility.handle(stop.ctx);
  assert.match(stop.sent.reply[0], /dihentikan|Tidak ada bacaan aktif/);

  const stopLagi = ctxDongeng('dongeng stop');
  await utility.handle(stopLagi.ctx);
  assert.match(stopLagi.sent.reply[0], /Tidak ada bacaan aktif/);
});
