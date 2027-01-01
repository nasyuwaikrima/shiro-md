// Test paket game ketiga: tebak kata bahasa daerah, tebak hewan, liga
// musiman, streak harian, papan skor, teka-teki catur mate in 1 (dengan
// verifier skakmat mini), dan duel kuis 1v1.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  KATA_DAERAH_NYAWA,
  KATA_DAERAH_BANK,
  kataDaerahMulai,
  kataDaerahAktif,
  kataDaerahJawab,
  kataDaerahBatal,
  HEWAN_NYAWA,
  HEWAN_BANK,
  hewanMulai,
  hewanAktif,
  hewanJawab,
  hewanBatal,
  LIGA_DURASI_BAWAAN,
  LIGA_POIN_MIN,
  LIGA_POIN_MAKS,
  ligaMulai,
  ligaCatat,
  ligaTop,
  ligaAkhiri,
  ligaStatus,
  STREAK_MAKS_MEMBER,
  STREAK_ZONA_WAKTU,
  streakCatat,
  streakTop,
  SKOR_GAME_MAKS,
  SKOR_NAMA_MAKS,
  skorSet,
  skorTop,
  skorReset,
  CATUR_BANK,
  CATUR_PERCOBAAN,
  caturDiagram,
  caturMulai,
  caturJawab,
  caturBatal,
  DUEL_BANK,
  DUEL_TOTAL_SOAL,
  DUEL_POIN_BENAR,
  duelMulai,
  duelJawab,
  duelStatus,
  duelBatal,
} from '../../src/lib/games-more3.js';

const nol = () => 0;

// ── Verifier catur mini: generator langkah + deteksi skakmat ─────────

const KUDA = [[-2, -1], [-2, 1], [-1, -2], [-1, 2], [1, -2], [1, 2], [2, -1], [2, 1]];
const DEKAT = [[-1, -1], [-1, 0], [-1, 1], [0, -1], [0, 1], [1, -1], [1, 0], [1, 1]];
const LURUS = [[-1, 0], [1, 0], [0, -1], [0, 1]];
const MIRING = [[-1, -1], [-1, 1], [1, -1], [1, 1]];

/**
 * @param {string} fen
 */
function bacaPosisi(fen) {
  const bagian = fen.trim().split(/\s+/);
  const papan = bagian[0].split('/').map((baris) => {
    const sel = [];
    for (const ch of baris) {
      if (ch >= '1' && ch <= '8') {
        for (let i = 0; i < Number(ch); i++) sel.push('.');
      } else {
        sel.push(ch);
      }
    }
    return sel;
  });
  return { papan, giliran: bagian[1] };
}

/**
 * @param {string[][]} papan
 * @param {string} sisi
 */
function cariRaja(papan, sisi) {
  const target = sisi === 'w' ? 'K' : 'k';
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      if (papan[r][c] === target) return [r, c];
    }
  }
  throw new Error(`raja ${sisi} hilang`);
}

/**
 * @param {string[][]} papan
 * @param {number} r
 * @param {number} c
 * @param {string} oleh 'w' | 'b'
 */
function kenaSerang(papan, r, c, oleh) {
  const dalam = (rr, cc) => rr >= 0 && rr < 8 && cc >= 0 && cc < 8;
  const pion = oleh === 'w' ? 'P' : 'p';
  const arahPion = oleh === 'w' ? 1 : -1;
  for (const dc of [-1, 1]) {
    const pr = r + arahPion;
    const pc = c + dc;
    if (dalam(pr, pc) && papan[pr][pc] === pion) return true;
  }
  const kuda = oleh === 'w' ? 'N' : 'n';
  for (const [dr, dc] of KUDA) {
    const pr = r + dr;
    const pc = c + dc;
    if (dalam(pr, pc) && papan[pr][pc] === kuda) return true;
  }
  const raja = oleh === 'w' ? 'K' : 'k';
  for (const [dr, dc] of DEKAT) {
    const pr = r + dr;
    const pc = c + dc;
    if (dalam(pr, pc) && papan[pr][pc] === raja) return true;
  }
  const lurus = oleh === 'w' ? ['R', 'Q'] : ['r', 'q'];
  for (const [dr, dc] of LURUS) {
    let pr = r + dr;
    let pc = c + dc;
    while (dalam(pr, pc)) {
      const isi = papan[pr][pc];
      if (isi !== '.') {
        if (lurus.includes(isi)) return true;
        break;
      }
      pr += dr;
      pc += dc;
    }
  }
  const miring = oleh === 'w' ? ['B', 'Q'] : ['b', 'q'];
  for (const [dr, dc] of MIRING) {
    let pr = r + dr;
    let pc = c + dc;
    while (dalam(pr, pc)) {
      const isi = papan[pr][pc];
      if (isi !== '.') {
        if (miring.includes(isi)) return true;
        break;
      }
      pr += dr;
      pc += dc;
    }
  }
  return false;
}

