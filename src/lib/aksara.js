// Transliterasi aksara Jawa & Sunda (lokal, tanpa jaringan).
// Latin → aksara: suku kata dasar (konsonan + sandhangan vokal), konsonan
// gugus/final memakai pangkon/pamaaeh, konsonan final ng/r/h memakai tanda
// khusus (cecak/layar/wignyan dan panyecek/panglayar/pangwisad).
// Aksara → Latin: deteksi otomatis blok Unicode, baca konsonan + sandhangan.

export const SCRIPT_LABELS = {
  jawa: 'Aksara Jawa',
  sunda: 'Aksara Sunda',
};

const SCRIPT_ALIASES = {
  jawa: 'jawa',
  jv: 'jawa',
  javanese: 'jawa',
  hanacaraka: 'jawa',
  sunda: 'sunda',
  su: 'sunda',
  sundanese: 'sunda',
};

const JAVANESE = {
  label: 'Aksara Jawa',
  consonants: {
    h: 'ꦲ',
    n: 'ꦤ',
    c: 'ꦕ',
    r: 'ꦫ',
    k: 'ꦏ',
    d: 'ꦢ',
    t: 'ꦠ',
    s: 'ꦱ',
    w: 'ꦮ',
    l: 'ꦭ',
    p: 'ꦥ',
    dh: 'ꦝ',
    j: 'ꦗ',
    y: 'ꦪ',
    ny: 'ꦚ',
    m: 'ꦩ',
    g: 'ꦒ',
    b: 'ꦧ',
    ng: 'ꦔ',
    th: 'ꦛ',
    f: 'ꦥ',
    v: 'ꦥ',
    z: 'ꦗ',
    q: 'ꦏ',
  },
  vowelSigns: {
    a: '',
    i: 'ꦶ',
    u: 'ꦸ',
    e: 'ꦼ',
    é: 'ꦺ',
    o: 'ꦺꦴ',
  },
  vowelCarrier: 'ꦲ',
  vowelLetters: null,
  finals: { ng: 'ꦁ', r: 'ꦂ', h: 'ꦃ' },
  virama: '꧀',
  digits: '꧐꧑꧒꧓꧔꧕꧖꧗꧘꧙',
  tableVowels: [
    ['a', 'ꦲ'],
    ['i', 'ꦲꦶ'],
    ['u', 'ꦲꦸ'],
    ['e', 'ꦲꦼ'],
    ['é', 'ꦲꦺ'],
    ['o', 'ꦲꦺꦴ'],
  ],
};

const SUNDANESE = {
  label: 'Aksara Sunda',
  consonants: {
    k: 'ᮊ',
    q: 'ᮋ',
    g: 'ᮌ',
    ng: 'ᮍ',
    c: 'ᮎ',
    j: 'ᮏ',
    z: 'ᮐ',
    ny: 'ᮑ',
    t: 'ᮒ',
    d: 'ᮓ',
    n: 'ᮔ',
    p: 'ᮕ',
    f: 'ᮖ',
    v: 'ᮗ',
    b: 'ᮘ',
    m: 'ᮙ',
    y: 'ᮚ',
    r: 'ᮛ',
    l: 'ᮜ',
    w: 'ᮝ',
    s: 'ᮞ',
    x: 'ᮟ',
    h: 'ᮠ',
    kh: 'ᮮ',
    sy: 'ᮯ',
  },
  vowelSigns: {
    a: '',
    i: 'ᮤ',
    u: 'ᮥ',
    é: 'ᮦ',
    o: 'ᮧ',
    e: 'ᮨ',
    eu: 'ᮩ',
  },
  vowelCarrier: '',
  vowelLetters: {
    a: 'ᮃ',
    i: 'ᮄ',
    u: 'ᮅ',
    é: 'ᮆ',
    o: 'ᮇ',
    e: 'ᮈ',
    eu: 'ᮉ',
  },
  finals: { ng: 'ᮀ', r: 'ᮁ', h: 'ᮂ' },
  virama: '᮪',
  digits: '᮰᮱᮲᮳᮴᮵᮶᮷᮸᮹',
  tableVowels: [
    ['a', 'ᮃ'],
    ['i', 'ᮄ'],
    ['u', 'ᮅ'],
    ['é', 'ᮆ'],
    ['o', 'ᮇ'],
    ['e', 'ᮈ'],
    ['eu', 'ᮉ'],
  ],
};

