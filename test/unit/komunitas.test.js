// Test fitur komunitas grup: turnamen, poin, piket, tiket, kartu, referral,
// welcome, pasif, export CSV, backup/restore, template aturan & ide nama grup.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { importWithTestData } from '../helper.js';

const { komunitas } = await importWithTestData(['src/lib/komunitas.js']);

const G_TURNAMEN = '1203630kmturnamen@g.us';
const G_TURNAMEN2 = '1203630kmturnamen2@g.us';
const G_POIN = '1203630kmpoin@g.us';
const G_POIN2 = '1203630kmpoin2@g.us';
const G_PIKET = '1203630kmpiket@g.us';
const G_TIKET = '1203630kmtiket@g.us';
const G_TIKET2 = '1203630kmtiket2@g.us';
const G_KARTU = '1203630kmkartu@g.us';
const G_REF = '1203630kmreferral@g.us';
const G_WELCOME = '1203630kmwelcome@g.us';
const G_PASIF = '1203630kmpasif@g.us';
const G_EXPORT = '1203630kmexport@g.us';
const G_BACKUP = '1203630kmbackup@g.us';
const G_LAIN = '1203630kmlain@g.us';

// 2026-01-01 00:00 UTC → WIB masih 1 Januari 2026, hari Kamis.
const TS_KAMIS = Date.UTC(2026, 0, 1);
const DAY = 86_400_000;

test('turnamen: bracket 4 pemain sampai juara + tolak ganjil & dobel buat', () => {
  assert.throws(() => komunitas.turnamenBuat(G_TURNAMEN, ['A', 'B', 'C']), /2, 4, atau 8/);
  assert.throws(() => komunitas.turnamenBuat(G_TURNAMEN, ['A', 'A']), /2, 4, atau 8/);

  const t = komunitas.turnamenBuat(G_TURNAMEN, ['Andi', 'Budi', 'Citra', 'Dewi'], 'Cup Mingguan');
  assert.equal(t.status, 'aktif');
  assert.equal(t.ronde, 1);
  assert.equal(t.pertandingan.length, 2);
  assert.deepEqual(t.pertandingan.map((m) => [m.a, m.b]), [['Andi', 'Budi'], ['Citra', 'Dewi']]);

  assert.throws(() => komunitas.turnamenBuat(G_TURNAMEN, ['Eko', 'Fajar']), /Masih ada turnamen aktif/);
  assert.throws(() => komunitas.turnamenLapor(G_TURNAMEN, 'Eko'), /Pertandingan aktif: Andi vs Budi/);

  const r1 = komunitas.turnamenLapor(G_TURNAMEN, 'budi'); // case-insensitive
  assert.equal(r1.pertandingan[0].pemenang, 'Budi');
  assert.equal(r1.status, 'aktif');
  komunitas.turnamenLapor(G_TURNAMEN, 'Dewi');

  const r2 = komunitas.turnamenLapor(G_TURNAMEN, 'Dewi'); // final: Budi vs Dewi
  assert.equal(r2.ronde, 2);
  assert.equal(r2.status, 'selesai');
  assert.equal(r2.juara, 'Dewi');

  assert.throws(() => komunitas.turnamenLapor(G_TURNAMEN, 'Budi'), /sudah selesai/);
  const ulang = komunitas.turnamenBuat(G_TURNAMEN2, ['Eko', 'Fajar']);
  assert.equal(ulang.pertandingan.length, 1);
  const selesai = komunitas.turnamenLapor(G_TURNAMEN2, 'Eko');
  assert.equal(selesai.juara, 'Eko');
});

test('turnamen: status & format bracket teks', () => {
  const st = komunitas.turnamenStatus(G_TURNAMEN);
  assert.equal(st.juara, 'Dewi');
  const teks = komunitas.formatTurnamen(st);
  assert.match(teks, /🏆 \*Turnamen Cup Mingguan\* — juara: \*Dewi\*/);
  assert.match(teks, /◉ R1: Andi vs Budi → \*Budi\*/);
  assert.match(teks, /◉ R2: Budi vs Dewi → \*Dewi\*/);
  assert.equal(komunitas.formatTurnamen(null), '');
  assert.equal(komunitas.turnamenStatus(G_LAIN), null);
});

