// Kalkulator kehidupan harian lokal (tanpa jaringan, tanpa DB): pajak & SIM
// kendaraan, biaya perjalanan, jejak karbon, tagihan listrik & air, dan
// konversi BBM. Semua fungsi murni; tarif adalah estimasi edukasi generik
// karena tarif/pajak tiap daerah berbeda-beda.

const DAY_MS = 86_400_000;

const NAMA_BULAN = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
];

const rp = (n, desimal = 0) =>
  Number(n).toLocaleString('id-ID', { minimumFractionDigits: desimal, maximumFractionDigits: desimal });

const angka = (n, maksDesimal = 2) =>
  Number(n).toLocaleString('id-ID', { maximumFractionDigits: maksDesimal });

function cekRentang(nilai, nama, min, max, { bulat = false } = {}) {
  let n = Number(nilai);
  if (!Number.isFinite(n) || n < min || n > max) {
    throw new Error(`${nama} harus angka ${angka(min)}-${angka(max)}.`);
  }
  if (bulat) n = Math.round(n);
  return n;
}

function parseTanggal(iso, nama) {
  const s = String(iso ?? '').trim();
  const cocok = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  if (!cocok) throw new Error(`${nama} harus format YYYY-MM-DD, contoh 2024-05-10.`);
  const tahun = Number(cocok[1]);
  const bulan = Number(cocok[2]);
  const hari = Number(cocok[3]);
  if (tahun < 1900 || tahun > 2100) throw new Error(`${nama} harus tahun 1900-2100.`);
  const d = new Date(Date.UTC(tahun, bulan - 1, hari));
  if (d.getUTCFullYear() !== tahun || d.getUTCMonth() + 1 !== bulan || d.getUTCDate() !== hari) {
    throw new Error(`${nama} tidak valid: ${s} bukan tanggal nyata.`);
  }
  return d;
}

const keIso = (/** @type {Date} */ d) => d.toISOString().slice(0, 10);

function tanggalId(iso) {
  const [t, b, h] = String(iso).split('-').map(Number);
  return `${h} ${NAMA_BULAN[b - 1]} ${t}`;
}

/**
 * Estimasi pajak tahunan kendaraan (PKB + SWDKLLJ) tanpa data wilayah.
 * PKB = NJKB × bobot; denda telat generik 2%/bulan, maksimal 25% pokok.
 * @param {{ njkb?: number, bobotPersen?: number, swdkllj?: number, dendaHariTerlambat?: number }} p
 * @returns {{ njkb: number, bobotPersen: number, swdkllj: number, pokok: number, denda: number|null, total: number, catatan: string }}
 */
export function pajakKendaraan({ njkb, bobotPersen = 1.2, swdkllj = 35_000, dendaHariTerlambat = 0 } = {}) {
  const nilai = cekRentang(njkb, 'NJKB (nilai jual kendaraan bermotor)', 100_000, 50_000_000_000);
  const bobot = cekRentang(bobotPersen, 'Bobot pajak', 0.1, 100);
  const swd = cekRentang(swdkllj, 'SWDKLLJ', 0, 1_000_000);
  const hari = cekRentang(dendaHariTerlambat, 'Hari keterlambatan', 0, 3_650, { bulat: true });
  const pokok = Math.round((nilai * bobot) / 100);
  let denda = 0;
  if (hari > 0) {
    const bulan = Math.ceil(hari / 30);
    denda = Math.min(Math.round(pokok * 0.02 * bulan), Math.round(pokok * 0.25));
  }
  const catatan = denda > 0
    ? 'Denda estimasi 2% per bulan telat, maksimal 25% dari pokok. Tarif PKB & denda tiap daerah berbeda-beda; cek e-Samsat.'
    : 'Belum termasuk denda. Tarif PKB tiap daerah berbeda-beda; cek e-Samsat atau samsat digital daerahmu.';
  return {
    njkb: nilai,
    bobotPersen: bobot,
    swdkllj: swd,
    pokok,
    denda: denda > 0 ? denda : null,
    total: pokok + swd + denda,
    catatan,
  };
}

