// Devkit3: 9 fitur generator & parser developer (katalog #437-#445) untuk
// command dev bot: generator .gitignore per stack (#437), Dockerfile
// multi-stage dari package.json (#438), konverter curl → fetch/http.request
// (#439), generator robots.txt & sitemap.xml (#440), validator HTML/CSS dasar
// (#441), konverter JSON → TypeScript interface (#442), konverter JSON ↔
// query string dot/array (#443), generator slug URL (#444), dan inspektur URL
// (#445). Semua fungsi murni (stateless), tanpa jaringan, tanpa dependensi.
// Dipakai command .gitignore, .dockerfile, .curl, .robots, .sitemap, .htmlcek,
// .csscek, .jsonkets, .qs, .slug, dan .urlinspeksi.

/** Kunci stack yang punya template .gitignore (#437). */
export const STACK_GITIGNORE = [
  'node', 'python', 'go', 'rust', 'java', 'laravel', 'flutter', 'react', 'vite', 'android',
];

/** @type {Record<string, string | undefined>} Nama lain stack → kunci template (#437). */
const ALIAS_STACK = { nodejs: 'node', py: 'python', python3: 'python', golang: 'go', 'react/vite': 'react' };

const REACT_VITE_GITIGNORE = [
  '# React / Vite',
  'node_modules/',
  'dist/',
  'dist-ssr/',
  'build/',
  'coverage/',
  '.vite/',
  '.env',
  '.env.local',
  '*.local',
  'npm-debug.log*',
  'yarn-error.log*',
  '.DS_Store',
].join('\n');

/** @type {Record<string, string | undefined>} Isi .gitignore per stack (#437). */
const GITIGNORE_TEMPLATE = {
  node: [
    '# Node.js',
    'node_modules/',
    'npm-debug.log*',
    'yarn-debug.log*',
    'yarn-error.log*',
    'pnpm-debug.log*',
    '.env',
    '.env.*',
    '!.env.example',
    'dist/',
    'build/',
    'coverage/',
    '.cache/',
    '.DS_Store',
  ].join('\n'),
  python: [
    '# Python',
    '__pycache__/',
    '*.py[cod]',
    '*.egg-info/',
    '.eggs/',
    'dist/',
    'build/',
    '.venv/',
    'venv/',
    '.env',
    '.pytest_cache/',
    '.mypy_cache/',
    '.ruff_cache/',
    '.coverage',
    'htmlcov/',
    '.DS_Store',
  ].join('\n'),
  go: [
    '# Go',
    'bin/',
    '*.exe',
    '*.exe~',
    '*.dll',
    '*.so',
    '*.dylib',
    '*.test',
    '*.out',
    'vendor/',
    '.DS_Store',
  ].join('\n'),
  rust: [
    '# Rust',
    '/target/',
    '**/*.rs.bk',
    '.DS_Store',
  ].join('\n'),
  java: [
    '# Java',
    '*.class',
    '*.jar',
    '*.war',
    '*.ear',
    'target/',
    'build/',
    'out/',
    '.gradle/',
    '.idea/',
    '*.iml',
    '.DS_Store',
  ].join('\n'),
  laravel: [
    '# Laravel',
    '/vendor/',
    'node_modules/',
    '.env',
    '.env.backup',
    '.phpunit.result.cache',
    'storage/*.key',
    'Homestead.json',
    'Homestead.yaml',
    'npm-debug.log',
    'yarn-error.log',
    '.DS_Store',
  ].join('\n'),
  flutter: [
    '# Flutter / Dart',
    '.dart_tool/',
    '.flutter-plugins',
    '.flutter-plugins-dependencies',
    '.packages',
    'build/',
    '*.iml',
    'ios/Pods/',
    'android/.gradle/',
    'android/local.properties',
    '.DS_Store',
  ].join('\n'),
  react: REACT_VITE_GITIGNORE,
  vite: REACT_VITE_GITIGNORE,
  android: [
    '# Android',
    '*.apk',
    '*.aab',
    '*.ap_',
    '*.dex',
    'build/',
    '.gradle/',
    'local.properties',
    '.idea/',
    '*.iml',
    'captures/',
    '.externalNativeBuild/',
    '.cxx/',
    '.DS_Store',
  ].join('\n'),
};

// --- helper kecil bersama ---

/** @param {unknown} teks @param {string} nama @returns {string} */
function cekTeks(teks, nama) {
  const s = String(teks ?? '').trim();
  if (!s) throw new Error(`${nama} tidak boleh kosong.`);
  return s;
}

/** @param {unknown} nilai @param {string} nama @param {number} min @param {number} max @returns {number} */
function cekInt(nilai, nama, min, max) {
  const n = Number(nilai);
  if (!Number.isInteger(n) || n < min || n > max) throw new Error(`${nama} harus bilangan bulat ${min}-${max}.`);
  return n;
}

/** @param {string} teks @param {string} pesan @returns {URL} */
function parseUrlAman(teks, pesan) {
  try {
    return new URL(teks);
  } catch {
    throw new Error(pesan);
  }
}

