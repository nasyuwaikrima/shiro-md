// Test fitur budaya & teks kreatif data tanam: kuis ibu kota provinsi
// (sesi per chat), kamus bahasa gaul, pengubah gaya formal-santai, generator
// fabel, teka-teki silang mini, jadwal pelajaran, adat Nusantara, pakaian/
// rumah adat, dan permainan tradisional.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { importWithTestData } from '../helper.js';

const { budaya } = await importWithTestData(['src/lib/budaya.js']);

const CHAT_A = '62810@s.whatsapp.net';
const CHAT_B = '62811@s.whatsapp.net';

test('Bank ibu kota provinsi: 38 provinsi faktual dan konsisten', () => {
  const bank = budaya.IBUKOTA_PROVINSI;
  assert.equal(bank.length, 38);
  const nama = bank.map((p) => p.provinsi);
  assert.equal(new Set(nama).size, 38, 'nama provinsi unik');
  for (const wajib of ['Aceh', 'DKI Jakarta', 'DI Yogyakarta', 'Papua', 'Papua Barat', 'Papua Barat Daya', 'Papua Selatan', 'Papua Tengah', 'Papua Pegunungan']) {
    assert.ok(nama.includes(wajib), `provinsi wajib ${wajib}`);
  }
  const ibukota = Object.fromEntries(bank.map((p) => [p.provinsi, p.ibukota]));
  const faktual = {
    'Sumatera Utara': 'Medan', 'Jawa Barat': 'Bandung', Bali: 'Denpasar',
    'Kalimantan Timur': 'Samarinda', 'Maluku Utara': 'Sofifi', 'Papua Selatan': 'Merauke',
    'Papua Tengah': 'Nabire', 'Papua Pegunungan': 'Wamena', 'Papua Barat Daya': 'Sorong',
  };
  for (const [prov, kota] of Object.entries(faktual)) assert.equal(ibukota[prov], kota, prov);
  for (const p of bank) {
    assert.equal(p.opsi.length, 3, p.provinsi);
    assert.ok(p.kunci >= 0 && p.kunci < 3, p.provinsi);
    assert.equal(p.opsi[p.kunci], p.ibukota, p.provinsi);
    assert.ok(new Set(p.opsi).size === 3, `opsi unik ${p.provinsi}`);
  }
});

test('Kuis ibu kota: siklus jawab dari bank, skor, dan selesai', () => {
  const tampil = budaya.ibukotaKuis(CHAT_A, { rand: () => 0 });
  assert.equal(tampil.nomor, 1);
  assert.equal(tampil.total, budaya.IBUKOTA_RONDE);
  const soal = budaya.IBUKOTA_PROVINSI.find((s) => s.provinsi === tampil.provinsi);
  assert.ok(soal);
  assert.deepEqual(tampil.opsi, soal.opsi);
  assert.match(budaya.formatIbukotaSoal(tampil), /Ibu Kota Provinsi.*Soal 1\/10/s);

  // Sesi kedua ditolak selama ronde masih berjalan.
  assert.throws(() => budaya.ibukotaKuis(CHAT_A, { rand: () => 0 }), /batal/);

  const hasil = budaya.ibukotaJawab(CHAT_A, 'ABC'[soal.kunci]);
  assert.equal(hasil.benar, true);
  assert.equal(hasil.jawabanBenar, soal.ibukota);
  assert.equal(hasil.skor.benar, 1);
  assert.ok(hasil.berikutnya);

  // Salah jawab lalu selesaikan ronde.
  for (let i = 0; i < budaya.IBUKOTA_RONDE; i++) {
    const akhir = budaya.ibukotaJawab(CHAT_A, 'A');
    if (akhir.selesai) {
      assert.equal(akhir.total, budaya.IBUKOTA_RONDE);
      assert.ok(akhir.skor.benar + akhir.skor.salah === akhir.total);
      assert.match(akhir.pesan, /Skor: \d+\/10/);
      break;
    }
  }
  assert.equal(budaya.ibukotaJawab(CHAT_A, 'A'), null, 'sesi sudah selesai');
  assert.equal(budaya.ibukotaBatal(CHAT_A), false);
});

test('Kuis ibu kota: pilihan invalid, batal, dan chat terpisah', () => {
  assert.equal(budaya.ibukotaJawab(CHAT_B, 'A'), null);
  budaya.ibukotaKuis(CHAT_B, { rand: () => 0 });
  const err = budaya.ibukotaJawab(CHAT_B, 'Z');
  assert.ok(err.error);
  assert.match(err.error, /A-C/);
  assert.equal(budaya.ibukotaBatal(CHAT_B), true);
  assert.equal(budaya.ibukotaJawab(CHAT_B, 'A'), null);
});

