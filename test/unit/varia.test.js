// Test fitur varia (src/lib/varia.js): welcome card & kartu aturan PNG via
// sharp, papan FAQ grup persisten (faqgrup.json), panduan peliharaan,
// pencatat vaksin & grooming hewan persisten (peliharaan.json), perawatan
// rumah, portofolio aset persisten (aset.json), transportasi umum lokal,
// kuliner daerah, dan checklist umrah/haji.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import sharp from 'sharp';
import { importWithTestData } from '../helper.js';

const { varia } = await importWithTestData(['src/lib/varia.js']);

const G1 = '120363varia1@g.us';
const U1 = '628123000001@s.whatsapp.net';
const U2 = '628123000002@s.whatsapp.net';

const png20 = await sharp({
  create: { width: 20, height: 20, channels: 3, background: '#3b82f6' },
}).png().toBuffer();

const adaPng = (b) => b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47;

test('welcomeCardBuat: PNG 1080x600 (magic bytes), avatar lingkaran, ucapan bawaan, error', async () => {
  const out = await varia.welcomeCardBuat(png20, { nama: 'Budi Santoso', grup: 'Kosta Batik Fanbase', ucapan: 'Salam kenal semuanya' });
  assert.ok(Buffer.isBuffer(out.buffer));
  assert.ok(adaPng(out.buffer), 'magic bytes PNG');
  const meta = await sharp(out.buffer).metadata();
  assert.equal(meta.width, 1080);
  assert.equal(meta.height, 600);
  assert.equal(out.info.nama, 'Budi Santoso');
  assert.equal(out.info.grup, 'Kosta Batik Fanbase');
  assert.match(out.teks, /Welcome card 1080x600/);

  const out2 = await varia.welcomeCardBuat(png20, { nama: 'Ani', grup: 'Grup Sebelah' });
  assert.equal(out2.info.ucapan, 'Selamat bergabung!');

  await assert.rejects(() => varia.welcomeCardBuat(Buffer.from('bukan gambar'), { nama: 'Budi', grup: 'G' }), /bukan gambar yang valid/);
  await assert.rejects(() => varia.welcomeCardBuat('bukan buffer', { nama: 'Budi', grup: 'G' }), /wajib berupa buffer/);
  await assert.rejects(() => varia.welcomeCardBuat(png20, { nama: '', grup: 'G' }), /Nama wajib/);
  await assert.rejects(() => varia.welcomeCardBuat(png20, { nama: 'Budi', grup: '' }), /Nama grup wajib/);
  await assert.rejects(() => varia.welcomeCardBuat(png20, { nama: 'Budi', grup: 'G', ucapan: 'x'.repeat(120) }), /Ucapan maksimal 80/);
});

test('rulesCardBuat: PNG 1080x1350 (magic bytes), judul bawaan, validasi aturan & warna', async () => {
  const out = await varia.rulesCardBuat({ aturan: ['Dilarang spam dan promosi', 'Jaga topik kajian', 'Saling menghormati sesama member'] });
  assert.ok(Buffer.isBuffer(out.buffer));
  assert.ok(adaPng(out.buffer), 'magic bytes PNG');
  const meta = await sharp(out.buffer).metadata();
  assert.equal(meta.width, 1080);
  assert.equal(meta.height, 1350);
  assert.equal(out.info.judul, 'Aturan Grup');
  assert.equal(out.info.jumlahAturan, 3);
  assert.match(out.teks, /3 aturan/);

  await assert.rejects(() => varia.rulesCardBuat({ aturan: 'bukan array' }), /berupa array/);
  await assert.rejects(() => varia.rulesCardBuat({ aturan: [] }), /berupa array/);
  await assert.rejects(() => varia.rulesCardBuat({ aturan: ['ab'] }), /3-80/);
  await assert.rejects(() => varia.rulesCardBuat({ aturan: ['x'.repeat(81)] }), /3-80/);
  await assert.rejects(() => varia.rulesCardBuat({ aturan: Array.from({ length: 11 }, (_, i) => `Aturan nomor ${i + 1}`) }), /Maksimal 10/);
  await assert.rejects(() => varia.rulesCardBuat({ aturan: ['Aturan benar cukup panjang'], warna: 'merah' }), /hex/);
  await assert.rejects(() => varia.rulesCardBuat({ aturan: ['Aturan benar cukup panjang'], judul: '' }), /Judul wajib/);
});

