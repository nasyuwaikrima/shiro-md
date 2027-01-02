// Tani & ternak (data tanam & persisten, tanpa jaringan): panduan bibit,
// kalkulator pupuk, luas & jarak tanam, hidroponik, kebutuhan air irigasi,
// beternak ayam kampung, pencatat produksi telur/susu, harga jual ternak
// (taksiran Schoorl), budidaya ikan, pakan ikan, pupuk organik cair,
// panduan mendaki gunung, jalur pendakian, checklist berkemah, dan log
// pengamatan burung/tanaman.
// Dipakai command .bibit, .pupuk, .tanamluas, .hidroponik, .irigasi,
// .ayamkampung, .produksi, .ternakharga, .ikanbudidaya, .pakanikan,
// .poc, .mendaki, .jalur, .kemah, .pengamatan.

import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';

const DATA_DIR = process.env.SHIRO_DATA_DIR || 'data';

/** Baca JSON dari data dir; bila tidak ada kembalikan default. */
function muat(namaFile, def) {
  try {
    const p = join(DATA_DIR, namaFile);
    if (!existsSync(p)) return def;
    return JSON.parse(readFileSync(p, 'utf8'));
  } catch {
    return def;
  }
}

/** Tulis JSON ke data dir (buat folder bila perlu). */
function simpan(namaFile, isi) {
  mkdirSync(DATA_DIR, { recursive: true });
  writeFileSync(join(DATA_DIR, namaFile), JSON.stringify(isi, null, 2));
}

const kunci = (x) => String(x ?? '').trim();
const rp = (n) => `Rp ${Number(n).toLocaleString('id-ID')}`;

/** Cari entri bank via exact (case-insensitive) → substring. */
function cariBank(kata, nama, bank) {
  const k = kunci(kata).toLowerCase();
  const exact = Object.keys(bank).find((n) => n.toLowerCase() === k);
  if (exact) return { nama: exact, ...bank[exact] };
  const cocok = Object.keys(bank).find((n) => n.toLowerCase().includes(k) || k.includes(n.toLowerCase()));
  if (cocok) return { nama: cocok, ...bank[cocok] };
  throw new Error(`"${kata}" tidak ada di bank ${nama}. Pilihan: ${Object.keys(bank).slice(0, 8).join(', ')}${Object.keys(bank).length > 8 ? ', ...' : ''}`);
}

// ============================================================
// #658 BIBIT TANAMAN PANGAN
// ============================================================
const BIBIT = {
  padi: { ciri: 'Bibit bersertifikat (SB/SPB), batang tegap, akar kuat, tidak tersereng wereng.', musim: 'MT-1 (Okt-Des)', umur: 'Bibit umur 15-21 hari siap tanam.', tips: 'Rendam & sebang, jangan telat pindah supaya akar tidak masir.' },
  jagung: { ciri: 'Biji kenyal penuh dan kering benar, warna cerah, tidak berjamur.', musim: 'Awal musim hujan (Sep-Nov)', umur: 'Tanam langsung 2 biji/lubang.', tips: 'Pilih varietas hibrida untuk hasil tinggi, komposit untuk hemat benih.' },
  kedelai: { ciri: 'Benih bersertifikat varietas unggul (Anjasmoro, Dena), cek murni varietas.', musim: 'MT-1 atau MT-2', umur: 'Tanam maksimal 2 hari setelah olah tanah.', tips: 'Inokulasi rizobium menambah nodul pembentuk nitrogen.' },
  cabai: { ciri: 'Bibit sehat berdaun 4-6 helai, tidak kerdil, bebas kuning daun.', musim: 'Akhiri musim hujan (Feb-Apr) agar panen saat harga naik.', umur: 'Semaikan 25-30 hari.', tips: 'Gunakan tray semai & mulsa plastik untuk tekanan hama rendah.' },
  'bawang merah': { ciri: 'Umbi bibit ukuran sedang (5-8 g), kulit kering cerah, tak lembek.', musim: 'MT-1 & MT-2', umur: 'Umbi 60-70 hari setelah panen sebelumnya.', tips: 'Break dormancy: simpan dingin beberapa hari sebelum tanam.' },
  tomat: { ciri: 'Bibit tegap 10-15 cm, daun hijau tua, tidak layu.', musim: 'Musim hujan awal (panen saat kemarau = harga bagus).', umur: 'Semaikan 21-25 hari.', tips: 'Pasang ajir/jaring sejak dini, cab tunas ganda mingguan.' },
  'kacang hijau': { ciri: 'Benih bersih, warna cemerlang, daya kecambah > 85%.', musim: 'MT-2 (Feb-Apr)', umur: 'Sangat pendek — panen 60-70 hari.', tips: 'Cocok sebagai tanaman sela setelah padi.' },
  'ubi kayu': { ciri: 'Setek dari batang tengah pohon sehat, diameter 2-3 cm, mata tunas menonjol.', musim: 'Awal musim hujan', umur: 'Setek 20-25 cm, tanam miring 45°.', tips: 'Pilih varietas Adira 1 atau Malang 4 untuk tepung tapioka.' },
};

/** @param {string} [komoditas] */
export function bibitPanduan(komoditas) {
  if (!kunci(komoditas)) {
    const daftar = Object.keys(BIBIT).map((n) => `◉ ${n}`).join('\n');
    return { teks: `🌱 Komoditas tersedia:\n${daftar}\n\nContoh: .bibit cabai` };
  }
  const b = cariBank(komoditas, 'komoditas bibit', BIBIT);
  return { item: b, teks: `🌱 *Bibit ${b.nama}*\n◉ Ciri unggul: ${b.ciri}\n◉ Musim: ${b.musim}\n◉ Umur tanam: ${b.umur}\n◉ Tips: ${b.tips}` };
}

