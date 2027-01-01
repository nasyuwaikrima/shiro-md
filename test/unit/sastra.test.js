// Test lib sastra & menulis (murni + persisten bacaan/pustaka).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { importWithTestData } from '../helper.js';

const { sastra } = await importWithTestData(['src/lib/sastra.js']);

test('majas: daftar, detail, format, error', () => {
  const daftar = sastra.majasInfo('');
  assert.match(daftar.teks, /metafora/);
  const detail = sastra.majasInfo('hiperbola');
  assert.match(detail.teks, /Melebih-lebihkan/);
  assert.match(sastra.formatMajas({ nama: 'metafora', def: 'x', contoh: ['a', 'b'] }), /Contoh/);
  assert.throws(() => sastra.majasInfo('senja'), /tidak ada di bank/);
});

test('istilah sastra', () => {
  assert.match(sastra.istilahSastra('').teks, /plot/);
  assert.match(sastra.istilahSastra('klimaks').teks, /Puncak ketegangan/);
  assert.throws(() => sastra.istilahSastra('cerita abstrak'), /tidak ada di bank/);
});

test('haiku & senryu: struktur 3 baris', () => {
  const h = sastra.haikuBuat({ tema: 'alam', rand: () => 0.2 });
  assert.equal(h.baris.length, 3);
  assert.deepEqual(h.sukuKata.map((n) => n > 0), [true, true, true]);
  assert.match(h.teks, /5-7-5/);
  const hKota = sastra.haikuBuat({ tema: 'kota', rand: () => 0.1 });
  assert.equal(hKota.baris.length, 3);
  const s = sastra.senryuBuat({ rand: () => 0.5 });
  assert.equal(s.tema, 'keseharian');
});

test('analisis intrinsik & error', () => {
  const a = sastra.intrinsikAnalisis({ tokoh: 'Aminah', latar: 'desa pesisir 1945', konflik: 'perang memisahkan keluarga' });
  assert.match(a.teks, /Aminah/);
  assert.match(a.teks, /Amanat/);
  assert.throws(() => sastra.intrinsikAnalisis({ tokoh: 'x' }), /tokoh, latar, dan konflik/);
});

test('drama & pidato', () => {
  assert.match(sastra.dramaPanduan('musikal').teks, /lagu/);
  assert.match(sastra.dramaPanduan('').teks, /Satu babak/);
  const p = sastra.pidatoBuat({ acara: 'Perpisahan', durasiMenit: 3, poinKunci: ['kenangan', 'syukur'] });
  assert.match(p.teks, /Perpisahan/);
  assert.match(p.teks, /kenangan/);
  assert.equal(p.kataTarget, 330);
  assert.throws(() => sastra.pidatoBuat({}), /Isi acara/);
});

test('kuis kutipan: mulai, jawab benar, batal, dobel mulai', () => {
  const t = sastra.kutipanMulai('c-ku');
  assert.ok(t.opsi.length === 3);
  const jawab = sastra.kutipanJawab('c-ku', 'A');
  assert.ok(jawab && ('benar' in jawab || 'error' in jawab));
  assert.throws(() => sastra.kutipanMulai('c-ku'), /Masih ada kuis/);
  assert.equal(sastra.kutipanBatal('c-ku'), true);
  assert.match(sastra.formatKutipanSoal({ kutip: 'x', opsi: ['A', 'B', 'C'] }), /A\./);
});

test('padanan kata', () => {
  assert.match(sastra.padananCari('').teks, /feedback/);
  assert.match(sastra.padananCari('deadline').teks, /tenggat/i);
  assert.match(sastra.padananCari('update').teks, /pembaruan/i);
  assert.throws(() => sastra.padananCari('kereta antariksa'), /tidak ada di bank/);
});

