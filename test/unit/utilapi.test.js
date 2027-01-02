// Test fitur utilapi: URL builder TTS, terjemahan MyMemory, kamus KBBI
// (parser regex murni), golden hour (konversi WIB dari UTC), dan panduan
// pasang surut. Semua test inject mock fetch — tanpa jaringan nyata.
// Mock memakai dua bentuk: new Response(body, { status: 200 }) dan objek
// polos { ok, status, text, json } seperti balasan fetch sungguhan.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  AMPLITUDO_PASANG,
  DISCLAIMER_PASANG_SURUT,
  FAKTOR_PASANG,
  POLA_PASANG_SURUT,
  TIPS_GOLDEN_HOUR,
  TTS_MAKS_KARAKTER,
  goldenHour,
  kbbiCari,
  kbbiParse,
  pasangSurut,
  terjemahTeks,
  ttsBahasa,
  ttsUrl,
} from '../../src/lib/utilapi.js';

/** @param {{ [url: string]: () => any }} rute @returns {{ impl: (url: string) => Promise<any>, panggilan: string[] }} */
function buatFetch(rute) {
  const panggilan = [];
  const impl = async (url) => {
    const alamat = String(url);
    panggilan.push(alamat);
    const kunci = Object.keys(rute).find((k) => alamat.includes(k));
    if (!kunci) throw new Error(`URL tidak terduga: ${alamat}`);
    return rute[kunci]();
  };
  return { impl, panggilan };
}

/** Fetch yang gagal dipanggil: bukti fungsi murni tanpa jaringan. @returns {() => never} */
const fetchTerlarang = () => () => {
  throw new Error('Tidak boleh ada jaringan di fungsi murni.');
};

const JSON_TERJEMAH = JSON.stringify({
  responseData: { translatedText: 'Selamat pagi', match: '0.9876' },
  responseStatus: 200,
});

const HTML_KBBI = `<!DOCTYPE html>
<html><head><title>Terjemahan untuk "kamus" - KBBI Daring</title></head>
<body>
<div id="d1">
<h2><a href="/entri/kamus">kamus</a></h2>
<ol>
<li><span class="pu">kamus</span> n daftar kata atau istilah yang disusun menurut abjad</li>
<li>n &lt;b&gt;sumber acuan&lt;/b&gt; yang menjelaskan makna dan penggunaan kata</li>
</ol>
</div>
</body></html>`;

const SUNRISE_JSON = JSON.stringify({
  status: 'OK',
  results: {
    sunrise: '2026-01-02T22:00:00+00:00',
    sunset: '2026-01-02T10:53:00+00:00',
    solar_noon: '2026-01-02T04:26:31+00:00',
    day_length: '12:53:00',
  },
});

test('ttsUrl: URL persis + default bahasa Indonesia, murni tanpa fetch', () => {
  const hasil = ttsUrl('Selamat pagi dunia', { fetchImpl: fetchTerlarang() });
  assert.equal(hasil.url, 'https://translate.google.com/translate_tts?ie=UTF-8&q=Selamat%20pagi%20dunia&tl=id&client=tw-ob');
  assert.equal(hasil.bahasa, 'id');
  assert.equal(hasil.nama, 'Indonesia');
  assert.equal(hasil.teks, 'Selamat pagi dunia');
  assert.equal(hasil.karakter, 18);
  assert.equal(hasil.maks, TTS_MAKS_KARAKTER);
});

test('ttsUrl: bahasa kustom & alias, teks kosong/kepanjangan ditolak', () => {
  const jv = ttsUrl('jenengku iki', { bahasa: 'jv', fetchImpl: fetchTerlarang() });
  assert.equal(jv.url, 'https://translate.google.com/translate_tts?ie=UTF-8&q=jenengku%20iki&tl=jv&client=tw-ob');
  assert.equal(ttsUrl('hai', { bahasa: 'jawa' }).bahasa, 'jv', 'alias "jawa" → jv');
  assert.throws(() => ttsUrl('', { fetchImpl: fetchTerlarang() }), /Teks wajib diisi/);
  assert.throws(() => ttsUrl('a'.repeat(501)), /Teks maksimal 500 karakter/);
  assert.throws(() => ttsUrl('hai', { bahasa: 'klingon' }), /Bahasa "klingon" tidak dikenal/);
});

