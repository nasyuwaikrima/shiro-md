// Fitur layanan publik (bank statis + builder URL resmi, tanpa API berbayar):
// cek resi paket (URL tracking resmi 6 kurir), jadwal kereta KAI (rute populer),
// info lowongan kerja (pola lowongan + link pencarian portal), beasiswa (10
// program), cek IMEI (validasi Luhn 15 digit), estimasi tarif tol (rute utama
// golongan I), jadwal KRL Commuter Line & TransJakarta, dan jadwal ferry
// domestik. Semua fungsi menerima opsi { fetchImpl } (bawaan globalThis.fetch
// dengan AbortSignal.timeout(10.000)) dan bila opsi `endpoint` diisi, data
// diambil dari endpoint JSON kustom itu; tanpa endpoint, jawaban dari bank
// statis yang diberi label "bukan real-time" + disclaimer sumber resmi.
// Dipakai command .resi, .kereta, .lowongan, .beasiswa, .imei, .tariftol, .krl,
// .transjakarta, dan .kapal.

/** Label usia data statis, dicantumkan di semua keluaran. */
export const PERIODE_DATA = 'per akhir 2025';

/** @param {unknown} [opts] @returns {Record<string, any>} */
function opsi(opts) {
  return opts && typeof opts === 'object' ? /** @type {Record<string, any>} */ (opts) : {};
}

/** @param {unknown} teks @returns {string} */
function norm(teks) {
  return String(teks ?? '').trim().toLowerCase().replace(/\s+/g, ' ');
}

/** @param {string} nama @returns {string} */
const salahLayanan = (nama) => `Layanan ${nama} sedang tidak bisa dihubungi, coba lagi nanti.`;

/** @typedef {(url: string, init?: any) => Promise<any>} FetchFungsi */

/** Siapkan fetchImpl dari opsi, atau fetch bawaan dengan timeout 10 detik. @param {Record<string, any>} o @returns {{ impl: FetchFungsi, init: Record<string, any> | undefined }} */
function siapFetch(o) {
  const impl = o.fetchImpl ?? globalThis.fetch;
  if (typeof impl !== 'function') throw new Error('Fungsi fetch tidak tersedia di lingkungan ini.');
  const init = o.fetchImpl == null && typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout === 'function'
    ? { signal: AbortSignal.timeout(10_000) }
    : undefined;
  return { impl: /** @type {FetchFungsi} */ (impl), init };
}

/** GET satu URL + cek status; selain 200 dianggap layanan rusak. @param {string} url @param {Record<string, any>} o @param {string} nama @returns {Promise<any>} */
async function ambilRes(url, o, nama) {
  const { impl, init } = siapFetch(o);
  let res;
  try {
    res = await impl(url, init);
  } catch {
    throw new Error(salahLayanan(nama));
  }
  if (!res || res.ok === false || Number(res.status) !== 200) throw new Error(salahLayanan(nama));
  return res;
}

/** @param {any} res @param {string} nama @returns {Promise<any>} */
async function bacaJson(res, nama) {
  if (res && typeof res.json === 'function') {
    try {
      return await res.json();
    } catch {
      // coba lewat text()
    }
  }
  try {
    return JSON.parse(String(await res?.text()));
  } catch {
    throw new Error(salahLayanan(nama));
  }
}

/** @typedef {{ kustom: true, endpoint: string, data: any, teks: string }} HasilKustom */

/**
 * Bila opsi `endpoint` diisi, ambil JSON dari situ memakai fetchImpl; kalau
 * kosong, kembalikan null (fitur jatuh ke bank statis).
 * @param {string} judul
 * @param {string} nama
 * @param {Record<string, any>} o
 * @returns {Promise<HasilKustom | null>}
 */
async function kustomAtauNull(judul, nama, o) {
  const url = String(o.endpoint ?? '').trim();
  if (!url) return null;
  const data = await bacaJson(await ambilRes(url, o, nama), nama);
  return {
    kustom: true, endpoint: url, data,
    teks: [judul, `◉ Sumber : ${nama} — endpoint kustom`, `◉ URL : ${url}`, '', String(JSON.stringify(data)).slice(0, 1200)].join('\n'),
  };
}

/** @param {unknown} [nilai] @returns {number} */
function cekJumlah(nilai) {
  if (nilai == null || nilai === '') return 5;
  const n = Number(nilai);
  if (!Number.isFinite(n)) return 5;
  return Math.min(10, Math.max(1, Math.round(n)));
}

// --- #28 cek resi paket (URL tracking resmi, bukan real-time) ---

/** @typedef {{ nama: string, situs: string, pola: string, tips: string[] }} EntriResi */

/**
 * Bank kurir + pola URL halaman cek resi resmi (halaman situs, bukan API).
 * URL diverifikasi langsung mengarah ke domain resmi kurir.
 * @type {Record<string, EntriResi>}
 */
export const BANK_RESI = {
  jne: {
    nama: 'JNE', situs: 'jne.co.id',
    pola: 'https://jne.co.id/tracking-package?awb={resi}',
    tips: ['Tempel nomor resi di kolom lacak kiriman pada halaman itu.'],
  },
  jnt: {
    nama: 'J&T Express', situs: 'jet.co.id',
    pola: 'https://www.jet.co.id/track?receipt_number={resi}',
    tips: ['Bila kolom isian kosong, masukkan nomor resi secara manual.'],
  },
  sicepat: {
    nama: 'SiCepat Ekspres', situs: 'sicepat.com',
    pola: 'https://www.sicepat.com/cekResi?resi={resi}',
    tips: ['Situs kadang meminta verifikasi browser; coba lagi atau pakai aplikasi SiCepat.'],
  },
  anteraja: {
    nama: 'AnterAja', situs: 'anteraja.id',
    pola: 'https://anteraja.id/tracking?search={resi}',
    tips: ['Bila hasil kosong, buka anteraja.id/tracking lalu tempel resi.'],
  },
  pos: {
    nama: 'Pos Indonesia', situs: 'posindonesia.co.id',
    pola: 'https://www.posindonesia.co.id/id/tracking?awb={resi}',
    tips: ['Kiriman luar negeri tetap bisa dilacak di halaman yang sama.'],
  },
  spx: {
    nama: 'Shopee Express (SPX)', situs: 'spx.co.id',
    pola: 'https://spx.co.id/shipment/tracking?trackingNumber={resi}',
    tips: ['Pengiriman order Shopee juga bisa dilacak dari menu Pesanan di aplikasi.'],
  },
};

/** @type {Record<string, string>} */
const ALIAS_RESI = {
  'j&t': 'jnt', 'j&t express': 'jnt', jt: 'jnt',
  'si cepat': 'sicepat', 'sicepat ekspres': 'sicepat',
  'anter ajo': 'anteraja',
  'pos indonesia': 'pos',
  shopee: 'spx', 'shopee express': 'spx', shopeex: 'spx',
};

export const DISCLAIMER_RESI = 'Tautan di atas halaman resmi kurir, bukan data real-time; status paling akurat selalu di situs/aplikasi kurir. Bila tautan berubah, buka situs utama lalu tempel nomor resi.';

