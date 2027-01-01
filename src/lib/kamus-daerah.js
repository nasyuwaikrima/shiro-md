// Kamus bahasa daerah lokal (data tanam, tanpa jaringan): phrasebook edukatif
// Jawa, Sunda, dan Betawi untuk percakapan umum. Ragam bisa beda antar wilayah
// dan generasi, jadi catatan krama/loma/halus dicantumkan bila ada.
// Dipakai command .kamus.

/** @typedef {'jawa' | 'sunda' | 'betawi'} BahasaKey */
/** @typedef {{ id: string, daerah: string, catatan?: string }} FrasaDaerah */
/** @typedef {Record<BahasaKey, FrasaDaerah[]>} PetaKamus */

export const BAHASA_DAERAH = {
  jawa: 'Bahasa Jawa',
  sunda: 'Bahasa Sunda',
  betawi: 'Bahasa Betawi',
};

const BAHASA_ALIASES = {
  jawa: 'jawa',
  jv: 'jawa',
  javanese: 'jawa',
  sunda: 'sunda',
  su: 'sunda',
  sundanese: 'sunda',
  betawi: 'betawi',
  btm: 'betawi',
  batavia: 'betawi',
};

/** @type {PetaKamus} */
export const KAMUS_DAERAH = {
  jawa: [
    { id: 'selamat pagi', daerah: 'sugeng enjing' },
    { id: 'selamat siang', daerah: 'sugeng siang' },
    { id: 'selamat sore', daerah: 'sugeng sonten' },
    { id: 'selamat malam', daerah: 'sugeng dalu' },
    { id: 'apa kabar', daerah: 'piye kabare', catatan: 'ngoko; krama: kados pundi kabaripun' },
    { id: 'terima kasih', daerah: 'matur nuwun', catatan: 'bisa disingkat: nuwun' },
    { id: 'maaf', daerah: 'nyuwun pangapunten', catatan: 'krama; ngoko: apunten ya' },
    { id: 'tolong', daerah: 'tulung', catatan: 'ngoko; krama: nyuwun tulung' },
    { id: 'makan', daerah: 'mangan', catatan: 'ngoko; krama: nedha' },
    { id: 'minum', daerah: 'ngombe', catatan: 'ngoko; krama: unjal' },
    { id: 'satu', daerah: 'siji' },
    { id: 'dua', daerah: 'loro' },
    { id: 'tiga', daerah: 'telu' },
    { id: 'empat', daerah: 'papat' },
    { id: 'lima', daerah: 'lima' },
    { id: 'berapa harganya', daerah: 'pira regane', catatan: 'krama: pinten regihipun' },
    { id: 'saya tidak paham', daerah: 'aku ora ngerti', catatan: 'krama: kula mboten ngertos' },
    { id: 'sampai jumpa', daerah: 'weruh maneh', catatan: 'ragam santai; krama: dumugi pundi' },
    { id: 'iya', daerah: 'iyo', catatan: 'ngoko santai; krama: nggih' },
    { id: 'mau ke mana', daerah: 'arep menyang endi', catatan: 'krama: badhe tindak pundi' },
  ],
  sunda: [
    { id: 'selamat pagi', daerah: 'wilujeng enjing' },
    { id: 'selamat siang', daerah: 'wilujeng siang' },
    { id: 'selamat sore', daerah: 'wilujeng sore' },
    { id: 'selamat malam', daerah: 'wilujeng wengi' },
    { id: 'apa kabar', daerah: 'kumaha damang' },
    { id: 'terima kasih', daerah: 'hatur nuhun' },
    { id: 'maaf', daerah: 'hampura' },
    { id: 'tolong', daerah: 'punten', catatan: 'juga berarti permisi; minta bantuan formal: mangga bantosan' },
    { id: 'makan', daerah: 'dahar', catatan: 'loma (santai); halus: tuang' },
    { id: 'minum', daerah: 'nginum', catatan: 'loma; halus: leueut' },
    { id: 'satu', daerah: 'hiji' },
    { id: 'dua', daerah: 'dua' },
    { id: 'tiga', daerah: 'tilu' },
    { id: 'empat', daerah: 'opat' },
    { id: 'lima', daerah: 'lima' },
    { id: 'berapa harganya', daerah: 'sabaraha hargana' },
    { id: 'saya tidak paham', daerah: 'abdi henteu ngartos', catatan: 'loma: kuring teu ngartos' },
    { id: 'sampai jumpa', daerah: 'sampang papanggih deui' },
    { id: 'iya', daerah: 'iya', catatan: 'ragam umum; setuju formal: leres' },
    { id: 'mau ke mana', daerah: 'rek ka mana', catatan: 'loma; halus: bade ka mana' },
  ],
  betawi: [
    { id: 'selamat pagi', daerah: 'met pagi', catatan: 'pependekan selamat pagi' },
    { id: 'selamat siang', daerah: 'met siang' },
    { id: 'selamat sore', daerah: 'met sore' },
    { id: 'selamat malam', daerah: 'met malam' },
    { id: 'apa kabar', daerah: 'ape kabar', catatan: 'juga: gimana kabarnye' },
    { id: 'terima kasih', daerah: 'makasih ya', catatan: 'juga: nuhun (serapan Sunda)' },
    { id: 'maaf', daerah: 'maafin ye', catatan: 'juga: ampun, ye' },
    { id: 'tolong', daerah: 'tolongin dong', catatan: 'juga: bantuin dong' },
    { id: 'sudah makan belum', daerah: 'udah makan belon', catatan: 'sapaan umum warga' },
    { id: 'mari minum', daerah: 'yuk minum' },
    { id: 'satu', daerah: 'satu', catatan: 'angka sama dengan Indonesia' },
    { id: 'dua', daerah: 'dua', catatan: 'angka sama dengan Indonesia' },
    { id: 'tiga', daerah: 'tiga', catatan: 'angka sama dengan Indonesia' },
    { id: 'empat', daerah: 'empat', catatan: 'angka sama dengan Indonesia' },
    { id: 'lima', daerah: 'lima', catatan: 'angka sama dengan Indonesia' },
    { id: 'berapa harganya', daerah: 'berapa harganye' },
    { id: 'saya tidak paham', daerah: 'gue nggak ngerti', catatan: 'gue = saya, ragam santai' },
    { id: 'sampai jumpa', daerah: 'sampai ketemu lagi' },
    { id: 'iya', daerah: 'iye', catatan: 'juga: betul' },
    { id: 'kamu mau ke mana', daerah: 'elo mau ke mane', catatan: 'elo = kamu' },
  ],
};

