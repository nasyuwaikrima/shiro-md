// Test fitur berita: parser RSS murni string ops, bank sumber nasional, tech,
// esports, daerah, pengumuman pemerintah, hiburan, cek fakta turnbackhoax, dan
// Wayback Machine. Semua test inject mock fetch — tanpa jaringan nyata.
// Mock memakai dua bentuk: new Response(xml, { status: 200 }) dan objek polos
// { ok, status, text, json } seperti balasan fetch sungguhan.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  BANK_DAERAH,
  BANK_SUMBER,
  DISCLAIMER_CEK_FAKTA,
  MAX_ITEM,
  beritaDaerah,
  beritaEsports,
  beritaHiburan,
  beritaTech,
  beritaTerbaru,
  cekFakta,
  parseRss,
  pengumumanGov,
  waybackCari,
} from '../../src/lib/berita.js';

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

/** Balasan berupa Response sungguhan. @param {string} xml @returns {() => Response} */
const rssRes = (xml) => () => new Response(xml, { status: 200 });

/** Balasan objek polos ala fetch tanpa kelas Response. @param {string} xml @returns {() => any} */
const objRes = (xml) => () => ({ ok: true, status: 200, text: async () => xml });

/** Susun feed RSS contoh: [judul, pubDate, ringkas, link] per item. @param {any[]} items @returns {string} */
const feedRss = (items) => `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0"><channel><title>Contoh Feed</title>
${items.map(([judul, pub, ringkas, link]) => `<item><title>${judul}</title><pubDate>${pub}</pubDate><description><![CDATA[${ringkas}]]></description><link>${link}</link></item>`).join('\n')}
</channel></rss>`;

const ITEM_DUA = [
  ['Pemerintah umumkan kebijakan ekonomi baru', 'Tue, 30 Dec 2025 09:00:00 +0700', 'Pemerintah memastikan <b>distribusi</b> bahan pangan aman.', 'https://contoh.id/berita/1'],
  ['Harga BBM &amp; kualitas udara jadi perhatian', 'Tue, 30 Dec 2025 02:00:00 +0000', 'Harga &lt;b&gt;BBM&lt;/b&gt; ditinjau setelah kajian tim.', 'https://contoh.id/berita/2'],
];

test('parseRss: pecah item, CDATA, tag HTML, entitas, dan field utama', () => {
  const daftar = parseRss(feedRss(ITEM_DUA));
  assert.equal(daftar.length, 2);
  assert.equal(daftar[0].judul, 'Pemerintah umumkan kebijakan ekonomi baru');
  assert.equal(daftar[0].ringkas, 'Pemerintah memastikan distribusi bahan pangan aman.');
  assert.equal(daftar[0].link, 'https://contoh.id/berita/1');
  assert.equal(daftar[0].tanggal, '30-12-2025 09.00');
  assert.equal(daftar[1].judul, 'Harga BBM & kualitas udara jadi perhatian', 'entitas &amp; di-decode');
  assert.equal(daftar[1].ringkas, 'Harga BBM ditinjau setelah kajian tim.', 'tag hasil decode &lt;b&gt; ikut dibuang');
  assert.equal(daftar[1].tanggal, '30-12-2025 09.00', '02.00 UTC = 09.00 WIB');
});

test('parseRss: pubDate tak terbaca dan description kosong tetap aman', () => {
  const daftar = parseRss(feedRss([['Judul tanpa tanggal', 'bukan tanggal', '', 'https://contoh.id/x']]));
  assert.equal(daftar[0].tanggal, 'bukan tanggal', 'string mentah dikembalikan apa adanya');
  assert.equal(daftar[0].ringkas, '');
});

test('bank sumber & daerah: pilihan siap pakai untuk bantuan command', () => {
  assert.ok(Object.keys(BANK_SUMBER).length >= 5);
  assert.ok(Object.keys(BANK_DAERAH).length >= 6);
  for (const kota of ['jogja', 'surabaya', 'medan', 'makassar', 'semarang', 'bandung']) {
    assert.ok(BANK_DAERAH[kota], `kota ${kota} ada di bank`);
  }
});

