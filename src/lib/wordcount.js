// Word counter & keterbacaan lokal (tanpa jaringan): jumlah kata, karakter,
// kalimat, paragraf, kata unik, kata terpopuler, estimasi waktu baca, dan
// tingkat keterbacaan heuristik. Dipakai command .wordcount / .hitungkata.

export const WPM_DEFAULT = 200;

const STOPWORDS = new Set([
  'yang', 'dan', 'di', 'ke', 'dari', 'ini', 'itu', 'dengan', 'untuk', 'pada',
  'dalam', 'adalah', 'sebagai', 'oleh', 'akan', 'juga', 'tidak', 'bisa',
  'ada', 'atau', 'karena', 'telah', 'sudah', 'bahwa', 'dapat', 'para',
  'kita', 'kami', 'mereka', 'saya', 'kamu', 'anda', 'dia', 'the', 'and',
]);

/** Tingkat keterbacaan heuristik dari rata-rata kata per kalimat. */
export function tingkatKeterbacaan(rataKataPerKalimat) {
  if (rataKataPerKalimat <= 10) return { label: 'Mudah dibaca', emoji: '🟢' };
  if (rataKataPerKalimat <= 18) return { label: 'Sedang', emoji: '🟡' };
  return { label: 'Rumit — pecah kalimatnya', emoji: '🔴' };
}

/**
 * Analisis teks: statistik kata, kalimat, paragraf, dan keterbacaan.
 * @param {string} text
 * @param {{ wpm?: number }} [opts]
 */
export function analisisTeks(text, { wpm = WPM_DEFAULT } = {}) {
  const raw = String(text ?? '');
  const kata = raw.toLowerCase().match(/[a-z0-9\u00c0-\u024f]+/g) || [];
  const kalimat = raw
    .replace(/\r\n?/g, '\n')
    .split(/(?<=[.!?…])\s+|\n+/)
    .map((s) => s.trim())
    .filter(Boolean);
  const paragraf = raw
    .replace(/\r\n?/g, '\n')
    .split(/\n\s*\n/)
    .map((s) => s.trim())
    .filter(Boolean);

  const frek = new Map();
  for (const k of kata) {
    if (k.length < 4 || STOPWORDS.has(k)) continue;
    frek.set(k, (frek.get(k) || 0) + 1);
  }
  const topKata = [...frek.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, 5)
    .map(([kata2, jumlah]) => ({ kata: kata2, jumlah }));

  const jumlahKata = kata.length;
  const jumlahKalimat = kalimat.length || (jumlahKata ? 1 : 0);
  const rataKataPerKalimat = jumlahKalimat
    ? Math.round((jumlahKata / jumlahKalimat) * 10) / 10
    : 0;
  const keterbacaan = tingkatKeterbacaan(rataKataPerKalimat);
  const menitBaca = Math.max(1, Math.round(jumlahKata / Math.max(50, Number(wpm) || WPM_DEFAULT)));

  return {
    jumlahKata,
    jumlahKarakter: raw.length,
    jumlahKarakterTanpaSpasi: raw.replace(/\s/g, '').length,
    jumlahKalimat,
    jumlahParagraf: paragraf.length,
    kataUnik: new Set(kata).size,
    kataTerpanjang:
      kata.reduce((a, b) => (b.length > a.length ? b : a), '') || '',
    rataKataPerKalimat,
    topKata,
    menitBaca,
    keterbacaan,
  };
}

/** Format hasil analisis untuk balasan chat. */
export function formatWordcount(a) {
  if (!a) return '';
  const top = a.topKata.length
    ? a.topKata.map((t) => `${t.kata} (${t.jumlah}×)`).join(', ')
    : '-';
  return (
    `📊 *Statistik Teks*\n` +
    `◉ Kata        : ${a.jumlahKata} (unik ${a.kataUnik})\n` +
    `◉ Karakter    : ${a.jumlahKarakter} (${a.jumlahKarakterTanpaSpasi} tanpa spasi)\n` +
    `◉ Kalimat     : ${a.jumlahKalimat} (rata ${a.rataKataPerKalimat} kata/kalimat)\n` +
    `◉ Paragraf    : ${a.jumlahParagraf}\n` +
    `◉ Terpanjang  : ${a.kataTerpanjang || '-'}\n` +
    `◉ Sering muncul: ${top}\n` +
    `◉ Waktu baca  : ±${a.menitBaca} menit (200 kata/menit)\n` +
    `◉ Keterbacaan : ${a.keterbacaan.emoji} ${a.keterbacaan.label}`
  );
}
