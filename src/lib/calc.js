// Kalkulator aman tanpa eval — parser recursive descent untuk command .kalk.
// Mendukung + - * / % ^, tanda kurung, unary minus, konstanta pi/e, dan
// beberapa fungsi umum (sqrt, abs, round, floor, ceil, sin, cos, tan, log, ln).

const FUNCTIONS = {
  sqrt: Math.sqrt,
  abs: Math.abs,
  round: Math.round,
  floor: Math.floor,
  ceil: Math.ceil,
  sin: Math.sin,
  cos: Math.cos,
  tan: Math.tan,
  log: Math.log10,
  ln: Math.log,
};

const CONSTANTS = {
  pi: Math.PI,
  e: Math.E,
};

function tokenize(input) {
  const src = String(input)
    .toLowerCase()
    .replace(/×/g, '*')
    .replace(/÷/g, '/')
    .replace(/,/g, '.')
    .replace(/\s+/g, '');
  if (!src) throw new Error('Ekspresi kosong.');
  if (src.length > 300) throw new Error('Ekspresi terlalu panjang.');

  const tokens = [];
  let i = 0;
  while (i < src.length) {
    const ch = src[i];
    if (/[0-9.]/.test(ch)) {
      let j = i;
      while (j < src.length && /[0-9.]/.test(src[j])) j++;
      const raw = src.slice(i, j);
      if ((raw.match(/\./g) || []).length > 1 || raw === '.') {
        throw new Error('Angka tidak valid.');
      }
      tokens.push({ type: 'num', value: Number(raw) });
      i = j;
      continue;
    }
    if (/[a-z]/.test(ch)) {
      let j = i;
      while (j < src.length && /[a-z]/.test(src[j])) j++;
      tokens.push({ type: 'name', value: src.slice(i, j) });
      i = j;
      continue;
    }
    if ('+-*/%^()'.includes(ch)) {
      tokens.push({ type: 'op', value: ch });
      i++;
      continue;
    }
    throw new Error(`Karakter tidak didukung: ${ch}`);
  }
  return tokens;
}

export function evaluate(expression) {
  const tokens = tokenize(expression);
  let pos = 0;

  const peek = () => tokens[pos];
  const eat = (value) => {
    if (tokens[pos]?.value === value) {
      pos++;
      return true;
    }
    return false;
  };
  const expect = (value) => {
    if (!eat(value)) throw new Error(`Diharapkan "${value}".`);
  };

  function parsePrimary() {
    const token = peek();
    if (!token) throw new Error('Ekspresi belum selesai.');
    if (token.type === 'num') {
      pos++;
      return token.value;
    }
    if (token.type === 'op' && token.value === '(') {
      pos++;
      const value = parseExpression();
      expect(')');
      return value;
    }
    if (token.type === 'name') {
      pos++;
      const name = token.value;
      if (Object.hasOwn(CONSTANTS, name)) return CONSTANTS[name];
      if (!Object.hasOwn(FUNCTIONS, name)) {
        throw new Error(`Fungsi tidak dikenal: ${name}`);
      }
      expect('(');
      const arg = parseExpression();
      expect(')');
      return FUNCTIONS[name](arg);
    }
    throw new Error(`Token tidak valid: ${token.value}`);
  }

  function parseUnary() {
    if (eat('+')) return parseUnary();
    if (eat('-')) return -parseUnary();
    return parsePrimary();
  }

  function parsePower() {
    const base = parseUnary();
    if (eat('^')) return Math.pow(base, parsePower());
    return base;
  }

  function parseTerm() {
    let value = parsePower();
    while (peek()?.type === 'op' && ['*', '/', '%'].includes(peek().value)) {
      const op = tokens[pos++].value;
      const right = parsePower();
      if ((op === '/' || op === '%') && right === 0) {
        throw new Error('Tidak bisa membagi dengan nol.');
      }
      if (op === '*') value *= right;
      else if (op === '/') value /= right;
      else value %= right;
    }
    return value;
  }

  function parseExpression() {
    let value = parseTerm();
    while (peek()?.type === 'op' && ['+', '-'].includes(peek().value)) {
      const op = tokens[pos++].value;
      const right = parseTerm();
      value = op === '+' ? value + right : value - right;
    }
    return value;
  }

  const result = parseExpression();
  if (pos < tokens.length) {
    throw new Error(`Token tidak terpakai: ${tokens[pos].value}`);
  }
  if (!Number.isFinite(result)) throw new Error('Hasil tidak valid.');
  return result;
}
