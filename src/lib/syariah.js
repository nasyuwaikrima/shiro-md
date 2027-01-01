// Fitur keuangan syariah & keluarga (14 fitur, tanpa jaringan): kalkulator
// cicilan murabahah margin flat, simulasi bagi hasil mudharabah, zakat
// pertanian & peternakan, pencatat zakat/sedekah tahunan, kalkulator wasiat
// (batas 1/3), rencana biaya qurban, target sedekah harian, pencatat
// investasi syariah, panduan bebas riba, tabungan pendidikan anak, alokasi
// nafkah keluarga, arisan keluarga per grup, titipan uang bersama, dan
// estimasi biaya sekolah. Angka pakai standar umum (nisab BAZNAS, slab
// zakat ternak fikih populer); semua hasil = estimasi edukasi, bukan fatwa.
// Dipakai command .murabahah, .mudharabah, .zakattani, .zakatternak,
// .zakatku, .wasiat, .qurban, .sedekahku, .investsyariah, .ribacek,
// .tabungankuliah, .nafkah, .arisan, .titipan, .biayasekolah.

import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { DATA_DIR } from '../paths.js';
import { JsonStore } from '../infrastructure/storage/json-store.js';

const WIB_MS = 7 * 3_600_000;
const MAX_ENTRI = 300;
const NOMINAL_MAX = 10_000_000_000;

/** File data persisten (SHIRO_DATA_DIR-aware lewat DATA_DIR). */
export const ZAKAT_DB = path.join(DATA_DIR, 'zakat.json');
/** File data target & catatan sedekah harian. */
export const SEDEKAH_DB = path.join(DATA_DIR, 'sedekah.json');
/** File data pencatat investasi syariah. */
export const INVEST_SYARIAH_DB = path.join(DATA_DIR, 'investsyariah.json');
/** File data arisan keluarga per grup. */
export const ARISAN_DB = path.join(DATA_DIR, 'arisan.json');
/** File data titipan uang bersama per chat. */
export const TITIPAN_DB = path.join(DATA_DIR, 'titipan.json');

/** Nisab zakat pertanian: 653 kg gabah (≈ 5 wasaq, standar BAZNAS). */
export const ZAKAT_TANI_NISAB_KG = 653;
/** Jenis catatan zakat/sedekah tahunan. */
export const ZAKAT_JENIS = ['zakat', 'sedekah', 'fidyah', 'fitrah'];
/** Jenis sedekah harian. */
export const SEDEKAH_JENIS = ['rutin', 'jariyah', 'darurat'];
/** Instrumen investasi syariah yang dicatat. */
export const INSTRUMEN_SYARIAH = ['sbn', 'emas', 'reksadana', 'sahamsyariah'];
/** Jenjang sekolah yang ada di bank estimasi biaya. */
export const BIAYA_SEKOLAH_JENJANG = ['tk', 'sd', 'smp', 'sma', 'sma-swasta'];
/** Pilihan wilayah estimasi sekolah. */
export const BIAYA_SEKOLAH_KOTA = ['provinsi', 'ibu_kota'];
/** Harga qurban default (estimasi pasar 2025). */
export const QURBAN_HARGA_KAMBING_DEFAULT = 2_800_000;
/** Harga qurban default (estimasi pasar 2025). */
export const QURBAN_HARGA_SAPI_DEFAULT = 24_000_000;
/** Batas patungan sapi per fikih umum. */
export const QURBAN_PATUNGAN_SAPI = 7;

export const DISCLAIMER_ZAKAT = 'Perhitungan estimasi; untuk kepastian konsultasi ustadz/lembaga zakat resmi (BAZNAS).';
export const DISCLAIMER_MURABAHAH = 'Simulasi; struktur akad berbeda antar lembaga keuangan syariah.';
export const DISCLAIMER_WASIAAT = 'Perhitungan estimasi; untuk kepastian konsultasi ustadz/lembaga zakat resmi (BAZNAS). Pembagian waris sebenarnya perlu konsultasi ustadz/ahli waris.';
export const DISCLAIMER_SEKOLAH = 'Angka estimasi umum 2024-2025, bukan harga resmi; cek langsung ke sekolah tujuan.';

const rp = (n) => `Rp ${Math.round(Number(n) || 0).toLocaleString('id-ID')}`;
const kg = (n) => `${(Math.round(Number(n) * 100) / 100).toLocaleString('id-ID', { maximumFractionDigits: 2 })} kg`;

/** @param {unknown} nilai @param {string} nama @returns {string} */
function cekId(nilai, nama) {
  const s = String(nilai ?? '').trim();
  if (!s) throw new Error(`${nama} wajib diisi.`);
  return s;
}

/** Rupiah bulat 1..NOMINAL_MAX. @param {unknown} nilai @param {string} nama @returns {number} */
function uang(nilai, nama) {
  const n = Math.round(Number(nilai));
  if (!Number.isFinite(n) || n < 1 || n > NOMINAL_MAX) {
    throw new Error(`${nama} harus angka 1-${NOMINAL_MAX}.`);
  }
  return n;
}

/** Rupiah bulat 0..NOMINAL_MAX (boleh nol). @param {unknown} nilai @param {string} nama @returns {number} */
function uangNol(nilai, nama) {
  const n = Math.round(Number(nilai));
  if (!Number.isFinite(n) || n < 0 || n > NOMINAL_MAX) {
    throw new Error(`${nama} harus angka 0-${NOMINAL_MAX}.`);
  }
  return n;
}

/** Integer dalam rentang. @param {unknown} nilai @param {string} nama @param {number} min @param {number} maks @returns {number} */
function numInt(nilai, nama, min, maks) {
  const n = Math.round(Number(nilai));
  if (!Number.isFinite(n) || n < min || n > maks) {
    throw new Error(`${nama} harus angka ${min}-${maks}.`);
  }
  return n;
}

/** Angka desimal > 0 sampai maks. @param {unknown} nilai @param {string} nama @param {number} maks @returns {number} */
function numPositif(nilai, nama, maks) {
  const n = Number(nilai);
  if (!Number.isFinite(n) || n <= 0 || n > maks) {
    throw new Error(`${nama} harus angka lebih dari 0 (maks ${maks}).`);
  }
  return n;
}

/** Persen, dibulatkan 2 desimal. @param {unknown} nilai @param {string} nama @param {number} min @param {number} maks @returns {number} */
function persen(nilai, nama, min, maks) {
  const n = Number(nilai);
  if (!Number.isFinite(n) || n < min || n > maks) {
    throw new Error(`${nama} harus angka ${min}-${maks} persen.`);
  }
  return Math.round(n * 100) / 100;
}

/** @param {unknown} nilai @param {string} pesan @param {number} min @param {number} maks @returns {string} */
function cekTeks(nilai, pesan, min, maks) {
  const s = String(nilai ?? '').trim();
  if (s.length < min || s.length > maks) throw new Error(pesan);
  return s;
}

/** @param {unknown} nilai @param {string[]} pilihan @param {string} nama @returns {string} */
function pilih(nilai, pilihan, nama) {
  const s = String(nilai ?? '').trim().toLowerCase();
  if (!pilihan.includes(s)) throw new Error(`${nama} harus: ${pilihan.join(', ')}.`);
  return s;
}

/** Tanggal 'YYYY-MM-DD' sungguhan (kalender valid). @param {unknown} iso @param {string} pesan @returns {string} */
function tanggalValid(iso, pesan) {
  const s = String(iso ?? '').trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) throw new Error(pesan);
  const t = Date.parse(`${s}T00:00:00Z`);
  if (!Number.isFinite(t) || new Date(t).toISOString().slice(0, 10) !== s) throw new Error(pesan);
  return s;
}

