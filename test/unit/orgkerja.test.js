// Test fitur organisasi & kerja tim: pitch deck, wizard SWOT, buku kas,
// formulir pendaftaran PDF, notulen, tugas tim, prioritas, dan LPJ.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PDFDocument } from 'pdf-lib';
import { importWithTestData } from '../helper.js';

const { orgkerja } = await importWithTestData(['src/lib/orgkerja.js']);

const CHAT_A = '628130@s.whatsapp.net';
const CHAT_B = '628131@s.whatsapp.net';
const CHAT_C = '628132@s.whatsapp.net';
const CHAT_D = '628133@s.whatsapp.net';
const CHAT_E = '628134@s.whatsapp.net';

test('pitchDeck: outline 10 slide standar dengan isi dari input', () => {
  const deck = orgkerja.pitchDeck({
    usaha: 'Kopi Kita',
    masalah: 'Kopi lokal sulit dijual online',
    solusi: 'Platform langganan kopi UMKM',
    target: 'Pecinta kopi usia 20-35',
    model: 'Langganan bulanan',
  });
  assert.equal(deck.slide.length, 10);
  assert.deepEqual(
    deck.slide.map((s) => s.judul),
    ['Cover', 'Problem', 'Solution', 'Market', 'Product', 'Traction', 'Model Bisnis', 'Tim', 'Keuangan', 'Ask'],
  );
  assert.match(deck.slide[0].isi, /Kopi Kita/);
  assert.equal(deck.slide[1].isi, 'Kopi lokal sulit dijual online');
  assert.equal(deck.slide[2].isi, 'Platform langganan kopi UMKM');
  assert.equal(deck.slide[3].isi, 'Pecinta kopi usia 20-35');
  assert.equal(deck.slide[6].isi, 'Langganan bulanan');
  assert.match(deck.slide[5].isi, /bukti adopsi/);
  assert.match(orgkerja.formatPitchDeck(deck), /Slide 10/);
});

test('pitchDeck: usaha/masalah/solusi wajib diisi', () => {
  assert.throws(() => orgkerja.pitchDeck({ masalah: 'a', solusi: 'b' }), /Nama usaha/);
  assert.throws(() => orgkerja.pitchDeck({ usaha: 'a', solusi: 'b' }), /Masalah/);
  assert.throws(() => orgkerja.pitchDeck({ usaha: 'a', masalah: 'b' }), /Solusi/);
});

test('swot wizard: siklus S-W-O-T selesai → matriks + 3 saran, satu sesi per chat', () => {
  const mulai = orgkerja.swotMulai(CHAT_B);
  assert.equal(mulai.selesai, false);
  assert.equal(mulai.langkah, 0);
  assert.match(mulai.topik.label, /Kekuatan/);
  assert.throws(() => orgkerja.swotMulai(CHAT_B), /berjalan/);
  const st = orgkerja.swotStatus(CHAT_B);
  assert.ok(st);
  assert.equal(st.langkah, 0);
  assert.match(orgkerja.formatSwotStatus(st), /Kekuatan/);

  let r = orgkerja.swotJawab(CHAT_B, 'Tim solid\nModal cukup');
  assert.equal(r.selesai, false);
  assert.equal(r.langkah, 1);
  assert.match(r.topik.label, /Kelemahan/);
  r = orgkerja.swotJawab(CHAT_B, 'Brand masih kecil');
  r = orgkerja.swotJawab(CHAT_B, 'Pasar offline mulai buka lagi');
  r = orgkerja.swotJawab(CHAT_B, 'Kompetitor besar masuk');
  assert.equal(r.selesai, true);
  assert.equal(r.matriks.S.length, 2);
  assert.equal(r.matriks.W.length, 1);
  assert.equal(r.matriks.O.length, 1);
  assert.equal(r.matriks.T.length, 1);
  assert.equal(r.saran.length, 3);
  assert.match(r.saran[0], /^SO:/);
  assert.match(r.saran[1], /^WO:/);
  assert.match(r.saran[2], /^ST:/);
  assert.equal(orgkerja.swotStatus(CHAT_B), null);
  assert.throws(() => orgkerja.swotJawab(CHAT_B, 'apa saja'), /SWOT/);
  const tampilan = orgkerja.formatSwotHasil(r);
  assert.match(tampilan, /◉ Tim solid/);
  assert.match(tampilan, /Saran strategi/);
});

