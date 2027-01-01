// Test game tambahan: bank wordle/hangman, feedback duplikat, siklus
// menang/kalah, kuis kilat nyawa, gerakPapan murni, dan ular tangga 2 pemain.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  WORDLE_BANK,
  HANGMAN_BANK,
  ULAR,
  TANGGA,
  wordleBaru,
  wordleAktif,
  wordleTebak,
  wordleStatus,
  wordleFeedback,
  hangmanBaru,
  hangmanAktif,
  hangmanTebak,
  hangmanGambar,
  buatSoalKilat,
  matKilatBaru,
  matKilatAktif,
  matKilatJawab,
  gerakPapan,
  ularTanggaBaru,
  ularTanggaAktif,
  ularTanggaLempar,
  ularTanggaStatus,
} from '../../src/lib/games-more.js';

const nol = () => 0;

/** Jumlahkan teks soal kilat tanpa eval. */
function nilai(teks) {
  const gabung = teks.match(/\((\d+) × (\d+)\) \+ (\d+)/);
  if (gabung) return Number(gabung[1]) * Number(gabung[2]) + Number(gabung[3]);
  const kali = teks.match(/^(\d+) × (\d+)$/);
  if (kali) return Number(kali[1]) * Number(kali[2]);
  const kurang = teks.match(/^(\d+) − (\d+)$/);
  if (kurang) return Number(kurang[1]) - Number(kurang[2]);
  const tambah = teks.match(/^(\d+) \+ (\d+)$/);
  if (tambah) return Number(tambah[1]) + Number(tambah[2]);
  throw new Error(`Teks soal tak dikenal: ${teks}`);
}

test('bank wordle: semua 5 huruf kecil, unik, minimal 60', () => {
  assert.ok(WORDLE_BANK.length >= 60, `bank ${WORDLE_BANK.length} kata`);
  assert.ok(new Set(WORDLE_BANK).size === WORDLE_BANK.length);
  assert.ok(WORDLE_BANK.every((k) => /^[a-z]{5}$/.test(k)), 'ada kata tidak 5 huruf a-z');
});

test('bank hangman: minimal 40 soal, 4 kategori terisi, kata unik', () => {
  assert.ok(HANGMAN_BANK.length >= 40, `bank ${HANGMAN_BANK.length} soal`);
  const kategoriValid = new Set(['hewan', 'buah', 'kota', 'pekerjaan']);
  assert.ok(HANGMAN_BANK.every((s) => kategoriValid.has(s.kategori)));
  assert.ok(HANGMAN_BANK.every((s) => /^[a-z]{3,}$/.test(s.kata)));
  assert.ok(new Set(HANGMAN_BANK.map((s) => s.kata)).size === HANGMAN_BANK.length);
  for (const k of kategoriValid) {
    assert.ok(HANGMAN_BANK.some((s) => s.kategori === k), `kategori ${k} kosong`);
  }
});

test('peta ular tangga: minimal 6 ular & 6 tangga, tidak bertabrakan', () => {
  const kepalaUlar = Object.keys(ULAR).map(Number);
  const kakiTangga = Object.keys(TANGGA).map(Number);
  assert.ok(kepalaUlar.length >= 6);
  assert.ok(kakiTangga.length >= 6);
  const semua = [...kepalaUlar, ...kakiTangga, ...Object.values(ULAR), ...Object.values(TANGGA)];
  assert.ok(semua.every((n) => n >= 2 && n <= 99));
  assert.ok(new Set(semua).size === semua.length, 'ada kotak dipakai dua event');
});

test('wordleFeedback: hijau, kuning, dan abu dari kata bank', () => {
  assert.deepEqual(wordleFeedback('sabun', 'sabun'), ['hijau', 'hijau', 'hijau', 'hijau', 'hijau']);
  assert.deepEqual(wordleFeedback('sabun', 'keras'), ['abu', 'abu', 'abu', 'kuning', 'kuning']);
  assert.deepEqual(wordleFeedback('makan', 'tidur'), ['abu', 'abu', 'abu', 'abu', 'abu']);
});

