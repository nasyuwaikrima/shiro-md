// Test devkit: 13 util developer murni (URL, JWT, cron, HTTP, timestamp,
// UUID, password, warna, char/entity, minify, commit, subnet, README).
import { test } from 'node:test';
import assert from 'node:assert/strict';

const devkit = await import('../../src/lib/devkit.js');

// ---------------- URL ----------------

test('urlEncode & urlDecode: round-trip dan invalid', () => {
  assert.equal(devkit.urlEncode('halo dunia & co'), 'halo%20dunia%20%26%20co');
  assert.equal(devkit.urlDecode('halo%20dunia%20%26%20co'), 'halo dunia & co');
  assert.equal(devkit.urlEncode('日本'), '%E6%97%A5%E6%9C%AC');
  assert.equal(devkit.urlDecode(devkit.urlEncode('a=1+b')), 'a=1+b');
  assert.throws(() => devkit.urlDecode('%E6%9C'), /Encoding URL tidak valid/);
  assert.throws(() => devkit.urlDecode(''), /kosong/);
});

// ---------------- JWT ----------------

/** @param {Record<string, unknown>} obj */
function b64urlObj(obj) {
  return Buffer.from(JSON.stringify(obj)).toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
}

test('jwtDecode: token manual 3 segmen, exp, dan token rusak', () => {
  const exp = Math.floor(Date.now() / 1000) + 3 * 86_400;
  const token = `${b64urlObj({ alg: 'HS256', typ: 'JWT' })}.${b64urlObj({ sub: 'u1', exp })}.tanda-tangan`;
  const hasil = devkit.jwtDecode(token);
  assert.equal(hasil.header.alg, 'HS256');
  assert.equal(hasil.payload.sub, 'u1');
  assert.equal(hasil.tandaTangan, 'tanda-tangan');
  assert.equal(hasil.kadaluarsa, exp);
  assert.ok(Math.abs((hasil.sisaHari ?? 0) - 3) < 0.2);

  const lewat = devkit.jwtDecode(
    `${b64urlObj({ alg: 'none' })}.${b64urlObj({ exp: Math.floor(Date.now() / 1000) - 86_400 })}.x`,
  );
  assert.ok((lewat.sisaHari ?? 1) < 0);

  assert.throws(() => devkit.jwtDecode('hanya-dua-bagian'), /3 bagian/);
  assert.throws(() => devkit.jwtDecode('xxx.yyy.zzz'), /bukan JSON/);
  assert.throws(() => devkit.jwtDecode(''), /kosong/);
});

// ---------------- Cron ----------------

test("cronExplain '*/5 * * * *': deskripsi & next5 berjarak 5 menit", () => {
  const hasil = devkit.cronExplain('*/5 * * * *', { now: new Date('2027-01-05T10:02:00') });
  assert.equal(hasil.deskripsi, 'Setiap 5 menit');
  assert.equal(hasil.next5.length, 5);
  const waktu = hasil.next5.map((s) => {
    const [t, jam] = s.split(' ');
    const [d, mo, y] = t.split('-');
    const [h, mi] = jam.split(':');
    return new Date(Number(y), Number(mo) - 1, Number(d), Number(h), Number(mi));
  });
  assert.equal(waktu[0].getMinutes(), 5);
  for (let i = 1; i < waktu.length; i++) {
    assert.equal((waktu[i].getTime() - waktu[i - 1].getTime()) / 60_000, 5);
  }
});

test("cronExplain '0 8 * * 1': deskripsi Senin & next5 jatuh Senin", () => {
  const hasil = devkit.cronExplain('0 8 * * 1', { now: new Date('2027-01-01T00:00:00') });
  assert.match(hasil.deskripsi, /Senin/);
  assert.match(hasil.deskripsi, /08:00/);
  for (const s of hasil.next5) {
    const [t] = s.split(' ');
    const [d, mo, y] = t.split('-');
    assert.equal(new Date(Number(y), Number(mo) - 1, Number(d)).getDay(), 1);
  }
});

test('cronExplain: format salah ditolak dengan pesan spesifik', () => {
  assert.throws(() => devkit.cronExplain('* * * *'), /5 field/);
  assert.throws(() => devkit.cronExplain('a * * * *'), /tidak valid/);
  assert.throws(() => devkit.cronExplain('0 25 * * *'), /di luar batas/);
});

// ---------------- HTTP ----------------

