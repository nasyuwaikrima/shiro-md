// Fitur kesehatan keluarga & pencegahan (data tanam, tanpa jaringan):
// milestone tumbuh kembang balita, panduan menyusui & laktasi, gizi camilan
// kemasan, diet ramah lambung, kesehatan mental + hotline resmi Indonesia,
// perhitungan berhenti merokok, log tekanan darah harian (in-memory per
// user), serta sanitasi & cuci tangan. Semua edukasi umum, bukan diagnosis;
// keadaan darurat tetap ke IGD/119.
// Dipakai command .tumbuh, .menyusui, .camilan, .lambung, .mental,
// .stoprokok, .tekanan, dan .sanitasi.

const angka = (nilai) => Number(nilai).toLocaleString('id-ID', { maximumFractionDigits: 2 });

/** @param {unknown} nilai @param {string} nama @param {number} min @param {number} max @param {{ bulat?: boolean }} [opts] @returns {number} */
function cekRentang(nilai, nama, min, max, { bulat = false } = {}) {
  let n = Number(nilai);
  if (!Number.isFinite(n) || n < min || n > max) throw new Error(`${nama} harus angka ${angka(min)}-${angka(max)}.`);
  if (bulat) n = Math.round(n);
  return n;
}

/** Kunci pencarian: huruf kecil tanpa pemisah. @param {unknown} teks */
function norm(teks) {
  return String(teks ?? '').toLowerCase().replace(/[^a-z0-9]+/g, '').trim();
}

export const DISCLAIMER_SEHAT =
  'Informasi ini edukasi umum, bukan diagnosis; untuk kondisi spesifik konsultasikan dokter, bidan, atau puskesmas. Keadaan darurat segera ke IGD atau 119.';

/**
 * Cari entri bank: cocok persis dulu, lalu substring dua arah (kunci dinormalisasi).
 * @template T
 * @param {T[]} bank
 * @param {(e: T) => string} ambilKunci
 * @param {unknown} masukan
 * @returns {T | null}
 */
function cariBank(bank, ambilKunci, masukan) {
  const q = norm(masukan);
  if (!q) return null;
  const langsung = bank.find((e) => norm(ambilKunci(e)) === q);
  if (langsung) return langsung;
  return bank.find((e) => {
    const k = norm(ambilKunci(e));
    return k.includes(q) || q.includes(k);
  }) ?? null;
}

/** Cari dengan alias dulu, lalu cocok persis, lalu substring dua arah. @template T @param {T[]} bank @param {(e: T) => string} ambilKunci @param {Record<string, string>} alias @param {unknown} masukan @returns {T | null} */
function cariAlias(bank, ambilKunci, alias, masukan) {
  const q = norm(masukan);
  const target = q && alias[q] ? norm(alias[q]) : q;
  return (target ? bank.find((e) => norm(ambilKunci(e)) === target) : null)
    ?? cariBank(bank, ambilKunci, masukan);
}

// --- #373 tumbuh kembang balita ---

/** @typedef {{ dari: number, hingga: number, label: string, motorikKasar: string[], motorikHalus: string[], bicara: string[], sosial: string[], tandaBahaya: string[] }} RentangMilestone */

/** Bank milestone per rentang usia (pola umum WHO/IDAI; bukan batas mutlak). */
/** @type {RentangMilestone[]} */
export const MILESTONE_TUMBUH = [
  {
    dari: 0, hingga: 3, label: '0-3 bulan',
    motorikKasar: ['Mengangkat kepala saat tengkurap', 'Menggerakkan tangan dan kaki aktif berirama', 'Menggenggam erat apa pun yang menyentuh telapak', 'Kepala mulai stabil saat digendong tegak'], motorikHalus: ['Memandang wajah dengan fokus', 'Mengikuti benda bergerak sampai garis tengah wajah', 'Menggenggam mainan yang diletakkan di telapak', 'Menarik-narik kain atau pakaian'],
    bicara: ['Menangis dengan nada berbeda untuk lapar, basah, atau ngantuk', 'Mulai mendengkur (cooing) bila diajak bicara', 'Tersenyum mendengar suara pengasuh', 'Terkejut (monggoh) pada bunyi keras'], sosial: ['Tersenyum sosial ke orang yang mengajak bicara', 'Menenangkan diri dengan mengisap tangan', 'Memandang wajah pengasuh dengan minat', 'Lebih tenang digendong orang yang dikenal'],
    tandaBahaya: ['Tidak merespons bunyi keras sama sekali', 'Tidak memandang benda atau wajah yang bergerak', 'Menyusu sangat sedikit terus-menerus', 'Tubuh terlalu kaku atau terlalu lemas'] },
  {
    dari: 4, hingga: 6, label: '4-6 bulan',
    motorikKasar: ['Menggulingkan dari telentang ke tengkurap', 'Menopang kepala stabil saat duduk dibantu', 'Menolong saat ditarik dari tidur ke duduk', 'Menolak dan melompat-lompat kaki saat dibuat berdiri'], motorikHalus: ['Menggapai benda dengan satu tangan', 'Memindahkan benda dari tangan ke tangan', 'Menaruh benda ke mulut untuk menjelajah', 'Memukul-mukulkan benda ke permukaan'],
    bicara: ['Menggumam konsonan seperti ba-ba atau da-da (belum bermakna)', 'Tertawa keras', 'Membunyikan suara senang dan tidak senang', 'Bersiul atau bersuara menarik perhatian'], sosial: ['Tertawa bila diajak main', 'Reaksinya beda ke orang familiar dan orang asing', 'Membunyikan suara untuk meminta perhatian', 'Menirukan ekspresi sederhana seperti menjulurkan lidah'],
    tandaBahaya: ['Tidak meraih benda', 'Tidak tertawa', 'Kepala masih jatuh ke belakang saat ditarik duduk', 'Tidak merespons suara di sekitarnya', 'Tidak menunjukkan kasih sayang ke pengasuh'] },
  {
    dari: 7, hingga: 12, label: '7-12 bulan',
    motorikKasar: ['Duduk tanpa bantuan', 'Merangkak atau bergeser dengan perut', 'Berdiri dengan memegang pembantu', 'Berjalan beberapa langkah dengan pegangan'], motorikHalus: ['Mencubit benda kecil dengan ibu jari dan telunjuk', 'Memukulkan dua benda sampai berbunyi', 'Memasukkan benda ke wadah dan mengeluarkannya', 'Melempar benda kecil'],
    bicara: ['Mengucapkan mama/papa bermakna', 'Memahami "tidak" dan perintah sederhana', 'Menggunakan gestur: melambaikan tangan, tepuk, atau menunjuk', 'Menirukan bunyi dan intonasi bicara'], sosial: ['Senang bermain cilukba (peek-a-boo)', 'Mengikuti arah pandang orang dewasa', 'Mulai cemas pada orang asing', 'Mengeluarkan benda saat ditanya "mana?"'],
    tandaBahaya: ['Tidak duduk tanpa bantuan hingga 12 bulan', 'Tidak mencoba merangkak atau bergerak', 'Tidak menggumam mama/papa', 'Tidak merespons saat namanya dipanggil', 'Tidak memakai gestur apa pun di usia 12 bulan'] },
  {
    dari: 13, hingga: 24, label: '13-24 bulan',
    motorikKasar: ['Berjalan mantap', 'Berlari dengan arah cukup stabil', 'Menendang bola kecil', 'Naik dan turun tangga dibantu dewasa'], motorikHalus: ['Menggambar coretan dengan krayon', 'Membangun menara 2-4 balok', 'Makan dengan sendok sendiri walau berantakan', 'Membalik halaman buku (kadang lebih dari satu)'],
    bicara: ['Punya kosakata beberapa kata dan bertambah tiap bulan', 'Menggabungkan dua kata di sekitar 24 bulan (mis. "mau susu")', 'Menunjuk bagian tubuh saat ditanya', 'Memahami perintah sederhana satu-dua langkah'], sosial: ['Main pura-pura sederhana seperti memberi makan boneka', 'Menirukan pekerjaan rumah', 'Menarik perhatian orang lain', 'Ingin mandiri: "sendiri!"'],
    tandaBahaya: ['Belum bisa berjalan di usia 18 bulan', 'Tidak mengucapkan kata bermakna', 'Kosakata sangat sedikit di sekitar 24 bulan (mis. di bawah 10 kata)', 'Tidak menunjuk untuk meminta atau menunjukkan benda', 'Kehilangan keterampilan yang sudah dikuasai (regresi)'] },
  {
    dari: 25, hingga: 36, label: '25-36 bulan',
    motorikKasar: ['Melompat dengan dua kaki', 'Berdiri sesaat dengan satu kaki', 'Menaiki tangga dengan kaki bergantian (diawasi)', 'Melempar bola dari atas kepala'], motorikHalus: ['Membangun menara 6-8 balok', 'Menirukan garis dan lingkaran dengan krayon', 'Membuka kancing besar atau tutup botol', 'Membuka halaman buku satu per satu'],
    bicara: ['Menyusun kalimat 3-4 kata', 'Kosakata ratusan kata dan bertanya "apa itu?"', 'Menyebut nama sendiri', 'Paling tidak separuh ucapannya dipahami orang di luar rumah'], sosial: ['Bergantian dan berbagi mulai terbentuk', 'Minat pada anak lain dan main di sebelah mereka', 'Emosi besar tapi bisa ditenangkan pengasuh', 'Senang membantu pekerjaan sederhana'],
    tandaBahaya: ['Kalimat 3 kata belum terbentuk di usia 3 tahun', 'Ucapannya sulit dipahami orang asing sama sekali', 'Tidak bermain pura-pura', 'Tidak menunjukkan minat ke anak lain', 'Sering jatuh atau tangga masih sangat sulit di usia 3 tahun'] },
];