test('wordleFeedback: duplikat dipetakan standar', () => {
  // duduk vs kudus: u & d ganda di kata, s kelebihan di tebakan.
  assert.deepEqual(wordleFeedback('duduk', 'kudus'), ['kuning', 'hijau', 'hijau', 'hijau', 'abu']);
  // kursi punya satu u; u kedua pada tebakan tetap abu.
  assert.deepEqual(wordleFeedback('kursi', 'ujung'), ['kuning', 'abu', 'abu', 'abu', 'abu']);
});

test('wordleBaru: state awal dan dobel mulai ditolak', () => {
  const c = 'wordle-mulai@g.us';
  const sesi = wordleBaru(c, { rand: nol });
  assert.equal(sesi.kata, WORDLE_BANK[0]);
  assert.equal(sesi.sisa, 6);
  assert.deepEqual(sesi.riwayat, []);
  assert.throws(() => wordleBaru(c, { rand: nol }), /Masih ada ronde Wordle/);
  // selesaikan ronde supaya state bersih.
  assert.equal(wordleTebak(c, WORDLE_BANK[0]).menang, true);
  assert.equal(wordleAktif(c), null);
});

test('wordle siklus menang (tebakan kapital dinormalisasi)', () => {
  const c = 'wordle-menang@g.us';
  wordleBaru(c, { rand: nol });
  const salah = wordleTebak(c, 'keras');
  assert.equal(salah.menang, false);
  assert.equal(salah.sisa, 5);
  assert.deepEqual(salah.feedback, wordleFeedback(WORDLE_BANK[0], 'keras'));
  const menang = wordleTebak(c, '  SaBun ');
  assert.equal(menang.menang, true);
  assert.equal(menang.kata, WORDLE_BANK[0]);
  assert.equal(wordleAktif(c), null);
  assert.throws(() => wordleTebak(c, 'keras'), /Tidak ada ronde Wordle/);
});

test('wordle siklus kalah setelah 6 tebakan salah', () => {
  const c = 'wordle-kalah@g.us';
  wordleBaru(c, { rand: nol });
  const salah = ['keras', 'tidur', 'makan', 'minum', 'duduk'];
  for (let i = 0; i < salah.length; i++) {
    const r = wordleTebak(c, salah[i]);
    assert.equal(r.sisa, 5 - i);
    assert.equal(r.kalah, false);
  }
  const habis = wordleTebak(c, 'jalan');
  assert.equal(habis.kalah, true);
  assert.equal(habis.menang, false);
  assert.equal(habis.kata, WORDLE_BANK[0]);
  assert.equal(habis.sisa, 0);
  assert.equal(wordleAktif(c), null);
  // ronde baru bisa dimulai lagi, lalu bersihkan.
  wordleBaru(c, { rand: nol });
  wordleTebak(c, WORDLE_BANK[0]);
});

test('wordleTebak: validasi input dan status tanpa ronde', () => {
  const c = 'wordle-valid@g.us';
  assert.throws(() => wordleTebak(c, 'keras'), /Tidak ada ronde Wordle/);
  assert.match(wordleStatus(c), /Tidak ada ronde Wordle/);
  wordleBaru(c, { rand: nol });
  assert.throws(() => wordleTebak(c, 'abc'), /Tebakan harus tepat 5 huruf/);
  assert.throws(() => wordleTebak(c, 'keras12'), /Tebakan harus tepat 5 huruf/);
  assert.throws(() => wordleTebak(c, 'dua kata'), /Tebakan harus tepat 5 huruf/);
  wordleTebak(c, WORDLE_BANK[0]);
});

test('wordleStatus: papan emoji sesuai riwayat tebakan', () => {
  const c = 'wordle-status@g.us';
  wordleBaru(c, { rand: nol });
  wordleTebak(c, 'keras');
  const papan = wordleStatus(c);
  assert.match(papan, /sisa 5\/6/);
  assert.ok(papan.includes('⬜⬜⬜🟨🟨'));
  assert.ok(papan.includes('KERAS'));
  wordleTebak(c, WORDLE_BANK[0]);
});

