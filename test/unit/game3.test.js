// Test paket game3: 13 game tebak/kuis data tanam (#486-#500).
// Sesi per chatId, TTL 10 menit, semua in-memory & tidak persisten.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  GAME3_SESSION_TTL,
  MAKANAN_BANK,
  PROFESI_BANK,
  FILM_BANK,
  HEWAN_BANK,
  LOGO_BANK,
  KABKOTA_BANK,
  TAHUN_BANK,
  WHOAMI_BANK,
  ANAGRAM_BANK,
  RANTAI_KAMUS,
  ANGKA_BATAS_HEBAT,
  makananMulai, makananJawab, makananBatal, formatMakananSoal,
  profesiMulai, profesiJawab, profesiBatal, formatProfesiSoal,
  filmMulai, filmJawab, filmBatal, formatFilmSoal,
  hewanMulai, hewanJawab, hewanBatal, formatHewanSoal,
  logoMulai, logoJawab, logoBatal, formatLogoSoal,
  kabkotaMulai, kabkotaJawab, kabkotaBatal, formatKabkotaSoal,
  campurMulai, campurJawab, campurBatal, formatCampurSoal,
  tahunMulai, tahunJawab, tahunBatal, formatTahunSoal,
  angkaMulai, angkaTebak, angkaAktif, angkaBatal,
  anagramMulai, anagramJawab, anagramSkip, anagramAktif, anagramBatal,
  rantaiMulai, rantaiJawab, rantaiSkor, rantaiBatal,
  daduLempar, koinLempar, formatDadu, formatKoin,
  whoamiMulai, whoamiPetunjuk, whoamiJawab, whoamiAktif, whoamiBatal,
} from '../../src/lib/game3.js';

const nol = () => 0;
/** Huruf opsi untuk jawaban benar dari tampilan soal. @param {any} t @returns {string} */
const hurufKunci = (t) => 'ABC'[t.opsi.indexOf(t.jawabanBenar)];

test('bank MCQ valid: jumlah cukup, opsi 3 unik, kunci di dalam opsi', () => {
  const minimum = [
    [MAKANAN_BANK.length, 25], [PROFESI_BANK.length, 25], [FILM_BANK.length, 20],
    [HEWAN_BANK.length, 25], [LOGO_BANK.length, 20], [KABKOTA_BANK.length, 25],
    [TAHUN_BANK.length, 20], [WHOAMI_BANK.length, 20],
  ];
  for (const [jumlah, batas] of minimum) assert.ok(jumlah >= batas, `bank ${jumlah} < ${batas}`);
  for (const w of WHOAMI_BANK) {
    assert.equal(w.petunjuk.length, 3);
    assert.ok(w.alias.length >= 1, `tokoh ${w.nama} tanpa alias`);
    assert.ok(w.petunjuk.every((p) => p.trim().length > 0));
  }
  for (const t of TAHUN_BANK) {
    assert.ok(Number.isInteger(t.tahun) && t.tahun >= 1000 && t.tahun <= 2999, t.peristiwa);
    assert.ok(t.bahas.trim().length > 0);
  }
  const c = 'bank-cek@g.us';
  const pasangan = [
    [makananMulai, makananBatal], [profesiMulai, profesiBatal], [filmMulai, filmBatal],
    [hewanMulai, hewanBatal], [logoMulai, logoBatal], [kabkotaMulai, kabkotaBatal],
  ];
  for (const [mulaiFn, batalFn] of pasangan) {
    const t = /** @type {any} */ (mulaiFn(c));
    assert.equal(t.opsi.length, 3);
    assert.equal(new Set(t.opsi).size, 3, `opsi dobol: ${t.opsi}`);
    assert.ok(t.opsi.includes(t.jawabanBenar), `kunci bocor: ${t.tanya}`);
    assert.ok(t.bahas.trim().length > 3);
    batalFn(c);
  }
});

