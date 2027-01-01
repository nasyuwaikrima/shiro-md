// Kalkulator investasi & keuangan pribadi (tanpa jaringan): dividen & passive
// income, yield SBN, DCA saham, risk/reward, jurnal trading persisten,
// position sizing, emas, pelunasan utang (snowball/avalanche), inflasi,
// net worth, dan simulasi KUR. Semua hasil edukasi — bukan rekomendasi.
// Dipakai command .dividen .sbn .dca .rr .jurnal .sizing .emas .lunasin
// .inflasi .networth .kur.

import { randomUUID } from 'node:crypto';
import path from 'node:path';
import { DATA_DIR } from '../paths.js';
import { JsonStore } from '../infrastructure/storage/json-store.js';
import { wibDate } from './quotes.js';

export const JURNAL_DB = path.join(DATA_DIR, 'trading-journal.json');
export const JURNAL_MAX = 1000;
export const PELUNASAN_MAX_UTANG = 20;
export const PELUNASAN_BULAN_MAX = 600;
export const SIZING_MODAL_MIN = 100_000;
export const SIZING_MODAL_MAX = 10_000_000;
export const INFLASI_TAHUN_MAX = 100;
export const NETWORTH_ITEM_MAX = 50;

const DISCLAIMER = '_Edukasi keuangan, bukan rekomendasi investasi._';

const jurnalStore = new JsonStore({ file: JURNAL_DB });
const jurnalDb = jurnalStore.load();

function saveJurnal() {
  jurnalStore.write(jurnalDb);
}

function positif(nilai, nama) {
  const n = Number(nilai);
  if (!Number.isFinite(n) || n <= 0) {
    throw new Error(`${nama} harus angka lebih dari 0.`);
  }
  return n;
}

function rentang(nilai, min, max, nama) {
  const n = Number(nilai);
  if (!Number.isFinite(n) || n < min || n > max) {
    throw new Error(`${nama} harus di antara ${min} dan ${max}.`);
  }
  return n;
}

function bulat2(nilai) {
  return Math.round(nilai * 100) / 100;
}

/** @returns {string} */
function rupiah(nilai) {
  return `Rp ${Math.round(nilai).toLocaleString('id-ID')}`;
}

/**
 * Dividen & passive income: proyeksi pendapatan dari yield aset.
 * @param {{ modal: number, yieldPersen: number }} opts
 * @returns {{ modal: number, yieldPersen: number, perTahun: number, perBulan: number, yieldWajar: boolean, catatan: string }}
 */
export function dividenHitung({ modal, yieldPersen }) {
  const m = positif(modal, 'Modal');
  const y = rentang(yieldPersen, 0, 100, 'Yield dividen');
  const perTahun = Math.round((m * y) / 100);
  const perBulan = Math.round(perTahun / 12);
  let catatan;
  if (y < 3) {
    catatan = 'Yield rendah — sekelas deposito. Cari aset beryield lebih tinggi bila profil risiko cocok.';
  } else if (y <= 12) {
    catatan = 'Yield wajar untuk saham dividen/blue chip.';
  } else {
    catatan = 'Yield sangat tinggi — rawan value trap, dividen bisa dipangkas kapan saja.';
  }
  return { modal: m, yieldPersen: y, perTahun, perBulan, yieldWajar: y >= 3 && y <= 12, catatan };
}

/**
 * Modal dibutuhkan agar passive income mencapai target bulanan.
 * @param {{ targetBulanan: number, yieldPersen: number }} opts
 * @returns {{ targetBulanan: number, yieldPersen: number, perTahun: number, modalDibutuhkan: number }}
 */
export function passiveIncome({ targetBulanan, yieldPersen }) {
  const t = positif(targetBulanan, 'Target bulanan');
  const y = Number(yieldPersen);
  if (!Number.isFinite(y) || y <= 0 || y > 100) {
    throw new Error('Yield harus angka lebih dari 0 sampai 100.');
  }
  const perTahun = Math.round(t * 12);
  const modalDibutuhkan = Math.round((perTahun * 100) / y);
  return { targetBulanan: t, yieldPersen: y, perTahun, modalDibutuhkan };
}

/**
 * Yield obligasi/SBN atas harga beli (bukan hanya kupon atas nominal).
 * @param {{ nominal: number, kuponPersen: number, hargaBeli?: number, tenorTahun: number }} opts
 * @returns {{ nominal: number, kuponPersen: number, hargaBeli: number, tenorTahun: number, kuponPerTahun: number, kuponPerBulan: number, yieldPersen: number, totalKupon: number }}
 */
export function sbnYield({ nominal, kuponPersen, hargaBeli = nominal, tenorTahun }) {
  const n = positif(nominal, 'Nominal');
  const k = rentang(kuponPersen, 0, 30, 'Kupon');
  const harga = positif(hargaBeli, 'Harga beli');
  const tenor = Math.round(Number(tenorTahun));
  if (!Number.isInteger(tenor) || tenor < 1 || tenor > 30) {
    throw new Error('Tenor harus 1-30 tahun.');
  }
  const kuponPerTahun = Math.round((n * k) / 100);
  return {
    nominal: n,
    kuponPersen: k,
    hargaBeli: harga,
    tenorTahun: tenor,
    kuponPerTahun,
    kuponPerBulan: Math.round(kuponPerTahun / 12),
    yieldPersen: bulat2((kuponPerTahun / harga) * 100),
    totalKupon: Math.round(kuponPerTahun * tenor),
  };
}