/**
 * Semua langkah semu (tanpa castling/en passant; tidak relevan di bank).
 * @param {string[][]} papan
 * @param {string} sisi
 */
function langkahSemua(papan, sisi) {
  const hasil = [];
  const putih = sisi === 'w';
  const punya = (r, c) => {
    const isi = papan[r][c];
    return isi !== '.' && (putih ? isi === isi.toUpperCase() : isi === isi.toLowerCase());
  };
  const musuh = (r, c) => {
    const isi = papan[r][c];
    return isi !== '.' && (putih ? isi === isi.toLowerCase() : isi === isi.toUpperCase());
  };
  const dorong = (fr, fc, tr, tc, promo) => {
    if (tr < 0 || tr > 7 || tc < 0 || tc > 7) return;
    if (punya(tr, tc)) return;
    if (promo) {
      for (const p of ['q', 'r', 'b', 'n']) hasil.push({ fr, fc, tr, tc, promo: p });
    } else {
      hasil.push({ fr, fc, tr, tc, promo: null });
    }
  };
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const isi = papan[r][c];
      if (isi === '.' || !punya(r, c)) continue;
      const jenis = isi.toLowerCase();
      if (jenis === 'p') {
        const arah = putih ? -1 : 1;
        const akhir = putih ? 0 : 7;
        const awal = putih ? 6 : 1;
        if (r + arah >= 0 && r + arah <= 7 && papan[r + arah][c] === '.') {
          dorong(r, c, r + arah, c, r + arah === akhir);
          if (r === awal && papan[r + 2 * arah][c] === '.') dorong(r, c, r + 2 * arah, c, false);
        }
        for (const dc of [-1, 1]) {
          const tr = r + arah;
          const tc = c + dc;
          if (tr < 0 || tr > 7 || tc < 0 || tc > 7) continue;
          if (musuh(tr, tc)) dorong(r, c, tr, tc, tr === akhir);
        }
      } else if (jenis === 'n' || jenis === 'k') {
        const pola = jenis === 'n' ? KUDA : DEKAT;
        for (const [dr, dc] of pola) dorong(r, c, r + dr, c + dc, false);
      } else {
        const garis = jenis === 'r' ? LURUS : jenis === 'b' ? MIRING : [...LURUS, ...MIRING];
        for (const [dr, dc] of garis) {
          let tr = r + dr;
          let tc = c + dc;
          while (tr >= 0 && tr < 8 && tc >= 0 && tc < 8) {
            if (punya(tr, tc)) break;
            hasil.push({ fr: r, fc: c, tr, tc, promo: null });
            if (papan[tr][tc] !== '.') break;
            tr += dr;
            tc += dc;
          }
        }
      }
    }
  }
  return hasil;
}

/**
 * @param {string[][]} papan
 * @param {{ fr: number, fc: number, tr: number, tc: number, promo: string|null }} m
 * @param {string} sisi
 */
function jalankan(papan, m, sisi) {
  const hasil = papan.map((b) => [...b]);
  const isi = hasil[m.fr][m.fc];
  hasil[m.fr][m.fc] = '.';
  hasil[m.tr][m.tc] = m.promo ? (sisi === 'w' ? m.promo.toUpperCase() : m.promo) : isi;
  return hasil;
}

/**
 * @param {string[][]} papan
 * @param {string} sisi
 */
function langkahLegal(papan, sisi) {
  const lawan = sisi === 'w' ? 'b' : 'w';
  return langkahSemua(papan, sisi).filter((m) => {
    const hasil = jalankan(papan, m, sisi);
    const [kr, kc] = cariRaja(hasil, sisi);
    return !kenaSerang(hasil, kr, kc, lawan);
  });
}

/**
 * @param {string[][]} papan
 * @param {string} sisi
 */
function skakmat(papan, sisi) {
  const lawan = sisi === 'w' ? 'b' : 'w';
  const [kr, kc] = cariRaja(papan, sisi);
  if (!kenaSerang(papan, kr, kc, lawan)) return false;
  return !langkahSemua(papan, sisi).some((m) => {
    const hasil = jalankan(papan, m, sisi);
    const [kr2, kc2] = cariRaja(hasil, sisi);
    return !kenaSerang(hasil, kr2, kc2, lawan);
  });
}

/**
 * @param {{ fr: number, fc: number, tr: number, tc: number }} m
 */
function kunciUci(m) {
  const huruf = (c) => String.fromCharCode(97 + c);
  const angka = (r) => String(8 - r);
  return `${huruf(m.fc)}${angka(m.fr)}${huruf(m.tc)}${angka(m.tr)}`;
}

