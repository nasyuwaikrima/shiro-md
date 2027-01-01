// Fitur edukasi & karier data tanam (tanpa jaringan): kamus istilah IT,
// latihan TPS CPNS dan TOEFL mini (satu engine sesi per chat, pola kuis.js),
// outline esai, jadwal belajar, info jurusan, tips wawancara, serta surat
// motivasi/rekomendasi (command .it/.tps/.toefl/.outline/.belajar/.jurusan/
// .wawancara/.motivasi/.rekomendasi).

// ── Util bersama ─────────────────────────────────────────────────────

/** Normalisasi teks: huruf kecil, buang tanda baca, rapikan spasi. */
function norm(teks) {
  return String(teks ?? '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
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

/** Ambil teks wajib dari kolom; Error bila kosong. */
function teksWajib(nilai, namaField) {
  const teks = String(nilai ?? '').trim();
  if (!teks) throw new Error(`Kolom ${namaField} wajib diisi.`);
  return teks;
}

/** Ambil daftar butir wajib (1-maks); Error bila kosong atau lebih. */
function daftarWajib(daftar, namaField, maks) {
  if (!Array.isArray(daftar)) throw new Error(`Kolom ${namaField} harus berupa daftar 1-${maks} butir.`);
  const bersih = daftar.map((x) => String(x ?? '').trim()).filter(Boolean);
  if (bersih.length < 1 || bersih.length > maks) throw new Error(`Kolom ${namaField} harus berisi 1-${maks} butir.`);
  return bersih;
}

/**
 * @typedef {Object} TampilSoal
 * @property {number} nomor Nomor soal berjalan, mulai dari 1.
 * @property {number} total Jumlah soal dalam ronde.
 * @property {string} label Label kategori/jenis soal aktif.
 * @property {string} tanya
 * @property {string[]} opsi
 */

/**
 * @typedef {Object} HasilLatihan
 * @property {number} nomor Nomor soal yang barusan dijawab.
 * @property {number} total
 * @property {boolean} benar
 * @property {string} jawabanBenar
 * @property {string} jawabanUser
 * @property {string} grup Kunci kategori (TPS) atau jenis (TOEFL) soal.
 * @property {string} [pembahasan] Pembahasan singkat (TOEFL).
 * @property {{ benar: number, salah: number }} skor
 * @property {number} sisa Sisa soal setelah jawaban ini.
 * @property {TampilSoal} [berikutnya] Soal berikutnya, bila belum selesai.
 * @property {boolean} [selesai]
 * @property {Array<{ grup: string, label: string, benar: number, total: number }>} [rincian] Rincian per grup, saat selesai.
 * @property {string} [pesan] Ringkasan akhir, saat selesai.
 */

/**
 * @typedef {Object} StateLatihan
 * @property {{ tanya: string, opsi: string[], kunci: number }[]} soal
 * @property {number} idx
 * @property {Array<{ grup: string, benar: boolean }>} catatan
 * @property {number} startedAt
 * @property {number} expiresAt
 */

/**
 * @typedef {Object} EngineLatihan
 * @property {(chatId: string, opts?: { jumlah?: number, rand?: () => number, now?: number }) => TampilSoal} mulai
 * @property {(chatId: string, pilihan: string|number) => HasilLatihan|{ error: string }|null} jawab
 * @property {(chatId: string) => boolean} batal
 * @property {(tampil: TampilSoal) => string} formatSoal
 */

export const LATIHAN_SESSION_TTL = 10 * 60_000;

/**
 * Pabrik engine latihan pilihan ganda per chat: bank diacak, jawaban A-D
 * (atau 1-4), sesi maju otomatis, ringkasan per grup saat selesai. Dipakai
 * TPS (#246) dan TOEFL (#247).
 * @param {Object} cfg
 * @param {string} cfg.judul
 * @param {{ tanya: string, opsi: string[], kunci: number }[]} cfg.bank
 * @param {(soal: any) => string} cfg.ambilGrup
 * @param {Record<string, string>} cfg.labelGrup
 * @param {string} cfg.perintah
 * @param {((soal: any) => string) | null} [cfg.ambilPembahasan]
 * @returns {EngineLatihan}
 */
function buatEngineLatihan(cfg) {
  /** @type {Map<string, StateLatihan>} */
  const sesi = new Map();
  const tampil = (/** @type {StateLatihan} */ state) => {
    const soal = state.soal[state.idx];
    return { nomor: state.idx + 1, total: state.soal.length, label: cfg.labelGrup[cfg.ambilGrup(soal)], tanya: soal.tanya, opsi: [...soal.opsi] };
  };
  const rincian = (/** @type {Array<{ grup: string, benar: boolean }>} */ catatan) =>
    Object.keys(cfg.labelGrup)
      .map((grup) => {
        const items = catatan.filter((c) => c.grup === grup);
        return { grup, label: cfg.labelGrup[grup], benar: items.filter((c) => c.benar).length, total: items.length };
      })
      .filter((r) => r.total > 0);
  return {
    mulai(chatId, { jumlah = 5, rand = Math.random, now = Date.now() } = {}) {
      angkaDalam(jumlah, 1, cfg.bank.length, `Jumlah soal harus angka 1-${cfg.bank.length}. Contoh: ${cfg.perintah} 10`);
      const aktif = ambilSesi(sesi, chatId, now);
      if (aktif) throw new Error(`Masih ada latihan ${cfg.judul} berjalan (soal ${aktif.idx + 1}/${aktif.soal.length}). Ketik ${cfg.perintah} batal dulu.`);
      const salinan = [...cfg.bank];
      for (let i = salinan.length - 1; i > 0; i--) {
        const j = Math.min(i, Math.floor(rand() * (i + 1)));
        [salinan[i], salinan[j]] = [salinan[j], salinan[i]];
      }
      const state = {
        soal: salinan.slice(0, jumlah).map((s) => structuredClone(s)),
        idx: 0, catatan: [], startedAt: now, expiresAt: now + LATIHAN_SESSION_TTL,
      };
      sesi.set(chatId, state);
      return tampil(state);
    },
    jawab(chatId, pilihan) {
      const state = ambilSesi(sesi, chatId);
      if (!state) return null;
      const raw = String(pilihan ?? '').trim();
      const idxOpsi = /^[a-d]$/i.test(raw) ? raw.toLowerCase().charCodeAt(0) - 97 : /^[1-4]$/.test(raw) ? Number(raw) - 1 : -1;
      const soal = state.soal[state.idx];
      if (idxOpsi < 0 || idxOpsi >= soal.opsi.length) {
        return { error: 'Pilihan tidak dikenali. Jawab dengan huruf A-D.' };
      }
      const grup = cfg.ambilGrup(soal);
      const benar = idxOpsi === soal.kunci;
      state.catatan.push({ grup, benar });
      const total = state.soal.length;
      state.idx += 1;
      const benarTotal = state.catatan.filter((c) => c.benar).length;
      const hasil = /** @type {HasilLatihan} */ ({
        nomor: state.idx, total, benar,
        jawabanBenar: soal.opsi[soal.kunci], jawabanUser: soal.opsi[idxOpsi], grup,
        skor: { benar: benarTotal, salah: state.catatan.length - benarTotal }, sisa: total - state.idx,
      });
      const pembahasan = cfg.ambilPembahasan?.(soal);
      if (pembahasan) hasil.pembahasan = pembahasan;
      if (state.idx >= total) {
        sesi.delete(chatId);
        hasil.selesai = true;
        hasil.rincian = rincian(state.catatan);
        hasil.pesan = [`🏁 Latihan ${cfg.judul} selesai!`, `◉ Skor: ${benarTotal}/${total} (${Math.round((benarTotal / total) * 100)}%)`, ...hasil.rincian.map((r) => `◉ ${r.label}: ${r.benar}/${r.total}`)].join('\n');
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
      return `📝 *${cfg.judul}* — Soal ${t.nomor}/${t.total} [${t.label}]\n◉ ${t.tanya}\n${opsi}\n_Balas huruf A-D • ${cfg.perintah} batal untuk berhenti_`;
    },
  };
}

// ── #245 Kamus istilah IT ────────────────────────────────────────────

/** @typedef {{ istilah: string, arti: string, contoh?: string }} ItIstilah */

/** @type {ItIstilah[]} */
export const IT_KAMUS = [
  { istilah: 'API', arti: 'Application Programming Interface: perantara agar dua aplikasi saling bertukar data.', contoh: 'Aplikasi cuaca mengambil data BMKG lewat API.' },
  { istilah: 'Algoritma', arti: 'Urutan langkah logis untuk menyelesaikan masalah.', contoh: 'Resep masakan adalah algoritma sederhana: langkah bernomor.' },
  { istilah: 'Backend', arti: 'Bagian server aplikasi: logika, database, dan API di balik layar.', contoh: 'Login diproses backend, bukan di layar pengguna.' },
  { istilah: 'Bandwidth', arti: 'Kapasitas maksimum data yang bisa lewat dalam satu waktu (bps).', contoh: 'Video 4K terputus karena bandwidth internet terbatas.' },
  { istilah: 'Bug', arti: 'Cacat pada program yang membuat hasilnya tidak sesuai harapan.', contoh: 'Tombol bayar tidak merespons karena bug di event handler.' },
  { istilah: 'Cache', arti: 'Penyimpanan sementara agar data yang sering dipakai terambil lebih cepat.', contoh: 'Halaman terasa instan karena gambarnya masih di cache.' },
  { istilah: 'Cloud computing', arti: 'Menyewa komputasi atau penyimpanan lewat internet, bukan server sendiri.', contoh: 'Startup menyimpan data di AWS ketimbang membeli server.' },
  { istilah: 'Compiler', arti: 'Program penerjemah kode sumber menjadi kode mesin.', contoh: 'Kode C dikompilasi menjadi file .exe oleh compiler.' },
  { istilah: 'Cookie', arti: 'Data kecil yang situs simpan di browser untuk mengingat pengguna.', contoh: 'Keranjang belanja tetap ada karena cookie.' },
  { istilah: 'CRUD', arti: 'Create, Read, Update, Delete: empat operasi dasar pengelolaan data.', contoh: 'Modul produk wajib punya fitur CRUD.' },
  { istilah: 'Database', arti: 'Kumpulan data terstruktur yang mudah dicari dan diubah.', contoh: 'Data pelanggan disimpan di database MySQL.' },
  { istilah: 'Deploy', arti: 'Memasang aplikasi ke server agar bisa dipakai pengguna.', contoh: 'Setiap Jumat tim deploy versi baru ke server produksi.' },
  { istilah: 'DNS', arti: 'Domain Name System: penerjemah nama domain menjadi alamat IP.', contoh: 'google.com diterjemahkan DNS menjadi 142.250.x.x.' },
  { istilah: 'Enkripsi', arti: 'Mengacak data agar hanya pemegang kunci yang bisa membacanya.', contoh: 'Password disimpan terenkripsi, bukan teks polos.' },
  { istilah: 'Framework', arti: 'Kerangka kode siap pakai yang mempercepat membangun aplikasi.', contoh: 'Laravel dan Next.js adalah framework populer.' },
  { istilah: 'Frontend', arti: 'Bagian aplikasi yang dilihat dan diklik pengguna.', contoh: 'Tombol dan animasi web dibuat oleh tim frontend.' },
  { istilah: 'Fullstack', arti: 'Developer yang mengerjakan frontend dan backend sekaligus.', contoh: 'Fullstack membuat fitur dari database sampai tampilan.' },
  { istilah: 'Git', arti: 'Sistem kontrol versi untuk melacak perubahan kode.', contoh: 'Kode disimpan di Git agar mudah kembali ke versi lama.' },
  { istilah: 'Hosting', arti: 'Layanan menyewa tempat server agar situs bisa diakses online.', contoh: 'Blog WordPress dipasang di hosting shared.' },
  { istilah: 'HTTP', arti: 'HyperText Transfer Protocol: protokol pertukaran data web.', contoh: 'Browser mengirim request HTTP ke server saat membuka situs.' },
  { istilah: 'IDE', arti: 'Integrated Development Environment: aplikasi tempat menulis dan menguji kode.', contoh: 'VS Code adalah IDE paling populer.' },
  { istilah: 'IP', arti: 'Internet Protocol address: alamat unik perangkat di jaringan.', contoh: 'Printer diketahui online lewat alamat IP-nya.' },
  { istilah: 'Latency', arti: 'Jeda waktu pengiriman data dari satu titik ke titik lain (ms).', contoh: 'Game terasa lag karena latency 200 ms.' },
  { istilah: 'Library', arti: 'Kumpulan kode siap pakai yang dipanggil sesuai kebutuhan.', contoh: 'Grafik dibuat cepat memakai library Chart.js.' },
  { istilah: 'Linting', arti: 'Pemeriksaan otomatis gaya penulisan dan kesalahan kode.', contoh: 'Linting dengan ESLint menangkap variabel tak terpakai.' },
  { istilah: 'Middleware', arti: 'Lapisan perantara yang memproses request sebelum sampai ke handler.', contoh: 'Middleware auth menolak request tanpa token.' },
  { istilah: 'MVC', arti: 'Model-View-Controller: pola pemisahan data, tampilan, dan logika.', contoh: 'CodeIgniter memakai struktur MVC.' },
  { istilah: 'Open source', arti: 'Kode yang terbuka untuk dipakai, dipelajari, dan dikembangkan bersama.', contoh: 'Linux adalah open source yang menopang mayoritas server dunia.' },
  { istilah: 'Refactoring', arti: 'Merapikan struktur kode tanpa mengubah perilakunya.', contoh: 'Fungsi 200 baris dipecah menjadi lima fungsi kecil lewat refactoring.' },
  { istilah: 'Regex', arti: 'Regular expression: pola teks untuk mencari dan mengganti.', contoh: 'Regex ^\\d{4}$ memvalidasi PIN empat digit.' },
  { istilah: 'Repository', arti: 'Tempat penyimpanan kode proyek beserta riwayat perubahannya.', contoh: 'Sumber bot ini ada di repository GitHub.' },
  { istilah: 'Responsive', arti: 'Tampilan yang menyesuaikan ukuran layar perangkat.', contoh: 'Menu berubah menjadi hamburger di HP karena desain responsif.' },
  { istilah: 'REST', arti: 'Gaya API berbasis HTTP dengan endpoint per sumber daya.', contoh: 'GET /api/produk adalah endpoint REST.' },
  { istilah: 'SDK', arti: 'Software Development Kit: perangkat untuk membangun aplikasi satu platform.', contoh: 'Android SDK dibutuhkan untuk membangun aplikasi Android.' },
  { istilah: 'SEO', arti: 'Search Engine Optimization: usaha agar web muncul di hasil pencarian.', contoh: 'Judul artikel yang mengandung kata kunci membantu SEO.' },
  { istilah: 'Server', arti: 'Komputer yang melayani permintaan data dari klien.', contoh: 'Saat kamu membuka web, server yang mengirimkan halamannya.' },
  { istilah: 'SPA', arti: 'Single Page Application: web satu halaman tanpa reload penuh.', contoh: 'Gmail terasa seperti aplikasi karena berupa SPA.' },
  { istilah: 'SQL', arti: 'Structured Query Language: bahasa untuk mengelola database relasional.', contoh: 'SELECT * FROM produk adalah perintah SQL.' },
  { istilah: 'SSL', arti: 'Sertifikat yang mengenkripsi koneksi web (ikon gembok di browser).', contoh: 'Alamat https:// berarti situs memakai SSL.' },
  { istilah: 'Token', arti: 'String unik sebagai pembuktian identitas atau izin akses.', contoh: 'API menolak request tanpa token valid.' },
  { istilah: 'Unit test', arti: 'Pengujian otomatis untuk satu bagian kecil kode.', contoh: 'Fungsi hitung diskon diuji dengan unit test.' },
  { istilah: 'UX', arti: 'User Experience: keseluruhan pengalaman pengguna memakai produk.', contoh: 'Formulir tiga langkah memperbaiki UX pendaftaran.' },
  { istilah: 'UI', arti: 'User Interface: tampilan visual yang dilihat pengguna.', contoh: 'UI baru memakai tombol lebih besar.' },
  { istilah: 'Versioning', arti: 'Penomoran rilis (mis. 1.4.2) untuk melacak perkembangan aplikasi.', contoh: 'Naik dari 1.4.2 ke 2.0.0 menandakan perubahan besar.' },
  { istilah: 'VPS', arti: 'Virtual Private Server: server pribadi di dalam mesin bersama.', contoh: 'Bot dijalankan 24 jam di sebuah VPS.' },
  { istilah: 'Webhook', arti: 'Notifikasi otomatis dari satu sistem ke sistem lain saat ada event.', contoh: 'Pembayaran masuk memicu webhook ke aplikasi kasir.' },
];

/**
 * Cari istilah IT (cocokkan substring pada istilah, lalu arti); Error
 * bersaran bila tidak ditemukan.
 * @param {string} kata
 * @returns {ItIstilah}
 */
export function itKamus(kata) {
  const q = norm(kata);
  if (!q) throw new Error('Tulis istilah yang mau dicari, contoh: .it api');
  const hasil =
    IT_KAMUS.find((e) => norm(e.istilah) === q) ||
    IT_KAMUS.find((e) => norm(e.istilah).includes(q)) ||
    IT_KAMUS.find((e) => q.includes(norm(e.istilah))) ||
    IT_KAMUS.find((e) => norm(e.arti).includes(q));
  if (!hasil) {
    const saran = saranMirip(q, IT_KAMUS, (e) => e.istilah).map((e) => e.istilah).join(', ');
    throw new Error(`Istilah "${String(kata).trim()}" tidak ditemukan di kamus IT.${saran ? ` Mungkin maksudmu: ${saran}.` : ''}`);
  }
  return structuredClone(hasil);
}

/** Satu istilah acak dari kamus. */
export function itKamusAcak(rand = Math.random) {
  const idx = Math.max(0, Math.min(IT_KAMUS.length - 1, Math.floor(rand() * IT_KAMUS.length)));
  return structuredClone(IT_KAMUS[idx]);
}

/** Format satu istilah untuk balasan chat. */
export function formatItKamus(item) {
  const contoh = item.contoh ? `\n◉ Contoh: ${item.contoh}` : '';
  return `💻 *${item.istilah}*\n◉ Arti: ${item.arti}${contoh}`;
}

// ── #246 Latihan TPS CPNS ────────────────────────────────────────────

/** @typedef {'numerik'|'verbal'|'figural'|'penalaran'} TpsKategori */

/** @type {Record<TpsKategori, string>} */
export const TPS_KATEGORI = { numerik: 'Numerik', verbal: 'Verbal', figural: 'Figural', penalaran: 'Penalaran' };

/** @typedef {{ tanya: string, opsi: string[], kunci: number, kategori: TpsKategori }} TpsSoal */

/** @type {TpsSoal[]} */
export const TPS_SOAL = [
  { tanya: 'Deret: 3, 6, 12, 24, ... Angka berikutnya?', opsi: ['36', '40', '48', '52'], kunci: 2, kategori: 'numerik' },
  { tanya: 'Harga barang Rp120.000 didiskon 25%. Harga akhirnya?', opsi: ['Rp90.000', 'Rp95.000', 'Rp80.000', 'Rp100.000'], kunci: 0, kategori: 'numerik' },
  { tanya: 'Rata-rata lima bilangan adalah 14. Jumlah kelima bilangan itu?', opsi: ['60', '70', '68', '72'], kunci: 1, kategori: 'numerik' },
  { tanya: 'Jika 3x = 27, maka nilai x + 5 adalah...', opsi: ['12', '13', '14', '15'], kunci: 2, kategori: 'numerik' },
  { tanya: 'Deret: 2, 3, 5, 8, 13, ... Angka berikutnya?', opsi: ['18', '21', '20', '23'], kunci: 1, kategori: 'numerik' },
  { tanya: 'Mobil menempuh 180 km dalam 3 jam. Kecepatan rata-ratanya?', opsi: ['65 km/jam', '70 km/jam', '55 km/jam', '60 km/jam'], kunci: 3, kategori: 'numerik' },
  { tanya: '8 pekerja menyelesaikan tugas dalam 6 hari. Bila kecepatan kerja sama, 12 pekerja menyelesaikannya dalam...', opsi: ['5 hari', '3 hari', '4 hari', '6 hari'], kunci: 2, kategori: 'numerik' },
  { tanya: 'Sinonim kata "efisien" adalah...', opsi: ['boros', 'hemat', 'lambat', 'longgar'], kunci: 1, kategori: 'verbal' },
  { tanya: 'Antonim kata "optimal" adalah...', opsi: ['maksimal', 'paripurna', 'minimal', 'prima'], kunci: 2, kategori: 'verbal' },
  { tanya: 'Analogi: Guru : Sekolah = Dokter : ...', opsi: ['Pasien', 'Obat', 'Rumah sakit', 'Perawat'], kunci: 2, kategori: 'verbal' },
  { tanya: 'Sinonim kata "signifikan" adalah...', opsi: ['besar', 'kecil', 'cepat', 'lemah'], kunci: 0, kategori: 'verbal' },
  { tanya: 'Sinonim kata "redundan" adalah...', opsi: ['singkat', 'berlebihan', 'jelas', 'penting'], kunci: 1, kategori: 'verbal' },
  { tanya: 'Antonim kata "konvergen" adalah...', opsi: ['menyebar', 'menumpuk', 'mengerucut', 'memusat'], kunci: 0, kategori: 'verbal' },
  { tanya: 'Analogi: Termometer : Suhu = Barometer : ...', opsi: ['Angin', 'Tekanan udara', 'Hujan', 'Kelembapan'], kunci: 1, kategori: 'verbal' },
  { tanya: 'Pola titik: ● ○ ● ○ ● — lanjutannya?', opsi: ['●', '○', '■', '▲'], kunci: 1, kategori: 'figural' },
  { tanya: 'Sebuah persegi diputar 90° searah jarum jam sebanyak empat kali. Bentuk akhirnya?', opsi: ['Kembali seperti semula', 'Berputar 90° lagi', 'Menjadi segitiga', 'Menjadi belah ketupat'], kunci: 0, kategori: 'figural' },
  { tanya: 'Garis di dalam lingkaran diputar 45° searah jarum jam tiap langkah: — (mendatar), \\ (miring), | (tegak). Bentuk langkah keempat?', opsi: ['/ (miring arah lain)', '— (mendatar)', '| (tegak)', '+ (silang)'], kunci: 0, kategori: 'figural' },
  { tanya: 'Deret bangun: 1 segitiga, 2 segitiga, 3 segitiga, 4 segitiga — bangun ke-5 memuat?', opsi: ['4 segitiga', '6 segitiga', '5 segitiga', '7 segitiga'], kunci: 2, kategori: 'figural' },
  { tanya: 'Kertas dilipat dua lalu ditusuk satu lubang di lipatan. Setelah dibuka, jumlah lubang?', opsi: ['1', '2', '3', '4'], kunci: 1, kategori: 'figural' },
  { tanya: 'Arah panah berputar 90° searah jarum jam: ↑ → ↓ ← ↑ — lanjutannya?', opsi: ['→', '↑', '↓', '←'], kunci: 0, kategori: 'figural' },
  { tanya: 'Semua guru bisa membaca. Pak Budi adalah guru. Kesimpulannya?', opsi: ['Pak Budi bisa membaca', 'Pak Budi seorang penulis', 'Sebagian guru tidak bisa membaca', 'Tidak dapat disimpulkan'], kunci: 0, kategori: 'penalaran' },
  { tanya: 'Jika hujan, jalan menjadi basah. Ternyata jalan tidak basah. Kesimpulannya?', opsi: ['Hujan turun deras', 'Tidak hujan', 'Jalan baru diaspal', 'Tidak dapat disimpulkan'], kunci: 1, kategori: 'penalaran' },
  { tanya: 'Umur Cici 20 tahun. Budi 2 tahun lebih muda dari Cici. Ali 3 tahun lebih tua dari Budi. Umur Ali?', opsi: ['19 tahun', '20 tahun', '21 tahun', '22 tahun'], kunci: 2, kategori: 'penalaran' },
  { tanya: 'Dina lebih tinggi dari Eka. Fajar lebih pendek dari Eka. Siapa yang paling tinggi?', opsi: ['Dina', 'Eka', 'Fajar', 'Tidak dapat ditentukan'], kunci: 0, kategori: 'penalaran' },
  { tanya: 'Semua bunga di taman berwarna merah kecuali yang kuning. Melati di taman itu tidak merah. Maka melati berwarna?', opsi: ['Merah', 'Kuning', 'Belum pasti', 'Tidak ada di taman'], kunci: 1, kategori: 'penalaran' },
  { tanya: 'Hari ini Rabu. 100 hari lagi adalah hari...', opsi: ['Kamis', 'Jumat', 'Sabtu', 'Minggu'], kunci: 1, kategori: 'penalaran' },
  { tanya: 'Jika semua A adalah B, dan sebagian B adalah C, kesimpulan yang tepat?', opsi: ['Semua A adalah C', 'Sebagian A pasti C', 'Tidak semua A pasti C', 'Tidak ada A yang C'], kunci: 2, kategori: 'penalaran' },
  { tanya: 'Ani datang sebelum Budi. Cici datang setelah Budi. Siapa yang datang paling awal?', opsi: ['Ani', 'Budi', 'Cici', 'Tidak dapat ditentukan'], kunci: 0, kategori: 'penalaran' },
];

const tpsEngine = buatEngineLatihan({ judul: 'TPS CPNS', bank: TPS_SOAL, ambilGrup: (s) => s.kategori, labelGrup: TPS_KATEGORI, perintah: '.tps' });

/** Mulai sesi latihan TPS untuk chat. */
export const tpsMulai = tpsEngine.mulai;

/** Jawab soal TPS aktif (A-D / 1-4); null bila tanpa sesi, { error } bila pilihan tak dikenal. */
export const tpsJawab = tpsEngine.jawab;

/** Hentikan sesi TPS chat; return true bila ada sesi yang dihapus. */
export const tpsBatal = tpsEngine.batal;

/** Format soal TPS untuk balasan chat. */
export const formatTpsSoal = tpsEngine.formatSoal;

// ── #247 Latihan TOEFL mini ──────────────────────────────────────────

/** @typedef {'structure'|'written'|'vocab'} ToeflJenis */

/** @type {Record<ToeflJenis, string>} */
export const TOEFL_JENIS = { structure: 'Structure', written: 'Written Expression', vocab: 'Vocabulary' };

/** @typedef {{ tanya: string, opsi: string[], kunci: number, jenis: ToeflJenis, terjemah: string }} ToeflSoal */

/** @type {ToeflSoal[]} */
export const TOEFL_SOAL = [
  { tanya: '_____ in 1607, Jamestown was the first permanent English settlement in America.', opsi: ['Founded', 'It was founded', 'Founding', 'To found'], kunci: 0, jenis: 'structure', terjemah: 'Partisip lampau "Founded" di awal kalimat memodifikasi subjek Jamestown.' },
  { tanya: 'The committee members _____ the proposal before the meeting began.', opsi: ['have discussed', 'had discussed', 'discuss', 'are discussing'], kunci: 1, jenis: 'structure', terjemah: 'Past perfect (had discussed) untuk kejadian sebelum kejadian lampau lain (began).' },
  { tanya: 'Not only _____ the exam, but she also got the highest score.', opsi: ['she passed', 'did she pass', 'passed she', 'she did pass'], kunci: 1, jenis: 'structure', terjemah: '"Not only" di awal kalimat memicu inversi: did + subjek + kata kerja dasar.' },
  { tanya: 'Hardly _____ the station when the train left.', opsi: ['I had reached', 'had I reached', 'did I reached', 'I reached'], kunci: 1, jenis: 'structure', terjemah: 'Pola "Hardly had + subjek + V3 ... when ..."' },
  { tanya: 'The results of the study _____ published last month.', opsi: ['was', 'is', 'were', 'has been'], kunci: 2, jenis: 'structure', terjemah: 'Subjek inti "results" jamak dan kejadiannya lampau, jadi were published.' },
  { tanya: '_____ he was exhausted, he kept working until midnight.', opsi: ['Despite', 'In spite of', 'Although', 'However'], kunci: 2, jenis: 'structure', terjemah: 'Klausa lengkap (he was exhausted) butuh konjungsi "although"; despite/in spite of diikuti frasa.' },
  { tanya: "Pilih bagian yang salah: 'The number of students (A) have (B) increased since (C) the new program was introduced (D).'", opsi: ['A', 'B', 'C', 'D'], kunci: 1, jenis: 'written', terjemah: '"The number of" subjek tunggal → has increased; "a number of" baru berarti jamak.' },
  { tanya: "Pilih bagian yang salah: 'She has been living (A) in Jakarta (B) since (C) ten years (D).'", opsi: ['A', 'B', 'C', 'D'], kunci: 3, jenis: 'written', terjemah: 'Durasi waktu memakai "for ten years"; "since" untuk titik awal.' },
  { tanya: "Pilih bagian yang salah: 'Neither the manager nor the employees (A) was (B) informed (C) about the change (D).'", opsi: ['A', 'B', 'C', 'D'], kunci: 0, jenis: 'written', terjemah: 'Pola "neither...nor" mengikuti subjek terdekat: employees → were informed.' },
  { tanya: "Pilih bagian yang salah: 'The president, along with his advisors, (A) were (B) present (C) at the summit (D).'", opsi: ['A', 'B', 'C', 'D'], kunci: 1, jenis: 'written', terjemah: '"Along with..." bukan bagian subjek; subjeknya president (tunggal) → was present.' },
  { tanya: 'Sinonim terdekat untuk kata "abundant" adalah...', opsi: ['scarce', 'plentiful', 'tiny', 'weak'], kunci: 1, jenis: 'vocab', terjemah: 'abundant = berlimpah (plentiful); lawannya scarce (langka).' },
  { tanya: 'Sinonim terdekat untuk kata "diligent" adalah...', opsi: ['lazy', 'careless', 'hardworking', 'slow'], kunci: 2, jenis: 'vocab', terjemah: 'diligent = rajin/tekun (hardworking).' },
  { tanya: 'Sinonim terdekat untuk kata "fragile" adalah...', opsi: ['sturdy', 'delicate', 'heavy', 'flexible'], kunci: 1, jenis: 'vocab', terjemah: 'fragile = rapuh/mudah pecah (delicate).' },
  { tanya: 'Sinonim terdekat untuk kata "commence" adalah...', opsi: ['finish', 'begin', 'postpone', 'cancel'], kunci: 1, jenis: 'vocab', terjemah: 'commence = memulai (begin); lawannya finish.' },
  { tanya: 'Sinonim terdekat untuk kata "sufficient" adalah...', opsi: ['enough', 'lacking', 'extra', 'minimal'], kunci: 0, jenis: 'vocab', terjemah: 'sufficient = cukup (enough).' },
  { tanya: 'Sinonim terdekat untuk kata "obsolete" adalah...', opsi: ['modern', 'outdated', 'useful', 'rare'], kunci: 1, jenis: 'vocab', terjemah: 'obsolete = usang/tidak dipakai lagi (outdated).' },
];

const toeflEngine = buatEngineLatihan({ judul: 'TOEFL mini', bank: TOEFL_SOAL, ambilGrup: (s) => s.jenis, labelGrup: TOEFL_JENIS, perintah: '.toefl', ambilPembahasan: (s) => s.terjemah });

/** Mulai sesi TOEFL mini untuk chat. */
export const toeflMulai = toeflEngine.mulai;

/** Jawab soal TOEFL aktif (A-D / 1-4); null bila tanpa sesi, { error } bila pilihan tak dikenal. */
export const toeflJawab = toeflEngine.jawab;

/** Hentikan sesi TOEFL chat; return true bila ada sesi yang dihapus. */
export const toeflBatal = toeflEngine.batal;

/** Format soal TOEFL untuk balasan chat. */
export const formatToeflSoal = toeflEngine.formatSoal;

// ── #248 Outline esai ────────────────────────────────────────────────

/** @typedef {'argumentatif'|'deskriptif'|'narasi'} JenisEsai */

/** @type {Record<JenisEsai, string>} */
export const JENIS_ESAI = { argumentatif: 'Argumentatif', deskriptif: 'Deskriptif', narasi: 'Narasi' };

/** @type {Record<JenisEsai, string[]>} */
const PENUNTUN_ESAI = {
  argumentatif: ['Apa klaim utama poin ini?', 'Bukti, data, atau contoh apa yang mendukung klaim?', 'Bagaimana menjawab pandangan yang berlawanan?'],
  deskriptif: ['Objek atau aspek apa yang mau digambarkan di bagian ini?', 'Pancaindra mana yang terlibat: lihat, dengar, cium, rasa, sentuh?', 'Detail apa yang paling mencolok dan perlu ditekankan?'],
  narasi: ['Peristiwa apa yang terjadi di bagian ini?', 'Kapan dan di mana kejadiannya?', 'Apa yang dirasakan atau dipelajari tokoh?'],
};

/** @type {Record<JenisEsai, { label: string, tesis: string, kesimpulan: string }>} */
const KERANGKA_ESAI = {
  argumentatif: { label: 'Argumen', tesis: 'Menurut saya, {T} adalah isu yang menuntut perhatian karena ... (sebutkan posisimu secara tegas).', kesimpulan: 'Tegaskan kembali tesis dengan kalimat baru, rangkum argumen inti, tutup dengan ajakan atau anjuran tindakan.' },
  deskriptif: { label: 'Aspek', tesis: '{T} punya ciri khas yang mudah dikenali — paragraf berikut menggambarkannya satu per satu.', kesimpulan: 'Rangkum kesan utama yang mau ditinggalkan kepada pembaca tanpa menambah aspek baru.' },
  narasi: { label: 'Babak', tesis: 'Peristiwa seputar {T} bermula ketika ... (tetapkan latar waktu, tempat, dan tokohnya).', kesimpulan: 'Tutup dengan akhir peristiwa serta pelajaran atau refleksi yang diperoleh tokoh.' },
};

/**
 * @typedef {Object} OutlineEsai
 * @property {string} topik
 * @property {JenisEsai} jenis
 * @property {string} judul Saran judul esai.
 * @property {string} tesis Kalimat tesis/pendapat pembuka.
 * @property {Array<{ judul: string, penuntun: string[] }>} paragraf Satu entri per paragraf isi.
 * @property {string} kesimpulan Panduan penutup.
 */

/**
 * Susun kerangka esai untuk satu topik. Melempar Error bila topik, jenis,
 * atau jumlah poin tidak sah.
 * @param {string} topik
 * @param {{ poin?: number, jenis?: string }} [opts]
 * @returns {OutlineEsai}
 */
export function outlineEsai(topik, { poin = 3, jenis = 'argumentatif' } = {}) {
  const topikBersih = String(topik ?? '').trim();
  if (topikBersih.length < 3 || topikBersih.length > 80) throw new Error('Topik harus 3-80 karakter. Contoh: .outline dampak media sosial');
  const key = String(jenis ?? '').trim().toLowerCase();
  if (!Object.prototype.hasOwnProperty.call(JENIS_ESAI, key)) throw new Error(`Jenis esai "${String(jenis).trim()}" tidak dikenal. Pilih: ${Object.keys(JENIS_ESAI).join(', ')}.`);
  angkaDalam(poin, 3, 5, 'Jumlah poin harus angka 3-5.');
  const jenisKey = /** @type {JenisEsai} */ (key);
  const kerangka = KERANGKA_ESAI[jenisKey];
  const t = topikBersih.charAt(0).toUpperCase() + topikBersih.slice(1);
  const awalanJudul = { argumentatif: 'Mengapa ', deskriptif: '', narasi: 'Kisah di Balik ' }[jenisKey];
  const akhiranJudul = jenisKey === 'deskriptif' ? ': Potret dan Detailnya' : '';
  return {
    topik: topikBersih,
    jenis: jenisKey,
    judul: `${awalanJudul}${t}${akhiranJudul}`,
    tesis: kerangka.tesis.replace('{T}', topikBersih),
    paragraf: Array.from({ length: poin }, (_, i) => ({ judul: `${kerangka.label} ${i + 1}`, penuntun: [...PENUNTUN_ESAI[jenisKey]] })),
    kesimpulan: kerangka.kesimpulan,
  };
}

/** Format outline esai untuk balasan chat. */
export function formatOutline(outline) {
  const paragraf = outline.paragraf.map((p) => `◉ ${p.judul}\n   ${p.penuntun.map((q) => `– ${q}`).join('\n   ')}`).join('\n');
  return `🗒️ *Outline: ${outline.topik}* (${JENIS_ESAI[outline.jenis]})\n◉ Judul saran: ${outline.judul}\n◉ Tesis: ${outline.tesis}\n${paragraf}\n◉ Kesimpulan: ${outline.kesimpulan}\n_Kerangka awal — kembangkan dengan tulisanmu sendiri._`;
}

// ── #249 Jadwal belajar & target ujian ───────────────────────────────

const MS_HARI = 86_400_000;

/** Tanggal lokal ke string YYYY-MM-DD. */
function keIsoTanggal(d) {
  const pad = (x) => String(x).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/**
 * @typedef {Object} JadwalBelajar
 * @property {string} tanggalUjian
 * @property {number} sisaHari Hari kalender sampai ujian (hari ujian tidak dihitung).
 * @property {number} hariBelajar Jumlah sesi belajar.
 * @property {number} menitPerSesi
 * @property {number} totalJam Total jam belajar (1 desimal).
 * @property {string[]} mapel
 * @property {Array<{ hariKe: number, tanggal: string, mapel: string, menit: number }>} sesi
 */

/**
 * Susun jadwal belajar rotasi mapel sampai hari ujian. Hari belajar = hari
 * ke-1 sampai ke-hariTersedia pada setiap blok 7 hari, dihitung dari hari
 * ini. Melempar Error bila ada input tidak sah.
 * @param {{ mapel?: string[], hariTersedia?: number, menitPerSesi?: number, tanggalUjian?: string, now?: number }} [opts]
 * @returns {JadwalBelajar}
 */
export function jadwalBelajar({ mapel, hariTersedia = 5, menitPerSesi = 60, tanggalUjian, now = Date.now() } = {}) {
  if (!Array.isArray(mapel)) throw new Error('Mapel harus berupa daftar. Contoh: .belajar matematika,fisika 2027-06-15');
  const daftar = mapel.map((m) => String(m ?? '').trim()).filter(Boolean);
  if (daftar.length < 1 || daftar.length > 8) throw new Error('Isi 1-8 mapel. Contoh: .belajar matematika,fisika,kimia 2027-06-15');
  angkaDalam(hariTersedia, 1, 7, 'Hari tersedia harus angka 1-7 (jumlah hari belajar per minggu).');
  angkaDalam(menitPerSesi, 30, 180, 'Menit per sesi harus angka 30-180.');
  const cocok = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(tanggalUjian ?? '').trim());
  if (!cocok) throw new Error('Tanggal ujian harus format YYYY-MM-DD. Contoh: 2027-06-15');
  const mulai = new Date(now);
  mulai.setHours(0, 0, 0, 0);
  const thn = Number(cocok[1]);
  const bln = Number(cocok[2]);
  const tgl = Number(cocok[3]);
  const ujian = new Date(thn, bln - 1, tgl);
  if (ujian.getFullYear() !== thn || ujian.getMonth() !== bln - 1 || ujian.getDate() !== tgl) throw new Error('Tanggal ujian tidak valid.');
  const sisaHari = Math.round((ujian.getTime() - mulai.getTime()) / MS_HARI);
  if (sisaHari < 1) throw new Error('Tanggal ujian harus setelah hari ini.');
  if (sisaHari > 366) throw new Error('Tanggal ujian maksimal 366 hari dari sekarang.');
  const sesi = [];
  for (let d = 0; d < sisaHari; d++) {
    if (d % 7 >= hariTersedia) continue;
    sesi.push({ hariKe: d + 1, tanggal: keIsoTanggal(new Date(mulai.getTime() + d * MS_HARI)), mapel: daftar[sesi.length % daftar.length], menit: menitPerSesi });
  }
  return {
    tanggalUjian: keIsoTanggal(ujian), sisaHari, hariBelajar: sesi.length, menitPerSesi,
    totalJam: Math.round(((sesi.length * menitPerSesi) / 60) * 10) / 10, mapel: [...daftar], sesi,
  };
}

/** Format jadwal belajar untuk balasan chat (maksimal 14 sesi pertama). */
export function formatJadwal(jadwal) {
  const baris = jadwal.sesi.slice(0, 14).map((s, i) => `◉ ${i + 1}. ${s.tanggal} — ${s.mapel} (${s.menit} menit)`).join('\n');
  const sisa = jadwal.sesi.length - 14;
  return `📅 *Jadwal Belajar*\n◉ Ujian: ${jadwal.tanggalUjian} (sisa ${jadwal.sisaHari} hari)\n◉ ${jadwal.hariBelajar} sesi × ${jadwal.menitPerSesi} menit ≈ ${jadwal.totalJam} jam\n◉ Rotasi: ${jadwal.mapel.join(' → ')}\n${baris}${sisa > 0 ? `\n... +${sisa} sesi lainnya` : ''}`;
}

// ── #250 Info jurusan kuliah ─────────────────────────────────────────

/** @typedef {{ jurusan: string, fokus: string, prospek: string[], cocokUntuk: string, kuliahInti: string[] }} Jurusan */

/** @type {Jurusan[]} */
export const JURUSAN = [
  { jurusan: 'Informatika', fokus: 'Pemrograman, algoritma, rekayasa perangkat lunak, dan kecerdasan buatan.', prospek: ['Software engineer', 'Data scientist', 'Backend developer', 'IT consultant'], cocokUntuk: 'yang suka logika, memecahkan masalah, dan belajar teknologi baru', kuliahInti: ['Struktur Data', 'Pemrograman Berorientasi Objek', 'Basis Data', 'Jaringan Komputer'] },
  { jurusan: 'Kedokteran', fokus: 'Ilmu kesehatan, diagnosis, dan penanganan penyakit pada manusia.', prospek: ['Dokter umum', 'Dokter spesialis', 'Peneliti medis', 'Tenaga kesehatan masyarakat'], cocokUntuk: 'yang telaten, empati, dan siap menjalani pendidikan panjang', kuliahInti: ['Anatomi', 'Fisiologi', 'Patologi', 'Praktik Klinik (Koas)'] },
  { jurusan: 'Hukum', fokus: 'Peraturan, penalaran legal, dan penyelesaian sengketa.', prospek: ['Advokat', 'Jaksa', 'Hakim', 'Legal officer perusahaan'], cocokUntuk: 'yang teliti membaca, pandai berargumentasi, dan tegas', kuliahInti: ['Hukum Perdata', 'Hukum Pidana', 'Hukum Tata Negara', 'Hukum Acara'] },
  { jurusan: 'Psikologi', fokus: 'Perilaku, proses kognitif, dan kesehatan mental manusia.', prospek: ['Psikolog klinis', 'Psikolog industri', 'Tim HRD', 'Riset perilaku'], cocokUntuk: 'yang peka terhadap orang, suka mendengarkan, dan analitis', kuliahInti: ['Psikologi Umum', 'Psikologi Perkembangan', 'Psikometri', 'Psikopatologi'] },
  { jurusan: 'Akuntansi', fokus: 'Pencatatan, pelaporan, dan pengauditkan keuangan.', prospek: ['Akuntan publik', 'Auditor internal', 'Staff keuangan', 'Konsultan pajak'], cocokUntuk: 'yang rapi, teliti terhadap angka, dan konsisten', kuliahInti: ['Akuntansi Keuangan', 'Akuntansi Manajerial', 'Audit', 'Perpajakan'] },
  { jurusan: 'DKV (Desain Komunikasi Visual)', fokus: 'Menyampaikan pesan lewat media visual: grafis, foto, film, dan antarmuka.', prospek: ['Graphic designer', 'UI/UX designer', 'Motion designer', 'Ilustrator'], cocokUntuk: 'yang kreatif, suka menggambar, menulis konten visual, dan mengikuti tren desain', kuliahInti: ['Tipografi', 'Desain Grafis', 'Fotografi', 'Desain Interaksi'] },
  { jurusan: 'Farmasi', fokus: 'Obat: formulasi, produksi, hingga pelayanan resep.', prospek: ['Apoteker', 'Industri farmasi', 'Regulatory affairs', 'Riset obat'], cocokUntuk: 'yang teliti pada kimia, disiplin, dan peduli keamanan obat', kuliahInti: ['Kimia Medisinal', 'Farmakologi', 'Teknologi Farmasi', 'Pelayanan Kefarmasian'] },
  { jurusan: 'Teknik Sipil', fokus: 'Perencanaan dan konstruksi bangunan, jalan, dan infrastruktur.', prospek: ['Site engineer', 'Konsultan perencana', 'Project manager konstruksi', 'ASN PUPR'], cocokUntuk: 'yang suka hitungan fisika dan kerja lapangan', kuliahInti: ['Mekanika Teknik', 'Struktur Beton', 'Geoteknik', 'Manajemen Konstruksi'] },
  { jurusan: 'Hubungan Internasional', fokus: 'Politik, diplomasi, dan ekonomi antarnegara.', prospek: ['Diplomat (Kemenlu)', 'Analis kebijakan', 'Lembaga internasional', 'Jurnalis global'], cocokUntuk: 'yang tertarik isu global, bahasa asing, dan negosiasi', kuliahInti: ['Teori Hubungan Internasional', 'Diplomasi', 'Ekonomi Internasional', 'Politik Luar Negeri'] },
  { jurusan: 'Statistik', fokus: 'Pengumpulan, analisis, dan pemodelan data.', prospek: ['Data analyst', 'Aktuaris', 'Statistisi BPS', 'Machine learning engineer'], cocokUntuk: 'yang suka matematika terapan dan menemukan cerita di balik angka', kuliahInti: ['Statistika Dasar', 'Analisis Regresi', 'Desain Survei', 'Komputasi Statistik'] },
  { jurusan: 'PGSD (Pendidikan Guru Sekolah Dasar)', fokus: 'Kependidikan untuk mengajar jenjang SD lintas mata pelajaran.', prospek: ['Guru SD', 'Pengembang kurikulum', 'Tutor les', 'Penulis buku pelajaran'], cocokUntuk: 'yang sabar, suka mengajar, dan nyaman dekat anak-anak', kuliahInti: ['Konsep Dasar IPA', 'Konsep Dasar Matematika', 'Pembelajaran Mikro', 'Praktik Pengalaman Lapangan'] },
  { jurusan: 'Ilmu Komunikasi', fokus: 'Proses penyampaian pesan: jurnalistik, humas, media, dan publik.', prospek: ['Jurnalis', 'Public relations', 'Content strategist', 'Media planner'], cocokUntuk: 'yang luwes bicara, menulis, dan membaca isu publik', kuliahInti: ['Teori Komunikasi', 'Jurnalistik', 'Komunikasi Publik', 'Riset Komunikasi'] },
];

/**
 * Info satu jurusan (cocokkan substring pada nama jurusan); Error bersaran
 * bila tidak ditemukan.
 * @param {string} nama
 * @returns {Jurusan}
 */
export function jurusanInfo(nama) {
  const q = norm(nama);
  if (!q) throw new Error('Tulis nama jurusan, contoh: .jurusan informatika');
  const hasil =
    JURUSAN.find((j) => norm(j.jurusan) === q) ||
    JURUSAN.find((j) => norm(j.jurusan).includes(q)) ||
    JURUSAN.find((j) => q.includes(norm(j.jurusan).split(' ')[0]));
  if (!hasil) {
    const saran = saranMirip(q, JURUSAN, (j) => j.jurusan).map((j) => j.jurusan).join(', ');
    throw new Error(`Jurusan "${String(nama).trim()}" tidak ditemukan.${saran ? ` Mungkin maksudmu: ${saran}.` : ''}`);
  }
  return structuredClone(hasil);
}

/**
 * Cari jurusan yang fokus atau profil cocoknya memuat kata kunci minat.
 * @param {string} minat
 * @returns {Jurusan[]}
 */
export function jurusanCocok(minat) {
  const q = norm(minat);
  if (!q) throw new Error('Tulis minat atau hobi, contoh: .jurusan cocok menulis');
  return JURUSAN.filter((j) => norm(j.fokus).includes(q) || norm(j.cocokUntuk).includes(q)).map((j) => structuredClone(j));
}

/** Format info jurusan untuk balasan chat. */
export function formatJurusan(j) {
  return `🎓 *${j.jurusan}*\n◉ Fokus: ${j.fokus}\n◉ Prospek karier: ${j.prospek.join(', ')}\n◉ Cocok untuk: ${j.cocokUntuk}\n◉ Mata kuliah inti: ${j.kuliahInti.join(', ')}`;
}

// ── #251 Tips wawancara kerja ────────────────────────────────────────

/** @typedef {{ pertanyaan: string, maksud: string, caraJawab: string[] }} Wawancara */

/** @type {Wawancara[]} */
export const WAWANCARA = [
  { pertanyaan: 'Kenapa kami harus menerima kamu?', maksud: 'Mencari keyakinan nilai tambah dan kesadaran diri kandidat.', caraJawab: ['Sebutkan 2-3 keunggulan yang relevan langsung dengan posisi.', 'Tutup dengan bukti nyata: pengalaman, portofolio, atau angka pencapaian.'] },
  { pertanyaan: 'Apa kelemahan terbesarmu?', maksud: 'Menguji kejujuran, kesadaran diri, dan upaya perbaikan.', caraJawab: ['Pilih kelemahan nyata yang tidak fatal untuk posisi yang dilamar.', 'Jelaskan langkah konkret yang sedang kamu lakukan untuk memperbaikinya.'] },
  { pertanyaan: 'Berapa ekspektasi gajimu?', maksud: 'Mengecek kesesuaian dengan anggaran dan kesiapan riset kandidat.', caraJawab: ['Riset dulu kisaran gaji posisi serupa sebelum hari-H.', 'Sebutkan rentang, bukan angka tunggal, dan buka ruang negosiasi.'] },
  { pertanyaan: 'Kenapa kamu resign dari tempat kerja sebelumnya?', maksud: 'Melihat pola keluar, loyalitas, dan profesionalisme.', caraJawab: ['Fokus pada alasan maju (tantangan baru), bukan keluhan lama.', 'Hindari menyalahkan mantan atasan atau rekan kerja.'] },
  { pertanyaan: 'Ceritakan pengalamanmu bekerja dalam tim.', maksud: 'Menilai gaya kolaborasi dan peran nyata dalam tim.', caraJawab: ['Gunakan struktur Situasi-Tugas-Aksi-Hasil (STAR).', 'Tekankan kontribusi spesifikmu, bukan sekadar hasil tim.'] },
  { pertanyaan: 'Bagaimana kamu bekerja di bawah deadline ketat?', maksud: 'Melihat manajemen prioritas dan ketahanan terhadap tekanan.', caraJawab: ['Jelaskan cara memecah pekerjaan dan menetapkan prioritas.', 'Beri contoh nyata ketika kamu berhasil menyelesaikannya tepat waktu.'] },
  { pertanyaan: 'Pernah berkonflik dengan rekan kerja? Bagaimana penyelesaiannya?', maksud: 'Menguji kematangan emosi dan cara berkomunikasi.', caraJawab: ['Ceritakan fokus pada masalah, bukan menyerang pribadi.', 'Tunjukkan hasil akhir: kerja sama berlanjut dengan baik.'] },
  { pertanyaan: 'Di mana kamu melihat dirimu lima tahun lagi?', maksud: 'Mengecek ambisi dan keselarasan rencana karier dengan perusahaan.', caraJawab: ['Hubungkan rencana karier dengan jenjang yang ada di perusahaan.', 'Tunjukkan niat berkembang jangka panjang, bukan sekadar transit.'] },
  { pertanyaan: 'Apa yang kamu ketahui tentang perusahaan kami?', maksud: 'Mengukur kesungguhan dan riset yang kamu lakukan.', caraJawab: ['Baca visi-misi, produk utama, dan berita terbaru perusahaan.', 'Sebutkan satu hal yang kamu kagumi beserta alasannya.'] },
  { pertanyaan: 'Kenapa kamu ingin bekerja di sini?', maksud: 'Membedakan motivasi spesifik dari lamaran asal-asalan.', caraJawab: ['Kaitkan nilai perusahaan dengan nilai pribadimu.', 'Sebutkan hal konkret: budaya kerja, produk, atau peluang bertumbuh.'] },
  { pertanyaan: 'Ceritakan kegagalan terbesarmu.', maksud: 'Menilai akuntabilitas dan kemampuan belajar dari kesalahan.', caraJawab: ['Pilih kegagalan nyata yang tidak membahayakan posisi yang dilamar.', 'Tekankan pelajaran dan perubahan yang kamu lakukan setelahnya.'] },
  { pertanyaan: 'Kapan kamu bisa mulai bekerja?', maksud: 'Memastikan kesiapan dan komitmen waktu kandidat.', caraJawab: ['Jawab jujur sesuai masa pemberhentian di tempat lama.', 'Tunjukkan antusiasme: siap mulai begitu proses seleksi selesai.'] },
];

/**
 * Satu tips wawancara: acak bila tanpa argumen, atau cari berdasarkan nomor
 * (1-based) dan kata kunci pada pertanyaan; Error bila tidak ditemukan.
 * @param {string} [nama]
 * @returns {Wawancara}
 */
export function wawancaraTip(nama = '') {
  const q = String(nama ?? '').trim();
  if (!q) return structuredClone(WAWANCARA[Math.floor(Math.random() * WAWANCARA.length)]);
  if (/^\d+$/.test(q)) {
    const idx = Number(q) - 1;
    if (idx < 0 || idx >= WAWANCARA.length) throw new Error(`Nomor wawancara harus 1-${WAWANCARA.length}.`);
    return structuredClone(WAWANCARA[idx]);
  }
  const target = norm(q);
  const item = WAWANCARA.find((w) => norm(w.pertanyaan).includes(target));
  if (!item) throw new Error(`Pertanyaan wawancara "${q}" tidak ditemukan. Lihat daftar: .wawancara latihan`);
  return structuredClone(item);
}

/** Daftar semua pertanyaan wawancara untuk latihan mandiri. */
export function wawancaraLatihan() {
  return `🎤 *Latihan Wawancara Kerja (${WAWANCARA.length} pertanyaan)*\n${WAWANCARA.map((w, i) => `◉ ${i + 1}. ${w.pertanyaan}`).join('\n')}\n_Coba jawab lalu bandingkan: .wawancara <nomor>_`;
}

/** Format satu tips wawancara untuk balasan chat. */
export function formatWawancara(item) {
  const cara = item.caraJawab.map((c, i) => `   ${i + 1}. ${c}`).join('\n');
  return `🎤 *${item.pertanyaan}*\n◉ Maksud pewawancara: ${item.maksud}\n◉ Cara menjawab:\n${cara}`;
}

// ── #252 Surat motivasi & rekomendasi ────────────────────────────────

/**
 * Susun surat pernyataan tujuan (statement of purpose); Error bila ada
 * kolom wajib yang kosong.
 * @param {{ nama?: string, tujuan?: string, program?: string, latarBelakang?: string, alasan?: string[] }} [data]
 * @returns {string}
 */
export function suratMotivasi({ nama, tujuan, program, latarBelakang, alasan } = {}) {
  const n = teksWajib(nama, 'nama');
  const t = teksWajib(tujuan, 'tujuan');
  const p = teksWajib(program, 'program');
  const lb = teksWajib(latarBelakang, 'latarBelakang');
  const butir = daftarWajib(alasan, 'alasan', 5).map((a, i) => `${i + 1}. ${a}`).join('\n');
  return [
    'SURAT PERNYATAAN TUJUAN\n(Statement of Purpose)',
    `Yang terhormat, Panitia Seleksi ${t},`,
    `Saya, ${n}, bermaksud mendaftar ${t} pada program ${p}.`,
    `Latar belakang saya: ${lb}`,
    `Alasan saya mengikuti program ini:\n${butir}`,
    `Dengan latar belakang dan alasan tersebut, saya yakin dapat berkontribusi serta berkembang melalui ${p}. Besar harapan saya untuk dapat diterima.`,
    `Hormat saya,\n${n}`,
  ].join('\n\n');
}

/**
 * Susun surat rekomendasi dari sudut pandang pemberi rekomendasi; Error
 * bila ada kolom wajib yang kosong.
 * @param {{ nama?: string, pemberi?: string, posisi?: string, hubungan?: string, keunggulan?: string[] }} [data]
 * @returns {string}
 */
export function suratRekomendasi({ nama, pemberi, posisi, hubungan, keunggulan } = {}) {
  const n = teksWajib(nama, 'nama');
  const pemberiTeks = teksWajib(pemberi, 'pemberi');
  const posisiTeks = teksWajib(posisi, 'posisi');
  const hubunganTeks = teksWajib(hubungan, 'hubungan');
  const butir = daftarWajib(keunggulan, 'keunggulan', 5).map((k, i) => `${i + 1}. ${k}`).join('\n');
  return [
    'SURAT REKOMENDASI',
    'Yang terhormat, Panitia Seleksi,',
    `Saya, ${pemberiTeks}, selaku ${posisiTeks}, dengan ini memberikan rekomendasi untuk ${n}. Selama ini saya mengenalnya sebagai ${hubunganTeks}.`,
    `Selama mengenalnya, saya melihat keunggulan berikut:\n${butir}`,
    `Berdasarkan pengamatan saya, ${n} layak diterima pada program atau posisi yang dituju.`,
    `Hormat saya,\n${pemberiTeks}\n${posisiTeks}`,
  ].join('\n\n');
}
