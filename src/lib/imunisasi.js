// Jadwal imunisasi anak lokal (data tanam, tanpa jaringan), mengikuti pola
// jadwal Kemenkes/IDAI: HB-0/BCG lahir, HB-Polio-DPT-Hib-PCV-Rotavirus
// 2-4 bulan, Campak/MR 9 & 18 bulan. Edukasi; jadwal resmi ikut puskesmas.
// Dipakai command .imunisasi / .vaksin.

const MS_HARI = 24 * 60 * 60 * 1000;

export const JADWAL_IMUNISASI = [
  {
    ageMonths: 0,
    label: 'Lahir',
    vaccines: ['HB-0', 'BCG'],
  },
  {
    ageMonths: 2,
    label: '2 bulan',
    vaccines: ['HB-2', 'Polio-1', 'DPT-HB-Hib-1', 'PCV-1', 'Rotavirus-1'],
  },
  {
    ageMonths: 3,
    label: '3 bulan',
    vaccines: ['Polio-2', 'DPT-HB-Hib-2'],
  },
  {
    ageMonths: 4,
    label: '4 bulan',
    vaccines: ['Polio-3', 'DPT-HB-Hib-3', 'PCV-2', 'Rotavirus-2'],
  },
  {
    ageMonths: 9,
    label: '9 bulan',
    vaccines: ['Campak/MR-1'],
  },
  {
    ageMonths: 18,
    label: '18 bulan',
    vaccines: ['DPT-HB-Hib lanjutan', 'Campak/MR-2'],
  },
];

/** @param {{ year: number, month: number, day: number }} parts */
export function partsToMs(parts) {
  return Date.UTC(parts.year, parts.month - 1, parts.day);
}

/** @param {number} ms */
export function msToParts(ms) {
  const d = new Date(ms);
  return { year: d.getUTCFullYear(), month: d.getUTCMonth() + 1, day: d.getUTCDate() };
}

/**
 * Tambah n bulan kalender dengan clamp tanggal (31 Jan + 1 bln = 28/29 Feb).
 * @param {{ year: number, month: number, day: number }} parts
 * @param {number} months
 */
export function tambahBulan(parts, months) {
  const total = parts.year * 12 + (parts.month - 1) + months;
  const year = Math.floor(total / 12);
  const month = (total % 12) + 1;
  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return { year, month, day: Math.min(parts.day, lastDay) };
}

function hitungUsia(lahirMs, now) {
  const hari = Math.max(0, Math.floor((now - lahirMs) / MS_HARI));
  let bulan =
    (new Date(now).getUTCFullYear() - new Date(lahirMs).getUTCFullYear()) * 12 +
    (new Date(now).getUTCMonth() - new Date(lahirMs).getUTCMonth());
  const anchor = new Date(lahirMs);
  anchor.setUTCMonth(anchor.getUTCMonth() + bulan);
  if (anchor.getTime() > now) bulan -= 1;
  const hariSisa = Math.max(
    0,
    hari - Math.round(bulan * 30.4375),
  );
  return { hari, bulan: Math.max(0, bulan), hariSisa };
}

/**
 * Jadwal imunisasi lengkap dari tanggal lahir, beri status selesai/akan datang.
 * @param {{ year: number, month: number, day: number }} tanggalLahir
 * @param {{ now?: number }} [opts]
 */
export function jadwalImunisasi(tanggalLahir, { now = Date.now() } = {}) {
  const lahirMs = partsToMs(tanggalLahir);
  if (!Number.isFinite(lahirMs)) {
    throw new Error('Tanggal lahir tidak valid.');
  }
  if (lahirMs > now) {
    throw new Error('Tanggal lahir tidak boleh di masa depan.');
  }
  const usia = hitungUsia(lahirMs, now);
  const items = JADWAL_IMUNISASI.map((item) => {
    const date = tambahBulan(tanggalLahir, item.ageMonths);
    const selesai = partsToMs(date) <= now;
    return {
      ageMonths: item.ageMonths,
      label: item.label,
      vaccines: item.vaccines,
      date,
      status: selesai ? 'selesai' : 'akan datang',
    };
  });
  const berikutnya = items.find((item) => item.status === 'akan datang') || null;
  return {
    tanggalLahir,
    usia,
    items,
    berikutnya,
    selesaiCount: items.filter((item) => item.status === 'selesai').length,
  };
}
