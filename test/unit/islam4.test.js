// Test fitur islam & keluarga (islam4): panduan pernikahan, doa sakinah,
// tarbiyah, papan Ramadan persisten, tracker murajaah hafalan persisten,
// kuis tebak surat (sesi per chat), aqiqah, walimah, manasik, sedekah
// jariyah, jamak qashar, doa musafir, adat nikah daerah, buku tali kasih
// persisten, makna prosesi adat, dan template sambutan panitia.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { importWithTestData } from '../helper.js';

const { islam4 } = await importWithTestData(['src/lib/islam4.js']);

const CHAT = '62810islam@s.whatsapp.net';
const CHAT2 = '62811islam@s.whatsapp.net';
const USER = '62812hafal@s.whatsapp.net';
const USER2 = '62813hafal@s.whatsapp.net';

// Waktu WIB tetap: 2026-01-01.
const TS = Date.UTC(2026, 0, 1);
const TS_PLUS2 = Date.UTC(2026, 0, 2);

test('Bank tebak surat: ≥20 soal faktual dan konsisten (opsi 3, kunci cocok)', () => {
  const bank = islam4.TEBAKSURAT_BANK;
  assert.ok(bank.length >= 20, `bank >= 20, nyata ${bank.length}`);
  for (const s of bank) {
    assert.equal(s.opsi.length, 3, s.jawaban);
    assert.equal(s.opsi[s.kunci], s.jawaban, s.pertanyaan);
    assert.equal(new Set(s.opsi).size, 3, `opsi unik: ${s.jawaban}`);
  }
  const wajib = ['Al-Fatihah', 'Al-Ikhlas', 'Al-Falaq', 'An-Nas', 'Al-Kautsar', 'Al-Asr', 'Al-Lahab', 'Quraisy', 'Al-Fil', 'Al-Humazah', 'Al-Ma\u2019un'];
  const jawaban = bank.map((s) => s.jawaban);
  for (const w of wajib) assert.ok(jawaban.includes(w), `surat wajib ${w}`);
});

test('Kuis tebak surat: mulai → jawab kunci dari bank → skor berjalan', () => {
  const tampil = islam4.tebaksuratMulai(CHAT, { rand: () => 0, now: TS });
  assert.equal(tampil.nomor, 1);
  assert.equal(tampil.total, islam4.TEBAKSURAT_RONDE);
  assert.ok(tampil.pertanyaan.length > 10);
  assert.match(islam4.formatTebakSurat(tampil), /Tebak Surat.*Soal 1\/10/s);
  assert.match(islam4.formatTebakSurat(tampil), /A\./);

  // Sesi kedua ditolak selama ronde berjalan.
  assert.throws(() => islam4.tebaksuratMulai(CHAT, { rand: () => 0, now: TS }), /batal dulu/i);

  // Jawab soal pertama dengan kunci dari bank.
  const soal = islam4.TEBAKSURAT_BANK.find((s) => s.pertanyaan === tampil.pertanyaan);
  assert.ok(soal);
  const hasil = islam4.tebaksuratJawab(CHAT, 'ABC'[soal.kunci], { now: TS });
  assert.equal(hasil.benar, true);
  assert.equal(hasil.jawabanBenar, soal.jawaban);
  assert.equal(hasil.skor.benar, 1);
  assert.equal(hasil.sisa, islam4.TEBAKSURAT_RONDE - 1);
  assert.ok(hasil.berikutnya);
  assert.equal(islam4.tebaksuratBatal(CHAT), true, 'batal agar chat bersih untuk test lain');
});

test('Kuis tebak surat: jawaban salah, ronde selesai, sesi terhapus', () => {
  islam4.tebaksuratMulai(CHAT, { rand: () => 0, now: TS, jumlah: 2 });
  islam4.tebaksuratJawab(CHAT, 'A', { now: TS }); // soal 1
  const akhir = islam4.tebaksuratJawab(CHAT, 'A', { now: TS }); // soal 2 → selesai
  assert.ok(akhir);
  assert.equal(akhir.selesai, true);
  assert.match(akhir.pesan, /Skor: \d+\/2/);
  assert.equal(islam4.tebaksuratJawab(CHAT, 'A', { now: TS }), null, 'sesi selesai');
  assert.equal(islam4.tebaksuratBatal(CHAT), false);
});

