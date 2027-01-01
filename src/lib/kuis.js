// Kuis data tanam (tanpa jaringan): bank bendera, ibu kota, sejarah
// Indonesia, sains umum, dan tebak harga rupiah. Satu ronde aktif per chat
// dengan skor, grade, dan pembatalan manual. Dipakai command .kuis / .jawab.

/** @typedef {'bendera'|'ibukota'|'sejarah'|'sains'|'harga'} KuisTopik */

/** @type {Record<KuisTopik, string>} */
export const KUIS_TOPIK = {
  bendera: 'Bendera',
  ibukota: 'Ibu Kota',
  sejarah: 'Sejarah',
  sains: 'Sains',
  harga: 'Harga',
};

/**
 * @typedef {Object} SoalBendera
 * @property {string} negara
 * @property {string} emoji Pasangan regional indicator (bendera).
 * @property {string} ibuKota
 */

/** @type {SoalBendera[]} */
export const BENDERA = [
  { negara: 'Indonesia', emoji: '🇮🇩', ibuKota: 'Jakarta' },
  { negara: 'Jepang', emoji: '🇯🇵', ibuKota: 'Tokyo' },
  { negara: 'Malaysia', emoji: '🇲🇾', ibuKota: 'Kuala Lumpur' },
  { negara: 'Singapura', emoji: '🇸🇬', ibuKota: 'Singapura' },
  { negara: 'Thailand', emoji: '🇹🇭', ibuKota: 'Bangkok' },
  { negara: 'Vietnam', emoji: '🇻🇳', ibuKota: 'Hanoi' },
  { negara: 'Filipina', emoji: '🇵🇭', ibuKota: 'Manila' },
  { negara: 'India', emoji: '🇮🇳', ibuKota: 'New Delhi' },
  { negara: 'Tiongkok', emoji: '🇨🇳', ibuKota: 'Beijing' },
  { negara: 'Korea Selatan', emoji: '🇰🇷', ibuKota: 'Seoul' },
  { negara: 'Arab Saudi', emoji: '🇸🇦', ibuKota: 'Riyadh' },
  { negara: 'Turki', emoji: '🇹🇷', ibuKota: 'Ankara' },
  { negara: 'Mesir', emoji: '🇪🇬', ibuKota: 'Kairo' },
  { negara: 'Uni Emirat Arab', emoji: '🇦🇪', ibuKota: 'Abu Dhabi' },
  { negara: 'Belanda', emoji: '🇳🇱', ibuKota: 'Amsterdam' },
  { negara: 'Jerman', emoji: '🇩🇪', ibuKota: 'Berlin' },
  { negara: 'Prancis', emoji: '🇫🇷', ibuKota: 'Paris' },
  { negara: 'Inggris', emoji: '🇬🇧', ibuKota: 'London' },
  { negara: 'Italia', emoji: '🇮🇹', ibuKota: 'Roma' },
  { negara: 'Spanyol', emoji: '🇪🇸', ibuKota: 'Madrid' },
  { negara: 'Portugal', emoji: '🇵🇹', ibuKota: 'Lisabon' },
  { negara: 'Swiss', emoji: '🇨🇭', ibuKota: 'Bern' },
  { negara: 'Swedia', emoji: '🇸🇪', ibuKota: 'Stockholm' },
  { negara: 'Norwegia', emoji: '🇳🇴', ibuKota: 'Oslo' },
  { negara: 'Rusia', emoji: '🇷🇺', ibuKota: 'Moskow' },
  { negara: 'Amerika Serikat', emoji: '🇺🇸', ibuKota: 'Washington DC' },
  { negara: 'Kanada', emoji: '🇨🇦', ibuKota: 'Ottawa' },
  { negara: 'Meksiko', emoji: '🇲🇽', ibuKota: 'Kota Meksiko' },
  { negara: 'Brasil', emoji: '🇧🇷', ibuKota: 'Brasília' },
  { negara: 'Argentina', emoji: '🇦🇷', ibuKota: 'Buenos Aires' },
  { negara: 'Australia', emoji: '🇦🇺', ibuKota: 'Canberra' },
  { negara: 'Selandia Baru', emoji: '🇳🇿', ibuKota: 'Wellington' },
  { negara: 'Afrika Selatan', emoji: '🇿🇦', ibuKota: 'Pretoria' },
  { negara: 'Nigeria', emoji: '🇳🇬', ibuKota: 'Abuja' },
  { negara: 'Kenya', emoji: '🇰🇪', ibuKota: 'Nairobi' },
];