// ── #285 Tebak kata bahasa daerah ────────────────────────────────────

test('bank kata daerah: ≥ 24, tiga bahasa, kata unik, arti beda dari kata', () => {
  assert.ok(KATA_DAERAH_BANK.length >= 24, `bank ${KATA_DAERAH_BANK.length} kata`);
  assert.deepEqual([...new Set(KATA_DAERAH_BANK.map((k) => k.bahasa))].sort(), ['betawi', 'jawa', 'sunda']);
  assert.equal(new Set(KATA_DAERAH_BANK.map((k) => k.kata)).size, KATA_DAERAH_BANK.length, 'ada kata ganda');
  for (const k of KATA_DAERAH_BANK) {
    assert.ok(k.arti.trim().length >= 3);
    assert.notEqual(kunciSederhana(k.kata), kunciSederhana(k.arti), `arti bocor jadi kata: ${k.kata}`);
  }
  assert.equal(KATA_DAERAH_NYAWA, 3);
});

/** @param {string} t */
function kunciSederhana(t) {
  return t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]/g, '');
}

test('kata daerah: jawab benar dari state, nyawa habis, lipat diakritik, batal', () => {
  const c = 'kata-benar@g.us';
  const mulai = kataDaerahMulai(c, { rand: nol });
  const soal = KATA_DAERAH_BANK[0];
  assert.equal(mulai.bahasa, soal.bahasa);
  assert.equal(mulai.arti, soal.arti);
  assert.equal(mulai.nyawa, KATA_DAERAH_NYAWA);
  const aktif = kataDaerahAktif(c);
  assert.ok(aktif);
  assert.equal(aktif.jawaban, soal.kata);
  assert.throws(() => kataDaerahJawab(c, '  '), /Tuliskan kata/);
  const salah = kataDaerahJawab(c, 'ngawur');
  assert.equal(salah.benar, false);
  assert.equal(salah.selesai, false);
  assert.equal(salah.nyawa, 2);
  const benar = kataDaerahJawab(c, `  ${soal.kata.toUpperCase()}  `);
  assert.equal(benar.benar, true);
  assert.equal(benar.selesai, true);
  assert.equal(benar.kata, soal.kata);
  assert.equal(benar.bahasa, soal.bahasa);
  assert.equal(kataDaerahAktif(c), null);
  assert.throws(() => kataDaerahJawab(c, 'lagi'), /Tidak ada ronde tebak kata daerah/);

  const c2 = 'kata-habis@g.us';
  kataDaerahMulai(c2, { rand: nol });
  assert.equal(kataDaerahJawab(c2, 'x1').nyawa, 2);
  assert.equal(kataDaerahJawab(c2, 'x2').nyawa, 1);
  const habis = kataDaerahJawab(c2, 'x3');
  assert.equal(habis.benar, false);
  assert.equal(habis.selesai, true);
  assert.equal(habis.nyawa, 0);
  assert.equal(habis.kata, soal.kata);
  assert.equal(kataDaerahAktif(c2), null);

  const idxSr = KATA_DAERAH_BANK.findIndex((k) => k.kata === 'srèngèngè');
  assert.ok(idxSr >= 0, 'kata berdiakritik ada di bank');
  const c3 = 'kata-aksara@g.us';
  kataDaerahMulai(c3, { rand: () => idxSr / KATA_DAERAH_BANK.length });
  assert.equal(kataDaerahJawab(c3, 'SRENGENGE').benar, true);

  const c4 = 'kata-batal@g.us';
  assert.equal(kataDaerahBatal(c4), null);
  kataDaerahMulai(c4, { rand: nol });
  assert.throws(() => kataDaerahMulai(c4, { rand: nol }), /Masih ada ronde tebak kata daerah/);
  const batal = kataDaerahBatal(c4);
  assert.ok(batal);
  assert.equal(batal.batal, true);
  assert.equal(batal.kata, soal.kata);
  assert.equal(kataDaerahBatal(c4), null);
});

// ── #286 Tebak hewan dari ciri ───────────────────────────────────────

