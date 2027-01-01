// Kit fitur islami data-tanam (tanpa jaringan & tanpa audio): niat ibadah,
// tata cara sholat/wudhu, Asmaul Husna 99, kisah nabi & sahabat, doa setelah
// sholat, dan doa harian. Teks dari sumber umum (hisnul muslim dkk) —
// selalu disarankan rujuk ulama/kitab untuk detail hukum.

/** @typedef {{ nama: string, arab: string, latin: string, arti: string, catatan?: string }} NiatIbadah */
/** @typedef {{ nama: 'sholat', rakaat: Record<string, number>, gerakan: string[], catatan: string }} TataSholat */
/** @typedef {{ nama: 'wudhu', langkah: string[], catatan: string }} TataWudhu */
/** @typedef {TataSholat | TataWudhu} TataCara */
/** @typedef {{ nomor: number, arab: string, latin: string, arti: string }} AsmaulHusnaEntry */
/** @typedef {{ judul: string, tokoh: string, teks: string, pelajaran: string }} Kisah */
/** @typedef {{ nama: string, arab: string, latin: string, arti: string }} Doa */

export const NIAT_IBADAH = /** @type {Record<string, NiatIbadah>} */ ({
  subuh: { nama: 'subuh', arab: 'اُصَلِّيْ فَرْضَ الصُّبْحِ رَكْعَتَيْنِ قَبْلَةً اِلَى الْكَعْبَةِ الْمُشَرِّفَةِ لِلّٰهِ تَعَالَى', latin: "uṣallī farḍaṣ-ṣubḥi rak'ataini qiblatan ilal-ka'batil-musyarrafati lillāhi ta'ālā", arti: "Aku sengaja sholat fardhu subuh dua rakaat menghadap Ka'bah yang mulia karena Allah Ta'ala.", catatan: 'Niat cukup dibaca dalam hati sebelum takbir; redaksi lain juga dijumpai — rujuk ulama/kitab untuk detail.' },
  zuhur: { nama: 'zuhur', arab: 'اُصَلِّيْ فَرْضَ الظُّهْرِ اَرْبَعَ رَكَعَاتٍ قَبْلَةً اِلَى الْكَعْبَةِ الْمُشَرِّفَةِ لِلّٰهِ تَعَالَى', latin: "uṣallī farḍaẓ-ẓuhri arba'a rakaātin qiblatan ilal-ka'batil-musyarrafati lillāhi ta'ālā", arti: "Aku sengaja sholat fardhu zuhur empat rakaat menghadap Ka'bah yang mulia karena Allah Ta'ala.", catatan: 'Niat cukup dibaca dalam hati sebelum takbir; redaksi lain juga dijumpai — rujuk ulama/kitab untuk detail.' },
  asar: { nama: 'asar', arab: 'اُصَلِّيْ فَرْضَ الْعَصْرِ اَرْبَعَ رَكَعَاتٍ قَبْلَةً اِلَى الْكَعْبَةِ الْمُشَرِّفَةِ لِلّٰهِ تَعَالَى', latin: "uṣallī farḍal-'aṣri arba'a rakaātin qiblatan ilal-ka'batil-musyarrafati lillāhi ta'ālā", arti: "Aku sengaja sholat fardhu asar empat rakaat menghadap Ka'bah yang mulia karena Allah Ta'ala.", catatan: 'Niat cukup dibaca dalam hati sebelum takbir; redaksi lain juga dijumpai — rujuk ulama/kitab untuk detail.' },
  maghrib: { nama: 'maghrib', arab: 'اُصَلِّيْ فَرْضَ الْمَغْرِبِ ثَلَاثَ رَكَعَاتٍ قَبْلَةً اِلَى الْكَعْبَةِ الْمُشَرِّفَةِ لِلّٰهِ تَعَالَى', latin: "uṣallī farḍal-magribi ṡalāṡa rakaātin qiblatan ilal-ka'batil-musyarrafati lillāhi ta'ālā", arti: "Aku sengaja sholat fardhu maghrib tiga rakaat menghadap Ka'bah yang mulia karena Allah Ta'ala.", catatan: 'Niat cukup dibaca dalam hati sebelum takbir; redaksi lain juga dijumpai — rujuk ulama/kitab untuk detail.' },
  isya: { nama: 'isya', arab: 'اُصَلِّيْ فَرْضَ الْعِشَاءِ اَرْبَعَ رَكَعَاتٍ قَبْلَةً اِلَى الْكَعْبَةِ الْمُشَرِّفَةِ لِلّٰهِ تَعَالَى', latin: "uṣallī farḍal-'isyā'i arba'a rakaātin qiblatan ilal-ka'batil-musyarrafati lillāhi ta'ālā", arti: "Aku sengaja sholat fardhu isya empat rakaat menghadap Ka'bah yang mulia karena Allah Ta'ala.", catatan: 'Niat cukup dibaca dalam hati sebelum takbir; redaksi lain juga dijumpai — rujuk ulama/kitab untuk detail.' },
  wudhu: { nama: 'wudhu', arab: 'نَوَيْتُ الْوُضُوْءَ لِرَفْعِ الْحَدَثِ الْأَصْغَرِ فَرْضًا لِلّٰهِ تَعَالَى', latin: "nawaitul-wuḍū'a liraf'il-ḥadaṡil-aṣghari farḍan lillāhi ta'ālā", arti: 'Saya niat berwudhu untuk menghilangkan hadas kecil, fardu karena Allah Ta\'ala.', catatan: 'Dibaca dalam hati saat membasuh wajah.' },
  puasa: { nama: 'puasa', arab: 'نَوَيْتُ صَوْمَ غَدٍ عَنْ أَدَاءِ فَرْضِ شَهْرِ رَمَضَانَ هٰذِهِ السَّنَةِ لِلّٰهِ تَعَالَى', latin: "nawaitu ṣauma ghadin 'an adā'i farḍi syahri ramaḍāna hāżihis-sanati lillāhi ta'ālā", arti: 'Saya niat puasa besok untuk menunaikan kewajiban bulan Ramadhan tahun ini karena Allah Ta\'ala.', catatan: 'Dibaca pada malam hari atau sebelum fajar; dilanjutkan sahur.' },
  qadha: { nama: 'qadha', arab: 'نَوَيْتُ صَوْمَ غَدٍ عَنْ أَدَاءِ قَضَاءِ فَرْضِ شَهْرِ رَمَضَانَ هٰذِهِ السَّنَةِ لِلّٰهِ تَعَالَى', latin: "nawaitu ṣauma ghadin 'an adā'i qaḍā'i farḍi syahri ramaḍāna hāżihis-sanati lillāhi ta'ālā", arti: 'Saya niat puasa besok untuk menunaikan qadha kewajiban bulan Ramadhan tahun ini karena Allah Ta\'ala.', catatan: 'Untuk mengganti puasa Ramadhan yang tertinggal, diganti secepatnya sebelum Ramadhan berikutnya.' },
});