/** Waktu WIB (UTC+7): tanggal, tahun, dan kunci bulan 'YYYY-MM'. @param {number} [now] @returns {{ tanggal: string, tahun: number, ym: string }} */
function wibNow(now = Date.now()) {
  const d = new Date(Number(now) + WIB_MS);
  const iso = d.toISOString();
  return { tanggal: iso.slice(0, 10), tahun: d.getUTCFullYear(), ym: iso.slice(0, 7) };
}

/** Id unik berprefix, tidak bentrok dengan daftar. @param {any[]} items @param {string} prefix @param {number} len @returns {string} */
function unikId(items, prefix, len) {
  const ada = new Set(items.map((r) => r.id));
  let id = `${prefix}-${randomUUID().slice(0, len)}`;
  while (ada.has(id)) id = `${prefix}-${randomUUID().slice(0, len)}`;
  return id;
}

/** Salin dalam (JSON) supaya pemanggil tidak memegang referensi db. @param {unknown} x @returns {any} */
function salin(x) {
  return JSON.parse(JSON.stringify(x));
}

// ── 1. #501 Kalkulator cicilan murabahah ───────────────────────────────────

/**
 * Simulasi cicilan murabahah margin flat: margin dihitung satu kali dari
 * pokok pembiayaan (harga − uang muka), bukan bunga anuitas. Angsuran =
 * (pokok + margin) / tenor, dibulatkan ke rupiah penuh.
 * @param {{ harga?: unknown, uangMuka?: unknown, marginPersen?: unknown, tenor?: unknown }} [p]
 * @returns {{ harga: number, uangMuka: number, pokok: number, marginPersen: number, margin: number, hargaAkhir: number, sisa: number, tenor: number, angsuran: number, totalBayar: number, teks: string, disclaimer: string }}
 */
export function murabahahKalk(p = {}) {
  const harga = uang(p.harga, 'Harga barang');
  const uangMuka = uangNol(p.uangMuka, 'Uang muka');
  if (uangMuka >= harga) throw new Error('Uang muka harus lebih kecil dari harga barang.');
  const marginPersen = persen(p.marginPersen, 'Margin', 0, 100);
  const tenor = numInt(p.tenor, 'Tenor', 1, 120);
  const pokok = harga - uangMuka;
  const margin = Math.round((pokok * marginPersen) / 100);
  const hargaAkhir = harga + margin;
  const sisa = hargaAkhir - uangMuka;
  const angsuran = Math.round(sisa / tenor);
  const totalBayar = uangMuka + angsuran * tenor;
  const teks = [
    '🏦 *Simulasi Cicilan Murabahah*',
    `◉ Harga barang : ${rp(harga)}`,
    `◉ Uang muka : ${rp(uangMuka)}`,
    `◉ Pokok pembiayaan : ${rp(pokok)}`,
    `◉ Margin flat ${marginPersen}% : ${rp(margin)}`,
    `◉ Harga akhir : ${rp(hargaAkhir)}`,
    `◉ Tenor : ${tenor} bulan`,
    `◉ Angsuran/bulan : ${rp(angsuran)}`,
    `◉ Total dibayar : ${rp(totalBayar)}`,
    '', `_${DISCLAIMER_MURABAHAH}_`,
  ].join('\n');
  return { harga, uangMuka, pokok, marginPersen, margin, hargaAkhir, sisa, tenor, angsuran, totalBayar, teks, disclaimer: DISCLAIMER_MURABAHAH };
}

// ── 2. #502 Simulasi bagi hasil mudharabah ─────────────────────────────────

/**
 * Bagi hasil mudharabah: laba dibagi sesuai nisbah akad; bila untung modal
 * kembali utuh ke investor, bila rugi (tanpa kelalaian mudharib) ditanggung
 * modal.
 * @param {{ modal?: unknown, nisbahInvestorPersen?: unknown, laba?: unknown }} [p]
 * @returns {{ modal: number, laba: number, nisbahInvestorPersen: number, bagianInvestor: number, bagianMudharib: number, totalDiterimaInvestor: number, teks: string }}
 */
export function mudharabahSim(p = {}) {
  const modal = uang(p.modal, 'Modal');
  const nisbah = persen(p.nisbahInvestorPersen, 'Nisbah investor', 1, 100);
  const laba = uangNol(p.laba, 'Laba');
  const bagianInvestor = Math.round((laba * nisbah) / 100);
  const bagianMudharib = laba - bagianInvestor;
  const teks = [
    '🤝 *Bagi Hasil Mudharabah*',
    `◉ Modal investor : ${rp(modal)}`,
    `◉ Laba usaha : ${rp(laba)}`,
    `◉ Nisbah investor : ${nisbah}% — mudharib : ${Math.round((100 - nisbah) * 100) / 100}%`,
    `◉ Bagian investor : ${rp(bagianInvestor)}`,
    `◉ Bagian mudharib : ${rp(bagianMudharib)}`,
    `◉ Investor terima total : ${rp(modal + bagianInvestor)} (modal kembali + bagi hasil)`,
    '', '_Bila rugi dan mudharib tidak lalai, kerugian ditanggung modal (investor); mudharib kehilangan tenaganya._',
  ].join('\n');
  return { modal, laba, nisbahInvestorPersen: nisbah, bagianInvestor, bagianMudharib, totalDiterimaInvestor: modal + bagianInvestor, teks };
}

// ── 3. #503 Zakat pertanian & peternakan ───────────────────────────────────

const LABEL_TANI = /** @type {Record<string, string>} */ ({
  padi: 'padi/gabah',
  jagung: 'jagung',
  lainnya: 'hasil tani lainnya',
});

/**
 * Zakat hasil pertanian: nisab 653 kg gabah (standar BAZNAS); nisbah 5%
 * bila air hujan/tanpa biaya, 10% bila irigasi pakai biaya. Hasil selain
 * gabah diqiyaskan ke gabah kering.
 * @param {{ jenis?: unknown, hasilPanenKg?: unknown, irigasi?: unknown }} [p]
 * @returns {{ jenis: string, irigasi: string, hasilPanenKg: number, nisabKg: number, nisbahPersen: number, wajib: boolean, zakatKg: number, ket: string, teks: string, disclaimer: string }}
 */
export function zakatTani(p = {}) {
  const jenis = pilih(p.jenis, ['padi', 'jagung', 'lainnya'], 'Jenis tanaman');
  const panen = numPositif(p.hasilPanenKg, 'Hasil panen', 1_000_000);
  const irigasi = pilih(p.irigasi, ['hujan', 'biaya'], 'Jenis irigasi');
  const nisbah = irigasi === 'hujan' ? 5 : 10;
  const wajib = panen >= ZAKAT_TANI_NISAB_KG;
  const zakatKg = wajib ? Math.round(((panen * nisbah) / 100) * 100) / 100 : 0;
  const ket = wajib
    ? `Panen ${kg(panen)} sudah lewat nisab ${ZAKAT_TANI_NISAB_KG} kg gabah — wajib zakat ${nisbah}% = ${kg(zakatKg)} ${LABEL_TANI[jenis]}.`
    : `Panen ${kg(panen)} belum sampai nisab ${ZAKAT_TANI_NISAB_KG} kg gabah — tidak wajib zakat.`;
  const teks = [
    '🌾 *Zakat Pertanian*',
    `◉ Jenis : ${LABEL_TANI[jenis]}`,
    `◉ Hasil panen : ${kg(panen)}`,
    `◉ Irigasi : ${irigasi === 'hujan' ? 'air hujan / tanpa biaya — nisbah 5%' : 'pakai biaya — nisbah 10%'}`,
    `◉ Nisab : ${ZAKAT_TANI_NISAB_KG} kg gabah`,
    `◉ Status : ${wajib ? `wajib zakat ${kg(zakatKg)}` : 'belum wajib'}`,
    `◉ ${ket}`,
    '', `_${DISCLAIMER_ZAKAT}_`,
  ].join('\n');
  return { jenis, irigasi, hasilPanenKg: panen, nisabKg: ZAKAT_TANI_NISAB_KG, nisbahPersen: nisbah, wajib, zakatKg, ket, teks, disclaimer: DISCLAIMER_ZAKAT };
}