test('Kuis tebak surat: pilihan invalid, batal, chat terpisah, TTL 10 menit', () => {
  assert.equal(islam4.tebaksuratJawab(CHAT2, 'A', { now: TS }), null);
  islam4.tebaksuratMulai(CHAT2, { rand: () => 0, now: TS, jumlah: 1 });
  const err = islam4.tebaksuratJawab(CHAT2, 'Z', { now: TS });
  assert.ok(err.error);
  assert.match(err.error, /A-C/);
  // TTL: setelah 10 menit sesi kedaluwarsa.
  const kedaluwarsa = islam4.tebaksuratJawab(CHAT2, 'A', { now: TS + islam4.TEBAKSURAT_SESSION_TTL + 1 });
  assert.equal(kedaluwarsa, null);
  // Batal manual.
  islam4.tebaksuratMulai(CHAT2, { rand: () => 0, now: TS, jumlah: 1 });
  assert.equal(islam4.tebaksuratBatal(CHAT2), true);
  assert.equal(islam4.tebaksuratJawab(CHAT2, 'A', { now: TS }), null);
});

test('Pernikahan panduan: 3 tahap + ringkasan + disclaimer ustadz', () => {
  for (const tahap of ['meminang', 'akad', 'pasca']) {
    const p = islam4.pernikahanPanduan(tahap);
    assert.ok(p.langkah.length >= 3, tahap);
    assert.ok(p.syaratWajib.length >= 2, tahap);
    assert.ok(p.sunnah.length >= 2, tahap);
    assert.match(p.teks, /ustadz\/lembaga resmi/);
  }
  const ringkas = islam4.pernikahanPanduan();
  assert.equal(ringkas.semua, true);
  assert.match(ringkas.teks, /Meminang/);
  assert.throws(() => islam4.pernikahanPanduan('pacaran'), /Pilihan:/);
});

test('Sakinah: 4 topik doa latin + arti + adab; ringkasan; error', () => {
  for (const topik of ['pagi', 'makan', 'tidur', 'masuk_rumah']) {
    const s = islam4.sakinahPanduan(topik);
    assert.ok(s.doa.latin.length > 10, topik);
    assert.ok(s.doa.arti.length > 10, topik);
    assert.ok(s.adab.length >= 2, topik);
  }
  assert.match(islam4.sakinahPanduan().teks, /4 momen/);
  assert.equal(islam4.sakinahPanduan().topik, null);
  assert.throws(() => islam4.sakinahPanduan('berangkat'), /Pilihan:/);
});

test('Tarbiyah: 5 kelompok usia + prinsip/aktivitas/teladan; error', () => {
  for (const usia of ['0-3', '4-6', '7-9', '10-12', 'remaja']) {
    const t = islam4.tarbiyahPanduan(usia);
    assert.ok(t.prinsip.length >= 2, usia);
    assert.ok(t.aktivitas.length >= 2, usia);
    assert.ok(t.teladan.length >= 2, usia);
    assert.match(t.teks, /Tarbiyah Anak/);
  }
  assert.throws(() => islam4.tarbiyahPanduan('dewasa'), /Pilihan:/);
});

test('Ramadan set: papan dibuat (persisten), papan ganda & target invalid ditolak', () => {
  const p = islam4.ramadanSet(CHAT, 30, { now: TS });
  assert.equal(p.targetHari, 30);
  assert.equal(p.mulai, '2026-01-01');
  assert.equal(p.akhir, '2026-01-30');
  assert.deepEqual(p.item, islam4.ITEM_RAMADAN);
  assert.match(p.teks, /Papan Ibadah Ramadan/);

  assert.throws(() => islam4.ramadanSet(CHAT, 30, { now: TS }), /sudah ada/);
  assert.throws(() => islam4.ramadanSet(CHAT2, 0, { now: TS }), /Target hari harus angka 1-30/);
  assert.throws(() => islam4.ramadanSet(CHAT2, 31, { now: TS }), /Target hari harus angka 1-30/);
  assert.throws(() => islam4.ramadanSet(CHAT2, 7.5, { now: TS }), /Target hari harus angka/);
  // Target default = 30.
  assert.equal(islam4.ramadanSet(CHAT2, undefined, { now: TS }).targetHari, 30);
});

