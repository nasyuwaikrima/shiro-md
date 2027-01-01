// Test kalkulator masa subur & kehamilan lokal: jendela subur dari HPHT +
// siklus, HPL Naegele + usia kehamilan + trimester, dan command premium.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { importWithTestData } from '../helper.js';

const { subur, utility, 'calendar-id': calendarId } = await importWithTestData([
  'src/lib/subur.js',
  'src/commands/utility.js',
  'src/lib/calendar-id.js',
]);

test('masaSubur: ovulasi, jendela subur 7 hari, dan haid berikutnya', () => {
  const s = subur.masaSubur({ year: 2027, month: 1, day: 1 });
  assert.deepEqual(s.ovulasi, { year: 2027, month: 1, day: 15 });
  assert.deepEqual(s.suburAwal, { year: 2027, month: 1, day: 10 });
  assert.deepEqual(s.suburAkhir, { year: 2027, month: 1, day: 16 });
  assert.deepEqual(s.haidBerikut, { year: 2027, month: 1, day: 29 });
  assert.equal(s.jendelaHari, 7);
  assert.equal(s.cycleDays, subur.SIKLUS_DEFAULT);

  const siklus30 = subur.masaSubur({ year: 2027, month: 1, day: 1 }, { cycleDays: 30 });
  assert.deepEqual(siklus30.ovulasi, { year: 2027, month: 1, day: 17 });
  assert.deepEqual(siklus30.haidBerikut, { year: 2027, month: 1, day: 31 });

  const siklusCustom = subur.masaSubur({ year: 2027, month: 2, day: 1 }, { cycleDays: 21 });
  assert.deepEqual(siklusCustom.ovulasi, { year: 2027, month: 2, day: 8 });

  assert.throws(
    () => subur.masaSubur({ year: 2027, month: 1, day: 1 }, { cycleDays: 50 }),
    /Panjang siklus harus angka 20-45/,
  );
  assert.throws(
    () => subur.masaSubur({ year: 2027, month: 1, day: 1 }, { cycleDays: NaN }),
    /Panjang siklus harus angka 20-45/,
  );
  assert.throws(
    () => subur.masaSubur({ year: 2030, month: 1, day: 1 }, { now: Date.UTC(2027, 0, 1) }),
    /HPHT tidak boleh di masa depan/,
  );
});

test('infoKehamilan: HPL Naegele, usia kandungan, trimester, dan sisa hari', () => {
  const k = subur.infoKehamilan({ year: 2026, month: 12, day: 1 }, { now: Date.UTC(2027, 0, 1) });
  assert.deepEqual(k.hpl, { year: 2027, month: 9, day: 7 });
  assert.equal(k.hariBerjalan, 31);
  assert.deepEqual(k.usiaKehamilan, { minggu: 4, hari: 3 });
  assert.equal(k.trimester, 1);
  assert.equal(k.sisaHari, 249);

  const trimester2 = subur.infoKehamilan({ year: 2026, month: 7, day: 1 }, { now: Date.UTC(2026, 11, 1) });
  assert.equal(trimester2.usiaKehamilan.minggu, 21);
  assert.equal(trimester2.trimester, 2);

  const trimester3 = subur.infoKehamilan({ year: 2026, month: 4, day: 1 }, { now: Date.UTC(2026, 11, 1) });
  assert.equal(trimester3.usiaKehamilan.minggu, 34);
  assert.equal(trimester3.trimester, 3);

  const baru = subur.infoKehamilan({ year: 2026, month: 12, day: 30 }, { now: Date.UTC(2026, 11, 31) });
  assert.equal(baru.usiaKehamilan.minggu, 0);
  assert.equal(baru.usiaKehamilan.hari, 1);

  const lewat = subur.infoKehamilan({ year: 2025, month: 1, day: 1 }, { now: Date.UTC(2026, 0, 1) });
  assert.equal(lewat.sisaHari, 0);

  assert.throws(
    () => subur.infoKehamilan({ year: 2030, month: 1, day: 1 }, { now: Date.UTC(2027, 0, 1) }),
    /HPHT tidak boleh di masa depan/,
  );
});

