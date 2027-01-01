// Test fitur kesehatan lanjutan (sehat2): 1RM & progres beban, tantangan per
// chat, rencana makan mingguan, info obat, IMT anak, tidur, alergi, zona
// detak jantung, dan format pesan dengan bullet ◉.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as sehat2 from '../../src/lib/sehat2.js';

const HARI_MS = 86_400_000;

test('hitung1rm: 3 formula selisih <=10%, rata-rata, dan tabel persen', () => {
  const h = sehat2.hitung1rm({ berat: 60, repetisi: 5 });
  assert.equal(h.epley, 70);
  assert.equal(h.brzycki, 67.5);
  assert.equal(h.lombardi, 70.48);
  assert.equal(h.rataRata, 69.33);
  const bebas = [h.epley, h.brzycki, h.lombardi];
  const selisih = (Math.max(...bebas) - Math.min(...bebas)) / Math.min(...bebas);
  assert.ok(selisih <= 0.1, `selisih formula ${(selisih * 100).toFixed(1)}%`);

  assert.deepEqual(h.tabel.map((t) => t.persen), [95, 90, 80, 70, 60]);
  assert.deepEqual(h.tabel.map((t) => t.repetisi), [2, 4, 8, 12, 16]);
  assert.ok(h.tabel.every((t) => t.beban > 0 && t.beban <= h.rataRata));
  assert.ok(h.tabel[0].beban > h.tabel[h.tabel.length - 1].beban, 'beban menurun saat persen turun');

  const r15 = sehat2.hitung1rm({ berat: 100, repetisi: 10 });
  const bebas15 = [r15.epley, r15.brzycki, r15.lombardi];
  const selisih15 = (Math.max(...bebas15) - Math.min(...bebas15)) / Math.min(...bebas15);
  assert.ok(selisih15 <= 0.1);
});

test('hitung1rm & progresBeban: validasi rentang', () => {
  assert.throws(() => sehat2.hitung1rm({ berat: 0.5, repetisi: 5 }), /Berat beban harus angka 1-500/);
  assert.throws(() => sehat2.hitung1rm({ berat: 501, repetisi: 5 }), /Berat beban harus angka 1-500/);
  assert.throws(() => sehat2.hitung1rm({ berat: 60, repetisi: 0 }), /Repetisi harus angka 1-15/);
  assert.throws(() => sehat2.hitung1rm({ berat: 60, repetisi: 16 }), /Repetisi harus angka 1-15/);
  assert.throws(() => sehat2.progresBeban({ '1rmSekarang': 501 }), /1RM sekarang harus angka 1-500/);
  assert.throws(() => sehat2.progresBeban({ '1rmSekarang': 100, minggu: 13 }), /Minggu harus angka 1-12/);
});

test('progresBeban: 4 minggu naik 2,5% per minggu, beban latihan menaik', () => {
  const p = sehat2.progresBeban({ '1rmSekarang': 100 });
  assert.equal(p.minggu, 4);
  assert.equal(p.kenaikanPersenPerMinggu, 2.5);
  assert.deepEqual(p.program.map((m) => m.target1rm), [100, 102.5, 105.06, 107.69]);
  const beban = p.program.map((m) => m.bebanLatihan);
  assert.deepEqual(beban, [70, 71.25, 73.75, 75]);
  assert.ok(beban.every((b, i) => i === 0 || b > beban[i - 1]));
  assert.equal(p.program[0].target1rm, p.rm);

  const dua = sehat2.progresBeban({ rm1Sekarang: 80, minggu: 2 });
  assert.equal(dua.program.length, 2);
  assert.equal(dua.program[0].target1rm, 80);
});