test('hangman: menang menebak semua huruf', () => {
  const c = 'hangman-menang@g.us';
  const soal = HANGMAN_BANK[0];
  const sesi = hangmanBaru(c, { rand: nol });
  assert.equal(sesi.kata, soal.kata);
  assert.equal(sesi.kategori, soal.kategori);
  assert.equal(sesi.nyawa, 6);
  assert.equal(sesi.tampil, '_'.repeat(soal.kata.length));
  const salah = hangmanTebak(c, 'z');
  assert.equal(salah.nyawa, 5);
  assert.equal(salah.menang, false);
  const huruf = [...new Set(soal.kata.split(''))].filter((h) => h !== 'z');
  let hasil = salah;
  for (const h of huruf) hasil = hangmanTebak(c, h);
  assert.equal(hasil.menang, true);
  assert.equal(hasil.kalah, false);
  assert.equal(hasil.tampil, soal.kata);
  assert.equal(hasil.nyawa, 5);
  assert.equal(hangmanAktif(c), null);
});

test('hangman: kalah setelah 6 huruf salah', () => {
  const c = 'hangman-kalah@g.us';
  const soal = HANGMAN_BANK[0];
  hangmanBaru(c, { rand: nol });
  const salah = ['b', 'c', 'd', 'e', 'f', 'j'];
  let hasil = hangmanTebak(c, salah[0]);
  for (let i = 1; i < salah.length; i++) {
    hasil = hangmanTebak(c, salah[i]);
    assert.equal(hasil.nyawa, 5 - i);
  }
  assert.equal(hasil.kalah, true);
  assert.equal(hasil.menang, false);
  assert.equal(hasil.kata, soal.kata);
  assert.equal(hangmanAktif(c), null);
});

test('hangman: validasi huruf dan huruf dobel ditolak', () => {
  const c = 'hangman-valid@g.us';
  hangmanBaru(c, { rand: nol });
  assert.throws(() => hangmanTebak(c, 'ab'), /tepat satu huruf/);
  assert.throws(() => hangmanTebak(c, '3'), /tepat satu huruf/);
  assert.throws(() => hangmanTebak(c, ''), /tepat satu huruf/);
  const salah = hangmanTebak(c, 'Z');
  assert.equal(salah.nyawa, 5);
  assert.throws(() => hangmanTebak(c, 'z'), /sudah pernah ditebak/);
  const aktif = hangmanAktif(c);
  assert.ok(aktif);
  assert.equal(aktif.nyawa, 5);
  assert.ok(aktif.tebak.includes('z'));
  // selesaikan ronde.
  const soal = HANGMAN_BANK[0];
  for (const h of [...new Set(soal.kata.split(''))]) {
    if (!hangmanAktif(c)) break;
    hangmanTebak(c, h);
  }
});

test('hangmanGambar: 7 tahap berbeda dan klem di ujung', () => {
  const tahap = [];
  for (let nyawa = 0; nyawa <= 6; nyawa++) tahap.push(hangmanGambar(nyawa));
  assert.equal(new Set(tahap).size, 7);
  assert.ok(tahap[6].includes('+---+'));
  assert.ok(tahap[6].includes('========='));
  assert.ok(tahap[0].includes('/ \\'));
  assert.equal(hangmanGambar(-1), tahap[0]);
  assert.equal(hangmanGambar(9), tahap[6]);
});

test('buatSoalKilat: format teks dan jawaban konsisten per level', () => {
  const s1 = buatSoalKilat(1, nol);
  assert.equal(s1.teks, '1 + 1');
  assert.equal(s1.jawaban, nilai(s1.teks));
  const s2 = buatSoalKilat(2, nol);
  assert.equal(s2.teks, '2 × 2');
  assert.equal(s2.jawaban, nilai(s2.teks));
  const s2kurang = buatSoalKilat(2, () => 0.9);
  assert.equal(s2kurang.jawaban, nilai(s2kurang.teks));
  const s3 = buatSoalKilat(3, nol);
  assert.equal(s3.teks, '(2 × 2) + 1');
  assert.equal(s3.jawaban, nilai(s3.teks));
});

