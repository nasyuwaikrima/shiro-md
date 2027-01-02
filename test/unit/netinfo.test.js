// Test fitur info jaringan: ipwho.is, RDAP domain, GitHub stats & rilis,
// cek username 6 platform, preview meta, screenshot URL builder, wallpaper
// wallhaven, bank stiker, gambar AI, dan chat AI. Semua test inject mock
// fetch — tanpa jaringan nyata. Mock dua bentuk: new Response(body, { status })
// dan objek polos { ok, status, text, json }.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  JUMLAH_WALLPAPER,
  PLATFORM_USERNAME,
  PROMPT_MAKS,
  PROMPT_MIN,
  MAKS_JAWABAN,
  aiChat,
  domainCek,
  gambarAi,
  githubRelease,
  githubStats,
  ipWhois,
  previewMeta,
  screenshotCek,
  sslExpirySaran,
  stikerCari,
  usernameCek,
  wallpaperCari,
} from '../../src/lib/netinfo.js';

/** @param {{ [url: string]: (init?: any) => any }} rute @returns {{ impl: (url: string, init?: any) => Promise<any>, panggilan: Array<{ url: string, init: any }> }} */
function buatFetch(rute) {
  /** @type {Array<{ url: string, init: any }>} */
  const panggilan = [];
  const impl = async (url, init) => {
    const alamat = String(url);
    panggilan.push({ url: alamat, init });
    const kunci = Object.keys(rute).find((k) => alamat.includes(k));
    if (!kunci) throw new Error(`URL tidak terduga: ${alamat}`);
    return rute[kunci](init);
  };
  return { impl, panggilan };
}

/** Balasan berupa Response sungguhan. @param {string} body @returns {() => Response} */
const res200 = (body) => () => new Response(body, { status: 200 });

/** Balasan objek polos ala fetch tanpa kelas Response. @param {string} body @returns {() => any} */
const objRes = (body) => () => ({ ok: true, status: 200, text: async () => body });

/** Balasan status selain 200. @param {number} status @returns {() => any} */
const resStatus = (status) => () => ({ ok: status < 400, status, text: async () => 'ups' });

const ERROR_LAYANAN = /sedang tidak bisa dihubungi, coba lagi nanti\./;

// --- #9 ipwhois ---

const IP_JSON = JSON.stringify({
  ip: '103.11.12.13', success: true, country: 'Indonesia', country_code: 'ID',
  city: 'Jakarta', connection: { asn: 7713, org: 'Telkom Indonesia', isp: 'PT Telkom Indonesia' },
  timezone: { id: 'Asia/Jakarta', utc: '+07:00' },
});

test('ipWhois: tanpa IP → API dasar, field lengkap, teks bullet', async () => {
  const m = buatFetch({ 'ipwho.is': res200(IP_JSON) });
  const h = await ipWhois(undefined, { fetchImpl: m.impl });
  assert.equal(h.url, 'https://ipwho.is/');
  assert.equal(h.ip, '103.11.12.13');
  assert.equal(h.negara, 'Indonesia');
  assert.equal(h.kodeNegara, 'ID');
  assert.equal(h.kota, 'Jakarta');
  assert.equal(h.isp, 'PT Telkom Indonesia');
  assert.equal(h.asn, 'AS7713');
  assert.equal(h.zonaWaktu, 'Asia/Jakarta');
  assert.match(h.teks, /🌐 \*Info IP 103\.11\.12\.13\*/);
  assert.match(h.teks, /◉ ISP : PT Telkom Indonesia/);
  assert.match(h.teks, /◉ Zona waktu : Asia\/Jakarta/);
  assert.match(h.teks, /Data publik dari ipwho\.is/);
  assert.equal(m.panggilan[0].url, 'https://ipwho.is/');
});