/**
 * Milestone tumbuh kembang sesuai usia (0-36 bulan) plus tanda bahaya rentang itu.
 * @param {unknown} usiaBulan @returns {{ usiaBulan: number, rentang: { dari: number, hingga: number, label: string }, milestone: Array<{ kategori: string, item: string[] }>, tandaBahaya: string[], catatan: string }}
 */
export function tumbuhKembang(usiaBulan) {
  const usia = cekRentang(usiaBulan, 'Usia (bulan)', 0, 36, { bulat: true });
  const r = MILESTONE_TUMBUH.find((m) => usia >= m.dari && usia <= m.hingga) ?? MILESTONE_TUMBUH[MILESTONE_TUMBUH.length - 1];
  return {
    usiaBulan: usia,
    rentang: { dari: r.dari, hingga: r.hingga, label: r.label },
    milestone: [
      { kategori: 'Motorik kasar', item: r.motorikKasar }, { kategori: 'Motorik halus', item: r.motorikHalus },
      { kategori: 'Bicara & bahasa', item: r.bicara }, { kategori: 'Sosial-emosional', item: r.sosial },
    ],
    tandaBahaya: r.tandaBahaya,
    catatan: 'Setiap anak berkembang dengan irama sendiri; yang penting trennya maju terus. Stimulasi lewat main, baca, dan ngobrol setiap hari.',
  };
}

/** @param {ReturnType<typeof tumbuhKembang>|null} hasil @returns {string} */
export function formatTumbuhKembang(hasil) {
  if (!hasil) return '';
  return [
    `🧒 *Tumbuh Kembang ${hasil.rentang.label}*`, '',
    ...hasil.milestone.map((m) => `◉ ${m.kategori} : ${m.item.join('; ')}`),
    '', '*Tanda bahaya — periksakan bila muncul:*',
    ...hasil.tandaBahaya.map((t) => `◉ ⚠️ ${t}`),
    '', `_${hasil.catatan}_`, `_${DISCLAIMER_SEHAT}_`,
  ].join('\n');
}

// --- #374 menyusui & laktasi ---

/** @typedef {{ topik: string, isi: string[], catatan?: string }} InfoMenyusui */

/** Bank topik menyusui (panduan umum Kemenkes/WHO/ABM). */
/** @type {InfoMenyusui[]} */
export const BANK_MENYUSUI = [
  { topik: 'ASI eksklusif', isi: ['ASI saja (tanpa air, teh, atau susu lain) dari lahir sampai bayi berusia 6 bulan', 'ASI cukup untuk kebutuhan cairan bayi di iklim tropis asal disusui sering sesuai tanda lapar', 'Setelah 6 bulan, lanjutkan menyusui bersama mp-ASI sampai bayi 2 tahun atau lebih', 'Pengecualian hanya atas indikasi medis tertentu dari tenaga kesehatan'], catatan: 'Memberi air atau formula tanpa alasan medis justru menurunkan produksi ASI.' },
  { topik: 'frekuensi menyusu', isi: ['Susui sesuai permintaan bayi (on demand), umumnya 8-12 kali dalam 24 jam', 'Tanda lapar: memalingkan kepala mencari, menjilat bibir, memasukkan tangan ke mulut — beri sebelum menangis', 'Selesaikan satu sisi sampai lelap baru tawarkan sisi lain agar bayi dapat ASI belakang', 'Bila bayi belum kembali ke berat lahir, bangunkan untuk menyusu bila tidur lebih dari 3 jam'], catatan: 'Menyusu malam penting; kadar prolaktin paling tinggi di dini hari.' },
  { topik: 'posisi & latching', isi: ['Kepala dan badan bayi harus satu garis lurus, perut bayi menempel perut ibu', 'Dekatkan bayi ke payudara, bukan badan ibu membungkuk ke bayi; hidung bayi sejajar puting', 'Latching benar: mulut terbuka lebar, menghisap puting beserta areola, bibir melipat keluar', 'Menyusu tidak boleh nyeri terus; bila perih, selipkan jari ke sudut mulut untuk melepas lalu coba lagi'], catatan: 'Bunyi "klik" atau pipi cekung menandakan sedotan belum benar.' },
  { topik: 'ASIP', isi: ['Kolstrum (ASI pertama) kuning kental: normal dan kaya antibodi meski jumlahnya sedikit', 'ASI dewasa bisa putih kebiruan atau jernih — bukan tanda ASI encer dan tidak bergizi', 'ASI belakang (akhir menyusu) lebih kental dan putih karena kadar lemaknya lebih tinggi', 'Warna ASI bisa berubah mengikuti makanan ibu (mis. kehijauan setelah sayur daun) dan biasanya aman'], catatan: 'Yang menentukan ASI cukup adalah kencing bayi dan kenaikan berat, bukan warna ASI.' },
  { topik: 'pumping', isi: ['Mulai memompa setelah menyusui lancar (sekitar usia bayi 3-4 minggu) atau sesuai kebutuhan', 'Saat bekerja: pompa dengan ritme mirip menyusu, sekitar 8-10 kali sehari termasuk 1-2 kali malam', 'Durasi 10-15 menit per sisi; pompa ganda lebih hemat waktu dan umumnya hasilnya lebih baik', 'Hasil pompa pagi biasanya paling banyak; jangan menilai "ASI kurang" hanya dari hasil pompa'], catatan: 'Pilih ukuran flange yang pas; terlalu kecil melukai puting, terlalu besar mengurangi hasil.' },
  { topik: 'stok ASI', isi: ['Jangan menunda menyusu demi menabung; stok diambil dari sisa setelah bayi kenyang atau pompa tambahan', 'Kumpulkan stok bertahap 2-4 minggu sebelum kembali bekerja', 'Simpan dalam porsi 60-120 ml sesuai kebutuhan satu sesi agar tidak terbuang', 'Tandai tanggal pompa di wadah dan gunakan stok tertua lebih dulu'], catatan: 'Ibu bekerja tetap bisa menyusui: susui pagi, malam, dan jam kerja bila ada ruang laktasi.' },
  { topik: 'ASI kurang (low supply)', isi: ['Tanda bayi cukup: mencret 6-8 kali sehari setelah hari kelima, berat naik sesuai kurva, menyusu efektif 8-12 kali', 'ASI kurang sejati itu jarang; penyebab paling sering: frekuensi menyusu kurang, latching salah, atau bayi diberi dot/formula', 'Perbanyak sesi menyusu termasuk malam dan pastikan tekniknya benar — suplai mengikuti permintaan', 'Periksakan ke dokter bila berat bayi stagnan atau turun, atau ibu punya kondisi tertentu (perdarahan melahirkan, tiroid, PCOS)'], catatan: 'Ukur keberhasilan dari output bayi, bukan rasa penuh payudara atau hasil pompa.' },
  { topik: 'ASI simpan (rule of 4)', isi: ['Suhu ruang (±25°C): 4 jam', 'Kulkas (0-4°C): 4 hari', 'Freezer (-18°C): 4 bulan — dijuluki rule of 4', 'Cairkan di kulkas atau air hangat mengalir; jangan pakai microwave, dan ASI yang sudah cair tidak boleh dibekukan ulang'], catatan: 'Simpan porsi kecil; lapisan krim (lemak) menempel di dinding wadah itu normal.' },
  { topik: 'mp-ASI', isi: ['Mulai usia 6 bulan, ditandai bayi bisa duduk ditopang, kepalanya stabil, dan menaruh benda ke mulut', 'Awali dengan tekstur lembut (bubur, buah dilunyekkan) lalu bertahap ke tekstur makanan keluarga', 'Lanjutkan menyusui; jumlah dan kekentalan mp-ASI naik bertahap sesuai usia', 'Hindari gula tambahan, garam, dan madu sebelum usia 1 tahun'], catatan: 'Madu berisiko spora botulinum untuk bayi di bawah 1 tahun.' },
  { topik: 'obat & ASI', isi: ['Sebagian besar obat umum aman untuk ibu menyusui, antara lain paracetamol dan ibuprofen dosis biasa', 'Minum obat setelah menyusu menekan kadar obat puncak di ASI', 'Hindari atau tanyakan dulu ke dokter: aspirin, obat tidur kuat, sebagian obat depresi, dan herbal tak jelas dosisnya', 'Selalu beri tahu dokter atau apoteker bahwa sedang menyusui sebelum membeli obat'], catatan: 'Sebagian besar penyakit ibu bukan alasan berhenti menyusui; konsultasikan dulu.' },
  { topik: 'menyusui kembar', isi: ['Payudara umumnya mampu memproduksi ASI untuk dua bayi; kuncinya frekuensi dan pengosongan efektif', 'Susui bergantian per sesi atau bersamaan dengan posisi double football/berjajar', 'Catat sisi dan waktu menyusu agar kedua bayi mendapat kedua payudara', 'Minta dukungan: konselor laktasi, pasangan, dan bantuan menggendong di malam hari'], catatan: 'Bila berat kedua bayi naik lambat, rujuk ke konselor laktasi atau puskesmas.' },
];

