// Devkit5: 21 fitur infrastruktur developer (katalog #621-#641) untuk command
// dev bot: generator systemd (#621), nginx reverse proxy (#622), docker-compose
// (#623), GitHub Actions workflow (#624), .editorconfig (#625), generator
// lisensi (#626), CHANGELOG dari commit (#627), semver bump/banding (#628),
// snippet SSH config (#629), validator & pretty XML (#630), konverter TOML ↔
// JSON (#631), header keamanan CSP/HSTS (#632), .htaccess redirect (#633),
// secret acak & API key (#634), header Basic Auth (#635), validator IP (#636),
// kalkulator chmod (#637), CSV → SQL INSERT (#638), pembersih CSV (#639),
// pivot tabel (#640), dan deteksi outlier (#641). Semua fungsi murni
// (stateless), tanpa jaringan, tanpa dependensi eksternal.
// Dipakai command .systemd, .nginx, .compose, .actions, .editorconfig, .lisensi,
// .changelog, .semver, .ssh, .xmlcek, .toml, .security, .htaccess, .secret,
// .basicauth, .ipcek, .chmod, .csvinsert, .csvbersih, .pivot, dan .outlier.

import crypto from 'node:crypto';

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

/** @param {number} x @returns {string} */
function formatAngka(x) {
  return Number.isInteger(x) ? String(x) : String(Number(x.toFixed(4)));
}

/** @param {string} teks @param {number} posisi @returns {number} */
function barisDari(teks, posisi) {
  let baris = 1;
  for (let i = 0; i < posisi && i < teks.length; i++) {
    if (teks[i] === '\n') baris++;
  }
  return baris;
}

/** Pola hostname (boleh diawali "*.") untuk nginx & .htaccess. */
const RE_DOMAIN = /^(?:\*\.)?(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/i;

/** @param {string} baris @returns {string[]} Satu baris CSV dipisah koma sadar-kutip. */
function csvPisah(baris) {
  const hasil = [];
  let kini = '';
  let dalam = false;
  for (let i = 0; i < baris.length; i++) {
    const ch = baris[i];
    if (dalam) {
      if (ch === '"' && baris[i + 1] === '"') {
        kini += '"';
        i++;
      } else if (ch === '"') dalam = false;
      else kini += ch;
    } else if (ch === '"') dalam = true;
    else if (ch === ',') {
      hasil.push(kini);
      kini = '';
    } else kini += ch;
  }
  if (dalam) throw new Error(`Tanda kutip CSV tidak ditutup pada baris: "${baris}".`);
  hasil.push(kini);
  return hasil;
}

// --- #621 generator systemd service ---

/**
 * @typedef {{ nama: string, execPath: string, workingDir?: string, user?: string, deskripsi?: string }} OpsiSystemd
 */

/**
 * Hasilkan berkas unit systemd lengkap untuk layanan: Restart=always,
 * RestartSec=5, After=network.target, WantedBy=multi-user.target.
 * execPath boleh memuat argumen (token pertama harus path absolut).
 * @param {OpsiSystemd} opsi nama layanan, execPath absolut (boleh + argumen), workingDir, user, deskripsi opsional.
 * @returns {string} Isi berkas .service dengan baris baru di akhir.
 */
export function systemdBuat(opsi) {
  const o = opsi ?? {};
  const nama = cekTeks(o.nama, 'nama');
  if (!/^[A-Za-z0-9][A-Za-z0-9_.@-]*$/.test(nama)) {
    throw new Error(`nama layanan tidak valid: "${nama}". Pakai huruf, angka, titik, garis, @, _ (contoh: shiro-bot).`);
  }
  const execPath = cekTeks(o.execPath, 'execPath');
  const tokenPertama = execPath.split(/\s+/)[0];
  if (!tokenPertama.startsWith('/')) {
    throw new Error(`execPath harus diawali path absolut: "${execPath}" (contoh: /usr/bin/node index.js).`);
  }
  let workingDir = '';
  if (o.workingDir !== undefined && o.workingDir !== null && String(o.workingDir).trim() !== '') {
    workingDir = String(o.workingDir).trim();
    if (!workingDir.startsWith('/')) throw new Error(`workingDir harus path absolut diawali "/": "${workingDir}".`);
  }
  let user = '';
  if (o.user !== undefined && o.user !== null && String(o.user).trim() !== '') {
    user = String(o.user).trim();
    if (/\s/.test(user)) throw new Error(`user tidak boleh mengandung spasi: "${user}".`);
  }
  const deskripsi = o.deskripsi === undefined || o.deskripsi === null || String(o.deskripsi).trim() === ''
    ? `Layanan ${nama}`
    : String(o.deskripsi).trim();
  const baris = [
    '[Unit]',
    `Description=${deskripsi}`,
    'After=network.target',
    '',
    '[Service]',
    'Type=simple',
    `ExecStart=${execPath}`,
  ];
  if (workingDir) baris.push(`WorkingDirectory=${workingDir}`);
  if (user) baris.push(`User=${user}`);
  baris.push(
    'Restart=always',
    'RestartSec=5',
    'Environment=NODE_ENV=production',
    'StandardOutput=journal',
    'StandardError=journal',
    '',
    '[Install]',
    'WantedBy=multi-user.target',
  );
  return `${baris.join('\n')}\n`;
}

// --- #622 generator nginx reverse proxy ---

/**
 * @typedef {{ domain: string, port: number, websocket?: boolean, ssl?: boolean, email?: string }} OpsiNginx
 */

/**
 * Hasilkan konfigurasi nginx reverse proxy: server block dengan proxy_pass ke
 * 127.0.0.1:port, header X-Real-IP/X-Forwarded-*, dan dukungan upgrade
 * WebSocket. Bila ssl true, hasilkan pula blok redirect http→https dan blok
 * 443 dengan placeholder sertifikat Let's Encrypt (jalankan certbot).
 * @param {OpsiNginx} opsi domain (boleh "*.contoh.com"), port backend, websocket (default true), ssl (default false), email opsional certbot.
 * @returns {string} Konfigurasi nginx lengkap dengan baris baru di akhir.
 */
export function nginxProxyBuat(opsi) {
  const o = opsi ?? {};
  const domain = cekTeks(o.domain, 'domain').toLowerCase();
  if (!RE_DOMAIN.test(domain)) {
    throw new Error(`domain tidak valid: "${domain}". Contoh: api.contoh.com atau *.contoh.com.`);
  }
  const port = cekInt(o.port, 'port', 1, 65535);
  const websocket = o.websocket !== false;
  const ssl = o.ssl === true;
  let email = '';
  if (o.email !== undefined && o.email !== null && String(o.email).trim() !== '') {
    email = String(o.email).trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error(`email tidak valid: "${email}".`);
  }
  const lokasi = [
    '  location / {',
    `    proxy_pass http://127.0.0.1:${port};`,
    '    proxy_http_version 1.1;',
    '    proxy_set_header Host $host;',
    '    proxy_set_header X-Real-IP $remote_addr;',
    '    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;',
    '    proxy_set_header X-Forwarded-Proto $scheme;',
  ];
  if (websocket) {
    lokasi.push(
      '    proxy_set_header Upgrade $http_upgrade;',
      '    proxy_set_header Connection "upgrade";',
    );
  }
  lokasi.push('    proxy_read_timeout 60s;', '  }');
  /** @type {string[]} */
  const baris = [`# Reverse proxy ${domain} → 127.0.0.1:${port} — dibuat devkit5 (#622)`, ''];
  if (ssl) {
    const perintah = `# Jalankan: sudo certbot --nginx -d ${domain}${email ? ` -m ${email} --agree-tos` : ''}`;
    baris.push(perintah);
    baris.push(
      'server {',
      '  listen 80;',
      `  server_name ${domain};`,
      '  return 301 https://$host$request_uri;',
      '}',
      '',
      'server {',
      '  listen 443 ssl;',
      `  server_name ${domain};`,
      '',
      `  ssl_certificate /etc/letsencrypt/live/${domain}/fullchain.pem;`,
      `  ssl_certificate_key /etc/letsencrypt/live/${domain}/privkey.pem;`,
      '',
    );
  } else {
    baris.push('server {', '  listen 80;', `  server_name ${domain};`, '');
  }
  baris.push(...lokasi, '}');
  return `${baris.join('\n')}\n`;
}

// --- #623 generator docker-compose sederhana ---

/**
 * @typedef {{ nama: string, image: string, port?: number | string, env?: Record<string, string>, volume?: string }} LayananCompose
 */

/**
 * Hasilkan berkas docker-compose.yml sederhana: blok services dengan image,
 * ports ("host:kontainer"), environment, dan volumes. Indentasi 2 spasi.
 * @param {{ nama: string, layanan: LayananCompose[] }} opsi nama proyek (huruf kecil) dan daftar layanan.
 * @returns {string} YAML docker-compose lengkap dengan baris baru di akhir.
 */
export function composeBuat(opsi) {
  const o = opsi ?? {};
  const nama = cekTeks(o.nama, 'nama').toLowerCase();
  if (!/^[a-z0-9][a-z0-9_-]*$/.test(nama)) {
    throw new Error(`nama proyek compose tidak valid: "${nama}". Pakai huruf kecil, angka, - atau _ (contoh: shiro-md).`);
  }
  if (!Array.isArray(o.layanan) || o.layanan.length === 0) {
    throw new Error('layanan harus array berisi minimal satu layanan.');
  }
  const baris = [`name: ${nama}`, '', 'services:'];
  for (const l of o.layanan) {
    const ln = cekTeks(l?.nama, 'nama layanan');
    if (!/^[a-z0-9][a-z0-9_-]*$/i.test(ln)) throw new Error(`nama layanan tidak valid: "${ln}".`);
    const image = cekTeks(l.image, `image layanan "${ln}"`);
    if (/\s/.test(image)) throw new Error(`image layanan "${ln}" tidak boleh mengandung spasi.`);
    baris.push(`  ${ln}:`, `    image: ${image}`);
    if (l.port !== undefined && l.port !== null) {
      const p = typeof l.port === 'number' ? `${l.port}:${l.port}` : String(l.port).trim();
      if (!/^\d{1,5}:\d{1,5}$/.test(p)) {
        throw new Error(`port layanan "${ln}" harus angka atau "host:kontainer" (contoh: 8080:80).`);
      }
      baris.push('    ports:', `      - "${p}"`);
    }
    const env = l.env ?? {};
    const kunciEnv = Object.keys(env);
    if (kunciEnv.length > 0) {
      baris.push('    environment:');
      for (const k of kunciEnv) {
        if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(k)) throw new Error(`Kunci environment tidak valid: "${k}".`);
        baris.push(`      ${k}: "${String(env[k]).replace(/"/g, '\\"')}"`);
      }
    }
    if (l.volume !== undefined && l.volume !== null && String(l.volume).trim() !== '') {
      const v = String(l.volume).trim();
      if (/\s/.test(v)) throw new Error(`volume layanan "${ln}" tidak boleh mengandung spasi: "${v}".`);
      baris.push('    volumes:', `      - ${v}`);
    }
  }
  return `${baris.join('\n')}\n`;
}

