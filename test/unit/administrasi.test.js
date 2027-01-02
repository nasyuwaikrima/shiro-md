// Test fitur administrasi & surat-menyurat: surat kuasa, izin/sakit sekolah,
// nomor surat otomatis, arsip dokumen, surat resign, daftar hadir PDF,
// berita acara, klasifikasi arsip, invoice, memo internal, dinas.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PDFDocument } from 'pdf-lib';
import { importWithTestData } from '../helper.js';

const { administrasi } = await importWithTestData(['src/lib/administrasi.js']);

const G_KUASA = '1203630admkuasa@g.us';
const G_NOSURAT = '1203630admnosurat@g.us';
const G_ARSIP = '1203630admarsip@g.us';
const G_ARSIP2 = '1203630admarsip2@g.us';
const G_INVOICE = '1203630adminvoice@g.us';
const G_INVOICE2 = '1203630adminvoice2@g.us';

// 2026-01-06 = Selasa, 6 Januari 2026 (WIB).
const NOW = Date.UTC(2026, 0, 6);

test('suratKuasa: surat formal lengkap + validasi wajib', () => {
  const teks = administrasi.suratKuasa({
    pemberi: { nama: 'Andi Wijaya', nik: '3201010101800001', alamat: 'Jl. Melati 5' },
    penerima: { nama: 'Budi Santoso' },
    urusan: 'Pengambilan paket barang di gudang',
    tanggal: '2026-01-06',
  });
  assert.match(teks, /\*SURAT KUASA\*/);
  assert.match(teks, /\*Pemberi Kuasa\*/);
  assert.match(teks, /NIK    : 3201010101800001/);
  assert.match(teks, /Alamat : Jl\. Melati 5/);
  assert.match(teks, /Urusan: Pengambilan paket barang di gudang/);
  assert.match(teks, /Selasa, 6 Januari 2026/);
  assert.match(teks, /Demikian surat kuasa/);
  assert.match(teks, /Andi Wijaya\s+Budi Santoso/);

  assert.throws(() => administrasi.suratKuasa({ penerima: { nama: 'B' }, urusan: 'x' }), /Nama pemberi kuasa wajib/);
  assert.throws(() => administrasi.suratKuasa({ pemberi: { nama: 'A' }, urusan: 'x' }), /Nama penerima kuasa wajib/);
  assert.throws(() => administrasi.suratKuasa({ pemberi: { nama: 'A' }, penerima: { nama: 'B' } }), /Urusan yang dikuasakan wajib/);
});

test('suratIzinSekolah & suratSakitCetak: teks + validasi wajib', () => {
  const izin = administrasi.suratIzinSekolah({
    jenis: 'izin', namaSiswa: 'Rian', kelas: '5A', tanggal: '2026-01-07', alasan: 'acara keluarga', orangTua: 'Siti',
  });
  assert.match(izin, /\*SURAT IZIN TIDAK MASUK SEKOLAH\*/);
  assert.match(izin, /Nama Siswa : Rian/);
  assert.match(izin, /Kelas      : 5A/);
  assert.match(izin, /karena acara keluarga/);
  assert.match(izin, /\*Siti\*/);

  const sakit = administrasi.suratIzinSekolah({
    jenis: 'sakit', namaSiswa: 'Dewi', kelas: '3B', tanggal: '2026-01-07', alasan: 'demam', orangTua: 'Rahmat',
  });
  assert.match(sakit, /sedang sakit \(demam\)/);

  assert.throws(
    () => administrasi.suratIzinSekolah({ jenis: 'cuti', namaSiswa: 'R', kelas: '5A', tanggal: 'x', alasan: 'y', orangTua: 'z' }),
    /Jenis surat harus izin atau sakit/,
  );
  assert.throws(
    () => administrasi.suratIzinSekolah({ jenis: 'izin', kelas: '5A', tanggal: 'x', alasan: 'y', orangTua: 'z' }),
    /Nama siswa wajib/,
  );
  assert.throws(
    () => administrasi.suratIzinSekolah({ jenis: 'izin', namaSiswa: 'R', kelas: '5A', tanggal: 'x', orangTua: 'z' }),
    /Alasan wajib/,
  );

  const cetak = administrasi.suratSakitCetak({ nama: 'Dewi', hariSakit: 3, diagnosa: 'Tifus', dokter: 'dr. Ani' });
  assert.match(cetak, /\*SURAT KETERANGAN SAKIT\*/);
  assert.match(cetak, /Lama Sakit : 3 hari/);
  assert.match(cetak, /Diagnosa   : Tifus/);
  assert.match(cetak, /dr\. Ani/);
  assert.throws(() => administrasi.suratSakitCetak({ nama: 'X', hariSakit: 31 }), /Hari sakit harus angka 1-30/);
  assert.throws(() => administrasi.suratSakitCetak({ hariSakit: 2 }), /Nama wajib/);
});

