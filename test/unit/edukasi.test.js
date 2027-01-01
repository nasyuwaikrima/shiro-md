// Test fitur edukasi & bahasa: validitas bank (KBI, aksara, kamus, peribahasa,
// olim), siklus sesi per chat (mulai → jawab benar/salah → selesai/batal),
// pencarian kamus dua arah, dan penolakan input tidak sah.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { importWithTestData } from '../helper.js';

const { edukasi } = await importWithTestData(['src/lib/edukasi.js']);
const { toAksara } = await import('../../src/lib/aksara.js');

const CHAT = '62810@s.whatsapp.net';
const CHAT2 = '62811@s.whatsapp.net';

/** Regex aksara Jawa blok Unicode A980-A9DF. */
const AKSARA_JAWA = /[\uA980-\uA9DF]/;

function bersihkan() {
  edukasi.kbiBatal(CHAT);
  edukasi.kbiBatal(CHAT2);
  edukasi.aksaraBatal(CHAT);
  edukasi.peribahasaBatal(CHAT);
  edukasi.olimBatal(CHAT);
  edukasi.olimBatal(CHAT2);
}

/**
 * Cari kunci opsi soal MCQ dari bank berdasarkan teks pertanyaan.
 * @param {Array<{ tanya: string, opsi: string[], kunci: number }>} bank
 * @param {string} tanya
 * @returns {{ benar: string, salah: string }}
 */
function kunciDariBank(bank, tanya) {
  const soal = bank.find((s) => s.tanya === tanya);
  assert.ok(soal, `soal ada di bank: ${tanya.slice(0, 40)}...`);
  const benar = soal.opsi[soal.kunci];
  const salah = soal.opsi.find((o) => o !== benar) || '';
  return { benar, salah };
}

/**
 * Pastikan hasil jawab bukan null dan tidak berupa { error }.
 * @template T
 * @param {T|null|{ error: string }} hasil
 * @param {string} label
 * @returns {Exclude<T, { error: string }> & object}
 */
function pastiJawab(hasil, label = 'jawab') {
  assert.ok(hasil, `${label}: harus ada sesi aktif`);
  if (typeof hasil === 'object' && 'error' in hasil) assert.fail(`${label}: tidak boleh error — ${hasil.error}`);
  return /** @type {any} */ (hasil);
}

// ── #346 KBI ─────────────────────────────────────────────────────────

test('bank KBI: 20+ soal PUEBI, opsi 3-4, kunci & bahas valid', () => {
  assert.ok(edukasi.KBI_SOAL.length >= 20, 'minimal 20 soal');
  const tanya = new Set();
  for (const s of edukasi.KBI_SOAL) {
    assert.ok(s.opsi.length >= 3 && s.opsi.length <= 4, `opsi 3-4: ${s.tanya}`);
    assert.equal(new Set(s.opsi).size, s.opsi.length, `opsi unik: ${s.tanya}`);
    assert.ok(Number.isInteger(s.kunci) && s.kunci >= 0 && s.kunci < s.opsi.length, `kunci valid: ${s.tanya}`);
    assert.ok(typeof s.bahas === 'string' && s.bahas.trim(), `bahas terisi: ${s.tanya}`);
    tanya.add(s.tanya);
  }
  assert.equal(tanya.size, edukasi.KBI_SOAL.length, 'tanya unik');
});