test('tantangan: siklus mulai-catat-streak-status-selesai + dobel mulai error', () => {
  const d1 = Date.UTC(2026, 0, 1, 0, 0, 0);
  const c = 'sehat2-tantangan@g.us';

  const mulai = sehat2.tantanganMulai(c, 'Push-Up', 100, { hari: 7, now: d1 });
  assert.equal(mulai.jenis, 'pushup');
  assert.equal(mulai.label, 'Push-up');
  assert.equal(mulai.unit, 'repetisi');
  assert.equal(mulai.target, 100);
  assert.throws(() => sehat2.tantanganMulai(c, 'situp', 50), /Masih ada tantangan aktif/);

  const c1 = sehat2.tantanganCatat(c, 1, 40, { now: d1 });
  assert.equal(c1.total, 40);
  assert.equal(c1.totalNomor, 40);
  assert.equal(c1.sisa, 60);
  assert.equal(c1.streak, 1);
  assert.equal(c1.selesai, false);

  const c2 = sehat2.tantanganCatat(c, 2, 30, { now: d1 + HARI_MS });
  assert.equal(c2.total, 70);
  assert.equal(c2.totalNomor, 30);
  assert.equal(c2.streak, 2, 'dua hari berurutan');
  assert.equal(c2.hariAktif, 2);

  const status = sehat2.tantanganStatus(c, { now: d1 + HARI_MS });
  assert.match(status, /Tantangan Push-up/);
  assert.match(status, /◉ Total : 70 repetisi — sisa 30/);
  assert.match(status, /P1: 40, P2: 30/);

  const c3 = sehat2.tantanganCatat(c, 1, 30, { now: d1 + 3 * HARI_MS });
  assert.equal(c3.total, 100);
  assert.equal(c3.sisa, 0);
  assert.equal(c3.selesai, true);
  assert.equal(c3.streak, 1, 'hari ke-4 putus streak');
  assert.equal(sehat2.tantanganAktif(c), null, 'sesi terhapus setelah selesai');
  assert.match(sehat2.tantanganStatus(c), /Tidak ada tantangan aktif/);
  assert.throws(() => sehat2.tantanganCatat(c, 1, 5), /Tidak ada tantangan aktif/);
});

test('tantangan: validasi jenis, target, dan jumlah', () => {
  assert.throws(() => sehat2.tantanganMulai('sehat2-x1@g.us', 'yoyo', 50), /Jenis tantangan "yoyo" tidak dikenal/);
  assert.throws(() => sehat2.tantanganMulai('sehat2-x2@g.us', 'plank', 5), /Target harus angka 10-100\.000/);
  assert.throws(() => sehat2.tantanganMulai('sehat2-x3@g.us', 'plank', 100, { hari: 0 }), /Durasi hari harus angka 1-90/);
  const c = 'sehat2-x4@g.us';
  sehat2.tantanganMulai(c, 'plank', 60);
  assert.throws(() => sehat2.tantanganCatat(c, 0, 10), /Nomor peserta harus angka 1-500/);
  assert.throws(() => sehat2.tantanganCatat(c, 1, 0), /Jumlah harus angka 1-100\.000/);
  assert.equal(sehat2.tantanganCatat(c, 1, 60).selesai, true);
});

test('mealKalori: 7 hari × 3 makan dalam ±10% target, hemat dari bank hemat', () => {
  const bankHemat = new Map(sehat2.BANK_MEAL.map((m) => [m.nama, m]));
  assert.ok(sehat2.BANK_MEAL.length >= 18);

  const plan = sehat2.mealKalori({ targetKalori: 2000 });
  assert.equal(plan.gaya, 'standar');
  assert.equal(plan.hari.length, 7);
  for (const h of plan.hari) {
    assert.equal(h.makan.length, 3);
    assert.ok(Math.abs(h.total - 2000) <= 200, `total hari ${h.hari} = ${h.total}`);
    assert.ok(h.makan.every((m) => m.kalori > 0));
  }
  assert.ok(Math.abs(plan.rataRata - 2000) <= 200);

  const hemat = sehat2.mealKalori({ targetKalori: 1800, gaya: 'hemat' });
  for (const h of hemat.hari) {
    for (const m of h.makan) {
      assert.ok(bankHemat.get(m.nama)?.hemat, `${m.nama} bukan menu hemat`);
    }
  }

  assert.throws(() => sehat2.mealKalori({ targetKalori: 1000 }), /Target kalori harus angka 1\.200-4\.000/);
  assert.throws(() => sehat2.mealKalori({ targetKalori: 4001 }), /Target kalori harus angka 1\.200-4\.000/);
  assert.throws(() => sehat2.mealKalori({ targetKalori: 2000, gaya: 'mewah' }), /Gaya "mewah" tidak dikenal. Pilihan: hemat, standar/);
});

