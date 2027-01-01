// Fitur media kreatif (sharp & generator ffmpeg, tanpa jaringan): pas foto,
// hapus background warna solid, slideshow video, crop reels 9:16, watermark
// foto & video, ekstrak frame, potong audio jadi voice note, tempo/nada
// audio, metronom & tap tempo, kamus chord, hashtag & bio medsos, rencana
// carousel, polaroid & grid estetik, panel komik, cover e-book, siluet,
// kalender foto, kartu GIF, katalog stiker, ucapan hari besar, checksum.
//
// Pola hasil:
// - Fungsi gambar → murni, buffer masuk → { buffer, info, teks? } keluar.
// - Fungsi ffmpeg → GENERATOR perintah saja (ffmpeg tidak ada di server bot,
//   jadi tidak dieksekusi di sini): { perintah, teks } atau
//   { perintah: string[], teks }; jalankan di mesin yang punya ffmpeg.
// Dipakai command .pasfoto, .hapusbg, .slideshow, .cropreels, .wm, .frame,
// .voicenote, .tempo, .metronom, .chord, .hashtag, .carousel, .polaroid,
// .komik, .cover, .siluet, .kalenderfoto, .kartugif, .katalogstiker,
// .ucapan, dan .checksum.

import sharp from 'sharp';
import { createHash, timingSafeEqual } from 'node:crypto';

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
 * Nama file keluaran: ganti/ tambah ekstensi di belakang nama dasar.
 * @param {string} path @param {string} suffix @param {string | null} [extBaru] @returns {string}
 */
function namaKeluaran(path, suffix, extBaru = null) {
  const cocok = /^(.*?)(\.[^./\\]+)?$/.exec(path);
  const dasar = cocok && cocok[1] ? cocok[1] : path;
  const ext = extBaru ?? (cocok && cocok[2] ? cocok[2] : '');
  return `${dasar}${suffix}${ext}`;
}

/**
 * Pecah teks jadi baris ≤ maks karakter (kata utuh).
 * @param {string} teks @param {number} maks @returns {string[]}
 */