test('bank anagram & kamus rantai valid', () => {
  assert.ok(ANAGRAM_BANK.length >= 40, `anagram ${ANAGRAM_BANK.length} kata`);
  assert.equal(new Set(ANAGRAM_BANK).size, ANAGRAM_BANK.length, 'ada kata dobol di anagram');
  for (const kata of ANAGRAM_BANK) {
    assert.ok(kata.length >= 5 && kata.length <= 9, `panjang anagram: ${kata}`);
    assert.ok(/^[a-z]+$/.test(kata), `huruf anagram: ${kata}`);
    assert.ok(RANTAI_KAMUS.includes(kata), `${kata} tidak ada di kamus rantai`);
  }
  assert.ok(RANTAI_KAMUS.length >= 400, `kamus ${RANTAI_KAMUS.length} kata`);
  assert.equal(new Set(RANTAI_KAMUS).size, RANTAI_KAMUS.length, 'ada kata dobol di kamus');
  assert.ok(RANTAI_KAMUS.every((k) => k.length >= 3 && /^[a-z]+$/.test(k)), 'ada kata kamus tidak sah');
});

test('makanan: mulai → jawab benar dari state → maju otomatis; teks opsi; format', () => {
  const c = 'mk1@g.us';
  const t1 = /** @type {any} */ (makananMulai(c, { rand: nol }));
  assert.equal(t1.nomor, 1);
  assert.equal(t1.total, 5);
  const r1 = /** @type {any} */ (makananJawab(c, hurufKunci(t1)));
  assert.equal(r1.benar, true);
  assert.equal(r1.skor.benar, 1);
  assert.equal(r1.skor.salah, 0);
  assert.ok(r1.berikutnya);
  assert.equal(r1.berikutnya.nomor, 2);
  const r2 = /** @type {any} */ (makananJawab(c, r1.berikutnya.jawabanBenar));
  assert.equal(r2.benar, true, 'jawab dengan teks opsi harus diterima');
  assert.equal(r2.jawabanUser, r1.berikutnya.jawabanBenar);
  const format = formatMakananSoal(t1);
  assert.match(format, /◉/);
  assert.match(format, /A\. /);
  assert.match(format, /khas daerah mana\?/);
  assert.match(format, /batal/);
  makananBatal(c);
  assert.equal(makananJawab(c, 'A'), null);
});

test('profesi: dobel mulai ditolak, pilihan ngawur → error, batal', () => {
  const c = 'pr0@g.us';
  profesiMulai(c, { rand: nol });
  assert.throws(() => profesiMulai(c, { rand: nol }), /Masih ada Tebak Profesi/);
  const gagal = /** @type {any} */ (profesiJawab(c, 'Z'));
  assert.match(gagal.error, /Pilihan tidak dikenali/);
  const gagalTeks = /** @type {any} */ (profesiJawab(c, 'ngawur total'));
  assert.match(gagalTeks.error, /Pilihan tidak dikenali/);
  assert.ok(profesiBatal(c));
  assert.equal(profesiBatal(c), false);
  assert.equal(profesiJawab(c, 'A'), null);
});

test('profesi: ronde 2 soal tuntas → selesai & pesan skor', () => {
  const c = 'pr1@g.us';
  const t = /** @type {any} */ (profesiMulai(c, { jumlah: 2, rand: nol }));
  assert.equal(t.total, 2);
  const r1 = /** @type {any} */ (profesiJawab(c, hurufKunci(t)));
  assert.equal(r1.benar, true);
  assert.equal(r1.sisa, 1);
  const r2 = /** @type {any} */ (profesiJawab(c, hurufKunci(r1.berikutnya)));
  assert.equal(r2.selesai, true);
  assert.equal(r2.sisa, 0);
  assert.match(r2.pesan, /Skor: 2\/2/);
  assert.equal(r2.berikutnya, undefined);
  assert.match(formatProfesiSoal(t), /Profesi apa itu\?/);
});

