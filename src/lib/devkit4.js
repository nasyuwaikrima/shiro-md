// Devkit4 — 10 fitur devkit tanpa jaringan (#446-#455): generator meta tag
// SEO/Open Graph (#446), cek & optimasi gambar via sharp (#447), konverter
// SVG ke PNG (#448), generator kode diagram Mermaid (#449), format nomor
// telepon E.164 (#450), lorem ipsum Indonesia (#451), terbilang Rupiah (#452),
// angka Romawi (#453), Base32/Base58/ROT13 (#454), dan template file .env
// (#455). Dipakai command .metaseo, .gambarcek, .gambaroptim, .svgpng,
// .mermaid, .telpon, .lorem, .terbilang, .romawi, .b32, .b58, .rot13, .envtpl.

import sharp from 'sharp';

// --- helper umum ---

/** @param {unknown} teks @param {string} nama @returns {string} */
function cekTeks(teks, nama) {
  const s = String(teks ?? '').trim();
  if (!s) throw new Error(`${nama} wajib diisi.`);
  return s;
}

/** Normalisasi masukan gambar: tolak non-buffer dan buffer kosong. @param {Buffer|Uint8Array} masukan @param {string} nama @returns {Buffer} */
function keBuffer(masukan, nama) {
  if (!(masukan instanceof Uint8Array) || masukan.length === 0) {
    throw new Error(`${nama} harus Buffer/Uint8Array gambar yang tidak kosong.`);
  }
  return Buffer.isBuffer(masukan) ? masukan : Buffer.from(masukan);
}

/** @param {string} teks @returns {string} escape entitas HTML untuk isi atribut */
const escapeHtml = (teks) => teks
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;').replace(/'/g, '&#39;');

// --- #446 generator meta tag SEO/Open Graph ---

/** Bangun blok tag meta SEO + Open Graph + Twitter Card siap tempel di <head>. */
/** @param {{ judul?: unknown, deskripsi?: unknown, url?: unknown, gambar?: unknown, situs?: unknown, penulis?: unknown, keywords?: unknown }} data
 * @returns {string} tag meta per baris (plus komentar peringatan bila judul/deskripsi melebihi batas) */
export function metaSeoBuat(data = {}) {
  const masukan = data ?? {};
  const judul = cekTeks(masukan.judul, 'Judul');
  const deskripsi = cekTeks(masukan.deskripsi, 'Deskripsi');
  const url = String(masukan.url ?? '').trim();
  const gambar = String(masukan.gambar ?? '').trim();
  const situs = String(masukan.situs ?? '').trim();
  const penulis = String(masukan.penulis ?? '').trim();
  const keywords = Array.isArray(masukan.keywords)
    ? masukan.keywords.map((k) => String(k ?? '').trim()).filter(Boolean).slice(0, 15)
    : [];
  /** @type {string[]} */
  const peringatan = [];
  if (judul.length > 70) peringatan.push(`judul ${judul.length} karakter (ideal maks 70)`);
  if (deskripsi.length > 160) peringatan.push(`deskripsi ${deskripsi.length} karakter (ideal maks 160)`);
  const baris = [];
  if (peringatan.length > 0) {
    baris.push(`<!-- Peringatan SEO: ${peringatan.join('; ')} — jangan gagal, tapi sebaiknya dipendekkan. -->`);
  }
  baris.push(
    `<title>${escapeHtml(judul)}</title>`,
    `<meta name="description" content="${escapeHtml(deskripsi)}">`,
  );
  if (keywords.length > 0) baris.push(`<meta name="keywords" content="${escapeHtml(keywords.join(', '))}">`);
  if (penulis) baris.push(`<meta name="author" content="${escapeHtml(penulis)}">`);
  if (url) baris.push(`<link rel="canonical" href="${escapeHtml(url)}">`);
  baris.push(
    `<meta property="og:title" content="${escapeHtml(judul)}">`,
    `<meta property="og:description" content="${escapeHtml(deskripsi)}">`,
    `<meta property="og:type" content="website">`,
  );
  if (url) baris.push(`<meta property="og:url" content="${escapeHtml(url)}">`);
  if (gambar) baris.push(`<meta property="og:image" content="${escapeHtml(gambar)}">`);
  if (situs) baris.push(`<meta property="og:site_name" content="${escapeHtml(situs)}">`);
  baris.push(`<meta property="og:locale" content="id_ID">`);
  baris.push(
    `<meta name="twitter:card" content="${gambar ? 'summary_large_image' : 'summary'}">`,
    `<meta name="twitter:title" content="${escapeHtml(judul)}">`,
    `<meta name="twitter:description" content="${escapeHtml(deskripsi)}">`,
  );
  if (gambar) baris.push(`<meta name="twitter:image" content="${escapeHtml(gambar)}">`);
  return baris.join('\n');
}

