// Fitur rumah & dapur (lokal, tanpa jaringan): stok bahan + kedaluwarsa (#211),
// belanja (#212), meal planner (#213), konversi takaran (#214), katering (#215),
// tips simpan (#216), tanam (#217), hama (#218), pakan ternak (#219), akua (#220).
// Dipakai command .dapur / .belanja / .meal / .masak / .katering / .simpan /
// .tanam / .hama / .pakan / .akua.

import { randomUUID } from 'node:crypto';
import { DAPUR_DB, BELANJA_DB } from '../paths.js';
import { JsonStore } from '../infrastructure/storage/json-store.js';

const DAY_MS = 86_400_000;
const WIB_OFFSET_MS = 7 * 60 * 60_000;

export const DAPUR_MAX = 80;
export const BELANJA_MAX = 60;
export const PAKAN_JUMLAH_MAX = 10_000;

// ── Helper ─────────────────────────────────────────────────────────────────

function buatStore(file) {
  const store = new JsonStore({ file });
  const db = store.load();
  return { db, save: () => store.write(db) };
}

function wibToday(now = Date.now()) {
  const d = new Date(now + WIB_OFFSET_MS);
  const mm = String(d.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(d.getUTCDate()).padStart(2, '0');
  return `${d.getUTCFullYear()}-${mm}-${dd}`;
}

function rupiah(n) {
  return `Rp ${Math.round(n).toLocaleString('id-ID')}`;
}

function angkaInt(nilai, pesan, min, max) {
  const n = Math.round(Number(nilai));
  if (!Number.isFinite(n) || n < min || n > max) throw new Error(pesan);
  return n;
}

function unikId(items, prefix, len) {
  const ada = new Set(items.map((r) => r.id));
  let id = `${prefix}-${randomUUID().slice(0, len)}`;
  while (ada.has(id)) id = `${prefix}-${randomUUID().slice(0, len)}`;
  return id;
}

function norm(teks) {
  return String(teks ?? '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}

function bulat(nilai, desimal) {
  return Number(nilai.toFixed(desimal));
}

/** Fisher–Yates dengan sumber acak ter-inject agar kombinasi bisa direproduksi. */
function acakUrut(arr, rand) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    const t = a[i];
    a[i] = a[j];
    a[j] = t;
  }
  return a;
}

/** Cari bank-array: persis dulu, lalu substring dua arah (huruf bebas). */
function cariBanks(bank, q) {
  if (!q) return null;
  const sama = (t) => norm(t.nama ?? t.bahan) === q;
  const mirip = (t) => {
    const k = norm(t.nama ?? t.bahan);
    return k.includes(q) || q.includes(k);
  };
  return bank.find(sama) || bank.find(mirip) || null;
}

// ── Tipe ───────────────────────────────────────────────────────────────────
/** @typedef {{ id: string, nama: string, jumlah: number, satuan: string, kedaluwarsa: string | null, ts: number, sisaHari?: number | null }} ItemDapur */
/** @typedef {ItemDapur & { status: 'lewat' | 'hari ini' | 'segera' }} ItemDapurKedaluwarsa */
/** @typedef {{ id: string, item: string, qty: number, harga: number, dibeli: boolean, ts: number }} ItemBelanja */
/** @typedef {ItemBelanja & { totalCek: number }} HasilBelanjaCek */
/** @typedef {{ hari: number, sarapan: string, siang: string, malam: string, biayaHari: number }} HariMeal */
/** @typedef {{ gaya: 'hemat' | 'standar' | 'sehat', porsi: number, jadwal: HariMeal[], biayaPerPorsi: number, totalMinggu: number }} RencanaMeal */
/** @typedef {{ jumlah: number, dari: string, ke: string, hasil: number }} HasilKonversi */
/** @typedef {{ paket: string, label: string, orang: number, box: number, perBox: number, diskon: number, potongan: number, total: number }} HasilKatering */
/** @typedef {{ bahan: string, simpan: string, masaSimpan: string, hatiHati?: string }} TipSimpan */
/** @typedef {{ nama: string, masaPanen: string, cara: string, media: string, siramPerHari: number, musim: 'hujan' | 'kemarau' | 'keduanya' }} Tanaman */
/** @typedef {{ nama: string, gejala: string, penanganan: string[], pencegahan: string }} Hama */
/** @typedef {{ jenis: string, jumlah: number, bobotKg: number | null, perHari: number, perBulan: number, hargaKg: number, biayaEstimasi: number }} HasilPakan */
/** @typedef {{ suhu: [number, number], ph: [number, number], oksigen: string, padatTebar: string, catatan: string }} DataAkua */

// ── Bank data ──────────────────────────────────────────────────────────────

/** @typedef {{ nama: string, gaya: 'hemat' | 'standar' | 'sehat', biaya: number }} MenuMakan */

/** Bank menu Indonesia; biaya = estimasi rupiah per porsi. @type {MenuMakan[]} */
const BANK_MENU = [
  { nama: 'bubur ayam', gaya: 'hemat', biaya: 6_000 },
  { nama: 'nasi goreng telur', gaya: 'hemat', biaya: 7_000 },
  { nama: 'mi goreng telur', gaya: 'hemat', biaya: 6_500 },
  { nama: 'nasi pecel', gaya: 'hemat', biaya: 8_000 },
  { nama: 'telur dadar + nasi', gaya: 'hemat', biaya: 7_000 },
  { nama: 'tahu tempe + nasi', gaya: 'hemat', biaya: 6_000 },
  { nama: 'sayur sop + nasi', gaya: 'hemat', biaya: 6_500 },
  { nama: 'bihun kuah ayam', gaya: 'hemat', biaya: 7_000 },
  { nama: 'nasi ayam geprek', gaya: 'standar', biaya: 15_000 },
  { nama: 'nasi rendang', gaya: 'standar', biaya: 20_000 },
  { nama: 'nasi ayam bakar', gaya: 'standar', biaya: 18_000 },
  { nama: 'nasi ikan kembung', gaya: 'standar', biaya: 14_000 },
  { nama: 'nasi rawon', gaya: 'standar', biaya: 20_000 },
  { nama: 'soto ayam', gaya: 'standar', biaya: 15_000 },
  { nama: 'nasi campur lauk', gaya: 'standar', biaya: 16_000 },
  { nama: 'mi ayam bakso', gaya: 'standar', biaya: 13_000 },
  { nama: 'nasi gudeg', gaya: 'standar', biaya: 15_000 },
  { nama: 'oatmeal pisang', gaya: 'sehat', biaya: 10_000 },
  { nama: 'salad ayam panggang', gaya: 'sehat', biaya: 18_000 },
  { nama: 'nasi merah pepes ikan', gaya: 'sehat', biaya: 19_000 },
  { nama: 'sup sayur telur rebus', gaya: 'sehat', biaya: 11_000 },
  { nama: 'nasi merah ayam kukus', gaya: 'sehat', biaya: 20_000 },
  { nama: 'tumis tahu sayur', gaya: 'sehat', biaya: 12_000 },
  { nama: 'ikan kukus lalapan', gaya: 'sehat', biaya: 21_000 },
];

/** @type {Record<string, number>} Satuan volume → mililiter. */
const TAKARAN_VOLUME_ML = { ml: 1, sdt: 5, sdm: 15, 'fl oz': 30, gelas: 200, cangkir: 240, liter: 1000 };
/** @type {Record<string, number>} Satuan berat → gram. */
const TAKARAN_BERAT_G = { gram: 1, ons: 100, pon: 500, kg: 1000 };
/** @type {Record<string, number>} Gram per 1 cangkir (240 ml) per bahan. */
const TAKARAN_BAHAN_G = { terigu: 120, gula: 200, beras: 180, air: 240, minyak: 220 };
const ALIAS_SATUAN = { 'sendok makan': 'sdm', 'sendok teh': 'sdt', floz: 'fl oz', 'fl-oz': 'fl oz', kilogram: 'kg', kilo: 'kg', gr: 'gram', g: 'gram', l: 'liter' };

/** @typedef {{ label: string, harga: number, isi: string }} PaketKatering */

/** @type {Record<string, PaketKatering>} Harga per box per orang. */
const BANK_KATERING = {
  hemat: { label: 'Hemat', harga: 18_000, isi: 'Nasi, ayam goreng, tumis sayur, sambal, kerupuk' },
  standar: { label: 'Standar', harga: 25_000, isi: 'Nasi, ayam bakar, telur balado, capcay, buah potong' },
  premium: { label: 'Premium', harga: 35_000, isi: 'Nasi, rendang daging, ayam goreng, sayur nangka, buah, es teh' },
};

/** @type {TipSimpan[]} */
const BANK_TIPS = [
  { bahan: 'beras', simpan: 'Wadah kedap rapat di tempat kering sejuk; taruh daun salam atau kapur barus untuk tolak kutu.', masaSimpan: '6-12 bulan', hatiHati: 'Jangan disimpan di kulkas — lembap saat dikeluarkan dan cepat apek.' },
  { bahan: 'cabai', simpan: 'Simpan utuh tanpa dicuci di kulkas berbungkus kertas, atau bekukan; sisa banyak bisa dijemur jadi cabai kering.', masaSimpan: '1-2 minggu kulkas, 6 bulan freezer', hatiHati: 'Cabai basah cepat busuk — cuci sebelum dipakai, bukan sebelum disimpan.' },
  { bahan: 'bawang', simpan: 'Keranjang terbuka atau tempat teduh beraliran udara, jangan masuk kulkas.', masaSimpan: '1-2 bulan', hatiHati: 'Bawang yang sudah dikupas harus di wadah tertutup di kulkas, maks 3 hari.' },
  { bahan: 'kentang', simpan: 'Tempat gelap, sejuk, dan berventilasi; jangan dalam plastik rapat.', masaSimpan: '2-3 minggu', hatiHati: 'Kentang bertunas atau berwarna hijau jangan dimakan.' },
  { bahan: 'telur', simpan: 'Ujung tumpul ke atas di wadah telur pada kulkas.', masaSimpan: '3-4 minggu', hatiHati: 'Jangan cuci telur sebelum disimpan — lapisan pelindung alaminya hilang.' },
  { bahan: 'tahu', simpan: 'Rendam air bersih di wadah, simpan di kulkas, ganti air tiap hari.', masaSimpan: '2-3 hari', hatiHati: 'Tahu berlendir atau berbau asam sudah tidak layak dimakan.' },
  { bahan: 'tempe', simpan: 'Bungkus kertas di kulkas bagian pendingin, atau bekukan untuk jangka panjang.', masaSimpan: '3-5 hari kulkas, 1 bulan freezer', hatiHati: 'Tempe cokelat pekat berbau ammonia sudah terlalu lama difermentasi.' },
  { bahan: 'ikan', simpan: 'Bersihkan dan buang isi perut, bekukan dalam wadah atau plastik rapat.', masaSimpan: '1 hari kulkas, 2-3 bulan freezer', hatiHati: 'Bakteri ikan mudah pindah ke makanan lain — pisahkan wadahnya.' },
  { bahan: 'ayam', simpan: 'Bagian paling dingin kulkas bila dipakai ≤ 2 hari, sisanya langsung dibekukan.', masaSimpan: '1-2 hari kulkas, 2-6 bulan freezer', hatiHati: 'Jangan mencairkan lalu membekukan ulang ayam mentah.' },
  { bahan: 'daging', simpan: 'Bagi porsi sebelum dibekukan agar tidak perlu mencairkan semuanya sekaligus.', masaSimpan: '3-5 hari kulkas, 3-12 bulan freezer', hatiHati: 'Daging berbau tajam dan permukaannya lengket sudah basi.' },
  { bahan: 'sayur mayur', simpan: 'Jangan dicuci dulu; simpan di kulkas dengan kertas atau kantong berlubang.', masaSimpan: '3-7 hari', hatiHati: 'Sayur lembap cepat busuk — keringkan permukaan sebelum disimpan.' },
  { bahan: 'pisang', simpan: 'Gantung di suhu ruang; pisahkan dari tandan saat mulai matang, yang lewat matang bisa dibekukan untuk smoothie.', masaSimpan: '3-7 hari', hatiHati: 'Etilen pisang mempercepat pematangan buah lain — jauhkan yang belum mau dimatangkan.' },
  { bahan: 'mangga', simpan: 'Matangkan di suhu ruang dibungkus kertas; setelah matang pindah ke kulkas.', masaSimpan: '3-5 hari setelah matang', hatiHati: 'Mangga yang didinginkan sebelum matang tidak akan lanjut matang.' },
  { bahan: 'santan', simpan: 'Masak sampai mendidih, dinginkan, simpan tertutup di kulkas; sisanya dibekukan.', masaSimpan: '2-3 hari kulkas, 1-2 bulan freezer', hatiHati: 'Santan mentah mudah basi — jangan biarkan di suhu ruang lebih dari 4 jam.' },
  { bahan: 'kecap', simpan: 'Tutup rapat di tempat sejuk; kulkas mencegah berjamur setelah dibuka.', masaSimpan: '3-6 bulan setelah dibuka', hatiHati: 'Pakai sendok yang kering — air masuk membuat kecap berjamur.' },
  { bahan: 'minyak', simpan: 'Tutup rapat di tempat sejuk dan gelap; saring sisa gorengan sebelum disimpan ulang.', masaSimpan: '3 bulan; minyak goreng ulang maks 2-3 kali', hatiHati: 'Minyak yang menghitam dan berbau tengik harus dibuang.' },
  { bahan: 'tepung', simpan: 'Wadah kedap rapat di lemari kering; masukkan daun salam untuk tolak kutu.', masaSimpan: '8-12 bulan', hatiHati: 'Tepung bergerindil atau berbau apek sudah tidak layak.' },
  { bahan: 'kopi', simpan: 'Wadah kedap rapat di suhu ruang, jauh dari cahaya dan panas.', masaSimpan: '2-4 minggu setelah dibuka', hatiHati: 'Kopi menyerap aroma — jauhkan dari bau makanan lain.' },
];

/** @type {Tanaman[]} */
const BANK_TANAM = [
  { nama: 'cabai', masaPanen: '70-90 hari setelah semai', cara: 'Semai benih di tray 5-7 hari, pindah ke polybag/bedengan saat berdaun 4.', media: 'Tanah gembur + pupuk kandang, pH 6-7', siramPerHari: 2, musim: 'keduanya' },
  { nama: 'tomat', masaPanen: '60-80 hari setelah semai', cara: 'Semai di tray, pindah saat setinggi 10-15 cm, pasang ajir sejak awal.', media: 'Polybag besar atau tanah gembur kaya bahan organik', siramPerHari: 2, musim: 'kemarau' },
  { nama: 'bayam', masaPanen: '25-30 hari setelah semai', cara: 'Tabur benih langsung di bedengan, jarangkan setelah 2 minggu.', media: 'Bedengan tanah gembur subur, terbuka', siramPerHari: 2, musim: 'hujan' },
  { nama: 'kangkung', masaPanen: '20-25 hari setelah semai', cara: 'Tabur benih langsung; bisa darat maupun rawa dangkal.', media: 'Tanah lembap atau media rawa', siramPerHari: 2, musim: 'keduanya' },
  { nama: 'sawi', masaPanen: '30-40 hari setelah semai', cara: 'Semai lalu pindah berjarak 20 cm; siram rutin agar daun tetap renyah.', media: 'Tanah gembur kaya kompos', siramPerHari: 2, musim: 'keduanya' },
  { nama: 'bawang merah', masaPanen: '60-90 hari', cara: 'Tanam umbi langsung berjarak 15 cm dengan kuncup menghadap atas.', media: 'Tanah gembur berpasir, tidak becek', siramPerHari: 1, musim: 'kemarau' },
  { nama: 'jahe', masaPanen: '8-10 bulan', cara: 'Tanam rimpang muda berjarak 30 cm pada naungan tipis.', media: 'Tanah gembur hangat, banyak bahan organik', siramPerHari: 1, musim: 'hujan' },
  { nama: 'kunyit', masaPanen: '7-9 bulan', cara: 'Tanam rimpang segar berjarak 30-40 cm, tutup mulsa jerami.', media: 'Lempung berpasir subur', siramPerHari: 1, musim: 'hujan' },
  { nama: 'lidah buaya', masaPanen: '6-8 bulan sampai daun siap panen', cara: 'Tanam anakan berjarak 40 cm, hindari genangan air.', media: 'Media porous: sekam bakar + kompos, pot berdrainase', siramPerHari: 1, musim: 'kemarau' },
  { nama: 'kemangi', masaPanen: '30-40 hari setelah semai', cara: 'Semai lalu pindah berjarak 25 cm; cubek pucuk agar rimbun.', media: 'Pot 20 cm atau tanah gembur, matahari penuh', siramPerHari: 1, musim: 'kemarau' },
  { nama: 'seledri', masaPanen: '70-90 hari setelah semai', cara: 'Semai tray 3-4 minggu, pindah berjarak 15 cm.', media: 'Tanah lembap kaya kompos, naungan tipis', siramPerHari: 2, musim: 'hujan' },
  { nama: 'timun', masaPanen: '35-50 hari setelah semai', cara: 'Semai lalu tanam berjarak 40 cm dengan ajir atau tutur.', media: 'Tanah gembur subur, bebas genangan', siramPerHari: 2, musim: 'hujan' },
  { nama: 'lobak', masaPanen: '40-60 hari setelah semai', cara: 'Tabur langsung, jarangkan saat tinggi 5 cm; tanah dikocok dalam agar akar lurus.', media: 'Tanah gembur dalam berpasir', siramPerHari: 1, musim: 'hujan' },
  { nama: 'pepaya', masaPanen: '6-9 bulan mulai panen', cara: 'Semai benih, tanam berjarak 2-3 m di tanah tidak becek.', media: 'Tanah gembur berdrainase baik', siramPerHari: 1, musim: 'kemarau' },
];

/** @type {Hama[]} */
const BANK_HAMA = [
  { nama: 'kutu daun', gejala: 'Daun keriting, menguning, dan lengket karena madu kutu; tunjok kerdil.', penanganan: ['Semprot air sabun (1 sdm sabun cuci per liter) pagi atau sore.', 'Semprot pestisida nabati mimba atau bawang putih bila padat.'], pencegahan: 'Tanam bunga refugia, kendalikan populasi semut, dan pangkas tunjok sakit.' },
  { nama: 'thrips', gejala: 'Bintik perak di daun, daun keriting, kuncup rontok sebelum mekar.', penanganan: ['Semprot pestisida nabati bawang putih + cabai.', 'Pasang perangkap lem biru atau kuning.'], pencegahan: 'Sanitasi sisa tanaman dan hindari tanam terlalu rapat.' },
  { nama: 'ulat grayak', gejala: 'Daun berlubang besar, kotoran ulat menumpuk, serangan berpindah cepat.', penanganan: ['Racik manual ulat dan telurnya tiap pagi.', 'Semprot Bacillus thuringiensis atau pestisida nabati nimba.'], pencegahan: 'Pasang perangkap lampu malam dan rotasi tanaman tiap musim.' },
  { nama: 'tungau', gejala: 'Daun mengikal keperakan dengan sarang halus di bawah daun.', penanganan: ['Semprot air pada pagi hari untuk menekan populasi.', 'Gunakan mitisida atau semprotan mimba bila parah.'], pencegahan: 'Jaga kelembapan stabil dan buang daun yang terinfeksi.' },
  { nama: 'wereng', gejala: 'Tanaman kering seperti terbakar dari ujung daun; wereng berkerumun di pangkal batang.', penanganan: ['Atur jarak tanam agar sirkulasi udara baik.', 'Semprot insektisida sesuai dosis bila populasi tinggi.'], pencegahan: 'Pakai varietas tahan wereng dan tanam serempak satu kawasan.' },
  { nama: 'pengorok daun', gejala: 'Jalur putih berkelok di dalam jaringan daun seperti lorong gambar.', penanganan: ['Buang dan bakar daun yang berlorong.', 'Pasang perangkap lem kuning.'], pencegahan: 'Rotasi tanaman dan sanitasi gulma di sekitar kebun.' },
  { nama: 'bercak daun', gejala: 'Bintik cokelat kering berpinggir kuning yang meluas, mulai dari daun tua.', penanganan: ['Pangkas daun sakit, jangan dijadikan mulsa.', 'Semprot fungisida tembaga bila menyebar.'], pencegahan: 'Jangan menyiram dari atas daun dan beri jarak tanam cukup.' },
  { nama: 'layu fusarium', gejala: 'Daun menguning dan layu sebelah meski tanah basah; pangkal batang kecokelatan.', penanganan: ['Cabut tanaman sakit beserta akar dan tanah sekitarnya.', 'Aplikasi Trichoderma pada lubang tanam berikutnya.'], pencegahan: 'Rotasi tanaman minimal satu musim dan gunakan benih sehat.' },
  { nama: 'busuk buah', gejala: 'Bercak basah kecokelatan pada buah yang cepat membusuk dan berbau.', penanganan: ['Petik dan pisahkan buah sakit dari yang sehat.', 'Kurangi kelembapan dan semprot fungisida bila menyebar.'], pencegahan: 'Jaga buah tidak menyentuh tanah dan panen segera saat masak.' },
  { nama: 'kutu putih', gejala: 'Endapan putih seperti kapas di batang dan daun; tanaman kerdil dan lengket.', penanganan: ['Bersihkan dengan kuas dan air sabun.', 'Semprot minyak nimba tiap 5-7 hari.'], pencegahan: 'Pangkas tajuk agar tidak lembap dan kendalikan semut.' },
  { nama: 'siput', gejala: 'Daun muda dimakan habis dengan jejak lendir mengkilap, aktif malam hari.', penanganan: ['Kumpulkan siput saat malam atau pagi basah.', 'Tabur kapur atau serbuk kulit telur di sekitar tanaman.'], pencegahan: 'Keringkan permukaan kebun dan tutup lubang genangan.' },
  { nama: 'burung', gejala: 'Buah dan biji dipatuk sebagian, sisa kulit berserakan di tajuk.', penanganan: ['Pasang jaring penghalang atau pita kilau bergetar angin.', 'Beri pakan alternatif di tepi kebun.'], pencegahan: 'Panen serempak dan gerakkan orang-orangan sawah berkala.' },
];

/** @typedef {{ gramPerEkor?: number, persenBobot?: number, bobotDefault: number, hargaKg: number }} DataPakan */

/** Kambing pakai titik tengah rentang 3-4% bobot; ikan nila 3% bobot ekor. @type {Record<string, DataPakan>} */
const BANK_PAKAN = {
  'ayam broiler': { gramPerEkor: 110, bobotDefault: 0, hargaKg: 14_000 },
  'ayam petelur': { gramPerEkor: 115, bobotDefault: 0, hargaKg: 13_500 },
  kambing: { persenBobot: 3.5, bobotDefault: 30, hargaKg: 8_000 },
  sapi: { persenBobot: 2.5, bobotDefault: 300, hargaKg: 9_000 },
  bebek: { gramPerEkor: 150, bobotDefault: 0, hargaKg: 12_000 },
  'ikan nila': { persenBobot: 3, bobotDefault: 0.2, hargaKg: 15_000 },
};

/** @type {Record<string, DataAkua>} */
const BANK_AKUA = {
  'ikan mas': { suhu: [24, 30], ph: [6.5, 8.5], oksigen: '> 5 ppm — aerasi wajib saat padat', padatTebar: '15-20 ekor/m³', catatan: 'Hindari perubahan suhu mendadak; air stabil membuat warna lebih cerah.' },
  koi: { suhu: [18, 28], ph: [7, 8.5], oksigen: '> 6 ppm', padatTebar: '1-2 ekor/m³ kolam dalam', catatan: 'Tahan air dingin tapi berhenti tumbuh di bawah 15°C; filtrasi harus kuat.' },
  nila: { suhu: [26, 30], ph: [6.5, 8.5], oksigen: '> 5 ppm', padatTebar: '20-30 ekor/m³', catatan: 'Cepat tumbuh dan toleran; kendalikan amonia dengan ganti air rutin.' },
  lele: { suhu: [25, 30], ph: [6.5, 8], oksigen: 'tahan rendah — ideal ≥ 3 ppm', padatTebar: '100-300 ekor/m³ kolam terpal', catatan: 'Ganti 20-30% air tiap 3-5 hari agar bau tidak menusuk.' },
  gurame: { suhu: [25, 30], ph: [6.5, 8], oksigen: '> 4 ppm', padatTebar: '10-15 ekor/m³', catatan: 'Sensitif gangguan; kolam tenang bervegetasi paling cocok.' },
  guppy: { suhu: [22, 28], ph: [6.8, 7.8], oksigen: '> 5 ppm', padatTebar: '1 ekor/liter akuarium kecil', catatan: 'Mudah beranak; pisahkan anakan agar tidak dimakan induk.' },
  arowana: { suhu: [26, 30], ph: [6.5, 7.5], oksigen: '> 6 ppm — filtrasi kuat', padatTebar: '1 ekor/tangki ≥ 150 cm', catatan: 'Pelompat ulung — tutup tangki rapat dan jaga cahaya redup.' },
  'udang vaname': { suhu: [28, 31], ph: [7.5, 8.5], oksigen: '> 5 ppm — kincir wajib', padatTebar: '80-150 ekor/m² tambak intensif', catatan: 'Pantau amonia dan salinitas 15-25 ppt setiap hari.' },
};

// ── #211 Stok dapur & kedaluwarsa ──────────────────────────────────────────

const dapurStore = buatStore(DAPUR_DB);
const belanjaStore = buatStore(BELANJA_DB);

let dapurNowMs = 0;

/** Ganti "sekarang" modul dapur (epoch ms) — khusus test. 0 = jam nyata. */
export function __setDapurNow(ms) {
  dapurNowMs = Number(ms) || 0;
}

function dapurSekarang() {
  return dapurNowMs || Date.now();
}
/** @param {string} chatId @returns {Array<any>} */
function dataDapur(chatId) {
  return dapurStore.db[chatId] || [];
}
/** Sisa hari menuju kedaluwarsa WIB; negatif = sudah lewat; null = tanpa kedaluwarsa. */
function sisaHariKe(kedaluwarsa) {
  if (!kedaluwarsa) return null;
  return Math.round((Date.parse(kedaluwarsa) - Date.parse(wibToday(dapurSekarang()))) / DAY_MS);
}

/** Tambah bahan ke stok dapur (nama unik, case-insensitive); kedaluwarsaHari
 * opsional dihitung dari hari WIB ini.
 * @param {string} chatId @param {string} nama @param {number} jumlah
 * @param {{ satuan?: string, kedaluwarsaHari?: number | null }} [opts] @returns {ItemDapur} */
export function dapurAdd(chatId, nama, jumlah, { satuan = '', kedaluwarsaHari = null } = {}) {
  const n = String(nama ?? '').trim();
  if (!n || n.length > 40) throw new Error('Nama bahan wajib 1-40 karakter.');
  const j = angkaInt(jumlah, 'Jumlah harus angka 1-100000.', 1, 100_000);
  const sat = String(satuan ?? '').trim().slice(0, 15);
  const hari = kedaluwarsaHari == null ? null : angkaInt(kedaluwarsaHari, 'Kedaluwarsa harus 1-3650 hari.', 1, 3650);
  const list = dataDapur(chatId);
  if (list.length >= DAPUR_MAX) throw new Error(`Maksimal ${DAPUR_MAX} bahan di stok dapur.`);
  if (list.some((i) => i.nama.toLowerCase() === n.toLowerCase())) {
    throw new Error(`Bahan ${n} sudah ada di stok dapur.`);
  }
  const rec = {
    id: unikId(list, 'dp', 3), nama: n, jumlah: j, satuan: sat,
    kedaluwarsa: hari == null ? null : wibToday(dapurSekarang() + hari * DAY_MS),
    ts: dapurSekarang(),
  };
  list.push(rec);
  dapurStore.db[chatId] = list;
  dapurStore.save();
  return { ...rec, sisaHari: sisaHariKe(rec.kedaluwarsa) };
}

/** @param {string} chatId @param {string} ref id atau nama (case-insensitive) */
function cariDapur(chatId, ref) {
  const key = String(ref ?? '').trim().toLowerCase();
  return dataDapur(chatId).find((i) => i.id.toLowerCase() === key || i.nama.toLowerCase() === key);
}

/** Kurangi bahan (mis. dipakai masak). Stok tidak boleh minus.
 * @param {string} chatId @param {string} ref @param {number} jumlah @returns {ItemDapur} */
export function dapurPakai(chatId, ref, jumlah) {
  const item = cariDapur(chatId, ref);
  if (!item) throw new Error('Bahan tidak ditemukan. Cek nama/id di .dapur.');
  const q = angkaInt(jumlah, 'Jumlah harus angka 1-100000.', 1, 100_000);
  if (item.jumlah - q < 0) {
    throw new Error(`Stok ${item.nama} tidak cukup (sisa ${item.jumlah}).`);
  }
  item.jumlah -= q;
  dapurStore.save();
  return { ...item, sisaHari: sisaHariKe(item.kedaluwarsa) };
}

/** Bahan yang kedaluwarsanya ≤ 3 hari (kritis) atau sudah lewat.
 * @param {string} chatId @returns {Array<ItemDapurKedaluwarsa>} */
export function dapurKedaluwarsa(chatId) {
  return dataDapur(chatId)
    .filter((i) => i.kedaluwarsa)
    .map((i) => ({ ...i, sisaHari: sisaHariKe(i.kedaluwarsa) }))
    .filter((i) => (i.sisaHari ?? 99) <= 3)
    .map((i) => ({ ...i, status: i.sisaHari < 0 ? 'lewat' : i.sisaHari === 0 ? 'hari ini' : 'segera' }));
}

/** Daftar stok dapur lengkap dengan hitungan sisa hari kedaluwarsa.
 * @param {string} chatId @returns {Array<ItemDapur>} */
export function dapurList(chatId) {
  return dataDapur(chatId).map((i) => ({ ...i, sisaHari: sisaHariKe(i.kedaluwarsa) }));
}

/** Format stok dapur (atau daftar kedaluwarsa) untuk balasan chat.
 * @param {Array<ItemDapur>|null} items */
export function formatDapur(items) {
  if (!items) return '';
  if (!items.length) return '🍳 *Stok Dapur*\n◉ (kosong)';
  const rows = items.map((i) => {
    const flag = i.sisaHari == null ? '' : i.sisaHari < 0
      ? ` 🚨 lewat ${Math.abs(i.sisaHari)}h`
      : i.sisaHari <= 3 ? ` ⚠️ ${i.sisaHari === 0 ? 'hari ini' : `H-${i.sisaHari}`}` : '';
    return `◉ \`${i.id}\` ${i.nama}: ${i.jumlah}${i.satuan ? ` ${i.satuan}` : ''}${flag}`;
  }).join('\n');
  return `🍳 *Stok Dapur*\n${rows}`;
}

// ── #212 Daftar belanja bersama ────────────────────────────────────────────

/** Tambah item belanja (opsional qty & harga estimasi).
 * @param {string} chatId @param {string} item
 * @param {{ qty?: number, harga?: number }} [opts] @returns {ItemBelanja} */
export function belanjaAdd(chatId, item, { qty = 1, harga = 0 } = {}) {
  const nama = String(item ?? '').trim();
  if (!nama || nama.length > 60) throw new Error('Nama item wajib 1-60 karakter.');
  const q = angkaInt(qty, 'Qty harus angka 1-999.', 1, 999);
  const h = angkaInt(harga, 'Harga harus angka 0-100000000.', 0, 100_000_000);
  const list = belanjaStore.db[chatId] || [];
  if (list.length >= BELANJA_MAX) throw new Error(`Maksimal ${BELANJA_MAX} item di daftar belanja.`);
  const rec = { id: unikId(list, 'bl', 3), item: nama, qty: q, harga: h, dibeli: false, ts: Date.now() };
  list.push(rec);
  belanjaStore.db[chatId] = list;
  belanjaStore.save();
  return { ...rec };
}

/** Tandai item belanja sudah dibeli + total harga semua item yang dicheck.
 * @param {string} chatId @param {string} ref id atau nama (case-insensitive) @returns {HasilBelanjaCek} */
export function belanjaCek(chatId, ref) {
  const key = String(ref ?? '').trim().toLowerCase();
  const rec = (belanjaStore.db[chatId] || []).find((i) => i.id.toLowerCase() === key || i.item.toLowerCase() === key);
  if (!rec) throw new Error(`Item belanja "${String(ref)}" tidak ditemukan. Cek daftar di .belanja.`);
  rec.dibeli = true;
  belanjaStore.save();
  const totalCek = (belanjaStore.db[chatId] || []).filter((i) => i.dibeli).reduce((t, i) => t + i.qty * i.harga, 0);
  return { ...rec, totalCek };
}

/** Daftar belanja chat, urut dari yang paling baru.
 * @param {string} chatId @returns {Array<ItemBelanja>} */
export function belanjaList(chatId) {
  return [...(belanjaStore.db[chatId] || [])].reverse().map((i) => ({ ...i }));
}

/** Kosongkan daftar belanja: semua, atau hanya yang sudah dibeli.
 * @param {string} chatId @param {{ hanyaSelesai?: boolean }} [opts] @returns {number} jumlah item dihapus */
export function belanjaClear(chatId, { hanyaSelesai = false } = {}) {
  const list = belanjaStore.db[chatId] || [];
  const sisa = hanyaSelesai ? list.filter((i) => !i.dibeli) : [];
  const n = list.length - sisa.length;
  belanjaStore.db[chatId] = sisa;
  belanjaStore.save();
  return n;
}

/** Format daftar belanja untuk balasan chat.
 * @param {Array<ItemBelanja>|null} list */
export function formatBelanja(list) {
  if (!list) return '';
  if (!list.length) return '🛒 *Daftar Belanja*\n◉ (kosong)';
  let belum = 0;
  let sudah = 0;
  const rows = list.map((i) => {
    const nilai = i.qty * i.harga;
    if (i.dibeli) sudah += nilai; else belum += nilai;
    return `◉ ${i.dibeli ? '✅' : '•'} \`${i.id}\` ${i.item}${i.qty > 1 ? ` ×${i.qty}` : ''} — ${rupiah(nilai)}`;
  }).join('\n');
  return `🛒 *Daftar Belanja*\n${rows}\n◉ Belum dibeli: ${rupiah(belum)} — sudah dibeli: ${rupiah(sudah)}`;
}

// ── #213 Meal planner mingguan ─────────────────────────────────────────────

/** Susun meal plan 7 hari (sarapan/siang/malam) dari bank menu sesuai gaya.
 * Kombinasi acak tapi bisa direproduksi: panggil ulang dengan fungsi rand
 * yang sama untuk hasil yang sama.
 * @param {string} chatId (untuk konsistensi API plan-per-chat)
 * @param {{ gaya?: string, porsi?: number, rand?: () => number }} [opts] @returns {RencanaMeal} */
export function mealPlan(chatId, { gaya = 'standar', porsi = 1, rand = Math.random } = {}) {
  const g = String(gaya ?? '').trim().toLowerCase();
  if (g !== 'hemat' && g !== 'standar' && g !== 'sehat') {
    throw new Error('Gaya makan harus hemat, standar, atau sehat.');
  }
  const p = angkaInt(porsi, 'Porsi harus angka 1-100.', 1, 100);
  if (typeof rand !== 'function') throw new Error('Parameter rand harus fungsi pengacak 0-1.');
  const pool = BANK_MENU.filter((m) => m.gaya === g);
  /** @type {MenuMakan[]} */ let antre = [];
  /** @type {HariMeal[]} */ const jadwal = [];
  let total = 0;
  for (let h = 1; h <= 7; h++) {
    if (antre.length < 3) antre = acakUrut(pool, rand);
    const trio = antre.splice(0, 3);
    const biaya = trio[0].biaya + trio[1].biaya + trio[2].biaya;
    jadwal.push({ hari: h, sarapan: trio[0].nama, siang: trio[1].nama, malam: trio[2].nama, biayaHari: biaya });
    total += biaya;
  }
  return {
    gaya: /** @type {'hemat' | 'standar' | 'sehat'} */ (g),
    porsi: p, jadwal, biayaPerPorsi: total, totalMinggu: total * p,
  };
}

/** Simpan satu plan aktif per chat (key 'meal:<chatId>' di DAPUR_DB).
 * @param {string} chatId @param {RencanaMeal} plan @returns {RencanaMeal} */
export function mealSimpan(chatId, plan) {
  if (!plan || !Array.isArray(plan.jadwal) || plan.jadwal.length !== 7) {
    throw new Error('Plan tidak valid — gunakan hasil mealPlan() dengan jadwal 7 hari.');
  }
  dapurStore.db[`meal:${chatId}`] = plan;
  dapurStore.save();
  return { ...plan, jadwal: plan.jadwal.map((h) => ({ ...h })) };
}

/** Ambil plan aktif yang tersimpan untuk chat; null bila belum ada.
 * @param {string} chatId @returns {RencanaMeal | null} */
export function mealAktif(chatId) {
  const p = /** @type {RencanaMeal | undefined} */ (dapurStore.db[`meal:${chatId}`]);
  if (!p || !Array.isArray(p.jadwal)) return null;
  return { ...p, jadwal: p.jadwal.map((h) => ({ ...h })) };
}

/** Format meal plan untuk balasan chat.
 * @param {RencanaMeal | null} plan */
export function mealTampil(plan) {
  if (!plan || !Array.isArray(plan.jadwal) || !plan.jadwal.length) return '';
  const baris = plan.jadwal
    .map((h) => `◉ Hari ${h.hari}: ${h.sarapan} / ${h.siang} / ${h.malam} — ${rupiah(h.biayaHari)}`)
    .join('\n');
  return (
    `🍽️ *Meal Plan (gaya ${plan.gaya}, ${plan.porsi} porsi)*\n${baris}\n` +
    `◉ Estimasi per orang 7 hari: ${rupiah(plan.biayaPerPorsi)}\n◉ Total (${plan.porsi} porsi): ${rupiah(plan.totalMinggu)}`
  );
}

// ── #214 Konversi ukuran masak ─────────────────────────────────────────────

/** Parse satuan bebas: 'cangkir', 'gram terigu', 'terigu', 'sendok makan'.
 * Bahan di satuan berarti gram bahan tsb; satuan volume + bahan = volume bahan.
 * @param {unknown} teks @returns {{ satuan: string, bahan: string | null } | null} */
function parseSatuan(teks) {
  let s = norm(teks);
  if (ALIAS_SATUAN[s]) s = ALIAS_SATUAN[s];
  let bahan = /** @type {string | null} */ (null);
  for (const k of Object.keys(TAKARAN_BAHAN_G)) {
    if (s.includes(k)) {
      bahan = k;
      s = s.replace(k, '').trim();
      break;
    }
  }
  const dasar = ALIAS_SATUAN[s] || s;
  if (TAKARAN_VOLUME_ML[dasar] != null) return { satuan: dasar, bahan };
  if (TAKARAN_BERAT_G[dasar] != null) return { satuan: dasar, bahan };
  if (bahan && dasar === '') return { satuan: 'gram', bahan };
  return null;
}

/** Konversi takaran masak dua langkah via ml (volume) atau gram (berat).
 * Volume ↔ berat butuh takaran bahan, contoh: 120 'gram terigu' → 1 'cangkir'.
 * @param {unknown} jumlah @param {string} dari @param {string} ke @returns {HasilKonversi} */
export function masakKonversi(jumlah, dari, ke) {
  const n = Number(jumlah);
  if (!Number.isFinite(n) || n <= 0) throw new Error('Jumlah harus angka lebih dari 0.');
  const daftar =
    `Satuan volume: ${Object.keys(TAKARAN_VOLUME_ML).join(', ')}; berat: ${Object.keys(TAKARAN_BERAT_G).join(', ')}; ` +
    `takaran bahan: ${Object.keys(TAKARAN_BAHAN_G).join(', ')}.`;
  const pA = parseSatuan(dari);
  const pB = parseSatuan(ke);
  if (!pA || !pB) {
    throw new Error(`Satuan "${!pA ? String(dari) : String(ke)}" tidak dikenal. ${daftar}`);
  }
  if (pA.bahan && pB.bahan && pA.bahan !== pB.bahan) {
    throw new Error('Bahan di kedua satuan harus sama, misal terigu ↔ gram terigu.');
  }
  const bahan = pA.bahan || pB.bahan;
  const aVol = TAKARAN_VOLUME_ML[pA.satuan] != null;
  const bVol = TAKARAN_VOLUME_ML[pB.satuan] != null;
  let hasil;
  if (aVol && bVol) {
    hasil = (n * TAKARAN_VOLUME_ML[pA.satuan]) / TAKARAN_VOLUME_ML[pB.satuan];
  } else {
    if ((aVol || bVol) && !bahan) {
      throw new Error(`Konversi "${String(dari)}" → "${String(ke)}" butuh takaran bahan. Takaran tersedia: ${Object.keys(TAKARAN_BAHAN_G).join(', ')}. ${daftar}`);
    }
    const gA = aVol ? (n * TAKARAN_VOLUME_ML[pA.satuan] * TAKARAN_BAHAN_G[bahan ?? '']) / 240 : n * TAKARAN_BERAT_G[pA.satuan];
    const gB = bVol ? (TAKARAN_VOLUME_ML[pB.satuan] * TAKARAN_BAHAN_G[bahan ?? '']) / 240 : TAKARAN_BERAT_G[pB.satuan];
    hasil = gA / gB;
  }
  return { jumlah: n, dari: String(dari), ke: String(ke), hasil: bulat(hasil, 3) };
}

// ── #215 Porsi & harga katering ────────────────────────────────────────────

/** Hitung harga katering nasi box. Diskon volume: ≥50 box 5%, ≥100 box 10%.
 * Box kosong = sama dengan jumlah orang.
 * @param {{ orang?: number, paket?: string, box?: number }} [opts] @returns {HasilKatering} */
export function kateringHitung({ orang, paket, box } = {}) {
  const o = angkaInt(orang, 'Jumlah orang harus angka 1-100000.', 1, 100_000);
  const key = String(paket ?? '').trim().toLowerCase();
  const pk = BANK_KATERING[key];
  if (!pk) throw new Error(`Paket "${key || '?'}" tidak ada. Pilihan: hemat, standar, premium.`);
  const b = box == null ? o : angkaInt(box, 'Jumlah box harus angka 1-100000.', 1, 100_000);
  const diskon = b >= 100 ? 10 : b >= 50 ? 5 : 0;
  const perBox = Math.round((pk.harga * (100 - diskon)) / 100);
  return { paket: key, label: pk.label, orang: o, box: b, perBox, diskon, potongan: pk.harga - perBox, total: perBox * b };
}

/** Daftar paket nasi box yang tersedia.
 * @returns {Array<{ paket: string, label: string, harga: number, isi: string }>} */
export function kateringMenu() {
  return Object.entries(BANK_KATERING).map(([paket, p]) => ({ paket, label: p.label, harga: p.harga, isi: p.isi }));
}

// ── #216 Tips menyimpan makanan ────────────────────────────────────────────

/** Tips menyimpan bahan: cocok persis dulu, lalu substring dua arah.
 * @param {unknown} bahan @returns {TipSimpan} */
export function tipsSimpan(bahan) {
  const q = norm(bahan);
  if (!q) throw new Error('Sebutkan nama bahan. Contoh: .simpan beras');
  const item = cariBanks(BANK_TIPS, q);
  if (!item) {
    throw new Error(`Bahan "${String(bahan)}" belum ada di daftar tips. Contoh: ${BANK_TIPS.slice(0, 5).map((t) => t.bahan).join(', ')}.`);
  }
  return { ...item };
}

// ── #217 Panduan berkebun & jadwal tanam ───────────────────────────────────

/** Panduan menanam satu tanaman dari bank tanam.
 * @param {unknown} tanaman @returns {Tanaman} */
export function tanamInfo(tanaman) {
  const item = cariBanks(BANK_TANAM, norm(tanaman));
  if (!item) {
    throw new Error(`Tanaman "${String(tanaman)}" belum ada di bank tanam. Pilihan: ${BANK_TANAM.map((t) => t.nama).join(', ')}.`);
  }
  return { ...item };
}

/** Tanaman yang cocok ditanam pada bulan tertentu — musim generik Indonesia:
 * Nov-Mar hujan, Mei-Sep kemarau, Apr & Okt transisi.
 * @param {number} bulan 1-12
 * @returns {{ bulan: number, musim: 'hujan' | 'kemarau' | 'transisi', cocok: string[] }} */
export function jadwalTanam(bulan) {
  const b = angkaInt(bulan, 'Bulan harus angka 1-12.', 1, 12);
  const musim = b === 4 || b === 10 ? 'transisi' : [11, 12, 1, 2, 3].includes(b) ? 'hujan' : 'kemarau';
  const cocok = BANK_TANAM.filter((t) => musim === 'transisi' || t.musim === 'keduanya' || t.musim === musim).map((t) => t.nama);
  return { bulan: b, musim, cocok };
}

// ── #218 Panduan hama tanaman ──────────────────────────────────────────────

/** Panduan hama/penyakit tanaman: gejala, penanganan, pencegahan.
 * @param {unknown} nama @returns {Hama} */
export function hamaInfo(nama) {
  const item = cariBanks(BANK_HAMA, norm(nama));
  if (!item) {
    throw new Error(`Hama/penyakit "${String(nama)}" belum ada di bank hama. Pilihan: ${BANK_HAMA.map((h) => h.nama).join(', ')}.`);
  }
  return { ...item };
}

// ── #219 Kebutuhan pakan ternak ────────────────────────────────────────────

/** Hitung kebutuhan pakan harian & bulanan + estimasi biaya.
 * Jenis berbasis gram/ekor (ayam, bebek) mengabaikan bobotKg.
 * @param {{ jenis?: string, jumlah?: number, bobotKg?: number, hargaKg?: number }} [opts] @returns {HasilPakan} */
export function pakanHitung({ jenis, jumlah, bobotKg, hargaKg } = {}) {
  const q = String(jenis ?? '').trim().toLowerCase();
  if (!q) {
    throw new Error(`Sebutkan jenis ternak. Pilihan: ${Object.keys(BANK_PAKAN).join(', ')}.`);
  }
  let key = q;
  let d = BANK_PAKAN[q];
  if (!d) {
    const e = Object.entries(BANK_PAKAN).find(([k]) => k.includes(q) || q.includes(k));
    if (!e) throw new Error(`Jenis ternak "${q}" tidak dikenal. Pilihan: ${Object.keys(BANK_PAKAN).join(', ')}.`);
    key = e[0];
    d = e[1];
  }
  const n = angkaInt(jumlah, `Jumlah ternak harus angka 1-${PAKAN_JUMLAH_MAX}.`, 1, PAKAN_JUMLAH_MAX);
  const harga = hargaKg == null ? d.hargaKg : Number(hargaKg);
  if (!Number.isFinite(harga) || harga < 0) throw new Error('Harga pakan per kg harus angka ≥ 0.');
  /** @type {number | null} */ let bobot = null;
  let perHari;
  if (d.gramPerEkor != null) {
    perHari = (n * d.gramPerEkor) / 1000;
  } else {
    bobot = bobotKg == null ? d.bobotDefault : Number(bobotKg);
    if (!Number.isFinite(bobot) || bobot <= 0) throw new Error('Bobot rata-rata harus angka lebih dari 0 kg.');
    perHari = (n * bobot * (d.persenBobot ?? 0)) / 100;
  }
  const perBulan = bulat(perHari * 30, 2);
  return {
    jenis: key, jumlah: n, bobotKg: bobot, perHari: bulat(perHari, 3), perBulan,
    hargaKg: harga, biayaEstimasi: Math.round(perBulan * harga),
  };
}

// ── #220 Parameter kolam/aquarium ──────────────────────────────────────────

/** Cari jenis hewan air: persis dulu, lalu substring dua arah.
 * @param {unknown} jenis @returns {[string, DataAkua]} */
function cariAkua(jenis) {
  const q = String(jenis ?? '').trim().toLowerCase();
  if (q && BANK_AKUA[q]) return [q, BANK_AKUA[q]];
  const e = q ? Object.entries(BANK_AKUA).find(([k]) => k.includes(q) || q.includes(k)) : undefined;
  if (!e) {
    throw new Error(`Jenis ikan/hewan air "${q || '?'}" tidak dikenal. Pilihan: ${Object.keys(BANK_AKUA).join(', ')}.`);
  }
  return e;
}

/** Parameter ideal kolam/aquarium untuk satu jenis hewan air.
 * @param {string} jenis
 * @returns {{ jenis: string, suhu: string, ph: string, oksigen: string, padatTebar: string, catatan: string }} */
export function akuaInfo(jenis) {
  const [key, d] = cariAkua(jenis);
  return {
    jenis: key, suhu: `${d.suhu[0]}-${d.suhu[1]} °C`, ph: `${d.ph[0]}-${d.ph[1]}`,
    oksigen: d.oksigen, padatTebar: d.padatTebar, catatan: d.catatan,
  };
}

/** Cek suhu & pH terhadap rentang ideal jenis. Nilai di luar rentang menjadi
 * peringatan jelas (bukan error).
 * @param {number | string} suhu @param {number | string} ph @param {string} jenis
 * @returns {{ jenis: string, suhu: number, ph: number, ok: boolean, peringatan: string[] }} */
export function akuaCek(suhu, ph, jenis) {
  const [key, d] = cariAkua(jenis);
  const s = Number(suhu);
  const p = Number(ph);
  if (!Number.isFinite(s) || !Number.isFinite(p)) {
    throw new Error('Suhu dan pH harus angka, contoh: 27 dan 7.');
  }
  const peringatan = [];
  if (s < d.suhu[0] || s > d.suhu[1]) {
    peringatan.push(`Suhu ${s}°C terlalu ${s < d.suhu[0] ? 'rendah' : 'tinggi'} — ${key} butuh ${d.suhu[0]}-${d.suhu[1]}°C.`);
  }
  if (p < d.ph[0] || p > d.ph[1]) {
    peringatan.push(`pH ${p} terlalu ${p < d.ph[0] ? 'asam' : 'basa'} — ${key} nyaman di pH ${d.ph[0]}-${d.ph[1]}.`);
  }
  return { jenis: key, suhu: s, ph: p, ok: peringatan.length === 0, peringatan };
}
