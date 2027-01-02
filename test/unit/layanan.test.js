// Test fitur layanan publik: cek resi (URL builder), jadwal kereta, lowongan,
// beasiswa, IMEI (Luhn murni), tarif tol, KRL/TransJakarta, dan ferry.
// Semua jalur jaringan diuji dengan mock fetch (tanpa jaringan nyata), baik
// bentuk Response sungguhan maupun objek polos ala balasan fetch.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  BANK_BEASISWA,
  BANK_KAPAL,
  BANK_KERETA,
  BANK_KRL,
  BANK_LOWONGAN,
  BANK_RESI,
  BANK_TOL,
  BANK_TRANSJAKARTA,
  DISCLAIMER_BEASISWA,
  DISCLAIMER_KAPAL,
  DISCLAIMER_KERETA,
  DISCLAIMER_LOWONGAN,
  DISCLAIMER_RESI,
  DISCLAIMER_TOL,
  GOLONGAN_TOL,
  beasiswaInfo,
  imeiInfo,
  kapalJadwal,
  keretaJadwal,
  krlJadwal,
  lowonganCari,
  lowonganLink,
  luhnValid,
  resiCek,
  resiLink,
  tarifTol,
  transjakartaJadwal,
} from '../../src/lib/layanan.js';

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

/** Balasan berupa Response sungguhan berisi JSON. @param {unknown} data @returns {() => Response} */
const jsonRes = (data) => () => new Response(JSON.stringify(data), { status: 200 });

/** Balasan objek polos ala fetch tanpa kelas Response. @param {unknown} data @returns {() => any} */
const objJson = (data) => () => ({ ok: true, status: 200, json: async () => data });

/** Balasan gagal dengan status selain 200. @param {number} status @returns {() => Response} */
const gagalRes = (status) => () => new Response('{}', { status });

// --- bank & disclaimer ---

test('bank statis lengkap: 6 kurir resi, 10 kereta, 10 lowongan, 10 beasiswa, 9 tol, 13 koridor, 6 ferry', () => {
  assert.equal(Object.keys(BANK_RESI).length, 6);
  for (const kurir of ['jne', 'jnt', 'sicepat', 'anteraja', 'pos', 'spx']) {
    assert.ok(BANK_RESI[kurir]?.pola.includes('{resi}'), `kurir ${kurir} punya pola URL`);
  }
  assert.ok(BANK_KERETA.length >= 8);
  assert.equal(BANK_LOWONGAN.length, 10);
  assert.ok(BANK_BEASISWA.length >= 10);
  assert.ok(BANK_TOL.length >= 8);
  assert.ok(Object.keys(GOLONGAN_TOL).length >= 5);
  assert.equal(BANK_TRANSJAKARTA.length, 13);
  assert.ok(BANK_KRL.length >= 5);
  assert.ok(BANK_KAPAL.length >= 6);
});

test('disclaimer sumber resmi tercantum di bank', () => {
  assert.match(DISCLAIMER_RESI, /bukan data real-time/);
  assert.match(DISCLAIMER_KERETA, /kai\.id|Access by KAI/);
  assert.match(DISCLAIMER_LOWONGAN, /penipuan/);
  assert.match(DISCLAIMER_BEASISWA, /situs resmi/);
  assert.match(DISCLAIMER_TOL, /e-toll/);
  assert.match(DISCLAIMER_KAPAL, /ferizy\.com/);
});

// --- #28 resi ---

test('resiLink: URL tracking resmi exact untuk 6 kurir', () => {
  assert.equal(resiLink('jne', ' JX123ABC '), 'https://jne.co.id/tracking-package?awb=JX123ABC');
  assert.equal(resiLink('jnt', 'JP123'), 'https://www.jet.co.id/track?receipt_number=JP123');
  assert.equal(resiLink('sicepat', '0031234567'), 'https://www.sicepat.com/cekResi?resi=0031234567');
  assert.equal(resiLink('anteraja', 'AA123456789'), 'https://anteraja.id/tracking?search=AA123456789');
  assert.equal(resiLink('pos', 'RF123456789ID'), 'https://www.posindonesia.co.id/id/tracking?awb=RF123456789ID');
  assert.equal(resiLink('spx', 'SPXID123'), 'https://spx.co.id/shipment/tracking?trackingNumber=SPXID123');
});