test('kas: catat masuk/keluar → saldo & rekap rentang', () => {
  const m = orgkerja.kasCatat(CHAT_C, { jenis: 'masuk', jumlah: 500000, keterangan: 'Kas bulanan' });
  assert.match(m.id, /^ks-/);
  const k = orgkerja.kasCatat(CHAT_C, { jenis: 'keluar', jumlah: 150000, keterangan: 'Beli ATK' });
  const saldo = orgkerja.kasSaldo(CHAT_C);
  assert.equal(saldo.masuk, 500000);
  assert.equal(saldo.keluar, 150000);
  assert.equal(saldo.saldo, 350000);
  assert.equal(saldo.jumlahTransaksi, 2);
  const rekap = orgkerja.kasRekap(CHAT_C, { rentang: '7' });
  assert.equal(rekap.totalMasuk, 500000);
  assert.equal(rekap.totalKeluar, 150000);
  assert.equal(rekap.saldo, 350000);
  assert.equal(rekap.transaksi.length, 2);
  assert.equal(rekap.transaksi[0].id, k.id);
  const semua = orgkerja.kasRekap(CHAT_C);
  assert.equal(semua.rentang, 'semua');
  assert.match(orgkerja.formatKasRekap(rekap), /Saldo akhir : Rp 350.000/);
  assert.match(orgkerja.formatKasSaldo(saldo), /Rp/);
  assert.throws(() => orgkerja.kasCatat(CHAT_C, { jenis: 'hibah', jumlah: 1000, keterangan: 'x' }), /masuk.*keluar|keluar.*masuk/);
  assert.throws(() => orgkerja.kasCatat(CHAT_C, { jenis: 'masuk', jumlah: 0, keterangan: 'x' }), /Jumlah/);
  assert.throws(() => orgkerja.kasRekap(CHAT_C, { rentang: '15' }), /Rentang/);
});

test('kas: maksimal 500 transaksi per chat', () => {
  const CHAT_K = '628135@s.whatsapp.net';
  for (let i = 0; i < 500; i++) {
    orgkerja.kasCatat(CHAT_K, { jenis: 'masuk', jumlah: 1000, keterangan: `Setor ${i}` });
  }
  assert.throws(() => orgkerja.kasCatat(CHAT_K, { jenis: 'keluar', jumlah: 1000, keterangan: 'x' }), /penuh/);
});

test('formulirPdf: A4 magic %PDF bisa dibuka pdf-lib + validasi field', async () => {
  const pdf = await orgkerja.formulirPdf({
    namaAcara: 'Bazar Komunitas 2027',
    fields: ['Nama Lengkap', 'No HP', 'Asal Komunitas', 'Jumlah Orang'],
    tanggal: '2027-01-10',
    penyelenggara: 'Panitia Bazar',
  });
  assert.equal(Buffer.from(pdf.subarray(0, 5)).toString('latin1'), '%PDF-');
  const doc = await PDFDocument.load(pdf);
  assert.equal(doc.getPageCount(), 1);
  assert.equal(doc.getTitle(), 'Formulir Bazar Komunitas 2027');
  await assert.rejects(() => orgkerja.formulirPdf({ namaAcara: 'X', fields: ['a', 'b'] }), /3-12/);
  await assert.rejects(() => orgkerja.formulirPdf({ namaAcara: 'X', fields: ['a', 'b', ''] }), /Field ke-3/);
  await assert.rejects(() => orgkerja.formulirPdf({ fields: ['a', 'b', 'c'] }), /Nama acara/);
});

