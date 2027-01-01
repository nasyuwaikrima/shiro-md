// Test paket game4: 16 game terakhir (#685-#700).
// Sesi per chatId, TTL 10 menit, semua in-memory & tidak persisten.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  GAME4_SESSION_TTL,
  MUSIK_BANK, OLAHRAGA_BANK, LAGU_BANK, SURYA_BANK, KBBI_BANK, KOTA_BANK, TOKOH_BANK,
  TOD_TRUTH_BANK, TOD_DARE_BANK, WYR_BANK, NHIE_BANK, SIMON_BANK, ANTONIM_BANK,
  MEMORY_PALET, BKG_OPSI, CERITA_LEVEL, CERITA_TOTAL_SOAL,
  musikMulai, musikJawab, musikBatal, formatMusikSoal,
  olahragaMulai, olahragaJawab, olahragaBatal, formatOlahragaSoal,
  laguMulai, laguJawab, laguBatal, formatLaguSoal,
  suryaMulai, suryaJawab, suryaBatal, formatSuryaSoal,
  kbbiMulai, kbbiJawab, kbbiBatal, formatKbbiSoal,
  kotaMulai, kotaJawab, kotaBatal, formatKotaSoal,
  tokohMulai, tokohJawab, tokohBatal, formatTokohSoal,
  todMulai, todJawab, todSelesai, todStatus, todPilihTantangan,
  wyrMulai, wyrJawab, wyrBatal,
  nhieMulai, nhieJawab, nhieBatal,
  polaMulai, polaJawab, polaBatal, polaBuat,
  memoryMulai, memoryJawab, memoryBatal, memoryBuatDeret,
  simonMulai, simonJawab, simonBatal,
  ceritaMulai, ceritaJawab, ceritaBatal, ceritaBuatSoal,
  bkgJalan, bkgSkor, bkgReset,
  antonimMulai, antonimJawab, antonimSkip, antonimBatal, antonimCocok,
} from '../../src/lib/game4.js';

const nol = () => 0;
/** Huruf opsi untuk jawaban benar dari tampilan soal. @param {any} t @returns {string} */
const hurufKunci = (t) => 'ABC'[t.opsi.indexOf(t.jawabanBenar)];

test('GAME4_SESSION_TTL 10 menit', () => {
  assert.equal(GAME4_SESSION_TTL, 10 * 60_000);
});

test('bank MCQ valid: jumlah cukup, opsi 3 unik, kunci di dalam opsi, soal tidak bocor', () => {
  const minimum = [
    [MUSIK_BANK.length, 20], [OLAHRAGA_BANK.length, 20], [LAGU_BANK.length, 15],
    [SURYA_BANK.length, 20], [KBBI_BANK.length, 25], [KOTA_BANK.length, 20],
    [TOKOH_BANK.length, 20],
  ];
  for (const [jumlah, batas] of minimum) assert.ok(jumlah >= batas, `bank ${jumlah} < ${batas}`);
  const pasangan = [
    ['mu1@g.us', musikMulai, musikBatal],
    ['or1@g.us', olahragaMulai, olahragaBatal],
    ['lg1@g.us', laguMulai, laguBatal],
    ['sy1@g.us', suryaMulai, suryaBatal],
    ['kb1@g.us', kbbiMulai, kbbiBatal],
    ['kt1@g.us', kotaMulai, kotaBatal],
    ['tk1@g.us', tokohMulai, tokohBatal],
  ];
  for (const [c, mulaiFn, batalFn] of pasangan) {
    const mulai = /** @type {any} */ (mulaiFn);
    const batal = /** @type {any} */ (batalFn);
    const t = mulai(c, { rand: nol });
    assert.equal(t.opsi.length, 3);
    assert.equal(new Set(t.opsi).size, 3, `opsi dobol: ${t.opsi}`);
    assert.ok(t.opsi.includes(t.jawabanBenar), `kunci bocor: ${t.tanya}`);
    assert.ok(t.bahas.trim().length > 3);
    assert.ok(!t.tanya.toLowerCase().includes(t.jawabanBenar.toLowerCase()), `soal bocor jawaban: ${t.tanya}`);
    batal(c);
  }
  assert.throws(() => musikMulai('mu1@g.us', { jumlah: MUSIK_BANK.length + 1, rand: nol }), /Jumlah soal/);
});