test('beritaTerbaru: default antara, 2 item terurai, teks berformat bullet', async () => {
  const m = buatFetch({ 'antaranews.com/rss/terkini.xml': rssRes(feedRss(ITEM_DUA)) });
  const hasil = await beritaTerbaru(undefined, { fetchImpl: m.impl });
  assert.equal(hasil.sumber, 'antara');
  assert.equal(hasil.nama, 'Antara News');
  assert.equal(hasil.jumlah, 2);
  assert.match(hasil.teks, /📰 \*Berita Terkini\*/);
  assert.match(hasil.teks, /◉ Sumber : Antara News/);
  assert.match(hasil.teks, /◉ 1\. \*Pemerintah umumkan kebijakan ekonomi baru\*/);
  assert.match(hasil.teks, /30-12-2025 09\.00/);
  assert.match(hasil.teks, /https:\/\/contoh\.id\/berita\/2/);
  assert.equal(m.panggilan[0], 'https://www.antaranews.com/rss/terkini.xml');
});

test('beritaTerbaru: pilih sumber kompas, jumlah dibatasi 1', async () => {
  const m = buatFetch({ 'news.google.com': rssRes(feedRss(ITEM_DUA)) });
  const hasil = await beritaTerbaru('kompas', { jumlah: 1, fetchImpl: m.impl });
  assert.equal(hasil.jumlah, 1);
  assert.equal(hasil.daftar[0].judul, 'Pemerintah umumkan kebijakan ekonomi baru');
  assert.ok(m.panggilan[0].includes('news.google.com'), 'feed kompas via Google News');
});

test('beritaTerbaru: alias cnnindonesia dan sumber tak dikenal ditolak', async () => {
  const m = buatFetch({ 'cnnindonesia.com/rss': objRes(feedRss(ITEM_DUA)) });
  const hasil = await beritaTerbaru('CNNIndonesia', { fetchImpl: m.impl });
  assert.equal(hasil.sumber, 'cnn');
  assert.equal(hasil.nama, 'CNN Indonesia');
  await assert.rejects(
    beritaTerbaru('kompasgelap', { fetchImpl: m.impl }),
    /Sumber "kompasgelap" tidak dikenal/,
  );
});

test('beritaTerbaru: opsi boleh jadi argumen pertama', async () => {
  const m = buatFetch({ 'antaranews.com': rssRes(feedRss(ITEM_DUA)) });
  const hasil = await beritaTerbaru({ jumlah: 1, fetchImpl: m.impl });
  assert.equal(hasil.jumlah, 1);
});

test('beritaTerbaru: jumlah 0 atau bukan angka dipatok ke batas wajar', async () => {
  const m = buatFetch({ 'antaranews.com': rssRes(feedRss(ITEM_DUA)) });
  assert.equal((await beritaTerbaru('antara', { jumlah: 0, fetchImpl: m.impl })).jumlah, 1);
  assert.equal((await beritaTerbaru('antara', { jumlah: 'bukan angka', fetchImpl: m.impl })).jumlah, 2, 'default 5, feed hanya 2 item');
});

test('beritaTerbaru: status 500 → Error Indonesia', async () => {
  const m = buatFetch({ 'rss.detik.com': () => new Response('ups', { status: 500 }) });
  await assert.rejects(
    beritaTerbaru('detik', { fetchImpl: m.impl }),
    /Layanan Detik\.com sedang tidak bisa dihubungi, coba lagi nanti\./,
  );
});

test('beritaTerbaru: body tanpa item → Error', async () => {
  const m = buatFetch({ 'rss.tempo.co': objRes('<html><body>gwibaww</body></html>') });
  await assert.rejects(
    beritaTerbaru('tempo', { fetchImpl: m.impl }),
    /Layanan Tempo\.co sedang tidak bisa dihubungi/,
  );
});

test('beritaTerbaru: fetch melempar (jaringan mati) → Error Indonesia', async () => {
  const m = buatFetch({
    'antaranews.com': () => {
      throw new Error('ECONNREFUSED');
    },
  });
  await assert.rejects(
    beritaTerbaru('antara', { fetchImpl: m.impl }),
    /Layanan Antara News sedang tidak bisa dihubungi/,
  );
});

