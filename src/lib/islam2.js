// Kit islami lanjutan data-tanam (tanpa jaringan): kamus istilah fiqih, tata
// cara haji & umrah, manasik, dzikir pagi-sore, tafsir ringkas Juz Amma, dan
// pelajaran + kuis tajwid dasar. Teks dari sumber umum (hisnul muslim, kitab
// manasik dkk) — selalu disarankan rujuk ulama/ustadz untuk detail hukum.

/** @typedef {{ istilah: string, arti: string, contoh?: string }} IstilahFiqih */
/** @typedef {{ status: 'rukun'|'wajib', nama: string, ket?: string }} RangkaianIbadah */
/** @typedef {{ jenis: 'umrah'|'haji', judul: string, rangkaian: RangkaianIbadah[], catatan: string }} TataHaji */
/** @typedef {{ fase: string, arab: string, latin: string, arti: string, catatan?: string }} Manasik */
/** @typedef {{ waktu: 'pagi'|'sore', nama: string, arab?: string, latin: string, arti: string, jumlah: string }} DzikirWaktu */
/** @typedef {{ nomor: number, nama: string, artiNama: string, jumlahAyat: number, tema: string, pesanUtama: string }} JuzAmmaSurah */
/** @typedef {{ hukum: string, penjelasan: string, contoh: string, caraBaca: string }} HukumTajwid */
/** @typedef {{ tanya: string, opsi: [string, string, string], kunci: 0|1|2, penjelasan?: string }} SoalTajwid */
/** @typedef {{ nomor: number, total: number, pertanyaan: string, opsi: string[] }} TampilanKuisTajwid */
/**
 * @typedef {Object} HasilJawabTajwid
 * @property {boolean} benar
 * @property {string} jawabanBenar
 * @property {string} jawabanUser
 * @property {{ benar: number, salah: number }} skor
 * @property {number} nomor Nomor soal yang baru dijawab.
 * @property {number} total
 * @property {number} sisa
 * @property {boolean} [selesai]
 * @property {string} [pesan] Ringkasan akhir, hanya saat selesai.
 */
/** @typedef {{ error: string }} HasilInvalidTajwid */

// ---------- 1. Kamus istilah fiqih ----------

/** Bank istilah fiqih dasar (makna umum menurut jumhur ulama). */
export const FIQIH_TERMS = /** @type {IstilahFiqih[]} */ ([
  { istilah: 'Wudhu', arti: 'Bersuci dengan air untuk menghilangkan hadats kecil sebelum sholat.', contoh: 'Membasuh wajah, tangan, kepala, dan kaki sebelum sholat.' },
  { istilah: 'Tayammum', arti: 'Bersuci dengan debu suci menggantikan wudhu bila tak ada air atau tak mampu memakainya.', contoh: 'Mengusap wajah dan kedua tangan dengan debu suci saat safar tanpa air.' },
  { istilah: 'Niat', arti: 'Sengaja dalam hati mengerjakan ibadah untuk Allah; tidak wajib diucapkan.', contoh: 'Niat puasa Ramadhan di dalam hati sebelum fajar.' },
  { istilah: 'Qadha', arti: 'Menunaikan ibadah fardhu yang tertinggal pada waktunya.', contoh: 'Qadha sholat zuhur yang tertinggal saat bepergian.' },
  { istilah: 'Kaffarah', arti: 'Denda atau tebusan atas pelanggaran tertentu dalam ibadah.', contoh: 'Memberi makan 60 orang miskin karena sengaja membatalkan puasa dengan jima\'.' },
  { istilah: 'Mahram', arti: 'Kerabat yang diharamkan nikah selamanya, dan (bagi perempuan) pendamping sah dalam perjalanan jauh.', contoh: 'Ayah, saudara laki-laki, paman, dan anak kandung.' },
  { istilah: 'Nifas', arti: 'Darah yang keluar dari rahim setelah melahirkan.', contoh: 'Ibu yang baru melahirkan dilarang sholat selama masa nifas (maksimal ±40 hari).' },
  { istilah: 'Haid', arti: 'Darah haid bulanan perempuan; selama haid sholat dan puasa dihentikan.', contoh: 'Perempuan yang haid tidak sholat, lalu mengqadha puasanya setelah suci.' },
  { istilah: 'Istihadhah', arti: 'Darah keluar terus-menerus di luar waktu haid yang wajar; tetap dianggap suci.', contoh: 'Perempuan beristihadhah wajib mandi lalu sholat meski darah masih keluar.' },
  { istilah: 'Khuf', arti: "Tutup kaki kulit; boleh diusap (mash) menggantikan membasuh kaki bagi yang mu'tamad wudhunya.", contoh: 'Mengusap permukaan khuf atas wudhu, selama satu hari satu malam (musafir tiga hari tiga malam).' },
  { istilah: 'Qashar', arti: 'Meringkas sholat 4 rakaat menjadi 2 rakaat saat safar jauh.', contoh: 'Zuhur 4 rakaat disunnahkan qashar menjadi 2 rakaat bagi musafir ±89 km.' },
  { istilah: "Jama'", arti: 'Menggabungkan dua sholat dalam satu waktu (jamak taqdim atau ta\'khir) saat safar, hujan, atau darurat lain.', contoh: 'Zuhur dan asar disholat berjamaah pada waktu zuhur saat safar.' },
  { istilah: 'Mahr', arti: 'Mahar: pemberian wajib suami kepada istri karena akad nikah.', contoh: 'Mahr bisa uang, emas, atau barang bernilai yang disepakati saat akad.' },
  { istilah: 'Iddah', arti: 'Masa tunggu perempuan setelah suami meninggal atau diceraikan sebelum boleh menikah lagi.', contoh: 'Iddah cerai bagi yang masih haid: tiga kali suci.' },
  { istilah: 'Rukun', arti: 'Unsur ibadah yang menentukan sah-tidaknya, tidak boleh ditinggalkan atau diganti qadha.', contoh: 'Rukun sholat: niat, berdiri, membaca Al-Fatihah, ruku, sujud, dst.' },
  { istilah: 'Fardhu', arti: 'Kewajiban yang tidak boleh ditinggalkan; meninggalkannya berdosa.', contoh: 'Sholat 5 waktu adalah fardhu ain bagi mukallaf.' },
  { istilah: 'Sunnah', arti: 'Ibadah yang dianjurkan; pahala jika dikerjakan, tidak berdosa bila ditinggalkan.', contoh: 'Sholat dhuha dan rawatib adalah sunnah muakkadah.' },
  { istilah: 'Makruh', arti: 'Perkara yang dianjurkan ditinggalkan; mengerjakannya tidak berdosa, meninggalkannya mendapat pahala.', contoh: 'Memakai kain yang ada gambar saat sholat dinilai makruh sebagian ulama.' },
  { istilah: 'Haram', arti: 'Perkara yang dilarang; mengerjakannya berdosa, meninggalkannya mendapat pahala.', contoh: 'Minum khamr dan memakan bangkai hukumnya haram.' },
  { istilah: 'Mubah', arti: 'Perkara yang boleh dikerjakan atau ditinggalkan tanpa pahala maupun dosa.', contoh: 'Makan nasi, minum air putih, dan berjalan kaki hukumnya mubah.' },
  { istilah: 'Najis', arti: 'Benda kotor yang menghalangi sahnya sholat bila menempel pada badan, pakaian, atau tempat.', contoh: 'Air kencing dan bangkai (kecuali ikan/belalang) hukumnya najis.' },
  { istilah: 'Suci', arti: 'Bersih dari hadats dan najis; syarat sahnya sholat.', contoh: 'Pakaian yang basah air kencing tidak boleh dipakai sholat sebelum disuci.' },
  { istilah: 'Azan', arti: 'Seruan mengabari masuknya waktu sholat.', contoh: 'Allahu akbar, asyhadu an la ilaha illallah, ... diucapkan muadzin.' },
  { istilah: 'Iqamah', arti: 'Seruan memulai sholat berjamaah, dibaca cepat setelah azan.', contoh: 'Iqamah sama kalimatnya dengan azan, ditambah "qad qamatish sholah".' },
  { istilah: 'Imam', arti: 'Pemimpin sholat berjamaah yang berdiri paling depan.', contoh: 'Imam membaca Al-Fatihah dan surah dengan suara jelas saat subuh/maghrib/isya.' },
  { istilah: 'Makmum', arti: 'Orang yang mengikuti sholat di belakang imam.', contoh: 'Makmum tidak membaca surah tambahan saat imam membaca dengan suara.' },
  { istilah: "Sa'i", arti: 'Berjalan-lari ringan 7 perjalanan antara bukit Shafa dan Marwah, rukun umrah & haji.', contoh: "Sa'i dimulai di Shafa dan berakhir di Marwah." },
  { istilah: 'Thawaf', arti: 'Mengelilingi Ka\'bah 7 putaran menghadap sisi kiri, rukun umrah & haji.', contoh: 'Thawaf ifadhah dilakukan setelah mabit Muzdalifah pada hari raya Idul Adha.' },
  { istilah: 'Wukuf', arti: 'Berada (hadir) di padang Arafah pada 9 Dzulhijjah; rukun haji utama.', contoh: 'Wukuf dari tergelincir matahari 9 Dzulhijjah sampai terbenamnya.' },
  { istilah: 'Mabit', arti: 'Menginap satu malam; wajib di Muzdalifah dan Mina bagi jamaah haji.', contoh: 'Mabit di Mina malam-malam 11, 12, (dan 13) Dzulhijjah.' },
  { istilah: 'Ihram', arti: 'Niat memulai umrah/haji disertai memakai pakaian ihram dan meninggalkan larangan ihram.', contoh: 'Niat umrah: labbaikallahumma \'umratan, diucapkan di miqat.' },
  { istilah: 'Talbiyah', arti: 'Bacaan pujian yang diucapkan jamaah sejak niat ihram sampai melihat Baitullah.', contoh: 'Labbaikallahumma labbaik, labbaika la syarika laka labbaik.' },
  { istilah: 'Tahallul', arti: 'Keluar dari larangan ihram, dengan tanda utama mencukur atau memendekkan rambut.', contoh: 'Tahallul pertama setelah lempar jumrah Aqabah: pakaian biasa boleh dipakai.' },
  { istilah: 'Miqat', arti: 'Batas waktu dan tempat memulai niat ihram.', contoh: 'Miqat orang Indonesia umumnya Qarnul Manazil (Yalamlam) di kapal/pesawat.' },
  { istilah: 'Jamrah', arti: 'Tiang tempat melempar batu (melontar) di Mina.', contoh: 'Jumrah Aqabah, jumrah ula, jumrah wustha.' },
  { istilah: 'Hadats', arti: 'Keadaan yang menghalangi sahnya sholat; kecil (berkumur dsb) atau besar (mandi wajib).', contoh: 'Hadas kecil cukup wudhu, hadats besar wajib mandi junub.' },
]);

