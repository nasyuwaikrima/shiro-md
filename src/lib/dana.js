// Kalkulator keuangan pribadi lokal (tanpa jaringan, tanpa DB): renovasi rumah,
// anggaran bulanan, dana darurat, asuransi jiwa, denda pajak kendaraan, bunga
// kartu kredit, biaya pernikahan & mahar, dana pensiun, dan biaya jual-beli
// rumah. Semua fungsi murni; tarif adalah estimasi edukasi generik karena tiap
// daerah/lembaga berbeda-beda.

const DISCLAIMER = 'Estimasi edukasi, tarif berbeda per daerah/lembaga.';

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

/** Terima "1.000.000", "1,5", atau "65.5" dari chat. */
export function parseAngka(raw) {
  const s = String(raw ?? '').replace(/rp/gi, '').replace(/\s+/g, '').trim();
  if (!s) return NaN;
  if (s.includes(',')) {
    return Number(s.replace(/\./g, '').replace(',', '.'));
  }
  if (/^\d{1,3}(\.\d{3})+$/.test(s)) return Number(s.replace(/\./g, ''));
  return Number(s);
}

// ── #224 Estimasi biaya renovasi ────────────────────────────────────────────

/** Bank tarif renovasi per m2 (estimasi pasar umum). */
export const RENOVASI_TARIF = {
  ringan: { label: 'Ringan (cat, plafon, perbaikan kecil)', tarif: 750_000 },
  sedang: { label: 'Sedang (keramik, kamar mandi, dapur)', tarif: 2_500_000 },
  berat: { label: 'Berat (fondasi, atap, tata bangun)', tarif: 5_500_000 },
};

/**
 * Estimasi biaya renovasi rumah per m2 berdasar tingkat pekerjaan, dibagi
 * material 55% dan jasa tukang 45%, plus item tambahan opsional.
 * @param {{ luasM2?: number, tingkat?: string, item?: Array<{ nama: string, biaya: number }> }} p
 * @returns {{ luasM2: number, tingkat: string, labelTingkat: string, tarifPerM2: number, biayaRenovasi: number, material: number, jasa: number, item: Array<{ nama: string, biaya: number }>, totalItem: number, total: number }}
 */
export function renovasiHitung({ luasM2, tingkat, item } = {}) {
  const luas = cekRentang(luasM2, 'Luas renovasi', 6, 5_000);
  const kunci = String(tingkat ?? '').trim().toLowerCase();
  const info = RENOVASI_TARIF[kunci];
  if (!info) {
    throw new Error(`Tingkat renovasi "${tingkat}" tidak dikenal. Pilihan: ${Object.keys(RENOVASI_TARIF).join(', ')}.`);
  }
  const biayaRenovasi = Math.round(luas * info.tarif);
  const material = Math.round(biayaRenovasi * 0.55);
  const jasa = biayaRenovasi - material;
  const daftar = (Array.isArray(item) ? item : []).map((it, i) => {
    const nama = String(it?.nama ?? '').trim();
    if (!nama) throw new Error(`Item tambahan ke-${i + 1} butuh nama.`);
    const biaya = cekRentang(it?.biaya, `Biaya item "${nama}"`, 1_000, 10_000_000_000);
    return { nama, biaya };
  });
  const totalItem = daftar.reduce((a, b) => a + b.biaya, 0);
  return {
    luasM2: luas,
    tingkat: kunci,
    labelTingkat: info.label,
    tarifPerM2: info.tarif,
    biayaRenovasi,
    material,
    jasa,
    item: daftar,
    totalItem,
    total: biayaRenovasi + totalItem,
  };
}

// ── #225 Rencana anggaran bulanan ───────────────────────────────────────────

export const BUDGET_DEFAULT = { kebutuhan: 50, tabungan: 30, hiburan: 20 };

/**
 * Bagi penghasilan bulanan dengan skema 50/30/20 (kebutuhan/tabungan/hiburan)
 * atau persen kustom; total persen maksimal 100.
 * @param {{ penghasilan?: number, kebutuhanPersen?: number, tabunganPersen?: number, hiburanPersen?: number }} p
 * @returns {{ penghasilan: number, persen: { kebutuhan: number, tabungan: number, hiburan: number }, kebutuhan: number, tabungan: number, hiburan: number, sisaPersen: number, sisa: number, saran: string[] }}
 */