/** @param {string} s @returns {string} */
function potongTeks(s) {
  return s.length > 40 ? `${s.slice(0, 40)}…` : s;
}

// --- #437 generator .gitignore per stack ---

/**
 * Hasilkan isi file .gitignore untuk sebuah stack.
 * @param {string} stack Nama stack (node, python, go, rust, java, laravel, flutter, react, vite, android).
 * @returns {string} Isi .gitignore lengkap dengan baris baru di akhir.
 */
export function gitignoreBuat(stack) {
  const k = String(stack ?? '').trim().toLowerCase();
  const kunci = ALIAS_STACK[k] ?? k;
  const isi = GITIGNORE_TEMPLATE[kunci];
  if (isi === undefined) {
    throw new Error(`Stack "${String(stack ?? '')}" tidak dikenal. Pilihan: ${STACK_GITIGNORE.join(', ')}.`);
  }
  return `# .gitignore stack ${kunci} — dibuat devkit3 (#437)\n\n${isi}\n`;
}

// --- #438 generator Dockerfile dari package.json ---

/**
 * @typedef {{ manajer?: 'npm'|'pnpm'|'yarn', nodeVersi?: string, port?: number }} OpsiDockerfile
 */

/** @type {Record<string, string>} Baris COPY lockfile per manajer paket. */
const COPY_LOCK = {
  npm: 'COPY package.json package-lock.json* ./',
  pnpm: 'COPY package.json pnpm-lock.yaml* ./',
  yarn: 'COPY package.json yarn.lock* ./',
};

/** @type {Record<string, string>} Perintah install per manajer paket. */
const INSTALL_PERINTAH = {
  npm: 'npm install',
  pnpm: 'corepack enable && pnpm install',
  yarn: 'yarn install',
};

/** @param {Record<string, unknown>} pkg @param {string} kunci @returns {number} */
function hitungDep(pkg, kunci) {
  const isi = pkg[kunci];
  if (typeof isi !== 'object' || isi === null || Array.isArray(isi)) return 0;
  return Object.keys(/** @type {Record<string, unknown>} */ (isi)).length;
}

/**
 * Hasilkan Dockerfile multi-stage sederhana dari isi package.json:
 * stage deps (install), stage build (hanya bila ada scripts.build), lalu runner.
 * @param {string} pkgJsonString Isi package.json (teks JSON).
 * @param {OpsiDockerfile} [opts] manajer paket (default npm), versi image node (default 20-alpine), port EXPOSE (default 3000).
 * @returns {string} Isi Dockerfile lengkap dengan baris baru di akhir.
 */
export function dockerfileBuat(pkgJsonString, opts = {}) {
  const teks = cekTeks(pkgJsonString, 'Isi package.json');
  let data;
  try {
    data = JSON.parse(teks);
  } catch (e) {
    throw new Error(`package.json bukan JSON valid: ${e.message}`);
  }
  if (typeof data !== 'object' || data === null || Array.isArray(data)) {
    throw new Error('package.json harus berupa objek JSON.');
  }
  const pkg = /** @type {Record<string, unknown>} */ (data);
  const manajer = String(opts.manajer ?? 'npm');
  if (manajer !== 'npm' && manajer !== 'pnpm' && manajer !== 'yarn') {
    throw new Error(`Manajer paket "${manajer}" tidak dikenal. Pilihan: npm, pnpm, yarn.`);
  }
  const nodeVersi = String(opts.nodeVersi ?? '20-alpine').trim();
  if (!nodeVersi || /\s/.test(nodeVersi)) throw new Error('Versi Node tidak valid (contoh: 20-alpine atau 22).');
  const port = cekInt(opts.port ?? 3000, 'Port', 1, 65535);

  const scripts = typeof pkg.scripts === 'object' && pkg.scripts !== null && !Array.isArray(pkg.scripts)
    ? /** @type {Record<string, unknown>} */ (pkg.scripts)
    : {};
  const adaBuild = typeof scripts.build === 'string' && scripts.build.trim() !== '';
  const adaStart = typeof scripts.start === 'string' && scripts.start.trim() !== '';
  const jumlahDep = hitungDep(pkg, 'dependencies') + hitungDep(pkg, 'devDependencies');
  const nama = typeof pkg.name === 'string' && pkg.name.trim() !== '' ? pkg.name.trim() : 'aplikasi';

  /** @type {string[]} */
  const baris = [
    `# Dockerfile untuk "${nama}" — dibuat otomatis devkit3 (#438)`,
    `# Manajer paket: ${manajer} • dependensi: ${jumlahDep} • build script: ${adaBuild ? 'ada' : 'tidak ada'} • port: ${port}`,
    '',
    `FROM node:${nodeVersi} AS deps`,
    'WORKDIR /app',
    COPY_LOCK[manajer],
    `RUN ${INSTALL_PERINTAH[manajer]}`,
    '',
  ];
  if (adaBuild) {
    baris.push(
      `FROM node:${nodeVersi} AS build`,
      'WORKDIR /app',
      'COPY --from=deps /app/node_modules ./node_modules',
      'COPY . .',
      `RUN ${manajer} run build`,
      '',
    );
  }
  baris.push(
    `FROM node:${nodeVersi}`,
    'WORKDIR /app',
    'ENV NODE_ENV=production',
    'COPY --from=deps /app/node_modules ./node_modules',
  );
  if (adaBuild) {
    baris.push('COPY --from=build /app/dist ./dist', 'COPY package.json ./');
  } else {
    baris.push('COPY . .');
  }
  baris.push(`EXPOSE ${port}`, adaStart ? `CMD ["${manajer}", "start"]` : 'CMD ["node", "index.js"]');
  return `${baris.join('\n')}\n`;
}

