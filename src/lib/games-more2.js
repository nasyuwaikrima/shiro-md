// Paket game & hiburan kedua tanpa jaringan: tebak lagu daerah, scattergories,
// bingo grup, melengkapi pantun, gambar terpixelasi (sharp), dan hitung mundur
// acara. Sesi per chat in-memory Map mengikuti pola games-more.js. Dipakai
// command .lagu/.scatter/.bingo/.terkap/.pixel/.countdown.

import sharp from 'sharp';

/** Nyawa awal ronde tebak lagu. */
export const LAGU_NYAWA = 3;

/** Jumlah kategori yang dimainkan per sesi scattergories. */
export const SCATTER_JUMLAH_KATEGORI = 5;

/** Skor satu jawaban scattergories yang lolos cek. */
export const SCATTER_SKOR = 10;

/** Batas bawah dan atas angka pada kartu bingo. */
export const BINGO_ANGKA_MIN = 1;
export const BINGO_ANGKA_MAKS = 75;

/** Batas pemain bingo per grup (nomor pemain 1..BINGO_PEMAIN_MAKS). */
export const BINGO_PEMAIN_MAKS = 10;

/** Skema rima pantun tebak-lanjut: keempat baris berima sama. */
export const PANTUN_RIMA = 'a-a-a-a';

/** Kesempatan menebak bait keempat sebelum jawaban dibuka. */
export const PANTUN_KESEMPATAN = 2;

/** Rentang level pikselasi (ukuran blok piksel) dan nilai bawaannya. */
export const PIXEL_LEVEL_MIN = 8;
export const PIXEL_LEVEL_MAX = 64;
export const PIXEL_LEVEL_BAWAAN = 24;

/** Batas hitung mundur aktif per chat. */
export const COUNTDOWN_MAKS = 5;

/** @typedef {{ judul: string, daerah: string, petunjuk: [string, string, string] }} LaguDaerah */

/**
 * Bank lagu daerah Indonesia; atribusi daerah mengikuti sumber umum buku
 * sekolah. Petunjuk memakai daerah, tema, lalu judul + makna — bukan
 * potongan lirik, agar aman hak cipta.
 * @type {LaguDaerah[]}
 */