/** @type {Record<string, string>} Pintasan kata kunci → nama topik di bank. */
const MENYUSUI_ALIAS = {
  asieksklusif: 'ASI eksklusif', eksklusif: 'ASI eksklusif', frekuensi: 'frekuensi menyusu', sering: 'frekuensi menyusu',
  posisi: 'posisi & latching', latching: 'posisi & latching', menyusui: 'posisi & latching', asip: 'ASIP', warna: 'ASIP',
  pompa: 'pumping', masase: 'pumping', stok: 'stok ASI', stokasi: 'stok ASI', kerja: 'stok ASI',
  lowsupply: 'ASI kurang (low supply)', kurangasi: 'ASI kurang (low supply)',
  asisimpan: 'ASI simpan (rule of 4)', simpanasi: 'ASI simpan (rule of 4)', penyimpanan: 'ASI simpan (rule of 4)',
  mpasi: 'mp-ASI', obat: 'obat & ASI', obatmenyusui: 'obat & ASI', kembar: 'menyusui kembar', twins: 'menyusui kembar',
};

/**
 * Info menyusui per topik; alias dulu, lalu cocok persis, lalu substring dua arah.
 * @param {unknown} topik @returns {InfoMenyusui}
 */
export function menyusuiInfo(topik) {
  const item = cariAlias(BANK_MENYUSUI, (t) => t.topik, MENYUSUI_ALIAS, topik);
  if (!item) {
    throw new Error(`Topik menyusui "${String(topik ?? '')}" tidak ada di bank. Pilihan: ${BANK_MENYUSUI.map((t) => t.topik).join(', ')}.`);
  }
  return item;
}

/** 10 langkah WHO/UNICEF menuju keberhasilan menyusui, ringkas. @returns {{ sumber: string, langkah: string[] }} */
export function menyusuiPrinsip() {
  return {
    sumber: 'WHO/UNICEF — Ten Steps to Successful Breastfeeding (ringkas)',
    langkah: [
      '1. Kebijakan menyusui tertulis yang dipahami semua petugas kesehatan.', '2. Latih semua petugas kesehatan keterampilan mendukung menyusui.',
      '3. Informasikan manfaat dan tata laksana menyusui kepada semua ibu hamil.', '4. Bantu ibu memulai menyusui dalam 1 jam pertama setelah lahir.',
      '5. Tunjukkan cara menyusui dan menjaga laktasi, termasuk bila terpisah dari bayi.', '6. Beri bayi baru lahir hanya ASI, kecuali ada indikasi medis.',
      '7. Terapkan rooming-in: ibu dan bayi bersama 24 jam sehari.', '8. Dorong menyusui sesuai permintaan (on demand).',
      '9. Jangan beri dot atau empeng pada bayi yang menyusu.', '10. Rujuk ibu ke kelompok dukungan menyusui saat pulang dari fasilitas kesehatan.',
    ],
  };
}

/** @param {InfoMenyusui|null} info @returns {string} */
export function formatMenyusui(info) {
  if (!info) return '';
  return [
    `🤱 *Menyusui: ${info.topik}*`, '',
    ...info.isi.map((i) => `◉ ${i}`),
    ...(info.catatan ? ['', `◉ Catatan : ${info.catatan}`] : []),
    '', `_${DISCLAIMER_SEHAT}_`,
  ].join('\n');
}

/** @param {ReturnType<typeof menyusuiPrinsip>|null} p @returns {string} */
export function formatMenyusuiPrinsip(p) {
  if (!p) return '';
  return [
    '🤱 *10 Langkah WHO Menuju Keberhasilan Menyusui* (ringkas)', '',
    ...p.langkah.map((l) => `◉ ${l}`),
    '', `_${p.sumber}. ${DISCLAIMER_SEHAT}_`,
  ].join('\n');
}

// --- #375 nutrisi camilan kemasan ---

/** @typedef {{ camilan: string, porsi: string, kalori: number, gula: number, catatan: string }} Camilan */

