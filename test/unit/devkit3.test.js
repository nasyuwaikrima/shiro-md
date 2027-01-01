// Test devkit3: 9 fitur generator & parser developer (katalog #437-#445):
// .gitignore, Dockerfile, curl → fetch/node, robots & sitemap, validator
// HTML/CSS, JSON → TS interface, JSON ↔ query string, slug URL, inspektur URL.
import { test } from 'node:test';
import assert from 'node:assert/strict';

import {
  gitignoreBuat, dockerfileBuat, curlKonvert, robotsBuat, sitemapBuat,
  htmlCek, cssCek, jsonKeTs, jsonKeQs, qsKeJson, slugBuat, urlInspeksi,
} from '../../src/lib/devkit3.js';

// ---------------- #437 .gitignore ----------------

test('gitignoreBuat: template per stack, alias, dan error stack tak dikenal', () => {
  const g = gitignoreBuat('node');
  assert.match(g, /^# \.gitignore stack node/);
  assert.match(g, /node_modules\//);
  assert.match(g, /\.env\.\*/);
  assert.match(g, /!\.env\.example/);
  assert.equal(gitignoreBuat('NodeJS'), g, 'alias nodejs → node');
  assert.match(gitignoreBuat('python'), /__pycache__\//);
  assert.match(gitignoreBuat('golang'), /vendor\//);
  assert.match(gitignoreBuat('flutter'), /android\/local\.properties/);
  assert.match(gitignoreBuat('android'), /local\.properties/);
  assert.equal(gitignoreBuat('react/vite'), gitignoreBuat('react'), 'alias react/vite → react');
  assert.ok(g.endsWith('\n'));
  assert.throws(() => gitignoreBuat('wordpress'), /Stack "wordpress" tidak dikenal\. Pilihan: node, python/);
  assert.throws(() => gitignoreBuat('  '), /tidak boleh kosong|tidak dikenal/);
});

// ---------------- #438 Dockerfile ----------------

test('dockerfileBuat: multi-stage npm dengan build, variasi pnpm/yarn, dan JSON rusak', () => {
  const pkg = JSON.stringify({
    name: 'apikuu',
    scripts: { start: 'node server.js', build: 'tsc' },
    dependencies: { express: '^4.18.0' },
    devDependencies: { typescript: '^5.0.0' },
  });
  const d = dockerfileBuat(pkg);
  assert.match(d, /^# Dockerfile untuk "apikuu"/m);
  assert.match(d, /dependensi: 2/);
  assert.match(d, /FROM node:20-alpine AS deps/);
  assert.match(d, /COPY package\.json package-lock\.json\* \.\//);
  assert.match(d, /RUN npm install/);
  assert.match(d, /FROM node:20-alpine AS build/);
  assert.match(d, /RUN npm run build/);
  assert.match(d, /COPY --from=build \/app\/dist \.\/dist/);
  assert.match(d, /EXPOSE 3000/);
  assert.match(d, /CMD \["npm", "start"\]/);
  assert.ok(d.endsWith('\n'));

  const d2 = dockerfileBuat(JSON.stringify({ name: 'x' }), { manajer: 'pnpm', port: 8080 });
  assert.match(d2, /corepack enable && pnpm install/);
  assert.match(d2, /COPY package\.json pnpm-lock\.yaml\* \.\//);
  assert.doesNotMatch(d2, /AS build/);
  assert.match(d2, /EXPOSE 8080/);
  assert.match(d2, /CMD \["node", "index\.js"\]/);

  const d3 = dockerfileBuat(JSON.stringify({ scripts: { start: 'node a.js' } }), { manajer: 'yarn', nodeVersi: '22' });
  assert.match(d3, /FROM node:22 AS deps/);
  assert.match(d3, /RUN yarn install/);
  assert.match(d3, /CMD \["yarn", "start"\]/);

  assert.throws(() => dockerfileBuat('{ "name": '), /package\.json bukan JSON valid/);
  assert.throws(() => dockerfileBuat('[1, 2]'), /harus berupa objek/);
  assert.throws(() => dockerfileBuat('{}', { manajer: /** @type {any} */ ('bun') }), /Manajer paket "bun" tidak dikenal/);
  assert.throws(() => dockerfileBuat('{}', { nodeVersi: '20 alpine' }), /Versi Node tidak valid/);
  assert.throws(() => dockerfileBuat('{}', { port: 99999 }), /Port harus bilangan bulat 1-65535/);
});

// ---------------- #439 curl → fetch/node ----------------

test('curlKonvert: POST dengan header & body JSON → kode fetch', () => {
  const curl = 'curl -X POST https://api.contoh.com/v1/kirim -H "Authorization: Bearer rahasia" -d \'{"a":1}\'';
  const kode = curlKonvert(curl, 'fetch');
  assert.match(kode, /const res = await fetch\('https:\/\/api\.contoh\.com\/v1\/kirim', \{/);
  assert.match(kode, /method: 'POST',/);
  assert.match(kode, /'Authorization': 'Bearer rahasia',/);
  assert.match(kode, /'Content-Type': 'application\/x-www-form-urlencoded',/);
  assert.match(kode, /body: JSON\.stringify\(\{"a":1\}\),/);
  assert.match(kode, /if \(!res\.ok\) throw new Error\('HTTP ' \+ res\.status\);/);
  assert.match(kode, /const data = await res\.text\(\);/);
  const polos = curlKonvert('curl http://contoh.com/beranda', 'fetch');
  assert.equal(
    polos,
    "const res = await fetch('http://contoh.com/beranda');\n"
    + "if (!res.ok) throw new Error('HTTP ' + res.status);\n"
    + 'const data = await res.text();\nconsole.log(data);',
  );
});

test('curlKonvert: target node pakai http(s).request, error path lengkap', () => {
  const kode = curlKonvert(
    'curl --data-raw \'{"a":1}\' https://api.contoh.com/v1/kirim -H "Authorization: Bearer rahasia"',
    'node',
  );
  assert.match(kode, /import https from 'node:https';/);
  assert.match(kode, /hostname: 'api\.contoh\.com',/);
  assert.match(kode, /port: 443,/);
  assert.match(kode, /path: '\/v1\/kirim',/);
  assert.match(kode, /method: 'POST',/);
  assert.match(kode, /'Authorization': 'Bearer rahasia',/);
  assert.match(kode, /'Content-Type': 'application\/x-www-form-urlencoded',/);
  assert.match(kode, /req\.write\(JSON\.stringify\(\{"a":1\}\)\);/);
  assert.match(kode, /req\.end\(\);/);
  const get = curlKonvert('curl http://contoh.com/beranda?x=1', 'node');
  assert.match(get, /import http from 'node:http';/);
  assert.match(get, /port: 80,/);
  assert.match(get, /path: '\/beranda\?x=1',/);
  assert.match(get, /method: 'GET',/);
  assert.doesNotMatch(get, /req\.write/);

  assert.throws(() => curlKonvert('', 'fetch'), /Perintah curl tidak boleh kosong/);
  assert.throws(() => curlKonvert('wget https://x.com', 'fetch'), /diawali "curl"/);
  assert.throws(() => curlKonvert('curl -z https://x.com', 'fetch'), /Flag curl "-z" tidak didukung/);
  assert.throws(() => curlKonvert('curl', 'fetch'), /URL tidak ditemukan/);
  assert.throws(() => curlKonvert('curl https://x.com', /** @type {any} */ ('php')), /Target "php" tidak dikenal/);
});

// ---------------- #440 robots & sitemap ----------------

test('robotsBuat: urutan aturan, crawl-delay, sitemap, dan validasi path', () => {
  const rb = robotsBuat({
    allow: ['/publik/'], disallow: ['/admin/', '/rahasia/'],
    sitemap: 'https://contoh.com/sitemap.xml', crawlDelay: 5,
  });
  assert.match(rb, /^User-agent: \*\n/);
  assert.ok(rb.indexOf('Crawl-delay: 5') < rb.indexOf('Allow: /publik/'));
  assert.ok(rb.indexOf('Allow: /publik/') < rb.indexOf('Disallow: /admin/'));
  assert.ok(rb.indexOf('Disallow: /rahasia/') < rb.indexOf('Sitemap:'));
  assert.ok(rb.endsWith('\n'));
  const minim = robotsBuat({ disallow: ['/admin/'] });
  assert.doesNotMatch(minim, /Crawl-delay|Sitemap|Allow:/);
  assert.throws(() => robotsBuat({ allow: ['publik'] }), /harus diawali "\/"/);
  assert.throws(() => robotsBuat({ sitemap: 'ftp://x.com/s.xml' }), /harus pakai http:\/\/ atau https:\/\//);
  assert.throws(() => robotsBuat({ crawlDelay: 0 }), /Crawl-delay harus bilangan bulat 1-86400/);
  assert.throws(() => robotsBuat({}), /Isi minimal satu path allow\/disallow atau URL sitemap/);
});

test('sitemapBuat: XML valid, escape &, dedupe, dan validasi URL', () => {
  const sm = sitemapBuat(['https://a.com/', 'https://b.com/x?a=1&b=2', 'https://a.com/']);
  assert.match(sm, /^<\?xml version="1\.0" encoding="UTF-8"\?>\n/);
  assert.match(sm, /<urlset xmlns="http:\/\/www\.sitemaps\.org\/schemas\/sitemap\/0\.9">/);
  assert.match(sm, /<loc>https:\/\/a\.com\/<\/loc>/);
  assert.match(sm, /<loc>https:\/\/b\.com\/x\?a=1&amp;b=2<\/loc>/);
  assert.match(sm, /<lastmod>\d{4}-\d{2}-\d{2}<\/lastmod>/);
  assert.equal(sm.split('<url>').length - 1, 2, 'URL duplikat dibuang');
  assert.ok(sm.endsWith('</urlset>\n'));
  assert.throws(() => sitemapBuat([]), /Daftar URL tidak boleh kosong/);
  assert.throws(() => sitemapBuat(/** @type {any} */ ('https://a.com')), /butuh array URL/);
  assert.throws(() => sitemapBuat(['notaurl']), /URL tidak valid/);
});

// ---------------- #441 validator HTML/CSS ----------------

test('htmlCek: dokumen valid, tag tak seimbang, atribut tanpa kutip, dan komentar', () => {
  const ok = htmlCek('<!DOCTYPE html>\n<html>\n<body><p>Halo <em>dunia</em>!<br/></p><img src="a.png"></body>\n</html>');
  assert.deepEqual(ok, { valid: true, masalah: [] });
  const isiScript = htmlCek('<script>if (a < b) { x(); }</script><p>ok</p>');
  assert.deepEqual(isiScript, { valid: true, masalah: [] });
  const kom = htmlCek('<!-- <div> belum dibuka -->\n<p>x</p>');
  assert.deepEqual(kom, { valid: true, masalah: [] });

  const rusak = htmlCek('<div><p>Hai</div></p>');
  assert.equal(rusak.valid, false);
  assert.equal(rusak.masalah.length, 1);
  assert.match(rusak.masalah[0], /tidak cocok dengan <p>/);
  assert.deepEqual(htmlCek('<div>\n<span>hai\n</span>').masalah, ['Tag <div> tidak ditutup (baris 1).']);
  assert.deepEqual(htmlCek('<p>ok</p>\n</div>').masalah, ['Tag penutup </div> tanpa pembuka (baris 2).']);
  const kutip = htmlCek('<a href=/kontak>X</a><img src=a.png>');
  assert.equal(kutip.valid, false);
  assert.match(kutip.masalah[0], /Atribut "href" di tag <a> pakai nilai tanpa kutip: \/kontak \(baris 1\)\./);
  assert.match(kutip.masalah[1], /Atribut "src" di tag <img>/);
  const kutipAman = htmlCek('<a title="jam 5 lewat">x</a>');
  assert.deepEqual(kutipAman, { valid: true, masalah: [] });
  assert.throws(() => htmlCek('   '), /HTML tidak boleh kosong/);
});

test('cssCek: kurung seimbang, titik koma toleran di akhir, dan pelanggaran terdeteksi', () => {
  const ok = cssCek('body { color: red; margin: 0 }\n.kotak { padding: 4px; }');
  assert.deepEqual(ok, { valid: true, masalah: [] });
  assert.deepEqual(cssCek('a { content: "}" }').masalah, [], 'kurung dalam string diabaikan');
  assert.deepEqual(cssCek('@media screen { .a { color: red; } }').masalah, []);
  const rusak = cssCek('body { color: red margin: 0; }');
  assert.equal(rusak.valid, false);
  assert.match(rusak.masalah[0], /Deklarasi tidak diakhiri titik koma: "color: red margin: 0" \(baris 1\)/);
  assert.match(cssCek('body { color: red;').masalah[0], /belum ditutup \(sisa 1\)/);
  assert.match(cssCek('}').masalah[0], /berlebih \(baris 1\)/);
  assert.match(cssCek('a { b: c; } /* jejak').masalah[0], /Komentar CSS tidak ditutup/);
  assert.throws(() => cssCek(''), /CSS tidak boleh kosong/);
});

// ---------------- #442 JSON → TS interface ----------------

test('jsonKeTs: flatten bertitik, tipe dasar, quoted key, dan error JSON/nama', () => {
  const json = JSON.stringify({
    nama: 'Budi', umur: 25, aktif: true,
    alamat: { kota: 'Jakarta', 'kode pos': 10130 },
    tag: ['a', 'b'], kosong: [], meta: {}, akhir: null,
  });
  const diharapkan = [
    'export interface Profil {',
    '  nama: string;',
    '  umur: number;',
    '  aktif: boolean;',
    "  'alamat.kota': string;",
    "  'alamat.kode pos': number;",
    '  tag: any[];',
    '  kosong: unknown[];',
    '  meta: Record<string, unknown>;',
    '  akhir: null;',
    '}',
    '',
  ].join('\n');
  assert.equal(jsonKeTs(json, 'Profil'), diharapkan);
  assert.throws(() => jsonKeTs('{ rusak', 'A'), /JSON tidak valid/);
  assert.throws(() => jsonKeTs('[1, 2]', 'A'), /harus berupa objek/);
  assert.throws(() => jsonKeTs('{}', 'pro-fil'), /Nama interface tidak valid/);
  assert.throws(() => jsonKeTs('{}', ''), /Nama interface tidak boleh kosong/);
});

// ---------------- #443 JSON ↔ query string ----------------

test('jsonKeQs & qsKeJson: round-trip objek nested + array', () => {
  const obj = {
    nama: 'Budi', umur: 25, aktif: true,
    alamat: { kota: 'Jakarta', 'kode pos': 10130 },
    tag: ['a', 'b'], skor: 4.5,
  };
  const qs = jsonKeQs(obj);
  assert.equal(
    qs,
    'nama=Budi&umur=25&aktif=true&alamat.kota=Jakarta&alamat.kode%20pos=10130&tag[]=a&tag[]=b&skor=4.5',
  );
  assert.deepEqual(qsKeJson(qs), obj, 'round-trip harus kembali ke objek awal');
  assert.equal(jsonKeQs({ kosong: [], hilang: null }), '');
  assert.throws(() => jsonKeQs(/** @type {any} */ (null)), /butuh objek/);
});

test('qsKeJson: koersi nilai, array a[], dan error input kosong', () => {
  assert.deepEqual(
    qsKeJson('a=1&b=x&ok=true&mati=false&pi=3.5&c[]=1&c[]=2&n.dalam=5&flag'),
    { a: 1, b: 'x', ok: true, mati: false, pi: 3.5, c: [1, 2], n: { dalam: 5 }, flag: '' },
  );
  assert.deepEqual(qsKeJson('?spasi=dua+kata'), { spasi: 'dua kata' });
  assert.throws(() => qsKeJson('   '), /Query string tidak boleh kosong/);
  assert.throws(() => qsKeJson('a=%zz'), /encoding rusak/);
});

// ---------------- #444 slug URL ----------------

test('slugBuat: lowercase, aksen Indonesia via NFD, pemisah kustom, maxPanjang', () => {
  assert.equal(slugBuat('Kopi Susu Gula Aren!'), 'kopi-susu-gula-aren');
  assert.equal(slugBuat('Café Ñoña — Panduan #1'), 'cafe-nona-panduan-1');
  assert.equal(slugBuat('a b', { pemisah: '_' }), 'a_b');
  assert.equal(slugBuat('dua kata', { maxPanjang: 4 }), 'dua', 'pemisah di tepi ikut dibuang');
  assert.equal(slugBuat('Panduan Panjang Sekali', { maxPanjang: 7 }), 'panduan');
  assert.equal(slugBuat('!!!'), '', 'teks hanya simbol → slug kosong');
  assert.throws(() => slugBuat('   '), /Teks tidak boleh kosong/);
  assert.throws(() => slugBuat('x', { pemisah: '' }), /Pemisah harus 1-10 karakter/);
  assert.throws(() => slugBuat('x', { maxPanjang: 0 }), /maxPanjang harus bilangan bulat 1-500/);
});

// ---------------- #445 inspektur URL ----------------

test('urlInspeksi: rincian lengkap domain/tld/query/hash, port, dan error URL rusak', () => {
  assert.deepEqual(
    urlInspeksi('https://blog.contoh.co.id:8443/artikel?id=7&tahun=2027#komentar'),
    {
      protokol: 'https:', host: 'blog.contoh.co.id', port: 8443, path: '/artikel',
      query: { id: '7', tahun: '2027' }, hash: '#komentar', domain: 'contoh', tld: 'co.id',
    },
  );
  assert.deepEqual(urlInspeksi('http://contoh.com'), {
    protokol: 'http:', host: 'contoh.com', port: null, path: '/',
    query: {}, hash: '', domain: 'contoh', tld: 'com',
  });
  assert.deepEqual(urlInspeksi('https://WWW.Contoh.COM/halaman').host, 'www.contoh.com');
  assert.throws(() => urlInspeksi('contoh.com'), /URL tidak valid/);
  assert.throws(() => urlInspeksi(''), /URL tidak boleh kosong/);
});
