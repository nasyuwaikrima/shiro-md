// Generator pantun & puisi lokal (tanpa jaringan): template rima + pilihan tema.
// Pantun disusun dari sampiran (2 baris) dan isi (2 baris) yang rima akhirnya
// cocok per paket rima (baris 1=3, baris 2=4). Puisi bebas memakai template
// 4 baris per tema. Semua pilihan menerima rand yang bisa diinjeksi untuk test.

export const PANTUN_THEMES = {
  cinta: 'Cinta',
  persahabatan: 'Persahabatan',
  sekolah: 'Sekolah',
  alam: 'Alam',
  lucu: 'Lucu',
  nasihat: 'Nasihat',
};

const THEME_ALIASES = {
  cinta: 'cinta',
  kasih: 'cinta',
  sayang: 'cinta',
  pacar: 'cinta',
  love: 'cinta',
  persahabatan: 'persahabatan',
  sahabat: 'persahabatan',
  teman: 'persahabatan',
  friendship: 'persahabatan',
  sekolah: 'sekolah',
  belajar: 'sekolah',
  murid: 'sekolah',
  guru: 'sekolah',
  alam: 'alam',
  nature: 'alam',
  lingkungan: 'alam',
  lucu: 'lucu',
  humor: 'lucu',
  lawak: 'lucu',
  nasihat: 'nasihat',
  motivasi: 'nasihat',
  semangat: 'nasihat',
  bijak: 'nasihat',
};

export const PANTUN_MAX_BATCH = 5;

const SAMPIRAN = {
  'ai-an': [
    ['Pagi cerah di tepi pantai', 'Ombak biru menyapa awan'],
    ['Perahu nelayan berlayar di sungai', 'Membawa harapan menuju pelabuhan'],
    ['Cahaya pagi menyapa pantai', 'Angin sejuk menyentuh badan'],
  ],
  'ang-i': [
    ['Langit biru penuh bintang terang', 'Angin semilir membelai pagi'],
    ['Sawah hijau terbentang lapang', 'Burung pipit terbang ke sana kemari'],
    ['Malam cerah bintang bertabur terang', 'Suasana sunyi menyapa hari'],
  ],
  'u-a': [
    ['Tegar batu diterjang waktu', 'Tetap kokoh menjaga raga'],
    ['Ilmu dicari sepanjang waktu', 'Agar hidup bijaksana dan berwibawa'],
    ['Duduk termenung memandang batu', 'Menikmati senja di desa'],
  ],
  'ar-a': [
    ['Rajin belajar agar menjadi pintar', 'Ilmu berguna sepanjang masa'],
    ['Bila berjalan melewati pasar', 'Bawa bekal untuk keluarga'],
    ['Jangan malas bila ingin pintar', 'Belajarlah demi masa depan keluarga'],
  ],
};

