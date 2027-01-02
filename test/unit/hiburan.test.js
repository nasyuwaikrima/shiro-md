// Test fitur hiburan: cari anime & jadwal harian (Jikan), cari film animasi,
// top film animasi (pengganti box office), parser jadwal TV, dan bank event
// tahunan. Semua fetch di-mock — tidak ada jaringan.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  animeCari,
  animeJadwal,
  filmCari,
  boxOffice,
  jadwalTvScrape,
  jadwalTv,
  eventJadwal,
} from '../../src/lib/hiburan.js';

/** Mock fetchImpl yang selalu membalas JSON 200; url/init tiap panggilan dicatat. */
/** @param {any} data */
function fetchJson(data) {
  /** @type {Array<{ url: string, init: any }>} */
  const calls = [];
  const impl = /** @param {string} url @param {any} init */ (url, init) => {
    calls.push({ url: String(url), init });
    return Promise.resolve({
      status: 200,
      ok: true,
      json: async () => (typeof data === 'function' ? data(String(url)) : data),
    });
  };
  return { impl, calls };
}

/** Mock fetchImpl yang membalas teks 200. */
/** @param {string} body */
function fetchText(body) {
  /** @type {Array<{ url: string, init: any }>} */
  const calls = [];
  const impl = /** @param {string} url @param {any} init */ (url, init) => {
    calls.push({ url: String(url), init });
    return Promise.resolve({ status: 200, ok: true, text: async () => body });
  };
  return { impl, calls };
}

const ANIME_DATA = {
  data: [
    {
      title: 'Fullmetal Alchemist: Brotherhood',
      title_english: 'Fullmetal Alchemist: Brotherhood',
      score: 9.09,
      episodes: 64,
      status: 'Finished Airing',
      year: 2009,
      synopsis: 'Setelah kehilangan ibu, dua saudara <br>berusaha membangkitkannya dengan alkimia. [Written by MAL Rewrite]',
      url: 'https://myanimelist.net/anime/5114',
    },
    {
      title: 'Steins;Gate',
      title_english: null,
      score: null,
      episodes: null,
      status: 'Currently Airing',
      year: null,
      synopsis: null,
      url: null,
    },
  ],
};

const jadwalItem = (i) => ({
  title: `Anime ${i}`,
  broadcast: { time: '23:30', string: `Sundays at 23:30 (JST)` },
  score: 8.5,
  episodes: 12,
  studios: [{ name: 'MAPPA' }],
  url: `https://myanimelist.net/anime/${i}`,
});

const TOP_DATA = {
  data: [
    { rank: 1, title: 'Spirited Away', score: 8.77, year: 2001, members: 2_400_000, url: 'https://myanimelist.net/anime/199' },
    { rank: 2, title: 'Your Name', score: 8.82, year: 2016, members: 1_800_000, url: 'https://myanimelist.net/anime/32281' },
  ],
};

const FILM_DATA = {
  data: [
    {
      title: 'Kimi no Na wa',
      title_english: 'Your Name',
      score: 8.82,
      episodes: 1,
      status: 'Finished Airing',
      year: 2016,
      duration: '1 hr 46 min',
      synopsis: 'Sekolah menengah di pedesaan <br>dan kota saling bertukar tubuh. [Written by MAL Rewrite]',
      url: 'https://myanimelist.net/anime/32281',
    },
  ],
};

const HTML_CONTOH = `<!doctype html><html><head><title>Jadwal TV Hari Ini</title></head><body>
<h1>Jadwal TV</h1>
<table class="jadwal">
  <tr><th>Jam</th><th>Acara</th><th>Channel</th></tr>
  <tr><td>06.00</td><td><a href="/a">Kabar Pagi</a></td><td>TV1</td></tr>
  <tr><td></td><td></td><td></td></tr>
  <tr><td>12.00</td><td>Buletin Siang &amp; Kabar</td><td>TV1</td></tr>
</table>
<table id="sinema">
  <tr><th>Jam</th><th>Sinetron</th></tr>
  <tr><td>20.30</td><td>Cinta &#39;Rahasia</td></tr>
</table>
</body></html>`;

