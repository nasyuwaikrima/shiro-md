// Test video: generator perintah ffmpeg tanpa eksekusi (#147 kompres & GIF,
// #148 ekstrak audio, #281 trim & merge). Semua hasil adalah string perintah
// ffmpeg + teks penjelasan; ffmpeg memang tidak tersedia di sandbox.
import { test } from 'node:test';
import assert from 'node:assert/strict';

import {
  kompresPerintah, videoKeGifPerintah, ekstrakAudioPerintah, audioInfoSaran,
  trimPerintah, mergePerintah, KOMPRES_KUALITAS, KOMPRES_RESOLUSI, AUDIO_FORMAT,
} from '../../src/lib/video.js';

// ---------------- #147 kompres video ----------------

test('kompresPerintah: bawaan sedang/720p → libx264 CRF 23 + scale', () => {
  const h = kompresPerintah('video/masukan.mp4');
  assert.match(h.perintah, /ffmpeg/);
  assert.match(h.perintah, /-i "video\/masukan\.mp4"/);
  assert.match(h.perintah, /-c:v libx264/);
  assert.match(h.perintah, /-crf 23/);
  assert.match(h.perintah, /scale=-2:720/);
  assert.match(h.perintah, /-movflags \+faststart/);
  assert.match(h.perintah, /video\/masukan-kompres\.mp4/);
  assert.match(h.teks, /CRF 23/);
  assert.match(h.teks, /ffmpeg/);
});

test('kompresPerintah: kualitas & resolusi lain, input aneh ditolak', () => {
  const rendah = kompresPerintah('a.mp4', { kualitas: 'rendah', resolusi: '480p' });
  assert.match(rendah.perintah, /-crf 28/);
  assert.match(rendah.perintah, /preset veryfast/);
  assert.match(rendah.perintah, /scale=-2:480/);
  const tinggi = kompresPerintah('a.mp4', { kualitas: 'tinggi', resolusi: '1080p', keluaran: 'hasil/kecil.mp4' });
  assert.match(tinggi.perintah, /-crf 18/);
  assert.match(tinggi.perintah, /scale=-2:1080/);
  assert.match(tinggi.perintah, /hasil\/kecil\.mp4/);
  assert.throws(() => kompresPerintah('a.mp4', { kualitas: 'ultra' }), /Kualitas "ultra" tidak dikenal.*rendah, sedang, tinggi/);
  assert.throws(() => kompresPerintah('a.mp4', { resolusi: '4k' }), /Resolusi "4k" tidak dikenal/);
  assert.throws(() => kompresPerintah('   '), /Path video wajib diisi/);
  assert.equal(Object.keys(KOMPRES_KUALITAS).length, 3);
  assert.equal(KOMPRES_RESOLUSI['720p'], 720);
});

// ---------------- #147 video ke GIF ----------------

test('videoKeGifPerintah: dua-pass palettegen/paletteuse dengan bawaan', () => {
  const h = videoKeGifPerintah('klip.mp4');
  assert.match(h.perintah, /ffmpeg/);
  assert.match(h.perintah, /palettegen/);
  assert.match(h.perintah, /paletteuse/);
  assert.match(h.perintah, /-ss 0 -t 10/);
  assert.match(h.perintah, /fps=12/);
  assert.match(h.perintah, /scale=480:-1:flags=lanczos/);
  assert.match(h.perintah, /klip-gif\.gif/);
  assert.match(h.perintah, /klip-gif-palet\.png/);
  assert.match(h.teks, /dua-pass/i);
});

