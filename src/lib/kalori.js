// Kalkulator kalori lokal (tanpa jaringan): BMR rumus Mifflin-St Jeor,
// TDEE dengan faktor aktivitas, dan target kalori harian untuk tujuan
// turun/tetap/naik berat. Fungsi murni, error dilempar sebagai Error.

export const ACTIVITY_LEVELS = {
  tidak_aktif: { factor: 1.2, label: 'Tidak aktif' },
  ringan: { factor: 1.375, label: 'Aktivitas ringan' },
  sedang: { factor: 1.55, label: 'Aktivitas sedang' },
  aktif: { factor: 1.725, label: 'Aktif' },
  sangat_aktif: { factor: 1.9, label: 'Sangat aktif' },
};

const ACTIVITY_ALIASES = {
  tidak_aktif: 'tidak_aktif',
  tidakaktif: 'tidak_aktif',
  jarang: 'tidak_aktif',
  minim: 'tidak_aktif',
  sedentary: 'tidak_aktif',
  ringan: 'ringan',
  light: 'ringan',
  jalan: 'ringan',
  sedang: 'sedang',
  moderate: 'sedang',
  normal: 'sedang',
  aktif: 'aktif',
  berat: 'aktif',
  active: 'aktif',
  sangat_aktif: 'sangat_aktif',
  sangataktif: 'sangat_aktif',
  atlet: 'sangat_aktif',
  athlete: 'sangat_aktif',
};

export const GOALS = {
  turun: { label: 'Turun berat', delta: -500, weeklyKg: -0.45 },
  tetap: { label: 'Pertahankan berat', delta: 0, weeklyKg: 0 },
  naik: { label: 'Naik berat', delta: 300, weeklyKg: 0.25 },
};

const GOAL_ALIASES = {
  turun: 'turun',
  turunberat: 'turun',
  kurus: 'turun',
  diet: 'turun',
  lose: 'turun',
  deficit: 'turun',
  tetap: 'tetap',
  jaga: 'tetap',
  maintain: 'tetap',
  stabil: 'tetap',
  naik: 'naik',
  naikberat: 'naik',
  bulking: 'naik',
  gain: 'naik',
  surplus: 'naik',
  tambah: 'naik',
};

/** Batas aman kalori harian saat defisit (rujukan edukasi umum). */
export const SAFE_MIN_KCAL = { l: 1500, p: 1200 };

export function resolveActivity(input) {
  const key = String(input ?? '').trim().toLowerCase().replace(/[\s-]+/g, '_');
  return ACTIVITY_ALIASES[key] || null;
}

export function resolveGoal(input) {
  const key = String(input ?? '').trim().toLowerCase();
  return GOAL_ALIASES[key] || null;
}

function cekRentang(nilai, nama, min, max) {
  const n = Number(nilai);
  if (!Number.isFinite(n) || n < min || n > max) {
    throw new Error(`${nama} harus angka ${min}-${max}.`);
  }
  return n;
}

/**
 * BMR Mifflin-St Jeor (kalori/hari).
 * @param {{ weightKg: number, heightCm: number, ageYears: number, gender: string }} p
 */
export function bmr({ weightKg, heightCm, ageYears, gender }) {
  const w = cekRentang(weightKg, 'Berat badan', 10, 400);
  const h = cekRentang(heightCm, 'Tinggi badan', 50, 260);
  const a = cekRentang(ageYears, 'Umur', 1, 120);
  const isMale = gender === 'l';
  const raw = 10 * w + 6.25 * h - 5 * a + (isMale ? 5 : -161);
  return Math.round(raw);
}

/**
 * TDEE = BMR × faktor aktivitas (kalori/hari).
 * @param {number} bmrValue
 * @param {string} activity
 */
export function tdee(bmrValue, activity) {
  const key = resolveActivity(activity);
  if (!key) {
    throw new Error(
      `Aktivitas "${activity}" tidak dikenal. Pilihan: ${Object.keys(ACTIVITY_LEVELS).join(', ')}`,
    );
  }
  const b = Number(bmrValue);
  if (!Number.isFinite(b) || b <= 0) {
    throw new Error('BMR harus angka lebih dari 0.');
  }
  return { activity: key, factor: ACTIVITY_LEVELS[key].factor, calories: Math.round(b * ACTIVITY_LEVELS[key].factor) };
}

/**
 * Target kalori harian sesuai tujuan.
 * @param {number} tdeeValue
 * @param {string} goal
 * @param {{ gender?: string | null }} [opts]
 */
export function kaloriTarget(tdeeValue, goal, { gender = null } = {}) {
  const key = resolveGoal(goal);
  if (!key) {
    throw new Error(
      `Tujuan "${goal}" tidak dikenal. Pilihan: ${Object.keys(GOALS).join(', ')}`,
    );
  }
  const t = Number(tdeeValue);
  if (!Number.isFinite(t) || t <= 0) {
    throw new Error('TDEE harus angka lebih dari 0.');
  }
  const info = GOALS[key];
  const calories = Math.round(t + info.delta);
  const safeMin = gender === 'l' || gender === 'p' ? SAFE_MIN_KCAL[gender] : null;
  const belowSafe = safeMin !== null && calories < safeMin;
  return {
    goal: key,
    label: info.label,
    delta: info.delta,
    calories,
    weeklyKg: info.weeklyKg,
    safeMin,
    belowSafe,
  };
}

/**
 * Analisis lengkap: BMR, TDEE (bila ada aktivitas), dan target (bila ada tujuan).
 * @param {{ weightKg: number, heightCm: number, ageYears: number, gender: string, activity?: string | null, goal?: string | null }} p
 */
export function analyzeKalori({
  weightKg,
  heightCm,
  ageYears,
  gender,
  activity = null,
  goal = null,
}) {
  const bmrValue = bmr({ weightKg, heightCm, ageYears, gender });
  /** @type {ReturnType<typeof tdee> | null} */
  const tdeeValue = activity ? tdee(bmrValue, activity) : null;
  /** @type {ReturnType<typeof kaloriTarget> | null} */
  const target = goal && tdeeValue ? kaloriTarget(tdeeValue.calories, goal, { gender }) : null;
  return { bmr: bmrValue, tdee: tdeeValue, target };
}