test('animeCari: parse judul, skor, episode, status, sinopsis bersih', async () => {
  const { impl, calls } = fetchJson(ANIME_DATA);
  const hasil = await animeCari('fullmetal', { fetchImpl: impl });

  assert.equal(hasil.jumlah, 2);
  assert.match(calls[0].url, /api\.jikan\.moe\/v4\/anime\?q=fullmetal&limit=5&sfw=true$/);
  assert.ok(calls[0].init.signal instanceof AbortSignal);

  const pertama = hasil.hasil[0];
  assert.equal(pertama.judul, 'Fullmetal Alchemist: Brotherhood');
  assert.equal(pertama.skor, 9.09);
  assert.equal(pertama.episode, 64);
  assert.equal(pertama.status, 'Selesai tayang');
  assert.equal(pertama.tahun, 2009);
  assert.ok(!pertama.sinopsis.includes('<br>'));
  assert.ok(!pertama.sinopsis.includes('MAL Rewrite'));
  assert.match(pertama.sinopsis, /dua saudara berusaha/);

  assert.match(hasil.teks, /Hasil Cari Anime "fullmetal"/);
  assert.match(hasil.teks, /skor 9\.09/);
  assert.match(hasil.teks, /belum diskor/); // entri kedua skor null
});

test('animeCari: judul kosong / terlalu panjang ditolak tanpa fetch', async () => {
  const { impl, calls } = fetchJson(ANIME_DATA);
  await assert.rejects(() => animeCari('', { fetchImpl: impl }), /Judul anime wajib diisi/);
  await assert.rejects(() => animeCari('x'.repeat(101), { fetchImpl: impl }), /maksimal 100 karakter/);
  assert.equal(calls.length, 0);
});

test('animeCari: hasil kosong → pesan tidak ditemukan', async () => {
  const { impl } = fetchJson({ data: [] });
  const hasil = await animeCari('zzz-tidak-ada', { fetchImpl: impl });
  assert.equal(hasil.jumlah, 0);
  assert.match(hasil.teks, /tidak ditemukan di MyAnimeList/);
});

test('animeJadwal: hari eksplisit sabtu → filter saturday, maks 10, konversi JST→WIB', async () => {
  const daftar = Array.from({ length: 12 }, (_, i) => jadwalItem(i + 1));
  const { impl, calls } = fetchJson({ data: daftar });
  const hasil = await animeJadwal('sabtu', { fetchImpl: impl });

  assert.match(calls[0].url, /schedules\?filter=saturday&limit=10&sfw=true$/);
  assert.equal(hasil.hari, 'Sabtu');
  assert.equal(hasil.filterJikan, 'saturday');
  assert.equal(hasil.jumlah, 10);
  assert.equal(hasil.hasil[0].jamWib, '21.30');
  assert.equal(hasil.hasil[0].jamJst, '23:30');
  assert.equal(hasil.hasil[0].studio, 'MAPPA');
  assert.match(hasil.teks, /Jadwal Anime Hari Sabtu/);
  assert.match(hasil.teks, /21\.30 WIB \(23:30 JST\)/);
});

test('animeJadwal: tanpa hari → pakai hari ini WIB dari opts.now', async () => {
  // Sabtu, 3 Januari 2026 pukul 10.00 WIB (03.00 UTC).
  const { impl, calls } = fetchJson({ data: [] });
  const hasil = await animeJadwal(undefined, { fetchImpl: impl, now: Date.UTC(2026, 0, 3, 3, 0) });
  assert.equal(hasil.hari, 'Sabtu');
  assert.match(calls[0].url, /filter=saturday/);
  assert.match(hasil.teks, /Tidak ada data anime tayang hari Sabtu/);
});

test('animeJadwal: jam "Unknown" → belum diumumkan, hari ngawur ditolak', async () => {
  const { impl } = fetchJson({ data: [{ title: 'One Piece', broadcast: { time: 'Unknown' }, studios: [] }] });
  const hasil = await animeJadwal('minggu', { fetchImpl: impl });
  assert.equal(hasil.hasil[0].jamJst, null);
  assert.equal(hasil.hasil[0].jamWib, null);
  assert.equal(hasil.hasil[0].studio, null);
  assert.match(hasil.teks, /belum diumumkan/);

  const { impl: impl2 } = fetchJson({ data: [] });
  await assert.rejects(() => animeJadwal('hariraya', { fetchImpl: impl2 }), /Hari "hariraya" tidak dikenal/);
});

test('filmCari: pakai endpoint anime type=movie, durasi diterjemah, catatan animasi', async () => {
  const { impl, calls } = fetchJson(FILM_DATA);
  const hasil = await filmCari('your name', { fetchImpl: impl });

  assert.match(calls[0].url, /\/anime\?q=your%20name&type=movie&limit=5&sfw=true$/);
  assert.equal(hasil.hasil[0].judul, 'Kimi no Na wa');
  assert.equal(hasil.hasil[0].tahun, 2016);
  assert.equal(hasil.hasil[0].skor, 8.82);
  assert.equal(hasil.hasil[0].durasi, '1 jam 46 menit');
  assert.ok(!hasil.hasil[0].sinopsis.includes('<br>'));
  assert.match(hasil.teks, /film animasi/);
  assert.match(hasil.teks, /API ber-key \(OMDb\/TMDb\)/);
  assert.equal(hasil.batasan, hasil.teks.includes('OMDb/TMDb') ? hasil.batasan : '');
});

