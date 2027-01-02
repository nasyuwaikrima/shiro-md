// Fitur outdoor & alam (10 fitur + 1 helper pendukung, tanpa jaringan):
// kalkulator fase bulan (algoritma siklus sinodis rata-rata), panduan
// snorkeling & menyelam, panduan memancing & umpan, pencatat hasil tangkapan
// ikan persisten per pengguna, panduan navigasi kompas & peta, konverter
// koordinat GPS DMS ↔ desimal + jarak haversine, pencatat waypoint perjalanan
// persisten, panduan cuaca ekstrem saat traveling, checklist perjalanan
// luar negeri, panduan etika berkunjung ke tempat ibadah/adat, panduan
// hiking vs trail run, dan index kenyamanan cuaca (heat index sederhana).
// Data panduan adalah edukasi umum statis; biaya adalah perkiraan 2024-2025.
// Fase bulan memakai siklus sinodis rata-rata 29,53058867 hari dari epoch
// bulan baru 6 Januari 2000 18:14 UTC — akurat ±1 hari dari fase nyata
// (variasi panjang siklus nyata ±0,3 hari).
// Dipakai command .fasebulan .kalenderbulan .menyelam .memancing .tangkapan
// .navigasi .gps .jarak .waypoint .cuacaekstrem .luarnegeri .etikaibadah
// .trail .cuacamini.

import path from 'node:path';
import { DATA_DIR } from '../paths.js';
import { JsonStore } from '../infrastructure/storage/json-store.js';

const DAY_MS = 86_400_000;
const WIB_MS = 7 * 3_600_000;

/** File data hasil tangkapan ikan. */
export const TANGKAPAN_DB = path.join(DATA_DIR, 'tangkapan.json');
/** File data waypoint perjalanan. */
export const WAYPOINT_DB = path.join(DATA_DIR, 'waypoint.json');

/** Batas catatan tangkapan per pengguna. */
export const MAX_TANGKAPAN = 200;
/** Batas waypoint per pengguna. */
export const MAX_WAYPOINT = 100;

const NAMA_BULAN = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli',
  'Agustus', 'September', 'Oktober', 'November', 'Desember',
];

const angka = (nilai, maksDesimal = 2) =>
  Number(nilai).toLocaleString('id-ID', { maximumFractionDigits: maksDesimal });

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

/** @param {string} iso @returns {string} "14 Januari 2024" */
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

/** Pilih kunci bank via kunci ternormalisasi (kunci bank ikut dinormalisasi, agar 'trail_run' = 'trailrun'); error Indonesia + daftar pilihan. @param {unknown} nilai @param {string} nama @param {Record<string, any>} bank @returns {string} */
function pilihKunci(nilai, nama, bank) {
  const kunci = norm(nilai);
  const cocok = Object.keys(bank).find((k) => norm(k) === kunci);
  if (!kunci || !cocok) {
    throw new Error(`"${String(nilai ?? '')}" tidak dikenal di ${nama}. Pilihan: ${Object.keys(bank).join(', ')}.`);
  }
  return cocok;
}

// --- #674 kalkulator fase bulan ---

/** Epoch bulan baru referensi: 6 Januari 2000 18:14 UTC (ms). */
const EPOCH_BULAN_BARU = Date.UTC(2000, 0, 6, 18, 14);
/** Panjang siklus sinodis rata-rata (hari). */
const SIKLUS_SINODIS_HARI = 29.53058867;
const SIKLUS_MS = SIKLUS_SINODIS_HARI * DAY_MS;
const PERDELAPAN_HARI = SIKLUS_SINODIS_HARI / 8;

/** Nama delapan fase bulan, urut dari bulan baru. */
export const FASE_BULAN_NAMA = [
  'Baru', 'Sabit awal', 'Separuh awal', 'Cembung awal',
  'Purnama', 'Cembung akhir', 'Separuh akhir', 'Sabit akhir',
];

/** Umur bulan (hari 0-29,53) pada satu waktu, dari epoch referensi. @param {number} waktuMs @returns {number} */
function umurBulan(waktuMs) {
  const sisa = ((Number(waktuMs) - EPOCH_BULAN_BARU) % SIKLUS_MS + SIKLUS_MS) % SIKLUS_MS;
  return sisa / DAY_MS;
}

/** @param {number} umur @returns {string} nama fase dari umur (band 1/8 siklus terpusat di fase utama). */
function namaFaseDariUmur(umur) {
  return FASE_BULAN_NAMA[Math.round(umur / PERDELAPAN_HARI) % 8];
}

/** @param {number} umur @returns {number} persen iluminasi piringan bulan (0-100). */
function iluminasiDariUmur(umur) {
  return Math.round((1 - Math.cos(2 * Math.PI * umur / SIKLUS_SINODIS_HARI)) / 2 * 1000) / 10;
}

/**
 * Hitung fase bulan pada satu tanggal (diukur pukul 12.00 WIB tanggal itu).
 * Akurasi ±1 hari dari fase nyata karena memakai siklus sinodis rata-rata.
 * @param {unknown} tanggal tanggal 'YYYY-MM-DD'
 * @returns {{ tanggal: string, fase: string, umurHari: number, iluminasiPersen: number, arah: string, teks: string }}
 */
export function faseBulan(tanggal) {
  const iso = tanggalValidIso(tanggal, 'Tanggal');
  const umur = umurBulan(Date.parse(`${iso}T12:00:00+07:00`));
  const fase = namaFaseDariUmur(umur);
  const iluminasi = iluminasiDariUmur(umur);
  const arah = umur < SIKLUS_SINODIS_HARI / 2
    ? 'bulan sabit terlihat di langit barat sore hari'
    : 'bulan sabit terlihat di langit timur dini hari';
  const teks = [
    `🌙 *Fase Bulan ${tanggalIndo(iso)}*`, '',
    `◉ Fase : *${fase}*`,
    `◉ Umur bulan : ${angka(Math.round(umur * 100) / 100)} hari dari bulan baru`,
    `◉ Iluminasi : ±${angka(iluminasi, 1)}% piringan terlihat terang`,
    `◉ Arah : ${arah}`, '',
    '_Perhitungan siklus sinodis rata-rata, akurasi ±1 hari dari fase nyata — jam tepat bisa bergeser beberapa jam._',
  ].join('\n');
  return { tanggal: iso, fase, umurHari: Math.round(umur * 100) / 100, iluminasiPersen: iluminasi, arah, teks };
}

/**
 * Daftar fase utama (bulan baru & purnama) pada satu bulan kalender.
 * @param {unknown} tahun @param {unknown} bulan 1-12
 * @returns {{ tahun: number, bulan: number, namaBulan: string, fase: Array<{ fase: string, tanggal: string, jamWib: string, umurHari: number, iluminasiPersen: number }>, teks: string }}
 */
export function kalenderBulan(tahun, bulan) {
  const th = cekRentang(tahun, 'Tahun', 1900, 2100, { bulat: true });
  const bl = cekRentang(bulan, 'Bulan', 1, 12, { bulat: true });
  const awal = Date.UTC(th, bl - 1, 1) - WIB_MS;
  const akhir = Date.UTC(th, bl, 1) - WIB_MS;
  const hasil = [];
  for (const offset of [0, 0.5]) {
    let k = Math.ceil((awal - EPOCH_BULAN_BARU) / SIKLUS_MS - offset - 1e-6);
    for (; ; k++) {
      const waktu = EPOCH_BULAN_BARU + (k + offset) * SIKLUS_MS;
      if (waktu >= akhir) break;
      if (waktu < awal) continue;
      const dWib = new Date(waktu + WIB_MS);
      const umur = offset * SIKLUS_SINODIS_HARI / 2;
      hasil.push({
        fase: offset === 0 ? 'Baru' : 'Purnama',
        tanggal: dWib.toISOString().slice(0, 10),
        jamWib: `${dWib.toISOString().slice(11, 13)}.${dWib.toISOString().slice(14, 16)}`,
        umurHari: Math.round(umur * 100) / 100,
        iluminasiPersen: offset === 0 ? 0 : 100,
      });
    }
  }
  hasil.sort((a, b) => a.tanggal.localeCompare(b.tanggal) || a.fase.localeCompare(b.fase));
  const nama = NAMA_BULAN[bl - 1];
  const teks = [
    `🌙 *Kalender Fase Bulan ${nama} ${th}*`, '',
    ...(hasil.length === 0
      ? ['Tidak ada bulan baru/purnama yang jatuh di bulan ini.']
      : hasil.map((f) => `◉ ${f.fase === 'Baru' ? '🌑 Baru' : '🌕 Purnama'} : ${tanggalIndo(f.tanggal)} — pukul ${f.jamWib} WIB`)), '',
    '_Siklus sinodis rata-rata, akurasi ±1 hari — cocok untuk rencana satset, memancing, atau camping._',
  ].join('\n');
  return { tahun: th, bulan: bl, namaBulan: nama, fase: hasil, teks };
}

// --- #676 panduan snorkeling & menyelam aman ---

