// Test unit fitur API islam & musik (src/lib/mediaapi.js).
// SEMUA fetch di-mock tanpa jaringan. Bentuk JSON mock mengikuti API asli —
// dokumentasi bentuk respons ada di komentar tiap blok data.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  sholatJadwal, imsakiyah, arahKiblat, quranCari, haditsAcak, kamusEn,
  lirikCari, radioCari, radioGenre, musicBrainzCari, resepCari,
} from '../../src/lib/mediaapi.js';

/**
 * Mock fetch tanpa jaringan.
 * @param {Record<string, { status?: number, json?: any, gagal?: Error, rusak?: boolean }>} rute
 *     kunci dicocokkan sebagai substring URL; kunci yang ditulis lebih dulu dicek dulu.
 *     gagal → fetch melempar Error; rusak → res.json() melempar SyntaxError.
 * @returns {{ fetchImpl: any, panggilan: Array<{ url: string, init: any }> }}
 */
function mockFetch(rute) {
  const panggilan = [];
  const fetchImpl = async (url, init) => {
    panggilan.push({ url: String(url), init });
    const kunci = Object.keys(rute).find((k) => String(url).includes(k));
    const r = kunci ? rute[kunci] : null;
    if (!r) return { status: 404, json: async () => ({}) };
    if (r.gagal) throw r.gagal;
    if (r.rusak) {
      return { status: 200, json: async () => { throw new SyntaxError('Unexpected end of JSON input'); } };
    }
    return { status: r.status ?? 200, json: async () => (r.json === undefined ? {} : r.json) };
  };
  return { fetchImpl, panggilan };
}

/** @param {number} nilai @param {number} target @param {number} toleransi */
function dekat(nilai, target, toleransi) {
  assert.ok(Math.abs(nilai - target) <= toleransi, `${nilai} harus dekat ${target} ±${toleransi}`);
}

// --- data mock (bentuk = respons API asli) ---

// api.myquran.com/v2/sholat/kota/semua → { status, data: [{ id, lokasi, daerah }] }
const KOTA_MYQURAN = {
  status: true,
  data: [
    { id: '0121', lokasi: 'KOTA JAKARTA SELATAN', daerah: 'DKI Jakarta' },
    { id: '0201', lokasi: 'KOTA BANDUNG', daerah: 'Jawa Barat' },
    { id: '1301', lokasi: 'KAB. KUDUS', daerah: 'Jawa Tengah' },
  ],
};

// api.myquran.com/v2/sholat/jadwal/{id}/{tanggal}
// → { status, data: { id, lokasi, daerah, jadwal: { tanggal, imsak, subuh, terbit,
//     dhuha, dzuhur, ashar, maghrib, isya, date } } }
const JADWAL_KUDUS = {
  status: true,
  data: {
    id: '1301', lokasi: 'KAB. KUDUS', daerah: 'Jawa Tengah',
    jadwal: {
      tanggal: 'Sabtu, 02/01/2027', imsak: '04:32', subuh: '04:42', terbit: '05:52',
      dhuha: '06:25', dzuhur: '11:48', ashar: '15:07', maghrib: '17:55', isya: '19:08',
      date: '2027-01-02',
    },
  },
};

// equran.id/api/v2/surat → { code, data: [{ nomor, nama, namaLatin, jumlahAyat, tempatTurun, arti }] }
const DAFTAR_SURAT = {
  code: 200,
  data: [
    { nomor: 1, nama: 'الفاتحة', namaLatin: 'Al-Fatihah', jumlahAyat: 7, tempatTurun: 'Mekah', arti: 'Pembukaan' },
    { nomor: 108, nama: 'الكوثر', namaLatin: 'Al-Kautsar', jumlahAyat: 3, tempatTurun: 'Mekah', arti: 'Nikmat yang Berlimpah' },
  ],
};