test('videoKeGifPerintah: opsi kustom & input aneh ditolak', () => {
  const h = videoKeGifPerintah('klip.mp4', { mulaiDetik: 5, durasiDetik: 3, fps: 15, lebar: 360, keluaran: 'g/hasil.gif' });
  assert.match(h.perintah, /-ss 5 -t 3/);
  assert.match(h.perintah, /fps=15/);
  assert.match(h.perintah, /scale=360:-1/);
  assert.match(h.perintah, /g\/hasil\.gif/);
  assert.throws(() => videoKeGifPerintah('klip.mp4', { durasiDetik: 0 }), /Durasi GIF harus angka 1-60/);
  assert.throws(() => videoKeGifPerintah('klip.mp4', { durasiDetik: 120 }), /Durasi GIF harus angka 1-60/);
  assert.throws(() => videoKeGifPerintah('klip.mp4', { fps: 90 }), /FPS harus angka 1-30/);
  assert.throws(() => videoKeGifPerintah('klip.mp4', { lebar: 10 }), /Lebar GIF harus angka 64-1920/);
  assert.throws(() => videoKeGifPerintah('klip.mp4', { mulaiDetik: -1 }), /Mulai harus angka 0-86400/);
  assert.throws(() => videoKeGifPerintah(''), /Path video wajib diisi/);
});

// ---------------- #148 ekstrak audio ----------------

test('ekstrakAudioPerintah: mp3 bawaan → -vn + libmp3lame; opus & aac variannya', () => {
  const h = ekstrakAudioPerintah('rekaman.mp4');
  assert.match(h.perintah, /ffmpeg/);
  assert.match(h.perintah, /-vn/);
  assert.match(h.perintah, /-c:a libmp3lame/);
  assert.match(h.perintah, /-b:a 128k/);
  assert.match(h.perintah, /rekaman-audio\.mp3/);
  assert.match(h.teks, /-vn/);
  const opus = ekstrakAudioPerintah('v.mp4', { format: 'opus', bitrate: '64k' });
  assert.match(opus.perintah, /-vn/);
  assert.match(opus.perintah, /-c:a libopus/);
  assert.match(opus.perintah, /-b:a 64k/);
  assert.match(opus.perintah, /v-audio\.opus/);
  const aac = ekstrakAudioPerintah('v.mp4', { format: 'AAC', keluaran: 'suaraku.m4a' });
  assert.match(aac.perintah, /-c:a aac/);
  assert.match(aac.perintah, /suaraku\.m4a/);
  assert.equal(Object.keys(AUDIO_FORMAT).length, 3);
});

test('ekstrakAudioPerintah & audioInfoSaran: format/bitrate/path aneh ditolak', () => {
  assert.throws(() => ekstrakAudioPerintah('v.mp4', { format: 'flac' }), /Format "flac" tidak dikenal.*mp3, aac, opus/);
  assert.throws(() => ekstrakAudioPerintah('v.mp4', { bitrate: '320' }), /Bitrate harus pola angka \+ k/);
  assert.throws(() => ekstrakAudioPerintah('v.mp4', { bitrate: '2000k' }), /Bitrate harus pola angka \+ k/);
  assert.throws(() => ekstrakAudioPerintah('v.mp4', { bitrate: '16k' }), /Bitrate harus pola angka \+ k/);
  assert.throws(() => ekstrakAudioPerintah(''), /Path video wajib diisi/);
  assert.match(audioInfoSaran('mp3'), /128k/);
  assert.match(audioInfoSaran('opus'), /Opus/);
  assert.match(audioInfoSaran('AAC'), /AAC/);
  assert.throws(() => audioInfoSaran('wma'), /Format "wma" tidak dikenal/);
});

// ---------------- #281 trim ----------------

test('trimPerintah: -ss/-to stream copy bawaan, encodeUlang untuk presisi', () => {
  const h = trimPerintah('panjang.mp4', { mulaiDetik: 10, akhirDetik: 25 });
  assert.match(h.perintah, /ffmpeg/);
  assert.match(h.perintah, /-ss 10/);
  assert.match(h.perintah, /-to 25/);
  assert.match(h.perintah, /-c copy/);
  assert.match(h.perintah, /panjang-trim\.mp4/);
  assert.match(h.teks, /15 detik/);
  const e = trimPerintah('panjang.mp4', { mulaiDetik: 0, akhirDetik: 12.5, encodeUlang: true, keluaran: 'potongan.mp4' });
  assert.match(e.perintah, /-ss 0/);
  assert.match(e.perintah, /-to 12\.5/);
  assert.match(e.perintah, /libx264/);
  assert.match(e.perintah, /potongan\.mp4/);
  assert.doesNotMatch(e.perintah, /-c copy/);
});

