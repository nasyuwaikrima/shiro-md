// Test markdown→HTML, surat advance, invoice PDF, dan simulasi KPR.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PDFDocument } from 'pdf-lib';

const { markdownToHtml } = await import('../../src/lib/md-html.js');
const { suratLamaran, suratUndangan, penawaranHarga } = await import('../../src/lib/surat-advance.js');
const { buatInvoicePdf } = await import('../../src/lib/invoice-pdf.js');
const { kpr, formatKpr } = await import('../../src/lib/kpr.js');

test('markdownToHtml: semua elemen dasar ter-render', () => {
  const md = [
    '# Judul',
    '',
    'Paragraf dengan **tebal** dan *miring* serta `kode`.',
    '',
    '```',
    'const x = 1;',
    '```',
    '',
    '- item satu',
    '- item dua',
    '',
    '1. langkah a',
    '2. langkah b',
    '',
    '> kutipan bijak',
    '',
    'Lihat [dokumen](https://contoh.id) ya.',
    '',
    '---',
    '',
    'Baris terakhir.',
  ].join('\n');
  const html = markdownToHtml(md, { title: 'Catatan' });
  assert.ok(html.startsWith('<!DOCTYPE html>'));
  assert.match(html, /<title>Catatan<\/title>/);
  assert.match(html, /<h1>Judul<\/h1>/);
  assert.match(html, /<strong>tebal<\/strong>/);
  assert.match(html, /<em>miring<\/em>/);
  assert.match(html, /<code>kode<\/code>/);
  assert.match(html, /<pre><code>const x = 1;<\/code><\/pre>/);
  assert.match(html, /<ul>\s*<li>item satu<\/li>\s*<li>item dua<\/li>\s*<\/ul>/);
  assert.match(html, /<ol>\s*<li>langkah a<\/li>\s*<li>langkah b<\/li>\s*<\/ol>/);
  assert.match(html, /<blockquote>kutipan bijak<\/blockquote>/);
  assert.match(html, /<a href="https:\/\/contoh\.id">dokumen<\/a>/);
  assert.match(html, /<hr>/);
  assert.match(html, /<p>Baris terakhir\.<\/p>/);
});

test('markdownToHtml: escape HTML membuat <script> aman', () => {
  const html = markdownToHtml('<script>alert("x")</script>');
  assert.ok(!html.includes('<script>alert'));
  assert.match(html, /&lt;script&gt;alert\(&quot;x&quot;\)&lt;\/script&gt;/);
  const judul = markdownToHtml('# aman', { title: '<b>' });
  assert.match(judul, /<title>&lt;b&gt;<\/title>/);
  assert.throws(() => markdownToHtml('   '), /Markdown kosong/);
});

test('suratLamaran: varian formal & singkat, validasi wajib', () => {
  const formal = suratLamaran({
    nama: 'Budi Santoso',
    posisi: 'Penjahit Senior',
    perusahaan: 'Konveksi Maju',
    pengalaman: '5 tahun di butik',
    telepon: '0812-3456-7890',
    tanggal: '2027-01-05',
  });
  assert.equal(formal.gaya, 'formal');
  assert.match(formal.teks, /\*SURAT LAMARAN KERJA\*/);
  assert.match(formal.teks, /Bapak\/Ibu HRD \*Konveksi Maju\*/);
  assert.match(formal.teks, /posisi \*Penjahit Senior\*/);
  assert.match(formal.teks, /Kontak  : 0812-3456-7890/);
  assert.match(formal.teks, /Selasa, 5 Januari 2027/);

  const singkat = suratLamaran({
    nama: 'Sari', posisi: 'Admin', perusahaan: 'Toko Kain', gaya: 'singkat',
  });
  assert.equal(singkat.gaya, 'singkat');
  assert.match(singkat.teks, /\*LAMARAN KERJA\*/);
  assert.ok(singkat.teks.length < formal.teks.length);

  assert.throws(() => suratLamaran(/** @type {any} */ ({ posisi: 'X', perusahaan: 'Y' })), /Nama wajib diisi/);
  assert.throws(
    () => suratLamaran(/** @type {any} */ ({ nama: 'Budi', perusahaan: 'Y' })),
    /Posisi wajib diisi/,
  );
  assert.throws(
    () => suratLamaran(/** @type {any} */ ({ nama: 'Budi', posisi: 'X' })),
    /Perusahaan wajib diisi/,
  );
});

