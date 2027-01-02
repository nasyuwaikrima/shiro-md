// Fitur pasar & harga: kurs + konversi mata uang (ExchangeRate-API, tanpa
// key), harga kripto + watchlist (CoinGecko, tanpa key), saham + indeks
// global (chart endpoint Yahoo Finance — TAK RESMI, bisa berubah atau
// diblok), Fear & Greed Index (alternative.me, tanpa key), suku bunga
// BI-Rate + inflasi (percobaan endpoint opsional dengan fallback ke angka
// resmi terpublikasi), bank statis harga pangan, bahan bangunan, kendaraan
// bekas (2024-2025, berlabel tanggal data), dan pembangun tautan pencarian
// marketplace (tanpa jaringan — Shopee/Tokopedia memakai anti-bot sehingga
// scraping tidak diandalkan). Semua fungsi menerima opsi `{ fetchImpl }`
// agar testable tanpa jaringan. Semua angka finansial indikatif dan setiap
// output menyertakan penolakan "bukan saran investasi" atau setara.

const WAKTU_HABIS_MS = 10_000;
const USER_AGENT = 'Mozilla/5.0 (compatible; shiro-bot/1.0)';

/** @typedef {(url: string, init?: any) => Promise<any>} FetchImpl */

/**
 * Minta JSON dari sebuah layanan. Kegagalan jaringan, status selain 200, dan
 * JSON rusak dilempar dengan pesan seragam agar command tinggal menampilkan
 * pesan itu ke pengguna.
 * @param {string} nama Nama layanan untuk pesan error.
 * @param {string} url URL lengkap yang diminta.
 * @param {{ fetchImpl?: FetchImpl }} [opts]
 * @returns {Promise<any>}
 * @throws {Error} Bila layanan tidak bisa dihubungi.
 */
async function ambilJson(nama, url, opts = {}) {
  /** @type {FetchImpl} */
  const fetchImpl = opts.fetchImpl ?? globalThis.fetch;
  /** @type {any} */
  let res;
  try {
    res = await fetchImpl(url, { signal: AbortSignal.timeout(WAKTU_HABIS_MS), headers: { accept: 'application/json', 'user-agent': USER_AGENT } });
  } catch {
    throw new Error(`Layanan ${nama} sedang tidak bisa dihubungi, coba lagi nanti.`);
  }
  if (!res || res.status !== 200) {
    throw new Error(`Layanan ${nama} sedang tidak bisa dihubungi, coba lagi nanti.`);
  }
  try {
    return await res.json();
  } catch {
    throw new Error(`Layanan ${nama} sedang tidak bisa dihubungi, coba lagi nanti.`);
  }
}

/** @param {unknown} teks @returns {string} bentuk alfanumerik kecil untuk mencocokkan bank statis */
function norm(teks) {
  return String(teks ?? '').toLowerCase().replace(/[^a-z0-9]+/g, '').trim();
}

/** @param {unknown} nilai @param {number} [maksDesimal] @returns {string} angka gaya id-ID */
function angkaId(nilai, maksDesimal = 2) {
  return Number(nilai).toLocaleString('id-ID', { maximumFractionDigits: maksDesimal });
}

/** @param {unknown} nilai @returns {string} rupiah tanpa desimal */
function rupiah(nilai) {
  return `Rp ${Number(nilai).toLocaleString('id-ID', { maximumFractionDigits: 0 })}`;
}

/** @param {number} persen @returns {string} selalu bertanda +/- kecuali nol */
function persenTanda(persen) {
  const p = Number(persen.toFixed(2));
  return `${p > 0 ? '+' : ''}${angkaId(p)}%`;
}

/** @param {number} perubahan @returns {'naik'|'turun'|'tetap'} */
function arah(perubahan) {
  return perubahan > 0 ? 'naik' : perubahan < 0 ? 'turun' : 'tetap';
}

/** @type {Record<string, string>} */
const SIMBOL_MATA_UANG = { IDR: 'Rp ', USD: '$', JPY: '¥', EUR: '€', SGD: 'S$', MYR: 'RM ' };

/** @param {unknown} kode @returns {string} prefiks mata uang untuk ditampilkan */
function simbolMataUang(kode) {
  const k = String(kode ?? '').toUpperCase();
  return SIMBOL_MATA_UANG[k] ?? `${k} `;
}

/** @param {string} s @returns {string} tiap kata diawali huruf besar */
function kapital(s) {
  return s.split(/[\s-]+/).map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
}

/** @param {any} rentang @param {string} [satuan] @returns {string} "Rp min-Rp max/satuan" */
function rentangTeks(rentang, satuan = '') {
  const [min, max] = Array.isArray(rentang) ? rentang : [0, 0];
  return `${rupiah(min)}-${rupiah(max)}${satuan ? `/${satuan}` : ''}`;
}

/** @param {unknown} userId @returns {string} */
function cekUserId(userId) {
  const id = String(userId ?? '').trim();
  if (!id) throw new Error('User ID wajib diisi.');
  return id;
}

// --- #4 kurs & konversi mata uang (ExchangeRate-API, tanpa key) ---

const URL_KURS_DASAR = 'https://open.er-api.com/v6/latest/USD';

/** @type {string[]} */
const KURS_POPULER = ['IDR', 'EUR', 'JPY', 'SGD', 'MYR', 'CNY', 'AUD', 'SAR'];

/** @param {unknown} kode @returns {string} kode mata uang 3 huruf versi besar */
function cekKode(kode) {
  const k = String(kode ?? '').trim().toUpperCase();
  if (!/^[A-Z]{3}$/.test(k)) {
    throw new Error(`Kode mata uang "${String(kode ?? '')}" tidak valid — gunakan 3 huruf, contoh: USD, IDR, JPY.`);
  }
  return k;
}

/**
 * Cek kurs terhadap dasar USD dari ExchangeRate-API (tanpa key).
 * @param {unknown} [kode] Kode mata uang 3 huruf (mis. IDR); kosong = kurs populer.
 * @param {{ fetchImpl?: FetchImpl }} [opts]
 * @returns {Promise<any>}
 * @throws {Error} Kode tidak valid/absen di daftar, atau layanan tidak bisa dihubungi.
 */
