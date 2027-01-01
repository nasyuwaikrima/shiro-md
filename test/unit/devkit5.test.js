// Test devkit5: 21 fitur infrastruktur developer (katalog #621-#641):
// systemd, nginx reverse proxy, docker-compose, GitHub Actions, .editorconfig,
// lisensi, CHANGELOG, semver, SSH config, XML, TOML ↔ JSON, header keamanan,
// .htaccess, secret acak, Basic Auth, validator IP, chmod, CSV → SQL INSERT,
// pembersih CSV, pivot tabel, dan deteksi outlier.
import { test } from 'node:test';
import assert from 'node:assert/strict';

import {
  systemdBuat, nginxProxyBuat, composeBuat, actionsBuat, editorconfigBuat,
  lisensiBuat, changelogDariCommit, semverParse, semverBump, semverBanding,
  sshConfigBuat, xmlCek, xmlPretty, tomlKeJson, jsonKeToml, securityHeaderBuat,
  htaccessRedirect, htaccessForceSsl, secretBuat, apiKeyBuat, basicAuthHeader,
  basicAuthCek, ipCek, ipBanding, chmodAngka, chmodSimbol, chmodJelaskan,
  csvKeInsert, csvBersih, pivotTabel, outlierDeteksi,
} from '../../src/lib/devkit5.js';

// ---------------- #621 systemd ----------------

test('systemdBuat: unit lengkap Restart=always dan validasi nama/path', () => {
  const u = systemdBuat({
    nama: 'shiro-bot',
    execPath: '/usr/bin/node /home/ubuntu/shiro-md/index.js',
    workingDir: '/home/ubuntu/shiro-md',
    user: 'ubuntu',
    deskripsi: 'Bot WhatsApp',
  });
  assert.match(u, /^\[Unit\]$/m);
  assert.match(u, /Description=Bot WhatsApp/);
  assert.match(u, /After=network\.target/);
  assert.match(u, /^\[Service\]$/m);
  assert.match(u, /ExecStart=\/usr\/bin\/node \/home\/ubuntu\/shiro-md\/index\.js/);
  assert.match(u, /WorkingDirectory=\/home\/ubuntu\/shiro-md/);
  assert.match(u, /User=ubuntu/);
  assert.match(u, /Restart=always/);
  assert.match(u, /RestartSec=5/);
  assert.match(u, /WantedBy=multi-user\.target/);
  assert.ok(u.endsWith('\n'));
  const minim = systemdBuat({ nama: 'bot', execPath: '/bin/x' });
  assert.doesNotMatch(minim, /User=/);
  assert.match(minim, /Description=Layanan bot/);
  assert.throws(() => systemdBuat({ nama: 'shiro bot', execPath: '/bin/x' }), /nama layanan tidak valid/);
  assert.throws(() => systemdBuat({ nama: 'shiro-bot', execPath: 'bin/x' }), /execPath harus diawali path absolut/);
  assert.throws(() => systemdBuat({ nama: 'shiro-bot', execPath: '/bin/x', workingDir: 'rel/path' }), /workingDir harus path absolut diawali/);
});

// ---------------- #622 nginx ----------------

test('nginxProxyBuat: proxy_pass, header WS, mode SSL, dan error validasi', () => {
  const n1 = nginxProxyBuat({ domain: 'api.contoh.com', port: 3000 });
  assert.match(n1, /server_name api\.contoh\.com;/);
  assert.match(n1, /proxy_pass http:\/\/127\.0\.0\.1:3000;/);
  assert.match(n1, /proxy_set_header X-Real-IP \$remote_addr;/);
  assert.match(n1, /proxy_set_header Upgrade \$http_upgrade;/);
  assert.match(n1, /proxy_set_header Connection "upgrade";/);
  assert.doesNotMatch(n1, /listen 443/);
  const n2 = nginxProxyBuat({ domain: 'api.contoh.com', port: 3000, ssl: true, email: 'admin@contoh.com' });
  assert.match(n2, /listen 443 ssl;/);
  assert.match(n2, /ssl_certificate \/etc\/letsencrypt\/live\/api\.contoh\.com\/fullchain\.pem;/);
  assert.match(n2, /return 301 https:\/\/\$host\$request_uri;/);
  assert.match(n2, /certbot --nginx -d api\.contoh\.com -m admin@contoh\.com/);
  const n3 = nginxProxyBuat({ domain: 'api.contoh.com', port: 3000, websocket: false });
  assert.doesNotMatch(n3, /Upgrade \$http_upgrade/);
  assert.throws(() => nginxProxyBuat({ domain: 'bukan domain', port: 3000 }), /domain tidak valid/);
  assert.throws(() => nginxProxyBuat({ domain: 'api.contoh.com', port: 70000 }), /port harus bilangan bulat 1-65535/);
});