/** @type {Record<string, any>} Panduan per jenis aktivitas menyelam. */
const MENYELAM = {
  snorkeling: {
    label: 'Snorkeling',
    syarat: [
      'Bisa berenang dasar atau pakai pelampung (life jacket) wajib.',
      'Sehat: tidak sedang infeksi telinga/sinus, asma berat, atau epilepsi.',
      'Anak-anak ditemani orang dewasa; pakai pakaian selam / rash guard anti sengatan matahari.',
    ],
    keselamatan: [
      'Selalu pakai life jacket bila tidak yakin berenang — arus permukaan bisa kuat.',
      'Jangan nongkrong sendirian: buddy system, tetap saling lihat.',
      'Jauh dari area perahu & jet ski; pakai buoy permukaan bila ada.',
      'Jangan berdiri di atas karang — injak pasir putih saja, fin saat air sedalam pinggang.',
      'Hindari menyentuh/meraba hewan: ular laut, batu api (scorpionfish), anemon, dan 600+ jenis ikan langka.',
    ],
    lokasi: [
      'Bunaken, Sulut — dinding karang dekat tepi, Rp 50-150 ribu tiket masuk',
      'Karimunjawa, Jepara — gugusan pulau, paket island hopping Rp 150-400 ribu',
      'Gili Trawangan, Lombok — air jernih dari dermaga saja, sewa alat Rp 30-75 ribu/hari',
      'Nusa Penida, Bali — Crystal Bay & Gamat Bay (perhatikan arus deras)',
      'Pulau Weh, Sabang — Iboih, tepi pantai sudah reef bagus',
    ],
    biaya: 'Sewa alat Rp 30-100 ribu/hari; boat trip 2-3 titik Rp 150-400 ribu/orang.',
  },
  freedive: {
    label: 'Freediving (apnea)',
    syarat: [
      'Wajib lulus kursus dasar (mis. level 1) — teknik napas & equalisasi tidak boleh dipelajari sendiri.',
      'Kondisi jantung/paru sehat; jangan freedive saat flu, kurang tidur, atau minum alkohol.',
      'Berat badan ideal membantu; jangan makan besar 2-3 jam sebelum menyelam.',
    ],
    keselamatan: [
      'BUDDY SYSTEM WAJIB: satu turun, satu menjaga di permukaan siap rescue.',
      'Jangan hiperventilasi sebelum turun — malah memicu shallow water blackout.',
      'Equalisasi (mulut & telinga) tiap ±1 m, pelan-pelan; sakit = berhenti & naik.',
      'Patuhi ambang: pemula cukup 5-10 m; jangan pakai pemberat berlebih.',
      'Tandai area dengan buoy + bendera dive agar perahu tahu.',
    ],
    lokasi: [
      'Amed, Bali — air tenang & kedalaman landai, spot kursus terpopuler',
      'Gili Trawangan, Lombok — komunitas freedive besar, kedalaman 20-40 m',
      'Nusa Lembongan, Bali — mangrove & dinding karang',
      'Raja Ampat, Papua Barat — untuk yang sudah berpengalaman & saku dalam',
    ],
    biaya: 'Kursus dasar (level 1) Rp 1,5-3 juta termasuk alat & sertifikat; sesi latihan rutin Rp 150-350 ribu.',
  },
  scuba: {
    label: 'Scuba diving',
    syarat: [
      'WAJIB bersertifikasi (Open Water Diver atau setara) untuk menyelam mandiri.',
      'Cek fit-to-dive: asma, epilepsi, penyakit jantung, atau operasi baru → konsultasi dokter dulu.',
      'Jangan terbang/menara 12-24 jam setelah dive terakhir (risiko decompression sickness).',
    ],
    keselamatan: [
      'JANGAN PERNAH menahan napas saat berjenjang naik — embolisme udara bisa fatal.',
      'Equalisasi telinga setiap ±1 m selama turun; bila macet, naik sedikit dan ulangi.',
      'Buddy system: cek alat & air satu sama lain, tetap dalam jangkauan tangan.',
      'Pantau barometer (air) & no-decompression limit; reservasi 50 bar untuk naik.',
      'Dive master membawa buoy permukaan & mengetahui arus; ikuti briefing-nya.',
      'Selam malam wajib lampu utama + cadangan & sudah berpengalaman.',
    ],
    lokasi: [
      'Tulamben, Bali — kapal karam USAT Liberty, shore dive mudah',
      'Bunaken, Sulut — dinding karang & arus naik, musim April-November',
      'Raja Ampat, Papua Barat — jantung Segitiga Karang Dunia, liveaboard',
      'Komodo / Labuan Bajo — arus kuat, keringat harus sudah sertifikat lanjutan',
      'Wakatobi, Sulawesi Tengah — resort diving premium, reef sehat',
    ],
    biaya: 'Fun dive 2x selam Rp 700 ribu-1,5 juta; sertifikasi Open Water Rp 4,5-7 juta (3-4 hari).',
  },
};

const DISCLAIMER_MENYELAM = '_Informasi edukasi umum — kondisi laut berubah cepat; cek prakiraan BMKG, andalkan dive master/lifeguard setempat. Sertifikasi & pendampingan dive master wajib untuk scuba._';

/**
 * Panduan menyelam & snorkeling aman per jenis aktivitas.
 * @param {unknown} [jenis] 'snorkeling' | 'freedive' | 'scuba'
 * @returns {{ jenis: string, label: string, syarat: string[], keselamatan: string[], lokasi: string[], biaya: string, teks: string }}
 */
export function menyelamPanduan(jenis = 'snorkeling') {
  const kunci = pilihKunci(jenis ?? 'snorkeling', 'jenis menyelam', MENYELAM);
  const d = MENYELAM[kunci];
  const teks = [
    `🤿 *Panduan ${d.label} Aman*`, '',
    '◉ *Syarat sebelum berangkat:*',
    ...d.syarat.map((s) => `  – ${s}`),
    '◉ *Keselamatan saat menyelam:*',
    ...d.keselamatan.map((s) => `  – ${s}`),
    '◉ *Lokasi populer di Indonesia:*',
    ...d.lokasi.map((s) => `  – ${s}`),
    `◉ *Perkiraan biaya:* ${d.biaya}`, '',
    DISCLAIMER_MENYELAM,
  ].join('\n');
  return { jenis: kunci, label: d.label, syarat: [...d.syarat], keselamatan: [...d.keselamatan], lokasi: [...d.lokasi], biaya: d.biaya, teks };
}

// --- #677 panduan memancing & jenis umpan ---

/** @type {Record<string, string>} Umpan andalan per jenis ikan. */
const UMPAN_IKAN = {
  nila: 'Cacing tanah, pelet lembut, tepung tapioka kukus, jagung rebus.',
  lele: 'Cacing tanah, cacing jerung, pelet bau kuat (pomace/deduak), hati ayam.',
  patin: 'Pelet bau (packy/pomace), sagu fermentasi, cacing, hati ayam.',
  gurami: 'Sagu rebus, pelet manis gula aren, jagung rebus, daun singkong muda.',
  mujair: 'Cacing tanah, keong muda, pelet, lumut yang diremas.',
  kakap: 'Udang hidup/mati, ikan kecil hidup (beloso/teri), cumi-cumi potong.',
  tuna: 'Umpan hidup (kembung/layang), umpan tiruan (lure/pala) ditarik pelan.',
};

/** @type {Record<string, any>} Panduan per lokasi memancing. */
const MEMANCING = {
  kolam: {
    label: 'Kolam / budi daya',
    teknik: 'Mancing dasar dengan pemberat tetap; umpan diletakkan di dasar atau sedikit mengapung.',
    sasaran: ['nila', 'lele', 'patin', 'gurami'],
    waktu: 'Pagi 06.00-09.00 dan sore 16.00-18.00 — ikan aktif saat air sejuk.',
    perlengkapan: 'Joran fiberglass 150-180 cm, reel spin 1000-2000, senar 3-8 lb, kail nomor 6-10, pelampung & pemberat kecil.',
  },
  laut: {
    label: 'Laut / tepi dermaga',
    teknik: 'Casting dari tepi, bottom fishing (dasar) di dermaga, atau trolling dari perahu untuk ikan predator.',
    sasaran: ['kakap', 'tuna'],
    waktu: 'Subuh 05.00-08.00 dan senja saat surut naik; cek jadwal pasang surut & gelombang BMKG dulu.',
    perlengkapan: 'Joran casting 180-210 cm, reel 3000-5000, senar PE 20-40 lb, kail jernih 1/0-4/0, atraumatis, sarung tangan.',
  },
  sungai: {
    label: 'Sungai',
    teknik: 'Mancing arus: umpan dibiarkan hanyut alami (drift), atau casting di genangan di balik batu.',
    sasaran: ['mujair', 'nila', 'kakap (kakap merah sungai)'],
    waktu: 'Pagi 06.00-10.00; hindari setelah hujan lebat — air keruh & arus deras berbahaya.',
    perlengkapan: 'Joran 165-210 cm, reel 2000-3000, senar 8-15 lb, kail nomor 4-8, sepatu anti selip & pelampung.',
  },
  rawa: {
    label: 'Rawa / danau',
    teknik: 'Mancing dasar di area bibir eceng gondok; jangan gentar — ikan besar suka berteduh.',
    sasaran: ['lele', 'mujair', 'patin', 'gurami'],
    waktu: 'Sore 15.00-18.30 dan dini hari; saat air naik pasca hujan ringan hasil biasanya lebih baik.',
    perlengkapan: 'Joran 180-210 cm lumajam, reel 2500-4000, senar 10-20 lb (aman di bonggol kayu), lampu sorot & obat nyamuk.',
  },
};