test('hewan: bank ≥ 20, ciri 3-4 tanpa bocor nama, petunjuk bertahap sampai habis', () => {
  assert.ok(HEWAN_BANK.length >= 20, `bank ${HEWAN_BANK.length} hewan`);
  assert.equal(new Set(HEWAN_BANK.map((h) => h.hewan)).size, HEWAN_BANK.length, 'ada hewan ganda');
  for (const h of HEWAN_BANK) {
    assert.ok(h.ciri.length >= 3 && h.ciri.length <= 4, `${h.hewan}: ${h.ciri.length} ciri`);
    for (const ciri of h.ciri) {
      assert.ok(ciri.trim().length > 0);
      assert.ok(!kunciSederhana(ciri).includes(kunciSederhana(h.hewan)), `ciri bocor: ${h.hewan}`);
    }
  }

  const c = 'hewan-siklus@g.us';
  const mulai = hewanMulai(c, { rand: nol });
  const soal = HEWAN_BANK[0];
  assert.equal(mulai.petunjuk, soal.ciri[0]);
  assert.equal(mulai.petunjukKe, 1);
  assert.equal(mulai.totalPetunjuk, soal.ciri.length);
  assert.equal(mulai.nyawa, HEWAN_NYAWA);
  assert.throws(() => hewanMulai(c, { rand: nol }), /Masih ada ronde tebak hewan/);

  const s1 = hewanJawab(c, 'ngawur');
  assert.equal(s1.benar, false);
  assert.equal(s1.selesai, false);
  assert.equal(s1.nyawa, HEWAN_NYAWA - 1);
  assert.equal(s1.petunjukKe, 2);
  assert.equal(s1.petunjuk, soal.ciri[1]);
  const s2 = hewanJawab(c, 'NGAWUR LAGI');
  assert.equal(s2.petunjukKe, 3);
  assert.equal(s2.petunjuk, soal.ciri[2]);
  assert.equal(s2.nyawa, 1);
  const habis = hewanJawab(c, 'x');
  assert.equal(habis.benar, false);
  assert.equal(habis.selesai, true);
  assert.equal(habis.nyawa, 0);
  assert.equal(habis.hewan, soal.hewan);
  assert.equal(hewanAktif(c), null);
  assert.throws(() => hewanJawab(c, 'gajah'), /Tidak ada ronde tebak hewan/);

  const c2 = 'hewan-benar@g.us';
  hewanMulai(c2, { rand: nol });
  const benar = hewanJawab(c2, `  ${soal.hewan.toUpperCase()}  `);
  assert.equal(benar.benar, true);
  assert.equal(benar.selesai, true);
  assert.equal(benar.hewan, soal.hewan);
  assert.deepEqual(benar.ciri, soal.ciri);

  assert.equal(hewanBatal('hewan-kosong@g.us'), null);
  hewanMulai('hewan-batal@g.us', { rand: nol });
  const batal = hewanBatal('hewan-batal@g.us');
  assert.ok(batal);
  assert.equal(batal.batal, true);
  assert.equal(batal.hewan, soal.hewan);
  assert.equal(hewanBatal('hewan-batal@g.us'), null);
});

// ── #288 Liga musiman ────────────────────────────────────────────────

test('liga: mulai, catat poin & riwayat, top terurut, akhiri juara, arsip di status', () => {
  const c = 'liga-1@g.us';
  assert.equal(LIGA_DURASI_BAWAAN, 30);
  assert.throws(() => ligaCatat(c, 1, 10), /Belum ada musim liga aktif/);
  assert.throws(() => ligaTop(c), /Belum ada musim liga aktif/);
  assert.throws(() => ligaAkhiri(c), /Belum ada musim liga aktif/);

  const mulai = ligaMulai(c, { nama: 'Liga Gabut', hari: 30 });
  assert.equal(mulai.nama, 'Liga Gabut');
  assert.equal(mulai.hari, 30);
  assert.throws(() => ligaMulai(c, {}), /Masih ada musim liga aktif/);
  assert.throws(() => ligaMulai('liga-lain@g.us', { hari: 0 }), /Durasi musim harus angka 1-365/);

  assert.throws(() => ligaCatat(c, 0, 5), /Nomor pemain/);
  assert.throws(() => ligaCatat(c, 1, LIGA_POIN_MAKS + 1), /Poin harus angka bulat -100 sampai 100/);
  assert.throws(() => ligaCatat(c, 1, LIGA_POIN_MIN - 1), /Poin harus angka bulat -100 sampai 100/);
  assert.throws(() => ligaCatat(c, 1, 1.5), /Poin harus angka bulat/);

  const r1 = ligaCatat(c, 1, 20);
  assert.equal(r1.total, 20);
  assert.equal(r1.catatan, 1);
  const r2 = ligaCatat(c, 1, -5);
  assert.equal(r2.total, 15);
  assert.equal(r2.catatan, 2);
  ligaCatat(c, 2, 15);
  ligaCatat(c, 3, 15);
  ligaCatat(c, 4, 15);
  ligaCatat(c, 5, LIGA_POIN_MIN);
  ligaCatat(c, 5, LIGA_POIN_MAKS);
  assert.equal(ligaCatat(c, 5, 0).total, 0);

  const top = ligaTop(c, 3);
  assert.deepEqual(top.map((t) => t.nomor), [1, 2, 3]);
  assert.equal(top[0].peringkat, 1);
  assert.equal(top[0].poin, 15);
  assert.equal(top[0].main, 2);
  assert.equal(ligaTop(c)[0].nomor, 1);
  assert.equal(ligaTop(c).length, 5);
  assert.throws(() => ligaTop(c, 0), /Jumlah peringkat harus angka 1-100/);

  const akhir = ligaAkhiri(c);
  assert.equal(akhir.nama, 'Liga Gabut');
  assert.equal(akhir.juara, 1);
  assert.equal(akhir.poin, 15);
  assert.equal(akhir.pemain, 5);
  assert.throws(() => ligaCatat(c, 1, 1), /Belum ada musim liga aktif/);
  assert.throws(() => ligaAkhiri(c), /Belum ada musim liga aktif/);
  const status = ligaStatus(c);
  assert.match(status, /Juara terakhir \(Liga Gabut\): P1 15 poin/);

  ligaMulai(c, { nama: 'Musim 2' });
  ligaCatat(c, 2, 50);
  const akhir2 = ligaAkhiri(c);
  assert.equal(akhir2.juara, 2);
  assert.match(ligaStatus(c), /Juara terakhir \(Musim 2\): P2 50 poin/);

  ligaMulai('liga-kosong@g.us');
  const kosong = ligaAkhiri('liga-kosong@g.us');
  assert.equal(kosong.juara, null);
  assert.equal(kosong.poin, 0);
  assert.match(ligaStatus('liga-tanpa-arsip@g.us'), /Belum ada musim liga aktif/);
});