export const TATA_CARA = /** @type {{ sholat: TataSholat, wudhu: TataWudhu }} */ ({
  sholat: {
    nama: 'sholat',
    rakaat: { subuh: 2, zuhur: 4, asar: 4, maghrib: 3, isya: 4 },
    gerakan: [
      'Takbiratul ihram sambil niat',
      'Qiyam: Al-Fatihah dan surah pendek',
      "Ruku' dengan tuma'ninah",
      "I'tidal: berdiri tegak kembali",
      'Sujud dua kali',
      'Duduk di antara dua sujud',
      'Tahiyat awal lalu berdiri ke rakaat berikutnya',
      'Tahiyat akhir dan sholawat',
      'Salam mengakhiri sholat',
    ],
    catatan: 'Isya juga disunnahkan witir 3 rakaat; bacaan lengkap rujuk ulama/kitab.',
  },
  wudhu: {
    nama: 'wudhu',
    langkah: [
      'Baca basmalah dan niat, cuci kedua telapak tangan 3x',
      'Berkumur-kumur 3x',
      'Isthinsyaq: menghirup air ke hidung lalu disemprot 3x',
      'Membasuh wajah 3x',
      'Membasuh tangan sampai siku 3x, kanan lebih dulu',
      'Mengusap sebagian kepala, kedua telinga, lalu membasuh kaki sampai mata kaki 3x',
    ],
    catatan: 'Dilakukan berurutan dengan tuma\'ninah; detail sunnahnya rujuk ulama/kitab.',
  },
});

