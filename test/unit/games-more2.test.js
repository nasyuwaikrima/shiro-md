// Test paket game kedua: bank lagu daerah, scattergories, bingo grup,
// melengkapi pantun, pixelasi gambar (sharp), dan hitung mundur acara.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import sharp from 'sharp';
import {
  LAGU_BANK,
  LAGU_NYAWA,
  SCATTER_KATEGORI,
  SCATTER_JUMLAH_KATEGORI,
  SCATTER_SKOR,
  BINGO_ANGKA_MIN,
  BINGO_ANGKA_MAKS,
  PANTUN_BANK,
  PANTUN_RIMA,
  PANTUN_KESEMPATAN,
  PIXEL_LEVEL_MIN,
  PIXEL_LEVEL_MAX,
  PIXEL_LEVEL_BAWAAN,
  COUNTDOWN_MAKS,
  laguMulai,
  laguAktif,
  laguJawab,
  laguBatal,
  scatterMulai,
  scatterJawab,
  scatterStatus,
  bingoMulai,
  bingoCentang,
  bingoCek,
  bingoKartu,
  pantunLanjut,
  pantunCek,
  pantunSkor,
  pixelateLevel,
  pixelateGambar,
  countdownSet,
  countdownList,
  countdownHapus,
} from '../../src/lib/games-more2.js';

const nol = () => 0;

test('bank lagu: minimal 15, daerah valid, petunjuk 3 bertahap', () => {
  assert.ok(LAGU_BANK.length >= 15, `bank ${LAGU_BANK.length} lagu`);
  const daerahValid = new Set([
    'Jawa Timur', 'Jawa Tengah', 'Jawa Barat', 'Kalimantan Selatan',
    'Papua', 'Maluku', 'Jakarta', 'Riau', 'Sumatera Utara', 'Sumatera Barat',
  ]);
  assert.ok(LAGU_BANK.every((l) => daerahValid.has(l.daerah)), 'ada asal daerah tidak wajar');
  assert.equal(new Set(LAGU_BANK.map((l) => l.judul)).size, LAGU_BANK.length, 'ada judul ganda');
  for (const l of LAGU_BANK) {
    assert.equal(l.petunjuk.length, 3);
    assert.ok(l.petunjuk.every((p) => p.trim().length > 0));
    assert.ok(l.petunjuk[0].includes(l.daerah), 'petunjuk pertama harus menyebut daerah');
  }
  assert.equal(LAGU_NYAWA, 3);
});

test('lagu: mulai → salah buka petunjuk → benar dari state.jawaban', () => {
  const c = 'lagu-benar@g.us';
  const mulai = laguMulai(c, { rand: nol });
  assert.equal(mulai.petunjuk, LAGU_BANK[0].petunjuk[0]);
  assert.equal(mulai.petunjukKe, 1);
  assert.equal(mulai.totalPetunjuk, 3);
  assert.equal(mulai.nyawa, LAGU_NYAWA);
  const aktif = laguAktif(c);
  assert.ok(aktif);
  assert.equal(aktif.jawaban, LAGU_BANK[0].judul);
  const salah = laguJawab(c, 'ngawur');
  assert.equal(salah.benar, false);
  assert.equal(salah.selesai, false);
  assert.equal(salah.nyawa, LAGU_NYAWA - 1);
  assert.equal(salah.petunjukKe, 2);
  assert.equal(salah.petunjuk, LAGU_BANK[0].petunjuk[1]);
  const benar = laguJawab(c, `  ${LAGU_BANK[0].judul.toUpperCase()}!  `);
  assert.equal(benar.benar, true);
  assert.equal(benar.selesai, true);
  assert.equal(benar.petunjukKe, 2);
  assert.equal(benar.judul, LAGU_BANK[0].judul);
  assert.equal(benar.daerah, LAGU_BANK[0].daerah);
  assert.equal(laguAktif(c), null);
  assert.throws(() => laguJawab(c, 'lagu apa'), /Tidak ada ronde tebak lagu/);
});

