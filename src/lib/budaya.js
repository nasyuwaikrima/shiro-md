// Fitur budaya & teks kreatif data tanam (tanpa jaringan): kuis ibu kota
// provinsi Indonesia (sesi per chat), kamus bahasa gaul, pengubah gaya
// formal-santai, generator fabel, teka-teki silang mini, jadwal pelajaran,
// adat & kesenian Nusantara, pakaian/rumah adat, dan permainan tradisional.
// Dipakai command .provinsi/.slang/.gaya/.fabel/.tts/.jadwalpel/.adat/.tradisi.

// ── Util bersama ─────────────────────────────────────────────────────
/** Normalisasi teks: huruf kecil, buang tanda baca, rapikan spasi. */
function norm(teks) {
  return String(teks ?? '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}
/** Kandidat saran: item yang versi ternormalisasi diawali awalan query. @template T @param {string} q Query yang sudah dinormalisasi. @param {T[]} items @param {(item: T) => string} ambil @returns {T[]} */
function saranMirip(q, items, ambil) {
  const awal = q.slice(0, 3);
  return awal ? items.filter((item) => norm(ambil(item)).startsWith(awal)).slice(0, 4) : [];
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
/** Validasi integer dalam rentang; lempar Error bila di luar. */
function angkaDalam(nilai, min, maks, pesan) {
  if (typeof nilai !== 'number' || !Number.isInteger(nilai) || nilai < min || nilai > maks) throw new Error(pesan);
  return nilai;
}
/** Pilih satu elemen acak dengan rand yang bisa diinjeksi. */
function pick(list, rand) {
  const i = Math.max(0, Math.min(list.length - 1, Math.floor(rand() * list.length)));
  return list[i];
}
/** Acak Fisher-Yates dengan rand terinjeksi. */
function acakList(list, rand) {
  const salinan = [...list];
  for (let i = salinan.length - 1; i > 0; i--) {
    const j = Math.min(i, Math.floor(rand() * (i + 1)));
    [salinan[i], salinan[j]] = [salinan[j], salinan[i]];
  }
  return salinan;
}

// ── #360 Kuis ibu kota provinsi Indonesia ────────────────────────────
/**
 * @typedef {Object} SoalProvinsi
 * @property {string} provinsi
 * @property {string} ibukota
 * @property {string[]} opsi Tiga pilihan (A-C), salah satunya benar.
 * @property {number} kunci Indeks jawaban benar di opsi.
 */
/** @type {SoalProvinsi[]} */
export const IBUKOTA_PROVINSI = [
  { provinsi: 'Aceh', ibukota: 'Banda Aceh', opsi: ['Banda Aceh', 'Lhokseumawe', 'Sigli'], kunci: 0 }, { provinsi: 'Sumatera Utara', ibukota: 'Medan', opsi: ['Sibolga', 'Medan', 'Tanjung Balai'], kunci: 1 },
  { provinsi: 'Sumatera Barat', ibukota: 'Padang', opsi: ['Padang', 'Bukittinggi', 'Payakumbuh'], kunci: 0 }, { provinsi: 'Riau', ibukota: 'Pekanbaru', opsi: ['Dumai', 'Batam', 'Pekanbaru'], kunci: 2 },
  { provinsi: 'Kepulauan Riau', ibukota: 'Tanjung Pinang', opsi: ['Batam', 'Tanjung Pinang', 'Karimun'], kunci: 1 }, { provinsi: 'Jambi', ibukota: 'Jambi', opsi: ['Sarolangun', 'Muaro Jambi', 'Jambi'], kunci: 2 },
  { provinsi: 'Sumatera Selatan', ibukota: 'Palembang', opsi: ['Lahat', 'Palembang', 'Prabumulih'], kunci: 1 }, { provinsi: 'Kepulauan Bangka Belitung', ibukota: 'Pangkal Pinang', opsi: ['Pangkal Pinang', 'Toboali', 'Tanjung Pandan'], kunci: 0 },
  { provinsi: 'Bengkulu', ibukota: 'Bengkulu', opsi: ['Curup', 'Bengkulu', 'Argamakmur'], kunci: 1 }, { provinsi: 'Lampung', ibukota: 'Bandar Lampung', opsi: ['Metro', 'Kalianda', 'Bandar Lampung'], kunci: 2 },
  { provinsi: 'Banten', ibukota: 'Serang', opsi: ['Cilegon', 'Serang', 'Tangerang'], kunci: 1 }, { provinsi: 'DKI Jakarta', ibukota: 'Jakarta', opsi: ['Jakarta', 'Bekasi', 'Depok'], kunci: 0 },
  { provinsi: 'Jawa Barat', ibukota: 'Bandung', opsi: ['Bogor', 'Bandung', 'Cimahi'], kunci: 1 }, { provinsi: 'Jawa Tengah', ibukota: 'Semarang', opsi: ['Semarang', 'Solo', 'Magelang'], kunci: 0 },
  { provinsi: 'DI Yogyakarta', ibukota: 'Yogyakarta', opsi: ['Yogyakarta', 'Magelang', 'Klaten'], kunci: 0 }, { provinsi: 'Jawa Timur', ibukota: 'Surabaya', opsi: ['Malang', 'Madiun', 'Surabaya'], kunci: 2 },
  { provinsi: 'Bali', ibukota: 'Denpasar', opsi: ['Singaraja', 'Denpasar', 'Gianyar'], kunci: 1 }, { provinsi: 'Nusa Tenggara Barat', ibukota: 'Mataram', opsi: ['Bima', 'Sumbawa Besar', 'Mataram'], kunci: 2 },
  { provinsi: 'Nusa Tenggara Timur', ibukota: 'Kupang', opsi: ['Ende', 'Kupang', 'Maumere'], kunci: 1 }, { provinsi: 'Kalimantan Barat', ibukota: 'Pontianak', opsi: ['Singkawang', 'Pontianak', 'Sintang'], kunci: 1 },
  { provinsi: 'Kalimantan Tengah', ibukota: 'Palangkaraya', opsi: ['Palangkaraya', 'Pangkalanbun', 'Kuala Pembuang'], kunci: 0 }, { provinsi: 'Kalimantan Selatan', ibukota: 'Banjarmasin', opsi: ['Banjarbaru', 'Martapura', 'Banjarmasin'], kunci: 2 },
  { provinsi: 'Kalimantan Timur', ibukota: 'Samarinda', opsi: ['Balikpapan', 'Samarinda', 'Bontang'], kunci: 1 }, { provinsi: 'Kalimantan Utara', ibukota: 'Tanjung Selor', opsi: ['Tarakan', 'Bulungan', 'Tanjung Selor'], kunci: 2 },
  { provinsi: 'Sulawesi Utara', ibukota: 'Manado', opsi: ['Bitung', 'Tomohon', 'Manado'], kunci: 2 }, { provinsi: 'Gorontalo', ibukota: 'Gorontalo', opsi: ['Gorontalo', 'Limboto', 'Boalemo'], kunci: 0 },
  { provinsi: 'Sulawesi Tengah', ibukota: 'Palu', opsi: ['Palu', 'Poso', 'Donggala'], kunci: 0 }, { provinsi: 'Sulawesi Barat', ibukota: 'Mamuju', opsi: ['Mamuju', 'Majene', 'Polewali'], kunci: 0 },
  { provinsi: 'Sulawesi Selatan', ibukota: 'Makassar', opsi: ['Palopo', 'Makassar', 'Parepare'], kunci: 1 }, { provinsi: 'Sulawesi Tenggara', ibukota: 'Kendari', opsi: ['Baubau', 'Kendari', 'Kolaka'], kunci: 1 },
  { provinsi: 'Maluku', ibukota: 'Ambon', opsi: ['Ambon', 'Tual', 'Masohi'], kunci: 0 }, { provinsi: 'Maluku Utara', ibukota: 'Sofifi', opsi: ['Ternate', 'Sofifi', 'Tidore'], kunci: 1 },
  { provinsi: 'Papua', ibukota: 'Jayapura', opsi: ['Jayapura', 'Timika', 'Biak'], kunci: 0 }, { provinsi: 'Papua Barat', ibukota: 'Manokwari', opsi: ['Sorong', 'Manokwari', 'Fakfak'], kunci: 1 },
  { provinsi: 'Papua Barat Daya', ibukota: 'Sorong', opsi: ['Sorong', 'Bintuni', 'Teminabuan'], kunci: 0 }, { provinsi: 'Papua Selatan', ibukota: 'Merauke', opsi: ['Merauke', 'Timika', 'Kepi'], kunci: 0 },
  { provinsi: 'Papua Tengah', ibukota: 'Nabire', opsi: ['Nabire', 'Timika', 'Enarotali'], kunci: 0 }, { provinsi: 'Papua Pegunungan', ibukota: 'Wamena', opsi: ['Wamena', 'Jayawijaya', 'Tiom'], kunci: 0 },
];

/** Jumlah soal satu ronde kuis ibu kota. */
export const IBUKOTA_RONDE = 10;
export const IBUKOTA_SESSION_TTL = 10 * 60_000;
/**
 * @typedef {Object} TampilIbukota
 * @property {number} nomor
 * @property {number} total
 * @property {string} provinsi
 * @property {string[]} opsi
 */
/**
 * @typedef {Object} StateIbukota
 * @property {SoalProvinsi[]} soal
 * @property {number} idx
 * @property {number} benar
 * @property {number} startedAt
 * @property {number} expiresAt
 */
/** @type {Map<string, StateIbukota>} */
const sesiIbukota = new Map();
/** Mulai ronde kuis ibu kota provinsi untuk chat. Error bila masih ada ronde aktif. @param {string} chatId @param {{ rand?: () => number, now?: number, jumlah?: number }} [opts] @returns {TampilIbukota} */
export function ibukotaKuis(chatId, { rand = Math.random, now = Date.now(), jumlah = IBUKOTA_RONDE } = {}) {
  angkaDalam(jumlah, 1, IBUKOTA_PROVINSI.length, `Jumlah soal harus angka 1-${IBUKOTA_PROVINSI.length}.`);
  const aktif = ambilSesi(sesiIbukota, chatId, now);
  if (aktif) throw new Error(`Masih ada kuis ibu kota berjalan (soal ${aktif.idx + 1}/${aktif.soal.length}). Ketik .provinsi batal dulu.`);
  const soal = acakList(IBUKOTA_PROVINSI, rand).slice(0, jumlah).map((s) => structuredClone(s));
  const state = { soal, idx: 0, benar: 0, startedAt: now, expiresAt: now + IBUKOTA_SESSION_TTL };
  sesiIbukota.set(chatId, state);
  const kini = soal[0];
  return { nomor: 1, total: soal.length, provinsi: kini.provinsi, opsi: [...kini.opsi] };
}
/** Jawab soal ibu kota aktif (A-C atau 1-3); null bila tanpa sesi, { error } bila pilihan tidak dikenal. @param {string} chatId @param {string|number} pilihan @returns {Object|null} */
export function ibukotaJawab(chatId, pilihan) {
  const state = ambilSesi(sesiIbukota, chatId);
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
    provinsi: soal.provinsi, jawabanBenar: soal.ibukota, jawabanUser: soal.opsi[idxOpsi],
    skor: { benar: state.benar, salah: state.idx - state.benar }, sisa: total - state.idx,
  };
  if (state.idx >= total) {
    sesiIbukota.delete(chatId);
    hasil.selesai = true;
    hasil.pesan = `🏁 Kuis ibu kota selesai!\n◉ Skor: ${state.benar}/${total} (${Math.round((state.benar / total) * 100)}%)`;
  } else {
    const berikut = state.soal[state.idx];
    hasil.berikutnya = { nomor: state.idx + 1, total, provinsi: berikut.provinsi, opsi: [...berikut.opsi] };
  }
  return hasil;
}
/** Hentikan kuis ibu kota chat; true bila ada sesi yang dihapus. */
export function ibukotaBatal(chatId) {
  return sesiIbukota.delete(chatId);
}
/** Format soal ibu kota untuk balasan chat. */
export function formatIbukotaSoal(t) {
  const opsi = t.opsi.map((o, i) => `${'ABC'[i]}. ${o}`).join('\n');
  return `🏙️ *Ibu Kota Provinsi* — Soal ${t.nomor}/${t.total}\n◉ Ibu kota provinsi ${t.provinsi}?\n${opsi}\n_Balas huruf A-C • .provinsi batal untuk berhenti_`;
}

// ── #361 Kamus bahasa gaul ───────────────────────────────────────────
/** @typedef {{ slang: string, arti: string, contoh?: string }} Slang */
/** @type {Slang[]} */
export const SLANG_BANK = [
  { slang: 'wkwk', arti: 'Tawa tertawa ledek atau lucu.', contoh: 'Dibales stiker kucing, aku wkwk sendiri.' }, { slang: 'baper', arti: 'Bawa perasaan; terbawa emosi (biasanya suka).', contoh: 'Dikasih makan tiap hari, akhirnya baper.' },
  { slang: 'mager', arti: 'Males gerak; tidak ada tenaga untuk beraktivitas.', contoh: 'Hujan-hujan gini mager banget mau keluar.' }, { slang: 'gabs', arti: 'Gabisa; tidak mampu atau tidak bisa.', contoh: 'Gabs banget nyoba matematika jam 12 malam.' },
  { slang: 'nongkrong', arti: 'Duduk santai bareng teman di satu tempat.', contoh: 'Malam ini nongkrong di depan warung kopi.' }, { slang: 'FT', arti: 'Feat; kolaborasi dua akun/bandar dalam satu konten.' },
  { slang: 'OTW', arti: 'On the way; sedang di jalan menuju tempat tujuan.', contoh: 'OTW 10 menit lagi, jangan kabur duluan.' }, { slang: 'YGY', arti: 'Ya gitu ya; jawaban singkat yang sedikit dingin.', contoh: '"Nanti kubalas." "YGY." ' },
  { slang: 'PAP', arti: 'Photo a person; minta dikirim foto wajah saat itu.', contoh: 'PAP dong, pengen lihat kamu hari ini.' }, { slang: 'GG', arti: 'Good game; kalah/menang dengan sportif atau situasi berat.', contoh: 'GG, tugasna dijumlok tiga. ' },
  { slang: 'W', arti: 'Win; kemenangan atau hal positif.', contoh: 'Dapet tiket gratis, itu W besar.' }, { slang: 'L', arti: 'Lose; kekalahan atau situasi buruk.', contoh: 'L banget, pulsa habis pas butuh internet.' },
  { slang: 'GSP', arti: 'Gak sesuai pelajaran; konten melenceng dari topik utama.' }, { slang: 'TBH', arti: 'To be honest; jujur-jujuran.', contoh: 'TBH nasinya kurang asin, tapi oke lah.' },
  { slang: 'ASAP', arti: 'As soon as possible; secepatnya.', contoh: 'Kabarin aku ASAP soal jadwal ronda.' }, { slang: 'GAN', arti: 'Sobat/bro; sapaan ke pengguna lain (warisan Kaskus).', contoh: 'Gan, ada yang jual scooter bekas?' },
  { slang: 'SABI', arti: 'Dari Arab sabr (sabar); sabar menahan diri.', contoh: 'Sabi aja, rezeki gak kemana.' }, { slang: 'SANTUY', arti: 'Santai tapi tetap asyik; santuy.', contoh: 'Santuy aja, besok deadline-nya.' },
  { slang: 'GERCEP', arti: 'Gerak cepat; bergegas secepat mungkin.', contoh: 'GERCEP ke kasir sebelum antrean panjang.' }, { slang: 'NGAB', arti: 'Nab/abang; sapaan santai ke orang di timeline.', contoh: 'NGAB, ini apline-nya pusing sendiri.' },
  { slang: 'GILAK', arti: 'Gila/kaget; ungkapan terkejut.', contoh: 'Gilak, harga cabai segitu?' }, { slang: 'GEDEBE', arti: 'Gede badan; tubuh besar kekar.', contoh: 'Dia gedebe tapi baek banget.' },
  { slang: 'MANTUL', arti: 'Mantap betul; pujian dua kata jadi satu.', contoh: 'Sambelnya mantul, nambah terus.' }, { slang: 'KUY', arti: 'Ayo; ajakan bergerak (balikan "yuk").', contoh: 'KUY mampir, ada gorengan.' },
  { slang: 'GAS', arti: 'Gaspol; ayo gas, langsung eksekusi.', contoh: 'GAS daftar lomba, gratis kok.' }, { slang: 'GW', arti: 'Gue; aku (dialek Jakarta).', contoh: 'GW belum sarapan lho.' },
  { slang: 'LO', arti: 'Lu/kamu; panggilan ke lawan bicara (dialek Jakarta).', contoh: 'LO mau ikut atau tinggal di rumah?' }, { slang: 'BANG', arti: 'Panggilan untuk laki-laki lebih tua/senior.', contoh: 'BANG, sisa baksonya satu aja.' },
  { slang: 'GOKIL', arti: 'Gila; luar biasa atau absurd.', contoh: 'Show-nya gokil, speaker meledak.' }, { slang: 'GATOT', arti: 'Gak ada tempo; janji tanpa waktu yang jelas.', contoh: 'Kasih tanggal dong, jangan GATOT mulu.' },
  { slang: 'PAW', arti: 'Pasangan; pacar.', contoh: 'PAW-nya lagi sibuk jadi jarang chat.' }, { slang: 'MENFESS', arti: 'Mention confession; kirim pesan rahasia via akun kurir.', contoh: 'MENFESS-nya rame banget malam ini.' },
  { slang: 'FYP', arti: 'For You Page; konten yang didorong algoritma ke banyak orang.', contoh: 'Alhamdulillah, video kucingnya FYP.' },
];

/** Cari slang (cocokkan substring pada slang lalu arti); Error bersaran bila tidak ditemukan. @param {string} kata @returns {Slang} */
export function slangCari(kata) {
  const q = norm(kata);
  if (!q) throw new Error('Tulis slang yang mau dicari, contoh: .slang mager');
  const hasil =
    SLANG_BANK.find((e) => norm(e.slang) === q) ||
    SLANG_BANK.find((e) => norm(e.slang).includes(q)) ||
    SLANG_BANK.find((e) => norm(e.slang).length >= 4 && q.includes(norm(e.slang))) ||
    SLANG_BANK.find((e) => norm(e.arti).includes(q));
  if (!hasil) {
    const saran = saranMirip(q, SLANG_BANK, (e) => e.slang).map((e) => e.slang).join(', ');
    throw new Error(`Slang "${String(kata).trim()}" tidak ditemukan di kamus.${saran ? ` Mungkin maksudmu: ${saran}.` : ''}`);
  }
  return structuredClone(hasil);
}
/** Format satu slang untuk balasan chat. */
export function formatSlang(item) {
  const contoh = item.contoh ? `\n◉ Contoh: ${item.contoh}` : '';
  return `🗣️ *${item.slang}*\n◉ Arti: ${item.arti}${contoh}`;
}

// ── #362 Pengubah gaya formal ↔ santai ───────────────────────────────
/** Daftar gaya yang didukung .gaya. */
export const GAYA_TERSEDIA = { santai: 'Santai', formal: 'Formal' };
/** @type {Array<[string, string]>} */
const KE_SANTAI = [
  ['apa kabar', 'gimana kabarnya'], ['baik sekali', 'keren banget'], ['terima kasih', 'makasih ya'],
  ['begitu', 'gitu'], ['bagaimana', 'gimana'], ['memang', 'emang'], ['tetapi', 'tapi'],
  ['tidak', 'nggak'], ['sudah', 'udah'], ['sedang', 'lagi'], ['saja', 'aja'],
  ['hanya', 'cuma'], ['sekali', 'banget'], ['saya', 'aku'], ['Anda', 'kamu'],
];
/** @type {Array<[string, string]>} */
const KE_FORMAL = [
  ['gimana kabarnya', 'apa kabar'], ['keren banget', 'baik sekali'], ['makasih', 'terima kasih'],
  ['gitu', 'demikian'], ['gimana', 'bagaimana'], ['emang', 'memang'], ['tapi', 'tetapi'],
  ['nggak', 'tidak'], ['udah', 'sudah'], ['lagi', 'sedang'], ['aja', 'saja'],
  ['cuma', 'hanya'], ['banget', 'sekali'], ['gue', 'saya'], ['aku', 'saya'], ['kamu', 'Anda'],
];
/** Escape teks agar aman dipakai sebagai pola RegExp. */
function escapeRegex(teks) {
  return teks.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
/** Terapkan satu pasangan mapping dengan mempertahankan kapital awal kata. */
function terapkanMapping(teks, dari, ke) {
  return teks.replace(new RegExp(`\\b${escapeRegex(dari)}\\b`, 'gi'), (cocok) => {
    const kapital = /^[A-Z]/.test(cocok);
    return kapital ? ke.charAt(0).toUpperCase() + ke.slice(1) : ke;
  });
}
/** Ubah gaya bahasa formal ↔ santai dengan aturan kata (rule-based). Melempar Error bila teks di luar 3-500 karakter atau gaya tak dikenal. @param {string} teks @param {'santai'|'formal'} gaya @returns {string} */
export function ubahGaya(teks, gaya) {
  const bersih = String(teks ?? '').trim();
  if (bersih.length < 3 || bersih.length > 500) throw new Error('Teks harus 3-500 karakter. Contoh: .gaya santai Saya sudah makan.');
  const key = String(gaya ?? '').trim().toLowerCase();
  if (!Object.prototype.hasOwnProperty.call(GAYA_TERSEDIA, key)) {
    throw new Error(`Gaya "${String(gaya).trim()}" tidak dikenal. Pilih: ${Object.keys(GAYA_TERSEDIA).join(' atau ')}.`);
  }
  let hasil = bersih;
  for (const [dari, ke] of key === 'santai' ? KE_SANTAI : KE_FORMAL) hasil = terapkanMapping(hasil, dari, ke);
  return hasil;
}

// ── #363 Generator fabel ─────────────────────────────────────────────
/** @typedef {{ nama: string, sifat: string }} FabelTokoh */
/** @type {FabelTokoh[]} */
export const FABEL_TOKOH = [
  { nama: 'Kelinci', sifat: 'gesit tapi mudah angkuh' }, { nama: 'Kura-kura', sifat: 'lambat namun sangat tekun' },
  { nama: 'Kancil', sifat: 'licik dan penuh akal' }, { nama: 'Gajah', sifat: 'kuat dan lembut hati' },
  { nama: 'Semut', sifat: 'rajin menyimpan bekal' }, { nama: 'Monyet', sifat: 'pintar tapi suka iseng' },
  { nama: 'Buaya', sifat: 'tampak tenang namun serakah' }, { nama: 'Merpati', sifat: 'setia pada kawanannya' },
  { nama: 'Elang', sifat: 'pengamat yang sabar dari ketinggian' }, { nama: 'Rusa', sifat: 'cakap namun mudah cemas' },
  { nama: 'Siput', sifat: 'lambat tapi tak pernah berhenti' }, { nama: 'Bebek', sifat: 'ramah dan suka bergaul' },
];

export const FABEL_SETTING = [
  'tepi sungai yang jernih',
  'hutan rimbun di kaki gunung',
  'sawah terlihat hijau selebar mata',
  'padang rumput di lembah sepi',
  'hutan bakau berlumpur',
  'pinggir danau yang tenang',
];
export const FABEL_MORIL = [
  'Kerja keras yang konsisten mengalahkan bakat yang malas.',
  'Jangan menghina orang lain karena kelebihan yang sifatnya sementara.',
  'Akal bisa menolong, tetapi kejujuran yang membuat dipercaya.',
  'Kekuatan tanpa kerendahan hati mudah dikalahkan kerja sama.',
  'Kesabaran kecil yang dilakukan terus akan sampai tujuan.',
  'Berbagi membuat teman lebih banyak daripada musuh.',
];
/**
 * @typedef {Object} Fabel
 * @property {FabelTokoh} tokoh
 * @property {FabelTokoh} teman
 * @property {string} setting
 * @property {string[]} kalimat Babak cerita bernomor (6-10 kalimat).
 * @property {string} cerita Seluruh kalimat dirangkai.
 * @property {string} moril
 */
/** @type {Array<(t: FabelTokoh, d: FabelTokoh, s: string, p: string) => string[]>} */
const FABEL_PLOT = [
  (t, d, s) => [
    `Di ${s}, hiduplah seekor ${t.nama.toLowerCase()} yang ${t.sifat}.`,
    `Suatu pagi, ${t.nama} bertemu dengan ${d.nama.toLowerCase()} yang ${d.sifat}.`,
    `${t.nama} mengajak ${d.nama} berlomba menyelesaikan satu pekerjaan besar di sana.`,
    `Di tengah jalan, ${t.nama} berhenti dan merasa pekerjaan itu terlalu berat.`,
    `${d.nama} terus melangkah pelan-pelan tanpa mengeluh sedikit pun.`,
    `Ketika matahari sore, ternyata ${d.nama} sudah lebih dulu menyelesaikan pekerjaan itu.`,
    `Rendah hatilah ${t.nama}, lalu keduanya bersepakat menuntaskan sisa pekerjaan bersama-sama.`,
    `Sejak hari itu, penghuni ${s} belajar bahwa sikap ${d.sifat} jauh lebih berguna daripada sifat ${t.sifat}.`,
  ],
  (t, d, s) => [
    `Pada zaman dahulu, ${t.nama.toLowerCase()} dan ${d.nama.toLowerCase()} sama-sama mencari makan di ${s}.`,
    `${t.nama} menemukan tempat makan yang melimpah, tetapi ia menyimpannya seorang diri.`,
    `Hari berikutnya hujan turun dan tempat makan itu hanyut tak bersisa.`,
    `${d.nama} yang menyimpan bekal sedikit-sedikit justru masih punya makanan.`,
    `${d.nama} membagi bekalnya tanpa meminta imbalan apa pun.`,
    `${t.nama} menyesal dan mulai meniru cara ${d.nama} menyimpan bekal.`,
    `Beberapa hari kemudian, keduanya berhasil melewati masa sulit dengan berbagi.`,
    `Penghuni ${s} pun belajar bahwa berbagi membuat teman lebih banyak daripada musuh.`,
  ],
  (t, d, s) => [
    `Di ${s} berita beredar bahwa jembatan utama akan dipugar dalam tiga hari.`,
    `${t.nama} merasa ${t.sifat}, sehingga yakin tidak perlu ikut mempersiapkan diri.`,
    `${d.nama} mulai mengumpulkan kayu dan tali sejak hari pertama.`,
    `Hari kedua, ${t.nama} baru sadar persediaannya belum ada dan mulai panik.`,
    `${d.nama} membagi sebagian persediaannya kepada ${t.nama} tanpa dielak-elakkan.`,
    `Hari ketiga, jembatan dipugar selesai dan semua bisa menyeberang dengan aman.`,
    `${t.nama} berterima kasih dan berjanji tidak lagi mengandalkan sifat ${t.sifat}.`,
    `Cerita ini dikenang penduduk ${s} sebagai pelajaran tentang kesiapan dan kebaikan.`,
  ],
];
/** Susun fabel 6-10 kalimat dengan tokoh hewan dan setting; rand diinjeksi agar hasil deterministik untuk test. Kolom tokoh dan pelajaran opsional. @param {{ tokoh?: string, pelajaran?: string, rand?: () => number }} [opts] @returns {Fabel} */
export function fabelBuat({ tokoh, pelajaran, rand = Math.random } = {}) {
  const tokohTeks = String(tokoh ?? '').trim();
  if (tokohTeks && (tokohTeks.length < 3 || tokohTeks.length > 40)) throw new Error('Nama tokoh harus 3-40 karakter. Contoh: .fabel kelinci');
  const pelajaranTeks = String(pelajaran ?? '').trim();
  if (pelajaranTeks && (pelajaranTeks.length < 3 || pelajaranTeks.length > 100)) throw new Error('Pelajaran harus 3-100 karakter.');
  const tokohUtama = tokohTeks ? { nama: tokohTeks, sifat: 'punya sifat khas sendiri' } : pick(FABEL_TOKOH, rand);
  let teman = pick(FABEL_TOKOH, rand);
  if (teman.nama.toLowerCase() === tokohUtama.nama.toLowerCase()) teman = FABEL_TOKOH[(FABEL_TOKOH.indexOf(teman) + 1) % FABEL_TOKOH.length];
  const setting = pick(FABEL_SETTING, rand);
  const template = pick(FABEL_PLOT, rand);
  const kalimat = template(tokohUtama, teman, setting, pelajaranTeks);
  const moril = pelajaranTeks || pick(FABEL_MORIL, rand);
  return { tokoh: structuredClone(tokohUtama), teman: structuredClone(teman), setting, kalimat, cerita: kalimat.join(' '), moril };
}
/** Format fabel untuk balasan chat. */
export function formatFabel(f) {
  const babak = f.kalimat.map((k, i) => `◉ ${i + 1}. ${k}`).join('\n');
  return `📖 *Fabel: ${f.tokoh.nama} & ${f.teman.nama}*\n${babak}\n💡 _Moril: ${f.moril}_`;
}

// ── #364 Teka-teki silang mini 5×5 ───────────────────────────────────
/** @typedef {{ baris: number, kolom: number, petunjuk: string }} TtsPetunjuk */
/**
 * @typedef {Object} TtsDef
 * @property {string} tema
 * @property {string[]} grid Solusi 5 baris; '.' = sel kosong, huruf = jawaban.
 * @property {TtsPetunjuk[]} mendatar
 * @property {TtsPetunjuk[]} turun
 */
/** @type {TtsDef[]} */
const TTS_DEFS = [
  { tema: 'Umum 1', grid: ['GULA.', 'A.I..', 'R.M..', 'USAHA', '.....'],
    mendatar: [{ baris: 1, kolom: 1, petunjuk: 'Pemanis yang didapat dari tebu' }, { baris: 4, kolom: 1, petunjuk: 'Ikhtiar, usaha keras' }],
    turun: [{ baris: 1, kolom: 1, petunjuk: 'Alat mencangkul tanah jadi halus' }, { baris: 1, kolom: 3, petunjuk: 'Angka setelah empat' }] },
  { tema: 'Umum 2', grid: ['KUDA.', 'ANGKA', 'KAKAK', 'IKAN.', '.....'],
    mendatar: [{ baris: 1, kolom: 1, petunjuk: 'Hewan tunggangan berkuku satu' }, { baris: 2, kolom: 1, petunjuk: 'Simbol bilangan (0-9)' }, { baris: 3, kolom: 1, petunjuk: 'Saudara yang lebih tua' }, { baris: 4, kolom: 1, petunjuk: 'Hewan air yang bersirip' }],
    turun: [{ baris: 1, kolom: 1, petunjuk: 'Anggota badan untuk berdiri' }] },
  { tema: 'Makanan', grid: ['MELON', 'ENAK.', 'RASA.', 'APEL.', 'HARGA'],
    mendatar: [{ baris: 1, kolom: 1, petunjuk: 'Buah berkulit hijau, isinya hijau/merah' }, { baris: 2, kolom: 1, petunjuk: 'Rasa yang menyenangkan' }, { baris: 3, kolom: 1, petunjuk: 'Yang dikenali oleh lidah' }, { baris: 4, kolom: 1, petunjuk: 'Buah yang sering jadi hadiah guru' }, { baris: 5, kolom: 1, petunjuk: 'Jumlah uang untuk membeli barang' }],
    turun: [{ baris: 1, kolom: 1, petunjuk: 'Warna darah' }] },
  { tema: 'Perilaku', grid: ['ULANG', 'LURUS', 'ASRI.', 'MARAH', 'ASAM.'],
    mendatar: [{ baris: 1, kolom: 1, petunjuk: 'Melakukan hal yang sama lagi' }, { baris: 2, kolom: 1, petunjuk: 'Tidak berbelok-belok' }, { baris: 3, kolom: 1, petunjuk: 'Teduh dan menyenangkan (tentang lingkungan)' }, { baris: 4, kolom: 1, petunjuk: 'Emosi yang naik' }, { baris: 5, kolom: 1, petunjuk: 'Rasa jeruk nipis' }],
    turun: [{ baris: 1, kolom: 1, petunjuk: 'Tokoh agama yang dihormati' }] },
  { tema: 'Keseharian', grid: ['DUNIA', 'IKAN.', 'SAPI.', 'KOPI.', 'OBAT.'],
    mendatar: [{ baris: 1, kolom: 1, petunjuk: 'Bumi beserta seisinya' }, { baris: 2, kolom: 1, petunjuk: 'Hewan air yang dipelihara di kolam' }, { baris: 3, kolom: 1, petunjuk: 'Ternak penghasil susu' }, { baris: 4, kolom: 1, petunjuk: 'Minuman pagi orang tua' }, { baris: 5, kolom: 1, petunjuk: 'Penawar sakit' }],
    turun: [{ baris: 1, kolom: 1, petunjuk: 'Tempat musik dan tarian' }] },
  { tema: 'Campur', grid: ['GADIS', 'ANGIN', 'NILA.', 'AWAN.', 'SABUK'],
    mendatar: [{ baris: 1, kolom: 1, petunjuk: 'Perempuan yang belum menikah' }, { baris: 2, kolom: 1, petunjuk: 'Berhembus tapi tak terlihat' }, { baris: 3, kolom: 1, petunjuk: 'Warna biru tua (biru ...)' }, { baris: 4, kolom: 1, petunjuk: 'Gumpalan putih di langit' }, { baris: 5, kolom: 1, petunjuk: 'Pengikat di pinggang' }],
    turun: [{ baris: 1, kolom: 1, petunjuk: 'Buas, suka menggigit' }] },
  { tema: 'Permainan', grid: ['CATUR', 'AYAM.', 'KAKEK', 'RUSA.', 'ANGKA'],
    mendatar: [{ baris: 1, kolom: 1, petunjuk: 'Papan permainan dengan raja dan benteng' }, { baris: 2, kolom: 1, petunjuk: 'Hewan peliharaan yang berkokok' }, { baris: 3, kolom: 1, petunjuk: 'Ayah dari ayah' }, { baris: 4, kolom: 1, petunjuk: 'Hewan hutan bertanduk' }, { baris: 5, kolom: 1, petunjuk: 'Lambang bilangan' }],
    turun: [{ baris: 1, kolom: 1, petunjuk: 'Roda; pusat tenaga dalam ilmu kebatinan' }] },
  { tema: 'Keluarga', grid: ['KELAS', 'EMAK.', 'LELE.', 'AKU..', 'MAKAN'],
    mendatar: [{ baris: 1, kolom: 1, petunjuk: 'Ruang untuk belajar' }, { baris: 2, kolom: 1, petunjuk: 'Sapaan akrab untuk ibu' }, { baris: 3, kolom: 1, petunjuk: 'Ikan air tawar berkumis' }, { baris: 4, kolom: 1, petunjuk: 'Kata ganti orang pertama (saya)' }, { baris: 5, kolom: 1, petunjuk: 'Kegiatan menelan makanan' }],
    turun: [{ baris: 1, kolom: 1, petunjuk: 'Gelap; sebutan untuk laut lepas' }] },
];
/** Baca jawaban dari grid mulai sel (baris, kolom) 1-based sepanjang huruf ada. */
function ambilJawabanTts(grid, baris, kolom, arah) {
  let out = '';
  for (let i = 0; i < 5; i++) {
    const r = arah === 'turun' ? baris - 1 + i : baris - 1;
    const c = arah === 'mendatar' ? kolom - 1 + i : kolom - 1;
    if (r > 4 || c > 4) break;
    const ch = grid[r][c];
    if (ch === '.') break;
    out += ch;
  }
  return out;
}
/**
 * @typedef {Object} TtsSoal
 * @property {number} no
 * @property {'mendatar'|'turun'} arah
 * @property {number} baris
 * @property {number} kolom
 * @property {string} petunjuk
 * @property {string} jawaban
 */
/** @typedef {TtsDef & { soal: TtsSoal[] }} TtsPuzzle */
/** Bank puzzle 5×5 (solusi dan petunjuk konsisten, dibaca dari grid). */
export const TTS_PUZZLES = /** @type {TtsPuzzle[]} */ (TTS_DEFS.map((def) => {
  const soal = [];
  let no = 1;
  for (const p of def.mendatar) soal.push({ no: no++, arah: 'mendatar', baris: p.baris, kolom: p.kolom, petunjuk: p.petunjuk, jawaban: ambilJawabanTts(def.grid, p.baris, p.kolom, 'mendatar') });
  for (const p of def.turun) soal.push({ no: no++, arah: 'turun', baris: p.baris, kolom: p.kolom, petunjuk: p.petunjuk, jawaban: ambilJawabanTts(def.grid, p.baris, p.kolom, 'turun') });
  return { ...structuredClone(def), soal };
}));
export const TTS_SESSION_TTL = 15 * 60_000;
/**
 * @typedef {Object} StateTts
 * @property {number} puzzleIdx
 * @property {number[]} terjawab Nomor soal yang sudah benar.
 * @property {number} startedAt
 * @property {number} expiresAt
 */
/** @type {Map<string, StateTts>} */
const sesiTts = new Map();
/** Render grid 5×5: huruf yang terjawab tampil, sisanya '.'; kolom kosong jadi spasi. */
function renderGridTts(puzzle, terjawab) {
  const benar = new Map();
  for (const no of terjawab) {
    const s = puzzle.soal.find((x) => x.no === no);
    if (!s) continue;
    for (let i = 0; i < s.jawaban.length; i++) {
      const r = s.arah === 'turun' ? s.baris - 1 + i : s.baris - 1;
      const c = s.arah === 'mendatar' ? s.kolom - 1 + i : s.kolom - 1;
      benar.set(`${r},${c}`, s.jawaban[i]);
    }
  }
  const baris = puzzle.grid.map((row, r) => [...row].map((ch, c) => {
    if (ch === '.') return ' ';
    return benar.get(`${r},${c}`) || '.';
  }).join(''));
  return ['  1 2 3 4 5', ...baris.map((row, i) => `${i + 1} ${[...row].join(' ')}`)].join('\n');
}
/** Mulai sesi TTS mini untuk chat; puzzle dipilih acak (rand terinjeksi). @param {string} chatId @param {{ rand?: () => number, now?: number }} [opts] @returns {{ tema: string, grid: string, total: number, terjawab: number, petunjuk: string }} */
export function ttsMulai(chatId, { rand = Math.random, now = Date.now() } = {}) {
  const aktif = ambilSesi(sesiTts, chatId, now);
  if (aktif) throw new Error(`Masih ada TTS berjalan (terjawab ${aktif.terjawab.length}). Ketik .tts status atau jawab petunjuknya.`);
  const puzzleIdx = Math.max(0, Math.min(TTS_PUZZLES.length - 1, Math.floor(rand() * TTS_PUZZLES.length)));
  sesiTts.set(chatId, { puzzleIdx, terjawab: [], startedAt: now, expiresAt: now + TTS_SESSION_TTL });
  return ttsStatus(chatId, now);
}
/** Jawab satu petunjuk TTS (nomor + jawaban); null bila tanpa sesi, { error } bila nomor tak dikenal / sudah terjawab. @param {string} chatId @param {string|number} no @param {string} jawaban @returns {Object|null} */
export function ttsJawab(chatId, no, jawaban) {
  const state = ambilSesi(sesiTts, chatId);
  if (!state) return null;
  const puzzle = TTS_PUZZLES[state.puzzleIdx];
  const soal = puzzle.soal.find((s) => s.no === Number(no));
  if (!soal) return { error: `Petunjuk nomor ${String(no)} tidak ada. Pilih nomor 1-${puzzle.soal.length}.` };
  if (state.terjawab.includes(soal.no)) return { error: `Nomor ${soal.no} sudah terjawab.` };
  const tebakan = String(jawaban ?? '').toLowerCase().replace(/[^a-z]/g, '');
  if (!tebakan) return { error: 'Tulis jawabannya, contoh: .tts 3 gula' };
  const benar = tebakan === soal.jawaban.toLowerCase();
  if (benar) state.terjawab.push(soal.no);
  const total = puzzle.soal.length;
  const hasil = { no: soal.no, arah: soal.arah, benar, jawabanBenar: soal.jawaban, terjawab: state.terjawab.length, total, sisa: total - state.terjawab.length, grid: renderGridTts(puzzle, state.terjawab) };
  if (state.terjawab.length >= total) {
    sesiTts.delete(chatId);
    hasil.selesai = true;
    hasil.pesan = `🏆 TTS "${puzzle.tema}" tuntas! Semua ${total} petunjuk terjawab.`;
  }
  return hasil;
}
/** Status sesi TTS chat (null bila tidak ada). @param {string} chatId @param {number} [now] @returns {Object|null} */
export function ttsStatus(chatId, now = Date.now()) {
  const state = ambilSesi(sesiTts, chatId, now);
  if (!state) return null;
  const puzzle = TTS_PUZZLES[state.puzzleIdx];
  const mendatar = puzzle.soal.filter((s) => s.arah === 'mendatar');
  const turun = puzzle.soal.filter((s) => s.arah === 'turun');
  const petunjuk = [
    'Mendatar:',
    ...mendatar.map((s) => `${s.no}. ${s.petunjuk} (${s.jawaban.length} huruf)`),
    'Turun:',
    ...turun.map((s) => `${s.no}. ${s.petunjuk} (${s.jawaban.length} huruf)`),
  ].join('\n');
  return {
    tema: puzzle.tema, grid: renderGridTts(puzzle, state.terjawab), petunjuk,
    total: puzzle.soal.length, terjawab: state.terjawab.length, sisa: puzzle.soal.length - state.terjawab.length,
    selesai: false,
    pesan: `🧩 *TTS Mini "${puzzle.tema}"* (${state.terjawab.length}/${puzzle.soal.length})\n\`\`\`\n${renderGridTts(puzzle, state.terjawab)}\n\`\`\`\n${petunjuk}\n_Jawab: .tts <no> <jawaban> • .tts batal untuk berhenti_`,
  };
}
/** Hentikan sesi TTS chat; true bila ada sesi yang dihapus. */
export function ttsBatal(chatId) {
  return sesiTts.delete(chatId);
}

// ── #365 Jadwal pelajaran sekolah ────────────────────────────────────
export const HARI_SEKOLAH = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
/** Susun jadwal pelajaran dengan rotasi mapel tanpa dobol berturut (sebisa mungkin). Melempar Error bila input tidak sah. @param {{ mapel?: string[], hariSekolah?: number, jamPerHari?: number }} [opts] @returns {{ hariSekolah: number, jamPerHari: number, mapel: string[], jadwal: Array<{ hari: string, jam: string[] }> }} */
export function jadwalSekolah({ mapel, hariSekolah = 5, jamPerHari = 6 } = {}) {
  if (!Array.isArray(mapel)) throw new Error('Mapel harus berupa daftar. Contoh: .jadwalpel matematika,IPA,B.America,olahraga');
  const daftar = mapel.map((m) => String(m ?? '').trim()).filter(Boolean);
  if (daftar.length < 4 || daftar.length > 10) throw new Error('Isi 4-10 mapel. Contoh: .jadwalpel matematika,IPA,B.Indonesia,IPS');
  if (new Set(daftar.map((m) => m.toLowerCase())).size !== daftar.length) throw new Error('Mapel tidak boleh kembar.');
  angkaDalam(hariSekolah, 1, 6, 'Hari sekolah harus angka 1-6 (Senin-Sabtu).');
  angkaDalam(jamPerHari, 4, 8, 'Jam per hari harus angka 4-8.');
  const jadwal = [];
  let pointer = 0;
  let sebelumnya = '';
  for (let h = 0; h < hariSekolah; h++) {
    const jam = [];
    for (let j = 0; j < jamPerHari; j++) {
      let cand = daftar[pointer % daftar.length];
      if (cand === sebelumnya && daftar.length > 1) {
        pointer = (pointer + 1) % daftar.length;
        cand = daftar[pointer % daftar.length];
      }
      jam.push(cand);
      sebelumnya = cand;
      pointer += 1;
    }
    jadwal.push({ hari: HARI_SEKOLAH[h], jam });
  }
  return { hariSekolah, jamPerHari, mapel: [...daftar], jadwal };
}
/** Format jadwal pelajaran untuk balasan chat. */
export function formatJadwalSekolah(j) {
  const baris = j.jadwal.map((d) => `◉ ${d.hari.padEnd(6, ' ')}: ${d.jam.join(' → ')}`).join('\n');
  return `🏫 *Jadwal Pelajaran* (${j.hariSekolah} hari × ${j.jamPerHari} jam)\n${baris}\n_Mapel: ${j.mapel.join(', ')}_`;
}

// ── #393 Budaya & adat Nusantara ─────────────────────────────────────
/** @typedef {{ daerah: string, adat: string, kesenian: string, makananKhas: string }} Adat */
/** @type {Adat[]} */
export const ADAT_NUSANTARA = [
  { daerah: 'Jawa', adat: 'Tedak Siten (turun tanah) dan Saparan', kesenian: 'Wayang kulit, keroncong, ketoprak', makananKhas: 'Gudeg, sate klathak' }, { daerah: 'Sunda', adat: 'Hajat Lembur dan Mapag Sri (mengantar padi)', kesenian: 'Jaipong, angklung, wayang golek', makananKhas: 'Nasi timbel, surabi' },
  { daerah: 'Bali', adat: 'Ngaben (kremasi) dan Nyepi', kesenian: 'Kecak, Legong, Barong', makananKhas: 'Babi guling, sate lilit' }, { daerah: 'Batak', adat: 'Mangido Tuhor (permohonan calon menantu) dan Horja', kesenian: 'Gondang sabangunan, Tor-tor', makananKhas: 'Saksang, arsik' },
  { daerah: 'Minangkabau', adat: 'Makan Bajamba dan Batagak Penghulu', kesenian: 'Randai, saluang, silek (silat)', makananKhas: 'Rendang, sate Padang' }, { daerah: 'Dayak', adat: 'Gawai (festival syukur panen) dan ritual Hudoq', kesenian: 'Tari Hudoq, musik sape', makananKhas: 'Juhu singkah, ikan karing' },
  { daerah: 'Toraja', adat: 'Rambu Solo (upacara kematian) dan Rambu Tuka', kesenian: 'Ma\'badong, tari Padoa', makananKhas: 'Pa\'piong, deppa tori' }, { daerah: 'Asmat', adat: 'Pesta Bakar Batu dan ukir tiang bis (leluhur)', kesenian: 'Tari perang, ukiran Asmat', makananKhas: 'Papeda, sagu bakar' },
  { daerah: 'Bugis', adat: 'Mappacci (upacara pernikahan) dan Tudang Sipulung', kesenian: 'Tari Paduppa, epos La Galigo', makananKhas: 'Coto Makassar, pisang epe' }, { daerah: 'Sasak', adat: 'Nyangahatang (adat kawin Lombok)', kesenian: 'Peresean, gendang beleq', makananKhas: 'Ayam taliwang, sate rembiga' },
  { daerah: 'Betawi', adat: 'Hajatan Tana (hajat tanah) dan upacara kawin adat Betawi', kesenian: 'Ondel-ondel, lenong, topeng Betawi', makananKhas: 'Soto Betawi, kerak telor' }, { daerah: 'Madura', adat: 'Khaul (peringatan wafat) dan syukuran kerapan', kesenian: 'Kerapan sapi, saronen', makananKhas: 'Sate Madura, nase campur' },
  { daerah: 'Aceh', adat: 'Peusijuek (tepung tawar) dan khanduri', kesenian: 'Saman, seudati, rapai', makananKhas: 'Kuah beulangong, timphan' }, { daerah: 'Lampung', adat: 'Sekou Setong dan upacara pernikahan adat Nuwo', kesenian: 'Tari Sigeh Pengunten, tenun tapis', makananKhas: 'Seruit, sambal tempoyak' },
];
const ADAT_ALIAS = {
  minang: 'minangkabau', minangkabau: 'minangkabau', padang: 'minangkabau',
  melayu: 'minangkabau', jawi: 'jawa', jakarta: 'betawi', sunda: 'sunda', priangan: 'sunda',
};
/** Cari satu entri adat (pencocokan persis → substring); Error bersaran. */
function cariAdat(daerah) {
  const q = norm(daerah);
  if (!q) throw new Error('Tulis nama daerah/suku, contoh: .adat batak');
  const target = ADAT_ALIAS[q] || q;
  return (
    ADAT_NUSANTARA.find((a) => norm(a.daerah) === target) ||
    ADAT_NUSANTARA.find((a) => norm(a.daerah).includes(target)) ||
    ADAT_NUSANTARA.find((a) => target.includes(norm(a.daerah)))
  ) || null;
}
/** Info budaya & adat satu daerah/suku; Error bersaran bila tidak dikenal. @param {string} daerah @returns {Adat} */
export function adatInfo(daerah) {
  const hasil = cariAdat(daerah);
  if (!hasil) {
    const saran = saranMirip(norm(daerah), ADAT_NUSANTARA, (a) => a.daerah).map((a) => a.daerah).join(', ');
    throw new Error(`Daerah "${String(daerah).trim()}" tidak dikenal di bank adat.${saran ? ` Mungkin maksudmu: ${saran}.` : ''}`);
  }
  return structuredClone(hasil);
}
/** Format info adat untuk balasan chat. */
export function formatAdat(a) {
  return `🏺 *Adat ${a.daerah}*\n◉ Upacara adat: ${a.adat}\n◉ Kesenian: ${a.kesenian}\n◉ Makanan khas: ${a.makananKhas}`;
}

// ── #394 Pakaian & rumah adat ────────────────────────────────────────
/** @typedef {{ daerah: string, pakaian: string, rumah: string }} PakaianRumah */
/** @type {PakaianRumah[]} */
export const PAKAIAN_RUMAH = [
  { daerah: 'Jawa', pakaian: 'Kebaya, blangkon, dan kain jarik batik', rumah: 'Joglo' }, { daerah: 'Sunda', pakaian: 'Baju kesatrian, kebaya, dan kain tapih', rumah: 'Imah Julang Ngapak' },
  { daerah: 'Bali', pakaian: 'Kain Endek dengan payas agung dan udeng', rumah: 'Gapura Candi Bentar (angkul-angkul)' }, { daerah: 'Batak', pakaian: 'Ulos', rumah: 'Rumah Bolon' },
  { daerah: 'Minangkabau', pakaian: 'Baju Bundo Kanduang dan deta', rumah: 'Rumah Gadang' }, { daerah: 'Dayak', pakaian: 'Kalambi dengan hiasan manik (manikkam)', rumah: 'Rumah Panjang (Betang)' },
  { daerah: 'Toraja', pakaian: 'Baju kasalle dengan kain sarita', rumah: 'Tongkonan' }, { daerah: 'Asmat', pakaian: 'Koteka dan hiasan bulu kasuari', rumah: 'Rumah Jeu (jew)' },
  { daerah: 'Bugis', pakaian: 'Baju Wajo dan lipa\' saqbe (sarung sutra)', rumah: 'Ballaa\' Lompoa (rumah panggung)' }, { daerah: 'Sasak', pakaian: 'Lambung dan kain dodot', rumah: 'Bale Lumbung' },
  { daerah: 'Betawi', pakaian: 'Sadariah dan kebaya encim', rumah: 'Rumah Kebaya' }, { daerah: 'Madura', pakaian: 'Pesa\'an (kostum belang melintang)', rumah: 'Rumah Tadhah' },
  { daerah: 'Aceh', pakaian: 'Ulee balang', rumah: 'Rumoh Aceh' }, { daerah: 'Lampung', pakaian: 'Tenun tapis dan siger', rumah: 'Nuwo Sesat' },
];

/** Pakaian & rumah adat satu daerah/suku; Error bersaran bila tidak dikenal. @param {string} daerah @returns {PakaianRumah} */
export function adatRumah(daerah) {
  const q = norm(daerah);
  if (!q) throw new Error('Tulis nama daerah/suku, contoh: .rumahadat toraja');
  const target = ADAT_ALIAS[q] || q;
  const hasil =
    PAKAIAN_RUMAH.find((p) => norm(p.daerah) === target) ||
    PAKAIAN_RUMAH.find((p) => norm(p.daerah).includes(target)) ||
    PAKAIAN_RUMAH.find((p) => target.includes(norm(p.daerah)));
  if (!hasil) {
    const saran = saranMirip(q, PAKAIAN_RUMAH, (p) => p.daerah).map((p) => p.daerah).join(', ');
    throw new Error(`Daerah "${String(daerah).trim()}" tidak dikenal di bank pakaian/rumah adat.${saran ? ` Mungkin maksudmu: ${saran}.` : ''}`);
  }
  return structuredClone(hasil);
}
/** Lookup gabungan: adat + kesenian + makanan + pakaian + rumah adat. @param {string} daerah @returns {Adat & { pakaian: string, rumah: string }} */
export function adatLengkap(daerah) {
  const adat = adatInfo(daerah);
  const rumah = adatRumah(daerah);
  return { ...adat, pakaian: rumah.pakaian, rumah: rumah.rumah };
}
/** Format lookup gabungan adat untuk balasan chat. */
export function formatAdatLengkap(a) {
  return `${formatAdat(a)}\n◉ Pakaian adat: ${a.pakaian}\n◉ Rumah adat: ${a.rumah}`;
}

// ── #395 Permainan tradisional ───────────────────────────────────────
/** @typedef {{ nama: string, daerah: string, cara: string, alat?: string }} Tradisi */
/** @type {Tradisi[]} */
export const TRADISI_BANK = [
  { nama: 'Congklak', daerah: 'Betawi & Jawa', cara: 'Memindahkan biji melewati lubang-lubang ke lumbung sendiri; pemain dengan biji terbanyak menang.', alat: 'Papan 7 lubang + lumbung dan 98 biji' }, { nama: 'Gasing', daerah: 'Bangka Belitung', cara: 'Memutar gasing di telapak tangan lalu dilempar bersama pemain lain; gasing yang berputar paling lama menang.', alat: 'Gasing kayu dan tali pengikat' },
  { nama: 'Egrang', daerah: 'Jawa Barat & Jawa Tengah', cara: 'Berjalan di atas bambu tinggi sambil menjaga keseimbangan sampai garis finis.', alat: 'Dua batang bambu pijakan' }, { nama: 'Layangan', daerah: 'Bali', cara: 'Menerbangkan layangan dan mengadu ketinggian serta keindahan bentuk saat festival.', alat: 'Rangka bambu, kertas, dan benang' },
  { nama: 'Bekel', daerah: 'Jawa Barat & Yogyakarta', cara: 'Melempar bekel, menjemput butir satu per satu sambil menangkap bekel kembali sesuai urutan.', alat: 'Bekel logam dan 8-10 butir biji' }, { nama: 'Benteng', daerah: 'Jawa', cara: 'Dua tim saling berkejaran untuk menyentuh lawan; pemain berlindung di balik benteng timnya.' },
  { nama: 'Gobak Sodor', daerah: 'Jawa Tengah', cara: 'Tim penjaga memblokir lawan melewati garis lapangan; tim lawan harus lolos ke ujung lalu kembali tanpa tersentuh.' }, { nama: 'Mepantigan', daerah: 'Bali', cara: 'Beladiri gulat di sawah berlumpur: merebut celana lawan dan menjatuhkannya di luar batas.' },
  { nama: 'Karapan Sapi', daerah: 'Madura', cara: 'Sepasang sapi menarik kereta kayu balap sepanjang lintasan sekitar 100 meter.', alat: 'Sepasang sapi dan kereta kayu' }, { nama: 'Engklek', daerah: 'Jawa & Nusantara', cara: 'Melompat satu kaki melewati petak-petak sambil mengangkat catungan tanpa terjatuh.', alat: 'Catungan (pecahan bata/keramik)' },
  { nama: 'Cublak-Cublak Suweng', daerah: 'Jawa Tengah', cara: 'Dengan tangan di punggung, satu pemain menyembunyikan batu; yang lain menebak di tangan siapa batu itu.', alat: 'Satu batu kecil' }, { nama: 'Galah Asin', daerah: 'Jawa Barat (Sunda)', cara: 'Tim penjaga menangkap dan "mengasin" lawan yang mencoba menembus barisan menuju garis akhir.' },
  { nama: 'Hadang', daerah: 'Nusantara', cara: 'Tim penjaga melempar bola ke lawan yang menyeberang; lawan yang tertebas tetap aman di garis belakang.' }, { nama: 'Bakiak', daerah: 'Sumatera Barat', cara: 'Tiga orang satu tim melangkah serempak di atas kayu bakiak menuju garis finis.', alat: 'Kayu bakiak tiga lubang' },
  { nama: 'Calengklik', daerah: 'Kalimantan Tengah (Dayak)', cara: 'Menyambar kelereng dari gundukan tanah dengan dua batang kayu secepat mungkin.', alat: 'Dua batang kayu dan kelereng' }, { nama: 'Lompat Tali', daerah: 'Nusantara', cara: 'Dua pemain memutarkan tali karet bertingkat; pemain lain melompat melewatinya tanpa tersangkut.', alat: 'Tali karet rangkai' },
];

/** Cari permainan tradisional (cocokkan substring pada nama); Error bersaran. @param {string} nama @returns {Tradisi} */
export function tradisiInfo(nama) {
  const q = norm(nama);
  if (!q) throw new Error('Tulis nama permainan, contoh: .tradisi congklak');
  const alias = { dakon: 'congklak', dhakon: 'congklak', gbasot: 'gobak sodor', sondah: 'engklek', panjat: 'engklek' };
  const target = alias[q] || q;
  const hasil =
    TRADISI_BANK.find((t) => norm(t.nama) === target) ||
    TRADISI_BANK.find((t) => norm(t.nama).includes(target)) ||
    TRADISI_BANK.find((t) => target.includes(norm(t.nama).split(' ')[0]));
  if (!hasil) {
    const saran = saranMirip(q, TRADISI_BANK, (t) => t.nama).map((t) => t.nama).join(', ');
    throw new Error(`Permainan "${String(nama).trim()}" tidak ditemukan.${saran ? ` Mungkin maksudmu: ${saran}.` : ''}`);
  }
  return structuredClone(hasil);
}
/** Satu permainan tradisional acak (rand terinjeksi untuk test). */
export function tradisiAcak(rand = Math.random) {
  return structuredClone(pick(TRADISI_BANK, rand));
}
/** Format permainan tradisional untuk balasan chat. */
export function formatTradisi(t) {
  const alat = t.alat ? `\n◉ Alat: ${t.alat}` : '';
  return `🎎 *${t.nama}* (${t.daerah})\n◉ Cara main: ${t.cara}${alat}`;
}