test('film: sinopsis tidak bocor judul, salah lalu benar, sesi habis', () => {
  const c = 'fm1@g.us';
  const t = /** @type {any} */ (filmMulai(c, { jumlah: 1, rand: nol }));
  assert.ok(!t.tanya.toLowerCase().includes(t.jawabanBenar.toLowerCase()), 'sinopsis bocor judul');
  const idxKunci = t.opsi.indexOf(t.jawabanBenar);
  const rSalah = /** @type {any} */ (filmJawab(c, idxKunci === 0 ? 'B' : 'A'));
  assert.equal(rSalah.benar, false);
  assert.ok(rSalah.pembahasan.length > 3);
  assert.equal(filmJawab(c, t.jawabanBenar), null, 'ronde 1 soal harus selesai setelah satu jawaban');
  assert.match(formatFilmSoal(t), /Judul film apa itu\?/);
  assert.ok(filmBatal(c) === false);
});

test('hewan: jawab dengan teks opsi huruf besar diterima', () => {
  const c = 'hw1@g.us';
  const t = /** @type {any} */ (hewanMulai(c, { jumlah: 1, rand: nol }));
  const r = /** @type {any} */ (hewanJawab(c, t.jawabanBenar.toUpperCase()));
  assert.equal(r.benar, true);
  assert.equal(r.jawabanUser, t.jawabanBenar);
  assert.match(formatHewanSoal(t), /Hewan apa itu\?/);
  assert.ok(hewanBatal(c) === false, 'sesi 1 soal sudah selesai');
});

test('logo: deskripsi brand Indonesia, jawab benar, batal di chat lain', () => {
  const c = 'lg1@g.us';
  const t = /** @type {any} */ (logoMulai(c, { jumlah: 2, rand: nol }));
  const r1 = /** @type {any} */ (logoJawab(c, hurufKunci(t)));
  assert.equal(r1.benar, true);
  const r2 = /** @type {any} */ (logoJawab(c, hurufKunci(r1.berikutnya)));
  assert.equal(r2.selesai, true);
  assert.match(r2.pesan, /Skor: 2\/2/);
  assert.match(formatLogoSoal(t), /Brand apa itu\?/);
  const c2 = 'lg2@g.us';
  logoMulai(c2, { rand: nol });
  assert.ok(logoBatal(c2));
  assert.equal(logoJawab(c2, 'A'), null);
});

test('kabkota: kota → provinsi, 3 soal benar semua', () => {
  const c = 'kb1@g.us';
  let t = /** @type {any} */ (kabkotaMulai(c, { jumlah: 3, rand: nol }));
  assert.equal(t.total, 3);
  for (let i = 0; i < 3; i++) {
    const r = /** @type {any} */ (kabkotaJawab(c, hurufKunci(t)));
    assert.equal(r.benar, true, `soal ${i + 1}: ${t.tanya}`);
    t = r.berikutnya || t;
  }
  assert.match(formatKabkotaSoal(t), /provinsi mana\?/);
});

test('tahun: format 4 digit, jawab persis, salah format → error, batal', () => {
  const c = 'th1@g.us';
  const t = /** @type {any} */ (tahunMulai(c, { jumlah: 2, rand: nol }));
  assert.match(formatTahunSoal(t), /Tahun berapa/);
  const gagal = /** @type {any} */ (tahunJawab(c, 'abcd'));
  assert.match(gagal.error, /tahun 4 digit/);
  const gagal5 = /** @type {any} */ (tahunJawab(c, '18903'));
  assert.match(gagal5.error, /tahun 4 digit/);
  const r1 = /** @type {any} */ (tahunJawab(c, String(t.jawabanBenar)));
  assert.equal(r1.benar, true);
  assert.equal(r1.jawabanUser, t.jawabanBenar);
  const r2 = /** @type {any} */ (tahunJawab(c, `taun ${r1.berikutnya.jawabanBenar}`));
  assert.equal(r2.benar, true, 'angka bersarang teks tetap diekstrak');
  assert.equal(r2.selesai, true);
  assert.equal(tahunJawab(c, '1900'), null);
  assert.ok(tahunBatal(c) === false);

  const c2 = 'th2@g.us';
  const t2 = /** @type {any} */ (tahunMulai(c2, { jumlah: 1, rand: nol }));
  const tebakanSalah = t2.jawabanBenar === 1945 ? '1944' : '1945';
  const salah = /** @type {any} */ (tahunJawab(c2, tebakanSalah));
  assert.equal(salah.benar, false);
  assert.equal(salah.jawabanBenar, t2.jawabanBenar);
});

