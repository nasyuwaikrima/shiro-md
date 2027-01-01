// Test util ekstra: cek status website (server http lokal), validasi NIK,
// dan transliterasi aksara Bali/Lontara.
import { createServer } from 'node:http';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { importWithTestData } from '../helper.js';

const {
  'uptime-check': uptimeCheck,
  'nik-wilayah': nikWilayah,
  'aksara-lain': aksaraLain,
} = await importWithTestData([
  'src/lib/uptime-check.js',
  'src/lib/nik-wilayah.js',
  'src/lib/aksara-lain.js',
]);

/** @param {import('node:http').Server} server */
function jalankan(server) {
  return new Promise((resolve) => server.listen(0, '127.0.0.1', () => resolve(null)));
}

/** @param {import('node:http').Server} server */
function matikan(server) {
  return new Promise((resolve) => server.close(() => resolve(null)));
}

/** @param {import('node:http').Server} server */
function portDari(server) {
  return /** @type {import('node:net').AddressInfo} */ (server.address()).port;
}

function kodeSemua(teks) {
  return [...String(teks)].map((c) => c.codePointAt(0) || 0);
}

test('cekStatus: server lokal 200 → ok true, status & ms terisi', async () => {
  const server = createServer((req, res) => {
    res.statusCode = 200;
    res.end('halo');
  });
  await jalankan(server);
  try {
    const hasil = await uptimeCheck.cekStatus(`http://127.0.0.1:${portDari(server)}/`);
    assert.equal(hasil.ok, true);
    assert.equal(hasil.status, 200);
    assert.equal(typeof hasil.ms, 'number');
    assert.ok(hasil.ms >= 0);
    assert.ok(hasil.pesan.length > 0);
  } finally {
    await matikan(server);
  }
});

test('cekStatus: HEAD 405 → fallback GET tetap ok', async () => {
  const server = createServer((req, res) => {
    if (req.method === 'HEAD') {
      res.statusCode = 405;
      res.end();
      return;
    }
    res.statusCode = 200;
    res.end('halo');
  });
  await jalankan(server);
  try {
    const hasil = await uptimeCheck.cekStatus(`http://127.0.0.1:${portDari(server)}/`);
    assert.equal(hasil.ok, true);
    assert.equal(hasil.status, 200);
  } finally {
    await matikan(server);
  }
});

test('cekStatus: status 500 dilaporkan ok:false tanpa throw', async () => {
  const server = createServer((req, res) => {
    res.statusCode = 500;
    res.end('rusak');
  });
  await jalankan(server);
  try {
    const hasil = await uptimeCheck.cekStatus(`http://127.0.0.1:${portDari(server)}/`);
    assert.equal(hasil.ok, false);
    assert.equal(hasil.status, 500);
    assert.match(hasil.pesan, /500/);
  } finally {
    await matikan(server);
  }
});

test('cekStatus: server mati → ok:false status null tanpa throw', async () => {
  const server = createServer(() => {});
  await jalankan(server);
  const port = portDari(server);
  await matikan(server);
  const hasil = await uptimeCheck.cekStatus(`http://127.0.0.1:${port}/`);
  assert.equal(hasil.ok, false);
  assert.equal(hasil.status, null);
  assert.ok(hasil.pesan.length > 0);
});

test('cekStatus: melebihi batas waktu → ok:false pesan timeout', async () => {
  const server = createServer((req, res) => {
    setTimeout(() => res.end('lambat'), 300);
  });
  await jalankan(server);
  try {
    const hasil = await uptimeCheck.cekStatus(`http://127.0.0.1:${portDari(server)}/`, {
      timeoutMs: 50,
    });
    assert.equal(hasil.ok, false);
    assert.equal(hasil.status, null);
    assert.match(hasil.pesan, /batas waktu/);
  } finally {
    await matikan(server);
  }
});

test('cekStatus: URL invalid atau non-http melempar Error Indonesia', async () => {
  await assert.rejects(() => uptimeCheck.cekStatus('bukan-url'), /URL tidak valid/);
  await assert.rejects(() => uptimeCheck.cekStatus(''), /URL tidak valid/);
  await assert.rejects(() => uptimeCheck.cekStatus('ftp://contoh.com'), /http atau https/);
});

test('formatUptime: memuat status, latensi, dan pesan', () => {
  const sukses = uptimeCheck.formatUptime({
    ok: true,
    status: 204,
    ms: 7,
    pesan: 'Website merespons HTTP 204.',
  });
  assert.ok(sukses.includes('204'));
  assert.ok(sukses.includes('7 ms'));
  const gagal = uptimeCheck.formatUptime({
    ok: false,
    status: null,
    ms: 12,
    pesan: 'Tidak bisa menghubungi website.',
  });
  assert.ok(gagal.includes('-'));
  assert.match(gagal, /Tidak bisa menghubungi/);
});

