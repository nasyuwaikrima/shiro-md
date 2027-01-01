// Test fitur kesehatan keluarga & pencegahan (sehat4): tumbuh kembang balita,
// menyusui, camilan kemasan, diet lambung, kesehatan mental + hotline,
// berhenti merokok, log tekanan darah, dan sanitasi, plus format pesan ◉.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as s from '../../src/lib/sehat4.js';

test('tumbuhKembang: 5 rentang, tiap kategori >=4 item, tanda bahaya, validasi', () => {
  for (const usia of [0, 4, 7, 13, 25]) {
    const h = s.tumbuhKembang(usia);
    assert.equal(h.milestone.length, 4);
    for (const m of h.milestone) {
      assert.ok(m.item.length >= 4, `${h.rentang.label}: ${m.kategori} hanya ${m.item.length} item`);
    }
    assert.ok(h.tandaBahaya.length >= 3, `tanda bahaya ${h.rentang.label}`);
    assert.ok(h.rentang.dari <= usia && usia <= h.rentang.hingga);
  }
  assert.equal(s.tumbuhKembang(3).rentang.label, '0-3 bulan');
  assert.equal(s.tumbuhKembang(5).rentang.dari, 4);
  assert.equal(s.tumbuhKembang(36).rentang.label, '25-36 bulan');
  const regresi = s.tumbuhKembang(20).tandaBahaya.join(' ');
  assert.match(regresi, /regresi/);
  assert.throws(() => s.tumbuhKembang(37), /Usia \(bulan\) harus angka 0-36/);
  assert.throws(() => s.tumbuhKembang(-1), /harus angka 0-36/);
  assert.throws(() => s.tumbuhKembang('abc'), /harus angka 0-36/);
});

test('menyusui: 2 topik + rule of 4 faktual + 10 langkah WHO', () => {
  assert.ok(s.BANK_MENYUSUI.length >= 10);

  const simpan = s.menyusuiInfo('asi simpan');
  assert.match(simpan.topik, /rule of 4/);
  const isi = simpan.isi.join(' ');
  assert.match(isi, /4 jam/);
  assert.match(isi, /4 hari/);
  assert.match(isi, /4 bulan/);

  const latching = s.menyusuiInfo('latching');
  assert.match(latching.topik, /latching/i);
  assert.ok(latching.isi.length >= 3);
  assert.ok(s.menyusuiInfo('mpasi').isi.length >= 3);

  assert.throws(() => s.menyusuiInfo('asem jawa'), /tidak ada di bank/);

  const prinsip = s.menyusuiPrinsip();
  assert.equal(prinsip.langkah.length, 10);
  assert.match(prinsip.langkah[3], /1 jam/);
});

test('camilan: info + label gula + bandingkan + error', () => {
  assert.ok(s.BANK_CAMILAN.length >= 15);
  assert.equal(s.BATAS_GULA_HARIAN, 50);

  const c = s.camilanInfo('soda');
  assert.equal(c.camilan, 'soda');
  assert.equal(c.kalori, 140);
  assert.equal(c.gula, 35);
  assert.match(c.labelGula, /tinggi/i);

  const rendah = s.camilanInfo('keripik kentang');
  assert.equal(rendah.gula, 0);
  assert.match(rendah.labelGula, /tanpa gula/);

  const b = s.camilanBandingkan('biskuit regal', 'soda');
  assert.equal(b.selisihKalori, 130 - 140);
  assert.equal(b.selisihGula, 4 - 35);
  assert.match(b.kesimpulan, /biskuit regal lebih baik/);
  assert.match(b.kesimpulan, /50 g/);

  assert.throws(() => s.camilanInfo('martabak'), /tidak ada di bank camilan/);
  assert.throws(() => s.camilanBandingkan('soda', 'SODA'), /berbeda/);
  assert.throws(() => s.camilanBandingkan('', 'soda'), /dua camilan/);
});

test('lambung: aman/batasi/hindari + menu 1 hari + error dengan daftar', () => {
  assert.ok(s.BANK_LAMBUNG.length >= 12);
  assert.equal(s.lambungMakanan('nasi putih').status, 'aman');
  assert.equal(s.lambungMakanan('cabai').status, 'hindari');
  assert.equal(s.lambungMakanan('tomat').status, 'batasi');
  assert.ok(s.lambungMakanan('kopi').alasan.length > 10);

  const menu = s.lambungMenu();
  assert.ok(menu.menu.length >= 4);
  const gabung = menu.menu.map((m) => m.menu).join(' ').toLowerCase();
  for (const terlarang of ['cabai', 'kopi', 'soda', 'gorengan']) {
    assert.ok(!gabung.includes(terlarang), `menu mengandung ${terlarang}`);
  }

  assert.throws(() => s.lambungMakanan('es durian'), /belum ada di bank diet lambung/);
  assert.throws(() => s.lambungMakanan('es durian'), /nasi putih \(aman\)/);
});