test('nomorSurat: counter naik per kode per tahun + romawi bulan + list + reset', () => {
  assert.throws(() => administrasi.nomorSurat(G_NOSURAT, { kode: 'XX' }), /Kode surat harus salah satu/);
  assert.throws(() => administrasi.nomorSurat(G_NOSURAT, { kode: 'SK', bulan: 13 }), /Bulan harus angka 1-12/);
  assert.throws(() => administrasi.nomorSurat(G_NOSURAT, { kode: 'SK', tahun: 2101 }), /Tahun harus angka 1990-2100/);

  assert.equal(administrasi.nomorSurat(G_NOSURAT, { kode: 'SK', bulan: 3, tahun: 2026 }).nomor, '001/SK/III/2026');
  assert.equal(administrasi.nomorSurat(G_NOSURAT, { kode: 'SK', bulan: 3, tahun: 2026 }).nomor, '002/SK/III/2026');
  assert.equal(administrasi.nomorSurat(G_NOSURAT, { kode: 'RT', bulan: 12, tahun: 2026 }).nomor, '001/RT/XII/2026');
  assert.equal(administrasi.nomorSurat(G_NOSURAT, { kode: 'SK', bulan: 1, tahun: 2027 }).nomor, '001/SK/I/2027');

  const list2026 = administrasi.nomorList(G_NOSURAT, 2026);
  assert.deepEqual(list2026.map((r) => [r.kode, r.terpakai]), [['RT', 1], ['SK', 2]]);
  assert.equal(administrasi.nomorList(G_NOSURAT).length, 3);
  assert.throws(() => administrasi.nomorList(G_NOSURAT, 'abc'), /Tahun harus angka/);

  assert.equal(administrasi.nomorReset(G_NOSURAT, 2026), true);
  assert.equal(administrasi.nomorReset(G_NOSURAT, 2026), false);
  assert.equal(administrasi.nomorSurat(G_NOSURAT, { kode: 'SK', bulan: 3, tahun: 2026 }).nomor, '001/SK/III/2026');
  assert.match(administrasi.formatNosurat(administrasi.nomorList(G_NOSURAT, 2027)), /SK 2027 — 1 surat terbit/);
  assert.match(administrasi.formatNosurat(administrasi.nomorList(G_NOSURAT + 'x')), /belum ada nomor terbit/);
});