// ── #289 Streak harian ───────────────────────────────────────────────

test('streak: hari WIB, lanjut, putus reset, dobel hari ditolak, top tie-break', () => {
  assert.equal(STREAK_ZONA_WAKTU, 7);
  const c = 'streak-1@g.us';
  const d1 = Date.UTC(2027, 0, 4, 3, 0, 0);
  const d2 = Date.UTC(2027, 0, 4, 17, 0, 0);
  const d3 = Date.UTC(2027, 0, 6, 1, 0, 0);
  const d4 = Date.UTC(2027, 0, 10, 1, 0, 0);

  assert.throws(() => streakCatat(c, 0, d1), /Nomor pemain/);
  const s1 = streakCatat(c, 5, d1);
  assert.equal(s1.streak, 1);
  assert.equal(s1.hari, '2027-01-04');
  assert.equal(s1.lanjut, false);
  assert.throws(() => streakCatat(c, 5, d1 + 3_600_000), /sudah catat hari ini/);
  const s2 = streakCatat(c, 5, d2);
  assert.equal(s2.hari, '2027-01-05');
  assert.equal(s2.streak, 2);
  assert.equal(s2.lanjut, true);
  const s3 = streakCatat(c, 5, d3);
  assert.equal(s3.streak, 3);
  const s4 = streakCatat(c, 5, d4);
  assert.equal(s4.hari, '2027-01-10');
  assert.equal(s4.streak, 1);
  assert.equal(s4.lanjut, false);
  assert.equal(s4.maks, 3);

  streakCatat(c, 6, d1);
  streakCatat(c, 6, d2);
  streakCatat(c, 8, d1);
  const top = streakTop(c, 10);
  assert.deepEqual(top.map((t) => t.nomor), [6, 5, 8]);
  assert.equal(top[0].streak, 2);
  assert.equal(top[1].maks, 3);
  assert.throws(() => streakTop(c, 0), /Jumlah peringkat harus angka 1-100/);

  const b1 = streakCatat(c, 7, Date.UTC(2027, 0, 3, 16, 59, 0));
  assert.equal(b1.hari, '2027-01-03');
  const b2 = streakCatat(c, 7, Date.UTC(2027, 0, 3, 17, 1, 0));
  assert.equal(b2.hari, '2027-01-04');
  assert.equal(b2.streak, 2);

  streakCatat(c, 9, Date.UTC(2027, 0, 3, 9, 0, 0));
  assert.throws(() => streakCatat(c, 9, Date.UTC(2027, 0, 3, 15, 0, 0)), /sudah catat hari ini/);
});

test('streak: batas 200 member per chat', () => {
  const c = 'streak-penuh@g.us';
  const d1 = Date.UTC(2027, 2, 1, 4, 0, 0);
  for (let n = 1; n <= STREAK_MAKS_MEMBER; n++) streakCatat(c, n, d1);
  assert.throws(() => streakCatat(c, STREAK_MAKS_MEMBER + 1, d1), /maks 200 member/);
  const d2 = d1 + 86_400_000;
  assert.equal(streakCatat(c, 150, d2).streak, 2);
  assert.equal(streakTop(c, 100).length, 100);
});

// ── #290 Papan skor ──────────────────────────────────────────────────

