// Test fitur UMKM: profit reseller, langganan bulanan persisten, caption promo,
// nama usaha, katalog PDF, poster diskon, template CS, kalender konten, SOP,
// link wa.me + QR, BEP & target omzet, email penawaran.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { PDFDocument } from 'pdf-lib';
import { importWithTestData } from '../helper.js';

const { umkm } = await importWithTestData(['src/lib/umkm.js']);
const U = umkm;

const UID = '628111umkm@s.whatsapp.net';
const PNG_MAGIC = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

test('resellerProfit: laba per unit, total, margin, dan catatan sehat', () => {
  const h = U.resellerProfit({
    hargaJual: 100_000,
    hpp: 60_000,
    ongkirMasuk: 5_000,
    ongkirKeluar: 5_000,
    feePersen: 10,
    jumlah: 3,
  });
  assert.equal(h.labaPerUnit, 20_000);
  assert.equal(h.labaTotal, 60_000);
  assert.equal(h.marginPersen, 20);
  assert.match(h.catatan, /Sehat/);

  const minim = U.resellerProfit({ hargaJual: 50_000, hpp: 30_000 });
  assert.equal(minim.labaPerUnit, 20_000);
  assert.equal(minim.labaTotal, 20_000);
  assert.equal(minim.marginPersen, 40);
});

test('resellerProfit: kasus rugi, margin tipis, dan validasi rentang', () => {
  const rugi = U.resellerProfit({ hargaJual: 100_000, hpp: 95_000, ongkirKeluar: 10_000 });
  assert.equal(rugi.labaPerUnit, -5_000);
  assert.equal(rugi.labaTotal, -5_000);
  assert.equal(rugi.marginPersen, -5);
  assert.match(rugi.catatan, /Rugi/);

  const tipis = U.resellerProfit({ hargaJual: 100_000, hpp: 93_000 });
  assert.equal(tipis.marginPersen, 7);
  assert.match(tipis.catatan, /tipis/);

  assert.throws(() => U.resellerProfit({ hargaJual: 0, hpp: 0 }), /Harga jual harus/);
  assert.throws(() => U.resellerProfit({ hargaJual: 10_000_001, hpp: 0 }), /Harga jual harus/);
  assert.throws(() => U.resellerProfit({ hargaJual: 100, hpp: -1 }), /HPP harus/);
  assert.throws(() => U.resellerProfit({ hargaJual: 100, hpp: 0, feePersen: 51 }), /Fee marketplace harus/);
  assert.throws(() => U.resellerProfit({ hargaJual: 100, hpp: 0, ongkirMasuk: -5 }), /Ongkir masuk harus/);
  assert.throws(() => U.resellerProfit({ hargaJual: 100, hpp: 0, jumlah: 0 }), /Jumlah harus/);
});

test('langganan: siklus add → list → total → hapus, termasuk jatuh tempo WIB', () => {
  const a = U.langgananAdd(UID, { nama: 'Netflix Premium', harga: 186_000, tanggalTagih: 5 });
  assert.match(a.ref, /^lg-[0-9a-f]{5}$/);
  assert.equal(a.aktif, true);
  U.langgananAdd(UID, { nama: 'Server VPS', harga: 50_000, tanggalTagih: 20 });
  U.langgananAdd(UID, { nama: 'Canva Pro', harga: 25_000, tanggalTagih: 10, aktif: false });

  assert.equal(U.langgananList(UID).length, 3);

  // now = 10 Januari 2027 → Server VPS (tgl 20) lebih dekat daripada Netflix (tgl 5, bulan depan)
  const now = Date.UTC(2027, 0, 10);
  const rekap = U.langgananTotal(UID, now);
  assert.equal(rekap.total, 236_000);
  assert.equal(rekap.jumlahAktif, 2);
  assert.equal(rekap.jumlahNonaktif, 1);
  assert.equal(rekap.jatuhTempo.nama, 'Server VPS');
  assert.equal(rekap.jatuhTempo.hariLagi, 10);
  assert.equal(rekap.jatuhTempo.tanggal, '2027-01-20');

  const bulanDepan = U.langgananTotal(UID, Date.UTC(2027, 0, 25));
  assert.equal(bulanDepan.jatuhTempo.nama, 'Netflix Premium');
  assert.equal(bulanDepan.jatuhTempo.tanggal, '2027-02-05');
  assert.equal(bulanDepan.jatuhTempo.hariLagi, 11);

  assert.equal(U.langgananHapus(UID, 'netflix premium'), true); // ref nama, case-insensitive
  assert.equal(U.langgananHapus(UID, 'lg-tidakada'), false);
  const sisa = U.langgananTotal(UID, now);
  assert.equal(sisa.jumlahAktif, 1);
  assert.equal(sisa.total, 50_000);
});

