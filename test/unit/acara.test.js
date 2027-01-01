// Test fitur acara komunitas (src/lib/acara.js): twibbon PNG, tracker donasi
// persisten, checklist panitia persisten, panduan MC, proposal sponsorship,
// kalkulator biaya, surat izin keramaian PDF, QR check-in + buku hadir, dan
// papan informasi event persisten.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import sharp from 'sharp';
import { importWithTestData } from '../helper.js';

const { acara } = await importWithTestData(['src/lib/acara.js']);

const G1 = '120363acara1@g.us';
const G2 = '120363acara2@g.us';

const png10 = await sharp({
  create: { width: 10, height: 10, channels: 3, background: '#ff0000' },
}).png().toBuffer();

const adaPng = (b) => b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47;

test('donasi: set → masuk → status (persen, top donatur, sisa hari tenggat)', () => {
  acara.donasiSet(G1, { tujuan: 'Renovasi musala', targetRupiah: 1_000_000, tenggat: '2030-01-01' });
  acara.donasiMasuk(G1, 'Budi', 150_000);
  acara.donasiMasuk(G1, 'Ani', 100_000, '2026-12-31');
  acara.donasiMasuk(G1, 'budi', 50_000);
  const s = acara.donasiStatus(G1);
  assert.equal(s.terkumpul, 300_000);
  assert.equal(s.persen, 30);
  assert.equal(s.sisa, 700_000);
  assert.equal(s.jumlahDonasi, 3);
  assert.equal(s.top[0].nama, 'Budi');
  assert.equal(s.top[0].total, 200_000);
  assert.equal(s.top.length, 2);
  assert.ok(s.sisaHari > 0);
  assert.match(s.teks, /Rp 1\.000\.000/);
  assert.match(s.teks, /\(30%\)/);
  assert.match(s.teks, /H-\d+/);
  assert.match(s.teks, /1\. Budi — Rp 200\.000/);
});

test('donasi: validasi, hapus, dan file donasi.json terbentuk', () => {
  assert.throws(() => acara.donasiMasuk('120363belum@g.us', 'Budi', 10_000), /Belum ada target donasi/);
  assert.throws(() => acara.donasiStatus('120363belum@g.us'), /Belum ada target donasi/);
  assert.throws(() => acara.donasiSet(G1, { tujuan: 'x', targetRupiah: 100 }), /Target rupiah harus angka/);
  assert.throws(() => acara.donasiMasuk(G1, '', 10_000), /Nama donatur wajib/);
  assert.throws(() => acara.donasiMasuk(G1, 'Budi', 0), /Nominal donasi harus angka/);
  assert.throws(() => acara.donasiSet(G1, { tujuan: 'y', targetRupiah: 1_000_000, tenggat: '30-01-2030' }), /Tenggat harus format YYYY-MM-DD/);
  const h = acara.donasiHapus(G1);
  assert.equal(h.dihapus, true);
  assert.equal(h.tujuan, 'Renovasi musala');
  assert.throws(() => acara.donasiStatus(G1), /Belum ada target donasi/);
  assert.throws(() => acara.donasiHapus(G1), /Tidak ada donasi aktif/);
  assert.ok(existsSync(join(process.env.SHIRO_DATA_DIR ?? '', 'donasi.json')));
});

