// Fitur keluarga & kesehatan (16 fitur, tanpa jaringan): panduan perawatan
// lansia, pengingat obat lansia, pencegahan infeksi lansia, stimulasi anak
// usia dini, jadwal imunisasi dewasa, gizi ibu hamil, pengingat kontrol
// kehamilan (ANC), persiapan persalinan, log pertumbuhan anak, pubertas &
// remaja, pengingat screen time anak, P3K tersedak, checklist sekolah,
// pemulihan nifas, jadwal terapi/fisioterapi, dan pencatat alergi & riwayat
// kesehatan keluarga.
// Semua konten kesehatan bersifat EDUKASI UMUM (gaya Kemenkes/WHO), bukan
// diagnosis atau resep; setiap output menyertakan disclaimer periksa ke
// dokter/puskesmas/bidan. Data tanam & statis; angka rupiah & tabel tumbuh
// adalah ringkasan edukasi, bukan kutipan resmi.
// Dipakai command .lansia .obatlansia .infeksi .stimulasi .imundewasa
// .gizihamil .anc .persalinan .tumbuh .pubertas .screentime .tersedak
// .sekolahsiap .nifas .terapi .alergi.

import path from 'node:path';
import { DATA_DIR } from '../paths.js';
import { JsonStore } from '../infrastructure/storage/json-store.js';

const WIB_MS = 7 * 3_600_000;
const DAY_MS = 86_400_000;

/** Batas obat lansia per pengguna. */
export const OBAT_MAX = 30;
/** Batas entri log pertumbuhan per anak. */
export const TUMBUH_MAX = 60;
/** Batas jadwal terapi per pengguna. */
export const TERAPI_MAX = 20;
/** Batas entri alergi & riwayat kesehatan per pengguna. */
export const ALERGI_MAX = 50;
/** Sesi minum obat dalam sehari. */
export const SESI_OBAT = ['pagi', 'siang', 'sore', 'malam'];
/** Nama hari; index = getUTCDay() pada waktu WIB. */
const HARI_NAMA = ['minggu', 'senin', 'selasa', 'rabu', 'kamis', 'jumat', 'sabtu'];

/** File data pengingat obat lansia. */
export const OBAT_DB = path.join(DATA_DIR, 'obat.json');
/** File data pengingat kontrol kehamilan. */
export const HAMIL_DB = path.join(DATA_DIR, 'hamil.json');
/** File data log pertumbuhan anak. */
export const TUMBUH_DB = path.join(DATA_DIR, 'tumbuh.json');
/** File data pengingat screen time anak. */
export const SCREEN_DB = path.join(DATA_DIR, 'screen.json');
/** File data jadwal terapi/fisioterapi. */
export const TERAPI_DB = path.join(DATA_DIR, 'terapi.json');
/** File data alergi & riwayat kesehatan keluarga. */
export const ALERGI_DB = path.join(DATA_DIR, 'alergi.json');

const DISCLAIMER_KELUARGA = '_Edukasi umum untuk keluarga, bukan diagnosis atau resep medis — kondisi nyata selalu diperiksa ke dokter, puskesmas, atau bidan._';
const DISCLAIMER_TUMBUH = '_Perbandingan kasar tabel WHO untuk edukasi; status gizi sesungguhnya dinilai petugas posyandu/puskesmas dengan KMS._';
const DISCLAIMER_P3K = '_Ini edukasi pertolongan pertama, bukan pengganti pelatihan P3K resmi — ikuti pelatihan PMR/ambulans dan tetap bawa ke IGD bila tidak membaik._';

const NAMA_BULAN = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli',
  'Agustus', 'September', 'Oktober', 'November', 'Desember',
];

const angka = (nilai, maksDesimal = 2) =>
  Number(nilai).toLocaleString('id-ID', { maximumFractionDigits: maksDesimal });

const rupiah = (nilai) => `Rp ${Math.round(nilai).toLocaleString('id-ID')}`;

/** Salin dalam (JSON) supaya pemanggil tidak memegang referensi db. */
function salin(x) { return JSON.parse(JSON.stringify(x)); }

/** @param {unknown} nilai @param {string} nama @param {number} min @param {number} max @param {{ bulat?: boolean }} [opts] @returns {number} */
function cekRentang(nilai, nama, min, max, { bulat = false } = {}) {
  let n = Number(nilai);
  if (!Number.isFinite(n) || n < min || n > max) throw new Error(`${nama} harus angka ${angka(min)}-${angka(max)}.`);
  if (bulat) n = Math.round(n);
  return n;
}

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

/** @param {string} iso @returns {string} "8 Januari 2024" */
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

/** Jumlah hari penuh antara dua tanggal ISO. @param {string} dari @param {string} hingga @returns {number} */
function selisihHari(dari, hingga) {
  return Math.round((Date.parse(`${hingga}T00:00:00Z`) - Date.parse(`${dari}T00:00:00Z`)) / DAY_MS);
}

/** @param {string} iso @returns {number} nama hari ke-1..7 (senin=1) dari tanggal ISO */
function hariPekan(iso) {
  const utcDay = new Date(`${iso}T00:00:00Z`).getUTCDay();
  return utcDay === 0 ? 7 : utcDay;
}

/** Validasi jam 'HH:mm' 00:00-23:59. @param {unknown} nilai @param {string} nama @returns {string} */
function cekJamHm(nilai, nama) {
  const s = String(nilai ?? '').trim();
  if (!/^([01]?\d|2[0-3]):([0-5]\d)$/.test(s)) throw new Error(`${nama} harus format HH:mm, contoh 07:00.`);
  return s;
}

/** Teks wajib isi 1-n karakter. @param {unknown} nilai @param {string} pesan @param {number} maks @returns {string} */
function teksWajib(nilai, pesan, maks = 60) {
  const s = String(nilai ?? '').trim();
  if (!s || s.length > maks) throw new Error(pesan);
  return s;
}

/** Teks opsional, dibatasi panjang. @param {unknown} nilai @param {number} maks @returns {string} */
function teksOpsional(nilai, maks = 60) {
  return String(nilai ?? '').trim().slice(0, maks);
}

/** Normalisasi daftar berlabel koma ('pagi,sore') → token unik sesuai bank. @param {unknown} nilai @param {string[]} pilihan @param {string} pesanKosong @returns {string[]} */
function daftarToken(nilai, pilihan, pesanKosong) {
  const token = String(nilai ?? '').split(',').map((t) => t.trim().toLowerCase()).filter(Boolean);
  if (!token.length) throw new Error(pesanKosong);
  const unik = [...new Set(token)];
  const salah = unik.filter((t) => !pilihan.includes(t));
  if (salah.length) throw new Error(`${salah.join(', ')} tidak dikenal. Pilihan: ${pilihan.join(', ')}.`);
  return unik;
}

// ── #561 panduan perawatan lansia di rumah ─────────────────────────────────

/** @type {Record<string, any>} */
const BANK_LANSIA = {
  mobilitas: {
    judul: 'Mobilitas & pencegahan jatuh',
    poin: [
      'Jaga jalur jalan di rumah bebas kabel, karpet lepas, dan sepatu berserakan.',
      'Pasang lampu malam di kamar, koridor, dan kamar mandi; tangga berpegangan.',
      'Kamar mandi pakai alas anti-slip + kursi mandi bila keseimbangan mulai kurang.',
      'Ajak jalan ringan 15-30 menit tiap hari sambil ditemani, sepatu bersol tak licin.',
      'Celana/kimono panjang sampai mata kaki mudah tersandung — pilih yang pendek.',
    ],
    bahaya: 'Jatuh lalu nyeri hebat, tidak bisa berdiri, atau memukul kepala → periksa ke dokter/IGD meski kelihatan baik.',
  },
  nutrisi: {
    judul: 'Nutrisi lansia',
    poin: [
      'Porsi kecil tapi sering: 3 makan utama + 2 selingan (pisang, kacang rebus, yogurt).',
      'Protein tiap makan: telur, ikan, ayam, tempe, tahu — jaga massa otot lansia.',
      'Minum air 6-8 gelas sehari meski tidak haus; rasa haus lansia menurun.',
      'Batasi garam (hipertensi) & gula; sayur + buah tiap hari untuk serat.',
      'Gigi/tangan sakit bikin makan malas: haluskan tekstur tanpa mengubah menunya.',
    ],
    bahaya: 'BB turun cepat, tidak mau makan >1 hari, atau tanda dehidrasi (mulut kering, lemas, urine sedikit) → periksa ke puskesmas.',
  },
  demensia: {
    judul: 'Edukasi umum demensia',
    poin: [
      'Lupa nama benda atau hari sering terjadi — catat di papan tulis & jadwal harian.',
      'Bicara tenang, satu instruksi sekaligus, beri waktu menjawab tanpa dipotong.',
      'Pertahankan rutinitas: jam tidur, makan, dan hobi lama yang masih disukai.',
      'Racau/emosi menjelang malam biasa terjadi; redupkan lampu & hindari kafein sore.',
      'Stimulasi ringan: foto keluarga, lagu lama, doa bersama, tanya cerita masa muda.',
    ],
    bahaya: 'Perubahan perilaku mendadak, tersesat di rumah sendiri, atau tidak kenal anggota keluarga inti → konsultasi ke dokter/puskesmas.',
  },
  kebersihan: {
    judul: 'Mandi & kebersihan',
    poin: [
      'Mandi 2-3x sehari air hangat; sedia sabun, handuk, dan pakaian dalam waktu sama.',
      'Hormoni privasi: tutup pintu, siapkan pakaian, beri bantuan hanya di bagian sulit.',
      'Kuku pendek, gigi disikat 2x sehari, gigi palsu dibersihkan tiap malam.',
      'Ganti popok/diaper segera bila dipakai; kulit dilap kering + krim pelindung.',
      'Rambut disikat tiap hari — sirkulasi kulit kepala & hati lansia ikut senang.',
    ],
    bahaya: 'Kulit merah, lecet, atau luka tekan (dekubitus) yang tidak sembuh → segera periksa ke puskesmas/bidan.',
  },
  obat: {
    judul: 'Obat rutin lansia',
    poin: [
      'Kotak obat per hari (pagi/siang/sore/malam) mengurangi telat & dobel minum.',
      'Simpan daftar semua obat + dosis di dompet; bawa saat kontrol atau ke IGD.',
      'Jangan menghentikan obat tekanan/diabetes sendiri meski sudah merasa sehat.',
      'Obat resep lama/expired diserahkan ke puskesmas atau farmasi, tidak dibuang sembarangan.',
      'Bila minum banyak jenis obat, tanyakan interaksinya ke dokter/apoteker tiap kontrol.',
    ],
    bahaya: 'Telah minum dosis dobel, obat tertukar, atau muncul ruam/bengkak sesudah minum obat → segera hubungi dokter/IGD.',
  },
  aktivitas: {
    judul: 'Aktivitas fisik ringan',
    poin: [
      'Target WHO lansia: gerak ringan tiap hari + latihan keseimbangan 3x seminggu.',
      'Pilih senam lansia, jalan santai, berkebun, tai chi — mulai 10 menit, naik bertahap.',
      'Latihan bangkit dari kursi 5-10x memperkuat kaki & keseimbangan.',
      'Hentikan bila dada sesak, pusing, atau jantung berdebar; istirahat lalu ceritakan ke dokter.',
      'Hindari cuaca terik; pagi 07.00-08.00 atau sore lebih aman.',
    ],
    bahaya: 'Nyeri dada, sesak hebat, atau pingsan saat aktivitas → segera ke IGD.',
  },
  matatelinga: {
    judul: 'Kesehatan mata & telinga',
    poin: [
      'Periksa mata & tekanan bola mata (glaukoma) tiap 6-12 bulan.',
      'Kacamata lama sudah tipis? Cek ulang bila sering memicingkan mata atau menjatuhkan barang.',
      'Telinga tersumbat karang telinga dibersihkan di puskesmas, bukan dicungkil sendiri.',
      'TV & radio makin keras, sering minta diulang → cek pendengaran & tawarkan alat bantu.',
      'Nyalakan lampu saat membaca; hindari menatap layar terlalu lama tanpa jeda.',
    ],
    bahaya: 'Mata mendadak buram, melihat kilat/ketupat hitam, atau telinga nyeri bernanah → periksa hari itu juga.',
  },
  emosi: {
    judul: 'Komunikasi & emosional',
    poin: [
      'Ajak bicara harian, dengarkan cerita lama tanpa dihakimi atau dihentikan.',
      'Libatkan dalam keputusan rumah kecil — rasa tetap dibutuhkan menurunkan stres.',
      'Kenali tanda depresi lansia: menarik diri, tidak mau makan, kehilangan semangat.',
      'Jaga silaturahmi: telepon kerabat, sholat/ibadah bersama, arisan kecil.',
      'Perawat pun butuh istirahat — gantian antar anggota keluarga, minta bantuan bila lelah.',
    ],
    bahaya: 'Kata-kata lelah hidup, tidak mau makan-minum berhari-hari, atau kesedihan berat → bicarakan segera dengan dokter/psikolog puskesmas.',
  },
};