// equran.id/api/v2/surat/{no} → { code, data: { nomor, nama, namaLatin, jumlahAyat,
//   tempatTurun, arti, audioFull: { "01": url }, ayat: [{ nomorAyat, teksArab,
//   teksLatin, teksIndonesia, audio: { "01": url } }] } }
const SURAT_KAUTSAR = {
  code: 200,
  data: {
    nomor: 108, nama: 'الكوثر', namaLatin: 'Al-Kautsar', jumlahAyat: 3,
    tempatTurun: 'Mekah', arti: 'Nikmat yang Berlimpah',
    audioFull: { '01': 'https://equran.id/audio/001.mp3', '02': 'https://equran.id/audio/002.mp3' },
    ayat: [
      {
        nomorAyat: 1, teksArab: 'إِنَّآ أَعْطَيْنَٰكَ ٱلْكَوْثَرَ', teksLatin: 'inna a’ṭainākal-kauṡar',
        teksIndonesia: 'Sesungguhnya Kami telah memberimu nikmat yang berlimpah.',
        audio: { '01': 'https://equran.id/audio/108001.mp3' },
      },
      {
        nomorAyat: 2, teksArab: 'فَصَلِّ لِرَبِّكَ وَٱنْحَرْ', teksLatin: 'faṣalli lirabbika wanḥar',
        teksIndonesia: 'Maka laksanakanlah salat karena Tuhanmu, dan sembelihlah (kurban).',
        audio: { '01': 'https://equran.id/audio/108002.mp3' },
      },
      {
        nomorAyat: 3, teksArab: 'إِنَّ شَانِئَكَ هُوَ ٱلْأَبْتَرُ', teksLatin: 'inna syāni’aka huwal-abtar',
        teksIndonesia: 'Sungguh, orang yang membencimu, dialah yang terputus.',
        audio: { '01': 'https://equran.id/audio/108003.mp3' },
      },
    ],
  },
};

// equran.id/api/v2/tafsir/{no}/{ayat} → { code, data: { tafsir: [{ ayat, teks }] } }
const TAFSIR_KAUTSAR_2 = {
  code: 200,
  data: { tafsir: [{ ayat: 2, teks: 'Ayat ini menyuruh Nabi Muhammad bersyukur dan tetap salat meski dikucili.' }] },
};

// api.hadith.gading.dev/books/{kitab}?range=n-n
// → { code, data: { id, name, hadiths: [{ number, arab, id }] } }
function hadithGading(kitab, nama, nomor) {
  return {
    code: 200,
    data: {
      id: kitab, name: nama,
      hadiths: [{ number: nomor, arab: 'إِنَّمَا الأَعْمَالُ بِالنِّيَّاتِ', id: 'Sesungguhnya setiap amalan tergantung niatnya.' }],
    },
  };
}

// Struktur lama yang tetap didukung: data.contents = [{ number, arab, id }]
const HADITS_CONTENTS = {
  code: 200,
  data: { id: 'muslim', name: 'Shahih Muslim', contents: [{ number: 8, arab: 'بُنِيَ الإِسْلاَمُ', id: 'Islam dibangun di atas lima perkara.' }] },
};

// api.dictionaryapi.dev/api/v2/entries/en/{word} → array entri:
// [{ word, phonetic, phonetics: [{ text, audio }], meanings: [{ partOfSpeech,
//    definitions: [{ definition, example }] }] }]
const KAMUS_HELLO = [{
  word: 'hello', phonetic: 'həˈləʊ',
  phonetics: [{ text: 'həˈləʊ', audio: '//ssl.gstatic.com/dictionary/static/sounds/20200429/hello--_gb_1.mp3' }],
  meanings: [
    { partOfSpeech: 'exclamation', definitions: [{ definition: 'Used as a greeting or to begin a phone call.', example: 'hello all, our new computer is up and running!' }] },
    { partOfSpeech: 'noun', definitions: [{ definition: 'An utterance of “hello”.', example: 'she was getting polite smiles and hellos' }] },
  ],
}];

// lrclib.net/api/get (dan elemen array /api/search) →
// { id, trackName, artistName, albumName, duration, instrumental, plainLyrics, syncedLyrics }
const LIRIK_BENTO = {
  id: 1234, trackName: 'Bento', artistName: 'Iwan Fals', albumName: 'Bento (1989)',
  duration: 233, instrumental: false, plainLyrics: 'Bento cacing tanah\ntemanmu semua kembali\nmenyapa dirimu', syncedLyrics: null,
};

// de1.api.radio-browser.info/json/stations/search → array stasiun:
// [{ stationuuid, name, url, url_resolved, bitrate, codec, country, countrycode,
//    tags, votes, lastcheckok }]
const STASIUN_RADIO = [
  {
    stationuuid: 'u1', name: 'Radio Jazz Jakarta', url: 'http://stream.lama/jjk',
    url_resolved: 'https://stream.baru/jjk', bitrate: 128, codec: 'AAC', country: 'Indonesia',
    countrycode: 'ID', tags: 'jazz,indonesia', votes: 340, lastcheckok: 1,
  },
  {
    stationuuid: 'u2', name: 'London News', url: 'https://stream/lnd',
    url_resolved: 'https://stream/lnd', bitrate: 96, codec: 'MP3', country: 'United Kingdom',
    countrycode: 'GB', tags: 'news', votes: 120, lastcheckok: 1,
  },
  {
    stationuuid: 'u3', name: 'Mati Total', url: 'https://x', url_resolved: 'https://x',
    bitrate: 64, codec: 'MP3', country: 'Nowhere', countrycode: '', tags: '', votes: 5, lastcheckok: 0,
  },
];