test('ipWhois: opsi ip diteruskan ke URL & body objek polos tetap terbaca', async () => {
  const m = buatFetch({ 'ipwho.is': objRes(IP_JSON) });
  const h = await ipWhois('8.8.8.8', { fetchImpl: m.impl });
  assert.equal(m.panggilan[0].url, 'https://ipwho.is/8.8.8.8');
  assert.equal(h.ip, '103.11.12.13');
  assert.match(h.teks, /Negara : Indonesia \(ID\)/);
});

test('ipWhois: success false dan JSON rusak → Error layanan', async () => {
  const m = buatFetch({
    'ipwho.is/1.2.3.4': res200(JSON.stringify({ success: false, message: 'invalid' })),
    'ipwho.is/9.9.9.9': res200('bukan json {{'),
  });
  await assert.rejects(ipWhois('1.2.3.4', { fetchImpl: m.impl }), ERROR_LAYANAN);
  await assert.rejects(ipWhois('9.9.9.9', { fetchImpl: m.impl }),
    /Layanan IP Whois sedang tidak bisa dihubungi/);
});

// --- #11 domain RDAP + saran SSL ---

const RDAP_JSON = JSON.stringify({
  ldhName: 'example.com',
  status: ['client transfer prohibited'],
  entities: [{ roles: ['registrar'], vcardArray: ['vcard', [['fn', {}, 'text', 'PT PANDI Indonesia']]] }],
  events: [
    { eventAction: 'registration', eventDate: '2015-08-14T14:30:00Z' },
    { eventAction: 'expiration', eventDate: '2026-08-14T04:00:00Z' },
  ],
  nameservers: [{ ldhName: 'NS1.EXAMPLE.COM' }, { ldhName: 'ns2.example.com' }],
});

test('domainCek: RDAP lengkap → registrar, tanggal WIB, nameserver, saran SSL', async () => {
  const m = buatFetch({ 'rdap.org': res200(RDAP_JSON) });
  const h = await domainCek('https://example.com/road', { fetchImpl: m.impl });
  assert.equal(m.panggilan[0].url, 'https://rdap.org/domain/example.com');
  assert.equal(h.domain, 'example.com');
  assert.equal(h.registrar, 'PT PANDI Indonesia');
  assert.equal(h.dibuat, '14-08-2015 21.30', 'UTC+7 WIB');
  assert.equal(h.kedaluwarsa, '14-08-2026 11.00');
  assert.equal(h.nameserver, 'ns1.example.com, ns2.example.com');
  assert.equal(h.status, 'client transfer prohibited');
  assert.match(h.sslSaran, /s_client -connect example\.com:443/);
  assert.match(h.teks, /🌐 \*Cek Domain example\.com\*/);
  assert.match(h.teks, /◉ Registrar : PT PANDI Indonesia/);
  assert.match(h.teks, /◉ Kedaluwarsa : 14-08-2026 11\.00/);
  assert.match(h.teks, /openssl s_client -connect example\.com:443/);
});

test('domainCek: RDAP minimal tanpa entities/events → field kosong, tetap sukses', async () => {
  const m = buatFetch({ 'rdap.org': objRes(JSON.stringify({ ldhName: 'tipis.id' })) });
  const h = await domainCek('tipis.id', { fetchImpl: m.impl });
  assert.equal(h.registrar, '');
  assert.equal(h.dibuat, '');
  assert.equal(h.kedaluwarsa, '');
  assert.equal(h.nameserver, '');
  assert.match(h.teks, /Registrar : tidak tercantum/);
});

test('domainCek: 404 dan domain tanpa titik ditolak', async () => {
  const m = buatFetch({ 'rdap.org': resStatus(404) });
  await assert.rejects(domainCek('hilang.example', { fetchImpl: m.impl }),
    /Layanan RDAP sedang tidak bisa dihubungi/);
  await assert.rejects(domainCek('bukanDomain', { fetchImpl: m.impl }), /Domain tidak valid/);
});

