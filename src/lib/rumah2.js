// Panduan & pencatat rumah tangga (data tanam & persisten, tanpa jaringan):
// perkakas, ukuran baju & jahitan dasar, DIY kerajinan, kelistrikan aman,
// furnitur, tata ruang, koleksi hobi, tanaman hias, resep alat masak,
// pengawetan panen, buku resep pribadi, jadwal bersih-bersih, decluttering,
// dan keamanan pangan. Semua edukasi umum; pekerjaan kelistrikan mayor
// libatkan teknisi berlisensi.
// Dipakai command .perkakas, .ukuranbaju, .jahitdasar, .diy, .listrikaman,
// .furnitur, .tararuang, .koleksi, .tanamhias, .alatmasak, .panensimpan,
// .resepsaya, .jadwalbersih, .declutter, .panganaman.

import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';

const DATA_DIR = process.env.SHIRO_DATA_DIR || 'data';

/** Baca JSON dari data dir; bila tidak ada kembalikan default. */
function muat(namaFile, def) {
  try {
    const p = join(DATA_DIR, namaFile);
    if (!existsSync(p)) return def;
    return JSON.parse(readFileSync(p, 'utf8'));
  } catch {
    return def;
  }
}

/** Tulis JSON ke data dir (buat folder bila perlu). */
function simpan(namaFile, isi) {
  mkdirSync(DATA_DIR, { recursive: true });
  writeFileSync(join(DATA_DIR, namaFile), JSON.stringify(isi, null, 2));
}

const angka = (n) => Number(n).toLocaleString('id-ID');

/** @param {unknown} id */
const kunciUser = (id) => String(id ?? '').trim();

// ============================================================
// #456 PERKAKAS & PERALATAN RUMAH
// ============================================================
const PERKAKAS = {
  'kunci pas': { pakai: 'Mengencangkan/mengurangi baut dan mur.', tips: 'Pilih set kombinasi 8-24 mm bahan chrome vanadium agar tidak mudah melar.', harga: [45000, 180000] },
  bor: { pakai: 'Melubangi dinding, kayu, dan besi.', tips: 'Bor listrik 550-750 watt cukup untuk rumah; sediakan mata bor beton & kayu terpisah.', harga: [250000, 900000] },
  meteran: { pakai: 'Mengukur panjang material dan ruangan.', tips: 'Meteran roll 5 m dengan housing karet tahan jatuh paling awet.', harga: [20000, 75000] },
  tangga: { pakai: 'Menggapai area tinggi untuk perbaikan ringan.', tips: 'Tangga lipat aluminium 4 step cukup; pastikan ada sandaran karet anti-slip.', harga: [150000, 450000] },
  palu: { pakai: 'Memaku dan mengetuk bagian yang longgar.', tips: 'Palu kambing 8-16 oz untuk perabot; palu besi 500 g untuk pekerjaan kasar.', harga: [25000, 90000] },
  'obeng set': { pakai: 'Membuka/memasang sekrup berbagai kepala.', tips: 'Set magnetik (flat + plus, 6-12 batang) menutup 90% kebutuhan rumah.', harga: [35000, 150000] },
  gergaji: { pakai: 'Memotong kayu dan PVC.', tips: 'Gergaji tangan 10 t gigi halus untuk potongan rapi; rawat dengan minyak tipis.', harga: [30000, 120000] },
  sekrup: { pakai: 'Menggantikan paku untuk sambungan kuat & rapi.', tips: 'Simpan sekrup sorted per ukuran di kotak bagian supaya cepat dicari.', harga: [15000, 60000] },
  amplas: { pakai: 'Menghaluskan permukaan kayu sebelum cat.', tips: 'Urutan nomor: 120 → 240 → 400; amplas blok bikin tekanan rata.', harga: [5000, 25000] },
  'gunting besi': { pakai: 'Memotong kawat, seng tipis, dan kabel.', tips: 'Gunting kawat 8 inch dengan pegangan karet; hindari memotong besi harden.', harga: [30000, 110000] },
};

/** @param {string} kategori */
export function perkakasInfo(kategori) {
  const k = kunciUser(kategori).toLowerCase();
  if (!k) {
    const daftar = Object.keys(PERKAKAS).map((n) => `◉ ${n}`).join('\n');
    return { teks: `🔧 Perkakas tersedia:\n${daftar}\n\nContoh: .perkakas kunci pas` };
  }
  const item = cariBank(k, 'perkakas', PERKAKAS);
  return { item, teks: formatPerkakas(item) };
}

/** @param {{ nama?: string, pakai: string, tips: string, harga: number[] }} p */
export function formatPerkakas(p) {
  return `🔧 *${p.nama || 'Perkakas'}*\n◉ Fungsi: ${p.pakai}\n◉ Tips: ${p.tips}\n◉ Rentang harga: Rp ${angka(p.harga[0])} - Rp ${angka(p.harga[1])}`;
}

/** Cari entri bank via exact (case-insensitive) → substring; lempar Error daftar bila gagal. */
function cariBank(kata, nama, bank) {
  const k = kunciUser(kata).toLowerCase();
  const exact = Object.keys(bank).find((n) => n.toLowerCase() === k);
  if (exact) return { nama: exact, ...bank[exact] };
  const cocok = Object.keys(bank).find((n) => n.toLowerCase().includes(k) || k.includes(n.toLowerCase()));
  if (cocok) return { nama: cocok, ...bank[cocok] };
  throw new Error(`"${kata}" tidak ada di bank ${nama}. Pilihan: ${Object.keys(bank).slice(0, 8).join(', ')}${Object.keys(bank).length > 8 ? ', ...' : ''}`);
}