// --- #447 cek ukuran & optimasi gambar web (sharp) ---

/** Periksa gambar (format, dimensi, ukuran byte) dan beri rekomendasi optimasi web Indonesia. */
/** @param {Buffer|Uint8Array} gambar
 * @returns {Promise<{ format: string, lebar: number, tinggi: number, byte: number, rekomendasi: string[] }>} */
export async function gambarCek(gambar) {
  const buf = keBuffer(gambar, 'Gambar');
  /** @type {import('sharp').Metadata} */
  let meta;
  try {
    meta = await sharp(buf).metadata();
  } catch {
    throw new Error('Gambar tidak valid atau rusak — format tidak dikenali.');
  }
  const byte = buf.length;
  const lebar = meta.width ?? 0;
  const tinggi = meta.height ?? 0;
  const format = String(meta.format ?? 'tidak-dikenal');
  /** @type {string[]} */
  const rekomendasi = [];
  if (byte > 200 * 1024) {
    rekomendasi.push(`Ukuran ${Math.round(byte / 1024)} KB di atas 200 KB — kompres ulang atau turunkan kualitas.`);
  }
  if (lebar > 1920 || tinggi > 1920) {
    rekomendasi.push(`Dimensi ${lebar}x${tinggi} melebihi 1920px — resize ke maks 1920px untuk web.`);
  }
  if (format === 'png' && byte > 100 * 1024) {
    rekomendasi.push('PNG berukuran besar — konversi ke WebP bisa hemat 50-80% tanpa beda terlihat.');
  }
  if (format === 'svg') rekomendasi.push('SVG vektor — tak perlu dioptimasi, langsung pakai di web.');
  if (rekomendasi.length === 0) rekomendasi.push('Ukuran dan format sudah ideal untuk web.');
  return { format, lebar, tinggi, byte, rekomendasi };
}

/** Optimasi gambar jadi WebP: resize ke lebar maks (tanpa memperbesar) + kualitas bisa diatur. */
/** @param {Buffer|Uint8Array} gambar
 * @param {{ lebarMax?: number, kualitas?: number }} [opts]
 * @returns {Promise<Buffer>} buffer WebP hasil optimasi */
export async function gambarOptim(gambar, opts = {}) {
  const buf = keBuffer(gambar, 'Gambar');
  const masukan = opts ?? {};
  const lebarMax = Number(masukan.lebarMax ?? 1600);
  const kualitas = Number(masukan.kualitas ?? 80);
  if (!Number.isInteger(lebarMax) || lebarMax < 16 || lebarMax > 8000) {
    throw new Error('lebarMax harus bilangan bulat 16-8000 piksel.');
  }
  if (!Number.isInteger(kualitas) || kualitas < 1 || kualitas > 100) {
    throw new Error('kualitas harus bilangan bulat 1-100.');
  }
  try {
    return await sharp(buf).rotate().resize({ width: lebarMax, withoutEnlargement: true }).webp({ quality: kualitas }).toBuffer();
  } catch {
    throw new Error('Gambar tidak valid atau rusak — gagal dioptimasi.');
  }
}

// --- #448 konverter SVG ke PNG (sharp) ---

/** Render string SVG menjadi buffer PNG dengan lebar keluaran bisa diatur. */
/** @param {string} svgString
 * @param {{ lebar?: number }} [opts]
 * @returns {Promise<Buffer>} buffer PNG */
export async function svgKePng(svgString, opts = {}) {
  if (typeof svgString !== 'string' || !svgString.trim()) {
    throw new Error('String SVG wajib diisi.');
  }
  const lebar = Number((opts ?? {}).lebar ?? 1024);
  if (!Number.isInteger(lebar) || lebar < 16 || lebar > 8000) {
    throw new Error('lebar harus bilangan bulat 16-8000 piksel.');
  }
  try {
    return await sharp(Buffer.from(svgString)).resize({ width: lebar }).png().toBuffer();
  } catch {
    throw new Error('SVG rusak atau tidak valid — gagal dirender ke PNG.');
  }
}

// --- #449 generator kode diagram Mermaid ---

/** @type {Record<string, string>} Jenis diagram Mermaid yang didukung. */
const MERMAID_JENIS = { flow: 'graph TD', sequence: 'sequenceDiagram', pie: 'pie' };

