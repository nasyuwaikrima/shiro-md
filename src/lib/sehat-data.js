// Data tanam kesehatan (lokal, tanpa jaringan): tabel gizi pangan Indonesia
// (angka pembulatan umum rujukan TKPI per 100 g), panduan pertolongan pertama
// bergaya palang merah, dan program olahraga harian bertingkat. Semua bersifat
// edukasi umum, bukan diagnosis; kondisi darurat tetap ke IGD/119.
// Dipakai command .gizi, .p3k, dan .olahraga.

// --- Tabel gizi pangan (#114) ---

/** @typedef {{ nama: string, kalori: number, protein: number, lemak: number, karbo: number }} PanganGizi */
/** @typedef {{ nama: string, gram: number, kalori: number, protein: number, lemak: number, karbo: number }} RincianPorsi */
/** @typedef {{ total: { kalori: number, protein: number, lemak: number, karbo: number }, rincian: RincianPorsi[] }} HasilGiziHitung */

const CONTOH_PANGAN = ['nasi putih', 'ayam goreng', 'tempe', 'kangkung', 'pisang'];

/** @type {PanganGizi[]} Nilai per 100 g bahan siap santap. */
export const TABEL_GIZI = [
  { nama: 'nasi putih', kalori: 130, protein: 2.7, lemak: 0.3, karbo: 28 },
  { nama: 'nasi goreng', kalori: 179, protein: 5.8, lemak: 6.6, karbo: 24 },
  { nama: 'mi instan', kalori: 430, protein: 9, lemak: 18, karbo: 57 },
  { nama: 'roti tawar', kalori: 250, protein: 9, lemak: 3, karbo: 49 },
  { nama: 'ayam goreng', kalori: 260, protein: 20, lemak: 16, karbo: 7 },
  { nama: 'ayam bakar', kalori: 180, protein: 25, lemak: 8, karbo: 1 },
  { nama: 'telur rebus', kalori: 155, protein: 12.6, lemak: 10.6, karbo: 1.1 },
  { nama: 'telur dadar', kalori: 200, protein: 12, lemak: 15, karbo: 4 },
  { nama: 'tahu', kalori: 76, protein: 8.1, lemak: 4.7, karbo: 1.9 },
  { nama: 'tempe', kalori: 193, protein: 19.6, lemak: 10.7, karbo: 9.4 },
  { nama: 'ikan kembung', kalori: 125, protein: 21.3, lemak: 4.8, karbo: 0 },
  { nama: 'ikan lele', kalori: 105, protein: 17.7, lemak: 4.8, karbo: 0 },
  { nama: 'ikan tongkol', kalori: 105, protein: 23, lemak: 1, karbo: 0 },
  { nama: 'ikan nila', kalori: 96, protein: 20.1, lemak: 1.7, karbo: 0 },
  { nama: 'udang', kalori: 91, protein: 21, lemak: 0.2, karbo: 0.1 },
  { nama: 'kangkung', kalori: 29, protein: 3, lemak: 0.3, karbo: 4.5 },
  { nama: 'bayam', kalori: 21, protein: 2.6, lemak: 0.3, karbo: 2.9 },
  { nama: 'brokoli', kalori: 34, protein: 2.8, lemak: 0.4, karbo: 6.6 },
  { nama: 'wortel', kalori: 36, protein: 1, lemak: 0.2, karbo: 8.2 },
  { nama: 'tomat', kalori: 18, protein: 0.9, lemak: 0.2, karbo: 3.9 },
  { nama: 'timun', kalori: 12, protein: 0.6, lemak: 0.1, karbo: 2.6 },
  { nama: 'singkong', kalori: 160, protein: 1.4, lemak: 0.3, karbo: 38 },
  { nama: 'ubi jalar', kalori: 86, protein: 1.6, lemak: 0.1, karbo: 20 },
  { nama: 'jagung manis', kalori: 86, protein: 3.3, lemak: 1.3, karbo: 19 },
  { nama: 'kentang', kalori: 77, protein: 2, lemak: 0.1, karbo: 17 },
  { nama: 'santan', kalori: 330, protein: 4, lemak: 34, karbo: 5 },
  { nama: 'kecap manis', kalori: 280, protein: 4, lemak: 0.2, karbo: 66 },
  { nama: 'pisang', kalori: 89, protein: 1.1, lemak: 0.3, karbo: 23 },
  { nama: 'mangga', kalori: 60, protein: 0.8, lemak: 0.4, karbo: 15 },
  { nama: 'pepaya', kalori: 43, protein: 0.5, lemak: 0.3, karbo: 11 },
  { nama: 'jeruk', kalori: 45, protein: 0.9, lemak: 0.2, karbo: 11 },
  { nama: 'alpukat', kalori: 160, protein: 2, lemak: 15, karbo: 9 },
];

