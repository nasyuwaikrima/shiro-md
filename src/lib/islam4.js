// Fitur islam & keluarga (16 fitur, tanpa jaringan): panduan pernikahan,
// doa & adab keluarga sakinah, tarbiyah anak, checklist Ramadan keluarga
// persisten, tracker murajaah hafalan persisten, kuis tebak surat, aqiqah &
// tasmiyah, checklist walimah, dzikir manasik haji/umrah, sedekah jariyah,
// salat jamak & qashar, doa musafir, adat pernikahan daerah, pencatat
// sumbangan/tali kasih persisten, makna prosesi adat, dan template sambutan
// ketua panitia. Konten fiqh memakai panduan umum yang diterima luas (Kemenag
// & fatwa besar) dan bukan fatwa — kepastian hukum tetap ke ustadz resmi.
// Dipakai command .nikahpanduan .sakinah .tarbiyah .ramadan .hafalan
// .tebaksurat .aqiqah .walimah .manasik .sedekahjariyah .jamakqashar
// .doamusafir .adatnikah .talikasih .prosesi .sambutan.

import path from 'node:path';
import { DATA_DIR } from '../paths.js';
import { JsonStore } from '../infrastructure/storage/json-store.js';

const WIB_MS = 7 * 3_600_000;
const DAY_MS = 86_400_000;

/** File data papan checklist Ramadan keluarga. */
export const RAMADAN_DB = path.join(DATA_DIR, 'ramadan.json');
/** File data tracker murajaah hafalan Al-Qur'an. */
export const HAFALAN_DB = path.join(DATA_DIR, 'hafalan.json');
/** File data pencatat sumbangan/tali kasih acara. */
export const TALIKASIH_DB = path.join(DATA_DIR, 'talikasih.json');

/** Batas target murajaah yang tersimpan per pengguna. */
export const HAFALAN_TARGET_MAX = 30;
/** Batas entri tali kasih per chat. */
export const TALIKASIH_MAX = 500;
/** Nominal tali kasih maksimum satu entri. */
export const TALIKASIH_NOMINAL_MAX = 10_000_000_000;
/** TTL sesi kuis tebak surat (10 menit). */
export const TEBAKSURAT_SESSION_TTL = 10 * 60_000;
/** Jumlah soal satu ronde kuis tebak surat. */
export const TEBAKSURAT_RONDE = 10;
/** Rentang hari papan Ramadan. */
export const RAMADAN_HARI_MIN = 1, RAMADAN_HARI_MAX = 30;

export const DISCLAIMER_USTADZ = '_Untuk kepastian hukum, konsultasikan dengan ustadz/lembaga resmi._';
export const DISCLAIMER_ADAT = '_Adat beragam antar suku — tanyakan tetua adat setempat._';

const NAMA_BULAN = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli',
  'Agustus', 'September', 'Oktober', 'November', 'Desember',
];

const angka = (nilai) => Number(nilai).toLocaleString('id-ID', { maximumFractionDigits: 2 });
const rupiah = (nilai) => `Rp ${Math.round(nilai).toLocaleString('id-ID')}`;

/** Salin dalam (JSON) supaya pemanggil tidak memegang referensi db. */
function salin(x) { return JSON.parse(JSON.stringify(x)); }

/** @param {unknown} teks */
function norm(teks) {
  return String(teks ?? '').toLowerCase().replace(/[^a-z0-9]+/g, '').trim();
}

/** @param {unknown} userId @returns {string} */
function cekUserId(userId) {
  const id = String(userId ?? '').trim();
  if (!id) throw new Error('User ID wajib diisi.');
  return id;
}

/** @param {unknown} chatId @returns {string} */
function cekChatId(chatId) {
  const id = String(chatId ?? '').trim();
  if (!id) throw new Error('Chat ID wajib diisi.');
  return id;
}

/** Tanggal WIB (UTC+7) hari ini dalam format YYYY-MM-DD. @param {number} [now] @returns {string} */
function wibTanggal(now = Date.now()) {
  return new Date(Number(now) + WIB_MS).toISOString().slice(0, 10);
}

/** Validasi tanggal 'YYYY-MM-DD' — harus tanggal kalender sungguhan. @param {unknown} iso @param {string} nama @returns {string} */
function tanggalValidIso(iso, nama) {
  const s = String(iso ?? '').trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) throw new Error(`${nama} harus format YYYY-MM-DD, contoh 2026-05-10.`);
  const t = Date.parse(`${s}T00:00:00Z`);
  if (!Number.isFinite(t) || new Date(t).toISOString().slice(0, 10) !== s) throw new Error(`${nama} tidak valid: ${s} bukan tanggal nyata.`);
  return s;
}

/** @param {string} iso @returns {string} tanggal berformat "10 Mei 2026" */
function tanggalIndo(iso) {
  const [t, b, h] = String(iso).split('-').map(Number);
  if (!t || !b || !h || b < 1 || b > 12) return String(iso);
  return `${h} ${NAMA_BULAN[b - 1]} ${t}`;
}

/** @param {string} iso @param {number} delta @returns {string} tanggal digeser n hari */
function geserHari(iso, delta) {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + delta);
  return d.toISOString().slice(0, 10);
}

/** Panjang rantai tanggal berturut-turut yang berakhir di tanggal terakhir. @param {string[]} tanggal @returns {number} */
function hitungStreak(tanggal) {
  const s = [...tanggal].sort();
  if (s.length === 0) return 0;
  let streak = 1;
  for (let i = s.length - 1; i > 0; i--) {
    if (s[i - 1] === geserHari(s[i], -1)) streak++;
    else break;
  }
  return streak;
}

/** Cari entri bank via kunci ternormalisasi + alias; error Indonesia + daftar pilihan. @param {unknown} nilai @param {string} nama @param {Record<string, any>} bank @param {Record<string, string>} alias @param {string} daftarPilihan @returns {{ kunci: string, data: any }} */
function cariBank(nilai, nama, bank, alias, daftarPilihan) {
  const kunci = norm(nilai);
  const terpetakan = alias[kunci] ?? kunci;
  if (!kunci || !bank[terpetakan]) {
    throw new Error(`"${String(nilai ?? '')}" tidak ada di bank ${nama}. Pilihan: ${daftarPilihan}.`);
  }
  return { kunci: terpetakan, data: bank[terpetakan] };
}

/** State sesi aktif untuk chat (null bila tidak ada / kedaluwarsa). @template {{ expiresAt: number }} T @param {Map<string, T>} map @param {string} chatId @param {number} [now] @returns {T|null} */
function ambilSesi(map, chatId, now = Date.now()) {
  const state = map.get(chatId);
  if (!state) return null;
  if (now >= state.expiresAt) {
    map.delete(chatId);
    return null;
  }
  return state;
}

/** Acak Fisher-Yates dengan rand terinjeksi. @template T @param {T[]} list @param {() => number} rand @returns {T[]} */
function acakList(list, rand) {
  const salinan = [...list];
  for (let i = salinan.length - 1; i > 0; i--) {
    const j = Math.min(i, Math.floor(rand() * (i + 1)));
    [salinan[i], salinan[j]] = [salinan[j], salinan[i]];
  }
  return salinan;
}

// --- #577 panduan pernikahan dalam Islam ---

/** @type {Record<string, any>} Bank langkah, syarat wajib, dan sunnah tiap tahap pernikahan (panduan umum Kemenag). */
const BANK_PENIKAHAN = {
  meminang: {
    label: 'Meminang (melamar)',
    langkah: [
      'Riset dulu: kenali calon & keluarganya, tanyakan agama, karakter, dan kesiapan menikah.',
      'Sampaikan keinginan ke orang tua/wali agar dipersilakan — pinangan lewat keluarga lebih terjaga adabnya.',
      'Buat janji khusyuk (salat istikharah) sebelum dan sesudah melamar.',
      'Datang bersama rombongan keluarga, sampaikan maksud dengan santun, dan serahkan pembicaraan mahar/tp pinji kepada wali.',
      'Bila diterima: sepakati garis besar (waktu akad, mahar, walimah); bila ditunda, terima dengan ikhlas.',
    ],
    syaratWajib: [
      'Calon mempelai muslim/muslimah, baligh, dan berakal.',
      'Bukan mahram satu sama lain.',
      'Wanita tidak sedang dipinang orang lain dan tidak dalam masa iddah.',
      'Pinangan disampaikan dengan jelas (lisan), bukan isyarat samar.',
    ],
    sunnah: [
      'Salat istikharah 2 rakaat sebelum melamar.',
      'Melamar lewat perantara yang dipercaya.',
      'Membawa buah tangan sederhana saat datang ke rumah keluarga.',
    ],
  },
  akad: {
    label: 'Akad nikah',
    langkah: [
      'Siapkan dokumen: KTP, KK, akta lahir, dan pengantar dari KUA untuk warga Indonesia.',
      'Sepakati besaran mahar dan siapa yang menanggungnya, ditulis jelas di buku nikah.',
      'Tentukan wali nikah dari pihak wanita (bapak, lalu ke atas/keluarga sesuai urutan wali).',
      'Gelar akad dengan ijab qabul di hadapan dua saksi laki-laki muslim yang adil.',
      'Catat akad di KUA/Kantor Kementerian Agama agar sah secara negara.',
    ],
    syaratWajib: [
      'Rukun: calon suami, calon istri, wali, dua saksi, ijab qabul.',
      'Mahar yang jelas jenis dan nilainya.',
      'Tidak ada cacat yang menghalangi (mis. masih bersuami/istri, terikat ihram haji/umrah, iddah belum selesai).',
      'Akad diucapkan tanpa syarat yang bertentangan dengan syariat.',
    ],
    sunnah: [
      'Menyampaikan khutbah nikah (khutbah al-hajah).',
      'Membaca selawat dan doa setelah akad, lalu bersalaman mengantarkan tali kasih.',
      'Akad digelar sederhana dan terbuka bagi tetangga.',
    ],
  },
  pasca: {
    label: 'Pasca nikah (membangun sakinah)',
    langkah: [
      'Adakan walimah (undangan) agar pernikahan diumumkan — disunahkan walau sederhana.',
      'Tunaikan hak dan kewajiban pasangan: nafkah, tempat tinggal yang layak, dan kemaslahatan bersama.',
      'Bangun komunikasi: sepakati pembagian peran rumah dan keuangan sejak awal.',
      'Jaga rahasia rumah tangga dan selesaikan konflik dengan maaf, bukan menyalahkan.',
      'Rencanakan keluarga sesuai kesepakatan dan konsultasi kesehatan reproduksi bila perlu.',
    ],
    syaratWajib: [
      'Nafkah sesuai kemampuan suami (makan, pakaian, tempat tinggal).',
      'Menghormati hak pasangan: tidak mengeksploitasi dan tidak menyakiti.',
      "Memperlakukan istri dengan ma'ruf (santun dan adil).",
    ],
    sunnah: [
      'Berangkat umrah/haji bersama bila mampu.',
      'Mulai hari pertama dengan menyebut nama Allah dan doa.',
      'Rutin salat berjamaah dan kegiatan kebaikan bersama keluarga.',
    ],
  },
};
const DAFTAR_PENIKAHAN = Object.values(BANK_PENIKAHAN).map((p) => p.label.split(' (')[0].toLowerCase()).join(', ');

/** Panduan pernikahan per tahap: meminang, akad, atau pasca; ditampilkan semua bila tahap tidak diisi. @param {unknown} [tahap] 'meminang' | 'akad' | 'pasca'
 * @returns {{ tahap: string|null, label: string, langkah: string[], syaratWajib: string[], sunnah: string[], semua: boolean, teks: string }} */
export function pernikahanPanduan(tahap) {
  if (tahap == null || String(tahap).trim() === '') {
    const teks = [
      '💍 *Panduan Pernikahan dalam Islam*', '',
      '◉ 1. *Meminang* — riset & lamaran lewat keluarga.',
      '◉ 2. *Akad* — rukun nikah + pencatatan KUA.',
      '◉ 3. *Pasca nikah* — walimah & hak-hak pasangan.', '',
      '_Sebut satu tahap untuk detail langkah, syarat wajib, dan sunnah._',
    ].join('\n');
    return { tahap: null, label: 'Ringkasan 3 tahap', langkah: [], syaratWajib: [], sunnah: [], semua: true, teks };
  }
  const { kunci, data } = cariBank(tahap, 'tahap pernikahan', BANK_PENIKAHAN, { lamar: 'meminang', melamar: 'meminang', menikah: 'akad', nikah: 'akad', sakinah: 'pasca', setelahnikah: 'pasca' }, DAFTAR_PENIKAHAN);
  const teks = [
    `💍 *Panduan Nikah — ${data.label}*`, '',
    '*Langkah:*',
    ...data.langkah.map((s, i) => `◉ ${i + 1}. ${s}`),
    '*Syarat wajib:*',
    ...data.syaratWajib.map((s) => `◉ ${s}`),
    '*Sunnah:*',
    ...data.sunnah.map((s) => `◉ ${s}`),
    '', `_${DISCLAIMER_USTADZ.slice(1, -1)}._`,
  ].join('\n');
  return {
    tahap: kunci, label: data.label, langkah: [...data.langkah], syaratWajib: [...data.syaratWajib],
    sunnah: [...data.sunnah], semua: false, teks,
  };
}