test('panitia: tugas → list (belum dulu) → selesai → hapus + error id', () => {
  const t1 = acara.panitiaTugas(G1, { tugas: 'Venue', penanggung: 'Budi', tenggat: '2026-05-01' });
  const t2 = acara.panitiaTugas(G1, { tugas: 'Konsumsi', penanggung: 'Ani' });
  assert.equal(t1.id, 1);
  assert.equal(t2.selesai, false);
  let l = acara.panitiaList(G1);
  assert.equal(l.belum.length, 2);
  assert.equal(l.selesai.length, 0);
  assert.match(l.teks, /\[ \] Venue — Budi \(tenggat 1 Mei 2026\)/);
  const s1 = acara.panitiaSelesai(G1, 1);
  assert.equal(s1.selesai.tugas, 'Venue');
  l = acara.panitiaList(G1);
  assert.equal(l.belum.length, 1);
  assert.equal(l.selesai.length, 1);
  assert.match(l.teks, /\[ \] Konsumsi — Ani/);
  assert.match(l.teks, /\[✓\] Venue — Budi/);
  const h = acara.panitiaHapus(G1, 2);
  assert.equal(h.dihapus.tugas, 'Konsumsi');
  assert.equal(h.sisa, 1);
  assert.equal(acara.panitiaList(G1).belum.length, 0);
  assert.throws(() => acara.panitiaSelesai(G1, 99), /tidak ditemukan/);
  assert.throws(() => acara.panitiaHapus(G1, 99), /tidak ditemukan/);
  assert.throws(() => acara.panitiaTugas(G1, { tugas: 'Sound', penanggung: '' }), /Penanggung jawab wajib/);
  assert.throws(() => acara.panitiaTugas(G1, { tugas: 'Sound', penanggung: 'Ani', tenggat: '2026-02-30' }), /bukan tanggal nyata/);
  assert.ok(existsSync(join(process.env.SHIRO_DATA_DIR ?? '', 'panitia.json')));
});

test('panitiaBank: 7 tugas standar tersedia', () => {
  const b = acara.panitiaBank();
  assert.equal(b.bank.length, 7);
  const nama = b.bank.map((x) => x.tugas);
  for (const w of ['Venue', 'Konsumsi', 'Dokumentasi', 'Sound', 'Transport', 'Surat izin', 'Banner']) {
    assert.ok(nama.includes(w), `bank harus memuat ${w}`);
  }
  assert.match(b.teks, /Surat izin/);
});

test('twibbonBuat: PNG 1080px magic bytes; validasi input gambar & warna', async () => {
  const out = await acara.twibbonBuat(png10, { judul: 'Kajian Rutin Bulanan', teksBawah: 'Masjid Al-Ikhlas' });
  assert.ok(Buffer.isBuffer(out));
  assert.ok(adaPng(out));
  const meta = await sharp(out).metadata();
  assert.equal(meta.width, 1080);
  assert.equal(meta.height, 1080);
  await assert.rejects(() => acara.twibbonBuat(Buffer.from('bukan gambar'), { judul: 'x' }), /bukan gambar yang valid/);
  await assert.rejects(() => acara.twibbonBuat('bukan buffer', { judul: 'x' }), /wajib Buffer gambar/);
  await assert.rejects(() => acara.twibbonBuat(png10, { judul: '' }), /Judul acara wajib/);
  await assert.rejects(() => acara.twibbonBuat(png10, { judul: 'x', warna: 'merah' }), /Warna harus kode hex/);
});

test('mcPanduan: 4 jenis rundown 6-8 segmen + pembuka/transisi/tips; jenis salah ditolak', () => {
  for (const j of acara.MC_JENIS) {
    const m = acara.mcPanduan(j);
    assert.ok(m.rundown.length >= 6 && m.rundown.length <= 8, `rundown ${j} harus 6-8 segmen`);
    assert.equal(m.rundown.reduce((t, s) => t + s.durasiMenit, 0), m.totalMenit);
    assert.ok(m.pembuka.length > 30);
    assert.ok(m.transisi.length > 30);
    assert.ok(m.tips.length >= 3);
    assert.match(m.teks, /Panduan MC/);
    assert.match(m.teks, /Tips suara/);
    assert.match(m.teks, /Panduan contoh/);
  }
  assert.equal(acara.mcPanduan().jenis, 'pengajian');
  assert.equal(acara.mcPanduan('NIKAHAN').jenis, 'pernikahan');
  assert.throws(() => acara.mcPanduan('wedding party'), /tidak dikenal/);
});