function wrapTeks(teks, maks) {
  const kata = teks.split(/\s+/).filter(Boolean);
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

/** @param {[number, number, number]} rgb @returns {string} */
function rgbKeHex(rgb) {
  return '#' + rgb.map((v) => v.toString(16).padStart(2, '0')).join('');
}

/** @param {string} hex @returns {[number, number, number]} */
function hexKeRgb(hex) {
  const h = hex.replace('#', '');
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
}

// --- #416 pembuat foto paspor ---

/** Ukuran pas foto yang didukung (rasio lebar:tinggi). @type {Record<string, any>} */
export const PASPOR_UKURAN = {
  '2x3': { lebar: 2, tinggi: 3 },
  '3x4': { lebar: 3, tinggi: 4 },
  '4x6': { lebar: 4, tinggi: 6 },
};

/** Kertas foto cetak @300dpi (≈). @type {Record<string, any>} */
export const PASPOR_KERTAS = {
  '4r': { lebar: 1020, tinggi: 1520 },
  '3r': { lebar: 1020, tinggi: 1365 },
};

/** Jumlah kolom foto per lembar kertas. */
export const PASPOR_KOLOM = 4;

/**
 * Susun lembar pas foto: satu foto di-crop sesuai rasio ukuran, lalu
 * digandakan jadi grid 4 kolom di kertas foto (4R/3R). Hasil PNG siap cetak.
 * @param {Buffer | Uint8Array} buffer foto sumber.
 * @param {string} [ukuran] '2x3' | '3x4' | '4x6' (cm).
 * @param {{ kertas?: string }} [opts] kertas '4r' (bawaan) atau '3r'.
 * @returns {Promise<HasilGambar>} PNG lembar pas foto.
 */
export async function pasporBuat(buffer, ukuran = '3x4', { kertas = '4r' } = {}) {
  const b = cekBuffer(buffer);
  const kunciUkuran = String(ukuran ?? '3x4').trim().toLowerCase();
  const uk = PASPOR_UKURAN[kunciUkuran];
  if (!uk) throw new Error(`Ukuran pas foto "${ukuran}" tidak dikenal. Pilihan: ${Object.keys(PASPOR_UKURAN).join(', ')}.`);
  const kunciKertas = String(kertas ?? '4r').trim().toLowerCase();
  const kr = PASPOR_KERTAS[kunciKertas];
  if (!kr) throw new Error(`Kertas foto "${kertas}" tidak dikenal. Pilihan: ${Object.keys(PASPOR_KERTAS).join(', ')}.`);

  const cellW = Math.floor(kr.lebar / PASPOR_KOLOM);
  const cellH = Math.round((cellW * uk.tinggi) / uk.lebar);
  const baris = Math.floor(kr.tinggi / cellH);
  if (baris < 1) throw new Error('Foto terlalu besar untuk kertas terpilih.');
  const total = PASPOR_KOLOM * baris;

  const foto = await sharp(b)
    .resize({ width: cellW, height: cellH, fit: 'cover', position: 'centre' })
    .png()
    .toBuffer();
  const offsetLeft = Math.floor((kr.lebar - PASPOR_KOLOM * cellW) / 2);
  const offsetTop = Math.floor((kr.tinggi - baris * cellH) / 2);
  const komposit = [];
  for (let i = 0; i < total; i++) {
    komposit.push({
      input: foto,
      left: offsetLeft + (i % PASPOR_KOLOM) * cellW,
      top: offsetTop + Math.floor(i / PASPOR_KOLOM) * cellH,
    });
  }
  const bufferHasil = await sharp({ create: { width: kr.lebar, height: kr.tinggi, channels: 3, background: '#ffffff' } })
    .composite(komposit)
    .png()
    .toBuffer();
  return {
    buffer: bufferHasil,
    info: {
      ukuran: kunciUkuran,
      kertas: kunciKertas,
      rasioFoto: `${uk.lebar}:${uk.tinggi}`,
      kolom: PASPOR_KOLOM,
      baris,
      totalFoto: total,
      ukuranFotoPx: `${cellW}x${cellH}`,
      lebar: kr.lebar,
      tinggi: kr.tinggi,
    },
    teks: `🪪 *Lembar pas foto ${kunciUkuran} cm* di kertas ${kunciKertas.toUpperCase()}\n` +
      `◉ ${total} foto (${PASPOR_KOLOM} kolom × ${baris} baris), tiap foto ${cellW}x${cellH} px\n` +
      `◉ Cetak di kertas foto ${kunciKertas.toUpperCase()} tanpa diskala (fit 100%)`,
  };
}

// --- #417 penghapus background warna solid ---

/** Toleransi jarak warna bawaan (jarak Euclidean RGB). */
export const HAPUSBG_TOLERANSI_BAWAAN = 30;

/**
 * Hapus background warna solid: pixel yang mirip warna pojok kiri atas
 * (atau warna yang diberikan) dibuat transparan (alpha 0). Hasil PNG.
 * @param {Buffer | Uint8Array} buffer gambar sumber.
 * @param {{ warna?: string, toleransi?: number }} [opts]
 *   warna hex target (kosong = ambil pojok kiri atas), toleransi 0-255.
 * @returns {Promise<HasilGambar>} PNG dengan alpha.
 */
export async function hapusBgSolid(buffer, { warna = '', toleransi = HAPUSBG_TOLERANSI_BAWAAN } = {}) {
  const b = cekBuffer(buffer);
  const tol = cekAngka(toleransi, 'Toleransi', 0, 255, { bulat: true });
  const { data, info } = await sharp(b).removeAlpha().toColourspace('srgb').raw().toBuffer({ resolveWithObject: true });
  const kanal = info.channels;
  /** @type {[number, number, number]} */
  let target;
  if (warna) {
    const hex = cekHex(warna, 'Warna', '#ffffff');
    target = hexKeRgb(hex);
  } else {
    target = [data[0], data[1], data[2]];
  }
  const totalPx = info.width * info.height;
  const rgba = Buffer.alloc(totalPx * 4);
  let dihapus = 0;
  for (let p = 0; p < totalPx; p++) {
    const r = data[p * kanal];
    const g = data[p * kanal + 1];
    const c = data[p * kanal + 2];
    const jarak = Math.sqrt((r - target[0]) ** 2 + (g - target[1]) ** 2 + (c - target[2]) ** 2);
    const transparan = jarak <= tol;
    if (transparan) dihapus++;
    rgba[p * 4] = r;
    rgba[p * 4 + 1] = g;
    rgba[p * 4 + 2] = c;
    rgba[p * 4 + 3] = transparan ? 0 : 255;
  }
  const bufferHasil = await sharp(rgba, { raw: { width: info.width, height: info.height, channels: 4 } })
    .png()
    .toBuffer();
  const persen = Number(((dihapus / totalPx) * 100).toFixed(1));
  return {
    buffer: bufferHasil,
    info: {
      warna: rgbKeHex(target),
      toleransi: tol,
      dihapus,
      totalPx,
      persen,
      lebar: info.width,
      tinggi: info.height,
    },
    teks: `🪄 *Background dihapus* (${rgbKeHex(target)}, toleransi ${tol})\n` +
      `◉ ${dihapus.toLocaleString('id-ID')} pixel dibuat transparan (${persen}%)\n` +
      `_Hasil PNG transparan — kalau tepi masih tersisa, ulangi dengan toleransi lebih besar._`,
  };
}

// --- #418 slideshow foto jadi video (generator ffmpeg) ---

/** Durasi crossfade antar foto (detik). */
export const SLIDESHOW_XFADE = 0.5;

/** Transisi xfade yang dikenal ffmpeg. */
export const SLIDESHOW_TRANSISI = [
  'fade', 'dissolve', 'wipeleft', 'wiperight', 'slideup', 'slidedown',
  'circleopen', 'circleclose', 'smoothleft', 'smoothup',
];

/**
 * Susun perintah ffmpeg slideshow foto → video MP4 vertikal dengan crossfade
 * antar foto. TIDAK dieksekusi di sini — jalankan di mesin yang punya ffmpeg.
 * @param {unknown} daftarPath path foto (array / dipisah), minimal 2.
 * @param {{ durasiPerFoto?: number, resolusi?: string, transisi?: string,
 *   keluaran?: string }} [opts]
 * @returns {HasilPerintah} perintah ffmpeg + penjelasan.
 */
export function slideshowPerintah(daftarPath, { durasiPerFoto = 3, resolusi = '1080x1920', transisi = 'fade', keluaran = 'slideshow.mp4' } = {}) {
  const paths = (Array.isArray(daftarPath) ? daftarPath : [daftarPath]).map((p) => cekPath(p, 'Path foto'));
  if (paths.length < 2) throw new Error('Slideshow butuh minimal 2 foto.');
  if (paths.length > 50) throw new Error('Slideshow maksimal 50 foto.');
  const durasi = cekAngka(durasiPerFoto, 'Durasi per foto', 0.5, 30);
  const fade = SLIDESHOW_XFADE;
  if (durasi <= fade) throw new Error(`Durasi per foto harus lebih dari ${fade} detik (lama crossfade).`);
  const m = /^(\d{2,4})x(\d{2,4})$/.exec(String(resolusi ?? '').trim());
  if (!m) throw new Error('Resolusi harus format LEBARxTINGGI, contoh 1080x1920.');
  const lebar = Number(m[1]);
  const tinggi = Number(m[2]);
  if (lebar < 256 || lebar > 3840 || tinggi < 256 || tinggi > 3840) {
    throw new Error('Resolusi harus 256-3840 piksel per sisi.');
  }
  const tr = String(transisi ?? 'fade').trim().toLowerCase();
  if (!SLIDESHOW_TRANSISI.includes(tr)) {
    throw new Error(`Transisi "${transisi}" tidak dikenal. Pilihan: ${SLIDESHOW_TRANSISI.join(', ')}.`);
  }
  const out = cekPath(keluaran, 'Nama file keluaran');

  const inputs = paths.map((p) => `-loop 1 -t ${durasi} -i "${p}"`).join(' \\\n  ');
  const filter = paths.map((p, i) =>
    `[${i}:v]scale=${lebar}:${tinggi}:force_original_aspect_ratio=increase,crop=${lebar}:${tinggi},setsar=1,fps=30[v${i}]`);
  let sebelum = 'v0';
  for (let i = 1; i < paths.length; i++) {
    const offset = (i * (durasi - fade)).toFixed(2);
    const label = i === paths.length - 1 ? 'vout' : `x${i}`;
    filter.push(`[${sebelum}][v${i}]xfade=transition=${tr}:duration=${fade}:offset=${offset}[${label}]`);
    sebelum = label;
  }
  filter.push('[vout]format=yuv420p[vfinal]');
  const perintah = `ffmpeg -y \\\n  ${inputs} \\\n  -filter_complex "${filter.join(';')}" \\\n` +
    `  -map "[vfinal]" \\\n  -c:v libx264 -preset medium -crf 20 -pix_fmt yuv420p -movflags +faststart \\\n  "${out}"`;
  const totalDurasi = Number((paths.length * durasi - (paths.length - 1) * fade).toFixed(1));
  const teks = `🎬 *Generator slideshow ${paths.length} foto*\n\n` +
    `Jalankan perintah berikut di komputer/server yang terpasang ffmpeg (ffmpeg tidak ada di server bot):\n\n${perintah}\n\n` +
    `◉ Tiap foto tampil ${durasi} detik, disambung crossfade ${fade} detik (${tr}).\n` +
    `◉ Total durasi ± ${totalDurasi} detik, kanvas ${lebar}x${tinggi} — pas untuk Reels/TikTok/Status.\n` +
    `◉ Hasil: ${out} (bisu), kirim sebagai video ke chat.\n` +
    `_Ganti nilai transisi= di filter untuk efek lain: ${SLIDESHOW_TRANSISI.filter((t) => t !== tr).slice(0, 5).join(', ')}, dst._`;
  return { perintah, teks };
}

// --- #419 crop vertikal 9:16 reels/tiktok ---

/** Kanvas crop vertikal. */
export const CROP_VERTIKAL_LEBAR = 1080;
export const CROP_VERTIKAL_TINGGI = 1920;

/** Posisi crop yang didukung. */
export const CROP_VERTIKAL_POSISI = ['tengah', 'atas'];

/**
 * Crop foto/video-frame jadi 9:16 (1080x1920) untuk Reels/TikTok/Status.
 * @param {Buffer | Uint8Array} buffer gambar sumber.
 * @param {string} [posisi] 'tengah' (bawaan) atau 'atas' (jaga bagian atas).
 * @returns {Promise<HasilGambar>} PNG 1080x1920.
 */
export async function cropVertikal(buffer, posisi = 'tengah') {
  const b = cekBuffer(buffer);
  const pos = String(posisi ?? 'tengah').trim().toLowerCase();
  if (!CROP_VERTIKAL_POSISI.includes(pos)) {
    throw new Error(`Posisi crop "${posisi}" tidak dikenal. Pilihan: ${CROP_VERTIKAL_POSISI.join(', ')}.`);
  }
  const bufferHasil = await sharp(b)
    .resize({
      width: CROP_VERTIKAL_LEBAR,
      height: CROP_VERTIKAL_TINGGI,
      fit: 'cover',
      position: pos === 'atas' ? 'top' : 'centre',
    })
    .png()
    .toBuffer();
  return {
    buffer: bufferHasil,
    info: { lebar: CROP_VERTIKAL_LEBAR, tinggi: CROP_VERTIKAL_TINGGI, rasio: '9:16', posisi: pos },
    teks: `📱 *Crop vertikal 9:16* — kanvas ${CROP_VERTIKAL_LEBAR}x${CROP_VERTIKAL_TINGGI}, bagian yang dijaga: ${pos}.`,
  };
}

// --- #420 watermark foto & video ---

/** Posisi watermark yang didukung (foto & video). */
export const POSISI_WATERMARK = ['kiri-atas', 'kanan-atas', 'kiri-bawah', 'kanan-bawah', 'tengah'];

/** Posisi drawtext (ekspresi x/y) untuk generator video. @type {Record<string, any>} */
const DRAWTEXT_POSISI = {
  'kiri-atas': { x: '40', y: '40' },
  'kanan-atas': { x: 'w-tw-40', y: '40' },
  'kiri-bawah': { x: '40', y: 'h-th-40' },
  'kanan-bawah': { x: 'w-tw-40', y: 'h-th-40' },
  'tengah': { x: '(w-tw)/2', y: '(h-th)/2' },
};

/**
 * Tempel watermark teks di foto (SVG composite, hasil PNG).
 * @param {Buffer | Uint8Array} buffer gambar sumber.
 * @param {unknown} teksWatermark teks watermark (wajib, maks 60).
 * @param {{ posisi?: string, opacity?: number }} [opts]
 * @returns {Promise<HasilGambar>} PNG ber-watermark.
 */
export async function watermarkBuat(buffer, teksWatermark, { posisi = 'kanan-bawah', opacity = 0.6 } = {}) {
  const b = cekBuffer(buffer);
  const wm = cekTeks(teksWatermark, { nama: 'Teks watermark', wajib: true, maks: 60 });
  const pos = String(posisi ?? 'kanan-bawah').trim().toLowerCase();
  if (!POSISI_WATERMARK.includes(pos)) {
    throw new Error(`Posisi watermark "${posisi}" tidak dikenal. Pilihan: ${POSISI_WATERMARK.join(', ')}.`);
  }
  const op = cekAngka(opacity, 'Opacity', 0.1, 1);
  const meta = await sharp(b).metadata();
  const lebar = meta.width ?? 800;
  const tinggi = meta.height ?? 600;
  const fontSize = Math.max(20, Math.min(160, Math.round(Math.min(lebar, tinggi) / 18)));
  const pad = Math.round(fontSize * 0.55);
  const GRAV = /** @type {Record<string, any>} */ ({
    'kiri-atas': { x: pad, y: pad + fontSize, anchor: 'start' },
    'kanan-atas': { x: lebar - pad, y: pad + fontSize, anchor: 'end' },
    'kiri-bawah': { x: pad, y: tinggi - pad, anchor: 'start' },
    'kanan-bawah': { x: lebar - pad, y: tinggi - pad, anchor: 'end' },
    'tengah': { x: Math.round(lebar / 2), y: Math.round(tinggi / 2 + fontSize * 0.35), anchor: 'middle' },
  });
  const g = GRAV[pos];
  const svg = Buffer.from(
    `<svg width="${lebar}" height="${tinggi}" xmlns="http://www.w3.org/2000/svg">` +
      `<text x="${g.x}" y="${g.y}" text-anchor="${g.anchor}" font-family="sans-serif" font-size="${fontSize}" ` +
      `font-weight="bold" fill="white" fill-opacity="${op}" stroke="black" stroke-opacity="${Math.min(1, op + 0.25)}" ` +
      `stroke-width="${Math.max(1, Math.round(fontSize / 22))}" paint-order="stroke">${escapeXml(wm)}</text></svg>`,
  );
  const bufferHasil = await sharp(b).composite([{ input: svg, left: 0, top: 0 }]).png().toBuffer();
  return {
    buffer: bufferHasil,
    info: { teks: wm, posisi: pos, opacity: op, lebar, tinggi },
    teks: `💧 *Watermark terpasang* — "${wm}" di ${pos} (opacity ${op}).`,
  };
}

/**
 * Generator perintah ffmpeg watermark teks untuk file video (drawtext).
 * Satu perintah per file video, output <nama>-watermark.mp4.
 * @param {unknown} daftarPath path video (array / dipisah).
 * @param {unknown} teks teks watermark (wajib, maks 60).
 * @param {{ posisi?: string, opacity?: number, ukuranFont?: number,
 *   keluaran?: string }} [opts] keluaran hanya untuk satu file video.
 * @returns {{ perintah: string[], teks: string }} daftar perintah + penjelasan.
 */
export function watermarkPerintah(daftarPath, teks, { posisi = 'kanan-bawah', opacity = 0.6, ukuranFont = 48, keluaran = '' } = {}) {
  const paths = (Array.isArray(daftarPath) ? daftarPath : [daftarPath]).map((p) => cekPath(p, 'Path video'));
  if (paths.length < 1) throw new Error('Butuh minimal 1 file video.');
  const wm = cekTeksDrawtext(teks, 'Teks watermark', 60);
  const pos = String(posisi ?? 'kanan-bawah').trim().toLowerCase();
  if (!POSISI_WATERMARK.includes(pos)) {
    throw new Error(`Posisi watermark "${posisi}" tidak dikenal. Pilihan: ${POSISI_WATERMARK.join(', ')}.`);
  }
  const op = cekAngka(opacity, 'Opacity', 0.1, 1);
  const fs = cekAngka(ukuranFont, 'Ukuran font', 12, 200, { bulat: true });
  if (keluaran && paths.length > 1) throw new Error('Opsi keluaran hanya dipakai bila input satu file video.');
  const { x, y } = DRAWTEXT_POSISI[pos];
  const perintah = paths.map((p) => {
    const out = cekPath(keluaran || namaKeluaran(p, '-watermark', '.mp4'), 'Nama file keluaran');
    return `ffmpeg -y -i "${p}" -vf "drawtext=text='${wm}':fontsize=${fs}:fontcolor=white@${op}:` +
      `x=${x}:y=${y}:borderw=2:bordercolor=black@0.7" -c:a copy "${out}"`;
  });
  const teksJelas = `💧 *Generator watermark video* (${paths.length} file)\n\n` +
    `Jalankan tiap perintah di mesin yang punya ffmpeg:\n\n${perintah.join('\n\n')}\n\n` +
    `◉ Hasil per file: <nama asli>-watermark.mp4 (audio disalin tanpa diubah).\n` +
    `◉ Posisi ${pos}, opacity ${op}. Untuk foto, pakai .wm langsung (tanpa ffmpeg).`;
  return { perintah, teks: teksJelas };
}

// --- #421 ekstrak frame dari video (generator ffmpeg) ---

/**
 * Generator perintah ffmpeg ekstrak frame video jadi rangkaian PNG.
 * @param {unknown} videoPath path file video.
 * @param {{ setiapDetik?: number, keluaran?: string }} [opts]
 *   keluaran wajib pola nomor urut, contoh frame_%03d.png.
 * @returns {HasilPerintah} perintah ffmpeg + penjelasan.
 */
export function framePerintah(videoPath, { setiapDetik = 5, keluaran = 'frame_%03d.png' } = {}) {
  const path = cekPath(videoPath, 'Path video');
  const s = cekAngka(setiapDetik, 'Interval', 0.1, 3600);
  const out = cekPath(keluaran, 'Nama keluaran');
  if (!/%0?\d*d/.test(out)) {
    throw new Error('Nama keluaran harus memakai pola nomor urut, contoh frame_%03d.png.');
  }
  const fps = Number((1 / s).toFixed(6));
  const perintah = `ffmpeg -y -i "${path}" -vf "fps=${fps}" "${out}"`;
  const teks = `🖼️ *Generator ekstrak frame video*\n\n${perintah}\n\n` +
    `◉ Mengambil 1 frame setiap ${s} detik → fps=${fps}.\n` +
    `◉ Hasil: ${out} (frame_001.png, frame_002.png, dst. di folder kerja).\n` +
    `◉ Semakin kecil interval, semakin banyak frame; pilih frame terbaik untuk thumbnail/stiker.`;
  return { perintah, teks };
}

// --- #422 potong audio jadi voice note (generator ffmpeg) ---

/**
 * Generator perintah ffmpeg potong audio jadi voice note WhatsApp
 * (OGG/Opus mono) atau M4A bila opus dimatikan.
 * @param {unknown} audioPath path file audio sumber.
 * @param {{ mulaiDetik?: number, durasiDetik?: number, opus?: boolean,
 *   keluaran?: string }} [opts]
 * @returns {HasilPerintah} perintah ffmpeg + penjelasan.
 */
export function audioPotongPerintah(audioPath, { mulaiDetik = 0, durasiDetik = 60, opus = true, keluaran = '' } = {}) {
  const path = cekPath(audioPath, 'Path audio');
  const mulai = cekAngka(mulaiDetik, 'Mulai', 0, 86400);
  const durasi = cekAngka(durasiDetik, 'Durasi', 1, 600);
  const pakaiOpus = opus !== false;
  const out = cekPath(keluaran || namaKeluaran(path, '-potong', pakaiOpus ? '.opus' : '.m4a'), 'Nama file keluaran');
  const codec = pakaiOpus ? '-c:a libopus -b:a 64k -application voip' : '-c:a aac -b:a 128k';
  const perintah = `ffmpeg -y -ss ${mulai} -i "${path}" -t ${durasi} -vn -ac 1 ${codec} "${out}"`;
  const teks = `✂️ *Generator potong audio → voice note*\n\n${perintah}\n\n` +
    `◉ Mengambil dari detik ${mulai} sepanjang ${durasi} detik, jadi mono.\n` +
    `◉ Hasil: ${out}${pakaiOpus ? ' — format OGG/Opus, format voice note WhatsApp; kirim dengan opsi "kirim sebagai voice note" (ptt).' : ' — format AAC/M4A biasa.'}\n` +
    `◉ Sesuaikan mulaiDetik & durasiDetik sesuai bagian yang diinginkan.`;
  return { perintah, teks };
}

// --- #423 ubah tempo/nada audio (generator ffmpeg) ---

/** Sample rate acuan untuk filter pitch. */
export const AUDIO_SR = 44100;

/**
 * Generator perintah ffmpeg ubah tempo (kecepatan) dan/atau nada (pitch)
 * audio: atempo untuk kecepatan, asetrate+aresample untuk pitch.
 * @param {unknown} audioPath path file audio sumber.
 * @param {{ tempo?: number, pitch?: number, keluaran?: string }} [opts]
 *   tempo 0.5-2.0 (1 = tetap), pitch 0.5-2.0 (1 = tetap).
 * @returns {HasilPerintah} perintah ffmpeg + penjelasan.
 */
export function audioTempoPerintah(audioPath, { tempo = 1.25, pitch = 1, keluaran = '' } = {}) {
  const path = cekPath(audioPath, 'Path audio');
  const t = cekAngka(tempo, 'Tempo', 0.5, 2);
  const p = cekAngka(pitch, 'Pitch', 0.5, 2);
  /** @type {string[]} */
  const filter = [];
  if (p !== 1) filter.push(`asetrate=${Math.round(AUDIO_SR * p)}`, `aresample=${AUDIO_SR}`);
  const atempo = Number((t / p).toFixed(6));
  if (atempo < 0.5 || atempo > 2) {
    throw new Error(`Kombinasi tempo ${t} & pitch ${p} butuh atempo ${atempo}x (di luar rentang 0.5-2.0). Dekatkan pitch ke 1.`);
  }
  if (atempo !== 1) filter.push(`atempo=${atempo}`);
  const rantai = filter.length ? filter.join(',') : 'anull';
  const out = cekPath(keluaran || namaKeluaran(path, '-tempo'), 'Nama file keluaran');
  const perintah = `ffmpeg -y -i "${path}" -af "${rantai}" "${out}"`;
  const teks = `🎚️ *Generator tempo & nada audio*\n\n${perintah}\n\n` +
    `◉ Tempo ${t}x → durasi baru = durasi asli ÷ ${t}.\n` +
    (p !== 1 ? `◉ Pitch ${p}x → nada jadi ${p < 1 ? 'lebih rendah' : 'lebih tinggi'}, kecepatan tetap.\n` : '◉ Pitch 1 → nada tidak berubah.\n') +
    `◉ Hasil: ${out}. Untuk nightcore pakai tempo 1.25 + pitch 1.3; slowed+reverb pakai tempo 0.85 + pitch 0.9.`;
  return { perintah, teks };
}

// --- #424 metronom & tap tempo ---

/**
 * Pola metronom untuk satu bar: interval ms per ketukan, aksen hitungan 1,
 * label tempo, dan tips latihan.
 * @param {unknown} bpm tempo (20-300).
 * @param {{ ketukan?: number }} [opts] ketukan per bar (2-8, bawaan 4).
 * @returns {{ bpm: number, ketukan: number, intervalMs: number, labelSuku: string,
 *   pola: Array<{ ketukan: number, aksen: boolean, bunyi: string, waktuMs: number,
 *   waktuDetik: number }>, teks: string }}
 */
export function metronomBuat(bpm, { ketukan = 4 } = {}) {
  const b = cekAngka(bpm, 'BPM', 20, 300, { bulat: true });
  const k = cekAngka(ketukan, 'Ketukan per bar', 2, 8, { bulat: true });
  const intervalMs = Math.round(60000 / b);
  const labelSuku = b < 60 ? 'largo (sangat lambat)'
    : b < 76 ? 'adagio (lambat)'
    : b < 109 ? 'andante (sedang, santai)'
    : b < 121 ? 'moderato (sedang)'
    : b < 157 ? 'allegro (cepat)'
    : 'presto (sangat cepat)';
  const pola = Array.from({ length: k }, (_, i) => ({
    ketukan: i + 1,
    aksen: i === 0,
    bunyi: i === 0 ? 'DUM' : 'tak',
    waktuMs: i * intervalMs,
    waktuDetik: Number(((i * intervalMs) / 1000).toFixed(2)),
  }));
  const teks = `🥁 *Metronom ${b} BPM* — ${labelSuku} (${k}/4)\n` +
    `◉ 1 ketukan = ${intervalMs} ms (${(intervalMs / 1000).toFixed(2)} detik)\n` +
    `◉ Pola 1 bar: ${pola.map((p) => p.bunyi).join(' – ')} (aksen di hitungan 1)\n\n` +
    `Cara pakai:\n` +
    `◉ Set metronom/aplikasi klik ke ${b} BPM, ${k} ketukan per bar.\n` +
    `◉ Hitung mengikuti pola sampai stabil, baru mainkan lagu.\n` +
    `◉ Naikkan 5-10 BPM tiap kali pola terasa gampang.`;
  return { bpm: b, ketukan: k, intervalMs, labelSuku, pola, teks };
}

/**
 * Hitung BPM dari hasil tap manual (interval antar ketukan dalam ms).
 * @param {unknown} daftarMs array interval ms, 2-10 angka (50-10000 ms).
 * @returns {{ bpm: number, rataMs: number, jumlahInterval: number,
 *   deviasiPersen: number, stabil: boolean, teks: string }}
 */
export function tapTempoDaftar(daftarMs) {
  const arr = (Array.isArray(daftarMs) ? daftarMs : [daftarMs])
    .map((ms) => cekAngka(ms, 'Interval ketukan', 50, 10000));
  if (arr.length < 2 || arr.length > 10) {
    throw new Error('Tap tempo butuh 2-10 interval ketukan (ms) hasil tap manual.');
  }
  const rataMs = arr.reduce((t, ms) => t + ms, 0) / arr.length;
  const bpm = Number((60000 / rataMs).toFixed(1));
  const simpangan = Math.sqrt(arr.reduce((t, ms) => t + (ms - rataMs) ** 2, 0) / arr.length);
  const deviasiPersen = Number(((simpangan / rataMs) * 100).toFixed(1));
  const stabil = deviasiPersen <= 10;
  const teks = `🥁 Tap tempo: *${bpm} BPM* (rata-rata ${Math.round(rataMs)} ms per ketukan dari ${arr.length} interval)\n` +
    (stabil
      ? 'Ketukanmu stabil — pakai BPM ini di metronom.'
      : `Ketukan masih goyah (deviasi ${deviasiPersen}%) — tap ulang lebih konsisten.`);
  return { bpm, rataMs: Math.round(rataMs), jumlahInterval: arr.length, deviasiPersen, stabil, teks };
}

// --- #425 kamus chord gitar & piano dasar ---

/** Urutan senar gitar (E tinggi ditulis 'e'). */
export const CHORD_SENAR = ['E', 'A', 'D', 'G', 'B', 'e'];

/** Bank chord dasar: fret gitar (format x32010) + nada piano + tips. @type {Record<string, any>} */
export const CHORD_BANK = /** @type {Record<string, any>} */ ({
  C: {
    jenis: 'mayor', gitar: 'x32010', piano: ['C', 'E', 'G'],
    tips: 'Dasar semua chord — latih perpindahan C ↔ G ↔ Am.',
  },
  D: {
    jenis: 'mayor', gitar: 'xx0232', piano: ['D', 'F♯', 'A'],
    tips: 'Rapatkan tiga jari di senar 1-3 biar bunyinya tidak suram.',
  },
  E: {
    jenis: 'mayor', gitar: '022100', piano: ['E', 'G♯', 'B'],
    tips: 'Satu genggaman rapi — pintu masuk ke barre chord nanti.',
  },
  F: {
    jenis: 'mayor', gitar: '133211', piano: ['F', 'A', 'C'],
    tips: 'Barre di fret 1, paling menantang untuk pemula — latih pelan-pelan.',
  },
  G: {
    jenis: 'mayor', gitar: '320003', piano: ['G', 'B', 'D'],
    tips: 'Pakai jari tengah-manis-kelingking biar transisi ke C lancar.',
  },
  A: {
    jenis: 'mayor', gitar: 'x02220', piano: ['A', 'C♯', 'E'],
    tips: 'Tiga jari berdempet di senar 2-4, jaga senar 1 tetap bunyi.',
  },
  B: {
    jenis: 'mayor', gitar: 'x24442', piano: ['B', 'D♯', 'F♯'],
    tips: 'Barre di fret 2 + bentuk A — butuh ketekunan jari.',
  },
  Am: {
    jenis: 'minor', gitar: 'x02210', piano: ['A', 'C', 'E'],
    tips: 'Ambil bentuk C lalu geser telunjuk ke senar 2 — selesai.',
  },
  Dm: {
    jenis: 'minor', gitar: 'xx0231', piano: ['D', 'F', 'A'],
    tips: 'Versi minor dari D; bunyi lembut, cocok untuk lagu sendu.',
  },
  Em: {
    jenis: 'minor', gitar: '022000', piano: ['E', 'G', 'B'],
    tips: 'Chord paling gampang — cuma dua jari.',
  },
  Fmaj7: {
    jenis: 'mayor 7', gitar: 'xx3210', piano: ['F', 'A', 'C', 'E'],
    tips: 'Pengganti nyaman F untuk pemula, bunyi lebih lembut.',
  },
  G7: {
    jenis: 'dominan 7', gitar: '320001', piano: ['G', 'B', 'D', 'F'],
    tips: 'Bunyi "mau pulang" — sering dipakai untuk balik ke chord C.',
  },
});

/** Daftar nama chord yang tersedia. */
export const CHORD_DAFTAR = Object.keys(CHORD_BANK);

/** @param {unknown} chord @returns {string} */
function normChord(chord) {
  const c = String(chord ?? '').trim().replace(/\s+/g, '');
  if (!c) throw new Error('Nama chord wajib diisi, contoh C, Am, G7.');
  const kandidat = [c, c.charAt(0).toUpperCase() + c.slice(1), c.toUpperCase()];
  return kandidat.find((k) => Object.hasOwn(CHORD_BANK, k)) ?? c;
}

/**
 * Cari data chord di bank: fret gitar (format x32010), nada piano, dan tips.
 * @param {unknown} chord nama chord, contoh 'C', 'am', 'Fmaj7' (huruf bebas).
 * @returns {Record<string, any>} { chord, jenis, gitar: { fret, senar, namaSenar }, piano, tips }
 */
export function chordInfo(chord) {
  const kunci = normChord(chord);
  const data = CHORD_BANK[kunci];
  if (!data) throw new Error(`Chord "${chord}" belum ada di bank. Pilihan: ${CHORD_DAFTAR.join(', ')}.`);
  return {
    chord: kunci,
    jenis: data.jenis,
    gitar: { fret: data.gitar, senar: data.gitar.split(''), namaSenar: CHORD_SENAR },
    piano: data.piano,
    tips: data.tips,
  };
}

/**
 * Format data chord jadi teks siap kirim (bisa nama chord atau hasil chordInfo).
 * @param {unknown} chord nama chord (string) atau hasil chordInfo().
 * @returns {string} teks chord.
 */
export function formatChord(chord) {
  const data = typeof chord === 'string' ? chordInfo(chord) : /** @type {Record<string, any>} */ (chord);
  if (!data || !data.gitar || !data.gitar.fret) {
    throw new Error('Data chord tidak dikenal — pakai nama chord (mis. "C") atau hasil chordInfo().');
  }
  const detail = data.gitar.senar.map((f, i) => `${data.gitar.namaSenar[i]} ${f}`).join(' · ');
  return `🎸 *${data.chord} (${data.jenis})*\n` +
    `◉ Gitar : ${data.gitar.fret}  (${detail})\n` +
    `◉ Piano : ${data.piano.join(' – ')}\n` +
    `◉ Tips  : ${data.tips}`;
}

// --- #426 generator hashtag & bio medsos ---

/** Platform yang didukung. */
export const HASHTAG_PLATFORM = ['instagram', 'tiktok', 'twitter', 'facebook', 'youtube'];

/** Bank hashtag umum per platform (besar = volume tinggi, meneng = sedang). @type {Record<string, any>} */
export const HASHTAG_BANK = /** @type {Record<string, any>} */ ({
  instagram: {
    besar: ['explore', 'indonesia', 'viral', 'instadaily', 'reels'],
    meneng: ['exploremore', 'kontenkreator', 'inspirasiharian', 'dailypost'],
  },
  tiktok: {
    besar: ['fyp', 'foryoupage', 'viral', 'fypindonesia'],
    meneng: ['tiktokindonesia', 'racuntiktok', 'kontenkreator'],
  },
  twitter: {
    besar: ['indonesia', 'viral', 'trending'],
    meneng: ['tlindonesia', 'opiniindonesia', 'threadmenarik'],
  },
  facebook: {
    besar: ['indonesia', 'viralindonesia', 'beritaviral'],
    meneng: ['komunitasindonesia', 'ceritahariini'],
  },
  youtube: {
    besar: ['shorts', 'viral', 'trending'],
    meneng: ['youtubeshortsindonesia', 'kontenkreator', 'kreasivideo'],
  },
});

/**
 * Susun hashtag untuk unggahan: dari topik + bank umum per platform,
 * terurut besar → meneng → niche (dari topik).
 * @param {unknown} topik topik/kata kunci konten (wajib, maks 60).
 * @param {{ platform?: string, jumlah?: number }} [opts] jumlah 3-30 (bawaan 12).
 * @returns {Record<string, any>} { topik, platform, jumlah, dibuat, daftar, besar, meneng, niche, teks }
 */
export function hashtagBuat(topik, { platform = 'instagram', jumlah = 12 } = {}) {
  const t = cekTeks(topik, { nama: 'Topik', wajib: true, maks: 60 });
  const p = String(platform ?? 'instagram').trim().toLowerCase();
  if (!HASHTAG_BANK[p]) {
    throw new Error(`Platform "${platform}" tidak dikenal. Pilihan: ${HASHTAG_PLATFORM.join(', ')}.`);
  }
  const n = cekAngka(jumlah, 'Jumlah hashtag', 3, 30, { bulat: true });
  const slug = t.toLowerCase().replace(/[^a-z0-9]+/g, '');
  const niche = [`#${slug}`, `#${slug}indonesia`, `#info${slug}`, `#${slug}harian`]
    .filter((h) => h !== '#')
    .filter((h, i, arr) => arr.indexOf(h) === i);
  const besar = HASHTAG_BANK[p].besar.map((h) => `#${h}`);
  const meneng = HASHTAG_BANK[p].meneng.map((h) => `#${h}`);
  const daftar = [...besar, ...meneng, ...niche].filter((h, i, arr) => arr.indexOf(h) === i).slice(0, n);
  const dalam = new Set(daftar);
  return {
    topik: t,
    platform: p,
    jumlah: n,
    dibuat: daftar.length,
    daftar,
    besar: besar.filter((h) => dalam.has(h)),
    meneng: meneng.filter((h) => dalam.has(h)),
    niche: niche.filter((h) => dalam.has(h)),
    teks: `#️⃣ *Hashtag ${t}* — ${p}\n\n${daftar.join(' ')}\n\n` +
      `_Pakai 5-10 per unggahan: campur hashtag besar & niche biar tidak dianggap spam._`,
  };
}

/**
 * Buat 2 varian bio medsos (singkat & ramah) dari nama + minat.
 * @param {{ nama?: unknown, minat?: unknown, platform?: unknown }} [opts]
 * @returns {Record<string, any>} { nama, minat, platform, varian: [{ gaya, teks }], teks }
 */
export function bioMedsosBuat({ nama, minat, platform = 'instagram' } = {}) {
  const n = cekTeks(nama, { nama: 'Nama', wajib: true, maks: 40 });
  const m = cekTeks(minat, { nama: 'Minat', wajib: true, maks: 100 });
  const p = String(platform ?? 'instagram').trim().toLowerCase();
  if (!HASHTAG_BANK[p]) {
    throw new Error(`Platform "${platform}" tidak dikenal. Pilihan: ${HASHTAG_PLATFORM.join(', ')}.`);
  }
  const varian = [
    { gaya: 'singkat', teks: `${n} ✦ ${m}` },
    { gaya: 'ramah', teks: `Hai, aku ${n} 👋\nSuka ${m}.\nDM terbuka untuk kolab & ngobrol.` },
  ];
  return {
    nama: n,
    minat: m,
    platform: p,
    varian,
    teks: `👤 *Bio ${p} untuk ${n}*\n\n` +
      `Varian 1 (singkat):\n${varian[0].teks}\n\nVarian 2 (ramah):\n${varian[1].teks}\n\n` +
      `_Bio Instagram maksimal 150 karakter — varian 1 aman, varian 2 perlu diringkas bila nama panjang._`,
  };
}

// --- #427 perencana thread/carousel konten ---

/** Pool template slide per gaya ({topik} diganti saat dipakai). @type {Record<string, any>} */
const CAROUSEL_POOL = {
  edukasi: [
    { judul: 'Kenapa {topik} penting?', isi: ['Buka dengan pertanyaan atau fakta mengejutkan', 'Singgung masalah yang dirasakan pembaca', 'Janjikan solusinya di slide berikutnya'] },
    { judul: 'Apa itu {topik}?', isi: ['Jelaskan definisi dengan bahasa sederhana', 'Beri analogi yang dekat dengan keseharian'] },
    { judul: 'Langkah awal mulai {topik}', isi: ['Uraikan 2-3 langkah pertama secara konkret', 'Satu langkah = satu baris biar gampang dibaca'] },
    { judul: 'Kesalahan umum soal {topik}', isi: ['Sebut 2-3 kesalahan yang sering terjadi', 'Tambahkan cara menghindarinya'] },
    { judul: 'Alat & sumber belajar {topik}', isi: ['Rekomendasikan alat/aplikasi yang dipakai sendiri', 'Sebutkan yang gratis dulu'] },
    { judul: 'Ringkasan {topik}', isi: ['Rangkum poin terpenting jadi 3 baris', 'Tutup janji di slide 1: sudah terjawab'] },
  ],
  promosi: [
    { judul: 'Pernah kesulitan soal {topik}?', isi: ['Ceritakan masalah yang dialami calon pembeli', 'Tekankan waktu/biaya yang terbuang'] },
    { judul: 'Kenalkan solusi untuk {topik}', isi: ['Perkenalkan produk/layanan dalam 1 kalimat', 'Tunjukkan foto hasil nyata'] },
    { judul: '3 keunggulan yang bikin beda', isi: ['Keunggulan 1 + bukti singkat', 'Keunggulan 2 + bukti singkat', 'Keunggulan 3 + bukti singkat'] },
    { judul: 'Apa kata pelanggan?', isi: ['Kutipan singkat testimoni', 'Sebutkan jumlah pelanggan yang sudah terbantu'] },
    { judul: 'Penawaran khusus hari ini', isi: ['Sebutkan harga normal vs harga promo', 'Beri batas waktu/promo terbatas'] },
    { judul: 'Cara pesan {topik}', isi: ['Langkah pesan dalam 3 langkah singkat', 'Kontak yang bisa dihubungi'] },
  ],
};

/** Slide CTA penutup per gaya. @type {Record<string, any>} */
const CAROUSEL_CTA = {
  edukasi: {
    judul: 'Simpan & bagikan',
    isi: ['Simpan post ini biar gampang dicari lagi', 'Bagikan ke satu teman yang paling butuh', 'Follow untuk lanjutan serinya'],
  },
  promosi: {
    judul: 'Pesan sekarang',
    isi: ['DM kata "MINAT" untuk order', 'Tanya-tanya dulu juga boleh, gratis', 'Slide sebelumnya: harga & promo hari ini'],
  },
};

/**
 * Susun outline carousel/thread: judul + bullet isi per slide + CTA penutup.
 * @param {{ topik?: unknown, jumlahSlide?: number, gaya?: string }} [opts]
 *   jumlahSlide 3-10 (bawaan 5), gaya 'edukasi' | 'promosi'.
 * @returns {Record<string, any>} { topik, gaya, jumlahSlide, slide: [{ no, judul, isi }], teks }
 */
export function carouselRencana({ topik, jumlahSlide = 5, gaya = 'edukasi' } = {}) {
  const t = cekTeks(topik, { nama: 'Topik', wajib: true, maks: 80 });
  const g = String(gaya ?? 'edukasi').trim().toLowerCase();
  if (!CAROUSEL_POOL[g]) throw new Error(`Gaya "${gaya}" tidak dikenal. Pilihan: edukasi, promosi.`);
  const n = cekAngka(jumlahSlide, 'Jumlah slide', 3, 10, { bulat: true });
  const pool = CAROUSEL_POOL[g];
  const ganti = (s) => s.replaceAll('{topik}', t);
  /** @type {Array<{ no: number, judul: string, isi: string[] }>} */
  const slide = [];
  slide.push({ no: 1, judul: ganti(pool[0].judul), isi: pool[0].isi.map(ganti) });
  for (let i = 0; i < n - 2; i++) {
    const tpl = pool[1 + (i % (pool.length - 1))];
    slide.push({ no: slide.length + 1, judul: ganti(tpl.judul), isi: tpl.isi.map(ganti) });
  }
  const cta = CAROUSEL_CTA[g];
  slide.push({ no: n, judul: cta.judul, isi: [...cta.isi] });
  const teks = `📑 *Rencana carousel: ${t}*\nGaya ${g} • ${n} slide\n\n` +
    slide.map((s) => `*Slide ${s.no} — ${s.judul}*\n${s.isi.map((b) => `◉ ${b}`).join('\n')}`).join('\n\n') +
    `\n\n_Tulis maks 20 kata per slide; slide 1 harus bikin orang berhenti scroll._`;
  return { topik: t, gaya: g, jumlahSlide: n, slide, teks };
}

// --- #428 foto polaroid & grid estetik ---

/** Dimensi polaroid. */
export const POLAROID_LEBAR = 864;
export const POLAROID_TINGGI = 1022;
export const POLAROID_FOTO = 800;

/** Ukuran sel grid estetik. */
export const GRID_SEL = 540;

/**
 * Bungkus foto jadi polaroid: bingkai putih + area caption di bawah.
 * @param {Buffer | Uint8Array} buffer foto sumber.
 * @param {{ caption?: string }} [opts] caption maks 100 karakter (3 baris).
 * @returns {Promise<HasilGambar>} PNG polaroid 864x1022.
 */
export async function polaroidBuat(buffer, { caption = '' } = {}) {
  const b = cekBuffer(buffer);
  const cap = cekTeks(caption, { nama: 'Caption', wajib: false, maks: 100 });
  const foto = await sharp(b)
    .resize({ width: POLAROID_FOTO, height: POLAROID_FOTO, fit: 'cover', position: 'centre' })
    .png()
    .toBuffer();
  const baris = wrapTeks(cap, 34).slice(0, 3);
  const el = baris.map((line, i) =>
    `<text x="432" y="${832 + 62 + i * 48}" text-anchor="middle" font-family="sans-serif" font-size="38" fill="#334155">${escapeXml(line)}</text>`);
  const svg = Buffer.from(
    `<svg width="${POLAROID_LEBAR}" height="${POLAROID_TINGGI}" xmlns="http://www.w3.org/2000/svg">${el.join('')}</svg>`,
  );
  const bufferHasil = await sharp({ create: { width: POLAROID_LEBAR, height: POLAROID_TINGGI, channels: 3, background: '#ffffff' } })
    .composite([{ input: foto, left: 32, top: 32 }, { input: svg, left: 0, top: 0 }])
    .png()
    .toBuffer();
  return {
    buffer: bufferHasil,
    info: { caption: cap, barisCaption: baris.length, lebar: POLAROID_LEBAR, tinggi: POLAROID_TINGGI },
    teks: `📸 *Polaroid ${POLAROID_LEBAR}x${POLAROID_TINGGI} siap*` +
      (baris.length ? ` dengan caption ${baris.length} baris.` : '.'),
  };
}

/**
 * Susun 4-6 foto jadi grid estetik rapat (2x2 / 2x3 / 3x2), sel 540px.
 * Sel kosong diisi warna gelap.
 * @param {unknown} daftarBuffer array buffer foto (4-6).
 * @param {{ kolom?: number }} [opts] kolom 2-3 (bawaan 2).
 * @returns {Promise<HasilGambar>} PNG grid.
 */
export async function gridEstetik(daftarBuffer, { kolom = 2 } = {}) {
  const daftar = (Array.isArray(daftarBuffer) ? daftarBuffer : [daftarBuffer]).map((b) => cekBuffer(b, 'Foto grid'));
  if (daftar.length < 4 || daftar.length > 6) throw new Error('Grid estetik butuh 4-6 foto.');
  const k = cekAngka(kolom, 'Kolom', 2, 3, { bulat: true });
  const rows = Math.ceil(daftar.length / k);
  const lebar = k * GRID_SEL;
  const tinggi = rows * GRID_SEL;
  const komposit = [];
  for (let i = 0; i < daftar.length; i++) {
    const sel = await sharp(daftar[i])
      .resize({ width: GRID_SEL, height: GRID_SEL, fit: 'cover', position: 'centre' })
      .png()
      .toBuffer();
    komposit.push({ input: sel, left: (i % k) * GRID_SEL, top: Math.floor(i / k) * GRID_SEL });
  }
  const bufferHasil = await sharp({ create: { width: lebar, height: tinggi, channels: 3, background: '#111827' } })
    .composite(komposit)
    .png()
    .toBuffer();
  return {
    buffer: bufferHasil,
    info: { jumlahFoto: daftar.length, kolom: k, baris: rows, lebar, tinggi },
    teks: `🖼️ *Grid estetik ${k}x${rows}* — ${daftar.length} foto rapat ${lebar}x${tinggi} px.`,
  };
}

// --- #429 template komik panel ---

/** Batas jumlah panel. */
export const KOMIK_MIN = 3;
export const KOMIK_MAX = 4;
export const KOMIK_PANEL_TINGGI = 300;

/**
 * Susun strip komik 3-4 panel: header judul + panel berbingkai hitam.
 * @param {unknown} daftarBuffer array buffer foto (3-4).
 * @param {{ judul?: string }} [opts] judul strip (maks 60).
 * @returns {Promise<HasilGambar>} PNG strip komik 1080 lebar.
 */
export async function komikPanel(daftarBuffer, { judul = '' } = {}) {
  const daftar = (Array.isArray(daftarBuffer) ? daftarBuffer : [daftarBuffer]).map((b) => cekBuffer(b, 'Foto panel'));
  if (daftar.length < KOMIK_MIN || daftar.length > KOMIK_MAX) {
    throw new Error(`Panel komik butuh ${KOMIK_MIN}-${KOMIK_MAX} foto.`);
  }
  const judulTeks = cekTeks(judul, { nama: 'Judul', wajib: false, maks: 60 });
  const MARGIN = 28;
  const BORDER = 6;
  const GAP = 18;
  const lebar = 1080;
  const panelW = lebar - MARGIN * 2;
  const headerH = judulTeks ? 150 : 36;
  const tinggi = headerH + daftar.length * KOMIK_PANEL_TINGGI + (daftar.length - 1) * GAP + 28;
  const bingkai = await sharp({ create: { width: panelW, height: KOMIK_PANEL_TINGGI, channels: 3, background: '#000000' } })
    .png()
    .toBuffer();
  const komposit = [];
  for (let i = 0; i < daftar.length; i++) {
    const top = headerH + i * (KOMIK_PANEL_TINGGI + GAP);
    komposit.push({ input: bingkai, left: MARGIN, top });
    const isi = await sharp(daftar[i])
      .resize({ width: panelW - BORDER * 2, height: KOMIK_PANEL_TINGGI - BORDER * 2, fit: 'cover', position: 'centre' })
      .png()
      .toBuffer();
    komposit.push({ input: isi, left: MARGIN + BORDER, top: top + BORDER });
  }
  const barisJudul = judulTeks ? wrapTeks(judulTeks, 30).slice(0, 2) : [];
  const el = barisJudul.map((line, i) =>
    `<text x="${lebar / 2}" y="${90 + i * 56}" text-anchor="middle" font-family="sans-serif" font-size="56" font-weight="bold" fill="#111827">${escapeXml(line)}</text>`);
  const svg = Buffer.from(`<svg width="${lebar}" height="${tinggi}" xmlns="http://www.w3.org/2000/svg">${el.join('')}</svg>`);
  const bufferHasil = await sharp({ create: { width: lebar, height: tinggi, channels: 3, background: '#ffffff' } })
    .composite([...komposit, { input: svg, left: 0, top: 0 }])
    .png()
    .toBuffer();
  return {
    buffer: bufferHasil,
    info: { judul: judulTeks, panel: daftar.length, lebar, tinggi },
    teks: `💬 *Strip komik ${daftar.length} panel*${judulTeks ? ` berjudul "${judulTeks}"` : ''} (${lebar}x${tinggi} px).`,
  };
}

// --- #430 cover e-book/modul ---

/** Dimensi cover. */
export const COVER_LEBAR = 1200;
export const COVER_TINGGI = 1600;

/**
 * Buat cover e-book/modul 1200x1600: foto + overlay warna + judul & penulis.
 * @param {Buffer | Uint8Array} buffer foto sumber.
 * @param {{ judul?: unknown, penulis?: unknown, warna?: string }} [opts]
 *   judul wajib (maks 80), penulis opsional (maks 60), warna hex overlay.
 * @returns {Promise<HasilGambar>} PNG cover.
 */
export async function coverEbookBuat(buffer, { judul, penulis = '', warna = '#0f172a' } = {}) {
  const b = cekBuffer(buffer);
  const j = cekTeks(judul, { nama: 'Judul', wajib: true, maks: 80 });
  const p = cekTeks(penulis, { nama: 'Penulis', wajib: false, maks: 60 });
  const w = cekHex(warna, 'Warna', '#0f172a');
  const foto = await sharp(b)
    .resize({ width: COVER_LEBAR, height: COVER_TINGGI, fit: 'cover', position: 'centre' })
    .png()
    .toBuffer();
  let barisJudul = wrapTeks(j, 16);
  if (barisJudul.length > 5) barisJudul = barisJudul.slice(0, 5).map((s, i) => (i === 4 ? s + '…' : s));
  const el = [
    `<rect width="${COVER_LEBAR}" height="${COVER_TINGGI}" fill="${w}" fill-opacity="0.62"/>`,
    `<rect x="90" y="228" width="150" height="12" fill="#ffffff" fill-opacity="0.9"/>`,
    ...barisJudul.map((line, i) =>
      `<text x="90" y="${360 + i * 112}" font-family="sans-serif" font-size="92" font-weight="bold" fill="#ffffff">${escapeXml(line)}</text>`),
  ];
  if (p) el.push(`<text x="90" y="${COVER_TINGGI - 110}" font-family="sans-serif" font-size="48" fill="#ffffff" fill-opacity="0.92">oleh ${escapeXml(p)}</text>`);
  const svg = Buffer.from(`<svg width="${COVER_LEBAR}" height="${COVER_TINGGI}" xmlns="http://www.w3.org/2000/svg">${el.join('')}</svg>`);
  const bufferHasil = await sharp(foto).composite([{ input: svg, left: 0, top: 0 }]).png().toBuffer();
  return {
    buffer: bufferHasil,
    info: { judul: j, penulis: p, warna: w, barisJudul: barisJudul.length, lebar: COVER_LEBAR, tinggi: COVER_TINGGI },
    teks: `📕 *Cover ${COVER_LEBAR}x${COVER_TINGGI} siap* — judul ${barisJudul.length} baris${p ? `, penulis ${p}` : ''}.`,
  };
}

// --- #431 gambar ke outline/siluet ---

/**
 * Ubah foto jadi siluet hitam-putih: grayscale → threshold → negate
 * (bagian terang foto asli jadi hitam, bagian gelap jadi putih).
 * @param {Buffer | Uint8Array} buffer gambar sumber.
 * @param {{ ambang?: number }} [opts] ambang threshold 1-255 (bawaan 128).
 * @returns {Promise<HasilGambar>} PNG siluet (1 kanal).
 */
export async function siluetBuat(buffer, { ambang = 128 } = {}) {
  const b = cekBuffer(buffer);
  const a = cekAngka(ambang, 'Ambang', 1, 255, { bulat: true });
  const bufferHasil = await sharp(b)
    .grayscale()
    .threshold(a)
    .negate({ alpha: false })
    .removeAlpha()
    .toColourspace('b-w')
    .png()
    .toBuffer();
  const meta = await sharp(bufferHasil).metadata();
  return {
    buffer: bufferHasil,
    info: { ambang: a, lebar: meta.width ?? 0, tinggi: meta.height ?? 0, kanal: meta.channels ?? 1 },
    teks: `👤 *Siluet hitam-putih siap* (ambang ${a}) — bagian terang foto asli jadi hitam, gelap jadi putih.`,
  };
}

// --- #432 kalender foto bulanan ---

/** Nama bulan Indonesia. */
export const NAMA_BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];

