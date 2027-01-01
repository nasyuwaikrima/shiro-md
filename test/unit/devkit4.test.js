// Test devkit4 (#446-#455): meta tag SEO/OG, cek & optimasi gambar (sharp),
// SVG ke PNG, kode diagram Mermaid, nomor telepon E.164, lorem ipsum Indonesia,
// terbilang Rupiah, angka Romawi, Base32/Base58/ROT13, dan template .env.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import sharp from 'sharp';
import * as dk from '../../src/lib/devkit4.js';

/** @param {number} lebar @param {number} tinggi @param {boolean} bising @returns {Promise<Buffer>} */
async function buatPng(lebar, tinggi, bising) {
  const data = bising ? randomBytes(lebar * tinggi * 3) : Buffer.alloc(lebar * tinggi * 3, 200);
  return sharp(data, { raw: { width: lebar, height: tinggi, channels: 3 } }).png().toBuffer();
}

test('metaSeoBuat: tag meta lengkap, peringatan panjang, validasi kosong', () => {
  const out = dk.metaSeoBuat({
    judul: 'Toko Kue Nusantara',
    deskripsi: 'Kue basah & kering pesan antar harian.',
    url: 'https://tokokue.id/produk',
    gambar: 'https://tokokue.id/gambar/kue.png',
    situs: 'Toko Kue Nusantara',
    penulis: 'Rina',
    keywords: ['kue basah', 'kue kering', 'pes antar'],
  });
  assert.match(out, /<title>Toko Kue Nusantara<\/title>/);
  assert.match(out, /<meta name="description" content="Kue basah &amp; kering pesan antar harian\.">/);
  assert.match(out, /<meta property="og:title" content="Toko Kue Nusantara">/);
  assert.match(out, /<meta property="og:type" content="website">/);
  assert.match(out, /<meta property="og:url" content="https:\/\/tokokue\.id\/produk">/);
  assert.match(out, /<meta property="og:image" content="https:\/\/tokokue\.id\/gambar\/kue\.png">/);
  assert.match(out, /<meta name="twitter:card" content="summary_large_image">/);
  assert.match(out, /<meta name="keywords" content="kue basah, kue kering, pes antar">/);
  assert.match(out, /<link rel="canonical" href="https:\/\/tokokue\.id\/produk">/);
  assert.match(out, /<meta name="author" content="Rina">/);

  const panjang = dk.metaSeoBuat({ judul: 'J'.repeat(80), deskripsi: 'D'.repeat(200) });
  assert.match(panjang, /<!-- Peringatan SEO: judul 80 karakter .* deskripsi 200 karakter/);
  assert.match(panjang, /<meta name="twitter:card" content="summary">/);
  assert.throws(() => dk.metaSeoBuat({ deskripsi: 'ada' }), /Judul wajib diisi/);
  assert.throws(() => dk.metaSeoBuat({ judul: 'ada' }), /Deskripsi wajib diisi/);
});

test('gambarCek: metadata PNG 5x5, rekomendasi kompres/webp/resize, buffer rusak', async () => {
  const kecil = await buatPng(5, 5, false);
  const cek = await dk.gambarCek(kecil);
  assert.equal(cek.format, 'png');
  assert.equal(cek.lebar, 5);
  assert.equal(cek.tinggi, 5);
  assert.equal(cek.byte, kecil.length);
  assert.deepEqual(cek.rekomendasi, ['Ukuran dan format sudah ideal untuk web.']);

  const bising = await buatPng(600, 600, true);
  assert.ok(bising.length > 200 * 1024, 'PNG noise harus di atas 200 KB untuk uji rekomendasi');
  const cekBesar = await dk.gambarCek(bising);
  assert.ok(cekBesar.rekomendasi.some((r) => r.includes('kompres')), JSON.stringify(cekBesar.rekomendasi));
  assert.ok(cekBesar.rekomendasi.some((r) => r.includes('WebP')));

  const lebar = await buatPng(2000, 10, false);
  const cekLebar = await dk.gambarCek(lebar);
  assert.ok(cekLebar.rekomendasi.some((r) => r.includes('resize') && r.includes('1920px')));

  await assert.rejects(() => dk.gambarCek(Buffer.from('ini bukan gambar')), /Gambar tidak valid atau rusak/);
  await assert.rejects(() => dk.gambarCek(Buffer.alloc(0)), /harus Buffer\/Uint8Array/);
});

