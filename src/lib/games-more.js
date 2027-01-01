// Game tambahan tanpa jaringan: wordle Indonesia, hangman berkategori,
// kuis matematika kilat, dan ular tangga multiplayer. Pola sesi per chat
// in-memory Map seperti tictactoe.js. Dipakai command .wordle/.hangman/.kilat/.ular.

export const WORDLE_KESEMPATAN = 6;
export const HANGMAN_NYAWA = 6;
export const KILAT_NYAWA = 3;
export const ULAR_TANGGA_MENANG = 100;

/** @type {string[]} */
export const WORDLE_BANK = [
  'sabun', 'keras', 'makan', 'tidur', 'minum', 'duduk', 'jalan', 'manis',
  'pedas', 'garam', 'sayur', 'jeruk', 'melon', 'nanas', 'salak', 'jambu',
  'kurma', 'tomat', 'cabai', 'timun', 'kecap', 'lobak', 'bayam', 'serai',
  'gelas', 'garpu', 'pisau', 'panci', 'wajan', 'kursi', 'kamar', 'rumah',
  'pintu', 'kasur', 'kipas', 'radio', 'kabel', 'lampu', 'lilin', 'tinta',
  'kelas', 'ujian', 'piala', 'trofi', 'lomba', 'juara', 'raket', 'sayap',
  'hujan', 'angin', 'petir', 'kabut', 'embun', 'salju', 'tanah', 'pasir',
  'danau', 'teluk', 'pulau', 'gurun', 'hutan', 'pohon', 'bunga', 'mawar',
  'kebun', 'sawah', 'singa', 'domba', 'badak', 'gajah', 'macan', 'rubah',
  'tikus', 'tupai', 'gagak', 'elang', 'bebek', 'angsa', 'merak', 'udang',
  'siput', 'kadal', 'buaya', 'penyu', 'katak', 'kodok', 'cicak', 'lebah',
  'semut', 'lalat', 'kecoa', 'tawon', 'bulan', 'malam', 'siang', 'subuh',
  'senja', 'puasa', 'zakat', 'kawin', 'janji', 'mimpi', 'gelap', 'sabuk',
  'mobil', 'motor', 'kapal', 'panah', 'busur', 'damai', 'musuh', 'kawan',
  'teman', 'bapak', 'kakak', 'nenek', 'kakek', 'putri', 'putra', 'orang',
  'pilot', 'buruh', 'sopir', 'dosen', 'lurah', 'camat', 'kurir', 'artis',
  'aktor', 'atlet', 'wasit', 'kiper', 'depok', 'bogor', 'ambon', 'medan',
  'batam', 'tegal', 'kudus', 'demak', 'tuban', 'ujung', 'besar', 'kecil',
  'mahal', 'murah', 'gemuk', 'kurus', 'lemah', 'sehat', 'sakit', 'cepat',
  'pelan', 'deras', 'sunyi', 'ramai', 'penuh', 'kerja', 'usaha', 'sopan',
  'ramah', 'hasil', 'total', 'harga', 'struk', 'kupon', 'bonus', 'saraf',
  'kulit', 'kumis', 'perut', 'mulut', 'lidah', 'leher', 'darah', 'tumit',
  'lutut', 'surau', 'rumit',
];

/** @typedef {'hewan'|'buah'|'kota'|'pekerjaan'} HangmanKategori */

/**
 * @typedef {Object} HangmanSoal
 * @property {string} kata
 * @property {HangmanKategori} kategori
 */

