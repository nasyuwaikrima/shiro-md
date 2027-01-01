// Ringkasan teks panjang heuristik lokal (tanpa jaringan/AI):
// ekstraktif berbasis frekuensi kata kunci, urutan kalimat asli dipertahankan.
// Dipakai command .ringkas (khusus pengguna premium).

export const MAX_SUMMARY_INPUT = 12_000;
export const DEFAULT_MAX_SENTENCES = 3;
export const DEFAULT_MAX_LENGTH = 600;

const STOPWORDS = new Set([
  'yang', 'dan', 'di', 'ke', 'dari', 'ini', 'itu', 'dengan', 'untuk', 'pada',
  'dalam', 'adalah', 'sebagai', 'oleh', 'akan', 'juga', 'tidak', 'bisa',
  'ada', 'atau', 'karena', 'telah', 'sudah', 'bahwa', 'dapat', 'para',
  'kita', 'kami', 'mereka', 'saya', 'kamu', 'anda', 'dia', 'beliau',
  'sebuah', 'secara', 'lebih', 'sangat', 'hanya', 'masih', 'tapi', 'tetapi',
  'namun', 'agar', 'supaya', 'bila', 'jika', 'kalau', 'saat', 'ketika',
  'setelah', 'sebelum', 'seperti', 'sehingga', 'maka', 'serta', 'bagi',
  'terhadap', 'tentang', 'antara', 'tanpa', 'hingga', 'sampai', 'oleh',
  'merupakan', 'menjadi', 'memiliki', 'melakukan', 'banyak', 'beberapa',
  'semua', 'setiap', 'hal', 'cara', 'lain', 'lainnya', 'satu', 'dua',
  'the', 'and', 'of', 'to', 'in', 'is', 'for', 'with', 'that', 'this',
]);

/** Pecah teks jadi kalimat (titik/!/?/… atau baris baru). */
export function splitSentences(text) {
  const cleaned = String(text ?? '')
    .replace(/\r\n?/g, '\n')
    .replace(/[ \t]+/g, ' ')
    .trim();
  if (!cleaned) return [];
  return cleaned
    .split(/(?<=[.!?…])\s+|\n+/)
    .map((s) => s.replace(/\s+/g, ' ').trim())
    .filter(Boolean);
}

/** Tokenisasi huruf/angka lowercase. */
export function tokenizeWords(text) {
  return String(text ?? '').toLowerCase().match(/[a-z0-9\u00c0-\u024f]+/g) || [];
}

function contentWords(text) {
  return tokenizeWords(text).filter(
    (w) => w.length >= 3 && !/^\d+$/.test(w) && !STOPWORDS.has(w),
  );
}

function trimToLength(text, maxLength) {
  if (text.length <= maxLength) return text;
  const cut = text.slice(0, maxLength - 1);
  const lastSpace = cut.lastIndexOf(' ');
  const base = lastSpace > maxLength * 0.5 ? cut.slice(0, lastSpace) : cut;
  return `${base.trimEnd()}…`;
}

/**
 * Ringkas teks secara ekstraktif.
 * @param {string} text
 * @param {{ maxSentences?: number, maxLength?: number }} [opts]
 */
export function summarizeText(
  text,
  { maxSentences = DEFAULT_MAX_SENTENCES, maxLength = DEFAULT_MAX_LENGTH } = {},
) {
  const raw = String(text ?? '').replace(/\r\n?/g, '\n').trim();
  if (!raw) {
    return { ok: /** @type {const} */ (false), error: 'Teks kosong.' };
  }
  const sentences = splitSentences(raw);
  if (!sentences.length) {
    return { ok: /** @type {const} */ (false), error: 'Teks kosong.' };
  }
  const maxSent = Math.max(
    1,
    Math.min(20, Math.round(Number(maxSentences) || DEFAULT_MAX_SENTENCES)),
  );
  const maxLen = Math.max(
    120,
    Math.min(4000, Math.round(Number(maxLength) || DEFAULT_MAX_LENGTH)),
  );
  const flat = raw.replace(/\s+/g, ' ').trim();
  const originalLength = flat.length;

  const freq = new Map();
  for (const w of contentWords(raw)) {
    freq.set(w, (freq.get(w) || 0) + 1);
  }
  const keywords = [...freq.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, 5)
    .map(([w]) => w);

  /** @type {number[]} */
  let pickedIdx = [];
  if (sentences.length <= maxSent) {
    pickedIdx = sentences.map((_, i) => i);
  } else {
    const scored = sentences.map((sentence, idx) => {
      const words = contentWords(sentence);
      /** @type {Set<string>} */
      const unique = new Set(words);
      let sum = 0;
      for (const w of unique) sum += freq.get(w) || 0;
      let score = words.length ? sum / Math.sqrt(words.length) : 0;
      if (words.length < 3) score *= 0.5;
      if (idx === 0) score *= 1.25;
      else if (idx === 1) score *= 1.1;
      return { idx, score };
    });
    const ranked = [...scored].sort((a, b) => b.score - a.score || a.idx - b.idx);
    const chosen = new Set();
    for (const item of ranked) {
      if (chosen.size >= maxSent) break;
      if (item.score > 0) chosen.add(item.idx);
    }
    if (!chosen.size) {
      for (let i = 0; i < Math.min(maxSent, sentences.length); i++) chosen.add(i);
    }
    pickedIdx = [...chosen].sort((a, b) => a - b);
  }

  /** @type {string[]} */
  const picked = [];
  let total = 0;
  for (const idx of pickedIdx) {
    const sentence = sentences[idx];
    const add = (picked.length ? 1 : 0) + sentence.length;
    if (picked.length && total + add > maxLen) continue;
    picked.push(sentence);
    total += add;
  }
  const summary = trimToLength(picked.join(' '), maxLen);
  return {
    ok: /** @type {const} */ (true),
    summary,
    sentences: sentences.length,
    usedSentences: picked.length,
    originalLength,
    summaryLength: summary.length,
    ratio: originalLength ? Math.round((summary.length / originalLength) * 100) : 0,
    keywords,
  };
}