const NISAB_TERNAK = /** @type {Record<string, number>} */ ({ kambing: 40, sapi: 30, unta: 5 });

/** Slab kambing: 40-120 → 1; 121-200 → 2; 201-399 → 3; ≥400 → 1 per 100. @param {number} n @returns {{ jumlah: number, jenis: string }} */
function slabKambing(n) {
  if (n < 40) return { jumlah: 0, jenis: '' };
  const jumlah = n <= 120 ? 1 : n <= 200 ? 2 : n <= 399 ? 3 : Math.floor(n / 100);
  return { jumlah, jenis: `${jumlah} ekor kambing (umur 2 tahun / masuk tahun kedua)` };
}

/** Slab sapi: 30-39 → 1 tabi'; 40-59 → 1 baqarah; 60-69 → 2 tabi'; ≥70 kombinasi per 30/40 dengan cakupan maksimum. @param {number} n @returns {{ jumlah: number, jenis: string }} */
function slabSapi(n) {
  if (n < 30) return { jumlah: 0, jenis: '' };
  if (n < 40) return { jumlah: 1, jenis: "1 anak sapi jantan umur 2 tahun (tabi')" };
  if (n < 60) return { jumlah: 1, jenis: '1 sapi betina umur 2 tahun (baqarah)' };
  if (n < 70) return { jumlah: 2, jenis: "2 anak sapi jantan umur 2 tahun (tabi')" };
  let best = { t: 0, b: 0, cov: 0 };
  for (let b = Math.floor(n / 40); b >= 0; b--) {
    const t = Math.floor((n - 40 * b) / 30);
    const cov = 30 * t + 40 * b;
    if (cov > best.cov) best = { t, b, cov };
  }
  const bagian = [];
  if (best.b) bagian.push(`${best.b} sapi betina umur 2 tahun (baqarah)`);
  if (best.t) bagian.push(`${best.t} anak sapi jantan umur 2 tahun (tabi')`);
  return { jumlah: best.t + best.b, jenis: bagian.join(' + ') };
}

/** Slab unta: 5-24 → kambing per 5; 25-120 tabel klasik; ≥121 kombinasi per 40/50. @param {number} n @returns {{ jumlah: number, jenis: string }} */
function slabUnta(n) {
  if (n < 5) return { jumlah: 0, jenis: '' };
  if (n < 25) {
    const j = Math.floor(n / 5);
    return { jumlah: j, jenis: `${j} ekor kambing (daman)` };
  }
  if (n <= 35) return { jumlah: 1, jenis: '1 unta betina umur 1 tahun (bintu makhad)' };
  if (n <= 45) return { jumlah: 1, jenis: '1 unta betina umur 2 tahun (bintu labun)' };
  if (n <= 60) return { jumlah: 1, jenis: '1 unta betina umur 3 tahun (hiqqah)' };
  if (n <= 75) return { jumlah: 1, jenis: '1 unta betina umur 4 tahun (bintu labun)' };
  if (n <= 90) return { jumlah: 2, jenis: '2 unta betina umur 4 tahun' };
  if (n <= 120) return { jumlah: 2, jenis: '2 unta betina umur 3 tahun (hiqqah)' };
  let best = { h: 0, b: 0, cov: 0 };
  for (let h = Math.floor(n / 50); h >= 0; h--) {
    const b = Math.floor((n - 50 * h) / 40);
    const cov = 50 * h + 40 * b;
    if (cov > best.cov) best = { h, b, cov };
  }
  const bagian = [];
  if (best.h) bagian.push(`${best.h} unta betina umur 3 tahun (hiqqah)`);
  if (best.b) bagian.push(`${best.b} unta betina umur 4 tahun (bintu labun)`);
  return { jumlah: best.h + best.b, jenis: bagian.join(' + ') };
}

/**
 * Zakat ternak (kambing/sapi/unta) memakai slab fikih umum; kembalikan
 * status wajib dan rincian hewan yang harus dikeluarkan.
 * @param {{ jenis?: unknown, jumlah?: unknown }} [p]
 * @returns {{ jenis: string, jumlah: number, nisab: number, wajib: boolean, jumlahZakat: number, jenisZakat: string, ket: string, teks: string, disclaimer: string }}
 */
export function zakatTernak(p = {}) {
  const jenis = pilih(p.jenis, ['kambing', 'sapi', 'unta'], 'Jenis ternak');
  const jumlah = numInt(p.jumlah, 'Jumlah ternak', 1, 100_000);
  const hasil = jenis === 'kambing' ? slabKambing(jumlah) : jenis === 'sapi' ? slabSapi(jumlah) : slabUnta(jumlah);
  const wajib = hasil.jumlah > 0;
  const ket = wajib
    ? `Punya ${jumlah} ekor ${jenis} (nisab ${NISAB_TERNAK[jenis]} ekor) — wajib keluar ${hasil.jenis}.`
    : `Punya ${jumlah} ekor ${jenis}, belum sampai nisab ${NISAB_TERNAK[jenis]} ekor — tidak wajib zakat.`;
  const teks = [
    '🐐 *Zakat Ternak*',
    `◉ Jenis : ${jenis} — ${jumlah} ekor`,
    `◉ Nisab : ${NISAB_TERNAK[jenis]} ekor`,
    `◉ Status : ${wajib ? 'wajib zakat' : 'belum wajib'}`,
    wajib ? `◉ Kewajiban : ${hasil.jenis}` : `◉ ${ket}`,
    '', `_${DISCLAIMER_ZAKAT}_`,
  ].join('\n');
  return { jenis, jumlah, nisab: NISAB_TERNAK[jenis], wajib, jumlahZakat: hasil.jumlah, jenisZakat: hasil.jenis, ket, teks, disclaimer: DISCLAIMER_ZAKAT };
}

// ── 4. #505 Kalkulator wasiat & hibah (batas 1/3) ──────────────────────────

/**
 * Cek nilai wasiat terhadap batas fikih umum 1/3 harta untuk penerima di
 * luar ahli waris; sisa harta mengalir ke ahli waris sesuai faraid.
 * @param {{ harta?: unknown, wasiatRupiah?: unknown }} [p]
 * @returns {{ harta: number, wasiat: number, batasSepertiga: number, aman: boolean, sisaAhliWaris: number, kelebihan: number, saran: string, teks: string, disclaimer: string }}
 */
export function wasiatCek(p = {}) {
  const harta = uang(p.harta, 'Total harta');
  const wasiat = uangNol(p.wasiatRupiah, 'Nilai wasiat');
  if (wasiat > harta) throw new Error('Nilai wasiat tidak boleh melebihi total harta.');
  const batas = Math.floor(harta / 3);
  const aman = wasiat <= batas;
  const kelebihan = aman ? 0 : wasiat - batas;
  const saran = aman
    ? 'Wasiat masih di dalam batas umum 1/3 harta untuk penerima non-ahli waris. Tulis dalam surat wasiat dan pastikan keluarga tahu penyimpanannya.'
    : `Wasiat MELEBIHI 1/3 harta (kelebihan ${rp(kelebihan)}). Dalam batas umum fikih, kelebihan hanya sah bila SEMUA ahli waris memberi izin setelah wafat — turunkan nilai wasiat, atau ubah jadi hibah saat masih hidup.`;
  const teks = [
    '📜 *Cek Wasiat (Batas 1/3)*',
    `◉ Total harta : ${rp(harta)}`,
    `◉ Nilai wasiat : ${rp(wasiat)}`,
    `◉ Batas 1/3 harta : ${rp(batas)}`,
    `◉ Sisa untuk ahli waris : ${rp(harta - wasiat)}`,
    `◉ Status : ${aman ? 'aman (≤ 1/3)' : 'MELEBIHI 1/3 — perlu izin seluruh ahli waris'}`,
    `◉ ${saran}`,
    '', `_${DISCLAIMER_WASIAAT}_`,
  ].join('\n');
  return { harta, wasiat, batasSepertiga: batas, aman, sisaAhliWaris: harta - wasiat, kelebihan, saran, teks, disclaimer: DISCLAIMER_WASIAAT };
}

