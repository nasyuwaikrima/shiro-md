// Studio visual lanjutan (sharp + SVG + pdf-lib, tanpa jaringan): desain feed
// Instagram 1080×1080, banner/header grup 1500×500, pola batik dekoratif,
// logo/avatar inisial 512×512, dan sertifikat batch PDF (1 halaman per
// penerima, digabung satu file). Dipakai command .feed, .banner, .batik,
// .logo, .sertifikatbatch.

import sharp from 'sharp';
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import { bungkusTeks } from './kartu.js';

/** @typedef {'quote'|'promo'|'tips'} JenisFeed */
/** @typedef {{ bg: string, aksen: string, teks: string, sub: string }} PaletWarna */
/** @typedef {'kawung'|'parang'|'truntum'|'mega'} MotifBatik */
/** @typedef {'lingkaran'|'kotak'|'perisai'} BentukLogo */

export const FEED_JENIS = ['quote', 'promo', 'tips'];
export const FEED_LEBAR = 1080;
export const FEED_TINGGI = 1080;

/** Bank 6 preset warna (dipakai .feed dan .banner). */
/** @type {Record<string, PaletWarna>} */
export const FEED_WARNA = {
  merah: { bg: '#450a0a', aksen: '#ef4444', teks: '#fef2f2', sub: '#fca5a5' },
  jingga: { bg: '#431407', aksen: '#f97316', teks: '#fff7ed', sub: '#fdba74' },
  hijau: { bg: '#052e16', aksen: '#22c55e', teks: '#f0fdf4', sub: '#86efac' },
  biru: { bg: '#082f49', aksen: '#3b82f6', teks: '#f0f9ff', sub: '#7dd3fc' },
  ungu: { bg: '#2e1065', aksen: '#8b5cf6', teks: '#f5f3ff', sub: '#c4b5fd' },
  pink: { bg: '#500724', aksen: '#ec4899', teks: '#fdf2f8', sub: '#f9a8d4' },
};

export const BANNER_LEBAR = 1500;
export const BANNER_TINGGI = 500;

export const BATIK_MOTIF = ['kawung', 'parang', 'truntum', 'mega'];
export const BATIK_UKURAN_MIN = 800;
export const BATIK_UKURAN_MAKS = 2000;
export const BATIK_WARNA_DASAR = '#f5ecd9';
export const BATIK_WARNA_MOTIF = '#6b3f1d';

export const LOGO_BENTUK = ['lingkaran', 'kotak', 'perisai'];
export const LOGO_SISI = 512;
export const LOGO_WARNA1 = '#0f172a';
export const LOGO_WARNA2 = '#f59e0b';

export const SERTIFIKAT_MAKS = 50;
export const SERTIFIKAT_NAMA_MAKS = 60;

const HEX_RE = /^#[0-9a-f]{6}$/i;

