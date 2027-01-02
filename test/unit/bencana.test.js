// Test fitur bencana & cuaca (bencana.js): gempa terkini BMKG, gempa global
// USGS, parser peringatan dini, status vulkanik, banjir PetaBencana, hotspot
// karhutla, panduan pemadaman PLN, cuaca 7 hari & kualitas udara Open-Meteo.
// Semua fetch di-mock lewat opts.fetchImpl — tanpa jaringan.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as bencana from '../../src/lib/bencana.js';

/** @param {any} obj @param {number} [status] */
const resJson = (obj, status = 200) => ({ ok: status >= 200 && status < 300, status, text: async () => JSON.stringify(obj) });
/** @param {string} body @param {number} [status] */
const resText = (body, status = 200) => ({ ok: status >= 200 && status < 300, status, text: async () => body });

test('gempaTerkini: mock XML-ish BMKG → field lengkap + peta Google Maps', async () => {
  const xml = `<?xml version="1.0" encoding="UTF-8"?><Infogempa><gempa>
    <Tanggal>02 Januari 2026</Tanggal><Jam>10:23:45 WIB</Jam>
    <Lintang>6.10 LS</Lintang><Bujur>106.50 BT</Bujur>
    <Magnitude>5.1</Magnitude><Kedalaman>10 km</Kedalaman>
    <Wilayah>Pusat gempa di darat 12 km barat daya Sukabumi</Wilayah>
    <Potensi>Tidak berpotensi TSUNAMI</Potensi><Dirasakan>(Skala III) Sukabumi</Dirasakan>
  </gempa></Infogempa>`;
  let kena = '';
  const hasil = await bencana.gempaTerkini({ fetchImpl: async (url) => { kena = String(url); return resText(xml); } });
  assert.equal(kena, 'https://data.bmkg.go.id/DataMKG/TEWS/autogempa.json');
  assert.equal(hasil.sumber, 'BMKG');
  assert.equal(hasil.tanggal, '02 Januari 2026');
  assert.equal(hasil.magnitude, '5.1');
  assert.equal(hasil.kedalaman, '10 km');
  assert.ok(hasil.wilayah.includes('Sukabumi'));
  assert.equal(hasil.potensi, 'Tidak berpotensi TSUNAMI');
  assert.ok(Math.abs(hasil.lat + 6.1) < 1e-9, 'lintang LS jadi negatif');
  assert.ok(Math.abs(hasil.lon - 106.5) < 1e-9);
  assert.equal(hasil.peta, 'https://maps.google.com/?q=-6.1,106.5');
  assert.ok(hasil.teks.includes('◉'));
  assert.ok(hasil.teks.includes('10:23:45 WIB'));
});

test('gempaTerkini: body JSON resmi (Infogempa.gempa) juga terbaca', async () => {
  const json = { Infogempa: { gempa: {
    Tanggal: '01 Januari 2026', Jam: '05:00:10 WIB', Coordinates: '-2.95,140.25',
    Lintang: '2.95 LS', Bujur: '140.25 BT', Magnitude: '4.8', Kedalaman: '32 km',
    Wilayah: 'Pusat gempa di laut 90 km barat daya Jayapura',
    Potensi: 'Tidak berpotensi TSUNAMI', Dirasakan: '-',
  } } };
  const hasil = await bencana.gempaTerkini({ fetchImpl: async () => resJson(json) });
  assert.equal(hasil.lat, -2.95);
  assert.equal(hasil.lon, 140.25);
  assert.equal(hasil.magnitude, '4.8');
  assert.equal(hasil.kedalaman, '32 km');
});

test('gempaGlobal: 12 fitur USGS → maks 10, urut terbaru', async () => {
  const features = [];
  for (let i = 0; i < 12; i++) {
    features.push({
      properties: { place: `Tempat ${i}`, mag: 4.5 + i / 10, time: Date.UTC(2026, 0, 1, i) },
      geometry: { coordinates: [100 + i, -1 - i, 10 + i] },
    });
  }
  const hasil = await bencana.gempaGlobal({ fetchImpl: async () => resJson({ features }) });
  assert.equal(hasil.sumber, 'USGS');
  assert.equal(hasil.jumlah, 10);
  assert.equal(hasil.total, 12);
  assert.equal(hasil.gempa[0].tempat, 'Tempat 11', 'terbaru duluan');
  assert.equal(hasil.gempa[0].lat, -12);
  assert.equal(hasil.gempa[0].lon, 111);
  assert.equal(hasil.gempa[0].kedalamanKm, 21);
  assert.ok(hasil.gempa[0].waktu.includes('WIB'));
  assert.ok(hasil.gempa[9].tempat === 'Tempat 2');
  assert.ok(hasil.teks.includes('Tempat 11'));
});