/** @param {unknown} kurir @returns {string} */
function kunciKurir(kurir) {
  const k = norm(kurir);
  if (!k) throw new Error('Kurir wajib diisi. Pilihan: jne, jnt, sicepat, anteraja, pos, spx.');
  const kunci = ALIAS_RESI[k] ?? k;
  if (!(/** @type {Record<string, any>} */ (BANK_RESI)[kunci])) {
    throw new Error(`Kurir "${String(kurir).trim()}" tidak dikenal. Pilihan: ${Object.keys(BANK_RESI).join(', ')}.`);
  }
  return kunci;
}

/**
 * Bangun URL halaman cek resi resmi (murni operasi string, tanpa jaringan).
 * @param {unknown} kurir jne, jnt, sicepat, anteraja, pos, spx.
 * @param {unknown} nomor Nomor resi.
 * @returns {string} URL tracking resmi kurir.
 */
export function resiLink(kurir, nomor) {
  const resi = String(nomor ?? '').replace(/\s+/g, '');
  if (!resi) throw new Error('Nomor resi wajib diisi.');
  const entri = /** @type {Record<string, any>} */ (BANK_RESI)[kunciKurir(kurir)];
  return entri.pola.replace('{resi}', encodeURIComponent(resi));
}

/**
 * Info cek resi: URL resmi kurir + tips. Data pelacakan tidak tersedia
 * otomatis (tidak ada API publik gratis yang stabil), jadi hasilnya diberi
 * label jujur "bukan real-time".
 * @param {unknown} kurir
 * @param {unknown} nomorResi
 * @param {{ fetchImpl?: unknown, endpoint?: unknown }} [opts]
 * @returns {Promise<HasilKustom | { kurir: string, nama: string, resi: string, link: string, tips: string[], disclaimer: string, teks: string }>}
 */
export async function resiCek(kurir, nomorResi, opts) {
  const o = opsi(opts);
  const kustom = await kustomAtauNull('📦 *Cek Resi*', 'Cek Resi', o);
  if (kustom) return kustom;
  const kunci = kunciKurir(kurir);
  const entri = /** @type {Record<string, any>} */ (BANK_RESI)[kunci];
  const resi = String(nomorResi ?? '').replace(/\s+/g, '');
  const link = resiLink(kunci, resi);
  const teks = [
    `📦 *Cek Resi ${entri.nama}*`,
    `◉ Resi : ${resi}`,
    `◉ Kurir : ${entri.nama} (${entri.situs})`,
    `◉ Cek resmi : ${link}`,
    '◉ Status : bot ini tidak menarik data pelacakan — bukan real-time, buka tautan resmi di atas',
    '◉ Tips :',
    ...entri.tips.map((t) => `   ◉ ${t}`),
    '', `_${DISCLAIMER_RESI}_`,
  ].join('\n');
  return { kurir: kunci, nama: entri.nama, resi, link, tips: [...entri.tips], disclaimer: DISCLAIMER_RESI, teks };
}

// --- #29 jadwal kereta KAI (bank statis rute populer) ---

/** @typedef {{ asal: string, stasiunAsal: string, tujuan: string, stasiunTujuan: string, kereta: string[], jam: string, durasi: string, harga: string }} EntriKereta */

/**
 * Rute kereta api populer: jam keberangkatan kasar & rentang harga kelas
 * reguler. Jam bisa berbeda tiap hari; anggap perkiraan.
 * @type {EntriKereta[]}
 */
export const BANK_KERETA = [
  {
    asal: 'Jakarta', stasiunAsal: 'Gambir', tujuan: 'Bandung', stasiunTujuan: 'Bandung',
    kereta: ['Argo Parahyangan (eksekutif & ekonomi premium)'],
    jam: '±05.40-19.20 (beberapa jadwal per hari)', durasi: '±3 jam', harga: '±Rp110.000-190.000',
  },
  {
    asal: 'Jakarta', stasiunAsal: 'Gambir / Pasar Senen', tujuan: 'Surabaya', stasiunTujuan: 'Pasar Turi / Gubeng',
    kereta: ['Bima (eksekutif)', 'Argo Bromo Anggrek (eksekutif)', 'Sembrani (eksekutif & ekonomi premium)'],
    jam: '±06.00-19.00 (beberapa jadwal per hari)', durasi: '±9-11 jam', harga: '±Rp180.000-600.000',
  },
  {
    asal: 'Jakarta', stasiunAsal: 'Gambir / Pasar Senen', tujuan: 'Yogyakarta', stasiunTujuan: 'Tugu / Lempuyangan',
    kereta: ['Taksaka (eksekutif & ekonomi premium)', 'Gajahwong (ekonomi)'],
    jam: '±06.00-20.00 (beberapa jadwal per hari)', durasi: '±8-9 jam', harga: '±Rp130.000-450.000',
  },
  {
    asal: 'Jakarta', stasiunAsal: 'Gambir / Pasar Senen', tujuan: 'Semarang', stasiunTujuan: 'Tawang / Poncol',
    kereta: ['Argo Muria (eksekutif)', 'Fajar Bisnise (eksekutif & ekonomi premium)', 'Kedung Sepur (ekonomi)'],
    jam: '±06.30-20.00 (beberapa jadwal per hari)', durasi: '±6-9 jam', harga: '±Rp120.000-380.000',
  },
  {
    asal: 'Jakarta', stasiunAsal: 'Gambir / Pasar Senen', tujuan: 'Solo', stasiunTujuan: 'Palur / Balapan',
    kereta: ['Argo Dwipangga (eksekutif)', 'Kahuripan (ekonomi)'],
    jam: '±06.50-21.00 (beberapa jadwal per hari)', durasi: '±7-10 jam', harga: '±Rp120.000-400.000',
  },
  {
    asal: 'Jakarta', stasiunAsal: 'Pasar Senen', tujuan: 'Malang', stasiunTujuan: 'Kotabaru',
    kereta: ['Brawijaya (eksekutif & ekonomi premium)', 'Jayakarta (eksekutif & ekonomi)'],
    jam: '±14.00-16.00 (jadwal sore/malam)', durasi: '±12-14 jam', harga: '±Rp150.000-400.000',
  },
  {
    asal: 'Jakarta', stasiunAsal: 'Gambir / Pasar Senen', tujuan: 'Cirebon', stasiunTujuan: 'Cirebon',
    kereta: ['Cirebon Express (eksekutif)', 'Menoreh (eksekutif & ekonomi)'],
    jam: '±05.00-19.00 (beberapa jadwal per hari)', durasi: '±3-4 jam', harga: '±Rp65.000-150.000',
  },
  {
    asal: 'Bandung', stasiunAsal: 'Bandung', tujuan: 'Malang', stasiunTujuan: 'Kotabaru',
    kereta: ['Malabar (eksekutif & ekonomi)'],
    jam: '±15.30 (sore, tiba pagi)', durasi: '±12 jam', harga: '±Rp180.000-350.000',
  },
  {
    asal: 'Yogyakarta', stasiunAsal: 'Tugu / Lempuyangan', tujuan: 'Surabaya', stasiunTujuan: 'Gubeng / Pasar Turi',
    kereta: ['Sancaka (eksekutif & ekonomi premium)', 'Sancaka Pagi (ekonomi)'],
    jam: '±06.00-09.00 (pagi & siang)', durasi: '±4-5 jam', harga: '±Rp90.000-250.000',
  },
  {
    asal: 'Surabaya', stasiunAsal: 'Pasar Turi / Gubeng', tujuan: 'Malang', stasiunTujuan: 'Kotalama / Kotabaru',
    kereta: ['Kertajaya (ekonomi)'],
    jam: '±05.00-17.00 (beberapa jadwal per hari)', durasi: '±2-3 jam', harga: '±Rp20.000-40.000',
  },
];

