// Kategori tekanan darah lokal (tanpa jaringan): klasifikasi sistolik/
// diastolik mengikuti pembagian umum (normal, elevated, hipertensi stage 1-2,
// krisis) + tekanan nadi. Edukasi, bukan diagnosis. Dipakai command .tensi.

export const TEKANAN_KATEGORI = [
  {
    key: 'krisis',
    label: 'Krisis hipertensi',
    sysMin: 180,
    diaMin: 120,
    note: 'Segera cari pertolongan medis.',
    emoji: '🚨',
  },
  {
    key: 'stage2',
    label: 'Hipertensi stage 2',
    sysMin: 140,
    diaMin: 90,
    note: 'Konsultasi dokter untuk penanganan.',
    emoji: '🔴',
  },
  {
    key: 'stage1',
    label: 'Hipertensi stage 1',
    sysMin: 130,
    diaMin: 80,
    note: 'Perlu gaya hidup sehat dan pantau rutin.',
    emoji: '🟠',
  },
  {
    key: 'elevated',
    label: 'Elevated (mulai naik)',
    sysMin: 120,
    diaMin: 80,
    note: 'Jaga pola makan, olahraga, dan tidur.',
    emoji: '🟡',
  },
  {
    key: 'normal',
    label: 'Normal',
    sysMin: 0,
    diaMin: 0,
    note: 'Pertahankan gaya hidup sehat.',
    emoji: '🟢',
  },
];

/**
 * Klasifikasi tekanan darah. Kategori diambil dari nilai tertinggi antara
 * sistolik dan diastolik (aturan umum edukasi).
 * @param {number} systolic
 * @param {number} diastolic
 * @param {{ pulse?: number | null }} [opts]
 */
export function klasifikasiTekanan(systolic, diastolic, { pulse = null } = {}) {
  const sys = Number(systolic);
  const dia = Number(diastolic);
  if (!Number.isFinite(sys) || sys < 50 || sys > 300) {
    throw new Error('Tekanan sistolik harus angka 50-300 mmHg.');
  }
  if (!Number.isFinite(dia) || dia < 30 || dia > 200) {
    throw new Error('Tekanan diastolik harus angka 30-200 mmHg.');
  }
  if (dia >= sys) {
    throw new Error('Diastolik harus lebih kecil dari sistolik.');
  }
  const pulseStr = pulse === null || pulse === undefined ? '' : String(pulse).trim();
  const p = pulseStr === '' ? null : Number(pulseStr);
  if (p !== null && (!Number.isFinite(p) || p < 20 || p > 250)) {
    throw new Error('Denyut nadi harus angka 20-250 bpm.');
  }
  const kat =
    TEKANAN_KATEGORI.find((k) => sys >= k.sysMin || dia >= k.diaMin) ||
    TEKANAN_KATEGORI.at(-1);
  const fallback = TEKANAN_KATEGORI[TEKANAN_KATEGORI.length - 1];
  const kategori = kat || fallback;
  return {
    systolic: sys,
    diastolic: dia,
    pulse: p,
    key: kategori.key,
    label: kategori.label,
    note: kategori.note,
    emoji: kategori.emoji,
    difference: sys - dia,
  };
}