// --- #578 doa & adab keluarga sakinah ---

/** @type {Record<string, any>} Bank doa harian keluarga (teks Arab latin + arti) dan adab terkait. */
const BANK_SAKINAH = {
  pagi: {
    label: 'Pagi hari',
    doa: {
      latin: 'Allahumma bika ashbahna wa bika amsayna wa bika nahya wa bika namutu wa ilaikal maṣir',
      arti: 'Ya Allah, dengan pertolongan-Mu kami memasuki waktu pagi dan petang, dengan-Mu kami hidup dan mati, dan kepada-Mu tempat kembali.',
    },
    adab: [
      'Bangun sebelum subuh, bangunkan pasangan & anak dengan lembut.',
      'Salat subuh berjamaah, lalu dzikir pagi bersama di ruang keluarga.',
      'Niatkan hari untuk kebaikan keluarga, bukan hanya urusan dunia.',
    ],
  },
  makan: {
    label: 'Makan bersama',
    doa: {
      latin: 'Bismillahi wa ‘ala barakatillah',
      arti: 'Dengan nama Allah dan dengan berkah Allah (aku mulai makan).',
    },
    adab: [
      'Duduk saat makan, gunakan tangan kanan, dan mulai dari yang paling dekat.',
      'Jangan mengkritik makanan; bila suka, pujilah seperti sunnah Nabi.',
      'Kumpulkan seluruh keluarga di satu meja sekurang-kurangnya sekali sehari.',
    ],
  },
  tidur: {
    label: 'Sebelum tidur',
    doa: {
      latin: 'Bismika Allahumma amutu wa ahya',
      arti: 'Dengan nama-Mu, ya Allah, aku mati (tidur) dan aku hidup (bangun).',
    },
    adab: [
      'Matikan layar HP, salat witir, dan baca tiga surat muawwidzat lalu diusapkan ke tubuh.',
      'Sampaikan maaf satu sama lain sebelum tidur — jangan bawa amarah ke tidur.',
      'Tidur di waktu yang sama tiap malam; anak mengikuti irama orang tuanya.',
    ],
  },
  masuk_rumah: {
    label: 'Masuk rumah',
    doa: {
      latin: 'Bismillahi walajna wa bismillahi kharajna wa ‘ala rabbina tawakkalna',
      arti: 'Dengan nama Allah kami masuk dan dengan nama Allah kami keluar, dan kepada Tuhan kami bertawakal.',
    },
    adab: [
      'Ucapkan salam keras saat masuk walau rumah kosong — salam untuk keluarga & malaikat.',
      'Senyum dulu sebelum menanggapi urusan rumah yang berantakan.',
      'Beri salam & kabar ke pasangan bila pulang lebih malam dari biasanya.',
    ],
  },
};
const DAFTAR_SAKINAH = Object.values(BANK_SAKINAH).map((s) => s.label.toLowerCase()).join(', ');

/** Doa & adab keluarga sakinah untuk satu momen harian; tampil semua bila topik tidak diisi. @param {unknown} [topik] 'pagi' | 'makan' | 'tidur' | 'masuk_rumah'
 * @returns {{ topik: string|null, label: string, doa: { latin: string, arti: string } | null, adab: string[], semua: boolean, teks: string }} */
export function sakinahPanduan(topik) {
  if (topik == null || String(topik).trim() === '') {
    const teks = [
      '🏡 *Doa & Adab Keluarga Sakinah* (ringkasan 4 momen)', '',
      ...Object.values(BANK_SAKINAH).map((s) => `◉ ${s.label} : "${s.doa.latin}"`),
      '', '_Sebut topik untuk doa lengkap + arti + adab terkait._',
    ].join('\n');
    return { topik: null, label: 'Ringkasan 4 momen', doa: null, adab: [], semua: true, teks };
  }
  const { kunci, data } = cariBank(topik, 'topik sakinah', BANK_SAKINAH, { bangun: 'pagi', subuh: 'pagi', sarapan: 'makan', makanmalam: 'makan', bobo: 'tidur', tidurmalam: 'tidur', pulang: 'masuk_rumah', rumah: 'masuk_rumah', masukrumah: 'masuk_rumah' }, DAFTAR_SAKINAH);
  const teks = [
    `🏡 *${data.label}*`, '',
    `◉ Doa : "${data.doa.latin}"`,
    `◉ Arti : ${data.doa.arti}`, '',
    '*Adab terkait:*',
    ...data.adab.map((a) => `◉ ${a}`),
  ].join('\n');
  return { topik: kunci, label: data.label, doa: { ...data.doa }, adab: [...data.adab], semua: false, teks };
}

// --- #579 panduan mendidik anak dalam islam (tarbiyah) ---

/** @type {Record<string, any>} Bank tarbiyah per kelompok usia: prinsip, aktivitas ibadah ringan, teladan orang tua. */
const BANK_TARBIYAH = {
  '0-3': {
    label: '0-3 tahun (fondasi kasih sayang)',
    prinsip: [
      'Kasih sayang & rasa aman adalah media tarbiyah pertama — anak belajar dari bagaimana ia diperlakukan.',
      'Kencangkan ikatan dengan disayang, dijemur, diajak bicara — bukan dengan layar.',
      'Kenalkan Allah lewat bahasa kasih: "Anak mama, Allah sayang kamu."',
    ],
    aktivitas: [
      'Teman-temani salat sambil digendong atau duduk di sajadah mini.',
      'Biasakan meniru kalimat "bismillah" sebelum makan & "alhamdulillah" sesudah.',
      'Dengarkan murotal / nyanyian tauhid saat bermain.',
    ],
    teladan: [
      'Hindari bertengkar keras di depan bayi — amarah ditangkap walaupun belum paham bahasa.',
      'Cepat-tunaikan janji kecil (memberi mainan) agar anak percaya orang dewasa.',
    ],
  },
  '4-6': {
    label: '4-6 tahun (masa tanya-tanya)',
    prinsip: [
      'Jawab pertanyaan tentang Allah dengan jujur & sederhana; tidak perlu takut tak tahu.',
      'Disiplin lewat rutinitas, bukan teriakan: waktu main, waktu salat, waktu tidur.',
      'Pujikan perbuatan baik secara spesifik ("tadi bagus banget sudah berbagi").',
    ],
    aktivitas: [
      'Ajak salat berjamaah maghrib — cukup meniru gerakan, tanpa paksa.',
      'Hafalkan doa harian satu per satu dengan lagu.',
      'Ceritakan kisah Nabi sebelum tidur, satu kisah satu malam.',
    ],
    teladan: [
      'Salat di hadapan anak, bukan menyuruh anak salat sambil orang tua rebahan.',
      'Bicara santun ke pasangan — anak meniru nada bicara orang tuanya.',
    ],
  },
  '7-9': {
    label: '7-9 tahun (masa latihan tanggung jawab)',
    prinsip: [
      'Mulai latih salat 5 waktu dengan pendampingan, bukan hukuman.',
      'Berikan tanggung jawab rumah sesuai usia (membereskan tempat tidur, membuang sampah).',
      'Latih kejujuran: hargai cerita jujur meski isinya salah, sebelum memberi teguran.',
    ],
    aktivitas: [
      'Target hafalan pendek: Al-Fatihah, surat-surat pendek, doa harian.',
      'Sedekah rutin dari uang jajan — siapkan celengan sedekah di rumah.',
      'Ajak ikut kegiatan masjid / TPQ sesuai minatnya.',
    ],
    teladan: [
      'Tunjukkan cara salat dulu, jangan hanya menyuruh — praktek bersama 2 minggu pertama.',
      "Baca Al-Qur'an di waktu yang sama setiap hari agar jadi irama keluarga.",
    ],
  },
  '10-12': {
    label: '10-12 tahun (masa prapubertas)',
    prinsip: [
      'Mulai ajak diskusi "kenapa", bukan hanya "apa" — akalnya sedang dibangun.',
      'Jaga rasa hormat: tidak menampar/menghina di depan orang lain, koreksi empat mata.',
      'Kenalkan batasan aurat & adab pergaulan awal lewat percakapan, bukan ceramah panjang.',
    ],
    aktivitas: [
      'Puasa sunnah Senin-Kamis latihan bersama (mulai setengah hari).',
      'Hafalan surat panjang sedikit demi sedikit, dipuji progresnya.',
      'Kerjakan proyek kebaikan bersama: infak, membereskan masjid, qurban kecil.',
    ],
    teladan: [
      'Minta maaf ke anak bila orang tua keliru — menanam keadilan, bukan menurunkan wibawa.',
      'Rutin "curhat 10 menit" tiap pekan tanpa HP, dengarkan tanpa langsung menasihati.',
    ],
  },
  remaja: {
    label: 'Remaja (masa teman sebaya)',
    prinsip: [
      'Pindah peran dari pengawas menjadi mentor: tanya rencananya dulu, baru sampaikan nilai.',
      'Pertahankan ikatan meski ia makin mandiri — kehadiran lebih penting daripada kontrol.',
      'Percayai bertahap; disiplin dijalankan dengan kesepakatan, bukan uluran tangan mendadak.',
    ],
    aktivitas: [
      'Ajak salat subuh di masjid / kajian pemuda bila ia nyaman.',
      'Diskusi isu aktual (medsos, pergaulan, cita-cita) dipandu nilai Islam.',
      'Sedekah / kerja sosial rutin bersama teman-temannya.',
    ],
    teladan: [
      'Jaga reputasi di depan teman-temannya: tidak membuka aib & tidak mempermalukan.',
      'Tunjukkan orang tua masih salat berjamaah & belajar — remaja mengikuti yang hidup, bukan yang disuruh.',
    ],
  },
};
const DAFTAR_TARBiyah = Object.values(BANK_TARBIYAH).map((t) => t.label.split(' (')[0]).join(', ');

/** Panduan tarbiyah anak sesuai kelompok usia: prinsip, aktivitas ibadah ringan, dan teladan orang tua. @param {unknown} usia '0-3' | '4-6' | '7-9' | '10-12' | 'remaja'
 * @returns {{ usia: string, label: string, prinsip: string[], aktivitas: string[], teladan: string[], teks: string }} */
export function tarbiyahPanduan(usia) {
  // Kunci bank memuat tanda hubung, norm() menghapusnya — sediakan alias bentuk ternormalisasi.
  const { kunci, data } = cariBank(usia, 'kelompok usia', BANK_TARBIYAH, { '03': '0-3', '46': '4-6', '79': '7-9', '1012': '10-12', bayi: '0-3', balita: '0-3', tk: '4-6', sdkecil: '7-9', sd: '10-12', remaja: 'remaja', sma: 'remaja' }, DAFTAR_TARBiyah);
  const teks = [
    `🌱 *Tarbiyah Anak — ${data.label}*`, '',
    '*Prinsip:*',
    ...data.prinsip.map((p) => `◉ ${p}`),
    '*Aktivitas ibadah ringan:*',
    ...data.aktivitas.map((a) => `◉ ${a}`),
    '*Teladan orang tua:*',
    ...data.teladan.map((t) => `◉ ${t}`),
  ].join('\n');
  return { usia: kunci, label: data.label, prinsip: [...data.prinsip], aktivitas: [...data.aktivitas], teladan: [...data.teladan], teks };
}

// --- #580 checklist ibadah Ramadan keluarga (persisten per chatId, ramadan.json) ---

const ramadanStore = new JsonStore({ file: RAMADAN_DB });
const ramadanDb = ramadanStore.load();
const simpanRamadan = () => ramadanStore.write(ramadanDb);

/** Item ibadah harian papan Ramadan. @type {string[]} */
export const ITEM_RAMADAN = ['sahur', 'tarawih', 'tilawah', 'sedekah', 'kajian'];

const LABEL_ITEM_RAMADAN = {
  sahur: 'Sahur & imsak', tarawih: 'Salat tarawih', tilawah: "Tilawah Al-Qur'an",
  sedekah: 'Sedekah harian', kajian: 'Kajian / tadarus keluarga',
};

/** @typedef {{ targetHari: number, mulai: string, cek: Record<string, string[]> }} PapanRamadan */