// --- #439 konverter curl → fetch / http.request ---

/** @param {string} s @returns {string[]} */
function tokenCurl(s) {
  const tokens = [];
  let kini = '';
  let kutip = '';
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (kutip) {
      if (ch === '\\' && (s[i + 1] === kutip || s[i + 1] === '\\')) {
        kini += s[i + 1];
        i++;
      } else if (ch === kutip) kutip = '';
      else kini += ch;
    } else if (ch === '"' || ch === "'") kutip = ch;
    else if (ch === ' ' || ch === '\t') {
      if (kini !== '') {
        tokens.push(kini);
        kini = '';
      }
    } else kini += ch;
  }
  if (kutip) throw new Error('Tanda kutip pada perintah curl tidak ditutup.');
  if (kini !== '') tokens.push(kini);
  return tokens;
}

/** @param {string} curlString @returns {{ url: string, method: string, headers: Array<[string, string]>, body: string | null }} */
function parseCurl(curlString) {
  const mentah = cekTeks(curlString, 'Perintah curl').replace(/\\\r?\n\s*/g, ' ');
  const tokens = tokenCurl(mentah);
  if (tokens[0].toLowerCase() !== 'curl') {
    throw new Error('Perintah harus diawali "curl". Contoh: curl https://api.contoh.com.');
  }
  /** @type {Record<string, string | undefined>} */
  const FLAG = {
    '-X': 'method', '--request': 'method', '-H': 'header', '--header': 'header',
    '-d': 'data', '--data': 'data', '--data-raw': 'data', '--data-binary': 'data', '--url': 'url',
  };
  let url = '';
  let method = '';
  /** @type {Array<[string, string]>} */
  const headers = [];
  /** @type {string[]} */
  const dataParts = [];
  for (let i = 1; i < tokens.length; i++) {
    const t = tokens[i];
    if (!t.startsWith('-') || t === '-') {
      if (url) throw new Error('Perintah curl hanya boleh punya satu URL.');
      url = t;
      continue;
    }
    let flag = t;
    let sisa = '';
    if (t.startsWith('--')) {
      const eq = t.indexOf('=');
      if (eq !== -1) {
        flag = t.slice(0, eq);
        sisa = t.slice(eq + 1);
      }
    } else {
      const dua = t.slice(0, 2);
      if (FLAG[dua] !== undefined && t.length > 2) {
        flag = dua;
        sisa = t.slice(2);
      }
    }
    const kunci = FLAG[flag];
    if (kunci === undefined) {
      throw new Error(`Flag curl "${flag}" tidak didukung. Yang didukung: -X/--request, -H/--header, -d/--data/--data-raw/--data-binary, --url.`);
    }
    let nilai = sisa;
    if (nilai === '') {
      i++;
      if (i >= tokens.length) throw new Error(`Flag "${flag}" butuh nilai.`);
      nilai = tokens[i];
    }
    if (kunci === 'url') {
      if (url) throw new Error('Perintah curl hanya boleh punya satu URL.');
      url = nilai;
    } else if (kunci === 'method') {
      method = nilai.toUpperCase();
    } else if (kunci === 'header') {
      const idx = nilai.indexOf(':');
      if (idx <= 0) throw new Error(`Header curl tidak valid: "${nilai}" (pakai format "Nama: nilai").`);
      headers.push([nilai.slice(0, idx).trim(), nilai.slice(idx + 1).trim()]);
    } else {
      dataParts.push(nilai);
    }
  }
  if (!url) throw new Error('URL tidak ditemukan dalam perintah curl. Contoh: curl https://api.contoh.com.');
  if (method && !/^[A-Z]+$/.test(method)) throw new Error(`Method HTTP tidak valid: "${method}".`);
  if (!method) method = dataParts.length > 0 ? 'POST' : 'GET';
  const body = dataParts.length > 0 ? dataParts.join('&') : null;
  return { url, method, headers, body };
}

/** @param {string} s @returns {string} Amankan string untuk kutip tunggal JS. */
function jsString(s) {
  return s.replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/\n/g, '\\n').replace(/\r/g, '\\r').replace(/\t/g, '\\t');
}

/** @param {string} body @returns {string} Ekspresi JS untuk body: JSON.stringify(...) bila JSON, selain itu string kutip. */
function ekspresiBody(body) {
  try {
    const parsed = JSON.parse(body);
    if (typeof parsed === 'object' && parsed !== null) return `JSON.stringify(${JSON.stringify(parsed)})`;
  } catch {
    // bukan JSON — jatuh ke bentuk string
  }
  return `'${jsString(body)}'`;
}