test('poin: catat, top, reset + validasi rentang dan alasan', () => {
  komunitas.poinCatat(G_POIN, '628111', 10, 'Hadir rapat');
  komunitas.poinCatat(G_POIN, '628111', -3);
  komunitas.poinCatat(G_POIN, '628222', 7, 'x'.repeat(120)); // alasan dipangkas ke 80
  komunitas.poinCatat(G_POIN, '628333', -100);

  const satu = komunitas.poinTop(G_POIN, 1);
  assert.deepEqual(satu, [{ nomor: '628111', total: 7 }]);
  const top = komunitas.poinTop(G_POIN);
  assert.equal(top.length, 3);
  assert.deepEqual(top.map((r) => r.total), [7, 7, -100]); // seri → urut nomor
  assert.equal(top[0].nomor, '628111');

  assert.throws(() => komunitas.poinCatat(G_POIN2, '628999', 1001), /-1000 sampai 1000/);
  assert.throws(() => komunitas.poinCatat(G_POIN2, '628999', 1.7), /-1000 sampai 1000/);
  assert.throws(() => komunitas.poinCatat(G_POIN2, '', 5), /Nomor member wajib/);

  assert.equal(komunitas.poinReset(G_POIN), true);
  assert.deepEqual(komunitas.poinTop(G_POIN), []);
  assert.equal(komunitas.poinReset(G_POIN), false);
  assert.throws(() => komunitas.poinTop(G_POIN, 30), /1-25/);
});

test('piket: set per hari, hari ini WIB, list, hari invalid', () => {
  assert.throws(() => komunitas.piketSet(G_PIKET, 'natal', ['A']), /Hari harus salah satu/);
  assert.throws(() => komunitas.piketSet(G_PIKET, 'senin', []), /Daftar nama piket wajib/);
  assert.throws(() => komunitas.piketSet(G_PIKET, 'senin', ['1', '2', '3', '4', '5', '6', '7']), /Maksimal 6 nama/);

  komunitas.piketSet(G_PIKET, 'senin', ['Andi', 'Budi']);
  komunitas.piketSet(G_PIKET, 'Kamis', ['Citra']); // normalisasi lowercase
  komunitas.piketSet(G_PIKET, 'senin', ['Eko']); // timpa jadwal lama

  const hariIni = komunitas.piketHariIni(G_PIKET, TS_KAMIS);
  assert.equal(hariIni.hari, 'kamis');
  assert.deepEqual(hariIni.daftar, ['Citra']);

  const list = komunitas.piketList(G_PIKET);
  assert.deepEqual(list.map((j) => j.hari), ['senin', 'kamis']);
  assert.deepEqual(list[0].daftar, ['Eko']);
  assert.match(komunitas.formatPiket(list[1]), /🧹 \*Piket kamis\*\n◉ Citra/);
  assert.deepEqual(komunitas.piketHariIni(G_LAIN, TS_KAMIS).daftar, []);
});