/**
 * Cari istilah fiqih dengan substring (istilah atau arti), case-insensitive.
 * Error dengan saran bila kata kosong atau tak ketemu.
 * @param {string} kata
 * @returns {IstilahFiqih[]}
 */
export function fiqihCari(kata) {
  const q = norm(kata);
  if (!q) {
    throw new Error(`Kata kunci kosong. Contoh: .fiqih tayammum. Istilah tersedia: ${FIQIH_TERMS.map((t) => t.istilah).slice(0, 12).join(', ')}, ...`);
  }
  const hasil = FIQIH_TERMS.filter((t) => norm(t.istilah).includes(q) || norm(t.arti).includes(q));
  if (!hasil.length) {
    throw new Error(`Istilah "${kata}" tidak ditemukan. Coba: ${sarankanIstilah(q)}`);
  }
  return hasil;
}

/** Tiga istilah terdekat (awalan/irama huruf) sebagai saran error. */
function sarankanIstilah(q) {
  const dekat = FIQIH_TERMS
    .filter((t) => norm(t.istilah).startsWith(q[0]) || norm(t.istilah).slice(0, 2) === q.slice(0, 2))
    .map((t) => t.istilah)
    .slice(0, 3);
  return dekat.length ? dekat.join(', ') : FIQIH_TERMS.slice(0, 3).map((t) => t.istilah).join(', ');
}

// ---------- Helper ----------

/** Normalisasi: lowercase, rapikan spasi. */
function norm(value) {
  return String(value ?? '').toLowerCase().replace(/\s+/g, ' ').trim();
}

// ---------- 2. Tata cara haji & umrah ----------

const TATA_HAJI = /** @type {Record<'umrah'|'haji', TataHaji>} */ ({
  umrah: {
    jenis: 'umrah',
    judul: 'Tata Cara Umrah',
    rangkaian: [
      { status: 'rukun', nama: 'Ihram & niat umrah dari miqat', ket: "Niat: labbaikallahumma 'umratan; larangan ihram mulai berlaku." },
      { status: 'rukun', nama: "Thawaf 7 putaran mengelilingi Ka'bah", ket: "Dimulai dan diakhiri di Hajar Aswad, Ka'bah di sisi kiri." },
      { status: 'rukun', nama: "Sa'i 7 perjalanan Shafa–Marwah", ket: "Dimulai di Shafa, berakhir di Marwah; berjalan, ada titik lari ringan bagi laki-laki." },
      { status: 'rukun', nama: 'Tahallul: mencukur/memendekkan rambut', ket: 'Setelah ini larangan ihram gugur dan umrah selesai.' },
      { status: 'rukun', nama: 'Tartib (berurutan)', ket: "Ihram → thawaf → sa'i → tahallul tidak boleh ditukar urutannya." },
    ],
    catatan: "Umrah rukunnya 5 sebagaimana hadits: ihram, thawaf, sa'i, tahallul, tartib. Rujuk ulama/ustadz untuk detail.",
  },
  haji: {
    jenis: 'haji',
    judul: 'Tata Cara Haji',
    rangkaian: [
      { status: 'rukun', nama: 'Ihram & niat haji dari miqat', ket: 'Niat: labbaikallahumma hajjatan; diniatkan dari miqat sesuai jalur perjalanan.' },
      { status: 'rukun', nama: 'Wukuf di Arafah 9 Dzulhijjah', ket: 'Dari tergelincir matahari sampai terbenam; rukun haji utama — siapa tidak hadir di Arafah, hajinya tidak sah.' },
      { status: 'wajib', nama: 'Mabit di Muzdalifah', ket: 'Sholat maghrib-isya jamak qashar, menginap sampai subuh 10 Dzulhijjah.' },
      { status: 'wajib', nama: 'Melontar jumrah Aqabah 10 Dzulhijjah (7 butir)', ket: 'Setiap butir mengucapkan bismillahi allahu akbar; boleh dilambangkan (naqad) bila uzur.' },
      { status: 'rukun', nama: 'Tahallul: mencukur/memendekkan rambut', ket: 'Tahallul pertama: pakaian biasa boleh dipakai, hubungan suami istri masih dilarang.' },
      { status: 'rukun', nama: 'Thawaf ifadhah', ket: "Mengelilingi Ka'bah 7 putaran setelah tahallul awal." },
      { status: 'rukun', nama: "Sa'i Shafa–Marwah", ket: '7 perjalanan, dilakukan setelah thawaf ifadhah.' },
      { status: 'wajib', nama: 'Mabit di Mina malam 11–13 Dzulhijjah', ket: 'Malam 13 boleh ditinggalkan (naqad) bagi yang ingin pulang cepat.' },
      { status: 'wajib', nama: 'Melontar 3 jumrah 11–13 Dzulhijjah', ket: 'Jumrah ula, wustha, lalu Aqabah — tiap jumrah 7 butir.' },
      { status: 'wajib', nama: "Thawaf wada' (perpisahan)", ket: 'Penutup haji bagi jamaah yang akan pulang jauh dari Makkah.' },
    ],
    catatan: "Rukun haji: ihram, wukuf, thawaf ifadhah, sa'i, tahallul, tartib. Yang wajib tertinggal didenda dam; rujuk ulama/ustadz.",
  },
});

/**
 * Rangkaian rukun/wajib haji atau umrah (bernomor).
 * @param {string} jenis 'umrah' | 'haji'
 * @returns {TataHaji}
 */
export function hajiTataCara(jenis) {
  const key = norm(jenis);
  if (key !== 'umrah' && key !== 'haji') {
    throw new Error(`Jenis tidak dikenal: "${jenis}". Pilihan: umrah, haji.`);
  }
  return TATA_HAJI[key];
}

// ---------- 3. Manasik haji ----------