/**
 * Simulasi arus kupon SBN per tahun — kupon TIDAK majemuk (tidak di-reinvestasi).
 * @param {{ modal: number, kuponPersen: number, tahun: number }} opts
 * @returns {{ modal: number, kuponPersen: number, tahun: number, kuponPerTahun: number, kuponPerBulan: number, totalKupon: number, tabel: Array<{ tahun: number, kupon: number, totalKupon: number }>, catatan: string }}
 */
export function sbnSimulasi({ modal, kuponPersen, tahun }) {
  const m = positif(modal, 'Modal');
  const k = rentang(kuponPersen, 0, 30, 'Kupon');
  const t = Math.round(Number(tahun));
  if (!Number.isInteger(t) || t < 1 || t > 30) {
    throw new Error('Tenor harus 1-30 tahun.');
  }
  const kuponPerTahun = Math.round((m * k) / 100);
  const tabel = [];
  let total = 0;
  for (let th = 1; th <= t; th++) {
    total += kuponPerTahun;
    tabel.push({ tahun: th, kupon: kuponPerTahun, totalKupon: total });
  }
  return {
    modal: m,
    kuponPersen: k,
    tahun: t,
    kuponPerTahun,
    kuponPerBulan: Math.round(kuponPerTahun / 12),
    totalKupon: total,
    tabel,
    catatan: 'Kupon SBN dibayarkan rutin dan tidak otomatis majemuk — reinvestasi dihitung terpisah.',
  };
}

/**
 * Dollar cost averaging: beli rutin jumlah rupiah tetap, harga naik-turun.
 * Harga tiap bulan diinterpolasi linear hargaAwal → hargaAkhir.
 * @param {{ setoranBulanan: number, bulan: number, hargaAwal: number, hargaAkhir: number }} opts
 * @returns {{ setoranBulanan: number, bulan: number, hargaAwal: number, hargaAkhir: number, totalSetoran: number, unitTotal: number, rataRataHarga: number, nilaiAkhir: number, profit: number, profitPersen: number }}
 */
export function dcaSimulasi({ setoranBulanan, bulan, hargaAwal, hargaAkhir }) {
  const s = positif(setoranBulanan, 'Setoran bulanan');
  const n = Math.round(Number(bulan));
  if (!Number.isInteger(n) || n < 1 || n > 600) {
    throw new Error('Jumlah bulan harus 1-600.');
  }
  const awal = positif(hargaAwal, 'Harga awal');
  const akhir = positif(hargaAkhir, 'Harga akhir');
  let unitTotal = 0;
  for (let i = 1; i <= n; i++) {
    const harga = n === 1 ? awal : awal + ((akhir - awal) * (i - 1)) / (n - 1);
    unitTotal += s / harga;
  }
  const totalSetoran = s * n;
  const nilaiAkhir = unitTotal * akhir;
  const profit = nilaiAkhir - totalSetoran;
  return {
    setoranBulanan: s,
    bulan: n,
    hargaAwal: awal,
    hargaAkhir: akhir,
    totalSetoran,
    unitTotal: Math.round(unitTotal * 10_000) / 10_000,
    rataRataHarga: bulat2(totalSetoran / unitTotal),
    nilaiAkhir: Math.round(nilaiAkhir),
    profit: Math.round(profit),
    profitPersen: bulat2((profit / totalSetoran) * 100),
  };
}

/**
 * Risk/reward rasio trading: risiko (entry→stop) vs reward (entry→target).
 * @param {{ entry: number, stop: number, target: number }} opts
 * @returns {{ entry: number, stop: number, target: number, riskPerUnit: number, rewardPerUnit: number, rr: number, layak: boolean }}
 */
export function riskReward({ entry, stop, target }) {
  const e = positif(entry, 'Harga entry');
  const s = positif(stop, 'Stop loss');
  const t = positif(target, 'Target');
  if (s >= e) throw new Error('Stop loss harus di bawah harga entry.');
  if (t <= e) throw new Error('Target harus di atas harga entry.');
  const riskPerUnit = e - s;
  const rewardPerUnit = t - e;
  const rr = bulat2(rewardPerUnit / riskPerUnit);
  return { entry: e, stop: s, target: t, riskPerUnit, rewardPerUnit, rr, layak: rr >= 2 };
}

/**
 * Catat transaksi trading ke jurnal (persisten di trading-journal.json).
 * Win/loss dihitung otomatis dari arah, harga masuk/keluar, dan lot.
 * @param {string} userId
 * @param {{ aset: string, arah: 'buy'|'sell', masuk: number, keluar: number, lot?: number, catatan?: string }} opts
 * @returns {{ id: string, tanggal: string, aset: string, arah: 'buy'|'sell', masuk: number, keluar: number, lot: number, profit: number, hasil: 'win'|'loss'|'draw', catatan: string }}
 */