// musicbrainz.org/ws/2/artist/?query=...&fmt=json →
// { count, artists: [{ id, name, score, type, country, "life-span": { begin, end },
//    aliases: [{ name }] }] }
const MB_ARTIS = {
  count: 87,
  artists: [
    {
      id: 'a-1', name: 'Iwan Fals', score: 100, type: 'Person', country: 'ID',
      'life-span': { begin: '1961', end: null, ended: false },
      aliases: [{ name: 'Virgiawan Listanto' }, { name: 'Bang Haji' }],
    },
    {
      id: 'a-2', name: 'Iwan Fals Project', score: 74, type: 'Group', country: 'ID',
      'life-span': { begin: '1980', end: '1995', ended: true }, aliases: [],
    },
  ],
};

// themealdb.com filter.php?i= → { meals: [{ idMeal, strMeal, strMealThumb }] }
const MEAL_FILTER = {
  meals: [
    { idMeal: '52814', strMeal: 'Chicken Biryani', strMealThumb: 'https://www.themealdb.com/images/media/meals/xrrtss1511556269.jpg' },
    { idMeal: '52792', strMeal: 'Chicken Handi', strMealThumb: 'https://www.themealdb.com/images/media/meals/handi.jpg' },
  ],
};

// themealdb.com lookup.php?i= → { meals: [{ idMeal, strMeal, strCategory, strArea,
//   strInstructions, strYoutube, strMealThumb, strIngredient1..20, strMeasure1..20 }] }
function mealDetail() {
  const m = {
    idMeal: '52814', strMeal: 'Chicken Biryani', strCategory: 'Chicken', strArea: 'Indian',
    strInstructions: 'Rinse the rice. Marinate the chicken with yogurt and spices for 1 hour. Layer rice and chicken, then steam until cooked.',
    strYoutube: 'https://www.youtube.com/watch?v=CONTOH', strMealThumb: 'https://www.themealdb.com/images/media/meals/biryani.jpg',
  };
  const bahan = [['chicken', '500 g'], ['rice', '300 g'], ['yogurt', '200 g'], ['onion', '2 large'], ['', '']];
  bahan.forEach(([nama, ukuran], i) => {
    m[`strIngredient${i + 1}`] = nama;
    m[`strMeasure${i + 1}`] = ukuran;
  });
  return { meals: [m] };
}

// --- #2 sholatJadwal + arahKiblat ---

test('sholatJadwal: kota nama → id via daftar kota, jadwal & teks terisi', async () => {
  const { fetchImpl, panggilan } = mockFetch({
    '/sholat/jadwal/1301/2027-01-02': { json: JADWAL_KUDUS },
    '/sholat/kota/semua': { json: KOTA_MYQURAN },
  });
  const hasil = await sholatJadwal('kudus', '2027-01-02', { fetchImpl });
  assert.equal(hasil.id, '1301');
  assert.equal(hasil.kota, 'KAB. KUDUS');
  assert.equal(hasil.daerah, 'Jawa Tengah');
  assert.equal(hasil.jadwal.subuh, '04.42');
  assert.equal(hasil.jadwal.maghrib, '17.55');
  assert.equal(hasil.kiblat, null);
  assert.match(hasil.teks, /🕌 \*Jadwal Sholat — KAB\. KUDUS, Jawa Tengah\*/);
  assert.match(hasil.teks, /◉ Imsak : 04\.32/);
  assert.match(hasil.teks, /◉ Isya : 19\.08/);
  assert.match(hasil.teks, /Kemenag RI/);
  assert.equal(panggilan[0].url, 'https://api.myquran.com/v2/sholat/kota/semua');
  assert.equal(panggilan[1].url, 'https://api.myquran.com/v2/sholat/jadwal/1301/2027-01-02');
  assert.ok(panggilan[1].init.signal instanceof AbortSignal);
});

test('sholatJadwal: kode kota langsung, tanggal kosong → hari ini WIB', async () => {
  const { fetchImpl, panggilan } = mockFetch({ '/sholat/jadwal/1301': { json: JADWAL_KUDUS } });
  const hasil = await sholatJadwal('1301', null, { fetchImpl });
  assert.match(panggilan[0].url, /\/sholat\/jadwal\/1301\/\d{4}-\d{2}-\d{2}$/);
  assert.match(hasil.tanggal, /^\d{4}-\d{2}-\d{2}$/);
  assert.equal(panggilan.length, 1);
});