/** Bank doa & manasik haji/umrah (hisnul muslim, kitab manasik umum). */
export const MANASIK = /** @type {Manasik[]} */ ([
  { fase: 'Niat ihram umrah', arab: 'لَبَّيْكَ اللّٰهُمَّ عُمْرَةً', latin: "labbaikallāhumma 'umratan", arti: 'Aku penuhi seruan-Mu ya Allah untuk umrah.' },
  { fase: 'Niat ihram haji', arab: 'لَبَّيْكَ اللّٰهُمَّ حَجَّةً', latin: 'labbaikallāhumma hajjatan', arti: 'Aku penuhi seruan-Mu ya Allah untuk haji.' },
  { fase: 'Talbiyah', arab: 'لَبَّيْكَ اللّٰهُمَّ لَبَّيْكَ، لَبَّيْكَ لَا شَرِيْكَ لَكَ لَبَّيْكَ، إِنَّ الْحَمْدَ وَالنِّعْمَةَ لَكَ وَالْمُلْكَ، لَا شَرِيْكَ لَكَ', latin: "labbaikallāhumma labbaik, labbaika lā syarīka laka labbaik, innal-ḥamda wan-ni'mata laka wal-mulk, lā syarīka lak", arti: 'Aku penuhi panggilan-Mu ya Allah, aku penuhi. Aku penuhi, tiada sekutu bagi-Mu. Sesungguhnya pujian, nikmat, dan kerajaan milik-Mu, tiada sekutu bagi-Mu.', catatan: 'Dikeraskan laki-laki, pelan perempuan; diulang sepanjang perjalanan sampai melihat Baitullah.' },
  { fase: 'Memandang Ka\'bah (masuk Masjidil Haram)', arab: 'اللّٰهُمَّ أَنْتَ السَّلَامُ وَمِنْكَ السَّلَامُ فَحَيِّنَا رَبَّنَا بِالسَّلَامِ', latin: 'allāhumma antas-salām wa minkas-salām fa-ḥayyinā rabbanā bis-salām', arti: 'Ya Allah, Engkau Maha Sejahtera dan dari-Mu segala kesejahteraan, maka hidupkanlah kami dengan kesejahteraan.' },
  { fase: 'Istilam Hajar Aswad', arab: 'بِسْمِ اللّٰهِ اللّٰهُ أَكْبَرُ', latin: 'bismillāhi wallāhu akbar', arti: 'Dengan nama Allah, Allah Maha Besar.', catatan: 'Ucapkan tiap awal putaran; tidak berdesakan, cukup isyarat tangan dari jauh.' },
  { fase: 'Doa thawaf (antara Rukun Yamani & Hajar Aswad)', arab: 'رَبَّنَا آتِنَا فِي الدُّنْيَا حَسَنَةً وَفِي الْآخِرَةِ حَسَنَةً وَقِنَا عَذَابَ النَّارِ', latin: "rabbanā ātinā fid-dunyā ḥasanah wa fil-ākhirati ḥasanah wa qinā 'ażāban-nār", arti: 'Ya Tuhan kami, berilah kami kebaikan di dunia dan kebaikan di akhirat, dan lindungilah kami dari azab neraka.' },
  { fase: 'Sholat sunnah thawaf (di belakang Makam Ibrahim)', arab: 'قُلْ يَا أَيُّهَا الْكَافِرُوْنَ / قُلْ هُوَ اللّٰهُ أَحَدٌ', latin: 'rakaat 1: surah Al-Kafirun, rakaat 2: surah Al-Ikhlas', arti: 'Dua rakaat sunnah setelah thawaf: rakaat pertama Al-Kafirun, rakaat kedua Al-Ikhlas.', catatan: 'Disholat dengan takbiratul ihram, tidak mengulang niat ihram.' },
  { fase: 'Minum air Zamzam', arab: 'اللّٰهُمَّ إِنِّيْ أَسْأَلُكَ عِلْمًا نَافِعًا وَرِزْقًا وَاسِعًا وَشِفَاءً مِنْ كُلِّ دَاءٍ', latin: "allāhumma innī as'aluka 'ilman nāfi'an wa rizqan wāsi'an wa syifā'an min kulli dā'in", arti: 'Ya Allah, aku memohon kepada-Mu ilmu yang bermanfaat, rezeki yang luas, dan kesembuhan dari setiap penyakit.' },
  { fase: "Doa sa'i (di Shafa & Marwah)", arab: 'اللّٰهُ أَكْبَرُ (3x) لَا إِلٰهَ إِلَّا اللّٰهُ وَحْدَهُ لَا شَرِيْكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ وَهُوَ عَلَى كُلِّ شَيْءٍ قَدِيْرٌ', latin: "allāhu akbar (3x), lā ilāha illallāhu waḥdahū lā syarīka lah, lahul-mulku wa lahul-ḥamdu wa huwa 'alā kulli syai'in qadīr", arti: 'Allah Maha Besar; tiada tuhan selain Allah semata, tiada sekutu bagi-Nya; milik-Nya kerajaan dan pujian, Dia Maha Kuasa atas segala sesuatu.', catatan: 'Diulang 3x di Shafa dan 3x di Marwah, diselingi doa sesuai kebutuhan.' },
  { fase: 'Wukuf Arafah', arab: 'لَا إِلٰهَ إِلَّا اللّٰهُ وَحْدَهُ لَا شَرِيْكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ وَهُوَ عَلَى كُلِّ شَيْءٍ قَدِيْرٌ', latin: "lā ilāha illallāhu waḥdahū lā syarīka lah, lahul-mulku wa lahul-ḥamdu wa huwa 'alā kulli syai'in qadīr", arti: 'Tiada tuhan selain Allah semata, tiada sekutu bagi-Nya; milik-Nya kerajaan dan pujian, Dia Maha Kuasa atas segala sesuatu.', catatan: 'Hadir di Arafah 9 Dzulhijjah sampai terbenam matahari; sibuk berdzikir dan berdoa.' },
  { fase: 'Mabit Muzdalifah', arab: 'سُبْحَانَ اللّٰهِ وَالْحَمْدُ لِلّٰهِ وَلَا إِلٰهَ إِلَّا اللّٰهُ وَاللّٰهُ أَكْبَرُ', latin: 'subḥānallāh wal-ḥamdulillāh wa lā ilāha illallāhu wallāhu akbar', arti: 'Maha Suci Allah, segala pujian bagi Allah, tiada tuhan selain Allah, Allah Maha Besar.', catatan: 'Magrib-isya jamak qashar di Muzdalifah, menginap sampai subuh, lalu berdoa di Masy\'arul Haram.' },
  { fase: 'Lempar jumrah', arab: 'بِسْمِ اللّٰهِ اللّٰهُ أَكْبَرُ', latin: 'bismillāhi wallāhu akbar', arti: 'Dengan nama Allah, Allah Maha Besar (tiap melempar satu butir kerikil).', catatan: '7 butir per jumrah; setelah jumrah Aqabah hari raya, boleh berdoa menghadap kiblat.' },
  { fase: 'Multazam & Hijr Ismail', arab: 'اللّٰهُمَّ إِنِّيْ أَسْأَلُكَ الْجَنَّةَ وَأَعُوْذُ بِكَ مِنَ النَّارِ', latin: "allāhumma innī as'alukal-jannata wa a'ūżu bika minan-nār", arti: 'Ya Allah, aku memohon surga kepada-Mu dan berlindung dari neraka.', catatan: 'Berdoa dengan bahasa sendiri; contoh di atas bukan redaksi wajib.' },
  { fase: "Thawaf wada' (perpisahan)", arab: 'رَبَّنَا آتِنَا فِي الدُّنْيَا حَسَنَةً وَفِي الْآخِرَةِ حَسَنَةً وَقِنَا عَذَابَ النَّارِ', latin: "rabbanā ātinā fid-dunyā ḥasanah wa fil-ākhirati ḥasanah wa qinā 'ażāban-nār", arti: 'Ya Tuhan kami, berilah kami kebaikan di dunia dan akhirat, dan lindungilah kami dari azab neraka.', catatan: 'Penutup haji bagi yang pulang jauh dari Makkah; perempuan yang haid dibebaskan.' },
]);

/**
 * Cari manasik berdasarkan substring fase.
 * @param {string} fase
 * @returns {Manasik}
 */
export function manasikFase(fase) {
  const q = norm(fase);
  if (!q) throw new Error(`Fase manasik kosong. Pilihan: ${MANASIK.map((m) => m.fase).join(', ')}.`);
  const ketemu = MANASIK.find((m) => norm(m.fase).includes(q)) ||
    MANASIK.find((m) => norm(m.fase).split(' ').some((k) => k.startsWith(q)));
  if (!ketemu) {
    throw new Error(`Fase manasik "${fase}" tidak ditemukan. Pilihan: ${MANASIK.map((m) => m.fase).join(', ')}.`);
  }
  return ketemu;
}

/** Daftar fase manasik yang tersedia. @returns {string[]} */
export function manasikList() {
  return MANASIK.map((m) => m.fase);
}

// ---------- 4. Dzikir pagi & sore ----------

/**
 * Dzikir inti yang dibaca pagi DAN sore (hisnul muslim / adzkar shabah-masa).
 * Variasi khusus pagi/sore ada di VARIASI_WAKTU.
 * @typedef {{ kunci: string, nama: string, arab?: string, latin: string, arti: string, jumlah: string }} DzikirInti
 */