/** Daftar 99 Asmaul Husna sesuai urutan standar (riwayat At-Tirmidzi). */
export const ASMAUL_HUSNA = /** @type {AsmaulHusnaEntry[]} */ ([
  { nomor: 1, arab: 'الرَّحْمَنُ', latin: 'Ar-Rahman', arti: 'Yang Maha Pengasih' },
  { nomor: 2, arab: 'الرَّحِيْمُ', latin: 'Ar-Rahim', arti: 'Yang Maha Penyayang' },
  { nomor: 3, arab: 'الْمَلِكُ', latin: 'Al-Malik', arti: 'Yang Maha Merajai' },
  { nomor: 4, arab: 'الْقُدُّوْسُ', latin: 'Al-Quddus', arti: 'Yang Maha Suci' },
  { nomor: 5, arab: 'السَّلَامُ', latin: 'As-Salam', arti: 'Yang Maha Memberi Kesejahteraan' },
  { nomor: 6, arab: 'الْمُؤْمِنُ', latin: "Al-Mu'min", arti: 'Yang Maha Memberi Keamanan' },
  { nomor: 7, arab: 'الْمُهَيْمِنُ', latin: 'Al-Muhaimin', arti: 'Yang Maha Mengawasi' },
  { nomor: 8, arab: 'الْعَزِيْزُ', latin: 'Al-Aziz', arti: 'Yang Maha Perkasa' },
  { nomor: 9, arab: 'الْجَبَّارُ', latin: 'Al-Jabbar', arti: 'Yang Maha Menegakkan' },
  { nomor: 10, arab: 'الْمُتَكَبِّرُ', latin: 'Al-Mutakabbir', arti: 'Yang Maha Agung' },
  { nomor: 11, arab: 'الْخَالِقُ', latin: 'Al-Khaliq', arti: 'Yang Maha Pencipta' },
  { nomor: 12, arab: 'الْبَارِئُ', latin: "Al-Bari'", arti: 'Yang Maha Membentuk' },
  { nomor: 13, arab: 'الْمُصَوِّرُ', latin: 'Al-Mushawwir', arti: 'Yang Maha Membentuk Rupa' },
  { nomor: 14, arab: 'الْغَفَّارُ', latin: 'Al-Ghaffar', arti: 'Yang Maha Pengampun' },
  { nomor: 15, arab: 'الْقَهَّارُ', latin: 'Al-Qahhar', arti: 'Yang Maha Menundukkan' },
  { nomor: 16, arab: 'الْوَهَّابُ', latin: 'Al-Wahhab', arti: 'Yang Maha Pemberi Karunia' },
  { nomor: 17, arab: 'الرَّزَّاقُ', latin: 'Ar-Razzaq', arti: 'Yang Maha Pemberi Rezeki' },
  { nomor: 18, arab: 'الْفَتَّاحُ', latin: 'Al-Fattah', arti: 'Yang Maha Pembuka' },
  { nomor: 19, arab: 'الْعَلِيْمُ', latin: "Al-'Alim", arti: 'Yang Maha Mengetahui' },
  { nomor: 20, arab: 'الْقَابِضُ', latin: 'Al-Qabid', arti: 'Yang Maha Mengempit' },
  { nomor: 21, arab: 'الْبَاسِطُ', latin: 'Al-Basit', arti: 'Yang Maha Melapangkan' },
  { nomor: 22, arab: 'الْخَافِضُ', latin: 'Al-Khafid', arti: 'Yang Maha Merendahkan' },
  { nomor: 23, arab: 'الرَّافِعُ', latin: "Ar-Rafi'", arti: 'Yang Maha Meninggikan' },
  { nomor: 24, arab: 'الْمُعِزُّ', latin: "Al-Mu'izz", arti: 'Yang Maha Memuliakan' },
  { nomor: 25, arab: 'الْمُذِلُّ', latin: 'Al-Muzill', arti: 'Yang Maha Menghinakan' },
  { nomor: 26, arab: 'السَّمِيْعُ', latin: "As-Sami'", arti: 'Yang Maha Mendengar' },
  { nomor: 27, arab: 'الْبَصِيْرُ', latin: 'Al-Basir', arti: 'Yang Maha Melihat' },
  { nomor: 28, arab: 'الْحَكَمُ', latin: 'Al-Hakam', arti: 'Yang Maha Menetapkan' },
  { nomor: 29, arab: 'الْعَدْلُ', latin: "Al-'Adl", arti: 'Yang Maha Adil' },
  { nomor: 30, arab: 'اللَّطِيْفُ', latin: 'Al-Latif', arti: 'Yang Maha Halus' },
  { nomor: 31, arab: 'الْخَبِيْرُ', latin: 'Al-Khabir', arti: 'Yang Maha Mengetahui Hakikat' },
  { nomor: 32, arab: 'الْحَلِيْمُ', latin: 'Al-Halim', arti: 'Yang Maha Penyabar' },
  { nomor: 33, arab: 'الْعَظِيْمُ', latin: "Al-'Azim", arti: 'Yang Maha Agung' },
  { nomor: 34, arab: 'الْغَفُوْرُ', latin: 'Al-Ghafur', arti: 'Yang Maha Menutupi Aib' },
  { nomor: 35, arab: 'الشَّكُوْرُ', latin: 'Asy-Syakur', arti: 'Yang Maha Membalas Budi' },
  { nomor: 36, arab: 'الْعَلِيُّ', latin: "Al-'Aliyy", arti: 'Yang Maha Tinggi' },
  { nomor: 37, arab: 'الْكَبِيْرُ', latin: 'Al-Kabir', arti: 'Yang Maha Besar' },
  { nomor: 38, arab: 'الْحَفِيْظُ', latin: 'Al-Hafiz', arti: 'Yang Maha Menjaga' },
  { nomor: 39, arab: 'الْمُقِيْتُ', latin: 'Al-Muqit', arti: 'Yang Maha Pemberi Kecukupan' },
  { nomor: 40, arab: 'الْحَسِيْبُ', latin: 'Al-Hasib', arti: 'Yang Maha Membuat Perhitungan' },
  { nomor: 41, arab: 'الْجَلِيْلُ', latin: 'Al-Jalil', arti: 'Yang Maha Mulia' },
  { nomor: 42, arab: 'الْكَرِيْمُ', latin: 'Al-Karim', arti: 'Yang Maha Pemurah' },
  { nomor: 43, arab: 'الرَّقِيْبُ', latin: 'Ar-Raqib', arti: 'Yang Maha Mengawasi Setiap Keadaan' },
  { nomor: 44, arab: 'الْمُجِيْبُ', latin: 'Al-Mujib', arti: 'Yang Maha Mengabulkan' },
  { nomor: 45, arab: 'الْوَاسِعُ', latin: "Al-Wasi'", arti: 'Yang Maha Luas' },
  { nomor: 46, arab: 'الْحَكِيْمُ', latin: 'Al-Hakim', arti: 'Yang Maha Bijaksana' },
  { nomor: 47, arab: 'الْوَدُوْدُ', latin: 'Al-Wadud', arti: 'Yang Maha Mencintai' },
  { nomor: 48, arab: 'الْمَجِيْدُ', latin: 'Al-Majid', arti: 'Yang Maha Terpuji Kemuliaannya' },
  { nomor: 49, arab: 'الْبَاعِثُ', latin: "Al-Ba'its", arti: 'Yang Maha Membangkitkan' },
  { nomor: 50, arab: 'الشَّهِيْدُ', latin: 'Asy-Syahid', arti: 'Yang Maha Menyaksikan' },
  { nomor: 51, arab: 'الْحَقُّ', latin: 'Al-Haqq', arti: 'Yang Maha Benar' },
  { nomor: 52, arab: 'الْوَكِيْلُ', latin: 'Al-Wakil', arti: 'Yang Maha Tempat Bersandar' },
  { nomor: 53, arab: 'الْقَوِيُّ', latin: "Al-Qawiyy", arti: 'Yang Maha Kuat' },
  { nomor: 54, arab: 'الْمَتِيْنُ', latin: 'Al-Matin', arti: 'Yang Maha Kokoh' },
  { nomor: 55, arab: 'الْوَلِيُّ', latin: "Al-Waliyy", arti: 'Yang Maha Pelindung' },
  { nomor: 56, arab: 'الْحَمِيْدُ', latin: 'Al-Hamid', arti: 'Yang Maha Terpuji' },
  { nomor: 57, arab: 'الْمُحْصِي', latin: 'Al-Muhsi', arti: 'Yang Maha Menghitung' },
  { nomor: 58, arab: 'الْمُبْدِئُ', latin: "Al-Mubdi'", arti: 'Yang Maha Memulai' },
  { nomor: 59, arab: 'الْمُعِيْدُ', latin: "Al-Mu'id", arti: 'Yang Maha Mengembalikan' },
  { nomor: 60, arab: 'الْمُحْيِي', latin: 'Al-Muhyi', arti: 'Yang Maha Menghidupkan' },
  { nomor: 61, arab: 'الْمُمِيْتُ', latin: 'Al-Mumit', arti: 'Yang Maha Mematikan' },
  { nomor: 62, arab: 'الْحَيُّ', latin: 'Al-Hayy', arti: 'Yang Maha Hidup' },
  { nomor: 63, arab: 'الْقَيُّوْمُ', latin: 'Al-Qayyum', arti: 'Yang Maha Mandiri' },
  { nomor: 64, arab: 'الْوَاجِدُ', latin: 'Al-Wajid', arti: 'Yang Maha Menemukan' },
  { nomor: 65, arab: 'الْمَاجِدُ', latin: 'Al-Maajid', arti: 'Yang Maha Mulia dengan Sempurna' },
  { nomor: 66, arab: 'الْوَاحِدُ', latin: 'Al-Wahid', arti: 'Yang Maha Satu' },
  { nomor: 67, arab: 'الْأَحَدُ', latin: 'Al-Ahad', arti: 'Yang Maha Esa' },
  { nomor: 68, arab: 'الصَّمَدُ', latin: 'As-Samad', arti: 'Yang Maha Dibutuhkan' },
  { nomor: 69, arab: 'الْقَادِرُ', latin: 'Al-Qadir', arti: 'Yang Maha Berkehendak' },
  { nomor: 70, arab: 'الْمُقْتَدِرُ', latin: 'Al-Muqtadir', arti: 'Yang Maha Berkuasa' },
  { nomor: 71, arab: 'الْمُقَدِّمُ', latin: 'Al-Muqaddim', arti: 'Yang Maha Mendahulukan' },
  { nomor: 72, arab: 'الْمُؤَخِّرُ', latin: "Al-Mu'akhkhir", arti: 'Yang Maha Mengakhirkan' },
  { nomor: 73, arab: 'الْأَوَّلُ', latin: 'Al-Awwal', arti: 'Yang Maha Awal' },
  { nomor: 74, arab: 'الْآخِرُ', latin: 'Al-Akhir', arti: 'Yang Maha Akhir' },
  { nomor: 75, arab: 'الظَّاهِرُ', latin: 'Az-Zahir', arti: 'Yang Maha Nyata' },
  { nomor: 76, arab: 'الْبَاطِنُ', latin: 'Al-Batin', arti: 'Yang Maha Ghaib' },
  { nomor: 77, arab: 'الْوَالِي', latin: 'Al-Wali', arti: 'Yang Maha Memerintah' },
  { nomor: 78, arab: 'الْمُتَعَالِي', latin: "Al-Muta'ali", arti: 'Yang Maha Meninggi' },
  { nomor: 79, arab: 'الْبَرُّ', latin: 'Al-Barr', arti: 'Yang Maha Pembuat Kebaikan' },
  { nomor: 80, arab: 'التَّوَّابُ', latin: 'At-Tawwab', arti: 'Yang Maha Penerima Taubat' },
  { nomor: 81, arab: 'الْمُنْتَقِمُ', latin: 'Al-Muntaqim', arti: 'Yang Maha Penuntut Balas' },
  { nomor: 82, arab: 'الْعَفُوُّ', latin: "Al-'Afuww", arti: 'Yang Maha Pemaaf' },
  { nomor: 83, arab: 'الرَّءُوْفُ', latin: "Ar-Ra'uf", arti: 'Yang Maha Lembut' },
  { nomor: 84, arab: 'مَالِكُ الْمُلْكِ', latin: 'Malik-ul-Mulk', arti: 'Yang Maha Pemilik Kerajaan' },
  { nomor: 85, arab: 'ذُو الْجَلَالِ وَالْإِكْرَامِ', latin: 'Zul-Jalali wal-Ikram', arti: 'Yang Maha Pemilik Keagungan dan Kemuliaan' },
  { nomor: 86, arab: 'الْمُقْسِطُ', latin: 'Al-Muqsit', arti: 'Yang Maha Pemberi Keadilan' },
  { nomor: 87, arab: 'الْجَامِعُ', latin: "Al-Jami'", arti: 'Yang Maha Mengumpulkan' },
  { nomor: 88, arab: 'الْغَنِيُّ', latin: 'Al-Ghaniyy', arti: 'Yang Maha Kaya' },
  { nomor: 89, arab: 'الْمُغْنِي', latin: 'Al-Mughni', arti: 'Yang Maha Pemberi Kekayaan' },
  { nomor: 90, arab: 'الْمَانِعُ', latin: "Al-Mani'", arti: 'Yang Maha Mencegah' },
  { nomor: 91, arab: 'الضَّارُّ', latin: 'Ad-Darr', arti: 'Yang Maha Mendatangkan Mudarat' },
  { nomor: 92, arab: 'النَّافِعُ', latin: "An-Nafi'", arti: 'Yang Maha Mendatangkan Manfaat' },
  { nomor: 93, arab: 'النُّوْرُ', latin: 'An-Nur', arti: 'Yang Maha Bercahaya' },
  { nomor: 94, arab: 'الْهَادِي', latin: 'Al-Hadi', arti: 'Yang Maha Pemberi Petunjuk' },
  { nomor: 95, arab: 'الْبَدِيْعُ', latin: "Al-Badi'", arti: 'Yang Maha Dahsyat Ciptaannya' },
  { nomor: 96, arab: 'الْبَاقِي', latin: 'Al-Baqi', arti: 'Yang Maha Kekal' },
  { nomor: 97, arab: 'الْوَارِثُ', latin: 'Al-Warits', arti: 'Yang Maha Pewaris' },
  { nomor: 98, arab: 'الرَّشِيْدُ', latin: 'Ar-Rasyyid', arti: 'Yang Maha Menunjukkan Jalan Benar' },
  { nomor: 99, arab: 'الصَّبُوْرُ', latin: 'As-Sabur', arti: 'Yang Maha Penyabar' },
]);

