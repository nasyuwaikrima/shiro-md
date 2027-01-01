// Test fitur islami paket 3: kuis tajwid/fiqih, tracker puasa (persisten
// ibadah.json), kurban, sholat sunnah, mahfudzot, dan makhraj hijaiyah.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { importWithTestData } from '../helper.js';

const { islam3 } = await importWithTestData(['src/lib/islam3.js']);

const USER = '62810@s.whatsapp.net';
const TAHUN = new Date(Date.now() + 7 * 60 * 60_000).getUTCFullYear();

test('bank kuis Islam: >=24 soal, opsi 3-4, kunci ada di opsi, dua kategori', () => {
  const bank = islam3.KUIS_ISLAM_BANK;
  assert.ok(bank.length >= 24);
  assert.deepEqual([...new Set(bank.map((s) => s.kategori))].sort(), ['fiqih', 'tajwid']);
  for (const s of bank) {
    assert.ok(s.opsi.length >= 3 && s.opsi.length <= 4, s.tanya);
    assert.ok(s.opsi.includes(s.kunci), s.tanya);
    assert.ok(s.tanya.length > 5);
  }
});

test('islamKuis: siklus jawab benar & salah dari state, selesai + skor per kategori', () => {
  const t1 = islam3.islamKuis('chat-kuis-1', { kategori: 'tajwid', jumlah: 2, rand: () => 0 });
  assert.equal(t1.total, 2);
  assert.equal(t1.nomor, 1);
  const s1 = islam3.KUIS_ISLAM_BANK.find((b) => b.tanya === t1.tanya);
  assert.equal(s1.kategori, 'tajwid');
  const h1 = islam3.islamKuisJawab('chat-kuis-1', s1.kunci);
  assert.equal(h1.benar, true);
  assert.equal(h1.jawabanBenar, s1.kunci);
  assert.deepEqual(h1.skor, { benar: 1, salah: 0 });
  assert.equal(h1.berikut.nomor, 2);

  const s2 = islam3.KUIS_ISLAM_BANK.find((b) => b.tanya === h1.berikut.tanya);
  const kunciIdx = s2.opsi.indexOf(s2.kunci);
  const hurufSalah = ['A', 'B', 'C', 'D'][kunciIdx === 0 ? 1 : 0];
  const h2 = islam3.islamKuisJawab('chat-kuis-1', hurufSalah);
  assert.equal(h2.benar, false);
  assert.equal(h2.selesai, true);
  assert.deepEqual(h2.skor, { benar: 1, salah: 1 });
  assert.deepEqual(h2.skorKategori, [{ kategori: 'tajwid', benar: 1, total: 2 }]);
  assert.match(h2.pesan, /Tajwid: 1\/2/);
  // Ronde habis → tidak ada state lagi
  assert.equal(islam3.islamKuisJawab('chat-kuis-1', 'A'), null);
});

test('islamKuis: kategori fiqih terfilter + dobel mulai error + jawaban invalid', () => {
  const t = islam3.islamKuis('chat-kuis-2', { kategori: 'fiqih', jumlah: 3, rand: () => 0 });
  assert.equal(t.total, 3);
  const soal = islam3.KUIS_ISLAM_BANK.find((b) => b.tanya === t.tanya);
  assert.equal(soal.kategori, 'fiqih');

  assert.throws(() => islam3.islamKuis('chat-kuis-2', { kategori: 'fiqih' }), /Masih ada kuis Islam/);
  assert.throws(() => islam3.islamKuis('chat-kuis-3', { kategori: 'umm' }), /Pilihan: tajwid, fiqih/);
  assert.throws(() => islam3.islamKuis('chat-kuis-3', { jumlah: 0 }), /1-20/);
  assert.throws(() => islam3.islamKuis('chat-kuis-3', { jumlah: 99 }), /maksimal 20/);
  assert.throws(
    () => islam3.islamKuis('chat-kuis-3', { kategori: 'fiqih', jumlah: 15 }),
    /melebihi bank/,
  );

  const invalid = islam3.islamKuisJawab('chat-kuis-2', 'Z');
  assert.match(invalid.error, /Jawaban tidak dikenal/);
  // Angka diprioritaskan sebagai nomor opsi, jadi jawab soal ini lewat huruf
  const kunciIdx = soal.opsi.indexOf(soal.kunci);
  const hasil = islam3.islamKuisJawab('chat-kuis-2', ['A', 'B', 'C', 'D'][kunciIdx]);
  assert.equal(hasil.benar, true);
});

