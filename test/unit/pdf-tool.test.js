// Test toolkit PDF lokal (pdf-lib): merge, split per halaman, info,
// kompres ulang, cache per chat TTL/maks, dan command premium .pdf.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PDFDocument, StandardFonts } from 'pdf-lib';
import { importWithTestData } from '../helper.js';

const { 'pdf-tool': pdfTool, utility } = await importWithTestData([
  'src/lib/pdf-tool.js',
  'src/commands/utility.js',
]);

const CHAT = '62810@s.whatsapp.net';

/** PDF uji dengan N halaman + judul. */
async function buatPdf(halaman, judul = 'Dokumen Uji') {
  const doc = await PDFDocument.create();
  doc.setTitle(judul);
  doc.setAuthor('Tester');
  const font = await doc.embedFont(StandardFonts.Helvetica);
  for (let i = 0; i < halaman; i++) {
    const page = doc.addPage([300, 400]);
    page.drawText(`Halaman ${i + 1}`, { x: 40, y: 350, size: 18, font });
  }
  return Buffer.from(await doc.save());
}

test('cachePdf: simpan, maks 5, TTL, list, dan clear', async () => {
  pdfTool.clearPdfCache(CHAT);
  const t0 = Date.UTC(2027, 0, 1, 8, 0, 0);
  const pdfA = await buatPdf(2, 'A');
  const saved = await pdfTool.cachePdf(CHAT, { name: 'a.pdf', buffer: pdfA }, t0);
  assert.equal(saved.count, 1);
  assert.equal(saved.pages, 2);

  await pdfTool.cachePdf(CHAT, { name: 'b.pdf', buffer: await buatPdf(1) }, t0 + 1000);
  let files = pdfTool.getPdfCache(CHAT, t0 + 2000);
  assert.equal(files.length, 2);
  assert.deepEqual(files.map((f) => f.name), ['a.pdf', 'b.pdf']);

  for (let i = 0; i < 4; i++) {
    await pdfTool.cachePdf(CHAT, { name: `x${i}.pdf`, buffer: await buatPdf(1) }, t0 + 3000 + i);
  }
  files = pdfTool.getPdfCache(CHAT, t0 + 5000);
  assert.equal(files.length, pdfTool.PDF_CACHE_MAX);
  assert.equal(files[0].name, 'b.pdf');
  assert.equal(files.at(-1).name, 'x3.pdf');

  const expired = pdfTool.getPdfCache(CHAT, t0 + 7000 + pdfTool.PDF_CACHE_TTL);
  assert.equal(expired.length, 0);

  assert.equal(pdfTool.clearPdfCache(CHAT), true);
  assert.equal(pdfTool.clearPdfCache(CHAT), false);
  assert.equal(pdfTool.getPdfCache(CHAT, t0).length, 0);
});

test('loadPdf: PDF valid terbaca, PDF sampah ditolak', async () => {
  const pdf = await buatPdf(1);
  const { pages } = await pdfTool.loadPdf(pdf);
  assert.equal(pages, 1);
  await assert.rejects(
    () => pdfTool.loadPdf(Buffer.from('bukan pdf')),
    /File bukan PDF yang valid/,
  );
});

test('pdfInfo: halaman, judul, penulis, ukuran, dimensi halaman 1', async () => {
  const info = await pdfTool.pdfInfo(await buatPdf(3, 'Laporan Q1'));
  assert.equal(info.pages, 3);
  assert.equal(info.title, 'Laporan Q1');
  assert.equal(info.author, 'Tester');
  assert.equal(info.halamanPertama.width, 300);
  assert.equal(info.halamanPertama.height, 400);
  assert.ok(info.sizeBytes > 0);
});

