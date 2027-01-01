// Test fitur event & kegiatan komunitas: RSVP, polling jadwal, pengingat
// berulang, daftar tamu, undangan teks, bagi kelompok, undian, kas komunitas,
// pinjam barang, dan pertumbuhan member bulanan.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { importWithTestData } from '../helper.js';

const { event } = await importWithTestData(['src/lib/event.js']);

const G_RSVP = '1203630evrsvp@g.us';
const G_POLL = '1203630evpoll@g.us';
const G_ULANG = '1203630evulang@g.us';
const G_TAMU = '1203630evtamu@g.us';
const G_BAGI = '1203630evbagi@g.us';
const G_KAS = '1203630evkas@g.us';
const G_KAS2 = '1203630evkas2@g.us';
const G_BARANG = '1203630evbarang@g.us';
const G_PERT = '1203630evpert@g.us';
const G_PERT2 = '1203630evpert2@g.us';
const G_LAIN = '1203630evlain@g.us';

// 2026-01-01 00:00 UTC = Kamis 1 Januari 2026, 07:00 WIB.
const TS_KAMIS = Date.UTC(2026, 0, 1);
const DAY = 86_400_000;

test('rsvp: siklus buat → set/ganti → rekap → tutup arsip', () => {
  assert.throws(() => event.rsvpBuat(G_RSVP, { nama: '', tanggal: '2026-02-01' }), /Nama event/);
  assert.throws(() => event.rsvpBuat(G_RSVP, { nama: 'Kas', tanggal: '2026-02-31' }), /YYYY-MM-DD/);
  assert.throws(() => event.rsvpBuat(G_RSVP, { nama: 'Kas', tanggal: '31-02-2026' }), /YYYY-MM-DD/);

  const ev = event.rsvpBuat(G_RSVP, { nama: 'Malam Tahun Baru', tanggal: '2026-12-31', tempat: 'Aula RW 5' });
  assert.match(ev.id, /^ev-/);
  assert.equal(ev.status, 'aktif');
  assert.throws(() => event.rsvpBuat(G_RSVP, { nama: 'Lagi', tanggal: '2026-12-31' }), /Masih ada event aktif/);
  assert.throws(() => event.rsvpSet(G_RSVP, '628111', 'mungkin'), /Status RSVP/);
  assert.throws(() => event.rsvpSet(G_LAIN, '628111', 'hadir'), /Belum ada event aktif/);

  event.rsvpSet(G_RSVP, '628111', 'hadir');
  const ganti = event.rsvpSet(G_RSVP, '628111', 'ragu'); // ganti status
  assert.equal(ganti.status, 'ragu');
  assert.equal(ganti.total, 1);
  event.rsvpSet(G_RSVP, '628222', 'hadir');
  event.rsvpSet(G_RSVP, '628333', 'tidak');

  const rekap = event.rsvpRekap(G_RSVP);
  assert.equal(rekap.nama, 'Malam Tahun Baru');
  assert.deepEqual(rekap.hadir, ['628222']);
  assert.deepEqual(rekap.ragu, ['628111']);
  assert.deepEqual(rekap.tidak, ['628333']);
  assert.equal(rekap.total, 3);
  assert.equal(rekap.aktif, true);

  const arsip = event.rsvpTutup(G_RSVP);
  assert.equal(arsip.status, 'tutup');
  assert.match(arsip.ditutup, /^\d{4}-\d{2}-\d{2}$/);
  assert.throws(() => event.rsvpTutup(G_RSVP), /Tidak ada event aktif/);

  // Rekap tanpa event aktif jatuh ke arsip terakhir.
  const rekapArsip = event.rsvpRekap(G_RSVP);
  assert.equal(rekapArsip.aktif, false);
  assert.deepEqual(rekapArsip.hadir, ['628222']);

  // Setelah tutup, buat lagi boleh dengan id baru.
  const ev2 = event.rsvpBuat(G_RSVP, { nama: 'Kerja Bakti', tanggal: '2027-01-10' });
  assert.notEqual(ev2.id, ev.id);
});

test('rsvp: rekap grup tanpa event melempar error Indonesia', () => {
  assert.throws(() => event.rsvpRekap(G_LAIN), /Belum ada event/);
});