test('sponsorshipBuat: proposal lengkap (paket, kontak, placeholder); validasi', () => {
  const s = acara.sponsorshipBuat({
    acara: 'Seminar Keuangan Syariah',
    tanggal: '2026-05-10',
    tempat: 'Aula Masjid Al-Ikhlas',
    targetPengunjung: 500,
    paket: [{ nama: 'Paket A', harga: 1_500_000 }, { nama: 'Paket B', harga: 3_000_000 }],
  });
  assert.match(s.teks, /PROPOSAL SPONSORSHIP/);
  assert.match(s.teks, /Seminar Keuangan Syariah/);
  assert.match(s.teks, /10 Mei 2026/);
  assert.match(s.teks, /500 orang/);
  assert.match(s.teks, /Paket A/);
  assert.match(s.teks, /Rp 1\.500\.000/);
  assert.match(s.teks, /Kontak Penyelenggara/);
  assert.match(s.teks, /Template awal/);
  const k = acara.sponsorshipBuat({ acara: 'X', tanggal: '2026-05-10', tempat: 'Y' });
  assert.match(k.teks, /belum ada paket/);
  assert.equal(k.targetPengunjung, null);
  assert.throws(() => acara.sponsorshipBuat({ acara: 'X', tanggal: 'bukan tanggal', tempat: 'Y' }), /YYYY-MM-DD/);
  assert.throws(() => acara.sponsorshipBuat({ acara: 'X', tanggal: '2026-05-10', tempat: 'Y', paket: [{ nama: 'A', harga: -5 }] }), /Harga paket ke-1/);
});

test('biayaAcaraKalk: total, buffer 10%, per peserta, iuran saran; validasi', () => {
  const k = acara.biayaAcaraKalk({
    jumlahPeserta: 100,
    komponen: [{ nama: 'Venue', total: 1_500_000 }, { nama: 'Konsumsi', total: 2_500_000 }],
  });
  assert.equal(k.total, 4_000_000);
  assert.equal(k.buffer10, 400_000);
  assert.equal(k.totalDenganBuffer, 4_400_000);
  assert.equal(k.perPeserta, 40_000);
  assert.equal(k.iuranSaran, 44_000);
  assert.match(k.teks, /Rp 4\.400\.000/);
  assert.match(k.teks, /Rp 40\.000/);
  assert.throws(() => acara.biayaAcaraKalk({ jumlahPeserta: 100, komponen: [] }), /Komponen biaya wajib/);
  assert.throws(() => acara.biayaAcaraKalk({ jumlahPeserta: 0, komponen: [{ nama: 'A', total: 1 }] }), /Jumlah peserta harus angka/);
  assert.throws(() => acara.biayaAcaraKalk({ jumlahPeserta: 10, komponen: [{ nama: '', total: 1 }] }), /Nama komponen ke-1/);
});

test('biayaAcaraRencana: 5 komponen umum, estimasi per orang → total', () => {
  const r = acara.biayaAcaraRencana(50);
  assert.deepEqual(r.komponen.map((k) => k.nama), ['venue', 'konsumsi', 'dokumentasi', 'souvenir', 'lainnya']);
  assert.equal(r.komponen[1].total, 25_000 * 50);
  assert.equal(r.total, 3_000_000);
  assert.equal(r.buffer10, 300_000);
  assert.equal(r.perPeserta, 60_000);
  assert.equal(r.iuranSaran, 66_000);
  assert.match(r.teks, /Rp 3\.000\.000/);
  assert.match(r.teks, /konsumsi — Rp 25\.000\/orang/);
  assert.match(r.teks, /Estimasi edukasi 2025/);
});

test('izinKeramaianPdf: magic bytes %PDF, nama file slug; validasi wajib', async () => {
  const out = await acara.izinKeramaianPdf({
    namaAcara: 'Kajian Rutin Bulanan',
    tanggal: '2026-05-10',
    tempat: 'Aula Masjid Al-Ikhlas',
    penyelenggara: 'IKATAN Remaja Masjid Al-Ikhlas',
    ketua: 'Budi Santoso',
    jumlahPeserta: 150,
  });
  assert.ok(Buffer.isBuffer(out.buffer));
  assert.equal(out.buffer[0], 0x25);
  assert.equal(out.buffer[1], 0x50);
  assert.equal(out.buffer[2], 0x44);
  assert.equal(out.buffer[3], 0x46);
  assert.match(out.nama, /^surat-izin-keramaian-kajian-rutin.*\.pdf$/);
  assert.ok(out.buffer.length > 1000);
  await assert.rejects(
    () => acara.izinKeramaianPdf({ namaAcara: 'X', tanggal: '2026-05-10', tempat: 'Y', penyelenggara: 'Z', ketua: '', jumlahPeserta: 10 }),
    /Nama ketua panitia wajib/,
  );
  await assert.rejects(
    () => acara.izinKeramaianPdf({ namaAcara: 'X', tanggal: '2026-05-10', tempat: 'Y', penyelenggara: 'Z', ketua: 'A', jumlahPeserta: 0 }),
    /Jumlah peserta harus angka/,
  );
});

