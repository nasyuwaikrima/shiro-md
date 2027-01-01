// Transliterasi dasar Latin → Aksara Bali dan Lontara (Bugis).
// Edukasi: aksara dasar, bukan ortografi lengkap — hanya konsonan ber-vokal
// inheren 'a' plus tanda vokal, tanpa pasangan/gantungan/adeg-adeg.
// Karakter tanpa padanan dibiarkan Latin apa adanya.
// Blok Unicode: Bali U+1B00-1B7F, Lontara/Bugis U+1A00-1A1F.

/**
 * @typedef {Object} KonfigurasiAksara
 * @property {string} label
 * @property {Record<string, string>} konsonan Konsonan, vokal inheren 'a'.
 * @property {Record<string, string>} vokalAwal Vokal mandiri di awal kata.
 * @property {Record<string, string>} tandaVokal Tanda vokal setelah konsonan.
 */

const BALI = {
  label: 'Aksara Bali',
  konsonan: {
    ng: 'ᬗ',
    ny: 'ᬜ',
    k: 'ᬓ',
    g: 'ᬕ',
    c: 'ᬘ',
    j: 'ᬚ',
    t: 'ᬢ',
    d: 'ᬤ',
    n: 'ᬦ',
    p: 'ᬧ',
    b: 'ᬩ',
    m: 'ᬫ',
    y: 'ᬬ',
    r: 'ᬭ',
    l: 'ᬮ',
    w: 'ᬯ',
    s: 'ᬰ',
    h: 'ᬳ',
  },
  vokalAwal: { a: 'ᬅ', i: 'ᬇ', u: 'ᬉ', e: 'ᬏ', o: 'ᬑ' },
  tandaVokal: { i: 'ᬶ', u: 'ᬸ', e: 'ᬾ', o: 'ᭀ' },
};

// Lontara hanya punya satu vokal mandiri (a); vokal lain ditulis huruf a + tanda.
// Huruf 'w' tercatat di Unicode sebagai VA, dan bloknya tidak punya f/v/z/q.
const LONTARA = {
  label: 'Lontara (Bugis)',
  konsonan: {
    ng: 'ᨂ',
    ny: 'ᨎ',
    k: 'ᨀ',
    g: 'ᨁ',
    c: 'ᨌ',
    j: 'ᨍ',
    t: 'ᨈ',
    d: 'ᨉ',
    n: 'ᨊ',
    p: 'ᨄ',
    b: 'ᨅ',
    m: 'ᨆ',
    y: 'ᨐ',
    r: 'ᨑ',
    l: 'ᨒ',
    w: 'ᨓ',
    s: 'ᨔ',
    h: 'ᨖ',
  },
  vokalAwal: { a: 'ᨕ', i: 'ᨕᨗ', u: 'ᨕᨘ', e: 'ᨕᨙ', o: 'ᨕᨚ' },
  tandaVokal: { i: 'ᨗ', u: 'ᨘ', e: 'ᨙ', o: 'ᨚ' },
};

/**
 * @param {string} kata
 * @param {KonfigurasiAksara} cfg
 * @returns {string}
 */
function renderKata(kata, cfg) {
  const kunci = Object.keys(cfg.konsonan).sort((a, b) => b.length - a.length);
  /** @type {{ jenis: 'konsonan'|'vokal'|'lain', isi: string }[]} */
  const token = [];
  let i = 0;
  while (i < kata.length) {
    let cocok = '';
    for (const k of kunci) {
      if (kata.startsWith(k, i)) {
        cocok = k;
        break;
      }
    }
    if (cocok) {
      token.push({ jenis: 'konsonan', isi: cocok });
      i += cocok.length;
      continue;
    }
    const ch = kata[i];
    token.push({ jenis: ch === 'a' || ch === 'i' || ch === 'u' || ch === 'e' || ch === 'o' ? 'vokal' : 'lain', isi: ch });
    i++;
  }

  let out = '';
  for (let t = 0; t < token.length; t++) {
    const tk = token[t];
    if (tk.jenis === 'konsonan') {
      const next = token[t + 1];
      if (next && next.jenis === 'vokal') {
        out +=
          next.isi === 'a'
            ? cfg.konsonan[tk.isi]
            : cfg.konsonan[tk.isi] + cfg.tandaVokal[next.isi];
        t++;
        continue;
      }
      out += cfg.konsonan[tk.isi];
      continue;
    }
    if (tk.jenis === 'vokal') {
      // Vokal sampai sini hanya di awal kata atau setelah huruf yang tak
      // dipetakan; tanda vokal yatim dihindari dengan menulis Latin asli.
      out += t === 0 ? cfg.vokalAwal[tk.isi] : tk.isi;
      continue;
    }
    out += tk.isi;
  }
  return out;
}

/**
 * @param {string} teks
 * @param {KonfigurasiAksara} cfg
 * @returns {string}
 */
function transliterasi(teks, cfg) {
  const raw = String(teks ?? '').toLowerCase();
  let out = '';
  let i = 0;
  while (i < raw.length) {
    const ch = raw[i];
    if (ch >= 'a' && ch <= 'z') {
      let j = i + 1;
      while (j < raw.length && raw[j] >= 'a' && raw[j] <= 'z') j++;
      out += renderKata(raw.slice(i, j), cfg);
      i = j;
      continue;
    }
    out += ch;
    i++;
  }
  return out;
}

/**
 * Transliterasi dasar Latin → Aksara Bali (edukasi, bukan ortografi lengkap).
 * @param {string} teks
 * @returns {string}
 */
export function latinKeBali(teks) {
  return transliterasi(teks, BALI);
}

/**
 * Transliterasi dasar Latin → Lontara/Bugis (edukasi, bukan ortografi lengkap).
 * @param {string} teks
 * @returns {string}
 */
export function latinKeLontara(teks) {
  return transliterasi(teks, LONTARA);
}

const CATATAN_EDUKASI =
  'aksara dasar, bukan ortografi lengkap (belum memakai pasangan, gantungan, dan aturan resmi lainnya)';

/**
 * Format hasil transliterasi untuk balasan chat.
 * @param {string} aksara
 * @param {string} [jenis] 'bali' atau 'lontara'.
 * @returns {string}
 */
export function formatAksaraLain(aksara, jenis = 'bali') {
  const cfg = String(jenis ?? '').toLowerCase() === 'lontara' ? LONTARA : BALI;
  return `✍️ *${cfg.label}*\n${aksara}\n\n_Catatan: ${CATATAN_EDUKASI}_`;
}