// ============================================================
// #457 MENJAHIT & UKURAN BAJU
// ============================================================
const UKURAN_DEWASA = [
  { ukuran: 'S', dada: [84, 88], pinggang: [68, 72], pinggul: [90, 94] },
  { ukuran: 'M', dada: [88, 92], pinggang: [72, 76], pinggul: [94, 98] },
  { ukuran: 'L', dada: [92, 97], pinggang: [76, 82], pinggul: [98, 103] },
  { ukuran: 'XL', dada: [97, 103], pinggang: [82, 89], pinggul: [103, 109] },
  { ukuran: 'XXL', dada: [103, 110], pinggang: [89, 97], pinggul: [109, 116] },
];

/** @param {{ lingkarDada?: number, lingkarPinggang?: number, lingkarPinggul?: number, tinggi?: number }} m */
export function ukuranBaju(m = {}) {
  const dada = Number(m.lingkarDada ?? 0);
  const pinggang = Number(m.lingkarPinggang ?? 0);
  const pinggul = Number(m.lingkarPinggul ?? 0);
  if (!dada && !pinggang && !pinggul) throw new Error('Isi minimal satu lingkar tubuh (cm). Contoh: .ukuranbaju dada=90 pinggang=75');
  const cocok = UKURAN_DEWASA.find((u) => {
    const dadaCocok = !dada || (dada >= u.dada[0] && dada <= u.dada[1]);
    const pingCocok = !pinggang || (pinggang >= u.pinggang[0] && pinggang <= u.pinggang[1]);
    const pinggulCocok = !pinggul || (pinggul >= u.pinggul[0] && pinggul <= u.pinggul[1]);
    return dadaCocok && pingCocok && pinggulCocok;
  }) || UKURAN_DEWASA[UKURAN_DEWASA.length - 1];
  const tabel = UKURAN_DEWASA.map((u) => `◉ ${u.ukuran}: dada ${u.dada[0]}-${u.dada[1]} · pinggang ${u.pinggang[0]}-${u.pinggang[1]} · pinggul ${u.pinggul[0]}-${u.pinggul[1]} cm`).join('\n');
  const tinggi = Number(m.tinggi ?? 0);
  return {
    ukuran: cocok.ukuran,
    teks: `📐 *Ukuran pas: ${cocok.ukuran}*\n◉ Dada: ${dada || '-'} cm\n◉ Pinggang: ${pinggang || '-'} cm\n◉ Pinggul: ${pinggul || '-'} cm${tinggi ? `\n◉ Tinggi: ${tinggi} cm (panjang badan ±${Math.round(tinggi * 0.42)} cm)` : ''}\n\n*Tabel ukuran dewasa (cm):*\n${tabel}\n\n_Toleransi ±3 cm; cek ulang dengan meteran kain, badan longgar._`,
  };
}

/** Panduan jahitan dasar untuk penjahit rumahan. */
export function panduanJahitDasar() {
  return {
    teks: `🧵 *Jahitan Dasar Penjahit Rumahan*\n\n◉ *Running stitch* — jahit lurus naik-turun sejajar; untuk bantu sementara & kumpel kain.\n◉ *Backstitch* — mundur 1 langkah setelah maju; jahitan terkuat sekerap mesin, cocok untuk celah bahu.\n◉ *Blanket stitch* — menutup tepi kain agar tidak berhamburan; dipakai di selimut & aplikasi.\n◉ *Hem stitch* — melipat tepi 2× lalu jahit; standar untuk ujung rok & lengan.\n◉ *Blind hem* — jahitan nyaris tak terlihat di lipatan rok/bulu.\n\n*Alat wajib:* gunting kain khusus (jangan buat kertas), meteran kain, jarum nomor 5-9, pita ukur, kapur jahit, ripper, papan pin.\n*Tips:* cuci & setrika kain sebelum pola supaya ukuran tidak menyusut setelah jadi.`,
  };
}

// ============================================================
// #458 DIY KERAJINAN TANGAN
// ============================================================
const DIY_IDE = [
  { nama: 'Pot bunga botol plastik', bahan: 'botol plastik', biaya: 0, langkah: ['Potong botol 1/3 bagian atas', 'Lubangi dasar untuk drainase', 'Cat atau bungkus tali rami', 'Isi tanah & tanam'] },
  { nama: 'Kotak penyimpanan kardus', bahan: 'kardus', biaya: 5000, langkah: ['Potong kardus sesuai ukuran', 'Rekatkan sisi dengan lem atau selotip', 'Bungkus kain perca atau wallpaper', 'Buat sekat dalam bila perlu'] },
  { nama: 'Keset kain perca kepang', bahan: 'kain perca', biaya: 0, langkah: ['Potong perca jadi 3 pita panjang', 'Kepang rapat dan kuat', 'Gulung spiral sambil dijahit tangan', 'Amankan ujung dengan jahit silang'] },
  { nama: 'Tempat pensil sedotan', bahan: 'sedotan', biaya: 8000, langkah: ['Siapkan kaleng/kardus kecil', 'Rekatkan sedotan vertikal mengelilingi', 'Ikat tali rami sebagai aksen', 'Rapikan ujung atas dengan gunting'] },
  { nama: 'Bunga kertas koran', bahan: 'koran', biaya: 0, langkah: ['Lipat koran jadi kipas 8 lipatan', 'Potong tepi bundar', 'Buka & rekatkan ujung jadi bunga', 'Tempelkan tusuk sate sebagai batang'] },
  { nama: 'Rak dinding kayu palet', bahan: 'kayu palet', biaya: 25000, langkah: ['Bongkar palet, pilih papan bersih', 'Amplas halus nomor 120-240', 'Rakit frame + sekat', 'Finishing cat kayu/warna natural'] },
  { nama: 'Gantungan kunci manik', bahan: 'manik', biaya: 12000, langkah: ['Susun manik di kawat pemantik', 'Rangkai pola 3-5 warna', 'Pasang cincin kunci di ujung', 'Kunci kawat dengan tang kecil'] },
  { nama: 'Lampu dinder kaleng', bahan: 'kaleng', biaya: 15000, langkah: ['Bersihkan kaleng & bongkar label', 'Buat pola lubang dengan spidol', 'Lubangi paku + palu (dinding kaleng basah)', 'Cat spray & pasang lilin LED'] },
  { nama: 'Frame foto kardus tenun', bahan: 'kardus', biaya: 7000, langkah: ['Potong kardus bentuk frame', 'Buat celah bingkai 1 cm', 'Tenun benang warna di sisi', 'Rekatkan karton belakang'] },
  { nama: 'Swadaya lilin perca lilin', bahan: 'lilin sisa', biaya: 5000, langkah: ['Leleh sisa lilin dengan double boiler', 'Susun sumbu di gelas bekas', 'Tuang lilin cair perlahan', 'Dinginkan 4 jam sebelum dipakai'] },
  { nama: 'Tasku jeans bekas', bahan: 'jeans', biaya: 0, langkah: ['Potong kaki jeans 35 cm', 'Jahit dasar dengan backstitch', 'Buat tali dari sisa kain', 'Jahit kantong dalam bila perlu'] },
  { nama: 'Papan memo kain perca', bahan: 'kain perca', biaya: 10000, langkah: ['Lapisi kardus kapuk busa tipis', 'Bungkus kain perca & rekatkan di belakang', 'Ikat pita criss-cross', 'Pasang gantungan tali'] },
];