/** Bank kisah nabi & sahabat (ringkasan populer untuk remaja-dewasa). */
export const KISAH = /** @type {Kisah[]} */ ([
  { judul: "Nabi Nuh dan Bahtera Besar", tokoh: 'Nabi Nuh', teks: "Nabi Nuh diutus kepada kaumnya yang menyembah berhala dan berlaku zalim. Selama 950 tahun ia menyeru dengan lembut siang dan malam, namun hanya segelintir orang yang beriman. Kaumnya malah mengejek dan mengancam mengusirnya dari kampung. Allah lalu memerintahkan Nuh membuat bahtera besar di tempat terbuka, dan setiap orang yang lewat menertawakannya. Ketika air memancar dari tanah dan hujan deras turun, Nuh mengumpulkan para mukmin serta pasangan hewan ke dalam bahtera. Anaknya sendiri, Kan'an, menolak ikut dan tenggelam bersama kaum kafir. Air akhirnya surut dan bahtera mendarat di gunung Judi. Kisah ini menjadi peringatan bahwa kesabaran menyeru kebenaran tidak akan pernah sia-sia.", pelajaran: 'Sabar menyeru kebenaran meski ditolak, dan menaati Allah lebih utama daripada ikatan keluarga yang ingkar.' },
  { judul: "Ibrahim dan Pembinaan Ka'bah", tokoh: 'Nabi Ibrahim', teks: "Atas perintah Allah, Ibrahim meninggalkan istri Hajar dan anaknya Ismail di lembah tandus Makkah yang tak berpenghuni. Hajar berlari-lari antara bukit Shafa dan Marwah mencari air sampai Allah memancarkan mata air Zamzam dari kaki bayi Ismail. Bertahun-tahun kemudian Ibrahim kembali dan bersama Ismail mendirikan tembok Ka'bah sambil berdoa agar daerah itu menjadi aman dan penghuninya bertakwa. Allah juga menguji Ibrahim dengan mimpi menyembelih anak kesayangannya, dan Ismail pun merelakan perintah itu. Ketika keduanya bersungguh-sungguh menaati, sembelihan digantikan oleh kembala yang besar. Kaum Ibrahim yang menyembah berhala lalu melemparnya ke api besar, tetapi Allah menjadikan api itu sejuk dan selamat bagi Nabi Ibrahim.", pelajaran: 'Tawakal total kepada Allah, keikhlasan mengorbankan yang dicintai, dan Allah menyelamatkan hamba yang bertakwa.' },
  { judul: 'Yusuf di Mesir', tokoh: 'Nabi Yusuf', teks: 'Yusuf kecil dicemburui kakak-kakaknya karena sangat dikasihi ayah, lalu ia dilempar ke dasar sumur. Ia ditemukan rombongan kafilah dan dijual sebagai budak di negeri Mesir. Meskipun digoda istri pembesar, Yusuf menjaga kehormatannya dan lebih memilih masuk penjara daripada berbuat maksiat. Di penjara ia menafsirkan mimpi dua orang tahanan dengan benar. Ketika raja bermimpi aneh, tafsir Yusuf menyelamatkan Mesir dari tujuh tahun kelaparan. Raja kemudian mengangkatnya memegang perbendaharaan negara. Di puncak kekuasaan justru ia mengampuni kakak-kakaknya yang menyesal datang mencari makanan.', pelajaran: 'Menjaga kehormatan dan kesabaran; Allah bisa membalik keadaan dari sumur sampai istana.' },
  { judul: "Musa dan Fir'aun", tokoh: 'Nabi Musa', teks: "Musa lahir di masa pemerintahan Fir'aun yang memerintahkan pembunuhan bayi laki-laki Bani Israil. Ia diselamatkan lewat peti di sungai Nil dan justru tumbuh besar di istana Fir'aun. Setelah tak sengaja membunuh seorang pria, ia lari ke Madyan dan menggembala kambing selama sepuluh tahun. Di lembah Thowa Allah berfirman kepadanya melalui api dan mengutusnya kembali ke Fir'aun. Bersama saudaranya Harun, Musa membawa mukjizat tongkat berubah ular dan tangan bercahaya. Para ahli sihir Fir'aun yang diajak berdebat justru tunduk beriman setelah menyaksikan kebenaran. Fir'aun tetap sombong hingga akhirnya tenggelam di laut Merah saat mengejar Bani Israil.", pelajaran: 'Keberanian menyampaikan kebenaran kepada penguasa zalim dan percaya bahwa pertolongan Allah pasti datang.' },
  { judul: 'Isa Putra Maryam', tokoh: 'Nabi Isa', teks: 'Nabi Isa lahir dari Maryam yang saleh tanpa ayah, sebagai mukjizat kekuasaan Allah. Sejak bayi ia berbicara membela ibunya di hadapan kaumnya yang menuduh. Di usia dewasa ia diangkat menjadi rasul kepada Bani Israil dengan kitab Injil. Allah memberinya mukjizat menghidupkan orang mati, menyembuhkan orang buta, dan menghidupkan burung dari tanah. Ia mengajak kaumnya menyembah Allah semata dan meninggalkan kesombongan. Sebagian kaum beriman, sementara sebagian lain bersekongkol menangkapnya, lalu Allah mengangkat Isa ke langit dan menyerupakan wajahnya kepada orang lain. Isa akan diturunkan kembali di akhir zaman sebagai salah satu tanda hari kiamat.', pelajaran: 'Rendah hati dan tawakal; kekuasaan Allah melampaui sebab-musabab manusia.' },
  { judul: 'Sulaiman yang Maha Berkuasa', tokoh: 'Nabi Sulaiman', teks: 'Sulaiman mewarisi kenabian dan kerajaan besar dari ayahnya, Nabi Daud. Allah memberinya kendali atas angin, makhluk halus, serta kemampuan memahami bahasa burung. Ia memerintah dengan adil dan membangun masjid suci di Baitul Maqdis. Dalam kisah ratu Saba, singgasananya dipindahkan ke hadapan Sulaiman dalam sekejap mata sebagai bukti kekuasaan Allah. Meski kaya dan berkuasa luar biasa, Sulaiman sadar semua karunia itu bukan karena kekuatannya sendiri. Ia menyeru kaumnya menyembah Allah dan bersyukur atas kerajaan yang tidak akan dimiliki siapa pun sesudahnya.', pelajaran: 'Kekayaan dan kekuasaan adalah ujian; hati yang selalu bersyukur jauh lebih berharga.' },
  { judul: 'Daud Pemberani Pengalah Jalut', tokoh: 'Nabi Daud', teks: 'Daud masih remaja ketika pasukan Thalut merasa lemah menghadapi raksasa Jalut, tetapi ia tetap maju dengan membawa umban dan batu. Satu lemparan mengena dan Jalut tewas, lalu kemenangan besar itu membuat Daud dihormati. Allah kemudian mengangkatnya menjadi nabi sekaligus raja. Ia diberi kitab Zabur yang berisi pujian dan nasihat untuk hamba yang berakal. Suaranya sangat merdu sehingga gunung dan burung bertasbih bersamanya di pagi dan petang hari. Sebagai raja ia tetap adil, dan ia bekerja dengan tangannya sendiri sebagai pandai besi agar makanannya halal.', pelajaran: 'Keberanian disertai persiapan matang, kerendahan hati pemimpin, dan semangat mencari rezeki halal.' },
  { judul: 'Ayub Teladan Kesabaran', tokoh: 'Nabi Ayub', teks: 'Ayub adalah orang kaya, dermawan, dan rajin beribadah di antara kaumnya. Allah mengujinya berlapis: harta dan ternaknya habis musnah, anak-anaknya meninggal, lalu tubuhnya terserang penyakit bertahun-tahun. Ulat dan luka membuatnya dijauhi orang, tetapi lidahnya tetap basah berzikir dan tak pernah berkeluh kesah. Istrinya pun tetap setia melayaninya dalam kemiskinan. Ayub tidak pernah marah pada takdir dan hanya memohon rahmat Allah. Ketika kesabaran itu terbukti, Allah menyembuhkannya dengan diminum air mata air, lalu mengembalikan keluarga dan hartanya berlipat ganda.', pelajaran: 'Sabar dan redha ketika diuji, karena Allah mengganti kesabaran dengan karunia yang lebih besar.' },
  { judul: 'Yunus di Perut Ikan', tokoh: 'Nabi Yunus', teks: 'Yunus diutus ke penduduk Niniwe yang awalnya keras kepala menolak seruannya. Merasa lelah dan menyimpulkan bahwa azab akan segera datang, ia pergi meninggalkan kaumnya dengan marah. Ia naik kapal penuh penumpang, lalu melempar undian yang jatuh atas namanya dan ia dibuang ke laut. Di tengah gelap gulita seekor ikan besar menelannya. Di dalam perut ikan tiga malam ia bertasbih: la ilaha illa anta subhanaka inni kuntu minazh-zhalimin. Allah menyelamatkannya dan membenarkan doanya, dan penduduk Niniwe akhirnya beriman secara berjamaah. Karena kisah itu Yunus digelari Dzun-Nun, sahibi ikan.', pelajaran: 'Doa dan tasbih saat diuji menolong, sekaligus peringatan agar tidak tergesa-gesa menghakimi kaum.' },
  { judul: 'Abu Bakar ash-Shiddiq', tokoh: 'Abu Bakar ash-Shiddiq', teks: "Abu Bakar adalah sahabat terdekat Rasulullah dan laki-laki pertama yang beriman setelah Nabi. Sebelum Islam ia dikenal jujur, lembut, dan pandai berdagang. Ia memerdekakan budak yang disiksa karena masuk Islam seperti Bilal dan Amir bin Fuhairah. Ketika kaum musyrikin mendustakan peristiwa Isra Mi'raj, ia langsung membenarkan tanpa ragu sehingga digelari ash-Shiddiq. Ia menemani Rasulullah dalam hijrah menuju Madinah dan bersamanya bersembunyi di gua Tsur. Setelah wafatnya Nabi ia menjadi khalifah pertama, menumpas nabi-nabi palsu dan mempertahankan satuannya. Ia yang menggagas pengumpulan mushaf Al-Qur'an dan memerintah dengan hidup sederhana.", pelajaran: 'Kejujuran, pengorbanan harta untuk dakwah, dan keteguhan mengikuti kebenaran tanpa ragu.' },
  { judul: 'Umar bin Khattab Sang Adil', tokoh: 'Umar bin Khattab', teks: 'Umar dikenal keras dan keras kepala, namun setelah masuk Islam ia justru tegas membelanya. Berkat sikapnya, umat Islam pertama kali berani sholat berjamaah di depan Ka\'bah. Ia menjadi khalifah kedua dan memperluas wilayah Islam hingga Persia dan Syam. Di puncak kekuasaan ia tetap berjubah kasar, tinggal sederhana, dan berkeliling di malam hari memeriksa keadaan rakyat. Suatu malam ia mengetuk pintu seorang ibu dan bertanya, "sejak kapan kamu menindas rakyat?" hingga disebut sebagai teladan pemimpin yang adil. Ia digelari Amirul Mukminin dan mengundurkan diri dari jabatan jika melewati garis batas harta milik negara.', pelajaran: 'Keadilan dan tanggung jawab pemimpin; kekuatan sifat keras diarahkan untuk menegakkan kebenaran.' },
  { judul: 'Bilal bin Rabah Muadzin Pertama', tokoh: 'Bilal bin Rabah', teks: 'Bilal adalah budak berdarah Habasyah yang masuk Islam di usia muda. Majikannya, Umayyah bin Khalaf, menyeretnya ke gurun pasir dan menindihnya dengan batu besar yang panas. Meski kulitnya terbakar, Bilal tetap berseru "Ahad, Ahad" yang berarti Yang Maha Esa. Abu Bakar datang menebus dan memerdekakannya dari penyiksaan itu. Setelah bebas ia menjadi sahabat dekat Rasulullah dan dipilih sebagai muadzin pertama karena suaranya merdu. Saat Fathu Makkah ia mengumandangkan adzan di atas atap Ka\'bah. Sepanjang hidupnya Bilal setia menjaga waktu sholat dan mengabari umat Islam.', pelajaran: 'Iman yang teguh saat disiksa, ketaatan dalam ibadah, dan tidak menganggap rendah siapa pun berdasarkan keturunan.' },
  { judul: 'Khadijah Istri Setia Pertama', tokoh: 'Khadijah binti Khuwailid', teks: 'Khadijah adalah pedagang sukses dari kalangan Quraisy yang terkenal jujur dan terhormat. Ia menikahi Muhammad yang saat itu bekerja memimpin kafilah dagangnya. Ketika wahyu pertama turun di gua Hira, Nabi pulang gemetar dan berkata "dungdungkan aku", lalu Khadijah menguatkan bahwa Allah tidak akan menyengsarakan orang yang jujur, amanah, dan menyayangi kerabat. Ia adalah orang pertama yang beriman, bahkan lebih dulu daripada kaum laki-laki terkemuka. Harta ia habiskan untuk menopang dakwah dan menerima ujian pemboikotan bertahun-tahun di lembah. Rasulullah tetap mengenang jasa dan cintanya sampai akhir hayat.', pelajaran: 'Menemani dan menguatkan keluarga dalam menghadapi ujian, serta berbagi harta untuk kebaikan.' },
]);