/**
 * Konversi perintah curl menjadi kode JS siap tempel: fetch (browser/Node 18+)
 * atau http.request/https.request Node. Content-Type otomatis
 * application/x-www-form-urlencoded bila ada body dan header Content-Type tak diisi.
 * @param {string} curlString Perintah curl lengkap (boleh multi-baris pakai "\").
 * @param {'fetch'|'node'} target Bentuk kode keluaran.
 * @returns {string} Kode JS satu blok tanpa baris baru di akhir.
 */
export function curlKonvert(curlString, target) {
  const bentuk = String(target ?? '').trim().toLowerCase();
  if (bentuk !== 'fetch' && bentuk !== 'node') {
    throw new Error(`Target "${String(target ?? '')}" tidak dikenal. Pilihan: fetch, node.`);
  }
  const c = parseCurl(curlString);
  const urlTeks = /^https?:\/\//i.test(c.url) ? c.url : `http://${c.url}`;
  const u = parseUrlAman(urlTeks, `URL curl tidak valid: "${c.url}".`);
  const headers = [...c.headers];
  if (c.body !== null && !headers.some(([k]) => k.toLowerCase() === 'content-type')) {
    headers.push(['Content-Type', 'application/x-www-form-urlencoded']);
  }
  const teksHeader = headers.map(([k, v]) => `    '${jsString(k)}': '${jsString(v)}',`).join('\n');
  const isiHeader = headers.length === 0 ? '{}' : `{\n${teksHeader}\n  }`;
  if (bentuk === 'fetch') {
    /** @type {string[]} */
    const opsi = [];
    if (c.method !== 'GET') opsi.push(`  method: '${c.method}',`);
    if (headers.length > 0) opsi.push('  headers: {', teksHeader, '  },');
    if (c.body !== null) opsi.push(`  body: ${ekspresiBody(c.body)},`);
    const baris = opsi.length === 0
      ? [`const res = await fetch('${jsString(u.href)}');`]
      : [`const res = await fetch('${jsString(u.href)}', {`, ...opsi, '});'];
    baris.push("if (!res.ok) throw new Error('HTTP ' + res.status);", 'const data = await res.text();', 'console.log(data);');
    return baris.join('\n');
  }
  const modul = u.protocol === 'https:' ? 'https' : 'http';
  const port = u.port === '' ? (u.protocol === 'https:' ? 443 : 80) : Number(u.port);
  /** @type {string[]} */
  const baris = [
    `import ${modul} from 'node:${modul}';`,
    '',
    'const opsi = {',
    `  hostname: '${jsString(u.hostname)}',`,
    `  port: ${port},`,
    `  path: '${jsString(u.pathname + u.search)}',`,
    `  method: '${c.method}',`,
    `  headers: ${isiHeader},`,
    '};',
    `const req = ${modul}.request(opsi, (res) => {`,
    "  let data = '';",
    "  res.on('data', (c) => { data += c; });",
    "  res.on('end', () => console.log(data));",
    '});',
  ];
  if (c.body !== null) baris.push(`req.write(${ekspresiBody(c.body)});`);
  baris.push('req.end();');
  return baris.join('\n');
}

// --- #440 generator robots.txt & sitemap.xml ---

/**
 * @typedef {{ allow?: string[], disallow?: string[], sitemap?: string, crawlDelay?: number }} OpsiRobots
 */

/** @param {unknown} daftar @param {string} nama @returns {string[]} */
function cekDaftarPath(daftar, nama) {
  if (daftar === undefined || daftar === null) return [];
  if (!Array.isArray(daftar)) throw new Error(`Daftar ${nama} harus berupa array string.`);
  return daftar.map((p) => {
    const s = String(p ?? '').trim();
    if (!s) throw new Error(`Path ${nama} tidak boleh ada yang kosong.`);
    if (!s.startsWith('/')) throw new Error(`Path ${nama} harus diawali "/": "${s}".`);
    return s;
  });
}

/** @param {string} url @param {string} nama @returns {string} */
function cekUrlHttp(url, nama) {
  const u = parseUrlAman(url, `${nama} tidak valid: "${url}". Pakai URL lengkap dengan http:// atau https://.`);
  if (u.protocol !== 'http:' && u.protocol !== 'https:') {
    throw new Error(`${nama} harus pakai http:// atau https://: "${url}".`);
  }
  return url;
}

/**
 * Hasilkan robots.txt: User-agent: * + crawl-delay + aturan Allow/Disallow + Sitemap.
 * @param {OpsiRobots} [opsi] allow/disallow array path (diawali "/"), sitemap URL, crawlDelay detik 1-86400.
 * @returns {string} Isi robots.txt lengkap dengan baris baru di akhir.
 */