test('beritaTerbaru: jumlah dipatok maksimal 10 dan ringkas dipotong 300 karakter', async () => {
  const banyak = [];
  for (let i = 1; i <= 15; i++) {
    banyak.push([`Berita nomor ${i}`, 'Tue, 30 Dec 2025 09:00:00 +0700', 'a'.repeat(500), `https://contoh.id/${i}`]);
  }
  const m = buatFetch({ 'antaranews.com': rssRes(feedRss(banyak)) });
  const hasil = await beritaTerbaru('antara', { jumlah: 99, fetchImpl: m.impl });
  assert.equal(hasil.jumlah, MAX_ITEM);
  assert.equal(hasil.daftar.length, 10);
  assert.equal(hasil.daftar[0].ringkas.length, 300);
  assert.ok(hasil.daftar[0].ringkas.endsWith('…'));
  assert.equal(hasil.daftar[0].judul, 'Berita nomor 1');
});

test('beritaTech: feed pertama (Antara Tekno) berhasil dipakai tanpa fallback', async () => {
  const m = buatFetch({ 'tekno.xml': rssRes(feedRss(ITEM_DUA)) });
  const hasil = await beritaTech({ fetchImpl: m.impl });
  assert.equal(hasil.sumber, 'teknologi');
  assert.equal(hasil.nama, 'Antara Tekno');
  assert.equal(hasil.jumlah, 2);
  assert.equal(m.panggilan.length, 1);
});

test('beritaTech: feed pertama 500 → fallback ke DetikInet', async () => {
  const m = buatFetch({
    'tekno.xml': () => new Response('ups', { status: 500 }),
    'rss.detik.com': rssRes(feedRss(ITEM_DUA)),
  });
  const hasil = await beritaTech({ fetchImpl: m.impl });
  assert.equal(hasil.nama, 'DetikInet');
  assert.equal(m.panggilan.length, 2);
});

test('beritaTech: semua feed gagal → Error layanan terakhir', async () => {
  const gagal = () => new Response('ups', { status: 503 });
  const m = buatFetch({
    'tekno.xml': gagal,
    'rss.detik.com': gagal,
    'cnnindonesia.com/teknologi': gagal,
  });
  await assert.rejects(
    beritaTech({ fetchImpl: m.impl }),
    /Layanan CNN Indonesia Teknologi sedang tidak bisa dihubungi/,
  );
});

test('beritaEsports: hanya artikel berbau game yang lolos saringan', async () => {
  const campur = [
    ['Tim Esports Indonesia juara Mobile Legends dunia', 'Tue, 30 Dec 2025 09:00:00 +0700', 'Pertandingan final digetarkan MLBB.', 'https://contoh.id/e/1'],
    ['Turnamen Valorant regional digelar akhir bulan', 'Tue, 30 Dec 2025 09:01:00 +0700', '12 tim nasional bertanding.', 'https://contoh.id/e/2'],
    ['Kenaikan harga bawang merah mulai terkendali', 'Tue, 30 Dec 2025 09:02:00 +0700', 'Pasar rakyat tenang kembali.', 'https://contoh.id/e/3'],
  ];
  const m = buatFetch({ 'tekno.xml': rssRes(feedRss(campur)) });
  const hasil = await beritaEsports({ fetchImpl: m.impl });
  assert.equal(hasil.sumber, 'esports');
  assert.equal(hasil.jumlah, 2);
  assert.equal(hasil.daftar[0].judul, 'Tim Esports Indonesia juara Mobile Legends dunia');
  assert.match(hasil.teks, /Berita Esports & Game/);
});

test('beritaEsports: tidak ada yang cocok → daftar kosong dengan catatan, bukan error', async () => {
  const m = buatFetch({ 'tekno.xml': rssRes(feedRss(ITEM_DUA)) });
  const hasil = await beritaEsports({ fetchImpl: m.impl });
  assert.equal(hasil.jumlah, 0);
  assert.deepEqual(hasil.daftar, []);
  assert.match(hasil.teks, /Hasil saringan kata kunci game/);
});

test('beritaDaerah: surabaya memakai feed Antara Jatim', async () => {
  const m = buatFetch({ 'surabaya.antaranews.com': rssRes(feedRss(ITEM_DUA)) });
  const hasil = await beritaDaerah('Surabaya', { fetchImpl: m.impl });
  assert.equal(hasil.sumber, 'daerah');
  assert.match(hasil.teks, /Berita Daerah Surabaya/);
  assert.match(hasil.teks, /Antara Jatim/);
  assert.equal(m.panggilan[0], 'https://surabaya.antaranews.com/rss/terkini.xml');
});