test('angka: petunjuk naik-turun, menang < 8 = hebat, dobel mulai ditolak', () => {
  const c = 'an1@g.us';
  const t = /** @type {any} */ (angkaMulai(c, { rand: nol }));
  assert.equal(t.target, 1);
  assert.equal(t.batasHebat, ANGKA_BATAS_HEBAT);
  assert.throws(() => angkaMulai(c, { rand: nol }), /Masih ada tebak angka/);
  const salah = /** @type {any} */ (angkaTebak(c, 50));
  assert.equal(salah.benar, false);
  assert.equal(salah.arah, 'lebih kecil');
  assert.match(salah.petunjuk, /lebih kecil dari 50/);
  const ngawur = /** @type {any} */ (angkaTebak(c, 'tebak dong'));
  assert.match(ngawur.error, /angka bulat 1-100/);
  const diLuar = /** @type {any} */ (angkaTebak(c, 101));
  assert.match(diLuar.error, /angka bulat 1-100/);
  assert.equal(/** @type {any} */ (angkaAktif(c)).target, 1);
  const menang = /** @type {any} */ (angkaTebak(c, 1));
  assert.equal(menang.benar, true);
  assert.equal(menang.percobaan, 2);
  assert.equal(menang.hebat, true);
  assert.match(menang.pesan, /Hebat/);
  assert.equal(angkaTebak(c, 1), null);
  assert.equal(angkaAktif(c), null);
  assert.equal(angkaBatal(c), false);
});

test('angka: 8 percobaan atau lebih → tidak hebat', () => {
  const c = 'an2@g.us';
  angkaMulai(c, { rand: nol });
  for (const tebakan of [100, 99, 98, 97, 96, 95, 94]) angkaTebak(c, tebakan);
  const menang = /** @type {any} */ (angkaTebak(c, 1));
  assert.equal(menang.benar, true);
  assert.equal(menang.percobaan, 8);
  assert.equal(menang.hebat, false);
});

test('anagram: jawab benar selesai, salah 2x keluar petunjuk, skip ganti kata, batal', () => {
  const c = 'ag1@g.us';
  const t = /** @type {any} */ (anagramMulai(c, { rand: nol }));
  assert.equal(t.jawaban, ANAGRAM_BANK[0]);
  assert.equal(t.huruf.replace(/ /g, '').length, t.panjang);
  const benar = /** @type {any} */ (anagramJawab(c, t.jawaban.toUpperCase()));
  assert.equal(benar.benar, true);
  assert.equal(benar.selesai, true);
  assert.equal(anagramJawab(c, 'apa aja'), null);

  const c2 = 'ag2@g.us';
  const t2 = /** @type {any} */ (anagramMulai(c2, { rand: nol }));
  const s1 = /** @type {any} */ (anagramJawab(c2, 'xxxxx'));
  assert.equal(s1.benar, false);
  assert.equal(s1.petunjuk, '', 'petunjuk belum keluar sebelum 2x salah');
  const s2 = /** @type {any} */ (anagramJawab(c2, 'yyyyy'));
  assert.match(s2.petunjuk, /Huruf pertamanya/);
  assert.ok(s2.petunjuk.includes(t2.jawaban[0].toUpperCase()));
  const lewat = /** @type {any} */ (anagramSkip(c2, { rand: nol }));
  assert.equal(lewat.dilewati, true);
  assert.equal(lewat.jawabanLama, t2.jawaban);
  assert.ok(lewat.jawaban && lewat.jawaban !== lewat.jawabanLama);
  assert.equal(/** @type {any} */ (anagramAktif(c2)).kata, lewat.jawaban);
  assert.ok(anagramBatal(c2));
  assert.equal(anagramAktif(c2), null);
});

