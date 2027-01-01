// Word cloud lokal — SVG lalu dirender PNG via sharp. Tata letak baris
// deterministik (tanpa spiral acak) supaya hasil stabil untuk data sama.

import sharp from 'sharp';

const PALETTE = [
  '#f87171', '#fbbf24', '#34d399', '#60a5fa',
  '#a78bfa', '#f472b6', '#e5e7eb', '#22d3ee',
];
const MAX_WORDS = 30;

function escapeXml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

/** Bangun SVG word cloud. Return null bila tidak ada kata valid. */
export function buildWordCloudSvg(words, { width = 900, height = 480, title = '' } = {}) {
  const list = (Array.isArray(words) ? words : [])
    .map((w) => ({
      word: String(w?.word || w?.text || '').trim(),
      count: Math.max(0, Number(w?.count) || 0),
    }))
    .filter((w) => w.word && w.count > 0)
    .slice(0, MAX_WORDS);
  if (!list.length) return null;

  const maxCount = Math.max(...list.map((w) => w.count));
  const top = title ? 54 : 24;
  const gap = 18;
  let x = 24;
  let y = top;
  let rowHeight = 0;
  /** @type {string[]} */
  const texts = [];
  for (const item of list) {
    const ratio = Math.sqrt(item.count / maxCount);
    const size = Math.round(16 + ratio * 56);
    const widthEst = Math.min(
      width - 48,
      Math.max(size, Math.ceil(item.word.length * size * 0.64)),
    );
    if (x + widthEst > width - 24 && x > 24) {
      x = 24;
      y += rowHeight + 10;
      rowHeight = 0;
    }
    if (y + size > height - 12) break;
    const color = PALETTE[texts.length % PALETTE.length];
    texts.push(
      `<text x="${x}" y="${y + size}" font-family="Arial, Helvetica, sans-serif" ` +
        `font-size="${size}" font-weight="700" fill="${color}">${escapeXml(item.word)}</text>`,
    );
    x += widthEst + gap;
    if (size > rowHeight) rowHeight = size;
  }
  if (!texts.length) return null;
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" ` +
    `viewBox="0 0 ${width} ${height}">` +
    `<rect width="100%" height="100%" fill="#0f172a"/>` +
    (title
      ? `<text x="24" y="34" font-family="Arial, Helvetica, sans-serif" ` +
        `font-size="22" font-weight="700" fill="#e2e8f0">${escapeXml(title)}</text>`
      : '') +
    texts.join('') +
    '</svg>'
  );
}

/** Render word cloud ke PNG. Return null bila tidak ada kata. */
export async function renderWordCloudPng(words, opts = {}) {
  const svg = buildWordCloudSvg(words, opts);
  if (!svg) return null;
  return sharp(Buffer.from(svg)).png().toBuffer();
}
