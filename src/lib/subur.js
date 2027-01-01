// Kalkulator masa subur & kehamilan lokal (tanpa jaringan), berbasis kalender:
// masa subur = ovulasi (siklus - 14 hari luteal) ± jendela 5 hari sebelum,
// 1 hari sesudah; kehamilan = HPL Naegele (HPHT + 280 hari) + usia kehamilan
// dan trimester. Edukasi, bukan diagnosis. Dipakai command .subur / .kehamilan.

export const SIKLUS_MIN = 20;
export const SIKLUS_MAX = 45;
export const SIKLUS_DEFAULT = 28;
export const HARI_LUTEAL = 14;
export const MASA_SUBUR_SEBELUM = 5;
export const MASA_SUBUR_SESUDAH = 1;
export const HAMI_HARI = 280;

const MS_HARI = 24 * 60 * 60 * 1000;

/** @param {{ year: number, month: number, day: number }} parts */
export function partsToMs(parts) {
  return Date.UTC(parts.year, parts.month - 1, parts.day);
}

/** @param {number} ms */
export function msToParts(ms) {
  const d = new Date(ms);
  return { year: d.getUTCFullYear(), month: d.getUTCMonth() + 1, day: d.getUTCDate() };
}

function cekSiklus(siklus) {
  const s = Math.round(Number(siklus));
  if (!Number.isFinite(s) || s < SIKLUS_MIN || s > SIKLUS_MAX) {
    throw new Error(`Panjang siklus harus angka ${SIKLUS_MIN}-${SIKLUS_MAX} hari.`);
  }
  return s;
}

/**
 * @param {{ year: number, month: number, day: number }} hpht
 * @param {number | null} [sekarangMs]
 */
function cekHpht(hpht, sekarangMs = null) {
  const ms = partsToMs(hpht);
  if (sekarangMs !== null && ms > sekarangMs) {
    throw new Error('Tanggal HPHT tidak boleh di masa depan.');
  }
  return ms;
}

/**
 * Perkiraan masa subur & haid berikutnya dari HPHT + panjang siklus.
 * @param {{ year: number, month: number, day: number }} hpht
 * @param {{ cycleDays?: number, now?: number | null }} [opts]
 */
export function masaSubur(hpht, { cycleDays = SIKLUS_DEFAULT, now = null } = {}) {
  const siklus = cekSiklus(cycleDays);
  const hphtMs = cekHpht(hpht, now);
  const ovulasiMs = hphtMs + (siklus - HARI_LUTEAL) * MS_HARI;
  const suburAwalMs = ovulasiMs - MASA_SUBUR_SEBELUM * MS_HARI;
  const suburAkhirMs = ovulasiMs + MASA_SUBUR_SESUDAH * MS_HARI;
  const haidMs = hphtMs + siklus * MS_HARI;
  return {
    hpht: hpht,
    cycleDays: siklus,
    ovulasi: msToParts(ovulasiMs),
    suburAwal: msToParts(suburAwalMs),
    suburAkhir: msToParts(suburAkhirMs),
    haidBerikut: msToParts(haidMs),
    jendelaHari: MASA_SUBUR_SEBELUM + 1 + MASA_SUBUR_SESUDAH,
  };
}

/**
 * Estimasi kehamilan dari HPHT: HPL (Naegele, 280 hari), usia kehamilan,
 * dan trimester. Referensi default hari ini.
 * @param {{ year: number, month: number, day: number }} hpht
 * @param {{ now?: number }} [opts]
 */
export function infoKehamilan(hpht, { now = Date.now() } = {}) {
  const hphtMs = cekHpht(hpht, now);
  const hplMs = hphtMs + HAMI_HARI * MS_HARI;
  const hariBerjalan = Math.floor((now - hphtMs) / MS_HARI);
  const sisaHari = Math.max(0, Math.round((hplMs - now) / MS_HARI));
  const minggu = Math.floor(hariBerjalan / 7);
  const hari = hariBerjalan % 7;
  const trimester = minggu < 13 ? 1 : minggu < 28 ? 2 : 3;
  return {
    hpht: hpht,
    hpl: msToParts(hplMs),
    hariBerjalan,
    usiaKehamilan: { minggu, hari },
    trimester,
    sisaHari,
  };
}