test('kbi siklus: mulai 5 soal, jawab benar & salah dari state, invalid, batal', () => {
  bersihkan();
  const t = edukasi.kbiMulai(CHAT, {});
  assert.equal(t.nomor, 1);
  assert.equal(t.total, 5);
  assert.ok(Array.isArray(t.opsi) && t.opsi.length >= 3);

  const kunci = kunciDariBank(edukasi.KBI_SOAL, t.tanya);
  const r = pastiJawab(edukasi.kbiJawab(CHAT, kunci.benar));
  assert.equal(r.benar, true, 'jawab teks opsi yang benar');
  assert.deepEqual(r.skor, { benar: 1, salah: 0 });
  assert.ok(r.pembahasan.trim());
  assert.ok(r.berikutnya, 'ada soal berikutnya');
  assert.equal(r.berikutnya.nomor, 2);

  // Jawab salah di soal ke-2 memakai huruf opsi yang bukan kunci.
  const soal2 = r.berikutnya;
  const kunci2 = kunciDariBank(edukasi.KBI_SOAL, soal2.tanya);
  const hurufSalah = 'ABCD'[soal2.opsi.indexOf(kunci2.salah)];
  const r2 = pastiJawab(edukasi.kbiJawab(CHAT, hurufSalah));
  assert.equal(r2.benar, false);
  assert.deepEqual(r2.skor, { benar: 1, salah: 1 });

  // Pilihan di luar opsi ditolak, ronde tidak maju.
  const soal3 = pastiJawab(r2.berikutnya, 'soal 3');
  const jelek = edukasi.kbiJawab(CHAT, 'Z');
  assert.ok(jelek && 'error' in jelek && jelek.error.includes('tidak dikenali'));
  const kunci3 = kunciDariBank(edukasi.KBI_SOAL, soal3.tanya);
  const r3 = pastiJawab(edukasi.kbiJawab(CHAT, 'ABCD'[soal3.opsi.indexOf(kunci3.benar)]));
  assert.equal(r3.nomor, 3, 'penolakan tidak menggerakkan ronde');

  assert.equal(edukasi.kbiBatal(CHAT), true, 'batal menghapus sesi');
  assert.equal(edukasi.kbiBatal(CHAT), false);
  assert.equal(edukasi.kbiJawab(CHAT, kunci.benar), null, 'tanpa sesi → null');
  bersihkan();
});

test('kbi ronde tuntas: jawab semua benar → selesai, pesan skor, state terhapus', () => {
  bersihkan();
  let tampil = edukasi.kbiMulai(CHAT, { jumlah: 5 });
  /** @type {any} */
  let hasil = null;
  for (let i = 0; i < 5; i++) {
    const { benar } = kunciDariBank(edukasi.KBI_SOAL, tampil.tanya);
    const idx = tampil.opsi.indexOf(benar);
    hasil = pastiJawab(edukasi.kbiJawab(CHAT, 'ABCD'[idx] ?? String(idx + 1)));
    if (hasil.selesai) break;
    tampil = hasil.berikutnya;
  }
  assert.ok(hasil.selesai, 'ronde harus selesai');
  assert.match(hasil.pesan, /Skor: 5\/5/);
  assert.deepEqual(hasil.skor, { benar: 5, salah: 0 });
  assert.equal(edukasi.kbiJawab(CHAT, 'A'), null, 'state terhapus');
  bersihkan();
});

test('kbiMulai: jumlah tak valid & ronde aktif ditolak dengan Error Indonesia', () => {
  bersihkan();
  assert.throws(() => edukasi.kbiMulai(CHAT, { jumlah: 0 }), /Jumlah soal/);
  assert.throws(() => edukasi.kbiMulai(CHAT, { jumlah: 99 }), /Jumlah soal/);
  edukasi.kbiMulai(CHAT, {});
  assert.throws(() => edukasi.kbiMulai(CHAT, { jumlah: 3 }), /Masih ada/);
  bersihkan();
});

// ── #347 Aksara Jawa ─────────────────────────────────────────────────

test('bank aksara: 15+ kata, jawaban berupa aksara Jawa Unicode & cocok toAksara', () => {
  assert.ok(edukasi.AKSARA_LATIN.length >= 15, 'minimal 15 kata');
  const latin = new Set();
  for (const s of edukasi.AKSARA_LATIN) {
    assert.ok(s.latin.trim() && s.jawabanAksara.trim(), 'terisi');
    assert.match(s.jawabanAksara, AKSARA_JAWA, `aksara Jawa: ${s.latin}`);
    assert.equal(s.jawabanAksara, toAksara(s.latin, 'jawa'), `mapping benar: ${s.latin}`);
    latin.add(s.latin);
  }
  assert.equal(latin.size, edukasi.AKSARA_LATIN.length, 'kata unik');
});