test('arsip: siklus tambah/cari/kategori/hapus', () => {
  const a = administrasi.arsipTambah(G_ARSIP, { judul: 'Nota pembelian kain', kategori: 'keuangan', catatan: 'PO 1234' });
  assert.match(a.id, /^ar-[0-9a-f]{3}$/);
  assert.equal(a.kategori, 'keuangan');
  administrasi.arsipTambah(G_ARSIP, { judul: 'SK ketua panitia', kategori: 'surat', ref: '001/SK/I/2026' });

  assert.throws(() => administrasi.arsipTambah(G_ARSIP, { judul: 'X', kategori: 'acak' }), /Kategori harus salah satu/);
  assert.throws(() => administrasi.arsipTambah(G_ARSIP, { judul: '', kategori: 'surat' }), /Judul dokumen wajib/);

  const cari = administrasi.arsipCari(G_ARSIP, 'KAIN');
  assert.equal(cari.length, 1);
  assert.equal(cari[0].judul, 'Nota pembelian kain');
  assert.equal(administrasi.arsipCari(G_ARSIP, 'po 1234').length, 1); // catatan ikut dicari
  assert.equal(administrasi.arsipCari(G_ARSIP, 'zzz').length, 0);
  assert.throws(() => administrasi.arsipCari(G_ARSIP, ''), /Kata kunci pencarian wajib/);

  assert.equal(administrasi.arsipByKategori(G_ARSIP, 'surat').length, 1);
  assert.throws(() => administrasi.arsipByKategori(G_ARSIP, 'hutang'), /Kategori harus salah satu/);

  assert.throws(() => administrasi.arsipHapus(G_ARSIP, 'ar-tidak-ada'), /Arsip tidak ditemukan/);
  assert.equal(administrasi.arsipHapus(G_ARSIP, a.id), true);
  assert.equal(administrasi.arsipCari(G_ARSIP, 'kain').length, 0);
  assert.match(administrasi.formatArsip(administrasi.arsipCari(G_ARSIP, 'ketua')), /\[surat\] SK ketua panitia/);
});

test('arsip: maks 200 dokumen per chat', () => {
  for (let i = 0; i < administrasi.ARSIP_MAX; i++) {
    administrasi.arsipTambah(G_ARSIP2, { judul: `Dok ${i}`, kategori: 'lain' });
  }
  assert.throws(() => administrasi.arsipTambah(G_ARSIP2, { judul: 'Dok baru', kategori: 'lain' }), /Arsip penuh/);
});

test('suratResign: teks formal sopan + validasi wajib', () => {
  const teks = administrasi.suratResign({
    nama: 'Citra', jabatan: 'Admin Gudang', perusahaan: 'CV Maju Jaya',
    tanggalEfektif: '2026-02-01', alasan: 'Lanjut usaha pribadi', admin: 'Bpk. Hendra',
  });
  assert.match(teks, /\*SURAT PENGUNDURAN DIRI\*/);
  assert.match(teks, /CV Maju Jaya/);
  assert.match(teks, /efektif mulai \*Minggu, 1 Februari 2026\*/);
  assert.match(teks, /Lanjut usaha pribadi/);
  assert.match(teks, /terima kasih/);
  assert.match(teks, /notice period/);
  assert.match(teks, /memproses pengunduran diri/);
  assert.match(teks, /Mengetahui,\n\n\n\*Bpk\. Hendra\*/);

  assert.throws(() => administrasi.suratResign({ jabatan: 'x', perusahaan: 'y', tanggalEfektif: 'z' }), /Nama wajib/);
  assert.throws(() => administrasi.suratResign({ nama: 'a', perusahaan: 'y', tanggalEfektif: 'z' }), /Jabatan wajib/);
  assert.throws(() => administrasi.suratResign({ nama: 'a', jabatan: 'x', tanggalEfektif: 'z' }), /Perusahaan wajib/);
  assert.throws(() => administrasi.suratResign({ nama: 'a', jabatan: 'x', perusahaan: 'y' }), /Tanggal efektif wajib/);
});

test('daftarHadirPdf: %PDF-, bisa dimuat pdf-lib, validasi 1-50 peserta', async () => {
  await assert.rejects(
    () => administrasi.daftarHadirPdf({ judul: 'X', tanggal: '2026-01-06', peserta: [] }),
    /Minimal 1 peserta/,
  );
  await assert.rejects(
    () => administrasi.daftarHadirPdf({ judul: 'X', tanggal: '2026-01-06', peserta: Array(51).fill('Budi') }),
    /Maksimal 50 peserta/,
  );
  await assert.rejects(
    () => administrasi.daftarHadirPdf({ judul: 'X', tanggal: '2026-01-06', peserta: ['A', '   '] }),
    /peserta ke-2 wajib/,
  );
  await assert.rejects(() => administrasi.daftarHadirPdf({ tanggal: 'x', peserta: ['A'] }), /Judul wajib/);

  const pdf = await administrasi.daftarHadirPdf({
    judul: 'Rapat Produksi', tanggal: '2026-01-06', peserta: ['Andi', 'Budi', 'Citra'],
  });
  assert.equal(Buffer.from(pdf.subarray(0, 5)).toString('latin1'), '%PDF-');
  const doc = await PDFDocument.load(pdf);
  assert.equal(doc.getPageCount(), 1);

  const pdf50 = await administrasi.daftarHadirPdf({
    judul: 'Rapat Besar', tanggal: '2026-01-06',
    peserta: Array.from({ length: 50 }, (_, i) => `Peserta ${i + 1}`),
  });
  const doc50 = await PDFDocument.load(pdf50);
  assert.equal(doc50.getPageCount(), 2);
});

