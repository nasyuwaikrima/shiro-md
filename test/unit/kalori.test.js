// Test kalkulator kalori lokal: BMR Mifflin-St Jeor, TDEE faktor aktivitas,
// target turun/tetap/naik, batas aman, dan command premium .kalori/.tdee/.bmr.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { importWithTestData } from '../helper.js';

const { kalori, utility } = await importWithTestData([
  'src/lib/kalori.js',
  'src/commands/utility.js',
]);

test('resolveActivity & resolveGoal: alias aktivitas dan tujuan', () => {
  assert.equal(kalori.resolveActivity('sedang'), 'sedang');
  assert.equal(kalori.resolveActivity('Tidak Aktif'), 'tidak_aktif');
  assert.equal(kalori.resolveActivity('sangat-aktif'), 'sangat_aktif');
  assert.equal(kalori.resolveActivity('atlet'), 'sangat_aktif');
  assert.equal(kalori.resolveActivity('moderate'), 'sedang');
  assert.equal(kalori.resolveActivity('ngawur'), null);
  assert.equal(kalori.resolveActivity(''), null);

  assert.equal(kalori.resolveGoal('turun'), 'turun');
  assert.equal(kalori.resolveGoal('kurus'), 'turun');
  assert.equal(kalori.resolveGoal('Diet'), 'turun');
  assert.equal(kalori.resolveGoal('jaga'), 'tetap');
  assert.equal(kalori.resolveGoal('bulking'), 'naik');
  assert.equal(kalori.resolveGoal('ngawur'), null);
});

test('bmr: rumus Mifflin-St Jeor laki-laki & perempuan + validasi rentang', () => {
  assert.equal(
    kalori.bmr({ weightKg: 70, heightCm: 170, ageYears: 25, gender: 'l' }),
    1643,
  );
  assert.equal(
    kalori.bmr({ weightKg: 70, heightCm: 170, ageYears: 25, gender: 'p' }),
    1477,
  );
  assert.equal(
    kalori.bmr({ weightKg: 70.5, heightCm: 170, ageYears: 25, gender: 'l' }),
    1648,
  );

  assert.throws(
    () => kalori.bmr({ weightKg: 5, heightCm: 170, ageYears: 25, gender: 'l' }),
    /Berat badan harus angka 10-400/,
  );
  assert.throws(
    () => kalori.bmr({ weightKg: NaN, heightCm: 170, ageYears: 25, gender: 'l' }),
    /Berat badan harus angka 10-400/,
  );
  assert.throws(
    () => kalori.bmr({ weightKg: 70, heightCm: 40, ageYears: 25, gender: 'l' }),
    /Tinggi badan harus angka 50-260/,
  );
  assert.throws(
    () => kalori.bmr({ weightKg: 70, heightCm: 170, ageYears: 200, gender: 'l' }),
    /Umur harus angka 1-120/,
  );
});

test('tdee & kaloriTarget: faktor aktivitas, delta tujuan, dan batas aman', () => {
  const sedang = kalori.tdee(1643, 'sedang');
  assert.equal(sedang.activity, 'sedang');
  assert.equal(sedang.factor, 1.55);
  assert.equal(sedang.calories, 2547);

  const tidakAktif = kalori.tdee(1643, 'tidak_aktif');
  assert.equal(tidakAktif.calories, 1972);

  assert.throws(() => kalori.tdee(1643, 'ngawur'), /Aktivitas "ngawur" tidak dikenal/);
  assert.throws(() => kalori.tdee(0, 'sedang'), /BMR harus angka lebih dari 0/);

  const turun = kalori.kaloriTarget(2547, 'turun', { gender: 'l' });
  assert.equal(turun.goal, 'turun');
  assert.equal(turun.calories, 2047);
  assert.equal(turun.delta, -500);
  assert.equal(turun.weeklyKg, -0.45);
  assert.equal(turun.safeMin, 1500);
  assert.equal(turun.belowSafe, false);

  const naik = kalori.kaloriTarget(2547, 'naik', { gender: 'p' });
  assert.equal(naik.calories, 2847);
  assert.equal(naik.weeklyKg, 0.25);
  assert.equal(naik.safeMin, 1200);

  const tetap = kalori.kaloriTarget(2547, 'tetap');
  assert.equal(tetap.calories, 2547);
  assert.equal(tetap.delta, 0);
  assert.equal(tetap.weeklyKg, 0);
  assert.equal(tetap.safeMin, null);

  const bahaya = kalori.kaloriTarget(977, 'turun', { gender: 'p' });
  assert.equal(bahaya.calories, 477);
  assert.equal(bahaya.belowSafe, true);

  assert.throws(() => kalori.kaloriTarget(2547, 'ngawur'), /Tujuan "ngawur" tidak dikenal/);
});