test('tiket: siklus buka → proses → tutup + list filter + maks 50 aktif', () => {
  const t1 = komunitas.tiketBuat(G_TIKET, '628111', 'Bot tidak merespon .menu');
  assert.match(t1.id, /^tk-[0-9a-f]{3}$/);
  assert.equal(t1.status, 'buka');
  const t2 = komunitas.tiketBuat(G_TIKET, '628222', 'Ganti jadwal piket');

  assert.throws(() => komunitas.tiketSet(G_TIKET, t1.id, 'hilang'), /buka, proses, atau tutup/);
  assert.throws(() => komunitas.tiketTutup(G_TIKET, 'tk-tidak-ada'), /Tiket tidak ditemukan/);

  assert.equal(komunitas.tiketSet(G_TIKET, t1.id, 'PROSES').status, 'proses');
  const tutup = komunitas.tiketTutup(G_TIKET, t1.id);
  assert.equal(tutup.status, 'tutup');
  assert.match(tutup.ditutup, /^\d{4}-\d{2}-\d{2}$/);

  assert.equal(komunitas.tiketList(G_TIKET).length, 2);
  assert.equal(komunitas.tiketList(G_TIKET, 'tutup')[0].id, t1.id);
  assert.equal(komunitas.tiketList(G_TIKET, 'buka')[0].id, t2.id);
  assert.equal(komunitas.tiketList(G_TIKET, 'proses').length, 0);
  assert.match(komunitas.formatTiket(komunitas.tiketList(G_TIKET)), /◉ ✅ `tk-[0-9a-f]{3}` \[tutup\] Bot tidak merespon/);

  for (let i = 0; i < 50; i++) komunitas.tiketBuat(G_TIKET2, '628777', `Laporan ${i}`);
  assert.throws(() => komunitas.tiketBuat(G_TIKET2, '628777', 'Ke-51 masih aktif'), /Maksimal 50 tiket aktif/);
  const lama = komunitas.tiketList(G_TIKET2, 'buka')[0];
  komunitas.tiketTutup(G_TIKET2, lama.id);
  assert.equal(komunitas.tiketBuat(G_TIKET2, '628777', 'Slot bebas lagi').status, 'buka');
});

test('kartu: buat, update tetap satu ID, cari', () => {
  const kartu1 = komunitas.kartuAnggota(G_KARTU, {
    nama: 'Budi Santoso',
    jabatan: 'Sekretaris',
    nomor: '628111',
    grup: 'Komunitas Test',
  });
  assert.match(kartu1, /🪪 \*KARTU ANGGOTA\*/);
  assert.match(kartu1, /◉ Nama    : \*Budi Santoso\*/);
  assert.match(kartu1, /◉ Jabatan : Sekretaris/);
  assert.match(kartu1, /◉ ID      : `ka-[0-9a-f]{4}`/);
  assert.match(kartu1, /◉ Gabung  : \d{4}-\d{2}-\d{2}/);

  const idAwal = komunitas.kartuCari(G_KARTU, '628111').id;
  const gabungAwal = komunitas.kartuCari(G_KARTU, '628111').gabung;
  komunitas.kartuAnggota(G_KARTU, { nama: 'Budi S', nomor: '628111' });
  const lama = komunitas.kartuCari(G_KARTU, '628111');
  assert.equal(lama.id, idAwal);
  assert.equal(lama.gabung, gabungAwal);
  assert.equal(lama.jabatan, 'Sekretaris'); // jabatan lama dipertahankan
  assert.equal(lama.grup, 'Komunitas Test');

  assert.throws(() => komunitas.kartuAnggota(G_KARTU, { nama: '', nomor: '628222' }), /Nama wajib/);
  assert.equal(komunitas.kartuCari(G_KARTU, '629999'), null);
  assert.equal(komunitas.formatKartu(null), '');
  assert.match(komunitas.formatKartu(lama), /◉ Nomor   : 628111/);
});

test('referral: set, pakai, tolak nomor dobel & sendiri, top', () => {
  assert.throws(() => komunitas.referralSet(G_REF, 'abc', '628111'), /4-12 huruf\/angka/);
  komunitas.referralSet(G_REF, 'KOMU25', '628111');
  assert.throws(() => komunitas.referralSet(G_REF, 'komu25', '628999'), /sudah dipakai member lain/);
  assert.throws(() => komunitas.referralSet(G_REF, 'ABC-1', '628333'), /4-12 huruf\/angka/);

  const pakai = komunitas.referralPakai(G_REF, 'komu25', '628222');
  assert.equal(pakai.pakai, 1);
  assert.equal(pakai.pemilik, '628111');
  assert.throws(() => komunitas.referralPakai(G_REF, 'KOMU25', '628222'), /sudah pernah memakai kode KOMU25/);
  assert.throws(() => komunitas.referralPakai(G_REF, 'KOMU25', '628111'), /kodenya sendiri/);
  assert.throws(() => komunitas.referralPakai(G_REF, 'TIDAKADA', '628333'), /tidak ditemukan/);

  komunitas.referralPakai(G_REF, 'KOMU25', '628333');
  komunitas.referralSet(G_REF, 'QQ88', '628444');
  const top = komunitas.referralTop(G_REF);
  assert.deepEqual(top[0], { kode: 'KOMU25', pemilik: '628111', pakai: 2 });
  assert.match(komunitas.formatReferralTop(top), /◉ 1\. `KOMU25` — 628111 \(2 pakai\)/);
  assert.deepEqual(komunitas.referralTop(G_LAIN), []);
});