export function budgeting({ penghasilan, kebutuhanPersen, tabunganPersen, hiburanPersen } = {}) {
  const gaji = cekRentang(penghasilan, 'Penghasilan', 100_000, 5_000_000_000);
  const persen = {
    kebutuhan: kebutuhanPersen == null ? BUDGET_DEFAULT.kebutuhan : Number(kebutuhanPersen),
    tabungan: tabunganPersen == null ? BUDGET_DEFAULT.tabungan : Number(tabunganPersen),
    hiburan: hiburanPersen == null ? BUDGET_DEFAULT.hiburan : Number(hiburanPersen),
  };
  for (const [kunci, v] of Object.entries(persen)) {
    if (!Number.isFinite(v) || v < 0 || v > 100) {
      throw new Error(`Persen ${kunci} harus 0-100.`);
    }
  }
  const totalPersen = persen.kebutuhan + persen.tabungan + persen.hiburan;
  if (totalPersen > 100) {
    throw new Error(`Total persen ${angka(totalPersen)}% melebihi 100%. Kurangi alokasi agar total maksimal 100%.`);
  }
  if (totalPersen === 0) throw new Error('Total persen tidak boleh 0.');
  const kebutuhan = Math.round((gaji * persen.kebutuhan) / 100);
  const tabungan = Math.round((gaji * persen.tabungan) / 100);
  const hiburan = Math.round((gaji * persen.hiburan) / 100);
  const sisaPersen = 100 - totalPersen;
  const sisa = gaji - kebutuhan - tabungan - hiburan;
  const saran = [];
  if (persen.tabungan < 20) saran.push('Tabungan di bawah 20% — naikkan bertahap supaya dana darurat & pensiun jalan.');
  if (persen.kebutuhan > 50) saran.push('Kebutuhan di atas 50% — cek langganan dan cicilan yang masih bisa dipangkas.');
  if (persen.hiburan > 30) saran.push('Hiburan di atas 30% — geser sebagian ke tabungan.');
  if (sisaPersen > 0) saran.push(`Sisa ${angka(sisaPersen)}% alokasikan ke dana darurat atau investasi.`);
  if (saran.length === 0) saran.push('Alokasi sudah seimbang; jaga konsistensi tiap bulan.');
  return { penghasilan: gaji, persen, kebutuhan, tabungan, hiburan, sisaPersen, sisa, saran };
}

/**
 * Cek proporsi kebutuhan nyata terhadap penghasilan.
 * @param {{ penghasilan?: number, kebutuhanNyata?: number }} p
 * @returns {{ penghasilan: number, kebutuhanNyata: number, rasioPersen: number, sisa: number, status: 'aman'|'waspada'|'boros' }}
 */
export function budgetCek({ penghasilan, kebutuhanNyata } = {}) {
  const gaji = cekRentang(penghasilan, 'Penghasilan', 100_000, 5_000_000_000);
  const nyata = cekRentang(kebutuhanNyata, 'Pengeluaran kebutuhan', 0, 5_000_000_000);
  const rasio = (nyata / gaji) * 100;
  /** @type {'aman'|'waspada'|'boros'} */
  const status = rasio <= 50 ? 'aman' : rasio <= 80 ? 'waspada' : 'boros';
  return {
    penghasilan: gaji,
    kebutuhanNyata: nyata,
    rasioPersen: Math.round(rasio * 10) / 10,
    sisa: gaji - nyata,
    status,
  };
}

// ── #226 Dana darurat ───────────────────────────────────────────────────────

/** Lama bantalan ideal (bulan pengeluaran) per status kerja. */
export const DANA_DARURAT_BULAN = { karyawan: 6, freelance: 9, usaha: 12 };

/**
 * Target dana darurat = pengeluaran bulanan × 6/9/12 bulan sesuai status kerja.
 * @param {{ pengeluaranBulanan?: number, statusKerja?: string, sudahTerkumpul?: number }} p
 * @returns {{ pengeluaranBulanan: number, statusKerja: string, bulanIdeal: number, target: number, sudahTerkumpul: number, sisa: number, bulanKejar: number, status: 'aman'|'setengah'|'belum' }}
 */
export function danaDarurat({ pengeluaranBulanan, statusKerja, sudahTerkumpul = 0 } = {}) {
  const pengeluaran = cekRentang(pengeluaranBulanan, 'Pengeluaran bulanan', 100_000, 1_000_000_000);
  const kunci = String(statusKerja ?? '').trim().toLowerCase();
  if (!(kunci in DANA_DARURAT_BULAN)) {
    throw new Error(`Status kerja "${statusKerja}" tidak dikenal. Pilihan: ${Object.keys(DANA_DARURAT_BULAN).join(', ')}.`);
  }
  const bulanIdeal = DANA_DARURAT_BULAN[kunci];
  const terkumpul = cekRentang(sudahTerkumpul, 'Dana terkumpul', 0, 100_000_000_000);
  const target = pengeluaran * bulanIdeal;
  const sisa = Math.max(0, target - terkumpul);
  /** @type {'aman'|'setengah'|'belum'} */
  const status = terkumpul >= target ? 'aman' : terkumpul >= target / 2 ? 'setengah' : 'belum';
  return {
    pengeluaranBulanan: pengeluaran,
    statusKerja: kunci,
    bulanIdeal,
    target,
    sudahTerkumpul: terkumpul,
    sisa,
    bulanKejar: Math.ceil(sisa / pengeluaran),
    status,
  };
}

// ── #227 Asuransi jiwa ──────────────────────────────────────────────────────

/** Rate premi per tahun (persen dari uang pertanggungan) naik per kelompok umur. */
export const PREMI_RATE_UMUR = [
  { maks: 25, rate: 0.5 },
  { maks: 35, rate: 0.7 },
  { maks: 45, rate: 1.0 },
  { maks: 55, rate: 1.3 },
  { maks: Infinity, rate: 1.5 },
];

