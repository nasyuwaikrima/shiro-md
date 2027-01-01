// Test devkit2: 10 util developer lanjutan (chord, SRT, JSON Schema, regex bank,
// SQL, user-agent, WCAG, dummy data, grafik ASCII, mock API).
import { test } from 'node:test';
import assert from 'node:assert/strict';

import {
  transposeChord, chordList, srtKeTeks, teksKeSrt, jsonValidate,
  regexCari, regexTes, sqlFormat, uaParse, hexKeLum, kontrasWCAG,
  dummyData, grafikAscii, sparkline, mockApi, mockResponse,
} from '../../src/lib/devkit2.js';

/** LCG deterministik untuk injeksi rand. @returns {() => number} */
function buatRand() {
  let s = 42;
  return () => (s = (s * 9301 + 49297) % 233280) / 233280;
}

// ---------------- #280 Chord ----------------

test('transposeChord: C→D naik, minor, turun pakai mol, slash bass, dan validasi', () => {
  assert.equal(transposeChord('C D E F G', 2, { naik: true }), 'D E F# G A');
  assert.equal(transposeChord('Am Dm Em', 2, { naik: true }), 'Bm Em F#m');
  assert.equal(transposeChord('C D E', 2, { naik: false }), 'Bb C D');
  assert.equal(transposeChord('G/B', 2), 'A/C#');
  assert.equal(transposeChord('Cmaj7 G7 F#m', 0), 'Cmaj7 G7 F#m');
  assert.equal(transposeChord('C\nG', 2, { naik: true }), 'D\nA');
  assert.throws(() => transposeChord('C', 12), /-11\.\.11/);
  assert.throws(() => transposeChord('C', /** @type {any} */ ('dua')), /-11\.\.11/);
  assert.throws(() => transposeChord('', 2), /kosong/);
});

test('chordList: unik, urut kemunculan, kata biasa diabaikan', () => {
  assert.deepEqual(chordList('Am F C G\nC G Am F'), ['Am', 'F', 'C', 'G']);
  assert.deepEqual(chordList('Cmaj7 Dsus4 Bb'), ['Cmaj7', 'Dsus4', 'Bb']);
  assert.deepEqual(chordList('BAD news'), []);
  assert.throws(() => chordList('   '), /kosong/);
});

// ---------------- #282 SRT ----------------

test('SRT: teksKeSrt valid, round-trip, dan SRT invalid ditolak', () => {
  const teks = 'Halo dunia\n\nBaris kedua';
  const srt = teksKeSrt(teks);
  assert.match(srt, /^1\n00:00:00,000 --> 00:00:03,000\nHalo dunia\n\n2\n00:00:03,000 --> 00:00:06,000\nBaris kedua$/);
  assert.equal(srtKeTeks(srt), teks);
  assert.equal(teksKeSrt('satu', { durasiDetik: 10 }), '1\n00:00:00,000 --> 00:00:10,000\nsatu');
  assert.throws(() => srtKeTeks('cuma teks tanpa timestamp'), /SRT tidak valid/);
  assert.throws(() => srtKeTeks(''), /kosong/);
  assert.throws(() => teksKeSrt('x', { durasiDetik: -1 }), /Durasi/);
});

// ---------------- #293 JSON Schema ----------------

test('jsonValidate: 3 error path-aware, valid, skema array, dan schema salah', () => {
  const skema = {
    type: 'object',
    required: ['nama', 'umur', 'email'],
    properties: { nama: { type: 'string' }, umur: { type: 'number' }, email: { type: 'string' } },
  };
  const hasil = jsonValidate({ nama: 7, umur: 'lima', email: true }, skema);
  assert.equal(hasil.valid, false);
  assert.deepEqual(hasil.errors, ['data.nama harus string.', 'data.umur harus number.', 'data.email harus string.']);
  const ok = jsonValidate({ nama: 'Budi', umur: 25, email: 'budi@mail.com' }, skema);
  assert.deepEqual(ok, { valid: true, errors: [] });
  const errArr = jsonValidate([1, 'x'], { type: 'array', items: { type: 'number' }, minItems: 2 });
  assert.deepEqual(errArr.errors, ['data[1] harus number.']);
  const errRange = jsonValidate({ umur: 5 }, { type: 'object', properties: { umur: { type: 'number', minimum: 17 } } });
  assert.deepEqual(errRange.errors, ['data.umur harus minimal 17.']);
  assert.throws(() => jsonValidate({}, /** @type {any} */ (null)), /Schema/);
});