test('resiLink: alias diterima, kurir/nomor kosong ditolak', () => {
  assert.match(resiLink('J&T Express', 'ABC1'), /jet\.co\.id/);
  assert.match(resiLink('shopee express', 'X1'), /spx\.co\.id/);
  assert.match(resiLink('pos indonesia', 'X1'), /posindonesia\.co\.id/);
  assert.throws(() => resiLink('kurir bohong', 'X'), /tidak dikenal/);
  assert.throws(() => resiLink('jne', '   '), /Nomor resi wajib diisi/);
});

test('resiCek: label bukan real-time + link + tips di teks', async () => {
  const hasil = /** @type {Record<string, any>} */ (await resiCek('jnt', 'JP999'));
  assert.equal(hasil.nama, 'J&T Express');
  assert.equal(hasil.link, 'https://www.jet.co.id/track?receipt_number=JP999');
  assert.match(hasil.teks, /📦 \*Cek Resi J&T Express\*/);
  assert.match(hasil.teks, /◉ Resi : JP999/);
  assert.match(hasil.teks, /bukan real-time/);
  assert.match(hasil.teks, /◉ Tips :/);
  assert.match(hasil.teks, /jet\.co\.id/);
});

// --- #29 kereta ---

test('keretaJadwal: semua rute + disclaimer kai.id', async () => {
  const hasil = /** @type {Record<string, any>} */ (await keretaJadwal(undefined, {}));
  assert.equal(hasil.jumlah, BANK_KERETA.length);
  assert.ok(hasil.jumlah >= 8);
  assert.match(hasil.teks, /🚆 \*Jadwal Kereta API\*/);
  assert.match(hasil.teks, /Argo Parahyangan/);
  assert.match(hasil.teks, /Sancaka/);
  assert.match(hasil.teks, /kai\.id/);
  assert.match(hasil.teks, /Access by KAI/);
});

test('keretaJadwal: filter asal jakarta/gambir, asal tak dikenal ditolak', async () => {
  const jakarta = /** @type {Record<string, any>} */ (await keretaJadwal('jakarta'));
  assert.ok(jakarta.jumlah >= 7);
  assert.ok(jakarta.daftar.every((e) => e.asal === 'Jakarta'));
  const gambir = /** @type {Record<string, any>} */ (await keretaJadwal('gambir'));
  assert.ok(gambir.daftar.some((e) => e.stasiunAsal.includes('Gambir')));
  await assert.rejects(keretaJadwal('bima'), /tidak ditemukan/);
});

test('keretaJadwal: endpoint kustom memakai fetchImpl yang diberikan', async () => {
  const data = [{ asal: 'Jakarta', tujuan: 'Bandung', jam: '06.00' }];
  const m = buatFetch({ 'api.kereta.local': objJson(data) });
  const hasil = /** @type {Record<string, any>} */ (await keretaJadwal({ endpoint: 'https://api.kereta.local/jadwal', fetchImpl: m.impl }));
  assert.equal(hasil.kustom, true);
  assert.equal(m.panggilan[0], 'https://api.kereta.local/jadwal');
  assert.deepEqual(hasil.data, data);
  assert.match(hasil.teks, /endpoint kustom/);
  const m2 = buatFetch({ 'api.kereta.local': jsonRes(data) });
  const hasil2 = /** @type {Record<string, any>} */ (await keretaJadwal('jakarta', { endpoint: 'https://api.kereta.local/jadwal', fetchImpl: m2.impl }));
  assert.equal(hasil2.kustom, true);
});

// --- #37 lowongan ---