/**
 * Jadwal perpanjangan SIM: masa berlaku 5 tahun sejak tanggal terbit.
 * @param {string} terbit tanggal terbit 'YYYY-MM-DD'
 * @param {number} [now] timestamp pembanding (untuk pengujian), default sekarang
 * @returns {{ terbit: string, masaTahun: number, kadaluarsa: string, sisaHari: number, status: 'aman'|'segera'|'lewat', denda: string|null }}
 */
export function simJadwal(terbit, now = Date.now()) {
  const terbitDate = parseTanggal(terbit, 'Tanggal terbit SIM');
  const kini = Number(now);
  if (!Number.isFinite(kini)) throw new Error('Waktu pembanding harus angka timestamp.');
  if (terbitDate.getTime() > kini) {
    throw new Error('Tanggal terbit SIM tidak boleh di masa depan.');
  }
  const kadaluarsaDate = new Date(
    Date.UTC(terbitDate.getUTCFullYear() + 5, terbitDate.getUTCMonth(), terbitDate.getUTCDate()),
  );
  const sisaHari = Math.ceil((kadaluarsaDate.getTime() - kini) / DAY_MS);
  /** @type {'aman'|'segera'|'lewat'} */
  const status = sisaHari < 0 ? 'lewat' : sisaHari < 90 ? 'segera' : 'aman';
  const denda = status === 'lewat'
    ? 'SIM sudah lewat masa berlaku. Perpanjangan telat kena denda sesuai kebijakan yang berlaku dan makin lama makin besar; layani di samsat terdekat secepatnya.'
    : null;
  return {
    terbit: keIso(terbitDate),
    masaTahun: 5,
    kadaluarsa: keIso(kadaluarsaDate),
    sisaHari,
    status,
    denda,
  };
}

/**
 * Estimasi biaya perjalanan darat: BBM, tol, parkir/makan/penginapan.
 * @param {{ jarakKm?: number, konsumsiKmLiter?: number, hargaBbm?: number, tolKm?: number, tolPerKm?: number, parkir?: number, makan?: number, penginapan?: number, orang?: number }} p
 * @returns {{ jarakKm: number, konsumsiKmLiter: number, hargaBbm: number, tolKm: number, tolPerKm: number, parkir: number, makan: number, penginapan: number, orang: number, bbmLiter: number, biayaBbm: number, biayaTol: number, biayaLain: number, total: number, perOrang: number }}
 */
export function biayaPerjalanan({
  jarakKm, konsumsiKmLiter, hargaBbm,
  tolKm = 0, tolPerKm = 0, parkir = 0, makan = 0, penginapan = 0, orang = 1,
} = {}) {
  const jarak = cekRentang(jarakKm, 'Jarak', 1, 5_000);
  const konsumsi = cekRentang(konsumsiKmLiter, 'Konsumsi BBM', 1, 100);
  const harga = cekRentang(hargaBbm, 'Harga BBM per liter', 500, 100_000);
  const jarakTol = cekRentang(tolKm, 'Jarak tol', 0, 5_000);
  const tarifTol = cekRentang(tolPerKm, 'Tarif tol per km', 0, 5_000);
  const biayaParkir = cekRentang(parkir, 'Biaya parkir', 0, 50_000_000);
  const biayaMakan = cekRentang(makan, 'Biaya makan', 0, 50_000_000);
  const biayaNginap = cekRentang(penginapan, 'Biaya penginapan', 0, 50_000_000);
  const jumlahOrang = cekRentang(orang, 'Jumlah orang', 1, 50, { bulat: true });
  const liter = jarak / konsumsi;
  const biayaBbm = Math.round(liter * harga);
  const biayaTol = Math.round(jarakTol * tarifTol);
  const biayaLain = Math.round(biayaParkir + biayaMakan + biayaNginap);
  const total = biayaBbm + biayaTol + biayaLain;
  return {
    jarakKm: jarak,
    konsumsiKmLiter: konsumsi,
    hargaBbm: harga,
    tolKm: jarakTol,
    tolPerKm: tarifTol,
    parkir: biayaParkir,
    makan: biayaMakan,
    penginapan: biayaNginap,
    orang: jumlahOrang,
    bbmLiter: Math.round(liter * 100) / 100,
    biayaBbm,
    biayaTol,
    biayaLain,
    total,
    perOrang: Math.round(total / jumlahOrang),
  };
}

