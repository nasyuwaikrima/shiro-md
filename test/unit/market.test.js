// Test fitur pasar & harga: semua panggilan jaringan memakai fetch tiruan
// (tanpa akses internet). Mencakup konversi kurs exact, parser chart Yahoo,
// fallback statis BI, watchlist in-memory, bank statis, URL builder, dan
// jalur error (status != 200, JSON rusak, kode/simbol/koin tidak valid).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  kursCari,
  kursKonvert,
  kriptoCari,
  kriptoWatchlist,
  sahamCari,
  sahamWatchlist,
  biRate,
  fearGreed,
  indeksGlobal,
  hargaPangan,
  hargaBangunan,
  hargaBekas,
  linkProduk,
} from '../../src/lib/market.js';

const KURS_USD = {
  result: 'success',
  base_code: 'USD',
  time_last_update_utc: 'Fri, 02 Jan 2026 00:00:01 +0000',
  rates: { USD: 1, IDR: 16250, EUR: 0.92, JPY: 157.3, SGD: 1.36, MYR: 4.55, AUD: 1.55, CNY: 7.3, KRW: 1470 },
};

const KRIPTO = {
  bitcoin: { usd: 96500, idr: 1570000000, usd_24h_change: 1.25, idr_24h_change: 1.31 },
  ethereum: { usd: 3400, idr: 55300000, usd_24h_change: -2.1, idr_24h_change: -2.05 },
};

/** Bentuk respons chart Yahoo Finance yang dipakai mock. */
const yahoo = (simbol, harga, sebelum, closes) => ({
  chart: {
    result: [{
      meta: {
        symbol: simbol,
        currency: simbol === '^N225' ? 'JPY' : simbol === '^GSPC' ? 'USD' : 'IDR',
        regularMarketPrice: harga,
        chartPreviousClose: sebelum,
      },
      indicators: { quote: [{ close: closes }] },
    }],
    error: null,
  },
});

/** Fetch tiruan: cocokkan substring URL → respons; tidak menyentuh jaringan. */
function mockFetch(routes) {
  const urls = [];
  const inits = [];
  const impl = async (url, init) => {
    urls.push(String(url));
    inits.push(init);
    const r = routes.find((x) => String(url).includes(x.match));
    if (!r) return { status: 404, json: async () => ({}), text: async () => '' };
    if (r.err) throw new Error('koneksi gagal (tiruan)');
    if (r.rusak) {
      return {
        status: 200,
        json: async () => { throw new Error('Unexpected token (tiruan)'); },
        text: async () => 'bukan json',
      };
    }
    return {
      status: r.status ?? 200,
      json: async () => r.json,
      text: async () => JSON.stringify(r.json ?? {}),
    };
  };
  return { impl, urls, inits };
}

test('kursCari: kurs dasar USD, daftar populer, URL & signal', async () => {
  const m = mockFetch([{ match: 'open.er-api.com', json: KURS_USD }]);
  const h = await kursCari(undefined, { fetchImpl: m.impl });
  assert.equal(h.dasar, 'USD');
  assert.equal(h.utama.find((x) => x.kode === 'IDR').nilai, 16250);
  assert.equal(m.urls[0], 'https://open.er-api.com/v6/latest/USD');
  assert.ok(m.inits[0].signal instanceof AbortSignal);
  assert.match(h.teks, /16\.250/);
  assert.match(h.teks, /bukan saran investasi/i);
});

test('kursCari: satu kode (huruf kecil dinormalkan) + nilai invers', async () => {
  const h = await kursCari('idr', { fetchImpl: mockFetch([{ match: 'open.er-api.com', json: KURS_USD }]).impl });
  assert.equal(h.kode, 'IDR');
  assert.equal(h.nilai, 16250);
  assert.match(h.teks, /1 USD = Rp 16\.250/);
  assert.match(h.teks, /1 IDR = .* USD/);
});

test('kursKonvert: hasil exact 100 USD → 1.625.000 IDR', async () => {
  const m = mockFetch([{ match: 'latest/USD', json: KURS_USD }]);
  const h = await kursKonvert(100, 'USD', 'idr', { fetchImpl: m.impl });
  assert.equal(h.hasil, 1625000);
  assert.equal(h.kurs, 16250);
  assert.equal(m.urls[0], 'https://open.er-api.com/v6/latest/USD');
  assert.match(h.teks, /100 USD = Rp 1\.625\.000/);
});

test('kursKonvert: EUR → IDR lewat endpoint base EUR', async () => {
  const m = mockFetch([{ match: 'latest/EUR', json: { base_code: 'EUR', time_last_update_utc: 'x', rates: { IDR: 17600 } } }]);
  const h = await kursKonvert('50', 'eur', 'IDR', { fetchImpl: m.impl });
  assert.equal(h.hasil, 880000);
  assert.equal(m.urls[0], 'https://open.er-api.com/v6/latest/EUR');
});