test('gambarOptim: hasil WebP, resize tanpa memperbesar, validasi opsi', async () => {
  const lebar = await buatPng(2000, 100, false);
  const hasil = await dk.gambarOptim(lebar);
  const meta = await sharp(hasil).metadata();
  assert.equal(meta.format, 'webp');
  assert.equal(meta.width, 1600);

  const kecil = await buatPng(100, 50, false);
  const tetap = await sharp(await dk.gambarOptim(kecil, { lebarMax: 1600 })).metadata();
  assert.equal(tetap.width, 100, 'tanpa enlargement');

  const khusus = await sharp(await dk.gambarOptim(lebar, { lebarMax: 800, kualitas: 50 })).metadata();
  assert.equal(khusus.width, 800);

  await assert.rejects(() => dk.gambarOptim(Buffer.from('rusak')), /gagal dioptimasi|tidak valid/);
  await assert.rejects(() => dk.gambarOptim(kecil, { lebarMax: 3 }), /lebarMax harus/);
  await assert.rejects(() => dk.gambarOptim(kecil, { kualitas: 101 }), /kualitas harus/);
});

test('svgKePng: render SVG ke PNG dengan lebar diatur, SVG rusak ditolak', async () => {
  const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="200" height="100"><rect width="200" height="100" fill="#123456"/></svg>';
  const png = await dk.svgKePng(svg, { lebar: 512 });
  assert.equal(png[0], 0x89);
  assert.equal(png.toString('ascii', 1, 4), 'PNG');
  const meta = await sharp(png).metadata();
  assert.equal(meta.format, 'png');
  assert.equal(meta.width, 512);
  assert.equal(meta.height, 256);

  const bawaan = await sharp(await dk.svgKePng(svg)).metadata();
  assert.equal(bawaan.width, 1024, 'lebar default 1024');

  await assert.rejects(() => dk.svgKePng('<svg xmlns="http://www.w3.org/2000/svg"><rect'), /SVG rusak/);
  await assert.rejects(() => dk.svgKePng(''), /String SVG wajib diisi/);
  await assert.rejects(() => dk.svgKePng(svg, { lebar: 0 }), /lebar harus/);
});

test('mermaidBuat: flow dengan label, sequence, pie, dan jenis tak dikenal', () => {
  const flow = dk.mermaidBuat('flow', ['A->B', 'Mulai[Proses awal] -> Cek{Lulus?}', 'Cek -> D']);
  assert.match(flow, /^graph TD/);
  assert.match(flow, /Mulai\[Proses awal\]/);
  assert.match(flow, /Cek\{Lulus\?\}/);
  assert.match(flow, /A --> B/);
  assert.match(flow, /Mulai --> Cek/);

  const seq = dk.mermaidBuat('sequence', ['Alice->Bob: Halo', 'Bob-->Alice: Balasan']);
  assert.match(seq, /^sequenceDiagram/);
  assert.match(seq, /Alice->>Bob: Halo/);
  assert.match(seq, /Bob->>Alice: Balasan/);

  const pie = dk.mermaidBuat('pie', ['Java: 40', 'Python: 35', 'Lainnya: 25']);
  assert.match(pie, /^pie/);
  assert.match(pie, /"Java" : 40/);

  assert.throws(() => dk.mermaidBuat('gantt', ['x']), /tidak dikenal\. Pilihan: flow, sequence, pie\./);
  assert.throws(() => dk.mermaidBuat('flow', []), /wajib array/);
  assert.throws(() => dk.mermaidBuat('flow', ['A B']), /tidak valid/);
  assert.throws(() => dk.mermaidBuat('sequence', ['Halo saja']), /tidak valid/);
  assert.throws(() => dk.mermaidBuat('pie', ['tanpa angka']), /tidak valid/);
});

test('telponFormat: E.164, nasional, deteksi negara, dan nomor invalid', () => {
  const id = dk.telponFormat('+62 812-3456-7890');
  assert.deepEqual(
    { e164: id.e164, nasional: id.nasional, negara: id.negara, valid: id.valid },
    { e164: '+6281234567890', nasional: '081234567890', negara: 'ID', valid: true },
  );
  assert.equal(dk.telponFormat('081234567890').e164, '+6281234567890', 'awalan 0 diganti kode negara');
  assert.equal(dk.telponFormat('081234567890').kodeNegara, '62');
  assert.equal(dk.telponFormat('8123456789').e164, '+628123456789', 'tanpa awalan diberi 62');

  assert.equal(dk.telponFormat('14155551234').negara, 'US');
  assert.equal(dk.telponFormat('14155551234').nasional, '4155551234');
  assert.equal(dk.telponFormat('+44 7911 123456').negara, 'UK');
  assert.equal(dk.telponFormat('+44 7911 123456').nasional, '07911123456');
  assert.equal(dk.telponFormat('60123456789').negara, 'MY');
  assert.equal(dk.telponFormat('6591234567').negara, 'SG');
  assert.equal(dk.telponFormat('966512345678').negara, 'SA', 'kode 3 digit menang');
  assert.equal(dk.telponFormat('919876543210').negara, 'IN');

  const pendek = dk.telponFormat('123456');
  assert.equal(pendek.valid, false);
  assert.match(pendek.alasan, /terlalu pendek/);
  const panjang = dk.telponFormat('6281234567890123456');
  assert.equal(panjang.valid, false);
  assert.match(panjang.alasan, /terlalu panjang/);

  assert.throws(() => dk.telponFormat('   '), /Nomor telepon wajib diisi/);
  assert.throws(() => dk.telponFormat('812', '999'), /tidak dikenal/);
});

