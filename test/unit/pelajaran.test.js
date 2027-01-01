// Test pelajaran & sains data tanam: ujian sekolah (siklus, skor per mapel,
// validasi, TTL), rumus matematika & fisika (lookup + kalkulator), tabel
// periodik, planet, dan timeline sejarah Indonesia/dunia.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as plj from '../../src/lib/pelajaran.js';

/** @typedef {import('../../src/lib/pelajaran.js').HasilUjianJawab} HasilUjianJawab */

const CHAT = '62899@s.whatsapp.net';
const CHAT2 = '62898@s.whatsapp.net';
const CHAT3 = '62897@s.whatsapp.net';

/** rand yang membuat acakan berakhir urutan asli bank. */
const randTetap = () => 0.999999999;

/** Pastikan hasil jawab bukan null dan bukan { error }.
 * @param {HasilUjianJawab|{ error: string }|null} hasil
 * @returns {HasilUjianJawab}
 */
function pastiJawab(hasil) {
  assert.ok(hasil, 'sesi ujian harus aktif');
  if ('error' in hasil) assert.fail(`tidak boleh error: ${hasil.error}`);
  return hasil;
}

test('ujian: bank valid & siklus lengkap sampai skor akhir', () => {
  assert.ok(plj.UJIAN_SOAL.length >= 24, 'minimal 24 soal');
  for (const s of plj.UJIAN_SOAL) {
    assert.ok(['sd6', 'smp9', 'sma12'].includes(s.jenjang), s.tanya);
    assert.ok(['matematika', 'ipa', 'ips', 'bindo', 'inggris'].includes(s.mapel), s.tanya);
    assert.equal(s.opsi.length, 4, s.tanya);
    assert.ok(s.kunci >= 0 && s.kunci <= 3, s.tanya);
  }

  plj.ujianBatal(CHAT);
  const mulai = plj.ujianMulai(CHAT, { jenjang: 'smp', mapel: 'mtk', jumlah: 2, rand: randTetap });
  assert.equal(mulai.nomor, 1);
  assert.equal(mulai.total, 2);
  assert.match(plj.formatUjianSoal(mulai), /SMP kelas 9 • Matematika/);

  const jawab1 = pastiJawab(plj.ujianJawab(CHAT, 'A'));
  assert.ok(jawab1.benar);
  assert.ok(jawab1.berikutnya);
  assert.equal(jawab1.berikutnya.nomor, 2);

  // Soal ke-2 sengaja dijawab salah.
  const jawab2 = pastiJawab(plj.ujianJawab(CHAT, 'B'));
  assert.ok(!jawab2.benar);
  assert.ok(jawab2.selesai);
  assert.equal(jawab2.skor.benar, 1);
  assert.equal(jawab2.skor.salah, 1);
  assert.deepEqual(jawab2.rincian, [{ mapel: 'Matematika', benar: 1, total: 2 }]);
  assert.ok(jawab2.pesan);
  assert.match(jawab2.pesan, /Ujian selesai/);
  assert.match(jawab2.pesan, /Matematika: 1\/2/);
  assert.equal(plj.ujianJawab(CHAT, 'A'), null, 'sesi sudah selesai');

  plj.ujianMulai(CHAT, { jenjang: 'sd', jumlah: 1, rand: randTetap });
  const salah = plj.ujianJawab(CHAT, 'Z');
  assert.ok(salah && 'error' in salah);
  assert.match(salah.error, /Pilihan tidak dikenali/);
  plj.ujianBatal(CHAT);
});

test('ujian: jenjang/mapel invalid, jumlah kelebihan, & sesi aktif ditolak', () => {
  plj.ujianBatal(CHAT);
  assert.throws(() => plj.ujianMulai(CHAT, { jenjang: 'kuliah' }), /Jenjang .* tidak dikenal/);
  assert.throws(() => plj.ujianMulai(CHAT, { jenjang: 'smp', mapel: 'soshum' }), /Mapel .* tidak dikenal/);
  assert.throws(() => plj.ujianMulai(CHAT, { jenjang: 'sd6', mapel: 'bindo', jumlah: 3 }), /Jumlah soal harus angka 1-2/);

  plj.ujianMulai(CHAT, { jenjang: 'sma', jumlah: 2 });
  assert.throws(() => plj.ujianMulai(CHAT, { jenjang: 'sd' }), /Masih ada ujian berjalan/);
  assert.equal(plj.ujianBatal(CHAT), true);
  assert.equal(plj.ujianBatal(CHAT), false);
});