test('kurs: kode tidak 3 huruf ditolak tanpa menyentuh jaringan', async () => {
  await assert.rejects(() => kursKonvert(1, 'USDD', 'IDR', { fetchImpl: mockFetch([]).impl }), /3 huruf/);
  await assert.rejects(() => kursKonvert(1, 'USD', 'US', { fetchImpl: mockFetch([]).impl }), /3 huruf/);
  await assert.rejects(() => kursCari('USDD', { fetchImpl: mockFetch([]).impl }), /3 huruf/);
});

test('kurs: kode target tidak ada di daftar rates', async () => {
  await assert.rejects(
    () => kursKonvert(1, 'USD', 'XYZ', { fetchImpl: mockFetch([{ match: 'latest/USD', json: KURS_USD }]).impl }),
    /XYZ tidak ditemukan/,
  );
});

test('kurs: status 500 → error seragam layanan kurs', async () => {
  await assert.rejects(
    () => kursCari('IDR', { fetchImpl: mockFetch([{ match: 'open.er-api.com', status: 500, json: {} }]).impl }),
    /Layanan kurs sedang tidak bisa dihubungi, coba lagi nanti\./,
  );
});

test('kurs: fetch gagal & JSON rusak → error seragam', async () => {
  await assert.rejects(
    () => kursCari('IDR', { fetchImpl: mockFetch([{ match: 'open.er-api.com', err: true }]).impl }),
    /Layanan kurs sedang tidak bisa dihubungi/,
  );
  await assert.rejects(
    () => kursCari('IDR', { fetchImpl: mockFetch([{ match: 'open.er-api.com', rusak: true }]).impl }),
    /Layanan kurs sedang tidak bisa dihubungi/,
  );
});

test('kriptoCari: default bitcoin+ethereum, harga, perubahan, arah', async () => {
  const m = mockFetch([{ match: 'api.coingecko.com', json: KRIPTO }]);
  const h = await kriptoCari(undefined, { fetchImpl: m.impl });
  assert.equal(h.koin.length, 2);
  const [btc, eth] = h.koin;
  assert.equal(btc.usd, 96500);
  assert.equal(btc.idr, 1570000000);
  assert.equal(btc.ubah24, 1.25);
  assert.equal(btc.arah, 'naik');
  assert.equal(eth.arah, 'turun');
  assert.equal(
    m.urls[0],
    'https://api.coingecko.com/api/v3/simple/price?ids=bitcoin,ethereum&vs_currencies=usd,idr&include_24hr_change=true',
  );
  assert.match(h.teks, /1\.570\.000\.000/);
  assert.match(h.teks, /bukan saran investasi/i);
});

test('kriptoCari: alias btc dipetakan ke id bitcoin', async () => {
  const m = mockFetch([{ match: 'api.coingecko.com', json: { bitcoin: KRIPTO.bitcoin } }]);
  const h = await kriptoCari('btc', { fetchImpl: m.impl });
  assert.ok(m.urls[0].includes('ids=bitcoin&'));
  assert.equal(h.koin[0].id, 'bitcoin');
});

test('kriptoCari: koin tidak dikenal → data kosong', async () => {
  await assert.rejects(
    () => kriptoCari('koinngawur', { fetchImpl: mockFetch([{ match: 'api.coingecko.com', json: {} }]).impl }),
    /tidak ditemukan/,
  );
});

test('kriptoWatchlist: tambah, lihat, user kosong', async () => {
  const A = '628111@s.whatsapp.net';
  const m = mockFetch([{ match: 'api.coingecko.com', json: KRIPTO }]);
  const t1 = await kriptoWatchlist(A, 'btc', { fetchImpl: m.impl });
  assert.deepEqual(t1.daftar, ['bitcoin']);
  assert.equal(t1.koin.length, 1);
  const t2 = await kriptoWatchlist(A, undefined, { fetchImpl: m.impl });
  assert.deepEqual(t2.daftar, ['bitcoin']);
  assert.match(t2.teks, /Watchlist Kripto/);
  await assert.rejects(
    () => kriptoWatchlist('628999@s.whatsapp.net', undefined, { fetchImpl: m.impl }),
    /Watchlist kripto masih kosong/,
  );
  const m2 = mockFetch([{ match: 'api.coingecko.com', json: { bitcoin: KRIPTO.bitcoin, solana: { usd: 180, idr: 2930000, usd_24h_change: 0.4, idr_24h_change: 0.4 } } }]);
  const t3 = await kriptoWatchlist(A, 'sol', { fetchImpl: m2.impl });
  assert.deepEqual(t3.daftar, ['bitcoin', 'solana']);
  assert.equal(t3.koin.length, 2);
});

