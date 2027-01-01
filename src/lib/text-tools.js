// Tools teks lokal murni (tanpa jaringan): format/minify JSON, diff baris,
// uji regex, markdown → teks polos, dan ubah kapitalisasi (case converter).
// Dipakai command .json, .diff, .regex, .md, .case (khusus pengguna premium).

const MAX_DIFF_LINES = 400;
export const MAX_REGEX_MATCHES = 50;

/**
 * Parse & format ulang JSON.
 * @param {string} input
 * @param {{ minify?: boolean, indent?: number }} [opts]
 * @returns {{ ok: true, output: string, type: string } | { ok: false, error: string }}
 */
export function formatJson(input, { minify = false, indent = 2 } = {}) {
  const raw = String(input ?? '').trim();
  if (!raw) return { ok: false, error: 'Input JSON kosong.' };
  try {
    const data = JSON.parse(raw);
    const space = minify
      ? undefined
      : Math.min(Math.max(Math.round(Number(indent) || 2), 0), 8);
    const output = /** @type {string} */ (JSON.stringify(data, null, space));
    const type = data === null ? 'null' : Array.isArray(data) ? 'array' : typeof data;
    return { ok: true, output, type };
  } catch (err) {
    return { ok: false, error: `JSON tidak valid: ${/** @type {Error} */ (err).message}` };
  }
}

/**
 * Diff per baris berbasis LCS.
 * @param {string} a
 * @param {string} b
 * @returns {{
 *   ops: { type: 'same' | 'add' | 'del', text: string }[],
 *   added: number,
 *   removed: number,
 *   unchanged: number,
 *   same: boolean,
 *   truncated: boolean,
 * }}
 */
export function diffLines(a, b) {
  const toLines = (v) => String(v ?? '').replace(/\r\n?/g, '\n').split('\n');
  const leftAll = toLines(a);
  const rightAll = toLines(b);
  const truncated = leftAll.length > MAX_DIFF_LINES || rightAll.length > MAX_DIFF_LINES;
  const left = leftAll.slice(0, MAX_DIFF_LINES);
  const right = rightAll.slice(0, MAX_DIFF_LINES);
  const n = left.length;
  const m = right.length;

  const dp = Array.from({ length: n + 1 }, () => new Uint32Array(m + 1));
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      dp[i][j] =
        left[i] === right[j]
          ? dp[i + 1][j + 1] + 1
          : Math.max(dp[i + 1][j], dp[i][j + 1]);
    }
  }

  /** @type {{ type: 'same' | 'add' | 'del', text: string }[]} */
  const ops = [];
  let i = 0;
  let j = 0;
  while (i < n && j < m) {
    if (left[i] === right[j]) {
      ops.push({ type: 'same', text: left[i] });
      i++;
      j++;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      ops.push({ type: 'del', text: left[i++] });
    } else {
      ops.push({ type: 'add', text: right[j++] });
    }
  }
  while (i < n) ops.push({ type: 'del', text: left[i++] });
  while (j < m) ops.push({ type: 'add', text: right[j++] });

  const added = ops.filter((op) => op.type === 'add').length;
  const removed = ops.filter((op) => op.type === 'del').length;
  const unchanged = ops.length - added - removed;
  return { ops, added, removed, unchanged, same: added === 0 && removed === 0, truncated };
}

/**
 * Parse spesifikasi regex bentuk `/pola/flags sisa teks`.
 * @param {string} input
 * @returns {{ pattern: string, flags: string, rest: string } | null}
 */