test('Ramadan cekin: default hari ini, duplikat & tanggal invalid ditolak', () => {
  const c = islam4.ramadanCekin(CHAT, 'sahur', undefined, { now: TS });
  assert.equal(c.tanggal, '2026-01-01');
  assert.equal(c.hariKe, 1);
  assert.equal(c.item, 'sahur');
  assert.match(c.teks, /Sahur & imsak/);

  assert.throws(() => islam4.ramadanCekin(CHAT, 'sahur', undefined, { now: TS }), /sudah dicek/);
  assert.throws(() => islam4.ramadanCekin(CHAT, 'bukpuasa', undefined, { now: TS }), /tidak dikenal/);
  assert.throws(() => islam4.ramadanCekin(CHAT, 'tarawih', '2025-12-31', { now: TS }), /sebelum papan dibuat/);
  assert.throws(() => islam4.ramadanCekin(CHAT, 'tarawih', '2026-01-31', { now: TS }), /di luar papan/);
  assert.throws(() => islam4.ramadanCekin(CHAT, 'tarawih', '2026-01-02', { now: TS }), /belum datang/);
  assert.throws(() => islam4.ramadanCekin(CHAT, 'tarawih', '01-02-2026', { now: TS }), /format YYYY-MM-DD/);
  // Cekin beberapa item & tanggal lain.
  islam4.ramadanCekin(CHAT, 'tarawih', undefined, { now: TS });
  const c2 = islam4.ramadanCekin(CHAT, 'tilawah', '2026-01-02', { now: TS_PLUS2 });
  assert.equal(c2.hariKe, 2);
});

test('Ramadan status: progres per item & per hari', () => {
  const s = islam4.ramadanStatus(CHAT, { now: TS_PLUS2 });
  assert.equal(s.targetHari, 30);
  assert.equal(s.perItem.sahur, 1);
  assert.equal(s.perItem.tarawih, 1);
  assert.equal(s.perItem.tilawah, 1);
  assert.equal(s.totalCek, 3);
  assert.equal(s.hariAktif, 2);
  assert.match(s.teks, /Total : 3\/150 kotak/);
  assert.match(s.teks, /H1 :/);
  assert.match(s.teks, /H2 :/);
  // Status tanpa papan → error.
  assert.throws(() => islam4.ramadanStatus('62899kosong@s.whatsapp.net', { now: TS }), /Belum ada papan/);
});

test('Ramadan hapus: papan hilang + status error setelahnya', () => {
  const h = islam4.ramadanHapus(CHAT2, { now: TS });
  assert.equal(h.dihapus, true);
  assert.equal(h.targetHari, 30);
  assert.throws(() => islam4.ramadanStatus(CHAT2, { now: TS }), /Belum ada papan/);
  assert.throws(() => islam4.ramadanCekin(CHAT2, 'sahur', undefined, { now: TS }), /Belum ada papan/);
  assert.throws(() => islam4.ramadanHapus(CHAT2, { now: TS }), /Belum ada papan/);
});

test('Hafalan set: validasi target & daftar per pengguna', () => {
  const t1 = islam4.hafalSet(USER, { juz: 30, surat: 'An-Naba', ayatMulai: 1, ayatSelesai: 40 }, { now: TS });
  assert.equal(t1.id, 1);
  assert.equal(t1.juz, 30);
  assert.equal(t1.ayatSelesai, 40);
  assert.equal(t1.dibuat, '2026-01-01');
  assert.deepEqual(t1.murajaah, []);

  const t2 = islam4.hafalSet(USER, { juz: 1, surat: 'Al-Baqarah', ayatMulai: 1, ayatSelesai: 20 }, { now: TS });
  assert.equal(t2.id, 2);

  assert.throws(() => islam4.hafalSet(USER, { juz: 31, surat: 'X', ayatMulai: 1, ayatSelesai: 5 }), /Juz harus angka 1-30/);
  assert.throws(() => islam4.hafalSet(USER, { juz: 1, surat: '', ayatMulai: 1, ayatSelesai: 5 }), /Nama surat wajib/);
  assert.throws(() => islam4.hafalSet(USER, { juz: 1, surat: 'X', ayatMulai: 0, ayatSelesai: 5 }), /Ayat mulai harus angka 1-286/);
  assert.throws(() => islam4.hafalSet(USER, { juz: 1, surat: 'X', ayatMulai: 5, ayatSelesai: 3 }), /Ayat selesai harus ≥ ayat mulai/);
  // Pengguna lain terpisah.
  assert.equal(islam4.hafalStatus(USER2, { now: TS }).total, 0);
});

