// Paket game4 — 16 game terakhir (#685-#700), semua data tanam tanpa jaringan:
// tebak alat musik (#685), tebak cabang olahraga (#686), tebak lagu wajib
// nasional (#687), truth or dare aman (#688), would you rather (#689), never
// have I ever aman (#690), tebak pola angka (#691), memory urutan (#692),
// simon says teks (#693), kuis tata surya (#694), tebak arti kata KBBI (#695),
// tebak kota Indonesia (#696), kuis matematika cerita (#697), batu-gunting-
// kertas (#698), tebak antonim kilat (#699), dan tebak tokoh dunia (#700).
// Engine MCQ menyalin pola game3.js (buatKuisMcq): satu sesi per chatId per
// jenis, TTL 10 menit, jawab maju otomatis, kunci jawaban terbuka pada return
// state (jawabanBenar/jawaban) agar handler dan test bisa membacanya.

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

/** Format angka dengan pemisah ribuan titik gaya Indonesia. @param {number} n @returns {string} */
function formatRibuan(n) {
  return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

export const GAME4_SESSION_TTL = 10 * 60_000;

// ── Pabrik sesi MCQ (dipakai #685, #686, #687, #694, #695, #696, #700) ──

/**
 * @typedef {Object} SoalMcq4
 * @property {string} tanya
 * @property {string[]} opsi Tiga pilihan (A-C).
 * @property {number} kunci Indeks opsi yang benar.
 * @property {string} bahas Pembahasan singkat.
 */

/**
 * @typedef {Object} TampilMcq4
 * @property {number} nomor Nomor soal berjalan, mulai dari 1.
 * @property {number} total Jumlah soal dalam ronde.
 * @property {string} tanya
 * @property {string[]} opsi
 * @property {string} jawabanBenar Jawaban benar soal aktif (untuk handler/test).
 * @property {string} bahas
 */

/**
 * @typedef {Object} HasilMcq4
 * @property {number} nomor Nomor soal yang barusan dijawab.
 * @property {number} total
 * @property {boolean} benar
 * @property {string} jawabanBenar
 * @property {string} jawabanUser
 * @property {{ benar: number, salah: number }} skor
 * @property {number} sisa Sisa soal setelah jawaban ini.
 * @property {string} pembahasan
 * @property {TampilMcq4} [berikutnya] Soal berikutnya, bila belum selesai.
 * @property {boolean} [selesai]
 * @property {string} [pesan] Ringkasan akhir, saat selesai.
 */

/**
 * @typedef {Object} CfgMcq4
 * @property {string} judul
 * @property {string} perintah
 * @property {string} emoji
 * @property {SoalMcq4[]} bank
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
 * @param {CfgMcq4} cfg
 * @returns {{ mulai: (chatId: string, opts?: { jumlah?: number, rand?: () => number, now?: number }) => TampilMcq4, jawab: (chatId: string, pilihan: string|number) => HasilMcq4|{ error: string }|null, batal: (chatId: string) => boolean, formatSoal: (t: TampilMcq4) => string }}
 */
function buatKuisMcq(cfg) {
  /** @type {Map<string, { soal: SoalMcq4[], idx: number, benar: number, salah: number, expiresAt: number }>} */
  const sesi = new Map();
  /** @param {{ soal: SoalMcq4[], idx: number }} state @returns {TampilMcq4} */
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
        idx: 0, benar: 0, salah: 0, expiresAt: now + GAME4_SESSION_TTL,
      };
      sesi.set(chatId, state);
      return tampil(state);
    },
    jawab(chatId, pilihan) {
      const state = ambilSesi(sesi, chatId);
      if (!state) return null;
      const raw = String(pilihan ?? '').trim();
      const kecil = raw.toLowerCase();
      let idxOpsi = /^[a-c]$/.test(kecil) ? kecil.charCodeAt(0) - 97 : /^[1-3]$/.test(kecil) ? Number(kecil) - 1 : -1;
      const soal = state.soal[state.idx];
      if (idxOpsi < 0) idxOpsi = kecil ? soal.opsi.findIndex((o) => o.toLowerCase() === kecil) : -1;
      if (idxOpsi < 0 || idxOpsi >= soal.opsi.length) {
        return { error: `Pilihan tidak dikenali. Jawab dengan huruf A-${'ABC'[soal.opsi.length - 1]} atau tulis jawabannya.` };
      }
      const benar = idxOpsi === soal.kunci;
      if (benar) state.benar += 1; else state.salah += 1;
      const total = state.soal.length;
      state.idx += 1;
      const hasil = /** @type {HasilMcq4} */ ({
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
      } else {
        hasil.berikutnya = tampil(state);
      }
      return hasil;
    },
    batal(chatId) {
      return sesi.delete(chatId);
    },
    formatSoal(t) {
      const opsi = t.opsi.map((o, i) => `${'ABC'[i]}. ${o}`).join('\n');
      return `${cfg.emoji} *${cfg.judul}* — Soal ${t.nomor}/${t.total}\n◉ ${t.tanya}\n${opsi}\n_Balas huruf A-${'ABC'[t.opsi.length - 1]} • ${cfg.perintah} batal untuk berhenti_`;
    },
  };
}

// ── #685 Tebak alat musik ────────────────────────────────────────────

/** @typedef {{ alat: string, asal: string, ciri: string }} ItemMusik */

/** @type {ItemMusik[]} */
export const MUSIK_BANK = [
  { alat: 'Gamelan', asal: 'Jawa dan Bali', ciri: 'ansambel perunggu berisi gong, saron, dan kenong yang dibunyikan dengan pemukul' },
  { alat: 'Angklung', asal: 'Jawa Barat', ciri: 'kumpulan tabung bambu yang bersuara saat digoyangkan; warisan budaya Sunda yang diakui UNESCO' },
  { alat: 'Kolintang', asal: 'Minahasa, Sulawesi Utara', ciri: 'deretan bilah kayu yang dipukul menghasilkan nada merdu' },
  { alat: 'Sasando', asal: 'Pulau Rote, Nusa Tenggara Timur', ciri: 'senar dipetik pada tabung bambu berbentuk kipas berlapis duri lontar' },
  { alat: 'Kecapi', asal: 'Jawa Barat', ciri: 'senar dipetik dari kotak kayu yang menjadi pengiring tembang Sunda' },
  { alat: 'Tifa', asal: 'Papua dan Maluku', ciri: 'tabung kayu berlubang bermulut kulit yang dipukul dengan tangan' },
  { alat: 'Gong', asal: 'Nusantara dan Asia Tenggara', ciri: 'piringan logam besar menggantung yang dibunyikan dengan pemukul beralas' },
  { alat: 'Rebana', asal: 'Melayu dan Aceh', ciri: 'gendang bundar bermulut kulit yang dipukul mengiringi lagu religi' },
  { alat: 'Suling', asal: 'Jawa Barat dan Jawa', ciri: 'batang bambu berlubang yang dibunyikan dengan cara ditiup' },
  { alat: 'Kendang', asal: 'Jawa dan Bali', ciri: 'gendang dua muka yang dipukul telapak tangan, menjadi pengatur irama gamelan' },
  { alat: 'Gitar', asal: 'Spanyol', ciri: 'enam senar dipetik jari atau pick pada leher yang berbened' },
  { alat: 'Piano', asal: 'Italia', ciri: 'tuts ditekan sehingga palu di dalamnya memukul senar' },
  { alat: 'Biola', asal: 'Italia', ciri: 'empat senar digesek busur sambil diletakkan di bawah dagu' },
  { alat: 'Drum', asal: 'Amerika Serikat', ciri: 'rangkaian gendang dipukul stik menjadi penjaga irama band' },
  { alat: 'Terompet', asal: 'Eropa', ciri: 'tabung logam ditiup dengan getaran bibir dan dikendalikan tiga klep' },
  { alat: 'Saksofon', asal: 'Belgia', ciri: 'tabung logam bermulut lidah reed yang populer di musik jazz' },
  { alat: 'Harpa', asal: 'Mesir kuno dan Eropa', ciri: 'puluhan senar dipetik dari bingkai tinggi berbentuk segitiga' },
  { alat: 'Akordeon', asal: 'Jerman', ciri: 'lipatan udara ditarik-dorong sambil tuts ditekan menghasilkan bunyi' },
  { alat: 'Pianika', asal: 'Jerman', ciri: 'tuts kecil ditekan sambil napas ditiup melalui pipa, akrab di sekolah' },
  { alat: 'Rekorder', asal: 'Eropa', ciri: 'seruling blok plastik yang ditiup dari ujung mulut di pelajaran musik' },
  { alat: 'Gitar bass', asal: 'Amerika Serikat', ciri: 'empat senar tebal dipetik, tugasnya mengunci nada rendah band' },
  { alat: 'Ukulele', asal: 'Hawaii', ciri: 'empat senar kecil dipetik dari kotak kayu mungil' },
];

const NAMA_ALAT = MUSIK_BANK.map((m) => m.alat);
const MUSIK_MCQ = MUSIK_BANK.map((m, i) => {
  const opsi = buatOpsiTiga(m.alat, NAMA_ALAT, i);
  return {
    tanya: `Alat musik apa yang ${m.ciri}?`,
    opsi,
    kunci: opsi.indexOf(m.alat),
    bahas: `${m.alat} berasal dari ${m.asal}; ${m.ciri}.`,
  };
});

const musikEngine = buatKuisMcq({ judul: 'Tebak Alat Musik', perintah: '.tebakmusik', emoji: '🎻', bank: MUSIK_MCQ });

/** Mulai ronde tebak alat musik untuk chat; Error bila masih ada ronde aktif. */
export const musikMulai = musikEngine.mulai;

/** Jawab soal alat musik aktif (A-C / 1-3 / teks opsi); null bila tanpa sesi, { error } bila pilihan tak dikenal. */
export const musikJawab = musikEngine.jawab;

/** Hentikan ronde tebak alat musik chat; true bila ada ronde yang dihapus. */
export const musikBatal = musikEngine.batal;

/** Format soal tebak alat musik untuk balasan chat. */
export const formatMusikSoal = musikEngine.formatSoal;

// ── #686 Tebak cabang olahraga ───────────────────────────────────────

/** @typedef {{ olahraga: string, ciri: string }} ItemOlahraga */

/** @type {ItemOlahraga[]} */
export const OLAHRAGA_BANK = [
  { olahraga: 'Bulu tangkis', ciri: 'dua atau empat pemain berlomba memukul kok melewati net dengan raket' },
  { olahraga: 'Bola voli', ciri: 'dua regu berisi enam pemain melambungkan bola tangan melewati net' },
  { olahraga: 'Futsal', ciri: 'sepak bola mini di ruangan tertutup dengan lima pemain tiap regu' },
  { olahraga: 'Sepak bola', ciri: 'sebelas pemain tiap regu memperebutkan bola untuk dimasukkan ke gawang lawan' },
  { olahraga: 'Renang', ciri: 'atlet menggerakkan seluruh tubuh di kolam dengan gaya bebas, dada, punggung, atau kupu-kupu' },
  { olahraga: 'Panahan', ciri: 'busur ditarik dan anak panah diarahkan ke target lingkaran berjarak tertentu' },
  { olahraga: 'Taekwondo', ciri: 'bela diri asal Korea yang menonjolkan tendangan dan memakai sabuk tingkatan' },
  { olahraga: 'Karate', ciri: 'bela diri asal Jepang dengan pukulan, tendangan, dan kuda-kuda yang mantap' },
  { olahraga: 'Pencak silat', ciri: 'bela diri asli Nusantara yang memadukan jurus, gerak seni, dan pertarungan' },
  { olahraga: 'Judo', ciri: 'bela diri asal Jepang yang mengandalkan lemparan dan kuncian di atas bantalan tatami' },
  { olahraga: 'Bola basket', ciri: 'lima pemain tiap regu menggiring bola dan memasukkannya ke ring lawan' },
  { olahraga: 'Tenis', ciri: 'raket memantulkan bola di lapangan terbagi net; skornya berurutan 15, 30, 40' },
  { olahraga: 'Atletik', ciri: 'induk olahraga yang berisi nomor lari, lompat, dan lempar' },
  { olahraga: 'Senam', ciri: 'rangkaian gerak tubuh ritmis dengan nomor lantai, palang, dan lompat' },
  { olahraga: 'Angkat besi', ciri: 'barbel diangkat dengan dua gerak utama: snatch dan clean and jerk' },
  { olahraga: 'Tinju', ciri: 'dua petinju bersarung tangan saling memukul di atas ring' },
  { olahraga: 'Kasti', ciri: 'permainan lapangan: tim pemukul memukul bola kecil lalu lari memutar base' },
  { olahraga: 'Sepak takraw', ciri: 'bola rotan dilambungkan melewati net hanya dengan kaki dan kepala' },
  { olahraga: 'Balap sepeda', ciri: 'peserta mengayuh sepeda berlomba di jalan raya atau velodrom' },
  { olahraga: 'Panjat tebing', ciri: 'dinding batu atau dinding buatan dipanjat dengan tali pengaman' },
  { olahraga: 'Tenis meja', ciri: 'bola kecil dipantulkan bet di atas meja yang terbagi net' },
  { olahraga: 'Dayung', ciri: 'perahu didorong dayung dua belah dalam lintasan lurus berjarak 2.000 meter' },
];