test('validasiNik: NIK pria valid → provinsi, lahir, jenis kelamin, umur', () => {
  const hasil = nikWilayah.validasiNik('3201010101800001');
  assert.equal(hasil.valid, true);
  assert.equal(hasil.info?.provinsi, 'Jawa Barat');
  assert.equal(hasil.info?.lahir, '01-01-1980');
  assert.equal(hasil.info?.jenisKelamin, 'Laki-laki');
  assert.ok(hasil.info?.umur >= 0);
  const teks = nikWilayah.formatNik(hasil);
  assert.ok(teks.includes('Jawa Barat'));
  assert.ok(teks.includes('Laki-laki'));
});

test('validasiNik: NIK wanita (tanggal +40) → Perempuan', () => {
  const hasil = nikWilayah.validasiNik('3201014111800001');
  assert.equal(hasil.valid, true);
  assert.equal(hasil.info?.jenisKelamin, 'Perempuan');
  assert.equal(hasil.info?.lahir, '01-11-1980');
  assert.ok(hasil.info?.umur >= 0);
});

test('validasiNik: struktur rusak ditolak dengan alasan jelas', () => {
  /** @type {[string, RegExp][]} */
  const kasus = [
    ['320101010180001', /16 digit/],
    ['0001010101800001', /provinsi/],
    ['3200010101800001', /kabupaten/],
    ['3201000101800001', /kecamatan/],
    ['3201010113800001', /Bulan/],
    ['3201013102800001', /kalender/],
    ['3201014001800001', /tanggal/],
    ['3201010101800000', /urut/],
  ];
  for (const [nik, pola] of kasus) {
    const hasil = nikWilayah.validasiNik(nik);
    assert.equal(hasil.valid, false, nik);
    assert.match(hasil.alasan || '', pola, nik);
  }
  const teks = nikWilayah.formatNik(nikWilayah.validasiNik('0001010101800001'));
  assert.match(teks, /tidak valid/);
});

test('latinKeBali: buku penuh blok Bali U+1B00-1B7F, lowercase, pasangan latin tetap', () => {
  const hasil = aksaraLain.latinKeBali('buku');
  assert.equal(hasil, 'ᬩᬸᬓᬸ');
  for (const cp of kodeSemua(hasil)) {
    assert.ok(cp >= 0x1b00 && cp <= 0x1b7f, `U+${cp.toString(16)} di luar blok Bali`);
  }
  assert.equal(aksaraLain.latinKeBali('BUKU'), hasil);
  assert.equal(aksaraLain.latinKeBali('aku'), 'ᬅᬓᬸ');
  const ikan = aksaraLain.latinKeBali('ikan');
  assert.equal(ikan, 'ᬇᬓᬦ');
  for (const cp of kodeSemua(ikan)) {
    assert.ok(cp >= 0x1b00 && cp <= 0x1b7f, `U+${cp.toString(16)} di luar blok Bali`);
  }
  const campur = aksaraLain.latinKeBali('foto 2027!');
  assert.ok(campur.startsWith('fo'));
  assert.ok(campur.endsWith('2027!'));
});

test('latinKeLontara: makan penuh blok Lontara U+1A00-1A1F', () => {
  const hasil = aksaraLain.latinKeLontara('makan');
  assert.equal(hasil, 'ᨆᨀᨊ');
  for (const cp of kodeSemua(hasil)) {
    assert.ok(cp >= 0x1a00 && cp <= 0x1a1f, `U+${cp.toString(16)} di luar blok Lontara`);
  }
  const ikan = aksaraLain.latinKeLontara('ikan');
  assert.equal(ikan, 'ᨕᨗᨀᨊ');
  for (const cp of kodeSemua(ikan)) {
    assert.ok(cp >= 0x1a00 && cp <= 0x1a1f, `U+${cp.toString(16)} di luar blok Lontara`);
  }
  assert.equal(aksaraLain.latinKeLontara('MAKAN'), hasil);
  const campurLontara = aksaraLain.latinKeLontara('video 2026');
  assert.ok(campurLontara.startsWith('vi'));
  assert.ok(campurLontara.endsWith('2026'));
});

test('formatAksaraLain: memuat label dan catatan edukasi', () => {
  const bali = aksaraLain.formatAksaraLain('ᬩᬸᬓᬸ', 'bali');
  assert.ok(bali.includes('Aksara Bali'));
  assert.ok(bali.includes('ᬩᬸᬓᬸ'));
  assert.match(bali, /bukan ortografi lengkap/i);
  const lontara = aksaraLain.formatAksaraLain('ᨆᨀᨊ', 'lontara');
  assert.ok(lontara.includes('Lontara'));
  assert.ok(lontara.includes('ᨆᨀᨊ'));
  assert.match(lontara, /bukan ortografi lengkap/i);
});