test('polling: siklus buat → pilih/ganti → rekap pemenang → tutup', () => {
  assert.throws(() => event.pollingBuat(G_POLL, { judul: 'Jadwal', opsi: ['sabtu'] }), /2-8 opsi/);
  assert.throws(() => event.pollingBuat(G_POLL, { judul: 'Jadwal', opsi: ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i'] }), /2-8 opsi/);

  const poll = event.pollingBuat(G_POLL, { judul: 'Jadwal Kumpul', opsi: ['Sabtu pagi', 'Sabtu malam', 'Minggu pagi'] });
  assert.match(poll.id, /^pl-/);
  assert.equal(poll.opsi.length, 3);
  assert.throws(() => event.pollingBuat(G_POLL, { judul: 'Lagi', opsi: ['a', 'b'] }), /Masih ada polling aktif/);
  assert.throws(() => event.pollingPilih(G_POLL, '628111', 4), /1-3/);
  assert.throws(() => event.pollingPilih(G_POLL, '628111', 0), /1-3/);

  const p1 = event.pollingPilih(G_POLL, '628111', 2);
  assert.equal(p1.pilihan, 'Sabtu malam');
  assert.equal(p1.ganti, false);
  const p2 = event.pollingPilih(G_POLL, '628111', 1); // ganti pilihan
  assert.equal(p2.pilihan, 'Sabtu pagi');
  assert.equal(p2.ganti, true);
  event.pollingPilih(G_POLL, '628222', 1);

  const rekap = event.pollingRekap(G_POLL);
  assert.equal(rekap.totalPemilih, 2);
  assert.equal(rekap.perOpsi[0].jumlah, 2);
  assert.equal(rekap.perOpsi[1].jumlah, 0);
  assert.deepEqual(rekap.pemenang, ['Sabtu pagi']);

  const arsip = event.pollingTutup(G_POLL);
  assert.equal(arsip.status, 'tutup');
  assert.throws(() => event.pollingTutup(G_POLL), /Tidak ada polling aktif/);
  const rekapArsip = event.pollingRekap(G_POLL);
  assert.equal(rekapArsip.aktif, false);
  assert.deepEqual(rekapArsip.pemenang, ['Sabtu pagi']);
  assert.doesNotThrow(() => event.pollingBuat(G_POLL, { judul: 'Ronde 2', opsi: ['senin', 'selasa'] }));
});

test('ulang: mingguan berikutnya (now injeksi) + maks 10 + hapus', () => {
  const u = event.ulangSet(G_ULANG, { nama: 'Rapat Pekanan', pola: 'mingguan', jam: '19:00', hari: 3 });
  assert.match(u.id, /^ul-/);
  assert.equal(u.hari, 3);
  assert.throws(() => event.ulangSet(G_ULANG, { nama: 'X', pola: 'tahunan', jam: '08:00' }), /harian, mingguan, bulanan/);
  assert.throws(() => event.ulangSet(G_ULANG, { nama: 'X', pola: 'mingguan', jam: '25:00', hari: 1 }), /HH:mm/);
  assert.throws(() => event.ulangSet(G_ULANG, { nama: 'X', pola: 'mingguan', jam: '08:00', hari: 8 }), /1-7/);
  assert.throws(() => event.ulangSet(G_ULANG, { nama: 'Y', pola: 'bulanan', jam: '08:00' }), /1-28/);

  // now: Kamis 1 Jan 2026 07:00 WIB → rabu berikutnya 19:00 WIB = 7 Jan 12:00 UTC.
  assert.equal(event.ulangBerikutnya(G_ULANG, 'Rapat Pekanan', TS_KAMIS), Date.UTC(2026, 0, 7, 12, 0));
  assert.equal(event.ulangBerikutnya(G_ULANG, u.id, TS_KAMIS), Date.UTC(2026, 0, 7, 12, 0));
  assert.equal(event.ulangBerikutnya(G_ULANG, 'tidak ada', TS_KAMIS), null);

  // Harian: jam sudah lewat → besok; belum lewat → hari ini.
  event.ulangSet(G_ULANG, { nama: 'Absen Pagi', pola: 'harian', jam: '05:00' });
  assert.equal(event.ulangBerikutnya(G_ULANG, 'Absen Pagi', TS_KAMIS), Date.UTC(2026, 0, 1, 22, 0));
  event.ulangSet(G_ULANG, { nama: 'Roll Call', pola: 'harian', jam: '08:00' });
  assert.equal(event.ulangBerikutnya(G_ULANG, 'Roll Call', TS_KAMIS), Date.UTC(2026, 0, 1, 1, 0));

  // Bulanan: tgl 15 jam 10:00 WIB → 15 Jan 03:00 UTC.
  event.ulangSet(G_ULANG, { nama: 'Arisan', pola: 'bulanan', jam: '10:00', tgl: 15 });
  assert.equal(event.ulangBerikutnya(G_ULANG, 'Arisan', TS_KAMIS), Date.UTC(2026, 0, 15, 3, 0));
  // Lewat jam 10:00 WIB tgl 15 → bulan berikutnya.
  assert.equal(
    event.ulangBerikutnya(G_ULANG, 'Arisan', Date.UTC(2026, 0, 15, 4, 0)),
    Date.UTC(2026, 1, 15, 3, 0),
  );

  for (let i = 1; i <= 6; i++) event.ulangSet(G_ULANG, { nama: `Extra ${i}`, pola: 'harian', jam: '06:00' });
  assert.equal(event.ulangList(G_ULANG).length, 10);
  assert.throws(() => event.ulangSet(G_ULANG, { nama: 'Ke-11', pola: 'harian', jam: '06:00' }), /Maksimal 10/);

  // Nama sama = update, tidak menambah slot.
  const upd = event.ulangSet(G_ULANG, { nama: 'arisan', pola: 'bulanan', jam: '11:00', tgl: 20 });
  assert.equal(upd.id, event.ulangList(G_ULANG).find((x) => x.nama.toLowerCase() === 'arisan').id);
  assert.equal(event.ulangList(G_ULANG).length, 10);

  const h = event.ulangHapus(G_ULANG, 'Absen Pagi');
  assert.equal(h.nama, 'Absen Pagi');
  assert.equal(event.ulangList(G_ULANG).length, 9);
  assert.throws(() => event.ulangHapus(G_ULANG, 'Absen Pagi'), /tidak ditemukan/);
  assert.match(event.formatUlangList(event.ulangList(G_ULANG)), /tiap rabu pukul 19:00 WIB/);
});

test('tamu: siklus add/rsvp/rekap kategori/cari', () => {
  event.tamuAdd(G_TAMU, { nama: 'Rina', kategori: 'keluarga', undangan: 'kirim' });
  event.tamuAdd(G_TAMU, { nama: 'Budi', kategori: 'kerja', undangan: 'datang' });
  event.tamuAdd(G_TAMU, { nama: 'Sari', kategori: 'tetangga' });
  event.tamuAdd(G_TAMU, { nama: 'Tono', kategori: 'teman' });
  assert.throws(() => event.tamuAdd(G_TAMU, { nama: 'X', kategori: 'musuh' }), /Kategori harus/);
  assert.throws(() => event.tamuAdd(G_TAMU, { nama: 'X', undangan: 'mungkin' }), /kirim.*datang/);
  assert.throws(() => event.tamuRsvp(G_TAMU, 'X', 'mungkin'), /hadir.*tidak/);
  assert.throws(() => event.tamuRsvp(G_TAMU, 'Tidak Ada', 'hadir'), /tidak ada di daftar/);

  // Nama sama = update kategori, rsvp via tamuRsvp.
  const upd = event.tamuAdd(G_TAMU, { nama: 'budi', kategori: 'tetangga' });
  assert.equal(upd.kategori, 'tetangga');
  assert.equal(upd.undangan, 'datang');
  const rsvp = event.tamuRsvp(G_TAMU, 'rina', 'hadir');
  assert.equal(rsvp.rsvp, 'hadir');
  event.tamuRsvp(G_TAMU, 'Tono', 'tidak');

  const rekap = event.tamuRekap(G_TAMU);
  assert.equal(rekap.total.semua, 4);
  assert.equal(rekap.total.hadir, 1);
  assert.equal(rekap.total.tidak, 1);
  assert.equal(rekap.total.belum, 2);
  assert.equal(rekap.total.undangan, 2);
  const keluarga = rekap.perKategori.find((k) => k.kategori === 'keluarga');
  assert.deepEqual(keluarga, { kategori: 'keluarga', total: 1, hadir: 1, tidak: 0, belum: 0 });
  const tetangga = rekap.perKategori.find((k) => k.kategori === 'tetangga');
  assert.deepEqual(tetangga, { kategori: 'tetangga', total: 2, hadir: 0, tidak: 0, belum: 2 });
  const teman = rekap.perKategori.find((k) => k.kategori === 'teman');
  assert.deepEqual(teman, { kategori: 'teman', total: 1, hadir: 0, tidak: 1, belum: 0 });
  assert.equal(rekap.perKategori.find((k) => k.kategori === 'kerja'), undefined);

  assert.equal(event.tamuCari(G_TAMU, 'rin').length, 1);
  assert.equal(event.tamuCari(G_TAMU, 'tetangga').length, 2);
  assert.throws(() => event.tamuCari(G_TAMU, '   '), /Kata kunci/);
  assert.equal(event.tamuCari(G_LAIN, 'rina').length, 0);
});

test('undanganTeks: 3 jenis pembuka beda + validasi wajib', () => {
  const base = {
    nama1: 'Rina', tanggal: '2027-01-09', waktu: '09:00',
    tempat: 'Masjid Al-Ikhlas', penyelenggara: 'Keluarga Besar RW 5',
  };
  const nikah = event.undanganTeks({ ...base, jenis: 'pernikahan', nama2: 'Budi' });
  assert.match(nikah, /rahmat dan ridha Allah SWT.*pernikahan/);
  assert.match(nikah, /◉ Nama : Rina & Budi/);
  assert.match(nikah, /sabtu, 2027-01-09/);
  const khitan = event.undanganTeks({ ...base, jenis: 'khitan', nama1: 'Ali' });
  assert.match(khitan, /penuh rasa syukur.*khitan/);
  assert.doesNotMatch(khitan, / & /);
  const rapat = event.undanganTeks({ ...base, jenis: 'rapat', nama1: 'Bendahara' });
  assert.match(rapat, /Dengan hormat.*rapat/);
  const syukuran = event.undanganTeks({ ...base, jenis: 'syukuran' });
  assert.match(syukuran, /Alhamdulillah.*syukuran/);
  // Pembuka ketiga jenis benar-benar berbeda.
  const buka = (t) => t.split('\n')[2];
  assert.notEqual(buka(nikah), buka(khitan));
  assert.notEqual(buka(nikah), buka(rapat));

  assert.throws(() => event.undanganTeks({ ...base, jenis: 'ulang tahun' }), /Jenis undangan/);
  assert.throws(() => event.undanganTeks({ jenis: 'rapat', tanggal: '2027-01-09' }), /Nama1/);
  assert.throws(() => event.undanganTeks({ ...base, jenis: 'rapat', waktu: '9 kali' }), /HH:mm/);
  assert.throws(() => event.undanganTeks({ ...base, jenis: 'rapat', tempat: '' }), /Tempat/);
  assert.throws(() => event.undanganTeks({ ...base, jenis: 'rapat', penyelenggara: ' ' }), /Penyelenggara/);
  assert.throws(() => event.undanganTeks({ ...base, jenis: 'rapat', tanggal: '2027-02-30' }), /YYYY-MM-DD/);
});

test('bagiKelompok: merata 5 orang 2 kelompok (3+2) + rand stub + peserta kurang', () => {
  const r = event.bagiKelompok(['Andi', 'Budi', 'Citra', 'Dewi', 'Eko'], 2);
  assert.equal(r.jumlah, 2);
  assert.deepEqual(r.kelompok.map((k) => k.length).sort(), [2, 3]);
  assert.deepEqual([...r.kelompok[0], ...r.kelompok[1]].sort(), ['Andi', 'Budi', 'Citra', 'Dewi', 'Eko']);

  const stub = event.bagiKelompok(['a', 'b', 'c', 'd', 'e'], 2, { rand: () => 0 });
  assert.deepEqual(stub.kelompok, [['b', 'd', 'a'], ['c', 'e']]); // deterministik

  assert.throws(() => event.bagiKelompok(['a', 'b'], 3), /tidak boleh lebih sedikit/);
  assert.throws(() => event.bagiKelompok(['a', 'b'], 1), /2-10/);
  assert.throws(() => event.bagiKelompok(['a', 'b'], 11), /2-10/);
  assert.throws(() => event.bagiKelompok('bukan array', 2), /array nama/);
  assert.throws(() => event.bagiKelompok(['', '  '], 2), /Daftar peserta/);
  assert.match(event.formatBagiKelompok(r), /Kelompok 1 \(3\)/);
  assert.equal(event.formatBagiKelompok(null), '');
});

test('undian: tanpa dobel + pemenang ≤ peserta + rand stub', () => {
  const peserta = ['A', 'B', 'C', 'D', 'E', 'F'];
  const r = event.undian(peserta, 3);
  assert.equal(r.pemenang.length, 3);
  assert.equal(new Set(r.pemenang).size, 3);
  assert.equal(r.peserta.length, 6);
  r.pemenang.forEach((p) => assert.ok(peserta.includes(p)));

  // Rand stub → hasil deterministik, tetap subset peserta.
  const stub = event.undian(peserta, 2, { rand: () => 0 });
  assert.deepEqual(stub.pemenang, ['B', 'C']);

  assert.throws(() => event.undian(peserta, 0), /1-10/);
  assert.throws(() => event.undian(peserta, 11), /1-10/);
  assert.throws(() => event.undian(peserta, 7), /tidak boleh lebih banyak/);
  assert.throws(() => event.undian(['satu', 'satu', 'satu'], 2), /tidak boleh lebih banyak/); // dedupe → 1 peserta
  assert.match(event.formatUndian(r), /◉ 1\. \*[A-F]\*/);
});

test('kasKomunitas: catat → saldo → rekap rentang + validasi', () => {
  const m = event.kasKomunitasCatat(G_KAS, { jenis: 'masuk', jumlah: 200000, keterangan: 'Iuran bulanan' });
  assert.match(m.id, /^kk-/);
  assert.match(m.tanggal, /^\d{4}-\d{2}-\d{2}$/);
  const k = event.kasKomunitasCatat(G_KAS, { jenis: 'keluar', jumlah: 50000, keterangan: 'Snack rapat' });
  const d = event.kasKomunitasCatat(G_KAS, { jenis: 'masuk', jumlah: 100000, keterangan: 'Donasi' });

  const saldo = event.kasKomunitasSaldo(G_KAS);
  assert.equal(saldo.masuk, 300000);
  assert.equal(saldo.keluar, 50000);
  assert.equal(saldo.saldo, 250000);
  assert.equal(saldo.jumlahTransaksi, 3);

  const rekap = event.kasKomunitasRekap(G_KAS, { rentang: '7' });
  assert.equal(rekap.rentang, '7');
  assert.equal(rekap.totalMasuk, 300000);
  assert.equal(rekap.totalKeluar, 50000);
  assert.equal(rekap.saldo, 250000);
  assert.equal(rekap.transaksi.length, 3);
  assert.equal(rekap.transaksi[0].id, d.id); // terbaru dulu
  const semua = event.kasKomunitasRekap(G_KAS);
  assert.equal(semua.rentang, 'semua');
  assert.equal(event.kasKomunitasSaldo(G_KAS2).saldo, 0);

  assert.throws(() => event.kasKomunitasCatat(G_KAS, { jenis: 'hibah', jumlah: 1000, keterangan: 'x' }), /masuk.*keluar/);
  assert.throws(() => event.kasKomunitasCatat(G_KAS, { jenis: 'masuk', jumlah: 0, keterangan: 'x' }), /Jumlah kas/);
  assert.throws(() => event.kasKomunitasCatat(G_KAS, { jenis: 'masuk', jumlah: 1000, keterangan: '' }), /Keterangan/);
  assert.throws(() => event.kasKomunitasRekap(G_KAS, { rentang: '15' }), /Rentang/);
  assert.match(event.formatKasKomunitasSaldo(saldo), /Rp 250.000/);
  assert.match(event.formatKasKomunitasRekap(rekap), /7 hari terakhir/);
});

test('kasKomunitas: maks 300 transaksi per chat', () => {
  for (let i = 0; i < 300; i++) {
    event.kasKomunitasCatat(G_KAS2, { jenis: 'masuk', jumlah: 1000, keterangan: `Setor ${i}` });
  }
  assert.throws(() => event.kasKomunitasCatat(G_KAS2, { jenis: 'keluar', jumlah: 1000, keterangan: 'x' }), /penuh/);
});

test('barang: siklus add/pinjam/kembali/hapus + stok kurang error', () => {
  const b = event.barangAdd(G_BARANG, { nama: 'Tenda', jumlah: 10 });
  assert.equal(b.stok, 10);
  const tambah = event.barangAdd(G_BARANG, { nama: 'tenda', jumlah: 5 }); // item sama
  assert.equal(tambah.stok, 15);
  event.barangAdd(G_BARANG, { nama: 'Speaker', jumlah: 2 });

  assert.throws(() => event.barangAdd(G_BARANG, { nama: 'Kursi', jumlah: 0 }), /Jumlah barang/);
  assert.throws(() => event.barangPinjam(G_BARANG, 'Kursi', 1, 'Budi'), /belum terdaftar/);
  assert.throws(() => event.barangPinjam(G_BARANG, 'Tenda', 20, 'Budi'), /Stok Tenda tidak cukup \(tersedia 15, minta 20\)/);

  const pinjam = event.barangPinjam(G_BARANG, 'Tenda', 4, 'Budi');
  assert.equal(pinjam.stok, 11);
  assert.equal(pinjam.pinjaman.Budi, 4);
  event.barangPinjam(G_BARANG, 'Tenda', 2, 'Citra');

  const list = event.barangList(G_BARANG);
  const tenda = list.find((x) => x.nama === 'Tenda');
  assert.equal(tenda.tersedia, 9);
  assert.equal(tenda.dipinjam, 6);
  assert.equal(tenda.peminjam.length, 2);

  const kembali = event.barangKembali(G_BARANG, 'tenda', 3);
  assert.equal(kembali.stok, 12);
  assert.equal(kembali.pinjaman.Budi, 1);
  assert.throws(() => event.barangKembali(G_BARANG, 'Tenda', 10), /yang sedang keluar hanya 3/);
  assert.throws(() => event.barangHapus(G_BARANG, 'Tenda'), /Masih ada 3 Tenda di luar/);

  event.barangKembali(G_BARANG, 'Tenda', 3);
  const bersih = event.barangList(G_BARANG).find((x) => x.nama === 'Tenda');
  assert.equal(bersih.dipinjam, 0);
  assert.equal(bersih.tersedia, 15);
  assert.ok(event.barangHapus(G_BARANG, 'Tenda'));
  assert.throws(() => event.barangHapus(G_BARANG, 'Tenda'), /belum terdaftar/);
  assert.match(event.formatBarangList(event.barangList(G_BARANG)), /Speaker/);
  assert.equal(event.formatBarangList([]).includes('belum ada item'), true);
});

test('pertumbuhan: catat per bulan unik → delta, persen, tren', () => {
  event.pertumbuhanCatat(G_PERT, { bulan: '2026-01', jumlahMember: 100 });
  event.pertumbuhanCatat(G_PERT, { bulan: '2026-02', jumlahMember: 110 });
  event.pertumbuhanCatat(G_PERT, { bulan: '2026-03', jumlahMember: 90 });

  let lap = event.pertumbuhanLaporan(G_PERT);
  assert.equal(lap.jumlahBulan, 3);
  assert.equal(lap.rows[0].delta, null);
  assert.equal(lap.rows[1].delta, 10);
  assert.equal(lap.rows[1].persen, 10);
  assert.equal(lap.rows[2].delta, -20);
  assert.equal(lap.rows[2].persen, -18.2);
  // Rata 2 delta terakhir (10, -20) → turun.
  assert.equal(lap.tren, 'turun');

  event.pertumbuhanCatat(G_PERT, { bulan: '2026-04', jumlahMember: 85 });
  lap = event.pertumbuhanLaporan(G_PERT);
  assert.equal(lap.tren, 'turun'); // (10-20-5)/3 < 0
  event.pertumbuhanCatat(G_PERT, { bulan: '2026-05', jumlahMember: 120 });
  lap = event.pertumbuhanLaporan(G_PERT);
  assert.equal(lap.tren, 'naik'); // 3 delta terakhir: -20, -5, +35
  event.pertumbuhanCatat(G_PERT, { bulan: '2026-06', jumlahMember: 120 });
  lap = event.pertumbuhanLaporan(G_PERT);
  assert.equal(lap.tren, 'naik'); // -5, +35, 0 → rata > 0

  assert.throws(() => event.pertumbuhanCatat(G_PERT, { bulan: '2026-13', jumlahMember: 10 }), /YYYY-MM/);
  assert.throws(() => event.pertumbuhanCatat(G_PERT, { bulan: '2026-1', jumlahMember: 10 }), /YYYY-MM/);
  assert.throws(() => event.pertumbuhanCatat(G_PERT, { bulan: '2026-01', jumlahMember: -1 }), /0-10000/);
  assert.throws(() => event.pertumbuhanCatat(G_PERT, { bulan: '2026-01', jumlahMember: 10001 }), /0-10000/);

  // Bulan sama = update, bukan entri baru.
  const upd = event.pertumbuhanCatat(G_PERT2, { bulan: '2026-01', jumlahMember: 50 });
  assert.equal(upd.diperbarui, false);
  const upd2 = event.pertumbuhanCatat(G_PERT2, { bulan: '2026-01', jumlahMember: 60 });
  assert.equal(upd2.diperbarui, true);
  assert.equal(event.pertumbuhanLaporan(G_PERT2).rows[0].member, 60);
});

test('pertumbuhan: butuh 2 bulan untuk delta & tren + format*', () => {
  event.pertumbuhanCatat(G_PERT2, { bulan: '2026-02', jumlahMember: 65 });
  const lap = event.pertumbuhanLaporan(G_PERT2);
  assert.equal(lap.rows.length, 2);
  assert.equal(lap.rows[0].delta, null);
  assert.equal(lap.rows[1].delta, 5);
  assert.equal(lap.tren, 'naik');

  const satu = event.pertumbuhanLaporan(G_LAIN);
  event.pertumbuhanCatat(G_LAIN, { bulan: '2026-01', jumlahMember: 10 });
  const satuBulan = event.pertumbuhanLaporan(G_LAIN);
  assert.equal(satuBulan.rows[0].delta, null);
  assert.equal(satuBulan.tren, null);
  assert.match(event.formatPertumbuhan(satuBulan), /Butuh minimal 2 bulan/);
  assert.equal(satu.rows.length, 0);
  assert.match(event.formatPertumbuhan(satu), /belum ada data/);

  // format* selalu memakai bullet ◉ dan '' untuk null.
  const formats = [
    event.formatRsvpRekap({ nama: 'Kas', tanggal: '2026-01-10', hadir: ['a'], ragu: [], tidak: ['b'], aktif: false }),
    event.formatPollingRekap({ judul: 'Jadwal', perOpsi: [{ nomor: 1, opsi: 'Sabtu', jumlah: 2, pemilih: ['a', 'b'] }], pemenang: ['Sabtu'], totalPemilih: 2 }),
    event.formatUlangList([{ id: 'ul-1', nama: 'Rapat', pola: 'mingguan', jam: '19:00', hari: 3, tgl: null, dibuat: 'x' }]),
    event.formatTamuRekap({ perKategori: [{ kategori: 'teman', total: 1, hadir: 1, tidak: 0, belum: 0 }], total: { semua: 1, hadir: 1, tidak: 0, belum: 0, undangan: 1 } }),
    event.formatBagiKelompok({ kelompok: [['a'], ['b']], jumlah: 2 }),
    event.formatUndian({ pemenang: ['A', 'B'] }),
    event.formatKasKomunitasSaldo({ masuk: 1000, keluar: 500, saldo: 500, jumlahTransaksi: 2 }),
    event.formatKasKomunitasRekap({ rentang: '7', totalMasuk: 1000, totalKeluar: 500, saldo: 500, transaksi: [] }),
    event.formatBarangList([{ nama: 'Tenda', tersedia: 5, dipinjam: 2, peminjam: [{ peminjam: 'Budi', jumlah: 2 }] }]),
    event.formatPertumbuhan({ rows: [{ bulan: '2026-01', member: 10, delta: null, persen: null }], tren: null }),
  ];
  for (const f of formats) assert.ok(f.includes('◉'), `bullet ◉ hilang: ${f}`);
  assert.equal(event.formatRsvpRekap(null), '');
  assert.equal(event.formatPollingRekap(null), '');
  assert.equal(event.formatUlangList(null), '');
  assert.equal(event.formatTamuRekap(null), '');
  assert.equal(event.formatUndian(null), '');
  assert.equal(event.formatKasKomunitasSaldo(null), '');
  assert.equal(event.formatKasKomunitasRekap(null), '');
  assert.equal(event.formatPertumbuhan(null), '');
  assert.match(formats[0], /Ragu : 1|Hadir : 1/);
  assert.match(formats[8], /oleh Budi \(2\)/);
});
