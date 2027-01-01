// Test kit fitur islami data-tanam: niat & tata cara, Asmaul Husna 99,
// kisah nabi & sahabat, doa setelah sholat, doa harian, dan format balasan.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  NIAT_IBADAH,
  TATA_CARA,
  ASMAUL_HUSNA,
  KISAH,
  DOA_SHOLAT,
  DOA_HARIAN,
  niatIbadah,
  tataCaraIbadah,
  asmaulHusna,
  asmaulHusnaCari,
  kisahTokoh,
  kisahAcak,
  kisahList,
  doaSholat,
  doaSholatSemua,
  doaHarian,
  doaAcak,
  formatNiat,
  formatTataCara,
  formatAsmaulHusna,
  formatKisah,
  formatDoa,
} from '../../src/lib/islam-kit.js';

test('niatIbadah: 8 kategori lengkap dengan arab/latin/arti dan error daftar', () => {
  for (const nama of ['subuh', 'zuhur', 'asar', 'maghrib', 'isya', 'wudhu', 'puasa', 'qadha']) {
    const niat = niatIbadah(nama);
    assert.equal(niat.nama, nama, nama);
    assert.ok(niat.arab.length > 10, nama);
    assert.ok(niat.latin.length > 10, nama);
    assert.ok(niat.arti.length > 10, nama);
  }
  assert.match(niatIbadah('subuh').latin, /farḍaṣ-ṣubḥi/);
  assert.match(niatIbadah('maghrib').latin, /ṡalāṡa rakaātin/);
  assert.match(niatIbadah('qadha').latin, /qaḍā'i/);
  assert.throws(() => niatIbadah('ngawur'), (/** @type {Error} */ e) => /Pilihan: subuh, zuhur/.test(e.message));
  assert.equal(Object.keys(NIAT_IBADAH).length, 8);
});

test('tataCaraIbadah: rakaat 2/4/4/3/4 + gerakan, wudhu 6 langkah, error daftar', () => {
  const sholat = tataCaraIbadah('sholat');
  assert.equal(sholat.nama, 'sholat');
  if (sholat.nama === 'sholat') {
    assert.deepEqual(sholat.rakaat, { subuh: 2, zuhur: 4, asar: 4, maghrib: 3, isya: 4 });
    assert.ok(sholat.gerakan.length >= 7);
    assert.ok(TATA_CARA.sholat.gerakan.some((g) => /Al-Fatihah/.test(g)));
  }

  const wudhu = tataCaraIbadah('wudhu');
  assert.equal(wudhu.nama, 'wudhu');
  if (wudhu.nama === 'wudhu') {
    assert.equal(wudhu.langkah.length, 6);
    assert.ok(wudhu.langkah.every((l) => l.length > 10));
  }
  assert.ok(tataCaraIbadah('solat').nama === 'sholat');

  assert.throws(() => tataCaraIbadah('puasa'), (/** @type {Error} */ e) => /Pilihan: sholat, wudhu/.test(e.message));
});

test('Asmaul Husna: 99 nama urut, nomor valid, error 100/0, tanpa argumen acak', () => {
  assert.equal(ASMAUL_HUSNA.length, 99);
  assert.deepEqual(
    ASMAUL_HUSNA.map((e) => e.nomor),
    Array.from({ length: 99 }, (_, i) => i + 1),
  );
  assert.ok(ASMAUL_HUSNA.every((e) => e.arab && e.latin && e.arti));

  assert.equal(asmaulHusna(1).latin, 'Ar-Rahman');
  assert.equal(asmaulHusna(99).latin, 'As-Sabur');
  assert.equal(asmaulHusna('3').latin, 'Al-Malik');

  assert.throws(() => asmaulHusna(100), (/** @type {Error} */ e) => /harus 1-99, dapat: 100/.test(e.message));
  assert.throws(() => asmaulHusna(0), (/** @type {Error} */ e) => /harus 1-99, dapat: 0/.test(e.message));
  const acak = asmaulHusna();
  assert.ok(acak.nomor >= 1 && acak.nomor <= 99);
});

test('asmaulHusnaCari: substring latin case-insensitive', () => {
  const malik = asmaulHusnaCari('malik');
  assert.ok(malik.some((e) => e.latin === 'Al-Malik'));
  assert.ok(malik.some((e) => e.latin === 'Malik-ul-Mulk'));
  assert.ok(asmaulHusnaCari('RAHIM').some((e) => e.latin === 'Ar-Rahim'));
  assert.deepEqual(asmaulHusnaCari('ngawur'), []);
  assert.deepEqual(asmaulHusnaCari(''), []);
});

test('Kisah: bank >= 12, cari musa, acak dari bank, list judul', () => {
  assert.ok(KISAH.length >= 12);
  assert.ok(KISAH.every((k) => k.judul && k.tokoh && k.pelajaran));
  assert.ok(KISAH.every((k) => (k.teks.match(/[.!?]/g) || []).length >= 6), 'teks 6-10 kalimat');

  const musa = kisahTokoh('musa');
  assert.ok(musa.length >= 1);
  assert.ok(musa.some((k) => /musa/i.test(k.tokoh) || /musa/i.test(k.judul)));
  assert.ok(kisahTokoh('bilal').length === 1);
  assert.ok(kisahTokoh('khadijah').length === 1);

  const acak = kisahAcak(() => 0);
  assert.ok(KISAH.includes(acak));
  const list = kisahList();
  assert.equal(list.length, KISAH.length);
  assert.ok(list.every((j) => typeof j === 'string'));
});

test('doaSholat: ayat kursi lengkap, nama & nomor, >= 8 doa, error daftar', () => {
  assert.ok(DOA_SHOLAT.length >= 8);
  const kursi = doaSholat('ayat kursi');
  assert.match(kursi.latin, /Allāhu lā ilāha/);
  assert.match(kursi.latin, /wasi'a kursiyyuhus-samāwāti wal-arḍ/);
  assert.ok(kursi.arab.includes('الْحَيُّ الْقَيُّوْمُ'));

  assert.equal(doaSholat(3).nama, 'Ayat Kursi');
  assert.equal(doaSholat('1').nama, 'Istighfar 3x');
  assert.equal(doaSholat('ikhlas').nama, 'Al-Ikhlas');
  assert.ok(doaSholatSemua().includes('Tasbih 33 33 33'));
  assert.ok(DOA_SHOLAT.some((d) => d.arab.includes('أَعِنِّيْ')));

  assert.throws(() => doaSholat('ngawur'), (/** @type {Error} */ e) => /Doa setelah sholat tidak dikenal/.test(e.message));
  assert.throws(() => doaSholat(''), (/** @type {Error} */ e) => /Pilihan:/.test(e.message));
  assert.throws(() => doaSholat(99), (/** @type {Error} */ e) => /tidak dikenal/.test(e.message));
});

test('doaHarian: >= 14 doa, lookup substring, error daftar, doaAcak dari bank', () => {
  assert.ok(DOA_HARIAN.length >= 14);
  assert.ok(DOA_HARIAN.every((d) => d.nama && d.arab && d.latin && d.arti));
  assert.ok(DOA_HARIAN.some((d) => /bangun/i.test(d.nama)));
  assert.ok(DOA_HARIAN.some((d) => /kamar mandi/i.test(d.nama)));

  assert.equal(doaHarian('makan').nama, 'Sebelum makan');
  assert.ok(doaHarian('BANGUN TIDUR'));
  assert.throws(() => doaHarian('ngawur'), (/** @type {Error} */ e) => /Doa harian tidak dikenal/.test(e.message));
  assert.ok(DOA_HARIAN.includes(doaAcak(() => 0)));
});

test('Pencarian toleran huruf besar/alias dan acak default tetap di bank', () => {
  assert.equal(niatIbadah(' SUBUH ').nama, 'subuh');
  assert.equal(tataCaraIbadah('Wudu').nama, 'wudhu');
  assert.equal(kisahTokoh('MUSA DAN FIR').length, 1);
  assert.equal(asmaulHusnaCari('Zul-Jalali').length, 1);
  assert.ok(KISAH.includes(kisahAcak()));
  assert.ok(DOA_HARIAN.includes(doaAcak()));
  assert.ok(ASMAUL_HUSNA.includes(asmaulHusna()));
});

test('Format functions: judul tebal, bullet ◉, arab & latin baris sendiri', () => {
  const niat = formatNiat(niatIbadah('subuh'));
  assert.match(niat, /🕌 \*Niat subuh\*/);
  assert.ok(niat.includes('◉'));

  const sholat = formatTataCara(tataCaraIbadah('sholat'));
  assert.match(sholat, /🛐 \*Tata Cara Sholat\*/);
  assert.ok(sholat.includes('◉ subuh: 2 rakaat'));
  const wudhu = formatTataCara(tataCaraIbadah('wudhu'));
  assert.match(wudhu, /\*Tata Cara Wudhu\*/);
  assert.ok(wudhu.includes('◉ 1.'));

  const husna = formatAsmaulHusna(asmaulHusna(3));
  assert.match(husna, /✨ \*Asmaul Husna #3: Al-Malik\*/);
  assert.ok(husna.includes('◉'));

  const kisah = formatKisah(KISAH[0]);
  assert.match(kisah, new RegExp(`📖 \\*${KISAH[0].judul}\\*`));
  assert.ok(kisah.includes('◉ Pelajaran:'));

  const doa = formatDoa(doaSholat('ayat kursi'));
  assert.match(doa, /🕌 \*Ayat Kursi\*/);
  assert.ok(doa.includes('◉'));

  assert.equal(formatNiat(null), '');
  assert.equal(formatDoa(null), '');
});