const NAMA_OLAHRAGA = OLAHRAGA_BANK.map((o) => o.olahraga);
const OLAHRAGA_MCQ = OLAHRAGA_BANK.map((o, i) => {
  const opsi = buatOpsiTiga(o.olahraga, NAMA_OLAHRAGA, i);
  return {
    tanya: `Cabang olahraga apa yang ${o.ciri}?`,
    opsi,
    kunci: opsi.indexOf(o.olahraga),
    bahas: `Ciri itu milik ${o.olahraga}.`,
  };
});

const olahragaEngine = buatKuisMcq({ judul: 'Tebak Cabang Olahraga', perintah: '.tebakolahraga', emoji: '⚽', bank: OLAHRAGA_MCQ });

/** Mulai ronde tebak cabang olahraga untuk chat; Error bila masih ada ronde aktif. */
export const olahragaMulai = olahragaEngine.mulai;

/** Jawab soal cabang olahraga aktif (A-C / 1-3 / teks opsi); null bila tanpa sesi, { error } bila pilihan tak dikenal. */
export const olahragaJawab = olahragaEngine.jawab;

/** Hentikan ronde tebak cabang olahraga chat; true bila ada ronde yang dihapus. */
export const olahragaBatal = olahragaEngine.batal;

/** Format soal tebak cabang olahraga untuk balasan chat. */
export const formatOlahragaSoal = olahragaEngine.formatSoal;

// ── #687 Tebak lagu wajib nasional ───────────────────────────────────

/** @typedef {{ judul: string, petikan: string }} ItemLagu */

/** @type {ItemLagu[]} */
export const LAGU_BANK = [
  { judul: 'Indonesia Raya', petikan: 'diciptakan W.R. Soepratman dan wajib dinyanyikan tegak di setiap upacara bendera' },
  { judul: 'Garuda Pancasila', petikan: 'lagu wajib yang mengagungkan lambang negara berburung emas pemancar dasar negara' },
  { judul: 'Hari Merdeka', petikan: 'dimulai dengan petikan lirik "Tujuh belas Agustus tahun empat lima..."' },
  { judul: 'Dari Sabang sampai Merauke', petikan: 'melantunkan luas wilayah Indonesia dari ujung barat sampai ujung timur' },
  { judul: 'Maju Tak Gentar', petikan: 'karya C. Simanjuntak yang membakar semangat perjuangan tanpa rasa gentar' },
  { judul: 'Satu Nusa Satu Bangsa', petikan: 'lagu persatuan tentang satu tanah air, satu bangsa, dan satu bahasa persatuan' },
  { judul: 'Halo-Halo Bandung', petikan: 'lagu perjuangan yang mengenang peristiwa Bandung Lautan Api' },
  { judul: 'Gugur Bunga', petikan: 'lagu perjuangan penghormatan untuk pahlawan yang gugur di medan juang' },
  { judul: 'Syukur', petikan: 'karya C. Simanjuntak tentang rasa gembira dan bersyukur atas kemenangan dan panen' },
  { judul: 'Rayuan Pulau Kelapa', petikan: 'karya Ismail Marzuki penuh rindu pada tanah air kepulauan yang teduh' },
  { judul: 'Ibu Kita Kartini', petikan: 'lagu penghormatan bagi pelopor emansipasi perempuan yang lahir di Jepara' },
  { judul: 'Apuse', petikan: 'lagu daerah Papua tentang melepas anak merantau hingga hati pilu' },
  { judul: 'Yamko Rambe Yamko', petikan: 'lagu daerah Papua yang populer dengan ritme ceria dan gerak dansa' },
  { judul: 'Ampar-Ampar Pisang', petikan: 'lagu daerah Kalimantan Selatan soal pisang yang layu di atas perahu' },
  { judul: 'Suwe Ora Jamu', petikan: 'tembang Jawa Tengah tentang rindu berjumpa sejak lama tak bertemu' },
  { judul: 'Lir-Ilir', petikan: 'tembang Sunan Kalijaga berpesan hidup sederhana dan ajakan insyaf' },
  { judul: 'Bubuy Bulan', petikan: 'lagu daerah Sunda yang menyapa bulan di langit malam' },
  { judul: 'Bagimu Negeri', petikan: 'lagu wajib persembahan segenap jiwa raga untuk negara' },
  { judul: 'Indonesia Pusaka', petikan: 'karya Ismail Marzuki tentang cinta tanah air sebagai pusaka tercinta' },
  { judul: 'Hari Upacara', petikan: 'karya H. Mutahar tentang kerja sama menaikkan bendera merah putih' },
];

const JUDUL_LAGU = LAGU_BANK.map((l) => l.judul);
const LAGU_MCQ = LAGU_BANK.map((l, i) => {
  const opsi = buatOpsiTiga(l.judul, JUDUL_LAGU, i);
  return {
    tanya: `Lagu apa yang ${l.petikan}?`,
    opsi,
    kunci: opsi.indexOf(l.judul),
    bahas: `Petikan itu milik lagu ${l.judul}.`,
  };
});

const laguEngine = buatKuisMcq({ judul: 'Tebak Lagu Wajib Nasional', perintah: '.tebaklagu', emoji: '🎵', bank: LAGU_MCQ });

/** Mulai ronde tebak lagu wajib nasional untuk chat; Error bila masih ada ronde aktif. */
export const laguMulai = laguEngine.mulai;

/** Jawab soal lagu aktif (A-C / 1-3 / teks opsi); null bila tanpa sesi, { error } bila pilihan tak dikenal. */
export const laguJawab = laguEngine.jawab;

/** Hentikan ronde tebak lagu chat; true bila ada ronde yang dihapus. */
export const laguBatal = laguEngine.batal;

/** Format soal tebak lagu untuk balasan chat. */
export const formatLaguSoal = laguEngine.formatSoal;

// ── #688 Truth or dare versi aman ────────────────────────────────────

/** Poin yang didapat tiap tantangan diambil. */
export const TOD_POIN_TANTANGAN = 2;
/** Bonus poin saat sesi ditandai selesai. */
export const TOD_BONUS_SELESAI = 5;

/** @type {string[]} */
export const TOD_TRUTH_BANK = [
  'Apa makanan favorit yang bisa kamu makan setiap hari?',
  'Kebiasaan kecil apa yang membuat harimu langsung semangat?',
  'Apa bakat tersembunyi yang jarang orang tahu dari kamu?',
  'Tempat impian mana di Indonesia yang paling ingin kamu kunjungi?',
  'Makanan khas daerah mana yang paling kamu suka?',
  'Siapa tokoh yang paling menginspirasimu dan kenapa?',
  'Pelajaran atau bidang apa yang paling kamu nikmati?',
  'Karya buatanmu sendiri apa yang paling kamu banggakan?',
  'Hobi baru apa yang ingin kamu coba bulan ini?',
  'Lagu apa yang paling sering kamu putar belakangan?',
  'Hal kecil apa yang membuatmu tersenyum hari ini?',
  'Kalau bisa menguasai satu keahlian sekejap, apa pilihanmu?',
  'Kenangan perjalanan apa yang paling berkesan bagimu?',
  'Buku atau film apa yang paling berpengaruh untukmu?',
  'Masakan buatanmu sendiri apa yang paling enak menurutmu?',
  'Prestasi kecil apa tahun ini yang patut dirayakan?',
  'Olahraga atau aktivitas fisik apa yang paling kamu sukai?',
  'Kata bijak apa yang paling kamu ingat?',
  'Hal baik apa yang pernah kamu lakukan diam-diam untuk orang lain?',
  'Kalau punya libur seminggu, mau kamu isi dengan apa?',
  'Menu sarapan andalanmu apa?',
  'Hewan peliharaan impianmu apa dan kenapa?',
];

/** @type {string[]} */
export const TOD_DARE_BANK = [
  'Buat dan bacakan pantun tentang makanan khas daerahmu.',
  'Jelaskan cara membuat mi instan seolah kamu chef profesional.',
  'Sebut 10 nama kota Indonesia dalam 15 detik.',
  'Kirim rangkaian 5 emoji yang mewakili suasana hatimu hari ini.',
  'Beri pujian tulus kepada tiga anggota grup sekarang.',
  'Ceritakan hari terbaikmu dengan gaya penyiar berita 30 detik.',
  'Tuliskan 5 sapaan dalam bahasa daerahmu beserta artinya.',
  'Rekomendasikan lagu untuk hujan-hujan beserta alasannya.',
  'Ubah nama bot ini menjadi kalimat motivasi beruntun.',
  'Ucapkan terima kasih kepada seseorang yang membantumu pekan ini.',
  'Deskripsikan sarapanmu pagi ini seolah reviewer kuliner.',
  'Buat 3 teka-teki lucu dan tantang grup menjawabnya.',
  'Sebut 7 alat musik tradisional tanpa membuka internet.',
  'Bagikan satu tips belajar yang terbukti manjur untukmu.',
  'Buat pesan selamat pagi sepuitis mungkin untuk grup.',
  'Nyanyikan bagian reff lagu favoritmu dengan senyum lebar.',
  'Sebut 5 fakta seru tentang hewan favoritmu.',
  'Buat pertanyaan kuis dadakan untuk anggota grup berikutnya.',
  'Ceritakan mimpi teranehmu dalam 3 kalimat.',
  'Ketik pesan berikutnya semua huruf kapital penuh semangat.',
  'Bagikan rekomendasi tempat wisata murah di daerahmu.',
  'Peragakan 3 pose foto paling dramatis lalu ceritakan.',
];

/** @typedef {{ jenis: string, tantangan: string, terakhir: Record<string, string>, ronde: number, poin: number, expiresAt: number }} SesiTod */
/** @type {Map<string, SesiTod>} */
const sesiTod = new Map();

/**
 * Pabrik murni tantangan truth/dare dari bank tanpa menyentuh sesi.
 * Error bila jenis bukan 'truth' atau 'dare'.
 * @param {string} jenis
 * @param {() => number} [rand]
 * @returns {{ jenis: string, tantangan: string }}
 */
export function todPilihTantangan(jenis, rand = Math.random) {
  const j = String(jenis ?? '').trim().toLowerCase();
  if (j !== 'truth' && j !== 'dare') throw new Error("Jenis harus 'truth' atau 'dare'. Contoh: .tod truth");
  const bank = j === 'truth' ? TOD_TRUTH_BANK : TOD_DARE_BANK;
  return { jenis: j, tantangan: pick(bank, rand) };
}

/**
 * Mulai sesi truth or dare aman untuk chat: tantangan pertama dipilih acak.
 * Error bila masih ada sesi aktif.
 * @param {string} chatId
 * @param {{ rand?: () => number, now?: number }} [opts]
 * @returns {{ jenis: string, tantangan: string, ronde: number, poin: number, pesan: string }}
 */
export function todMulai(chatId, { rand = Math.random, now = Date.now() } = {}) {
  const aktif = ambilSesi(sesiTod, chatId, now);
  if (aktif) throw new Error(`Masih ada truth or dare berjalan (ronde ${aktif.ronde}). Ketik .tod selesai dulu.`);
  const pilih = todPilihTantangan(rand() < 0.5 ? 'truth' : 'dare', rand);
  const state = {
    jenis: pilih.jenis, tantangan: pilih.tantangan,
    terakhir: /** @type {Record<string, any>} */ ({}), ronde: 1, poin: 0, expiresAt: now + GAME4_SESSION_TTL,
  };
  state.terakhir[pilih.jenis] = pilih.tantangan;
  sesiTod.set(chatId, state);
  return {
    jenis: state.jenis, tantangan: state.tantangan, ronde: 1, poin: 0,
    pesan: `🎯 *Truth or Dare* — Ronde 1\n◉ ${state.jenis.toUpperCase()}: ${state.tantangan}\n_Balas .tod truth / .tod dare untuk tantangan berikutnya • .tod selesai untuk berhenti_`,
  };
}