test('islamKuisBatal: menghapus state, jawab → null, batal dua kali → false', () => {
  islam3.islamKuis('chat-kuis-4', { jumlah: 2 });
  assert.equal(islam3.islamKuisBatal('chat-kuis-4'), true);
  assert.equal(islam3.islamKuisJawab('chat-kuis-4', 'A'), null);
  assert.equal(islam3.islamKuisBatal('chat-kuis-4'), false);
});

test('puasaCatat & puasaRekap: sunnah & qadha persisten di ibadah.json + dobel error', () => {
  const s = islam3.puasaCatat(USER, { jenis: 'sunnah', keterangan: 'Senin' });
  assert.match(s.id, /^p-/);
  assert.equal(s.jenis, 'sunnah');
  const q = islam3.puasaCatat(USER, { jenis: 'qadha', tanggal: `${TAHUN}-03-05`, keterangan: 'qadha Ramadhan' });
  assert.equal(q.tanggal, `${TAHUN}-03-05`);

  // File JSON benar-benar tertulis dengan namespaced puasa:<userId>
  const isi = JSON.parse(readFileSync(join(process.env.SHIRO_DATA_DIR || '', 'ibadah.json'), 'utf8'));
  const ns = isi[`puasa:${USER}`];
  assert.ok(Array.isArray(ns.entri));
  assert.ok(ns.entri.some((e) => e.jenis === 'qadha' && e.tanggal === `${TAHUN}-03-05`));

  // Dobel tanggal sama per jenis ditolak
  assert.throws(
    () => islam3.puasaCatat(USER, { jenis: 'qadha', tanggal: `${TAHUN}-03-05` }),
    /sudah dicatat/,
  );
  // Tanggal sama beda jenis boleh
  islam3.puasaCatat(USER, { jenis: 'sunnah', tanggal: `${TAHUN}-03-05`, keterangan: 'Ayyamul bidh' });

  assert.throws(() => islam3.puasaCatat(USER, { jenis: 'wajib' }), /sunnah atau qadha/);
  assert.throws(() => islam3.puasaCatat(USER, { tanggal: '05-03-2027' }), /YYYY-MM-DD/);
  assert.throws(() => islam3.puasaCatat(USER, { tanggal: `${TAHUN}-02-30` }), /tidak sah/);
  assert.throws(() => islam3.puasaCatat(USER, { keterangan: 'x'.repeat(120) }), /maksimal 100/);
});

test('puasaRekap: per bulan, total, sisa qadha, hapus by id & nomor', () => {
  let rekap = islam3.puasaRekap(USER, { tahun: TAHUN, totalQadhaWajib: 5 });
  assert.equal(rekap.tahun, TAHUN);
  assert.equal(rekap.totalSunnah, 2);
  assert.equal(rekap.totalQadha, 1);
  assert.equal(rekap.perBulan[2].qadha, 1); // Maret
  assert.equal(rekap.sisaQadha, 4); // 5 wajib - 1 qadha tercatat (semua tahun)
  const urut = rekap.entri.map((e) => e.tanggal);
  assert.deepEqual(urut, [...urut].sort());

  // Hapus qadha by id
  const qadhaId = rekap.entri.find((e) => e.jenis === 'qadha').id;
  assert.equal(islam3.puasaHapus(USER, qadhaId), true);
  assert.equal(islam3.puasaHapus(USER, qadhaId), false);
  rekap = islam3.puasaRekap(USER, { tahun: TAHUN });
  assert.equal(rekap.totalQadha, 0);

  // Hapus by nomor urut (tanggal terlama = 1)
  const sisaSebelum = islam3.puasaRekap(USER, { tahun: TAHUN }).entri.length;
  assert.equal(islam3.puasaHapus(USER, '1'), true);
  assert.equal(islam3.puasaRekap(USER, { tahun: TAHUN }).entri.length, sisaSebelum - 1);
  assert.equal(islam3.puasaHapus(USER, '999'), false);

  assert.throws(() => islam3.puasaRekap(USER, { tahun: 1000 }), /1900-2100/);
});