// ============================================================
// #659 KEBUTUHAN PUPUK
// ============================================================
const PUPUK_DOSIS = {
  padi: { urea: 200, sp36: 100, kcl: 50, fase: { vegetatif: 0.5, generatif: 0.5 } },
  jagung: { urea: 250, sp36: 100, kcl: 50, fase: { vegetatif: 0.4, generatif: 0.6 } },
  cabai: { urea: 150, sp36: 150, kcl: 100, fase: { vegetatif: 0.5, generatif: 0.5 } },
  tomat: { urea: 120, sp36: 150, kcl: 150, fase: { vegetatif: 0.4, generatif: 0.6 } },
  kedelai: { urea: 50, sp36: 100, kcl: 50, fase: { vegetatif: 0.6, generatif: 0.4 } },
  'bawang merah': { urea: 200, sp36: 200, kcl: 150, fase: { vegetatif: 0.5, generatif: 0.5 } },
};
const PUPUK_HARGA = { urea: 3300, sp36: 5000, kcl: 7000 };

/** @param {{ komoditas: string, luasM2: number, fase?: string, harga? }} d */
export function pupukKalk(d) {
  const komoditas = kunci(d.komoditas).toLowerCase();
  if (!PUPUK_DOSIS[komoditas]) throw new Error(`Komoditas "${d.komoditas}" tidak ada. Pilihan: ${Object.keys(PUPUK_DOSIS).join(', ')}`);
  const luasM2 = Number(d.luasM2);
  if (!Number.isFinite(luasM2) || luasM2 < 10 || luasM2 > 1_000_000) throw new Error('Luas lahan harus 10-1.000.000 m².');
  const fase = kunci(d.fase).toLowerCase() || 'vegetatif';
  if (!['vegetatif', 'generatif'].includes(fase)) throw new Error('Fase: vegetatif atau generatif.');
  const dosis = PUPUK_DOSIS[komoditas];
  const porsi = dosis.fase[fase];
  const ha = luasM2 / 10_000;
  const kebutuhan = {
    urea: Math.round(dosis.urea * porsi * ha * 10) / 10,
    sp36: Math.round(dosis.sp36 * porsi * ha * 10) / 10,
    kcl: Math.round(dosis.kcl * porsi * ha * 10) / 10,
  };
  const harga = d.harga && typeof d.harga === 'object' ? { ...PUPUK_HARGA, ...d.harga } : PUPUK_HARGA;
  const biaya = Math.round(kebutuhan.urea * harga.urea + kebutuhan.sp36 * harga.sp36 + kebutuhan.kcl * harga.kcl);
  return {
    kebutuhan,
    biaya,
    teks: `🌾 *Pupuk ${komoditas} (${fase})* — ${luasM2.toLocaleString('id-ID')} m² (${ha.toFixed(2)} ha)\n` +
      `◉ Urea: ${kebutuhan.urea} kg\n◉ SP-36: ${kebutuhan.sp36} kg\n◉ KCl: ${kebutuhan.kcl} kg\n` +
      `◉ Estimasi biaya: ${rp(biaya)} (harga baku — sesuaikan harga pasar)\n\n_Jadwal: ${fase === 'vegetatif' ? 'bagi 2 — saat tanam & 3 minggu setelah tanam' : 'bagi 2 — saat pembungaan & 2 minggu berikutnya'}._`,
  };
}

// ============================================================
// #660 LUAS & JARAK TANAM
// ============================================================
const JARAK_TANAM = ['40x25', '50x50', '70x40', '25x25', '100x25'];

/** @param {{ panjangM: number, lebarM: number, jarakTanam?: string }} d */
export function tanamLuasKalk(d) {
  const panjang = Number(d.panjangM);
  const lebar = Number(d.lebarM);
  if (!Number.isFinite(panjang) || !Number.isFinite(lebar) || panjang <= 0 || lebar <= 0 || panjang > 10_000 || lebar > 10_000) {
    throw new Error('Panjang & lebar harus angka 1-10.000 meter.');
  }
  const jarak = kunci(d.jarakTanam).replace(/\s/g, '') || '50x50';
  if (!JARAK_TANAM.includes(jarak)) throw new Error(`Jarak tanam "${d.jarakTanam}" tidak dikenal. Pilihan: ${JARAK_TANAM.join(', ')}`);
  const [jBaris, jLubang] = jarak.split('x').map(Number);
  const luasM2 = panjang * lebar;
  const kolom = Math.floor(panjang / (jBaris / 100));
  const baris = Math.floor(lebar / (jLubang / 100));
  const bibit = kolom * baris;
  const perHa = Math.round(10_000 / ((jBaris / 100) * (jLubang / 100)));
  return {
    luasM2, bibit, perHa,
    teks: `🌾 *Tanam ${jarak} cm* — ${panjang} × ${lebar} m (${luasM2.toLocaleString('id-ID')} m²)\n` +
      `◉ Baris × kolom: ${baris} × ${kolom}\n◉ Bibit dibutuhkan: *${bibit.toLocaleString('id-ID')} lubang*\n` +
      `◉ Populasi per hektar: ±${perHa.toLocaleString('id-ID')} lubang\n\n_Cadangkan ±10% bibit untuk sulam._`,
  };
}