/** @param {string} [bahan] @param {() => number} [rand] */
export function diyIde(bahan, rand = Math.random) {
  if (!bahan) {
    const d = DIY_IDE[Math.floor(rand() * DIY_IDE.length)];
    return { ide: d, teks: formatDiy(d) };
  }
  const k = kunciUser(bahan).toLowerCase();
  const cocok = DIY_IDE.filter((d) => d.bahan.includes(k) || d.nama.toLowerCase().includes(k));
  if (!cocok.length) {
    const daftar = [...new Set(DIY_IDE.map((d) => d.bahan))].map((b) => `◉ ${b}`).join('\n');
    return { ide: null, teks: `Bahan tidak dikenal. Bahan tersedia:\n${daftar}\n\nTanpa argumen → ide acak.` };
  }
  const d = cocok[Math.floor(rand() * cocok.length)];
  return { ide: d, teks: formatDiy(d) };
}

/** @param {{ nama: string, bahan: string, biaya: number, langkah: string[] } | null} d */
export function formatDiy(d) {
  if (!d) return '';
  return `✂️ *${d.nama}* (bahan: ${d.bahan})\n${d.langkah.map((s, i) => `◉ ${i + 1}. ${s}`).join('\n')}\n◉ Biaya: ${d.biaya ? `±Rp ${angka(d.biaya)}` : 'gratis (barang sisa)'}`;
}

// ============================================================
// #459 KELISTRIKAN RUMAH AMAN
// ============================================================
const LISTRIK_PANDUAN = {
  MCB: { isi: 'Miniature Circuit Breaker memutus arus saat beban lebih (short). Rumah 2200 VA umumnya MCB 10 A, 3500 VA pakai 16-25 A. Jangan diganti dengan yang lebih besar dari daya langganan.' },
  'kabel SNI': { isi: 'Pakai kabel NYM/NYAF berlabel SNI. Kuat hantar: kabel 1,5 mm² untuk lampu (±10 A), 2,5 mm² untuk colokan (±15 A). Kabel tua mengelupas segera ganti.' },
  colokan: { isi: 'Satu colokan satu alat berdaya besar (setrika, rice cooker, dispenser). Stiker/kabel panas, bau hangus, atau colokan longgar = segera berhenti pakai & ganti.' },
  'lampu watt': { isi: 'Lampu LED 5-9 W setara 40-60 W pijar. Ruang tamu 3×4 m cukup 2 titik LED 9 W. Jangan menutup downlight dengan isolasi yang mudah terbakar.' },
  'kelistrikan basah': { isi: 'Colokan kamar mandi & dapur wajib tahan lembap (IP44) dan jauh dari percikan. Tangan basah jangan menyentuh saklar. Pasang ELCB/RCD agar arus bocor terputus.' },
  genset: { isi: 'Genset 1000-2000 VA untuk lampu + Wi-Fi + kulkas. Jangan pernah jalan di dalam rumah (karbon monoksida), isi bahan bakar dalam keadaan dingin.' },
  'token listrik': { isi: 'Cek sisa kWh via aplikasi PLN Mobile atau dial *888# (dial dari meteran pra-bayar). Sisa <20 kWh sebaiknya langsung top up.' },
  korslet: { isi: 'Korslet (sambungan kabel dengan isolasi hanya kertas/lakban) adalah penyebab kebakaran rumah utama. Semua sambungan pakai konektor/kabel NYM utuh dalam pipa conduit.' },
};

/** @param {string} [topik] */
export function listrikPanduan(topik) {
  const disclaimer = '⚠️ Pekerjaan kelistrikan mayor libatkan teknisi berlisensi — arus listrik bisa fatal.';
  if (!topik) {
    const daftar = Object.keys(LISTRIK_PANDUAN).map((n) => `◉ ${n}`).join('\n');
    return { teks: `⚡ Topik kelistrikan aman:\n${daftar}\n\nContoh: .listrikaman MCB\n\n${disclaimer}` };
  }
  const p = cariBank(topik, 'kelistrikan', LISTRIK_PANDUAN);
  return { item: p, teks: `⚡ *${p.nama}*\n${p.isi}\n\n${disclaimer}` };
}

