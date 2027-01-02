// Guard registry command: mencegah duplikat case & command hilang diam-diam.
// File sumber dibaca sebagai teks (bukan import) supaya murah & deterministik.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');

function ekstrakCommand(file) {
  const isi = readFileSync(join(ROOT, file), 'utf8');
  const daftar = [];
  for (const m of isi.matchAll(/^\s*case '([a-z0-9_]+)'/gm)) daftar.push(m[1]);
  return daftar;
}

const SUMBER = ['src/commands/utility.js', 'src/commands/group.js'];
// Modul fitur hasil modularisasi (didelegasi dari utility.js).
const FITUR = [
  'src/commands/fitur/tani.js',
  'src/commands/fitur/api-luar.js',
  'src/commands/fitur/outdoor.js',
  'src/commands/fitur/trip.js',
  'src/commands/fitur/syariah.js',
  'src/commands/fitur/islam-keluarga.js',
  'src/commands/fitur/rumah.js',
  'src/commands/fitur/media-kreatif.js',
  'src/commands/fitur/media-desain.js',
  'src/commands/fitur/owner-panel.js',
  'src/commands/fitur/investasi-utang-cerdas.js',
  'src/commands/fitur/keuangan-pribadi.js',
  'src/commands/fitur/toko-online-2.js',
  'src/commands/fitur/tools-teks.js',
  'src/commands/fitur/umkm-jualan.js',
  'src/commands/fitur/umkm-keuangan.js',
  'src/commands/fitur/umkm-operasional.js',
];
// Command inti (menu dsb) tinggal di handler terpisah — ikut dihitung gabungan.
const SEMUA_SUMBER = [...SUMBER, ...FITUR, 'src/commands/main.js'];

test('registry: tidak ada duplikat case dalam satu handler', () => {
  for (const file of SUMBER) {
    const daftar = ekstrakCommand(file);
    const duplikat = daftar.filter((c, i) => daftar.indexOf(c) !== i);
    assert.deepEqual(duplikat, [], `${file} punya case duplikat (yang kedua jadi dead code): ${duplikat.join(', ')}`);
  }
});

test('registry: jumlah command tidak menyusut drastis', () => {
  // Batas aman: 900 (per Jan 2027 ada 925+). Command hilang diam-diam
  // (mis. merge salah) akan membuat angka anjlok dan test ini gagal.
  const total = SEMUA_SUMBER.reduce((t, f) => t + new Set(ekstrakCommand(f)).size, 0);
  assert.ok(total >= 900, `Total command ${total} — turun drastis dari 925, ada command yang hilang?`);
});

test('registry: semua file sumber handler ada & punya default: return false', () => {
  for (const file of SUMBER) {
    const isi = readFileSync(join(ROOT, file), 'utf8');
    assert.match(isi, /default:\s*\n?\s*return false/, `${file} kehilangan default case`);
  }
});

test('registry: command berlabel katalog kunci masih ter-wire', () => {
  // Contoh command ikonik dari tiap wave — hilangnya satu pun berarti regresi.
  const wajib = [
    'kalk', 'menu', 'id', // inti
    'mdhtml', 'suratl', 'efek', 'wordle', 'gizi', // wave 1
    'turnamen', 'dapur', 'lagu', 'kendaraan', // wave 2
    'reseller', 'dividen', 'fisika', 'itinerary', // wave 3
    'batik', 'catur', 'sop', 'memo', // wave 4
    'kbi', 'fiqih', 'logmakan', 'rsvp', 'provinsi', // wave 5
    'gitignore', 'terbilang', 'koleksi', 'travel', 'tebakmakanan', 'murabahah', // wave 6
    'roas', 'presensi', 'majas', 'lansia', // wave 7
    'twibbon', 'paspor', 'nikahpanduan', 'prestasi', // wave 8
    'infografis', 'systemd', 'slovin', 'tebakmusik', // wave 9
    'bibit', 'fasebulan', 'welcomecard', 'kompres', // wave 10
    'berita', 'anime', 'sholat', 'kurs', 'gempa', 'ipwhois', 'faskes', 'resi', 'kbbi', 'rute', // wave 11
  ];
  const semua = new Set(SEMUA_SUMBER.flatMap((f) => ekstrakCommand(f)));
  const hilang = wajib.filter((c) => !semua.has(c));
  assert.deepEqual(hilang, [], `Command ikonik hilang: ${hilang.join(', ')}`);
});