test('skor: set/top/reset per game, nama ≤ 20, batas 10 game per chat', () => {
  const c = 'skor-1@g.us';
  assert.throws(() => skorSet(c, '   ', 1, 5), /Nama game wajib diisi/);
  assert.throws(() => skorSet(c, 'game yang panjang banget sekali', 1, 5), /maksimal 20 karakter/);
  assert.throws(() => skorSet(c, 'catur', 0, 5), /Nomor pemain/);
  assert.throws(() => skorSet(c, 'catur', 1, 1.5), /Skor harus angka bulat/);

  const r1 = skorSet(c, 'Catur', 1, 15);
  assert.equal(r1.nama, 'Catur');
  assert.equal(r1.skor, 15);
  assert.equal(r1.pemain, 1);
  skorSet(c, 'catur', 2, 40);
  assert.equal(skorSet(c, 'CATUR', 1, 30).skor, 30);
  assert.throws(() => skorSet(c, 'catur', 1, -1_000_000_001), /Skor harus angka bulat/);

  const top = skorTop(c, 'CATUR');
  assert.deepEqual(top.map((t) => t.nomor), [2, 1]);
  assert.equal(top[0].skor, 40);
  assert.equal(top[0].peringkat, 1);
  assert.equal(skorTop(c, 'catur', 1).length, 1);
  assert.throws(() => skorTop(c, 'domino'), /Belum ada papan skor untuk game "domino"/);
  assert.throws(() => skorTop(c, 'catur', 0), /Jumlah peringkat harus angka 1-100/);

  for (let i = 1; i <= SKOR_GAME_MAKS - 1; i++) skorSet(c, `game${i}`, 1, i);
  assert.throws(() => skorSet(c, 'gameBaru', 1, 1), /Maksimal 10 papan skor game per chat/);

  const rs = skorReset(c, 'catur');
  assert.equal(rs.dihapus, 'Catur');
  assert.equal(rs.jumlah, 2);
  assert.throws(() => skorTop(c, 'catur'), /Belum ada papan skor/);
  assert.throws(() => skorReset(c, 'catur'), /Tidak ada papan skor game "catur"/);

  const ra = skorReset(c);
  assert.equal(ra.dihapus, 'semua');
  assert.equal(ra.jumlah, SKOR_GAME_MAKS - 1);
  assert.throws(() => skorReset(c), /Tidak ada papan skor di chat ini/);
});

// ── #291 Teka-teki catur ─────────────────────────────────────────────

test('catur: bank ≥ 8, FEN valid 8 baris x 8 petak, diagram unicode 8x8', () => {
  assert.ok(CATUR_BANK.length >= 8, `bank ${CATUR_BANK.length} posisi`);
  const fens = new Set();
  for (const soal of CATUR_BANK) {
    fens.add(soal.fen);
    assert.match(soal.solusi, /^[a-h][1-8][a-h][1-8]$/);
    assert.ok(soal.deskripsi.trim().length > 10);
    const bagian = soal.fen.trim().split(/\s+/);
    assert.ok(['w', 'b'].includes(bagian[1]), `giliran FEN: ${soal.fen}`);
    const baris = bagian[0].split('/');
    assert.equal(baris.length, 8, soal.fen);
    for (const b of baris) {
      let kotak = 0;
      for (const ch of b) {
        if (ch >= '1' && ch <= '8') kotak += Number(ch);
        else kotak += 1;
      }
      assert.equal(kotak, 8, `baris FEN salah: ${b} di ${soal.fen}`);
    }
    assert.equal((soal.fen.match(/K/g) ?? []).length, 1, soal.fen);
    assert.equal((soal.fen.match(/k/g) ?? []).length, 1, soal.fen);
  }
  assert.equal(fens.size, CATUR_BANK.length, 'ada FEN ganda');

  const mulai = caturMulai('catur-diagram@g.us', { rand: nol });
  assert.equal(mulai.fen, CATUR_BANK[0].fen);
  assert.equal(mulai.deskripsi, CATUR_BANK[0].deskripsi);
  assert.equal(mulai.percobaan, CATUR_PERCOBAAN);
  const garis = mulai.diagram.split('\n');
  assert.equal(garis.length, 8);
  for (const g of garis) assert.equal(g.split(' ').length, 8);
  assert.match(mulai.diagram, /♖/);
  assert.match(mulai.diagram, /♔/);
  assert.match(mulai.diagram, /♚/);
  assert.match(mulai.diagram, /♟/);
  assert.match(mulai.diagram, /·/);
  assert.equal(caturDiagram(CATUR_BANK[2].fen).split('\n').length, 8);
});