test('ttsBahasa: bank memuat 6 bahasa wajib + teks berformat bullet', () => {
  const hasil = ttsBahasa({ fetchImpl: fetchTerlarang() });
  const kode = hasil.daftar.map((b) => b.kode);
  for (const wajib of ['id', 'en', 'ja', 'ar', 'su', 'jv']) assert.ok(kode.includes(wajib), `bahasa ${wajib} ada`);
  assert.ok(hasil.jumlah >= 6);
  assert.match(hasil.teks, /◉ id — Indonesia/);
  assert.match(hasil.teks, /◉ jv — Jawa/);
});

test('terjemahTeks: mock JSON MyMemory → hasil, kecocokan, URL, dan teks', async () => {
  const m = buatFetch({ 'api.mymemory.translated.net': () => new Response(JSON_TERJEMAH, { status: 200 }) });
  const hasil = await terjemahTeks('Good morning', 'id', { fetchImpl: m.impl });
  assert.equal(m.panggilan[0], 'https://api.mymemory.translated.net/get?q=Good%20morning&langpair=auto|id');
  assert.equal(hasil.hasil, 'Selamat pagi');
  assert.equal(hasil.target, 'id');
  assert.equal(hasil.namaTarget, 'Indonesia');
  assert.equal(hasil.asal, 'auto');
  assert.equal(hasil.kecocokan, 0.9876);
  assert.match(hasil.teks, /🌐 \*Terjemahan \(auto-deteksi\)\*/);
  assert.match(hasil.teks, /◉ Hasil : \*Selamat pagi\*/);
  assert.match(hasil.teks, /◉ Kecocokan : 99%/);
  assert.match(hasil.teks, /Teks asal: "Good morning"/);
});

test('terjemahTeks: teks dipotong 1000 karakter & target tidak dikenal ditolak', async () => {
  const m = buatFetch({ 'api.mymemory.translated.net': () => new Response(JSON_TERJEMAH, { status: 200 }) });
  const panjang = await terjemahTeks('x'.repeat(1200), 'en', { fetchImpl: m.impl });
  assert.equal(panjang.karakter, 1000);
  const q = new URL(m.panggilan[0]).searchParams.get('q') ?? '';
  assert.equal(q.length, 1000, 'q hanya 1000 karakter setelah decode');
  await assert.rejects(
    terjemahTeks('halo', 'xx99!!', { fetchImpl: m.impl }),
    /Bahasa target "xx99!!" tidak dikenal/,
  );
});

test('terjemahTeks: status 500 & fetch melempar → Error Indonesia', async () => {
  const m = buatFetch({
    'api.mymemory.translated.net': () => new Response('ups', { status: 500 }),
    gagal: () => {
      throw new Error('ECONNREFUSED');
    },
  });
  await assert.rejects(
    terjemahTeks('Good morning', undefined, { fetchImpl: m.impl }),
    /Layanan MyMemory sedang tidak bisa dihubungi, coba lagi nanti\./,
  );
  await assert.rejects(
    terjemahTeks('Good morning', 'en', { fetchImpl: m.impl }),
    /Layanan MyMemory sedang tidak bisa dihubungi/,
  );
});

test('kbbiParse: HTML contoh → judul + 2 makna, tag & entitas dibersihkan', () => {
  const hasil = kbbiParse(HTML_KBBI);
  assert.equal(hasil.judul, 'kamus');
  assert.equal(hasil.makna.length, 2);
  assert.equal(hasil.entri, 'kamus n daftar kata atau istilah yang disusun menurut abjad');
  assert.equal(hasil.makna[1], 'n sumber acuan yang menjelaskan makna dan penggunaan kata', 'entitas &lt;b&gt; ikut dibuang');
});

test('kbbiCari: entri ditemukan (mock HTML) → teks KBBI berformat', async () => {
  const m = buatFetch({ 'kbbi.kemdikbud.go.id/entri/kamus': () => new Response(HTML_KBBI, { status: 200 }) });
  const hasil = await kbbiCari('kamus', { fetchImpl: m.impl });
  assert.equal(m.panggilan[0], 'https://kbbi.kemdikbud.go.id/entri/kamus');
  assert.equal(hasil.ditemukan, true);
  assert.equal(hasil.judul, 'kamus');
  assert.equal(hasil.jumlahMakna, 2);
  assert.match(hasil.teks, /📖 \*KBBI: kamus\*/);
  assert.match(hasil.teks, /◉ 1\. kamus n daftar kata/);
  assert.match(hasil.teks, /◉ 2\. n sumber acuan/);
  assert.match(hasil.teks, /◉ Sumber : kbbi\.kemdikbud\.go\.id/);
});