// ============================================================
// #661 HIDROPONIK
// ============================================================
const HIDROPONIK = {
  wick: { alat: 'Wadah, sumbu flanel, rockwool, nutrisi AB mix', biaya: '±Rp 150.000 untuk 10 lubang', isi: 'Paling sederhana — nutrisi naik lewat sumbu. Cocok: selada, pakcoy, kangkung.' },
  nft: { alat: 'Pipa PVC, pompa air 24 jam, netpot, tandon, nutrisi', biaya: '±Rp 1.500.000 untuk 100 lubang', isi: 'Aliran nutrisi tipis terus-menerus. Cocok: selada, sawi, bayam. Pajang max 4 m agar akhir aliran tetap tercukupi.' },
  dft: { alat: 'Gully kedalaman 4-6 cm, pompa, rak bertingkat', biaya: '±Rp 2.500.000 untuk 100 lubang', isi: 'Nutrisi mengalir lebih dalam dari NFT — toleran listrik mati sebentar.' },
  rakit_apung: { alat: 'Styrofoam 2,5 cm, bak, aerator opsional, netpot', biaya: '±Rp 700.000 untuk 100 lubang', isi: 'Tanaman terapung di nutrisi tenang. Paling murah, cocok pemula.' },
};
const AB_MIX_PPM = { semai: 500, vegetatif: 1050, generatif: 1200 };

/** @param {string} [sistem] */
export function hidroponikPanduan(sistem) {
  if (!kunci(sistem)) {
    const daftar = Object.keys(HIDROPONIK).map((n) => `◉ ${n}`).join('\n');
    return { teks: `💧 Sistem hidroponik pemula:\n${daftar}\n\nPPM AB mix: semai ${AB_MIX_PPM.semai}, vegetatif ${AB_MIX_PPM.vegetatif}, generatif ${AB_MIX_PPM.generatif}.\n\nContoh: .hidroponik rakit_apung` };
  }
  const h = cariBank(sistem, 'sistem hidroponik', HIDROPONIK);
  return { item: h, teks: `💧 *Hidroponik ${h.nama}*\n◉ ${h.isi}\n◉ Alat: ${h.alat}\n◉ Modal mulai: ${h.biaya}\n◉ Nutrisi: AB mix ${AB_MIX_PPM.vegetatif} ppm fase vegetatif; ukur dengan TDS meter (±Rp 80.000).\n◉ Perawatan: cek pH 5,5-6,5 setiap 2 hari, ganti nutrisi total tiap 2 minggu.` };
}

// ============================================================
// #662 KEBUTUHAN AIR IRIGASI
// ============================================================
const IRIGASI_KC = { padi: 6.0, jagung: 4.0, cabai: 4.5, tomat: 4.5, kedelai: 4.0, sayuran: 4.0 };

/** @param {{ luasHa: number, komoditas?: string, et0?: number }} d */
export function irigasiKalk(d) {
  const luasHa = Number(d.luasHa);
  if (!Number.isFinite(luasHa) || luasHa <= 0 || luasHa > 10_000) throw new Error('Luas harus 0,01-10.000 ha.');
  const komoditas = kunci(d.komoditas).toLowerCase() || 'sayuran';
  const et0 = Number(d.et0) || 4.5;
  const kc = IRIGASI_KC[komoditas] ?? IRIGASI_KC.sayuran;
  const mmPerHari = Math.round(et0 * kc * 10) / 10;
  const literPerDetik = Math.round(mmPerHari * luasHa * 10_000 / 86_400 * 100) / 100;
  const pompaSaran = literPerDetik <= 1 ? 'pompa 1-2 inci (2-5 l/detik)' : literPerDetik <= 5 ? 'pompa 3 inci (10-20 l/detik)' : 'pompa 4 inci atau dua pompa paralel';
  return {
    mmPerHari, literPerDetik,
    teks: `💧 *Kebutuhan Air Irigasi* — ${komoditas} ${luasHa} ha\n` +
      `◉ ET0: ${et0} mm/hari × Kc ${kc} = ${mmPerHari} mm/hari\n` +
      `◉ Debit kebutuhan: *${literPerDetik} liter/detik*\n` +
      `◉ Saran pompa: ${pompaSaran}\n\n_Hitung hari tanpa hujan — bila hujan >5 mm, skip penyiraman hari itu._`,
  };
}

// ============================================================
// #663 AYAM KAMPUNG
// ============================================================
const AYAM = {
  telur: { populasi: '50 induk betina + 5 jantan', kandang: 'Umbaran 2-3 m² per ekor plus kandang malam.', pakan: '±0,12 kg/ekor/hari — campuran jagung giling, dedak, bungkil', balikModal: '12-14 bulan (mulai bertelur umur 6-7 bulan, 120-150 butir/tahun)' },
  pedaging: { populasi: '100 ekor umur 1 bulan (anakan)', kandang: '10-15 ekor/m² dengan litter sekam.', pakan: '±0,08 kg/ekor/hari, tambahkan jagung & daun untuk rasa kampung', balikModal: '3-4 bulan (panen umur 4-6 bulan, bobot 1,2-1,8 kg)' },
  bibit: { populasi: '20 induk + 2 jantan + inkubator 100 butir', kandang: 'Kandang pemeliharaan terpisah dari penetasan.', pakan: 'Induk 0,12 kg/ekor/hari; anakan starter 22% protein', balikModal: '6-8 bulan (anakan umur 1 bulan laku Rp 25.000-40.000)' },
};

