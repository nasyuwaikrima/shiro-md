// Test fitur keuangan syariah & keluarga: kalkulator murni (murabahah,
// mudharabah, zakat tani/ternak, wasiat, qurban, bebas riba, pendidikan,
// nafkah, biaya sekolah) dan pencatat persisten (zakat.json, sedekah.json,
// investsyariah.json, arisan.json, titipan.json).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { importWithTestData } from '../helper.js';

const s = (await importWithTestData(['src/lib/syariah.js'])).syariah;

const USER = '628123456789@s.whatsapp.net';
const USER2 = '628987654321@s.whatsapp.net';
const GRUP = '120363001@g.us';
const GRUP2 = '120363002@g.us';

// ── Murni ──────────────────────────────────────────────────────────────────

test('#501 murabahahKalk: margin flat dari pokok, angsuran & validasi', () => {
  const r = s.murabahahKalk({ harga: 10_000_000, uangMuka: 2_000_000, marginPersen: 10, tenor: 12 });
  assert.equal(r.pokok, 8_000_000);
  assert.equal(r.margin, 800_000);
  assert.equal(r.hargaAkhir, 10_800_000);
  assert.equal(r.sisa, 8_800_000);
  assert.equal(r.angsuran, 733_333);
  assert.equal(r.totalBayar, 2_000_000 + 733_333 * 12);
  assert.match(r.teks, /Margin flat 10% : Rp 800\.000/);
  assert.match(r.teks, /Angsuran\/bulan : Rp 733\.333/);
  assert.match(r.disclaimer, /[Ss]imulasi; struktur akad/);

  assert.throws(() => s.murabahahKalk({ harga: 0, uangMuka: 0, marginPersen: 10, tenor: 12 }), /Harga barang/);
  assert.throws(() => s.murabahahKalk({ harga: 5_000_000, uangMuka: 5_000_000, marginPersen: 10, tenor: 12 }), /Uang muka/);
  assert.throws(() => s.murabahahKalk({ harga: 5_000_000, uangMuka: 0, marginPersen: 10, tenor: 0 }), /Tenor/);
  assert.throws(() => s.murabahahKalk({ harga: 5_000_000, uangMuka: 0, marginPersen: 200, tenor: 12 }), /Margin/);
});

test('#502 mudharabahSim: bagi hasil sesuai nisbah & validasi 1-100', () => {
  const r = s.mudharabahSim({ modal: 10_000_000, nisbahInvestorPersen: 40, laba: 2_000_000 });
  assert.equal(r.bagianInvestor, 800_000);
  assert.equal(r.bagianMudharib, 1_200_000);
  assert.equal(r.totalDiterimaInvestor, 10_800_000);
  assert.match(r.teks, /Nisbah investor : 40% — mudharib : 60%/);
  assert.match(r.teks, /Rp 1\.200\.000/);

  assert.throws(() => s.mudharabahSim({ modal: 1_000_000, nisbahInvestorPersen: 0, laba: 100 }), /Nisbah investor harus angka 1-100/);
  assert.throws(() => s.mudharabahSim({ modal: 1_000_000, nisbahInvestorPersen: 101, laba: 100 }), /Nisbah investor harus angka 1-100/);
  assert.throws(() => s.mudharabahSim({ modal: 0, nisbahInvestorPersen: 50, laba: 100 }), /Modal/);
});

test('#503 zakatTani: nisab 653 kg, nisbah 5%/10%', () => {
  const hujan = s.zakatTani({ jenis: 'padi', hasilPanenKg: 1000, irigasi: 'hujan' });
  assert.equal(hujan.wajib, true);
  assert.equal(hujan.nisbahPersen, 5);
  assert.equal(hujan.zakatKg, 50);
  const biaya = s.zakatTani({ jenis: 'jagung', hasilPanenKg: 1000, irigasi: 'biaya' });
  assert.equal(biaya.nisbahPersen, 10);
  assert.equal(biaya.zakatKg, 100);
  const belum = s.zakatTani({ jenis: 'lainnya', hasilPanenKg: 600, irigasi: 'hujan' });
  assert.equal(belum.wajib, false);
  assert.equal(belum.zakatKg, 0);
  assert.equal(belum.nisabKg, 653);
  assert.match(hujan.disclaimer, /BAZNAS/);
  assert.throws(() => s.zakatTani({ jenis: 'kopi', hasilPanenKg: 100, irigasi: 'hujan' }), /Jenis tanaman harus/);
  assert.throws(() => s.zakatTani({ jenis: 'padi', hasilPanenKg: 100, irigasi: 'sumur' }), /Jenis irigasi/);
});