export const DISCLAIMER_KERETA = 'Jadwal dan harga di atas ringkasan umum yang berubah-ubah; jadwal resmi dan pembelian tiket hanya di kai.id atau aplikasi Access by KAI.';

/**
 * Jadwal kasar kereta api rute populer (bank statis; bukan data live KAI).
 * @param {unknown} [stasiunAwal] Kota/stasiun asal, mis. jakarta, gambir, bandung.
 * @param {{ jumlah?: unknown, fetchImpl?: unknown, endpoint?: unknown }} [opts]
 * @returns {Promise<HasilKustom | { asal: string | null, jumlah: number, daftar: EntriKereta[], disclaimer: string, teks: string }>}
 */
export async function keretaJadwal(stasiunAwal, opts) {
  let o = opsi(opts);
  if (stasiunAwal != null && typeof stasiunAwal === 'object') {
    o = { .../** @type {Record<string, any>} */ (stasiunAwal), ...o };
    stasiunAwal = undefined;
  }
  const kustom = await kustomAtauNull('🚆 *Jadwal Kereta API*', 'Jadwal Kereta', o);
  if (kustom) return kustom;
  const k = norm(stasiunAwal);
  const daftar = k
    ? BANK_KERETA.filter((e) => norm(`${e.asal} ${e.stasiunAsal}`).includes(k) || k.includes(norm(e.asal)))
    : BANK_KERETA;
  if (daftar.length === 0) {
    const pilihan = [...new Set(BANK_KERETA.map((e) => e.asal))].join(', ');
    throw new Error(`Kota/stasiun asal "${String(stasiunAwal).trim()}" tidak ditemukan. Pilihan asal: ${pilihan}.`);
  }
  const teks = [
    `🚆 *Jadwal Kereta API* (ringkasan statis ${PERIODE_DATA})`,
    `◉ Asal : ${k ? `"${String(stasiunAwal).trim()}"` : 'semua rute'}`,
    `◉ Rute : ${daftar.length} dari ${BANK_KERETA.length} rute populer`,
    '',
    ...daftar.map((e, i) => [
      `◉ ${i + 1}. *${e.asal} (${e.stasiunAsal}) → ${e.tujuan} (${e.stasiunTujuan})*`,
      `   ◉ Kereta : ${e.kereta.join('; ')}`,
      `   ◉ Keberangkatan : ${e.jam}`,
      `   ◉ Durasi : ${e.durasi}`,
      `   ◉ Harga : ${e.harga}`,
    ].join('\n')),
    '', `_${DISCLAIMER_KERETA}_`,
  ].join('\n');
  return { asal: k ? String(stasiunAwal).trim() : null, jumlah: daftar.length, daftar: [...daftar], disclaimer: DISCLAIMER_KERETA, teks };
}

// --- #37 info lowongan kerja (pola lowongan + link pencarian portal) ---

/** @typedef {{ posisi: string, bidang: string, lokasi: string, gaji: string }} EntriLowongan */

/**
 * Contoh pola lowongan umum: posisi, bidang, lokasi, dan rentang gaji wajar
 * (pola pasar kerja Indonesia ${PERIODE_DATA}, bukan lowongan live).
 * @type {EntriLowongan[]}
 */
export const BANK_LOWONGAN = [
  { posisi: 'Kasir', bidang: 'Ritel & F&B', lokasi: 'Jakarta, Bogor, kota besar', gaji: 'Rp3,0-4,0 juta/bulan' },
  { posisi: 'Admin Gudang', bidang: 'Logistik & Gudang', lokasi: 'Jabodetabek, Sidoarjo', gaji: 'Rp3,5-4,5 juta/bulan' },
  { posisi: 'Sales/Marketing', bidang: 'Penjualan', lokasi: 'Kota besar (target + komisi)', gaji: 'Rp4,0-8,0 juta/bulan + komisi' },
  { posisi: 'Barista', bidang: 'F&B / Kafe', lokasi: 'Jakarta, Bandung, DIY', gaji: 'Rp3,0-4,0 juta/bulan' },
  { posisi: 'Guru TK', bidang: 'Pendidikan', lokasi: 'Kota & daerah', gaji: 'Rp2,5-4,0 juta/bulan' },
  { posisi: 'Operator Produksi', bidang: 'Manufaktur', lokasi: 'Kawasan industri Bekasi, Karawang, Sidoarjo', gaji: 'Rp4,0-5,5 juta/bulan + lembur' },
  { posisi: 'Customer Service', bidang: 'Operasional & Layanan', lokasi: 'Jabodetabek', gaji: 'Rp3,5-5,0 juta/bulan' },
  { posisi: 'Driver Armada', bidang: 'Transportasi', lokasi: 'Kota besar (SIM A/B aktif)', gaji: 'Rp3,5-5,0 juta/bulan' },
  { posisi: 'Web Developer Junior', bidang: 'IT / Teknologi', lokasi: 'Jabodetabek atau remote', gaji: 'Rp6,0-15,0 juta/bulan' },
  { posisi: 'Desainer Grafis', bidang: 'Kreatif & Desain', lokasi: 'Kota besar atau remote', gaji: 'Rp4,0-8,0 juta/bulan' },
];

export const DISCLAIMER_LOWONGAN = 'Daftar di atas contoh pola lowongan umum, bukan lowongan live; selalu verifikasi ke portal/perusahaan resmi dan waspadai penipuan yang meminta bayaran di muka.';

/**
 * Tiga tautan pencarian kerja dari kata kunci (murni URL builder).
 * @param {unknown} kataKunci
 * @returns {{ kataKunci: string, jobstreet: string, glints: string, linkedin: string }}
 */
export function lowonganLink(kataKunci) {
  const kata = String(kataKunci ?? '').trim();
  if (!kata) throw new Error('Kata kunci lowongan wajib diisi.');
  const q = encodeURIComponent(kata);
  return {
    kataKunci: kata,
    jobstreet: `https://www.jobstreet.co.id/id/job-search?q=${q}&sort=createdAt`,
    glints: `https://glints.com/id/opportunities/jobs?q=${q}`,
    linkedin: `https://www.linkedin.com/jobs/search/?keywords=${q}&location=Indonesia`,
  };
}

/** @param {EntriLowongan} e @returns {string} */
function blokLowongan(e) {
  const link = lowonganLink(e.posisi);
  return [
    `◉ *${e.posisi}* (${e.bidang})`,
    `   ◉ Lokasi : ${e.lokasi}`,
    `   ◉ Gaji : ${e.gaji}`,
    `   ◉ Cari di JobStreet : ${link.jobstreet}`,
    `   ◉ Cari di Glints : ${link.glints}`,
    `   ◉ Cari di LinkedIn : ${link.linkedin}`,
  ].join('\n');
}

/**
 * Info lowongan kerja: contoh pola lowongan + link pencarian JobStreet,
 * Glints, dan LinkedIn yang dibangun dari kata kunci.
 * @param {unknown} [bidang] Kata kunci bidang/posisi, mis. "kasir", "it".
 * @param {{ jumlah?: unknown, fetchImpl?: unknown, endpoint?: unknown }} [opts]
 * @returns {Promise<HasilKustom | { bidang: string | null, jumlah: number, daftar: EntriLowongan[], disclaimer: string, teks: string }>}
 */