/**
 * @typedef {Object} SoalIbukota
 * @property {string} negara
 * @property {string} ibuKota
 */

/** @type {SoalIbukota[]} */
export const IBUKOTA = [
  { negara: 'Indonesia', ibuKota: 'Jakarta' },
  { negara: 'Malaysia', ibuKota: 'Kuala Lumpur' },
  { negara: 'Thailand', ibuKota: 'Bangkok' },
  { negara: 'Vietnam', ibuKota: 'Hanoi' },
  { negara: 'Filipina', ibuKota: 'Manila' },
  { negara: 'Myanmar', ibuKota: 'Naypyidaw' },
  { negara: 'Kamboja', ibuKota: 'Phnom Penh' },
  { negara: 'Laos', ibuKota: 'Vientiane' },
  { negara: 'India', ibuKota: 'New Delhi' },
  { negara: 'Pakistan', ibuKota: 'Islamabad' },
  { negara: 'Bangladesh', ibuKota: 'Dhaka' },
  { negara: 'Tiongkok', ibuKota: 'Beijing' },
  { negara: 'Jepang', ibuKota: 'Tokyo' },
  { negara: 'Korea Selatan', ibuKota: 'Seoul' },
  { negara: 'Mongolia', ibuKota: 'Ulaanbaatar' },
  { negara: 'Kazakhstan', ibuKota: 'Astana' },
  { negara: 'Iran', ibuKota: 'Teheran' },
  { negara: 'Arab Saudi', ibuKota: 'Riyadh' },
  { negara: 'Qatar', ibuKota: 'Doha' },
  { negara: 'Turki', ibuKota: 'Ankara' },
  { negara: 'Yunani', ibuKota: 'Atena' },
  { negara: 'Italia', ibuKota: 'Roma' },
  { negara: 'Spanyol', ibuKota: 'Madrid' },
  { negara: 'Portugal', ibuKota: 'Lisabon' },
  { negara: 'Prancis', ibuKota: 'Paris' },
  { negara: 'Belgia', ibuKota: 'Brussel' },
  { negara: 'Belanda', ibuKota: 'Amsterdam' },
  { negara: 'Jerman', ibuKota: 'Berlin' },
  { negara: 'Austria', ibuKota: 'Wina' },
  { negara: 'Polandia', ibuKota: 'Warsawa' },
  { negara: 'Hungaria', ibuKota: 'Budapest' },
  { negara: 'Ceko', ibuKota: 'Praha' },
  { negara: 'Swiss', ibuKota: 'Bern' },
  { negara: 'Swedia', ibuKota: 'Stockholm' },
  { negara: 'Norwegia', ibuKota: 'Oslo' },
  { negara: 'Denmark', ibuKota: 'Kopenhagen' },
  { negara: 'Finlandia', ibuKota: 'Helsinki' },
  { negara: 'Islandia', ibuKota: 'Reykjavik' },
  { negara: 'Rusia', ibuKota: 'Moskow' },
  { negara: 'Ukraina', ibuKota: 'Kyiv' },
  { negara: 'Mesir', ibuKota: 'Kairo' },
  { negara: 'Maroko', ibuKota: 'Rabat' },
  { negara: 'Nigeria', ibuKota: 'Abuja' },
  { negara: 'Kenya', ibuKota: 'Nairobi' },
  { negara: 'Tanzania', ibuKota: 'Dodoma' },
  { negara: 'Afrika Selatan', ibuKota: 'Pretoria' },
  { negara: 'Kanada', ibuKota: 'Ottawa' },
  { negara: 'Meksiko', ibuKota: 'Kota Meksiko' },
  { negara: 'Brasil', ibuKota: 'Brasília' },
  { negara: 'Argentina', ibuKota: 'Buenos Aires' },
  { negara: 'Australia', ibuKota: 'Canberra' },
  { negara: 'Selandia Baru', ibuKota: 'Wellington' },
];

/**
 * @typedef {Object} SoalMcq
 * @property {string} tanya
 * @property {string[]} opsi
 * @property {number} kunci Indeks opsi yang benar (0-2).
 * @property {string} [fakt]
 */

