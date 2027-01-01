// Test kebutuhan air & tidur harian: rumus air + bonus aktivitas, kelompok
// tidur per umur, validasi rentang, dan command premium .air/.tidur.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { importWithTestData } from '../helper.js';

const { 'air-tidur': airTidur, utility } = await importWithTestData([
  'src/lib/air-tidur.js',
  'src/commands/utility.js',
]);

test('kebutuhanAir: base 33 ml/kg, bonus aktivitas, pembulatan 50 ml, gelas', () => {
  const dasar = airTidur.kebutuhanAir({ weightKg: 60 });
  assert.equal(dasar.activity, 'tidak_aktif');
  assert.equal(dasar.bonus, 0);
  assert.equal(dasar.mlBase, 2000);
  assert.equal(dasar.ml, 2000);
  assert.equal(dasar.gelas, 8);

  const sedang = airTidur.kebutuhanAir({ weightKg: 60, activity: 'sedang' });
  assert.equal(sedang.bonus, 500);
  assert.equal(sedang.ml, 2500);
  assert.equal(sedang.gelas, 10);

  const aktif = airTidur.kebutuhanAir({ weightKg: 70, activity: 'sangat_aktif' });
  assert.equal(aktif.bonus, 1000);
  assert.equal(aktif.ml, 3300);
  assert.equal(aktif.gelas, 14);

  const desimal = airTidur.kebutuhanAir({ weightKg: 62.4, activity: 'ringan' });
  assert.equal(desimal.ml, 2300);

  assert.throws(
    () => airTidur.kebutuhanAir({ weightKg: 4 }),
    /Berat badan harus angka 5-300/,
  );
  assert.throws(
    () => airTidur.kebutuhanAir({ weightKg: NaN }),
    /Berat badan harus angka 5-300/,
  );
  assert.throws(
    () => airTidur.kebutuhanAir({ weightKg: 60, activity: 'ngawur' }),
    /Aktivitas "ngawur" tidak dikenal/,
  );
});

test('kebutuhanTidur: kelompok umum per umur + validasi', () => {
  assert.deepEqual(
    ((t) => [t.min, t.max, t.label])(airTidur.kebutuhanTidur(2)),
    [11, 14, 'Balita (1-2 th)'],
  );
  assert.deepEqual(
    ((t) => [t.min, t.max, t.label])(airTidur.kebutuhanTidur(4)),
    [10, 13, 'Prasekolah (3-5 th)'],
  );
  assert.deepEqual(
    ((t) => [t.min, t.max, t.label])(airTidur.kebutuhanTidur(10)),
    [9, 11, 'Anak sekolah (6-13 th)'],
  );
  assert.deepEqual(
    ((t) => [t.min, t.max, t.label])(airTidur.kebutuhanTidur(15)),
    [8, 10, 'Remaja (14-17 th)'],
  );
  const dewasa = airTidur.kebutuhanTidur(25);
  assert.deepEqual([dewasa.min, dewasa.max], [7, 9]);
  assert.match(dewasa.label, /Dewasa/);
  assert.deepEqual(
    ((t) => [t.min, t.max, t.label])(airTidur.kebutuhanTidur(70)),
    [7, 8, 'Lansia (65+ th)'],
  );

  assert.throws(() => airTidur.kebutuhanTidur(0), /Umur harus angka 1-120/);
  assert.throws(() => airTidur.kebutuhanTidur(200), /Umur harus angka 1-120/);
  assert.throws(() => airTidur.kebutuhanTidur('abc'), /Umur harus angka 1-120/);
});

function ctxAir(text, overrides = {}) {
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

test('air/tidur: pengguna free ditolak dengan promo premium', async () => {
  for (const cmd of ['air 60', 'hidrasi 60 sedang', 'tidur 25', 'minum']) {
    const { ctx, sent } = ctxAir(cmd, { isPremium: false });
    await utility.handle(ctx);
    assert.equal(sent.premium.length, 1, cmd);
    assert.match(sent.premium[0], /premium/i);
    assert.equal(sent.reply.length, 0, cmd);
  }
});

test('.air: default tidak aktif, bonus aktivitas, alias, dan validasi', async () => {
  const dasar = ctxAir('air 60');
  await utility.handle(dasar.ctx);
  assert.match(dasar.sent.reply[0], /💧 \*Kebutuhan Air Harian\*/);
  assert.ok(dasar.sent.reply[0].includes('2.000 ml (~8 gelas @250 ml)'));
  assert.match(dasar.sent.reply[0], /Edukasi ringan, bukan saran medis/);

  const sedang = ctxAir('air 60 sedang');
  await utility.handle(sedang.ctx);
  assert.ok(sedang.sent.reply[0].includes('sedang (+500 ml)'));
  assert.ok(sedang.sent.reply[0].includes('2.500 ml (~10 gelas @250 ml)'));

  const alias = ctxAir('hidrasi 70 sangat_aktif');
  await utility.handle(alias.ctx);
  assert.ok(alias.sent.reply[0].includes('3.300 ml (~14 gelas @250 ml)'));

  const desimal = ctxAir('minum 62,4 ringan');
  await utility.handle(desimal.ctx);
  assert.ok(desimal.sent.reply[0].includes('62,4 kg'));
  assert.ok(desimal.sent.reply[0].includes('2.300 ml'));

  const aktivitasSalah = ctxAir('air 60 ngawur');
  await utility.handle(aktivitasSalah.ctx);
  assert.match(aktivitasSalah.sent.reply[0], /Aktivitas "ngawur" tidak dikenal/);

  const tanpaArgs = ctxAir('air');
  await utility.handle(tanpaArgs.ctx);
  assert.match(tanpaArgs.sent.reply[0], /Format: \.air <berat kg> \[aktivitas\]/);

  const angkaSalah = ctxAir('air abc');
  await utility.handle(angkaSalah.ctx);
  assert.match(angkaSalah.sent.reply[0], /❌ Berat badan harus angka 5-300/);
});

test('.tidur: rekomendasi per umur, alias, dan validasi', async () => {
  const dewasa = ctxAir('tidur 25');
  await utility.handle(dewasa.ctx);
  assert.match(dewasa.sent.reply[0], /😴 \*Kebutuhan Tidur\*/);
  assert.ok(dewasa.sent.reply[0].includes('Umur: 25 th (Dewasa (18-64 th))'));
  assert.ok(dewasa.sent.reply[0].includes('7-9 jam/malam'));
  assert.match(dewasa.sent.reply[0], /Edukasi ringan, bukan saran medis/);

  const alias = ctxAir('jamtidur 8');
  await utility.handle(alias.ctx);
  assert.ok(alias.sent.reply[0].includes('9-11 jam/malam'));

  const lansia = ctxAir('tidur 70');
  await utility.handle(lansia.ctx);
  assert.ok(lansia.sent.reply[0].includes('7-8 jam/malam'));

  const tanpaArgs = ctxAir('tidur');
  await utility.handle(tanpaArgs.ctx);
  assert.match(tanpaArgs.sent.reply[0], /Format: \.tidur <umur>/);

  const salah = ctxAir('tidur abc');
  await utility.handle(salah.ctx);
  assert.match(salah.sent.reply[0], /❌ Umur harus angka 1-120/);

  const kebanyakan = ctxAir('tidur 200');
  await utility.handle(kebanyakan.ctx);
  assert.match(kebanyakan.sent.reply[0], /❌ Umur harus angka 1-120/);
});