test('mat kilat: jawab benar naikkan skor & streak, soal berganti', () => {
  const c = 'kilat-benar@g.us';
  const sesi = matKilatBaru(c, { level: 1, rand: nol });
  assert.deepEqual(sesi.soal, { teks: '1 + 1', jawaban: 2 });
  assert.equal(sesi.skor, 0);
  const r = matKilatJawab(c, sesi.soal.jawaban);
  assert.equal(r.benar, true);
  assert.equal(r.skor, 10);
  assert.equal(r.streak, 1);
  assert.equal(r.nyawa, 3);
  assert.ok(r.soal);
  assert.equal(r.soal.jawaban, nilai(r.soal.teks));
  const masihAktif = matKilatAktif(c);
  assert.ok(masihAktif);
  assert.deepEqual(masihAktif.soal, { teks: '1 + 1', jawaban: 2 });
  // habiskan nyawa agar state bersih.
  let akhir = matKilatJawab(c, sesi.soal.jawaban + 999);
  for (let i = 1; i < 3; i++) akhir = matKilatJawab(c, sesi.soal.jawaban + 999);
  assert.equal(akhir.selesai, true);
  assert.equal(matKilatAktif(c), null);
});

test('mat kilat: salah 3x selesai, skor 0, jawaban terungkap', () => {
  const c = 'kilat-salah@g.us';
  const sesi = matKilatBaru(c, { level: 2, rand: nol });
  assert.equal(sesi.soal.jawaban, 4);
  const r1 = matKilatJawab(c, 999);
  assert.deepEqual({ benar: r1.benar, selesai: r1.selesai, nyawa: r1.nyawa, streak: r1.streak, jawaban: r1.jawaban }, {
    benar: false, selesai: false, nyawa: 2, streak: 0, jawaban: 4,
  });
  const r2 = matKilatJawab(c, 999);
  assert.equal(r2.nyawa, 1);
  const r3 = matKilatJawab(c, 999);
  assert.equal(r3.selesai, true);
  assert.equal(r3.skor, 0);
  assert.equal(r3.jawaban, 4);
  assert.equal(matKilatAktif(c), null);
  assert.throws(() => matKilatJawab(c, 4), /Tidak ada kuis kilat/);
});

test('mat kilat: validasi level, jawaban non-angka, dobel mulai', () => {
  const c = 'kilat-valid@g.us';
  const levelSalah = /** @type {1|2|3} */ (5);
  assert.throws(() => matKilatBaru(c, { level: levelSalah }), /Level harus 1, 2, atau 3/);
  matKilatBaru(c, { level: 3, rand: nol });
  assert.throws(() => matKilatBaru(c, { level: 3, rand: nol }), /Masih ada kuis kilat/);
  assert.throws(() => matKilatJawab(c, 'abc'), /Jawaban harus berupa angka/);
  assert.throws(() => matKilatJawab(c, '2x'), /Jawaban harus berupa angka/);
  let akhir = matKilatJawab(c, -1);
  for (let i = 1; i < 3; i++) akhir = matKilatJawab(c, -1);
  assert.equal(akhir.selesai, true);
});

test('gerakPapan: tangga naik, ular turun, mantul, menang persis', () => {
  assert.deepEqual(gerakPapan(2, 1), { posisiBaru: TANGGA[3], event: 'tangga', menang: false });
  assert.deepEqual(gerakPapan(12, 1), { posisiBaru: ULAR[13], event: 'ular', menang: false });
  assert.deepEqual(gerakPapan(99, 3), { posisiBaru: 98, event: null, menang: false });
  assert.deepEqual(gerakPapan(99, 2), { posisiBaru: 99, event: null, menang: false });
  assert.deepEqual(gerakPapan(94, 6), { posisiBaru: 100, event: null, menang: true });
  assert.throws(() => gerakPapan(10, 0), /Dadu harus angka 1-6/);
  assert.throws(() => gerakPapan(10, 7), /Dadu harus angka 1-6/);
});