test('analyzeKalori: bertahap bmr → tdee → target', () => {
  const hanyaBmr = kalori.analyzeKalori({
    weightKg: 70,
    heightCm: 170,
    ageYears: 25,
    gender: 'l',
  });
  assert.equal(hanyaBmr.bmr, 1643);
  assert.equal(hanyaBmr.tdee, null);
  assert.equal(hanyaBmr.target, null);

  const denganTdee = kalori.analyzeKalori({
    weightKg: 70,
    heightCm: 170,
    ageYears: 25,
    gender: 'l',
    activity: 'sedang',
  });
  assert.equal(denganTdee.tdee?.calories, 2547);
  assert.equal(denganTdee.target, null);

  const lengkap = kalori.analyzeKalori({
    weightKg: 40,
    heightCm: 140,
    ageYears: 60,
    gender: 'p',
    activity: 'tidak_aktif',
    goal: 'turun',
  });
  assert.equal(lengkap.tdee?.calories, 977);
  assert.equal(lengkap.target?.calories, 477);
  assert.equal(lengkap.target?.belowSafe, true);
});

function ctxKalori(text, overrides = {}) {
  const sent = {
    reply: /** @type {string[]} */ ([]),
    premium: /** @type {string[]} */ ([]),
  };
  const trimmed = String(text).trim();
  const head = trimmed.match(/^(\S+)(?:\s+([\s\S]*))?$/);
  const rest = head?.[2] || '';
  const parts = rest ? rest.split(/\s+/).filter(Boolean) : [];
  const ctx = {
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
  return { ctx, sent };
}

test('kalori/bmr/tdee: pengguna free ditolak dengan promo premium', async () => {
  for (const cmd of ['kalori bmr 70 170 25 l', 'bmr 70 170 25 l', 'tdee 70 170 25 l sedang', 'kalori']) {
    const { ctx, sent } = ctxKalori(cmd, { isPremium: false });
    await utility.handle(ctx);
    assert.equal(sent.premium.length, 1, cmd);
    assert.match(sent.premium[0], /premium/i);
    assert.equal(sent.reply.length, 0, cmd);
  }
});

test('.kalori bmr: profil, hasil, desimal koma, dan alias .bmr', async () => {
  const bmr = ctxKalori('kalori bmr 70 170 25 l');
  await utility.handle(bmr.ctx);
  assert.match(bmr.sent.reply[0], /🔥 \*BMR \(Mifflin-St Jeor\)\*/);
  assert.ok(bmr.sent.reply[0].includes('Laki-laki · 70 kg · 170 cm · 25 th'));
  assert.ok(bmr.sent.reply[0].includes('1.643 kalori/hari'));
  assert.match(bmr.sent.reply[0], /Edukasi umum, bukan saran medis/);

  const desimal = ctxKalori('kalori bmr 70,5 170 25 l');
  await utility.handle(desimal.ctx);
  assert.ok(desimal.sent.reply[0].includes('70,5 kg'));
  assert.ok(desimal.sent.reply[0].includes('1.648 kalori/hari'));

  const alias = ctxKalori('bmr 70 170 25 p');
  await utility.handle(alias.ctx);
  assert.ok(alias.sent.reply[0].includes('Perempuan · 70 kg'));
  assert.ok(alias.sent.reply[0].includes('1.477 kalori/hari'));

  const tanpaArgs = ctxKalori('kalori');
  await utility.handle(tanpaArgs.ctx);
  assert.match(tanpaArgs.sent.reply[0], /Format:/);
  assert.match(tanpaArgs.sent.reply[0], /\.kalori bmr <berat>/);
});

test('.kalori tdee & target: aktivitas, tujuan, peringatan aman, dan validasi', async () => {
  const tdee = ctxKalori('kalori tdee 70 170 25 l sedang');
  await utility.handle(tdee.ctx);
  assert.match(tdee.sent.reply[0], /⚡ \*TDEE\*/);
  assert.ok(tdee.sent.reply[0].includes('Aktivitas: sedang (×1,55)'));
  assert.ok(tdee.sent.reply[0].includes('2.547 kalori/hari'));
  assert.match(tdee.sent.reply[0], /\.kalori target 70 170 25 l sedang <turun\|tetap\|naik>/);

  const alias = ctxKalori('tdee 70 170 25 l tidak_aktif');
  await utility.handle(alias.ctx);
  assert.ok(alias.sent.reply[0].includes('1.972 kalori/hari'));

  const target = ctxKalori('kalori target 70 170 25 l sedang turun');
  await utility.handle(target.ctx);
  assert.match(target.sent.reply[0], /🎯 \*Target Kalori\*/);
  assert.ok(target.sent.reply[0].includes('Turun berat (-500/hari)'));
  assert.ok(target.sent.reply[0].includes('2.047 kalori/hari'));
  assert.ok(target.sent.reply[0].includes('0,45 kg/minggu'));

  const naik = ctxKalori('kalori target 70 170 25 l sedang naik');
  await utility.handle(naik.ctx);
  assert.ok(naik.sent.reply[0].includes('Naik berat (+300/hari)'));
  assert.ok(naik.sent.reply[0].includes('2.847 kalori/hari'));
  assert.ok(naik.sent.reply[0].includes('0,25 kg/minggu'));

  const tetap = ctxKalori('kalori target 70 170 25 l sedang tetap');
  await utility.handle(tetap.ctx);
  assert.ok(tetap.sent.reply[0].includes('Pertahankan berat'));
  assert.equal(tetap.sent.reply[0].includes('kg/minggu'), false);

  const bahaya = ctxKalori('kalori target 40 140 60 p tidak_aktif turun');
  await utility.handle(bahaya.ctx);
  assert.match(bahaya.ctx ? bahaya.sent.reply[0] : '', /Di bawah batas aman \(1.200 kalori\/hari\)/);

  const genderSalah = ctxKalori('kalori bmr 70 170 25 x');
  await utility.handle(genderSalah.ctx);
  assert.match(genderSalah.sent.reply[0], /Jenis kelamin harus l atau p/);

  const aktivitasSalah = ctxKalori('kalori tdee 70 170 25 l ngawur');
  await utility.handle(aktivitasSalah.ctx);
  assert.match(aktivitasSalah.sent.reply[0], /Aktivitas "ngawur" tidak dikenal/);
  assert.match(aktivitasSalah.sent.reply[0], /tidak_aktif, ringan, sedang/);

  const tujuanSalah = ctxKalori('kalori target 70 170 25 l sedang ngawur');
  await utility.handle(tujuanSalah.ctx);
  assert.match(tujuanSalah.sent.reply[0], /Tujuan "ngawur" tidak dikenal/);
  assert.match(tujuanSalah.sent.reply[0], /turun, tetap, naik/);

  const angkaSalah = ctxKalori('kalori bmr abc 170 25 l');
  await utility.handle(angkaSalah.ctx);
  assert.match(angkaSalah.sent.reply[0], /❌ Berat badan harus angka 10-400/);

  const rentangSalah = ctxKalori('kalori bmr 5 170 25 l');
  await utility.handle(rentangSalah.ctx);
  assert.match(rentangSalah.sent.reply[0], /❌ Berat badan harus angka 10-400/);
});
