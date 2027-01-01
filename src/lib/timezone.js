// Zona waktu & waktu dunia — murni lokal via Intl, tanpa jaringan.
// Nama kota/negara umum dipetakan ke zona IANA; offset tetap (UTC+8)
// dipetakan ke Etc/GMT (tanda terbalik sesuai konvensi IANA).

export const WIB_ZONE = 'Asia/Jakarta';
export const WIB_OFFSET_MINUTES = 7 * 60;

export const ID_ZONES = [
  { code: 'WIB', city: 'Jakarta', zone: 'Asia/Jakarta' },
  { code: 'WITA', city: 'Makassar', zone: 'Asia/Makassar' },
  { code: 'WIT', city: 'Jayapura', zone: 'Asia/Jayapura' },
];

export const WORLD_ZONES = [
  { city: 'Jakarta', zone: 'Asia/Jakarta' },
  { city: 'Singapura', zone: 'Asia/Singapore' },
  { city: 'Tokyo', zone: 'Asia/Tokyo' },
  { city: 'Dubai', zone: 'Asia/Dubai' },
  { city: 'London', zone: 'Europe/London' },
  { city: 'New York', zone: 'America/New_York' },
  { city: 'Los Angeles', zone: 'America/Los_Angeles' },
  { city: 'Sydney', zone: 'Australia/Sydney' },
];

/** Alias (lowercase) → zona IANA. Kunci multi-kata ditulis dengan spasi. */
export const ZONE_ALIASES = {
  wib: 'Asia/Jakarta',
  jakarta: 'Asia/Jakarta',
  bandung: 'Asia/Jakarta',
  surabaya: 'Asia/Jakarta',
  medan: 'Asia/Jakarta',
  semarang: 'Asia/Jakarta',
  yogyakarta: 'Asia/Jakarta',
  jogja: 'Asia/Jakarta',
  palembang: 'Asia/Jakarta',
  wita: 'Asia/Makassar',
  makassar: 'Asia/Makassar',
  bali: 'Asia/Makassar',
  denpasar: 'Asia/Makassar',
  lombok: 'Asia/Makassar',
  wit: 'Asia/Jayapura',
  jayapura: 'Asia/Jayapura',
  papua: 'Asia/Jayapura',
  ambon: 'Asia/Jayapura',
  singapura: 'Asia/Singapore',
  singapore: 'Asia/Singapore',
  sgp: 'Asia/Singapore',
  'kuala lumpur': 'Asia/Kuala_Lumpur',
  malaysia: 'Asia/Kuala_Lumpur',
  bangkok: 'Asia/Bangkok',
  thailand: 'Asia/Bangkok',
  vietnam: 'Asia/Ho_Chi_Minh',
  'ho chi minh': 'Asia/Ho_Chi_Minh',
  tokyo: 'Asia/Tokyo',
  jepang: 'Asia/Tokyo',
  japan: 'Asia/Tokyo',
  osaka: 'Asia/Tokyo',
  seoul: 'Asia/Seoul',
  korea: 'Asia/Seoul',
  beijing: 'Asia/Shanghai',
  shanghai: 'Asia/Shanghai',
  china: 'Asia/Shanghai',
  'hong kong': 'Asia/Hong_Kong',
  hongkong: 'Asia/Hong_Kong',
  taipei: 'Asia/Taipei',
  taiwan: 'Asia/Taipei',
  india: 'Asia/Kolkata',
  mumbai: 'Asia/Kolkata',
  delhi: 'Asia/Kolkata',
  dubai: 'Asia/Dubai',
  uae: 'Asia/Dubai',
  'abu dhabi': 'Asia/Dubai',
  mekkah: 'Asia/Riyadh',
  makkah: 'Asia/Riyadh',
  mecca: 'Asia/Riyadh',
  'arab saudi': 'Asia/Riyadh',
  riyadh: 'Asia/Riyadh',
  london: 'Europe/London',
  inggris: 'Europe/London',
  uk: 'Europe/London',
  england: 'Europe/London',
  paris: 'Europe/Paris',
  prancis: 'Europe/Paris',
  perancis: 'Europe/Paris',
  france: 'Europe/Paris',
  berlin: 'Europe/Berlin',
  jerman: 'Europe/Berlin',
  germany: 'Europe/Berlin',
  moskow: 'Europe/Moscow',
  moscow: 'Europe/Moscow',
  rusia: 'Europe/Moscow',
  roma: 'Europe/Rome',
  italia: 'Europe/Rome',
  italy: 'Europe/Rome',
  madrid: 'Europe/Madrid',
  spanyol: 'Europe/Madrid',
  spain: 'Europe/Madrid',
  amsterdam: 'Europe/Amsterdam',
  belanda: 'Europe/Amsterdam',
  netherlands: 'Europe/Amsterdam',
  istanbul: 'Europe/Istanbul',
  turki: 'Europe/Istanbul',
  turkiye: 'Europe/Istanbul',
  'new york': 'America/New_York',
  newyork: 'America/New_York',
  nyc: 'America/New_York',
  amerika: 'America/New_York',
  usa: 'America/New_York',
  washington: 'America/New_York',
  chicago: 'America/Chicago',
  'los angeles': 'America/Los_Angeles',
  california: 'America/Los_Angeles',
  toronto: 'America/Toronto',
  kanada: 'America/Toronto',
  mexico: 'America/Mexico_City',
  'sao paulo': 'America/Sao_Paulo',
  brasil: 'America/Sao_Paulo',
  brazil: 'America/Sao_Paulo',
  sydney: 'Australia/Sydney',
  australia: 'Australia/Sydney',
  canberra: 'Australia/Sydney',
  melbourne: 'Australia/Sydney',
  perth: 'Australia/Perth',
  auckland: 'Pacific/Auckland',
  'selandia baru': 'Pacific/Auckland',
  'new zealand': 'Pacific/Auckland',
  kairo: 'Africa/Cairo',
  mesir: 'Africa/Cairo',
  cairo: 'Africa/Cairo',
  johannesburg: 'Africa/Johannesburg',
  'afrika selatan': 'Africa/Johannesburg',
  lagos: 'Africa/Lagos',
  nigeria: 'Africa/Lagos',
  utc: 'UTC',
  gmt: 'UTC',
  zulu: 'UTC',
};