test('lagu: salah 3x habis nyawa → selesai & jawaban terungkap', () => {
  const c = 'lagu-habis@g.us';
  laguMulai(c, { rand: nol });
  const r1 = laguJawab(c, 'x1');
  assert.equal(r1.nyawa, 2);
  const r2 = laguJawab(c, 'x2');
  assert.equal(r2.nyawa, 1);
  assert.equal(r2.petunjuk, LAGU_BANK[0].petunjuk[2]);
  const r3 = laguJawab(c, 'x3');
  assert.equal(r3.benar, false);
  assert.equal(r3.selesai, true);
  assert.equal(r3.nyawa, 0);
  assert.equal(r3.judul, LAGU_BANK[0].judul);
  assert.equal(r3.daerah, LAGU_BANK[0].daerah);
  assert.equal(laguAktif(c), null);
});

test('lagu: batal membuka jawaban, dobel mulai ditolak', () => {
  assert.equal(laguBatal('lagu-batal-0@g.us'), null);
  const c = 'lagu-batal@g.us';
  laguMulai(c, { rand: nol });
  assert.throws(() => laguMulai(c, { rand: nol }), /Masih ada ronde tebak lagu/);
  const batal = laguBatal(c);
  assert.ok(batal);
  assert.equal(batal.batal, true);
  assert.equal(batal.judul, LAGU_BANK[0].judul);
  assert.equal(batal.daerah, LAGU_BANK[0].daerah);
  assert.equal(laguAktif(c), null);
  assert.equal(laguBatal(c), null);
});

test('scatter: huruf ditentukan divalidasi, kategori acak deterministik', () => {
  const c = 'scatter-mulai@g.us';
  assert.throws(() => scatterMulai(c, { huruf: '1' }), /Huruf harus satu huruf A-Z/);
  assert.throws(() => scatterMulai(c, { huruf: 'AB' }), /Huruf harus satu huruf A-Z/);
  const s = scatterMulai(c, { huruf: 'b', rand: nol });
  assert.equal(s.huruf, 'B');
  assert.equal(s.kategori.length, SCATTER_JUMLAH_KATEGORI);
  assert.equal(new Set(s.kategori).size, SCATTER_JUMLAH_KATEGORI);
  assert.ok(s.kategori.every((k) => SCATTER_KATEGORI.includes(k)));
  assert.throws(() => scatterMulai(c, { huruf: 'B', rand: nol }), /Masih ada sesi Scattergories/);
  const selesai = scatterJawab(c, ['b1', 'b2', 'b3', 'b4', 'b5']);
  assert.equal(selesai.selesai, true);
  assert.equal(selesai.skor, SCATTER_JUMLAH_KATEGORI * SCATTER_SKOR);
  assert.match(scatterStatus(c), /Tidak ada sesi Scattergories/);

  const c2 = 'scatter-acak-a@g.us';
  const c3 = 'scatter-acak-b@g.us';
  const s2 = scatterMulai(c2, { rand: nol });
  const s3 = scatterMulai(c3, { rand: nol });
  assert.equal(s2.huruf, 'A');
  assert.deepEqual(s2.kategori, s3.kategori);
  scatterJawab(c2, ['a1', 'a2', 'a3', 'a4', 'a5']);
  scatterJawab(c3, ['a6', 'a7', 'a8', 'a9', 'a10']);
});

