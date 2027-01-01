// Gambar ke ASCII art lokal (sharp, tanpa jaringan): grayscale + resize
// lebar terbatas lalu dipetakan ke karakter gelap→terang. Dipakai command
// .ascii (kirim/quote gambar).

import sharp from 'sharp';

export const ASCII_WIDTH_DEFAULT = 48;
export const ASCII_WIDTH_MAX = 100;
export const ASCII_CHARS = '@#%*+=-:. ';

/**
 * Render gambar jadi teks ASCII.
 * @param {Buffer} buffer
 * @param {{ width?: number, invert?: boolean }} [opts]
 */
export async function gambarKeAscii(buffer, { width = ASCII_WIDTH_DEFAULT, invert = false } = {}) {
  const w = Math.round(Number(width) || ASCII_WIDTH_DEFAULT);
  if (w < 16 || w > ASCII_WIDTH_MAX) {
    throw new Error(`Lebar ASCII harus angka 16-${ASCII_WIDTH_MAX} kolom.`);
  }
  const raw = await sharp(buffer)
    .grayscale()
    .resize({ width: w, fit: 'inside' })
    .raw()
    .toBuffer({ resolveWithObject: true });
  const { data, info } = raw;
  const chars = invert ? [...ASCII_CHARS].reverse().join('') : ASCII_CHARS;
  const baris = [];
  for (let y = 0; y < info.height; y++) {
    let line = '';
    for (let x = 0; x < info.width; x++) {
      const val = data[y * info.width + x];
      const idx = Math.min(
        chars.length - 1,
        Math.floor((val / 255) * chars.length),
      );
      line += chars[idx];
    }
    baris.push(line.replace(/\s+$/, ''));
  }
  return baris.join('\n');
}