/** True bila string adalah zona IANA valid menurut Intl. */
export function isValidTimeZone(zone) {
  if (!zone || typeof zone !== 'string') return false;
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: zone });
    return true;
  } catch {
    return false;
  }
}

function fixedOffsetZone(offsetHours) {
  if (offsetHours === 0) return 'UTC';
  // IANA membalik tanda: UTC+8 = Etc/GMT-8.
  return offsetHours > 0 ? `Etc/GMT-${offsetHours}` : `Etc/GMT+${-offsetHours}`;
}

/**
 * Resolusi input pengguna → nama zona IANA (atau null).
 * Menerima alias kota/negara, nama IANA langsung, dan offset +8 / UTC-5.
 */
export function resolveZone(input) {
  const raw = String(input ?? '').trim();
  if (!raw) return null;
  const key = raw.toLowerCase().replace(/\s+/g, ' ');
  if (ZONE_ALIASES[key]) return ZONE_ALIASES[key];

  const off = key.match(/^(?:utc|gmt)?\s*([+-])\s*(\d{1,2})$/);
  if (off) {
    const hours = Number(off[2]);
    const signed = off[1] === '-' ? -hours : hours;
    if (hours <= 14 && signed >= -12) return fixedOffsetZone(signed);
  }

  if (/^[a-z_]+(?:\/[a-z0-9_+-]+)+$/i.test(raw) || key === 'utc') {
    return isValidTimeZone(raw) ? raw : null;
  }
  return null;
}

/** Label tampilan zona: offset tetap → UTC+8, lainnya nama IANA. */
export function zoneLabel(zone) {
  if (zone === 'UTC') return 'UTC';
  const etc = zone.match(/^Etc\/GMT([+-])(\d+)$/);
  if (etc) {
    const hours = Number(etc[2]);
    return `UTC${etc[1] === '-' ? '+' : '-'}${hours}`;
  }
  return zone;
}