export async function kursCari(kode, opts = {}) {
  const target = kode != null && String(kode).trim() !== '' ? cekKode(kode) : '';
  const data = await ambilJson('kurs', URL_KURS_DASAR, opts);
  const rates = data?.rates ?? null;
  if (!rates || typeof rates !== 'object') {
    throw new Error('Layanan kurs sedang tidak bisa dihubungi, coba lagi nanti.');
  }
  const update = String(data?.time_last_update_utc ?? 'tidak diketahui');
  const sumber = 'ExchangeRate-API (open.er-api.com)';
  const disclaimer = `_Sumber ${sumber} — kurs indikatif, bukan kurs transaksi bank/money changer. Bukan saran investasi._`;
  if (target) {
    if (!Number.isFinite(Number(rates[target]))) {
      throw new Error(`Kode mata uang ${target} tidak ditemukan di daftar kurs. Contoh kode: USD, IDR, EUR, JPY.`);
    }
    const nilai = Number(rates[target]);
    const teks = [
      `💱 *Kurs ${target}* (dasar USD)`,
      `◉ 1 USD = ${simbolMataUang(target)}${angkaId(nilai, 4)}`,
      `◉ 1 ${target} = ${angkaId(Number((1 / nilai).toPrecision(3)), 10)} USD`,
      `◉ Update : ${update}`, '', disclaimer,
    ].join('\n');
    return { dasar: 'USD', kode: target, nilai, update, sumber, teks };
  }
  const utama = KURS_POPULER.filter((k) => Number.isFinite(Number(rates[k])))
    .map((k) => ({ kode: k, nilai: Number(rates[k]) }));
  const teks = [
    '💱 *Kurs Mata Uang* (dasar USD)',
    `◉ Update : ${update}`,
    ...utama.map((k) => `◉ USD → ${k.kode} : ${angkaId(k.nilai, 4)}`),
    `◉ Kode lain : ${Object.keys(rates).length} kode tersedia (mis. SGD, KRW, GBP)`, '', disclaimer,
  ].join('\n');
  return { dasar: 'USD', update, jumlahKode: Object.keys(rates).length, utama, sumber, teks };
}

/**
 * Konversi nilai antar dua mata uang memakai kurs terkini ExchangeRate-API.
 * @param {unknown} nilai Jumlah uang, harus angka > 0.
 * @param {unknown} dari Kode mata uang asal (3 huruf).
 * @param {unknown} ke Kode mata uang tujuan (3 huruf).
 * @param {{ fetchImpl?: FetchImpl }} [opts]
 * @returns {Promise<any>}
 * @throws {Error} Nilai/kode tidak valid atau layanan tidak bisa dihubungi.
 */
export async function kursKonvert(nilai, dari, ke, opts = {}) {
  const n = Number(nilai);
  if (!Number.isFinite(n) || n <= 0) throw new Error('Nilai harus angka lebih dari 0.');
  const asal = cekKode(dari);
  const tujuan = cekKode(ke);
  const data = await ambilJson('kurs', `https://open.er-api.com/v6/latest/${asal}`, opts);
  const rates = data?.rates ?? null;
  if (!rates || typeof rates !== 'object') {
    throw new Error('Layanan kurs sedang tidak bisa dihubungi, coba lagi nanti.');
  }
  if (!Number.isFinite(Number(rates[tujuan]))) {
    throw new Error(`Kode mata uang ${tujuan} tidak ditemukan di daftar kurs ${asal}.`);
  }
  const kurs = Number(rates[tujuan]);
  const hasil = n * kurs;
  const update = String(data?.time_last_update_utc ?? 'tidak diketahui');
  const teks = [
    '💱 *Konversi Kurs*',
    `◉ ${angkaId(n, 2)} ${asal} = ${simbolMataUang(tujuan)}${angkaId(hasil, 2)}`,
    `◉ Kurs : 1 ${asal} = ${simbolMataUang(tujuan)}${angkaId(kurs, 4)}`,
    `◉ Update : ${update}`, '',
    '_Sumber ExchangeRate-API (open.er-api.com) — kurs indikatif, bukan kurs transaksi bank/money changer. Bukan saran investasi._',
  ].join('\n');
  return { nilai: n, dari: asal, ke: tujuan, kurs, hasil, update, sumber: 'ExchangeRate-API (open.er-api.com)', teks };
}

// --- #5 harga kripto + watchlist (CoinGecko, tanpa key) ---

/** @type {Record<string, string>} Alias populer → id CoinGecko. */
const ALIAS_KOIN = {
  btc: 'bitcoin', eth: 'ethereum', bnb: 'binancecoin', sol: 'solana', xrp: 'ripple',
  doge: 'dogecoin', ada: 'cardano', usdt: 'tether', ltc: 'litecoin', dot: 'polkadot',
  avax: 'avalanche-2', shib: 'shiba-inu', pepe: 'pepe', ton: 'the-open-network',
};

const MAKS_KOIN = 10;

/** @param {unknown} koin @returns {string[]} id CoinGecko hasil normalisasi alias */
function daftarKoin(koin) {
  const bagian = String(koin ?? '').split(',').map((s) => s.trim().toLowerCase()).filter(Boolean);
  if (bagian.length === 0) {
    throw new Error('Koin belum diisi. Contoh: bitcoin, ethereum, solana (boleh alias: btc, eth, sol).');
  }
  if (bagian.length > MAKS_KOIN) throw new Error(`Maksimal ${MAKS_KOIN} koin sekali cek.`);
  return bagian.map((p) => {
    const id = ALIAS_KOIN[p] ?? p;
    if (!/^[a-z0-9-]{2,40}$/.test(id)) {
      throw new Error(`Nama koin "${p}" tidak valid. Gunakan id CoinGecko (mis. bitcoin, ethereum, solana) atau alias populer (btc, eth).`);
    }
    return id;
  });
}

/** @param {any[]} koinHasil @returns {string[]} satu baris ◉ per koin */
function barisKripto(koinHasil) {
  return koinHasil.map((k) => {
    const panah = k.arah === 'naik' ? ' 📈' : k.arah === 'turun' ? ' 📉' : '';
    return `◉ ${kapital(k.id)} : $${angkaId(k.usd)} | Rp ${angkaId(k.idr)} — 24 jam ${persenTanda(k.ubah24)}${panah}`;
  });
}