/** Faktor emisi rata-rata umum (kg CO2 per satuan pemakaian). */
export const KARBON_FAKTOR = {
  listrikKwh: { label: 'Listrik', faktor: 0.85, satuan: 'kWh', maks: 50_000 },
  bensinLiter: { label: 'Bensin', faktor: 2.3, satuan: 'liter', maks: 5_000 },
  gasKg: { label: 'Gas LPG', faktor: 1.5, satuan: 'kg', maks: 5_000 },
  penerbanganKm: { label: 'Penerbangan', faktor: 0.15, satuan: 'km', maks: 500_000 },
  motorKm: { label: 'Motor', faktor: 0.1, satuan: 'km', maks: 500_000 },
  mobilKm: { label: 'Mobil', faktor: 0.17, satuan: 'km', maks: 500_000 },
};

const KARBON_SARAN = [
  'Turunkan listrik: lampu LED, cabut charger, matikan standby, AC 24-25°C.',
  'Kurangi bensin: transportasi umum, sepeda, atau jalan kaki untuk jarak dekat.',
  'Rencanakan perjalanan jauh: sekali jalan banyak urusan, pilih nonstop bila ada.',
];

/**
 * Estimasi jejak karbon pribadi per tahun dari pemakaian harian.
 * @param {{ listrikKwh?: number|null, bensinLiter?: number|null, gasKg?: number|null, penerbanganKm?: number|null, motorKm?: number|null, mobilKm?: number|null }} [p]
 * @returns {{ rincian: Array<{ sumber: string, jumlah: number, satuan: string, faktor: number, kg: number }>, totalKg: number, tonTahun: number, pohon: number, saran: string[] }}
 */
export function karbonHitung(p = {}) {
  const masukan = p ?? {};
  /** @type {Array<{ sumber: string, jumlah: number, satuan: string, faktor: number, kg: number }>} */
  const rincian = [];
  let total = 0;
  for (const [kunci, aturan] of Object.entries(KARBON_FAKTOR)) {
    const jumlah = Number(masukan[kunci] ?? 0);
    if (!Number.isFinite(jumlah) || jumlah < 0 || jumlah > aturan.maks) {
      throw new Error(`${aturan.label} harus angka 0-${angka(aturan.maks)} ${aturan.satuan}.`);
    }
    if (jumlah > 0) {
      const kg = jumlah * aturan.faktor;
      rincian.push({
        sumber: aturan.label,
        jumlah,
        satuan: aturan.satuan,
        faktor: aturan.faktor,
        kg: Math.round(kg * 10) / 10,
      });
      total += kg;
    }
  }
  if (rincian.length === 0) throw new Error('Minimal isi satu sumber emisi lebih dari 0.');
  const totalKg = Math.round(total * 10) / 10;
  return {
    rincian,
    totalKg,
    tonTahun: Math.round((totalKg / 1000) * 1000) / 1000,
    pohon: Math.ceil(totalKg / 20),
    saran: [...KARBON_SARAN],
  };
}

/**
 * Estimasi tagihan listrik pasca bayar rumah: kWh × tarif + admin + PPJ 3%.
 * @param {{ kwh?: number, tarif?: number, admin?: number }} p
 * @returns {{ kwh: number, tarif: number, biayaKwh: number, admin: number, ppj: number, total: number, blok: string|null }}
 */