// --- #624 generator GitHub Actions workflow ---

/**
 * @typedef {{ nama?: string, nodeVersi?: string, testScript?: string, branch?: string }} OpsiActions
 */

/**
 * Hasilkan workflow GitHub Actions CI: trigger push & pull_request pada branch,
 * setup-node dengan cache npm, lalu npm ci, build, dan test.
 * @param {OpsiActions} [opsi] nama workflow (default CI), versi Node (default 20), script test (default npm test), branch (default main).
 * @returns {string} YAML workflow lengkap dengan baris baru di akhir.
 */
export function actionsBuat(opsi = {}) {
  const o = opsi ?? {};
  const nama = o.nama === undefined || o.nama === null || String(o.nama).trim() === ''
    ? 'CI'
    : String(o.nama).trim();
  const nodeVersi = cekTeks(o.nodeVersi ?? '20', 'nodeVersi');
  if (/\s/.test(nodeVersi)) throw new Error(`nodeVersi tidak boleh mengandung spasi: "${nodeVersi}" (contoh: 20).`);
  const testScript = cekTeks(o.testScript ?? 'npm test', 'testScript');
  const branch = cekTeks(o.branch ?? 'main', 'branch');
  if (!/^[\w./-]+$/.test(branch)) throw new Error(`branch tidak valid: "${branch}".`);
  const baris = [
    `# CI workflow — dibuat devkit5 (#624)`,
    `name: ${nama}`,
    '',
    'on:',
    '  push:',
    `    branches: [${branch}]`,
    '  pull_request:',
    `    branches: [${branch}]`,
    '',
    'jobs:',
    '  test:',
    '    runs-on: ubuntu-latest',
    '    steps:',
    '      - uses: actions/checkout@v4',
    '      - uses: actions/setup-node@v4',
    '        with:',
    `          node-version: '${nodeVersi}'`,
    '          cache: npm',
    '      - run: npm ci',
    '      - run: npm run build --if-present',
    `      - run: ${testScript}`,
  ];
  return `${baris.join('\n')}\n`;
}

// --- #625 generator .editorconfig ---

/** Kunci stack yang punya template .editorconfig (#625). */
export const STACK_EDITORCONFIG = ['node', 'python', 'go', 'umum'];

/** @type {Record<string, string | undefined>} Nama lain stack → kunci template (#625). */
const ALIAS_EDITORCONFIG = { nodejs: 'node', py: 'python', python3: 'python', golang: 'go' };

/** @type {Record<string, any>} Baris .editorconfig per stack (#625). */
const EDITORCONFIG_TEMPLATE = {
  node: [
    'root = true',
    '',
    '[*]',
    'charset = utf-8',
    'end_of_line = lf',
    'insert_final_newline = true',
    'trim_trailing_whitespace = true',
    'indent_style = space',
    'indent_size = 2',
    '',
    '[*.{js,mjs,cjs,ts,json,yml,yaml,md}]',
    'indent_style = space',
    'indent_size = 2',
  ],
  python: [
    'root = true',
    '',
    '[*]',
    'charset = utf-8',
    'end_of_line = lf',
    'insert_final_newline = true',
    'trim_trailing_whitespace = true',
    '',
    '[*.py]',
    'indent_style = space',
    'indent_size = 4',
    'max_line_length = 100',
  ],
  go: [
    'root = true',
    '',
    '[*]',
    'charset = utf-8',
    'end_of_line = lf',
    'insert_final_newline = true',
    'trim_trailing_whitespace = true',
    '',
    '[*.go]',
    'indent_style = tab',
    'tab_width = 4',
  ],
  umum: [
    'root = true',
    '',
    '[*]',
    'charset = utf-8',
    'end_of_line = lf',
    'insert_final_newline = true',
    'trim_trailing_whitespace = true',
    'indent_style = space',
    'indent_size = 2',
  ],
};

/**
 * Hasilkan isi .editorconfig sesuai stack. node 2 spasi, python 4 spasi,
 * go tab, umum 2 spasi.
 * @param {string} [stack] Salah satu dari node, python, go, umum (default umum).
 * @returns {string} Isi .editorconfig lengkap dengan baris baru di akhir.
 */
export function editorconfigBuat(stack = 'umum') {
  const k = String(stack ?? 'umum').trim().toLowerCase();
  const kunci = ALIAS_EDITORCONFIG[k] ?? k;
  const isi = EDITORCONFIG_TEMPLATE[kunci];
  if (isi === undefined) {
    throw new Error(`Stack "${String(stack ?? '')}" tidak dikenal. Pilihan: ${STACK_EDITORCONFIG.join(', ')}.`);
  }
  return `${isi.join('\n')}\n`;
}

// --- #626 generator file lisensi ---

/** Jenis lisensi yang tersedia (#626). */
export const LISANSI_TERSEDIA = ['MIT', 'Apache-2.0', 'GPL-3.0', 'BSD-3', 'MPL-2.0', 'Unlicense'];

/** @type {Record<string, string | undefined>} Nama lain lisensi → kunci bank (#626). */
const ALIAS_LISENSI = {
  mit: 'MIT',
  apache: 'Apache-2.0',
  'apache-2.0': 'Apache-2.0',
  apache2: 'Apache-2.0',
  gpl: 'GPL-3.0',
  gpl3: 'GPL-3.0',
  'gpl-3.0': 'GPL-3.0',
  bsd: 'BSD-3',
  'bsd-3': 'BSD-3',
  'bsd-3-clause': 'BSD-3',
  mpl: 'MPL-2.0',
  'mpl-2.0': 'MPL-2.0',
  unlicense: 'Unlicense',
};

/** Teks inti MIT License. */
const ISI_MIT = [
  'Permission is hereby granted, free of charge, to any person obtaining a copy',
  'of this software and associated documentation files (the "Software"), to deal',
  'in the Software without restriction, including without limitation the rights',
  'to use, copy, modify, merge, publish, distribute, sublicense, and/or sell',
  'copies of the Software, and to permit persons to whom the Software is',
  'furnished to do so, subject to the following conditions:',
  '',
  'The above copyright notice and this permission notice shall be included in all',
  'copies or substantial portions of the Software.',
  '',
  'THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR',
  'IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,',
  'FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE',
  'AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER',
  'LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,',
  'OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE',
  'SOFTWARE.',
].join('\n');