/** Singkatan hari, pekan dimulai Senin. */
export const NAMA_HARI = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'];

/** Dimensi kalender. */
export const KALENDER_LEBAR = 1080;
export const KALENDER_TINGGI = 1350;
export const KALENDER_FOTO_TINGGI = 400;

/**
 * SVG kalender bulan: judul, nama hari, dan grid tanggal (awal pekan Senin);
 * tanggal beracara digambar lingkaran merah.
 * @param {number} bulan 1-12 @param {number} tahun
 * @param {number} offset sel kosong sebelum tanggal 1
 * @param {number} jumlahHari @param {number} pekan jumlah baris pekan
 * @param {Map<number, string[]>} acaraMap tanggal → daftar nama acara
 * @returns {string}
 */
function svgKalenderBulan(bulan, tahun, offset, jumlahHari, pekan, acaraMap) {
  const colW = KALENDER_LEBAR / 7;
  const gridTop = 590;
  const rowH = Math.floor((KALENDER_TINGGI - gridTop - 40) / pekan);
  const el = [
    `<text x="48" y="478" font-family="sans-serif" font-size="56" font-weight="bold" fill="#111827">${escapeXml(NAMA_BULAN[bulan - 1])} ${tahun}</text>`,
    `<text x="1032" y="474" text-anchor="end" font-family="sans-serif" font-size="30" fill="#6b7280">${jumlahHari} hari</text>`,
  ];
  NAMA_HARI.forEach((h, i) => {
    el.push(`<text x="${(i * colW + colW / 2).toFixed(1)}" y="566" text-anchor="middle" font-family="sans-serif" font-size="30" font-weight="bold" fill="${i >= 5 ? '#dc2626' : '#6b7280'}">${h}</text>`);
  });
  for (let d = 1; d <= jumlahHari; d++) {
    const idx = offset + d - 1;
    const cx = Number(((idx % 7) * colW + colW / 2).toFixed(1));
    const cy = gridTop + Math.floor(idx / 7) * rowH + rowH / 2;
    if (acaraMap.has(d)) {
      el.push(`<circle cx="${cx}" cy="${cy.toFixed(1)}" r="${(Math.min(rowH, colW) / 2 - 10).toFixed(1)}" fill="#dc2626"/>`);
      el.push(`<text x="${cx}" y="${(cy + 15).toFixed(1)}" text-anchor="middle" font-family="sans-serif" font-size="42" font-weight="bold" fill="#ffffff">${d}</text>`);
    } else {
      el.push(`<text x="${cx}" y="${(cy + 15).toFixed(1)}" text-anchor="middle" font-family="sans-serif" font-size="42" fill="#111827">${d}</text>`);
    }
  }
  return `<svg width="${KALENDER_LEBAR}" height="${KALENDER_TINGGI}" xmlns="http://www.w3.org/2000/svg">${el.join('')}</svg>`;
}