test('boxOffice: top film animasi + label jujur bukan box office bioskop', async () => {
  const { impl, calls } = fetchJson(TOP_DATA);
  const hasil = await boxOffice({ fetchImpl: impl });

  assert.match(calls[0].url, /top\/anime\?type=movie&limit=10&sfw=true$/);
  assert.equal(hasil.label, 'Top film animasi minggu ini (sumber MyAnimeList)');
  assert.deepEqual(hasil.hasil.map((h) => h.peringkat), [1, 2]);
  assert.equal(hasil.hasil[0].judul, 'Spirited Away');
  assert.equal(hasil.hasil[0].pengguna, '2,4 jt');
  assert.equal(hasil.hasil[1].pengguna, '1,8 jt');
  assert.match(hasil.teks, /BUKAN box office bioskop/);
  assert.match(hasil.teks, /berlisensi/);
});

test('jadwalTvScrape: dua tabel, header th, entitas terurai, baris kosong dilewati', () => {
  const hasil = jadwalTvScrape(HTML_CONTOH);
  assert.equal(hasil.ok, true);
  assert.equal(hasil.pesan, null);
  assert.equal(hasil.jumlahTabel, 2);

  const t1 = hasil.tabel[0];
  assert.deepEqual(t1.header, ['Jam', 'Acara', 'Channel']);
  assert.deepEqual(t1.baris[0], ['06.00', 'Kabar Pagi', 'TV1']);
  assert.deepEqual(t1.baris[1], ['12.00', 'Buletin Siang & Kabar', 'TV1']);
  assert.equal(t1.baris.length, 2); // baris sel kosong tidak ikut

  const t2 = hasil.tabel[1];
  assert.deepEqual(t2.header, ['Jam', 'Sinetron']);
  assert.deepEqual(t2.baris, [['20.30', "Cinta 'Rahasia"]]);
});

test('jadwalTvScrape: tanpa tabel → ok false + pesan struktur berubah', () => {
  const hasil = jadwalTvScrape('<html><body><p>Halaman sedang maintenance</p></body></html>');
  assert.equal(hasil.ok, false);
  assert.equal(hasil.jumlahTabel, 0);
  assert.deepEqual(hasil.tabel, []);
  assert.match(hasil.pesan ?? '', /Struktur halaman sumber berubah/);
  assert.match(hasil.pesan ?? '', /Periksa URL/);
});

test('jadwalTv: fetch URL → parser jalan, sinyal timeout terpasang, URL invalid ditolak', async () => {
  const { impl, calls } = fetchText(HTML_CONTOH);
  const hasil = await jadwalTv('https://jadwal.example/tv', { fetchImpl: impl });

  assert.equal(calls[0].url, 'https://jadwal.example/tv');
  assert.ok(calls[0].init.signal instanceof AbortSignal);
  assert.equal(hasil.ok, true);
  assert.equal(hasil.jumlahTabel, 2);
  assert.match(hasil.teks, /Jadwal TV\* — sumber: https:\/\/jadwal\.example\/tv/);
  assert.match(hasil.teks, /Buletin Siang & Kabar/);

  const gagal = await jadwalTv('https://jadwal.example/berubah', { fetchImpl: fetchText('<p>kosong</p>').impl });
  assert.equal(gagal.ok, false);
  assert.match(gagal.teks, /Struktur halaman sumber berubah/);

  await assert.rejects(() => jadwalTv('', { fetchImpl: impl }), /URL halaman jadwal TV wajib diisi/);
  await assert.rejects(() => jadwalTv('ftp://jadwal.example', { fetchImpl: impl }), /diawali http/);
});