test('parsePeringatan: blok <Warning> → tanggal/jenis/area/level, toleran lowercase', () => {
  const xml = '<Report><Warning id="1"><IssueDateTime>2026-01-02T06:00:00</IssueDateTime>' +
    '<WarningType>Hujan Lebat</WarningType><AreaDesc>Jakarta, Bogor</AreaDesc><Severity>Siaga</Severity></Warning>' +
    '<warning><tanggal>02-01-2026</tanggal><jenis>Angin Kencang</jenis><area>Jawa Timur</area></warning></Report>';
  const hasil = bencana.parsePeringatan(xml);
  assert.equal(hasil.length, 2);
  assert.equal(hasil[0].tanggal, '2026-01-02T06:00:00');
  assert.equal(hasil[0].jenis, 'Hujan Lebat');
  assert.equal(hasil[0].area, 'Jakarta, Bogor');
  assert.equal(hasil[0].level, 'Siaga');
  assert.equal(hasil[1].jenis, 'Angin Kencang');
  assert.equal(hasil[1].area, 'Jawa Timur');
  assert.equal(bencana.parsePeringatan('').length, 0);
});

test('peringatanCuaca: ada peringatan → ada + bullets + disclaimer bmkg.go.id', async () => {
  const xml = '<Warnings><Warning><IssueDateTime>02-01-2026 06:00</IssueDateTime>' +
    '<WarningType>Hujan Lebat</WarningType><Area>Jakarta, Depok</Area><Severity>Siaga</Severity></Warning></Warnings>';
  let kena = '';
  const hasil = await bencana.peringatanCuaca({ fetchImpl: async (url) => { kena = String(url); return resText(xml); } });
  assert.equal(kena, 'https://data.bmkg.go.id/DataMKG/TEWS/peringatandini.xml');
  assert.equal(hasil.ada, true);
  assert.equal(hasil.jumlah, 1);
  assert.ok(hasil.teks.includes('Hujan Lebat'));
  assert.ok(hasil.teks.includes('Jakarta, Depok'));
  assert.ok(hasil.teks.includes('bmkg.go.id'));
});

test('peringatanCuaca: kosong → pesan tidak ada peringatan aktif', async () => {
  const hasil = await bencana.peringatanCuaca({ fetchImpl: async () => resText('<Warnings></Warnings>') });
  assert.equal(hasil.ada, false);
  assert.equal(hasil.jumlah, 0);
  assert.ok(hasil.teks.includes('Tidak ada peringatan dini cuaca aktif'));
  assert.ok(hasil.teks.includes('bmkg.go.id'));
});

test('statusVulkanik: semua 8 gunung dari bank statis + tanggal data + disclaimer', async () => {
  const hasil = await bencana.statusVulkanik(undefined, {});
  assert.equal(hasil.jumlah, 8);
  const nama = hasil.gunung.map((g) => g.nama).join('|');
  for (const g of ['Merapi', 'Semeru', 'Sinabung', 'Agung', 'Raung', 'Krakatau', 'Marapi', 'Ruang']) {
    assert.ok(nama.includes(g), `bank harus ada ${g}`);
  }
  assert.ok(hasil.tanggalData.includes('Desember'));
  assert.ok(hasil.teks.includes('magma.esdm.go.id'));
});

test('statusVulkanik: cari gunung, alias anak krakatau, tak dikenal → error daftar', async () => {
  const m = await bencana.statusVulkanik('Gunung Merapi');
  assert.equal(m.nama, 'Merapi');
  assert.equal(m.status, 'Siaga');
  assert.equal(m.level, 'Level III (Siaga)');
  const k = await bencana.statusVulkanik('anak krakatau');
  assert.ok(k.nama.includes('Krakatau'));
  assert.ok(String(k.status).length > 0);
  await assert.rejects(
    () => bencana.statusVulkanik('ngawur'),
    /tidak ada di bank data.*Merapi/s,
  );
});

test('statusVulkanik: endpoint kustom dipakai; status 500 → error layanan', async () => {
  const hasil = await bencana.statusVulkanik('merapi', {
    endpoint: 'https://contoh.id/vulkanik.json',
    fetchImpl: async (url) => {
      assert.equal(url, 'https://contoh.id/vulkanik.json');
      return resJson({ gunung: [{ nama: 'Merapi', provinsi: 'DIY', level: 'Level II (Waspada)', status: 'Waspada' }] });
    },
  });
  assert.equal(hasil.status, 'Waspada');
  assert.ok(String(hasil.sumber).includes('kustom'));
  await assert.rejects(
    () => bencana.statusVulkanik('merapi', { endpoint: 'https://contoh.id/x.json', fetchImpl: async () => resText('err', 500) }),
    /Layanan status vulkanik sedang tidak bisa dihubungi, coba lagi nanti\./,
  );
});