test('Kamus slang: 30+ entri, substring, dan error bersaran', () => {
  assert.ok(budaya.SLANG_BANK.length >= 30);
  assert.ok(budaya.SLANG_BANK.every((e) => e.slang && e.arti));
  const slang = budaya.SLANG_BANK.map((e) => e.slang.toLowerCase());
  for (const wajib of ['wkwk', 'baper', 'mager', 'gabs', 'nongkrong', 'ft', 'otw']) {
    assert.ok(slang.includes(wajib), `slang wajib ${wajib}`);
  }
  assert.equal(budaya.slangCari('mager').slang, 'mager');
  assert.equal(budaya.slangCari('bap').slang, 'baper');
  assert.match(budaya.slangCari('males gerak').slang, /mager/i);
  assert.match(budaya.formatSlang(budaya.slangCari('wkwk')), /◉ Arti:/);
  assert.throws(() => budaya.slangCari('  '), /Tulis slang/);
  assert.throws(() => budaya.slangCari('ngawurzz'), /tidak ditemukan/);
  assert.throws(() => budaya.slangCari('magezz'), /mager/);
});

test('ubahGaya: formal→santai, santai→formal, round-trip, dan validasi', () => {
  assert.equal(budaya.ubahGaya('Saya sudah tidak makan di sana.', 'santai'), 'Aku udah nggak makan di sana.');
  assert.equal(budaya.ubahGaya('Aku udah nggak makan di sana.', 'formal'), 'Saya sudah tidak makan di sana.');
  const bolak = budaya.ubahGaya(budaya.ubahGaya('Anda memang sangat baik.', 'santai'), 'formal');
  for (const kata of ['Anda', 'memang', 'sangat']) assert.ok(bolak.includes(kata), `round-trip ${kata}: ${bolak}`);
  assert.match(budaya.ubahGaya('Apa kabar, Bagaimana cerita Anda?', 'santai'), /Gimana kabarnya/);
  assert.throws(() => budaya.ubahGaya('ha', 'santai'), /3-500 karakter/);
  assert.throws(() => budaya.ubahGaya('x'.repeat(501), 'formal'), /3-500 karakter/);
  assert.throws(() => budaya.ubahGaya('teks cukup panjang', 'kekinian'), /tidak dikenal.*santai atau formal/s);
});

test('fabelBuat: deterministik dengan rand stub, 6-10 kalimat, moril ada', () => {
  const f1 = budaya.fabelBuat({ rand: () => 0.42 });
  const f2 = budaya.fabelBuat({ rand: () => 0.42 });
  assert.equal(f1.cerita, f2.cerita);
  assert.equal(f1.moril, f2.moril);
  assert.ok(f1.kalimat.length >= 6 && f1.kalimat.length <= 10);
  assert.ok(f1.tokoh.nama && f1.tokoh.sifat);
  assert.ok(budaya.FABEL_TOKOH.some((t) => t.nama === f1.tokoh.nama) || f1.tokoh.nama);
  assert.ok(f1.setting.length > 0);
  assert.ok(f1.moril.length >= 10);

  const kustom = budaya.fabelBuat({ tokoh: 'Kancil', pelajaran: 'Kejujuran lebih berharga daripada akal.', rand: () => 0 });
  assert.equal(kustom.tokoh.nama, 'Kancil');
  assert.equal(kustom.moril, 'Kejujuran lebih berharga daripada akal.');
  assert.ok(budaya.FABEL_TOKOH.some((t) => t.nama === kustom.teman.nama), 'teman dari bank');

  const format = budaya.formatFabel(f1);
  assert.match(format, /📖 \*Fabel:/);
  assert.match(format, /Moril:/);

  assert.throws(() => budaya.fabelBuat({ tokoh: 'ki' }), /3-40 karakter/);
  assert.throws(() => budaya.fabelBuat({ pelajaran: 'x' }), /3-100 karakter/);
});

test('Bank TTS: 8+ puzzle 5×5 konsisten antara grid dan petunjuk', () => {
  assert.ok(budaya.TTS_PUZZLES.length >= 8);
  for (const puzzle of budaya.TTS_PUZZLES) {
    assert.equal(puzzle.grid.length, 5, puzzle.tema);
    for (const row of puzzle.grid) {
      assert.equal(row.length, 5, puzzle.tema);
      assert.match(row, /^[A-Z.]{5}$/, puzzle.tema);
    }
    assert.ok(puzzle.mendatar.length >= 1 && puzzle.turun.length >= 1, puzzle.tema);
    const noMendatar = puzzle.soal.filter((s) => s.arah === 'mendatar');
    const noTurun = puzzle.soal.filter((s) => s.arah === 'turun');
    assert.equal(noMendatar.length, puzzle.mendatar.length);
    assert.equal(noTurun.length, puzzle.turun.length);

    const baca = (s) => {
      let out = '';
      for (let i = 0; i < 5; i++) {
        const r = s.arah === 'turun' ? s.baris - 1 + i : s.baris - 1;
        const c = s.arah === 'mendatar' ? s.kolom - 1 + i : s.kolom - 1;
        const ch = puzzle.grid[r]?.[c];
        if (!ch || ch === '.') break;
        out += ch;
      }
      return out;
    };
    for (const s of puzzle.soal) {
      assert.ok(s.jawaban.length >= 3, `${puzzle.tema} #${s.no}`);
      assert.equal(s.jawaban, baca(s), `${puzzle.tema} #${s.no} konsisten grid`);
      assert.ok(s.petunjuk.length >= 5, puzzle.tema);
    }
    const nomor = puzzle.soal.map((s) => s.no);
    assert.deepEqual(nomor, Array.from({ length: nomor.length }, (_, i) => i + 1), puzzle.tema);
  }
});