/**
 * Rekomendasi uang pertanggungan asuransi jiwa: 10× penghasilan tahunan +
 * utang − dana likuid; premi estimasi 0,5-1,5% per tahun sesuai umur.
 * @param {{ penghasilanTahunan?: number, tanggungan?: number, utang?: number, dana?: number, umur?: number }} p
 * @returns {{ penghasilanTahunan: number, tanggungan: number, utang: number, dana: number, umur: number, rekomendasi: number, premiRate: number, premiEstimasi: number, saran: string[] }}
 */
export function asuransiJiwa({ penghasilanTahunan, tanggungan = 0, utang = 0, dana = 0, umur = 30 } = {}) {
  const gaji = cekRentang(penghasilanTahunan, 'Penghasilan tahunan', 1_000_000, 10_000_000_000);
  const tang = cekRentang(tanggungan, 'Jumlah tanggungan', 0, 15, { bulat: true });
  const hutang = cekRentang(utang, 'Utang', 0, 10_000_000_000);
  const danaLikuid = cekRentang(dana, 'Dana likuid', 0, 10_000_000_000);
  const usia = cekRentang(umur, 'Umur', 17, 70, { bulat: true });
  const rekomendasi = Math.max(0, Math.round(gaji * 10 + hutang - danaLikuid));
  let rate = PREMI_RATE_UMUR[PREMI_RATE_UMUR.length - 1].rate;
  for (const tingkat of PREMI_RATE_UMUR) {
    if (usia <= tingkat.maks) {
      rate = tingkat.rate;
      break;
    }
  }
  const premiEstimasi = Math.round((rekomendasi * rate) / 100);
  const saran = [];
  if (tang > 0) saran.push(`Ada ${tang} tanggungan — pastikan pertanggungan menutup biaya hidup & pendidikan mereka.`);
  if (hutang > 0) saran.push('Utang ikut dihitung supaya keluarga tidak mewarisi sisa cicilan.');
  if (danaLikuid > 0) saran.push('Tabungan/aset likuid sudah mengurangi kebutuhan pertanggungan.');
  saran.push('Pilih asuransi jiwa berjangka (term life) — premi jauh lebih murah daripada jiwa seumur hidup.');
  return {
    penghasilanTahunan: gaji,
    tanggungan: tang,
    utang: hutang,
    dana: danaLikuid,
    umur: usia,
    rekomendasi,
    premiRate: rate,
    premiEstimasi,
    saran,
  };
}

// ── #228 Denda pajak kendaraan terlambat ────────────────────────────────────

/**
 * Denda pajak kendaraan 2% per bulan penuh keterlambatan, maksimal 25% pokok,
 * lengkap dengan breakdown per bulan.
 * @param {{ pokokPajak?: number, hariTelat?: number }} p
 * @returns {{ pokokPajak: number, hariTelat: number, bulanTelat: number, dendaPerBulan: number, denda: number, cap: number, total: number, rincian: Array<{ bulan: number, denda: number, total: number }> }}
 */
export function dendaPajak({ pokokPajak, hariTelat } = {}) {
  const pokok = cekRentang(pokokPajak, 'Pokok pajak', 100_000, 500_000_000);
  const hari = cekRentang(hariTelat, 'Hari keterlambatan', 0, 3_650, { bulat: true });
  const bulanTelat = Math.ceil(hari / 30);
  const cap = Math.round(pokok * 0.25);
  const dendaPerBulan = Math.round(pokok * 0.02);
  const rincian = [];
  let denda = 0;
  for (let b = 1; b <= bulanTelat; b++) {
    let bulanIni = dendaPerBulan;
    if (denda + bulanIni > cap) bulanIni = cap - denda;
    if (bulanIni <= 0) break;
    denda += bulanIni;
    rincian.push({ bulan: b, denda: bulanIni, total: denda });
  }
  return {
    pokokPajak: pokok,
    hariTelat: hari,
    bulanTelat,
    dendaPerBulan,
    denda,
    cap,
    total: pokok + denda,
    rincian,
  };
}

// ── #229 Bunga kartu kredit ─────────────────────────────────────────────────

export const KARTU_DENDA_CAP = 300_000;
export const KARTU_MIN_ABS = 50_000;

/**
 * Estimasi bunga kartu kredit bulanan, denda telat 1% (ber-cap), minimum bayar,
 * dan simulasi sisa tagihan bila hanya bayar minimum selama 3 bulan.
 * @param {{ tagihan?: number, bungaPersen?: number, hariTelat?: number, minPersen?: number }} p
 * @returns {{ tagihan: number, bungaPersen: number, hariTelat: number, minPersen: number, bungaBulanan: number, dendaTelat: number, minBayar: number, totalBayarMin: number, simulasi: Array<{ bulan: number, sisaAwal: number, bunga: number, bayar: number, sisaAkhir: number }>, sisa3Bulan: number }}
 */