function scriptConfig(script) {
  return script === 'sunda' ? SUNDANESE : JAVANESE;
}

/** Normalisasi nama aksara (jawa/sunda/alias) → null bila tidak dikenal. */
export function resolveScript(input) {
  const key = String(input ?? '').trim().toLowerCase();
  return SCRIPT_ALIASES[key] || null;
}

/** Deteksi aksara dari teks (blok Unicode Jawa/Sunda). */
export function detectScript(text) {
  for (const ch of String(text ?? '')) {
    const cp = ch.codePointAt(0) || 0;
    if (cp >= 0xa980 && cp <= 0xa9df) return 'jawa';
    if (cp >= 0x1b80 && cp <= 0x1bbf) return 'sunda';
  }
  return null;
}

function renderWord(wordRaw, script) {
  const cfg = scriptConfig(script);
  const isSunda = script === 'sunda';
  const word = wordRaw
    .toLowerCase()
    .replace(/x/g, 'ks')
    .replace(/è/g, 'é')
    .replace(/ê/g, 'e');
  const consKeys = Object.keys(cfg.consonants).sort((a, b) => b.length - a.length);
  /** @type {{ type: string, key?: string, value?: string }[]} */
  const tokens = [];
  let i = 0;
  while (i < word.length) {
    let matched = false;
    for (const ck of consKeys) {
      if (word.startsWith(ck, i)) {
        tokens.push({ type: 'cons', key: ck, value: cfg.consonants[ck] });
        i += ck.length;
        matched = true;
        break;
      }
    }
    if (matched) continue;
    if (isSunda && word.startsWith('eu', i)) {
      tokens.push({ type: 'vowel', key: 'eu' });
      i += 2;
      continue;
    }
    const ch = word[i];
    if (Object.prototype.hasOwnProperty.call(cfg.vowelSigns, ch)) {
      tokens.push({ type: 'vowel', key: ch });
      i++;
      continue;
    }
    tokens.push({ type: 'other', value: ch });
    i++;
  }

  let out = '';
  for (let t = 0; t < tokens.length; t++) {
    const tok = tokens[t];
    if (tok.type === 'other') {
      out += tok.value || '';
      continue;
    }
    if (tok.type === 'vowel') {
      const key = tok.key || 'a';
      out += isSunda
        ? /** @type {Record<string, string>} */ (cfg.vowelLetters)[key]
        : `${cfg.vowelCarrier}${cfg.vowelSigns[key] || ''}`;
      continue;
    }
    const next = tokens[t + 1];
    if (next && next.type === 'vowel') {
      out += `${tok.value || ''}${cfg.vowelSigns[next.key || 'a'] || ''}`;
      t++;
      continue;
    }
    if (tok.key && cfg.finals[tok.key]) {
      out += cfg.finals[tok.key];
      continue;
    }
    out += `${tok.value || ''}${cfg.virama}`;
  }
  return out;
}

/** Transliterasi Latin → aksara Jawa/Sunda. */
export function toAksara(text, script = 'jawa') {
  const target = resolveScript(script);
  if (!target) return String(text ?? '');
  const cfg = scriptConfig(target);
  const raw = String(text ?? '');
  let out = '';
  let i = 0;
  while (i < raw.length) {
    const ch = raw[i];
    if (/[a-zA-ZéèêÉÈÊ]/.test(ch)) {
      let j = i;
      while (j < raw.length && /[a-zA-ZéèêÉÈÊ]/.test(raw[j])) j++;
      out += renderWord(raw.slice(i, j), target);
      i = j;
    } else if (/[0-9]/.test(ch)) {
      out += cfg.digits[Number(ch)];
      i++;
    } else {
      out += ch;
      i++;
    }
  }
  return out;
}

// ---------------------------------------------------------------------------
// Aksara → Latin
// ---------------------------------------------------------------------------

