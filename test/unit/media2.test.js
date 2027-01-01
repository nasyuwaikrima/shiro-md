// Test media2: 21 fitur media kreatif (katalog #416-#436): pas foto, hapus
// background, slideshow, crop reels, watermark, frame, voice note, tempo,
// metronom, chord, hashtag & bio, carousel, polaroid & grid, komik, cover,
// siluet, kalender foto, kartu GIF, katalog stiker, ucapan, checksum.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import sharp from 'sharp';

import {
  pasporBuat, hapusBgSolid, slideshowPerintah, cropVertikal,
  watermarkBuat, watermarkPerintah, framePerintah, audioPotongPerintah,
  audioTempoPerintah, metronomBuat, tapTempoDaftar, chordInfo, formatChord,
  hashtagBuat, bioMedsosBuat, carouselRencana, polaroidBuat, gridEstetik,
  komikPanel, coverEbookBuat, siluetBuat, kalenderFotoBuat, kartuGifPerintah,
  katalogStikerBuat, ucapanHariBesar, UCAPAN_DAFTAR, checksumBuat,
  checksumBanding, CHORD_DAFTAR,
} from '../../src/lib/media2.js';

/** PNG uji polos. */
async function buatPng(width = 50, height = 50, warna = 'red') {
  return sharp({ create: { width, height, channels: 3, background: warna } }).png().toBuffer();
}

/** PNG dengan kotak hitam di pojok kiri atas. */
async function buatPngKotak(width = 50, height = 50) {
  const kotak = await buatPng(Math.floor(width / 2), Math.floor(height / 2), 'black');
  return sharp({ create: { width, height, channels: 3, background: 'white' } })
    .composite([{ input: kotak, left: 0, top: 0 }])
    .png()
    .toBuffer();
}

// ---------------- #416 pas foto ----------------

test('pasporBuat: 3x4 di kertas 4R → grid 4x4 = 16 foto 1020x1520', async () => {
  const src = await buatPng(120, 160);
  const h = await pasporBuat(src, '3x4');
  const meta = await sharp(h.buffer).metadata();
  assert.equal(meta.format, 'png');
  assert.equal(meta.width, 1020);
  assert.equal(meta.height, 1520);
  assert.equal(h.info.kolom, 4);
  assert.equal(h.info.baris, 4);
  assert.equal(h.info.totalFoto, 16);
  assert.equal(h.info.ukuranFotoPx, '255x340');
  assert.match(h.teks, /16 foto/);
});

test('pasporBuat: 2x3 di 3R = 12 foto, ukuran & kertas tak dikenal ditolak', async () => {
  const src = await buatPng(60, 90);
  const h = await pasporBuat(src, '2x3', { kertas: '3r' });
  const meta = await sharp(h.buffer).metadata();
  assert.equal(meta.width, 1020);
  assert.equal(meta.height, 1365);
  assert.equal(h.info.totalFoto, 12);
  const h46 = await pasporBuat(src, '4x6');
  assert.equal(h46.info.rasioFoto, '4:6');
  assert.equal(h46.info.totalFoto, 12);
  await assert.rejects(() => pasporBuat(src, '5x5'), /tidak dikenal.*2x3, 3x4, 4x6/);
  await assert.rejects(() => pasporBuat(src, '3x4', { kertas: 'a3' }), /Kertas foto "a3" tidak dikenal/);
  await assert.rejects(() => pasporBuat(/** @type {any} */ (null)), /buffer yang tidak kosong/);
});

// ---------------- #417 hapus background ----------------

test('hapusBgSolid: merah polos habis transparan, info persen 100', async () => {
  const src = await buatPng(40, 40, '#ff0000');
  const h = await hapusBgSolid(src);
  assert.equal(h.info.lebar, 40);
  assert.equal(h.info.totalPx, 1600);
  assert.equal(h.info.dihapus, 1600);
  assert.equal(h.info.persen, 100);
  assert.equal(h.info.warna, '#ff0000');
  const raw = await sharp(h.buffer).raw().toBuffer({ resolveWithObject: true });
  assert.equal(raw.info.channels, 4);
  for (let i = 3; i < raw.data.length; i += 4) assert.equal(raw.data[i], 0, `alpha pixel ${i}`);
  const rgb = await sharp(h.buffer).extractChannel('red').raw().toBuffer();
  assert.ok(rgb.every((v) => v === 255), 'kanal merah tetap tersimpan');
});

