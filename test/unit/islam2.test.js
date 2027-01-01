// Test kit islami 2: kamus fiqih, tata cara haji/umrah, manasik, dzikir
// pagi-sore, tafsir ringkas Juz Amma, dan pelajaran + kuis tajwid (sesi chat).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { importWithTestData } from '../helper.js';

const { islam2 } = await importWithTestData(['src/lib/islam2.js']);

const CHAT = '628123@s.whatsapp.net';

/** @typedef {import('../../src/lib/islam2.js').HasilJawabTajwid} HasilJawabTajwid */

function norm(teks) {
  return String(teks)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function kecil(teks) {
  return String(teks).toLowerCase();
}

test('fiqihCari: bank ≥ 30 istilah wajib ada, pencarian substring, error + saran', () => {
  assert.ok(islam2.FIQIH_TERMS.length >= 30, 'minimal 30 istilah');
  const wajib = [
    'wudhu', 'tayammum', 'niat', 'qadha', 'kaffarah', 'mahram', 'nifas', 'haid',
    'istihadhah', 'khuf', 'qashar', "jama'", 'mahr', 'iddah', 'rukun', 'fardhu',
    'sunnah', 'makruh', 'haram', 'mubah', 'najis', 'suci', 'azan', 'iqamah',
    'imam', 'makmum', "sa'i", 'thawaf', 'wukuf', 'mabit',
  ];
  const istilah = islam2.FIQIH_TERMS.map((t) => norm(t.istilah));
  for (const w of wajib) assert.ok(istilah.includes(norm(w)), `istilah ${w} harus ada`);
  for (const t of islam2.FIQIH_TERMS) {
    assert.ok(typeof t.isti !== 'undefined' || (t.istilah.trim() && t.arti.trim()), `${t.istilah} terisi`);
  }
  const ketemu = islam2.fiqihCari('tayam');
  assert.equal(ketemu.length, 1);
  assert.equal(ketemu[0].istilah, 'Tayammum');
  assert.ok(islam2.fiqihCari('HAID').some((t) => t.istilah === 'Haid'), 'case-insensitive');
  assert.throws(() => islam2.fiqihCari(''), /Kata kunci kosong/);
  assert.throws(() => islam2.fiqihCari('zzz'), /tidak ditemukan/);
  try {
    islam2.fiqihCari('zzz');
  } catch (e) {
    const msg = String(/** @type {Error} */ (e).message);
    assert.ok(msg.includes('Tayammum') || msg.includes('Wudhu'), `ada saran istilah: ${msg}`);
  }
});

test('hajiTataCara: umrah & haji beda rangkaian, wukuf hanya di haji, invalid error', () => {
  const umrah = islam2.hajiTataCara('umrah');
  const haji = islam2.hajiTataCara('haji');
  assert.equal(umrah.jenis, 'umrah');
  assert.equal(haji.jenis, 'haji');
  assert.ok(haji.rangkaian.length > umrah.rangkaian.length, 'haji lebih panjang dari umrah');
  const namaUmrah = umrah.rangkaian.map((r) => norm(r.nama)).join(' | ');
  const namaHaji = haji.rangkaian.map((r) => norm(r.nama)).join(' | ');
  assert.ok(!namaUmrah.includes('wukuf'), 'umrah tanpa wukuf');
  assert.ok(namaHaji.includes('wukuf'), 'wukuf hanya di haji');
  assert.ok(namaUmrah.includes('thawaf 7') && namaUmrah.includes('sa i 7') && namaUmrah.includes('tahallul'), 'umrah: thawaf 7, sa i 7, tahallul');
  assert.ok(namaHaji.includes('9 dzulhijjah') && namaHaji.includes('muzdalifah') && namaHaji.includes('mina') && namaHaji.includes('jumrah'), 'haji: arafah, muzdalifah, mina, jumrah');
  assert.ok(umrah.rangkaian.every((r) => r.status === 'rukun'), 'semua rangkaian umrah rukun');
  assert.ok(haji.rangkaian.some((r) => r.status === 'wajib'), 'haji ada yang wajib');
  assert.ok(typeof umrah.catatan === 'string' && kecil(umrah.catatan).includes('rujuk ulama'), 'catatan rujuk ulama');
  assert.throws(() => islam2.hajiTataCara('badal haji'), /Pilihan: umrah, haji/);
  assert.deepEqual(islam2.hajiTataCara('HAJI'), haji, 'case-insensitive');
});

test('manasikFase: talbiyah memuat labbaik, bank ≥ 12 fase, list lengkap', () => {
  assert.ok(islam2.MANASIK.length >= 12, 'minimal 12 manasik');
  const talbiyah = islam2.manasikFase('talbiyah');
  assert.ok(norm(talbiyah.latin).includes('labbaik'), 'latin talbiyah memuat labbaik');
  assert.ok(talbiyah.arab.includes('لَبَّيْكَ'), 'arab talbiyah faktual');
  assert.ok(talbiyah.arab.replace(/\s/g, '').length > 40, 'talbiyah lengkap');
  const thawaf = islam2.manasikFase('thawaf');
  assert.ok(norm(thawaf.latin).includes('rabbana'), 'doa thawaf rabbana atina');
  const ihram = islam2.manasikFase('niat ihram umrah');
  assert.ok(norm(ihram.latin).includes('umratan'), 'niat ihram umrah');
  const list = islam2.manasikList();
  assert.equal(list.length, islam2.MANASIK.length);
  assert.ok(list.includes('Talbiyah'));
  for (const m of islam2.MANASIK) {
    assert.ok(m.fase.trim() && m.arab.trim() && m.latin.trim() && m.arti.trim(), `manasik terisi: ${m.fase}`);
  }
  assert.throws(() => islam2.manasikFase('xxx'), /tidak ditemukan/);
  assert.throws(() => islam2.manasikFase(''), /Fase manasik kosong/);
});

test('dzikirHarian: pagi & sore beda isi, jumlah tercantum, bank ≥ 12, acak valid', () => {
  assert.ok(islam2.DZIKIR_HARIAN_BANK.length >= 12, 'minimal 12 dzikir');
  const pagi = islam2.dzikirHarian('pagi');
  const sore = islam2.dzikirHarian('sore');
  assert.ok(pagi.length >= 12 && sore.length >= 12, 'tiap waktu lengkap');
  assert.notEqual(norm(pagi[0].nama), norm(sore[0].nama), 'pembuka pagi-sore beda (asbahna vs amsaina)');
  assert.ok(norm(pagi[0].nama).includes('asbahna'), 'pagi: allahumma bika asbahna');
  assert.ok(norm(sore[0].nama).includes('amsaina'), 'sore: allahumma bika amsaina');
  assert.ok(pagi.every((d) => d.waktu === 'pagi' && d.jumlah.trim()), 'pagi: waktu + jumlah');
  assert.ok(sore.every((d) => d.waktu === 'sore' && d.jumlah.trim()), 'sore: waktu + jumlah');
  const nama = (arr) => arr.map((d) => norm(d.nama)).sort().join('|');
  assert.notEqual(nama(pagi), nama(sore), 'isi pagi & sore tidak identik');
  for (const d of islam2.DZIKIR_HARIAN_BANK) {
    assert.ok(d.latin.trim() && d.arti.trim(), `dzikir terisi: ${d.nama}`);
  }
  const wajib = ['ayat kursi', 'al ikhlas', 'al falaq', 'an nas', 'sayyidul istighfar'];
  const namaPagi = nama(pagi);
  for (const w of wajib) assert.ok(namaPagi.includes(w), `dzikir pagi ada ${w}`);
  assert.ok(namaPagi.includes('hasbiyallahu'), 'hasbiyallahu ada');
  assert.ok(pagi.some((d) => d.nama === 'Tasbih' && d.jumlah === '33x'), 'tasbih 33x');
  assert.throws(() => islam2.dzikirHarian('siang'), /Pilihan: pagi, sore/);
  const acak = islam2.dzikirAcak(() => 0);
  assert.ok(islam2.DZIKIR_HARIAN_BANK.includes(acak), 'dzikirAcak dari bank');
});

test('juzAmma: An-Naba surah 78 (40 ayat), nomor 114 = An-Nas, list ≥ 15, invalid', () => {
  assert.ok(islam2.JUZ_AMMA.length >= 15, 'minimal 15 surah');
  const naba = islam2.juzAmma('An-Naba');
  assert.equal(naba.nomor, 78);
  assert.equal(naba.jumlahAyat, 40);
  assert.equal(naba.artiNama, 'Berita Besar');
  assert.ok(naba.tema.trim() && naba.pesanUtama.trim(), 'tema & pesan terisi');
  const nas = islam2.juzAmma(114);
  assert.equal(nas.nama, 'An-Nas');
  assert.equal(nas.jumlahAyat, 6);
  assert.equal(islam2.juzAmma('78').nomor, 78, 'nomor sebagai string');
  assert.equal(islam2.juzAmma('naba').nomor, 78, 'substring nama');
  assert.equal(islam2.juzAmma(103).nama, "Al-'Ashr", 'substring vs nomor konsisten');
  for (const s of islam2.JUZ_AMMA) {
    assert.ok(s.nomor >= 78 && s.nomor <= 114, `nomor Juz Amma: ${s.nomor}`);
    assert.ok(Number.isInteger(s.jumlahAyat) && s.jumlahAyat > 0, `ayat valid: ${s.nama}`);
    assert.ok(s.nama.trim() && s.artiNama.trim() && s.tema.trim() && s.pesanUtama.trim(), `terisi: ${s.nama}`);
  }
  const list = islam2.juzAmmaList();
  assert.ok(list.length >= 15);
  assert.ok(list[0].startsWith('78. An-Naba'), list[0]);
  assert.throws(() => islam2.juzAmma(77), /bukan Juz Amma/);
  assert.throws(() => islam2.juzAmma('Zzz'), /tidak ditemukan/);
});

test('tajwidPelajari: ikhfa ketemu, bank ≥ 12 hukum, error + saran', () => {
  assert.ok(islam2.TAJWID.length >= 12, 'minimal 12 hukum');
  const ikhfa = islam2.tajwidPelajari('ikhfa');
  assert.equal(ikhfa.hukum, 'Ikhfa');
  assert.ok(ikhfa.contoh.trim() && ikhfa.caraBaca.trim(), 'contoh & caraBaca terisi');
  const bigunnah = islam2.tajwidPelajari('bighunnah');
  assert.ok(bigunnah.hukum.includes('Idgham'), 'idgham bighunnah');
  const mad = islam2.tajwidPelajari('thabi');
  assert.ok(mad.hukum.includes('Thabi'), 'mad thabi i');
  const qamariyah = islam2.tajwidPelajari('qamariyah');
  assert.ok(qamariyah.contoh.includes('الْقَمَرُ'), 'contoh arab qamariyah');
  assert.ok(islam2.TAJWID.some((t) => norm(t.hukum).includes('idgham bighunnah')));
  assert.ok(islam2.TAJWID.some((t) => norm(t.hukum).includes('bilaghunnah')));
  assert.ok(islam2.TAJWID.some((t) => norm(t.hukum) === 'iqlab'));
  assert.ok(islam2.TAJWID.some((t) => norm(t.hukum) === 'qalqalah'));
  assert.ok(islam2.TAJWID.some((t) => norm(t.hukum).includes('lam syamsiyah')));
  assert.throws(() => islam2.tajwidPelajari('xxx'), /tidak ditemukan/);
  assert.throws(() => islam2.tajwidPelajari(''), /Nama hukum tajwid kosong/);
});

test('kuis tajwid: siklus 5 soal, jawab benar dari state, skor, selesai, batal', () => {
  assert.ok(islam2.SOAL_TAJWID.length >= 10, 'bank soal ≥ 10');
  islam2.tajwidBatal(CHAT);
  const soal1 = islam2.tajwidKuis(CHAT, { rand: () => 0.5 });
  assert.equal(soal1.nomor, 1);
  assert.equal(soal1.total, 5);
  assert.equal(soal1.opsi.length, 3, 'MCQ 3 opsi');
  assert.throws(() => islam2.tajwidKuis(CHAT), /Masih ada kuis tajwid/);
  const jawabBenar = (tampilan) => {
    const asal = islam2.SOAL_TAJWID.find((s) => s.tanya === tampilan.pertanyaan);
    assert.ok(asal, `soal dari bank: ${tampilan.pertanyaan}`);
    return asal.opsi[asal.kunci];
  };
  /** @type {HasilJawabTajwid|null} */
  let hasil = null;
  for (let i = 0; i < 5; i++) {
    const tampilan = islam2.tajwidStatus(CHAT);
    assert.ok(tampilan, 'sesi aktif');
    assert.equal(tampilan.nomor, i + 1);
    hasil = islam2.tajwidJawab(CHAT, jawabBenar(tampilan));
    assert.ok(hasil && !('error' in hasil), 'jawaban valid');
    assert.equal(/** @type {{benar: boolean}} */ (hasil).benar, true, 'benar');
  }
  assert.ok(hasil && !('error' in hasil), 'hasil akhir ada');
  assert.ok(hasil.selesai, 'sesi selesai di soal ke-5');
  assert.ok(hasil.pesan && hasil.pesan.includes('5/5'), `ringkasan: ${hasil.pesan}`);
  assert.equal(islam2.tajwidJawab(CHAT, 'A'), null, 'sesi habis → null');
  const soalBaru = islam2.tajwidKuis(CHAT, { rand: () => 0.5 });
  assert.equal(soalBaru.nomor, 1, 'bisa mulai lagi setelah selesai');
  const invalid = islam2.tajwidJawab(CHAT, 'Z');
  assert.ok(invalid && 'error' in invalid, 'jawaban tak dikenali');
  assert.equal(islam2.tajwidStatus(CHAT).nomor, 1, 'jawaban invalid tak menggerakkan ronde');
  assert.equal(islam2.tajwidBatal(CHAT), true, 'batal menghapus sesi');
  assert.equal(islam2.tajwidBatal(CHAT), false, 'batal lagi → false');
  assert.equal(islam2.tajwidStatus(CHAT), null, 'status kosong');
  assert.equal(islam2.tajwidJawab(CHAT, 'A'), null, 'jawab tanpa sesi → null');
});

test('format*: semua balasan memuat bullet ◉ dan label rujuk', () => {
  const f1 = islam2.formatFiqih([islam2.FIQIH_TERMS[0]]);
  assert.ok(f1.includes('◉') && f1.includes('Wudhu'), 'formatFiqih');
  assert.ok(kecil(f1).includes('rujuk ulama'), 'label rujuk');
  const haji = islam2.hajiTataCara('haji');
  const f2 = islam2.formatHaji(haji);
  assert.ok(f2.includes('◉') && f2.includes('WAJIB'), 'formatHaji: bullet + label wajib');
  assert.ok(f2.includes('1.'), 'formatHaji bernomor');
  const f3 = islam2.formatManasik(islam2.manasikFase('talbiyah'));
  assert.ok(f3.includes('◉') && f3.includes('labbaik'), 'formatManasik');
  const f4 = islam2.formatDzikir(islam2.dzikirHarian('pagi'));
  assert.ok(f4.includes('◉') && f4.includes('33x'), 'formatDzikir');
  const f5 = islam2.formatJuzAmma(islam2.juzAmma(78));
  assert.ok(f5.includes('◉') && f5.includes('An-Naba'), 'formatJuzAmma');
  const f6 = islam2.formatTajwid(islam2.tajwidPelajari('qalqalah'));
  assert.ok(f6.includes('◉') && f6.includes('Cara baca'), 'formatTajwid');
  const f7 = islam2.formatTajwidSoal(islam2.tajwidKuis('628999@s.whatsapp.net'));
  assert.ok(f7.includes('◉') && f7.includes('A.'), 'formatTajwidSoal MCQ');
  islam2.tajwidBatal('628999@s.whatsapp.net');
  const f8 = islam2.formatDzikirSatu(islam2.dzikirAcak());
  assert.ok(f8.includes('◉') && f8.includes('Artinya'), 'formatDzikirSatu');
  assert.equal(islam2.formatFiqih([]), '', 'formatFiqih kosong → string kosong');
  assert.equal(islam2.formatHaji(null), '', 'formatHaji null');
  assert.equal(islam2.formatTajwidSoal(null), '', 'formatTajwidSoal null');
});

test('eksport publik lengkap dan konsisten', () => {
  const eksport = [
    'FIQIH_TERMS', 'MANASIK', 'DZIKIR_HARIAN_BANK', 'JUZ_AMMA', 'TAJWID',
    'SOAL_TAJWID', 'fiqihCari', 'hajiTataCara', 'manasikFase', 'manasikList',
    'dzikirHarian', 'dzikirAcak', 'juzAmma', 'juzAmmaList', 'tajwidPelajari',
    'tajwidList', 'tajwidKuis', 'tajwidJawab', 'tajwidStatus', 'tajwidBatal',
    'formatFiqih', 'formatHaji', 'formatManasik', 'formatDzikir',
    'formatDzikirSatu', 'formatJuzAmma', 'formatTajwid', 'formatTajwidSoal',
  ];
  for (const e of eksport) assert.ok(e in islam2, `eksport ${e} ada`);
  const nonEksport = ['norm', 'TATA_HAJI', 'sesiTajwid', 'acakUrutan'];
  for (const n of nonEksport) assert.ok(!(n in islam2), `${n} tidak dieksport`);
});