test('langganan: persisten di umkm.json namespaced lang:<userId>, maks 30, validasi', () => {
  const file = path.join(process.env.SHIRO_DATA_DIR || '', 'umkm.json');
  assert.ok(fs.existsSync(file), 'umkm.json harus ada di disk');
  const db = JSON.parse(fs.readFileSync(file, 'utf8'));
  assert.ok(Array.isArray(db[`lang:${UID}`]));
  assert.ok(db[`lang:${UID}`].some((l) => l.nama === 'Server VPS'));

  const U2 = '628222lang@s.whatsapp.net';
  for (let i = 0; i < 30; i++) {
    U.langgananAdd(U2, { nama: `Langganan ${i}`, harga: 10_000, tanggalTagih: 15 });
  }
  assert.equal(U.langgananList(U2).length, 30);
  assert.throws(
    () => U.langgananAdd(U2, { nama: 'Kelebihan', harga: 10_000, tanggalTagih: 15 }),
    /Maksimal 30 langganan/,
  );

  assert.throws(() => U.langgananAdd(U2, { nama: '', harga: 10_000, tanggalTagih: 15 }), /Nama langganan wajib/);
  assert.throws(() => U.langgananAdd(U2, { nama: 'X', harga: -1, tanggalTagih: 15 }), /Harga langganan harus/);
  assert.throws(() => U.langgananAdd(U2, { nama: 'X', harga: 10_000, tanggalTagih: 29 }), /Tanggal tagih harus/);
  assert.throws(() => U.langgananTotal(''), /ID pengguna wajib/);
});

test('captionPromo: 3 varian, tiga gaya berbeda, CTA & validasi', () => {
  const lucu = U.captionPromo({ produk: 'Seblak Ceker', harga: 15_000, promo: 'Gratis kerupuk', gaya: 'lucu' });
  assert.equal(lucu.gaya, 'lucu');
  assert.equal(lucu.captions.length, 3);
  for (const c of lucu.captions) {
    assert.ok(c.includes('Seblak Ceker'));
    assert.ok(c.includes('Rp 15.000'));
    assert.ok(c.includes('Gratis kerupuk'));
    assert.match(c, /chat|DM|order/i);
  }

  const formal = U.captionPromo({ produk: 'Jasa Desain Logo', gaya: 'formal' });
  const keras = U.captionPromo({ produk: 'Jasa Desain Logo', gaya: 'hard-selling' });
  assert.equal(formal.captions.length, 3);
  assert.equal(keras.captions.length, 3);
  assert.notEqual(JSON.stringify(lucu.captions), JSON.stringify(formal.captions));
  assert.notEqual(JSON.stringify(formal.captions), JSON.stringify(keras.captions));

  const defaultGaya = U.captionPromo({ produk: 'Kaos Polos' });
  assert.equal(defaultGaya.gaya, 'lucu');

  assert.throws(() => U.captionPromo({ produk: '' }), /Nama produk wajib/);
  assert.throws(() => U.captionPromo({ produk: 'x'.repeat(61) }), /maksimal 60 karakter/);
  assert.throws(() => U.captionPromo({ produk: 'A', harga: -5 }), /Harga harus/);
  assert.throws(() => U.captionPromo({ produk: 'A', gaya: 'ngawur' }), /Gaya caption.*lucu, formal, hard-selling/);
});