test('#685 musik: mulai → jawab kunci dari state → maju otomatis; format; batal', () => {
  const c = 'mu2@g.us';
  const t1 = /** @type {any} */ (musikMulai(c, { rand: nol }));
  assert.equal(t1.nomor, 1);
  assert.equal(t1.total, 5);
  const r1 = /** @type {any} */ (musikJawab(c, hurufKunci(t1)));
  assert.equal(r1.benar, true);
  assert.equal(r1.skor.benar, 1);
  assert.ok(r1.berikutnya);
  assert.equal(r1.berikutnya.nomor, 2);
  const r2 = /** @type {any} */ (musikJawab(c, r1.berikutnya.jawabanBenar));
  assert.equal(r2.benar, true);
  const format = formatMusikSoal(t1);
  assert.match(format, /◉/);
  assert.match(format, /A\. /);
  assert.match(format, /Alat musik apa yang/);
  assert.match(format, /batal/);
  musikBatal(c);
  assert.equal(musikJawab(c, 'A'), null);
});

test('#686 olahraga: dobel mulai ditolak, ngawur error, jawab teks opsi, batal', () => {
  const c = 'or2@g.us';
  olahragaMulai(c, { rand: nol });
  assert.throws(() => olahragaMulai(c, { rand: nol }), /Masih ada Tebak Cabang Olahraga/);
  const gagal = /** @type {any} */ (olahragaJawab(c, 'Z'));
  assert.match(gagal.error, /Pilihan tidak dikenali/);
  const t = /** @type {any} */ (olahragaMulai('or3@g.us', { rand: nol }));
  const r = /** @type {any} */ (olahragaJawab('or3@g.us', t.jawabanBenar.toUpperCase()));
  assert.equal(r.benar, true);
  assert.equal(r.jawabanUser, t.jawabanBenar);
  assert.match(formatOlahragaSoal(t), /Cabang olahraga apa yang/);
  olahragaBatal('or3@g.us');
  assert.ok(olahragaBatal(c));
  assert.equal(olahragaBatal(c), false);
});

test('#687 lagu: ronde 2 soal tuntas → selesai & pesan skor', () => {
  const c = 'lg2@g.us';
  const t = /** @type {any} */ (laguMulai(c, { jumlah: 2, rand: nol }));
  assert.equal(t.total, 2);
  const r1 = /** @type {any} */ (laguJawab(c, hurufKunci(t)));
  assert.equal(r1.benar, true);
  assert.equal(r1.sisa, 1);
  const r2 = /** @type {any} */ (laguJawab(c, hurufKunci(r1.berikutnya)));
  assert.equal(r2.selesai, true);
  assert.match(r2.pesan, /Skor: 2\/2/);
  assert.match(formatLaguSoal(t), /Lagu apa yang/);
});

test('#694 surya: salah lalu benar, pembahasan ada, format', () => {
  const c = 'sy2@g.us';
  const t = /** @type {any} */ (suryaMulai(c, { jumlah: 1, rand: nol }));
  const idxKunci = t.opsi.indexOf(t.jawabanBenar);
  const salah = /** @type {any} */ (suryaJawab(c, idxKunci === 0 ? 'B' : 'A'));
  assert.equal(salah.benar, false);
  assert.ok(salah.pembahasan.length > 3);
  assert.equal(suryaJawab(c, t.jawabanBenar), null, 'ronde 1 soal harus selesai setelah satu jawaban');
  assert.match(formatSuryaSoal(t), /Kuis Tata Surya/);
  assert.equal(suryaBatal(c), false);
});