// ============================================================
// #460 FURNITUR
// ============================================================
const FURNITUR = {
  'kayu jati': { pilih: 'Pilih serat rapat & warna cokelat keemasan merata; jati tua lebih stabil.', rawat: 'Bersihkan debu kain kering; poles kayu 3-6 bulan; hindari sinar matahari langsung.' },
  mahoni: { pilih: 'Warna merah kecokelatan ringan; pilih sisi tanpa kuku? mata kayu besar agar tidak mudah retak.', rawat: 'Hindari letak lembap; lap kering; lapisan clear coat diperbarui tiap 1-2 tahun.' },
  'kayu partikel': { pilih: 'Harga ramah; pastikan density tinggi & lapisan melamin menutup seluruh sisi agar tidak menggembung.', rawat: 'Jauhkan dari air; bersihkan setrika? kain lembap langsung dikeringkan; jangan dibongkar-pasang terlalu sering.' },
  'kayu blok': { pilih: 'Kayu blok (gabungan) lebih murah dari solid; cek sambungan perekat tidak berongga.', rawat: 'Sama seperti partikel: hindari air & gesekan kasar.' },
  stainless: { pilih: 'Pilih grade 304 untuk peralatan makan & meja dapur; las harus rata tanpa spina tajam.', rawat: 'Cuci dengan sabun lembut; hindari kawat berbulu kasar yang menggores.' },
  rotan: { pilih: 'Rotan sintetis tahan outdoor, rotan asli lebih estetis di indoor; cek anyaman rapat tanpa ujung menonjol.', rawat: 'Vacuum celah anyaman; lap lembap lalu keringkan; hindari hujan langsung untuk rotan asli.' },
  'kain katun': { pilih: 'Sarung kursi katun mudah dicuci; cek tarikan serat rapat & zipper kuat.', rawat: 'Cuci 30°C; jangan peras kasar; setrika sisi dalam.' },
  'kulit sintetis': { pilih: 'Pilih ketebalan ≥0,8 mm dan garis serat alami; sintetis murah sering mengelupas <2 tahun.', rawat: 'Lap lembap rutin; pakai leather conditioner 6 bulan sekali; jauhkan dari panas.' },
};

/** @param {string} [bahan] */
export function furniturTips(bahan) {
  if (!bahan) {
    const daftar = Object.keys(FURNITUR).map((n) => `◉ ${n}`).join('\n');
    return { teks: `🪑 Bahan furnitur tersedia:\n${daftar}\n\nContoh: .furnitur kayu jati` };
  }
  const f = cariBank(bahan, 'furnitur', FURNITUR);
  return { item: f, teks: `🪑 *${f.nama}*\n◉ Cara pilih: ${f.pilih}\n◉ Perawatan: ${f.rawat}` };
}

// ============================================================
// #461 TATA RUANG
// ============================================================
/** @param {{ jenisRumah?: string, anggaran?: number }} [o] */
export function tataRuang(o = {}) {
  const jenis = kunciUser(o.jenisRumah) || 'rumah tapak';
  const anggaran = Number(o.anggaran ?? 0);
  const tips = [
    '◉ *Ruang tamu:* 1 sofa 3 dudukan + 1 kursi tunggal + meja kecil; biarkan jalur lalu lintas ≥60 cm.',
    '◉ *Kamar:* ranjang ±40 cm dari dinding dua sisi; lampu tidur 3000 K agar hangat.',
    '◉ *Dapur:* segitiga kerja kompor-wastafel-kulkas saling dekat; gunakan rak dinding untuk berat ringan.',
    '◉ *Kamar mandi:* rak sudut & gantungan tahan karat; cermin besar bikin terasa lega.',
    '◉ *Warna 60-30-10:* 60% warna netral (dinding), 30% warna sekunder (perabot), 10% aksen (bantal, vas).',
  ];
  return {
    teks: `🏠 *Tata Ruang (${jenis})*\n${tips.join('\n')}${anggaran ? `\n\n◉ Anggaran Rp ${angka(anggaran)}: prioritas 40% sofa/ranjang, 25% lemari, 20% lampu & gorden, 15% aksesori.` : ''}\n\n_Cukup 1 perubahan besar per ruangan — hindari menumpuk dekorasi kecil._`,
  };
}

// ============================================================
// #462 KOLEKSI HOBI (persisten per userId — koleksi.json)
// ============================================================
const KOLEKSI_MAX = 200;
const koleksiDb = /** @type {Record<string, any[]>} */ (muat('koleksi.json', {}));

function simpanKoleksi() { simpan('koleksi.json', koleksiDb); }

/** @param {unknown} userId @param {{ nama: string, kategori: string, kondisi?: string, nilaiRupiah?: number }} d */
export function koleksiTambah(userId, d) {
  const id = kunciUser(userId);
  const daftar = koleksiDb[id] || (koleksiDb[id] = []);
  if (daftar.length >= KOLEKSI_MAX) throw new Error(`Koleksi penuh (maks ${KOLEKSI_MAX} item).`);
  const nama = kunciUser(d.nama);
  const kategori = kunciUser(d.kategori) || 'umum';
  if (!nama) throw new Error('Nama koleksi wajib diisi.');
  const rec = { id: `kl-${daftar.length + 1}`, nama, kategori, kondisi: kunciUser(d.kondisi) || 'baik', nilai: Number(d.nilaiRupiah ?? 0), t: Date.now() };
  daftar.push(rec);
  simpanKoleksi();
  return { ...rec };
}

/** @param {unknown} userId */
export function koleksiList(userId) {
  return [...(koleksiDb[kunciUser(userId)] || [])].reverse();
}