/** @param {unknown} item @returns {string} */
function resolveItemRamadan(item) {
  const k = norm(item);
  const ditemukan = ITEM_RAMADAN.find((i) => i === k || norm(LABEL_ITEM_RAMADAN[i]).includes(k) && k.length >= 3);
  if (!ditemukan) {
    throw new Error(`Item "${String(item ?? '')}" tidak dikenal. Pilihan: ${ITEM_RAMADAN.join(', ')}.`);
  }
  return ditemukan;
}

/** @param {PapanRamadan} papan @param {string} tanggal @returns {{ hariKe: number, tanggal: string }} */
function hariKeRamadan(papan, tanggal) {
  const hariKe = Math.floor((Date.parse(`${tanggal}T00:00:00Z`) - Date.parse(`${papan.mulai}T00:00:00Z`)) / DAY_MS) + 1;
  return { hariKe, tanggal };
}

/** @param {unknown} chatId @returns {PapanRamadan} */
function ambilPapan(chatId) {
  const papan = ramadanDb[cekChatId(chatId)];
  if (!papan) throw new Error('Belum ada papan Ramadan untuk chat ini. Buat dulu dengan target hari.');
  return papan;
}

/** Buat papan ceklist ibadah Ramadan keluarga untuk chat (satu papan aktif per chat). @param {unknown} chatId @param {unknown} [targetHari] 1-30 hari (default 30) @param {{ now?: number }} [opts]
 * @returns {{ chatId: string, targetHari: number, mulai: string, akhir: string, item: string[], teks: string }} */
export function ramadanSet(chatId, targetHari = 30, { now = Date.now() } = {}) {
  const id = cekChatId(chatId);
  if (ramadanDb[id]) {
    throw new Error(`Papan Ramadan sudah ada (mulai ${tanggalIndo(ramadanDb[id].mulai)}, ${ramadanDb[id].targetHari} hari). Hapus dulu bila ingin mulai ulang.`);
  }
  let hari = Number(targetHari);
  if (!Number.isFinite(hari) || hari < RAMADAN_HARI_MIN || hari > RAMADAN_HARI_MAX || !Number.isInteger(hari)) {
    throw new Error(`Target hari harus angka ${RAMADAN_HARI_MIN}-${RAMADAN_HARI_MAX}.`);
  }
  const mulai = wibTanggal(now);
  /** @type {PapanRamadan} */
  const papan = { targetHari: hari, mulai, cek: {} };
  ramadanDb[id] = papan;
  simpanRamadan();
  const akhir = geserHari(mulai, hari - 1);
  const teks = [
    '🌙 *Papan Ibadah Ramadan Keluarga*', '',
    `◉ Mulai : ${tanggalIndo(mulai)} — ${hari} hari (sampai ${tanggalIndo(akhir)})`,
    `◉ Item ceklist : ${ITEM_RAMADAN.map((i) => LABEL_ITEM_RAMADAN[i]).join(', ')}`,
    `◉ Cara pakai : cekin tiap ibadah, lihat progres kapan saja, hapus bila selesai.`, '',
    '_Papan bebas dipakai kapan saja — bukan hanya Ramadan; fokusnya rutinitas ibadah keluarga._',
  ].join('\n');
  return { chatId: id, targetHari: hari, mulai, akhir, item: [...ITEM_RAMADAN], teks };
}

/** Cekin satu item ibadah pada tanggal tertentu (default hari ini WIB); maks 1× per item per tanggal. @param {unknown} chatId @param {unknown} item @param {unknown} [tanggal] YYYY-MM-DD (default hari ini WIB) @param {{ now?: number }} [opts]
 * @returns {{ tanggal: string, item: string, label: string, hariKe: number, totalCek: number, teks: string }} */
export function ramadanCekin(chatId, item, tanggal, { now = Date.now() } = {}) {
  const id = cekChatId(chatId);
  const papan = ambilPapan(id);
  const kunciItem = resolveItemRamadan(item);
  const hariIni = wibTanggal(now);
  const t = tanggal == null ? hariIni : tanggalValidIso(tanggal, 'Tanggal');
  const akhir = geserHari(papan.mulai, papan.targetHari - 1);
  if (t < papan.mulai) throw new Error(`Tanggal cekin tidak boleh sebelum papan dibuat (${tanggalIndo(papan.mulai)}).`);
  if (t > akhir) throw new Error(`Tanggal di luar papan (maksimal ${tanggalIndo(akhir)}).`);
  if (t > hariIni) throw new Error('Tidak bisa cekin untuk tanggal yang belum datang.');
  const daftar = papan.cek[t] ?? [];
  if (daftar.includes(kunciItem)) {
    throw new Error(`*${LABEL_ITEM_RAMADAN[kunciItem]}* sudah dicek untuk ${tanggalIndo(t)} — satu item cukup 1× per hari.`);
  }
  daftar.push(kunciItem);
  daftar.sort();
  papan.cek[t] = daftar;
  simpanRamadan();
  const totalCek = Object.values(papan.cek).reduce((sum, arr) => sum + arr.length, 0);
  const { hariKe } = hariKeRamadan(papan, t);
  const teks = [
    `✅ *Cekin Ramadan — ${LABEL_ITEM_RAMADAN[kunciItem]}*`,
    `◉ Tanggal : ${tanggalIndo(t)} (hari ke-${angka(hariKe)}/${papan.targetHari})`,
    `◉ Item hari itu : ${daftar.map((i) => LABEL_ITEM_RAMADAN[i]).join(', ')}`,
    `◉ Total ceklis papan : ${angka(totalCek)} dari ${angka(papan.targetHari * ITEM_RAMADAN.length)} kotak`,
  ].join('\n');
  return { tanggal: t, item: kunciItem, label: LABEL_ITEM_RAMADAN[kunciItem], hariKe, totalCek, teks };
}

/** Progress papan Ramadan: per item & per hari. @param {unknown} chatId @param {{ now?: number }} [opts]
 * @returns {{ targetHari: number, mulai: string, perItem: Record<string, number>, perHari: Array<{ hariKe: number, tanggal: string, item: string[] }>, totalCek: number, hariAktif: number, teks: string }} */
export function ramadanStatus(chatId, { now = Date.now() } = {}) {
  const id = cekChatId(chatId);
  const papan = ambilPapan(id);
  const perItem = Object.fromEntries(ITEM_RAMADAN.map((i) => [i, 0]));
  const perHari = Object.keys(papan.cek).sort().map((t) => {
    const daftar = papan.cek[t] ?? [];
    for (const i of daftar) perItem[i] += 1;
    const { hariKe } = hariKeRamadan(papan, t);
    return { hariKe, tanggal: t, item: [...daftar] };
  });
  const totalCek = perHari.reduce((sum, h) => sum + h.item.length, 0);
  const maks = papan.targetHari * ITEM_RAMADAN.length;
  const r = {
    targetHari: papan.targetHari, mulai: papan.mulai, perItem, perHari,
    totalCek, hariAktif: perHari.length,
  };
  const teks = [
    `🌙 *Papan Ramadan — ${tanggalIndo(papan.mulai)}* (${papan.targetHari} hari)`, '',
    '*Per item:*',
    ...ITEM_RAMADAN.map((i) => `◉ ${LABEL_ITEM_RAMADAN[i]} : ${angka(perItem[i])}/${papan.targetHari} hari`),
    `◉ Total : ${angka(totalCek)}/${angka(maks)} kotak (${Math.round((totalCek / maks) * 100)}%) — ${angka(perHari.length)} hari sudah ada cekin`, '',
    ...(perHari.length
      ? perHari.slice(-7).map((h) => `◉ H${angka(h.hariKe)} : ${h.item.map((i) => LABEL_ITEM_RAMADAN[i]).join(' · ') || '-'}`)
      : ['◉ Belum ada cekin — mulai item apa saja hari ini.']),
  ].join('\n');
  return { ...r, teks };
}

/** Hapus papan Ramadan chat (beserta seluruh riwayat cekin). @param {unknown} chatId @returns {{ dihapus: boolean, targetHari: number, totalCek: number }} */
export function ramadanHapus(chatId) {
  const id = cekChatId(chatId);
  const papan = ambilPapan(id);
  const totalCek = Object.values(papan.cek).reduce((sum, arr) => sum + arr.length, 0);
  delete ramadanDb[id];
  simpanRamadan();
  return { dihapus: true, targetHari: papan.targetHari, totalCek };
}

// --- #581 tracker murajaah hafalan Al-Qur'an (persisten per userId, hafalan.json) ---

const hafalanStore = new JsonStore({ file: HAFALAN_DB });
const hafalanDb = hafalanStore.load();
const simpanHafalan = () => hafalanStore.write(hafalanDb);

/** @typedef {{ id: number, juz: number, surat: string, ayatMulai: number, ayatSelesai: number, dibuat: string, murajaah: string[] }} TargetHafalan */

/** @param {unknown} userId @returns {TargetHafalan[]} */
function daftarHafalan(userId) {
  const arr = hafalanDb[cekUserId(userId)];
  return Array.isArray(arr) ? arr : [];
}

/** Tambah target murajaah hafalan (juz/surat/rentang ayat) untuk pengguna. @param {unknown} userId @param {{ juz?: unknown, surat?: unknown, ayatMulai?: unknown, ayatSelesai?: unknown }} [data] @param {{ now?: number }} [opts] @returns {TargetHafalan} */
export function hafalSet(userId, data = {}, { now = Date.now() } = {}) {
  const id = cekUserId(userId);
  const masukan = data ?? {};
  const daftar = daftarHafalan(id);
  if (daftar.length >= HAFALAN_TARGET_MAX) {
    throw new Error(`Target hafalan penuh (maks ${HAFALAN_TARGET_MAX}). Hapus target lama dulu bila ingin menambah.`);
  }
  const juz = Math.round(Number(masukan.juz));
  if (!Number.isFinite(juz) || juz < 1 || juz > 30) throw new Error('Juz harus angka 1-30.');
  const surat = String(masukan.surat ?? '').trim();
  if (!surat || surat.length > 40) throw new Error('Nama surat wajib diisi (maks 40 karakter).');
  const ayatMulai = Math.round(Number(masukan.ayatMulai));
  const ayatSelesai = Math.round(Number(masukan.ayatSelesai));
  if (!Number.isFinite(ayatMulai) || ayatMulai < 1 || ayatMulai > 286) throw new Error('Ayat mulai harus angka 1-286.');
  if (!Number.isFinite(ayatSelesai) || ayatSelesai < 1 || ayatSelesai > 286) throw new Error('Ayat selesai harus angka 1-286.');
  if (ayatSelesai < ayatMulai) throw new Error('Ayat selesai harus ≥ ayat mulai.');
  /** @type {TargetHafalan} */
  const target = {
    id: daftar.reduce((m, t) => Math.max(m, Number(t.id)), 0) + 1,
    juz, surat, ayatMulai, ayatSelesai,
    dibuat: wibTanggal(now), murajaah: [],
  };
  daftar.push(target);
  hafalanDb[id] = daftar;
  simpanHafalan();
  return salin(target);
}

/** Tandai murajaah satu target pada tanggal tertentu (default hari ini WIB); 1× per tanggal. @param {unknown} userId @param {unknown} targetId @param {unknown} [tanggal] YYYY-MM-DD @param {{ now?: number }} [opts]
 * @returns {{ targetId: number, surat: string, juz: number, tanggal: string, totalMurajaah: number, streak: number, teks: string }} */
export function hafalMurajaah(userId, targetId, tanggal, { now = Date.now() } = {}) {
  const id = cekUserId(userId);
  const daftar = daftarHafalan(id);
  if (daftar.length === 0) throw new Error('Belum ada target hafalan. Tambah dulu (juz, surat, rentang ayat).');
  const target = daftar.find((t) => Number(t.id) === Number(targetId));
  if (!target) throw new Error(`Target id ${String(targetId ?? '?')} tidak ditemukan di daftar hafalanmu.`);
  const hariIni = wibTanggal(now);
  const t = tanggal == null ? hariIni : tanggalValidIso(tanggal, 'Tanggal');
  if (t > hariIni) throw new Error('Tidak bisa murajaah untuk tanggal yang belum datang.');
  if (target.murajaah.includes(t)) throw new Error(`Murajaah "${target.surat}" sudah dicatat untuk ${tanggalIndo(t)} — cukup 1× per hari.`);
  target.murajaah.push(t);
  target.murajaah.sort();
  simpanHafalan();
  const streak = hitungStreak(target.murajaah);
  const teks = [
    `📖 *Murajaah dicatat — ${target.surat}*`,
    `◉ Target : juz ${target.juz} · surat ${target.surat} (${target.ayatMulai}-${target.ayatSelesai})`,
    `◉ Tanggal : ${tanggalIndo(t)} — total ${angka(target.murajaah.length)}× murajaah`,
    `◉ Streak : ${angka(streak)} hari berturut`,
  ].join('\n');
  return {
    targetId: target.id, surat: target.surat, juz: target.juz, tanggal: t,
    totalMurajaah: target.murajaah.length, streak, teks,
  };
}