test('sholatJadwal: kiblat dihitung dari lat/lon opts (Jakarta ±5° dari 295°)', async () => {
  const { fetchImpl } = mockFetch({
    '/sholat/jadwal/1301/2027-01-02': { json: JADWAL_KUDUS },
    '/sholat/kota/semua': { json: KOTA_MYQURAN },
  });
  const hasil = await sholatJadwal('kudus', '2027-01-02', { fetchImpl, lat: -6.2, lon: 106.8 });
  assert.ok(hasil.kiblat);
  dekat(hasil.kiblat.derajat, 295, 5);
  assert.equal(hasil.kiblat.mataAngin, 'Barat Laut');
  assert.match(hasil.teks, /Arah kiblat : 29[45],?\d?° \(Barat Laut\)/);
  assert.match(hasil.teks, /utara sejati/);
});

test('arahKiblat: Mekah ≈ 0°, London ±119°, koordinat invalid ditolak', () => {
  const mekah = arahKiblat(21.4225, 39.8262);
  dekat(mekah.derajat, 0, 5);
  const london = arahKiblat(51.5074, -0.1278);
  dekat(london.derajat, 119, 5);
  assert.equal(london.mataAngin, 'Tenggara');
  assert.throws(() => arahKiblat(95, 0), /Latitude harus angka -90 sampai 90/);
  assert.throws(() => arahKiblat(0, 999), /Longitude harus angka -180 sampai 180/);
});

test('sholatJadwal: fetch gagal, status 500, dan JSON rusak → pesan layanan seragam', async () => {
  await assert.rejects(
    () => sholatJadwal('1301', '2027-01-02', { fetchImpl: mockFetch({ jadwal: { gagal: new Error('ECONNREFUSED') } }).fetchImpl }),
    /Layanan Jadwal Sholat sedang tidak bisa dihubungi, coba lagi nanti\./,
  );
  await assert.rejects(
    () => sholatJadwal('1301', '2027-01-02', { fetchImpl: mockFetch({ jadwal: { status: 500 } }).fetchImpl }),
    /Layanan Jadwal Sholat sedang tidak bisa dihubungi, coba lagi nanti\./,
  );
  await assert.rejects(
    () => sholatJadwal('1301', '2027-01-02', { fetchImpl: mockFetch({ jadwal: { rusak: true } }).fetchImpl }),
    /Layanan Jadwal Sholat sedang tidak bisa dihubungi, coba lagi nanti\./,
  );
});

test('sholatJadwal: kota tidak dikenal → error ramah daftar contoh', async () => {
  const { fetchImpl } = mockFetch({ '/sholat/kota/semua': { json: KOTA_MYQURAN } });
  await assert.rejects(
    () => sholatJadwal('ngawurbanget', '2027-01-02', { fetchImpl }),
    /Kota "ngawurbanget" tidak ditemukan/,
  );
});

// --- #121 imsakiyah ---

test('imsakiyah: enam jadwal imsakiyah + catatan Ramadan', async () => {
  const { fetchImpl } = mockFetch({
    '/sholat/jadwal/1301/2027-01-02': { json: JADWAL_KUDUS },
    '/sholat/kota/semua': { json: KOTA_MYQURAN },
  });
  const hasil = await imsakiyah('kudus', '2027-01-02', { fetchImpl });
  assert.deepEqual(hasil.jadwal, {
    imsak: '04.32', subuh: '04.42', dzuhur: '11.48', ashar: '15.07', maghrib: '17.55', isya: '19.08',
  });
  assert.match(hasil.teks, /🌙 \*Imsakiyah — KAB\. KUDUS/);
  assert.match(hasil.teks, /◉ Maghrib : 17\.55/);
  assert.match(hasil.teks, /Ramadan/);
});

test('imsakiyah: tanggal salah format → error', async () => {
  await assert.rejects(
    () => imsakiyah('kudus', '01-02-2027', { fetchImpl: mockFetch({}).fetchImpl }),
    /Tanggal harus format YYYY-MM-DD/,
  );
});

// --- #3 quranCari ---

