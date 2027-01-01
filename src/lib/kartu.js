// Kartu ucapan / poster / sertifikat lokal (sharp + SVG, tanpa jaringan):
// template datar warna solid, teks dibungkus otomatis. Dipakai command
// .kartu / .poster / .sertifikat.

import sharp from 'sharp';

export const KARTU_JENIS = {
  ucapan: 'Kartu Ucapan',
  poster: 'Poster Kutipan',
  sertifikat: 'Sertifikat',
};

export const KARTU_MAX_TEKS = 220;
export const KARTU_MAX_SUB = 80;
export const KARTU_LEBAR = 1080;
export const KARTU_TINGGI = 1080;

const KARTU_ALIASES = {
  ucapan: 'ucapan',
  greeting: 'ucapan',
  poster: 'poster',
  quote: 'poster',
  kutipan: 'poster',
  sertifikat: 'sertifikat',
  certificate: 'sertifikat',
  piagam: 'sertifikat',
};

export function resolveKartuJenis(input) {
  const key = String(input ?? '').trim().toLowerCase();
  return KARTU_ALIASES[key] || null;
}

/** Bungkus teks jadi baris ±maxChars (patah di spasi). */
export function bungkusTeks(teks, maxChars = 24) {
  const kata = String(teks ?? '').split(/\s+/).filter(Boolean);
  const baris = [];
  let current = '';
  for (const k of kata) {
    if (!current) {
      current = k;
    } else if (`${current} ${k}`.length <= maxChars) {
      current = `${current} ${k}`;
    } else {
      baris.push(current);
      current = k;
    }
  }
  if (current) baris.push(current);
  return baris;
}

function escapeXml(text) {
  return String(text ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * Susun SVG kartu 1080×1080 (latar solid, aksen amber, tanpa gradasi).
 * @param {{ jenis: string, teks: string, sub?: string }} opts
 */
export function svgKartu({ jenis, teks, sub = '' }) {
  const key = resolveKartuJenis(jenis);
  if (!key) {
    throw new Error(`Jenis kartu "${jenis}" tidak dikenal. Pilihan: ${Object.keys(KARTU_JENIS).join(', ')}`);
  }
  const isi = String(teks ?? '').trim();
  if (!isi) throw new Error('Teks kartu wajib diisi.');
  if (isi.length > KARTU_MAX_TEKS) throw new Error(`Teks kartu maksimal ${KARTU_MAX_TEKS} karakter.`);
  const subTeks = String(sub ?? '').trim().slice(0, KARTU_MAX_SUB);

  const tspan = (lines, x, y, size, fill, weight = 'normal', spacing = 0) =>
    `<text x="${x}" y="${y}" font-family="sans-serif" font-size="${size}" ` +
    `font-weight="${weight}" fill="${fill}" letter-spacing="${spacing}">` +
    lines.map((l) => `<tspan x="${x}" dy="${size * 1.3}">${escapeXml(l)}</tspan>`).join('') +
    `</text>`;

  let body = '';
  if (key === 'ucapan') {
    const lines = bungkusTeks(isi, 26);
    body =
      `<rect x="80" y="120" width="120" height="10" fill="#f59e0b"/>` +
      tspan(['UCAPAN'], 80, 240, 44, '#f59e0b', 'bold', 8) +
      tspan(lines, 80, 380, 64, '#f8fafc', 'bold') +
      (subTeks ? tspan([subTeks], 80, 950, 34, '#94a3b8') : '');
  } else if (key === 'poster') {
    const lines = bungkusTeks(isi, 30);
    const startY = 540 - ((lines.length - 1) * 72) / 2;
    body =
      `<rect x="100" y="90" width="880" height="8" fill="#f59e0b"/>` +
      tspan(lines, 100, startY, 72, '#f8fafc', 'bold') +
      (subTeks ? tspan([`— ${subTeks}`], 100, 960, 36, '#94a3b8') : '') +
      `<rect x="100" y="990" width="880" height="8" fill="#f59e0b"/>`;
  } else {
    const lines = bungkusTeks(isi, 30);
    body =
      `<rect x="60" y="60" width="960" height="960" fill="none" stroke="#f59e0b" stroke-width="6"/>` +
      `<rect x="84" y="84" width="912" height="912" fill="none" stroke="#f8fafc" stroke-opacity="0.25" stroke-width="2"/>` +
      tspan(['SERTIFIKAT'], 540, 300, 64, '#f59e0b', 'bold', 10) +
      tspan([subTeks || 'Diberikan kepada'], 540, 420, 34, '#94a3b8') +
      tspan(lines, 540, 560, 84, '#f8fafc', 'bold') +
      tspan([`Tanggal terbit: ${new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Jakarta' })}`], 540, 940, 30, '#94a3b8');
  }

  return (
    `<svg width="${KARTU_LEBAR}" height="${KARTU_TINGGI}" xmlns="http://www.w3.org/2000/svg">` +
    `<rect width="${KARTU_LEBAR}" height="${KARTU_TINGGI}" fill="#0f172a"/>` +
    body +
    `</svg>`
  );
}

/**
 * Render kartu ke PNG.
 * @param {{ jenis: string, teks: string, sub?: string }} opts
 */
export async function renderKartu(opts) {
  const svg = svgKartu(opts);
  const buffer = await sharp(Buffer.from(svg)).png().toBuffer();
  return { buffer, svg, jenis: resolveKartuJenis(opts.jenis) };
}