test('scatter: valid, duplikat, salah awal, kosong, sampai selesai', () => {
  const c = 'scatter-jawab@g.us';
  const s = scatterMulai(c, { huruf: 'B', rand: nol });
  const r1 = scatterJawab(c, ['bb']);
  assert.equal(r1.hasil[0].valid, true);
  assert.equal(r1.hasil[0].jawaban, 'bb');
  assert.equal(r1.hasil[0].kategori, s.kategori[0]);
  assert.equal(r1.skor, SCATTER_SKOR);
  assert.equal(r1.selesai, false);

  const r2 = scatterJawab(c, ['bb']);
  assert.equal(r2.hasil[0].valid, false);
  assert.equal(r2.hasil[0].alasan, 'sudah dijawab');

  const r3 = scatterJawab(c, ['', 'bb']);
  assert.equal(r3.hasil[0].alasan, 'sudah dijawab');
  assert.equal(r3.hasil[1].alasan, 'duplikat');

  const rKosong = scatterJawab(c, ['', '', '', '', '']);
  assert.equal(rKosong.hasil[1].alasan, 'kosong');

  const r4 = scatterJawab(c, ['', '', 'cc']);
  assert.equal(r4.hasil[2].alasan, 'awal');

  const status = scatterStatus(c);
  assert.match(status, /huruf B/);
  assert.match(status, /skor 10/);

  const r5 = scatterJawab(c, ['', '', 'b2', 'b3', 'b4']);
  assert.equal(r5.skor, 4 * SCATTER_SKOR);
  assert.equal(r5.selesai, false);

  const r6 = scatterJawab(c, ['', 'b5']);
  assert.equal(r6.selesai, true);
  assert.equal(r6.skor, SCATTER_JUMLAH_KATEGORI * SCATTER_SKOR);
  assert.match(scatterStatus(c), /Tidak ada sesi Scattergories/);
  assert.throws(() => scatterJawab(c, ['bb']), /Tidak ada sesi Scattergories/);
  assert.throws(() => scatterJawab('scatter-kosong@g.us', ['bb']), /Tidak ada sesi Scattergories/);
});

test('bingo: mulai, kartu unik deterministik, pemain maks 10', () => {
  const c = 'bingo-mulai@g.us';
  const kecil = /** @type {3|4|5} */ (2);
  const besar = /** @type {3|4|5} */ (6);
  const pecah = /** @type {3|4|5} */ (3.5);
  assert.throws(() => bingoMulai(c, { ukuran: kecil }), /Ukuran grid bingo harus 3, 4, atau 5/);
  assert.throws(() => bingoMulai(c, { ukuran: besar }), /Ukuran grid bingo harus 3, 4, atau 5/);
  assert.throws(() => bingoMulai(c, { ukuran: pecah }), /Ukuran grid bingo harus 3, 4, atau 5/);

  const sesi = bingoMulai(c, { ukuran: 3, pemain: [1, 2], rand: nol });
  assert.equal(sesi.ukuran, 3);
  assert.deepEqual(sesi.pemain.map((p) => p.nomor), [1, 2]);
  assert.deepEqual(sesi.pemain[0].kartu, [1, 2, 3, 4, 5, 6, 7, 8, 9]);
  assert.deepEqual(sesi.pemain[1].kartu, [1, 2, 3, 4, 5, 6, 7, 8, 9]);
  assert.throws(() => bingoMulai(c, { ukuran: 3, rand: nol }), /Masih ada permainan bingo/);

  const k1 = bingoKartu(c, 1);
  assert.ok(k1.includes('[ 1]'));
  assert.ok(k1.includes('[ 9]'));
  assert.ok(!k1.includes('( 1)'));
  assert.ok(bingoKartu(c, 2).includes('P2'));

  for (let n = 3; n <= 10; n++) bingoKartu(c, n);
  assert.throws(() => bingoKartu(c, 0), /Nomor pemain harus 1-10/);
  assert.throws(() => bingoKartu(c, 11), /Nomor pemain harus 1-10/);

  bingoCentang(c, 1, 1);
  bingoCentang(c, 1, 5);
  bingoCentang(c, 1, 9);
  const menang = bingoCek(c, 1);
  assert.equal(menang.bingo, true);
  assert.deepEqual(menang.garis, [{ jenis: 'diagonal', posisi: [0, 4, 8] }]);
  assert.throws(() => bingoCek(c, 1), /Tidak ada permainan bingo/);
  assert.throws(() => bingoKartu(c, 1), /Tidak ada permainan bingo/);
});