/** @type {HangmanSoal[]} */
export const HANGMAN_BANK = [
  { kata: 'singa', kategori: 'hewan' },
  { kata: 'gajah', kategori: 'hewan' },
  { kata: 'macan', kategori: 'hewan' },
  { kata: 'badak', kategori: 'hewan' },
  { kata: 'rubah', kategori: 'hewan' },
  { kata: 'tikus', kategori: 'hewan' },
  { kata: 'tupai', kategori: 'hewan' },
  { kata: 'gagak', kategori: 'hewan' },
  { kata: 'elang', kategori: 'hewan' },
  { kata: 'bebek', kategori: 'hewan' },
  { kata: 'angsa', kategori: 'hewan' },
  { kata: 'merak', kategori: 'hewan' },
  { kata: 'buaya', kategori: 'hewan' },
  { kata: 'penyu', kategori: 'hewan' },
  { kata: 'cicak', kategori: 'hewan' },
  { kata: 'semut', kategori: 'hewan' },
  { kata: 'jeruk', kategori: 'buah' },
  { kata: 'melon', kategori: 'buah' },
  { kata: 'nanas', kategori: 'buah' },
  { kata: 'salak', kategori: 'buah' },
  { kata: 'jambu', kategori: 'buah' },
  { kata: 'kurma', kategori: 'buah' },
  { kata: 'tomat', kategori: 'buah' },
  { kata: 'timun', kategori: 'buah' },
  { kata: 'depok', kategori: 'kota' },
  { kata: 'bogor', kategori: 'kota' },
  { kata: 'ambon', kategori: 'kota' },
  { kata: 'medan', kategori: 'kota' },
  { kata: 'batam', kategori: 'kota' },
  { kata: 'tegal', kategori: 'kota' },
  { kata: 'kudus', kategori: 'kota' },
  { kata: 'demak', kategori: 'kota' },
  { kata: 'tuban', kategori: 'kota' },
  { kata: 'pilot', kategori: 'pekerjaan' },
  { kata: 'buruh', kategori: 'pekerjaan' },
  { kata: 'sopir', kategori: 'pekerjaan' },
  { kata: 'dosen', kategori: 'pekerjaan' },
  { kata: 'lurah', kategori: 'pekerjaan' },
  { kata: 'camat', kategori: 'pekerjaan' },
  { kata: 'kurir', kategori: 'pekerjaan' },
  { kata: 'artis', kategori: 'pekerjaan' },
  { kata: 'aktor', kategori: 'pekerjaan' },
  { kata: 'atlet', kategori: 'pekerjaan' },
  { kata: 'wasit', kategori: 'pekerjaan' },
  { kata: 'kiper', kategori: 'pekerjaan' },
];

/** Kepala ular → ekor (turun). */
/** @type {Readonly<Record<number, number>>} */
export const ULAR = { 13: 5, 25: 9, 42: 18, 54: 31, 60: 23, 75: 52, 88: 70, 93: 65, 96: 77 };

/** Kaki tangga → puncak (naik). */
/** @type {Readonly<Record<number, number>>} */
export const TANGGA = { 3: 11, 8: 30, 19: 38, 27: 56, 35: 44, 51: 67, 71: 89, 80: 97 };

/** @typedef {'hijau'|'kuning'|'abu'} WarnaFeedback */

/**
 * @typedef {Object} WordleSesi
 * @property {string} kata
 * @property {number} sisa
 * @property {Array<{ tebakan: string, feedback: WarnaFeedback[] }>} riwayat
 */

/**
 * @typedef {Object} HangmanSesi
 * @property {string} kata
 * @property {HangmanKategori} kategori
 * @property {number} nyawa
 * @property {string[]} tebak
 */

/** @typedef {{ teks: string, jawaban: number }} SoalKilat */

/**
 * @typedef {Object} KilatSesi
 * @property {1|2|3} level
 * @property {number} skor
 * @property {number} streak
 * @property {number} nyawa
 * @property {SoalKilat} soal
 * @property {() => number} rand
 */

/** @typedef {{ nomor: number, jid: string, posisi: number }} UlarPemain */

/**
 * @typedef {Object} UlarSesi
 * @property {UlarPemain[]} pemain
 * @property {number} giliran
 */

/** @type {Map<string, WordleSesi>} */
const wordleRonde = new Map();
/** @type {Map<string, HangmanSesi>} */
const hangmanRonde = new Map();
/** @type {Map<string, KilatSesi>} */
const kilatSesi = new Map();
/** @type {Map<string, UlarSesi>} */
const ularSesi = new Map();

/**
 * Feedback wordle standar: petakan duplikat huruf kata secara berurutan,
 * hijau didahulukan lalu kuning dari sisa huruf.
 * @param {string} kata Kata rahasia 5 huruf.
 * @param {string} tebakan Tebakan 5 huruf.
 * @returns {WarnaFeedback[]} Array 5 elemen 'hijau'|'kuning'|'abu'.
 */
export function wordleFeedback(kata, tebakan) {
  const target = String(kata).toLowerCase();
  const tebak = String(tebakan).toLowerCase();
  /** @type {WarnaFeedback[]} */
  const hasil = ['abu', 'abu', 'abu', 'abu', 'abu'];
  /** @type {Record<string, number>} */
  const sisaHuruf = {};
  for (let i = 0; i < 5; i++) {
    if (tebak[i] === target[i]) hasil[i] = 'hijau';
    else sisaHuruf[target[i]] = (sisaHuruf[target[i]] || 0) + 1;
  }
  for (let i = 0; i < 5; i++) {
    if (hasil[i] === 'hijau') continue;
    if (sisaHuruf[tebak[i]] > 0) {
      hasil[i] = 'kuning';
      sisaHuruf[tebak[i]] -= 1;
    }
  }
  return hasil;
}

