// Test fitur edukasi & karier data tanam: kamus IT, latihan TPS dan TOEFL
// (sesi per chat), outline esai, jadwal belajar, info jurusan, tips
// wawancara, serta surat motivasi/rekomendasi.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { importWithTestData } from '../helper.js';

const { karier } = await importWithTestData(['src/lib/karier.js']);

const CHAT_A = '62810@s.whatsapp.net';
const CHAT_B = '62811@s.whatsapp.net';
const CHAT_C = '62812@s.whatsapp.net';

/** Cari kunci huruf jawaban bank untuk soal TPS/TOEFL yang sedang tampil. */
function hurufKunci(bank, tanya) {
  const soal = bank.find((s) => s.tanya === tanya);
  assert.ok(soal, `soal ada di bank: ${tanya.slice(0, 40)}`);
  return 'ABCD'[soal.kunci];
}

test('Kamus IT: 40+ istilah, lookup substring, acak, dan error bersaran', () => {
  assert.ok(karier.IT_KAMUS.length >= 40);
  assert.ok(karier.IT_KAMUS.every((e) => e.istilah && e.arti));
  const istilah = karier.IT_KAMUS.map((e) => e.istilah.toLowerCase());
  for (const wajib of ['api', 'dns', 'bandwidth', 'cache', 'cookie', 'crud', 'deploy', 'framework', 'frontend', 'backend', 'fullstack', 'git', 'hosting', 'http', 'ide', 'ip', 'latency', 'library', 'linting', 'middleware', 'mvc', 'open source', 'refactoring', 'regex', 'repository', 'responsive', 'rest', 'sdk', 'seo', 'server', 'spa', 'sql', 'ssl', 'token', 'unit test', 'ux', 'ui', 'versioning', 'vps', 'webhook']) {
    assert.ok(istilah.includes(wajib), `istilah wajib ${wajib}`);
  }
  assert.equal(karier.itKamus('api').istilah, 'API');
  assert.match(karier.itKamus('rest').arti, /HTTP/);
  assert.match(karier.itKamus('kerangka kode').istilah, /Framework/);
  const acak = karier.itKamusAcak(() => 0);
  assert.equal(acak.istilah, karier.IT_KAMUS[0].istilah);
  assert.match(karier.formatItKamus(karier.itKamus('dns')), /◉ Arti:/);
  assert.throws(() => karier.itKamus('webhok'), /webhook/i);
  assert.throws(() => karier.itKamus('ngawurzz'), /tidak ditemukan/);
  assert.throws(() => karier.itKamus('  '), /Tulis istilah/);
});

test('Bank TPS: 25+ soal valid dengan kunci dan kategori dikenal', () => {
  assert.ok(karier.TPS_SOAL.length >= 25);
  for (const s of karier.TPS_SOAL) {
    assert.equal(s.opsi.length, 4, s.tanya);
    assert.ok(s.kunci >= 0 && s.kunci < 4, s.tanya);
    assert.ok(s.kategori in karier.TPS_KATEGORI, s.tanya);
    const semua = new Set(karier.TPS_SOAL.map((x) => x.tanya));
    assert.equal(semua.size, karier.TPS_SOAL.length, 'tanya unik');
    break;
  }
  const kategori = new Set(karier.TPS_SOAL.map((s) => s.kategori));
  assert.deepEqual(
    [...kategori].sort(),
    ['figural', 'numerik', 'penalaran', 'verbal'],
  );
});

