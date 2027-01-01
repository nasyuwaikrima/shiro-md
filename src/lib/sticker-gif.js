// Konversi GIF ke stiker WEBP animasi (sharp, tanpa jaringan):
// maks 512×512 fit inside, animasi tetap jalan bila multi-frame.
// Dipakai command .sticker2.

import sharp from 'sharp';

export const STICKER_SIZE_DEFAULT = 512;
export const STICKER_SIZE_MIN = 64;
export const STICKER_SIZE_MAX = 512;

/**
 * Ubah GIF jadi stiker WEBP (animasi dipertahankan bila multi-frame).
 * @param {Buffer | Uint8Array} buffer
 * @param {{ maxSize?: number }} [opts]
 * @returns {Promise<Buffer>}
 */
export async function gifKeWebpSticker(buffer, { maxSize = STICKER_SIZE_DEFAULT } = {}) {
  const size = Math.max(
    STICKER_SIZE_MIN,
    Math.min(STICKER_SIZE_MAX, Math.round(Number(maxSize) || STICKER_SIZE_DEFAULT)),
  );
  let format = '';
  try {
    format = (await sharp(buffer).metadata()).format || '';
  } catch {
    format = '';
  }
  if (format !== 'gif') {
    throw new Error(`Kirim file GIF untuk dijadikan stiker — format terdeteksi: ${format || 'tidak dikenal'}.`);
  }
  return sharp(buffer, { animated: true })
    .resize({ width: size, height: size, fit: 'inside' })
    .webp({ effort: 4 })
    .toBuffer();
}