/**
 * Harga kripto (USD & IDR) + perubahan 24 jam dari CoinGecko.
 * @param {unknown} [koin] Id/alias CoinGecko dipisah koma; kosong = bitcoin,ethereum.
 * @param {{ fetchImpl?: FetchImpl }} [opts]
 * @returns {Promise<any>}
 * @throws {Error} Nama koin tidak valid, data kosong, atau layanan tidak bisa dihubungi.
 */
export async function kriptoCari(koin, opts = {}) {
  const ids = daftarKoin(koin != null && String(koin).trim() !== '' ? koin : 'bitcoin,ethereum');
  const url = `https://api.coingecko.com/api/v3/simple/price?ids=${ids.join(',')}&vs_currencies=usd,idr&include_24hr_change=true`;
  const data = await ambilJson('kripto', url, opts);
  const koinHasil = ids.flatMap((id) => {
    const d = data?.[id];
    if (!d || !Number.isFinite(Number(d.usd))) return [];
    const ubah = Number(d.usd_24h_change ?? 0);
    return [{ id, usd: Number(d.usd), idr: Number(d.idr), ubah24: Number(ubah.toFixed(2)), arah: arah(ubah) }];
  });
  if (koinHasil.length === 0) {
    throw new Error(`Data untuk koin "${String(koin)}" tidak ditemukan di CoinGecko. Gunakan id lengkap, contoh: bitcoin, ethereum, solana.`);
  }
  const teks = [
    `🪙 *Harga Kripto* (USD & IDR)${koinHasil.length > 1 ? ` — ${koinHasil.length} koin` : ''}`,
    ...barisKripto(koinHasil), '',
    '_Sumber CoinGecko — harga indikatif, bukan saran investasi._',
  ].join('\n');
  return { koin: koinHasil, jumlah: koinHasil.length, sumber: 'CoinGecko', teks };
}

/** @type {Map<string, string[]>} Watchlist kripto per chat — in-memory, hilang saat proses mati. */
const watchKripto = new Map();
const MAKS_WATCH = 10;

/**
 * Watchlist kripto per chat (in-memory): tambah koin lalu tampilkan harga semua
 * anggotanya dari CoinGecko.
 * @param {unknown} userId ID chat pengguna.
 * @param {unknown} [koin] Koin yang ditambahkan (id/alias); kosong atau "lihat" = tampilkan saja.
 * @param {{ fetchImpl?: FetchImpl }} [opts]
 * @returns {Promise<any>}
 * @throws {Error} User ID kosong, watchlist kosong, atau layanan tidak bisa dihubungi.
 */
export async function kriptoWatchlist(userId, koin, opts = {}) {
  const id = cekUserId(userId);
  const masukan = String(koin ?? '').trim().toLowerCase();
  let daftar = watchKripto.get(id) ?? [];
  if (masukan && masukan !== 'lihat') {
    const ids = daftarKoin(masukan);
    for (const x of ids) if (!daftar.includes(x)) daftar.push(x);
    if (daftar.length > MAKS_WATCH) daftar = daftar.slice(-MAKS_WATCH);
    watchKripto.set(id, daftar);
  }
  if (daftar.length === 0) {
    throw new Error('Watchlist kripto masih kosong. Tambah dulu, contoh: .kriptowatch btc.');
  }
  const hasil = await kriptoCari(daftar.join(','), opts);
  const teks = [
    `🪙 *Watchlist Kripto* (${daftar.length} koin)`,
    ...barisKripto(hasil.koin), '',
    '_Sumber CoinGecko — harga indikatif, bukan saran investasi._',
  ].join('\n');
  return { userId: id, daftar, koin: hasil.koin, sumber: 'CoinGecko', teks };
}

// --- #6 saham + watchlist (chart Yahoo Finance — endpoint TAK RESMI) ---

const URL_YAHOO = 'https://query1.finance.yahoo.com/v8/finance/chart';

/** @param {unknown} simbol @returns {string} simbol versi besar yang lolos whitelist karakter */
function cekSimbol(simbol) {
  const s = String(simbol ?? '').trim().toUpperCase();
  if (!/^[A-Z0-9^.\-]{1,15}$/.test(s)) {
    throw new Error(`Simbol saham "${String(simbol ?? '')}" tidak valid. Contoh: BBCA.JK, TLKM.JK, AAPL, ^JKSE.`);
  }
  return s;
}

/**
 * Harga saham terakhir + perubahan + rentang 5 hari dari chart Yahoo Finance.
 * Endpoint query1.finance.yahoo.com TAK RESMI (tanpa key, tanpa jaminan
 * keberlanjutan); bila diblok atau berubah, error ditampilkan apa adanya.
 * @param {unknown} [simbol] Contoh: BBCA.JK, TLKM.JK, AAPL, ^JKSE; kosong = BBCA.JK.
 * @param {{ fetchImpl?: FetchImpl }} [opts]
 * @returns {Promise<any>}
 * @throws {Error} Simbol tidak valid, data kosong, atau layanan tidak bisa dihubungi.
 */