/** @type {Record<string, any>} Bank template lisensi (#626). */
const LICENSI_TEMPLATE = {
  MIT: (tahun, pemilik) => ['MIT License', '', `Copyright (c) ${tahun} ${pemilik}`, '', ISI_MIT].join('\n'),
  'Apache-2.0': (tahun, pemilik) => [
    `Copyright ${tahun} ${pemilik}`,
    '',
    'Licensed under the Apache License, Version 2.0 (the "License");',
    'you may not use this file except in compliance with the License.',
    'You may obtain a copy of the License at',
    '',
    '    http://www.apache.org/licenses/LICENSE-2.0',
    '',
    'Unless required by applicable law or agreed to in writing, software',
    'distributed under the License is distributed on an "AS IS" BASIS,',
    'WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.',
    'See the License for the specific language governing permissions and',
    'limitations under the License.',
  ].join('\n'),
  'GPL-3.0': (tahun, pemilik) => [
    `Copyright (C) ${tahun} ${pemilik}`,
    '',
    'This program is free software: you can redistribute it and/or modify',
    'it under the terms of the GNU General Public License as published by',
    'the Free Software Foundation, either version 3 of the License, or',
    '(at your option) any later version.',
    '',
    'This program is distributed in the hope that it will be useful,',
    'but WITHOUT ANY WARRANTY; without even the implied warranty of',
    'MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the',
    'GNU General Public License for more details.',
    '',
    'You should have received a copy of the GNU General Public License',
    'along with this program. If not, see <https://www.gnu.org/licenses/>.',
    '',
    'Catatan: ini hanya ringkasan header. Sertakan salinan lengkap lisensi',
    'GPL-3.0 di berkas COPYING pada root repositori.',
  ].join('\n'),
  'BSD-3': (tahun, pemilik) => [
    `Copyright (c) ${tahun}, ${pemilik}`,
    'All rights reserved.',
    '',
    'Redistribution and use in source and binary forms, with or without',
    'modification, are permitted provided that the following conditions are met:',
    '',
    '1. Redistributions of source code must retain the above copyright notice,',
    '   this list of conditions and the following disclaimer.',
    '',
    '2. Redistributions in binary form must reproduce the above copyright notice,',
    '   this list of conditions and the following disclaimer in the documentation',
    '   and/or other materials provided with the distribution.',
    '',
    '3. Neither the name of the copyright holder nor the names of its',
    '   contributors may be used to endorse or promote products derived from',
    '   this software without specific prior written permission.',
    '',
    'THIS SOFTWARE IS PROVIDED BY THE COPYRIGHT HOLDERS AND CONTRIBUTORS "AS IS"',
    'AND ANY EXPRESS OR IMPLIED WARRANTIES, INCLUDING, BUT NOT LIMITED TO, THE',
    'IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS FOR A PARTICULAR PURPOSE',
    'ARE DISCLAIMED. IN NO EVENT SHALL THE COPYRIGHT HOLDER OR CONTRIBUTORS BE',
    'LIABLE FOR ANY DIRECT, INDIRECT, INCIDENTAL, SPECIAL, EXEMPLARY, OR',
    'CONSEQUENTIAL DAMAGES (INCLUDING, BUT NOT LIMITED TO, PROCUREMENT OF',
    'SUBSTITUTE GOODS OR SERVICES; LOSS OF USE, DATA, OR PROFITS; OR BUSINESS',
    'INTERRUPTION) HOWEVER CAUSED AND ON ANY THEORY OF LIABILITY, WHETHER IN',
    'CONTRACT, STRICT LIABILITY, OR TORT (INCLUDING NEGLIGENCE OR OTHERWISE)',
    'ARISING IN ANY WAY OUT OF THE USE OF THIS SOFTWARE, EVEN IF ADVISED OF THE',
    'POSSIBILITY OF SUCH DAMAGE.',
  ].join('\n'),
  'MPL-2.0': (tahun, pemilik) => [
    `Copyright (c) ${tahun} ${pemilik}`,
    '',
    'This Source Code Form is subject to the terms of the Mozilla Public',
    'License, v. 2.0. If a copy of the MPL was not distributed with this',
    'file, You can obtain one at https://mozilla.org/MPL/2.0/.',
  ].join('\n'),
  Unlicense: () => [
    'This is free and unencumbered software released into the public domain.',
    '',
    'Anyone is free to copy, modify, publish, use, compile, sell, or',
    'distribute this software, either in source code form or as a compiled',
    'binary, for any purpose, commercial or non-commercial, and by any',
    'means.',
    '',
    'In jurisdictions that recognize copyright laws, the author or authors',
    'of this software dedicate any and all copyright interest in the',
    'software to the public domain. We make this dedication for the benefit',
    'of the public at large and to the detriment of our heirs and',
    'successors. We intend this dedication to be an overt act of',
    'relinquishment in perpetuity of all present and future rights to this',
    'software under copyright law.',
    '',
    'THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND,',
    'EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF',
    'MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT.',
    'IN NO EVENT SHALL THE AUTHORS BE LIABLE FOR ANY CLAIM, DAMAGES OR',
    'OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE,',
    'ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR',
    'OTHER DEALINGS IN THE SOFTWARE.',
    '',
    'For more information, please refer to <https://unlicense.org>',
  ].join('\n'),
};

/**
 * @typedef {{ tahun?: number, pemilik?: string }} OpsiLisensi
 */

/**
 * Hasilkan teks berkas lisensi dari bank: MIT, Apache-2.0 (ringkas), GPL-3.0
 * (ringkasan header), BSD-3, MPL-2.0 (header), Unlicense. Unlicense tidak
 * butuh pemilik; jenis lain wajib mengisi pemilik.
 * @param {string} jenis Kunci lisensi (lihat LISANSI_TERSEDIA, alias apache/gpl/bsd/mpl diterima).
 * @param {OpsiLisensi} [opsi] tahun (default tahun berjalan) dan pemilik hak cipta.
 * @returns {string} Teks lisensi lengkap dengan baris baru di akhir.
 */
export function lisensiBuat(jenis, opsi = {}) {
  const o = opsi ?? {};
  const kunci = ALIAS_LISENSI[String(jenis ?? '').trim().toLowerCase()] ?? String(jenis ?? '').trim();
  const template = /** @type {Record<string, any>} */ (LICENSI_TEMPLATE)[kunci];
  if (template === undefined) {
    throw new Error(`Jenis lisensi "${String(jenis ?? '')}" tidak dikenal. Pilihan: ${LISANSI_TERSEDIA.join(', ')}.`);
  }
  const tahun = o.tahun === undefined || o.tahun === null ? new Date().getFullYear() : cekInt(o.tahun, 'tahun', 1900, 2200);
  let pemilik = '';
  if (o.pemilik !== undefined && o.pemilik !== null && String(o.pemilik).trim() !== '') {
    pemilik = String(o.pemilik).trim();
  } else if (kunci !== 'Unlicense') {
    throw new Error('pemilik tidak boleh kosong untuk lisensi ini.');
  }
  return `${template(tahun, pemilik)}\n`;
}

// --- #627 generator CHANGELOG dari commit ---

/** @type {Record<string, string | undefined>} Tipe conventional commit → section Keep a Changelog Indonesia (#627). */
const SECTION_COMMIT = {
  feat: 'Ditambahkan',
  fix: 'Diperbaiki',
  refactor: 'Diubah',
  perf: 'Kinerja',
  chore: 'Lainnya',
  docs: 'Lainnya',
  test: 'Lainnya',
};

const URUTAN_SECTION = ['Ditambahkan', 'Diperbaiki', 'Diubah', 'Kinerja', 'Lainnya'];

/**
 * Parse daftar pesan commit conventional (feat/fix/refactor/perf/chore/docs/
 * test, opsional scope dan "!") lalu kelompokkan ke format Keep a Changelog
 * versi Indonesia. Pesan tanpa format jatuh ke section Lainnya apa adanya.
 * @param {string[]} daftarPesan Pesan commit satu baris.
 * @param {{ versi?: string }} [opsi] Label versi (default "Unreleased").
 * @returns {string} Isi CHANGELOG dengan baris baru di akhir.
 */
export function changelogDariCommit(daftarPesan, opsi = {}) {
  if (!Array.isArray(daftarPesan) || daftarPesan.length === 0) {
    throw new Error('daftarPesan harus array berisi minimal satu pesan commit.');
  }
  const versi = cekTeks(opsi.versi ?? 'Unreleased', 'versi');
  /** @type {Record<string, string[]>} */
  const kelompok = {};
  for (const mentah of daftarPesan) {
    const pesan = String(mentah ?? '').trim();
    if (!pesan) continue;
    const m = pesan.match(/^([a-zA-Z]+)(?:\(([^)]*)\))?(!)?:\s*(.+)$/);
    if (!m) {
      kelompok.Lainnya ??= [];
      kelompok.Lainnya.push(`- ${pesan}`);
      continue;
    }
    const tipe = m[1].toLowerCase();
    const scope = (m[2] ?? '').trim();
    const isi = m[4].trim();
    const label = `${m[3] === '!' ? '**BREAKING** ' : ''}${scope ? `**${scope}**: ` : ''}${isi}`;
    const section = SECTION_COMMIT[tipe] ?? 'Lainnya';
    if (kelompok[section] === undefined) kelompok[section] = [];
    kelompok[section].push(`- ${label}`);
  }
  if (Object.keys(kelompok).length === 0) {
    throw new Error('Tidak ada pesan commit yang bisa diparse.');
  }
  const tanggal = new Date().toISOString().slice(0, 10);
  const baris = [`# Changelog`, '', `## [${versi}] - ${tanggal}`];
  for (const section of URUTAN_SECTION) {
    const entri = kelompok[section];
    if (entri === undefined) continue;
    baris.push('', `### ${section}`, ...entri);
  }
  return `${baris.join('\n')}\n`;
}

// --- #628 helper semantic versioning ---

const RE_SEMVER = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-((?:0|[1-9]\d*|\d*[a-zA-Z-][0-9a-zA-Z-]*)(?:\.(?:0|[1-9]\d*|\d*[a-zA-Z-][0-9a-zA-Z-]*))*))?(?:\+([0-9a-zA-Z-]+(?:\.[0-9a-zA-Z-]+)*))?$/;

/**
 * Parse versi semver secara ketat (SemVer 2.0.0: tanpa nol di depan,
 * prerelease & build metadata opsional).
 * @param {string} versi Versi seperti "1.2.3" atau "2.0.0-rc.1".
 * @returns {{ major: number, minor: number, patch: number, prerelease: string | null }} Bagian-bagian versi.
 */
export function semverParse(versi) {
  const teks = cekTeks(versi, 'Versi');
  const m = teks.match(RE_SEMVER);
  if (!m) {
    throw new Error(`Versi bukan semver valid: "${teks}". Format: major.minor.patch[-prerelease] (contoh: 1.2.3, 2.0.0-beta.1).`);
  }
  return {
    major: Number(m[1]),
    minor: Number(m[2]),
    patch: Number(m[3]),
    prerelease: m[4] === undefined ? null : m[4],
  };
}

/**
 * Naikkan versi semver satu tingkat. major/minor/patch membuang prerelease;
 * prerelease menaikkan identifier angka terakhir (atau menambah ".0"), bila
 * belum ada prerelease maka patch naik lalu label (default beta) disematkan.
 * @param {string} versi Versi semver saat ini.
 * @param {'major'|'minor'|'patch'|'prerelease'} jenis Jenis kenaikan.
 * @param {{ label?: string }} [opsi] Label prerelease saat versi belum punya satu (default beta).
 * @returns {string} Versi baru tanpa build metadata.
 */