test('#695 kbbi: arti tidak dobol, mulai → jawab kunci → skor → batal', () => {
  assert.equal(new Set(KBBI_BANK.map((k) => k.arti)).size, KBBI_BANK.length, 'ada arti dobol');
  assert.equal(new Set(KBBI_BANK.map((k) => k.kata)).size, KBBI_BANK.length, 'ada kata dobol');
  const c = 'kb2@g.us';
  const t = /** @type {any} */ (kbbiMulai(c, { jumlah: 2, rand: nol }));
  assert.match(t.tanya, /menurut KBBI\?/);
  const r1 = /** @type {any} */ (kbbiJawab(c, String(t.opsi.indexOf(t.jawabanBenar) + 1)));
  assert.equal(r1.benar, true);
  const r2 = /** @type {any} */ (kbbiJawab(c, r1.berikutnya.jawabanBenar));
  assert.equal(r2.selesai, true);
  assert.match(r2.pesan, /Skor: 2\/2/);
  assert.match(formatKbbiSoal(t), /A\. /);
  assert.equal(kbbiBatal(c), false);
});

test('#696 kota: julukan & ciri muncul di soal; jawab A; batal', () => {
  const c = 'kt2@g.us';
  const t = /** @type {any} */ (kotaMulai(c, { rand: nol }));
  assert.match(t.tanya, /dijuluki/);
  const r = /** @type {any} */ (kotaJawab(c, 'A'));
  assert.equal(r.benar, t.opsi[0] === t.jawabanBenar);
  assert.ok(r.pembahasan.includes(t.jawabanBenar));
  kotaBatal(c);
  const t2 = /** @type {any} */ (kotaMulai('kt3@g.us', { rand: () => 0.9 }));
  const r2 = /** @type {any} */ (kotaJawab('kt3@g.us', hurufKunci(t2)));
  assert.equal(r2.benar, true);
  kotaBatal('kt3@g.us');
  assert.match(formatKotaSoal(t2), /Kota Indonesia mana yang/);
});

test('#700 tokoh: deskripsi tidak menyebut nama, jawab kunci dari state, batal', () => {
  const c = 'tk2@g.us';
  const t = /** @type {any} */ (tokohMulai(c, { jumlah: 3, rand: nol }));
  assert.equal(t.total, 3);
  const r1 = /** @type {any} */ (tokohJawab(c, hurufKunci(t)));
  assert.equal(r1.benar, true);
  const r2 = /** @type {any} */ (tokohJawab(c, hurufKunci(r1.berikutnya)));
  const r3 = /** @type {any} */ (tokohJawab(c, hurufKunci(r2.berikutnya)));
  assert.equal(r3.selesai, true);
  assert.match(r3.pesan, /Skor: 3\/3/);
  tokohBatal(c);
  assert.equal(tokohJawab(c, 'A'), null);
  assert.match(formatTokohSoal(t), /Tebak Tokoh Dunia/);
});

test('#688 tod: mulai → tantangan dari bank; jawab truth/dare; poin; selesai bonus; status', () => {
  const c = 'td1@g.us';
  const m = /** @type {any} */ (todMulai(c, { rand: nol }));
  assert.equal(m.jenis, 'truth');
  assert.ok(TOD_TRUTH_BANK.includes(m.tantangan));
  assert.equal(m.ronde, 1);
  assert.equal(m.poin, 0);
  const j1 = /** @type {any} */ (todJawab(c, 'dare', { rand: nol }));
  assert.equal(j1.jenis, 'dare');
  assert.ok(TOD_DARE_BANK.includes(j1.tantangan));
  assert.equal(j1.ronde, 2);
  assert.equal(j1.poin, 2);
  const j2 = /** @type {any} */ (todJawab(c, 'TRUTH', { rand: nol }));
  assert.equal(j2.jenis, 'truth');
  assert.ok(TOD_TRUTH_BANK.includes(j2.tantangan));
  assert.equal(j2.tantangan, TOD_TRUTH_BANK[1], 'tantangan sama harus digeser');
  assert.equal(j2.ronde, 3);
  assert.equal(j2.poin, 4);
  const st = /** @type {any} */ (todStatus(c));
  assert.equal(st.jenis, 'truth');
  assert.equal(st.ronde, 3);
  assert.equal(st.poin, 4);
  const selesai = /** @type {any} */ (todSelesai(c));
  assert.equal(selesai.selesai, true);
  assert.equal(selesai.bonus, 5);
  assert.equal(selesai.poin, 9);
  assert.equal(todSelesai(c), null);
  assert.equal(todStatus(c), null);
});

