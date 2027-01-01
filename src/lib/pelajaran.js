// Fitur pelajaran & sains data tanam (tanpa jaringan): bank soal ujian
// sekolah (sesi per chat), rumus matematika, rumus fisika + kalkulator,
// tabel periodik, planet & tata surya, timeline sejarah Indonesia/dunia.
// Dipakai command .ujian / .rumus / .fisika / .unsur / .planet /
// .sejarahid / .sejarahdunia.

// ── Util bersama ─────────────────────────────────────────────────────

/** Normalisasi teks: huruf kecil, buang tanda baca, rapikan spasi. */
function norm(teks) {
  return String(teks ?? '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}

/**
 * State sesi aktif untuk chat (null bila tidak ada / kedaluwarsa).
 * @template {{ expiresAt: number }} T
 * @param {Map<string, T>} map
 * @param {string} chatId
 * @param {number} [now]
 * @returns {T|null}
 */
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

/** Format angka gaya Indonesia: ribuan bertitik, desimal berkoma. */
function angkaId(n) {
  const [bulat, desimal] = String(n).split('.');
  return bulat.replace(/\B(?=(\d{3})+(?!\d))/g, '.') + (desimal ? `,${desimal}` : '');
}

/** Label tahun sejarah: angka negatif ditulis tahun Sebelum Masehi. */
function tahunLabel(t) {
  return t < 0 ? `${-t} SM` : String(t);
}

/** Kunci alias: huruf kecil tanpa pemisah, mis. 'Bahasa Indonesia' → 'bahasaindonesia'. */
function kunciAlias(teks) {
  return norm(teks).replace(/ /g, '');
}

/**
 * @typedef {{ nama: string, tulis: string, contoh: string }} CariCfg
 */

/**
 * Pencarian bank data lewat beberapa kolom (exact → mengandung → dibalik);
 * Error bersaran dengan saran bila tidak ditemukan.
 * @template T
 * @param {T[]} bank
 * @param {string} kata Query mentah.
 * @param {CariCfg} cfg Pesan error: nama jenis, hint input, contoh command.
 * @param {Array<(item: T) => string>} kolom Kolom pencarian menurut prioritas.
 * @returns {T}
 */
function cariNama(bank, kata, cfg, kolom) {
  const raw = String(kata ?? '').trim();
  if (!raw) throw new Error(`Tulis ${cfg.tulis}. Contoh: ${cfg.contoh}`);
  const q = norm(raw);
  const cocok = (/** @type {(n: string) => boolean} */ uji) => {
    for (const ambil of kolom) {
      const hasil = bank.find((x) => uji(norm(ambil(x))));
      if (hasil) return hasil;
    }
    return undefined;
  };
  const hasil = cocok((n) => n === q) || cocok((n) => n.includes(q)) || cocok((n) => q.includes(n));
  if (!hasil) {
    const ambilNama = kolom[kolom.length - 1];
    const awalan = q.slice(0, 3);
    const saran = awalan
      ? bank.filter((x) => norm(ambilNama(x)).startsWith(awalan)).slice(0, 4).map(ambilNama).join(', ')
      : '';
    throw new Error(`${cfg.nama} "${raw}" tidak ditemukan.${saran ? ` Mungkin maksudmu: ${saran}.` : ''}`);
  }
  return structuredClone(hasil);
}

// ── #353 Bank soal ujian sekolah ─────────────────────────────────────

/** @typedef {'sd6'|'smp9'|'sma12'} UjianJenjang */

/** @type {Record<UjianJenjang, string>} */
export const UJIAN_JENJANG = { sd6: 'SD kelas 6', smp9: 'SMP kelas 9', sma12: 'SMA kelas 12' };

/** @typedef {'matematika'|'ipa'|'ips'|'bindo'|'inggris'} UjianMapel */

/** @type {Record<UjianMapel, string>} */
export const UJIAN_MAPEL = { matematika: 'Matematika', ipa: 'IPA', ips: 'IPS', bindo: 'Bahasa Indonesia', inggris: 'Bahasa Inggris' };

const JENJANG_UJIAN_ALIASES = { sd6: 'sd6', sd: 'sd6', dasar: 'sd6', sekolahdasar: 'sd6', smp9: 'smp9', smp: 'smp9', pertama: 'smp9', sekolahmenengahpertama: 'smp9', sma12: 'sma12', sma: 'sma12', atas: 'sma12', sekolahmenengahatas: 'sma12' };

const MAPEL_UJIAN_ALIASES = { matematika: 'matematika', mtk: 'matematika', math: 'matematika', ipa: 'ipa', sains: 'ipa', ips: 'ips', sosial: 'ips', sejarah: 'ips', bindo: 'bindo', bahasaindonesia: 'bindo', indonesia: 'bindo', inggris: 'inggris', bahasainggris: 'inggris', english: 'inggris' };

/** @typedef {{ jenjang: UjianJenjang, mapel: UjianMapel, tanya: string, opsi: string[], kunci: number }} UjianSoal */

/** Soal pilihan ganda gaya ujian akhir jenjang, kunci indeks 0-3. @type {UjianSoal[]} */
export const UJIAN_SOAL = [
  { jenjang: 'sd6', mapel: 'matematika', tanya: 'Hasil dari 15 × 4 = ...', opsi: ['45', '50', '60', '65'], kunci: 2 },
  { jenjang: 'sd6', mapel: 'matematika', tanya: 'FPB dari 12 dan 18 adalah ...', opsi: ['2', '3', '6', '9'], kunci: 2 },
  { jenjang: 'sd6', mapel: 'ipa', tanya: 'Perubahan wujud gas menjadi cair disebut ...', opsi: ['Menguap', 'Mengembun', 'Menyublim', 'Membeku'], kunci: 1 },
  { jenjang: 'sd6', mapel: 'ipa', tanya: 'Alat pernapasan utama manusia adalah ...', opsi: ['Jantung', 'Lambung', 'Paru-paru', 'Hati'], kunci: 2 },
  { jenjang: 'sd6', mapel: 'ips', tanya: 'Ibu kota Provinsi Jawa Tengah adalah ...', opsi: ['Semarang', 'Surabaya', 'Bandung', 'Serang'], kunci: 0 },
  { jenjang: 'sd6', mapel: 'ips', tanya: 'Semboyan bangsa Indonesia yang tertera pada lambang negara adalah ...', opsi: ['Bhinneka Tunggal Ika', 'Tut Wuri Handayani', 'Rawe-rawe rantas', 'Jer Basuki Mawa Beya'], kunci: 0 },
  { jenjang: 'sd6', mapel: 'bindo', tanya: 'Kalimat "Adik pergi ke sekolah." termasuk kalimat ...', opsi: ['Tanya', 'Berita', 'Perintah', 'Seru'], kunci: 1 },
  { jenjang: 'sd6', mapel: 'bindo', tanya: 'Sinonim kata "pandai" adalah ...', opsi: ['Bodoh', 'Cerdas', 'Malas', 'Lambat'], kunci: 1 },
  { jenjang: 'sd6', mapel: 'inggris', tanya: '"Book" artinya ...', opsi: ['Pensil', 'Buku', 'Meja', 'Tas'], kunci: 1 },
  { jenjang: 'sd6', mapel: 'inggris', tanya: 'She ... to school every morning.', opsi: ['go', 'goes', 'going', 'gone'], kunci: 1 },
  { jenjang: 'smp9', mapel: 'matematika', tanya: 'Hasil dari 2³ × 2⁴ adalah ...', opsi: ['2⁷', '2¹²', '4⁷', '2⁻¹'], kunci: 0 },
  { jenjang: 'smp9', mapel: 'matematika', tanya: 'Nilai x dari 3x + 6 = 21 adalah ...', opsi: ['3', '4', '5', '6'], kunci: 2 },
  { jenjang: 'smp9', mapel: 'ipa', tanya: 'Satuan gaya dalam SI adalah ...', opsi: ['Watt', 'Joule', 'Newton', 'Pascal'], kunci: 2 },
  { jenjang: 'smp9', mapel: 'ipa', tanya: 'Perubahan energi pada pembangkit listrik tenaga air (PLTA) adalah ...', opsi: ['kimia → listrik', 'gerak → listrik', 'potensial → listrik', 'panas → listrik'], kunci: 2 },
  { jenjang: 'smp9', mapel: 'ips', tanya: 'Kerajaan Hindu tertua di Indonesia adalah ...', opsi: ['Majapahit', 'Sriwijaya', 'Kutai', 'Demak'], kunci: 2 },
  { jenjang: 'smp9', mapel: 'ips', tanya: 'ASEAN didirikan pada tahun ...', opsi: ['1957', '1967', '1977', '1987'], kunci: 1 },
  { jenjang: 'smp9', mapel: 'bindo', tanya: 'Teks yang berisi langkah-langkah melakukan sesuatu disebut teks ...', opsi: ['Deskripsi', 'Prosedur', 'Narasi', 'Eksposisi'], kunci: 1 },
  { jenjang: 'smp9', mapel: 'bindo', tanya: 'Gagasan utama sebuah paragraf disebut ...', opsi: ['Ide pokok', 'Kalimat penjelas', 'Konjungsi', 'Simpulan'], kunci: 0 },
  { jenjang: 'smp9', mapel: 'inggris', tanya: '"Library" artinya ...', opsi: ['Toko buku', 'Perpustakaan', 'Laboratorium', 'Kantor'], kunci: 1 },
  { jenjang: 'smp9', mapel: 'inggris', tanya: 'The book ... I borrowed was interesting.', opsi: ['who', 'which', 'whom', 'whose'], kunci: 1 },
  { jenjang: 'sma12', mapel: 'matematika', tanya: 'Turunan pertama dari f(x) = 3x² adalah ...', opsi: ['6x', '3x', 'x³', '6x²'], kunci: 0 },
  { jenjang: 'sma12', mapel: 'matematika', tanya: 'Nilai sin 30° + cos 60° adalah ...', opsi: ['0', '1', '½', '1½'], kunci: 1 },
  { jenjang: 'sma12', mapel: 'ipa', tanya: 'Percepatan gravitasi di permukaan Bumi sekitar ...', opsi: ['8,9 m/s²', '9,8 m/s²', '10,8 m/s²', '12 m/s²'], kunci: 1 },
  { jenjang: 'sma12', mapel: 'ipa', tanya: 'Konfigurasi elektron unsur bernomor atom 11 (Na) adalah ...', opsi: ['2, 8, 1', '2, 9', '8, 2, 1', '2, 8, 2'], kunci: 0 },
  { jenjang: 'sma12', mapel: 'ips', tanya: 'Konferensi Meja Bundar diselenggarakan di ...', opsi: ['Jakarta', 'Den Haag', 'Bandung', 'Yogyakarta'], kunci: 1 },
  { jenjang: 'sma12', mapel: 'ips', tanya: 'Supersemar ditandatangani Presiden Soekarno pada tanggal ...', opsi: ['11 Maret 1966', '1 Oktober 1965', '5 Maret 1966', '17 Agustus 1966'], kunci: 0 },
  { jenjang: 'sma12', mapel: 'bindo', tanya: 'Struktur teks eksposisi terdiri atas tesis, rangkaian argumen, dan ...', opsi: ['Orientasi', 'Penegasan ulang', 'Resolusi', 'Abstraksi'], kunci: 1 },
  { jenjang: 'sma12', mapel: 'bindo', tanya: 'Bentuk baku dari kata "praktek" adalah ...', opsi: ['Praktek', 'Praktik', 'Practik', 'Praktick'], kunci: 1 },
  { jenjang: 'sma12', mapel: 'inggris', tanya: 'Passive voice: "They built the bridge in 1990." → "The bridge ... in 1990."', opsi: ['was built', 'is built', 'has built', 'built'], kunci: 0 },
  { jenjang: 'sma12', mapel: 'inggris', tanya: 'The word "nevertheless" has the same meaning as ...', opsi: ['because', 'however', 'therefore', 'moreover'], kunci: 1 },
];

export const UJIAN_SESSION_TTL = 10 * 60_000;

/**
 * @typedef {Object} TampilUjian
 * @property {number} nomor Nomor soal berjalan, mulai dari 1.
 * @property {number} total Jumlah soal dalam ronde.
 * @property {string} jenjang Label jenjang soal aktif.
 * @property {string} mapel Label mapel soal aktif.
 * @property {string} tanya
 * @property {string[]} opsi
 */

/**
 * @typedef {Object} HasilUjianJawab
 * @property {number} nomor Nomor soal yang barusan dijawab.
 * @property {number} total
 * @property {boolean} benar
 * @property {string} jawabanBenar
 * @property {string} jawabanUser
 * @property {string} mapel Label mapel soal yang dijawab.
 * @property {{ benar: number, salah: number }} skor
 * @property {number} sisa Sisa soal setelah jawaban ini.
 * @property {TampilUjian} [berikutnya] Soal berikutnya bila belum selesai.
 * @property {boolean} [selesai]
 * @property {Array<{ mapel: string, benar: number, total: number }>} [rincian] Skor per mapel, saat selesai.
 * @property {string} [pesan] Ringkasan akhir, saat selesai.
 */

/** @typedef {{ soal: UjianSoal[], idx: number, catatan: Array<{ mapel: string, benar: boolean }>, expiresAt: number }} StateUjian */

/** @type {Map<string, StateUjian>} */
const sesiUjian = new Map();

/** @param {StateUjian} state */
function tampilUjian(state) {
  const soal = state.soal[state.idx];
  return { nomor: state.idx + 1, total: state.soal.length, jenjang: UJIAN_JENJANG[soal.jenjang], mapel: UJIAN_MAPEL[soal.mapel], tanya: soal.tanya, opsi: [...soal.opsi] };
}

/**
 * Mulai sesi ujian untuk chat (menimpa sesi yang sudah selesai/kedaluwarsa).
 * Melempar Error bila jenjang/mapel/jumlah tidak sah atau masih ada ujian.
 * @param {string} chatId
 * @param {{ jenjang?: string | null, mapel?: string | null, jumlah?: number, rand?: () => number, now?: number }} [opts]
 * @returns {TampilUjian}
 */
export function ujianMulai(chatId, { jenjang = null, mapel = null, jumlah = 5, rand = Math.random, now = Date.now() } = {}) {
  const aktif = ambilSesi(sesiUjian, chatId, now);
  if (aktif) throw new Error(`Masih ada ujian berjalan (soal ${aktif.idx + 1}/${aktif.soal.length}). Ketik .ujian batal dulu.`);
  /** @type {UjianJenjang|null} */
  let jKey = null;
  if (jenjang) {
    jKey = JENJANG_UJIAN_ALIASES[kunciAlias(jenjang)] || null;
    if (!jKey) throw new Error(`Jenjang "${String(jenjang).trim()}" tidak dikenal. Pilih: ${Object.keys(UJIAN_JENJANG).join(', ')}.`);
  }
  /** @type {UjianMapel|null} */
  let mKey = null;
  if (mapel) {
    mKey = MAPEL_UJIAN_ALIASES[kunciAlias(mapel)] || null;
    if (!mKey) throw new Error(`Mapel "${String(mapel).trim()}" tidak dikenal. Pilih: ${Object.keys(UJIAN_MAPEL).join(', ')}.`);
  }
  const pool = UJIAN_SOAL.filter((s) => (!jKey || s.jenjang === jKey) && (!mKey || s.mapel === mKey));
  if (!pool.length) throw new Error('Belum ada soal ujian untuk kombinasi jenjang-mapel itu.');
  angkaDalam(jumlah, 1, pool.length, `Jumlah soal harus angka 1-${pool.length}. Contoh: .ujian ${jKey || 'smp9'} ${mKey || 'mtk'} 3`);
  const salinan = [...pool];
  for (let i = salinan.length - 1; i > 0; i--) {
    const j = Math.min(i, Math.floor(rand() * (i + 1)));
    [salinan[i], salinan[j]] = [salinan[j], salinan[i]];
  }
  const state = {
    soal: salinan.slice(0, jumlah).map((s) => structuredClone(s)),
    idx: 0, catatan: [], expiresAt: now + UJIAN_SESSION_TTL,
  };
  sesiUjian.set(chatId, state);
  return tampilUjian(state);
}

/**
 * Jawab soal ujian aktif dengan huruf A-D atau angka 1-4.
 * @param {string} chatId
 * @param {string|number} pilihan
 * @param {number} [now]
 * @returns {HasilUjianJawab|{ error: string }|null} null bila tidak ada sesi aktif.
 */
export function ujianJawab(chatId, pilihan, now = Date.now()) {
  const state = ambilSesi(sesiUjian, chatId, now);
  if (!state) return null;
  const raw = String(pilihan ?? '').trim();
  const idxOpsi = /^[a-d]$/i.test(raw) ? raw.toLowerCase().charCodeAt(0) - 97 : /^[1-4]$/.test(raw) ? Number(raw) - 1 : -1;
  const soal = state.soal[state.idx];
  if (idxOpsi < 0 || idxOpsi >= soal.opsi.length) {
    return { error: 'Pilihan tidak dikenali. Jawab dengan huruf A-D.' };
  }
  const benar = idxOpsi === soal.kunci;
  state.catatan.push({ mapel: soal.mapel, benar });
  state.idx += 1;
  const total = state.soal.length;
  const benarTotal = state.catatan.filter((c) => c.benar).length;
  const hasil = /** @type {HasilUjianJawab} */ ({
    nomor: state.idx, total, benar,
    jawabanBenar: soal.opsi[soal.kunci], jawabanUser: soal.opsi[idxOpsi],
    mapel: UJIAN_MAPEL[soal.mapel],
    skor: { benar: benarTotal, salah: state.catatan.length - benarTotal }, sisa: total - state.idx,
  });
  if (state.idx >= total) {
    sesiUjian.delete(chatId);
    const keys = /** @type {UjianMapel[]} */ (Object.keys(UJIAN_MAPEL));
    const rincian = keys
      .map((k) => {
        const items = state.catatan.filter((c) => c.mapel === k);
        return { mapel: UJIAN_MAPEL[k], benar: items.filter((c) => c.benar).length, total: items.length };
      })
      .filter((r) => r.total > 0);
    hasil.selesai = true;
    hasil.rincian = rincian;
    hasil.pesan = [
      '🏁 *Ujian selesai!*',
      `◉ Skor: ${benarTotal}/${total} (${Math.round((benarTotal / total) * 100)}%)`,
      ...rincian.map((r) => `◉ ${r.mapel}: ${r.benar}/${r.total}`),
    ].join('\n');
  } else {
    hasil.berikutnya = tampilUjian(state);
  }
  return hasil;
}

/** Hentikan sesi ujian chat; return true bila ada sesi yang dihapus. */
export function ujianBatal(chatId) {
  return sesiUjian.delete(chatId);
}

/** Format soal ujian untuk balasan chat. */
export function formatUjianSoal(t) {
  const opsi = t.opsi.map((o, i) => `${'ABCD'[i]}. ${o}`).join('\n');
  return `📝 *Ujian Sekolah* — Soal ${t.nomor}/${t.total} [${t.jenjang} • ${t.mapel}]\n◉ ${t.tanya}\n${opsi}\n_Balas huruf A-D • .ujian batal untuk berhenti_`;
}

// ── #354 Rumus matematika cepat ──────────────────────────────────────

/** @typedef {{ nama: string, rumus: string, contoh: string, trik?: string }} RumusMat */

/** @type {RumusMat[]} */
export const RUMUS_MATEMATIKA = [
  { nama: 'KPK dan FPB', rumus: 'KPK × FPB = a × b; FPB = faktor sama pangkat terkecil, KPK = faktor semua pangkat terbesar.', contoh: '12 = 2²·3 dan 18 = 2·3² → FPB = 6, KPK = 36.', trik: 'Cari FPB dulu, lalu KPK = (a × b) : FPB.' },
  { nama: 'Luas lingkaran', rumus: 'L = πr²', contoh: 'r = 7 → L = 22/7 × 49 = 154 cm².', trik: 'Pakai 22/7 bila r kelipatan 7; pakai 3,14 bila tidak.' },
  { nama: 'Keliling lingkaran', rumus: 'K = 2πr atau K = πd', contoh: 'd = 14 → K = 22/7 × 14 = 44 cm.', trik: 'Setengah keliling (½ × K) disebut setengah lingkaran.' },
  { nama: 'Luas persegi', rumus: 'L = s × s', contoh: 's = 9 → L = 81 cm².', trik: 'Keliling persegi = 4 × s; diagonal² = 2s².' },
  { nama: 'Luas persegi panjang', rumus: 'L = p × l', contoh: 'p = 12, l = 5 → L = 60 cm².', trik: 'Keliling = 2 × (p + l).' },
  { nama: 'Luas segitiga', rumus: 'L = ½ × a × t', contoh: 'a = 10, t = 6 → L = 30 cm².', trik: 'Segitiga sama kaki: bagi alas dua dulu bila yang diketahui sisi miring.' },
  { nama: 'Luas trapesium', rumus: 'L = ½ × (a + b) × t', contoh: 'a = 8, b = 12, t = 5 → L = 50 cm².', trik: 'Hitung (a + b) : 2 dulu supaya angkanya kecil.' },
  { nama: 'Volume kubus', rumus: 'V = s³', contoh: 's = 4 → V = 64 cm³.', trik: 'Luas permukaan kubus = 6s²; panjang diagonal sisi = s√2.' },
  { nama: 'Volume balok', rumus: 'V = p × l × t', contoh: 'p = 8, l = 5, t = 3 → V = 120 cm³.', trik: 'Keliling alas = 2(p + l); luas permukaan = 2(pl + pt + lt).' },
  { nama: 'Volume tabung', rumus: 'V = πr² × t', contoh: 'r = 7, t = 10 → V = 22/7 × 49 × 10 = 1.540 cm³.', trik: 'Luas selimut tabung = 2πrt.' },
  { nama: 'Pythagoras', rumus: 'c² = a² + b² (c sisi miring)', contoh: 'a = 6, b = 8 → c = √(36 + 64) = 10.', trik: 'Hafal trio: 3-4-5, 5-12-13, 7-24-25 (boleh dikali berapapun).' },
  { nama: 'Diskon cepat', rumus: 'Harga akhir = harga × (100 − diskon) : 100', contoh: 'Rp120.000 diskon 25% → 120.000 × 75% = Rp90.000.', trik: 'Diskon 25% = bagi 4 lalu kali 3; diskon 50% = bagi 2.' },
  { nama: 'Persen', rumus: 'Bagian = persen × total : 100', contoh: '15% dari 200 = 15 × 200 : 100 = 30.', trik: '10% = geser koma satu langkah; 5% = setengah dari 10%.' },
  { nama: 'Skala', rumus: 'Jarak sebenarnya = jarak di peta × skala', contoh: 'Skala 1 : 500.000; jarak 4 cm di peta = 20 km sebenarnya.', trik: 'Ubah cm ke km dengan membuang 5 angka nol.' },
  { nama: 'Kecepatan, jarak, waktu', rumus: 'v = s : t;  s = v × t;  t = s : v', contoh: '180 km ditempuh 3 jam → v = 60 km/jam.', trik: 'Segitiga s-t-v: tutup besaran yang dicari.' },
  { nama: 'Bunga sederhana', rumus: 'Bunga = modal × suku bunga × waktu : 100', contoh: 'Rp1.000.000, bunga 12%/tahun, 6 bulan → 1.000.000 × 12 × 0,5 : 100 = Rp60.000.', trik: 'Ubah waktu ke tahun dulu: 6 bulan = 0,5 tahun.' },
];

/**
 * Cari rumus matematika (cocokkan pada nama rumus); Error bersaran bila
 * tidak ditemukan.
 * @param {string} nama
 * @returns {RumusMat}
 */
export function rumusMat(nama) {
  return cariNama(RUMUS_MATEMATIKA, nama, { nama: 'Rumus', tulis: 'nama rumus', contoh: '.rumus lingkaran' }, [(r) => r.nama]);
}

/** Daftar semua rumus matematika untuk balasan chat. */
export function rumusMatList() {
  const rows = RUMUS_MATEMATIKA.map((r, i) => `◉ ${i + 1}. ${r.nama}`).join('\n');
  return `📐 *Rumus Matematika (${RUMUS_MATEMATIKA.length})*\n${rows}\n\nLihat: .rumus <nama>`;
}

/** Format satu rumus matematika untuk balasan chat. */
export function formatRumusMat(r) {
  const trik = r.trik ? `\n◉ Trik: ${r.trik}` : '';
  return `📐 *${r.nama}*\n◉ Rumus: ${r.rumus}\n◉ Contoh: ${r.contoh}${trik}`;
}

// ── #355 Rumus fisika + kalkulator ───────────────────────────────────

/** @typedef {{ nama: string, rumus: string, variabel: string }} RumusFisika */

/** @type {RumusFisika[]} */
export const RUMUS_FISIKA = [
  { nama: 'Kecepatan', rumus: 'v = s / t', variabel: 'v = kecepatan (m/s), s = jarak (m), t = waktu (s)' },
  { nama: 'Jarak', rumus: 's = v × t', variabel: 's = jarak (m), v = kecepatan (m/s), t = waktu (s)' },
  { nama: 'Waktu', rumus: 't = s / v', variabel: 't = waktu (s), s = jarak (m), v = kecepatan (m/s)' },
  { nama: 'Berat Benda', rumus: 'w = m × g', variabel: 'w = berat (N), m = massa (kg), g = percepatan gravitasi (m/s²); di Bumi g ≈ 9,8' },
  { nama: 'Massa Jenis', rumus: 'ρ = m / V', variabel: 'ρ = massa jenis (kg/m³), m = massa (kg), V = volume (m³)' },
  { nama: 'Usaha', rumus: 'W = F × s', variabel: 'W = usaha (J), F = gaya (N), s = perpindahan (m)' },
  { nama: 'Daya', rumus: 'P = W / t', variabel: 'P = daya (W), W = usaha (J), t = waktu (s)' },
  { nama: 'Tekanan', rumus: 'P = F / A', variabel: 'P = tekanan (Pa), F = gaya tekan (N), A = luas bidang tekan (m²)' },
  { nama: 'Kalor', rumus: 'Q = m × c × ΔT', variabel: 'Q = kalor (J), m = massa (kg), c = kalor jenis (J/kg°C), ΔT = perubahan suhu (°C); c air = 4200' },
  { nama: 'Hukum Ohm', rumus: 'V = I × R', variabel: 'V = tegangan (V), I = kuat arus (A), R = hambatan (Ω)' },
  { nama: 'Hukum Newton II', rumus: 'F = m × a', variabel: 'F = gaya (N), m = massa (kg), a = percepatan (m/s²)' },
  { nama: 'Energi Kinetik', rumus: 'Ek = ½ × m × v²', variabel: 'Ek = energi kinetik (J), m = massa (kg), v = kecepatan (m/s)' },
  { nama: 'Energi Potensial', rumus: 'Ep = m × g × h', variabel: 'Ep = energi potensial (J), m = massa (kg), g = gravitasi (m/s²), h = ketinggian (m)' },
];

/**
 * Cari rumus fisika (cocokkan pada nama rumus); Error bersaran bila tidak
 * ditemukan.
 * @param {string} nama
 * @returns {RumusFisika}
 */
export function fisikaRumus(nama) {
  return cariNama(RUMUS_FISIKA, nama, { nama: 'Rumus fisika', tulis: 'nama rumus fisika', contoh: '.fisika kalor' }, [(f) => f.nama]);
}

/** Daftar semua rumus fisika + jenis kalkulator untuk balasan chat. */
export function fisikaRumusList() {
  const rows = RUMUS_FISIKA.map((f, i) => `◉ ${i + 1}. ${f.nama} — ${f.rumus}`).join('\n');
  return `⚛️ *Rumus Fisika (${RUMUS_FISIKA.length})*\n${rows}\n\nHitung: .fisika hitung <jenis>\n◉ Jenis hitung: ${Object.keys(KALKULATOR_FISIKA).join(', ')}`;
}

/** Format satu rumus fisika untuk balasan chat. */
export function formatFisikaRumus(f) {
  return `⚛️ *${f.nama}*\n◉ Rumus: ${f.rumus}\n◉ Variabel: ${f.variabel}`;
}

/**
 * @typedef {Object} KalkulatorFisika
 * @property {string} nama Nama besaran.
 * @property {string} rumus
 * @property {string} satuan Satuan hasil dalam SI.
 * @property {Array<{ key: string, label: string }>} butuh Nilai wajib (> 0).
 * @property {Array<{ key: string, label: string, default: number }>} [opsi] Nilai opsional dengan bawaan.
 * @property {(d: Record<string, number>) => number} hitung
 * @property {(d: Record<string, number>, hasil: number) => string} rincian
 */

/** Kalkulator besaran fisika; semua nilai wajib lebih dari 0. @type {Record<string, KalkulatorFisika>} */
export const KALKULATOR_FISIKA = {
  kecepatan: { nama: 'Kecepatan', rumus: 'v = s / t', satuan: 'm/s', butuh: [{ key: 's', label: 'jarak s (m)' }, { key: 't', label: 'waktu t (s)' }], hitung: (d) => d.s / d.t, rincian: (d, h) => `v = ${angkaId(d.s)} / ${angkaId(d.t)} = ${angkaId(h)}` },
  jarak: { nama: 'Jarak', rumus: 's = v × t', satuan: 'm', butuh: [{ key: 'v', label: 'kecepatan v (m/s)' }, { key: 't', label: 'waktu t (s)' }], hitung: (d) => d.v * d.t, rincian: (d, h) => `s = ${angkaId(d.v)} × ${angkaId(d.t)} = ${angkaId(h)}` },
  waktu: { nama: 'Waktu', rumus: 't = s / v', satuan: 's', butuh: [{ key: 's', label: 'jarak s (m)' }, { key: 'v', label: 'kecepatan v (m/s)' }], hitung: (d) => d.s / d.v, rincian: (d, h) => `t = ${angkaId(d.s)} / ${angkaId(d.v)} = ${angkaId(h)}` },
  berat: { nama: 'Berat Benda', rumus: 'w = m × g', satuan: 'N', butuh: [{ key: 'm', label: 'massa m (kg)' }], opsi: [{ key: 'g', label: 'gravitasi g (m/s²)', default: 9.8 }], hitung: (d) => d.m * d.g, rincian: (d, h) => `w = ${angkaId(d.m)} × ${angkaId(d.g)} = ${angkaId(h)}` },
  massaJenis: { nama: 'Massa Jenis', rumus: 'ρ = m / V', satuan: 'kg/m³', butuh: [{ key: 'm', label: 'massa m (kg)' }, { key: 'V', label: 'volume V (m³)' }], hitung: (d) => d.m / d.V, rincian: (d, h) => `ρ = ${angkaId(d.m)} / ${angkaId(d.V)} = ${angkaId(h)}` },
  usaha: { nama: 'Usaha', rumus: 'W = F × s', satuan: 'J', butuh: [{ key: 'F', label: 'gaya F (N)' }, { key: 's', label: 'perpindahan s (m)' }], hitung: (d) => d.F * d.s, rincian: (d, h) => `W = ${angkaId(d.F)} × ${angkaId(d.s)} = ${angkaId(h)}` },
  daya: { nama: 'Daya', rumus: 'P = W / t', satuan: 'W', butuh: [{ key: 'W', label: 'usaha W (J)' }, { key: 't', label: 'waktu t (s)' }], hitung: (d) => d.W / d.t, rincian: (d, h) => `P = ${angkaId(d.W)} / ${angkaId(d.t)} = ${angkaId(h)}` },
  tekanan: { nama: 'Tekanan', rumus: 'P = F / A', satuan: 'Pa', butuh: [{ key: 'F', label: 'gaya F (N)' }, { key: 'A', label: 'luas bidang tekan A (m²)' }], hitung: (d) => d.F / d.A, rincian: (d, h) => `P = ${angkaId(d.F)} / ${angkaId(d.A)} = ${angkaId(h)}` },
  kalor: { nama: 'Kalor', rumus: 'Q = m × c × ΔT', satuan: 'J', butuh: [{ key: 'm', label: 'massa m (kg)' }, { key: 'dT', label: 'perubahan suhu ΔT (°C)' }], opsi: [{ key: 'c', label: 'kalor jenis c (J/kg°C)', default: 4200 }], hitung: (d) => d.m * d.c * d.dT, rincian: (d, h) => `Q = ${angkaId(d.m)} × ${angkaId(d.c)} × ${angkaId(d.dT)} = ${angkaId(h)}` },
};

/**
 * @typedef {Object} HasilFisikaHitung
 * @property {string} jenis Jenis hitungan yang dipakai.
 * @property {string} nama Nama besaran.
 * @property {string} rumus
 * @property {string} satuan Satuan hasil dalam SI.
 * @property {number} hasil Hasil hitungan (4 desimal maksimal).
 * @property {string} rincian Langkah hitung tampil.
 * @property {Record<string, number>} input Nilai yang dipakai (termasuk bawaan).
 */

/**
 * Hitung besaran fisika dari nilai yang diberi; semua nilai wajib angka
 * lebih dari 0. Bawaan: g = 9,8 (berat); c = 4200 air (kalor). Kalor
 * menerima kunci dT atau ΔT.
 * @param {string} jenis kecepatan | jarak | waktu | berat | massaJenis | usaha | daya | tekanan | kalor.
 * @param {Record<string, number>} [data]
 * @returns {HasilFisikaHitung}
 */
export function fisikaHitung(jenis, data = {}) {
  const kunci = kunciAlias(jenis);
  const masuk = Object.keys(KALKULATOR_FISIKA).find((k) => kunciAlias(k) === kunci);
  if (!masuk) {
    throw new Error(`Jenis hitungan "${String(jenis).trim()}" tidak dikenal. Pilih: ${Object.keys(KALKULATOR_FISIKA).join(', ')}. Contoh: .fisika hitung kecepatan s=100 t=2`);
  }
  const kalk = KALKULATOR_FISIKA[masuk];
  const src = data || {};
  const input = {};
  const ambil = (kolom) => {
    let nilai = kolom.key === 'dT' ? (src.dT ?? src['ΔT']) : src[kolom.key];
    if (nilai == null && 'default' in kolom) nilai = /** @type {{ default: number }} */ (kolom).default;
    if (typeof nilai !== 'number' || !Number.isFinite(nilai) || nilai <= 0) {
      throw new Error(`Nilai ${kolom.label} harus angka lebih dari 0.`);
    }
    input[kolom.key] = nilai;
    return nilai;
  };
  const d = {};
  for (const kolom of [...kalk.butuh, ...(kalk.opsi || [])]) d[kolom.key] = ambil(kolom);
  const hasil = Number(kalk.hitung(d).toFixed(4));
  return { jenis: masuk, nama: kalk.nama, rumus: kalk.rumus, satuan: kalk.satuan, hasil, rincian: kalk.rincian(d, hasil), input };
}

/** Format hasil kalkulator fisika untuk balasan chat. */
export function formatFisikaHitung(h) {
  return `⚛️ *${h.nama}*\n◉ Rumus: ${h.rumus}\n◉ Hitungan: ${h.rincian}\n◉ Hasil: ${angkaId(h.hasil)} ${h.satuan}`;
}

// ── #356 Tabel periodik ──────────────────────────────────────────────

/** @typedef {{ nomor: number, simbol: string, nama: string, massa: number, golongan: number, periode: number, kategori: string }} Unsur */

/** Unsur 1-30 (H s.d. Zn) ditambah beberapa unsur berat. @type {Unsur[]} */
export const UNSUR = [
  { nomor: 1, simbol: 'H', nama: 'Hidrogen', massa: 1.008, golongan: 1, periode: 1, kategori: 'nonlogam' },
  { nomor: 2, simbol: 'He', nama: 'Helium', massa: 4.003, golongan: 18, periode: 1, kategori: 'gas mulia' },
  { nomor: 3, simbol: 'Li', nama: 'Litium', massa: 6.941, golongan: 1, periode: 2, kategori: 'logam alkali' },
  { nomor: 4, simbol: 'Be', nama: 'Berilium', massa: 9.012, golongan: 2, periode: 2, kategori: 'logam alkali tanah' },
  { nomor: 5, simbol: 'B', nama: 'Boron', massa: 10.811, golongan: 13, periode: 2, kategori: 'metaloid' },
  { nomor: 6, simbol: 'C', nama: 'Karbon', massa: 12.011, golongan: 14, periode: 2, kategori: 'nonlogam' },
  { nomor: 7, simbol: 'N', nama: 'Nitrogen', massa: 14.007, golongan: 15, periode: 2, kategori: 'nonlogam' },
  { nomor: 8, simbol: 'O', nama: 'Oksigen', massa: 15.999, golongan: 16, periode: 2, kategori: 'nonlogam' },
  { nomor: 9, simbol: 'F', nama: 'Fluorin', massa: 18.998, golongan: 17, periode: 2, kategori: 'halogen' },
  { nomor: 10, simbol: 'Ne', nama: 'Neon', massa: 20.18, golongan: 18, periode: 2, kategori: 'gas mulia' },
  { nomor: 11, simbol: 'Na', nama: 'Natrium', massa: 22.99, golongan: 1, periode: 3, kategori: 'logam alkali' },
  { nomor: 12, simbol: 'Mg', nama: 'Magnesium', massa: 24.305, golongan: 2, periode: 3, kategori: 'logam alkali tanah' },
  { nomor: 13, simbol: 'Al', nama: 'Aluminium', massa: 26.982, golongan: 13, periode: 3, kategori: 'logam' },
  { nomor: 14, simbol: 'Si', nama: 'Silikon', massa: 28.086, golongan: 14, periode: 3, kategori: 'metaloid' },
  { nomor: 15, simbol: 'P', nama: 'Fosforus', massa: 30.974, golongan: 15, periode: 3, kategori: 'nonlogam' },
  { nomor: 16, simbol: 'S', nama: 'Belerang', massa: 32.066, golongan: 16, periode: 3, kategori: 'nonlogam' },
  { nomor: 17, simbol: 'Cl', nama: 'Klorin', massa: 35.453, golongan: 17, periode: 3, kategori: 'halogen' },
  { nomor: 18, simbol: 'Ar', nama: 'Argon', massa: 39.948, golongan: 18, periode: 3, kategori: 'gas mulia' },
  { nomor: 19, simbol: 'K', nama: 'Kalium', massa: 39.098, golongan: 1, periode: 4, kategori: 'logam alkali' },
  { nomor: 20, simbol: 'Ca', nama: 'Kalsium', massa: 40.078, golongan: 2, periode: 4, kategori: 'logam alkali tanah' },
  { nomor: 21, simbol: 'Sc', nama: 'Skandium', massa: 44.956, golongan: 3, periode: 4, kategori: 'logam transisi' },
  { nomor: 22, simbol: 'Ti', nama: 'Titanium', massa: 47.867, golongan: 4, periode: 4, kategori: 'logam transisi' },
  { nomor: 23, simbol: 'V', nama: 'Vanadium', massa: 50.942, golongan: 5, periode: 4, kategori: 'logam transisi' },
  { nomor: 24, simbol: 'Cr', nama: 'Kromium', massa: 51.996, golongan: 6, periode: 4, kategori: 'logam transisi' },
  { nomor: 25, simbol: 'Mn', nama: 'Mangan', massa: 54.938, golongan: 7, periode: 4, kategori: 'logam transisi' },
  { nomor: 26, simbol: 'Fe', nama: 'Besi', massa: 55.845, golongan: 8, periode: 4, kategori: 'logam transisi' },
  { nomor: 27, simbol: 'Co', nama: 'Kobalt', massa: 58.933, golongan: 9, periode: 4, kategori: 'logam transisi' },
  { nomor: 28, simbol: 'Ni', nama: 'Nikel', massa: 58.693, golongan: 10, periode: 4, kategori: 'logam transisi' },
  { nomor: 29, simbol: 'Cu', nama: 'Tembaga', massa: 63.546, golongan: 11, periode: 4, kategori: 'logam transisi' },
  { nomor: 30, simbol: 'Zn', nama: 'Seng', massa: 65.38, golongan: 12, periode: 4, kategori: 'logam transisi' },
  { nomor: 35, simbol: 'Br', nama: 'Bromin', massa: 79.904, golongan: 17, periode: 4, kategori: 'halogen' },
  { nomor: 47, simbol: 'Ag', nama: 'Perak', massa: 107.868, golongan: 11, periode: 5, kategori: 'logam transisi' },
  { nomor: 53, simbol: 'I', nama: 'Yodium', massa: 126.904, golongan: 17, periode: 5, kategori: 'halogen' },
  { nomor: 79, simbol: 'Au', nama: 'Emas', massa: 196.967, golongan: 11, periode: 6, kategori: 'logam transisi' },
  { nomor: 80, simbol: 'Hg', nama: 'Merkuri', massa: 200.59, golongan: 12, periode: 6, kategori: 'logam transisi' },
  { nomor: 82, simbol: 'Pb', nama: 'Timbal', massa: 207.2, golongan: 14, periode: 6, kategori: 'logam' },
];

/**
 * Ambil unsur berdasarkan nomor atom; Error bila nomor belum ada di bank.
 * @param {number} nomor
 * @returns {Unsur}
 */
export function unsurNomor(nomor) {
  if (typeof nomor !== 'number' || !Number.isInteger(nomor) || nomor < 1) {
    throw new Error('Nomor atom harus angka bulat mulai dari 1. Contoh: .unsur 26');
  }
  const hasil = UNSUR.find((u) => u.nomor === nomor);
  if (!hasil) {
    const berat = UNSUR.filter((u) => u.nomor > 30).map((u) => u.nomor).join(', ');
    throw new Error(`Unsur nomor ${nomor} belum ada di bank. Coba nomor 1-30${berat ? ` atau ${berat}` : ''}.`);
  }
  return structuredClone(hasil);
}

/**
 * Cari unsur lewat nomor atom, simbol, atau bagian nama; Error bersaran
 * bila tidak ditemukan.
 * @param {string} kata
 * @returns {Unsur}
 */
export function unsurCari(kata) {
  const raw = String(kata ?? '').trim();
  if (/^\d+$/.test(raw)) return unsurNomor(Number(raw));
  return cariNama(UNSUR, kata, { nama: 'Unsur', tulis: 'nomor, simbol, atau nama unsur', contoh: '.unsur fe' }, [(u) => u.simbol, (u) => u.nama]);
}

/** Format satu unsur untuk balasan chat. */
export function formatUnsur(u) {
  return `🧪 *${u.nama} (${u.simbol})*\n◉ Nomor atom: ${u.nomor}\n◉ Massa atom: ${angkaId(u.massa)}\n◉ Golongan: ${u.golongan} • Periode: ${u.periode}\n◉ Kategori: ${u.kategori}`;
}

// ── #357 Info planet & tata surya ────────────────────────────────────

/** @typedef {{ jenis: 'bintang'|'planet'|'satelit', nama: string, diameterKm: number, jarakMioKm: number, orbitPusat: string, tahunOrbit: string, bulanSatelit: number, fakta: string }} BendaLangit */

/** @type {Record<string, string>} */
const LABEL_BENDA_LANGIT = { bintang: 'Bintang', planet: 'Planet', satelit: 'Satelit alam' };

/** Matahari, 8 planet, dan Bulan; jarak dalam juta km dari orbitPusat. @type {BendaLangit[]} */
export const PLANET = [
  { jenis: 'bintang', nama: 'Matahari', diameterKm: 1392700, jarakMioKm: 0, orbitPusat: '—', tahunOrbit: '± 230 juta tahun mengelilingi pusat Bima Sakti', bulanSatelit: 0, fakta: 'Pusat tata surya dengan ± 99,8% massa totalnya; sumber cahaya dan energi utama Bumi.' },
  { jenis: 'planet', nama: 'Merkurius', diameterKm: 4879, jarakMioKm: 57.9, orbitPusat: 'Matahari', tahunOrbit: '88 hari', bulanSatelit: 0, fakta: 'Planet terkecil dan terdekat Matahari; suhu siang bisa mencapai 430°C.' },
  { jenis: 'planet', nama: 'Venus', diameterKm: 12104, jarakMioKm: 108.2, orbitPusat: 'Matahari', tahunOrbit: '225 hari', bulanSatelit: 0, fakta: 'Planet terpanas (± 465°C) akibat efek rumah kaca CO2; disebut bintang kejora.' },
  { jenis: 'planet', nama: 'Bumi', diameterKm: 12742, jarakMioKm: 149.6, orbitPusat: 'Matahari', tahunOrbit: '365 hari', bulanSatelit: 1, fakta: 'Satu-satunya planet yang diketahui berpenghuni; 71% permukaannya berupa lautan.' },
  { jenis: 'planet', nama: 'Mars', diameterKm: 6779, jarakMioKm: 227.9, orbitPusat: 'Matahari', tahunOrbit: '687 hari', bulanSatelit: 2, fakta: 'Planet merah karena besi oksida; memuat Olympus Mons, gunung tertinggi tata surya (± 22 km).' },
  { jenis: 'planet', nama: 'Jupiter', diameterKm: 139820, jarakMioKm: 778.5, orbitPusat: 'Matahari', tahunOrbit: '11,9 tahun', bulanSatelit: 95, fakta: 'Planet terbesar; Bintik Merah Raksasa adalah badai yang lebih luas dari Bumi.' },
  { jenis: 'planet', nama: 'Saturnus', diameterKm: 116460, jarakMioKm: 1434, orbitPusat: 'Matahari', tahunOrbit: '29,5 tahun', bulanSatelit: 146, fakta: 'Cincinnya tersusun dari es dan batuan; kepadatannya lebih ringan dari air.' },
  { jenis: 'planet', nama: 'Uranus', diameterKm: 50724, jarakMioKm: 2871, orbitPusat: 'Matahari', tahunOrbit: '84 tahun', bulanSatelit: 27, fakta: 'Berotasi miring ± 98° seperti menggelinding; titik terdinginnya mencapai −224°C.' },
  { jenis: 'planet', nama: 'Neptunus', diameterKm: 49244, jarakMioKm: 4495, orbitPusat: 'Matahari', tahunOrbit: '165 tahun', bulanSatelit: 14, fakta: 'Planet terjauh dari Matahari; anginnya tercepat di tata surya (± 2.100 km/jam).' },
  { jenis: 'satelit', nama: 'Bulan', diameterKm: 3474, jarakMioKm: 0.384, orbitPusat: 'Bumi', tahunOrbit: '27,3 hari mengelilingi Bumi', bulanSatelit: 0, fakta: 'Satelit alam satu-satunya Bumi; penyebab pasang surut laut dan gerhana.' },
];

/**
 * Info satu benda langit (cocokkan pada nama); Error bersaran bila tidak
 * ditemukan.
 * @param {string} nama
 * @returns {BendaLangit}
 */
export function planetInfo(nama) {
  return cariNama(PLANET, nama, { nama: 'Benda langit', tulis: 'nama planet', contoh: '.planet bumi' }, [(p) => p.nama]);
}

/** Daftar benda langit tata surya untuk balasan chat. */
export function planetList() {
  const rows = PLANET.map((p, i) => `◉ ${i + 1}. ${p.nama} (${LABEL_BENDA_LANGIT[p.jenis]}) — ${angkaId(p.jarakMioKm)} jt km`).join('\n');
  return `🪐 *Tata Surya (${PLANET.length} benda)*\n${rows}\n\nDetail: .planet <nama>`;
}

/** Format info satu benda langit untuk balasan chat. */
export function formatPlanet(p) {
  const jarak = p.orbitPusat === '—'
    ? '◉ Posisi: pusat tata surya'
    : `◉ Jarak rata-rata: ${angkaId(p.jarakMioKm)} juta km dari ${p.orbitPusat}`;
  return `🪐 *${p.nama}* (${LABEL_BENDA_LANGIT[p.jenis]})\n◉ Diameter: ${angkaId(p.diameterKm)} km\n${jarak}\n◉ Masa orbit: ${p.tahunOrbit}\n◉ Satelit alam: ${p.bulanSatelit}\n◉ Fakta: ${p.fakta}`;
}

// ── #358 & #359 Timeline sejarah ─────────────────────────────────────

/** @typedef {{ tahun: number, peristiwa: string, keterangan: string }} PeristiwaSejarah */

/**
 * @typedef {Object} HasilSejarah
 * @property {number} query Tahun yang dicari.
 * @property {PeristiwaSejarah[]} tepat Peristiwa tepat pada tahun itu.
 * @property {PeristiwaSejarah[]} sekitar Peristiwa ± 2 tahun terdekat.
 */

/** @type {PeristiwaSejarah[]} */
export const SEJARAH_ID = [
  { tahun: 400, peristiwa: 'Berdirinya Kerajaan Kutai', keterangan: 'Kerajaan Hindu tertua di Indonesia (Kalimantan Timur); bukti prasasti Yupa dari masa Raja Mulawarman.' },
  { tahun: 683, peristiwa: 'Prasasti Kedukan Bukit', keterangan: 'Bukti tertua berdirinya Kerajaan Sriwijaya di Palembang; ditulis dalam Melayu Kuno.' },
  { tahun: 1293, peristiwa: 'Berdirinya Majapahit', keterangan: 'Raden Wijaya dinobatkan sebagai raja pertama; pusat pemerintahan di Trowulan, Mojokerto.' },
  { tahun: 1478, peristiwa: 'Runtuhnya Majapahit', keterangan: 'Diserang Kerajaan Demak; penanda akhir era kerajaan Hindu terbesar di Jawa.' },
  { tahun: 1511, peristiwa: 'Portugis merebut Malaka', keterangan: 'Alfonso de Albuquerque menguasai Malaka; awal masuknya kekuatan Eropa ke Nusantara.' },
  { tahun: 1596, peristiwa: 'Ekspedisi Houtman ke Banten', keterangan: 'Armada Belanda pimpinan Cornelis de Houtman mendarat di Banten; awal kehadiran Belanda.' },
  { tahun: 1602, peristiwa: 'VOC berdiri', keterangan: 'Vereenigde Oostindische Compagnie memperoleh hak monopoli perdagangan rempah dari Belanda.' },
  { tahun: 1740, peristiwa: 'Tragedi Angke', keterangan: 'Pembantaian etnis Tionghoa di Batavia oleh pasukan VOC; ribuan jiwa meninggal.' },
  { tahun: 1799, peristiwa: 'VOC dibubarkan', keterangan: 'VOC bangkrut; seluruh kepemilikannya diambil alih pemerintah Belanda.' },
  { tahun: 1811, peristiwa: 'Inggris menguasai Jawa', keterangan: 'Masa pemerintahan Thomas Stamford Raffles dimulai (hingga 1816).' },
  { tahun: 1825, peristiwa: 'Perang Diponegoro', keterangan: 'Perang Jawa 1825-1830; perlawanan terbesar terhadap Belanda pada abad ke-19.' },
  { tahun: 1830, peristiwa: 'Cultuurstelsel dimulai', keterangan: 'Tanam paksa van den Bosch: petani wajib menanam komoditas ekspor pada sebagian tanahnya.' },
  { tahun: 1908, peristiwa: 'Kebangkitan Nasional', keterangan: 'Budi Utomo berdiri 20 Mei 1908; penanda lahirnya kesadaran nasional.' },
  { tahun: 1928, peristiwa: 'Sumpah Pemuda', keterangan: 'Kongres Pemuda II, 28 Oktober 1928: satu tanah air, satu bangsa, satu bahasa.' },
  { tahun: 1942, peristiwa: 'Jepang menduduki Indonesia', keterangan: 'Belanda menyerah kepada Jepang di Kalijati (8 Maret 1942); masa pendudukan Jepang dimulai.' },
  { tahun: 1945, peristiwa: 'Proklamasi Kemerdekaan', keterangan: 'Soekarno-Hatta memproklamasikan kemerdekaan 17 Agustus 1945 di Jakarta.' },
  { tahun: 1948, peristiwa: 'Agresi Militer Belanda I', keterangan: 'Belanda menyerang wilayah republik 21 Juli 1948; peristiwa Madiun juga terjadi tahun ini.' },
  { tahun: 1949, peristiwa: 'Pengakuan kedaulatan', keterangan: 'Konferensi Meja Bundar ditutup 27 Desember 1949; Belanda mengakui kemerdekaan Indonesia.' },
  { tahun: 1955, peristiwa: 'KAA Bandung', keterangan: 'Konferensi Asia-Afrika 18-24 April 1955; 29 negara melahirkan Dasasila Bandung.' },
  { tahun: 1965, peristiwa: 'Peristiwa G30S', keterangan: 'Kudeta PKI dan pembunuhan enam jenderal; memicu pergantian rezim dan kekerasan massal.' },
  { tahun: 1966, peristiwa: 'Supersemar', keterangan: 'Surat Perintah Sebelas Maret 1966 memberi Soeharto mandat memulihkan keamanan.' },
  { tahun: 1998, peristiwa: 'Awal Reformasi', keterangan: 'Soeharto mengundurkan diri 21 Mei 1998; era demokrasi dan otonomi daerah dimulai.' },
  { tahun: 2004, peristiwa: 'Pemilu presiden langsung', keterangan: 'Rakyat pertama kali memilih presiden langsung; tsunami melanda Aceh 26 Desember 2004.' },
];

/** @type {PeristiwaSejarah[]} */
export const SEJARAH_DUNIA = [
  { tahun: -3100, peristiwa: 'Penyatuan Mesir Kuno', keterangan: 'Raja Narmer menyatukan Mesir Hulu dan Hilir; awal era dinasti firaun (perkiraan).' },
  { tahun: -1754, peristiwa: 'Kode Hammurabi', keterangan: 'Raja Hammurabi dari Babilonia menetapkan salah satu hukum tertulis tertua di dunia.' },
  { tahun: -776, peristiwa: 'Olimpiade pertama', keterangan: 'Olimpiade kuno pertama digelar di Olympia, Yunani.' },
  { tahun: 476, peristiwa: 'Runtuhnya Romawi Barat', keterangan: 'Romulus Augustulus diturunkan; penanda akhir zaman kuno di Eropa.' },
  { tahun: 622, peristiwa: 'Hijrah ke Madinah', keterangan: 'Perpindahan Nabi Muhammad dari Makkah ke Madinah; awal tahun kalender Hijriah.' },
  { tahun: 1440, peristiwa: 'Mesin cetak Gutenberg', keterangan: 'Teknik cetak huruf bergerak menggandakan buku murah dan mempercepat penyebaran ilmu.' },
  { tahun: 1492, peristiwa: 'Columbus sampai di Amerika', keterangan: 'Pelayaran Christopher Columbus membuka era penjelajahan dan kolonialisme Eropa.' },
  { tahun: 1769, peristiwa: 'Mesin uap Watt', keterangan: 'James Watt mematenkan perbaikan mesin uap; pemicu Revolusi Industri.' },
  { tahun: 1789, peristiwa: 'Revolusi Prancis', keterangan: 'Penyerbuan Bastille; gagasan kebebasan dan persamaan menyebar, feodalisme runtuh.' },
  { tahun: 1914, peristiwa: 'Perang Dunia I dimulai', keterangan: 'Pembunuhan Franz Ferdinand di Sarajevo memicu perang besar Eropa (28 Juli 1914).' },
  { tahun: 1917, peristiwa: 'Revolusi Rusia', keterangan: 'Bolshevik memimpin revolusi; paham komunis menjadi kekuatan negara.' },
  { tahun: 1918, peristiwa: 'Perang Dunia I berakhir', keterangan: 'Gencatan senjata ditandatangani 11 November 1918; sekitar 17-20 juta jiwa meninggal.' },
  { tahun: 1939, peristiwa: 'Perang Dunia II dimulai', keterangan: 'Jerman Nazi menginvasi Polandia pada 1 September 1939.' },
  { tahun: 1945, peristiwa: 'Perang Dunia II berakhir', keterangan: 'Jerman menyerah Mei 1945, Jepang 2 September 1945; bom atom dijatuhkan di Hiroshima-Nagasaki dan PBB didirikan.' },
  { tahun: 1947, peristiwa: 'Perang Dingin dimulai', keterangan: 'Doktrin Truman menandai ketegangan blok Barat (NATO) vs Timur (Paktum Warsawa) hingga 1991.' },
  { tahun: 1969, peristiwa: 'Manusia mendarat di Bulan', keterangan: 'Misi Apollo 11: Neil Armstrong dan Buzz Aldrin berjalan di permukaan Bulan (20 Juli 1969).' },
  { tahun: 1989, peristiwa: 'Tembok Berlin runtuh', keterangan: 'Simbol akhir pembagian Jerman dan meredanya Perang Dingin.' },
  { tahun: 1991, peristiwa: 'Uni Soviet bubar', keterangan: '15 republik merdeka; ditandai pengunduran diri Mikhail Gorbachev (Desember 1991).' },
  { tahun: 1991, peristiwa: 'World Wide Web publik', keterangan: 'Tim Berners-Lee memperkenalkan WWW di CERN; awal era internet modern untuk umum.' },
  { tahun: 2004, peristiwa: 'Era media sosial', keterangan: 'Facebook diluncurkan; internet bergeser dari web statis ke jejaring sosial.' },
];

/**
 * Pabrik pencari & formatter timeline: cari per tahun (tepat atau ± 2
 * tahun) dan per rentang tahun.
 * @param {PeristiwaSejarah[]} bank
 * @param {string} judul Nama timeline untuk judul pesan.
 * @param {string} perintah Nama command untuk hint, mis. '.sejarahid'.
 */
function buatTimeline(bank, judul, perintah) {
  const bacaTahun = (/** @type {unknown} */ nilai, /** @type {string} */ pesan) => {
    const teks = String(nilai ?? '').trim();
    const n = Number(teks);
    if (teks === '' || !Number.isInteger(n)) throw new Error(pesan);
    return n;
  };
  const baris = (/** @type {PeristiwaSejarah[]} */ daftar) =>
    daftar.map((e) => `◉ ${tahunLabel(e.tahun)} — ${e.peristiwa}\n  ${e.keterangan}`).join('\n');
  return {
    /**
     * Cari peristiwa satu tahun (tepat) atau ± 2 tahun terdekat; null bila
     * tanpa argumen.
     * @param {number|string} [tahun]
     * @param {{ rentang?: number }} [opts]
     * @returns {HasilSejarah|null}
     */
    cariTahun(tahun, { rentang = 2 } = {}) {
      if (tahun == null || String(tahun).trim() === '') return null;
      const n = bacaTahun(tahun, `Tahun harus angka bulat. Contoh: ${perintah} 1945`);
      return {
        query: n,
        tepat: bank.filter((e) => e.tahun === n).map((e) => structuredClone(e)),
        sekitar: bank.filter((e) => e.tahun !== n && Math.abs(e.tahun - n) <= rentang).map((e) => structuredClone(e)),
      };
    },
    /**
     * Daftar peristiwa dalam rentang tahun (inklusif).
     * @param {number|string} dari
     * @param {number|string} sampai
     * @returns {PeristiwaSejarah[]}
     */
    rentang(dari, sampai) {
      const pesan = `Rentang harus dua angka tahun. Contoh: ${perintah} 1942-1949`;
      const a = bacaTahun(dari, pesan);
      const b = bacaTahun(sampai, pesan);
      if (a > b) throw new Error('Tahun awal tidak boleh lebih besar dari tahun akhir.');
      return bank.filter((e) => e.tahun >= a && e.tahun <= b).map((e) => structuredClone(e));
    },
    /** Format hasil pencarian untuk chat; bila null, daftar seluruh peristiwa.
     * @param {HasilSejarah|null} hasil
     * @returns {string}
     */
    format(hasil) {
      if (!hasil) {
        return `🏛️ *${judul} (${bank.length} peristiwa)*\n${bank.map((e) => `◉ ${tahunLabel(e.tahun)} — ${e.peristiwa}`).join('\n')}\n\nDetail: ${perintah} <tahun>`;
      }
      const daftar = hasil.tepat.length ? hasil.tepat : hasil.sekitar;
      if (!daftar.length) {
        return `🏛️ Tidak ada peristiwa ${judul.toLowerCase()} sekitar tahun ${tahunLabel(hasil.query)}. Coba: ${perintah} 1945`;
      }
      const sapaan = hasil.tepat.length ? `tahun ${tahunLabel(hasil.query)}` : `sekitar tahun ${tahunLabel(hasil.query)}`;
      return `🏛️ *${judul} — ${sapaan}*\n${baris(daftar)}`;
    },
  };
}

const timelineID = buatTimeline(SEJARAH_ID, 'Sejarah Indonesia', '.sejarahid');

/** Cari peristiwa sejarah Indonesia per tahun; null bila tanpa argumen. */
export const sejarahID = timelineID.cariTahun;

/** Peristiwa sejarah Indonesia dalam rentang tahun (inklusif). */
export const sejarahIDRentang = timelineID.rentang;

/** Format hasil sejarah Indonesia; bila null, tampilkan daftar lengkap. */
export const formatSejarahID = timelineID.format;

const timelineDunia = buatTimeline(SEJARAH_DUNIA, 'Sejarah Dunia', '.sejarahdunia');

/** Cari peristiwa sejarah dunia per tahun; null bila tanpa argumen. */
export const sejarahDunia = timelineDunia.cariTahun;

/** Peristiwa sejarah dunia dalam rentang tahun (inklusif). */
export const sejarahDuniaRentang = timelineDunia.rentang;

/** Format hasil sejarah dunia; bila null, tampilkan daftar lengkap. */
export const formatSejarahDunia = timelineDunia.format;
