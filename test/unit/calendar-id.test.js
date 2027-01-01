// Test kalender lokal: parsing tanggal, konversi Hijriah/Jawa, weton &
// neptu, data libur nasional, hitung umur, dan command .kalender.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { importWithTestData } from '../helper.js';

const { 'calendar-id': cal, utility } = await importWithTestData([
  'src/lib/calendar-id.js',
  'src/commands/utility.js',
]);

async function withNow(ms, fn) {
  const orig = Date.now;
  Date.now = () => ms;
  try {
    return await fn();
  } finally {
    Date.now = orig;
  }
}

test('parseDateInput: format ISO, DD-MM-YYYY, slash/titik, validasi kabisat', () => {
  assert.deepEqual(cal.parseDateInput('2027-01-01'), { year: 2027, month: 1, day: 1 });
  assert.deepEqual(cal.parseDateInput('17-08-1945'), { year: 1945, month: 8, day: 17 });
  assert.deepEqual(cal.parseDateInput('1/2/2027'), { year: 2027, month: 2, day: 1 });
  assert.deepEqual(cal.parseDateInput('29.02.2024'), { year: 2024, month: 2, day: 29 });
  assert.equal(cal.parseDateInput('29-02-2027'), null);
  assert.equal(cal.parseDateInput('31-04-2027'), null);
  assert.equal(cal.parseDateInput('1899-12-31'), null);
  assert.equal(cal.parseDateInput('abc'), null);
  assert.equal(cal.parseDateInput(''), null);
  assert.equal(cal.isLeapYear(2024), true);
  assert.equal(cal.isLeapYear(2100), false);
  assert.equal(cal.daysInMonth(2027, 2), 28);
  assert.equal(cal.daysInMonth(2024, 2), 29);
});

test('dateInfo: Hijriah, Jawa, weton, neptu, dan tanda libur nasional', () => {
  const info = cal.dateInfo({ year: 2027, month: 1, day: 1 });
  assert.equal(info.gregorian.text, 'Jumat, 1 Januari 2027');
  assert.equal(info.iso, '2027-01-01');
  assert.equal(info.hijri.day, 23);
  assert.equal(info.hijri.monthName, 'Rajab');
  assert.equal(info.hijri.year, 1448);
  assert.equal(info.javanese.day, 23);
  assert.equal(info.javanese.monthName, 'Rejeb');
  assert.equal(info.javanese.year, 1960);
  assert.equal(info.weton.weekday, 'Jumat');
  assert.equal(info.weton.weekdayJawa, 'Jumat');
  assert.equal(info.weton.pasaran, 'Pon');
  assert.equal(info.weton.weton, 'Jumat Pon');
  assert.equal(info.weton.weekdayNeptu, 6);
  assert.equal(info.weton.pasaranNeptu, 7);
  assert.equal(info.weton.neptu, 13);
  assert.equal(info.holiday?.name, 'Tahun Baru Masehi');

  const merdeka = cal.dateInfo({ year: 1945, month: 8, day: 17 });
  assert.equal(merdeka.weton.weton, 'Jumat Legi');
  assert.equal(merdeka.weton.neptu, 11);
  assert.equal(merdeka.hijri.day, 9);
  assert.equal(merdeka.hijri.monthName, 'Ramadhan');
  assert.equal(merdeka.hijri.year, 1364);
  assert.equal(merdeka.holiday, null);

  // Pasaran maju satu tiap hari dan nama hari Jawa dipakai (Minggu → Ahad).
  const sabtu = cal.dateInfo({ year: 1945, month: 8, day: 18 });
  assert.equal(sabtu.weton.weton, 'Setu Pahing');
  assert.equal(sabtu.weton.neptu, 18);
  const ahad = cal.dateInfo({ year: 2027, month: 1, day: 3 });
  assert.equal(ahad.gregorian.weekday, 'Minggu');
  assert.equal(ahad.weton.weekdayJawa, 'Ahad');
  assert.equal(ahad.weton.pasaran, 'Kliwon');
  assert.equal(ahad.weton.neptu, 13);
});

