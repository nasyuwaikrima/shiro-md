// Test kamus peribahasa & ungkapan lokal: pencarian teks/arti, filter jenis,
// pilihan acak, harian deterministik WIB, halaman daftar, dan command premium.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { importWithTestData } from '../helper.js';

const { peribahasa, utility } = await importWithTestData([
  'src/lib/peribahasa.js',
  'src/commands/utility.js',
]);

test('resolvePeribahasaKind & formatPeribahasa: alias dan label jenis', () => {
  assert.equal(peribahasa.resolvePeribahasaKind('Peribahasa'), 'peribahasa');
  assert.equal(peribahasa.resolvePeribahasaKind('pepatah'), 'peribahasa');
  assert.equal(peribahasa.resolvePeribahasaKind('proverb'), 'peribahasa');
  assert.equal(peribahasa.resolvePeribahasaKind('Ungkapan'), 'ungkapan');
  assert.equal(peribahasa.resolvePeribahasaKind('idiom'), 'ungkapan');
  assert.equal(peribahasa.resolvePeribahasaKind('ngawur'), null);
  assert.equal(peribahasa.resolvePeribahasaKind(''), null);

  const out = peribahasa.formatPeribahasa(peribahasa.PERIBAHASA[0]);
  assert.match(out, /📖 \*Peribahasa\*/);
  assert.ok(out.includes('"Ada udang di balik batu"'));
  assert.ok(out.includes('Artinya: Ada maksud tersembunyi'));
  const ungkapan = peribahasa.PERIBAHASA.find((p) => p.kind === 'ungkapan');
  assert.match(peribahasa.formatPeribahasa(ungkapan), /📖 \*Ungkapan\*/);
  assert.equal(peribahasa.formatPeribahasa(null), '');
});

test('searchPeribahasa: cari teks, arti, multi-kata, dan filter jenis', () => {
  const udang = peribahasa.searchPeribahasa('udang');
  assert.ok(udang.some((p) => p.text === 'Ada udang di balik batu'));

  const arti = peribahasa.searchPeribahasa('maksud tersembunyi');
  assert.ok(arti.some((p) => p.text === 'Ada udang di balik batu'));

  const mencuri = peribahasa.searchPeribahasa('mencuri');
  assert.ok(mencuri.some((p) => p.text === 'Panjang tangan'));

  const tangan = peribahasa.searchPeribahasa('tangan', { kind: 'ungkapan' });
  assert.ok(tangan.length >= 3);
  assert.ok(tangan.every((p) => p.kind === 'ungkapan'));

  const peribahasaTangan = peribahasa.searchPeribahasa('tangan', {
    kind: 'peribahasa',
  });
  assert.ok(peribahasaTangan.every((p) => p.kind !== 'ungkapan'));
  assert.ok(!peribahasaTangan.some((p) => p.text === 'Panjang tangan'));

  assert.deepEqual(peribahasa.searchPeribahasa(''), []);
  assert.deepEqual(peribahasa.searchPeribahasa('   '), []);
  assert.deepEqual(peribahasa.searchPeribahasa('xyzxyz'), []);

  const banyak = peribahasa.searchPeribahasa('yang', { limit: 3 });
  assert.ok(banyak.length <= 3);
});

test('randomPeribahasa & peribahasaOfDay: acak terbatas dan deterministik WIB', () => {
  const pertama = peribahasa.randomPeribahasa(() => 0);
  assert.equal(pertama.text, peribahasa.PERIBAHASA[0].text);
  const terakhir = peribahasa.randomPeribahasa(() => 0.999);
  assert.equal(terakhir.text, peribahasa.PERIBAHASA.at(-1).text);

  const acakUngkapan = peribahasa.randomPeribahasa(() => 0.5, 'ungkapan');
  assert.equal(acakUngkapan.kind, 'ungkapan');

  const pagi = Date.parse('2027-01-01T01:00:00Z');
  const sore = Date.parse('2027-01-01T10:00:00Z');
  const a = peribahasa.peribahasaOfDay(pagi);
  const b = peribahasa.peribahasaOfDay(sore);
  assert.equal(a.text, b.text);
  assert.equal(a.dateKey, '2027-01-01');
  assert.equal(a.offset, b.offset);

  const besok = peribahasa.peribahasaOfDay(pagi + 24 * 60 * 60 * 1000);
  assert.notEqual(besok.dateKey, a.dateKey);
  assert.notEqual(besok.text, a.text);
  assert.equal(
    besok.offset,
    (a.offset + 1) % peribahasa.PERIBAHASA.length,
  );

  const harianUngkapan = peribahasa.peribahasaOfDay(pagi, 'ungkapan');
  assert.equal(harianUngkapan.kind, 'ungkapan');
});

test('getPeribahasaPage: halaman berukuran tetap, clamp di ujung', () => {
  const total = peribahasa.PERIBAHASA.length;
  const totalPages = Math.ceil(total / peribahasa.PERIBAHASA_PAGE_SIZE);
  const first = peribahasa.getPeribahasaPage(1);
  assert.equal(first.total, total);
  assert.equal(first.totalPages, totalPages);
  assert.equal(first.page, 1);
  assert.equal(first.items.length, peribahasa.PERIBAHASA_PAGE_SIZE);

  const last = peribahasa.getPeribahasaPage(totalPages);
  assert.equal(last.page, totalPages);
  assert.equal(last.items.at(-1).text, peribahasa.PERIBAHASA.at(-1).text);

  assert.equal(peribahasa.getPeribahasaPage(999).page, totalPages);
  assert.equal(peribahasa.getPeribahasaPage(0).page, 1);
  assert.equal(peribahasa.getPeribahasaPage('abc').page, 1);
});