test('loremBuat: jumlah paragraf, seedable rand, dan validasi', () => {
  const teks = dk.loremBuat({ paragraf: 3, kalimatPerParagraf: 2 });
  assert.equal(teks.split('\n\n').length, 3);
  assert.ok(teks.split('\n\n').every((p) => p.split('. ').length === 2 && p.endsWith('.')));

  const buatRand = () => {
    let s = 42;
    return () => {
      s = (s * 1103515245 + 12345) % 2147483648;
      return s / 2147483648;
    };
  };
  const a = dk.loremBuat({ paragraf: 1, kalimatPerParagraf: 3, rand: buatRand() });
  const b = dk.loremBuat({ paragraf: 1, kalimatPerParagraf: 3, rand: () => 0.5 });
  const c = dk.loremBuat({ paragraf: 1, kalimatPerParagraf: 3, rand: buatRand() });
  assert.equal(a, c, 'rand sama menghasilkan teks sama');
  assert.notEqual(a, b, 'rand beda menghasilkan teks beda');
  const kalimat = b.split('. ')[0];
  assert.ok(/^[A-Z]/.test(kalimat), 'huruf awal kapital');
  assert.ok(kalimat.split(' ').length >= 6 && kalimat.split(' ').length <= 12);

  assert.throws(() => dk.loremBuat({ paragraf: 0 }), /paragraf harus/);
  assert.throws(() => dk.loremBuat({ kalimatPerParagraf: 99 }), /kalimatPerParagraf harus/);
});

test('terbilang & terbilangRupiah: seratus/seribu, blok besar, desimal ditolak', () => {
  assert.equal(dk.terbilang(0), 'nol');
  assert.equal(dk.terbilang(1), 'satu');
  assert.equal(dk.terbilang(11), 'sebelas');
  assert.equal(dk.terbilang(15), 'lima belas');
  assert.equal(dk.terbilang(20), 'dua puluh');
  assert.equal(dk.terbilang(100), 'seratus');
  assert.equal(dk.terbilang(111), 'seratus sebelas');
  assert.equal(dk.terbilang(1000), 'seribu');
  assert.equal(dk.terbilang(1100), 'seribu seratus');
  assert.equal(dk.terbilang(2100), 'dua ribu seratus');
  assert.equal(dk.terbilang(123456), 'seratus dua puluh tiga ribu empat ratus lima puluh enam');
  assert.equal(dk.terbilang(1_000_000), 'satu juta');
  assert.equal(dk.terbilang(10_000_000), 'sepuluh juta');
  assert.equal(dk.terbilang(2_500_000_000), 'dua miliar lima ratus juta');
  assert.equal(dk.terbilang(1e12), 'satu triliun');
  const maks = dk.terbilang(999_999_999_999_999);
  assert.ok(maks.startsWith('sembilan ratus sembilan puluh sembilan triliun'));
  assert.ok(maks.endsWith('sembilan'));

  assert.throws(() => dk.terbilang(1500.5), /bilangan bulat/);
  assert.throws(() => dk.terbilang(-5), /0 sampai/);
  assert.throws(() => dk.terbilang(1e15), /0 sampai/);

  assert.equal(
    dk.terbilangRupiah(150000),
    'Rp 150.000 (terbilang seratus lima puluh ribu rupiah)',
  );
});