test('lowonganLink: tiga portal exact, kata kunci di-encode', () => {
  const kasir = lowonganLink('kasir');
  assert.equal(kasir.jobstreet, 'https://www.jobstreet.co.id/id/job-search?q=kasir&sort=createdAt');
  assert.equal(kasir.glints, 'https://glints.com/id/opportunities/jobs?q=kasir');
  assert.equal(kasir.linkedin, 'https://www.linkedin.com/jobs/search/?keywords=kasir&location=Indonesia');
  const dev = lowonganLink('web developer');
  assert.equal(dev.jobstreet, 'https://www.jobstreet.co.id/id/job-search?q=web%20developer&sort=createdAt');
  assert.equal(dev.linkedin, 'https://www.linkedin.com/jobs/search/?keywords=web%20developer&location=Indonesia');
  assert.throws(() => lowonganLink(' '), /wajib diisi/);
});

test('lowonganCari: default 5 contoh, gaji + 3 link portal + disclaimer penipuan', async () => {
  const hasil = /** @type {Record<string, any>} */ (await lowonganCari());
  assert.equal(hasil.jumlah, 5);
  assert.match(hasil.teks, /💼 \*Info Lowongan Kerja\*/);
  assert.match(hasil.teks, /jobstreet\.co\.id/);
  assert.match(hasil.teks, /glints\.com/);
  assert.match(hasil.teks, /linkedin\.com/);
  assert.match(hasil.teks, /Rp3,0-4,0 juta/);
  assert.match(hasil.teks, /penipuan yang meminta bayaran di muka/);
});

test('lowonganCari: filter bidang, jumlah dipatok, bidang tak dikenal ditolak', async () => {
  const it = /** @type {Record<string, any>} */ (await lowonganCari('developer'));
  assert.equal(it.jumlah, 1);
  assert.equal(it.daftar[0].posisi, 'Web Developer Junior');
  const semua = /** @type {Record<string, any>} */ (await lowonganCari(undefined, { jumlah: 99 }));
  assert.equal(semua.jumlah, 10);
  await assert.rejects(lowonganCari('astronaut'), /tidak ditemukan/);
});

// --- #38 beasiswa ---

test('beasiswaInfo: 10 program, LPDP + situs resmi di teks', async () => {
  const hasil = /** @type {Record<string, any>} */ (await beasiswaInfo());
  assert.equal(hasil.jumlah, 10);
  assert.match(hasil.teks, /🎓 \*Info Beasiswa\*/);
  assert.match(hasil.teks, /\*LPDP\* — Kementerian Keuangan RI/);
  assert.match(hasil.teks, /lpdp\.kemenkeu\.go\.id/);
  assert.match(hasil.teks, /Chevening/);
  assert.match(hasil.teks, /australiaawardsindonesia\.org/);
  assert.match(hasil.teks, /Deadline umum/);
});

test('beasiswaInfo: filter jenis, hasil kosong ditolak', async () => {
  const lpdp = /** @type {Record<string, any>} */ (await beasiswaInfo('lpdp'));
  assert.equal(lpdp.jumlah, 1);
  assert.equal(lpdp.daftar[0].nama, 'LPDP');
  const s2 = /** @type {Record<string, any>} */ (await beasiswaInfo('S2'));
  assert.ok(s2.jumlah >= 5);
  await assert.rejects(beasiswaInfo('beasiswa bulan sabit'), /tidak ditemukan/);
});

// --- #84 IMEI ---

test('luhnValid: IMEI valid dan invalid exact', () => {
  assert.equal(luhnValid('490154203237518'), true);
  assert.equal(luhnValid('490154203237519'), false);
  assert.equal(luhnValid('4901 5420 3237 518'), true, 'spasi diabaikan');
  assert.equal(luhnValid('49015420323751'), false, '14 digit ditolak');
  assert.equal(luhnValid('4901542032375188'), false, '16 digit ditolak');
  assert.equal(luhnValid('4901abcd237518'), false, 'ada huruf ditolak');
  assert.equal(luhnValid(''), false);
});

test('imeiInfo: valid menampilkan TAC + arahan kemenperin', async () => {
  const hasil = /** @type {Record<string, any>} */ (await imeiInfo('490154203237518'));
  assert.equal(hasil.valid, true);
  assert.equal(hasil.tac, '490154');
  assert.match(hasil.teks, /◉ Hasil : \*Format valid \(lolos Luhn\)\*/);
  assert.match(hasil.teks, /◉ TAC : 490154/);
  assert.match(hasil.teks, /imei\.kemenperin\.go\.id/);
  assert.match(hasil.teks, /tidak terbuka untuk publik/);
});