test('#688 tod: jenis ngawur error, tanpa sesi null, dobel mulai throw, kedaluwarsa, pabrik murni', () => {
  const c = 'td2@g.us';
  assert.equal(todJawab(c, 'truth'), null, 'tanpa sesi harus null');
  todMulai(c, { rand: nol });
  assert.throws(() => todMulai(c, { rand: nol }), /Masih ada truth or dare/);
  const salahJenis = /** @type {any} */ (todJawab(c, 'berani', { rand: nol }));
  assert.match(salahJenis.error, /Jenis harus/);
  assert.throws(() => todPilihTantangan('berani', nol), /Jenis harus/);
  const murni = /** @type {any} */ (todPilihTantangan('dare', nol));
  assert.deepEqual(murni, { jenis: 'dare', tantangan: TOD_DARE_BANK[0] });
  assert.equal(todStatus(c, Date.now() + GAME4_SESSION_TTL + 1000), null, 'sesi kedaluwarsa');
});

test('#689 wyr: mulai → pilihan dari bank; tally global tercatat & persen; batal', () => {
  const c1 = 'wy1@g.us';
  const m1 = /** @type {any} */ (wyrMulai(c1, { rand: nol }));
  const item0 = WYR_BANK[0];
  assert.equal(m1.pilihanA, item0.a);
  assert.equal(m1.pilihanB, item0.b);
  assert.throws(() => wyrMulai(c1, { rand: nol }), /Masih ada would you rather/);
  const j1 = /** @type {any} */ (wyrJawab(c1, 'a'));
  assert.equal(j1.pilihan, 'A');
  assert.equal(j1.dipilih, item0.a);
  assert.ok(j1.totalPemilih >= 1);
  assert.equal(j1.persenA + j1.persenB, 100);
  assert.equal(wyrJawab(c1, 'a'), null, 'sesi ditutup setelah menjawab');
  const c2 = 'wy2@g.us';
  wyrMulai(c2, { rand: nol });
  const j2 = /** @type {any} */ (wyrJawab(c2, 'B'));
  assert.equal(j2.dipilih, item0.b);
  assert.ok(j2.tally.a >= 1);
  assert.ok(j2.tally.b >= 1);
  assert.ok(j2.persenA + j2.persenB === 100);
  const c3 = 'wy3@g.us';
  wyrMulai(c3, { rand: nol });
  const ngawur = /** @type {any} */ (wyrJawab(c3, 'c'));
  assert.match(ngawur.error, /Pilihan harus A atau B/);
  assert.ok(wyrBatal(c3));
  assert.equal(wyrJawab(c3, 'A'), null);
});

test('#690 nhie: mulai → pernyataan; jawab pernah/belum → tally; ngawur error; batal', () => {
  const c1 = 'nh1@g.us';
  const m1 = /** @type {any} */ (nhieMulai(c1, { rand: nol }));
  assert.ok(NHIE_BANK.includes(m1.pernyataan));
  assert.match(m1.pesan, /Belum pernah aku/);
  assert.throws(() => nhieMulai(c1, { rand: nol }), /Masih ada never have I ever/);
  const j1 = /** @type {any} */ (nhieJawab(c1, 'Pernah'));
  assert.equal(j1.jawaban, 'pernah');
  assert.ok(j1.totalPemilih >= 1);
  assert.equal(j1.persenPernah + j1.persenBelum, 100);
  const c2 = 'nh2@g.us';
  nhieMulai(c2, { rand: nol });
  const j2 = /** @type {any} */ (nhieJawab(c2, 'belum'));
  assert.equal(j2.jawaban, 'belum');
  assert.ok(j2.tally.pernah >= 1, 'tally pernyataan sama harus tercatat lintas chat');
  assert.ok(j2.tally.belum >= 1);
  const c3 = 'nh3@g.us';
  nhieMulai(c3, { rand: nol });
  const ngawur = /** @type {any} */ (nhieJawab(c3, 'sudah'));
  assert.match(ngawur.error, /Jawaban harus 'pernah' atau 'belum'/);
  assert.ok(nhieBatal(c3));
  assert.equal(nhieJawab(c3, 'pernah'), null);
});