// ---------------- #294 Regex bank ----------------

test('regexCari & regexTes: lookup, match, no-match, dan error daftar pilihan', () => {
  const email = regexCari('email');
  assert.equal(email.nama, 'email');
  assert.ok(email.regex.test('budi@mail.com'));
  assert.equal(regexTes('email', 'hubungi budi@mail.com ya').match, true);
  assert.equal(regexTes('email', 'tanpa alamat').match, false);
  assert.equal(regexTes('ipv4', 'gateway 192.168.1.1 aktif').match, true);
  assert.throws(() => regexCari('tidak-ada'), /Pilihan:/);
  assert.throws(() => regexTes('tidak-ada', 'x'), /Pilihan:/);
});

// ---------------- #295 SQL ----------------

test('sqlFormat: keyword naik, newline sebelum klausa, indent AND, string utuh', () => {
  const out = sqlFormat("select nama, umur from siswa where umur > 17 and kelas = 'IPA' order by nama");
  assert.match(out, /^SELECT nama, umur\nFROM siswa\nWHERE umur > 17\n  AND kelas = 'IPA'\nORDER BY nama$/);
  const update = sqlFormat("update produk set stok = 5 where id = 'p1'");
  assert.match(update, /^UPDATE produk\nSET stok = 5\nWHERE id = 'p1'$/);
  assert.throws(() => sqlFormat('   '), /kosong/);
});

// ---------------- #296 User-Agent ----------------

test('uaParse: Chrome desktop, bot googlebot, dan unknown tanpa error', () => {
  const chrome = uaParse('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36');
  assert.equal(chrome.browser, 'Chrome');
  assert.equal(chrome.versi, '120.0.0.0');
  assert.equal(chrome.os, 'Windows');
  assert.equal(chrome.perangkat, 'desktop');
  assert.equal(chrome.bot, false);
  const bot = uaParse('Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)');
  assert.equal(bot.bot, true);
  assert.equal(bot.perangkat, 'bot');
  assert.equal(bot.browser, 'Googlebot');
  const asing = uaParse('KlienMisterius/9.9');
  assert.equal(asing.browser, 'unknown');
  assert.equal(asing.perangkat, 'unknown');
  assert.equal(uaParse('').browser, 'unknown');
});

// ---------------- #297 WCAG ----------------

test('kontrasWCAG: hitam-putih 21 AAA dan abu gagal teks normal', () => {
  const hitam = kontrasWCAG('#000000', '#ffffff');
  assert.equal(hitam.rasio, 21);
  assert.equal(hitam.level, 'AAA');
  assert.equal(hitam.lulusTeksNormal, true);
  assert.equal(hitam.lulusTeksBesar, true);
  const abu = kontrasWCAG('#777777', '#ffffff');
  assert.ok(abu.rasio < 4.5);
  assert.equal(abu.level, 'AA-large');
  assert.equal(abu.lulusTeksNormal, false);
  assert.equal(abu.lulusTeksBesar, true);
  assert.equal(hexKeLum('#000000'), 0);
  assert.ok(Math.abs(hexKeLum('#ffffff') - 1) < 1e-9);
  assert.throws(() => kontrasWCAG('#12345', '#ffffff'), /HEX/);
});

// ---------------- #298 Dummy data ----------------