export function kreditKartu({ tagihan, bungaPersen = 2.5, hariTelat = 0, minPersen = 10 } = {}) {
  const tagih = cekRentang(tagihan, 'Tagihan kartu kredit', 10_000, 100_000_000);
  const bunga = cekRentang(bungaPersen, 'Bunga bulanan', 0.5, 5);
  const hari = cekRentang(hariTelat, 'Hari keterlambatan', 0, 3_650, { bulat: true });
  const minP = cekRentang(minPersen, 'Persen minimum bayar', 1, 100);
  const bungaBulanan = Math.round((tagih * bunga) / 100);
  const dendaTelat = hari > 0 ? Math.min(Math.round(tagih * 0.01), KARTU_DENDA_CAP) : 0;
  const minBayar = Math.max(Math.round((tagih * minP) / 100), Math.min(KARTU_MIN_ABS, tagih));
  const totalBayarMin = minBayar + bungaBulanan + dendaTelat;
  const simulasi = [];
  let sisa = tagih;
  for (let i = 1; i <= 3; i++) {
    const sisaAwal = sisa;
    const bungaBulan = Math.round((sisaAwal * bunga) / 100);
    const bayar = Math.min(
      sisaAwal + bungaBulan,
      Math.max(Math.round((sisaAwal * minP) / 100), Math.min(KARTU_MIN_ABS, sisaAwal)),
    );
    sisa = sisaAwal + bungaBulan - bayar;
    simulasi.push({ bulan: i, sisaAwal, bunga: bungaBulan, bayar, sisaAkhir: sisa });
  }
  return {
    tagihan: tagih,
    bungaPersen: bunga,
    hariTelat: hari,
    minPersen: minP,
    bungaBulanan,
    dendaTelat,
    minBayar,
    totalBayarMin,
    simulasi,
    sisa3Bulan: sisa,
  };
}

// ── #231 Biaya pernikahan & mahar ───────────────────────────────────────────

export const PAKET_NIKAH = {
  hemat: {
    label: 'Hemat',
    total: 15_000_000,
    saranMahar: 5_000_000,
    rincian: [
      { nama: 'Sewa tempat akad', biaya: 3_000_000 },
      { nama: 'Rias & baju pengantin', biaya: 3_000_000 },
      { nama: 'Katering 100 porsi', biaya: 5_000_000 },
      { nama: 'Dekorasi & bunga sederhana', biaya: 2_000_000 },
      { nama: 'Dokumentasi foto', biaya: 1_500_000 },
      { nama: 'Undangan & perlengkapan', biaya: 500_000 },
    ],
  },
  standar: {
    label: 'Standar',
    total: 50_000_000,
    saranMahar: 15_000_000,
    rincian: [
      { nama: 'Sewa gedung', biaya: 12_000_000 },
      { nama: 'Rias & baju pengantin', biaya: 8_000_000 },
      { nama: 'Katering 400 porsi', biaya: 16_000_000 },
      { nama: 'Dekorasi & bunga', biaya: 6_000_000 },
      { nama: 'Dokumentasi foto & video', biaya: 5_000_000 },
      { nama: 'Undangan & hampers', biaya: 3_000_000 },
    ],
  },
  mewah: {
    label: 'Mewah',
    total: 150_000_000,
    saranMahar: 50_000_000,
    rincian: [
      { nama: 'Sewa ballroom/gedung premium', biaya: 45_000_000 },
      { nama: 'Rias & gaun pengantin', biaya: 25_000_000 },
      { nama: 'Katering 1.000 porsi', biaya: 45_000_000 },
      { nama: 'Wedding organizer & dekorasi', biaya: 20_000_000 },
      { nama: 'Dokumentasi sinematik', biaya: 10_000_000 },
      { nama: 'Undangan premium & souvenir', biaya: 5_000_000 },
    ],
  },
};

/** Faktor skala paket menurut konsep acara. */
export const KONSEP_NIKAH = { 'akad-wedding': 1, akad: 0.4 };

/** Biaya cetak undangan per lembar bila dihitung terpisah. */
export const BIAYA_UNDANGAN_LEMBAR = 5_000;

/**
 * Estimasi biaya pernikahan dari paket (hemat/standar/mewah) plus undangan dan
 * mahar; mahar boleh diisi langsung atau pakai saran per kategori.
 * @param {{ paket?: string, undangan?: number, mahar?: number, konsep?: string }} p
 * @returns {{ paket: string, label: string, konsep: string, rincian: Array<{ nama: string, biaya: number }>, biayaPaket: number, undangan: number, biayaUndangan: number, total: number, mahar: number, maharSaran: number, totalDenganMahar: number }}
 */