/** Angka pembulatan umum label gizi per porsi yang disebut. */
/** @type {Camilan[]} */
export const BANK_CAMILAN = [
  { camilan: 'keripik kentang', porsi: '30 g (±1/4 bungkus)', kalori: 160, gula: 0, catatan: 'Gula 0 tapi tinggi garam dan lemak goreng; gampang makan berlebih.' },
  { camilan: 'wafer coklat', porsi: '1 bungkus (±25 g)', kalori: 135, gula: 10, catatan: 'Lemak + gula; porsi bungkus kecil sering terlewat dihitung.' }, { camilan: 'coklat batang', porsi: '25 g', kalori: 135, gula: 13, catatan: 'Pilih dark ≥70% untuk gula lebih rendah per batang.' },
  { camilan: 'es krim cup', porsi: '±100 ml', kalori: 200, gula: 16, catatan: 'Gula + lemak susu; jadikan sesekali, bukan harian.' },
  { camilan: 'teh kemasan manis', porsi: '250 ml', kalori: 60, gula: 12, catatan: 'Hampir seluruh kalorinya dari gula tambahan.' }, { camilan: 'jus buah kemasan', porsi: '250 ml', kalori: 110, gula: 25, catatan: 'Kadang hanya 10-30% buah asli; gula setara soda kecil.' },
  { camilan: 'susu UHT coklat', porsi: '250 ml', kalori: 190, gula: 22, catatan: 'Masih bawa kalsium dan protein, tapi gula tambahannya tinggi; pilih rasa plain bila harian.' },
  { camilan: 'yogurt drink', porsi: '250 ml', kalori: 170, gula: 24, catatan: 'Bedakan "yogurt drink" dari "yogurt"; versi drink biasanya banyak gula.' }, { camilan: 'soda', porsi: '330 ml (1 kaleng)', kalori: 140, gula: 35, catatan: 'Satu kaleng sudah hampir 3/4 batas gula tambahan harian.' },
  { camilan: 'roti isi', porsi: '1 buah (±50 g)', kalori: 140, gula: 7, catatan: 'Isi selai/coklat menambah gula; isi telur-sayur lebih seimbang.' },
  { camilan: 'kerupuk', porsi: '20 g', kalori: 90, gula: 0, catatan: 'Digoreng dan asin; jadikan taburan, bukan camilan utama.' }, { camilan: 'permen gummy', porsi: '1 saset (±25 g)', kalori: 90, gula: 15, catatan: 'Lengket di gigi; pemicu lubang gigi bila tidak disikat.' },
  { camilan: 'keju stick', porsi: '1 bungkus (±15 g)', kalori: 60, gula: 0.5, catatan: 'Protein dan kalsium bagus; perhatikan garamnya.' },
  { camilan: 'biskuit kelapa', porsi: '2 pcs (±30 g)', kalori: 145, gula: 6, catatan: 'Camilan pasar favorit; gula sedang tapi lemaknya tinggi.' }, { camilan: 'popcorn karamel', porsi: '25 g', kalori: 100, gula: 8, catatan: 'Popcorn plain jauh lebih rendah gula daripada versi karamel.' },
  { camilan: 'biskuit regal', porsi: '5 pcs (±30 g)', kalori: 130, gula: 4, catatan: 'Paling rendah gula di daftar; tetap hitung kalorinya.' },
];

/** Gula tambahan maksimal anjuran Kemenkes: 50 g (±4 sdm) per hari untuk orang dewasa. */
export const BATAS_GULA_HARIAN = 50;

/** Label gula satu porsi relatif batas harian. @param {number} g @returns {string} */
function labelGulaCamilan(g) {
  if (g === 0) return 'tanpa gula tambahan';
  if (g < 5) return 'sangat rendah gula';
  if (g < 10) return 'rendah gula';
  if (g < 20) return 'gula sedang — perhatikan sisa jatah harian';
  return `gula tinggi — ±${Math.round((g / BATAS_GULA_HARIAN) * 100)}% batas harian`;
}

/**
 * Info satu camilan kemasan + label gula relatif batas harian 50 g.
 * @param {unknown} nama @returns {Camilan & { labelGula: string, batasHarian: number }}
 */
export function camilanInfo(nama) {
  const item = cariBank(BANK_CAMILAN, (c) => c.camilan, nama);
  if (!item) {
    throw new Error(`Camilan "${String(nama ?? '')}" tidak ada di bank camilan. Pilihan: ${BANK_CAMILAN.map((c) => c.camilan).join(', ')}.`);
  }
  return { ...item, labelGula: labelGulaCamilan(item.gula), batasHarian: BATAS_GULA_HARIAN };
}

/**
 * Bandingkan dua camilan dari sisi kalori dan gula.
 * @param {unknown} a @param {unknown} b
 * @returns {{ a: Camilan & { labelGula: string, batasHarian: number }, b: Camilan & { labelGula: string, batasHarian: number }, selisihKalori: number, selisihGula: number, kesimpulan: string }}
 */
export function camilanBandingkan(a, b) {
  if (!String(a ?? '').trim() || !String(b ?? '').trim()) {
    throw new Error('Sebutkan dua camilan yang mau dibandingkan, contoh: .camilan soda vs jus.');
  }
  const A = camilanInfo(a);
  const B = camilanInfo(b);
  if (A.camilan === B.camilan) throw new Error('Bandingkan dua camilan yang berbeda.');
  const selisihKalori = A.kalori - B.kalori;
  const selisihGula = Number((A.gula - B.gula).toFixed(1));
  const lebihBaik = selisihGula === 0 ? (selisihKalori <= 0 ? A : B) : selisihGula < 0 ? A : B;
  const sisi = selisihGula === 0 ? 'kalori' : 'gula';
  const kesimpulan = `${lebihBaik.camilan} lebih baik dari sisi ${sisi} — batas gula tambahan harian ${BATAS_GULA_HARIAN} g.`;
  return { a: A, b: B, selisihKalori, selisihGula, kesimpulan };
}

/** @param {ReturnType<typeof camilanInfo>|null} info @returns {string} */
export function formatCamilanInfo(info) {
  if (!info) return '';
  return [
    `🍫 *${info.camilan}* (${info.porsi})`, '',
    `◉ Kalori : ±${angka(info.kalori)} kkal`, `◉ Gula : ${angka(info.gula)} g — ${info.labelGula}`,
    `◉ Batas gula tambahan : maks ${info.batasHarian} g/hari`, `◉ Catatan : ${info.catatan}`,
    '', `_${DISCLAIMER_SEHAT}_`,
  ].join('\n');
}

/** @param {ReturnType<typeof camilanBandingkan>|null} b @returns {string} */
export function formatCamilanBandingkan(b) {
  if (!b) return '';
  return [
    '⚖️ *Banding Camilan*', '',
    `◉ ${b.a.camilan} : ±${angka(b.a.kalori)} kkal, gula ${angka(b.a.gula)} g`,
    `◉ ${b.b.camilan} : ±${angka(b.b.kalori)} kkal, gula ${angka(b.b.gula)} g`,
    `◉ Selisih (a − b) : ${b.selisihKalori >= 0 ? '+' : ''}${angka(b.selisihKalori)} kkal, ${b.selisihGula >= 0 ? '+' : ''}${angka(b.selisihGula)} g gula`,
    `◉ Kesimpulan : ${b.kesimpulan}`, '', `_${DISCLAIMER_SEHAT}_`,
  ].join('\n');
}

// --- #376 diet ramah lambung ---

/** @typedef {{ makanan: string, status: 'aman'|'batasi'|'hindari', alasan: string }} MakananLambung */