// ── 5. #506 Kalkulator biaya qurban ────────────────────────────────────────

/**
 * Rencana biaya qurban: total belanja hewan, patungan sapi (1 sapi = 7
 * orang), dan pengingat jadwal persiapan awal Dzulhijjah.
 * @param {{ tahun?: unknown, jumlahKambing?: unknown, jumlahSapi?: unknown, hargaKambing?: unknown, hargaSapi?: unknown, patunganOrangSapi?: unknown }} [p]
 * @returns {{ tahun: number, jumlahKambing: number, jumlahSapi: number, biayaKambing: number, biayaSapi: number, total: number, patunganOrangSapi: number, perOrangPatunganSapi: number, rekomendasi: string, teks: string }}
 */
export function qurbanKalk(p = {}) {
  const tahun = p.tahun === undefined ? wibNow().tahun : numInt(p.tahun, 'Tahun', 2000, 2100);
  const jumlahKambing = numInt(p.jumlahKambing ?? 0, 'Jumlah kambing', 0, 1000);
  const jumlahSapi = numInt(p.jumlahSapi ?? 0, 'Jumlah sapi', 0, 1000);
  if (!jumlahKambing && !jumlahSapi) throw new Error('Isi jumlahKambing atau jumlahSapi minimal 1.');
  const hargaKambing = uang(p.hargaKambing ?? QURBAN_HARGA_KAMBING_DEFAULT, 'Harga kambing');
  const hargaSapi = uang(p.hargaSapi ?? QURBAN_HARGA_SAPI_DEFAULT, 'Harga sapi');
  const patungan = numInt(p.patunganOrangSapi ?? QURBAN_PATUNGAN_SAPI, 'Jumlah orang patungan', 1, 100);
  const biayaKambing = jumlahKambing * hargaKambing;
  const biayaSapi = jumlahSapi * hargaSapi;
  const total = biayaKambing + biayaSapi;
  const perOrang = jumlahSapi ? Math.ceil(hargaSapi / patungan) : 0;
  const rekomendasi = 'Pesan/serahkan hewan sejak awal Dzulhijjah (±10 hari sebelum Idul Adha): cek sehat, usia (kambing/domba ≥ 1 tahun, sapi ≥ 2 tahun), dan tidak cacat.';
  const teks = [
    `🐏 *Rencana Qurban ${tahun}*`,
    jumlahKambing ? `◉ Kambing : ${jumlahKambing} × ${rp(hargaKambing)} = ${rp(biayaKambing)}` : '',
    jumlahSapi ? `◉ Sapi : ${jumlahSapi} × ${rp(hargaSapi)} = ${rp(biayaSapi)} (patungan ${patungan} orang ≈ ${rp(perOrang)}/orang)` : '',
    `◉ Total biaya : ${rp(total)}`,
    `◉ Jadwal : ${rekomendasi}`,
    '', '_Harga = estimasi; cek harga pasar & panitia qurban setempat._',
  ].filter(Boolean).join('\n');
  return { tahun, jumlahKambing, jumlahSapi, biayaKambing, biayaSapi, total, patunganOrangSapi: patungan, perOrangPatunganSapi: perOrang, rekomendasi, teks };
}

// ── 6. #509 Panduan bebas riba & checklist utang ───────────────────────────

/** Butir checklist fasilitas riba yang perlu dicek/ditotal penggantinya. */
export const RIBA_CHECKLIST_ITEMS = [
  'Kartu kredit konvensional — bunga rollover + denda; ganti kartu debit atau kartu kredit syariah',
  'Paylater/BNPL konvensional — bunga & denda tersembunyi; matikan fitur atau pakai paylater syariah',
  'KPR/kredit bunga konvensional — tawar refinancing ke KPR syariah (murabahah / musyarakah mutanaqishah)',
  'Deposito/tabungan berbunga — pindahkan ke produk bagi hasil (mudharabah)',
  "Asuransi konvensional — ada unsur gharar & riba; pertimbangkan asuransi syariah (akad tabarru')",
  'Pinjaman online / rentenir — hentikan; ini yang paling prioritas dilunasi',
];

/** Langkah praktis menyelesaikan utang berbunga. */
export const RIBA_LANGKAH_UTANG = [
  'Catat semua utang berbunga: sisa pokok, suku bunga, tenor, dan denda',
  'Dahulukan utang berbunga tertinggi (metode avalanche) sambil tetap bayar minimum utang lain',
  'Negosiasi restrukturisasi atau potongan pelunasan dipercepat dengan kreditur',
  'Stop menambah fasilitas berbunga baru; tutup kartu yang tidak terpakai',
  'Bangun dana darurat minimal 3 bulan pengeluaran agar tidak berutang lagi',
  'Niatkan pelunasan sebagai tanggung jawab; utang yang ditinggalkan jadi amanah',
];

/** Teks panduan bebas riba: checklist + langkah utang. @returns {string} */
export function ribaChecklist() {
  return [
    '🚫 *Checklist Bebas Riba*',
    ...RIBA_CHECKLIST_ITEMS.map((t, i) => `◉ ${i + 1}. ${t}`),
    '', '🪜 *Langkah Menyelesaikan Utang Berbunga*',
    ...RIBA_LANGKAH_UTANG.map((t, i) => `◉ ${i + 1}. ${t}`),
    '', '_Edukasi umum, bukan fatwa; untuk kondisi konkret konsultasikan ke ustadz atau lembaga keuangan syariah._',
  ].join('\n');
}

// ── 7. #510 Kalkulator tabungan pendidikan anak ────────────────────────────

/** Inflasi pendidikan default (per tahun). */
export const PENDIDIKAN_INFLASI_DEFAULT = 8;
/** Imbal hasil default (per tahun). */
export const PENDIDIKAN_IMBAL_HASIL_DEFAULT = 5;

/**
 * Proyeksi biaya tahun pertama kuliah (inflasi pendidikan majemuk) dan
 * setoran bulanan yang dibutuhkan dengan annuity sederhana (imbal hasil
 * flat per bulan, setoran tiap akhir bulan).
 * @param {{ usiaAnak?: unknown, usiaKuliah?: unknown, biayaTahunanSekarang?: unknown, inflasiPendidikan?: unknown, imbalHasil?: unknown }} [p]
 * @returns {{ usiaAnak: number, usiaKuliah: number, jedaTahun: number, biayaTahunanSekarang: number, inflasiPendidikan: number, imbalHasil: number, biayaTahunPertama: number, bulan: number, tabunganPerBulan: number, totalSetoran: number, teks: string }}
 */