test('trimPerintah: rentang wajib wajar (akhir > mulai, 0-86400)', () => {
  assert.throws(() => trimPerintah('v.mp4', { mulaiDetik: 20, akhirDetik: 20 }), /lebih besar dari mulai \(20 detik\)/);
  assert.throws(() => trimPerintah('v.mp4', { mulaiDetik: 30, akhirDetik: 10 }), /lebih besar dari mulai/);
  assert.throws(() => trimPerintah('v.mp4', { mulaiDetik: -5, akhirDetik: 10 }), /Mulai harus angka 0-86400/);
  assert.throws(() => trimPerintah('v.mp4', { mulaiDetik: 0, akhirDetik: 100000 }), /Akhir harus angka 0-86400/);
  assert.throws(() => trimPerintah('v.mp4', { akhirDetik: 10 }), /Mulai harus angka 0-86400/);
  assert.throws(() => trimPerintah('v.mp4', { mulaiDetik: 0 }), /Akhir harus angka 0-86400/);
  assert.throws(() => trimPerintah(''), /Path video wajib diisi/);
});

// ---------------- #281 merge ----------------

test('mergePerintah: ≤3 file → filter_complex concat', () => {
  const h = mergePerintah(['a.mp4', 'b.mp4']);
  assert.match(h.perintah, /ffmpeg/);
  assert.match(h.perintah, /-i "a\.mp4" -i "b\.mp4"/);
  assert.match(h.perintah, /concat=n=2:v=1:a=1/);
  assert.match(h.perintah, /-map "\[v\]" -map "\[a\]"/);
  assert.match(h.teks, /concat/);
  const h3 = mergePerintah(['a.mp4', 'b.mp4', 'c.mp4'], { keluaran: 'hasil/gabung.mp4' });
  assert.match(h3.perintah, /concat=n=3:v=1:a=1/);
  assert.match(h3.perintah, /hasil\/gabung\.mp4/);
});

test('mergePerintah: >3 file → concat demuxer + daftar file dijelaskan', () => {
  const paths = ['s1.mp4', 's2.mp4', 's3.mp4', 's4.mp4', 's5.mp4'];
  const h = mergePerintah(paths);
  assert.match(h.perintah, /ffmpeg/);
  assert.match(h.perintah, /-f concat/);
  assert.match(h.perintah, /-safe 0/);
  assert.match(h.perintah, /-i "daftar-gabung\.txt"/);
  assert.match(h.perintah, /-c copy/);
  assert.match(h.teks, /daftar-gabung\.txt/);
  for (const p of paths) assert.ok(h.teks.includes(`file '${p}'`), `daftar berisi ${p}`);
});

test('mergePerintah: validasi jumlah & path', () => {
  assert.throws(() => mergePerintah(['satu.mp4']), /Merge butuh minimal 2 video/);
  assert.throws(() => mergePerintah([]), /Merge butuh minimal 2 video/);
  assert.throws(() => mergePerintah(['a.mp4', '   ']), /Path video wajib diisi/);
  assert.throws(() => mergePerintah(['a.mp4', "b'.mp4"]), /kutip tunggal/);
  const terlaluBanyak = Array.from({ length: 21 }, (_, i) => `v${i}.mp4`);
  assert.throws(() => mergePerintah(terlaluBanyak), /Merge maksimal 20 video/);
  assert.throws(() => mergePerintah(['a.mp4', 'b.mp4'], { keluaran: '' }), /Nama file keluaran wajib diisi/);
});