/** Panduan umum gastritis/refluks (bukan diet pengganti anjuran dokter). */
/** @type {MakananLambung[]} */
export const BANK_LAMBUNG = [
  { makanan: 'nasi putih', status: 'aman', alasan: 'Mudah dicerna dan tidak merangsang produksi asam lambung.' }, { makanan: 'oatmeal', status: 'aman', alasan: 'Serat larut yang lembut; membantu menyerap kelebihan asam.' },
  { makanan: 'pisang', status: 'aman', alasan: 'Non-asam dan melapisi lambung; sumber kalium.' }, { makanan: 'timun', status: 'aman', alasan: 'Sayur berair non-asam yang jarang memicu refluks.' },
  { makanan: 'roti tawar', status: 'aman', alasan: 'Menyerap asam lambung; pilih tanpa olesan selai berlemak.' }, { makanan: 'ayam rebus', status: 'aman', alasan: 'Protein rendah lemak; masak rebus atau kukus, buang kulitnya.' },
  { makanan: 'susu full-fat', status: 'batasi', alasan: 'Rasa perih mereda sesaat, tapi lemaknya memicu asam naik lagi; pilih rendah lemak.' }, { makanan: 'jeruk', status: 'batasi', alasan: 'Asam; memperberat perih saat lambung sedang meradang.' },
  { makanan: 'tomat', status: 'batasi', alasan: 'Asam alami; batasi terutama dalam bentuk saus pekat.' }, { makanan: 'santan', status: 'batasi', alasan: 'Lemak jenuh tinggi memperlambat pengosongan lambung.' },
  { makanan: 'cabai', status: 'hindari', alasan: 'Kapsaisin mengiritasi mukosa lambung yang meradang.' }, { makanan: 'kopi', status: 'hindari', alasan: 'Kafein merelaksasi sfingter dan merangsang sekresi asam.' },
  { makanan: 'coklat', status: 'hindari', alasan: 'Lemak dan metilxantin melonggarkan sfingter lambung.' }, { makanan: 'soda', status: 'hindari', alasan: 'Karbonasi menekan lambung dan mendorong asam ke kerongkongan.' },
  { makanan: 'gorengan', status: 'hindari', alasan: 'Lemak goreng memperlambat pengosongan lambung dan menaikkan refluks.' }, { makanan: 'alkohol', status: 'hindari', alasan: 'Merusak lapisan mukosa dan menaikkan produksi asam.' },
];

/**
 * Status satu makanan untuk lambung sensitif.
 * @param {unknown} nama @returns {MakananLambung}
 */
export function lambungMakanan(nama) {
  const item = cariBank(BANK_LAMBUNG, (m) => m.makanan, nama);
  if (!item) {
    const daftar = BANK_LAMBUNG.map((m) => `${m.makanan} (${m.status})`).join(', ');
    throw new Error(`Makanan "${String(nama ?? '')}" belum ada di bank diet lambung. Yang tersedia: ${daftar}.`);
  }
  return item;
}

/** Contoh menu 1 hari ramah lambung (semua dari daftar aman). @returns {{ catatan: string, menu: Array<{ waktu: string, menu: string }> }} */
export function lambungMenu() {
  return {
    catatan: 'Makan porsi kecil tapi sering (5-6 kali), selesai makan 2-3 jam sebelum tidur, dan hindari berbaring telentang setelah makan. Bila keluhan lebih dari 2 minggu, periksakan diri.',
    menu: [
      { waktu: 'Pagi', menu: 'Oatmeal + pisang, air putih atau teh lemah' },
      { waktu: 'Selingan pagi', menu: 'Roti tawar dengan keju rendah lemak' },
      { waktu: 'Siang', menu: 'Nasi putih + ayam rebus tanpa kulit + timun' },
      { waktu: 'Selingan sore', menu: 'Pisang atau biskuit regal 2-3 pcs' },
      { waktu: 'Malam', menu: 'Nasi putih porsi kecil + telur rebus + sayur rebus' },
    ],
  };
}

/** @param {MakananLambung|null} item @returns {string} */
export function formatLambungMakanan(item) {
  if (!item) return '';
  const ikon = item.status === 'aman' ? '✅' : item.status === 'batasi' ? '⚠️' : '⛔';
  return [
    `🍚 *${item.makanan}* — ${ikon} ${item.status}`, '',
    `◉ Alasan : ${item.alasan}`, '', `_${DISCLAIMER_SEHAT}_`,
  ].join('\n');
}

/** @param {ReturnType<typeof lambungMenu>|null} hasil @returns {string} */
export function formatLambungMenu(hasil) {
  if (!hasil) return '';
  return [
    '🍲 *Menu 1 Hari Ramah Lambung*', '',
    ...hasil.menu.map((m) => `◉ ${m.waktu} : ${m.menu}`),
    '', `_${hasil.catatan} ${DISCLAIMER_SEHAT}_`,
  ].join('\n');
}

// --- #377 kesehatan mental + hotline ---

/** @typedef {{ topik: string, tanda: string[], coping: string[] }} InfoMental */

/** Psychoeducation umum; bukan pengganti terapi profesional. */
/** @type {InfoMental[]} */
export const BANK_MENTAL = [
  { topik: 'stres', tanda: ['Rasa tegang terus-menerus dan sulit rileks', 'Bahu-leher kaku, sering sakit kepala', 'Mudah tersinggung dan sulit konsentrasi', 'Tidur atau makan berubah pola'], coping: ['Napas 4-7-8: tarik napas 4 detik, tahan 7 detik, buang perlahan 8 detik; ulangi 4 siklus', 'Grounding 5-4-3-2-1: sebut 5 benda yang terlihat, 4 yang teraba, 3 bunyi, 2 aroma, 1 rasa', 'Jalan kaki 10 menit tanpa HP untuk memutus siklus tekanan', 'Tulis 3 hal yang paling memberatkan, lalu lingkari yang benar-benar bisa diatur hari ini'] },
  { topik: 'kecemasan', tanda: ['Jantung berdebar dan napas cepat tanpa penyebab jelas', 'Pikiran "bagaimana jika" berputar terus', 'Menghindari situasi yang memicu', 'Badan tegang, gemetar, atau keringat dingin'], coping: ['Napas 4-7-8 untuk menurunkan denyut; latih saat tenang supaya lancar saat panik', 'Grounding 5-4-3-2-1 untuk memindahkan perhatian ke lingkungan sekitar', 'Jadwalkan "waktu khawatir" 15 menit per hari; di luar itu catat lalu tunda', 'Kurangi kafein dan scroll berita beruntun — keduanya menaikkan kecemasan'] },
  { topik: 'burnout', tanda: ['Lelah yang tidak hilang meski sudah tidur', 'Sikap sinis atau menjaga jarak dari pekerjaan/orang', 'Rasa berprestasi terus menurun', 'Sering sakit ringan berulang'], coping: ['Pisahkan jam kerja dan istirahat: matikan notifikasi kerja di jam tertentu', 'Jurnal energi selama 3 hari: catat apa yang menguras dan apa yang mengisi baterai', 'Rundingkan ulang beban dengan atasan/klien — sebut spesifik yang ingin dikurangi', 'Ambil istirahat nyata, bukan "cuti sambil mengecek email"'] },
  { topik: 'mood swing', tanda: ['Suasana hati berubah cepat dan sulit diprediksi', 'Reaksi terhadap hal kecil terasa sangat besar', 'Hubungan mulai terganggu', 'Perubahan berkaitan dengan siklus haid, kurang tidur, atau stres'], coping: ['Mood journaling: catat suasana hati, jam tidur, dan pemicu selama 2 minggu', 'Jaga ritme tidur dan makan yang teratur — dasarnya paling sering teraba', 'Olahraga ringan rutin 20-30 menit untuk menstabilkan suasana hati', 'Beri jeda sebelum merespons: hitung sampai 10 atau keluar ruangan dulu'] },
  { topik: 'tidur', tanda: ['Sulit mulai tidur atau sering bangun malam', 'Bangun dengan badan tidak segar', 'Mengantuk sepanjang siang', 'Makin gelisah menjelang jam tidur'], coping: ['Jam tidur-bangun sama setiap hari, termasuk akhir pekan', 'Matikan layar 30-60 menit sebelum tidur; kamar gelap, sejuk, dan senyap', 'Bila melek lebih dari 20 menit, bangun dan lakukan aktivitas tenang sampai mengantuk', 'Batasi kafein setelah sore dan tidur siang maksimal 30 menit'] },
  { topik: 'overthinking', tanda: ['Memutar kejadian kecil berjam-jam', 'Sulit mengambil keputusan karena takut salah', 'Mengulang percakapan di kepala', 'Merasa lelah tanpa aktivitas fisik'], coping: ['Time-box: beri diri 10 menit berpikir dengan pengatur waktu, lalu pindah aktivitas', 'Journaling dua kolom: "yang bisa saya kendalikan" vs "yang tidak"', 'Turunkan pikiran ke kertas — tulis lengkap, baca ulang besok', 'Gangguan sehat: kerjakan aktivitas tangan (cuci piring, bereskan meja) untuk memutus pikiran'] },
  { topik: 'self-compassion', tanda: ['Bicara pada diri sendiri lebih kasar daripada ke orang lain', 'Sulit memaafkan kesalahan kecil', 'Rasa "aku tidak cukup" terus-menerus', 'Menolak bantuan karena merasa tak berhak'], coping: ['Ganti kalimat "aku gagal terus" dengan cara bicara seolah ke teman dekat', 'Latihan dua tangan: tangan kanan menulis kritik, tangan kiri menulis balasan lembut', 'Catat 1 hal yang berhasil hari ini, sekecil apa pun', 'Sadari bahwa berjuang itu manusiawi — bukan bukti kamu lebih buruk dari orang lain'] },
  { topik: 'dukungan teman', tanda: ['Teman mulai menarik diri atau berubah sikap', 'Bicara berputar-putar tanpa inti', 'Menghindari bertemu tanpa alasan jelas', 'Percakapan yang biasanya asal-asalan tiba-tiba serius'], coping: ['Dengarkan aktif tanpa buru-buru memberi saran; cukup "aku dengar kamu"', 'Hindari pembanding atau "yang penting syukur" — validasi dulu perasaannya', 'Tawarkan bantuan konkret: antar periksa, temani makan, tolong ambil anak', 'Bila muncul tanda menyakiti diri, tanyakan langsung dengan tenang dan dampingi cari bantuan'] },
  { topik: 'bantuan profesional', tanda: ['Gejala berlangsung lebih dari 2 minggu dan mengganggu kerja/sekolah', 'Tidak bisa menjalankan fungsi harian dasar', 'Muncul dorongan menyakiti diri atau orang lain', 'Mengandalkan alkohol/obat untuk melewati hari'], coping: ['Mulai dari puskesmas (layanan kesehatan jiwa) atau psikolog/psikiater terdaftar', 'Ragu? mulai dari dokter umum untuk skrining dan rujukan', 'Siapkan catatan keluhan: sejak kapan, seberapa berat, dan apa pemicunya', 'Konsultasi tidak menunggu "sudah parah dulu" — semakin dini, semakin ringan penanganannya'] },
  { topik: 'kesepian', tanda: ['Merasa tidak punya tempat curhat', 'Menghabiskan hari tanpa interaksi nyata', 'Merasa tak terlihat walau terus online', 'Menghindari ajakan karena merasa merepotkan'], coping: ['Jadwalkan satu kontak nyata per hari: telepon, kopi, atau nebeng makan', 'Ikut satu komunitas hobi/olahraga rutin — kedekatan butuh pengulangan, bukan chemistry', 'Tawarkan bantuan kecil (antar makanan, berbagi makan) — memberi membangun ikatan', 'Kurangi scroll pasif; interaksi dua arah yang menurunkan kesepian'] },
];