test('faq: set → list → cari → hapus → hapus semua (faqgrup.json), batas 10', () => {
  const e1 = varia.faqSet(G1, { pertanyaan: 'Kapan kajian rutin?', jawaban: "Setiap Ahad ba'da Ashar di aula." });
  const e2 = varia.faqSet(G1, { pertanyaan: 'Boleh promosi?', jawaban: 'Boleh, hanya di hari Minggu.' });
  assert.equal(e1.id, 1);
  assert.equal(e2.id, 2);
  assert.ok(e1.dibuat.length >= 10);

  let l = varia.faqList(G1);
  assert.equal(l.jumlah, 2);
  assert.match(l.teks, /Kapan kajian rutin\?/);
  assert.match(l.teks, /Setiap Ahad/);

  let c = varia.faqCari(G1, 'promosi');
  assert.equal(c.jumlah, 1);
  assert.equal(c.daftar[0].id, 2);
  assert.equal(varia.faqCari(G1, 'zombie').jumlah, 0);

  const h = varia.faqHapus(G1, 1);
  assert.equal(h.dihapus.pertanyaan, 'Kapan kajian rutin?');
  assert.equal(h.sisa, 1);
  assert.throws(() => varia.faqHapus(G1, 9), /tidak ditemukan/);

  for (let i = varia.faqList(G1).jumlah; i < 10; i++) {
    varia.faqSet(G1, { pertanyaan: `Pertanyaan nomor ${i} cukup panjang?`, jawaban: 'Jawaban singkat.' });
  }
  assert.equal(varia.faqList(G1).jumlah, 10);
  assert.throws(() => varia.faqSet(G1, { pertanyaan: 'Ke-11 ditolak?', jawaban: 'penuh' }), /penuh/);

  const b = varia.faqHapusSemua(G1);
  assert.equal(b.dihapus, 10);
  assert.equal(varia.faqList(G1).jumlah, 0);

  assert.throws(() => varia.faqSet(G1, { pertanyaan: 'ab', jawaban: 'Jawaban cukup.' }), /3-100/);
  assert.throws(() => varia.faqCari(G1, ''), /Kata kunci/);
  assert.ok(existsSync(join(process.env.SHIRO_DATA_DIR ?? '', 'faqgrup.json')));
});

test('peliharaanPanduan: bank 10 hewan, field lengkap, alias, error + daftar', () => {
  const ov = varia.peliharaanPanduan();
  assert.equal(ov.jumlah, 10);
  assert.ok(ov.daftar.length >= 10);
  assert.match(ov.teks, /Panduan Peliharaan/);

  const k = varia.peliharaanPanduan('Kucing Anggora');
  assert.equal(k.kunci, 'kucing_anggora');
  for (const f of ['makanan', 'kandang', 'kebersihan', 'tandaSakit']) {
    assert.ok(k[f].length > 20, `field ${f} harus terisi`);
  }
  assert.match(k.teks, /dokter hewan/);
  assert.equal(varia.peliharaanPanduan('cupang').kunci, 'ikan_cupang');
  assert.equal(varia.peliharaanPanduan('kurakura').kunci, 'kura_kura');
  assert.throws(() => varia.peliharaanPanduan('naga'), /Pilihan:/);
});