/** Bank doa setelah sholat (istighfar, dzikir, ayat kursi, 3 qul, dll). */
export const DOA_SHOLAT = /** @type {Doa[]} */ ([
  { nama: 'Istighfar 3x', arab: 'أَسْتَغْفِرُ اللّٰهَ الْعَظِيْمَ (3x)', latin: "astaghfirullāhal-'aẓīm (3x)", arti: 'Aku memohon ampun kepada Allah Yang Maha Agung (dibaca tiga kali).' },
  { nama: 'Allahumma antas-salam', arab: 'اللّٰهُمَّ أَنْتَ السَّلَامُ وَمِنْكَ السَّلَامُ تَبَارَكْتَ يَا ذَا الْجَلَالِ وَالْإِكْرَامِ', latin: "allāhumma antas-salām wa minkas-salām tabārakta yā żal-jalāli wal-ikrām", arti: 'Ya Allah, Engkau Maha Sejahtera dan dari-Mu segala kesejahteraan. Maha Suci Engkau, wahai Pemilik Keagungan dan Kemuliaan.' },
  { nama: 'Ayat Kursi', arab: 'اللّٰهُ لَا إِلٰهَ إِلَّا هُوَ الْحَيُّ الْقَيُّوْمُ لَا تَأْخُذُهُ سِنَةٌ وَلَا نَوْمٌ لَهُ مَا فِي السَّمٰوَاتِ وَمَا فِي الْأَرْضِ مَنْ ذَا الَّذِيْ يَشْفَعُ عِنْدَهُ إِلَّا بِإِذْنِهِ يَعْلَمُ مَا بَيْنَ أَيْدِيْهِمْ وَمَا خَلْفَهُمْ وَلَا يُحِيْطُوْنَ بِشَيْءٍ مِنْ عِلْمِهِ إِلَّا بِمَا شَاءَ وَسِعَ كُرْسِيُّهُ السَّمٰوَاتِ وَالْأَرْضَ وَلَا يَؤُوْدُهُ حِفْظُهُمَا وَهُوَ الْعَلِيُّ الْعَظِيْمُ', latin: "Allāhu lā ilāha illā huwal-ḥayyul-qayyūm, lā ta'khużuhū sinatuw wa lā naum, lahū mā fis-samāwāti wa mā fil-arḍ, man żallażī yasyfa'u 'indahū illā bi'iżnih, ya'lamu mā baina aidīhim wa mā khalfahum, wa lā yuḥīṭūna bisyai'im min 'ilmihī illā bimā syā', wasi'a kursiyyuhus-samāwāti wal-arḍ, wa lā ya'ūduhū ḥifẓuhumā, wa huwal-'aliyyul-'aẓīm", arti: 'Allah, tidak ada tuhan selain Dia, Yang Maha Hidup lagi Maha Berdiri Sendiri. Mengantuk dan tidur tidak menguasai-Nya. Milik-Nya apa yang di langit dan di bumi. Tidak ada yang dapat memberi syafaat di sisi-Nya tanpa izin-Nya. Dia mengetahui apa yang di hadapan dan di belakang mereka. Mereka tidak mengetahui sesuatu dari ilmu-Nya kecuali apa yang Dia kehendaki. Kursi-Nya meliputi langit dan bumi, dan Dia tidak merasa berat menjaga keduanya. Dialah Yang Maha Tinggi lagi Maha Agung (QS Al-Baqarah: 255).' },
  { nama: 'Al-Ikhlas', arab: 'قُلْ هُوَ اللّٰهُ أَحَدٌ اللّٰهُ الصَّمَدُ لَمْ يَلِدْ وَلَمْ يُوْلَدْ وَلَمْ يَكُنْ لَهُ كُفُوًا اَحَدٌ', latin: 'qul huwallāhu aḥad, allāhuṣ-ṣamad, lam yalid wa lam yūlad, wa lam yakul lahū kufuwan aḥad', arti: 'Katakanlah, Dialah Allah Yang Maha Esa. Allah tempat meminta segala sesuatu. Dia tidak beranak dan tidak pula diperanakkan, dan tidak ada satu pun yang setara dengan-Nya.' },
  { nama: 'Al-Falaq', arab: 'قُلْ اَعُوْذُ بِرَبِّ الْفَلَقِ مِنْ شَرِّ مَا خَلَقَ وَمِنْ شَرِّ غَاسِقٍ اِذَا وَقَبَ وَمِنْ شَرِّ النَّفّٰثٰتِ فِي الْعُقَدِ وَمِنْ شَرِّ حَاسِدٍ اِذَا حَسَدَ', latin: "qul a'ūżu birabbil-falaq, min syarri mā khalaq, wa min syarri gāsiqin iżā waqab, wa min syrrin-naffāṡāti fil-'uqad, wa min syarri ḥāsidin iżā ḥasad", arti: 'Katakanlah, aku berlindung kepada Tuhan yang menguasai subuh dari kejahatan makhluk-Nya, dari kejahatan malam apabila telah gelap gulita, dari kejahatan perempuan penyihir pada simpul, dan dari kejahatan orang yang dengki jika ia dengki.' },
  { nama: 'An-Nas', arab: 'قُلْ اَعُوْذُ بِرَبِّ النَّاسِ مَلِكِ النَّاسِ اِلٰهِ النَّاسِ مِنْ شَرِّ الْوَسْوَاسِ الْخَنَّاسِ الَّذِيْ يُوَسْوِسُ فِي صُدُوْرِ النَّاسِ مِنَ الْجِنَّةِ وَالنَّاسِ', latin: "qul a'ūżu rabbin-nās, malikin-nās, ilāhin-nās, min syrril-waswāsil-khannās, allażī yuwaswisu fī ṣudūrin-nās, minal-jinnati wan-nās", arti: 'Katakanlah, aku berlindung kepada Tuhan manusia, Raja manusia, Sembahan manusia, dari kejahatan bisikan setan yang bersembunyi, yang membisikkan (kejahatan) ke dalam dada manusia, dari (golongan) jin dan manusia.' },
  { nama: 'Tasbih 33 33 33', arab: 'سُبْحَانَ اللّٰهِ (33x) ، الْحَمْدُ لِلّٰهِ (33x) ، اللّٰهُ أَكْبَرُ (33x)', latin: 'subḥānallāh (33x), alḥamdulillāh (33x), allāhu akbar (33x)', arti: 'Maha Suci Allah, segala pujian bagi Allah, Allah Maha Besar — masing-masing 33 kali.' },
  { nama: 'Tahmildan Kamilin', arab: 'لَا إِلٰهَ إِلَّا اللّٰهُ وَحْدَهُ لَا شَرِيْكَ لَهُ لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ وَهُوَ عَلَى كُلِّ شَيْءٍ قَدِيْرٌ', latin: "lā ilāha illallāhu waḥdahū lā syarīka lah, lahul-mulku wa lahul-ḥamdu wa huwa 'alā kulli syai'in qadīr", arti: 'Tidak ada tuhan yang berhak disembah kecuali Allah semata, tiada sekutu bagi-Nya. Milik-Nya kerajaan dan pujian, dan Dia Maha Kuasa atas segala sesuatu.' },
  { nama: 'Doa La Ilaha Illallahu', arab: 'لَا إِلٰهَ إِلَّا اللّٰهُ وَحْدَهُ لَا شَرِيْكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ وَهُوَ عَلَى كُلِّ شَيْءٍ قَدِيْرٌ، اللّٰهُمَّ لَا مَانِعَ لِمَا أَعْطَيْتَ وَلَا مُعْطِيَ لِمَا مَنَعْتَ وَلَا يَنْفَعُ ذَا الْجَدِّ مِنْكَ الْجَدُّ', latin: "lā ilāha illallāhu waḥdahū lā syarīka lah, lahul-mulku wa lahul-ḥamdu wa huwa 'alā kulli syai'in qadīr, allāhumma lā māni'a limā a'ṭaita wa lā mu'ṭiya limā mana'ta wa lā yanfa'u żal-jaddi minkal-jadd", arti: 'Tidak ada tuhan selain Allah semata, tiada sekutu bagi-Nya; milik-Nya kerajaan dan pujian, Dia Maha Kuasa atas segala sesuatu. Ya Allah, tidak ada yang dapat menahan apa yang Engkau berikan, dan tidak ada yang dapat memberi apa yang Engkau tahan; dan tidak bermanfaat kemuliaan dari orang yang mulia (melawan) kemuliaan-Mu.' },
  { nama: 'Allahumma A-Inni', arab: 'اللّٰهُمَّ أَعِنِّيْ عَلَى ذِكْرِكَ وَشُكْرِكَ وَحُسْنِ عِبَادَتِكَ', latin: "allāhumma a'innī 'alā żikrika wa syukrika wa ḥusni 'ibādatik", arti: 'Ya Allah, tolonglah aku untuk mengingat-Mu, mensyukuri-Mu, dan beribadah dengan baik kepada-Mu.' },
]);

