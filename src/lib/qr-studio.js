// QR code & barcode lokal (bwip-js + sharp, tanpa jaringan): QR PNG,
// barcode multi-simbologi, dan QR berlogo. Decoder QR tidak dipasang di
// server, jadi decodeQr selalu gagal dengan pesan yang jelas.
// Dipakai command .qr, .barcode, .qrlogo.

import bwipjs from 'bwip-js';
import sharp from 'sharp';

export const QR_SCALE_DEFAULT = 8;
export const QR_SCALE_MAX = 20;
export const QR_TEKS_MAKS = 1000;
export const BARCODE_SYMBOLOGIES = ['code128', 'code39', 'ean13', 'upca', 'itf14', 'codabar'];
export const QR_DARK_DEFAULT = '#101820';

const HEX_RE = /^#[0-9a-f]{6}$/i;
const ASCII_RE = /^[\x20-\x7e]+$/;

/**
 * Render bwip-js dengan pesan error Bahasa Indonesia.
 * @param {import('bwip-js').RenderOptions} opts
 * @param {string} label
 * @returns {Promise<Buffer>}
 */
async function bwipRender(opts, label) {
  try {
    return Buffer.from(await bwipjs.toBuffer(opts));
  } catch (err) {
    const pesan = err instanceof Error ? err.message : String(err);
    throw new Error(`Gagal membuat ${label}: ${pesan}`);
  }
}

/**
 * Validasi warna hex, kembalikan default kalau kosong.
 * @param {unknown} nilai
 * @param {string} nama
 * @param {string} bawaan
 * @returns {string}
 */
function cekHex(nilai, nama, bawaan) {
  if (nilai === null || nilai === undefined || nilai === '') return bawaan;
  const warna = String(nilai).trim();
  if (!HEX_RE.test(warna)) throw new Error(`${nama} harus kode hex, contoh ${bawaan}.`);
  return warna;
}

/**
 * Validasi isi QR: wajib, batas panjang, dan ASCII printable.
 * @param {unknown} nilai
 * @returns {string}
 */
function cekIsiQr(nilai) {
  const isi = String(nilai ?? '').trim();
  if (!isi) throw new Error('Teks QR wajib diisi.');
  if (isi.length > QR_TEKS_MAKS) throw new Error(`Teks QR maksimal ${QR_TEKS_MAKS} karakter.`);
  if (!ASCII_RE.test(isi)) {
    throw new Error('Teks QR hanya boleh huruf, angka, dan simbol ASCII.');
  }
  return isi;
}

/**
 * Buat QR code PNG dari teks.
 * @param {string} text
 * @param {{ scale?: number }} [opts]
 * @returns {Promise<Buffer>}
 */
export async function buatQr(text, { scale = QR_SCALE_DEFAULT } = {}) {
  const isi = cekIsiQr(text);
  const sc = Math.max(1, Math.min(QR_SCALE_MAX, Math.round(Number(scale) || QR_SCALE_DEFAULT)));
  return bwipRender(
    { bcid: 'qrcode', text: isi, scale: sc, paddingwidth: 4, backgroundcolor: 'FFFFFF' },
    'QR',
  );
}

/**
 * Buat barcode PNG (default CODE128).
 * @param {string} text
 * @param {{ symbology?: string }} [opts]
 * @returns {Promise<Buffer>}
 */
export async function buatBarcode(text, { symbology = 'code128' } = {}) {
  const isi = String(text ?? '').trim();
  if (!isi) throw new Error('Teks barcode wajib diisi.');
  if (isi.length > 60) throw new Error('Teks barcode maksimal 60 karakter.');
  if (!ASCII_RE.test(isi)) {
    throw new Error('Teks barcode hanya boleh huruf, angka, dan simbol ASCII.');
  }
  const bcid = String(symbology ?? '').toLowerCase().trim();
  if (!BARCODE_SYMBOLOGIES.includes(bcid)) {
    throw new Error(`Simbologi barcode tidak dikenal. Pilihan: ${BARCODE_SYMBOLOGIES.join(', ')}`);
  }
  return bwipRender(
    {
      bcid,
      text: isi,
      scale: 3,
      height: 12,
      includetext: true,
      textxalign: 'center',
      paddingwidth: 2,
      backgroundcolor: 'FFFFFF',
    },
    'barcode',
  );
}

/**
 * Decoder QR belum tersedia di server (jsqr tidak terpasang).
 * @param {Buffer | Uint8Array} buffer
 * @returns {Promise<never>}
 */
export async function decodeQr(buffer) {
  throw new Error('Decoder QR belum tersedia di server.');
}

/**
 * QR PNG dengan warna modul kustom dan opsional logo di tengah
 * (kotak putih di belakang logo, logo ~30% ukuran QR).
 * @param {{ data?: string | null, dark?: string | null, logo?: Buffer | Uint8Array | null }} [opts]
 * @returns {Promise<Buffer>}
 */
export async function qrBerlogo({ data, dark = null, logo = null } = {}) {
  const isi = cekIsiQr(data);
  const warna = cekHex(dark, 'Warna QR', QR_DARK_DEFAULT);
  const base = await bwipRender(
    { bcid: 'qrcode', text: isi, scale: 10, paddingwidth: 4, backgroundcolor: 'FFFFFF' },
    'QR',
  );
  const tinted = await sharp(base).tint(warna).png().toBuffer();
  if (!logo) return tinted;
  const meta = await sharp(tinted).metadata();
  const width = meta.width ?? 0;
  const height = meta.height ?? 0;
  const boxSize = Math.max(1, Math.round(Math.min(width, height) * 0.34));
  const logoSize = Math.max(1, Math.round(Math.min(width, height) * 0.3));
  const box = await sharp({
    create: { width: boxSize, height: boxSize, channels: 3, background: '#ffffff' },
  })
    .png()
    .toBuffer();
  const logoFit = await sharp(logo)
    .resize({ width: logoSize, height: logoSize, fit: 'inside' })
    .png()
    .toBuffer();
  const logoMeta = await sharp(logoFit).metadata();
  const logoW = logoMeta.width ?? logoSize;
  const logoH = logoMeta.height ?? logoSize;
  return sharp(tinted)
    .composite([
      { input: box, left: Math.round((width - boxSize) / 2), top: Math.round((height - boxSize) / 2) },
      { input: logoFit, left: Math.round((width - logoW) / 2), top: Math.round((height - logoH) / 2) },
    ])
    .png()
    .toBuffer();
}
