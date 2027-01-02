// Test kuis data tanam: validitas bank (emoji regional indicator, opsi MCQ,
// harga wajar), mulai/jawab/status/batal per chat, toleransi harga ±30%,
// ringkasan akhir, dan TTL sesi.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { importWithTestData } from '../helper.js';

/** @typedef {import('../../src/lib/kuis.js').KuisHasilJawab} KuisHasilJawab */
/** @typedef {import('../../src/lib/kuis.js').KuisHasilInvalid} KuisHasilInvalid */
/** @typedef {KuisHasilJawab|KuisHasilInvalid|null} KuisHasil */

const { kuis } = await importWithTestData(['src/lib/kuis.js']);

const CHAT = '62810@s.whatsapp.net';
const CHAT2 = '62811@s.whatsapp.net';

function bersihkan() {
  kuis.kuisBatal(CHAT);
  kuis.kuisBatal(CHAT2);
}

function norm(teks) {
  return String(teks)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function isFlagEmoji(emoji) {
  const cps = [...String(emoji)].map((c) => c.codePointAt(0) ?? 0);
  return cps.length === 2 && cps.every((cp) => cp >= 0x1f1e6 && cp <= 0x1f1ff);
}

function angka(teks) {
  return Number(String(teks).replace(/[^\d]/g, ''));
}

function ribuan(n) {
  return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

/**
 * Pastikan kuisJawab tidak mengembalikan null/error.
 * @param {KuisHasil} hasil
 * @returns {KuisHasilJawab}
 */
function pastiJawab(hasil) {
  assert.ok(hasil, 'harus ada ronde kuis aktif');
  if ('error' in hasil) {
    assert.fail(`tidak boleh error: ${hasil.error}`);
  }
  return hasil;
}

test('bank bendera: 30+ negara, emoji regional indicator pasangan, tanpa duplikat', () => {
  assert.ok(kuis.BENDERA.length >= 30, 'minimal 30 negara');
  const negara = new Set();
  const emoji = new Set();
  for (const b of kuis.BENDERA) {
    assert.ok(typeof b.negara === 'string' && b.negara.trim(), 'negara terisi');
    assert.ok(typeof b.ibuKota === 'string' && b.ibuKota.trim(), 'ibu kota terisi');
    assert.ok(isFlagEmoji(b.emoji), `emoji bendera ${b.negara} harus 2 regional indicator 1F1E6-1F1FF`);
    negara.add(b.negara);
    emoji.add(b.emoji);
  }
  assert.equal(negara.size, kuis.BENDERA.length, 'negara unik');
  assert.equal(emoji.size, kuis.BENDERA.length, 'emoji unik');

  const wajib = [
    ['Indonesia', '🇮🇩'],
    ['Jepang', '🇯🇵'],
    ['Australia', '🇦🇺'],
    ['Brasil', '🇧🇷'],
    ['Belanda', '🇳🇱'],
    ['Korea Selatan', '🇰🇷'],
    ['Arab Saudi', '🇸🇦'],
    ['Afrika Selatan', '🇿🇦'],
  ];
  for (const [nama, bendera] of wajib) {
    const b = kuis.BENDERA.find((x) => x.negara === nama);
    assert.ok(b, `ada negara ${nama}`);
    assert.equal(b.emoji, bendera, `bendera ${nama}`);
  }
});

test('bank ibukota: 35+ pasang, jebakan ibu kota benar', () => {
  assert.ok(kuis.IBUKOTA.length >= 35, 'minimal 35 pasang');
  const negara = new Set();
  for (const i of kuis.IBUKOTA) {
    assert.ok(i.negara.trim() && i.ibuKota.trim(), 'pasangan terisi');
    assert.notEqual(norm(i.negara), norm(i.ibuKota), 'tidak ada negara kota');
    negara.add(i.negara);
  }
  assert.equal(negara.size, kuis.IBUKOTA.length, 'negara unik');

  const wajib = [
    ['Australia', 'Canberra'],
    ['Kanada', 'Ottawa'],
    ['Turki', 'Ankara'],
    ['Brasil', 'Brasília'],
    ['Swiss', 'Bern'],
    ['Selandia Baru', 'Wellington'],
  ];
  for (const [nama, ibuKota] of wajib) {
    const i = kuis.IBUKOTA.find((x) => x.negara === nama);
    assert.ok(i, `ada negara ${nama}`);
    assert.equal(i.ibuKota, ibuKota, `ibu kota ${nama}`);
  }
});

test('bank sejarah & sains: 25+ MCQ, opsi 3, kunci 0-2, kunci tidak bocor di tanya', () => {
  for (const [nama, bank] of [['SEJARAH', kuis.SEJARAH], ['SAINS', kuis.SAINS]]) {
    assert.ok(bank.length >= 25, `${nama} minimal 25 soal`);
    const tanya = new Set();
    for (const s of bank) {
      assert.equal(s.opsi.length, 3, s.tanya);
      assert.ok(s.opsi.every((o) => typeof o === 'string' && o.trim()), `opsi terisi: ${s.tanya}`);
      assert.equal(new Set(s.opsi).size, 3, `opsi unik: ${s.tanya}`);
      assert.ok(Number.isInteger(s.kunci) && s.kunci >= 0 && s.kunci <= 2, `kunci valid: ${s.tanya}`);
      const kunci = norm(s.opsi[s.kunci]);
      if (kunci.length >= 4) {
        assert.ok(!norm(s.tanya).includes(kunci), `kunci bocor di tanya: ${s.tanya}`);
      }
      tanya.add(s.tanya);
    }
    assert.equal(tanya.size, bank.length, `${nama} tanya unik`);
  }
});

test('bank harga: 20+ produk, harga positif wajar, contoh sesuai', () => {
  assert.ok(kuis.HARGA.length >= 20, 'minimal 20 produk');
  const produk = new Set();
  for (const h of kuis.HARGA) {
    assert.ok(h.produk.trim(), 'produk terisi');
    assert.ok(Number.isInteger(h.harga) && h.harga > 0, `harga > 0: ${h.produk}`);
    assert.ok(h.harga >= 1000 && h.harga <= 100000, `harga wajar: ${h.produk} ${h.harga}`);
    produk.add(h.produk);
  }
  assert.equal(produk.size, kuis.HARGA.length, 'produk unik');

  const contoh = [
    ['Indomie goreng', 3500],
    ['Telur 1 kg', 28000],
    ['Pertalite 1 L', 10000],
    ['Pulsa 10rb', 11000],
  ];
  for (const [nama, harga] of contoh) {
    const h = kuis.HARGA.find((x) => x.produk === nama);
    assert.ok(h, `ada produk ${nama}`);
    assert.equal(h.harga, harga, `harga ${nama}`);
  }
});

test('kuisMulai: kelima topik menghasilkan pertanyaan sesuai format', () => {
  bersihkan();
  const totalPerTopik = {
    bendera: kuis.BENDERA.length,
    ibukota: kuis.IBUKOTA.length,
    sejarah: kuis.SEJARAH.length,
    sains: kuis.SAINS.length,
    harga: kuis.HARGA.length,
  };
  for (const topik of ['bendera', 'ibukota', 'sejarah', 'sains', 'harga']) {
    const t = kuis.kuisMulai(CHAT, topik);
    assert.equal(t.topik, topik);
    assert.equal(t.nomor, 1);
    assert.equal(t.total, totalPerTopik[topik]);
    assert.ok(t.pertanyaan.length > 0, 'pertanyaan terisi');
    assert.ok(t.jawabanBenar.length > 0, 'kunci terisi');
    if (norm(t.jawabanBenar).length >= 4) {
      // Topik ibukota memakai template "Ibu kota {negara}?" — nama negara
      // sah mengandung nama ibu kotanya (Meksiko → Kota Meksiko), jadi
      // template negara dihapus dulu sebelum cek bocor.
      const pertanyaanBersih = topik === 'ibukota'
        ? norm(t.pertanyaan).replace('ibu kota', '')
        : norm(t.pertanyaan);
      assert.ok(!pertanyaanBersih.includes(norm(t.jawabanBenar)), `kunci bocor: ${t.pertanyaan}`);
    }

    if (topik === 'bendera') {
      const cps = [...t.pertanyaan];
      assert.ok(isFlagEmoji(cps[0] + cps[1]), 'diawali emoji bendera');
      assert.ok(t.pertanyaan.endsWith(' negara mana?'));
      assert.equal(t.opsi, undefined);
      assert.ok(kuis.BENDERA.some((b) => b.negara === t.jawabanBenar));
    } else if (topik === 'ibukota') {
      assert.match(t.pertanyaan, /^Ibu kota .+\?$/);
      assert.equal(t.opsi, undefined);
      assert.ok(kuis.IBUKOTA.some((i) => i.ibuKota === t.jawabanBenar));
    } else if (topik === 'harga') {
      assert.match(t.pertanyaan, /^Harga .+ kira-kira\? \(angka, toleransi ±30%\)$/);
      assert.equal(t.opsi, undefined);
      assert.ok(kuis.HARGA.some((h) => String(h.harga) === t.jawabanBenar));
    } else {
      assert.ok(Array.isArray(t.opsi) && t.opsi.length === 3, 'opsi A-C');
      assert.ok(t.opsi.includes(t.jawabanBenar), 'kunci ada di opsi');
    }

    const st = kuis.kuisStatus(CHAT);
    assert.ok(st, 'status aktif setelah mulai');
    assert.equal(st.topik, topik);
    assert.equal(st.pertanyaan, t.pertanyaan);
    assert.equal(st.benar + st.salah, 0, 'skor masih nol');
    kuis.kuisBatal(CHAT);
  }
});

test('kuisMulai: topik asal dan ronde aktif ditolak dengan Error Indonesia', () => {
  bersihkan();
  assert.throws(() => kuis.kuisMulai(CHAT, 'ngawur'), /tidak dikenal/);
  assert.throws(() => kuis.kuisMulai(CHAT, ''), /tidak dikenal/);
  kuis.kuisMulai(CHAT, 'SEJARAH');
  assert.equal(kuis.kuisStatus(CHAT).topik, 'sejarah', 'topik huruf besar diterima');
  assert.throws(() => kuis.kuisMulai(CHAT, 'harga'), /Masih ada kuis/);
  assert.throws(() => kuis.kuisMulai(CHAT, 'sains'), /Masih ada kuis/);
  bersihkan();
});

test('kuisJawab bendera: teks case-insensitive, benar dan salah tercatat', () => {
  bersihkan();
  const t = kuis.kuisMulai(CHAT, 'bendera');
  const r = pastiJawab(kuis.kuisJawab(CHAT, t.jawabanBenar.toUpperCase()));
  assert.equal(r.benar, true);
  assert.equal(r.jawabanBenar, t.jawabanBenar);
  assert.equal(r.jawabanUser, t.jawabanBenar.toUpperCase());
  assert.deepEqual(r.skor, { benar: 1, salah: 0 });
  assert.equal(r.selesai, undefined);
  assert.equal(r.nomor, 1);
  assert.equal(r.sisa, t.total - 1);

  const r2 = pastiJawab(kuis.kuisJawab(CHAT, '  wakanda  '));
  assert.equal(r2.benar, false);
  assert.deepEqual(r2.skor, { benar: 1, salah: 1 });
  assert.equal(r2.nomor, 2);
  assert.ok(r2.jawabanBenar.length > 0);

  const st = kuis.kuisStatus(CHAT);
  assert.equal(st.nomor, 3);
  assert.equal(st.jawabanUser, 'wakanda');
  bersihkan();
});

test('kuisJawab sejarah: huruf A-C, angka 1-3, teks opsi, dan input tak dikenal', () => {
  bersihkan();
  kuis.kuisMulai(CHAT, 'sejarah');

  let st = kuis.kuisStatus(CHAT);
  assert.ok(Array.isArray(st.opsi) && st.opsi.length === 3);
  let kunci = st.opsi.indexOf(st.jawabanBenar);
  let r = pastiJawab(kuis.kuisJawab(CHAT, 'abc'[kunci]));
  assert.equal(r.benar, true, 'huruf kecil');
  assert.equal(r.skor.benar, 1);

  st = kuis.kuisStatus(CHAT);
  kunci = st.opsi.indexOf(st.jawabanBenar);
  const hurufSalah = 'ABC'[(kunci + 1) % 3];
  r = pastiJawab(kuis.kuisJawab(CHAT, hurufSalah));
  assert.equal(r.benar, false, 'huruf besar bukan kunci');
  assert.equal(r.jawabanBenar, st.jawabanBenar);
  assert.equal(r.skor.salah, 1);

  st = kuis.kuisStatus(CHAT);
  kunci = st.opsi.indexOf(st.jawabanBenar);
  r = pastiJawab(kuis.kuisJawab(CHAT, String(kunci + 1)));
  assert.equal(r.benar, true, 'angka 1-3');

  st = kuis.kuisStatus(CHAT);
  const nomorAwal = st.nomor;
  const jelek = kuis.kuisJawab(CHAT, 'ngawur');
  assert.ok(jelek && jelek.error, 'input ngawur ditolak');
  assert.match(jelek.error, /tidak dikenali/);
  assert.equal(kuis.kuisStatus(CHAT).nomor, nomorAwal, 'ronde tidak maju');
  assert.equal(kuis.kuisStatus(CHAT).benar, st.benar);
  assert.equal(kuis.kuisStatus(CHAT).salah, st.salah);

  const empat = kuis.kuisJawab(CHAT, '4');
  assert.ok(empat && empat.error, 'angka di luar 1-3 ditolak');

  st = kuis.kuisStatus(CHAT);
  r = pastiJawab(kuis.kuisJawab(CHAT, st.jawabanBenar));
  assert.equal(r.benar, true, 'jawab dengan teks opsi');
  bersihkan();
});

test('kuisJawab harga: toleransi ±30% dan format Rp dengan titik', () => {
  bersihkan();
  const t = kuis.kuisMulai(CHAT, 'harga');
  /** @type {Array<[(h: number) => string|number, boolean]>} */
  const rencana = [
    [(h) => `Rp${ribuan(h)}`, true],
    [(h) => Math.round(h * 1.3), true],
    [(h) => Math.round(h * 1.29), true],
    [(h) => Math.round(h * 1.31), false],
    [(h) => h * 2, false],
  ];
  let benar = 0;
  let salah = 0;
  for (const [buat, harus] of rencana) {
    const st = kuis.kuisStatus(CHAT);
    assert.ok(st, 'ronde masih aktif');
    const h = angka(st.jawabanBenar);
    const jawab = buat(h);
    const r = pastiJawab(kuis.kuisJawab(CHAT, jawab));
    assert.equal(r.benar, harus, `${st.pertanyaan} → jawab ${jawab} (harga ${h})`);
    if (harus) benar += 1;
    else salah += 1;
  }
  const st = kuis.kuisStatus(CHAT);
  assert.equal(st.benar, benar);
  assert.equal(st.salah, salah);
  assert.equal(st.benar, 3);
  assert.equal(st.salah, 2);
  assert.equal(st.nomor, 6);
  assert.equal(t.total, kuis.HARGA.length);
  bersihkan();
});

test('ronde selesai: ringkasan skor X/Y + grade, state terhapus', () => {
  bersihkan();
  const t = kuis.kuisMulai(CHAT, 'bendera');
  /** @type {KuisHasil} */
  let r = null;
  for (let i = 0; i < t.total; i++) {
    const st = kuis.kuisStatus(CHAT);
    assert.ok(st, `state hilang di soal ${i + 1}`);
    r = pastiJawab(kuis.kuisJawab(CHAT, st.jawabanBenar));
    if (r.selesai) break;
    assert.equal(r.selesai, undefined);
  }
  r = pastiJawab(r);
  assert.ok(r.selesai, 'ronde harus selesai');
  assert.equal(r.total, t.total);
  assert.deepEqual(r.skor, { benar: t.total, salah: 0 });
  assert.equal(r.sisa, 0);
  assert.ok(/** @type {string} */ (r.grade).length > 0);
  assert.match(/** @type {string} */ (r.pesan), new RegExp(`Skor: ${t.total}/${t.total}`));
  assert.match(/** @type {string} */ (r.pesan), /Grade:/);
  assert.equal(kuis.kuisStatus(CHAT), null, 'state terhapus setelah selesai');
  assert.equal(kuis.kuisJawab(CHAT, 'Indonesia'), null);

  const t2 = kuis.kuisMulai(CHAT, 'ibukota');
  /** @type {KuisHasil} */
  let r2 = null;
  for (let i = 0; i < t2.total; i++) {
    const st = kuis.kuisStatus(CHAT);
    assert.ok(st, `state hilang di soal ${i + 1}`);
    r2 = pastiJawab(kuis.kuisJawab(CHAT, 'ngawur wakanda'));
    if (r2.selesai) break;
  }
  r2 = pastiJawab(r2);
  assert.ok(r2.selesai, 'ronde salah semua harus selesai juga');
  assert.match(/** @type {string} */ (r2.pesan), new RegExp(`Skor: 0/${t2.total}`));
  assert.equal(kuis.kuisStatus(CHAT), null);
  bersihkan();
});

test('kuisStatus & kuisBatal: snapshot, hapus sesi, null setelahnya', () => {
  bersihkan();
  assert.equal(kuis.kuisStatus(CHAT), null);
  assert.equal(kuis.kuisBatal(CHAT), false);

  kuis.kuisMulai(CHAT, 'harga');
  let st = kuis.kuisStatus(CHAT);
  assert.equal(st.topik, 'harga');
  assert.equal(st.total, kuis.HARGA.length);
  assert.equal(st.benar, 0);
  assert.equal(st.salah, 0);
  assert.equal(st.jawabanUser, '');
  assert.ok(st.berakhirPada > Date.now(), 'ada batas waktu');

  const r = pastiJawab(kuis.kuisJawab(CHAT, st.jawabanBenar));
  assert.equal(r.benar, true);
  st = kuis.kuisStatus(CHAT);
  assert.equal(st.nomor, 2);
  assert.equal(st.benar, 1);
  assert.equal(st.jawabanUser, r.jawabanUser);

  assert.equal(kuis.kuisBatal(CHAT), true);
  assert.equal(kuis.kuisStatus(CHAT), null);
  assert.equal(kuis.kuisBatal(CHAT), false);
  assert.equal(kuis.kuisJawab(CHAT, '5000'), null);
  bersihkan();
});

test('sesi per chat terpisah dan kedaluwarsa sesuai TTL', () => {
  bersihkan();
  kuis.kuisMulai(CHAT, 'bendera');
  kuis.kuisMulai(CHAT2, 'sains');

  assert.equal(kuis.kuisStatus(CHAT).topik, 'bendera');
  assert.equal(kuis.kuisStatus(CHAT2).topik, 'sains');

  const st1 = kuis.kuisStatus(CHAT);
  const r1 = pastiJawab(kuis.kuisJawab(CHAT, st1.jawabanBenar));
  assert.equal(r1.benar, true);
  assert.equal(kuis.kuisStatus(CHAT).benar, 1);
  assert.equal(kuis.kuisStatus(CHAT2).benar, 0, 'skor chat lain tidak ikut');

  bersihkan();
  const t0 = Date.UTC(2027, 0, 1, 8, 0, 0);
  kuis.kuisMulai(CHAT2, 'sains', { now: t0 });
  assert.ok(kuis.kuisStatus(CHAT2, t0 + 1000), 'belum kedaluwarsa');
  assert.equal(kuis.kuisStatus(CHAT2, t0 + kuis.KUIS_SESSION_TTL), null, 'kedaluwarsa tepat TTL');
  assert.equal(kuis.kuisJawab(CHAT2, 'a'), null, 'jawab setelah kedaluwarsa → null');
  bersihkan();
});

test('bank asli tidak termutasi saat kuis dimulai', () => {
  bersihkan();
  const snap = JSON.stringify(kuis.SAINS);
  kuis.kuisMulai(CHAT, 'sains');
  assert.equal(JSON.stringify(kuis.SAINS), snap, 'SAINS tetap utuh');
  bersihkan();
});