test('rantai: sambungan valid, huruf awal salah → Error, repeat → Error, luar kamus diterima, skor per user', () => {
  const c = 'rt1@g.us';
  const t = /** @type {any} */ (rantaiMulai(c, { rand: nol }));
  assert.equal(t.kata, RANTAI_KAMUS[0]);
  assert.throws(() => rantaiMulai(c, { rand: nol }), /Masih ada rantai kata/);

  const terpakai = [t.kata];
  /** Cari kata kamus untuk menyambung; jatuh ke kata buatan bila habis. @param {string} huruf @returns {string} */
  const sambung = (huruf) => RANTAI_KAMUS.find((k) => k.length >= 3 && k[0] === huruf && !terpakai.includes(k)) || `${huruf}zqx`;

  const hurufLain = t.hurufAkhir === 'a' ? 'b' : 'a';
  assert.throws(() => rantaiJawab(c, 'u1', `${hurufLain}zz`), /harus mulai dengan huruf/);

  const k1 = sambung(t.hurufAkhir);
  const r1 = /** @type {any} */ (rantaiJawab(c, 'u1', k1));
  assert.equal(r1.diKamus, RANTAI_KAMUS.includes(k1));
  assert.equal(r1.kata, k1);
  assert.equal(r1.skor.u1, 1);
  terpakai.push(r1.kata);

  const ulang = terpakai.find((k) => k.length >= 3 && k[0] === r1.hurufAkhir);
  assert.ok(ulang, 'harus ada kata terpakai yang cocok huruf sambungan');
  assert.throws(() => rantaiJawab(c, 'u1', ulang), /sudah dipakai/);

  const k2 = sambung(r1.hurufAkhir);
  const r2 = /** @type {any} */ (rantaiJawab(c, 'u2', k2));
  assert.equal(r2.skor.u2, 1);
  assert.equal(r2.skor.u1, 1);
  terpakai.push(r2.kata);

  const status = /** @type {any} */ (rantaiSkor(c));
  assert.equal(status.totalKata, 3);
  assert.equal(status.hurufAkhir, r2.hurufAkhir);
  assert.equal(status.kataTerakhir, r2.kata);
  assert.ok(rantaiBatal(c));
  assert.equal(rantaiJawab(c, 'u1', sambung(status.hurufAkhir)), null);

  const c2 = 'rt2@g.us';
  const t2 = /** @type {any} */ (rantaiMulai(c2, { rand: nol }));
  assert.throws(() => rantaiJawab(c2, 'u9', `${t2.hurufAkhir}x`), /minimal 3 huruf/);
  const buatan = `${t2.hurufAkhir}zqx`;
  const r3 = /** @type {any} */ (rantaiJawab(c2, 'u9', buatan));
  assert.equal(r3.diKamus, false);
  assert.match(r3.catatan, /tidak di kamus, diterima/);
  assert.equal(r3.hurufAkhir, 'x');
  assert.ok(rantaiBatal(c2));
});

test('dadu & koin: deterministik dengan rand stub, validasi rentang', () => {
  const q = () => 0.25;
  const d3 = daduLempar(3, 6, q);
  assert.deepEqual(d3.lemparan, [2, 2, 2]);
  assert.equal(d3.total, 6);
  const d20 = daduLempar(2, 20, () => 0.999);
  assert.deepEqual(d20.lemparan, [20, 20]);
  assert.equal(d20.total, 40);
  assert.match(formatDadu(d3), /Total: 6/);
  assert.match(formatDadu(d3), /d6 × 3/);
  assert.equal(koinLempar(() => 0.1), 'gambar');
  assert.equal(koinLempar(() => 0.5), 'kepala');
  assert.match(formatKoin('gambar'), /GAMBAR/);
  assert.match(formatKoin('kepala'), /KEPALA/);
  assert.throws(() => daduLempar(0), /1-10/);
  assert.throws(() => daduLempar(11), /1-10/);
  assert.throws(() => daduLempar(1, 1), /2-100/);
  assert.throws(() => daduLempar(1, 101), /2-100/);
  assert.equal(daduLempar(1, 6, q).lemparan[0], 2);
});