const DISCLAIMER_MEMANCING = '_Mancing adalah rekreasi — patuhi aturan setempat, lepaskan ikan yang belum layak panen, dan buang sampah kembali. Bila menuju laut, cek peringatan gelombang BMKG dulu._';

/**
 * Panduan memancing per lokasi + umpan per jenis ikan.
 * @param {unknown} [target] 'kolam' | 'laut' | 'sungai' | 'rawa'
 * @param {unknown} [ikan] jenis ikan: nila, lele, patin, gurami, kakap, tuna, mujair
 * @returns {{ target: string, ikan: string|null, label: string, teknik: string, sasaran: string[], waktuTerbaik: string, umpan: string, perlengkapan: string, teks: string }}
 */
export function memancingPanduan(target = 'kolam', ikan) {
  const kunci = pilihKunci(target ?? 'kolam', 'lokasi memancing', MEMANCING);
  const d = MEMANCING[kunci];
  /** @type {{ jenis: string, umpan: string } | null} */
  let umpanIkan = null;
  if (ikan != null && String(ikan).trim() !== '') {
    const ki = pilihKunci(ikan, 'jenis ikan', UMPAN_IKAN);
    umpanIkan = { jenis: ki, umpan: UMPAN_IKAN[ki] };
  }
  const umpan = umpanIkan
    ? umpanIkan.umpan
    : d.sasaran.map((s) => {
        const k = norm(s.split(' ')[0]);
        return `– ${s}: ${UMPAN_IKAN[k] ?? 'lihat panduan ikan lain'}`;
      }).join('\n');
  const fokus = umpanIkan ? ` fokus ikan ${umpanIkan.jenis}` : '';
  const teks = [
    `🎣 *Panduan Memancing — ${d.label}*${fokus}`, '',
    `◉ Teknik : ${d.teknik}`,
    `◉ Waktu terbaik : ${d.waktu}`,
    `◉ ${umpanIkan ? `Umpan ${umpanIkan.jenis}` : 'Umpan per ikan sasaran'} : ${umpan}`,
    `◉ Perlengkapan dasar : ${d.perlengkapan}`, '',
    DISCLAIMER_MEMANCING,
  ].join('\n');
  return {
    target: kunci, ikan: umpanIkan ? umpanIkan.jenis : null, label: d.label,
    teknik: d.teknik, sasaran: [...d.sasaran], waktuTerbaik: d.waktu,
    umpan, perlengkapan: d.perlengkapan, teks,
  };
}

// --- #678 pencatat hasil tangkapan ikan (persisten per userId, tangkapan.json) ---

const tangkapanStore = new JsonStore({ file: TANGKAPAN_DB });
const tangkapanDb = tangkapanStore.load();
const simpanTangkapan = () => tangkapanStore.write(tangkapanDb);

/** @typedef {{ id: number, tanggal: string, ikan: string, jumlah: number, beratKg: number|null, lokasi: string, umpan: string, t: number }} EntriTangkapan */

/**
 * Catat hasil tangkapan ikan (maks 200 entri per pengguna, id otomatis per pengguna).
 * @param {unknown} userId @param {{ tanggal?: unknown, ikan?: unknown, jumlah?: unknown, beratKg?: unknown, lokasi?: unknown, umpan?: unknown }} [data] @param {{ now?: number }} [opts]
 * @returns {EntriTangkapan}
 */
export function tangkapanCatat(userId, data = {}, { now = Date.now() } = {}) {
  const id = cekUserId(userId);
  const masukan = data ?? {};
  const ikan = String(masukan.ikan ?? '').trim();
  if (!ikan || ikan.length > 40) throw new Error('Nama ikan wajib diisi (maks 40 karakter).');
  const jumlah = cekRentang(masukan.jumlah, 'Jumlah ikan', 1, 9999, { bulat: true });
  const berat = masukan.beratKg == null || masukan.beratKg === ''
    ? null
    : Math.round(cekRentang(masukan.beratKg, 'Berat total (kg)', 0.01, 99_999) * 100) / 100;
  const tanggal = masukan.tanggal == null ? wibTanggal(now) : tanggalValidIso(masukan.tanggal, 'Tanggal');
  if (tanggal > wibTanggal(now)) throw new Error('Tanggal tangkapan tidak boleh di masa depan.');
  const lokasi = String(masukan.lokasi ?? '').trim().slice(0, 60);
  const umpan = String(masukan.umpan ?? '').trim().slice(0, 60);
  const daftar = tangkapanDb[id] ?? [];
  if (daftar.length >= MAX_TANGKAPAN) {
    throw new Error(`Catatan tangkapan penuh (maks ${MAX_TANGKAPAN}). Hapus catatan lama dulu bila ingin menambah.`);
  }
  /** @type {EntriTangkapan} */
  const entri = {
    id: daftar.reduce((m, e) => Math.max(m, Number(e.id)), 0) + 1,
    tanggal, ikan, jumlah, beratKg: berat, lokasi, umpan, t: Number(now),
  };
  daftar.push(entri);
  tangkapanDb[id] = daftar;
  simpanTangkapan();
  return salin(entri);
}

/**
 * Daftar tangkapan N hari terakhir (termasuk hari ini), terbaru dulu.
 * @param {unknown} userId @param {unknown} [hari] rentang hari 1-3650, default 30
 * @returns {EntriTangkapan[]}
 */
export function tangkapanList(userId, hari = 30) {
  const id = cekUserId(userId);
  const rentang = cekRentang(hari ?? 30, 'Rentang hari', 1, 3650, { bulat: true });
  const batas = geserHari(wibTanggal(), -(rentang - 1));
  const daftar = (tangkapanDb[id] ?? [])
    .filter((e) => String(e.tanggal) >= batas)
    .slice()
    .sort((a, b) => b.tanggal.localeCompare(a.tanggal) || Number(b.id) - Number(a.id));
  return salin(daftar);
}

/**
 * Rekap tangkapan: total ekor/berat, ikan favorit, dan umpan terbaik.
 * @param {unknown} userId
 * @returns {{ totalEntri: number, totalIkan: number, totalBeratKg: number|null, ikanFavorit: string, jumlahIkanFavorit: number, umpanTerbaik: string, jumlahUmpanTerbaik: number, teks: string }}
 */
export function tangkapanRekap(userId) {
  const daftar = tangkapanDb[cekUserId(userId)] ?? [];
  if (daftar.length === 0) throw new Error('Belum ada catatan tangkapan. Catat dulu dengan nama ikan + jumlah.');
  const perIkan = new Map();
  const perUmpan = new Map();
  for (const e of daftar) {
    const ki = String(e.ikan).toLowerCase();
    perIkan.set(ki, (perIkan.get(ki) ?? 0) + Number(e.jumlah));
    const ku = String(e.umpan ?? '').trim().toLowerCase();
    if (ku) perUmpan.set(ku, (perUmpan.get(ku) ?? 0) + Number(e.jumlah));
  }
  const teratas = (m) => [...m.entries()].reduce((a, b) => (b[1] > a[1] ? b : a), ['', 0]);
  const [ikanFavorit, jumlahFavorit] = teratas(perIkan);
  const [umpanTerbaik, jumlahUmpan] = teratas(perUmpan);
  const berat = daftar.reduce((t, e) => t + (e.beratKg == null ? 0 : Number(e.beratKg)), 0);
  const adaBerat = daftar.some((e) => e.beratKg != null);
  const r = {
    totalEntri: daftar.length,
    totalIkan: daftar.reduce((t, e) => t + Number(e.jumlah), 0),
    totalBeratKg: adaBerat ? Math.round(berat * 100) / 100 : null,
    ikanFavorit,
    jumlahIkanFavorit: jumlahFavorit,
    umpanTerbaik: umpanTerbaik || null,
    jumlahUmpanTerbaik: umpanTerbaik ? jumlahUmpan : null,
  };
  const teks = [
    '🐟 *Rekap Hasil Tangkapan*', '',
    `◉ Total : ${angka(r.totalIkan)} ekor dari ${r.totalEntri} catatan`,
    r.totalBeratKg != null ? `◉ Total berat : ${angka(r.totalBeratKg)} kg` : '◉ Total berat : belum ada data kg',
    `◉ Ikan favorit : ${ikanFavorit} (${angka(jumlahFavorit)} ekor)`,
    umpanTerbaik ? `◉ Umpan terbaik : ${umpanTerbaik} (${angka(jumlahUmpan)} ekor)` : '◉ Umpan terbaik : belum ada data umpan', '',
    '_Rekap dari data yang kamu catat sendiri — makin rajin mencatat, makin akurat._',
  ].join('\n');
  return { ...r, teks };
}

/**
 * Hapus satu catatan tangkapan berdasar id.
 * @param {unknown} userId @param {unknown} idCatatan
 * @returns {{ dihapus: EntriTangkapan, sisa: number }}
 */
export function tangkapanHapus(userId, idCatatan) {
  const id = cekUserId(userId);
  const daftar = tangkapanDb[id] ?? [];
  const target = daftar.find((e) => Number(e.id) === Number(idCatatan));
  if (!target) throw new Error(`Catatan id ${String(idCatatan ?? '?')} tidak ditemukan di tangkapan kamu.`);
  const sisa = daftar.filter((e) => e !== target);
  tangkapanDb[id] = sisa;
  simpanTangkapan();
  return { dihapus: salin(target), sisa: sisa.length };
}