test('dummyData: 10 item lengkap, hp 628, email dari nama, dan validasi field', () => {
  const data = dummyData({
    jumlah: 10,
    fields: ['nama', 'email', 'hp', 'alamat', 'umur', 'tanggal', 'perusahaan'],
    rand: buatRand(),
  });
  assert.equal(data.length, 10);
  for (const item of data) {
    assert.match(String(item.nama), /^[A-Z][a-z]+ [A-Z][a-z]+$/);
    assert.match(String(item.email), /^[a-z]+\.[a-z]+\d{2}@(gmail\.com|yahoo\.co\.id|mail\.co\.id)$/);
    assert.match(String(item.hp), /^628\d{8}$/);
    assert.match(String(item.alamat), /^Jl\. .+ No\.\d+, .+ \d{5}$/);
    const umur = Number(item.umur);
    assert.ok(Number.isInteger(umur) && umur >= 17 && umur <= 70);
    assert.match(String(item.tanggal), /^202[0-7]-\d{2}-\d{2}$/);
    assert.match(String(item.perusahaan), /^(PT|CV) /);
  }
  assert.throws(() => dummyData({ jumlah: 0 }), /1-100/);
  assert.throws(() => dummyData({ jumlah: 5, fields: ['omong'] }), /Pilihan/);
});

// ---------------- #299 Grafik ASCII ----------------

test('grafikAscii & sparkline: jumlah baris sesuai tinggi, sumbu nilai, dan validasi', () => {
  const out = grafikAscii({ data: [0, 5, 10], tinggi: 6 });
  const baris = out.split('\n');
  assert.equal(baris.length, 6);
  assert.ok(baris[0].includes('10'));
  assert.ok(out.includes('█'));
  assert.ok(out.includes('░'));
  const berlabel = grafikAscii({ data: [1, 2], tinggi: 6, label: ['a', 'bb'] });
  assert.ok(berlabel.split('\n')[6].includes('bb'));
  assert.equal(grafikAscii({ data: [4, 4], tinggi: 6 }).split('\n').length, 6);
  assert.throws(() => grafikAscii({ data: [1, -2] }), /≥ 0/);
  assert.throws(() => grafikAscii({ data: Array(41).fill(1) }), /40 bar/);
  assert.throws(() => grafikAscii({ data: [1], tinggi: 5 }), /6-20/);
  const spark = sparkline([1, 2, 3, 4]);
  assert.equal(spark.length, 4);
  assert.equal(spark[3], '█');
  assert.notEqual(spark[0], '█');
  assert.throws(() => sparkline([]), /kosong/);
});

// ---------------- #300 Mock API ----------------

test('mockApi & mockResponse: tipe sesuai skema, path invalid ditolak', () => {
  const skema = {
    path: '/api/siswa',
    method: 'GET',
    fields: [
      { nama: 'nama', tipe: 'nama' },
      { nama: 'email', tipe: 'email' },
      { nama: 'umur', tipe: 'angka' },
      { nama: 'aktif', tipe: 'boolean' },
      { nama: 'dibuat', tipe: 'tanggal' },
      { nama: 'id', tipe: 'uuid' },
    ],
  };
  const body = mockApi(skema, { rand: buatRand() });
  assert.equal(typeof body.nama, 'string');
  assert.match(String(body.email), /@/);
  assert.equal(typeof body.umur, 'number');
  assert.equal(typeof body.aktif, 'boolean');
  assert.match(String(body.dibuat), /^\d{4}-\d{2}-\d{2}$/);
  assert.match(String(body.id), /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  const res = mockResponse({ path: '/api/cepat', fields: [{ nama: 'angka', tipe: 'angka' }] });
  assert.equal(res.status, 200);
  assert.equal(typeof res.body.angka, 'number');
  assert.throws(() => mockApi({ path: 'api/tanpa-slash', fields: [{ nama: 'x', tipe: 'angka' }] }), /diawali/);
  assert.throws(() => mockApi({ path: '/ok', fields: [{ nama: 'x', tipe: 'bintang' }] }), /Pilihan/);
  assert.throws(() => mockApi({ path: '/ok' }), /Fields/);
});