export function jurnalCatat(userId, { aset, arah, masuk, keluar, lot = 1, catatan = '' }) {
  if (!userId) throw new Error('UserId wajib diisi.');
  const kode = String(aset ?? '').trim().slice(0, 24);
  if (!kode) throw new Error('Aset wajib diisi.');
  if (arah !== 'buy' && arah !== 'sell') {
    throw new Error('Arah harus buy atau sell.');
  }
  const masukN = positif(masuk, 'Harga masuk');
  const keluarN = positif(keluar, 'Harga keluar');
  const lotN = positif(lot, 'Lot');
  const profitUnit = arah === 'buy' ? keluarN - masukN : masukN - keluarN;
  const profit = Math.round(profitUnit * lotN);
  const items = jurnalDb[userId] || [];
  if (items.length >= JURNAL_MAX) {
    throw new Error(`Maksimal ${JURNAL_MAX} catatan jurnal — bersihkan dulu.`);
  }
  const { dateKey } = wibDate();
  /** @type {'win'|'loss'|'draw'} */
  const hasil = profit > 0 ? 'win' : profit < 0 ? 'loss' : 'draw';
  const rec = {
    id: `jt-${randomUUID().slice(0, 6)}`,
    tanggal: dateKey,
    aset: kode,
    arah,
    masuk: masukN,
    keluar: keluarN,
    lot: lotN,
    profit,
    hasil,
    catatan: String(catatan ?? '').trim().slice(0, 100),
  };
  jurnalDb[userId] = [rec, ...items];
  saveJurnal();
  return { ...rec };
}

/**
 * Rekap jurnal trading pengguna.
 * @param {string} userId
 * @returns {{ total: number, win: number, loss: number, winRate: number, profitTotal: number, terbesarMenang: number, terbesarRugi: number, terakhir: Array<{ id: string, tanggal: string, aset: string, arah: 'buy'|'sell', profit: number, hasil: string }> }}
 */
export function jurnalRekap(userId) {
  const items = jurnalDb[userId] || [];
  let win = 0;
  let loss = 0;
  let profitTotal = 0;
  let terbesarMenang = 0;
  let terbesarRugi = 0;
  for (const it of items) {
    profitTotal += it.profit;
    if (it.profit > 0) {
      win++;
      terbesarMenang = Math.max(terbesarMenang, it.profit);
    } else if (it.profit < 0) {
      loss++;
      terbesarRugi = Math.min(terbesarRugi, it.profit);
    }
  }
  const total = items.length;
  return {
    total,
    win,
    loss,
    winRate: total > 0 ? bulat2((win / total) * 100) : 0,
    profitTotal: Math.round(profitTotal),
    terbesarMenang,
    terbesarRugi,
    terakhir: items.slice(0, 5).map((it) => ({
      id: it.id,
      tanggal: it.tanggal,
      aset: it.aset,
      arah: it.arah,
      profit: it.profit,
      hasil: it.hasil,
    })),
  };
}

/** Hapus semua catatan jurnal pengguna. @returns {boolean} */
export function jurnalBersih(userId) {
  if (!jurnalDb[userId]?.length) return false;
  delete jurnalDb[userId];
  saveJurnal();
  return true;
}

/**
 * Position sizing: berapa unit yang boleh dibeli agar risiko rupiah pas.
 * @param {{ modal: number, risikoPersen?: number, entry: number, stop: number }} opts
 * @returns {{ modal: number, risikoPersen: number, entry: number, stop: number, risikoRupiah: number, risikoPerUnit: number, unit: number, nilaiPosisi: number, pctModal: number }}
 */
export function positionSizing({ modal, risikoPersen = 1, entry, stop }) {
  const m = Number(modal);
  if (!Number.isFinite(m) || m < SIZING_MODAL_MIN || m > SIZING_MODAL_MAX) {
    throw new Error(`Modal harus angka ${SIZING_MODAL_MIN.toLocaleString('id-ID')} - ${SIZING_MODAL_MAX.toLocaleString('id-ID')}.`);
  }
  const r = rentang(risikoPersen, 0.1, 10, 'Risiko per trade');
  const e = positif(entry, 'Harga entry');
  const s = positif(stop, 'Stop loss');
  if (s >= e) throw new Error('Stop loss harus di bawah harga entry.');
  const risikoRupiah = Math.round((m * r) / 100);
  const risikoPerUnit = e - s;
  const unit = Math.round((risikoRupiah / risikoPerUnit) * 10_000) / 10_000;
  const nilaiPosisi = Math.round(unit * e);
  return {
    modal: m,
    risikoPersen: r,
    entry: e,
    stop: s,
    risikoRupiah,
    risikoPerUnit,
    unit,
    nilaiPosisi,
    pctModal: bulat2((nilaiPosisi / m) * 100),
  };
}

/**
 * Hitung emas dua mode: beli N gram → biaya, atau budget → gram didapat.
 * @param {{ gramBeli?: number, hargaGram: number, budget?: number }} opts
 * @returns {{ mode: 'gram'|'budget', hargaGram: number, gram: number, biaya: number }}
 */