test('namaUsaha: 6 ide per jenis (nama memuat tema) + jenis invalid', () => {
  for (const jenis of [...U.JENIS_USAHA, undefined]) {
    const ideas = U.namaUsaha('Seblak Kuah', jenis);
    assert.equal(ideas.length, 6);
    const nama = new Set(ideas.map((i) => i.nama));
    assert.equal(nama.size, 6);
    for (const it of ideas) {
      assert.ok(it.nama.toLowerCase().includes('seblak kuah'), it.nama);
      assert.ok(it.tagline.length > 10);
    }
  }

  assert.throws(() => U.namaUsaha('Seblak', 'crypto'), /Jenis usaha "crypto".*makanan, fashion, jasa, teknologi/);
  assert.throws(() => U.namaUsaha(''), /Tema nama usaha wajib/);
  assert.throws(() => U.namaUsaha('x'.repeat(41)), /maksimal 40 karakter/);
});

test('katalogPdf: magic %PDF-, bisa dibuka PDFDocument, validasi item', async () => {
  const pdf = await U.katalogPdf(
    [
      { nama: 'Kaos Polos Cotton', harga: 50_000, desk: 'Cotton combed 30s, jahitan rantai, tersedia 8 warna.' },
      { nama: 'Sambal Bawang 200g', harga: 25_000, desk: 'Level 1-5, tanpa pengawet.' },
      { nama: 'Jasa Desain Feed IG', harga: 150_000 },
    ],
    { toko: 'Toko Sejahtera' },
  );
  assert.ok(pdf instanceof Uint8Array);
  assert.equal(Buffer.from(pdf).subarray(0, 5).toString('latin1'), '%PDF-');
  const doc = await PDFDocument.load(pdf);
  assert.ok(doc.getPageCount() >= 1);
  assert.ok(doc.getPageCount() <= 3);

  const banyak = Array.from({ length: 40 }, (_, i) => ({ nama: `Produk nomor ${i + 1}`, harga: (i + 1) * 1000 }));
  const pdf40 = await U.katalogPdf(banyak);
  const doc40 = await PDFDocument.load(pdf40);
  assert.ok(doc40.getPageCount() >= 2, '40 item harus multi-halaman');

  await assert.rejects(() => U.katalogPdf([]), /Minimal 1 item/);
  await assert.rejects(
    () => U.katalogPdf(Array.from({ length: 41 }, () => ({ nama: 'x', harga: 1000 }))),
    /Maksimal 40 item/,
  );
  await assert.rejects(() => U.katalogPdf([{ nama: '', harga: 1000 }]), /Nama item ke-1 wajib/);
  await assert.rejects(() => U.katalogPdf([{ nama: 'A', harga: -1 }]), /Harga item ke-1 harus/);
  await assert.rejects(() => U.katalogPdf('bukan array'), /wajib berupa array/);
});

test('posterDiskon: PNG 1080×1350 valid, warna invalid ditolak', async () => {
  const res = await U.posterDiskon({ judul: 'Flash Sale Seblak Level 5', diskonPersen: 50, toko: 'Kedai Bu Sri', warna: 'hijau' });
  const meta = await sharp(res.buffer).metadata();
  assert.equal(meta.format, 'png');
  assert.equal(meta.width, U.UMKM_POSTER_LEBAR);
  assert.equal(meta.height, U.UMKM_POSTER_TINGGI);
  assert.equal(res.diskonPersen, 50);

  const def = await U.posterDiskon({ judul: 'Promo Gajian', diskonPersen: 25 });
  const metaDef = await sharp(def.buffer).metadata();
  assert.equal(metaDef.format, 'png');

  await assert.rejects(() => U.posterDiskon({ judul: '', diskonPersen: 10 }), /Judul poster wajib/);
  await assert.rejects(() => U.posterDiskon({ judul: 'x'.repeat(61), diskonPersen: 10 }), /maksimal 60 karakter/);
  await assert.rejects(() => U.posterDiskon({ judul: 'A', diskonPersen: 0 }), /Diskon harus angka 1-99/);
  await assert.rejects(() => U.posterDiskon({ judul: 'A', diskonPersen: 100 }), /Diskon harus angka 1-99/);
  await assert.rejects(
    () => U.posterDiskon({ judul: 'A', diskonPersen: 10, warna: 'rainbow' }),
    /Warna poster "rainbow".*merah, jingga, hijau, biru, ungu, pink/,
  );
});