/** @type {SoalMcq[]} */
export const SEJARAH = [
  { tanya: 'Proklamasi Kemerdekaan Indonesia dibacakan pada tanggal...', opsi: ['1 Juni 1945', '17 Agustus 1945', '10 November 1945'], kunci: 1, fakt: 'Proklamasi dibacakan Soekarno di Jalan Pegangsaan Timur 56, Jakarta.' },
  { tanya: 'Sumpah Pemuda diikrarkan pada...', opsi: ['28 Oktober 1928', '20 Mei 1908', '28 Oktober 1945'], kunci: 0, fakt: 'Sumpah Pemuda diikrarkan pada Kongres Pemuda II di Batavia.' },
  { tanya: 'VOC dibubarkan pada tahun...', opsi: ['1795', '1800', '1799'], kunci: 2, fakt: 'VOC resmi bubar karena utang menumpuk dan korupsi pejabatnya.' },
  { tanya: 'Hari Kartini diperingati setiap...', opsi: ['1 Mei', '22 Desember', '21 April'], kunci: 2, fakt: 'R.A. Kartini memperjuangkan pendidikan dan emansipasi perempuan pribumi.' },
  { tanya: 'Peristiwa Rengasdengklok terjadi pada tahun...', opsi: ['1945', '1942', '1948'], kunci: 0, fakt: 'Golongan muda membawa Soekarno dan Hatta ke Rengasdengklok agar proklamasi tidak ditunda.' },
  { tanya: 'Konferensi Meja Bulat di Den Haag menghasilkan...', opsi: ['Pengakuan kedaulatan Indonesia', 'Berdirinya BPUPKI', 'Pembubaran VOC'], kunci: 0, fakt: 'Hasil KMB ditandatangani 2 November 1949; kedaulatan diserahkan 27 Desember 1949.' },
  { tanya: 'Supersemar ditandatangani pada tanggal...', opsi: ['30 September 1965', '11 Maret 1966', '1 Januari 1966'], kunci: 1, fakt: 'Supersemar adalah Surat Perintah Sebelas Maret yang ditandatangani Soekarno.' },
  { tanya: 'Era Reformasi dimulai setelah Soeharto mundur pada tahun...', opsi: ['1996', '1998', '2000'], kunci: 1, fakt: 'Soeharto mengundurkan diri 21 Mei 1998.' },
  { tanya: 'BPUPKI dibentuk oleh pemerintah pendudukan Jepang pada tanggal...', opsi: ['29 April 1945', '17 Agustus 1945', '1 Maret 1945'], kunci: 0 },
  { tanya: 'Kerajaan Islam pertama di Pulau Jawa adalah...', opsi: ['Demak', 'Majapahit', 'Pajajaran'], kunci: 0 },
  { tanya: 'Perjanjian Renville ditandatangani pada tahun...', opsi: ['1946', '1948', '1950'], kunci: 1 },
  { tanya: 'Agresi Militer Belanda II dimulai pada tanggal...', opsi: ['21 Juli 1947', '19 Desember 1948', '17 Agustus 1949'], kunci: 1, fakt: 'Belanda menyerang Yogyakarta 19 Desember 1948 dan menangkap Soekarno-Hatta.' },
  { tanya: 'Pahlawan nasional dari Aceh yang memimpin perang melawan Belanda adalah...', opsi: ['Cut Nyak Dhien', 'Dewi Sartika', 'R.A. Kartini'], kunci: 0 },
  { tanya: 'Majapahit mencapai puncak kejayaan pada masa pemerintahan...', opsi: ['Ken Arok', 'Raden Wijaya', 'Hayam Wuruk'], kunci: 2, fakt: 'Hayam Wuruk memerintah 1350-1389 bersama patih Gajah Mada.' },
  { tanya: 'Sumpah Palapa diucapkan oleh...', opsi: ['Mpu Prapanca', 'Gajah Mada', 'Mpu Tantular'], kunci: 1 },
  { tanya: 'Candi Borobudur dibangun pada masa...', opsi: ['Wangsa Sanjaya', 'Wangsa Syailendra', 'Kerajaan Demak'], kunci: 1, fakt: 'Borobudur dibangun sekitar abad ke-8 sampai ke-9 oleh Wangsa Syailendra.' },
  { tanya: 'Peristiwa Bandung Lautan Api terjadi pada tahun...', opsi: ['1945', '1947', '1946'], kunci: 2, fakt: 'Warga dan TRI membakar Bandung Selatan pada Maret 1946 agar tak dipakai Sekutu.' },
  { tanya: 'Tokoh yang membangkitkan semangat arek-arek Surabaya pada 10 November 1945 adalah...', opsi: ['Bung Tomo', 'Soekarno', 'Sudirman'], kunci: 0 },
  { tanya: 'Rumusan Teks Proklamasi berlangsung di rumah...', opsi: ['Moh. Yamin', 'Sayuti Melik', 'Laksamana Maeda'], kunci: 2, fakt: 'Teks proklamasi diketik Sayuti Melik setelah dirumuskan dini hari di rumah Laksamana Maeda.' },
  { tanya: 'Piagam Jakarta dirumuskan oleh...', opsi: ['Panitia Delapan', 'Panitia Sembilan', 'Komite Nasional'], kunci: 1 },
  { tanya: 'Tanggal 10 November diperingati sebagai...', opsi: ['Hari Pahlawan', 'Hari Kemerdekaan', 'Hari Sumpah Pemuda'], kunci: 0 },
  { tanya: 'Organisasi pergerakan nasional pertama di Indonesia adalah...', opsi: ['Sarekat Islam', 'Indische Partij', 'Budi Utomo'], kunci: 2, fakt: 'Budi Utomo berdiri 20 Mei 1908, kini diperingati sebagai Hari Kebangkitan Nasional.' },
  { tanya: 'Konferensi Asia Afrika 1955 diselenggarakan di kota...', opsi: ['Jakarta', 'Bandung', 'Bogor'], kunci: 1 },
  { tanya: 'Presiden pertama Republik Indonesia adalah...', opsi: ['Moh. Hatta', 'Soeharto', 'Soekarno'], kunci: 2 },
  { tanya: 'Irian Barat resmi dikembalikan ke Indonesia pada tahun...', opsi: ['1949', '1963', '1969'], kunci: 1, fakt: 'Penyerahan Irian Barat dari Belanda berlangsung 1 Mei 1963.' },
  { tanya: 'Perjanjian Linggarjati ditandatangani secara resmi pada tahun...', opsi: ['1947', '1946', '1949'], kunci: 0 },
  { tanya: 'Sidang pertama BPUPKI membahas dasar negara pada...', opsi: ['29 Mei - 1 Juni 1945', '10 - 17 Juli 1945', '22 Juni 1945'], kunci: 0 },
  { tanya: 'Hari Lahir Pancasila diperingati setiap...', opsi: ['17 Agustus', '28 Oktober', '1 Juni'], kunci: 2, fakt: 'Soekarno berpidato tentang dasar negara yang ia namai Pancasila pada 1 Juni 1945.' },
];