test('notulen: catat → lihat → terakhir + format rapi', () => {
  const n1 = orgkerja.notulenCatat(CHAT_A, {
    topik: 'Persiapan bazar',
    peserta: ['Rina', 'Budi'],
    poin: ['Sewa 3 stand', 'Stok awal 200 pcs'],
    tindakLanjut: ['Rina cari supplier', 'Budi desain poster'],
  });
  assert.match(n1.id, /^nt-/);
  assert.match(n1.tanggal, /^\d{4}-\d{2}-\d{2}$/);
  const n2 = orgkerja.notulenCatat(CHAT_A, { topik: 'Evaluasi', peserta: ['Rina'], poin: ['Omzet naik'] });
  const lihat = orgkerja.notulenLihat(CHAT_A, n1.id);
  assert.equal(lihat.topik, 'Persiapan bazar');
  assert.deepEqual(lihat.peserta, ['Rina', 'Budi']);
  const idx = orgkerja.notulenLihat(CHAT_A, '1');
  assert.equal(idx.id, n2.id);
  assert.equal(orgkerja.notulenTerakhir(CHAT_A).id, n2.id);
  const tampilan = orgkerja.formatNotulen(lihat);
  assert.match(tampilan, /Rina cari supplier/);
  assert.match(tampilan, /◉/);
  assert.throws(() => orgkerja.notulenLihat(CHAT_A, 'nt-zzz'), /ditemukan/);
  assert.throws(() => orgkerja.notulenCatat(CHAT_A, { topik: 'x', peserta: [], poin: ['a'] }), /Peserta/);
});

test('notulen: maksimal 50 per chat', () => {
  const CHAT_N = '628136@s.whatsapp.net';
  for (let i = 0; i < 50; i++) {
    orgkerja.notulenCatat(CHAT_N, { topik: `Rapat ${i}`, peserta: ['Rina'], poin: ['poin'] });
  }
  assert.throws(() => orgkerja.notulenCatat(CHAT_N, { topik: 'Ke-51', peserta: ['Rina'], poin: ['poin'] }), /Maksimal 50/);
});

test('tugas: add, list filter, selesai', () => {
  const t1 = orgkerja.tugasAdd(CHAT_D, { judul: 'Cetak spanduk', penanggung: 'Budi', deadline: '2026-12-20', prioritas: 'tinggi' });
  assert.match(t1.id, /^tg-/);
  assert.equal(t1.selesai, false);
  orgkerja.tugasAdd(CHAT_D, { judul: 'Kumpul sponsor', penanggung: 'rina', prioritas: 'rendah' });
  orgkerja.tugasAdd(CHAT_D, { judul: 'Sewa tenda', penanggung: 'Budi', prioritas: 'sedang', deadline: '2026-12-25' });
  assert.throws(() => orgkerja.tugasAdd(CHAT_D, { judul: 'x', penanggung: 'y', prioritas: 'darurat' }), /Prioritas/);
  assert.throws(() => orgkerja.tugasAdd(CHAT_D, { judul: 'x', penanggung: 'y', deadline: '20-12-2026' }), /Deadline/);
  assert.equal(orgkerja.tugasList(CHAT_D).length, 3);
  assert.equal(orgkerja.tugasList(CHAT_D, { penanggung: 'Budi' }).length, 2);
  assert.equal(orgkerja.tugasList(CHAT_D, { penanggung: 'RINA' }).length, 1);
  assert.equal(orgkerja.tugasList(CHAT_D, { prioritas: 'tinggi' }).length, 1);
  const selesai = orgkerja.tugasSelesai(CHAT_D, t1.id);
  assert.equal(selesai.selesai, true);
  assert.match(selesai.selesaiPada, /^\d{4}-\d{2}-\d{2}$/);
  assert.equal(orgkerja.tugasList(CHAT_D).length, 2);
  assert.throws(() => orgkerja.tugasSelesai(CHAT_D, t1.id), /sudah/);
  assert.throws(() => orgkerja.tugasSelesai(CHAT_D, 'tg-hilang'), /ditemukan/);
  assert.match(orgkerja.formatTugas(orgkerja.tugasList(CHAT_D)), /◉/);
});