/** @type {Record<string, string>} Pintasan kata kunci → nama topik di bank. */
const MENTAL_ALIAS = {
  stress: 'stres', tegang: 'stres', cemas: 'kecemasan', panik: 'kecemasan', anxiety: 'kecemasan',
  insomnia: 'tidur', sulittidur: 'tidur', begadang: 'tidur', mood: 'mood swing', emosi: 'mood swing',
  pikirankeres: 'overthinking', mikir: 'overthinking', sayangdiri: 'self-compassion',
  teman: 'dukungan teman', dukungan: 'dukungan teman', psikolog: 'bantuan profesional',
  psikiater: 'bantuan profesional', terapi: 'bantuan profesional', sepi: 'kesepian', sendiri: 'kesepian',
};

/**
 * Info kesehatan mental per topik: tanda umum + coping konkret.
 * @param {unknown} topik @returns {InfoMental}
 */
export function mentalInfo(topik) {
  const item = cariAlias(BANK_MENTAL, (t) => t.topik, MENTAL_ALIAS, topik);
  if (!item) {
    throw new Error(`Topik kesehatan mental "${String(topik ?? '')}" tidak ada di bank. Pilihan: ${BANK_MENTAL.map((t) => t.topik).join(', ')}.`);
  }
  return item;
}

/** Hotline resmi Indonesia + catatan kegawatdaruratan. @returns {{ hotline: Array<{ nama: string, kontak: string, jam: string }>, darurat: string, catatan: string }} */
export function mentalHotline() {
  return {
    hotline: [
      { nama: 'SEJIWA — layanan kesehatan jiwa Kemenkes', kontak: '119 ext 8', jam: '24 jam, bebas pulsa' },
      { nama: 'Halo Kemenkes', kontak: '1500-567', jam: '24 jam' },
    ],
    darurat: 'Bila ada rencana menyakiti diri sendiri atau orang lain, segera hubungi 112 atau bawa ke IGD terdekat.',
    catatan: 'Nomor di atas adalah layanan resmi pemerintah; konsultasi di media sosial bukan pengganti bantuan profesional.',
  };
}

/** @param {InfoMental|null} info @returns {string} */
export function formatMental(info) {
  if (!info) return '';
  return [
    `🧠 *Kesehatan Mental: ${info.topik}*`, '',
    '*Tanda umum:*', ...info.tanda.map((t) => `◉ ${t}`),
    '*Yang bisa dicoba:*', ...info.coping.map((c) => `◉ ${c}`),
    '', `_${DISCLAIMER_SEHAT}_`,
  ].join('\n');
}

/** @param {ReturnType<typeof mentalHotline>|null} h @returns {string} */
export function formatMentalHotline(h) {
  if (!h) return '';
  return [
    '☎️ *Hotline Kesehatan Mental (Indonesia)*', '',
    ...h.hotline.map((x) => `◉ ${x.nama} : ${x.kontak} (${x.jam})`),
    `◉ Darurat : ${h.darurat}`,
    '', `_${h.catatan} ${DISCLAIMER_SEHAT}_`,
  ].join('\n');
}

// --- #378 berhenti merokok ---

/**
 * Hitung penghematan berhenti merokok + manfaat kesehatan bertahap (fakta WHO).
 * @param {{ rokokPerHari?: unknown, hargaPak?: unknown }} [p] rokok 1-100 batang/hari; harga 1 pak (20 batang) Rp1.000-1.000.000
 * @returns {{ rokokPerHari: number, hargaPak: number, perHari: number, perBulan: number, perTahun: number, hemat10Tahun: number, manfaatTimeline: Array<{ rentang: string, manfaat: string }>, catatan: string }}
 */
export function stopMerokok({ rokokPerHari, hargaPak } = {}) {
  const batang = cekRentang(rokokPerHari, 'Jumlah rokok per hari', 1, 100, { bulat: true });
  const harga = cekRentang(hargaPak, 'Harga 1 pak', 1000, 1000000);
  const perHari = Math.round((batang / 20) * harga);
  const perBulan = perHari * 30; const perTahun = perHari * 365;
  return {
    rokokPerHari: batang, hargaPak: harga, perHari, perBulan, perTahun, hemat10Tahun: perTahun * 10,
    manfaatTimeline: [
      { rentang: '20 menit', manfaat: 'Detak jantung dan tekanan darah mulai turun ke arah normal (WHO).' }, { rentang: '12 jam', manfaat: 'Kadar karbon monoksida dalam darah turun ke level normal.' },
      { rentang: '2 minggu', manfaat: 'Sirkulasi darah dan fungsi paru mulai membaik.' }, { rentang: '1 tahun', manfaat: 'Risiko penyakit jantung koroner turun menjadi sekitar separuh perokok.' },
      { rentang: '5-15 tahun', manfaat: 'Risiko stroke turun ke level orang yang tidak merokok.' },
    ],
    catatan: 'Perhitungan mengasumsikan 1 pak = 20 batang dan 30 hari/bulan; ini perkiraan kasar untuk motivasi.',
  };
}