/** Alias pencarian panduan lansia. */
/** @type {Record<string, string>} */
const ALIAS_LANSIA = {
  jatuh: 'mobilitas', mobil: 'mobilitas', makan: 'nutrisi', gizi: 'nutrisi',
  lupa: 'demensia', alzheimer: 'demensia', mandi: 'kebersihan', bab: 'kebersihan',
  popok: 'kebersihan', obatrutin: 'obat', senam: 'aktivitas', gerak: 'aktivitas',
  mata: 'matatelinga', telinga: 'matatelinga', sepi: 'matatelinga',
  hati: 'emosi', sedih: 'emosi', komunikasi: 'emosi',
};

/** Daftar topik panduan lansia (untuk pesan error & menu). @returns {string[]} */
export function lansiaTopik() {
  return Object.keys(BANK_LANSIA);
}

/** Panduan perawatan lansia di rumah satu topik (edukasi umum, bukan diagnosis). @param {unknown} [topik] @returns {{ topik: string, judul: string, poin: string[], bahaya: string, teks: string }} */
export function lansiaPanduan(topik) {
  const kunci = norm(topik);
  const terpetakan = ALIAS_LANSIA[kunci] ?? kunci;
  if (!kunci || !BANK_LANSIA[terpetakan]) {
    throw new Error(`Topik lansia "${String(topik ?? '')}" tidak dikenal. Pilihan: ${Object.keys(BANK_LANSIA).join(', ')}.`);
  }
  const data = BANK_LANSIA[terpetakan];
  return { topik: terpetakan, judul: data.judul, poin: [...data.poin], bahaya: data.bahaya, teks: formatLansia(data) };
}

/** @param {{ judul: string, poin: string[], bahaya: string }} p @returns {string} */
export function formatLansia(p) {
  return [
    `👴 *${p.judul}*`, '',
    ...p.poin.map((x) => `◉ ${x}`), '',
    `⚠️ Tanda bahaya: ${p.bahaya}`, '',
    DISCLAIMER_KELUARGA,
  ].join('\n');
}

// ── #562 pengingat obat lansia (persisten) ─────────────────────────────────

const obatStore = new JsonStore({ file: OBAT_DB });
const obatDb = obatStore.load();
const simpanObat = () => obatStore.write(obatDb);

/** @typedef {{ nama: string, dosis: string, jadwal: string[], diminum: Record<string, string[]> }} ObatRec */
/** @typedef {{ nama: string, dosis: string, jadwal: string[], diminum: string[] }} ObatSesi */

/** Validasi nama sesi minum obat ('pagi,sore' → ['pagi','sore']). @param {unknown} jadwal @returns {string[]} */
function jadwalObat(jadwal) {
  const pilihan = String(jadwal ?? '').split(',').map((t) => t.trim().toLowerCase()).filter(Boolean);
  if (!pilihan.length) throw new Error('Jadwal obat wajib diisi, contoh: pagi, sore.');
  const unik = [...new Set(pilihan)];
  const salah = unik.filter((t) => !SESI_OBAT.includes(t));
  if (salah.length) throw new Error(`Sesi ${salah.join(', ')} tidak dikenal. Pilihan: ${SESI_OBAT.join(', ')}.`);
  return SESI_OBAT.filter((s) => unik.includes(s));
}

/** Tambah obat lansia (maks 30 per pengguna). @param {unknown} userId @param {{ nama?: unknown, dosis?: unknown, jadwal?: unknown }} data @returns {ObatRec} */
export function obatTambah(userId, data = {}) {
  const id = cekUserId(userId);
  const masukan = data ?? {};
  const nama = teksWajib(masukan.nama, 'Nama obat wajib diisi (maks 40 karakter).', 40);
  const dosis = teksOpsional(masukan.dosis, 40);
  const jadwal = jadwalObat(masukan.jadwal);
  const daftar = obatDb[id] ?? [];
  if (daftar.length >= OBAT_MAX) throw new Error(`Daftar obat penuh (maks ${OBAT_MAX}). Hapus yang tidak dipakai dulu.`);
  if (daftar.some((o) => o.nama.toLowerCase() === nama.toLowerCase())) {
    throw new Error(`Obat "${nama}" sudah terdaftar. Hapus dulu bila ingin ubah jadwalnya.`);
  }
  /** @type {ObatRec} */
  const rec = { nama, dosis, jadwal, diminum: {} };
  daftar.push(rec);
  obatDb[id] = daftar;
  simpanObat();
  return salin(rec);
}

/** Daftar obat pengguna beserta status diminum hari ini, per sesi WIB. @param {unknown} userId @param {number} [now] @returns {{ tanggal: string, sesi: Record<string, ObatSesi[]>, teks: string }} */
export function obatList(userId, now = Date.now()) {
  const id = cekUserId(userId);
  const tanggal = wibTanggal(now);
  /** @type {Record<string, ObatSesi[]>} */
  const sesi = {};
  for (const s of SESI_OBAT) sesi[s] = [];
  for (const o of obatDb[id] ?? []) {
    for (const s of o.jadwal) {
      sesi[s].push({ nama: o.nama, dosis: o.dosis, jadwal: [...o.jadwal], diminum: (o.diminum?.[tanggal] ?? []) });
    }
  }
  return { tanggal, sesi, teks: formatObatList(tanggal, sesi) };
}

/** @param {string} tanggal @param {Record<string, ObatSesi[]>} sesi @returns {string} */
function formatObatList(tanggal, sesi) {
  const total = Object.values(sesi).reduce((t, l) => t + l.length, 0);
  if (!total) return '💊 *Pengingat Obat Lansia*\n\nBelum ada obat terdaftar. Tambah dengan nama obat + jadwal (pagi/siang/sore/malam).';
  const label = { pagi: '🌅', siang: '☀️', sore: '🌇', malam: '🌙' };
  const baris = [];
  for (const s of SESI_OBAT) {
    if (!sesi[s].length) continue;
    baris.push(`*${label[s]} ${s[0].toUpperCase()}${s.slice(1)}*`);
    for (const o of sesi[s]) {
      const selesai = o.diminum.includes(s);
      baris.push(`◉ ${selesai ? '✅' : '⬜'} ${o.nama}${o.dosis ? ` — ${o.dosis}` : ''}`);
    }
  }
  return [
    `💊 *Pengingat Obat Lansia — ${tanggalIndo(tanggal)}*`, '',
    ...baris, '',
    DISCLAIMER_KELUARGA,
  ].join('\n');
}

/** Tandai satu obat sudah diminum pada sesi & hari WIB ini. @param {unknown} userId @param {unknown} nama @param {unknown} sesi @param {number} [now] @returns {{ obat: string, sesi: string, tanggal: string, teks: string }} */
export function obatMinum(userId, nama, sesi, now = Date.now()) {
  const id = cekUserId(userId);
  const s = String(sesi ?? '').trim().toLowerCase();
  if (!SESI_OBAT.includes(s)) throw new Error(`Sesi "${String(sesi ?? '')}" tidak dikenal. Pilihan: ${SESI_OBAT.join(', ')}.`);
  const tanggal = wibTanggal(now);
  const daftar = obatDb[id] ?? [];
  const target = daftar.find((o) => o.nama.toLowerCase() === String(nama ?? '').trim().toLowerCase());
  if (!target) throw new Error(`Obat "${String(nama ?? '')}" tidak ditemukan. Lihat daftar dengan .obatlansia list.`);
  if (!target.jadwal.includes(s)) throw new Error(`${target.nama} tidak dijadwalkan sesi ${s} (jadwal: ${target.jadwal.join(', ')}).`);
  const sudah = target.diminum[tanggal] ?? [];
  if (sudah.includes(s)) throw new Error(`${target.nama} sesi ${s} sudah ditandai diminum hari ini.`);
  target.diminum[tanggal] = [...sudah, s];
  simpanObat();
  return {
    obat: target.nama, sesi: s, tanggal,
    teks: `✅ *${target.nama}* sesi ${s} tercatat diminum (${tanggalIndo(tanggal)}).`,
  };
}

/** Hapus obat dari daftar pengguna. @param {unknown} userId @param {unknown} nama @returns {{ dihapus: ObatRec, sisa: number }} */
export function obatHapus(userId, nama) {
  const id = cekUserId(userId);
  const daftar = obatDb[id] ?? [];
  const target = daftar.find((o) => o.nama.toLowerCase() === String(nama ?? '').trim().toLowerCase());
  if (!target) throw new Error(`Obat "${String(nama ?? '')}" tidak ditemukan di daftar kamu.`);
  obatDb[id] = daftar.filter((o) => o !== target);
  simpanObat();
  return { dihapus: salin(target), sisa: (obatDb[id] ?? []).length };
}

// ── #563 pencegahan infeksi lansia ─────────────────────────────────────────

/** Panduan pencegahan infeksi pada lansia (edukasi umum gaya Kemenkes/WHO). @returns {{ bagian: Array<{ judul: string, poin: string[] }>, tandaInfeksi: string[], teks: string }} */
export function infeksiLansiaPanduan() {
  const bagian = [
    {
      judul: 'Cuci tangan (hand hygiene)',
      poin: [
        'Cuci tangan sabun + air mengalir 20 detik sebelum makan, setelah MCK, dan setelah keluar rumah.',
        'Tangga lansia sering menyentuh wajah/makanan — bantu cuci bila sudah lemah.',
        'Sediakan hand sanitizer di tas & dekat pintu untuk saat air tidak ada.',
      ],
    },
    {
      judul: 'Vaksinasi lansia',
      poin: [
        'Vaksin influenza tahunan membantu mencegah flu berat pada lansia.',
        'Vaksin pneumokokus melindungi dari pneumonia — biasanya direkomendasikan usia 60+.',
        'Booster tetanus & vaksin lain sesuai anjuran dokter; tanyakan jadwalnya saat kontrol.',
      ],
    },
    {
      judul: 'Perawatan luka harian',
      poin: [
        'Luka sekecil apa pun dibersihkan air bersih, ditutup plester/perban kering.',
        'Ganti balutan tiap hari; perhatikan kemerahan, nanah, atau bau.',
        'Lansia diabetes: cek kaki tiap hari, sepatu tidak sempit, luka kaki jangan ditunda.',
      ],
    },
    {
      judul: 'Gigi & mulut',
      poin: [
        'Sikat gigi 2x sehari; gigi palsu dilepas & disikat tiap malam.',
        'Luka sariawan >2 minggu atau mulut bau tidak membaik → periksa ke puskesmas.',
        'Mulut kering mengganggu makan; ajak minum air sedikit-sedikit sering.',
      ],
    },
    {
      judul: 'Kandung kemih & buang air',
      poin: [
        'Ajak minum cukup air, jangan menahan kencing; popok segera diganti.',
        'Pakaian dalam kering & berganti tiap hari; area kemaluan dijaga bersih-kering.',
        'Kateter (bila ada) dirawat sesuai arahan perawat — jangan dilepas sendiri.',
      ],
    },
  ];
  const tandaInfeksi = [
    'Demam atau badan terasa panas/menggigil.',
    'Luka kemerahan, bengkak, bernanah, atau terasa panas.',
    'Nafsu makan turun drastis + lemas tidak biasa.',
    'Buang air kecil nyeri, keruh, atau bau.',
    'Batuk/masuk angin lebih dari 3 hari atau sesak.',
  ];
  const teks = [
    '🛡️ *Pencegahan Infeksi Lansia*', '',
    ...bagian.flatMap((b) => [`${b.judul}`, ...b.poin.map((p) => `◉ ${p}`), '']).slice(0, -1),
    '⚠️ Tanda infeksi yang perlu waspada:',
    ...tandaInfeksi.map((p) => `◉ ${p}`), '',
    'Demam lansia kadang samar — bila lemas tidak biasa, tetap periksa ke puskesmas/dokter.', '',
    DISCLAIMER_KELUARGA,
  ].join('\n');
  return { bagian, tandaInfeksi, teks };
}