/**
 * @param {unknown} teks
 * @returns {string}
 */
function norm(teks) {
  return String(teks ?? '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}

/** Bulatkan 1 desimal via toFixed agar bebas artefak float dari Math.round(x*10)/10. */
/** @param {number} nilai */
function bulat1(nilai) {
  return Number(nilai.toFixed(1));
}

/** @param {string} q @returns {PanganGizi | null} */
function cariPangan(q) {
  const langsung = TABEL_GIZI.find((e) => norm(e.nama) === q);
  if (langsung) return langsung;
  return TABEL_GIZI.find((e) => norm(e.nama).includes(q)) || null;
}

/** @param {PanganGizi} item */
function labelGizi(item) {
  if (item.lemak >= 20) return 'Tinggi lemak; batasi porsi dan imbangi dengan sayur.';
  if (item.kalori >= 300) return 'Tinggi kalori; cukupkan porsi agar tidak berlebih harian.';
  if (item.protein >= 15) return 'Sumber protein untuk otot dan pemulihan tubuh.';
  if (item.karbo >= 30) return 'Sumber karbohidrat utama untuk energi harian.';
  if (item.kalori <= 40) return 'Rendah kalori; cocok sebagai sayur atau buah harian.';
  return 'Gizi cukup seimbang dalam porsi wajar; padukan dengan sayur dan buah.';
}

/**
 * Cari pangan di tabel gizi: cocok persis dulu, lalu substring (huruf bebas).
 * @param {unknown} nama
 * @returns {(PanganGizi & { label: string }) | null}
 */
export function gizi(nama) {
  const q = norm(nama);
  if (!q) return null;
  const item = cariPangan(q);
  return item ? { ...item, label: labelGizi(item) } : null;
}

/**
 * Saran nama pangan untuk pesan "tidak ditemukan".
 * @param {unknown} nama
 * @param {number} [limit]
 * @returns {string[]}
 */
export function saranGizi(nama, limit = 5) {
  const q = norm(nama);
  if (!q) return [];
  return TABEL_GIZI.filter((e) => norm(e.nama).startsWith(q[0]))
    .slice(0, Math.max(1, Math.min(10, Number(limit) || 5)))
    .map((e) => e.nama);
}

/**
 * Hitung total gizi dari daftar pasangan { nama, gram }.
 * @param {unknown} pasangan
 * @returns {HasilGiziHitung}
 */
export function giziHitung(pasangan) {
  if (!Array.isArray(pasangan) || pasangan.length === 0) {
    throw new Error('Pasangan porsi harus array berisi { nama, gram }, contoh: [{ nama: "nasi putih", gram: 200 }].');
  }
  /** @type {RincianPorsi[]} */
  const rincian = [];
  let kalori = 0;
  let protein = 0;
  let lemak = 0;
  let karbo = 0;
  for (const baris of pasangan) {
    const p = /** @type {{ nama?: unknown, gram?: unknown }} */ (baris);
    const q = norm(p.nama);
    const item = cariPangan(q);
    if (!q || !item) {
      throw new Error(
        `Pangan "${String(p.nama ?? '')}" tidak ada di tabel gizi. Contoh yang ada: ${CONTOH_PANGAN.join(', ')}.`,
      );
    }
    const gram = Number(p.gram);
    if (!Number.isFinite(gram) || gram <= 0) {
      throw new Error(`Porsi gram untuk "${item.nama}" harus angka lebih dari 0.`);
    }
    const f = gram / 100;
    kalori += item.kalori * f;
    protein += item.protein * f;
    lemak += item.lemak * f;
    karbo += item.karbo * f;
    rincian.push({
      nama: item.nama,
      gram,
      kalori: bulat1(item.kalori * f),
      protein: bulat1(item.protein * f),
      lemak: bulat1(item.lemak * f),
      karbo: bulat1(item.karbo * f),
    });
  }
  return {
    total: {
      kalori: bulat1(kalori),
      protein: bulat1(protein),
      lemak: bulat1(lemak),
      karbo: bulat1(karbo),
    },
    rincian,
  };
}

// --- Panduan pertolongan pertama (#115) ---

/** @typedef {{ kondisi: string, langkah: string[], hatiHati?: string, keIGD: string }} PanduanP3K */

/** @type {PanduanP3K[]} */
export const PANDUAN_P3K = [
  {
    kondisi: 'luka potong',
    langkah: [
      'Cuci tangan dengan sabun sebelum menolong.',
      'Tekan luka dengan kain bersih sampai berdarah berhenti (5-10 menit).',
      'Bilas luka dengan air mengalir bersih, lalu tutup dengan perban steril.',
      'Angkat bagian terluka lebih tinggi dari jantung bila memungkinkan.',
    ],
    hatiHati: 'Jangan mencabut benda yang tertancap di luka; stabilkan saja dan segera ke fasilitas kesehatan.',
    keIGD: 'Bawa ke IGD bila darah tidak berhenti setelah 10-15 menit ditekan, luka menganga dalam, atau akibat benda berkarat.',
  },
  {
    kondisi: 'luka bakar',
    langkah: [
      'Alirkan air bersih suhu ruang ke luka selama 15-20 menit.',
      'Lepaskan cincin atau jam sebelum area membengkak.',
      'Tutup luka dengan kain bersih tidak berbulu atau perban steril.',
      'Jaga area luka agar tidak tertekan atau tergesek.',
    ],
    hatiHati: 'Jangan oles odol, mentega, atau minyak; jangan pecahkan lepuh; jangan tempelkan es langsung ke kulit.',
    keIGD: 'Bawa ke IGD bila luka luas, di wajah/tangan/kelamin, melepuh besar, atau akibat listrik dan bahan kimia.',
  },
  {
    kondisi: 'tersedak',
    langkah: [
      'Tanya "Anda tersedak?" — bila masih bisa batuk, biarkan ia batuk kuat.',
      'Bila tidak bisa bicara atau batuk, beri 5 tepukan kuat di antara tulang belikat.',
      'Lanjutkan Heimlich: berdiri di belakang korban, kepalan tangan di atas pusar, tekan ke dalam-atas 5 kali.',
      'Ulangi siklus 5 tepukan punggung dan 5 tekanan perut sampai benda keluar.',
      'Bila korban pingsan, mulai resusitasi jantung paru dan segera minta bantuan.',
    ],
    hatiHati: 'Tekanan perut jangan di tulang rusuk atau area lambung; untuk bayi pakai tepukan punggung dan tekanan dada, bukan Heimlich penuh.',
    keIGD: 'Panggil IGD atau 119 bila benda tidak keluar, korban pingsan, atau sesak terus berlanjut.',
  },
  {
    kondisi: 'pingsan',
    langkah: [
      'Baringkan korban di permukaan datar yang aman.',
      'Longgarkan pakaian ketat dan tinggikan kaki 20-30 cm.',
      'Miringkan kepala bila korban muntah agar jalan napas terbuka.',
      'Periksa napas; bila tidak bernapas, mulai resusitasi jantung paru.',
      'Biarkan korban bangun perlahan dan jangan buru-buru berdiri.',
    ],
    hatiHati: 'Jangan memberi makan atau minum saat korban belum sadar penuh; jangan menyiram air ke wajah.',
    keIGD: 'Bawa ke IGD bila pingsan berulang, lebih dari 1-2 menit, ada cedera kepala, atau korban hamil dan punya riwayat sakit jantung.',
  },
  {
    kondisi: 'perdarahan hebat',
    langkah: [
      'Pakai sarung tangan atau plastik bersih bila tersedia.',
      'Tekan kuat luka dengan kain bersih secara terus-menerus.',
      'Tambah lapisan kain di atasnya bila tembus; jangan lepas tekanan.',
      'Baringkan korban dan tinggikan bagian tubuh yang berdarah.',
      'Segera hubungi layanan darurat 119.',
    ],
    hatiHati: 'Jangan melepas kain yang sudah jenuh darah — timbun lapisan baru di atasnya.',
    keIGD: 'Selalu antar ke IGD bila darah memancar, tidak berhenti 10 menit, atau korban pucat dan lemas.',
  },
  {
    kondisi: 'keseleo',
    langkah: [
      'Istirahatkan anggota tubuh yang keseleo; jangan dipakai bergerak dulu.',
      'Kompres es yang dibungkus kain 15-20 menit, ulangi tiap 2-3 jam.',
      'Balut dengan perban elas yang tidak terlalu kencang.',
      'Tinggikan anggota tubuh untuk mengurangi bengkak.',
    ],
    hatiHati: 'Jangan pijat atau tempelkan es langsung ke kulit; jangan paksa berjalan saat nyeri hebat.',
    keIGD: 'Bawa ke IGD bila tidak bisa digerakkan sama sekali, bengkak parah, ada bunyi "krek" saat cedera, atau nyeri tak membaik.',
  },
  {
    kondisi: 'hidung berdarah',
    langkah: [
      'Duduk dengan badan sedikit condong ke depan.',
      'Jepit bagian lunak hidung (bukan tulang) 10 menit tanpa dilepas.',
      'Bernapas lewat mulut dan jangan menengadah.',
      'Tempelkan kompres dingin di pangkal hidung atau pipi.',
      'Setelah berhenti, jangan mengupil atau beraktivitas berat beberapa jam.',
    ],
    hatiHati: 'Jangan menengadah — darah tertelan dan memicu muntah; jangan menyekupas gumpalan darah segera.',
    keIGD: 'Bawa ke IGD bila darah tidak berhenti 20 menit, sangat deras, terjadi setelah kecelakaan, atau penderita penggumpalan darah.',
  },
  {
    kondisi: 'gigitan ular',
    langkah: [
      'Jauhkan korban dari ular; jangan usir dengan mengejar.',
      'Tenangkan korban dan imobilisasi anggota tubuh seperti patah tulang.',
      'Lepaskan cincin, jam, dan pakaian ketat sebelum bengkak.',
      'Baringkan korban dengan posisi luka lebih rendah dari jantung.',
      'Segera antar ke rumah sakit untuk mendapatkan antivenom.',
    ],
    hatiHati: 'Jangan menyedot racun, memotong luka, membebat seperti tourniquet yang sangat kencang, atau membakar luka.',
    keIGD: 'Selalu ke IGD secepatnya; catat warna dan bentuk ular dari jarak aman atau fotonya bila memungkinkan.',
  },
  {
    kondisi: 'keracunan makanan',
    langkah: [
      'Hentikan konsumsi makanan yang dicurigai dan simpan sisanya.',
      'Minum air putih bertahap untuk mencegah dehidrasi akibat muntah dan diare.',
      'Istirahat dan makan makanan lunak setelah mual mereda.',
      'Catat gejala, jam kejadian, dan jenis makanan untuk petugas medis.',
    ],
    hatiHati: 'Jangan sembarangan minum obat antidiare atau pemuntah tanpa saran tenaga medis.',
    keIGD: 'Bawa ke IGD bila muntah tak berhenti, ada tanda dehidrasi (bibir kering, jarang kencing), darah pada muntah atau tinja, atau dicurigai keracunan jamur dan ikan laut.',
  },
  {
    kondisi: 'kram',
    langkah: [
      'Hentikan aktivitas dan istirahatkan otot yang kram.',
      'Regangkan otot perlahan: kram betis ditarik ujung kakinya ke arah lutut.',
      'Pijat lembut otot dan kompres hangat untuk merelaksasi.',
      'Minum air putih atau cairan elektrolit.',
    ],
    hatiHati: 'Jangan tarik atau tekuk otot dengan paksa secara mendadak.',
    keIGD: 'Segera ke IGD bila kram hebat tak membaik lebih dari 1 jam, disertai kelemahan, bengkak, atau kulit berubah warna, atau terjadi saat berenang.',
  },
  {
    kondisi: 'sengatan panas',
    langkah: [
      'Pindahkan korban ke tempat teduh dan sejuk.',
      'Lepaskan pakaian tebal dan dinginkan dengan lap basah atau kipas angin.',
      'Beri sedikit air sejuk bila korban sadar dan mampu menelan.',
      'Pantau kesadaran korban terus-menerus.',
    ],
    hatiHati: 'Jangan memberi minum bila korban bingung atau pingsan karena bisa tersedak.',
    keIGD: 'Panggil IGD atau 119 bila suhu badan sangat tinggi, korban bingung, kejang, atau pingsan — itu tanda heatstroke yang darurat.',
  },
];

export const DISCLAIMER_P3K =
  'Panduan ini bersifat edukasi umum dan bukan pengganti medis profesional; dalam keadaan darurat segera hubungi tenaga medis atau layanan 119.';

/**
 * Cari panduan pertolongan pertama (cocok persis dulu, lalu substring dua arah).
 * @param {unknown} kondisi
 * @returns {PanduanP3K | null}
 */
export function pertolonganPertama(kondisi) {
  const q = norm(kondisi);
  if (!q) return null;
  const langsung = PANDUAN_P3K.find((e) => norm(e.kondisi) === q);
  if (langsung) return { ...langsung };
  return (
    PANDUAN_P3K.find((e) => norm(e.kondisi).includes(q) || q.includes(norm(e.kondisi))) || null
  );
}

/** @returns {string[]} */
export function p3kList() {
  return PANDUAN_P3K.map((e) => e.kondisi);
}

// --- Program olahraga harian (#118) ---

/** @typedef {{ label: string, pemanasan: number, pendinginan: number, pushUp: number, squat: number, plankDetik: number, jumpingJack: number, kardioMenit: number, jalanMenit: number }} LevelOlahraga */
/** @typedef {{ pemula: LevelOlahraga, menengah: LevelOlahraga, lanjut: LevelOlahraga }} PetaLevelOlahraga */
/** @typedef {{ hari: number, fokus: string, pemanasan: string, latihan: string[], pendinginan: string, hidrasi: string }} HariOlahraga */
/** @typedef {{ level: 'pemula' | 'menengah' | 'lanjut', label: string, jumlahHari: number, repetisi: { pushUp: number, squat: number, plankDetik: number, jumpingJack: number }, catatanHidrasi: string, jadwal: HariOlahraga[] }} HasilProgramOlahraga */

/** @type {PetaLevelOlahraga} */
export const LEVEL_OLAHRAGA = {
  pemula: {
    label: 'Pemula',
    pemanasan: 5,
    pendinginan: 5,
    pushUp: 8,
    squat: 10,
    plankDetik: 20,
    jumpingJack: 20,
    kardioMenit: 15,
    jalanMenit: 20,
  },
  menengah: {
    label: 'Menengah',
    pemanasan: 8,
    pendinginan: 6,
    pushUp: 15,
    squat: 20,
    plankDetik: 40,
    jumpingJack: 30,
    kardioMenit: 20,
    jalanMenit: 30,
  },
  lanjut: {
    label: 'Lanjut',
    pemanasan: 10,
    pendinginan: 8,
    pushUp: 25,
    squat: 35,
    plankDetik: 60,
    jumpingJack: 50,
    kardioMenit: 30,
    jalanMenit: 40,
  },
};

const LEVEL_ALIASES = {
  pemula: 'pemula',
  beginner: 'pemula',
  baru: 'pemula',
  dasar: 'pemula',
  menengah: 'menengah',
  intermediate: 'menengah',
  sedang: 'menengah',
  lanjut: 'lanjut',
  advanced: 'lanjut',
  mahir: 'lanjut',
};

/** Siklus fokus 7 hari; hari ke-7 selalu istirahat aktif. */
const FOKUS_MINGGUAN = ['kardio', 'dada', 'kaki', 'inti', 'kardio', 'kaki', 'istirahat aktif'];

/**
 * @param {unknown} level
 * @returns {'pemula' | 'menengah' | 'lanjut' | null}
 */
export function resolveLevel(level) {
  const key = String(level ?? '').trim().toLowerCase();
  return /** @type {'pemula' | 'menengah' | 'lanjut' | null} */ (LEVEL_ALIASES[key] ?? null);
}

/**
 * @param {string} fokus
 * @param {LevelOlahraga} lv
 * @returns {string[]}
 */
function latihanHarian(fokus, lv) {
  if (fokus === 'kardio') {
    return [
      `Jumping jack ${lv.jumpingJack}×`,
      `Lari atau jalan cepat ${lv.kardioMenit} menit`,
      `Squat ${lv.squat}×`,
    ];
  }
  if (fokus === 'dada') {
    return [
      `Push-up ${lv.pushUp}×`,
      `Push-up inklin ${Math.max(5, Math.round(lv.pushUp / 2))}×`,
      `Plank ${lv.plankDetik} detik`,
    ];
  }
  if (fokus === 'kaki') {
    return [
      `Squat ${lv.squat}×`,
      `Lunge ${Math.max(5, Math.round(lv.squat / 2))}× per kaki`,
      `Calf raise ${lv.squat}×`,
    ];
  }
  if (fokus === 'inti') {
    return [
      `Plank ${lv.plankDetik} detik`,
      `Sit-up ${Math.max(8, lv.pushUp)}×`,
      `Dead bug ${Math.max(8, lv.pushUp)}× per sisi`,
    ];
  }
  return [`Jalan santai ${lv.jalanMenit} menit`, `Peregangan ringan 10 menit`];
}

/**
 * Jadwal olahraga harian sesuai level, fokus berganti per hari.
 * @param {unknown} level
 * @param {{ hari?: number | null }} [opts]
 * @returns {HasilProgramOlahraga}
 */
export function programOlahraga(level, { hari = 7 } = {}) {
  const key = resolveLevel(level);
  if (!key) {
    throw new Error(`Level "${String(level ?? '')}" tidak dikenal. Pilihan: pemula, menengah, lanjut.`);
  }
  const jumlahHari = Number(hari ?? 7);
  if (!Number.isInteger(jumlahHari) || jumlahHari < 1 || jumlahHari > 14) {
    throw new Error('Jumlah hari harus angka 1-14.');
  }
  const lv = LEVEL_OLAHRAGA[key];
  /** @type {HariOlahraga[]} */
  const jadwal = [];
  for (let i = 0; i < jumlahHari; i++) {
    const fokus = FOKUS_MINGGUAN[i % FOKUS_MINGGUAN.length];
    jadwal.push({
      hari: i + 1,
      fokus,
      pemanasan: `Pemanasan ${lv.pemanasan} menit: lari di tempat, ayun lengan, peregangan dinamis.`,
      latihan: latihanHarian(fokus, lv),
      pendinginan: `Pendinginan ${lv.pendinginan} menit: jalan pelan dan peregangan statis.`,
      hidrasi: 'Minum 1-2 gelas air putih selama dan sesudah latihan.',
    });
  }
  return {
    level: key,
    label: lv.label,
    jumlahHari,
    repetisi: {
      pushUp: lv.pushUp,
      squat: lv.squat,
      plankDetik: lv.plankDetik,
      jumpingJack: lv.jumpingJack,
    },
    catatanHidrasi: 'Minum air putih 200-250 ml setiap 15-20 menit latihan; jangan menunggu haus.',
    jadwal,
  };
}