export function listrikHitung({ kwh, tarif = 1_444.7, admin = 5_000 } = {}) {
  const pakai = cekRentang(kwh, 'Pemakaian listrik', 1, 10_000);
  const tarifPerKwh = cekRentang(tarif, 'Tarif per kWh', 100, 100_000);
  const biayaAdmin = cekRentang(admin, 'Biaya admin', 0, 100_000);
  const biayaKwh = Math.round(pakai * tarifPerKwh);
  const ppj = Math.round((biayaKwh + biayaAdmin) * 0.03);
  return {
    kwh: pakai,
    tarif: tarifPerKwh,
    biayaKwh,
    admin: biayaAdmin,
    ppj,
    total: biayaKwh + biayaAdmin + ppj,
    blok: null,
  };
}

/** Tarif air contoh skema blok umum (Rp/m3) sebelum kelipatan golongan. */
const BLOK_AIR = [
  { rentang: '0-10', bawah: 0, atas: 10, tarif: 3_500 },
  { rentang: '11-20', bawah: 10, atas: 20, tarif: 4_800 },
  { rentang: '>20', bawah: 20, atas: Infinity, tarif: 6_000 },
];

export const AIR_ADMIN = 5_000;

export const GOLONGAN_AIR = {
  'rumah-tangga-a': { label: 'Rumah tangga A', kelipatan: 1 },
  'rumah-tangga-b': { label: 'Rumah tangga B', kelipatan: 1.2 },
  niaga: { label: 'Niaga / usaha', kelipatan: 1.5 },
};

const GOLONGAN_ALIAS = {
  a: 'rumah-tangga-a',
  'rt-a': 'rumah-tangga-a',
  rumahtanggaa: 'rumah-tangga-a',
  b: 'rumah-tangga-b',
  'rt-b': 'rumah-tangga-b',
  rumahtanggab: 'rumah-tangga-b',
  usaha: 'niaga',
  toko: 'niaga',
  komersial: 'niaga',
};

/**
 * @param {string} input
 * @returns {string|null}
 */
function resolveGolonganAir(input) {
  const kunci = String(input ?? '').trim().toLowerCase().replace(/[\s_]+/g, '-');
  if (kunci in GOLONGAN_AIR) return kunci;
  return GOLONGAN_ALIAS[kunci] || GOLONGAN_ALIAS[kunci.replace(/-/g, '')] || null;
}

/**
 * Estimasi tagihan air progresif per blok pemakaian.
 * @param {{ m3?: number, golongan?: string }} p
 * @returns {{ m3: number, golongan: string, label: string, rincianBlok: Array<{ rentang: string, m3: number, tarifPerM3: number, subtotal: number }>, biayaAir: number, admin: number, total: number }}
 */
export function airHitung({ m3, golongan = 'rumah-tangga-a' } = {}) {
  const kunci = resolveGolonganAir(golongan);
  if (!kunci) {
    throw new Error(`Golongan air "${golongan}" tidak dikenal. Pilihan: ${Object.keys(GOLONGAN_AIR).join(', ')}`);
  }
  const info = GOLONGAN_AIR[kunci];
  const pakai = cekRentang(m3, 'Pemakaian air', 1, 10_000);
  /** @type {Array<{ rentang: string, m3: number, tarifPerM3: number, subtotal: number }>} */
  const rincianBlok = [];
  let biayaAir = 0;
  let sisa = pakai;
  for (const blok of BLOK_AIR) {
    if (sisa <= 0) break;
    const dipakai = Math.min(sisa, blok.atas - blok.bawah);
    const tarifPerM3 = Math.round(blok.tarif * info.kelipatan);
    const subtotal = Math.round(dipakai * tarifPerM3);
    rincianBlok.push({ rentang: blok.rentang, m3: Math.round(dipakai * 100) / 100, tarifPerM3, subtotal });
    biayaAir += subtotal;
    sisa -= dipakai;
  }
  return {
    m3: pakai,
    golongan: kunci,
    label: info.label,
    rincianBlok,
    biayaAir,
    admin: AIR_ADMIN,
    total: biayaAir + AIR_ADMIN,
  };
}