/**
 * Kalender foto bulanan 1080x1350: foto di atas + grid tanggal (Senin awal
 * pekan), tanggal beracara ditandai lingkaran merah. Return PNG + teks acara.
 * @param {Buffer | Uint8Array} buffer foto sumber.
 * @param {{ bulan?: unknown, tahun?: unknown, acara?: Array<Record<string, any>> | null }} [opts]
 *   bulan 1-12, tahun 1980-2100, acara [{ tanggal, nama }].
 * @returns {Promise<HasilGambar>} PNG kalender + teks daftar acara.
 */
export async function kalenderFotoBuat(buffer, { bulan, tahun, acara = null } = {}) {
  const b = cekBuffer(buffer);
  const bln = cekAngka(bulan, 'Bulan', 1, 12, { bulat: true });
  const thn = cekAngka(tahun, 'Tahun', 1980, 2100, { bulat: true });
  const jumlahHari = new Date(thn, bln, 0).getDate();
  const offset = (new Date(thn, bln - 1, 1).getDay() + 6) % 7;
  const pekan = Math.ceil((offset + jumlahHari) / 7);
  /** @type {Array<{ tanggal: number, nama: string }>} */
  const daftarAcara = Array.isArray(acara)
    ? acara.map((a) => ({
        tanggal: cekAngka(a?.tanggal, 'Tanggal acara', 1, jumlahHari, { bulat: true }),
        nama: cekTeks(a?.nama, { nama: 'Nama acara', wajib: true, maks: 40 }),
      }))
    : [];
  const acaraMap = new Map();
  for (const a of daftarAcara) {
    const isi = acaraMap.get(a.tanggal) ?? [];
    isi.push(a.nama);
    acaraMap.set(a.tanggal, isi);
  }
  const foto = await sharp(b)
    .resize({ width: KALENDER_LEBAR, height: KALENDER_FOTO_TINGGI, fit: 'cover', position: 'centre' })
    .png()
    .toBuffer();
  const svg = Buffer.from(svgKalenderBulan(bln, thn, offset, jumlahHari, pekan, acaraMap));
  const bufferHasil = await sharp({ create: { width: KALENDER_LEBAR, height: KALENDER_TINGGI, channels: 3, background: '#ffffff' } })
    .composite([{ input: foto, left: 0, top: 0 }, { input: svg, left: 0, top: 0 }])
    .png()
    .toBuffer();
  const namaBulan = NAMA_BULAN[bln - 1];
  const barisAcara = daftarAcara.length
    ? daftarAcara.map((a) => `◉ ${a.tanggal} ${namaBulan} — ${a.nama}`).join('\n')
    : 'Tidak ada acara yang ditandai.';
  return {
    buffer: bufferHasil,
    info: {
      bulan: bln,
      tahun: thn,
      namaBulan,
      jumlahHari,
      jumlahPekan: pekan,
      jumlahAcara: daftarAcara.length,
      lebar: KALENDER_LEBAR,
      tinggi: KALENDER_TINGGI,
    },
    teks: `🗓️ *Kalender ${namaBulan} ${thn}*\n` +
      `${jumlahHari} hari • ${pekan} pekan • pekan mulai Senin\n\nAcara tertandai (lingkaran merah):\n${barisAcara}`,
  };
}