export async function sahamCari(simbol, opts = {}) {
  const s = simbol != null && String(simbol).trim() !== '' ? cekSimbol(simbol) : 'BBCA.JK';
  const url = `${URL_YAHOO}/${encodeURIComponent(s)}?interval=1d&range=5d`;
  const data = await ambilJson('saham', url, opts);
  const meta = data?.chart?.result?.[0]?.meta ?? null;
  const harga = Number(meta?.regularMarketPrice);
  if (!meta || !Number.isFinite(harga)) {
    throw new Error(`Data saham ${s} tidak ditemukan di Yahoo Finance. Cek simbol, contoh: BBCA.JK, TLKM.JK, AAPL, ^JKSE.`);
  }
  const closes = /** @type {any[]} */ (data?.chart?.result?.[0]?.indicators?.quote?.[0]?.close ?? [])
    .filter((c) => c != null)
    .map(Number)
    .filter(Number.isFinite);
  const prevMeta = Number(meta.chartPreviousClose);
  const prevAlt = Number(meta.previousClose);
  const sebelum = Number.isFinite(prevMeta) ? prevMeta : Number.isFinite(prevAlt) ? prevAlt : closes.length > 0 ? closes[0] : harga;
  const ubah = harga - sebelum;
  const ubahPersen = sebelum !== 0 ? (ubah / sebelum) * 100 : 0;
  const terendah5 = closes.length > 0 ? Math.min(...closes) : null;
  const tertinggi5 = closes.length > 0 ? Math.max(...closes) : null;
  const sim = String(meta.symbol ?? s);
  const mataUang = String(meta.currency ?? '');
  const tanda = simbolMataUang(mataUang);
  const ubahTeks = ubah >= 0 ? `+${tanda}${angkaId(ubah)}` : `-${tanda}${angkaId(Math.abs(ubah))}`;
  const panah = arah(ubah) === 'naik' ? ' 📈' : arah(ubah) === 'turun' ? ' 📉' : '';
  const teks = [
    `📈 *Saham ${sim}*`,
    `◉ Harga : ${tanda}${angkaId(harga)} — ${persenTanda(ubahPersen)}${panah}`,
    `◉ Sebelum : ${tanda}${angkaId(sebelum)} (ubah ${ubahTeks})`,
    ...(terendah5 != null ? [`◉ Rentang 5 hari : ${tanda}${angkaId(terendah5)} - ${tanda}${angkaId(tertinggi5)}`] : []),
    '', '_Sumber Yahoo Finance (endpoint tak resmi, bisa berubah) — bukan saran investasi._',
  ].join('\n');
  return {
    simbol: sim, mataUang, harga, sebelum, ubah, ubahPersen, terendah5, tertinggi5,
    sumber: 'Yahoo Finance (tak resmi)', teks,
  };
}

/** @type {Map<string, string[]>} Watchlist saham per chat — in-memory. */
const watchSaham = new Map();
const MAKS_WATCH_SAHAM = 10;

/**
 * Watchlist saham per chat (in-memory): tambah simbol lalu tampilkan harga
 * semua anggotanya dari chart Yahoo.
 * @param {unknown} userId ID chat pengguna.
 * @param {unknown} [simbol] Simbol yang ditambahkan; kosong atau "lihat" = tampilkan saja.
 * @param {{ fetchImpl?: FetchImpl }} [opts]
 * @returns {Promise<any>}
 * @throws {Error} User ID kosong, watchlist kosong, simbol tak valid, atau layanan gagal.
 */
export async function sahamWatchlist(userId, simbol, opts = {}) {
  const id = cekUserId(userId);
  const masukan = String(simbol ?? '').trim().toUpperCase();
  let daftar = watchSaham.get(id) ?? [];
  if (masukan && masukan !== 'LIHAT') {
    const v = cekSimbol(masukan);
    if (!daftar.includes(v)) daftar.push(v);
    if (daftar.length > MAKS_WATCH_SAHAM) daftar = daftar.slice(-MAKS_WATCH_SAHAM);
    watchSaham.set(id, daftar);
  }
  if (daftar.length === 0) {
    throw new Error('Watchlist saham masih kosong. Tambah dulu, contoh: .sahamwatch BBCA.JK.');
  }
  const entri = await Promise.all(daftar.map((sym) => sahamCari(sym, opts)));
  const teks = [
    `📈 *Watchlist Saham* (${daftar.length} kode)`,
    ...entri.map((e) => `◉ ${e.simbol} : ${simbolMataUang(e.mataUang)}${angkaId(e.harga)} (${persenTanda(e.ubahPersen)})`),
    '', '_Sumber Yahoo Finance (tak resmi) — indikatif, bukan saran investasi._',
  ].join('\n');
  return { userId: id, daftar, entri, sumber: 'Yahoo Finance (tak resmi)', teks };
}

// --- #83 suku bunga acuan BI & inflasi (endpoint opsional + fallback statis) ---

// Tidak ada API resmi JSON untuk BI-Rate; endpoint di bawah hanya percobaan
// tanpa jaminan, jadi kegagalan apa pun jatuh ke angka resmi terpublikasi.
const BI_ENDPOINT_OPSIONAL = 'https://www.bi.go.id/hargadefaultrate/GetHargaDefaultRate';

/** @type {Record<string, any>} Angka resmi terpublikasi 2025 (cek bi.go.id & bps.go.id untuk terbaru). */
const DATA_BI_STATIS = {
  biRate: 4.75,
  biRateSejak: 'September 2025',
  inflasiYoy: 1.67,
  inflasiPeriode: 'Oktober 2025',
  inflasiSumber: 'BPS',
};

/** @param {string} teks @returns {number|null} nilai BI-Rate dari JSON/HTML mentah */
function parseBiRateTeks(teks) {
  const m = /(?:bi[-_ ]?rate)"?\s*[:=]\s*"?(\d{1,2}(?:[.,]\d+)?)/i.exec(String(teks ?? ''));
  if (m) {
    const n = Number(m[1].replace(',', '.'));
    if (Number.isFinite(n) && n >= 1 && n <= 15) return n;
  }
  const p = /(\d{1,2}[.,]\d+)\s*%/.exec(String(teks ?? ''));
  if (p) {
    const n = Number(p[1].replace(',', '.'));
    if (Number.isFinite(n) && n >= 1 && n <= 15) return n;
  }
  return null;
}

/**
 * Suku bunga acuan BI-Rate + inflasi tahunan. Mencoba endpoint opsional BI
 * (tanpa jaminan, bisa diganti lewat opts.endpoint); bila gagal apa pun
 * kembali ke data statis terpublikasi — tidak pernah melempar error jaringan.
 * @param {{ fetchImpl?: FetchImpl, endpoint?: string }} [opts]
 * @returns {Promise<any>}
 */