test('mealKalori: target ekstrem 1200 & 4000 tetap dalam toleransi ±10%', () => {
  for (const target of [1200, 4000]) {
    for (const gaya of ['hemat', 'standar']) {
      const plan = sehat2.mealKalori({ targetKalori: target, gaya });
      for (const h of plan.hari) {
        assert.ok(Math.abs(h.total - target) <= target * 0.1, `${gaya} ${target}: hari ${h.hari} = ${h.total}`);
        assert.ok(h.makan.every((m) => m.porsi >= 0.5 && m.porsi <= 3));
      }
    }
  }
});

test('obatInfo: paracetamol & alias ctm/oralit + bank >= 20 + error daftar 5', () => {
  assert.ok(sehat2.BANK_OBAT.length >= 20);
  for (const o of sehat2.BANK_OBAT) {
    assert.ok(o.obat && o.untuk && o.catatan, `obat ${o.obat} tidak lengkap`);
    assert.ok(o.efekSamping.length >= 2 && o.janganDengan.length >= 1);
    assert.ok(o.efekSamping.every((e) => e.length > 2));
  }
  assert.equal(sehat2.obatList().length, sehat2.BANK_OBAT.length);

  const info = sehat2.obatInfo('Paracetamol');
  assert.equal(info.obat, 'paracetamol');
  assert.ok(Array.isArray(info.efekSamping) && info.efekSamping.length >= 2);
  assert.ok(info.janganDengan.some((j) => /alkohol/i.test(j)));
  assert.equal(sehat2.obatInfo('parasetamol').obat, 'paracetamol');
  assert.match(sehat2.obatInfo('ctm').obat, /klorfeniramin/i);
  assert.match(sehat2.obatInfo('oralit').obat, /ORS/);
  assert.match(sehat2.obatInfo('betadine').obat, /povidon iodin/i);

  assert.throws(
    () => sehat2.obatInfo('obat ngawur xyz'),
    (/** @type {Error} */ err) => {
      assert.match(err.message, /Obat "obat ngawur xyz" tidak ada di bank obat umum/);
      assert.match(err.message, /paracetamol, ibuprofen, asam mefenamat, amoxicillin, cetirizine/);
      assert.match(err.message, /konsultasikan ke dokter atau apoteker/);
      return true;
    },
  );
});

test('imtAnak: status gizi per kelompok usia & validasi', () => {
  const baik = sehat2.imtAnak({ usiaBulan: 30, jenisKelamin: 'p', beratKg: 14, tinggiCm: 95 });
  assert.equal(baik.kelompok, '24-60 bulan');
  assert.equal(baik.jenisKelamin, 'p');
  assert.equal(baik.imt, 15.5);
  assert.equal(baik.status, 'gizi baik');
  assert.ok(baik.saran.length > 20);

  assert.equal(sehat2.imtAnak({ usiaBulan: 30, jenisKelamin: 'l', beratKg: 12, tinggiCm: 95 }).status, 'gizi buruk');
  assert.equal(sehat2.imtAnak({ usiaBulan: 36, jenisKelamin: 'l', beratKg: 20, tinggiCm: 95 }).status, 'gizi berlebih');
  const bayi = sehat2.imtAnak({ usiaBulan: 3, jenisKelamin: 'l', beratKg: 6, tinggiCm: 60 });
  assert.equal(bayi.kelompok, '0-5 bulan');
  assert.equal(bayi.status, 'gizi baik');

  assert.throws(() => sehat2.imtAnak({ usiaBulan: 61, jenisKelamin: 'l', beratKg: 10, tinggiCm: 80 }), /Usia \(bulan\) harus angka 0-60/);
  assert.throws(() => sehat2.imtAnak({ usiaBulan: 12, jenisKelamin: 'x', beratKg: 10, tinggiCm: 80 }), /Jenis kelamin "x" tidak dikenal/);
  assert.throws(() => sehat2.imtAnak({ usiaBulan: 12, jenisKelamin: 'l', beratKg: 31, tinggiCm: 80 }), /Berat badan harus angka 1-30/);
  assert.throws(() => sehat2.imtAnak({ usiaBulan: 12, jenisKelamin: 'l', beratKg: 10, tinggiCm: 121 }), /Tinggi badan harus angka 30-120/);
});