const EMOJI_FEEDBACK = { hijau: '🟩', kuning: '🟨', abu: '⬜' };

/**
 * @param {() => number} rand
 * @param {number} panjang
 */
function indeksAcak(rand, panjang) {
  return Math.max(0, Math.min(panjang - 1, Math.floor(rand() * panjang)));
}

/**
 * Ronde wordle baru untuk chat; satu ronde aktif per chat.
 * @param {string} chatId
 * @param {{ rand?: () => number }} [opts] rand bisa diinjeksi untuk test.
 * @returns {WordleSesi}
 */
export function wordleBaru(chatId, { rand = Math.random } = {}) {
  if (wordleRonde.has(chatId)) {
    throw new Error('Masih ada ronde Wordle aktif. Selesaikan atau hentikan dengan .wordle berhenti.');
  }
  /** @type {WordleSesi} */
  const sesi = {
    kata: WORDLE_BANK[indeksAcak(rand, WORDLE_BANK.length)],
    sisa: WORDLE_KESEMPATAN,
    riwayat: [],
  };
  wordleRonde.set(chatId, sesi);
  return { kata: sesi.kata, sisa: sesi.sisa, riwayat: [] };
}

/**
 * Ronde wordle aktif untuk chat (null bila tidak ada).
 * @param {string} chatId
 * @returns {WordleSesi | null}
 */
export function wordleAktif(chatId) {
  const sesi = wordleRonde.get(chatId);
  if (!sesi) return null;
  return { kata: sesi.kata, sisa: sesi.sisa, riwayat: sesi.riwayat.map((r) => ({ ...r, feedback: [...r.feedback] })) };
}

/**
 * Tebak kata ronde wordle chat. Tebakan dinormalisasi ke huruf kecil.
 * @param {string} chatId
 * @param {string} tebakan
 * @returns {{ menang: boolean, kalah: boolean, kata?: string, feedback: WarnaFeedback[], sisa: number }}
 */
export function wordleTebak(chatId, tebakan) {
  const sesi = wordleRonde.get(chatId);
  if (!sesi) throw new Error('Tidak ada ronde Wordle aktif. Mulai dengan .wordle baru.');
  const tebak = String(tebakan ?? '').trim().toLowerCase();
  if (!/^[a-z]{5}$/.test(tebak)) {
    throw new Error('Tebakan harus tepat 5 huruf (a-z).');
  }
  const feedback = wordleFeedback(sesi.kata, tebak);
  sesi.riwayat.push({ tebakan: tebak, feedback });
  sesi.sisa -= 1;
  if (tebak === sesi.kata) {
    wordleRonde.delete(chatId);
    return { menang: true, kalah: false, kata: sesi.kata, feedback, sisa: 0 };
  }
  if (sesi.sisa <= 0) {
    wordleRonde.delete(chatId);
    return { menang: false, kalah: true, kata: sesi.kata, feedback, sisa: 0 };
  }
  return { menang: false, kalah: false, feedback, sisa: sesi.sisa };
}

/**
 * Papan wordle chat dengan emoji 🟩🟨⬜ per tebakan sebelumnya.
 * @param {string} chatId
 * @returns {string}
 */
export function wordleStatus(chatId) {
  const sesi = wordleRonde.get(chatId);
  if (!sesi) return 'Tidak ada ronde Wordle aktif. Mulai dengan .wordle baru.';
  const baris = sesi.riwayat.map(
    (r, i) => `${i + 1}. ${r.feedback.map((w) => EMOJI_FEEDBACK[w]).join('')} ${r.tebakan.toUpperCase()}`,
  );
  const isi = baris.length ? `\n${baris.join('\n')}` : '\nBelum ada tebakan.';
  return `🟩🟨⬜ *Wordle Indonesia* — sisa ${sesi.sisa}/${WORDLE_KESEMPATAN}${isi}`;
}

/**
 * @param {HangmanSesi} sesi
 * @returns {string}
 */
function hangmanTampil(sesi) {
  return sesi.kata
    .split('')
    .map((h) => (sesi.tebak.includes(h) ? h : '_'))
    .join('');
}