/** Bank doa harian umum (bangun tidur sampai sebelum tidur). */
export const DOA_HARIAN = /** @type {Doa[]} */ ([
  { nama: 'Bangun tidur', arab: 'الْحَمْدُ لِلّٰهِ الَّذِيْ أَحْيَانَا بَعْدَ مَا أَمَاتَنَا وَإِلَيْهِ النُّشُوْرُ', latin: "alḥamdulillāhil-lażī aḥyānā ba'da mā amātanā wa ilaihin-nusyūr", arti: 'Segala pujian bagi Allah yang menghidupkan kami setelah mematikan kami, dan hanya kepada-Nya kami dibangkitkan.' },
  { nama: 'Sebelum makan', arab: 'بِسْمِ اللّٰهِ وَعَلَى بَرَكَةِ اللّٰهِ', latin: "bismillāhi wa 'alā barakatillāh", arti: 'Dengan nama Allah dan dengan berkah Allah.' },
  { nama: 'Lupa bismillah awal makan', arab: 'بِسْمِ اللّٰهِ أَوَّلَهُ وَآخِرَهُ', latin: "bismillāhi awwalahū wa ākhirahū", arti: 'Dengan nama Allah pada awalnya dan akhirnya.' },
  { nama: 'Selesai makan', arab: 'الْحَمْدُ لِلّٰهِ الَّذِيْ أَطْعَمَنَا وَسَقَانَا وَجَعَلَنَا مُسْلِمِيْنَ', latin: "alḥamdulillāhil-lażī aṭ'amanā wa saqānā wa ja'alnā muslimīn", arti: 'Segala pujian bagi Allah yang memberi kami makan dan minum, serta menjadikan kami muslim.' },
  { nama: 'Sebelum tidur', arab: 'بِاسْمِكَ اللّٰهُمَّ أَمُوْتُ وَأَحْيَا', latin: 'bismika allāhumma amūtu wa aḥyā', arti: 'Dengan nama-Mu ya Allah aku mati dan aku hidup.' },
  { nama: 'Keluar rumah', arab: 'بِسْمِ اللّٰهِ تَوَكَّلْتُ عَلَى اللّٰهِ وَلَا حَوْلَ وَلَا قُوَّةَ إِلَّا بِاللّٰهِ', latin: "bismillāhi tawakkaltu 'alallāh, wa lā ḥaula wa lā quwwata illā billāh", arti: 'Dengan nama Allah, aku bertawakal kepada Allah; tiada daya dan kekuatan kecuali dengan pertolongan Allah.' },
  { nama: 'Masuk rumah', arab: 'بِسْمِ اللّٰهِ وَلَجْنَا وَبِسْمِ اللّٰهِ خَرَجْنَا وَعَلَى رَبِّنَا تَوَكَّلْنَا', latin: "bismillāhi walajnā wa bismillāhi kharajnā wa 'alā rabbinā tawakkalnā", arti: 'Dengan nama Allah kami masuk, dengan nama Allah kami keluar, dan kepada Tuhan kami bertawakal.' },
  { nama: 'Masuk kamar mandi', arab: 'بِسْمِ اللّٰهِ اللّٰهُمَّ إِنِّيْ أَعُوْذُ بِكَ مِنَ الْخُبْثِ وَالْخَبَائِثِ', latin: "bismillāh, allāhumma innī a'ūżu bika minal-khubṡi wal-khabā'iṡ", arti: 'Dengan nama Allah, ya Allah aku berlindung kepada-Mu dari setan laki-laki dan setan perempuan.' },
  { nama: 'Keluar kamar mandi', arab: 'غُفْرَانَكَ', latin: 'gufrānak', arti: 'Aku memohon ampunan-Mu.' },
  { nama: 'Bepergian (safar)', arab: 'سُبْحَانَ الَّذِيْ سَخَّرَ لَنَا هٰذَا وَمَا كُنَّا لَهُ مُقْرِنِيْنَ وَإِنَّا إِلَى رَبِّنَا لَمُنْقَلِبُوْنَ', latin: "subḥānal-lażī sakhkhara lanā hāżā wa mā kunnā lahū muqrinīn, wa innā ilā rabbinā lamunqalibūn", arti: 'Maha Suci Allah yang menundukkan (kendaraan) ini untuk kami, padahal kami tidak mampu menguasainya; dan sesungguhnya hanya kepada Tuhan kami kami akan kembali.' },
  { nama: 'Hujan turun', arab: 'اللّٰهُمَّ صَيِّبًا نَافِعًا', latin: "allāhumma ṣayyiban nāfi'an", arti: 'Ya Allah, jadikanlah hujan ini hujan yang bermanfaat.' },
  { nama: 'Melihat bulan baru', arab: 'اللّٰهُمَّ أَهِلَّهُ عَلَيْنَا بِالْأَمْنِ وَالْإِيْمَانِ وَالسَّلَامَةِ وَالْإِسْلَامِ', latin: "allāhumma ahillahū 'alainā bil-amni wal-īmāni was-salāmati wal-islām", arti: 'Ya Allah, jadikanlah bulan ini turun atas kami dengan (membawa) keamanan, keimanan, keselamatan, dan Islam.' },
  { nama: 'Kemasukan hal tak baik', arab: 'أَعُوْذُ بِاللّٰهِ مِنَ الشَّيْطَانِ الرَّجِيْمِ', latin: "a'ūżu billāhi minasy-syaiṭānir-rajīm", arti: 'Aku berlindung kepada Allah dari setan yang terkutuk.' },
  { nama: 'Mendengar bersin', arab: 'يَرْحَمُكَ اللّٰهُ', latin: 'yaḥmukallāh', arti: 'Semoga Allah merahmatimu (ucapan bagi yang mendengar bersin).' },
  { nama: 'Masuk masjid', arab: 'اللّٰهُمَّ افْتَحْ لِيْ أَبْوَابَ رَحْمَتِكَ', latin: "allāhummaf-taḥ lī abwāba raḥmatik", arti: 'Ya Allah, bukakanlah untukku pintu-pintu rahmat-Mu.' },
]);

