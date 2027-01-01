// Test jadwal imunisasi anak lokal: data tanam 6 tahap, tambahBulan clamp,
// status selesai/akan datang, dan command premium .imunisasi/.vaksin.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { importWithTestData } from '../helper.js';

const { imunisasi, utility } = await importWithTestData([
  'src/lib/imunisasi.js',
  'src/commands/utility.js',
]);

test('JADWAL_IMUNISASI: 6 tahap dari lahir sampai 18 bulan', () => {
  assert.equal(imunisasi.JADWAL_IMUNISASI.length, 6);
  assert.deepEqual(
    imunisasi.JADWAL_IMUNISASI.map((j) => j.ageMonths),
    [0, 2, 3, 4, 9, 18],
  );
  assert.ok(imunisasi.JADWAL_IMUNISASI[0].vaccines.includes('HB-0'));
  assert.ok(imunisasi.JADWAL_IMUNISASI[0].vaccines.includes('BCG'));
  assert.ok(imunisasi.JADWAL_IMUNISASI.at(-1).vaccines.includes('Campak/MR-2'));
  assert.ok(imunisasi.JADWAL_IMUNISASI.every((j) => j.label && j.vaccines.length));
});

test('tambahBulan: kalender bulanan dengan clamp akhir bulan', () => {
  assert.deepEqual(
    imunisasi.tambahBulan({ year: 2026, month: 6, day: 15 }, 2),
    { year: 2026, month: 8, day: 15 },
  );
  assert.deepEqual(
    imunisasi.tambahBulan({ year: 2027, month: 1, day: 31 }, 1),
    { year: 2027, month: 2, day: 28 },
  );
  assert.deepEqual(
    imunisasi.tambahBulan({ year: 2026, month: 11, day: 30 }, 3),
    { year: 2027, month: 2, day: 28 },
  );
  assert.deepEqual(
    imunisasi.tambahBulan({ year: 2026, month: 10, day: 31 }, 4),
    { year: 2027, month: 2, day: 28 },
  );
  assert.deepEqual(
    imunisasi.tambahBulan({ year: 2026, month: 12, day: 15 }, 18),
    { year: 2028, month: 6, day: 15 },
  );
});

test('jadwalImunisasi: status selesai/akan datang dan usia', () => {
  const j = imunisasi.jadwalImunisasi(
    { year: 2026, month: 6, day: 15 },
    { now: Date.UTC(2027, 0, 1) },
  );
  assert.deepEqual(j.items.map((i) => i.status), [
    'selesai',
    'selesai',
    'selesai',
    'selesai',
    'akan datang',
    'akan datang',
  ]);
  assert.equal(j.selesaiCount, 4);
  assert.equal(j.berikutnya.ageMonths, 9);
  assert.deepEqual(j.berikutnya.date, { year: 2027, month: 3, day: 15 });
  assert.equal(j.usia.bulan, 6);

  const baru = imunisasi.jadwalImunisasi(
    { year: 2026, month: 12, day: 31 },
    { now: Date.UTC(2027, 0, 1) },
  );
  assert.equal(baru.selesaiCount, 1);
  assert.equal(baru.berikutnya.ageMonths, 2);

  const besar = imunisasi.jadwalImunisasi(
    { year: 2024, month: 1, day: 1 },
    { now: Date.UTC(2027, 0, 1) },
  );
  assert.equal(besar.selesaiCount, 6);
  assert.equal(besar.berikutnya, null);

  assert.throws(
    () => imunisasi.jadwalImunisasi({ year: 2030, month: 1, day: 1 }, { now: Date.UTC(2027, 0, 1) }),
    /Tanggal lahir tidak boleh di masa depan/,
  );
});

function ctxImunisasi(text, overrides = {}) {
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

test('imunisasi/vaksin: pengguna free ditolak dengan promo premium', async () => {
  for (const cmd of ['imunisasi 15-06-2026', 'vaksin 15-06-2026', 'imunisasi']) {
    const { ctx, sent } = ctxImunisasi(cmd, { isPremium: false });
    await utility.handle(ctx);
    assert.equal(sent.premium.length, 1, cmd);
    assert.match(sent.premium[0], /premium/i);
    assert.equal(sent.reply.length, 0, cmd);
  }
});

test('.imunisasi: daftar tahap, berikutnya, alias, dan validasi', async () => {
  const now = Date.now();
  const exp = imunisasi.jadwalImunisasi({ year: 2026, month: 6, day: 15 }, { now });
  const dasar = ctxImunisasi('imunisasi 15-06-2026');
  await utility.handle(dasar.ctx);
  assert.match(dasar.sent.reply[0], /💉 \*Jadwal Imunisasi Anak\*/);
  assert.ok(dasar.sent.reply[0].includes(`Selesai: ${exp.selesaiCount}/${exp.items.length}`));
  if (exp.berikutnya) {
    assert.ok(dasar.sent.reply[0].includes(`Berikutnya: ${exp.berikutnya.label}`));
  }
  assert.ok(dasar.sent.reply[0].includes('HB-0, BCG'));
  assert.ok(dasar.sent.reply[0].includes('Campak/MR-2'));
  assert.match(dasar.sent.reply[0], /puskesmas\/posyandu/);
  assert.equal((dasar.sent.reply[0].match(/✅/g) || []).length, exp.selesaiCount);

  const alias = ctxImunisasi('vaksin 15-06-2026');
  await utility.handle(alias.ctx);
  assert.match(alias.sent.reply[0], /💉 \*Jadwal Imunisasi Anak\*/);

  const tanpaArgs = ctxImunisasi('imunisasi');
  await utility.handle(tanpaArgs.ctx);
  assert.match(tanpaArgs.sent.reply[0], /Format: \.imunisasi <tanggal lahir anak>/);

  const tanggalSalah = ctxImunisasi('imunisasi ngawur');
  await utility.handle(tanggalSalah.ctx);
  assert.match(tanggalSalah.sent.reply[0], /tidak dikenal/);
  assert.match(tanggalSalah.sent.reply[0], /DD-MM-YYYY/);

  const masaDepan = ctxImunisasi('imunisasi 01-01-2030');
  await utility.handle(masaDepan.ctx);
  assert.match(masaDepan.sent.reply[0], /❌ Tanggal lahir tidak boleh di masa depan/);
});