export function pendidikanTabung(p = {}) {
  const usiaAnak = numInt(p.usiaAnak, 'Usia anak', 0, 40);
  const usiaKuliah = numInt(p.usiaKuliah ?? 18, 'Usia kuliah', 1, 50);
  if (usiaAnak >= usiaKuliah) throw new Error('Usia anak harus lebih kecil dari usia kuliah.');
  const biayaSekarang = uang(p.biayaTahunanSekarang, 'Biaya tahunan sekarang');
  const inflasi = persen(p.inflasiPendidikan ?? PENDIDIKAN_INFLASI_DEFAULT, 'Inflasi pendidikan', 0, 50);
  const imbalHasil = persen(p.imbalHasil ?? PENDIDIKAN_IMBAL_HASIL_DEFAULT, 'Imbal hasil', 0, 50);
  const jedaTahun = usiaKuliah - usiaAnak;
  const biayaTahunPertama = Math.round(biayaSekarang * Math.pow(1 + inflasi / 100, jedaTahun));
  const bulan = jedaTahun * 12;
  const r = imbalHasil / 100 / 12;
  const faktor = r === 0 ? bulan : (Math.pow(1 + r, bulan) - 1) / r;
  const tabunganPerBulan = Math.ceil(biayaTahunPertama / faktor);
  const totalSetoran = tabunganPerBulan * bulan;
  const teks = [
    '🎓 *Tabungan Pendidikan Anak*',
    `◉ Usia anak : ${usiaAnak} th → kuliah usia ${usiaKuliah} th (jeda ${jedaTahun} tahun)`,
    `◉ Biaya tahunan sekarang : ${rp(biayaSekarang)}`,
    `◉ Inflasi pendidikan : ${inflasi}%/tahun`,
    `◉ Biaya tahun pertama kuliah : ${rp(biayaTahunPertama)}`,
    `◉ Asumsi imbal hasil : ${imbalHasil}%/tahun`,
    `◉ Tabungan per bulan : ${rp(tabunganPerBulan)} selama ${bulan} bulan`,
    `◉ Total setoran : ${rp(totalSetoran)}`,
    '', '_Asumsi angka; sesuaikan dengan jenis kampus (negeri/swasta) & biaya hidup._',
  ].join('\n');
  return { usiaAnak, usiaKuliah, jedaTahun, biayaTahunanSekarang: biayaSekarang, inflasiPendidikan: inflasi, imbalHasil, biayaTahunPertama, bulan, tabunganPerBulan, totalSetoran, teks };
}

// ── 8. #511 Kalkulator nafkah & tunjangan keluarga ─────────────────────────

/**
 * Alokasi nafkah keluarga: persen tiap komponen dinormalisasi ke 100% lalu
 * dikonversi ke rupiah; selisih pembulatan ditaruh di komponen terbesar.
 * @param {{ penghasilan?: unknown, komponen?: unknown }} [p]
 * @returns {{ penghasilan: number, totalPersen: number, komponen: Array<{ nama: string, persen: number, persenNormal: number, alokasi: number }>, saran: string, teks: string }}
 */
export function nafkahKalk(p = {}) {
  const penghasilan = uang(p.penghasilan, 'Penghasilan');
  const mentah = Array.isArray(p.komponen) ? p.komponen : [];
  if (!mentah.length) throw new Error('Komponen nafkah wajib diisi (array { nama, persen }).');
  if (mentah.length > 12) throw new Error('Maksimal 12 komponen nafkah.');
  const dasar = mentah.map((k) => ({
    nama: cekTeks(k?.nama, 'Nama komponen wajib diisi (1-40 karakter).', 1, 40),
    persen: numPositif(k?.persen, 'Persen komponen', 10_000),
  }));
  const totalPersen = dasar.reduce((t, k) => t + k.persen, 0);
  const komponen = dasar.map((k) => ({
    nama: k.nama,
    persen: k.persen,
    persenNormal: Math.round(((k.persen / totalPersen) * 100) * 10) / 10,
    alokasi: Math.round((penghasilan * k.persen) / totalPersen),
  }));
  const selisih = penghasilan - komponen.reduce((t, k) => t + k.alokasi, 0);
  if (selisih !== 0) {
    const terbesar = komponen.reduce((a, b) => (b.alokasi > a.alokasi ? b : a), komponen[0]);
    terbesar.alokasi += selisih;
  }
  const saran = 'Referensi 50/30/20: ±50% kebutuhan pokok keluarga, ±30% keinginan, ±20% tabungan & dana darurat. Nafkah istri & anak wajib didahulukan sebelum gaya hidup.';
  const teks = [
    `🏠 *Alokasi Nafkah (${rp(penghasilan)})*`,
    ...komponen.map((k) => `◉ ${k.nama} : ${rp(k.alokasi)} (${k.persenNormal}%)`),
    `◉ Total : ${rp(penghasilan)} (100%)`,
    '', `_${saran}_`,
  ].join('\n');
  return { penghasilan, totalPersen, komponen, saran, teks };
}

// ── 9. #514 Estimasi biaya sekolah per tahun ───────────────────────────────

/** Bank estimasi rupiah/tahun (PPD/SPP + sarana), kota provinsi, 2024-2025. */
const BIAYA_SEKOLAH_BANK = /** @type {Record<string, Record<string, number[]>>} */ ({
  tk: { negeri: [300_000, 1_500_000], swasta: [1_500_000, 8_000_000] },
  sd: { negeri: [500_000, 2_000_000], swasta: [3_000_000, 15_000_000] },
  smp: { negeri: [1_000_000, 3_000_000], swasta: [5_000_000, 20_000_000] },
  sma: { negeri: [1_500_000, 4_000_000], swasta: [6_000_000, 25_000_000] },
});

/**
 * Estimasi rentang biaya sekolah per tahun berdasar bank estimasi umum
 * 2024-2025; wilayah ibu kota dinaikkan (min ×1,5, maks ×2).
 * @param {{ jenjang?: unknown, jenis?: unknown, kota?: unknown }} [p]
 * @returns {{ jenjang: string, jenis: string, kota: string, rentang: { min: number, max: number }, komponen: string[], teks: string, disclaimer: string }}
 */
export function biayaSekolah(p = {}) {
  const mentah = pilih(p.jenjang ?? 'sd', BIAYA_SEKOLAH_JENJANG, 'Jenjang');
  const jenjang = mentah === 'sma-swasta' ? 'sma' : mentah;
  const jenis = mentah === 'sma-swasta' ? 'swasta' : pilih(p.jenis ?? 'negeri', ['negeri', 'swasta'], 'Jenis sekolah');
  const kota = pilih(p.kota ?? 'provinsi', BIAYA_SEKOLAH_KOTA, 'Wilayah');
  const dasar = BIAYA_SEKOLAH_BANK[jenjang][jenis];
  const min = kota === 'ibu_kota' ? Math.round(dasar[0] * 1.5) : dasar[0];
  const max = kota === 'ibu_kota' ? dasar[1] * 2 : dasar[1];
  const komponen = ['PPD/SPP per tahun', 'seragam & buku (awal tahun)', 'kegiatan & ekstrakurikuler', 'transport & jajan (bervariasi)'];
  const teks = [
    `🎒 *Estimasi Biaya Sekolah ${jenjang.toUpperCase()} (${jenis})*`,
    `◉ Wilayah : ${kota === 'ibu_kota' ? 'ibu kota (Jabodetabek)' : 'kota provinsi'}`,
    `◉ Rentang per tahun : ${rp(min)} - ${rp(max)}`,
    ...komponen.map((k) => `◉ - ${k}`),
    '', `_${DISCLAIMER_SEKOLAH}_`,
  ].join('\n');
  return { jenjang, jenis, kota, rentang: { min, max }, komponen, teks, disclaimer: DISCLAIMER_SEKOLAH };
}

// ── 10. #504 Pencatat zakat & sedekah tahunan (zakat.json) ─────────────────

const zakatStore = new JsonStore({ file: ZAKAT_DB });
const zakatDb = zakatStore.load();
const zakatSave = () => zakatStore.write(zakatDb);

/** @param {string} userId @returns {Record<string, any>} */
function akunZakat(userId) {
  const id = cekId(userId, 'User ID');
  if (!zakatDb[id] || typeof zakatDb[id] !== 'object') zakatDb[id] = { entri: [] };
  return zakatDb[id];
}