test('qrCheckin: PNG buffer, payload roundtrip, dan penolakan payload asing', async () => {
  const png = await acara.qrCheckinBuat(G1, 'Budi Santoso');
  assert.ok(Buffer.isBuffer(png));
  assert.ok(adaPng(png));
  const payload = acara.qrCheckinPayload(G1, 'Budi Santoso', 'meja-2');
  assert.equal(payload, `SHIRO-ACARA:${G1}:Budi Santoso:meja-2`);
  const v = acara.qrCheckinValid(payload, G1);
  assert.equal(v.valid, true);
  assert.equal(v.nama, 'Budi Santoso');
  assert.equal(v.data, 'meja-2');
  assert.equal(acara.qrCheckinValid(payload, '120363lain@g.us').valid, false);
  assert.equal(acara.qrCheckinValid('acak sekali', G1).valid, false);
  assert.equal(acara.qrCheckinValid('SHIRO-ACARA:', G1).valid, false);
  await assert.rejects(() => acara.qrCheckinBuat(G1, 'Bu di: nama'), /titik dua/);
  await assert.rejects(() => acara.qrCheckinBuat(G1, ''), /Nama check-in wajib/);
});

test('checkinCatat: tandai hadir, dedup nama sama, total; file acaraqr.json', () => {
  const a = acara.checkinCatat(G1, 'Budi Santoso');
  assert.equal(a.sudah, false);
  assert.equal(a.totalHadir, 1);
  const b = acara.checkinCatat(G1, 'budi santoso');
  assert.equal(b.sudah, true);
  assert.equal(b.totalHadir, 1);
  const c = acara.checkinCatat(G1, 'Ani');
  assert.equal(c.totalHadir, 2);
  assert.match(c.teks, /Total hadir : 2 orang/);
  assert.throws(() => acara.checkinCatat(G1, ''), /Nama peserta wajib/);
  assert.ok(existsSync(join(process.env.SHIRO_DATA_DIR ?? '', 'acaraqr.json')));
});

test('papan: set → tampil rapi → hapus, terisolasi per grup', () => {
  acara.papanSet(G1, { acara: 'Kajian Rutin', tanggal: '2026-05-10', tempat: 'Aula Masjid', catatan: 'Bawa mukena & alat tulis' });
  const t = acara.papanTampil(G1);
  assert.match(t.teks, /PAPAN INFORMASI/);
  assert.match(t.teks, /Kajian Rutin/);
  assert.match(t.teks, /10 Mei 2026/);
  assert.match(t.teks, /Bawa mukena/);
  assert.throws(() => acara.papanTampil(G2), /Belum ada papan informasi/);
  const h = acara.papanHapus(G1);
  assert.equal(h.dihapus, true);
  assert.equal(h.acara, 'Kajian Rutin');
  assert.throws(() => acara.papanTampil(G1), /Belum ada papan informasi/);
  assert.throws(() => acara.papanHapus(G1), /Tidak ada papan informasi/);
  assert.throws(() => acara.papanSet(G1, { acara: 'X', tanggal: '2026-13-01', tempat: 'Y' }), /bukan tanggal nyata/);
  assert.throws(() => acara.papanSet(G1, { acara: 'X', tanggal: '2026-05-10', tempat: 'Y', catatan: 'x'.repeat(200) }), /Catatan maksimal/);
  assert.ok(existsSync(join(process.env.SHIRO_DATA_DIR ?? '', 'papan.json')));
});