// ---------------- #623 compose ----------------

test('composeBuat: YAML indentasi benar, env, volume, dan error', () => {
  const c = composeBuat({
    nama: 'shiro-md',
    layanan: [
      {
        nama: 'bot',
        image: 'node:20-alpine',
        port: 3000,
        env: { NODE_ENV: 'production', TOKEN: 'abc' },
        volume: './data:/app/data',
      },
      { nama: 'db', image: 'redis:7', port: '6379:6379' },
    ],
  });
  assert.match(c, /^name: shiro-md$/m);
  assert.match(c, /^services:$/m);
  assert.match(c, /^  bot:$/m);
  assert.match(c, /^    image: node:20-alpine$/m);
  assert.match(c, /^    ports:$/m);
  assert.match(c, /^      - "3000:3000"$/m);
  assert.match(c, /^    environment:$/m);
  assert.match(c, /^      NODE_ENV: "production"$/m);
  assert.match(c, /^      TOKEN: "abc"$/m);
  assert.match(c, /^    volumes:$/m);
  assert.match(c, /^      - \.\/data:\/app\/data$/m);
  assert.match(c, /^  db:$/m);
  assert.match(c, /^      - "6379:6379"$/m);
  assert.ok(c.endsWith('\n'));
  assert.throws(() => composeBuat({ nama: 'Shiro Bot', layanan: [{ nama: 'x', image: 'y' }] }), /nama proyek compose tidak valid/);
  assert.throws(() => composeBuat({ nama: 'shiro', layanan: [] }), /layanan harus array berisi minimal satu/);
  assert.throws(() => composeBuat({ nama: 'shiro', layanan: [{ nama: 'x', image: 'y', port: 'abc' }] }), /port layanan "x"/);
});

// ---------------- #624 actions ----------------

test('actionsBuat: workflow punya on:, runs-on, setup-node cache, dan default', () => {
  const w = actionsBuat({ nama: 'CI Bot', nodeVersi: '22', testScript: 'node --test', branch: 'develop' });
  assert.match(w, /^on:$/m);
  assert.match(w, /branches: \[develop\]/);
  assert.match(w, /runs-on: ubuntu-latest/);
  assert.match(w, /node-version: '22'/);
  assert.match(w, /cache: npm/);
  assert.match(w, /- run: npm ci/);
  assert.match(w, /- run: node --test/);
  const d = actionsBuat();
  assert.match(d, /^on:$/m);
  assert.match(d, /runs-on: ubuntu-latest/);
  assert.match(d, /node-version: '20'/);
  assert.match(d, /branches: \[main\]/);
  assert.match(d, /- run: npm test/);
  assert.throws(() => actionsBuat({ nodeVersi: '20 x' }), /nodeVersi tidak boleh mengandung spasi/);
  assert.throws(() => actionsBuat({ branch: 'main dev' }), /branch tidak valid/);
});

// ---------------- #625 editorconfig ----------------

test('editorconfigBuat: profil per stack, alias, dan error stack tak dikenal', () => {
  const node = editorconfigBuat('node');
  assert.match(node, /^root = true$/m);
  assert.match(node, /^indent_size = 2$/m);
  assert.equal(editorconfigBuat('NodeJS'), node);
  assert.match(editorconfigBuat('python'), /^indent_size = 4$/m);
  const go = editorconfigBuat('golang');
  assert.match(go, /^\[\*\.go\]$/m);
  assert.match(go, /^indent_style = tab$/m);
  assert.match(editorconfigBuat(), /^indent_style = space$/m);
  assert.throws(() => editorconfigBuat('rust'), /Stack "rust" tidak dikenal\. Pilihan: node, python, go, umum\./);
});

// ---------------- #626 lisensi ----------------