export function robotsBuat(opsi = {}) {
  const o = opsi ?? {};
  const allow = cekDaftarPath(o.allow, 'allow');
  const disallow = cekDaftarPath(o.disallow, 'disallow');
  let sitemap = '';
  if (o.sitemap !== undefined && o.sitemap !== null && String(o.sitemap).trim() !== '') {
    sitemap = cekUrlHttp(String(o.sitemap).trim(), 'Sitemap');
  }
  const crawlDelay = o.crawlDelay === undefined || o.crawlDelay === null
    ? null
    : cekInt(o.crawlDelay, 'Crawl-delay', 1, 86400);
  if (allow.length + disallow.length === 0 && !sitemap) {
    throw new Error('Isi minimal satu path allow/disallow atau URL sitemap.');
  }
  /** @type {string[]} */
  const baris = ['User-agent: *'];
  if (crawlDelay !== null) baris.push(`Crawl-delay: ${crawlDelay}`);
  for (const p of allow) baris.push(`Allow: ${p}`);
  for (const p of disallow) baris.push(`Disallow: ${p}`);
  if (sitemap) baris.push('', `Sitemap: ${sitemap}`);
  return `${baris.join('\n')}\n`;
}

/** @param {string} s @returns {string} */
function xmlEscape(s) {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

/**
 * Hasilkan sitemap.xml dari daftar URL (duplikat dibuang, lastmod hari ini UTC).
 * @param {string[]} urls Array URL http/https (maks 50000).
 * @returns {string} Isi sitemap.xml lengkap dengan baris baru di akhir.
 */
export function sitemapBuat(urls) {
  if (!Array.isArray(urls)) throw new Error('sitemapBuat butuh array URL.');
  if (urls.length === 0) throw new Error('Daftar URL tidak boleh kosong.');
  if (urls.length > 50000) throw new Error('Maksimal 50000 URL per sitemap.');
  /** @type {string[]} */
  const bersih = [];
  for (const raw of urls) {
    const u = cekUrlHttp(cekTeks(raw, 'URL'), 'URL');
    if (!bersih.includes(u)) bersih.push(u);
  }
  const lastmod = new Date().toISOString().slice(0, 10);
  const baris = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...bersih.map((u) => `  <url>\n    <loc>${xmlEscape(u)}</loc>\n    <lastmod>${lastmod}</lastmod>\n  </url>`),
    '</urlset>',
  ];
  return `${baris.join('\n')}\n`;
}

// --- #441 validator HTML/CSS dasar ---

const VOID_TAG = new Set([
  'area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'param', 'source', 'track', 'wbr',
]);

const REGEX_TAG = /<(\/?)([a-zA-Z][a-zA-Z0-9-]*)([^>]*?)(\/?)>/g;

const REGEX_ATR_TANPA_KUTIP = /(\s|^)([a-zA-Z_:@][\w:.-]*)=(?!"|')([^\s>"']+)/g;

/** @param {string} teks @param {number} posisi @returns {number} */
function barisDari(teks, posisi) {
  let baris = 1;
  for (let i = 0; i < posisi && i < teks.length; i++) {
    if (teks[i] === '\n') baris++;
  }
  return baris;
}

/** @param {string} atribut @returns {boolean} true bila ada kutip yang tidak seimbang. */
function kutipTimpang(atribut) {
  let ganda = false;
  let tunggal = false;
  for (const ch of atribut) {
    if (ch === '"' && !tunggal) ganda = !ganda;
    else if (ch === "'" && !ganda) tunggal = !tunggal;
  }
  return ganda || tunggal;
}

/**
 * Cek dasar HTML: keseimbangan tag (void tag diabaikan), kutip atribut hilang,
 * dan kutip tak seimbang. Komentar dan isi script/style diabaikan.
 * @param {string} html Dokumen/fragmen HTML.
 * @returns {{ valid: boolean, masalah: string[] }} valid true bila tidak ada masalah.
 */
export function htmlCek(html) {
  const sumber = cekTeks(html, 'HTML');
  /** @type {string[]} */
  const masalah = [];
  let bersih = sumber.replace(/<!--[\s\S]*?-->/g, (m) => m.replace(/[^\n]/g, ''));
  if (/<!--/.test(bersih)) masalah.push('Komentar HTML tidak ditutup.');
  bersih = bersih.replace(/<!--[\s\S]*$/g, (m) => m.replace(/[^\n]/g, ''));
  bersih = bersih.replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, (m) => m.replace(/[^\n]/g, ''));
  /** @type {Array<{ tag: string, baris: number }>} */
  const tumpukan = [];
  for (const m of bersih.matchAll(REGEX_TAG)) {
    const tag = m[2].toLowerCase();
    const baris = barisDari(bersih, m.index ?? 0);
    if (m[1]) {
      if (tumpukan.length === 0) {
        masalah.push(`Tag penutup </${tag}> tanpa pembuka (baris ${baris}).`);
      } else {
        const atas = tumpukan[tumpukan.length - 1];
        if (atas.tag === tag) tumpukan.pop();
        else {
          masalah.push(`Tag penutup </${tag}> tidak cocok dengan <${atas.tag}> yang masih terbuka (baris ${baris}).`);
          const idxTerbalik = [...tumpukan].reverse().findIndex((t) => t.tag === tag);
          if (idxTerbalik !== -1) tumpukan.splice(tumpukan.length - 1 - idxTerbalik, 1);
        }
      }
      continue;
    }
    const atribut = m[3];
    for (const a of atribut.matchAll(REGEX_ATR_TANPA_KUTIP)) {
      masalah.push(`Atribut "${a[2]}" di tag <${tag}> pakai nilai tanpa kutip: ${a[3]} (baris ${baris}).`);
    }
    if (kutipTimpang(atribut)) masalah.push(`Tanda kutip tidak seimbang di tag <${tag}> (baris ${baris}).`);
    if (m[4] === '/' || VOID_TAG.has(tag)) continue;
    tumpukan.push({ tag, baris });
  }
  for (const sisa of tumpukan) masalah.push(`Tag <${sisa.tag}> tidak ditutup (baris ${sisa.baris}).`);
  return { valid: masalah.length === 0, masalah };
}