const HANGMAN_TAHAP = [
  '  +---+\n  |   |\n  O   |\n /|\\  |\n / \\  |\n      |\n=========',
  '  +---+\n  |   |\n  O   |\n /|\\  |\n /    |\n      |\n=========',
  '  +---+\n  |   |\n  O   |\n /|\\  |\n      |\n      |\n=========',
  '  +---+\n  |   |\n  O   |\n /|   |\n      |\n      |\n=========',
  '  +---+\n  |   |\n  O   |\n  |   |\n      |\n      |\n=========',
  '  +---+\n  |   |\n  O   |\n      |\n      |\n      |\n=========',
  '  +---+\n  |   |\n      |\n      |\n      |\n      |\n=========',
];

/**
 * ASCII tiang gantung sesuai sisa nyawa (6 = kosong, 0 = tamat).
 * @param {number} nyawa
 * @returns {string}
 */
export function hangmanGambar(nyawa) {
  const tahap = Math.max(0, Math.min(HANGMAN_NYAWA, Math.round(nyawa)));
  return HANGMAN_TAHAP[tahap];
}

/**
 * Ronde hangman baru untuk chat; satu ronde aktif per chat.
 * @param {string} chatId
 * @param {{ rand?: () => number }} [opts]
 * @returns {HangmanSesi & { tampil: string }}
 */
export function hangmanBaru(chatId, { rand = Math.random } = {}) {
  if (hangmanRonde.has(chatId)) {
    throw new Error('Masih ada ronde Hangman aktif. Selesaikan atau hentikan dengan .hangman berhenti.');
  }
  const soal = HANGMAN_BANK[indeksAcak(rand, HANGMAN_BANK.length)];
  /** @type {HangmanSesi} */
  const sesi = { kata: soal.kata, kategori: soal.kategori, nyawa: HANGMAN_NYAWA, tebak: [] };
  hangmanRonde.set(chatId, sesi);
  return { ...sesi, tampil: hangmanTampil(sesi) };
}

/**
 * Ronde hangman aktif untuk chat (null bila tidak ada).
 * @param {string} chatId
 * @returns {(HangmanSesi & { tampil: string }) | null}
 */
export function hangmanAktif(chatId) {
  const sesi = hangmanRonde.get(chatId);
  if (!sesi) return null;
  return { ...sesi, tebak: [...sesi.tebak], tampil: hangmanTampil(sesi) };
}

/**
 * Tebak satu huruf ronde hangman chat; huruf dinormalisasi ke huruf kecil.
 * @param {string} chatId
 * @param {string} huruf
 * @returns {{ tampil: string, nyawa: number, kategori: HangmanKategori, tebak: string[], menang: boolean, kalah: boolean, kata: string }}
 */
export function hangmanTebak(chatId, huruf) {
  const sesi = hangmanRonde.get(chatId);
  if (!sesi) throw new Error('Tidak ada ronde Hangman aktif. Mulai dengan .hangman baru.');
  const h = String(huruf ?? '').trim().toLowerCase();
  if (!/^[a-z]$/.test(h)) throw new Error('Masukkan tepat satu huruf (a-z).');
  if (sesi.tebak.includes(h)) {
    throw new Error(`Huruf "${h.toUpperCase()}" sudah pernah ditebak.`);
  }
  sesi.tebak.push(h);
  if (!sesi.kata.includes(h)) sesi.nyawa -= 1;
  const tampil = hangmanTampil(sesi);
  const menang = !tampil.includes('_');
  const kalah = !menang && sesi.nyawa <= 0;
  if (menang || kalah) hangmanRonde.delete(chatId);
  return { tampil, nyawa: sesi.nyawa, kategori: sesi.kategori, tebak: [...sesi.tebak], menang, kalah, kata: sesi.kata };
}

/**
 * Soal kuis kilat murni sesuai level (rand diinjeksi untuk test).
 * @param {1|2|3} level
 * @param {() => number} [rand]
 * @returns {SoalKilat}
 */
export function buatSoalKilat(level, rand = Math.random) {
  /**
   * @param {number} min
   * @param {number} max
   */
  const acak = (min, max) => min + Math.floor(rand() * (max - min + 1));
  if (level === 1) {
    const a = acak(1, 20);
    const b = acak(1, 20);
    return { teks: `${a} + ${b}`, jawaban: a + b };
  }
  if (level === 2) {
    if (rand() < 0.5) {
      const a = acak(2, 12);
      const b = acak(2, 12);
      return { teks: `${a} × ${b}`, jawaban: a * b };
    }
    const a = acak(13, 40);
    const b = acak(2, 12);
    return { teks: `${a} − ${b}`, jawaban: a - b };
  }
  const a = acak(2, 9);
  const b = acak(2, 9);
  const c = acak(1, 50);
  return { teks: `(${a} × ${b}) + ${c}`, jawaban: a * b + c };
}