/** Pecah token node "A", "A[label]", atau "A{label}" jadi id + dekorasi Mermaid. @param {string} token @returns {{ id: string, deko: string }} */
function mermaidNode(token) {
  const s = token.trim();
  let m = /^([A-Za-z_]\w*)\[(.+)\]$/.exec(s);
  if (m) return { id: m[1], deko: `[${m[2].trim()}]` };
  m = /^([A-Za-z_]\w*)\{(.+)\}$/.exec(s);
  if (m) return { id: m[1], deko: `{${m[2].trim()}}` };
  m = /^([A-Za-z_]\w*)$/.exec(s);
  if (m) return { id: m[1], deko: '' };
  throw new Error(`Node "${s}" tidak valid — pakai bentuk A, A[label], atau A{keputusan}.`);
}

/** Bangun kode Mermaid: flow (edges "A->B"/"A[B]->B{C}"), sequence ("Alice->Bob: pesan"), atau pie ("label:nilai"). */
/** @param {unknown} jenis 'flow'|'sequence'|'pie'
 * @param {unknown} spec array string sesuai jenis (lihat contoh di command .mermaid)
 * @returns {string} kode sumber Mermaid siap dirender */
export function mermaidBuat(jenis, spec) {
  const j = String(jenis ?? '').trim().toLowerCase();
  if (!MERMAID_JENIS[j]) {
    throw new Error(`Jenis diagram "${String(jenis ?? '')}" tidak dikenal. Pilihan: ${Object.keys(MERMAID_JENIS).join(', ')}.`);
  }
  if (!Array.isArray(spec) || spec.length === 0) {
    throw new Error(`Spec diagram ${j} wajib array berisi minimal 1 entri.`);
  }
  const entri = spec.map((s) => String(s ?? '').trim()).filter(Boolean);
  if (entri.length === 0) throw new Error(`Spec diagram ${j} kosong setelah dibersihkan.`);
  /** @type {string[]} */
  const baris = [MERMAID_JENIS[j]];
  if (j === 'flow') {
    /** @type {Map<string, string>} */
    const dekoPerId = new Map();
    /** @type {string[]} */
    const sisi = [];
    for (const e of entri) {
      const bagian = e.split('->').map((t) => t.trim());
      if (bagian.length < 2) throw new Error(`Edge flow "${e}" tidak valid — pakai bentuk A->B atau A[label]->B{C}.`);
      const node = bagian.map((t) => mermaidNode(t));
      for (const n of node) if (n.deko && !dekoPerId.has(n.id)) dekoPerId.set(n.id, n.deko);
      sisi.push(node.map((n) => n.id).join(' --> '));
    }
    for (const [id, deko] of dekoPerId) baris.push(`  ${id}${deko}`);
    for (const s of sisi) baris.push(`  ${s}`);
    return baris.join('\n');
  }
  if (j === 'sequence') {
    for (const e of entri) {
      const m = /^(.+?)\s*-{1,2}>\s*(.+)$/.exec(e);
      if (!m) throw new Error(`Baris sequence "${e}" tidak valid — pakai bentuk Alice->Bob: pesan.`);
      const ci = m[2].indexOf(':');
      const ke = (ci >= 0 ? m[2].slice(0, ci) : m[2]).trim();
      const pesan = ci >= 0 ? m[2].slice(ci + 1).trim() : '';
      baris.push(`  ${m[1].trim()}->>${ke}${pesan ? `: ${pesan}` : ''}`);
    }
    return baris.join('\n');
  }
  for (const e of entri) {
    const idx = e.indexOf(':');
    const label = idx >= 0 ? e.slice(0, idx).trim() : '';
    const nilai = idx >= 0 ? Number(e.slice(idx + 1).trim()) : NaN;
    if (!label || !Number.isFinite(nilai) || nilai < 0) {
      throw new Error(`Irisan pie "${e}" tidak valid — pakai bentuk label:nilai (nilai angka ≥ 0).`);
    }
    baris.push(`  "${label.replace(/"/g, "'")}" : ${nilai}`);
  }
  return baris.join('\n');
}

// --- #450 validasi & format nomor telepon E.164 ---

/** @type {Record<string, { nama: string, kode: string, awalanNol: boolean }>} Deteksi kode negara umum. */
const NEGARA_TELEPON = {
  ID: { nama: 'Indonesia', kode: '62', awalanNol: true },
  MY: { nama: 'Malaysia', kode: '60', awalanNol: true },
  SG: { nama: 'Singapura', kode: '65', awalanNol: false },
  US: { nama: 'Amerika Serikat/Kanada', kode: '1', awalanNol: false },
  UK: { nama: 'Inggris', kode: '44', awalanNol: true },
  IN: { nama: 'India', kode: '91', awalanNol: true },
  SA: { nama: 'Arab Saudi', kode: '966', awalanNol: true },
};