export async function lowonganCari(bidang, opts) {
  let o = opsi(opts);
  if (bidang != null && typeof bidang === 'object') {
    o = { .../** @type {Record<string, any>} */ (bidang), ...o };
    bidang = undefined;
  }
  const kustom = await kustomAtauNull('💼 *Info Lowongan Kerja*', 'Lowongan Kerja', o);
  if (kustom) return kustom;
  const k = norm(bidang);
  const daftar = k
    ? BANK_LOWONGAN.filter((e) => norm(`${e.posisi} ${e.bidang}`).includes(k))
    : BANK_LOWONGAN;
  if (daftar.length === 0) {
    const pilihan = [...new Set(BANK_LOWONGAN.map((e) => e.bidang))].join(', ');
    throw new Error(`Bidang "${String(bidang).trim()}" tidak ditemukan. Pilihan bidang: ${pilihan}.`);
  }
  const dipilih = daftar.slice(0, cekJumlah(o.jumlah));
  const teks = [
    `💼 *Info Lowongan Kerja* (pola umum ${PERIODE_DATA})`,
    `◉ Bidang : ${k ? `"${String(bidang).trim()}"` : 'semua'}`,
    `◉ Contoh : ${dipilih.length} dari ${daftar.length} pola lowongan`,
    '',
    ...dipilih.map(blokLowongan),
    '', `_${DISCLAIMER_LOWONGAN}_`,
  ].join('\n');
  return { bidang: k ? String(bidang).trim() : null, jumlah: dipilih.length, daftar: dipilih, disclaimer: DISCLAIMER_LOWONGAN, teks };
}

// --- #38 info beasiswa (bank statis program resmi) ---

/** @typedef {{ nama: string, penyelenggara: string, jenjang: string, syarat: string, deadline: string, situs: string }} EntriBeasiswa */

/**
 * Beasiswa yang umum diikuti warga Indonesia (plus Darmasiswa untuk WNA).
 * Deadline adalah pola umum tiap tahun, bukan tanggal pasti.
 * @type {EntriBeasiswa[]}
 */
export const BANK_BEASISWA = [
  {
    nama: 'LPDP', penyelenggara: 'Kementerian Keuangan RI', jenjang: 'S2 & S3 dalam dan luar negeri',
    syarat: 'WNI, lulusan S1/S2, lolos seleksi LPDP (subtantif & onboarding), tidak terikat beasiswa lain',
    deadline: 'umum ±Januari-Februari (Reguler 1) & ±Mei-Juni (Reguler 2)', situs: 'lpdp.kemenkeu.go.id',
  },
  {
    nama: 'Beasiswa Unggulan', penyelenggara: 'Kemendiktisaintek RI', jenjang: 'S1, S2 & S3 dalam negeri',
    syarat: 'WNI, IPK minimum sesuai gelombang, punya prestasi/karya ilmiah',
    deadline: 'umum ±April-Juli per gelombang', situs: 'beasiswaunggulan.kemdikbud.go.id',
  },
  {
    nama: 'Darmasiswa RI', penyelenggara: 'Kementerian Kebudayaan RI', jenjang: 'Program 1 tahun bahasa & budaya Indonesia (khusus warga negara asing)',
    syarat: 'WNA, tamatan SMA/sederajat, usia maksimal 27 tahun, sehat jasmani',
    deadline: 'umum ±Januari-Maret', situs: 'darmasiswa.kemdikbud.go.id',
  },
  {
    nama: 'Erasmus Mundus Joint Masters', penyelenggara: 'Uni Eropa', jenjang: 'S2 di 2 negara atau lebih di Eropa',
    syarat: 'S1 bidang relevan, kemampuan bahasa Inggris (IELTS/TOEFL), diterima di konsorsium program',
    deadline: 'umum ±Oktober-Januari (beda tiap program)', situs: 'erasmus-plus.ec.europa.eu',
  },
  {
    nama: 'Chevening', penyelenggara: 'Pemerintah Inggris (FCDO)', jenjang: 'S2 satu tahun di Inggris',
    syarat: '±2 tahun pengalaman kerja, 2 penerimaan universitas UK sebelum batas waktu, komitmen kembali ke Indonesia 2 tahun',
    deadline: 'umum ±Agustus-November', situs: 'chevening.org',
  },
  {
    nama: 'Fulbright', penyelenggara: 'AMINEF (Amerika-Indonesia Exchange Foundation)', jenjang: 'S2/S3 & riset di Amerika Serikat',
    syarat: 'WNI, IPK baik, skor TOEFL ITP/IELTS memenuhi syarat, rencana studi jelas',
    deadline: 'umum ±Maret-Mei', situs: 'aminef.or.id',
  },
  {
    nama: 'MEXT (Monbukagakusho)', penyelenggara: 'Pemerintah Jepang', jenjang: 'S1-S3 & penelitian di Jepang',
    syarat: 'usia & latar pendidikan sesuai jalur, nilai akademik tinggi, jalur kedutaan atau rekomendasi universitas',
    deadline: 'umum ±April-Juni (jalur kedutaan)', situs: 'studyinjapan.go.jp / id.emb-japan.go.jp',
  },
  {
    nama: 'Australia Awards', penyelenggara: 'Pemerintah Australia', jenjang: 'S2 di Australia',
    syarat: 'WNI, pengalaman kerja relevan, IELTS 6.0 ke atas (atau setara), komitmen kembali ke Indonesia',
    deadline: 'umum ±Februari-April', situs: 'australiaawardsindonesia.org',
  },
  {
    nama: 'DAAD EPOS', penyelenggara: 'Pemerintah Jerman (DAAD)', jenjang: 'S2/S3 program berkaitan pembangunan',
    syarat: 'S1 maksimal 6 tahun lulus, ±2 tahun pengalaman kerja, bahasa Inggris/Jerman memenuhi syarat',
    deadline: 'umum ±Agustus-Oktober (beda tiap program)', situs: 'daad.de',
  },
  {
    nama: 'Beasiswa DBS', penyelenggara: 'DBS Foundation (DBS Bank)', jenjang: 'S1 tingkat akhir',
    syarat: 'mahasiswa aktif tingkat akhir, IPK minimal sesuai syarat, butuh dukungan dana pendidikan, wawancara',
    deadline: 'umum ±Januari-Maret', situs: 'dbs.com',
  },
];

export const DISCLAIMER_BEASISWA = 'Deadline di atas pola umum tiap tahun, bukan tanggal pasti; syarat dan periode terbaru selalu cek situs resmi penyelenggara.';

/**
 * Info beasiswa: penyelenggara, syarat inti, deadline umum, dan situs resmi.
 * @param {unknown} [jenis] Kata kunci nama/jenjang, mis. "lpdp", "s2", "jepang".
 * @param {{ fetchImpl?: unknown, endpoint?: unknown }} [opts]
 * @returns {Promise<HasilKustom | { jenis: string | null, jumlah: number, daftar: EntriBeasiswa[], disclaimer: string, teks: string }>}
 */