test('kurbanBagi: sapi 7 bagian + ideal sepertiga', () => {
  const k = islam3.kurbanBagi({ beratKg: 140, jumlahSapi: 1, pembagian: 'sapi' });
  assert.equal(k.jenis, 'sapi');
  assert.equal(k.totalKg, 140);
  assert.equal(k.totalBagian, 7);
  assert.equal(k.bagianKg, 20);
  assert.equal(k.pembagianIdeal.pemilik, 46.67);
  assert.equal(k.pembagianIdeal.kerabat, 46.67);
  assert.equal(k.pembagianIdeal.fakirMiskin, 46.67);
  assert.match(k.catatan, /7 bagian/);

  const dua = islam3.kurbanBagi({ beratKg: 120, jumlahSapi: 2 });
  assert.equal(dua.totalKg, 240);
  assert.equal(dua.totalBagian, 14);
  assert.ok(Math.abs(dua.bagianKg - 240 / 14) < 0.01);
});

test('kurbanBagi: kambing satu keluarga + validasi berat, jenis, jumlah', () => {
  const k = islam3.kurbanBagi({ beratKg: 25, pembagian: 'kambing' });
  assert.equal(k.jenis, 'kambing');
  assert.equal(k.totalKg, 25);
  assert.equal(k.totalBagian, 1);
  assert.equal(k.bagianKg, 25);
  assert.match(k.catatan, /satu keluarga/);

  assert.throws(() => islam3.kurbanBagi({ beratKg: 5 }), /10-1000/);
  assert.throws(() => islam3.kurbanBagi({ beratKg: 2000 }), /10-1000/);
  assert.throws(() => islam3.kurbanBagi({ beratKg: 'abc' }), /10-1000/);
  assert.throws(() => islam3.kurbanBagi({ beratKg: 100, pembagian: 'unta' }), /Pilihan: sapi, kambing/);
  assert.throws(() => islam3.kurbanBagi({ beratKg: 100, jumlahSapi: 0 }), /1-100 ekor/);
});

test('sunnahCara: istikharah + doa, dhuha alias, list >= 10, error', () => {
  const ist = islam3.sunnahCara('istikharah');
  assert.equal(ist.jumlahRakaat, '2');
  assert.match(ist.doa, /astakhīruka/);
  assert.match(ist.waktu, /keputusan/i);

  const dhuha = islam3.sunnahCara('duha');
  assert.equal(dhuha.nama, 'Dhuha');
  assert.match(dhuha.jumlahRakaat, /2-8/);

  const list = islam3.sunnahList();
  assert.ok(list.length >= 10);
  assert.ok(list.includes('Tahajud'));
  assert.ok(list.includes('Rawatib'));

  assert.throws(() => islam3.sunnahCara('ngawur'), /Nama sholat sunnah tidak dikenal/);
  assert.throws(() => islam3.sunnahCara(''), /Nama sholat sunnah tidak dikenal/);
});