export function nikahHitung({ paket, undangan = 0, mahar, konsep = 'akad-wedding' } = {}) {
  const kunci = String(paket ?? '').trim().toLowerCase();
  const info = PAKET_NIKAH[kunci];
  if (!info) {
    throw new Error(`Paket nikah "${paket}" tidak dikenal. Pilihan: ${Object.keys(PAKET_NIKAH).join(', ')}.`);
  }
  const k = String(konsep ?? '').trim().toLowerCase();
  const faktor = KONSEP_NIKAH[k];
  if (faktor == null) {
    throw new Error(`Konsep nikah "${konsep}" tidak dikenal. Pilihan: ${Object.keys(KONSEP_NIKAH).join(', ')}.`);
  }
  const jumlahUndangan = cekRentang(undangan, 'Jumlah undangan', 0, 5_000, { bulat: true });
  const biayaUndangan = jumlahUndangan * BIAYA_UNDANGAN_LEMBAR;
  const rincian = info.rincian.map((r) => ({ nama: r.nama, biaya: Math.round(r.biaya * faktor) }));
  const biayaPaket = rincian.reduce((a, r) => a + r.biaya, 0);
  const maharSaran = info.saranMahar;
  const maharDipakai = mahar == null ? maharSaran : cekRentang(mahar, 'Mahar', 0, 1_000_000_000);
  const total = biayaPaket + biayaUndangan;
  return {
    paket: kunci,
    label: info.label,
    konsep: k,
    rincian,
    biayaPaket,
    undangan: jumlahUndangan,
    biayaUndangan,
    total,
    mahar: maharDipakai,
    maharSaran,
    totalDenganMahar: total + maharDipakai,
  };
}

// ── #232 Simulasi pensiun ───────────────────────────────────────────────────

export const PENSIUN_TAHUN_MASA = 20;

/**
 * Simulasi dana pensiun: kebutuhan 20 tahun masa pensiun dengan faktor inflasi
 * dari sekarang, lalu setoran bulanan (annuity) untuk menutup gap.
 * @param {{ umurSekarang?: number, umurPensiun?: number, pengeluaranBulanan?: number, inflasiPersen?: number, returnPersen?: number, sudahTerkumpul?: number }} p
 * @returns {{ umurSekarang: number, umurPensiun: number, tahunMenuju: number, pengeluaranBulanan: number, inflasiPersen: number, returnPersen: number, sudahTerkumpul: number, danaButuh: number, faktorInflasi: number, danaButuhNominal: number, tabunganBulananButuh: number, status: 'siap'|'realistis'|'berat' }}
 */
export function pensiunHitung({
  umurSekarang, umurPensiun, pengeluaranBulanan, inflasiPersen = 4, returnPersen = 6, sudahTerkumpul = 0,
} = {}) {
  const umur = cekRentang(umurSekarang, 'Umur sekarang', 18, 60, { bulat: true });
  const pensiun = cekRentang(umurPensiun, 'Umur pensiun', 19, 75, { bulat: true });
  if (pensiun <= umur) {
    throw new Error(`Umur pensiun (${pensiun}) harus lebih tua dari umur sekarang (${umur}).`);
  }
  const bulanan = cekRentang(pengeluaranBulanan, 'Pengeluaran bulanan', 100_000, 500_000_000);
  const inflasi = cekRentang(inflasiPersen, 'Inflasi', 0, 20);
  const imbal = cekRentang(returnPersen, 'Imbal hasil', 0, 30);
  const terkumpul = cekRentang(sudahTerkumpul, 'Dana terkumpul', 0, 100_000_000_000);
  const tahunMenuju = pensiun - umur;
  const danaButuh = bulanan * 12 * PENSIUN_TAHUN_MASA;
  const faktorInflasi = Math.pow(1 + inflasi / 100, tahunMenuju);
  const danaButuhNominal = Math.round(danaButuh * faktorInflasi);
  const rBulan = Math.pow(1 + imbal / 100, 1 / 12) - 1;
  const nBulan = tahunMenuju * 12;
  const proyeksi = terkumpul * Math.pow(1 + rBulan, nBulan);
  const gap = Math.max(0, danaButuhNominal - proyeksi);
  const tabunganBulananButuh = gap <= 0
    ? 0
    : rBulan === 0
      ? Math.round(gap / nBulan)
      : Math.round((gap * rBulan) / (Math.pow(1 + rBulan, nBulan) - 1));
  /** @type {'siap'|'realistis'|'berat'} */
  const status = gap <= 0 ? 'siap' : tabunganBulananButuh <= bulanan * 0.3 ? 'realistis' : 'berat';
  return {
    umurSekarang: umur,
    umurPensiun: pensiun,
    tahunMenuju,
    pengeluaranBulanan: bulanan,
    inflasiPersen: inflasi,
    returnPersen: imbal,
    sudahTerkumpul: terkumpul,
    danaButuh,
    faktorInflasi: Math.round(faktorInflasi * 100) / 100,
    danaButuhNominal,
    tabunganBulananButuh,
    status,
  };
}

// ── #263 Biaya jual-beli rumah ──────────────────────────────────────────────

/**
 * Estimasi biaya transaksi rumah. Beli: BPHTB 5% + notaris 1% + pengurangan
 * sertifikat 1% + lain-lain 0,5%. Jual: PPh final 2,5% + biaya jual 0,5%.
 * @param {{ harga?: number, jualBeli?: string, tahunPunya?: number }} p
 * @returns {{ harga: number, jualBeli: string, tahunPunya: number|null, rincian: Array<{ nama: string, persen: number, biaya: number }>, totalBiaya: number, total: number|null, diterima: number|null, saran: string[] }}
 */