/** @type {SoalMcq[]} */
export const SAINS = [
  { tanya: 'Rumus kimia air adalah...', opsi: ['CO2', 'H2O', 'O2'], kunci: 1, fakt: 'Air tersusun dari dua atom hidrogen dan satu atom oksigen.' },
  { tanya: 'Planet terdekat dengan Matahari adalah...', opsi: ['Merkurius', 'Venus', 'Bumi'], kunci: 0 },
  { tanya: 'Proses tumbuhan membuat makanan dengan bantuan cahaya Matahari disebut...', opsi: ['Respirasi', 'Transpirasi', 'Fotosintesis'], kunci: 2 },
  { tanya: 'Percepatan gravitasi di permukaan Bumi kira-kira...', opsi: ['9,8 m/s²', '8,9 m/s²', '12 m/s²'], kunci: 0 },
  { tanya: 'Sel darah yang bertugas mengangkut oksigen adalah...', opsi: ['Sel darah merah', 'Sel darah putih', 'Keping darah'], kunci: 0, fakt: 'Hemoglobin pada sel darah merah mengikat oksigen.' },
  { tanya: 'Gunung tertinggi di dunia adalah...', opsi: ['Kilimanjaro', 'Everest', 'Denali'], kunci: 1, fakt: 'Everest berketinggian 8.848,86 meter di atas permukaan laut.' },
  { tanya: 'Gas yang paling banyak terdapat di atmosfer Bumi adalah...', opsi: ['Oksigen', 'Karbon dioksida', 'Nitrogen'], kunci: 2, fakt: 'Nitrogen mengisi sekitar 78% atmosfer Bumi.' },
  { tanya: 'Lambang kimia emas adalah...', opsi: ['Au', 'Ag', 'Fe'], kunci: 0 },
  { tanya: 'Hewan pemakan tumbuhan disebut...', opsi: ['Karnivora', 'Herbivora', 'Omnivora'], kunci: 1 },
  { tanya: 'Pada tekanan udara permukaan laut, air mendidih pada suhu...', opsi: ['90°C', '120°C', '100°C'], kunci: 2 },
  { tanya: 'Satuan gaya dalam Sistem Internasional (SI) adalah...', opsi: ['Joule', 'Newton', 'Watt'], kunci: 1 },
  { tanya: 'Organel sel yang menjadi pembangkit energi utama adalah...', opsi: ['Mitokondria', 'Ribosom', 'Lisosom'], kunci: 0 },
  { tanya: 'Planet terbesar di tata surya adalah...', opsi: ['Saturnus', 'Neptunus', 'Jupiter'], kunci: 2 },
  { tanya: 'Jumlah tulang pada tubuh orang dewasa adalah...', opsi: ['206', '300', '186'], kunci: 0 },
  { tanya: 'Gas yang diserap tumbuhan untuk fotosintesis adalah...', opsi: ['Oksigen', 'Karbon dioksida', 'Nitrogen'], kunci: 1 },
  { tanya: 'Planet yang dijuluki planet merah adalah...', opsi: ['Mars', 'Venus', 'Merkurius'], kunci: 0 },
  { tanya: 'Pembelahan sel tubuh (somatik) disebut...', opsi: ['Meiosis', 'Mitosis', 'Apoptosis'], kunci: 1 },
  { tanya: 'Alat pernapasan utama ikan adalah...', opsi: ['Insang', 'Paru-paru', 'Kulit'], kunci: 0 },
  { tanya: 'Sumber energi utama bagi kehidupan di Bumi adalah...', opsi: ['Bulan', 'Angin', 'Matahari'], kunci: 2 },
  { tanya: 'Satuan terkecil penyusun makhluk hidup adalah...', opsi: ['Jaringan', 'Sel', 'Organ'], kunci: 1 },
  { tanya: 'Lapisan atmosfer tempat terjadinya cuaca adalah...', opsi: ['Stratosfer', 'Mesosfer', 'Troposfer'], kunci: 2 },
  { tanya: 'Unsur yang paling banyak terdapat dalam tubuh manusia adalah...', opsi: ['Oksigen', 'Besi', 'Karbon'], kunci: 0, fakt: 'Oksigen menyusun sekitar 65% massa tubuh manusia.' },
  { tanya: 'Kecepatan cahaya di ruang hampa kira-kira...', opsi: ['150.000 km/s', '3.000 km/s', '300.000 km/s'], kunci: 2 },
  { tanya: 'Rumus kimia garam dapur adalah...', opsi: ['KCl', 'NaCl', 'CaCl2'], kunci: 1 },
  { tanya: 'Pembuluh yang membawa darah keluar dari jantung adalah...', opsi: ['Vena', 'Arteri', 'Kapiler'], kunci: 1 },
  { tanya: 'Bagian tumbuhan yang menyerap air dan zat hara dari tanah adalah...', opsi: ['Daun', 'Batang', 'Akar'], kunci: 2 },
];