test('aksaraLatihan: 5 soal, 3 opsi aksara Jawa, jawab benar berurutan sampai selesai', () => {
  bersihkan();
  const t = edukasi.aksaraLatihan(CHAT, {});
  assert.equal(t.nomor, 1);
  assert.equal(t.total, 5);
  assert.match(t.tanya, /Tulis ".+" dalam aksara Jawa/);

  let tampil = t;
  /** @type {any} */
  let hasil = null;
  for (let i = 0; i < 5; i++) {
    assert.equal(tampil.opsi.length, 3, 'tiga pilihan');
    assert.equal(new Set(tampil.opsi).size, 3, 'opsi aksara berbeda semua');
    for (const o of tampil.opsi) {
      assert.match(o, AKSARA_JAWA, `opsi mengandung aksara Jawa: ${o}`);
    }
    const latin = String(tampil.tanya.match(/"(.+?)"/)?.[1]);
    const benar = toAksara(latin, 'jawa');
    assert.ok(tampil.opsi.includes(benar), `kunci ada di opsi: ${latin}`);
    const pilihan = String(tampil.opsi.indexOf(benar) + 1);
    hasil = pastiJawab(edukasi.aksaraJawab(CHAT, pilihan), `soal ${i + 1}`);
    assert.equal(hasil.benar, true);
    if (hasil.selesai) break;
    tampil = hasil.berikutnya;
  }
  assert.ok(hasil.selesai, '5 soal harus tuntas');
  assert.match(hasil.pesan, /Skor: 5\/5/);
  assert.equal(edukasi.aksaraJawab(CHAT, '1'), null);
  bersihkan();
});

test('aksaraJawab: pilihan tak dikenal ditolak, sesi tidak maju, distraktor bukan kunci', () => {
  bersihkan();
  const t = edukasi.aksaraLatihan(CHAT, {});
  const latin = String(t.tanya.match(/"(.+?)"/)?.[1]);
  const benar = toAksara(latin, 'jawa');
  const distraktor = t.opsi.filter((o) => o !== benar);
  assert.equal(distraktor.length, 2, '2 distraktor');
  for (const o of distraktor) {
    assert.notEqual(o, toAksara(latin, 'jawa'), 'distraktor bukan aksara kunci');
  }
  for (const jelek of ['4', '0', 'x', '']) {
    const r = edukasi.aksaraJawab(CHAT, jelek);
    assert.ok(r && 'error' in r, `pilihan "${jelek}" ditolak`);
    assert.match(r.error, /tidak dikenali/);
  }
  const r = pastiJawab(edukasi.aksaraJawab(CHAT, '1'));
  assert.equal(r.nomor, 1, 'ronde baru maju setelah pilihan valid');
  assert.throws(() => edukasi.aksaraLatihan(CHAT, {}), /Masih ada/, 'mulai lagi tanpa batal ditolak');
  bersihkan();
});

// ── #348/#349 Kamus Jawa & Sunda ─────────────────────────────────────

test('kamusJawa: lookup dua arah (jawa→indo, indo→jawa, substring) + error saran', () => {
  assert.ok(edukasi.KAMUS_JAWA.length >= 40, 'minimal 40 entri');
  const banyu = edukasi.kamusJawa('banyu');
  assert.equal(banyu.indonesia, 'air');
  const arah2 = edukasi.kamusJawa('air');
  assert.equal(arah2.jawa, 'banyu', 'cari dari sisi Indonesia');
  const sub = edukasi.kamusJawa('mang');
  assert.equal(sub.jawa, 'mangan', 'substring menemukan entri');

  assert.throws(() => edukasi.kamusJawa('  '), /Tulis kata/);
  assert.throws(() => edukasi.kamusJawa('zzzqqq'), /tidak ditemukan di kamus Jawa/);
  try {
    edukasi.kamusJawa('zzzqqq');
    assert.fail('harus lempar');
  } catch (/** @type {any} */ e) {
    assert.ok(String(e.message).includes('zzzqqq'), 'pesan memuat kata yang dicari');
  }
});