/** @type {Array<{ iso: string, kode: string }>} Diurutkan dari kode terpanjang agar 966 menang atas 96x lain. */
const KODE_NEGARA_URUT = Object.entries(NEGARA_TELEPON)
  .map(([iso, n]) => ({ iso, kode: n.kode }))
  .sort((a, b) => b.kode.length - a.kode.length);

/** Hasil format nomor telepon. @typedef {{ e164: string, nasional: string, negara: string, kodeNegara: string, valid: boolean, alasan: string }} HasilTelpon */

/** Rapikan nomor telepon ke format E.164 (+kode negara) beserta bentuk nasionalnya. */
/** @param {unknown} nomor string/angka nomor telepon (boleh ada spasi, strip, +, awalan 0)
 * @param {string} [defaultNegara] kode negara default, mis. '62' (default) — boleh kode ('62') atau ISO ('ID')
 * @returns {HasilTelpon} */
export function telponFormat(nomor, defaultNegara = '62') {
  const mentah = String(nomor ?? '').trim();
  if (!mentah) throw new Error('Nomor telepon wajib diisi.');
  const kunciDef = String(defaultNegara ?? '62').trim().toUpperCase();
  const def = NEGARA_TELEPON[kunciDef] ?? Object.values(NEGARA_TELEPON).find((n) => n.kode === kunciDef) ?? null;
  if (!def) {
    throw new Error(`Kode negara default "${String(defaultNegara ?? '')}" tidak dikenal. Pilihan: ${Object.values(NEGARA_TELEPON).map((n) => n.kode).join(', ')}.`);
  }
  /** @type {HasilTelpon} */
  const hasil = { e164: '', nasional: '', negara: isoDariKode(def.kode), kodeNegara: '', valid: false, alasan: '' };
  let digit = mentah.replace(/\D/g, '');
  if (digit.startsWith('00')) digit = digit.slice(2);
  const cocok = KODE_NEGARA_URUT.find((n) => digit.startsWith(n.kode));
  if (digit.startsWith('0')) {
    digit = def.kode + digit.slice(1);
  } else if (!cocok) {
    digit = def.kode + digit;
  }
  const terpilih = KODE_NEGARA_URUT.find((n) => digit.startsWith(n.kode)) ?? null;
  if (!terpilih) return { ...hasil, alasan: `Kode negara tidak dikenal pada nomor "${mentah}".` };
  const info = NEGARA_TELEPON[terpilih.iso];
  const sisa = digit.slice(terpilih.kode.length);
  if (digit.length < 7) return { ...hasil, alasan: `Nomor terlalu pendek (${digit.length} digit, minimal 7 termasuk kode negara).` };
  if (digit.length > 15) return { ...hasil, alasan: `Nomor terlalu panjang (${digit.length} digit, maksimal 15 termasuk kode negara).` };
  if (!sisa) return { ...hasil, alasan: `Nomor hanya berisi kode negara ${terpilih.kode} tanpa nomor nasional.` };
  return {
    e164: `+${digit}`,
    nasional: info.awalanNol ? `0${sisa}` : sisa,
    negara: terpilih.iso,
    kodeNegara: terpilih.kode,
    valid: true,
    alasan: '',
  };
}

/** @param {string} kode @returns {string} ISO negara dari kode telepon (kosong bila tak dikenal) */
function isoDariKode(kode) {
  const temuan = Object.entries(NEGARA_TELEPON).find(([, n]) => n.kode === kode);
  return temuan ? temuan[0] : '';
}

// --- #451 generator lorem ipsum Indonesia ---

/** @type {string[]} Bank ±80 kata Indonesia untuk teks contoh. */
const BANK_LOREM_ID = [
  'dengan', 'yang', 'untuk', 'pada', 'waktu', 'orang', 'hari', 'tahun', 'saya', 'kami',
  'mereka', 'banyak', 'besar', 'kecil', 'baru', 'lama', 'baik', 'bisa', 'juga', 'akan',
  'sudah', 'masih', 'lebih', 'sangat', 'hanya', 'sampai', 'dari', 'karena', 'kalau', 'biar',
  'adalah', 'melalui', 'sekitar', 'antara', 'sesudah', 'sebelum', 'tanpa', 'tentang', 'terhadap', 'menurut',
  'pekerjaan', 'kegiatan', 'keluarga', 'anak', 'ibu', 'ayah', 'teman', 'tetangga', 'pasar', 'warung',
  'nasi', 'sayur', 'buah', 'air', 'teh', 'kopi', 'roti', 'meja', 'kursi', 'rumah',
  'jalan', 'kota', 'desa', 'hutan', 'sungai', 'laut', 'gunung', 'langit', 'hujan', 'angin',
  'panas', 'dingin', 'pagi', 'siang', 'sore', 'malam', 'buku', 'tulisan', 'cerita', 'lagu',
  'sekolah', 'kantor', 'toko', 'mesin', 'layanan', 'data', 'aplikasi', 'laman', 'berkas', 'contoh',
];