/**
 * Ambil tantangan jenis 'truth' atau 'dare' berikutnya; poin bertambah tiap
 * ronde. null bila tanpa sesi, { error } bila jenis tidak dikenal.
 * @param {string} chatId
 * @param {string} jenis
 * @param {{ rand?: () => number }} [opts]
 * @returns {{ jenis: string, tantangan: string, ronde: number, poin: number, pesan: string }|{ error: string }|null}
 */
export function todJawab(chatId, jenis, { rand = Math.random } = {}) {
  const state = ambilSesi(sesiTod, chatId);
  if (!state) return null;
  const j = String(jenis ?? '').trim().toLowerCase();
  if (j !== 'truth' && j !== 'dare') return { error: "Jenis harus 'truth' atau 'dare'. Contoh: .tod truth" };
  const bank = j === 'truth' ? TOD_TRUTH_BANK : TOD_DARE_BANK;
  let tantangan = pick(bank, rand);
  if (tantangan === state.terakhir[j]) tantangan = bank[(bank.indexOf(tantangan) + 1) % bank.length];
  state.terakhir[j] = tantangan;
  state.jenis = j;
  state.tantangan = tantangan;
  state.ronde += 1;
  state.poin += TOD_POIN_TANTANGAN;
  return {
    jenis: j, tantangan, ronde: state.ronde, poin: state.poin,
    pesan: `🎯 Ronde ${state.ronde} — ${j.toUpperCase()} (${state.poin} poin)\n◉ ${tantangan}\n_Balas .tod truth / .tod dare • .tod selesai untuk berhenti_`,
  };
}

/**
 * Tutup sesi truth or dare chat dan hitung reward poin (skor + bonus).
 * null bila tanpa sesi.
 * @param {string} chatId
 * @returns {{ selesai: true, ronde: number, poin: number, bonus: number, pesan: string }|null}
 */
export function todSelesai(chatId) {
  const state = ambilSesi(sesiTod, chatId);
  if (!state) return null;
  sesiTod.delete(chatId);
  const poin = state.poin + TOD_BONUS_SELESAI;
  return {
    selesai: true, ronde: state.ronde, poin, bonus: TOD_BONUS_SELESAI,
    pesan: `🏁 Truth or Dare selesai di ronde ${state.ronde}!\n◉ Poin: ${state.poin} tantangan + ${TOD_BONUS_SELESAI} bonus = *${poin} poin*`,
  };
}

/** Status sesi truth or dare aktif (null bila tidak ada). @param {string} chatId @param {number} [now] @returns {{ jenis: string, ronde: number, poin: number, tantangan: string }|null} */
export function todStatus(chatId, now = Date.now()) {
  const state = ambilSesi(sesiTod, chatId, now);
  if (!state) return null;
  return { jenis: state.jenis, ronde: state.ronde, poin: state.poin, tantangan: state.tantangan };
}

// ── #689 Would you rather ────────────────────────────────────────────

/** @typedef {{ a: string, b: string }} ItemWyr */

/** @type {ItemWyr[]} */
export const WYR_BANK = [
  { a: 'Bisa menghentikan waktu selama 10 detik', b: 'Bisa melayang 1 meter di atas tanah' },
  { a: 'Nasi goreng untuk sarapan setiap hari', b: 'Mi goreng untuk sarapan setiap hari' },
  { a: 'Tidak pernah kena macet selamanya', b: 'Selalu dapat kursi duduk di kendaraan umum' },
  { a: 'Bisa bicara dengan hewan', b: 'Paham semua bahasa manusia' },
  { a: 'Liburan ke pegunungan sejuk', b: 'Liburan ke pantai berpasir putih' },
  { a: 'Tugas sekolah tiap hari lebih ringan', b: 'Soal ujian tiap bulan lebih mudah' },
  { a: 'Bisa memasak semua masakan daerah', b: 'Bisa memainkan semua alat musik tradisional' },
  { a: 'Sepatu yang selalu nyaman', b: 'Tas yang muat apa saja' },
  { a: 'Hujan dingin di sore hari', b: 'Matahari hangat di pagi hari' },
  { a: 'Teman yang mengajak olahraga', b: 'Teman yang mengajak membaca' },
  { a: 'Bisa lompat sangat tinggi', b: 'Bisa lari sangat cepat' },
  { a: 'Es teh manis sepuasnya', b: 'Es jeruk segar sepuasnya' },
  { a: 'Rumah dekat sekolah', b: 'Rumah dekat lapangan' },
  { a: 'Hafal semua lagu nasional', b: 'Hafal semua ibu kota provinsi' },
  { a: 'Makan pedas sepuasnya', b: 'Manis sepuasnya tanpa bosan' },
  { a: 'Kendaraan yang tak pernah kehabisan bahan bakar', b: 'Ponsel yang tak pernah kehabisan baterai' },
  { a: 'Bisa tidur 10 jam tiap hari', b: 'Bisa bangun tanpa alarm selamanya' },
  { a: 'Pantai bersih tanpa sampah', b: 'Gunung bersih tanpa sampah' },
  { a: 'Menjadi tokoh kartun favoritmu', b: 'Menjadi tokoh buku cerita favoritmu' },
  { a: 'Mie ayam dengan pangsit banyak', b: 'Bakso dengan mie banyak' },
  { a: 'Libur sebulan tanpa tugas', b: 'Sekolah setengah hari selamanya' },
  { a: 'Pohon durian di halaman', b: 'Pohon mangga di halaman' },
  { a: 'Bisa menggambar sangat bagus', b: 'Bisa menyanyi sangat bagus' },
  { a: 'Naik kereta sambil tidur sepanjang jalan', b: 'Naik pesawat sambil menikmati lautan awan' },
  { a: 'Cicipi semua jajanan pasar gratis', b: 'Cicipi semua buah lokal gratis' },
  { a: 'Pulang kampung tiap bulan', b: 'Dikunjungi saudara tiap pekan' },
];

/** Tally global per indeks dilema: jumlah pemilih A dan B. @type {Map<number, { a: number, b: number }>} */
const wyrTally = new Map();
/** @typedef {{ idx: number, expiresAt: number }} SesiWyr */
/** @type {Map<string, SesiWyr>} */
const sesiWyr = new Map();

/**
 * Mulai sesi would you rather untuk chat: satu dilema A/B dari bank.
 * Error bila masih ada sesi aktif.
 * @param {string} chatId
 * @param {{ rand?: () => number, now?: number }} [opts]
 * @returns {{ pilihanA: string, pilihanB: string, pesan: string }}
 */
export function wyrMulai(chatId, { rand = Math.random, now = Date.now() } = {}) {
  const aktif = ambilSesi(sesiWyr, chatId, now);
  if (aktif) throw new Error('Masih ada would you rather berjalan. Jawab A/B dulu atau ketik .wyr batal.');
  const idx = Math.max(0, Math.min(WYR_BANK.length - 1, Math.floor(rand() * WYR_BANK.length)));
  if (!wyrTally.has(idx)) wyrTally.set(idx, { a: 0, b: 0 });
  const state = { idx, expiresAt: now + GAME4_SESSION_TTL };
  sesiWyr.set(chatId, state);
  const item = WYR_BANK[idx];
  return {
    pilihanA: item.a, pilihanB: item.b,
    pesan: `⚖️ *Would You Rather* — pilih satu:\n◉ A: ${item.a}\n◉ B: ${item.b}\n_Balas A atau B • .wyr batal untuk berhenti_`,
  };
}

/**
 * Jawab dilema aktif dengan A/B (atau teks pilihan lengkap); tally global
 * tercatat lalu sesi ditutup. null bila tanpa sesi, { error } bila pilihan
 * bukan A/B.
 * @param {string} chatId
 * @param {string} pilihan
 * @returns {{ pilihan: string, dipilih: string, tally: { a: number, b: number }, persenA: number, persenB: number, totalPemilih: number, pesan: string }|{ error: string }|null}
 */
export function wyrJawab(chatId, pilihan) {
  const state = ambilSesi(sesiWyr, chatId);
  if (!state) return null;
  const item = WYR_BANK[state.idx];
  const raw = norm(pilihan);
  const sisi = raw === 'a' || raw === '1' || raw === norm(item.a) ? 'a'
    : raw === 'b' || raw === '2' || raw === norm(item.b) ? 'b' : '';
  if (!sisi) return { error: 'Pilihan harus A atau B. Contoh: .wyr a' };
  const tally = wyrTally.get(state.idx) ?? { a: 0, b: 0 };
  const catatan = /** @type {Record<string, any>} */ (tally);
  catatan[sisi] += 1;
  wyrTally.set(state.idx, tally);
  sesiWyr.delete(chatId);
  const total = tally.a + tally.b;
  const persenA = Math.round((tally.a / total) * 100);
  const persenB = 100 - persenA;
  const dipilih = /** @type {Record<string, any>} */ (item)[sisi];
  return {
    pilihan: sisi.toUpperCase(), dipilih, tally: { ...tally }, persenA, persenB, totalPemilih: total,
    pesan: `⚖️ Kamu pilih *${sisi.toUpperCase()}*: ${dipilih}\n◉ A: ${tally.a} pemilih (${persenA}%)\n◉ B: ${tally.b} pemilih (${persenB}%)\n_Total ${total} pemilih untuk dilema ini._`,
  };
}

/** Hentikan sesi would you rather chat; true bila ada sesi yang dihapus. */
export function wyrBatal(chatId) {
  return sesiWyr.delete(chatId);
}

// ── #690 Never have I ever versi aman ────────────────────────────────

/** @type {string[]} */
export const NHIE_BANK = [
  'terjaga sampai pagi karena menyelesaikan tugas',
  'makan es krim saat hujan deras',
  'bernyanyi di depan banyak orang',
  'naik kereta semalaman',
  'memasak untuk seluruh keluarga',
  'membaca buku setebal lima ratus halaman sampai tamat',
  'naik gunung sampai puncak',
  'menang lomba menggambar',
  'berenang di pantai lepas',
  'menanam pohon di halaman rumah',
  'berangkat sekolah dengan sepeda sendiri',
  'membuat kue bersama keluarga',
  'menonton konser langsung',
  'melukis pemandangan dari jendela',
  'ikut lomba pantun',
  'belajar satu alat musik sampai bisa satu lagu penuh',
  'pergi ke pulau lain',
  'berkumpul dengan satu keluarga besar',
  'membuat video pendek dan mengunggahnya',
  'mencoba makanan daerah yang namanya baru pertama kali dengar',
  'ikut kelas melukis',
  'mengisi penuh satu celengan',
  'membaca buku sampai tamat dalam sehari',
  'ikut kerja bakti di lingkungan rumah',
  'menonton pertunjukan wayang kulit',
  'menang main catur lawan kakak',
];

/** Tally global per indeks pernyataan: pemilih 'pernah' dan 'belum'. @type {Map<number, { pernah: number, belum: number }>} */
const nhieTally = new Map();
/** @typedef {{ idx: number, expiresAt: number }} SesiNhie */
/** @type {Map<string, SesiNhie>} */
const sesiNhie = new Map();

/**
 * Mulai sesi never have I ever aman untuk chat: satu pernyataan dari bank.
 * Error bila masih ada sesi aktif.
 * @param {string} chatId
 * @param {{ rand?: () => number, now?: number }} [opts]
 * @returns {{ pernyataan: string, pesan: string }}
 */
export function nhieMulai(chatId, { rand = Math.random, now = Date.now() } = {}) {
  const aktif = ambilSesi(sesiNhie, chatId, now);
  if (aktif) throw new Error('Masih ada never have I ever berjalan. Jawab pernah/belum dulu atau ketik .nhie batal.');
  const idx = Math.max(0, Math.min(NHIE_BANK.length - 1, Math.floor(rand() * NHIE_BANK.length)));
  if (!nhieTally.has(idx)) nhieTally.set(idx, { pernah: 0, belum: 0 });
  const state = { idx, expiresAt: now + GAME4_SESSION_TTL };
  sesiNhie.set(chatId, state);
  const pernyataan = NHIE_BANK[idx];
  return {
    pernyataan,
    pesan: `🙊 *Never Have I Ever*\n◉ Belum pernah aku ${pernyataan}...\n_Balas .nhie pernah atau .nhie belum • .nhie batal untuk berhenti_`,
  };
}