test('Hafalan murajaah: tandai, streak berturut, duplikat & invalid ditolak', () => {
  const m1 = islam4.hafalMurajaah(USER, 1, undefined, { now: TS });
  assert.equal(m1.targetId, 1);
  assert.equal(m1.surat, 'An-Naba');
  assert.equal(m1.totalMurajaah, 1);
  assert.equal(m1.streak, 1);

  const m2 = islam4.hafalMurajaah(USER, 1, undefined, { now: TS_PLUS2 });
  assert.equal(m2.streak, 2, 'streak 2 hari berturut');
  assert.equal(m2.totalMurajaah, 2);

  assert.throws(() => islam4.hafalMurajaah(USER, 1, undefined, { now: TS_PLUS2 }), /sudah dicatat/);
  assert.throws(() => islam4.hafalMurajaah(USER, 1, '2026-01-03', { now: TS_PLUS2 }), /belum datang/);
  assert.throws(() => islam4.hafalMurajaah(USER, 99, undefined, { now: TS }), /tidak ditemukan/);
  assert.throws(() => islam4.hafalMurajaah(USER, 1, '01-01-2026', { now: TS }), /format YYYY-MM-DD/);
});

test('Hafalan status & hapus: daftar target + streak, id tidak ada error', () => {
  const s = islam4.hafalStatus(USER, { now: TS_PLUS2 });
  assert.equal(s.total, 2);
  const target1 = s.targets.find((t) => t.id === 1);
  assert.equal(target1.streak, 2);
  assert.equal(target1.terakhir, '2026-01-02');
  assert.match(s.teks, /Tracker Murajaah Hafalan/);

  const h = islam4.hafalHapus(USER, 2);
  assert.equal(h.dihapus.surat, 'Al-Baqarah');
  assert.equal(h.sisa, 1);
  assert.equal(islam4.hafalStatus(USER, { now: TS_PLUS2 }).total, 1);
  assert.throws(() => islam4.hafalHapus(USER, 2), /tidak ditemukan/);
  // Tanpa target sama sekali.
  assert.throws(() => islam4.hafalMurajaah(USER2, 1, undefined, { now: TS }), /Belum ada target/);
});

test('Aqiqah: putra 2 kambing, putri 1, tasmiyah + disclaimer ustadz', () => {
  const putra = islam4.aqiqahPanduan('putra');
  assert.equal(putra.kambing, 2);
  assert.match(putra.waktu, /Hari ke-7/);
  assert.ok(putra.tasmiyah.length >= 2);
  assert.ok(putra.biayaTips.length >= 2);
  assert.match(putra.teks, /ustadz\/lembaga resmi/);

  const putri = islam4.aqiqahPanduan('putri');
  assert.equal(putri.kambing, 1);
  assert.match(putri.teks, /ustadz\/lembaga resmi/);
  assert.throws(() => islam4.aqiqahPanduan('kembar'), /Pilihan:/);
});

test('Walimah checklist: alokasi budget & validasi argumen', () => {
  const w = islam4.walimahChecklist({ budgetRupiah: 20_000_000, jumlahTamu: 200 });
  assert.equal(w.alokasi.menu, 11_000_000); // 55%
  assert.equal(w.alokasi.perlengkapan, 3_000_000);
  assert.equal(w.alokasi.cadangan, 2_000_000);
  assert.equal(w.perTamu, 100_000);
  assert.ok(w.komponenWajib.length >= 4);
  assert.ok(w.komponenOpsional.length >= 4);
  assert.ok(w.tipsHemat.length >= 4);
  assert.match(w.teks, /Rp 20\.000\.000/);
  assert.match(w.teks, /ustadz\/lembaga resmi/);

  assert.throws(() => islam4.walimahChecklist({ budgetRupiah: 100_000, jumlahTamu: 100 }), /Budget harus angka/);
  assert.throws(() => islam4.walimahChecklist({ budgetRupiah: 20_000_000, jumlahTamu: 5 }), /Jumlah tamu harus angka 10-3000/);
});