test('quranCari: nama surat → nomor, 3 ayat pertama + murottal audioFull', async () => {
  const { fetchImpl, panggilan } = mockFetch({
    '/api/v2/surat/108': { json: SURAT_KAUTSAR },
    '/api/v2/surat': { json: DAFTAR_SURAT },
  });
  const hasil = await quranCari('kautsar', null, { fetchImpl });
  assert.equal(hasil.nomor, 108);
  assert.equal(hasil.mode, 'surat');
  assert.equal(hasil.jumlahAyat, 3);
  assert.equal(hasil.ayat.length, 3);
  assert.equal(hasil.ayat[0].nomor, 1);
  assert.match(hasil.ayat[0].arab, /أَعْطَيْنَٰكَ/);
  assert.equal(hasil.tafsir, null);
  assert.equal(hasil.audio, 'https://equran.id/audio/001.mp3');
  assert.match(hasil.teks, /📖 \*QS Al-Kautsar \(108\) — Nikmat yang Berlimpah\*/);
  assert.match(hasil.teks, /◉ Murottal : https:\/\/equran\.id\/audio\/001\.mp3/);
  assert.match(hasil.teks, /3 ayat pertama/);
  assert.equal(panggilan[0].url, 'https://equran.id/api/v2/surat');
  assert.equal(panggilan[1].url, 'https://equran.id/api/v2/surat/108');
  assert.ok(panggilan[0].init.signal instanceof AbortSignal);
});

test('quranCari: satu ayat → tafsir endpoint terpakai + audio ayat', async () => {
  const { fetchImpl, panggilan } = mockFetch({
    '/api/v2/tafsir/108/2': { json: TAFSIR_KAUTSAR_2 },
    '/api/v2/surat/108': { json: SURAT_KAUTSAR },
  });
  const hasil = await quranCari(108, 2, { fetchImpl });
  assert.equal(hasil.mode, 'ayat');
  assert.equal(hasil.ayat.length, 1);
  assert.equal(hasil.ayat[0].nomor, 2);
  assert.ok(hasil.tafsir);
  assert.match(hasil.tafsir, /bersyukur/);
  assert.equal(hasil.audio, 'https://equran.id/audio/108002.mp3');
  assert.ok(panggilan.some((p) => p.url === 'https://equran.id/api/v2/tafsir/108/2'));
  assert.match(hasil.teks, /Tafsir \(ringkas\)/);
});

test('quranCari: ayat di luar jumlah ayat → error rentang', async () => {
  const { fetchImpl } = mockFetch({ '/api/v2/surat/108': { json: SURAT_KAUTSAR } });
  await assert.rejects(
    () => quranCari(108, 9, { fetchImpl }),
    /Ayat harus bilangan 1-3 untuk surat Al-Kautsar/,
  );
  await assert.rejects(() => quranCari(108, 'abc', { fetchImpl }), /Ayat harus bilangan 1-3/);
});

test('quranCari: nomor surat invalid & nama tak dikenal → error', async () => {
  await assert.rejects(() => quranCari(200, null, { fetchImpl: mockFetch({}).fetchImpl }), /Nomor surat harus 1-114/);
  const { fetchImpl } = mockFetch({ '/api/v2/surat': { json: DAFTAR_SURAT } });
  await assert.rejects(() => quranCari('suratngawur', null, { fetchImpl }), /Surat "suratngawur" tidak dikenal/);
});

// --- #125 haditsAcak ---

