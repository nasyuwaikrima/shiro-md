// Test konversi CSV → JSON/tabel dan pembuat sitasi: parser kutip,
// batas, format APA/MLA/Chicago, dan command premium .csv/.sitasi.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { importWithTestData } from '../helper.js';

const { 'csv-json': csvJson, sitasi, utility } = await importWithTestData([
  'src/lib/csv-json.js',
  'src/lib/sitasi.js',
  'src/commands/utility.js',
]);

test('parseCsvLine: kutip, koma di dalam kutip, titik koma, kutip ganda', () => {
  assert.deepEqual(csvJson.parseCsvLine('a,b,c'), ['a', 'b', 'c']);
  assert.deepEqual(csvJson.parseCsvLine('"a,b",c'), ['a,b', 'c']);
  assert.deepEqual(csvJson.parseCsvLine('"dia bilang ""halo""",ok'), ['dia bilang "halo"', 'ok']);
  assert.deepEqual(csvJson.parseCsvLine('a;b'), ['a', 'b']);
  assert.deepEqual(csvJson.parseCsvLine(' spasi ,  di sini '), ['spasi', 'di sini']);
});

test('csvToJson: header, baris data, batas, dan validasi', () => {
  const p = csvJson.csvToJson('nama,umur\nBudi,17\nSari,16');
  assert.equal(p.ok, true);
  assert.deepEqual(p.headers, ['nama', 'umur']);
  assert.deepEqual(p.rows, [
    { nama: 'Budi', umur: '17' },
    { nama: 'Sari', umur: '16' },
  ]);
  assert.deepEqual(p.tabel[0], ['Budi', '17']);
  assert.equal(p.terpotong, false);

  assert.equal(csvJson.csvToJson('').ok, false);
  assert.equal(csvJson.csvToJson('a,b').ok, false);
  assert.equal(csvJson.csvToJson('a,b\n').ok, false);
  const tanpaHeader = csvJson.csvToJson(',b\n1,2');
  assert.equal(tanpaHeader.ok, false);
  assert.match(tanpaHeader.error, /header/);

  const terpotong = csvJson.csvToJson(
    `a,b\n${Array.from({ length: 55 }, (_, i) => `${i},x`).join('\n')}`,
  );
  assert.equal(terpotong.ok, true);
  assert.equal(terpotong.rows.length, 50);
  assert.equal(terpotong.terpotong, true);

  const terlaluPanjang = csvJson.csvToJson(`a\n${'x'.repeat(10001)}`);
  assert.equal(terlaluPanjang.ok, false);
  assert.match(terlaluPanjang.error, /Maksimal 10000/);
});

test('formatCsvResult: tabel markdown + JSON preview', () => {
  const p = csvJson.csvToJson('nama,umur\nBudi,17');
  const out = csvJson.formatCsvResult(p);
  assert.match(out, /📊 \*CSV → JSON\* \(1 baris\)/);
  assert.ok(out.includes('| nama | umur |'));
  assert.ok(out.includes('| Budi | 17 |'));
  assert.ok(out.includes('"nama": "Budi"'));
  assert.equal(csvJson.formatCsvResult(null), '');
});

test('buatSitasi: APA/MLA/Chicago, nama dibalik, dan validasi field', () => {
  const meta = { penulis: 'Tulus Prasetyo', tahun: '2019', judul: 'Monokrom', sumber: 'Ruang Vidya' };
  const apa = sitasi.buatSitasi({ ...meta, format: 'apa' });
  assert.equal(
    apa.teks,
    'Prasetyo, T. (2019). *Monokrom*. Ruang Vidya.',
  );
  const mla = sitasi.buatSitasi({ ...meta, format: 'mla' });
  assert.equal(mla.teks, 'Prasetyo, Tulus "Monokrom." Ruang Vidya, 2019.');
  const chicago = sitasi.buatSitasi({ ...meta, format: 'chicago' });
  assert.equal(chicago.teks, 'Prasetyo, Tulus "Monokrom." Ruang Vidya (2019).');

  const satuKata = sitasi.buatSitasi({ ...meta, penulis: 'Narji', format: 'apa' });
  assert.ok(satuKata.teks.startsWith('Narji (2019)'));

  assert.equal(sitasi.resolveSitasiFormat('APA'), 'apa');
  assert.equal(sitasi.resolveSitasiFormat('turabian'), 'chicago');
  assert.equal(sitasi.resolveSitasiFormat('ngawur'), null);

  assert.throws(() => sitasi.buatSitasi({ ...meta, format: 'ieee' }), /Format "ieee" tidak dikenal/);
  assert.throws(() => sitasi.buatSitasi({ ...meta, format: 'apa', tahun: '' }), /Field "tahun" wajib/);
  assert.throws(
    () => sitasi.buatSitasi({ ...meta, format: 'apa', judul: 'x'.repeat(121) }),
    /maksimal 120 karakter/,
  );
});

