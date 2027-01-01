// Paket game grup ketiga tanpa jaringan: tebak kata bahasa daerah, tebak
// hewan dari ciri, liga musiman + leaderboard, streak harian grup, papan
// skor bebas, teka-teki catur mate in 1, dan duel kuis 1v1. State per chat
// in-memory Map mengikuti pola games-more.js. Dipakai command
// .kata/.hewan/.liga/.streak/.skor/.catur/.duel.

// ── Util bersama ─────────────────────────────────────────────────────

/** Validasi integer dalam rentang; lempar Error bila di luar. */
function angkaDalam(nilai, min, maks, pesan) {
  const n = Number(nilai);
  if (!Number.isInteger(n) || n < min || n > maks) throw new Error(pesan);
  return n;
}

/**
 * Huruf kecil + lipat diakritik, untuk perbandingan jawaban.
 * @param {unknown} teks
 * @returns {string}
 */
function lipatTeks(teks) {
  return String(teks ?? '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

/**
 * Kunci jawaban tanpa spasi/tanda baca.
 * @param {unknown} teks
 * @returns {string}
 */
function kunciKata(teks) {
  return lipatTeks(teks).replace(/[^a-z0-9]/g, '');
}

/**
 * @param {() => number} rand
 * @param {number} panjang
 * @returns {number}
 */
function acakIndeks(rand, panjang) {
  return Math.max(0, Math.min(panjang - 1, Math.floor(rand() * panjang)));
}

/**
 * Acak Fisher-Yates dengan rand terinjeksi.
 * @template T
 * @param {T[]} list
 * @param {() => number} rand
 * @returns {T[]}
 */
function acakUrutan(list, rand) {
  const hasil = [...list];
  for (let i = 0; i < hasil.length - 1; i++) {
    const j = i + acakIndeks(rand, hasil.length - i);
    [hasil[i], hasil[j]] = [hasil[j], hasil[i]];
  }
  return hasil;
}

// ==================== TEBAK KATA BAHASA DAERAH (#285) ====================

/** Nyawa ronde tebak kata daerah. */
export const KATA_DAERAH_NYAWA = 3;

/** @typedef {{ bahasa: 'jawa'|'sunda'|'betawi', kata: string, arti: string }} KataDaerahItem */

/**
 * Bank kata bahasa daerah: petunjuk berupa bahasa asal + arti Indonesia,
 * pemain menjawab kata daerahnya. Arti disusun dari kamus umum bahasa
 * Jawa, Sunda, dan Betawi.
 * @type {KataDaerahItem[]}
 */
export const KATA_DAERAH_BANK = [
  { bahasa: 'jawa', kata: 'banyu', arti: 'air' },
  { bahasa: 'jawa', kata: 'geni', arti: 'api' },
  { bahasa: 'jawa', kata: 'lirih', arti: 'pelan dan lembut' },
  { bahasa: 'jawa', kata: 'cedhak', arti: 'dekat' },
  { bahasa: 'jawa', kata: 'adoh', arti: 'jauh' },
  { bahasa: 'jawa', kata: 'esem', arti: 'keringat' },
  { bahasa: 'jawa', kata: 'mripat', arti: 'mata' },
  { bahasa: 'jawa', kata: 'sirah', arti: 'kepala' },
  { bahasa: 'jawa', kata: 'weteng', arti: 'perut' },
  { bahasa: 'jawa', kata: 'semutu', arti: 'jarum' },
  { bahasa: 'jawa', kata: 'wit', arti: 'pohon' },
  { bahasa: 'jawa', kata: 'lampah', arti: 'jalan (langkah kaki)' },
  { bahasa: 'jawa', kata: 'srèngèngè', arti: 'matahari' },
  { bahasa: 'jawa', kata: 'gendhis', arti: 'gula' },
  { bahasa: 'sunda', kata: 'cai', arti: 'air' },
  { bahasa: 'sunda', kata: 'imah', arti: 'rumah' },
  { bahasa: 'sunda', kata: 'buruan', arti: 'kebun (pekarangan)' },
  { bahasa: 'sunda', kata: 'abdi', arti: 'saya (hamba)' },
  { bahasa: 'sunda', kata: 'maneh', arti: 'kamu' },
  { bahasa: 'sunda', kata: 'hayam', arti: 'ayam' },
  { bahasa: 'sunda', kata: 'caang', arti: 'terang (cahaya)' },
  { bahasa: 'sunda', kata: 'pait', arti: 'pahit' },
  { bahasa: 'sunda', kata: 'leutik', arti: 'kecil' },
  { bahasa: 'sunda', kata: 'badag', arti: 'besar' },
  { bahasa: 'sunda', kata: 'panon', arti: 'mata' },
  { bahasa: 'sunda', kata: 'beuleum', arti: 'bakar (panggang)' },
  { bahasa: 'sunda', kata: 'sagala', arti: 'semua' },
  { bahasa: 'betawi', kata: 'gua', arti: 'saya' },
  { bahasa: 'betawi', kata: 'lu', arti: 'kamu' },
  { bahasa: 'betawi', kata: 'bokap', arti: 'ayah' },
  { bahasa: 'betawi', kata: 'nyokap', arti: 'ibu' },
  { bahasa: 'betawi', kata: 'abang', arti: 'kakak laki-laki' },
  { bahasa: 'betawi', kata: 'keretek', arti: 'rokok' },
  { bahasa: 'betawi', kata: 'entut', arti: 'kentut' },
  { bahasa: 'betawi', kata: 'aban', arti: 'hujan' },
  { bahasa: 'betawi', kata: 'entong', arti: 'tidak ada' },
  { bahasa: 'betawi', kata: 'nyabun', arti: 'mandi' },
  { bahasa: 'betawi', kata: 'sirong', arti: 'gayung' },
  { bahasa: 'betawi', kata: 'pentol', arti: 'bakso' },
];

/** @type {Map<string, { bahasa: string, jawaban: string, arti: string, nyawa: number }>} */
const kataRonde = new Map();

/**
 * Ronde tebak kata daerah baru; satu ronde aktif per chat. Chat menampilkan
 * bahasa asal dan arti Indonesia, peserta menjawab kata daerahnya.
 * @param {string} chatId
 * @param {{ rand?: () => number }} [opts] rand bisa diinjeksi untuk test.
 * @returns {{ bahasa: string, arti: string, nyawa: number }}
 */
export function kataDaerahMulai(chatId, { rand = Math.random } = {}) {
  if (kataRonde.has(chatId)) {
    throw new Error('Masih ada ronde tebak kata daerah aktif. Selesaikan atau hentikan dengan .kata batal.');
  }
  const item = KATA_DAERAH_BANK[acakIndeks(rand, KATA_DAERAH_BANK.length)];
  const sesi = { bahasa: item.bahasa, jawaban: item.kata, arti: item.arti, nyawa: KATA_DAERAH_NYAWA };
  kataRonde.set(chatId, sesi);
  return { bahasa: sesi.bahasa, arti: sesi.arti, nyawa: sesi.nyawa };
}

/**
 * Ronde tebak kata daerah aktif untuk chat (null bila tidak ada).
 * @param {string} chatId
 * @returns {{ bahasa: string, jawaban: string, arti: string, nyawa: number } | null}
 */
export function kataDaerahAktif(chatId) {
  const sesi = kataRonde.get(chatId);
  if (!sesi) return null;
  return { ...sesi };
}

/**
 * Jawab ronde tebak kata daerah. Case-insensitive, diakritik dilipat.
 * Salah mengurangi nyawa; habis 3 nyawa → sesi selesai dan kata dibuka.
 * @param {string} chatId
 * @param {string} teks
 * @returns {{ benar: boolean, selesai: boolean, nyawa?: number, kata?: string, bahasa?: string, arti?: string }}
 */
export function kataDaerahJawab(chatId, teks) {
  const sesi = kataRonde.get(chatId);
  if (!sesi) throw new Error('Tidak ada ronde tebak kata daerah aktif. Mulai dengan .kata.');
  const tebak = kunciKata(teks);
  if (!tebak) throw new Error('Tuliskan kata tebakanmu.');
  if (tebak === kunciKata(sesi.jawaban)) {
    kataRonde.delete(chatId);
    return { benar: true, selesai: true, kata: sesi.jawaban, bahasa: sesi.bahasa, arti: sesi.arti };
  }
  sesi.nyawa -= 1;
  if (sesi.nyawa <= 0) {
    kataRonde.delete(chatId);
    return { benar: false, selesai: true, nyawa: 0, kata: sesi.jawaban, bahasa: sesi.bahasa, arti: sesi.arti };
  }
  return { benar: false, selesai: false, nyawa: sesi.nyawa };
}

/**
 * Batalkan ronde tebak kata daerah dan buka jawabannya (null bila tak ada).
 * @param {string} chatId
 * @returns {{ batal: boolean, kata: string, bahasa: string } | null}
 */
export function kataDaerahBatal(chatId) {
  const sesi = kataRonde.get(chatId);
  if (!sesi) return null;
  kataRonde.delete(chatId);
  return { batal: true, kata: sesi.jawaban, bahasa: sesi.bahasa };
}

// ==================== TEBAK HEWAN DARI CIRI (#286) ====================

/** Nyawa ronde tebak hewan. */
export const HEWAN_NYAWA = 3;

/** @typedef {{ hewan: string, ciri: string[] }} HewanSoal */

/**
 * Bank hewan: ciri dibuka bertahap, satu ciri baru setiap nyawa hilang.
 * Ciri disusun dari fakta umum tiap hewan dan tidak menyebut namanya.
 * @type {HewanSoal[]}
 */
export const HEWAN_BANK = [
  { hewan: 'gajah', ciri: ['Hewan darat terbesar di dunia', 'Punya belalai panjang dan telinga lebar', 'Gadingnya dilindungi dari perburuan'] },
  { hewan: 'jerapah', ciri: ['Lehernya paling panjang di antara hewan darat', 'Bulunya bermotif bercak cokelat', 'Makanannya daun pohon tinggi seperti akasia'] },
  { hewan: 'penguin', ciri: ['Burung yang tidak bisa terbang', 'Jago berenang dengan sayap seperti sirip', 'Hidup di daerah salju dan es'] },
  { hewan: 'unta', ciri: ['Dijuluki kapal padang pasir', 'Punuknya menyimpan lemak cadangan', 'Bisa jalan berhari-hari tanpa minum', 'Bulu tebalnya menahan panas dan dingin'] },
  { hewan: 'lumba-lumba', ciri: ['Mamalia laut yang pintar', 'Berkomunikasi dengan bunyi klik dan siulan', 'Sering melompat di atas permukaan air', 'Berrenang berkelompok'] },
  { hewan: 'kelelawar', ciri: ['Satu-satunya mamalia yang benar-benar terbang', 'Tidur tergantung terbalik di gua', 'Aktif mencari makan pada malam hari', 'Menentukan arah dengan gelombang suara'] },
  { hewan: 'kanguru', ciri: ['Hewan khas Australia', 'Melompat dengan kaki belakang yang kuat', 'Anaknya tinggal di kantong perut induk'] },
  { hewan: 'badak', ciri: ['Cula tumbuh di atas hidungnya', 'Kulitnya tebal seperti perisai', 'Culanya sering diburu secara ilegal'] },
  { hewan: 'bunglon', ciri: ['Kadal yang bisa mengubah warna kulit', 'Dua matanya bisa berputar ke arah berbeda', 'Menangkap serangga dengan lidah panjang'] },
  { hewan: 'kupu-kupu', ciri: ['Serangga bersayap warna-warni', 'Berasal dari ulat lewat metamorfosis', 'Terbang aktif pada siang hari', 'Menyedot nektar bunga'] },
  { hewan: 'paus biru', ciri: ['Hewan terbesar yang pernah ada di bumi', 'Jantungnya sebesar mobil kecil', 'Panjang tubuhnya bisa melebihi 30 meter'] },
  { hewan: 'landak', ciri: ['Tubuhnya tertutup duri tajam', 'Menggulung badan saat terancam musuh', 'Aktif mencari makan pada malam hari'] },
  { hewan: 'siput', ciri: ['Gerakannya sangat lambat', 'Membawa rumah berpilin di punggung', 'Jejak jalannya licin karena lendir'] },
  { hewan: 'burung hantu', ciri: ['Burung pemangsa yang aktif malam hari', 'Kepalanya bisa menoleh hampir ke belakang', 'Terbang nyaris tanpa bersuara'] },
  { hewan: 'kuda nil', ciri: ['Tubuh gemuk hidup di sungai dan danau', 'Mulutnya bisa membuka sangat lebar', 'Keringatnya berwarna kemerahan'] },
  { hewan: 'buaya', ciri: ['Reptil besar pemangsa di sungai dan rawa', 'Mata dan lubang hidungnya di atas kepala', 'Mengubur telur di pasir tepi sungai'] },
  { hewan: 'capung', ciri: ['Sayapnya empat dan bening', 'Sering melayang di atas kolam dan sawah', 'Matanya hampir menutupi seluruh kepala'] },
  { hewan: 'koala', ciri: ['Hewan berkantong dari Australia', 'Makanannya hampir hanya daun eukaliptus', 'Bisa tidur sampai 20 jam sehari'] },
  { hewan: 'kurakura', ciri: ['Tubuhnya berlindung dalam cangkang keras', 'Masuk ke dalam cangkang saat terganggu', 'Umurnya bisa mencapai ratusan tahun'] },
  { hewan: 'rubah', ciri: ['Ekornya panjang dan lebat', 'Pemangsa kecil yang cerdik', 'Berburu pada senja dan malam hari', 'Telinganya runcing, pendengarannya tajam'] },
  { hewan: 'kelinci', ciri: ['Telinganya panjang dan berdiri', 'Kaki belakangnya kuat untuk melompat', 'Gigi depannya tumbuh terus seumur hidup'] },
  { hewan: 'beruang kutub', ciri: ['Bulurnya tampak putih', 'Hidup di kawasan kutub utara', 'Memangsa anjing laut di tepi es', 'Kulit aslinya berwarna hitam'] },
  { hewan: 'merak', ciri: ['Ekornya jantan mengembang seperti kipas', 'Bulu jantannya biru mengkilap', 'Menjadi burung nasional India'] },
];

/** @type {Map<string, { jawaban: string, ciri: string[], nyawa: number, petunjukKe: number }>} */
const hewanRonde = new Map();

/**
 * Ronde tebak hewan baru; satu ronde aktif per chat. Ciri pertama
 * ditampilkan, ciri berikut terbuka tiap jawaban salah.
 * @param {string} chatId
 * @param {{ rand?: () => number }} [opts] rand bisa diinjeksi untuk test.
 * @returns {{ petunjuk: string, petunjukKe: number, totalPetunjuk: number, nyawa: number }}
 */
export function hewanMulai(chatId, { rand = Math.random } = {}) {
  if (hewanRonde.has(chatId)) {
    throw new Error('Masih ada ronde tebak hewan aktif. Selesaikan atau hentikan dengan .hewan batal.');
  }
  const soal = HEWAN_BANK[acakIndeks(rand, HEWAN_BANK.length)];
  const sesi = { jawaban: soal.hewan, ciri: [...soal.ciri], nyawa: HEWAN_NYAWA, petunjukKe: 1 };
  hewanRonde.set(chatId, sesi);
  return { petunjuk: sesi.ciri[0], petunjukKe: 1, totalPetunjuk: sesi.ciri.length, nyawa: sesi.nyawa };
}

/**
 * Ronde tebak hewan aktif untuk chat (null bila tidak ada).
 * @param {string} chatId
 * @returns {{ jawaban: string, ciri: string[], nyawa: number, petunjukKe: number } | null}
 */
export function hewanAktif(chatId) {
  const sesi = hewanRonde.get(chatId);
  if (!sesi) return null;
  return { jawaban: sesi.jawaban, ciri: [...sesi.ciri], nyawa: sesi.nyawa, petunjukKe: sesi.petunjukKe };
}

/**
 * Jawab ronde tebak hewan; jawaban diterima case-insensitive dan dilipat
 * diakritiknya. Salah mengurangi nyawa dan membuka ciri berikutnya.
 * @param {string} chatId
 * @param {string} teks
 * @returns {{ benar: boolean, selesai: boolean, nyawa?: number, petunjukKe?: number, petunjuk?: string, hewan?: string, ciri?: string[] }}
 */
export function hewanJawab(chatId, teks) {
  const sesi = hewanRonde.get(chatId);
  if (!sesi) throw new Error('Tidak ada ronde tebak hewan aktif. Mulai dengan .hewan.');
  const tebak = kunciKata(teks);
  if (!tebak) throw new Error('Tuliskan nama hewan tebakanmu.');
  if (tebak === kunciKata(sesi.jawaban)) {
    hewanRonde.delete(chatId);
    return { benar: true, selesai: true, hewan: sesi.jawaban, ciri: [...sesi.ciri], petunjukKe: sesi.petunjukKe };
  }
  sesi.nyawa -= 1;
  if (sesi.nyawa <= 0) {
    hewanRonde.delete(chatId);
    return { benar: false, selesai: true, nyawa: 0, hewan: sesi.jawaban, ciri: [...sesi.ciri], petunjukKe: sesi.petunjukKe };
  }
  if (sesi.petunjukKe < sesi.ciri.length) sesi.petunjukKe += 1;
  return {
    benar: false,
    selesai: false,
    nyawa: sesi.nyawa,
    petunjukKe: sesi.petunjukKe,
    petunjuk: sesi.ciri[sesi.petunjukKe - 1],
  };
}

/**
 * Batalkan ronde tebak hewan dan buka jawabannya (null bila tak ada).
 * @param {string} chatId
 * @returns {{ batal: boolean, hewan: string } | null}
 */
export function hewanBatal(chatId) {
  const sesi = hewanRonde.get(chatId);
  if (!sesi) return null;
  hewanRonde.delete(chatId);
  return { batal: true, hewan: sesi.jawaban };
}

// ==================== LIGA MUSIMAN & LEADERBOARD (#288) ====================

/** Durasi bawaan satu musim liga (hari). */
export const LIGA_DURASI_BAWAAN = 30;

/** Batas poin yang boleh dicatat sekali catat. */
export const LIGA_POIN_MIN = -100;
export const LIGA_POIN_MAKS = 100;

/**
 * @typedef {Object} LigaMember
 * @property {number} poin Total poin musim berjalan.
 * @property {number[]} riwayat Semua catatan poin, urut waktu.
 */

/**
 * @typedef {Object} LigaMusim
 * @property {string} nama
 * @property {number} mulaiMs
 * @property {number} akhirMs
 * @property {Map<number, LigaMember>} anggota
 */

/**
 * @typedef {Object} LigaArsip
 * @property {string} nama Nama musim yang sudah ditutup.
 * @property {number|null} juara Nomor juara (null bila tanpa peserta).
 * @property {number} poin Poin juara.
 * @property {number} pemain Jumlah peserta musim itu.
 */

/**
 * @typedef {Object} LigaState
 * @property {LigaMusim | null} musim
 * @property {LigaArsip | null} arsip Juara musim terakhir yang ditutup.
 */

/** @type {Map<string, LigaState>} */
const ligaChat = new Map();

/**
 * @param {string} chatId
 * @returns {LigaState}
 */
function ambilLiga(chatId) {
  let state = ligaChat.get(chatId);
  if (!state) {
    state = { musim: null, arsip: null };
    ligaChat.set(chatId, state);
  }
  return state;
}

/**
 * @param {Map<number, LigaMember>} anggota
 * @returns {Array<{ nomor: number, poin: number, main: number }>}
 */
function urutLiga(anggota) {
  return [...anggota.entries()]
    .map(([nomor, m]) => ({ nomor, poin: m.poin, main: m.riwayat.length }))
    .sort((a, b) => b.poin - a.poin || a.nomor - b.nomor);
}

/**
 * Buka musim liga baru untuk chat; satu musim aktif per chat.
 * @param {string} chatId
 * @param {{ nama?: string, hari?: number }} [opts] hari = durasi musim, bawaan 30.
 * @returns {{ nama: string, hari: number, pemain: number }}
 */
export function ligaMulai(chatId, { nama = 'Musim 1', hari = LIGA_DURASI_BAWAAN } = {}) {
  const namaBersih = String(nama ?? '').trim();
  if (!namaBersih) throw new Error('Nama musim wajib diisi. Contoh: .liga mulai Liga Gabut');
  if (namaBersih.length > 40) throw new Error('Nama musim maksimal 40 karakter.');
  const durasi = angkaDalam(hari, 1, 365, 'Durasi musim harus angka 1-365 hari.');
  const state = ambilLiga(chatId);
  if (state.musim) {
    throw new Error('Masih ada musim liga aktif. Tutup dulu dengan .liga akhiri.');
  }
  const kini = Date.now();
  state.musim = { nama: namaBersih, mulaiMs: kini, akhirMs: kini + durasi * 86_400_000, anggota: new Map() };
  return { nama: namaBersih, hari: durasi, pemain: 0 };
}

/**
 * Catat poin satu anggota pada musim aktif. Anggota baru otomatis terdaftar.
 * @param {string} chatId
 * @param {number} nomor Nomor pemain 1-999.
 * @param {number} poin Integer -100..100, boleh minus untuk penalti.
 * @returns {{ nomor: number, poin: number, total: number, catatan: number, pemain: number }}
 */
export function ligaCatat(chatId, nomor, poin) {
  const state = ambilLiga(chatId);
  if (!state.musim) throw new Error('Belum ada musim liga aktif. Mulai dengan .liga mulai.');
  const n = angkaDalam(nomor, 1, 999, 'Nomor pemain harus angka 1-999.');
  const tambah = angkaDalam(
    poin,
    LIGA_POIN_MIN,
    LIGA_POIN_MAKS,
    `Poin harus angka bulat ${LIGA_POIN_MIN} sampai ${LIGA_POIN_MAKS}.`,
  );
  const member = state.musim.anggota.get(n) ?? { poin: 0, riwayat: [] };
  member.poin += tambah;
  member.riwayat.push(tambah);
  state.musim.anggota.set(n, member);
  return { nomor: n, poin: tambah, total: member.poin, catatan: member.riwayat.length, pemain: state.musim.anggota.size };
}

/**
 * Leaderboard musim aktif, terurut poin tertinggi; seri diurut nomor naik.
 * @param {string} chatId
 * @param {number} [n] Jumlah baris, bawaan 10 (1-100).
 * @returns {Array<{ peringkat: number, nomor: number, poin: number, main: number }>}
 */
export function ligaTop(chatId, n = 10) {
  const state = ambilLiga(chatId);
  if (!state.musim) throw new Error('Belum ada musim liga aktif. Mulai dengan .liga mulai.');
  const jumlah = angkaDalam(n, 1, 100, 'Jumlah peringkat harus angka 1-100.');
  return urutLiga(state.musim.anggota)
    .slice(0, jumlah)
    .map((b, i) => ({ peringkat: i + 1, nomor: b.nomor, poin: b.poin, main: b.main }));
}

/**
 * Tutup musim aktif: umumkan juara, simpan arsip di state chat, lalu reset
 * musim agar musim baru bisa dibuka.
 * @param {string} chatId
 * @returns {{ nama: string, juara: number|null, poin: number, pemain: number }}
 */
export function ligaAkhiri(chatId) {
  const state = ambilLiga(chatId);
  if (!state.musim) throw new Error('Belum ada musim liga aktif. Mulai dengan .liga mulai.');
  const { nama, anggota } = state.musim;
  const pemain = anggota.size;
  const puncak = urutLiga(anggota)[0] ?? null;
  state.arsip = { nama, juara: puncak ? puncak.nomor : null, poin: puncak ? puncak.poin : 0, pemain };
  state.musim = null;
  return { nama, juara: state.arsip.juara, poin: state.arsip.poin, pemain };
}

/**
 * Ringkasan liga chat: musim aktif, kandidat terdepan, dan juara terakhir.
 * @param {string} chatId
 * @returns {string}
 */
export function ligaStatus(chatId) {
  const state = ligaChat.get(chatId);
  if (!state || !state.musim) {
    const arsip = state?.arsip;
    if (!arsip) return 'Belum ada musim liga aktif. Mulai dengan .liga mulai.';
    return `Belum ada musim liga aktif. Mulai dengan .liga mulai.\n◉ Juara terakhir (${arsip.nama}): P${arsip.juara ?? '-'} ${arsip.poin} poin, ${arsip.pemain} pemain`;
  }
  const { musim } = state;
  const sisaHari = Math.max(0, Math.ceil((musim.akhirMs - Date.now()) / 86_400_000));
  const puncak = urutLiga(musim.anggota).slice(0, 3)
    .map((b) => `P${b.nomor} (${b.poin})`)
    .join(', ');
  const barisArsip = state.arsip
    ? `\n◉ Juara terakhir (${state.arsip.nama}): P${state.arsip.juara ?? '-'} ${state.arsip.poin} poin`
    : '';
  return [
    `🏆 *Liga ${musim.nama}* — sisa ${sisaHari} hari`,
    `◉ Pemain: ${musim.anggota.size}`,
    `◉ Terdepan: ${puncak || 'belum ada catatan'}`,
  ].join('\n') + barisArsip;
}

// ==================== TANTANGAN HARIAN & STREAK GRUP (#289) ====================

/** Offset WIB terhadap UTC (jam). */
export const STREAK_ZONA_WAKTU = 7;

/** Batas member papan streak per chat. */
export const STREAK_MAKS_MEMBER = 200;

/** Batas atas nomor pemain. */
export const STREAK_NOMOR_MAKS = 999;

/**
 * @typedef {Object} StreakMember
 * @property {number} streak Streak berjalan (hari berturut-turut).
 * @property {number} maks Rekor streak terpanjang.
 * @property {number} total Jumlah hari catat sepanjang waktu.
 * @property {string|null} terakhir Tanggal WIB catatan terakhir (YYYY-MM-DD).
 */

/** @type {Map<string, Map<number, StreakMember>>} */
const streakChat = new Map();

/**
 * Tanggal kalender WIB (YYYY-MM-DD) dari sebuah waktu.
 * @param {number} ms
 * @returns {string}
 */
function hariWib(ms) {
  return new Date(ms + STREAK_ZONA_WAKTU * 3_600_000).toISOString().slice(0, 10);
}

/**
 * Selisih hari kalender antara dua tanggal YYYY-MM-DD.
 * @param {string} dari
 * @param {string} ke
 * @returns {number}
 */
function bedaHari(dari, ke) {
  return Math.round((Date.parse(`${ke}T00:00:00Z`) - Date.parse(`${dari}T00:00:00Z`)) / 86_400_000);
}

/**
 * Catat keikutsertaan tantangan harian satu member. Streak naik bila hari
 * WIB berbeda tepat satu hari dari catatan terakhir; gap lebih dari satu
 * hari memutus streak (reset ke 1); hari yang sama ditolak.
 * @param {string} chatId
 * @param {number} nomor Nomor pemain 1-999.
 * @param {number} [now] Waktu kini dalam ms; bisa diinjeksi untuk test.
 * @returns {{ nomor: number, streak: number, maks: number, total: number, hari: string, lanjut: boolean }}
 */
export function streakCatat(chatId, nomor, now = Date.now()) {
  const n = angkaDalam(nomor, 1, STREAK_NOMOR_MAKS, `Nomor pemain harus angka 1-${STREAK_NOMOR_MAKS}.`);
  const waktu = Number(now);
  if (!Number.isFinite(waktu)) throw new Error('Waktu tidak valid.');
  let members = streakChat.get(chatId);
  if (!members) {
    members = new Map();
    streakChat.set(chatId, members);
  }
  if (!members.has(n) && members.size >= STREAK_MAKS_MEMBER) {
    throw new Error(`Papan streak grup penuh (maks ${STREAK_MAKS_MEMBER} member).`);
  }
  const hari = hariWib(waktu);
  const m = members.get(n) ?? { streak: 0, maks: 0, total: 0, terakhir: null };
  if (m.terakhir === hari) {
    throw new Error(`Nomor ${n} sudah catat hari ini (${hari}, streak ${m.streak}). Kembali besok.`);
  }
  let lanjut = false;
  if (m.terakhir) {
    const gap = bedaHari(m.terakhir, hari);
    if (gap < 0) throw new Error('Waktu catatan lebih tua dari catatan terakhir.');
    if (gap === 1) {
      m.streak += 1;
      lanjut = true;
    } else {
      m.streak = 1;
    }
  } else {
    m.streak = 1;
  }
  m.terakhir = hari;
  m.total += 1;
  if (m.streak > m.maks) m.maks = m.streak;
  members.set(n, m);
  return { nomor: n, streak: m.streak, maks: m.maks, total: m.total, hari, lanjut };
}

/**
 * Peringkat streak grup, terurut streak terpanjang; seri diurut rekor maks,
 * lalu nomor naik.
 * @param {string} chatId
 * @param {number} [n] Jumlah baris, bawaan 10 (1-100).
 * @returns {Array<{ peringkat: number, nomor: number, streak: number, maks: number, total: number }>}
 */
export function streakTop(chatId, n = 10) {
  const jumlah = angkaDalam(n, 1, 100, 'Jumlah peringkat harus angka 1-100.');
  const members = streakChat.get(chatId);
  if (!members) return [];
  return [...members.entries()]
    .map(([nomor, m]) => ({ nomor, streak: m.streak, maks: m.maks, total: m.total }))
    .sort((a, b) => b.streak - a.streak || b.maks - a.maks || a.nomor - b.nomor)
    .slice(0, jumlah)
    .map((b, i) => ({ peringkat: i + 1, ...b }));
}

// ==================== PAPAN SKOR GAME GRUP (#290) ====================

/** Batas panjang nama game. */
export const SKOR_NAMA_MAKS = 20;

/** Batas jumlah game berpapan skor per chat. */
export const SKOR_GAME_MAKS = 10;

/** Batas atas nomor pemain. */
export const SKOR_NOMOR_MAKS = 999;

/** Batas nilai skor satu entri. */
export const SKOR_NILAI_MAKS = 1_000_000_000;

/**
 * @typedef {Object} SkorGame
 * @property {string} nama Nama game seperti yang pertama kali diset.
 * @property {Map<number, number>} nilai Skor per nomor pemain.
 */

/** @type {Map<string, Map<string, SkorGame>>} */
const skorChat = new Map();

/**
 * Kunci papan skor dari nama game (case-insensitive).
 * @param {string} namaGame
 * @returns {{ kunci: string, nama: string }}
 */
function kunciGame(namaGame) {
  const nama = String(namaGame ?? '').trim();
  if (!nama) throw new Error('Nama game wajib diisi. Contoh: .skor set catur 1 15');
  if (nama.length > SKOR_NAMA_MAKS) throw new Error(`Nama game maksimal ${SKOR_NAMA_MAKS} karakter.`);
  return { kunci: nama.toLowerCase(), nama };
}

/**
 * @param {string} chatId
 * @returns {Map<string, SkorGame>}
 */
function ambilSkor(chatId) {
  let games = skorChat.get(chatId);
  if (!games) {
    games = new Map();
    skorChat.set(chatId, games);
  }
  return games;
}

/**
 * Set (menimpa) skor satu pemain pada papan game tertentu. Nama game bebas
 * (case-insensitive, maks 20 karakter); papan game baru dibuat otomatis
 * sampai batas 10 game per chat.
 * @param {string} chatId
 * @param {string} namaGame
 * @param {number} nomor Nomor pemain 1-999.
 * @param {number} skor Integer -1000000000..1000000000.
 * @returns {{ nama: string, nomor: number, skor: number, pemain: number }}
 */
export function skorSet(chatId, namaGame, nomor, skor) {
  const { kunci, nama } = kunciGame(namaGame);
  const n = angkaDalam(nomor, 1, SKOR_NOMOR_MAKS, `Nomor pemain harus angka 1-${SKOR_NOMOR_MAKS}.`);
  const nilai = angkaDalam(
    skor,
    -SKOR_NILAI_MAKS,
    SKOR_NILAI_MAKS,
    `Skor harus angka bulat -${SKOR_NILAI_MAKS} sampai ${SKOR_NILAI_MAKS}.`,
  );
  const games = ambilSkor(chatId);
  let game = games.get(kunci);
  if (!game) {
    if (games.size >= SKOR_GAME_MAKS) {
      throw new Error(`Maksimal ${SKOR_GAME_MAKS} papan skor game per chat. Reset dulu dengan .skor reset <game>.`);
    }
    game = { nama, nilai: new Map() };
    games.set(kunci, game);
  }
  game.nilai.set(n, nilai);
  return { nama: game.nama, nomor: n, skor: nilai, pemain: game.nilai.size };
}

/**
 * Peringkat satu papan skor game, terurut skor tertinggi; seri diurut nomor
 * naik.
 * @param {string} chatId
 * @param {string} namaGame
 * @param {number} [n] Jumlah baris, bawaan 10 (1-100).
 * @returns {Array<{ peringkat: number, nomor: number, skor: number }>}
 */
export function skorTop(chatId, namaGame, n = 10) {
  const { kunci, nama } = kunciGame(namaGame);
  const jumlah = angkaDalam(n, 1, 100, 'Jumlah peringkat harus angka 1-100.');
  const game = ambilSkor(chatId).get(kunci);
  if (!game) {
    throw new Error(`Belum ada papan skor untuk game "${nama}". Mulai dengan .skor set ${nama} <nomor> <skor>.`);
  }
  return [...game.nilai.entries()]
    .map(([nomor, skor]) => ({ nomor, skor }))
    .sort((a, b) => b.skor - a.skor || a.nomor - b.nomor)
    .slice(0, jumlah)
    .map((b, i) => ({ peringkat: i + 1, ...b }));
}

/**
 * Reset papan skor: satu game bila nama disebut, semua game bila tidak.
 * @param {string} chatId
 * @param {string} [namaGame]
 * @returns {{ dihapus: string, jumlah: number }}
 */
export function skorReset(chatId, namaGame) {
  const games = ambilSkor(chatId);
  if (namaGame === undefined || namaGame === null || String(namaGame).trim() === '') {
    if (games.size === 0) throw new Error('Tidak ada papan skor di chat ini.');
    const jumlah = games.size;
    games.clear();
    return { dihapus: 'semua', jumlah };
  }
  const { kunci, nama } = kunciGame(namaGame);
  const game = games.get(kunci);
  if (!game) throw new Error(`Tidak ada papan skor game "${nama}" di chat ini.`);
  const jumlah = game.nilai.size;
  games.delete(kunci);
  return { dihapus: game.nama, jumlah };
}

// ==================== TEKA-TEKI CATUR MATE IN 1 (#291) ====================

/** Jumlah percobaan menjawab satu teka-teki catur. */
export const CATUR_PERCOBAAN = 2;

/** @typedef {{ fen: string, solusi: string, deskripsi: string }} CaturSoal */

/**
 * Bank posisi mate in 1. Semua FEN memakai giliran putih kecuali skakmat
 * bodoh (giliran hitam); solusi memakai notasi UCI petak asal-tujuan.
 * Posisi diverifikasi mate oleh test (generator + deteksi skakmat mini).
 * @type {CaturSoal[]}
 */
export const CATUR_BANK = [
  { fen: '6k1/5ppp/8/8/8/8/8/4R1K1 w - - 0 1', solusi: 'e1e8', deskripsi: 'Skakmat belakang baris: benteng masuk ke petak delapan, tiga pion menutup raja sendiri.' },
  { fen: '7k/8/6K1/8/8/3Q4/8/8 w - - 0 1', solusi: 'd3d8', deskripsi: 'Ratu memindai baris delapan; raja putih memagari petak pelarian g7 dan h7.' },
  { fen: '6rk/6pp/8/6N1/8/8/8/6K1 w - - 0 1', solusi: 'g5f7', deskripsi: 'Skakmat sesak: raja hitam terkurung benteng dan dua pionnya sendiri.' },
  { fen: 'k7/7R/8/8/8/8/8/3R2K1 w - - 0 1', solusi: 'd1d8', deskripsi: 'Dua benteng main tangga: satu memotong baris tujuh, satu menutup baris delapan.' },
  { fen: '6k1/5ppp/8/8/2Q5/8/8/K7 w - - 0 1', solusi: 'c4c8', deskripsi: 'Ratu masuk lewat kolom c ke baris belakang; benteng pion menahan raja.' },
  { fen: 'r5k1/5ppp/8/8/8/6Q1/1B6/6K1 w - - 0 1', solusi: 'g3g7', deskripsi: 'Ratu mengambil pion g7 ditopang ganda bishop panjang; benteng hitam kejauhan.' },
  { fen: '7k/R7/5N2/8/8/8/8/6K1 w - - 0 1', solusi: 'a7h7', deskripsi: 'Skakmat Arab: kuda menjaga g8 sekaligus menopang benteng di h7.' },
  { fen: '7k/8/6K1/8/8/8/8/1Q6 w - - 0 1', solusi: 'b1b8', deskripsi: 'Ratu menutup baris delapan, raja menahan dua petak pelarian.' },
  { fen: '6k1/5p1p/5K2/8/8/8/8/3R4 w - - 0 1', solusi: 'd1d8', deskripsi: 'Raja putih mengunci petak g7, benteng menutup baris belakang.' },
  { fen: 'rnbqkbnr/pppp1ppp/8/4p3/6P1/5P2/PPPPP2P/RNBQKBNR b - g3 0 2', solusi: 'd8h4', deskripsi: 'Skakmat bodoh: dua pion putih membuka diagonal datangnya ratu hitam.' },
];

const CATUR_SIMBOL = {
  k: '♚', q: '♛', r: '♜', b: '♝', n: '♞', p: '♟',
  K: '♔', Q: '♕', R: '♖', B: '♗', N: '♘', P: '♙',
};

/** @type {Map<string, { fen: string, solusi: string, deskripsi: string, percobaan: number }>} */
const caturRonde = new Map();

/**
 * Baca bagian papan FEN menjadi 8 baris × 8 petak; Error bila bentuk rusak.
 * @param {string} fen
 * @returns {string[][]}
 */
function bacaPapanFen(fen) {
  const papan = String(fen ?? '').trim().split(/\s+/)[0].split('/').map((baris) => {
    const sel = [];
    for (const ch of baris) {
      if (ch >= '1' && ch <= '8') {
        for (let i = 0; i < Number(ch); i++) sel.push('.');
      } else if (CATUR_SIMBOL[ch]) {
        sel.push(ch);
      } else {
        throw new Error('Posisi FEN tidak valid.');
      }
    }
    return sel;
  });
  if (papan.length !== 8 || papan.some((b) => b.length !== 8)) {
    throw new Error('Posisi FEN tidak valid.');
  }
  return papan;
}

/**
 * Diagram unicode 8x8 dari FEN: bidak putih ♔♕♖♗♘♙, hitam ♚♛♜♝♞♟,
 * petak kosong tanda ·.
 * @param {string} fen
 * @returns {string}
 */
export function caturDiagram(fen) {
  return bacaPapanFen(fen)
    .map((baris) => baris.map((p) => CATUR_SIMBOL[p] ?? '·').join(' '))
    .join('\n');
}

/**
 * Teka-teki catur baru untuk chat; satu ronde aktif per chat. Menampilkan
 * FEN dan diagram; peserta menjawab langkah mate (mis. e2e4).
 * @param {string} chatId
 * @param {{ rand?: () => number }} [opts] rand bisa diinjeksi untuk test.
 * @returns {{ fen: string, diagram: string, deskripsi: string, percobaan: number }}
 */
export function caturMulai(chatId, { rand = Math.random } = {}) {
  if (caturRonde.has(chatId)) {
    throw new Error('Masih ada teka-teki catur aktif. Jawab dengan .catur <langkah> atau berhenti dengan .catur batal.');
  }
  const soal = CATUR_BANK[acakIndeks(rand, CATUR_BANK.length)];
  const sesi = { fen: soal.fen, solusi: soal.solusi.toLowerCase(), deskripsi: soal.deskripsi, percobaan: CATUR_PERCOBAAN };
  caturRonde.set(chatId, sesi);
  return { fen: sesi.fen, diagram: caturDiagram(sesi.fen), deskripsi: sesi.deskripsi, percobaan: sesi.percobaan };
}

/**
 * Jawab teka-teki catur. Format diterima: e2e4, E2-E4, "e2 e4", plus akhiran
 * promosi (mis. e7e8q). Salah dua kali → solusi dibuka dan sesi selesai.
 * @param {string} chatId
 * @param {string} langkah
 * @returns {{ benar: boolean, selesai: boolean, percobaan?: number, sisa?: number, solusi?: string, deskripsi?: string, langkah?: string }}
 */
export function caturJawab(chatId, langkah) {
  const sesi = caturRonde.get(chatId);
  if (!sesi) throw new Error('Tidak ada teka-teki catur aktif. Mulai dengan .catur.');
  const normal = String(langkah ?? '').trim().toLowerCase().replace(/[\s\-x]/g, '');
  if (!/^([a-h][1-8])([a-h][1-8])([qrbn])?$/.test(normal)) {
    throw new Error('Format langkah harus notasi petak seperti e2e4 (4-5 karakter).');
  }
  if (normal === sesi.solusi || normal.slice(0, 4) === sesi.solusi) {
    caturRonde.delete(chatId);
    return { benar: true, selesai: true, solusi: sesi.solusi, deskripsi: sesi.deskripsi, langkah: sesi.solusi };
  }
  sesi.percobaan -= 1;
  if (sesi.percobaan <= 0) {
    caturRonde.delete(chatId);
    return { benar: false, selesai: true, percobaan: 0, solusi: sesi.solusi, deskripsi: sesi.deskripsi };
  }
  return { benar: false, selesai: false, percobaan: sesi.percobaan, sisa: sesi.percobaan };
}

/**
 * Batalkan teka-teki catur dan buka solusinya (null bila tak ada ronde).
 * @param {string} chatId
 * @returns {{ batal: boolean, solusi: string, deskripsi: string } | null}
 */
export function caturBatal(chatId) {
  const sesi = caturRonde.get(chatId);
  if (!sesi) return null;
  caturRonde.delete(chatId);
  return { batal: true, solusi: sesi.solusi, deskripsi: sesi.deskripsi };
}

// ==================== DUEL KUIS 1V1 (#292) ====================

/** Jumlah soal satu duel. */
export const DUEL_TOTAL_SOAL = 10;

/** Poin untuk satu jawaban benar duel. */
export const DUEL_POIN_BENAR = 10;

/** Batas atas nomor pemain duel. */
export const DUEL_NOMOR_MAKS = 999;

/** @typedef {{ tanya: string, opsi: string[], kunci: number }} DuelSoal */

/**
 * Bank soal duel: pengetahuan umum ringan pilihan ganda A-D.
 * @type {DuelSoal[]}
 */
export const DUEL_BANK = [
  { tanya: 'Ibu kota Indonesia adalah...', opsi: ['Jakarta', 'Bandung', 'Surabaya', 'Medan'], kunci: 0 },
  { tanya: 'Planet yang paling dekat dengan Matahari adalah...', opsi: ['Venus', 'Merkurius', 'Bumi', 'Mars'], kunci: 1 },
  { tanya: 'Hewan darat tercepat di dunia adalah...', opsi: ['Singa', 'Kuda', 'Cheetah', 'Antelop'], kunci: 2 },
  { tanya: 'Rumus kimia air adalah...', opsi: ['CO2', 'O2', 'NaCl', 'H2O'], kunci: 3 },
  { tanya: 'Sebuah persegi memiliki sisi sebanyak...', opsi: ['3', '4', '5', '6'], kunci: 1 },
  { tanya: 'Gunung tertinggi di Indonesia adalah...', opsi: ['Puncak Jaya', 'Gunung Semeru', 'Gunung Rinjani', 'Gunung Kerinci'], kunci: 0 },
  { tanya: 'Sungai terpanjang di Indonesia adalah...', opsi: ['Bengawan Solo', 'Sungai Mahakam', 'Sungai Kapuas', 'Sungai Musi'], kunci: 2 },
  { tanya: 'Alat pernapasan ikan adalah...', opsi: ['Insang', 'Paru-paru', 'Kulit', 'Trakea'], kunci: 0 },
  { tanya: 'Alat musik angklung berasal dari...', opsi: ['Jawa Tengah', 'Jawa Barat', 'Bali', 'Sumatera Utara'], kunci: 1 },
  { tanya: 'Satu kilometer sama dengan...', opsi: ['100 meter', '500 meter', '1.000 meter', '10.000 meter'], kunci: 2 },
  { tanya: 'Puspa bangsa (bunga nasional) Indonesia adalah...', opsi: ['Mawar', 'Anggrek bulan', 'Melati', 'Sakura'], kunci: 2 },
  { tanya: 'Planet yang dijuluki planet merah adalah...', opsi: ['Mars', 'Jupiter', 'Saturnus', 'Venus'], kunci: 0 },
  { tanya: 'Hasil dari 15 x 4 adalah...', opsi: ['45', '60', '55', '65'], kunci: 1 },
  { tanya: 'Pulau terbesar di Indonesia adalah...', opsi: ['Sumatera', 'Jawa', 'Sulawesi', 'Kalimantan'], kunci: 3 },
  { tanya: 'Indonesia memproklamasikan kemerdekaannya pada tahun...', opsi: ['1942', '1945', '1948', '1950'], kunci: 1 },
  { tanya: 'Hewan pemakan tumbuhan disebut...', opsi: ['Karnivora', 'Omnivora', 'Insektivora', 'Herbivora'], kunci: 3 },
  { tanya: 'Mata uang negara Jepang adalah...', opsi: ['Won', 'Yen', 'Yuan', 'Baht'], kunci: 1 },
  { tanya: 'Dalam satu tahun kabisat jumlah harinya...', opsi: ['364', '365', '366', '367'], kunci: 2 },
  { tanya: 'Satelit alami planet Bumi adalah...', opsi: ['Bulan', 'Matahari', 'Mars', 'Phobos'], kunci: 0 },
  { tanya: 'Air murni membeku pada suhu...', opsi: ['0 derajat Celsius', '4 derajat Celsius', '50 derajat Celsius', '100 derajat Celsius'], kunci: 0 },
  { tanya: 'Proses tumbuhan membuat makanan dengan bantuan cahaya matahari disebut...', opsi: ['Respirasi', 'Fotosintesis', 'Transpirasi', 'Evaporasi'], kunci: 1 },
  { tanya: 'Benua terluas di dunia adalah...', opsi: ['Afrika', 'Amerika', 'Asia', 'Eropa'], kunci: 2 },
  { tanya: 'Ibu kota Provinsi Jawa Barat adalah...', opsi: ['Bandung', 'Semarang', 'Surabaya', 'Serang'], kunci: 0 },
  { tanya: 'Lambang negara Indonesia berbentuk burung...', opsi: ['Elang', 'Garuda', 'Rajawali', 'Alap-alap'], kunci: 1 },
];

/**
 * @typedef {Object} DuelSesi
 * @property {number} a Nomor pemain A.
 * @property {number} b Nomor pemain B.
 * @property {DuelSoal[]} soal
 * @property {number} idx Indeks soal berjalan.
 * @property {number} skorA
 * @property {number} skorB
 * @property {boolean} jawabA Sudah menjawab soal berjalan.
 * @property {boolean} jawabB
 */

/** @type {Map<string, DuelSesi>} */
const duelSesi = new Map();

/**
 * @param {DuelSesi} sesi
 * @returns {{ nomor: number, total: number, tanya: string, opsi: string[] }}
 */
function tampilDuel(sesi) {
  const soal = sesi.soal[sesi.idx];
  return { nomor: sesi.idx + 1, total: sesi.soal.length, tanya: soal.tanya, opsi: [...soal.opsi] };
}

/**
 * Duel kuis 1v1 baru untuk chat; satu duel aktif per chat. Keduanya menjawab
 * soal yang sama, masing-masing satu jawaban per soal, 10 soal total.
 * @param {string} chatId
 * @param {number} nomorA Nomor pemain A (1-999).
 * @param {number} nomorB Nomor pemain B (1-999), harus beda dari A.
 * @param {{ rand?: () => number }} [opts] rand bisa diinjeksi untuk test.
 * @returns {{ pemain: number[], total: number, soal: { nomor: number, total: number, tanya: string, opsi: string[] } }}
 */
export function duelMulai(chatId, nomorA, nomorB, { rand = Math.random } = {}) {
  const a = angkaDalam(nomorA, 1, DUEL_NOMOR_MAKS, `Nomor pemain harus angka 1-${DUEL_NOMOR_MAKS}.`);
  const b = angkaDalam(nomorB, 1, DUEL_NOMOR_MAKS, `Nomor pemain harus angka 1-${DUEL_NOMOR_MAKS}.`);
  if (a === b) throw new Error('Duel butuh dua pemain dengan nomor berbeda.');
  if (duelSesi.has(chatId)) {
    throw new Error('Masih ada duel aktif. Selesaikan duelnya atau hentikan dengan .duel batal.');
  }
  const soal = acakUrutan(DUEL_BANK, rand)
    .slice(0, DUEL_TOTAL_SOAL)
    .map((s) => ({ tanya: s.tanya, opsi: [...s.opsi], kunci: s.kunci }));
  /** @type {DuelSesi} */
  const sesi = { a, b, soal, idx: 0, skorA: 0, skorB: 0, jawabA: false, jawabB: false };
  duelSesi.set(chatId, sesi);
  return { pemain: [sesi.a, sesi.b], total: sesi.soal.length, soal: tampilDuel(sesi) };
}

/**
 * Jawab soal duel atas nama satu peserta. Benar +10 poin; soal lanjut
 * setelah dua pemain menjawab; habis 10 soal → pemenang diumumkan.
 * @param {string} chatId
 * @param {number} nomor Nomor pemain peserta duel.
 * @param {string|number} pilihan Huruf A-D atau angka 1-4.
 * @returns {{ benar: boolean, jawabanBenar: string, skorA: number, skorB: number, menunggu?: number, soal?: { nomor: number, total: number, tanya: string, opsi: string[] }, selesai?: boolean, pemenang?: number|null }}
 */
export function duelJawab(chatId, nomor, pilihan) {
  const sesi = duelSesi.get(chatId);
  if (!sesi) throw new Error('Tidak ada duel aktif. Mulai dengan .duel <nomor1> <nomor2>.');
  const n = Number(nomor);
  if (n !== sesi.a && n !== sesi.b) {
    throw new Error(`Hanya peserta duel (nomor ${sesi.a} dan ${sesi.b}) yang boleh menjawab.`);
  }
  const sudah = n === sesi.a ? sesi.jawabA : sesi.jawabB;
  if (sudah) throw new Error('Kamu sudah menjawab soal ini. Tunggu pemain lain.');
  const raw = String(pilihan ?? '').trim().toUpperCase();
  const idxOpsi = /^[A-D]$/.test(raw) ? raw.charCodeAt(0) - 65 : /^[1-4]$/.test(raw) ? Number(raw) - 1 : -1;
  if (idxOpsi < 0) throw new Error('Pilihan harus huruf A-D.');
  const soal = sesi.soal[sesi.idx];
  const benar = idxOpsi === soal.kunci;
  if (benar) {
    if (n === sesi.a) sesi.skorA += DUEL_POIN_BENAR;
    else sesi.skorB += DUEL_POIN_BENAR;
  }
  if (n === sesi.a) sesi.jawabA = true;
  else sesi.jawabB = true;
  const jawabanBenar = soal.opsi[soal.kunci];
  if (!sesi.jawabA || !sesi.jawabB) {
    const menunggu = sesi.jawabA ? sesi.b : sesi.a;
    return { benar, jawabanBenar, skorA: sesi.skorA, skorB: sesi.skorB, menunggu, soal: tampilDuel(sesi), selesai: false };
  }
  sesi.idx += 1;
  if (sesi.idx >= sesi.soal.length) {
    duelSesi.delete(chatId);
    const pemenang = sesi.skorA > sesi.skorB ? sesi.a : sesi.skorB > sesi.skorA ? sesi.b : null;
    return { benar, jawabanBenar, skorA: sesi.skorA, skorB: sesi.skorB, selesai: true, pemenang };
  }
  sesi.jawabA = false;
  sesi.jawabB = false;
  return { benar, jawabanBenar, skorA: sesi.skorA, skorB: sesi.skorB, soal: tampilDuel(sesi), selesai: false };
}

/**
 * Ringkasan duel aktif: skor, posisi soal, soal berjalan, dan siapa yang
 * belum menjawab.
 * @param {string} chatId
 * @returns {string}
 */
export function duelStatus(chatId) {
  const sesi = duelSesi.get(chatId);
  if (!sesi) return 'Tidak ada duel aktif. Mulai dengan .duel <nomor1> <nomor2>.';
  const soal = tampilDuel(sesi);
  const menunggu = [!sesi.jawabA ? sesi.a : null, !sesi.jawabB ? sesi.b : null].filter((x) => x !== null);
  const opsi = soal.opsi.map((o, i) => `${'ABCD'[i]}. ${o}`).join('\n');
  return [
    `⚔️ *Duel Kuis 1v1* — ${sesi.a} vs ${sesi.b}`,
    `◉ Skor: ${sesi.a} ${sesi.skorA} — ${sesi.skorB} ${sesi.b}`,
    `◉ Soal ${soal.nomor}/${soal.total}`,
    `◉ ${soal.tanya}`,
    opsi,
    `◉ Menunggu jawaban: ${menunggu.length ? menunggu.join(' & ') : '-'}`,
  ].join('\n');
}

/**
 * Batalkan duel aktif (null bila tak ada duel).
 * @param {string} chatId
 * @returns {{ batal: boolean, a: number, b: number, skorA: number, skorB: number } | null}
 */
export function duelBatal(chatId) {
  const sesi = duelSesi.get(chatId);
  if (!sesi) return null;
  duelSesi.delete(chatId);
  return { batal: true, a: sesi.a, b: sesi.b, skorA: sesi.skorA, skorB: sesi.skorB };
}