const PANTUN_ISI = {
  cinta: {
    'ai-an': [
      ['Cintaku tumbuh di tepi pantai', 'Menanti dirimu datang dengan harapan'],
      ['Kicau burung terdengar di tepi pantai', 'Menyapa hati yang penuh kerinduan'],
    ],
    'ang-i': [
      ['Cahaya matamu terasa terang', 'Menerangi hati setiap pagi'],
      ['Kasihmu kepadaku terasa lapang', 'Membuat hidupku penuh janji'],
    ],
    'u-a': [
      ['Cintaku padamu tulus selalu', 'Kurawat dengan sepenuh jiwa'],
      ['Aku setia menemanimu di waktu', 'Menjaga cinta kita selamanya'],
    ],
    'ar-a': [
      ['Cintaku kepadamu terasa besar', 'Mewarnai hari-hariku penuh bahagia'],
      ['Kesetiaan cinta bukan sekadar pintar', 'Tapi hadir setiap saat untuk keluarga'],
    ],
  },
  persahabatan: {
    'ai-an': [
      ['Sahabat sejati tak lupa di pantai', 'Selalu ada saat dibutuhkan teman'],
      ['Tawa kita terdengar di tepi sungai', 'Menjadi kenangan indah di masa depan'],
    ],
    'ang-i': [
      ['Persahabatan kita tetap tenang', 'Menemani langkah di setiap pagi'],
      ['Kita berbagi cerita penuh senang', 'Saling menguatkan di kala sunyi'],
    ],
    'u-a': [
      ['Sahabat sejati takkan berlalu', 'Menyimpan kenangan indah selamanya'],
      ['Kubuka pintu tuk teman satu', 'Berbagi cerita sepanjang masa'],
    ],
    'ar-a': [
      ['Persahabatan tulus terasa besar', 'Tumbuh subur dalam suka dan duka'],
      ['Kau selalu hadir saat aku belajar', 'Menyemangati langkahku demi cita-cita'],
    ],
  },
  sekolah: {
    'ai-an': [
      ['Belajar rajin agar pandai', 'Meraih cita-cita dengan harapan'],
      ['Ujian dilalui dengan santai', 'Hasil kerja keras penuh harapan'],
    ],
    'ang-i': [
      ['Ruang kelas terasa lapang', 'Murid menyimak pelajaran pagi'],
      ['Suasana belajar penuh senang', 'Menuntut ilmu setiap hari'],
    ],
    'u-a': [
      ['Ilmu kucari dengan semangat guru', 'Demi masa depan dan cita-cita'],
      ['Kubaca buku sampai paham waktu', 'Agar nilai ujian memuaskan semua'],
    ],
    'ar-a': [
      ['Bermimpilah setinggi mungkin dan pintar', 'Raih cita-cita dengan sepenuh tenaga'],
      ['Guru mendidik dengan sabar', 'Agar muridnya sukses dan bahagia'],
    ],
  },
  alam: {
    'ai-an': [
      ['Pohon melambai di tepi pantai', 'Udara segar menyapa badan'],
      ['Air jernih mengalir di sungai', 'Menghidupi ladang dan tanaman'],
    ],
    'ang-i': [
      ['Hamparan sawah hijau terbentang', 'Menyambut sinar mentari pagi'],
      ['Gunung menjulang tinggi dan tenang', 'Dihiasi kabut tipis di pagi'],
    ],
    'u-a': [
      ['Alam menyimpan keindahan yang satu', 'Patut kita jaga bersama-sama'],
      ['Gemuruh ombak memecah batu', 'Berpadu dengan angin di desa'],
    ],
    'ar-a': [
      ['Pohon rindang tumbuh di hutan besar', 'Menjadi paru-paru dunia'],
      ['Petani menanam padi dengan sabar', 'Agar panen melimpah dan sejahtera'],
    ],
  },
  lucu: {
    'ai-an': [
      ['Aku jalan-jalan ke tepi pantai', 'Ketemu teman malah lupa nama panggilan'],
      ['Sepeda kukayuh sepanjang pantai', 'Rantai lepas di tengah jalan'],
    ],
    'ang-i': [
      ['Kucingku mengeong keras dan senang', 'Minta makan sepanjang pagi'],
      ['Ayam berkokok keras di saat tenang', 'Membangunkan aku di pagi'],
    ],
    'u-a': [
      ['Aku tertawa melihat tingkahmu', 'Membuat hariku terasa ceria'],
      ['Tingkah konyolmu bikin aku tertawa selalu', 'Menghibur semua orang di desa'],
    ],
    'ar-a': [
      ['Teman-temanku kata orang pintar', 'Tapi aku lupa cara membaca'],
      ['Masuk kelas dengan niat belajar dan sabar', 'Ternyata hari ini libur, rasanya bahagia'],
    ],
  },
  nasihat: {
    'ai-an': [
      ['Kesabaran tumbuh dari hati yang damai', 'Kebaikan kecil membawa harapan'],
      ['Jangan cemas saat jalanmu tak ramai', 'Teruslah melangkah dan tanam kebaikan'],
    ],
    'ang-i': [
      ['Hati tenang bila pikiran terang', 'Langkahmu akan terarah setiap hari'],
      ['Ilmu membuat wawasanmu makin lapang', 'Jadilah pribadi yang peduli'],
    ],
    'u-a': [
      ['Hargai waktu, jangan menunda selalu', 'Kerjakan tugasmu dengan tulus dan cinta'],
      ['Tetaplah jujur walau tak dilihat gurumu', 'Karena kejujuran adalah cermin jiwa'],
    ],
    'ar-a': [
      ['Jadilah orang yang sabar dan pintar', 'Bantu sesama dengan sepenuh jiwa'],
      ['Jangan menyerah saat masalah terasa besar', 'Yakinlah diri mampu melewati semuanya'],
    ],
  },
};