test('eventJadwal: bank statis, alias jogja, penanda bulan berjalan', async () => {
  // Juli 2026 → Prambanan Jazz & Art Jog berlangsung.
  const hasil = await eventJadwal('jogja', { now: Date.UTC(2026, 6, 10) });
  assert.equal(hasil.sumber, 'statis');
  assert.equal(hasil.kota, 'Yogyakarta');
  assert.equal(hasil.jumlah, 2);
  assert.deepEqual(hasil.hasil.map((e) => e.berlangsung), [true, true]);
  assert.match(hasil.teks, /Prambanan Jazz Festival/);
  assert.match(hasil.teks, /Jadwal tahunan, cek tiket\.com untuk terbaru/);
  assert.match(hasil.teks, /biasanya berlangsung bulan ini/);

  const semua = await eventJadwal('', { now: Date.UTC(2026, 0, 5) });
  assert.ok(semua.jumlah >= 9); // 11 event di bank, tidak difilter kota
  assert.equal(semua.kota, null);

  await assert.rejects(() => eventJadwal('kotasembarangan'), /belum ada di daftar/);
  await assert.rejects(() => eventJadwal('kotasembarangan'), /Kota tersedia:/);
});

test('eventJadwal: endpoint kustom sukses → data endpoint dipakai', async () => {
  const { impl, calls } = fetchJson([
    { nama: 'Konser Java', kota: 'Jakarta', waktu: '15 Mei 2026', jenis: 'konser' },
    { nama: '', kota: 'Jakarta' }, // tanpa nama → dibuang
  ]);
  const hasil = await eventJadwal('jakarta', { fetchImpl: impl, endpoint: 'https://internal.example/event.json' });

  assert.equal(hasil.sumber, 'https://internal.example/event.json');
  assert.equal(hasil.jumlah, 1);
  assert.equal(hasil.hasil[0].nama, 'Konser Java');
  assert.equal(hasil.hasil[0].kota, 'Jakarta');
  assert.match(hasil.teks, /Konser Java/);
  assert.equal(calls[0].init.signal instanceof AbortSignal, true);
});

test('eventJadwal: endpoint gagal → fallback statis + catatan', async () => {
  const impl = () => Promise.resolve({ status: 500, ok: false, json: async () => ({}) });
  const hasil = await eventJadwal('bali', { fetchImpl: impl, endpoint: 'https://internal.example/event.json' });

  assert.equal(hasil.sumber, 'statis');
  assert.equal(hasil.kota, 'Denpasar (Bali)');
  assert.equal(hasil.jumlah, 2);
  assert.match(hasil.catatan ?? '', /Endpoint kustom gagal/);
  assert.match(hasil.teks, /Pesta Kesenian Bali/);
});

test('error path: status 500 → pesan layanan seragam di semua fitur fetch', async () => {
  const impl = () => Promise.resolve({ status: 500, ok: false, json: async () => ({}), text: async () => '' });
  await assert.rejects(() => animeCari('naruto', { fetchImpl: impl }),
    (e) => e instanceof Error && e.message === 'Layanan anime sedang tidak bisa dihubungi, coba lagi nanti.');
  await assert.rejects(() => animeJadwal('senin', { fetchImpl: impl }),
    /Layanan jadwal anime sedang tidak bisa dihubungi, coba lagi nanti\./);
  await assert.rejects(() => filmCari('suzume', { fetchImpl: impl }),
    /Layanan film sedang tidak bisa dihubungi, coba lagi nanti\./);
  await assert.rejects(() => boxOffice({ fetchImpl: impl }),
    /Layanan box office sedang tidak bisa dihubungi, coba lagi nanti\./);
  await assert.rejects(() => jadwalTv('https://jadwal.example/x', { fetchImpl: impl }),
    /Layanan jadwal TV sedang tidak bisa dihubungi, coba lagi nanti\./);
});

test('error path: JSON rusak & koneksi gagal → pesan layanan, bukan SyntaxError', async () => {
  const jsonRusak = () => Promise.resolve({
    status: 200,
    ok: true,
    json: async () => { throw new SyntaxError('Unexpected token < in JSON'); },
  });
  await assert.rejects(() => animeCari('naruto', { fetchImpl: jsonRusak }),
    /Layanan anime sedang tidak bisa dihubungi/);
  await assert.rejects(() => boxOffice({ fetchImpl: jsonRusak }),
    /Layanan box office sedang tidak bisa dihubungi/);

  const putus = async () => { throw new Error('ECONNREFUSED'); };
  await assert.rejects(() => filmCari('suzume', { fetchImpl: putus }),
    /Layanan film sedang tidak bisa dihubungi/);
  await assert.rejects(() => jadwalTv('https://jadwal.example/x', { fetchImpl: putus }),
    /Layanan jadwal TV sedang tidak bisa dihubungi/);
  await assert.rejects(() => animeJadwal('rabu', { fetchImpl: putus }),
    /Layanan jadwal anime sedang tidak bisa dihubungi/);
});
