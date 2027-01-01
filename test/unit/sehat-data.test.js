// Test data tanam kesehatan: tabel gizi & hitung porsi, panduan pertolongan
// pertama, program olahraga bertingkat, dan kamus bahasa daerah (dua arah).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as sehat from '../../src/lib/sehat-data.js';
import * as kamus from '../../src/lib/kamus-daerah.js';

test('Tabel gizi: 28+ pangan lengkap dan nama unik', () => {
  assert.ok(sehat.TABEL_GIZI.length >= 28);
  const nama = new Set(sehat.TABEL_GIZI.map((e) => e.nama));
  assert.equal(nama.size, sehat.TABEL_GIZI.length);
  assert.ok(
    sehat.TABEL_GIZI.every(
      (e) =>
        e.nama &&
        typeof e.kalori === 'number' &&
        e.kalori > 0 &&
        e.protein >= 0 &&
        e.lemak >= 0 &&
        e.karbo >= 0,
    ),
  );
});

test('gizi: lookup nasi, tempe, santan + label edukatif', () => {
  const nasi = sehat.gizi('Nasi');
  assert.ok(nasi);
  assert.equal(nasi.nama, 'nasi putih');
  assert.equal(nasi.kalori, 130);
  assert.ok(nasi.label.length > 10);

  const tempe = sehat.gizi('TEMPE');
  assert.ok(tempe);
  assert.equal(tempe.nama, 'tempe');
  assert.equal(tempe.protein, 19.6);
  assert.match(tempe.label, /protein/i);

  const santan = sehat.gizi('santan');
  assert.ok(santan);
  assert.match(santan.label, /lemak/i);
  assert.equal(sehat.gizi('ngawur'), null);
  assert.equal(sehat.gizi(''), null);
  assert.equal(sehat.gizi(null), null);
});

test('giziHitung: dua pasangan porsi, totals sesuai hitungan manual', () => {
  const p1 = sehat.giziHitung([
    { nama: 'Nasi Putih', gram: 200 },
    { nama: 'telur rebus', gram: 100 },
  ]);
  assert.deepEqual(p1.total, { kalori: 415, protein: 18, lemak: 11.2, karbo: 57.1 });
  assert.equal(p1.rincian.length, 2);
  assert.deepEqual(p1.rincian[0], {
    nama: 'nasi putih',
    gram: 200,
    kalori: 260,
    protein: 5.4,
    lemak: 0.6,
    karbo: 56,
  });
  assert.deepEqual(p1.rincian[1], {
    nama: 'telur rebus',
    gram: 100,
    kalori: 155,
    protein: 12.6,
    lemak: 10.6,
    karbo: 1.1,
  });

  const p2 = sehat.giziHitung([
    { nama: 'tempe', gram: 100 },
    { nama: 'pisang', gram: 120 },
  ]);
  assert.deepEqual(p2.total, { kalori: 299.8, protein: 20.9, lemak: 11.1, karbo: 37 });
  assert.deepEqual(p2.rincian[1], {
    nama: 'pisang',
    gram: 120,
    kalori: 106.8,
    protein: 1.3,
    lemak: 0.4,
    karbo: 27.6,
  });
});

test('giziHitung: error pangan aneh, gram tidak valid, format salah', () => {
  assert.throws(
    () => sehat.giziHitung([{ nama: 'ngawur', gram: 100 }]),
    (/** @type {Error} */ err) => {
      assert.match(err.message, /ngawur/);
      assert.match(err.message, /Contoh yang ada: nasi putih, ayam goreng, tempe, kangkung, pisang/);
      return true;
    },
  );
  assert.throws(
    () => sehat.giziHitung([{ nama: 'tempe', gram: -5 }]),
    /Porsi gram untuk "tempe" harus angka lebih dari 0/,
  );
  assert.throws(() => sehat.giziHitung('tempe'), /array/);
  assert.throws(() => sehat.giziHitung([]), /array/);
});

test('Panduan P3K: 10+ kondisi, langkah 4-7, keIGD & disclaimer ada', () => {
  assert.ok(sehat.PANDUAN_P3K.length >= 10);
  assert.ok(
    sehat.PANDUAN_P3K.every(
      (e) =>
        e.kondisi &&
        e.langkah.length >= 4 &&
        e.langkah.length <= 7 &&
        e.langkah.every((s) => typeof s === 'string' && s.length > 5) &&
        typeof e.keIGD === 'string' &&
        e.keIGD.length > 10,
    ),
  );
  const kondisi = new Set(sehat.PANDUAN_P3K.map((e) => e.kondisi));
  for (const wajib of ['luka potong', 'luka bakar', 'tersedak', 'gigitan ular', 'kram']) {
    assert.ok(kondisi.has(wajib), `harus ada: ${wajib}`);
  }
  assert.match(sehat.DISCLAIMER_P3K, /bukan pengganti medis profesional/);
});

test('pertolonganPertama: lookup bakar & ular, p3kList lengkap', () => {
  const bakar = sehat.pertolonganPertama('Bakar');
  assert.ok(bakar);
  assert.equal(bakar.kondisi, 'luka bakar');
  assert.ok(Array.isArray(bakar.langkah));
  assert.ok(bakar.hatiHati);

  const ular = sehat.pertolonganPertama('gigitan ular');
  assert.ok(ular);
  assert.equal(ular.kondisi, 'gigitan ular');
  assert.match(ular.keIGD, /secepatnya/);
  assert.ok(ular.langkah.some((s) => /antivenom/.test(s)));

  const daftar = sehat.p3kList();
  assert.ok(daftar.includes('luka potong'));
  assert.equal(daftar.length, sehat.PANDUAN_P3K.length);
  assert.equal(sehat.pertolonganPertama('ngawur'), null);
  assert.equal(sehat.pertolonganPertama(''), null);
});

