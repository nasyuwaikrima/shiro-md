// Generator invoice & kwitansi PDF lokal (pdf-lib, tanpa jaringan):
// A4 potrait — header toko + judul, info penerima, tabel item,
// subtotal/diskon/total, footer tanda tangan. Dipakai command .invoice.

import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import { wibDate } from './quotes.js';

export const INVOICE_MAX_ITEM = 40;

const A4 = /** @type {[number, number]} */ ([595, 842]);
const MARGIN = 48;
const INK = rgb(0.06, 0.09, 0.16);
const ABU = rgb(0.35, 0.4, 0.5);
const GARIS = rgb(0.85, 0.87, 0.9);
const TEKS_JUDUL = { invoice: 'INVOICE', kwitansi: 'KWITANSI' };

function bersih(v) {
  return String(v ?? '').replace(/\s+/g, ' ').trim();
}

/**
 * Normalisasi & validasi data invoice.
 * @param {{ toko: string, kepada: string, items?: Array<{ nama?: string, qty?: number|string, harga?: number|string }>, diskon?: number|string, catatan?: string, tipe?: string }} data
 * @param {string} [tipe]
 */
function normalisasi(data, tipe) {
  const jenis = tipe === 'kwitansi' ? 'kwitansi' : 'invoice';
  const toko = bersih(data?.toko);
  if (!toko) throw new Error('Nama toko wajib diisi.');
  const kepada = bersih(data?.kepada);
  if (!kepada) throw new Error('Kepada (nama pembeli/penerima) wajib diisi.');
  const items = (Array.isArray(data?.items) ? data.items : []).map((it, i) => {
    const nama = bersih(it?.nama);
    if (!nama) throw new Error(`Nama item ke-${i + 1} wajib diisi.`);
    const qty = Math.round(Number(it?.qty));
    const harga = Math.round(Number(it?.harga));
    if (!Number.isFinite(qty) || qty <= 0 || qty > 100_000) {
      throw new Error(`Qty item ke-${i + 1} harus angka 1-100000.`);
    }
    if (!Number.isFinite(harga) || harga < 0 || harga > 1_000_000_000) {
      throw new Error(`Harga item ke-${i + 1} harus angka 0-1000000000.`);
    }
    return { nama: nama.slice(0, 60), qty, harga };
  });
  if (!items.length) throw new Error('Minimal 1 item.');
  if (items.length > INVOICE_MAX_ITEM) {
    throw new Error(`Maksimal ${INVOICE_MAX_ITEM} item per dokumen.`);
  }
  const diskon = Math.max(0, Math.min(100, Number(data?.diskon) || 0));
  return { jenis, toko, kepada, items, diskon, catatan: bersih(data?.catatan) };
}

function wrapLines(text, font, size, maxWidth) {
  const kata = String(text ?? '').split(/\s+/).filter(Boolean);
  const lines = [];
  let cur = '';
  for (const k of kata) {
    const next = cur ? `${cur} ${k}` : k;
    if (font.widthOfTextAtSize(next, size) <= maxWidth) cur = next;
    else {
      if (cur) lines.push(cur);
      cur = k;
    }
  }
  if (cur) lines.push(cur);
  return lines;
}

/**
 * Render invoice/kwitansi jadi PDF A4 potrait.
 * @param {{ toko: string, kepada: string, items: Array<{ nama: string, qty: number, harga: number }>, diskon?: number, catatan?: string }} data
 * @param {{ tipe?: 'invoice'|'kwitansi' }} [opts]
 * @returns {Promise<Uint8Array>}
 */