/** @param {string} [tujuan] */
export function ayamKampungPanduan(tujuan) {
  if (!kunci(tujuan)) tujuan = 'pedaging';
  const a = cariBank(tujuan, 'tujuan beternak', AYAM);
  return { item: a, teks: `🐔 *Ayam Kampung (${a.nama})*\n◉ Populasi awal: ${a.populasi}\n◉ Kandang: ${a.kandang}\n◉ Pakan: ${a.pakan}\n◉ Balik modal: ${a.balikModal}\n\n*Vaksinasi wajib:* ND-IB umur 4 & 21 hari, AI/Coryza mengikuti anjuran dinas peternakan. Selesaikan kandang karantina 2 minggu sebelum anakan datang.` };
}

// ============================================================
// #664 PRODUKSI TELUR/SUSU (persisten per userId — produksi.json)
// ============================================================
const produksiDb = /** @type {Record<string, any[]>} */ (muat('produksi.json', {}));

function simpanProduksi() { simpan('produksi.json', produksiDb); }

function tglWib(now = Date.now()) {
  return new Date(now + 7 * 3_600_000).toISOString().slice(0, 10);
}

/** @param {unknown} userId @param {{ tanggal?: string, telur?: number, literSusu?: number, catatan?: string }} d */
export function produksiCatat(userId, d, { now = Date.now() } = {}) {
  const id = kunci(userId);
  const daftar = produksiDb[id] || (produksiDb[id] = []);
  const tanggal = kunci(d.tanggal) || tglWib(now);
  const lama = daftar.find((r) => r.tanggal === tanggal);
  const telur = Number(d.telur ?? 0);
  const susu = Number(d.literSusu ?? 0);
  if (lama) {
    lama.telur = telur || lama.telur || 0;
    lama.literSusu = susu || lama.literSusu || 0;
    if (kunci(d.catatan)) lama.catatan = kunci(d.catatan);
    simpanProduksi();
    return { ...lama, diperbarui: true };
  }
  const rec = { id: `pr-${daftar.length + 1}`, tanggal, telur, literSusu: susu, catatan: kunci(d.catatan) || '', t: now };
  daftar.push(rec);
  daftar.sort((a, b) => a.tanggal.localeCompare(b.tanggal));
  if (daftar.length > 365) daftar.shift();
  simpanProduksi();
  return { ...rec };
}

/** @param {unknown} userId @param {number} [hari] */
export function produksiRekap(userId, hari = 7) {
  const daftar = produksiDb[kunci(userId)] || [];
  if (!daftar.length) throw new Error('Belum ada catatan produksi. Catat: .produksi <telur> [liter susu]');
  const batas = new Date(Date.now() - hari * 86_400_000).toISOString().slice(0, 10);
  const terkini = daftar.filter((r) => r.tanggal >= batas);
  const totalTelur = terkini.reduce((t, r) => t + (r.telur || 0), 0);
  const totalSusu = terkini.reduce((t, r) => t + (r.literSusu || 0), 0);
  const rataTelur = terkini.length ? Math.round((totalTelur / terkini.length) * 10) / 10 : 0;
  const setengah = Math.floor(terkini.length / 2);
  const rataAwal = terkini.slice(0, setengah || 1).reduce((t, r) => t + (r.telur || 0), 0) / (setengah || 1);
  const rataAkhir = terkini.slice(setengah).reduce((t, r) => t + (r.telur || 0), 0) / (terkini.length - setengah || 1);
  const tren = rataAkhir > rataAwal * 1.05 ? 'naik 📈' : rataAkhir < rataAwal * 0.95 ? 'turun 📉' : 'stabil ➖';
  const maks = Math.max(1, ...terkini.map((r) => r.telur || 0));
  const grafik = terkini.slice(-7).map((r) => {
    const batang = '█'.repeat(Math.max(1, Math.round((r.telur || 0) / maks * 10)));
    return `◉ ${r.tanggal.slice(5)} ${batang} ${r.telur || 0}${r.literSusu ? ` · ${r.literSusu} L susu` : ''}`;
  }).join('\n');
  return {
    totalTelur, totalSusu, rataTelur, tren,
    teks: `📊 *Produksi ${hari} hari terakhir*\n◉ Total telur: ${totalTelur.toLocaleString('id-ID')} (rata-rata ${rataTelur}/hari)\n${totalSusu ? `◉ Total susu: ${totalSusu} L\n` : ''}◉ Tren: ${tren}\n\n${grafik}`,
  };
}

/** @param {unknown} userId @param {string} tanggal */
export function produksiHapus(userId, tanggal) {
  const id = kunci(userId);
  const daftar = produksiDb[id] || [];
  const i = daftar.findIndex((r) => r.tanggal === kunci(tanggal));
  if (i < 0) throw new Error(`Catatan tanggal "${tanggal}" tidak ada.`);
  const [dihapus] = daftar.splice(i, 1);
  simpanProduksi();
  return { dihapus, sisa: daftar.length };
}

// ============================================================
// #665 HARGA JUAL TERNAK
// ============================================================
const TERNAK_PARAM = { sapi: { hargaKg: 45000, pakanHarian: 25000 }, kambing: { hargaKg: 55000, pakanHarian: 8000 }, ayam: { hargaKg: 35000, pakanHarian: 3000 } };