export const LAGU_BANK = [
  {
    judul: 'Suwe Ora Jamu', daerah: 'Jawa Timur',
    petunjuk: [
      'Lagu daerah Jawa Timur.',
      'Tentang kerinduan kepada kekasih yang jauh, diibaratkan sudah lama tidak minum jamu.',
      'Judulnya "Suwe Ora Jamu" — artinya sudah lama tidak minum jamu.',
    ],
  },
  {
    judul: 'Lir-Ilir', daerah: 'Jawa Tengah',
    petunjuk: [
      'Lagu daerah Jawa Tengah.',
      'Tembang dolanan warisan Sunan Kalijaga berisi ajakan kerja bakti dan mengaji.',
      'Judulnya "Lir-Ilir" — menirukan bunyi puteran daun lontar saat dolanan.',
    ],
  },
  {
    judul: 'Cublak-Cublak Suweng', daerah: 'Jawa Tengah',
    petunjuk: [
      'Lagu daerah Jawa Tengah.',
      'Dinyanyikan saat permainan anak telungkup: satu anak bersembunyi, yang lain mencari.',
      'Judulnya "Cublak-Cublak Suweng" — suweng berarti gelang kaki ayam.',
    ],
  },
  {
    judul: 'Gundhul Pacul', daerah: 'Jawa Tengah',
    petunjuk: [
      'Lagu daerah Jawa Tengah.',
      'Filosofinya tentang pemimpin: kepala (pucuk) menjadi tuntunan, sedangkan pacul lambat laun menipis.',
      'Judulnya "Gundhul Pacul" — artinya kepala botak dan pacul (cangkul kecil).',
    ],
  },
  {
    judul: 'Sluku-Sluku Bathok', daerah: 'Jawa Tengah',
    petunjuk: [
      'Lagu daerah Jawa Tengah.',
      'Dolanan anak sambil menunggangi kuda tongkangan, ditutup doa keselamatan.',
      'Judulnya "Sluku-Sluku Bathok" — bathok berarti tempat makan ternak dari batok kelapa.',
    ],
  },
  {
    judul: 'Bubuy Bulan', daerah: 'Jawa Barat',
    petunjuk: [
      'Lagu daerah Jawa Barat (Sunda).',
      'Ajakan kepada bulan agar turun menemani, karena kekasih tak kunjung pulang.',
      'Judulnya "Bubuy Bulan" — artinya terbitlah, wahai bulan.',
    ],
  },
  {
    judul: 'Manuk Dadali', daerah: 'Jawa Barat',
    petunjuk: [
      'Lagu daerah Jawa Barat (Sunda).',
      'Kebanggaan pada elang Jawa sebagai lambang keperkasaan dan jiwa pemersatu.',
      'Judulnya "Manuk Dadali" — artinya burung yang agung.',
    ],
  },
  {
    judul: 'Es Lilin', daerah: 'Jawa Barat',
    petunjuk: [
      'Lagu daerah Jawa Barat (Sunda).',
      'Es lilin yang cepat meleleh dipakai melukiskan hati yang tersayang.',
      'Judulnya "Es Lilin" — permen es batang yang meleleh di lidah.',
    ],
  },
  {
    judul: 'Ampar-Ampar Pisang', daerah: 'Kalimantan Selatan',
    petunjuk: [
      'Lagu daerah Kalimantan Selatan (Bahasa Banjar).',
      'Tentang menjemur pisang; duka dan air mata ditanggung sendiri.',
      'Judulnya "Ampar-Ampar Pisang" — ampar berarti menyebarkan atau menjemur.',
    ],
  },
  {
    judul: 'Yamko Rambe Yamko', daerah: 'Papua',
    petunjuk: [
      'Lagu daerah Papua.',
      'Lagu pesta-perang khas pedalaman Papua yang mengajak berani dan bersatu.',
      'Judulnya "Yamko Rambe Yamko" — tiga kata dari bahasa asli pedalaman Papua.',
    ],
  },
  {
    judul: 'Apuse', daerah: 'Papua',
    petunjuk: [
      'Lagu daerah Papua.',
      'Ucapan pamit seorang anak yang merantau kepada orang tuanya.',
      'Judulnya "Apuse" — artinya selamat jalan (pamit).',
    ],
  },
  {
    judul: 'Rasa Sayange', daerah: 'Maluku',
    petunjuk: [
      'Lagu daerah Maluku.',
      'Salam kehangatan dan kasih sayang yang kini menjadi identitas budaya Maluku.',
      'Judulnya "Rasa Sayange" — ungkapan sayang yang diulang di tiap bait.',
    ],
  },
  {
    judul: 'Ambon Manise', daerah: 'Maluku',
    petunjuk: [
      'Lagu daerah Maluku.',
      'Mengagumi keindahan dan kehangatan kota Ambon serta penduduknya.',
      'Judulnya "Ambon Manise" — artinya Ambon yang manis.',
    ],
  },
  {
    judul: 'Jali-Jali', daerah: 'Jakarta',
    petunjuk: [
      'Lagu daerah Jakarta (Betawi).',
      'Kisah menanam padi jali yang berduri, diselangi sindiran untuk kekasih yang berubah hati.',
      'Judulnya "Jali-Jali" — jali adalah sejenis padi berduri.',
    ],
  },
  {
    judul: 'Kicir-Kicir', daerah: 'Jakarta',
    petunjuk: [
      'Lagu daerah Jakarta (Betawi).',
      'Candaan khas Betawi tentang aneka warna perangai manusia.',
      'Judulnya "Kicir-Kicir" — menirukan bunyi kicau yang riang.',
    ],
  },
  {
    judul: 'Soleram', daerah: 'Riau',
    petunjuk: [
      'Lagu daerah Riau (Melayu).',
      'Nina bobo: pengantar tidur anak sekaligus nasihat untuk yang kecil.',
      'Judulnya "Soleram" — nama lagu Melayu yang dinyanyikan sambil mendodoikan anak.',
    ],
  },
  {
    judul: 'Padang Bulan', daerah: 'Sumatera Utara',
    petunjuk: [
      'Lagu daerah Sumatera Utara.',
      'Kerinduan yang tak terbendung, dititipkan pada malam bulan terang di padang.',
      'Judulnya "Padang Bulan" — padang atau ladang di bawah cahaya bulan.',
    ],
  },
  {
    judul: 'Ayam Den Lapeh', daerah: 'Sumatera Barat',
    petunjuk: [
      'Lagu daerah Sumatera Barat (Minangkabau).',
      'Sikap melapangkan dada: ayam ternak hilang pun dianggap biasa, pantang berkecil hati.',
      'Judulnya "Ayam Den Lapeh" — artinya ayam, biarlah lepas.',
    ],
  },
  {
    judul: 'Anak Gajah', daerah: 'Sumatera Utara',
    petunjuk: [
      'Lagu daerah Sumatera Utara (Batak).',
      'Lagu anak tentang si anak gajah yang dicari-cari oleh ibunya.',
      'Judulnya "Anak Gajah" — persis nama hewannya.',
    ],
  },
  {
    judul: 'Rek Ayo Rek', daerah: 'Jawa Timur',
    petunjuk: [
      'Lagu daerah Jawa Timur, melekat sebagai lagu wajib kota Surabaya.',
      'Ajakan warga bersatu, bekerja sama, dan semangat membantu sesama.',
      'Judulnya "Rek Ayo Rek" — artinya ayo, saudara-saudara.',
    ],
  },
];

/** @type {string[]} */
export const SCATTER_KATEGORI = [
  'buah', 'hewan', 'kota', 'makanan', 'nama orang', 'benda',
  'pekerjaan', 'tanaman', 'alat musik', 'negara', 'jajanan', 'film',
];

/**
 * Bank pantun tebak-lanjut: tiga baris awal diberikan, baris keempat menjadi
 * jawaban. Keempat baris berima sama (a-a-a-a).
 * @type {PantunTeka[]}
 */
