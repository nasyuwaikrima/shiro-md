// Kalender Indonesia: konversi Masehi → Hijriah (Intl islamic-umalqura),
// kalender Jawa, weton + neptu, daftar libur nasional (data tanam), dan
// hitung umur. Semua lokal, tanpa jaringan.

export const WIB_TZ = 'Asia/Jakarta';

export const HIJRI_MONTHS = [
  'Muharram',
  'Safar',
  'Rabiul Awal',
  'Rabiul Akhir',
  'Jumadil Awal',
  'Jumadil Akhir',
  'Rajab',
  'Sya\'ban',
  'Ramadhan',
  'Syawal',
  'Dzulqadah',
  'Dzulhijjah',
];

export const JAVANESE_MONTHS = [
  'Sura',
  'Sapar',
  'Mulud',
  'Bakda Mulud',
  'Jumadil Awal',
  'Jumadil Akhir',
  'Rejeb',
  'Ruwah',
  'Pasa',
  'Sawal',
  'Sela',
  'Besar',
];

export const PASARAN = ['Legi', 'Pahing', 'Pon', 'Wage', 'Kliwon'];

/** Pasaran: Legi 5, Pahing 9, Pon 7, Wage 4, Kliwon 8. */
export const PASARAN_NEPTU = { Legi: 5, Pahing: 9, Pon: 7, Wage: 4, Kliwon: 8 };

/** Index mengikuti Date#getDay(): Minggu … Sabtu. */
export const WEEKDAY_NAMES = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
export const WEEKDAY_JAVANESE = ['Ahad', 'Senin', 'Selasa', 'Rebo', 'Kemis', 'Jumat', 'Setu'];
export const WEEKDAY_NEPTU = [5, 4, 3, 7, 8, 6, 9];

// 17 Agustus 1945 = Jumat Legi (acuan umum weton).
const WETON_BASE_UTC = Date.UTC(1945, 7, 17);

/** Data tanam libur nasional Indonesia (perbarui tahunan saat SKB baru terbit). */
export const HOLIDAYS = {
  2026: [
    { month: 1, day: 1, name: 'Tahun Baru Masehi' },
    { month: 1, day: 16, name: 'Isra Mikraj 1447 H' },
    { month: 2, day: 17, name: 'Tahun Baru Imlek 2577' },
    { month: 3, day: 19, name: 'Hari Suci Nyepi 1948' },
    { month: 3, day: 20, name: 'Hari Raya Idul Fitri 1447 H' },
    { month: 3, day: 21, name: 'Hari Raya Idul Fitri 1447 H (hari kedua)' },
    { month: 4, day: 3, name: 'Wafat Isa Almasih' },
    { month: 5, day: 1, name: 'Hari Buruh Internasional' },
    { month: 5, day: 14, name: 'Kenaikan Isa Almasih' },
    { month: 5, day: 27, name: 'Hari Raya Idul Adha 1447 H' },
    { month: 5, day: 31, name: 'Hari Raya Waisak 2570' },
    { month: 6, day: 1, name: 'Hari Lahir Pancasila' },
    { month: 6, day: 16, name: 'Tahun Baru Islam 1448 H' },
    { month: 8, day: 17, name: 'Hari Kemerdekaan RI' },
    { month: 8, day: 25, name: 'Maulid Nabi Muhammad 1448 H' },
    { month: 12, day: 25, name: 'Hari Raya Natal' },
  ],
  2027: [
    { month: 1, day: 1, name: 'Tahun Baru Masehi' },
    { month: 1, day: 5, name: 'Isra Mikraj 1448 H' },
    { month: 2, day: 6, name: 'Tahun Baru Imlek 2578' },
    { month: 3, day: 8, name: 'Hari Suci Nyepi 1949' },
    { month: 3, day: 9, name: 'Hari Raya Idul Fitri 1448 H' },
    { month: 3, day: 10, name: 'Hari Raya Idul Fitri 1448 H (hari kedua)' },
    { month: 3, day: 26, name: 'Wafat Isa Almasih' },
    { month: 5, day: 1, name: 'Hari Buruh Internasional' },
    { month: 5, day: 6, name: 'Kenaikan Isa Almasih' },
    { month: 5, day: 16, name: 'Hari Raya Idul Adha 1448 H' },
    { month: 5, day: 20, name: 'Hari Raya Waisak 2571' },
    { month: 6, day: 1, name: 'Hari Lahir Pancasila' },
    { month: 6, day: 6, name: 'Tahun Baru Islam 1449 H' },
    { month: 8, day: 14, name: 'Maulid Nabi Muhammad 1449 H' },
    { month: 8, day: 17, name: 'Hari Kemerdekaan RI' },
    { month: 12, day: 25, name: 'Hari Raya Natal' },
  ],
};