/**
 * Kuis kilat baru untuk chat; satu sesi aktif per chat.
 * @param {string} chatId
 * @param {{ level?: 1|2|3, rand?: () => number }} [opts]
 * @returns {{ level: 1|2|3, skor: number, streak: number, nyawa: number, soal: SoalKilat }}
 */
export function matKilatBaru(chatId, { level = 1, rand = Math.random } = {}) {
  if (level !== 1 && level !== 2 && level !== 3) {
    throw new Error('Level harus 1, 2, atau 3.');
  }
  if (kilatSesi.has(chatId)) {
    throw new Error('Masih ada kuis kilat aktif. Jawab soalnya atau hentikan dengan .kilat berhenti.');
  }
  /** @type {KilatSesi} */
  const sesi = { level, skor: 0, streak: 0, nyawa: KILAT_NYAWA, soal: buatSoalKilat(level, rand), rand };
  kilatSesi.set(chatId, sesi);
  return { level: sesi.level, skor: sesi.skor, streak: sesi.streak, nyawa: sesi.nyawa, soal: { ...sesi.soal } };
}

/**
 * Sesi kuis kilat aktif untuk chat (null bila tidak ada).
 * @param {string} chatId
 * @returns {{ level: 1|2|3, skor: number, streak: number, nyawa: number, soal: SoalKilat } | null}
 */
export function matKilatAktif(chatId) {
  const sesi = kilatSesi.get(chatId);
  if (!sesi) return null;
  return { level: sesi.level, skor: sesi.skor, streak: sesi.streak, nyawa: sesi.nyawa, soal: { ...sesi.soal } };
}

/**
 * Jawab soal kuis kilat chat. Salah 3x → sesi selesai dan dihapus.
 * @param {string} chatId
 * @param {number|string} angka Jawaban pengguna; dikonversi dan divalidasi runtime.
 * @returns {{ benar: boolean, selesai: boolean, skor: number, streak?: number, nyawa?: number, soal?: SoalKilat, jawaban?: number }}
 */
export function matKilatJawab(chatId, angka) {
  const sesi = kilatSesi.get(chatId);
  if (!sesi) throw new Error('Tidak ada kuis kilat aktif. Mulai dengan .kilat.');
  const nilai = Number(angka);
  if (!Number.isFinite(nilai)) throw new Error('Jawaban harus berupa angka.');
  if (nilai === sesi.soal.jawaban) {
    sesi.skor += sesi.level * 10;
    sesi.streak += 1;
    sesi.soal = buatSoalKilat(sesi.level, sesi.rand);
    return { benar: true, selesai: false, skor: sesi.skor, streak: sesi.streak, nyawa: sesi.nyawa, soal: { ...sesi.soal } };
  }
  sesi.streak = 0;
  sesi.nyawa -= 1;
  if (sesi.nyawa <= 0) {
    kilatSesi.delete(chatId);
    return { benar: false, selesai: true, skor: sesi.skor, jawaban: sesi.soal.jawaban };
  }
  return { benar: false, selesai: false, skor: sesi.skor, streak: 0, nyawa: sesi.nyawa, jawaban: sesi.soal.jawaban };
}

/**
 * Gerakan murni ular tangga: maju sesuai dadu, mantul mundur bila lewat 100,
 * lalu cek tangga/ular pada kotak pendaratan.
 * @param {number} posisi Posisi saat ini (0-100).
 * @param {number} dadu Angka dadu (1-6).
 * @returns {{ posisiBaru: number, event: 'tangga'|'ular'|null, menang: boolean }}
 */
export function gerakPapan(posisi, dadu) {
  if (!Number.isInteger(posisi) || posisi < 0 || posisi > ULAR_TANGGA_MENANG) {
    throw new Error('Posisi harus angka 0-100.');
  }
  if (!Number.isInteger(dadu) || dadu < 1 || dadu > 6) {
    throw new Error('Dadu harus angka 1-6.');
  }
  const target = posisi + dadu;
  let akhir = target;
  if (target > ULAR_TANGGA_MENANG) akhir = 2 * ULAR_TANGGA_MENANG - target;
  if (akhir === ULAR_TANGGA_MENANG) return { posisiBaru: akhir, event: null, menang: true };
  const tanggaKe = TANGGA[akhir];
  if (tanggaKe !== undefined) return { posisiBaru: tanggaKe, event: 'tangga', menang: false };
  const ularKe = ULAR[akhir];
  if (ularKe !== undefined) return { posisiBaru: ularKe, event: 'ular', menang: false };
  return { posisiBaru: akhir, event: null, menang: false };
}