/** Status tracker hafalan pengguna: daftar target + streak + total murajaah. @param {unknown} userId @param {{ now?: number }} [opts]
 * @returns {{ total: number, targets: Array<{ id: number, juz: number, surat: string, ayatMulai: number, ayatSelesai: number, totalMurajaah: number, streak: number, terakhir: string|null }>, teks: string }} */
export function hafalStatus(userId, { now = Date.now() } = {}) {
  const id = cekUserId(userId);
  const daftar = daftarHafalan(id);
  if (daftar.length === 0) {
    return { total: 0, targets: [], teks: '📖 Belum ada target hafalan. Tambah dulu: juz, surat, dan rentang ayat.' };
  }
  const targets = daftar.map((t) => ({
    id: t.id, juz: t.juz, surat: t.surat, ayatMulai: t.ayatMulai, ayatSelesai: t.ayatSelesai,
    totalMurajaah: t.murajaah.length,
    streak: hitungStreak(t.murajaah),
    terakhir: t.murajaah.length ? t.murajaah[t.murajaah.length - 1] : null,
  }));
  const teks = [
    `📖 *Tracker Murajaah Hafalan* (${targets.length} target)`, '',
    ...targets.map((t) => `◉ #${t.id} — juz ${t.juz} · ${t.surat} (${t.ayatMulai}-${t.ayatSelesai}) — ${angka(t.totalMurajaah)}× murajaah, streak ${angka(t.streak)} hari${t.terakhir ? `, terakhir ${tanggalIndo(t.terakhir)}` : ', belum pernah'}`),
    '', '_Murajaah (mengulang) menjaga hafalan — ulangi sekitar 7-20 hari sekali tiap bagian._',
  ].join('\n');
  return { total: targets.length, targets, teks };
}

/** Hapus satu target hafalan berdasar id. @param {unknown} userId @param {unknown} targetId @returns {{ dihapus: TargetHafalan, sisa: number }} */
export function hafalHapus(userId, targetId) {
  const id = cekUserId(userId);
  const daftar = daftarHafalan(id);
  const target = daftar.find((t) => Number(t.id) === Number(targetId));
  if (!target) throw new Error(`Target id ${String(targetId ?? '?')} tidak ditemukan di daftar hafalanmu.`);
  const sisa = daftar.filter((t) => t !== target);
  hafalanDb[id] = sisa;
  simpanHafalan();
  return { dihapus: salin(target), sisa: sisa.length };
}

// --- #582 kuis tebak surat & ayat (sesi per chat, TTL 10 menit) ---

/** Bank soal tebak surat: petikan ayat / deskripsi isi surat → nama surat. @type {Array<{ pertanyaan: string, jawaban: string, opsi: string[], kunci: number }>} */
export const TEBAKSURAT_BANK = [
  { pertanyaan: 'Surat pembuka Al-Qur\u2019an, wajib dibaca pada setiap rakaat salat.', jawaban: 'Al-Fatihah', opsi: ['Al-Fatihah', 'Al-Baqarah', 'At-Takatsur'], kunci: 0 },
  { pertanyaan: '\u201cQul huwallahu ahad\u201d — surat tauhid pendek 4 ayat tentang keesaan Allah.', jawaban: 'Al-Ikhlas', opsi: ['Al-Kafirun', 'Al-Ikhlas', 'An-Nas'], kunci: 1 },
  { pertanyaan: 'Surat permohonan perlindungan dari kejahatan makhluk yang menggelandang saat gelap.', jawaban: 'Al-Falaq', opsi: ['An-Nas', 'Al-Lahab', 'Al-Falaq'], kunci: 2 },
  { pertanyaan: 'Surat meminta perlindungan dari kejahatan bisikan setan, berpasangan dengan Al-Falaq.', jawaban: 'An-Nas', opsi: ['An-Nas', 'Al-Falaq', 'Al-Ikhlas'], kunci: 0 },
  { pertanyaan: '\u201cInna a\u2019thaina kal kautsar\u201d — nikmat sungai di surah sebagai penghiburan Nabi.', jawaban: 'Al-Kautsar', opsi: ['Al-Asr', 'Al-Kautsar', 'Al-Ma\u2019un'], kunci: 1 },
  { pertanyaan: '\u201cWal \u2018ashr, innal insana lafii khusr\u201d — sumpah waktu, manusia berada dalam kerugian.', jawaban: 'Al-Asr', opsi: ['Al-Lahab', 'Quraisy', 'Al-Asr'], kunci: 2 },
  { pertanyaan: 'Kisah kedua tangan Abu Lahab terlipat, 5 ayat penuh penegasan siksa bagi penentang dakwah.', jawaban: 'Al-Lahab', opsi: ['Al-Humazah', 'Al-Lahab', 'Al-Fil'], kunci: 1 },
  { pertanyaan: '\u201cLi ilafi quraisy\u201d — tentang perjalanan dagang suku Quraisy musim dingin dan panas.', jawaban: 'Quraisy', opsi: ['Quraisy', 'Al-Fil', 'Al-Kautsar'], kunci: 0 },
  { pertanyaan: 'Kisah pasukan bergajah Abrahah yang dihujani batu kerikil saat hendak merobohkan Ka\u2019bah.', jawaban: 'Al-Fil', opsi: ['Al-Fil', 'Quraisy', 'Al-Lahab'], kunci: 0 },
  { pertanyaan: 'Surat pencela orang yang gemar memfitnah dan mengumpat sambil menimbun harta.', jawaban: 'Al-Humazah', opsi: ['Al-Ma\u2019un', 'Al-Humazah', 'Al-Kautsar'], kunci: 1 },
  { pertanyaan: 'Surat tentang orang yang menolak membantu kebutuhan orang lain dan salatnya lalai.', jawaban: 'Al-Ma\u2019un', opsi: ['Al-Ma\u2019un', 'Al-Humazah', 'Al-Asr'], kunci: 0 },
  { pertanyaan: '\u201cAl-qari\u2019ah\u201d — hari kiamat yang dibuat gempar; amal ditimbang, seberapa ringannya menentukan akibat.', jawaban: 'Al-Qari\u2019ah', opsi: ['Az-Zalzalah', 'Al-Waqi\u2019ah', 'Al-Qari\u2019ah'], kunci: 2 },
  { pertanyaan: 'Bumi digoncang dan memancarkan beritanya — surat tentang hari kiamat dan gempar gempa.', jawaban: 'Az-Zalzalah', opsi: ['Al-Qari\u2019ah', 'Az-Zalzalah', 'Al-Baqarah'], kunci: 1 },
  { pertanyaan: '\u201cAlhakumut takatsur\u201d — manusia sibuk berlomba menimbun kekayaan sampai mengunjungi kubur.', jawaban: 'At-Takatsur', opsi: ['At-Takatsur', 'Al-Humazah', 'Al-Asr'], kunci: 0 },
  { pertanyaan: '\u201cKulakum a\u2019abudu maa ta\u2019budun\u201d — surat pemisah antara ibadah kepada Allah dan sesembahan lain.', jawaban: 'Al-Kafirun', opsi: ['Al-Ikhlas', 'Al-Kafirun', 'Al-Kautsar'], kunci: 1 },
  { pertanyaan: 'Pertolongan Allah dan kemenangan telah datang — surat 3 ayat yang menandai akhir dakwah Nabi.', jawaban: 'An-Nasr', opsi: ['An-Nasr', 'An-Nas', 'Al-Kafirun'], kunci: 0 },
  { pertanyaan: 'Surat terpanjang di Al-Qur\u2019an, memuat ayat-ayat qauliyah dan banyak hukum.', jawaban: 'Al-Baqarah', opsi: ['Ali \u2018Imran', 'An-Nisa\u2019', 'Al-Baqarah'], kunci: 2 },
  { pertanyaan: 'Surat yang dikenal luas sebagai \u201cjantung Al-Qur\u2019an\u201d, memuat kisah dua rasul yang diutus ke kota yang mengingkari.', jawaban: 'Yasin', opsi: ['Yasin', 'Al-Kahf', 'Al-Mulk'], kunci: 0 },
  { pertanyaan: 'Kisah beberapa pemuda tidur berabad-abad dalam gua, disunahkan dibaca tiap hari Jumat.', jawaban: 'Al-Kahf', opsi: ['Maryam', 'Al-Kahf', 'Taha'], kunci: 1 },
  { pertanyaan: 'Surat 30 ayat yang disunahkan dibaca sebelum tidur, penghalang siksa kubur.', jawaban: 'Al-Mulk', opsi: ['Al-Waqi\u2019ah', 'Al-Mulk', 'Ar-Rahman'], kunci: 1 },
  { pertanyaan: 'Berulang-ulang bertanya \u201cfabi ayyi aalaaa\u2019i rabbikuma tukadzdziban\u201d — tentang nikmat Allah yang mana yang kalian dustakan.', jawaban: 'Ar-Rahman', opsi: ['Ar-Rahman', 'Al-Waqi\u2019ah', 'Yaasin'], kunci: 0 },
  { pertanyaan: 'Surat tentang tiga kelompok manusia di hari kiamat (orang kanan, orang kiri, orang terdahulu), dibaca agar terhindar dari kekurangan rezeki.', jawaban: 'Al-Waqi\u2019ah', opsi: ['Al-Waqi\u2019ah', 'Al-Qari\u2019ah', 'Al-Mulk'], kunci: 0 },
  { pertanyaan: '\u201cWalfajr, wa layalin \u2018asyr\u201d — sumpah fajar dan 10 malam, memuat kisah bangsa \u2018Ad dan Tsamud.', jawaban: 'Al-Fajr', opsi: ['Al-Balad', 'Al-Lail', 'Al-Fajr'], kunci: 2 },
];

/** Jumlah maksimum soal satu ronde (panjang bank). */
export const TEBAKSURAT_BANK_MAKS = TEBAKSURAT_BANK.length;

/**
 * @typedef {Object} TampilTebakSurat
 * @property {number} nomor
 * @property {number} total
 * @property {string} pertanyaan
 * @property {string[]} opsi
 */
/**
 * @typedef {Object} StateTebakSurat
 * @property {Array<{ pertanyaan: string, jawaban: string, opsi: string[], kunci: number }>} soal
 * @property {number} idx
 * @property {number} benar
 * @property {number} startedAt
 * @property {number} expiresAt
 */
/** @type {Map<string, StateTebakSurat>} */
const sesiTebakSurat = new Map();

/** Mulai ronde kuis tebak surat untuk chat (TTL 10 menit, satu sesi aktif per chat). @param {unknown} chatId @param {{ rand?: () => number, now?: number, jumlah?: number }} [opts] @returns {TampilTebakSurat} */
export function tebaksuratMulai(chatId, { rand = Math.random, now = Date.now(), jumlah = TEBAKSURAT_RONDE } = {}) {
  const id = cekChatId(chatId);
  if (!Number.isInteger(jumlah) || jumlah < 1 || jumlah > TEBAKSURAT_BANK.length) {
    throw new Error(`Jumlah soal harus angka 1-${TEBAKSURAT_BANK.length}.`);
  }
  const aktif = ambilSesi(sesiTebakSurat, id, now);
  if (aktif) {
    throw new Error(`Masih ada kuis tebak surat berjalan (soal ${aktif.idx + 1}/${aktif.soal.length}). Batal dulu bila ingin mulai ulang.`);
  }
  const soal = acakList(TEBAKSURAT_BANK, rand).slice(0, jumlah).map((s) => salin(s));
  const state = { soal, idx: 0, benar: 0, startedAt: now, expiresAt: now + TEBAKSURAT_SESSION_TTL };
  sesiTebakSurat.set(id, state);
  const kini = soal[0];
  return { nomor: 1, total: soal.length, pertanyaan: kini.pertanyaan, opsi: [...kini.opsi] };
}