test('TTS: mulai tampil grid & petunjuk, jawab dari bank, status, dan menang', () => {
  const status = budaya.ttsMulai(CHAT_A, { rand: () => 0 });
  assert.equal(status.terjawab, 0);
  assert.ok(status.total >= 2);
  assert.match(status.pesan, /TTS Mini "Umum 1"/);
  assert.match(status.grid, /^ {2}1 2 3 4 5/m);
  assert.match(status.petunjuk, /Mendatar:\n1\. /);
  assert.match(status.petunjuk, /Turun:/);

  // Sesi kedua ditolak selama TTS masih berjalan.
  assert.throws(() => budaya.ttsMulai(CHAT_A, { rand: () => 0 }), /Masih ada TTS/);

  const puzzle = budaya.TTS_PUZZLES[0];
  const salah = budaya.ttsJawab(CHAT_A, 1, 'ngasal');
  assert.equal(salah.benar, false);
  assert.equal(salah.terjawab, 0);

  for (const s of puzzle.soal) {
    const hasil = budaya.ttsJawab(CHAT_A, s.no, s.jawaban);
    assert.equal(hasil.benar, true, `jawaban #${s.no}`);
    assert.equal(hasil.terjawab, s.no);
    assert.ok(hasil.grid);
    if (s.no === puzzle.soal.length) {
      assert.equal(hasil.selesai, true);
      assert.match(hasil.pesan, /tuntas/);
    } else {
      assert.equal(hasil.selesai, undefined);
    }
  }
  assert.equal(budaya.ttsJawab(CHAT_A, 1, 'gula'), null, 'sesi sudah tuntas');

  // Jalur error, status, dan batal.
  budaya.ttsMulai(CHAT_B, { rand: () => 0.999 });
  assert.ok(budaya.ttsJawab(CHAT_B, 99, 'haha').error);
  const statusB = budaya.ttsStatus(CHAT_B);
  assert.equal(statusB.terjawab, 0);
  assert.match(budaya.ttsStatus(CHAT_B).pesan, /0\/\d+/);
  assert.equal(budaya.ttsStatus('62812@s.whatsapp.net'), null);
  assert.equal(budaya.ttsBatal(CHAT_B), true);
  assert.equal(budaya.ttsStatus(CHAT_B), null);
});