/** @param {() => number} rand @param {number} min @param {number} max @returns {number} */
const acakAntara = (rand, min, max) => min + Math.floor(rand() * (max - min + 1));

/** @param {() => number} rand @returns {string} satu kalimat contoh berakhir titik */
function kalimatLorem(rand) {
  const panjang = acakAntara(rand, 6, 12);
  /** @type {string[]} */
  const kata = [];
  for (let i = 0; i < panjang; i++) kata.push(BANK_LOREM_ID[acakAntara(rand, 0, BANK_LOREM_ID.length - 1)]);
  const kalimat = kata.join(' ');
  return `${kalimat.charAt(0).toUpperCase()}${kalimat.slice(1)}.`;
}

/** Buat teks contoh (lorem ipsum) berbahasa Indonesia, jumlah paragraf & kalimat bisa diatur, rand bisa disuntik untuk hasil tetap. */
/** @param {{ paragraf?: number, kalimatPerParagraf?: number, rand?: () => number }} [opts]
 * @returns {string} paragraf dipisah baris kosong */
export function loremBuat(opts = {}) {
  const masukan = opts ?? {};
  const paragraf = Number(masukan.paragraf ?? 1);
  const kalimatPerParagraf = Number(masukan.kalimatPerParagraf ?? 4);
  const rand = typeof masukan.rand === 'function' ? masukan.rand : Math.random;
  if (!Number.isInteger(paragraf) || paragraf < 1 || paragraf > 10) {
    throw new Error('paragraf harus bilangan bulat 1-10.');
  }
  if (!Number.isInteger(kalimatPerParagraf) || kalimatPerParagraf < 1 || kalimatPerParagraf > 10) {
    throw new Error('kalimatPerParagraf harus bilangan bulat 1-10.');
  }
  /** @type {string[]} */
  const hasil = [];
  for (let p = 0; p < paragraf; p++) {
    /** @type {string[]} */
    const kalimat = [];
    for (let k = 0; k < kalimatPerParagraf; k++) kalimat.push(kalimatLorem(rand));
    hasil.push(kalimat.join(' '));
  }
  return hasil.join('\n\n');
}

// --- #452 angka ke terbilang Rupiah ---

/** @type {string[]} */
const KATA_DASAR = ['', 'satu', 'dua', 'tiga', 'empat', 'lima', 'enam', 'tujuh', 'delapan', 'sembilan', 'sepuluh', 'sebelas'];

/** Ubah bilangan bulat 0..10^15-1 jadi kata Indonesia (seratus, seribu, sejuta ditangani khusus). @param {number} n @returns {string} */
function kataAngka(n) {
  if (n < 12) return KATA_DASAR[n];
  if (n < 20) return `${kataAngka(n - 10)} belas`;
  if (n < 100) return `${kataAngka(Math.floor(n / 10))} puluh${n % 10 ? ` ${kataAngka(n % 10)}` : ''}`;
  if (n < 200) return `seratus${n % 100 ? ` ${kataAngka(n - 100)}` : ''}`;
  if (n < 1000) return `${kataAngka(Math.floor(n / 100))} ratus${n % 100 ? ` ${kataAngka(n % 100)}` : ''}`;
  if (n < 2000) return `seribu${n % 1000 ? ` ${kataAngka(n - 1000)}` : ''}`;
  if (n < 1e6) return `${kataAngka(Math.floor(n / 1000))} ribu${n % 1000 ? ` ${kataAngka(n % 1000)}` : ''}`;
  if (n < 1e9) return `${kataAngka(Math.floor(n / 1e6))} juta${n % 1e6 ? ` ${kataAngka(n % 1e6)}` : ''}`;
  if (n < 1e12) return `${kataAngka(Math.floor(n / 1e9))} miliar${n % 1e9 ? ` ${kataAngka(n % 1e9)}` : ''}`;
  return `${kataAngka(Math.floor(n / 1e12))} triliun${n % 1e12 ? ` ${kataAngka(n % 1e12)}` : ''}`;
}

/** Ubah bilangan bulat (0 sampai 10^15-1) menjadi terbilang Indonesia. */
/** @param {unknown} nomor angka bulat; desimal dan negatif ditolak
 * @returns {string} contoh: "seratus dua puluh tiga ribu" */