test('catur: jawab variasi notasi, salah 2x buka solusi, batal', () => {
  const soal = CATUR_BANK[0];
  const c = 'catur-1@g.us';
  caturMulai(c, { rand: nol });
  assert.throws(() => caturJawab(c, 'e9e10'), /Format langkah/);
  assert.throws(() => caturJawab(c, 'abcd'), /Format langkah/);
  assert.throws(() => caturJawab(c, ''), /Format langkah/);

  const salah1 = caturJawab(c, 'a1a2');
  assert.equal(salah1.benar, false);
  assert.equal(salah1.selesai, false);
  assert.equal(salah1.percobaan, 1);
  assert.equal(salah1.sisa, 1);
  const salah2 = caturJawab(c, 'h1h2');
  assert.equal(salah2.benar, false);
  assert.equal(salah2.selesai, true);
  assert.equal(salah2.percobaan, 0);
  assert.equal(salah2.solusi, soal.solusi);
  assert.equal(salah2.deskripsi, soal.deskripsi);
  assert.throws(() => caturJawab(c, 'a1a2'), /Tidak ada teka-teki catur aktif/);

  const c2 = 'catur-variasi@g.us';
  caturMulai(c2, { rand: nol });
  const benar1 = caturJawab(c2, `  ${soal.solusi.toUpperCase()}  `);
  assert.equal(benar1.benar, true);
  assert.equal(benar1.selesai, true);
  assert.equal(benar1.solusi, soal.solusi);
  caturMulai(c2, { rand: nol });
  const benar2 = caturJawab(c2, 'E1-E8');
  assert.equal(benar2.benar, true);
  caturMulai(c2, { rand: nol });
  const benar3 = caturJawab(c2, ' e1 e8 ');
  assert.equal(benar3.benar, true);

  const c3 = 'catur-batal@g.us';
  assert.equal(caturBatal(c3), null);
  caturMulai(c3, { rand: nol });
  assert.throws(() => caturMulai(c3, { rand: nol }), /Masih ada teka-teki catur aktif/);
  const batal = caturBatal(c3);
  assert.ok(batal);
  assert.equal(batal.batal, true);
  assert.equal(batal.solusi, soal.solusi);
  assert.equal(caturBatal(c3), null);
});

test('catur: setiap posisi bank benar-benar skakmat satu langkah sesuai solusi', () => {
  for (const soal of CATUR_BANK) {
    const { papan, giliran } = bacaPosisi(soal.fen);
    const lawan = giliran === 'w' ? 'b' : 'w';
    const [lr, lc] = cariRaja(papan, lawan);
    assert.ok(
      !kenaSerang(papan, lr, lc, giliran),
      `posisi ilegal (raja ${lawan} sudah diserang): ${soal.fen}`,
    );
    const mates = [];
    for (const m of langkahLegal(papan, giliran)) {
      if (skakmat(jalankan(papan, m, giliran), lawan)) mates.push(kunciUci(m));
    }
    assert.ok(mates.length > 0, `tidak ada mate in 1: ${soal.fen}`);
    assert.ok(
      mates.includes(soal.solusi),
      `solusi ${soal.solusi} bukan mate di ${soal.fen}; mate yang ada: ${mates.join(', ')}`,
    );
  }
});

// ── #292 Duel kuis 1v1 ───────────────────────────────────────────────

