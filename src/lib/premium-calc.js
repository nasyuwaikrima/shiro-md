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