function ctxPeribahasa(text, overrides = {}) {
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

test('peribahasa: pengguna free ditolak dengan promo premium', async () => {
  for (const cmd of ['peribahasa', 'peribahasa udang', 'pepatah', 'ungkapan', 'peribahasa list']) {
    const { ctx, sent } = ctxPeribahasa(cmd, { isPremium: false });
    await utility.handle(ctx);
    assert.equal(sent.premium.length, 1, cmd);
    assert.match(sent.premium[0], /premium/i);
    assert.equal(sent.reply.length, 0, cmd);
  }
});

test('.peribahasa: harian, acak, jenis, dan validasi jenis', async () => {
  const harian = ctxPeribahasa('peribahasa');
  await utility.handle(harian.ctx);
  assert.match(harian.sent.reply[0], /Hari Ini/);
  assert.match(harian.sent.reply[0], /Artinya: /);
  assert.match(harian.sent.reply[0], /\.peribahasa acak/);

  const harianSub = ctxPeribahasa('peribahasa harian');
  await utility.handle(harianSub.ctx);
  assert.match(harianSub.sent.reply[0], /Hari Ini/);

  const acak = ctxPeribahasa('peribahasa acak');
  await utility.handle(acak.ctx);
  assert.match(acak.sent.reply[0], /_Acak ·/);

  const acakUngkapan = ctxPeribahasa('peribahasa acak ungkapan');
  await utility.handle(acakUngkapan.ctx);
  assert.match(acakUngkapan.sent.reply[0], /📖 \*Ungkapan\*/);

  const acakSalah = ctxPeribahasa('peribahasa acak ngawur');
  await utility.handle(acakSalah.ctx);
  assert.match(acakSalah.sent.reply[0], /tidak dikenal/);
  assert.match(acakSalah.sent.reply[0], /peribahasa, ungkapan/);

  const bantuan = ctxPeribahasa('peribahasa bantuan');
  await utility.handle(bantuan.ctx);
  assert.match(bantuan.sent.reply[0], /Format:/);
  assert.match(bantuan.sent.reply[0], /\.peribahasa <kata kunci>/);
});

test('.peribahasa list: halaman, nomor urut, dan batas halaman', async () => {
  const page1 = ctxPeribahasa('peribahasa list');
  await utility.handle(page1.ctx);
  assert.match(page1.sent.reply[0], /Kamus Peribahasa & Ungkapan/);
  assert.ok(page1.sent.reply[0].includes('1. "Ada udang di balik batu"'));
  assert.ok(page1.sent.reply[0].includes('.peribahasa list 2'));

  const page2 = ctxPeribahasa('peribahasa list 2');
  await utility.handle(page2.ctx);
  assert.ok(page2.sent.reply[0].includes('9. '));
  assert.match(page2.sent.reply[0], /\(2\//);

  const last = ctxPeribahasa('peribahasa list 999');
  await utility.handle(last.ctx);
  assert.ok(
    last.sent.reply[0].includes(`"${peribahasa.PERIBAHASA.at(-1).text}"`),
  );
});

test('.peribahasa cari & alias .pepatah/.ungkapan', async () => {
  const cari = ctxPeribahasa('peribahasa udang');
  await utility.handle(cari.ctx);
  assert.match(cari.sent.reply[0], /Hasil: "udang"/);
  assert.ok(cari.sent.reply[0].includes('Ada udang di balik batu'));

  const multi = ctxPeribahasa('peribahasa maksud tersembunyi');
  await utility.handle(multi.ctx);
  assert.ok(multi.sent.reply[0].includes('Ada udang di balik batu'));

  const kosong = ctxPeribahasa('peribahasa xyzxyz');
  await utility.handle(kosong.ctx);
  assert.match(kosong.sent.reply[0], /Tidak ada peribahasa\/ungkapan/);
  assert.match(kosong.sent.reply[0], /\.peribahasa list/);

  const kepanjangan = ctxPeribahasa(`peribahasa ${'a'.repeat(101)}`);
  await utility.handle(kepanjangan.ctx);
  assert.match(kepanjangan.sent.reply[0], /Kata kunci maksimal 100 karakter/);

  const pepatah = ctxPeribahasa('pepatah');
  await utility.handle(pepatah.ctx);
  assert.match(pepatah.sent.reply[0], /Hari Ini/);

  const ungkapan = ctxPeribahasa('ungkapan');
  await utility.handle(ungkapan.ctx);
  assert.match(ungkapan.sent.reply[0], /📖 \*Ungkapan\*/);
  assert.match(ungkapan.sent.reply[0], /Ungkapan acak/);

  const ungkapanCari = ctxPeribahasa('ungkapan mencuri');
  await utility.handle(ungkapanCari.ctx);
  assert.ok(ungkapanCari.sent.reply[0].includes('Panjang tangan'));

  const ungkapanSalah = ctxPeribahasa('ungkapan udang');
  await utility.handle(ungkapanSalah.ctx);
  assert.match(ungkapanSalah.sent.reply[0], /Tidak ada peribahasa\/ungkapan/);
});