test('mergePdfFiles: gabung halaman berurutan, validasi jumlah', async () => {
  const files = [
    { name: 'a.pdf', buffer: await buatPdf(2) },
    { name: 'b.pdf', buffer: await buatPdf(3) },
  ];
  const res = await pdfTool.mergePdfFiles(files);
  assert.equal(res.pages, 5);
  const info = await pdfTool.pdfInfo(res.buffer);
  assert.equal(info.pages, 5);

  await assert.rejects(
    () => pdfTool.mergePdfFiles(files.slice(0, 1)),
    /Butuh minimal 2 PDF/,
  );
  const banyak = [];
  for (let i = 0; i < 6; i++) banyak.push({ buffer: await buatPdf(1) });
  await assert.rejects(
    () => pdfTool.mergePdfFiles(banyak),
    /Maksimal 5 PDF/,
  );
  await assert.rejects(
    () => pdfTool.mergePdfFiles([{ buffer: Buffer.from('sampah') }, files[0]]),
    /File bukan PDF yang valid/,
  );
});

test('splitPdf: satu file per halaman, cap 20, dan PDF invalid', async () => {
  const bagian = await pdfTool.splitPdf(await buatPdf(3));
  assert.equal(bagian.length, 3);
  assert.deepEqual(
    bagian.map((b) => b.page),
    [1, 2, 3],
  );
  for (const b of bagian) {
    const info = await pdfTool.pdfInfo(b.buffer);
    assert.equal(info.pages, 1);
  }

  const pdf25 = await buatPdf(25);
  await assert.rejects(
    () => pdfTool.splitPdf(pdf25),
    /maksimal 20 untuk split/,
  );
  await assert.rejects(
    () => pdfTool.splitPdf(Buffer.from('sampah')),
    /File bukan PDF yang valid/,
  );
});

test('compressPdf: hasil tetap valid dan laporan hemat', async () => {
  const before = await buatPdf(2);
  const c = await pdfTool.compressPdf(before);
  assert.equal(c.pages, 2);
  assert.equal(c.before, before.length);
  assert.equal(c.after, c.buffer.length);
  assert.ok(c.hematPersen >= 0);
  const info = await pdfTool.pdfInfo(c.buffer);
  assert.equal(info.pages, 2);
});