export function terbilang(nomor) {
  const n = Number(nomor);
  if (!Number.isFinite(n) || !Number.isInteger(n)) {
    throw new Error('Terbilang hanya menerima bilangan bulat — bulatkan dulu bila ada desimal.');
  }
  if (n < 0 || n >= 1e15) throw new Error('Terbilang mendukung angka bulat 0 sampai 999.999.999.999.999 (di bawah 10^15).');
  return n === 0 ? 'nol' : kataAngka(n);
}

/** Ubah angka menjadi teks Rupiah lengkap: "Rp 150.000 (terbilang seratus lima puluh ribu rupiah)". */
/** @param {unknown} nomor angka bulat rupiah
 * @returns {string} teks siap kirim */
export function terbilangRupiah(nomor) {
  const n = Number(nomor);
  const kata = terbilang(n);
  return `Rp ${n.toLocaleString('id-ID')} (terbilang ${kata} rupiah)`;
}

// --- #453 angka Romawi ---

/** @type {Array<{ nilai: number, lambang: string }>} Pasangan nilai-lambang dari besar ke kecil. */
const ROMAWI_PASANGAN = [
  { nilai: 1000, lambang: 'M' }, { nilai: 900, lambang: 'CM' }, { nilai: 500, lambang: 'D' },
  { nilai: 400, lambang: 'CD' }, { nilai: 100, lambang: 'C' }, { nilai: 90, lambang: 'XC' },
  { nilai: 50, lambang: 'L' }, { nilai: 40, lambang: 'XL' }, { nilai: 10, lambang: 'X' },
  { nilai: 9, lambang: 'IX' }, { nilai: 5, lambang: 'V' }, { nilai: 4, lambang: 'IV' },
  { nilai: 1, lambang: 'I' },
];

/** Ubah angka 1-3999 menjadi angka Romawi. @param {unknown} n angka bulat 1-3999 @returns {string} */
export function angkaKeRomawi(n) {
  const angka = Number(n);
  if (!Number.isInteger(angka) || angka < 1 || angka > 3999) {
    throw new Error('Angka Romawi mendukung bilangan bulat 1-3999.');
  }
  let sisa = angka;
  let hasil = '';
  for (const { nilai, lambang } of ROMAWI_PASANGAN) {
    while (sisa >= nilai) {
      hasil += lambang;
      sisa -= nilai;
    }
  }
  return hasil;
}

/** Ubah angka Romawi (I..MMMCMXCIX) menjadi angka biasa; bentuk tak sah ditolak. @param {unknown} str @returns {number} */
export function romawiKeAngka(str) {
  const s = String(str ?? '').trim().toUpperCase();
  if (!s) throw new Error('Angka Romawi wajib diisi.');
  if (!/^M{0,3}(CM|CD|D?C{0,3})(XC|XL|L?X{0,3})(IX|IV|V?I{0,3})$/.test(s)) {
    throw new Error(`"${s}" bukan angka Romawi yang sah (contoh sah: XIV, MCMXCIV).`);
  }
  /** @type {Record<string, number>} */
  const NILAI = { I: 1, V: 5, X: 10, L: 50, C: 100, D: 500, M: 1000 };
  let total = 0;
  for (let i = 0; i < s.length; i++) {
    const kini = NILAI[s[i]];
    const berikut = NILAI[s[i + 1]] ?? 0;
    total += kini < berikut ? -kini : kini;
  }
  return total;
}

// --- #454 Base32 / Base58 / ROT13 (implementasi murni, tanpa dependensi) ---

const BASE32_ALFABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

/** Encode string atau bytes ke Base32 RFC 4648 (A-Z, 2-7); padding "=" bisa dimatikan. */
/** @param {string|Uint8Array} masukan
 * @param {{ padding?: boolean }} [opts]
 * @returns {string} Base32 huruf besar */
export function base32Encode(masukan, opts = {}) {
  const bytes = typeof masukan === 'string' ? Buffer.from(masukan, 'utf8') : Buffer.from(masukan ?? new Uint8Array());
  if (bytes.length === 0) throw new Error('Base32 encode butuh string atau byte yang tidak kosong.');
  const pakaiPadding = (opts ?? {}).padding !== false;
  let bit = 0;
  let nilai = 0;
  let hasil = '';
  for (const b of bytes) {
    nilai = (nilai << 8) | b;
    bit += 8;
    while (bit >= 5) {
      hasil += BASE32_ALFABET[(nilai >>> (bit - 5)) & 31];
      bit -= 5;
    }
  }
  if (bit > 0) hasil += BASE32_ALFABET[(nilai << (5 - bit)) & 31];
  if (pakaiPadding) while (hasil.length % 8 !== 0) hasil += '=';
  return hasil;
}