test('csTemplate: lookup substring + error dengan daftar situasi', () => {
  const resi = U.csTemplate('resi');
  assert.equal(resi.situasi, 'resi');
  assert.match(resi.teks, /Resi\s*:/i);
  assert.ok(resi.catatan.length > 10);

  const rusak = U.csTemplate('barang rusak');
  assert.equal(rusak.situasi, 'komplain');
  assert.match(rusak.teks, /mohon maaf/i);

  assert.equal(U.csTemplate('halo').situasi, 'sapaan');
  assert.equal(U.csTemplate('konfirmasi pesanan').situasi, 'konfirmasi pesanan');
  assert.equal(U.csTemplate('nego').situasi, 'minta diskon');
  assert.equal(U.csTemplate('makasih').situasi, 'terima kasih');

  assert.throws(() => U.csTemplate('mau refund dong'), /Situasi CS.*tidak dikenal.*sapaan.*terima kasih/);
  assert.throws(() => U.csTemplate(''), /tidak dikenal/);
  assert.ok(U.CS_SITUASI.length >= 10);
});

test('kontenKalender: 8-12 ide dengan tanggal spesifik + bulan/jenis invalid', () => {
  const nov = U.kontenKalender({ bulan: 11, jenisUsaha: 'makanan' });
  assert.equal(nov.bulan, 11);
  assert.equal(nov.namaBulan, 'November');
  assert.ok(nov.items.length >= 8 && nov.items.length <= 12);
  const sebelas = nov.items.find((it) => it.tanggal === 11);
  assert.ok(sebelas, 'harus ada ide 11.11');
  assert.equal(sebelas.jenis, 'promo');
  assert.match(sebelas.ide, /11\.11/);
  for (let i = 1; i < nov.items.length; i++) {
    assert.ok(nov.items[i].tanggal > nov.items[i - 1].tanggal);
  }
  const jenisAda = new Set(nov.items.map((it) => it.jenis));
  for (const j of ['promo', 'edukasi', 'behind the scene', 'testimoni']) {
    assert.ok(jenisAda.has(j), `jenis ${j} harus muncul`);
  }

  const des = U.kontenKalender({ bulan: 12 });
  assert.ok(des.items.some((it) => it.tanggal === 12 && it.jenis === 'promo'));
  assert.ok(des.items.length <= 12);

  assert.throws(() => U.kontenKalender({ bulan: 0 }), /Bulan harus angka 1-12/);
  assert.throws(() => U.kontenKalender({ bulan: 13 }), /Bulan harus angka 1-12/);
  assert.throws(() => U.kontenKalender({ bulan: 1, jenisUsaha: 'crypto' }), /Jenis usaha "crypto".*makanan.*umum/);
});

test('sopTemplate: bank 6 SOP lengkap langkah & catatan + error daftar', () => {
  assert.equal(U.SOP_JENIS.length, 6);
  for (const jenis of U.SOP_JENIS) {
    const sop = U.sopTemplate(jenis);
    assert.equal(sop.jenis, jenis);
    assert.ok(sop.judul.length > 5);
    assert.ok(sop.langkah.length >= 5, jenis);
    assert.ok(sop.catatan.length >= 1, jenis);
  }
  const chat = U.sopTemplate('chat');
  assert.equal(chat.jenis, 'cs-chat');

  assert.throws(() => U.sopTemplate('ngawur'), /Jenis SOP "ngawur" tidak dikenal.*kemas-kirim.*produksi/);
  assert.throws(() => U.sopTemplate(''), /tidak dikenal/);
});