const JAVANESE_REV_CONS = {
  'ꦏ': 'k',
  'ꦒ': 'g',
  'ꦕ': 'c',
  'ꦗ': 'j',
  'ꦚ': 'ny',
  'ꦛ': 'th',
  'ꦠ': 't',
  'ꦢ': 'd',
  'ꦤ': 'n',
  'ꦥ': 'p',
  'ꦧ': 'b',
  'ꦩ': 'm',
  'ꦪ': 'y',
  'ꦫ': 'r',
  'ꦭ': 'l',
  'ꦮ': 'w',
  'ꦱ': 's',
  'ꦔ': 'ng',
  'ꦝ': 'dh',
};

const JAVANESE_REV_INDEP = {
  'ꦄ': 'a',
  'ꦅ': 'i',
  'ꦆ': 'i',
  'ꦇ': 'i',
  'ꦈ': 'u',
  'ꦉ': 're',
  'ꦊ': 'le',
  'ꦌ': 'e',
  'ꦍ': 'ai',
  'ꦎ': 'o',
};

const JAVANESE_REV_SIGNS = {
  'ꦶ': 'i',
  'ꦷ': 'i',
  'ꦸ': 'u',
  'ꦹ': 'u',
  'ꦺ': 'é',
  'ꦴ': 'a',
  'ꦻ': 'ai',
  'ꦼ': 'e',
  'ꦽ': 'r',
  'ꦾ': 'l',
  'ꦿ': 'ra',
  '꦳': '',
};

const SUNDANESE_REV_CONS = {
  'ᮊ': 'k',
  'ᮋ': 'q',
  'ᮌ': 'g',
  'ᮍ': 'ng',
  'ᮎ': 'c',
  'ᮏ': 'j',
  'ᮐ': 'z',
  'ᮑ': 'ny',
  'ᮒ': 't',
  'ᮓ': 'd',
  'ᮔ': 'n',
  'ᮕ': 'p',
  'ᮖ': 'f',
  'ᮗ': 'v',
  'ᮘ': 'b',
  'ᮙ': 'm',
  'ᮚ': 'y',
  'ᮛ': 'r',
  'ᮜ': 'l',
  'ᮝ': 'w',
  'ᮞ': 's',
  'ᮟ': 'x',
  'ᮠ': 'h',
  'ᮮ': 'kh',
  'ᮯ': 'sy',
  'ᮻ': 'reu',
  'ᮼ': 'leu',
};

const SUNDANESE_REV_INDEP = {
  'ᮃ': 'a',
  'ᮄ': 'i',
  'ᮅ': 'u',
  'ᮆ': 'é',
  'ᮇ': 'o',
  'ᮈ': 'e',
  'ᮉ': 'eu',
};

const SUNDANESE_REV_SIGNS = {
  'ᮤ': 'i',
  'ᮥ': 'u',
  'ᮦ': 'é',
  'ᮧ': 'o',
  'ᮨ': 'e',
  'ᮩ': 'eu',
};

/** Baca sandhangan vokal mulai dari indeks i (tangani taling+tarung = o). */
function readSign(signs, chars, i) {
  const ch = chars[i];
  if (ch === 'ꦺ' && chars[i + 1] === 'ꦴ') return { value: 'o', len: 2 };
  const val = signs[ch];
  if (val !== undefined) return { value: val, len: 1 };
  return null;
}

function reverseWith(chars, rev) {
  const { cons, indep, signs, finals, virama, digits } = rev;
  let out = '';
  for (let i = 0; i < chars.length; i++) {
    const ch = chars[i];
    if (ch in cons) {
      const base = cons[ch];
      const sign = readSign(signs, chars, i + 1);
      if (sign) {
        out += base + sign.value;
        i += sign.len;
        continue;
      }
      if (chars[i + 1] === virama) {
        out += base;
        i++;
        continue;
      }
      out += `${base}a`;
      continue;
    }
    if (ch in indep) {
      out += indep[ch];
      const sign = readSign(signs, chars, i + 1);
      if (sign) {
        out += sign.value;
        i += sign.len;
      }
      continue;
    }
    if (finals[ch] !== undefined) {
      out += finals[ch];
      continue;
    }
    const sign = readSign(signs, chars, i);
    if (sign) {
      out += sign.value;
      i += sign.len - 1;
      continue;
    }
    if (digits[ch] !== undefined) {
      out += digits[ch];
      continue;
    }
    out += ch;
  }
  return out;
}