test('beritaDaerah: default jogja, alias yogyakarta, kota tak dikenal ditolak', async () => {
  const m = buatFetch({ 'jogja.antaranews.com': rssRes(feedRss(ITEM_DUA)) });
  const bawaan = await beritaDaerah(undefined, { fetchImpl: m.impl });
  assert.match(bawaan.teks, /Berita Daerah Jogja/);
  const alias = await beritaDaerah('Yogyakarta', { fetchImpl: m.impl });
  assert.equal(alias.nama, 'Antara Jogja (Jogja)');
  assert.equal(m.panggilan.length, 2);
  await assert.rejects(
    beritaDaerah('kalimantanelok', { fetchImpl: m.impl }),
    /Kota "kalimantanelok" tidak dikenal/,
  );
});

test('beritaDaerah: feed kota gagal → Error Indonesia', async () => {
  const m = buatFetch({ 'medan.antaranews.com': () => new Response('ups', { status: 500 }) });
  await assert.rejects(
    beritaDaerah('medan', { fetchImpl: m.impl }),
    /Layanan Antara Sumut sedang tidak bisa dihubungi/,
  );
});

test('pengumumanGov: feed resmi Setkab dipakai dan item terurai', async () => {
  const gov = [
    ['Presiden resmikan jembatan baru', 'Tue, 30 Dec 2025 09:00:00 +0700', 'Kabinet memantau pembangunan.', 'https://setkab.go.id/a/1'],
    ['Instruksi Presiden soal energi', 'Tue, 30 Dec 2025 08:00:00 +0700', 'Instruksi ditandatangani.', 'https://setkab.go.id/a/2'],
  ];
  const m = buatFetch({ 'setkab.go.id': rssRes(feedRss(gov)) });
  const hasil = await pengumumanGov({ fetchImpl: m.impl });
  assert.equal(hasil.sumber, 'pemerintah');
  assert.equal(hasil.nama, 'Sekretariat Kabinet RI');
  assert.equal(hasil.jumlah, 2);
  assert.match(hasil.teks, /Pengumuman Pemerintah/);
  assert.match(hasil.teks, /◉ 2\. \*Instruksi Presiden soal energi\*/);
});

test('pengumumanGov: Setkab gagal → fallback Google News kanal go.id', async () => {
  const m = buatFetch({
    'setkab.go.id': () => new Response('ups', { status: 500 }),
    'news.google.com': objRes(feedRss(ITEM_DUA)),
  });
  const hasil = await pengumumanGov({ fetchImpl: m.impl });
  assert.equal(hasil.nama, 'Google News kanal go.id');
  assert.equal(m.panggilan.length, 2);
});

test('beritaHiburan: feed hiburan pertama terpakai', async () => {
  const m = buatFetch({ 'hiburan.xml': rssRes(feedRss(ITEM_DUA)) });
  const hasil = await beritaHiburan({ fetchImpl: m.impl });
  assert.equal(hasil.sumber, 'hiburan');
  assert.equal(hasil.nama, 'Antara Hiburan');
  assert.equal(hasil.jumlah, 2);
  assert.match(hasil.teks, /Berita Hiburan & Showbiz/);
});

