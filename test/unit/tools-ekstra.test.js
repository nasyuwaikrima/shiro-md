// Test toolkit ekstra: barcode/label harga, CV PDF, charset converter,
// dan JSON↔YAML — semuanya lokal.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import sharp from 'sharp';
import { importWithTestData } from '../helper.js';

const { 'label-harga': labelHarga, 'cv-pdf': cvPdf, 'charset-convert': charsetConvert, 'yaml-convert': yamlConvert, utility } = await importWithTestData([
  'src/lib/label-harga.js',
  'src/lib/cv-pdf.js',
  'src/lib/charset-convert.js',
  'src/lib/yaml-convert.js',
  'src/commands/utility.js',
]);

function ctx(text, overrides = {}) {
  const sent = {
    reply: /** @type {string[]} */ ([]),
    premium: /** @type {string[]} */ ([]),
    images: /** @type {{ buffer: Buffer }[]} */ ([]),
    documents: /** @type {{ fileName?: string, buffer: Buffer }[]} */ ([]),
  };
  const trimmed = String(text).trim();
  const head = trimmed.match(/^(\S+)(?:\s+([\s\S]*))?$/);
  const rest = head?.[2] || '';
  const parts = rest ? rest.split(/\s+/).filter(Boolean) : [];
  const ctx = {
    m: { chat: '6281@s.whatsapp.net', sender: '6281@s.whatsapp.net', key: { id: 'x' } },
    sock: {
      sendMessage: async (_chat, payload) => {
        if (payload.image) sent.images.push({ buffer: payload.image });
        if (payload.document) sent.documents.push({ fileName: payload.fileName, buffer: payload.document });
        return {};
      },
    },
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

// ---------------- Barcode & label ----------------

test('barcodePng & labelHarga: PNG valid + validasi input', async () => {
  const bc = await labelHarga.barcodePng({ kode: 'KPI-250', scale: 3 });
  const meta = await sharp(bc.buffer).metadata();
  assert.equal(meta.format, 'png');
  assert.ok(meta.width > 100);

  await assert.rejects(() => labelHarga.barcodePng({ kode: '' }), /Kode produk wajib/);
  await assert.rejects(() => labelHarga.barcodePng({ kode: 'x'.repeat(41) }), /maksimal 40/);
  await assert.rejects(
    () => labelHarga.barcodePng({ kode: 'nön-ascii' }),
    /hanya boleh huruf/,
  );

  const label = await labelHarga.labelHarga({
    nama: 'Kopi Arabika 250g',
    harga: 85_000,
    kode: 'KPI-250',
    toko: 'Toko Shiro',
  });
  const metaLabel = await sharp(label.buffer).metadata();
  assert.equal(metaLabel.width, 600);
  assert.equal(metaLabel.height, 360);
  assert.equal(label.kode, 'KPI-250');

  await assert.rejects(() => labelHarga.labelHarga({ nama: "", harga: 1000, kode: "A1" }), /Nama produk wajib/);
  await assert.rejects(
    () => labelHarga.labelHarga({ nama: 'Kopi', harga: -5, kode: 'A1' }),
    /Harga harus angka/,
  );
});

test('command .barcode & .label: PNG terkirim + validasi', async () => {
  const bc = ctx('barcode KPI-250');
  await utility.handle(bc.ctx);
  assert.equal(bc.sent.images.length, 1);
  assert.match(bc.sent.reply[0], /CODE128/);

  const label = ctx('label Kopi Arabika 250g | 85000 | KPI-250 | Toko Shiro');
  await utility.handle(label.ctx);
  assert.equal(label.sent.images.length, 1);
  assert.match(label.sent.reply[0], /🏷️ \*Label harga\* — Kopi Arabika 250g/);
  assert.match(label.sent.reply[0], /Rp 85\.000/);

  const labelSalah = ctx('label | 85000 | KPI');
  await utility.handle(labelSalah.ctx);
  assert.match(labelSalah.sent.reply[0], /❌ Nama produk wajib/);

  const bantuan = ctx('barcode bantuan');
  await utility.handle(bantuan.ctx);
  assert.match(bantuan.sent.reply[0], /\.barcode <kode produk>/);
});

// ---------------- CV PDF ----------------

const CV_VALID =
  'Budi Santoso | Admin Staff | 08123456789 | 3 tahun admin gudang | Admin toko, 2021-2024;Input data & laporan | SMK Bisnis | Excel,Spreadsheet,Akurat';

test('parseCv & renderCvPdf: field lengkap dan validasi', async () => {
  const data = cvPdf.parseCv(CV_VALID);
  assert.equal(data.nama, 'Budi Santoso');
  assert.equal(data.pengalaman.length, 2);
  assert.deepEqual(data.skill, ['Excel', 'Spreadsheet', 'Akurat']);

  assert.throws(() => cvPdf.parseCv('a | b | c | d | e'), /Butuh 6 bagian/);
  assert.throws(() => cvPdf.parseCv(' | posisi | k | r | p | pend | skill'), /Nama wajib/);
  assert.throws(
    () => cvPdf.parseCv('Budi | posisi | k | r |  | pend | skill'),
    /Minimal 1 pengalaman/,
  );

  const { buffer, nama } = await cvPdf.renderCvPdf(data);
  assert.equal(nama, 'Budi Santoso');
  assert.ok(buffer.length > 1000);
  assert.ok(buffer.subarray(0, 4).toString() === '%PDF');
});

test('command .cv: PDF terkirim + validasi bagian', async () => {
  const cv = ctx(`cv ${CV_VALID}`);
  await utility.handle(cv.ctx);
  assert.equal(cv.sent.documents.length, 1);
  assert.equal(cv.sent.documents[0].fileName, 'CV-Budi-Santoso.pdf');
  assert.match(cv.sent.reply[0], /📄 \*CV Budi Santoso\* selesai/);

  const kurang = ctx('cv Budi | Admin | 0812 | ringkas | pengalaman');
  await utility.handle(kurang.ctx);
  assert.match(kurang.cv ? kurang.sent.reply[0] : kurang.sent.reply[0], /Butuh 6 bagian/);
});

// ---------------- Charset ----------------

test('charset: encode/decode utf8, latin1, hex, base64, codepoint', () => {
  assert.equal(charsetConvert.encodeCharset('halo', { format: 'hex' }), '68616c6f');
  assert.equal(charsetConvert.decodeCharset('68616c6f', { format: 'hex' }), 'halo');
  const b64 = charsetConvert.encodeCharset('halo dunia', { format: 'base64' });
  assert.equal(charsetConvert.decodeCharset(b64, { format: 'base64' }), 'halo dunia');
  const cps = charsetConvert.encodeCharset('ab', { format: 'codepoint' });
  assert.equal(cps, 'U+0061 U+0062');
  assert.equal(charsetConvert.decodeCharset('U+0061 U+0062', { format: 'codepoint' }), 'ab');
  const latin1 = charsetConvert.encodeCharset('café', { format: 'latin1' });
  assert.equal(charsetConvert.decodeCharset(latin1, { format: 'latin1' }), 'café');

  assert.throws(() => charsetConvert.encodeCharset('x', { format: 'ebcdic' }), /Format "ebcdic" tidak dikenal/);
  assert.throws(() => charsetConvert.decodeCharset('zz', { format: 'hex' }), /Data HEX tidak valid/);
  assert.throws(() => charsetConvert.decodeCharset('', { format: 'hex' }), /Data kosong/);
});

test('command .charset: semua encoding + decode + validasi', async () => {
  const semua = ctx('charset halo dunia');
  await utility.handle(semua.ctx);
  assert.match(semua.sent.reply[0], /🔤 \*Konversi Charset\*/);
  assert.ok(semua.sent.reply[0].includes('68616c6f2064756e6961'));
  assert.ok(semua.sent.reply[0].includes('U+0068'));

  const decode = ctx('charset decode hex 68616c6f');
  await utility.handle(decode.ctx);
  assert.match(decode.sent.reply[0], /Decode hex/);
  assert.ok(decode.sent.reply[0].includes('halo'));

  const decodeSalah = ctx('charset decode hex zz');
  await utility.handle(decodeSalah.ctx);
  assert.match(decodeSalah.sent.reply[0], /❌ Data HEX tidak valid/);

  const bantuan = ctx('charset bantuan');
  await utility.handle(bantuan.ctx);
  assert.match(bantuan.sent.reply[0], /\.charset decode/);
});

// ---------------- YAML ↔ JSON ----------------

test('yamlToJson & jsonToYaml: bolak-balik dan validasi', () => {
  const { obj, json } = yamlConvert.yamlToJson('nama: Budi\numur: 17');
  assert.deepEqual(obj, { nama: 'Budi', umur: 17 });
  assert.ok(json.includes('"nama": "Budi"'));

  const { yaml } = yamlConvert.jsonToYaml('{"nama":"Budi","umur":17}');
  assert.ok(yaml.includes('nama: Budi'));
  assert.ok(yaml.includes('umur: 17'));

  const bolak = yamlConvert.yamlToJson(yamlConvert.jsonToYaml('{"a":[1,2]}').yaml);
  assert.deepEqual(bolak.obj, { a: [1, 2] });

  assert.throws(() => yamlConvert.yamlToJson(''), /YAML kosong/);
  assert.throws(() => yamlConvert.yamlToJson('nama: [unclosed'), /YAML tidak valid/);
  assert.throws(() => yamlConvert.jsonToYaml('{broken'), /JSON tidak valid/);
  assert.throws(() => yamlConvert.jsonToYaml(''), /JSON kosong/);
});

test('command .yaml/.toyaml: konversi + validasi', async () => {
  const toJson = ctx('yaml nama: Budi\numur: 17');
  await utility.handle(toJson.ctx);
  assert.match(toJson.sent.reply[0], /🔁 \*YAML → JSON\*/);
  assert.ok(toJson.sent.reply[0].includes('"nama": "Budi"'));

  const toYaml = ctx('toyaml {"nama":"Budi","umur":17}');
  await utility.handle(toYaml.ctx);
  assert.match(toYaml.sent.reply[0], /🔁 \*JSON → YAML\*/);
  assert.ok(toYaml.sent.reply[0].includes('nama: Budi'));

  const yamlSalah = ctx('yaml nama: [unclosed');
  await utility.handle(yamlSalah.ctx);
  assert.match(yamlSalah.sent.reply[0], /❌ YAML tidak valid/);

  const jsonSalah = ctx('toyaml {broken');
  await utility.handle(jsonSalah.ctx);
  assert.match(jsonSalah.sent.reply[0], /❌ JSON tidak valid/);
});