const DZIKIR_INTI = /** @type {DzikirInti[]} */ ([
  { kunci: 'ayat-kursi', nama: 'Ayat Kursi', arab: 'اللّٰهُ لَا إِلٰهَ إِلَّا هُوَ الْحَيُّ الْقَيُّوْمُ ... وَهُوَ الْعَلِيُّ الْعَظِيْمُ', latin: "allāhu lā ilāha illā huwal-ḥayyul-qayyūm ... wa huwal-'aliyyul-'aẓīm", arti: 'Allah, tiada tuhan selain Dia, Maha Hidup lagi Maha Berdiri Sendiri ... Dia Maha Tinggi lagi Maha Agung (QS Al-Baqarah: 255).', jumlah: '1x' },
  { kunci: 'ikhlas', nama: 'Al-Ikhlas', arab: 'قُلْ هُوَ اللّٰهُ أَحَدٌ ... وَلَمْ يَكُنْ لَهُ كُفُوًا اَحَدٌ', latin: 'qul huwallāhu aḥad ... wa lam yakul lahū kufuwan aḥad', arti: 'Katakanlah, Dialah Allah Yang Maha Esa ... dan tiada satu pun yang setara dengan-Nya.', jumlah: '3x' },
  { kunci: 'falaq', nama: 'Al-Falaq', arab: "قُلْ اَعُوْذُ بِرَبِّ الْفَلَقِ ... وَمِنْ شَرِّ حَاسِدٍ اِذَا حَسَدَ", latin: "qul a'ūżu birabbil-falaq ... wa min syarri ḥāsidin iżā ḥasad", arti: 'Katakanlah, aku berlindung kepada Tuhan yang menguasai subuh ... dari kejahatan orang yang dengki jika ia dengki.', jumlah: '3x' },
  { kunci: 'nas', nama: 'An-Nas', arab: 'قُلْ اَعُوْذُ بِرَبِّ النَّاسِ ... مِنَ الْجِنَّةِ وَالنَّاسِ', latin: "qul a'ūżu rabbin-nās ... minal-jinnati wan-nās", arti: 'Katakanlah, aku berlindung kepada Tuhan manusia ... dari (golongan) jin dan manusia.', jumlah: '3x' },
  { kunci: 'sayyidul-istighfar', nama: 'Sayyidul Istighfar', arab: 'اللّٰهُمَّ أَنْتَ رَبِّيْ لَا إِلٰهَ إِلَّا أَنْتَ ... فَاغْفِرْ لِيْ فَإِنَّهُ لَا يَغْفِرُ الذُّنُوْبَ إِلَّا أَنْتَ', latin: "allāhumma anta rabbī lā ilāha illā anta ... fagfir lī fa-innahū lā yagfiruż-żunūba illā anta", arti: 'Ya Allah, Engkau Tuhanku, tiada tuhan selain Engkau ... maka ampunilah aku, sesungguhnya tiada yang mengampuni dosa kecuali Engkau.', jumlah: '1x' },
  { kunci: 'hasbiyallah', nama: 'Hasbiyallahu', arab: 'حَسْبِيَ اللّٰهُ لَا إِلٰهَ إِلَّا هُوَ عَلَيْهِ تَوَكَّلْتُ وَهُوَ رَبُّ الْعَرْشِ الْعَظِيْمِ', latin: "ḥasbiyallāhu lā ilāha illā huwa 'alaihi tawakkaltu wa huwa rabbul-'arsyil-'aẓīm", arti: 'Cukuplah Allah bagiku, tiada tuhan selain Dia; kepada-Nya aku bertawakal dan Dialah Tuhan pemilik Arsy yang agung.', jumlah: '7x' },
  { kunci: 'bismillah-ladzi', nama: 'Bismillahil-ladzi la yadhurru', arab: 'بِسْمِ اللّٰهِ الَّذِيْ لَا يَضُرُّ مَعَ اسْمِهِ شَيْءٌ فِي الْأَرْضِ وَلَا فِي السَّمَاءِ وَهُوَ السَّمِيْعُ الْعَلِيْمُ', latin: "bismillāhil-lażī lā yaḍurru ma'asmihī syai'un fil-arḍi wa lā fis-samā'i wa huwas-samī'ul-'alīm", arti: 'Dengan nama Allah yang bersama nama-Nya tidak ada sesuatu pun yang membahayakan, di bumi maupun di langit; Dialah Maha Mendengar lagi Maha Mengetahui.', jumlah: '3x' },
  { kunci: 'radhitu-billah', nama: 'Radhitu billahi rabba', arab: 'رَضِيْتُ بِاللّٰهِ رَبًّا وَبِالْإِسْلَامِ دِيْنًا وَبِمُحَمَّدٍ ﷺ نَبِيًّا', latin: 'raḍītu billāhi rabbā wa bil-islāmi dīnā wa bi-muḥammadin ﷺ nabiyyā', arti: 'Aku ridha Allah sebagai Tuhanku, Islam sebagai agamaku, dan Muhammad ﷺ sebagai nabiku.', jumlah: '3x' },
  { kunci: 'subhanallah-bihamdihi', nama: 'Subhanallahi wa bihamdihi', arab: 'سُبْحَانَ اللّٰهِ وَبِحَمْدِهِ', latin: 'subḥānallāhi wa biḥamdih', arti: 'Maha Suci Allah dan segala pujian bagi-Nya.', jumlah: '100x' },
  { kunci: 'tasbih', nama: 'Tasbih', arab: 'سُبْحَانَ اللّٰهِ', latin: 'subḥānallāh', arti: 'Maha Suci Allah.', jumlah: '33x' },
  { kunci: 'tahmid', nama: 'Tahmid', arab: 'الْحَمْدُ لِلّٰهِ', latin: 'alḥamdulillāh', arti: 'Segala pujian bagi Allah.', jumlah: '33x' },
  { kunci: 'takbir', nama: 'Takbir', arab: 'اللّٰهُ أَكْبَرُ', latin: 'allāhu akbar', arti: 'Allah Maha Besar.', jumlah: '33x' },
  { kunci: 'tahlil', nama: 'Tahlil penutup', arab: 'لَا إِلٰهَ إِلَّا اللّٰهُ وَحْدَهُ لَا شَرِيْكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ وَهُوَ عَلَى كُلِّ شَيْءٍ قَدِيْرٌ', latin: "lā ilāha illallāhu waḥdahū lā syarīka lah, lahul-mulku wa lahul-ḥamdu wa huwa 'alā kulli syai'in qadīr", arti: 'Tiada tuhan selain Allah semata, tiada sekutu bagi-Nya; milik-Nya kerajaan dan pujian, Dia Maha Kuasa atas segala sesuatu.', jumlah: '1x' },
]);

const VARIASI_WAKTU = {
  pagi: /** @type {DzikirInti[]} */ ([
    { kunci: 'bika-asbahna', nama: 'Allahumma bika asbahna', arab: 'اللّٰهُمَّ بِكَ أَصْبَحْنَا وَبِكَ أَمْسَيْنَا وَبِكَ نَحْيَا وَبِكَ نَمُوْتُ وَإِلَيْكَ الْمَصِيْرُ', latin: 'allāhumma bika aṣbaḥnā wa bika amsainā wa bika naḥyā wa bika namūtu wa ilaikal-maṣīr', arti: 'Ya Allah, dengan pertolongan-Mu kami memasuki waktu pagi (dan sore), dengan-Mu kami hidup dan mati, dan kepada-Mu tempat kembali.', jumlah: '1x' },
    { kunci: 'asbahal-mulku', nama: 'Asbahna wa asbahal-mulku lillah', arab: 'أَصْبَحْنَا وَأَصْبَحَ الْمُلْكُ لِلّٰهِ وَالْحَمْدُ لِلّٰهِ لَا إِلٰهَ إِلَّا اللّٰهُ وَحْدَهُ لَا شَرِيْكَ لَهُ', latin: "aṣbaḥnā wa aṣbaḥal-mulku lillāh wal-ḥamdulillāh lā ilāha illallāhu waḥdahū lā syarīka lah", arti: 'Kami memasuki waktu pagi dan kerajaan hanya milik Allah, segala pujian bagi Allah, tiada tuhan selain Allah semata, tiada sekutu bagi-Nya.', jumlah: '1x' },
  ]),
  sore: /** @type {DzikirInti[]} */ ([
    { kunci: 'bika-asbahna', nama: 'Allahumma bika amsaina', arab: 'اللّٰهُمَّ بِكَ أَمْسَيْنَا وَبِكَ أَصْبَحْنَا وَبِكَ نَحْيَا وَبِكَ نَمُوْتُ وَإِلَيْكَ الْمَصِيْرُ', latin: 'allāhumma bika amsainā wa bika aṣbaḥnā wa bika naḥyā wa bika namūtu wa ilaikal-maṣīr', arti: 'Ya Allah, dengan pertolongan-Mu kami memasuki waktu sore (dan pagi), dengan-Mu kami hidup dan mati, dan kepada-Mu tempat kembali.', jumlah: '1x' },
    { kunci: 'asbahal-mulku', nama: 'Amsaina wa amsal-mulku lillah', arab: 'أَمْسَيْنَا وَأَمْسَى الْمُلْكُ لِلّٰهِ وَالْحَمْدُ لِلّٰهِ لَا إِلٰهَ إِلَّا اللّٰهُ وَحْدَهُ لَا شَرِيْكَ لَهُ', latin: "amsainā wa amsal-mulku lillāh wal-ḥamdulillāh lā ilāha illallāhu waḥdahū lā syarīka lah", arti: 'Kami memasuki waktu sore dan kerajaan hanya milik Allah, segala pujian bagi Allah, tiada tuhan selain Allah semata, tiada sekutu bagi-Nya.', jumlah: '1x' },
  ]),
};

/** Satu dzikir inti dijadikan entri berwaktu. @param {'pagi'|'sore'} waktu @param {DzikirInti} d @returns {DzikirWaktu} */
function entriDzikir(waktu, d) {
  const { kunci: _kunci, ...isi } = d;
  return { waktu, ...isi };
}

/** Bank lengkap dzikir harian pagi & sore (pagi: asbahna..., sore: amsaina...). */
export const DZIKIR_HARIAN_BANK = /** @type {DzikirWaktu[]} */ ([
  ...VARIASI_WAKTU.pagi.map((d) => entriDzikir('pagi', d)),
  ...DZIKIR_INTI.map((d) => entriDzikir('pagi', d)),
  ...VARIASI_WAKTU.sore.map((d) => entriDzikir('sore', d)),
  ...DZIKIR_INTI.map((d) => entriDzikir('sore', d)),
]);