test('libur nasional: data tanam 2026/2027 terurut dan lookup', () => {
  const y2026 = cal.holidaysForYear(2026);
  const y2027 = cal.holidaysForYear(2027);
  assert.ok(y2026.length >= 10);
  assert.ok(y2027.length >= 10);
  assert.deepEqual(cal.availableHolidayYears(), [2026, 2027]);
  assert.deepEqual(cal.holidaysForYear(2030), []);

  // Terurut berdasarkan bulan lalu tanggal.
  for (let i = 1; i < y2027.length; i += 1) {
    const prev = y2027[i - 1];
    const cur = y2027[i];
    assert.ok(prev.month < cur.month || (prev.month === cur.month && prev.day <= cur.day));
  }
  assert.ok(y2027.some((h) => h.iso === '2027-08-17' && /Kemerdekaan/.test(h.name)));
  assert.ok(y2027.some((h) => h.iso === '2027-12-25' && /Natal/.test(h.name)));
  assert.ok(y2026.some((h) => h.iso === '2026-05-01' && /Buruh/.test(h.name)));
  assert.equal(cal.findHoliday({ year: 2027, month: 12, day: 25 })?.name, 'Hari Raya Natal');
  assert.equal(cal.findHoliday({ year: 2027, month: 12, day: 24 }), null);
});

test('todayInJakarta & hitungUmur: batas hari WIB, kabisat, hari ini, masa depan', () => {
  // 31 Des 2026 18:00 UTC = 1 Jan 2027 01:00 WIB.
  assert.deepEqual(cal.todayInJakarta(Date.UTC(2026, 11, 31, 18)), {
    year: 2027, month: 1, day: 1,
  });

  const umur = cal.hitungUmur(
    { year: 1945, month: 8, day: 17 },
    { year: 2027, month: 1, day: 1 },
  );
  assert.equal(umur.years, 81);
  assert.equal(umur.months, 4);
  assert.equal(umur.days, 15);
  assert.equal(umur.totalDays, 29722);
  assert.deepEqual(umur.nextBirthday, { year: 2027, month: 8, day: 17 });
  assert.equal(umur.daysUntil, 228);
  assert.equal(umur.nextInfo.holiday?.name, 'Hari Kemerdekaan RI');

  const pasUltah = cal.hitungUmur(
    { year: 2000, month: 1, day: 1 },
    { year: 2027, month: 1, day: 1 },
  );
  assert.equal(pasUltah.years, 27);
  assert.equal(pasUltah.months, 0);
  assert.equal(pasUltah.days, 0);
  assert.equal(pasUltah.daysUntil, 0);

  const kabisat = cal.hitungUmur(
    { year: 2004, month: 2, day: 29 },
    { year: 2027, month: 1, day: 1 },
  );
  assert.deepEqual(kabisat.nextBirthday, { year: 2027, month: 2, day: 28 });
  assert.equal(kabisat.daysUntil, 58);

  assert.equal(
    cal.hitungUmur({ year: 2028, month: 1, day: 1 }, { year: 2027, month: 1, day: 1 }),
    null,
  );
});