test('kamusSunda: lookup dua arah dengan diakritik dinormalisasi + error', () => {
  assert.ok(edukasi.KAMUS_SUNDA.length >= 40, 'minimal 40 entri');
  const cai = edukasi.kamusSunda('cai');
  assert.equal(cai.indonesia, 'air');
  const arah2 = edukasi.kamusSunda('air');
  assert.equal(arah2.jawa, 'cai', 'cari dari sisi Indonesia');
  const sae = edukasi.kamusSunda('sae');
  assert.equal(sae.jawa, 'saé', 'diakritik dinormalisasi saat pencarian');

  assert.throws(() => edukasi.kamusSunda(''), /Tulis kata/);
  assert.throws(() => edukasi.kamusSunda('zzzqqq'), /tidak ditemukan di kamus Sunda/);
});

// ── #350 Kamus daerah lain ───────────────────────────────────────────

test('kamusDaerahLainList: 5 bahasa tersedia, tiap bahasa punya entri', () => {
  const daftar = edukasi.kamusDaerahLainList();
  assert.equal(daftar.length, 5);
  const bahasa = daftar.map((d) => d.bahasa).sort();
  assert.deepEqual(bahasa, ['batak', 'betawi', 'bugis', 'madura', 'minang']);
  assert.ok(edukasi.KAMUS_DAERAH_LAIN.length >= 30, 'total minimal 30 entri');
  for (const d of daftar) {
    assert.ok(d.label.trim() && d.jumlah >= 5, `${d.bahasa} punya ${d.jumlah} entri`);
  }
});

test('kamusDaerahLain: lookup kelima bahasa, invalid bahasa & kata ditolak', () => {
  const contoh = [
    ['betawi', 'nyokap', 'ibu'],
    ['minang', 'daki', 'naik'],
    ['batak', 'horas', 'salam'],
    ['madura', 'abâ', 'murah'],
    ['bugis', 'bola', 'rumah'],
  ];
  for (const [bahasa, kata, arti] of contoh) {
    const e = edukasi.kamusDaerahLain(bahasa, kata);
    assert.equal(e.bahasa, bahasa, bahasa);
    assert.ok(e.arti.includes(arti), `${bahasa}: ${kata} → ${arti} (dapat: ${e.arti})`);
  }
  // Dua arah: cari dari sisi Indonesia.
  const arah2 = edukasi.kamusDaerahLain('bugis', 'rumah');
  assert.equal(arah2.kata, 'bola');

  assert.throws(() => edukasi.kamusDaerahLain('jawa', 'banyu'), /tidak tersedia/);
  assert.throws(() => edukasi.kamusDaerahLain('', ''), /tidak tersedia/);
  assert.throws(() => edukasi.kamusDaerahLain('bugis', 'zzzqqq'), /tidak ditemukan di kamus Bugis/);
});

// ── #351 Peribahasa ──────────────────────────────────────────────────

test('bank peribahasa: 20+ soal, opsi 3, kunci = arti, tanya unik', () => {
  assert.ok(edukasi.PERIBAHASA.length >= 20, 'minimal 20 peribahasa');
  const peribahasa = new Set();
  for (const p of edukasi.PERIBAHASA) {
    assert.equal(p.opsi.length, 3, p.peribahasa);
    assert.equal(new Set(p.opsi).size, 3, `opsi unik: ${p.peribahasa}`);
    assert.ok(Number.isInteger(p.kunci) && p.kunci >= 0 && p.kunci < 3, `kunci valid: ${p.peribahasa}`);
    assert.equal(p.opsi[p.kunci], p.arti, `kunci = arti: ${p.peribahasa}`);
    peribahasa.add(p.peribahasa);
  }
  assert.equal(peribahasa.size, edukasi.PERIBAHASA.length, 'peribahasa unik');
});