// ── #564 stimulasi anak usia dini ──────────────────────────────────────────

/** @type {Record<string, any>} */
const BANK_AUD = {
  '0-1': {
    label: '0-1 tahun',
    aspek: {
      motorikKasar: ['Tengkurap & belajar merangkap beberapa menit beberapa kali sehari.', 'Latihan duduk dengan ditopang lalu tanpa penopang.', 'Gerakkan lembut kaki & tangan bayi sambil ditemani lagu anak.'],
      motorikHalus: ['Berikan mainan aman untuk digenggam & dipindah tangan kiri-kanan.', 'Permainan mengetuk-ngetuk benda, memasukkan bola ke ember besar.', 'Biarkan jumput makanan kecil (biskuit) melatih jempol & telunjuk.'],
      bicaraBahasa: ['Ajak bicara & cerita sejak lahir walau belum bisa menjawab.', 'Tunjuk benda sambil sebut namanya berulang ("ini bola… bola").', 'Tanggapi cengengesan/babbling dengan mengulang kata sederhana.'],
      sosialEmosi: ['Respon tangisan cepat & hangat — rasa aman fondasi perkembangan.', 'Main cilukba, tepuk-tepuk, dan cium-cium kegemasan.', 'Perkenalkan bayi pada anggota keluarga dengan nama sapaannya.'],
    },
  },
  '1-2': {
    label: '1-2 tahun',
    aspek: {
      motorikKasar: ['Berjalan naik-turun tangga kecil dengan digandeng.', 'Menendang bola ringan & berjalan sambil menarik mainan dorong.', 'Jongkok bangkit berulang lewat permainan "ambil mainan".'],
      motorikHalus: ['Menyusun 2-4 balok kayu / piringan', 'Mencoret-coret krayon besar di kertas tebal.', 'Membalik halaman buku bergambar & memasukkan lubang bentuk.'],
      bicaraBahasa: ['Sebut nama bagian tubuh sambil menyentuh ("hidung di mana?").', 'Bacakan buku bergambar 10-15 menit tiap hari, minta tunjuk gambar.', 'Berlatih kata sederhana satu-dua suku kata (mama, bola, susu).'],
      sosialEmosi: ['Latihan bergantian: "Sekarang giliran adik, sekarang giliran mama."', 'Biasakan salam, cium tangan, dan terima kasih lewat contoh.', 'Beri pilihan sederhana: "Pakai baju biru atau kuning?"'],
    },
  },
  '2-3': {
    label: '2-3 tahun',
    aspek: {
      motorikKasar: ['Melompat dua kaki di tempat & lompat garis.', 'Naik sepeda roda tiga / dorong-dorongan.', 'Berjalan di garis lurus seperti gerbong kereta.'],
      motorikHalus: ['Meronce manik besar / lubang pasta.', 'Menggunting kertas dengan gunting plastik aman (ditemani).', 'Melipat kertas sederhana & membentuk adonan mainan.'],
      bicaraBahasa: ['Baca buku cerita & ajak menceritakan kembali satu-dua kalimat.', 'Latihan kalimat 3 kata: "Aku mau minum."', 'Tanya "kenapa" sederhana sehari-hari dan beri jawaban singkat.'],
      sosialEmosi: ['Main peran dokter-dokteran, masak-masakan, atau jualan.', 'Latihan tunggu antrean mainan berbagi bersama sepupu/tetangga.', 'Namai emosi: "Adik marah ya, habis mainannya diambil kakak."'],
    },
  },
  '3-4': {
    label: '3-4 tahun',
    aspek: {
      motorikKasar: ['Melompat satu kaki beberapa kali.', 'Menangkap bola besar dengan dua tangan.', 'Bersepeda roda kecil / sepeda balance.'],
      motorikHalus: ['Menggambar lingkaran, garis silang, orang kepala-kaki.', 'Meronce manik kecil, memasang kancing baju.', 'Menggunting garis lurus dengan pengawasan.'],
      bicaraBahasa: ['Bercerita kegiatan hari ini: "Tadi di rumah nenek apa yang kamu mainkan?"', 'Latihan berhitung sambil menghitung benda nyata (1-10).', 'Ajarkan nama lengkap, nama orang tua, dan alamat sederhana.'],
      sosialEmosi: ['Kenalkan aturan main bergiliran & menyelesaikan tugas kecil sendiri.', 'Main bersama anak lain di tempat bermain — sosialisasi awal.', 'Latihan menolong tugas ringan: menyimpan sepatu, membuang sampah.'],
    },
  },
  '4-5': {
    label: '4-5 tahun',
    aspek: {
      motorikKasar: ['Lompat jauh kecil & lompat tali sederhana.', 'Berdiri satu kaki 3-5 detik (latihan keseimbangan).', 'Jalan ujung jari & jalan tumit seperti permainan.'],
      motorikHalus: ['Mewarnai tanpa keluar garis besar & menulis huruf awal nama.', 'Menggunting bentuk lingkaran/persegi.', 'Melipat kertas bentuk kapal/topi sederhana.'],
      bicaraBahasa: ['Bacakan buku lama & minta ceritakan ulang awal-akhir.', 'Latihan memasangkan bunyi huruf (ba-ba, ma-mi) menuju membaca dini.', 'Perbanyak kosakata baru: nama hari, hewan, pekerjaan.'],
      sosialEmosi: ['Latihan meminta tolong dengan kalimat sopan & mengucap maaf.', 'Main kelompok kecil: aba-aba, estafet, kejar-kejaran beraturan.', 'Beri tanggung jawab kecil harian: merapikan tempat tidur sendiri.'],
    },
  },
};

/** Panduan stimulasi anak usia dini per kelompok usia (edukasi umum PMT). @param {unknown} usia '0-1'..'4-5' atau umur awal ('3', '3 tahun') @returns {{ usia: string, label: string, aspek: Record<string, string[]>, teks: string }} */
export function stimulasiAud(usia) {
  const langsung = String(usia ?? '').trim().toLowerCase().replace(/\s+/g, '');
  let target = BANK_AUD[langsung] ? langsung : null;
  if (!target) {
    const n = parseInt(langsung, 10);
    if (Number.isFinite(n)) {
      const kandidat = `${n}-${n + 1}`;
      if (BANK_AUD[kandidat]) target = kandidat;
    }
  }
  if (!target) {
    throw new Error(`Kelompok usia "${String(usia ?? '')}" tidak dikenal. Pilihan: ${Object.keys(BANK_AUD).join(', ')} (tahun).`);
  }
  const data = BANK_AUD[target];
  const judulAspek = {
    motorikKasar: 'Motorik kasar', motorikHalus: 'Motorik halus',
    bicaraBahasa: 'Bicara & bahasa', sosialEmosi: 'Sosial & emosi',
  };
  const teks = [
    `🧸 *Stimulasi Anak Usia Dini — ${data.label}*`, '',
    ...Object.entries(data.aspek).flatMap(([aspek, poin]) => [
      `*${judulAspek[aspek]}*`,
      ...poin.map((p) => `◉ ${p}`),
      '',
    ]).slice(0, -1),
    'Stimulasi terbaik adalah main bersama orang tua, bukan gawai; 30-60 menit layar maksimal (lihat .screentime).', '',
    '❗ Bila kemampuan anak terlihat jauh di bawah usianya, segera konsultasi ke Puskesmas untuk deteksi & intervensi dini (SDIDTK).', '',
    DISCLAIMER_KELUARGA,
  ].join('\n');
  return { usia: target, label: data.label, aspek: salin(data.aspek), teks };
}

// ── #565 jadwal imunisasi dewasa ───────────────────────────────────────────

/** @type {Record<string, any>} */
const BANK_IMUNDEWASA = [
  {
    nama: 'Tetanus Difteri (Td/Tdap)',
    kapan: 'Dewasa yang belum lengkap atau tidak ingat riwayatnya: 3 dosis; per 10 tahun satu dosis booster.',
    saran: 'Wajib dipikirkan ibu hamil (mencegah tetanus neonatorum) & pekerja rawan luka.',
  },
  {
    nama: 'Hepatitis B',
    kapan: 'Dewasa berisiko: pasangan/keluarga penderita, tenaga kesehatan, dialisis; skema 3 dosis.',
    saran: 'Cek dulu antibodi/titer bila ingin memastikan kebutuhan.',
  },
  {
    nama: 'Influenza (flu)',
    kapan: 'Setiap tahun, terutama lansia, ibu hamil, penyakit kronis (asma, jantung, diabetes).',
    saran: 'Diperbarui tiap tahun karena virusnya berubah (disuntik menjelang musim flu).',
  },
  {
    nama: 'HPV',
    kapan: 'Ideal remaja 9-14 tahun; dewasa sampai 26/45 tahun sesuai anjuran dokter, 2-3 dosis.',
    saran: 'Mencegah kanker leher rahim; tetap lakukan pemeriksaan IVA/Pap smear.',
  },
  {
    nama: 'MMR (campak-rubela-mumps)',
    kapan: 'Dewasa muda tanpa bukti imunisasi/riwayat infeksi; 1-2 dosis.',
    saran: 'Penting bagi calon ibu — hindari hamil 1 bulan setelah disuntik.',
  },
  {
    nama: 'Pneumokokus',
    kapan: 'Utamanya usia 60+ dan penderita penyakit kronis; jenis PCV/PPV sesuai saran dokter.',
    saran: 'Melindungi dari pneumonia & meningitis pneumokokal.',
  },
];

/** Tabel imunisasi dewasa Indonesia (edukasi umum; kebutuhan tiap orang beda). @returns {{ vaksin: Array<{ nama: string, kapan: string, saran: string }>, teks: string }} */
export function imunisasiDewasa() {
  const vaksin = salin(BANK_IMUNDEWASA);
  const teks = [
    '💉 *Imunisasi Dewasa*', '',
    ...vaksin.flatMap((v) => [`*${v.nama}*`, `◉ Kapan : ${v.kapan}`, `◉ Catatan : ${v.saran}`, '']).slice(0, -1),
    'Riwayat imunisasi tiap orang berbeda — konsultasikan ke puskesmas/RS atau dokter keluarga sebelum disuntik.', '',
    DISCLAIMER_KELUARGA,
  ].join('\n');
  return { vaksin, teks };
}

// ── #566 panduan gizi ibu hamil ────────────────────────────────────────────

/** @type {Record<string, any>} */
const BANK_GIZIHAMIL = {
  1: {
    label: 'Trimester 1 (0-13 minggu)',
    kalori: 'Belum perlu tambahan besar; cukup gizi seimbang biasa (+180 kkal menjelang akhir trimester bila perlu).',
    fokus: [
      'Asam folat 400 mikrogram/hari: bayam, brokoli, kacang-kacangan, hati (secukupnya), kuning telur.',
      'Atasi mual: porsi kecil sering, biskuit tawar sebelum bangun, hindari bau menyengat.',
      'Air cukup 8 gelas; batasi kopi/teh (menghambat serapan zat besi).',
    ],
    hindari: 'Alkohol, rokok, hati mentah/belum matang, keju susu tidak dipasteurisasi.',
  },
  2: {
    label: 'Trimester 2 (14-27 minggu)',
    kalori: 'Tambahan sekitar +340 kkal/hari — kira-kira satu piring nasi kecil + telur + susu.',
    fokus: [
      'Zat besi: daging sapi, hati ayam (matang), bayam, kacang merah + jeruk/mangga agar terserap.',
      'Kalsium 1.200 mg: susu, yogurt, keju, ikan teri, tahu, sayur hijau.',
      'DHA/omega-3: ikan laut kecil (kembung, sarden) 2-3x sehari seminggu, telur.',
      'Protein: telur, ayam, ikan, tempe, tahu tiap makan utama.',
    ],
    hindari: 'Ikan predator besar (hiu, tuna besar) karena merkuri; kopi >2 cangkir; jajanan mentah setengah matang.',
  },
  3: {
    label: 'Trimester 3 (28-40 minggu)',
    kalori: 'Tambahan sekitar +450 kkal/hari; pecah jadi 3 makan utama + 2-3 selingan.',
    fokus: [
      'Lanjut zat besi + kalsium; serat (sayur, buah, biji chia) untuk cegah sembelit.',
      'Karbohidrat kompleks: nasi merah, oat, kentang rebus agar gula darah stabil.',
      'Perbanyak minum & jaga kaki terangkat — kurangi bengkak kaki.',
    ],
    hindari: 'Minuman manis kemasan, gorengan berlebihan, makanan sangat asin (risiko preeklampsia).',
  },
};