/** @param {string} segmen @returns {number} jumlah pola "properti:" dalam satu segmen deklarasi. */
function hitungProperti(segmen) {
  return [...segmen.matchAll(/(^|[\s;{])([-\w]+)\s*:/g)].length;
}

/**
 * Cek dasar CSS: kurung kurawal seimbang, kutip & komentar ditutup, dan
 * deklarasi tanpa titik koma di tengah blok. Deklarasi terakhir sebelum "}"
 * ditoleransi tanpa titik koma.
 * @param {string} css Isi stylesheet.
 * @returns {{ valid: boolean, masalah: string[] }} valid true bila tidak ada masalah.
 */
export function cssCek(css) {
  const sumber = cekTeks(css, 'CSS');
  /** @type {string[]} */
  const masalah = [];
  const bersih = sumber.replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, ''));
  if (bersih.includes('/*')) masalah.push('Komentar CSS tidak ditutup.');
  let depth = 0;
  let dalamString = '';
  let segmen = '';
  let barisSegmen = 1;
  let baris = 1;
  const akhirSegmen = () => {
    const teks = segmen.trim();
    if (hitungProperti(teks) >= 2) {
      masalah.push(`Deklarasi tidak diakhiri titik koma: "${potongTeks(teks)}" (baris ${barisSegmen}).`);
    }
    segmen = '';
    barisSegmen = baris;
  };
  for (const ch of bersih) {
    if (ch === '\n') baris++;
    if (dalamString) {
      if (ch === dalamString) dalamString = '';
      continue;
    }
    if (ch === '"' || ch === "'") {
      dalamString = ch;
      continue;
    }
    if (ch === '{') {
      depth++;
      segmen = '';
      barisSegmen = baris;
      continue;
    }
    if (ch === '}') {
      if (depth === 0) masalah.push(`Kurung kurawal tutup "}" berlebih (baris ${baris}).`);
      else {
        depth--;
        akhirSegmen();
      }
      continue;
    }
    if (ch === ';') {
      akhirSegmen();
      continue;
    }
    segmen += ch;
  }
  if (dalamString) masalah.push('Tanda kutip CSS tidak ditutup.');
  akhirSegmen();
  if (depth > 0) masalah.push(`Kurung kurawal buka "{" belum ditutup (sisa ${depth}).`);
  return { valid: masalah.length === 0, masalah };
}

// --- #442 konverter JSON → TypeScript interface ---

const REGEX_NAMA_TS = /^[A-Za-z_$][\w$]*$/;

/** @param {unknown} nilai @param {string} path @param {Array<[string, string]>} keluar @returns {void} */
function telusuriTs(nilai, path, keluar) {
  if (nilai === null) {
    keluar.push([path, 'null']);
    return;
  }
  if (Array.isArray(nilai)) {
    keluar.push([path, nilai.length === 0 ? 'unknown[]' : 'any[]']);
    return;
  }
  if (typeof nilai === 'object') {
    const entri = Object.entries(/** @type {Record<string, unknown>} */ (nilai));
    if (entri.length === 0) {
      keluar.push([path, 'Record<string, unknown>']);
      return;
    }
    for (const [k, v] of entri) telusuriTs(v, `${path}.${k}`, keluar);
    return;
  }
  if (typeof nilai === 'number') {
    keluar.push([path, 'number']);
    return;
  }
  if (typeof nilai === 'boolean') {
    keluar.push([path, 'boolean']);
    return;
  }
  keluar.push([path, 'string']);
}

/** @param {string} kunci @returns {string} kunci polos bila identifier valid, selain itu dikutip. */
function kunciTs(kunci) {
  return REGEX_NAMA_TS.test(kunci) ? kunci : `'${kunci.replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'`;
}

/**
 * Konversi JSON objek menjadi TypeScript interface. Objek nested dipecah jadi
 * key bertitik (dikutip), objek kosong → Record<string, unknown>, array kosong
 * → unknown[], array berisi → any[], null → null, tipe lain dianggap string.
 * @param {string} jsonString Teks JSON (harus objek, bukan array/primitif).
 * @param {string} namaInterface Nama interface (identifier TS valid).
 * @returns {string} Kode interface lengkap dengan baris baru di akhir.
 */