test('imeiInfo: Luhn gagal dan panjang salah diberi alasan, kosong ditolak', async () => {
  const salahChecksum = /** @type {Record<string, any>} */ (await imeiInfo('490154203237519'));
  assert.equal(salahChecksum.valid, false);
  assert.equal(salahChecksum.tac, null);
  assert.match(salahChecksum.teks, /Tidak valid/);
  assert.match(salahChecksum.teks, /checksum Luhn tidak cocok/);
  const salahPanjang = /** @type {Record<string, any>} */ (await imeiInfo('12345'));
  assert.match(salahPanjang.teks, /harus tepat 15 digit angka/);
  await assert.rejects(imeiInfo('  '), /wajib diisi/);
});

test('imeiInfo: endpoint kustom dipakai, gagal status 500 dilempar sebagai error layanan', async () => {
  const m = buatFetch({ 'api.imei.local': jsonRes({ imei: '490154203237518', valid: true }) });
  const hasil = /** @type {Record<string, any>} */ (await imeiInfo('490154203237518', { endpoint: 'https://api.imei.local/cek', fetchImpl: m.impl }));
  assert.equal(hasil.kustom, true);
  assert.equal(m.panggilan[0], 'https://api.imei.local/cek');
  const m2 = buatFetch({ 'api.imei.local': gagalRes(500) });
  await assert.rejects(
    imeiInfo('490154203237518', { endpoint: 'https://api.imei.local/cek', fetchImpl: m2.impl }),
    /Layanan Cek IMEI sedang tidak bisa dihubungi, coba lagi nanti\./,
  );
});

// --- #86 tarif tol ---

test('tarifTol: 9 rute + golongan kendaraan + disclaimer e-toll', async () => {
  const hasil = /** @type {Record<string, any>} */ (await tarifTol());
  assert.equal(hasil.jumlah, BANK_TOL.length);
  assert.match(hasil.teks, /🛣️ \*Estimasi Tarif Tol\*/);
  assert.match(hasil.teks, /Cipularang/);
  assert.match(hasil.teks, /Golongan kendaraan :/);
  assert.match(hasil.teks, /Gol I :/);
  assert.match(hasil.teks, /Gol V :/);
  assert.match(hasil.teks, /e-toll/);
  assert.match(hasil.teks, /bisa berubah/);
});

test('tarifTol: filter rute merak, rute tak dikenal ditolak', async () => {
  const merak = /** @type {Record<string, any>} */ (await tarifTol('merak'));
  assert.equal(merak.jumlah, 1);
  assert.match(merak.daftar[0].nama, /Jakarta–Merak/);
  const jorr = /** @type {Record<string, any>} */ (await tarifTol('jorr'));
  assert.equal(jorr.jumlah, 1);
  await assert.rejects(tarifTol('tol langit'), /tidak ditemukan/);
});

// --- #200 KRL & TransJakarta ---

test('krlJadwal: filter lin bogor, tarif reguler di teks', async () => {
  const bogor = /** @type {Record<string, any>} */ (await krlJadwal('bogor'));
  assert.ok(bogor.jumlah >= 1);
  assert.match(bogor.daftar[0].nama, /Bogor/);
  assert.match(bogor.teks, /◉ Operasional : ±04\.00/);
  assert.match(bogor.teks, /Rp3\.000/);
  assert.match(bogor.teks, /kartu uang elektronik/);
  const semua = /** @type {Record<string, any>} */ (await krlJadwal());
  assert.equal(semua.jumlah, BANK_KRL.length);
  assert.match(semua.teks, /Tangerang/);
  assert.match(semua.teks, /Maja/);
  assert.match(semua.teks, /Cikarang/);
  await assert.rejects(krlJadwal('rute bulan'), /tidak ditemukan/);
});