test('#503 zakatTernak: slab kambing/sapi/unta', () => {
  assert.equal(s.zakatTernak({ jenis: 'kambing', jumlah: 39 }).wajib, false);
  assert.equal(s.zakatTernak({ jenis: 'kambing', jumlah: 40 }).jumlahZakat, 1);
  assert.equal(s.zakatTernak({ jenis: 'kambing', jumlah: 120 }).jumlahZakat, 1);
  assert.equal(s.zakatTernak({ jenis: 'kambing', jumlah: 121 }).jumlahZakat, 2);
  assert.equal(s.zakatTernak({ jenis: 'kambing', jumlah: 201 }).jumlahZakat, 3);
  assert.equal(s.zakatTernak({ jenis: 'kambing', jumlah: 400 }).jumlahZakat, 4);

  const s30 = s.zakatTernak({ jenis: 'sapi', jumlah: 30 });
  assert.equal(s30.wajib, true);
  assert.equal(s30.jumlahZakat, 1);
  assert.match(s30.jenisZakat, /tabi'/);
  assert.match(s.zakatTernak({ jenis: 'sapi', jumlah: 40 }).jenisZakat, /baqarah/);
  assert.equal(s.zakatTernak({ jenis: 'sapi', jumlah: 60 }).jumlahZakat, 2);
  const s70 = s.zakatTernak({ jenis: 'sapi', jumlah: 70 });
  assert.equal(s70.jumlahZakat, 2);
  assert.match(s70.jenisZakat, /baqarah/);
  assert.match(s70.jenisZakat, /tabi'/);

  const u5 = s.zakatTernak({ jenis: 'unta', jumlah: 5 });
  assert.equal(u5.wajib, true);
  assert.match(u5.jenisZakat, /kambing/);
  assert.equal(s.zakatTernak({ jenis: 'unta', jumlah: 25 }).jumlahZakat, 1);
  assert.equal(s.zakatTernak({ jenis: 'unta', jumlah: 3 }).wajib, false);
  assert.throws(() => s.zakatTernak({ jenis: 'ayam', jumlah: 10 }), /Jenis ternak harus/);
});

test('#505 wasiatCek: batas 1/3 harta & peringatan', () => {
  const aman = s.wasiatCek({ harta: 90_000_000, wasiatRupiah: 30_000_000 });
  assert.equal(aman.aman, true);
  assert.equal(aman.batasSepertiga, 30_000_000);
  assert.equal(aman.sisaAhliWaris, 60_000_000);
  assert.equal(aman.kelebihan, 0);

  const lebih = s.wasiatCek({ harta: 60_000_000, wasiatRupiah: 30_000_000 });
  assert.equal(lebih.aman, false);
  assert.equal(lebih.batasSepertiga, 20_000_000);
  assert.equal(lebih.kelebihan, 10_000_000);
  assert.match(lebih.teks, /MELEBIHI 1\/3/);
  assert.match(lebih.saran, /izin/i);
  assert.match(aman.disclaimer, /konsultasi ustadz\/ahli waris/);
  assert.match(aman.disclaimer, /BAZNAS/);
  assert.throws(() => s.wasiatCek({ harta: 0, wasiatRupiah: 100 }), /Total harta/);
  assert.throws(() => s.wasiatCek({ harta: 1_000_000, wasiatRupiah: 2_000_000 }), /tidak boleh melebihi total harta/);
});

test('#506 qurbanKalk: total, patungan 7 orang, rekomendasi jadwal', () => {
  const r = s.qurbanKalk({ tahun: 2026, jumlahKambing: 1, jumlahSapi: 1 });
  assert.equal(r.total, 26_800_000);
  assert.equal(r.perOrangPatunganSapi, 3_428_572);
  assert.match(r.teks, /Total biaya : Rp 26\.800\.000/);
  assert.match(r.teks, /Dzulhijjah/);
  assert.match(r.teks, /Rp 3\.428\.572\/orang/);

  const kambingOnly = s.qurbanKalk({ jumlahKambing: 2 });
  assert.equal(kambingOnly.total, 5_600_000);
  assert.equal(kambingOnly.perOrangPatunganSapi, 0);
  assert.throws(() => s.qurbanKalk({}), /minimal 1/);
  assert.throws(() => s.qurbanKalk({ jumlahSapi: 1, patunganOrangSapi: 0 }), /Jumlah orang patungan/);
});

test('#509 ribaChecklist: checklist, langkah utang, disclaimer', () => {
  const t = s.ribaChecklist();
  assert.match(t, /\*Checklist Bebas Riba\*/);
  assert.match(t, /\*Langkah Menyelesaikan Utang Berbunga\*/);
  assert.match(t, /◉ 1\. Kartu kredit/);
  assert.match(t, /[Pp]aylater/);
  assert.match(t, /avalanche/);
  assert.match(t, /bukan fatwa/i);
});

test('#510 pendidikanTabung: proyeksi inflasi & anuitas sederhana', () => {
  const r = s.pendidikanTabung({ usiaAnak: 10, usiaKuliah: 18, biayaTahunanSekarang: 10_000_000 });
  assert.equal(r.jedaTahun, 8);
  assert.equal(r.biayaTahunPertama, 18_509_302);
  const faktor = (Math.pow(1 + 0.05 / 12, 96) - 1) / (0.05 / 12);
  assert.equal(r.tabunganPerBulan, Math.ceil(18_509_302 / faktor));
  assert.ok(r.tabunganPerBulan > 100_000 && r.tabunganPerBulan < 200_000);
  assert.equal(r.totalSetoran, r.tabunganPerBulan * 96);

  const tanpaImbal = s.pendidikanTabung({ usiaAnak: 17, usiaKuliah: 18, biayaTahunanSekarang: 12_000_000, inflasiPendidikan: 0, imbalHasil: 0 });
  assert.equal(tanpaImbal.biayaTahunPertama, 12_000_000);
  assert.equal(tanpaImbal.tabunganPerBulan, 1_000_000);
  assert.throws(() => s.pendidikanTabung({ usiaAnak: 18, usiaKuliah: 18, biayaTahunanSekarang: 1_000_000 }), /lebih kecil/);
  assert.throws(() => s.pendidikanTabung({ usiaAnak: 5, biayaTahunanSekarang: 0 }), /Biaya tahunan/);
});

test('#511 nafkahKalk: normalisasi 100% & alokasi rupiah', () => {
  const r = s.nafkahKalk({ penghasilan: 5_000_000, komponen: [
    { nama: 'Kebutuhan pokok', persen: 40 },
    { nama: 'Keinginan', persen: 30 },
    { nama: 'Tabungan', persen: 30 },
  ] });
  assert.equal(r.totalPersen, 100);
  assert.deepEqual(r.komponen.map((k) => k.alokasi), [2_000_000, 1_500_000, 1_500_000]);
  assert.match(r.teks, /Kebutuhan pokok : Rp 2\.000\.000 \(40%\)/);
  assert.match(r.teks, /50\/30\/20/);

  const n100 = s.nafkahKalk({ penghasilan: 4_000_000, komponen: [{ nama: 'A', persen: 50 }, { nama: 'B', persen: 25 }] });
  assert.equal(n100.komponen[0].persenNormal, 66.7);
  assert.equal(n100.komponen[1].persenNormal, 33.3);
  assert.equal(n100.komponen[0].alokasi + n100.komponen[1].alokasi, 4_000_000);
  assert.throws(() => s.nafkahKalk({ penghasilan: 1_000_000, komponen: [] }), /Komponen nafkah wajib/);
  assert.throws(() => s.nafkahKalk({ penghasilan: 1_000_000, komponen: [{ nama: '', persen: 100 }] }), /Nama komponen/);
});

test('#514 biayaSekolah: rentang per jenjang & wilayah ibu kota', () => {
  const r = s.biayaSekolah({ jenjang: 'sd', jenis: 'negeri' });
  assert.equal(r.rentang.min, 500_000);
  assert.equal(r.rentang.max, 2_000_000);
  assert.match(r.teks, /Estimasi Biaya Sekolah SD \(negeri\)/);

  const ibu = s.biayaSekolah({ jenjang: 'sd', jenis: 'negeri', kota: 'ibu_kota' });
  assert.equal(ibu.rentang.min, 750_000);
  assert.equal(ibu.rentang.max, 4_000_000);

  const sma = s.biayaSekolah({ jenjang: 'sma-swasta' });
  assert.equal(sma.jenjang, 'sma');
  assert.equal(sma.jenis, 'swasta');
  assert.equal(sma.rentang.min, 6_000_000);
  assert.match(sma.disclaimer, /estimasi/i);
  assert.throws(() => s.biayaSekolah({ jenjang: 's1' }), /Jenjang harus/);
  assert.throws(() => s.biayaSekolah({ jenjang: 'sd', jenis: 'campuran' }), /Jenis sekolah harus/);
});

// ── Persisten ──────────────────────────────────────────────────────────────

test('#504 zakatCatat/Rekap/Hapus: persisten per userId, batas 300', () => {
  const e1 = s.zakatCatat(USER, { jenis: 'zakat', jumlahRupiah: 1_000_000, catatan: 'zakat penghasilan' });
  const e2 = s.zakatCatat(USER, { jenis: 'sedekah', jumlahRupiah: 200_000, tanggal: '2025-12-31' });
  s.zakatCatat(USER, { jenis: 'fitrah', jumlahRupiah: 500_000 });
  assert.match(e1.id, /^zk-/);
  assert.equal(e1.jenis, 'zakat');

  const th = Number(e1.tanggal.slice(0, 4));
  const r = s.zakatRekap(USER);
  assert.equal(r.tahun, th);
  assert.equal(r.perJenis.zakat, 1_000_000);
  assert.equal(r.perJenis.fitrah, 500_000);
  assert.equal(r.perJenis.sedekah, 0);
  assert.equal(r.total, 1_500_000);
  assert.equal(r.jumlahEntri, 2);
  assert.equal(r.totalSemuaWaktu, 1_700_000);

  const r25 = s.zakatRekap(USER, 2025);
  assert.equal(r25.total, 200_000);
  assert.equal(r25.perJenis.sedekah, 200_000);
  assert.match(s.formatZakatRekap(r), /\*Zakat & Sedekah/);
  assert.match(s.formatZakatRekap(r), /Rp 1\.500\.000/);

  assert.throws(() => s.zakatCatat(USER, { jenis: 'ngasal', jumlahRupiah: 100 }), /Jenis catatan harus/);
  assert.throws(() => s.zakatCatat(USER, { jenis: 'zakat', jumlahRupiah: -5 }), /Jumlah rupiah harus angka/);
  assert.throws(() => s.zakatCatat(USER, { jenis: 'zakat', jumlahRupiah: 100, tanggal: '31-12-2025' }), /Tanggal wajib/);

  for (let i = 0; i < 300; i++) s.zakatCatat('user-max', { jenis: 'sedekah', jumlahRupiah: 1000 });
  assert.throws(() => s.zakatCatat('user-max', { jenis: 'sedekah', jumlahRupiah: 1000 }), /maks 300/);

  assert.equal(s.zakatHapus(USER, e2.id).id, e2.id);
  assert.equal(s.zakatRekap(USER, 2025).total, 0);
  assert.throws(() => s.zakatHapus(USER, 'zk-tidakada'), /tidak ditemukan/);

  s.zakatCatat(USER2, { jenis: 'fidyah', jumlahRupiah: 300_000 });
  assert.equal(s.zakatRekap(USER).perJenis.fidyah, 0);
});

test('#507 sedekahTarget/Catat/Progres/Hapus: target bulanan', () => {
  const t = s.sedekahTarget(USER, 300_000);
  assert.equal(t.target, 300_000);

  const e = s.sedekahCatat(USER, 100_000, 'jariyah');
  assert.equal(e.jenis, 'jariyah');
  assert.match(e.id, /^sd-/);
  s.sedekahCatat(USER, 250_000);

  const p = s.sedekahProgres(USER);
  assert.equal(p.target, 300_000);
  assert.equal(p.total, 350_000);
  assert.ok(p.persen >= 100);
  assert.equal(p.tercapai, true);
  assert.equal(p.sisa, 0);
  assert.ok(p.sisaHari >= 0 && p.sisaHari <= 30);
  assert.match(s.formatSedekahProgres(p), /\*Sedekah/);
  assert.match(s.formatSedekahProgres(p), /Rp 350\.000/);

  const kosong = s.sedekahProgres(USER2);
  assert.equal(kosong.total, 0);
  assert.equal(kosong.persen, 0);
  assert.match(s.formatSedekahProgres(kosong), /Belum ada target/);

  const d = s.sedekahCatat(USER, 25_000, 'darurat');
  assert.equal(s.sedekahHapus(USER, d.id).id, d.id);
  assert.throws(() => s.sedekahHapus(USER, 'sd-nix'), /tidak ditemukan/);
  assert.throws(() => s.sedekahCatat(USER, 1000, 'ngasal'), /Jenis sedekah harus/);
  assert.throws(() => s.sedekahTarget(USER, 0), /Target bulanan harus angka/);
});

test('#508 investSyariahTambah/Rekap/Hapus: rekap per instrumen', () => {
  const a = s.investSyariahTambah(USER, { instrumen: 'sbn', nominal: 10_000_000, tanggal: '2026-01-10' });
  const b = s.investSyariahTambah(USER, { instrumen: 'emas', nominal: 2_500_000 });
  assert.match(a.id, /^iv-/);

  s.investSyariahTambah(USER, { instrumen: 'reksadana', nominal: 1_000_000 });
  s.investSyariahTambah(USER, { instrumen: 'sahamsyariah', nominal: 500_000 });
  const r = s.investSyariahRekap(USER);
  assert.equal(r.perInstrumen.sbn, 10_000_000);
  assert.equal(r.perInstrumen.emas, 2_500_000);
  assert.equal(r.perInstrumen.reksadana, 1_000_000);
  assert.equal(r.perInstrumen.sahamsyariah, 500_000);
  assert.equal(r.total, 14_000_000);
  assert.equal(r.jumlahEntri, 4);
  assert.match(s.formatInvestRekap(r), /\*Investasi Syariah\*/);
  assert.match(s.formatInvestRekap(r), /SBN Syariah : Rp 10\.000\.000/);

  assert.throws(() => s.investSyariahTambah(USER, { instrumen: 'bitcoin', nominal: 1000 }), /Instrumen harus/);
  assert.throws(() => s.investSyariahTambah(USER, { instrumen: 'emas', nominal: 0 }), /Nominal harus angka/);
  assert.throws(() => s.investSyariahTambah(USER, { instrumen: 'emas', nominal: 1000, tanggal: '2026-13-01' }), /Tanggal wajib/);

  assert.equal(s.investSyariahHapus(USER, b.id).id, b.id);
  assert.equal(s.investSyariahRekap(USER).total, 11_500_000);
  assert.throws(() => s.investSyariahHapus(USER, 'iv-nix'), /tidak ditemukan/);
});

test('#512 arisan: buat, peserta, putaran tanpa menang 2x, status', () => {
  const a = s.arisanBuat(GRUP, { nama: 'Arisan Keluarga', jumlahAnggota: 3, iuranRupiah: 100_000 });
  assert.equal(a.pot, 300_000);
  assert.equal(a.periodeBulan, 1);

  s.arisanPeserta(GRUP, 'Bunda');
  s.arisanPeserta(GRUP, 'Ayak');
  s.arisanPeserta(GRUP, 'Adik');
  assert.throws(() => s.arisanPeserta(GRUP, 'Bunda'), /sudah terdaftar/);
  assert.throws(() => s.arisanPeserta(GRUP, 'OrangKeempat'), /Peserta penuh/);

  const st0 = s.arisanStatus(GRUP);
  assert.equal(st0.pot, 300_000);
  assert.equal(st0.sisaPeriode, 3);

  const w1 = s.arisanPutar(GRUP, 'bunda');
  assert.equal(w1.nama, 'Bunda');
  assert.equal(w1.periode, 1);
  assert.throws(() => s.arisanPutar(GRUP, 'Bunda'), /sudah menang pada periode 1/);
  assert.throws(() => s.arisanPutar(GRUP, 'BukanAnggota'), /bukan peserta/);

  const st1 = s.arisanStatus(GRUP);
  assert.deepEqual(st1.sudahMenang, ['Bunda']);
  assert.equal(st1.belumMenang.length, 2);
  assert.match(s.formatArisanStatus(st1), /\*Arisan Arisan Keluarga\*/);
  assert.match(s.formatArisanStatus(st1), /Pot penuh : Rp 300\.000/);

  s.arisanPutar(GRUP, 'Ayak');
  s.arisanPutar(GRUP, 'Adik');
  assert.throws(() => s.arisanPutar(GRUP, 'Ayak'), /Semua anggota sudah menang/);
  assert.equal(s.arisanStatus(GRUP).sisaPeriode, 0);

  assert.throws(() => s.arisanBuat(GRUP, { nama: 'Arisan 2', jumlahAnggota: 3, iuranRupiah: 50_000 }), /Sudah ada arisan aktif/);
  assert.equal(s.arisanTutup(GRUP), true);
  assert.equal(s.arisanTutup(GRUP), false);
  assert.throws(() => s.arisanStatus(GRUP), /Belum ada arisan/);
});

test('#513 titipanCatat/Saldo/Hapus: saldo masuk-keluar per orang', () => {
  const a = s.titipanCatat(GRUP2, { nama: 'Kakak', keterangan: 'titip angsuran', rupiah: 500_000, arah: 'masuk' });
  const b = s.titipanCatat(GRUP2, { nama: 'kakak', keterangan: 'ambil buat listrik', rupiah: 150_000, arah: 'keluar' });
  s.titipanCatat(GRUP2, { nama: 'Adik', keterangan: 'titip THR', rupiah: 1_000_000, arah: 'masuk' });
  assert.match(a.id, /^tp-/);

  const semua = s.titipanSaldo(GRUP2);
  assert.equal(semua.total, 1_350_000);
  assert.equal(semua.jumlahEntri, 3);
  assert.equal(semua.perOrang.length, 2);
  const kk = semua.perOrang.find((o) => o.nama === 'Kakak');
  assert.equal(kk.masuk, 500_000);
  assert.equal(kk.keluar, 150_000);
  assert.equal(kk.saldo, 350_000);
  assert.match(s.formatTitipanSaldo(semua), /\*Titipan Uang\*/);
  assert.match(s.formatTitipanSaldo(semua), /Total semua : Rp 1\.350\.000/);

  const satu = s.titipanSaldo(GRUP2, 'KAKAK');
  assert.equal(satu.total, 350_000);
  assert.equal(satu.perOrang.length, 1);
  assert.throws(() => s.titipanSaldo(GRUP2, 'alien'), /Tidak ada catatan titipan/);

  const kosong = s.titipanSaldo('628000@g.us');
  assert.equal(kosong.total, 0);
  assert.match(s.formatTitipanSaldo(kosong), /Belum ada catatan titipan/);

  assert.throws(() => s.titipanCatat(GRUP2, { nama: 'X', rupiah: 100, arah: 'nyangkut' }), /Arah catatan harus/);
  assert.throws(() => s.titipanCatat(GRUP2, { nama: '', rupiah: 100, arah: 'masuk' }), /Nama pemilik uang/);
  assert.throws(() => s.titipanCatat(GRUP2, { nama: 'X', rupiah: 0, arah: 'masuk' }), /Nominal harus angka/);

  assert.equal(s.titipanHapus(GRUP2, b.id).id, b.id);
  assert.equal(s.titipanSaldo(GRUP2).total, 1_500_000);
  assert.throws(() => s.titipanHapus(GRUP2, 'tp-nix'), /tidak ditemukan/);
});