export function emasHitung({ gramBeli, hargaGram, budget }) {
  const harga = positif(hargaGram, 'Harga per gram');
  const pakaiGram = gramBeli !== undefined && gramBeli !== null && String(gramBeli).trim() !== '';
  const pakaiBudget = budget !== undefined && budget !== null && String(budget).trim() !== '';
  if (pakaiGram && pakaiBudget) {
    throw new Error('Pilih salah satu: gram beli atau budget.');
  }
  if (!pakaiGram && !pakaiBudget) {
    throw new Error('Isi gram beli atau budget.');
  }
  if (pakaiGram) {
    const gram = positif(gramBeli, 'Gram');
    return { mode: 'gram', hargaGram: harga, gram, biaya: Math.round(gram * harga) };
  }
  const budgetN = positif(budget, 'Budget');
  return { mode: 'budget', hargaGram: harga, gram: Math.round((budgetN / harga) * 10_000) / 10_000, biaya: budgetN };
}

/**
 * Proyeksi nilai emas bila harga mencapai target.
 * @param {{ gram: number, hargaSekarang: number, targetHarga: number, tahun?: number }} opts
 * @returns {{ gram: number, hargaSekarang: number, targetHarga: number, tahun: number|null, nilaiSekarang: number, nilaiTarget: number, kenaikan: number, kenaikanPersen: number, perTahunPersen: number|null }}
 */
export function emasSimulasi({ gram, hargaSekarang, targetHarga, tahun }) {
  const g = positif(gram, 'Gram');
  const sekarang = positif(hargaSekarang, 'Harga sekarang');
  const target = positif(targetHarga, 'Target harga');
  const adaTahun = tahun !== undefined && tahun !== null && String(tahun).trim() !== '';
  let tahunN = /** @type {number|null} */ (null);
  if (adaTahun) {
    tahunN = Math.round(Number(tahun));
    if (!Number.isInteger(tahunN) || tahunN < 1 || tahunN > 50) {
      throw new Error('Tahun harus 1-50.');
    }
  }
  const nilaiSekarang = Math.round(g * sekarang);
  const nilaiTarget = Math.round(g * target);
  const kenaikan = nilaiTarget - nilaiSekarang;
  const kenaikanPersen = bulat2(((target - sekarang) / sekarang) * 100);
  return {
    gram: g,
    hargaSekarang: sekarang,
    targetHarga: target,
    tahun: tahunN,
    nilaiSekarang,
    nilaiTarget,
    kenaikan,
    kenaikanPersen,
    perTahunPersen: tahunN ? bulat2(kenaikanPersen / tahunN) : null,
  };
}

/**
 * Urutan pelunasan sesuai metode: snowball (sisa terkecil dulu) atau
 * avalanche (bunga tertinggi dulu).
 * @param {Array<{ nama: string, sisa: number, bungaPersen: number, angsuranMin: number }>} items
 * @param {'snowball'|'avalanche'} metode
 * @returns {Array<{ nama: string, sisa: number, bungaPersen: number, angsuranMin: number }>}
 */
function urutkanUtang(items, metode) {
  const urut = [...items];
  if (metode === 'snowball') {
    urut.sort((a, b) => a.sisa - b.sisa);
  } else {
    urut.sort((a, b) => b.bungaPersen - a.bungaPersen || a.sisa - b.sisa);
  }
  return urut;
}

/**
 * Simulasi bulanan: bunga diakrui dulu, bayar angsuran minimum semua utang,
 * ekstra (+ kuota minimum yang tak terpakai) dihujamkan ke utang target.
 * @param {Array<{ nama: string, sisa: number, bungaPersen: number, angsuranMin: number }>} urutan
 * @param {number} ekstraBulanan
 * @returns {{ urutan: Array<{ nama: string, sisaAwal: number, bungaPersen: number, bulanLunas: number, bungaDibayar: number }>, totalBunga: number, bulanLunas: number }}
 */
function simPelunasan(urutan, ekstraBulanan) {
  const state = urutan.map((u) => ({
    nama: u.nama,
    sisaAwal: u.sisa,
    bungaPersen: u.bungaPersen,
    angsuranMin: u.angsuranMin,
    sisa: u.sisa,
    bungaDibayar: 0,
    bulanLunas: 0,
  }));
  let totalBunga = 0;
  let bulan = 0;
  let aktif = state.filter((s) => s.sisa > 0).length;
  while (aktif > 0 && bulan < PELUNASAN_BULAN_MAX) {
    bulan++;
    for (const s of state) {
      if (s.sisa <= 0) continue;
      const bunga = (s.sisa * s.bungaPersen) / 100 / 12;
      s.sisa += bunga;
      s.bungaDibayar += bunga;
      totalBunga += bunga;
    }
    let bebas = 0;
    for (const s of state) {
      if (s.sisa <= 0) continue;
      const bayar = Math.min(s.angsuranMin, s.sisa);
      bebas += s.angsuranMin - bayar;
      s.sisa -= bayar;
      if (s.sisa <= 0.005) {
        s.sisa = 0;
        s.bulanLunas = bulan;
        aktif--;
      }
    }
    let ekstra = ekstraBulanan + bebas;
    for (const s of state) {
      if (ekstra <= 0) break;
      if (s.sisa <= 0) continue;
      const bayar = Math.min(ekstra, s.sisa);
      ekstra -= bayar;
      s.sisa -= bayar;
      if (s.sisa <= 0.005) {
        s.sisa = 0;
        s.bulanLunas = bulan;
        aktif--;
      }
    }
  }
  if (aktif > 0) {
    throw new Error(`Simulasi melebihi ${PELUNASAN_BULAN_MAX} bulan — angsuran minimum terlalu kecil.`);
  }
  return {
    urutan: state.map(({ nama, sisaAwal, bungaPersen, bulanLunas, bungaDibayar }) => ({
      nama,
      sisaAwal,
      bungaPersen,
      bulanLunas,
      bungaDibayar: Math.round(bungaDibayar),
    })),
    totalBunga: Math.round(totalBunga),
    bulanLunas: bulan,
  };
}