test('whoami: petunjuk bertahap 3, jawab dengan gelar & kapital, alias diterima', () => {
  const c = 'wa1@g.us';
  const t = /** @type {any} */ (whoamiMulai(c, { rand: nol }));
  assert.equal(t.petunjukKe, 1);
  assert.equal(t.totalPetunjuk, 3);
  assert.throws(() => whoamiMulai(c, { rand: nol }), /Masih ada tebak tokoh/);
  const p2 = /** @type {any} */ (whoamiPetunjuk(c));
  assert.equal(p2.petunjukKe, 2);
  const p3 = /** @type {any} */ (whoamiPetunjuk(c));
  assert.equal(p3.petunjukKe, 3);
  const p4 = /** @type {any} */ (whoamiPetunjuk(c));
  assert.equal(p4.habis, true);
  assert.equal(p4.petunjukKe, 3);
  const salah = /** @type {any} */ (whoamiJawab(c, 'siapa hayo'));
  assert.equal(salah.benar, false);
  assert.equal(/** @type {any} */ (whoamiAktif(c)).nama, t.nama);
  const benar = /** @type {any} */ (whoamiJawab(c, `Ir. H. ${t.nama.toUpperCase()}`));
  assert.equal(benar.benar, true, 'gelar harus dibuang saat mencocokkan');
  assert.equal(benar.nama, t.nama);
  assert.equal(whoamiJawab(c, 'x'), null);
  assert.equal(whoamiBatal(c), false);

  const c2 = 'wa2@g.us';
  whoamiMulai(c2, { rand: nol });
  const aktif = /** @type {any} */ (whoamiAktif(c2));
  const tokoh = WHOAMI_BANK.find((w) => w.nama === aktif.nama) || WHOAMI_BANK[0];
  const r = /** @type {any} */ (whoamiJawab(c2, tokoh.alias[0]));
  assert.equal(r.benar, true, `alias ${tokoh.alias[0]} harus diterima untuk ${tokoh.nama}`);
  assert.equal(whoamiAktif(c2), null);
});

test('campur: 5 soal dari bank gabungan, rating keluar saat selesai', () => {
  const c = 'cp1@g.us';
  const pola = /khas daerah mana|Profesi apa|Judul film|Hewan apa|Tahun berapa/i;
  let t = /** @type {any} */ (campurMulai(c, { rand: nol }));
  assert.equal(t.total, 5);
  const jenis = new Set();
  for (let i = 0; i < 5; i++) {
    assert.ok(pola.test(t.tanya), `tanya tidak dikenali: ${t.tanya}`);
    jenis.add((t.tanya.match(/khas daerah mana|Profesi apa|Judul film|Hewan apa|Tahun berapa/i) || ['?'])[0]);
    const r = /** @type {any} */ (campurJawab(c, t.jawabanBenar));
    if (i < 4) {
      assert.ok(r.berikutnya, 'harus maju otomatis');
      t = r.berikutnya;
    } else {
      assert.equal(r.selesai, true);
      assert.ok(r.rating, 'rating harus ada untuk kuis campuran');
      assert.match(r.pesan, /Skor: 5\/5/);
    }
  }
  assert.ok(jenis.size >= 3, `soal campur cuma ${jenis.size} jenis: ${[...jenis]}`);
  assert.match(formatCampurSoal(t), /Balas huruf A-C/);
  assert.equal(campurJawab(c, 'A'), null);
  assert.equal(campurBatal(c), false);
});

test('sesi kedaluwarsa sesuai TTL 10 menit', () => {
  assert.equal(GAME3_SESSION_TTL, 10 * 60_000);
  const c = 'ttl@g.us';
  const now = 1_700_000_000_000;
  const t = /** @type {any} */ (rantaiMulai(c, { rand: nol, now }));
  assert.equal(rantaiJawab(c, 'u1', `${t.kata}q`, now + GAME3_SESSION_TTL), null, 'sesi harus hangus setelah TTL');
  const t2 = /** @type {any} */ (rantaiMulai(c, { rand: nol, now: now + GAME3_SESSION_TTL }));
  assert.ok(t2.kata, 'sesi lama terhapus, mulai ulang harus berhasil');
  assert.ok(rantaiBatal(c));
});