/** Format daftar tangkapan untuk dikirim ke chat. @param {EntriTangkapan[]} daftar @param {unknown} [hari] @returns {string} */
export function formatTangkapanList(daftar, hari = 30) {
  if (!daftar || daftar.length === 0) {
    return `🎣 *Tangkapan ${angka(hari ?? 30)} hari terakhir*\n\nBelum ada catatan. Tambahkan dengan nama ikan + jumlah, mis. .tangkapan nila 5 1.2`;
  }
  return [
    `🎣 *Tangkapan ${angka(hari ?? 30)} hari terakhir*`, '',
    ...daftar.map((e) => `◉ ${e.tanggal} — ${e.ikan} ${angka(e.jumlah)} ekor${e.beratKg != null ? ` (${angka(e.beratKg)} kg)` : ''}${e.lokasi ? ` @${e.lokasi}` : ''}${e.umpan ? `, umpan ${e.umpan}` : ''}`),
  ].join('\n');
}

// --- #679 panduan navigasi kompas & peta ---

/** @type {Record<string, any>} */
const NAVIGASI = {
  kompas: {
    label: 'Membaca kompas',
    langkah: [
      'Jauhkan kompas dari HP, pisau, ransel berbingkai besi, dan kabel listrik — jarum bisa menyesatkan 5-20°.',
      'Letakkan kompas rata; jarum merah selalu menunjuk UTARA MAGNETIS (bukan utara sejati).',
      'Putar badan kompas (bezel) hingga garis arah sejajar tujuanmu, lalu putar seluruh kompas sampai jarum merah masuk kotak utara (orientasi).',
      'Baca derajat pada garis arah → itulah arah jalanmu; pilih tanda pandang (pohon, batu besar) di garis itu lalu menuju tanda itu.',
      'Koreksi deklinasi magnetis: di Indonesia bedanya kecil (±0-2°), di lintang tinggi bisa besar — cek nilai di peta topografi.',
    ],
    darurat: 'Tidak punya kompas? Arah timur-barat bisa dari matahari (lihat topik matahari); arlogi analog menunjuk matahari, garis 12 arahnya selatan (belahan utara) / utara (belahan selatan).',
  },
  peta: {
    label: 'Membaca peta',
    langkah: [
      'Orientasi peta: putar peta agar utara peta searah utara kompas/medan.',
      'Pahami skala: 1:25.000 berarti 1 cm peta = 250 m nyata; 1:50.000 berarti 1 cm = 500 m.',
      'Hitung jarak: ukur panjang lintasan di peta (cm) × skala = jarak nyata; jalur berkelok bisa 20-40% lebih panjang.',
      'Baca garis kontur: garis rapat = lereng curam, garis renggang = landai; kenali puncak, lembah, dan sadeng (V menghadap hulu).',
      'Kenali tanda: biru = air, hijau = hutan, garis putus-putus = jalur setapak, segitiga = puncak/pendakian.',
    ],
    darurat: 'Tanpa peta? Gunakan GPS HP + aplikasi peta offline, atau trek jalur dengan membalik bekas (tanda batu/pita) setiap belokan.',
  },
  azimuth: {
    label: 'Menghitung azimuth',
    langkah: [
      'Azimuth = sudut 0-360° dari utara, searah jarum jam: utara 0°, timur 90°, selatan 180°, barat 270°.',
      'Ke tujuan: arahkan garis perjalanan kompas ke tujuan, putar bezel sampai nol di jarum merah, baca derajat → itu azimuth ke tujuan.',
      'Dari peta: tarik garis dari posisimu ke tujuan, ukur sudut dari utara peta pakai protractor kompas.',
      'Jalan dengan azimuth: orientasi kompas, pegang di depan dada, pilih objek pandang pada derajat itu, berjalan ke objek, ulangi.',
      'Back azimuth (jalur pulang) = azimuth + 180° bila < 180°, atau azimuth − 180° bila ≥ 180°; mis. pergi 70° → pulang 250°.',
    ],
    darurat: 'Hafalkan azimuth jalur pulang sebelum berangkat — satu angka itu penyelamat saat kabut turun.',
  },
  matahari: {
    label: 'Navigasi matahari & bintang darurat',
    langkah: [
      'Matahari terbit di TIMUR dan terbenam di BARAT — di Indonesia hampir tepat sepanjang tahun.',
      'Pukul 12.00 WIB di Indonesia matahari di arah utara (kita di belahan selatan) — bayangan menghadap selatan.',
      'Metode bayangan tongkat: tancapkan tongkat, tandai ujung bayangan, tunggu 15-20 menit, tandai lagi; garis kedua tanda = timur-barat (tanda pertama barat).',
      'Malam hari: cari bintang Polaris (bintang kutub) di belahan utara = utara nyata; atau ikuti tiga bintang Sabuk Orion — garisnya menuju barat saat terbenam.',
      'Bulan sabit: garis imajiner dari ujung-cuksi dua tanduknya menuju cakrawala ≈ arah selatan (belahan selatan).',
    ],
    darurat: 'Metode matahari/bintang hanya perkiraan ±15-30° — cukup untuk memilih arah keluar hutan, bukan navigasi presisi; tetap utamakan kompas & mengikuti arus sungai ke hilir menuju pemukiman.',
  },
};

const DISCLAIMER_NAVIGASI = '_Latih di jalur yang sudah dikenal dulu; kabut, hujan, dan lelah membuat arah terasa berubah — percayai alat, bukan perasaan._';

/**
 * Panduan navigasi darurat: kompas, peta, azimuth, matahari/bintang.
 * @param {unknown} [topik] 'kompas' | 'peta' | 'azimuth' | 'matahari'
 * @returns {{ topik: string, label: string, langkah: string[], darurat: string, teks: string }}
 */
export function navigasiPanduan(topik = 'kompas') {
  const kunci = pilihKunci(topik ?? 'kompas', 'topik navigasi', NAVIGASI);
  const d = NAVIGASI[kunci];
  const teks = [
    `🧭 *Navigasi: ${d.label}*`, '',
    ...d.langkah.map((s, i) => `◉ ${i + 1}. ${s}`),
    `◉ Darurat : ${d.darurat}`, '',
    DISCLAIMER_NAVIGASI,
  ].join('\n');
  return { topik: kunci, label: d.label, langkah: [...d.langkah], darurat: d.darurat, teks };
}

// --- #680 konverter koordinat GPS + jarak haversine ---

const DERAJAT_KE_RADIAN = Math.PI / 180;
const JARI_BUMI_KM = 6371;

/** @param {number} nilai @returns {number} derajat dibulatkan 1e-6 */
function desimal6(nilai) {
  return Math.round(nilai * 1e6) / 1e6;
}

/** @param {number} detik @returns {string} "34.8" tanpa nol berlebih */
function fmtDetik(detik) {
  return detik.toFixed(4).replace(/(\.\d*?)0+$/, '$1').replace(/\.$/, '');
}

/** @param {number} d @param {number} m @param {number} s @param {string} arah @returns {string} DMS kanonik */
function rangkaiDms(d, m, s, arah) {
  return `${d}°${m}'${fmtDetik(s)}"${arah}`;
}

/**
 * Konversi koordinat GPS antara DMS (derajat-menit-detik + arah N/S/E/W)
 * dan derajat desimal, bolak-balik dengan presisi 1e-6.
 * @param {unknown} nilai format 'dms': teks DMS, mis. 6°12'34.8"S —
 *        format 'desimal': angka (minus = S/W) atau teks berakhiran arah
 * @param {unknown} format 'dms' | 'desimal'
 * @param {{ sumbu?: 'lat'|'lon' }} [opts] sumbu dipakai bila arah tak tertulis
 * @returns {{ desimal: number, dms: string, derajat: number, menit: number, detik: number, arah: string, teks: string }}
 */