export const DISCLAIMER_KAMUS =
  'Catatan: ragam bahasa daerah bisa berbeda antar wilayah dan generasi; gunakan sesuai tutur kata setempat.';

/**
 * @param {unknown} teks
 * @returns {string}
 */
function norm(teks) {
  return String(teks ?? '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}

/**
 * Normalisasi nama bahasa daerah → null bila tidak dikenal.
 * @param {unknown} input
 * @returns {BahasaKey | null}
 */
export function resolveBahasa(input) {
  const key = String(input ?? '').trim().toLowerCase();
  return /** @type {BahasaKey | null} */ (BAHASA_ALIASES[key] ?? null);
}

/**
 * @param {unknown} bahasa
 * @returns {BahasaKey}
 */
function validasiBahasa(bahasa) {
  const key = resolveBahasa(bahasa);
  if (!key) {
    throw new Error(`Bahasa "${String(bahasa ?? '')}" tidak dikenal. Pilihan: jawa, sunda, betawi.`);
  }
  return key;
}

/**
 * Cari frasa dua arah: Indonesia → daerah dan daerah → Indonesia
 * (substring, huruf bebas).
 * @param {unknown} bahasa
 * @param {unknown} frasa
 * @returns {(FrasaDaerah & { bahasa: BahasaKey }) | null}
 */
export function kamusDaerah(bahasa, frasa) {
  const key = validasiBahasa(bahasa);
  const q = norm(frasa);
  if (!q) return null;
  const entri = KAMUS_DAERAH[key].find(
    (e) => norm(e.id).includes(q) || norm(e.daerah).includes(q),
  );
  return entri ? { ...entri, bahasa: key } : null;
}

/**
 * Daftar lengkap frasa satu bahasa.
 * @param {unknown} bahasa
 * @returns {FrasaDaerah[]}
 */
export function kamusDaerahList(bahasa) {
  const key = validasiBahasa(bahasa);
  return KAMUS_DAERAH[key].map((e) => ({ ...e }));
}
