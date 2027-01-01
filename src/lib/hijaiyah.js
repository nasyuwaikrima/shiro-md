// Transliterasi Latin → Hijaiyah lokal (tanpa jaringan): huruf Arab +
// harakat (fathah/kasrah/dhammah), sukun untuk konsonan akhir, digraf
// kh/sy/ng/ny, huruf khas p/g/v (پ غ ڤ), dan angka Arab-Indi.
// Dipakai command .hijaiyah / .arab.

export const HIJAIYAH_CONSONANTS = {
  b: 'ب',
  c: 'چ',
  d: 'د',
  f: 'ف',
  g: 'غ',
  h: 'ه',
  j: 'ج',
  k: 'ك',
  l: 'ل',
  m: 'م',
  n: 'ن',
  p: 'پ',
  q: 'ق',
  r: 'ر',
  s: 'س',
  t: 'ت',
  v: 'ڤ',
  w: 'و',
  y: 'ي',
  z: 'ز',
  kh: 'خ',
  sy: 'ش',
  ng: 'ڭ',
  ny: 'ڽ',
  th: 'ث',
};

const HIJAIYAH_DIGRAPHS = ['kh', 'sy', 'ng', 'ny', 'th'];

const VOWEL_SIGNS = {
  a: '\u064E',
  i: '\u0650',
  u: '\u064F',
  e: '\u064E',
  é: '\u064E',
};

const SUKUN = '\u0652';
export const HIJAIYAH_DIGITS = '٠١٢٣٤٥٦٧٨٩';

const VOWEL_STANDALONE = {
  a: 'اَ',
  i: 'اِ',
  u: 'اُ',
  e: 'اَ',
  é: 'اَ',
  o: 'اُو',
};

function norm(wordRaw) {
  return String(wordRaw ?? '')
    .toLowerCase()
    .replace(/x/g, 'ks')
    .replace(/è/g, 'é')
    .replace(/ê/g, 'e');
}

/** Transliterasi satu kata Latin → Hijaiyah. */
export function transliterateWord(wordRaw) {
  const word = norm(wordRaw);
  /** @type {{ type: 'cons' | 'vowel', key: string }[]} */
  const tokens = [];
  let i = 0;
  while (i < word.length) {
    let matched = false;
    for (const dig of HIJAIYAH_DIGRAPHS) {
      if (word.startsWith(dig, i)) {
        tokens.push({ type: 'cons', key: dig });
        i += dig.length;
        matched = true;
        break;
      }
    }
    if (matched) continue;
    const ch = word[i];
    if (HIJAIYAH_CONSONANTS[ch]) {
      tokens.push({ type: 'cons', key: ch });
      i++;
      continue;
    }
    if (ch === 'o') {
      tokens.push({ type: 'vowel', key: 'o' });
      i++;
      continue;
    }
    if (VOWEL_SIGNS[ch]) {
      tokens.push({ type: 'vowel', key: ch });
      i++;
      continue;
    }
    tokens.push({ type: 'vowel', key: 'a' });
    i++;
  }

  let out = '';
  for (let t = 0; t < tokens.length; t++) {
    const tok = tokens[t];
    if (tok.type === 'vowel') {
      const key = tok.key;
      out += VOWEL_STANDALONE[key] || 'اَ';
      continue;
    }
    const next = tokens[t + 1];
    const base = HIJAIYAH_CONSONANTS[tok.key];
    if (next && next.type === 'vowel') {
      if (next.key === 'o') {
        out += `${base}\u064Fو`;
      } else {
        out += base + VOWEL_SIGNS[next.key];
      }
      t++;
      continue;
    }
    out += base + SUKUN;
  }
  return out;
}

/** Transliterasi teks bebas: huruf Latin → Hijaiyah, angka → Arab-Indi. */
export function toHijaiyah(text) {
  const raw = String(text ?? '');
  let out = '';
  let i = 0;
  while (i < raw.length) {
    const ch = raw[i];
    if (/[a-zA-ZéèêÉÈÊ]/.test(ch)) {
      let j = i;
      while (j < raw.length && /[a-zA-ZéèêÉÈÊ]/.test(raw[j])) j++;
      out += transliterateWord(raw.slice(i, j));
      i = j;
    } else if (/[0-9]/.test(ch)) {
      out += HIJAIYAH_DIGITS[Number(ch)];
      i++;
    } else {
      out += ch;
      i++;
    }
  }
  return out;
}

/** Data peta karakter untuk command .hijaiyah peta. */
export function getHijaiyahTable() {
  const seen = new Set();
  const consonants = [];
  for (const [latin, char] of Object.entries(HIJAIYAH_CONSONANTS)) {
    if (seen.has(char)) continue;
    seen.add(char);
    consonants.push({ latin, char });
  }
  return {
    label: 'Hijaiyah',
    consonants,
    vowels: [
      { latin: 'a', char: 'اَ' },
      { latin: 'i', char: 'اِ' },
      { latin: 'u', char: 'اُ' },
      { latin: 'o', char: 'اُو' },
      { latin: 'akhiran', char: `konsonan + ${SUKUN}` },
    ],
    digits: HIJAIYAH_DIGITS,
  };
}