/**
 * Strategi pelunasan banyak utang: snowball vs avalanche.
 * @param {{ utang: Array<{ nama: string, sisa: number, bungaPersen: number, angsuranMin: number }>, ekstraBulanan?: number, metode: 'snowball'|'avalanche' }} opts
 * @returns {{ metode: 'snowball'|'avalanche', ekstraBulanan: number, urutan: Array<{ nama: string, sisaAwal: number, bungaPersen: number, bulanLunas: number, bungaDibayar: number }>, totalBunga: number, bulanLunas: number, tanpaEkstra: { totalBunga: number, bulanLunas: number } }}
 */
export function pelunasanUtang({ utang, ekstraBulanan = 0, metode }) {
  if (metode !== 'snowball' && metode !== 'avalanche') {
    throw new Error('Metode harus snowball atau avalanche.');
  }
  if (!Array.isArray(utang) || utang.length < 1 || utang.length > PELUNASAN_MAX_UTANG) {
    throw new Error(`Daftar utang harus 1-${PELUNASAN_MAX_UTANG} item.`);
  }
  const ekstra = Number(ekstraBulanan);
  if (!Number.isFinite(ekstra) || ekstra < 0) {
    throw new Error('Ekstra bulanan harus angka 0 atau lebih.');
  }
  const bersih = utang.map((u) => {
    const nama = String(u?.nama ?? '').trim().slice(0, 24);
    if (!nama) throw new Error('Nama utang wajib diisi.');
    return {
      nama,
      sisa: positif(u.sisa, `Sisa utang ${nama}`),
      bungaPersen: rentang(u.bungaPersen, 0, 100, `Bunga ${nama}`),
      angsuranMin: Number(u.angsuranMin ?? 0) || 0,
    };
  });
  for (const u of bersih) {
    if (!Number.isFinite(u.angsuranMin) || u.angsuranMin < 0) {
      throw new Error(`Angsuran minimum ${u.nama} harus angka 0 atau lebih.`);
    }
  }
  const urutan = urutkanUtang(bersih, metode);
  const hasil = simPelunasan(urutan, ekstra);
  const tanpaEkstra = ekstra > 0 ? simPelunasan(urutan, 0) : null;
  return {
    metode,
    ekstraBulanan: ekstra,
    urutan: hasil.urutan,
    totalBunga: hasil.totalBunga,
    bulanLunas: hasil.bulanLunas,
    tanpaEkstra: tanpaEkstra
      ? { totalBunga: tanpaEkstra.totalBunga, bulanLunas: tanpaEkstra.bulanLunas }
      : { totalBunga: hasil.totalBunga, bulanLunas: hasil.bulanLunas },
  };
}

/**
 * Erosi daya beli akibat inflasi + harga barang yang sama di masa depan.
 * @param {{ nominal: number, tahunLalu: number, inflasiPersen?: number }} opts
 * @returns {{ nominal: number, tahunLalu: number, inflasiPersen: number, dayaBeli: number, kenaikanHarga: number, hilangPersen: number }}
 */
export function inflasiNilai({ nominal, tahunLalu, inflasiPersen = 3.5 }) {
  const n = positif(nominal, 'Nominal');
  const t = Math.round(Number(tahunLalu));
  if (!Number.isInteger(t) || t < 1 || t > INFLASI_TAHUN_MAX) {
    throw new Error(`Tahun harus 1-${INFLASI_TAHUN_MAX}.`);
  }
  const i = rentang(inflasiPersen, 0, 100, 'Inflasi');
  const faktor = Math.pow(1 + i / 100, t);
  return {
    nominal: n,
    tahunLalu: t,
    inflasiPersen: i,
    dayaBeli: Math.round(n / faktor),
    kenaikanHarga: Math.round(n * faktor),
    hilangPersen: bulat2((1 - 1 / faktor) * 100),
  };
}

/**
 * Net worth: aset dikurangi hutang + rasio utang terhadap aset.
 * @param {{ aset?: Array<{ nama: string, nilai: number }>, hutang?: Array<{ nama: string, nilai: number }> }} opts
 * @returns {{ totalAset: number, totalHutang: number, netWorth: number, rasioUtang: number, sehat: boolean, kategori: string }}
 */