/** Jawab soal kuis tebak surat aktif (A-C atau 1-3); null bila tanpa sesi, { error } bila pilihan tidak dikenal. @param {unknown} chatId @param {unknown} pilihan @param {{ now?: number }} [opts] @returns {Object|null} */
export function tebaksuratJawab(chatId, pilihan, { now = Date.now() } = {}) {
  const id = cekChatId(chatId);
  const state = ambilSesi(sesiTebakSurat, id, now);
  if (!state) return null;
  const raw = String(pilihan ?? '').trim();
  const idxOpsi = /^[a-c]$/i.test(raw) ? raw.toLowerCase().charCodeAt(0) - 97 : /^[1-3]$/.test(raw) ? Number(raw) - 1 : -1;
  const soal = state.soal[state.idx];
  if (idxOpsi < 0 || idxOpsi >= soal.opsi.length) return { error: 'Pilihan tidak dikenali. Jawab dengan huruf A-C.' };
  const benar = idxOpsi === soal.kunci;
  if (benar) state.benar += 1;
  state.idx += 1;
  const total = state.soal.length;
  const hasil = {
    nomor: state.idx, total, benar,
    pertanyaan: soal.pertanyaan, jawabanBenar: soal.jawaban, jawabanUser: soal.opsi[idxOpsi],
    skor: { benar: state.benar, salah: state.idx - state.benar }, sisa: total - state.idx,
  };
  if (state.idx >= total) {
    sesiTebakSurat.delete(id);
    hasil.selesai = true;
    const persen = Math.round((state.benar / total) * 100);
    hasil.pesan = `🏁 Kuis tebak surat selesai!\n◉ Skor: ${state.benar}/${total} (${persen}%)`;
  } else {
    const berikut = state.soal[state.idx];
    hasil.berikutnya = { nomor: state.idx + 1, total, pertanyaan: berikut.pertanyaan, opsi: [...berikut.opsi] };
  }
  return hasil;
}

/** Hentikan kuis tebak surat chat; true bila ada sesi yang dihapus. @param {unknown} chatId @returns {boolean} */
export function tebaksuratBatal(chatId) {
  return sesiTebakSurat.delete(cekChatId(chatId));
}

/** Format soal tebak surat untuk balasan chat. @param {TampilTebakSurat} t @returns {string} */
export function formatTebakSurat(t) {
  const opsi = t.opsi.map((o, i) => `${'ABC'[i]}. ${o}`).join('\n');
  return `🕌 *Tebak Surat Al-Qur'an* — Soal ${t.nomor}/${t.total}\n◉ ${t.pertanyaan}\n${opsi}\n_Balas huruf A-C • batal untuk berhenti_`;
}

// --- #583 panduan aqiqah & tasmiyah ---

/** @type {Record<string, any>} Bank aqiqah & tasmiyah per jenis anak (panduan umum Kemenag/fatwa besar). */
const BANK_AQIQAH = {
  putra: {
    label: 'Putra',
    kambing: 2,
    ketAqiqah: 'Aqiqah putra: 2 ekor kambing (domba/jantannya) yang sehat dan berumur cukup (domba min. 6 bulan, kambing min. 2 tahun).',
    tasmiyah: [
      'Pilih nama baik bernuansa ibadah: abdullah/abdurrahman, nama para nabi & sahabat, atau nama bermakna jelas.',
      'Hindari nama yang buruk maknanya atau merendahkan; nama boleh sama dengan nama besar asal bukan nama khusus Allah.',
      'Nama diserahkan ke hak anak: mudah disebut, tidak janggal saat ia dewasa.',
    ],
    cukuran: [
      'Cukur seluruh rambut bayi pada hari ke-7, timbang berat rambutnya.',
      'Sedekahkan seni seberat berat rambut (umumnya perak/emas senilai berat itu).',
    ],
    waktu: 'Hari ke-7 kelahiran (asal: hadits). Bila terlewat, bisa dilakukan kapan saja setelahnya — lebih baik terlambat daripada tidak.',
    adab: [
      'Ulangi perjanjian nama & cukuran pada hari ke-14 atau ke-21 bila hari ke-7 tidak sempat.',
      'Undang tetangga, orang miskin, dan kerabat; masak daging aqiqah dengan baik, biasanya dimasak tanpa dipotong sendi (masakan populer: nasi kebuli/gulai).',
      'Tetap gembira namun sederhana — bukan ajang pamer.',
    ],
    biayaTips: [
      'Bandrol paket aqiqah komplit biasanya bervariasi; bandingkan minimal 3 penyedia/kambing pasar hewan.',
      'Boleh melalui lembaga aqiqah resmi (kambing disalurkan ke orang yang berhak, mis. petani/pedagang) — pastikan akad & jenis hewan jelas.',
      'Pesan kambing H-30 menjelang tanggal tujuh; harga pasar hewan naik menjelang musim ramai (qurban, sekolah).',
    ],
  },
  putri: {
    label: 'Putri',
    kambing: 1,
    ketAqiqah: 'Aqiqah putri: 1 ekor kambing (domba/jantannya) yang sehat dan berumur cukup.',
    tasmiyah: [
      'Pilih nama baik bernuansa ibadah: nama putri para nabi & sahabat (maryam, fatimah, aisyah) atau nama bermakna jelas.',
      'Hindari nama yang merendahkan atau terkesan tidak sopan saat dipanggil.',
      'Nama diserahkan ke hak anak: mudah disebut, tidak janggal saat ia dewasa.',
    ],
    cukuran: [
      'Cukur seluruh rambut bayi pada hari ke-7, timbang berat rambutnya.',
      'Sedekahkan seni seberat berat rambut (umumnya perak/emas senilai berat itu).',
    ],
    waktu: 'Hari ke-7 kelahiran (asal: hadits). Bila terlewat, bisa dilakukan kapan saja setelahnya.',
    adab: [
      'Selamatan sederhana: baca tahlil/marhabanan bersama keluarga bila ada tradisi setempat yang tidak bertentangan syariat.',
      'Undang tetangga & orang miskin; jangan sampai membebani.',
      'Tanam nilai kesetaraan: perayaan putri sama berkahnya dengan putra.',
    ],
    biayaTips: [
      'Satu kambing cukup; anggaran bisa dialihkan ke sedekah/berkasihat.',
      'Bandingkan paket lembaga aqiqah vs beli kambing sendiri — kadang beli sendiri lebih murah bila keluarga bisa memasak.',
      'Pesan kambing H-30; pilih yang sehat & tak cacat.',
    ],
  },
};
const DAFTAR_AQIQAH = Object.values(BANK_AQIQAH).map((a) => a.label.toLowerCase()).join(', ');

/** Panduan aqiqah & tasmiyah: jumlah kambing, waktu, penamaan, cukuran, dan tips biaya. @param {unknown} jenis 'putra' | 'putri'
 * @returns {{ jenis: string, label: string, kambing: number, waktu: string, tasmiyah: string[], cukuran: string[], adab: string[], biayaTips: string[], teks: string }} */
export function aqiqahPanduan(jenis) {
  const { kunci, data } = cariBank(jenis, 'jenis anak', BANK_AQIQAH, { anaklakilaki: 'putra', laki: 'putra', cowok: 'putra', anakperempuan: 'putri', cewek: 'putri' }, DAFTAR_AQIQAH);
  const teks = [
    `🐑 *Aqiqah & Tasmiyah — ${data.label}*`, '',
    `◉ Aqiqah : ${data.ketAqiqah}`,
    `◉ Waktu : ${data.waktu}`,
    '*Tasmiyah (penamaan baik):*',
    ...data.tasmiyah.map((t) => `◉ ${t}`),
    '*Cukuran & sedekah rambut:*',
    ...data.cukuran.map((c) => `◉ ${c}`),
    '*Adab & penyelenggaraan:*',
    ...data.adab.map((a) => `◉ ${a}`),
    '*Tips biaya:*',
    ...data.biayaTips.map((b) => `◉ ${b}`),
    '', `_${DISCLAIMER_USTADZ.slice(1, -1)}._`,
  ].join('\n');
  return {
    jenis: kunci, label: data.label, kambing: data.kambing, waktu: data.waktu,
    tasmiyah: [...data.tasmiyah], cukuran: [...data.cukuran], adab: [...data.adab],
    biayaTips: [...data.biayaTips], teks,
  };
}

// --- #584 checklist walimah sederhana ---

const WALIMAN_PROSEN = {
  menu: 55, perlengkapan: 15, dekorasi: 10, pengajian: 5, dokumentasi: 5, cadangan: 10,
};

/** Checklist walimah sederhana: komponen wajib & opsional + alokasi budget + tips hemat. @param {{ budgetRupiah?: unknown, jumlahTamu?: unknown }} [p] budget 500 ribu-1 miliar; tamu 10-3000
 * @returns {{ budgetRupiah: number, jumlahTamu: number, perTamu: number, alokasi: Record<string, number>, komponenWajib: string[], komponenOpsional: string[], tipsHemat: string[], teks: string }} */
export function walimahChecklist(p = {}) {
  const masukan = p ?? {};
  const budget = Number(masukan.budgetRupiah);
  if (!Number.isFinite(budget) || budget < 500_000 || budget > 1_000_000_000) {
    throw new Error('Budget harus angka Rp 500.000 - Rp 1.000.000.000.');
  }
  const tamu = Math.round(Number(masukan.jumlahTamu));
  if (!Number.isFinite(tamu) || tamu < 10 || tamu > 3000) throw new Error('Jumlah tamu harus angka 10-3000.');
  const alokasi = Object.fromEntries(
    Object.entries(WALIMAN_PROSEN).map(([k, pr]) => [k, Math.round((budget * pr) / 100)]),
  );
  const perTamu = Math.round(budget / tamu);
  const komponenWajib = [
    'Menu makan tamu (utama + nasi + minuman, hitung cadangan 10% untuk tambahan)',
    'Tempat & perlengkapan: tenda/kursi/terpal atau ruang acara',
    'Sound system & MC/pengumpan (bisa dititipkan ke kerabat)',
    'Mahar & kelengkapan akad (serah terima di akad, bukan walimah)',
    'Dokumentasi (fotografer sederhana / minta relasi menolong)',
    'Buku tamu + petugas menerima amplop/tali kasih',
  ];
  const komponenOpsional = [
    'Rias pengantin profesional (hemat: rias oleh kerabat yang bisa)',
    'Dekorasi pelaminan (hemat: bunga segar dari kebun + kain polos)',
    'Hampers/souvenir kecil tamu',
    'Manggar/umbul-umbul (bisa sewa murah)',
    'Khutbah/ceramah singkat pengajian oleh ustadz',
    'Ketupat/nasi kuning untuk selamatan',
  ];
  const tipsHemat = [
    'Prinsip: makanan memakan ±55% anggaran — pilih paket nasi kotak/ricebox agar porsi pasti, tidak basi.',
    'Kurangi jumlah tamu bila budget sempit; walimah sederhana dengan 100 tamu lebih khusyuk daripada berutang.',
    'Pakai jasa panitia kerabat: MC, penata ruang, dan pengantar tamu bisa dari keluarga.',
    'Sewa, jangan beli: tenda, kursi, dan perlengkapan biasanya cukup 1 hari.',
    'Jadwalkan pagi-siang; menghemat lampu, penyejuk, dan ongkos lembur vendor.',
  ];
  const teks = [
    '🎉 *Checklist Walimah Sederhana*', '',
    `◉ Budget : ${rupiah(budget)}`,
    `◉ Jumlah tamu : ${angka(tamu)} orang`,
    `◉ Perkiraan biaya per tamu : ${rupiah(perTamu)}`, '',
    '*Alokasi anggaran:*',
    `◉ Menu makan (${WALIMAN_PROSEN.menu}%) : ${rupiah(alokasi.menu)}`,
    `◉ Perlengkapan tenda/kursi/sound (${WALIMAN_PROSEN.perlengkapan}%) : ${rupiah(alokasi.perlengkapan)}`,
    `◉ Dekorasi (${WALIMAN_PROSEN.dekorasi}%) : ${rupiah(alokasi.dekorasi)}`,
    `◉ Pengajian/ustadz (${WALIMAN_PROSEN.pengajian}%) : ${rupiah(alokasi.pengajian)}`,
    `◉ Dokumentasi (${WALIMAN_PROSEN.dokumentasi}%) : ${rupiah(alokasi.dokumentasi)}`,
    `◉ Cadangan (${WALIMAN_PROSEN.cadangan}%) : ${rupiah(alokasi.cadangan)}`, '',
    '*Komponen wajib:*',
    ...komponenWajib.map((c) => `◉ ${c}`),
    '*Komponen opsional:*',
    ...komponenOpsional.map((c) => `◉ ${c}`),
    '*Tips hemat:*',
    ...tipsHemat.map((t) => `◉ ${t}`),
    '', `_${DISCLAIMER_USTADZ.slice(1, -1)}._`,
  ].join('\n');
  return {
    budgetRupiah: Math.round(budget), jumlahTamu: tamu, perTamu, alokasi,
    komponenWajib, komponenOpsional, tipsHemat, teks,
  };
}

// --- #585 doa & dzikir manasik haji/umrah ---