// --- #433 kartu ucapan animasi GIF (generator ffmpeg) ---

/**
 * Generator perintah ffmpeg kartu ucapan GIF dari frame foto: frame
 * digabung (concat), teks drawtext di bawah, lalu palette GIF.
 * @param {unknown} daftarPath path foto frame (2-30).
 * @param {{ teks?: string, fps?: number, lebar?: number, keluaran?: string }} [opts]
 *   teks kartu (bawaan 'Selamat Ulang Tahun'), fps 0.5-12 (bawaan 2).
 * @returns {HasilPerintah} perintah ffmpeg + penjelasan.
 */
export function kartuGifPerintah(daftarPath, { teks = 'Selamat Ulang Tahun', fps = 2, lebar = 540, keluaran = 'kartu.gif' } = {}) {
  const paths = (Array.isArray(daftarPath) ? daftarPath : [daftarPath]).map((p) => cekPath(p, 'Path frame'));
  if (paths.length < 2) throw new Error('Kartu GIF butuh minimal 2 frame foto.');
  if (paths.length > 30) throw new Error('Kartu GIF maksimal 30 frame foto.');
  const f = cekAngka(fps, 'FPS', 0.5, 12);
  const l = cekAngka(lebar, 'Lebar', 160, 1080, { bulat: true });
  const out = cekPath(keluaran, 'Nama file keluaran');
  const teksGif = cekTeksDrawtext(teks, 'Teks kartu', 60);
  const durasi = Number((1 / f).toFixed(3));
  const inputs = paths.map((p) => `-loop 1 -t ${durasi} -i "${p}"`).join(' \\\n  ');
  const filter = paths.map((p, i) =>
    `[${i}:v]scale=${l}:${l}:force_original_aspect_ratio=increase,crop=${l}:${l},setsar=1,fps=${f}[v${i}]`);
  filter.push(`${paths.map((p, i) => `[v${i}]`).join('')}concat=n=${paths.length}:v=1:a=0[kat]`);
  filter.push(`[kat]drawtext=text='${teksGif}':fontcolor=white:fontsize=${Math.round(l / 12)}:` +
    `borderw=3:bordercolor=black:x=(w-tw)/2:y=h-th-40[dt]`);
  filter.push('[dt]split[a][b];[a]palettegen=max_colors=128[p];[b][p]paletteuse=1[out]');
  const perintah = `ffmpeg -y \\\n  ${inputs} \\\n  -filter_complex "${filter.join(';')}" \\\n` +
    `  -map "[out]" -loop 0 \\\n  "${out}"`;
  const teksJelas = `🎊 *Generator kartu GIF* (${paths.length} frame, ${f} fps)\n\n` +
    `Jalankan di mesin yang punya ffmpeg:\n\n${perintah}\n\n` +
    `◉ Tiap frame tampil ${durasi} detik, GIF berulang terus (-loop 0).\n` +
    `◉ Hasil: ${out}. WhatsApp menampilkan GIF sebagai video bergerak — kirim dengan caption kartu.`;
  return { perintah, teks: teksJelas };
}