test('httpStatus: 404, 200, dan kode invalid', () => {
  const nf = devkit.httpStatus(404);
  assert.equal(nf.arti, 'Not Found');
  assert.match(nf.kelas, /4xx/);
  assert.ok(nf.tips.length > 5);
  assert.equal(devkit.httpStatus('200').arti, 'OK');
  assert.throws(() => devkit.httpStatus(999), /100-599/);
  assert.throws(() => devkit.httpStatus(599.5), /100-599/);
});

test('httpHeaderArti: header umum & tidak dikenal', () => {
  assert.match(devkit.httpHeaderArti('Content-Type'), /Format isi body/);
  assert.match(devkit.httpHeaderArti('AUTHORIZATION'), /autentikasi/);
  assert.match(devkit.httpHeaderArti('access-control-allow-origin'), /CORS/);
  assert.match(devkit.httpHeaderArti('set-cookie'), /Cookie/);
  assert.throws(() => devkit.httpHeaderArti('x-header-reka-reka'), /tidak ada di bank/);
});

// ---------------- Unix timestamp ----------------

test('unixKonversi: 0, 10 digit, 13 digit, negatif & relatif', () => {
  const nol = devkit.unixKonversi(0);
  assert.equal(nol.iso, '1970-01-01T00:00:00.000Z');
  assert.equal(nol.unixDetik, 0);
  assert.match(nol.wib, /^01-01-1970 07:00:00$/);
  assert.match(nol.relatif, /lalu/);

  const detik = devkit.unixKonversi('1700000000');
  const milik = devkit.unixKonversi('1700000000000');
  assert.equal(detik.iso, '2023-11-14T22:13:20.000Z');
  assert.equal(milik.iso, detik.iso);
  assert.equal(milik.unixDetik, detik.unixDetik);
  assert.match(detik.wib, /^\d{2}-\d{2}-\d{4} \d{2}:\d{2}:\d{2}$/);
  assert.match(detik.relatif, /lalu/);

  const negatif = devkit.unixKonversi(-86_400);
  assert.equal(negatif.iso, '1969-12-31T00:00:00.000Z');
  assert.match(negatif.relatif, /lalu/);

  assert.throws(() => devkit.unixKonversi('abc'), /angka bulat/);
});

test('unixSekarang: detik & milidetik konsisten', () => {
  const now = devkit.unixSekarang();
  assert.ok(Math.abs(now.unixMilik - Date.now()) < 1000);
  assert.equal(now.unixDetik, Math.floor(now.unixMilik / 1000));
  assert.match(now.wib, /^\d{2}-\d{2}-\d{4} \d{2}:\d{2}:\d{2}$/);
});

// ---------------- UUID ----------------