/**
 * Dzikir lengkap untuk satu waktu (pagi ATAU sore), urut dari pembuka.
 * @param {string} waktu 'pagi' | 'sore'
 * @returns {DzikirWaktu[]}
 */
export function dzikirHarian(waktu) {
  const key = norm(waktu);
  if (key !== 'pagi' && key !== 'sore') {
    throw new Error(`Waktu dzikir tidak dikenal: "${waktu}". Pilihan: pagi, sore.`);
  }
  return DZIKIR_HARIAN_BANK.filter((d) => d.waktu === key);
}

/**
 * Satu dzikir acak dari seluruh bank pagi-sore.
 * @param {() => number} [rand]
 * @returns {DzikirWaktu}
 */
export function dzikirAcak(rand = Math.random) {
  return DZIKIR_HARIAN_BANK[Math.floor(rand() * DZIKIR_HARIAN_BANK.length)] ??
    DZIKIR_HARIAN_BANK[DZIKIR_HARIAN_BANK.length - 1];
}

// ---------- 5. Tafsir ringkas Juz Amma ----------

/** Bank Juz Amka ringkas: surah ke-78 (An-Naba) sampai 114 (An-Nas). */
export const JUZ_AMMA = /** @type {JuzAmmaSurah[]} */ ([
  { nomor: 78, nama: 'An-Naba', artiNama: 'Berita Besar', jumlahAyat: 40, tema: 'Hari Kiamat dan kebesaran Allah dalam penciptaan', pesanUtama: 'Hari Kiamat adalah janji yang pasti; alam semesta bukti kuasa Allah — orang kafir akan berkata "seandainya aku hanyalah debu".' },
  { nomor: 79, nama: "An-Nazi'at", artiNama: 'Malaikat yang Mencabut', jumlahAyat: 46, tema: 'Kebangkitan dan kisah Musa vs Fir\'aun', pesanUtama: 'Kiamat pasti terjadi; akibat kesombongan Fir\'aun jadi pelajaran — surga tempat bagi orang takut akan hisab.' },
  { nomor: 80, nama: 'Abasa', artiNama: 'Bermuka Masam', jumlahAyat: 42, tema: 'Adab dakwah dan kemuliaan Al-Qur\'an', pesanUtama: 'Jangan meremehkan siapa pun yang datang belajar; Al-Qur\'an tinggal di hati orang yang bersih, bukan sekadar di mulut.' },
  { nomor: 81, nama: 'At-Takwir', artiNama: 'Menggulung', jumlahAyat: 29, tema: 'Tanda-tanda kiamat dan pengadilan amal', pesanUtama: 'Saat alam runtuh, setiap jiwa tahu apa yang ia siapkan; anak perempuan yang dikubur hidup-hidup akan ditanya dosanya.' },
  { nomor: 82, nama: 'Al-Infithar', artiNama: 'Terbelah', jumlahAyat: 19, tema: 'Kiamat dan pencatatan amal', pesanUtama: 'Kitab amal ditebarkan dan tak ada yang tersembunyi; bertobatlah sebelum hari pengadilan.' },
  { nomor: 83, nama: 'Al-Muthaffifin', artiNama: 'Orang yang Curang', jumlahAyat: 36, tema: 'Larangan curang dalam takaran', pesanUtama: 'Penipu takaran dirampas dari kesadaran hari hisab; orang beriman akan menghuni surga tinggi — nikmat yang tak terbayangkan.' },
  { nomor: 84, nama: 'Al-Insyiqaq', artiNama: 'Terbelah', jumlahAyat: 25, tema: 'Runtuhnya alam dan pertanggungjawaban manusia', pesanUtama: 'Bumi direbahkan dan manusia berjalan ke tempat hisab; siapa diberi catatan di tangan kanan, hisabnya mudah.' },
  { nomor: 85, nama: 'Al-Buruj', artiNama: 'Gugusan Bintang', jumlahAyat: 22, tema: 'Ujian iman dan kisah Ashabul Ukhdud', pesanUtama: 'Penganiayaan orang beriman dicatat oleh Allah; kekuatan azab-Nya tiada banding — bersabarlah.' },
  { nomor: 86, nama: 'Ath-Thariq', artiNama: 'Yang Datang di Malam Hari', jumlahAyat: 17, tema: 'Al-Qur\'an pemisah kebenaran', pesanUtama: 'Allah menjaga manusia; Al-Qur\'an adalah kalimat pemisah antara yang hak dan batil, bukan permainan.' },
  { nomor: 87, nama: "Al-A'la", artiNama: 'Yang Paling Tinggi', jumlahAyat: 19, tema: 'Tasbih kepada Allah dan kisah kebahagiaan', pesanUtama: 'Suci-kan nama Allah, kerjakan sholat dan zikir; kebahagiaan sejati milik orang yang menyucikan diri dan mengutamakan akhirat.' },
  { nomor: 88, nama: 'Al-Ghasyiyah', artiNama: 'Peristiwa yang Meliputi', jumlahAyat: 26, tema: 'Nikmat surga dan azab neraka', pesanUtama: 'Dua kubu akhirat: azab bagi yang lalai, surga bagi yang takut; rasul hanyalah pemberi peringatan.' },
  { nomor: 89, nama: 'Al-Fajr', artiNama: 'Fajar', jumlahAyat: 30, tema: 'Azab bangsa yang zalim dan jiwa yang muthmainnah', pesanUtama: 'Harta tak menolong saat azab datang; "hai jiwa yang tenang, kembalilah kepada Tuhanmu dengan ridha" — jiwa itu dijanjikan surga.' },
  { nomor: 90, nama: 'Al-Balad', artiNama: 'Negeri', jumlahAyat: 20, tema: 'Manusia dalam kesusahan dan jalan kebaikan', pesanUtama: 'Hidup memang berjuang; jalan kebaikan: memerdekakan budak, memberi makan saat kelaparan, dan sabar-mengasihi sesama mukmin.' },
  { nomor: 91, nama: 'Asy-Syams', artiNama: 'Matahari', jumlahAyat: 15, tema: 'Sumpah Allah dan kisah kaum Tsamud', pesanUtama: 'Beruntung yang menyucikan jiwa, celaka yang mempengaruhinya; kaum Tsamud binasa karena mendustakan rasul.' },
  { nomor: 92, nama: 'Al-Lail', artiNama: 'Malam', jumlahAyat: 21, tema: 'Dua arah hidup: bakhil atau dermawan', pesanUtama: 'Siapa memberi (di jalan Allah) dan takwa, Allah melancarkan jalannya; siapa bakhil dan ingkar, Allah persempitkan jalan kemundurannya.' },
  { nomor: 93, nama: 'Adh-Dhuha', artiNama: 'Waktu Dhuha', jumlahAyat: 11, tema: 'Kepedulian Allah kepada Rasulullah dan kaum lemah', pesanUtama: 'Allah tak meninggalkan Nabi-Nya; jangan repatkan anak yatim dan jangan menghardik orang meminta — sebutlah nikmat Tuhanmu.' },
  { nomor: 94, nama: 'Asy-Syarh', artiNama: 'Melapangkan', jumlahAyat: 8, tema: 'Kemudahan setelah kesulitan', pesanUtama: 'Bersama kesulitan pasti ada kemudahan — dua kali ditegaskan; setelah usai, fokuslah pada ibadah dan niat.' },
  { nomor: 95, nama: 'At-Tin', artiNama: 'Buah Tin', jumlahAyat: 8, tema: 'Penciptaan manusia dalam bentuk terbaik', pesanUtama: 'Manusia diciptakan paling baik, tapi bisa direndahkan bila beriman dan amal saleh ditinggalkan.' },
  { nomor: 96, nama: "Al-'Alaq", artiNama: 'Segumpal Darah', jumlahAyat: 19, tema: 'Wahyu pertama dan larangan melampaui batas', pesanUtama: '"Iqra" — belajarlah atas nama Allah; sujud dan dekatlah kepada-Nya, bukan pada kesombongan (kisah Abu Jahal).' },
  { nomor: 97, nama: 'Al-Qadr', artiNama: 'Kemuliaan', jumlahAyat: 5, tema: 'Malam Lailatul Qadar', pesanUtama: 'Malam kemuliaan lebih baik dari 1000 bulan; malaikat dan ar-Ruh turun dengan izin Allah — carilah di 10 malam terakhir Ramadhan.' },
  { nomor: 98, nama: 'Al-Bayyinah', artiNama: 'Bukti yang Jelas', jumlahAyat: 8, tema: 'Rasul datang dengan bukti dan perintah ikhlas', pesanUtama: 'Perintah yang paling sederhana namun berat: ikhlas menyembah Allah, mendirikan sholat, dan mengeluarkan zakat — itulah agama yang lurus.' },
  { nomor: 99, nama: 'Az-Zalzalah', artiNama: 'Guncangan', jumlahAyat: 8, tema: 'Gempa kiamat dan amal sebesar zarah', pesanUtama: 'Hari itu manusia keluar dalam keadaan terpisah-pisah; yang berat sebesar zarah akan diperlihatkan.' },
  { nomor: 100, nama: "Al-'Adiyat", artiNama: 'Kuda Perang yang Berlari', jumlahAyat: 11, tema: 'Ketamakan manusia dan keterbukaan segala rahasia', pesanUtama: 'Manusia benar-benar tak berterima kasih pada Rabbinya; segala isi dada akan diperiksa.' },
  { nomor: 101, nama: "Al-Qari'ah", artiNama: 'Hari Kiamat', jumlahAyat: 11, tema: 'Timbangan amal', pesanUtama: 'Hari itu manusia seperti ngengat beterbangan; yang berat timbangannya hidup menyenangkan, yang ringannya neraka nyala api.' },
  { nomor: 102, nama: 'At-Takatsur', artiNama: 'Bermegah-megahan', jumlahAyat: 8, tema: 'Keterpaku dunia dan lalainya akhirat', pesanUtama: 'Bermegah dalam jumlah dan harta melalaikan; niscaya kamu akan melihat neraka dengan mata kepala sendiri.' },
  { nomor: 103, nama: "Al-'Ashr", artiNama: 'Waktu', jumlahAyat: 3, tema: 'Sumpah waktu dan kunci keselamatan', pesanUtama: 'Manusia dalam kerugian, kecuali yang beriman, beramal saleh, saling menasihati kebenaran dan kesabaran — "seperempat Al-Qur\'an".' },
  { nomor: 104, nama: 'Al-Humazah', artiNama: 'Pengocekan', jumlahAyat: 9, tema: 'Dosa menghina dan menabung harta lalai zakat', pesanUtama: 'Pengocekan dan penyebar aib dicela; harta yang dikumpulkan tanpa hak akan menjadi jangkar neraka.' },
  { nomor: 105, nama: 'Al-Fil', artiNama: 'Gajah', jumlahAyat: 5, tema: 'Pasukan bergajah yang dihancurkan', pesanUtama: 'Kaum penyerang Ka\'bah dihancurkan Allah dengan burung terbang dan batu-batu kecil — melawan Allah selalu kalah.' },
  { nomor: 106, nama: 'Quraisy', artiNama: 'Suku Quraisy', jumlahAyat: 4, tema: 'Nikmat Allah kepada Quraisy', pesanUtama: 'Berkah perjalanan dagang dan perlindungan Ka\'bah menuntut syukur: sembahlah Tuhan pemilik rumah ini.' },
  { nomor: 107, nama: 'Al-Ma\'un', artiNama: 'Bentuk Bantuan', jumlahAyat: 7, tema: 'Kecelaan sholat dan sikap sombong', pesanUtama: 'Celaka orang yang sholatnya lalai dan riya, serta menolak bantuan kecil — agama harus terlihat dalam perbuatan.' },
  { nomor: 108, nama: 'Al-Kausar', artiNama: 'Nikmat yang Berlimpah', jumlahAyat: 3, tema: 'Sungai Kausar dan anugerah bagi Nabi', pesanUtama: 'Nikmat Allah melimpah meski musuh mencela; syukuri dengan sholat dan kurban.' },
  { nomor: 109, nama: 'Al-Kafirun', artiNama: 'Orang Kafir', jumlahAyat: 6, tema: 'Toleransi tanpa kompromi akidah', pesanUtama: '"Untukmu agamamu, untukku agamaku" — berakidah tidak boleh dicampur aduk, tapi tetap bertegur sapa.' },
  { nomor: 110, nama: 'An-Nashr', artiNama: 'Pertolongan', jumlahAyat: 3, tema: 'Kemenangan Makkah dan tanda ajal Nabi', pesanUtama: 'Bila pertolongan dan kemenangan datang, memuji Allah dan meminta ampun — kemenangan harus diakhiri rasa rendah hati.' },
  { nomor: 111, nama: 'Al-Masad', artiNama: 'Sabut', jumlahAyat: 5, tema: 'Akibat Abu Lahab memusuhi dakwah', pesanUtama: 'Harta dan kedudukan tak menyelamatkan dari kebinasaan; sebutkanlah kebenaran walau berat pada keluarga sendiri.' },
  { nomor: 112, nama: 'Al-Ikhlas', artiNama: 'Memurnikan Keesaan Allah', jumlahAyat: 4, tema: 'Tauhid murni', pesanUtama: 'Allah Yang Maha Esa, tak beranak dan tak diperanakkan — "setara sepertiga Al-Qur\'an", dasar semua ibadah.' },
  { nomor: 113, nama: 'Al-Falaq', artiNama: 'Waktu Subuh', jumlahAyat: 5, tema: 'Perlindungan dari kejahatan makhluk', pesanUtama: 'Berlindung kepada Allah dari kejahatan malam, sihir, dan kedengkian — pengaman jiwa dan keluarga.' },
  { nomor: 114, nama: 'An-Nas', artiNama: 'Manusia', jumlahAyat: 6, tema: 'Perlindungan dari bisikan setan', pesanUtama: 'Berlindung kepada Tuhan manusia dari was-was yang menggoda jin dan manusia — penutup Al-Qur\'an, penjaga hati.' },
]);