export function semverBump(versi, jenis, opsi = {}) {
  const v = semverParse(versi);
  const j = String(jenis ?? '').trim().toLowerCase();
  if (!['major', 'minor', 'patch', 'prerelease'].includes(j)) {
    throw new Error(`Jenis bump "${String(jenis ?? '')}" tidak dikenal. Pilihan: major, minor, patch, prerelease.`);
  }
  if (j === 'major') return `${v.major + 1}.0.0`;
  if (j === 'minor') return `${v.major}.${v.minor + 1}.0`;
  if (j === 'patch') return `${v.major}.${v.minor}.${v.patch + 1}`;
  const label = String(opsi.label ?? 'beta').trim();
  if (!/^(?:[0-9A-Za-z-]+)(?:\.[0-9A-Za-z-]+)*$/.test(label)) {
    throw new Error(`Label prerelease tidak valid: "${label}". Pakai [0-9A-Za-z-] dan titik (contoh: beta, rc.1).`);
  }
  if (v.prerelease === null) return `${v.major}.${v.minor}.${v.patch + 1}-${label}.0`;
  const ids = v.prerelease.split('.');
  const terakhir = ids[ids.length - 1];
  if (/^\d+$/.test(terakhir)) ids[ids.length - 1] = String(Number(terakhir) + 1);
  else ids.push('0');
  return `${v.major}.${v.minor}.${v.patch}-${ids.join('.')}`;
}

/**
 * Bandingkan dua versi semver sesuai aturan presedensi SemVer 2.0.0
 * (termasuk urutan prerelease: versi stabil > prerelease, angka < huruf).
 * @param {string} a Versi pertama.
 * @param {string} b Versi kedua.
 * @returns {-1|0|1} -1 bila a < b, 0 bila sama, 1 bila a > b.
 */
export function semverBanding(a, b) {
  const pa = semverParse(a);
  const pb = semverParse(b);
  if (pa.major !== pb.major) return pa.major < pb.major ? -1 : 1;
  if (pa.minor !== pb.minor) return pa.minor < pb.minor ? -1 : 1;
  if (pa.patch !== pb.patch) return pa.patch < pb.patch ? -1 : 1;
  if (pa.prerelease === null && pb.prerelease === null) return 0;
  if (pa.prerelease === null) return 1;
  if (pb.prerelease === null) return -1;
  const ia = pa.prerelease.split('.');
  const ib = pb.prerelease.split('.');
  for (let i = 0; i < Math.max(ia.length, ib.length); i++) {
    const xa = ia[i];
    const xb = ib[i];
    if (xa === undefined) return -1;
    if (xb === undefined) return 1;
    const na = /^\d+$/.test(xa);
    const nb = /^\d+$/.test(xb);
    if (na && nb) {
      if (Number(xa) !== Number(xb)) return Number(xa) < Number(xb) ? -1 : 1;
    } else if (na !== nb) {
      return na ? -1 : 1;
    } else if (xa !== xb) {
      return xa < xb ? -1 : 1;
    }
  }
  return 0;
}

// --- #629 generator snippet SSH config ---

/**
 * Hasilkan blok konfigurasi ~/.ssh/config untuk satu host.
 * @param {{ alias: string, host: string, user?: string, port?: number, key?: string }} opsi alias Host, hostname/IP, user & port (default 22) opsional, path kunci privat (~ atau /).
 * @returns {string} Blok config SSH dengan baris baru di akhir.
 */
export function sshConfigBuat(opsi) {
  const o = opsi ?? {};
  const alias = cekTeks(o.alias, 'alias');
  if (/\s/.test(alias)) throw new Error(`alias tidak boleh mengandung spasi: "${alias}".`);
  const host = cekTeks(o.host, 'host');
  if (/\s/.test(host)) throw new Error(`host tidak boleh mengandung spasi: "${host}".`);
  let user = '';
  if (o.user !== undefined && o.user !== null && String(o.user).trim() !== '') user = String(o.user).trim();
  const port = cekInt(o.port ?? 22, 'port', 1, 65535);
  let key = '';
  if (o.key !== undefined && o.key !== null && String(o.key).trim() !== '') {
    key = String(o.key).trim();
    if (!/^[~/.]/.test(key)) throw new Error(`key harus path absolut atau diawali "~": "${key}" (contoh: ~/.ssh/id_ed25519).`);
  }
  const baris = [`Host ${alias}`, `  HostName ${host}`];
  if (user) baris.push(`  User ${user}`);
  baris.push(`  Port ${port}`);
  if (key) baris.push(`  IdentityFile ${key}`);
  return `${baris.join('\n')}\n`;
}

// --- #630 validator & pretty print XML ---

const REGEX_TAG_XML = /<(\/?)([A-Za-z_][\w.:-]*)((?:"[^"]*"|'[^']*'|[^>"'])*?)(\/?)>/g;

const REGEX_TOKEN_XML = /<!--[\s\S]*?-->|<\?[\s\S]*?\?>|<![^>]*>|<(\/?)([A-Za-z_][\w.:-]*)((?:"[^"]*"|'[^']*'|[^>"'])*?)(\/?)>/g;

/** @param {string} m @returns {string} Ganti isi komentar/PI/DOCTYPE dengan spasi agar baris tetap terhitung. */
function kosongkanBlok(m) {
  return m.replace(/[^\n]/g, ' ');
}

/**
 * Cek XML: keseimbangan tag via tumpukan (self-closing & komentar diabaikan),
 * penutupan instruksi <?xml ... ?>, komentar, dan posisi deklarasi.
 * @param {string} xml Dokumen/fragmen XML.
 * @returns {{ valid: boolean, masalah: string[] }} valid true bila tidak ada masalah.
 */
export function xmlCek(xml) {
  const sumber = cekTeks(xml, 'XML');
  /** @type {string[]} */
  const masalah = [];
  let bersih = sumber.replace(/<!--[\s\S]*?-->/g, kosongkanBlok);
  if (bersih.includes('<!--')) masalah.push('Komentar XML tidak ditutup.');
  bersih = bersih.replace(/<!--[\s\S]*$/, kosongkanBlok);
  bersih = bersih.replace(/<\?[\s\S]*?\?>/g, kosongkanBlok);
  if (/<\?/.test(bersih)) masalah.push('Instruksi <?xml ... ?> tidak ditutup.');
  bersih = bersih.replace(/<!DOCTYPE[^>]*>/gi, kosongkanBlok);
  const posDek = sumber.search(/<\?xml/i);
  if (posDek > 0) masalah.push(`Deklarasi <?xml ... ?> harus di baris paling awal (ditemukan di posisi ${posDek}).`);
  /** @type {Array<{ tag: string, baris: number }>} */
  const tumpukan = [];
  for (const m of bersih.matchAll(REGEX_TAG_XML)) {
    const tag = m[2];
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
    if (/\/>$/.test(m[0])) continue;
    tumpukan.push({ tag, baris });
  }
  for (const s of tumpukan) masalah.push(`Tag <${s.tag}> tidak ditutup (baris ${s.baris}).`);
  return { valid: masalah.length === 0, masalah };
}

/**
 * Susun ulang XML dengan indentasi: elemen, komentar, instruksi, dan teks di
 * baris sendiri. Teks tetap apa adanya (hanya dirapikan di tepi).
 * @param {string} xml Dokumen/fragmen XML.
 * @param {number} [indent] Jumlah spasi per level (default 2, 1-8).
 * @returns {string} XML tersusun rapi dengan baris baru di akhir.
 */
export function xmlPretty(xml, indent = 2) {
  const sumber = cekTeks(xml, 'XML');
  const ukuran = cekInt(indent ?? 2, 'indent', 1, 8);
  const pad = ' '.repeat(ukuran);
  /** @type {string[]} */
  const baris = [];
  let depth = 0;
  let idx = 0;
  for (const m of sumber.matchAll(REGEX_TOKEN_XML)) {
    const awal = m.index ?? 0;
    const teks = sumber.slice(idx, awal).trim();
    if (teks) baris.push(pad.repeat(depth) + teks);
    const token = m[0];
    const penutup = token.startsWith('</');
    const mandiri = token.startsWith('<!--') || token.startsWith('<?') || token.startsWith('<!') || token.endsWith('/>');
    if (penutup) depth = Math.max(0, depth - 1);
    baris.push(pad.repeat(depth) + token);
    if (!penutup && !mandiri) depth++;
    idx = awal + token.length;
  }
  const sisa = sumber.slice(idx).trim();
  if (sisa) baris.push(pad.repeat(depth) + sisa);
  if (baris.length === 0) throw new Error('XML tidak berisi elemen apa pun.');
  return `${baris.join('\n')}\n`;
}

// --- #631 konverter TOML ↔ JSON ---

/** @param {string} kunci @returns {boolean} kunci TOML polos [A-Za-z0-9_-]+. */
function kunciTomlValid(kunci) {
  return /^[A-Za-z0-9_-]+$/.test(kunci);
}

/** @param {string} baris @returns {string} buang komentar # di luar tanda kutip. */
function buangKomentarToml(baris) {
  let dalam = '';
  for (let i = 0; i < baris.length; i++) {
    const ch = baris[i];
    if (dalam) {
      if (ch === '\\' && dalam === '"' && i + 1 < baris.length) i++;
      else if (ch === dalam) dalam = '';
    } else if (ch === '"' || ch === "'") dalam = ch;
    else if (ch === '#') return baris.slice(0, i);
  }
  return baris;
}

/** @param {string} s @param {number} barisKe @returns {string | number | boolean | any[]} nilai TOML tunggal. */
function tomlNilai(s, barisKe) {
  if (s === 'true') return true;
  if (s === 'false') return false;
  if (s.startsWith('"') || s.startsWith("'")) {
    const q = s[0];
    if (s.length < 2 || !s.endsWith(q)) throw new Error(`String TOML tidak ditutup pada baris ${barisKe}: ${s}.`);
    const isi = s.slice(1, -1);
    if (q === "'") return isi;
    return isi.replace(/\\(.)/g, (_, c) => (c === 'n' ? '\n' : c === 't' ? '\t' : c));
  }
  if (s.startsWith('[')) {
    if (!s.endsWith(']')) throw new Error(`Array TOML tidak ditutup pada baris ${barisKe}: ${s}.`);
    const isi = s.slice(1, -1).trim();
    if (isi === '') return [];
    return pisahKomaToml(isi).map((item) => tomlNilai(item.trim(), barisKe));
  }
  if (/^[+-]?\d+$/.test(s)) return Number(s);
  if (/^[+-]?(?:\d+\.\d*|\.\d+|\d+(?=[eE]))(?:[eE][+-]?\d+)?$/.test(s)) return Number(s);
  throw new Error(`Nilai TOML tidak dikenal pada baris ${barisKe}: "${s}".`);
}

/** @param {string} s @returns {string[]} pisah koma di luar kutip & kurung siku. */
function pisahKomaToml(s) {
  const hasil = [];
  let kini = '';
  let dalam = '';
  let bracket = 0;
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (dalam) {
      if (ch === '\\' && dalam === '"' && i + 1 < s.length) {
        kini += ch + s[i + 1];
        i++;
      } else {
        kini += ch;
        if (ch === dalam) dalam = '';
      }
    } else if (ch === '"' || ch === "'") {
      dalam = ch;
      kini += ch;
    } else if (ch === '[') {
      bracket++;
      kini += ch;
    } else if (ch === ']') {
      bracket--;
      kini += ch;
    } else if (ch === ',' && bracket === 0) {
      hasil.push(kini);
      kini = '';
    } else kini += ch;
  }
  if (kini.trim() !== '') hasil.push(kini);
  return hasil;
}

/**
 * Parse TOML sederhana: komentar (#), tabel [nama] & sub-tabel [a.b],
 * array-of-tables [[nama]], dan key = value bertipe string ("..."/'...'),
 * integer, float, boolean, serta array satu baris.
 * @param {string} tomlString Isi berkas TOML.
 * @returns {Record<string, any>} Objek hasil parse.
 */
export function tomlKeJson(tomlString) {
  const teks = cekTeks(tomlString, 'TOML');
  /** @type {Record<string, any>} */
  const hasil = {};
  let tabel = hasil;
  const daftarBaris = teks.split(/\r?\n/);
  for (let i = 0; i < daftarBaris.length; i++) {
    const mentah = buangKomentarToml(daftarBaris[i]).trim();
    if (mentah === '') continue;
    const mAot = mentah.match(/^\[\[([^\]]+)\]\]$/);
    if (mAot) {
      const path = mAot[1].split('.').map((s) => s.trim());
      tabel = hasil;
      for (let d = 0; d < path.length; d++) {
        const seg = path[d];
        if (!kunciTomlValid(seg)) throw new Error(`Nama tabel tidak valid pada baris ${i + 1}: "${seg}".`);
        if (d === path.length - 1) {
          if (!Array.isArray(tabel[seg])) tabel[seg] = [];
          const baru = {};
          tabel[seg].push(baru);
          tabel = baru;
        } else {
          if (typeof tabel[seg] !== 'object' || tabel[seg] === null || Array.isArray(tabel[seg])) tabel[seg] = {};
          tabel = tabel[seg];
        }
      }
      continue;
    }
    const mTabel = mentah.match(/^\[([^\]]+)\]$/);
    if (mTabel) {
      const path = mTabel[1].split('.').map((s) => s.trim());
      tabel = hasil;
      for (const seg of path) {
        if (!kunciTomlValid(seg)) throw new Error(`Nama tabel tidak valid pada baris ${i + 1}: "${seg}".`);
        if (typeof tabel[seg] !== 'object' || tabel[seg] === null || Array.isArray(tabel[seg])) tabel[seg] = {};
        tabel = tabel[seg];
      }
      continue;
    }
    const mKv = mentah.match(/^([A-Za-z0-9_-]+)\s*=\s*(.+)$/);
    if (!mKv) throw new Error(`Baris tidak valid pada baris ${i + 1}: "${mentah}". Format: key = nilai.`);
    if (mKv[1] in tabel) throw new Error(`Kunci "${mKv[1]}" duplikat pada baris ${i + 1}.`);
    tabel[mKv[1]] = tomlNilai(mKv[2].trim(), i + 1);
  }
  return hasil;
}