test('Manasik dzikir: 4 tahap detail + ringkasan; error', () => {
  for (const tahap of ['ihram', 'tawaf', 'sai', 'wukuf']) {
    const m = islam4.manasikDzikir(tahap);
    assert.ok(m.doa.latin.length > 20, tahap);
    assert.ok(m.doa.arti.length > 20, tahap);
    assert.ok(m.adab.length >= 2, tahap);
  }
  assert.match(islam4.manasikDzikir().teks, /4 tahap/);
  assert.throws(() => islam4.manasikDzikir('mabit'), /Pilihan:/);
});

test('Sedekah jariyah: definisi + 8 contoh + dalil ringkas', () => {
  const s = islam4.sedekahJariyahPanduan();
  assert.equal(s.contoh.length, 8);
  assert.ok(s.tips.length >= 4);
  assert.match(s.dalil, /HR Muslim/);
  assert.match(s.teks, /amal jariyah/);
});

test('Jamak qashar: 3 metode (syarat, rakaat, niat) + disclaimer ustadz', () => {
  for (const metode of ['jamak_taqdim', 'jamak_takhir', 'qashar']) {
    const j = islam4.jamakQasharPanduan(metode);
    assert.ok(j.kondisi.length >= 2, metode);
    assert.match(j.rakaat, /rakaat/);
    assert.match(j.urutanNiat, /Niat/);
    assert.match(j.teks, /ustadz\/lembaga resmi/);
    assert.match(j.teks, /madzhab/);
  }
  assert.match(islam4.jamakQasharPanduan().teks, /3 metode/);
  assert.throws(() => islam4.jamakQasharPanduan('jumat'), /Pilihan:/);
});

test('Doa musafir: 3 tahap (latin + arti + adab) + ringkasan', () => {
  for (const tahap of ['sebelum', 'di_jalan', 'sampai']) {
    const d = islam4.doaMusafir(tahap);
    assert.ok(d.doa.latin.length > 20, tahap);
    assert.ok(d.doa.arti.length > 20, tahap);
    assert.ok(d.adab.length >= 2, tahap);
  }
  assert.match(islam4.doaMusafir().teks, /3 tahap/);
  assert.throws(() => islam4.doaMusafir('kembali'), /Pilihan:/);
});

test('Adat nikah daerah: bank 10 daerah + makna + disclaimer tetua', () => {
  for (const daerah of ['jawa', 'sunda', 'batak', 'minang', 'bugis', 'betawi', 'madura', 'bali', 'dayak', 'aceh']) {
    const a = islam4.adatNikahDaerah(daerah);
    assert.ok(a.prosesi.length >= 4, daerah);
    assert.ok(a.makna.length > 30, daerah);
    assert.match(a.teks, /tanyakan tetua adat/);
  }
  assert.throws(() => islam4.adatNikahDaerah('yogya'), /Pilihan:/);
});

test('Tali kasih catat: entri tersimpan + validasi nama/nominal/jenis', () => {
  const e1 = islam4.talikasihCatat(CHAT, { nama: 'Pak RT', rupiah: 500_000, jenis: 'sumbangan' }, { now: TS });
  assert.equal(e1.id, 1);
  assert.equal(e1.rupiah, 500_000);
  assert.equal(e1.tanggal, '2026-01-01');

  islam4.talikasihCatat(CHAT, { nama: 'Bu Sari', rupiah: 250_000, jenis: 'amplop' }, { now: TS });
  islam4.talikasihCatat(CHAT, { nama: 'pak rt', rupiah: 100_000, jenis: 'tali_kasih' }, { now: TS });

  assert.throws(() => islam4.talikasihCatat(CHAT, { nama: '', rupiah: 1000, jenis: 'amplop' }), /Nama pemberi wajib/);
  assert.throws(() => islam4.talikasihCatat(CHAT, { nama: 'A', rupiah: 999, jenis: 'amplop' }), /Nominal harus angka/);
  assert.throws(() => islam4.talikasihCatat(CHAT, { nama: 'A', rupiah: 1000, jenis: 'hadiah' }), /Jenis .* tidak dikenal/);
});