test('tugas: terlambat (now injeksi) & maks 100 aktif', () => {
  const sekarang = Date.parse('2026-03-10T04:00:00Z');
  orgkerja.tugasAdd(CHAT_E, { judul: 'Telat lama', penanggung: 'Rina', deadline: '2026-03-01' });
  orgkerja.tugasAdd(CHAT_E, { judul: 'Deadline hari ini', penanggung: 'Budi', deadline: '2026-03-10' });
  orgkerja.tugasAdd(CHAT_E, { judul: 'Masih longgar', penanggung: 'Citra', deadline: '2026-03-20' });
  orgkerja.tugasAdd(CHAT_E, { judul: 'Tanpa batas', penanggung: 'Dewi' });
  const telat = orgkerja.tugasTerlambat(CHAT_E, sekarang);
  assert.equal(telat.length, 1);
  assert.equal(telat[0].judul, 'Telat lama');
  const grup = orgkerja.prioritasRingkas(CHAT_E, sekarang);
  assert.ok(grup[0].label.includes('Terlambat'));
  assert.equal(grup[0].items.length, 1);
  assert.ok(grup.some((g) => g.label.includes('Hari ini')));
  for (let i = 0; i < 96; i++) orgkerja.tugasAdd(CHAT_E, { judul: `Tugas ${i}`, penanggung: 'Tim' });
  assert.equal(orgkerja.tugasList(CHAT_E).length, 100);
  assert.throws(() => orgkerja.tugasAdd(CHAT_E, { judul: 'Ke-101', penanggung: 'Tim' }), /Maksimal 100/);
  const satu = orgkerja.tugasList(CHAT_E)[0];
  orgkerja.tugasSelesai(CHAT_E, satu.id);
  assert.equal(orgkerja.tugasList(CHAT_E).length, 99);
  const kembali = orgkerja.tugasAdd(CHAT_E, { judul: 'Ke-101', penanggung: 'Tim' });
  assert.match(kembali.id, /^tg-/);
});

test('urutkanPrioritas: grup terlambat paling dulu, prioritas di dalam grup', () => {
  const now = Date.parse('2026-03-10T00:00:00Z');
  const tugas = [
    { id: 'tg-a1', judul: 'A', penanggung: 'Rina', deadline: '2026-03-08', prioritas: 'rendah', selesai: false, dibuat: '', ts: 1, selesaiPada: null },
    { id: 'tg-b2', judul: 'B', penanggung: 'Budi', deadline: '2026-03-08', prioritas: 'tinggi', selesai: false, dibuat: '', ts: 2, selesaiPada: null },
    { id: 'tg-c3', judul: 'C', penanggung: 'Citra', deadline: '2026-03-10', prioritas: 'sedang', selesai: false, dibuat: '', ts: 3, selesaiPada: null },
    { id: 'tg-d4', judul: 'D', penanggung: 'Dewi', deadline: '2026-03-11', prioritas: 'tinggi', selesai: false, dibuat: '', ts: 4, selesaiPada: null },
    { id: 'tg-e5', judul: 'E', penanggung: 'Eka', deadline: null, prioritas: 'sedang', selesai: false, dibuat: '', ts: 5, selesaiPada: null },
    { id: 'tg-f6', judul: 'F', penanggung: 'Fajar', deadline: '2026-03-01', prioritas: 'tinggi', selesai: true, dibuat: '', ts: 6, selesaiPada: '2026-03-02' },
  ];
  const grup = orgkerja.urutkanPrioritas(tugas, now);
  assert.ok(grup[0].label.includes('Terlambat'));
  assert.deepEqual(grup[0].items.map((t) => t.id), ['tg-b2', 'tg-a1']);
  assert.ok(grup[1].label.includes('Hari ini'));
  assert.deepEqual(grup[1].items.map((t) => t.id), ['tg-c3']);
  assert.ok(grup.some((g) => g.label.includes('3 hari') && g.items[0].id === 'tg-d4'));
  assert.ok(grup.some((g) => g.label.includes('Tanpa deadline') && g.items[0].id === 'tg-e5'));
  assert.ok(!grup.some((g) => g.items.some((t) => t.id === 'tg-f6')));
  assert.match(orgkerja.formatPrioritas(grup), /◉/);
});