function javaneseToLatin(text) {
  const chars = [...String(text ?? '')];
  let out = '';
  for (let i = 0; i < chars.length; i++) {
    const ch = chars[i];
    if (ch === 'ꦲ') {
      const prev = chars[i - 1];
      const prevCp = prev ? prev.codePointAt(0) || 0 : 0;
      const prevIsScript = prevCp >= 0xa980 && prevCp <= 0xa9df;
      const sign = readSign(JAVANESE_REV_SIGNS, chars, i + 1);
      if (sign) {
        out += prevIsScript ? `h${sign.value}` : sign.value;
        i += sign.len;
      } else if (chars[i + 1] === '꧀') {
        out += 'h';
        i++;
      } else {
        out += prevIsScript ? 'ha' : 'a';
      }
      continue;
    }
    if (ch in JAVANESE_REV_CONS) {
      const base = JAVANESE_REV_CONS[ch];
      const sign = readSign(JAVANESE_REV_SIGNS, chars, i + 1);
      if (sign) {
        out += base + sign.value;
        i += sign.len;
        continue;
      }
      if (chars[i + 1] === '꧀') {
        out += base;
        i++;
        continue;
      }
      out += `${base}a`;
      continue;
    }
    if (ch in JAVANESE_REV_INDEP) {
      out += JAVANESE_REV_INDEP[ch];
      continue;
    }
    if (ch === 'ꦁ') {
      out += 'ng';
      continue;
    }
    if (ch === 'ꦂ') {
      out += 'r';
      continue;
    }
    if (ch === 'ꦃ') {
      out += 'h';
      continue;
    }
    if (ch === '꧀') continue;
    const sign = readSign(JAVANESE_REV_SIGNS, chars, i);
    if (sign) {
      out += sign.value;
      i += sign.len - 1;
      continue;
    }
    const digit = '꧐꧑꧒꧓꧔꧕꧖꧗꧘꧙'.indexOf(ch);
    if (digit >= 0) {
      out += String(digit);
      continue;
    }
    out += ch;
  }
  return out;
}

function sundaneseToLatin(text) {
  const chars = [...String(text ?? '')];
  const rev = {
    cons: SUNDANESE_REV_CONS,
    indep: SUNDANESE_REV_INDEP,
    signs: SUNDANESE_REV_SIGNS,
    finals: { 'ᮀ': 'ng', 'ᮁ': 'r', 'ᮂ': 'h' },
    virama: '᮪',
    digits: Object.fromEntries(
      [...'᮰᮱᮲᮳᮴᮵᮶᮷᮸᮹'].map((ch, i) => [ch, String(i)]),
    ),
  };
  // Virama varian (U+1BAB) juga dianggap pemutus vokal.
  const cleaned = chars.map((ch) => (ch === '᮫' ? '᮪' : ch));
  return reverseWith(cleaned, rev);
}

/** Transliterasi aksara Jawa/Sunda → Latin (script opsional, auto-deteksi). */
export function fromAksara(text, script = null) {
  const target = script ? resolveScript(script) : detectScript(text);
  if (target === 'jawa') return javaneseToLatin(text);
  if (target === 'sunda') return sundaneseToLatin(text);
  return String(text ?? '');
}

/** Data peta karakter ringkas untuk command .aksara peta. */
export function getAksaraTable(script = 'jawa') {
  const target = resolveScript(script) || 'jawa';
  const cfg = scriptConfig(target);
  const seenChar = new Set();
  const consonants = [];
  for (const [latin, char] of Object.entries(cfg.consonants)) {
    if (seenChar.has(char)) continue;
    seenChar.add(char);
    consonants.push({ latin, char });
  }
  return {
    script: target,
    label: cfg.label,
    consonants,
    vowels: cfg.tableVowels.map(([latin, char]) => ({ latin, char })),
    finals: Object.entries(cfg.finals).map(([latin, char]) => ({ latin, char })),
  };
}
