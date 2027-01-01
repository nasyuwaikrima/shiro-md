// Toolkit PDF lokal (pdf-lib, tanpa jaringan): cache dokumen per chat
// untuk merge, info, split per halaman, dan kompres ulang (object streams).
// Dipakai command .pdf.

import { PDFDocument } from 'pdf-lib';

export const PDF_CACHE_MAX = 5;
export const PDF_CACHE_TTL = 30 * 60_000;
export const PDF_SPLIT_MAX_PAGES = 20;

/** @type {Map<string, { files: { name: string, buffer: Buffer, pages: number, cachedAt: number }[] }>} */
const pdfCache = new Map();

function bersihkanKadaluarsa(entry, now) {
  if (!entry) return entry;
  entry.files = entry.files.filter((f) => now - f.cachedAt < PDF_CACHE_TTL);
  return entry;
}

/** Muat PDF dan kembalikan dokumen + jumlah halaman; error bila bukan PDF. */
export async function loadPdf(buffer) {
  try {
    const doc = await PDFDocument.load(buffer, { ignoreEncryption: true });
    return { doc, pages: doc.getPageCount() };
  } catch {
    throw new Error('File bukan PDF yang valid.');
  }
}

/**
 * Simpan PDF ke cache chat untuk .pdf merge.
 * @param {string} chat
 * @param {{ name?: string, buffer: Buffer }} file
 * @param {number} [now]
 */
export async function cachePdf(chat, { name = 'dokumen.pdf', buffer }, now = Date.now()) {
  const { pages } = await loadPdf(buffer);
  const entry = bersihkanKadaluarsa(pdfCache.get(chat), now) || { files: [] };
  entry.files.push({ name, buffer, pages, cachedAt: now });
  while (entry.files.length > PDF_CACHE_MAX) entry.files.shift();
  pdfCache.set(chat, entry);
  return { count: entry.files.length, max: PDF_CACHE_MAX, name, pages };
}

/** Daftar PDF yang tersimpan untuk chat (kembali & bersih dari kadaluarsa). */
export function getPdfCache(chat, now = Date.now()) {
  const entry = bersihkanKadaluarsa(pdfCache.get(chat), now);
  if (!entry) return [];
  return entry.files.map((f) => ({ ...f }));
}

/** Hapus cache PDF chat; return true bila ada yang dihapus. */
export function clearPdfCache(chat) {
  return pdfCache.delete(chat);
}

/**
 * Gabungkan beberapa PDF (2-5) menjadi satu dokumen.
 * @param {{ name?: string, buffer: Buffer }[]} files
 */
export async function mergePdfFiles(files) {
  if (!Array.isArray(files) || files.length < 2) {
    throw new Error('Butuh minimal 2 PDF. Kirim PDF-nya dulu, lalu .pdf merge.');
  }
  if (files.length > PDF_CACHE_MAX) {
    throw new Error(`Maksimal ${PDF_CACHE_MAX} PDF per gabungan.`);
  }
  const out = await PDFDocument.create();
  let pages = 0;
  for (const file of files) {
    const { doc } = await loadPdf(file.buffer);
    const copied = await out.copyPages(doc, doc.getPageIndices());
    for (const page of copied) out.addPage(page);
    pages += copied.length;
  }
  const saved = await out.save({ useObjectStreams: true });
  return { buffer: Buffer.from(saved), pages };
}

/**
 * Info dokumen PDF: halaman, judul, penulis, ukuran.
 * @param {Buffer} buffer
 */
export async function pdfInfo(buffer) {
  const { doc, pages } = await loadPdf(buffer);
  const t = doc.getTitle();
  const a = doc.getAuthor();
  const first = doc.getPage(0);
  const { width, height } = first.getSize();
  return {
    pages,
    title: t || '(tanpa judul)',
    author: a || '(tanpa penulis)',
    sizeBytes: buffer.length,
    halamanPertama: { width: Math.round(width), height: Math.round(height) },
  };
}

/**
 * Pecah PDF jadi file per halaman (maks 20 halaman).
 * @param {Buffer} buffer
 * @param {{ maxPages?: number }} [opts]
 */
export async function splitPdf(buffer, { maxPages = PDF_SPLIT_MAX_PAGES } = {}) {
  const { doc, pages } = await loadPdf(buffer);
  if (pages > maxPages) {
    throw new Error(`PDF punya ${pages} halaman — maksimal ${maxPages} untuk split.`);
  }
  const hasil = [];
  for (const [i, pageIndex] of doc.getPageIndices().entries()) {
    const out = await PDFDocument.create();
    const [page] = await out.copyPages(doc, [pageIndex]);
    out.addPage(page);
    const saved = await out.save({ useObjectStreams: true });
    hasil.push({ page: i + 1, buffer: Buffer.from(saved), pages: 1 });
  }
  return hasil;
}

/**
 * Kompres ulang PDF (object streams + metadata dipertahankan).
 * Besar kemenangan tergantung PDF sumber.
 * @param {Buffer} buffer
 */
export async function compressPdf(buffer) {
  const { doc, pages } = await loadPdf(buffer);
  const saved = await doc.save({ useObjectStreams: true });
  const out = Buffer.from(saved);
  return {
    buffer: out,
    pages,
    before: buffer.length,
    after: out.length,
    hematPersen: buffer.length
      ? Math.max(0, Math.round(((buffer.length - out.length) / buffer.length) * 100))
      : 0,
  };
}