test('tidurHitung: jam tidur konsisten siklus 90 menit + tips >= 8', () => {
  const t = sehat2.tidurHitung({ bangunJam: 6 });
  assert.equal(t.bangun, '06.00');
  assert.equal(t.pilihan.length, 6);
  for (const p of t.pilihan) {
    assert.ok(p.siklus >= 4 && p.siklus <= 6);
    const [j, m] = p.tidur.split('.').map(Number);
    const tidurMenit = j * 60 + m;
    assert.equal((360 - tidurMenit + 1440) % 1440, p.siklus * 90 + p.latensiMenit, `siklus ${p.siklus}`);
    assert.ok(tidurMenit >= 1140, 'jam tidur harus malam sebelum bangun 06.00');
    assert.equal(p.durasiJam, p.siklus * 1.5);
  }
  assert.deepEqual(t.pilihan.map((p) => p.latensiMenit), [15, 30, 15, 30, 15, 30]);

  const tips = sehat2.tidurTips();
  assert.ok(Array.isArray(tips) && tips.length >= 8);
  assert.ok(tips.every((x) => typeof x === 'string' && x.length > 10));

  assert.throws(() => sehat2.tidurHitung({ bangunJam: 3 }), /Jam bangun harus angka 4-10/);
  assert.throws(() => sehat2.tidurHitung({ bangunJam: 11 }), /Jam bangun harus angka 4-10/);
  assert.throws(() => sehat2.tidurHitung({ bangunJam: 6, bangunMenit: 60 }), /Menit bangun harus angka 0-59/);
  const denganMenit = sehat2.tidurHitung({ bangunJam: 5, bangunMenit: 30 });
  assert.equal(denganMenit.bangun, '05.30');
});

test('alergiInfo: telur & gluten + bank >= 14 + error daftar', () => {
  assert.ok(sehat2.BANK_ALERGI.length >= 14);
  for (const a of sehat2.BANK_ALERGI) {
    assert.ok(a.alergen && a.saran, `alergen ${a.alergen} tidak lengkap`);
    assert.ok(a.gejala.length >= 2 && a.pantangan.length >= 1);
  }
  assert.ok(sehat2.BANK_ALERGI.some((a) => a.alergen === 'penisilin'));
  assert.ok(sehat2.BANK_ALERGI.some((a) => a.alergen === 'kacang tanah'));
  assert.equal(sehat2.alergiList().length, sehat2.BANK_ALERGI.length);

  const telur = sehat2.alergiInfo('Telur');
  assert.equal(telur.alergen, 'telur');
  assert.ok(telur.gejala.length >= 2);
  assert.ok(telur.pantangan.some((p) => /telur ayam/.test(p)));

  assert.match(sehat2.alergiInfo('gluten').alergen, /gandum/);
  assert.match(sehat2.alergiInfo('susu').alergen, /susu sapi/);

  assert.throws(
    () => sehat2.alergiInfo('bumbu ngawur'),
    (/** @type {Error} */ err) => {
      assert.match(err.message, /Alergen "bumbu ngawur" tidak ada di bank alergi umum/);
      assert.match(err.message, /seafood/);
      return true;
    },
  );
});