test('TPS: siklus jawab benar dari state sampai selesai + rincian kategori', () => {
  let tampil = karier.tpsMulai(CHAT_A, { jumlah: 4, rand: () => 0 });
  assert.equal(tampil.nomor, 1);
  assert.equal(tampil.total, 4);
  assert.match(karier.formatTpsSoal(tampil), /TPS CPNS/);
  assert.match(karier.formatTpsSoal(tampil), /A\. /);
  /** @type {any} */ let hasil = null;
  for (let i = 0; i < 4; i++) {
    const huruf = hurufKunci(karier.TPS_SOAL, tampil.tanya);
    hasil = karier.tpsJawab(CHAT_A, huruf);
    assert.ok(hasil && !('error' in hasil), 'jawaban dinilai');
    assert.equal(hasil.benar, true, `soal: ${tampil.tanya}`);
    assert.equal(hasil.jawabanBenar, hasil.jawabanUser);
    if (i < 3) {
      assert.ok(hasil.berikutnya, 'maju otomatis ke soal berikutnya');
      assert.equal(hasil.berikutnya.nomor, i + 2);
      tampil = hasil.berikutnya;
    }
  }
  assert.equal(hasil.selesai, true);
  assert.equal(hasil.skor.benar, 4);
  assert.equal(hasil.skor.salah, 0);
  assert.ok(Array.isArray(hasil.rincian) && hasil.rincian.length >= 1);
  assert.match(hasil.pesan, /Skor: 4\/4/);
  assert.equal(karier.tpsJawab(CHAT_A, 'A'), null, 'sesi habis');
  assert.equal(karier.tpsBatal(CHAT_A), false);
});

test('TPS: pilihan invalid tidak menggerakkan sesi, batal, dan jumlah invalid', () => {
  assert.throws(() => karier.tpsMulai(CHAT_B, { jumlah: 0 }), /Jumlah soal/);
  assert.throws(() => karier.tpsMulai(CHAT_B, { jumlah: 99 }), /Jumlah soal/);
  assert.throws(() => karier.tpsMulai(CHAT_B, { jumlah: 2.5 }), /Jumlah soal/);
  const tampil = karier.tpsMulai(CHAT_B, { jumlah: 2 });
  assert.equal(tampil.total, 2);
  const inv = karier.tpsJawab(CHAT_B, 'Z');
  assert.ok(inv && typeof inv.error === 'string');
  assert.match(inv.error, /A-D/);
  assert.throws(() => karier.tpsMulai(CHAT_B, { jumlah: 1 }), /batal/);
  assert.equal(karier.tpsBatal(CHAT_B), true);
  assert.equal(karier.tpsJawab(CHAT_B, 'A'), null);
});

test('TOEFL: siklus jawab, rincian per jenis, terjemah, dan batal', () => {
  const jenis = new Set(karier.TOEFL_SOAL.map((s) => s.jenis));
  assert.deepEqual([...jenis].sort(), ['structure', 'vocab', 'written']);
  assert.ok(karier.TOEFL_SOAL.length >= 15);
  assert.ok(karier.TOEFL_SOAL.every((s) => s.terjemah && s.opsi.length === 4));
  let tampil = karier.toeflMulai(CHAT_C, { jumlah: 3, rand: () => 0 });
  /** @type {any} */ let hasil = null;
  for (let i = 0; i < 3; i++) {
    const huruf = hurufKunci(karier.TOEFL_SOAL, tampil.tanya);
    hasil = karier.toeflJawab(CHAT_C, huruf);
    assert.ok(hasil && !('error' in hasil), 'jawaban dinilai');
    assert.equal(hasil.benar, true, `soal: ${tampil.tanya}`);
    assert.ok(hasil.grup in karier.TOEFL_JENIS);
    assert.ok(hasil.pembahasan.length > 5);
    if (i < 2) {
      assert.ok(hasil.berikutnya);
      tampil = hasil.berikutnya;
    }
  }
  assert.equal(hasil.selesai, true);
  assert.ok(hasil.rincian.every((r) => r.grup in karier.TOEFL_JENIS && r.label && r.total > 0));
  assert.match(hasil.pesan, /TOEFL mini selesai/);
  assert.equal(karier.toeflJawab(CHAT_C, 'A'), null);
  assert.equal(karier.toeflBatal(CHAT_C), false);
  const sesiDua = karier.toeflMulai(CHAT_C, { jumlah: 1 });
  const inv = karier.toeflJawab(CHAT_C, '5');
  assert.ok(inv && inv.error);
  assert.equal(karier.toeflBatal(CHAT_C), true);
  assert.match(karier.formatToeflSoal(sesiDua), /TOEFL mini/);
});