/**
 * Jawab pernyataan aktif dengan 'pernah' atau 'belum'; tally global
 * tercatat lalu sesi ditutup. null bila tanpa sesi, { error } bila jawaban
 * tidak dikenal.
 * @param {string} chatId
 * @param {string} jawaban
 * @returns {{ jawaban: string, tally: { pernah: number, belum: number }, persenPernah: number, persenBelum: number, totalPemilih: number, pesan: string }|{ error: string }|null}
 */
export function nhieJawab(chatId, jawaban) {
  const state = ambilSesi(sesiNhie, chatId);
  if (!state) return null;
  const j = norm(jawaban);
  if (j !== 'pernah' && j !== 'belum') return { error: "Jawaban harus 'pernah' atau 'belum'. Contoh: .nhie pernah" };
  const item = NHIE_BANK[state.idx];
  const tally = nhieTally.get(state.idx) ?? { pernah: 0, belum: 0 };
  const catatan = /** @type {Record<string, any>} */ (tally);
  catatan[j] += 1;
  nhieTally.set(state.idx, tally);
  sesiNhie.delete(chatId);
  const total = tally.pernah + tally.belum;
  const persenPernah = Math.round((tally.pernah / total) * 100);
  const persenBelum = 100 - persenPernah;
  return {
    jawaban: j, tally: { ...tally }, persenPernah, persenBelum, totalPemilih: total,
    pesan: `🙊 Kamu jawab *${j.toUpperCase()}* — belum pernah aku ${item}...\n◉ Pernah: ${tally.pernah} pemilih (${persenPernah}%)\n◉ Belum: ${tally.belum} pemilih (${persenBelum}%)`,
  };
}

/** Hentikan sesi never have I ever chat; true bila ada sesi yang dihapus. */
export function nhieBatal(chatId) {
  return sesiNhie.delete(chatId);
}

// ── #691 Tebak pola angka ────────────────────────────────────────────

/**
 * Generator murni pola angka sesuai level: aritmetika, bertingkat (+1+2+3),
 * kuadrat, geometri, dan fibonacci bergiliran tiap level.
 * @param {() => number} rand
 * @param {number} [level]
 * @returns {{ jenis: string, deret: number[], jawaban: number }}
 */
export function polaBuat(rand, level = 1) {
  const lv = Math.max(1, Math.floor(Number(level) || 1));
  const jenis = ['aritmetika', 'bertingkat', 'kuadrat', 'geometri', 'fibonacci'][(lv - 1) % 5];
  if (jenis === 'aritmetika') {
    const awal = 1 + Math.floor(rand() * 9);
    const langkah = 2 + Math.floor(rand() * 8);
    const deret = [0, 1, 2, 3, 4].map((i) => awal + i * langkah);
    return { jenis, deret, jawaban: awal + 5 * langkah };
  }
  if (jenis === 'bertingkat') {
    const awal = 1 + Math.floor(rand() * 5);
    const mulaiNaik = 1 + Math.floor(rand() * 2);
    const deret = [awal];
    for (let i = 0; i < 4; i++) deret.push(deret[deret.length - 1] + mulaiNaik + i);
    return { jenis, deret, jawaban: deret[deret.length - 1] + mulaiNaik + 4 };
  }
  if (jenis === 'kuadrat') {
    const mulai = 1 + Math.floor(rand() * 3);
    const deret = [0, 1, 2, 3, 4].map((i) => (mulai + i) ** 2);
    return { jenis, deret, jawaban: (mulai + 5) ** 2 };
  }
  if (jenis === 'geometri') {
    const awal = 1 + Math.floor(rand() * 4);
    const rasio = rand() < 0.5 ? 2 : 3;
    const deret = [0, 1, 2, 3, 4].map((i) => awal * rasio ** i);
    return { jenis, deret, jawaban: awal * rasio ** 5 };
  }
  const a = 1 + Math.floor(rand() * 3);
  const b = 1 + Math.floor(rand() * 3);
  const deret = [a, b];
  for (let i = 0; i < 3; i++) deret.push(deret[deret.length - 1] + deret[deret.length - 2]);
  return { jenis: 'fibonacci', deret, jawaban: deret[deret.length - 1] + deret[deret.length - 2] };
}

const POLA_PETUNJUK = {
  aritmetika: 'setiap angka bertambah dengan bilangan tetap',
  bertingkat: 'selisih antarangka bertambah teratur (+1, +2, +3, dst.)',
  kuadrat: 'deret bilangan kuadrat berurutan',
  geometri: 'setiap angka dikali bilangan tetap',
  fibonacci: 'dua angka sebelumnya dijumlahkan',
};

/** @typedef {{ level: number, jenis: string, deret: number[], jawaban: number, benar: number, salah: number, expiresAt: number }} SesiPola */
/** @type {Map<string, SesiPola>} */
const sesiPola = new Map();

/** @param {{ level: number, deret: number[] }} state @returns {{ tampil: string, pesan: string }} */
function tampilPola(state) {
  const tampil = `${state.deret.join(', ')}, ?`;
  return {
    tampil,
    pesan: `🔢 *Tebak Pola* — Level ${state.level}\n◉ ${tampil}\n_Balas angka berikutnya • .pola batal untuk berhenti_`,
  };
}

/**
 * Mulai sesi tebak pola angka untuk chat dari level 1.
 * Error bila masih ada sesi aktif.
 * @param {string} chatId
 * @param {{ rand?: () => number, now?: number }} [opts]
 * @returns {{ level: number, jenis: string, tampil: string, jawaban: number, pesan: string }}
 */
export function polaMulai(chatId, { rand = Math.random, now = Date.now() } = {}) {
  const aktif = ambilSesi(sesiPola, chatId, now);
  if (aktif) throw new Error(`Masih ada tebak pola berjalan (level ${aktif.level}). Ketik .pola batal dulu.`);
  const soal = polaBuat(rand, 1);
  const state = {
    level: 1, jenis: soal.jenis, deret: soal.deret, jawaban: soal.jawaban,
    benar: 0, salah: 0, expiresAt: now + GAME4_SESSION_TTL,
  };
  sesiPola.set(chatId, state);
  const tampil = tampilPola(state);
  return { level: 1, jenis: state.jenis, tampil: tampil.tampil, jawaban: state.jawaban, pesan: tampil.pesan };
}

/**
 * Jawab pola aktif dengan angka. Benar → level naik dan pola baru; salah →
 * pola tetap dengan petunjuk. null bila tanpa sesi, { error } bila bukan
 * angka bulat.
 * @param {string} chatId
 * @param {string|number} angka
 * @param {{ rand?: () => number }} [opts]
 * @returns {{ benar: boolean, jawabanBenar: number, level: number, jenis: string, tampil: string, skor: { benar: number, salah: number }, jawabanBerikutnya?: number, petunjuk?: string, pesan?: string }|{ error: string }|null}
 */
export function polaJawab(chatId, angka, { rand = Math.random } = {}) {
  const state = ambilSesi(sesiPola, chatId);
  if (!state) return null;
  const teks = String(angka ?? '').trim();
  const nilai = Number(teks);
  if (!teks || !Number.isInteger(nilai)) return { error: 'Jawaban harus angka bulat. Contoh: .pola 24' };
  if (nilai !== state.jawaban) {
    state.salah += 1;
    const tampil = tampilPola(state);
    return {
      benar: false, jawabanBenar: state.jawaban, level: state.level, jenis: state.jenis,
      tampil: tampil.tampil, skor: { benar: state.benar, salah: state.salah },
      petunjuk: `💡 Pola ini ${/** @type {Record<string, any>} */ (POLA_PETUNJUK)[state.jenis] ?? ''}.`,
      pesan: `❌ Belum tepat. Coba lagi!\n◉ ${tampil.tampil}`,
    };
  }
  state.benar += 1;
  state.level += 1;
  const soal = polaBuat(rand, state.level);
  state.jenis = soal.jenis;
  state.deret = soal.deret;
  state.jawaban = soal.jawaban;
  const tampil = tampilPola(state);
  return {
    benar: true, jawabanBenar: nilai, level: state.level, jenis: state.jenis,
    tampil: tampil.tampil, jawabanBerikutnya: state.jawaban,
    skor: { benar: state.benar, salah: state.salah },
    pesan: `🎉 Tepat! Naik ke level ${state.level}.\n◉ ${tampil.tampil}`,
  };
}

/** Hentikan sesi tebak pola chat; true bila ada sesi yang dihapus. */
export function polaBatal(chatId) {
  return sesiPola.delete(chatId);
}

// ── #692 Game memory urutan ──────────────────────────────────────────

/** Palet simbol yang dipakai memory; angka jawaban 1-5 memetakan urutannya. @type {string[]} */
export const MEMORY_PALET = ['🔴', '🔵', '🟡', '🟢', '🟣'];

/**
 * Generator murni deret simbol acak dari palet sepanjang `panjang`.
 * @param {() => number} [rand]
 * @param {number} [panjang]
 * @returns {string[]}
 */
export function memoryBuatDeret(rand = Math.random, panjang = 3) {
  const n = angkaDalam(Math.floor(Number(panjang)), 1, 12, 'Panjang deret harus angka 1-12.');
  return Array.from({ length: n }, () => pick(MEMORY_PALET, rand));
}

/** @typedef {{ deret: string[], panjang: number, skor: number, expiresAt: number }} SesiMemory */
/** @type {Map<string, SesiMemory>} */
const sesiMemory = new Map();

/** Baca urutan simbol dari input "1 2 3", "123", atau rangkaian emoji. @param {string} teks @returns {string[]} */
function bacaDeretSimbol(teks) {
  const bersih = teks.trim();
  if (/\s/.test(bersih)) {
    return bersih.split(/\s+/).map((t) => (/^[1-5]$/.test(t) ? MEMORY_PALET[Number(t) - 1] : t));
  }
  return Array.from(bersih).map((u) => (/^[1-5]$/.test(u) ? MEMORY_PALET[Number(u) - 1] : u));
}

/** @param {string[]} deret @param {string} pengantar @returns {string} */
function pesanMemory(deret, pengantar) {
  const palet = MEMORY_PALET.map((s, i) => `${i + 1}=${s}`).join(' ');
  return `🧠 *Memory Urutan* — ${pengantar} (${deret.length} simbol)\n◉ ${deret.join(' ')}\n_Palet: ${palet}\nBalas dengan angka atau emoji sesuai urutan • .memory batal untuk berhenti_`;
}

/**
 * Mulai sesi memory urutan untuk chat dengan deret awal 3 simbol.
 * Error bila masih ada sesi aktif.
 * @param {string} chatId
 * @param {{ rand?: () => number, now?: number }} [opts]
 * @returns {{ panjang: number, palet: string[], deret: string[], pesan: string }}
 */
export function memoryMulai(chatId, { rand = Math.random, now = Date.now() } = {}) {
  const aktif = ambilSesi(sesiMemory, chatId, now);
  if (aktif) throw new Error(`Masih ada memory berjalan (panjang ${aktif.panjang}). Ketik .memory batal dulu.`);
  const deret = memoryBuatDeret(rand, 3);
  const state = { deret, panjang: 3, skor: 0, expiresAt: now + GAME4_SESSION_TTL };
  sesiMemory.set(chatId, state);
  return { panjang: 3, palet: [...MEMORY_PALET], deret: [...deret], pesan: pesanMemory(deret, 'Hafalkan urutan simbol berikut') };
}

/**
 * Jawab urutan memory aktif dengan angka (1-5 sesuai palet) atau emoji.
 * Benar → panjang bertambah 1; salah → game over dengan skor akhir.
 * null bila tanpa sesi, { error } bila input kosong/ada simbol di luar palet.
 * @param {string} chatId
 * @param {string} deret
 * @param {{ rand?: () => number }} [opts]
 * @returns {{ benar?: boolean, gameover?: boolean, panjang?: number, deret?: string[], deretBenar?: string[], palet?: string[], skor?: number, error?: string, pesan?: string }|null}
 */
