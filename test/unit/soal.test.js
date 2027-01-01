// Test bank soal latihan sekolah: filter jenjang/mapel, kunci + penjelasan,
// sesi per chat TTL, cek jawaban A-D/angka/teks, dan command premium .soal.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { importWithTestData } from '../helper.js';

const { soal, utility } = await importWithTestData([
  'src/lib/soal.js',
  'src/commands/utility.js',
]);

const CHAT = '62810@s.whatsapp.net';

test('resolveJenjang & resolveMapel: alias dan daftar kategori', () => {
  assert.equal(soal.resolveJenjang('SD'), 'sd');
  assert.equal(soal.resolveJenjang('sekolah dasar'.replace(' ', '')), 'sd');
  assert.equal(soal.resolveJenjang('SMA'), 'sma');
  assert.equal(soal.resolveJenjang('ngawur'), null);
  assert.equal(soal.resolveJenjang(''), null);

  assert.equal(soal.resolveMapel('mtk'), 'matematika');
  assert.equal(soal.resolveMapel('IPA'), 'ipa');
  assert.equal(soal.resolveMapel('sejarah'), 'ips');
  assert.equal(soal.resolveMapel('bindo'), 'bahasa');
  assert.equal(soal.resolveMapel('ngawur'), null);

  const list = soal.listSoalKategori();
  assert.equal(list.length, 3);
  assert.deepEqual(
    list.map((j) => j.jenjang),
    ['sd', 'smp', 'sma'],
  );
  assert.ok(list.every((j) => j.total >= 6));
  assert.ok(list.every((j) => j.mapel.length >= 2));
  assert.equal(soal.SOAL.length, 28);
  assert.ok(soal.SOAL.every((s) => s.options.length === 4 && s.explain));
});

test('randomSoal: filter jenjang/mapel dan rand terinjeksi', () => {
  const sd = soal.randomSoal({ jenjang: 'sd', rand: () => 0 });
  assert.equal(sd.jenjang, 'sd');

  const mtk = soal.randomSoal({ jenjang: 'smp', mapel: 'matematika', rand: () => 0 });
  assert.equal(mtk.jenjang, 'smp');
  assert.equal(mtk.mapel, 'matematika');

  const terakhir = soal.randomSoal({ rand: () => 0.999 });
  assert.equal(terakhir.jenjang, 'sma');

  assert.equal(soal.randomSoal({ jenjang: 'sd', mapel: 'ips' }), null);

  const cloned = soal.randomSoal({ rand: () => 0 });
  assert.deepEqual(cloned, soal.SOAL[0]);
  assert.notEqual(cloned, soal.SOAL[0]);
});

test('checkSoalAnswer: huruf, angka, teks opsi, dan jawaban tak dikenal', () => {
  const q = { options: ['Bandung', 'Semarang', 'Surabaya', 'Serang'], answer: 0 };
  const benar = soal.checkSoalAnswer(q, 'A');
  assert.equal(benar.correct, true);
  assert.equal(benar.letter, 'A');

  const angka = soal.checkSoalAnswer(q, '1');
  assert.equal(angka.correct, true);

  const salah = soal.checkSoalAnswer(q, 'C');
  assert.equal(salah.correct, false);
  assert.equal(salah.text, 'Surabaya');
  assert.equal(salah.answerLetter, 'A');

  const teks = soal.checkSoalAnswer(q, 'bandung');
  assert.equal(teks.correct, true);

  assert.equal(soal.checkSoalAnswer(q, ''), null);
  assert.equal(soal.checkSoalAnswer(q, 'E'), null);
  assert.equal(soal.checkSoalAnswer(q, 'ngawur'), null);
  assert.equal(soal.checkSoalAnswer(q, '5'), null);
});

test('sesi soal: mulai, ambil, TTL kedaluwarsa, dan batal', () => {
  soal.clearSoalSession(CHAT);
  const t0 = Date.UTC(2027, 0, 1, 8, 0, 0);
  const s = soal.startSoalSession(CHAT, { now: t0 });
  assert.equal(s.chat, CHAT);
  assert.equal(s.expiresAt, t0 + soal.SOAL_SESSION_TTL);
  assert.equal(soal.getSoalSession(CHAT, t0 + 1000).soal.question, s.soal.question);

  assert.equal(soal.getSoalSession(CHAT, t0 + soal.SOAL_SESSION_TTL), null);
  assert.equal(soal.getSoalSession(CHAT, t0 + 1000), null);

  soal.startSoalSession(CHAT, { now: t0 });
  assert.equal(soal.clearSoalSession(CHAT), true);
  assert.equal(soal.clearSoalSession(CHAT), false);
});