test('bingo: angka invalid ditolak, centang baris penuh → BINGO', () => {
  const c = 'bingo-centang@g.us';
  bingoMulai(c, { ukuran: 3, pemain: [1], rand: nol });
  assert.throws(() => bingoCentang(c, 1, 0), /Angka harus bilangan 1-75/);
  assert.throws(() => bingoCentang(c, 1, 76), /Angka harus bilangan 1-75/);
  assert.throws(() => bingoCentang(c, 1, 2.5), /Angka harus bilangan 1-75/);
  assert.equal(bingoCentang(c, 1, 1).ketemu, true);
  assert.equal(bingoCentang(c, 1, 50).ketemu, false);
  assert.equal(bingoCentang(c, 2, 2).nomor, 2);
  let cek = bingoCek(c, 1);
  assert.equal(cek.bingo, false);
  assert.deepEqual(cek.garis, []);
  bingoCentang(c, 1, 2);
  bingoCentang(c, 1, 5);
  const kartu = bingoKartu(c, 1);
  assert.ok(kartu.includes('( 1)'));
  assert.ok(kartu.includes('( 2)'));
  assert.ok(kartu.includes('( 5)'));
  assert.ok(kartu.includes('[ 3]'));
  assert.ok(kartu.includes('[ 9]'));
  assert.equal(bingoCek(c, 1).bingo, false);
  bingoCentang(c, 1, 9);
  cek = bingoCek(c, 1);
  assert.equal(cek.bingo, true);
  assert.deepEqual(cek.garis, [{ jenis: 'diagonal', posisi: [0, 4, 8] }]);
  assert.throws(() => bingoCentang(c, 1, 4), /Tidak ada permainan bingo/);
});

test('bingo: baris dan kolom penuh terdeteksi', () => {
  const cBaris = 'bingo-baris@g.us';
  bingoMulai(cBaris, { ukuran: 3, pemain: [1], rand: nol });
  bingoCentang(cBaris, 1, 1);
  bingoCentang(cBaris, 1, 2);
  bingoCentang(cBaris, 1, 3);
  const baris = bingoCek(cBaris, 1);
  assert.equal(baris.bingo, true);
  assert.deepEqual(baris.garis, [{ jenis: 'baris', posisi: [0, 1, 2] }]);

  const cKolom = 'bingo-kolom@g.us';
  bingoMulai(cKolom, { ukuran: 3, pemain: [1], rand: nol });
  bingoCentang(cKolom, 1, 1);
  bingoCentang(cKolom, 1, 4);
  bingoCentang(cKolom, 1, 7);
  const kolom = bingoCek(cKolom, 1);
  assert.equal(kolom.bingo, true);
  assert.deepEqual(kolom.garis, [{ jenis: 'kolom', posisi: [0, 3, 6] }]);
});

test('bingo: kartu 4x4 acak unik, kartu penuh menghasilkan 10 garis', () => {
  const c = 'bingo-4x4@g.us';
  const sesi = bingoMulai(c, { ukuran: 4, pemain: [1] });
  const kartu = sesi.pemain[0].kartu;
  assert.equal(kartu.length, 16);
  assert.equal(new Set(kartu).size, 16);
  assert.ok(kartu.every((n) => n >= BINGO_ANGKA_MIN && n <= BINGO_ANGKA_MAKS));
  for (const n of kartu) bingoCentang(c, 1, n);
  const cek = bingoCek(c, 1);
  assert.equal(cek.bingo, true);
  assert.equal(cek.garis.length, 10);
  assert.ok(cek.garis.filter((g) => g.jenis === 'baris').length === 4);
  assert.ok(cek.garis.filter((g) => g.jenis === 'kolom').length === 4);
  assert.ok(cek.garis.filter((g) => g.jenis === 'diagonal').length === 2);
});