test('#691 pola: polaBuat deterministik semua jenis; mulai → benar naik level; salah tetap; batal', () => {
  const a = polaBuat(nol, 1);
  assert.equal(a.jenis, 'aritmetika');
  assert.deepEqual(a.deret, [1, 3, 5, 7, 9]);
  assert.equal(a.jawaban, 11);
  const b = polaBuat(nol, 2);
  assert.equal(b.jenis, 'bertingkat');
  assert.deepEqual(b.deret, [1, 2, 4, 7, 11]);
  assert.equal(b.jawaban, 16);
  const ku = polaBuat(nol, 3);
  assert.equal(ku.jenis, 'kuadrat');
  assert.deepEqual(ku.deret, [1, 4, 9, 16, 25]);
  assert.equal(ku.jawaban, 36);
  const g = polaBuat(nol, 4);
  assert.equal(g.jenis, 'geometri');
  assert.deepEqual(g.deret, [1, 2, 4, 8, 16]);
  assert.equal(g.jawaban, 32);
  const f = polaBuat(nol, 5);
  assert.equal(f.jenis, 'fibonacci');
  assert.deepEqual(f.deret, [1, 1, 2, 3, 5]);
  assert.equal(f.jawaban, 8);

  const c = 'pl1@g.us';
  const m = /** @type {any} */ (polaMulai(c, { rand: nol }));
  assert.equal(m.level, 1);
  assert.equal(m.jawaban, 11);
  assert.match(m.tampil, /\?$/);
  assert.throws(() => polaMulai(c, { rand: nol }), /Masih ada tebak pola/);
  const error = /** @type {any} */ (polaJawab(c, 'abc'));
  assert.match(error.error, /angka bulat/);
  const salah = /** @type {any} */ (polaJawab(c, 999));
  assert.equal(salah.benar, false);
  assert.equal(salah.jawabanBenar, 11);
  assert.match(salah.petunjuk, /Pola ini/);
  const benar = /** @type {any} */ (polaJawab(c, '11', { rand: nol }));
  assert.equal(benar.benar, true);
  assert.equal(benar.level, 2);
  assert.equal(benar.jawabanBerikutnya, 16);
  assert.equal(benar.skor.benar, 1);
  polaBatal(c);
  assert.equal(polaJawab(c, 16), null);
});

test('#692 memory: mulai 3 simbol; jawab angka & emoji → panjang naik; salah → game over; batal', () => {
  const c = 'mm1@g.us';
  const m = /** @type {any} */ (memoryMulai(c, { rand: nol }));
  assert.equal(m.panjang, 3);
  assert.deepEqual(m.deret, ['🔴', '🔴', '🔴']);
  assert.deepEqual(m.palet, MEMORY_PALET);
  assert.throws(() => memoryMulai(c, { rand: nol }), /Masih ada memory/);
  const asing = /** @type {any} */ (memoryJawab(c, '1 2 abc'));
  assert.match(asing.error, /di luar palet/);
  const j1 = /** @type {any} */ (memoryJawab(c, '1 1 1', { rand: nol }));
  assert.equal(j1.benar, true);
  assert.equal(j1.panjang, 4);
  assert.equal(j1.skor, 1);
  const j2 = /** @type {any} */ (memoryJawab(c, Array.from({ length: 4 }, () => '🔴').join(''), { rand: nol }));
  assert.equal(j2.benar, true);
  assert.equal(j2.panjang, 5);
  const gameOver = /** @type {any} */ (memoryJawab(c, '2 2 2 2 2', { rand: nol }));
  assert.equal(gameOver.benar, false);
  assert.equal(gameOver.gameover, true);
  assert.deepEqual(gameOver.deretBenar, ['🔴', '🔴', '🔴', '🔴', '🔴']);
  assert.equal(gameOver.skor, 2);
  assert.equal(memoryJawab(c, '1 1'), null);
  const deret = memoryBuatDeret(nol, 4);
  assert.equal(deret.length, 4);
  assert.ok(deret.every((s) => MEMORY_PALET.includes(s)));
  assert.throws(() => memoryBuatDeret(nol, 13), /Panjang deret/);
  assert.ok(memoryBatal('mm2@g.us') === false);
});