export async function biRate(opts = {}) {
  /** @type {FetchImpl} */
  const fetchImpl = opts.fetchImpl ?? globalThis.fetch;
  const url = opts.endpoint ?? BI_ENDPOINT_OPSIONAL;
  /** @type {number|null} */
  let live = null;
  try {
    const res = await fetchImpl(url, { signal: AbortSignal.timeout(WAKTU_HABIS_MS) });
    if (res && res.status === 200) live = parseBiRateTeks(await res.text());
  } catch {
    // fallback statis memang disengaja; BI tidak menyediakan API JSON resmi
  }
  const biRateAktif = live ?? DATA_BI_STATIS.biRate;
  const barisBi = live != null
    ? `◉ BI-Rate (live, endpoint opsional) : ${angkaId(biRateAktif, 2)}% — pembanding statis ${angkaId(DATA_BI_STATIS.biRate, 2)}%`
    : `◉ BI-Rate : ${angkaId(DATA_BI_STATIS.biRate, 2)}% (berlaku sejak ${DATA_BI_STATIS.biRateSejak})`;
  const teks = [
    '🏦 *Suku Bunga & Inflasi Indonesia*',
    barisBi,
    `◉ Inflasi tahunan : ±${angkaId(DATA_BI_STATIS.inflasiYoy, 2)}% (${DATA_BI_STATIS.inflasiSumber}, ${DATA_BI_STATIS.inflasiPeriode})`,
    `◉ Sumber data : ${live != null ? 'live — endpoint opsional BI' : 'statis — angka resmi terpublikasi'}`,
    '', '_Cek bi.go.id (BI-Rate) dan bps.go.id (inflasi) untuk angka terbaru. Bukan saran keuangan atau investasi._',
  ].join('\n');
  return {
    live: live != null,
    biRate: biRateAktif,
    biRateLive: live,
    biRateStatis: DATA_BI_STATIS.biRate,
    biRateSejak: DATA_BI_STATIS.biRateSejak,
    inflasiYoy: DATA_BI_STATIS.inflasiYoy,
    inflasiPeriode: DATA_BI_STATIS.inflasiPeriode,
    inflasiSumber: DATA_BI_STATIS.inflasiSumber,
    sumber: live != null ? 'live (endpoint opsional BI)' : 'statis (terpublikasi)',
    teks,
  };
}

// --- #141 Fear & Greed Index kripto (alternative.me, tanpa key) ---

/** @type {Array<{ maks: number, label: string, interpretasi: string }>} */
const KLASIFIKASI_FNG = [
  { maks: 24, label: 'Takut Ekstrem', interpretasi: 'Pasar sedang panik berat; secara historis zona seperti ini sering jadi momen akumulasi, tapi bukan jaminan harga berhenti turun.' },
  { maks: 44, label: 'Takut', interpretasi: 'Sentimen pesimis mendominasi; banyak pelaku menjual dan volatilitas cenderung tinggi.' },
  { maks: 55, label: 'Netral', interpretasi: 'Pasar seimbang; arah berikutnya biasanya mengikuti berita makro besar, bukan emosi sesaat.' },
  { maks: 75, label: 'Serakah', interpretasi: 'Optimisme dominan; harga mudah naik cepat, waspadai keputusan karena FOMO.' },
  { maks: 100, label: 'Serakah Ekstrem', interpretasi: 'Euforia tinggi; histori menunjukkan risiko koreksi tajam lebih besar di zona ini.' },
];

/**
 * Fear & Greed Index kripto (0-100) + interpretasi Bahasa Indonesia.
 * @param {{ fetchImpl?: FetchImpl }} [opts]
 * @returns {Promise<any>}
 * @throws {Error} Bila layanan tidak bisa dihubungi atau datanya kosong.
 */
export async function fearGreed(opts = {}) {
  const data = await ambilJson('fear & greed', 'https://api.alternative.me/fng/?limit=1', opts);
  const d = data?.data?.[0] ?? null;
  const nilai = Number(d?.value);
  if (!d || !Number.isFinite(nilai) || nilai < 0 || nilai > 100) {
    throw new Error('Layanan fear & greed sedang tidak bisa dihubungi, coba lagi nanti.');
  }
  const k = KLASIFIKASI_FNG.find((x) => nilai <= x.maks) ?? KLASIFIKASI_FNG[KLASIFIKASI_FNG.length - 1];
  const tanggal = Number.isFinite(Number(d.timestamp)) ? new Date(Number(d.timestamp) * 1000).toISOString().slice(0, 10) : '';
  const saran = 'Pakai dana dingin, bukan dana kebutuhan hidup; naikkan alokasi bertahap (DCA), bukan sekaligus.';
  const teks = [
    '😱 *Fear & Greed Index (Kripto)*',
    `◉ Nilai : ${Math.round(nilai)}/100 — *${k.label}*`,
    tanggal ? `◉ Tanggal : ${tanggal}` : `◉ Klasifikasi asli : ${String(d.value_classification ?? '-')}`,
    `◉ Artinya : ${k.interpretasi}`,
    `◉ Saran : ${saran}`,
    '', '_Sumber alternative.me. Indikator sentimen pasar, bukan saran investasi._',
  ].join('\n');
  return {
    nilai: Math.round(nilai), label: k.label, labelEn: String(d.value_classification ?? ''),
    interpretasi: k.interpretasi, saran, tanggal, sumber: 'alternative.me', teks,
  };
}

// --- #142 indeks global (chart Yahoo Finance, tak resmi) ---

/** @type {Array<{ kode: string, nama: string, bursa: string }>} */
const INDEKS_GLOBAL = [
  { kode: '^JKSE', nama: 'IHSG', bursa: 'IDX' },
  { kode: '^GSPC', nama: 'S&P 500', bursa: 'AS' },
  { kode: '^N225', nama: 'Nikkei 225', bursa: 'Jepang' },
];

/**
 * Ringkasan indeks global: IHSG, S&P 500, Nikkei 225 (chart Yahoo, tak resmi).
 * Satu indeks gagal tidak merusak lainnya; kalau semuanya gagal → error seragam.
 * @param {{ fetchImpl?: FetchImpl }} [opts]
 * @returns {Promise<any>}
 * @throws {Error} Bila ketiga indeks tidak bisa diambil.
 */