// --- #434 katalog stiker milik sendiri ---

/** Batas & layout katalog. */
export const STIKER_MIN = 3;
export const STIKER_MAX = 15;
export const STIKER_KOLOM = 3;
export const STIKER_SEL = 340;

/**
 * Susun lembar katalog stiker milik sendiri: grid 3 kolom bernomor + judul.
 * @param {unknown} daftarBuffer array buffer stiker (3-15).
 * @param {{ judul?: string }} [opts] judul katalog (bawaan 'Stiker Saya').
 * @returns {Promise<HasilGambar>} PNG katalog.
 */
export async function katalogStikerBuat(daftarBuffer, { judul = 'Stiker Saya' } = {}) {
  const daftar = (Array.isArray(daftarBuffer) ? daftarBuffer : [daftarBuffer]).map((b) => cekBuffer(b, 'Stiker'));
  if (daftar.length < STIKER_MIN || daftar.length > STIKER_MAX) {
    throw new Error(`Katalog stiker butuh ${STIKER_MIN}-${STIKER_MAX} stiker.`);
  }
  const j = cekTeks(judul, { nama: 'Judul katalog', wajib: false, maks: 40 }) || 'Stiker Saya';
  const MARGIN = 30;
  const GAP_X = 24;
  const GAP_Y = 24;
  const NOMOR_H = 56;
  const HEADER = 140;
  const ROW_PITCH = STIKER_SEL + NOMOR_H + GAP_Y;
  const rows = Math.ceil(daftar.length / STIKER_KOLOM);
  const lebar = MARGIN + STIKER_KOLOM * STIKER_SEL + (STIKER_KOLOM - 1) * GAP_X + MARGIN;
  const tinggi = HEADER + rows * (STIKER_SEL + NOMOR_H) + (rows - 1) * GAP_Y + 40;
  const komposit = [];
  for (let i = 0; i < daftar.length; i++) {
    const left = MARGIN + (i % STIKER_KOLOM) * (STIKER_SEL + GAP_X);
    const top = HEADER + Math.floor(i / STIKER_KOLOM) * ROW_PITCH;
    const isi = await sharp(daftar[i])
      .resize({ width: STIKER_SEL, height: STIKER_SEL, fit: 'contain', background: { r: 255, g: 255, b: 255, alpha: 0 } })
      .png()
      .toBuffer();
    komposit.push({ input: isi, left, top });
  }
  const el = [
    `<text x="${MARGIN}" y="98" font-family="sans-serif" font-size="54" font-weight="bold" fill="#111827">${escapeXml(j)}</text>`,
    `<text x="${lebar - MARGIN}" y="94" text-anchor="end" font-family="sans-serif" font-size="30" fill="#6b7280">${daftar.length} stiker</text>`,
  ];
  for (let i = 0; i < daftar.length; i++) {
    const cx = MARGIN + (i % STIKER_KOLOM) * (STIKER_SEL + GAP_X) + STIKER_SEL / 2;
    const y = HEADER + Math.floor(i / STIKER_KOLOM) * ROW_PITCH + STIKER_SEL + 44;
    el.push(`<text x="${cx}" y="${y}" text-anchor="middle" font-family="sans-serif" font-size="36" font-weight="bold" fill="#334155">${i + 1}</text>`);
  }
  const svg = Buffer.from(`<svg width="${lebar}" height="${tinggi}" xmlns="http://www.w3.org/2000/svg">${el.join('')}</svg>`);
  const bufferHasil = await sharp({ create: { width: lebar, height: tinggi, channels: 3, background: '#ffffff' } })
    .composite([...komposit, { input: svg, left: 0, top: 0 }])
    .png()
    .toBuffer();
  return {
    buffer: bufferHasil,
    info: { judul: j, jumlah: daftar.length, kolom: STIKER_KOLOM, baris: rows, lebar, tinggi },
    teks: `🏷️ *Katalog "${j}"* — ${daftar.length} stiker bernomor (${STIKER_KOLOM} kolom × ${rows} baris).`,
  };
}