export function jsonKeTs(jsonString, namaInterface) {
  const teks = cekTeks(jsonString, 'JSON');
  const nama = cekTeks(namaInterface, 'Nama interface');
  if (!REGEX_NAMA_TS.test(nama)) {
    throw new Error(`Nama interface tidak valid: "${nama}". Pakai huruf/angka tanpa spasi, diawali huruf.`);
  }
  let data;
  try {
    data = JSON.parse(teks);
  } catch (e) {
    throw new Error(`JSON tidak valid: ${e.message}`);
  }
  if (typeof data !== 'object' || data === null || Array.isArray(data)) {
    throw new Error('JSON harus berupa objek (bukan array, null, atau primitif).');
  }
  /** @type {Array<[string, string]>} */
  const properti = [];
  for (const [k, v] of Object.entries(/** @type {Record<string, unknown>} */ (data))) telusuriTs(v, k, properti);
  const baris = properti.map(([k, t]) => `  ${kunciTs(k)}: ${t};`);
  return [`export interface ${nama} {`, ...baris, '}'].join('\n') + '\n';
}

// --- #443 konverter JSON ↔ query string (dot & array notation) ---

/** @param {string} prefix @returns {string} path "a.b[]" jadi "a.b[]" dengan tiap segmen di-encode. */
function encodeSegmenQs(prefix) {
  return prefix
    .split('.')
    .map((seg) => (seg.endsWith('[]') ? `${encodeURIComponent(seg.slice(0, -2))}[]` : encodeURIComponent(seg)))
    .join('.');
}

/** @param {string} prefix @param {unknown} nilai @param {string[]} keluar @returns {void} */
function tulisQs(prefix, nilai, keluar) {
  if (nilai === null || nilai === undefined) return;
  if (Array.isArray(nilai)) {
    for (const v of nilai) {
      tulisQs(`${prefix}[]`, v !== null && v !== undefined && typeof v === 'object' ? JSON.stringify(v) : v, keluar);
    }
    return;
  }
  if (typeof nilai === 'object') {
    for (const [k, v] of Object.entries(/** @type {Record<string, unknown>} */ (nilai))) {
      tulisQs(`${prefix}.${k}`, v, keluar);
    }
    return;
  }
  keluar.push(`${encodeSegmenQs(prefix)}=${encodeURIComponent(String(nilai))}`);
}

/**
 * Serialisasi objek ke query string: objek nested → titik (a.b=1), array →
 * a[]=1&a[]=2, null/undefined dan array kosong dilewati, objek/array di dalam
 * array di-JSON-stringify.
 * @param {Record<string, unknown>} obj Objek sumber.
 * @returns {string} Query string tanpa "?" awal.
 */
export function jsonKeQs(obj) {
  if (typeof obj !== 'object' || obj === null || Array.isArray(obj)) {
    throw new Error('jsonKeQs butuh objek (bukan array, null, atau primitif).');
  }
  /** @type {string[]} */
  const pasangan = [];
  for (const [k, v] of Object.entries(obj)) tulisQs(k, v, pasangan);
  return pasangan.join('&');
}

/** @param {string} s @returns {string | number | boolean} angka/boolean dibaca sebagai tipe aslinya. */
function nilaiQs(s) {
  if (s === 'true') return true;
  if (s === 'false') return false;
  if (/^-?\d+$/.test(s) || /^-?\d+\.\d+$/.test(s)) return Number(s);
  return s;
}

/** @param {Record<string, unknown>} obj @param {string[]} segmen @param {unknown} nilai @returns {void} */
function setQsPath(obj, segmen, nilai) {
  let cur = obj;
  for (let i = 0; i < segmen.length - 1; i++) {
    const k = segmen[i];
    const lanjut = cur[k];
    if (typeof lanjut !== 'object' || lanjut === null || Array.isArray(lanjut)) cur[k] = {};
    cur = /** @type {Record<string, unknown>} */ (cur[k]);
  }
  const terakhir = segmen[segmen.length - 1];
  if (terakhir.endsWith('[]')) {
    const k = terakhir.slice(0, -2);
    if (!Array.isArray(cur[k])) cur[k] = [];
    /** @type {unknown[]} */ (cur[k]).push(nilai);
  } else {
    cur[terakhir] = nilai;
  }
}

/**
 * Parse query string menjadi objek: "a.b=1" → { a: { b: 1 } }, "a[]=1&a[]=2" →
 * { a: [1, 2] }. Angka jadi number, "true"/"false" jadi boolean, kunci duplikat
 * tanpa [] ditimpa nilai terakhir, "+" dibaca spasi.
 * @param {string} str Query string (tanda "?" awal boleh ikut).
 * @returns {Record<string, unknown>} Objek hasil parse.
 */