export async function beasiswaInfo(jenis, opts) {
  let o = opsi(opts);
  if (jenis != null && typeof jenis === 'object') {
    o = { .../** @type {Record<string, any>} */ (jenis), ...o };
    jenis = undefined;
  }
  const kustom = await kustomAtauNull('🎓 *Info Beasiswa*', 'Beasiswa', o);
  if (kustom) return kustom;
  const k = norm(jenis);
  const daftar = k
    ? BANK_BEASISWA.filter((e) => norm(`${e.nama} ${e.jenjang} ${e.penyelenggara}`).includes(k))
    : BANK_BEASISWA;
  if (daftar.length === 0) {
    throw new Error(`Beasiswa "${String(jenis).trim()}" tidak ditemukan. Pilihan: ${BANK_BEASISWA.map((e) => e.nama).join(', ')}.`);
  }
  const teks = [
    `🎓 *Info Beasiswa* (ringkasan ${PERIODE_DATA})`,
    `◉ Pilihan : ${daftar.length} dari ${BANK_BEASISWA.length} program`,
    '',
    ...daftar.map((e, i) => [
      `◉ ${i + 1}. *${e.nama}* — ${e.penyelenggara}`,
      `   ◉ Jenjang : ${e.jenjang}`,
      `   ◉ Syarat inti : ${e.syarat}`,
      `   ◉ Deadline umum : ${e.deadline}`,
      `   ◉ Situs : ${e.situs}`,
    ].join('\n')),
    '', `_${DISCLAIMER_BEASISWA}_`,
  ].join('\n');
  return { jenis: k ? String(jenis).trim() : null, jumlah: daftar.length, daftar: [...daftar], disclaimer: DISCLAIMER_BEASISWA, teks };
}

// --- #84 cek status IMEI (validasi Luhn murni; TAC tidak terbuka publik) ---

export const SITUS_IMEI_RESMI = 'https://imei.kemenperin.go.id';

export const DISCLAIMER_IMEI = 'Cek di sini hanya menguji format (checksum Luhn), bukan status blokir atau registrasi; status resmi hanya di imei.kemenperin.go.id (Kemenperin).';

/**
 * Validasi nomor IMEI 15 digit dengan checksum Luhn (murni, tanpa jaringan).
 * Spasi dan tanda strip diabaikan.
 * @param {unknown} nilai
 * @returns {boolean}
 */
export function luhnValid(nilai) {
  const d = String(nilai ?? '').replace(/[\s-]/g, '');
  if (!/^\d{15}$/.test(d)) return false;
  let jumlah = 0;
  for (let i = d.length - 1, pos = 1; i >= 0; i--, pos++) {
    let angka = Number(d[i]);
    if (pos % 2 === 0) {
      angka *= 2;
      if (angka > 9) angka -= 9;
    }
    jumlah += angka;
  }
  return jumlah % 10 === 0;
}

/**
 * Cek IMEI: valid/invalid menurut Luhn + TAC (6 digit pertama) + arahan cek
 * resmi ke imei.kemenperin.go.id. Daftar TAC tidak terbuka untuk publik, jadi
 * status resmi tidak bisa ditampilkan dari sini.
 * @param {unknown} imei
 * @param {{ fetchImpl?: unknown, endpoint?: unknown }} [opts]
 * @returns {Promise<HasilKustom | { imei: string, valid: boolean, tac: string | null, alasan: string | null, situs: string, disclaimer: string, teks: string }>}
 */
export async function imeiInfo(imei, opts) {
  const o = opsi(opts);
  const kustom = await kustomAtauNull('📱 *Cek IMEI*', 'Cek IMEI', o);
  if (kustom) return kustom;
  const masukan = String(imei ?? '').trim();
  if (!masukan) throw new Error('Nomor IMEI wajib diisi. Contoh: imei 490154203237518.');
  const d = masukan.replace(/[\s-]/g, '');
  const valid = luhnValid(d);
  const tac = valid ? d.slice(0, 6) : '';
  const alasan = valid ? '' : /^\d{15}$/.test(d) ? 'checksum Luhn tidak cocok' : 'harus tepat 15 digit angka';
  const teks = [
    '📱 *Cek IMEI*',
    `◉ IMEI : ${d}`,
    `◉ Hasil : *${valid ? 'Format valid (lolos Luhn)' : 'Tidak valid'}*${alasan ? ` — ${alasan}` : ''}`,
    ...(valid ? [`◉ TAC : ${tac} (6 digit pertama, penanda model ponsel)`] : []),
    `◉ Status resmi : daftar TAC tidak terbuka untuk publik — cek ${SITUS_IMEI_RESMI}`,
    '◉ Cara cepat : IMEI terlihat di kotak ponsel, baki SIM, atau kode dial bintang-kres-06-kres',
    '', `_${DISCLAIMER_IMEI}_`,
  ].join('\n');
  return {
    imei: d, valid, tac: tac || null, alasan: alasan || null,
    situs: SITUS_IMEI_RESMI, disclaimer: DISCLAIMER_IMEI, teks,
  };
}

// --- #86 estimasi tarif tol (bank statis rute utama, golongan I) ---

/** @typedef {{ nama: string, jalur: string, tarif: string, catatan?: string }} EntriTol */

/**
 * Estimasi tarif tol golongan I rute utama. Angka ringkasan dan bisa berubah
 * sewaktu-waktu oleh pengelola.
 * @type {EntriTol[]}
 */
export const BANK_TOL = [
  { nama: 'Jakarta–Bandung (Cipularang/Purbaleunyi)', jalur: 'Cawang/Cikampek–Pasteur', tarif: '±Rp110.000-130.000' },
  { nama: 'Jakarta–Cikampek', jalur: 'Cawang–Cikampek Barat', tarif: '±Rp30.000-40.000' },
  { nama: 'JORR (Lingkar Luar Jakarta)', jalur: 'segmen W, E, S, dan 2 (Kunciran–Serpong dll.)', tarif: '±Rp10.000-30.000 tergantung segmen' },
  { nama: 'Jakarta–Merak', jalur: 'Cikupa/Cikampek–Merak', tarif: '±Rp55.000-80.000 tergantung titik masuk' },
  { nama: 'Cikampek–Purwakarta', jalur: 'Cikopo–Purwakarta', tarif: '±Rp16.000-22.000' },
  { nama: 'Solo–Yogyakarta', jalur: 'Kartasura–Jogja', tarif: '±Rp23.000-30.000' },
  { nama: 'Surabaya–Gempol', jalur: 'Waru–Gempol', tarif: '±Rp15.000-25.000' },
  { nama: 'Bali Mandara', jalur: 'Nusa Dua–Ngurah Rai–Benoa', tarif: '±Rp9.000-13.000' },
  { nama: 'Depok–Antasari', jalur: 'Cijago/Depok–Antasari', tarif: '±Rp11.000-17.000', catatan: 'Seluruh rute ini belum dihitung dengan potongan sistem kepadatan (BERC) bila berlaku.' },
];

/** @type {Record<string, string>} */
export const GOLONGAN_TOL = {
  I: 'Sedan, jeep, pikap kecil, minibus, dan motor (tarif motor diatur khusus di sebagian jalan)',
  II: 'Truk 2 gandar / bus sedang',
  III: 'Truk 3 gandar / bus besar',
  IV: 'Truk 4 gandar / trailer',
  V: 'Truk 5 gandar atau lebih',
};

export const DISCLAIMER_TOL = 'Tarif di atas estimasi golongan I yang bisa berubah sewaktu-waktu; cek saldo e-toll dan tarif resmi di aplikasi bank/pengelola jalan tol.';