test('peribahasaKuis: MCQ mulai → jawab benar dari state → batal', () => {
  bersihkan();
  const t = edukasi.peribahasaKuis(CHAT, { jumlah: 3 });
  assert.equal(t.nomor, 1);
  assert.equal(t.total, 3);
  assert.match(t.tanya, /Apa arti peribahasa/);

  const { benar, salah } = kunciDariBank(
    edukasi.PERIBAHASA.map((p) => ({ tanya: `Apa arti peribahasa "${p.peribahasa}"?`, opsi: p.opsi, kunci: p.kunci })),
    t.tanya,
  );
  const r = pastiJawab(edukasi.peribahasaJawab(CHAT, benar));
  assert.equal(r.benar, true);
  assert.equal(r.pembahasan, benar, 'pembahasan = arti peribahasa');
  assert.deepEqual(r.skor, { benar: 1, salah: 0 });

  const soal2 = pastiJawab(r.berikutnya, 'soal 2');
  const kunci2 = kunciDariBank(
    edukasi.PERIBAHASA.map((p) => ({ tanya: `Apa arti peribahasa "${p.peribahasa}"?`, opsi: p.opsi, kunci: p.kunci })),
    soal2.tanya,
  );
  const r2 = pastiJawab(edukasi.peribahasaJawab(CHAT, 'ABCD'[soal2.opsi.indexOf(kunci2.salah)]));
  assert.equal(r2.benar, false);

  const jelek = edukasi.peribahasaJawab(CHAT, 'E');
  assert.ok(jelek && 'error' in jelek);
  assert.equal(edukasi.peribahasaBatal(CHAT), true);
  assert.equal(edukasi.peribahasaJawab(CHAT, 'A'), null);
  bersihkan();
});

// ── #352 Olimpiade matematika ────────────────────────────────────────

test('bank olim: 20+ soal, level sd/smp valid, jawaban angka', () => {
  assert.ok(edukasi.OLIM_SOAL.length >= 20, 'minimal 20 soal');
  assert.ok(edukasi.OLIM_SOAL.some((s) => s.level === 'sd'), 'ada soal SD');
  assert.ok(edukasi.OLIM_SOAL.some((s) => s.level === 'smp'), 'ada soal SMP');
  for (const s of edukasi.OLIM_SOAL) {
    assert.ok(['sd', 'smp'].includes(s.level), `level valid: ${s.tanya}`);
    assert.ok(s.tanya.trim(), 'tanya terisi');
    assert.ok(typeof s.jawaban === 'number' && Number.isFinite(s.jawaban), `jawaban angka: ${s.tanya}`);
  }
});

test('olim: jawab benar/salah, skor, format angka Rp/ribuan, selesai & state terhapus', () => {
  bersihkan();
  const t = edukasi.olimMulai(CHAT, { level: 'sd', jumlah: 3 });
  assert.equal(t.total, 3);
  assert.ok(t.tanya.length > 0);

  const r = pastiJawab(edukasi.olimJawab(CHAT, t.jawabanBenar));
  assert.equal(r.benar, true, 'jawaban eksak diterima');
  assert.deepEqual(r.skor, { benar: 1, salah: 0 });

  const soal2 = pastiJawab(r.berikutnya, 'soal 2');
  const r2 = pastiJawab(edukasi.olimJawab(CHAT, soal2.jawabanBenar + 1));
  assert.equal(r2.benar, false, 'jawaban meleset dihitung salah');
  assert.deepEqual(r2.skor, { benar: 1, salah: 1 });

  const soal3 = pastiJawab(r2.berikutnya, 'soal 3');
  const r3 = pastiJawab(edukasi.olimJawab(CHAT, soal3.jawabanBenar));
  assert.ok(r3.selesai, '3 soal harus selesai');
  assert.deepEqual(r3.skor, { benar: 2, salah: 1 });
  assert.match(r3.pesan, /Skor: 2\/3/);
  assert.equal(edukasi.olimJawab(CHAT, '1'), null, 'state terhapus setelah selesai');
  bersihkan();
});