/**
 * @typedef {Object} SoalHarga
 * @property {string} produk
 * @property {number} harga Harga wajar rupiah (toleransi jawaban ±30%).
 */

/** @type {SoalHarga[]} */
export const HARGA = [
  { produk: 'Indomie goreng', harga: 3500 },
  { produk: 'Telur 1 kg', harga: 28000 },
  { produk: 'Pertalite 1 L', harga: 10000 },
  { produk: 'Pulsa 10rb', harga: 11000 },
  { produk: 'Solar 1 L', harga: 6800 },
  { produk: 'Pertamax 1 L', harga: 13000 },
  { produk: 'Gula pasir 1 kg', harga: 18000 },
  { produk: 'Beras medium 5 kg', harga: 68000 },
  { produk: 'Minyak goreng 2 L', harga: 36000 },
  { produk: 'Aqua botol 600 ml', harga: 4000 },
  { produk: 'Teh kotak 250 ml', harga: 5000 },
  { produk: 'Kopi sachet', harga: 2000 },
  { produk: 'Susu UHT 1 L', harga: 19000 },
  { produk: 'Roti tawar', harga: 18000 },
  { produk: 'Gas LPG 3 kg', harga: 20000 },
  { produk: 'Kuota internet 10 GB', harga: 50000 },
  { produk: 'Bakso 1 porsi', harga: 15000 },
  { produk: 'Nasi goreng warung', harga: 18000 },
  { produk: 'Parkir motor 1 jam', harga: 2000 },
  { produk: 'Kartu perdana baru', harga: 5000 },
  { produk: 'Sabun mandi batang', harga: 5000 },
  { produk: 'Sandal jepit', harga: 15000 },
  { produk: 'Sampo sachet', harga: 3000 },
  { produk: 'Tiket KRL dalam kota', harga: 3000 },
];