test('bacaan persisten: catat, target, progres, selesai, hapus', () => {
  sastra.bacaCatat('u-bc', { judul: 'Sapiens', halamanSekarang: 120, halamanTotal: 480 });
  sastra.bacaTarget('u-bc', 30);
  const prog = sastra.bacaProgres('u-bc');
  assert.match(prog.teks, /120\/480/);
  assert.match(prog.teks, /12 hari/);
  sastra.bacaCatat('u-bc', { judul: 'Sapiens', halamanSekarang: 200 });
  const prog2 = sastra.bacaProgres('u-bc');
  assert.match(prog2.teks, /200\/480/);
  const selesai = sastra.bacaSelesai('u-bc', 'Sapiens');
  assert.match(selesai.teks, /selesai/);
  assert.throws(() => sastra.bacaCatat('u-bc', { judul: 'Sapiens', halamanSekarang: 210 }), /sudah ditandai selesai/);
  sastra.bacaHapus('u-bc', 'Sapiens');
  assert.throws(() => sastra.bacaProgres('u-bc'), /Belum ada bacaan/);
  assert.throws(() => sastra.bacaTarget('u-bc', 9999), /1-500/);
});

test('bukurekom & bukuringkas', () => {
  const rekom = sastra.bukuRekom('sejarah');
  assert.match(rekom.teks, /Ricklefs/);
  assert.match(sastra.bukuRekom('').teks, /fantasi/);
  assert.throws(() => sastra.bukuRekom('masak'), /Genre "masak" tidak ada/);
  const ringkas = sastra.bukuRingkas('Atomic Habits');
  assert.match(ringkas.teks, /1%/);
  assert.match(sastra.bukuRingkas('').teks, /Sapiens/);
  assert.throws(() => sastra.bukuRingkas('Buku Telepon'), /tidak ada di bank/);
});

test('esai beasiswa & membaca cepat', () => {
  assert.match(sastra.esaiBeasiswaPanduan('LPDP').teks, /kontribusi/);
  assert.match(sastra.esaiBeasiswaPanduan('').teks, /5 paragraf/);

  const mulai = sastra.bacaCepatMulai('c-bc');
  assert.match(mulai.teks, /60 detik/);
  assert.throws(() => sastra.bacaCepatMulai('c-bc'), /Sudah ada latihan/);
  const hasil = sastra.bacaCepatSelesai('c-bc', 250, 60);
  assert.equal(hasil.kpm, 250);
  assert.match(hasil.teks, /250/);
  assert.throws(() => sastra.bacaCepatSelesai('c-bc', 100), /Tidak ada latihan/);
  sastra.bacaCepatMulai('c-bc2');
  assert.equal(sastra.bacaCepatBatal('c-bc2'), true);
  assert.throws(() => sastra.bacaCepatSelesai('c-bc2', 10), /Tidak ada latihan/);
});

test('pustaka persisten: add, cari, rekap, hapus', () => {
  sastra.pustakaAdd('u-pk', { judul: 'Sapiens', pengarang: 'Harari', tahun: 2011, rak: 'utama', genre: 'sains' });
  sastra.pustakaAdd('u-pk', { judul: 'Filosofi Teras', pengarang: 'Henry', rak: 'kerja', genre: 'self-help' });
  assert.equal(sastra.pustakaCari('u-pk', '').length, 2);
  assert.equal(sastra.pustakaCari('u-pk', 'sapiens').length, 1);
  const rekap = sastra.pustakaRekap('u-pk');
  assert.match(rekap.teks, /Rak kerja: 1/);
  assert.throws(() => sastra.pustakaAdd('u-pk', { judul: 'sapiens' }), /sudah ada di rak/);
  assert.throws(() => sastra.pustakaAdd('u-pk', { judul: '' }), /wajib diisi/);
  const hapus = sastra.pustakaHapus('u-pk', 'Sapiens');
  assert.equal(hapus.sisa, 1);
  assert.throws(() => sastra.pustakaHapus('u-pk', 'Sapiens'), /tidak ada di rak/);
});

test('nama pena & bio', () => {
  const pena = sastra.namaPena({ genre: 'fantasi', rand: () => 0 });
  assert.match(pena.teks, /Bayu Aksara/);
  const bio = sastra.bioPenaBuat({ namaPena: 'Bayu Aksara', genre: 'fantasi', minat: 'mitos nusantara' });
  assert.match(bio.teks, /mitos nusantara/);
});

test('bank list lengkap', () => {
  const bank = sastra.sastraBankList();
  assert.ok(bank.majas.length >= 15);
  assert.ok(bank.istilah.length >= 18);
  assert.ok(bank.genre.length >= 10);
  assert.ok(bank.buku.length >= 12);
});
