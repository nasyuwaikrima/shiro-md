// Cek ejaan & kata baku lokal (data tanam EYD/KBBI umum, tanpa jaringan):
// pasangan nonbaku → baku yang sering salah, dipakai command .ejaan / .baku.

export const KATA_BAKU = {
  apotik: 'apotek',
  aktifitas: 'aktivitas',
  efektifitas: 'efektivitas',
  kreatifitas: 'kreativitas',
  produktifitas: 'produktivitas',
  resiko: 'risiko',
  nasehat: 'nasihat',
  ijin: 'izin',
  ijsin: 'izin',
  jaman: 'zaman',
  azas: 'asas',
  praktek: 'praktik',
  standarisasi: 'standardisasi',
  sistim: 'sistem',
  analisa: 'analisis',
  metoda: 'metode',
  kualiti: 'kualitas',
  kwalitas: 'kualitas',
  quantitas: 'kuantitas',
  frekwensi: 'frekuensi',
  jadual: 'jadwal',
  hakekat: 'hakikat',
  mahzab: 'mazhab',
  telpon: 'telepon',
  komplit: 'komplet',
  obyeck: 'objek',
  subyeck: 'subjek',
  obyektif: 'objektif',
  subyektif: 'subjektif',
  hipotesa: 'hipotesis',
  atmosfir: 'atmosfer',
  karir: 'karier',
  hobby: 'hobi',
  novell: 'novel',
  klick: 'klik',
  handphone: 'ponsel',
  silahkan: 'silakan',
  sekedar: 'sekadar',
  dimana: 'di mana',
  kemana: 'ke mana',
  disini: 'di sini',
  disitu: 'di situ',
  kesini: 'ke sini',
  kesana: 'ke sana',
  'karena nya': 'karenanya',
  'dikarenakan': 'karena',
  'merubah': 'mengubah',
  'merusakkan': 'merusak',
  'menyolok': 'mencolok',
  'kerjasama': 'kerja sama',
  'tandatangan': 'tanda tangan',
  'mantapkkan': 'mantapkan',
  'praktekkan': 'praktikkan',
  'analisa ulang': 'analisis ulang',
  'disebabkan karena': 'disebabkan oleh',
  'antara lainnya': 'antara lain',
  'sehabis': 'sesudah',
  upload: 'unggah',
  download: 'unduh',
};

/**
 * Periksa teks: kembalikan daftar kata nonbaku beserta bentuk bakunya.
 * @param {string} text
 */
export function cekEjaan(text) {
  const raw = String(text ?? '');
  const hasil = [];
  const lihat = new Set();
  const push = (kata) => {
    const baku = KATA_BAKU[kata];
    if (baku && baku !== kata && !lihat.has(kata)) {
      lihat.add(kata);
      hasil.push({ nonbaku: kata, baku });
    }
  };
  for (const dua of raw.match(/[a-zA-Z]+\s+[a-zA-Z]+/g) || []) {
    push(dua.toLowerCase());
  }
  for (const satu of raw.match(/[a-zA-Z]+/g) || []) {
    push(satu.toLowerCase());
  }
  return hasil;
}

function pertahankanHuruf(asal, baku) {
  if (/^[A-Z]/.test(asal)) {
    return baku.charAt(0).toUpperCase() + baku.slice(1);
  }
  return baku;
}

/**
 * Teks dengan kata nonbaku diganti bentuk bakunya (sesuai bank).
 * @param {string} text
 */
export function perbaikiEjaan(text) {
  const raw = String(text ?? '');
  const duaKata = new RegExp(
    `\\b(${Object.keys(KATA_BAKU)
      .filter((k) => k.includes(' '))
      .map((k) => k.replace(/ /g, '\\s+'))
      .join('|')})\\b`,
    'gi',
  );
  const satuKata = new RegExp(
    `\\b(${Object.keys(KATA_BAKU)
      .filter((k) => !k.includes(' '))
      .join('|')})\\b`,
    'gi',
  );
  return raw
    .replace(duaKata, (m) => {
      const baku = KATA_BAKU[m.toLowerCase().replace(/\s+/g, ' ')];
      return baku ? pertahankanHuruf(m, baku) : m;
    })
    .replace(satuKata, (m) => {
      const baku = KATA_BAKU[m.toLowerCase()];
      return baku ? pertahankanHuruf(m, baku) : m;
    });
}