/** Taksiran bobot rumus Schoorl: berat (kg) = (LD² × PB) / 10830 (LD cm, PB cm) untuk sapi. */
/** @param {{ lingkarDadaCm: number, panjangBadanCm: number, jenis?: string }} d */
export function bobotTaksiran(d) {
  const jenis = kunci(d.jenis).toLowerCase() || 'sapi';
  const ld = Number(d.lingkarDadaCm);
  const pb = Number(d.panjangBadanCm);
  if (!Number.isFinite(ld) || !Number.isFinite(pb) || ld < 50 || ld > 300 || pb < 50 || pb > 300) {
    throw new Error('Lingkar dada & panjang badan harus 50-300 cm.');
  }
  const pembagi = jenis === 'kambing' ? 10_000 : 10_830;
  const berat = Math.round((ld * ld * pb) / pembagi * 10) / 10;
  return {
    berat,
    teks: `📏 *Taksiran bobot ${jenis}*\n◉ Lingkar dada: ${ld} cm · panjang badan: ${pb} cm\n◉ Bobot taksiran: *${berat} kg*\n\n_Ukur lingkar dada tepat di belakang kaki depan dengan meteran pita._`,
  };
}

/** @param {{ jenis: string, beratKg: number, hargaPerKg?: number, skema?: string, hargaEkor?: number, hariPemeliharaan?: number }} d */
export function ternakHargaKalk(d) {
  const jenis = kunci(d.jenis).toLowerCase();
  const param = TERNAK_PARAM[jenis];
  if (!param) throw new Error(`Jenis ternak "${d.jenis}" tidak dikenal. Pilihan: ${Object.keys(TERNAK_PARAM).join(', ')}`);
  const berat = Number(d.beratKg);
  if (!Number.isFinite(berat) || berat <= 0 || berat > 2000) throw new Error('Bobot harus 1-2.000 kg.');
  const skema = kunci(d.skema).toLowerCase() || 'per_kg';
  const hari = Number(d.hariPemeliharaan ?? 0);
  let hargaJual;
  if (skema === 'per_ekor') {
    hargaJual = Number(d.hargaEkor) || 0;
    if (hargaJual <= 0) throw new Error('Skema per_ekor butuh hargaEkor.');
  } else {
    hargaJual = berat * (Number(d.hargaPerKg) || param.hargaKg);
  }
  const biayaPakan = hari > 0 ? Math.round(hari * param.pakanHarian) : 0;
  const margin = biayaPakan ? Math.round(hargaJual - biayaPakan) : null;
  return {
    hargaJual, biayaPakan, margin,
    teks: `🐄 *Estimasi Harga ${jenis}*\n◉ Bobot: ${berat} kg\n◉ Harga jual: ${rp(hargaJual)}${biayaPakan ? `\n◉ Biaya pakan ${hari} hari: ${rp(biayaPakan)}\n◉ Estimasi margin: ${rp(margin)}` : ''}\n\n_Cek harga pasar ternak terdekat — harga berubah per musim & Qurban._`,
  };
}

// ============================================================
// #666 BUDIDAYA IKAN AIR TAWAR
// ============================================================
const IKAN = {
  lele: { kolam: 'Kolam terpal 2×3 m cukup 500-1.000 benih', tebar: 'Benih 5-7 cm, tebar 100-150 ekor/m²', pakan: 'Pelet 3-4% dari bobot, 2× sehari', panen: '60-90 hari, bobot 7-10 ekor/kg', modal: '±Rp 800.000 per kolam terpal 2×3 m' },
  nila: { kolam: 'Kolam/bak 1×2 m minimal 40 cm air', tebar: 'Benih 5 cm, 50-75 ekor/m²', pakan: 'Pelet 25-30% protein 3% bobot', panen: '4-5 bulan, bobot 200-350 g', modal: '±Rp 600.000 per bak' },
  gurame: { kolam: 'Kolam tanah/pertanian air tenang, 1 m² 5-7 ekor', tebar: 'Benih 10 cm', pakan: 'Pelet + pellet hijau (kayambu)', panen: '12-18 bulan, bobot 500 g-1 kg', modal: '±Rp 2.000.000 per 100 m²' },
  patin: { kolam: 'Kolam air menggenang min 1 m', tebar: 'Benih 7-10 cm, 25-40 ekor/m²', pakan: 'Pelet 28% protein 3-5% bobot', panen: '8-12 bulan, bobot 0,8-1,2 kg', modal: '±Rp 3.500.000 per 100 m²' },
  bawal: { kolam: 'Kolam beton/terpal min 80 cm air', tebar: 'Benih 5-7 cm, 30-50 ekor/m²', pakan: 'Pelet 25% + sayuran hijau', panen: '5-7 bulan, bobot 400-600 g', modal: '±Rp 1.800.000 per 100 m²' },
};

/** @param {string} [jenis] */
export function ikanBudidaya(jenis) {
  if (!kunci(jenis)) {
    const daftar = Object.keys(IKAN).map((n) => `◉ ${n}`).join('\n');
    return { teks: `🐟 Ikan air tawar tersedia:\n${daftar}\n\nContoh: .ikanbudidaya lele` };
  }
  const i = cariBank(jenis, 'ikan budidaya', IKAN);
  return { item: i, teks: `🐟 *Budidaya ${i.nama}*\n◉ Kolam: ${i.kolam}\n◉ Tebar: ${i.tebar}\n◉ Pakan: ${i.pakan}\n◉ Panen: ${i.panen}\n◉ Modal: ${i.modal}\n\n*Kunci sukses:* kualitas air (ganti 20-30% tiap pekan) + konsistensi jadwal pakan.` };
}

