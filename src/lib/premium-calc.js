// Kalkulator premium lokal (tanpa jaringan): zakat mal, cicilan anuitas,
// BMI, dan diskon. Semua fungsi murni supaya mudah diuji dan dipakai ulang.

export const ZAKAT_NISAB_DEFAULT = 85_000_000;
export const ZAKAT_RATE = 0.025;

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

function positif(nilai, nama) {
  const n = Number(nilai);
  if (!Number.isFinite(n) || n <= 0) {
    throw new Error(`${nama} harus angka lebih dari 0.`);
  }
  return n;
}

/**
 * Zakat mal 2,5% bila harta mencapai nisab.
 * @param {number} harta
 * @param {{ nisab?: number }} [opts]
 */
export function zakatMal(harta, { nisab = ZAKAT_NISAB_DEFAULT } = {}) {
  const h = Number(harta);
  if (!Number.isFinite(h) || h < 0) {
    throw new Error('Harta harus angka 0 atau lebih.');
  }
  const batas = positif(nisab, 'Nisab');
  const wajib = h >= batas;
  return {
    harta: h,
    nisab: batas,
    wajib,
    zakat: wajib ? Math.round(h * ZAKAT_RATE) : 0,
  };
}

/**
 * Angsuran bulanan metode anuitas.
 * @param {number} pokok
 * @param {number} bungaPersen bunga per tahun dalam persen
 * @param {number} tenorBulan
 */
export function cicilan(pokok, bungaPersen, tenorBulan) {
  const p = positif(pokok, 'Pokok pinjaman');
  const bunga = Number(bungaPersen);
  if (!Number.isFinite(bunga) || bunga < 0) {
    throw new Error('Bunga tahunan harus angka 0 atau lebih.');
  }
  const n = Number(tenorBulan);
  if (!Number.isInteger(n) || n < 1) {
    throw new Error('Tenor harus jumlah bulan bulat, minimal 1.');
  }
  const r = bunga / 100 / 12;
  const perBulan = r === 0
    ? p / n
    : (p * r) / (1 - Math.pow(1 + r, -n));
  const total = perBulan * n;
  return {
    pokok: p,
    bungaPersen: bunga,
    tenorBulan: n,
    perBulan: Math.round(perBulan),
    totalBayar: Math.round(total),
    totalBunga: Math.round(total - p),
  };
}

/** @param {number} beratKg @param {number} tinggiCm */
export function bmi(beratKg, tinggiCm) {
  const kg = positif(beratKg, 'Berat');
  const cm = positif(tinggiCm, 'Tinggi');
  const m = cm / 100;
  const nilai = kg / (m * m);
  const kategori = nilai < 18.5
    ? 'Kurang'
    : nilai < 25
      ? 'Normal'
      : nilai < 30
        ? 'Berlebih'
        : 'Obesitas';
  return { bmi: Math.round(nilai * 10) / 10, kategori };
}

/** @param {number} harga @param {number} persen */
export function diskon(harga, persen) {
  const h = Number(harga);
  const d = Number(persen);
  if (!Number.isFinite(h) || h < 0) {
    throw new Error('Harga harus angka 0 atau lebih.');
  }
  if (!Number.isFinite(d) || d < 0 || d > 100) {
    throw new Error('Diskon harus di antara 0 dan 100 persen.');
  }
  const potongan = Math.round((h * d) / 100);
  return { harga: h, persen: d, potongan, bayar: h - potongan };
}

/**
 * Split bill / patungan dengan pembulatan opsional.
 * @param {number} total @param {number} orang @param {{ pembulatan?: number }} [opts]
 */
export function splitBill(total, orang, { pembulatan = 0 } = {}) {
  const t = Number(total);
  if (!Number.isFinite(t) || t <= 0) {
    throw new Error('Total tagihan harus angka lebih dari 0.');
  }
  const o = Math.round(Number(orang));
  if (!Number.isFinite(o) || o < 1 || o > 500) {
    throw new Error('Jumlah orang harus 1-500.');
  }
  const pemb = Math.round(Number(pembulatan) || 0);
  if (pemb < 0 || pemb > 1_000_000) {
    throw new Error('Pembulatan harus angka 0-1000000.');
  }
  const kotor = t / o;
  const perOrang = pemb > 0 ? Math.ceil(kotor / pemb) * pemb : Math.round(kotor);
  const kumpul = perOrang * o;
  return {
    total: t,
    orang: o,
    pembulatan: pemb,
    perOrang,
    kumpul,
    sisa: kumpul - t,
  };
}

/**
 * Kalkulator HPP & margin UMKM: harga jual dari modal per unit + biaya
 * operasional per unit + margin persen; juga laba per unit.
 * @param {number} modalPerUnit @param {number} biayaPerUnit @param {{ margin?: number }} [opts]
 */
export function hppMargin(modalPerUnit, biayaPerUnit, { margin = 30 } = {}) {
  const m = Number(modalPerUnit);
  const b = Number(biayaPerUnit);
  if (!Number.isFinite(m) || m < 0) throw new Error('Modal per unit harus angka 0 atau lebih.');
  if (!Number.isFinite(b) || b < 0) throw new Error('Biaya per unit harus angka 0 atau lebih.');
  const mg = Number(margin);
  if (!Number.isFinite(mg) || mg < 0 || mg > 500) {
    throw new Error('Margin harus di antara 0 dan 500 persen.');
  }
  const hpp = m + b;
  const hargaJual = Math.ceil((hpp * (100 + mg)) / 100);
  const laba = hargaJual - hpp;
  return { modalPerUnit: m, biayaPerUnit: b, margin: mg, hpp, hargaJual, laba };
}