test('mahfudzot: nomor 1, acak deterministik, list >= 15, validasi nomor', () => {
  const m1 = islam3.mahfudzot(1);
  assert.match(m1.latin, /innamal-a'malu binniyyat/i);
  assert.match(m1.sumber, /Bukhari/);
  assert.ok(m1.teksArab.length > 5);

  const acak = islam3.mahfudzotAcak(() => 0);
  assert.equal(acak.latin, m1.latin);
  const acakAkhir = islam3.mahfudzotAcak(() => 0.9999);
  assert.ok(acakAkhir.latin.length > 0);

  const list = islam3.mahfudzotList();
  assert.ok(list.length >= 15);
  assert.match(list[0], /^1\. /);

  assert.throws(() => islam3.mahfudzot(0), /harus 1-16/);
  assert.throws(() => islam3.mahfudzot(99), /harus 1-16/);
});

test('makhrajHuruf: ba latin & ب arab, alias, error', () => {
  const ba = islam3.makhrajHuruf('ba');
  assert.equal(ba.arab, 'ب');
  assert.equal(ba.kelompok, 'syafatan');
  assert.match(ba.makhraj, /bibir/);

  assert.equal(islam3.makhrajHuruf('ب').nama, 'ba');
  assert.equal(islam3.makhrajHuruf('BA').nama, 'ba');
  assert.equal(islam3.makhrajHuruf('ghoin').nama, 'ghain');
  assert.equal(islam3.makhrajHuruf('zal').nama, 'dzal');

  assert.throws(() => islam3.makhrajHuruf('zzz'), /Huruf hijaiyah tidak dikenal/);
  assert.throws(() => islam3.makhrajHuruf(''), /Huruf hijaiyah tidak dikenal/);
});

test('makhrajKelompok: halqi, nasal ghunnah, bank >= 28 huruf, invalid', () => {
  assert.ok(islam3.HIJAIYAH_MAKHRAJ.length >= 28);

  const halqi = islam3.makhrajKelompok('halqi');
  assert.equal(halqi.keterangan, 'Tenggorokan (halqi)');
  const namaHalqi = halqi.huruf.map((e) => e.nama);
  assert.ok(namaHalqi.includes('hamzah'));
  assert.ok(namaHalqi.includes('ain'));
  assert.ok(namaHalqi.includes('kha'));
  assert.ok(namaHalqi.length >= 4);

  const nasal = islam3.makhrajKelompok('nasal');
  const namaNasal = nasal.huruf.map((e) => e.nama);
  assert.ok(namaNasal.includes('nun'));
  assert.ok(namaNasal.includes('mim'));

  const syafatan = islam3.makhrajKelompok('syafatan');
  assert.ok(syafatan.huruf.some((e) => e.nama === 'ba'));

  assert.throws(() => islam3.makhrajKelompok('jamrah'), /Pilihan: halqi, lisan, syafatan, nasal/);
});

test('format*: selalu bullet ◉, null → string kosong', () => {
  const tampilan = islam3.islamKuis('chat-format', { jumlah: 2 });
  const hasil = islam3.islamKuisJawab('chat-format', tampilan.opsi[0]);
  assert.ok(islam3.formatIslamKuis(tampilan).includes('◉'));
  assert.ok(islam3.formatIslamKuisHasil(hasil).includes('◉'));
  const rekap = islam3.puasaRekap('user-format', { tahun: TAHUN, totalQadhaWajib: 30 });
  assert.ok(islam3.formatPuasaRekap(rekap).includes('◉'));
  assert.ok(islam3.formatKurbanBagi(islam3.kurbanBagi({ beratKg: 120 })).includes('◉'));
  assert.ok(islam3.formatSunnahCara(islam3.sunnahCara('dhuha')).includes('◉'));
  assert.ok(islam3.formatMahfudzot(islam3.mahfudzot(2)).includes('◉'));
  assert.ok(islam3.formatMakhrajHuruf(islam3.makhrajHuruf('ba')).includes('◉'));
  assert.ok(islam3.formatMakhrajKelompok(islam3.makhrajKelompok('lisan')).includes('◉'));

  assert.equal(islam3.formatIslamKuis(null), '');
  assert.equal(islam3.formatIslamKuisHasil(null), '');
  assert.equal(islam3.formatPuasaRekap(null), '');
  assert.equal(islam3.formatKurbanBagi(null), '');
  assert.equal(islam3.formatSunnahCara(null), '');
  assert.equal(islam3.formatMahfudzot(null), '');
  assert.equal(islam3.formatMakhrajHuruf(null), '');
  assert.equal(islam3.formatMakhrajKelompok(null), '');
});