/** @param {unknown} nilai @returns {string} nilai TOML inline. */
function tomlSer(nilai) {
  if (typeof nilai === 'string') {
    return `"${nilai.replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\n/g, '\\n').replace(/\t/g, '\\t')}"`;
  }
  if (typeof nilai === 'number') {
    if (!Number.isFinite(nilai)) throw new Error('Angka NaN/Infinity tidak didukung TOML.');
    return String(nilai);
  }
  if (typeof nilai === 'boolean') return String(nilai);
  if (Array.isArray(nilai)) return `[${nilai.map((x) => tomlSer(x)).join(', ')}]`;
  throw new Error(`Tipe ${nilai === null ? 'null' : typeof nilai} tidak didukung nilai TOML inline.`);
}

/**
 * Serialisasi objek JSON ke TOML: skalar & array skalar jadi key = value,
 * objek jadi [tabel] (bertingkat via titik), array berisi objek jadi
 * [[array-of-tables]]. Skalar selalu ditulis sebelum header tabel.
 * @param {Record<string, unknown>} obj Objek sumber (bukan array/primitif).
 * @returns {string} Isi TOML lengkap dengan baris baru di akhir.
 */
export function jsonKeToml(obj) {
  if (typeof obj !== 'object' || obj === null || Array.isArray(obj)) {
    throw new Error('jsonKeToml butuh objek (bukan array, null, atau primitif).');
  }
  /** @type {string[]} */
  const baris = [];
  const tulisTabel = (data, path, aotMode) => {
    /** @type {string[]} */
    const skalar = [];
    /** @type {Array<[string, any]>} */
    const ditunda = [];
    for (const [k, v] of Object.entries(data)) {
      if (!kunciTomlValid(k)) throw new Error(`Kunci TOML tidak valid: "${k}". Pakai [A-Za-z0-9_-].`);
      const objekMurni = v !== null && typeof v === 'object' && !Array.isArray(v);
      const aot = Array.isArray(v) && v.length > 0 && v.every((x) => x !== null && typeof x === 'object' && !Array.isArray(x));
      if (objekMurni || aot) ditunda.push([k, v]);
      else skalar.push(`${k} = ${tomlSer(v)}`);
    }
    if (path !== '') {
      if (baris.length > 0) baris.push('');
      baris.push(aotMode ? `[[${path}]]` : `[${path}]`);
    }
    baris.push(...skalar);
    for (const [k, v] of ditunda) {
      const p = path ? `${path}.${k}` : k;
      if (Array.isArray(v)) {
        for (const item of v) tulisTabel(item, p, true);
      } else tulisTabel(v, p, false);
    }
  };
  tulisTabel(obj, '', false);
  return `${baris.join('\n')}\n`;
}

// --- #632 generator header keamanan ---

/** @type {string} CSP default ketat (#632). */
const CSP_DEFAULT = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self'",
  "img-src 'self' data:",
  "font-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "frame-ancestors 'none'",
  "form-action 'self'",
].join('; ');

const REFERRER_VALID = [
  'no-referrer',
  'no-referrer-when-downgrade',
  'same-origin',
  'origin',
  'origin-when-cross-origin',
  'strict-origin',
  'strict-origin-when-cross-origin',
  'unsafe-url',
];

/**
 * @typedef {{ csp?: string, hsts?: boolean, frame?: string, referrer?: string, format?: 'nginx'|'express' }} OpsiSecurity
 */

/**
 * Hasilkan kumpulan header keamanan: CSP (default ketat), X-Content-Type-Options,
 * X-Frame-Options, Referrer-Policy, dan HSTS. Format keluaran nginx
 * (add_header ... always;) atau express (res.setHeader(...)).
 * @param {OpsiSecurity} [opsi] csp, hsts (default true), frame DENY|SAMEORIGIN (default DENY), referrer (default strict-origin-when-cross-origin), format (default nginx).
 * @returns {string} Baris-baris header siap tempel dengan baris baru di akhir.
 */
export function securityHeaderBuat(opsi = {}) {
  const o = opsi ?? {};
  const csp = o.csp === undefined || o.csp === null || String(o.csp).trim() === '' ? CSP_DEFAULT : String(o.csp).trim();
  const hsts = o.hsts !== false;
  const frame = String(o.frame ?? 'DENY').trim().toUpperCase();
  if (frame !== 'DENY' && frame !== 'SAMEORIGIN') {
    throw new Error(`frame harus DENY atau SAMEORIGIN, diterima: "${String(o.frame ?? '')}".`);
  }
  const referrer = String(o.referrer ?? 'strict-origin-when-cross-origin').trim();
  if (!REFERRER_VALID.includes(referrer)) {
    throw new Error(`referrer "${referrer}" tidak dikenal. Pilihan: ${REFERRER_VALID.join(', ')}.`);
  }
  const format = String(o.format ?? 'nginx').trim().toLowerCase();
  if (format !== 'nginx' && format !== 'express') {
    throw new Error(`format "${String(o.format ?? '')}" tidak dikenal. Pilihan: nginx, express.`);
  }
  /** @type {Array<[string, string]>} */
  const header = [
    ['Content-Security-Policy', csp],
    ['X-Content-Type-Options', 'nosniff'],
    ['X-Frame-Options', frame],
    ['Referrer-Policy', referrer],
  ];
  if (hsts) header.push(['Strict-Transport-Security', 'max-age=31536000; includeSubDomains']);
  if (format === 'nginx') {
    return `${header.map(([k, v]) => `add_header ${k} "${v}" always;`).join('\n')}\n`;
  }
  const escapeJs = (v) => v.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
  return `${header.map(([k, v]) => `res.setHeader('${k}', '${escapeJs(v)}');`).join('\n')}\n`;
}