/** @param {unknown} userId @param {string} itemId */
export function koleksiHapus(userId, itemId) {
  const id = kunciUser(userId);
  const daftar = koleksiDb[id] || [];
  const i = daftar.findIndex((r) => r.id === kunciUser(itemId));
  if (i < 0) throw new Error(`Item "${itemId}" tidak ditemukan. Cek: .koleksi list`);
  const [dihapus] = daftar.splice(i, 1);
  simpanKoleksi();
  return { dihapus, sisa: daftar.length };
}

/** @param {unknown} userId */
export function koleksiRekap(userId) {
  const daftar = koleksiDb[kunciUser(userId)] || [];
  if (!daftar.length) throw new Error('Koleksi masih kosong. Tambah: .koleksi tambah <nama> | <kategori> | [nilai Rp]');
  const perKategori = {};
  let total = 0;
  for (const r of daftar) {
    perKategori[r.kategori] = perKategori[r.kategori] || { jumlah: 0, nilai: 0 };
    perKategori[r.kategori].jumlah += 1;
    perKategori[r.kategori].nilai += r.nilai || 0;
    total += r.nilai || 0;
  }
  const baris = Object.entries(perKategori).map(([k, v]) => `◉ ${k}: ${v.jumlah} item — Rp ${angka(v.nilai)}`).join('\n');
  return {
    total: daftar.length,
    totalNilai: total,
    perKategori,
    teks: `🧺 *Koleksi* — ${daftar.length} item · nilai total Rp ${angka(total)}\n${baris}`,
  };
}

// ============================================================
// #463 TANAMAN HIAS (persisten per chatId — tanamhias.json)
// ============================================================
const tanamDb = /** @type {Record<string, any[]>} */ (muat('tanamhias.json', {}));

function simpanTanam() { simpan('tanamhias.json', tanamDb); }

/** @param {unknown} chatId @param {{ nama: string, intervalHari: number, catatan?: string }} d */
export function tanamTambah(chatId, d) {
  const cid = kunciUser(chatId);
  const daftar = tanamDb[cid] || (tanamDb[cid] = []);
  if (daftar.length >= 50) throw new Error('Maksimal 50 tanaman per grup/chat.');
  const nama = kunciUser(d.nama);
  if (!nama) throw new Error('Nama tanaman wajib diisi.');
  const interval = Number(d.intervalHari);
  if (!Number.isFinite(interval) || interval < 1 || interval > 90) throw new Error('Interval siram harus 1-90 hari.');
  if (daftar.some((r) => r.nama.toLowerCase() === nama.toLowerCase())) throw new Error(`Tanaman "${nama}" sudah terdaftar.`);
  const rec = { nama, intervalHari: Math.round(interval), catatan: kunciUser(d.catatan) || '', terakhir: Date.now(), t: Date.now() };
  daftar.push(rec);
  simpanTanam();
  return { ...rec };
}

/** @param {unknown} chatId @param {number} [now] */
export function tanamJatuhTempo(chatId, now = Date.now()) {
  const daftar = tanamDb[kunciUser(chatId)] || [];
  if (!daftar.length) return { daftar: [], teks: '🌱 Belum ada tanaman terdaftar. Tambah: .tanamhias tambah <nama> <interval hari>' };
  const baris = daftar.map((r) => {
    const lewat = Math.floor((now - r.terakhir) / 86_400_000);
    const sisa = r.intervalHari - lewat;
    const status = sisa <= 0 ? '🚨 perlu siram!' : `sisa ${sisa} hari`;
    return `◉ ${r.nama}: ${status}${r.catatan ? ` — ${r.catatan}` : ''}`;
  });
  return { daftar, teks: `🌱 *Jadwal Siram*\n${baris.join('\n')}\n\nSiram: .tanamhias siram <nama>` };
}

/** @param {unknown} chatId @param {string} nama */
export function tanamSiram(chatId, nama) {
  const daftar = tanamDb[kunciUser(chatId)] || [];
  const r = daftar.find((x) => x.nama.toLowerCase() === kunciUser(nama).toLowerCase());
  if (!r) throw new Error(`Tanaman "${nama}" tidak ada. Cek: .tanamhias`);
  r.terakhir = Date.now();
  simpanTanam();
  return { ...r, teks: `💧 ${r.nama} disiram. Siram berikutnya ${r.intervalHari} hari lagi.` };
}

/** @param {unknown} chatId @param {string} nama */
export function tanamHapus(chatId, nama) {
  const cid = kunciUser(chatId);
  const daftar = tanamDb[cid] || [];
  const i = daftar.findIndex((x) => x.nama.toLowerCase() === kunciUser(nama).toLowerCase());
  if (i < 0) throw new Error(`Tanaman "${nama}" tidak ada.`);
  const [dihapus] = daftar.splice(i, 1);
  simpanTanam();
  return { dihapus, sisa: daftar.length };
}