test('banjirKota: jakarta → city=jbd, area + statusTeks + hitungan terdampak', async () => {
  let kena = '';
  const fetchImpl = async (url) => {
    kena = String(url);
    return resJson({ statusCode: 200, result: { type: 'FeatureCollection', features: [
      { geometry: {}, properties: { area_name: 'Kebayoran Baru', parent_name: 'Jakarta Selatan', state: 4, last_updated: '2026-01-02T07:00:00+07:00' } },
      { geometry: {}, properties: { area_name: 'Cempaka Putih', parent_name: 'Jakarta Pusat', state: 1, last_updated: '2026-01-02T07:00:00+07:00' } },
    ] } });
  };
  const hasil = await bencana.banjirKota('jakarta', { fetchImpl });
  assert.equal(kena, 'https://data.petabencana.id/floods?city=jbd');
  assert.equal(hasil.kota, 'Jakarta');
  assert.equal(hasil.kode, 'jbd');
  assert.equal(hasil.jumlahArea, 2);
  assert.equal(hasil.terdampak, 1);
  assert.equal(hasil.area[0].statusTeks, 'Banjir sedang');
  assert.ok(hasil.teks.includes('Kebayoran Baru'));
});

test('banjirKota: tanpa laporan → pesan kosong; kota tak didukung → error + daftar', async () => {
  const kosong = await bencana.banjirKota('surabaya', { fetchImpl: async () => resJson({ result: { features: [] } }) });
  assert.equal(kosong.kode, 'sby');
  assert.equal(kosong.terdampak, 0);
  assert.ok(kosong.teks.includes('Tidak ada laporan banjir'));
  await assert.rejects(() => bencana.banjirKota('medan'), /tidak didukung.*Tangerang/s);
  await assert.rejects(() => bencana.banjirKota(''), /tidak didukung.*Jakarta/s);
});

test('parseHotspot: CSV kolom lat,lon,confidence,datetime; header & baris rusak dilewati', () => {
  const csv = 'lat,lon,confidence,datetime\n-1.23,102.45,90,2025-09-01 02:00\n0.5,101.2,55,2025-09-01 02:30\nrusak,102.3,80,x\n';
  const hasil = bencana.parseHotspot(csv);
  assert.equal(hasil.length, 2);
  assert.deepEqual([hasil[0].lat, hasil[0].lon, hasil[0].confidence], [-1.23, 102.45, 90]);
  assert.equal(hasil[0].datetime, '2025-09-01 02:00');
  assert.equal(hasil[1].confidence, 55);
  assert.equal(bencana.parseHotspot('lat,lon\n').length, 0);
});

test('hotspot: endpoint kustom CSV → ringkasan jumlah + confidence tinggi', async () => {
  const csv = 'lat,lon,confidence,datetime\n-1.2,102.4,90,2025-09-01 02:00\n-2.2,103.4,85,2025-09-01 02:10\n-3.2,104.4,60,2025-09-01 02:20\n';
  const hasil = await bencana.hotspot({ endpoint: 'https://contoh.id/hotspot.csv', fetchImpl: async () => resText(csv) });
  assert.equal(hasil.sumber, 'https://contoh.id/hotspot.csv');
  assert.equal(hasil.jumlah, 3);
  assert.equal(hasil.kepercayaanTinggi, 2);
  assert.ok(hasil.teks.includes('LAPAN'));
});

test('hotspot: tanpa endpoint → bank contoh statis dengan label jujur', async () => {
  const hasil = await bencana.hotspot({});
  assert.equal(hasil.sumber, 'bank contoh statis');
  assert.ok(hasil.provinsi.length >= 3);
  assert.ok(hasil.teks.includes('contoh'));
  assert.ok(hasil.teks.includes('CONTOH STATIS'));
  assert.ok(hasil.teks.includes('LAPAN'));
});

