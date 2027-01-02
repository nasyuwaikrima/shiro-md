// Test command islam & musik API (mock fetch global, tanpa jaringan).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { importWithTestData } from '../helper.js';

const { utility } = await importWithTestData(['src/commands/utility.js']);
const handle = utility.handle;

function ctx(text, overrides = {}) {
  const sent = {
    reply: /** @type {string[]} */ ([]),
    premium: /** @type {string[]} */ ([]),
  };
  const trimmed = String(text).trim();
  const head = trimmed.match(/^(\S+)(?:\s+([\s\S]*))?$/);
  const rest = head?.[2] || '';
  const parts = rest ? rest.split(/\s+/).filter(Boolean) : [];
  const c = {
    m: { chat: '6281@s.whatsapp.net', sender: '6281@s.whatsapp.net', key: { id: 'x' } },
    sock: { sendMessage: async () => ({}) },
    text: rest,
    args: parts,
    command: (head?.[1] || '').toLowerCase(),
    isPremium: true,
    isOwner: false,
    reply: async (t) => sent.reply.push(t),
    alert: {
      card: async () => ({}),
      premiumAlert: async (t) => sent.premium.push(t),
    },
    ...overrides,
  };
  return { ctx: c, sent };
}

function pasangMock() {
  const fetchAsli = globalThis.fetch;
  const resJson = (obj) => ({ status: 200, ok: true, text: async () => JSON.stringify(obj), json: async () => obj });
  const resText = (body) => ({ status: 200, ok: true, text: async () => body, json: async () => JSON.parse(body) });
  globalThis.fetch = /** @type {any} */ (async (url) => {
    const u = String(url);
    if (u.includes('myquran') && u.includes('kota')) return resJson({ status: true, data: [{ id: '1301', lokasi: 'KUDUS', daerah: 'Jawa Tengah' }, { id: '1302', lokasi: 'JAKARTA', daerah: 'DKI Jakarta' }] });
    if (u.includes('myquran')) return resJson({ status: true, data: { id: '1301', lokasi: 'KUDUS', daerah: 'Jawa Tengah', jadwal: { tanggal: 'Sabtu, 02/01/2027', imsak: '04.32', subuh: '04.42', terbit: '05.52', dzuhur: '11.48', ashar: '15.07', maghrib: '17.55', isya: '19.08' } } });
    if (u.includes('equran.id/api/v2/tafsir')) return resJson({ code: 200, data: { tafsir: [{ ayat: 1, teks: 'Tafsir singkat ayat 1.' }] } });
    if (u.includes('equran.id/api/v2/surat/1')) return resJson({ code: 200, data: { nomor: 1, nama: 'الفاتحة', namaLatin: 'Al-Fatihah', jumlahAyat: 7, tempatTurun: 'Mekah', arti: 'Pembuka', audioFull: { '01': 'https://equran.id/audio/001.mp3' }, ayat: [{ nomorAyat: 1, teksArab: 'بِسْمِ اللَّهِ', teksLatin: 'bismillah', teksIndonesia: 'Dengan nama Allah', audio: { '01': 'https://equran.id/audio/1-1.mp3' } }] } });
    if (u.includes('equran.id/api/v2/surat')) return resJson({ code: 200, data: [{ nomor: 1, nama: 'الفاتحة', namaLatin: 'Al-Fatihah', jumlahAyat: 7, tempatTurun: 'Mekah', arti: 'Pembuka' }] });
    if (u.includes('equran.id/api/v2/surat')) return resJson({ code: 200, data: { nomor: 1, nama: 'الفاتحة', namaLatin: 'Al-Fatihah', jumlahAyat: 7, tempatTurun: 'Mekah', arti: 'Pembuka', audioFull: { '01': 'https://equran.id/audio/001.mp3' }, ayat: [{ nomorAyat: 1, teksArab: 'بِسْمِ اللَّهِ', teksLatin: 'bismillah', teksIndonesia: 'Dengan nama Allah', audio: { '01': 'https://equran.id/audio/1-1.mp3' } }] } });
    if (u.includes('hadith.gading.dev')) return resJson({ code: 200, data: { id: 'bukhari', name: 'Bukhari', hadiths: [{ number: 5, arab: 'إِنَّمَا الأَعْمَالُ بِالنِّيَّاتِ', id: 'Sesungguhnya amal itu tergantung niatnya.' }] } });
    if (u.includes('dictionaryapi.dev')) return resText(JSON.stringify([{ word: 'hello', phonetic: '/həˈləʊ/', phonetics: [{ text: '/həˈləʊ/' }], meanings: [{ partOfSpeech: 'noun', definitions: [{ definition: 'an expression of greeting', example: 'she said hello' }] }] }]));
    if (u.includes('lrclib.net/api/get')) return resJson({ trackName: 'Bento', artistName: 'Iwan Fals', albumName: 'Bento', duration: 240, plainLyrics: 'Rumahku laguku...'.repeat(30) });
    if (u.includes('lrclib.net/api/search')) return resText(JSON.stringify([{ trackName: 'Bento', artistName: 'Iwan Fals', albumName: 'Bento', duration: 240, plainLyrics: 'Rumahku laguku...' }]));
    if (u.includes('radio-browser')) return resText(JSON.stringify([{ stationuuid: 'a1', name: 'Radio Rodja', url_resolved: 'https://stream.roja.id', bitrate: 128, codec: 'MP3', country: 'Indonesia', tags: 'islam', votes: 10, lastcheckok: 1 }]));
    if (u.includes('musicbrainz')) return resJson({ count: 1, artists: [{ id: 'x', name: 'Iwan Fals', score: 100, type: 'Person', country: 'ID', 'life-span': { begin: '1961' }, aliases: [{ name: 'Virgiawan Listanto' }] }] });
    if (u.includes('themealdb.com/api/json/v1/1/filter.php')) return resJson({ meals: [{ idMeal: '1', strMeal: 'Ayam Bakar', strMealThumb: 'https://thumb/1.jpg' }] });
    if (u.includes('lookup.php')) return resJson({ meals: [{ idMeal: '1', strMeal: 'Ayam Bakar', strCategory: 'Chicken', strArea: 'Indonesian', strIngredient1: 'chicken', strMeasure1: '500 g', strInstructions: 'Bakar ayam.', strYoutube: '', strMealThumb: 'https://thumb/1.jpg' }] });
    return { status: 404, ok: false, text: async () => '', json: async () => ({}) };
  });
  return fetchAsli;
}