export function gpsKonvert(nilai, format, { sumbu = 'lat' } = {}) {
  const pilihSumbu = (arahHrf) => {
    if (arahHrf === 'N' || arahHrf === 'S') return 'lat';
    if (arahHrf === 'E' || arahHrf === 'W') return 'lon';
    return norm(sumbu) === 'lon' ? 'lon' : 'lat';
  };
  let derajat, menit, detik, arah, desimal, sumbuValid, maksDerajat;

  if (norm(format) === 'desimal') {
    const sumber = String(nilai ?? '').trim();
    const cocok = sumber.match(/^\s*(-?\d+(?:\.\d+)?)\s*([NSWE])?\s*$/i);
    if (!cocok) throw new Error('Koordinat desimal harus angka, mis. -6.2094 atau "6.2094 S".');
    const negatifInput = Number(cocok[1]) < 0;
    arah = cocok[2]
      ? cocok[2].toUpperCase()
      : (negatifInput ? (norm(sumbu) === 'lon' ? 'W' : 'S') : (norm(sumbu) === 'lon' ? 'E' : 'N'));
    // Arah huruf (S/W) menentukan tanda, juga bila angka tanpa minus.
    const v = Math.abs(Number(cocok[1])) * (arah === 'S' || arah === 'W' ? -1 : 1);
    sumbuValid = pilihSumbu(arah);
    maksDerajat = sumbuValid === 'lat' ? 90 : 180;
    if (!Number.isFinite(v) || Math.abs(v) > maksDerajat) {
      throw new Error(`Koordinat desimal harus ${sumbuValid === 'lat' ? '-90 sampai 90' : '-180 sampai 180'} — "${sumber}" di luar rentang.`);
    }
    const totalDetik = Math.round(Math.abs(v) * 3600 * 1e4) / 1e4;
    derajat = Math.floor(totalDetik / 3600);
    menit = Math.floor((totalDetik - derajat * 3600) / 60);
    detik = Math.round((totalDetik - derajat * 3600 - menit * 60) * 1e4) / 1e4;
    desimal = v; // presisi penuh agar round-trip DMS ↔ desimal tidak geser
  } else if (norm(format) === 'dms') {
    const sumber = String(nilai ?? '').trim();
    const cocok = sumber.match(/^\s*(\d{1,3})\s*°?\s*(\d{1,2})\s*['′]?\s*(\d{1,2}(?:[.,]\d+)?)\s*["″]?\s*([NSWE])\s*$/i);
    if (!cocok) {
      throw new Error('Format DMS tidak terbaca. Pakai mis. 6°12\'34.8"S atau 6 12 34.8 S — arah N/S/E/W wajib.');
    }
    derajat = Number(cocok[1]);
    menit = Number(cocok[2]);
    detik = Number(cocok[3].replace(',', '.'));
    arah = cocok[4].toUpperCase();
    sumbuValid = pilihSumbu(arah);
    maksDerajat = sumbuValid === 'lat' ? 90 : 180;
    if (menit > 59 || detik >= 60) throw new Error('Menit dan detik harus 0-59 — "6°75\'..." bukan DMS yang benar.');
    if (derajat > maksDerajat) throw new Error(`Derajat maksimal ${maksDerajat} untuk ${sumbuValid === 'lat' ? 'lintang (lat)' : 'bujur (lon)'}.`);
    desimal = (derajat + menit / 60 + detik / 3600) * (arah === 'S' || arah === 'W' ? -1 : 1);
  } else {
    throw new Error(`Format "${String(format ?? '')}" tidak dikenal. Pilihan: dms, desimal.`);
  }

  const dms = rangkaiDms(derajat, menit, detik, arah);
  const namaSumbu = sumbuValid === 'lat' ? 'lintang' : 'bujur';
  const teks = [
    '📍 *Konversi Koordinat GPS*', '',
    `◉ DMS : ${dms}`,
    `◉ Desimal : ${desimal6(desimal)}`,
    `◉ Rincian : ${derajat}° ${menit}' ${fmtDetik(detik)}" arah ${arah} (${namaSumbu})`,
    `◉ Desimal ke DMS : ${desimal6(desimal)} → ${dms}`, '',
    '_DMS umum di peta lama & GPS handheld; desimal dipakai Google Maps. Salah satu digit desimal = ±11 meter._',
  ].join('\n');
  return { desimal, dms, derajat, menit, detik, arah, teks };
}

/**
 * Jarak lingkaran besar antara dua titik koordinat (haversine, bumi rata-rata 6.371 km).
 * @param {unknown} lat1 @param {unknown} lon1 @param {unknown} lat2 @param {unknown} lon2
 * @returns {number} jarak km (2 desimal)
 */
export function jarakHaversine(lat1, lon1, lat2, lon2) {
  const p1 = cekRentang(lat1, 'Lintang 1', -90, 90) * DERAJAT_KE_RADIAN;
  const p2 = cekRentang(lat2, 'Lintang 2', -90, 90) * DERAJAT_KE_RADIAN;
  const l1 = cekRentang(lon1, 'Bujur 1', -180, 180) * DERAJAT_KE_RADIAN;
  const l2 = cekRentang(lon2, 'Bujur 2', -180, 180) * DERAJAT_KE_RADIAN;
  const dLat = p2 - p1;
  const dLon = l2 - l1;
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(p1) * Math.cos(p2) * Math.sin(dLon / 2) ** 2;
  return Math.round(2 * JARI_BUMI_KM * Math.asin(Math.sqrt(a)) * 100) / 100;
}

// --- #681 pencatat waypoint perjalanan (persisten per userId, waypoint.json) ---

const waypointStore = new JsonStore({ file: WAYPOINT_DB });
const waypointDb = waypointStore.load();
const simpanWaypoint = () => waypointStore.write(waypointDb);

/** @typedef {{ id: number, nama: string, lat: number, lon: number, keterangan: string, t: number }} EntriWaypoint */

/** @param {unknown} lat @param {unknown} lon @returns {{ lat: number, lon: number }} */
function cekKoordinat(lat, lon) {
  return {
    lat: Math.round(cekRentang(lat, 'Lintang (lat)', -90, 90) * 1e6) / 1e6,
    lon: Math.round(cekRentang(lon, 'Bujur (lon)', -180, 180) * 1e6) / 1e6,
  };
}

/**
 * Tambah waypoint (titik koordinat) perjalanan (maks 100 per pengguna, id otomatis).
 * @param {unknown} userId @param {{ nama?: unknown, lat?: unknown, lon?: unknown, keterangan?: unknown }} [data] @param {{ now?: number }} [opts]
 * @returns {EntriWaypoint}
 */
export function waypointTambah(userId, data = {}, { now = Date.now() } = {}) {
  const id = cekUserId(userId);
  const masukan = data ?? {};
  const nama = String(masukan.nama ?? '').trim();
  if (!nama || nama.length > 40) throw new Error('Nama titik wajib diisi (maks 40 karakter), mis. "Basecamp Suryakencana".');
  const { lat, lon } = cekKoordinat(masukan.lat, masukan.lon);
  const keterangan = String(masukan.keterangan ?? '').trim().slice(0, 120);
  const daftar = waypointDb[id] ?? [];
  if (daftar.length >= MAX_WAYPOINT) {
    throw new Error(`Waypoint penuh (maks ${MAX_WAYPOINT}). Hapus titik lama dulu bila ingin menambah.`);
  }
  /** @type {EntriWaypoint} */
  const entri = {
    id: daftar.reduce((m, e) => Math.max(m, Number(e.id)), 0) + 1,
    nama, lat, lon, keterangan, t: Number(now),
  };
  daftar.push(entri);
  waypointDb[id] = daftar;
  simpanWaypoint();
  return salin(entri);
}

/**
 * Daftar waypoint pengguna, terbaru dulu (array kosong bila belum ada).
 * @param {unknown} userId @returns {EntriWaypoint[]}
 */
export function waypointList(userId) {
  const daftar = waypointDb[cekUserId(userId)] ?? [];
  return salin(daftar).slice().reverse();
}

/**
 * Jarak haversine (km) antara dua waypoint milik pengguna.
 * @param {unknown} userId @param {unknown} idA @param {unknown} idB
 * @returns {{ jarakKm: number, a: EntriWaypoint, b: EntriWaypoint, teks: string }}
 */
export function waypointJarak(userId, idA, idB) {
  const daftar = waypointDb[cekUserId(userId)] ?? [];
  const a = daftar.find((e) => Number(e.id) === Number(idA));
  const b = daftar.find((e) => Number(e.id) === Number(idB));
  if (!a || !b) throw new Error(`Waypoint id ${!a ? String(idA ?? '?') : String(idB ?? '?')} tidak ditemukan. Cek .waypoint list dulu.`);
  const jarakKm = jarakHaversine(a.lat, a.lon, b.lat, b.lon);
  const teks = [
    '📏 *Jarak Antara Waypoint*', '',
    `◉ ${a.nama} → ${b.nama} : *${angka(jarakKm)} km* (garis lurus)`,
    `◉ Koordinat : ${a.lat}, ${a.lon} → ${b.lat}, ${b.lon}`, '',
    '_Garis lurus (haversine) — jalur nyata naik/berkelok biasanya 20-40% lebih panjang._',
  ].join('\n');
  return { jarakKm, a: salin(a), b: salin(b), teks };
}

/**
 * Hapus satu waypoint berdasar id.
 * @param {unknown} userId @param {unknown} idWaypoint
 * @returns {{ dihapus: EntriWaypoint, sisa: number }}
 */
export function waypointHapus(userId, idWaypoint) {
  const id = cekUserId(userId);
  const daftar = waypointDb[id] ?? [];
  const target = daftar.find((e) => Number(e.id) === Number(idWaypoint));
  if (!target) throw new Error(`Waypoint id ${String(idWaypoint ?? '?')} tidak ditemukan. Cek .waypoint list dulu.`);
  const sisa = daftar.filter((e) => e !== target);
  waypointDb[id] = sisa;
  simpanWaypoint();
  return { dihapus: salin(target), sisa: sisa.length };
}

/** Format daftar waypoint untuk dikirim ke chat. @param {EntriWaypoint[]} daftar @returns {string} */
export function formatWaypointList(daftar) {
  if (!daftar || daftar.length === 0) {
    return '📍 *Waypoint Perjalanan*\n\nBelum ada titik. Simpan dengan .waypoint simpan <nama> <lat> <lon>.';
  }
  return [
    '📍 *Waypoint Perjalanan*', '',
    ...daftar.map((e) => `◉ #${e.id} ${e.nama} — ${e.lat}, ${e.lon}${e.keterangan ? ` (${e.keterangan})` : ''}`),
  ].join('\n');
}

// --- #682 panduan cuaca ekstrem saat traveling ---

/** @type {Record<string, any>} */
const CUACA_EKSTREM = {
  banjir: {
    label: 'Banjir',
    sebelum: [
      'Cek status Siaga/Waspada BMKG & BPBD; hindari destinasi dekat sungai saat hujan intens di hulu.',
      'Simpan dokumen, HP, dan power bank di kantong kedap air; kenali jalur evakuasi ke tempat tinggi.',
      'Bawa sandal jeli (bukan sepatu kanvas), senter, dan bekal air bersih 2-3 liter/orang/hari.',
    ],
    saat: [
      'SEGERA pindah ke lantai atas/tempat tinggi — jangan menunggu air setinggi lutut naik lagi.',
      'JANGAN melewati air mengalir setinggi lutut; 15 cm arus deras bisa menyapu orang dewasa.',
      'Hindari kontak air banjir (risiko leptospirosis) dan jangan menyentuh panel listrik/kabel.',
      'Ikuti arahan petugas; dengarkan radio/HP untuk info evakuasi resmi.',
    ],
    sesudah: [
      'Cuci tangan & kaki bersih-bersih setelah kontak air banjir; mandi sabun sebelum makan.',
      'Periksa rumah/kamar: korsleting, gas, retakan dinding, sebelum masuk penuh.',
      'Lapor kerusakan & kebutuhan logistik ke BPBD/petugas setempat; jangan minum air sumbu yang tergenang tanpa direbus.',
    ],
    tandaBahaya: ['Hujan deras >1 jam di hulu sungai', 'Air sungai keruh & level naik cepat', 'Bunyi gemuruh dari arah hulu (ragam flash flood)'],
  },
  angin_kencang: {
    label: 'Angin kencang / puting beliung',
    sebelum: [
      'Pantau peringatan dini BMKG (angin kencang/puting beliung) untuk wilayah tujuan.',
      'Amankan/pindahkan barang ringan, periksa atap & jendela penginapan.',
      'Kenali tempat perlindungan kokoh terdekat; hindari rute lewat hutan bambu/pohon tua.',
    ],
    saat: [
      'Masuk ke bangunan kokoh; jauhi jendela kaca, papan reklame, dan tiang.',
      'Di dalam tenda/perahu: evakuasi ke bangunan beton bila waktu masih cukup.',
      'Bila di jalanan: berlindung dari puing beterbangan, jauhi pohon & kabel listrik.',
      'Bila berkendara: pelankan, pegang setir dua tangan, hindari jembatan & jalur terbuka.',
    ],
    sesudah: [
      'Awasi puing, atap beterbangan, dan kabel putus sebelum keluar.',
      'Cek luka ringan; bantu tetangga/keluarga lalu laporkan kerusakan ke kelurahan/BPBD.',
      'Bersihkan puing bersama-sama — jangan menyentuh kabel yang masih tergantung.',
    ],
    tandaBahaya: ['Langit gelap mendadak dari barat/timur', 'Angin berhenti mendadak setelah kencang (tenang badai)', 'Suara dengung gemuruh (puting beliung mendekat)'],
  },
  hujan_lebat: {
    label: 'Hujan lebat & badai petir',
    sebelum: [
      'Cek prakiraan per jam (BMKG/BMKG Nowcast) sebelum trekking/perjalanan darat.',
      'Bawa jas hujan (bukan payung saat angin), plastik pelindung barang, sepatu anti licin.',
      'Turunkan rencana aktivitas di puncak/bukit terbuka saat ada potensi badai petir.',
    ],
    saat: [
      'Hindari tanah lapang terbuka, pohon tunggal, dan puncak bukit saat petir — cari tempat rendah berpohon rumpun/bangunan.',
      'Jauhi kali, jurang, dan celah air: banjir bandang bisa datang dari hulu saat hujan di sana.',
      'Jangan menyeberangi jalan/sungai yang tergenang; tunggu surut — 30 menit menunggu lebih aman daripada hanyut.',
      'Matikan/masukkan peralatan listrik; di dalam mobil, tetap di dalam (rangka mobil pelindung).',
    ],
    sesudah: [
      'Awas jalan longsor dan aspal runtuh; periksa rute sebalum lanjut berkendara.',
      'Keringkan badan & alat; cari gejala hipotermia ringan (menggigil, bicara pelo).',
      'Rencanakan ulang jadwal — lebih baik berhenti di penginapan daripada meneruskan malam hari.',
    ],
    tandaBahaya: ['Petir menyambar <10 detik setelah guntur (badai tepat di atas)', 'Air kali keruh & naik cepat', 'Suara gemuruh dari hulu (banjir bandang)'],
  },
  gelombang_laut: {
    label: 'Gelombang laut tinggi',
    sebelum: [
      'Cek peringatan gelombang BMKG — kategori Waspada (1,25-2,5 m) & Siaga (>2,5 m) berdampak nyata.',
      'Untuk crossing antarpulau: konfirmasi jadwal kapal & batas aman gelombang dari operator.',
      'Jangan rencanakan snorkeling/diving saat peringatan aktif; musim angin barat (Des-Februari) Laut Jawa kasar.',
    ],
    saat: [
      'Jauhi dermaga, pantai berbatu, dan bibir pantai: gelombang tinggi menyapu hingga 5-10 m dari bibir.',
      'Tunda menyeberang; kapal kecil/ferry bisa berhenti operasi tiba-tiba.',
      'Bila sudah di laut: pakai life jacket, ikuti instruksi nahkoda, pindah ke area bawah kapal bila gelombang menghantam.',
      'Jangan berenang saat ada peringatan — arus balik (rip current) tarik orang ke lepas pantai.',
    ],
    sesudah: [
      'Tunggu penurunan gelombang dikonfirmasi BMKG sebelum aktivitas laut kembali.',
      'Cek kesehatan setelah hanyut/terjebak: hipotermia, tersedot air, luka karang.',
      'Bersihkan perahu/alternatif akomodasi; laporkan kerusakan ke pelabuhan/BPBD.',
    ],
    tandaBahaya: ['Ombak putih besar & laut keruh mendadak', 'Arus tarik kuat dari pantai (rip current)', 'Bendera merah di pantai / sirene penjaga pantai'],
  },
  cuaca_panas: {
    label: 'Cuaca panas ekstrem',
    sebelum: [
      'Cek indeks kepanasan; hindari aktivitas fisik berat pukul 10.00-16.00.',
      'Bawa air 2-3 liter/orang/hari, topi lebar, kacamata hitam, dan sunscreen SPF 30+.',
      'Rencanakan jalur yang banyak titik teduh/indoor; kenali lokasi puskesmas terdekat.',
    ],
    saat: [
      'Minum rutin tiap 15-20 menit — jangan tunggu haus; hindari soda/alkohol.',
      'Tiriskan badan: cari teduh, basahi leher & pergelangan; gunakan payung/topi.',
      'Stop segera bila pusing, mual, jantung berdebar, atau berhenti berkeringat padahal panas → bisa heat stroke.',
      'Jangan tinggalkan anak/hewan di mobil parkir, walau beberapa menit.',
    ],
    sesudah: [
      'Dinginkan badan bertahap, isi elektrolit (oralit/air garam/ES), dan istirahat.',
      'Waspadai gejala berlanjut: lemah, nyeri otot (kram panas), demam → ke fasilitas kesehatan.',
      'Periksa kulit: kemerahan bakar matahari — oles aloe/salep, jangan mengelupas dengan tangan.',
    ],
    tandaBahaya: ['Suhu tubuh >39°C dengan kulit panas & kering', 'Pusing berat, muntah, bicara pelo', 'Berhenti berkeringat padahal cuaca panas'],
  },
};

const DISCLAIMER_CUACA = '_Edukasi umum bergaya sosialisasi BMKG/BPBD — selalu cek peringatan dini resmi BMKG, BPBD, dan petugas setempat; dalam kejadian nyata ikuti instruksi mereka._';

/**
 * Panduan menghadapi cuaca ekstrem saat traveling (SEBELUM/SAAT/SESUDAH).
 * @param {unknown} jenis 'banjir' | 'angin_kencang' | 'hujan_lebat' | 'gelombang_laut' | 'cuaca_panas'
 * @returns {{ jenis: string, label: string, sebelum: string[], saat: string[], sesudah: string[], tandaBahaya: string[], teks: string }}
 */
export function cuacaEkstremPanduan(jenis) {
  const kunci = pilihKunci(jenis, 'jenis cuaca ekstrem', CUACA_EKSTREM);
  const d = CUACA_EKSTREM[kunci];
  const teks = [
    `⛈️ *Panduan Cuaca Ekstrem: ${d.label}*`, '',
    '◉ SEBELUM:',
    ...d.sebelum.map((s) => `  – ${s}`),
    '◉ SAAT KEJADIAN:',
    ...d.saat.map((s) => `  – ${s}`),
    '◉ SESUDAH:',
    ...d.sesudah.map((s) => `  – ${s}`),
    `◉ Tanda bahaya : ${d.tandaBahaya.join('; ')}`, '',
    DISCLAIMER_CUACA,
  ].join('\n');
  return {
    jenis: kunci, label: d.label, sebelum: [...d.sebelum], saat: [...d.saat],
    sesudah: [...d.sesudah], tandaBahaya: [...d.tandaBahaya], teks,
  };
}

// --- #683 checklist perjalanan luar negeri ---

const DISCLAIMER_LUARNEGERI = '_Cek situs kedutaan besar/konsulat negara tujuan & portal resmi imigrasi untuk aturan terbaru (visa, bea cukai, kesehatan) — kebijakan bisa berubah sewaktu-waktu._';

/**
 * Checklist perjalanan luar negeri: dokumen, uang, bekal, teknologi, bea cukai.
 * @param {{ hari?: unknown, negara?: unknown }} [p]
 * @returns {{ hari: number, negara: string, dokumen: string[], uang: string[], bekal: string[], teknologi: string[], tips: string[], teks: string }}
 */
export function luarNegeriChecklist(p = {}) {
  const masukan = p ?? {};
  const hari = cekRentang(masukan.hari ?? 7, 'Lama perjalanan (hari)', 1, 365, { bulat: true });
  const negara = String(masukan.negara ?? '').trim().slice(0, 40);
  const gelar = negara ? ` ke ${negara}` : '';
  const pakaian = Math.min(hari, 7);
  const dokumen = [
    `Paspor berlaku minimal 6 bulan dari tanggal keberangkatan (aturan umum) & masih ada halaman kosong.`,
    'Visa/izin masuk sesuai tujuan: bebas visa, visa on arrival, atau e-visa — cek status warga Indonesia untuk negara tersebut.',
    'Tiket pulang & bukti akomodasi (sering diminta saat check-in imigrasi).',
    'Asuransi perjalanan yang menanggung medis & evakuasi (wajib untuk beberapa negara, mis. Schengen).',
    'Fotokopi/scan paspor, visa, dan asuransi — simpan terpisah dari dokumen asli + salinan di cloud.',
    'Surat izin/surat sehat bila perlu: bepergian dengan anak tanpa satu orang tua, membawa obat resep, atau sehat keberangkatan.',
  ];
  const uang = [
    'Kartu kredit/debit internasional yang sudah diaktifkan untuk transaksi luar negeri & online.',
    'Uang tunai mata uang tujuan (atau USD sebagai cadangan umum) ±USD 50-100/hari untuk jajan, taksi, dan tip.',
    'Dollar/equivalent kecil untuk biaya bandara: kereta, troli, dan airport tax lokal.',
    'Catat kode negara & nomor blokir darurat bank — bila kartu hilang bisa langsung diblokir.',
  ];
  const bekal = [
    `Pakaian ±${pakaian} set (cuci di tempat bila lebih lama) + satu set hangat walau tujuan tropis (AC pesawat/bandara dingin).`,
    'Obat pribadi + obat dasar: paracetamol, obat mag, plester, oralit; obat resep tetap dalam kemasan + surat dokter.',
    'Toiletries ukuran kabin (≤100 ml/fluida), flight pouch: masker, tusuk gigi, lip balm, dan botol minum kosong untuk refill.',
    'Makanan ringan & snack (biskuit, energi bar) untuk delay atau transit panjang.',
  ];
  const teknologi = [
    'Adaptor steker sesuai negara tujuan (cek tipe colokan A/B/C/F/G/I) — bila perlu + universal.',
    'Power bank ≤100 Wh dalam kabin (balkon kargo dilarang) + kabel & charger multi-port.',
    'SIM/roaming: eSIM lokal, SIM bandara, atau paket roaming operator Indonesia — aktifkan sebelum berangkat.',
    'Unduh peta offline, aplikasi transport lokal, dan Google Translate bahasa tujuan sebelum terbang.',
  ];
  const tips = [
    'Isi kartu pabean (customs declaration) digital bila negara memintanya — jangan bawa barang terlarang: narkotika, senjata, produk hewan/tumbuhan dilindungi.',
    'Deklarasi uang: membawa >USD 10.000 (atau setara) umumnya wajib dilaporkan masuk/keluar negara.',
    'Batas duty-free belanja biasanya alkohol 1 L, rokok 200 batang (berbeda tiap negara) — lebih dari itu wajib dilaporkan & kena pajak.',
    'Simpan boarding pass & nota belanja untuk pemeriksaan saat pulang.',
  ];
  const teks = [
    `✈️ *Checklist Perjalanan Luar Negeri${gelar} (${hari} hari)*`, '',
    '◉ *Dokumen:*',
    ...dokumen.map((s) => `  – ${s}`),
    '◉ *Uang:*',
    ...uang.map((s) => `  – ${s}`),
    '◉ *Bekal:*',
    ...bekal.map((s) => `  – ${s}`),
    '◉ *Teknologi:*',
    ...teknologi.map((s) => `  – ${s}`),
    '◉ *Tips bea cukai & deklarasi:*',
    ...tips.map((s) => `  – ${s}`), '',
    DISCLAIMER_LUARNEGERI,
  ].join('\n');
  return { hari, negara, dokumen, uang, bekal, teknologi, tips, teks };
}

// --- #684 panduan etika berkunjung ke tempat ibadah & kampung adat ---

/** @type {Record<string, any>} */
const ETIKA = {
  masjid: {
    label: 'Masjid / musala',
    pakaian: 'Menutup aurat: kemeja/kaos berlengan, celana panjang; wanita berkerudung & gamis longgar. Sediakan mukena/roboh yang biasa dipinjamkan di masjid besar.',
    perilaku: 'Cuci kaki/take wudhu bila masuk area salat, bisu atau berbicara pelan, jangan menyeberang di depan orang yang sedang salat, letakkan alas duduk saat di area karpet.',
    foto: 'Boleh untuk arsitektur; hindari memotret orang yang sedang salat tanpa izin dan jangan gunakan flash saat khusyuk.',
    persembahan: 'Tidak wajib; sedekah/infak lewat kotak amal diizinkan untuk merawat masjid.',
  },
  gereja: {
    label: 'Gereja',
    pakaian: 'Pakaian sopan berlengan & berbawah panjang (kaus kaki/sepatu wajar); hindari mini skirt/atasan tipis saat kebaktian.',
    perilaku: 'Duduk saat jemaat duduk, ikuti hening saat doa/renungan; pengunjung non-jemaat boleh duduk saja, tidak diwajibkan ikut gerakan/nyanyian.',
    foto: 'Tanyakan petugas; dilarang saat kebaktian/ritus sakral, jangan memotret altar/persembahan dari dekat tanpa izin.',
    persembahan: 'Opsional; banyak gereja menyediakan kotak persembahan untuk pengunjung yang ingin berpartisipasi.',
  },
  pura: {
    label: 'Pura (Bali)',
    pakaian: 'WAJIB kain sarung + selendang (sash) — biasa disewakan/dipinjamkan di pintu masuk; bahu & lutut tertutup, jangan memakai kain dari mayat/kain batik terlarang.',
    perilaku: 'Jangan masuk jeroan (area utama) saat ada upacara kecuali diundang, jangan berdiri lebih tinggi dari pemangku & altar (palinggih), wanita haid tidak boleh masuk area suci (aturan adat).',
    foto: 'Boleh di pelataran luar; jangan memotret barisan umat/pemangku dari dekat saat upacara & jangan majang kamera di atas palinggih (altar).',
    persembahan: 'Tidak diwajibkan; bila ingin, masukkan donasi ke kotak atau beli canang kecil di kantin; jangan menginjak/kendaraan di atas canang di jalan.',
  },
  vihara: {
    label: 'Vihara (Buddha)',
    pakaian: 'Pakaian sopan tertutup, buang alas kaki sebelum masuk ruang pemujaan.',
    perilaku: 'Duduk bersila, punggung jangan menghadap arca Buddha, jangan menunjuk arca dengan satu jari (gunakan seluruh tangan kanan bila perlu), hening di area meditasi.',
    foto: 'Biasanya boleh di area umum, larang memotret biksu saat meditasi/upacara tanpa izin; tidak memotret dengan punggung membelakangi altar.',
    persembahan: 'Bisa membawa bunga, dupa, atau lilin kecil untuk ditempatkan di meja persembahan; donasi sukarela.',
  },
  klenteng: {
    label: 'Klenteng (Konghucu/Taoisme)',
    pakaian: 'Pakaian sopan; tidak ada aturan khusus ketat, tapi hindari baju jalanan yang terlalu terbuka.',
    perilaku: 'Di beberapa klenteng masuk lewat pintu sisi (jangan lewat pintu utama), gunakan tangan kanan saat membakar dupa, jangan berdiri tepat di tengah pintu.',
    foto: 'Umumnya bebas di pelataran; tanyakan petugas untuk ruang altar utama & saat upacara ciamci/giam.',
    persembahan: 'Boleh membawa buah/dupa; jangan membawa babi/alkohol di klenteng tertentu (sesuaikan aturan tiap klenteng).',
  },
  kampung_adat: {
    label: 'Kampung adat (mis. Tenganan, Baduy, Kampung Naga)',
    pakaian: 'Ikuti aturan adat: beberapa kampung melarang celana jins/pakaian ketat/warna terang — tanya pemandu lokal sebelum masuk.',
    perilaku: 'Ditemani pemandu/petugas adat, hormati larangan (mis. kamera, rok barat, masuk rumah tertentu), jangan menginjak tanah sawah/petilasan tanpa izin.',
    foto: 'WAJIB izin dulu — banyak kampung adat melarang kamera/profesional; kamera drone hampir selalu dilarang.',
    persembahan: 'Bayar ijin masuk/kontribusi ke pengelola adat sesuai tarif resmi; jangan memberi uang/kembalikan barang secara langsung ke perorangan bila adat melarang.',
  },
};

const DISCLAIMER_ETIKA = '_Aturan bisa berbeda antartempat & antarupacara — tanyakan penjaga/pemandu lokal bila ragu. Tujuan kami edukasi hormat, bukan menggantikan aturan resmi setiap lembaga/lembaga adat._';

/**
 * Panduan etika berkunjung ke tempat ibadah & kampung adat.
 * @param {unknown} tempat 'masjid' | 'gereja' | 'pura' | 'vihara' | 'klenteng' | 'kampung_adat'
 * @returns {{ tempat: string, label: string, pakaian: string, perilaku: string, foto: string, persembahan: string, teks: string }}
 */
export function etikaKunjungan(tempat) {
  const kunci = pilihKunci(tempat, 'jenis tempat ibadah/adat', ETIKA);
  const d = ETIKA[kunci];
  const teks = [
    `🙏 *Etika Berkunjung: ${d.label}*`, '',
    `◉ Pakaian : ${d.pakaian}`,
    `◉ Perilaku : ${d.perilaku}`,
    `◉ Foto : ${d.foto}`,
    `◉ Persembahan/sumbangan : ${d.persembahan}`, '',
    DISCLAIMER_ETIKA,
  ].join('\n');
  return { tempat: kunci, label: d.label, pakaian: d.pakaian, perilaku: d.perilaku, foto: d.foto, persembahan: d.persembahan, teks };
}

// --- #675 panduan track hiking vs trail run ---

/** @type {Record<string, any>} */
const TRAIL = {
  hiking: {
    label: 'Hiking (mendaki santai)',
    perlengkapan: [
      'Sepatu hiking bertekstur (grip) + kaus kaki trekking, bila berat tas >5 kg pakai boots pendukung pergelangan.',
      'Daypack 20-35 L: jaket hujan, perlengkapan tidur/camping bila menginap, kompor kecil.',
      'Navigasi: peta/offline map, kompas, headlamp + power bank; bila jalur asing: GPS tracker/GSM kecil.',
      'Air 2-3 L + makanan padat energi (roti, pisang, energi gell).',
    ],
    teknik: [
      'Ayunan kaki pendek & stabil, ucapkan konservasi energi: jalan cepat jangan lari, atur napas 4 langkah tarik/4 buang.',
      'Turunan: lutut sedikit menekuk, gunakan tongkat trekking; jangan menghentak — lutut kena 3x beban badan.',
      'Istirahat 5-10 menit tiap 1 jam; makan kecil-kecil daripada sekali banyak.',
    ],
    keamanan: [
      'Dampingi minimal 1 buddy; informasi jalur & estimasi turun ke keluarga/kontak darurat.',
      'Mulai pagi (sebelum 07.00) agar turun sebelum gelap; patuhi batas waktu di pos.',
      'Kabut = berhenti & tunggu, jangan memaksa maju tanpa jalur jelas.',
    ],
  },
  trail_run: {
    label: 'Trail running',
    perlengkapan: [
      'Sepatu trail run: ringan, grip agresif, drop rendah; kaus kaki anti gesek.',
      'Vest hydration 5-10 L dengan soft flask / bladder 1,5-2 L + gels/snack cepat.',
      'Jaket windproof ringan, topi, sunglasses; bawa race bib bila ikut event.',
      'Waktu & navigasi: GPS watch / aplikasi trail (baca jalur di layar kecil), whistle kecil.',
    ],
    teknik: [
      'Langkah pendek & frekuensi tinggi (cadence ±170-180), badan sedikit condong ke depan.',
      'Naikan: power hike (jalan cepat) di tanjakan tajam — lari justru boros energi.',
      'Turunan teknis: mata lihat 2-3 m di depan, langkah lebar saat berumput/batu licin.',
    ],
    keamanan: [
      'Jangan run sendirian di jalur baru; beri tahu rute & estimasi durasi ke orang terdekat.',
      'Kenali tanda hipotermia & dehidrasi — trail run sering underestimasi cuaca berubah.',
      'Patuhi sirkuit/event marshal; jalur wild (bukan event) wajib bawa ponsel + saldo pulsa.',
    ],
  },
};

const DISCLAIMER_TRAIL = '_Rute & kondisi jalur berubah — cek info komunitas/HPA pengelola gunung terbaru, dan selalu bawa perlengkapan dasar walau jarak dekat._';

/**
 * Panduan jalur outdoor: hiking santai vs trail running.
 * @param {unknown} [jenis] 'hiking' | 'trail_run'
 * @returns {{ jenis: string, label: string, perlengkapan: string[], teknik: string[], keamanan: string[], teks: string }}
 */
export function trailPanduan(jenis = 'hiking') {
  const kunci = pilihKunci(jenis ?? 'hiking', 'jenis aktivitas trail', TRAIL);
  const d = TRAIL[kunci];
  const lain = kunci === 'hiking' ? 'trail_run' : 'hiking';
  const teks = [
    `⛰️ *Panduan ${d.label}*`, '',
    '◉ *Perlengkapan:*',
    ...d.perlengkapan.map((s) => `  – ${s}`),
    '◉ *Teknik:*',
    ...d.teknik.map((s) => `  – ${s}`),
    '◉ *Keamanan:*',
    ...d.keamanan.map((s) => `  – ${s}`), '',
    `_Beda inti hiking vs trail run: hiking menekan daya tahan & beban (camping gear), trail run menekan kecepatan & agility — coba juga .trail ${lain}._`, '',
    DISCLAIMER_TRAIL,
  ].join('\n');
  return { jenis: kunci, label: d.label, perlengkapan: [...d.perlengkapan], teknik: [...d.teknik], keamanan: [...d.keamanan], teks };
}

// --- helper pendukung: index kenyamanan cuaca (heat index sederhana) ---

/** Kategori risiko berdasarkan heat index (°C), ambang NOAA. */
const KATEGORI_HEAT = [
  { dari: 39.5, kategori: 'bahaya ekstrem', pesan: 'heat stroke sangat mungkin — batalkan aktivitas fisik luar ruangan.' },
  { dari: 32.3, kategori: 'bahaya', pesan: 'kram panas & heat exhaustion mungkin; hindari aktivitas fisik berat siang hari.' },
  { dari: 26.8, kategori: 'hati-hati', pesan: 'lelah lebih cepat; rutin minum, pakai topi, cari teduh.' },
  { dari: -Infinity, kategori: 'aman', pesan: 'kondisi nyaman untuk aktivitas luar ruangan.' },
];

/**
 * Index kenyamanan cuaca (heat index sederhana, regresi Rothfusz NOAA).
 * Bila suhu < 26°C, index = suhu (tidak ada beban panas berarti).
 * @param {{ suhu?: unknown, kelembapan?: unknown }} p suhu °C (-10..55), kelembapan % (0..100)
 * @returns {{ suhu: number, kelembapan: number, heatIndexC: number, kategori: string, pesan: string, teks: string }}
 */
export function cuacaMini(p = {}) {
  const masukan = p ?? {};
  const suhu = cekRentang(masukan.suhu, 'Suhu (°C)', -10, 55);
  const rh = cekRentang(masukan.kelembapan, 'Kelembapan (%)', 0, 100);
  let heatIndexC = suhu;
  if (suhu >= 26) {
    const t = suhu * 9 / 5 + 32;
    let hi = -42.379 + 2.04901523 * t + 10.14333127 * rh - 0.22475541 * t * rh
      - 6.83783e-3 * t * t - 5.481717e-2 * rh * rh + 1.22874e-3 * t * t * rh
      + 8.5282e-4 * t * rh * rh - 1.99e-6 * t * t * rh * rh;
    if (rh < 13 && t >= 80 && t <= 112) hi -= (13 - rh) / 4 * Math.sqrt((17 - Math.abs(t - 95)) / 17);
    if (rh > 85 && t >= 80 && t <= 87) hi += (rh - 85) / 10 * ((87 - t) / 5);
    heatIndexC = Math.round(((hi - 32) * 5 / 9) * 10) / 10;
  }
  const k = KATEGORI_HEAT.find((x) => heatIndexC >= x.dari) ?? KATEGORI_HEAT[KATEGORI_HEAT.length - 1];
  const teks = [
    '🌡️ *Index Kenyamanan Cuaca*', '',
    `◉ Suhu : ${angka(suhu, 1)}°C, kelembapan ${angka(rh, 0)}%`,
    `◉ Terasa seperti : *${angka(heatIndexC, 1)}°C*`,
    `◉ Kategori : ${k.kategori} — ${k.pesan}`, '',
    '_Heat index sederhana (regresi Rothfusz NOAA) — sensasi panas tiap orang beda; cuaca nyata tetap cek BMKG._',
  ].join('\n');
  return { suhu, kelembapan: rh, heatIndexC, kategori: k.kategori, pesan: k.pesan, teks };
}