test('zonaDetak: usia 30 MHR 190, zona 5 bpm, Karvonen & validasi', () => {
  const z = sehat2.zonaDetak({ usia: 30 });
  assert.equal(z.mhr, 190);
  assert.equal(z.mhrTanaka, 187);
  assert.equal(z.restingHr, null);
  assert.equal(z.zona.length, 5);
  assert.deepEqual(z.zona.map((item) => item.nama), ['Pemulihan', 'Aerobik ringan', 'Aerobik', 'Anaerobik', 'Maksimal']);
  assert.deepEqual(z.zona[4].bpm, [171, 190]);
  assert.ok(z.zona.every((item, i) => item.zona === i + 1 && item.bpm[0] < item.bpm[1]));

  const zk = sehat2.zonaDetak({ usia: 30, restingHr: 60 });
  assert.equal(zk.restingHr, 60);
  assert.deepEqual(zk.zona[0].bpmKarvonen, [125, 138]);
  assert.deepEqual(zk.zona[4].bpmKarvonen, [177, 190]);

  assert.throws(() => sehat2.zonaDetak({ usia: 9 }), /Usia harus angka 10-90/);
  assert.throws(() => sehat2.zonaDetak({ usia: 91 }), /Usia harus angka 10-90/);
  assert.throws(() => sehat2.zonaDetak({ usia: 30, restingHr: 59 }), /Detak jantung istirahat harus angka 60-100/);
  assert.throws(() => sehat2.zonaDetak({ usia: 30, restingHr: 101 }), /Detak jantung istirahat harus angka 60-100/);
});

test('semua format* menampilkan bullet ◉ dan pesan kosong untuk null', () => {
  const chat = 'sehat2-format@g.us';
  sehat2.tantanganMulai(chat, 'plank', 300, { hari: 14 });
  const sampel = [
    sehat2.format1rm(sehat2.hitung1rm({ berat: 60, repetisi: 5 })),
    sehat2.formatProgresBeban(sehat2.progresBeban({ '1rmSekarang': 100 })),
    sehat2.formatTantangan(sehat2.tantanganAktif(chat)),
    sehat2.formatMealKalori(sehat2.mealKalori({ targetKalori: 2000 })),
    sehat2.formatObat(sehat2.obatInfo('paracetamol')),
    sehat2.formatImtAnak(sehat2.imtAnak({ usiaBulan: 20, jenisKelamin: 'l', beratKg: 10, tinggiCm: 80 })),
    sehat2.formatTidur(sehat2.tidurHitung({ bangunJam: 6 })),
    sehat2.formatAlergi(sehat2.alergiInfo('telur')),
    sehat2.formatZona(sehat2.zonaDetak({ usia: 30 })),
  ];
  for (const teks of sampel) {
    assert.ok(teks.includes('◉'), 'bullet ◉ harus ada');
    assert.ok(teks.length > 40);
  }
  assert.match(sampel[2], /Tantangan Plank/);
  assert.match(sampel[3], /Rata-rata harian/);
  assert.match(sampel[4], /Edukasi umum|edukasi umum/);
  assert.match(sampel[7], /IGD/);

  assert.equal(sehat2.format1rm(null), '');
  assert.equal(sehat2.formatProgresBeban(null), '');
  assert.equal(sehat2.formatMealKalori(null), '');
  assert.equal(sehat2.formatObat(null), '');
  assert.equal(sehat2.formatImtAnak(null), '');
  assert.equal(sehat2.formatTidur(null), '');
  assert.equal(sehat2.formatAlergi(null), '');
  assert.equal(sehat2.formatZona(null), '');
  assert.match(sehat2.formatTantangan(null), /Tidak ada tantangan aktif/);
});