/** 8 tips praktis berhenti merokok. @returns {string[]} */
export function stopTips() {
  return [
    'Tentukan tanggal berhenti dalam 2 minggu ke depan dan umumkan ke keluarga.', 'Buang rokok, korek, dan asbak dari rumah, mobil, dan saku.',
    'Kenali pemicu (kopi, ngobrol di pos ronda, stres) dan siapkan pengganti: permen, stik wortel, air putih.', 'Aturan 4 D saat godaan: Drink air putih, Deep breathing, Delay 5 menit, Do something else.',
    'Ganti rutinitas pemicu: jalan kaki 5 menit setelah makan daripada sekedip.', 'Minta didampingi dan dipantau keluarga, terutama 3 hari pertama.',
    'Konsultasikan terapi pengganti nikotin atau obat ke puskesmas/dokter.', 'Kambuh bukan gagal total: catat pemicunya, tetapkan tanggal baru, dan coba lagi.',
  ];
}

/** @param {ReturnType<typeof stopMerokok>|null} hasil @returns {string} */
export function formatStopMerokok(hasil) {
  if (!hasil) return '';
  return [
    '🚭 *Berhenti Merokok*', '',
    `◉ Rokok : ${hasil.rokokPerHari} batang/hari (harga 1 pak Rp${angka(hasil.hargaPak)})`,
    `◉ Hemat/hari : Rp${angka(hasil.perHari)}`, `◉ Hemat/bulan : Rp${angka(hasil.perBulan)}`,
    `◉ Hemat/tahun : Rp${angka(hasil.perTahun)}`, `◉ Hemat 10 tahun : Rp${angka(hasil.hemat10Tahun)}`,
    '', '*Manfaat kesehatan setelah berhenti (WHO):*',
    ...hasil.manfaatTimeline.map((m) => `◉ ${m.rentang} : ${m.manfaat}`),
    '', `_${hasil.catatan} ${DISCLAIMER_SEHAT}_`,
  ].join('\n');
}

/** @param {string[]|null} tips @returns {string} */
export function formatStopTips(tips) {
  if (!Array.isArray(tips) || tips.length === 0) return '';
  return [
    '🚭 *8 Tips Berhenti Merokok*', '',
    ...tips.map((t, i) => `◉ ${i + 1}. ${t}`),
    '', `_${DISCLAIMER_SEHAT}_`,
  ].join('\n');
}

// --- #379 log tekanan darah harian (in-memory per user) ---

/** @typedef {{ sistol: number, diastol: number, kategori: string, label: string, saran: string, waktu?: number, tanggal?: string, jumlahCatatan?: number }} TdCatatan */

/** Riwayat per user; data hilang saat bot restart (in-memory). */
/** @type {Map<string, TdCatatan[]>} */
const tdMap = new Map();

/** Kategori AHA (2017) beserta label dan saran. */
/** @type {Record<string, { label: string, saran: string }>} */
const TD_KATEGORI = {
  normal: { label: 'Normal', saran: 'Pertahankan: kurangi garam, aktif bergerak, tidur cukup, dan tetap pantau.' },
  elevated: { label: 'Meningkat (elevated)', saran: 'Ukur ulang 1-2 kali per hari; perbaiki pola makan, garam, dan olahraga.' },
  stage1: { label: 'Hipertensi stadium 1', saran: 'Catat konsisten 3-7 hari lalu periksakan ke puskesmas/dokter untuk evaluasi.' },
  stage2: { label: 'Hipertensi stadium 2', saran: 'Segera periksakan ke dokter; biasanya butuh pengobatan rutin.' },
  krisis: { label: 'Krisis hipertensi', saran: 'SEGERA ke RS/IGD. Bila disertai nyeri dada, sesak, penglihatan kabur, atau bicara pelo, jangan menunggu.' },
};

/**
 * Kategori AHA: krisis ≥180/120; stadium 2 ≥140 atau ≥90; stadium 1 ≥130 atau ≥80;
 * elevated 120-129 dengan diastol <80; normal di bawahnya.
 * @param {number} sistol @param {number} diastol @returns {'normal'|'elevated'|'stage1'|'stage2'|'krisis'}
 */
function kategoriTd(sistol, diastol) {
  if (sistol >= 180 || diastol >= 120) return 'krisis';
  if (sistol >= 140 || diastol >= 90) return 'stage2';
  if (sistol >= 130 || diastol >= 80) return 'stage1';
  if (sistol >= 120 && diastol < 80) return 'elevated';
  return 'normal';
}

/**
 * Catat satu pengukuran tekanan darah untuk user.
 * @param {unknown} userId @param {{ sistol?: unknown, diastol?: unknown, now?: number }} [p] sistol 70-250, diastol 40-150, sistol > diastol
 * @returns {TdCatatan}
 */
export function tdCatat(userId, { sistol, diastol, now = Date.now() } = {}) {
  const id = String(userId ?? '').trim();
  if (!id) throw new Error('User ID wajib diisi.');
  const sis = cekRentang(sistol, 'Sistol', 70, 250, { bulat: true });
  const dia = cekRentang(diastol, 'Diastol', 40, 150, { bulat: true });
  if (sis <= dia) throw new Error('Sistol harus lebih besar dari diastol (tekanan atas > tekanan bawah).');
  const waktu = Number(now);
  if (!Number.isFinite(waktu)) throw new Error('Waktu harus angka timestamp.');
  const kategori = kategoriTd(sis, dia); const info = TD_KATEGORI[kategori];
  const catatan = { sistol: sis, diastol: dia, kategori, label: info.label, saran: info.saran, waktu, tanggal: new Date(waktu).toISOString().slice(0, 10) };
  const list = tdMap.get(id) ?? [];
  list.push(catatan);
  tdMap.set(id, list);
  return { ...catatan, jumlahCatatan: list.length };
}

/**
 * Rata-rata seluruh catatan user beserta kategorinya.
 * @param {unknown} userId @returns {TdCatatan}
 */
export function tdRata(userId) {
  const list = tdMap.get(String(userId ?? '')) ?? [];
  if (list.length === 0) throw new Error('Belum ada catatan tekanan darah untuk user ini.');
  const sis = Math.round(list.reduce((t, c) => t + c.sistol, 0) / list.length);
  const dia = Math.round(list.reduce((t, c) => t + c.diastol, 0) / list.length);
  const kategori = kategoriTd(sis, dia); const info = TD_KATEGORI[kategori];
  return { jumlahCatatan: list.length, sistol: sis, diastol: dia, kategori, label: info.label, saran: info.saran };
}

/**
 * Riwayat catatan terbaru dulu.
 * @param {unknown} userId @param {unknown} [n] jumlah catatan 1-100 (default 7)
 * @returns {TdCatatan[]}
 */
export function tdRiwayat(userId, n = 7) {
  const list = tdMap.get(String(userId ?? '')) ?? [];
  if (list.length === 0) throw new Error('Belum ada catatan tekanan darah untuk user ini.');
  const jumlah = cekRentang(n, 'Jumlah riwayat', 1, 100, { bulat: true });
  return list.slice(-jumlah).reverse();
}

/** @param {TdCatatan|null} hasil @returns {string} */
export function formatTd(hasil) {
  if (!hasil) return '';
  const baris = [
    '🩺 *Tekanan Darah*', '',
    `◉ Nilai : ${hasil.sistol}/${hasil.diastol} mmHg`,
    `◉ Kategori : *${hasil.label}*`, `◉ Saran : ${hasil.saran}`,
  ];
  if (hasil.tanggal) baris.push(`◉ Tanggal : ${hasil.tanggal}`);
  if (hasil.jumlahCatatan != null) baris.push(`◉ Jumlah catatan : ${hasil.jumlahCatatan}`);
  baris.push('', `_${DISCLAIMER_SEHAT}_`);
  return baris.join('\n');
}