test('#693 simon: mulai → jawab dengan awalan simon kata → ronde naik; tanpa awalan → kalah; batal', () => {
  const c = 'si1@g.us';
  const m = /** @type {any} */ (simonMulai(c, { rand: nol }));
  assert.equal(m.ronde, 1);
  assert.equal(m.perintah, SIMON_BANK[0]);
  assert.equal(m.instruksi, `SIMON KATA: ${SIMON_BANK[0]}`);
  assert.throws(() => simonMulai(c, { rand: nol }), /Masih ada simon says/);
  const kosong = /** @type {any} */ (simonJawab(c, '   '));
  assert.match(kosong.error, /Tulis jawabanmu/);
  const salahPerintah = /** @type {any} */ (simonJawab(c, 'simon kata tidur pulas'));
  assert.equal(salahPerintah.benar, false);
  assert.match(salahPerintah.petunjuk, /Perintahnya/);
  const j1 = /** @type {any} */ (simonJawab(c, `SIMON KATA ${SIMON_BANK[0].toUpperCase()}`));
  assert.equal(j1.benar, true);
  assert.equal(j1.ronde, 2);
  assert.equal(j1.skor, 1);
  assert.ok(j1.perintah.length > 0);
  const j2 = /** @type {any} */ (simonJawab(c, `simon kata ${j1.perintah}`, { rand: nol }));
  assert.equal(j2.benar, true);
  assert.equal(j2.ronde, 3);
  assert.equal(j2.skor, 2);
  const kalah = /** @type {any} */ (simonJawab(c, j2.perintah));
  assert.equal(kalah.kalah, true);
  assert.equal(kalah.skor, 2);
  assert.match(kalah.pesan, /simon kata/);
  assert.equal(simonJawab(c, 'simon kata lompat'), null);
  assert.equal(simonBatal(c), false);
  assert.equal(SIMON_BANK.length >= 15, true);
});

test('#697 cerita: generator deterministik sd/smp/sma; level invalid throw; jawab dari state → selesai skor', () => {
  const sd = /** @type {any} */ (ceritaBuatSoal('sd', nol));
  assert.equal(sd.jenis, 'belanja');
  assert.equal(sd.jawaban, 3000);
  assert.match(sd.teks, /3 buku tulis/);
  const smp = /** @type {any} */ (ceritaBuatSoal('smp', nol));
  assert.equal(smp.jenis, 'kecepatan');
  assert.equal(smp.jawaban, 40);
  assert.match(smp.teks, /80 km/);
  const sma = /** @type {any} */ (ceritaBuatSoal('SMA', nol));
  assert.equal(sma.jenis, 'diskon');
  assert.equal(sma.jawaban, 47500);
  assert.match(sma.teks, /5%/);
  assert.throws(() => ceritaBuatSoal('kuliah', nol), /Level harus/);
  assert.deepEqual(CERITA_LEVEL, ['sd', 'smp', 'sma']);
  assert.equal(CERITA_TOTAL_SOAL, 5);

  const c = 'ce1@g.us';
  assert.throws(() => ceritaMulai(c, { level: 'kuliah' }), /Level harus/);
  const m = /** @type {any} */ (ceritaMulai(c, { level: 'sd', rand: nol }));
  assert.equal(m.nomor, 1);
  assert.equal(m.total, 5);
  assert.equal(m.jawabanBenar, 3000);
  assert.throws(() => ceritaMulai(c, { level: 'sd', rand: nol }), /Masih ada kuis cerita/);
  const gagal = /** @type {any} */ (ceritaJawab(c, 'banyak'));
  assert.match(gagal.error, /angka bulat/);
  const r1 = /** @type {any} */ (ceritaJawab(c, '3.000', { rand: nol }));
  assert.equal(r1.benar, true);
  assert.equal(r1.skor.benar, 1);
  assert.ok(r1.berikutnya);
  let hasil = r1;
  for (let i = 2; i <= CERITA_TOTAL_SOAL; i++) {
    assert.equal(hasil.berikutnya.nomor, i);
    hasil = /** @type {any} */ (ceritaJawab(c, hasil.berikutnya.jawabanBenar + 1, { rand: nol }));
  }
  assert.equal(hasil.selesai, true);
  assert.match(hasil.pesan, /Skor akhir: 1\/5/);
  assert.ok(hasil.rating);
  assert.equal(ceritaJawab(c, 1), null);
  assert.ok(ceritaBatal(c) === false);
});