test('kbbiCari: 404 → pesan ramah kata tidak ditemukan', async () => {
  const m = buatFetch({ 'kbbi.kemdikbud.go.id/entri/gwibaww': () => new Response('Not Found', { status: 404 }) });
  const hasil = await kbbiCari('gwibaww', { fetchImpl: m.impl });
  assert.equal(hasil.ditemukan, false);
  assert.match(hasil.teks, /Kata tidak ditemukan di KBBI \(atau bukan kata baku\)\./);
  assert.match(hasil.teks, /entri\/gwibaww/);
});

test('kbbiCari: struktur rusak → Error "struktur situs berubah" & 500 → Error Indonesia', async () => {
  const m = buatFetch({
    gwibaww: () => new Response('<html><body><div>gwibaww</div></body></html>', { status: 200 }),
    'entri/kamus': () => new Response('ups', { status: 500 }),
  });
  await assert.rejects(
    kbbiCari('gwibaww', { fetchImpl: m.impl }),
    /Struktur situs KBBI berubah, entri tidak bisa dibaca/,
  );
  await assert.rejects(
    kbbiCari('kamus', { fetchImpl: m.impl }),
    /Layanan KBBI sedang tidak bisa dihubungi/,
  );
});

test('goldenHour: konversi WIB exact — 22:00 UTC → 05.00 WIB + jendela golden hour', async () => {
  const m = buatFetch({ 'api.sunrise-sunset.org': () => new Response(SUNRISE_JSON, { status: 200 }) });
  const hasil = await goldenHour(-6.2, 106.816, '2026-01-02', { fetchImpl: m.impl });
  assert.equal(m.panggilan[0], 'https://api.sunrise-sunset.org/json?lat=-6.2&lng=106.816&date=2026-01-02&formatted=0');
  assert.equal(hasil.zona, 'UTC+7');
  assert.equal(hasil.sunrise, '05.00', '22:00 UTC + 7 jam = 05.00 WIB');
  assert.equal(hasil.sunset, '17.53', '10:53 UTC + 7 jam = 17.53 WIB');
  assert.deepEqual(hasil.goldenPagi, { mulai: '05.00', selesai: '06.00' });
  assert.deepEqual(hasil.goldenSore, { mulai: '16.53', selesai: '17.53' });
  assert.match(hasil.teks, /Golden hour pagi : 05\.00-06\.00/);
  assert.match(hasil.teks, /Golden hour sore : 16\.53-17\.53/);
  assert.match(hasil.teks, /◉ Tips foto:/);
});

test('goldenHour: format 12 jam AM/PM, tzOffset kustom, tips & bank ikut terkirim', async () => {
  const m = buatFetch({
    'api.sunrise-sunset.org': () => new Response(JSON.stringify({
      status: 'OK',
      results: { sunrise: '5:34:00 AM', sunset: '6:34:56 PM' },
    }), { status: 200 }),
  });
  const hasil = await goldenHour(-6.2, 106.816, '2026-01-02', { tzOffset: 0, fetchImpl: m.impl });
  assert.equal(hasil.zona, 'UTC+0');
  assert.equal(hasil.sunrise, '05.34', '5:34 AM di-parse tanpa +7 jam');
  assert.equal(hasil.sunset, '18.34', '6:34 PM → 18.34');
  assert.deepEqual(hasil.goldenPagi, { mulai: '05.34', selesai: '06.34' });
  assert.deepEqual(hasil.goldenSore, { mulai: '17.34', selesai: '18.34' });
  assert.equal(hasil.tips.length, TIPS_GOLDEN_HOUR.length);
  await assert.rejects(goldenHour(99, 0, undefined, { fetchImpl: fetchTerlarang() }), /Latitude harus angka -90 sampai 90/);
  await assert.rejects(goldenHour(0, 200, undefined, { fetchImpl: fetchTerlarang() }), /Longitude harus angka -180 sampai 180/);
  await assert.rejects(goldenHour(0, 0, '02-01-2026', { fetchImpl: fetchTerlarang() }), /Tanggal harus format YYYY-MM-DD/);
  await assert.rejects(goldenHour(0, 0, '2026-01-02', { tzOffset: 30, fetchImpl: fetchTerlarang() }), /tzOffset harus bilangan bulat jam -12 sampai 14/);
});