// ============================================================
// #667 PAKAN IKAN
// ============================================================
const PAKAN = {
  pelet: { protein: '28-32%', harga: 'Rp 12.000-15.000/kg', cocok: 'Lele, nila, patin, bawal', catatan: 'Praktis & stabil — utama untuk budidaya intensif.' },
  pakan_alami: { protein: 'Bervariasi', harga: 'Murah/gratis', cocok: 'Anakan semua ikan', catatan: 'Moina, kutu air, cacing sutra — tinggi nutrisi untuk benih.' },
  magot: { protein: '40-45%', harga: 'Rp 3.000-8.000/kg (bisa budidaya sendiri)', cocok: 'Lele, nila, bawal', catatan: 'Mengganti 30-50% pelet — hemat besar. Budidaya dari sampah organik.' },
  cacing: { protein: '60%+ (kering)', harga: 'Rp 20.000-40.000/kg', cocok: 'Anakan, induk sebelum pemijahan', catatan: 'Cacing sutra/cacing tanah — pakan stimulan.' },
  'dedak fermentasi': { protein: '12-16%', harga: 'Rp 5.000-7.000/kg', cocok: 'Lele kolam terbuka, gurame pelengkap', catatan: 'Fermentasi 3-7 hari dengan EM4 — wangi, daya cerna naik.' },
  'pakan buatan': { protein: 'Tergantung resep', harga: 'Rp 6.000-10.000/kg', cocok: 'Skala menengah', catatan: 'Ikan rucah + dedak + tepung tapioka, bentuk pelet. Uji kelayakan dulu.' },
};

/** @param {string} [jenis] */
export function pakanIkanPanduan(jenis) {
  if (!kunci(jenis)) {
    const daftar = Object.keys(PAKAN).map((n) => `◉ ${n} — ${PAKAN[n].protein}`).join('\n');
    return { teks: `🐠 Jenis pakan:\n${daftar}\n\nContoh: .pakanikan magot` };
  }
  const p = cariBank(jenis, 'pakan ikan', PAKAN);
  return { item: p, teks: `🐠 *Pakan ${p.nama}*\n◉ Protein: ${p.protein}\n◉ Harga: ${p.harga}\n◉ Cocok: ${p.cocok}\n◉ Catatan: ${p.catatan}` };
}

// ============================================================
// #668 PUPUK ORGANIK CAIR
// ============================================================
const POC = {
  empok: { bahan: 'Sampah organik (sayur/buah busuk) 1 bagian + air 3 bagian + EM4 100 ml + molase 100 ml per tong 20 L', fermentasi: '14-21 hari, buka tutup tiap 2 hari (buang gas)', pakai: '10-20 ml/liter air, semprot tanah/daun tiap 7-10 hari' },
  mol_banana: { bahan: 'Kulit pisang 1 kg + gula merah 250 g + air 3 L', fermentasi: '14 hari dalam wadah tertutup gelap', pakai: '5-10 ml/liter — tinggi kalium untuk pembuahan' },
  mol_tanah: { bahan: 'Tanah hutan/kebun sehat 1 kg + air kelapa 1 L + gula 200 g + air 4 L', fermentasi: '7-14 hari (kocok tiap hari)', pakai: '10 ml/liter — menghidupkan mikroorganisme tanah' },
  urine_sapi: { bahan: 'Urine sapi segar 10 L + EM4 200 ml + molase 200 ml', fermentasi: '21 hari (tutup rapat, buang gas tiap 3 hari)', pakai: '20-30 ml/liter — nitrogen tinggi untuk fase vegetatif' },
};

/** @param {string} [bahan] */
export function pocPanduan(bahan) {
  if (!kunci(bahan)) {
    const daftar = Object.keys(POC).map((n) => `◉ ${n}`).join('\n');
    return { teks: `🧪 Resep POC (pupuk organik cair):\n${daftar}\n\nContoh: .poc empok` };
  }
  const p = cariBank(bahan, 'resep POC', POC);
  return { item: p, teks: `🧪 *POC ${p.nama}*\n◉ Bahan: ${p.bahan}\n◉ Fermentasi: ${p.fermentasi}\n◉ Cara pakai: ${p.pakai}\n\n_Tanda jadi: bau asam segar (bukan busuk), warna cokelat kehitaman._` };
}

// ============================================================
// #669 MENDAKI GUNUNG
// ============================================================
const GUNUNG = {
  semeru: { tinggi: 3676, level: 'Sulit', durasi: '2-3 hari', tiket: 'Rp 25.000-100.000 (weekend/WNA)', catatan: 'Wajib booking online; ranu kumbolo dingin 0-5°C; ada batas kuota pendakian harian.' },
  rinjani: { tinggi: 3726, level: 'Sulit', durasi: '3-4 hari', tiket: 'Rp 150.000-500.000 + wajib guide & porter', catatan: 'Sembalun naik — Senaru turun paling populer; wajib ranger.' },
  merbabu: { tinggi: 3145, level: 'Menengah', durasi: '2 hari 1 malam', tiket: 'Rp 20.000-50.000', catatan: 'Jalur Selo paling populer; kamping Sabana Tektek.' },
  prau: { tinggi: 2565, level: 'Pemula-Menengah', durasi: '2 hari 1 malam', tiket: '±Rp 20.000', catatan: 'Dieng — sejuk, kabut sering turun sore; kamping puncak terbatas.' },
  lawu: { tinggi: 3265, level: 'Menengah', durasi: '2 hari 1 malam', tiket: '±Rp 25.000', catatan: 'Jalur Candi Ceto populer; sumber air terbatas di atas pos 3.' },
  papandayan: { tinggi: 2665, level: 'Pemula', durasi: '1-2 hari', tiket: '±Rp 25.000', catatan: 'Kawah & edelweis hampir di jalur — cocok pendaki pertama.' },
  gede: { tinggi: 2958, level: 'Menengah', durasi: '2 hari 1 malam', tiket: 'Rp 27.500 weekend', catatan: 'Wajib booking TNGGP online; jalur Cibodas/Cipanas/Gunung Putri.' },
  sindoro_sumbing: { tinggi: '3136 / 3371 m', level: 'Menengah', durasi: '2 hari 1 malam', tiket: '±Rp 20.000', catatan: 'Pasangan kembar; Sindoro lebih landai, Sumbing lebih kasar.' },
};
const TAS_MENDAKI = ['Jaket gunung & rain cover', 'Headlamp + baterai cadangan', 'Sleeping bag (suhu <5°C)', 'Matras, tenda (1 per 3 orang)', 'Kompor portable + gas + makanan instan', 'Air 2-3 L + tabung isi ulang', 'Obat P3K + pribadi', 'Powerbank + kabel', 'Sarung tangan & beanie', 'Dokumen & uang tunai kecil'];