test('formatSemuaSitasi: tiga gaya sekaligus', () => {
  const out = sitasi.formatSemuaSitasi({
    penulis: 'Tulus Prasetyo', tahun: '2019', judul: 'Monokrom', sumber: 'Ruang Vidya',
  });
  assert.match(out, /📌 \*APA 7\*/);
  assert.match(out, /📌 \*MLA 9\*/);
  assert.match(out, /📌 \*Chicago 17\*/);
});

function ctx(text, overrides = {}) {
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

test('csv/sitasi/kutip: pengguna free ditolak dengan promo premium', async () => {
  for (const cmd of ['csv a,b\n1,2', 'sitasi apa Tulus | 2019 | M | R', 'csv', 'sitasi']) {
    const { ctx: c, sent } = ctx(cmd, { isPremium: false });
    await utility.handle(c);
    assert.equal(sent.premium.length, 1, cmd);
    assert.match(sent.premium[0], /premium/i);
    assert.equal(sent.reply.length, 0, cmd);
  }
});

test('.csv: konversi, preview JSON, dan validasi', async () => {
  const dasar = ctx('csv nama,umur\nBudi,17\nSari,16');
  await utility.handle(dasar.ctx);
  assert.match(dasar.sent.reply[0], /📊 \*CSV → JSON\* \(2 baris\)/);
  assert.ok(dasar.sent.reply[0].includes('| Budi | 17 |'));
  assert.ok(dasar.sent.reply[0].includes('"umur": "17"'));

  const tanpaArgs = ctx('csv');
  await utility.handle(tanpaArgs.ctx);
  assert.match(tanpaArgs.sent.reply[0], /\.nama,umur/);

  const kurangBaris = ctx('csv hanya,header');
  await utility.handle(kurangBaris.ctx);
  assert.match(kurangBaris.sent.reply[0], /❌ Butuh minimal header/);
});

test('.sitasi: satu gaya, ketiga gaya, list, dan validasi', async () => {
  const apa = ctx('sitasi apa Tulus Prasetyo | 2019 | Monokrom | Ruang Vidya');
  await utility.handle(apa.ctx);
  assert.match(apa.sent.reply[0], /📌 \*APA 7\*/);
  assert.ok(apa.sent.reply[0].includes('Prasetyo, T. (2019). *Monokrom*. Ruang Vidya.'));

  const semua = ctx('kutip Tulus Prasetyo | 2019 | Monokrom | Ruang Vidya');
  await utility.handle(semua.ctx);
  assert.match(semua.sent.reply[0], /Daftar Pustaka/);
  assert.match(semua.sent.reply[0], /APA 7/);
  assert.match(semua.sent.reply[0], /Chicago 17/);

  const list = ctx('sitasi list');
  await utility.handle(list.ctx);
  assert.match(list.sent.reply[0], /Format Sitasi/);
  assert.ok(list.sent.reply[0].includes('apa — APA 7'));

  const fieldKurang = ctx('sitasi apa Tulus');
  await utility.handle(fieldKurang.ctx);
  assert.match(fieldKurang.sent.reply[0], /❌ Field "tahun" wajib diisi/);

  const fieldKurang2 = ctx('sitasi apa Tulus | 2019');
  await utility.handle(fieldKurang2.ctx);
  assert.match(fieldKurang2.sent.reply[0], /❌ Field "judul" wajib diisi/);

  const bantuan = ctx('sitasi bantuan');
  await utility.handle(bantuan.ctx);
  assert.match(bantuan.sent.reply[0], /Format:/);
  assert.match(bantuan.sent.reply[0], /\.sitasi <apa\|mla\|chicago>/);
});