/**
 * Tafsir ringkas satu surah Juz Amma: nama (substring) atau nomor surah 78-114.
 * @param {string | number} kunci
 * @returns {JuzAmmaSurah}
 */
export function juzAmma(kunci) {
  const n = Number(kunci);
  if (String(kunci).trim() !== '' && Number.isInteger(n) && n >= 1 && n <= 114) {
    const byNomor = JUZ_AMMA.find((s) => s.nomor === n);
    if (byNomor) return byNomor;
    throw new Error(`Nomor surah ${n} bukan Juz Amma. Rentang Juz Amma: 78-114.`);
  }
  const q = norm(kunci);
  if (!q) throw new Error(`Nama surah kosong. Contoh: .juzamma An-Naba, .juzamma 78.`);
  const ketemu = JUZ_AMMA.find((s) => norm(s.nama).includes(q)) ||
    JUZ_AMMA.find((s) => norm(s.nama).replace(/[^a-z]/g, '').includes(q.replace(/[^a-z]/g, '')));
  if (!ketemu) {
    throw new Error(`Surah "${kunci}" tidak ditemukan di Juz Amma. Pilihan: ${JUZ_AMMA.map((s) => s.nama).join(', ')}.`);
  }
  return ketemu;
}

/** Daftar ringkas surah Juz Amma: "78. An-Naba (40 ayat)" dst. @returns {string[]} */
export function juzAmmaList() {
  return JUZ_AMMA.map((s) => `${s.nomor}. ${s.nama} (${s.jumlahAyat} ayat)`);
}

// ---------- 6. Tajwid dasar ----------