// ============================================================
// #464 AIR FRYER / RICE COOKER
// ============================================================
const RESEP_ALAT = [
  { nama: 'Ayam madu air fryer', alat: 'air fryer', bahan: 'ayam', waktu: '20 menit 180°C (balik di menit ke-10)', isi: 'Ayam 4 potong + 2 sdm madu + 1 sdm kecap + bawang putih bubuk + garam. Marinasi 30 menit.' },
  { nama: 'Tempe goreng crispy air fryer', alat: 'air fryer', bahan: 'tempe', waktu: '12 menit 190°C', isi: 'Tempe tipis-lapis + 1 sdm minyak + garam + bubuk cabai. Semprot minyak supaya crispy.' },
  { nama: 'Ikan bakar air fryer', alat: 'air fryer', bahan: 'ikan', waktu: '15 menit 180°C', isi: 'Ikan kembung + jeruk nipis + sambal oelek + kecap. Bungkus aluminium foil agar lembut.' },
  { nama: 'Kentang wedges air fryer', alat: 'air fryer', bahan: 'kentang', waktu: '18 menit 200°C (kocok keranjang 2×)', isi: 'Kentang wedges + 1 sdm minyak + paprika + oregano. Tanpa goreng, lebih hemat minyak.' },
  { nama: 'Sayur panggang air fryer', alat: 'air fryer', bahan: 'sayur', waktu: '10-12 menit 190°C', isi: 'Brokoli/wortel/buncis + minyak zaitun + garam. Jangan terlalu padat agar matang rata.' },
  { nama: 'Nasi goreng rice cooker', alat: 'rice cooker', bahan: 'nasi', waktu: 'Mode cook ±15 menit, aduk 2×', isi: 'Nasi dingin + bumbu tumis (masak dulu di wajan 3 menit) + saus tiram + telur. Aduk rata lalu mode cook.' },
  { nama: 'Steamed cake rice cooker', alat: 'rice cooker', bahan: 'telur', waktu: 'Mode cook 35-40 menit', isi: '4 telur + 150 g gula kocok mengembang + 150 g tepung terigu + emulsi. Tuang, tekan cook; bila pindah warm, tunggu 5 menit lalu cook lagi.' },
  { nama: 'Capcay rice cooker', alat: 'rice cooker', bahan: 'sayur', waktu: 'Mode cook 20 menit', isi: 'Tumis bumbu dulu, masukkan sayur + air + saus tiram, cook sampai sayur layu.' },
  { nama: 'Bolu kukus rice cooker', alat: 'rice cooker', bahan: 'telur', waktu: 'Mode cook 30 menit + warm 10 menit', isi: 'Adonan bolu standar; alas wajan dialasi kertas roti agar tidak menempel.' },
  { nama: 'Rendang cepat rice cooker', alat: 'rice cooker', bahan: 'daging', waktu: 'Cook 2 siklus (±80 menit)', isi: 'Daging + santan + rendang instant + daun jeruk. Aduk tiap 20 menit agar tidak hangus dasar.' },
];

/** @param {string} alat @param {string} [bahan] */
export function alatMasakResep(alat, bahan) {
  const a = kunciUser(alat).toLowerCase();
  if (!a) return { resep: null, teks: `🍳 Pilih alat: air fryer atau rice cooker. Contoh: .alatmasak airfryer ayam` };
  const jenis = /rice|cooker/.test(a) ? 'rice cooker' : /air|fryer/.test(a) ? 'air fryer' : null;
  if (!jenis) throw new Error('Alat tidak dikenal. Pilihan: air fryer, rice cooker');
  let daftar = RESEP_ALAT.filter((r) => r.alat === jenis);
  if (bahan) {
    const k = kunciUser(bahan).toLowerCase();
    const saring = daftar.filter((r) => r.bahan.includes(k) || r.nama.toLowerCase().includes(k));
    if (!saring.length) throw new Error(`Bahan "${bahan}" tidak ada untuk ${jenis}. Pilihan: ${[...new Set(daftar.map((r) => r.bahan))].join(', ')}`);
    daftar = saring;
  }
  const r = daftar[0];
  return { resep: r, teks: `🍳 *${r.nama}*\n◉ ${r.isi}\n◉ Waktu: ${r.waktu}` };
}

/** @param {{ nama: string, isi: string, waktu: string }} r */
export function formatResepAlat(r) {
  return `🍳 *${r.nama}*\n◉ ${r.isi}\n◉ Waktu: ${r.waktu}`;
}

// ============================================================
// #465 PENGAWETAN HASIL PANEN
// ============================================================
const PANEN_SIMPAN = [
  { nama: 'cabai', cara: 'Cabai utuh kering di wadah kedap; cabai segar simpan 0-5°C di laci kulkas, awet 2-3 pekan.', suhu: '0-5°C', umur: '2-3 pekan (kulkas)' },
  { nama: 'bawang merah', cara: 'Simpan kering & berventilasi (jaring/jemuran kecil), jangan di plastik tertutup agar tidak berjamur.', suhu: 'Ruangan kering', umur: '1-2 bulan' },
  { nama: 'bawang putih', cara: 'Simpan utuh di tempat gelap & kering; kupas baru saat dipakai.', suhu: 'Ruangan kering', umur: '1-2 bulan' },
  { nama: 'kentang', cara: 'Simpan gelap, sejuk, berventilasi; jangan bareng bawang (saling mempercepat busuk).', suhu: '7-13°C', umur: '1-2 bulan' },
  { nama: 'singkong', cara: 'Jangan disimpan lama mentah; kupas, potong, bekukan atau langsung proses. Segar maksimal 3-5 hari.', suhu: 'Ruangan sejuk', umur: '3-5 hari' },
  { nama: 'gabah', cara: 'Keringkan sampai kadar air ±14% sebelum disimpan di karung di atas pallet, bukan lantai langsung.', suhu: 'Ruangan kering', umur: '3-6 bulan' },
  { nama: 'jagung', cara: 'Pipilan keringkan sampai bunyi "krek" saat dipatahkan; simpan kedap + daun salam untuk usir kutu.', suhu: 'Ruangan kering', umur: '3-4 bulan' },
  { nama: 'tomat', cara: 'Matang penuh simpan kulkas 0-5°C; setengah matang biarkan di suhu ruangan sampai matang.', suhu: '0-5°C (matang)', umur: '5-7 hari' },
  { nama: 'buah naga', cara: 'Simpan utuh di kulkas 5-10°C; jangan dicuci sebelum disimpan.', suhu: '5-10°C', umur: '1-2 pekan' },
  { nama: 'mangga', cara: 'Mentah bungkus kertas di ruangan; matang simpan kulkas 5-10°C.', suhu: '5-10°C (matang)', umur: '5-7 hari' },
];