export async function buatInvoicePdf(data, { tipe = 'invoice' } = {}) {
  const d = normalisasi(data, tipe);
  const doc = await PDFDocument.create();
  doc.setTitle(`${TEKS_JUDUL[d.jenis]} ${d.toko}`);
  doc.setAuthor(d.toko);
  const page = doc.addPage(A4);
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const width = page.getWidth() - MARGIN * 2;
  const rupiah = (n) => n.toLocaleString('id-ID');
  let y = page.getHeight() - MARGIN;

  const { dateKey } = wibDate();
  const [th, bl, tg] = dateKey.split('-').map(Number);
  const tanggal = `${tg}/${bl}/${th}`;

  page.drawText(d.toko.toUpperCase(), { x: MARGIN, y: y - 20, size: 18, font: bold, color: INK });
  page.drawText(TEKS_JUDUL[d.jenis], { x: MARGIN + width - bold.widthOfTextAtSize(TEKS_JUDUL[d.jenis], 18), y: y - 20, size: 18, font: bold, color: INK });
  y -= 34;
  page.drawText(`Tanggal: ${tanggal}`, { x: MARGIN, y: y - 10, size: 10, font, color: ABU });
  y -= 24;
  page.drawLine({ start: { x: MARGIN, y }, end: { x: MARGIN + width, y }, thickness: 1.5, color: INK });
  y -= 24;

  page.drawText('Kepada', { x: MARGIN, y: y - 10, size: 9, font: bold, color: ABU });
  page.drawText(d.kepada, { x: MARGIN, y: y - 26, size: 12, font: bold, color: INK });
  y -= 44;

  const kolom = { nama: MARGIN, qty: MARGIN + width * 0.5, harga: MARGIN + width * 0.62, jumlah: MARGIN + width };
  page.drawText('ITEM', { x: kolom.nama, y: y - 10, size: 9, font: bold, color: ABU });
  page.drawText('QTY', { x: kolom.qty, y: y - 10, size: 9, font: bold, color: ABU });
  page.drawText('HARGA', { x: kolom.harga, y: y - 10, size: 9, font: bold, color: ABU });
  page.drawText('JUMLAH', { x: kolom.jumlah - bold.widthOfTextAtSize('JUMLAH', 9), y: y - 10, size: 9, font: bold, color: ABU });
  y -= 16;
  page.drawLine({ start: { x: MARGIN, y }, end: { x: MARGIN + width, y }, thickness: 0.75, color: GARIS });
  y -= 4;

  const lebarNama = kolom.qty - kolom.nama - 12;
  for (const it of d.items) {
    y -= 6;
    const teksNama = `${it.nama} @ ${rupiah(it.harga)}`;
    for (const line of wrapLines(teksNama, font, 10, lebarNama)) {
      if (y < MARGIN + 140) throw new Error('Isi terlalu panjang untuk satu halaman invoice.');
      page.drawText(line, { x: kolom.nama, y: y - 10, size: 10, font, color: INK });
      y -= 14;
    }
    y += 14;
    page.drawText(String(it.qty), { x: kolom.qty, y: y - 10, size: 10, font, color: INK });
    page.drawText(rupiah(it.harga), { x: kolom.harga, y: y - 10, size: 10, font, color: INK });
    const jumlah = rupiah(it.qty * it.harga);
    page.drawText(jumlah, { x: kolom.jumlah - font.widthOfTextAtSize(jumlah, 10), y: y - 10, size: 10, font, color: INK });
    y -= 8;
    page.drawLine({ start: { x: MARGIN, y }, end: { x: MARGIN + width, y }, thickness: 0.5, color: GARIS });
  }

  const subtotal = d.items.reduce((s, it) => s + it.qty * it.harga, 0);
  const nilaiDiskon = Math.round((subtotal * d.diskon) / 100);
  const dasar = subtotal - nilaiDiskon;
  y -= 20;
  const barisTotal = [
    ['Subtotal', rupiah(subtotal)],
    ...(d.diskon > 0 ? [['Diskon', `-${rupiah(nilaiDiskon)}`]] : []),
    ['Total', rupiah(dasar)],
  ];
  for (const [label, nilai] of barisTotal) {
    const besar = label === 'Total';
    const f = besar ? bold : font;
    page.drawText(label, { x: kolom.harga, y: y - 12, size: besar ? 13 : 10, font: f, color: INK });
    const t = `${besar ? 'Rp ' : ''}${nilai}`;
    page.drawText(t, { x: kolom.jumlah - f.widthOfTextAtSize(t, besar ? 13 : 10), y: y - 12, size: besar ? 13 : 10, font: f, color: INK });
    y -= besar ? 26 : 18;
  }

  if (d.jenis === 'kwitansi') {
    y -= 14;
    page.drawText('LUNAS', { x: MARGIN, y: y - 24, size: 28, font: bold, color: INK });
    y -= 34;
  }

  if (d.catatan) {
    const lines = wrapLines(`Catatan: ${d.catatan}`, font, 9, width);
    for (const line of lines) {
      if (y < MARGIN + 70) break;
      page.drawText(line, { x: MARGIN, y: y - 10, size: 9, font, color: ABU });
      y -= 13;
    }
  }

  const yTtd = Math.max(y - 30, MARGIN + 50);
  page.drawText(`Hormat kami,\n${d.toko}`, { x: MARGIN, y: yTtd - 20, size: 10, font, color: INK, lineHeight: 14 });
  page.drawLine({ start: { x: MARGIN, y: yTtd - 46 }, end: { x: MARGIN + 140, y: yTtd - 46 }, thickness: 0.75, color: INK });

  return doc.save();
}