/** Decode Base32 RFC 4648 (padding opsional); karakter asing atau bit sisa tak nol → Error. @param {string} str @returns {Buffer} */
export function base32Decode(str) {
  const bersih = String(str ?? '').trim().toUpperCase().replace(/=+$/, '');
  if (!bersih) throw new Error('Base32 decode butuh string yang tidak kosong.');
  if (!/^[A-Z2-7]+$/.test(bersih)) throw new Error('Base32 tidak valid — hanya boleh huruf A-Z dan angka 2-7 (tanpa 0, 1, 8, 9).');
  let bit = 0;
  let nilai = 0;
  /** @type {number[]} */
  const bytes = [];
  for (const c of bersih) {
    nilai = (nilai << 5) | BASE32_ALFABET.indexOf(c);
    bit += 5;
    if (bit >= 8) {
      bytes.push((nilai >>> (bit - 8)) & 255);
      bit -= 8;
    }
  }
  if (bit >= 5 || (nilai & ((1 << bit) - 1)) !== 0) {
    throw new Error('Base32 tidak valid — panjang karakter tidak membentuk byte utuh.');
  }
  return Buffer.from(bytes);
}

const BASE58_ALFABET = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';

/** Encode bytes ke Base58 (alfabet Bitcoin). @param {string|Uint8Array} masukan @returns {string} */
export function base58Encode(masukan) {
  const bytes = typeof masukan === 'string' ? Buffer.from(masukan, 'utf8') : Buffer.from(masukan ?? new Uint8Array());
  if (bytes.length === 0) throw new Error('Base58 encode butuh string atau byte yang tidak kosong.');
  let nol = 0;
  while (nol < bytes.length && bytes[nol] === 0) nol++;
  let angka = 0n;
  for (const b of bytes) angka = (angka << 8n) | BigInt(b);
  let hasil = '';
  while (angka > 0n) {
    hasil = BASE58_ALFABET[Number(angka % 58n)] + hasil;
    angka /= 58n;
  }
  return '1'.repeat(nol) + hasil;
}

/** Decode Base58 (alfabet Bitcoin); karakter ambigu (0, O, I, l) → Error. @param {string} str @returns {Buffer} */
export function base58Decode(str) {
  const s = String(str ?? '').trim();
  if (!s) throw new Error('Base58 decode butuh string yang tidak kosong.');
  let angka = 0n;
  let nol = 0;
  for (const c of s) {
    const idx = BASE58_ALFABET.indexOf(c);
    if (idx < 0) throw new Error(`Base58 tidak valid — karakter "${c}" bukan bagian alfabet Bitcoin.`);
    angka = angka * 58n + BigInt(idx);
  }
  while (nol < s.length && s[nol] === '1') nol++;
  /** @type {number[]} */
  const bytes = [];
  while (angka > 0n) {
    bytes.unshift(Number(angka & 255n));
    angka >>= 8n;
  }
  return Buffer.concat([Buffer.alloc(nol), Buffer.from(bytes)]);
}

/** Geser huruf A-Z/a-z sebesar 13 (simetris: rot13(rot13(x)) = x); karakter lain dibiarkan. @param {string} str @returns {string} */
export function rot13(str) {
  return String(str ?? '').replace(/[a-zA-Z]/g, (c) => {
    const dasar = c <= 'Z' ? 65 : 97;
    return String.fromCharCode(((c.charCodeAt(0) - dasar + 13) % 26) + dasar);
  });
}

// --- #455 generator template file .env ---