test('programOlahraga: tiga level, repetisi naik, jadwal 7 hari bervariasi', () => {
  const pemula = sehat.programOlahraga('pemula');
  const menengah = sehat.programOlahraga('menengah');
  const lanjut = sehat.programOlahraga('lanjut');
  assert.ok(pemula.repetisi.pushUp < menengah.repetisi.pushUp);
  assert.ok(menengah.repetisi.pushUp < lanjut.repetisi.pushUp);
  assert.ok(pemula.repetisi.plankDetik < lanjut.repetisi.plankDetik);
  assert.ok(pemula.repetisi.squat < lanjut.repetisi.squat);

  for (const program of [pemula, menengah, lanjut]) {
    assert.equal(program.jumlahHari, 7);
    assert.equal(program.jadwal.length, 7);
    assert.ok(program.catatanHidrasi.length > 10);
    program.jadwal.forEach((hari, i) => {
      assert.equal(hari.hari, i + 1);
      assert.match(hari.pemanasan, /Pemanasan/);
      assert.ok(hari.latihan.length >= 2);
      assert.match(hari.pendinginan, /Pendinginan/);
      assert.ok(hari.hidrasi.length > 5);
    });
    const fokus = new Set(program.jadwal.map((h) => h.fokus));
    for (const wajib of ['kardio', 'dada', 'kaki', 'inti', 'istirahat aktif']) {
      assert.ok(fokus.has(wajib), `fokus ${wajib} harus muncul`);
    }
  }
  assert.match(pemula.jadwal[2].latihan.join(' '), /Squat 10×/);
  assert.match(lanjut.jadwal[2].latihan.join(' '), /Squat 35×/);
});

test('programOlahraga: hari custom, alias level, dan validasi error', () => {
  const lima = sehat.programOlahraga('lanjut', { hari: 5 });
  assert.equal(lima.jumlahHari, 5);
  assert.deepEqual(lima.jadwal.map((h) => h.hari), [1, 2, 3, 4, 5]);

  assert.equal(sehat.programOlahraga('Mahir').level, 'lanjut');
  assert.equal(sehat.programOlahraga('beginner').level, 'pemula');
  assert.equal(sehat.resolveLevel('SEDANG'), 'menengah');
  assert.equal(sehat.resolveLevel('ngawur'), null);

  assert.throws(() => sehat.programOlahraga('ngawur'), /Level "ngawur" tidak dikenal. Pilihan: pemula, menengah, lanjut/);
  assert.throws(() => sehat.programOlahraga('pemula', { hari: 20 }), /Jumlah hari harus angka 1-14/);
  assert.throws(() => sehat.programOlahraga('pemula', { hari: 0 }), /Jumlah hari harus angka 1-14/);
  assert.throws(() => sehat.programOlahraga('pemula', { hari: 2.5 }), /Jumlah hari harus angka 1-14/);
});

test('Kamus daerah: 3 bahasa, masing-masing 18+ frasa lengkap', () => {
  for (const bahasa of ['jawa', 'sunda', 'betawi']) {
    const daftar = kamus.kamusDaerahList(bahasa);
    assert.ok(daftar.length >= 18, `${bahasa} harus punya 18+ frasa`);
    assert.ok(daftar.every((e) => e.id && e.daerah));
    assert.ok(daftar.every((e) => e.catatan === undefined || typeof e.catatan === 'string'));
  }
  assert.equal(kamus.resolveBahasa('JV'), 'jawa');
  assert.equal(kamus.resolveBahasa('sundanese'), 'sunda');
  assert.equal(kamus.resolveBahasa('betawi'), 'betawi');
  assert.equal(kamus.resolveBahasa('ngawur'), null);
  assert.match(kamus.DISCLAIMER_KAMUS, /berbeda antar wilayah/);
});

test('kamusDaerah: lookup dua arah terima kasih & makan', () => {
  const jawaId = kamus.kamusDaerah('jawa', 'Terima Kasih');
  assert.ok(jawaId);
  assert.equal(jawaId.id, 'terima kasih');
  assert.equal(jawaId.daerah, 'matur nuwun');
  assert.equal(jawaId.bahasa, 'jawa');

  const jawaDaerah = kamus.kamusDaerah('jawa', 'matur nuwun');
  assert.ok(jawaDaerah);
  assert.equal(jawaDaerah.id, 'terima kasih');

  const sunda = kamus.kamusDaerah('sunda', 'makan');
  assert.ok(sunda);
  assert.equal(sunda.id, 'makan');
  assert.equal(sunda.daerah, 'dahar');
  const sundaBalik = kamus.kamusDaerah('sunda', 'DAHAR');
  assert.ok(sundaBalik);
  assert.equal(sundaBalik.id, 'makan');

  const betawiMakasih = kamus.kamusDaerah('betawi', 'makasih');
  assert.ok(betawiMakasih);
  assert.equal(betawiMakasih.id, 'terima kasih');
  const betawiPagi = kamus.kamusDaerah('betawi', 'met pagi');
  assert.ok(betawiPagi);
  assert.equal(betawiPagi.id, 'selamat pagi');

  assert.equal(kamus.kamusDaerah('jawa', 'xyzngawur'), null);
  assert.equal(kamus.kamusDaerah('jawa', ''), null);
});

test('kamusDaerah: validasi bahasa tidak dikenal', () => {
  assert.throws(
    () => kamus.kamusDaerah('klingon', 'halo'),
    /Bahasa "klingon" tidak dikenal. Pilihan: jawa, sunda, betawi/,
  );
  assert.throws(() => kamus.kamusDaerahList(''), /tidak dikenal/);
  assert.throws(() => kamus.kamusDaerahList(null), /tidak dikenal/);
});