export function rumahBiaya({ harga, jualBeli = 'beli', tahunPunya } = {}) {
  const h = cekRentang(harga, 'Harga rumah', 50_000_000, 50_000_000_000);
  const arah = String(jualBeli ?? '').trim().toLowerCase();
  if (arah !== 'beli' && arah !== 'jual') {
    throw new Error(`Jual beli "${jualBeli}" tidak dikenal. Pilihan: beli, jual.`);
  }
  const punya = tahunPunya == null ? null : cekRentang(tahunPunya, 'Lama kepemilikan', 0, 70, { bulat: true });
  const komponen = arah === 'beli'
    ? [
        { nama: 'BPHTB 5%', persen: 5 },
        { nama: 'Notaris/PPAT 1%', persen: 1 },
        { nama: 'Pengurangan sertifikat 1%', persen: 1 },
        { nama: 'Cek, BPN & lain-lain 0,5%', persen: 0.5 },
      ]
    : [
        { nama: 'PPh final 2,5%', persen: 2.5 },
        { nama: 'Biaya agensi & iklan 0,5%', persen: 0.5 },
      ];
  const rincian = komponen.map((k) => ({ nama: k.nama, persen: k.persen, biaya: Math.round((h * k.persen) / 100) }));
  const totalBiaya = rincian.reduce((a, r) => a + r.biaya, 0);
  const saran = ['Cek NPOPTKP daerahmu — BPHTB bisa lebih ringan untuk rumah pertama atau waris.'];
  if (arah === 'jual') {
    saran.push('PPh final dihitung dari nilai transaksi bruto, bukan dari keuntungan.');
    if (punya != null && punya < 5) {
      saran.push('Rumah subsidi (FLPP) yang dijual di bawah 5 tahun kena penalti sesuai aturan pemerintah.');
    }
  }
  return {
    harga: h,
    jualBeli: arah,
    tahunPunya: punya,
    rincian,
    totalBiaya,
    total: arah === 'beli' ? h + totalBiaya : null,
    diterima: arah === 'jual' ? h - totalBiaya : null,
    saran,
  };
}

// ── Format hasil ke pesan chat ──────────────────────────────────────────────

/**
 * @param {ReturnType<typeof renovasiHitung>|null} hasil
 * @returns {string}
 */
export function formatRenovasi(hasil) {
  if (!hasil) return '';
  const baris = [
    '🏠 *Estimasi Biaya Renovasi*',
    '',
    `◉ Luas : ${angka(hasil.luasM2)} m2 — ${hasil.labelTingkat}`,
    `◉ Tarif : Rp ${rp(hasil.tarifPerM2)}/m2`,
    `◉ Biaya renovasi : Rp ${rp(hasil.biayaRenovasi)}`,
    `◉ Material (55%) : Rp ${rp(hasil.material)}`,
    `◉ Jasa tukang (45%) : Rp ${rp(hasil.jasa)}`,
  ];
  for (const it of hasil.item) baris.push(`◉ Item ${it.nama} : Rp ${rp(it.biaya)}`);
  if (hasil.totalItem > 0) baris.push(`◉ Subtotal item tambahan : Rp ${rp(hasil.totalItem)}`);
  baris.push(`◉ Total perkiraan : Rp ${rp(hasil.total)}`, '', `_${DISCLAIMER}_`);
  return baris.join('\n');
}

/**
 * @param {ReturnType<typeof budgeting>|null} hasil
 * @returns {string}
 */
export function formatBudgeting(hasil) {
  if (!hasil) return '';
  return [
    '🧾 *Rencana Anggaran Bulanan*',
    '',
    `◉ Penghasilan : Rp ${rp(hasil.penghasilan)}`,
    `◉ Kebutuhan ${angka(hasil.persen.kebutuhan)}% : Rp ${rp(hasil.kebutuhan)}`,
    `◉ Tabungan ${angka(hasil.persen.tabungan)}% : Rp ${rp(hasil.tabungan)}`,
    `◉ Hiburan ${angka(hasil.persen.hiburan)}% : Rp ${rp(hasil.hiburan)}`,
    `◉ Sisa alokasi : ${angka(hasil.sisaPersen)}% (Rp ${rp(hasil.sisa)})`,
    '',
    '*Saran:*',
    ...hasil.saran.map((s) => `◉ ${s}`),
    '',
    `_${DISCLAIMER}_`,
  ].join('\n');
}

const LABEL_BUDGET_CEK = {
  aman: 'Aman — kebutuhan ≤ 50% penghasilan',
  waspada: 'Waspada — kebutuhan 51-80% penghasilan',
  boros: 'Boros — kebutuhan > 80% penghasilan',
};

/**
 * @param {ReturnType<typeof budgetCek>|null} hasil
 * @returns {string}
 */