test('cekFakta: saring kata kunci, label dari judul, disclaimer cekfakta.com', async () => {
  const tbh = [
    ['[Salah] Klaim vaksin menyebabkan kematian massal beredar luas', 'Tue, 30 Dec 2025 09:00:00 +0700', 'Artikel menelusuri asal klaim vaksin.', 'https://turnbackhoax.id/a/1'],
    ['[Fakta] Pemerintah konfirmasi kuota vaksin aman', 'Tue, 30 Dec 2025 09:01:00 +0700', 'Konfirmasi dari lembaga resmi.', 'https://turnbackhoax.id/a/2'],
    ['Video pertandingan bola dipalsukan warganet', 'Tue, 30 Dec 2025 09:02:00 +0700', 'Rekaman pertandingan lama.', 'https://turnbackhoax.id/a/3'],
  ];
  const m = buatFetch({ 'turnbackhoax.id': rssRes(feedRss(tbh)) });
  const hasil = await cekFakta('vaksin', { fetchImpl: m.impl });
  assert.equal(hasil.kataKunci, 'vaksin');
  assert.equal(hasil.sumber, 'turnbackhoax');
  assert.equal(hasil.jumlah, 2);
  assert.equal(hasil.daftar[0].label, 'SALAH', 'label dari [Salah] di judul');
  assert.equal(hasil.daftar[1].label, 'FAKTA');
  assert.ok(hasil.daftar[0].judul.startsWith('[Salah]'), 'judul asli tetap utuh di data');
  assert.match(hasil.teks, /Cek Fakta "vaksin"/);
  assert.match(hasil.teks, /label: SALAH/);
  assert.match(hasil.teks, /cekfakta\.com/);
  assert.ok(hasil.teks.includes(DISCLAIMER_CEK_FAKTA));
});

test('cekFakta: kata kunci tanpa hasil dan kata kunci kosong ditolak', async () => {
  const m = buatFetch({ 'turnbackhoax.id': rssRes(feedRss(ITEM_DUA)) });
  const hasil = await cekFakta('meteor', { fetchImpl: m.impl });
  assert.equal(hasil.jumlah, 0);
  assert.deepEqual(hasil.daftar, []);
  assert.match(hasil.teks, /Tidak ada artikel cek fakta yang cocok/);
  assert.match(hasil.teks, /cekfakta\.com/);
  await assert.rejects(cekFakta('', { fetchImpl: m.impl }), /Kata kunci wajib diisi/);
});

test('waybackCari: snapshot terdekat terbaca dari JSON API', async () => {
  const data = {
    archived_snapshots: {
      closest: {
        url: 'http://web.archive.org/web/20251230120000/https://contoh.id/satu',
        timestamp: '20251230120000',
        status: '200',
      },
    },
  };
  const m = buatFetch({
    'archive.org/wayback/available': () => ({
      ok: true,
      status: 200,
      text: async () => JSON.stringify(data),
      json: async () => data,
    }),
  });
  const hasil = await waybackCari('contoh.id/satu', { fetchImpl: m.impl });
  assert.equal(hasil.tersedia, true);
  assert.equal(hasil.arsip, 'http://web.archive.org/web/20251230120000/https://contoh.id/satu');
  assert.equal(hasil.timestamp, '20251230120000');
  assert.equal(hasil.status, '200');
  assert.equal(hasil.waktu, '2025-12-30 12.00');
  assert.match(hasil.teks, /Arsip Wayback Machine/);
  assert.match(hasil.teks, /◉ Waktu : 2025-12-30 12\.00/);
  assert.ok(m.panggilan[0].includes('url=https%3A%2F%2Fcontoh.id%2Fsatu'), 'URL dienkode pada query API');
});

test('waybackCari: tanpa arsip, body rusak, status 500, dan URL kosong', async () => {
  const tanpaArsip = buatFetch({
    'archive.org': () => ({
      ok: true,
      status: 200,
      text: async () => '{"archived_snapshots":{}}',
      json: async () => ({ archived_snapshots: {} }),
    }),
  });
  const kosong = await waybackCari('contoh.id/kosong', { fetchImpl: tanpaArsip.impl });
  assert.equal(kosong.tersedia, false);
  assert.equal(kosong.arsip, null);
  assert.match(kosong.teks, /Belum ada arsip/);

  const rusak = buatFetch({ 'archive.org': () => ({ ok: true, status: 200, text: async () => 'gwibaww' }) });
  await assert.rejects(
    waybackCari('contoh.id/rusak', { fetchImpl: rusak.impl }),
    /Layanan Wayback Machine sedang tidak bisa dihubungi/,
  );

  const mati = buatFetch({ 'archive.org': () => new Response('ups', { status: 500 }) });
  await assert.rejects(waybackCari('contoh.id/mati', { fetchImpl: mati.impl }), /Layanan Wayback Machine/);

  await assert.rejects(
    waybackCari('', { fetchImpl: async () => new Response('{}', { status: 200 }) }),
    /URL wajib diisi/,
  );
});
