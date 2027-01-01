// Eksperimen sains anak lokal (data tanam, tanpa jaringan): eksperimen
// sederhana dari bahan rumah + langkah aman + penjelasan singkat.
// Dipakai command .sains [kategori|acak].

export const SAINS_KATEGORI = {
  fisika: 'Fisika',
  kimia: 'Kimia',
  biologi: 'Biologi',
  udara: 'Udara & cuaca',
};

const KATEGORI_ALIASES = {
  fisika: 'fisika',
  physics: 'fisika',
  gerak: 'fisika',
  kimia: 'kimia',
  chemistry: 'kimia',
  biologi: 'biologi',
  bio: 'biologi',
  tumbuhan: 'biologi',
  udara: 'udara',
  cuaca: 'udara',
  air: 'udara',
};

export const EKSPERIMEN = [
  {
    kategori: 'fisika',
    nama: 'Bola menggelinding menuruni bidang miring',
    bahan: ['papan/buku tebal', 'bola kecil', 'tumpukan buku'],
    langkah: [
      'Susun buku jadi tangga kecil.',
      'Sandarkan papan jadi bidang miring.',
      'Lepaskan bola dari atas dan ukur waktu sampai bawah.',
      'Ulangi dengan kemiringan berbeda dan bandingkan waktunya.',
    ],
    penjelasan: 'Semakin curam bidang, gaya tarik bumi mempercepat bola lebih besar.',
    aman: ['Pasang bidang stabil agar tidak roboh.', 'Main jauh dari kaca.'],
  },
  {
    kategori: 'fisika',
    nama: 'Gantung benda dengan neraca sederhana',
    bahan: ['penggaris', 'benang', '2 gelas plastik', 'koin'],
    langkah: [
      'Ikat benang di kedua ujung penggaris.',
      'Gantung penggaris di tengah sampai seimbang.',
      'Letakkan koin di gelas kiri dan kanan.',
      'Cari posisi seimbang untuk jumlah koin berbeda.',
    ],
    penjelasan: 'Tuas seimbang saat beban kali jarak di dua sisi sama besar.',
    aman: ['Gunakan gelas plastik, bukan kaca.'],
  },
  {
    kategori: 'kimia',
    nama: 'Gunung meletus soda kue',
    bahan: ['soda kue', 'cuka', 'gelas', 'pewarna makanan'],
    langkah: [
      'Isi gelas dengan 2 sendok soda kue.',
      'Tambahkan 2-3 tetes pewarna.',
      'Tuang cuka perlahan dan amati busanya.',
      'Catat perbedaan bila cuka ditambah sedikit atau banyak.',
    ],
    penjelasan: 'Soda kue (basa) dan cuka (asam) bereaksi memproduksi gas karbon dioksida.',
    aman: ['Jangan tutup gelas saat bereaksi.', 'Cuci tangan setelah selesai.'],
  },
  {
    kategori: 'kimia',
    nama: 'Susu warna-warni',
    bahan: ['susu cair', 'piring datar', 'pewarna makanan', 'sabun cuci piring', 'cotton bud'],
    langkah: [
      'Tuang susu ke piring sampai dasarnya tertutup.',
      'Teteskan pewarna di beberapa titik.',
      'Sentuh permukaan susu dengan cotton bud berisi sabun.',
      'Amati warna bergerak menjauh dari titik sentuh.',
    ],
    penjelasan: 'Sabun menurunkan tegangan permukaan susu sehingga pewarna ikut bergerak.',
    aman: ['Jangan minum susu eksperimen.'],
  },
  {
    kategori: 'biologi',
    nama: 'Kacang hijau tumbuh di kapas',
    bahan: ['kacang hijau', 'kapas', 'gelas bening', 'air'],
    langkah: [
      'Basahi kapas, letakkan di dasar gelas.',
      'Taruh 3-5 biji kacang di atas kapas.',
      'Letakkan di tempat terang dan jaga kapas tetap lembap.',
      'Gambar pertumbuhan setiap hari selama seminggu.',
    ],
    penjelasan: 'Biji berkecambah memakai cadangan makanan di dalamnya sebelum daun muncul.',
    aman: ['Cuci tangan setelah menyentuh air dan biji.'],
  },
  {
    kategori: 'biologi',
    nama: 'Daun berubah warna',
    bahan: ['daun hijau segar', 'gelas bening', 'air panas hangat (bukan mendidih)'],
    langkah: [
      'Masukkan daun ke gelas bening.',
      'Tuang air hangat sampai daun terendam.',
      'Dinginkan ke suhu ruang, biarkan 1-2 jam.',
      'Amati gelembung kecil di permukaan daun.',
    ],
    penjelasan: 'Gelembung adalah oksigen dari proses fotosintesis dan udara di permukaan daun.',
    aman: ['Minta bantuan orang dewasa saat menuang air hangat.'],
  },
  {
    kategori: 'udara',
    nama: 'Balon naik di botol hangat',
    bahan: ['botol plastik kosong', 'balon', 'air hangat (bukan mendidih)', 'wadah besar'],
    langkah: [
      'Kosongkan botol, tiriskan.',
      'Celup botol ke wadah air hangat 1-2 menit.',
      'Pasang balon di mulut botol.',
      'Amati balon mengembang, lalu masukkan botol ke air dingin.',
    ],
    penjelasan: 'Udara di dalam botol memuai saat hangat dan menyusut saat dingin.',
    aman: ['Gunakan air hangat, bukan mendidih.', 'Pegang botol dengan lap.'],
  },
  {
    kategori: 'udara',
    nama: 'Hujan di dalam gelas',
    bahan: ['gelas bening', 'air panas hangat', 'piring/penutup', 'es batu'],
    langkah: [
      'Isi gelas dengan air hangat setinggi 2-3 cm.',
      'Tutup gelas dengan piring datar.',
      'Letakkan es batu di atas piring.',
      'Amati titik air turun di bagian dalam gelas.',
    ],
    penjelasan: 'Uap air mengembun ketika bertemu permukaan dingin, seperti siklus hujan.',
    aman: ['Minta bantuan orang dewasa untuk air hangat dan es.'],
  },
];

