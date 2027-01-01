// Fitur media desain (sharp & bwip-js & generator ffmpeg, tanpa jaringan):
// infografis, chart CSV, spanduk cetak, backdrop meeting, slide presentasi,
// label kemasan, mockup HP & kaos, kartu nama + vCard QR, avatar pixel,
// wallpaper pola 4K, brosur lipat tiga, story Instagram, thumbnail
// marketplace, enhance foto, GIF teks berjalan, logo teks, poster motivasi,
// ID card acara (+ QR).
//
// Pola hasil (sama dengan media2):
// - Fungsi gambar → murni, buffer/parameter masuk → { buffer, info, teks } keluar.
// - Fungsi ffmpeg → GENERATOR perintah saja (ffmpeg tidak ada di server bot,
//   jadi tidak dieksekusi di sini): { perintah, teks }; jalankan di mesin
//   yang punya ffmpeg.
// Siap dipakai command .infografis, .chart, .spanduk, .backdrop, .slide,
// .labelkemasan, .mockuphp, .mockupkaos, .kartunama, .vcard, .avatarpixel,
// .wallpaper, .brosur, .story, .thumbnail, .enhance, .gifteks, .logoteks,
// .postermotivasi, .idcard, .idcardqr.

import sharp from 'sharp';
import bwipjs from 'bwip-js';
import { createHash, randomBytes } from 'node:crypto';

/**
 * Hasil fungsi gambar: buffer siap dikirim + info ringkas + teks ringkasan.
 * @typedef {{ buffer: Buffer, info: Record<string, any>, teks: string }} HasilGambar
 */

/**
 * Hasil generator ffmpeg: perintah siap jalankan + penjelasan.
 * @typedef {{ perintah: string, teks: string }} HasilPerintah
 */

const HEX_RE = /^#[0-9a-f]{6}$/i;