/**
 * Estimasi tarif tol rute utama (golongan I) + pembagian golongan kendaraan.
 * @param {unknown} [rute] Kata kunci rute, mis. "merak", "bandung", "jorr".
 * @param {{ fetchImpl?: unknown, endpoint?: unknown }} [opts]
 * @returns {Promise<HasilKustom | { rute: string | null, jumlah: number, daftar: EntriTol[], golongan: Record<string, string>, disclaimer: string, teks: string }>}
 */
export async function tarifTol(rute, opts) {
  let o = opsi(opts);
  if (rute != null && typeof rute === 'object') {
    o = { .../** @type {Record<string, any>} */ (rute), ...o };
    rute = undefined;
  }
  const kustom = await kustomAtauNull('🛣️ *Estimasi Tarif Tol*', 'Tarif Tol', o);
  if (kustom) return kustom;
  const k = norm(rute);
  const daftar = k ? BANK_TOL.filter((e) => norm(`${e.nama} ${e.jalur}`).includes(k)) : BANK_TOL;
  if (daftar.length === 0) {
    throw new Error(`Rute tol "${String(rute).trim()}" tidak ditemukan. Pilihan: ${BANK_TOL.map((e) => e.nama).join(', ')}.`);
  }
  const teks = [
    `🛣️ *Estimasi Tarif Tol* (golongan I, ringkasan ${PERIODE_DATA})`,
    `◉ Rute : ${daftar.length} dari ${BANK_TOL.length} rute utama`,
    '',
    ...daftar.map((e, i) => [
      `◉ ${i + 1}. *${e.nama}*`,
      `   ◉ Jalur : ${e.jalur}`,
      `   ◉ Tarif gol I : ${e.tarif}`,
      ...(e.catatan ? [`   ◉ ${e.catatan}`] : []),
    ].join('\n')),
    '',
    '◉ Golongan kendaraan :',
    ...Object.entries(GOLONGAN_TOL).map(([g, ket]) => `   ◉ Gol ${g} : ${ket}`),
    '', `_${DISCLAIMER_TOL}_`,
  ].join('\n');
  return {
    rute: k ? String(rute).trim() : null, jumlah: daftar.length, daftar: [...daftar],
    golongan: { ...GOLONGAN_TOL }, disclaimer: DISCLAIMER_TOL, teks,
  };
}

// --- #200 jadwal KRL Commuter Line & TransJakarta ---

/** @typedef {{ nama: string, rute: string, jam: string, frekuensi: string }} EntriKrl */

/**
 * Lin KRL Commuter Line Jabodetabek: jam operasional & frekuensi kasar.
 * @type {EntriKrl[]}
 */
export const BANK_KRL = [
  { nama: 'Bogor–Jakarta Kota (lin Bogor)', rute: 'Bogor — Depok — Manggarai — Jakarta Kota', jam: '±04.00-22.30', frekuensi: 'tiap ±10-20 menit, lebih rapat jam sibuk' },
  { nama: 'Bekasi–Jakarta Kota (lin Bekasi)', rute: 'Bekasi — Jatinegara — Manggarai — Jakarta Kota', jam: '±04.00-22.30', frekuensi: 'tiap ±10-20 menit' },
  { nama: 'Cikarang–Jakarta Kota (lin Cikarang)', rute: 'Cikarang — Bekasi — Manggarai — Jakarta Kota', jam: '±04.30-22.00', frekuensi: 'tiap ±15-30 menit' },
  { nama: 'Tangerang–Duri (lin Tangerang)', rute: 'Tangerang — Batu Ceper — Duri (sebagian lanjut Angke)', jam: '±04.30-22.00', frekuensi: 'tiap ±15-25 menit' },
  { nama: 'Tanah Abang–Maja (lin Serpong)', rute: 'Tanah Abang — Serpong — Parung Panjang — Maja', jam: '±04.30-22.00', frekuensi: 'tiap ±15-30 menit (sebagian rangkaian lanjut Rangkas Bitung)' },
  { nama: 'Tanjung Priok–Manggarai (lin Priok)', rute: 'Tanjung Priok — Kemayoran — Pasar Senen — Manggarai', jam: '±05.00-21.00', frekuensi: 'tiap ±20-30 menit' },
];

export const TARIF_KRL = 'Rp3.000 (jarak sampai 25 km) + Rp1.000 tiap 25 km berikutnya; bayar pakai kartu uang elektronik (e-money, flazz, atau KTP)';

export const DISCLAIMER_KRL = 'Jadwal ringkasan dan bisa berubah (di luar jam sibuk headway lebih jarang); jadwal live di aplikasi KCI Access atau akun resmi KRL Commuter Line.';

/**
 * Jadwal kasar KRL Commuter Line Jabodetabek.
 * @param {unknown} [rute] Kata kunci lin/rute, mis. "bogor", "tangerang", "maja".
 * @param {{ fetchImpl?: unknown, endpoint?: unknown }} [opts]
 * @returns {Promise<HasilKustom | { rute: string | null, jumlah: number, daftar: EntriKrl[], tarif: string, disclaimer: string, teks: string }>}
 */
export async function krlJadwal(rute, opts) {
  let o = opsi(opts);
  if (rute != null && typeof rute === 'object') {
    o = { .../** @type {Record<string, any>} */ (rute), ...o };
    rute = undefined;
  }
  const kustom = await kustomAtauNull('🚈 *Jadwal KRL Commuter Line*', 'Jadwal KRL', o);
  if (kustom) return kustom;
  const k = norm(rute);
  const daftar = k ? BANK_KRL.filter((e) => norm(`${e.nama} ${e.rute}`).includes(k)) : BANK_KRL;
  if (daftar.length === 0) {
    throw new Error(`Rute KRL "${String(rute).trim()}" tidak ditemukan. Pilihan: ${BANK_KRL.map((e) => e.nama).join(', ')}.`);
  }
  const teks = [
    `🚈 *Jadwal KRL Commuter Line* (ringkasan statis ${PERIODE_DATA})`,
    `◉ Rute : ${daftar.length} dari ${BANK_KRL.length} lin`,
    '',
    ...daftar.map((e, i) => [
      `◉ ${i + 1}. *${e.nama}*`,
      `   ◉ Jalur : ${e.rute}`,
      `   ◉ Operasional : ${e.jam}`,
      `   ◉ Frekuensi : ${e.frekuensi}`,
    ].join('\n')),
    '', `◉ Tarif : ${TARIF_KRL}`, '', `_${DISCLAIMER_KRL}_`,
  ].join('\n');
  return { rute: k ? String(rute).trim() : null, jumlah: daftar.length, daftar: [...daftar], tarif: TARIF_KRL, disclaimer: DISCLAIMER_KRL, teks };
}

/** @typedef {{ no: number, nama: string, jam: string }} EntriTransjakarta */

/**
 * Koridor utama TransJakarta (1-13). Sebagian koridor/rute beroperasi 24 jam.
 * @type {EntriTransjakarta[]}
 */