// --- #633 generator .htaccess redirect ---

/**
 * @typedef {{ dari: string, ke: string, permanen?: boolean }} AturanRedirect
 */

/** @param {string} s @returns {string} Escape karakter spesial regex untuk pola RewriteRule. */
function escapeRegex(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Hasilkan blok mod_rewrite .htaccess dari daftar redirect. Path "dari"
 * diperlakukan literal (di-escape), garis miring akhir opsional; "ke" berupa
 * path "/" atau URL http(s) lengkap.
 * @param {AturanRedirect[]} daftar Daftar aturan { dari, ke, permanen } (permanen default true → R=301).
 * @returns {string} Isi .htaccess lengkap dengan baris baru di akhir.
 */
export function htaccessRedirect(daftar) {
  if (!Array.isArray(daftar) || daftar.length === 0) {
    throw new Error('daftar redirect harus array berisi minimal satu aturan.');
  }
  const baris = ['<IfModule mod_rewrite.c>', 'RewriteEngine On'];
  for (const r of daftar) {
    const dari = cekTeks(r?.dari, 'dari');
    const ke = cekTeks(r?.ke, 'ke');
    if (!dari.startsWith('/')) throw new Error(`Path "dari" harus diawali "/": "${dari}".`);
    if (!ke.startsWith('/') && !/^https?:\/\//i.test(ke)) {
      throw new Error(`Path "ke" harus path "/" atau URL http(s): "${ke}".`);
    }
    const flag = r?.permanen === false ? 'R=302' : 'R=301';
    baris.push(`RewriteRule ^${escapeRegex(dari)}/?$ ${ke} [${flag},L]`);
  }
  baris.push('</IfModule>');
  return `${baris.join('\n')}\n`;
}

/**
 * Hasilkan blok .htaccess yang memaksa semua lalu lintas http ke https pada
 * satu domain via RewriteCond %{HTTPS} off.
 * @param {string} domain Domain tujuan (contoh: contoh.com).
 * @returns {string} Isi .htaccess lengkap dengan baris baru di akhir.
 */
export function htaccessForceSsl(domain) {
  const d = cekTeks(domain, 'domain').toLowerCase();
  if (!RE_DOMAIN.test(d)) throw new Error(`domain tidak valid: "${d}". Contoh: contoh.com.`);
  return `${[
    '<IfModule mod_rewrite.c>',
    'RewriteEngine On',
    'RewriteCond %{HTTPS} off',
    `RewriteRule ^(.*)$ https://${d}/$1 [R=301,L]`,
    '</IfModule>',
  ].join('\n')}\n`;
}

// --- #634 generator secret acak ---

const BASE62 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';

/**
 * Hasilkan string acak dari CSPRNG (node:crypto randomBytes) — murni, tanpa
 * efek samping. hex memakai 1 byte per 2 karakter, base64url & base62
 * dicaup sampai panjang tercapai (base62 menolak byte ≥ 248 agar modulo 62
 * tidak bias).
 * @param {number} [panjang=32] Panjang keluaran 8-512.
 * @param {{ format?: 'hex'|'base64url'|'base62' }} [opsi] Format keluaran (default hex).
 * @returns {string} Secret acak sepanjang `panjang`.
 */
export function secretBuat(panjang = 32, opsi = {}) {
  const p = cekInt(panjang ?? 32, 'panjang', 8, 512);
  const format = String(opsi?.format ?? 'hex').trim().toLowerCase();
  if (format !== 'hex' && format !== 'base64url' && format !== 'base62') {
    throw new Error(`format "${String(opsi?.format ?? '')}" tidak dikenal. Pilihan: hex, base64url, base62.`);
  }
  if (format === 'hex') return crypto.randomBytes(Math.ceil(p / 2)).toString('hex').slice(0, p);
  if (format === 'base64url') return crypto.randomBytes(p).toString('base64url').slice(0, p);
  let keluar = '';
  while (keluar.length < p) {
    for (const b of crypto.randomBytes(p * 2)) {
      if (b < 248) {
        keluar += BASE62[b % 62];
        if (keluar.length === p) break;
      }
    }
  }
  return keluar;
}

/**
 * Hasilkan API key acak berprefix (default "sk_") memakai base62 32 karakter.
 * @param {string} [prefix='sk_'] Prefix 1-20 karakter huruf/angka/_/-.
 * @returns {string} API key, contoh: sk_Xk29... (total panjang 35).
 */
export function apiKeyBuat(prefix = 'sk_') {
  const p = String(prefix ?? 'sk_').trim();
  if (!/^[A-Za-z_][\w-]{0,19}$/.test(p)) {
    throw new Error(`prefix tidak valid: "${p}". Pakai 1-20 karakter huruf/angka/_/- (contoh: sk_).`);
  }
  return p + secretBuat(32, { format: 'base62' });
}

// --- #635 generator & validator header Basic Auth ---

/** @param {string} a @param {string} b @returns {boolean} bandingkan konstanta-waktu via digest SHA-256. */
function samakanAman(a, b) {
  const ha = crypto.createHash('sha256').update(a).digest();
  const hb = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(ha, hb);
}

/**
 * Hasilkan baris header Authorization Basic dari user & pass:
 * "Authorization: Basic base64(user:pass)".
 * @param {string} user Nama pengguna (tidak boleh kosong atau memuat ":").
 * @param {string} pass Kata sandi (tanpa karakter kontrol \r \n \0).
 * @returns {string} Baris header lengkap.
 */
export function basicAuthHeader(user, pass) {
  const u = String(user ?? '');
  const p = String(pass ?? '');
  if (!u || u.includes(':')) throw new Error('user tidak boleh kosong atau mengandung ":".');
  if (/[\r\n\0]/.test(p)) throw new Error('pass tidak boleh mengandung karakter kontrol (\\r, \\n, \\0).');
  return `Authorization: Basic ${Buffer.from(`${u}:${p}`, 'utf8').toString('base64')}`;
}

/**
 * Cek nilai header Authorization Basic terhadap user & pass. Perbandingan
 * konstanta-waktu (timingSafeEqual pada digest), jadi tidak bocorkan panjang
 * maupun posisi ketidakcocokan.
 * @param {string} headerValue Nilai header lengkap ("Authorization: Basic ..." atau cukup "Basic ...").
 * @param {string} user Nama pengguna yang diharapkan.
 * @param {string} pass Kata sandi yang diharapkan.
 * @returns {boolean} true bila kredensial cocok.
 */
export function basicAuthCek(headerValue, user, pass) {
  const nilai = String(headerValue ?? '').trim();
  const m = nilai.match(/^(?:Authorization\s*:\s*)?Basic\s+(.+)$/i);
  if (!m) return false;
  const decoded = Buffer.from(m[1], 'base64').toString('utf8');
  const idx = decoded.indexOf(':');
  if (idx === -1) return false;
  return samakanAman(decoded.slice(0, idx), String(user ?? '')) && samakanAman(decoded.slice(idx + 1), String(pass ?? ''));
}

// --- #636 validator & pembanding alamat IP ---

/** @param {string} s @returns {{ ok: boolean, alasan: string }} validasi satu alamat IPv4. */
function cekIpv4(s) {
  const bagian = s.split('.');
  if (bagian.length !== 4) {
    return { ok: false, alasan: `IPv4 harus 4 oktet dipisah titik, ditemukan ${bagian.length}.` };
  }
  for (const b of bagian) {
    if (!/^\d{1,3}$/.test(b)) return { ok: false, alasan: `Oktet "${b}" bukan angka 1-3 digit.` };
    if (b.length > 1 && b.startsWith('0')) return { ok: false, alasan: `Oktet "${b}" memakai nol di depan.` };
    if (Number(b) > 255) return { ok: false, alasan: `Oktet ${b} di luar jangkauan 0-255.` };
  }
  return { ok: true, alasan: '' };
}

/**
 * @param {string} teks @param {boolean} posisiAkhir true bila segmen ini adalah ujung kanan alamat.
 * @returns {{ n: number, err: string }} Hitung grup heksadesimal IPv6 (grup IPv4 tersemat dihitung 2, hanya boleh di ujung kanan).
 */
function hitungGrupIpv6(teks, posisiAkhir) {
  /** @type {string[]} */
  const bagian = teks === '' ? [] : teks.split(':');
  let tambahan = 0;
  if (bagian.length > 0 && bagian[bagian.length - 1].includes('.')) {
    if (!posisiAkhir) return { n: 0, err: 'IPv4 tersemat hanya boleh di ujung kanan alamat IPv6.' };
    const cek4 = cekIpv4(bagian[bagian.length - 1]);
    if (!cek4.ok) return { n: 0, err: `IPv4 di dalam IPv6 tidak valid: ${cek4.alasan}` };
    bagian.length -= 1;
    tambahan = 2;
  }
  for (const g of bagian) {
    if (!/^[0-9A-Fa-f]{1,4}$/.test(g)) return { n: 0, err: `Grup "${g}" bukan heksadesimal 1-4 digit.` };
  }
  return { n: bagian.length + tambahan, err: '' };
}

/** @param {string} s @returns {{ ok: boolean, alasan: string }} validasi satu alamat IPv6. */
function cekIpv6(s) {
  if (!/^[0-9A-Fa-f:.]+$/.test(s)) return { ok: false, alasan: 'IPv6 hanya boleh berisi heksadesimal, titik, dan ":".' };
  if (s.includes(':::')) return { ok: false, alasan: 'Format ":::" tidak valid.' };
  const potongan = s.split('::');
  if (potongan.length > 2) return { ok: false, alasan: '"::" hanya boleh muncul sekali.' };
  if (potongan.length === 1) {
    const r = hitungGrupIpv6(potongan[0], true);
    if (r.err) return { ok: false, alasan: r.err };
    if (r.n !== 8) return { ok: false, alasan: `IPv6 tanpa "::" harus 8 grup, ditemukan ${r.n}.` };
    return { ok: true, alasan: '' };
  }
  const rk = hitungGrupIpv6(potongan[0], false);
  if (rk.err) return { ok: false, alasan: rk.err };
  const ra = hitungGrupIpv6(potongan[1], true);
  if (ra.err) return { ok: false, alasan: ra.err };
  if (rk.n + ra.n > 7) {
    return { ok: false, alasan: `"::" harus menyingkat minimal satu grup (grup terhitung ${rk.n + ra.n}).` };
  }
  return { ok: true, alasan: '' };
}

/**
 * Validasi alamat IP versi 4 atau 6 (mendukung "::" dan IPv4 tersemat).
 * @param {string} nilai Alamat IP.
 * @returns {{ versi: 4 | 6 | null, valid: boolean, alasan: string }} versi 4/6 saat valid, null saat tidak; alasan selalu terisi (Indonesia).
 */
export function ipCek(nilai) {
  const s = String(nilai ?? '').trim();
  if (!s) return { versi: null, valid: false, alasan: 'Alamat IP tidak boleh kosong.' };
  if (s.includes(':')) {
    const r = cekIpv6(s);
    return { versi: r.ok ? 6 : null, valid: r.ok, alasan: r.ok ? 'Alamat IPv6 valid.' : r.alasan };
  }
  const r = cekIpv4(s);
  return { versi: r.ok ? 4 : null, valid: r.ok, alasan: r.ok ? 'Alamat IPv4 valid.' : r.alasan };
}

/**
 * Bandingkan dua alamat IPv4 secara numerik (untuk sort). IPv6 ditolak.
 * @param {string} a Alamat IPv4 pertama.
 * @param {string} b Alamat IPv4 kedua.
 * @returns {-1|0|1} -1 bila a < b, 0 bila sama, 1 bila a > b.
 */
export function ipBanding(a, b) {
  const ra = ipCek(a);
  const rb = ipCek(b);
  if (ra.versi !== 4 || rb.versi !== 4) {
    throw new Error(`ipBanding hanya mendukung IPv4. Diterima: "${a}" (${ra.alasan}) dan "${b}" (${rb.alasan}).`);
  }
  const oa = String(a).trim().split('.').map(Number);
  const ob = String(b).trim().split('.').map(Number);
  for (let i = 0; i < 4; i++) {
    if (oa[i] !== ob[i]) return oa[i] < ob[i] ? -1 : 1;
  }
  return 0;
}

// --- #637 kalkulator chmod ---

/** @param {string} tiga @returns {number} nilai okal satu kelas (rwx). */
function nilaiKelasChmod(tiga) {
  return (tiga[0] === 'r' ? 4 : 0) + (tiga[1] === 'w' ? 2 : 0) + (tiga[2] === 'x' ? 1 : 0);
}

/** @param {number} digit @returns {string} simbol rwx satu kelas dari digit okal. */
function simbolKelasChmod(digit) {
  return `${digit >= 4 ? 'r' : '-'}${digit % 4 >= 2 ? 'w' : '-'}${digit % 2 === 1 ? 'x' : '-'}`;
}

/** @param {unknown} angka @returns {number} validasi angka chmod okal 0-777. */
function validasiChmod(angka) {
  const n = Number(angka);
  if (!Number.isInteger(n) || n < 0 || n > 777) {
    throw new Error(`Angka chmod harus bilangan bulat okal 0-777, diterima: ${String(angka)}.`);
  }
  return n;
}

/**
 * Konversi simbol permission 9 karakter menjadi angka okal.
 * @param {string} simbol Simbol permission seperti "rwxr-xr--".
 * @returns {number} Angka okal 0-777 (contoh: 754).
 */
export function chmodAngka(simbol) {
  const s = String(simbol ?? '').trim();
  if (!/^[r-][w-][x-][r-][w-][x-][r-][w-][x-]$/.test(s)) {
    throw new Error(`Simbol permission tidak valid: "${s}". Pakai 9 karakter dari r, w, x, - (contoh: rwxr-xr--).`);
  }
  return nilaiKelasChmod(s.slice(0, 3)) * 100 + nilaiKelasChmod(s.slice(3, 6)) * 10 + nilaiKelasChmod(s.slice(6, 9));
}

/**
 * Konversi angka chmod okal menjadi simbol permission 9 karakter.
 * @param {number} angka Angka okal 0-777 (contoh: 754).
 * @returns {string} Simbol permission (contoh: "rwxr-xr--").
 */
export function chmodSimbol(angka) {
  const n = validasiChmod(angka);
  const digit = String(n).padStart(3, '0');
  return `${simbolKelasChmod(Number(digit[0]))}${simbolKelasChmod(Number(digit[1]))}${simbolKelasChmod(Number(digit[2]))}`;
}

/**
 * Jelaskan arti angka chmod per kelas (owner/group/lainnya) dalam Bahasa
 * Indonesia, lengkap dengan simbol tiap kelas.
 * @param {number} angka Angka okal 0-777 (contoh: 640).
 * @returns {string} Penjelasan multi-baris.
 */
export function chmodJelaskan(angka) {
  const n = validasiChmod(angka);
  const digit = String(n).padStart(3, '0');
  /** @type {Array<[string, number]>} */
  const kelas = [
    ['Owner (pemilik)', Number(digit[0])],
    ['Group (grup)', Number(digit[1])],
    ['Lainnya (other)', Number(digit[2])],
  ];
  const baris = [`chmod ${n} berarti:`];
  for (const [label, d] of kelas) {
    const izin = [];
    if (d >= 4) izin.push('baca');
    if (d % 4 >= 2) izin.push('tulis');
    if (d % 2 === 1) izin.push('eksekusi');
    baris.push(`- ${label} (${simbolKelasChmod(d)}): ${izin.length > 0 ? izin.join(', ') : 'tanpa izin'}`);
  }
  return baris.join('\n');
}

// --- #638 generator SQL INSERT dari CSV ---

/** @param {string} v @returns {string} satu sel CSV → literal SQL (NULL/angka/string berkutip ganda). */
function nilaiSql(v) {
  const s = v.trim();
  if (s === '') return 'NULL';
  if (/^-?\d+$/.test(s) || /^-?\d+\.\d+$/.test(s)) return s;
  return `'${s.replace(/'/g, "''")}'`;
}