test('sahamCari: parse chart Yahoo (meta + close, null difilter)', async () => {
  const m = mockFetch([{ match: 'query1.finance.yahoo.com', json: yahoo('BBCA.JK', 9850, 9880, [9820, null, 9750, 9900, 9850]) }]);
  const h = await sahamCari('bbca.jk', { fetchImpl: m.impl });
  assert.equal(h.simbol, 'BBCA.JK');
  assert.equal(h.harga, 9850);
  assert.equal(h.ubah, -30);
  assert.ok(Math.abs(h.ubahPersen - ((-30 / 9880) * 100)) < 1e-9);
  assert.equal(h.terendah5, 9750);
  assert.equal(h.tertinggi5, 9900);
  assert.equal(m.urls[0], 'https://query1.finance.yahoo.com/v8/finance/chart/BBCA.JK?interval=1d&range=5d');
  assert.match(h.teks, /tak resmi/i);
  assert.match(h.teks, /bukan saran investasi/i);
});

test('sahamCari: simbol default & Yahoo diblok (429)', async () => {
  const m = mockFetch([{ match: 'query1.finance.yahoo.com', json: yahoo('BBCA.JK', 9850, 9880, [9850]) }]);
  const h = await sahamCari(undefined, { fetchImpl: m.impl });
  assert.equal(h.simbol, 'BBCA.JK');
  await assert.rejects(
    () => sahamCari('TLKM.JK', { fetchImpl: mockFetch([{ match: 'query1.finance.yahoo.com', status: 429, json: {} }]).impl }),
    /Layanan saham sedang tidak bisa dihubungi/,
  );
  await assert.rejects(() => sahamCari('BBCA JK!', { fetchImpl: mockFetch([]).impl }), /Simbol saham/);
});

test('sahamWatchlist: tambah dua simbol lalu lihat harga', async () => {
  const C = '628222@s.whatsapp.net';
  const m = mockFetch([
    { match: 'chart/TLKM.JK', json: yahoo('TLKM.JK', 3540, 3510, [3500, 3540, 3560]) },
    { match: 'chart/BBCA.JK', json: yahoo('BBCA.JK', 9850, 9880, [9800, 9900]) },
  ]);
  const t1 = await sahamWatchlist(C, 'tlkm.jk', { fetchImpl: m.impl });
  assert.deepEqual(t1.daftar, ['TLKM.JK']);
  assert.equal(t1.entri[0].harga, 3540);
  const t2 = await sahamWatchlist(C, 'BBCA.JK', { fetchImpl: m.impl });
  assert.deepEqual(t2.daftar, ['TLKM.JK', 'BBCA.JK']);
  assert.equal(t2.entri.length, 2);
  assert.match(t2.teks, /Watchlist Saham/);
  await assert.rejects(
    () => sahamWatchlist('628888@s.whatsapp.net', undefined, { fetchImpl: m.impl }),
    /Watchlist saham masih kosong/,
  );
});

test('biRate: fallback statis saat fetch gagal / JSON rusak', async () => {
  const h1 = await biRate({ fetchImpl: mockFetch([{ match: 'bi.go.id', err: true }]).impl });
  assert.equal(h1.live, false);
  assert.equal(h1.biRate, 4.75);
  assert.equal(h1.inflasiYoy, 1.67);
  assert.match(h1.teks, /bi\.go\.id/);
  assert.match(h1.teks, /Bukan saran/);
  const h2 = await biRate({ fetchImpl: mockFetch([{ match: 'bi.go.id', rusak: true }]).impl });
  assert.equal(h2.live, false);
  assert.equal(h2.biRateStatis, 4.75);
});

test('biRate: endpoint opsional custom menghasilkan nilai live', async () => {
  const m = mockFetch([{ match: 'contoh.id', json: { biRate: 5.25 } }]);
  const h = await biRate({ fetchImpl: m.impl, endpoint: 'https://contoh.id/birate' });
  assert.equal(h.live, true);
  assert.equal(h.biRate, 5.25);
  assert.equal(h.biRateLive, 5.25);
  assert.equal(h.biRateStatis, 4.75);
  assert.equal(m.urls[0], 'https://contoh.id/birate');
});

test('fearGreed: label band, tanggal, dan error layanan', async () => {
  const FNG = { name: 'Fear and Greed Index', data: [{ value: '24', value_classification: 'Extreme Fear', timestamp: '1767225600' }] };
  const h = await fearGreed({ fetchImpl: mockFetch([{ match: 'api.alternative.me', json: FNG }]).impl });
  assert.equal(h.nilai, 24);
  assert.equal(h.label, 'Takut Ekstrem');
  assert.equal(h.labelEn, 'Extreme Fear');
  assert.match(h.teks, /24\/100/);
  assert.match(h.teks, /bukan saran investasi/i);
  const h2 = await fearGreed({
    fetchImpl: mockFetch([{ match: 'api.alternative.me', json: { data: [{ value: '82', value_classification: 'Extreme Greed', timestamp: '1767225600' }] } }]).impl,
  });
  assert.equal(h2.label, 'Serakah Ekstrem');
  await assert.rejects(
    () => fearGreed({ fetchImpl: mockFetch([{ match: 'api.alternative.me', status: 503, json: {} }]).impl }),
    /Layanan fear & greed sedang tidak bisa dihubungi/,
  );
});