test('pemadamanCari: panduan statis + area cocok; endpoint kustom jadwal', async () => {
  const a = await bencana.pemadamanCari('jakarta selatan');
  assert.equal(a.jadwal.length, 1);
  assert.equal(a.jadwal[0].wilayah, 'Jakarta');
  assert.ok(a.teks.includes('BUKAN jadwal pemadaman resmi'));
  assert.ok(a.teks.includes('123'));
  const b = await bencana.pemadamanCari();
  assert.equal(b.jadwal.length, 5, 'tanpa area → semua contoh wilayah');
  const c = await bencana.pemadamanCari('semarang', {
    endpoint: 'https://contoh.id/pln.json',
    fetchImpl: async () => resJson({ jadwal: [{ wilayah: 'Semarang Timur', tanggal: '2026-01-05', jam: '09.00-14.00', keterangan: 'pemeliharaan' }] }),
  });
  assert.ok(String(c.sumber).includes('kustom'));
  assert.ok(c.teks.includes('Semarang Timur'));
  assert.ok(c.teks.includes('09.00-14.00'));
});

test('cuacaDetail: dua fetch (geocoding + forecast), 7 hari + terjemahan kode cuaca', async () => {
  const waktu = ['2026-02-02', '2026-02-03', '2026-02-04', '2026-02-05', '2026-02-06', '2026-02-07', '2026-02-08', '2026-02-09'];
  const kode = [0, 3, 45, 61, 80, 95, 99, 1];
  const prakiraan = {
    time: waktu,
    temperature_2m_max: waktu.map(() => 32),
    temperature_2m_min: waktu.map(() => 24),
    precipitation_sum: waktu.map(() => 2.5),
    weathercode: kode,
  };
  const kena = [];
  const fetchImpl = async (url) => {
    kena.push(String(url));
    if (String(url).includes('geocoding-api.open-meteo.com')) {
      return resJson({ results: [{ name: 'Yogyakarta', latitude: -7.8, longitude: 110.37, admin1: 'DI Yogyakarta', country: 'Indonesia' }] });
    }
    if (String(url).includes('api.open-meteo.com/v1/forecast')) return resJson({ daily: prakiraan });
    throw new Error(`URL tak terduga: ${url}`);
  };
  const hasil = await bencana.cuacaDetail('Yogyakarta', { fetchImpl });
  assert.ok(kena[0].includes('geocoding-api.open-meteo.com'));
  assert.ok(kena[1].includes('api.open-meteo.com/v1/forecast'));
  assert.ok(kena[1].includes('latitude=-7.8'));
  assert.ok(kena[1].includes('timezone=Asia%2FJakarta'));
  assert.equal(hasil.lokasi, 'Yogyakarta');
  assert.equal(hasil.wilayah, 'DI Yogyakarta, Indonesia');
  assert.equal(hasil.prakiraan.length, 7, 'maks 7 hari dari 8');
  const teksKode = hasil.prakiraan.map((p) => p.cuaca);
  assert.deepEqual(teksKode, ['Cerah', 'Cerah berawan', 'Berkabut', 'Gerimis', 'Hujan lebat', 'Badai petir', 'Badai petir']);
  assert.equal(hasil.prakiraan[0].namaHari, 'Senin', '2026-02-02 jatuh Senin');
  assert.equal(hasil.prakiraan[0].tMaks, 32);
  assert.equal(hasil.prakiraan[0].hujanMm, 2.5);
  assert.ok(hasil.teks.includes('24-32°C'));
});

test('cuacaDetail: lokasi tidak ditemukan → error jelas', async () => {
  const fetchImpl = async (url) => {
    if (String(url).includes('geocoding-api')) return resJson({ results: [] });
    throw new Error('tidak seharusnya ke forecast');
  };
  await assert.rejects(() => bencana.cuacaDetail('ngawur', { fetchImpl }), /Lokasi "ngawur" tidak ditemukan/);
  await assert.rejects(() => bencana.cuacaDetail('  '), /Nama lokasi wajib diisi/);
});

test('udaraCek: PM2.5/PM10/UV + kategori, fallback index 0 saat jam tak cocok', async () => {
  const hourly = { time: ['2026-01-01T00:00', '2026-01-01T01:00'], pm2_5: [35, 80], pm10: [60, 120], uv_index: [2, 9] };
  const kena = [];
  const fetchImpl = async (url) => {
    kena.push(String(url));
    if (String(url).includes('geocoding-api.open-meteo.com')) {
      return resJson({ results: [{ name: 'Bandung', latitude: -6.9, longitude: 107.6, admin1: 'Jawa Barat', country: 'Indonesia' }] });
    }
    if (String(url).includes('air-quality-api.open-meteo.com')) {
      assert.ok(String(url).includes('hourly=pm10,pm2_5,uv_index'));
      return resJson({ hourly });
    }
    throw new Error(`URL tak terduga: ${url}`);
  };
  const hasil = await bencana.udaraCek('Bandung', { fetchImpl, now: Date.UTC(2026, 0, 1, 1, 0, 0) });
  assert.ok(kena[0].includes('geocoding-api'));
  assert.ok(kena[1].includes('air-quality-api'));
  assert.equal(hasil.lokasi, 'Bandung');
  assert.equal(hasil.pm25, 35, 'jam WIB 08:00 tak ada di data → index 0');
  assert.equal(hasil.kategoriPm25, 'Baik');
  assert.equal(hasil.pm10, 60);
  assert.equal(hasil.uvIndex, 2);
  assert.equal(hasil.kategoriUv, 'Rendah');
  assert.ok(hasil.teks.includes('µg/m³'));
});