/** @param {unknown} teks */
function escapeXml(teks) {
  return String(teks ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/** @param {unknown} nilai @param {string} nama @param {number} min @param {number} max @param {{ bulat?: boolean }} [opts] @returns {number} */
function cekAngka(nilai, nama, min, max, { bulat = false } = {}) {
  let n = Number(nilai);
  if (!Number.isFinite(n) || n < min || n > max) throw new Error(`${nama} harus angka ${min}-${max}.`);
  if (bulat) n = Math.round(n);
  return n;
}

/** @param {unknown} nilai @param {{ nama: string, wajib: boolean, maks: number }} opts @returns {string} */
function cekTeks(nilai, { nama, wajib, maks }) {
  const teks = String(nilai ?? '').trim();
  if (wajib && !teks) throw new Error(`${nama} wajib diisi.`);
  if (teks.length > maks) throw new Error(`${nama} maksimal ${maks} karakter.`);
  return teks;
}

/** @param {unknown} nilai @param {string} nama @param {string} bawaan @returns {string} */
function cekHex(nilai, nama, bawaan) {
  if (nilai === null || nilai === undefined || nilai === '') return bawaan;
  const warna = String(nilai).trim();
  if (!HEX_RE.test(warna)) throw new Error(`${nama} harus kode hex 6 digit, contoh ${bawaan}.`);
  return warna.toLowerCase();
}

/** @param {unknown} buffer @param {string} [nama] @returns {Buffer} */
function cekBuffer(buffer, nama = 'Gambar') {
  const b = Buffer.isBuffer(buffer) ? buffer : buffer instanceof Uint8Array ? Buffer.from(buffer) : null;
  if (!b || b.length === 0) throw new Error(`${nama} wajib berupa buffer yang tidak kosong.`);
  return b;
}

/** @param {unknown} nilai @param {string} nama @returns {string} */
function cekPath(nilai, nama) {
  const p = String(nilai ?? '').trim();
  if (!p) throw new Error(`${nama} wajib diisi.`);
  if (p.length > 300) throw new Error(`${nama} maksimal 300 karakter.`);
  if (/[\n\r"]/.test(p)) throw new Error(`${nama} tidak boleh berisi baris baru atau tanda kutip ganda.`);
  return p;
}

/**
 * Teks aman untuk opsi text= drawtext ffmpeg (dipakai lewat shell).
 * @param {unknown} nilai @param {string} nama @param {number} maks @returns {string}
 */
function cekTeksDrawtext(nilai, nama, maks) {
  const teks = cekTeks(nilai, { nama, wajib: true, maks });
  if (/['"\\`\n\r]/.test(teks)) {
    throw new Error(`${nama} tidak boleh berisi kutip, apostrof, backslash, atau backtick (keterbatasan drawtext ffmpeg).`);
  }
  return teks.replace(/:/g, '\\:').replace(/%/g, '\\%').replace(/\$/g, '\\$');
}

/**
 * Pecah teks jadi baris ≤ maks karakter (kata utuh; kata lebih panjang dari
 * maks dipecah paksa agar SVG tidak meluber keluar kanvas).
 * @param {string} teks @param {number} maks @returns {string[]}
 */
function wrapTeks(teks, maks) {
  const kata = [];
  for (const k of teks.split(/\s+/).filter(Boolean)) {
    if (k.length <= maks) {
      kata.push(k);
      continue;
    }
    for (let i = 0; i < k.length; i += maks) kata.push(k.slice(i, i + maks));
  }
  /** @type {string[]} */
  const baris = [];
  let saat = '';
  for (const k of kata) {
    if (!saat) saat = k;
    else if ((saat + ' ' + k).length <= maks) saat += ' ' + k;
    else {
      baris.push(saat);
      saat = k;
    }
  }
  if (saat) baris.push(saat);
  return baris;
}

/** @param {number} n @returns {string} */
function formatAngka(n) {
  return Number.isInteger(n) ? n.toLocaleString('id-ID') : n.toFixed(1).replace('.', ',');
}

/** @param {number} n @returns {string} */
function formatRupiah(n) {
  return 'Rp ' + Math.round(n).toLocaleString('id-ID');
}

/** Bulatkan nilai ke angka "cantik" 1/2/5×10^k untuk skala sumbu chart. @param {number} v @returns {number} */
function skalaCantik(v) {
  if (v <= 0) return 1;
  const pow = 10 ** Math.floor(Math.log10(v));
  const f = v / pow;
  const n = f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10;
  return n * pow;
}

/** Inisial nama (maks 2 huruf) untuk avatar lingkaran ID card. @param {string} nama @returns {string} */
function inisialNama(nama) {
  const kata = nama.split(/\s+/).filter(Boolean);
  return kata.slice(0, 2).map((k) => k.charAt(0).toUpperCase()).join('') || 'S';
}

// --- #603 pembuat infografis sederhana ---

/** Batas jumlah poin infografis. */
export const INFOGRAFIS_MAKS_POIN = 6;
export const INFOGRAFIS_LEBAR = 1080;
export const INFOGRAFIS_TINGGI = 1350;

/**
 * Infografis sederhana 1080x1350: header judul + poin bernomor (teks
 * otomatis di-wrap) + footer kecil. Murni sharp + SVG, hasil PNG.
 * @param {{ judul?: unknown, poin?: unknown, warna?: string }} [opts]
 *   judul wajib (maks 50), poin array 1-6 string (maks 60 karakter each), warna hex header.
 * @returns {Promise<HasilGambar>} PNG infografis.
 */
export async function infografisBuat({ judul, poin, warna = '#0f766e' } = {}) {
  const j = cekTeks(judul, { nama: 'Judul', wajib: true, maks: 50 });
  const w = cekHex(warna, 'Warna', '#0f766e');
  const daftar = Array.isArray(poin)
    ? poin.map((p, i) => cekTeks(p, { nama: `Poin ${i + 1}`, wajib: true, maks: 60 }))
    : [];
  if (daftar.length < 1 || daftar.length > INFOGRAFIS_MAKS_POIN) {
    throw new Error(`Poin wajib berupa array 1-${INFOGRAFIS_MAKS_POIN} item (tiap poin maksimal 60 karakter).`);
  }

  let barisJudul = wrapTeks(j, 24);
  if (barisJudul.length > 2) barisJudul = barisJudul.slice(0, 2).map((s, i) => (i === 1 ? s + '…' : s));

  /** @type {string[]} */
  const el = [
    `<rect width="${INFOGRAFIS_LEBAR}" height="230" fill="${w}"/>`,
    ...barisJudul.map((line, i) =>
      `<text x="60" y="${barisJudul.length === 1 ? 140 : 100 + i * 72}" font-family="sans-serif" font-size="62" font-weight="bold" fill="#ffffff">${escapeXml(line)}</text>`),
  ];

  let y = 300;
  daftar.forEach((p, i) => {
    let lines = wrapTeks(p, 37);
    if (lines.length > 3) lines = lines.slice(0, 3).map((s, k) => (k === 2 ? s + '…' : s));
    const cy = y - 12;
    el.push(`<circle cx="95" cy="${cy}" r="30" fill="${w}"/>`);
    el.push(`<text x="95" y="${cy + 11}" text-anchor="middle" font-family="sans-serif" font-size="30" font-weight="bold" fill="#ffffff">${i + 1}</text>`);
    for (const line of lines) {
      el.push(`<text x="150" y="${y}" font-family="sans-serif" font-size="36" fill="#1e293b">${escapeXml(line)}</text>`);
      y += 44;
    }
    y += 22;
  });

  el.push(`<rect x="440" y="1262" width="200" height="5" rx="2.5" fill="${w}"/>`);
  el.push(`<text x="540" y="1312" text-anchor="middle" font-family="sans-serif" font-size="26" fill="#94a3b8">Dibuat dengan Shiro Bot</text>`);

  const svg = Buffer.from(`<svg width="${INFOGRAFIS_LEBAR}" height="${INFOGRAFIS_TINGGI}" xmlns="http://www.w3.org/2000/svg">${el.join('')}</svg>`);
  const bufferHasil = await sharp({ create: { width: INFOGRAFIS_LEBAR, height: INFOGRAFIS_TINGGI, channels: 3, background: '#ffffff' } })
    .composite([{ input: svg, left: 0, top: 0 }])
    .png()
    .toBuffer();
  return {
    buffer: bufferHasil,
    info: { judul: j, jumlahPoin: daftar.length, warna: w, lebar: INFOGRAFIS_LEBAR, tinggi: INFOGRAFIS_TINGGI },
    teks: `📊 *Infografis "${j}"* — ${daftar.length} poin bernomor, kanvas 1080x1350 (PNG).`,
  };
}

// --- #604 chart/graph dari CSV ---

/** Jenis chart yang didukung. */
export const CHART_JENIS = ['bar', 'line'];
/** Batas jumlah baris data CSV. */
export const CHART_MAKS_DATA = 12;

/**
 * Gambar chart batang/garis dari CSV 2 kolom (label,nilai angka) — 1080x720,
 * lengkap sumbu, garis bantu, dan label nilai. Murni sharp + SVG, hasil PNG.
 * @param {unknown} csvString isi CSV, tiap baris "label,nilai" (2-12 baris).
 * @param {{ jenis?: unknown, judul?: unknown }} [opts] jenis 'bar' (bawaan) atau 'line'; judul opsional.
 * @returns {Promise<HasilGambar>} PNG chart.
 */
export async function chartBuat(csvString, { jenis = 'bar', judul = '' } = {}) {
  const tipe = String(jenis ?? 'bar').trim().toLowerCase();
  if (!CHART_JENIS.includes(tipe)) {
    throw new Error(`Jenis chart "${jenis}" tidak dikenal. Pilihan: ${CHART_JENIS.join(', ')}.`);
  }
  const j = cekTeks(judul, { nama: 'Judul', wajib: false, maks: 60 });
  const teksCsv = String(csvString ?? '').trim();
  if (!teksCsv) throw new Error('Data CSV wajib diisi, format tiap baris: label,nilai.');
  const baris = teksCsv.split(/\r?\n/).map((b) => b.trim()).filter(Boolean);
  if (baris.length < 2) throw new Error(`CSV butuh minimal 2 baris data (dapat ${baris.length}).`);
  if (baris.length > CHART_MAKS_DATA) throw new Error(`CSV maksimal ${CHART_MAKS_DATA} baris data.`);
  /** @type {Array<{ label: string, nilai: number }>} */
  const data = [];
  for (let i = 0; i < baris.length; i++) {
    const kolom = baris[i].split(',');
    if (kolom.length !== 2) throw new Error(`Baris ${i + 1} harus tepat 2 kolom: label,nilai.`);
    const label = kolom[0].trim();
    if (!label) throw new Error(`Label di baris ${i + 1} wajib diisi.`);
    if (label.length > 20) throw new Error(`Label di baris ${i + 1} maksimal 20 karakter.`);
    const nilai = Number(kolom[1].trim());
    if (!Number.isFinite(nilai)) throw new Error(`Nilai "${kolom[1].trim()}" di baris ${i + 1} bukan angka.`);
    if (nilai < 0) throw new Error(`Nilai di baris ${i + 1} harus 0 atau lebih.`);
    data.push({ label, nilai });
  }

  const plotL = 130;
  const plotR = 1030;
  const plotT = 130;
  const plotB = 600;
  const plotH = plotB - plotT;
  const skala = skalaCantik(Math.max(...data.map((d) => d.nilai)));
  const warnaChart = '#0f766e';

  /** @type {string[]} */
  const el = [];
  if (j) {
    el.push(`<text x="540" y="64" text-anchor="middle" font-family="sans-serif" font-size="46" font-weight="bold" fill="#0f172a">${escapeXml(j)}</text>`);
  }
  for (let k = 0; k <= 4; k++) {
    const y = plotB - (plotH * k) / 4;
    if (k > 0) el.push(`<line x1="${plotL}" y1="${y}" x2="${plotR}" y2="${y}" stroke="#e2e8f0" stroke-width="1"/>`);
    el.push(`<text x="118" y="${y + 8}" text-anchor="end" font-family="sans-serif" font-size="22" fill="#64748b">${formatAngka((skala * k) / 4)}</text>`);
  }
  el.push(`<line x1="${plotL}" y1="${plotT}" x2="${plotL}" y2="${plotB}" stroke="#cbd5e1" stroke-width="2"/>`);
  el.push(`<line x1="${plotL}" y1="${plotB}" x2="${plotR}" y2="${plotB}" stroke="#94a3b8" stroke-width="2"/>`);

  const slot = (plotR - plotL) / data.length;
  const labelPendek = (label) => (label.length > 10 ? label.slice(0, 9) + '…' : label);
  if (tipe === 'bar') {
    const barW = Math.min(120, Math.round(slot * 0.62));
    data.forEach((d, i) => {
      const h = Math.max(2, Math.round((d.nilai / skala) * plotH));
      const x = plotL + slot * i + (slot - barW) / 2;
      el.push(`<rect x="${x.toFixed(1)}" y="${plotB - h}" width="${barW}" height="${h}" rx="6" fill="${warnaChart}"/>`);
      el.push(`<text x="${(x + barW / 2).toFixed(1)}" y="${plotB - h - 12}" text-anchor="middle" font-family="sans-serif" font-size="22" font-weight="bold" fill="#334155">${formatAngka(d.nilai)}</text>`);
      el.push(`<text x="${(x + barW / 2).toFixed(1)}" y="640" text-anchor="middle" font-family="sans-serif" font-size="22" fill="#334155">${escapeXml(labelPendek(d.label))}</text>`);
    });
  } else {
    const points = data.map((d, i) => ({
      x: plotL + slot * i + slot / 2,
      y: plotB - Math.max(2, Math.round((d.nilai / skala) * plotH)),
      nilai: d.nilai,
      label: d.label,
    }));
    el.push(`<polyline points="${points.map((p) => `${p.x.toFixed(1)},${p.y}`).join(' ')}" fill="none" stroke="${warnaChart}" stroke-width="5" stroke-linejoin="round"/>`);
    for (const p of points) {
      el.push(`<circle cx="${p.x.toFixed(1)}" cy="${p.y}" r="9" fill="${warnaChart}"/>`);
      el.push(`<text x="${p.x.toFixed(1)}" y="${p.y - 18}" text-anchor="middle" font-family="sans-serif" font-size="22" font-weight="bold" fill="#334155">${formatAngka(p.nilai)}</text>`);
      el.push(`<text x="${p.x.toFixed(1)}" y="640" text-anchor="middle" font-family="sans-serif" font-size="22" fill="#334155">${escapeXml(labelPendek(p.label))}</text>`);
    }
  }

  const svg = Buffer.from(`<svg width="1080" height="720" xmlns="http://www.w3.org/2000/svg">${el.join('')}</svg>`);
  const bufferHasil = await sharp({ create: { width: 1080, height: 720, channels: 3, background: '#ffffff' } })
    .composite([{ input: svg, left: 0, top: 0 }])
    .png()
    .toBuffer();
  return {
    buffer: bufferHasil,
    info: {
      jenis: tipe,
      judul: j,
      jumlahData: data.length,
      nilaiMin: Math.min(...data.map((d) => d.nilai)),
      nilaiMax: Math.max(...data.map((d) => d.nilai)),
      skalaMaks: skala,
      lebar: 1080,
      tinggi: 720,
    },
    teks: `📈 *Chart ${tipe === 'bar' ? 'batang' : 'garis'}* — ${data.length} data, skala 0-${formatAngka(skala)}${j ? `, judul "${j}"` : ''}.`,
  };
}

// --- #605 spanduk/banner ukuran cetak ---

/** Ukuran spanduk @100dpi → piksel kanvas & ukuran cetak cm. @type {Record<string, any>} */
export const SPANDUK_UKURAN = {
  '3x1': { lebarPx: 3000, tinggiPx: 1000, cetakCm: '300x100' },
  '4x1': { lebarPx: 4000, tinggiPx: 1000, cetakCm: '400x100' },
  '5x1': { lebarPx: 5000, tinggiPx: 1000, cetakCm: '500x100' },
};

/**
 * Spanduk/banner siap cetak: kanvas sesuai meter (3x1 → 3000x1000 px dst,
 * @100dpi), teks besar di tengah + subteks opsional. Hasil PNG.
 * @param {{ teks?: unknown, subTeks?: unknown, ukuran?: unknown, warna?: string }} [opts]
 *   teks wajib (maks 28), subTeks opsional (maks 80), ukuran '3x1'|'4x1'|'5x1', warna hex latar.
 * @returns {Promise<HasilGambar>} PNG spanduk + info ukuran cetak cm.
 */
export async function spandukBuat({ teks, subTeks = '', ukuran = '3x1', warna = '#0f766e' } = {}) {
  const t = cekTeks(teks, { nama: 'Teks spanduk', wajib: true, maks: 28 });
  const sub = cekTeks(subTeks, { nama: 'Subteks', wajib: false, maks: 80 });
  const kunci = String(ukuran ?? '3x1').trim().toLowerCase();
  const uk = SPANDUK_UKURAN[kunci];
  if (!uk) {
    throw new Error(`Ukuran spanduk "${ukuran}" tidak dikenal. Pilihan: ${Object.keys(SPANDUK_UKURAN).join(', ')}.`);
  }
  const w = cekHex(warna, 'Warna', '#0f766e');
  const W = uk.lebarPx;
  const H = uk.tinggiPx;

  let main = wrapTeks(t, 15);
  if (main.length > 2) main = main.slice(0, 2).map((s, i) => (i === 1 ? s + '…' : s));
  let subLines = sub ? wrapTeks(sub, 32) : [];
  if (subLines.length > 2) subLines = subLines.slice(0, 2).map((s, i) => (i === 1 ? s + '…' : s));

  const mainLH = 330;
  const subLH = 130;
  const gap = 50;
  const totalH = main.length * mainLH + (subLines.length ? gap + subLines.length * subLH : 0);
  let y = (H - totalH) / 2 + 235;
  let dasarBawah = y;
  /** @type {string[]} */
  const el = [`<rect width="${W}" height="${H}" fill="${w}"/>`];
  for (const line of main) {
    el.push(`<text x="${W / 2}" y="${y.toFixed(0)}" text-anchor="middle" font-family="sans-serif" font-size="280" font-weight="bold" fill="#ffffff">${escapeXml(line)}</text>`);
    dasarBawah = y;
    y += mainLH;
  }
  if (subLines.length) {
    let ys = dasarBawah + gap + 95;
    for (const line of subLines) {
      el.push(`<text x="${W / 2}" y="${ys.toFixed(0)}" text-anchor="middle" font-family="sans-serif" font-size="110" fill="#ffffff" fill-opacity="0.88">${escapeXml(line)}</text>`);
      ys += subLH;
    }
  }

  const svg = Buffer.from(`<svg width="${W}" height="${H}" xmlns="http://www.w3.org/2000/svg">${el.join('')}</svg>`);
  const bufferHasil = await sharp({ create: { width: W, height: H, channels: 3, background: w } })
    .composite([{ input: svg, left: 0, top: 0 }])
    .png()
    .toBuffer();
  return {
    buffer: bufferHasil,
    info: {
      ukuran: kunci,
      lebarPx: W,
      tinggiPx: H,
      cetakCm: uk.cetakCm,
      dpi: 100,
      rasio: `${kunci.replace('x1', '')}:1`,
    },
    teks: `🏳️ *Spanduk ${kunci} m* (${uk.cetakCm} cm @100dpi, ${W}x${H} px)${sub ? ' + subteks' : ''} — PNG siap cetak.`,
  };
}

// --- #606 backdrop Zoom/Meet ---

export const BACKDROP_LEBAR = 1920;
export const BACKDROP_TINGGI = 1080;

/**
 * Backdrop video call 1920x1080: foto diburamkan + overlay warna solid
 * semi-transparan + teks nama opsional di tengah. Hasil PNG.
 * @param {Buffer | Uint8Array} buffer foto sumber.
 * @param {{ overlayWarna?: string, teks?: string }} [opts]
 *   overlayWarna hex (bawaan '#1e293b'), teks nama (maks 40).
 * @returns {Promise<HasilGambar>} PNG backdrop.
 */
export async function backdropBuat(buffer, { overlayWarna = '#1e293b', teks = '' } = {}) {
  const b = cekBuffer(buffer);
  const ov = cekHex(overlayWarna, 'Warna overlay', '#1e293b');
  const t = cekTeks(teks, { nama: 'Teks nama', wajib: false, maks: 40 });

  const foto = await sharp(b)
    .resize({ width: BACKDROP_LEBAR, height: BACKDROP_TINGGI, fit: 'cover', position: 'centre' })
    .blur(14)
    .modulate({ brightness: 0.94 })
    .png()
    .toBuffer();
  const el = [
    `<rect width="${BACKDROP_LEBAR}" height="${BACKDROP_TINGGI}" fill="${ov}" fill-opacity="0.62"/>`,
  ];
  if (t) {
    el.push(`<text x="960" y="575" text-anchor="middle" font-family="sans-serif" font-size="92" font-weight="bold" fill="#ffffff">${escapeXml(t)}</text>`);
    el.push(`<rect x="870" y="618" width="180" height="8" rx="4" fill="#ffffff" fill-opacity="0.85"/>`);
  }
  const svg = Buffer.from(`<svg width="${BACKDROP_LEBAR}" height="${BACKDROP_TINGGI}" xmlns="http://www.w3.org/2000/svg">${el.join('')}</svg>`);
  const bufferHasil = await sharp(foto).composite([{ input: svg, left: 0, top: 0 }]).png().toBuffer();
  return {
    buffer: bufferHasil,
    info: { teks: t, overlayWarna: ov, blur: 14, lebar: BACKDROP_LEBAR, tinggi: BACKDROP_TINGGI },
    teks: `📹 *Backdrop meeting* 1920x1080 — foto diburamkan + overlay ${ov}` +
      (t ? ` dengan nama "${t}".` : '.'),
  };
}

// --- #607 gambar slide presentasi ---

/** Tema slide yang didukung. */
export const SLIDE_TEMA = ['terang', 'gelap'];
/** Batas jumlah bullet isi slide. */
export const SLIDE_MAKS_ISI = 4;

/** Palet warna per tema. @type {Record<string, any>} */
const SLIDE_WARNA = /** @type {Record<string, any>} */ ({
  terang: { bg: '#ffffff', fg: '#0f172a', sub: '#64748b', aksen: '#2563eb' },
  gelap: { bg: '#0f172a', fg: '#f8fafc', sub: '#94a3b8', aksen: '#38bdf8' },
});

/**
 * Slide presentasi 1920x1080: judul besar + garis aksen + bullet isi + nomor
 * slide di pojok kanan bawah. Tema terang/gelap. Hasil PNG.
 * @param {{ judul?: unknown, isi?: unknown, nomor?: unknown, tema?: unknown }} [opts]
 *   judul wajib (maks 60), isi array maks 4 string (maks 80 karakter each),
 *   nomor slide opsional 1-999, tema 'terang' (bawaan) atau 'gelap'.
 * @returns {Promise<HasilGambar>} PNG slide.
 */
export async function slideBuat({ judul, isi, nomor, tema = 'terang' } = {}) {
  const j = cekTeks(judul, { nama: 'Judul slide', wajib: true, maks: 60 });
  const t = String(tema ?? 'terang').trim().toLowerCase();
  if (!SLIDE_TEMA.includes(t)) {
    throw new Error(`Tema "${tema}" tidak dikenal. Pilihan: ${SLIDE_TEMA.join(', ')}.`);
  }
  const daftarIsi = Array.isArray(isi)
    ? isi.map((b, i) => cekTeks(b, { nama: `Isi ${i + 1}`, wajib: true, maks: 80 }))
    : [];
  if (daftarIsi.length > SLIDE_MAKS_ISI) throw new Error(`Isi slide maksimal ${SLIDE_MAKS_ISI} poin.`);
  let no = 0;
  if (nomor !== null && nomor !== undefined && nomor !== '') {
    no = cekAngka(nomor, 'Nomor slide', 1, 999, { bulat: true });
  }
  const c = SLIDE_WARNA[t];

  let barisJudul = wrapTeks(j, 26);
  if (barisJudul.length > 2) barisJudul = barisJudul.slice(0, 2).map((s, i) => (i === 1 ? s + '…' : s));

  /** @type {string[]} */
  const el = [];
  for (let i = 0; i < barisJudul.length; i++) {
    el.push(`<text x="120" y="${230 + i * 120}" font-family="sans-serif" font-size="104" font-weight="bold" fill="${c.fg}">${escapeXml(barisJudul[i])}</text>`);
  }
  const barY = 230 + (barisJudul.length - 1) * 120 + 70;
  el.push(`<rect x="120" y="${barY}" width="150" height="14" rx="7" fill="${c.aksen}"/>`);

  let y = barY + 105;
  for (const b of daftarIsi) {
    let lines = wrapTeks(b, 40);
    if (lines.length > 2) lines = lines.slice(0, 2).map((s, i) => (i === 1 ? s + '…' : s));
    for (const line of lines) {
      el.push(`<circle cx="142" cy="${y - 14}" r="9" fill="${c.aksen}"/>`);
      el.push(`<text x="175" y="${y}" font-family="sans-serif" font-size="44" fill="${c.fg}">${escapeXml(line)}</text>`);
      y += 52;
    }
    y += 26;
  }
  if (no) {
    el.push(`<text x="1800" y="1000" text-anchor="end" font-family="sans-serif" font-size="42" font-weight="bold" fill="${c.aksen}">${no}</text>`);
  }

  const svg = Buffer.from(`<svg width="1920" height="1080" xmlns="http://www.w3.org/2000/svg">${el.join('')}</svg>`);
  const bufferHasil = await sharp({ create: { width: 1920, height: 1080, channels: 3, background: c.bg } })
    .composite([{ input: svg, left: 0, top: 0 }])
    .png()
    .toBuffer();
  return {
    buffer: bufferHasil,
    info: { judul: j, tema: t, jumlahIsi: daftarIsi.length, nomor: no || null, lebar: 1920, tinggi: 1080 },
    teks: `🖥️ *Slide ${t}* — "${j}"${daftarIsi.length ? ` + ${daftarIsi.length} poin` : ''}` +
      `${no ? ` (slide ${no})` : ''}, 1920x1080.`,
  };
}

// --- #608 desain label kemasan produk ---

export const LABEL_LEBAR = 900;
export const LABEL_TINGGI = 1200;

/**
 * Label kemasan produk 900x1200: foto produk di atas + blok nama + komposisi
 * + berat bersih di bawah. Hasil PNG siap tempel/cetak.
 * @param {Buffer | Uint8Array} buffer foto produk.
 * @param {{ namaProduk?: unknown, komposisi?: unknown, berat?: unknown }} [opts]
 *   namaProduk wajib (maks 40), komposisi opsional (maks 120), berat teks bebas (maks 20, mis. '500 g').
 * @returns {Promise<HasilGambar>} PNG label.
 */
export async function labelKemasanBuat(buffer, { namaProduk, komposisi = '', berat = '' } = {}) {
  const b = cekBuffer(buffer);
  const np = cekTeks(namaProduk, { nama: 'Nama produk', wajib: true, maks: 40 });
  const komp = cekTeks(komposisi, { nama: 'Komposisi', wajib: false, maks: 120 });
  const brt = cekTeks(berat, { nama: 'Berat bersih', wajib: false, maks: 20 });

  const foto = await sharp(b)
    .resize({ width: 800, height: 600, fit: 'cover', position: 'centre' })
    .png()
    .toBuffer();
  let barisNama = wrapTeks(np, 20);
  if (barisNama.length > 2) barisNama = barisNama.slice(0, 2).map((s, i) => (i === 1 ? s + '…' : s));

  /** @type {string[]} */
  const el = barisNama.map((line, i) =>
    `<text x="50" y="${730 + i * 66}" font-family="sans-serif" font-size="56" font-weight="bold" fill="#0f172a">${escapeXml(line)}</text>`);
  el.push(`<line x1="50" y1="860" x2="850" y2="860" stroke="#e2e8f0" stroke-width="2"/>`);
  if (komp) {
    el.push(`<text x="50" y="915" font-family="sans-serif" font-size="24" letter-spacing="3" fill="#94a3b8">KOMPOSISI</text>`);
    let lines = wrapTeks(komp, 42);
    if (lines.length > 3) lines = lines.slice(0, 3).map((s, i) => (i === 2 ? s + '…' : s));
    for (const [i, line] of lines.entries()) {
      el.push(`<text x="50" y="${960 + i * 44}" font-family="sans-serif" font-size="32" fill="#475569">${escapeXml(line)}</text>`);
    }
  }
  if (brt) {
    el.push(`<text x="850" y="1150" text-anchor="end" font-family="sans-serif" font-size="34" font-weight="bold" fill="#334155">Berat bersih: ${escapeXml(brt)}</text>`);
  }

  const svg = Buffer.from(`<svg width="${LABEL_LEBAR}" height="${LABEL_TINGGI}" xmlns="http://www.w3.org/2000/svg">${el.join('')}</svg>`);
  const bufferHasil = await sharp({ create: { width: LABEL_LEBAR, height: LABEL_TINGGI, channels: 3, background: '#ffffff' } })
    .composite([{ input: foto, left: 50, top: 50 }, { input: svg, left: 0, top: 0 }])
    .png()
    .toBuffer();
  return {
    buffer: bufferHasil,
    info: { namaProduk: np, komposisi: komp, berat: brt, lebar: LABEL_LEBAR, tinggi: LABEL_TINGGI },
    teks: `🏷️ *Label kemasan* ${np}${brt ? ` (${brt})` : ''} — 900x1200, foto + blok informasi.`,
  };
}

// --- #609 mockup produk (HP & kaos) ---

/**
 * Mockup smartphone 1080x2160: foto dipasang di "layar" 900x2020 di dalam
 * bingkai hitam rounded + notch. Hasil PNG.
 * @param {Buffer | Uint8Array} buffer tangkapan layar/foto sumber.
 * @returns {Promise<HasilGambar>} PNG mockup HP.
 */
export async function mockupHp(buffer) {
  const b = cekBuffer(buffer);
  const foto = await sharp(b)
    .resize({ width: 900, height: 2020, fit: 'cover', position: 'centre' })
    .png()
    .toBuffer();
  const bingkai = Buffer.from(
    `<svg width="1080" height="2160" xmlns="http://www.w3.org/2000/svg">` +
      `<rect x="50" y="30" width="980" height="2100" rx="110" fill="#101014" stroke="#3f3f46" stroke-width="3"/></svg>`,
  );
  const atas = Buffer.from(
    `<svg width="1080" height="2160" xmlns="http://www.w3.org/2000/svg">` +
      `<rect x="390" y="92" width="300" height="34" rx="17" fill="#101014"/>` +
      `<circle cx="455" cy="109" r="7" fill="#27272a"/></svg>`,
  );
  const bufferHasil = await sharp({ create: { width: 1080, height: 2160, channels: 3, background: '#e4e4e7' } })
    .composite([
      { input: bingkai, left: 0, top: 0 },
      { input: foto, left: 90, top: 70 },
      { input: atas, left: 0, top: 0 },
    ])
    .png()
    .toBuffer();
  return {
    buffer: bufferHasil,
    info: { perangkat: 'smartphone', layar: '900x2020', lebar: 1080, tinggi: 2160 },
    teks: `📱 *Mockup HP* — foto tampil di layar 900x2020 dengan bingkai + notch.`,
  };
}

/**
 * Mockup kaos 1200x1200: siluet kaos sederhana berwarna + foto produk di
 * bagian dada. Hasil PNG.
 * @param {Buffer | Uint8Array} buffer foto desain/produk.
 * @param {{ warna?: string }} [opts] warna kain kaos (hex, bawaan putih).
 * @returns {Promise<HasilGambar>} PNG mockup kaos.
 */
export async function mockupKaos(buffer, { warna = '#ffffff' } = {}) {
  const b = cekBuffer(buffer);
  const w = cekHex(warna, 'Warna kaos', '#ffffff');
  const foto = await sharp(b)
    .resize({ width: 340, height: 340, fit: 'cover', position: 'centre' })
    .png()
    .toBuffer();
  const kaos = Buffer.from(
    `<svg width="1200" height="1200" xmlns="http://www.w3.org/2000/svg">` +
      `<path d="M330 210 L140 320 L200 560 L330 500 L330 1040 L870 1040 L870 500 L1000 560 L1060 320 L870 210 L760 160 C700 300 500 300 440 160 Z" ` +
      `fill="${w}" stroke="#94a3b8" stroke-width="6" stroke-linejoin="round"/>` +
      `<path d="M436 158 C500 306 700 306 764 158" fill="none" stroke="#94a3b8" stroke-width="10"/></svg>`,
  );
  const tepi = Buffer.from(
    `<svg width="1200" height="1200" xmlns="http://www.w3.org/2000/svg">` +
      `<rect x="430" y="430" width="340" height="340" fill="none" stroke="#cbd5e1" stroke-width="4"/></svg>`,
  );
  const bufferHasil = await sharp({ create: { width: 1200, height: 1200, channels: 3, background: '#eef2f7' } })
    .composite([
      { input: kaos, left: 0, top: 0 },
      { input: foto, left: 430, top: 430 },
      { input: tepi, left: 0, top: 0 },
    ])
    .png()
    .toBuffer();
  return {
    buffer: bufferHasil,
    info: { warna: w, lebar: 1200, tinggi: 1200 },
    teks: `👕 *Mockup kaos* — foto di dada kaos warna ${w}, kanvas 1200x1200.`,
  };
}

// --- #610 kartu nama digital + vCard QR ---

/** Pola nomor telepon longgar (digit, spasi, strip, kurung, awalan +). */
const TELP_RE = /^[+0-9][0-9 ()-]{4,19}$/;
/** Pola email sederhana. */
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Kartu nama digital 1080x600: aksen warna kiri + nama besar + jabatan &
 * perusahaan + kontak di kanan bawah. Hasil PNG.
 * @param {{ nama?: unknown, jabatan?: unknown, perusahaan?: unknown,
 *   telepon?: unknown, email?: unknown, warna?: string }} [opts]
 *   nama & telepon wajib; jabatan, perusahaan, email opsional.
 * @returns {Promise<HasilGambar>} PNG kartu nama.
 */
export async function kartuNamaBuat({ nama, jabatan = '', perusahaan = '', telepon, email = '', warna = '#0f766e' } = {}) {
  const n = cekTeks(nama, { nama: 'Nama', wajib: true, maks: 40 });
  const t = cekTeks(telepon, { nama: 'Telepon', wajib: true, maks: 20 });
  if (!TELP_RE.test(t)) throw new Error('Nomor telepon tidak valid, contoh +6281234567890.');
  const jb = cekTeks(jabatan, { nama: 'Jabatan', wajib: false, maks: 40 });
  const pr = cekTeks(perusahaan, { nama: 'Perusahaan', wajib: false, maks: 40 });
  const em = cekTeks(email, { nama: 'Email', wajib: false, maks: 60 });
  if (em && !EMAIL_RE.test(em)) throw new Error('Email tidak valid, contoh nama@domain.com.');
  const w = cekHex(warna, 'Warna', '#0f766e');

  let barisNama = wrapTeks(n, 20);
  if (barisNama.length > 2) barisNama = barisNama.slice(0, 2).map((s, i) => (i === 1 ? s + '…' : s));

  /** @type {string[]} */
  const el = [
    `<rect width="22" height="600" fill="${w}"/>`,
    ...barisNama.map((line, i) =>
      `<text x="90" y="${200 + i * 84}" font-family="sans-serif" font-size="72" font-weight="bold" fill="#0f172a">${escapeXml(line)}</text>`),
  ];
  const yJabatan = 200 + (barisNama.length - 1) * 84 + 62;
  if (jb) {
    el.push(`<text x="90" y="${yJabatan}" font-family="sans-serif" font-size="38" fill="#64748b">${escapeXml(jb)}</text>`);
  }
  if (pr) {
    el.push(`<text x="90" y="${yJabatan + 54}" font-family="sans-serif" font-size="34" font-weight="bold" fill="${w}">${escapeXml(pr)}</text>`);
  }
  el.push(`<text x="1000" y="452" text-anchor="end" font-family="sans-serif" font-size="38" fill="#334155">${escapeXml(t)}</text>`);
  if (em) {
    el.push(`<text x="1000" y="510" text-anchor="end" font-family="sans-serif" font-size="30" fill="#64748b">${escapeXml(em)}</text>`);
  }
  el.push(`<rect x="90" y="545" width="240" height="12" rx="6" fill="${w}"/>`);

  const svg = Buffer.from(`<svg width="1080" height="600" xmlns="http://www.w3.org/2000/svg">${el.join('')}</svg>`);
  const bufferHasil = await sharp({ create: { width: 1080, height: 600, channels: 3, background: '#ffffff' } })
    .composite([{ input: svg, left: 0, top: 0 }])
    .png()
    .toBuffer();
  return {
    buffer: bufferHasil,
    info: { nama: n, jabatan: jb, perusahaan: pr, telepon: t, email: em, lebar: 1080, tinggi: 600 },
    teks: `💳 *Kartu nama* ${n}${jb ? ` — ${jb}` : ''}${pr ? ` @ ${pr}` : ''} • ${t} (1080x600).`,
  };
}

/**
 * Bersihkan nilai field MECARD: buang pemisah ; : , \ " agar format tidak rusak.
 * @param {unknown} nilai @param {string} nama @param {number} maks @param {boolean} wajib @returns {string}
 */
function bersihMecard(nilai, nama, maks, wajib) {
  return cekTeks(nilai, { nama, wajib, maks })
    .replace(/[;:,\\"]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * QR kontak format MECARD (kompatibel kamera HP & aplikasi kontak) — PNG
 * buffer via bwip-js. Scan hasilnya langsung menawarkan simpan kontak.
 * @param {{ nama?: unknown, telepon?: unknown, email?: unknown,
 *   perusahaan?: unknown }} [opts] nama & telepon wajib; email & perusahaan opsional.
 * @returns {Promise<HasilGambar>} PNG QR + isi MECARD di info.
 */
export async function vCardQrBuat({ nama, telepon, email = '', perusahaan = '' } = {}) {
  const n = bersihMecard(nama, 'Nama', 40, true);
  const t = cekTeks(telepon, { nama: 'Telepon', wajib: true, maks: 20 });
  if (!TELP_RE.test(t)) throw new Error('Nomor telepon tidak valid, contoh +6281234567890.');
  const e = cekTeks(email, { nama: 'Email', wajib: false, maks: 60 });
  if (e && !EMAIL_RE.test(e)) throw new Error('Email tidak valid, contoh nama@domain.com.');
  const o = bersihMecard(perusahaan, 'Perusahaan', 60, false);
  const mecard = `MECARD:N:${n};TEL:${t}` +
    (e ? `;EMAIL:${e}` : '') +
    (o ? `;ORG:${o}` : '') +
    ';;';
  if (mecard.length > 400) throw new Error('Data kontak terlalu panjang untuk satu QR.');
  const png = await bwipjs.toBuffer({ bcid: 'qrcode', text: mecard, scale: 8 });
  return {
    buffer: Buffer.from(png),
    info: { format: 'MECARD', isi: mecard, nama: n, telepon: t, email: e, perusahaan: o },
    teks: `📱 *QR kontak (MECARD)* untuk ${n} — scan untuk langsung menyimpan nomor ${t}.`,
  };
}

// --- #611 avatar pixel art (identicon) ---

export const AVATAR_SISI = 512;

/**
 * Avatar pixel/identicon 512x512: hash SHA-256 dari seed → grid berwarna,
 * opsional simetris kiri-kanan. Deterministik: seed sama = gambar sama.
 * @param {{ seed?: unknown, ukuran?: unknown, warna?: unknown, simetris?: unknown }} [opts]
 *   seed string (kosong = acak, ikut dilaporkan di info), ukuran grid 5-12
 *   (bawaan 8), warna hex sel (bawaan '#4f46e5'), simetris bawaan true.
 * @returns {Promise<HasilGambar>} PNG avatar + info seed & jumlah sel.
 */
export async function avatarPixelBuat({ seed = '', ukuran = 8, warna = '#4f46e5', simetris = true } = {}) {
  const s = cekTeks(seed, { nama: 'Seed', wajib: false, maks: 64 }) || randomBytes(8).toString('hex');
  const n = cekAngka(ukuran, 'Ukuran grid', 5, 12, { bulat: true });
  const w = cekHex(warna, 'Warna', '#4f46e5');
  const sim = simetris !== false;
  const hash = createHash('sha256').update(s).digest();
  const half = Math.ceil(n / 2);

  /** @type {boolean[][]} */
  const grid = Array.from({ length: n }, () => Array(n).fill(false));
  let terisi = 0;
  for (let baris = 0; baris < n; baris++) {
    for (let kolom = 0; kolom < half; kolom++) {
      const idx = baris * half + kolom;
      const nyala = ((hash[Math.floor(idx / 8) % 32] >> (idx % 8)) & 1) === 1;
      grid[baris][kolom] = nyala;
      grid[baris][n - 1 - kolom] = nyala;
      if (nyala) terisi += kolom === n - 1 - kolom ? 1 : 2;
    }
  }
  if (terisi === 0) {
    grid[Math.floor(n / 2)][Math.floor(n / 2)] = true;
    terisi = 1;
  }

  const cs = AVATAR_SISI / (n + 2);
  /** @type {string[]} */
  const el = [`<rect width="${AVATAR_SISI}" height="${AVATAR_SISI}" fill="#f1f5f9"/>`];
  for (let baris = 0; baris < n; baris++) {
    for (let kolom = 0; kolom < n; kolom++) {
      if (!grid[baris][kolom]) continue;
      const x = ((kolom + 1) * cs).toFixed(2);
      const y = ((baris + 1) * cs).toFixed(2);
      const sisi = cs.toFixed(2);
      el.push(`<rect x="${x}" y="${y}" width="${sisi}" height="${sisi}" fill="${w}"/>`);
    }
  }
  const svg = Buffer.from(`<svg width="${AVATAR_SISI}" height="${AVATAR_SISI}" xmlns="http://www.w3.org/2000/svg">${el.join('')}</svg>`);
  const bufferHasil = await sharp(svg).png().toBuffer();
  return {
    buffer: bufferHasil,
    info: {
      seed: s,
      ukuran: n,
      simetris: sim,
      selTerisi: terisi,
      totalSel: n * n,
      lebar: AVATAR_SISI,
      tinggi: AVATAR_SISI,
    },
    teks: `🧩 *Avatar pixel ${n}x${n}* dari seed '${s}'${sim ? ' (simetris)' : ''} — ${terisi}/${n * n} sel terisi.`,
  };
}

// --- #612 wallpaper pola 4K ---

export const WALLPAPER_POLA = ['polkadot', 'garis', 'segitiga'];
export const WALLPAPER_LEBAR = 3840;
export const WALLPAPER_TINGGI = 2160;

/** Warna aksen bawaan per pola. @type {Record<string, any>} */
const WARNA_POLA = /** @type {Record<string, any>} */ ({
  polkadot: '#38bdf8',
  garis: '#f472b6',
  segitiga: '#facc15',
});

/**
 * Wallpaper pola berulang 4K (3840x2160): polkadot, garis diagonal, atau
 * segitiga zig-zag di atas warna dasar. Hasil PNG.
 * @param {{ pola?: unknown, warna?: unknown, warnaDasar?: unknown }} [opts]
 *   pola 'polkadot'|'garis'|'segitiga' (bawaan polkadot), warna aksen hex
 *   (kosong = bawaan per pola), warnaDasar hex (bawaan '#0f172a').
 * @returns {Promise<HasilGambar>} PNG wallpaper + info ukuran.
 */
export async function wallpaperPolaBuat({ pola = 'polkadot', warna = '', warnaDasar = '#0f172a' } = {}) {
  const p = String(pola ?? 'polkadot').trim().toLowerCase();
  if (!WALLPAPER_POLA.includes(p)) {
    throw new Error(`Pola "${pola}" tidak dikenal. Pilihan: ${WALLPAPER_POLA.join(', ')}.`);
  }
  const dasar = cekHex(warnaDasar, 'Warna dasar', '#0f172a');
  const w = cekHex(warna, 'Warna pola', WARNA_POLA[p]);

  /** @type {string[]} */
  const el = [];
  if (p === 'polkadot') {
    const jarak = 300;
    for (let baris = 0; baris * jarak < WALLPAPER_TINGGI + jarak; baris++) {
      const y = baris * jarak + jarak / 2;
      const geser = baris % 2 ? jarak / 2 : 0;
      for (let kolom = -1; kolom * jarak < WALLPAPER_LEBAR + jarak; kolom++) {
        const x = kolom * jarak + jarak / 2 + geser;
        el.push(`<circle cx="${x}" cy="${y}" r="62" fill="${w}"/>`);
      }
    }
  } else if (p === 'garis') {
    for (let x = -WALLPAPER_TINGGI; x < WALLPAPER_LEBAR + WALLPAPER_TINGGI; x += 280) {
      el.push(`<line x1="${x}" y1="0" x2="${x + WALLPAPER_TINGGI}" y2="${WALLPAPER_TINGGI}" stroke="${w}" stroke-width="110"/>`);
    }
  } else {
    const s = 260;
    const tinggiT = Math.round(s * 0.866);
    for (let baris = 0; baris * tinggiT < WALLPAPER_TINGGI + tinggiT; baris++) {
      const y = baris * tinggiT;
      const geser = baris % 2 ? s / 2 : 0;
      for (let kolom = -1; kolom * s < WALLPAPER_LEBAR + s; kolom++) {
        const x = kolom * s + geser;
        if (baris % 2 === 0) {
          el.push(`<polygon points="${x},${y + tinggiT} ${x + s / 2},${y} ${x + s},${y + tinggiT}" fill="${w}"/>`);
        } else {
          el.push(`<polygon points="${x},${y} ${x + s},${y} ${x + s / 2},${y + tinggiT}" fill="${w}" fill-opacity="0.55"/>`);
        }
      }
    }
  }

  const svg = Buffer.from(
    `<svg width="${WALLPAPER_LEBAR}" height="${WALLPAPER_TINGGI}" xmlns="http://www.w3.org/2000/svg">` +
      `<rect width="${WALLPAPER_LEBAR}" height="${WALLPAPER_TINGGI}" fill="${dasar}"/>${el.join('')}</svg>`,
  );
  const bufferHasil = await sharp(svg).png().toBuffer();
  return {
    buffer: bufferHasil,
    info: {
      pola: p,
      warna: w,
      warnaDasar: dasar,
      lebar: WALLPAPER_LEBAR,
      tinggi: WALLPAPER_TINGGI,
      label: '4K UHD',
    },
    teks: `🖥️ *Wallpaper 4K* pola ${p} — 3840x2160, dasar ${dasar}, aksen ${w}.`,
  };
}

// --- #613 brosur lipat tiga ---

export const BROSUR_LEBAR = 2970;
export const BROSUR_TINGGI = 1287;

/**
 * Normalisasi satu panel brosur: object { judul, isi } atau string
 * "Judul | isi" (tanpa pipa = seluruh string jadi isi).
 * @param {unknown} panel @param {number} i @returns {{ judul: string, isi: string }}
 */
function normPanel(panel, i) {
  const nama = `Panel ${i + 1}`;
  if (panel && typeof panel === 'object' && !Array.isArray(panel) && !Buffer.isBuffer(panel)) {
    const o = /** @type {Record<string, any>} */ (panel);
    return {
      judul: cekTeks(o.judul, { nama: `Judul ${nama}`, wajib: false, maks: 40 }),
      isi: cekTeks(o.isi, { nama: `Isi ${nama}`, wajib: true, maks: 500 }),
    };
  }
  const s = cekTeks(panel, { nama, wajib: true, maks: 540 });
  const pisah = s.indexOf('|');
  return pisah > 0
    ? { judul: s.slice(0, pisah).trim().slice(0, 40), isi: s.slice(pisah + 1).trim().slice(0, 500) }
    : { judul: '', isi: s };
}

/**
 * Brosur lipat tiga 2970x1287 (piksel): header judul + 3 panel (990 px per
 * panel) bernomor + garis lipat putus-putus. Panel bisa string
 * "Judul | isi" atau object { judul, isi }. Hasil PNG.
 * @param {{ judul?: unknown, panel1?: unknown, panel2?: unknown,
 *   panel3?: unknown, warna?: string }} [opts]
 *   judul wajib (maks 50), panel1-3 wajib, warna hex header.
 * @returns {Promise<HasilGambar>} PNG brosur.
 */
export async function brosurBuat({ judul, panel1, panel2, panel3, warna = '#0f766e' } = {}) {
  const j = cekTeks(judul, { nama: 'Judul brosur', wajib: true, maks: 50 });
  const w = cekHex(warna, 'Warna', '#0f766e');
  const panel = [panel1, panel2, panel3].map((p, i) => normPanel(p, i));

  let barisJudul = wrapTeks(j, 30);
  if (barisJudul.length > 2) barisJudul = barisJudul.slice(0, 2).map((s, i) => (i === 1 ? s + '…' : s));

  /** @type {string[]} */
  const el = [`<rect width="${BROSUR_LEBAR}" height="170" fill="${w}"/>`];
  barisJudul.forEach((line, i) => {
    el.push(`<text x="1485" y="${barisJudul.length === 1 ? 108 : 80 + i * 74}" text-anchor="middle" font-family="sans-serif" font-size="62" font-weight="bold" fill="#ffffff">${escapeXml(line)}</text>`);
  });

  panel.forEach((p, i) => {
    const x0 = i * 990;
    el.push(`<circle cx="${x0 + 92}" cy="300" r="34" fill="${w}"/>`);
    el.push(`<text x="${x0 + 92}" y="314" text-anchor="middle" font-family="sans-serif" font-size="36" font-weight="bold" fill="#ffffff">${i + 1}</text>`);
    if (p.judul) {
      let lines = wrapTeks(p.judul, 20);
      if (lines.length > 2) lines = lines.slice(0, 2).map((s, k) => (k === 1 ? s + '…' : s));
      lines.forEach((line, k) => {
        el.push(`<text x="${x0 + 150}" y="${lines.length === 1 ? 315 : 280 + k * 56}" font-family="sans-serif" font-size="44" font-weight="bold" fill="#0f172a">${escapeXml(line)}</text>`);
      });
    }
    let isi = wrapTeks(p.isi, 40);
    if (isi.length > 13) isi = isi.slice(0, 13).map((s, k) => (k === 12 ? s + '…' : s));
    isi.forEach((line, k) => {
      el.push(`<text x="${x0 + 60}" y="${420 + k * 48}" font-family="sans-serif" font-size="36" fill="#334155">${escapeXml(line)}</text>`);
    });
  });

  for (const x of [990, 1980]) {
    el.push(`<line x1="${x}" y1="24" x2="${x}" y2="${BROSUR_TINGGI - 24}" stroke="#94a3b8" stroke-width="3" stroke-dasharray="18 16"/>`);
  }

  const svg = Buffer.from(`<svg width="${BROSUR_LEBAR}" height="${BROSUR_TINGGI}" xmlns="http://www.w3.org/2000/svg">${el.join('')}</svg>`);
  const bufferHasil = await sharp({ create: { width: BROSUR_LEBAR, height: BROSUR_TINGGI, channels: 3, background: '#ffffff' } })
    .composite([{ input: svg, left: 0, top: 0 }])
    .png()
    .toBuffer();
  return {
    buffer: bufferHasil,
    info: { judul: j, panel: 3, lebar: BROSUR_LEBAR, tinggi: BROSUR_TINGGI, lebarPanel: 990 },
    teks: `📄 *Brosur lipat tiga* 2970x1287 — 3 panel @990 px dengan garis lipat putus-putus.`,
  };
}

// --- #614 template story Instagram ---

export const STORY_LEBAR = 1080;
export const STORY_TINGGI = 1920;

/**
 * Template story Instagram 1080x1920: foto + bar warna atas/bawah berisi
 * teks (bar mengecil jadi strip tipis bila teks kosong). Hasil PNG.
 * @param {Buffer | Uint8Array} buffer foto sumber.
 * @param {{ teksAtas?: unknown, teksBawah?: unknown, warnaBar?: string }} [opts]
 *   teksAtas/teksBawah opsional (maks 52), warnaBar hex (bawaan '#ef4444').
 * @returns {Promise<HasilGambar>} PNG story.
 */
export async function storyBuat(buffer, { teksAtas = '', teksBawah = '', warnaBar = '#ef4444' } = {}) {
  const b = cekBuffer(buffer);
  const atas = cekTeks(teksAtas, { nama: 'Teks atas', wajib: false, maks: 52 });
  const bawah = cekTeks(teksBawah, { nama: 'Teks bawah', wajib: false, maks: 52 });
  const bar = cekHex(warnaBar, 'Warna bar', '#ef4444');

  const foto = await sharp(b)
    .resize({ width: STORY_LEBAR, height: STORY_TINGGI, fit: 'cover', position: 'centre' })
    .png()
    .toBuffer();

  /**
   * Gambar satu bar + teksnya, return [elemen SVG, tinggi bar].
   * @param {string} teks @param {number} y @returns {[string, number]}
   */
  const barDenganTeks = (teks, y) => {
    if (!teks) return [`<rect x="0" y="${y}" width="${STORY_LEBAR}" height="30" fill="${bar}"/>`, 30];
    let lines = wrapTeks(teks, 26);
    if (lines.length > 2) lines = lines.slice(0, 2).map((s, i) => (i === 1 ? s + '…' : s));
    const h = 170;
    const mulai = y + (h - lines.length * 64) / 2 + 48;
    const elTeks = lines.map((line, i) =>
      `<text x="540" y="${(mulai + i * 64).toFixed(0)}" text-anchor="middle" font-family="sans-serif" font-size="54" font-weight="bold" fill="#ffffff">${escapeXml(line)}</text>`);
    return [`<rect x="0" y="${y}" width="${STORY_LEBAR}" height="${h}" fill="${bar}"/>${elTeks.join('')}`, h];
  };

  const [elAtas, hAtas] = barDenganTeks(atas, 0);
  const [elBawah, hBawah] = barDenganTeks(bawah, STORY_TINGGI - (bawah ? 170 : 30));
  const svg = Buffer.from(`<svg width="${STORY_LEBAR}" height="${STORY_TINGGI}" xmlns="http://www.w3.org/2000/svg">${elAtas}${elBawah}</svg>`);
  const bufferHasil = await sharp(foto).composite([{ input: svg, left: 0, top: 0 }]).png().toBuffer();
  return {
    buffer: bufferHasil,
    info: {
      teksAtas: atas,
      teksBawah: bawah,
      warnaBar: bar,
      tinggiBarAtas: hAtas,
      tinggiBarBawah: hBawah,
      lebar: STORY_LEBAR,
      tinggi: STORY_TINGGI,
    },
    teks: `📸 *Story 1080x1920* siap — bar ${bar} atas${atas ? ' bertuliskan "' + atas + '"' : ' (strip tipis)'}` +
      ` & bawah${bawah ? ' bertuliskan "' + bawah + '"' : ' (strip tipis)'}.`,
  };
}

// --- #615 thumbnail marketplace produk ---

export const THUMBNAIL_SISI = 1000;

/**
 * Thumbnail marketplace 1000x1000: foto + strip gelap harga di bawah
 * (judul + harga rupiah) + badge pojok kiri atas. Hasil PNG.
 * @param {Buffer | Uint8Array} buffer foto produk.
 * @param {{ judul?: unknown, hargaRupiah?: unknown, badge?: unknown }} [opts]
 *   judul wajib (maks 40), hargaRupiah angka wajib (0-999 miliar),
 *   badge opsional (maks 20, kosong = tanpa badge).
 * @returns {Promise<HasilGambar>} PNG thumbnail.
 */
export async function thumbnailMarketplaceBuat(buffer, { judul, hargaRupiah, badge = 'GRATIS ONGKIR' } = {}) {
  const b = cekBuffer(buffer);
  const j = cekTeks(judul, { nama: 'Judul produk', wajib: true, maks: 40 });
  const harga = cekAngka(hargaRupiah, 'Harga', 0, 999999999999, { bulat: true });
  const bg = cekTeks(badge, { nama: 'Badge', wajib: false, maks: 20 });
  const hargaTeks = formatRupiah(harga);

  const foto = await sharp(b)
    .resize({ width: THUMBNAIL_SISI, height: THUMBNAIL_SISI, fit: 'cover', position: 'centre' })
    .png()
    .toBuffer();

  let barisJudul = wrapTeks(j, 26);
  if (barisJudul.length > 2) barisJudul = barisJudul.slice(0, 2).map((s, i) => (i === 1 ? s + '…' : s));

  /** @type {string[]} */
  const el = [`<rect x="0" y="760" width="${THUMBNAIL_SISI}" height="240" fill="#111827" fill-opacity="0.93"/>`];
  barisJudul.forEach((line, i) => {
    el.push(`<text x="40" y="${850 + i * 56}" font-family="sans-serif" font-size="42" font-weight="bold" fill="#ffffff">${escapeXml(line)}</text>`);
  });
  el.push(`<text x="960" y="975" text-anchor="end" font-family="sans-serif" font-size="58" font-weight="bold" fill="#fbbf24">${escapeXml(hargaTeks)}</text>`);
  if (bg) {
    const lebarBadge = bg.length * 20 + 44;
    el.push(`<rect x="36" y="36" width="${lebarBadge}" height="60" rx="30" fill="#ef4444"/>`);
    el.push(`<text x="${36 + lebarBadge / 2}" y="76" text-anchor="middle" font-family="sans-serif" font-size="30" font-weight="bold" fill="#ffffff">${escapeXml(bg)}</text>`);
  }

  const svg = Buffer.from(`<svg width="${THUMBNAIL_SISI}" height="${THUMBNAIL_SISI}" xmlns="http://www.w3.org/2000/svg">${el.join('')}</svg>`);
  const bufferHasil = await sharp(foto).composite([{ input: svg, left: 0, top: 0 }]).png().toBuffer();
  return {
    buffer: bufferHasil,
    info: { judul: j, harga, hargaTeks, badge: bg, lebar: THUMBNAIL_SISI, tinggi: THUMBNAIL_SISI },
    teks: `🛒 *Thumbnail marketplace* — ${j} • ${hargaTeks}${bg ? ` • badge "${bg}"` : ''} (1000x1000).`,
  };
}

// --- #616 auto-enhance foto sederhana ---

/**
 * Auto-enhance foto: modulate (kecerahan & saturasi) + sharpen. Parameter
 * berupa pengali (1 = tetap). Murni buffer → buffer, hasil PNG.
 * @param {Buffer | Uint8Array} buffer foto sumber.
 * @param {{ kecerahan?: number, saturasi?: number, ketajaman?: number }} [opts]
 *   kecerahan 0.5-2 (bawaan 1.05), saturasi 0-3 (bawaan 1.15), ketajaman
 *   0.5-3 (bawaan 1.2, dipakai sebagai sigma sharpen).
 * @returns {Promise<HasilGambar>} PNG hasil enhance + info transform.
 */
export async function enhanceBuat(buffer, { kecerahan = 1.05, saturasi = 1.15, ketajaman = 1.2 } = {}) {
  const b = cekBuffer(buffer);
  const kc = cekAngka(kecerahan, 'Kecerahan', 0.5, 2);
  const st = cekAngka(saturasi, 'Saturasi', 0, 3);
  const kj = cekAngka(ketajaman, 'Ketajaman', 0.5, 3);
  const bufferHasil = await sharp(b)
    .modulate({ brightness: kc, saturation: st })
    .sharpen({ sigma: kj })
    .png()
    .toBuffer();
  const meta = await sharp(bufferHasil).metadata();
  return {
    buffer: bufferHasil,
    info: {
      kecerahan: kc,
      saturasi: st,
      ketajaman: kj,
      lebar: meta.width ?? 0,
      tinggi: meta.height ?? 0,
    },
    teks: `✨ *Foto di-enhance* — kecerahan ×${kc}, saturasi ×${st}, ketajaman ×${kj} (modulate + sharpen).`,
  };
}

// --- #617 GIF teks berjalan (generator ffmpeg) ---

export const GIF_TEKS_LEBAR = 1280;
export const GIF_TEKS_TINGGI = 160;

/**
 * Generator perintah ffmpeg GIF teks berjalan (marquee): kanvas warna solid,
 * drawtext meluncur kanan → kiri memakai ekspresi x=w-t*(w+tw)/durasi,
 * lalu palette GIF. TIDAK dieksekusi di sini — jalankan di mesin yang punya
 * ffmpeg.
 * @param {unknown} teks teks marquee (1-80 karakter, tanpa kutip/apostrof).
 * @param {{ durasi?: number, warnaDasar?: string, warnaTeks?: string,
 *   keluaran?: string }} [opts] durasi satu putaran 1-60 detik (bawaan 5).
 * @returns {HasilPerintah} perintah ffmpeg + penjelasan.
 */
export function gifTeksPerintah(teks, { durasi = 5, warnaDasar = '#111827', warnaTeks = '#ffffff', keluaran = 'teks-berjalan.gif' } = {}) {
  const t = cekTeksDrawtext(teks, 'Teks', 80);
  const d = cekAngka(durasi, 'Durasi', 1, 60);
  const dasar = cekHex(warnaDasar, 'Warna dasar', '#111827').replace('#', '0x');
  const fg = cekHex(warnaTeks, 'Warna teks', '#ffffff').replace('#', '0x');
  const out = cekPath(keluaran, 'Nama file keluaran');
  const perintah = `ffmpeg -y -f lavfi -i "color=c=${dasar}:s=${GIF_TEKS_LEBAR}x${GIF_TEKS_TINGGI}:d=${d}:r=30" ` +
    `-vf "drawtext=text='${t}':fontsize=72:fontcolor=${fg}:x=w-t*(w+tw)/${d}:y=(h-th)/2,` +
    `split[a][b];[a]palettegen=max_colors=64[p];[b][p]paletteuse" -loop 0 "${out}"`;
  const teksJelas = `🎞️ *Generator GIF teks berjalan*\n\n` +
    `Jalankan di mesin yang punya ffmpeg:\n\n${perintah}\n\n` +
    `◉ Teks meluncur kanan → kiri, satu putaran penuh ${d} detik, GIF berulang terus (-loop 0).\n` +
    `◉ Kanvas ${GIF_TEKS_LEBAR}x${GIF_TEKS_TINGGI} — pas untuk banner/footer konten.\n` +
    `◉ Hasil: ${out}.`;
  return { perintah, teks: teksJelas };
}

// --- #618 logo teks bergaya ---

/** Gaya logo yang didukung. */
export const LOGO_GAYA = ['minimal', 'tebal', 'miring'];

/**
 * Logo teks 1000x400: teks di tengah + garis aksen, tiga gaya — minimal
 * (garis tipis), tebal (font 900 + bar lebar), miring (italic + rotasi).
 * @param {unknown} teks teks logo (1-24 karakter).
 * @param {{ gaya?: unknown, warna?: string, latar?: string }} [opts]
 *   gaya 'minimal'|'tebal'|'miring' (bawaan minimal), warna hex teks,
 *   latar hex (bawaan putih).
 * @returns {Promise<HasilGambar>} PNG logo.
 */
export async function logoTeksBuat(teks, { gaya = 'minimal', warna = '#111827', latar = '#ffffff' } = {}) {
  const t = cekTeks(teks, { nama: 'Teks logo', wajib: true, maks: 24 });
  const g = String(gaya ?? 'minimal').trim().toLowerCase();
  if (!LOGO_GAYA.includes(g)) {
    throw new Error(`Gaya logo "${gaya}" tidak dikenal. Pilihan: ${LOGO_GAYA.join(', ')}.`);
  }
  const w = cekHex(warna, 'Warna', '#111827');
  const bg = cekHex(latar, 'Latar', '#ffffff');

  const len = t.length;
  const spasi = g === 'tebal' ? (len > 14 ? 3 : 9) : 0;
  const faktor = g === 'tebal' ? 0.68 : 0.6;
  const font = Math.max(40, Math.min(220, Math.floor((880 / len - spasi) / faktor)));
  const y = 200 + Math.round(font * 0.34);

  let atribut = `font-family="sans-serif" font-size="${font}"`;
  let aksen = '';
  if (g === 'minimal') {
    atribut += ' font-weight="500"';
    aksen = `<rect x="390" y="308" width="220" height="6" rx="3" fill="${w}"/>`;
  } else if (g === 'tebal') {
    atribut += ` font-weight="900" letter-spacing="${spasi}"`;
    aksen = `<rect x="340" y="312" width="320" height="16" rx="4" fill="${w}"/>`;
  } else {
    atribut += ' font-weight="700" font-style="italic" transform="rotate(-6 500 200)"';
    aksen = `<line x1="400" y1="330" x2="600" y2="290" stroke="${w}" stroke-width="10" stroke-linecap="round"/>`;
  }

  const svg = Buffer.from(
    `<svg width="1000" height="400" xmlns="http://www.w3.org/2000/svg">` +
      `<rect width="1000" height="400" fill="${bg}"/>` +
      `<text x="500" y="${y}" text-anchor="middle" ${atribut} fill="${w}">${escapeXml(t)}</text>` +
      aksen +
      `</svg>`,
  );
  const bufferHasil = await sharp(svg).png().toBuffer();
  return {
    buffer: bufferHasil,
    info: { teks: t, gaya: g, warna: w, latar: bg, fontPx: font, lebar: 1000, tinggi: 400 },
    teks: `🎨 *Logo teks* "${t}" — gaya ${g}, font ${font}px, kanvas 1000x400.`,
  };
}

// --- #619 poster motivasi dengan foto ---

export const POSTER_LEBAR = 1080;
export const POSTER_TINGGI = 1350;

/**
 * Poster motivasi 1080x1350: foto digelapkan + kutipan besar italic di tengah
 * + nama penulis di bawah. Hasil PNG.
 * @param {Buffer | Uint8Array} buffer foto latar.
 * @param {{ kutipan?: unknown, penulis?: unknown }} [opts]
 *   kutipan wajib (maks 150), penulis opsional (maks 40).
 * @returns {Promise<HasilGambar>} PNG poster.
 */
export async function posterMotivasiBuat(buffer, { kutipan, penulis = '' } = {}) {
  const b = cekBuffer(buffer);
  const k = cekTeks(kutipan, { nama: 'Kutipan', wajib: true, maks: 150 });
  const p = cekTeks(penulis, { nama: 'Penulis', wajib: false, maks: 40 });

  const foto = await sharp(b)
    .resize({ width: POSTER_LEBAR, height: POSTER_TINGGI, fit: 'cover', position: 'centre' })
    .png()
    .toBuffer();

  let lines = wrapTeks(k, 28);
  if (lines.length > 6) lines = lines.slice(0, 6).map((s, i) => (i === 5 ? s + '…' : s));
  const lineH = 86;
  const totalH = lines.length * lineH;
  const startBase = Math.round(260 + (830 - totalH) / 2 + 64);

  /** @type {string[]} */
  const el = [
    `<rect width="${POSTER_LEBAR}" height="${POSTER_TINGGI}" fill="#000000" fill-opacity="0.55"/>`,
    `<text x="110" y="${startBase - 96}" font-family="sans-serif" font-size="170" fill="#ffffff" fill-opacity="0.4">“</text>`,
    ...lines.map((line, i) =>
      `<text x="540" y="${startBase + i * lineH}" text-anchor="middle" font-family="sans-serif" font-size="66" font-style="italic" font-weight="500" fill="#ffffff">${escapeXml(line)}</text>`),
  ];
  if (p) {
    el.push(`<text x="540" y="1230" text-anchor="middle" font-family="sans-serif" font-size="44" fill="#cbd5e1">— ${escapeXml(p)}</text>`);
  }

  const svg = Buffer.from(`<svg width="${POSTER_LEBAR}" height="${POSTER_TINGGI}" xmlns="http://www.w3.org/2000/svg">${el.join('')}</svg>`);
  const bufferHasil = await sharp(foto).composite([{ input: svg, left: 0, top: 0 }]).png().toBuffer();
  return {
    buffer: bufferHasil,
    info: { kutipan: k, penulis: p, barisKutipan: lines.length, lebar: POSTER_LEBAR, tinggi: POSTER_TINGGI },
    teks: `🖼️ *Poster motivasi* 1080x1350 — kutipan ${lines.length} baris${p ? ` oleh ${p}` : ''}.`,
  };
}

// --- #620 badge / ID card acara (+ QR) ---

export const IDCARD_LEBAR = 800;
export const IDCARD_TINGGI = 1200;

/**
 * Render QR PNG via bwip-js lalu diskalakan tajam ke sisi piksel target.
 * @param {string} isi @param {number} sisi @returns {Promise<Buffer>}
 */
async function qrPng(isi, sisi) {
  const png = await bwipjs.toBuffer({ bcid: 'qrcode', text: isi, scale: 8 });
  return sharp(png)
    .resize({ width: sisi, height: sisi, fit: 'contain', kernel: 'nearest', background: { r: 255, g: 255, b: 255, alpha: 1 } })
    .png()
    .toBuffer();
}

/**
 * Render inti ID card 800x1200 (dipakai idCardBuat & idCardQrBuat).
 * @param {{ nama?: unknown, acara?: unknown, jabatan?: unknown,
 *   kode?: unknown, warna?: string, qr?: Buffer | null }} opts
 * @returns {Promise<HasilGambar>}
 */
async function renderIdCard({ nama, acara, jabatan = '', kode = '', warna = '#1e3a8a', qr = null }) {
  const n = cekTeks(nama, { nama: 'Nama', wajib: true, maks: 40 });
  const a = cekTeks(acara, { nama: 'Nama acara', wajib: true, maks: 50 });
  const jb = cekTeks(jabatan, { nama: 'Jabatan', wajib: false, maks: 40 });
  const kd = cekTeks(kode, { nama: 'Kode', wajib: false, maks: 20 });
  const w = cekHex(warna, 'Warna', '#1e3a8a');

  let barisAcara = wrapTeks(a, 24);
  if (barisAcara.length > 2) barisAcara = barisAcara.slice(0, 2).map((s, i) => (i === 1 ? s + '…' : s));
  let barisNama = wrapTeks(n, 18);
  if (barisNama.length > 2) barisNama = barisNama.slice(0, 2).map((s, i) => (i === 1 ? s + '…' : s));

  /** @type {string[]} */
  const el = [
    `<rect x="8" y="8" width="784" height="1184" rx="26" fill="#ffffff" stroke="#e2e8f0" stroke-width="3"/>`,
    `<rect x="8" y="8" width="784" height="200" rx="26" fill="${w}"/>`,
    `<rect x="8" y="120" width="784" height="88" fill="${w}"/>`,
  ];
  barisAcara.forEach((line, i) => {
    el.push(`<text x="400" y="${barisAcara.length === 1 ? 122 : 90 + i * 62}" text-anchor="middle" font-family="sans-serif" font-size="46" font-weight="bold" fill="#ffffff">${escapeXml(line)}</text>`);
  });
  el.push(`<circle cx="400" cy="430" r="115" fill="${w}" fill-opacity="0.15"/>`);
  el.push(`<text x="400" y="462" text-anchor="middle" font-family="sans-serif" font-size="92" font-weight="bold" fill="${w}">${escapeXml(inisialNama(n))}</text>`);
  barisNama.forEach((line, i) => {
    el.push(`<text x="400" y="${660 + i * 62}" text-anchor="middle" font-family="sans-serif" font-size="56" font-weight="bold" fill="#0f172a">${escapeXml(line)}</text>`);
  });
  if (jb) {
    const yJab = 660 + (barisNama.length - 1) * 62 + 64;
    el.push(`<text x="400" y="${yJab}" text-anchor="middle" font-family="sans-serif" font-size="34" fill="#64748b">${escapeXml(jb)}</text>`);
  }

  /** @type {Array<{ input: Buffer, left: number, top: number }>} */
  const komposit = [];
  if (qr) {
    komposit.push({ input: qr, left: 260, top: 830 });
    if (kd) {
      el.push(`<text x="400" y="1165" text-anchor="middle" font-family="sans-serif" font-size="28" fill="#64748b">${escapeXml(kd)}</text>`);
    }
  } else if (kd) {
    el.push(`<rect x="230" y="1020" width="340" height="76" rx="16" fill="#f1f5f9"/>`);
    el.push(`<text x="400" y="1070" text-anchor="middle" font-family="sans-serif" font-size="38" font-weight="bold" fill="#334155">${escapeXml(kd)}</text>`);
  }

  const svg = Buffer.from(`<svg width="${IDCARD_LEBAR}" height="${IDCARD_TINGGI}" xmlns="http://www.w3.org/2000/svg">${el.join('')}</svg>`);
  const bufferHasil = await sharp({ create: { width: IDCARD_LEBAR, height: IDCARD_TINGGI, channels: 3, background: '#ffffff' } })
    .composite([...komposit, { input: svg, left: 0, top: 0 }])
    .png()
    .toBuffer();
  return {
    buffer: bufferHasil,
    info: { nama: n, acara: a, jabatan: jb, kode: kd, qr: Boolean(qr), lebar: IDCARD_LEBAR, tinggi: IDCARD_TINGGI },
    teks: `🪪 *ID Card ${a}* — ${n}${jb ? ` (${jb})` : ''}${kd ? ` • kode ${kd}` : ''}, 800x1200 PNG.`,
  };
}

/**
 * ID card acara 800x1200: header nama acara, lingkaran inisial, nama besar,
 * jabatan, dan kotak kode (bila diberikan). Hasil PNG.
 * @param {{ nama?: unknown, acara?: unknown, jabatan?: unknown,
 *   kode?: unknown, warna?: string }} [opts] nama & acara wajib.
 * @returns {Promise<HasilGambar>} PNG ID card.
 */
export async function idCardBuat({ nama, acara, jabatan = '', kode = '', warna = '#1e3a8a' } = {}) {
  return renderIdCard({ nama, acara, jabatan, kode, warna, qr: null });
}

/**
 * ID card acara + QR peserta: sama dengan idCardBuat, tetapi kode wajib dan
 * dikodekan jadi QR (bwip-js) di bagian bawah kartu. Hasil PNG.
 * @param {{ nama?: unknown, acara?: unknown, jabatan?: unknown,
 *   kode?: unknown, warna?: string }} [opts] nama, acara, dan kode wajib.
 * @returns {Promise<HasilGambar>} PNG ID card + QR.
 */
export async function idCardQrBuat({ nama, acara, jabatan = '', kode, warna = '#1e3a8a' } = {}) {
  const kd = cekTeks(kode, { nama: 'Kode peserta', wajib: true, maks: 20 });
  const qr = await qrPng(kd, 280);
  const hasil = await renderIdCard({ nama, acara, jabatan, kode: kd, warna, qr });
  return {
    ...hasil,
    teks: `🪪 *ID Card + QR* ${hasil.info.acara} — ${hasil.info.nama}, kode ${kd} dikodekan ke QR (800x1200).`,
  };
}