/**
 * Catat pembayaran zakat/sedekah/fidyah/fitrah per pengguna (maks 300
 * entri). Tanggal kosong = hari WIB ini.
 * @param {string} userId
 * @param {{ jenis?: unknown, jumlahRupiah?: unknown, catatan?: string, tanggal?: string }} [p]
 * @returns {{ id: string, jenis: string, jumlahRupiah: number, catatan: string, tanggal: string, ts: number }}
 */
export function zakatCatat(userId, p = {}) {
  const jenis = pilih(p.jenis, ZAKAT_JENIS, 'Jenis catatan');
  const jumlah = uang(p.jumlahRupiah, 'Jumlah rupiah');
  const tanggal = p.tanggal === undefined ? wibNow().tanggal : tanggalValid(p.tanggal, 'Tanggal wajib format YYYY-MM-DD.');
  const catatan = String(p.catatan ?? '').trim().slice(0, 80);
  const akun = akunZakat(userId);
  if (akun.entri.length >= MAX_ENTRI) throw new Error(`Catatan zakat penuh (maks ${MAX_ENTRI} entri). Hapus yang lama lewat .zakatku hapus <id>.`);
  const entri = { id: unikId(akun.entri, 'zk', 4), jenis, jumlahRupiah: jumlah, catatan, tanggal, ts: Date.now() };
  akun.entri.push(entri);
  zakatSave();
  return salin(entri);
}

/**
 * Rekap catatan zakat/sedekah per jenis untuk satu tahun (default WIB).
 * @param {string} userId
 * @param {unknown} [tahun]
 * @returns {{ tahun: number, perJenis: Record<string, number>, total: number, jumlahEntri: number, totalSemuaWaktu: number }}
 */
export function zakatRekap(userId, tahun) {
  const akun = akunZakat(userId);
  const th = tahun === undefined ? wibNow().tahun : numInt(tahun, 'Tahun', 2000, 2100);
  const perJenis = /** @type {Record<string, number>} */ ({});
  for (const j of ZAKAT_JENIS) perJenis[j] = 0;
  let total = 0;
  let jumlahEntri = 0;
  for (const e of akun.entri) {
    if (Number(String(e.tanggal).slice(0, 4)) !== th) continue;
    perJenis[e.jenis] = (perJenis[e.jenis] || 0) + e.jumlahRupiah;
    total += e.jumlahRupiah;
    jumlahEntri += 1;
  }
  return { tahun: th, perJenis, total, jumlahEntri, totalSemuaWaktu: akun.entri.reduce((t, e) => t + e.jumlahRupiah, 0) };
}

/** Hapus satu catatan zakat/sedekah berdasar id. @param {string} userId @param {unknown} id @returns {{ id: string, jenis: string, jumlahRupiah: number }} */
export function zakatHapus(userId, id) {
  const akun = akunZakat(userId);
  const kunci = String(id ?? '').trim();
  const idx = akun.entri.findIndex((e) => e.id === kunci);
  if (idx < 0) throw new Error(`Catatan dengan id "${kunci}" tidak ditemukan di catatan zakat kamu.`);
  const dihapus = akun.entri.splice(idx, 1)[0];
  zakatSave();
  return salin(dihapus);
}

/** @param {{ tahun: number, perJenis: Record<string, number>, total: number, jumlahEntri: number, totalSemuaWaktu: number }} r @returns {string} */
export function formatZakatRekap(r) {
  const label = /** @type {Record<string, string>} */ ({ zakat: 'Zakat', sedekah: 'Sedekah', fidyah: 'Fidyah', fitrah: 'Zakat fitrah' });
  return [
    `🗓️ *Zakat & Sedekah ${r.tahun}*`,
    ...ZAKAT_JENIS.map((j) => `◉ ${label[j]} : ${rp(r.perJenis[j] || 0)}`),
    `◉ Total ${r.tahun} : ${rp(r.total)} (${r.jumlahEntri} catatan)`,
    `◉ Sepanjang waktu : ${rp(r.totalSemuaWaktu)}`,
  ].join('\n');
}

// ── 11. #507 Target & catatan sedekah harian (sedekah.json) ────────────────

const sedekahStore = new JsonStore({ file: SEDEKAH_DB });
const sedekahDb = sedekahStore.load();
const sedekahSave = () => sedekahStore.write(sedekahDb);

/** @param {string} userId @returns {Record<string, any>} */
function akunSedekah(userId) {
  const id = cekId(userId, 'User ID');
  if (!sedekahDb[id] || typeof sedekahDb[id] !== 'object') sedekahDb[id] = { target: 0, entri: [] };
  return sedekahDb[id];
}

/** Set target sedekah bulanan (rupiah). @param {string} userId @param {unknown} rupiah @returns {{ target: number }} */
export function sedekahTarget(userId, rupiah) {
  const target = uang(rupiah, 'Target bulanan');
  const akun = akunSedekah(userId);
  akun.target = target;
  sedekahSave();
  return { target };
}

/** Catat sedekah hari ini (jenis rutin/jariyah/darurat, default rutin). @param {string} userId @param {unknown} rupiah @param {unknown} [jenis] @returns {{ id: string, rupiah: number, jenis: string, tanggal: string, ym: string, ts: number }} */
export function sedekahCatat(userId, rupiah, jenis) {
  const j = pilih(jenis ?? 'rutin', SEDEKAH_JENIS, 'Jenis sedekah');
  const nominal = uang(rupiah, 'Nominal sedekah');
  const akun = akunSedekah(userId);
  if (akun.entri.length >= MAX_ENTRI) throw new Error(`Catatan sedekah penuh (maks ${MAX_ENTRI} entri). Hapus yang lama lewat .sedekahku hapus <id>.`);
  const w = wibNow();
  const entri = { id: unikId(akun.entri, 'sd', 4), rupiah: nominal, jenis: j, tanggal: w.tanggal, ym: w.ym, ts: Date.now() };
  akun.entri.push(entri);
  sedekahSave();
  return salin(entri);
}

/** Progres sedekah bulan WIB berjalan vs target + sisa hari. @param {string} userId @param {number} [now] @returns {{ ym: string, tanggal: string, target: number, total: number, persen: number, sisa: number, entriBulanIni: number, sisaHari: number, tercapai: boolean }} */
export function sedekahProgres(userId, now = Date.now()) {
  const w = wibNow(now);
  const akun = akunSedekah(userId);
  const bulanIni = akun.entri.filter((e) => e.ym === w.ym);
  const total = bulanIni.reduce((t, e) => t + e.rupiah, 0);
  const target = Number(akun.target) || 0;
  const persenTarget = target ? Math.min(999, Math.round((total / target) * 100)) : 0;
  const hariDalamBulan = new Date(Date.UTC(Number(w.ym.slice(0, 4)), Number(w.ym.slice(5, 7)), 0)).getUTCDate();
  const sisaHari = hariDalamBulan - Number(w.tanggal.slice(8, 10));
  return { ym: w.ym, tanggal: w.tanggal, target, total, persen: persenTarget, sisa: Math.max(0, target - total), entriBulanIni: bulanIni.length, sisaHari, tercapai: target > 0 && total >= target };
}

/** Hapus satu catatan sedekah berdasar id. @param {string} userId @param {unknown} id @returns {{ id: string, rupiah: number }} */
export function sedekahHapus(userId, id) {
  const akun = akunSedekah(userId);
  const kunci = String(id ?? '').trim();
  const idx = akun.entri.findIndex((e) => e.id === kunci);
  if (idx < 0) throw new Error(`Catatan dengan id "${kunci}" tidak ditemukan di catatan sedekah kamu.`);
  const dihapus = akun.entri.splice(idx, 1)[0];
  sedekahSave();
  return salin(dihapus);
}