/**
 * Konversi CSV (baris 1 = header) menjadi array statement SQL INSERT. Sel
 * kosong → NULL, angka dikenali otomatis, string di-escape dengan kutip ganda
 * (''). Jumlah kolom tiap baris divalidasi terhadap header.
 * @param {string} csvString Teks CSV dengan header.
 * @param {string} tabel Nama tabel tujuan ([A-Za-z_][A-Za-z0-9_]*).
 * @returns {string[]} Statement INSERT per baris data.
 */
export function csvKeInsert(csvString, tabel) {
  const teks = cekTeks(csvString, 'CSV');
  const t = cekTeks(tabel, 'nama tabel');
  if (!/^[A-Za-z_][\w]*$/.test(t)) {
    throw new Error(`Nama tabel tidak valid: "${t}". Pakai huruf/angka/garis bawah diawali huruf.`);
  }
  const daftarBaris = teks.split(/\r?\n/).filter((b) => b.trim() !== '');
  if (daftarBaris.length < 2) throw new Error('CSV harus berisi baris header dan minimal satu baris data.');
  const kolom = csvPisah(daftarBaris[0]).map((k) => k.trim());
  const kolomRusak = kolom.find((k) => !/^[A-Za-z_][\w]*$/.test(k));
  if (kolomRusak !== undefined) throw new Error(`Nama kolom tidak valid: "${kolomRusak}".`);
  const hasil = [];
  for (let i = 1; i < daftarBaris.length; i++) {
    const sel = csvPisah(daftarBaris[i]);
    if (sel.length !== kolom.length) {
      throw new Error(`Baris ${i + 1} punya ${sel.length} kolom, header punya ${kolom.length}.`);
    }
    const nilai = sel.map((v) => nilaiSql(v));
    hasil.push(`INSERT INTO ${t} (${kolom.join(', ')}) VALUES (${nilai.join(', ')});`);
  }
  return hasil;
}

// --- #639 pembersih data CSV ---

/**
 * Bersihkan CSV: buang baris kosong & baris duplikat (opsional), rapikan spasi
 * di tepi tiap sel (opsional). Baris header (baris pertama) selalu dipertahankan.
 * @param {string} csvString Teks CSV.
 * @param {{ hapusDuplikat?: boolean, hapusKosong?: boolean, trim?: boolean }} [opsi] Semua default true.
 * @returns {{ csv: string, dihapusDuplikat: number, dihapusKosong: number, teks: string }} csv hasil bersih (diakhiri baris baru), jumlah yang dibuang, dan ringkasan.
 */