test('suratUndangan: formal & singkat, validasi wajib', () => {
  const formal = suratUndangan({
    acara: 'Pembukaan Cabang',
    tujuan: 'Jumat, 8 Januari 2027',
    tanggal: '2027-01-08',
    waktu: '09.00 WIB',
    tempat: 'Jl. Merdeka 10',
    penyelenggara: 'Benangku',
  });
  assert.equal(formal.gaya, 'formal');
  assert.match(formal.teks, /\*UNDANGAN PEMBUKAAN CABANG\*/);
  assert.match(formal.teks, /Hari\/Tanggal : Jumat, 8 Januari 2027/);
  assert.match(formal.teks, /Waktu        : 09\.00 WIB/);
  assert.match(formal.teks, /Tempat       : Jl\. Merdeka 10/);
  assert.match(formal.teks, /\*Benangku\*/);

  const singkat = suratUndangan({
    acara: 'Arisan', tanggal: '2027-01-10', waktu: '13.00', tempat: 'Rumah Bu Ani',
    penyelenggara: 'Ibu Sari', gaya: 'singkat',
  });
  assert.equal(singkat.gaya, 'singkat');
  assert.match(singkat.teks, /◉ Waktu : Minggu, 10 Januari 2027, 13\.00/);
  assert.match(singkat.teks, /◉ Tempat: Rumah Bu Ani/);

  assert.throws(
    () => suratUndangan(/** @type {any} */ ({ tanggal: 'x', waktu: 'y', tempat: 'z', penyelenggara: 'p' })),
    /Nama acara wajib/,
  );
  assert.throws(
    () => suratUndangan(/** @type {any} */ ({ acara: 'a', waktu: 'y', tempat: 'z', penyelenggara: 'p' })),
    /Tanggal wajib diisi/,
  );
  assert.throws(
    () => suratUndangan(/** @type {any} */ ({ acara: 'a', tanggal: 'b', tempat: 'z', penyelenggara: 'p' })),
    /Waktu wajib diisi/,
  );
});

test('penawaranHarga: tabel teks, subtotal/diskon/PPN/total benar', () => {
  const hasil = penawaranHarga({
    toko: 'Konveksi Maju',
    tujuan: 'Toko Berkah',
    items: [
      { nama: 'Kaos polos', qty: 2, harga: 10_000 },
      { nama: 'Kemeja', qty: 3, harga: 20_000 },
    ],
    diskon: 10,
    ppn: true,
    catatan: 'Harga belum termasuk ongkir.',
  });
  assert.equal(hasil.subtotal, 80_000);
  assert.equal(hasil.total, 79_920); // 80.000 - 10% + PPN 11% dari 72.000
  assert.match(hasil.teks, /\*PENAWARAN HARGA\*/);
  assert.match(hasil.teks, /Kepada Yth\. \*Toko Berkah\*/);
  assert.match(hasil.teks, /Kaos polos/);
  assert.match(hasil.teks, /Rp 79\.920/);
  assert.match(hasil.teks, /Diskon 10% : -Rp 8\.000/);
  assert.match(hasil.teks, /PPN 11% : Rp 7\.920/);
  assert.match(hasil.teks, /Harga belum termasuk ongkir\./);

  const tanpaPpn = penawaranHarga({
    toko: 'A', tujuan: 'B', items: [{ nama: 'x', qty: 1, harga: 5_000 }],
  });
  assert.equal(tanpaPpn.total, 5_000);

  assert.throws(
    () => penawaranHarga({ toko: 'A', tujuan: 'B', items: [] }),
    /Minimal 1 item/,
  );
  assert.throws(
    () => penawaranHarga({ toko: 'A', tujuan: 'B', items: [{ nama: 'x', qty: 0, harga: 1_000 }] }),
    /Qty item ke-1/,
  );
  assert.throws(
    () => penawaranHarga(/** @type {any} */ ({ tujuan: 'B', items: [{ nama: 'x', qty: 1, harga: 1_000 }] })),
    /Nama toko wajib diisi/,
  );
});

test('buatInvoicePdf: buffer valid, bisa di-load ulang', async () => {
  const pdf = await buatInvoicePdf({
    toko: 'Konveksi Maju',
    kepada: 'Toko Berkah',
    items: [
      { nama: 'Kaos polos', qty: 10, harga: 25_000 },
      { nama: 'Kemeja flanel', qty: 5, harga: 60_000 },
    ],
    diskon: 5,
    catatan: 'Pembayaran transfer BCA.',
  });
  assert.ok(pdf instanceof Uint8Array);
  assert.ok(pdf.length > 1000, `ukuran ${pdf.length} harus > 1000`);
  assert.equal(Buffer.from(pdf.slice(0, 5)).toString(), '%PDF-');
  const doc = await PDFDocument.load(pdf);
  assert.equal(doc.getPageCount(), 1);
});