/** @param {{ ym: string, target: number, total: number, persen: number, sisa: number, entriBulanIni: number, sisaHari: number, tercapai: boolean }} s @returns {string} */
export function formatSedekahProgres(s) {
  if (!s.target) return 'Belum ada target sedekah. Set dulu lewat .sedekahku target <nominal>.';
  return [
    `🤲 *Sedekah ${s.ym}*`,
    `◉ Target bulan ini : ${rp(s.target)}`,
    `◉ Terkumpul : ${rp(s.total)} (${s.persen}%)`,
    `◉ Sisa : ${rp(s.sisa)}`,
    `◉ Catatan bulan ini : ${s.entriBulanIni} — sisa ${s.sisaHari} hari`,
    s.tercapai ? '◉ Target tercapai 🎉 — jangan berhenti berbagi.' : '',
  ].filter(Boolean).join('\n');
}

// ── 12. #508 Pencatat investasi syariah (investsyariah.json) ───────────────

const investStore = new JsonStore({ file: INVEST_SYARIAH_DB });
const investDb = investStore.load();
const investSave = () => investStore.write(investDb);

/** @param {string} userId @returns {Record<string, any>} */
function akunInvest(userId) {
  const id = cekId(userId, 'User ID');
  if (!investDb[id] || typeof investDb[id] !== 'object') investDb[id] = { entri: [] };
  return investDb[id];
}

/** Catat pembelian investasi syariah (sbn/emas/reksadana/sahamsyariah). @param {string} userId @param {{ instrumen?: unknown, nominal?: unknown, tanggal?: string }} [p] @returns {{ id: string, instrumen: string, nominal: number, tanggal: string, ts: number }} */
export function investSyariahTambah(userId, p = {}) {
  const instrumen = pilih(p.instrumen, INSTRUMEN_SYARIAH, 'Instrumen');
  const nominal = uang(p.nominal, 'Nominal');
  const tanggal = p.tanggal === undefined ? wibNow().tanggal : tanggalValid(p.tanggal, 'Tanggal wajib format YYYY-MM-DD.');
  const akun = akunInvest(userId);
  if (akun.entri.length >= MAX_ENTRI) throw new Error(`Catatan investasi penuh (maks ${MAX_ENTRI} entri). Hapus yang lama lewat .investsyariah hapus <id>.`);
  const entri = { id: unikId(akun.entri, 'iv', 4), instrumen, nominal, tanggal, ts: Date.now() };
  akun.entri.push(entri);
  investSave();
  return salin(entri);
}

/** Rekap total setor per instrumen + total keseluruhan. @param {string} userId @returns {{ perInstrumen: Record<string, number>, total: number, jumlahEntri: number }} */
export function investSyariahRekap(userId) {
  const akun = akunInvest(userId);
  const perInstrumen = /** @type {Record<string, number>} */ ({});
  for (const i of INSTRUMEN_SYARIAH) perInstrumen[i] = 0;
  let total = 0;
  for (const e of akun.entri) {
    perInstrumen[e.instrumen] = (perInstrumen[e.instrumen] || 0) + e.nominal;
    total += e.nominal;
  }
  return { perInstrumen, total, jumlahEntri: akun.entri.length };
}

/** Hapus satu transaksi investasi berdasar id. @param {string} userId @param {unknown} id @returns {{ id: string, instrumen: string, nominal: number }} */
export function investSyariahHapus(userId, id) {
  const akun = akunInvest(userId);
  const kunci = String(id ?? '').trim();
  const idx = akun.entri.findIndex((e) => e.id === kunci);
  if (idx < 0) throw new Error(`Transaksi dengan id "${kunci}" tidak ditemukan di catatan investasi kamu.`);
  const dihapus = akun.entri.splice(idx, 1)[0];
  investSave();
  return salin(dihapus);
}

const LABEL_INSTRUMEN = /** @type {Record<string, string>} */ ({
  sbn: 'SBN Syariah',
  emas: 'Emas',
  reksadana: 'Reksa Dana Syariah',
  sahamsyariah: 'Saham Syariah',
});

/** @param {{ perInstrumen: Record<string, number>, total: number, jumlahEntri: number }} r @returns {string} */
export function formatInvestRekap(r) {
  return [
    '📈 *Investasi Syariah*',
    ...INSTRUMEN_SYARIAH.map((i) => `◉ ${LABEL_INSTRUMEN[i]} : ${rp(r.perInstrumen[i] || 0)}`),
    `◉ Total : ${rp(r.total)} (${r.jumlahEntri} transaksi)`,
    '', '_Angka di sini = akumulasi setor; cek imbal hasil & risiko di platform masing-masing._',
  ].join('\n');
}

// ── 13. #512 Arisan keluarga per grup (arisan.json) ────────────────────────

const arisanStore = new JsonStore({ file: ARISAN_DB });
const arisanDb = arisanStore.load();
const arisanSave = () => arisanStore.write(arisanDb);

/** @param {unknown} chatId @returns {Record<string, any>} */
function arisanAmbil(chatId) {
  const rec = arisanDb[cekId(chatId, 'Chat ID')];
  if (!rec) throw new Error('Belum ada arisan di grup ini. Buat dulu lewat .arisan buat.');
  return rec;
}

/**
 * Buat arisan baru untuk satu grup (satu arisan aktif per grup).
 * @param {string} chatId
 * @param {{ nama?: unknown, jumlahAnggota?: unknown, iuranRupiah?: unknown, periodeBulan?: unknown }} [p]
 * @returns {{ nama: string, jumlahAnggota: number, iuran: number, periodeBulan: number, pot: number, peserta: string[], pemenang: Array<{ nama: string, periode: number, tanggal: string }>, dibuat: string }}
 */
export function arisanBuat(chatId, p = {}) {
  const cid = cekId(chatId, 'Chat ID');
  if (arisanDb[cid]) throw new Error('Sudah ada arisan aktif di grup ini. Tutup dulu lewat .arisan tutup.');
  const nama = cekTeks(p.nama, 'Nama arisan wajib 1-40 karakter.', 1, 40);
  const jumlahAnggota = numInt(p.jumlahAnggota, 'Jumlah anggota', 2, 100);
  const iuran = uang(p.iuranRupiah, 'Iuran per periode');
  const periodeBulan = p.periodeBulan === undefined ? 1 : numInt(p.periodeBulan, 'Periode (bulan)', 1, 12);
  const rec = { nama, jumlahAnggota, iuran, periodeBulan, pot: jumlahAnggota * iuran, peserta: [], pemenang: [], dibuat: wibNow().tanggal };
  arisanDb[cid] = rec;
  arisanSave();
  return salin(rec);
}

/** Daftarkan peserta arisan (unik, maks jumlah anggota). @param {string} chatId @param {unknown} nama @returns {{ nama: string, totalPeserta: number }} */
export function arisanPeserta(chatId, nama) {
  const rec = arisanAmbil(chatId);
  const nm = cekTeks(nama, 'Nama peserta wajib 1-40 karakter.', 1, 40);
  if (rec.peserta.some((x) => x.toLowerCase() === nm.toLowerCase())) throw new Error(`"${nm}" sudah terdaftar di arisan ini.`);
  if (rec.peserta.length >= rec.jumlahAnggota) throw new Error(`Peserta penuh (maks ${rec.jumlahAnggota} orang).`);
  rec.peserta.push(nm);
  arisanSave();
  return { nama: nm, totalPeserta: rec.peserta.length };
}