/** @type {{ bendera: SoalBendera[], ibukota: SoalIbukota[], sejarah: SoalMcq[], sains: SoalMcq[], harga: SoalHarga[] }} */
const BANK = { bendera: BENDERA, ibukota: IBUKOTA, sejarah: SEJARAH, sains: SAINS, harga: HARGA };

export const KUIS_SESSION_TTL = 10 * 60_000;

/**
 * @typedef {Object} KuisStateDasar
 * @property {string} chat
 * @property {number} idx
 * @property {number} benar
 * @property {number} salah
 * @property {string} jawabanUser
 * @property {number} startedAt
 * @property {number} expiresAt
 */

/** @typedef {KuisStateDasar & { topik: 'bendera', soal: SoalBendera[] }} KuisStateBendera */
/** @typedef {KuisStateDasar & { topik: 'ibukota', soal: SoalIbukota[] }} KuisStateIbukota */
/** @typedef {KuisStateDasar & { topik: 'sejarah', soal: SoalMcq[] }} KuisStateSejarah */
/** @typedef {KuisStateDasar & { topik: 'sains', soal: SoalMcq[] }} KuisStateSains */
/** @typedef {KuisStateDasar & { topik: 'harga', soal: SoalHarga[] }} KuisStateHarga */

/** @typedef {KuisStateBendera|KuisStateIbukota|KuisStateSejarah|KuisStateSains|KuisStateHarga} KuisState */

/**
 * @typedef {Object} KuisTampilan
 * @property {KuisTopik} topik
 * @property {number} nomor Nomor soal berjalan, mulai dari 1.
 * @property {number} total Jumlah soal dalam ronde.
 * @property {string} pertanyaan
 * @property {string[]} [opsi] Pilihan A-C untuk topik sejarah/sains.
 * @property {string} jawabanBenar Kunci dalam bentuk teks (bukan bagian pesan).
 */

/**
 * @typedef {Object} KuisSkor
 * @property {number} benar
 * @property {number} salah
 */

/**
 * @typedef {Object} KuisHasilJawab
 * @property {boolean} benar
 * @property {string} jawabanBenar
 * @property {string} jawabanUser
 * @property {KuisSkor} skor
 * @property {number} nomor Nomor soal yang barusan dijawab.
 * @property {number} total
 * @property {number} sisa Sisa soal setelah jawaban ini.
 * @property {string} [fakt] Fakta pendukung soal sejarah/sains.
 * @property {boolean} [selesai] True bila ronde tuntas.
 * @property {string} [grade] Grade singkat, hanya saat selesai.
 * @property {string} [pesan] Ringkasan akhir, hanya saat selesai.
 */

/**
 * @typedef {Object} KuisHasilInvalid
 * @property {string} error
 */

/**
 * @typedef {Object} KuisStatusInfo
 * @property {KuisTopik} topik
 * @property {number} nomor
 * @property {number} total
 * @property {number} benar
 * @property {number} salah
 * @property {string} jawabanUser
 * @property {string} pertanyaan
 * @property {string[]} [opsi]
 * @property {string} jawabanBenar
 * @property {number} berakhirPada
 */

/** @type {Map<string, KuisState>} */
const sessions = new Map();

/**
 * Normalisasi teks jawaban: buang diakritik (Brasília → brasilia), lowercase,
 * rapikan spasi dan tanda baca.
 * @param {string} teks
 * @returns {string}
 */
function normText(teks) {
  return String(teks)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

/** @typedef {SoalBendera|SoalIbukota|SoalMcq|SoalHarga} SoalKuis */

/**
 * Acak urutan salinan array (Fisher-Yates); array asli tidak disentuh.
 * @param {SoalKuis[]} items
 * @param {() => number} rand
 * @returns {SoalKuis[]}
 */
function acakUrutan(items, rand) {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.min(i, Math.floor(rand() * (i + 1)));
    const sementara = out[i];
    out[i] = out[j];
    out[j] = sementara;
  }
  return out;
}

/**
 * @param {string} input
 * @returns {KuisTopik|null}
 */
export function resolveTopik(input) {
  const key = String(input ?? '').trim().toLowerCase();
  if (Object.prototype.hasOwnProperty.call(KUIS_TOPIK, key)) {
    return /** @type {KuisTopik} */ (key);
  }
  return null;
}