export function qsKeJson(str) {
  const teks = cekTeks(str, 'Query string').replace(/^\?/, '');
  /** @type {Record<string, unknown>} */
  const hasil = {};
  for (const bagian of teks.split('&')) {
    if (!bagian) continue;
    const eq = bagian.indexOf('=');
    const kunciMentah = eq === -1 ? bagian : bagian.slice(0, eq);
    const nilaiMentah = eq === -1 ? '' : bagian.slice(eq + 1);
    let kunci;
    let nilai;
    try {
      kunci = decodeURIComponent(kunciMentah.replace(/\+/g, ' '));
      nilai = decodeURIComponent(nilaiMentah.replace(/\+/g, ' '));
    } catch {
      throw new Error(`Query string mengandung encoding rusak: "${bagian}".`);
    }
    const segmen = kunci.split('.').map((s) => s.trim()).filter((s) => s !== '');
    if (segmen.length === 0) continue;
    setQsPath(hasil, segmen, nilaiQs(nilai));
  }
  return hasil;
}

// --- #444 generator slug URL ---

/**
 * @typedef {{ pemisah?: string, maxPanjang?: number }} OpsiSlug
 */

/**
 * Hasilkan slug URL: lowercase, aksen dilepas via NFD (é→e, ñ→n), karakter
 * non-alfanumerik jadi pemisah, pemisah di tepi dibuang, panjang opsional.
 * @param {string} teks Teks sumber (tidak boleh kosong).
 * @param {OpsiSlug} [opts] pemisah 1-10 karakter (default "-"), maxPanjang 1-500 (opsional).
 * @returns {string} Slug; bisa kosong bila teks hanya simbol.
 */
export function slugBuat(teks, opts = {}) {
  const sumber = cekTeks(teks, 'Teks');
  const pemisah = String(opts.pemisah ?? '-');
  if (pemisah.length < 1 || pemisah.length > 10) throw new Error('Pemisah harus 1-10 karakter.');
  const maxPanjang = opts.maxPanjang === undefined || opts.maxPanjang === null
    ? null
    : cekInt(opts.maxPanjang, 'maxPanjang', 1, 500);
  const dasar = sumber.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  let slug = dasar.replace(/[^a-z0-9]+/g, () => pemisah);
  while (slug && slug.startsWith(pemisah)) slug = slug.slice(pemisah.length);
  while (slug.endsWith(pemisah)) slug = slug.slice(0, -pemisah.length);
  if (maxPanjang !== null && slug.length > maxPanjang) {
    slug = slug.slice(0, maxPanjang);
    while (slug.endsWith(pemisah)) slug = slug.slice(0, -pemisah.length);
  }
  return slug;
}

// --- #445 parser & inspektur URL ---

/** @type {Set<string>} Akhiran domain dua-label yang umum (tanpa public suffix list penuh). */
const TLD_GANDA = new Set([
  'co.id', 'or.id', 'web.id', 'ac.id', 'sch.id', 'go.id', 'mil.id', 'my.id',
  'co.uk', 'org.uk', 'ac.uk', 'gov.uk', 'co.in', 'net.in', 'org.in',
  'com.au', 'net.au', 'org.au', 'co.jp', 'ne.jp', 'or.jp', 'co.kr', 'or.kr',
  'com.br', 'com.sg', 'com.my', 'co.nz', 'co.za', 'com.tr', 'com.mx', 'com.ar', 'com.ph', 'com.vn',
]);

/**
 * Inspeksi URL: protokol, host, port (null bila default), path, query
 * (kunci duplikat ditimpa), hash, domain, dan tld. Domain = label sebelum TLD
 * (subdomain dibuang; TLD ganda umum seperti co.id dikenali), IP dikeluarkan
 * utuh sebagai domain.
 * @param {string} urlString URL lengkap dengan protokol.
 * @returns {{ protokol: string, host: string, port: number | null, path: string, query: Record<string, string>, hash: string, domain: string, tld: string }} Rincian URL.
 */
export function urlInspeksi(urlString) {
  const teks = cekTeks(urlString, 'URL');
  const u = parseUrlAman(teks, `URL tidak valid: "${teks}". Pakai format lengkap seperti https://contoh.com/halaman.`);
  const host = u.hostname.toLowerCase();
  /** @type {Record<string, string>} */
  const query = {};
  for (const [k, v] of u.searchParams) query[k] = v;
  let domain = '';
  let tld = '';
  const label = host.split('.').filter(Boolean);
  const ipv4 = /^\d{1,3}(\.\d{1,3}){3}$/.test(host);
  if (host.includes(':') || ipv4) {
    domain = host;
  } else if (label.length >= 2) {
    const dua = `${label[label.length - 2]}.${label[label.length - 1]}`;
    if (TLD_GANDA.has(dua) && label.length >= 3) {
      tld = dua;
      domain = label[label.length - 3];
    } else {
      tld = label[label.length - 1];
      domain = label[label.length - 2];
    }
  } else if (label.length === 1) {
    domain = label[0];
  }
  return {
    protokol: u.protocol,
    host,
    port: u.port === '' ? null : Number(u.port),
    path: u.pathname,
    query,
    hash: u.hash,
    domain,
    tld,
  };
}