test('welcome: set template, render placeholder, get & hapus', () => {
  assert.throws(() => komunitas.welcomeTemplateSet(G_WELCOME, 'x'.repeat(801)), /1-800 karakter/);
  const template = komunitas.welcomeTemplateSet(G_WELCOME, 'Halo {nama}, selamat datang di *{grup}*!');
  assert.match(template, /Halo \{nama\}/);
  assert.equal(komunitas.welcomeTemplateGet(G_WELCOME), template);

  const hasil = komunitas.welcomeRender(G_WELCOME, 'Citra ', 'Komunitas Test');
  assert.equal(hasil, 'Halo Citra, selamat datang di *Komunitas Test*!');

  assert.equal(komunitas.welcomeTemplateHapus(G_WELCOME), true);
  assert.equal(komunitas.welcomeTemplateGet(G_WELCOME), null);
  assert.equal(komunitas.welcomeRender(G_WELCOME, 'Citra', 'Grup'), null);
  assert.equal(komunitas.welcomeTemplateHapus(G_WELCOME), false);
});

test('pasif: catat aktivitas & list vacuum via param now', () => {
  assert.throws(() => komunitas.pasifList(G_PASIF, 0), /1-365/);
  komunitas.pasifCatat(G_PASIF, '628111', TS_KAMIS - 10 * DAY);
  komunitas.pasifCatat(G_PASIF, '628222', TS_KAMIS - 2 * DAY);
  komunitas.pasifCatat(G_PASIF, '628333', TS_KAMIS); // baru saja

  const pasif = komunitas.pasifList(G_PASIF, 7, TS_KAMIS);
  assert.deepEqual(pasif, [{ nomor: '628111', hariVacuum: 10 }]);
  const longgar = komunitas.pasifList(G_PASIF, 2, TS_KAMIS);
  assert.deepEqual(longgar.map((r) => r.nomor), ['628111', '628222']);
  assert.equal(longgar[0].hariVacuum, 10);
  assert.match(komunitas.formatPasif(pasif), /◉ 628111 — vacuum 10 hari/);
  assert.match(komunitas.formatPasif(komunitas.pasifList(G_PASIF, 30, TS_KAMIS)), /\(semua member masih aktif\)/);
});

test('export CSV: header kolom + tolak data kosong & sumber kosong', () => {
  assert.throws(() => komunitas.anggotaExport(G_EXPORT), /Belum ada data anggota/);
  assert.throws(() => komunitas.anggotaExport(G_EXPORT, false, false), /Pilih minimal satu sumber/);

  komunitas.poinCatat(G_EXPORT, '628111', 15, 'aktif');
  komunitas.pasifCatat(G_EXPORT, '628111', TS_KAMIS);
  komunitas.pasifCatat(G_EXPORT, '628222', TS_KAMIS - 5 * DAY);
  komunitas.kartuAnggota(G_EXPORT, { nama: 'Budi', jabatan: 'Bendahara', nomor: '628111' });

  const csv = komunitas.anggotaExport(G_EXPORT);
  const baris = csv.split('\n');
  assert.equal(baris[0], 'nomor,poin,last_active,jabatan');
  assert.equal(baris.length, 3);
  assert.match(baris[1], /^628111,15,\d{4}-\d{2}-\d{2},Bendahara$/);
  assert.equal(baris[2].startsWith('628222,0,'), true);

  const poinSaja = komunitas.anggotaExport(G_EXPORT, true, false);
  assert.equal(poinSaja.split('\n').length, 2);
  assert.match(poinSaja, /^628111,15,,Bendahara$/m);
});