test('bank pantun: minimal 12, bait 3 baris, rima a-a-a-a konsisten', () => {
  assert.ok(PANTUN_BANK.length >= 12, `bank ${PANTUN_BANK.length} pantun`);
  assert.equal(PANTUN_RIMA, 'a-a-a-a');
  assert.equal(PANTUN_KESEMPATAN, 2);
  for (const p of PANTUN_BANK) {
    assert.equal(p.bait.length, 3);
    assert.ok(p.bait.every((b) => b.trim().length > 0));
    assert.ok(p.jawaban.trim().length > 0);
    assert.ok(!p.bait.includes(p.jawaban), 'jawaban tidak boleh bocor di bait');
    const akhir = p.jawaban.slice(-1);
    for (const b of p.bait) assert.equal(b.slice(-1), akhir, `rima putus: "${b}"`);
  }
});

test('pantun: benar menambah skor & lanjut, salah 2x buka jawaban', () => {
  const c = 'pantun-siklus@g.us';
  assert.equal(pantunSkor(c), 0);
  const t1 = pantunLanjut(c, { rand: nol });
  assert.deepEqual(t1.bait, PANTUN_BANK[0].bait);
  assert.equal(t1.rima, PANTUN_RIMA);
  assert.throws(() => pantunLanjut(c, { rand: nol }), /Masih ada pantun/);

  const s1 = pantunCek(c, 'ngawur sekali');
  assert.equal(s1.benar, false);
  assert.equal(s1.percobaan, 1);
  assert.equal(s1.sisa, 1);
  assert.equal(s1.jawaban, undefined);

  const benar = pantunCek(c, `  ${PANTUN_BANK[0].jawaban.toUpperCase()}!  `);
  assert.equal(benar.benar, true);
  assert.equal(benar.skor, 1);
  assert.ok(benar.pantunBaru);
  assert.deepEqual(benar.pantunBaru.bait, PANTUN_BANK[1].bait);

  const s2 = pantunCek(c, 'ngawur dua');
  assert.equal(s2.benar, false);
  assert.equal(s2.percobaan, 1);

  const s3 = pantunCek(c, 'ngawur tiga');
  assert.equal(s3.benar, false);
  assert.equal(s3.percobaan, PANTUN_KESEMPATAN);
  assert.equal(s3.jawaban, PANTUN_BANK[1].jawaban);
  assert.ok(s3.pantunBaru);
  assert.deepEqual(s3.pantunBaru.bait, PANTUN_BANK[0].bait);

  assert.equal(pantunSkor(c), 1);
  assert.equal(pantunSkor('pantun-lain@g.us'), 0);
});

test('pantun: tanpa sesi ditolak', () => {
  assert.throws(() => pantunCek('pantun-kosong@g.us', 'apa'), /Tidak ada pantun/);
});

test('pixelateLevel: rentang 8-64 divalidasi', () => {
  assert.equal(pixelateLevel(PIXEL_LEVEL_MIN), PIXEL_LEVEL_MIN);
  assert.equal(pixelateLevel(PIXEL_LEVEL_MAX), PIXEL_LEVEL_MAX);
  assert.equal(pixelateLevel('16'), 16);
  assert.ok(PIXEL_LEVEL_BAWAAN >= PIXEL_LEVEL_MIN && PIXEL_LEVEL_BAWAAN <= PIXEL_LEVEL_MAX);
  assert.throws(() => pixelateLevel(PIXEL_LEVEL_MIN - 1), /Level pikselasi harus angka 8-64/);
  assert.throws(() => pixelateLevel(PIXEL_LEVEL_MAX + 1), /Level pikselasi harus angka 8-64/);
  assert.throws(() => pixelateLevel(8.5), /Level pikselasi harus angka 8-64/);
  assert.throws(() => pixelateLevel('besar'), /Level pikselasi harus angka 8-64/);
});