export const BANK_TRANSJAKARTA = [
  { no: 1, nama: 'Blok M–Kota', jam: '±05.00-22.00' },
  { no: 2, nama: 'Pulo Gadung–Harmoni', jam: '±05.00-22.00' },
  { no: 3, nama: 'Kalimalang–Tanjung Priok', jam: '±05.00-22.00' },
  { no: 4, nama: 'Pulo Gadung–Dukuh Atas', jam: '±05.00-22.00' },
  { no: 5, nama: 'Kampung Melayu–Ancol', jam: '±05.00-22.00' },
  { no: 6, nama: 'Dukuh Atas–Ragunan', jam: '±05.00-22.00' },
  { no: 7, nama: 'Kampung Rambutan–Kampung Melayu', jam: '±05.00-22.00' },
  { no: 8, nama: 'Pulo Gebang–Lebak Bulus', jam: '±05.00-22.00' },
  { no: 9, nama: 'Pinang Ranti–Pluit', jam: '±05.00-22.00' },
  { no: 10, nama: 'Tanjung Priok–PGC', jam: '±05.00-22.00' },
  { no: 11, nama: 'Kampung Melayu–Pulo Gebang', jam: '±05.00-22.00' },
  { no: 12, nama: 'Penjaringan–Sunter Kelapa', jam: '±05.00-22.00' },
  { no: 13, nama: 'Tendean–Cipedak', jam: '±05.00-22.00' },
];

export const TARIF_TRANSJAKARTA = 'Rp3.500 flat semua koridor reguler (bayar non-tunai)';

export const DISCLAIMER_TRANSJAKARTA = 'Jadwal ringkasan; rute lengkap, jam operasional terkini, dan daftar rute 24 jam cek tije.id atau aplikasi TransJakarta.';

/**
 * Jadwal kasar TransJakarta per koridor (1-13).
 * @param {unknown} [koridor] Nomor koridor ("1", "koridor 8") atau nama ("blok m").
 * @param {{ fetchImpl?: unknown, endpoint?: unknown }} [opts]
 * @returns {Promise<HasilKustom | { koridor: string | null, jumlah: number, daftar: EntriTransjakarta[], tarif: string, disclaimer: string, teks: string }>}
 */
export async function transjakartaJadwal(koridor, opts) {
  let o = opsi(opts);
  if (koridor != null && typeof koridor === 'object') {
    o = { .../** @type {Record<string, any>} */ (koridor), ...o };
    koridor = undefined;
  }
  const kustom = await kustomAtauNull('🚌 *Jadwal TransJakarta*', 'Jadwal TransJakarta', o);
  if (kustom) return kustom;
  const k = norm(koridor);
  let daftar = BANK_TRANSJAKARTA;
  if (k) {
    const m = /^(\d{1,2})$/.exec(k) || /koridor (\d{1,2})/.exec(k);
    daftar = m
      ? BANK_TRANSJAKARTA.filter((c) => c.no === Number(m[1]))
      : BANK_TRANSJAKARTA.filter((c) => norm(c.nama).includes(k));
  }
  if (daftar.length === 0) {
    throw new Error(`Koridor "${String(koridor).trim()}" tidak dikenal. Pilihan: nomor 1-13 atau nama koridor (mis. "blok m").`);
  }
  const teks = [
    `🚌 *Jadwal TransJakarta* (koridor utama 1-13, ringkasan ${PERIODE_DATA})`,
    `◉ Koridor : ${daftar.length} dari ${BANK_TRANSJAKARTA.length}`,
    '',
    ...daftar.map((c) => `◉ Koridor ${c.no} — ${c.nama} — operasional ${c.jam}`),
    '', `◉ Tarif : ${TARIF_TRANSJAKARTA}`,
    '', `_${DISCLAIMER_TRANSJAKARTA}_`,
  ].join('\n');
  return { koridor: k ? String(koridor).trim() : null, jumlah: daftar.length, daftar: [...daftar], tarif: TARIF_TRANSJAKARTA, disclaimer: DISCLAIMER_TRANSJAKARTA, teks };
}

// --- #273 jadwal kapal/ferry domestik (bank statis rute utama) ---

/** @typedef {{ nama: string, jadwal: string, durasi: string, tarif: string, catatan?: string }} EntriKapal */

/**
 * Rute ferry/kapal domestik utama: jadwal keberangkatan kasar & tarif ringkas.
 * Jadwal nyata berubah tergantung cuaca dan musim.
 * @type {EntriKapal[]}
 */
export const BANK_KAPAL = [
  {
    nama: 'Merak–Bakauheni (Jawa–Sumatera)', jadwal: '24 jam, keberangkatan tiap ±30-60 menit', durasi: '±2 jam',
    tarif: 'Penumpang ±Rp50.000; kendaraan roda 4 ±Rp250.000-400.000 (belum termasuk penumpang)',
    catatan: 'Antrean kendaraan bisa berjam-jam saat musim liburan.',
  },
  {
    nama: 'Ketapang–Gilimanuk (Banyuwangi–Bali)', jadwal: '24 jam, keberangkatan tiap ±30-60 menit', durasi: '±45-60 menit',
    tarif: 'Penumpang ±Rp8.000-15.000; kendaraan roda 4 ±Rp100.000-200.000',
  },
  {
    nama: 'Padangbai–Lembar (Bali–Lombok)', jadwal: 'beberapa keberangkatan per hari (±09.00-17.00)', durasi: '±4-5 jam',
    tarif: 'Penumpang ±Rp45.000-60.000; kendaraan roda 4 sekitar Rp700.000-1.000.000',
  },
  {
    nama: 'Poto Tano–Kayangan (Sumbawa–Lombok)', jadwal: '±06.00-21.00, tiap ±1 jam', durasi: '±1,5-2 jam',
    tarif: 'Penumpang ±Rp15.000-25.000; kendaraan roda 4 ±Rp200.000-400.000',
  },
  {
    nama: 'Balikpapan–Penajam', jadwal: '±06.00-21.00, paling ramai pagi & sore', durasi: '±45-60 menit',
    tarif: 'Penumpang ±Rp5.000-10.000; motor ±Rp20.000-40.000',
  },
  {
    nama: 'Ulee Lheue–Balohan (Banda Aceh–Sabang)', jadwal: 'kapal cepat beberapa jadwal per hari (±08.00-16.00)', durasi: '±45 menit',
    tarif: 'Penumpang ±Rp30.000-60.000',
  },
];

export const DISCLAIMER_KAPAL = 'Jadwal kasar dan bisa berubah (cuaca, antrian, hari besar); beli tiket resmi di ferizy.com (wajib untuk Merak-Bakauheni) atau loket pelabuhan.';

/**
 * Jadwal kasar ferry/kapal domestik rute utama.
 * @param {unknown} [pelabuhan] Kata kunci pelabuhan/rute, mis. "merak", "bali".
 * @param {{ fetchImpl?: unknown, endpoint?: unknown }} [opts]
 * @returns {Promise<HasilKustom | { pelabuhan: string | null, jumlah: number, daftar: EntriKapal[], disclaimer: string, teks: string }>}
 */