test('beritaAcara: teks formal + validasi peserta & hasil', () => {
  const teks = administrasi.beritaAcara({
    nomor: '001/BA/I/2026', judul: 'Rapat Perencanaan Produksi', hari: 'Selasa',
    tanggal: '2026-01-06', tempat: 'Ruang Produksi',
    peserta: ['Andi', 'Budi', 'Citra'],
    hasil: ['Target produksi naik 10%', 'Nota wajib disimpan'],
  });
  assert.match(teks, /\*BERITA ACARA\*/);
  assert.match(teks, /Nomor: 001\/BA\/I\/2026/);
  assert.match(teks, /hari Selasa, tanggal Selasa, 6 Januari 2026/);
  assert.match(teks, /bertempat di Ruang Produksi/);
  assert.match(teks, /1\. Andi/);
  assert.match(teks, /2\. Nota wajib disimpan/);
  assert.match(teks, /Demikian berita acara/);
  assert.match(teks, /Yang Membuat\s+Yang Menerima/);

  assert.throws(
    () => administrasi.beritaAcara({ nomor: 'x', judul: 'y', hari: 'z', tanggal: 't', tempat: 'p', peserta: ['A'], hasil: [] }),
    /Hasil kegiatan wajib/,
  );
  assert.throws(
    () => administrasi.beritaAcara({ nomor: 'x', judul: 'y', hari: 'z', tanggal: 't', tempat: 'p', peserta: [], hasil: ['h'] }),
    /Minimal 1 peserta/,
  );
  assert.throws(
    () => administrasi.beritaAcara({ nomor: 'x', judul: 'y', hari: 'z', tanggal: 't', tempat: 'p', peserta: ['A'], hasil: [''] }),
    /Hasil kegiatan wajib/,
  );
});

test('klasifikasi: bank >= 20 kode, cari, usulKode by keyword', () => {
  const semua = administrasi.klasifikasiList();
  assert.ok(semua.length >= 20);
  assert.ok(semua.every((r) => /^\d{3}$/.test(r.kode) && r.uraian.length > 0 && r.kata.length > 0));

  const cari = administrasi.klasifikasiCari('keuangan');
  assert.ok(cari.some((r) => r.kode === '200'));
  assert.ok(administrasi.klasifikasiCari('rapat').some((r) => r.kode === '511'));
  assert.throws(() => administrasi.klasifikasiCari(''), /Kata kunci klasifikasi wajib/);

  assert.equal(administrasi.usulKode('Surat keputusan kenaikan pangkat pegawai').kode, '111');
  assert.equal(administrasi.usulKode('Nota tagihan listrik bulan Januari').kode, '212');
  assert.equal(administrasi.usulKode('Undangan rapat koordinasi warga').kode, '511');
  assert.equal(administrasi.usulKode('Zzqx aneh sekali').kode, '000'); // default Umum
  assert.throws(() => administrasi.usulKode('  '), /Judul dokumen wajib/);
  assert.match(administrasi.formatKlasifikasi(cari), /200 — Keuangan/);
});