// --- #435 generator ucapan hari besar ---

/** Bank ucapan hari besar (formal & santai). @type {Record<string, any>} */
export const UCAPAN_BANK = /** @type {Record<string, any>} */ ({
  'idul-fitri': {
    nama: 'Idul Fitri',
    formal: 'Selamat Hari Raya Idul Fitri. Mohon maaf lahir dan batin; semoga ibadah dan silaturahmi kita diterima.',
    santai: 'Minal aidin wal faizin! Maaf-maafan ya, saltab yuk! 🤝',
  },
  'idul-adha': {
    nama: 'Idul Adha',
    formal: 'Selamat Hari Raya Idul Adha. Semoga semangat berkorban dan berbagi membawa keberkahan bagi kita semua.',
    santai: 'Selamat kurban! Dagingnya sudah dibagiin belum? 😄',
  },
  'kemerdekaan-ri': {
    nama: 'Kemerdekaan RI',
    formal: 'Dirgahayu Republik Indonesia! Semoga semangat para pahlawan terus menginspirasi kita.',
    santai: 'MERDEKA! 🇮🇩 Jangan lupa upacara, terus lomba-lombanya seru-seruin ya!',
  },
  'tahun-baru': {
    nama: 'Tahun Baru',
    formal: 'Selamat Tahun Baru. Semoga tahun yang baru membawa kesehatan, rezeki, dan kesempatan baik.',
    santai: 'Selamat tahun baru! 🎉 Resolusi tahun lalu yang belum jalan, geser aja ke tahun ini.',
  },
  'natal': {
    nama: 'Natal',
    formal: 'Selamat Hari Natal. Semoga kedamaian dan kebahagiaan menyertai Anda sekeluarga.',
    santai: 'Merry Christmas! 🎄 Jangan lupa bagi-bagi kue nastar ya!',
  },
  'imlek': {
    nama: 'Imlek',
    formal: 'Selamat Tahun Baru Imlek. Semoga membawa keberuntungan, kesehatan, dan keharmonisan keluarga.',
    santai: 'Gong Xi Fa Cai! 🧧 Angpao jangan lupa, ya!',
  },
  'nyepi': {
    nama: 'Nyepi',
    formal: 'Selamat Hari Raya Nyepi, Tahun Baru Saka. Semoga hari keheningan memberi ketenangan batin.',
    santai: 'Selamat Nyepi! Nikmati hari sepi — internet pun ikut menenangkan diri. 🌚',
  },
  'waisak': {
    nama: 'Waisak',
    formal: 'Selamat Hari Raya Waisak. Semoga kita dapat meneladani ajaran kebajikan, kasih sayang, dan kedamaian.',
    santai: 'Selamat Waisak! 🪷 Semoga hati makin tenang dan lapang.',
  },
  'hari-guru': {
    nama: 'Hari Guru Nasional',
    formal: 'Selamat Hari Guru Nasional. Terima kasih atas dedikasi dan bimbingan para guru demi generasi penerus.',
    santai: 'Selamat hari guru! Terima kasih sabarnya mengajar kami, guru paling kece! 🍎',
  },
  'hari-ibu': {
    nama: 'Hari Ibu',
    formal: 'Selamat Hari Ibu. Terima kasih atas kasih sayang dan pengorbanan tanpa henti untuk keluarga.',
    santai: 'Selamat hari ibu! 💐 Ibu hebat, hari ini istirahat juga ya.',
  },
  'maulid-nabi': {
    nama: 'Maulid Nabi',
    formal: 'Selamat Memperingati Maulid Nabi Muhammad SAW. Semoga menambah keberkahan dan keteladanan dalam hidup.',
    santai: 'Selamat maulid! Semoga hidup makin berkah dan hati makin lembut. 🕌',
  },
  'isra-mikraj': {
    nama: 'Isra Mikraj',
    formal: 'Selamat Memperingati Isra Mikraj Nabi Muhammad SAW. Semoga menambah kesungguhan dalam beribadah.',
    santai: 'Selamat Isra Mikraj! Sholat lima waktu jangan bolong ya. 🌙',
  },
  'paskah': {
    nama: 'Paskah',
    formal: 'Selamat Hari Paskah. Semoga perayaan ini membawa pengharapan dan pembaruan bagi kita semua.',
    santai: 'Happy Easter! 🐣 Semoga harinya penuh sukacita.',
  },
  'tahun-baru-islam': {
    nama: 'Tahun Baru Islam',
    formal: 'Selamat Tahun Baru Hijriah. Semoga langkah kita di tahun baru ini semakin baik dan berkah.',
    santai: 'Selamat tahun baru Islam! 🌙 Yuk mulai niat baik dari hari pertama.',
  },
});

