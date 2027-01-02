// Fitur video (generator perintah ffmpeg, TANPA eksekusi): kompres video,
// video ke GIF dua-pass palet, ekstrak audio dari video, trim & merge video.
//
// Pola hasil (sama dengan src/lib/media2.js bagian generator): ffmpeg tidak
// tersedia di server bot, jadi fungsi di sini murni menyusun string perintah
// ffmpeg yang siap dijalankan di mesin yang terpasang ffmpeg: { perintah, teks }.
// Dipakai command .kompres, .videogif, .ekstrakaudio, .trim, .merge (contoh).

/**
 * Hasil generator ffmpeg: perintah siap jalankan + penjelasan.
 * @typedef {{ perintah: string, teks: string }} HasilPerintah
 */

/** @param {unknown} nilai @param {string} nama @param {number} min @param {number} max @param {{ bulat?: boolean }} [opts] @returns {number} */
function cekAngka(nilai, nama, min, max, { bulat = false } = {}) {
  let n = Number(nilai);
  if (!Number.isFinite(n) || n < min || n > max) throw new Error(`${nama} harus angka ${min}-${max}.`);
  if (bulat) n = Math.round(n);
  return n;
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
 * Nama file keluaran: ganti/ tambah ekstensi di belakang nama dasar.
 * @param {string} path @param {string} suffix @param {string | null} [extBaru] @returns {string}
 */
function namaKeluaran(path, suffix, extBaru = null) {
  const cocok = /^(.*?)(\.[^./\\]+)?$/.exec(path);
  const dasar = cocok && cocok[1] ? cocok[1] : path;
  const ext = extBaru ?? (cocok && cocok[2] ? cocok[2] : '');
  return `${dasar}${suffix}${ext}`;
}

// --- #147 kompres video & video ke GIF (generator ffmpeg) ---

/** Preset kualitas kompres: CRF & preset x264. @type {Record<string, any>} */
export const KOMPRES_KUALITAS = {
  rendah: { crf: 28, preset: 'veryfast', label: 'ukuran file paling kecil' },
  sedang: { crf: 23, preset: 'medium', label: 'seimbang antara kualitas & ukuran' },
  tinggi: { crf: 18, preset: 'slow', label: 'kualitas terbaik, file lebih besar' },
};

/** Resolusi yang didukung: label → tinggi piksel (lebar otomatis). @type {Record<string, any>} */
export const KOMPRES_RESOLUSI = { '480p': 480, '720p': 720, '1080p': 1080 };

/**
 * Generator perintah ffmpeg kompres video: H.264 CRF sesuai kualitas + scale
 * ke resolusi target. TIDAK dieksekusi di sini — jalankan di mesin yang
 * terpasang ffmpeg.
 * @param {unknown} videoPath path file video.
 * @param {{ kualitas?: string, resolusi?: string, keluaran?: string }} [opts]
 *   kualitas 'rendah' | 'sedang' (bawaan) | 'tinggi';
 *   resolusi '480p' | '720p' (bawaan) | '1080p'.
 * @returns {HasilPerintah} perintah ffmpeg + penjelasan.
 */
export function kompresPerintah(videoPath, { kualitas = 'sedang', resolusi = '720p', keluaran = '' } = {}) {
  const path = cekPath(videoPath, 'Path video');
  const kunciKualitas = String(kualitas ?? 'sedang').trim().toLowerCase();
  const q = KOMPRES_KUALITAS[kunciKualitas];
  if (!q) throw new Error(`Kualitas "${kualitas}" tidak dikenal. Pilihan: ${Object.keys(KOMPRES_KUALITAS).join(', ')}.`);
  const kunciResolusi = String(resolusi ?? '720p').trim().toLowerCase();
  const tinggiPx = KOMPRES_RESOLUSI[kunciResolusi];
  if (!tinggiPx) throw new Error(`Resolusi "${resolusi}" tidak dikenal. Pilihan: ${Object.keys(KOMPRES_RESOLUSI).join(', ')}.`);
  const out = cekPath(keluaran || namaKeluaran(path, '-kompres', '.mp4'), 'Nama file keluaran');
  const perintah = `ffmpeg -y -i "${path}" -vf "scale=-2:${tinggiPx}" -c:v libx264 -preset ${q.preset} -crf ${q.crf} ` +
    `-c:a aac -b:a 128k -movflags +faststart "${out}"`;
  const teks = `🗜️ *Generator kompres video* (kualitas ${kunciKualitas}, ${kunciResolusi})\n\n` +
    `Jalankan di mesin yang terpasang ffmpeg (ffmpeg tidak ada di server bot):\n\n${perintah}\n\n` +
    `◉ CRF ${q.crf} + preset ${q.preset} → ${q.label}; makin besar CRF, makin kecil file.\n` +
    `◉ Tinggi diskala ke ${tinggiPx} px, lebar otomatis mengikuti rasio asli (dibulatkan genap).\n` +
    `◉ Audio di-encode ulang ke AAC 128k biar kompatibel dengan MP4; hasil: ${out}.`;
  return { perintah, teks };
}

/**
 * Generator perintah ffmpeg video → GIF dua-pass: pass 1 membuat file palet
 * (palettegen), pass 2 menerapkan palet (paletteuse) agar warna GIF akurat.
 * @param {unknown} videoPath path file video.
 * @param {{ mulaiDetik?: number, durasiDetik?: number, fps?: number, lebar?: number,
 *   keluaran?: string }} [opts]
 *   mulaiDetik 0-86400 (bawaan 0), durasiDetik 1-60 (bawaan 10),
 *   fps 1-30 (bawaan 12), lebar 64-1920 px (bawaan 480).
 * @returns {HasilPerintah} dua perintah ffmpeg (dipisah &&) + penjelasan.
 */
export function videoKeGifPerintah(videoPath, { mulaiDetik = 0, durasiDetik = 10, fps = 12, lebar = 480, keluaran = '' } = {}) {
  const path = cekPath(videoPath, 'Path video');
  const mulai = cekAngka(mulaiDetik, 'Mulai', 0, 86400);
  const durasi = cekAngka(durasiDetik, 'Durasi GIF', 1, 60);
  const f = cekAngka(fps, 'FPS', 1, 30, { bulat: true });
  const w = cekAngka(lebar, 'Lebar GIF', 64, 1920, { bulat: true });
  const out = cekPath(keluaran || namaKeluaran(path, '-gif', '.gif'), 'Nama file keluaran');
  const palet = namaKeluaran(out, '-palet', '.png');
  const rantai = `fps=${f},scale=${w}:-1:flags=lanczos`;
  const perintah = `ffmpeg -y -ss ${mulai} -t ${durasi} -i "${path}" -vf "${rantai},palettegen" "${palet}" && \\\n` +
    `  ffmpeg -y -ss ${mulai} -t ${durasi} -i "${path}" -i "${palet}" -filter_complex "${rantai}[x];[x][1:v]paletteuse" "${out}"`;
  const teks = `🎞️ *Generator video → GIF dua-pass* (${durasi} detik dari detik ${mulai})\n\n` +
    `Jalankan kedua perintah berurutan di mesin yang terpasang ffmpeg:\n\n${perintah}\n\n` +
    `◉ Pass 1 membuat ${palet} (palet 256 warna terbaik), pass 2 memakainya lewat paletteuse.\n` +
    `◉ ${f} fps, lebar ${w} px — makin tinggi fps/lebar, makin besar file GIF.\n` +
    `◉ GIF WhatsApp otomatis dikirim berputar sebagai video; hasil: ${out}.`;
  return { perintah, teks };
}

// --- #148 ekstrak audio dari video (generator ffmpeg) ---

/** Codec & ekstensi per format ekstrak audio + saran bitrate. @type {Record<string, any>} */
export const AUDIO_FORMAT = {
  mp3: {
    codec: 'libmp3lame',
    ext: '.mp3',
    saran: 'Saran bitrate MP3: 128k cukup untuk rekaman suara, 192k untuk musik, 320k untuk arsip.',
  },
  aac: {
    codec: 'aac',
    ext: '.m4a',
    saran: 'Saran bitrate AAC: 128k seimbang, 256k untuk musik; AAC lebih efisien dari MP3 pada bitrate sama.',
  },
  opus: {
    codec: 'libopus',
    ext: '.opus',
    saran: 'Saran bitrate Opus: 64k sudah jernih untuk suara, 96k-128k untuk musik; paling efisien untuk voice note.',
  },
};

/**
 * Tips pemilihan bitrate untuk satu format ekstrak audio.
 * @param {unknown} format 'mp3' | 'aac' | 'opus' (huruf bebas).
 * @returns {string} teks saran bitrate.
 */
export function audioInfoSaran(format) {
  const kunci = String(format ?? '').trim().toLowerCase();
  const f = AUDIO_FORMAT[kunci];
  if (!f) throw new Error(`Format "${format}" tidak dikenal. Pilihan: ${Object.keys(AUDIO_FORMAT).join(', ')}.`);
  return f.saran;
}

/**
 * Generator perintah ffmpeg ekstrak audio dari video: buang stream video
 * (-vn), encode audio sesuai format & bitrate.
 * @param {unknown} videoPath path file video.
 * @param {{ format?: string, bitrate?: string, keluaran?: string }} [opts]
 *   format 'mp3' (bawaan) | 'aac' | 'opus'; bitrate pola angka + k,
 *   rentang 32k-512k (bawaan 128k).
 * @returns {HasilPerintah} perintah ffmpeg + penjelasan.
 */
export function ekstrakAudioPerintah(videoPath, { format = 'mp3', bitrate = '128k', keluaran = '' } = {}) {
  const path = cekPath(videoPath, 'Path video');
  const kunci = String(format ?? 'mp3').trim().toLowerCase();
  const f = AUDIO_FORMAT[kunci];
  if (!f) throw new Error(`Format "${format}" tidak dikenal. Pilihan: ${Object.keys(AUDIO_FORMAT).join(', ')}.`);
  const br = String(bitrate ?? '128k').trim().toLowerCase();
  const angka = /^(\d{1,4})k$/.exec(br);
  if (!angka || Number(angka[1]) < 32 || Number(angka[1]) > 512) {
    throw new Error('Bitrate harus pola angka + k dalam rentang 32k-512k, contoh 128k.');
  }
  const out = cekPath(keluaran || namaKeluaran(path, '-audio', f.ext), 'Nama file keluaran');
  const perintah = `ffmpeg -y -i "${path}" -vn -c:a ${f.codec} -b:a ${br} "${out}"`;
  const teks = `🎵 *Generator ekstrak audio dari video*\n\n` +
    `Jalankan di mesin yang terpasang ffmpeg (ffmpeg tidak ada di server bot):\n\n${perintah}\n\n` +
    `◉ -vn membuang semua stream video, hanya audio yang disimpan.\n` +
    `◉ Format ${kunci} (codec ${f.codec}) pada bitrate ${br}.\n` +
    `◉ ${f.saran}\n` +
    `◉ Hasil: ${out}.`;
  return { perintah, teks };
}

// --- #281 editor video: trim & merge (generator ffmpeg) ---

/** Batas jumlah video untuk merge. */
export const MERGE_MIN = 2;
export const MERGE_MAX = 20;

/**
 * Generator perintah ffmpeg potong video (-ss mulai, -to akhir). Bawaan
 * stream copy (cepat, potongan menempel di keyframe terdekat); set
 * encodeUlang=true untuk potongan presisi per frame (proses lebih lambat).
 * @param {unknown} videoPath path file video.
 * @param {{ mulaiDetik?: number, akhirDetik?: number, keluaran?: string,
 *   encodeUlang?: boolean }} [opts] mulaiDetik & akhirDetik wajib diisi
 *   (divalidasi: 0-86400, akhir harus lebih besar dari mulai).
 * @returns {HasilPerintah} perintah ffmpeg + penjelasan.
 */
export function trimPerintah(videoPath, { mulaiDetik, akhirDetik, keluaran = '', encodeUlang = false } = {}) {
  const path = cekPath(videoPath, 'Path video');
  const mulai = cekAngka(mulaiDetik, 'Mulai', 0, 86400);
  const akhir = cekAngka(akhirDetik, 'Akhir', 0, 86400);
  if (akhir <= mulai) throw new Error(`Akhir (${akhir} detik) harus lebih besar dari mulai (${mulai} detik).`);
  const durasi = Number((akhir - mulai).toFixed(3));
  const out = cekPath(keluaran || namaKeluaran(path, '-trim', '.mp4'), 'Nama file keluaran');
  const codec = encodeUlang ? '-c:v libx264 -crf 20 -preset medium -c:a aac' : '-c copy';
  const perintah = `ffmpeg -y -i "${path}" -ss ${mulai} -to ${akhir} ${codec} "${out}"`;
  const teks = `✂️ *Generator trim video*\n\n` +
    `Jalankan di mesin yang terpasang ffmpeg (ffmpeg tidak ada di server bot):\n\n${perintah}\n\n` +
    `◉ Memotong dari detik ${mulai} sampai ${akhir} (durasi ${durasi} detik).\n` +
    (encodeUlang
      ? `◉ Mode encode ulang: potongan presisi tepat di frame, tapi proses lebih lambat.\n`
      : `◉ Mode copy: cepat & tanpa penurunan kualitas, tapi potongan menempel di keyframe terdekat; pakai encodeUlang bila perlu presisi.\n`) +
    `◉ Hasil: ${out}.`;
  return { perintah, teks };
}

/**
 * Generator perintah ffmpeg gabung (merge) beberapa video jadi satu.
 * ≤3 file: filter_complex concat (encode ulang, rasio/codec beda tetap aman).
 * >3 file: concat demuxer + file daftar sementara (stream copy, cepat,
 * codec harus seragam) — langkah pembuatan file daftar dijelaskan di teks.
 * @param {unknown} daftarPath path video (array atau satu path), 2-20 file.
 * @param {{ keluaran?: string }} [opts]
 * @returns {HasilPerintah} perintah ffmpeg + penjelasan.
 */
export function mergePerintah(daftarPath, { keluaran = 'gabungan.mp4' } = {}) {
  const paths = (Array.isArray(daftarPath) ? daftarPath : [daftarPath]).map((p) => cekPath(p, 'Path video'));
  if (paths.length < MERGE_MIN) throw new Error(`Merge butuh minimal ${MERGE_MIN} video.`);
  if (paths.length > MERGE_MAX) throw new Error(`Merge maksimal ${MERGE_MAX} video.`);
  if (paths.some((p) => p.includes("'"))) {
    throw new Error('Path video untuk merge tidak boleh berisi tanda kutip tunggal (keterbatasan concat demuxer).');
  }
  const out = cekPath(keluaran, 'Nama file keluaran');
  if (paths.length <= 3) {
    const inputs = paths.map((p) => `-i "${p}"`).join(' ');
    const chainIn = paths.map((_, i) => `[${i}:v][${i}:a]`).join('');
    const filter = `${chainIn}concat=n=${paths.length}:v=1:a=1[v][a]`;
    const perintah = `ffmpeg -y ${inputs} -filter_complex "${filter}" -map "[v]" -map "[a]" ` +
      `-c:v libx264 -crf 20 -preset medium -c:a aac "${out}"`;
    const teks = `🔗 *Generator merge ${paths.length} video* (filter_complex concat)\n\n` +
      `Jalankan di mesin yang terpasang ffmpeg (ffmpeg tidak ada di server bot):\n\n${perintah}\n\n` +
      `◉ Video digabung berurutan sesuai urutan path lalu di-encode ulang (libx264 + AAC), aman untuk codec/rasio yang berbeda.\n` +
      `◉ Semua video harus punya stream audio; bila ada yang bisu, tambahkan sumber anullsrc atau pakai mode demuxer.\n` +
      `◉ Hasil: ${out}.`;
    return { perintah, teks };
  }
  const fileDaftar = 'daftar-gabung.txt';
  const isiDaftar = paths.map((p) => `file '${p}'`).join('\n');
  const perintah = `ffmpeg -y -f concat -safe 0 -i "${fileDaftar}" -c copy "${out}"`;
  const teks = `🔗 *Generator merge ${paths.length} video* (concat demuxer)\n\n` +
    `Langkah 1 — buat file ${fileDaftar} berisi (satu path per baris, urutan sama dengan urutan potongan):\n\n${isiDaftar}\n\n` +
    `Langkah 2 — jalankan di mesin yang terpasang ffmpeg:\n\n${perintah}\n\n` +
    `◉ Mode demuxer menyalin stream tanpa encode ulang (-c copy): cepat, tapi semua video harus codec & resolusi sama.\n` +
    `◉ -safe 0 dipakai karena path boleh absolut; hapus opsi ini bila semua path relatif sederhana.\n` +
    `◉ Hasil: ${out}.`;
  return { perintah, teks };
}