test('mental: coping konkret + hotline 119 ext 8 & 1500-567 faktual + invalid', () => {
  assert.ok(s.BANK_MENTAL.length >= 10);

  const cemas = s.mentalInfo('kecemasan');
  assert.match(cemas.coping.join(' '), /4-7-8/);
  const stres = s.mentalInfo('stres');
  assert.match(stres.coping.join(' '), /5-4-3-2-1/);
  assert.match(s.mentalInfo('overthinking').coping.join(' '), /[Jj]ournaling|[Tt]ime-box/);

  const h = s.mentalHotline();
  const kontak = h.hotline.map((x) => `${x.nama} ${x.kontak}`).join(' | ');
  assert.match(kontak, /119 ext 8/);
  assert.match(kontak, /1500-567/);
  assert.match(h.darurat, /112/);

  assert.throws(() => s.mentalInfo('berobat ke dukun'), /tidak ada di bank/);
});

test('stopMerokok: hemat + timeline WHO (20 menit) + tips + validasi', () => {
  const h = s.stopMerokok({ rokokPerHari: 10, hargaPak: 30000 });
  assert.equal(h.perHari, 15000);
  assert.equal(h.perBulan, 450000);
  assert.equal(h.perTahun, 5475000);
  assert.equal(h.hemat10Tahun, 54750000);

  const t20 = h.manfaatTimeline.find((x) => x.rentang === '20 menit');
  const t12 = h.manfaatTimeline.find((x) => x.rentang === '12 jam');
  const t1 = h.manfaatTimeline.find((x) => x.rentang === '1 tahun');
  assert.ok(t20 && t12 && t1);
  assert.match(t20.manfaat, /detak jantung/i);
  assert.match(t12.manfaat, /karbon monoksida/i);
  assert.match(t1.manfaat, /jantung/i);
  assert.ok(h.manfaatTimeline.length >= 4);

  assert.equal(s.stopTips().length, 8);
  assert.throws(() => s.stopMerokok({ rokokPerHari: 0, hargaPak: 30000 }), /Jumlah rokok per hari harus angka 1-100/);
  assert.throws(() => s.stopMerokok({ rokokPerHari: 101, hargaPak: 30000 }), /1-100/);
  assert.throws(() => s.stopMerokok({ rokokPerHari: 10, hargaPak: 500 }), /Harga 1 pak harus angka/);
  assert.throws(() => s.stopMerokok({ rokokPerHari: 10, hargaPak: 1000001 }), /Harga 1 pak harus angka/);
});

test('tdCatat/tdRata/tdRiwayat: kategori AHA, validasi, rata-rata, in-memory', () => {
  const u = 'sehat4-td-1';
  assert.equal(s.tdCatat(u, { sistol: 110, diastol: 70, now: Date.UTC(2026, 0, 1) }).kategori, 'normal');
  assert.equal(s.tdCatat(u, { sistol: 122, diastol: 78, now: Date.UTC(2026, 0, 2) }).kategori, 'elevated');
  assert.equal(s.tdCatat(u, { sistol: 132, diastol: 84, now: Date.UTC(2026, 0, 3) }).kategori, 'stage1');
  assert.equal(s.tdCatat(u, { sistol: 145, diastol: 95, now: Date.UTC(2026, 0, 4) }).kategori, 'stage2');
  const krisis = s.tdCatat(u, { sistol: 185, diastol: 120, now: Date.UTC(2026, 0, 5) });
  assert.equal(krisis.kategori, 'krisis');
  assert.match(krisis.saran, /Segera|SEGERA/);
  assert.equal(krisis.jumlahCatatan, 5);

  assert.throws(() => s.tdCatat(u, { sistol: 120, diastol: 120 }), /Sistol harus lebih besar/);
  assert.throws(() => s.tdCatat(u, { sistol: 120, diastol: 150 }), /Sistol harus lebih besar/);
  assert.throws(() => s.tdCatat(u, { sistol: 260, diastol: 100 }), /Sistol harus angka 70-250/);
  assert.throws(() => s.tdCatat(u, { sistol: 120, diastol: 30 }), /Diastol harus angka 40-150/);
  assert.throws(() => s.tdCatat('', { sistol: 120, diastol: 80 }), /User ID/);

  const rata = s.tdRata(u);
  assert.equal(rata.jumlahCatatan, 5);
  assert.equal(rata.sistol, 139, 'rata 694/5');
  assert.equal(rata.diastol, 89, 'rata 447/5');
  assert.equal(rata.kategori, 'stage1');

  const riwayat = s.tdRiwayat(u, 3);
  assert.equal(riwayat.length, 3);
  assert.deepEqual(riwayat.map((r) => r.sistol), [185, 145, 132]);
  assert.equal(s.tdRiwayat(u).length, 5);
  assert.throws(() => s.tdRiwayat(u, 0), /Jumlah riwayat harus angka 1-100/);
  assert.throws(() => s.tdRata('sehat4-user-kosong'), /Belum ada catatan/);
  assert.throws(() => s.tdRiwayat('sehat4-user-kosong'), /Belum ada catatan/);
});