/** Panduan gizi ibu hamil per trimester + zat penting & sumber makanan lokal. @param {unknown} [trimester] @returns {{ trimester: number, label: string, kalori: string, fokus: string[], hindari: string, zatPenting: Array<{ zat: string, manfaat: string, sumber: string }>, teks: string }} */
export function giziHamil(trimester) {
  const tr = trimester == null || trimester === '' ? 1 : cekRentang(trimester, 'Trimester', 1, 3, { bulat: true });
  const data = BANK_GIZIHAMIL[tr];
  const zatPenting = [
    { zat: 'Asam folat', manfaat: 'Mencegah cacat tabung saraf bayi', sumber: 'bayam, brokoli, kacang hijau, jeruk' },
    { zat: 'Zat besi', manfaat: 'Cegah anemia ibu & bayi', sumber: 'daging sapi, hati (matang), bayam, kacang merah' },
    { zat: 'Kalsium', manfaat: 'Pembentukan tulang bayi & kesehatan gigi ibu', sumber: 'susu, yogurt, keju, ikan teri, tahu' },
    { zat: 'DHA', manfaat: 'Perkembangan otak & mata bayi', sumber: 'ikan kembung, sarden, salmon, telur' },
  ];
  const teks = [
    `🤰 *Gizi Ibu Hamil — ${data.label}*`, '',
    `◉ Kalori : ${data.kalori}`, '',
    '*Fokus makan:*',
    ...data.fokus.map((f) => `◉ ${f}`), '',
    `*Hindari:* ${data.hindari}`, '',
    '*Zat penting:*',
    ...zatPenting.map((z) => `◉ ${z.zat} — ${z.manfaat} (${z.sumber})`), '',
    'Kebutuhan tiap ibu berbeda (BB, anemia, KB sebelumnya) — diskusikan porsi & pil tambahan dengan bidan/dokter saat kontrol ANC.', '',
    DISCLAIMER_KELUARGA,
  ].join('\n');
  return { trimester: tr, label: data.label, kalori: data.kalori, fokus: [...data.fokus], hindari: data.hindari, zatPenting, teks };
}

// ── #567 pengingat kontrol kehamilan (persisten) ───────────────────────────

const hamilStore = new JsonStore({ file: HAMIL_DB });
const hamilDb = hamilStore.load();
const simpanHamil = () => hamilStore.write(hamilDb);

/** @typedef {{ hpht: string, hpl: string, kontrol: string[] }} HamilRec */