export function memoryJawab(chatId, deret, { rand = Math.random } = {}) {
  const state = ambilSesi(sesiMemory, chatId);
  if (!state) return null;
  const teks = String(deret ?? '').trim();
  if (!teks) return { error: 'Kirim ulang urutannya. Contoh: 1 2 3 atau emoji.' };
  const tebakan = bacaDeretSimbol(teks);
  if (tebakan.some((t) => !MEMORY_PALET.includes(t))) {
    return { error: `Ada simbol di luar palet. Gunakan angka 1-${MEMORY_PALET.length} atau emoji: ${MEMORY_PALET.join(' ')}` };
  }
  const cocok = tebakan.length === state.deret.length && tebakan.every((t, i) => t === state.deret[i]);
  if (!cocok) {
    const deretBenar = state.deret;
    const skor = state.skor;
    sesiMemory.delete(chatId);
    return {
      benar: false, gameover: true, deretBenar, skor,
      pesan: `💀 Game over! Urutan yang benar: ${deretBenar.join(' ')}\n◉ Skor akhir: ${skor} ronde benar (mencapai panjang ${deretBenar.length})`,
    };
  }
  state.skor += 1;
  state.panjang += 1;
  state.deret = memoryBuatDeret(rand, state.panjang);
  return {
    benar: true, panjang: state.panjang, deret: [...state.deret], palet: [...MEMORY_PALET], skor: state.skor,
    pesan: pesanMemory(state.deret, 'Benar! Panjang bertambah — hafalkan lagi'),
  };
}

/** Hentikan sesi memory chat; true bila ada sesi yang dihapus. */
export function memoryBatal(chatId) {
  return sesiMemory.delete(chatId);
}

// ── #693 Simon says teks ─────────────────────────────────────────────

/** @type {string[]} */
export const SIMON_BANK = [
  'ketik meja', 'lompat', 'tepuk 3x', 'balik badan', 'jalan di tempat', 'duduk santai',
  'angkat tangan kanan', 'hentak kaki 5x', 'putar badan', 'senyum lebar', 'kedip 3x',
  'acung ibu jari', 'tepuk paha 2x', 'angkat lutut', 'tarik napas dalam', 'geleng kepala',
  'jingkat kaki', 'salam kanan kiri',
];

/** @typedef {{ perintah: string, ronde: number, skor: number, expiresAt: number }} SesiSimon */
/** @type {Map<string, SesiSimon>} */
const sesiSimon = new Map();

/** @param {number} ronde @param {string} perintah @returns {string} */
function pesanSimon(ronde, perintah) {
  return `🤖 *Simon Says* — Ronde ${ronde}\n◉ SIMON KATA: ${perintah}\n_Ikuti dengan menulis "simon kata ${perintah}" • .simon batal untuk berhenti_`;
}

/**
 * Mulai sesi simon says teks untuk chat dengan perintah acak.
 * Error bila masih ada sesi aktif.
 * @param {string} chatId
 * @param {{ rand?: () => number, now?: number }} [opts]
 * @returns {{ ronde: number, perintah: string, instruksi: string, pesan: string }}
 */
export function simonMulai(chatId, { rand = Math.random, now = Date.now() } = {}) {
  const aktif = ambilSesi(sesiSimon, chatId, now);
  if (aktif) throw new Error(`Masih ada simon says berjalan (ronde ${aktif.ronde}). Ketik .simon batal dulu.`);
  const perintah = pick(SIMON_BANK, rand);
  const state = { perintah, ronde: 1, skor: 0, expiresAt: now + GAME4_SESSION_TTL };
  sesiSimon.set(chatId, state);
  return { ronde: 1, perintah, instruksi: `SIMON KATA: ${perintah}`, pesan: pesanSimon(1, perintah) };
}

/**
 * Jawab ronde simon aktif. Hanya dianggap ikut bila jawaban diawali
 * "simon kata" dan perintahnya cocok; tanpa awalan itu pemain langsung kalah
 * (game over). null bila tanpa sesi, { error } bila jawaban kosong.
 * @param {string} chatId
 * @param {string} jawaban
 * @param {{ rand?: () => number }} [opts]
 * @returns {{ benar?: boolean, kalah?: boolean, ronde?: number, skor?: number, perintah?: string, instruksi?: string, petunjuk?: string, error?: string, pesan?: string }|null}
 */
export function simonJawab(chatId, jawaban, { rand = Math.random } = {}) {
  const state = ambilSesi(sesiSimon, chatId);
  if (!state) return null;
  const teks = norm(jawaban);
  if (!teks) return { error: 'Tulis jawabanmu. Contoh: simon kata lompat' };
  if (!/^simon kata\b/.test(teks)) {
    const hasil = /** @type {{ kalah: boolean, ronde: number, skor: number, perintah: string, pesan: string }} */ ({
      kalah: true, ronde: state.ronde, skor: state.skor, perintah: state.perintah,
      pesan: `💀 Kalah! Instruksi hanya boleh diikuti kalau diawali "simon kata". Skor akhir: ${state.skor} ronde.`,
    });
    sesiSimon.delete(chatId);
    return hasil;
  }
  const isi = teks.replace(/^simon kata\s*/, '').trim();
  if (isi !== norm(state.perintah)) {
    return {
      benar: false, ronde: state.ronde, skor: state.skor,
      petunjuk: `Perintahnya "${state.perintah}".`,
      pesan: `❌ Perintah tidak cocok. Ulangi dengan awalan "simon kata".`,
    };
  }
  state.skor += 1;
  state.ronde += 1;
  let baru = pick(SIMON_BANK, rand);
  if (baru === state.perintah) baru = SIMON_BANK[(SIMON_BANK.indexOf(baru) + 1) % SIMON_BANK.length];
  state.perintah = baru;
  return {
    benar: true, ronde: state.ronde, skor: state.skor, perintah: baru, instruksi: `SIMON KATA: ${baru}`,
    pesan: pesanSimon(state.ronde, baru),
  };
}

/** Hentikan sesi simon says chat; true bila ada sesi yang dihapus. */
export function simonBatal(chatId) {
  return sesiSimon.delete(chatId);
}

// ── #694 Kuis tata surya ─────────────────────────────────────────────

/** @type {SoalMcq4[]} */
export const SURYA_BANK = [
  { tanya: 'Planet apa yang paling dekat dengan Matahari?', opsi: ['Venus', 'Merkurius', 'Mars'], kunci: 1, bahas: 'Merkurius adalah planet terdekat Matahari sekaligus yang terkecil.' },
  { tanya: 'Planet apa yang terbesar di tata surya?', opsi: ['Saturnus', 'Bumi', 'Jupiter'], kunci: 2, bahas: 'Jupiter planet terbesar dengan diameter sekitar 140.000 km.' },
  { tanya: 'Planet mana yang cincinnya paling menonjol?', opsi: ['Uranus', 'Saturnus', 'Neptunus'], kunci: 1, bahas: 'Cincin Saturnus paling terang dan mudah teramati.' },
  { tanya: 'Ada berapa planet di tata surya?', opsi: ['9', '8', '7'], kunci: 1, bahas: 'Sejak 2006 Pluto digolongkan planet kerdil sehingga tersisa 8 planet.' },
  { tanya: 'Planet merah adalah julukan planet apa?', opsi: ['Mars', 'Venus', 'Merkurius'], kunci: 0, bahas: 'Mars tampak merah karena debu besi oksida di permukaannya.' },
  { tanya: 'Satelit alam Bumi bernama apa?', opsi: ['Phobos', 'Io', 'Bulan'], kunci: 2, bahas: 'Bulan adalah satu-satunya satelit alam Bumi.' },
  { tanya: 'Bintang apa yang menjadi pusat tata surya?', opsi: ['Proxima Centauri', 'Matahari', 'Sirius'], kunci: 1, bahas: 'Matahari adalah bintang pusat tata surya kita.' },
  { tanya: 'Planet apa yang paling panas?', opsi: ['Venus', 'Merkurius', 'Mars'], kunci: 0, bahas: 'Venus lebih panas dari Merkurius karena efek rumah kaca atmosfer CO2-nya yang sangat tebal (sekitar 465°C).' },
  { tanya: 'Planet apa yang paling jauh dari Matahari?', opsi: ['Uranus', 'Saturnus', 'Neptunus'], kunci: 2, bahas: 'Neptunus adalah planet terjauh sejak Pluto digolongkan planet kerdil.' },
  { tanya: 'Sekitar berapa hari Bumi mengelilingi Matahari?', opsi: ['300 hari', '400 hari', '365 hari'], kunci: 2, bahas: 'Satu revolusi Bumi 365¼ hari; itulah sebabnya ada tahun kabisat 366 hari tiap 4 tahun.' },
  { tanya: 'Satu rotasi Bumi memerlukan waktu berapa?', opsi: ['24 jam', '12 jam', '48 jam'], kunci: 0, bahas: 'Rotasi Bumi 24 jam yang menyebabkan siang dan malam.' },
  { tanya: 'Planet mana yang dijuluki bintang kejora?', opsi: ['Jupiter', 'Venus', 'Mars'], kunci: 1, bahas: 'Venus tampak paling terang di langit pagi atau senja sehingga disebut bintang kejora.' },
  { tanya: 'Gas utama penyusun Matahari adalah?', opsi: ['Oksigen dan nitrogen', 'Karbon dan helium', 'Hidrogen dan helium'], kunci: 2, bahas: 'Matahari terutama tersusun dari hidrogen dan helium.' },
  { tanya: 'Planet kerdil yang dulunya disebut planet ke-9 adalah?', opsi: ['Ceres', 'Eris', 'Pluto'], kunci: 2, bahas: 'Pluto diubah statusnya menjadi planet kerdil pada 2006.' },
  { tanya: 'Berapa jarak rata-rata Matahari ke Bumi?', opsi: ['Sekitar 15 juta km', 'Sekitar 150 juta km', 'Sekitar 1,5 miliar km'], kunci: 1, bahas: 'Jaraknya sekitar 150 juta km, disebut satu satuan astronomi (SA).' },
  { tanya: 'Fenomena Matahari tertutup Bulan disebut?', opsi: ['Gerhana bulan', 'Gerhana matahari', 'Hujan meteor'], kunci: 1, bahas: 'Gerhana matahari terjadi saat Bulan berada di antara Matahari dan Bumi.' },
  { tanya: 'Badai raksasa yang dikenal di Jupiter bernama?', opsi: ['Bintik Biru Kecil', 'Cincin Besar', 'Bintik Merah Raksasa'], kunci: 2, bahas: 'Bintik Merah Raksasa adalah badai yang lebih besar dari Bumi.' },
  { tanya: 'Kumpulan batu langit di antara Mars dan Jupiter disebut?', opsi: ['Sabuk Kuiper', 'Sabuk asteroid', 'Sabuk Oort'], kunci: 1, bahas: 'Sabuk asteroid terletak di antara orbit Mars dan Jupiter.' },
  { tanya: 'Komet terkenal yang muncul sekitar 76 tahun sekali adalah?', opsi: ['Komet Hale-Bopp', 'Komet Halley', 'Komet Encke'], kunci: 1, bahas: 'Komet Halley terakhir terlihat 1986 dan akan kembali sekitar 2061.' },
  { tanya: 'Bumi adalah planet keberapa dari Matahari?', opsi: ['Keempat', 'Kedua', 'Ketiga'], kunci: 2, bahas: 'Bumi planet ketiga setelah Merkurius dan Venus.' },
  { tanya: 'Fenomena Bumi berada di antara Matahari dan Bulan disebut?', opsi: ['Gerhana matahari', 'Gerhana bulan', 'Bulan purnama'], kunci: 1, bahas: 'Gerhana bulan terjadi saat bayangan Bumi menutupi Bulan.' },
  { tanya: 'Benda langit yang jatuh hingga mencapai permukaan Bumi disebut?', opsi: ['Meteor', 'Meteorit', 'Asteroid'], kunci: 1, bahas: 'Meteor adalah pijar di atmosfer; yang sampai ke tanah disebut meteorit.' },
];

const suryaEngine = buatKuisMcq({ judul: 'Kuis Tata Surya', perintah: '.surya', emoji: '🪐', bank: SURYA_BANK });

/** Mulai ronde kuis tata surya untuk chat; Error bila masih ada ronde aktif. */
export const suryaMulai = suryaEngine.mulai;

/** Jawab soal tata surya aktif (A-C / 1-3 / teks opsi); null bila tanpa sesi, { error } bila pilihan tak dikenal. */
export const suryaJawab = suryaEngine.jawab;

/** Hentikan ronde kuis tata surya chat; true bila ada ronde yang dihapus. */
export const suryaBatal = suryaEngine.batal;

/** Format soal kuis tata surya untuk balasan chat. */
export const formatSuryaSoal = suryaEngine.formatSoal;

// ── #695 Tebak arti kata KBBI ────────────────────────────────────────

/** @typedef {{ kata: string, arti: string }} ItemKbbi */