test('outlineEsai: struktur lengkap, jenis dan poin invalid', () => {
  const o = karier.outlineEsai('dampak media sosial', { poin: 4, jenis: 'argumentatif' });
  assert.equal(o.topik, 'dampak media sosial');
  assert.ok(o.judul.length >= 3);
  assert.match(o.tesis, /dampak media sosial/);
  assert.equal(o.paragraf.length, 4);
  assert.ok(o.paragraf.every((p) => p.judul && p.penuntun.length >= 2));
  assert.ok(o.kesimpulan.length > 10);
  assert.match(karier.formatOutline(o), /Outline: dampak media sosial/);
  assert.throws(() => karier.outlineEsai('ab'), /3-80/);
  assert.throws(() => karier.outlineEsai('topik bagus', { jenis: 'puisi' }), /Jenis esai/);
  assert.throws(() => karier.outlineEsai('topik bagus', { poin: 2 }), /3-5/);
  const d = karier.outlineEsai('pantai parangtritis');
  assert.equal(d.jenis, 'argumentatif');
  assert.equal(d.paragraf.length, 3);
  const n = karier.outlineEsai('perjalanan ke bromo', { jenis: 'narasi' });
  assert.match(n.judul, /Kisah di Balik/);
  assert.match(n.paragraf[0].judul, /Babak/);
  const des = karier.outlineEsai('pasar tradisional', { jenis: 'deskriptif', poin: 5 });
  assert.equal(des.paragraf.length, 5);
});

test('jadwalBelajar: rotasi mapel, sisaHari, totalJam, dan validasi', () => {
  const now = Date.parse('2027-01-01T09:00:00');
  const j = karier.jadwalBelajar({
    mapel: ['Matematika', 'Fisika'],
    hariTersedia: 3,
    menitPerSesi: 60,
    tanggalUjian: '2027-01-11',
    now,
  });
  assert.equal(j.sisaHari, 10);
  assert.equal(j.hariBelajar, 6);
  assert.equal(j.totalJam, 6);
  assert.deepEqual(j.sesi.map((s) => s.mapel), ['Matematika', 'Fisika', 'Matematika', 'Fisika', 'Matematika', 'Fisika']);
  assert.equal(j.sesi[0].tanggal, '2027-01-01');
  assert.equal(j.sesi[j.sesi.length - 1].tanggal, '2027-01-10');
  assert.ok(j.sesi.every((s) => s.tanggal < '2027-01-11'));
  assert.match(karier.formatJadwal(j), /Rotasi: Matematika → Fisika/);
  const minim = karier.jadwalBelajar({ mapel: ['MTK'], tanggalUjian: '2027-01-02', now });
  assert.equal(minim.sisaHari, 1);
  assert.equal(minim.hariBelajar, 1);
  assert.equal(minim.menitPerSesi, 60);
  assert.throws(() => karier.jadwalBelajar({ mapel: [], tanggalUjian: '2027-01-02', now }), /1-8 mapel/);
  assert.throws(() => karier.jadwalBelajar({ mapel: Array(9).fill('x'), tanggalUjian: '2027-01-02', now }), /1-8 mapel/);
  assert.throws(() => karier.jadwalBelajar({ mapel: 'mtk', tanggalUjian: '2027-01-02', now }), /daftar/);
  assert.throws(() => karier.jadwalBelajar({ mapel: ['MTK'], tanggalUjian: '2027-13-40', now }), /Tanggal ujian/);
  assert.throws(() => karier.jadwalBelajar({ mapel: ['MTK'], tanggalUjian: 'bukan', now }), /YYYY-MM-DD/);
  assert.throws(() => karier.jadwalBelajar({ mapel: ['MTK'], tanggalUjian: '2026-12-31', now }), /setelah hari ini/);
  assert.throws(() => karier.jadwalBelajar({ mapel: ['MTK'], hariTersedia: 0, tanggalUjian: '2027-01-02', now }), /1-7/);
  assert.throws(() => karier.jadwalBelajar({ mapel: ['MTK'], menitPerSesi: 10, tanggalUjian: '2027-01-02', now }), /30-180/);
});

