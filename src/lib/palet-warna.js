// Palet warna dari gambar lokal (sharp, tanpa jaringan): sampling piksel,
// kuantisasi bucket RGB, ambil warna dominan. Dipakai command .palet.

import sharp from 'sharp';

export const PALET_MAX = 8;
export const PALET_DEFAULT = 5;

function toHex(r, g, b) {
  return `#${[r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('')}`;
}

/**
 * Ekstrak warna dominan dari gambar.
 * @param {Buffer} buffer
 * @param {{ jumlah?: number }} [opts]
 */
export async function paletWarna(buffer, { jumlah = PALET_DEFAULT } = {}) {
  const n = Math.round(Number(jumlah) || PALET_DEFAULT);
  if (!Number.isFinite(n) || n < 3 || n > PALET_MAX) {
    throw new Error(`Jumlah warna harus 3-${PALET_MAX}.`);
  }
  const { data, info } = await sharp(buffer)
    .resize({ width: 64, height: 64, fit: 'inside' })
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  const bucket = new Map();
  for (let i = 0; i < data.length; i += info.channels) {
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    const key = `${Math.round(r / 32)}-${Math.round(g / 32)}-${Math.round(b / 32)}`;
    const cur = bucket.get(key) || { r: 0, g: 0, b: 0, jumlah: 0 };
    cur.r += r;
    cur.g += g;
    cur.b += b;
    cur.jumlah += 1;
    bucket.set(key, cur);
  }

  const dominan = [...bucket.values()]
    .sort((a, b) => b.jumlah - a.jumlah)
    .slice(0, n)
    .map((c) => {
      const r = Math.round(c.r / c.jumlah);
      const g = Math.round(c.g / c.jumlah);
      const b = Math.round(c.b / c.jumlah);
      return { rgb: [r, g, b], hex: toHex(r, g, b), porsi: Math.round((c.jumlah / (info.width * info.height)) * 100) };
    });
  return { warna: dominan, sampelPiksel: info.width * info.height };
}

/** Format palet untuk balasan chat. */
export function formatPalet(p) {
  if (!p || !p.warna?.length) return '';
  const baris = p.warna
    .map((c, i) => `${i + 1}. \`${c.hex}\` — rgb(${c.rgb.join(', ')}) · ±${c.porsi}%`)
    .join('\n');
  return `🎨 *Palet Warna* (${p.warna.length} dominan)\n\n${baris}`;
}