test('sanitasi: 7 langkah cuci tangan + kapan wajib + info + invalid', () => {
  const ct = s.cuciTanganLangkah();
  assert.equal(ct.langkah.length, 7);
  assert.match(ct.langkah[0], /^1\./);
  assert.match(ct.langkah[6], /^7\./);
  assert.match(ct.langkah.join(' '), /sela-sela jari|sela jari/);
  assert.match(ct.langkah.join(' '), /ibu jari/);
  assert.ok(ct.kapan.length >= 4);
  assert.match(ct.durasi, /20 detik/);

  assert.ok(s.BANK_SANITASI.length >= 8);
  const jamban = s.sanitasiInfo('jamban');
  assert.ok(jamban.poin.length >= 3);
  const stunting = s.sanitasiInfo('stunting');
  assert.ok(stunting.poin.some((p) => /stunting|diare|cacing/i.test(p)));
  assert.ok(s.sanitasiInfo('sabun vs hand sanitizer').poin.length >= 3);

  assert.throws(() => s.sanitasiInfo('septic tank'), /tidak ada di bank/);
});

test('format*: bullet ◉ + disclaimer edukasi umum', () => {
  const cek = (teks, nama) => {
    assert.ok(teks.includes('◉'), `${nama} tanpa bullet ◉`);
    assert.match(teks, /edukasi umum/i, `${nama} tanpa disclaimer`);
  };
  cek(s.formatTumbuhKembang(s.tumbuhKembang(5)), 'formatTumbuhKembang');
  cek(s.formatMenyusui(s.menyusuiInfo('asip')), 'formatMenyusui');
  cek(s.formatMenyusuiPrinsip(s.menyusuiPrinsip()), 'formatMenyusuiPrinsip');
  cek(s.formatCamilanInfo(s.camilanInfo('wafer coklat')), 'formatCamilanInfo');
  cek(s.formatCamilanBandingkan(s.camilanBandingkan('keju stick', 'permen gummy')), 'formatCamilanBandingkan');
  cek(s.formatLambungMakanan(s.lambungMakanan('pisang')), 'formatLambungMakanan');
  cek(s.formatLambungMenu(s.lambungMenu()), 'formatLambungMenu');
  cek(s.formatMental(s.mentalInfo('burnout')), 'formatMental');
  cek(s.formatMentalHotline(s.mentalHotline()), 'formatMentalHotline');
  cek(s.formatStopMerokok(s.stopMerokok({ rokokPerHari: 12, hargaPak: 35000 })), 'formatStopMerokok');
  cek(s.formatStopTips(s.stopTips()), 'formatStopTips');
  cek(s.formatCuciTangan(s.cuciTanganLangkah()), 'formatCuciTangan');
  cek(s.formatSanitasi(s.sanitasiInfo('air bersih')), 'formatSanitasi');

  const td = s.formatTd(s.tdCatat('sehat4-fmt', { sistol: 118, diastol: 76 }));
  cek(td, 'formatTd');
  assert.match(td, /118\/76 mmHg/);
  cek(s.formatTdRiwayat(s.tdRiwayat('sehat4-fmt')), 'formatTdRiwayat');

  assert.equal(s.formatTumbuhKembang(null), '');
  assert.equal(s.formatTdRiwayat([]), 'Belum ada catatan tekanan darah.');
});
