// Simulasi KPR annuity lokal (tanpa jaringan): angsuran bulanan tetap,
// DP, pokok pinjaman, total bayar, total bunga, ringkasan per tahun.
// Opsi bunga floating: periode fix lalu hitung ulang angsuran.
// Dipakai command .kpr.

export const KPR_HARGA_MIN = 1_000_000;
export const KPR_HARGA_MAX = 100_000_000_000;
export const KPR_TENOR_MAX = 30;

/**
 * Validasi & normalisasi angka dasar simulasi KPR.
 * @param {number|string} hargaRumah
 * @param {number|string} dpPersen
 * @param {number|string} bungaPersenTahun
 * @param {number|string} tenorTahun
 */
function validasiDasar(hargaRumah, dpPersen, bungaPersenTahun, tenorTahun) {
  const harga = Math.round(Number(hargaRumah));
  if (!Number.isFinite(harga) || harga < KPR_HARGA_MIN || harga > KPR_HARGA_MAX) {
    throw new Error('Harga rumah harus angka 1.000.000 - 100.000.000.000.');
  }
  const dp = Number(dpPersen);
  if (!Number.isFinite(dp) || dp < 0 || dp > 90) {
    throw new Error('DP harus 0-90 persen.');
  }
  const bunga = Number(bungaPersenTahun);
  if (!Number.isFinite(bunga) || bunga < 0 || bunga > 30) {
    throw new Error('Bunga tahunan harus 0-30 persen.');
  }
  const tenor = Math.round(Number(tenorTahun));
  if (!Number.isFinite(tenor) || tenor < 1 || tenor > KPR_TENOR_MAX) {
    throw new Error('Tenor harus 1-30 tahun.');
  }
  return { harga, dp, bunga, tenor };
}

/**
 * Angsuran annuity bulanan: P * i / (1 - (1+i)^-n). Istimewa: i=0 → P/n.
 * @param {number} pokok @param {number} bungaPersenTahun @param {number} bulan
 */
function angsuranBulanan(pokok, bungaPersenTahun, bulan) {
  const i = bungaPersenTahun / 100 / 12;
  if (i === 0) return pokok / bulan;
  return (pokok * i) / (1 - Math.pow(1 + i, -bulan));
}

/**
 * Simulasi KPR angsuran tetap (annuity).
 * @param {number|string} hargaRumah
 * @param {number|string} dpPersen
 * @param {number|string} bungaPersenTahun
 * @param {number|string} tenorTahun
 * @param {{ bungaFloating?: number, tahunFloating?: number }} [opts]
 * @returns {{ hargaRumah: number, dpPersen: number, dp: number, pokok: number, tenorTahun: number, angsuran: number, angsuranFloating: number|null, tahunFix: number|null, bungaPersen: number, bungaFloatingPersen: number|null, totalBayar: number, totalBunga: number, ringkasanTahunan: Array<{ tahun: number, pokok: number, bunga: number, sisa: number, bungaPersen: number }> }}
 */