export const PANTUN_BANK = [
  {
    bait: ['Burung camar terbang melayang', 'Awan putih menutup siang', 'Nelayan pulang membawa terang'],
    jawaban: 'Sampai rumah tak ada yang hilang',
  },
  {
    bait: ['Bulan purnama berseri', 'Angin malam menari', 'Perkampungan nyaris sepi'],
    jawaban: 'Tidur nyenyak seluruh negeri',
  },
  {
    bait: ['Menumpang sampan ke seberangan', 'Air beriak membasah tepian', 'Tepi pantai tertata taman'],
    jawaban: 'Pulangnya membawa harapan',
  },
  {
    bait: ['Pagi-pagi pergi ke pasar', 'Gerobak sayur mulai beredar', 'Kicau burung dari dalam sangkar'],
    jawaban: 'Uang belanja pun habis keluar',
  },
  {
    bait: ['Lampu minyak mulai padam', 'Cahaya redup mulai uram', 'Desa pun makin tenteram'],
    jawaban: 'Warga tidur lelap sepanjang malam',
  },
  {
    bait: ['Ke kebun mencari jamur', 'Sesudah menunaikan sahur', 'Ayah sibuk bercukur'],
    jawaban: 'Hidup rukun saling akur',
  },
  {
    bait: ['Warga berkumpul di satu tempat', 'Menghadap ketua dengan semangat', 'Tidak menunda pekerjaan lewat tenggat'],
    jawaban: 'Saling membantu seperti benang tekat',
  },
  {
    bait: ['Kampungku dekat rawa paya', 'Penduduknya hidup makmur kaya', 'Gotong royong demi jaya'],
    jawaban: 'Saling bantu menjadi budaya',
  },
  {
    bait: ['Berlibur ke pulau Bali', 'Air jernih mengalir di kali', 'Pemandangannya elok sekali'],
    jawaban: 'Sampai jumpa lagi, pulau Bali',
  },
  {
    bait: ['Duduk termenung sendu', 'Hati hampa dan bisu', 'Percayalah, Bunda tahu'],
    jawaban: 'Sedihmu perlahan berlalu',
  },
  {
    bait: ['Mendaki menuju puncak', 'Melalui jalan setapak', 'Pemandangan dari jauh tampak'],
    jawaban: 'Rindu pulang makin memuncak',
  },
  {
    bait: ['Liburan disusun rencana', 'Anak-anak naik wahana', 'Riuh tawa jadi bahana'],
    jawaban: 'Bahagia tak selalu butuh dana',
  },
];

/**
 * @typedef {Object} LaguSesi
 * @property {string} jawaban
 * @property {string} daerah
 * @property {[string, string, string]} petunjuk
 * @property {number} nyawa
 * @property {number} petunjukKe
 */

/**
 * @typedef {Object} ScatterSesi
 * @property {string} huruf
 * @property {string[]} kategori
 * @property {(string | null)[]} terjawab
 * @property {string[]} terpakai
 */

/** @typedef {{ kategori: string, jawaban: string, valid: boolean, alasan?: 'kosong' | 'sudah dijawab' | 'awal' | 'duplikat' }} ScatterHasilItem */

/** @typedef {{ nomor: number, kartu: number[], centang: boolean[] }} BingoPemain */

/**
 * @typedef {Object} BingoSesi
 * @property {3|4|5} ukuran
 * @property {BingoPemain[]} pemain
 * @property {() => number} rand
 */

/** @typedef {{ jenis: 'baris' | 'kolom' | 'diagonal', posisi: number[] }} GarisBingo */

/** @typedef {{ bait: [string, string, string], jawaban: string }} PantunTeka */

/** @typedef {{ bait: [string, string, string], rima: string }} PantunTampil */

/**
 * @typedef {Object} PantunSesi
 * @property {number} idx
 * @property {number} salah
 * @property {() => number} rand
 */

/** @typedef {{ nama: string, tanggal: string, jam: string, targetMs: number }} CountdownEvent */

/** @typedef {{ nama: string, tanggal: string, jam: string, sisaMs: number, teks: string, status: 'aktif' | 'selesai' }} CountdownSnapshot */

/** @type {Map<string, LaguSesi>} */
const laguRonde = new Map();
/** @type {Map<string, ScatterSesi>} */
const scatterRonde = new Map();
/** @type {Map<string, BingoSesi>} */
const bingoRonde = new Map();
/** @type {Map<string, PantunSesi>} */
const pantunRonde = new Map();
/** @type {Map<string, number>} */
const pantunPoin = new Map();
/** @type {Map<string, CountdownEvent[]>} */
const countdownDaftar = new Map();

const HURUF = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

/**
 * @param {() => number} rand
 * @param {number} panjang
 */
function acakIndeks(rand, panjang) {
  return Math.max(0, Math.min(panjang - 1, Math.floor(rand() * panjang)));
}

/**
 * Huruf kecil + lipat diakritik, untuk perbandingan jawaban.
 * @param {unknown} teks
 * @returns {string}
 */
