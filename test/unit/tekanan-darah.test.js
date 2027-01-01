// Test kategori tekanan darah lokal: klasifikasi sistolik/diastolik, tekanan
// nadi, validasi rentang, dan command premium .tensi.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { importWithTestData } from '../helper.js';

const { 'tekanan-darah': tekanan, utility } = await importWithTestData([
  'src/lib/tekanan-darah.js',
  'src/commands/utility.js',
]);

test('klasifikasiTekanan: 5 kategori dari nilai tertinggi sistolik/diastolik', () => {
  assert.equal(tekanan.klasifikasiTekanan(110, 70).key, 'normal');
  assert.equal(tekanan.klasifikasiTekanan(119, 79).key, 'normal');
  assert.equal(tekanan.klasifikasiTekanan(120, 78).key, 'elevated');
  assert.equal(tekanan.klasifikasiTekanan(125, 79).key, 'elevated');
  assert.equal(tekanan.klasifikasiTekanan(130, 79).key, 'stage1');
  assert.equal(tekanan.klasifikasiTekanan(125, 80).key, 'stage1');
  assert.equal(tekanan.klasifikasiTekanan(140, 85).key, 'stage2');
  assert.equal(tekanan.klasifikasiTekanan(139, 90).key, 'stage2');
  assert.equal(tekanan.klasifikasiTekanan(180, 110).key, 'krisis');
  assert.equal(tekanan.klasifikasiTekanan(150, 120).key, 'krisis');

  const normal = tekanan.klasifikasiTekanan(110, 70, { pulse: 72 });
  assert.equal(normal.label, 'Normal');
  assert.equal(normal.emoji, '🟢');
  assert.equal(normal.pulse, 72);
  assert.equal(normal.difference, 40);
  assert.match(normal.note, /Pertahankan/);

  const krisis = tekanan.klasifikasiTekanan(185, 115);
  assert.match(krisis.note, /pertolongan medis/i);

  // Nadi opsional
  assert.equal(tekanan.klasifikasiTekanan(110, 70).pulse, null);
});

test('klasifikasiTekanan: validasi rentang dan urutan', () => {
  assert.throws(() => tekanan.klasifikasiTekanan(40, 70), /sistolik harus angka 50-300/);
  assert.throws(() => tekanan.klasifikasiTekanan(NaN, 70), /sistolik harus angka 50-300/);
  assert.throws(() => tekanan.klasifikasiTekanan(120, 20), /diastolik harus angka 30-200/);
  assert.throws(() => tekanan.klasifikasiTekanan(120, 130), /Diastolik harus lebih kecil/);
  assert.throws(() => tekanan.klasifikasiTekanan(120, 80, { pulse: 10 }), /nadi harus angka 20-250/);
  assert.throws(() => tekanan.klasifikasiTekanan(120, 80, { pulse: 300 }), /nadi harus angka 20-250/);
});

function ctxTensi(text, overrides = {}) {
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

test('tensi: pengguna free ditolak dengan promo premium', async () => {
  for (const cmd of ['tensi 120/80', 'tekanandarah 120/80 72', 'tensi']) {
    const { ctx, sent } = ctxTensi(cmd, { isPremium: false });
    await utility.handle(ctx);
    assert.equal(sent.premium.length, 1, cmd);
    assert.match(sent.premium[0], /premium/i);
    assert.equal(sent.reply.length, 0, cmd);
  }
});

test('.tensi: kategori, nadi opsional, alias, dan validasi', async () => {
  const elevated = ctxTensi('tensi 125/75');
  await utility.handle(elevated.ctx);
  assert.match(elevated.sent.reply[0], /🩺 \*Tekanan Darah\*/);
  assert.ok(elevated.sent.reply[0].includes('125/75 mmHg'));
  assert.ok(elevated.sent.reply[0].includes('🟡 Elevated'));
  assert.match(elevated.sent.reply[0], /bukan diagnosis/);

  const normalBersih = ctxTensi('tensi 110/70');
  await utility.handle(normalBersih.ctx);
  assert.ok(normalBersih.sent.reply[0].includes('🟢 Normal'));

  const nadi = ctxTensi('tensi 135/85 72');
  await utility.handle(nadi.ctx);
  assert.ok(nadi.sent.reply[0].includes('135/85 mmHg'));
  assert.ok(nadi.sent.reply[0].includes('🟠 Hipertensi stage 1'));
  assert.ok(nadi.sent.reply[0].includes('72 bpm'));

  const stage2 = ctxTensi('tensi 142/88');
  await utility.handle(stage2.ctx);
  assert.ok(stage2.sent.reply[0].includes('142/88 mmHg'));
  assert.ok(stage2.sent.reply[0].includes('🔴 Hipertensi stage 2'));

  const alias = ctxTensi('tekanandarah 185/115');
  await utility.handle(alias.ctx);
  assert.ok(alias.sent.reply[0].includes('🚨 Krisis hipertensi'));
  assert.match(alias.sent.reply[0], /pertolongan medis/i);

  const tanpaArgs = ctxTensi('tensi');
  await utility.handle(tanpaArgs.ctx);
  assert.match(tanpaArgs.sent.reply[0], /Format: \.tensi <sistolik>\/<diastolik> \[nadi\]/);

  const formatSalah = ctxTensi('tensi 120-80');
  await utility.handle(formatSalah.ctx);
  assert.match(formatSalah.sent.reply[0], /❌ .*sistolik harus angka 50-300/);

  const terbalik = ctxTensi('tensi 80/120');
  await utility.handle(terbalik.ctx);
  assert.match(terbalik.sent.reply[0], /❌ Diastolik harus lebih kecil/);

  const nadiSalah = ctxTensi('tensi 120/80 300');
  await utility.handle(nadiSalah.ctx);
  assert.match(nadiSalah.sent.reply[0], /❌ Denyut nadi harus angka 20-250/);
});