/** @param {string} [gunung] */
export function mendakiPanduan(gunung) {
  const disclaimer = '⚠️ Gunung bukan main: daftar resmi (SINDO/SIMABA), patuhi batas pendakian, utamakan keselamatan — batal bila cuaca ekstrem.';
  if (!kunci(gunung)) {
    const daftar = Object.entries(GUNUNG).map(([n, g]) => `◉ ${n} — ${g.tinggi} mdpl (${g.level})`).join('\n');
    return { teks: `⛰️ Gunung populer:\n${daftar}\n\n*Checklist tas:*\n${TAS_MENDAKI.map((t) => `◉ ${t}`).join('\n')}\n\n${disclaimer}\n\nContoh: .mendaki prau` };
  }
  const g = cariBank(gunung, 'gunung', GUNUNG);
  return { item: g, teks: `⛰️ *Gunung ${g.nama}*\n◉ Tinggi: ${g.tinggi} mdpl · Level: ${g.level}\n◉ Durasi: ${g.durasi}\n◉ Tiket: ${g.tiket}\n◉ Catatan: ${g.catatan}\n\n*Checklist wajib:* ${TAS_MENDAKI.slice(0, 6).join(' · ')}\n\n${disclaimer}` };
}

// ============================================================
// #670 JALUR PENDAKIAN
// ============================================================
const JALUR = {
  semeru: [{ jalur: 'Ranu Pani', durasi: '8-10 jam ke Ranu Kumbolo', pos: 'Wateng Rejeng, Ranu Kumbolo, Kalimati', air: 'Ranu Kumbolo (wajib filter/boil)' }, { jalur: 'Ayek-ayek (via Malang selatan)', durasi: 'Lebih panjang, jarang dipakai', pos: '—', air: 'Terbatas' }],
  merbabu: [{ jalur: 'Selo (Boyolali)', durasi: '5-6 jam', pos: 'Pos 1-3, Sabana Tektek', air: 'Sumber air di pos 2' }, { jalur: 'Wekas (Salatiga)', durasi: '6-7 jam', pos: 'Pos 1-4', air: 'Terbatas, bawa sendiri' }],
  prau: [{ jalur: 'Patak Banteng', durasi: '4-5 jam', pos: 'Pos 1-5, puncak', air: 'Sumber air di pos 2 musiman' }, { jalur: 'Dieng Kulon', durasi: '5-6 jam', pos: 'Pos 1-4', air: 'Bawa sendiri' }],
  gede: [{ jalur: 'Cibodas', durasi: '6-7 jam', pos: 'Cibeureum, Hot Spring, Alang-alang Suryakencana', air: 'Air panas & sumber Cibeureum' }, { jalur: 'Gunung Putri', durasi: '5-6 jam', pos: 'Lebih pendek & curam', air: 'Terbatas' }],
  lawu: [{ jalur: 'Candi Ceto', durasi: '6-7 jam', pos: 'Pos 1-4 (Pondok Helipad)', air: 'Sumber pos 3 (musiman)' }, { jalur: 'Cemoro Sewu', durasi: '7-8 jam', pos: 'Pos 1-5', air: 'Terbatas' }],
};

/** @param {string} gunung @param {string} [jalur] */
export function jalurPendakian(gunung, jalur) {
  const g = kunci(gunung).toLowerCase();
  const jalurGunung = Object.keys(JALUR).find((n) => n.includes(g) || g.includes(n));
  if (!jalurGunung) throw new Error(`Jalur untuk "${gunung}" tidak tersedia. Gunung yang ada: ${Object.keys(JALUR).join(', ')}`);
  const daftar = JALUR[jalurGunung];
  const pilih = jalur ? daftar.find((j) => j.jalur.toLowerCase().includes(kunci(jalur).toLowerCase())) : daftar[0];
  if (!pilih) throw new Error(`Jalur "${jalur}" tidak ada di ${jalurGunung}. Pilihan: ${daftar.map((j) => j.jalur).join(', ')}`);
  return {
    item: pilih,
    teks: `🥾 *Jalur ${pilih.jalur} — ${jalurGunung}*\n◉ Durasi: ${pilih.durasi}\n◉ Pos: ${pilih.pos}\n◉ Air: ${pilih.air}\n\n_Turun lebih cepat dari naik; mulai jam 2 pagi bila mengejar sunrise di puncak._`,
  };
}