/** @type {ItemKbbi[]} */
export const KBBI_BANK = [
  { kata: 'kalem', arti: 'tenang sifatnya dan tidak banyak bicara; mawas diri' },
  { kata: 'praktis', arti: 'mudah dilaksanakan dan sesuai keperluan sehari-hari' },
  { kata: 'lereng', arti: 'bidang yang miring pada gunung atau bukit' },
  { kata: 'nyaman', arti: 'sedap hati; enak (tentang suasana)' },
  { kata: 'syahdu', arti: 'bunyi alat musik yang lembut dan mendayu-dayu; merdu dan harmonis' },
  { kata: 'tenang', arti: 'dalam keadaan baik hati; tidak bergejolak; tidak riuh' },
  { kata: 'merdu', arti: 'lembut bunyinya dan enak didengar' },
  { kata: 'gemericik', arti: 'tiruan bunyi air yang beriak kecil-kecil' },
  { kata: 'kerlip', arti: 'berkilau-kilauan sinarnya (tentang bintang)' },
  { kata: 'teduh', arti: 'tidak kena hujan atau panas; terlindung' },
  { kata: 'segar', arti: 'tidak layu; masih basah karena baru dipetik; sehat kuat' },
  { kata: 'gerimis', arti: 'hujan yang turun halus-halus; butir airnya kecil' },
  { kata: 'gemilang', arti: 'berkilat-kilat cahayanya; cemerlang; indah' },
  { kata: 'lestari', arti: 'tetap terjaga kelestariannya; kekal' },
  { kata: 'limbung', arti: 'goyah hampir roboh karena tak kuasa menahan beban; gontai (jalan)' },
  { kata: 'cendekia', arti: 'pandai; cerdas; bijaksana' },
  { kata: 'budiman', arti: 'berbudi luhur; berakal budi' },
  { kata: 'elok', arti: 'bagus; indah; enak dipandang' },
  { kata: 'semarak', arti: 'berkembang pesat; meriah; gembira' },
  { kata: 'lincah', arti: 'gesit; cergas geraknya' },
  { kata: 'anggun', arti: 'lembut budi bahasanya; santun; indah dan teratur' },
  { kata: 'bakat', arti: 'kepandaian khusus yang bawaan sejak lahir; talenta' },
  { kata: 'bahagia', arti: 'beruntung; makmur dan susah tidak ada' },
  { kata: 'gemar', arti: 'senang hati kepada (sesuatu); suka' },
  { kata: 'gigih', arti: 'tekun; tidak mudah putus asa' },
  { kata: 'jernih', arti: 'bening; tidak keruh (tentang air)' },
  { kata: 'kharisma', arti: 'daya tarik batin yang menimbulkan kekaguman; wibawa' },
  { kata: 'langgeng', arti: 'tahan lama; tetap; kekal' },
  { kata: 'mawas', arti: 'berhati-hati; ingat akan akibat perbuatan' },
  { kata: 'tampan', arti: 'elok rupa; gagah (tentang laki-laki)' },
];

const ARTI_KBBI = KBBI_BANK.map((k) => k.arti);
const KBBI_MCQ = KBBI_BANK.map((k, i) => {
  const opsi = buatOpsiTiga(k.arti, ARTI_KBBI, i);
  return {
    tanya: `Apa arti kata "${k.kata}" menurut KBBI?`,
    opsi,
    kunci: opsi.indexOf(k.arti),
    bahas: `${k.kata}: ${k.arti}.`,
  };
});

const kbbiEngine = buatKuisMcq({ judul: 'Tebak Arti Kata KBBI', perintah: '.tebakarti', emoji: '📖', bank: KBBI_MCQ });

/** Mulai ronde tebak arti kata KBBI untuk chat; Error bila masih ada ronde aktif. */
export const kbbiMulai = kbbiEngine.mulai;

/** Jawab soal arti kata aktif (A-C / 1-3 / teks opsi); null bila tanpa sesi, { error } bila pilihan tak dikenal. */
export const kbbiJawab = kbbiEngine.jawab;

/** Hentikan ronde tebak arti kata chat; true bila ada ronde yang dihapus. */
export const kbbiBatal = kbbiEngine.batal;

/** Format soal tebak arti kata KBBI untuk balasan chat. */
export const formatKbbiSoal = kbbiEngine.formatSoal;

// ── #696 Tebak kota dari deskripsi ───────────────────────────────────

/** @typedef {{ kota: string, julukan: string, ciri: string }} ItemKota */

/** @type {ItemKota[]} */
export const KOTA_BANK = [
  { kota: 'Bandung', julukan: 'Paris van Java', ciri: 'kota sejuk di Jawa Barat yang juga dijuluki Kota Kembang' },
  { kota: 'Yogyakarta', julukan: 'Kota Gudeg', ciri: 'kota pelajar yang terkenal dengan gudeg dan keratonya' },
  { kota: 'Surabaya', julukan: 'Kota Pahlawan', ciri: 'kota terbesar kedua di Indonesia, terkenal peristiwa 10 November' },
  { kota: 'Medan', julukan: 'Kota Melayu Deli', ciri: 'kota terbesar di Sumatera, pintu masuk Danau Toba' },
  { kota: 'Makassar', julukan: 'Kota Anging Mamiri', ciri: 'kota pelabuhan besar di Sulawesi Selatan dengan benteng Rotterdam' },
  { kota: 'Balikpapan', julukan: 'Kota Bertuah', ciri: 'kota minyak dan pertambangan di pesisir Kalimantan Timur' },
  { kota: 'Samarinda', julukan: 'Kota Tepian', ciri: 'ibukota Kalimantan Timur yang dilintasi Sungai Mahakam' },
  { kota: 'Semarang', julukan: 'Kota Lumpia', ciri: 'ibukota Jawa Tengah dengan bangunan Lama dan Kampung Tionghoa' },
  { kota: 'Malang', julukan: 'Kota Apel', ciri: 'kota sejuk di Jawa Timur yang menjadi tujuan pendidikan' },
  { kota: 'Surakarta', julukan: 'Kota Bengawan', ciri: 'kota keraton di tepi Bengawan Solo, akrab disebut Solo' },
  { kota: 'Bogor', julukan: 'Kota Hujan', ciri: 'kota beriklim basah dengan Kebun Raya dan Istana Bogor' },
  { kota: 'Pontianak', julukan: 'Kota Khatulistiwa', ciri: 'ibukota Kalimantan Barat yang dilintasi garis khatulistiwa' },
  { kota: 'Banjarmasin', julukan: 'Kota Seribu Sungai', ciri: 'kota seribu sungai dengan pasar terapungnya' },
  { kota: 'Manado', julukan: 'Kota Tinutuan', ciri: 'ibukota Sulawesi Utara yang terkenal dengan bubur tinutuan' },
  { kota: 'Ambon', julukan: 'Kota Manise', ciri: 'ibukota Maluku yang akrab disebut Manise' },
  { kota: 'Cirebon', julukan: 'Kota Wali', ciri: 'kota pesisir Jawa Barat dengan keraton dan makam para wali' },
  { kota: 'Kupang', julukan: 'Kota Kayu Cendana', ciri: 'ibukota Nusa Tenggara Timur di pesisir Teluk Kupang' },
  { kota: 'Palembang', julukan: '', ciri: 'dilintasi Sungai Musi dan terkenal dengan Jembatan Ampera serta pempek' },
  { kota: 'Batam', julukan: '', ciri: 'pulau industri di dekat Singapura yang menjadi kawasan perdagangan bebas' },
  { kota: 'Bandar Lampung', julukan: '', ciri: 'menjadi gerbang Sumatera dari sisi Selat Sunda dan terkenal dengan kain tapis' },
  { kota: 'Padang', julukan: '', ciri: 'ibukota Sumatera Barat yang terkenal dengan rendang dan pantainya' },
  { kota: 'Denpasar', julukan: '', ciri: 'ibukota provinsi Bali yang menjadi pusat pemerintahan Pulau Dewata' },
];

const NAMA_KOTA = KOTA_BANK.map((k) => k.kota);
const KOTA_MCQ = KOTA_BANK.map((k, i) => {
  const opsi = buatOpsiTiga(k.kota, NAMA_KOTA, i);
  return {
    tanya: k.julukan
      ? `Kota Indonesia mana yang dijuluki "${k.julukan}"?`
      : `Kota Indonesia mana yang ${k.ciri}?`,
    opsi,
    kunci: opsi.indexOf(k.kota),
    bahas: `${k.kota} — ${k.julukan || k.ciri}.`,
  };
});

const kotaEngine = buatKuisMcq({ judul: 'Tebak Kota Indonesia', perintah: '.tebakkota', emoji: '🏙️', bank: KOTA_MCQ });

/** Mulai ronde tebak kota Indonesia untuk chat; Error bila masih ada ronde aktif. */
export const kotaMulai = kotaEngine.mulai;

/** Jawab soal tebak kota aktif (A-C / 1-3 / teks opsi); null bila tanpa sesi, { error } bila pilihan tak dikenal. */
export const kotaJawab = kotaEngine.jawab;

/** Hentikan ronde tebak kota chat; true bila ada ronde yang dihapus. */
export const kotaBatal = kotaEngine.batal;

/** Format soal tebak kota Indonesia untuk balasan chat. */
export const formatKotaSoal = kotaEngine.formatSoal;

// ── #697 Kuis matematika cerita ──────────────────────────────────────

/** Level yang diterima kuis cerita. @type {string[]} */
export const CERITA_LEVEL = ['sd', 'smp', 'sma'];
/** Jumlah soal per ronde kuis cerita. */
export const CERITA_TOTAL_SOAL = 5;

/**
 * Generator murni soal cerita sesuai level; semua jawaban integer dan rand
 * bisa diinjeksi agar deterministik. Error bila level tidak dikenal.
 * @param {string} level
 * @param {() => number} [rand]
 * @returns {{ jenis: string, teks: string, jawaban: number }}
 */
export function ceritaBuatSoal(level, rand = Math.random) {
  const lv = String(level ?? '').trim().toLowerCase();
  if (!CERITA_LEVEL.includes(lv)) throw new Error("Level harus 'sd', 'smp', atau 'sma'. Contoh: .cerita smp");
  const acak = (min, maks, langkah = 1) => min + langkah * Math.floor(rand() * ((maks - min) / langkah + 1));
  if (lv === 'sd') {
    const template = Math.floor(rand() * 3);
    if (template === 0) {
      const n = acak(3, 12);
      const h = acak(2, 30) * 500;
      return {
        jenis: 'belanja',
        teks: `Ani membeli ${n} buku tulis seharga Rp${formatRibuan(h)} per buku. Berapa rupiah yang harus dibayar Ani?`,
        jawaban: n * h,
      };
    }
    if (template === 1) {
      const n = acak(2, 10);
      const h = acak(2, 30) * 500;
      const total = n * h;
      const bayar = total + acak(1, 9) * 1000;
      return {
        jenis: 'kembalian',
        teks: `Budi membeli ${n} pensil seharga Rp${formatRibuan(h)} per pensil dan membayar dengan Rp${formatRibuan(bayar)}. Berapa rupiah kembaliannya?`,
        jawaban: bayar - total,
      };
    }
    const p = acak(5, 20);
    const l = acak(3, 14);
    return {
      jenis: 'luas',
      teks: `Halaman sekolah berbentuk persegi panjang dengan panjang ${p} meter dan lebar ${l} meter. Berapa luas halaman dalam meter persegi?`,
      jawaban: p * l,
    };
  }
  if (lv === 'smp') {
    const template = Math.floor(rand() * 3);
    if (template === 0) {
      const t = acak(2, 5);
      const v = acak(8, 17) * 5;
      return {
        jenis: 'kecepatan',
        teks: `Sebuah mobil menempuh jarak ${v * t} km dalam ${t} jam perjalanan. Berapa kecepatan rata-rata mobil itu (km/jam)?`,
        jawaban: v,
      };
    }
    if (template === 1) {
      const v = acak(8, 17) * 5;
      const t = acak(2, 5);
      return {
        jenis: 'jarak',
        teks: `Andi bersepeda dengan kecepatan ${v} km/jam selama ${t} jam. Berapa km jarak yang ditempuh Andi?`,
        jawaban: v * t,
      };
    }
    const a = acak(4, 15) * 2;
    const t3 = acak(5, 14);
    return {
      jenis: 'luas segitiga',
      teks: `Bendera di kelas berbentuk segitiga dengan alas ${a} dm dan tinggi ${t3} dm. Berapa luas bendera itu dalam dm persegi?`,
      jawaban: (a * t3) / 2,
    };
  }
  const template = Math.floor(rand() * 3);
  if (template === 0) {
    const harga = acak(5, 20) * 10000;
    const persen = acak(1, 5) * 5;
    return {
      jenis: 'diskon',
      teks: `Sepatu seharga Rp${formatRibuan(harga)} didiskon ${persen}%. Berapa rupiah harga akhir sepatu itu?`,
      jawaban: harga - (harga * persen) / 100,
    };
  }
  if (template === 1) {
    const tabungan = acak(1, 10) * 100000;
    const persen = acak(2, 8);
    return {
      jenis: 'bunga',
      teks: `Tabungan Rina Rp${formatRibuan(tabungan)} diberi bunga ${persen}% per tahun. Berapa rupiah bunga yang diterima Rina pada tahun pertama?`,
      jawaban: (tabungan * persen) / 100,
    };
  }
  const penjualan = acak(2, 10) * 100000;
  return {
    jenis: 'komisi',
    teks: `Seorang penjual mendapat komisi 5% dari penjualannya. Bulan ini ia berhasil menjual Rp${formatRibuan(penjualan)}. Berapa rupiah komisinya?`,
    jawaban: (penjualan * 5) / 100,
  };
}