/** @param {string} komoditas */
export function panenSimpan(komoditas) {
  if (!kunciUser(komoditas)) {
    const daftar = PANEN_SIMPAN.map((p) => `◉ ${p.nama}`).join('\n');
    return { item: null, teks: `🌾 Komoditas tersedia:\n${daftar}\n\nContoh: .panensimpan cabai` };
  }
  const k = kunciUser(komoditas).toLowerCase();
  const p = PANEN_SIMPAN.find((x) => x.nama.toLowerCase() === k)
    || PANEN_SIMPAN.find((x) => x.nama.toLowerCase().includes(k) || k.includes(x.nama.toLowerCase()));
  if (!p) throw new Error(`"${komoditas}" tidak ada di bank panen. Pilihan: ${PANEN_SIMPAN.map((x) => x.nama).slice(0, 8).join(', ')}, ...`);
  return { item: p, teks: formatPanenSimpan(p) };
}

/** @param {{ nama: string, cara: string, suhu: string, umur: string }} p */
export function formatPanenSimpan(p) {
  return `🌾 *Simpan ${p.nama}*\n◉ Cara: ${p.cara}\n◉ Suhu: ${p.suhu}\n◉ Umur simpan: ${p.umur}`;
}

// ============================================================
// #466 BUKU RESEP PRIBADI (persisten per userId — resepsaya.json)
// ============================================================
const RESEP_MAX = 100;
const resepDb = /** @type {Record<string, any[]>} */ (muat('resepsaya.json', {}));

function simpanResep() { simpan('resepsaya.json', resepDb); }

/** @param {unknown} userId @param {{ nama: string, bahan: string, langkah: string, porsi?: number }} d */
export function resepTambah(userId, d) {
  const id = kunciUser(userId);
  const daftar = resepDb[id] || (resepDb[id] = []);
  if (daftar.length >= RESEP_MAX) throw new Error(`Buku resep penuh (maks ${RESEP_MAX}).`);
  const nama = kunciUser(d.nama);
  if (!nama || !kunciUser(d.bahan) || !kunciUser(d.langkah)) throw new Error('Nama, bahan, dan langkah wajib diisi. Contoh: .resepsaya tambah <nama> | <bahan> | <langkah>');
  if (daftar.some((r) => r.nama.toLowerCase() === nama.toLowerCase())) throw new Error(`Resep "${nama}" sudah ada.`);
  const rec = { nama, bahan: kunciUser(d.bahan), langkah: kunciUser(d.langkah), porsi: Number(d.porsi ?? 2), t: Date.now() };
  daftar.push(rec);
  simpanResep();
  return { ...rec };
}

/** @param {unknown} userId @param {string} kata */
export function resepCari(userId, kata) {
  const daftar = resepDb[kunciUser(userId)] || [];
  if (!daftar.length) throw new Error('Buku resep kosong. Tambah: .resepsaya tambah <nama> | <bahan> | <langkah>');
  const k = kunciUser(kata).toLowerCase();
  const cocok = k ? daftar.filter((r) => r.nama.toLowerCase().includes(k) || r.bahan.toLowerCase().includes(k)) : daftar;
  if (!cocok.length) throw new Error(`Resep dengan kata "${kata}" tidak ditemukan.`);
  return cocok;
}

/** @param {unknown} userId @param {string} nama */
export function resepHapus(userId, nama) {
  const id = kunciUser(userId);
  const daftar = resepDb[id] || [];
  const i = daftar.findIndex((r) => r.nama.toLowerCase() === kunciUser(nama).toLowerCase());
  if (i < 0) throw new Error(`Resep "${nama}" tidak ada.`);
  const [dihapus] = daftar.splice(i, 1);
  simpanResep();
  return { dihapus, sisa: daftar.length };
}

/** @param {unknown} userId */
export function resepBuku(userId) {
  return [...(resepDb[kunciUser(userId)] || [])].reverse();
}