/** @param {TdCatatan[]|null} list @returns {string} */
export function formatTdRiwayat(list) {
  if (!Array.isArray(list) || list.length === 0) return 'Belum ada catatan tekanan darah.';
  return [
    '📋 *Riwayat Tekanan Darah*', '',
    ...list.map((c) => `◉ ${c.tanggal} : ${c.sistol}/${c.diastol} mmHg — ${c.label}`),
    '', '_Ukur duduk tenang 5 menit, kaki datar, manset sejajar jantung._', `_${DISCLAIMER_SEHAT}_`,
  ].join('\n');
}

// --- #380 sanitasi & cuci tangan ---

/** @typedef {{ topik: string, poin: string[] }} InfoSanitasi */

/**
 * Teknik cuci tangan 7 langkah (WHO/Kemenkes) + daftar kapan wajib.
 * @returns {{ sumber: string, langkah: string[], durasi: string, kapan: string[] }}
 */
export function cuciTanganLangkah() {
  return {
    sumber: 'Cuci tangan 7 langkah (WHO/Kemenkes)',
    langkah: [
      '1. Basahi tangan dengan air mengalir dan beri sabun secukupnya.', '2. Gosok telapak tangan saling menempel.',
      '3. Gosok punggung tangan dan sela-sela jari.', '4. Gosok sela jari dengan posisi jari saling mengunci.',
      '5. Gosok punggung jari dan buku-buku jari dengan jari terlipat.', '6. Gosok ibu jari dengan gerakan memutar sambil digenggam.',
      '7. Gosok ujung jari dan kuku dengan putaran di telapak tangan.',
    ],
    durasi: 'Seluruh proses minimal 20 detik, lalu bilas dengan air mengalir dan keringkan.',
    kapan: [
      'Sebelum makan dan menyiapkan makanan', 'Sebelum dan sesudah menangani bayi, luka, atau obat',
      'Setelah dari toilet atau membersihkan anak', 'Setelah membuang sampah atau memegang uang',
      'Setelah bersin, batuk, atau mengusap hidung', 'Setelah pulang dari luar rumah atau memegang hewan',
    ],
  };
}

/** Bank topik sanitasi (edukasi umum PBD/SPTB). */
/** @type {InfoSanitasi[]} */
export const BANK_SANITASI = [
  { topik: 'air bersih', poin: ['Air minum harus dimasak/dihidupkan atau dari sumber aman terlindungi', 'Simpan air matang dalam wadah tertutup dan tuang dengan sendok bersih', 'Jangan mandi atau mencuci bahan makanan langsung di sumber air yang sama bila airnya kurang', 'Bila air keruh, saring lalu masak sampai mendidih ±1 menit'] },
  { topik: 'jamban', poin: ['Buang air besar selalu di jamban, bukan di sungai, ladang, atau halaman', 'Jaga jamban bersih: lantai kering, lubang tertutup, serangga tidak masuk', 'Cuci tangan selalu setelah BAB — pemutus rantai utama penyakit', 'Jamban keluarga menurunkan risiko diare dan cacingan seluruh rumah'] },
  { topik: 'sampah', poin: ['Pisahkan sampah basah, kering, dan benda tajam', 'Tutup tempat sampah dan buang rutin, jangan ditumpuk berhari-hari', 'Sampah basah jangan dibakar terbuka; kelola jadi kompos bila mungkin', 'Genangan dan tumpukan sampah memelihara nyamuk dan lalat pembawa penyakit'] },
  { topik: 'stunting', poin: ['Sanitasi buruk dan infeksi berulang (diare, cacingan) ikut menyebabkan stunting selain gizi', 'Anak yang sering diare kehilangan nafsu makan dan zat gizi — pencegahan diare bagian dari pencegahan stunting', 'Cuci tangan sebelum makan dan jamban sehat menurunkan frekuensi diare balita', 'Timbang dan ukur anak rutin di posyandu agar gangguan cepat terlihat'] },
  { topik: 'diare pencegahan', poin: ['Pencegahan utama: cuci tangan, air matang, makanan matang, dan jamban sehat', 'Bila diare, cegah dehidrasi dengan oralit dan zinc sesuai anjuran tenaga kesehatan', 'Jangan sembarangan obat antidiare pada anak; ke puskesmas bila ada darah, demam, atau muntah terus', 'Lingkungan kering-bersih memutus penularan lewat lalat dan lantai'] },
  { topik: 'sabun vs hand sanitizer', poin: ['Sabun + air adalah pilihan utama; efektif untuk kotoran, lemak, dan banyak kuman', 'Hand sanitizer alkohol ≥60% hanya cadangan bila tangan tidak terlihat kotor', 'Sanitizer kurang efektif pada tangan berminyak/berlumpur dan beberapa kuman (mis. norovirus)', 'Setelah dari toilet, memasak, atau memegang bayi — pilih sabun'] },
  { topik: 'makanan bersih', poin: ['Cuci bahan makanan dan masak sampai matang, terutama ikan, ayam, dan telur', 'Pisahkan talenan dan pisau untuk bahan mentah dan matang', 'Simpan sisa makanan tertutup; panaskan kembali sampai mendidih', 'Hindari makanan terbuka yang terlalat, terutama saat perjalanan'] },
  { topik: 'tinja', poin: ['Tinja mengandung miliaran kuman; sedikit saja bisa menulari lewat tangan, lalat, dan air', 'Jamban harus tertutup dan jauh dari sumber air minum', 'Popok bekas dan tinja hewan dikelola sebagai sampah, bukan disebar', 'Cuci tangan dengan sabun setelah kontak apa pun dengan tinja, termasuk kebun'] },
];

/** @type {Record<string, string>} Pintasan kata kunci → nama topik di bank. */
const SANITASI_ALIAS = {
  air: 'air bersih', airminum: 'air bersih', bab: 'jamban', toilet: 'jamban', wc: 'jamban',
  sptb: 'stunting', cacing: 'stunting', diare: 'diare pencegahan', mencret: 'diare pencegahan', oralit: 'diare pencegahan',
  sabun: 'sabun vs hand sanitizer', sanitizer: 'sabun vs hand sanitizer', handsanitizer: 'sabun vs hand sanitizer',
  masak: 'makanan bersih', makanan: 'makanan bersih', popok: 'tinja', kebun: 'tinja',
};

/**
 * Info sanitasi per topik.
 * @param {unknown} topik @returns {InfoSanitasi}
 */
export function sanitasiInfo(topik) {
  const item = cariAlias(BANK_SANITASI, (t) => t.topik, SANITASI_ALIAS, topik);
  if (!item) {
    throw new Error(`Topik sanitasi "${String(topik ?? '')}" tidak ada di bank. Pilihan: ${BANK_SANITASI.map((t) => t.topik).join(', ')}.`);
  }
  return item;
}

/** @param {ReturnType<typeof cuciTanganLangkah>|null} ct @returns {string} */
export function formatCuciTangan(ct) {
  if (!ct) return '';
  return [
    `🧼 *${ct.sumber}*`, '',
    ...ct.langkah.map((l) => `◉ ${l}`),
    `◉ ${ct.durasi}`,
    '', '*Kapan wajib cuci tangan:*',
    ...ct.kapan.map((k) => `◉ ${k}`),
    '', `_${DISCLAIMER_SEHAT}_`,
  ].join('\n');
}

/** @param {InfoSanitasi|null} info @returns {string} */
export function formatSanitasi(info) {
  if (!info) return '';
  return [
    `🧹 *Sanitasi: ${info.topik}*`, '',
    ...info.poin.map((p) => `◉ ${p}`),
    '', `_${DISCLAIMER_SEHAT}_`,
  ].join('\n');
}