test('angka Romawi: round-trip 1-3999 dan validasi', () => {
  assert.equal(dk.angkaKeRomawi(2026), 'MMXXVI');
  assert.equal(dk.angkaKeRomawi(4), 'IV');
  assert.equal(dk.angkaKeRomawi(9), 'IX');
  assert.equal(dk.angkaKeRomawi(1994), 'MCMXCIV');
  assert.equal(dk.angkaKeRomawi(3999), 'MMMCMXCIX');
  for (let n = 1; n <= 3999; n++) {
    assert.equal(dk.romawiKeAngka(dk.angkaKeRomawi(n)), n, `round-trip ${n}`);
  }
  assert.equal(dk.romawiKeAngka('mcmxciv'), 1994, 'huruf kecil dinormalisasi');
  assert.throws(() => dk.angkaKeRomawi(0), /1-3999/);
  assert.throws(() => dk.angkaKeRomawi(4000), /1-3999/);
  assert.throws(() => dk.angkaKeRomawi(1.5), /1-3999/);
  assert.throws(() => dk.romawiKeAngka('IIII'), /bukan angka Romawi/);
  assert.throws(() => dk.romawiKeAngka('ABC'), /bukan angka Romawi/);
  assert.throws(() => dk.romawiKeAngka(''), /wajib diisi/);
});

test('Base32/Base58/ROT13: round-trip, padding opsional, decode invalid', () => {
  const vektor32 = [
    { teks: 'halo dunia' }, { teks: 'a' }, { teks: 'ab' }, { teks: 'abc' },
    { teks: 'abcd' }, { teks: 'abcde' }, { teks: 'ñáéíóú 123!' },
  ];
  for (const { teks } of vektor32) {
    const bytes = Buffer.from(teks, 'utf8');
    const dgn = dk.base32Encode(bytes);
    const tanpa = dk.base32Encode(bytes, { padding: false });
    assert.equal(dk.base32Decode(dgn).toString('utf8'), teks, `round-trip base32 "${teks}"`);
    assert.equal(dk.base32Decode(tanpa).toString('utf8'), teks, `base32 tanpa padding "${teks}"`);
    if (teks) assert.ok(dgn.startsWith(tanpa), 'versi padding = versi tanpa + "="');
  }
  assert.equal(dk.base32Encode('f'), 'MY======');
  assert.throws(() => dk.base32Decode('A1B2'), /Base32 tidak valid/);
  assert.throws(() => dk.base32Decode(''), /butuh string/);

  const vektor58 = ['halo dunia', 'a', 'shiro-md', 'ñ 123!', ' \t~'];
  for (const teks of vektor58) {
    assert.equal(dk.base58Decode(dk.base58Encode(teks)).toString('utf8'), teks, `round-trip base58 "${teks}"`);
  }
  assert.equal(dk.base58Decode(dk.base58Encode(Buffer.from([0, 0, 255]))).toString('hex'), '0000ff', 'byte nol depan jadi "1"');
  assert.ok(dk.base58Encode(Buffer.from([0, 0, 255])).startsWith('11'));
  assert.equal(dk.base58Encode('hello'), 'Cn8eVZg', 'vektor dikenal Bitcoin alphabet');
  assert.throws(() => dk.base58Decode('0OIl'), /Base58 tidak valid/);
  assert.throws(() => dk.base58Decode(''), /butuh string/);

  assert.equal(dk.rot13('Halo, Dunia!'), 'Unyb, Qhavn!');
  assert.equal(dk.rot13(dk.rot13('rahasia 123')), 'rahasia 123', 'rot13 simetris');
});

test('envTemplate: enam stack dengan seksi komentar, unknown ditolak', () => {
  for (const stack of ['node', 'next', 'laravel', 'django', 'flask', 'go']) {
    const isi = dk.envTemplate(stack);
    assert.match(isi, /^# =+$/m, `header ${stack}`);
    assert.match(isi, /# File \.env contoh — /);
    assert.match(isi, /# --- /, `seksi komentar ${stack}`);
    assert.match(isi, /PORT=/, `PORT ada di ${stack}`);
    assert.match(isi, /DATABASE_URL=|DB_DATABASE=/, `database ada di ${stack}`);
    assert.match(isi, /API_KEY=|SECRET_KEY=|JWT_SECRET=|APP_KEY=/, `kunci rahasia ada di ${stack}`);
    assert.match(isi, /Jangan commit \.env ke git\./);
  }
  const laravel = dk.envTemplate('laravel');
  assert.match(laravel, /APP_ENV=local/);
  assert.match(laravel, /QUEUE_CONNECTION=sync/);
  assert.equal(dk.envTemplate('NEXT') === dk.envTemplate('next'), true, 'nama stack tidak peka huruf besar');

  assert.throws(() => dk.envTemplate('ruby'), /tidak dikenal\. Pilihan: node, next, laravel, django, flask, go\./);
  assert.throws(() => dk.envTemplate(''), /tidak dikenal/);
});