// ============================================================
// #467 JADWAL BERSIH-BERSIH
// ============================================================
/** @param {{ jumlahPenghuni?: number, luas?: number }} [o] */
export function jadwalBersih(o = {}) {
  const penghuni = Math.max(1, Number(o.jumlahPenghuni ?? 3));
  const luas = Math.max(20, Number(o.luas ?? 60));
  const harian = ['Rapikan kasur & meja', 'Cuci piring setiap habis makan', 'Sapu area padat (dapur & ruang tamu)', 'Pel lantai basah'];
  const mingguan = ['Ganti sarung bantal & sprei', 'Vacuum/debu sofa & karpet', 'Bersihkan kamar mandi (kloset, keran, lantai)', 'Lap jendela & cermin', 'Buang sampah besar & cuci tempat sampah'];
  const bulanan = ['Cuci kulkas & cek kedaluwarsa', 'Bersihkan kap mesin cuci', 'Vacuum kasur (anti tungau)', 'Bersihkan celah jendela & exhaust fan', 'Lap plafon & lampu'];
  const bagi = (daftar) => daftar.map((t, i) => `◉ ${t}${penghuni > 1 ? ` — giliran penghuni #${(i % penghuni) + 1}` : ''}`).join('\n');
  return {
    teks: `🧹 *Jadwal Bersih-bersih* (${penghuni} penghuni, ±${luas} m²)\n\n*Harian (15-20 menit):*\n${bagi(harian)}\n\n*Mingguan (bagi 2 hari akhir pekan):*\n${bagi(mingguan)}\n\n*Bulanan (pilih 1 akhir pekan):*\n${bagi(bulanan)}\n\n_Rumah ${luas > 100 ? 'lebih dari 100 m²: tambahkan 1 sesi mingguan khusus area belakang/garasi._' : '_Total usaha harian ±20 menit bila dibagi rata._'}`,
  };
}

// ============================================================
// #468 DECLUTTERING
// ============================================================
const DECLUTTER = {
  lemari: { isi: 'Aturan 1 tahun: baju tak dipakai 12 bulan → kotak donasi. Metode 4 box: Simpan / Donasi / Buang / Ragu (kotak Ragu wajib ada tanggal, buka lagi 3 bulan).' },
  dapur: { isi: 'Satu alat satu fungsi — sisakan yang dipakai ≥1×/bulan. Cek kedaluwarsa bumbu per 3 bulan. Gelas/plastik tanpa pasangan tutup → daur ulang.' },
  dokumen: { isi: 'Kotak aktif (tagihan, kontrak) vs arsip (maks 5 tahun pajak). Digitalisasi kartu & struk penting dengan foto. Amplop & brosur langsung kertas daur ulang.' },
  'mainan anak': { isi: 'Rotasi: simpan separuh, tampilkan separuh tiap 2 pekan. Sertakan anak saat memilih agar belajar memutuskan. Mainan rusak → buang, mainan utuh jarang main → donasi.' },
  gudang: { isi: 'Buat 3 zona: kertas/kardus, peralatan, olahraga. Pakai rak bertingkat & kotak transparan berlabel. Aturan: barang tak dipakai 1 tahun & tidak bernilai sentimental → jual/donasikan.' },
};

/** @param {string} [ruangan] */
export function declutterTips(ruangan) {
  if (!ruangan) {
    return {
      teks: `📦 *Decluttering: Metode 4 Box*\n◉ Siapkan 4 kotak: Simpan · Donasi · Buang · Ragu (beri tanggal, buka kembali 3 bulan).\n◉ Aturan 1 tahun: belum dipakai setahun → bukan "mungkin nanti", donate.\n◉ Kerjakan 1 area kecil (satu rak) per sesi 20 menit, jangan seluruh rumah sekaligus.\n◉ Foto kondisi "sesudah" sebagai motivasi.\n\nArea detail: ${Object.keys(DECLUTTER).map((n) => `.${n}`).join(' · ')}\nContoh: .declutter lemari`,
    };
  }
  const d = cariBank(ruangan, 'area declutter', DECLUTTER);
  return { item: d, teks: `📦 *Declutter ${d.nama}*\n${d.isi}` };
}

// ============================================================
// #469 KEAMANAN PANGAN
// ============================================================
const PANGAN = {
  'zonasi kulkas': { isi: 'Pintu: saus & minuman (paling hangat). Rak tengah: sisa masakan & susu. Rak atas: makanan siap makan. Laci bawah: sayur-buah. Beku: daging & ikan. Jangan penuhi 100% — udara perlu sirkulasi.' },
  'danger zone': { isi: '5-60°C adalah zona bahaya bakteri. Makanan matang jangan dibiarkan >2 jam di suhu ruangan (≤1 jam saat panas >32°C). Dinginkan sisa makanan cepat lalu simpan <5°C.' },
  'tanda basi': { isi: 'Bau asam/manis busuk, lengket berlendir, warna berubah, atau kembang (kaleng/kemasan). Jamur muncul atau ada salah satu tanda → buang, jangan "tes rasa".' },
  'thawing aman': { isi: 'Cairkan di kulkas semalaman (teraman), air dingin mengalir dalam plastik kedap (tiap 30 menit ganti), atau mode defrost microwave langsung dimasak. Jangan cair di suhu ruangan.' },
  'sisa makanan': { isi: 'Pisahkan porsi kecil wadah dangkal agar cepat dingin. Sisa matang aman 3-4 hari di kulkas; nasi maksimal 1 hari; kuah santan 1-2 hari. Panaskan sampai mendidih penuh sebelum dimakan lagi.' },
  'bekas ayam': { isi: 'Talenan & pisau ayam mentah jangan dipakai untuk sayur tanpa dicuci sabun air panas. Cuci tangan 20 detik setelah pegang ayam mentah. Daging ayam beku aman 9-12 bulan.' },
  'simpan bumbu': { isi: 'Bumbu bubuk: kabinet kering & gelap, tutup rapat. Bumbu segar (lengkuas, jahe): kulkas dibungkus kertas, bukan plastik. Kecap & saus terbuka: kulkas agar tidak berfermenasi.' },
  kaleng: { isi: 'Kaleng kembang, berkarat di seam, atau penyok dalam → langsung buang (risiko botulisme). Kaleng terbuka pindahkan ke wadah kaca/plastik, jangan simpan memakai kalengnya.' },
};

const PANGAN_DISCLAIMER = '_Edukasi keamanan pangan umum; bila ragu dengan kondisi makanan, lebih aman dibuang._';

/** @param {string} [topik] */
export function panganAman(topik) {
  if (!topik) {
    const daftar = Object.keys(PANGAN).map((n) => `◉ ${n}`).join('\n');
    return { teks: `🍽️ *Keamanan Pangan Rumah* — topik:\n${daftar}\n\nContoh: .panganaman danger zone\n\n${PANGAN_DISCLAIMER}` };
  }
  const p = cariBank(topik, 'keamanan pangan', PANGAN);
  return { item: p, teks: `🍽️ *${p.nama}*\n${p.isi}\n\n${PANGAN_DISCLAIMER}` };
}

/** Ambil daftar kunci bank generik untuk pesan bantuan. */
export function rumah2BankList() {
  return {
    perkakas: Object.keys(PERKAKAS),
    listrik: Object.keys(LISTRIK_PANDUAN),
    furnitur: Object.keys(FURNITUR),
    panen: PANEN_SIMPAN.map((p) => p.nama),
    declutter: Object.keys(DECLUTTER),
    pangan: Object.keys(PANGAN),
  };
}