test('waLink: normalisasi 0→62, url benar, QR PNG, nomor invalid ditolak', async () => {
  const res = U.waLink({ nomor: '081234567890', pesan: 'Halo, mau tanya katalog' });
  assert.equal(res.url, `https://wa.me/6281234567890?text=${encodeURIComponent('Halo, mau tanya katalog')}`);
  const qr = await res.qr;
  assert.ok(Buffer.isBuffer(qr));
  assert.ok(qr.subarray(0, 8).equals(PNG_MAGIC), 'QR harus PNG');

  const norm = U.waLink({ nomor: '628123456789' });
  assert.equal(norm.url, 'https://wa.me/628123456789');
  const tanpaPesan = await norm.qr;
  assert.ok(tanpaPesan.subarray(0, 4).toString('latin1'), 'PNG');

  assert.throws(() => U.waLink({ nomor: '08' }), /Nomor WA wajib 9-15 digit/);
  assert.throws(() => U.waLink({ nomor: '' }), /Nomor WA wajib 9-15 digit/);
  assert.throws(() => U.waLink({ nomor: '12345' }), /Nomor WA wajib 9-15 digit/);
  assert.throws(
    () => U.waLink({ nomor: '081234567890', pesan: 'x'.repeat(501) }),
    /Pesan maksimal 500 karakter/,
  );
});

test('bepHitung: kasus manual 1jt/10rb/6rb → 250 unit + error margin negatif', () => {
  const h = U.bepHitung({ biayaTetap: 1_000_000, hargaJual: 10_000, biayaVariabel: 6_000 });
  assert.equal(h.kontribusi, 4_000);
  assert.equal(h.bepUnit, 250);
  assert.equal(h.bepRupiah, 2_500_000);
  assert.equal(h.marginKontribusi, 40);

  const pembulatan = U.bepHitung({ biayaTetap: 1_000_001, hargaJual: 10_000, biayaVariabel: 6_000 });
  assert.equal(pembulatan.bepUnit, 251, 'BEP dibulatkan ke atas');

  assert.throws(
    () => U.bepHitung({ biayaTetap: 1_000_000, hargaJual: 5_000, biayaVariabel: 6_000 }),
    /Harga jual harus lebih besar dari biaya variabel/,
  );
  assert.throws(
    () => U.bepHitung({ biayaTetap: 1_000_000, hargaJual: 6_000, biayaVariabel: 6_000 }),
    /Harga jual harus lebih besar dari biaya variabel/,
  );
  assert.throws(() => U.bepHitung({ biayaTetap: -1, hargaJual: 10_000, biayaVariabel: 6_000 }), /Biaya tetap harus/);
  assert.throws(() => U.bepHitung({ biayaTetap: 0, hargaJual: 0, biayaVariabel: 0 }), /Harga jual harus/);
});

test('omzetTarget: target bulan depan + kenaikan + validasi', () => {
  const h = U.omzetTarget({ omzetBulan: 10_000_000, targetPersen: 20 });
  assert.equal(h.target, 12_000_000);
  assert.equal(h.kenaikan, 2_000_000);
  assert.equal(h.targetPersen, 20);

  const turun = U.omzetTarget({ omzetBulan: 10_000_000, targetPersen: -10 });
  assert.equal(turun.target, 9_000_000);
  assert.equal(turun.kenaikan, -1_000_000);

  assert.throws(() => U.omzetTarget({ omzetBulan: -1, targetPersen: 10 }), /Omzet bulan ini harus/);
  assert.throws(() => U.omzetTarget({ omzetBulan: 1000, targetPersen: 501 }), /Target persen harus/);
});