test('hapusBgSolid: warna lain & toleransi kecil tidak menghapus apa-apa', async () => {
  const src = await buatPng(30, 30, '#ff0000');
  const h = await hapusBgSolid(src, { warna: '#0000ff', toleransi: 10 });
  assert.equal(h.info.dihapus, 0);
  assert.equal(h.info.persen, 0);
  const raw = await sharp(h.buffer).raw().toBuffer({ resolveWithObject: true });
  assert.ok([...raw.data].every((v, i) => (i % 4 === 3 ? v === 255 : true)), 'alpha tetap penuh');
  await assert.rejects(() => hapusBgSolid(src, { toleransi: 300 }), /Toleransi harus angka 0-255/);
  await assert.rejects(() => hapusBgSolid(src, { warna: 'merah' }), /kode hex/);
  await assert.rejects(() => hapusBgSolid(Buffer.alloc(0)), /tidak kosong/);
});

// ---------------- #418 slideshow ----------------

test('slideshowPerintah: 3 foto → ffmpeg + xfade + 3 input, total 8 detik', () => {
  const h = slideshowPerintah(['a.jpg', 'b.jpg', 'c.jpg'], { durasiPerFoto: 3 });
  assert.match(h.perintah, /ffmpeg -y/);
  assert.match(h.perintah, /xfade=transition=fade:duration=0\.5:offset=2\.50/);
  assert.match(h.perintah, /scale=1080:1920/);
  assert.match(h.perintah, /-c:v libx264/);
  assert.equal((h.perintah.match(/-loop 1 -t 3 -i "/g) ?? []).length, 3);
  assert.match(h.teks, /8 detik/);
  assert.match(h.teks, /crossfade/);
});

test('slideshowPerintah: validasi jumlah foto, transisi, resolusi', () => {
  assert.throws(() => slideshowPerintah(['satu.jpg']), /minimal 2 foto/);
  assert.throws(
    () => slideshowPerintah(['a.jpg', 'b.jpg'], { transisi: 'meledak' }),
    /Transisi "meledak" tidak dikenal/,
  );
  assert.throws(() => slideshowPerintah(['a.jpg', 'b.jpg'], { resolusi: 'besar' }), /LEBARxTINGGI/);
  assert.throws(() => slideshowPerintah(['a.jpg', 'b.jpg'], { durasiPerFoto: 0.3 }), /Durasi per foto/);
  const h = slideshowPerintah(['a.jpg', 'b.jpg'], { transisi: 'slideup', resolusi: '1080x1350' });
  assert.match(h.perintah, /xfade=transition=slideup/);
  assert.match(h.perintah, /scale=1080:1350/);
});

// ---------------- #419 crop vertikal ----------------

test('cropVertikal: 1080x1920, posisi tengah & atas, posisi salah ditolak', async () => {
  const src = await buatPng(100, 100);
  const h = await cropVertikal(src);
  const meta = await sharp(h.buffer).metadata();
  assert.equal(meta.format, 'png');
  assert.equal(meta.width, 1080);
  assert.equal(meta.height, 1920);
  assert.equal(h.info.rasio, '9:16');
  assert.equal(h.info.posisi, 'tengah');
  const atas = await cropVertikal(src, 'atas');
  assert.equal(atas.info.posisi, 'atas');
  const metaAtas = await sharp(atas.buffer).metadata();
  assert.equal(metaAtas.height, 1920);
  await assert.rejects(() => cropVertikal(src, 'bawah'), /Posisi crop "bawah"/);
  await assert.rejects(() => cropVertikal(/** @type {any} */ ('bukan buffer')), /buffer yang tidak kosong/);
});

// ---------------- #420 watermark ----------------

test('watermarkBuat: dims tetap, teks & posisi divalidasi', async () => {
  const src = await buatPng(400, 300);
  const h = await watermarkBuat(src, 'Toko Rina', { posisi: 'kiri-atas', opacity: 0.4 });
  const meta = await sharp(h.buffer).metadata();
  assert.equal(meta.format, 'png');
  assert.equal(meta.width, 400);
  assert.equal(meta.height, 300);
  assert.equal(h.info.teks, 'Toko Rina');
  assert.equal(h.info.posisi, 'kiri-atas');
  assert.equal(h.info.opacity, 0.4);
  const tengah = await watermarkBuat(src, 'tengah');
  assert.equal(tengah.info.posisi, 'kanan-bawah');
  await assert.rejects(() => watermarkBuat(src, '  '), /Teks watermark wajib diisi/);
  await assert.rejects(() => watermarkBuat(src, 'x'.repeat(61)), /maksimal 60 karakter/);
  await assert.rejects(() => watermarkBuat(src, 'teks', { posisi: 'tengah-kanan' }), /Posisi watermark "tengah-kanan"/);
  await assert.rejects(() => watermarkBuat(src, 'teks', { opacity: 2 }), /Opacity harus angka/);
});

test('watermarkPerintah: satu perintah per video, drawtext & escape titik dua', () => {
  const h = watermarkPerintah(['video1.mp4', 'video2.mp4'], 'Halo: Dunia');
  assert.equal(h.perintah.length, 2);
  assert.match(h.perintah[0], /ffmpeg -y -i "video1\.mp4"/);
  assert.match(h.perintah[0], /drawtext=text='Halo\\: Dunia'/);
  assert.match(h.perintah[0], /x=w-tw-40:y=h-th-40/);
  assert.match(h.perintah[0], /"video1-watermark\.mp4"/);
  assert.match(h.teks, /-watermark\.mp4/);
  const satu = watermarkPerintah('v.mkv', 'wm', { posisi: 'tengah', keluaran: 'jadi.mp4' });
  assert.match(satu.perintah[0], /x=\(w-tw\)\/2/);
  assert.match(satu.perintah[0], /"jadi\.mp4"/);
  assert.throws(() => watermarkPerintah(['a.mp4', 'b.mp4'], 'wm', { keluaran: 'x.mp4' }), /satu file video/);
  assert.throws(() => watermarkPerintah([], 'wm'), /minimal 1 file video/);
  assert.throws(() => watermarkPerintah(['a.mp4'], "najis'quote"), /apostrof/);
});

// ---------------- #421 frame ----------------

test('framePerintah: fps=0.2 untuk interval 5 detik + pola keluaran', () => {
  const h = framePerintah('video.mp4', { setiapDetik: 5 });
  assert.match(h.perintah, /ffmpeg -y -i "video\.mp4" -vf "fps=0\.2" "frame_%03d\.png"/);
  assert.match(h.teks, /1 frame setiap 5 detik/);
  const custom = framePerintah('v.mp4', { setiapDetik: 0.5, keluaran: 'potret_%04d.jpg' });
  assert.match(custom.perintah, /fps=2" "potret_%04d\.jpg/);
  assert.throws(() => framePerintah('v.mp4', { keluaran: 'frame.png' }), /pola nomor urut/);
  assert.throws(() => framePerintah('  '), /Path video wajib diisi/);
});

// ---------------- #422 potong audio ----------------

test('audioPotongPerintah: opus voice note & varian aac', () => {
  const h = audioPotongPerintah('lagu.mp3', { mulaiDetik: 10, durasiDetik: 45 });
  assert.match(h.perintah, /ffmpeg -y -ss 10 -i "lagu\.mp3" -t 45 -vn -ac 1 -c:a libopus -b:a 64k -application voip "lagu-potong\.opus"/);
  assert.match(h.teks, /OGG\/Opus/);
  assert.match(h.teks, /voice note/);
  const m4a = audioPotongPerintah('lagu.wav', { opus: false });
  assert.match(m4a.perintah, /-c:a aac -b:a 128k "lagu-potong\.m4a"/);
  assert.throws(() => audioPotongPerintah('lagu.mp3', { durasiDetik: 601 }), /Durasi harus angka 1-600/);
  assert.throws(() => audioPotongPerintah('lagu.mp3', { mulaiDetik: -1 }), /Mulai harus angka 0-86400/);
});

// ---------------- #423 tempo/nada ----------------

test('audioTempoPerintah: atempo saja, pitch digabung, dan kombinasi ilegal', () => {
  const h = audioTempoPerintah('lagu.mp3', { tempo: 1.25 });
  assert.match(h.perintah, /-af "atempo=1\.25" "lagu-tempo\.mp3"/);
  assert.match(h.teks, /durasi asli ÷ 1\.25/);
  const nc = audioTempoPerintah('lagu.mp3', { tempo: 1.25, pitch: 1.5 });
  assert.match(nc.perintah, /asetrate=66150,aresample=44100,atempo=0\.833333/);
  assert.match(nc.teks, /lebih tinggi/);
  const slowed = audioTempoPerintah('lagu.mp3', { tempo: 0.85, pitch: 0.9 });
  assert.match(slowed.perintah, /asetrate=39690,aresample=44100,atempo=0\.944444/);
  const tetap = audioTempoPerintah('lagu.mp3', { tempo: 1, pitch: 1 });
  assert.match(tetap.perintah, /-af "anull"/);
  assert.throws(() => audioTempoPerintah('lagu.mp3', { tempo: 3 }), /Tempo harus angka 0\.5-2/);
  assert.throws(
    () => audioTempoPerintah('lagu.mp3', { tempo: 0.5, pitch: 2 }),
    /di luar rentang 0\.5-2\.0/,
  );
});

// ---------------- #424 metronom & tap tempo ----------------

test('metronomBuat: 120 BPM 4 ketukan → interval 500 ms, aksen hitungan 1', () => {
  const m = metronomBuat(120);
  assert.equal(m.intervalMs, 500);
  assert.equal(m.ketukan, 4);
  assert.equal(m.labelSuku, 'moderato (sedang)');
  assert.equal(m.pola.length, 4);
  assert.deepEqual([m.pola[0].aksen, m.pola[0].bunyi, m.pola[0].waktuMs], [true, 'DUM', 0]);
  assert.deepEqual([m.pola[3].aksen, m.pola[3].waktuMs, m.pola[3].waktuDetik], [false, 1500, 1.5]);
  assert.match(m.teks, /500 ms/);
  assert.match(m.teks, /DUM – tak – tak – tak/);
  const waltz = metronomBuat(90, { ketukan: 3 });
  assert.equal(waltz.intervalMs, 667);
  assert.equal(waltz.labelSuku, 'andante (sedang, santai)');
  assert.throws(() => metronomBuat(400), /BPM harus angka 20-300/);
  assert.throws(() => metronomBuat(100, { ketukan: 9 }), /Ketukan per bar harus angka 2-8/);
});

test('tapTempoDaftar: stabil & goyah, jumlah interval divalidasi', () => {
  const stabil = tapTempoDaftar([500, 500, 500, 500]);
  assert.equal(stabil.bpm, 120);
  assert.equal(stabil.stabil, true);
  assert.match(stabil.teks, /stabil/);
  const goyah = tapTempoDaftar([400, 700]);
  assert.equal(goyah.rataMs, 550);
  assert.equal(goyah.bpm, 109.1);
  assert.equal(goyah.stabil, false);
  assert.ok(goyah.deviasiPersen > 20);
  assert.throws(() => tapTempoDaftar([500]), /2-10 interval/);
  assert.throws(() => tapTempoDaftar(Array.from({ length: 11 }, () => 500)), /2-10 interval/);
  assert.throws(() => tapTempoDaftar([500, 'cepat']), /Interval ketukan harus angka/);
});

// ---------------- #425 chord ----------------

test('chordInfo: bank 12 chord, normalisasi huruf, error daftar pilihan', () => {
  assert.ok(CHORD_DAFTAR.length >= 12);
  const c = chordInfo('C');
  assert.equal(c.gitar.fret, 'x32010');
  assert.deepEqual(c.piano, ['C', 'E', 'G']);
  assert.deepEqual(c.gitar.namaSenar, ['E', 'A', 'D', 'G', 'B', 'e']);
  const am = chordInfo('am');
  assert.equal(am.chord, 'Am');
  assert.equal(am.jenis, 'minor');
  assert.equal(am.gitar.fret, 'x02210');
  const f7 = chordInfo('F maj7');
  assert.equal(f7.chord, 'Fmaj7');
  assert.equal(f7.piano.length, 4);
  assert.equal(chordInfo('g7').piano, chordInfo('G7').piano);
  assert.throws(() => chordInfo('Cadd9'), /belum ada di bank\. Pilihan: /);
  assert.throws(() => chordInfo('  '), /wajib diisi/);
});

test('formatChord: dari nama chord & dari hasil chordInfo', () => {
  const teks = formatChord('C');
  assert.match(teks, /🎸 \*C \(mayor\)\*/);
  assert.match(teks, /x32010/);
  assert.match(teks, /C – E – G/);
  assert.match(teks, /Tips  : /);
  const dariObjek = formatChord(chordInfo('Em'));
  assert.match(dariObjek, /Em \(minor\)/);
  assert.match(dariObjek, /022000/);
  assert.throws(() => formatChord({ gitar: null }), /Data chord tidak dikenal/);
});

// ---------------- #426 hashtag & bio ----------------

test('hashtagBuat: instagram 12 hashtag, besar dulu, niche dari topik', () => {
  const h = hashtagBuat('Kopi Susu');
  assert.equal(h.platform, 'instagram');
  assert.equal(h.jumlah, 12);
  assert.equal(h.daftar.length, 12);
  assert.equal(h.daftar[0], '#explore');
  assert.ok(h.besar.length >= 3);
  assert.ok(h.daftar.includes('#kopisusu'));
  assert.ok(h.daftar.includes('#infokopisusu'));
  assert.deepEqual(h.daftar, [...new Set(h.daftar)], 'tidak ada duplikat');
  assert.match(h.teks, /#kopisusu/);
  const sedikit = hashtagBuat('kopi', { jumlah: 3, platform: 'tiktok' });
  assert.equal(sedikit.daftar.length, 3);
  assert.equal(sedikit.daftar[0], '#fyp');
  assert.throws(() => hashtagBuat('kopi', { platform: 'linkedin' }), /Platform "linkedin" tidak dikenal/);
  assert.throws(() => hashtagBuat('kopi', { jumlah: 2 }), /Jumlah hashtag harus angka 3-30/);
  assert.throws(() => hashtagBuat('   '), /Topik wajib diisi/);
});

test('bioMedsosBuat: 2 varian & validasi input', () => {
  const h = bioMedsosBuat({ nama: 'Rina', minat: 'menjahit & quilting', platform: 'tiktok' });
  assert.equal(h.varian.length, 2);
  assert.equal(h.varian[0].gaya, 'singkat');
  assert.match(h.varian[0].teks, /Rina ✦ menjahit & quilting/);
  assert.equal(h.varian[1].gaya, 'ramah');
  assert.match(h.varian[1].teks, /Hai, aku Rina/);
  assert.match(h.varian[1].teks, /DM terbuka/);
  assert.match(h.teks, /Bio tiktok untuk Rina/);
  assert.throws(() => bioMedsosBuat({ minat: 'menjahit' }), /Nama wajib diisi/);
  assert.throws(() => bioMedsosBuat({ nama: 'Rina' }), /Minat wajib diisi/);
  assert.throws(() => bioMedsosBuat({ nama: 'Rina', minat: 'jahit', platform: 'snapchat' }), /tidak dikenal/);
});

// ---------------- #427 carousel ----------------

test('carouselRencana: edukasi 5 slide + CTA penutup, promosi 4 slide', () => {
  const e = carouselRencana({ topik: 'perencanaan keuangan' });
  assert.equal(e.gaya, 'edukasi');
  assert.equal(e.jumlahSlide, 5);
  assert.equal(e.slide.length, 5);
  assert.match(e.slide[0].judul, /perencanaan keuangan/);
  assert.ok(e.slide[0].isi.length >= 2);
  assert.equal(e.slide[4].judul, 'Simpan & bagikan');
  assert.match(e.teks, /Slide 1 —/);
  assert.match(e.teks, /Slide 5 —/);
  const p = carouselRencana({ topik: 'kue ulang tahun', jumlahSlide: 4, gaya: 'promosi' });
  assert.equal(p.slide.length, 4);
  assert.equal(p.slide[3].judul, 'Pesan sekarang');
  assert.match(p.slide[3].isi[0], /MINAT/);
  const banyak = carouselRencana({ topik: 'musik', jumlahSlide: 10 });
  assert.equal(banyak.slide.length, 10);
  assert.deepEqual(banyak.slide.map((s) => s.no), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
  assert.throws(() => carouselRencana({ topik: 'musik', gaya: 'vlog' }), /Gaya "vlog" tidak dikenal/);
  assert.throws(() => carouselRencana({ topik: 'musik', jumlahSlide: 2 }), /Jumlah slide harus angka 3-10/);
  assert.throws(() => carouselRencana({}), /Topik wajib diisi/);
});

// ---------------- #428 polaroid & grid ----------------

test('polaroidBuat: 864x1022 dengan & tanpa caption', async () => {
  const src = await buatPng(300, 200);
  const h = await polaroidBuat(src, { caption: 'liburan ke pantai' });
  const meta = await sharp(h.buffer).metadata();
  assert.equal(meta.format, 'png');
  assert.equal(meta.width, 864);
  assert.equal(meta.height, 1022);
  assert.equal(h.info.barisCaption, 1);
  assert.equal(h.info.caption, 'liburan ke pantai');
  const duaBaris = await polaroidBuat(src, { caption: 'liburan ke pantai bersama keluarga tercinta' });
  assert.equal(duaBaris.info.barisCaption, 2);
  const polos = await polaroidBuat(src);
  assert.equal(polos.info.barisCaption, 0);
  const sangatPanjang = await polaroidBuat(src, { caption: 'kata '.repeat(19).trim() });
  assert.ok(sangatPanjang.info.barisCaption <= 3);
  await assert.rejects(() => polaroidBuat(src, { caption: 'x'.repeat(101) }), /maksimal 100/);
  await assert.rejects(() => polaroidBuat(/** @type {any} */ (null)), /buffer yang tidak kosong/);
});

test('gridEstetik: 4 foto 2x2 & 6 foto 3 kolom, jumlah salah ditolak', async () => {
  const empat = await Promise.all([buatPng(60, 60, 'red'), buatPng(60, 60, 'green'), buatPng(60, 60, 'blue'), buatPng(60, 60, 'yellow')]);
  const h = await gridEstetik(empat);
  const meta = await sharp(h.buffer).metadata();
  assert.equal(meta.format, 'png');
  assert.equal(meta.width, 1080);
  assert.equal(meta.height, 1080);
  assert.equal(h.info.jumlahFoto, 4);
  assert.equal(h.info.baris, 2);
  const enam = [...empat, await buatPng(60, 60, 'purple'), await buatPng(60, 60, 'orange')];
  const h3 = await gridEstetik(enam, { kolom: 3 });
  const meta3 = await sharp(h3.buffer).metadata();
  assert.equal(meta3.width, 1620);
  assert.equal(meta3.height, 1080);
  const lima = [...empat, await buatPng(60, 60, 'purple')];
  const h5 = await gridEstetik(lima, { kolom: 2 });
  assert.equal(h5.info.baris, 3);
  await assert.rejects(() => gridEstetik(empat.slice(0, 3)), /butuh 4-6 foto/);
  const tujuh = [...enam, await buatPng(10, 10)];
  await assert.rejects(() => gridEstetik(tujuh), /butuh 4-6 foto/);
  await assert.rejects(() => gridEstetik(empat, { kolom: 4 }), /Kolom harus angka 2-3/);
});

// ---------------- #429 komik panel ----------------

test('komikPanel: 3 panel berjudul 1080x1114, batas panel divalidasi', async () => {
  const tiga = [await buatPng(80, 60, 'red'), await buatPng(80, 60, 'green'), await buatPng(80, 60, 'blue')];
  const h = await komikPanel(tiga, { judul: 'Petualangan Si Kucing' });
  const meta = await sharp(h.buffer).metadata();
  assert.equal(meta.format, 'png');
  assert.equal(meta.width, 1080);
  assert.equal(meta.height, 1114);
  assert.equal(h.info.panel, 3);
  assert.equal(h.info.judul, 'Petualangan Si Kucing');
  const polos = await komikPanel(tiga);
  const metaPolos = await sharp(polos.buffer).metadata();
  assert.equal(metaPolos.height, 1000);
  const empat = [...tiga, await buatPng(80, 60, 'yellow')];
  const h4 = await komikPanel(empat, { judul: 'Lanjutan' });
  assert.equal(h4.info.panel, 4);
  await assert.rejects(() => komikPanel(tiga.slice(0, 2)), /butuh 3-4 foto/);
  const limaPanel = [...empat, await buatPng(10, 10)];
  await assert.rejects(() => komikPanel(limaPanel), /butuh 3-4 foto/);
  await assert.rejects(() => komikPanel(tiga, { judul: 'x'.repeat(61) }), /maksimal 60/);
});

// ---------------- #430 cover e-book ----------------

test('coverEbookBuat: 1200x1600 overlay + judul & penulis', async () => {
  const src = await buatPng(500, 400);
  const h = await coverEbookBuat(src, { judul: 'Modul Menjahit Dasar untuk Pemula', penulis: 'Rina', warna: '#1d4ed8' });
  const meta = await sharp(h.buffer).metadata();
  assert.equal(meta.format, 'png');
  assert.equal(meta.width, 1200);
  assert.equal(meta.height, 1600);
  assert.equal(h.info.judul, 'Modul Menjahit Dasar untuk Pemula');
  assert.equal(h.info.penulis, 'Rina');
  assert.equal(h.info.warna, '#1d4ed8');
  assert.ok(h.info.barisJudul >= 2);
  const panjang = await coverEbookBuat(src, { judul: 'kata '.repeat(15).trim() });
  assert.equal(panjang.info.barisJudul, 5, 'judul panjang dipangkas 5 baris');
  const tanpaPenulis = await coverEbookBuat(src, { judul: 'Modul' });
  assert.equal(tanpaPenulis.info.penulis, '');
  assert.equal(tanpaPenulis.info.warna, '#0f172a');
  await assert.rejects(() => coverEbookBuat(src, {}), /Judul wajib diisi/);
  await assert.rejects(() => coverEbookBuat(src, { judul: 'Judul', warna: 'biru' }), /kode hex/);
});

// ---------------- #431 siluet ----------------

test('siluetBuat: kanal 1, kotak hitam → putih, latar putih → hitam', async () => {
  const src = await buatPngKotak(50, 50);
  const h = await siluetBuat(src);
  const meta = await sharp(h.buffer).metadata();
  assert.equal(meta.format, 'png');
  assert.equal(h.info.kanal, 1);
  assert.equal(h.info.lebar, 50);
  const raw = await sharp(h.buffer).toColourspace('b-w').raw().toBuffer({ resolveWithObject: true });
  assert.equal(raw.info.channels, 1);
  assert.equal(raw.data[0], 255, 'kotak hitam jadi siluet putih (dinegasikan)');
  assert.equal(raw.data[raw.data.length - 1], 0, 'latar putih jadi hitam');
  const ambang = await siluetBuat(src, { ambang: 200 });
  assert.equal(ambang.info.ambang, 200);
  await assert.rejects(() => siluetBuat(src, { ambang: 0 }), /Ambang harus angka 1-255/);
  await assert.rejects(() => siluetBuat(/** @type {any} */ (undefined)), /buffer yang tidak kosong/);
});

// ---------------- #432 kalender foto ----------------

test('kalenderFotoBuat: Januari 2027 → 31 hari 5 pekan, acara ditandai', async () => {
  const src = await buatPng(200, 200);
  const h = await kalenderFotoBuat(src, { bulan: 1, tahun: 2027, acara: [{ tanggal: 5, nama: 'Rapat keluarga' }] });
  const meta = await sharp(h.buffer).metadata();
  assert.equal(meta.format, 'png');
  assert.equal(meta.width, 1080);
  assert.equal(meta.height, 1350);
  assert.equal(h.info.namaBulan, 'Januari');
  assert.equal(h.info.jumlahHari, 31);
  assert.equal(h.info.jumlahPekan, 5);
  assert.equal(h.info.jumlahAcara, 1);
  assert.match(h.teks, /Kalender Januari 2027/);
  assert.match(h.teks, /5 Januari — Rapat keluarga/);
  const kosong = await kalenderFotoBuat(src, { bulan: 2, tahun: 2027 });
  assert.equal(kosong.info.jumlahHari, 28);
  assert.equal(kosong.info.jumlahPekan, 4, 'Feb 2027 mulai Senin, pas 4 pekan');
  assert.match(kosong.teks, /Tidak ada acara/);
  await assert.rejects(() => kalenderFotoBuat(src, { bulan: 13, tahun: 2027 }), /Bulan harus angka 1-12/);
  await assert.rejects(
    () => kalenderFotoBuat(src, { bulan: 1, tahun: 2027, acara: [{ tanggal: 32, nama: 'Melesat' }] }),
    /Tanggal acara harus angka 1-31/,
  );
  await assert.rejects(
    () => kalenderFotoBuat(src, { bulan: 1, tahun: 2027, acara: [{ tanggal: 5 }] }),
    /Nama acara wajib diisi/,
  );
});

// ---------------- #433 kartu GIF ----------------

test('kartuGifPerintah: concat + drawtext + palettegen, validasi frame & teks', () => {
  const h = kartuGifPerintah(['f1.png', 'f2.png', 'f3.png']);
  assert.match(h.perintah, /ffmpeg -y/);
  assert.match(h.perintah, /-loop 1 -t 0\.5 -i "f1\.png"/);
  assert.match(h.perintah, /concat=n=3:v=1:a=0/);
  assert.match(h.perintah, /drawtext=text='Selamat Ulang Tahun'/);
  assert.match(h.perintah, /palettegen=max_colors=128/);
  assert.match(h.perintah, /-loop 0/);
  assert.match(h.perintah, /"kartu\.gif"/);
  const custom = kartuGifPerintah(['a.jpg', 'b.jpg'], { teks: 'Halo: Semua', fps: 4 });
  assert.match(custom.perintah, /-t 0\.25 -i/);
  assert.match(custom.perintah, /text='Halo\\: Semua'/);
  assert.throws(() => kartuGifPerintah(['satu.png']), /minimal 2 frame/);
  assert.throws(() => kartuGifPerintah(['a.png', 'b.png'], { fps: 20 }), /FPS harus angka 0\.5-12/);
  assert.throws(() => kartuGifPerintah(['a.png', 'b.png'], { teks: 'baris\nbaru' }), /drawtext/);
});

// ---------------- #434 katalog stiker ----------------

test('katalogStikerBuat: 6 stiker → 3x2 bernomor 1128x996, batas divalidasi', async () => {
  const enam = await Promise.all([buatPng(40, 40, 'red'), buatPng(40, 40, 'green'), buatPng(40, 40, 'blue'), buatPng(40, 40, 'yellow'), buatPng(40, 40, 'purple'), buatPng(40, 40, 'orange')]);
  const h = await katalogStikerBuat(enam, { judul: 'Stiker Lucu' });
  const meta = await sharp(h.buffer).metadata();
  assert.equal(meta.format, 'png');
  assert.equal(meta.width, 1128);
  assert.equal(meta.height, 996);
  assert.equal(h.info.jumlah, 6);
  assert.equal(h.info.kolom, 3);
  assert.equal(h.info.baris, 2);
  const bawaan = await katalogStikerBuat(enam.slice(0, 3));
  assert.equal(bawaan.info.judul, 'Stiker Saya');
  const metaBawaan = await sharp(bawaan.buffer).metadata();
  assert.equal(metaBawaan.height, 576);
  await assert.rejects(() => katalogStikerBuat(enam.slice(0, 2)), /butuh 3-15 stiker/);
  const tujuhBelas = [...enam, ...enam, ...enam, await buatPng(5, 5)];
  await assert.rejects(() => katalogStikerBuat(tujuhBelas), /butuh 3-15 stiker/);
  await assert.rejects(() => katalogStikerBuat(enam, { judul: 'x'.repeat(41) }), /maksimal 40/);
});

// ---------------- #435 ucapan hari besar ----------------

test('ucapanHariBesar: bank ≥12, alias, nama & pengirim, unknown ditolak', () => {
  assert.ok(UCAPAN_DAFTAR.length >= 12);
  const fitri = ucapanHariBesar('Idul Fitri', { nama: 'Bu Rina', dari: 'Keluarga Budi' });
  assert.equal(fitri.acara, 'idul-fitri');
  assert.equal(fitri.nama, 'Idul Fitri');
  assert.match(fitri.formal, /^Kepada Bu Rina,/);
  assert.match(fitri.formal, /— Keluarga Budi$/);
  assert.match(fitri.santai, /^Hai Bu Rina!/);
  assert.match(fitri.teks, /\*Formal:\*/);
  assert.match(fitri.teks, /\*Santai:\*/);
  assert.equal(ucapanHariBesar('lebaran').acara, 'idul-fitri');
  assert.equal(ucapanHariBesar('17 agustus').acara, 'kemerdekaan-ri');
  assert.equal(ucapanHariBesar('NATAL').acara, 'natal');
  const polos = ucapanHariBesar('tahun baru');
  assert.doesNotMatch(polos.formal, /Kepada/);
  assert.match(polos.santai, /tahun baru/);
  assert.throws(() => ucapanHariBesar('arisan keluarga'), /Acara "arisan keluarga" tidak dikenal\. Pilihan: /);
  assert.throws(() => ucapanHariBesar('  '), /wajib diisi/);
  assert.throws(() => ucapanHariBesar('natal', { nama: 'x'.repeat(61) }), /maksimal 60/);
});

// ---------------- #436 checksum ----------------

test('checksumBuat: SHA-256 hello & ukuran byte', () => {
  const h = checksumBuat(Buffer.from('hello'));
  assert.equal(h.sha256, '2cf24dba5fb0a30e26e83b2ac5b9e29e1b161e5c1fa7425e73043362938b9824');
  assert.equal(h.ukuran, 5);
  assert.match(h.teks, /SHA-256/);
  assert.match(h.teks, /5 byte/);
  assert.throws(() => checksumBuat(new Uint8Array(0)), /tidak kosong/, 'file kosong ditolak');
  assert.throws(() => checksumBuat(/** @type {any} */ ('bukan buffer')), /buffer yang tidak kosong/);
});

test('checksumBanding: sama, beda, dan format salah', () => {
  const a = checksumBuat(Buffer.from('hello')).sha256;
  const b = checksumBuat(Buffer.from('halo')).sha256;
  const sama = checksumBanding(a.toUpperCase(), a);
  assert.equal(sama.sama, true, 'hash huruf besar dinormalisasi');
  assert.match(sama.teks, /identik/);
  const beda = checksumBanding(a, b);
  assert.equal(beda.sama, false);
  assert.match(beda.teks, /berbeda/);
  assert.throws(() => checksumBanding('abc', a), /64 karakter/);
  assert.throws(() => checksumBanding(a, 'z'.repeat(64)), /64 karakter/);
});