/**
 * State aktif untuk chat (null bila tidak ada / kedaluwarsa).
 * @param {string} chatId
 * @param {number} [now]
 * @returns {KuisState|null}
 */
function ambilState(chatId, now = Date.now()) {
  const state = sessions.get(chatId);
  if (!state) return null;
  if (now >= state.expiresAt) {
    sessions.delete(chatId);
    return null;
  }
  return state;
}

/**
 * Susun tampilan soal aktif untuk balasan chat.
 * @param {KuisState} state
 * @returns {KuisTampilan}
 */
function buatTampilan(state) {
  const nomor = state.idx + 1;
  const total = state.soal.length;
  if (state.topik === 'bendera') {
    const soal = state.soal[state.idx];
    return {
      topik: state.topik,
      nomor,
      total,
      pertanyaan: `${soal.emoji} negara mana?`,
      jawabanBenar: soal.negara,
    };
  }
  if (state.topik === 'ibukota') {
    const soal = state.soal[state.idx];
    return {
      topik: state.topik,
      nomor,
      total,
      pertanyaan: `Ibu kota ${soal.negara}?`,
      jawabanBenar: soal.ibuKota,
    };
  }
  if (state.topik === 'harga') {
    const soal = state.soal[state.idx];
    return {
      topik: state.topik,
      nomor,
      total,
      pertanyaan: `Harga ${soal.produk} kira-kira? (angka, toleransi ±30%)`,
      jawabanBenar: String(soal.harga),
    };
  }
  const soal = state.soal[state.idx];
  return {
    topik: state.topik,
    nomor,
    total,
    pertanyaan: soal.tanya,
    opsi: [...soal.opsi],
    jawabanBenar: soal.opsi[soal.kunci],
  };
}

/**
 * Nilai jawaban pengguna terhadap soal aktif.
 * @param {KuisState} state
 * @param {string} raw Jawaban yang sudah di-trim.
 * @returns {{ valid: boolean, benar: boolean, jawabanBenar: string, fakt?: string }}
 */
function nilaiJawaban(state, raw) {
  if (state.topik === 'bendera') {
    const soal = state.soal[state.idx];
    return { valid: true, benar: normText(raw) === normText(soal.negara), jawabanBenar: soal.negara };
  }
  if (state.topik === 'ibukota') {
    const soal = state.soal[state.idx];
    return { valid: true, benar: normText(raw) === normText(soal.ibuKota), jawabanBenar: soal.ibuKota };
  }
  if (state.topik === 'sejarah' || state.topik === 'sains') {
    const soal = state.soal[state.idx];
    const m = raw.toLowerCase();
    let posisi = -1;
    if (/^[abc]$/.test(m)) {
      posisi = m.charCodeAt(0) - 97;
    } else if (/^[123]$/.test(m)) {
      posisi = Number(m) - 1;
    } else {
      const target = normText(raw);
      posisi = soal.opsi.findIndex((opt) => normText(opt) === target);
    }
    const valid = posisi >= 0 && posisi < soal.opsi.length;
    return {
      valid,
      benar: valid && posisi === soal.kunci,
      jawabanBenar: soal.opsi[soal.kunci],
      fakt: soal.fakt,
    };
  }
  const soal = state.soal[state.idx];
  const digit = raw.replace(/rp/gi, '').replace(/[^\d]/g, '');
  if (!digit) {
    return { valid: false, benar: false, jawabanBenar: String(soal.harga) };
  }
  const angka = Number(digit);
  return {
    valid: true,
    // Epsilon 1e-9 agar jawaban pas di batas 30% (mis. harga × 1,3) tidak
    // berubah nilai karena pembulatan floating point.
    benar: Math.abs(angka - soal.harga) / soal.harga <= 0.3 + 1e-9,
    jawabanBenar: String(soal.harga),
  };
}

/**
 * @param {KuisTopik} topik
 * @returns {string}
 */
function pesanInvalid(topik) {
  if (topik === 'sejarah' || topik === 'sains') {
    return 'Jawaban tidak dikenali. Jawab dengan A, B, atau C (boleh 1, 2, 3).';
  }
  if (topik === 'harga') {
    return 'Jawaban tidak dikenali. Tulis angka rupiah, contoh: .kuis 3500';
  }
  return 'Tulis nama jawabannya.';
}

/**
 * @param {number} benar
 * @param {number} total
 * @returns {string}
 */
function gradeSkor(benar, total) {
  const rasio = total > 0 ? benar / total : 0;
  if (rasio >= 0.9) return 'Sempurna';
  if (rasio >= 0.7) return 'Hebat';
  if (rasio >= 0.5) return 'Lumayan';
  if (rasio >= 0.3) return 'Semangat';
  return 'Coba Lagi';
}