test('lisensiBuat: bank enam lisensi, alias, tahun/pemilik, dan error', () => {
  const tahun = new Date().getFullYear();
  assert.match(lisensiBuat('MIT', { pemilik: 'Budi' }), new RegExp(`Copyright \\(c\\) ${tahun} Budi`));
  assert.match(lisensiBuat('mit', { pemilik: 'Budi', tahun: 2020 }), /Copyright \(c\) 2020 Budi/);
  assert.match(lisensiBuat('Apache-2.0', { pemilik: 'X' }), /Apache License, Version 2\.0/);
  assert.match(lisensiBuat('apache', { pemilik: 'X', tahun: 2021 }), /Copyright 2021 X/);
  assert.match(lisensiBuat('GPL-3.0', { pemilik: 'X' }), /GNU General Public License/);
  assert.match(lisensiBuat('BSD-3', { pemilik: 'X' }), /Redistribution and use in source and binary forms/);
  assert.match(lisensiBuat('MPL-2.0', { pemilik: 'X' }), /Mozilla Public/);
  assert.match(lisensiBuat('Unlicense', {}), /public domain/);
  assert.throws(() => lisensiBuat('WTFPL', { pemilik: 'X' }), /Jenis lisensi "WTFPL" tidak dikenal\. Pilihan: MIT, Apache-2\.0, GPL-3\.0, BSD-3, MPL-2\.0, Unlicense\./);
  assert.throws(() => lisensiBuat('MIT', {}), /pemilik tidak boleh kosong/);
  assert.throws(() => lisensiBuat('MIT', { pemilik: 'X', tahun: 1800 }), /tahun harus bilangan bulat 1900-2200/);
});

// ---------------- #627 changelog ----------------