export function formatBudgetCek(hasil) {
  if (!hasil) return '';
  const sisa = hasil.sisa < 0 ? `-Rp ${rp(Math.abs(hasil.sisa))}` : `Rp ${rp(hasil.sisa)}`;
  return [
    '🧾 *Cek Anggaran Kebutuhan*',
    '',
    `◉ Penghasilan : Rp ${rp(hasil.penghasilan)}`,
    `◉ Kebutuhan nyata : Rp ${rp(hasil.kebutuhanNyata)} (${angka(hasil.rasioPersen)}%)`,
    `◉ Sisa : ${sisa}`,
    `◉ Status : ${LABEL_BUDGET_CEK[hasil.status]}`,
    '',
    `_${DISCLAIMER}_`,
  ].join('\n');
}

const LABEL_DANA_DARURAT = {
  aman: 'Aman — target tercapai, jaga tetap terisi',
  setengah: 'Setengah jalan — lanjutkan setor rutin',
  belum: 'Belum terkumpul — mulai sisihkan tiap gajian',
};

/**
 * @param {ReturnType<typeof danaDarurat>|null} hasil
 * @returns {string}
 */
export function formatDanaDarurat(hasil) {
  if (!hasil) return '';
  return [
    '🛟 *Dana Darurat*',
    '',
    `◉ Pengeluaran bulanan : Rp ${rp(hasil.pengeluaranBulanan)}`,
    `◉ Status kerja : ${hasil.statusKerja} (ideal ${hasil.bulanIdeal} bulan pengeluaran)`,
    `◉ Target : Rp ${rp(hasil.target)}`,
    `◉ Sudah terkumpul : Rp ${rp(hasil.sudahTerkumpul)}`,
    `◉ Sisa : Rp ${rp(hasil.sisa)}`,
    `◉ Kejaran : ± ${angka(hasil.bulanKejar)} bulan lagi bila sisihkan 1 bulan pengeluaran`,
    `◉ Status : ${LABEL_DANA_DARURAT[hasil.status]}`,
    '',
    `_${DISCLAIMER}_`,
  ].join('\n');
}

/**
 * @param {ReturnType<typeof asuransiJiwa>|null} hasil
 * @returns {string}
 */
export function formatAsuransiJiwa(hasil) {
  if (!hasil) return '';
  return [
    '🛡️ *Estimasi Asuransi Jiwa*',
    '',
    `◉ Penghasilan tahunan : Rp ${rp(hasil.penghasilanTahunan)}`,
    `◉ Tanggungan : ${hasil.tanggungan} orang`,
    `◉ Utang : Rp ${rp(hasil.utang)}`,
    `◉ Dana likuid : Rp ${rp(hasil.dana)}`,
    `◉ Rekomendasi pertanggungan (10× penghasilan + utang − dana) : Rp ${rp(hasil.rekomendasi)}`,
    `◉ Premi per tahun (umur ${hasil.umur}, rate ${angka(hasil.premiRate, 1)}%) : Rp ${rp(hasil.premiEstimasi)}`,
    '',
    '*Saran:*',
    ...hasil.saran.map((s) => `◉ ${s}`),
    '',
    `_${DISCLAIMER}_`,
  ].join('\n');
}

/**
 * @param {ReturnType<typeof dendaPajak>|null} hasil
 * @returns {string}
 */
export function formatDendaPajak(hasil) {
  if (!hasil) return '';
  const baris = [
    '🚗 *Denda Pajak Kendaraan Terlambat*',
    '',
    `◉ Pokok pajak : Rp ${rp(hasil.pokokPajak)}`,
    `◉ Telat : ${angka(hasil.hariTelat)} hari (${hasil.bulanTelat} bulan penuh)`,
    `◉ Denda per bulan (2%) : Rp ${rp(hasil.dendaPerBulan)}`,
  ];
  const batasTampil = 6;
  for (const r of hasil.rincian.slice(0, batasTampil)) {
    baris.push(`◉ Bulan ke-${r.bulan} : + Rp ${rp(r.denda)} (total denda Rp ${rp(r.total)})`);
  }
  if (hasil.rincian.length > batasTampil) {
    baris.push(`◉ … total ${angka(hasil.rincian.length)} bulan telat, denda berhenti di cap 25%`);
  }
  baris.push(
    `◉ Total denda : Rp ${rp(hasil.denda)} (cap 25% = Rp ${rp(hasil.cap)})`,
    `◉ Total bayar : Rp ${rp(hasil.total)}`,
    '',
    '_Denda 2% per bulan penuh, maksimal 25% pokok. Estimasi edukasi, tarif berbeda per daerah/lembaga; cek e-Samsat._',
  );
  return baris.join('\n');
}

/**
 * @param {ReturnType<typeof kreditKartu>|null} hasil
 * @returns {string}
 */