test('transjakartaJadwal: 13 koridor, filter nomor & nama, tarif Rp3.500', async () => {
  const semua = /** @type {Record<string, any>} */ (await transjakartaJadwal());
  assert.equal(semua.jumlah, 13);
  assert.match(semua.teks, /Koridor 1 — Blok M–Kota/);
  assert.match(semua.teks, /Rp3\.500/);
  const satu = /** @type {Record<string, any>} */ (await transjakartaJadwal('1'));
  assert.equal(satu.jumlah, 1);
  assert.equal(satu.daftar[0].nama, 'Blok M–Kota');
  const delapan = /** @type {Record<string, any>} */ (await transjakartaJadwal('koridor 8'));
  assert.equal(delapan.jumlah, 1);
  assert.match(delapan.daftar[0].nama, /Lebak Bulus/);
  const nama = /** @type {Record<string, any>} */ (await transjakartaJadwal('priok'));
  assert.ok(nama.jumlah >= 2);
  await assert.rejects(transjakartaJadwal('koridor 99'), /tidak dikenal/);
});

// --- #273 ferry ---

test('kapalJadwal: 6 rute, jadwal + tarif + disclaimer ferizy', async () => {
  const hasil = /** @type {Record<string, any>} */ (await kapalJadwal());
  assert.equal(hasil.jumlah, 6);
  assert.match(hasil.teks, /⛴️ \*Jadwal Ferry & Kapal\*/);
  assert.match(hasil.teks, /Merak–Bakauheni/);
  assert.match(hasil.teks, /24 jam, keberangkatan tiap ±30-60 menit/);
  assert.match(hasil.teks, /ferizy\.com/);
  assert.match(hasil.teks, /Ketapang–Gilimanuk/);
});

test('kapalJadwal: filter pelabuhan, rute tak dikenal ditolak', async () => {
  const merak = /** @type {Record<string, any>} */ (await kapalJadwal('merak'));
  assert.equal(merak.jumlah, 1);
  assert.match(merak.daftar[0].nama, /Merak–Bakauheni/);
  const bali = /** @type {Record<string, any>} */ (await kapalJadwal('bali'));
  assert.ok(bali.jumlah >= 2);
  await assert.rejects(kapalJadwal('pelabuhan nusantara 999'), /tidak ditemukan/);
});

// --- error path umum: fetch gagal / status != 200 ---

test('endpoint kustom: fetch lempar error dan status non-200 jadi pesan layanan seragam', async () => {
  const mati = async () => {
    throw new Error('jaringan putus');
  };
  await assert.rejects(
    kapalJadwal('merak', { endpoint: 'https://api.kapal.local/ferry', fetchImpl: mati }),
    /Layanan Jadwal Ferry sedang tidak bisa dihubungi, coba lagi nanti\./,
  );
  const m = buatFetch({ 'api.resi.local': gagalRes(204) });
  await assert.rejects(
    resiCek('jne', 'JX123', { endpoint: 'https://api.resi.local/track', fetchImpl: m.impl }),
    /Layanan Cek Resi sedang tidak bisa dihubungi, coba lagi nanti\./,
  );
});

test('endpoint kustom: response JSON tak valid juga dianggap layanan rusak', async () => {
  const rusak = () => new Response('<html>bukan json</html>', { status: 200 });
  await assert.rejects(
    beasiswaInfo('lpdp', { endpoint: 'https://api.beasiswa.local/daftar', fetchImpl: rusak }),
    /Layanan Beasiswa sedang tidak bisa dihubungi, coba lagi nanti\./,
  );
});

test('tanpa endpoint, tidak ada fetch yang dipanggil (jawaban dari bank statis)', async () => {
  const dipanggil = async () => {
    throw new Error('tidak seharusnya dipanggil');
  };
  const hasil = /** @type {Record<string, any>} */ (await tarifTol('merak', { fetchImpl: dipanggil }));
  assert.equal(hasil.jumlah, 1);
  const hasil2 = /** @type {Record<string, any>} */ (await transjakartaJadwal('5', { fetchImpl: dipanggil }));
  assert.equal(hasil2.jumlah, 1);
  assert.match(hasil2.teks, /Kampung Melayu–Ancol/);
});