test('lpjTemplate: subtotal masuk/keluar/selisih benar + validasi wajib', () => {
  const lpj = orgkerja.lpjTemplate({
    namaKegiatan: 'Bazar Amal',
    tanggal: '2026-12-05',
    anggaran: {
      masuk: [{ nama: 'Sponsor', nilai: 2000000 }, { nama: 'Booth', nilai: 500000 }],
      keluar: [{ nama: 'Konsumsi', nilai: 700000 }, { nama: 'Dekorasi', nilai: 300000 }],
    },
    capaian: ['120 pengunjung'],
    kendala: ['Hujan sore'],
  });
  assert.equal(lpj.anggaran.subtotalMasuk, 2500000);
  assert.equal(lpj.anggaran.subtotalKeluar, 1000000);
  assert.equal(lpj.anggaran.selisih, 1500000);
  assert.deepEqual(lpj.capaian, ['120 pengunjung']);
  assert.ok(lpj.pendahuluan.length > 10);
  assert.ok(lpj.penutup.length > 10);
  const kosong = orgkerja.lpjTemplate({ namaKegiatan: 'Rapat', tanggal: '1 Desember' });
  assert.equal(kosong.anggaran.selisih, 0);
  const tampilan = orgkerja.formatLpj(lpj);
  assert.match(tampilan, /Subtotal masuk : Rp 2.500.000/);
  assert.match(tampilan, /Selisih : Rp 1.500.000 \(surplus\)/);
  assert.throws(() => orgkerja.lpjTemplate({ tanggal: 'x' }), /Nama kegiatan/);
  assert.throws(() => orgkerja.lpjTemplate({ namaKegiatan: 'x' }), /Tanggal/);
  assert.throws(() => orgkerja.lpjTemplate({ namaKegiatan: 'x', tanggal: 'y', anggaran: { masuk: [{ nama: '', nilai: 1 }] } }), /Nama item/);
});

test('format* memakai bullet ◉ dan aman untuk input kosong', () => {
  const deck = orgkerja.pitchDeck({ usaha: 'U', masalah: 'M', solusi: 'S' });
  const hasil = { matriks: { S: ['satu'], W: ['dua'], O: ['tiga'], T: ['empat'] }, saran: ['SO: x', 'WO: y', 'ST: z'] };
  const kas = { masuk: 10, keluar: 4, saldo: 6, jumlahTransaksi: 2 };
  const rekap = { rentang: '7', totalMasuk: 10, totalKeluar: 4, saldo: 6, transaksi: [] };
  const notulen = { id: 'nt-abc', topik: 'T', peserta: ['A'], poin: ['p'], tindakLanjut: [], tanggal: '2026-01-01', ts: 1 };
  const tugas = [{ id: 'tg-abc', judul: 'J', penanggung: 'P', deadline: '2026-01-05', prioritas: 'tinggi', selesai: false, dibuat: '2026-01-01', ts: 1, selesaiPada: null }];
  const grup = orgkerja.urutkanPrioritas(tugas, Date.parse('2026-01-03T00:00:00Z'));
  const lpj = orgkerja.lpjTemplate({ namaKegiatan: 'K', tanggal: 't' });
  const swotState = { langkah: 0, topik: { label: 'Kekuatan', petunjuk: 'isi' }, jawaban: { S: [], W: [], O: [], T: [] }, mulai: 1 };
  const pasangan = [
    ['formatPitchDeck', orgkerja.formatPitchDeck(deck)],
    ['formatSwotHasil', orgkerja.formatSwotHasil(hasil)],
    ['formatSwotStatus', orgkerja.formatSwotStatus(swotState)],
    ['formatKasSaldo', orgkerja.formatKasSaldo(kas)],
    ['formatKasRekap', orgkerja.formatKasRekap(rekap)],
    ['formatNotulen', orgkerja.formatNotulen(notulen)],
    ['formatTugas', orgkerja.formatTugas(tugas)],
    ['formatPrioritas', orgkerja.formatPrioritas(grup)],
    ['formatLpj', orgkerja.formatLpj(lpj)],
  ];
  for (const [nama, teksOut] of pasangan) {
    assert.match(teksOut, /◉/, `${nama} harus memakai bullet ◉`);
  }
  assert.equal(orgkerja.formatPitchDeck(null), '');
  assert.equal(orgkerja.formatSwotHasil(null), '');
  assert.equal(orgkerja.formatSwotStatus(null), '');
  assert.equal(orgkerja.formatKasSaldo(null), '');
  assert.equal(orgkerja.formatKasRekap(null), '');
  assert.equal(orgkerja.formatNotulen(null), '');
  assert.equal(orgkerja.formatTugas(null), '');
  assert.equal(orgkerja.formatPrioritas(null), '');
  assert.equal(orgkerja.formatLpj(null), '');
  assert.ok(orgkerja.formatTugas([]).includes('(tidak ada tugas aktif)'));
  assert.ok(orgkerja.formatPrioritas([]).includes('(tidak ada tugas aktif)'));
});
