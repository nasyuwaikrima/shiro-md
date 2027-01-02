// Cache TTL & rate limit untuk command ber-API. Standar off — aktif hanya
// bila env SHIRO_API_CACHE=1 (cache) atau SHIRO_RATE_LIMIT=1 (rate limit),
// supaya test yang mem-mock fetch tidak terpengaruh state lintas test.
// Pakai: denganCache('gempa', 60_000, () => gempaTerkini()) dan
// apiLaju(chatId, 'gempa') sebelum panggilan API.

/** @type {Map<string, { nilai: any, kedaluwarsa: number }>} */
const simpan = new Map();

/** @type {Map<string, number>} */
const lajuPeta = new Map();

/** Cache aktif hanya dengan env SHIRO_API_CACHE=1. */
function cacheAktif() {
  return process.env.SHIRO_API_CACHE === '1';
}

/** Rate limit aktif hanya dengan env SHIRO_RATE_LIMIT=1. */
function lajuAktif() {
  return process.env.SHIRO_RATE_LIMIT === '1';
}

/** Jalankan fn dengan cache TTL (ms). Bila cache off, fn langsung dipanggil. @template T @param {string} kunci @param {number} ttl @param {() => Promise<T>|T} fn @returns {Promise<T>} */
export async function denganCache(kunci, ttl, fn) {
  if (!cacheAktif()) return fn();
  const sekarang = Date.now();
  const lama = simpan.get(kunci);
  if (lama && lama.kedaluwarsa > sekarang) return lama.nilai;
  const nilai = await fn();
  simpan.set(kunci, { nilai, kedaluwarsa: sekarang + ttl });
  if (simpan.size > 500) {
    for (const [k, v] of simpan) {
      if (v.kedaluwarsa <= sekarang) simpan.delete(k);
    }
  }
  return nilai;
}

/** Cek laju: false = masih dalam jeda (panggilan ditolak). Satu slot per `chatId:fitur`. @param {string} chatId @param {string} fitur @param {number} [jedaMs=3000] @returns {boolean} */
export function apiLaju(chatId, fitur, jedaMs = 3000) {
  if (!lajuAktif()) return true;
  const kunci = `${chatId}:${fitur}`;
  const sekarang = Date.now();
  const terakhir = lajuPeta.get(kunci) || 0;
  if (sekarang - terakhir < jedaMs) return false;
  lajuPeta.set(kunci, sekarang);
  return true;
}

/** Bersihkan cache & laju (untuk test). */
export function apiReset() {
  simpan.clear();
  lajuPeta.clear();
}

/** Statistik kecil untuk debug. */
export function apiStat() {
  return { entriCache: simpan.size, slotLaju: lajuPeta.size, cacheAktif: cacheAktif(), lajuAktif: lajuAktif() };
}
