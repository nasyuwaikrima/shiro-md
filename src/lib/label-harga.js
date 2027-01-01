// Label harga & barcode produk lokal (bwip-js CODE128 + sharp, tanpa
// jaringan): barcode PNG dari kode produk, label lengkap nama + harga.
// Dipakai command .barcode / .label.

import bwipjs from 'bwip-js';
import sharp from 'sharp';

export const LABEL_HARGA_MATA_UANG = 'Rp';

function escapeXml(text) {
  return String(text ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * Render barcode CODE128 jadi PNG buffer.
 * @param {{ kode: string, scale?: number }} opts
 */
export async function barcodePng({ kode, scale = 3 }) {
  const isi = String(kode ?? '').trim();
  if (!isi) throw new Error('Kode produk wajib diisi.');
  if (isi.length > 40) throw new Error('Kode produk maksimal 40 karakter.');
  if (!/^[\x20-\x7e]+$/.test(isi)) {
    throw new Error('Kode produk hanya boleh huruf, angka, dan simbol ASCII.');
  }
  const sc = Math.max(1, Math.min(6, Math.round(Number(scale) || 3)));
  const png = await bwipjs.toBuffer({
    bcid: 'code128',
    text: isi,
    scale: sc,
    height: 12,
    includetext: true,
    textxalign: 'center',
  });
  return { buffer: Buffer.from(png), kode: isi };
}

/**
 * Label harga lengkap: nama produk + harga + barcode.
 * @param {{ nama: string, harga: number, kode: string, toko?: string }} opts
 */
export async function labelHarga({ nama, harga, kode, toko = 'Toko Shiro' }) {
  const nm = String(nama ?? '').trim();
  if (!nm) throw new Error('Nama produk wajib diisi.');
  if (nm.length > 40) throw new Error('Nama produk maksimal 40 karakter.');
  const h = Math.round(Number(harga));
  if (!Number.isFinite(h) || h < 0) throw new Error('Harga harus angka 0 atau lebih.');
  const { buffer: barcode, kode: kodeFinal } = await barcodePng({ kode });
  const meta = await sharp(barcode).metadata();
  const lebar = 600;
  const tinggi = 360;
  const resizeW = lebar - 80;
  const resizeH = Math.round((meta.height / meta.width) * resizeW);
  const barcodeFit = await sharp(barcode)
    .resize({ width: resizeW, height: resizeH })
    .png()
    .toBuffer();
  const svg = Buffer.from(
    `<svg width="${lebar}" height="${tinggi}" xmlns="http://www.w3.org/2000/svg">` +
      `<rect width="${lebar}" height="${tinggi}" fill="#ffffff" stroke="#0f172a" stroke-width="6" rx="12"/>` +
      `<rect x="0" y="0" width="${lebar}" height="70" fill="#0f172a"/>` +
      `<text x="${lebar / 2}" y="48" text-anchor="middle" font-family="sans-serif" ` +
      `font-size="30" font-weight="bold" fill="#ffffff">${escapeXml(String(toko).slice(0, 30))}</text>` +
      `<text x="${lebar / 2}" y="130" text-anchor="middle" font-family="sans-serif" ` +
      `font-size="34" font-weight="bold" fill="#0f172a">${escapeXml(nm)}</text>` +
      `<text x="${lebar / 2}" y="200" text-anchor="middle" font-family="sans-serif" ` +
      `font-size="52" font-weight="bold" fill="#b91c1c">${LABEL_HARGA_MATA_UANG} ${Math.round(h).toLocaleString('id-ID')}</text>` +
      `</svg>`,
  );
  const base = await sharp(svg).png().toBuffer();
  const label = await sharp(base)
    .composite([{ input: barcodeFit, top: 230, left: 40 }])
    .png()
    .toBuffer();
  return { buffer: label, nama: nm, harga: h, kode: kodeFinal };
}