test('invoice: siklus, status tempo (now injeksi), lunas, rekap, maks 50 aktif', () => {
  assert.throws(
    () => administrasi.invoiceAdd(G_INVOICE, { pelanggan: 'A', jumlah: 1000, jatuhTempo: '06-01-2026' }),
    /YYYY-MM-DD/,
  );
  assert.throws(
    () => administrasi.invoiceAdd(G_INVOICE, { pelanggan: 'A', jumlah: 0, jatuhTempo: '2026-01-20' }),
    /Jumlah invoice harus angka/,
  );
  assert.throws(
    () => administrasi.invoiceAdd(G_INVOICE, { jumlah: 1000, jatuhTempo: '2026-01-20' }),
    /Nama pelanggan wajib/,
  );

  const i1 = administrasi.invoiceAdd(G_INVOICE, { pelanggan: 'Toko Amanah', jumlah: 100_000, jatuhTempo: '2026-01-02', catatan: 'PO kain' });
  assert.match(i1.id, /^inv-[0-9a-f]{3}$/);
  assert.equal(i1.status, 'aktif');
  administrasi.invoiceAdd(G_INVOICE, { pelanggan: 'Toko Berkah', jumlah: 50_000, jatuhTempo: '2026-01-07' });
  administrasi.invoiceAdd(G_INVOICE, { pelanggan: 'Toko Ceria', jumlah: 25_000, jatuhTempo: '2026-01-20' });

  const list = administrasi.invoiceList(G_INVOICE, NOW);
  assert.deepEqual(list.map((r) => r.statusTempo), ['jatuh tempo', '≤3 hari', 'aman']);
  assert.match(administrasi.formatInvoice(list), /Toko Amanah — Rp 100\.000 — tempo 2026-01-02 \[jatuh tempo\]/);

  const rekap = administrasi.invoiceRekap(G_INVOICE, NOW);
  assert.equal(rekap.totalTertagih, 175_000);
  assert.equal(rekap.totalTerlambat, 100_000);
  assert.equal(rekap.jumlahAktif, 3);
  assert.equal(rekap.jumlahTerlambat, 1);
  assert.equal(rekap.jumlahLunas, 0);

  assert.throws(() => administrasi.invoiceLunas(G_INVOICE, 'inv-tidak-ada'), /Invoice tidak ditemukan/);
  const lunas = administrasi.invoiceLunas(G_INVOICE, i1.id);
  assert.equal(lunas.status, 'lunas');
  assert.ok(lunas.tanggalLunas);
  assert.throws(() => administrasi.invoiceLunas(G_INVOICE, i1.id), /sudah lunas/);

  const rekap2 = administrasi.invoiceRekap(G_INVOICE, NOW);
  assert.equal(rekap2.totalTertagih, 75_000);
  assert.equal(rekap2.totalTerlambat, 0);
  assert.equal(rekap2.jumlahLunas, 1);
  assert.deepEqual(administrasi.invoiceList(G_INVOICE, NOW).map((r) => r.pelanggan), ['Toko Berkah', 'Toko Ceria']);

  for (let i = 0; i < administrasi.INVOICE_AKTIF_MAX - 1; i++) {
    administrasi.invoiceAdd(G_INVOICE2, { pelanggan: `Pelanggan ${i}`, jumlah: 1000, jatuhTempo: '2026-06-01' });
  }
  const ke50 = administrasi.invoiceAdd(G_INVOICE2, { pelanggan: 'Pelanggan ke-50', jumlah: 1000, jatuhTempo: '2026-06-01' });
  assert.throws(
    () => administrasi.invoiceAdd(G_INVOICE2, { pelanggan: 'Lebih', jumlah: 1, jatuhTempo: '2026-06-01' }),
    /Maksimal 50 invoice aktif/,
  );
  administrasi.invoiceLunas(G_INVOICE2, ke50.id);
  administrasi.invoiceAdd(G_INVOICE2, { pelanggan: 'Slot bebas', jumlah: 1, jatuhTempo: '2026-06-01' });
});