// ---------- Pencarian & resolusi ----------

function norm(value) {
  return String(value ?? '').toLowerCase().replace(/\s+/g, ' ').trim();
}

function errorDaftar(label, kunci, pilihan) {
  return new Error(`${label} tidak dikenal: "${kunci}". Pilihan: ${pilihan.join(', ')}.`);
}

const TATA_ALIAS = { solat: 'sholat', sholat: 'sholat', wudu: 'wudhu', wudhu: 'wudhu' };

/**
 * Niat ibadah: sholat 5 waktu, wudhu, puasa Ramadhan, dan qadha puasa.
 * @param {string} nama 'subuh'|'zuhur'|'asar'|'maghrib'|'isya'|'wudhu'|'puasa'|'qadha'
 * @returns {NiatIbadah}
 */
export function niatIbadah(nama) {
  const niat = NIAT_IBADAH[norm(nama)];
  if (!niat) throw errorDaftar('Nama ibadah', nama, Object.keys(NIAT_IBADAH));
  return niat;
}

/**
 * Tata cara ringkas sholat (rakaat + urutan gerakan) atau wudhu (6 langkah).
 * @param {string} nama 'sholat' | 'wudhu'
 * @returns {TataCara}
 */
export function tataCaraIbadah(nama) {
  const key = TATA_ALIAS[norm(nama)];
  if (!key) throw errorDaftar('Tata cara ibadah', nama, ['sholat', 'wudhu']);
  return TATA_CARA[key];
}