/** Tandai pemenang periode ini (satu kali menang per orang). @param {string} chatId @param {unknown} namaPemenang @returns {{ nama: string, periode: number, sudahMenang: number, pot: number }} */
export function arisanPutar(chatId, namaPemenang) {
  const rec = arisanAmbil(chatId);
  const nm = String(namaPemenang ?? '').trim();
  const peserta = rec.peserta.find((x) => x.toLowerCase() === nm.toLowerCase());
  if (!peserta) throw new Error(`"${nm}" bukan peserta arisan ini.`);
  if (rec.pemenang.length >= rec.jumlahAnggota) throw new Error('Semua anggota sudah menang — arisan selesai. Buat arisan baru lewat .arisan buat.');
  const lama = rec.pemenang.find((x) => x.nama.toLowerCase() === peserta.toLowerCase());
  if (lama) throw new Error(`${peserta} sudah menang pada periode ${lama.periode}.`);
  rec.pemenang.push({ nama: peserta, periode: rec.pemenang.length + 1, tanggal: wibNow().tanggal });
  arisanSave();
  return { nama: peserta, periode: rec.pemenang.length, sudahMenang: rec.pemenang.length, pot: rec.pot };
}

/** Status arisan: pot penuh, sisa periode, daftar sudah/belum menang. @param {string} chatId @returns {{ nama: string, jumlahAnggota: number, iuran: number, periodeBulan: number, pot: number, totalPeserta: number, periode: number, sisaPeriode: number, sudahMenang: string[], belumMenang: string[] }} */
export function arisanStatus(chatId) {
  const rec = arisanAmbil(chatId);
  const sudah = new Set(rec.pemenang.map((x) => x.nama.toLowerCase()));
  return {
    nama: rec.nama,
    jumlahAnggota: rec.jumlahAnggota,
    iuran: rec.iuran,
    periodeBulan: rec.periodeBulan,
    pot: rec.pot,
    totalPeserta: rec.peserta.length,
    periode: rec.pemenang.length,
    sisaPeriode: Math.max(0, rec.jumlahAnggota - rec.pemenang.length),
    sudahMenang: rec.pemenang.map((x) => x.nama),
    belumMenang: rec.peserta.filter((x) => !sudah.has(x.toLowerCase())),
  };
}

/** Tutup & hapus arisan grup. @param {string} chatId @returns {boolean} */
export function arisanTutup(chatId) {
  const cid = cekId(chatId, 'Chat ID');
  if (!arisanDb[cid]) return false;
  delete arisanDb[cid];
  arisanSave();
  return true;
}

/** @param {{ nama: string, jumlahAnggota: number, iuran: number, periodeBulan: number, pot: number, totalPeserta: number, periode: number, sisaPeriode: number, sudahMenang: string[], belumMenang: string[] }} st @returns {string} */
export function formatArisanStatus(st) {
  return [
    `🎰 *Arisan ${st.nama}*`,
    `◉ Anggota : ${st.totalPeserta}/${st.jumlahAnggota}`,
    `◉ Iuran : ${rp(st.iuran)} / ${st.periodeBulan} bulan`,
    `◉ Pot penuh : ${rp(st.pot)}`,
    `◉ Sudah menang (${st.sudahMenang.length}) : ${st.sudahMenang.join(', ') || '-'}`,
    `◉ Belum menang (${st.belumMenang.length}) : ${st.belumMenang.join(', ') || '-'}`,
    `◉ Sisa periode : ${st.sisaPeriode}`,
  ].join('\n');
}

// ── 14. #513 Titipan uang bersama per chat (titipan.json) ──────────────────

const titipanStore = new JsonStore({ file: TITIPAN_DB });
const titipanDb = titipanStore.load();
const titipanSave = () => titipanStore.write(titipanDb);

/** @param {unknown} chatId @returns {Record<string, any>} */
function ruangTitipan(chatId) {
  const cid = cekId(chatId, 'Chat ID');
  if (!titipanDb[cid] || typeof titipanDb[cid] !== 'object') titipanDb[cid] = { entri: [] };
  return titipanDb[cid];
}

/**
 * Catat uang titipan masuk/keluar per orang dalam satu chat (maks 300 entri).
 * @param {string} chatId
 * @param {{ nama?: unknown, keterangan?: string, rupiah?: unknown, arah?: unknown }} [p]
 * @returns {{ id: string, nama: string, keterangan: string, rupiah: number, arah: string, tanggal: string, ts: number }}
 */
export function titipanCatat(chatId, p = {}) {
  const nama = cekTeks(p.nama, 'Nama pemilik uang wajib 1-40 karakter.', 1, 40);
  const keterangan = String(p.keterangan ?? '').trim().slice(0, 80);
  const rupiah = uang(p.rupiah, 'Nominal');
  const arah = pilih(p.arah, ['masuk', 'keluar'], 'Arah catatan');
  const ruang = ruangTitipan(chatId);
  if (ruang.entri.length >= MAX_ENTRI) throw new Error(`Catatan titipan penuh (maks ${MAX_ENTRI} entri). Hapus yang lama lewat .titipan hapus <id>.`);
  const entri = { id: unikId(ruang.entri, 'tp', 4), nama, keterangan, rupiah, arah, tanggal: wibNow().tanggal, ts: Date.now() };
  ruang.entri.push(entri);
  titipanSave();
  return salin(entri);
}

/** Saldo titipan: satu orang (nama opsional, case-insensitive) atau rekap semua. @param {string} chatId @param {unknown} [nama] @returns {{ total: number, jumlahEntri: number, perOrang: Array<{ nama: string, masuk: number, keluar: number, saldo: number }> }} */
export function titipanSaldo(chatId, nama) {
  const ruang = ruangTitipan(chatId);
  const kunci = nama === undefined || nama === null ? '' : String(nama).trim().toLowerCase();
  if (kunci && !ruang.entri.some((e) => e.nama.toLowerCase() === kunci)) {
    throw new Error(`Tidak ada catatan titipan atas nama "${String(nama).trim()}".`);
  }
  const map = /** @type {Record<string, { nama: string, masuk: number, keluar: number, saldo: number }>} */ ({});
  let total = 0;
  for (const e of ruang.entri) {
    if (kunci && e.nama.toLowerCase() !== kunci) continue;
    const k = e.nama.toLowerCase();
    const o = map[k] || (map[k] = { nama: e.nama, masuk: 0, keluar: 0, saldo: 0 });
    if (e.arah === 'masuk') {
      o.masuk += e.rupiah;
      o.saldo += e.rupiah;
      total += e.rupiah;
    } else {
      o.keluar += e.rupiah;
      o.saldo -= e.rupiah;
      total -= e.rupiah;
    }
  }
  return { total, jumlahEntri: ruang.entri.length, perOrang: Object.values(map).sort((a, b) => b.saldo - a.saldo) };
}

/** Hapus satu catatan titipan berdasar id. @param {string} chatId @param {unknown} id @returns {{ id: string, nama: string, rupiah: number, arah: string }} */
export function titipanHapus(chatId, id) {
  const ruang = ruangTitipan(chatId);
  const kunci = String(id ?? '').trim();
  const idx = ruang.entri.findIndex((e) => e.id === kunci);
  if (idx < 0) throw new Error(`Catatan dengan id "${kunci}" tidak ditemukan di titipan grup ini.`);
  const dihapus = ruang.entri.splice(idx, 1)[0];
  titipanSave();
  return salin(dihapus);
}

/** @param {{ total: number, jumlahEntri: number, perOrang: Array<{ nama: string, masuk: number, keluar: number, saldo: number }> }} s @returns {string} */
export function formatTitipanSaldo(s) {
  if (!s || !s.perOrang.length) return 'Belum ada catatan titipan di chat ini. Catat lewat .titipan masuk <nama> <nominal>.';
  return [
    '🤝 *Titipan Uang*',
    ...s.perOrang.map((o) => `◉ ${o.nama} : ${rp(o.saldo)} (masuk ${rp(o.masuk)}, keluar ${rp(o.keluar)})`),
    `◉ Total semua : ${rp(s.total)}`,
    `◉ (${s.jumlahEntri} catatan)`,
  ].join('\n');
}