test('Tali kasih rekap: total, jumlah pemberi unik, per jenis; hapus', () => {
  const r = islam4.talikasihRekap(CHAT);
  assert.equal(r.total, 850_000);
  assert.equal(r.jumlahPemberi, 2, '"Pak RT" dan "pak rt" dihitung satu pemberi');
  assert.equal(r.perJenis.sumbangan, 500_000);
  assert.equal(r.perJenis.amplop, 250_000);
  assert.equal(r.perJenis.tali_kasih, 100_000);
  assert.match(r.teks, /Rp 850\.000/);
  assert.match(r.teks, /Jumlah pemberi : 2 orang/);

  const h = islam4.talikasihHapus(CHAT, 2);
  assert.equal(h.dihapus.nama, 'Bu Sari');
  assert.equal(h.sisa, 2);
  assert.equal(islam4.talikasihRekap(CHAT).total, 600_000);
  assert.throws(() => islam4.talikasihHapus(CHAT, 2), /tidak ditemukan/);
  assert.throws(() => islam4.talikasihRekap(CHAT2), /masih kosong/);
  assert.throws(() => islam4.talikasihHapus(CHAT2, 1), /masih kosong/);
});

test('Prosesi makna: bank ≥10 + alias pinji → lamaran + disclaimer tetua', () => {
  for (const prosesi of ['lamaran', 'seserahan', 'akad', 'resepsi', 'selamatan', 'sungkeman', 'siraman', 'midodareni', 'tepungtawar', 'batagakpenghulu', 'mappacci', 'ngunduhmantu']) {
    const p = islam4.prosesiMakna(prosesi);
    assert.ok(p.makna.length > 30, prosesi);
    assert.match(p.teks, /tanyakan tetua adat/);
  }
  const pinji = islam4.prosesiMakna('pinji');
  assert.equal(pinji.kunci, 'lamaran');
  const tawar = islam4.prosesiMakna('tepunG tawar');
  assert.equal(tawar.kunci, 'tepungtawar');
  assert.throws(() => islam4.prosesiMakna('ngaben'), /Pilihan:/);
});

test('Sambutan panitia: teks lengkap salam → puji syukur → terima kasih per poin → penutup', () => {
  const s = islam4.sambutanPanitiaBuat({
    acara: 'Walimah Ananda Rina & Bagus',
    tempat: 'Kediaman mempelai wanita',
    poinTerimaKasih: ['Bapak Kades dan perangkat', 'Seluruh tamu undangan', 'Panitia dapur'],
  });
  assert.match(s.teks, /Assalamu'alaikum warahmatullahi wabarakatuh/);
  assert.match(s.teks, /Alhamdulillah, puji syukur/);
  assert.match(s.teks, /\*Walimah Ananda Rina & Bagus\* di Kediaman mempelai wanita/);
  assert.match(s.teks, /1\. Bapak Kades dan perangkat/);
  assert.match(s.teks, /3\. Panitia dapur/);
  assert.match(s.teks, /memohon maaf/);
  assert.match(s.teks, /silaturahmi/);
  assert.match(s.teks, /Wassalamu'alaikum warahmatullahi wabarakatuh/);

  // Tanpa poin → fallback umum.
  const s2 = islam4.sambutanPanitiaBuat({ acara: 'Pengajian rutin blok' });
  assert.match(s2.teks, /seluruh tamu undangan/);

  assert.throws(() => islam4.sambutanPanitiaBuat({ acara: 'a' }), /Nama acara wajib diisi/);
  assert.throws(() => islam4.sambutanPanitiaBuat({ acara: 'Acara', poinTerimaKasih: new Array(11).fill('x') }), /maksimal 10/);
});