/**
 * Satu Asmaul Husna; tanpa argumen → nama acak.
 * @param {number | string} [nomor] 1-99
 * @returns {AsmaulHusnaEntry}
 */
export function asmaulHusna(nomor = Math.ceil(Math.random() * ASMAUL_HUSNA.length)) {
  const n = Math.round(Number(nomor));
  if (!Number.isFinite(n) || n < 1 || n > ASMAUL_HUSNA.length) {
    throw new Error(`Nomor asmaul husna harus 1-${ASMAUL_HUSNA.length}, dapat: ${nomor}.`);
  }
  return ASMAUL_HUSNA[n - 1];
}

/**
 * Cari Asmaul Husna berdasarkan substring latin (case-insensitive).
 * @param {string} kata
 * @returns {AsmaulHusnaEntry[]}
 */
export function asmaulHusnaCari(kata) {
  const q = norm(kata);
  if (!q) return [];
  return ASMAUL_HUSNA.filter((e) => norm(e.latin).includes(q));
}

/**
 * Cari kisah berdasarkan substring tokoh atau judul (case-insensitive).
 * @param {string} kata
 * @returns {Kisah[]}
 */
export function kisahTokoh(kata) {
  const q = norm(kata);
  if (!q) return [];
  return KISAH.filter((k) => norm(k.tokoh).includes(q) || norm(k.judul).includes(q));
}

/**
 * Satu kisah acak.
 * @param {() => number} [rand]
 * @returns {Kisah}
 */
export function kisahAcak(rand = Math.random) {
  return KISAH[Math.floor(rand() * KISAH.length)] ?? KISAH[KISAH.length - 1];
}

/** Daftar judul kisah yang tersedia. @returns {string[]} */
export function kisahList() {
  return KISAH.map((k) => k.judul);
}

/**
 * Doa setelah sholat berdasarkan nama (substring) atau nomor 1-N.
 * @param {string | number} kunci
 * @returns {Doa}
 */
export function doaSholat(kunci) {
  const n = Number(kunci);
  if (String(kunci).trim() !== '' && Number.isInteger(n) && n >= 1 && n <= DOA_SHOLAT.length) {
    return DOA_SHOLAT[n - 1];
  }
  const q = norm(kunci);
  const namaDoa = DOA_SHOLAT.map((d) => d.nama);
  if (!q) throw errorDaftar('Doa setelah sholat', kunci, namaDoa);
  const ketemu = DOA_SHOLAT.find((d) => norm(d.nama).includes(q));
  if (!ketemu) throw errorDaftar('Doa setelah sholat', kunci, namaDoa);
  return ketemu;
}

/** Daftar nama doa setelah sholat. @returns {string[]} */
export function doaSholatSemua() {
  return DOA_SHOLAT.map((d) => d.nama);
}

/**
 * Doa harian berdasarkan nama (substring, case-insensitive).
 * @param {string} nama
 * @returns {Doa}
 */
export function doaHarian(nama) {
  const q = norm(nama);
  const namaDoa = DOA_HARIAN.map((d) => d.nama);
  if (!q) throw errorDaftar('Doa harian', nama, namaDoa);
  const ketemu = DOA_HARIAN.find((d) => norm(d.nama).includes(q));
  if (!ketemu) throw errorDaftar('Doa harian', nama, namaDoa);
  return ketemu;
}

/**
 * Doa harian acak.
 * @param {() => number} [rand]
 * @returns {Doa}
 */
export function doaAcak(rand = Math.random) {
  return DOA_HARIAN[Math.floor(rand() * DOA_HARIAN.length)] ?? DOA_HARIAN[DOA_HARIAN.length - 1];
}

// ---------- Format balasan chat ----------

const CATATAN_RUJUK = 'Rujuk ulama/kitab untuk detail bacaan.';

/**
 * @param {NiatIbadah | null} niat
 * @returns {string}
 */
export function formatNiat(niat) {
  if (!niat) return '';
  return `🕌 *Niat ${niat.nama}*\n${niat.arab}\n_${niat.latin}_\nArtinya: ${niat.arti}${niat.catatan ? `\n◉ ${niat.catatan}` : ''}`;
}

/**
 * @param {TataCara | null} tata
 * @returns {string}
 */
export function formatTataCara(tata) {
  if (!tata) return '';
  const judul = `🛐 *Tata Cara ${tata.nama.charAt(0).toUpperCase() + tata.nama.slice(1)}*`;
  if (tata.nama === 'sholat') {
    const rakaat = Object.entries(tata.rakaat)
      .map(([waktu, n]) => `\n◉ ${waktu}: ${n} rakaat`)
      .join('');
    const gerakan = tata.gerakan.map((g, i) => `\n${i + 1}. ${g}`).join('');
    return `${judul}\nRakaat fardhu:${rakaat}\n\nUrutan gerakan:${gerakan}\n◉ ${tata.catatan}`;
  }
  const langkah = tata.langkah.map((l, i) => `\n◉ ${i + 1}. ${l}`).join('');
  return `${judul}\nLangkah wudhu:${langkah}\n◉ ${tata.catatan}`;
}

/**
 * @param {AsmaulHusnaEntry | null} entry
 * @returns {string}
 */
export function formatAsmaulHusna(entry) {
  if (!entry) return '';
  return `✨ *Asmaul Husna #${entry.nomor}: ${entry.latin}*\n${entry.arab}\n_${entry.latin}_\nArtinya: ${entry.arti}\n◉ ${CATATAN_RUJUK}`;
}

/**
 * @param {Kisah | null} kisah
 * @returns {string}
 */
export function formatKisah(kisah) {
  if (!kisah) return '';
  return `📖 *${kisah.judul}*\nTokoh: ${kisah.tokoh}\n\n${kisah.teks}\n\n◉ Pelajaran: ${kisah.pelajaran}`;
}

/**
 * @param {Doa | null} doa
 * @returns {string}
 */
export function formatDoa(doa) {
  if (!doa) return '';
  return `🕌 *${doa.nama}*\n${doa.arab}\n_${doa.latin}_\nArtinya: ${doa.arti}\n◉ ${CATATAN_RUJUK}`;
}