/** Selisih menit zona terhadap UTC pada tanggal tertentu (sadar DST). */
export function offsetMinutesAt(zone, date = new Date()) {
  const dtf = new Intl.DateTimeFormat('en-US', {
    timeZone: zone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  });
  /** @type {Record<string, string>} */
  const parts = {};
  for (const p of dtf.formatToParts(date)) parts[p.type] = p.value;
  const asUTC = Date.UTC(
    Number(parts.year),
    Number(parts.month) - 1,
    Number(parts.day),
    Number(parts.hour),
    Number(parts.minute),
    Number(parts.second),
  );
  const actual = Math.floor(date.getTime() / 1000) * 1000;
  return Math.round((asUTC - actual) / 60_000);
}

/** Jam & tanggal lokal pada zona tertentu, rapi dalam Bahasa Indonesia. */
export function formatClock(zone, now = Date.now()) {
  const date = new Date(now);
  const dtf = new Intl.DateTimeFormat('id-ID', {
    timeZone: zone,
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  });
  /** @type {Record<string, string>} */
  const parts = {};
  for (const p of dtf.formatToParts(date)) parts[p.type] = p.value;
  const hour = parts.hour || '00';
  const minute = parts.minute || '00';
  const second = parts.second || '00';
  return {
    time: `${hour}.${minute}`,
    timeWithSeconds: `${hour}.${minute}.${second}`,
    date: `${parts.weekday}, ${parts.day} ${parts.month} ${parts.year}`,
    hour,
    minute,
    second,
  };
}

/** Representasi selisih terhadap WIB, mis. "+2 jam", "-5 jam", "+5 jam 30 menit". */
export function formatWibDiff(offsetMinutes, baseMinutes = WIB_OFFSET_MINUTES) {
  const diff = offsetMinutes - baseMinutes;
  if (diff === 0) return 'sama dengan WIB';
  const sign = diff > 0 ? '+' : '-';
  const abs = Math.abs(diff);
  const jam = Math.floor(abs / 60);
  const menit = abs % 60;
  if (!jam) return `${sign}${menit} menit`;
  return menit ? `${sign}${jam} jam ${menit} menit` : `${sign}${jam} jam`;
}

/**
 * Info lengkap satu zona; ok:false bila input tidak dikenali.
 * @returns {{ ok: true, zone: string, label: string, clock: ReturnType<typeof formatClock>, offsetMinutes: number, diffFromWib: string } | { ok: false, query: string }}
 */
export function getZoneInfo(input, now = Date.now()) {
  const zone = resolveZone(input);
  if (!zone) return { ok: false, query: String(input ?? '') };
  const clock = formatClock(zone, now);
  const offsetMinutes = offsetMinutesAt(zone, new Date(now));
  return {
    ok: true,
    zone,
    label: zoneLabel(zone),
    clock,
    offsetMinutes,
    diffFromWib: formatWibDiff(offsetMinutes),
  };
}

/** Waktu tiga zona Indonesia + UTC. */
export function indonesiaTime(now = Date.now()) {
  const zones = ID_ZONES.map((z) => ({
    ...z,
    clock: formatClock(z.zone, now),
  }));
  zones.push({ code: 'UTC', city: '', zone: 'UTC', clock: formatClock('UTC', now) });
  return zones;
}

/** Jam kota-kota besar dunia, lengkap dengan selisih dari WIB. */
export function worldTime(now = Date.now()) {
  return WORLD_ZONES.map((z) => {
    const offset = offsetMinutesAt(z.zone, new Date(now));
    return {
      ...z,
      clock: formatClock(z.zone, now),
      offsetMinutes: offset,
      diffFromWib: formatWibDiff(offset),
    };
  });
}

/** Saran alias terdekat untuk input yang tidak dikenali. */
export function suggestZones(input, limit = 3) {
  const q = String(input ?? '').trim().toLowerCase();
  if (!q) return [];
  const seen = new Set();
  const out = [];
  const keys = Object.keys(ZONE_ALIASES).sort();
  for (const key of keys) {
    if (seen.has(key)) continue;
    if (key.includes(q) || q.includes(key)) {
      seen.add(key);
      out.push(key);
      if (out.length >= limit) break;
    }
  }
  return out;
}