const PUISI = {
  cinta: [
    {
      title: 'Tentang Kamu',
      lines: [
        'Kamu datang seperti pagi yang tenang',
        'Membawa hangat yang tak kuminta',
        'Setiap detik terasa lebih berarti',
        'Saat namamu ada dalam doa',
      ],
    },
    {
      title: 'Sebelum Tidur',
      lines: [
        'Kutitipkan rindu pada malam',
        'Semoga angin menyampaikannya',
        'Aku menunggu tanpa gelisah',
        'Karena hatiku sudah memilihmu',
      ],
    },
  ],
  persahabatan: [
    {
      title: 'Teman Seperjalanan',
      lines: [
        'Kita bertemu di jalan yang tak terduga',
        'Lalu berjalan berdampingan',
        'Tawa sederhana menjadi kenangan',
        'Yang tak mudah dilupakan',
      ],
    },
    {
      title: 'Saat Sulit',
      lines: [
        'Kamu hadir tanpa diminta',
        'Mendengar tanpa menghakimi',
        'Persahabatan bukan soal banyaknya kata',
        'Tapi tentang siapa yang tetap tinggal',
      ],
    },
  ],
  sekolah: [
    {
      title: 'Ruang Kelas',
      lines: [
        'Papan tulis menyimpan banyak cerita',
        'Pensil menari di atas kertas',
        'Setiap pelajaran adalah jendela',
        'Menuju dunia yang lebih luas',
      ],
    },
    {
      title: 'Cita-Cita',
      lines: [
        'Aku menulis mimpi di halaman buku',
        'Menjaganya dengan belajar tiap hari',
        'Langkah kecil memang terlihat biasa',
        'Tapi tetap membawaku maju',
      ],
    },
  ],
  alam: [
    {
      title: 'Pagi di Lembah',
      lines: [
        'Kabut tipis menyentuh pucuk daun',
        'Matahari bangun perlahan',
        'Sungai bernyanyi tanpa lelah',
        'Mengajak bumi bernapas lega',
      ],
    },
    {
      title: 'Hujan',
      lines: [
        'Awan kelabu menumpahkan air',
        'Tanah menyerapnya dengan sabar',
        'Setelah hujan ada bau tanah',
        'Yang selalu terasa seperti pulang',
      ],
    },
  ],
  lucu: [
    {
      title: 'Bangun Kesekolah',
      lines: [
        'Alarm berbunyi lima kali',
        'Aku pura-pura masih tidur',
        'Ibu memanggil dari dapur',
        'Akhirnya aku berlari dengan satu sepatu',
      ],
    },
    {
      title: 'Dompet',
      lines: [
        'Kuperiksa dompet pagi ini',
        'Hanya ada struk dan harapan',
        'Semoga rezeki cepat datang',
        'Sebelum perutku ikut berteriak',
      ],
    },
  ],
  nasihat: [
    {
      title: 'Langkah',
      lines: [
        'Jangan tergesa mengejar hasil',
        'Proses juga butuh waktu',
        'Setiap usaha kecil yang konsisten',
        'Akan terlihat besar nanti',
      ],
    },
    {
      title: 'Tenang',
      lines: [
        'Tarik napas, hari masih panjang',
        'Tidak semua harus selesai sekarang',
        'Yang penting kamu terus melangkah',
        'Dengan cara yang kamu mampu',
      ],
    },
  ],
};

function pick(list, rand = Math.random) {
  const n = list.length;
  const i = Math.max(0, Math.min(n - 1, Math.floor(rand() * n)));
  return list[i];
}

export function resolvePantunTheme(input) {
  const key = String(input ?? '').trim().toLowerCase();
  return THEME_ALIASES[key] || null;
}

export function listPantunThemes() {
  return Object.entries(PANTUN_THEMES).map(([key, label]) => ({ key, label }));
}

function randomTheme(rand) {
  return pick(Object.keys(PANTUN_THEMES), rand);
}

/** Susun satu pantun 4 baris untuk tema tertentu (theme null = acak). */
export function generatePantun(theme = null, rand = Math.random) {
  const key = theme || randomTheme(rand);
  const packs = PANTUN_ISI[key];
  if (!packs) return null;
  const packKey = pick(Object.keys(packs), rand);
  const sampiran = pick(SAMPIRAN[packKey], rand);
  const isi = pick(packs[packKey], rand);
  const lines = [...sampiran, ...isi];
  return {
    type: 'pantun',
    theme: key,
    label: PANTUN_THEMES[key],
    pack: packKey,
    lines,
    text: lines.join('\n'),
  };
}

/** Susun beberapa pantun sekaligus (maks 5). */
export function generatePantunBatch(theme, count = 1, rand = Math.random) {
  const total = Math.max(
    1,
    Math.min(PANTUN_MAX_BATCH, Math.floor(Number(count) || 1)),
  );
  const result = [];
  for (let i = 0; i < total; i++) {
    const poem = generatePantun(theme, rand);
    if (!poem) return null;
    result.push(poem);
  }
  return result;
}

/** Susun satu puisi bebas 4 baris untuk tema tertentu (theme null = acak). */
export function generatePuisi(theme = null, rand = Math.random) {
  const key = theme || randomTheme(rand);
  const pool = PUISI[key];
  if (!pool) return null;
  const poem = pick(pool, rand);
  return {
    type: 'puisi',
    theme: key,
    label: PANTUN_THEMES[key],
    title: poem.title,
    lines: poem.lines,
    text: poem.lines.join('\n'),
  };
}

/** Format pantun untuk balasan chat. */
export function formatPantun(poem) {
  if (!poem) return '';
  const body = poem.lines
    .map((line, i) => (i === 1 || i === 3 ? `> ${line}` : line))
    .join('\n');
  return `📜 *Pantun ${poem.label}*\n\n${body}`;
}

/** Format puisi untuk balasan chat. */
export function formatPuisi(poem) {
  if (!poem) return '';
  const body = poem.lines.map((line) => `> ${line}`).join('\n');
  return `✒️ *${poem.title}*\n_${poem.label}_\n\n${body}`;
}