export function parseRegexSlash(input) {
  const raw = String(input ?? '').trim();
  if (!raw.startsWith('/')) return null;
  let end = -1;
  for (let i = 1; i < raw.length; i++) {
    if (raw[i] === '\\') {
      i++;
      continue;
    }
    if (raw[i] === '/') {
      end = i;
      break;
    }
  }
  if (end < 1) return null;
  const pattern = raw.slice(1, end).replace(/\\\//g, '/');
  let j = end + 1;
  while (j < raw.length && /[a-z]/i.test(raw[j])) j++;
  const flags = raw.slice(end + 1, j);
  if (!/^[dgimsuvy]*$/.test(flags)) return null;
  return { pattern, flags, rest: raw.slice(j).trim() };
}

/**
 * Jalankan regex dan kumpulkan hasil (default global, dibatasi).
 * @param {string} pattern
 * @param {string} flags
 * @param {string} text
 * @param {{ limit?: number }} [opts]
 */
export function runRegex(pattern, flags, text, { limit = 20 } = {}) {
  const src = String(pattern ?? '');
  if (!src) return { ok: /** @type {const} */ (false), error: 'Pola regex kosong.' };
  const fl = String(flags ?? '');
  if (!/^[dgimsuvy]*$/.test(fl)) {
    return { ok: /** @type {const} */ (false), error: `Flags tidak valid: ${fl}` };
  }
  const max = Math.min(Math.max(1, Math.round(Number(limit) || 20)), MAX_REGEX_MATCHES);
  /** @type {RegExp} */
  let re;
  try {
    re = new RegExp(src, fl.includes('g') ? fl : `${fl}g`);
  } catch (err) {
    return {
      ok: /** @type {const} */ (false),
      error: `Regex tidak valid: ${/** @type {Error} */ (err).message}`,
    };
  }
  const subject = String(text ?? '');
  /** @type {{ text: string, index: number, end: number, groups: (string | undefined)[], named: Record<string, string | undefined> | null }[]} */
  const matches = [];
  let m;
  while ((m = re.exec(subject)) !== null) {
    matches.push({
      text: m[0],
      index: m.index,
      end: m.index + m[0].length,
      groups: m.slice(1),
      named: m.groups ? { ...m.groups } : null,
    });
    if (m[0] === '') re.lastIndex += 1;
    if (matches.length >= max) break;
    if (!re.global && !re.sticky) break;
  }
  return {
    ok: /** @type {const} */ (true),
    matches,
    flags: re.flags,
    count: matches.length,
    capped: matches.length >= max,
  };
}

/**
 * Ubah markdown sederhana menjadi teks polos (ramah WhatsApp).
 * @param {string} md
 */
export function markdownToPlain(md) {
  let t = String(md ?? '').replace(/\r\n?/g, '\n');
  t = t.replace(/```[^\n]*\n([\s\S]*?)```/g, (_, code) => String(code).replace(/\n$/, ''));
  t = t.replace(/`([^`\n]+)`/g, '$1');
  t = t.replace(
    /!\[([^\]]*)\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g,
    (_, alt, url) => (alt ? `${alt} (${url})` : url),
  );
  t = t.replace(
    /\[([^\]]+)\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g,
    (_, label, url) => (label === url ? url : `${label} (${url})`),
  );
  t = t.replace(/^\s{0,3}#{1,6}\s+/gm, '');
  t = t.replace(/^\s{0,3}>\s?/gm, '');
  t = t.replace(/^\s{0,3}([-*_])(?:\s*\1){2,}\s*$/gm, '');
  t = t.replace(/\*\*\*([^*\n]+)\*\*\*/g, '$1');
  t = t.replace(/\*\*([^*\n]+)\*\*/g, '$1');
  t = t.replace(/__([^_\n]+)__/g, '$1');
  t = t.replace(/(^|[^\w*])\*([^*\n]+)\*/g, '$1$2');
  t = t.replace(/(^|[^\w_])_([^_\n]+)_/g, '$1$2');
  t = t.replace(/~~([^~\n]+)~~/g, '$1');
  t = t.replace(/^\s{0,3}[-*+]\s+/gm, '• ');
  return t.replace(/[ \t]+$/gm, '').replace(/\n{3,}/g, '\n\n').trim();
}

export const CASE_ALIASES = {
  upper: 'upper',
  uppercase: 'upper',
  besar: 'upper',
  kapital: 'upper',
  lower: 'lower',
  lowercase: 'lower',
  kecil: 'lower',
  title: 'title',
  judul: 'title',
  sentence: 'sentence',
  kalimat: 'sentence',
  snake: 'snake',
  snake_case: 'snake',
  ular: 'snake',
  kebab: 'kebab',
  kebab_case: 'kebab',
  slug: 'kebab',
  strip: 'kebab',
  camel: 'camel',
  camelcase: 'camel',
  unta: 'camel',
  pascal: 'pascal',
  pascalcase: 'pascal',
  toggle: 'toggle',
  balik: 'toggle',
};

export const CASE_MODES = [
  'upper',
  'lower',
  'title',
  'sentence',
  'snake',
  'kebab',
  'camel',
  'pascal',
  'toggle',
];

/** Pecah teks jadi kata (menghormati camelCase dan pemisah umum). */
function splitWords(text) {
  return String(text ?? '')
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .split(/[^A-Za-z0-9\u00C0-\u024F]+/)
    .filter(Boolean);
}

const cap = (w) => (w ? w.charAt(0).toUpperCase() + w.slice(1) : w);

/**
 * Ubah kapitalisasi teks. Return null bila mode tidak dikenal.
 * @param {string} text
 * @param {string} mode
 * @returns {string | null}
 */
export function changeCase(text, mode) {
  const key = CASE_ALIASES[String(mode ?? '').trim().toLowerCase()];
  if (!key) return null;
  const raw = String(text ?? '');
  if (!raw.trim()) return '';
  const perLine = (fn) => raw.split('\n').map(fn).join('\n');
  switch (key) {
    case 'upper':
      return raw.toUpperCase();
    case 'lower':
      return raw.toLowerCase();
    case 'toggle':
      return [...raw]
        .map((ch) => (ch === ch.toUpperCase() ? ch.toLowerCase() : ch.toUpperCase()))
        .join('');
    case 'title':
      return perLine((line) =>
        splitWords(line).map((w) => cap(w.toLowerCase())).join(' '),
      );
    case 'sentence':
      return perLine((line) =>
        line
          .toLowerCase()
          .replace(/(^|[.!?]\s+)([a-z\u00C0-\u024F])/g, (_, pre, ch) => pre + ch.toUpperCase()),
      );
    case 'snake':
      return perLine((line) => splitWords(line).map((w) => w.toLowerCase()).join('_'));
    case 'kebab':
      return perLine((line) => splitWords(line).map((w) => w.toLowerCase()).join('-'));
    case 'camel':
      return perLine((line) => {
        const ws = splitWords(line).map((w) => w.toLowerCase());
        return ws.map((w, i) => (i === 0 ? w : cap(w))).join('');
      });
    case 'pascal':
      return perLine((line) =>
        splitWords(line)
          .map((w) => cap(w.toLowerCase()))
          .join(''),
      );
  }
  return null;
}