/** @type {Record<string, { label: string, seksi: Array<{ nama: string, contoh: string[] }> }>} Contoh variabel per stack. */
const ENV_TEMPLATE = {
  node: {
    label: 'Node.js',
    seksi: [
      { nama: 'Server', contoh: ['PORT=3000', 'NODE_ENV=development'] },
      { nama: 'Database', contoh: ['DATABASE_URL=postgres://user:password@localhost:5432/nama_db'] },
      { nama: 'API & keamanan', contoh: ['API_KEY=ganti-dengan-kunci-acak', 'JWT_SECRET=ganti-dengan-rahasia-panjang'] },
      { nama: 'Log', contoh: ['LOG_LEVEL=info'] },
    ],
  },
  next: {
    label: 'Next.js',
    seksi: [
      { nama: 'Server', contoh: ['PORT=3000', 'NODE_ENV=development'] },
      { nama: 'Database', contoh: ['DATABASE_URL=postgres://user:password@localhost:5432/nama_db', 'DATABASE_POOL_MAX=10'] },
      { nama: 'Auth & API', contoh: ['NEXTAUTH_URL=http://localhost:3000', 'NEXTAUTH_SECRET=ganti-dengan-rahasia-acak', 'API_KEY=ganti-dengan-kunci-acak'] },
      { nama: 'Publik (terbuka ke browser)', contoh: ['NEXT_PUBLIC_SITE_URL=http://localhost:3000', 'NEXT_PUBLIC_ANALYTICS_ID='] },
    ],
  },
  laravel: {
    label: 'Laravel',
    seksi: [
      { nama: 'Aplikasi', contoh: ['APP_NAME=Laravel', 'APP_ENV=local', 'APP_KEY=', 'APP_DEBUG=true', 'APP_URL=http://localhost'] },
      { nama: 'Database', contoh: ['DB_CONNECTION=mysql', 'DB_HOST=127.0.0.1', 'DB_PORT=3306', 'DB_DATABASE=nama_db', 'DB_USERNAME=root', 'DB_PASSWORD='] },
      { nama: 'Cache & queue', contoh: ['CACHE_DRIVER=file', 'QUEUE_CONNECTION=sync', 'REDIS_HOST=127.0.0.1', 'REDIS_PASSWORD=null', 'REDIS_PORT=6379'] },
      { nama: 'Mail', contoh: ['MAIL_MAILER=smtp', 'MAIL_HOST=mailpit', 'MAIL_PORT=1025', 'MAIL_FROM_ADDRESS=hello@example.com', 'MAIL_FROM_NAME="${APP_NAME}"'] },
    ],
  },
  django: {
    label: 'Django',
    seksi: [
      { nama: 'Aplikasi', contoh: ['DJANGO_SETTINGS_MODULE=config.settings', 'DJANGO_DEBUG=True', 'DJANGO_SECRET_KEY=ganti-dengan-rahasia-acak', 'DJANGO_ALLOWED_HOSTS=localhost,127.0.0.1'] },
      { nama: 'Server', contoh: ['PORT=8000'] },
      { nama: 'Database', contoh: ['DATABASE_URL=postgres://user:password@localhost:5432/nama_db'] },
      { nama: 'API & keamanan', contoh: ['API_KEY=ganti-dengan-kunci-acak', 'CORS_ALLOWED_ORIGINS=http://localhost:3000'] },
    ],
  },
  flask: {
    label: 'Flask',
    seksi: [
      { nama: 'Aplikasi', contoh: ['FLASK_APP=app.py', 'FLASK_ENV=development', 'PORT=5000', 'SECRET_KEY=ganti-dengan-rahasia-acak'] },
      { nama: 'Database', contoh: ['DATABASE_URL=sqlite:///nama.db', 'SQLALCHEMY_TRACK_MODIFICATIONS=False'] },
      { nama: 'API & keamanan', contoh: ['API_KEY=ganti-dengan-kunci-acak'] },
      { nama: 'Log', contoh: ['LOG_LEVEL=debug'] },
    ],
  },
  go: {
    label: 'Go',
    seksi: [
      { nama: 'Server', contoh: ['PORT=8080', 'GIN_MODE=debug'] },
      { nama: 'Database', contoh: ['DATABASE_URL=postgres://user:password@localhost:5432/nama_db', 'DB_MAX_CONNS=10'] },
      { nama: 'API & keamanan', contoh: ['API_KEY=ganti-dengan-kunci-acak', 'JWT_SECRET=ganti-dengan-rahasia-panjang'] },
      { nama: 'Log', contoh: ['LOG_LEVEL=info'] },
    ],
  },
};

/** Bangun isi file .env contoh lengkap dengan seksi komentar untuk stack tertentu. @param {unknown} stack 'node'|'next'|'laravel'|'django'|'flask'|'go' @returns {string} */
export function envTemplate(stack) {
  const kunci = String(stack ?? '').trim().toLowerCase();
  const templat = ENV_TEMPLATE[kunci];
  if (!templat) {
    throw new Error(`Stack "${String(stack ?? '')}" tidak dikenal. Pilihan: ${Object.keys(ENV_TEMPLATE).join(', ')}.`);
  }
  const garis = '='.repeat(60);
  /** @type {string[]} */
  const baris = [
    `# ${garis}`,
    `# File .env contoh — ${templat.label}`,
    '# Salin ke .env lalu isi nilainya. Jangan commit .env ke git.',
    `# ${garis}`,
    '',
  ];
  for (const seksi of templat.seksi) {
    baris.push(`# --- ${seksi.nama} ---`, ...seksi.contoh, '');
  }
  return baris.join('\n').trimEnd() + '\n';
}