export function csvBersih(csvString, opsi = {}) {
  const teks = cekTeks(csvString, 'CSV');
  const o = opsi ?? {};
  const daftarBaris = teks.split(/\r?\n/);
  /** @type {string[]} */
  const simpan = [];
  let dihapusKosong = 0;
  let dihapusDuplikat = 0;
  /** @type {Set<string>} */
  const terlihat = new Set();
  for (const mentah of daftarBaris) {
    let baris = mentah;
    if (o.trim !== false) baris = baris.split(',').map((c) => c.trim()).join(',');
    const kosong = baris.split(',').every((c) => c.trim() === '');
    if (kosong && o.hapusKosong !== false) {
      dihapusKosong++;
      continue;
    }
    if (!kosong && o.hapusDuplikat !== false && terlihat.has(baris)) {
      dihapusDuplikat++;
      continue;
    }
    simpan.push(baris);
    terlihat.add(baris);
  }
  if (simpan.length === 0) throw new Error('CSV tidak punya baris header yang bisa dipertahankan.');
  const bagian = [];
  if (dihapusKosong > 0) bagian.push(`${dihapusKosong} baris kosong`);
  if (dihapusDuplikat > 0) bagian.push(`${dihapusDuplikat} baris duplikat`);
  const teksRingkas = bagian.length === 0
    ? 'CSV sudah bersih, tidak ada baris yang dihapus.'
    : `Dihapus ${bagian.join(' dan ')}.`;
  return { csv: `${simpan.join('\n')}\n`, dihapusDuplikat, dihapusKosong, teks: teksRingkas };
}

// --- #640 pivot tabel sederhana ---

/**
 * Pivot array objek menjadi matriks baris × kolom dengan agregasi sum/count/avg
 * pada key nilai, plus render tabel ASCII (dengan kolom & baris Total).
 * @param {Array<Record<string, unknown>>} barisArray Data sumber (array objek).
 * @param {{ baris: string, kolom: string, nilai: string, agregat?: 'sum'|'count'|'avg' }} opsi kunci baris/kolom/nilai, agregat default sum.
 * @returns {{ pivot: Record<string, Record<string, number>>, teks: string }} pivot[lb][lk] = hasil agregat; teks tabel ASCII.
 */
export function pivotTabel(barisArray, opsi) {
  if (!Array.isArray(barisArray) || barisArray.length === 0) {
    throw new Error('barisArray harus array berisi minimal satu baris data.');
  }
  const o = opsi ?? {};
  const kBaris = cekTeks(o.baris, 'opsi.baris');
  const kKolom = cekTeks(o.kolom, 'opsi.kolom');
  const kNilai = cekTeks(o.nilai, 'opsi.nilai');
  const agregat = String(o.agregat ?? 'sum').trim().toLowerCase();
  if (!['sum', 'count', 'avg'].includes(agregat)) {
    throw new Error(`agregat "${String(o.agregat ?? '')}" tidak dikenal. Pilihan: sum, count, avg.`);
  }
  /** @type {Record<string, Record<string, { total: number, n: number }>>} */
  const akumulator = {};
  /** @type {string[]} */
  const daftarKolom = [];
  for (let i = 0; i < barisArray.length; i++) {
    const r = /** @type {Record<string, any>} */ (barisArray[i]);
    if (r === null || typeof r !== 'object') throw new Error(`Baris ${i + 1} bukan objek.`);
    for (const k of [kBaris, kKolom, kNilai]) {
      if (!(k in r)) throw new Error(`Baris ${i + 1} tidak punya kunci "${k}".`);
    }
    const labelBaris = String(r[kBaris]);
    const labelKolom = String(r[kKolom]);
    if (akumulator[labelBaris] === undefined) akumulator[labelBaris] = {};
    if (akumulator[labelBaris][labelKolom] === undefined) akumulator[labelBaris][labelKolom] = { total: 0, n: 0 };
    const sel = akumulator[labelBaris][labelKolom];
    if (agregat === 'count') {
      sel.total += 1;
    } else {
      const angka = Number(r[kNilai]);
      if (!Number.isFinite(angka)) {
        throw new Error(`Nilai "${String(r[kNilai])}" di baris ${i + 1} bukan angka valid.`);
      }
      sel.total += angka;
    }
    sel.n += 1;
    if (!daftarKolom.includes(labelKolom)) daftarKolom.push(labelKolom);
  }
  const nilaiSel = (lb, lk) => {
    const c = akumulator[lb][lk];
    if (c === undefined) return 0;
    return agregat === 'avg' ? c.total / c.n : c.total;
  };
  /** @type {Record<string, Record<string, number>>} */
  const pivot = {};
  for (const lb of Object.keys(akumulator)) {
    pivot[lb] = {};
    for (const lk of daftarKolom) pivot[lb][lk] = nilaiSel(lb, lk);
  }
  const labelBarisList = Object.keys(akumulator);
  /** @type {Record<string, number>} */
  const totalBaris = {};
  for (const lb of labelBarisList) {
    totalBaris[lb] = daftarKolom.reduce((acc, lk) => acc + nilaiSel(lb, lk), 0);
  }
  /** @type {Record<string, number>} */
  const totalKolom = {};
  for (const lk of daftarKolom) {
    totalKolom[lk] = labelBarisList.reduce((acc, lb) => acc + nilaiSel(lb, lk), 0);
  }
  const totalSemua = labelBarisList.reduce((acc, lb) => acc + totalBaris[lb], 0);
  const judul = [kBaris, ...daftarKolom, 'Total'];
  const barisTotal = [kBaris, ...daftarKolom.map((lk) => formatAngka(totalKolom[lk])), formatAngka(totalSemua)];
  const barisData = labelBarisList.map((lb) => [
    lb,
    ...daftarKolom.map((lk) => formatAngka(nilaiSel(lb, lk))),
    formatAngka(totalBaris[lb]),
  ]);
  const semuaBaris = [judul, ...barisData, barisTotal];
  const lebar = judul.map((_, c) => Math.max(...semuaBaris.map((r) => r[c].length)));
  const fmt = (teks, c, kanan) => (kanan ? teks.padStart(lebar[c]) : teks.padEnd(lebar[c]));
  const tampil = [
    judul.map((j, c) => fmt(j, c, c > 0)).join(' | '),
    lebar.map((w) => '-'.repeat(w)).join('-+-'),
    ...barisData.map((r) => r.map((sel, c) => fmt(sel, c, c > 0)).join(' | ')),
    lebar.map((w) => '-'.repeat(w)).join('-+-'),
    barisTotal.map((sel, c) => fmt(sel, c, c > 0)).join(' | '),
  ];
  return { pivot, teks: tampil.join('\n') };
}

// --- #641 deteksi outlier sederhana ---

/** @param {number[]} terurut @param {number} q 0-1 @returns {number} kuantil dengan interpolasi linear. */
function kuantil(terurut, q) {
  const pos = (terurut.length - 1) * q;
  const bawah = Math.floor(pos);
  const atas = Math.ceil(pos);
  if (bawah === atas) return terurut[bawah];
  return terurut[bawah] + (terurut[atas] - terurut[bawah]) * (pos - bawah);
}

/**
 * @typedef {{ metode?: 'iqr'|'zscore', ambang?: number }} OpsiOutlier
 */

/**
 * Deteksi outlier pada data numerik (minimal 5 nilai). Metode iqr memakai
 * Q1/Q3 dengan interpolasi linear (batas = Q ± ambang*IQR, ambang default 1.5);
 * metode zscore memakai mean & simpangan baku populasi (batas = mean ±
 * ambang*sd, ambang default 1.5).
 * @param {number[]} nilaiArray Data numerik finite, minimal 5 nilai.
 * @param {OpsiOutlier} [opsi] metode (default iqr) dan ambang (default 1.5).
 * @returns {{ outlier: number[], batas: { bawah: number, atas: number }, mean: number, median: number, teks: string }} outlier unik terurut naik, batas bawah/atas, statistik, dan ringkasan.
 */
export function outlierDeteksi(nilaiArray, opsi = {}) {
  if (!Array.isArray(nilaiArray) || nilaiArray.length < 5) {
    throw new Error(`outlierDeteksi butuh minimal 5 nilai, diterima ${Array.isArray(nilaiArray) ? nilaiArray.length : 0}.`);
  }
  const data = nilaiArray.map(Number);
  if (data.some((x) => !Number.isFinite(x))) {
    throw new Error('Semua nilai harus angka finite (tanpa NaN/Infinity).');
  }
  const o = opsi ?? {};
  const metode = String(o.metode ?? 'iqr').trim().toLowerCase();
  if (metode !== 'iqr' && metode !== 'zscore') {
    throw new Error(`metode "${String(o.metode ?? '')}" tidak dikenal. Pilihan: iqr, zscore.`);
  }
  const ambang = Number(o.ambang ?? 1.5);
  if (!Number.isFinite(ambang) || ambang <= 0) throw new Error('ambang harus angka positif (default 1.5).');
  const terurut = [...data].sort((a, b) => a - b);
  const mean = data.reduce((acc, x) => acc + x, 0) / data.length;
  const median = kuantil(terurut, 0.5);
  const q1 = kuantil(terurut, 0.25);
  const q3 = kuantil(terurut, 0.75);
  /** @type {{ bawah: number, atas: number }} */
  let batas;
  if (metode === 'iqr') {
    const iqr = q3 - q1;
    batas = { bawah: q1 - ambang * iqr, atas: q3 + ambang * iqr };
  } else {
    const sd = Math.sqrt(data.reduce((acc, x) => acc + (x - mean) ** 2, 0) / data.length);
    batas = sd === 0 ? { bawah: mean, atas: mean } : { bawah: mean - ambang * sd, atas: mean + ambang * sd };
  }
  const outlier = [...new Set(data.filter((x) => x < batas.bawah || x > batas.atas))].sort((a, b) => a - b);
  const rentang = `${formatAngka(batas.bawah)} – ${formatAngka(batas.atas)}`;
  const teks = outlier.length === 0
    ? `Tidak ada outlier (metode ${metode}, batas ${rentang}).`
    : `Terdeteksi ${outlier.length} outlier (metode ${metode}): ${outlier.map((x) => formatAngka(x)).join(', ')}. Batas ${rentang}.`;
  return { outlier, batas, mean, median, teks };
}