/** @type {Record<string, any>} Bank doa & adab tiap tahap manasik (panduan umum Kemenag). */
const BANK_MANASIK = {
  ihram: {
    label: 'Ihram (niat & talbiyah)',
    doa: {
      latin: 'Labbaika ‘umratan / Labbaika hajjan — lalu talbiyah: Labbaik Allahumma labbaik, labbaika laa syariika laka labbaik, innal hamda wan ni’mata laka wal mulk, laa syariika lak',
      arti: 'Aku penuhi panggilan-Mu untuk umrah / haji. Aku penuhi panggilan-Mu ya Allah, tidak ada sekutu bagi-Mu; segala pujian, nikmat, dan kerajaan milik-Mu, tidak ada sekutu bagi-Mu.',
    },
    adab: [
      'Niat ihram di miqat, tidak melewati miqat sebelum berniat.',
      'Hindari dikian, berdebat, memakai pakaian berjahit (pria), dan memotong kuku/rambut setelah ihram.',
      'Perbanyak talbiyah, selawat, dan doa sepanjang perjalanan.',
    ],
  },
  tawaf: {
    label: 'Tawaf (mengelilingi Ka’bah)',
    doa: {
      latin: 'Subhanallahi wal hamdulillahi wa laa ilaaha illallahu wallahu akbar (di antara Rukun Yamani dan Hajar Aswad)',
      arti: 'Maha suci Allah, segala pujian bagi Allah, tidak ada tuhan selain Allah, Allah Maha Besar.',
    },
    adab: [
      '7 putaran dimulai & diakhiri di Hajar Aswad, Ka’bah selalu di sisi kiri.',
      'Baca Al-Fatihah, dzikir, atau doa bebas — doa tidak wajib khusus; bahasa apa pun diterima.',
      'Salat 2 rakaat di belakang Maqam Ibrahim bila memungkinkan.',
    ],
  },
  sai: {
    label: 'Sa’i (Safa-Marwah)',
    doa: {
      latin: 'Abda’u bimaa bada’allahu bih — Allahumma ‘innee as’aluka min kulli khairin anta lahu ahlun wa a‘uudzu bika min kulli syarrin anta lahu ahlun',
      arti: 'Aku memulai dengan apa yang Allah mulai. Ya Allah, aku memohon kepadamu segala kebaikan yang Engkau layakkan bagiku, dan aku berlindung dari segala keburukan yang Engkau layakkan bagiku.',
    },
    adab: [
      '7 kali bolak-balik Safa-Marwah; mulai & akhir di Safa.',
      'Memperbanyak dzikir dan doa; boleh salat di tengah sa’i bila waktunya masuk.',
      'Beri jalan pada yang lemah, dan berhenti sejenak di titik hijau sesuai sunnah.',
    ],
  },
  wukuf: {
    label: 'Wukuf (Arafah, haji)',
    doa: {
      latin: 'Laa ilaaha illallahu wahdahu laa syariika lah, lahul mulku wa lahul hamdu wa huwa ‘alaa kulli syai’in qadiir',
      arti: 'Tidak ada tuhan selain Allah semata, tiada sekutu bagi-Nya; milik-Nya kerajaan dan pujian, dan Dia Maha Kuasa atas segala sesuatu.',
    },
    adab: [
      'Wukuf di Arafah tanggal 9 Dzulhijjah — momen puncak haji; perbanyak doa, dzikir, dan istighfar.',
      'Doa bebas dengan bahasa apa pun, terutama untuk dunia & akhirat.',
      'Jangan mengeluh panas & lelah; kelola air dan naungan.',
    ],
  },
};
const DAFTAR_MANASIK = Object.values(BANK_MANASIK).map((m) => m.label.split(' (')[0].toLowerCase()).join(', ');

/** Doa & adab manasik per tahap; tampil semua tahap bila tahap tidak diisi. @param {unknown} [tahap] 'ihram' | 'tawaf' | 'sai' | 'wukuf'
 * @returns {{ tahap: string|null, label: string, doa: { latin: string, arti: string } | null, adab: string[], semua: boolean, teks: string }} */
export function manasikDzikir(tahap) {
  if (tahap == null || String(tahap).trim() === '') {
    const teks = [
      '🕋 *Doa & Dzikir Manasik* (ringkasan 4 tahap)', '',
      ...Object.values(BANK_MANASIK).map((m) => `◉ ${m.label} : "${m.doa.latin.split(' — ')[0]}"`),
      '', '_Sebut tahap untuk doa lengkap + arti + adab._',
    ].join('\n');
    return { tahap: null, label: 'Ringkasan 4 tahap', doa: null, adab: [], semua: true, teks };
  }
  const { kunci, data } = cariBank(tahap, 'tahap manasik', BANK_MANASIK, { niat: 'ihram', talbiyah: 'ihram', ihram: 'ihram', mengelilingi: 'tawaf', safamarwah: 'sai', safamarwa: 'sai', arafah: 'wukuf', arafat: 'wukuf' }, DAFTAR_MANASIK);
  const teks = [
    `🕋 *Manasik — ${data.label}*`, '',
    `◉ Doa : "${data.doa.latin}"`,
    `◉ Arti : ${data.doa.arti}`, '',
    '*Adab:*',
    ...data.adab.map((a) => `◉ ${a}`),
  ].join('\n');
  return { tahap: kunci, label: data.label, doa: { ...data.doa }, adab: [...data.adab], semua: false, teks };
}

// --- #586 panduan sedekah subuh & jariyah ---

/** Panduan sedekah jariyah: definisi, 8 contoh amal jariyah, tips mulai kecil rutin, dalil ringkas. @returns {{ definisi: string, contoh: string[], tips: string[], dalil: string, teks: string }} */
export function sedekahJariyahPanduan() {
  const definisi = 'Sedekah jariyah adalah sedekah yang pahalanya terus mengalir sepanjang orang lain memanfaatkannya — juga disebut sedekah yang "mengalir" meski pemberinya telah meninggal.';
  const contoh = [
    'Membangun atau memelihara fasilitas wudhu/masjid/musala.',
    'Menyumbang sumur air bersih atau tandon air desa.',
    'Menyumbang buku atau rak perpustakaan sekolah/pesantren.',
    'Menyumbang peralatan sekolah/madrasah (meja, papan tulis, komputer).',
    'Menghidupkan ilmu yang bermanfaat: mengajar, menulis, membuat konten kebaikan.',
    'Menaungi anak yatim / dana beasiswa anak tak mampu.',
    'Menyumbang pohon buah / tanaman yang diberi makan siapa pun.',
    'Mengangkat beban orang lain: melunasi utang warga, menolong penyandang disabilitas produktif.',
  ];
  const tips = [
    'Mulai kecil tapi rutin: sedekah subuh harian Rp 2-5 ribu lebih berkesinambungan daripada Rp 500 ribu sekali setahun.',
    'Otomatiskan: siapkan amplop/qris khusus sedekah subuh di rumah agar tidak terlewat.',
    'Ajak keluarga: satu porsi sedekah per anggota (termasuk anak) sejak subuh.',
    'Pilih amanah: sumbangkan lewat lembaga/kepanitiaan yang jelas serah terimanya.',
    'Catat dan evaluasi bulanan — sedekah juga mendidik konsistensi, bukan sekadar nominal.',
  ];
  const dalil = 'Dalil ringkas: Rasulullah ﷺ bersabda, "Apabila seorang manusia meninggal, terputuslah amalnya kecuali tiga: sedekah jariyah, ilmu yang bermanfaat, dan anak saleh yang mendoakannya." (HR Muslim 1631).';
  const teks = [
    '🤲 *Sedekah Subuh & Jariyah*', '',
    `◉ ${definisi}`,
    `◉ ${dalil}`, '',
    '*8 contoh amal jariyah:*',
    ...contoh.map((c, i) => `◉ ${i + 1}. ${c}`),
    '*Tips mulai kecil & rutin:*',
    ...tips.map((t) => `◉ ${t}`),
    '', '_Sedekah paling utama saat hujan kebutuhan mendesak — sesuaikan dengan kemampuan, jangan sampai menyusahkan keluarga._',
  ].join('\n');
  return { definisi, contoh, tips, dalil, teks };
}

// --- #587 panduan salat jamak & qashar ---

/** @type {Record<string, any>} Bank jamak & qashar: syarat, rakaat, urutan niat (panduan umum Kemenag/fatwa besar). */
const BANK_JAMAKQASHAR = {
  jamak_taqdim: {
    label: 'Jamak taqdim (mengumpulkan lebih awal)',
    kondisi: [
      'Musafir yang jarak tempuhnya memungkinkan qashar (sekitar 3 hari perjalanan menurut mayoritas), atau hujan besar/mudharat bagi muqim sesuai fatwa tertentu.',
      'Dikerjakan pada waktu salat yang pertama (zuhur) — salat kedua boleh dijamak sejak awal waktu pertama masuk.',
      'Niat jamak diwujudkan (bisa di awal salat pertama atau sebelum salat kedua, mengikuti pendapat yang dipakai).',
    ],
    rakaat: 'Zuhur + Asar: 2 rakaat (qashar) + 2 rakaat (qashar) = 4 rakaat; Magrib + Isya: 3 rakaat + 2 rakaat = 5 rakaat.',
    urutanNiat: 'Niat: "Ashalluu al-jam‘i taqdiimi zuhrin wa ‘ashrin majmuu‘an qashran lillaahi ta‘aalaa" — lalu salat zuhur 2 rakaat, salam, berdiri lagi salat asar 2 rakaat, salam.',
    catatan: 'Sebagian lembaga (mis. fatwa besar) membolehkan jamak taqdim sejak akhir waktu sebelumnya bila kebutuhan nyata — ikuti pendapat yang dipakai setempat.',
  },
  jamak_takhir: {
    label: 'Jamak takhir (mengumpulkan lebih akhir)',
    kondisi: [
      'Musafir yang masih di perjalanan hingga masuknya waktu salat kedua.',
      'Salat pertama dikerjakan bersamaan dengan salat kedua pada waktunya (mis. asar dijamak dengan magrib saat waktu magrib masuk).',
      'Niat jamak pada waktu salat yang lebih akhir.',
    ],
    rakaat: 'Asar + Magrib: 2 rakaat (qashar) + 3 rakaat = 5 rakaat; Isya + Magrib (urutan boleh magrib dulu): 3 rakaat + 2 rakaat.',
    urutanNiat: 'Niat: "Ashalluu al-jam’i ta’khiiri maghribin wa ‘isyain majmuu‘an qashran lillaahi ta‘aalaa" — salat magrib 3 rakaat, salam, lalu isya 2 rakaat, salam.',
    catatan: 'Takhir lebih mudah: cukup menunda salat yang mau dijamak hingga masuk waktu salat kedua.',
  },
  qashar: {
    label: 'Qashar (meringkas 4 jadi 2)',
    kondisi: [
      'Musafir dengan jarak tempuh yang memungkinkan (±89 km / sekitar 3 hari perjalanan menurut mayoritas pendapat).',
      'Berlaku untuk salat 4 rakaat: zuhur, asar, isya — magrib & subuh tetap penuh.',
      'Qashar tidak wajib sendiri-sendiri; bisa dikombinasikan dengan jamak.',
    ],
    rakaat: 'Zuhur/Asar/Isya masing-masing 2 rakaat. Magrib tetap 3 rakaat, subuh tetap 2 rakaat penuh.',
    urutanNiat: 'Niat: "Ushalli lillaahi ta‘aalaa arba‘a raka‘aatin mustaqbilal qiblati adaa’an maqashuran lillaahi ta‘aalaa" — lalu salat 2 rakaat seperti biasa.',
    catatan: 'Musafir yang mampir lebih lama (bukan safar) kembali salat penuh. Tetap utamakan berjamaah di masjid.',
  },
};
const DAFTAR_JAMAKQASHAR = Object.values(BANK_JAMAKQASHAR).map((j) => j.label.split(' (')[0].toLowerCase()).join(', ');

/** Panduan salat jamak & qashar per metode; tampil semua bila metode tidak diisi. @param {unknown} [metode] 'jamak_taqdim' | 'jamak_takhir' | 'qashar'
 * @returns {{ metode: string|null, label: string, kondisi: string[], rakaat: string, urutanNiat: string, catatan: string, semua: boolean, teks: string }} */