/**
 * Konversi konsumsi BBM: km/liter, biaya total, biaya per km.
 * @param {{ jarakKm?: number, liter?: number, hargaLiter?: number }} p
 * @returns {{ jarakKm: number, liter: number, hargaLiter: number, kmLiter: number, biayaTotal: number, biayaPerKm: number }}
 */
export function bbmKonversi({ jarakKm, liter, hargaLiter } = {}) {
  const jarak = cekRentang(jarakKm, 'Jarak', 1, 5_000);
  const lit = cekRentang(liter, 'BBM terpakai', 0.1, 1_000);
  const harga = cekRentang(hargaLiter, 'Harga BBM per liter', 500, 100_000);
  const biayaTotal = Math.round(lit * harga);
  return {
    jarakKm: jarak,
    liter: lit,
    hargaLiter: harga,
    kmLiter: Math.round((jarak / lit) * 100) / 100,
    biayaTotal,
    biayaPerKm: Math.round(biayaTotal / jarak),
  };
}

/**
 * Bandingkan konsumsi dua kendaraan (km/liter) pada jarak & harga sama.
 * @param {{ a?: number, b?: number, jarakKm?: number, hargaLiter?: number }} p
 * @returns {{ jarakKm: number, hargaLiter: number, kmLiterA: number, kmLiterB: number, literA: number, literB: number, biayaA: number, biayaB: number, pemenang: 'a'|'b'|'sama', hematRupiah: number, hematPersen: number }}
 */
export function bandingkanKonsumsi({ a, b, jarakKm, hargaLiter } = {}) {
  const kmA = cekRentang(a, 'Konsumsi kendaraan A', 0.1, 100);
  const kmB = cekRentang(b, 'Konsumsi kendaraan B', 0.1, 100);
  const jarak = cekRentang(jarakKm, 'Jarak', 1, 5_000);
  const harga = cekRentang(hargaLiter, 'Harga BBM per liter', 500, 100_000);
  const literA = jarak / kmA;
  const literB = jarak / kmB;
  const biayaA = Math.round(literA * harga);
  const biayaB = Math.round(literB * harga);
  /** @type {'a'|'b'|'sama'} */
  const pemenang = biayaA < biayaB ? 'a' : biayaB < biayaA ? 'b' : 'sama';
  const hematRupiah = Math.abs(biayaA - biayaB);
  const dasar = Math.max(biayaA, biayaB);
  return {
    jarakKm: jarak,
    hargaLiter: harga,
    kmLiterA: kmA,
    kmLiterB: kmB,
    literA: Math.round(literA * 100) / 100,
    literB: Math.round(literB * 100) / 100,
    biayaA,
    biayaB,
    pemenang,
    hematRupiah,
    hematPersen: dasar > 0 ? Math.round((hematRupiah / dasar) * 100) : 0,
  };
}

/**
 * @param {ReturnType<typeof pajakKendaraan>|null} hasil
 * @returns {string}
 */
export function formatPajakKendaraan(hasil) {
  if (!hasil) return '';
  const baris = [
    '🚗 *Estimasi Pajak Kendaraan*',
    '',
    `◉ NJKB : Rp ${rp(hasil.njkb)}`,
    `◉ Bobot pajak : ${angka(hasil.bobotPersen)}%`,
    `◉ PKB (pokok) : Rp ${rp(hasil.pokok)}`,
    `◉ SWDKLLJ : Rp ${rp(hasil.swdkllj)}`,
  ];
  if (hasil.denda != null) baris.push(`◉ Denda keterlambatan : Rp ${rp(hasil.denda)}`);
  baris.push(`◉ Total perkiraan : Rp ${rp(hasil.total)}`, '', `_${hasil.catatan}_`);
  return baris.join('\n');
}