export function netWorth({ aset = [], hutang = [] } = {}) {
  if (!Array.isArray(aset) || aset.length > NETWORTH_ITEM_MAX) {
    throw new Error(`Daftar aset maksimal ${NETWORTH_ITEM_MAX} item.`);
  }
  if (!Array.isArray(hutang) || hutang.length > NETWORTH_ITEM_MAX) {
    throw new Error(`Daftar hutang maksimal ${NETWORTH_ITEM_MAX} item.`);
  }
  const jumlah = (daftar, label) =>
    daftar.reduce((s, it, idx) => {
      const n = Number(it?.nilai);
      if (!Number.isFinite(n) || n < 0) {
        throw new Error(`${label} #${idx + 1} harus angka 0 atau lebih.`);
      }
      return s + n;
    }, 0);
  const totalAset = Math.round(jumlah(aset, 'Nilai aset'));
  const totalHutang = Math.round(jumlah(hutang, 'Nilai hutang'));
  const rasio = totalAset > 0 ? (totalHutang / totalAset) * 100 : totalHutang > 0 ? 100 : 0;
  const rasioUtang = bulat2(rasio);
  const sehat = rasioUtang < 50;
  return {
    totalAset,
    totalHutang,
    netWorth: totalAset - totalHutang,
    rasioUtang,
    sehat,
    kategori: sehat ? 'Sehat' : 'Waspada',
  };
}

/**
 * Simulasi KUR anuitas: angsuran tetap + total bunga + ringkasan per tahun.
 * @param {{ pokok: number, bungaPersen?: number, tenorBulan: number }} opts
 * @returns {{ pokok: number, bungaPersen: number, tenorBulan: number, angsuranPerBulan: number, totalBayar: number, totalBunga: number, tabel: Array<{ tahun: number, pokok: number, bunga: number, total: number, sisa: number }> }}
 */
export function kurSimulasi({ pokok, bungaPersen = 6, tenorBulan }) {
  const p = Number(pokok);
  if (!Number.isFinite(p) || p < 500_000 || p > 500_000_000) {
    throw new Error('Pokok KUR harus angka 500.000 - 500.000.000.');
  }
  const b = rentang(bungaPersen, 0, 25, 'Bunga KUR');
  const n = Math.round(Number(tenorBulan));
  if (!Number.isInteger(n) || n < 3 || n > 60) {
    throw new Error('Tenor harus 3-60 bulan.');
  }
  const r = b / 100 / 12;
  const angsuran = r === 0 ? p / n : (p * r) / (1 - Math.pow(1 + r, -n));
  const tabel = [];
  let sisa = p;
  let totalBunga = 0;
  for (let m = 1; m <= n; m++) {
    if ((m - 1) % 12 === 0) {
      tabel.push({ tahun: tabel.length + 1, pokok: 0, bunga: 0, total: 0, sisa: 0 });
    }
    const bunga = sisa * r;
    const bayar = Math.min(angsuran, sisa + bunga);
    const pokokBulan = bayar - bunga;
    sisa = Math.max(0, sisa - pokokBulan);
    totalBunga += bunga;
    const baris = tabel[tabel.length - 1];
    baris.pokok += pokokBulan;
    baris.bunga += bunga;
    baris.total += bayar;
    baris.sisa = sisa;
  }
  for (const baris of tabel) {
    baris.pokok = Math.round(baris.pokok);
    baris.bunga = Math.round(baris.bunga);
    baris.total = Math.round(baris.total);
    baris.sisa = Math.round(baris.sisa);
  }
  return {
    pokok: p,
    bungaPersen: b,
    tenorBulan: n,
    angsuranPerBulan: Math.round(angsuran),
    totalBayar: p + Math.round(totalBunga),
    totalBunga: Math.round(totalBunga),
    tabel,
  };
}

// ── Format balasan chat ────────────────────────────────────────────────

/**
 * Format hasil dividenHitung + passiveIncome untuk balasan chat.
 * @param {ReturnType<typeof dividenHitung>|null} hasil
 * @param {ReturnType<typeof passiveIncome>|null} [pasive]
 * @returns {string}
 */
export function formatDividen(hasil, pasive = null) {
  if (!hasil) return '';
  const baris = [
    '💰 *Dividen & Passive Income*',
    '',
    `◉ Modal : ${rupiah(hasil.modal)}`,
    `◉ Yield ${hasil.yieldPersen}% → per tahun : ${rupiah(hasil.perTahun)}`,
    `◉ Per bulan : ${rupiah(hasil.perBulan)}`,
    `◉ Catatan : ${hasil.catatan}`,
  ];
  if (pasive) {
    baris.push(
      '',
      '🎯 *Target Passive Income*',
      `◉ Target ${rupiah(pasive.targetBulanan)}/bln (yield ${pasive.yieldPersen}%)`,
      `◉ Modal dibutuhkan : ${rupiah(pasive.modalDibutuhkan)}`,
    );
  }
  baris.push('', DISCLAIMER);
  return baris.join('\n');
}

/**
 * @param {ReturnType<typeof sbnYield>|ReturnType<typeof sbnSimulasi>} hasil
 * @returns {hasil is ReturnType<typeof sbnSimulasi>}
 */
function isSbnSimulasi(hasil) {
  return 'tabel' in hasil;
}

/**
 * Format hasil sbnYield atau sbnSimulasi untuk balasan chat.
 * @param {ReturnType<typeof sbnYield>|ReturnType<typeof sbnSimulasi>|null} hasil
 * @returns {string}
 */