/**
 * Mulai ronde kuis baru. Melempar Error bila topik tidak dikenal atau masih
 * ada ronde yang belum selesai.
 * @param {string} chatId
 * @param {string} topikInput
 * @param {{ rand?: () => number, now?: number }} [opts]
 * @returns {KuisTampilan}
 */
export function kuisMulai(chatId, topikInput, { rand = Math.random, now = Date.now() } = {}) {
  const topik = resolveTopik(topikInput);
  if (!topik) {
    throw new Error(`Topik "${String(topikInput ?? '')}" tidak dikenal. Pilih: ${Object.keys(KUIS_TOPIK).join(', ')}.`);
  }
  const aktif = ambilState(chatId, now);
  if (aktif) {
    throw new Error(`Masih ada kuis ${KUIS_TOPIK[aktif.topik]} berjalan (soal ${aktif.idx + 1}/${aktif.soal.length}). Ketik .kuis batal dulu.`);
  }
  const dasar = {
    chat: chatId,
    topik,
    soal: acakUrutan(structuredClone(BANK[topik]), rand),
    idx: 0,
    benar: 0,
    salah: 0,
    jawabanUser: '',
    startedAt: now,
    expiresAt: now + KUIS_SESSION_TTL,
  };
  const state = /** @type {KuisState} */ (dasar);
  sessions.set(chatId, state);
  return buatTampilan(state);
}

/**
 * Jawab soal aktif. Return null bila tidak ada ronde, { error } bila jawaban
 * tidak bisa dinilai (tidak menggerakkan ronde), selain itu hasil penilaian
 * plus ringkasan bila soal habis.
 * @param {string} chatId
 * @param {string|number} jawaban
 * @returns {KuisHasilJawab|KuisHasilInvalid|null}
 */
export function kuisJawab(chatId, jawaban) {
  const state = ambilState(chatId);
  if (!state) return null;
  const raw = String(jawaban ?? '').trim();
  if (!raw) {
    return { error: 'Jawaban kosong. Tulis jawabanmu dulu.' };
  }
  const nilai = nilaiJawaban(state, raw);
  if (!nilai.valid) {
    return { error: pesanInvalid(state.topik) };
  }
  state.jawabanUser = raw;
  if (nilai.benar) {
    state.benar += 1;
  } else {
    state.salah += 1;
  }
  const nomor = state.idx + 1;
  const total = state.soal.length;
  state.idx += 1;
  /** @type {KuisHasilJawab} */
  const hasil = {
    benar: nilai.benar,
    jawabanBenar: nilai.jawabanBenar,
    jawabanUser: raw,
    skor: { benar: state.benar, salah: state.salah },
    nomor,
    total,
    sisa: total - state.idx,
  };
  if (nilai.fakt) {
    hasil.fakt = nilai.fakt;
  }
  if (state.idx >= total) {
    sessions.delete(chatId);
    hasil.selesai = true;
    hasil.grade = gradeSkor(state.benar, total);
    hasil.pesan = [
      `🏁 Kuis ${KUIS_TOPIK[state.topik]} selesai!`,
      `Skor: ${state.benar}/${total} (${Math.round((state.benar / total) * 100)}%)`,
      `✅ Benar: ${state.benar} • ❌ Salah: ${state.salah}`,
      `Grade: ${hasil.grade}`,
    ].join('\n');
    return hasil;
  }
  return hasil;
}

/**
 * Ringkasan ronde aktif untuk chat (null bila tidak ada / kedaluwarsa).
 * @param {string} chatId
 * @param {number} [now]
 * @returns {KuisStatusInfo|null}
 */
export function kuisStatus(chatId, now = Date.now()) {
  const state = ambilState(chatId, now);
  if (!state) return null;
  const tampil = buatTampilan(state);
  return {
    topik: state.topik,
    nomor: tampil.nomor,
    total: tampil.total,
    benar: state.benar,
    salah: state.salah,
    jawabanUser: state.jawabanUser,
    pertanyaan: tampil.pertanyaan,
    opsi: tampil.opsi,
    jawabanBenar: tampil.jawabanBenar,
    berakhirPada: state.expiresAt,
  };
}

/** Hentikan ronde kuis chat; return true bila ada ronde yang dihapus. */
export function kuisBatal(chatId) {
  return sessions.delete(chatId);
}