test('ularTanggaBaru: validasi jumlah dan duplikasi pemain', () => {
  const c = 'ular-valid@g.us';
  assert.throws(() => ularTanggaBaru(c, ['a@s.whatsapp.net']), /butuh 2-4 pemain/);
  assert.throws(() => ularTanggaBaru(c, ['a@s.whatsapp.net', 'b@s.whatsapp.net', 'c@s.whatsapp.net', 'd@s.whatsapp.net', 'e@s.whatsapp.net']), /butuh 2-4 pemain/);
  assert.throws(() => ularTanggaBaru(c, ['a@s.whatsapp.net', 'a@s.whatsapp.net']), /lebih dari sekali/);
  const sesi = ularTanggaBaru(c, ['a@s.whatsapp.net', 'b@s.whatsapp.net']);
  assert.deepEqual(sesi.pemain.map((p) => ({ nomor: p.nomor, posisi: p.posisi })), [
    { nomor: 1, posisi: 0 },
    { nomor: 2, posisi: 0 },
  ]);
  assert.equal(sesi.giliran, 1);
});

test('ular tangga siklus 2 pemain dengan dadu eksplisit sampai menang', () => {
  const c = 'ular-siklus@g.us';
  const A = '628110000001@s.whatsapp.net';
  const B = '628110000002@s.whatsapp.net';
  ularTanggaBaru(c, [A, B]);

  let r = ularTanggaLempar(c, 3);
  assert.equal(r.nomor, 1);
  assert.equal(r.dadu, 3);
  assert.equal(r.event, 'tangga');
  assert.equal(r.posisiBaru, 11);
  assert.equal(r.giliran, 2);

  const p2 = ularTanggaLempar(c, 1);
  assert.equal(p2.nomor, 2);
  assert.equal(p2.giliran, 1);

  for (let i = 0; i < 10; i++) {
    r = ularTanggaLempar(c, 6);
    ularTanggaLempar(c, 1);
    if (i === 3) assert.deepEqual({ event: r.event, posisiBaru: r.posisiBaru }, { event: 'tangga', posisiBaru: 44 });
    if (i === 9) {
      assert.equal(r.event, 'tangga');
      assert.equal(r.posisiBaru, 97);
    } else if (i < 9) {
      assert.equal(r.menang, false);
    }
  }

  const status = ularTanggaStatus(c);
  assert.match(status, /giliran P1/);
  assert.ok(status.includes('628110000001'));
  assert.ok(status.includes('kotak 97'));
  assert.ok(status.includes('kotak 33'));

  const menang = ularTanggaLempar(c, 3);
  assert.equal(menang.menang, true);
  assert.equal(menang.nomor, 1);
  assert.equal(menang.posisiBaru, 100);
  assert.equal(menang.giliran, null);
  assert.equal(ularTanggaAktif(c), null);
  assert.throws(() => ularTanggaLempar(c, 1), /Tidak ada permainan ular tangga/);
  assert.match(ularTanggaStatus(c), /Tidak ada permainan ular tangga/);
});

test('ularTanggaLempar: validasi dadu dan lempar acak 1-6', () => {
  const c = 'ular-dadu@g.us';
  assert.throws(() => ularTanggaLempar(c, 1), /Tidak ada permainan ular tangga/);
  ularTanggaBaru(c, ['a@s.whatsapp.net', 'b@s.whatsapp.net']);
  assert.throws(() => ularTanggaLempar(c, 0), /Dadu harus angka 1-6/);
  assert.throws(() => ularTanggaLempar(c, 7), /Dadu harus angka 1-6/);
  assert.throws(() => ularTanggaLempar(c, 2.5), /Dadu harus angka 1-6/);
  const r = ularTanggaLempar(c);
  assert.ok(r.dadu >= 1 && r.dadu <= 6);
  assert.equal(r.nomor, 1);
  // selesaikan permainan acak dengan batas aman.
  for (let i = 0; i < 500 && ularTanggaAktif(c); i++) ularTanggaLempar(c);
  assert.equal(ularTanggaAktif(c), null);
});