test('ujian: sesi campur mapel mencatat skor per mapel', () => {
  plj.ujianBatal(CHAT2);
  const jawaban = plj.UJIAN_SOAL.filter((s) => s.jenjang === 'sd6').slice(0, 6).map((s) => 'ABCD'[s.kunci]);
  plj.ujianMulai(CHAT2, { jenjang: 'sd', jumlah: 6, rand: randTetap });
  /** @type {HasilUjianJawab|null} */
  let hasil = null;
  for (const huruf of jawaban) hasil = pastiJawab(plj.ujianJawab(CHAT2, huruf));
  const akhir = pastiJawab(hasil);
  assert.ok(akhir.selesai);
  assert.equal(akhir.skor.benar, 6);
  assert.deepEqual(akhir.rincian, [
    { mapel: 'Matematika', benar: 2, total: 2 },
    { mapel: 'IPA', benar: 2, total: 2 },
    { mapel: 'IPS', benar: 2, total: 2 },
  ]);
});

test('ujian: sesi kedaluwarsa sesuai TTL', () => {
  const now = 1_000_000;
  plj.ujianMulai(CHAT3, { jenjang: 'sma', jumlah: 2, now });
  assert.equal(plj.ujianJawab(CHAT3, 'A', now + plj.UJIAN_SESSION_TTL + 1), null);
  assert.equal(plj.ujianJawab(CHAT3, 'A'), null, 'sesi kedaluwarsa sudah dihapus');
});

test('rumus matematika: lookup substring, list ≥ 16, error bersaran', () => {
  assert.ok(plj.RUMUS_MATEMATIKA.length >= 16, 'minimal 16 rumus');
  const lingkaran = plj.rumusMat('lingkaran');
  assert.match(lingkaran.nama, /Luas lingkaran/);
  assert.match(lingkaran.rumus, /πr²/);

  const kpk = plj.rumusMat('kpk');
  assert.match(kpk.rumus, /KPK/);
  assert.ok(kpk.trik);

  assert.throws(() => plj.rumusMat('rumus zzz'), /tidak ditemukan/);
  assert.throws(() => plj.rumusMat(''), /Tulis nama rumus/);

  const list = plj.rumusMatList();
  assert.match(list, /16/);
  assert.match(list, /◉ 1\. KPK dan FPB/);
  const format = plj.formatRumusMat(lingkaran);
  assert.ok(format.includes('◉'));
  assert.match(format, /Contoh/);
});

test('fisikaHitung: kecepatan, berat, kalor, validasi nilai & jenis', () => {
  assert.ok(plj.RUMUS_FISIKA.length >= 12, 'minimal 12 rumus fisika');

  const v = plj.fisikaHitung('kecepatan', { s: 100, t: 2 });
  assert.equal(v.hasil, 50);
  assert.equal(v.satuan, 'm/s');
  assert.match(v.rincian, /100 \/ 2 = 50/);

  const w = plj.fisikaHitung('berat', { m: 10 });
  assert.equal(w.hasil, 98);
  assert.equal(w.input.g, 9.8, 'gravitasi bawaan Bumi');

  const q = plj.fisikaHitung('kalor', { m: 2, dT: 5 });
  assert.equal(q.hasil, 42000);
  assert.equal(q.input.c, 4200, 'kalor jenis bawaan air');

  const q2 = plj.fisikaHitung('kalor', { m: 2, 'ΔT': 5 });
  assert.equal(q2.hasil, 42000, 'kunci ΔT diterima');

  const massa = plj.fisikaHitung('massa jenis', { m: 50, V: 2 });
  assert.equal(massa.hasil, 25);

  assert.throws(() => plj.fisikaHitung('momentum', { x: 1 }), /tidak dikenal/);
  assert.throws(() => plj.fisikaHitung('jarak', { v: -1, t: 2 }), /harus angka lebih dari 0/);
  assert.throws(() => plj.fisikaHitung('waktu', { s: 10 }), /kecepatan v \(m\/s\) harus angka lebih dari 0/);
  assert.throws(() => plj.fisikaHitung('berat', { m: 10, g: 0 }), /gravitasi g .* lebih dari 0/);

  assert.ok(plj.fisikaRumus('kalor'));
  assert.match(plj.formatFisikaHitung(v), /◉ Hasil: 50 m\/s/);
  assert.match(plj.formatFisikaRumus(plj.fisikaRumus('daya')), /P = W \/ t/);
  assert.match(plj.fisikaRumusList(), /kecepatan, jarak, waktu/);
});

test('tabel periodik: cari Fe, nomor 26, nama, & error', () => {
  assert.ok(plj.UNSUR.length >= 30, 'minimal 30 unsur');
  const fe = plj.unsurCari('Fe');
  assert.equal(fe.nama, 'Besi');
  assert.equal(fe.nomor, 26);
  assert.equal(fe.kategori, 'logam transisi');

  const besi = plj.unsurCari('besi');
  assert.equal(besi.simbol, 'Fe');
  const n26 = plj.unsurNomor(26);
  assert.equal(n26.simbol, 'Fe');

  assert.throws(() => plj.unsurNomor(31), /belum ada di bank/);
  assert.throws(() => plj.unsurNomor(0), /Nomor atom harus angka bulat/);
  assert.throws(() => plj.unsurCari('zzzqqq'), /tidak ditemukan/);

  const format = plj.formatUnsur(fe);
  assert.ok(format.includes('◉'));
  assert.match(format, /Golongan: 8 • Periode: 4/);
});