/** @typedef {{ level: string, nomor: number, benar: number, salah: number, jenis: string, teks: string, jawaban: number, expiresAt: number }} SesiCerita */
/** @type {Map<string, SesiCerita>} */
const sesiCerita = new Map();

/**
 * @typedef {Object} HasilCerita
 * @property {number} [nomor]
 * @property {number} [total]
 * @property {string} [level]
 * @property {string} [jenis]
 * @property {string} [teks] Teks soal aktif, bila masih berjalan.
 * @property {number} [jawabanBenar] Kunci soal aktif / yang barusan dijawab.
 * @property {number} [jawabanUser]
 * @property {boolean} [benar]
 * @property {{ benar: number, salah: number }} [skor]
 * @property {number} [sisa]
 * @property {HasilCerita} [berikutnya] Soal berikutnya, bila belum selesai.
 * @property {boolean} [selesai]
 * @property {string} [rating]
 * @property {string} [pesan]
 * @property {string} [error]
 */

/** @param {SesiCerita} state @returns {HasilCerita} */
function tampilCerita(state) {
  return {
    nomor: state.nomor, total: CERITA_TOTAL_SOAL, level: state.level, jenis: state.jenis, teks: state.teks,
    jawabanBenar: state.jawaban, skor: { benar: state.benar, salah: state.salah }, sisa: CERITA_TOTAL_SOAL - state.nomor + 1,
    pesan: `✏️ *Kuis Matematika Cerita* (${state.level}) — Soal ${state.nomor}/${CERITA_TOTAL_SOAL}\n◉ ${state.teks}\n_Balas angka • .cerita batal untuk berhenti_`,
  };
}

/**
 * Mulai ronde kuis matematika cerita untuk chat (5 soal generatif).
 * Error bila level tidak dikenal atau masih ada sesi aktif.
 * @param {string} chatId
 * @param {{ level?: string, rand?: () => number, now?: number }} [opts]
 * @returns {HasilCerita}
 */
export function ceritaMulai(chatId, { level = 'sd', rand = Math.random, now = Date.now() } = {}) {
  const lv = String(level ?? '').trim().toLowerCase();
  if (!CERITA_LEVEL.includes(lv)) throw new Error("Level harus 'sd', 'smp', atau 'sma'. Contoh: .cerita smp");
  const aktif = ambilSesi(sesiCerita, chatId, now);
  if (aktif) throw new Error(`Masih ada kuis cerita berjalan (soal ${aktif.nomor}/${CERITA_TOTAL_SOAL}). Ketik .cerita batal dulu.`);
  const soal = ceritaBuatSoal(lv, rand);
  const state = {
    level: lv, nomor: 1, benar: 0, salah: 0,
    jenis: soal.jenis, teks: soal.teks, jawaban: soal.jawaban, expiresAt: now + GAME4_SESSION_TTL,
  };
  sesiCerita.set(chatId, state);
  return tampilCerita(state);
}

/**
 * Jawab soal cerita aktif dengan angka (titik ribuan diperbolehkan); maju
 * otomatis ke soal berikutnya, selesai setelah 5 soal dengan skor akhir.
 * null bila tanpa sesi, { error } bila bukan angka bulat.
 * @param {string} chatId
 * @param {string|number} angka
 * @param {{ rand?: () => number }} [opts]
 * @returns {HasilCerita|null}
 */
export function ceritaJawab(chatId, angka, { rand = Math.random } = {}) {
  const state = ambilSesi(sesiCerita, chatId);
  if (!state) return null;
  const teks = String(angka ?? '').trim();
  const nilai = Number(teks.replace(/\./g, ''));
  if (!teks || !Number.isInteger(nilai)) return { error: 'Jawaban harus angka bulat. Contoh: .cerita 3000' };
  const benar = nilai === state.jawaban;
  if (benar) state.benar += 1; else state.salah += 1;
  state.nomor += 1;
  const hasil = /** @type {HasilCerita} */ ({
    nomor: state.nomor, total: CERITA_TOTAL_SOAL, level: state.level, benar,
    jawabanBenar: state.jawaban, jawabanUser: nilai,
    skor: { benar: state.benar, salah: state.salah }, sisa: CERITA_TOTAL_SOAL - state.nomor + 1,
  });
  if (state.nomor > CERITA_TOTAL_SOAL) {
    sesiCerita.delete(chatId);
    hasil.selesai = true;
    const persen = Math.round((state.benar / CERITA_TOTAL_SOAL) * 100);
    hasil.pesan = `🏁 Kuis cerita (${state.level}) selesai!\n◉ Skor akhir: ${state.benar}/${CERITA_TOTAL_SOAL} (${persen}%)`;
    hasil.rating = ratingDari(persen);
  } else {
    const soal = ceritaBuatSoal(state.level, rand);
    state.jenis = soal.jenis;
    state.teks = soal.teks;
    state.jawaban = soal.jawaban;
    hasil.berikutnya = tampilCerita(state);
  }
  return hasil;
}

/** Hentikan ronde kuis cerita chat; true bila ada sesi yang dihapus. */
export function ceritaBatal(chatId) {
  return sesiCerita.delete(chatId);
}

// ── #698 Batu-gunting-kertas lawan bot ───────────────────────────────

/** Pilihan yang sah pada batu-gunting-kertas. @type {string[]} */
export const BKG_OPSI = ['batu', 'gunting', 'kertas'];
const BKG_IKON = { batu: '✊', gunting: '✌️', kertas: '✋' };

/** @type {Map<string, { menang: number, kalah: number, seri: number }>} */
const bkgSkorMap = new Map();

/**
 * Main satu jalan batu-gunting-kertas lawan bot (tanpa sesi: langsung main).
 * Aturan standar: batu > gunting, gunting > kertas, kertas > batu.
 * Error bila pilihan bukan batu/gunting/kertas.
 * @param {string} chatId
 * @param {string} pilihan
 * @param {{ rand?: () => number }} [opts]
 * @returns {{ pemain: string, bot: string, hasil: string, skor: { menang: number, kalah: number, seri: number }, pesan: string }}
 */
export function bkgJalan(chatId, pilihan, { rand = Math.random } = {}) {
  const p = String(pilihan ?? '').trim().toLowerCase();
  if (!BKG_OPSI.includes(p)) throw new Error('Pilihan harus batu, gunting, atau kertas. Contoh: .bkg batu');
  const bot = pick(BKG_OPSI, rand);
  const hasil = p === bot ? 'seri'
    : (p === 'batu' && bot === 'gunting') || (p === 'gunting' && bot === 'kertas') || (p === 'kertas' && bot === 'batu') ? 'menang' : 'kalah';
  const skor = bkgSkorMap.get(chatId) ?? { menang: 0, kalah: 0, seri: 0 };
  /** @type {Record<string, any>} */ (skor)[hasil] += 1;
  bkgSkorMap.set(chatId, skor);
  const kalimat = hasil === 'menang' ? 'Kamu menang! 🎉' : hasil === 'kalah' ? 'Bot menang! 😄' : 'Seri, seru!';
  return {
    pemain: p, bot, hasil, skor: { ...skor },
    pesan: `${/** @type {Record<string, any>} */ (BKG_IKON)[p]} vs ${/** @type {Record<string, any>} */ (BKG_IKON)[bot]}\n◉ ${kalimat}\n_Skor kamu: ${skor.menang} menang, ${skor.kalah} kalah, ${skor.seri} seri_`,
  };
}

/** Skor batu-gunting-kertas berjalan untuk chat (null bila belum pernah main). @param {string} chatId @returns {{ menang: number, kalah: number, seri: number, total: number, pesan: string }|null} */
export function bkgSkor(chatId) {
  const skor = bkgSkorMap.get(chatId);
  if (!skor) return null;
  const total = skor.menang + skor.kalah + skor.seri;
  return {
    ...skor, total,
    pesan: `✊ Skor batu-gunting-kertas kamu: ${skor.menang} menang, ${skor.kalah} kalah, ${skor.seri} seri (${total} jalan).`,
  };
}

/** Reset skor batu-gunting-kertas chat; true bila ada skor yang dihapus. */
export function bkgReset(chatId) {
  return bkgSkorMap.delete(chatId);
}

// ── #699 Tebak antonim kilat ─────────────────────────────────────────

/** @typedef {[string, string]} PasangAntonim */

/** @type {PasangAntonim[]} */
export const ANTONIM_BANK = [
  ['besar', 'kecil'], ['terang', 'gelap'], ['panjang', 'pendek'], ['kasar', 'halus'],
  ['cepat', 'lambat'], ['kaya', 'miskin'], ['tinggi', 'rendah'], ['lebar', 'sempit'],
  ['tebal', 'tipis'], ['berat', 'ringan'], ['baru', 'lama'], ['muda', 'tua'],
  ['rajin', 'malas'], ['jauh', 'dekat'], ['dalam', 'dangkal'], ['basah', 'kering'],
  ['dingin', 'panas'], ['penuh', 'kosong'], ['baik', 'buruk'], ['cantik', 'jelek'],
  ['gembira', 'sedih'], ['kotor', 'bersih'], ['mahal', 'murah'], ['ramai', 'sepi'],
  ['lapar', 'kenyang'], ['kuat', 'lemah'], ['gemuk', 'kurus'], ['hitam', 'putih'],
  ['siang', 'malam'], ['manis', 'pahit'], ['asin', 'tawar'], ['tajam', 'tumpul'],
  ['mulia', 'hina'], ['sombong', 'rendah hati'], ['pandai', 'bodoh'], ['berani', 'penakut'],
  ['hemat', 'boros'], ['layu', 'segar'], ['pekat', 'jernih'], ['banyak', 'sedikit'],
  ['awal', 'akhir'], ['masuk', 'keluar'], ['naik', 'turun'], ['buka', 'tutup'],
  ['hidup', 'mati'], ['atas', 'bawah'], ['utara', 'selatan'], ['timur', 'barat'],
  ['depan', 'belakang'], ['fajar', 'senja'],
];

/**
 * Pemeriksa murni jawaban antonim: sama arti setelah normalisasi huruf
 * kecil, spasi boleh berbeda ("rendah hati" ≡ "rendahhati").
 * @param {string} jawaban
 * @param {string} antonim
 * @returns {boolean}
 */
export function antonimCocok(jawaban, antonim) {
  const a = norm(jawaban);
  const b = norm(antonim);
  return a === b || a.replace(/\s+/g, '') === b.replace(/\s+/g, '');
}

/** @typedef {{ idx: number, ronde: number, benar: number, salah: number, expiresAt: number }} SesiAntonim */
/** @type {Map<string, SesiAntonim>} */
const sesiAntonim = new Map();

/** @param {number} idx @param {() => number} rand @returns {number} */
function idxAntonimBaru(idx, rand) {
  let baru = Math.max(0, Math.min(ANTONIM_BANK.length - 1, Math.floor(rand() * ANTONIM_BANK.length)));
  if (baru === idx) baru = (idx + 1) % ANTONIM_BANK.length;
  return baru;
}

/** @param {number} ronde @param {string} kata @returns {string} */
function pesanAntonim(ronde, kata) {
  return `⚡ *Antonim Kilat* — Ronde ${ronde}\n◉ Lawan kata dari: *${kata.toUpperCase()}*\n_Balas satu kata lawannya • .antonim skip / .antonim batal_`;
}

