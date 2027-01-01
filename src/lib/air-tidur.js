// Kebutuhan air & tidur harian lokal (tanpa jaringan): air berbasis berat
// badan (±33 ml/kg) + bonus aktivitas, tidur berdasarkan kelompok umum.
// Edukasi ringan, bukan saran medis. Dipakai command .air / .tidur.

import { resolveActivity } from './kalori.js';

export const AIR_PER_KG_ML = 33;
export const AIR_STEP_ML = 50;
export const GELAS_ML = 250;

export const AIR_ACTIVITY_BONUS = {
  tidak_aktif: 0,
  ringan: 250,
  sedang: 500,
  aktif: 750,
  sangat_aktif: 1000,
};

export const TIDUR_GROUPS = [
  { min: 1, max: 2, jam: [11, 14], label: 'Balita (1-2 th)' },
  { min: 3, max: 5, jam: [10, 13], label: 'Prasekolah (3-5 th)' },
  { min: 6, max: 13, jam: [9, 11], label: 'Anak sekolah (6-13 th)' },
  { min: 14, max: 17, jam: [8, 10], label: 'Remaja (14-17 th)' },
  { min: 18, max: 64, jam: [7, 9], label: 'Dewasa (18-64 th)' },
  { min: 65, max: 120, jam: [7, 8], label: 'Lansia (65+ th)' },
];

function keLangkah(nilai, langkah) {
  return Math.round(nilai / langkah) * langkah;
}

/**
 * Kebutuhan air harian (ml) dari berat badan + bonus aktivitas.
 * @param {{ weightKg: number, activity?: string | null }} p
 */
export function kebutuhanAir({ weightKg, activity = 'tidak_aktif' }) {
  const w = Number(weightKg);
  if (!Number.isFinite(w) || w < 5 || w > 300) {
    throw new Error('Berat badan harus angka 5-300 kg.');
  }
  const key = resolveActivity(activity || 'tidak_aktif');
  if (!key) {
    throw new Error(
      `Aktivitas "${activity}" tidak dikenal. Pilihan: ${Object.keys(AIR_ACTIVITY_BONUS).join(', ')}`,
    );
  }
  const bonus = AIR_ACTIVITY_BONUS[key] ?? 0;
  const ml = keLangkah(w * AIR_PER_KG_ML + bonus, AIR_STEP_ML);
  return {
    weightKg: w,
    activity: key,
    bonus,
    mlBase: keLangkah(w * AIR_PER_KG_ML, AIR_STEP_ML),
    ml,
    gelas: Math.ceil(ml / GELAS_ML),
  };
}

/**
 * Rekomendasi durasi tidur per malam berdasarkan umur.
 * @param {number} ageYears
 */
export function kebutuhanTidur(ageYears) {
  const a = Number(ageYears);
  if (!Number.isFinite(a) || a < 1 || a > 120) {
    throw new Error('Umur harus angka 1-120 tahun.');
  }
  const fallback = TIDUR_GROUPS[TIDUR_GROUPS.length - 1];
  const grup = TIDUR_GROUPS.find((g) => a >= g.min && a <= g.max) || fallback;
  return {
    ageYears: a,
    label: grup.label,
    min: grup.jam[0],
    max: grup.jam[1],
  };
}