export async function indeksGlobal(opts = {}) {
  const hasil = await Promise.all(INDEKS_GLOBAL.map(async (i) => {
    try {
      return await sahamCari(i.kode, opts);
    } catch {
      return null;
    }
  }));
  const pasar = INDEKS_GLOBAL.map((i, idx) => {
    const h = hasil[idx];
    return {
      kode: i.kode, nama: i.nama, bursa: i.bursa,
      mataUang: h ? h.mataUang : '',
      harga: h ? h.harga : null, ubahPersen: h ? h.ubahPersen : null,
      arah: h ? arah(h.ubah) : null, gagal: !h,
    };
  });
  if (pasar.every((p) => p.gagal)) {
    throw new Error('Layanan indeks pasar sedang tidak bisa dihubungi, coba lagi nanti.');
  }
  const teks = [
    '🌐 *Indeks Global*',
    ...pasar.map((p) => p.gagal
      ? `◉ ${p.nama} : data tidak tersedia`
      : `◉ ${p.nama} (${p.bursa}) : ${simbolMataUang(p.mataUang)}${angkaId(p.harga)} (${persenTanda(p.ubahPersen)})`),
    '', '_Sumber Yahoo Finance (tak resmi, indikatif) — bukan saran investasi._',
  ].join('\n');
  return { pasar, sumber: 'Yahoo Finance (tak resmi)', teks };
}

// --- #35 harga pangan/sembako (bank statis rata-rata nasional 2024-2025) ---

const TANGGAL_PANGAN = 'Rata-rata nasional 2024-2025 — bukan real-time';

/** @type {Record<string, any>} Bank harga pangan; rentang = pasar nasional. */
export const BANK_PANGAN = {
  'beras premium': { nama: 'Beras premium', satuan: 'kg', harga: 15700, rentang: [14500, 17000], catatan: 'Dipantau pemerintah lewat SPHP/CBP, cenderung stabil.' },
  'beras medium': { nama: 'Beras medium', satuan: 'kg', harga: 13900, rentang: [13000, 15000], catatan: 'Kualitas termurah yang paling banyak diperdagangkan.' },
  'cabai merah keriting': { nama: 'Cabai merah keriting', satuan: 'kg', harga: 55000, rentang: [35000, 80000], catatan: 'Paling fluktuatif; mahal saat musim hujan atau panen gagal.' },
  'bawang merah': { nama: 'Bawang merah', satuan: 'kg', harga: 38000, rentang: [32000, 45000], catatan: 'Naik di musim Ramadan dan hari besar.' },
  'bawang putih': { nama: 'Bawang putih', satuan: 'kg', harga: 42000, rentang: [36000, 50000], catatan: 'Sebagian besar impor; ikut kurs dan kuota.' },
  'gula pasir': { nama: 'Gula pasir', satuan: 'kg', harga: 18500, rentang: [17500, 20000], catatan: 'Harga konsumen stabil lewat himpitan pedagang.' },
  'minyak goreng': { nama: 'Minyak goreng (kemasan sederhana)', satuan: 'kg', harga: 17500, rentang: [15500, 20000], catatan: 'Curah biasanya lebih murah dari kemasan premium.' },
  'telur ayam ras': { nama: 'Telur ayam ras', satuan: 'kg', harga: 28500, rentang: [26000, 32000], catatan: 'Naik menjelang hari besar dan antaran.' },
  'daging ayam ras': { nama: 'Daging ayam ras', satuan: 'kg', harga: 38500, rentang: [34000, 43000], catatan: 'Turun saat panen ayam melimpah.' },
  'daging sapi murni': { nama: 'Daging sapi murni', satuan: 'kg', harga: 135000, rentang: [125000, 150000], catatan: 'Paling mahal; naik tajam di Lebaran.' },
};

/**
 * Harga pangan/sembako rata-rata nasional (bank statis 2024-2025, tanpa
 * jaringan — Panel Harga Bapanas butuh token sehingga tidak dipakai).
 * @param {unknown} [komoditas] Kata kunci (mis. beras, cabai, telur); kosong = semua.
 * @param {{ fetchImpl?: FetchImpl }} [opts] Tidak dipakai (tanpa jaringan); dijaga seragam dengan fitur lain.
 * @returns {{ tanggal: string, jumlah: number, komoditas: any[], teks: string }}
 * @throws {Error} Bila komoditas tidak ada di bank.
 */
export function hargaPangan(komoditas, opts = {}) {
  const kunci = norm(komoditas);
  const semua = Object.entries(BANK_PANGAN);
  const cocok = kunci ? semua.filter(([k, v]) => k.includes(kunci) || norm(v.nama).includes(kunci)) : semua;
  if (kunci && cocok.length === 0) {
    throw new Error(`Komoditas "${String(komoditas)}" tidak ada di bank harga. Pilihan: ${semua.map(([k]) => k).join(', ')}.`);
  }
  const daftar = cocok.map(([k, v]) => ({ kunci: k, ...v }));
  const teks = [
    '🌾 *Harga Pangan (rata-rata nasional)*',
    ...daftar.map((v) => `◉ ${v.nama} : ${rupiah(v.harga)}/${v.satuan} (pasar ${rentangTeks(v.rentang, v.satuan)}) — ${v.catatan}`),
    '', `_${TANGGAL_PANGAN}. Untuk harga harian cek Panel Harga Bapanas (panelharga.badanpangan.go.id). Bukan penawaran harga._`,
  ].join('\n');
  return { tanggal: TANGGAL_PANGAN, jumlah: daftar.length, komoditas: daftar, teks };
}

// --- #268 info harga bahan bangunan (bank statis pasar retail 2024-2025) ---