test('duel: bank ≥ 20, siklus 10 soal, pemenang & seri', () => {
  assert.ok(DUEL_BANK.length >= 20, `bank ${DUEL_BANK.length} soal`);
  assert.equal(new Set(DUEL_BANK.map((s) => s.tanya)).size, DUEL_BANK.length, 'ada soal ganda');
  for (const s of DUEL_BANK) {
    assert.equal(s.opsi.length, 4);
    assert.ok(s.kunci >= 0 && s.kunci <= 3);
    assert.ok(s.tanya.trim().length > 5);
    assert.ok(s.opsi.every((o) => o.trim().length > 0));
  }
  assert.equal(DUEL_TOTAL_SOAL, 10);
  assert.equal(DUEL_POIN_BENAR, 10);

  const c = 'duel-1@g.us';
  assert.throws(() => duelMulai(c, 3, 3), /nomor berbeda/);
  assert.throws(() => duelMulai(c, 0, 2), /Nomor pemain/);
  assert.throws(() => duelMulai(c, 1.5, 2), /Nomor pemain/);

  const mulai = duelMulai(c, 4, 7, { rand: nol });
  assert.deepEqual(mulai.pemain, [4, 7]);
  assert.equal(mulai.total, DUEL_TOTAL_SOAL);
  assert.equal(mulai.soal.nomor, 1);
  assert.equal(mulai.soal.tanya, DUEL_BANK[0].tanya);
  assert.throws(() => duelMulai(c, 1, 2), /Masih ada duel aktif/);

  assert.throws(() => duelJawab(c, 9, 'A'), /peserta duel/);
  assert.throws(() => duelJawab(c, 4, 'E'), /Pilihan harus huruf A-D/);
  assert.throws(() => duelJawab(c, 4, 'x'), /Pilihan harus huruf A-D/);

  const kunci1 = 'ABCD'[DUEL_BANK[0].kunci];
  const jA = duelJawab(c, 4, kunci1);
  assert.equal(jA.benar, true);
  assert.equal(jA.skorA, DUEL_POIN_BENAR);
  assert.equal(jA.skorB, 0);
  assert.equal(jA.selesai, false);
  assert.equal(jA.menunggu, 7);
  assert.equal(jA.soal?.nomor, 1);
  assert.throws(() => duelJawab(c, 4, 'A'), /sudah menjawab soal ini/);
  const salah1 = 'ABCD'[(DUEL_BANK[0].kunci + 1) % 4];
  const jB = duelJawab(c, 7, salah1);
  assert.equal(jB.benar, false);
  assert.equal(jB.jawabanBenar, DUEL_BANK[0].opsi[DUEL_BANK[0].kunci]);
  assert.equal(jB.soal?.nomor, 2);
  assert.equal(jB.soal?.tanya, DUEL_BANK[1].tanya);

  let hasil;
  for (let i = 1; i < DUEL_TOTAL_SOAL; i++) {
    const benarA = duelJawab(c, 4, 'ABCD'[DUEL_BANK[i].kunci]);
    assert.equal(benarA.benar, true);
    hasil = duelJawab(c, 7, 'ABCD'[(DUEL_BANK[i].kunci + 1) % 4]);
    assert.equal(hasil.benar, false);
  }
  assert.equal(hasil?.selesai, true);
  assert.equal(hasil?.pemenang, 4);
  assert.equal(hasil?.skorA, DUEL_TOTAL_SOAL * DUEL_POIN_BENAR);
  assert.equal(hasil?.skorB, 0);
  assert.throws(() => duelJawab(c, 4, 'A'), /Tidak ada duel aktif/);

  const c2 = 'duel-seri@g.us';
  duelMulai(c2, 1, 2, { rand: nol });
  let akhir;
  for (let i = 0; i < DUEL_TOTAL_SOAL; i++) {
    duelJawab(c2, 1, 'ABCD'[DUEL_BANK[i].kunci]);
    akhir = duelJawab(c2, 2, 'ABCD'[DUEL_BANK[i].kunci]);
  }
  assert.equal(akhir?.selesai, true);
  assert.equal(akhir?.pemenang, null);
  assert.equal(akhir?.skorA, 100);
  assert.equal(akhir?.skorB, 100);

  const c3 = 'duel-menang-b@g.us';
  duelMulai(c3, 5, 6, { rand: nol });
  for (let i = 0; i < DUEL_TOTAL_SOAL; i++) {
    duelJawab(c3, 5, 'ABCD'[(DUEL_BANK[i].kunci + 1) % 4]);
    const akhirB = duelJawab(c3, 6, 'ABCD'[DUEL_BANK[i].kunci]);
    if (i === DUEL_TOTAL_SOAL - 1) {
      assert.equal(akhirB.selesai, true);
      assert.equal(akhirB.pemenang, 6);
    }
  }
});

test('duel: status, soal acak deterministik, batal', () => {
  const c = 'duel-status@g.us';
  assert.match(duelStatus(c), /Tidak ada duel aktif/);
  assert.equal(duelBatal(c), null);

  duelMulai(c, 1, 2, { rand: nol });
  const st = duelStatus(c);
  assert.match(st, /1 vs 2/);
  assert.match(st, /Soal 1\/10/);
  assert.match(st, /Menunggu jawaban: 1 & 2/);
  assert.match(st, new RegExp(DUEL_BANK[0].tanya.slice(0, 12)));

  duelJawab(c, 1, 'ABCD'[DUEL_BANK[0].kunci]);
  assert.match(duelStatus(c), /Menunggu jawaban: 2/);
  duelJawab(c, 2, 'ABCD'[DUEL_BANK[0].kunci]);
  assert.match(duelStatus(c), /Soal 2\/10/);

  const c2 = 'duel-acak@g.us';
  const a = duelMulai(c2, 1, 2, { rand: () => 0.999 });
  assert.equal(a.soal.tanya.length > 0, true);
  const b = duelMulai('duel-acak-2@g.us', 1, 2, { rand: () => 0.999 });
  assert.equal(a.soal.tanya, b.soal.tanya);

  const batal = duelBatal(c);
  assert.ok(batal);
  assert.equal(batal.batal, true);
  assert.equal(batal.a, 1);
  assert.equal(batal.b, 2);
  assert.equal(batal.skorA, 10);
  assert.equal(batal.skorB, 10);
  assert.match(duelStatus(c), /Tidak ada duel aktif/);
  assert.equal(duelBatal(c), null);
});