function lipatTeks(teks) {
  return String(teks ?? '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

/**
 * Kunci jawaban tanpa spasi/tanda baca (judul lagu, scattergories).
 * @param {unknown} teks
 * @returns {string}
 */
function kunciJawaban(teks) {
  return lipatTeks(teks).replace(/[^a-z0-9]/g, '');
}

/**
 * Kunci kalimat pantun: tanda baca diganti spasi agar hanya kata yang dibandingkan.
 * @param {unknown} teks
 * @returns {string}
 */
function kunciKalimat(teks) {
  return lipatTeks(teks).replace(/[^\p{L}\p{N} ]/gu, ' ').replace(/\s+/g, ' ').trim();
}

/**
 * Acak Fisher-Yates dengan rand terinjeksi.
 * @template T
 * @param {T[]} list
 * @param {() => number} rand
 * @returns {T[]}
 */
function acakUrutan(list, rand) {
  const hasil = [...list];
  for (let i = 0; i < hasil.length - 1; i++) {
    const j = i + acakIndeks(rand, hasil.length - i);
    [hasil[i], hasil[j]] = [hasil[j], hasil[i]];
  }
  return hasil;
}

// ==================== TEBAK LAGU DAERAH ====================

/**
 * Ronde tebak lagu baru untuk chat; satu ronde aktif per chat.
 * @param {string} chatId
 * @param {{ rand?: () => number }} [opts] rand bisa diinjeksi untuk test.
 * @returns {{ petunjuk: string, petunjukKe: number, totalPetunjuk: number, nyawa: number }}
 */
export function laguMulai(chatId, { rand = Math.random } = {}) {
  if (laguRonde.has(chatId)) {
    throw new Error('Masih ada ronde tebak lagu aktif. Selesaikan atau hentikan dengan .lagu batal.');
  }
  const lagu = LAGU_BANK[acakIndeks(rand, LAGU_BANK.length)];
  /** @type {LaguSesi} */
  const sesi = {
    jawaban: lagu.judul,
    daerah: lagu.daerah,
    petunjuk: [...lagu.petunjuk],
    nyawa: LAGU_NYAWA,
    petunjukKe: 1,
  };
  laguRonde.set(chatId, sesi);
  return { petunjuk: sesi.petunjuk[0], petunjukKe: 1, totalPetunjuk: sesi.petunjuk.length, nyawa: sesi.nyawa };
}

/**
 * Ronde tebak lagu aktif untuk chat (null bila tidak ada). jawaban = judul lagu.
 * @param {string} chatId
 * @returns {LaguSesi | null}
 */
export function laguAktif(chatId) {
  const sesi = laguRonde.get(chatId);
  if (!sesi) return null;
  return { jawaban: sesi.jawaban, daerah: sesi.daerah, petunjuk: [...sesi.petunjuk], nyawa: sesi.nyawa, petunjukKe: sesi.petunjukKe };
}

/**
 * Jawab ronde tebak lagu; jawaban diterima case-insensitive dan dilipat
 * diakritiknya. Salah mengurangi nyawa dan membuka petunjuk berikutnya.
 * @param {string} chatId
 * @param {string} teks
 * @returns {{ benar: boolean, selesai: boolean, petunjukKe: number, nyawa?: number, petunjuk?: string, judul?: string, daerah?: string }}
 */
export function laguJawab(chatId, teks) {
  const sesi = laguRonde.get(chatId);
  if (!sesi) throw new Error('Tidak ada ronde tebak lagu aktif. Mulai dengan .lagu.');
  const tebak = kunciJawaban(teks);
  if (!tebak) throw new Error('Tuliskan judul lagu yang ditebak.');
  if (tebak === kunciJawaban(sesi.jawaban)) {
    laguRonde.delete(chatId);
    return { benar: true, selesai: true, petunjukKe: sesi.petunjukKe, judul: sesi.jawaban, daerah: sesi.daerah };
  }
  sesi.nyawa -= 1;
  if (sesi.nyawa <= 0) {
    laguRonde.delete(chatId);
    return { benar: false, selesai: true, petunjukKe: sesi.petunjukKe, nyawa: 0, judul: sesi.jawaban, daerah: sesi.daerah };
  }
  if (sesi.petunjukKe < sesi.petunjuk.length) sesi.petunjukKe += 1;
  return {
    benar: false,
    selesai: false,
    nyawa: sesi.nyawa,
    petunjukKe: sesi.petunjukKe,
    petunjuk: sesi.petunjuk[sesi.petunjukKe - 1],
  };
}

/**
 * Batalkan ronde tebak lagu dan buka jawabannya (null bila tak ada ronde).
 * @param {string} chatId
 * @returns {{ batal: boolean, judul: string, daerah: string } | null}
 */
export function laguBatal(chatId) {
  const sesi = laguRonde.get(chatId);
  if (!sesi) return null;
  laguRonde.delete(chatId);
  return { batal: true, judul: sesi.jawaban, daerah: sesi.daerah };
}

// ==================== SCATTERGORIES ====================

/**
 * Sesi scattergories baru: satu huruf (acak A-Z atau ditentukan) dan 5
 * kategori teracak dari bank.
 * @param {string} chatId
 * @param {{ huruf?: string, rand?: () => number }} [opts]
 * @returns {{ huruf: string, kategori: string[] }}
 */
export function scatterMulai(chatId, { huruf = '', rand = Math.random } = {}) {
  if (scatterRonde.has(chatId)) {
    throw new Error('Masih ada sesi Scattergories aktif. Kirim jawaban dengan .scatter jawab.');
  }
  const pilihan = String(huruf ?? '').trim().toUpperCase();
  const dipilih = pilihan === '' ? HURUF[acakIndeks(rand, HURUF.length)] : pilihan;
  if (!dipilih || !/^[A-Z]$/.test(dipilih)) throw new Error('Huruf harus satu huruf A-Z.');
  const kategori = acakUrutan(SCATTER_KATEGORI, rand).slice(0, SCATTER_JUMLAH_KATEGORI);
  /** @type {ScatterSesi} */
  const sesi = { huruf: dipilih, kategori, terjawab: kategori.map(() => null), terpakai: [] };
  scatterRonde.set(chatId, sesi);
  return { huruf: sesi.huruf, kategori: [...sesi.kategori] };
}

/**
 * Nilai jawaban scattergories per kategori (urutan sama dengan kategori mulai):
 * harus diawali huruf sesi, belum terisi, dan belum pernah dipakai kategori lain.
 * Jawaban valid bernilai SCATTER_SKOR. Semua kategori terisi → sesi selesai.
 * @param {string} chatId
 * @param {string[]} jawaban
 * @returns {{ hasil: ScatterHasilItem[], skor: number, selesai: boolean }}
 */
export function scatterJawab(chatId, jawaban) {
  const sesi = scatterRonde.get(chatId);
  if (!sesi) throw new Error('Tidak ada sesi Scattergories aktif. Mulai dengan .scatter.');
  if (!Array.isArray(jawaban)) throw new Error('Kirim jawaban sebagai daftar sesuai urutan kategori.');
  const awal = sesi.huruf.toLowerCase();
  /** @type {ScatterHasilItem[]} */
  const hasil = [];
  jawaban.slice(0, sesi.kategori.length).forEach((teks, i) => {
    const kategori = sesi.kategori[i];
    const bersih = kunciJawaban(teks);
    if (sesi.terjawab[i]) {
      hasil.push({ kategori, jawaban: String(teks ?? ''), valid: false, alasan: 'sudah dijawab' });
      return;
    }
    if (!bersih) {
      hasil.push({ kategori, jawaban: String(teks ?? ''), valid: false, alasan: 'kosong' });
      return;
    }
    if (bersih[0] !== awal) {
      hasil.push({ kategori, jawaban: String(teks ?? ''), valid: false, alasan: 'awal' });
      return;
    }
    if (sesi.terpakai.includes(bersih)) {
      hasil.push({ kategori, jawaban: String(teks ?? ''), valid: false, alasan: 'duplikat' });
      return;
    }
    const disimpan = String(teks ?? '').trim();
    sesi.terjawab[i] = disimpan;
    sesi.terpakai.push(bersih);
    hasil.push({ kategori, jawaban: disimpan, valid: true });
  });
  const selesai = sesi.terjawab.every((t) => t !== null);
  const skor = sesi.terpakai.length * SCATTER_SKOR;
  if (selesai) scatterRonde.delete(chatId);
  return { hasil, skor, selesai };
}

/**
 * Ringkasan sesi scattergories chat: huruf, kategori, isi jawaban, dan skor.
 * @param {string} chatId
 * @returns {string}
 */
export function scatterStatus(chatId) {
  const sesi = scatterRonde.get(chatId);
  if (!sesi) return 'Tidak ada sesi Scattergories aktif. Mulai dengan .scatter.';
  const baris = sesi.kategori.map((k, i) => `${i + 1}. ${k}: ${sesi.terjawab[i] ?? '(belum)'}`);
  return `🎲 *Scattergories* — huruf ${sesi.huruf} | skor ${sesi.terpakai.length * SCATTER_SKOR}\n${baris.join('\n')}`;
}

// ==================== BINGO GRUP ====================

/**
 * Kartu bingo: angka unik 1-75 sebanyak ukuran², tersusun naik per baris.
 * @param {3|4|5} ukuran
 * @param {() => number} rand
 * @returns {number[]}
 */
function buatKartuBingo(ukuran, rand) {
  const pool = [];
  for (let n = BINGO_ANGKA_MIN; n <= BINGO_ANGKA_MAKS; n++) pool.push(n);
  for (let i = 0; i < pool.length - 1; i++) {
    const j = i + acakIndeks(rand, pool.length - i);
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, ukuran * ukuran).sort((a, b) => a - b);
}

/**
 * Ambil pemain berdasar nomor; nomor baru otomatis bergabung dengan kartu sendiri.
 * @param {BingoSesi} sesi
 * @param {number} nomor
 * @returns {BingoPemain}
 */
function gabungPemainBingo(sesi, nomor) {
  if (!Number.isInteger(nomor) || nomor < 1 || nomor > BINGO_PEMAIN_MAKS) {
    throw new Error(`Nomor pemain harus 1-${BINGO_PEMAIN_MAKS}.`);
  }
  let pemain = sesi.pemain.find((p) => p.nomor === nomor);
  if (!pemain) {
    const kartu = buatKartuBingo(sesi.ukuran, sesi.rand);
    pemain = { nomor, kartu, centang: kartu.map(() => false) };
    sesi.pemain.push(pemain);
  }
  return pemain;
}

/**
 * @param {BingoPemain[]} pemain
 * @returns {BingoPemain[]}
 */
function salinPemain(pemain) {
  return pemain.map((p) => ({ nomor: p.nomor, kartu: [...p.kartu], centang: [...p.centang] }));
}

/**
 * @param {string} chatId
 * @returns {BingoSesi}
 */
function wajibSesiBingo(chatId) {
  const sesi = bingoRonde.get(chatId);
  if (!sesi) throw new Error('Tidak ada permainan bingo aktif. Mulai dengan .bingo <ukuran>.');
  return sesi;
}

/**
 * Permainan bingo baru untuk chat. Pemain bisa didaftarkan lewat opts.pemain
 * atau bergabung otomatis saat pertama kali centang/cek/kartu.
 * @param {string} chatId
 * @param {{ ukuran?: 3|4|5, pemain?: number[], rand?: () => number }} [opts]
 * @returns {{ ukuran: 3|4|5, pemain: BingoPemain[] }}
 */
export function bingoMulai(chatId, { ukuran = 3, pemain = [], rand = Math.random } = {}) {
  const grid = Number(ukuran);
  if (grid !== 3 && grid !== 4 && grid !== 5) {
    throw new Error('Ukuran grid bingo harus 3, 4, atau 5.');
  }
  if (bingoRonde.has(chatId)) {
    throw new Error('Masih ada permainan bingo aktif. Selesaikan dengan .bingo cek.');
  }
  const daftarNomor = Array.isArray(pemain) ? pemain.map(Number) : [];
  if (daftarNomor.some((n) => !Number.isInteger(n) || n < 1 || n > BINGO_PEMAIN_MAKS)) {
    throw new Error(`Nomor pemain harus 1-${BINGO_PEMAIN_MAKS}.`);
  }
  if (new Set(daftarNomor).size !== daftarNomor.length) {
    throw new Error('Ada nomor pemain yang terdaftar lebih dari sekali.');
  }
  /** @type {BingoSesi} */
  const sesi = { ukuran: /** @type {3|4|5} */ (grid), pemain: [], rand };
  for (const n of daftarNomor) gabungPemainBingo(sesi, n);
  bingoRonde.set(chatId, sesi);
  return { ukuran: sesi.ukuran, pemain: salinPemain(sesi.pemain) };
}

/**
 * Tandai satu angka pada kartu pemain (angka divalidasi 1-75; angka yang tak
 * ada di kartu tetap sah, hanya tidak tercentang).
 * @param {string} chatId
 * @param {number} nomor
 * @param {number} angka
 * @returns {{ nomor: number, angka: number, ketemu: boolean }}
 */
export function bingoCentang(chatId, nomor, angka) {
  const sesi = wajibSesiBingo(chatId);
  const n = Number(angka);
  if (!Number.isInteger(n) || n < BINGO_ANGKA_MIN || n > BINGO_ANGKA_MAKS) {
    throw new Error(`Angka harus bilangan ${BINGO_ANGKA_MIN}-${BINGO_ANGKA_MAKS}.`);
  }
  const pemain = gabungPemainBingo(sesi, nomor);
  const idx = pemain.kartu.indexOf(n);
  const ketemu = idx >= 0;
  if (ketemu) pemain.centang[idx] = true;
  return { nomor: pemain.nomor, angka: n, ketemu };
}

/**
 * Kumpulkan semua baris/kolom/diagonal yang tercentang penuh.
 * @param {BingoPemain} pemain
 * @param {3|4|5} ukuran
 * @returns {GarisBingo[]}
 */
function cariGarisBingo(pemain, ukuran) {
  /** @type {GarisBingo[]} */
  const garis = [];
  for (let r = 0; r < ukuran; r++) {
    const posisi = [];
    for (let c = 0; c < ukuran; c++) posisi.push(r * ukuran + c);
    if (posisi.every((i) => pemain.centang[i])) garis.push({ jenis: 'baris', posisi });
  }
  for (let c = 0; c < ukuran; c++) {
    const posisi = [];
    for (let r = 0; r < ukuran; r++) posisi.push(r * ukuran + c);
    if (posisi.every((i) => pemain.centang[i])) garis.push({ jenis: 'kolom', posisi });
  }
  /** @type {number[]} */
  const diag1 = [];
  /** @type {number[]} */
  const diag2 = [];
  for (let i = 0; i < ukuran; i++) {
    diag1.push(i * ukuran + i);
    diag2.push(i * ukuran + (ukuran - 1 - i));
  }
  if (diag1.every((i) => pemain.centang[i])) garis.push({ jenis: 'diagonal', posisi: diag1 });
  if (diag2.every((i) => pemain.centang[i])) garis.push({ jenis: 'diagonal', posisi: diag2 });
  return garis;
}

/**
 * Cek BINGO pemain: ada baris/kolom/diagonal penuh → menang dan sesi selesai
 * (dihapus). posisi adalah indeks sel pada grid baris-per-baris (0-based).
 * @param {string} chatId
 * @param {number} nomor
 * @returns {{ nomor: number, bingo: boolean, garis: GarisBingo[] }}
 */
export function bingoCek(chatId, nomor) {
  const sesi = wajibSesiBingo(chatId);
  const pemain = gabungPemainBingo(sesi, nomor);
  const garis = cariGarisBingo(pemain, sesi.ukuran);
  if (garis.length > 0) bingoRonde.delete(chatId);
  return { nomor: pemain.nomor, bingo: garis.length > 0, garis };
}

/**
 * @param {number} n
 * @returns {string}
 */
function pad2(n) {
  return String(n).padStart(2, ' ');
}

/**
 * Render kartu bingo pemain sebagai teks: (xx) tercentang, [xx] belum.
 * @param {string} chatId
 * @param {number} nomor
 * @returns {string}
 */
export function bingoKartu(chatId, nomor) {
  const sesi = wajibSesiBingo(chatId);
  const pemain = gabungPemainBingo(sesi, nomor);
  const baris = [];
  for (let r = 0; r < sesi.ukuran; r++) {
    const sel = [];
    for (let c = 0; c < sesi.ukuran; c++) {
      const idx = r * sesi.ukuran + c;
      sel.push(pemain.centang[idx] ? `(${pad2(pemain.kartu[idx])})` : `[${pad2(pemain.kartu[idx])}]`);
    }
    baris.push(sel.join(' '));
  }
  return `🎮 *Bingo P${pemain.nomor}* (${sesi.ukuran}×${sesi.ukuran})\n${baris.join('\n')}`;
}

// ==================== TEBAK PANTUN (LANJUTKAN) ====================

/**
 * @param {number} idx
 * @returns {PantunTampil}
 */
function tampilPantun(idx) {
  const soal = PANTUN_BANK[idx];
  if (!soal) throw new Error('Bank pantun kosong.');
  return { bait: [...soal.bait], rima: PANTUN_RIMA };
}

/**
 * Pindah ke pantun berikutnya dan reset hitungan salah; pantun sama
 * dihindari bila bank punya lebih dari satu soal.
 * @param {PantunSesi} sesi
 */
function lanjutPantun(sesi) {
  let next = acakIndeks(sesi.rand, PANTUN_BANK.length);
  if (PANTUN_BANK.length > 1 && next === sesi.idx) next = (sesi.idx + 1) % PANTUN_BANK.length;
  sesi.idx = next;
  sesi.salah = 0;
}

/**
 * Ronde tebak-lanjut pantun baru: 3 baris pertama ditampilkan, pemain
 * melengkapi baris keempat yang berima a-a-a-a. Satu ronde aktif per chat.
 * @param {string} chatId
 * @param {{ rand?: () => number }} [opts]
 * @returns {PantunTampil}
 */
export function pantunLanjut(chatId, { rand = Math.random } = {}) {
  if (pantunRonde.has(chatId)) {
    throw new Error('Masih ada pantun yang belum dilengkapi. Kirim bait keempatnya dengan .terkap <bait>.');
  }
  /** @type {PantunSesi} */
  const sesi = { idx: acakIndeks(rand, PANTUN_BANK.length), salah: 0, rand };
  pantunRonde.set(chatId, sesi);
  return tampilPantun(sesi.idx);
}

/**
 * Cek bait keempat pantun (case-insensitive, tanda baca diabaikan). Benar →
 * skor naik dan pantun baru dimuat; salah 2x → jawaban dibuka lalu lanjut
 * ke pantun baru.
 * @param {string} chatId
 * @param {string} teks
 * @returns {{ benar: boolean, skor?: number, pantunBaru?: PantunTampil, percobaan?: number, sisa?: number, jawaban?: string }}
 */
export function pantunCek(chatId, teks) {
  const sesi = pantunRonde.get(chatId);
  if (!sesi) throw new Error('Tidak ada pantun yang ditebak. Mulai dengan .terkap.');
  const soal = PANTUN_BANK[sesi.idx];
  if (!soal) throw new Error('Bank pantun kosong.');
  const tebak = kunciKalimat(teks);
  if (!tebak) throw new Error('Tuliskan bait keempat pantunnya.');
  if (tebak === kunciKalimat(soal.jawaban)) {
    const skor = (pantunPoin.get(chatId) ?? 0) + 1;
    pantunPoin.set(chatId, skor);
    lanjutPantun(sesi);
    return { benar: true, skor, pantunBaru: tampilPantun(sesi.idx) };
  }
  sesi.salah += 1;
  if (sesi.salah >= PANTUN_KESEMPATAN) {
    const jawaban = soal.jawaban;
    lanjutPantun(sesi);
    return { benar: false, percobaan: PANTUN_KESEMPATAN, jawaban, pantunBaru: tampilPantun(sesi.idx) };
  }
  return { benar: false, percobaan: sesi.salah, sisa: PANTUN_KESEMPATAN - sesi.salah };
}

/**
 * Skor tebak pantun kumulatif chat (in-memory).
 * @param {string} chatId
 * @returns {number}
 */
export function pantunSkor(chatId) {
  return pantunPoin.get(chatId) ?? 0;
}

// ==================== TEBAK GAMBAR TERPIXELASI ====================

/**
 * Validasi level pikselasi (ukuran blok piksel 8-64); angka valid dikembalikan.
 * @param {number|string} level
 * @returns {number}
 */
export function pixelateLevel(level) {
  const n = Number(level);
  if (!Number.isInteger(n) || n < PIXEL_LEVEL_MIN || n > PIXEL_LEVEL_MAX) {
    throw new Error(`Level pikselasi harus angka ${PIXEL_LEVEL_MIN}-${PIXEL_LEVEL_MAX}.`);
  }
  return n;
}

/**
 * Pixelasi gambar: perkecil per blok lalu besarkan kembali tanpa interpolasi
 * (kernel nearest) sehingga muncul kotak piksel besar. Murni memproses buffer;
 * label/jawaban gambar ditentukan command layer.
 * @param {Buffer|Uint8Array} buffer
 * @param {{ level?: number|string }} [opts]
 * @returns {Promise<Buffer>}
 */
export async function pixelateGambar(buffer, { level = PIXEL_LEVEL_BAWAAN } = {}) {
  const blok = pixelateLevel(level);
  if (!(buffer instanceof Uint8Array)) {
    throw new Error('Berkas gambar tidak valid.');
  }
  const meta = await sharp(buffer).metadata();
  const lebar = meta.width ?? 0;
  const tinggi = meta.height ?? 0;
  if (lebar < 1 || tinggi < 1) {
    throw new Error('Berkas gambar tidak valid.');
  }
  const mini = await sharp(buffer)
    .resize({
      width: Math.max(1, Math.round(lebar / blok)),
      height: Math.max(1, Math.round(tinggi / blok)),
      fit: 'fill',
      kernel: 'nearest',
    })
    .png()
    .toBuffer();
  return sharp(mini)
    .resize({ width: lebar, height: tinggi, fit: 'fill', kernel: 'nearest' })
    .png()
    .toBuffer();
}

// ==================== HITUNG MUNDUR ACARA ====================

/**
 * Teks sisa waktu "x hari x jam x menit"; sudah lewat → "Selesai".
 * @param {number} ms
 * @returns {string}
 */
function teksSisa(ms) {
  if (ms <= 0) return 'Selesai';
  const hari = Math.floor(ms / 86_400_000);
  const jam = Math.floor((ms % 86_400_000) / 3_600_000);
  const menit = Math.floor((ms % 3_600_000) / 60_000);
  return `${hari} hari ${jam} jam ${menit} menit`;
}

/**
 * @param {CountdownEvent} acara
 * @returns {CountdownSnapshot}
 */
function snapshot(acara) {
  const sisaMs = acara.targetMs - Date.now();
  return {
    nama: acara.nama,
    tanggal: acara.tanggal,
    jam: acara.jam,
    sisaMs,
    teks: teksSisa(sisaMs),
    status: sisaMs <= 0 ? 'selesai' : 'aktif',
  };
}

/**
 * Pasang hitung mundur acara per chat (maks COUNTDOWN_MAKS aktif). Tanggal
 * lokal 'YYYY-MM-DD', jam opsional 'HH:mm' (bawaan 00:00).
 * @param {string} chatId
 * @param {string} nama
 * @param {string} tanggal
 * @param {string} [jam]
 * @returns {CountdownSnapshot}
 */
export function countdownSet(chatId, nama, tanggal, jam = '00:00') {
  const namaBersih = String(nama ?? '').trim();
  if (!namaBersih) throw new Error('Nama acara tidak boleh kosong.');
  if (namaBersih.length > 100) throw new Error('Nama acara maksimal 100 karakter.');
  const tgl = String(tanggal ?? '').trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(tgl)) throw new Error('Format tanggal harus YYYY-MM-DD.');
  const jamBersih = String(jam ?? '00:00').trim() || '00:00';
  if (!/^\d{2}:\d{2}$/.test(jamBersih)) throw new Error('Format jam harus HH:mm.');
  const [y, mo, d] = tgl.split('-').map(Number);
  const [h, mi] = jamBersih.split(':').map(Number);
  if (h > 23 || mi > 59) throw new Error('Jam tidak valid.');
  const target = new Date(y, mo - 1, d, h, mi);
  if (target.getFullYear() !== y || target.getMonth() !== mo - 1 || target.getDate() !== d) {
    throw new Error('Tanggal tidak valid.');
  }
  const daftar = countdownDaftar.get(chatId) ?? [];
  if (daftar.some((e) => e.nama.toLowerCase() === namaBersih.toLowerCase())) {
    throw new Error('Sudah ada hitung mundur dengan nama itu. Hapus dulu atau pakai nama lain.');
  }
  if (daftar.length >= COUNTDOWN_MAKS) {
    throw new Error(`Maksimal ${COUNTDOWN_MAKS} hitung mundur aktif per chat. Hapus salah satu dulu.`);
  }
  /** @type {CountdownEvent} */
  const acara = { nama: namaBersih, tanggal: tgl, jam: jamBersih, targetMs: target.getTime() };
  daftar.push(acara);
  countdownDaftar.set(chatId, daftar);
  return snapshot(acara);
}

/**
 * Daftar hitung mundur chat, terurut dari yang paling dekat targetnya.
 * @param {string} chatId
 * @returns {CountdownSnapshot[]}
 */
export function countdownList(chatId) {
  const daftar = countdownDaftar.get(chatId) ?? [];
  return [...daftar].sort((a, b) => a.targetMs - b.targetMs).map(snapshot);
}

/**
 * Hapus hitung mundur chat. ref boleh nomor urut (1-based, sesuai urutan
 * countdownList) atau nama acara (case-insensitive).
 * @param {string} chatId
 * @param {string|number} ref
 * @returns {CountdownSnapshot & { dihapus: boolean }}
 */
export function countdownHapus(chatId, ref) {
  const daftar = countdownDaftar.get(chatId);
  if (!daftar || daftar.length === 0) throw new Error('Tidak ada hitung mundur di chat ini.');
  const urut = [...daftar].sort((a, b) => a.targetMs - b.targetMs);
  const refTeks = String(ref ?? '').trim();
  let target;
  if (/^\d+$/.test(refTeks)) {
    const nomor = Number(refTeks);
    if (nomor < 1 || nomor > urut.length) {
      throw new Error(`Nomor hitung mundur harus 1-${urut.length}.`);
    }
    target = urut[nomor - 1];
  } else {
    target = urut.find((e) => e.nama.toLowerCase() === refTeks.toLowerCase());
    if (!target) throw new Error('Hitung mundur tidak ditemukan. Lihat daftar dengan .countdown lihat.');
  }
  daftar.splice(daftar.indexOf(target), 1);
  if (daftar.length === 0) countdownDaftar.delete(chatId);
  return { ...snapshot(target), dihapus: true };
}