test('buatInvoicePdf: kwitansi LUNAS & validasi item', async () => {
  const kwitansi = await buatInvoicePdf(
    { toko: 'Toko Kain', kepada: 'Bu Ani', items: [{ nama: 'Katun premium', qty: 3, harga: 45_000 }] },
    { tipe: 'kwitansi' },
  );
  assert.equal(Buffer.from(kwitansi.slice(0, 5)).toString(), '%PDF-');
  const doc = await PDFDocument.load(kwitansi);
  assert.equal(doc.getPageCount(), 1);

  await assert.rejects(
    () => buatInvoicePdf(/** @type {any} */ ({ kepada: 'X', items: [{ nama: 'a', qty: 1, harga: 1 }] })),
    /Nama toko wajib/,
  );
  await assert.rejects(
    () => buatInvoicePdf(/** @type {any} */ ({ toko: 'A', items: [{ nama: 'a', qty: 1, harga: 1 }] })),
    /Kepada/,
  );
  await assert.rejects(
    () => buatInvoicePdf({ toko: 'A', kepada: 'B', items: [{ nama: ' ', qty: 1, harga: 1 }] }),
    /Nama item ke-1/,
  );
  await assert.rejects(
    () =>
      buatInvoicePdf(
        { toko: 'A', kepada: 'B', items: [{ nama: 'a', qty: 1, harga: 1_500_000_000 }] },
        { tipe: 'kwitansi' },
      ),
    /Harga item ke-1/,
  );
});

test('kpr: angsuran annuity sesuai rumus, kasus bunga 0% dan 12%', () => {
  const tanpaBunga = kpr(12_000_000, 0, 0, 1);
  assert.equal(tanpaBunga.pokok, 12_000_000);
  assert.equal(tanpaBunga.angsuran, 1_000_000);
  assert.equal(tanpaBunga.totalBunga, 0);
  assert.equal(tanpaBunga.totalBayar, 12_000_000);
  assert.equal(tanpaBunga.ringkasanTahunan.length, 1);
  assert.equal(tanpaBunga.ringkasanTahunan[0].sisa, 0);

  const berbunga = kpr(12_000_000, 0, 12, 1);
  const ekspektasi = Math.round((12_000_000 * 0.01) / (1 - Math.pow(1.01, -12)));
  assert.equal(berbunga.angsuran, ekspektasi);
  assert.equal(berbunga.ringkasanTahunan[0].sisa, 0);
  assert.ok(berbunga.totalBunga > 700_000 && berbunga.totalBunga < 900_000);

  const denganDp = kpr(100_000_000, 20, 6, 10);
  assert.equal(denganDp.dp, 20_000_000);
  assert.equal(denganDp.pokok, 80_000_000);
  assert.ok(denganDp.angsuran > 800_000 && denganDp.angsuran < 1_000_000);
  assert.equal(denganDp.ringkasanTahunan.at(-1)?.sisa, 0);
});

test('kpr: dua periode bunga (fix lalu floating)', () => {
  const hasil = kpr(24_000_000, 0, 12, 2, { bungaFloating: 6, tahunFloating: 1 });
  assert.equal(hasil.angsuranFloating != null, true);
  assert.equal(hasil.tahunFix, 1);
  assert.equal(hasil.ringkasanTahunan[0].bungaPersen, 12);
  assert.equal(hasil.ringkasanTahunan[1].bungaPersen, 6);
  assert.equal(hasil.ringkasanTahunan.at(-1)?.sisa, 0);
  assert.ok(hasil.totalBunga > 0);
  const teks = formatKpr(hasil);
  assert.match(teks, /🏠 \*Simulasi KPR\*/);
  assert.match(teks, /1 th pertama \(12% fix\)/);
  assert.match(teks, /floating\)/);
  assert.match(teks, /Th 2 \(bunga 6%\)/);

  const tanpaFloating = kpr(12_000_000, 10, 6, 2);
  assert.equal(tanpaFloating.angsuranFloating, null);
  assert.match(formatKpr(tanpaFloating), /◉ Angsuran\/bulan : Rp /);
  assert.equal(formatKpr(null), '');
});

test('kpr: validasi rentang angka', () => {
  assert.throws(() => kpr(500_000, 0, 5, 10), /Harga rumah harus angka/);
  assert.throws(() => kpr(120_000_000_001, 0, 5, 10), /Harga rumah harus angka/);
  assert.throws(() => kpr(50_000_000, -1, 5, 10), /DP harus 0-90/);
  assert.throws(() => kpr(50_000_000, 95, 5, 10), /DP harus 0-90/);
  assert.throws(() => kpr(50_000_000, 10, 31, 10), /Bunga tahunan harus 0-30/);
  assert.throws(() => kpr(50_000_000, 10, 5, 0), /Tenor harus 1-30/);
  assert.throws(() => kpr(50_000_000, 10, 5, 31), /Tenor harus 1-30/);
  assert.throws(
    () => kpr(50_000_000, 10, 5, 10, { bungaFloating: 40, tahunFloating: 3 }),
    /Bunga floating harus 0-30/,
  );
  assert.throws(
    () => kpr(50_000_000, 10, 5, 10, { bungaFloating: 7, tahunFloating: 10 }),
    /Tahun bunga fix harus/,
  );
});