/**
 * Permainan ular tangga baru untuk chat (2-4 pemain, JID unik).
 * @param {string} chatId
 * @param {string[]} pemainJids
 * @returns {{ pemain: UlarPemain[], giliran: number }}
 */
export function ularTanggaBaru(chatId, pemainJids) {
  const daftar = Array.isArray(pemainJids) ? pemainJids.map(String) : [];
  if (daftar.length < 2 || daftar.length > 4) {
    throw new Error('Ular tangga butuh 2-4 pemain. Sertakan JID atau nomor pemain.');
  }
  if (new Set(daftar).size !== daftar.length) {
    throw new Error('Ada pemain yang terdaftar lebih dari sekali.');
  }
  /** @type {UlarSesi} */
  const sesi = {
    pemain: daftar.map((jid, i) => ({ nomor: i + 1, jid, posisi: 0 })),
    giliran: 0,
  };
  ularSesi.set(chatId, sesi);
  return { pemain: sesi.pemain.map((p) => ({ ...p })), giliran: 1 };
}

/**
 * Sesi ular tangga aktif untuk chat (null bila tidak ada); giliran = nomor pemain.
 * @param {string} chatId
 * @returns {{ pemain: UlarPemain[], giliran: number } | null}
 */
export function ularTanggaAktif(chatId) {
  const sesi = ularSesi.get(chatId);
  if (!sesi) return null;
  return { pemain: sesi.pemain.map((p) => ({ ...p })), giliran: sesi.pemain[sesi.giliran].nomor };
}

/**
 * Lempar dadu untuk pemain yang sedang giliran; dadu boleh dipaksa untuk test.
 * @param {string} chatId
 * @param {number} [dadu] Tanpa argumen → acak 1-6.
 * @returns {{ dadu: number, nomor: number, jid: string, posisiBaru: number, event: 'tangga'|'ular'|null, menang: boolean, giliran: number|null, pemain: UlarPemain[] }}
 */
export function ularTanggaLempar(chatId, dadu) {
  const sesi = ularSesi.get(chatId);
  if (!sesi) throw new Error('Tidak ada permainan ular tangga aktif. Mulai dengan .ular <pemain>.');
  let kocok;
  if (dadu === undefined || dadu === null) {
    kocok = 1 + Math.floor(Math.random() * 6);
  } else {
    kocok = Number(dadu);
    if (!Number.isInteger(kocok) || kocok < 1 || kocok > 6) {
      throw new Error('Dadu harus angka 1-6.');
    }
  }
  const aktif = sesi.pemain[sesi.giliran];
  const hasil = gerakPapan(aktif.posisi, kocok);
  aktif.posisi = hasil.posisiBaru;
  if (hasil.menang) {
    ularSesi.delete(chatId);
    return {
      dadu: kocok,
      nomor: aktif.nomor,
      jid: aktif.jid,
      posisiBaru: aktif.posisi,
      event: hasil.event,
      menang: true,
      giliran: null,
      pemain: sesi.pemain.map((p) => ({ ...p })),
    };
  }
  sesi.giliran = (sesi.giliran + 1) % sesi.pemain.length;
  return {
    dadu: kocok,
    nomor: aktif.nomor,
    jid: aktif.jid,
    posisiBaru: aktif.posisi,
    event: hasil.event,
    menang: false,
    giliran: sesi.pemain[sesi.giliran].nomor,
    pemain: sesi.pemain.map((p) => ({ ...p })),
  };
}

/**
 * Ringkasan papan ular tangga chat: posisi semua pemain dan giliran aktif.
 * @param {string} chatId
 * @returns {string}
 */
export function ularTanggaStatus(chatId) {
  const sesi = ularSesi.get(chatId);
  if (!sesi) return 'Tidak ada permainan ular tangga aktif. Mulai dengan .ular <pemain>.';
  const baris = sesi.pemain.map((p) => `P${p.nomor} (${p.jid.split('@')[0]}): kotak ${p.posisi}`);
  return `🐍🪜 *Ular Tangga* — giliran P${sesi.pemain[sesi.giliran].nomor}\n${baris.join('\n')}`;
}