export async function kapalJadwal(pelabuhan, opts) {
  let o = opsi(opts);
  if (pelabuhan != null && typeof pelabuhan === 'object') {
    o = { .../** @type {Record<string, any>} */ (pelabuhan), ...o };
    pelabuhan = undefined;
  }
  const kustom = await kustomAtauNull('⛴️ *Jadwal Ferry & Kapal*', 'Jadwal Ferry', o);
  if (kustom) return kustom;
  const k = norm(pelabuhan);
  const daftar = k ? BANK_KAPAL.filter((e) => norm(e.nama).includes(k)) : BANK_KAPAL;
  if (daftar.length === 0) {
    throw new Error(`Rute/pelabuhan "${String(pelabuhan).trim()}" tidak ditemukan. Pilihan: ${BANK_KAPAL.map((e) => e.nama).join(', ')}.`);
  }
  const teks = [
    `⛴️ *Jadwal Ferry & Kapal* (ringkasan statis ${PERIODE_DATA})`,
    `◉ Rute : ${daftar.length} dari ${BANK_KAPAL.length} rute utama`,
    '',
    ...daftar.map((e, i) => [
      `◉ ${i + 1}. *${e.nama}*`,
      `   ◉ Jadwal : ${e.jadwal}`,
      `   ◉ Durasi : ${e.durasi}`,
      `   ◉ Tarif : ${e.tarif}`,
      ...(e.catatan ? [`   ◉ ${e.catatan}`] : []),
    ].join('\n')),
    '', `_${DISCLAIMER_KAPAL}_`,
  ].join('\n');
  return { pelabuhan: k ? String(pelabuhan).trim() : null, jumlah: daftar.length, daftar: [...daftar], disclaimer: DISCLAIMER_KAPAL, teks };
}

// --- #483 jadwal & tarif bus antar kota (bank statis AKAP rute utama) ---

/** @typedef {{ nama: string, kelas: string, jadwal: string, durasi: string, tarif: string, catatan?: string }} EntriBus */

/** Rute AKAP (antar kota antar provinsi) utama dengan bus populer. @type {EntriBus[]} */
export const BANK_BUS = [
  {
    nama: 'Jakarta–Bandung', kelas: 'Ekonomi AC / Patas / Sleeper', jadwal: 'Tiap ±15-30 menit, 05.00-22.00', durasi: '±3 jam lewat Cipularang',
    tarif: 'Rp 60.000-150.000',
    catatan: 'Terminal Kampung Rambutan / Pulo Gebang → Cicaheum / Leuwi Panjang.',
  },
  {
    nama: 'Jakarta–Semarang', kelas: 'Ekonomi AC / Eksekutif', jadwal: 'Tiap ±1 jam siang-malam', durasi: '±10-12 jam',
    tarif: 'Rp 180.000-350.000',
    catatan: 'Terminal Pulo Gebang → Terboyo; bus malam paling ramai.',
  },
  {
    nama: 'Jakarta–Surabaya', kelas: 'Eksekutif / Sleeper (Sleeper Class)', jadwal: 'Tiap ±1-2 jam', durasi: '±15-18 jam',
    tarif: 'Rp 300.000-550.000',
    catatan: 'Pulo Gebang → Purabaya (Bungurasih).',
  },
  {
    nama: 'Jakarta–Yogyakarta', kelas: 'Eksekutif / Sleeper', jadwal: 'Tiap ±1 jam', durasi: '±11-13 jam',
    tarif: 'Rp 230.000-450.000',
    catatan: 'Turun di Terminal Giwangan.',
  },
  {
    nama: 'Bandung–Yogyakarta', kelas: 'Ekonomi AC / Eksekutif', jadwal: 'Tiap ±1-2 jam', durasi: '±9-11 jam',
    tarif: 'Rp 165.000-300.000',
    catatan: 'Leuwi Panjang → Giwangan, lewat Banjar/Purwokerto.',
  },
  {
    nama: 'Jakarta–Merak', kelas: 'Ekonomi AC', jadwal: '24 jam tiap ±15-30 menit', durasi: '±2-3 jam',
    tarif: 'Rp 30.000-45.000',
    catatan: 'Kalideres → Merak; lanjut ferry ke Bakauheni.',
  },
  {
    nama: 'Jakarta–Palembang', kelas: 'Eksekutif / Sleeper', jadwal: 'Beberapa keberangkatan per hari', durasi: '±20-24 jam',
    tarif: 'Rp 420.000-650.000',
    catatan: 'Melewati Bakauheni + ferry ke Tripa/Kertapati.',
  },
  {
    nama: 'Surabaya–Denpasar', kelas: 'Eksekutif / Sleeper', jadwal: 'Tiap ±1-2 jam', durasi: '±12-14 jam',
    tarif: 'Rp 280.000-500.000',
    catatan: 'Purabaya → Ubung, includes ferry Ketapang-Gilimanuk.',
  },
  {
    nama: 'Yogyakarta–Surabaya', kelas: 'Ekonomi AC / Patas', jadwal: 'Tiap ±1 jam', durasi: '±5-6 jam',
    tarif: 'Rp 90.000-160.000',
    catatan: 'Giwangan → Purabaya, lewat Ngawi/Madiun.',
  },
  {
    nama: 'Medan–Banda Aceh', kelas: 'Ekonomi AC / Eksekutif', jadwal: 'Tiap ±1 jam', durasi: '±8-10 jam',
    tarif: 'Rp 130.000-250.000',
    catatan: 'Terminal Amplas → Jitra/Asan? gunakan Terminal Batohor? terminal: Pinang Baris → Aceh.',
  },
];

const DISCLAIMER_BUS = 'Jadwal & tarif kasar per akhir 2025 dan bisa berubah (musim liburan, kebijakan po); beli tiket resmi di loket terminal atau aplikasi bus resmi) — ini estimasi, bukan penawaran harga.';

/**
 * #483 Jadwal & tarif bus antar kota — filter kasar by asal/kata kunci.
 * @param {unknown} [kata] kata kunci kota/rute, kosong = tampil semua
 * @param {{ fetchImpl?: unknown, endpoint?: unknown }} [opts]
 * @returns {Promise<{ kata: string|null, jumlah: number, daftar: EntriBus[], disclaimer: string, teks: string }>}
 */
export async function busJadwal(kata, opts = {}) {
  if (norm(opts?.endpoint) && typeof opts?.fetchImpl === 'function') {
    const res = await opts.fetchImpl(String(opts.endpoint), { signal: AbortSignal.timeout(10_000) });
    const data = await bacaJson(res, 'Bus AKAP');
    return { kata: norm(kata) || null, jumlah: Array.isArray(data) ? data.length : 0, daftar: Array.isArray(data) ? data : [], disclaimer: DISCLAIMER_BUS, teks: `🚌 *Bus AKAP (endpoint kustom)*\n${JSON.stringify(data).slice(0, 1500)}` };
  }
  const k = norm(kata);
  const daftar = k ? BANK_BUS.filter((b) => b.nama.toLowerCase().includes(k)) : BANK_BUS;
  if (!daftar.length) {
    throw new Error(`Rute bus dengan kata "${kata}" tidak ada di bank. Rute tersedia: ${BANK_BUS.map((b) => b.nama).join(' · ')}.`);
  }
  const teks = [
    '🚌 *Bus Antar Kota (AKAP)*',
    ...(k ? [`◉ Filter : ${kata}`] : []),
    '',
    ...daftar.map((b) => [
      `◉ *${b.nama}*`,
      `   ◉ Kelas : ${b.kelas}`,
      `   ◉ Jadwal : ${b.jadwal}`,
      `   ◉ Durasi : ${b.durasi}`,
      `   ◉ Tarif : ${b.tarif}`,
      ...(b.catatan ? [`   ◉ ${b.catatan}`] : []),
    ].join('\n')),
    '', `_${DISCLAIMER_BUS}_`,
  ].join('\n');
  return { kata: k ? norm(kata) : null, jumlah: daftar.length, daftar: [...daftar], disclaimer: DISCLAIMER_BUS, teks };
}