/**
 * @param {ReturnType<typeof simJadwal>|null} hasil
 * @returns {string}
 */
export function formatSimJadwal(hasil) {
  if (!hasil) return '';
  const statusTeks = {
    aman: 'Aman — masih ada waktu',
    segera: 'Segera — kurang dari 90 hari',
    lewat: 'Lewat masa berlaku',
  }[hasil.status];
  const sisa = hasil.sisaHari >= 0
    ? `${angka(hasil.sisaHari)} hari`
    : `${angka(Math.abs(hasil.sisaHari))} hari terlambat`;
  const baris = [
    '🪪 *Jadwal Perpanjangan SIM*',
    '',
    `◉ Terbit : ${tanggalId(hasil.terbit)}`,
    `◉ Masa berlaku : ${hasil.masaTahun} tahun`,
    `◉ Kadaluarsa : ${tanggalId(hasil.kadaluarsa)}`,
    `◉ Sisa waktu : ${sisa}`,
    `◉ Status : ${statusTeks}`,
  ];
  if (hasil.denda) baris.push('', `⚠️ ${hasil.denda}`);
  else baris.push('', '💡 Perpanjang mulai 1 bulan sebelum kadaluarsa lewat samsat atau e-Samsat daerahmu.');
  baris.push('', '_Kebijakan denda & layanan perpanjangan bisa berbeda-beda antar daerah._');
  return baris.join('\n');
}

/**
 * @param {ReturnType<typeof biayaPerjalanan>|null} hasil
 * @returns {string}
 */
export function formatPerjalanan(hasil) {
  if (!hasil) return '';
  const baris = [
    '🚙 *Biaya Perjalanan*',
    '',
    `◉ Jarak : ${angka(hasil.jarakKm)} km`,
    `◉ BBM : ${angka(hasil.bbmLiter)} liter (konsumsi ${angka(hasil.konsumsiKmLiter)} km/liter)`,
    `◉ Biaya BBM : Rp ${rp(hasil.biayaBbm)}`,
  ];
  if (hasil.biayaTol > 0) baris.push(`◉ Tol : Rp ${rp(hasil.biayaTol)}`);
  if (hasil.biayaLain > 0) baris.push(`◉ Parkir + makan + penginapan : Rp ${rp(hasil.biayaLain)}`);
  baris.push(`◉ Total : Rp ${rp(hasil.total)}`);
  if (hasil.orang > 1) baris.push(`◉ Per orang (${hasil.orang} orang) : Rp ${rp(hasil.perOrang)}`);
  baris.push('', '_Estimasi edukasi. Harga BBM & tarif tol berbeda-beda per daerah dan jalur._');
  return baris.join('\n');
}

/**
 * @param {ReturnType<typeof karbonHitung>|null} hasil
 * @returns {string}
 */
export function formatKarbon(hasil) {
  if (!hasil) return '';
  return [
    '🌱 *Jejak Karbon (per tahun)*',
    '',
    ...hasil.rincian.map((r) => `◉ ${r.sumber} ${angka(r.jumlah)} ${r.satuan} : ${angka(r.kg, 1)} kg CO2`),
    `◉ Total : ${angka(hasil.totalKg, 1)} kg CO2 (${angka(hasil.tonTahun, 3)} ton/tahun)`,
    `◉ Setara penyerapan ${angka(hasil.pohon)} pohon (1 pohon ≈ 20 kg CO2/tahun)`,
    '',
    '*Saran pengurangan:*',
    ...hasil.saran.map((s) => `◉ ${s}`),
    '',
    '_Faktor emisi adalah rata-rata umum; angka aktual berbeda-beda per wilayah dan sumber energi._',
  ].join('\n');
}

/**
 * @param {ReturnType<typeof listrikHitung>|null} hasil
 * @returns {string}
 */