test('#698 bkg: deterministik rand stub, skor berjalan, reset, pilihan invalid throw', () => {
  const c = 'bkg1@g.us';
  assert.throws(() => bkgJalan(c, 'dada'), /Pilihan harus batu/);
  const j1 = /** @type {any} */ (bkgJalan(c, 'gunting', { rand: nol }));
  assert.equal(j1.bot, 'batu');
  assert.equal(j1.hasil, 'kalah');
  const j2 = /** @type {any} */ (bkgJalan(c, 'batu', { rand: nol }));
  assert.equal(j2.hasil, 'seri');
  const j3 = /** @type {any} */ (bkgJalan(c, 'Kertas', { rand: nol }));
  assert.equal(j3.pemain, 'kertas');
  assert.equal(j3.hasil, 'menang');
  assert.deepEqual(j3.skor, { menang: 1, kalah: 1, seri: 1 });
  const sk = /** @type {any} */ (bkgSkor(c));
  assert.deepEqual({ menang: sk.menang, kalah: sk.kalah, seri: sk.seri }, { menang: 1, kalah: 1, seri: 1 });
  assert.equal(sk.total, 3);
  assert.match(sk.pesan, /Skor batu-gunting-kertas/);
  assert.ok(bkgReset(c));
  assert.equal(bkgSkor(c), null);
  assert.equal(bkgReset(c), false);
  for (const opsi of BKG_OPSI) assert.ok(['batu', 'gunting', 'kertas'].includes(opsi));
});

test('#699 antonim: mulai → jawab benar fuzzy → maju; salah → petunjuk; skip; antonimCocok; batal', () => {
  assert.ok(ANTONIM_BANK.length >= 40, `bank antonim ${ANTONIM_BANK.length} pasang`);
  assert.ok(antonimCocok('KECIL', 'kecil'));
  assert.ok(antonimCocok('rendah-hati', 'rendah hati'));
  assert.ok(antonimCocok('rendahhati', 'rendah hati'));
  assert.ok(!antonimCocok('kecil', 'besar'));
  const c = 'an1@g.us';
  const m = /** @type {any} */ (antonimMulai(c, { rand: nol }));
  const pasang0 = ANTONIM_BANK[0];
  assert.equal(m.kata, pasang0[0]);
  assert.equal(m.jawaban, pasang0[1]);
  assert.match(m.pesan, /Lawan kata dari/);
  assert.throws(() => antonimMulai(c, { rand: nol }), /Masih ada antonim/);
  const kosong = /** @type {any} */ (antonimJawab(c, '  '));
  assert.match(kosong.error, /Tulis lawan katanya/);
  const salah = /** @type {any} */ (antonimJawab(c, 'hujan'));
  assert.equal(salah.benar, false);
  assert.equal(salah.jawabanBenar, pasang0[1]);
  assert.match(salah.petunjuk, /huruf/);
  const j1 = /** @type {any} */ (antonimJawab(c, pasang0[1].toUpperCase(), { rand: nol }));
  assert.equal(j1.benar, true);
  assert.equal(j1.jawabanBenar, pasang0[1]);
  assert.ok(j1.berikutnya.kata.length > 0);
  assert.equal(j1.skor.benar, 1);
  const j2 = /** @type {any} */ (antonimJawab(c, j1.berikutnya.jawaban));
  assert.equal(j2.benar, true);
  const skip = /** @type {any} */ (antonimSkip(c, { rand: nol }));
  assert.equal(skip.dilewati, true);
  assert.ok(skip.jawabanLama.length > 0);
  assert.ok(skip.kata.length > 0);
  antonimBatal(c);
  assert.equal(antonimJawab(c, 'kecil'), null);
  assert.equal(antonimSkip(c), null);
});