export function kpr(hargaRumah, dpPersen, bungaPersenTahun, tenorTahun, { bungaFloating, tahunFloating } = {}) {
  const { harga, dp, bunga, tenor } = validasiDasar(hargaRumah, dpPersen, bungaPersenTahun, tenorTahun);

  const pakaiFloating = bungaFloating !== undefined && bungaFloating !== null && String(bungaFloating).trim() !== '';
  let bungaFloatingPersen = 0;
  let tahunFix = 0;
  if (pakaiFloating) {
    bungaFloatingPersen = Number(bungaFloating);
    if (!Number.isFinite(bungaFloatingPersen) || bungaFloatingPersen < 0 || bungaFloatingPersen > 30) {
      throw new Error('Bunga floating harus 0-30 persen.');
    }
    tahunFix = Math.round(Number(tahunFloating));
    if (!Number.isFinite(tahunFix) || tahunFix < 1 || tahunFix >= tenor) {
      throw new Error(`Tahun bunga fix harus 1-${tenor - 1} tahun.`);
    }
  }

  const dpUang = Math.round((harga * dp) / 100);
  const pokok = harga - dpUang;

  const angsuran = angsuranBulanan(pokok, bunga, tenor * 12);
  let angsuranFloating = /** @type {number|null} */ (null);
  let angsuranBln = angsuran;

  let sisa = pokok;
  let totalBunga = 0;
  const ringkasanTahunan = [];
  for (let tahun = 1; tahun <= tenor; tahun++) {
    if (pakaiFloating && tahun === tahunFix + 1) {
      angsuranBln = angsuranBulanan(sisa, bungaFloatingPersen, (tenor - tahun + 1) * 12);
      angsuranFloating = angsuranBln;
    }
    const rate = pakaiFloating && tahun > tahunFix ? bungaFloatingPersen : bunga;
    let pokokTahun = 0;
    let bungaTahun = 0;
    for (let b = 0; b < 12; b++) {
      const bungaBulan = (sisa * rate) / 100 / 12;
      const angsuranKe = Math.min(angsuranBln, sisa + bungaBulan);
      const pokokBulan = angsuranKe - bungaBulan;
      sisa -= pokokBulan;
      pokokTahun += pokokBulan;
      bungaTahun += bungaBulan;
    }
    totalBunga += bungaTahun;
    if (sisa < 0) sisa = 0;
    ringkasanTahunan.push({
      tahun,
      pokok: Math.round(pokokTahun),
      bunga: Math.round(bungaTahun),
      sisa: Math.round(sisa),
      bungaPersen: rate,
    });
  }

  const totalBayar = dpUang + pokok + totalBunga;
  return {
    hargaRumah: harga,
    dpPersen: dp,
    dp: dpUang,
    pokok,
    tenorTahun: tenor,
    angsuran: Math.round(angsuran),
    angsuranFloating: pakaiFloating ? Math.round(angsuranFloating ?? 0) : null,
    tahunFix: pakaiFloating ? tahunFix : null,
    bungaPersen: bunga,
    bungaFloatingPersen: pakaiFloating ? bungaFloatingPersen : null,
    totalBayar: Math.round(totalBayar),
    totalBunga: Math.round(totalBunga),
    ringkasanTahunan,
  };
}

/**
 * Format hasil simulasi KPR untuk balasan chat.
 * @param {ReturnType<typeof kpr>|null} hasil
 * @returns {string}
 */
export function formatKpr(hasil) {
  if (!hasil) return '';
  const rp = (n) => n.toLocaleString('id-ID');
  const baris = [
    `🏠 *Simulasi KPR*`,
    ``,
    `◉ Harga rumah : Rp ${rp(hasil.hargaRumah)}`,
    `◉ DP ${hasil.dpPersen}% : Rp ${rp(hasil.dp)}`,
    `◉ Pokok pinjaman : Rp ${rp(hasil.pokok)}`,
    `◉ Tenor : ${hasil.tenorTahun} tahun`,
  ];
  if (hasil.angsuranFloating != null && hasil.tahunFix != null) {
    baris.push(
      `◉ Angsuran ${hasil.tahunFix} th pertama (${hasil.bungaPersen}% fix) : Rp ${rp(hasil.angsuran)}/bln`,
      `◉ Angsuran setelahnya (${hasil.bungaFloatingPersen}% floating) : Rp ${rp(hasil.angsuranFloating)}/bln`,
    );
  } else {
    baris.push(`◉ Angsuran/bulan : Rp ${rp(hasil.angsuran)}`);
  }
  baris.push(
    `◉ Total bayar : Rp ${rp(hasil.totalBayar)}`,
    `◉ Total bunga : Rp ${rp(hasil.totalBunga)}`,
    ``,
    `*Ringkasan per tahun*`,
    ...hasil.ringkasanTahunan.map(
      (t) =>
        `◉ Th ${t.tahun} (bunga ${t.bungaPersen}%): pokok Rp ${rp(t.pokok)} · bunga Rp ${rp(t.bunga)} · sisa Rp ${rp(t.sisa)}`,
    ),
  );
  return baris.join('\n');
}
