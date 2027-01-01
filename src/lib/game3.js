// Paket game tebak/kuis data tanam (tanpa jaringan, in-memory): tebak makanan
// khas daerah (#486), tebak profesi (#487), tebak film dari sinopsis (#488),
// tebak angka higher/lower (#489), tebak logo lokal (#490), anagram (#491),
// sambung kata berantai (#492), tebak tahun sejarah (#493), lempar dadu & koin
// (#494), tebak hewan dari ciri (#496), who am I tokoh nasional (#498), kuis
// kabupaten/kota (#499), dan kuis campuran harian (#500). Sesi per chatId
// mengikuti pola edukasi.js: satu ronde aktif, jawab maju otomatis, batal.

// ── Util bersama ─────────────────────────────────────────────────────

/** Normalisasi teks: huruf kecil, buang tanda baca, rapikan spasi. */
function norm(teks) {
  return String(teks ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

/** Validasi integer dalam rentang; lempar Error bila di luar. */
function angkaDalam(nilai, min, maks, pesan) {
  if (typeof nilai !== 'number' || !Number.isInteger(nilai) || nilai < min || nilai > maks) throw new Error(pesan);
  return nilai;
}

/** Pilih satu elemen acak dengan rand yang bisa diinjeksi. @template T @param {T[]} list @param {() => number} rand @returns {T} */
function pick(list, rand) {
  const i = Math.max(0, Math.min(list.length - 1, Math.floor(rand() * list.length)));
  return list[i];
}

/** Acak Fisher-Yates dengan rand terinjeksi; array asli tidak disentuh. @template T @param {T[]} list @param {() => number} rand @returns {T[]} */
function acakList(list, rand) {
  const salinan = [...list];
  for (let i = salinan.length - 1; i > 0; i--) {
    const j = Math.min(i, Math.floor(rand() * (i + 1)));
    [salinan[i], salinan[j]] = [salinan[j], salinan[i]];
  }
  return salinan;
}

/** State sesi aktif untuk chat (null bila tidak ada / kedaluwarsa). @template {{ expiresAt: number }} T @param {Map<string, T>} map @param {string} chatId @param {number} [now] @returns {T|null} */
function ambilSesi(map, chatId, now = Date.now()) {
  const state = map.get(chatId);
  if (!state) return null;
  if (now >= state.expiresAt) {
    map.delete(chatId);
    return null;
  }
  return state;
}

export const GAME3_SESSION_TTL = 10 * 60_000;

// ── Pabrik sesi MCQ (dipakai #486, #487, #488, #490, #496, #499, #500) ──

/**
 * @typedef {Object} SoalMcq3
 * @property {string} tanya
 * @property {string[]} opsi Tiga pilihan (A-C).
 * @property {number} kunci Indeks opsi yang benar.
 * @property {string} bahas Pembahasan singkat.
 */

/**
 * @typedef {Object} TampilMcq3
 * @property {number} nomor Nomor soal berjalan, mulai dari 1.
 * @property {number} total Jumlah soal dalam ronde.
 * @property {string} tanya
 * @property {string[]} opsi
 * @property {string} jawabanBenar Jawaban benar soal aktif (untuk handler/test).
 * @property {string} bahas
 */

/**
 * @typedef {Object} HasilMcq3
 * @property {number} nomor Nomor soal yang barusan dijawab.
 * @property {number} total
 * @property {boolean} benar
 * @property {string} jawabanBenar
 * @property {string} jawabanUser
 * @property {{ benar: number, salah: number }} skor
 * @property {number} sisa Sisa soal setelah jawaban ini.
 * @property {string} pembahasan
 * @property {string} [rating] Rating akhir, hanya kuis campuran.
 * @property {TampilMcq3} [berikutnya] Soal berikutnya, bila belum selesai.
 * @property {boolean} [selesai]
 * @property {string} [pesan] Ringkasan akhir, saat selesai.
 */

/**
 * @typedef {Object} CfgMcq3
 * @property {string} judul
 * @property {string} perintah
 * @property {string} emoji
 * @property {SoalMcq3[]} bank
 * @property {boolean} [rating] Sertakan rating pada pesan akhir.
 */

/** Rating akhir dari persentase skor. */
function ratingDari(persen) {
  if (persen === 100) return '🏆 Sempurna!';
  if (persen >= 80) return '🌟 Hebat!';
  if (persen >= 60) return '👍 Bagus!';
  if (persen >= 40) return '💪 Lumayan!';
  return '🎯 Coba lagi ya!';
}

/**
 * Susun tiga opsi: jawaban benar + 2 pengecoh dari pool, posisi kunci
 * berotasi per indeks soal agar tidak selalu di posisi yang sama.
 * @param {string} benar
 * @param {string[]} pool Kandidat pengecoh (tanpa duplikat jawaban benar).
 * @param {number} i Indeks soal.
 * @returns {string[]}
 */
function buatOpsiTiga(benar, pool, i) {
  const pengecoh = pool.filter((p) => p !== benar);
  const a = pengecoh[i % pengecoh.length];
  const b = pengecoh[(i + 1) % pengecoh.length];
  const kelompok = [benar, a, b];
  const posisi = i % 3;
  if (posisi !== 0) [kelompok[0], kelompok[posisi]] = [kelompok[posisi], kelompok[0]];
  return kelompok;
}

/**
 * Pabrik sesi kuis MCQ per chat: bank diacak, jawaban A-C / 1-3 (atau teks
 * opsi), maju otomatis, pembahasan per soal, satu sesi aktif per chatId.
 * @param {CfgMcq3} cfg
 * @returns {{ mulai: (chatId: string, opts?: { jumlah?: number, rand?: () => number, now?: number }) => TampilMcq3, jawab: (chatId: string, pilihan: string|number) => HasilMcq3|{ error: string }|null, batal: (chatId: string) => boolean, formatSoal: (t: TampilMcq3) => string }}
 */
function buatKuisMcq(cfg) {
  /** @type {Map<string, { soal: SoalMcq3[], idx: number, benar: number, salah: number, expiresAt: number }>} */
  const sesi = new Map();
  /** @param {{ soal: SoalMcq3[], idx: number }} state @returns {TampilMcq3} */
  const tampil = (state) => {
    const soal = state.soal[state.idx];
    return {
      nomor: state.idx + 1, total: state.soal.length, tanya: soal.tanya,
      opsi: [...soal.opsi], jawabanBenar: soal.opsi[soal.kunci], bahas: soal.bahas,
    };
  };
  return {
    mulai(chatId, { jumlah = 5, rand = Math.random, now = Date.now() } = {}) {
      angkaDalam(jumlah, 1, cfg.bank.length, `Jumlah soal harus angka 1-${cfg.bank.length}. Contoh: ${cfg.perintah} 3`);
      const aktif = ambilSesi(sesi, chatId, now);
      if (aktif) {
        throw new Error(`Masih ada ${cfg.judul} berjalan (soal ${aktif.idx + 1}/${aktif.soal.length}). Ketik ${cfg.perintah} batal dulu.`);
      }
      const state = {
        soal: acakList(cfg.bank, rand).slice(0, jumlah).map((s) => structuredClone(s)),
        idx: 0, benar: 0, salah: 0, expiresAt: now + GAME3_SESSION_TTL,
      };
      sesi.set(chatId, state);
      return tampil(state);
    },
    jawab(chatId, pilihan) {
      const state = ambilSesi(sesi, chatId);
      if (!state) return null;
      const raw = String(pilihan ?? '').trim();
      const kecil = raw.toLowerCase();
      let idxOpsi = /^[a-d]$/.test(kecil) ? kecil.charCodeAt(0) - 97 : /^[1-4]$/.test(kecil) ? Number(kecil) - 1 : -1;
      const soal = state.soal[state.idx];
      if (idxOpsi < 0) idxOpsi = kecil ? soal.opsi.findIndex((o) => o.toLowerCase() === kecil) : -1;
      if (idxOpsi < 0 || idxOpsi >= soal.opsi.length) {
        return { error: `Pilihan tidak dikenali. Jawab dengan huruf A-${'ABCD'[soal.opsi.length - 1]} atau tulis jawabannya.` };
      }
      const benar = idxOpsi === soal.kunci;
      if (benar) state.benar += 1; else state.salah += 1;
      const total = state.soal.length;
      state.idx += 1;
      const hasil = /** @type {HasilMcq3} */ ({
        nomor: state.idx, total, benar,
        jawabanBenar: soal.opsi[soal.kunci], jawabanUser: soal.opsi[idxOpsi],
        skor: { benar: state.benar, salah: state.salah }, sisa: total - state.idx,
        pembahasan: soal.bahas,
      });
      if (state.idx >= total) {
        sesi.delete(chatId);
        hasil.selesai = true;
        const persen = Math.round((state.benar / total) * 100);
        hasil.pesan = `🏁 ${cfg.judul} selesai!\n◉ Skor: ${state.benar}/${total} (${persen}%)`;
        if (cfg.rating) {
          hasil.rating = ratingDari(persen);
          hasil.pesan += `\n◉ Rating: ${hasil.rating}`;
        }
      } else {
        hasil.berikutnya = tampil(state);
      }
      return hasil;
    },
    batal(chatId) {
      return sesi.delete(chatId);
    },
    formatSoal(t) {
      const opsi = t.opsi.map((o, i) => `${'ABCD'[i]}. ${o}`).join('\n');
      return `${cfg.emoji} *${cfg.judul}* — Soal ${t.nomor}/${t.total}\n◉ ${t.tanya}\n${opsi}\n_Balas huruf A-${'ABCD'[t.opsi.length - 1]} • ${cfg.perintah} batal untuk berhenti_`;
    },
  };
}

// ── #486 Tebak makanan khas daerah ───────────────────────────────────

/** @typedef {{ makanan: string, daerah: string, deskripsi: string }} ItemMakanan */

/** @type {ItemMakanan[]} */
export const MAKANAN_BANK = [
  { makanan: 'Rendang', daerah: 'Sumatera Barat', deskripsi: 'daging sapi dimasak santan dan rempah berjam-jam hingga kering' },
  { makanan: 'Pempek', daerah: 'Sumatera Selatan', deskripsi: 'kue ikan disajikan dengan kuah cuko asam pedas' },
  { makanan: 'Kuah beulangong', daerah: 'Aceh', deskripsi: 'gulai khas kampung yang dimasak gotong-royong dalam kawah besar' },
  { makanan: 'Saksang', daerah: 'Sumatera Utara', deskripsi: 'daging babi atau anjing dimasak darah dan andaliman' },
  { makanan: 'Arsik', daerah: 'Sumatera Utara', deskripsi: 'ikan mas dimasak bumbu kuning andaliman tanpa santan' },
  { makanan: 'Nasi gemuk', daerah: 'Riau', deskripsi: 'nasi gurih santan dengan serundeng dan sambal ikan' },
  { makanan: 'Gonggong', daerah: 'Kepulauan Riau', deskripsi: 'siput laut rebus disantap dengan sambal cuka' },
  { makanan: 'Pendap', daerah: 'Bengkulu', deskripsi: 'ikan dan parut kelapa dibungkus daun taro lalu dikukus' },
  { makanan: 'Seruit', daerah: 'Lampung', deskripsi: 'ikan goreng dicampur sambal dan tempoyak' },
  { makanan: 'Lempah kuning', daerah: 'Kep. Bangka Belitung', deskripsi: 'ikan berkuah kunyit asam segar' },
  { makanan: 'Kerak telor', daerah: 'Jakarta', deskripsi: 'telur beras ketan dibakar arang dengan serundeng' },
  { makanan: 'Nasi liwet', daerah: 'Jawa Tengah', deskripsi: 'nasi gurih santan dengan areh, suwiran ayam, dan labu siam' },
  { makanan: 'Lumpia', daerah: 'Jawa Tengah', deskripsi: 'kulit tipi berisi rebung dan telur, khas kota Semarang' },
  { makanan: 'Gudeg', daerah: 'DI Yogyakarta', deskripsi: 'nangka muda dimasak santan hingga manis legit' },
  { makanan: 'Rawon', daerah: 'Jawa Timur', deskripsi: 'sup daging berkuah hitam kluwek' },
  { makanan: 'Lontong balap', daerah: 'Jawa Timur', deskripsi: 'lontong dengan tahu, lentho, tauge, dan kuah petis' },
  { makanan: 'Batagor', daerah: 'Jawa Barat', deskripsi: 'bakso tahu goreng disiram kuah kacang pedas' },
  { makanan: 'Sate bandeng', daerah: 'Banten', deskripsi: 'daging bandeng lunak dibakar di atas arang' },
  { makanan: 'Babi guling', daerah: 'Bali', deskripsi: 'babi utuh dibumbui kunyit dan serai lalu dipanggang' },
  { makanan: 'Ayam taliwang', daerah: 'Nusa Tenggara Barat', deskripsi: 'ayam muda bakar dengan sambal pedas terasi' },
  { makanan: "Se'i", daerah: 'Nusa Tenggara Timur', deskripsi: "daging sapi asap khas Kupang dengan sambal lu'at" },
  { makanan: 'Bubur pedas', daerah: 'Kalimantan Barat', deskripsi: 'bubur beras sangrai dengan kelapa dan rempah banyak' },
  { makanan: 'Soto Banjar', daerah: 'Kalimantan Selatan', deskripsi: 'soto ayam berkuah bening dengan perkedel kentang' },
  { makanan: 'Nasi bekepor', daerah: 'Kalimantan Timur', deskripsi: 'nasi gurih sereh dan santan khas Kutai' },
  { makanan: 'Coto Makassar', daerah: 'Sulawesi Selatan', deskripsi: 'sup jeroan berkuah kacang gurih' },
  { makanan: 'Ikan bakar dabu-dabu', daerah: 'Sulawesi Utara', deskripsi: 'ikan bakar dengan sambal tomat mentah limau' },
  { makanan: 'Binthe biluhuta', daerah: 'Gorontalo', deskripsi: 'sup jagung muda dengan kelapa dan ikan teri' },
  { makanan: 'Kaledo', daerah: 'Sulawesi Tengah', deskripsi: 'sup kaki lembu berkuah kuning khas Palu' },
  { makanan: 'Sinonggi', daerah: 'Sulawesi Tenggara', deskripsi: 'penganan sagu kenyal disantap dengan gulai kelapa' },
  { makanan: 'Jepa', daerah: 'Sulawesi Barat', deskripsi: 'kue sagu panggang kenyal dari Mandar' },
  { makanan: 'Gohu ikan', daerah: 'Maluku', deskripsi: 'ikan mentah segar bercampur jeruk nipis dan kemiri' },
  { makanan: 'Nasi jaha', daerah: 'Maluku Utara', deskripsi: 'nasi santan dibakar dalam batang bambu' },
  { makanan: 'Papeda', daerah: 'Papua', deskripsi: 'bubur sagu kenyal dimakan dengan kuah kuning ikan' },
];

const DAERAH_MAKANAN = [...new Set(MAKANAN_BANK.map((m) => m.daerah))];
const MAKANAN_MCQ = MAKANAN_BANK.map((m, i) => {
  const opsi = buatOpsiTiga(m.daerah, DAERAH_MAKANAN, i);
  return {
    tanya: `"${m.makanan}" — ${m.deskripsi}. Makanan khas daerah mana?`,
    opsi,
    kunci: opsi.indexOf(m.daerah),
    bahas: `${m.makanan} berasal dari ${m.daerah}.`,
  };
});

const makananEngine = buatKuisMcq({ judul: 'Tebak Makanan Khas Daerah', perintah: '.tebakmakanan', emoji: '🍜', bank: MAKANAN_MCQ });

/** Mulai ronde tebak makanan khas daerah untuk chat; Error bila masih ada ronde aktif. */
export const makananMulai = makananEngine.mulai;

/** Jawab soal makanan aktif (A-C / 1-3 / teks opsi); null bila tanpa sesi, { error } bila pilihan tak dikenal. */
export const makananJawab = makananEngine.jawab;

/** Hentikan ronde tebak makanan chat; true bila ada ronde yang dihapus. */
export const makananBatal = makananEngine.batal;

/** Format soal tebak makanan untuk balasan chat. */
export const formatMakananSoal = makananEngine.formatSoal;

// ── #487 Tebak profesi ───────────────────────────────────────────────

/** @typedef {{ profesi: string, tugas: string }} ItemProfesi */

/** @type {ItemProfesi[]} */
export const PROFESI_BANK = [
  { profesi: 'Dokter', tugas: 'memeriksa pasien, menegakkan diagnosis, dan menulis resep obat' },
  { profesi: 'Guru', tugas: 'mengajar pelajaran kepada murid di sekolah' },
  { profesi: 'Pilot', tugas: 'mengemudikan pesawat terbang dari bandara asal ke bandara tujuan' },
  { profesi: 'Pramugari', tugas: 'melayani dan menjaga keselamatan penumpang di dalam kabin pesawat' },
  { profesi: 'Nelayan', tugas: 'menangkap ikan di laut untuk dijual ke pasar' },
  { profesi: 'Petani', tugas: 'menggarap sawah dan menanam padi sampai panen' },
  { profesi: 'Hakim', tugas: 'memimpin sidang pengadilan dan menjatuhkan putusan' },
  { profesi: 'Jaksa', tugas: 'menuntut pelaku di persidangan sebagai penuntut umum' },
  { profesi: 'Pengacara', tugas: 'membela kepentingan kliennya di pengadilan' },
  { profesi: 'Arsitek', tugas: 'menggambar rancangan bangunan sebelum dibangun' },
  { profesi: 'Akuntan', tugas: 'mencatat dan mengaudit pembukuan keuangan perusahaan' },
  { profesi: 'Apoteker', tugas: 'menyiapkan obat dan menjelaskan aturan pakainya di apotek' },
  { profesi: 'Perawat', tugas: 'membantu dokter merawat pasien di rumah sakit' },
  { profesi: 'Bidan', tugas: 'mendampingi ibu hamil dan membantu proses persalinan' },
  { profesi: 'Masinis', tugas: 'mengemudikan kereta api mengikuti sinyal jalur' },
  { profesi: 'Nahkoda', tugas: 'memimpin awak kapal dan memutuskan jalur pelayaran' },
  { profesi: 'Koki', tugas: 'menyiapkan menu dan memasak hidangan di dapur restoran' },
  { profesi: 'Penyiar', tugas: 'mengisi siaran, membacakan berita, dan menemani pendengar radio' },
  { profesi: 'Fotografer', tugas: 'memburu momen terbaik lewat lensa kamera' },
  { profesi: 'Penjahit', tugas: 'mengukur bahan, memotong pola, lalu menjahitnya menjadi pakaian' },
  { profesi: 'Pustakawan', tugas: 'mengelola koleksi dan melayani peminjaman buku di perpustakaan' },
  { profesi: 'Arkeolog', tugas: 'menggali dan meneliti peninggalan manusia zaman purba' },
  { profesi: 'Astronom', tugas: 'mengamati bintang dan planet dengan teleskop' },
  { profesi: 'Geolog', tugas: 'meneliti batuan, gunung berapi, dan struktur bumi' },
  { profesi: 'Dokter hewan', tugas: 'memeriksa dan mengobati hewan peliharaan yang sakit' },
  { profesi: 'Pemrogram', tugas: 'menulis kode untuk membangun aplikasi dan situs' },
  { profesi: 'Kurir', tugas: 'mengantar paket dari gudang sampai alamat penerima' },
  { profesi: 'Pemadam kebakaran', tugas: 'memadamkan api dan menyelamatkan korban kebakaran' },
  { profesi: 'Mekanik', tugas: 'membongkar dan memperbaiki mesin kendaraan di bengkel' },
  { profesi: 'Pemandu wisata', tugas: 'menemani wisatawan sekaligus menjelaskan sejarah tempat yang dikunjungi' },
];

const NAMA_PROFESI = PROFESI_BANK.map((p) => p.profesi);
const PROFESI_MCQ = PROFESI_BANK.map((p, i) => {
  const opsi = buatOpsiTiga(p.profesi, NAMA_PROFESI, i);
  return {
    tanya: `Tugas: ${p.tugas}. Profesi apa itu?`,
    opsi,
    kunci: opsi.indexOf(p.profesi),
    bahas: `Yang bertugas ${p.tugas} adalah ${p.profesi}.`,
  };
});

const profesiEngine = buatKuisMcq({ judul: 'Tebak Profesi', perintah: '.tebakprofesi', emoji: '🧑‍🏭', bank: PROFESI_MCQ });

/** Mulai ronde tebak profesi untuk chat; Error bila masih ada ronde aktif. */
export const profesiMulai = profesiEngine.mulai;

/** Jawab soal profesi aktif (A-C / 1-3 / teks opsi); null bila tanpa sesi, { error } bila pilihan tak dikenal. */
export const profesiJawab = profesiEngine.jawab;

/** Hentikan ronde tebak profesi chat; true bila ada ronde yang dihapus. */
export const profesiBatal = profesiEngine.batal;

/** Format soal tebak profesi untuk balasan chat. */
export const formatProfesiSoal = profesiEngine.formatSoal;

// ── #488 Tebak film dari sinopsis ────────────────────────────────────

/** @typedef {{ judul: string, sinopsis: string }} ItemFilm */

/** @type {ItemFilm[]} */
export const FILM_BANK = [
  { judul: 'Laskar Pelangi', sinopsis: 'Di sekolah Muhammadiyah Belitung yang nyaris dibubarkan, sepuluh siswa belajar penuh semangat bersama guru mereka yang setia.' },
  { judul: 'Ada Apa dengan Cinta?', sinopsis: 'Siswi SMA populer di Bandung jatuh hati pada ketua geng penyuka syair yang dingin.' },
  { judul: 'Ayat-Ayat Cinta', sinopsis: 'Mahasiswa Indonesia berprestasi merantau ke Mesir, kagum pada mahasiswi Jerman, lalu hidupnya diuji tuduhan yang menghantam.' },
  { judul: 'Dilan 1990', sinopsis: 'Anak motor Bandung tahun 1990 mendekati siswi pindahan dengan caramanya yang jenaka sampai keduanya pacaran.' },
  { judul: 'Habibie & Ainun', sinopsis: 'Kisah dokter muda dan insinyur pesawat yang saling menyayangi sampai akhir hayat; diangkat dari memoar presiden ketiga RI.' },
  { judul: '5 cm', sinopsis: 'Lima sahabat lama yang berpisah tiga tahun menuntaskan pendakian Semeru bersama sesuai perjanjian mereka.' },
  { judul: 'Denias Senandung Di Atas Awan', sinopsis: 'Anak Papua berjuang bersekolah di lembah, memperebutkan papan tulis tua di sekolah berlantai papan.' },
  { judul: 'Nagabonar', sinopsis: 'Petani kampung mendadak kaya lalu menyebut dirinya bangsawan, sementara anaknya yang pulang dari luar negeri menentang gaya hidupnya.' },
  { judul: 'Pengabdi Setan', sinopsis: 'Sejak ibu mereka sakit, anggota keluarga di rumah tua diganggu sosok berjubah yang menyuruh mereka berbakti.' },
  { judul: 'Serbuan Maut', sinopsis: 'Tim polisi elit mengepung gedung kumuh dikuasai preman dan bertarung hidup-mati naik lantai demi lantai.' },
  { judul: 'Titanic', sinopsis: 'Gadis bangsawan dan pemuda miskin saling mencintai di kapal raksasa yang akhirnya menabrak gunung es.' },
  { judul: 'Avatar', sinopsis: 'Marine lumpuh dikirim ke bulan hutan Pandora dan hidup lewat tubuh pengganti biru hingga jatuh cinta pada putri suku aslinya.' },
  { judul: "Harry Potter and the Philosopher's Stone", sinopsis: 'Anak yatim berusia sebelas tahun menerima surat masuk ke sekolah sihir dan menemukan teman, olahraga terbang, serta batu misterius.' },
  { judul: 'The Lion King', sinopsis: 'Anak singa lari dari tanah kelahiran setelah ayahnya tewas akibat ulah pamannya, lalu pulang merebut tahta.' },
  { judul: 'Frozen', sinopsis: 'Saudari kerajaan yang menyembunyikan kekuatan es membekukan negerinya; adiknya berangkat mencarinya bersama penjual es dan rusa.' },
  { judul: 'Finding Nemo', sinopsis: 'Ikan badut kecil terjaring di laut luas; ayahnya yang pemalu berkeliling samudra untuk mencarinya.' },
  { judul: 'Up', sinopsis: 'Kakek pemalu mengikat ribuan balon ke rumahnya dan terbang ke Amerika Selatan, ketahuan anak pramuka yang tak sengaja ikut.' },
  { judul: 'Spider-Man', sinopsis: 'Siswa SMA digigit laba-laba hasil rekayasa lalu mendapat kekuatan memanjat dan melontarkan jaring.' },
  { judul: 'The Dark Knight', sinopsis: 'Ksatria bertopeng kelelawar menghadapi penjahat berdandanan badut yang mengguncang kota Gotham.' },
  { judul: 'Inception', sinopsis: 'Tim pencuri profesional masuk ke mimpi orang lain untuk menanamkan gagasan, lapis demi lapis.' },
  { judul: 'Interstellar', sinopsis: 'Bumi mulai tak layak huni; mantan pilot menerjajahi lubang cacing mencari planet baru bagi umat manusia.' },
  { judul: 'Toy Story', sinopsis: 'Mainan koboi kesayangan cemburu saat mainan astronot baru datang; keduanya terpisah dan harus pulang bersama.' },
  { judul: 'Shrek', sinopsis: 'Ogre hijau yang menyepi di rawa terpaksa menyelamatkan putri bersama keledai cerewet.' },
  { judul: 'Moana', sinopsis: 'Anak kepala suku pulau berlayar menemukan demigod untuk mengembalikan jantung dewi yang dicuri agar pulau kelaparan sembuh.' },
  { judul: 'Kung Fu Panda', sinopsis: 'Panda gemuk penjaga kedai mie ternyata terpilih sebagai pendekar naga dan harus belajar dari lima pendekar.' },
];

const JUDUL_FILM = FILM_BANK.map((f) => f.judul);
const FILM_MCQ = FILM_BANK.map((f, i) => {
  const opsi = buatOpsiTiga(f.judul, JUDUL_FILM, i);
  return {
    tanya: `Sinopsis: "${f.sinopsis}" Judul film apa itu?`,
    opsi,
    kunci: opsi.indexOf(f.judul),
    bahas: `Sinopsis itu milik film ${f.judul}.`,
  };
});

const filmEngine = buatKuisMcq({ judul: 'Tebak Film', perintah: '.tebakfilm', emoji: '🎬', bank: FILM_MCQ });

/** Mulai ronde tebak film dari sinopsis untuk chat; Error bila masih ada ronde aktif. */
export const filmMulai = filmEngine.mulai;

/** Jawab soal film aktif (A-C / 1-3 / teks opsi); null bila tanpa sesi, { error } bila pilihan tak dikenal. */
export const filmJawab = filmEngine.jawab;

/** Hentikan ronde tebak film chat; true bila ada ronde yang dihapus. */
export const filmBatal = filmEngine.batal;

/** Format soal tebak film untuk balasan chat. */
export const formatFilmSoal = filmEngine.formatSoal;

// ── #496 Tebak hewan dari ciri ───────────────────────────────────────

/** @typedef {{ hewan: string, ciri: string }} ItemHewan */

/** @type {ItemHewan[]} */
export const HEWAN_BANK = [
  { hewan: 'Gajah', ciri: 'mamalia darat terbesar dengan belalai panjang dan telinga lebar' },
  { hewan: 'Jerapah', ciri: 'leher sangat panjang untuk makan daun pohon tinggi, tubuhnya bertotol cokelat' },
  { hewan: 'Zebra', ciri: 'kuda liar Afrika dengan garis-garis hitam putih di seluruh tubuh' },
  { hewan: 'Komodo', ciri: 'kadal raksasa endemik Indonesia yang hidup di Pulau Komodo' },
  { hewan: 'Orangutan', ciri: 'kera berbulu kemerahan yang hidup di hutan Sumatera dan Kalimantan' },
  { hewan: 'Harimau sumatera', ciri: 'kucing besar bergaris dengan kumis tebal, predator puncak hutan Sumatera' },
  { hewan: 'Lumba-lumba', ciri: 'mamalia laut cerdas yang berkomunikasi dengan bunyi klik dan siulan' },
  { hewan: 'Paus biru', ciri: 'hewan terbesar yang pernah hidup di bumi, menyaring makanan lewat balen' },
  { hewan: 'Hiu', ciri: 'predator laut yang rangkanya dari tulang rawan dan giginya terus berganti' },
  { hewan: 'Kura-kura', ciri: 'reptil berjalan lambat yang menyembunyikan kepala dan kaki ke dalam cangkang' },
  { hewan: 'Buaya', ciri: 'reptil sungai berahang kuat yang berburu sambil menyamarkan diri di air' },
  { hewan: 'Ular piton', ciri: 'ular besar tanpa racun yang mengalahkan mangsa dengan melilit' },
  { hewan: 'Burung hantu', ciri: 'burung bermata besar yang berburu malam hari dan bisa memutar kepalanya jauh' },
  { hewan: 'Elang', ciri: 'burung pemangsa berparuh bengkok dengan penglihatan tajam dari ketinggian' },
  { hewan: 'Kancil', ciri: 'hewan kecil yang jadi tokoh cerdik dalam banyak dongeng Nusantara' },
  { hewan: 'Semut', ciri: 'serangga kecil berkoloni yang bekerja bersama mengangkat makanan lebih besar tubuhnya' },
  { hewan: 'Lebah madu', ciri: 'serangga penghasil madu yang menari memberi tahu arah bunga ke temannya' },
  { hewan: 'Kupu-kupu', ciri: 'serangga bersayap indah yang hidupnya berubah dari ulat lewat metamorfosis' },
  { hewan: 'Kelelawar', ciri: 'mamalia satu-satunya yang benar-benar terbang, tidur terbalik di gua' },
  { hewan: 'Bunglon', ciri: 'kadal yang mengubah warna kulit dan menembakkan lidah panjang menangkap serangga' },
  { hewan: 'Kanguru', ciri: 'mamalia Australia berkantong yang bergerak dengan melompat kencang' },
  { hewan: 'Panda', ciri: 'beruang hitam putih dari Tiongkok yang makanannya hampir hanya bambu' },
  { hewan: 'Unta', ciri: 'hewan gurun berpunuk penyimpan lemak dan mampu tak minum berhari-hari' },
  { hewan: 'Penguin', ciri: 'burung yang tak bisa terbang, berenang lincah, dan hidup berkelompok di daerah dingin' },
  { hewan: 'Badak jawa', ciri: 'hewan bertanduk satu paling langka yang kini hanya hidup di Ujung Kulon' },
  { hewan: 'Cendrawasih', ciri: 'burung berbulu mempesona dari hutan Papua yang dijuluki burung surga' },
];

const NAMA_HEWAN = HEWAN_BANK.map((h) => h.hewan);
const HEWAN_MCQ = HEWAN_BANK.map((h, i) => {
  const opsi = buatOpsiTiga(h.hewan, NAMA_HEWAN, i);
  return {
    tanya: `Ciri: ${h.ciri}. Hewan apa itu?`,
    opsi,
    kunci: opsi.indexOf(h.hewan),
    bahas: `Ciri itu milik ${h.hewan}.`,
  };
});

const hewanEngine = buatKuisMcq({ judul: 'Tebak Hewan', perintah: '.tebakhewan', emoji: '🦁', bank: HEWAN_MCQ });

/** Mulai ronde tebak hewan dari ciri untuk chat; Error bila masih ada ronde aktif. */
export const hewanMulai = hewanEngine.mulai;

/** Jawab soal hewan aktif (A-C / 1-3 / teks opsi); null bila tanpa sesi, { error } bila pilihan tak dikenal. */
export const hewanJawab = hewanEngine.jawab;

/** Hentikan ronde tebak hewan chat; true bila ada ronde yang dihapus. */
export const hewanBatal = hewanEngine.batal;

/** Format soal tebak hewan untuk balasan chat. */
export const formatHewanSoal = hewanEngine.formatSoal;

// ── #490 Tebak logo lokal ────────────────────────────────────────────

/** @typedef {{ brand: string, deskripsi: string }} ItemLogo */

/** @type {ItemLogo[]} */
export const LOGO_BANK = [
  { brand: 'Gojek', deskripsi: 'layanan ojek daring berwarna hijau daun khas dengan tulisan putih' },
  { brand: 'Tokopedia', deskripsi: 'marketplace raksasa berwarna hijau; ikon aplikasinya huruf T putih di kotak hijau' },
  { brand: 'Garuda Indonesia', deskripsi: 'maskapai nasional dengan lambang burung mitologi biru berjambul di kepala' },
  { brand: 'Pertamina', deskripsi: 'BUMN pengelola migas; logonya paduan biru dan hijau berbentuk panah energi' },
  { brand: 'Telkomsel', deskripsi: 'operator seluler terbesar; logonya merah menyala dan huruf awalnya mirip menara' },
  { brand: 'Kereta Api Indonesia', deskripsi: 'perusahaan transportasi rel; logonya lingkaran biru berisi roda kereta bersayap' },
  { brand: 'PLN', deskripsi: 'perusahaan listrik negara; logonya berwarna biru dengan ikon kuning di sampingnya' },
  { brand: 'BNI', deskripsi: 'bank BUMN yang namanya selalu melekat dengan angka 46; warna logonya oranye' },
  { brand: 'BRI', deskripsi: 'bank BUMN berlogo biru; ikonnya menyerupai butir padi yang berkilau' },
  { brand: 'Bank Mandiri', deskripsi: 'bank BUMN dengan logo biru-kuning berbentuk gelombang energi bertumpuk' },
  { brand: 'OVO', deskripsi: 'dompet digital berwarna ungu khas; ikon aplikasinya bulatan ungu bertulisan putih' },
  { brand: 'Grab', deskripsi: 'aplikasi transportasi dan pesan-antar yang identik hijau, saingan dekat Gojek' },
  { brand: 'Shopee', deskripsi: 'marketplace berwarna oranye; ikon aplikasinya tas belanja dengan huruf S putih' },
  { brand: 'Aqua', deskripsi: 'air mineral berlogo biru yang menggambarkan gunung dan gelombang air' },
  { brand: 'Indomie', deskripsi: 'mi instan paling legendaris; kemasannya kuning dengan tulisan merah dan gambar semangkuk mi' },
  { brand: 'Kapal Api', deskripsi: 'kopi tubruk legendaris; logonya gambar kapal uap berwarna merah' },
  { brand: 'Frisian Flag', deskripsi: 'susu kental manis yang akrab disebut susu bendera karena logonya bendera merah putih' },
  { brand: 'Blue Bird', deskripsi: 'taksi legendaris dengan armada biru; logonya burung biru sedang terbang' },
  { brand: 'JNE', deskripsi: 'jasa pengiriman paket veteran; logonya tiga huruf kapital berwarna merah' },
  { brand: 'Bank Syariah Indonesia', deskripsi: 'bank hasil merger tiga bank syariah; warna logonya hijau khas' },
  { brand: 'CIMB Niaga', deskripsi: 'bank swasta besar berlogo merah; nama belakangnya berarti niaga' },
];

const NAMA_BRAND = LOGO_BANK.map((l) => l.brand);
const LOGO_MCQ = LOGO_BANK.map((l, i) => {
  const opsi = buatOpsiTiga(l.brand, NAMA_BRAND, i);
  return {
    tanya: `Logo: ${l.deskripsi}. Brand apa itu?`,
    opsi,
    kunci: opsi.indexOf(l.brand),
    bahas: `Deskripsi itu cocok untuk logo ${l.brand}.`,
  };
});

const logoEngine = buatKuisMcq({ judul: 'Tebak Logo Lokal', perintah: '.tebaklogo', emoji: '🪧', bank: LOGO_MCQ });

/** Mulai ronde tebak logo brand Indonesia untuk chat; Error bila masih ada ronde aktif. */
export const logoMulai = logoEngine.mulai;

/** Jawab soal logo aktif (A-C / 1-3 / teks opsi); null bila tanpa sesi, { error } bila pilihan tak dikenal. */
export const logoJawab = logoEngine.jawab;

/** Hentikan ronde tebak logo chat; true bila ada ronde yang dihapus. */
export const logoBatal = logoEngine.batal;

/** Format soal tebak logo untuk balasan chat. */
export const formatLogoSoal = logoEngine.formatSoal;

// ── #499 Kuis kabupaten/kota Indonesia ───────────────────────────────

/** @typedef {{ kota: string, provinsi: string }} ItemKabKota */

/** @type {ItemKabKota[]} */
export const KABKOTA_BANK = [
  { kota: 'Bandung', provinsi: 'Jawa Barat' },
  { kota: 'Sukabumi', provinsi: 'Jawa Barat' },
  { kota: 'Semarang', provinsi: 'Jawa Tengah' },
  { kota: 'Surabaya', provinsi: 'Jawa Timur' },
  { kota: 'Malang', provinsi: 'Jawa Timur' },
  { kota: 'Medan', provinsi: 'Sumatera Utara' },
  { kota: 'Padang', provinsi: 'Sumatera Barat' },
  { kota: 'Palembang', provinsi: 'Sumatera Selatan' },
  { kota: 'Pekanbaru', provinsi: 'Riau' },
  { kota: 'Batam', provinsi: 'Kepulauan Riau' },
  { kota: 'Pontianak', provinsi: 'Kalimantan Barat' },
  { kota: 'Banjarmasin', provinsi: 'Kalimantan Selatan' },
  { kota: 'Samarinda', provinsi: 'Kalimantan Timur' },
  { kota: 'Manado', provinsi: 'Sulawesi Utara' },
  { kota: 'Makassar', provinsi: 'Sulawesi Selatan' },
  { kota: 'Palu', provinsi: 'Sulawesi Tengah' },
  { kota: 'Kendari', provinsi: 'Sulawesi Tenggara' },
  { kota: 'Gorontalo', provinsi: 'Gorontalo' },
  { kota: 'Ambon', provinsi: 'Maluku' },
  { kota: 'Ternate', provinsi: 'Maluku Utara' },
  { kota: 'Jayapura', provinsi: 'Papua' },
  { kota: 'Sorong', provinsi: 'Papua Barat' },
  { kota: 'Denpasar', provinsi: 'Bali' },
  { kota: 'Mataram', provinsi: 'Nusa Tenggara Barat' },
  { kota: 'Kupang', provinsi: 'Nusa Tenggara Timur' },
  { kota: 'Yogyakarta', provinsi: 'DI Yogyakarta' },
  { kota: 'Serang', provinsi: 'Banten' },
  { kota: 'Bandar Lampung', provinsi: 'Lampung' },
];

const NAMA_PROVINSI = [...new Set(KABKOTA_BANK.map((k) => k.provinsi))];
const KABKOTA_MCQ = KABKOTA_BANK.map((k, i) => {
  const opsi = buatOpsiTiga(k.provinsi, NAMA_PROVINSI, i);
  return {
    tanya: `Kota/kabupaten ${k.kota} terletak di provinsi mana?`,
    opsi,
    kunci: opsi.indexOf(k.provinsi),
    bahas: `${k.kota} terletak di ${k.provinsi}.`,
  };
});

const kabkotaEngine = buatKuisMcq({ judul: 'Kuis Kabupaten/Kota', perintah: '.kabkota', emoji: '🏙️', bank: KABKOTA_MCQ });

/** Mulai ronde kuis kota → provinsi untuk chat; Error bila masih ada ronde aktif. */
export const kabkotaMulai = kabkotaEngine.mulai;

/** Jawab soal kabupaten/kota aktif (A-C / 1-3 / teks opsi); null bila tanpa sesi, { error } bila pilihan tak dikenal. */
export const kabkotaJawab = kabkotaEngine.jawab;

/** Hentikan ronde kuis kabupaten/kota chat; true bila ada ronde yang dihapus. */
export const kabkotaBatal = kabkotaEngine.batal;

/** Format soal kuis kabupaten/kota untuk balasan chat. */
export const formatKabkotaSoal = kabkotaEngine.formatSoal;

// ── #493 Tebak tahun sejarah ─────────────────────────────────────────

/** @typedef {{ peristiwa: string, tahun: number, bahas: string }} SoalTahun */

/** @type {SoalTahun[]} */
export const TAHUN_BANK = [
  { peristiwa: 'Proklamasi Kemerdekaan Indonesia', tahun: 1945, bahas: 'Dibacakan Soekarno didampingi Hatta di Jakarta.' },
  { peristiwa: 'Sumpah Pemuda', tahun: 1928, bahas: 'Kongres Pemuda II di Batavia menyatukan janji satu nusa, satu bangsa, satu bahasa.' },
  { peristiwa: 'Pertempuran 10 November Surabaya', tahun: 1945, bahas: 'Arek-arek Surabaya melawan pasukan Sekutu; diperingati sebagai Hari Pahlawan.' },
  { peristiwa: 'Bandung Lautan Api', tahun: 1946, bahas: 'Warga dan TRI membakar Bandung Selatan agar tak dipakai Sekutu dan NICA.' },
  { peristiwa: 'Serangan Umum 1 Maret', tahun: 1949, bahas: 'TNI menduduki kembali Yogyakarta selama enam jam untuk membuktikan RI masih ada.' },
  { peristiwa: 'Konferensi Asia-Afrika', tahun: 1955, bahas: 'Pertemuan negara-negara Asia-Afrika pertama digelar di Bandung.' },
  { peristiwa: 'Indonesia menjadi anggota PBB', tahun: 1950, bahas: 'RI resmi diterima sebagai anggota PBB.' },
  { peristiwa: 'Pemilu pertama Indonesia', tahun: 1955, bahas: 'Pemilu legislatif pertama bagi warga Indonesia merdeka.' },
  { peristiwa: 'Asian Games kedua digelar di Jakarta', tahun: 1962, bahas: 'Indonesia pertama kali menjadi tuan rumah Asian Games.' },
  { peristiwa: 'Irian Barat kembali ke Indonesia', tahun: 1963, bahas: 'Penyerahan administrasi Irian Barat sesuai hasil perundingan New York.' },
  { peristiwa: 'Supersemar dikeluarkan', tahun: 1966, bahas: 'Surat keputusan presiden yang menyerahkan kewenangan pengamanan negara.' },
  { peristiwa: 'Taman Mini Indonesia Indah diresmikan', tahun: 1975, bahas: 'Taman budaya Indonesia di Jakarta dibuka untuk publik.' },
  { peristiwa: 'Satelit Palapa A1 diluncurkan', tahun: 1976, bahas: 'Indonesia menjadi negara berkembang pertama pemilik satelit domestik.' },
  { peristiwa: 'Presiden Soeharto berhenti (Reformasi)', tahun: 1998, bahas: 'Era Orde Baru berakhir dan B.J. Habibie dilantik.' },
  { peristiwa: 'Tsunami Samudra Hindia melanda Aceh', tahun: 2004, bahas: 'Gempa 9,1 skala Richter memicu tsunami besar di pantai Samudra Hindia.' },
  { peristiwa: 'Pekan Olahraga Nasional pertama digelar', tahun: 1948, bahas: 'PON pertama berlangsung di Solo.' },
  { peristiwa: 'Deklarasi Djuanda dikeluarkan', tahun: 1957, bahas: 'Menyatakan laut antarpulau Indonesia sebagai satu kesatuan wilayah.' },
  { peristiwa: 'Konferensi Meja Bundar digelar', tahun: 1949, bahas: 'Perundingan di Den Haag yang mengakui kedaulatan RI.' },
  { peristiwa: 'Tembok Berlin roboh', tahun: 1989, bahas: 'Simbol akhir Perang Dingin di Jerman.' },
  { peristiwa: 'Apollo 11 mendarat di bulan', tahun: 1969, bahas: 'Neil Armstrong menjadi manusia pertama yang berjalan di bulan.' },
  { peristiwa: 'Kapal Titanic tenggelam', tahun: 1912, bahas: 'Kapal yang dijuluki tak tenggelam menabrak gunung es di Atlantik Utara.' },
  { peristiwa: 'Piala Dunia pertama digelar', tahun: 1930, bahas: 'Turnamen sepak bola internasional pertama berlangsung di Uruguay.' },
];

/** @typedef {{ nomor: number, total: number, tanya: string, jawabanBenar: number, bahas: string }} TampilTahun */
/** @typedef {{ nomor: number, total: number, benar: boolean, jawabanBenar: number, jawabanUser: number, skor: { benar: number, salah: number }, sisa: number, bahas: string, berikutnya?: TampilTahun, selesai?: boolean, pesan?: string }} HasilTahun */

/** @type {Map<string, { soal: SoalTahun[], idx: number, benar: number, salah: number, expiresAt: number }>} */
const sesiTahun = new Map();

/** @param {{ soal: SoalTahun[], idx: number }} state @returns {TampilTahun} */
function tampilTahun(state) {
  const soal = state.soal[state.idx];
  return {
    nomor: state.idx + 1, total: state.soal.length,
    tanya: `Tahun berapa ${soal.peristiwa}?`,
    jawabanBenar: soal.tahun, bahas: `${soal.peristiwa}: ${soal.bahas}`,
  };
}

/**
 * Mulai ronde tebak tahun sejarah (jawaban tahun 4 digit, harus persis).
 * Error bila jumlah tak valid atau masih ada ronde aktif.
 * @param {string} chatId
 * @param {{ jumlah?: number, rand?: () => number, now?: number }} [opts]
 * @returns {TampilTahun}
 */
export function tahunMulai(chatId, { jumlah = 5, rand = Math.random, now = Date.now() } = {}) {
  angkaDalam(jumlah, 1, TAHUN_BANK.length, `Jumlah soal harus angka 1-${TAHUN_BANK.length}. Contoh: .tahun 3`);
  const aktif = ambilSesi(sesiTahun, chatId, now);
  if (aktif) throw new Error(`Masih ada tebak tahun berjalan (soal ${aktif.idx + 1}/${aktif.soal.length}). Ketik .tahun batal dulu.`);
  const state = {
    soal: acakList(TAHUN_BANK, rand).slice(0, jumlah).map((s) => structuredClone(s)),
    idx: 0, benar: 0, salah: 0, expiresAt: now + GAME3_SESSION_TTL,
  };
  sesiTahun.set(chatId, state);
  return tampilTahun(state);
}

/**
 * Jawab soal tebak tahun aktif dengan tahun 4 digit (penilaian persis);
 * null bila tanpa sesi, { error } bila jawaban bukan tahun 4 digit.
 * @param {string} chatId
 * @param {string|number} angka
 * @returns {HasilTahun|{ error: string }|null}
 */
export function tahunJawab(chatId, angka) {
  const state = ambilSesi(sesiTahun, chatId);
  if (!state) return null;
  const digit = String(angka ?? '').trim().replace(/\D/g, '');
  if (digit.length !== 4) return { error: 'Jawaban harus tahun 4 digit. Contoh: 1928' };
  const nilai = Number(digit);
  const soal = state.soal[state.idx];
  const benar = nilai === soal.tahun;
  if (benar) state.benar += 1; else state.salah += 1;
  const total = state.soal.length;
  state.idx += 1;
  const hasil = /** @type {HasilTahun} */ ({
    nomor: state.idx, total, benar,
    jawabanBenar: soal.tahun, jawabanUser: nilai,
    skor: { benar: state.benar, salah: state.salah }, sisa: total - state.idx,
    bahas: `${soal.peristiwa}: ${soal.bahas}`,
  });
  if (state.idx >= total) {
    sesiTahun.delete(chatId);
    hasil.selesai = true;
    const persen = Math.round((state.benar / total) * 100);
    hasil.pesan = `🏁 Tebak tahun selesai!\n◉ Skor: ${state.benar}/${total} (${persen}%)`;
  } else {
    hasil.berikutnya = tampilTahun(state);
  }
  return hasil;
}

/** Hentikan ronde tebak tahun chat; true bila ada ronde yang dihapus. */
export function tahunBatal(chatId) {
  return sesiTahun.delete(chatId);
}

/** Format soal tebak tahun untuk balasan chat. */
export function formatTahunSoal(t) {
  return `📅 *Tebak Tahun Sejarah* — Soal ${t.nomor}/${t.total}\n◉ ${t.tanya}\n_Balas tahun 4 digit • .tahun batal untuk berhenti_`;
}

// ── #489 Tebak angka higher/lower ────────────────────────────────────

/** Jumlah percobaan minimum untuk gelar "hebat" pada tebak angka. */
export const ANGKA_BATAS_HEBAT = 8;

/** @typedef {{ nomor: number, total: number, tanya: string, jawabanBenar: number, bahas: string }} TampilAngka */
/** @typedef {{ target: number, percobaan: number, expiresAt: number }} SesiAngka */
/** @type {Map<string, SesiAngka>} */
const sesiAngka = new Map();

/**
 * Mulai ronde tebak angka: bot menyimpan angka 1-100, pemain menebak.
 * Error bila masih ada ronde aktif.
 * @param {string} chatId
 * @param {{ rand?: () => number, now?: number }} [opts]
 * @returns {{ target: number, batasHebat: number, percobaan: number, pesan: string }}
 */
export function angkaMulai(chatId, { rand = Math.random, now = Date.now() } = {}) {
  const aktif = ambilSesi(sesiAngka, chatId, now);
  if (aktif) throw new Error(`Masih ada tebak angka berjalan (${aktif.percobaan} percobaan). Ketik .angka batal dulu.`);
  const target = Math.max(1, Math.min(100, 1 + Math.floor(rand() * 100)));
  const state = { target, percobaan: 0, expiresAt: now + GAME3_SESSION_TTL };
  sesiAngka.set(chatId, state);
  return {
    target, batasHebat: ANGKA_BATAS_HEBAT, percobaan: 0,
    pesan: `🎯 Aku menyimpan angka 1-100. Tebak! Kurang dari ${ANGKA_BATAS_HEBAT} percobaan berarti hebat.\n_Balas angka • .angka batal untuk berhenti_`,
  };
}

/**
 * Tebak angka ronde aktif; null bila tanpa sesi, { error } bila bukan angka
 * 1-100, dan jawaban benar menutup sesi dengan gelar "hebat" bila cepat.
 * @param {string} chatId
 * @param {string|number} tebakan
 * @returns {{ error: string }|{ benar: false, arah: string, percobaan: number, petunjuk: string }|{ benar: true, target: number, percobaan: number, hebat: boolean, pesan: string }|null}
 */
export function angkaTebak(chatId, tebakan) {
  const state = ambilSesi(sesiAngka, chatId);
  if (!state) return null;
  const teks = String(tebakan ?? '').trim();
  const nilai = Number(teks);
  if (!teks || !Number.isInteger(nilai) || nilai < 1 || nilai > 100) {
    return { error: 'Tebakan harus angka bulat 1-100. Contoh: .angka 50' };
  }
  state.percobaan += 1;
  if (nilai === state.target) {
    const hebat = state.percobaan < ANGKA_BATAS_HEBAT;
    const pesan = hebat
      ? `🎉 Tepat! Angkanya ${state.target} — cuma ${state.percobaan} percobaan. Hebat!`
      : `🎉 Tepat! Angkanya ${state.target} dalam ${state.percobaan} percobaan.`;
    sesiAngka.delete(chatId);
    return { benar: true, target: state.target, percobaan: state.percobaan, hebat, pesan };
  }
  const arah = nilai < state.target ? 'lebih besar' : 'lebih kecil';
  return { benar: false, arah, percobaan: state.percobaan, petunjuk: `Angkanya ${arah} dari ${nilai}.` };
}

/** Status tebak angka aktif (null bila tidak ada): target & jumlah percobaan. @param {string} chatId @param {number} [now] @returns {{ target: number, percobaan: number, batasHebat: number }|null} */
export function angkaAktif(chatId, now = Date.now()) {
  const state = ambilSesi(sesiAngka, chatId, now);
  if (!state) return null;
  return { target: state.target, percobaan: state.percobaan, batasHebat: ANGKA_BATAS_HEBAT };
}

/** Hentikan ronde tebak angka chat; true bila ada sesi yang dihapus. */
export function angkaBatal(chatId) {
  return sesiAngka.delete(chatId);
}

// ── #491 Anagram kata acak ───────────────────────────────────────────

/** @type {string[]} */
export const ANAGRAM_BANK = [
  'sekolah', 'pelajar', 'ujian', 'kantin', 'makan', 'minum', 'gelas', 'piring', 'sendok', 'garpu',
  'tidur', 'bangun', 'siang', 'malam', 'bintang', 'bulan', 'matahari', 'hujan', 'angin', 'petir',
  'pelangi', 'kereta', 'motor', 'sepeda', 'pesawat', 'kapal', 'jalan', 'rumah', 'kamar', 'dapur',
  'kulkas', 'televisi', 'radio', 'musik', 'teman', 'saudara', 'keluarga', 'pekerja', 'liburan', 'pantai',
  'gunung', 'sungai', 'hutan', 'kucing', 'kelinci', 'kambing', 'bebek', 'domba', 'monyet', 'menulis',
  'membaca', 'belajar', 'bermain', 'olahraga', 'sepakbola', 'renang', 'senam', 'hidup', 'sehat', 'kertas',
  'pensil', 'sepatu', 'sandal', 'jaket', 'celana', 'kemeja', 'kerudung',
];

/** @typedef {{ kata: string, salah: number, ronde: number, expiresAt: number }} SesiAnagram */
/** @type {Map<string, SesiAnagram>} */
const sesiAnagram = new Map();

/** Acak urutan huruf kata; hasil huruf kapital dipisah spasi agar mudah dibaca. @param {string} kata @param {() => number} rand @returns {string} */
function acakHuruf(kata, rand) {
  return acakList([...kata], rand).map((h) => h.toUpperCase()).join(' ');
}

/**
 * Mulai ronde anagram: satu kata acak 5-9 huruf, hurufnya dikocok.
 * Error bila masih ada ronde aktif.
 * @param {string} chatId
 * @param {{ rand?: () => number, now?: number }} [opts]
 * @returns {{ ronde: number, panjang: number, huruf: string, jawaban: string, pesan: string }}
 */
export function anagramMulai(chatId, { rand = Math.random, now = Date.now() } = {}) {
  const aktif = ambilSesi(sesiAnagram, chatId, now);
  if (aktif) throw new Error(`Masih ada anagram berjalan (ronde ${aktif.ronde}). Ketik .anagram batal dulu.`);
  const kata = pick(ANAGRAM_BANK, rand);
  const huruf = acakHuruf(kata, rand);
  const state = { kata, salah: 0, ronde: 1, expiresAt: now + GAME3_SESSION_TTL };
  sesiAnagram.set(chatId, state);
  return {
    ronde: 1, panjang: kata.length, huruf, jawaban: kata,
    pesan: `🔤 Susun ulang huruf ini menjadi satu kata (${kata.length} huruf):\n◉ ${huruf}`,
  };
}

/**
 * Jawab anagram aktif; null bila tanpa sesi, { error } bila tebakan kosong.
 * Setelah 2 kali salah, hasil menyertakan petunjuk huruf pertama.
 * @param {string} chatId
 * @param {string} jawaban
 * @returns {{ error: string }|{ benar: true, jawaban: string, ronde: number, salah: number, selesai: boolean, pesan: string }|{ benar: false, salah: number, ronde: number, petunjuk: string }|null}
 */
export function anagramJawab(chatId, jawaban) {
  const state = ambilSesi(sesiAnagram, chatId);
  if (!state) return null;
  const tebakan = norm(jawaban).replace(/\s+/g, '');
  if (!tebakan) return { error: 'Tulis tebakanmu. Contoh: .anagram jawab sekolah' };
  if (tebakan === state.kata) {
    sesiAnagram.delete(chatId);
    return {
      benar: true, jawaban: state.kata, ronde: state.ronde, salah: state.salah, selesai: true,
      pesan: `🎉 Tepat! Jawabannya *${state.kata.toUpperCase()}* (ronde ${state.ronde}, salah ${state.salah}x).`,
    };
  }
  state.salah += 1;
  return {
    benar: false, salah: state.salah, ronde: state.ronde,
    petunjuk: state.salah >= 2 ? `💡 Huruf pertamanya "${state.kata[0].toUpperCase()}".` : '',
  };
}

/**
 * Lewati kata aktif: jawaban diungkap, sesi lanjut ke kata baru.
 * @param {string} chatId
 * @param {{ rand?: () => number }} [opts]
 * @returns {{ dilewati: boolean, jawabanLama: string, ronde: number, panjang: number, huruf: string, jawaban: string, pesan: string }|null}
 */
export function anagramSkip(chatId, { rand = Math.random } = {}) {
  const state = ambilSesi(sesiAnagram, chatId);
  if (!state) return null;
  const lama = state.kata;
  let baru = pick(ANAGRAM_BANK, rand);
  if (baru === lama) baru = ANAGRAM_BANK[(ANAGRAM_BANK.indexOf(lama) + 1) % ANAGRAM_BANK.length];
  state.kata = baru;
  state.salah = 0;
  state.ronde += 1;
  const huruf = acakHuruf(baru, rand);
  return {
    dilewati: true, jawabanLama: lama, ronde: state.ronde, panjang: baru.length, huruf, jawaban: baru,
    pesan: `⏭️ Kata sebelumnya: *${lama.toUpperCase()}*. Kata baru (${baru.length} huruf):\n◉ ${huruf}`,
  };
}

/** Status anagram aktif (null bila tidak ada): kata, ronde, jumlah salah. @param {string} chatId @param {number} [now] @returns {{ kata: string, ronde: number, salah: number }|null} */
export function anagramAktif(chatId, now = Date.now()) {
  const state = ambilSesi(sesiAnagram, chatId, now);
  if (!state) return null;
  return { kata: state.kata, ronde: state.ronde, salah: state.salah };
}

/** Hentikan ronde anagram chat; true bila ada sesi yang dihapus. */
export function anagramBatal(chatId) {
  return sesiAnagram.delete(chatId);
}

// ── #492 Sambung kata berantai ───────────────────────────────────────

/** Kamus kata umum Indonesia (≥400 kata, ≥3 huruf) untuk cek rantai kata. */
export const RANTAI_KAMUS = `
air api abu akar ayah ibu anak kakak adik paman tante bibi nenek kakek cucu suami istri mertua sepupu
keponakan saudara teman tetangga tamu orang manusia bayi balita remaja dewasa guru murid siswa pelajar
mahasiswa dosen dokter perawat bidan apoteker polisi tentara prajurit pilot masinis nelayan petani
pedagang tukang penjahit kurir sopir mekanik koki penyanyi penari pelukis penulis pembaca penerbit
editor wartawan reporter penyiar pengacara jaksa hakim arsitek insinyur pemimpin rakyat warga pemadam
sultan pangeran putra putri pemuda pembeli penjual penonton peserta pendaki penumpang pengemudi pelatih
pemain wasit penjaga petugas pengusaha keluarga pekerja
kepala rambut mata hidung mulut gigi lidah dagu leher bahu lengan siku tangan jari kuku dada punggung
pinggang perut lutut paha kaki tumit kulit tulang otak jantung hati paru ginjal darah otot wajah alis
pipi dahi
ayam bebek itik kucing anjing sapi kambing domba kuda kelinci tikus monyet gorila orangutan singa macan
harimau serigala rubah beruang rusa kijang banteng kerbau unta zebra jerapah gajah badak buaya penyu
ular piton kobra biawak bunglon cicak tokek katak kodok ikan hiu paus cumi gurita kepiting udang lobster
kerang tiram siput belut lele gurame bandeng burung merpati gagak elang rajawali kenari penguin unggas
semut lalat nyamuk belalang jangkrik kumbang lebah tawon ulat cacing kepik laron kutu kecoa
pohon dahan ranting daun bunga rumput gulma padi jagung ketela ubi singkong kentang tomat cabai bawang
kacang kedelai melon semangka pepaya mangga pisang jeruk apel durian rambutan salak duku manggis sawo
nangka sukun kelapa aren pinang bambu rotan kayu batu pasir tanah lumpur debu gunung bukit lembah tebing
gua sungai danau laut samudra teluk selat pantai pulau hutan rimba sawah ladang kebun taman langit awan
hujan gerimis badai angin topan petir kilat guntur pelangi kabut embun salju uap asap bara arang bintang
matahari
hari siang malam subuh pagi sore senja petang senin selasa rabu kamis jumat sabtu minggu januari februari
maret april mei juni juli agustus september oktober november desember kemarin kini nanti besok lusa
sekarang waktu jam menit detik tahun bulan pekan abad musim kemarau dekade
nasi bubur mie roti kue tart donat bolu martabak gorengan bakwan tahu tempe oncom sayur sop gulai rendang
sate soto rawon pecel rujak asinan kerupuk emping rempeyek lalapan sambal kecap saus mayones garam gula
cuka merica kunyit jahe lengkuas serai kemiri kemangi santan teh kopi susu jus cincau wedang bandrek
bajigur madu sirup krim beras tepung minyak mentega keju telur
rumah gedung kios warung kantor pabrik gudang kamar dapur garasi halaman beranda atap dinding lantai
pintu jendela tangga pagar meja kursi lemari kasur bantal guling selimut sprei cermin kipas lampu lilin
korek kompor panci wajan cetakan sendok garpu saringan pisau gunting palu paku obeng kunci gembok tali
kabel steker baterai senter termos gelas piring kertas kulkas televisi radio musik
jalan jembatan terowongan simpang tikungan mobil bus truk sepeda motor bajaj becak delman kereta rel
gerbong stasiun halte pelabuhan bandara terminal tiket kondektur bensin tol surat paket amplop perangko
pos pasar toko masjid gereja pura vihara klenteng stadion museum panggung tugu monumen pesawat kapal
sekolah kelas papan spidol kapur penghapus pensil pulpen tinta buku majalah koran kamus atlas peta ujian
nilai rapor tugas hadiah diskon mesin alat bahan hasil keuntungan rugi untung gaji uang belajar kantin
makan minum tidur bangun mandi menyapu mengepel mencuci menjahit merajut menulis membaca menghitung
menggambar mewarnai menyanyi menari bermain berlari melompat berjalan berdiri duduk berbaring bicara
ngobrol bertanya menjawab bercerita mendengar melihat memandang mengintip mencium merasakan memasak
menggoreng merebus mengupas memotong menumbuk mengaduk membeli menjual membayar menabung meminjam
mengantar menjemput berangkat tiba pulang pergi datang menunggu mencari menemukan menang kalah menyerah
berjuang semangat tertawa menangis tersenyum marah sedih takut berani
besar kecil panjang pendek tinggi rendah gemuk kurus tebal tipis lebar sempit baru tua muda segar busuk
enak asin manis pahit asam pedas tawar mahal murah kotor bersih rapi berantakan jelas samar pelan cepat
lambat aneh lucu indah cantik tampan ganteng kuat lembut kasar halus keras lunak kering basah lembab
dingin hangat panas sejuk terang gelap remang penuh kosong banyak sedikit rajin malas gagah kesal
kecewa senang
merah putih hitam biru hijau kuning ungu jingga coklat kelabu emas perak perunggu
satu dua tiga empat lima enam tujuh delapan sembilan sepuluh sebelas negara provinsi kota desa kampung
ibukota dunia benua bendera garuda lambang pahlawan sejarah budaya adat upacara festival libur liburan
kemenangan bola voli basket judo karate silat raket bulutangkis olahraga sepakbola renang senam hidup
sehat sarung peci kerudung kaos topi ikat sepatu sandal jaket celana kemeja
`.trim().split(/\s+/);

const RANTAI_SET = new Set(RANTAI_KAMUS);

/** @typedef {{ awal: string, terpakai: string[], hurufAkhir: string, skor: Record<string, any>, expiresAt: number }} SesiRantai */
/** @type {Map<string, SesiRantai>} */
const sesiRantai = new Map();

/**
 * Mulai ronde sambung kata untuk grup: kata awal dari kamus, pemain menyambut
 * dengan kata yang mulai dari huruf akhirnya. Error bila masih ada ronde.
 * @param {string} chatId
 * @param {{ rand?: () => number, now?: number }} [opts]
 * @returns {{ kata: string, hurufAkhir: string, totalKata: number, pesan: string }}
 */
export function rantaiMulai(chatId, { rand = Math.random, now = Date.now() } = {}) {
  const aktif = ambilSesi(sesiRantai, chatId, now);
  if (aktif) throw new Error(`Masih ada rantai kata berjalan (${aktif.terpakai.length} kata). Ketik .rantai batal dulu.`);
  const kata = pick(RANTAI_KAMUS, rand);
  const state = {
    awal: kata, terpakai: [kata], hurufAkhir: kata[kata.length - 1],
    skor: /** @type {Record<string, any>} */ ({}), expiresAt: now + GAME3_SESSION_TTL,
  };
  sesiRantai.set(chatId, state);
  return {
    kata, hurufAkhir: state.hurufAkhir, totalKata: 1,
    pesan: `⛓️ *Sambung Kata* dimulai! Kata pertama: *${kata.toUpperCase()}*.\n◉ Sambung dengan kata yang mulai dari huruf "${state.hurufAkhir.toUpperCase()}".\n_Jawab: .rantai <kata> • .rantai batal untuk berhenti_`,
  };
}

/**
 * Sambung kata di ronde aktif. Aturan dilempar sebagai Error: kata minimal 3
 * huruf, harus mulai dengan huruf akhir kata sebelumnya, dan tidak boleh
 * dipakai ulang di ronde yang sama. Kata di luar kamus tetap diterima
 * dengan catatan. Skor dihitung per userId.
 * @param {string} chatId
 * @param {string} userId
 * @param {string} kata
 * @param {number} [now]
 * @returns {{ userId: string, kata: string, diKamus: boolean, catatan: string, hurufAkhir: string, totalKata: number, skor: Record<string, any> }|null}
 */
export function rantaiJawab(chatId, userId, kata, now = Date.now()) {
  const state = ambilSesi(sesiRantai, chatId, now);
  if (!state) return null;
  const bersih = norm(kata).replace(/\s+/g, '');
  if (!bersih) throw new Error('Tulis kata yang mau disambung. Contoh: .rantai roti');
  if (bersih.length < 3) throw new Error('Kata minimal 3 huruf.');
  if (bersih[0] !== state.hurufAkhir) {
    throw new Error(`Kata harus mulai dengan huruf "${state.hurufAkhir.toUpperCase()}" (sambungan "${state.terpakai[state.terpakai.length - 1].toUpperCase()}"), bukan "${bersih[0].toUpperCase()}".`);
  }
  if (state.terpakai.includes(bersih)) {
    throw new Error(`Kata "${bersih.toUpperCase()}" sudah dipakai di ronde ini. Cari kata lain.`);
  }
  const diKamus = RANTAI_SET.has(bersih);
  state.terpakai.push(bersih);
  state.hurufAkhir = bersih[bersih.length - 1];
  const id = String(userId ?? '').trim() || 'anon';
  state.skor[id] = (Number(state.skor[id]) || 0) + 1;
  return {
    userId: id, kata: bersih, diKamus,
    catatan: diKamus ? '' : 'Kata tidak di kamus, diterima.',
    hurufAkhir: state.hurufAkhir, totalKata: state.terpakai.length, skor: { ...state.skor },
  };
}

/** Skor & status rantai aktif (null bila tidak ada): kata terakhir, huruf sambungan, skor per userId. @param {string} chatId @param {number} [now] @returns {{ kataTerakhir: string, hurufAkhir: string, totalKata: number, skor: Record<string, any>, pesan: string }|null} */
export function rantaiSkor(chatId, now = Date.now()) {
  const state = ambilSesi(sesiRantai, chatId, now);
  if (!state) return null;
  return {
    kataTerakhir: state.terpakai[state.terpakai.length - 1],
    hurufAkhir: state.hurufAkhir,
    totalKata: state.terpakai.length,
    skor: { ...state.skor },
    pesan: `⛓️ Rantai: ${state.terpakai.length} kata • Sambungan berikutnya mulai huruf "${state.hurufAkhir.toUpperCase()}"`,
  };
}

/** Hentikan ronde rantai kata chat; true bila ada sesi yang dihapus. */
export function rantaiBatal(chatId) {
  return sesiRantai.delete(chatId);
}

// ── #494 Lempar dadu & koin ──────────────────────────────────────────

/**
 * Lempar dadu: hasil tiap dadu beserta totalnya. Error bila jumlah/sisi di
 * luar rentang (jumlah 1-10, sisi 2-100).
 * @param {number} [jumlah] Banyak dadu yang dilempar.
 * @param {number} [sisi] Banyak sisi tiap dadu.
 * @param {() => number} [rand]
 * @returns {{ lemparan: number[], total: number, jumlah: number, sisi: number }}
 */
export function daduLempar(jumlah = 1, sisi = 6, rand = Math.random) {
  angkaDalam(jumlah, 1, 10, 'Jumlah dadu harus angka 1-10. Contoh: .dadu 3');
  angkaDalam(sisi, 2, 100, 'Sisi dadu harus angka 2-100. Contoh: .dadu 2 20');
  const lemparan = [];
  for (let i = 0; i < jumlah; i++) lemparan.push(1 + Math.floor(rand() * sisi));
  return { lemparan, total: lemparan.reduce((a, b) => a + b, 0), jumlah, sisi };
}

/** Lempar koin: 'gambar' bila rand < 0,5, selain itu 'kepala'. @param {() => number} [rand] @returns {string} */
export function koinLempar(rand = Math.random) {
  return rand() < 0.5 ? 'gambar' : 'kepala';
}

/** Format hasil lempar dadu untuk balasan chat. @param {{ lemparan: number[], total: number, jumlah: number, sisi: number }} hasil @returns {string} */
export function formatDadu(hasil) {
  const label = hasil.jumlah > 1 ? `d${hasil.sisi} × ${hasil.jumlah}` : `d${hasil.sisi}`;
  return `🎲 Lemparan dadu (${label}): ${hasil.lemparan.join(', ')}\n◉ Total: ${hasil.total}`;
}

/** Format hasil lempar koin untuk balasan chat. @param {string} sisi @returns {string} */
export function formatKoin(sisi) {
  const ikon = sisi === 'gambar' ? '🖼️' : '👑';
  return `${ikon} Koin menunjukkan *${sisi.toUpperCase()}*.`;
}

// ── #498 Who am I: tokoh nasional ────────────────────────────────────

/** @typedef {{ nama: string, alias: string[], petunjuk: [string, string, string] }} TokohNasional */

/** @type {TokohNasional[]} */
export const WHOAMI_BANK = [
  { nama: 'Soekarno', alias: ['soekarno', 'bung karno', 'koesno sosrodihardjo'], petunjuk: ['Seorang proklamator yang membacakan teks kemerdekaan Indonesia.', 'Lahir di Blitar, Jawa Timur, pada 1901.', 'Presiden pertama Republik Indonesia; akrab dipanggil Bung Karno.'] },
  { nama: 'Mohammad Hatta', alias: ['hatta', 'bung hatta', 'mohammad hatta'], petunjuk: ['Proklamator kedua yang ikut menandatangani teks kemerdekaan.', 'Lahir di Bukittinggi, Sumatera Barat, pada 1902.', 'Wakil presiden pertama RI; dijuluki Bapak Koperasi Indonesia.'] },
  { nama: 'R.A. Kartini', alias: ['kartini', 'r a kartini', 'raden ajeng kartini', 'ajeng kartini'], petunjuk: ['Tokoh perjuangan pendidikan dan emansipasi perempuan.', 'Putri bupati yang hidup di Jepara akhir abad ke-19.', 'Surat-suratnya terbit sebagai "Habis Gelap Terbitlah Terang"; diperingati tiap 21 April.'] },
  { nama: 'Cut Nyak Dhien', alias: ['cut nyak dhien', 'nyak dhien', 'dhien'], petunjuk: ['Pahlawan wanita yang meneruskan perang setelah suaminya gugur.', 'Memimpin perang gerilya di pedalaman Aceh setelah Teuku Umar gugur.', 'Dibuang ke Sumedang sampai wafat; digelari pahlawan nasional 1964.'] },
  { nama: 'Jenderal Soedirman', alias: ['soedirman', 'jenderal soedirman', 'panglima besar soedirman'], petunjuk: ['Panglima tertinggi tentara pada masa revolusi fisik.', 'Meski sakit, ia tetap memimpin perang gerilya keliling hutan Jawa.', 'Panglima Besar TNI; lahir di Purbalingga pada 1916.'] },
  { nama: 'B.J. Habibie', alias: ['habibie', 'bj habibie', 'bacharuddin jusuf habibie'], petunjuk: ['Insinyur pesawat yang kemudian menjadi presiden.', 'Menjabat presiden setelah tahun 1998; lahir di Parepare.', 'Dijuluki Mr. Crack; memimpin pengembangan pesawat N-250.'] },
  { nama: 'Soeharto', alias: ['soeharto', 'suharto', 'pak harto'], petunjuk: ['Presiden kedua Republik Indonesia.', 'Memimpin Indonesia selama 32 tahun sejak 1967.', 'Akrab dipanggil Pak Harto; berhenti dari jabatan pada Mei 1998.'] },
  { nama: 'Pangeran Diponegoro', alias: ['diponegoro', 'pangeran diponegoro'], petunjuk: ['Pangeran yang memimpin perang besar melawan Belanda di Jawa.', 'Perangnya berlangsung 1825-1830; ia kelahiran Yogyakarta.', 'Ditangkap saat perundingan damai di Magelang; potret pemerannya terkenal karya Raden Saleh.'] },
  { nama: 'Tuanku Imam Bonjol', alias: ['imam bonjol', 'tuanku imam bonjol', 'peto syarif'], petunjuk: ['Ulama sekaligus pemimpin Perang Padri di Sumatera Barat.', 'Berjuang dari bentengnya melawan Belanda bertahun-tahun.', 'Dibuang ke Sulawesi; wajahnya menghiasi uang pecahan seribu rupiah.'] },
  { nama: 'Pattimura', alias: ['pattimura', 'thomas matulessy', 'kapitan pattimura'], petunjuk: ['Pahlawan dari Maluku yang memimpin perlawanan terhadap Belanda.', 'Menduduki benteng Belanda di Ambon pada 1817.', 'Nama aslinya Thomas Matulessy; wajahnya ada di uang pecahan seribu rupiah lama.'] },
  { nama: 'Sisingamangaraja XII', alias: ['sisingamangaraja xii', 'sisingamangaraja'], petunjuk: ['Pemimpin rohani sekaligus panglima perlawanan Batak.', 'Melawan penjajah di pedalaman Sumatera Utara.', 'Gugur di hutan Balige pada 1907; digelari pahlawan nasional.'] },
  { nama: 'Sultan Hasanuddin', alias: ['sultan hasanuddin', 'hasanuddin'], petunjuk: ['Sultan Gowa yang gigih melawan VOC.', 'Dijuluki Ayam Timur karena perlawanannya dari timur.', 'Makamnya di Makassar, Sulawesi Selatan.'] },
  { nama: 'Sam Ratulangi', alias: ['sam ratulangi', 'ratulangi'], petunjuk: ['Tokoh pergerakan dari Minahasa yang juga dikenal sebagai guru.', 'Menjabat gubernur pertama Sulawesi.', 'Gagasannya "Indonesia Seutuhnya" terkenal; bandar udara Manado memakai namanya.'] },
  { nama: 'I Gusti Ngurah Rai', alias: ['i gusti ngurah rai', 'ngurah rai', 'gusti ngurah rai'], petunjuk: ['Pahlawan dari Bali yang gugur bersama pasukannya.', 'Gugur dalam pertempuran di Margarana, Tabanan, pada 1946.', 'Bandar udara internasional Bali memakai namanya.'] },
  { nama: 'Ki Hajar Dewantara', alias: ['ki hajar dewantara', 'hajar dewantara', 'soewardi soerjaningrat'], petunjuk: ['Bapak pendidikan nasional Indonesia.', 'Mendirikan Taman Siswa; kelahiran Yogyakarta.', 'Tanggal lahirnya, 2 Mei, diperingati sebagai Hari Pendidikan Nasional.'] },
  { nama: 'W.R. Soepratman', alias: ['w r soepratman', 'soepratman', 'wr soepratman', 'wage rudolf soepratman'], petunjuk: ['Musisi yang menciptakan lagu paling penting di Indonesia.', 'Lagunya dimainkan di setiap upacara bendera.', 'Pencipta lagu kebangsaan "Indonesia Raya" pada 1928.'] },
  { nama: 'Fatmawati', alias: ['fatmawati'], petunjuk: ['Ibu negara pertama Republik Indonesia.', 'Istri presiden pertama; kelahiran Bengkulu.', 'Menjahit Sang Saka Merah Putih yang dikibarkan saat proklamasi.'] },
  { nama: 'Dewi Sartika', alias: ['dewi sartika', 'sartika'], petunjuk: ['Perintis pendidikan untuk perempuan di zamannya.', 'Mendirikan sekolah perempuan pertama di Bandung.', 'Digelari pahlawan nasional; kelahiran Jawa Barat 1884.'] },
  { nama: 'Sutan Sjahrir', alias: ['sutan sjahrir', 'sjahrir'], petunjuk: ['Perdana menteri pertama Republik Indonesia.', 'Menjabat pada masa revolusi 1945-1947.', 'Digelari Bapak Sosialis Indonesia.'] },
  { nama: 'Agus Salim', alias: ['agus salim', 'h agus salim'], petunjuk: ['Diplomat ulung masa revolusi.', 'Mengabdi sebagai menteri luar negeri.', 'Dijuluki Orang Tua Republik; kelahiran Koto Gadang, Sumatera Barat.'] },
  { nama: 'Sri Sultan Hamengkubuwono IX', alias: ['sri sultan hamengkubuwono ix', 'hamengkubuwono ix', 'hamengkubuwono', 'sri sultan hamengkubuwono 9'], petunjuk: ['Raja Jawa yang berpihak pada Republik di masa revolusi.', 'Menjadikan keratonya sebagai ibu kota Indonesia 1946-1949.', 'Wakil presiden kedua RI sekaligus gubernur DIY.'] },
  { nama: 'Robert Wolter Monginsidi', alias: ['robert wolter monginsidi', 'monginsidi', 'wolter monginsidi'], petunjuk: ['Pahlawan muda dari Sulawesi.', 'Mendirikan organisasi kepemudaan di Makassar lalu ditangkap Belanda.', 'Bandar udara Makassar memakai namanya.'] },
];

/** Gelar/titel yang dibuang saat mencocokkan nama tokoh. */
const GELAR = new Set([
  'ir', 'h', 'hj', 'dr', 'prof', 'haji', 'hajjah', 'raden', 'mas', 'ki', 'gus', 'buya',
  'sultan', 'pangeran', 'cut', 'tuanku', 'teuku', 'jenderal', 'letjen', 'mayjen', 'kolonel',
  'kapten', 'panglima', 'besar', 'bung', 'ibu', 'bang', 'mbah', 'dewi', 'gusti', 'kapitan',
  'tuan', 'ajeng', 'sri',
]);

/** Nama tanpa gelar: token yang bukan gelar dirangkai kembali. @param {string} teks @returns {string} */
function buangGelar(teks) {
  return teks.split(' ').filter((t) => t && !GELAR.has(t)).join(' ').trim();
}

/** @typedef {{ idx: number, petunjukKe: number, expiresAt: number }} SesiWhoami */
/** @type {Map<string, SesiWhoami>} */
const sesiWhoami = new Map();

/**
 * Mulai ronde who am I tokoh nasional dengan petunjuk pertama.
 * Error bila masih ada ronde aktif.
 * @param {string} chatId
 * @param {{ rand?: () => number, now?: number }} [opts]
 * @returns {{ petunjukKe: number, totalPetunjuk: number, petunjuk: string, nama: string }}
 */
export function whoamiMulai(chatId, { rand = Math.random, now = Date.now() } = {}) {
  const aktif = ambilSesi(sesiWhoami, chatId, now);
  if (aktif) throw new Error(`Masih ada tebak tokoh berjalan (petunjuk ${aktif.petunjukKe}/3). Ketik .whoami batal dulu.`);
  const idx = Math.max(0, Math.min(WHOAMI_BANK.length - 1, Math.floor(rand() * WHOAMI_BANK.length)));
  const state = { idx, petunjukKe: 1, expiresAt: now + GAME3_SESSION_TTL };
  sesiWhoami.set(chatId, state);
  const tokoh = WHOAMI_BANK[idx];
  return { petunjukKe: 1, totalPetunjuk: 3, petunjuk: tokoh.petunjuk[0], nama: tokoh.nama };
}

/**
 * Buka petunjuk berikutnya (maksimal 3); null bila tanpa sesi.
 * Bila semua petunjuk sudah keluar, hasil menyertakan habis: true.
 * @param {string} chatId
 * @param {number} [now]
 * @returns {{ petunjukKe: number, totalPetunjuk: number, petunjuk: string, habis: boolean, pesan?: string }|null}
 */
export function whoamiPetunjuk(chatId, now = Date.now()) {
  const state = ambilSesi(sesiWhoami, chatId, now);
  if (!state) return null;
  const tokoh = WHOAMI_BANK[state.idx];
  if (state.petunjukKe >= 3) {
    return { petunjukKe: 3, totalPetunjuk: 3, petunjuk: tokoh.petunjuk[2], habis: true, pesan: 'Itu petunjuk terakhir, jawab sekarang!' };
  }
  state.petunjukKe += 1;
  return { petunjukKe: state.petunjukKe, totalPetunjuk: 3, petunjuk: tokoh.petunjuk[state.petunjukKe - 1], habis: false };
}

/**
 * Tebak nama tokoh aktif; pencocokan santai (huruf kecil, gelar dibuang,
 * alias diterima). null bila tanpa sesi, { error } bila nama kosong.
 * @param {string} chatId
 * @param {string} nama
 * @param {number} [now]
 * @returns {{ error: string }|{ benar: true, nama: string, petunjukTerpakai: number, selesai: boolean, pesan: string }|{ benar: false, petunjukKe: number, petunjuk: string }|null}
 */
export function whoamiJawab(chatId, nama, now = Date.now()) {
  const state = ambilSesi(sesiWhoami, chatId, now);
  if (!state) return null;
  const tebakan = buangGelar(norm(nama));
  if (!tebakan) return { error: 'Tulis nama tokohnya. Contoh: .whoami soekarno' };
  const tokoh = WHOAMI_BANK[state.idx];
  const kandidat = [tokoh.nama, ...tokoh.alias].map((n) => buangGelar(norm(n)));
  if (kandidat.includes(tebakan)) {
    sesiWhoami.delete(chatId);
    return {
      benar: true, nama: tokoh.nama, petunjukTerpakai: state.petunjukKe, selesai: true,
      pesan: `🎉 Tepat! Dia adalah *${tokoh.nama}* (dengan ${state.petunjukKe} petunjuk).`,
    };
  }
  return { benar: false, petunjukKe: state.petunjukKe, petunjuk: tokoh.petunjuk[state.petunjukKe - 1] };
}

/** Tokoh aktif (null bila tidak ada): nama & petunjuk yang sudah keluar. @param {string} chatId @param {number} [now] @returns {{ nama: string, petunjukKe: number, totalPetunjuk: number }|null} */
export function whoamiAktif(chatId, now = Date.now()) {
  const state = ambilSesi(sesiWhoami, chatId, now);
  if (!state) return null;
  return { nama: WHOAMI_BANK[state.idx].nama, petunjukKe: state.petunjukKe, totalPetunjuk: 3 };
}

/** Hentikan ronde tebak tokoh chat; true bila ada sesi yang dihapus. */
export function whoamiBatal(chatId) {
  return sesiWhoami.delete(chatId);
}

// ── #500 Kuis campuran harian ────────────────────────────────────────

// Bank campuran disusun dari MCQ makanan, profesi, film, hewan, dan versi
// MCQ tebak tahun; deklarasi harus setelah semua bank sumber siap.
const TAHUN_MCQ = TAHUN_BANK.map((t, i) => {
  const benar = String(t.tahun);
  const opsi = [benar, String(t.tahun - 7), String(t.tahun + 6)];
  const posisi = i % 3;
  if (posisi !== 0) [opsi[0], opsi[posisi]] = [opsi[posisi], opsi[0]];
  return {
    tanya: `Tahun berapa ${t.peristiwa}?`,
    opsi,
    kunci: opsi.indexOf(benar),
    bahas: `${t.peristiwa} terjadi tahun ${t.tahun}. ${t.bahas}`,
  };
});

// Soal diselang-seling antar jenis agar tiap tarikan 5 soal beragam
// meski bank per jenis panjangnya beda jauh.
const SUMBER_CAMPUR = [MAKANAN_MCQ, PROFESI_MCQ, FILM_MCQ, HEWAN_MCQ, TAHUN_MCQ];
const BANK_CAMPUR = [];
const MAKS_SUMBER = Math.max(...SUMBER_CAMPUR.map((s) => s.length));
for (let i = 0; i < MAKS_SUMBER; i++) {
  for (const sumber of SUMBER_CAMPUR) {
    if (sumber[i]) BANK_CAMPUR.push(sumber[i]);
  }
}

const campurEngine = buatKuisMcq({ judul: 'Kuis Campuran Harian', perintah: '.campur', emoji: '🎲', bank: BANK_CAMPUR, rating: true });

/** Mulai ronde kuis campuran harian: 5 soal acak dari bank makanan, profesi, film, hewan, dan tahun. */
export const campurMulai = campurEngine.mulai;

/** Jawab soal campuran aktif (A-C / 1-3 / teks opsi); null bila tanpa sesi, { error } bila pilihan tak dikenal. */
export const campurJawab = campurEngine.jawab;

/** Hentikan ronde kuis campuran chat; true bila ada ronde yang dihapus. */
export const campurBatal = campurEngine.batal;

/** Format soal kuis campuran untuk balasan chat. */
export const formatCampurSoal = campurEngine.formatSoal;