function ctxKalender(text, overrides = {}) {
  const sent = {
    reply: /** @type {string[]} */ ([]),
    premium: /** @type {string[]} */ ([]),
  };
  const parts = String(text).trim().split(/\s+/).filter(Boolean);
  const ctx = {
    m: { chat: '6281@s.whatsapp.net', sender: '6281@s.whatsapp.net', key: { id: 'x' } },
    sock: { sendMessage: async () => ({}) },
    text: parts.slice(1).join(' '),
    args: parts.slice(1),
    command: parts[0].toLowerCase(),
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

test('.kalender: pengguna free ditolak dengan promo premium', async () => {
  const { ctx, sent } = ctxKalender('kalender 17-08-1945', { isPremium: false });
  await utility.handle(ctx);
  assert.equal(sent.premium.length, 1);
  assert.match(sent.premium[0], /premium/i);
  assert.equal(sent.reply.length, 0);
});

test('.kalender: hari ini (WIB), tanggal tertentu, dan tanggal tidak valid', async () => {
  await withNow(Date.UTC(2027, 0, 1, 3), async () => {
    const hariIni = ctxKalender('kalender');
    await utility.handle(hariIni.ctx);
    const t = hariIni.sent.reply[0];
    assert.match(t, /Jumat, 1 Januari 2027/);
    assert.match(t, /23 Rajab 1448 H/);
    assert.match(t, /23 Rejeb 1960 AJ/);
    assert.match(t, /Jumat Pon \(neptu 13\)/);
    assert.match(t, /Libur : Tahun Baru Masehi/);
    assert.match(t, /\.kalender libur/);
  });

  const tertentu = ctxKalender('kalender 17-08-1945');
  await utility.handle(tertentu.ctx);
  const r = tertentu.sent.reply[0];
  assert.match(r, /Jumat, 17 Agustus 1945/);
  assert.match(r, /9 Ramadhan 1364 H/);
  assert.match(r, /9 Pasa 1876 AJ/);
  assert.match(r, /Jumat Legi \(neptu 11\)/);
  assert.doesNotMatch(r, /Libur :/);

  const alias = ctxKalender('weton 17-08-1945');
  await utility.handle(alias.ctx);
  assert.match(alias.sent.reply[0], /Jumat Legi/);

  const salah = ctxKalender('kalender 31-02-2027');
  await utility.handle(salah.ctx);
  assert.match(salah.sent.reply[0], /Tanggal tidak valid/);
});

test('.kalender libur & .kalender umur: daftar tahunan, tahun kosong, hitung usia', async () => {
  const libur = ctxKalender('kalender libur 2027');
  await utility.handle(libur.ctx);
  assert.match(libur.sent.reply[0], /Libur Nasional 2027/);
  assert.match(libur.sent.reply[0], /Tahun Baru Masehi/);
  assert.match(libur.sent.reply[0], /Hari Kemerdekaan RI/);

  const aliasLibur = ctxKalender('libur 2026');
  await utility.handle(aliasLibur.ctx);
  assert.match(aliasLibur.sent.reply[0], /Libur Nasional 2026/);
  assert.match(aliasLibur.sent.reply[0], /Hari Buruh Internasional/);

  const kosong = ctxKalender('kalender libur 2030');
  await utility.handle(kosong.ctx);
  assert.match(kosong.sent.reply[0], /belum tersedia/);
  assert.match(kosong.sent.reply[0], /2026, 2027/);

  const tahunSalah = ctxKalender('kalender libur abc');
  await utility.handle(tahunSalah.ctx);
  assert.match(tahunSalah.sent.reply[0], /Format: \.kalender libur/);

  await withNow(Date.UTC(2027, 0, 1, 3), async () => {
    const umur = ctxKalender('kalender umur 17-08-1945');
    await utility.handle(umur.ctx);
    const t = umur.sent.reply[0];
    assert.match(t, /Lahir\s+: Jumat, 17 Agustus 1945/);
    assert.match(t, /Usia\s+: 81 tahun 4 bulan 15 hari/);
    assert.match(t, /29\.722 hari/);
    assert.match(t, /Ultah berikutnya: Selasa, 17 Agustus 2027 \(228 hari lagi\)/);

    const aliasUmur = ctxKalender('umur 01-01-2000');
    await utility.handle(aliasUmur.ctx);
    assert.match(aliasUmur.sent.reply[0], /27 tahun 0 bulan 0 hari/);
    assert.match(aliasUmur.sent.reply[0], /hari ini 🎂/);
  });

  const tanpaTanggal = ctxKalender('kalender umur');
  await utility.handle(tanpaTanggal.ctx);
  assert.match(tanpaTanggal.sent.reply[0], /Format: \.kalender umur/);

  const masaDepan = ctxKalender('kalender umur 01-01-2099');
  await utility.handle(masaDepan.ctx);
  assert.match(masaDepan.sent.reply[0], /tidak boleh di masa depan/);
});