export function formatKreditKartu(hasil) {
  if (!hasil) return '';
  const baris = [
    '💳 *Bunga Kartu Kredit*',
    '',
    `◉ Tagihan : Rp ${rp(hasil.tagihan)}`,
    `◉ Bunga bulanan (${angka(hasil.bungaPersen, 1)}%) : Rp ${rp(hasil.bungaBulanan)}`,
  ];
  if (hasil.dendaTelat > 0) baris.push(`◉ Denda telat (${angka(hasil.hariTelat)} hari) : Rp ${rp(hasil.dendaTelat)}`);
  baris.push(
    `◉ Minimum bayar (${angka(hasil.minPersen)}%) : Rp ${rp(hasil.minBayar)}`,
    `◉ Total bila bayar minimum bulan ini : Rp ${rp(hasil.totalBayarMin)}`,
    '',
    '*Simulasi bayar minimum 3 bulan:*',
    ...hasil.simulasi.map((s) =>
      `◉ Bulan ${s.bulan} : sisa Rp ${rp(s.sisaAwal)} + bunga Rp ${rp(s.bunga)} − bayar Rp ${rp(s.bayar)} = Rp ${rp(s.sisaAkhir)}`),
    `◉ Sisa setelah 3 bulan : Rp ${rp(hasil.sisa3Bulan)}`,
    '',
    '_Bunga, denda, dan minimum bayar tiap bank berbeda-beda. Estimasi edukasi, tarif berbeda per daerah/lembaga._',
  );
  return baris.join('\n');
}

/**
 * @param {ReturnType<typeof nikahHitung>|null} hasil
 * @returns {string}
 */
export function formatNikah(hasil) {
  if (!hasil) return '';
  const baris = [
    '💍 *Estimasi Biaya Pernikahan*',
    '',
    `◉ Paket : ${hasil.label} (${hasil.konsep === 'akad' ? 'akad saja' : 'akad + wedding'})`,
    ...hasil.rincian.map((r) => `◉ ${r.nama} : Rp ${rp(r.biaya)}`),
    `◉ Biaya paket : Rp ${rp(hasil.biayaPaket)}`,
  ];
  if (hasil.biayaUndangan > 0) {
    baris.push(`◉ Undangan ${angka(hasil.undangan)} lembar : Rp ${rp(hasil.biayaUndangan)}`);
  }
  const keteranganMahar = hasil.mahar === hasil.maharSaran ? `saran paket ${hasil.paket}` : 'diisi sendiri';
  baris.push(
    `◉ Mahar : Rp ${rp(hasil.mahar)} (${keteranganMahar})`,
    `◉ Total dengan mahar : Rp ${rp(hasil.totalDenganMahar)}`,
    '',
    '_Mahar lebih utama sesuai kemampuan & keberkahan, bukan besarnya. Estimasi edukasi, tarif berbeda per daerah/lembaga._',
  );
  return baris.join('\n');
}

/**
 * @param {ReturnType<typeof pensiunHitung>|null} hasil
 * @returns {string}
 */
export function formatPensiun(hasil) {
  if (!hasil) return '';
  const statusTeks = {
    siap: 'Siap — proyeksi dana sudah menutup kebutuhan',
    realistis: 'Realistis — setoran ± 30% pengeluaran atau lebih ringan',
    berat: 'Berat — setoran di atas 30% pengeluaran, pertimbangkan umur pensiun lebih lambat',
  }[hasil.status];
  return [
    '🌅 *Simulasi Dana Pensiun*',
    '',
    `◉ Umur : ${hasil.umurSekarang} → pensiun ${hasil.umurPensiun} (${hasil.tahunMenuju} tahun lagi)`,
    `◉ Pengeluaran saat ini : Rp ${rp(hasil.pengeluaranBulanan)}/bulan`,
    `◉ Dana butuh (harga hari ini, 20 tahun masa pensiun) : Rp ${rp(hasil.danaButuh)}`,
    `◉ Faktor inflasi (${angka(hasil.inflasiPersen)}%/tahun) : ${angka(hasil.faktorInflasi)}x`,
    `◉ Dana butuh saat pensiun : Rp ${rp(hasil.danaButuhNominal)}`,
    `◉ Dana terkumpul : Rp ${rp(hasil.sudahTerkumpul)}`,
    `◉ Tabungan bulanan dibutuhkan : Rp ${rp(hasil.tabunganBulananButuh)}`,
    `◉ Status : ${statusTeks}`,
    '',
    `_${DISCLAIMER}_`,
  ].join('\n');
}

/**
 * @param {ReturnType<typeof rumahBiaya>|null} hasil
 * @returns {string}
 */
export function formatRumahBiaya(hasil) {
  if (!hasil) return '';
  const baris = [
    `🏡 *Biaya ${hasil.jualBeli === 'beli' ? 'Beli' : 'Jual'} Rumah*`,
    '',
    `◉ Harga : Rp ${rp(hasil.harga)}`,
  ];
  if (hasil.tahunPunya != null) baris.push(`◉ Lama punya : ${hasil.tahunPunya} tahun`);
  baris.push(...hasil.rincian.map((r) => `◉ ${r.nama} : Rp ${rp(r.biaya)}`));
  baris.push(`◉ Total biaya : Rp ${rp(hasil.totalBiaya)}`);
  if (hasil.total != null) baris.push(`◉ Uang yang perlu disiapkan : Rp ${rp(hasil.total)}`);
  if (hasil.diterima != null) baris.push(`◉ Perkiraan diterima : Rp ${rp(hasil.diterima)}`);
  baris.push('', '*Catatan:*', ...hasil.saran.map((s) => `◉ ${s}`), '', `_${DISCLAIMER}_`);
  return baris.join('\n');
}