export function jamakQasharPanduan(metode) {
  if (metode == null || String(metode).trim() === '') {
    const teks = [
      '🧎 *Salat Jamak & Qashar* (ringkasan 3 metode)', '',
      ...Object.values(BANK_JAMAKQASHAR).map((j) => `◉ ${j.label} — ${j.rakaat}`),
      '', '_Sebut metode untuk syarat lengkap + urutan niat._',
    ].join('\n');
    return { metode: null, label: 'Ringkasan 3 metode', kondisi: [], rakaat: '', urutanNiat: '', catatan: '', semua: true, teks };
  }
  const { kunci, data } = cariBank(metode, 'metode', BANK_JAMAKQASHAR, { taqdim: 'jamak_taqdim', takhir: 'jamak_takhir', jamaktaqdim: 'jamak_taqdim', jamaktakhir: 'jamak_takhir', digabung: 'jamak_taqdim', menggabung: 'jamak_taqdim', meringkas: 'qashar', ringkas: 'qashar' }, DAFTAR_JAMAKQASHAR);
  const teks = [
    `🧎 *${data.label}*`, '',
    '*Syarat/kondisi:*',
    ...data.kondisi.map((k) => `◉ ${k}`),
    `◉ Rakaat : ${data.rakaat}`,
    `◉ Urutan niat : ${data.urutanNiat}`,
    `◉ Catatan : ${data.catatan}`,
    '', `_${DISCLAIMER_USTADZ.slice(1, -1)} — ikuti pendapat madzhab/lembaga yang kamu ikuti._`,
  ].join('\n');
  return {
    metode: kunci, label: data.label, kondisi: [...data.kondisi], rakaat: data.rakaat,
    urutanNiat: data.urutanNiat, catatan: data.catatan, semua: false, teks,
  };
}

// --- #588 doa perjalanan (musafir) ---

/** @type {Record<string, any>} Bank doa musafir per tahap + adab musafir. */
const BANK_MUSAFIR = {
  sebelum: {
    label: 'Sebelum berangkat (naik kendaraan)',
    doa: {
      latin: 'Allahu akbar (3×) — Subhaanal ladzii sakhkhara lanaa haadzaa wa maa kunnaa lahuu muqriniin wa innaa ilaa rabbinaa lamunqalibuun',
      arti: 'Allah Maha Besar. Maha Suci Allah yang telah menundukkan (kendaraan) ini bagi kami, padahal kami tidak mampu menguasainya; dan sesungguhnya kepada Tuhan kami kami akan kembali.',
    },
    adab: [
      'Berangkat dengan salat & doa, bukan hanya menyusun barang.',
      'Berbicara kepada keluarga: tujuan, estimasi tiba, dan kontak darurat.',
      'Bawa bekal air & makanan ringan walau perjalanan terasa dekat.',
    ],
  },
  di_jalan: {
    label: 'Saat di jalan',
    doa: {
      latin: 'Allahumma innaa nas’aluka fii safarinaa haadzal birra wat taqwaa, wa minal ‘amalimaa tardhaa, Allahumma hawwin ‘alainaa safaranaa haadzaa watwii ‘annaa bu‘dah',
      arti: 'Ya Allah, kami memohon kepada-Mu dalam perjalanan ini kesalehan, ketakwaan, dan amal yang Engkau ridhai; mudahkanlah perjalanan kami dan dekatkanlah jauhnya (terasa ringan).',
    },
    adab: [
      'Perbanyak dzikir & selawat; jadikan perjalanan momen ikhtikaf berjalan.',
      'Jaga keselamatan: sabuk/helm, jeda istirahat tiap ±2 jam, tidak mengebut.',
      'Bantu sesama musafir yang tertolong di jalan.',
    ],
  },
  sampai: {
    label: 'Sampai tujuan',
    doa: {
      latin: 'A‘uudzu bikalimaatillaahit taammaati min syarri maa khalaq — (masuk kota/desa): Rabbi anzilnii munzalan mubaarakan wa anta khairul munziliin',
      arti: 'Aku berlindung dengan kalimat Allah yang sempurna dari keburukan makhluk-Nya. Ya Tuhanku, tempatkanlah aku di tempat kedatangan yang berkah, dan Engkaulah sebaik-baik pemberi tempat.',
    },
    adab: [
      'Ucapkan salam pada tuan rumah sebelum masuk pintu.',
      'Berbuka dengan santai, jangan langsung membebani tuan rumah.',
      'Sampaikan rencana lama tinggal & tanggal pulang agar tuan rumah siap.',
    ],
  },
};
const DAFTAR_MUSAFIR = Object.values(BANK_MUSAFIR).map((m) => m.label.split(' (')[0].toLowerCase()).join(', ');

/** Doa musafir per tahap (latin + arti) + adab musafir singkat; tampil semua bila tahap tidak diisi. @param {unknown} [tahap] 'sebelum' | 'di_jalan' | 'sampai'
 * @returns {{ tahap: string|null, label: string, doa: { latin: string, arti: string } | null, adab: string[], semua: boolean, teks: string }} */
export function doaMusafir(tahap) {
  if (tahap == null || String(tahap).trim() === '') {
    const teks = [
      '🧳 *Doa Musafir* (ringkasan 3 tahap)', '',
      ...Object.values(BANK_MUSAFIR).map((m) => `◉ ${m.label} : "${m.doa.latin.split(' — ')[0]}"`),
      '', '_Sebut tahap untuk doa lengkap + arti + adab._',
    ].join('\n');
    return { tahap: null, label: 'Ringkasan 3 tahap', doa: null, adab: [], semua: true, teks };
  }
  const { kunci, data } = cariBank(tahap, 'tahap musafir', BANK_MUSAFIR, { sebelumberangkat: 'sebelum', naikkendaraan: 'sebelum', diperjalanan: 'di_jalan', jalan: 'di_jalan', dijalan: 'di_jalan', berangkat: 'sebelum', pulang: 'sampai', tiba: 'sampai', tujutan: 'sampai', tujuan: 'sampai' }, DAFTAR_MUSAFIR);
  const teks = [
    `🧳 *Doa Musafir — ${data.label}*`, '',
    `◉ Doa : "${data.doa.latin}"`,
    `◉ Arti : ${data.doa.arti}`, '',
    '*Adab musafir:*',
    ...data.adab.map((a) => `◉ ${a}`),
  ].join('\n');
  return { tahap: kunci, label: data.label, doa: { ...data.doa }, adab: [...data.adab], semua: false, teks };
}

// --- #589 panduan adat pernikahan daerah ---

/** @type {Record<string, any>} Bank adat pernikahan daerah: prosesi khas + makna singkat. */
const BANK_ADATNIKAH = {
  jawa: {
    nama: 'Jawa',
    prosesi: ['lamaran', 'pasang tarub', 'siraman', 'midodareni', 'ijab/kadhi', 'panggih', 'sungkeman', 'ngunduh mantu'],
    makna: 'Inti prosesi Jawa menggambarkan pelepasan anak dari orang tua (siraman & midodareni), pertemuan dua keluarga (panggih), dan rasa terima kasih kepada orang tua (sungkeman).',
  },
  sunda: {
    nama: 'Sunda',
    prosesi: ['ngunduh (menitip)', 'mapag pengantin', 'ngalalangkeunan', 'tepung tawar', 'nincak endog', 'ngucap'],
    makna: 'Nincak endog (menginjak telur) melambangkan pekerjaan rumah tangga yang dibagi; ngucap (tepung tawar) menandai restu dan doa dua keluarga.',
  },
  batak: {
    nama: 'Batak',
    prosesi: ['mappasiolot (permaklum)', 'marmudik', 'mangidur', 'ulaon uning-uningan', 'manulahi', 'pasu-pasu'],
    makna: 'Perikatan dua marga melalui negotiasi & martumpol; dalihan na tolu (tiga tungku) menjadi payung: hula-hula (pemberi), dongan sabutuha (sekerabat), boru (penerima).',
  },
  minang: {
    nama: 'Minangkabau',
    prosesi: ['maminang', 'mambahak', 'batagak penghulu', 'mangantak', 'malam bainai', 'marawang', 'anaak saltiah'],
    makna: 'Perkawinan berpusat pada kaum perempuan (matrilineal); batagak penghulu menaikkan gelar penghulu sebagai penanda restu suku, malam bainai menandai pelepasan anak.',
  },
  bugis: {
    nama: 'Bugis',
    prosesi: ['mappettabi', 'mappanai', 'madduta', 'mappacci', 'ma&#39;kirik', 'pacciniang'],
    makna: 'Mappacci (memegang pelepah pacci) menandakan restu dan tanggung jawab keluarga; pertunangan diikat dengan mahar (sompa) yang disepakati bersama.',
  },
  betawi: {
    nama: 'Betawi',
    prosesi: ['nyelametin', 'ngabalar', 'nganggeul', 'siraman', 'ngidang', 'rongkeng', 'pantangan'],
    makna: 'Nyelametin & ngabalar mempererat tetangga; rongkeng menandai pengantin duduk di pelaminan dengan adab; pantangan menandai doa agar terhindar dari hal buruk.',
  },
  madura: {
    nama: 'Madura',
    prosesi: ['petokan (kesepakatan)', 'nyorang', 'pathokan', 'sanggraloka', 'omprok', 'porok', 'ngukir'],
    makna: 'Perkawinan Madura menonjolkan kesepakatan dua keluarga (pathokan) dan penghormatan kepada leluhur; omprok menandai pengantin diterima di rumah suami.',
  },
  bali: {
    nama: 'Bali (Hindu)',
    prosesi: ['mede-dedepan', 'nedunang', 'mabasan', 'mesangih', 'melasti', 'mewidhi widana', 'muwuan'],
    makna: 'Perkawinan Bali (Hindu) berpuncak pada upacara memanjat dewa (mewidhi widana); muwuan menandai masuknya pengantin perempuan ke kuil suami sebagai anggota keluarga baru.',
  },
  dayak: {
    nama: 'Dayak',
    prosesi: ['panangkapan (tunang)', 'babaq patampan', 'melah pingan', 'nyanggah', 'muara manang', 'pantang'],
    makna: 'Upacara adat diikat ketaatan kepada petara (tuhan) dan para leluhur; melah pingan menandai restu keluarga besar lewat doa & mancing roh leluhur.',
  },
  aceh: {
    nama: 'Aceh',
    prosesi: ['lam linto (lamaran)', 'ba ranup (sirih)', 'jak meusijuk', 'ucok', 'ba aseuki', 'balee'],
    makna: 'Ba ranup (sirih) menjadi pengantar restu antar keluarga; perkawinan Aceh berjalan di atas persetujuan keluarga & adat yang tak boleh ditabrak oleh siapa pun.',
  },
};
const ADATNIKAH_ALIAS = { jw: 'jawa', sunda: 'sunda', batak: 'batak', minangkabau: 'minang', bugis: 'bugis', makassar: 'bugis', betawi: 'betawi', jakarta: 'betawi', madura: 'madura', madurese: 'madura', balihindu: 'bali', hindu: 'bali', dayak: 'dayak', kalimantan: 'dayak', aceh: 'aceh', nanggroe: 'aceh' };
const DAFTAR_ADATNIKAH = Object.values(BANK_ADATNIKAH).map((a) => a.nama).join(', ');

/** Panduan adat pernikahan daerah: prosesi khas + makna singkat. @param {unknown} daerah
 * @returns {{ kunci: string, nama: string, prosesi: string[], makna: string, teks: string }} */
export function adatNikahDaerah(daerah) {
  const { kunci, data } = cariBank(daerah, 'daerah adat', BANK_ADATNIKAH, ADATNIKAH_ALIAS, DAFTAR_ADATNIKAH);
  const teks = [
    `🎎 *Adat Pernikahan — ${data.nama}*`, '',
    '*Prosesi khas:*',
    ...data.prosesi.map((p, i) => `◉ ${i + 1}. ${p}`),
    `◉ Makna : ${data.makna}`,
    '', `_${DISCLAIMER_ADAT.slice(1, -1)}._`,
  ].join('\n');
  return { kunci, nama: data.nama, prosesi: [...data.prosesi], makna: data.makna, teks };
}

// --- #590 pencatat sumbangan/tali kasih acara (persisten per chatId, talikasih.json) ---

const talikasihStore = new JsonStore({ file: TALIKASIH_DB });
const talikasihDb = talikasihStore.load();
const simpanTalikasih = () => talikasihStore.write(talikasihDb);

/** @typedef {{ id: number, nama: string, rupiah: number, jenis: string, tanggal: string, t: number }} EntriTalikasih */

/** Jenis pencatatan tali kasih. @type {string[]} */
export const JENIS_TALIKASIH = ['sumbangan', 'tali_kasih', 'amplop'];

/** @param {unknown} userId @returns {EntriTalikasih[]} */
function daftarTalikasih(userId) {
  const arr = talikasihDb[cekChatId(userId)];
  return Array.isArray(arr) ? arr : [];
}