/**
 * Mulai sesi tebak antonim kilat untuk chat dengan kata acak.
 * Error bila masih ada sesi aktif.
 * @param {string} chatId
 * @param {{ rand?: () => number, now?: number }} [opts]
 * @returns {{ kata: string, ronde: number, jawaban: string, pesan: string }}
 */
export function antonimMulai(chatId, { rand = Math.random, now = Date.now() } = {}) {
  const aktif = ambilSesi(sesiAntonim, chatId, now);
  if (aktif) throw new Error(`Masih ada antonim berjalan (ronde ${aktif.ronde}). Ketik .antonim batal dulu.`);
  const idx = Math.max(0, Math.min(ANTONIM_BANK.length - 1, Math.floor(rand() * ANTONIM_BANK.length)));
  const state = { idx, ronde: 1, benar: 0, salah: 0, expiresAt: now + GAME4_SESSION_TTL };
  sesiAntonim.set(chatId, state);
  const [kata, antonim] = ANTONIM_BANK[idx];
  return { kata, ronde: 1, jawaban: antonim, pesan: pesanAntonim(1, kata) };
}

/**
 * Jawab antonim aktif; benar → maju ke kata baru, salah → tetap dengan
 * petunjuk. null bila tanpa sesi, { error } bila jawaban kosong.
 * @param {string} chatId
 * @param {string} jawaban
 * @param {{ rand?: () => number }} [opts]
 * @returns {{ benar?: boolean, jawabanBenar?: string, ronde?: number, skor?: { benar: number, salah: number }, berikutnya?: { kata: string, jawaban: string }, petunjuk?: string, pesan?: string, error?: string }|null}
 */
export function antonimJawab(chatId, jawaban, { rand = Math.random } = {}) {
  const state = ambilSesi(sesiAntonim, chatId);
  if (!state) return null;
  const bersih = norm(jawaban);
  if (!bersih) return { error: 'Tulis lawan katanya. Contoh: .antonim kecil' };
  const [kata, antonim] = ANTONIM_BANK[state.idx];
  if (!antonimCocok(bersih, antonim)) {
    state.salah += 1;
    return {
      benar: false, jawabanBenar: antonim, ronde: state.ronde, skor: { benar: state.benar, salah: state.salah },
      petunjuk: `💡 Lawan kata "${kata}" terdiri dari ${antonim.replace(/\s/g, '').length} huruf.`,
      pesan: '❌ Belum tepat. Coba lagi!',
    };
  }
  state.benar += 1;
  state.ronde += 1;
  const idxBaru = idxAntonimBaru(state.idx, rand);
  state.idx = idxBaru;
  const [kataBaru, antonimBaru] = ANTONIM_BANK[idxBaru];
  return {
    benar: true, jawabanBenar: antonim, ronde: state.ronde, skor: { benar: state.benar, salah: state.salah },
    berikutnya: { kata: kataBaru, jawaban: antonimBaru },
    pesan: `🎉 Tepat! "${kata}" ↔ "${antonim}".\n${pesanAntonim(state.ronde, kataBaru)}`,
  };
}

/**
 * Lewati kata aktif: jawaban diungkap lalu lanjut ke kata baru.
 * null bila tanpa sesi.
 * @param {string} chatId
 * @param {{ rand?: () => number }} [opts]
 * @returns {{ dilewati: boolean, jawabanLama: string, ronde: number, kata: string, jawaban: string, pesan: string }|null}
 */
export function antonimSkip(chatId, { rand = Math.random } = {}) {
  const state = ambilSesi(sesiAntonim, chatId);
  if (!state) return null;
  const lama = ANTONIM_BANK[state.idx];
  state.ronde += 1;
  const idxBaru = idxAntonimBaru(state.idx, rand);
  state.idx = idxBaru;
  const [kataBaru, antonimBaru] = ANTONIM_BANK[idxBaru];
  return {
    dilewati: true, jawabanLama: lama[1], ronde: state.ronde, kata: kataBaru, jawaban: antonimBaru,
    pesan: `⏭️ Lawan kata "${lama[0]}" adalah *${lama[1]}*.\n${pesanAntonim(state.ronde, kataBaru)}`,
  };
}

/** Hentikan sesi antonim chat; true bila ada sesi yang dihapus. */
export function antonimBatal(chatId) {
  return sesiAntonim.delete(chatId);
}

// ── #700 Tebak tokoh dunia dari deskripsi ────────────────────────────

/** @type {SoalMcq4[]} */
export const TOKOH_BANK = [
  { tanya: 'Fisikawan yang menggagas teori relativitas dengan rumus terkenal E = mc²', opsi: ['Albert Einstein', 'Isaac Newton', 'Nikola Tesla'], kunci: 0, bahas: 'Albert Einstein, peraih Nobel Fisika 1921.' },
  { tanya: 'Penemu lampu pijar praktis dan fonograf', opsi: ['Alexander Graham Bell', 'Thomas Alva Edison', 'Benjamin Franklin'], kunci: 1, bahas: 'Thomas Alva Edison memegang lebih dari seribu paten.' },
  { tanya: 'Pemimpin anti-apartheid dan presiden pertama Afrika Selatan kulit hitam', opsi: ['Desmond Tutu', 'Mahatma Gandhi', 'Nelson Mandela'], kunci: 2, bahas: 'Nelson Mandela menjalani penjara 27 tahun sebelum dipilih menjadi presiden 1994.' },
  { tanya: 'Penulis seri novel Harry Potter', opsi: ['J.K. Rowling', 'Enid Blyton', 'Suzanne Collins'], kunci: 0, bahas: 'J.K. Rowling menulis Harry Potter pertama di kafe saat menjadi ibu tunggal.' },
  { tanya: 'Presiden Amerika Serikat ke-16 yang menghapus perbudakan', opsi: ['George Washington', 'Abraham Lincoln', 'Thomas Jefferson'], kunci: 1, bahas: 'Abraham Lincoln mengeluarkan Proklamasi Emansipasi 1863.' },
  { tanya: 'Ilmuwan perintis riset radioaktivitas, peraih Nobel bidang fisika dan kimia', opsi: ['Marie Curie', 'Rosalind Franklin', 'Lise Meitner'], kunci: 0, bahas: 'Marie Curie satu-satunya orang peraih Nobel di dua bidang ilmu berbeda pada masanya.' },
  { tanya: 'Ilmuwan yang merumuskan hukum gravitasi dan tiga hukum gerak', opsi: ['Galileo Galilei', 'Isaac Newton', 'Johannes Kepler'], kunci: 1, bahas: 'Isaac Newton menulisnya dalam buku Principia Mathematica.' },
  { tanya: 'Penemu telepon', opsi: ['Alexander Graham Bell', 'Guglielmo Marconi', 'Thomas Edison'], kunci: 0, bahas: 'Alexander Graham Bell mematenkan telepon pada 1876.' },
  { tanya: 'Dua bersaudara pertama penerbang pesawat bermesin', opsi: ['Montgolfier bersaudara', 'Wright bersaudara', 'Lumière bersaudara'], kunci: 1, bahas: 'Orville dan Wilbur Wright terbang perdana di Kitty Hawk, 1903.' },
  { tanya: 'Perumus teori evolusi lewat seleksi alam dalam buku On the Origin of Species', opsi: ['Charles Darwin', 'Gregor Mendel', 'Louis Pasteur'], kunci: 0, bahas: 'Charles Darwin menerbitkan bukunya pada 1859.' },
  { tanya: 'Astronom yang membenarkan heliosentrisme dengan teleskop, dijuluki bapak astronomi modern', opsi: ['Nicolaus Copernicus', 'Edwin Hubble', 'Galileo Galilei'], kunci: 2, bahas: 'Galileo Galilei mengamati bulan-bulan Jupiter dengan teleskop buatannya.' },
  { tanya: 'Perintis penggunaan arus bolak-balik (AC) pada kelistrikan', opsi: ['Thomas Edison', 'Nikola Tesla', 'Michael Faraday'], kunci: 1, bahas: 'Nikola Tesla bersaing dengan Edison pada "perang arus" akhir abad ke-19.' },
  { tanya: 'Dramawan Inggris penulis Hamlet dan Romeo dan Juliet', opsi: ['Charles Dickens', 'Christopher Marlowe', 'William Shakespeare'], kunci: 2, bahas: 'William Shakespeare menulis sekitar 38 drama di era Elizabeth.' },
  { tanya: 'Pemimpin kemerdekaan India dengan prinsip tanpa kekerasan', opsi: ['Jawaharlal Nehru', 'Mahatma Gandhi', 'Nelson Mandela'], kunci: 1, bahas: 'Mahatma Gandhi memperjuangkan kemerdekaan lewat aksi sipil damai.' },
  { tanya: 'Pemimpin hak sipil Amerika yang berpidato "I Have a Dream"', opsi: ['Martin Luther King Jr.', 'Malcolm X', 'Rosa Parks'], kunci: 0, bahas: 'Martin Luther King Jr. berpidato di Lincoln Memorial, 1963, dan meraih Nobel Perdamaian.' },
  { tanya: 'Perintis keperawatan modern yang dikenal sebagai "Wanita Bawa Lentera"', opsi: ['Marie Curie', 'Florence Nightingale', 'Mother Teresa'], kunci: 1, bahas: 'Florence Nightingale merawat prajurit malam hari membawa lentera di Perang Krimea.' },
  { tanya: 'Pelayar Eropa yang armadanya tiba di Amerika tahun 1492', opsi: ['Ferdinand Magellan', 'Amerigo Vespucci', 'Christopher Columbus'], kunci: 2, bahas: 'Christopher Columbus berlayar atas nama kerajaan Spanyol.' },
  { tanya: 'Seniman Renaissance pelukis Mona Lisa yang juga merancang mesin terbang', opsi: ['Michelangelo', 'Leonardo da Vinci', 'Raphael'], kunci: 1, bahas: 'Leonardo da Vinci polimat: pelukis, pematung, insinyur, dan anatom.' },
  { tanya: 'Ilmuwan mikrobiologi perintis pasteurisasi dan vaksin rabies', opsi: ['Robert Koch', 'Edward Jenner', 'Louis Pasteur'], kunci: 2, bahas: 'Louis Pasteur membuktikan teori kuman penyakit.' },
  { tanya: 'Astronaut pertama yang menginjak permukaan bulan', opsi: ['Buzz Aldrin', 'Yuri Gagarin', 'Neil Armstrong'], kunci: 2, bahas: 'Neil Armstrong berjalan di bulan pada misi Apollo 11, 1969.' },
  { tanya: 'Tabib dan filsuf Muslim penulis kitab kedokteran Al-Qanun fi at-Tibb', opsi: ['Al-Khawarizmi', 'Ibnu Sina', 'Al-Farabi'], kunci: 1, bahas: 'Ibnu Sina (Avicenna) jadi rujukan kedokteran Eropa berabad-abad.' },
  { tanya: 'Komponis Jerman yang tetap berkarya simfoni meski hilang pendengaran', opsi: ['Wolfgang Amadeus Mozart', 'Johann Sebastian Bach', 'Ludwig van Beethoven'], kunci: 2, bahas: 'Ludwig van Beethoven menggubah Simfoni ke-9 saat nyaris tuli total.' },
  { tanya: 'Peraih Nobel Perdamaian yang mengabdi bagi kaum miskin di Kolkata', opsi: ['Princess Diana', 'Mother Teresa', 'Florence Nightingale'], kunci: 1, bahas: 'Mother Teresa mendirikan Misionaris Kemurahan di India.' },
];

const tokohEngine = buatKuisMcq({ judul: 'Tebak Tokoh Dunia', perintah: '.tebaktokoh', emoji: '🌍', bank: TOKOH_BANK });

/** Mulai ronde tebak tokoh dunia untuk chat; Error bila masih ada ronde aktif. */
export const tokohMulai = tokohEngine.mulai;

/** Jawab soal tokoh dunia aktif (A-C / 1-3 / teks opsi); null bila tanpa sesi, { error } bila pilihan tak dikenal. */
export const tokohJawab = tokohEngine.jawab;

/** Hentikan ronde tebak tokoh dunia chat; true bila ada ronde yang dihapus. */
export const tokohBatal = tokohEngine.batal;

/** Format soal tebak tokoh dunia untuk balasan chat. */
export const formatTokohSoal = tokohEngine.formatSoal;