function ctxSubur(text, overrides = {}) {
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

test('subur/kehamilan: pengguna free ditolak dengan promo premium', async () => {
  for (const cmd of ['subur 01-01-2027', 'masasubur 01-01-2027', 'kehamilan 01-12-2026', 'subur']) {
    const { ctx, sent } = ctxSubur(cmd, { isPremium: false });
    await utility.handle(ctx);
    assert.equal(sent.premium.length, 1, cmd);
    assert.match(sent.premium[0], /premium/i);
    assert.equal(sent.reply.length, 0, cmd);
  }
});

test('.subur: jendela subur, siklus kustom, alias, dan validasi', async () => {
  const dasar = ctxSubur('subur 01-12-2026');
  await utility.handle(dasar.ctx);
  assert.match(dasar.sent.reply[0], /🌸 \*Perkiraan Masa Subur\*/);
  assert.ok(dasar.sent.reply[0].includes('siklus 28 hari'));
  assert.ok(dasar.sent.reply[0].includes('15 Desember 2026'));
  assert.ok(dasar.sent.reply[0].includes('10 Desember 2026 - 16 Desember 2026 (7 hari)'));
  assert.ok(dasar.sent.reply[0].includes('29 Desember 2026'));
  assert.match(dasar.sent.reply[0], /bukan jaminan/);

  const kustom = ctxSubur('subur 01-12-2026 30');
  await utility.handle(kustom.ctx);
  assert.ok(kustom.sent.reply[0].includes('siklus 30 hari'));
  assert.ok(kustom.sent.reply[0].includes('17 Desember 2026'));

  const alias = ctxSubur('masasubur 01-12-2026 21');
  await utility.handle(alias.ctx);
  assert.ok(alias.sent.reply[0].includes('8 Desember 2026'));

  const subKehamilan = ctxSubur('subur kehamilan 01-12-2026');
  await utility.handle(subKehamilan.ctx);
  assert.match(subKehamilan.sent.reply[0], /🤰 \*Estimasi Kehamilan\*/);

  const siklusSalah = ctxSubur('subur 01-01-2027 50');
  await utility.handle(siklusSalah.ctx);
  assert.match(siklusSalah.sent.reply[0], /❌ Panjang siklus harus angka 20-45/);

  const tanggalSalah = ctxSubur('subur ngawur');
  await utility.handle(tanggalSalah.ctx);
  assert.match(tanggalSalah.sent.reply[0], /tidak dikenal/);
  assert.match(tanggalSalah.sent.reply[0], /DD-MM-YYYY/);

  const masaDepan = ctxSubur('subur 01-01-2030');
  await utility.handle(masaDepan.ctx);
  assert.match(masaDepan.sent.reply[0], /❌ Tanggal HPHT tidak boleh di masa depan/);

  const tanpaArgs = ctxSubur('subur');
  await utility.handle(tanpaArgs.ctx);
  assert.match(tanpaArgs.sent.reply[0], /Format:/);
  assert.match(tanpaArgs.sent.reply[0], /\.subur <tanggal hpht>/);
});

test('.kehamilan: HPL, usia kandungan, trimester, dan validasi', async () => {
  const now = Date.now();
  const exp = subur.infoKehamilan({ year: 2026, month: 12, day: 1 }, { now });
  const kehamilan = ctxSubur('kehamilan 01-12-2026');
  await utility.handle(kehamilan.ctx);
  assert.match(kehamilan.sent.reply[0], /🤰 \*Estimasi Kehamilan\*/);
  assert.ok(kehamilan.sent.reply[0].includes(calendarId.formatDateId(exp.hpl)));
  assert.ok(
    kehamilan.sent.reply[0].includes(
      `${exp.usiaKehamilan.minggu} minggu ${exp.usiaKehamilan.hari} hari (trimester ${exp.trimester})`,
    ),
  );
  assert.ok(kehamilan.sent.reply[0].includes(`±${exp.sisaHari} hari`));
  assert.match(kehamilan.sent.reply[0], /USG lebih akurat/);

  const sub = ctxSubur('subur kehamilan 01-12-2026');
  const expSub = subur.infoKehamilan({ year: 2026, month: 12, day: 1 }, { now: Date.now() });
  await utility.handle(sub.ctx);
  assert.ok(sub.sent.reply[0].includes(calendarId.formatDateId(expSub.hpl)));

  const tanggalSalah = ctxSubur('kehamilan ngawur');
  await utility.handle(tanggalSalah.ctx);
  assert.match(tanggalSalah.sent.reply[0], /tidak dikenal/);

  const masaDepan = ctxSubur('kehamilan 01-01-2030');
  await utility.handle(masaDepan.ctx);
  assert.match(masaDepan.sent.reply[0], /❌ Tanggal HPHT tidak boleh di masa depan/);
});