function ctxSoal(text, overrides = {}) {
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

test('soal/latihan: pengguna free ditolak dengan promo premium', async () => {
  for (const cmd of ['soal', 'latihan sd', 'soal list', 'soal jawab A']) {
    const { ctx, sent } = ctxSoal(cmd, { isPremium: false });
    await utility.handle(ctx);
    assert.equal(sent.premium.length, 1, cmd);
    assert.match(sent.premium[0], /premium/i);
    assert.equal(sent.reply.length, 0, cmd);
  }
});

test('.soal: mulai, jawab benar/salah, bentrok, list, batal, dan validasi', async () => {
  soal.clearSoalSession(CHAT);
  const mulai = ctxSoal('soal sd');
  await utility.handle(mulai.ctx);
  assert.match(mulai.sent.reply[0], /🎯 \*Soal SD — /);
  assert.match(mulai.sent.reply[0], /Jawab: \.soal jawab <A-D\|teks>/);
  assert.match(mulai.sent.reply[0], /Waktu: 10 menit/);

  const bentrok = ctxSoal('soal smp');
  await utility.handle(bentrok.ctx);
  assert.match(bentrok.sent.reply[0], /Masih ada soal yang belum dijawab/);
  assert.match(bentrok.sent.reply[0], /\.soal batal/);

  const aktif = soal.getSoalSession(CHAT);
  const kunci = 'ABCD'[aktif.soal.answer];
  const jawab = ctxSoal(`soal jawab ${kunci}`);
  await utility.handle(jawab.ctx);
  assert.match(jawab.sent.reply[0], /✅ \*Benar!\*/);
  assert.ok(jawab.sent.reply[0].includes(`Jawaban: ${kunci}. ${aktif.soal.options[aktif.soal.answer]}`));
  assert.ok(jawab.sent.reply[0].includes(aktif.soal.explain));
  assert.equal(soal.getSoalSession(CHAT), null);

  const mulai2 = ctxSoal('soal sd matematika');
  await utility.handle(mulai2.ctx);
  assert.match(mulai2.sent.reply[0], /🎯 \*Soal SD — Matematika\*/);

  const aktif2 = soal.getSoalSession(CHAT);
  const salahHuruf = 'ABCD'.split('').find((l) => l !== 'ABCD'[aktif2.soal.answer]);
  const jawabSalah = ctxSoal(`soal jawab ${salahHuruf}`);
  await utility.handle(jawabSalah.ctx);
  assert.match(jawabSalah.sent.reply[0], /❌ \*Salah\.\*/);
  assert.ok(jawabSalah.sent.reply[0].includes(`Jawabanmu: ${salahHuruf}.`));

  const alias = ctxSoal('latihan sma ipa');
  await utility.handle(alias.ctx);
  assert.match(alias.sent.reply[0], /🎯 \*Soal SMA — IPA\*/);

  const bentrok2 = ctxSoal('soal');
  await utility.handle(bentrok2.ctx);
  assert.match(bentrok2.sent.reply[0], /Masih ada soal/);

  const jawabAsing = ctxSoal('soal jawab ngawur');
  await utility.handle(jawabAsing.ctx);
  assert.match(jawabAsing.sent.reply[0], /Jawaban tidak dikenali/);

  const tanpaJawaban = ctxSoal('soal jawab');
  await utility.handle(tanpaJawaban.ctx);
  assert.match(tanpaJawaban.sent.reply[0], /\.soal jawab <A-D>/);

  const jenjangSalah = ctxSoal('soal kuliah');
  soal.clearSoalSession(CHAT);
  await utility.handle(jenjangSalah.ctx);
  assert.match(jenjangSalah.sent.reply[0], /Jenjang "kuliah" tidak dikenal/);

  const mapelSalah = ctxSoal('soal sd ngawur');
  await utility.handle(mapelSalah.ctx);
  assert.match(mapelSalah.sent.reply[0], /Mapel "ngawur" tidak dikenal/);

  const list = ctxSoal('soal list');
  await utility.handle(list.ctx);
  assert.match(list.sent.reply[0], /Kategori Soal/);
  assert.ok(list.sent.reply[0].includes('sd — SD ('));
  assert.ok(list.sent.reply[0].includes('matematika'));

  const bantuan = ctxSoal('soal bantuan');
  await utility.handle(bantuan.ctx);
  assert.match(bantuan.sent.reply[0], /Format:/);
  assert.match(bantuan.sent.reply[0], /\.soal <jenjang> \[mapel\]/);

  const batal = ctxSoal('soal batal');
  await utility.handle(batal.ctx);
  assert.match(batal.sent.reply[0], /dibatalkan|Tidak ada soal aktif/);

  const batalLagi = ctxSoal('soal batal');
  await utility.handle(batalLagi.ctx);
  assert.match(batalLagi.sent.reply[0], /Tidak ada soal aktif/);
});