test('vaksinTambah/List/Hapus: pencatat perawatan per user (peliharaan.json) + validasi', () => {
  const a = varia.vaksinTambah(U1, { namaHewan: 'Mochi', jenis: 'vaksin', tanggal: '2026-06-01', catatan: 'vaksin rabies' });
  assert.equal(a.id, 1);
  assert.equal(a.jenis, 'vaksin');
  const b = varia.vaksinTambah(U1, { namaHewan: 'Mochi', jenis: 'grooming', tanggal: '2026-09-01' });
  assert.equal(b.id, 2);
  varia.vaksinTambah(U2, { namaHewan: 'Poyo', jenis: 'obat_cacing', tanggal: '2026-08-15' });

  const l = varia.vaksinList(U1);
  assert.equal(l.jumlah, 2);
  assert.match(l.teks, /Mochi/);
  assert.match(l.teks, /1 Juni 2026/);

  assert.throws(() => varia.vaksinTambah(U1, { namaHewan: '', jenis: 'vaksin', tanggal: '2026-06-01' }), /Nama hewan wajib/);
  assert.throws(() => varia.vaksinTambah(U1, { namaHewan: 'Mochi', jenis: 'akupunktur', tanggal: '2026-06-01' }), /bukan jenis perawatan/);
  assert.throws(() => varia.vaksinTambah(U1, { namaHewan: 'Mochi', jenis: 'vaksin', tanggal: '30-02-2026' }), /YYYY-MM-DD/);
  assert.throws(() => varia.vaksinTambah(U1, { namaHewan: 'Mochi', jenis: 'vaksin', tanggal: '2026-02-30' }), /bukan tanggal nyata/);

  const h = varia.vaksinHapus(U1, 2);
  assert.equal(h.dihapus.jenis, 'grooming');
  assert.equal(h.sisa, 1);
  assert.throws(() => varia.vaksinHapus(U1, 99), /tidak ditemukan/);
  assert.ok(existsSync(join(process.env.SHIRO_DATA_DIR ?? '', 'peliharaan.json')));
});

test('vaksinJatuhTempo: interval per jenis — vaksin lewat 3 bulan, grooming 30 hari', () => {
  const now = Date.parse('2026-09-10T04:00:00Z');
  const r = varia.vaksinJatuhTempo(U1, now);
  // vaksin 2026-06-01 + 90 hari = 2026-08-30 → lewat 11 hari
  assert.equal(r.jumlah, 1);
  assert.equal(r.daftar[0].id, 1);
  assert.equal(r.daftar[0].namaHewan, 'Mochi');
  assert.equal(r.daftar[0].jatuhTempo, '2026-08-30');
  assert.ok(r.daftar[0].lewatHari >= 10);
  assert.match(r.teks, /Mochi/);

  // vet 2026-09-09 + 180 hari → belum tempo; grooming 2026-09-01 + 30 hari → belum
  varia.vaksinTambah(U1, { namaHewan: 'Mochi', jenis: 'vet', tanggal: '2026-09-09' });
  varia.vaksinTambah(U1, { namaHewan: 'Mochi', jenis: 'grooming', tanggal: '2026-09-01' });
  assert.equal(varia.vaksinJatuhTempo(U1, now).jumlah, 1);

  const g2 = varia.vaksinJatuhTempo(U1, Date.parse('2026-10-15T00:00:00Z'));
  assert.equal(g2.jumlah, 2);
  assert.ok(g2.daftar.some((x) => x.jenis === 'grooming'));
  assert.ok(g2.daftar.some((x) => x.jenis === 'vaksin'));
  assert.equal(varia.vaksinJatuhTempo('628999000099@s.whatsapp.net', now).jumlah, 0);
});

test('rumahPerawatan: bank 8 area, cara/frekuensi/bahan, alias, error', () => {
  const ov = varia.rumahPerawatan();
  assert.equal(ov.jumlah, 8);
  assert.match(ov.teks, /Perawatan Rumah/);

  const k = varia.rumahPerawatan('Kamar Mandi');
  assert.equal(k.kunci, 'kamar_mandi');
  assert.ok(k.cara.length >= 3);
  assert.ok(k.frekuensi.length > 5);
  assert.ok(k.bahan.length >= 2);
  assert.match(k.teks, /Frekuensi/);
  assert.match(k.teks, /Bahan murah/);

  assert.equal(varia.rumahPerawatan('km').kunci, 'kamar_mandi');
  assert.equal(varia.rumahPerawatan('furniture').kunci, 'kayu');
  assert.throws(() => varia.rumahPerawatan('kolam ikan'), /Pilihan:/);
});

