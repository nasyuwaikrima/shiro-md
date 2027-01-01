// Studio media lokal (sharp, tanpa jaringan): efek foto, meme caption,
// kolase grid, wallpaper kutipan, dan thumbnail video. Dipakai command
// .efek, .meme, .kolase, .wallpaper, .thumbnail.

import sharp from 'sharp';

export const EFEK_FOTO_LIST = [
  'grayscale',
  'sepia',
  'blur',
  'sharpen',
  'negatif',
  'vintage',
  'kontras',
  'hangat',
];

export const KOLASE_MIN = 2;
export const KOLASE_MAX = 6;
export const KOLASE_SEL = 500;
export const KOLASE_GAP = 8;

export const WALLPAPER_LEBAR = 1080;
export const WALLPAPER_TINGGI = 1350;
export const WALLPAPER_WARNA = '#101820';

export const THUMBNAIL_LEBAR = 1280;
export const THUMBNAIL_TINGGI = 720;
export const THUMBNAIL_WARNA = '#101820';
export const THUMBNAIL_AKSEN = '#f59e0b';

const HEX_RE = /^#[0-9a-f]{6}$/i;

function escapeXml(text) {
  return String(text ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * Pecah teks jadi baris ≤ maks karakter (kata utuh, kata panjang dipotong).
 * @param {string} teks
 * @param {number} maks
 * @returns {string[]}
 */
function wrapTeks(teks, maks) {
  const kata = teks.split(/\s+/).filter(Boolean);
  /** @type {string[]} */
  const baris = [];
  let saat = '';
  for (const k of kata) {
    let potong = k;
    while (potong.length > maks) {
      if (saat) {
        baris.push(saat);
        saat = '';
      }
      baris.push(potong.slice(0, maks));
      potong = potong.slice(maks);
    }
    if (!saat) saat = potong;
    else if ((saat + ' ' + potong).length <= maks) saat += ' ' + potong;
    else {
      baris.push(saat);
      saat = potong;
    }
  }
  if (saat) baris.push(saat);
  return baris;
}

/**
 * Validasi teks input: trim, wajib isi, dan batas panjang.
 * @param {unknown} nilai
 * @param {{ nama: string, wajib: boolean, maks: number }} opts
 * @returns {string}
 */
function cekTeks(nilai, { nama, wajib, maks }) {
  const teks = String(nilai ?? '').trim();
  if (wajib && !teks) throw new Error(`${nama} wajib diisi.`);
  if (teks.length > maks) throw new Error(`${nama} maksimal ${maks} karakter.`);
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
 * Terapkan efek foto dan hasilkan JPEG.
 * @param {Buffer | Uint8Array} buffer
 * @param {string} jenis
 * @returns {Promise<Buffer>}
 */
export async function efekFoto(buffer, jenis) {
  const efek = String(jenis ?? '').toLowerCase().trim();
  if (!EFEK_FOTO_LIST.includes(efek)) {
    throw new Error(`Jenis efek tidak dikenal. Pilihan: ${EFEK_FOTO_LIST.join(', ')}`);
  }
  const img = sharp(buffer);
  switch (efek) {
    case 'grayscale':
      img.grayscale();
      break;
    case 'sepia':
      img.grayscale().tint('#c9a36b');
      break;
    case 'blur':
      img.blur(6);
      break;
    case 'sharpen':
      img.sharpen({ sigma: 2 });
      break;
    case 'negatif':
      img.negate({ alpha: false });
      break;
    case 'vintage':
      img.modulate({ saturation: 0.55, brightness: 1.05 }).tint('#d2b48c');
      break;
    case 'kontras':
      img.linear(1.3, -38);
      break;
    case 'hangat':
      img.modulate({ saturation: 1.15 }).tint('#ffb26b');
      break;
  }
  return img.jpeg({ quality: 88, mozjpeg: true }).toBuffer();
}

/**
 * Tambah caption meme: teks putih outline hitam, atas &/atau bawah gambar.
 * Sisi panjang maks 1024 piksel. Hasil PNG.
 * @param {Buffer | Uint8Array} buffer
 * @param {string} teksAtas
 * @param {string | null | undefined} [teksBawah]
 * @returns {Promise<Buffer>}
 */
export async function memeCaption(buffer, teksAtas, teksBawah) {
  const atas = cekTeks(teksAtas, { nama: 'Teks atas', wajib: true, maks: 100 });
  const bawah = cekTeks(teksBawah ?? '', { nama: 'Teks bawah', wajib: false, maks: 100 });
  const base = await sharp(buffer)
    .resize({ width: 1024, height: 1024, fit: 'inside', withoutEnlargement: true })
    .png()
    .toBuffer();
  const meta = await sharp(base).metadata();
  const width = meta.width ?? 0;
  const height = meta.height ?? 0;
  const fontSize = Math.max(14, Math.min(80, Math.round(width / 14)));
  const lineHeight = Math.round(fontSize * 1.2);
  const padding = Math.round(fontSize * 0.6);
  const stroke = Math.max(1.5, fontSize / 12);

  /** @type {string[]} */
  const teks = [];
  const linesAtas = wrapTeks(atas.toUpperCase(), 22);
  let y = padding + fontSize;
  for (const line of linesAtas) {
    teks.push(
      `<text x="${width / 2}" y="${y}" text-anchor="middle" font-family="sans-serif" ` +
        `font-size="${fontSize}" font-weight="bold" fill="white" stroke="black" ` +
        `stroke-width="${stroke}" paint-order="stroke" stroke-linejoin="round">${escapeXml(line)}</text>`,
    );
    y += lineHeight;
  }
  if (bawah) {
    const linesBawah = wrapTeks(bawah.toUpperCase(), 22);
    let yb = height - padding - (linesBawah.length - 1) * lineHeight;
    for (const line of linesBawah) {
      teks.push(
        `<text x="${width / 2}" y="${yb}" text-anchor="middle" font-family="sans-serif" ` +
          `font-size="${fontSize}" font-weight="bold" fill="white" stroke="black" ` +
          `stroke-width="${stroke}" paint-order="stroke" stroke-linejoin="round">${escapeXml(line)}</text>`,
      );
      yb += lineHeight;
    }
  }
  const svg = Buffer.from(
    `<svg width="${width}" height="${height}" xmlns="http://www.w3.org/2000/svg">${teks.join('')}</svg>`,
  );
  return sharp(base).composite([{ input: svg, top: 0, left: 0 }]).png().toBuffer();
}

/**
 * Susun 2-6 gambar jadi kolase grid, tiap sel di-crop cover 500×500,
 * gap 8 px, latar putih. Hasil JPEG.
 * @param {Array<Buffer | Uint8Array>} buffers
 * @param {{ kolom?: number | string | null }} [opts]
 * @returns {Promise<Buffer>}
 */
export async function kolaseFoto(buffers, { kolom = null } = {}) {
  const daftar = Array.isArray(buffers) ? buffers : [];
  if (daftar.length < KOLASE_MIN || daftar.length > KOLASE_MAX) {
    throw new Error(`Kolase butuh ${KOLASE_MIN}-${KOLASE_MAX} gambar.`);
  }
  const n = daftar.length;
  let cols = Math.ceil(Math.sqrt(n));
  if (kolom !== null && kolom !== undefined && kolom !== '') {
    cols = Math.round(Number(kolom));
  }
  if (!Number.isFinite(cols) || cols < 1 || cols > n) {
    throw new Error(`Kolom harus angka 1-${n}.`);
  }
  const rows = Math.ceil(n / cols);
  const width = cols * KOLASE_SEL + (cols - 1) * KOLASE_GAP;
  const height = rows * KOLASE_SEL + (rows - 1) * KOLASE_GAP;
  const sel = await Promise.all(
    daftar.map((b) =>
      sharp(b)
        .resize({ width: KOLASE_SEL, height: KOLASE_SEL, fit: 'cover', position: 'centre' })
        .png()
        .toBuffer(),
    ),
  );
  const composite = sel.map((input, i) => ({
    input,
    left: (i % cols) * (KOLASE_SEL + KOLASE_GAP),
    top: Math.floor(i / cols) * (KOLASE_SEL + KOLASE_GAP),
  }));
  return sharp({ create: { width, height, channels: 3, background: '#ffffff' } })
    .composite(composite)
    .jpeg({ quality: 88, mozjpeg: true })
    .toBuffer();
}

/**
 * Wallpaper kutipan 1080×1350: latar solid, teks putih tengah, penulis di bawah.
 * @param {{ teks?: string | null, penulis?: string | null, warna?: string | null }} [opts]
 * @returns {Promise<Buffer>}
 */
export async function wallpaperKutipan({ teks, penulis = null, warna = null } = {}) {
  const kutipan = cekTeks(teks, { nama: 'Teks kutipan', wajib: true, maks: 300 });
  const pen = cekTeks(penulis ?? '', { nama: 'Nama penulis', wajib: false, maks: 60 });
  const bg = cekHex(warna, 'Warna latar', WALLPAPER_WARNA);
  const W = WALLPAPER_LEBAR;
  const H = WALLPAPER_TINGGI;
  const fontSize = 52;
  const lineHeight = Math.round(fontSize * 1.3);
  const authorSize = 40;
  const lines = wrapTeks(kutipan, 30);
  const quoteHeight = lines.length * lineHeight;
  const gapAuthor = pen ? Math.round(authorSize * 1.8) : 0;
  const total = quoteHeight + gapAuthor;
  const topBlock = Math.max(60, Math.round((H - total) / 2));

  /** @type {string[]} */
  const teksSvg = [];
  let y = topBlock + Math.round(fontSize * 0.85);
  for (const line of lines) {
    teksSvg.push(
      `<text x="${W / 2}" y="${y}" text-anchor="middle" font-family="sans-serif" ` +
        `font-size="${fontSize}" font-weight="bold" fill="#ffffff">${escapeXml(line)}</text>`,
    );
    y += lineHeight;
  }
  if (pen) {
    const authorY = topBlock + quoteHeight + gapAuthor - Math.round(authorSize * 0.4);
    teksSvg.push(
      `<text x="${W / 2}" y="${authorY}" text-anchor="middle" font-family="sans-serif" ` +
        `font-size="${authorSize}" fill="rgba(255,255,255,0.8)">— ${escapeXml(pen)}</text>`,
    );
  }
  const svg = Buffer.from(
    `<svg width="${W}" height="${H}" xmlns="http://www.w3.org/2000/svg">` +
      `<rect width="${W}" height="${H}" fill="${bg}"/>${teksSvg.join('')}</svg>`,
  );
  return sharp(svg).png().toBuffer();
}

/**
 * Thumbnail 1280×720: latar solid, blok aksen di kiri judul besar, sub kecil di bawah.
 * @param {{ judul?: string | null, sub?: string | null, warna?: string | null, aksen?: string | null }} [opts]
 * @returns {Promise<Buffer>}
 */
export async function buatThumbnail({ judul, sub = null, warna = null, aksen = null } = {}) {
  const jd = cekTeks(judul, { nama: 'Judul', wajib: true, maks: 120 });
  const sb = cekTeks(sub ?? '', { nama: 'Sub judul', wajib: false, maks: 120 });
  const bg = cekHex(warna, 'Warna latar', THUMBNAIL_WARNA);
  const ac = cekHex(aksen, 'Warna aksen', THUMBNAIL_AKSEN);
  const W = THUMBNAIL_LEBAR;
  const H = THUMBNAIL_TINGGI;
  const margin = 84;
  const barW = 14;
  const fontSize = 76;
  const lineHeight = Math.round(fontSize * 1.18);
  const subSize = 38;
  const subLineHeight = Math.round(subSize * 1.35);
  const lines = wrapTeks(jd, 18);
  const titleH = lines.length * lineHeight;
  const subLines = sb ? wrapTeks(sb, 46) : [];
  const gapSub = subLines.length ? 36 : 0;
  const subH = subLines.length * subLineHeight;
  const total = titleH + gapSub + subH;
  const topBlock = Math.max(60, Math.round((H - total) / 2));
  const textX = margin + barW + 36;

  /** @type {string[]} */
  const teksSvg = [];
  teksSvg.push(
    `<rect x="${margin}" y="${topBlock}" width="${barW}" height="${titleH}" fill="${ac}"/>`,
  );
  let y = topBlock + Math.round(fontSize * 0.85);
  for (const line of lines) {
    teksSvg.push(
      `<text x="${textX}" y="${y}" font-family="sans-serif" font-size="${fontSize}" ` +
        `font-weight="bold" fill="#ffffff">${escapeXml(line)}</text>`,
    );
    y += lineHeight;
  }
  let ys = topBlock + titleH + gapSub + Math.round(subSize * 0.85);
  for (const line of subLines) {
    teksSvg.push(
      `<text x="${textX}" y="${ys}" font-family="sans-serif" font-size="${subSize}" ` +
        `fill="rgba(255,255,255,0.82)">${escapeXml(line)}</text>`,
    );
    ys += subLineHeight;
  }
  const svg = Buffer.from(
    `<svg width="${W}" height="${H}" xmlns="http://www.w3.org/2000/svg">` +
      `<rect width="${W}" height="${H}" fill="${bg}"/>${teksSvg.join('')}</svg>`,
  );
  return sharp(svg).png().toBuffer();
}
