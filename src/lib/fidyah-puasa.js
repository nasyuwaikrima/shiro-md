// Fidyah & qadha puasa + kalender puasa sunnah lokal (tanpa jaringan).
// Fidyah: takaran beras 2,5 kg (±750 g makan) per hari puasa — harga beras
// bisa diisi. Puasa sunnah dihitung dari Hijriah (Umm al-Qura via Intl).
// Edukasi fiqih umum — rujuk ustadz/lembaga untuk kasus khusus.
// Dipakai command .fidyah dan .puasa.

import { hijriFromDate } from './calendar-id.js';

export const FIDYAH_BERAS_KG = 2.5;
export const FIDYAH_HARGA_DEFAULT = 12_000;

/**
 * Hitung fidyah: hari puasa × takaran beras × harga beras per kg.
 * @param {number} hariPuasa
 * @param {{ hargaBerasKg?: number }} [opts]
 */
export function hitungFidyah(hariPuasa, { hargaBerasKg = FIDYAH_HARGA_DEFAULT } = {}) {
  const hari = Math.round(Number(hariPuasa));
  if (!Number.isFinite(hari) || hari < 1 || hari > 365) {
    throw new Error('Jumlah hari puasa harus angka 1-365.');
  }
  const harga = Math.round(Number(hargaBerasKg));
  if (!Number.isFinite(harga) || harga < 1_000 || harga > 1_000_000) {
    throw new Error('Harga beras per kg harus angka 1.000-1.000.000.');
  }
  const berasKg = FIDYAH_BERAS_KG * hari;
  const total = Math.round(berasKg * harga);
  return {
    hariPuasa: hari,
    berasKg: Math.round(berasKg * 100) / 100,
    hargaBerasKg: harga,
    total,
    alternatifUang: Math.round(hari * harga),
  };
}

/** Qadha puasa: pengingat jumlah hari yang wajib diganti. */
export function infoQadha(hariPuasa) {
  const hari = Math.round(Number(hariPuasa));
  if (!Number.isFinite(hari) || hari < 1 || hari > 365) {
    throw new Error('Jumlah hari puasa harus angka 1-365.');
  }
  return {
    hariPuasa: hari,
    pesan:
      `Qadha puasa: wajib mengganti ${hari} hari puasa di luar Ramadhan.\n` +
      'Tip: mulai secepatnya, jangan tunggu tahun berikutnya — ada batas waktu bagi yang mampu.',
  };
}

/** Jenis puasa sunnah berdasarkan tanggal Hijriah. */
const PUASA_HIJRI = [
  { hari: [13, 14, 15], bulan: null, nama: 'Ayyamul Bidh (hijriyah putih)' },
  { hari: [9], bulan: 12, nama: 'Tarwiyah' },
  { hari: [10], bulan: 12, nama: 'Arafah (puasa Harami tidak disunahkan)' },
  { hari: [9], bulan: 1, nama: 'Tasu\u2019a' },
  { hari: [10], bulan: 1, nama: 'Asyura' },
  { hari: [1], bulan: 7, nama: 'Hari Rajab (dibantah sebagian ulama)' },
];

const namaHari = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];

function hariMasehiKeKunci(parts) {
  return `${parts.year}-${String(parts.month).padStart(2, '0')}-${String(parts.day).padStart(2, '0')}`;
}

/**
 * Cari puasa sunnah dalam N hari ke depan (termasuk hari ini).
 * @param {{ now?: number, hari?: number }} [opts]
 */
export function puasaSunnahMendatang({ now = Date.now(), hari = 60 } = {}) {
  const jumlah = Math.max(1, Math.min(365, Math.round(Number(hari) || 60)));
  const ms = 24 * 60 * 60 * 1000;
  const hasil = [];
  for (let i = 0; i < jumlah; i++) {
    const waktu = now + i * ms;
    const d = new Date(waktu);
    const parts = {
      year: d.getUTCFullYear(),
      month: d.getUTCMonth() + 1,
      day: d.getUTCDate(),
    };
    const hijri = hijriFromDate(parts);
    const jenis = [];
    for (const aturan of PUASA_HIJRI) {
      if (aturan.bulan && aturan.bulan !== hijri.month) continue;
      if (aturan.hari.includes(hijri.day)) jenis.push(aturan.nama);
    }
    const dow = new Date(Date.UTC(parts.year, parts.month - 1, parts.day)).getUTCDay();
    if (dow === 1 || dow === 4) jenis.push('Senin/Kamis');
    if (jenis.length) {
      hasil.push({
        tanggal: hariMasehiKeKunci(parts),
        hari: namaHari[dow],
        hijri: `${hijri.day} ${hijri.monthName} ${hijri.year} H`,
        jenis,
      });
    }
  }
  return { jumlahHari: jumlah, daftar: hasil };
}

/** Format kalender puasa sunnah untuk balasan chat. */
export function formatPuasaSunnah(hasil) {
  if (!hasil) return '';
  const rows = hasil.daftar.length
    ? hasil.daftar.map((d) => `◉ ${d.hari}, ${d.tanggal} (${d.hijri}) — ${d.jenis.join(', ')}`).join('\n')
    : '◉ Tidak ada puasa sunnah spesifik dalam rentang ini (Senin/Kamis tetap boleh).';
  return (
    `🌙 *Puasa Sunnah ${hasil.jumlahHari} hari ke depan*\n${rows}\n\n` +
    '_Edukasi fiqih umum — konfirmasi rukyat/pendapat lokal._'
  );
}