test('asetCatat/List/Update/Hapus: portofolio per user (aset.json), batas 100', () => {
  const a = varia.asetCatat(U1, { jenis: 'emas', nama: 'Antam 10 gram', nilaiRupiah: 13_500_000, catatan: 'pegadaian' });
  assert.equal(a.id, 1);
  varia.asetCatat(U1, { jenis: 'saham', nama: 'BBCA', nilaiRupiah: 10_000_000 });
  varia.asetCatat(U1, { jenis: 'tabungan', nama: 'Tabungan bank kuning', nilaiRupiah: 6_500_000 });

  const l = varia.asetList(U1);
  assert.equal(l.jumlah, 3);
  assert.equal(l.total, 30_000_000);
  assert.match(l.teks, /Antam/);
  assert.match(l.teks, /Rp 30\.000\.000/);

  const u = varia.asetUpdate(U1, 2, 12_000_000);
  assert.equal(u.nilai, 12_000_000);
  assert.equal(u.nilaiLama, 10_000_000);

  const h = varia.asetHapus(U1, 1);
  assert.equal(h.dihapus.nama, 'Antam 10 gram');
  assert.equal(h.sisa, 2);
  assert.throws(() => varia.asetHapus(U1, 9), /tidak ditemukan/);
  assert.throws(() => varia.asetUpdate(U1, 99, 1_000), /tidak ditemukan/);

  assert.throws(() => varia.asetCatat(U1, { jenis: 'batu akik', nama: 'Akik merah', nilaiRupiah: 5_000 }), /bukan jenis aset/);
  assert.throws(() => varia.asetCatat(U1, { jenis: 'emas', nama: 'A', nilaiRupiah: 5_000 }), /Nama aset/);
  assert.throws(() => varia.asetCatat(U1, { jenis: 'emas', nama: 'Baru', nilaiRupiah: -5 }), /Nilai rupiah/);

  for (let i = varia.asetList(U1).jumlah; i < 100; i++) {
    varia.asetCatat(U1, { jenis: 'emas', nama: `Aset cadangan ${i}`, nilaiRupiah: 1_000 });
  }
  assert.throws(() => varia.asetCatat(U1, { jenis: 'emas', nama: 'Ke-101', nilaiRupiah: 1_000 }), /maks 100/);
  assert.ok(existsSync(join(process.env.SHIRO_DATA_DIR ?? '', 'aset.json')));
});

test('asetRekap: total, persen per jenis, porsi likuid, saran + disclaimer', () => {
  const U3 = '628123000003@s.whatsapp.net';
  varia.asetCatat(U3, { jenis: 'tabungan', nama: 'Tabungan', nilaiRupiah: 10_000_000 });
  varia.asetCatat(U3, { jenis: 'properti', nama: 'Rumah tipe 36', nilaiRupiah: 60_000_000 });
  varia.asetCatat(U3, { jenis: 'saham', nama: 'Saham biru', nilaiRupiah: 30_000_000 });

  const r = varia.asetRekap(U3);
  assert.equal(r.total, 100_000_000);
  assert.equal(r.jumlah, 3);
  assert.equal(r.perJenis.find((x) => x.jenis === 'properti').persen, 60);
  assert.equal(r.perJenis.find((x) => x.jenis === 'tabungan').persen, 10);
  const jumlahPersen = r.perJenis.reduce((t, x) => t + x.persen, 0);
  assert.ok(Math.abs(jumlahPersen - 100) < 0.2);
  assert.equal(r.likuidPersen, 10);
  assert.match(r.saran, /likuid/);
  assert.match(r.teks, /Rp 100\.000\.000/);
  assert.match(r.teks, /Bukan saran investasi/);

  const U4 = '628123000004@s.whatsapp.net';
  varia.asetCatat(U4, { jenis: 'tabungan', nama: 'Tabungan', nilaiRupiah: 5_000_000 });
  varia.asetCatat(U4, { jenis: 'emas', nama: 'Emas 1 gram', nilaiRupiah: 1_700_000 });
  assert.match(varia.asetRekap(U4).saran, /produktif/);

  const kosong = varia.asetRekap('628123000099@s.whatsapp.net');
  assert.equal(kosong.jumlah, 0);
  assert.equal(kosong.total, 0);
});