test('memoInternal: kepala MEMO, isi bernomor, ttd + validasi 1-8 poin', () => {
  const teks = administrasi.memoInternal({
    dari: 'Andi', kepada: 'Tim Produksi', perihal: 'Lembur akhir pekan',
    isi: ['Lembur Sabtu mulai 08:00', 'Target jahit 200 pcs', 'Nota material disimpan'],
    tanggal: '2026-01-06',
  });
  assert.match(teks, /\*MEMO INTERNAL\*/);
  assert.match(teks, /Dari    : Andi/);
  assert.match(teks, /Kepada  : Tim Produksi/);
  assert.match(teks, /Perihal : Lembur akhir pekan/);
  assert.match(teks, /Tanggal : Selasa, 6 Januari 2026/);
  assert.match(teks, /1\. Lembur Sabtu mulai 08:00/);
  assert.match(teks, /3\. Nota material disimpan/);
  assert.match(teks, /Hormat saya,\n\n\*Andi\*/);

  const tanpaTanggal = administrasi.memoInternal({ dari: 'A', kepada: 'B', perihal: 'C', isi: ['satu'] });
  assert.match(tanpaTanggal, /Tanggal : /); // default hari ini WIB

  assert.throws(() => administrasi.memoInternal({ kepada: 'B', perihal: 'C', isi: ['x'] }), /Dari \(pengirim\) wajib/);
  assert.throws(() => administrasi.memoInternal({ dari: 'A', perihal: 'C', isi: ['x'] }), /Kepada \(penerima\) wajib/);
  assert.throws(() => administrasi.memoInternal({ dari: 'A', kepada: 'B', isi: ['x'] }), /Perihal wajib/);
  assert.throws(() => administrasi.memoInternal({ dari: 'A', kepada: 'B', perihal: 'C', isi: [] }), /1-8 poin/);
  assert.throws(
    () => administrasi.memoInternal({ dari: 'A', kepada: 'B', perihal: 'C', isi: Array(9).fill('poin') }),
    /maksimal 8 poin/,
  );
  assert.throws(() => administrasi.memoInternal({ dari: 'A', kepada: 'B', perihal: 'C', isi: ['x', '   '] }), /1-8 poin/);
});

test('dinas: checklist 3 fase + estimasi biaya + validasi', () => {
  const teks = administrasi.dinasChecklist({ tujuan: 'Bandung - supplier kain', hari: 2, transport: 'Kereta' });
  assert.match(teks, /CHECKLIST PERJALANAN DINAS/);
  assert.match(teks, /Tujuan    : Bandung - supplier kain/);
  assert.match(teks, /Durasi    : 2 hari/);
  assert.match(teks, /Transport : Kereta/);
  assert.match(teks, /SPPD\/surat tugas/);
  assert.match(teks, /Tiket pergi-pulang/);
  assert.match(teks, /Uang muka cair/);
  assert.match(teks, /Nota semua pengeluaran/);
  assert.match(teks, /reimburse/);
  assert.match(teks, /LPJ ringkas/);

  const biaya = administrasi.dinasBiaya({ hari: 2, hotelPerMalam: 350_000, uangHarian: 150_000, transport: 400_000 });
  assert.deepEqual(biaya, {
    hari: 2, biayaHotel: 700_000, biayaHarian: 300_000, biayaTransport: 400_000, total: 1_400_000,
  });
  assert.equal(administrasi.dinasBiaya({ hari: 1, hotelPerMalam: 0 }).total, 0); // uangHarian & transport default 0

  assert.throws(() => administrasi.dinasChecklist({ tujuan: 'X', hari: 31 }), /1-30/);
  assert.throws(() => administrasi.dinasChecklist({ tujuan: 'X', hari: 0 }), /1-30/);
  assert.throws(() => administrasi.dinasChecklist({ hari: 2 }), /Tujuan dinas wajib/);
  assert.throws(() => administrasi.dinasBiaya({ hari: 0, hotelPerMalam: 1000 }), /1-30/);
  assert.throws(() => administrasi.dinasBiaya({ hari: 2, hotelPerMalam: -5 }), /0-100000000/);
  assert.throws(() => administrasi.dinasBiaya({ hari: 2, hotelPerMalam: 1000, uangHarian: 'x' }), /Uang harian harus angka/);
});