test('pixelateGambar: PNG berukuran asli, buffer tak valid ditolak', async () => {
  const src = await sharp({
    create: { width: 100, height: 80, channels: 3, background: { r: 40, g: 120, b: 200 } },
  }).png().toBuffer();
  const hasil = await pixelateGambar(src, { level: 20 });
  const meta = await sharp(hasil).metadata();
  assert.equal(meta.format, 'png');
  assert.equal(meta.width, 100);
  assert.equal(meta.height, 80);

  const bawaan = await pixelateGambar(src);
  const metaBawaan = await sharp(bawaan).metadata();
  assert.equal(metaBawaan.format, 'png');
  assert.equal(metaBawaan.width, 100);

  await assert.rejects(() => pixelateGambar(src, { level: 4 }), /Level pikselasi/);
  const jelek = /** @type {any} */ ('bukan-buffer');
  await assert.rejects(() => pixelateGambar(jelek), /Berkas gambar tidak valid/);
});

test('countdown: set/list/sisa teks, tanggal lewat selesai, batas 5', () => {
  const c = 'countdown-1@g.us';
  assert.throws(() => countdownSet(c, ' ', '2030-01-01'), /Nama acara tidak boleh kosong/);
  assert.throws(() => countdownSet(c, 'X', '31-12-2030'), /Format tanggal harus YYYY-MM-DD/);
  assert.throws(() => countdownSet(c, 'X', '2030-02-30'), /Tanggal tidak valid/);
  assert.throws(() => countdownSet(c, 'X', '2030-12-31', '25:00'), /Jam tidak valid/);
  assert.throws(() => countdownSet(c, 'X', '2030-12-31', '0700'), /Format jam harus HH:mm/);

  const lebaran = countdownSet(c, 'Lebaran', '2030-12-31', '23:59');
  assert.equal(lebaran.nama, 'Lebaran');
  assert.equal(lebaran.tanggal, '2030-12-31');
  assert.equal(lebaran.jam, '23:59');
  assert.equal(lebaran.status, 'aktif');
  assert.ok(lebaran.sisaMs > 0);
  assert.match(lebaran.teks, /^\d+ hari \d+ jam \d+ menit$/);

  const lama = countdownSet(c, 'Tahun Lama', '2000-01-01');
  assert.equal(lama.status, 'selesai');
  assert.equal(lama.teks, 'Selesai');
  assert.ok(lama.sisaMs <= 0);

  const idul = countdownSet(c, 'IDUL FITRI', '2031-01-01');
  assert.equal(idul.jam, '00:00');

  const daftar = countdownList(c);
  assert.deepEqual(daftar.map((e) => e.nama), ['Tahun Lama', 'Lebaran', 'IDUL FITRI']);
  assert.equal(daftar[0].status, 'selesai');
  assert.equal(daftar[1].status, 'aktif');

  countdownSet(c, 'A', '2032-01-01');
  countdownSet(c, 'B', '2032-02-01');
  assert.throws(() => countdownSet(c, 'C', '2032-03-01'), /Maksimal 5 hitung mundur/);
  assert.throws(() => countdownSet(c, 'A', '2032-01-05'), /Sudah ada hitung mundur dengan nama itu/);
  assert.equal(countdownList(c).length, COUNTDOWN_MAKS);

  const hapusNama = countdownHapus(c, '  lebaran ');
  assert.equal(hapusNama.dihapus, true);
  assert.equal(hapusNama.nama, 'Lebaran');
  assert.deepEqual(countdownList(c).map((e) => e.nama), ['Tahun Lama', 'IDUL FITRI', 'A', 'B']);

  const hapusNomor = countdownHapus(c, 1);
  assert.equal(hapusNomor.dihapus, true);
  assert.equal(hapusNomor.nama, 'Tahun Lama');

  assert.throws(() => countdownHapus(c, 'ngasal'), /tidak ditemukan/);
  assert.throws(() => countdownHapus(c, 99), /Nomor hitung mundur harus 1-3/);
  assert.throws(() => countdownHapus('countdown-kosong@g.us', 'apa'), /Tidak ada hitung mundur/);
});