test('olimJawab: non-angka ditolak, level invalid ditolak, batal bekerja', () => {
  bersihkan();
  assert.throws(() => edukasi.olimMulai(CHAT, { level: 'sma' }), /tidak dikenal.*campur, sd, smp/);
  assert.throws(() => edukasi.olimMulai(CHAT, { level: 'SD KELAS 6' }), /tidak dikenal/);

  const t = edukasi.olimMulai(CHAT, { level: 'smp', jumlah: 2 });
  for (const jelek of ['abc', 'tiga', '??']) {
    const r = edukasi.olimJawab(CHAT, jelek);
    assert.ok(r && 'error' in r, `"${jelek}" ditolak`);
    assert.match(r.error, /harus berupa angka/);
  }
  // Soal pertama masih bisa dijawab setelah penolakan.
  const r = pastiJawab(edukasi.olimJawab(CHAT, t.jawabanBenar));
  assert.equal(r.nomor, 1, 'penolakan tidak menggerakkan ronde');
  assert.equal(edukasi.olimBatal(CHAT), true);
  assert.equal(edukasi.olimBatal(CHAT), false);
  assert.equal(edukasi.olimJawab(CHAT, t.jawabanBenar), null);
  bersihkan();
});

test('olim: level campur memuat soal sd+smp, sesi per chat terpisah', () => {
  bersihkan();
  const t = edukasi.olimMulai(CHAT, { level: 'campur', jumlah: 4 });
  assert.equal(t.total, 4);
  const t2 = edukasi.olimMulai(CHAT2, { level: 'sd', jumlah: 2 });
  assert.equal(t2.total, 2);
  assert.throws(() => edukasi.olimMulai(CHAT, { level: 'campur', jumlah: 2 }), /Masih ada/, 'ronde aktif ditolak');

  const r = pastiJawab(edukasi.olimJawab(CHAT, t.jawabanBenar));
  assert.equal(r.skor.benar, 1, 'skor chat pertama maju');
  const r2 = pastiJawab(edukasi.olimJawab(CHAT2, t2.jawabanBenar + 999));
  assert.equal(r2.skor.salah, 1, 'skor chat kedua mandiri');
  bersihkan();
});

test('TTL & bank asli tidak termutasi saat sesi berjalan', () => {
  bersihkan();
  const snapKbi = JSON.stringify(edukasi.KBI_SOAL);
  const snapOlim = JSON.stringify(edukasi.OLIM_SOAL);
  const t0 = Date.UTC(2027, 0, 1, 8, 0, 0);
  edukasi.kbiMulai(CHAT, { now: t0 });
  assert.throws(() => edukasi.kbiMulai(CHAT, { now: t0 + 1000 }), /Masih ada/, 'masih aktif sebelum TTL');
  // Tepat di batas TTL sesi dianggap kedaluwarsa dan ronde baru boleh mulai.
  edukasi.kbiMulai(CHAT, { now: t0 + edukasi.EDUKASI_SESSION_TTL });
  assert.equal(edukasi.kbiBatal(CHAT), true);

  const t = edukasi.kbiMulai(CHAT, {});
  t.opsi.push('baru');
  assert.equal(JSON.stringify(edukasi.KBI_SOAL), snapKbi, 'KBI_SOAL tetap utuh');
  assert.equal(JSON.stringify(edukasi.OLIM_SOAL), snapOlim, 'OLIM_SOAL tetap utuh');
  assert.equal(edukasi.EDUKASI_SESSION_TTL, 10 * 60_000, 'TTL 10 menit');
  bersihkan();
});