test('udaraCek: jam WIB cocok → index benar; kategori PM2.5 & UV benar', async () => {
  const hourly = { time: ['2026-01-01T07:00', '2026-01-01T08:00'], pm2_5: [35, 75], pm10: [60, 110], uv_index: [2, 7] };
  const fetchImpl = async (url) => {
    if (String(url).includes('geocoding-api.open-meteo.com')) {
      return resJson({ results: [{ name: 'Bandung', latitude: -6.9, longitude: 107.6, admin1: 'Jawa Barat', country: 'Indonesia' }] });
    }
    return resJson({ hourly });
  };
  const hasil = await bencana.udaraCek('Bandung', { fetchImpl, now: Date.UTC(2026, 0, 1, 1, 0, 0) });
  assert.equal(hasil.pm25, 75, '2026-01-01T08:00 WIB = index 1');
  assert.equal(hasil.kategoriPm25, 'Sedang');
  assert.equal(hasil.uvIndex, 7);
  assert.equal(hasil.kategoriUv, 'Tinggi');
  assert.equal(bencana.kategoriPm25(120), 'Tidak sehat');
  assert.equal(bencana.kategoriPm25(100), 'Sedang');
  assert.equal(bencana.kategoriPm25(49.9), 'Baik');
  assert.equal(bencana.kategoriUv(11), 'Ekstrem');
});

test('error path: status 500, fetch reject, body rusak → pesan layanan seragam', async () => {
  const errGempa = /Layanan gempa BMKG sedang tidak bisa dihubungi, coba lagi nanti\./;
  await assert.rejects(() => bencana.gempaTerkini({ fetchImpl: async () => resText('oops', 500) }), errGempa);
  await assert.rejects(() => bencana.gempaTerkini({ fetchImpl: async () => { throw new Error('konek putus'); } }), errGempa);
  await assert.rejects(() => bencana.gempaTerkini({ fetchImpl: async () => resText('{{{') }), errGempa, 'body JSON rusak');
  await assert.rejects(
    () => bencana.gempaGlobal({ fetchImpl: async () => resText('<html>rusak</html>') }),
    /Layanan gempa global USGS sedang tidak bisa dihubungi, coba lagi nanti\./,
  );
  await assert.rejects(
    () => bencana.peringatanCuaca({ fetchImpl: async () => resText('x', 404) }),
    /Layanan peringatan dini cuaca BMKG sedang tidak bisa dihubungi, coba lagi nanti\./,
  );
  await assert.rejects(
    () => bencana.banjirKota('jbd', { fetchImpl: async () => resText('x', 503) }),
    /Layanan PetaBencana sedang tidak bisa dihubungi, coba lagi nanti\./,
  );
  await assert.rejects(
    () => bencana.hotspot({ endpoint: 'https://contoh.id/h.csv', fetchImpl: async () => { throw new Error('timeout'); } }),
    /Layanan hotspot karhutla sedang tidak bisa dihubungi, coba lagi nanti\./,
  );
  await assert.rejects(
    () => bencana.cuacaDetail('Yogya', { fetchImpl: async () => resText('x', 500) }),
    /Layanan cuaca Open-Meteo sedang tidak bisa dihubungi, coba lagi nanti\./,
  );
  await assert.rejects(
    () => bencana.udaraCek('Bdg', { fetchImpl: async () => resText('x', 500) }),
    /Layanan kualitas udara Open-Meteo sedang tidak bisa dihubungi, coba lagi nanti\./,
  );
  await assert.rejects(
    () => bencana.pemadamanCari('jakarta', { endpoint: 'https://contoh.id/p.json', fetchImpl: async () => resText('x', 500) }),
    /Layanan jadwal pemadaman PLN sedang tidak bisa dihubungi, coba lagi nanti\./,
  );
});
