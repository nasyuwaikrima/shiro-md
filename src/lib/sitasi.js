// Pembuat sitasi/daftar pustaka lokal (tanpa jaringan): format APA, MLA,
// dan Chicago dari metadata yang diketik pengguna. Dipakai command .sitasi.

export const SITASI_FORMATS = {
  apa: 'APA 7',
  mla: 'MLA 9',
  chicago: 'Chicago 17',
};

const FORMAT_ALIASES = {
  apa: 'apa',
  'apa7': 'apa',
  mla: 'mla',
  'mla9': 'mla',
  chicago: 'chicago',
  turabian: 'chicago',
};

export const SITASI_MAX_FIELD = 120;

export function resolveSitasiFormat(input) {
  const key = String(input ?? '').trim().toLowerCase();
  return FORMAT_ALIASES[key] || null;
}

/** Balik "Belakang Depan" → "Depan, B." (inisial dari kata pertama). */
function formatNama(nama, gaya) {
  const bersih = String(nama ?? '').trim().replace(/\s+/g, ' ');
  const parts = bersih.split(' ');
  if (parts.length === 1) return bersih;
  const belakang = parts.at(-1);
  const depan = parts.slice(0, -1).join(' ');
  if (gaya === 'apa') {
    const inisial = depan
      .split(' ')
      .map((k) => `${k[0].toUpperCase()}.`)
      .join(' ');
    return `${belakang}, ${inisial}`;
  }
  return `${belakang}, ${depan}`;
}

/**
 * Susun sitasi dari metadata.
 * @param {{ format: string, penulis: string, tahun: string, judul: string, sumber: string }} opts
 */
export function buatSitasi({ format, penulis, tahun, judul, sumber }) {
  const key = resolveSitasiFormat(format);
  if (!key) {
    throw new Error(`Format "${format}" tidak dikenal. Pilihan: ${Object.keys(SITASI_FORMATS).join(', ')}`);
  }
  const fields = { penulis, tahun, judul, sumber };
  for (const [k, v] of Object.entries(fields)) {
    if (!String(v ?? '').trim()) {
      throw new Error(`Field "${k}" wajib diisi. Format: .sitasi <apa|mla|chicago> <penulis> | <tahun> | <judul> | <sumber>`);
    }
    if (String(v).length > SITASI_MAX_FIELD) {
      throw new Error(`Field "${k}" maksimal ${SITASI_MAX_FIELD} karakter.`);
    }
  }
  const thn = String(tahun).trim();
  const jdl = String(judul).trim();
  const smb = String(sumber).trim();

  let teks;
  if (key === 'apa') {
    teks = `${formatNama(penulis, 'apa')} (${thn}). *${jdl}*. ${smb}.`;
  } else if (key === 'mla') {
    teks = `${formatNama(penulis, 'mla')} "${jdl}." ${smb}, ${thn}.`;
  } else {
    teks = `${formatNama(penulis, 'chicago')} "${jdl}." ${smb} (${thn}).`;
  }
  return { format: key, label: SITASI_FORMATS[key], teks };
}

/** Format daftar tiga gaya sekaligus untuk balasan chat. */
export function formatSemuaSitasi(meta) {
  /** @type {string[]} */
  const out = [];
  for (const f of Object.keys(SITASI_FORMATS)) {
    try {
      out.push(`📌 *${SITASI_FORMATS[f]}*\n${buatSitasi({ ...meta, format: f }).teks}`);
    } catch {
      // Field kurang untuk gaya ini — lewati.
    }
  }
  return out.join('\n\n');
}