test('goldenHour: status bukan OK & status 500 → Error Indonesia', async () => {
  const m = buatFetch({
    err: () => new Response(JSON.stringify({ status: 'ERROR' }), { status: 200 }),
    down: () => new Response('ups', { status: 500 }),
  });
  await assert.rejects(
    goldenHour(-6.2, 106.816, '2026-01-02', { fetchImpl: m.impl }),
    /Layanan Sunrise-Sunset sedang tidak bisa dihubungi/,
  );
  await assert.rejects(
    goldenHour(-6.2, 106.816, '2026-01-02', { fetchImpl: m.impl }),
    /Layanan Sunrise-Sunset sedang tidak bisa dihubungi/,
  );
});

test('pasangSurut: bank statis — pola, amplitudo, faktor, disclaimer, tanpa jaringan', async () => {
  const hasil = await pasangSurut(-6.2, 106.816, { fetchImpl: fetchTerlarang() });
  assert.equal(hasil.sumber, 'bank panduan pola umum');
  assert.deepEqual(hasil.pola, POLA_PASANG_SURUT);
  assert.deepEqual(hasil.amplitudo, AMPLITUDO_PASANG);
  assert.ok(hasil.amplitudo.join(' ').includes('Laut Jawa: umumnya ±0,8-1,5 m'));
  assert.deepEqual(hasil.faktor, FAKTOR_PASANG);
  assert.equal(hasil.disclaimer, DISCLAIMER_PASANG_SURUT);
  assert.match(hasil.teks, /🌊 \*Panduan Pasang Surut Air Laut\*/);
  assert.match(hasil.teks, /◉ Lokasi : -6\.2, 106\.816/);
  assert.match(hasil.teks, /2 kali sehari/);
  assert.match(hasil.teks, /pasang purnama \(spring tide\)/i);
  assert.match(hasil.teks, /tides\.big\.go\.id/);
  assert.match(hasil.teks, /BMKG/);
  assert.ok(FAKTOR_PASANG.some((f) => /purnama|bulan baru/i.test(f.kondisi)));
});

test('pasangSurut: endpoint kustom — baris waktu/tinggi terformat id-ID', async () => {
  const m = buatFetch({
    'contoh.id/tides': () => new Response(JSON.stringify({
      data: [
        { waktu: '2026-01-02 00.00 WIB', tinggi: 1.2 },
        { waktu: '06.12 WIB', tinggi: 0.8 },
      ],
    }), { status: 200 }),
  });
  const hasil = await pasangSurut(-6.2, 106.816, {
    endpoint: 'https://contoh.id/tides',
    fetchImpl: m.impl,
  });
  assert.equal(m.panggilan[0], 'https://contoh.id/tides?lat=-6.2&lon=106.816');
  assert.equal(hasil.sumber, 'endpoint kustom');
  assert.equal(hasil.jumlah, 2);
  assert.deepEqual(hasil.baris, [
    { waktu: '2026-01-02 00.00 WIB', tinggi: '1,2' },
    { waktu: '06.12 WIB', tinggi: '0,8' },
  ]);
  assert.match(hasil.teks, /◉ 2026-01-02 00\.00 WIB — 1,2 m/);
});

test('pasangSurut: endpoint kustom rusak, 500, dan fetch mati → Error Indonesia/struktur', async () => {
  const m = buatFetch({
    aneh: () => new Response(JSON.stringify({ foo: 1 }), { status: 200 }),
    down: () => new Response('ups', { status: 500 }),
    gagal: () => {
      throw new Error('ECONNREFUSED');
    },
  });
  await assert.rejects(
    pasangSurut(0, 0, { endpoint: 'https://contoh.id/aneh', fetchImpl: m.impl }),
    /Struktur data endpoint pasang surut tidak dikenal/,
  );
  await assert.rejects(
    pasangSurut(0, 0, { endpoint: 'https://contoh.id/down', fetchImpl: m.impl }),
    /Layanan Pasang Surut sedang tidak bisa dihubungi/,
  );
  await assert.rejects(
    pasangSurut(0, 0, { endpoint: 'https://contoh.id/gagal', fetchImpl: m.impl }),
    /Layanan Pasang Surut sedang tidak bisa dihubungi/,
  );
});