test('haditsAcak: acak dari 6 kitab → arab + terjemahan data.hadiths', async () => {
  const { fetchImpl, panggilan } = mockFetch({ '/books/': { json: hadithGading('bukhari', 'Shahih Bukhari', 1234) } });
  const hasil = await haditsAcak(null, { fetchImpl });
  assert.ok(['bukhari', 'muslim', 'abudawud', 'tirmidzi', 'nasai', 'ibumajah'].includes(hasil.kitab));
  assert.ok(hasil.kitabNama.length > 0);
  assert.equal(hasil.nomor, 1234);
  assert.match(hasil.arab, /الأَعْمَالُ/);
  assert.match(hasil.terjemahan, /niat/);
  assert.match(hasil.teks, /📜 \*Hadits Pilihan — /);
  assert.match(hasil.teks, /Terjemah: "Sesungguhnya setiap amalan/);
  const rangeAcak = panggilan[0].url.match(/range=(\d+)-(\d+)/);
  assert.ok(rangeAcak && rangeAcak[1] === rangeAcak[2] && Number(rangeAcak[1]) >= 1 && Number(rangeAcak[1]) <= 7563);
  assert.ok(panggilan[0].init.signal instanceof AbortSignal);
});

test('haditsAcak: kitab ditentukan + struktur lama data.contents tetap terbaca', async () => {
  const { fetchImpl, panggilan } = mockFetch({ '/books/muslim': { json: HADITS_CONTENTS } });
  const hasil = await haditsAcak('shahih muslim', { fetchImpl });
  assert.equal(hasil.kitab, 'muslim');
  assert.equal(hasil.kitabNama, 'Shahih Muslim');
  assert.equal(hasil.nomor, 8);
  assert.match(hasil.arab, /الإِسْلاَمُ/);
  const rangeMuslim = panggilan[0].url.match(/range=(\d+)-(\d+)/);
  assert.ok(rangeMuslim && Number(rangeMuslim[1]) >= 1 && Number(rangeMuslim[1]) <= 4930);
});

test('haditsAcak: kitab tidak dikenal → error daftar pilihan', async () => {
  await assert.rejects(
    () => haditsAcak('kitabngawur', { fetchImpl: mockFetch({}).fetchImpl }),
    /Pilihan: bukhari, muslim, abudawud, tirmidzi, nasai, ibumajah/,
  );
});

test('haditsAcak: isi kosong → 3x percobaan lalu error', async () => {
  const { fetchImpl, panggilan } = mockFetch({ '/books/': { json: { code: 200, data: { hadiths: [{ number: 5, arab: '', id: '' }] } } } });
  await assert.rejects(
    () => haditsAcak(null, { fetchImpl }),
    /Hadits acak tidak tersedia/,
  );
  assert.equal(panggilan.length, 3);
});

// --- #97 kamusEn ---

test('kamusEn: arti, jenis kata Indonesia, fonetik & audio dinormalisasi', async () => {
  const { fetchImpl, panggilan } = mockFetch({ '/entries/en/hello': { json: KAMUS_HELLO } });
  const hasil = await kamusEn('hello', { fetchImpl });
  assert.equal(hasil.kata, 'hello');
  assert.equal(hasil.fonetik, 'həˈləʊ');
  assert.equal(hasil.audio, 'https://ssl.gstatic.com/dictionary/static/sounds/20200429/hello--_gb_1.mp3');
  assert.equal(hasil.arti.length, 2);
  assert.equal(hasil.arti[0].jenis, 'kata seru');
  assert.equal(hasil.arti[1].jenis, 'kata benda');
  assert.match(hasil.arti[0].definisi, /greeting/);
  assert.match(hasil.arti[0].contoh ?? '', /hello all/);
  assert.match(hasil.teks, /📚 \*Kamus EN — "hello"\* \/həˈləʊ\//);
  assert.match(hasil.teks, /Indonesia→Inggris belum didukung/);
  assert.match(panggilan[0].url, /\/entries\/en\/hello$/);
});

test('kamusEn: kata tanpa arti (array kosong) → error ramah', async () => {
  const { fetchImpl } = mockFetch({ '/entries/en/xyz': { json: [] } });
  await assert.rejects(() => kamusEn('xyz', { fetchImpl }), /Arti kata "xyz" tidak ditemukan/);
});

// --- #14 lirikCari ---

test('lirikCari: judul+artis via /api/get, lirik & album tampil', async () => {
  const { fetchImpl, panggilan } = mockFetch({ '/api/get': { json: LIRIK_BENTO } });
  const hasil = await lirikCari('bento', 'iwan fals', { fetchImpl });
  assert.match(panggilan[0].url, /\/api\/get\?artist_name=iwan%20fals&track_name=bento/);
  assert.equal(hasil.judul, 'Bento');
  assert.equal(hasil.artis, 'Iwan Fals');
  assert.equal(hasil.album, 'Bento (1989)');
  assert.equal(hasil.durasiDetik, 233);
  assert.equal(hasil.totalBaris, 3);
  assert.match(hasil.teks, /🎵 \*Lirik — "Bento" — Iwan Fals\*/);
  assert.match(hasil.teks, /3:53/);
  assert.match(hasil.teks, /platform resmi/);
  assert.ok(panggilan[0].init.signal instanceof AbortSignal);
});

test('lirikCari: tanpa artis → /api/search ambil hasil teratas', async () => {
  const { fetchImpl, panggilan } = mockFetch({ '/api/search': { json: [LIRIK_BENTO] } });
  const hasil = await lirikCari('bento', null, { fetchImpl });
  assert.match(panggilan[0].url, /\/api\/search\?track_name=bento/);
  assert.equal(hasil.judul, 'Bento');
  assert.equal(hasil.baris.length, 3);
});

test('lirikCari: lirik 25 baris dibatasi 20 baris + sisa diberi tanda', async () => {
  const panjang = { ...LIRIK_BENTO, plainLyrics: Array.from({ length: 25 }, (_, i) => `baris ${i + 1}`).join('\n') };
  const { fetchImpl } = mockFetch({ '/api/get': { json: panjang } });
  const hasil = await lirikCari('bento', 'iwan fals', { fetchImpl });
  assert.equal(hasil.totalBaris, 25);
  assert.equal(hasil.baris.length, 20);
  assert.equal(hasil.baris[19], 'baris 20');
  assert.match(hasil.teks, /baris 20\n\(\+5 baris lainnya/);
});

test('lirikCari: instrumental/tanpa lirik → error', async () => {
  const { fetchImpl } = mockFetch({ '/api/get': { json: { ...LIRIK_BENTO, instrumental: true, plainLyrics: '' } } });
  await assert.rejects(() => lirikCari('bento', 'iwan fals', { fetchImpl }), /instrumental atau tanpa lirik teks/);
});

// --- #150 radioCari & #151 radioGenre ---

test('radioCari: stasiun mati difilter, url_resolved dipakai, teks bernomor', async () => {
  const { fetchImpl, panggilan } = mockFetch({ '/stations/search': { json: STASIUN_RADIO } });
  const hasil = await radioCari('jazz', { fetchImpl });
  assert.match(panggilan[0].url, /\/stations\/search\?name=jazz&limit=10/);
  assert.equal(hasil.jumlah, 2);
  assert.equal(hasil.hasil[0].url, 'https://stream.baru/jjk');
  assert.ok(hasil.hasil[0].negara.length > 0);
  assert.match(hasil.teks, /1\. Radio Jazz Jakarta — .+ · 128 kbps \(AAC\)/);
  assert.match(hasil.teks, /2\. London News/);
  assert.match(hasil.teks, /https:\/\/stream\.baru\/jjk/);
  assert.match(hasil.teks, /tidak memutar audio|menampilkan URL stream/);
});

test('radioGenre: tagList terpakai & header teks menyebut genre', async () => {
  const { fetchImpl, panggilan } = mockFetch({ '/stations/search': { json: STASIUN_RADIO } });
  const hasil = await radioGenre('jazz', { fetchImpl });
  assert.match(panggilan[0].url, /tagList=jazz/);
  assert.equal(hasil.genre, 'jazz');
  assert.equal(hasil.jumlah, 2);
  assert.match(hasil.teks, /🎷 \*Radio Genre "jazz"\*/);
});

test('radioCari/radioGenre: tanpa hasil → error ramah', async () => {
  const { fetchImpl } = mockFetch({ '/stations/search': { json: [] } });
  await assert.rejects(() => radioCari('zxc', { fetchImpl }), /Tidak ada radio yang cocok dengan "zxc"/);
  await assert.rejects(() => radioGenre('zxc', { fetchImpl }), /Tidak ada radio dengan tag\/genre "zxc"/);
});

// --- #152 musicBrainzCari ---

test('musicBrainzCari: User-Agent terkirim, tipe/negara/aktif/alias terbaca', async () => {
  const { fetchImpl, panggilan } = mockFetch({ '/ws/2/artist': { json: MB_ARTIS } });
  const hasil = await musicBrainzCari('iwan fals', { fetchImpl });
  assert.match(panggilan[0].url, /\/ws\/2\/artist\/\?query=iwan%20fals&fmt=json/);
  assert.match(String(panggilan[0].init.headers['user-agent']), /shiro-md/);
  assert.equal(hasil.total, 87);
  assert.equal(hasil.jumlah, 2);
  assert.equal(hasil.hasil[0].nama, 'Iwan Fals');
  assert.equal(hasil.hasil[0].tipe, 'Penyanyi solo');
  assert.equal(hasil.hasil[0].aktif, '1961-sekarang');
  assert.deepEqual(hasil.hasil[0].alias, ['Virgiawan Listanto', 'Bang Haji']);
  assert.equal(hasil.hasil[1].aktif, '1980-1995');
  assert.equal(hasil.hasil[1].tipe, 'Grup/Band');
  assert.match(hasil.teks, /◉ 1\. Iwan Fals — .+/);
  assert.match(hasil.teks, /Penyanyi solo · aktif 1961-sekarang · alias: Virgiawan Listanto, Bang Haji/);
});

test('musicBrainzCari: artis tidak ditemukan → error', async () => {
  const { fetchImpl } = mockFetch({ '/ws/2/artist': { json: { count: 0, artists: [] } } });
  await assert.rejects(() => musicBrainzCari('zxcv', { fetchImpl }), /Artis "zxcv" tidak ditemukan di MusicBrainz/);
});

// --- #15 resepCari ---

test('resepCari: bahan Indonesia → filter+lookup, kalori dari bank gizi', async () => {
  const { fetchImpl, panggilan } = mockFetch({
    '/lookup.php': { json: mealDetail() },
    '/filter.php': { json: MEAL_FILTER },
  });
  const hasil = await resepCari('ayam, bawang', { fetchImpl });
  assert.deepEqual(hasil.bahan, ['ayam', 'bawang']);
  assert.equal(hasil.bahanCari, 'chicken');
  assert.match(panggilan[0].url, /\/filter\.php\?i=chicken/);
  assert.match(panggilan[1].url, /\/lookup\.php\?i=52814/);
  assert.equal(hasil.jumlah, 2);
  assert.equal(hasil.daftar[0].nama, 'Chicken Biryani');
  assert.ok(hasil.detail);
  assert.ok(hasil.kalori);
  assert.equal(hasil.detail.kategori, 'Chicken');
  assert.equal(hasil.detail.bahan.length, 4);
  assert.deepEqual(hasil.detail.bahan[0], { nama: 'chicken', ukuran: '500 g' });
  assert.equal(hasil.detail.bahan[3].ukuran, '2 large');
  // chicken 165×150/100=248 + rice 130×200/100=260 + onion 40×80/100=32 → 540 (dibulatkan 10)
  assert.equal(hasil.kalori.total, 540);
  assert.equal(hasil.kalori.rincian.length, 3);
  assert.equal(hasil.kalori.tidakDicocokkan, 1);
  assert.match(hasil.kalori.disclaimer, /estimasi kasar/);
  assert.match(hasil.teks, /🍽 \*Resep dengan "chicken"\* \(2 dari 2 resep\)/);
  assert.match(hasil.teks, /1\. Chicken Biryani/);
  assert.match(hasil.teks, /Estimasi kalori : ±540 kkal\/porsi/);
  assert.match(hasil.teks, /chicken ±248 kkal \(150 g × 165 kkal\/100 g\)/);
  assert.match(hasil.teks, /bukan analisis gizi resmi/);
});

test('resepCari: bahan tanpa resep → error ramah', async () => {
  const { fetchImpl } = mockFetch({ '/filter.php': { json: { meals: null } } });
  await assert.rejects(
    () => resepCari('kangkung', { fetchImpl }),
    /Tidak ada resep TheMealDB dengan bahan "kangkung"/,
  );
});

test('resepCari: bahan kosong & lebih dari 5 → error', async () => {
  await assert.rejects(() => resepCari('  ', { fetchImpl: mockFetch({}).fetchImpl }), /minimal satu bahan/);
  await assert.rejects(() => resepCari('a, b, c, d, e, f', { fetchImpl: mockFetch({}).fetchImpl }), /Maksimal 5 bahan/);
});

// --- pesan layanan seragam lintas fitur ---

test('status 500/fetch gagal/JSON rusak di fitur lain → pesan layanan masing-masing', async () => {
  await assert.rejects(
    () => quranCari(1, null, { fetchImpl: mockFetch({ '/api/v2/surat/1': { status: 500 } }).fetchImpl }),
    /Layanan Al-Qur'an sedang tidak bisa dihubungi, coba lagi nanti\./,
  );
  await assert.rejects(
    () => lirikCari('bento', 'iwan fals', { fetchImpl: mockFetch({ '/api/get': { gagal: new Error('dns') } }).fetchImpl }),
    /Layanan Lirik sedang tidak bisa dihubungi, coba lagi nanti\./,
  );
  await assert.rejects(
    () => radioCari('jazz', { fetchImpl: mockFetch({ '/stations/search': { rusak: true } }).fetchImpl }),
    /Layanan Radio sedang tidak bisa dihubungi, coba lagi nanti\./,
  );
  await assert.rejects(
    () => resepCari('sapi', { fetchImpl: mockFetch({ '/filter.php': { status: 503 } }).fetchImpl }),
    /Layanan Resep sedang tidak bisa dihubungi, coba lagi nanti\./,
  );
  await assert.rejects(
    () => musicBrainzCari('coldplay', { fetchImpl: mockFetch({ '/ws/2/artist': { status: 403 } }).fetchImpl }),
    /Layanan MusicBrainz sedang tidak bisa dihubungi, coba lagi nanti\./,
  );
  await assert.rejects(
    () => kamusEn('hello', { fetchImpl: mockFetch({ '/entries/en/hello': { rusak: true } }).fetchImpl }),
    /Layanan Kamus sedang tidak bisa dihubungi, coba lagi nanti\./,
  );
  await assert.rejects(
    () => haditsAcak(null, { fetchImpl: mockFetch({ '/books/': { status: 500 } }).fetchImpl }),
    /Layanan Hadits sedang tidak bisa dihubungi, coba lagi nanti\./,
  );
});