test('sslExpirySaran: berisi perintah openssl s_client dan host target', () => {
  const s = sslExpirySaran('tokoku.id');
  assert.match(s, /openssl s_client -connect tokoku\.id:443 -servername tokoku\.id/);
  assert.match(s, /openssl x509 -noout -dates/);
  assert.match(s, /ikon gembok/);
  assert.match(sslExpirySaran(''), /domain\.com:443/);
});

// --- #12 GitHub stats & rilis ---

const GITHUB_INIT = { headers: { 'User-Agent': 'shiro-md-bot', Accept: 'application/vnd.github+json' } };

test('githubStats: field lengkap + header User-Agent terkirim', async () => {
  const m = buatFetch({ 'api.github.com/repos/verlln/shiro-md': res200(JSON.stringify({
    full_name: 'verlln/shiro-md', owner: { login: 'verlln' }, stargazers_count: 1234,
    forks_count: 56, open_issues_count: 7, language: 'JavaScript',
    description: 'Bot WhatsApp base', html_url: 'https://github.com/verlln/shiro-md',
  })) });
  const h = await githubStats('verlln/shiro-md', { fetchImpl: m.impl });
  assert.equal(m.panggilan[0].url, 'https://api.github.com/repos/verlln/shiro-md');
  assert.equal(m.panggilan[0].init?.headers?.['User-Agent'], 'shiro-md-bot');
  assert.deepEqual(m.panggilan[0].init?.headers, GITHUB_INIT.headers);
  assert.equal(h.pemilik, 'verlln');
  assert.equal(h.bintang, 1234);
  assert.equal(h.fork, 56);
  assert.equal(h.issueTerbuka, 7);
  assert.equal(h.bahasa, 'JavaScript');
  assert.match(h.teks, /◉ Bintang : 1\.234/);
  assert.match(h.teks, /◉ Issue terbuka : 7/);
});

test('githubStats: input URL github.com dinormalisasi; repo rusak & status 500 → Error', async () => {
  const m = buatFetch({ 'api.github.com/repos/verlln/shiro-md': resStatus(500) });
  await assert.rejects(githubStats('https://github.com/verlln/shiro-md.git', { fetchImpl: m.impl }),
    ERROR_LAYANAN);
  await assert.rejects(githubStats('tanpa-slash', { fetchImpl: m.impl }), /pemilik\/repo/);
  await assert.rejects(githubStats('', { fetchImpl: m.impl }), /Nama repo wajib diisi/);
});

test('githubRelease: tag, nama, tanggal WIB, changelog dipotong', async () => {
  const m = buatFetch({ '/releases/latest': res200(JSON.stringify({
    tag_name: 'v2.4.1', name: 'Rilis Stabil', published_at: '2025-12-01T10:00:00Z',
    body: `Perbaikan login\n\n- fix sesi\n- ${'x'.repeat(400)}`,
    html_url: 'https://github.com/verlln/shiro-md/releases/tag/v2.4.1',
  })) });
  const h = await githubRelease('verlln/shiro-md', { fetchImpl: m.impl });
  assert.equal(m.panggilan[0].url, 'https://api.github.com/repos/verlln/shiro-md/releases/latest');
  assert.equal(m.panggilan[0].init?.headers?.['User-Agent'], 'shiro-md-bot');
  assert.equal(h.tag, 'v2.4.1');
  assert.equal(h.nama, 'Rilis Stabil');
  assert.equal(h.tanggal, '01-12-2025 17.00');
  assert.equal(h.changelog.length, 300);
  assert.ok(h.changelog.endsWith('…'));
  assert.match(h.teks, /🚀 \*Rilis Terbaru verlln\/shiro-md\*/);
  assert.match(h.teks, /◉ Tag : v2\.4\.1/);
});

test('githubRelease: tanpa rilis (404) → Error layanan GitHub', async () => {
  const m = buatFetch({ '/releases/latest': resStatus(404) });
  await assert.rejects(githubRelease('verlln/kosong', { fetchImpl: m.impl }),
    /Layanan GitHub sedang tidak bisa dihubungi/);
});

// --- #44 username 6 platform ---