export function isLeapYear(year) {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

export function daysInMonth(year, month) {
  if (month === 2) return isLeapYear(year) ? 29 : 28;
  return [4, 6, 9, 11].includes(month) ? 30 : 31;
}

function pad2(n) {
  return String(n).padStart(2, '0');
}

export function isoDate(parts) {
  return `${parts.year}-${pad2(parts.month)}-${pad2(parts.day)}`;
}

/** Terima YYYY-MM-DD atau DD-MM-YYYY / DD/MM/YYYY (rentang 1900–2100). */
export function parseDateInput(input) {
  const s = String(input ?? '').trim();
  if (!s) return null;
  let y;
  let mo;
  let d;
  let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (m) {
    y = Number(m[1]);
    mo = Number(m[2]);
    d = Number(m[3]);
  } else {
    m = s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/);
    if (!m) return null;
    d = Number(m[1]);
    mo = Number(m[2]);
    y = Number(m[3]);
  }
  if (y < 1900 || y > 2100 || mo < 1 || mo > 12) return null;
  if (d < 1 || d > daysInMonth(y, mo)) return null;
  return { year: y, month: mo, day: d };
}

/** Tanggal hari ini di zona WIB. */
export function todayInJakarta(now = Date.now()) {
  const dtf = new Intl.DateTimeFormat('en-US', {
    timeZone: WIB_TZ,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  /** @type {Record<string, string>} */
  const p = {};
  for (const part of dtf.formatToParts(new Date(now))) p[part.type] = part.value;
  return { year: Number(p.year), month: Number(p.month), day: Number(p.day) };
}

function utcNoon(parts) {
  return new Date(Date.UTC(parts.year, parts.month - 1, parts.day, 12));
}

export function weekdayIndex(parts) {
  return new Date(Date.UTC(parts.year, parts.month - 1, parts.day)).getUTCDay();
}

/** Tanggal lengkap Bahasa Indonesia, mis. "Jumat, 1 Januari 2027". */
export function formatDateId(parts) {
  const dtf = new Intl.DateTimeFormat('id-ID', {
    timeZone: 'UTC',
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
  return dtf.format(utcNoon(parts));
}

/** Konversi Masehi → Hijriah (Umm al-Qura via Intl). */
export function hijriFromDate(parts) {
  const dtf = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura', {
    timeZone: 'UTC',
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
  });
  /** @type {Record<string, string>} */
  const p = {};
  for (const part of dtf.formatToParts(utcNoon(parts))) p[part.type] = part.value;
  const month = Number((p.month || '1').replace(/\D/g, '')) || 1;
  const day = Number((p.day || '1').replace(/\D/g, '')) || 1;
  const year = Number((p.year || '1').replace(/\D/g, '')) || 1;
  return {
    day,
    month,
    year,
    monthName: HIJRI_MONTHS[month - 1] || `Bulan ${month}`,
  };
}

/** Weton: hari (7) + pasaran (5) + neptu. */
export function wetonFromDate(parts) {
  const wd = weekdayIndex(parts);
  const days = Math.round(
    (Date.UTC(parts.year, parts.month - 1, parts.day) - WETON_BASE_UTC) / 86_400_000,
  );
  const pIdx = ((days % 5) + 5) % 5;
  const pasaran = PASARAN[pIdx];
  const weekday = WEEKDAY_NAMES[wd];
  const weekdayJawa = WEEKDAY_JAVANESE[wd];
  const weekdayNeptu = WEEKDAY_NEPTU[wd];
  const pasaranNeptu = PASARAN_NEPTU[pasaran];
  return {
    weekday,
    weekdayJawa,
    pasaran,
    weton: `${weekdayJawa} ${pasaran}`,
    neptu: weekdayNeptu + pasaranNeptu,
    weekdayNeptu,
    pasaranNeptu,
  };
}

const WEEKDAY_INPUT = {
  minggu: 0,
  ahad: 0,
  senin: 1,
  selasa: 2,
  rabu: 3,
  rebo: 3,
  kamis: 4,
  kemis: 4,
  jumat: 5,
  sabtu: 6,
  setu: 6,
};

const PASARAN_INPUT = {
  legi: 'Legi',
  pahing: 'Pahing',
  pon: 'Pon',
  wage: 'Wage',
  kliwon: 'Kliwon',
};

/** Parse nama weton, mis. "Jumat Legi" (urutan hari–pasaran atau sebaliknya). */
export function parseWetonInput(input) {
  const tokens = String(input ?? '').trim().toLowerCase().split(/[\s,]+/).filter(Boolean);
  if (tokens.length !== 2) return null;
  let wd = WEEKDAY_INPUT[tokens[0]];
  let pasaran = PASARAN_INPUT[tokens[1]];
  if (wd === undefined || !pasaran) {
    wd = WEEKDAY_INPUT[tokens[1]];
    pasaran = PASARAN_INPUT[tokens[0]];
  }
  if (wd === undefined || !pasaran) return null;
  const weekday = WEEKDAY_NAMES[wd];
  const weekdayJawa = WEEKDAY_JAVANESE[wd];
  const weekdayNeptu = WEEKDAY_NEPTU[wd];
  const pasaranNeptu = PASARAN_NEPTU[pasaran];
  return {
    weekday,
    weekdayJawa,
    pasaran,
    weton: `${weekdayJawa} ${pasaran}`,
    neptu: weekdayNeptu + pasaranNeptu,
    weekdayNeptu,
    pasaranNeptu,
  };
}

/** Ramalan kecocokan pasangan berdasarkan jumlah neptu (sistem bagi 7). */
export const WETON_COCOK = {
  1: {
    nama: 'Pegat',
    arti: 'Sering menemui masalah; rawan berpisah bila tidak saling pengertian.',
    saran: 'Buka komunikasi dan kelola konflik dengan tenang.',
  },
  2: {
    nama: 'Ratu',
    arti: 'Pasangan yang dihormati lingkungan; banyak rezeki dan berwibawa.',
    saran: 'Jaga sikap rendah hati dan saling mendukung.',
  },
  3: {
    nama: 'Jodoh',
    arti: 'Saling cocok dan mudah menerima kekurangan; rukun sampai tua.',
    saran: 'Rawat kepercayaan dengan kejujuran.',
  },
  4: {
    nama: 'Topo',
    arti: 'Berat di awal perjalanan, bahagia setelah melewati ujian bersama.',
    saran: 'Hadapi masa sulit dengan sabar dan gotong royong.',
  },
  5: {
    nama: 'Tinari',
    arti: 'Mudah rezeki dan hidup berkecukupan; sering beruntung.',
    saran: 'Syukuri rezeki dan tetap hemat.',
  },
  6: {
    nama: 'Padu',
    arti: 'Sering berselisih pendapat, tetapi tidak sampai berpisah.',
    saran: 'Hindari saling menyalahkan; cari titik temu.',
  },
  7: {
    nama: 'Sujanan',
    arti: 'Rawan cemburu dan gangguan pihak ketiga; perlu kejujuran.',
    saran: 'Bangun keterbukaan dan batasi gosip.',
  },
};

/** Hitung kecocokan dua weton dari jumlah neptu (sisa bagi 7). */
export function cekKecocokan(wetonA, wetonB) {
  const totalNeptu = wetonA.neptu + wetonB.neptu;
  const mod = totalNeptu % 7;
  const key = mod === 0 ? 7 : mod;
  const hasil = WETON_COCOK[key];
  return {
    totalNeptu,
    sisa: key,
    nama: hasil.nama,
    arti: hasil.arti,
    saran: hasil.saran,
  };
}

/** Kalender Jawa: bulan & hari mengikuti Hijriah, tahun Jawa = Hijriah + 512. */
export function javaneseFromDate(parts, hijri = hijriFromDate(parts)) {
  const month = hijri.month;
  return {
    day: hijri.day,
    month,
    year: hijri.year + 512,
    monthName: JAVANESE_MONTHS[month - 1] || `Bulan ${month}`,
  };
}

export function holidaysForYear(year) {
  const list = HOLIDAYS[year] || [];
  return list
    .map((h) => ({
      ...h,
      iso: `${year}-${pad2(h.month)}-${pad2(h.day)}`,
    }))
    .sort((a, b) => a.month - b.month || a.day - b.day);
}

export function findHoliday(parts) {
  return holidaysForYear(parts.year).find(
    (h) => h.month === parts.month && h.day === parts.day,
  ) || null;
}

export function availableHolidayYears() {
  return Object.keys(HOLIDAYS).map(Number).sort((a, b) => a - b);
}

/** Info lengkap satu tanggal Masehi. */
export function dateInfo(parts) {
  const hijri = hijriFromDate(parts);
  const javanese = javaneseFromDate(parts, hijri);
  const weton = wetonFromDate(parts);
  const wd = weekdayIndex(parts);
  return {
    date: parts,
    iso: isoDate(parts),
    gregorian: {
      weekday: WEEKDAY_NAMES[wd],
      text: formatDateId(parts),
    },
    hijri,
    javanese,
    weton,
    holiday: findHoliday(parts),
  };
}

function compareParts(a, b) {
  return (
    Date.UTC(a.year, a.month - 1, a.day) - Date.UTC(b.year, b.month - 1, b.day)
  );
}

/** Hitung umur & ulang tahun berikutnya; null bila lahir di masa depan. */
export function hitungUmur(birth, today) {
  if (compareParts(birth, today) > 0) return null;
  const totalDays = Math.round(
    (Date.UTC(today.year, today.month - 1, today.day) -
      Date.UTC(birth.year, birth.month - 1, birth.day)) / 86_400_000,
  );
  let years = today.year - birth.year;
  let months = today.month - birth.month;
  let days = today.day - birth.day;
  if (days < 0) {
    months -= 1;
    const prevYear = today.month === 1 ? today.year - 1 : today.year;
    const prevMonth = today.month === 1 ? 12 : today.month - 1;
    days += daysInMonth(prevYear, prevMonth);
  }
  if (months < 0) {
    years -= 1;
    months += 12;
  }

  const birthdayIn = (year) => ({
    year,
    month: birth.month,
    day: Math.min(birth.day, daysInMonth(year, birth.month)),
  });
  let nextBirthday = birthdayIn(today.year);
  if (compareParts(nextBirthday, today) < 0) {
    nextBirthday = birthdayIn(today.year + 1);
  }
  const daysUntil = Math.round(
    (Date.UTC(nextBirthday.year, nextBirthday.month - 1, nextBirthday.day) -
      Date.UTC(today.year, today.month - 1, today.day)) / 86_400_000,
  );

  return {
    years,
    months,
    days,
    totalDays,
    nextBirthday,
    daysUntil,
    nextInfo: dateInfo(nextBirthday),
  };
}