test('mediaapi: .sholat & .imsakiyah & .quran & .hadits', async () => {
  const fetchAsli = pasangMock();
  try {
    const sholat = ctx('sholat Kudus');
    await handle(sholat.ctx);
    assert.match(sholat.sent.reply[0], /Sholat|Subuh 04\.42|KUDUS/i);

    const imsak = ctx('imsakiyah Kudus');
    await handle(imsak.ctx);
    assert.match(imsak.sent.reply[0], /Imsak|04\.32/);

    const quran = ctx('quran 1 | 1');
    await handle(quran.ctx);
    assert.match(quran.sent.reply[0], /Al-Fatihah|Dengan nama Allah/i);

    const hadits = ctx('hadits bukhari');
    await handle(hadits.ctx);
    assert.match(hadits.sent.reply[0], /Bukhari|niat/i);
  } finally {
    globalThis.fetch = fetchAsli;
  }
});

test('mediaapi: .kamusen & .lirik & .radio & .radiogenre & .mbsearch & .resepapi', async () => {
  const fetchAsli = pasangMock();
  try {
    const kamus = ctx('kamusen hello');
    await handle(kamus.ctx);
    assert.match(kamus.sent.reply[0], /greeting|həˈləʊ|hello/i);

    const lirik = ctx('lirik Bento | Iwan Fals');
    await handle(lirik.ctx);
    assert.match(lirik.sent.reply[0], /Rumahku|Iwan Fals/i);

    const radio = ctx('radio rodja');
    await handle(radio.ctx);
    assert.match(radio.sent.reply[0], /Radio Rodja/);

    const genre = ctx('radiogenre dangdut');
    await handle(genre.ctx);
    assert.ok(genre.sent.reply[0].length > 10);

    const mb = ctx('mbsearch Iwan Fals');
    await handle(mb.ctx);
    assert.match(mb.sent.reply[0], /Iwan Fals/);

    const resep = ctx('resepapi ayam');
    await handle(resep.ctx);
    assert.match(resep.sent.reply[0], /Ayam Bakar|kalori/i);
  } finally {
    globalThis.fetch = fetchAsli;
  }
});

test('mediaapi: layanan mati → pesan Indonesia', async () => {
  const fetchAsli = globalThis.fetch;
  globalThis.fetch = /** @type {any} */ (async () => ({ status: 500, ok: false, text: async () => '', json: async () => ({}) }));
  try {
    const { ctx: c, sent } = ctx('sholat Kudus');
    await handle(c);
    assert.match(sent.reply[0], /❌|tidak bisa dihubungi/i);
  } finally {
    globalThis.fetch = fetchAsli;
  }
});