test('usernameCek: status beda per platform → label Diambil/Tersedia/Tidak pasti', async () => {
  const m = buatFetch({
    'github.com': resStatus(200),
    'gitlab.com': () => ({ ok: true, status: 200, text: async () => 'x' }),
    'instagram.com': resStatus(404),
    'tiktok.com': resStatus(404),
    'reddit.com': resStatus(403),
    'x.com': resStatus(500),
  });
  const h = await usernameCek('@budi.santoso', { fetchImpl: m.impl });
  assert.equal(h.nama, 'budi.santoso');
  assert.equal(h.jumlah, 6);
  assert.equal(m.panggilan.length, 6);
  assert.equal(m.panggilan[3].url, 'https://www.tiktok.com/@budi.santoso');
  assert.equal(m.panggilan[5].url, 'https://x.com/budi.santoso');
  assert.deepEqual(h.hasil.map((x) => x.ket), [
    'Diambil', 'Diambil', 'Tersedia', 'Tersedia', 'Tidak pasti (dibatasi)', 'Tidak pasti (status 500)',
  ]);
  assert.deepEqual(h.hasil.map((x) => x.diambil), [true, true, false, false, null, null]);
  assert.match(h.teks, /👤 \*Cek Username "budi\.santoso"\*/);
  assert.match(h.teks, /◉ GitHub : Diambil — github\.com\/budi\.santoso/);
  assert.match(h.teks, /◉ Instagram : Tersedia — instagram\.com\/budi\.santoso/);
  assert.match(h.teks, /status 200 = nama diambil, 404 = tersedia/);
  assert.match(h.teks, /pembatasan laju/);
});

test('usernameCek: gagal jaringan satu platform → tidak pasti tanpa crash; nama invalid → Error', async () => {
  const m = buatFetch({
    'github.com': () => { throw new Error('ECONNRESET'); },
    'gitlab.com': resStatus(200),
    'instagram.com': resStatus(200),
    'tiktok.com': resStatus(200),
    'reddit.com': resStatus(200),
    'x.com': resStatus(200),
  });
  const h = await usernameCek('budi', { fetchImpl: m.impl });
  assert.equal(h.hasil[0].ket, 'Tidak pasti (gagal dihubungi)');
  assert.equal(h.hasil[0].diambil, null);
  await assert.rejects(usernameCek('a', { fetchImpl: m.impl }), /Username tidak valid/);
  await assert.rejects(usernameCek('ada spasi', { fetchImpl: m.impl }), /Username tidak valid/);
});

test('PLATFORM_USERNAME: 6 platform lengkap dengan pembentuk URL', () => {
  assert.equal(Object.keys(PLATFORM_USERNAME).length, 6);
  assert.equal(PLATFORM_USERNAME.reddit.url('budi'), 'https://www.reddit.com/user/budi');
  assert.equal(PLATFORM_USERNAME.x.nama, 'X (Twitter)');
});

// --- #19 screenshot & preview meta ---