test('jurusanInfo & jurusanCocok: lookup, minat menulis → komunikasi/DKV', () => {
  assert.ok(karier.JURUSAN.length >= 12);
  const info = karier.jurusanInfo('informatika');
  assert.equal(info.jurusan, 'Informatika');
  assert.ok(info.prospek.length >= 3);
  assert.ok(info.kuliahInti.length >= 3);
  assert.match(karier.jurusanInfo('dkv').jurusan, /Desain Komunikasi Visual/);
  assert.match(karier.formatJurusan(info), /◉ Fokus:/);
  assert.throws(() => karier.jurusanInfo('ngawur'), /tidak ditemukan/);
  assert.throws(() => karier.jurusanInfo(''), /Tulis nama jurusan/);
  const cocok = karier.jurusanCocok('menulis');
  const nama = cocok.map((j) => j.jurusan).join('|');
  assert.match(nama, /Komunikasi/);
  assert.match(nama, /DKV/);
  assert.deepEqual(karier.jurusanCocok('memancing udang'), []);
  assert.throws(() => karier.jurusanCocok('  '), /minat/);
});

test('wawancaraTip & wawancaraLatihan: acak, lookup, nomor, dan list', () => {
  assert.ok(karier.WAWANCARA.length >= 12);
  assert.ok(karier.WAWANCARA.every((w) => w.pertanyaan && w.maksud && w.caraJawab.length >= 2));
  const acak = karier.wawancaraTip();
  assert.ok(acak.pertanyaan.includes('?') || acak.pertanyaan.length > 10);
  const tip = karier.wawancaraTip('gaji');
  assert.match(tip.pertanyaan, /gaji/i);
  assert.ok(tip.caraJawab.length >= 2);
  const nomor = karier.wawancaraTip('1');
  assert.equal(nomor.pertanyaan, karier.WAWANCARA[0].pertanyaan);
  assert.match(karier.formatWawancara(tip), /Maksud pewawancara/);
  assert.throws(() => karier.wawancaraTip('ngawur'), /tidak ditemukan/);
  assert.throws(() => karier.wawancaraTip('99'), /1-12/);
  const list = karier.wawancaraLatihan();
  assert.match(list, /Latihan Wawancara/);
  assert.match(list, /◉ 1\. /);
  assert.match(list, /gaji/i);
});

test('suratMotivasi & suratRekomendasi: teks utuh + validasi wajib', () => {
  const sm = karier.suratMotivasi({
    nama: 'Rani Putri',
    tujuan: 'Beasiswa LPDP 2027',
    program: 'Magister Statistik',
    latarBelakang: 'Sarjana Matematika dengan IPK 3,6',
    alasan: ['Mendalami analisis data kebijakan', 'Berkontribusi pada riset publik'],
  });
  assert.match(sm, /Rani Putri/);
  assert.match(sm, /LPDP 2027/);
  assert.match(sm, /1\. Mendalami analisis/);
  assert.match(sm, /Hormat saya,/);
  assert.throws(
    () => karier.suratMotivasi({ nama: ' ', tujuan: 'x', program: 'y', latarBelakang: 'z', alasan: ['a'] }),
    /nama/,
  );
  assert.throws(
    () => karier.suratMotivasi({ nama: 'A B', tujuan: 'x', program: 'y', latarBelakang: 'z', alasan: [] }),
    /alasan/,
  );
  const sr = karier.suratRekomendasi({
    nama: 'Rani Putri',
    pemberi: 'Dr. Budi Santoso',
    posisi: 'Dosen Pembimbing',
    hubungan: 'mahasiswa bimbingan skripsi',
    keunggulan: ['Tekun mengerjakan riset', 'Jujur dan tepat waktu'],
  });
  assert.match(sr, /Rani Putri/);
  assert.match(sr, /Dr\. Budi Santoso/);
  assert.match(sr, /SURAT REKOMENDASI/);
  assert.match(sr, /1\. Tekun mengerjakan/);
  assert.throws(
    () => karier.suratRekomendasi({ nama: 'A', pemberi: '', posisi: 'x', hubungan: 'y', keunggulan: ['z'] }),
    /pemberi/,
  );
  assert.throws(
    () => karier.suratRekomendasi({ nama: 'A', pemberi: 'B', posisi: 'C', hubungan: 'D', keunggulan: 'bukan daftar' }),
    /daftar/,
  );
});