/**
 * Simulasi investasi bunga majemuk: setoran awal + rutin bulanan.
 * @param {number} setoranAwal @param {number} setoranBulanan
 * @param {number} bungaPersenTahun @param {number} bulan
 */
export function investasiMajemuk(setoranAwal, setoranBulanan, bungaPersenTahun, bulan) {
  const awal = Number(setoranAwal);
  const bulanan = Number(setoranBulanan);
  if (!Number.isFinite(awal) || awal < 0) throw new Error('Setoran awal harus angka 0 atau lebih.');
  if (!Number.isFinite(bulanan) || bulanan < 0) throw new Error('Setoran bulanan harus angka 0 atau lebih.');
  const b = Number(bungaPersenTahun);
  if (!Number.isFinite(b) || b < 0 || b > 100) {
    throw new Error('Bunga tahunan harus 0-100 persen.');
  }
  const n = Math.round(Number(bulan));
  if (!Number.isInteger(n) || n < 1 || n > 600) {
    throw new Error('Tenor harus 1-600 bulan.');
  }
  const r = b / 100 / 12;
  const tabel = [];
  let saldo = awal;
  let setoranTotal = awal;
  for (let i = 1; i <= n; i++) {
    saldo = saldo * (1 + r) + bulanan;
    setoranTotal += bulanan;
    if (i % Math.max(1, Math.ceil(n / 6)) === 0 || i === n) {
      tabel.push({ bulan: i, setoran: Math.round(setoranTotal), saldo: Math.round(saldo) });
    }
  }
  return {
    setoranAwal: awal,
    setoranBulanan: bulanan,
    bungaPersenTahun: b,
    bulan: n,
    totalSetoran: Math.round(setoranTotal),
    saldoAkhir: Math.round(saldo),
    totalBunga: Math.round(saldo - setoranTotal),
    tabel,
  };
}

/**
 * PPN atas harga barang/jasa (default 11% per UU HPP).
 * @param {number} harga @param {{ persen?: number }} [opts]
 */
export function ppn(harga, { persen = 11 } = {}) {
  const h = Number(harga);
  if (!Number.isFinite(h) || h < 0) throw new Error('Harga harus angka 0 atau lebih.');
  const p = Number(persen);
  if (!Number.isFinite(p) || p < 0 || p > 100) {
    throw new Error('PPN harus 0-100 persen.');
  }
  const pajak = Math.round((h * p) / 100);
  return { harga: h, persen: p, pajak, total: h + pajak };
}

const PPH21_BRACKET = [
  { batas: 60_000_000, persen: 5 },
  { batas: 250_000_000, persen: 15 },
  { batas: 500_000_000, persen: 25 },
  { batas: 5_000_000_000, persen: 30 },
  { batas: Infinity, persen: 35 },
];

/**
 * PPh 21 progresif atas penghasilan bruto setahun (artikel 17, edukasi).
 * @param {number} brutoTahunan
 */
export function pph21(brutoTahunan) {
  const bruto = Number(brutoTahunan);
  if (!Number.isFinite(bruto) || bruto < 0) {
    throw new Error('Penghasilan bruto harus angka 0 atau lebih.');
  }
  let sisa = bruto;
  let pajak = 0;
  let bawah = 0;
  const rincian = [];
  for (const lapis of PPH21_BRACKET) {
    if (sisa <= 0) break;
    const atas = Math.min(bruto, lapis.batas);
    const dasar = atas - bawah;
    if (dasar <= 0) break;
    const p = Math.round((dasar * lapis.persen) / 100);
    rincian.push({
      rentang: `${formatJuta(bawah)}-${lapis.batas === Infinity ? 'ke atas' : formatJuta(lapis.batas)}`,
      persen: lapis.persen,
      dasar,
      pajak: p,
    });
    pajak += p;
    sisa -= dasar;
    bawah = lapis.batas;
  }
  return { bruto, pajak, neto: bruto - pajak, rincian };
}

function formatJuta(nilai) {
  return nilai >= 1_000_000_000 ? `${nilai / 1_000_000_000}M` : `${nilai / 1_000_000}jt`;
}

/**
 * THR prorata: gaji bulanan × masa kerja / 12.
 * @param {number} gajiBulanan @param {number} bulanKerja
 */
export function thrProrata(gajiBulanan, bulanKerja) {
  const g = Number(gajiBulanan);
  if (!Number.isFinite(g) || g <= 0) throw new Error('Gaji bulanan harus angka lebih dari 0.');
  const n = Number(bulanKerja);
  if (!Number.isFinite(n) || n < 0 || n > 12) {
    throw new Error('Masa kerja harus 0-12 bulan.');
  }
  const thr = Math.round((g * n) / 12);
  return { gajiBulanan: g, bulanKerja: n, thr, proporsi: Math.round((n / 12) * 100) };
}