/** @type {Record<string, any>} Bank harga bahan bangunan; rentang = pasar retail. */
export const BANK_BANGUNAN = {
  semen: { nama: 'Semen 50 kg', satuan: 'karung', rentang: [55000, 68000], saran: 'Borongan ≥100 karung biasanya dapat diskon; jangan campur merek dalam satu ritel.' },
  besi: { nama: 'Besi beton ulir 10 mm (batang 12 m)', satuan: 'batang', rentang: [65000, 80000], saran: 'Cek stempel SNI dan plate; harga turun saat stok pabrik longgar.' },
  'bata merah': { nama: 'Bata merah', satuan: 'biji', rentang: [900, 1300], saran: 'Langsung ke kilang lebih murah; pilih yang kering dan tidak retak.' },
  hebel: { nama: 'Bata ringan (hebel) 60×20×7,5 cm', satuan: 'biji', rentang: [6500, 8500], saran: 'Kerja lebih cepat dari bata merah; hitung kebutuhan per m² dulu.' },
  keramik: { nama: 'Keramik lantai 60×60 cm', satuan: 'm²', rentang: [45000, 120000], saran: 'Beli ekstra 5-10% untuk susut pemasangan dan cadangan retak.' },
  cat: { nama: 'Cat tembok interior 5 kg', satuan: 'pail', rentang: [90000, 150000], saran: 'Ambil satu batch kode produksi sama agar warna tidak beda tonal.' },
  genteng: { nama: 'Genteng beton', satuan: 'biji', rentang: [1300, 2000], saran: 'Tambah 5% cadangan untuk pecah saat naik-turun atap.' },
  pasir: { nama: 'Pasir pasang', satuan: 'm³', rentang: [250000, 350000], saran: 'Cek kadar lumpur (jangan licin dan berbau); negosiasi ongkos angkut terpisah.' },
  'batu bata': { nama: 'Batu bata merah (curah)', satuan: 'm³', rentang: [1100000, 1600000], saran: 'Satu m³ curah ±1.200-1.400 biji; hitung kebutuhan fondasi dulu.' },
  'pipa pvc': { nama: 'Pipa PVC AW 1/2 inch (batang 4 m)', satuan: 'batang', rentang: [18000, 28000], saran: 'Pilih kelas AW untuk air bertekanan; cek logo SNI.' },
  kabel: { nama: 'Kabel NYM 2×1,5 mm²', satuan: 'm', rentang: [17000, 25000], saran: 'Wajib SNI; hindari potongan tanpa merek untuk instalasi rumah.' },
  alderon: { nama: 'Atap alderon 0,3 mm (lebar 104 cm, panjang 2,5 m)', satuan: 'lembar', rentang: [90000, 140000], saran: 'Hitung luas +10% overlap; pilih tebal sesuai jarak kasau.' },
};

/**
 * Info harga bahan bangunan (rentang pasar retail 2024-2025, statis, tanpa jaringan).
 * @param {unknown} [bahan] Kata kunci (mis. semen, besi, keramik); kosong = semua.
 * @param {{ fetchImpl?: FetchImpl }} [opts] Tidak dipakai (tanpa jaringan); dijaga seragam dengan fitur lain.
 * @returns {{ jumlah: number, bahan: any[], teks: string }}
 * @throws {Error} Bila bahan tidak ada di daftar.
 */
export function hargaBangunan(bahan, opts = {}) {
  const kunci = norm(bahan);
  const semua = Object.entries(BANK_BANGUNAN);
  const cocok = kunci ? semua.filter(([k, v]) => k.includes(kunci) || norm(v.nama).includes(kunci)) : semua;
  if (kunci && cocok.length === 0) {
    throw new Error(`Bahan "${String(bahan)}" tidak ada di daftar. Pilihan: ${semua.map(([k]) => k).join(', ')}.`);
  }
  const daftar = cocok.map(([k, v]) => ({ kunci: k, ...v }));
  const teks = [
    '🧱 *Harga Bahan Bangunan (pasar retail)*',
    ...daftar.map((v) => `◉ ${v.nama} : ${rentangTeks(v.rentang, v.satuan)} — ${v.saran}`),
    '', '_Rentang pasar kota besar 2024-2025; harga bervariasi antar kota, toko, dan volume beli. Cek toko material setempat — bukan penawaran harga._',
  ].join('\n');
  return { jumlah: daftar.length, bahan: daftar, teks };
}

// --- #198 harga motor/mobil bekas (bank statis rentang pasar 2024-2025) ---

const TIPS_BEKAS = [
  'Cocokkan BPKB, STNK, nomor rangka, dan nomor mesin; hindari BPKB lembaga atau kredit belum lunas.',
  'Cek riwayat servis dan kuras CVT/rantai; matic tanpa kuras CVT rawan mahal.',
  'Periksa ban, kampas rem, dan shockbreaker; umur komponen = biaya tambahan.',
  'Cek tanda kecelakaan/banjir: celah bodi, warna cat beda, karpet dan bawah pintu berlumpur.',
  'Uji jalan 10-15 menit: tarikan mesin, suara tidak kasar, rem terasa pakem.',
  'Cek nomor rangka lewat cek fisik kejaksaan/polisi atau bengkel resmi merek.',
  'Bandingkan harga jual-cepat vs harga pasang di portal bekas (Mobbar/Mobil123/OLX Autos).',
];

/** @type {Record<string, any>} Bank kendaraan bekas; rentang = jual cepat s.d. harga pasang. */
export const BANK_BEKAS = {
  'honda beat': { nama: 'Honda Beat (FI/Sporty)', jenis: 'motor', tahun: '2015-2022', rentang: [8000000, 19000000], catatan: 'Paling laku; suku cadang murah, nilai jual stabil.' },
  'honda vario': { nama: 'Honda Vario 125/160', jenis: 'motor', tahun: '2016-2023', rentang: [11500000, 27000000], catatan: 'Vario 160 dan versi keyless di harga atas.' },
  'yamaha nmax': { nama: 'Yamaha Nmax 155', jenis: 'motor', tahun: '2016-2023', rentang: [15000000, 32000000], catatan: 'Versi ABS/Connected di harga atas.' },
  'yamaha aerox': { nama: 'Yamaha Aerox 155', jenis: 'motor', tahun: '2018-2023', rentang: [16000000, 31000000], catatan: 'Cari unit standar; modif berlebihan turunkan harga.' },
  'honda supra': { nama: 'Honda Supra GTR 150', jenis: 'motor', tahun: '2016-2021', rentang: [13000000, 24000000], catatan: 'Komunitas besar; cek kualitas cat original.' },
  'toyota avanza': { nama: 'Toyota Avanza 1.5 G', jenis: 'mobil', tahun: '2014-2021', rentang: [85000000, 195000000], catatan: 'Paling likuid di kelas MPV; kilometer menentukan.' },
  'toyota brio': { nama: 'Toyota Brio Satya E', jenis: 'mobil', tahun: '2017-2022', rentang: [85000000, 165000000], catatan: 'City car murah perawatan; cek AC dan rem ABS.' },
  'daihatsu xenia': { nama: 'Daihatsu Xenia 1.3 X', jenis: 'mobil', tahun: '2014-2021', rentang: [75000000, 185000000], catatan: 'Saudara Avanza; harga umumnya sedikit di bawah.' },
  'toyota innova': { nama: 'Toyota Innova Reborn 2.0 G', jenis: 'mobil', tahun: '2016-2021', rentang: [175000000, 290000000], catatan: 'Versi Venturer/diesel beda range; cek sok suspensi.' },
  'toyota fortuner': { nama: 'Toyota Fortuner 2.4 VRZ', jenis: 'mobil', tahun: '2016-2021', rentang: [280000000, 475000000], catatan: 'Unit diesel 4x4 paling dicari; cek riwayat off-road.' },
};