export function formatListrik(hasil) {
  if (!hasil) return '';
  return [
    '💡 *Estimasi Tagihan Listrik*',
    '',
    `◉ Pemakaian : ${angka(hasil.kwh)} kWh`,
    `◉ Tarif : Rp ${rp(hasil.tarif, 2)}/kWh`,
    `◉ Biaya kWh : Rp ${rp(hasil.biayaKwh)}`,
    `◉ Admin : Rp ${rp(hasil.admin)}`,
    `◉ PPJ 3% : Rp ${rp(hasil.ppj)}`,
    `◉ Total : Rp ${rp(hasil.total)}`,
    '',
    '_Estimasi edukasi. Tarif, PPJ, dan admin menyesuaikan daya/golongan; cek tagihan resmi._',
  ].join('\n');
}

/**
 * @param {ReturnType<typeof airHitung>|null} hasil
 * @returns {string}
 */
export function formatAir(hasil) {
  if (!hasil) return '';
  return [
    '🚰 *Estimasi Tagihan Air*',
    '',
    `◉ Golongan : ${hasil.label}`,
    `◉ Pemakaian : ${angka(hasil.m3)} m3`,
    '',
    '*Rincian blok:*',
    ...hasil.rincianBlok.map(
      (b) => `◉ ${b.rentang} m3 : ${angka(b.m3)} × Rp ${rp(b.tarifPerM3)} = Rp ${rp(b.subtotal)}`,
    ),
    `◉ Biaya air : Rp ${rp(hasil.biayaAir)}`,
    `◉ Admin : Rp ${rp(hasil.admin)}`,
    `◉ Total : Rp ${rp(hasil.total)}`,
    '',
    '_Tarif air tiap PDAM berbeda-beda; angka ini contoh skema blok umum._',
  ].join('\n');
}

/**
 * @param {ReturnType<typeof bbmKonversi>|null} hasil
 * @returns {string}
 */
export function formatBbm(hasil) {
  if (!hasil) return '';
  return [
    '⛽ *Konversi Konsumsi BBM*',
    '',
    `◉ Jarak : ${angka(hasil.jarakKm)} km`,
    `◉ BBM terpakai : ${angka(hasil.liter)} liter`,
    `◉ Konsumsi : ${angka(hasil.kmLiter)} km/liter`,
    `◉ Total biaya : Rp ${rp(hasil.biayaTotal)}`,
    `◉ Biaya per km : Rp ${rp(hasil.biayaPerKm)}`,
    '',
    '_Konsumsi riil berbeda-beda tergantung jalan, beban, dan gaya berkendara._',
  ].join('\n');
}

/**
 * @param {ReturnType<typeof bandingkanKonsumsi>|null} hasil
 * @returns {string}
 */
export function formatBandingKonsumsi(hasil) {
  if (!hasil) return '';
  const baris = [
    '⚖️ *Banding Konsumsi BBM*',
    '',
    `◉ Jarak pembanding : ${angka(hasil.jarakKm)} km @ Rp ${rp(hasil.hargaLiter)}/liter`,
    `◉ Kendaraan A : ${angka(hasil.kmLiterA)} km/liter → ${angka(hasil.literA)} liter = Rp ${rp(hasil.biayaA)}`,
    `◉ Kendaraan B : ${angka(hasil.kmLiterB)} km/liter → ${angka(hasil.literB)} liter = Rp ${rp(hasil.biayaB)}`,
  ];
  if (hasil.pemenang === 'sama') baris.push('◉ Hasil : sama irit');
  else {
    baris.push(
      `◉ Paling irit : Kendaraan ${hasil.pemenang === 'a' ? 'A' : 'B'}`,
      `◉ Hemat : Rp ${rp(hasil.hematRupiah)} (${angka(hasil.hematPersen)}%)`,
    );
  }
  baris.push('', '_Perbandingan edukasi; konsumsi riil berbeda-beda per kondisi jalan._');
  return baris.join('\n');
}