test('indeksGlobal: tiga pasar terisi dari chart Yahoo', async () => {
  const m = mockFetch([
    { match: '%5EJKSE', json: yahoo('^JKSE', 7452.3, 7486.1, [7400, 7500]) },
    { match: 'GSPC', json: yahoo('^GSPC', 5882.5, 5890.2, [5800, 5950]) },
    { match: 'N225', json: yahoo('^N225', 39850.5, 40120.4, [39500, 40500]) },
  ]);
  const h = await indeksGlobal({ fetchImpl: m.impl });
  assert.equal(h.pasar.length, 3);
  assert.equal(m.urls.length, 3);
  assert.equal(h.pasar[0].nama, 'IHSG');
  assert.equal(h.pasar[0].gagal, false);
  assert.ok(Math.abs(h.pasar[0].ubahPersen - ((7452.3 - 7486.1) / 7486.1) * 100) < 1e-9);
  assert.match(h.teks, /IHSG/);
  assert.match(h.teks, /S&P 500/);
  assert.match(h.teks, /Nikkei 225/);
  assert.match(h.teks, /tak resmi/i);
  assert.match(h.teks, /bukan saran investasi/i);
});

test('indeksGlobal: semua pasar gagal → error seragam', async () => {
  await assert.rejects(
    () => indeksGlobal({ fetchImpl: mockFetch([{ match: 'query1.finance.yahoo.com', err: true }]).impl }),
    /Layanan indeks pasar sedang tidak bisa dihubungi/,
  );
});

test('hargaPangan: bank 10 komoditas, pencarian, dan komoditas absen', () => {
  const semua = hargaPangan(undefined, {});
  assert.equal(semua.komoditas.length, 10);
  assert.match(semua.teks, /Bapanas/);
  assert.match(semua.teks, /bukan penawaran harga/i);
  const beras = hargaPangan('beras');
  assert.equal(beras.komoditas.length, 2);
  const cabai = hargaPangan('cabai');
  assert.equal(cabai.komoditas.length, 1);
  assert.equal(cabai.komoditas[0].harga, 55000);
  assert.equal(cabai.komoditas[0].rentang[1], 80000);
  assert.throws(() => hargaPangan('durian'), /tidak ada/);
});

test('hargaBangunan: bank >= 12 bahan, rentang, dan saran beli', () => {
  const semua = hargaBangunan();
  assert.ok(semua.bahan.length >= 12);
  const semen = hargaBangunan('semen');
  assert.equal(semen.bahan.length, 1);
  assert.deepEqual(semen.bahan[0].rentang, [55000, 68000]);
  assert.ok(semen.bahan[0].saran.length > 10);
  assert.match(semua.teks, /bervariasi/);
  assert.throws(() => hargaBangunan('marmer'), /tidak ada/);
});

test('hargaBekas: bank 10 unit, tips kondisi, dan pencarian', () => {
  const semua = hargaBekas();
  assert.equal(semua.unit.length, 10);
  assert.ok(semua.tips.length >= 5);
  const nmax = hargaBekas('nmax');
  assert.equal(nmax.unit.length, 1);
  assert.deepEqual(nmax.unit[0].rentang, [15000000, 32000000]);
  assert.match(semua.teks, /jual cepat/i);
  assert.throws(() => hargaBekas('ferari'), /tidak ada/);
});

test('linkProduk: URL pencarian exact untuk 4 marketplace', () => {
  assert.equal(linkProduk('shopee', 'sepatu bola anak').url, 'https://shopee.co.id/search?keyword=sepatu%20bola%20anak');
  assert.equal(linkProduk('tokopedia', 'sepatu bola anak').url, 'https://www.tokopedia.com/search?st=product&q=sepatu%20bola%20anak');
  assert.equal(linkProduk('lazada', 'helmet').url, 'https://www.lazada.co.id/catalog/?q=helmet');
  const b = linkProduk('blibli', 'helmet');
  assert.equal(b.url, 'https://www.blibli.com/cari/helmet');
  assert.ok(b.tips.length >= 5);
  assert.match(b.teks, /tanggal kembar/i);
  assert.throws(() => linkProduk('bukalapak', 'x'), /tidak dikenal/);
  assert.throws(() => linkProduk('shopee', '   '), /wajib diisi/);
});
