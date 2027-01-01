// Konverter charset/encoding lokal (Buffer Node, tanpa jaringan): UTF-8,
// Latin-1, HEX, dan daftar codepoint. Dipakai command .charset.

export const CHARSET_FORMATS = ['utf8', 'latin1', 'hex', 'base64', 'codepoint'];

export function resolveCharset(input) {
  const key = String(input ?? '').trim().toLowerCase();
  return CHARSET_FORMATS.includes(key) ? key : null;
}

/**
 * Encode teks ke format tertentu.
 * @param {string} text
 * @param {{ format?: string }} [opts]
 */
export function encodeCharset(text, { format = 'hex' } = {}) {
  const fmt = resolveCharset(format);
  if (!fmt) {
    throw new Error(`Format "${format}" tidak dikenal. Pilihan: ${CHARSET_FORMATS.join(', ')}`);
  }
  const raw = String(text ?? '');
  if (fmt === 'utf8') return raw;
  if (fmt === 'latin1') return Buffer.from(raw, 'utf8').toString('latin1');
  if (fmt === 'hex') return Buffer.from(raw, 'utf8').toString('hex');
  if (fmt === 'base64') return Buffer.from(raw, 'utf8').toString('base64');
  return [...raw]
    .map((c) => `U+${(c.codePointAt(0) || 0).toString(16).toUpperCase().padStart(4, '0')}`)
    .join(' ');
}

/**
 * Decode dari format tertentu kembali ke teks UTF-8.
 * @param {string} data
 * @param {{ format?: string }} [opts]
 */
export function decodeCharset(data, { format = 'hex' } = {}) {
  const fmt = resolveCharset(format);
  if (!fmt) {
    throw new Error(`Format "${format}" tidak dikenal. Pilihan: ${CHARSET_FORMATS.join(', ')}`);
  }
  const raw = String(data ?? '').trim();
  if (!raw) throw new Error('Data kosong.');
  if (fmt === 'utf8') return raw;
  if (fmt === 'latin1') return Buffer.from(raw, 'latin1').toString('utf8');
  if (fmt === 'hex') {
    if (!/^[0-9a-f\s]+$/i.test(raw)) throw new Error('Data HEX tidak valid.');
    return Buffer.from(raw.replace(/\s+/g, ''), 'hex').toString('utf8');
  }
  if (fmt === 'base64') {
    try {
      return Buffer.from(raw, 'base64').toString('utf8');
    } catch {
      throw new Error('Data base64 tidak valid.');
    }
  }
  const cps = [...raw.matchAll(/U\+([0-9a-fA-F]{4,6})/g)].map((m) => m[1]);
  if (!cps.length) throw new Error('Tidak ada codepoint U+XXXX yang dikenali.');
  return cps.map((cp) => String.fromCodePoint(parseInt(cp, 16))).join('');
}

/** Format hasil konversi dua arah untuk balasan chat. */
export function formatCharset(text) {
  const raw = String(text ?? '');
  const latin1 = Buffer.from(raw, 'utf8').toString('latin1');
  return (
    `🔤 *Konversi Charset*\n` +
    `◉ Asli    : ${raw}\n` +
    `◉ UTF-8 hex: ${Buffer.from(raw, 'utf8').toString('hex')}\n` +
    `◉ Latin-1 : ${latin1}\n` +
    `◉ Base64  : ${Buffer.from(raw, 'utf8').toString('base64')}\n` +
    `◉ Codepoint: ${encodeCharset(raw, { format: 'codepoint' })}`
  );
}