/** Catat satu sumbangan/tali kasih/amplop ke buku acara chat. @param {unknown} chatId @param {{ nama?: unknown, rupiah?: unknown, jenis?: unknown }} [data] @param {{ now?: number }} [opts] @returns {EntriTalikasih} */
export function talikasihCatat(chatId, data = {}, { now = Date.now() } = {}) {
  const id = cekChatId(chatId);
  const masukan = data ?? {};
  const daftar = daftarTalikasih(id);
  if (daftar.length >= TALIKASIH_MAX) {
    throw new Error(`Buku tali kasih penuh (maks ${TALIKASIH_MAX} entri). Hapus entri lama dulu bila ingin menambah.`);
  }
  const nama = String(masukan.nama ?? '').trim();
  if (!nama || nama.length > 60) throw new Error('Nama pemberi wajib diisi (maks 60 karakter).');
  const rupiah = Number(masukan.rupiah);
  if (!Number.isFinite(rupiah) || rupiah < 1_000 || rupiah > TALIKASIH_NOMINAL_MAX) {
    throw new Error(`Nominal harus angka Rp 1.000 - Rp ${TALIKASIH_NOMINAL_MAX.toLocaleString('id-ID')}.`);
  }
  const k = norm(masukan.jenis);
  // norm() menghapus garis bawah — cocokkan via bentuk ternormalisasi.
  const jenisMap = { tali: 'tali_kasih', kasih: 'tali_kasih', ikhtikaf: 'sumbangan', gotongroyong: 'sumbangan' };
  const jenis = JENIS_TALIKASIH.find((j) => norm(j) === k) ?? jenisMap[k];
  if (!jenis) throw new Error(`Jenis "${String(masukan.jenis ?? '')}" tidak dikenal. Pilihan: ${JENIS_TALIKASIH.join(', ')}.`);
  /** @type {EntriTalikasih} */
  const entri = {
    id: daftar.reduce((m, e) => Math.max(m, Number(e.id)), 0) + 1,
    nama, rupiah: Math.round(rupiah), jenis, tanggal: wibTanggal(now), t: Number(now),
  };
  daftar.push(entri);
  talikasihDb[id] = daftar;
  simpanTalikasih();
  return salin(entri);
}

/** Rekap buku tali kasih: total per jenis, jumlah pemberi unik, dan daftar entri terakhir. @param {unknown} chatId @returns {{ total: number, jumlahPemberi: number, perJenis: Record<string, number>, jumlah: number, daftar: EntriTalikasih[], teks: string }} */
export function talikasihRekap(chatId) {
  const id = cekChatId(chatId);
  const daftar = daftarTalikasih(id);
  if (daftar.length === 0) throw new Error('Buku tali kasih masih kosong. Catat entri pertama dulu.');
  const perJenis = Object.fromEntries(JENIS_TALIKASIH.map((j) => [j, 0]));
  for (const e of daftar) if (perJenis[e.jenis] !== undefined) perJenis[e.jenis] += e.rupiah;
  const total = daftar.reduce((sum, e) => sum + e.rupiah, 0);
  const jumlahPemberi = new Set(daftar.map((e) => norm(e.nama))).size;
  const teks = [
    '💝 *Rekap Tali Kasih & Sumbangan*', '',
    `◉ Total : *${rupiah(total)}* dari ${angka(daftar.length)} entri`,
    `◉ Jumlah pemberi : ${angka(jumlahPemberi)} orang`,
    `◉ Sumbangan : ${rupiah(perJenis.sumbangan)} · Tali kasih : ${rupiah(perJenis.tali_kasih)} · Amplop : ${rupiah(perJenis.amplop)}`, '',
    ...daftar.slice(-10).reverse().map((e) => `◉ #${e.id} — ${e.nama} — ${rupiah(e.rupiah)} (${e.jenis}, ${tanggalIndo(e.tanggal)})`),
    ...(daftar.length > 10 ? ['', `_(10 entri terakhir dari ${angka(daftar.length)} entri total)_`] : []),
  ].join('\n');
  return { total, jumlahPemberi, perJenis, jumlah: daftar.length, daftar: salin(daftar).slice().reverse(), teks };
}

/** Hapus satu entri tali kasih berdasar id. @param {unknown} chatId @param {unknown} idEntri @returns {{ dihapus: EntriTalikasih, sisa: number }} */
export function talikasihHapus(chatId, idEntri) {
  const id = cekChatId(chatId);
  const daftar = daftarTalikasih(id);
  if (daftar.length === 0) throw new Error('Buku tali kasih masih kosong — tidak ada yang bisa dihapus.');
  const target = daftar.find((e) => Number(e.id) === Number(idEntri));
  if (!target) throw new Error(`Entri id ${String(idEntri ?? '?')} tidak ditemukan di buku tali kasih.`);
  const sisa = daftar.filter((e) => e !== target);
  talikasihDb[id] = sisa;
  simpanTalikasih();
  return { dihapus: salin(target), sisa: sisa.length };
}

// --- #591 panduan prosesi adat & makna ---

/** @type {Record<string, any>} Bank makna filosofis tiap prosesi adat. */
const BANK_PROSESI = {
  lamaran: { nama: 'Lamaran (pinji)', daerah: 'Umum', makna: 'Penyampaian niat resmi dari pihak pria ke keluarga pihak wanita — menandakan penghormatan kepada keluarga dan pembuka kesepakatan dua keluarga.' },
  seserahan: { nama: 'Seserahan', daerah: 'Umum (Jawa, Sunda, Betawi, dst)', makna: 'Hantaran berupa peralatan hidup, pakaian, buah tangan, dan mahar — lambang keinginan memberi kenyamanan hidup baru, bukan penilaian "kasih" dengan nominal.' },
  akad: { nama: 'Akad nikah', daerah: 'Umum (syariat)', makna: 'Ijab qabul di hadapan wali & dua saksi — sahnya pernikahan secara agama; adat berhenti di sini, syariat yang menentukan.' },
  resepsi: { nama: 'Resepsi', daerah: 'Umum', makna: 'Pengumuman pernikahan kepada kerabat & masyarakat luas (mudah nikaah) — mempermudah pengetahuan umum bahwa keduanya sudah bersuami/istri.' },
  selamatan: { nama: 'Selamatan', daerah: 'Umum (Jawa, Sunda, Madura, dst)', makna: 'Doa bersama memohon keselamatan & kelancaran hidup baru; di sebagian daerah disertai tahlilan atau pengajian.' },
  sungkeman: { nama: 'Sungkeman', daerah: 'Jawa', makna: 'Pengantin bersimpuh mencium lutut/sungging kaki orang tua — wujud rasa terima kasih atas jasa menumbuhkan dan mendidik, sekaligus permohonan restu.' },
  siraman: { nama: 'Siraman', daerah: 'Jawa, Sunda, Madura', makna: 'Penyiraman air bunga ke pengantin — membersihkan diri lahir-batin sebelum memasuki hidup baru; jumlah penyiram (biasanya 7) melambangkan kesempurnaan.' },
  midodareni: { nama: 'Midodareni', daerah: 'Jawa', makna: 'Malam menjelang akad saat pengantin perempuan "dianggap bidadari" — pengantin tidak tampak laki-laki lain; keluarga perempuan menemani dan menasihati.' },
  tepungtawar: { nama: 'Serah tepung tawar', daerah: 'Sunda, Melayu, Bugis, Aceh', makna: 'Menepung-tawari pengantin dengan air bunga & beras ketan — simbol restu, kesuburan, dan harapan hidup tawar (adem, tidak berkonflik).' },
  batagakpenghulu: { nama: 'Batagak penghulu', daerah: 'Minangkabau', makna: 'Upacara menaikkan gelar penghulu suku — penghulu hadir mewakili suku memberi restu; menandakan perkawinan mendapat persetujuan kaum & suku.' },
  mappacci: { nama: 'Mappacci', daerah: 'Bugis, Makassar', makna: 'Pengantin memegang pelepah pacci (pohon sagu) satu per satu dari keluarga — setiap pegangan adalah doa restu dan pengingat tanggung jawab baru.' },
  ngunduhmantu: { nama: 'Ngunduh mantu', daerah: 'Jawa, Sunda', makna: 'Acara mempersilakan pengantin menetap di rumah pihak pria — penanda resmi perpindahan tanggung jawab ke keluarga suami (atau sesuai kesepakatan matrilineal).' },
};
const PROSESI_ALIAS = {
  pinji: 'lamaran', pinang: 'lamaran', melamar: 'lamaran', pinangan: 'lamaran',
  hantaran: 'seserahan', hantarhantaran: 'seserahan', serah: 'seserahan',
  ijab: 'akad', ijabqabul: 'akad', nikah: 'akad', kawin: 'akad',
  walimah: 'resepsi', undangan: 'resepsi',
  tahlilan: 'selamatan', tahlil: 'selamatan', doa: 'selamatan',
  sungkeman: 'sungkeman', sungkem: 'sungkeman',
  siram: 'siraman', siraman: 'siraman', midodareni: 'midodareni', midadareni: 'midodareni',
  tawar: 'tepungtawar', serahtepungtawar: 'tepungtawar', tepungtawar: 'tepungtawar',
  batagak: 'batagakpenghulu', batagakpenghulu: 'batagakpenghulu', penghulu: 'batagakpenghulu',
  mappacci: 'mappacci', acci: 'mappacci',
  ngunduh: 'ngunduhmantu', ngunduhmantu: 'ngunduhmantu', mantu: 'ngunduhmantu',
};
const DAFTAR_PROSESI = Object.values(BANK_PROSESI).map((p) => p.nama).join(', ');

/** Makna filosofis satu prosesi adat pernikahan. @param {unknown} prosesi
 * @returns {{ kunci: string, nama: string, daerah: string, makna: string, teks: string }} */
export function prosesiMakna(prosesi) {
  const { kunci, data } = cariBank(prosesi, 'prosesi adat', BANK_PROSESI, PROSESI_ALIAS, DAFTAR_PROSESI);
  const teks = [
    `📜 *${data.nama}*`,
    `◉ Umum di : ${data.daerah}`,
    `◉ Makna : ${data.makna}`,
    '', `_${DISCLAIMER_ADAT.slice(1, -1)}._`,
  ].join('\n');
  return { kunci, nama: data.nama, daerah: data.daerah, makna: data.makna, teks };
}

// --- #592 template sambutan ketua panitia ---

/** Template sambutan ketua panitia: salam, puji syukur, terima kasih per poin, harapan, penutup. @param {{ acara?: unknown, tempat?: unknown, poinTerimaKasih?: unknown }} [p]
 * @returns {{ acara: string, tempat: string, poinTerimaKasih: string[], teks: string }} */
export function sambutanPanitiaBuat(p = {}) {
  const masukan = p ?? {};
  const acara = String(masukan.acara ?? '').trim();
  if (!acara || acara.length < 3 || acara.length > 80) throw new Error('Nama acara wajib diisi (3-80 karakter).');
  const tempat = String(masukan.tempat ?? '').trim();
  if (tempat.length > 60) throw new Error('Tempat maksimal 60 karakter.');
  const poin = Array.isArray(masukan.poinTerimaKasih) ? masukan.poinTerimaKasih : [];
  if (poin.length > 10) throw new Error('Poin terima kasih maksimal 10 item.');
  const poinBersih = poin.map((x) => String(x ?? '').trim()).filter(Boolean);
  for (const pt of poinBersih) {
    if (pt.length > 100) throw new Error('Setiap poin terima kasih maksimal 100 karakter.');
  }
  const tempatTeks = tempat ? ` di ${tempat}` : '';
  const teks = [
    `Assalamu'alaikum warahmatullahi wabarakatuh.`,
    '', `Alhamdulillah, puji syukur kita panjatkan ke hadirat Allah SWT atas limpahan rahmat dan karunia-Nya sehingga *${acara}*${tempatTeks} dapat berjalan dengan lancar seperti hari ini.`,
    '', 'Shalawat serta salam semoga tercurah kepada junjungan kita Nabi Muhammad SAW, kepada keluarga, sahabat, dan para pengikutnya hingga akhir zaman.',
    '', 'Hadirin yang berbahagia,',
    'Atas nama panitia, izinkan kami menyampaikan terima kasih:',
    ...(poinBersih.length
      ? poinBersih.map((pt, i) => `◉ ${i + 1}. ${pt},`)
      : ['◉ kepada seluruh tamu undangan, pembesar, kerabat, dan pemasok yang telah menyemarakkan acara ini,']),
    '', 'Kami menyadari sambutan dan penyelenggaraan ini masih jauh dari sempurna. Untuk itu, dengan tulus hati kami memohon maaf atas segala kekurangan baik yang disengaja maupun tidak disengaja.',
    '', 'Kami berharap silaturahmi yang telah terjalin hari ini dapat terus berlanjut, dan semoga Allah SWT membalas kebaikan, waktu, tenaga, dan bantuan teman-teman semua dengan pahala yang berlipat ganda.',
    '', 'Akhir kata, selamat melanjutkan acara. Terima kasih.',
    '', 'Wassalamu\'alaikum warahmatullahi wabarakatuh.',
  ].join('\n');
  return { acara, tempat, poinTerimaKasih: poinBersih, teks };
}