test('screenshotCek: URL builder thum.io persis; URL salah ditolak', () => {
  const a = screenshotCek('https://example.com/kerja?x=1');
  assert.equal(a.url, 'https://example.com/kerja?x=1');
  assert.equal(a.preview, 'https://image.thum.io/screenshot/https://example.com/kerja?x=1');
  assert.match(a.teks, /📸 \*Screenshot Website\*/);
  assert.match(a.teks, /◉ Preview : https:\/\/image\.thum\.io\/screenshot\//);
  const b = screenshotCek('example.com');
  assert.equal(b.preview, 'https://image.thum.io/screenshot/https://example.com/');
  assert.throws(() => screenshotCek('http://'), /URL tidak valid/);
  assert.throws(() => screenshotCek(''), /URL wajib diisi/);
});

test('previewMeta: title + meta description terurai, entitas di-decode', async () => {
  const html = `<!doctype html><html><head><title>Toko &amp; Gudang &#39;Amanah&#39;</title>
<meta name="description" content="Toko kelontong &lt;b&gt;online&lt;/b&gt; lengkap &amp; murah">
<meta property="og:title" content="salah target"></head><body>isi</body></html>`;
  const m = buatFetch({ 'example.com': res200(html) });
  const h = await previewMeta('example.com', { fetchImpl: m.impl });
  assert.equal(h.url, 'https://example.com/');
  assert.equal(h.judul, `Toko & Gudang 'Amanah'`);
  assert.equal(h.deskripsi, 'Toko kelontong online lengkap & murah');
  assert.match(h.teks, /◉ Judul : Toko & Gudang 'Amanah'/);
});

test('previewMeta: tanpa description → "tidak ditemukan"; meta content sebelum name tetap terbaca; HTML rusak → Error', async () => {
  const m = buatFetch({
    'polos.com': res200('<html><head><title>Saja</title></head></html>'),
    'bolak.com': res200('<head><meta content="dulu-baru-name" name="description"><title>B</title></head>'),
    'rusak.com': res200(''),
  });
  const a = await previewMeta('polos.com', { fetchImpl: m.impl });
  assert.equal(a.deskripsi, '');
  assert.match(a.teks, /◉ Deskripsi : tidak ditemukan/);
  const b = await previewMeta('https://bolak.com', { fetchImpl: m.impl });
  assert.equal(b.deskripsi, 'dulu-baru-name');
  await assert.rejects(previewMeta('rusak.com', { fetchImpl: m.impl }),
    /Layanan Preview sedang tidak bisa dihubungi/);
});

// --- #21 wallpaper & stiker ---

const WALL_ITEM = (i) => ({
  id: i, url: `https://wallhaven.cc/w/w${i}`, path: `https://w.wallhaven.cc/full/w${i}.jpg`,
  resolution: '1920x1080',
});

test('wallpaperCari: 5 wallpaper URL + resolusi; query ter-encode di API', async () => {
  const m = buatFetch({ 'wallhaven.cc': res200(JSON.stringify({ data: [1, 2, 3, 4, 5].map(WALL_ITEM) })) });
  const h = await wallpaperCari('gunung indah', { fetchImpl: m.impl });
  assert.equal(m.panggilan[0].url,
    'https://wallhaven.cc/api/v1/search?q=gunung%20indah&categories=100&purity=100');
  assert.equal(h.jumlah, 5);
  assert.equal(h.daftar[0].gambar, 'https://w.wallhaven.cc/full/w1.jpg');
  assert.equal(h.daftar[0].resolusi, '1920x1080');
  assert.match(h.teks, /🖼️ \*Wallpaper "gunung indah"\*/);
  assert.match(h.teks, /◉ 5\. 1920x1080\n   https:\/\/w\.wallhaven\.cc\/full\/w5\.jpg/);
  assert.equal(JUMLAH_WALLPAPER, 5);
});

test('wallpaperCari: 500 → Error; hasil kosong → jumlah 0 dengan catatan; kata kosong → Error', async () => {
  const m = buatFetch({ 'wallhaven.cc': resStatus(500) });
  await assert.rejects(wallpaperCari('gunung', { fetchImpl: m.impl }),
    /Layanan Wallhaven sedang tidak bisa dihubungi/);
  const kosong = buatFetch({ 'wallhaven.cc': res200(JSON.stringify({ data: [] })) });
  const h = await wallpaperCari('zigota', { fetchImpl: kosong.impl });
  assert.equal(h.jumlah, 0);
  assert.match(h.teks, /Tidak ada wallpaper yang cocok/);
  await assert.rejects(wallpaperCari('  ', { fetchImpl: m.impl }), /Kata kunci wallpaper wajib diisi/);
});

test('stikerCari: bank tautan LINE/Telegram/Pinterest dari keyword', () => {
  const h = stikerCari('kucing oren');
  assert.equal(h.daftar.length, 3);
  assert.equal(h.daftar[0].url, 'https://store.line.me/search/sticker?q=kucing%20oren');
  assert.equal(h.daftar[1].url, 'https://t.me/addstickers/kucingoren');
  assert.equal(h.daftar[2].url, 'https://id.pinterest.com/search/pins/?q=kucing%20oren%20sticker');
  assert.match(h.teks, /🩹 \*Cari Stiker "kucing oren"\*/);
  assert.match(h.teks, /◉ LINE Store : https:\/\/store\.line\.me/);
  assert.throws(() => stikerCari(''), /Kata kunci stiker wajib diisi/);
});

// --- #46 gambar AI ---

test('gambarAi: URL builder pollinations persis; teks tips ada', () => {
  const h = gambarAi('kucing astronot');
  assert.equal(h.url,
    'https://image.pollinations.ai/prompt/kucing%20astronot?width=1024&height=1024&nologo=true');
  assert.equal(h.prompt, 'kucing astronot');
  assert.match(h.teks, /🎨 \*Gambar AI\*/);
  assert.match(h.teks, /◉ Prompt : kucing astronot/);
  assert.match(h.teks, /Tips: sebutkan gaya/);
});

test('gambarAi: karakter khusus di-encode; prompt terlalu pendek/panjang → Error', () => {
  assert.equal(gambarAi('a&b c').url,
    'https://image.pollinations.ai/prompt/a%26b%20c?width=1024&height=1024&nologo=true');
  assert.equal(PROMPT_MIN, 3);
  assert.equal(PROMPT_MAKS, 500);
  assert.throws(() => gambarAi('ab'), /Prompt harus 3-500 karakter/);
  assert.throws(() => gambarAi('x'.repeat(501)), /Prompt harus 3-500 karakter/);
  assert.doesNotThrow(() => gambarAi('x'.repeat(500)));
});

// --- #47 aiChat ---

test('aiChat: jawaban teks polos + disclaimer; prompt ter-encode di URL', async () => {
  const m = buatFetch({ 'text.pollinations.ai': res200('Nasi goreng dibuat dengan bawang putih.') });
  const h = await aiChat('cara membuat nasi goreng?', { fetchImpl: m.impl });
  assert.equal(m.panggilan[0].url,
    'https://text.pollinations.ai/cara%20membuat%20nasi%20goreng%3F');
  assert.equal(h.jawaban, 'Nasi goreng dibuat dengan bawang putih.');
  assert.equal(h.disclaimer, 'AI bisa keliru, verifikasi info penting.');
  assert.match(h.teks, /🤖 \*AI Chat\*/);
  assert.match(h.teks, /◉ Tanya : cara membuat nasi goreng\?/);
  assert.match(h.teks, /_AI bisa keliru, verifikasi info penting\._/);
});

test('aiChat: jawaban lebih dari 1500 char dipotong tepat 1500 termasuk elipsis', async () => {
  const m = buatFetch({ 'text.pollinations.ai': res200('a'.repeat(2000)) });
  const h = await aiChat('tanya panjang', { fetchImpl: m.impl });
  assert.equal(MAKS_JAWABAN, 1500);
  assert.equal(h.jawaban.length, 1500);
  assert.ok(h.jawaban.endsWith('…'));
  assert.match(h.teks, /◉ Jawab : a{1499}…/);
});

test('aiChat: endpoint 500 dan jawaban kosong → Error graceful', async () => {
  const m = buatFetch({ 'text.pollinations.ai': resStatus(500) });
  await assert.rejects(aiChat('halo', { fetchImpl: m.impl }),
    /Layanan AI Chat sedang tidak bisa dihubungi/);
  const kosong = buatFetch({ 'text.pollinations.ai': res200('   ') });
  await assert.rejects(aiChat('halo', { fetchImpl: kosong.impl }),
    /Layanan AI Chat sedang tidak bisa dihubungi/);
  await assert.rejects(aiChat('', { fetchImpl: m.impl }), /Pertanyaan wajib diisi/);
});