test('changelogDariCommit: kelompok section urut, scope, breaking, dan fallback', () => {
  const cl = changelogDariCommit([
    'feat: tambah command baru',
    'feat(pos): nominal subtotal',
    'fix(auth): token kadaluarsa',
    'refactor: rapikan helper',
    'perf: cache hasil query',
    'chore: bump dep',
    'docs: update readme',
    'test: tambah skenario',
    'feat!: ubah kontrak API',
    'commit tanpa format',
  ], { versi: '1.4.0' });
  assert.match(cl, /^## \[1\.4\.0\] - \d{4}-\d{2}-\d{2}$/m);
  const idx = (s) => cl.indexOf(s);
  assert.ok(idx('### Ditambahkan') > 0 && idx('### Ditambahkan') < idx('### Diperbaiki'));
  assert.ok(idx('### Diperbaiki') < idx('### Diubah'));
  assert.ok(idx('### Diubah') < idx('### Kinerja'));
  assert.ok(idx('### Kinerja') < idx('### Lainnya'));
  assert.match(cl, /### Ditambahkan[\s\S]*?- tambah command baru[\s\S]*?- \*\*pos\*\*: nominal subtotal[\s\S]*?- \*\*BREAKING\*\* ubah kontrak API/);
  assert.match(cl, /### Diperbaiki[\s\S]*?- \*\*auth\*\*: token kadaluarsa/);
  assert.match(cl, /### Diubah[\s\S]*?- rapikan helper/);
  assert.match(cl, /### Kinerja[\s\S]*?- cache hasil query/);
  assert.match(cl, /### Lainnya[\s\S]*?- bump dep[\s\S]*?- update readme[\s\S]*?- tambah skenario[\s\S]*?- commit tanpa format/);
  assert.match(changelogDariCommit(['feat: x']), /## \[Unreleased\]/);
  assert.throws(() => changelogDariCommit([]), /daftarPesan harus array berisi minimal satu/);
});

// ---------------- #628 semver ----------------

test('semver: parse ketat, bump semua jenis, dan banding presedensi', () => {
  assert.deepEqual(semverParse('1.2.3'), { major: 1, minor: 2, patch: 3, prerelease: null });
  assert.deepEqual(semverParse('2.0.0-rc.1'), { major: 2, minor: 0, patch: 0, prerelease: 'rc.1' });
  assert.equal(semverBump('1.2.3', 'major'), '2.0.0');
  assert.equal(semverBump('1.2.3', 'minor'), '1.3.0');
  assert.equal(semverBump('1.2.3', 'patch'), '1.2.4');
  assert.equal(semverBump('1.2.3', 'prerelease'), '1.2.4-beta.0');
  assert.equal(semverBump('1.2.4-beta.0', 'prerelease'), '1.2.4-beta.1');
  assert.equal(semverBump('1.2.3-rc.1', 'prerelease'), '1.2.3-rc.2');
  assert.equal(semverBump('1.2.4-beta.1', 'major'), '2.0.0');
  assert.equal(semverBanding('2.0.0', '1.99.99'), 1);
  assert.equal(semverBanding('1.0.0-alpha', '1.0.0-alpha.1'), -1);
  assert.equal(semverBanding('1.0.0-alpha.1', '1.0.0-alpha.beta'), -1);
  assert.equal(semverBanding('1.0.0-rc.1', '1.0.0'), -1);
  assert.equal(semverBanding('1.2.3', '1.2.3'), 0);
  assert.throws(() => semverParse('1.2'), /bukan semver valid/);
  assert.throws(() => semverParse('01.2.3'), /bukan semver valid/);
  assert.throws(() => semverBump('1.2.3', /** @type {any} */ ('besar')), /Jenis bump "besar" tidak dikenal\. Pilihan: major, minor, patch, prerelease\./);
  assert.throws(() => semverBump('1.2.3', 'prerelease', { label: 'be ta' }), /Label prerelease tidak valid/);
});

// ---------------- #629 ssh ----------------

test('sshConfigBuat: blok Host lengkap, default port 22, dan error', () => {
  const s = sshConfigBuat({ alias: 'vps', host: '203.0.113.10', user: 'ubuntu', port: 2222, key: '~/.ssh/id_ed25519' });
  assert.match(s, /^Host vps$/m);
  assert.match(s, /^  HostName 203\.0\.113\.10$/m);
  assert.match(s, /^  User ubuntu$/m);
  assert.match(s, /^  Port 2222$/m);
  assert.match(s, /^  IdentityFile ~\/\.ssh\/id_ed25519$/m);
  const d = sshConfigBuat({ alias: 'srv', host: 'contoh.com' });
  assert.match(d, /^  Port 22$/m);
  assert.doesNotMatch(d, /User |IdentityFile /);
  assert.throws(() => sshConfigBuat({ alias: 'dua kata', host: 'x' }), /alias tidak boleh mengandung spasi/);
  assert.throws(() => sshConfigBuat({ alias: 'x', host: 'y', key: 'rel/key' }), /key harus path absolut atau diawali/);
  assert.throws(() => sshConfigBuat({ alias: 'x', host: 'y', port: 0 }), /port harus bilangan bulat 1-65535/);
});

// ---------------- #630 XML ----------------

test('xmlCek: valid, tag timpang, penutup nyasar, deklarasi bergeser', () => {
  assert.deepEqual(
    xmlCek('<?xml version="1.0" encoding="UTF-8"?>\n<root>\n  <a>1</a>\n  <b/>\n  <!-- komentar -->\n</root>'),
    { valid: true, masalah: [] },
  );
  const buruk = xmlCek('<r><a><b></a></r>');
  assert.equal(buruk.valid, false);
  assert.ok(buruk.masalah.some((m) => /<\/a> tidak cocok dengan <b>/.test(m)));
  assert.ok(buruk.masalah.some((m) => /<\/r> tidak cocok dengan <b>/.test(m)));
  assert.ok(buruk.masalah.some((m) => /Tag <b> tidak ditutup/.test(m)));
  const nyasar = xmlCek('</x>');
  assert.ok(nyasar.masalah.some((m) => m.includes('tanpa pembuka')));
  const deklarasi = xmlCek('<root>isi</root>\n<?xml version="1.0"?>');
  assert.ok(deklarasi.masalah.some((m) => m.includes('paling awal')));
  assert.ok(xmlCek('<a x="1">ok</a>').valid);
});

test('xmlPretty: indentasi elemen, teks, self-closing, dan deklarasi', () => {
  const cantik = xmlPretty('<?xml version="1.0"?><root><a x="1">hai</a><b/></root>', 2);
  assert.equal(cantik, '<?xml version="1.0"?>\n<root>\n  <a x="1">\n    hai\n  </a>\n  <b/>\n</root>\n');
  const sempit = xmlPretty('<root><a/></root>', 4);
  assert.match(sempit, /^ {4}<a\/>$/m);
  assert.throws(() => xmlPretty('<a></a>', 0), /indent harus bilangan bulat 1-8/);
});

// ---------------- #631 TOML ↔ JSON ----------------

test('tomlKeJson: tabel, tipe nilai, array, dan error', () => {
  const parsed = tomlKeJson([
    '# komentar',
    'judul = "Aplikasi"',
    'port = 3000',
    'rasio = 0.75',
    'aktif = true',
    'tag = ["a", "b"]',
    '',
    '[bot]',
    "token = 'xyz'",
    'limit = 5',
  ].join('\n'));
  assert.deepEqual(parsed, {
    judul: 'Aplikasi',
    port: 3000,
    rasio: 0.75,
    aktif: true,
    tag: ['a', 'b'],
    bot: { token: 'xyz', limit: 5 },
  });
  assert.throws(() => tomlKeJson('[bot\ntoken = 1'), /Baris tidak valid pada baris 1/);
  assert.throws(() => tomlKeJson('a = 1\na = 2'), /Kunci "a" duplikat/);
  assert.throws(() => tomlKeJson('a = @banyak'), /Nilai TOML tidak dikenal/);
});

test('jsonKeToml + tomlKeJson: round-trip tabel & array-of-tables', () => {
  const obj = {
    nama: 'shiro',
    port: 3000,
    debug: false,
    rasio: 1.5,
    tag: ['a', 'b'],
    bot: { token: 'x"y', limit: 5 },
    peladen: [
      { host: 'alpha', aktif: true },
      { host: 'beta', aktif: false },
    ],
  };
  const toml = jsonKeToml(obj);
  assert.match(toml, /^\[bot\]$/m);
  assert.match(toml, /^token = "x\\"y"$/m);
  assert.match(toml, /^\[\[peladen\]\]$/m);
  assert.match(toml, /^host = "alpha"$/m);
  assert.deepEqual(tomlKeJson(toml), obj);
  assert.throws(() => jsonKeToml(/** @type {any} */ ([1])), /jsonKeToml butuh objek/);
  assert.throws(() => jsonKeToml({ 'a b': 1 }), /Kunci TOML tidak valid/);
});

// ---------------- #632 header keamanan ----------------

test('securityHeaderBuat: format nginx & express, CSP/HSTS default, error', () => {
  const n = securityHeaderBuat();
  assert.match(n, /add_header Content-Security-Policy "default-src 'self'; script-src 'self'/);
  assert.match(n, /add_header X-Content-Type-Options "nosniff" always;/);
  assert.match(n, /add_header X-Frame-Options "DENY" always;/);
  assert.match(n, /add_header Referrer-Policy "strict-origin-when-cross-origin" always;/);
  assert.match(n, /add_header Strict-Transport-Security "max-age=31536000; includeSubDomains" always;/);
  const e = securityHeaderBuat({ frame: 'sameorigin', hsts: false, referrer: 'no-referrer', format: 'express' });
  assert.match(e, /^res\.setHeader\('Content-Security-Policy', 'default-src \\'self\\'; script-src \\'self/m);
  assert.match(e, /^res\.setHeader\('X-Frame-Options', 'SAMEORIGIN'\);$/m);
  assert.match(e, /^res\.setHeader\('Referrer-Policy', 'no-referrer'\);$/m);
  assert.doesNotMatch(e, /Strict-Transport-Security/);
  assert.throws(() => securityHeaderBuat({ frame: 'SAMESITE' }), /frame harus DENY atau SAMEORIGIN/);
  assert.throws(() => securityHeaderBuat({ referrer: 'asal-asalan' }), /referrer "asal-asalan" tidak dikenal/);
  assert.throws(() => securityHeaderBuat({ format: /** @type {any} */ ('fastify') }), /format "fastify" tidak dikenal\. Pilihan: nginx, express\./);
});

// ---------------- #633 htaccess ----------------

test('htaccessRedirect & htaccessForceSsl: rules RewriteRule dan error', () => {
  const ht = htaccessRedirect([
    { dari: '/lama', ke: '/baru' },
    { dari: '/promo-2023', ke: 'https://contoh.com/promo', permanen: false },
  ]);
  assert.match(ht, /^<IfModule mod_rewrite\.c>$/m);
  assert.match(ht, /^RewriteEngine On$/m);
  assert.match(ht, /^RewriteRule \^\/lama\/\?\$ \/baru \[R=301,L\]$/m);
  assert.match(ht, /^RewriteRule \^\/promo-2023\/\?\$ https:\/\/contoh\.com\/promo \[R=302,L\]$/m);
  assert.match(ht, /^<\/IfModule>$/m);
  const ssl = htaccessForceSsl('contoh.com');
  assert.match(ssl, /RewriteCond %\{HTTPS\} off/);
  assert.match(ssl, /^RewriteRule \^\(\.\*\)\$ https:\/\/contoh\.com\/\$1 \[R=301,L\]$/m);
  assert.throws(() => htaccessRedirect([]), /daftar redirect harus array berisi minimal satu/);
  assert.throws(() => htaccessRedirect([{ dari: 'lama', ke: '/baru' }]), /Path "dari" harus diawali "/);
  assert.throws(() => htaccessRedirect([{ dari: '/lama', ke: 'ftp://x' }]), /Path "ke" harus path "\/" atau URL/);
  assert.throws(() => htaccessForceSsl('bukan domain'), /domain tidak valid/);
});

// ---------------- #634 secret ----------------

test('secretBuat & apiKeyBuat: panjang, format, prefix, dan error', () => {
  assert.match(secretBuat(), /^[0-9a-f]{32}$/);
  assert.match(secretBuat(16), /^[0-9a-f]{16}$/);
  assert.match(secretBuat(24, { format: 'base62' }), /^[A-Za-z0-9]{24}$/);
  assert.match(secretBuat(32, { format: 'base64url' }), /^[A-Za-z0-9_-]{32}$/);
  const a1 = apiKeyBuat();
  assert.match(a1, /^sk_[A-Za-z0-9]{32}$/);
  assert.equal(a1.length, 35);
  assert.match(apiKeyBuat('bot_'), /^bot_[A-Za-z0-9]{32}$/);
  assert.notEqual(secretBuat(32), secretBuat(32), 'dua pemanggilan harus hasil beda');
  assert.throws(() => secretBuat(4), /panjang harus bilangan bulat 8-512/);
  assert.throws(() => secretBuat(32, { format: /** @type {any} */ ('base58') }), /format "base58" tidak dikenal\. Pilihan: hex, base64url, base62\./);
  assert.throws(() => apiKeyBuat('sk!'), /prefix tidak valid/);
});

// ---------------- #635 basic auth ----------------

test('basicAuthHeader & basicAuthCek: base64 benar dan cek konstanta-waktu', () => {
  const header = basicAuthHeader('admin', 'rahasia');
  assert.equal(header, `Authorization: Basic ${Buffer.from('admin:rahasia', 'utf8').toString('base64')}`);
  assert.match(header, /^Authorization: Basic [A-Za-z0-9+/=]+$/);
  assert.equal(basicAuthCek(header, 'admin', 'rahasia'), true);
  assert.equal(basicAuthCek(header, 'admin', 'salah'), false);
  assert.equal(basicAuthCek(header, 'root', 'rahasia'), false);
  assert.equal(basicAuthCek('Bearer abc', 'admin', 'rahasia'), false);
  assert.equal(basicAuthCek('Basic bm9uY29sb24', 'admin', 'rahasia'), false, 'decode tanpa ":" → false');
  assert.throws(() => basicAuthHeader('ad:min', 'x'), /user tidak boleh kosong atau mengandung ":"/);
  assert.throws(() => basicAuthHeader('admin', 'ba\r\nru'), /pass tidak boleh mengandung karakter kontrol/);
});

// ---------------- #636 IP ----------------

test('ipCek & ipBanding: IPv4/IPv6 valid-invalid, alasan, dan sort numerik', () => {
  assert.deepEqual(ipCek('192.168.1.1'), { versi: 4, valid: true, alasan: 'Alamat IPv4 valid.' });
  assert.equal(ipCek('256.1.1.1').valid, false);
  assert.ok(ipCek('256.1.1.1').alasan.includes('di luar jangkauan'));
  assert.equal(ipCek('01.2.3.4').valid, false);
  assert.ok(ipCek('01.2.3.4').alasan.includes('nol di depan'));
  assert.equal(ipCek('1.2.3').valid, false);
  const v6 = ipCek('2001:db8::ff00:42:8329');
  assert.deepEqual({ versi: v6.versi, valid: v6.valid }, { versi: 6, valid: true });
  assert.ok(ipCek('::1').valid);
  assert.ok(ipCek('::ffff:192.168.1.1').valid);
  assert.equal(ipCek('2001:db8::85a3::7334').valid, false);
  assert.equal(ipCek('12345::').valid, false);
  assert.equal(ipCek('1.2.3.4::').valid, false);
  assert.equal(ipCek('2001:db8::1:2:3:4:5:6:7').valid, false, ' "::" menyingkat minimal satu grup');
  assert.ok(ipCek('').alasan.includes('tidak boleh kosong'));
  const urut = ['192.168.1.10', '10.0.0.2', '172.16.0.1'].sort(ipBanding);
  assert.deepEqual(urut, ['10.0.0.2', '172.16.0.1', '192.168.1.10']);
  assert.equal(ipBanding('10.0.0.1', '10.0.0.1'), 0);
  assert.throws(() => ipBanding('::1', '10.0.0.1'), /ipBanding hanya mendukung IPv4/);
});

// ---------------- #637 chmod ----------------

test('chmodAngka, chmodSimbol, chmodJelaskan: 754 ↔ rwxr-xr-- dan penjelasan', () => {
  assert.equal(chmodAngka('rwxr-xr--'), 754);
  assert.equal(chmodSimbol(754), 'rwxr-xr--');
  assert.equal(chmodSimbol(0), '---------');
  assert.equal(chmodAngka(chmodSimbol(640)), 640);
  const j = chmodJelaskan(640);
  assert.match(j, /^chmod 640 berarti:$/m);
  assert.match(j, /- Owner \(pemilik\) \(rw-\): baca, tulis$/m);
  assert.match(j, /- Group \(grup\) \(r--\): baca$/m);
  assert.match(j, /- Lainnya \(other\) \(---\): tanpa izin$/m);
  assert.throws(() => chmodAngka('rwxr'), /Simbol permission tidak valid/);
  assert.throws(() => chmodAngka('rrwr-xr--'), /Simbol permission tidak valid/);
  assert.throws(() => chmodSimbol(999), /Angka chmod harus bilangan bulat okal 0-777/);
  assert.throws(() => chmodJelaskan(-1), /Angka chmod harus bilangan bulat okal 0-777/);
});

// ---------------- #638 CSV → SQL INSERT ----------------

test('csvKeInsert: escape kutip, angka otomatis, NULL, dan validasi kolom', () => {
  const stmts = csvKeInsert(
    'nama,usia,kota\nBudi,30,"Jakarta Selatan"\nD\'Ani,25,Bandung\nEko,,2.5\n',
    'siswa',
  );
  assert.deepEqual(stmts, [
    "INSERT INTO siswa (nama, usia, kota) VALUES ('Budi', 30, 'Jakarta Selatan');",
    "INSERT INTO siswa (nama, usia, kota) VALUES ('D''Ani', 25, 'Bandung');",
    "INSERT INTO siswa (nama, usia, kota) VALUES ('Eko', NULL, 2.5);",
  ]);
  assert.throws(() => csvKeInsert('a,b\n1\n', 't'), /Baris 2 punya 1 kolom, header punya 2\./);
  assert.throws(() => csvKeInsert('a,b\n1,2\n', '1tabel'), /Nama tabel tidak valid/);
  assert.throws(() => csvKeInsert('a,b', 't'), /CSV harus berisi baris header dan minimal satu baris data/);
  assert.throws(() => csvKeInsert('a,"b,c\n1,2,3\n', 't'), /Tanda kutip CSV tidak ditutup/);
});

// ---------------- #639 CSV bersih ----------------

test('csvBersih: hapus duplikat & kosong, trim sel, ringkasan teks', () => {
  const masuk = ['nama, usia', 'Budi, 30', '', 'Budi,  30', ' , ', 'Sari, 25', '  '].join('\n');
  const h = csvBersih(masuk);
  assert.equal(h.csv, 'nama,usia\nBudi,30\nSari,25\n');
  assert.equal(h.dihapusDuplikat, 1);
  assert.equal(h.dihapusKosong, 2);
  assert.equal(h.teks, 'Dihapus 2 baris kosong dan 1 baris duplikat.');
  const tanpaOpsi = csvBersih('a,b\n 1 , 2 \n 3 ,4', { hapusDuplikat: false, hapusKosong: false, trim: false });
  assert.equal(tanpaOpsi.csv, 'a,b\n 1 , 2 \n 3 ,4\n');
  assert.equal(tanpaOpsi.teks, 'CSV sudah bersih, tidak ada baris yang dihapus.');
  assert.throws(() => csvBersih(' ,\n , '), /CSV tidak punya baris header/);
});

// ---------------- #640 pivot ----------------

test('pivotTabel: sum/count/avg benar dan teks ASCII ada Total', () => {
  const data = [
    { kota: 'Jakarta', produk: 'A', omzet: 100 },
    { kota: 'Jakarta', produk: 'A', omzet: 200 },
    { kota: 'Jakarta', produk: 'B', omzet: 50 },
    { kota: 'Bandung', produk: 'A', omzet: 30 },
  ];
  const sum = pivotTabel(data, { baris: 'kota', kolom: 'produk', nilai: 'omzet', agregat: 'sum' });
  assert.deepEqual(sum.pivot.Jakarta, { A: 300, B: 50 });
  assert.deepEqual(sum.pivot.Bandung, { A: 30, B: 0 });
  assert.match(sum.teks, /Total/);
  assert.match(sum.teks, /380/);
  const avg = pivotTabel(data, { baris: 'kota', kolom: 'produk', nilai: 'omzet', agregat: 'avg' });
  assert.equal(avg.pivot.Jakarta.A, 150);
  const count = pivotTabel(data, { baris: 'kota', kolom: 'produk', nilai: 'omzet', agregat: 'count' });
  assert.equal(count.pivot.Jakarta.A, 2);
  assert.match(count.teks, /^kota +\| A \| B \| Total$/m);
  assert.throws(() => pivotTabel([], { baris: 'kota', kolom: 'produk', nilai: 'omzet' }), /barisArray harus array berisi minimal satu/);
  assert.throws(() => pivotTabel([{ kota: 'X' }], { baris: 'kota', kolom: 'produk', nilai: 'omzet' }), /Baris 1 tidak punya kunci "produk"/);
  assert.throws(() => pivotTabel(data, { baris: 'kota', kolom: 'produk', nilai: 'omzet', agregat: /** @type {any} */ ('max') }), /agregat "max" tidak dikenal\. Pilihan: sum, count, avg\./);
});

// ---------------- #641 outlier ----------------

test('outlierDeteksi: IQR tepat, zscore, statistik, dan validasi minimal', () => {
  const iqr = outlierDeteksi([1, 2, 3, 4, 5, 6, 7, 8, 100], { metode: 'iqr', ambang: 1.5 });
  assert.deepEqual(iqr.outlier, [100]);
  assert.equal(iqr.batas.bawah, -3);
  assert.equal(iqr.batas.atas, 13);
  assert.equal(iqr.median, 5);
  assert.ok(Math.abs(iqr.mean - 136 / 9) < 1e-9);
  assert.match(iqr.teks, /Terdeteksi 1 outlier \(metode iqr\): 100\. Batas -3 – 13\./);
  const bersih = outlierDeteksi([10, 12, 11, 13, 12, 14]);
  assert.deepEqual(bersih.outlier, []);
  assert.match(bersih.teks, /Tidak ada outlier/);
  const z = outlierDeteksi([10, 12, 11, 13, 12, 60], { metode: 'zscore', ambang: 2 });
  assert.deepEqual(z.outlier, [60]);
  assert.ok(Math.abs(z.batas.atas - 55.7897) < 0.001);
  assert.throws(() => outlierDeteksi([1, 2, 3, 4]), /butuh minimal 5 nilai/);
  assert.throws(() => outlierDeteksi(/** @type {any} */ ([1, 2, 3, 4, 'x'])), /angka finite/);
  assert.throws(() => outlierDeteksi([1, 2, 3, 4, 5], { metode: /** @type {any} */ ('mad') }), /metode "mad" tidak dikenal\. Pilihan: iqr, zscore\./);
  assert.throws(() => outlierDeteksi([1, 2, 3, 4, 5], { ambang: -1 }), /ambang harus angka positif/);
});