test('jadwalSekolah: rotasi tanpa dobol berturut dan validasi input', () => {
  const jadwal = budaya.jadwalSekolah({ mapel: ['Matematika', 'IPA', 'B.Indonesia', 'IPS', 'PAI'], jamPerHari: 6 });
  assert.equal(jadwal.hariSekolah, 5);
  assert.equal(jadwal.jamPerHari, 6);
  assert.deepEqual(jadwal.jadwal.map((d) => d.hari), ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat']);
  for (const hari of jadwal.jadwal) {
    assert.equal(hari.jam.length, 6);
    for (let i = 1; i < hari.jam.length; i++) {
      assert.notEqual(hari.jam[i], hari.jam[i - 1], `${hari.hari} jam ${i + 1}`);
    }
  }
  assert.ok(jadwal.jadwal.some((d) => d.jam.includes('IPA')));

  const sabtu = budaya.jadwalSekolah({ mapel: ['A', 'B', 'C', 'D'], hariSekolah: 6, jamPerHari: 4 });
  assert.equal(sabtu.jadwal.length, 6);
  assert.equal(sabtu.jadwal[5].hari, 'Sabtu');
  assert.match(budaya.formatJadwalSekolah(sabtu), /Senin.*→/s);

  assert.throws(() => budaya.jadwalSekolah({ mapel: 'matematika' }), /daftar/);
  assert.throws(() => budaya.jadwalSekolah({ mapel: ['Satu', 'Dua', 'Tiga'] }), /4-10 mapel/);
  assert.throws(() => budaya.jadwalSekolah({ mapel: Array.from({ length: 11 }, (_, i) => `M${i}`) }), /4-10 mapel/);
  assert.throws(() => budaya.jadwalSekolah({ mapel: ['Satu', 'Dua', 'Tiga', 'Satu'] }), /kembar/);
  assert.throws(() => budaya.jadwalSekolah({ mapel: ['Satu', 'Dua', 'Tiga', 'Empat'], hariSekolah: 7 }), /1-6/);
  assert.throws(() => budaya.jadwalSekolah({ mapel: ['Satu', 'Dua', 'Tiga', 'Empat'], jamPerHari: 3 }), /4-8/);
});

test('Adat & kesenian Nusantara: 14 daerah dan data faktual', () => {
  assert.ok(budaya.ADAT_NUSANTARA.length >= 14);
  const daerah = budaya.ADAT_NUSANTARA.map((a) => a.daerah.toLowerCase());
  for (const wajib of ['jawa', 'sunda', 'bali', 'batak', 'minangkabau', 'dayak', 'toraja', 'asmat', 'bugis', 'sasak', 'betawi', 'madura', 'aceh', 'lampung']) {
    assert.ok(daerah.includes(wajib), `daerah wajib ${wajib}`);
  }
  assert.ok(budaya.ADAT_NUSANTARA.every((a) => a.adat && a.kesenian && a.makananKhas));

  const jawa = budaya.adatInfo('Jawa');
  assert.match(jawa.kesenian, /Wayang kulit/);
  assert.match(budaya.adatInfo('Bali').adat, /Ngaben/);
  assert.match(budaya.adatInfo('Minang').daerah, /Minangkabau/);
  assert.match(budaya.formatAdat(jawa), /◉ Upacara adat:/);

  const lengkap = budaya.adatLengkap('Batak');
  assert.match(lengkap.adat, /Mangido Tuhor|Horja/);
  assert.match(lengkap.kesenian, /Tor-tor/);
  assert.match(budaya.formatAdatLengkap(lengkap), /Rumah adat: Rumah Bolon/);

  assert.throws(() => budaya.adatInfo('  '), /Tulis nama daerah/);
  assert.throws(() => budaya.adatInfo('ngawur'), /tidak dikenal/);
  assert.equal(budaya.adatInfo('bata').daerah, 'Batak');
  assert.throws(() => budaya.adatRumah('ngawur'), /tidak dikenal/);
});

test('Pakaian & rumah adat: 14 daerah, faktual (Kebaya, Endek, Ulos)', () => {
  assert.ok(budaya.PAKAIAN_RUMAH.length >= 14);
  assert.ok(budaya.PAKAIAN_RUMAH.every((p) => p.pakaian && p.rumah));

  const jawa = budaya.adatRumah('Jawa');
  assert.match(jawa.pakaian, /Kebaya/);
  assert.equal(jawa.rumah, 'Joglo');
  assert.match(budaya.adatRumah('Bali').pakaian, /Endek/);
  assert.match(budaya.adatRumah('Batak').pakaian, /Ulos/);
  assert.equal(budaya.adatRumah('Minang').rumah, 'Rumah Gadang');
  assert.equal(budaya.adatRumah('Toraja').rumah, 'Tongkonan');
  assert.equal(budaya.adatRumah('Aceh').rumah, 'Rumoh Aceh');

  const lengkap = budaya.adatLengkap('Bali');
  assert.match(lengkap.pakaian, /Endek/);
  assert.ok(lengkap.makananKhas.length > 0);
  assert.throws(() => budaya.adatRumah('  '), /Tulis nama daerah/);
});

test('Permainan tradisional: lookup, alias, acak, dan error bersaran', () => {
  assert.ok(budaya.TRADISI_BANK.length >= 15);
  assert.ok(budaya.TRADISI_BANK.every((t) => t.nama && t.daerah && t.cara));

  const congklak = budaya.tradisiInfo('congklak');
  assert.equal(congklak.nama, 'Congklak');
  assert.match(congklak.daerah, /Betawi|Jawa/);
  assert.ok(congklak.alat);
  assert.equal(budaya.tradisiInfo('dakon').nama, 'Congklak');
  assert.match(budaya.tradisiInfo('karapan').nama, /Karapan Sapi/);
  assert.match(budaya.tradisiInfo('gobak sodor').daerah, /Jawa Tengah/);
  assert.match(budaya.formatTradisi(congklak), /Cara main:/);

  assert.equal(budaya.tradisiAcak(() => 0).nama, budaya.TRADISI_BANK[0].nama);
  assert.equal(budaya.tradisiAcak(() => 0.999).nama, budaya.TRADISI_BANK[budaya.TRADISI_BANK.length - 1].nama);

  assert.throws(() => budaya.tradisiInfo('  '), /Tulis nama permainan/);
  assert.throws(() => budaya.tradisiInfo('pacu jalur xyz'), /tidak ditemukan/);
  assert.equal(budaya.tradisiInfo('cong').nama, 'Congklak');
});