function escapeXml(text) {
  return String(text ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * Teks wajib: trim, rapikan spasi, batas panjang.
 * @param {unknown} nilai
 * @param {string} label
 * @param {number} maks
 * @returns {string}
 */
function wajibTeks(nilai, label, maks) {
  const teks = String(nilai ?? '').replace(/\s+/g, ' ').trim();
  if (!teks) throw new Error(`${label} wajib diisi.`);
  if (teks.length > maks) throw new Error(`${label} maksimal ${maks} karakter.`);
  return teks;
}

/**
 * Teks opsional: trim, rapikan spasi, batas panjang.
 * @param {unknown} nilai
 * @param {string} label
 * @param {number} maks
 * @returns {string}
 */
function opsiTeks(nilai, label, maks) {
  const teks = String(nilai ?? '').replace(/\s+/g, ' ').trim();
  if (teks.length > maks) throw new Error(`${label} maksimal ${maks} karakter.`);
  return teks;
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
 * Ambil preset warna dari bank; string kosong → default.
 * @param {unknown} nilai
 * @param {string} label
 * @returns {PaletWarna}
 */
function ambilPalet(nilai, label) {
  const key = String(nilai ?? '').trim().toLowerCase() || 'biru';
  const palet = FEED_WARNA[key];
  if (!palet) {
    throw new Error(`${label} "${key}" tidak dikenal. Pilihan: ${Object.keys(FEED_WARNA).join(', ')}.`);
  }
  return palet;
}

// ── #277 Desain feed Instagram ─────────────────────────────────────────────

/**
 * Body SVG jenis quote: teks besar di tengah, sub jadi baris penulis.
 * @param {PaletWarna} palet
 * @param {string} judul
 * @param {string} sub
 * @returns {string}
 */
function svgFeedQuote(palet, judul, sub) {
  const size = 72;
  const lh = 94;
  const lines = bungkusTeks(judul, 26).slice(0, 6);
  const penulis = sub ? bungkusTeks(sub, 42).slice(0, 3) : [];
  const pSize = 40;
  const pLh = 52;
  const quoteH = lines.length * lh;
  const penH = penulis.length ? 28 + penulis.length * pLh : 0;
  const top = Math.max(140, Math.round((FEED_TINGGI - quoteH - penH) / 2));
  /** @type {string[]} */
  const bagian = [
    `<rect x="${FEED_LEBAR / 2 - 70}" y="${top}" width="140" height="10" fill="${palet.aksen}"/>`,
  ];
  let y = top + 74 + Math.round(size * 0.85);
  for (const line of lines) {
    bagian.push(
      `<text x="${FEED_LEBAR / 2}" y="${y}" text-anchor="middle" font-family="sans-serif" ` +
        `font-size="${size}" font-weight="bold" fill="${palet.teks}">${escapeXml(line)}</text>`,
    );
    y += lh;
  }
  let yp = top + 74 + quoteH + 28 + Math.round(pSize * 0.85);
  penulis.forEach((line, i) => {
    bagian.push(
      `<text x="${FEED_LEBAR / 2}" y="${yp}" text-anchor="middle" font-family="sans-serif" ` +
        `font-size="${pSize}" fill="${palet.sub}">${escapeXml(i === 0 ? `— ${line}` : line)}</text>`,
    );
    yp += pLh;
  });
  return bagian.join('');
}

/**
 * Body SVG jenis promo: badge harga/promo di atas, judul besar di bawah.
 * @param {PaletWarna} palet
 * @param {string} judul
 * @param {string} sub
 * @returns {string}
 */
function svgFeedPromo(palet, judul, sub) {
  const badgeTeks = (sub || 'PROMO TERBATAS').toUpperCase();
  const bLines = bungkusTeks(badgeTeks, 22).slice(0, 2);
  const bSize = 42;
  const bLh = 54;
  const bW = Math.max(320, Math.max(...bLines.map((l) => l.length)) * 26 + 96);
  const bH = bLines.length * bLh + 44;
  const bX = Math.round((FEED_LEBAR - bW) / 2);
  const bY = 150;
  /** @type {string[]} */
  const bagian = [
    `<rect x="${bX}" y="${bY}" width="${bW}" height="${bH}" rx="22" fill="${palet.aksen}"/>`,
  ];
  let by = bY + 22 + Math.round(bSize * 0.85);
  for (const line of bLines) {
    bagian.push(
      `<text x="${FEED_LEBAR / 2}" y="${by}" text-anchor="middle" font-family="sans-serif" ` +
        `font-size="${bSize}" font-weight="bold" fill="${palet.bg}">${escapeXml(line)}</text>`,
    );
    by += bLh;
  }
  const barY = bY + bH + 64;
  bagian.push(`<rect x="90" y="${barY}" width="130" height="10" fill="${palet.aksen}"/>`);
  const size = 84;
  const lh = 100;
  let y = barY + 120 + Math.round(size * 0.85);
  for (const line of bungkusTeks(judul, 16).slice(0, 5)) {
    bagian.push(
      `<text x="90" y="${y}" font-family="sans-serif" font-size="${size}" ` +
        `font-weight="bold" fill="${palet.teks}">${escapeXml(line)}</text>`,
    );
    y += lh;
  }
  bagian.push(`<rect x="90" y="984" width="900" height="6" fill="${palet.sub}"/>`);
  return bagian.join('');
}

/**
 * Body SVG jenis tips: judul di atas, lalu 3 poin bernomor dari sub ';'.
 * @param {PaletWarna} palet
 * @param {string} judul
 * @param {string} sub
 * @returns {string}
 */
function svgFeedTips(palet, judul, sub) {
  /** @type {string[]} */
  const bagian = [
    `<rect x="90" y="120" width="90" height="10" fill="${palet.aksen}"/>`,
    `<text x="90" y="196" font-family="sans-serif" font-size="34" font-weight="bold" ` +
      `fill="${palet.aksen}" letter-spacing="8">TIPS</text>`,
  ];
  const size = 62;
  const lh = 76;
  const lines = bungkusTeks(judul, 22).slice(0, 5);
  let y = 300;
  for (const line of lines) {
    bagian.push(
      `<text x="90" y="${y}" font-family="sans-serif" font-size="${size}" ` +
        `font-weight="bold" fill="${palet.teks}">${escapeXml(line)}</text>`,
    );
    y += lh;
  }
  const poin = sub
    .split(';')
    .map((p) => p.trim())
    .filter(Boolean)
    .slice(0, 3);
  let rowY = Math.min(640, 300 + (lines.length - 1) * lh + 120);
  poin.forEach((p, i) => {
    bagian.push(`<rect x="90" y="${rowY}" width="64" height="64" rx="14" fill="${palet.aksen}"/>`);
    bagian.push(
      `<text x="122" y="${rowY + 43}" text-anchor="middle" font-family="sans-serif" ` +
        `font-size="34" font-weight="bold" fill="${palet.bg}">${i + 1}</text>`,
    );
    let ty = rowY + 43;
    for (const line of bungkusTeks(p, 32).slice(0, 2)) {
      bagian.push(
        `<text x="182" y="${ty}" font-family="sans-serif" font-size="36" ` +
          `fill="${palet.teks}">${escapeXml(line)}</text>`,
      );
      ty += 44;
    }
    rowY += 108;
  });
  return bagian.join('');
}

/**
 * Desain feed Instagram 1080×1080 PNG. quote: teks besar tengah; promo:
 * badge harga/promo + judul; tips: judul + 3 poin bernomor (sub dipisah ';').
 * @param {{ judul?: unknown, sub?: unknown, warna?: unknown, jenis?: unknown }} [opts]
 * @returns {Promise<Buffer>}
 */
export async function feedDesain(opts = {}) {
  const d = opts ?? {};
  const jenis = String(d.jenis ?? '').trim().toLowerCase() || 'quote';
  if (!FEED_JENIS.includes(jenis)) {
    throw new Error(`Jenis feed "${jenis}" tidak dikenal. Pilihan: ${FEED_JENIS.join(', ')}.`);
  }
  const judul = wajibTeks(d.judul, 'Judul feed', 120);
  const sub = opsiTeks(d.sub, 'Sub feed', 160);
  const palet = ambilPalet(d.warna, 'Warna feed');
  const body =
    jenis === 'quote'
      ? svgFeedQuote(palet, judul, sub)
      : jenis === 'promo'
        ? svgFeedPromo(palet, judul, sub)
        : svgFeedTips(palet, judul, sub);
  const svg =
    `<svg width="${FEED_LEBAR}" height="${FEED_TINGGI}" xmlns="http://www.w3.org/2000/svg">` +
    `<rect width="${FEED_LEBAR}" height="${FEED_TINGGI}" fill="${palet.bg}"/>` +
    body +
    `</svg>`;
  return sharp(Buffer.from(svg)).png().toBuffer();
}

// ── #278 Banner/header grup ────────────────────────────────────────────────

/**
 * Banner/header grup 1500×500 PNG: nama grup besar, tagline opsional,
 * blok aksen di tepi kiri dan atas nama.
 * @param {{ namaGrup?: unknown, tagline?: unknown, warna?: unknown }} [opts]
 * @returns {Promise<Buffer>}
 */
export async function bannerGrup(opts = {}) {
  const d = opts ?? {};
  const nama = wajibTeks(d.namaGrup, 'Nama grup', 40);
  const tagline = opsiTeks(d.tagline, 'Tagline', 80);
  const palet = ambilPalet(d.warna, 'Warna banner');
  const namaLines = bungkusTeks(nama, 20).slice(0, 2);
  const tagLines = tagline ? bungkusTeks(tagline, 44).slice(0, 2) : [];
  const nSize = namaLines.length > 1 ? 88 : 96;
  const nLh = 112;
  const tSize = 38;
  const tLh = 50;
  const gap = tagLines.length ? 44 : 0;
  const total = namaLines.length * nLh + gap + tagLines.length * tLh;
  const top = Math.max(70, Math.round((BANNER_TINGGI - total) / 2));
  /** @type {string[]} */
  const bagian = [
    `<rect x="0" y="0" width="26" height="${BANNER_TINGGI}" fill="${palet.aksen}"/>`,
    `<rect x="90" y="${top}" width="110" height="10" fill="${palet.aksen}"/>`,
  ];
  let y = top + 60 + Math.round(nSize * 0.85);
  for (const line of namaLines) {
    bagian.push(
      `<text x="90" y="${y}" font-family="sans-serif" font-size="${nSize}" ` +
        `font-weight="bold" fill="${palet.teks}">${escapeXml(line)}</text>`,
    );
    y += nLh;
  }
  let ty = top + 60 + namaLines.length * nLh + gap + Math.round(tSize * 0.85);
  for (const line of tagLines) {
    bagian.push(
      `<text x="90" y="${ty}" font-family="sans-serif" font-size="${tSize}" ` +
        `fill="${palet.sub}">${escapeXml(line)}</text>`,
    );
    ty += tLh;
  }
  const svg =
    `<svg width="${BANNER_LEBAR}" height="${BANNER_TINGGI}" xmlns="http://www.w3.org/2000/svg">` +
    `<rect width="${BANNER_LEBAR}" height="${BANNER_TINGGI}" fill="${palet.bg}"/>` +
    bagian.join('') +
    `</svg>`;
  return sharp(Buffer.from(svg)).png().toBuffer();
}

// ── #279 Pola batik ────────────────────────────────────────────────────────

/**
 * Tile SVG motif kawung: 4 elips arah atas/bawah/kiri/kanan + titik.
 * @param {number} t
 * @param {string} w
 * @returns {string}
 */
function motifKawung(t, w) {
  const tebal = (t * 0.04).toFixed(1);
  const el = (x, y, rx, ry) =>
    `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="none" ` +
    `stroke="${w}" stroke-width="${tebal}"/>`;
  const titik = (x, y) => `<circle cx="${x}" cy="${y}" r="${(t * 0.045).toFixed(1)}" fill="${w}"/>`;
  return (
    el(t / 2, t * 0.26, t * 0.15, t * 0.26) +
    el(t / 2, t * 0.74, t * 0.15, t * 0.26) +
    el(t * 0.26, t / 2, t * 0.26, t * 0.15) +
    el(t * 0.74, t / 2, t * 0.26, t * 0.15) +
    titik(t / 2, t / 2) +
    titik(0, 0) +
    titik(t, 0) +
    titik(0, t) +
    titik(t, t)
  );
}

/**
 * Tile SVG motif parang: dua huruf S miring 45° mengalir diagonal.
 * @param {number} t
 * @param {string} w
 * @returns {string}
 */
function motifParang(t, w) {
  const s = (x, y) =>
    `<path d="M 0 ${(-t * 0.28).toFixed(1)} ` +
    `c ${(t * 0.22).toFixed(1)} 0 ${(t * 0.22).toFixed(1)} ${(t * 0.28).toFixed(1)} 0 ${(t * 0.28).toFixed(1)} ` +
    `c ${(-t * 0.22).toFixed(1)} 0 ${(-t * 0.22).toFixed(1)} ${(t * 0.28).toFixed(1)} 0 ${(t * 0.28).toFixed(1)}" ` +
    `transform="translate(${x} ${y}) rotate(45)" fill="none" stroke="${w}" ` +
    `stroke-width="${(t * 0.09).toFixed(1)}" stroke-linecap="round"/>`;
  return s(t * 0.25, t * 0.3) + s(t * 0.75, t * 0.8);
}

/**
 * Titik polygon bintang n lancip.
 * @param {number} cx
 * @param {number} cy
 * @param {number} besar
 * @param {number} kecil
 * @param {number} n
 * @returns {string}
 */
function titikBintang(cx, cy, besar, kecil, n) {
  const pts = [];
  for (let i = 0; i < n * 2; i++) {
    const r = i % 2 === 0 ? besar : kecil;
    const sudut = (Math.PI * i) / n - Math.PI / 2;
    pts.push(`${(cx + r * Math.cos(sudut)).toFixed(1)},${(cy + r * Math.sin(sudut)).toFixed(1)}`);
  }
  return pts.join(' ');
}

/**
 * Tile SVG motif truntum: bintang kecil 8 lancip di tengah & sudut tile.
 * @param {number} t
 * @param {string} w
 * @returns {string}
 */
function motifTruntum(t, w) {
  const bintang = (x, y, r) =>
    `<polygon points="${titikBintang(x, y, r, r * 0.42, 8)}" fill="${w}"/>`;
  return (
    bintang(t / 2, t / 2, t * 0.17) +
    bintang(0, 0, t * 0.11) +
    bintang(t, 0, t * 0.11) +
    bintang(0, t, t * 0.11) +
    bintang(t, t, t * 0.11) +
    `<circle cx="${t / 2}" cy="0" r="${(t * 0.025).toFixed(1)}" fill="${w}"/>` +
    `<circle cx="${t / 2}" cy="${t}" r="${(t * 0.025).toFixed(1)}" fill="${w}"/>`
  );
}

/**
 * Tile SVG motif mega: kipas 3 kelopak + titik pengisi.
 * @param {number} t
 * @param {string} w
 * @returns {string}
 */
function motifMega(t, w) {
  const kelopak = (x, y, len, wid, rot) =>
    `<path d="M 0 ${(-len).toFixed(1)} Q ${wid.toFixed(1)} ${(-len * 0.35).toFixed(1)} 0 0 ` +
    `Q ${(-wid).toFixed(1)} ${(-len * 0.35).toFixed(1)} 0 ${(-len).toFixed(1)} Z" ` +
    `transform="translate(${x} ${y}) rotate(${rot})" fill="none" stroke="${w}" ` +
    `stroke-width="${(t * 0.03).toFixed(1)}"/>`;
  const bx = t / 2;
  const by = t * 0.8;
  return (
    kelopak(bx, by, t * 0.42, t * 0.15, -38) +
    kelopak(bx, by, t * 0.52, t * 0.17, 0) +
    kelopak(bx, by, t * 0.42, t * 0.15, 38) +
    `<circle cx="${bx}" cy="${by}" r="${(t * 0.04).toFixed(1)}" fill="${w}"/>` +
    `<circle cx="${t * 0.15}" cy="${t * 0.15}" r="${(t * 0.03).toFixed(1)}" fill="${w}"/>` +
    `<circle cx="${t * 0.85}" cy="${t * 0.15}" r="${(t * 0.03).toFixed(1)}" fill="${w}"/>`
  );
}

/**
 * @param {MotifBatik} motif
 * @param {number} t
 * @param {string} w
 * @returns {string}
 */
function isiMotif(motif, t, w) {
  if (motif === 'kawung') return motifKawung(t, w);
  if (motif === 'parang') return motifParang(t, w);
  if (motif === 'truntum') return motifTruntum(t, w);
  return motifMega(t, w);
}

/**
 * Pola batik dekoratif (inspirasi motif, bukan pola adat resmi) via SVG
 * `<pattern>` berulang, latar solid, label "inspirasi motif" di bawah.
 * @param {{ motif?: unknown, warnaDasar?: unknown, warnaMotif?: unknown, ukuran?: unknown }} [opts]
 * @returns {Promise<Buffer>}
 */
export async function polaBatik(opts = {}) {
  const d = opts ?? {};
  const motif = String(d.motif ?? '').trim().toLowerCase() || 'kawung';
  if (!BATIK_MOTIF.includes(motif)) {
    throw new Error(`Motif batik "${motif}" tidak dikenal. Pilihan: ${BATIK_MOTIF.join(', ')}.`);
  }
  const dasar = cekHex(d.warnaDasar, 'Warna dasar', BATIK_WARNA_DASAR);
  const motifWarna = cekHex(d.warnaMotif, 'Warna motif', BATIK_WARNA_MOTIF);
  const mentah = d.ukuran == null || String(d.ukuran).trim() === '' ? 1080 : Number(d.ukuran);
  const ukuran = Math.round(mentah);
  if (!Number.isFinite(ukuran) || ukuran < BATIK_UKURAN_MIN || ukuran > BATIK_UKURAN_MAKS) {
    throw new Error(
      `Ukuran kanvas harus angka ${BATIK_UKURAN_MIN}-${BATIK_UKURAN_MAKS} piksel.`,
    );
  }
  const tile = Math.max(60, Math.round(ukuran / 8));
  const fontSize = Math.max(18, Math.round(ukuran * 0.026));
  const stripH = fontSize + 28;
  const label = `Inspirasi motif ${motif} · dekorasi, bukan motif adat resmi`;
  const svg =
    `<svg width="${ukuran}" height="${ukuran}" xmlns="http://www.w3.org/2000/svg">` +
    `<defs><pattern id="pola" width="${tile}" height="${tile}" patternUnits="userSpaceOnUse">` +
    isiMotif(/** @type {MotifBatik} */ (motif), tile, motifWarna) +
    `</pattern></defs>` +
    `<rect width="${ukuran}" height="${ukuran}" fill="${dasar}"/>` +
    `<rect width="${ukuran}" height="${ukuran}" fill="url(#pola)"/>` +
    `<rect x="0" y="${ukuran - stripH}" width="${ukuran}" height="${stripH}" fill="${dasar}"/>` +
    `<text x="26" y="${ukuran - Math.round(stripH / 2) + Math.round(fontSize * 0.35)}" ` +
    `font-family="sans-serif" font-size="${fontSize}" fill="${motifWarna}">${escapeXml(label)}</text>` +
    `</svg>`;
  return sharp(Buffer.from(svg)).png().toBuffer();
}

// ── #283 Logo/avatar inisial ───────────────────────────────────────────────

/**
 * Logo/avatar inisial 512×512 PNG: blok solid warna1 (lingkaran/kotak/
 * perisai) dengan inisial besar warna2, tanpa gradasi.
 * @param {{ inisial?: unknown, bentuk?: unknown, warna1?: unknown, warna2?: unknown }} [opts]
 * @returns {Promise<Buffer>}
 */
export async function logoInisial(opts = {}) {
  const d = opts ?? {};
  const mentah = String(d.inisial ?? '').trim();
  if (!mentah) throw new Error('Inisial wajib diisi (1-3 huruf alfabet).');
  if (!/^[A-Za-z]{1,3}$/.test(mentah)) {
    throw new Error('Inisial harus 1-3 huruf alfabet (A-Z), tanpa angka atau simbol.');
  }
  const inisial = mentah.toUpperCase();
  const bentuk = String(d.bentuk ?? '').trim().toLowerCase() || 'lingkaran';
  if (!LOGO_BENTUK.includes(bentuk)) {
    throw new Error(`Bentuk logo "${bentuk}" tidak dikenal. Pilihan: ${LOGO_BENTUK.join(', ')}.`);
  }
  const w1 = cekHex(d.warna1, 'Warna dasar', LOGO_WARNA1);
  const w2 = cekHex(d.warna2, 'Warna inisial', LOGO_WARNA2);
  const S = LOGO_SISI;
  const blok =
    bentuk === 'lingkaran'
      ? `<circle cx="${S / 2}" cy="${S / 2}" r="${S * 0.47}" fill="${w1}"/>`
      : bentuk === 'kotak'
        ? `<rect x="${S * 0.04}" y="${S * 0.04}" width="${S * 0.92}" height="${S * 0.92}" ` +
          `rx="${S * 0.14}" fill="${w1}"/>`
        : `<path d="M${S / 2} ${S * 0.07} L${S * 0.92} ${S * 0.21} V${S * 0.55} ` +
          `C${S * 0.92} ${S * 0.75} ${S * 0.76} ${S * 0.87} ${S / 2} ${S * 0.95} ` +
          `C${S * 0.24} ${S * 0.87} ${S * 0.08} ${S * 0.75} ${S * 0.08} ${S * 0.55} V${S * 0.21} Z" ` +
          `fill="${w1}"/>`;
  const size = inisial.length === 1 ? 240 : inisial.length === 2 ? 200 : 150;
  const svg =
    `<svg width="${S}" height="${S}" xmlns="http://www.w3.org/2000/svg">` +
    blok +
    `<text x="${S / 2}" y="${S / 2 + Math.round(size * 0.35)}" text-anchor="middle" ` +
    `font-family="sans-serif" font-size="${size}" font-weight="bold" fill="${w2}" ` +
    `letter-spacing="${inisial.length > 1 ? Math.round(size * 0.06) : 0}">${escapeXml(inisial)}</text>` +
    `</svg>`;
  return sharp(Buffer.from(svg)).png().toBuffer();
}

// ── #284 Sertifikat batch ──────────────────────────────────────────────────

/** Karakter di luar WinAnsi dibuang/diganti agar pdf-lib tidak gagal encode. */
function pdfAman(teks) {
  return String(teks ?? '')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/[^\u0020-\u007E\u00A1-\u00FF]/g, '');
}

/**
 * Bungkus teks PDF jadi baris sesuai lebar maksimum (ukur lebar font asli).
 * @param {string} teks
 * @param {import('pdf-lib').PDFFont} font
 * @param {number} size
 * @param {number} maxWidth
 * @returns {string[]}
 */
function wrapPdf(teks, font, size, maxWidth) {
  const kata = String(teks ?? '').split(/\s+/).filter(Boolean);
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
 * Sertifikat batch: satu PDF gabungan A4 landscape, 1 halaman per penerima
 * (border ganda, judul acara, "Diberikan kepada <nama>", tanggal, dan
 * penyelenggara). Maksimal 50 penerima per batch.
 * @param {{ judulAcara?: unknown, tanggal?: unknown, penerima?: unknown, penyelenggara?: unknown }} [opts]
 * @returns {Promise<Uint8Array>}
 */
export async function sertifikatBatch(opts = {}) {
  const d = opts ?? {};
  const acara = wajibTeks(d.judulAcara, 'Judul acara', 100);
  const tanggal = wajibTeks(d.tanggal, 'Tanggal acara', 60);
  const penyelenggara = opsiTeks(d.penyelenggara, 'Nama penyelenggara', 60) || 'Panitia';
  if (!Array.isArray(d.penerima)) throw new Error('Penerima wajib berupa array nama.');
  /** @type {string[]} */
  const daftar = d.penerima.map((p, i) => {
    const nama = String(p ?? '').replace(/\s+/g, ' ').trim();
    if (!nama) throw new Error(`Nama penerima ke-${i + 1} wajib diisi.`);
    if (nama.length > SERTIFIKAT_NAMA_MAKS) {
      throw new Error(`Nama penerima ke-${i + 1} maksimal ${SERTIFIKAT_NAMA_MAKS} karakter.`);
    }
    return nama;
  });
  if (!daftar.length) throw new Error('Minimal 1 penerima sertifikat.');
  if (daftar.length > SERTIFIKAT_MAKS) {
    throw new Error(`Maksimal ${SERTIFIKAT_MAKS} penerima per batch sertifikat.`);
  }

  const doc = await PDFDocument.create();
  doc.setTitle(pdfAman(`Sertifikat ${acara}`));
  doc.setAuthor(pdfAman(penyelenggara));
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const tinta = rgb(0.06, 0.09, 0.16);
  const abu = rgb(0.42, 0.47, 0.55);
  const aksen = rgb(0.96, 0.62, 0.04);
  const LEBAR = 842;
  const TINGGI = 595;

  for (const nama of daftar) {
    const page = doc.addPage([LEBAR, TINGGI]);
    page.drawRectangle({
      x: 26,
      y: 26,
      width: LEBAR - 52,
      height: TINGGI - 52,
      borderColor: aksen,
      borderWidth: 3,
    });
    page.drawRectangle({
      x: 42,
      y: 42,
      width: LEBAR - 84,
      height: TINGGI - 84,
      borderColor: abu,
      borderWidth: 1,
    });
    const label = pdfAman('SERTIFIKAT').split('').join(' ');
    page.drawText(label, {
      x: (LEBAR - bold.widthOfTextAtSize(label, 24)) / 2,
      y: TINGGI - 112,
      size: 24,
      font: bold,
      color: aksen,
    });

    let y = TINGGI - 152;
    for (const line of wrapPdf(pdfAman(acara.toUpperCase()), bold, 20, 620).slice(0, 2)) {
      page.drawText(line, {
        x: (LEBAR - bold.widthOfTextAtSize(line, 20)) / 2,
        y,
        size: 20,
        font: bold,
        color: tinta,
      });
      y -= 28;
    }

    page.drawText('Diberikan kepada', {
      x: (LEBAR - font.widthOfTextAtSize('Diberikan kepada', 13)) / 2,
      y: TINGGI - 260,
      size: 13,
      font,
      color: abu,
    });

    let yn = TINGGI - 310;
    for (const line of wrapPdf(pdfAman(nama), bold, 32, 640).slice(0, 2)) {
      page.drawText(line, {
        x: (LEBAR - bold.widthOfTextAtSize(line, 32)) / 2,
        y: yn,
        size: 32,
        font: bold,
        color: tinta,
      });
      yn -= 42;
    }

    const barisTanggal = pdfAman(`Diberikan pada ${tanggal}`);
    page.drawText(barisTanggal, {
      x: (LEBAR - font.widthOfTextAtSize(barisTanggal, 12)) / 2,
      y: 200,
      size: 12,
      font,
      color: abu,
    });

    page.drawLine({
      start: { x: LEBAR / 2 - 110, y: 118 },
      end: { x: LEBAR / 2 + 110, y: 118 },
      thickness: 0.75,
      color: abu,
    });
    const barisPanitia = pdfAman(penyelenggara);
    page.drawText(barisPanitia, {
      x: (LEBAR - bold.widthOfTextAtSize(barisPanitia, 14)) / 2,
      y: 92,
      size: 14,
      font: bold,
      color: tinta,
    });
  }

  return doc.save();
}