/** Bank hukum tajwid dasar (fiqih bacaan Al-Qur'an tingkat pemula). */
export const TAJWID = /** @type {HukumTajwid[]} */ ([
  { hukum: 'Nun Mati & Tanwin', penjelasan: 'Nun sukun (نْ) atau tanwin (ــًــٍــٌ) bertemu 28 huruf; bacaan terbagi 4: izhar, idgham, iqlab, ikhfa.', contoh: 'مَنْ آمَنَ • كِتَابٌ حَكِيْمٌ', caraBaca: 'Tentukan dulu huruf sesudahnya, lalu terapkan hukum izhar/idgham/iqlab/ikhfa.' },
  { hukum: 'Izhar Halqi', penjelasan: 'Nun mati/tanwin bertemu huruf halqi ء هـ ع ح غ خ — dibaca jelas tanpa dengung dan tanpa melebur.', contoh: 'عَذَابٌ أَلِيْمٌ • مَنْ عَمِلَ', caraBaca: 'Baca nun/tanwinnya jelas (zahir), lalu lanjut huruf berikutnya; tanpa ghunnah.' },
  { hukum: 'Idgham Bighunnah', penjelasan: 'Nun mati/tanwin bertemu ي ن م و — nun dilebur ke huruf berikutnya dengan dengung ±2 harakat.', contoh: 'مَنْ يَّعْمَلْ • غَفُوْرٌ رَّحِيْمٌ • مِنْ نِّعْمَةٍ', caraBaca: 'Tidak membaca nun sama sekali, langsung melebur sambil berdengung.' },
  { hukum: 'Idgham Bilaghunnah', penjelasan: 'Nun mati/tanwin bertemu ل atau ر — melebur tanpa dengung.', contoh: 'مِنْ رَّبِّهِمْ • مَنْ لَّمْ يَكْفُرْ', caraBaca: 'Melebur penuh ke lam/ra tanpa dengung, terdengar tasydid.' },
  { hukum: 'Iqlab', penjelasan: 'Nun mati/tanwin bertemu ب — nun berubah menjadi mim sukun berdengung.', contoh: 'مِنْ بَعْدِ • سَمِيْعٌ بَصِيْرٌ', caraBaca: 'Baca seperti "mim" (m) berdengung lalu lanjut ba: "mim-ba".' },
  { hukum: 'Ikhfa', penjelasan: 'Nun mati/tanwin bertemu 15 huruf (ت ث ج د ذ ز س ش ص ض ط ظ ف ق ك) — disamarkan di antara izhar dan idgham.', contoh: 'مِنْ قَبْلِ • أَنْتُمْ • مِنْ شَرِّ', caraBaca: 'Nun "nyaris" tersembunyi: dengung dengan lidah menahan nun, ±2 harakat.' },
  { hukum: 'Mim Mati', penjelasan: 'Mim sukun (مْ) bertemu huruf mana pun; hukumnya 3: izhar syafawi, idgham mimi, ikhfa syafawi.', contoh: 'هُمْ فِيْهَا • لَهُمْ مَّا • تَرْمِيْهِمْ بِحِجَارَةٍ', caraBaca: 'Tentukan huruf sesudah mim: selain ب/م → jelas; م → lebur berdengung; ب → samarkan.' },
  { hukum: 'Izhar Syafawi', penjelasan: 'Mim mati bertemu semua huruf selain م dan ب — dibaca jelas tanpa dengung berlebihan.', contoh: 'أَمْ خَلَقُوْا • هُمْ فِيْهَا • عَلَيْهِمْ وَ', caraBaca: 'Baca mim jelas dari bibir, jangan dibiarkan melebur ke huruf berikutnya.' },
  { hukum: 'Idgham Mimi (Syafawi)', penjelasan: 'Mim mati bertemu م — melebur penuh berdengung (tertulis tasydid).', contoh: 'لَهُمْ مَّا يَشَاءُوْنَ • كَمْ مِّنْ', caraBaca: 'Tutup bibir sekali saja, berdengung ±2 harakat.' },
  { hukum: 'Ikhfa Syafawi', penjelasan: 'Mim mati bertemu ب — mim disamarkan dengan dengung.', contoh: 'تَرْمِيْهِمْ بِحِجَارَةٍ • يَعْلَمُ بَيْنَهُمْ', caraBaca: 'Bibir bersentuhan ringan, dengung, mim tidak jelas keluar.' },
  { hukum: 'Qalqalah', penjelasan: 'Huruf ق ط ب ج د (quthub jad) sukun — memantul/terpentung di ujung lidah atau bibir.', contoh: 'وَلَا الضَّالِّيْنَ • قُلْ (waqaf) • أَقْرَرْتُمْ', caraBaca: 'Bunyi terik singkat: qalqalah sughra di tengah ayat, kubra saat waqaf di akhir ayat.' },
  { hukum: 'Mad Thabi\'i', penjelasan: 'Alif setelah fathah, wau setelah dhammah, ya setelah kasrah, tanpa hamzah sesudahnya — mad asli.', contoh: 'قَالَ • يَقُوْلُ • قِيَامَةٍ', caraBaca: 'Panjang 2 harakat (sekitar 1 alif), tidak boleh lebih pendek/panjang.' },
  { hukum: 'Mad Jaiz Munfashil', penjelasan: 'Mad thabi\'i bertemu hamzah yang terpisah kata (biasanya nun sukun di bismillah awal surah).', contoh: 'بِسْمِ اللّٰهِ الرَّحْمٰنِ الرَّحِيْمِ', caraBaca: 'Panjang 4-5 harakat; hanya ada pada bismillah di awal surah.' },
  { hukum: 'Lam Qamariyah', penjelasan: "Lam ta'rif (الـ) bertemu 14 huruf qamariyah (ابغ حجك خف عقيمه) — lam dibaca jelas.", contoh: 'الْقَمَرُ • الْكِتَابُ • الْحَقُّ', caraBaca: 'Baca lam jelas dengan sukun, tidak melebur ke huruf berikutnya.' },
  { hukum: 'Lam Syamsiyah', penjelasan: "Lam ta'rif (الـ) bertemu 14 huruf syamsiyah (ت ث د ذ ر ز س ش ص ض ط ظ ل ن) — lam dilebur.", contoh: 'الشَّمْسُ • الرَّحْمٰنُ • النَّاسِ', caraBaca: 'Lam tidak dibaca; huruf sesudahnya langsung tasydid (dilebur).' },
]);

/** Bank pertanyaan kuis tajwid (terpisah dari bank pelajaran). */
export const SOAL_TAJWID = /** @type {SoalTajwid[]} */ ([
  { tanya: 'Nun mati/tanwin bertemu huruf ي ن م و hukumnya?', opsi: ['Idgham bighunnah', 'Ikhfa', 'Izhar halqi'], kunci: 0, penjelasan: 'Idgham bighunnah: melebur berdengung.' },
  { tanya: 'Nun mati/tanwin bertemu lam (ل) atau ra (ر) hukumnya?', opsi: ['Idgham bilaghunnah', 'Iqlab', 'Mad thabi\'i'], kunci: 0, penjelasan: 'Idgham bilaghunnah: melebur tanpa dengung.' },
  { tanya: 'Nun mati/tanwin bertemu ba (ب) hukumnya?', opsi: ['Iqlab', 'Izhar syafawi', 'Idgham mimi'], kunci: 0, penjelasan: 'Iqlab: nun dibaca seperti mim berdengung.' },
  { tanya: 'Ikhfa terjadi saat nun mati/tanwin bertemu berapa huruf?', opsi: ['15 huruf', '6 huruf', '28 huruf'], kunci: 0, penjelasan: '15 huruf ikhfa (ت ث ج د ذ ز س ش ص ض ط ظ ف ق ك).' },
  { tanya: 'Mim mati bertemu mim (م) hukumnya?', opsi: ['Idgham mimi (syafawi)', 'Ikhfa syafawi', 'Izhar syafawi'], kunci: 0, penjelasan: 'Melebur penuh berdengung, tertulis tasydid.' },
  { tanya: 'Mim mati bertemu ba (ب) hukumnya?', opsi: ['Ikhfa syafawi', 'Idgham mimi', 'Qalqalah'], kunci: 0, penjelasan: 'Mim disamarkan dengan dengung.' },
  { tanya: 'Mad thabi\'i dibaca panjang berapa?', opsi: ['2 harakat', '4-5 harakat', '6 harakat'], kunci: 0, penjelasan: 'Mad asli: 2 harakat.' },
  { tanya: 'Kelompok huruf qalqalah dirangkum dalam?', opsi: ['قُطْبُ جَدٍّ', 'حَيَّ عَلَى الصَّلَاة', 'الْحَمْدُ لِلّٰهِ'], kunci: 0, penjelasan: 'Quthub jad: ق ط ب ج د — dibaca memantul.' },
  { tanya: "Lam ta'rif bertemu huruf syamsiyah dibaca?", opsi: ['Dilebur ke huruf berikutnya (tasydid)', 'Jelas tanpa lebur', 'Disamarkan berdengung'], kunci: 0, penjelasan: 'Lam tidak terdengar, huruf sesudahnya tasydid.' },
  { tanya: 'Berapa jumlah huruf qamariyah?', opsi: ['14 huruf', '6 huruf', '15 huruf'], kunci: 0, penjelasan: '14 huruf, dirangkum ابغ حجك خف عقيمه.' },
  { tanya: 'Nun mati bertemu ha (هـ) hukumnya?', opsi: ['Izhar halqi', 'Iqlab', 'Idgham bighunnah'], kunci: 0, penjelasan: 'Izhar halqi: dibaca jelas tanpa dengung.' },
  { tanya: 'Mad jaiz munfashil terjadi pada?', opsi: ['Bismillah di awal surah', 'Mad bertemu waqaf', 'Alif di akhir kata'], kunci: 0, penjelasan: 'Hamzah terpisah kata (dalam bismillah): 4-5 harakat.' },
]);

// ---------- Engine kuis tajwid (satu sesi per chat, TTL 15 menit) ----------

const TAJWID_SESSION_TTL = 15 * 60 * 1000;
const TAJWID_JUMLAH_SOAL = 5;

/** @typedef {{ soal: SoalTajwid[], idx: number, benar: number, salah: number, expiresAt: number }} KuisTajwidState */

/** @type {Map<string, KuisTajwidState>} */
const sesiTajwid = new Map();