test('uuidBuat & uuidValid: v4 dan short', () => {
  const v4 = devkit.uuidBuat('v4');
  assert.match(v4, /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  assert.ok(devkit.uuidValid(v4));
  assert.ok(devkit.uuidValid(v4.toUpperCase()));
  assert.ok(devkit.uuidValid(devkit.uuidBuat()));

  const pendek = devkit.uuidBuat('short');
  assert.equal(pendek.length, 8);
  assert.match(pendek, /^[0-9a-f]{8}$/);
  assert.notEqual(pendek, devkit.uuidBuat('short'));

  assert.equal(devkit.uuidValid('bukan-uuid'), false);
  assert.throws(() => devkit.uuidBuat('v5'), /v4, short/);
});

// ---------------- Password ----------------

test('kekuatanPassword: umum lemah, acak kuat, pendek minim', () => {
  const lemah = devkit.kekuatanPassword('password123');
  assert.equal(lemah.skor, 0);
  assert.match(lemah.label, /Sangat lemah/);
  assert.ok(lemah.saran.length >= 2);

  const kuat = devkit.kekuatanPassword('Xk9#mQ2$vL8p');
  assert.equal(kuat.skor, 4);
  assert.equal(kuat.label, 'Sangat kuat');
  assert.deepEqual(kuat.saran, []);

  const pendek = devkit.kekuatanPassword('abc');
  assert.equal(pendek.skor, 0);
  assert.ok(pendek.saran.length > 0);
  assert.throws(() => devkit.kekuatanPassword(''), /kosong/);
});

// ---------------- Warna ----------------

test('warnaKonversi: hex, nama, rgb, hsl', () => {
  const merah = devkit.warnaKonversi('#ff0000');
  assert.equal(merah.hex, '#ff0000');
  assert.equal(merah.rgb, 'rgb(255,0,0)');
  assert.equal(merah.nama, 'merah');
  const [h, s, l] = (merah.hsl.match(/^hsl\((\d+),(\d+)%,(\d+)%\)$/) ?? ['', '0', '100', '50']).slice(1).map(Number);
  assert.ok(Math.abs(h - 0) <= 1 && Math.abs(s - 100) <= 1 && Math.abs(l - 50) <= 1);

  assert.equal(devkit.warnaKonversi('biru').hex, '#0000ff');
  assert.equal(devkit.warnaKonversi('rgb(0, 128, 0)').hex, '#008000');
  assert.equal(devkit.warnaKonversi('hsl(120, 100%, 25%)').hex, '#008000');
  assert.equal(devkit.warnaKonversi('#f00').hex, '#ff0000');

  assert.throws(() => devkit.warnaKonversi('#12345'), /HEX tidak valid/);
  assert.throws(() => devkit.warnaKonversi('ungu gelap'), /tidak dikenal/);
  assert.throws(() => devkit.rgbKeHsl(300, 0, 0), /0-255/);
  assert.throws(() => devkit.hslKeRgb(0, 150, 50), /0-100/);
});

test('rgbKeHsl & hslKeRgb: round-trip toleransi 1', () => {
  for (const [r, g, b] of [[0, 128, 0], [255, 165, 0], [51, 102, 153]]) {
    const hsl = devkit.rgbKeHsl(r, g, b);
    const kembali = devkit.hslKeRgb(hsl.h, hsl.s, hsl.l);
    assert.ok(Math.abs(kembali.r - r) <= 1, `r ${r}`);
    assert.ok(Math.abs(kembali.g - g) <= 1, `g ${g}`);
    assert.ok(Math.abs(kembali.b - b) <= 1, `b ${b}`);
  }
});

// ---------------- Char & entity ----------------

test('charKode: unicode, desimal, entity, nama', () => {
  const amp = devkit.charKode('&');
  assert.equal(amp.unicode, 'U+0026');
  assert.equal(amp.decimal, 38);
  assert.equal(amp.htmlEntity, '&amp;');
  assert.equal(amp.nama, 'dan (ampersand)');

  const a = devkit.charKode('A');
  assert.equal(a.unicode, 'U+0041');
  assert.equal(a.decimal, 65);
  assert.equal(a.htmlEntity, null);
  assert.equal(a.nama, null);

  assert.throws(() => devkit.charKode('ab'), /tepat satu/);
});

test('entityKeChar & charKeEntity: round-trip & entity bernama', () => {
  const html = '<a href="u">& "kasih"</a>';
  assert.equal(devkit.entityKeChar(devkit.charKeEntity(html)), html);
  assert.equal(devkit.entityKeChar('&#72;&#x69; &copy; &mdash;'), 'Hi © —');
  assert.equal(devkit.charKeEntity('a & b < c'), 'a &amp; b &lt; c');
  assert.throws(() => devkit.entityKeChar('   '), /kosong/);
  assert.throws(() => devkit.charKeEntity(''), /kosong/);
});

// ---------------- Minify ----------------

test('minifyCss & minifyJs & minifyHtml', () => {
  const css = devkit.minifyCss('/* tema */\n.card {\n  color:  red ;\n  margin: 0 auto;\n}\n');
  assert.equal(css.mini, '.card{color:red;margin:0 auto}');
  assert.ok(css.hematPersen > 30);
  assert.throws(() => devkit.minifyCss('   '), /kosong/);

  const js = devkit.minifyJs('const url = "http://x.com//path"; // alamat\n/* catatan */ let n = 1;\n');
  assert.ok(js.mini.includes('"http://x.com//path"'), js.mini);
  assert.ok(!js.mini.includes('alamat'));
  assert.ok(!js.mini.includes('catatan'));
  assert.ok(js.mini.includes('let n = 1'), js.mini);
  const tpl = devkit.minifyJs('const t = `baris satu //  ${x}\n  kedua`;\n// komentar\n');
  assert.ok(tpl.mini.includes('baris satu //  ${x}'), tpl.mini);
  assert.ok(!tpl.mini.includes('komentar'));

  const html = devkit.minifyHtml('<div>\n  <!-- catatan -->\n  <p>  halo   dunia </p>\n  <pre>  tetap   apa  adanya </pre>\n</div>');
  assert.ok(!html.mini.includes('<!--'), html.mini);
  assert.ok(html.mini.includes('<pre>  tetap   apa  adanya </pre>'), html.mini);
  assert.ok(html.mini.includes('<p> halo dunia </p>'), html.mini);
  assert.ok(html.mini.startsWith('<div><p>'), html.mini);
  assert.ok(html.hematPersen > 0);
});

// ---------------- Commit ----------------

test('commitValidasi: valid & 4 kasus invalid', () => {
  assert.equal(devkit.commitValidasi('feat(pos): tambah tombol simpan').ok, true);
  assert.equal(devkit.commitValidasi('fix: koreksi hitung total').ok, true);

  /** @type {[string, RegExp][]} */
  const kasus = [
    ['update macam-macam', /Format/],
    ['feat(unknown): apa itu', /Scope/],
    ['feat: Tambah Halaman Baru', /huruf kecil/],
    ['fix(ui): perbaiki bug.', /titik/],
    [`feat: ${'x'.repeat(80)}`, /72/],
  ];
  for (const [msg, pola] of kasus) {
    const hasil = devkit.commitValidasi(msg);
    assert.equal(hasil.ok, false, msg);
    assert.match(hasil.alasan ?? '', pola, msg);
  }
});

test('commitSaran & commitHelp', () => {
  assert.equal(devkit.commitSaran('feat', 'pos', 'Tambah tombol simpan'), 'feat(pos): tambah tombol simpan');
  assert.equal(devkit.commitSaran('docs', '', 'Perbarui panduan pasang'), 'docs: perbarui panduan pasang');
  assert.equal(devkit.commitSaran('fix', 'db', 'Koreksi indeks ganda.'), 'fix(db): koreksi indeks ganda');
  assert.throws(() => devkit.commitSaran('kelar', 'pos', 'x'), /Type/);
  assert.throws(() => devkit.commitSaran('feat', 'unknown', 'x'), /Scope/);
  assert.throws(() => devkit.commitSaran('feat', 'pos', '  '), /wajib diisi/);

  const panduan = devkit.commitHelp();
  assert.match(panduan, /type\(scope\): deskripsi/);
  assert.match(panduan, /inventory/);
  assert.match(panduan, /feat\(pos\):/);
});

// ---------------- Subnet ----------------

test('subnetInfo /24 & ip↔int', () => {
  const info = devkit.subnetInfo('192.168.1.0/24');
  assert.equal(info.network, '192.168.1.0');
  assert.equal(info.broadcast, '192.168.1.255');
  assert.equal(info.mask, '255.255.255.0');
  assert.equal(info.hostTotal, 256);
  assert.equal(info.hostUsable, 254);
  assert.equal(info.rentang, '192.168.1.1 - 192.168.1.254');

  assert.equal(devkit.ipKeInt('192.168.1.1'), 3232235777);
  assert.equal(devkit.intKeIp(3232235777), '192.168.1.1');
  assert.throws(() => devkit.subnetInfo('300.1.1.1/24'), /0-255/);
  assert.throws(() => devkit.subnetInfo('10.0.0.0/33'), /Prefix/);
  assert.throws(() => devkit.subnetInfo('bukan-cidr'), /CIDR/);
  assert.throws(() => devkit.ipKeInt('1.2.3'), /4 oktaf/);
});

// ---------------- README ----------------

test('readmeDraft: section lengkap & name wajib', () => {
  const teks = devkit.readmeDraft({
    name: 'shiro-md',
    version: '2.4.1',
    description: 'WhatsApp bot base',
    scripts: { start: 'node src/index.js', test: 'node --test' },
    dependencies: { axios: '^1.0.0' },
  });
  assert.match(teks, /^# shiro-md v2\.4\.1/);
  assert.ok(teks.includes('WhatsApp bot base'));
  assert.match(teks, /## Install/);
  assert.match(teks, /npm install/);
  assert.match(teks, /## Scripts/);
  assert.match(teks, /\| `start` \|/);
  assert.match(teks, /## Dependensi/);
  assert.match(teks, /## Lisensi/);

  const minimal = devkit.readmeDraft({ name: 'mini' });
  assert.match(minimal, /^# mini\n/);
  assert.ok(!minimal.includes('## Scripts'));
  assert.ok(!minimal.includes('## Dependensi'));

  assert.throws(() => devkit.readmeDraft({ description: 'tanpa nama' }), /name/);
});