test('planet: info bumi, error, & list 8 planet + Matahari + Bulan', () => {
  assert.equal(plj.PLANET.length, 10, '8 planet + Matahari + Bulan');
  assert.equal(plj.PLANET.filter((p) => p.jenis === 'planet').length, 8);

  const bumi = plj.planetInfo('bumi');
  assert.equal(bumi.nama, 'Bumi');
  assert.equal(bumi.bulanSatelit, 1);
  assert.equal(bumi.jarakMioKm, 149.6);

  assert.throws(() => plj.planetInfo('exoplanet zzz'), /tidak ditemukan/);
  assert.throws(() => plj.planetInfo(''), /Tulis nama planet/);

  const list = plj.planetList();
  for (const planet of ['Merkurius', 'Venus', 'Bumi', 'Mars', 'Jupiter', 'Saturnus', 'Uranus', 'Neptunus']) {
    assert.ok(list.includes(planet), planet);
  }
  const format = plj.formatPlanet(bumi);
  assert.ok(format.includes('◉'));
  assert.match(format, /149,6 juta km dari Matahari/);
  assert.match(plj.formatPlanet(plj.planetInfo('matahari')), /Pusat tata surya/);
});

test('sejarah Indonesia: 1945 tepat, sekitar, & rentang', () => {
  assert.ok(plj.SEJARAH_ID.length >= 20, 'minimal 20 peristiwa');

  const h = plj.sejarahID(1945);
  assert.ok(h);
  assert.ok(h.tepat.some((e) => /Proklamasi/.test(e.peristiwa)));

  const h1947 = plj.sejarahID(1947);
  assert.ok(h1947 && h1947.tepat.length === 0);
  assert.ok(h1947.sekitar.some((e) => e.tahun === 1948));

  assert.equal(plj.sejarahID(''), null, 'tanpa tahun tidak dicari');

  const rentang = plj.sejarahIDRentang(1900, 2000);
  assert.ok(rentang.some((e) => e.tahun === 1928));
  assert.ok(rentang.every((e) => e.tahun >= 1900 && e.tahun <= 2000));

  assert.throws(() => plj.sejarahIDRentang('abc', 'x'), /Rentang harus dua angka tahun/);
  assert.throws(() => plj.sejarahIDRentang(1950, 1900), /Tahun awal tidak boleh lebih besar/);
  assert.throws(() => plj.sejarahDunia('bukan angka'), /Tahun harus angka bulat/);

  const format = plj.formatSejarahID(h);
  assert.ok(format.includes('◉'));
  assert.match(format, /1945 — Proklamasi Kemerdekaan/);
  const daftar = plj.formatSejarahID(null);
  assert.match(daftar, /peristiwa/);
  assert.match(daftar, /1945 — Proklamasi Kemerdekaan/);
});

test('sejarah dunia: 1945 PD2, tahun masehi & sebelum masehi', () => {
  assert.ok(plj.SEJARAH_DUNIA.length >= 20, 'minimal 20 peristiwa');

  const h = plj.sejarahDunia(1945);
  assert.ok(h);
  assert.ok(h.tepat.some((e) => /Perang Dunia II berakhir/.test(e.peristiwa)));

  const rentang = plj.sejarahDuniaRentang(1939, 1945);
  assert.ok(rentang.some((e) => e.tahun === 1939));
  assert.ok(rentang.every((e) => e.tahun >= 1939 && e.tahun <= 1945));

  const kuno = plj.sejarahDunia(-3100);
  assert.ok(kuno && kuno.tepat.length === 1);
  assert.match(plj.formatSejarahDunia(kuno), /3100 SM/);

  assert.match(plj.formatSejarahDunia(h), /◉ 1945 — Perang Dunia II berakhir/);
});

test('formatUjianSoal memakai bullet ◉ dan opsi A-D', () => {
  const teks = plj.formatUjianSoal({
    nomor: 1, total: 5, jenjang: 'SMP kelas 9', mapel: 'Matematika',
    tanya: '2 + 2 = ...', opsi: ['3', '4', '5', '6'],
  });
  assert.match(teks, /◉ 2 \+ 2 = \.\.\./);
  assert.match(teks, /A\. 3/);
  assert.match(teks, /D\. 6/);
  assert.match(teks, /Soal 1\/5/);
});