/** Acak urutan salinan array (Fisher-Yates). @template T @param {T[]} items @param {() => number} rand @returns {T[]} */
function acakUrutan(items, rand) {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.min(i, Math.floor(rand() * (i + 1)));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** State aktif atau null (kedaluwarsa ikut dihapus). @param {string} chatId @param {number} [now] @returns {KuisTajwidState|null} */
function ambilSesi(chatId, now = Date.now()) {
  const state = sesiTajwid.get(chatId);
  if (!state) return null;
  if (now >= state.expiresAt) {
    sesiTajwid.delete(chatId);
    return null;
  }
  return state;
}

/** Tampilkan soal aktif. @param {KuisTajwidState} state @returns {TampilanKuisTajwid} */
function tampilSoal(state) {
  const soal = state.soal[state.idx];
  return {
    nomor: state.idx + 1,
    total: state.soal.length,
    pertanyaan: soal.tanya,
    opsi: [...soal.opsi],
  };
}

/** Skor akhir → grade. @param {number} benar @param {number} total @returns {string} */
function gradeTajwid(benar, total) {
  const rasio = total > 0 ? benar / total : 0;
  if (rasio >= 0.9) return 'Sempurna';
  if (rasio >= 0.7) return 'Hebat';
  if (rasio >= 0.5) return 'Lumayan';
  if (rasio >= 0.3) return 'Semangat';
  return 'Coba Lagi';
}

/**
 * Mulai kuis tajwid 5 soal pilihan ganda untuk chat; satu sesi aktif per chat.
 * @param {string} chatId
 * @param {{ rand?: () => number, now?: number }} [opts]
 * @returns {TampilanKuisTajwid}
 */
export function tajwidKuis(chatId, { rand = Math.random, now = Date.now() } = {}) {
  const aktif = ambilSesi(chatId, now);
  if (aktif) {
    throw new Error(`Masih ada kuis tajwid berjalan (soal ${aktif.idx + 1}/${aktif.soal.length}). Ketik .tajwid batal dulu.`);
  }
  const soal = acakUrutan(SOAL_TAJWID, rand).slice(0, TAJWID_JUMLAH_SOAL).map((s) => {
    const opsiAcak = acakUrutan(s.opsi, rand);
    return { tanya: s.tanya, opsi: /** @type {[string, string, string]} */ (opsiAcak), kunci: /** @type {0|1|2} */ (opsiAcak.indexOf(s.opsi[s.kunci])), penjelasan: s.penjelasan };
  });
  const state = { soal, idx: 0, benar: 0, salah: 0, expiresAt: now + TAJWID_SESSION_TTL };
  sesiTajwid.set(chatId, state);
  return tampilSoal(state);
}

/**
 * Jawab soal kuis tajwid aktif. Null bila tak ada sesi, { error } bila jawaban
 * tak bisa dinilai, selain itu hasil penilaian (+ ringkasan saat habis).
 * @param {string} chatId
 * @param {string|number} jawaban
 * @returns {HasilJawabTajwid|HasilInvalidTajwid|null}
 */
export function tajwidJawab(chatId, jawaban) {
  const state = ambilSesi(chatId);
  if (!state) return null;
  const raw = String(jawaban ?? '').trim();
  if (!raw) return { error: 'Jawaban kosong. Jawab dengan A, B, atau C.' };
  const soal = state.soal[state.idx];
  let posisi = -1;
  if (/^[abc]$/i.test(raw)) {
    posisi = raw.toLowerCase().charCodeAt(0) - 97;
  } else if (/^[123]$/.test(raw)) {
    posisi = Number(raw) - 1;
  } else {
    const target = norm(raw);
    posisi = soal.opsi.findIndex((opt) => norm(opt) === target);
  }
  if (posisi < 0 || posisi >= soal.opsi.length) {
    return { error: 'Jawaban tidak dikenali. Jawab dengan A, B, atau C (boleh 1, 2, 3).' };
  }
  const benar = posisi === soal.kunci;
  if (benar) state.benar += 1; else state.salah += 1;
  const nomor = state.idx + 1;
  const total = state.soal.length;
  state.idx += 1;
  /** @type {HasilJawabTajwid} */
  const hasil = {
    benar,
    jawabanBenar: soal.opsi[soal.kunci],
    jawabanUser: raw,
    skor: { benar: state.benar, salah: state.salah },
    nomor,
    total,
    sisa: total - state.idx,
  };
  if (soal.penjelasan) hasil.pesan = soal.penjelasan;
  if (state.idx >= total) {
    sesiTajwid.delete(chatId);
    hasil.selesai = true;
    const grade = gradeTajwid(state.benar, total);
    hasil.pesan = `🏁 Kuis tajwid selesai!\nSkor: ${state.benar}/${total} (${Math.round((state.benar / total) * 100)}%)\n✅ Benar: ${state.benar} • ❌ Salah: ${state.salah}\nGrade: ${grade}`;
  }
  return hasil;
}

/**
 * Sesi kuis tajwid aktif untuk chat (null bila tidak ada / kedaluwarsa).
 * @param {string} chatId
 * @param {number} [now]
 * @returns {TampilanKuisTajwid|null}
 */
export function tajwidStatus(chatId, now = Date.now()) {
  const state = ambilSesi(chatId, now);
  return state ? tampilSoal(state) : null;
}

/** Hentikan kuis tajwid chat; true bila ada sesi yang dihapus. @param {string} chatId @returns {boolean} */
export function tajwidBatal(chatId) {
  return sesiTajwid.delete(chatId);
}

/**
 * Pelajaran satu hukum tajwid berdasarkan substring nama hukum.
 * @param {string} nama
 * @returns {HukumTajwid}
 */
export function tajwidPelajari(nama) {
  const q = norm(nama);
  if (!q) throw new Error(`Nama hukum tajwid kosong. Pilihan: ${TAJWID.map((t) => t.hukum).join(', ')}.`);
  const ketemu = TAJWID.find((t) => norm(t.hukum).includes(q));
  if (!ketemu) {
    throw new Error(`Hukum tajwid "${nama}" tidak ditemukan. Pilihan: ${TAJWID.map((t) => t.hukum).join(', ')}.`);
  }
  return ketemu;
}

/** Daftar hukum tajwid yang tersedia. @returns {string[]} */
export function tajwidList() {
  return TAJWID.map((t) => t.hukum);
}

// ---------- Format balasan chat ----------

const RUJUK_2 = 'Rujuk ulama/ustadz untuk detail hukum.';

/**
 * @param {IstilahFiqih[]} hasil
 * @returns {string}
 */
export function formatFiqih(hasil) {
  if (!hasil.length) return '';
  return hasil.map((h, i) => {
    const kepala = hasil.length > 1 ? `${i + 1}. *${h.istilah}*\n` : `📖 *${h.istilah}*`;
    const contoh = h.contoh ? `\n◉ Contoh: ${h.contoh}` : '';
    return `${kepala}\n${h.arti}${contoh}`;
  }).join('\n\n') + `\n\n◉ ${RUJUK_2}`;
}

/**
 * @param {TataHaji | null} tata
 * @returns {string}
 */
export function formatHaji(tata) {
  if (!tata) return '';
  const langkah = tata.rangkaian
    .map((r, i) => `\n${i + 1}. [${r.status.toUpperCase()}] ${r.nama}${r.ket ? `\n   ◉ ${r.ket}` : ''}`)
    .join('');
  return `🕋 *${tata.judul}*\nRangkaian:${langkah}\n\n◉ ${tata.catatan}`;
}

/**
 * @param {Manasik | null} manasik
 * @returns {string}
 */
export function formatManasik(manasik) {
  if (!manasik) return '';
  return `🕌 *Manasik: ${manasik.fase}*\n${manasik.arab}\n_${manasik.latin}_\nArtinya: ${manasik.arti}${manasik.catatan ? `\n◉ ${manasik.catatan}` : ''}\n◉ ${RUJUK_2}`;
}

/**
 * @param {DzikirWaktu[]} daftar
 * @returns {string}
 */
export function formatDzikir(daftar) {
  if (!daftar.length) return '';
  const waktu = daftar[0].waktu;
  const isi = daftar.map((d, i) => {
    const arab = d.arab ? `${d.arab}\n` : '';
    return `◉ *${i + 1}. ${d.nama}* (${d.jumlah})\n${arab}_${d.latin}_\n${d.arti}`;
  }).join('\n');
  return `📿 *Dzikir ${waktu.charAt(0).toUpperCase() + waktu.slice(1)}*\n${isi}\n\n◉ Baca dengan tertib; rujuk ulama/ustadz untuk keutamaan detail.`;
}

/**
 * @param {DzikirWaktu | null} dzikir
 * @returns {string}
 */
export function formatDzikirSatu(dzikir) {
  if (!dzikir) return '';
  const arab = dzikir.arab ? `${dzikir.arab}\n` : '';
  return `📿 *${dzikir.nama}* (${dzikir.waktu}, ${dzikir.jumlah})\n${arab}_${dzikir.latin}_\nArtinya: ${dzikir.arti}\n◉ ${RUJUK_2}`;
}

/**
 * @param {JuzAmmaSurah | null} surah
 * @returns {string}
 */
export function formatJuzAmma(surah) {
  if (!surah) return '';
  return `📖 *QS ${surah.nama} (${surah.nomor}) — ${surah.artiNama}*\n◉ Jumlah ayat: ${surah.jumlahAyat}\n◉ Tema: ${surah.tema}\n◉ Pesan utama: ${surah.pesanUtama}\n◉ Tafsir ringkas edukasi — rujuk ulama/ustadz & kitab tafsir untuk detail.`;
}

/**
 * @param {HukumTajwid | null} hukum
 * @returns {string}
 */
export function formatTajwid(hukum) {
  if (!hukum) return '';
  return `🕋 *Tajwid: ${hukum.hukum}*\n${hukum.penjelasan}\n◉ Contoh: ${hukum.contoh}\n◉ Cara baca: ${hukum.caraBaca}\n◉ ${RUJUK_2}`;
}

/**
 * Soal kuis tajwid siap kirim: "A. ..." dst.
 * @param {TampilanKuisTajwid | null} soal
 * @returns {string}
 */
export function formatTajwidSoal(soal) {
  if (!soal) return '';
  const opsi = soal.opsi.map((o, i) => `\n${'ABC'[i]}. ${o}`).join('');
  return `🕋 *Kuis Tajwid ${soal.nomor}/${soal.total}*\n${soal.pertanyaan}${opsi}\n◉ Jawab dengan A, B, atau C. Batal: .tajwid batal`;
}

// ----------