/** Hitung HPL rumus Naegele dari HPHT (+7 hari, +9 bulan). @param {string} hpht @returns {string} */
function hplNaegele(hpht) {
  const d = new Date(`${hpht}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + 7);
  d.setUTCMonth(d.getUTCMonth() + 9);
  return d.toISOString().slice(0, 10);
}

/** Usia kehamilan (minggu+hari) dari HPHT ke suatu tanggal. @param {string} hpht @param {string} tanggal @returns {{ minggu: number, hari: number }} */
function usiaKehamilan(hpht, tanggal) {
  const total = Math.max(0, selisihHari(hpht, tanggal));
  return { minggu: Math.floor(total / 7), hari: total % 7 };
}

/** Mulai pelacak kehamilan: simpan HPHT, hitung HPL (Naegele) & usia kehamilan hari ini. Satu rekam per pengguna. @param {unknown} userId @param {unknown} hpht @param {number} [now] @returns {{ hpht: string, hpl: string, usiaKehamilan: { minggu: number, hari: number }, teks: string }} */
export function hamilMulai(userId, hpht, now = Date.now()) {
  const id = cekUserId(userId);
  const hphtIso = tanggalValidIso(hpht, 'Tanggal HPHT');
  const hariIni = wibTanggal(now);
  if (Date.parse(`${hphtIso}T00:00:00Z`) > Date.parse(`${hariIni}T00:00:00Z`)) {
    throw new Error('HPHT tidak boleh di masa depan.');
  }
  const hpl = hplNaegele(hphtIso);
  if (Date.parse(`${hariIni}T00:00:00Z`) > Date.parse(`${hpl}T00:00:00Z`)) {
    throw new Error('HPHT sudah lebih dari 9 bulan lewat (sudah melewati HPL). Mulai lagi dengan data baru setelah persalinan.');
  }
  /** @type {HamilRec} */
  const rec = { hpht: hphtIso, hpl, kontrol: [] };
  hamilDb[id] = rec;
  simpanHamil();
  const usia = usiaKehamilan(hphtIso, hariIni);
  return {
    hpht: hphtIso, hpl, usiaKehamilan: usia,
    teks: [
      '🤰 *Pelacak Kehamilan Dimulai*', '',
      `◉ HPHT : ${tanggalIndo(hphtIso)}`,
      `◉ HPL (Naegele) : ${tanggalIndo(hpl)}`,
      `◉ Usia kehamilan hari ini : ${usia.minggu} minggu ${usia.hari} hari`, '',
      'Jadwal kontrol ANC bisa dilihat dengan .anc jadwal.', '',
      DISCLAIMER_KELUARGA,
    ].join('\n'),
  };
}

/** Enam pemeriksaan ANC minimal (program Kemenkes) dengan kisi-kisi minggu. @type {Record<string, any>} */
const ANC_KEGIATAN = [
  { kode: 'K1', minggu: [10, 14], tujuan: 'Pemeriksaan pertama: Hb, golongan darah, BB-TB, imunisasi TT' },
  { kode: 'K2', minggu: [18, 24], tujuan: 'Pemantauan BB & tekanan darah, pemberian tablet tambah darah' },
  { kode: 'K3', minggu: [26, 30], tujuan: 'Pemeriksaan kehamilan kembar & letak janin, lanjut tablet tambah darah' },
  { kode: 'K4', minggu: [32, 34], tujuan: 'Pemantauan ketuban & gerak janin, persiapan persalinan' },
  { kode: 'K5', minggu: [36, 38], tujuan: 'Penilaian tanda persalinan & rencana persalinan' },
  { kode: 'K6', minggu: [39, 40], tujuan: 'Pemeriksaan menjelang HPL, kesiapan faskes rujukan' },
];

/** Status jadwal kontrol ANC berdasar HPHT tersimpan. @param {unknown} userId @param {number} [now] @returns {{ hpht: string, hpl: string, usiaKehamilan: { minggu: number, hari: number }, jadwal: Array<{ kode: string, kisaranMinggu: number[], tujuan: string, status: string }>, teks: string }} */
export function hamilJadwal(userId, now = Date.now()) {
  const id = cekUserId(userId);
  const rec = hamilDb[id];
  if (!rec) throw new Error('Belum ada data kehamilan. Mulai dulu dengan HPHT (contoh: .anc mulai 2026-01-01).');
  const hariIni = wibTanggal(now);
  const usia = usiaKehamilan(rec.hpht, hariIni);
  const jadwal = ANC_KEGIATAN.map((k) => {
    const terlaksana = rec.kontrol.includes(k.kode);
    const status = terlaksana ? '✅ terlaksana'
      : usia.minggu >= k.minggu[1] ? '🔴 terlewat, segera kontrol'
        : usia.minggu >= k.minggu[0] ? '🟡 saatnya sekarang' : '⬜ belum waktunya';
    return { kode: k.kode, kisaranMinggu: [...k.minggu], tujuan: k.tujuan, status };
  });
  const teks = [
    '🗓️ *Jadwal Kontrol Kehamilan (ANC)*', '',
    `◉ HPHT : ${tanggalIndo(rec.hpht)} — HPL : ${tanggalIndo(rec.hpl)}`,
    `◉ Usia kehamilan : ${usia.minggu} minggu ${usia.hari} hari`, '',
    ...jadwal.map((j) => `◉ ${j.kode} (${j.kisaranMinggu[0]}-${j.kisaranMinggu[1]} mgg) — ${j.status}`),
    '', 'Lewat jadwal satu bulan tanpa kontrol? Segera ke bidan/puskesmas/RS — bukan menunggu minggu depan.', '',
    DISCLAIMER_KELUARGA,
  ].join('\n');
  return { hpht: rec.hpht, hpl: rec.hpl, usiaKehamilan: usia, jadwal, teks };
}

/** Tandai kontrol ANC terlaksana (K1-K6). Tanpa argumen: tandai satu kontrol terdekat yang belum terlaksana. @param {unknown} userId @param {unknown} [tanggal] @returns {{ kode: string, jumlahKontrol: number, teks: string }} */
export function hamilKontrol(userId, tanggal) {
  const id = cekUserId(userId);
  const rec = hamilDb[id];
  if (!rec) throw new Error('Belum ada data kehamilan. Mulai dulu dengan HPHT.');
  const hariIni = wibTanggal();
  const usia = usiaKehamilan(rec.hpht, hariIni);
  let kode;
  if (tanggal != null && String(tanggal).trim() !== '') {
    kode = String(tanggal).trim().toUpperCase();
    if (!ANC_KEGIATAN.some((k) => k.kode === kode)) {
      throw new Error(`Kontrol "${String(tanggal)}" tidak dikenal. Pilihan: ${ANC_KEGIATAN.map((k) => k.kode).join(', ')}.`);
    }
  } else {
    const next = ANC_KEGIATAN.find((k) => !rec.kontrol.includes(k.kode));
    if (!next) throw new Error('K1-K6 sudah semua terlaksana. Alhamdulillah — lanjut persiapan persalinan (.persalinan).');
    kode = next.kode;
  }
  if (!rec.kontrol.includes(kode)) rec.kontrol.push(kode);
  simpanHamil();
  return {
    kode, jumlahKontrol: rec.kontrol.length,
    teks: `✅ Kontrol *${kode}* tercatat terlaksana (${rec.kontrol.length}/6). Jaga asupan gizi & lanjutkan kontrol rutin.`,
  };
}

/** Hapus seluruh data kehamilan pengguna. @param {unknown} userId @returns {{ dihapus: HamilRec }} */
export function hamilHapus(userId) {
  const id = cekUserId(userId);
  if (!hamilDb[id]) throw new Error('Tidak ada data kehamilan untuk dihapus.');
  const dihapus = salin(hamilDb[id]);
  delete hamilDb[id];
  simpanHamil();
  return { dihapus };
}

// ── #568 persiapan persalinan ──────────────────────────────────────────────

/** Panduan persiapan persalinan: tas bersalin, tanda mulai, faskes & kendaraan siaga. @param {unknown} [trimester] @returns {{ tas: string[], tanda: string[], siaga: string[], teks: string }} */
export function persalinanSiap(trimester) {
  const tr = trimester == null || trimester === '' ? 3 : cekRentang(trimester, 'Trimester', 1, 3, { bulat: true });
  const tas = [
    'KTP & BPJS/ kartu identitas, buku KIA (Kartu Ibu dan Anak) + hasil lab.',
    'Pakaian dalam 3-5 pasang & pembalut nifas / celana dalam bersalin.',
    'Baju longgar lengan panjang + kaos kaki + jaket tipis (ruang bersalin dingin).',
    'Perlengkapan bayi: baju baru lahir, popok, handuk, sarung tangan & kaki bayi.',
    'Toiletries (sabun, sikat gigi, sisir, handuk), minuman, dan camilan sehat.',
    'Uang tunai cadangan + charger HP + alat tulis untuk mencatat penyuluhan.',
  ];
  const tanda = [
    'Kontraksi makin teratur (5 menit sekali) & makin kuat, tidak hilang saat rebahan.',
    'Ketuban pecah: air keluar dari kemaluan, bisa banyak atau menetes — jangan berjalan jauh, langsung faskes.',
    'Keluarnya lendir darah (bloody show) dari jalan lahir.',
    'Tanda darurat: pendaran hebat, sakit kepala hebat, penglihatan buram, janin jarang bergerak → langsung IGD.',
  ];
  const siaga = [
    'Pilih faskes + faskes rujukan: tulis alamat, nomor, dan jalannya di buku KIA.',
    'Kendaraan siaga 24 jam: keluarga, tetangga, atau nomor ambulans/pemda ditempel di kulkas.',
    'Pendamping persalinan (suami/keluarga) dipastikan bisa dihubungi kapan pun.',
    'Donor darah cadangan & tabungan bersalin disiapkan sejak minggu 32-34.',
    'Tulis rencana persalinan (pendamping, metode, doa/ibadah) dan bawa saat kontrol.',
  ];
  const teks = [
    `🤱 *Persiapan Persalinan (Trimester ${tr})*`, '',
    '*Tas bersalin:*',
    ...tas.map((t) => `◉ ${t}`), '',
    '*Tanda persalinan mulai:*',
    ...tanda.map((t) => `◉ ${t}`), '',
    '*Siaga & siap:*',
    ...siaga.map((t) => `◉ ${t}`), '',
    'Rencana persalinan dibicarakan dengan bidan/dokter saat kontrol — termasuk tanda bahaya & rujukan.', '',
    DISCLAIMER_KELUARGA,
  ].join('\n');
  return { tas, tanda, siaga, teks };
}

// ── #569 log pertumbuhan anak (persisten) ──────────────────────────────────

const tumbuhStore = new JsonStore({ file: TUMBUH_DB });
const tumbuhDb = tumbuhStore.load();
const simpanTumbuh = () => tumbuhStore.write(tumbuhDb);

/** @typedef {{ id: number, usiaBulan: number, tinggiCm: number, beratKg: number, tanggal: string, t: number }} TumbuhEntri */
/** @typedef {{ nama: string, entri: TumbuhEntri[] }} TumbuhAnak */

/** Median WHO ringkas (bb kg / tb cm) pada usia kunci; sisanya interpolasi linear. */
/** @type {Record<string, any>} */
const WHO_MEDIAN = {
  bulan: [0, 3, 6, 9, 12, 18, 24, 36, 48, 60],
  bb: {
    l: [3.3, 6.4, 7.9, 8.9, 9.6, 10.9, 12.2, 14.3, 16.3, 18.3],
    p: [3.2, 5.8, 7.3, 8.2, 8.9, 10.2, 11.5, 13.9, 16.1, 18.2],
  },
  tb: {
    l: [49.9, 61.4, 67.6, 72.0, 75.7, 82.3, 87.1, 96.1, 103.3, 110.0],
    p: [49.1, 59.8, 65.7, 70.1, 74.0, 80.7, 86.4, 95.1, 102.7, 109.4],
  },
};

/** Interpolasi linear median WHO untuk usia bulan apa pun (0-60). @param {'bb'|'tb'} jenis @param {unknown} jenisKelamin 'l'|'p' @param {number} usiaBulan @returns {number} */
function medianWho(jenis, jenisKelamin, usiaBulan) {
  const bulan = WHO_MEDIAN.bulan;
  const seri = WHO_MEDIAN[jenis][jenisKelamin === 'p' ? 'p' : 'l'];
  const u = Math.min(Math.max(usiaBulan, 0), 60);
  for (let i = 1; i < bulan.length; i++) {
    if (u <= bulan[i]) {
      const rasio = (u - bulan[i - 1]) / (bulan[i] - bulan[i - 1]);
      return seri[i - 1] + rasio * (seri[i] - seri[i - 1]);
    }
  }
  return seri[seri.length - 1];
}

/** Median rata-rata anak laki & perempuan — untuk banding kasar tanpa data gender. @param {'bb'|'tb'} jenis @param {number} usiaBulan @returns {number} */
function medianWhoRata(jenis, usiaBulan) {
  return Math.round(((medianWho(jenis, 'l', usiaBulan) + medianWho(jenis, 'p', usiaBulan)) / 2) * 10) / 10;
}

/** Banding kasar nilai vs median WHO. @param {number} nilai @param {number} median @param {number} rentang @returns {string} */
function bandingWho(nilai, median, rentang) {
  const rasio = nilai / median;
  if (rasio < 1 - rentang) return `di bawah median WHO (${angka(median)}) — perlu perhatian gizi`;
  if (rasio > 1 + rentang) return `di atas median WHO (${angka(median)})`;
  return `di sekitar median WHO (${angka(median)})`;
}

/** Catat pertumbuhan anak (maks 60 entri per anak, id otomatis per anak). @param {unknown} userId @param {{ namaAnak?: unknown, usiaBulan?: unknown, tinggiCm?: unknown, beratKg?: unknown, tanggal?: unknown }} data @param {{ now?: number }} [opts] @returns {TumbuhEntri} */
export function tumbuhLog(userId, data = {}, { now = Date.now() } = {}) {
  const id = cekUserId(userId);
  const masukan = data ?? {};
  const namaAnak = teksWajib(masukan.namaAnak, 'Nama anak wajib diisi (maks 30 karakter).', 30);
  const usiaBulan = cekRentang(masukan.usiaBulan, 'Usia (bulan)', 0, 60, { bulat: true });
  const tinggiCm = cekRentang(masukan.tinggiCm, 'Tinggi (cm)', 30, 140);
  const beratKg = cekRentang(masukan.beratKg, 'Berat (kg)', 1, 40);
  if (!Array.isArray(tumbuhDb[id])) tumbuhDb[id] = [];
  let anak = tumbuhDb[id].find((a) => a.nama.toLowerCase() === namaAnak.toLowerCase());
  if (!anak) {
    /** @type {TumbuhAnak} */
    anak = { nama: namaAnak, entri: [] };
    tumbuhDb[id].push(anak);
  }
  if (anak.entri.length >= TUMBUH_MAX) {
    throw new Error(`Log ${anak.nama} penuh (maks ${TUMBUH_MAX} entri). Hapus entri lama dulu.`);
  }
  /** @type {TumbuhEntri} */
  const entri = {
    id: anak.entri.reduce((m, e) => Math.max(m, Number(e.id)), 0) + 1,
    usiaBulan, tinggiCm, beratKg,
    tanggal: masukan.tanggal == null ? wibTanggal(now) : tanggalValidIso(masukan.tanggal, 'Tanggal pengukuran'),
    t: Number(now),
  };
  anak.entri.push(entri);
  simpanTumbuh();
  return salin(entri);
}

/** Status pertumbuhan anak: entri terakhir, selisih dari pengukuran sebelumnya, dan banding kasar median WHO. @param {unknown} userId @param {unknown} namaAnak @returns {{ nama: string, terakhir: TumbuhEntri, sebelumnya: TumbuhEntri|null, selisih: { tinggiCm: number, beratKg: number } | null, banding: { berat: string, tinggi: string }, teks: string }} */
export function tumbuhStatus(userId, namaAnak) {
  const id = cekUserId(userId);
  const anak = (tumbuhDb[id] ?? []).find((a) => a.nama.toLowerCase() === String(namaAnak ?? '').trim().toLowerCase());
  if (!anak) throw new Error(`Data pertumbuhan "${String(namaAnak ?? '')}" belum ada. Catat dulu dengan .tumbuh <nama> <usiaBulan> <tinggiCm> <beratKg>.`);
  const terakhir = anak.entri[anak.entri.length - 1];
  const sebelumnya = anak.entri.length > 1 ? anak.entri[anak.entri.length - 2] : null;
  const selisih = sebelumnya ? {
    tinggiCm: Math.round((terakhir.tinggiCm - sebelumnya.tinggiCm) * 10) / 10,
    beratKg: Math.round((terakhir.beratKg - sebelumnya.beratKg) * 100) / 100,
  } : null;
  const banding = {
    berat: bandingWho(terakhir.beratKg, medianWhoRata('bb', terakhir.usiaBulan), 0.2),
    tinggi: bandingWho(terakhir.tinggiCm, medianWhoRata('tb', terakhir.usiaBulan), 0.1),
  };
  const teks = [
    `📈 *Pertumbuhan ${anak.nama}*`, '',
    `◉ Terakhir : usia ${terakhir.usiaBulan} bulan — ${angka(terakhir.beratKg)} kg, ${angka(terakhir.tinggiCm)} cm (${tanggalIndo(terakhir.tanggal)})`,
    ...(selisih ? [`◉ Selisih dari pengukuran sebelumnya : ${angka(selisih.beratKg, 2)} kg, ${angka(selisih.tinggiCm)} cm`] : []),
    `◉ Berat : ${banding.berat}`,
    `◉ Tinggi : ${banding.tinggi}`, '',
    'Timbang & ukur rutin tiap bulan di posyandu; catat di KMS agar tren terlihat.', '',
    DISCLAIMER_TUMBUH,
  ].join('\n');
  return { nama: anak.nama, terakhir: salin(terakhir), sebelumnya: sebelumnya ? salin(sebelumnya) : null, selisih, banding, teks };
}

/** Hapus data pertumbuhan: satu entri (beri id entri) atau seluruh data anak (tanpa id). @param {unknown} userId @param {unknown} namaAnak @param {unknown} [index] @returns {{ dihapus: TumbuhEntri|TumbuhAnak, sisa: number }} */
export function tumbuhHapus(userId, namaAnak, index) {
  const id = cekUserId(userId);
  const daftar = tumbuhDb[id] ?? [];
  const posisi = daftar.findIndex((a) => a.nama.toLowerCase() === String(namaAnak ?? '').trim().toLowerCase());
  if (posisi < 0) throw new Error(`Data pertumbuhan "${String(namaAnak ?? '')}" tidak ditemukan.`);
  const anak = daftar[posisi];
  if (index == null || String(index).trim() === '') {
    daftar.splice(posisi, 1);
    if (!daftar.length) delete tumbuhDb[id];
    else tumbuhDb[id] = daftar;
    simpanTumbuh();
    return { dihapus: salin(anak), sisa: daftar.length };
  }
  const idx = anak.entri.findIndex((e) => Number(e.id) === Number(index));
  if (idx < 0) throw new Error(`Entri #${String(index)} tidak ditemukan di log ${anak.nama}.`);
  const [dihapus] = anak.entri.splice(idx, 1);
  if (!anak.entri.length) daftar.splice(posisi, 1);
  if (!daftar.length) delete tumbuhDb[id];
  else tumbuhDb[id] = daftar;
  simpanTumbuh();
  return { dihapus: salin(dihapus), sisa: anak.entri.length };
}

// ── #570 pubertas & kesehatan remaja ───────────────────────────────────────

/** @type {Record<string, any>} */
const BANK_PUBERTAS = {
  putra: {
    label: 'Pubertas Putra',
    fisik: [
      'Testis membesar & kulit kantong menggelap — tanda paling awal pubertas.',
      'Akar bulu tumbuh: kemaluan, ketiak, lalu kumis/jenggot bertahap.',
      'Tinggi badan melesat, bahu melebar, otot bertambah; suara membesar (berubah serak lalu berat).',
      'Kulit lebih berminyak, jerawat mungkin muncul — cuci muka 2x sehari, jangan dipencet.',
      'Mimpi basah itu normal — bukan penyakit, cukup mandi & ganti pakaian.',
    ],
    emosi: [
      'Mood cepat berubah karena hormon; wajar merasa mudah tersinggung.',
      'Butuh privasi lebih & mulai ingin dianggap besar — tetap jaga aturan rumah.',
      'Rasa ingin mencoba hal baru kuat; kembangkan lewat olahraga, organisasi, hobi positif.',
    ],
    kebersihan: [
      'Mandi 2x sehari + deodoran; keringat remaja lebih kuat baunya.',
      'Potong kuku, cuci wajah rutin, ganti pakaian dalam tiap hari.',
      'Cukur rambut/kumis dengan alat bersih; alat cukur pribadi, tidak dipinjamkan.',
    ],
  },
  putri: {
    label: 'Pubertas Putri',
    fisik: [
      'Payudara mulai tumbuh (kuncup) — tanda paling awal; gunakan bh yang nyaman.',
      'Menstruasi pertama (menarche) biasanya usia 10-15 tahun — siklus awal masih tidak teratur.',
      'Panggul melebar, tinggi melesat; akar bulu tumbuh di kemaluan & ketiak.',
      'Lendir/keputusan bening sedikit itu normal; ganti pakaian dalam 2x sehari.',
      'Keputusan bau, gatal, warna aneh → periksa ke puskesmas, jangan disemprot obat sembarangan.',
    ],
    emosi: [
      'Hormon membuat suasana hati naik-turun; wajar, bukan kepribadian buruk.',
      'PMS: perut sakit, lelah, sensitif — bantu dengan tidur cukup, hangatkan perut, gerak ringan.',
      'Nyeri hebat saat haid yang tidak tertahankan bukan "biasa" — ceritakan ke ibu/dokter.',
    ],
    kebersihan: [
      'Mandi 2x sehari; saat haid ganti pembalut tiap 4-6 jam walaupun sedikit.',
      'Cuci area kemaluan dengan air mengalir, dari depan ke belakang; tidak perlu sabun berpewangi.',
      'Catat siklus haid di kalender/aplikasi — mengetahui pola sendiri bagian dari menjaga kesehatan.',
    ],
  },
};

/** Panduan pubertas & kesehatan remaja (edukasi sopan, bukan konten eksplisit). @param {unknown} jenis @returns {{ jenis: string, label: string, fisik: string[], emosi: string[], kebersihan: string[], teks: string }} */
export function pubertasPanduan(jenis) {
  const kunci = norm(jenis);
  const terpetakan = kunci === 'l' || kunci === 'laki' || kunci === 'cowok' || kunci === 'lelaki' ? 'putra'
    : kunci === 'p' || kunci === 'cewek' || kunci === 'perempuan' ? 'putri' : kunci;
  if (!BANK_PUBERTAS[terpetakan]) {
    throw new Error(`Jenis pubertas "${String(jenis ?? '')}" tidak dikenal. Pilihan: putra, putri.`);
  }
  const data = BANK_PUBERTAS[terpetakan];
  const teks = [
    `🌱 *${data.label}*`, '',
    '*Perubahan fisik:*',
    ...data.fisik.map((p) => `◉ ${p}`), '',
    '*Perubahan emosi:*',
    ...data.emosi.map((p) => `◉ ${p}`), '',
    '*Kebersihan & tidur:*',
    ...data.kebersihan.map((p) => `◉ ${p}`),
    '◉ Tidur 8-10 jam; batasi layar sebelum tidur (lihat .screentime).', '',
    'Ragu atau cemas dengan perubahan tubuhmu? Bicara ke orang tua, guru, atau dokter — bukan ditahan sendiri.', '',
    DISCLAIMER_KELUARGA,
  ].join('\n');
  return { jenis: terpetakan, label: data.label, fisik: [...data.fisik], emosi: [...data.emosi], kebersihan: [...data.kebersihan], teks };
}

// ── #571 pengingat screen time anak (persisten) ────────────────────────────

const screenStore = new JsonStore({ file: SCREEN_DB });
const screenDb = screenStore.load();
const simpanScreen = () => screenStore.write(screenDb);

/** @typedef {{ usiaAnak: number, batasMenit: number, log: Record<string, number> }} ScreenRec */

/** Rekomendasi screen time WHO ringkas per usia. @param {number} usiaAnak @returns {string} */
function rekomendasiScreen(usiaAnak) {
  if (usiaAnak < 2) return 'WHO: anak <2 tahun tidak dianjurkan menyentuh layar sama sekali (0 menit).';
  if (usiaAnak <= 4) return 'WHO: usia 2-4 tahun maksimal 1 jam (60 menit) per hari, seminimal mungkin & didampingi.';
  return 'WHO: usia 5+ tidak ada angka pasti — tetapkan batas konsisten & utamakan tidur, gerak, dan membaca.';
}

/** Simpan konfigurasi screen time anak pengguna. @param {unknown} userId @param {{ usiaAnak?: unknown, batasMenit?: unknown }} data @returns {ScreenRec} */
export function screenSet(userId, data = {}) {
  const id = cekUserId(userId);
  const masukan = data ?? {};
  const usiaAnak = cekRentang(masukan.usiaAnak, 'Usia anak (tahun)', 0, 17, { bulat: true });
  const batasMenit = cekRentang(masukan.batasMenit, 'Batas layar (menit)', 0, 1440, { bulat: true });
  /** @type {ScreenRec} */
  const rec = { usiaAnak, batasMenit, log: {} };
  screenDb[id] = rec;
  simpanScreen();
  return salin(rec);
}

/** Catat pemakaian layar hari ini (menit ditambahkan ke total hari WIB ini). @param {unknown} userId @param {unknown} menit @param {number} [now] @returns {{ tanggal: string, tambah: number, total: number, batas: number, sisa: number, teks: string }} */
export function screenLog(userId, menit, now = Date.now()) {
  const id = cekUserId(userId);
  const rec = screenDb[id];
  if (!rec) throw new Error('Batas layar belum diatur. Atur dulu: .screentime set <usiaAnak> <batasMenit>.');
  const tambah = cekRentang(menit, 'Menit layar', 1, 1440, { bulat: true });
  const tanggal = wibTanggal(now);
  rec.log[tanggal] = (rec.log[tanggal] ?? 0) + tambah;
  const total = rec.log[tanggal];
  simpanScreen();
  const sisa = Math.max(0, rec.batasMenit - total);
  return {
    tanggal, tambah, total, batas: rec.batasMenit, sisa,
    teks: sisa > 0
      ? `📱 Layar hari ini ${total}/${rec.batasMenit} menit — sisa ${sisa} menit.`
      : `📱 Jatah layar hari ini habis (${total}/${rec.batasMenit} menit). Ajak anak main di luar atau membaca.`,
  };
}

/** Status jatah layar hari ini + rekomendasi WHO sesuai usia anak. @param {unknown} userId @param {number} [now] @returns {{ usiaAnak: number, batas: number, total: number, sisa: number, rekomendasi: string, teks: string }} */
export function screenStatus(userId, now = Date.now()) {
  const id = cekUserId(userId);
  const rec = screenDb[id];
  if (!rec) throw new Error('Batas layar belum diatur. Atur dulu: .screentime set <usiaAnak> <batasMenit>.');
  const tanggal = wibTanggal(now);
  const total = rec.log[tanggal] ?? 0;
  const sisa = Math.max(0, rec.batasMenit - total);
  const rekomendasi = rekomendasiScreen(rec.usiaAnak);
  const teks = [
    '📱 *Screen Time Anak*', '',
    `◉ Usia anak : ${rec.usiaAnak} tahun`,
    `◉ Hari ini : ${total} / ${rec.batasMenit} menit (sisa ${sisa} menit)`,
    `◉ Rekomendasi : ${rekomendasi}`, '',
    'Layar bukan pengganti main bersama: baca buku, ajak gerak, dan tidak ada layar 1 jam sebelum tidur.', '',
    DISCLAIMER_KELUARGA,
  ].join('\n');
  return { usiaAnak: rec.usiaAnak, batas: rec.batasMenit, total, sisa, rekomendasi, teks };
}

/** Hapus konfigurasi & log screen time pengguna. @param {unknown} userId @returns {{ dihapus: ScreenRec }} */
export function screenHapus(userId) {
  const id = cekUserId(userId);
  if (!screenDb[id]) throw new Error('Tidak ada pengaturan layar untuk dihapus.');
  const dihapus = salin(screenDb[id]);
  delete screenDb[id];
  simpanScreen();
  return { dihapus };
}

// ── #572 P3K tersedak ──────────────────────────────────────────────────────

/** @type {Record<string, any>} */
const BANK_TERSEDAK = {
  balita: {
    label: 'Balita (<1-1 tahun / belum bisa berdiri tegak)',
    langkah: [
      'Tenangkan diri & minta orang lain menyiapkan bantuan/ke IGD — jangan tinggalkan bayi sendirian.',
      'Duduk atau berdiri, letakkan bayi tengkurap di lengan: kepala lebih rendah dari dada, rahang ditopang tangan.',
      '5 tepukan kuat dengan tumit tangan di antara tulang belikat (punggung atas).',
      'Balikkan bayi (telentang, kepala tetap rendah) lalu 5 tekanan dada di tengah dada, kedalaman sekitar 2-3 cm, lambat & pasti.',
      'Cek mulai; benda yang terlihat & mudah diambil boleh dikeluarkan — yang tersembunyi JANGAN dipungut buta (bisa terdorong masuk).',
      'Ulangi pola 5 tepukan + 5 tekanan sampai benda keluar atau bayi batuk/menangis (tanda jalan napas terbuka).',
    ],
  },
  anak: {
    label: 'Anak (sudah bisa berdiri/umur lebih besar)',
    langkah: [
      'Tanya: "Tersedak? Batuk!" — bila masih bisa batuk/bicara, biarkan dia batuk kuat, jangan dipukul punggung sembarangan.',
      'Bila tidak bisa batuk/bicara/napas (tangan ke leher, bibir kebiruan): mulai Heimlich ringan.',
      'Berdiri di belakang anak, satu kaki di antara kakinya; tangan mengepal di atas pusar, di bawah tulang dada.',
      'Tekan ke dalam & ke atas dengan cepat, ringan-berkembang sesuai ukuran anak — 5 kali.',
      'Selang-seling 5 tepukan punggung di antara tulang belikat + 5 tekanan Heimlich sampai benda keluar atau anak pingsan.',
      'Anak pingsan: mulai RJP (resusitasi jantung paru) & minta orang lain memanggil bantuan.',
    ],
  },
};

/** P3K tersedak untuk balita & anak (edukasi first aid ringan). @param {unknown} usia @returns {{ usia: string, label: string, langkah: string[], tandaBahaya: string[], teks: string }} */
export function tersedakP3k(usia) {
  const kunci = norm(usia);
  const terpetakan = kunci === 'bayi' ? 'balita' : kunci;
  if (!BANK_TERSEDAK[terpetakan]) {
    throw new Error(`Kategori usia "${String(usia ?? '')}" tidak dikenal. Pilihan: balita, anak.`);
  }
  const data = BANK_TERSEDAK[terpetakan];
  const tandaBahaya = [
    'Tidak bisa batuk, bicara, atau menangis; napas bunyi aneh.',
    'Bibir & wajah kebiruan, lemas, atau pingsan.',
    'Benda runcing/kimia tertelan, atau anak tetap sesak napas setelah benda keluar.',
  ];
  const teks = [
    `🫁 *P3K Tersedak — ${data.label}*`, '',
    ...data.langkah.map((p, i) => `◉ ${i + 1}. ${p}`), '',
    '⚠️ TANDA BAHAYA — SEGERA IGD / HUBUNGI 119 (gawat darurat nasional):',
    ...tandaBahaya.map((p) => `◉ ${p}`), '',
    'Bila langkah berhasil pun, tetap bawa ke IGD bila tidak membaik atau anak jadi lemas.', '',
    DISCLAIMER_P3K,
  ].join('\n');
  return { usia: terpetakan, label: data.label, langkah: [...data.langkah], tandaBahaya, teks };
}

// ── #573 checklist persiapan sekolah anak ──────────────────────────────────

/** @type {Record<string, any>} */
const BANK_SEKOLAH = {
  tk: {
    label: 'TK', estimasi: 350_000,
    alatTulis: ['Krayon 24 warna & pensil warna', 'Perekat (lem/perekat stick), gunting plastik aman', 'Buku gambar & buku tulis halus 5-6 buah', 'Tas kecil berat ringan + botol minum'],
    seragam: ['Seragam harian & olahraga 2 set', 'Sepatu putih + sandal dalam', 'Peci/kerudung bila dianjurkan madrasah'],
    bekal: ['Bekal makanan setengah porsi & buah potong', 'Botol minum isi air putih (bukan manis)', 'Handuk kecil/kain lap'],
    dokumen: ['Fotokopi akta kelahiran & kartu keluarga', 'Foto 3x4 beberapa lembar', 'Surat keterangan sehat/bukti imunisasi'],
  },
  sd: {
    label: 'SD', estimasi: 650_000,
    alatTulis: ['Pensil 2B, penghapus, penggaris 30 cm', 'Pulpen hitam-biru-merah, pensil warna', 'Buku tulis & buku pelajaran sesuai arahan guru', 'Kotak pensil, tas rantai kuat'],
    seragam: ['Seragam putih-merah 2-3 set (beli sedikit besar)', 'Seragam olahraga & pramuka', 'Sepatu putih + sepatu olahraga'],
    bekal: ['Lunch box & sendok/garpu kecil', 'Botol minum 600 ml', 'Tisu & handuk kecil'],
    dokumen: ['Fotokopi akta kelahiran, KK, kartu imunisasi', 'Foto 3x4 terbaru', 'Ijazah TK bila diminta / surat pindah'],
  },
  smp: {
    label: 'SMP', estimasi: 1_100_000,
    alatTulis: ['Pulpen & pensil mekanik, spidol papan', 'Buku pelajaran & buku tulis 20+ buah', 'Jangka, penggaris segitiga, kalkulator sederhana', 'Tas punggung kokoh'],
    seragam: ['Seragam putih-biru 2-3 set', 'OSIS/pramuka/pelajaran sesuai sekolah', 'Sepatu hitam-putih + olahraga'],
    bekal: ['Lunch box & botol minum besar', 'Tisu, handuk, sabun kecil', 'Payung/jas hujan lipat'],
    dokumen: ['Ijazah SD & SKHUN (fotokopi legalisir)', 'Akta kelahiran, KK, foto 3x4', 'Surat keterangan lulus/pindah bila perlu'],
  },
  sma: {
    label: 'SMA', estimasi: 1_500_000,
    alatTulis: ['Buku catatan per map pelajaran & binder', 'Pulpen, pensil mekanik, penghapus, stabilo', 'Kalkulator saintifik (jurusan MIPA)', 'Laptop/tablet bila sekolah menganjurkan'],
    seragam: ['Seragam putih-abu 2-3 set', 'Jaket sekolah/ekstrakurikuler', 'Sepatu hitam & olahraga'],
    bekal: ['Botol minum & lunch box', 'Payung/jas hujan', 'Dompet kecil + kartu pelajar'],
    dokumen: ['Ijazah SMP/SKHUN legalisir', 'Akta kelahiran, KK, foto 3x4', 'Surat pernyataan & rapor semester terakhir'],
  },
};

/** Checklist persiapan sekolah + estimasi biaya rupiah per jenjang. @param {{ jenjang?: unknown, kelas?: unknown }} [p] @returns {{ jenjang: string, label: string, kelas: string, estimasi: string, alatTulis: string[], seragam: string[], bekal: string[], dokumen: string[], teks: string }} */
export function sekolahSiapChecklist(p = {}) {
  const masukan = p ?? {};
  const kunci = norm(masukan.jenjang);
  if (!BANK_SEKOLAH[kunci]) {
    throw new Error(`Jenjang "${String(masukan.jenjang ?? '')}" tidak dikenal. Pilihan: ${Object.keys(BANK_SEKOLAH).join(', ')}.`);
  }
  const data = BANK_SEKOLAH[kunci];
  const kelas = teksOpsional(masukan.kelas, 20);
  const teks = [
    `🎒 *Checklist Persiapan Sekolah — ${data.label}${kelas ? ` ${kelas}` : ''}*`, '',
    `Estimasi biaya awal : ${rupiah(data.estimasi)} (bervariasi kota & sekolah)`, '',
    '*Alat tulis:*', ...data.alatTulis.map((x) => `◉ ${x}`), '',
    '*Seragam & alas kaki:*', ...data.seragam.map((x) => `◉ ${x}`), '',
    '*Bekal & perlengkapan harian:*', ...data.bekal.map((x) => `◉ ${x}`), '',
    '*Dokumen:*', ...data.dokumen.map((x) => `◉ ${x}`), '',
    'Diskusikan daftar ini dengan anak agar ia ikut merapikan sendiri — melatih tanggung jawab.', '',
    '_Estimasi biaya edukasi umum 2025, bukan harga resmi; cek daftar sekolah._',
  ].join('\n');
  return { jenjang: kunci, label: data.label, kelas, estimasi: rupiah(data.estimasi), alatTulis: [...data.alatTulis], seragam: [...data.seragam], bekal: [...data.bekal], dokumen: [...data.dokumen], teks };
}

// ── #574 pemulihan pasca melahirkan (nifas) ────────────────────────────────

/** @type {Record<string, any>} */
const BANK_NIFAS = {
  1: {
    label: 'Minggu 1',
    luka: 'Luka jahitan (persalinan normal/sesar) dibersihkan air bersih & dikeringkan; sesar jaga balutan kering.',
    pendaran: 'Pendaran lohia merah terang, cukup banyak, berubah lebih sedikit tiap hari — ganti pembalut tiap 3-4 jam.',
    nutrisi: 'Nutrisi: nasi, ikan/ayam kuah, sayur bening, telur, buah; minum banyak saat menyusui. Hindari jamu tanpa arahan bidan.',
    aktivitas: 'Aktivitas: banyak istirahat, mulai jalan pelan di dalam rumah; jangan angkat beban berat dulu.',
  },
  2: {
    label: 'Minggu 2',
    luka: 'Jahitan mulai menyembuh; mandi biasa boleh, keringkan jahitan setelahnya. Sesar: jaga bekas operasi tetap kering.',
    pendaran: 'Lohia berwarna merah gelap/kecoklatan dan makin sedikit.',
    nutrisi: 'Nutrisi: lanjut makan bergizi 3x + selingan; perbanyak protein & sayur hijau.',
    aktivitas: 'Aktivitas: perbanyak gerak ringan, ajak bayi jalan pagi; mulai senam nifas ringan bila bidan mengizinkan.',
  },
  3: {
    label: 'Minggu 3',
    luka: 'Jahitan normal umumnya kuat; sesar masih terasa kencang — hindari menekuk perut dalam-dalam.',
    pendaran: 'Lohia kekuningan/putih sedikit; bila kembali merah banyak setelah aktivitas berat, kurangi aktivitas.',
    nutrisi: 'Nutrisi: penuhi kebutuhan ASI (makan cukup + minum 3 L); kalsium & zat besi tetap penting.',
    aktivitas: 'Aktivitas: jalan 10-15 menit tiap hari, latihan otot dasar panggul (Kegel).',
  },
  4: {
    label: 'Minggu 4',
    luka: 'Jahitan rata: tak nyeri bila disentuh; sesar sembuh 6 minggu — jangan tergesa olahraga berat.',
    pendaran: 'Pendaran berhenti/sisa sedikit kekuningan; bila balik merah deras, istirahat & konsultasi.',
    nutrisi: 'Nutrisi: normal & bergizi seimbang; keluarga ikut menyiapkan agar ibu fokus menyusui.',
    aktivitas: 'Aktivitas: rutinitas rumah ringan boleh; angkat bayi boleh, angkat galon jangan.',
  },
  5: {
    label: 'Minggu 5',
    luka: 'Jahitan aman; sesar bila masih nyeri, panas, atau bernanah → periksa.',
    pendaran: 'Umumnya sudah berhenti; kembali merah deras perlu dinilai bidan.',
    nutrisi: 'Nutrisi: gizi seimbang + susu/yogurt untuk kalsium; kelola stres & tidur saat bayi tidur.',
    aktivitas: 'Aktivitas: mulai senam/pilates nifas ringan, naikkan bertahap sesuai kemampuan.',
  },
  6: {
    label: 'Minggu 6',
    luka: 'Pemulihan umumnya tuntas; kontrol nifas 42 hari ke bidan/puskesmas wajib dijalankan.',
    pendaran: 'Pendaran selesai; bila masih ada hingga minggu 6, periksa ke bidan.',
    nutrisi: 'Nutrisi: lanjut seimbang, cek BB mendekati BB sebelum hamil.',
    aktivitas: 'Aktivitas: olahraga teratur kembali diperbolehkan bila kontrol menyatakan siap; diskusikan KB & hubungan suami-istri dengan bidan.',
  },
};

/** Panduan pemulihan nifas per minggu (1-6) + tanda bahaya ibu. @param {unknown} [minggu] @returns {{ minggu: number, label: string, luka: string, pendaran: string, nutrisi: string, aktivitas: string, tandaBahaya: string[], teks: string }} */
export function nifasPanduan(minggu) {
  const mgg = minggu == null || minggu === '' ? 1 : cekRentang(minggu, 'Minggu nifas', 1, 6, { bulat: true });
  const data = BANK_NIFAS[mgg];
  const tandaBahaya = [
    'Demam ≥38°C atau menggigil.',
    'Pendaran berat (pembalut jenuh <1 jam) atau berbau busuk.',
    'Nyeri perut hebat, sakit kepala hebat, pandangan buram, atau kejang.',
    'Jahitan/bekas operasi memerah, bernanah, terbuka.',
    'Payudara panas kencang disertai demam (mastitis).',
    'Sedih berat terus-menerus, ingin menyakiti diri/bayi (depresi nifas) — segera bicara ke keluarga & tenaga kesehatan.',
  ];
  const teks = [
    `🤲 *Pemulihan Nifas — ${data.label}*`, '',
    `◉ Luka : ${data.luka}`,
    `◉ Pendaran : ${data.pendaran}`,
    `◉ ${data.nutrisi}`,
    `◉ ${data.aktivitas}`, '',
    '⚠️ Tanda bahaya ibu nifas — segera ke faskes (puskesmas/bidan/RS):',
    ...tandaBahaya.map((p) => `◉ ${p}`), '',
    'Kontrol nifas hari ke-6 & ke-42 hari tetap dijalankan meski terasa sehat.', '',
    DISCLAIMER_KELUARGA,
  ].join('\n');
  return { minggu: mgg, label: data.label, luka: data.luka, pendaran: data.pendaran, nutrisi: data.nutrisi, aktivitas: data.aktivitas, tandaBahaya, teks };
}

// ── #575 jadwal terapi/fisioterapi (persisten) ─────────────────────────────

const terapiStore = new JsonStore({ file: TERAPI_DB });
const terapiDb = terapiStore.load();
const simpanTerapi = () => terapiStore.write(terapiDb);

/** @typedef {{ id: string, jenis: string, hariPekan: number[], jam: string, tempat: string, selesai: string[] }} TerapiRec */

/** Nama hari ke-1..7 (senin=1) → untuk parser 'senin,rabu'. @type {Record<string, number>} */
const HARI_KE = { senin: 1, selasa: 2, rabu: 3, kamis: 4, jumat: 5, sabtu: 6, minggu: 7 };

/** Tambah jadwal terapi/fisioterapi (maks 20 per pengguna). @param {unknown} userId @param {{ jenis?: unknown, hariPekan?: unknown, jam?: unknown, tempat?: unknown }} data @returns {TerapiRec} */
export function terapiTambah(userId, data = {}) {
  const id = cekUserId(userId);
  const masukan = data ?? {};
  const jenis = teksWajib(masukan.jenis, 'Jenis terapi wajib diisi, contoh: fisioterapi, terapi wicara (maks 40 karakter).', 40);
  const hariPekan = daftarToken(masukan.hariPekan, Object.keys(HARI_KE), 'Hari pekan wajib diisi, contoh: senin,rabu.')
    .map((h) => HARI_KE[h]).sort((a, b) => a - b);
  const jam = cekJamHm(masukan.jam, 'Jam terapi');
  const tempat = teksOpsional(masukan.tempat, 60);
  const daftar = terapiDb[id] ?? [];
  if (daftar.length >= TERAPI_MAX) throw new Error(`Jadwal terapi penuh (maks ${TERAPI_MAX}). Hapus yang lama dulu.`);
  if (daftar.some((t) => t.jenis.toLowerCase() === jenis.toLowerCase() && t.jam === jam && t.tempat === tempat)) {
    throw new Error(`Jadwal ${jenis} jam ${jam} sudah terdaftar.`);
  }
  /** @type {TerapiRec} */
  const rec = {
    id: `trp-${(daftar.reduce((m, t) => Math.max(m, Number(String(t.id).replace(/\D/g, '')) || 0), 0) + 1)}`,
    jenis, hariPekan, jam, tempat, selesai: [],
  };
  daftar.push(rec);
  terapiDb[id] = daftar;
  simpanTerapi();
  return salin(rec);
}

/** Daftar jadwal terapi pengguna, diurutkan sesuai hari pekan berjalan (senin dulu). @param {unknown} userId @param {number} [now] @returns {{ hariIni: number, daftar: Array<TerapiRec & { hariNama: string, selesaiHariIni: boolean }>, teks: string }} */
export function terapiList(userId, now = Date.now()) {
  const id = cekUserId(userId);
  const tanggal = wibTanggal(now);
  const hariIni = hariPekan(tanggal);
  const urut = [...(terapiDb[id] ?? [])].sort((a, b) =>
    (a.hariPekan[0] - b.hariPekan[0]) || a.jam.localeCompare(b.jam));
  const daftar = urut.map((t) => ({
    ...salin(t),
    hariNama: t.hariPekan.map((h) => HARI_NAMA[h % 7][0].toUpperCase() + HARI_NAMA[h % 7].slice(1)).join(', '),
    selesaiHariIni: t.selesai.includes(tanggal),
  }));
  const teks = daftar.length === 0
    ? '🩺 *Jadwal Terapi*\n\nBelum ada jadwal. Tambah dengan jenis terapi, hari, dan jam.'
    : [
        `🩺 *Jadwal Terapi* (${daftar.length} jadwal — hari ini ${HARI_NAMA[hariIni % 7]})`, '',
        ...daftar.map((t) => [
          `◉ #${t.id} — *${t.jenis}* — ${t.hariNama}, ${t.jam.replace(':', '.')}`,
          t.tempat ? `  📍 ${t.tempat}` : '',
          `  hari ini: ${t.hariPekan.includes(hariIni) ? (t.selesaiHariIni ? '✅ selesai' : '⬜ belum') : '—'}`,
        ].filter(Boolean).join('\n')), '',
        DISCLAIMER_KELUARGA,
      ].join('\n');
  return { hariIni, daftar, teks };
}

/** Tandai satu jadwal terapi selesai untuk hari WIB ini. @param {unknown} userId @param {unknown} idTerapi @param {number} [now] @returns {{ id: string, jenis: string, tanggal: string, teks: string }} */
export function terapiSelesai(userId, idTerapi, now = Date.now()) {
  const id = cekUserId(userId);
  const tanggal = wibTanggal(now);
  const daftar = terapiDb[id] ?? [];
  const target = daftar.find((t) => t.id === String(idTerapi ?? '').trim().toLowerCase());
  if (!target) throw new Error(`Jadwal terapi "${String(idTerapi ?? '')}" tidak ditemukan. Lihat daftar dengan .terapi.`);
  if (target.selesai.includes(tanggal)) throw new Error(`Terapi ${target.jenis} sudah ditandai selesai hari ini.`);
  target.selesai.push(tanggal);
  simpanTerapi();
  return { id: target.id, jenis: target.jenis, tanggal, teks: `✅ Terapi *${target.jenis}* (${target.id}) tercatat selesai ${tanggalIndo(tanggal)}.` };
}

/** Hapus jadwal terapi berdasar id. @param {unknown} userId @param {unknown} idTerapi @returns {{ dihapus: TerapiRec, sisa: number }} */
export function terapiHapus(userId, idTerapi) {
  const id = cekUserId(userId);
  const daftar = terapiDb[id] ?? [];
  const target = daftar.find((t) => t.id === String(idTerapi ?? '').trim().toLowerCase());
  if (!target) throw new Error(`Jadwal terapi "${String(idTerapi ?? '')}" tidak ditemukan.`);
  terapiDb[id] = daftar.filter((t) => t !== target);
  simpanTerapi();
  return { dihapus: salin(target), sisa: (terapiDb[id] ?? []).length };
}

// ── #576 pencatat alergi & riwayat kesehatan keluarga (persisten) ──────────

const alergiStore = new JsonStore({ file: ALERGI_DB });
const alergiDb = alergiStore.load();
const simpanAlergi = () => alergiStore.write(alergiDb);

/** @typedef {{ id: string, namaAnggota: string, alergen: string, reaksi: string, tingkat: string }} AlergiRec */
/** @typedef {{ id: string, namaAnggota: string, kondisi: string, tahun: number|null }} RiwayatRec */

/** @typedef {{ alergi: AlergiRec[], riwayat: RiwayatRec[] }} KeluargaRec */

/** Ambil namespace keluarga pengguna (dibuat bila belum ada). @param {unknown} userId @returns {KeluargaRec} */
function ruangKeluarga(userId) {
  const id = cekUserId(userId);
  if (!alergiDb[id] || typeof alergiDb[id] !== 'object') alergiDb[id] = { alergi: [], riwayat: [] };
  return alergiDb[id];
}

/** Tambah catatan alergi anggota keluarga (maks 50 entri per pengguna). @param {unknown} userId @param {{ namaAnggota?: unknown, alergen?: unknown, reaksi?: unknown, tingkat?: unknown }} data @returns {AlergiRec} */
export function alergiTambah(userId, data = {}) {
  const masukan = data ?? {};
  const db = ruangKeluarga(userId);
  const namaAnggota = teksWajib(masukan.namaAnggota, 'Nama anggota keluarga wajib diisi (maks 30 karakter).', 30);
  const alergen = teksWajib(masukan.alergen, 'Alergen wajib diisi, contoh: telur, debu, penisilin (maks 40 karakter).', 40);
  const reaksi = teksOpsional(masukan.reaksi, 60);
  const tingkat = String(masukan.tingkat ?? 'ringan').trim().toLowerCase();
  if (!['ringan', 'sedang', 'berat'].includes(tingkat)) {
    throw new Error(`Tingkat "${String(masukan.tingkat ?? '')}" tidak dikenal. Pilihan: ringan, sedang, berat.`);
  }
  if (db.alergi.length >= ALERGI_MAX) throw new Error(`Daftar alergi penuh (maks ${ALERGI_MAX}). Hapus yang lama dulu.`);
  if (db.alergi.some((a) => a.namaAnggota.toLowerCase() === namaAnggota.toLowerCase() && a.alergen.toLowerCase() === alergen.toLowerCase())) {
    throw new Error(`${namaAnggota} sudah tercatat alergi ${alergen}.`);
  }
  /** @type {AlergiRec} */
  const rec = {
    id: `alg-${(db.alergi.reduce((m, a) => Math.max(m, Number(String(a.id).replace(/\D/g, '')) || 0), 0) + 1)}`,
    namaAnggota, alergen, reaksi, tingkat,
  };
  db.alergi.push(rec);
  simpanAlergi();
  return salin(rec);
}

/** Daftar alergi seluruh anggota keluarga (terurut: berat dulu). @param {unknown} userId @returns {{ daftar: AlergiRec[], teks: string }} */
export function alergiList(userId) {
  const db = ruangKeluarga(userId);
  const urutTingkat = { berat: 0, sedang: 1, ringan: 2 };
  const daftar = [...db.alergi].sort((a, b) =>
    urutTingkat[a.tingkat] - urutTingkat[b.tingkat] || a.namaAnggota.localeCompare(b.namaAnggota));
  const teks = daftar.length === 0
    ? '🧾 *Alergi Keluarga*\n\nBelum ada catatan. Tambah dengan nama anggota + alergen + tingkat (ringan/sedang/berat).'
    : [
        `🧾 *Alergi Keluarga* (${daftar.length} catatan)`, '',
        ...daftar.map((a) => `◉ ${a.namaAnggota} — ${a.alergen} (${a.tingkat})${a.reaksi ? ` — ${a.reaksi}` : ''}`), '',
        'Beritahu tenaga medis saat berobat bila ada alergi obat/makanan di daftar ini.', '',
        DISCLAIMER_KELUARGA,
      ].join('\n');
  return { daftar: salin(daftar), teks };
}

/** Tambah riwayat kesehatan anggota keluarga (penyakit/operasi, tahun opsional). @param {unknown} userId @param {{ namaAnggota?: unknown, kondisi?: unknown, tahun?: unknown }} data @returns {RiwayatRec} */
export function riwayatTambah(userId, data = {}) {
  const masukan = data ?? {};
  const db = ruangKeluarga(userId);
  const namaAnggota = teksWajib(masukan.namaAnggota, 'Nama anggota keluarga wajib diisi (maks 30 karakter).', 30);
  const kondisi = teksWajib(masukan.kondisi, 'Kondisi kesehatan wajib diisi, contoh: asma, diabetes (maks 60 karakter).', 60);
  const tahun = masukan.tahun == null || masukan.tahun === '' ? null
    : cekRentang(masukan.tahun, 'Tahun', 1900, new Date().getUTCFullYear() + 1, { bulat: true });
  if (db.riwayat.length >= ALERGI_MAX) throw new Error(`Daftar riwayat penuh (maks ${ALERGI_MAX}). Hapus yang lama dulu.`);
  /** @type {RiwayatRec} */
  const rec = {
    id: `rwt-${(db.riwayat.reduce((m, r) => Math.max(m, Number(String(r.id).replace(/\D/g, '')) || 0), 0) + 1)}`,
    namaAnggota, kondisi, tahun,
  };
  db.riwayat.push(rec);
  simpanAlergi();
  return salin(rec);
}

/** Daftar riwayat kesehatan keluarga (terbaru dulu). @param {unknown} userId @returns {{ daftar: RiwayatRec[], teks: string }} */
export function riwayatList(userId) {
  const db = ruangKeluarga(userId);
  const daftar = [...db.riwayat].reverse();
  const teks = daftar.length === 0
    ? '🏥 *Riwayat Kesehatan Keluarga*\n\nBelum ada catatan. Tambah dengan nama anggota + kondisi (+ tahun).'
    : [
        `🏥 *Riwayat Kesehatan Keluarga* (${daftar.length} catatan)`, '',
        ...daftar.map((r) => `◉ ${r.namaAnggota} — ${r.kondisi}${r.tahun ? ` (${r.tahun})` : ''}`), '',
        'Riwayat keluarga membantu dokter menilai risiko — sampaikan saat berobat atau saat kontrol puskesmas.', '',
        DISCLAIMER_KELUARGA,
      ].join('\n');
  return { daftar: salin(daftar), teks };
}

/** Hapus satu catatan alergi berdasar id. @param {unknown} userId @param {unknown} idAlergi @returns {{ dihapus: AlergiRec, sisa: number }} */
export function alergiHapus(userId, idAlergi) {
  const db = ruangKeluarga(userId);
  const idx = db.alergi.findIndex((a) => a.id === String(idAlergi ?? '').trim().toLowerCase());
  if (idx < 0) throw new Error(`Catatan alergi "${String(idAlergi ?? '')}" tidak ditemukan. Lihat daftar dengan .alergi list.`);
  const [dihapus] = db.alergi.splice(idx, 1);
  simpanAlergi();
  return { dihapus: salin(dihapus), sisa: db.alergi.length };
}

/** Hapus satu catatan riwayat kesehatan berdasar id. @param {unknown} userId @param {unknown} idRiwayat @returns {{ dihapus: RiwayatRec, sisa: number }} */
export function riwayatHapus(userId, idRiwayat) {
  const db = ruangKeluarga(userId);
  const idx = db.riwayat.findIndex((r) => r.id === String(idRiwayat ?? '').trim().toLowerCase());
  if (idx < 0) throw new Error(`Catatan riwayat "${String(idRiwayat ?? '')}" tidak ditemukan. Lihat daftar dengan .alergi riwayat.`);
  const [dihapus] = db.riwayat.splice(idx, 1);
  simpanAlergi();
  return { dihapus: salin(dihapus), sisa: db.riwayat.length };
}
