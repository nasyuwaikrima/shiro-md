// Toolkit gambar lokal (sharp, tanpa jaringan): resize, crop center,
// compress JPEG, watermark teks, dan convert format. Dipakai command
// .gambar / .imgtool.

import sharp from 'sharp';

export const IMAGE_MAX_DIM = 3000;
export const IMAGE_QUALITY_DEFAULT = 70;
export const IMAGE_QUALITY_RANGE = { min: 10, max: 95 };
export const IMAGE_FORMATS = ['jpeg', 'png', 'webp'];

function cekDim(nilai, nama) {
  const n = Math.round(Number(nilai));
  if (!Number.isFinite(n) || n < 16 || n > IMAGE_MAX_DIM) {
    throw new Error(`${nama} harus angka 16-${IMAGE_MAX_DIM} piksel.`);
  }
  return n;
}

function cekKualitas(nilai) {
  const n = Math.round(Number(nilai));
  if (!Number.isFinite(n) || n < IMAGE_QUALITY_RANGE.min || n > IMAGE_QUALITY_RANGE.max) {
    throw new Error(
      `Kualitas harus angka ${IMAGE_QUALITY_RANGE.min}-${IMAGE_QUALITY_RANGE.max}.`,
    );
  }
  return n;
}

function escapeXml(text) {
  return String(text ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * Resize lebar (dan opsional tinggi, cover center).
 * @param {Buffer} buffer
 * @param {{ width?: number, height?: number | null }} [opts]
 */
export async function resizeImage(buffer, { width, height = null } = {}) {
  const w = cekDim(width, 'Lebar');
  const h = height !== null && height !== undefined ? cekDim(height, 'Tinggi') : null;
  return sharp(buffer)
    .resize({ width: w, height: h ?? undefined, fit: h ? 'cover' : 'inside' })
    .toBuffer();
}

/**
 * Crop center ke dimensi persis (cover).
 * @param {Buffer} buffer
 * @param {{ width?: number, height?: number }} [opts]
 */
export async function cropImage(buffer, { width, height } = {}) {
  const w = cekDim(width, 'Lebar');
  const h = cekDim(height, 'Tinggi');
  return sharp(buffer).resize({ width: w, height: h, fit: 'cover', position: 'centre' }).toBuffer();
}

/** Compress: konversi ke JPEG dengan kualitas tertentu. */
export async function compressImage(buffer, { quality = IMAGE_QUALITY_DEFAULT } = {}) {
  const q = cekKualitas(quality);
  return sharp(buffer).jpeg({ quality: q, mozjpeg: true }).toBuffer();
}

/**
 * Watermark teks di kiri bawah (SVG composite).
 * @param {Buffer} buffer
 * @param {{ text?: string, opacity?: number }} [opts]
 */
export async function watermarkImage(buffer, { text, opacity = 0.75 } = {}) {
  const teks = String(text ?? '').trim();
  if (!teks) throw new Error('Teks watermark tidak boleh kosong.');
  if (teks.length > 60) throw new Error('Teks watermark maksimal 60 karakter.');
  const meta = await sharp(buffer).metadata();
  const width = meta.width || 800;
  const fontSize = Math.max(14, Math.round(width / 16));
  const padding = Math.round(fontSize * 0.5);
  const svg = Buffer.from(
    `<svg width="${width}" height="${fontSize + padding * 2}" xmlns="http://www.w3.org/2000/svg">` +
      `<text x="${padding}" y="${fontSize + padding * 0.5}" font-family="sans-serif" ` +
      `font-size="${fontSize}" font-weight="bold" fill="white" fill-opacity="${opacity}" ` +
      `stroke="black" stroke-width="${Math.max(1, Math.round(fontSize / 24))}" ` +
      `paint-order="stroke">${escapeXml(teks)}</text></svg>`,
  );
  return sharp(buffer)
    .composite([{ input: svg, gravity: 'southwest' }])
    .toBuffer();
}

/** Convert format: jpeg | png | webp. */
export async function convertImage(buffer, { format = 'jpeg', quality = IMAGE_QUALITY_DEFAULT } = {}) {
  const fmt = String(format ?? '').toLowerCase();
  if (!IMAGE_FORMATS.includes(fmt)) {
    throw new Error(`Format "${format}" tidak dikenal. Pilihan: ${IMAGE_FORMATS.join(', ')}`);
  }
  const pipeline = sharp(buffer);
  if (fmt === 'png') return pipeline.png().toBuffer();
  if (fmt === 'webp') return pipeline.webp({ quality: cekKualitas(quality) }).toBuffer();
  return pipeline.jpeg({ quality: cekKualitas(quality) }).toBuffer();
}

/**
 * Metadata ringkas untuk balasan.
 * @param {Buffer} buffer
 * @returns {Promise<{ width: number, height: number, format: string, sizeBytes: number }>}
 */
export async function imageInfo(buffer) {
  const meta = await sharp(buffer).metadata();
  return {
    width: meta.width || 0,
    height: meta.height || 0,
    format: meta.format || 'tidak dikenal',
    sizeBytes: buffer.length,
  };
}

/** Ekstensi file dari nama format sharp. */
export function ekstensiFormat(format) {
  if (format === 'jpeg') return 'jpg';
  return format || 'jpg';
}
