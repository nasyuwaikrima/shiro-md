// Fitur edukasi & bahasa data tanam (tanpa jaringan): kuis tata bahasa
// Indonesia (#346), latihan aksara Jawa (#347), kamus Jawa–Indonesia (#348),
// kamus Sunda–Indonesia (#349), kamus bahasa daerah lain (#350), kuis
// peribahasa (#351), dan olimpiade matematika SD/SMP (#352). Sesi per chat
// mengikuti pola kuis.js/karier.js: satu ronde aktif, jawab maju otomatis.

import { toAksara } from './aksara.js';

// ── Util bersama ─────────────────────────────────────────────────────

/** Normalisasi teks: buang diakritik, huruf kecil, buang tanda baca. */
function norm(teks) {
  return String(teks ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

/**
 * Kandidat saran: item yang versi ternormalisasi diawali awalan query.
 * @template T
 * @param {string} q Query yang sudah dinormalisasi.
 * @param {T[]} items
 * @param {(item: T) => string} ambil
 * @returns {T[]}
 */
function saranMirip(q, items, ambil) {
  const awal = q.slice(0, 3);
  return awal ? items.filter((item) => norm(ambil(item)).startsWith(awal)).slice(0, 4) : [];
}

/** Acak urutan salinan array (Fisher-Yates); array asli tidak disentuh. */
function acakUrutan(items, rand) {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.min(i, Math.floor(rand() * (i + 1)));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** Validasi integer dalam rentang; lempar Error bila di luar. */
function angkaDalam(nilai, min, maks, pesan) {
  if (typeof nilai !== 'number' || !Number.isInteger(nilai) || nilai < min || nilai > maks) throw new Error(pesan);
  return nilai;
}

/** State sesi aktif untuk chat (null bila tidak ada / kedaluwarsa). */
function ambilSesi(map, chatId, now = Date.now()) {
  const state = map.get(chatId);
  if (!state) return null;
  if (now >= state.expiresAt) {
    map.delete(chatId);
    return null;
  }
  return state;
}

export const EDUKASI_SESSION_TTL = 10 * 60_000;

/**
 * @typedef {Object} TampilMcq
 * @property {number} nomor Nomor soal berjalan, mulai dari 1.
 * @property {number} total Jumlah soal dalam ronde.
 * @property {string} tanya
 * @property {string[]} opsi
 */

/**
 * @typedef {Object} HasilMcq
 * @property {number} nomor Nomor soal yang barusan dijawab.
 * @property {number} total
 * @property {boolean} benar
 * @property {string} jawabanBenar
 * @property {string} jawabanUser
 * @property {{ benar: number, salah: number }} skor
 * @property {number} sisa Sisa soal setelah jawaban ini.
 * @property {string} [pembahasan] Bahas/arti singkat soal yang dijawab.
 * @property {TampilMcq} [berikutnya] Soal berikutnya, bila belum selesai.
 * @property {boolean} [selesai]
 * @property {string} [pesan] Ringkasan akhir, saat selesai.
 */

/**
 * @typedef {Object} SoalMcqBahas
 * @property {string} tanya
 * @property {string[]} opsi
 * @property {number} kunci Indeks opsi yang benar.
 * @property {string} bahas Pembahasan singkat.
 */

/**
 * Pabrik sesi MCQ per chat: bank diacak, jawaban A-D/1-4 (atau teks opsi),
 * maju otomatis, pembahasan per soal. Dipakai #346 (KBI), #347 (aksara),
 * dan #351 (peribahasa).
 * @param {Object} cfg
 * @param {string} cfg.judul
 * @param {SoalMcqBahas[]} cfg.bank
 * @param {string} cfg.perintah
 * @returns {{ mulai: (chatId: string, opts?: { jumlah?: number, rand?: () => number, now?: number }) => TampilMcq, jawab: (chatId: string, pilihan: string|number) => HasilMcq|{ error: string }|null, batal: (chatId: string) => boolean, formatSoal: (t: TampilMcq) => string }}
 */
function buatMcqEngine(cfg) {
  /** @type {Map<string, { soal: SoalMcqBahas[], idx: number, benar: number, salah: number, expiresAt: number }>} */
  const sesi = new Map();
  const tampil = (/** @type {{ soal: SoalMcqBahas[], idx: number }} */ state) => {
    const soal = state.soal[state.idx];
    return { nomor: state.idx + 1, total: state.soal.length, tanya: soal.tanya, opsi: [...soal.opsi] };
  };
  return {
    mulai(chatId, { jumlah = 5, rand = Math.random, now = Date.now() } = {}) {
      angkaDalam(jumlah, 1, cfg.bank.length, `Jumlah soal harus angka 1-${cfg.bank.length}. Contoh: ${cfg.perintah} 10`);
      const aktif = ambilSesi(sesi, chatId, now);
      if (aktif) {
        throw new Error(`Masih ada ${cfg.judul} berjalan (soal ${aktif.idx + 1}/${aktif.soal.length}). Ketik ${cfg.perintah} batal dulu.`);
      }
      const state = {
        soal: acakUrutan(cfg.bank, rand).slice(0, jumlah).map((s) => structuredClone(s)),
        idx: 0, benar: 0, salah: 0, expiresAt: now + EDUKASI_SESSION_TTL,
      };
      sesi.set(chatId, state);
      return tampil(state);
    },
    jawab(chatId, pilihan) {
      const state = ambilSesi(sesi, chatId);
      if (!state) return null;
      const raw = String(pilihan ?? '').trim();
      const kecil = raw.toLowerCase();
      let idxOpsi = /^[a-d]$/.test(kecil) ? kecil.charCodeAt(0) - 97 : /^[1-4]$/.test(kecil) ? Number(kecil) - 1 : -1;
      const soal = state.soal[state.idx];
      if (idxOpsi < 0) {
        // Teks opsi dicocokkan apa adanya: soal PUEBI sengaja membedakan
        // pilihan hanya lewat kapital/spasi/tanda hubung.
        idxOpsi = raw ? soal.opsi.findIndex((o) => o === raw) : -1;
      }
      if (idxOpsi < 0 || idxOpsi >= soal.opsi.length) {
        return { error: `Pilihan tidak dikenali. Jawab dengan huruf A-${'ABCD'[soal.opsi.length - 1]} atau tulis jawabannya.` };
      }
      const benar = idxOpsi === soal.kunci;
      if (benar) state.benar += 1; else state.salah += 1;
      const total = state.soal.length;
      state.idx += 1;
      const hasil = /** @type {HasilMcq} */ ({
        nomor: state.idx, total, benar,
        jawabanBenar: soal.opsi[soal.kunci], jawabanUser: soal.opsi[idxOpsi],
        skor: { benar: state.benar, salah: state.salah }, sisa: total - state.idx,
        pembahasan: soal.bahas,
      });
      if (state.idx >= total) {
        sesi.delete(chatId);
        hasil.selesai = true;
        hasil.pesan = `🏁 ${cfg.judul} selesai!\n◉ Skor: ${state.benar}/${total} (${Math.round((state.benar / total) * 100)}%)`;
      } else {
        hasil.berikutnya = tampil(state);
      }
      return hasil;
    },
    batal(chatId) {
      return sesi.delete(chatId);
    },
    formatSoal(t) {
      const opsi = t.opsi.map((o, i) => `${'ABCD'[i]}. ${o}`).join('\n');
      return `📝 *${cfg.judul}* — Soal ${t.nomor}/${t.total}\n◉ ${t.tanya}\n${opsi}\n_Balas huruf A-D • ${cfg.perintah} batal untuk berhenti_`;
    },
  };
}

// ── #346 Kuis tata bahasa Indonesia (PUEBI) ──────────────────────────

/** @type {SoalMcqBahas[]} */
export const KBI_SOAL = [
  { tanya: 'Penulisan yang baku untuk menunjukkan lokasi adalah...', opsi: ['dirumah', 'di rumah', 'di-rumah'], kunci: 1, bahas: 'Kata depan "di" penanda tempat ditulis terpisah: di rumah, di sekolah.' },
  { tanya: 'Penulisan yang baku untuk menyatakan waktu adalah...', opsi: ['dinihari', 'di-nihari', 'dini hari'], kunci: 2, bahas: '"Dini" ditulis terpisah dengan kata sesudahnya: dini hari, dini hari itu juga.' },
  { tanya: 'Penulisan yang baku untuk pindah tempat adalah...', opsi: ['ke pasar', 'kepasar', 'ke-pasar'], kunci: 0, bahas: 'Kata depan "ke" penanda arah ditulis terpisah: ke pasar, ke Jakarta.' },
  { tanya: 'Penulisan yang baku untuk bentuk pasif "makan" adalah...', opsi: ['di makan', 'dimakan', 'di-makan'], kunci: 1, bahas: '"Di-" sebagai awalan pasif ditulis serangkai: dimakan, ditulis, dibaca.' },
  { tanya: 'Penulisan yang baku untuk unggah berkas adalah...', opsi: ['diupload', 'di-upload', 'di upload'], kunci: 1, bahas: 'Kata asing berimbuhan Indonesia ditulis dengan tanda hubung: di-upload, menge-fax, e-mail.' },
  { tanya: 'Kata baku untuk gelar pelayan farmasi adalah...', opsi: ['apoteker', 'apotikker', 'apotheker'], kunci: 0, bahas: 'Bentuk baku: apoteker (tempatnya apotek). "Apotik" tidak baku.' },
  { tanya: 'Kata baku untuk "ijin" adalah...', opsi: ['ijin', 'izin', 'idzin'], kunci: 1, bahas: 'Bentuk baku: izin, izinkan. "Ijin" dan "idzin" tidak baku.' },
  { tanya: 'Kata baku untuk "praktek" adalah...', opsi: ['praktek', 'praktik', 'practic'], kunci: 1, bahas: 'Bentuk baku: praktik, praktikum. "Praktek" tidak baku.' },
  { tanya: 'Kata baku untuk "aktifitas" adalah...', opsi: ['aktivitas', 'aktifitas', 'activity'], kunci: 0, bahas: 'Bentuk baku: aktivitas (serapan kata aktiv). "Aktifitas" tidak baku.' },
  { tanya: 'Kata baku untuk "nomer" adalah...', opsi: ['nomer', 'nomor', 'noemer'], kunci: 1, bahas: 'Bentuk baku: nomor. "Nomer" tidak baku.' },
  { tanya: 'Kata baku untuk "resiko" adalah...', opsi: ['resiko', 'risiko', 'risko'], kunci: 1, bahas: 'Bentuk baku: risiko. "Resiko" tidak baku.' },
  { tanya: 'Kata baku untuk "hutang" adalah...', opsi: ['hutang', 'hutang piutang', 'utang'], kunci: 2, bahas: 'Bentuk baku: utang, berutang. "Hutang" tidak baku.' },
  { tanya: 'Penulisan nama hari dan tanggal yang baku adalah...', opsi: ['senin, 17 agustus 1945', 'Senin, 17 Agustus 1945', 'SENIN, 17 AGUSTUS 1945'], kunci: 1, bahas: 'Nama hari, nama bulan, dan angka tahun diawali huruf kapital: Senin, 17 Agustus 1945.' },
  { tanya: 'Penulisan kata ganti orang kedua yang santun di surat adalah...', opsi: ['yang terhormat anda', 'Anda yang terhormat', 'ANDA yang terhormat'], kunci: 1, bahas: 'Kata ganti orang kedua "Anda" diawali huruf kapital sebagai bentuk kesantunan.' },
  { tanya: 'Penulisan seribu rupiah yang baku adalah...', opsi: ['se ribu', 'se-ribu', 'seribu'], kunci: 2, bahas: 'Bentuk terikat "se-" ditulis serangkai: seribu, seratus, seribu rupiah.' },
  { tanya: 'Penulisan ulang kata yang baku untuk banyak anak adalah...', opsi: ['anak anak', 'anakanak', 'anak-anak'], kunci: 2, bahas: 'Kata ulang sempurna ditulis dengan tanda hubung: anak-anak, buku-buku.' },
  { tanya: 'Penulisan ulang sebagian yang baku untuk sehari demi sehari adalah...', opsi: ['sehari hari', 'seharihari', 'sehari-hari'], kunci: 2, bahas: 'Kata ulang sebagian ditulis dengan tanda hubung: sehari-hari, masing-masing.' },
  { tanya: 'Penulisan yang baku untuk penerbangan antar kota (bukan nama diri) adalah...', opsi: ['antar kota', 'antarkota', 'antar-kota'], kunci: 1, bahas: '"Antar" serangkai bila unsur berikutnya bukan nama diri: antarkota, antarnegara. Nama diri: antar-Jakarta.' },
  { tanya: 'Penulisan yang baku untuk di luar paket adalah...', opsi: ['non paket', 'non-paket', 'nonpaket'], kunci: 2, bahas: 'Bentuk terikat "non" ditulis serangkai: nonpaket, nonaktif, nontunai.' },
  { tanya: 'Penulisan angka rupiah sepuluh ribu yang baku adalah...', opsi: ['rp 10.000', 'Rp. 10.000', 'Rp10.000'], kunci: 2, bahas: 'Tanda Rp ditulis serangkai dengan angka; ribuan dipisah titik: Rp10.000.' },
  { tanya: 'Penulisan jam setengah delapan pagi yang baku adalah...', opsi: ['pukul 07.30 WIB', 'pukul 7,30 WIB', 'pukul 07:30 WIB'], kunci: 0, bahas: 'Pemisah jam dan menit adalah titik: pukul 07.30 WIB.' },
  { tanya: 'Penulisan angka desimal tiga koma lima yang baku adalah...', opsi: ['3.5', '3,5', '3 5'], kunci: 1, bahas: 'Tanda desimal dalam bahasa Indonesia adalah koma: 3,5; 12,75.' },
];

const kbiEngine = buatMcqEngine({ judul: 'Kuis Bahasa Indonesia', bank: KBI_SOAL, perintah: '.kbi' });

/** Mulai ronde kuis tata bahasa Indonesia (PUEBI) untuk chat. */
export const kbiMulai = kbiEngine.mulai;

/** Jawab soal KBI aktif (A-D / 1-4); null bila tanpa sesi, { error } bila pilihan tak dikenal. */
export const kbiJawab = kbiEngine.jawab;

/** Hentikan ronde KBI chat; return true bila ada ronde yang dihapus. */
export const kbiBatal = kbiEngine.batal;

/** Format soal KBI untuk balasan chat. */
export const formatKbiSoal = kbiEngine.formatSoal;

// ── #347 Latihan menulis aksara Jawa ─────────────────────────────────

/**
 * @typedef {Object} SoalAksara
 * @property {string} latin Kata Latin sumber.
 * @property {string} jawabanAksara Transliterasi aksara Jawa (Unicode).
 */

/**
 * Bank aksara Jawa: 15+ kata dengan transliterasi benar dari toAksara().
 * Semua kata sudah diverifikasi bolak-balik (toAksara + fromAksara).
 * @type {SoalAksara[]}
 */
export const AKSARA_LATIN = [
  'aku', 'ibu', 'guru', 'buku', 'meja', 'lima', 'satu', 'wong', 'omah',
  'kaki', 'mas', 'bocah', 'pitik', 'sapi', 'sekolah', 'murid', 'batu',
  'iwak', 'jagung', 'gendis', 'tuku', 'mangan', 'turun', 'lunga',
].map((latin) => ({ latin, jawabanAksara: toAksara(latin, 'jawa') }));

/**
 * Bank MCQ aksara: kunci = aksara benar, dua distraktor dari kata lain yang
 * panjang aksaranya terdekat (deterministik; posisi kunci dirotasi per
 * indeks agar tidak selalu sama).
 * @type {SoalMcqBahas[]}
 */
const AKSARA_MCQ = AKSARA_LATIN.map((s, i, bank) => {
  const mirip = bank
    .filter((t) => t.latin !== s.latin)
    .sort((a, b) => Math.abs(a.jawabanAksara.length - s.jawabanAksara.length) - Math.abs(b.jawabanAksara.length - s.jawabanAksara.length))
    .slice(0, 2)
    .map((t) => t.jawabanAksara);
  const benar = s.jawabanAksara;
  const opsi = i % 3 === 0 ? [benar, ...mirip] : i % 3 === 1 ? [mirip[0], benar, mirip[1]] : [...mirip, benar];
  return {
    tanya: `Tulis "${s.latin}" dalam aksara Jawa:`,
    opsi,
    kunci: opsi.indexOf(benar),
    bahas: `Aksara benar untuk "${s.latin}" adalah ${benar}.`,
  };
});

const aksaraEngine = buatMcqEngine({ judul: 'Latihan Aksara Jawa', bank: AKSARA_MCQ, perintah: '.latihaksara' });

/**
 * Mulai ronde latihan aksara Jawa: 5 soal, tiap soal 3 pilihan aksara.
 * @param {string} chatId
 * @param {{ rand?: () => number, now?: number }} [opts]
 * @returns {TampilMcq}
 */
export const aksaraLatihan = aksaraEngine.mulai;

/**
 * Jawab soal aksara aktif dengan pilihan 1-3 (atau A-C); null bila tanpa
 * sesi, { error } bila pilihan tidak dikenal.
 * @param {string} chatId
 * @param {string|number} pilihan
 * @returns {HasilMcq|{ error: string }|null}
 */
export const aksaraJawab = aksaraEngine.jawab;

/** Hentikan ronde latihan aksara chat; return true bila ada ronde yang dihapus. */
export const aksaraBatal = aksaraEngine.batal;

/** Format soal aksara untuk balasan chat (pilihan bernomor 1-3). */
export function formatAksaraSoal(t) {
  const opsi = t.opsi.map((o, i) => `${i + 1}. ${o}`).join('\n');
  return `✍️ *Latihan Aksara Jawa* — Soal ${t.nomor}/${t.total}\n◉ ${t.tanya}\n${opsi}\n_Balas angka 1-3 • .latihaksara batal untuk berhenti_`;
}

// ── Kamus dua arah (Jawa #348, Sunda #349) ───────────────────────────

/** @typedef {{ jawa: string, indonesia: string, contoh?: string }} EntriKamus */

/**
 * Mesin pencari kamus dua arah: cocokkan substring pada kolom asing dan
 * Indonesia. Error bersaran bila kosong atau tidak ditemukan.
 * @template {{ jawa: string, indonesia: string }} T
 * @param {T[]} bank
 * @param {string} kata
 * @param {string} labelNama Nama bahasa untuk pesan error.
 * @param {(e: T) => string} ambilKata
 * @param {string} contohPerintah
 * @returns {T}
 */
function cariKamus(bank, kata, labelNama, ambilKata, contohPerintah) {
  const q = norm(kata);
  if (!q) throw new Error(`Tulis kata yang mau dicari, contoh: ${contohPerintah}`);
  const hasil =
    bank.find((e) => norm(ambilKata(e)) === q) ||
    bank.find((e) => norm(e.indonesia) === q) ||
    bank.find((e) => norm(ambilKata(e)).includes(q) || norm(e.indonesia).includes(q)) ||
    bank.find((e) => q.includes(norm(ambilKata(e))) || q.includes(norm(e.indonesia)));
  if (!hasil) {
    const saran = saranMirip(q, bank, ambilKata).map(ambilKata).join(', ');
    throw new Error(`Kata "${String(kata).trim()}" tidak ditemukan di kamus ${labelNama}.${saran ? ` Mungkin maksudmu: ${saran}.` : ''}`);
  }
  return structuredClone(hasil);
}

/** Format entri kamus Jawa/Sunda untuk balasan chat. */
export function formatEntriKamus(entri, label) {
  const contoh = entri.contoh ? `\n◉ Contoh: ${entri.contoh}` : '';
  return `📖 *${label}: ${entri.jawa}*\n◉ Arti: ${entri.indonesia}${contoh}`;
}

// ── #348 Kamus Jawa–Indonesia ────────────────────────────────────────

/** @type {EntriKamus[]} */
export const KAMUS_JAWA = [
  { jawa: 'aku', indonesia: 'saya', contoh: 'Aku arep lunga. — Saya mau pergi.' },
  { jawa: 'kowe', indonesia: 'kamu', contoh: 'Kowe lunga ndi? — Kamu pergi ke mana?' },
  { jawa: 'dheweke', indonesia: 'dia' },
  { jawa: 'banyu', indonesia: 'air', contoh: 'Ngombe banyu. — Minum air.' },
  { jawa: 'mangan', indonesia: 'makan', contoh: 'Ayo mangan. — Ayo makan.' },
  { jawa: 'turu', indonesia: 'tidur' },
  { jawa: 'lunga', indonesia: 'pergi', contoh: 'Lunga pasar. — Pergi ke pasar.' },
  { jawa: 'tuku', indonesia: 'membeli' },
  { jawa: 'adus', indonesia: 'mandi' },
  { jawa: 'endhog', indonesia: 'telur' },
  { jawa: 'pitik', indonesia: 'ayam' },
  { jawa: 'omah', indonesia: 'rumah', contoh: 'Omahku gedhe. — Rumahku besar.' },
  { jawa: 'mas', indonesia: 'emas' },
  { jawa: 'wong', indonesia: 'orang' },
  { jawa: 'bocah', indonesia: 'anak kecil' },
  { jawa: 'penak', indonesia: 'enak, mudah' },
  { jawa: 'abot', indonesia: 'berat' },
  { jawa: 'entheng', indonesia: 'ringan' },
  { jawa: 'apik', indonesia: 'baik, bagus' },
  { jawa: 'ala', indonesia: 'jelek, buruk' },
  { jawa: 'akeh', indonesia: 'banyak' },
  { jawa: 'sithik', indonesia: 'sedikit' },
  { jawa: 'adoh', indonesia: 'jauh' },
  { jawa: 'cedhak', indonesia: 'dekat' },
  { jawa: 'bengi', indonesia: 'malam' },
  { jawa: 'enjing', indonesia: 'pagi' },
  { jawa: 'geni', indonesia: 'api' },
  { jawa: 'lemah', indonesia: 'tanah' },
  { jawa: 'lintang', indonesia: 'bintang' },
  { jawa: 'iwak', indonesia: 'ikan' },
  { jawa: 'sega', indonesia: 'nasi' },
  { jawa: 'godhong', indonesia: 'daun' },
  { jawa: 'uyah', indonesia: 'garam' },
  { jawa: 'mrica', indonesia: 'merica' },
  { jawa: 'brambang', indonesia: 'bawang merah' },
  { jawa: 'godhog', indonesia: 'merebus' },
  { jawa: 'nyapu', indonesia: 'menyapu' },
  { jawa: 'guyu', indonesia: 'tertawa' },
  { jawa: 'nangis', indonesia: 'menangis' },
  { jawa: 'isin', indonesia: 'malu' },
  { jawa: 'seneng', indonesia: 'senang, suka' },
  { jawa: 'ayu', indonesia: 'cantik' },
];

/** Cari entri kamus Jawa–Indonesia (substring dua arah jawa ↔ Indonesia). */
export function kamusJawa(kata) {
  return cariKamus(KAMUS_JAWA, kata, 'Jawa', (e) => e.jawa, '.kamujawa banyu');
}

// ── #349 Kamus Sunda–Indonesia ───────────────────────────────────────

/** @type {EntriKamus[]} */
export const KAMUS_SUNDA = [
  { jawa: 'abdi', indonesia: 'saya, hamba' },
  { jawa: 'anjeun', indonesia: 'kamu (sopan)' },
  { jawa: 'manehna', indonesia: 'dia' },
  { jawa: 'cai', indonesia: 'air', contoh: 'Nginum cai. — Minum air.' },
  { jawa: 'dahar', indonesia: 'makan' },
  { jawa: 'sare', indonesia: 'tidur' },
  { jawa: 'indit', indonesia: 'pergi', contoh: 'Indit ka pasar. — Pergi ke pasar.' },
  { jawa: 'meuli', indonesia: 'membeli' },
  { jawa: 'ngeunah', indonesia: 'enak' },
  { jawa: 'beurat', indonesia: 'berat' },
  { jawa: 'hampang', indonesia: 'ringan' },
  { jawa: 'endog', indonesia: 'telur' },
  { jawa: 'hayam', indonesia: 'ayam' },
  { jawa: 'ucing', indonesia: 'kucing' },
  { jawa: 'imah', indonesia: 'rumah', contoh: 'Imahna badag. — Rumahnya besar.' },
  { jawa: 'sapéda', indonesia: 'sepeda' },
  { jawa: 'saé', indonesia: 'baik, bagus' },
  { jawa: 'goréng', indonesia: 'jelek, buruk' },
  { jawa: 'réa', indonesia: 'banyak' },
  { jawa: 'sakedik', indonesia: 'sedikit' },
  { jawa: 'deukeut', indonesia: 'dekat' },
  { jawa: 'peuting', indonesia: 'malam' },
  { jawa: 'isuk', indonesia: 'pagi' },
  { jawa: 'awan', indonesia: 'siang' },
  { jawa: 'geni', indonesia: 'api' },
  { jawa: 'taneuh', indonesia: 'tanah' },
  { jawa: 'béntang', indonesia: 'bintang' },
  { jawa: 'panonpoé', indonesia: 'matahari' },
  { jawa: 'lauk', indonesia: 'ikan' },
  { jawa: 'sangu', indonesia: 'bekal' },
  { jawa: 'deui', indonesia: 'lagi, kembali' },
  { jawa: 'sieun', indonesia: 'takut' },
  { jawa: 'basa', indonesia: 'bahasa', contoh: 'Basa Sunda. — Bahasa Sunda.' },
  { jawa: 'beunghar', indonesia: 'kaya' },
  { jawa: 'dulur', indonesia: 'saudara' },
  { jawa: 'kolot', indonesia: 'tua' },
  { jawa: 'nuhun', indonesia: 'terima kasih' },
  { jawa: 'mangga', indonesia: 'silakan' },
  { jawa: 'punten', indonesia: 'maaf, permisi' },
  { jawa: 'leres', indonesia: 'benar' },
  { jawa: 'leumpang', indonesia: 'berjalan' },
  { jawa: 'bagja', indonesia: 'bahagia' },
];

/** Cari entri kamus Sunda–Indonesia (substring dua arah sunda ↔ Indonesia). */
export function kamusSunda(kata) {
  return cariKamus(KAMUS_SUNDA, kata, 'Sunda', (e) => e.jawa, '.kamussunda cai');
}

// ── #350 Kamus bahasa daerah lain ────────────────────────────────────

/** @typedef {{ bahasa: string, kata: string, arti: string }} EntriDaerah */

/** @type {Record<string, string>} */
export const DAERAH_LAIN = {
  betawi: 'Betawi', minang: 'Minangkabau', batak: 'Batak', madura: 'Madura', bugis: 'Bugis',
};

/** @type {EntriDaerah[]} */
export const KAMUS_DAERAH_LAIN = [
  { bahasa: 'betawi', kata: 'abang', arti: 'kakak laki-laki' },
  { bahasa: 'betawi', kata: 'nyokap', arti: 'ibu' },
  { bahasa: 'betawi', kata: 'bokap', arti: 'ayah' },
  { bahasa: 'betawi', kata: 'gelut', arti: 'bertengkar' },
  { bahasa: 'betawi', kata: 'oray', arti: 'ular' },
  { bahasa: 'betawi', kata: 'kagit', arti: 'uang' },
  { bahasa: 'betawi', kata: 'molor', arti: 'tidur' },
  { bahasa: 'minang', kata: 'daki', arti: 'naik' },
  { bahasa: 'minang', kata: 'urang', arti: 'orang' },
  { bahasa: 'minang', kata: 'tuang', arti: 'makan (halus)' },
  { bahasa: 'minang', kata: 'kancang', arti: 'cepat' },
  { bahasa: 'minang', kata: 'lambek', arti: 'mulut' },
  { bahasa: 'minang', kata: 'ampek', arti: 'empat' },
  { bahasa: 'minang', kata: 'salapan', arti: 'delapan' },
  { bahasa: 'batak', kata: 'ama', arti: 'ayah' },
  { bahasa: 'batak', kata: 'ina', arti: 'ibu' },
  { bahasa: 'batak', kata: 'boru', arti: 'anak perempuan' },
  { bahasa: 'batak', kata: 'mangan', arti: 'makan' },
  { bahasa: 'batak', kata: 'modom', arti: 'tidur' },
  { bahasa: 'batak', kata: 'horas', arti: 'salam selamat (ucapan Batak)' },
  { bahasa: 'batak', kata: 'ulos', arti: 'kain adat Batak' },
  { bahasa: 'madura', kata: 'abâ', arti: 'murah' },
  { bahasa: 'madura', kata: "tello'", arti: 'tiga' },
  { bahasa: 'madura', kata: "empa'", arti: 'empat' },
  { bahasa: 'madura', kata: 'papet', arti: 'pandai, pintar' },
  { bahasa: 'madura', kata: 'kella', arti: 'pergi' },
  { bahasa: 'madura', kata: "odhi'", arti: 'hidup' },
  { bahasa: 'madura', kata: 'matè', arti: 'mati' },
  { bahasa: 'bugis', kata: 'ketek', arti: 'kecil' },
  { bahasa: 'bugis', kata: 'lompo', arti: 'besar' },
  { bahasa: 'bugis', kata: 'juku', arti: 'ikan' },
  { bahasa: 'bugis', kata: 'bola', arti: 'rumah' },
  { bahasa: 'bugis', kata: "ana'", arti: 'anak' },
  { bahasa: 'bugis', kata: 'bulaeng', arti: 'emas' },
  { bahasa: 'bugis', kata: 'maté', arti: 'mati' },
  { bahasa: 'bugis', kata: 'tau', arti: 'orang, manusia' },
];

/**
 * Cari entri kamus bahasa daerah (betawi, minang, batak, madura, bugis):
 * cocokkan substring dua arah pada kata dan arti. Error bersaran bila
 * bahasa tidak dikenal atau kata tidak ditemukan.
 * @param {string} bahasa
 * @param {string} kata
 * @returns {EntriDaerah}
 */
export function kamusDaerahLain(bahasa, kata) {
  const key = String(bahasa ?? '').trim().toLowerCase();
  if (!Object.prototype.hasOwnProperty.call(DAERAH_LAIN, key)) {
    throw new Error(`Bahasa "${String(bahasa ?? '').trim()}" tidak tersedia. Pilih: ${Object.keys(DAERAH_LAIN).join(', ')}.`);
  }
  const bank = KAMUS_DAERAH_LAIN.filter((e) => e.bahasa === key);
  const q = norm(kata);
  if (!q) throw new Error(`Tulis kata ${DAERAH_LAIN[key]} yang mau dicari, contoh: .kamudll bugis bola`);
  const hasil =
    bank.find((e) => norm(e.kata) === q || norm(e.arti) === q) ||
    bank.find((e) => norm(e.kata).includes(q) || norm(e.arti).includes(q)) ||
    bank.find((e) => q.includes(norm(e.kata)));
  if (!hasil) {
    const saran = saranMirip(q, bank, (e) => e.kata).map((e) => e.kata).join(', ');
    throw new Error(`Kata "${String(kata).trim()}" tidak ditemukan di kamus ${DAERAH_LAIN[key]}.${saran ? ` Mungkin maksudmu: ${saran}.` : ''}`);
  }
  return structuredClone(hasil);
}

/**
 * Daftar bahasa yang tersedia beserta jumlah entri kamusnya.
 * @returns {Array<{ bahasa: string, label: string, jumlah: number }>}
 */
export function kamusDaerahLainList() {
  return Object.entries(DAERAH_LAIN).map(([bahasa, label]) => ({
    bahasa,
    label,
    jumlah: KAMUS_DAERAH_LAIN.filter((e) => e.bahasa === bahasa).length,
  }));
}

/** Format entri kamus daerah untuk balasan chat. */
export function formatEntriDaerah(e) {
  return `📖 *${DAERAH_LAIN[e.bahasa]}: ${e.kata}*\n◉ Arti: ${e.arti}`;
}

// ── #351 Kuis peribahasa Indonesia ───────────────────────────────────

/** @typedef {{ peribahasa: string, arti: string, opsi: string[], kunci: number }} SoalPeribahasa */

/** @type {SoalPeribahasa[]} */
export const PERIBAHASA = [
  { peribahasa: 'Berat sama dipikul, ringan sama dijinjing', arti: 'tolong-menolong dalam susah dan senang', opsi: ['tolong-menolong dalam susah dan senang', 'menanggung beban tanpa bantuan siapa pun', 'pekerjaan berat yang selesai dengan cepat'], kunci: 0 },
  { peribahasa: 'Ada udang di balik batu', arti: 'ada niat tersembunyi di balik suatu tindakan', opsi: ['sumber rezeki yang tersembunyi', 'ada niat tersembunyi di balik suatu tindakan', 'masalah yang sukar diselesaikan'], kunci: 1 },
  { peribahasa: 'Air beriak tanda tak dalam', arti: 'orang yang banyak bicara jarang berisi ilmunya', opsi: ['air tenang menghanyutkan', 'orang pendiam disukai banyak orang', 'orang yang banyak bicara jarang berisi ilmunya'], kunci: 2 },
  { peribahasa: 'Bagai pinang dibelah dua', arti: 'dua orang sangat mirip (lazim untuk kembar)', opsi: ['dua orang sangat mirip (lazim untuk kembar)', 'berselisih paham dan berpisah', 'pecah belah karena perdebatan'], kunci: 0 },
  { peribahasa: 'Bagai air di daun talas', arti: 'tidak bertahan lama di satu tempat', opsi: ['rezeki yang lancar mengalir', 'tidak bertahan lama di satu tempat', 'suka membuang-buang uang'], kunci: 1 },
  { peribahasa: 'Bagai pungguk merindukan bulan', arti: 'mendambakan sesuatu yang mustahil didapat', opsi: ['bermimpi menjadi kaya mendadak', 'mendambakan sesuatu yang mustahil didapat', 'menunggu keberuntungan datang'], kunci: 1 },
  { peribahasa: 'Besar pasak daripada tiang', arti: 'pengeluaran lebih besar daripada pendapatan', opsi: ['ambisi melebihi kemampuan sendiri', 'bangunan yang dibangun sembarangan', 'pengeluaran lebih besar daripada pendapatan'], kunci: 2 },
  { peribahasa: 'Bunga tepi jalan', arti: 'wanita cantik yang tidak dapat dimiliki', opsi: ['sesuatu yang indah namun dibiarkan layu', 'wanita cantik yang tidak dapat dimiliki', 'pemandangan indah di tepi jalan'], kunci: 1 },
  { peribahasa: 'Di mana bumi dipijak, di situ langit dijunjung', arti: 'menghormati adat dan aturan tempat kita tinggal', opsi: ['bersyukur atas rezeki yang ada', 'menghormati adat dan aturan tempat kita tinggal', 'merantau membawa keberuntungan'], kunci: 1 },
  { peribahasa: 'Gajah di pelupuk mata tak tampak, kuman di seberang lautan tampak', arti: 'kelemahan sendiri tidak disadari, kelemahan orang lain terlihat jelas', opsi: ['kelemahan sendiri tidak disadari, kelemahan orang lain terlihat jelas', 'melihat masa depan terlalu jauh', 'menyombongkan diri kepada orang lain'], kunci: 0 },
  { peribahasa: 'Habis manis sepah dibuang', arti: 'ditinggalkan setelah tidak ada lagi manfaatnya', opsi: ['suka berpisah setelah bertengkar', 'ditinggalkan setelah tidak ada lagi manfaatnya', 'menikmati hasil kerja orang lain'], kunci: 1 },
  { peribahasa: 'Karena nila setitik, rusak susu sebelanga', arti: 'kesalahan kecil merusak kebaikan yang banyak', opsi: ['sumbang mahram merusak keluarga', 'menabung sedikit demi masa depan', 'kesalahan kecil merusak kebaikan yang banyak'], kunci: 2 },
  { peribahasa: 'Kalah jadi abu, menang jadi arang', arti: 'perpecahan atau perang merugikan semua pihak', opsi: ['perpecahan atau perang merugikan semua pihak', 'kekalahan mengajarkan kesabaran', 'kemenangan yang diperoleh dengan korban'], kunci: 0 },
  { peribahasa: 'Lemah tebang gunting', arti: 'orang yang lemah dikeroyok atau ditindas bersama-sama', opsi: ['alat tumpul lebih mudah dipakai', 'orang yang lemah dikeroyok atau ditindas bersama-sama', 'kerja keras akhirnya berhasil'], kunci: 1 },
  { peribahasa: 'Melepas batuk di tangga', arti: 'pekerjaan yang tidak tuntas atau setengah jalan', opsi: ['melepas tanggung jawab kepada orang lain', 'pekerjaan yang tidak tuntas atau setengah jalan', 'berharap pada orang yang tidak berdaya'], kunci: 1 },
  { peribahasa: 'Sepandai-pandai tupai melompat, akhirnya jatuh juga', arti: 'orang sepintar apa pun pasti ada kesalahannya juga', opsi: ['orang sepintar apa pun pasti ada kesalahannya juga', 'gerakan melompat yang gagal', 'kesombongan berakhir dengan kejayaan'], kunci: 0 },
  { peribahasa: 'Sediak payung sebelum hujan', arti: 'bersiap menghadapi masalah sebelum datang', opsi: ['membeli barang saat harga murah', 'bersiap menghadapi masalah sebelum datang', 'menunggu sampai kejadian terjadi'], kunci: 1 },
  { peribahasa: 'Tong kosong nyaring bunyinya', arti: 'orang yang kurang berilmu banyak bicaranya', opsi: ['orang yang kurang berilmu banyak bicaranya', 'wadah kosong lebih mudah dibawa', 'kritik selalu datang dari orang bodoh'], kunci: 0 },
  { peribahasa: 'Sambil menyelam minum air', arti: 'mengerjakan dua hal sekaligus dalam satu waktu', opsi: ['mengambil keuntungan dari penderitaan orang', 'mengerjakan dua hal sekaligus dalam satu waktu', 'menumpang kesenangan orang lain'], kunci: 1 },
  { peribahasa: 'Air dicincang tak putus', arti: 'silaturahmi kekerabatan tidak akan terputus', opsi: ['permusuhan keluarga tidak berakhir', 'silaturahmi kekerabatan tidak akan terputus', 'cucuran air yang tak pernah habis'], kunci: 1 },
  { peribahasa: 'Berakit-rakit ke hulu', arti: 'bersusah payah dahulu untuk mencapai tujuan', opsi: ['bepergian dengan perahu ke hulu sungai', 'bersusah payah dahulu untuk mencapai tujuan', 'berjuang bersama-sama sampai berhasil'], kunci: 1 },
  { peribahasa: 'Bagai katak dalam tempurung', arti: 'orang yang pengetahuannya sempit dan tak mau terbuka', opsi: ['orang yang pengetahuannya sempit dan tak mau terbuka', 'orang yang hidupnya tertutup dari dunia luar', 'orang pendiam yang penuh rahasia'], kunci: 0 },
];

const peribahasaEngine = buatMcqEngine({
  judul: 'Kuis Peribahasa',
  bank: PERIBAHASA.map((p) => ({ tanya: `Apa arti peribahasa "${p.peribahasa}"?`, opsi: p.opsi, kunci: p.kunci, bahas: p.arti })),
  perintah: '.peribahasa2',
});

/** Mulai ronde kuis peribahasa untuk chat. */
export const peribahasaKuis = peribahasaEngine.mulai;

/** Jawab soal peribahasa aktif (A-D / 1-4); null bila tanpa sesi, { error } bila pilihan tak dikenal. */
export const peribahasaJawab = peribahasaEngine.jawab;

/** Hentikan ronde peribahasa chat; return true bila ada ronde yang dihapus. */
export const peribahasaBatal = peribahasaEngine.batal;

/** Format soal peribahasa untuk balasan chat. */
export const formatPeribahasaSoal = peribahasaEngine.formatSoal;

// ── #352 Latihan olimpiade matematika SD/SMP ─────────────────────────

/** @typedef {'sd'|'smp'} OlimLevel */
/** @typedef {'campur'|OlimLevel} OlimLevelKey */

/** @type {Record<OlimLevel, string>} */
export const OLIM_LEVEL = { sd: 'SD', smp: 'SMP' };

/** @typedef {{ level: OlimLevel, tanya: string, jawaban: number, petunjuk?: string }} SoalOlim */

/** @type {SoalOlim[]} */
export const OLIM_SOAL = [
  { level: 'sd', tanya: 'KPK dari 4 dan 6 adalah...', jawaban: 12, petunjuk: 'Kelipatan bersama terkecil.' },
  { level: 'sd', tanya: 'FPB dari 18 dan 24 adalah...', jawaban: 6, petunjuk: 'Faktor bersama terbesar.' },
  { level: 'sd', tanya: 'Keliling persegi dengan sisi 7 cm adalah... cm', jawaban: 28 },
  { level: 'sd', tanya: 'Luas persegi panjang 8 cm × 5 cm adalah... cm²', jawaban: 40 },
  { level: 'sd', tanya: '3/4 dari 20 adalah...', jawaban: 15, petunjuk: 'Bagi 4, kalikan 3.' },
  { level: 'sd', tanya: 'Deret: 2, 5, 8, 11, ... Angka berikutnya?', jawaban: 14, petunjuk: 'Selisih antar suku tetap.' },
  { level: 'sd', tanya: '25% dari 80 adalah...', jawaban: 20, petunjuk: 'Seperempat dari 80.' },
  { level: 'sd', tanya: 'Keliling persegi 36 cm. Panjang satu sisinya... cm', jawaban: 9 },
  { level: 'sd', tanya: 'Rata-rata dari 4, 8, dan 12 adalah...', jawaban: 8 },
  { level: 'sd', tanya: 'Deret: 1, 1, 2, 3, 5, 8, ... Angka berikutnya?', jawaban: 13, petunjuk: 'Jumlahkan dua angka sebelumnya.' },
  { level: 'sd', tanya: 'Keliling persegi panjang p = 12 cm dan l = 7 cm adalah... cm', jawaban: 38 },
  { level: 'smp', tanya: 'Jika 3x + 5 = 20, maka nilai x adalah...', jawaban: 5 },
  { level: 'smp', tanya: 'Luas lingkaran dengan jari-jari 7 cm (π = 22/7) adalah... cm²', jawaban: 154 },
  { level: 'smp', tanya: 'Sisi miring segitiga siku-siku dengan sisi 6 dan 8 adalah...', jawaban: 10, petunjuk: 'Teorema Pythagoras.' },
  { level: 'smp', tanya: 'Deret aritmetika 3, 7, 11, ... Suku ke-10 adalah...', jawaban: 39, petunjuk: 'Un = a + (n-1)b.' },
  { level: 'smp', tanya: 'Deret geometri 2, 6, 18, ... Suku ke-5 adalah...', jawaban: 162, petunjuk: 'Rasio = 3.' },
  { level: 'smp', tanya: '2³ × 2⁴ = 2 pangkat berapa? (tulis angka pangkatnya)', jawaban: 7, petunjuk: 'Pangkat dijumlahkan.' },
  { level: 'smp', tanya: 'Volume kubus 216 cm³. Panjang rusuknya... cm', jawaban: 6 },
  { level: 'smp', tanya: 'Diskon 20% dari barang Rp150.000 adalah Rp... (tulis angkanya)', jawaban: 30000 },
  { level: 'smp', tanya: 'Perjalanan 240 km ditempuh dengan kecepatan 60 km/jam. Waktu tempuh... jam', jawaban: 4 },
  { level: 'smp', tanya: 'Skala peta 1:100.000. Jarak di peta 5 cm berarti jarak sebenarnya... km', jawaban: 5, petunjuk: '1 cm = 1 km.' },
  { level: 'smp', tanya: 'Luas trapesium dengan sisi sejajar 10 dan 14 serta tinggi 5 adalah...', jawaban: 60, petunjuk: '½ (a + b) × t.' },
];

/**
 * @typedef {Object} TampilOlim
 * @property {number} nomor Nomor soal berjalan, mulai dari 1.
 * @property {number} total Jumlah soal dalam ronde.
 * @property {OlimLevelKey} level Level ronde (campur/sd/smp).
 * @property {string} tanya
 * @property {number} jawabanBenar Jawaban eksak soal aktif (untuk handler).
 * @property {string} [petunjuk]
 */

/**
 * @typedef {Object} HasilOlim
 * @property {number} nomor Nomor soal yang barusan dijawab.
 * @property {number} total
 * @property {boolean} benar
 * @property {number} jawabanBenar
 * @property {number} jawabanUser
 * @property {OlimLevel} level Level soal yang dijawab.
 * @property {string} [petunjuk]
 * @property {{ benar: number, salah: number }} skor
 * @property {number} sisa Sisa soal setelah jawaban ini.
 * @property {TampilOlim} [berikutnya] Soal berikutnya, bila belum selesai.
 * @property {boolean} [selesai]
 * @property {string} [pesan] Ringkasan akhir, saat selesai.
 */

/** @type {Map<string, { soal: SoalOlim[], idx: number, benar: number, salah: number, level: OlimLevelKey, expiresAt: number }>} */
const olimSesi = new Map();

/**
 * Parse jawaban angka: dukung "400.000" (ribuan titik), "3,5" (desimal
 * koma), dan "400000". Return null bila bukan angka.
 * @param {string|number} input
 * @returns {number|null}
 */
function parseAngka(input) {
  const raw = String(input ?? '').trim().replace(/^rp/i, '').replace(/\s+/g, '');
  if (!raw || !/^[-+]?\d([.,\d]*)?$/.test(raw)) return null;
  const negatif = raw.startsWith('-');
  const bersih = raw.replace(/^[-+]/, '').replace(/\./g, '').replace(',', '.');
  const nilai = Number(bersih);
  if (!Number.isFinite(nilai)) return null;
  return negatif ? -nilai : nilai;
}

/** Tampilan soal olim aktif untuk chat. */
function tampilOlim(state) {
  const soal = state.soal[state.idx];
  /** @type {TampilOlim} */
  const tampil = {
    nomor: state.idx + 1, total: state.soal.length,
    level: state.level, tanya: soal.tanya, jawabanBenar: soal.jawaban,
  };
  if (soal.petunjuk) tampil.petunjuk = soal.petunjuk;
  return tampil;
}

/**
 * Mulai ronde olimpiade matematika. Melempar Error bila level tidak dikenal
 * atau masih ada ronde berjalan.
 * @param {string} chatId
 * @param {{ level?: string, jumlah?: number, rand?: () => number, now?: number }} [opts]
 * @returns {TampilOlim}
 */
export function olimMulai(chatId, { level = 'campur', jumlah = 5, rand = Math.random, now = Date.now() } = {}) {
  const key = String(level ?? '').trim().toLowerCase();
  if (!['campur', 'sd', 'smp'].includes(key)) {
    throw new Error(`Level "${String(level ?? '').trim()}" tidak dikenal. Pilih: campur, sd, smp.`);
  }
  angkaDalam(jumlah, 1, OLIM_SOAL.length, `Jumlah soal harus angka 1-${OLIM_SOAL.length}.`);
  const aktif = ambilSesi(olimSesi, chatId, now);
  if (aktif) {
    throw new Error(`Masih ada latihan olim berjalan (soal ${aktif.idx + 1}/${aktif.soal.length}). Ketik .olim batal dulu.`);
  }
  const bank = key === 'campur' ? OLIM_SOAL : OLIM_SOAL.filter((s) => s.level === key);
  const state = {
    soal: acakUrutan(bank, rand).slice(0, jumlah).map((s) => structuredClone(s)),
    idx: 0, benar: 0, salah: 0,
    level: /** @type {OlimLevelKey} */ (key),
    expiresAt: now + EDUKASI_SESSION_TTL,
  };
  olimSesi.set(chatId, state);
  return tampilOlim(state);
}

/**
 * Jawab soal olim aktif dengan angka (penilaian eksak); null bila tanpa
 * sesi, { error } bila jawaban bukan angka.
 * @param {string} chatId
 * @param {string|number} angka
 * @returns {HasilOlim|{ error: string }|null}
 */
export function olimJawab(chatId, angka) {
  const state = ambilSesi(olimSesi, chatId);
  if (!state) return null;
  const nilai = parseAngka(angka);
  if (nilai === null) {
    return { error: 'Jawaban harus berupa angka. Contoh: .olim 25' };
  }
  const soal = state.soal[state.idx];
  const benar = Math.abs(nilai - soal.jawaban) < 1e-9;
  if (benar) state.benar += 1; else state.salah += 1;
  const total = state.soal.length;
  state.idx += 1;
  const hasil = /** @type {HasilOlim} */ ({
    nomor: state.idx, total, benar,
    jawabanBenar: soal.jawaban, jawabanUser: nilai, level: soal.level,
    skor: { benar: state.benar, salah: state.salah }, sisa: total - state.idx,
  });
  if (soal.petunjuk) hasil.petunjuk = soal.petunjuk;
  if (state.idx >= total) {
    olimSesi.delete(chatId);
    hasil.selesai = true;
    hasil.pesan = `🏁 Olimpiade matematika selesai!\n◉ Skor: ${state.benar}/${total} (${Math.round((state.benar / total) * 100)}%)`;
  } else {
    hasil.berikutnya = tampilOlim(state);
  }
  return hasil;
}

/** Hentikan ronde olim chat; return true bila ada ronde yang dihapus. */
export function olimBatal(chatId) {
  return olimSesi.delete(chatId);
}

/** Format soal olim untuk balasan chat. */
export function formatOlimSoal(t) {
  const label = t.level === 'campur' ? 'Campur' : OLIM_LEVEL[/** @type {OlimLevel} */ (t.level)];
  const petunjuk = t.petunjuk ? `\n💡 Petunjuk: ${t.petunjuk}` : '';
  return `🧮 *Olimpiade Matematika* (${label}) — Soal ${t.nomor}/${t.total}\n◉ ${t.tanya}${petunjuk}\n_Balas angka • .olim batal untuk berhenti_`;
}