export function formatSbn(hasil) {
  if (!hasil) return '';
  const baris = [`🏛️ *SBN ${isSbnSimulasi(hasil) ? 'Simulasi Kupon' : 'Yield'}*`, ''];
  if (isSbnSimulasi(hasil)) {
    baris.push(
      `◉ Modal : ${rupiah(hasil.modal)}`,
      `◉ Kupon ${hasil.kuponPersen}%/th : ${rupiah(hasil.kuponPerTahun)}`,
      `◉ Per bulan : ${rupiah(hasil.kuponPerBulan)}`,
      `◉ Tenor ${hasil.tahun} tahun → total kupon : ${rupiah(hasil.totalKupon)} (tanpa reinvestasi)`,
      '',
      ...hasil.tabel.map((t) => `◉ Th ${t.tahun}: kupon ${rupiah(t.kupon)} · akumulasi ${rupiah(t.totalKupon)}`),
      `ℹ️ ${hasil.catatan}`,
    );
  } else {
    baris.push(
      `◉ Nominal : ${rupiah(hasil.nominal)}`,
      `◉ Kupon ${hasil.kuponPersen}%/th : ${rupiah(hasil.kuponPerTahun)}`,
      `◉ Per bulan : ${rupiah(hasil.kuponPerBulan)}`,
      `◉ Harga beli : ${rupiah(hasil.hargaBeli)}`,
      `◉ Yield efektif atas harga : ${hasil.yieldPersen}%`,
      `◉ Total kupon ${hasil.tenorTahun} th : ${rupiah(hasil.totalKupon)}`,
    );
  }
  baris.push('', DISCLAIMER);
  return baris.join('\n');
}

/**
 * Format hasil dcaSimulasi untuk balasan chat.
 * @param {ReturnType<typeof dcaSimulasi>|null} hasil
 * @returns {string}
 */
export function formatDca(hasil) {
  if (!hasil) return '';
  return [
    '📈 *DCA (Rutin Bulanan)*',
    '',
    `◉ Setoran ${rupiah(hasil.setoranBulanan)}/bln × ${hasil.bulan} bln`,
    `◉ Harga ${hasil.hargaAwal} → ${hasil.hargaAkhir}`,
    `◉ Total setoran : ${rupiah(hasil.totalSetoran)}`,
    `◉ Unit terkumpul : ${hasil.unitTotal.toLocaleString('id-ID')}`,
    `◉ Rata-rata harga beli : ${hasil.rataRataHarga}`,
    `◉ Nilai akhir : ${rupiah(hasil.nilaiAkhir)}`,
    `◉ ${hasil.profit >= 0 ? 'Profit' : 'Rugi'} : ${rupiah(Math.abs(hasil.profit))} (${hasil.profitPersen}%)`,
    '',
    DISCLAIMER,
  ].join('\n');
}

/**
 * Format hasil riskReward untuk balasan chat.
 * @param {ReturnType<typeof riskReward>|null} hasil
 * @returns {string}
 */
export function formatRr(hasil) {
  if (!hasil) return '';
  return [
    '⚖️ *Risk / Reward*',
    '',
    `◉ Entry ${hasil.entry} · SL ${hasil.stop} · Target ${hasil.target}`,
    `◉ Risiko/unit : ${hasil.riskPerUnit}`,
    `◉ Reward/unit : ${hasil.rewardPerUnit}`,
    `◉ Rasio R:R : 1 : ${hasil.rr}`,
    `◉ ${hasil.layak ? '✅ Layak (R:R ≥ 2)' : '❌ Kurang layak (R:R < 2)'}`,
    '',
    DISCLAIMER,
  ].join('\n');
}

/**
 * Format rekap jurnal trading untuk balasan chat.
 * @param {ReturnType<typeof jurnalRekap>|null} rekap
 * @returns {string}
 */
export function formatJurnal(rekap) {
  if (!rekap) return '';
  const terakhir = rekap.terakhir.length
    ? rekap.terakhir.map((t) => `◉ \`${t.id}\` ${t.aset} ${t.arah} → ${t.hasil} ${rupiah(t.profit)}`)
    : '◉ (kosong)';
  return [
    '📊 *Jurnal Trading*',
    ...terakhir,
    '',
    `◉ Total catatan : ${rekap.total}`,
    `◉ Win / Loss : ${rekap.win} / ${rekap.loss} (win rate ${rekap.winRate}%)`,
    `◉ Total profit : ${rupiah(rekap.profitTotal)}`,
    `◉ Menang terbesar : ${rupiah(rekap.terbesarMenang)}`,
    `◉ Rugi terbesar : ${rupiah(Math.abs(rekap.terbesarRugi))}`,
    '',
    DISCLAIMER,
  ].join('\n');
}

/**
 * Format hasil positionSizing untuk balasan chat.
 * @param {ReturnType<typeof positionSizing>|null} hasil
 * @returns {string}
 */
export function formatSizing(hasil) {
  if (!hasil) return '';
  return [
    '📐 *Position Sizing*',
    '',
    `◉ Modal : ${rupiah(hasil.modal)}`,
    `◉ Risiko ${hasil.risikoPersen}% : ${rupiah(hasil.risikoRupiah)}`,
    `◉ Entry ${hasil.entry} · SL ${hasil.stop} (risiko ${hasil.risikoPerUnit}/unit)`,
    `◉ Maks unit : ${hasil.unit.toLocaleString('id-ID')}`,
    `◉ Nilai posisi : ${rupiah(hasil.nilaiPosisi)} (${hasil.pctModal}% modal)`,
    '',
    DISCLAIMER,
  ].join('\n');
}