/** Daftar kunci acara yang tersedia. */
export const UCAPAN_DAFTAR = Object.keys(UCAPAN_BANK);

/** Alias populer → kunci bank. @type {Record<string, string>} */
const UCAPAN_ALIAS = /** @type {Record<string, string>} */ ({
  idulfitri: 'idul-fitri',
  lebaran: 'idul-fitri',
  fitri: 'idul-fitri',
  iduladha: 'idul-adha',
  kurban: 'idul-adha',
  qurban: 'idul-adha',
  hutri: 'kemerdekaan-ri',
  '17agustus': 'kemerdekaan-ri',
  agustusan: 'kemerdekaan-ri',
  dirgahayu: 'kemerdekaan-ri',
  christmas: 'natal',
  xmas: 'natal',
  gongxifacai: 'imlek',
  saka: 'nyepi',
  tahunbarusaka: 'nyepi',
  hijriah: 'tahun-baru-islam',
  muharram: 'tahun-baru-islam',
  vesak: 'waisak',
  easter: 'paskah',
  hariguru: 'hari-guru',
  gurunasional: 'hari-guru',
  maulid: 'maulid-nabi',
  isramikraj: 'isra-mikraj',
  mikraj: 'isra-mikraj',
});

/**
 * Ambil ucapan hari besar (formal & santai), bisa dialamatkan ke seseorang
 * dan ditandatangani pengirim.
 * @param {unknown} acara nama acara (mis. 'idul fitri', 'lebaran', '17 agustus').
 * @param {{ nama?: unknown, dari?: unknown }} [opts] nama penerima & pengirim.
 * @returns {Record<string, any>} { acara, nama, formal, santai, teks }
 */
export function ucapanHariBesar(acara, { nama = '', dari = '' } = {}) {
  const kunci = String(acara ?? '').trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  if (!kunci) throw new Error('Nama acara wajib diisi.');
  const tanpaStrip = kunci.replace(/-/g, '');
  const kunciAkhir = UCAPAN_BANK[kunci] ? kunci : UCAPAN_ALIAS[tanpaStrip];
  if (!kunciAkhir || !UCAPAN_BANK[kunciAkhir]) {
    throw new Error(`Acara "${acara}" tidak dikenal. Pilihan: ${UCAPAN_DAFTAR.join(', ')}.`);
  }
  const penerima = cekTeks(nama, { nama: 'Nama penerima', wajib: false, maks: 60 });
  const pengirim = cekTeks(dari, { nama: 'Nama pengirim', wajib: false, maks: 60 });
  const data = UCAPAN_BANK[kunciAkhir];
  const formal = [penerima ? `Kepada ${penerima},` : '', data.formal, pengirim ? `— ${pengirim}` : '']
    .filter(Boolean).join('\n');
  const santai = [penerima ? `Hai ${penerima}!` : '', data.santai, pengirim ? `— ${pengirim}` : '']
    .filter(Boolean).join('\n');
  return {
    acara: kunciAkhir,
    nama: data.nama,
    formal,
    santai,
    teks: `🎉 *${data.nama}*\n\n*Formal:*\n${formal}\n\n*Santai:*\n${santai}`,
  };
}

// --- #436 checksum file SHA-256 ---

/** Pola hash SHA-256 heksadesimal. */
const HASH_RE = /^[0-9a-f]{64}$/;

/** @param {unknown} hash @param {string} nama @returns {string} */
function cekHash(hash, nama) {
  const h = String(hash ?? '').trim().toLowerCase();
  if (!HASH_RE.test(h)) throw new Error(`${nama} harus SHA-256 heksadesimal 64 karakter.`);
  return h;
}

/**
 * Hitung checksum SHA-256 + ukuran byte sebuah file/buffer.
 * @param {Buffer | Uint8Array} buffer isi file.
 * @returns {{ sha256: string, ukuran: number, teks: string }}
 */
export function checksumBuat(buffer) {
  const b = cekBuffer(buffer, 'File');
  const sha256 = createHash('sha256').update(b).digest('hex');
  const ukuran = b.length;
  return {
    sha256,
    ukuran,
    teks: `🔐 *Checksum file*\n◉ SHA-256 : '${sha256}'\n◉ Ukuran : ${ukuran.toLocaleString('id-ID')} byte`,
  };
}

/**
 * Bandingkan dua hash SHA-256 (konstanta-waktu).
 * @param {unknown} hashA hash pertama. @param {unknown} hashB hash kedua.
 * @returns {{ sama: boolean, hashA: string, hashB: string, teks: string }}
 */
export function checksumBanding(hashA, hashB) {
  const a = cekHash(hashA, 'Hash pertama');
  const b = cekHash(hashB, 'Hash kedua');
  const sama = timingSafeEqual(Buffer.from(a, 'hex'), Buffer.from(b, 'hex'));
  return {
    sama,
    hashA: a,
    hashB: b,
    teks: sama ? '✅ Checksum sama — file identik.' : '❌ Checksum beda — file berbeda.',
  };
}
