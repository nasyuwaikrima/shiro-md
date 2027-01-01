// Cek status website: permintaan HEAD dengan fallback GET saat 405/501,
// batas waktu lewat AbortController. Kegagalan jaringan dikembalikan sebagai
// hasil (ok:false), bukan exception — hanya URL invalid yang melempar Error.

const BATAS_DEFAULT_MS = 5000;
const USER_AGENT = 'Mozilla/5.0 (compatible; shiro-bot/1.0)';

/**
 * @typedef {Object} HasilCekStatus
 * @property {boolean} ok True bila status HTTP 200-399.
 * @property {number|null} status Kode status HTTP, null bila permintaan tak sampai.
 * @property {number} ms Latensi terukur sejak mulai cek.
 * @property {string} pesan Penjelasan singkat dalam Bahasa Indonesia.
 */

/** @typedef {{ status: number|null, gagal: string }} ResponDalam */

/**
 * Cek status sebuah website.
 * @param {string} url URL target, harus http/https.
 * @param {{ timeoutMs?: number }} [opsi] timeoutMs batas waktu per permintaan (ms, default 5000).
 * @returns {Promise<HasilCekStatus>}
 * @throws {Error} Bila URL tidak valid atau bukan http/https.
 */
export async function cekStatus(url, { timeoutMs = BATAS_DEFAULT_MS } = {}) {
  const teks = String(url ?? '').trim();
  let target;
  try {
    target = new URL(teks);
  } catch {
    throw new Error('URL tidak valid. Contoh yang benar: https://contoh.com');
  }
  if (target.protocol !== 'http:' && target.protocol !== 'https:') {
    throw new Error('URL harus memakai protokol http atau https.');
  }
  const batas =
    Number.isFinite(timeoutMs) && Number(timeoutMs) > 0 ? Number(timeoutMs) : BATAS_DEFAULT_MS;
  const mulai = Date.now();

  const kirim = async (/** @type {'HEAD'|'GET'} */ metode) => {
    const pengendali = new AbortController();
    const pewaktu = setTimeout(() => pengendali.abort(), batas);
    try {
      const res = await fetch(target, {
        method: metode,
        redirect: 'follow',
        signal: pengendali.signal,
        headers: { 'user-agent': USER_AGENT },
      });
      return { status: res.status, gagal: '' };
    } catch (err) {
      const e = /** @type {{ name?: string, message?: string, cause?: { message?: string } }} */ (err);
      if (e?.name === 'AbortError' || e?.name === 'TimeoutError') {
        return { status: null, gagal: `melebihi batas waktu ${batas} ms` };
      }
      return { status: null, gagal: e?.cause?.message || e?.message || 'koneksi gagal' };
    } finally {
      clearTimeout(pewaktu);
    }
  };

  /** @type {ResponDalam} */
  let res = await kirim('HEAD');
  if (res.status !== null && (res.status === 405 || res.status === 501)) {
    res = await kirim('GET');
  }
  const ms = Date.now() - mulai;
  if (res.status === null) {
    return {
      ok: false,
      status: null,
      ms,
      pesan: `Tidak bisa menghubungi website (${res.gagal}).`,
    };
  }
  const ok = res.status >= 200 && res.status <= 399;
  return {
    ok,
    status: res.status,
    ms,
    pesan: ok
      ? `Website merespons HTTP ${res.status}.`
      : `Website merespons HTTP ${res.status} (status error).`,
  };
}

/**
 * Format hasil cekStatus untuk balasan chat.
 * @param {HasilCekStatus} hasil
 * @returns {string}
 */
export function formatUptime(hasil) {
  if (!hasil) return '';
  const status = hasil.status === null ? '-' : String(hasil.status);
  return (
    `🌐 *Cek Website*\n` +
    `${hasil.ok ? '✅' : '❌'} Status : ${status}\n` +
    `⏱️ Respons : ${hasil.ms} ms\n` +
    `ℹ️ ${hasil.pesan}`
  );
}