/**
 * Format hasil emasHitung / emasSimulasi untuk balasan chat.
 * @param {ReturnType<typeof emasHitung>|null} hitung
 * @param {ReturnType<typeof emasSimulasi>|null} [simulasi]
 * @returns {string}
 */
export function formatEmas(hitung, simulasi = null) {
  if (!hitung) return '';
  const baris = [
    '🥇 *Tabungan Emas*',
    '',
    `◉ Harga per gram : ${rupiah(hitung.hargaGram)}`,
    hitung.mode === 'gram'
      ? `◉ Beli ${hitung.gram} gram → biaya ${rupiah(hitung.biaya)}`
      : `◉ Budget ${rupiah(hitung.biaya)} → dapat ${hitung.gram} gram`,
  ];
  if (simulasi) {
    baris.push(
      '',
      '🚀 *Proyeksi Target Harga*',
      `◉ Nilai sekarang : ${rupiah(simulasi.nilaiSekarang)}`,
      `◉ Nilai @${simulasi.targetHarga}/gr : ${rupiah(simulasi.nilaiTarget)}`,
      `◉ Kenaikan : ${rupiah(simulasi.kenaikan)} (${simulasi.kenaikanPersen}%)`,
      simulasi.tahun ? `◉ Rata-rata per tahun : ${simulasi.perTahunPersen}%` : '',
    );
  }
  baris.push('', DISCLAIMER);
  return baris.filter(Boolean).join('\n');
}

/**
 * Format hasil pelunasanUtang untuk balasan chat.
 * @param {ReturnType<typeof pelunasanUtang>|null} hasil
 * @returns {string}
 */
export function formatLunasin(hasil) {
  if (!hasil) return '';
  const label = hasil.metode === 'snowball' ? 'sisa terkecil dulu' : 'bunga tertinggi dulu';
  return [
    `❄️ *Pelunasan — ${hasil.metode === 'snowball' ? 'Snowball' : 'Avalanche'}* (${label})`,
    '',
    ...hasil.urutan.map(
      (u, i) =>
        `◉ ${i + 1}. ${u.nama} — lunas bulan ${u.bulanLunas}, bunga ${rupiah(u.bungaDibayar)}`,
    ),
    '',
    `◉ Ekstra bulanan : ${rupiah(hasil.ekstraBulanan)}`,
    `◉ Lunas semua dalam : ${hasil.bulanLunas} bulan`,
    `◉ Total bunga : ${rupiah(hasil.totalBunga)}`,
    `◉ Tanpa ekstra : ${hasil.tanpaEkstra.bulanLunas} bulan, bunga ${rupiah(hasil.tanpaEkstra.totalBunga)}`,
    '',
    DISCLAIMER,
  ].join('\n');
}

/**
 * Format hasil inflasiNilai untuk balasan chat.
 * @param {ReturnType<typeof inflasiNilai>|null} hasil
 * @returns {string}
 */
export function formatInflasi(hasil) {
  if (!hasil) return '';
  return [
    '📉 *Erosi Inflasi*',
    '',
    `◉ Uang ${rupiah(hasil.nominal)} · inflasi ${hasil.inflasiPersen}%/th · ${hasil.tahunLalu} tahun`,
    `◉ Daya beli jadi : ${rupiah(hasil.dayaBeli)} (−${hasil.hilangPersen}%)`,
    `◉ Barang ${rupiah(hasil.nominal)} sekarang → ${rupiah(hasil.kenaikanHarga)}`,
    '',
    DISCLAIMER,
  ].join('\n');
}

/**
 * Format hasil netWorth untuk balasan chat.
 * @param {ReturnType<typeof netWorth>|null} hasil
 * @returns {string}
 */
export function formatNetWorth(hasil) {
  if (!hasil) return '';
  return [
    '🏦 *Net Worth*',
    '',
    `◉ Total aset : ${rupiah(hasil.totalAset)}`,
    `◉ Total hutang : ${rupiah(hasil.totalHutang)}`,
    `◉ Net worth : ${rupiah(hasil.netWorth)}`,
    `◉ Rasio utang : ${hasil.rasioUtang}% → ${hasil.sehat ? '✅ Sehat' : '⚠️ Waspada'} (< 50% dianggap sehat)`,
    '',
    DISCLAIMER,
  ].join('\n');
}

/**
 * Format hasil kurSimulasi untuk balasan chat.
 * @param {ReturnType<typeof kurSimulasi>|null} hasil
 * @returns {string}
 */
export function formatKur(hasil) {
  if (!hasil) return '';
  return [
    '🌾 *Simulasi KUR*',
    '',
    `◉ Pokok : ${rupiah(hasil.pokok)}`,
    `◉ Bunga ${hasil.bungaPersen}%/th · tenor ${hasil.tenorBulan} bulan`,
    `◉ Angsuran/bulan : ${rupiah(hasil.angsuranPerBulan)}`,
    `◉ Total bayar : ${rupiah(hasil.totalBayar)} (bunga ${rupiah(hasil.totalBunga)})`,
    '',
    '*Ringkasan per tahun*',
    ...hasil.tabel.map(
      (t) =>
        `◉ Th ${t.tahun}: pokok ${rupiah(t.pokok)} · bunga ${rupiah(t.bunga)} · sisa ${rupiah(t.sisa)}`,
    ),
    '',
    DISCLAIMER,
  ].join('\n');
}