function ctxPdf(text, overrides = {}) {
  const sent = {
    reply: /** @type {string[]} */ ([]),
    premium: /** @type {string[]} */ ([]),
    documents: /** @type {{ fileName?: string, buffer: Buffer }[]} */ ([]),
  };
  const trimmed = String(text).trim();
  const head = trimmed.match(/^(\S+)(?:\s+([\s\S]*))?$/);
  const rest = head?.[2] || '';
  const parts = rest ? rest.split(/\s+/).filter(Boolean) : [];
  const ctx = {
    m: { chat: CHAT, sender: '6281@s.whatsapp.net', key: { id: 'x' } },
    sock: {
      sendMessage: async (_chat, payload) => {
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
    quoted: null,
    mime: '',
    ...overrides,
  };
  return { ctx, sent };
}

test('.pdf: pengguna free ditolak dengan promo premium', async () => {
  for (const cmd of ['pdf info', 'pdf merge', 'pdf', 'pdf list']) {
    const { ctx, sent } = ctxPdf(cmd, { isPremium: false });
    await utility.handle(ctx);
    assert.equal(sent.premium.length, 1, cmd);
    assert.match(sent.premium[0], /premium/i);
    assert.equal(sent.reply.length, 0, cmd);
  }
});

test('.pdf: info, split, compress, merge via cache, list, clear, bantuan', async () => {
  pdfTool.clearPdfCache(CHAT);
  const pdf2 = await buatPdf(2, 'Laporan A');
  const pdf3 = await buatPdf(3, 'Laporan B');

  const info = ctxPdf('pdf info', {
    mime: 'application/pdf',
    quoted: { download: async () => pdf2, msg: { fileName: 'a.pdf' } },
  });
  await utility.handle(info.ctx);
  assert.match(info.sent.reply[0], /📄 \*Info PDF\*/);
  assert.ok(info.sent.reply[0].includes('Halaman : 2'));
  assert.ok(info.sent.reply[0].includes('Laporan A'));
  assert.ok(info.sent.reply[0].includes('Tester'));

  const split = ctxPdf('pdf split', {
    mime: 'application/pdf',
    quoted: { download: async () => pdf3, msg: { fileName: 'b.pdf' } },
  });
  await utility.handle(split.ctx);
  assert.match(split.sent.reply[0], /dipecah jadi 3 file/);
  assert.equal(split.sent.documents.length, 3);
  assert.deepEqual(
    split.sent.documents.map((d) => d.fileName),
    ['halaman-1.pdf', 'halaman-2.pdf', 'halaman-3.pdf'],
  );

  const compress = ctxPdf('pdf compress', {
    mime: 'application/pdf',
    quoted: { download: async () => pdf2, msg: { fileName: 'a.pdf' } },
  });
  await utility.handle(compress.ctx);
  assert.match(compress.sent.reply[0], /🗜️ \*PDF dikompres ulang\*/);
  assert.ok(compress.sent.reply[0].includes('hemat'));
  assert.equal(compress.sent.documents.length, 1);
  assert.equal(compress.sent.documents[0].fileName, 'compressed.pdf');

  const splitTerlaluBanyak = ctxPdf('pdf split', {
    mime: 'application/pdf',
    quoted: { download: async () => await buatPdf(21), msg: { fileName: 'c.pdf' } },
  });
  await utility.handle(splitTerlaluBanyak.ctx);
  assert.match(splitTerlaluBanyak.sent.reply[0], /❌ PDF punya 21 halaman/);

  const infoTanpaPdf = ctxPdf('pdf info');
  await utility.handle(infoTanpaPdf.ctx);
  assert.match(infoTanpaPdf.sent.reply[0], /Kirim\/quote PDF/);

  const mergeKurang = ctxPdf('pdf merge');
  pdfTool.clearPdfCache(CHAT);
  await utility.handle(mergeKurang.ctx);
  assert.match(mergeKurang.sent.reply[0], /❌ Butuh minimal 2 PDF/);

  await pdfTool.cachePdf(CHAT, { name: 'a.pdf', buffer: pdf2 }, Date.now());
  await pdfTool.cachePdf(CHAT, { name: 'b.pdf', buffer: pdf3 }, Date.now());
  const list = ctxPdf('pdf list');
  await utility.handle(list.ctx);
  assert.match(list.sent.reply[0], /Cache PDF \(2\/5\)/);
  assert.ok(list.sent.reply[0].includes('a.pdf — 2 halaman'));
  assert.ok(list.sent.reply[0].includes('b.pdf — 3 halaman'));

  const merge = ctxPdf('pdf merge');
  await utility.handle(merge.ctx);
  assert.match(merge.sent.reply[0], /🧩 \*PDF digabung\*/);
  assert.ok(merge.sent.reply[0].includes('Halaman : 5'));
  assert.equal(merge.sent.documents.length, 1);
  assert.equal(merge.sent.documents[0].fileName, 'merged.pdf');
  assert.equal(pdfTool.getPdfCache(CHAT).length, 0);
  assert.match(merge.sent.reply[0], /Cache dikosongkan/);

  await pdfTool.cachePdf(CHAT, { name: 'a.pdf', buffer: pdf2 }, Date.now());
  const clear = ctxPdf('pdf clear');
  await utility.handle(clear.ctx);
  assert.match(clear.sent.reply[0], /dikosongkan/);
  const clearLagi = ctxPdf('pdf clear');
  await utility.handle(clearLagi.ctx);
  assert.match(clearLagi.sent.reply[0], /sudah kosong/);

  const bantuan = ctxPdf('pdf');
  await utility.handle(bantuan.ctx);
  assert.match(bantuan.sent.reply[0], /Format:/);
  assert.match(bantuan.sent.reply[0], /\.pdf merge/);
});