// ============================================================
// #671 BERKEMAH
// ============================================================
/** @param {{ hari?: number, orang?: number }} [o] */
export function kemahChecklist(o = {}) {
  const hari = Math.min(14, Math.max(1, Number(o.hari ?? 2)));
  const orang = Math.min(50, Math.max(1, Number(o.orang ?? 4)));
  const perOrang = ['Tenda kecil / share tenda (1 per 3 orang)', 'Sleeping bag & matras', 'Headlamp + baterai cadangan', 'Piring, sendok, tumbler (bukan plastik sekali pakai)', 'Jaket hangat & baju cadangan', 'Obat pribadi & P3K'];
  const perTim = ['Kompor portable + gas (1 per 4 orang)', 'Makanan: mi instan, nasi goreng bumbu instan, telur, sarden', 'Air minum 3 L/orang/hari + filter/tablet', 'Tali tambahan & paracord', 'Sekop kecil & kantong sampah wajib', 'Obat nyamuk & lilin'];
  const sewa = (hari * orang * 35_000) + (hari * 50_000);
  return {
    teks: `🏕️ *Berkemah ${hari} hari, ${orang} orang*\n\n*Per orang:*\n${perOrang.map((t) => `◉ ${t}`).join('\n')}\n\n*Per tim:*\n${perTim.map((t) => `◉ ${t}`).join('\n')}\n\n*Aturan Leave No Trace (7 poin):*\n◉ Rencanakan sebelum berangkat\n◉ Tetap di jalur & tanah yang tahan jejak\n◉ Bawa semua sampah pulang\n◉ Biarkan apa yang kamu temukan\n◉ Minimalisir jejak api (pakai kompor)\n◉ Hormati satwa liar\n◉ Sopan ke pengunjung lain\n\n*Estimasi sewa alat:* ±${rp(sewa)} (tenda, kompor, sleeping bag) — sering lebih murah dari beli.\n\n_Lokasi kamping: min 200 m dari sumber air, hindari tepian sungai saat musim hujan._`,
  };
}

// ============================================================
// #672 LOG PENGAMATAN (persisten per userId — pengamatan.json)
// ============================================================
const PENGAMATAN_MAX = 300;
const pengamatanDb = /** @type {Record<string, any[]>} */ (muat('pengamatan.json', {}));

function simpanPengamatan() { simpan('pengamatan.json', pengamatanDb); }

/** @param {unknown} userId @param {{ jenis: string, nama: string, lokasi?: string, catatan?: string, tanggal?: string }} d */
export function pengamatanCatat(userId, d) {
  const id = kunci(userId);
  const daftar = pengamatanDb[id] || (pengamatanDb[id] = []);
  if (daftar.length >= PENGAMATAN_MAX) throw new Error(`Log pengamatan penuh (maks ${PENGAMATAN_MAX}).`);
  const jenis = kunci(d.jenis).toLowerCase();
  if (!['burung', 'tanaman'].includes(jenis)) throw new Error('Jenis: burung atau tanaman.');
  const nama = kunci(d.nama);
  if (!nama) throw new Error('Nama burung/tanaman wajib diisi.');
  const rec = {
    id: `pg-${daftar.length + 1}`,
    jenis, nama,
    lokasi: kunci(d.lokasi) || '-',
    catatan: kunci(d.catatan) || '',
    tanggal: kunci(d.tanggal) || tglWib(),
    t: Date.now(),
  };
  daftar.push(rec);
  simpanPengamatan();
  return { ...rec };
}

/** @param {unknown} userId @param {string} [jenis] */
export function pengamatanList(userId, jenis) {
  let daftar = pengamatanDb[kunci(userId)] || [];
  if (kunci(jenis)) {
    const j = kunci(jenis).toLowerCase();
    daftar = daftar.filter((r) => r.jenis === j);
  }
  return [...daftar].reverse();
}

/** @param {unknown} userId */
export function pengamatanRekap(userId) {
  const daftar = pengamatanDb[kunci(userId)] || [];
  if (!daftar.length) throw new Error('Log pengamatan kosong. Catat: .pengamatan <burung|tanaman> <nama>');
  const perJenis = {};
  const hitung = {};
  for (const r of daftar) {
    perJenis[r.jenis] = (perJenis[r.jenis] || 0) + 1;
    hitung[r.nama] = (hitung[r.nama] || 0) + 1;
  }
  const top = Object.entries(hitung).sort((a, b) => b[1] - a[1]).slice(0, 5)
    .map(([n, c]) => `◉ ${n} — ${c}×`).join('\n');
  return {
    total: daftar.length,
    teks: `🔭 *Log Pengamatan* — ${daftar.length} catatan\n` +
      Object.entries(perJenis).map(([j, c]) => `◉ ${j}: ${c}`).join('\n') +
      `\n\n*Sering teramati:*\n${top}`,
  };
}

/** @param {unknown} userId @param {string} idLog */
export function pengamatanHapus(userId, idLog) {
  const id = kunci(userId);
  const daftar = pengamatanDb[id] || [];
  const i = daftar.findIndex((r) => r.id === kunci(idLog));
  if (i < 0) throw new Error(`Catatan "${idLog}" tidak ada.`);
  const [dihapus] = daftar.splice(i, 1);
  simpanPengamatan();
  return { dihapus, sisa: daftar.length };
}

/** Untuk pesan bantuan. */
export function taniBankList() {
  return { bibit: Object.keys(BIBIT), pupuk: Object.keys(PUPUK_DOSIS), gunung: Object.keys(GUNUNG), ikan: Object.keys(IKAN), pakan: Object.keys(PAKAN), poc: Object.keys(POC) };
}