export function resolveKategori(input) {
  const key = String(input ?? '').trim().toLowerCase();
  return KATEGORI_ALIASES[key] || null;
}

export function listKategori() {
  return Object.entries(SAINS_KATEGORI).map(([key, label]) => ({
    key,
    label,
    jumlah: EKSPERIMEN.filter((e) => e.kategori === key).length,
  }));
}

/**
 * Pilih eksperimen acak; kategori null = semua kategori.
 * @param {string | null} [kategori]
 * @param {() => number} [rand]
 */
export function randomEksperimen(kategori = null, rand = Math.random) {
  let key = null;
  if (kategori !== null && kategori !== undefined && String(kategori).trim() !== '') {
    key = resolveKategori(kategori);
    if (!key) return null;
  }
  const pool = key ? EKSPERIMEN.filter((e) => e.kategori === key) : EKSPERIMEN;
  if (!pool.length) return null;
  const idx = Math.max(0, Math.min(pool.length - 1, Math.floor(rand() * pool.length)));
  return structuredClone(pool[idx]);
}

/** Format eksperimen untuk balasan chat. */
export function formatEksperimen(item) {
  if (!item) return '';
  const label = SAINS_KATEGORI[item.kategori] || item.kategori;
  const bahan = item.bahan.map((b, i) => `${i + 1}. ${b}`).join('\n');
  const langkah = item.langkah.map((l, i) => `${i + 1}. ${l}`).join('\n');
  const aman = item.aman.map((a) => `• ${a}`).join('\n');
  return (
    `🔬 *${item.nama}*\n_Kategori: ${label}_\n\n` +
    `🧺 *Bahan*\n${bahan}\n\n` +
    `📋 *Langkah*\n${langkah}\n\n` +
    `💡 *Kenapa bisa?*\n${item.penjelasan}\n\n` +
    `⚠️ *Aman*\n${aman}`
  );
}