test('transportLokal: bank 10 kota, Jakarta lengkap MRT/LRT/TransJakarta/KRL, error', () => {
  const j = varia.transportLokal('Jakarta');
  assert.equal(j.kunci, 'jakarta');
  const namaModa = j.moda.map((m) => m.nama).join(' ');
  for (const w of ['MRT', 'LRT', 'TransJakarta', 'KRL']) assert.ok(namaModa.includes(w), w);
  for (const m of j.moda) {
    assert.ok(m.rute.length > 5);
    assert.ok(m.tarif.length > 3);
    assert.ok(m.tips.length > 5);
  }
  assert.match(j.teks, /Rp /);
  assert.match(j.teks, /bisa berubah/);

  assert.equal(varia.transportLokal('jogja').kunci, 'yogyakarta');
  assert.throws(() => varia.transportLokal('Bandar Lampung'), /Pilihan:/);
  try {
    varia.transportLokal('pluto');
    assert.fail('harus error');
  } catch (e) {
    for (const k of ['Jakarta', 'Bandung', 'Surabaya', 'Yogyakarta', 'Medan', 'Makassar', 'Palembang', 'Denpasar', 'Semarang', 'Solo']) {
      assert.ok(String(e.message).includes(k), k);
    }
  }
});

test('kulinerDaerah: bank 15 daerah, 3-4 kuliner + deskripsi, error + daftar', () => {
  const p = varia.kulinerDaerah('padang');
  assert.equal(p.kunci, 'padang');
  assert.ok(p.kuliner.length >= 3 && p.kuliner.length <= 4);
  for (const k of p.kuliner) {
    assert.ok(k.nama.length > 2);
    assert.ok(k.deskripsi.length > 15);
  }
  assert.match(p.teks, /Rendang/);

  const b = varia.kulinerDaerah('Jakarta');
  assert.equal(b.kunci, 'betawi');
  assert.match(b.teks, /Kerak Telor|Soto Betawi/);

  assert.throws(() => varia.kulinerDaerah('mars'), /Pilihan:/);
  try {
    varia.kulinerDaerah('pluto');
    assert.fail('harus error');
  } catch (e) {
    const msg = String(e.message);
    for (const d of ['Padang', 'Bandung', 'Jogja', 'Surabaya', 'Medan', 'Makassar', 'Aceh', 'Bali', 'Semarang', 'Malang', 'Palembang', 'Pontianak', 'Manado', 'Betawi', 'Lampung']) {
      assert.ok(msg.includes(d), d);
    }
  }
});

test('umrahChecklist: umrah — dokumen meningitis, bekal, manasik, saku & total', () => {
  const u = varia.umrahChecklist({ jenis: 'umrah' });
  assert.equal(u.jenis, 'umrah');
  assert.equal(u.paketRupiah, 35_000_000);
  for (const w of ['Paspor', 'Visa', 'meningitis']) {
    assert.ok(u.dokumen.some((d) => d.toLowerCase().includes(w.toLowerCase())), w);
  }
  assert.ok(u.bekal.length >= 6);
  assert.ok(u.manasik.length >= 5);
  assert.ok(u.manasik.some((m) => /Tawaf/.test(m)));
  assert.ok(u.manasik.some((m) => /Sa'i/.test(m)));

  const sakuHarapan = 10 * 150_000 + 20_000 + 120_000;
  const cadangan = Math.round(sakuHarapan * 0.15);
  assert.equal(u.saku.total, sakuHarapan + cadangan);
  assert.equal(u.totalEstimasi, 35_000_000 + u.saku.total);
  assert.match(u.teks, /Rp 35\.000\.000/);
  assert.match(u.teks, /PPIH/);
  assert.match(u.teks, /Total estimasi/);
});

test('umrahChecklist: haji beda durasi/manasik, paket custom, jenis & paket salah', () => {
  const h = varia.umrahChecklist({ jenis: 'haji', paketRupiah: 60_000_000 });
  assert.equal(h.jenis, 'haji');
  assert.equal(h.paketRupiah, 60_000_000);
  assert.ok(h.hari >= 30);
  assert.ok(h.manasik.some((m) => /Wukuf/.test(m)));
  assert.ok(h.dokumen.some((d) => /BPIH/.test(d)));
  assert.equal(h.totalEstimasi, 60_000_000 + h.saku.total);

  const d = varia.umrahChecklist({ jenis: 'umrah', paketRupiah: 40_000_000 });
  assert.equal(d.totalEstimasi, 40_000_000 + d.saku.total);

  const tanpaJenis = varia.umrahChecklist({});
  assert.equal(tanpaJenis.jenis, 'umrah');

  assert.throws(() => varia.umrahChecklist({ jenis: 'wisata halal' }), /umrah, haji/);
  assert.throws(() => varia.umrahChecklist({ jenis: 'umrah', paketRupiah: -1 }), /Paket rupiah/);
});