test('emailPenawaran: subject, salam, body bernomor, closing lengkap', () => {
  const e = U.emailPenawaran({
    pengirim: 'CV Maju Jaya',
    penerima: 'PT Sejahtera Abadi',
    topik: 'pengadaan seragam kantor',
    poin: ['Harga grosir mulai Rp 85.000/pcs', 'Pengerjaan 7 hari kerja', 'Gratis sampel bahan'],
  });
  assert.equal(e.subject, 'Penawaran Kerja Sama: pengadaan seragam kantor');
  assert.ok(e.salam.includes('PT Sejahtera Abadi'));
  assert.ok(e.body.includes('CV Maju Jaya'));
  assert.ok(e.body.includes('1. Harga grosir mulai Rp 85.000/pcs'));
  assert.ok(e.body.includes('2. Pengerjaan 7 hari kerja'));
  assert.ok(e.body.includes('3. Gratis sampel bahan'));
  assert.ok(e.closing.includes('Hormat kami'));
  assert.ok(e.closing.includes('CV Maju Jaya'));
  assert.ok(e.teks.includes(e.subject.includes('Penawaran') ? 'Yth. Bapak/Ibu' : 'x'));
  assert.ok(e.teks.includes(e.salam) && e.teks.includes(e.closing));

  assert.throws(() => U.emailPenawaran({ pengirim: '', penerima: 'B', topik: 'C', poin: ['x'] }), /Nama pengirim wajib/);
  assert.throws(() => U.emailPenawaran({ pengirim: 'A', penerima: '', topik: 'C', poin: ['x'] }), /Nama penerima wajib/);
  assert.throws(() => U.emailPenawaran({ pengirim: 'A', penerima: 'B', topik: '', poin: ['x'] }), /Topik penawaran wajib/);
  assert.throws(() => U.emailPenawaran({ pengirim: 'A', penerima: 'B', topik: 'C', poin: [] }), /Minimal 1 poin/);
  assert.throws(
    () => U.emailPenawaran({ pengirim: 'A', penerima: 'B', topik: 'C', poin: Array.from({ length: 11 }, () => 'p') }),
    /Maksimal 10 poin/,
  );
  assert.throws(() => U.emailPenawaran({ pengirim: 'A', penerima: 'B', topik: 'C', poin: ['  '] }), /Poin ke-1 wajib/);
});

test('format*: bullet ◉, kosong untuk null, dan teks kunci tampil', () => {
  assert.equal(U.formatResellerProfit(null), '');
  assert.match(U.formatResellerProfit(U.resellerProfit({ hargaJual: 100_000, hpp: 60_000 })), /◉.*Margin/);

  assert.match(U.formatLangganan(U.langgananList(UID)), /◉ `lg-/);
  assert.match(U.formatLangganan([]), /\(kosong\)/);
  const rekap = U.langgananTotal(UID, Date.UTC(2027, 0, 10));
  assert.match(U.formatLanggananTotal(rekap), /Total bulanan: Rp /);
  assert.match(U.formatLanggananTotal(rekap), /Jatuh tempo terdekat/);

  const cap = U.formatCaption(U.captionPromo({ produk: 'Kaos', gaya: 'lucu' }));
  assert.match(cap, /Caption Promo — gaya lucu/);
  assert.match(cap, /Varian 2/);

  assert.match(U.formatNamaUsaha(U.namaUsaha('Kopi')), /Ide Nama Usaha/);
  assert.match(U.formatNamaUsaha(U.namaUsaha('Kopi')), /— .{10,}/);

  assert.match(U.formatCs(U.csTemplate('resi')), /Template CS — resi/);
  const kal = U.formatKontenKalender(U.kontenKalender({ bulan: 11 }));
  assert.match(kal, /Kalender Konten — November/);
  assert.match(kal, /◉ 2 November/);
  assert.match(U.formatSop(U.sopTemplate('kemas-kirim')), /1\. Cek pesanan/);
  assert.match(U.formatSop(U.sopTemplate('retur')), /6\. /);
  assert.match(U.formatWaLink(U.waLink({ nomor: '081234567890', pesan: 'Hai' })), /https:\/\/wa\.me\/6281234567890/);
  assert.match(U.formatBep(U.bepHitung({ biayaTetap: 1_000_000, hargaJual: 10_000, biayaVariabel: 6_000 })), /250 unit/);
  assert.match(U.formatOmzetTarget(U.omzetTarget({ omzetBulan: 10_000_000, targetPersen: 20 })), /\+20%/);
  assert.match(U.formatEmailPenawaran(U.emailPenawaran({
    pengirim: 'A',
    penerima: 'B',
    topik: 'C',
    poin: ['p1'],
  })), /Penawaran Kerja Sama: C/);
});