/**
 * Rentang pasar motor/mobil bekas (bank statis 2024-2025) + tips cek kondisi.
 * @param {unknown} [merek] Kata kunci (mis. beat, nmax, avanza); kosong = semua.
 * @param {{ fetchImpl?: FetchImpl }} [opts] Tidak dipakai (tanpa jaringan); dijaga seragam dengan fitur lain.
 * @returns {{ jumlah: number, unit: any[], tips: string[], teks: string }}
 * @throws {Error} Bila unit tidak ada di daftar.
 */
export function hargaBekas(merek, opts = {}) {
  const kunci = norm(merek);
  const semua = Object.entries(BANK_BEKAS);
  const cocok = kunci ? semua.filter(([k, v]) => k.includes(kunci) || norm(v.nama).includes(kunci)) : semua;
  if (kunci && cocok.length === 0) {
    throw new Error(`Unit "${String(merek)}" tidak ada di daftar. Pilihan: ${semua.map(([k]) => k).join(', ')}.`);
  }
  const daftar = cocok.map(([k, v]) => ({ kunci: k, ...v }));
  const teks = [
    '🚗 *Rentang Pasar Kendaraan Bekas*',
    ...daftar.map((v) => `◉ ${v.nama} (${v.tahun}) : ${rentangTeks(v.rentang)} — ${v.catatan}`),
    '', '*Tips cek kondisi sebelum beli:*',
    ...TIPS_BEKAS.map((t) => `◉ ${t}`),
    '', '_Rentang pasar (jual cepat s.d. harga pasang) per 2024-2025; kota, kilometre, dan kondisi menentukan harga akhir. Bukan penawaran harga._',
  ].join('\n');
  return { jumlah: daftar.length, unit: daftar, tips: [...TIPS_BEKAS], teks };
}

// --- #36 pantau harga/diskon marketplace (pembangun tautan pencarian resmi) ---

// Shopee/Tokopedia memakai anti-bot dan auth, jadi tidak ada scraping; fungsi
// ini hanya merakit URL pencarian resmi plus tips timing promo.
const TIPS_DISKON = [
  'Tanggal kembar (9.9, 10.10, 11.11, 12.12) dan akhir bulan: voucher dan flash sale paling ramai.',
  'Awal bulan setelah gajian (tanggal 1-5): sering ada promo ongkir dan cashback.',
  'Bandingkan harga lintas marketplace dan cek toko resmi (mall) sebelum checkout.',
  'Baca ulasan bintang 1-2 dulu untuk melihat cacat produk yang tidak muncul di foto.',
  'Harga jauh di bawah pasar + diminta chat di luar aplikasi = waspadai penipuan.',
];

/** @type {Record<string, any>} */
const MARKETPLACE = {
  shopee: { nama: 'Shopee', url: (/** @type {string} */ kw) => `https://shopee.co.id/search?keyword=${kw}` },
  tokopedia: { nama: 'Tokopedia', url: (/** @type {string} */ kw) => `https://www.tokopedia.com/search?st=product&q=${kw}` },
  lazada: { nama: 'Lazada', url: (/** @type {string} */ kw) => `https://www.lazada.co.id/catalog/?q=${kw}` },
  blibli: { nama: 'Blibli', url: (/** @type {string} */ kw) => `https://www.blibli.com/cari/${kw}` },
};

/**
 * Bangun tautan pencarian resmi marketplace — tanpa fetch sama sekali.
 * @param {unknown} marketplace Pilihan: shopee, tokopedia, lazada, blibli.
 * @param {unknown} keyword Kata kunci produk (maks 80 karakter).
 * @param {{ fetchImpl?: FetchImpl }} [opts] Tidak dipakai (tanpa jaringan); dijaga seragam dengan fitur lain.
 * @returns {{ marketplace: string, keyword: string, url: string, tips: string[], teks: string }}
 * @throws {Error} Bila marketplace/keyword tidak valid.
 */
export function linkProduk(marketplace, keyword, opts = {}) {
  const m = MARKETPLACE[norm(marketplace)];
  if (!m) {
    throw new Error(`Marketplace "${String(marketplace ?? '')}" tidak dikenal. Pilihan: shopee, tokopedia, lazada, blibli.`);
  }
  const kw = String(keyword ?? '').trim();
  if (!kw) throw new Error('Kata kunci produk wajib diisi, contoh: sepatu bola anak.');
  if (kw.length > 80) throw new Error('Kata kunci maksimal 80 karakter.');
  const url = m.url(encodeURIComponent(kw));
  const teks = [
    `🛒 *Cari "${kw}" di ${m.nama}*`,
    `◉ Tautan : ${url}`,
    '', '*Tips cek diskon:*',
    ...TIPS_DISKON.map((t) => `◉ ${t}`),
    '', '_Bot hanya membangun tautan pencarian resmi — tidak membaca harga/diskon langsung dari marketplace (anti-bot). Harga berubah setiap saat; bukan penawaran harga._',
  ].join('\n');
  return { marketplace: m.nama, keyword: kw, url, tips: [...TIPS_DISKON], teks };
}