test('backup/restore: round-trip objek + error JSON invalid & >20KB', () => {
  const config = { welcome: 'halo', jadwal: ['senin', 'rabu'], opsional: { warna: 'biru' } };
  const hasil = komunitas.grupConfigBackup(G_BACKUP, config);
  assert.equal(hasil.ukuran > 0, true);

  const tersimpan = komunitas.grupConfigAmbil(G_BACKUP);
  assert.equal(tersimpan.ts, hasil.ts);
  const pulih = komunitas.grupConfigRestore(G_BACKUP, tersimpan.json);
  assert.deepEqual(pulih, config);

  assert.throws(() => komunitas.grupConfigRestore(G_BACKUP, '{oops'), /JSON tidak valid/);
  assert.throws(() => komunitas.grupConfigRestore(G_BACKUP, '[1,2]'), /harus berupa objek/);
  assert.throws(() => komunitas.grupConfigRestore(G_BACKUP, 'null'), /harus berupa objek/);
  assert.throws(() => komunitas.grupConfigBackup(G_BACKUP, { besar: 'a'.repeat(21 * 1024) }), /Maksimal 20KB/);
  assert.equal(komunitas.grupConfigAmbil(G_LAIN), null);
});

test('aturan: 3 template pilihan + set/get/hapus aturan kustom', () => {
  const semua = komunitas.aturanTemplate();
  assert.equal(semua.length, 3);
  assert.deepEqual(semua.map((t) => t.jenis), ['komunitas', 'jual-beli', 'belajar']);

  const pilih = komunitas.aturanTemplate(2);
  assert.equal(pilih.judul, 'Aturan Jual-Beli');
  assert.match(pilih.teks, /◉ .*harga.*kondisi barang/);
  assert.equal(komunitas.aturanTemplate(1).jenis, 'komunitas');

  assert.throws(() => komunitas.aturanTemplate(4), /nomor 1-3/);
  assert.throws(() => komunitas.aturanTemplate('bukan'), /nomor 1-3/);

  komunitas.aturanSet(G_BACKUP, '◉ Aturan kustom grup: sopan santun.');
  assert.match(komunitas.aturanGet(G_BACKUP), /Aturan kustom/);
  assert.throws(() => komunitas.aturanSet(G_BACKUP, ''), /Teks aturan wajib/);
  assert.equal(komunitas.aturanHapus(G_BACKUP), true);
  assert.equal(komunitas.aturanGet(G_BACKUP), null);
  assert.equal(komunitas.aturanHapus(G_BACKUP), false);
});

test('nama grup: 6 ide per jenis + tolak jenis asing/tema kosong', () => {
  for (const jenis of ['komunitas', 'jual-beli', 'belajar', 'gaming']) {
    const ide = komunitas.namaGrupIde(jenis, 'bulutangkis');
    assert.equal(ide.length, 6, jenis);
    for (const i of ide) {
      assert.equal(typeof i.nama, 'string');
      assert.match(i.deskripsi, /bulutangkis/i);
    }
  }
  const gaming = komunitas.namaGrupIde('gaming', 'ML');
  assert.match(gaming[0].nama, /ML/);
  assert.match(komunitas.formatNamaGrup(gaming, 'gaming'), /💡 \*Ide Nama Grup \(gaming\)\*\n◉ 1\. \*ML Squad\*/);

  assert.throws(() => komunitas.namaGrupIde('sekolah', 'ml'), /Jenis harus salah satu/);
  assert.throws(() => komunitas.namaGrupIde('gaming', '  '), /Tema wajib/);
});

test('data komunitas terisolasi antar grup', () => {
  komunitas.poinCatat(G_LAIN, '628000', 5);
  assert.deepEqual(komunitas.poinTop(G_POIN).filter((r) => r.nomor === '628000'), []);
  assert.equal(komunitas.piketList(G_LAIN).length, 0);
  assert.equal(komunitas.tiketList(G_LAIN).length, 0);
  assert.equal(komunitas.kartuCari(G_LAIN, '628111'), null);
  assert.deepEqual(komunitas.pasifList(G_LAIN, 1, TS_KAMIS), []);
  assert.deepEqual(komunitas.referralTop(G_LAIN), []);
});
