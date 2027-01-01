// Fitur UMKM operasional (9 fitur, tanpa jaringan, tanpa DB): deskripsi produk
// marketplace, ongkir volumetrik, template komplain & retur, kontrak kerja
// freelance, surat jalan & nota, checklist pameran/bazar, kalender promo
// Ramadan-Lebaran, hitung bundling, dan pencatat retur in-memory per chat.
// Dipakai command .deskripsi / .ongkir / .komplain / .kontrak / .suratjalan /
// .bazar / .ramadan / .bundling / .retur.

import { randomUUID } from 'node:crypto';

export const DESKRIPSI_GAYA = ['singkat', 'lengkap'];
export const DESKRIPSI_FITUR_MAX = 6;
export const ONGKIR_TARIF_DEFAULT = 10_000;
export const SURAT_JALAN_MAX = 30;
export const BAZAR_JENIS = ['siap', 'promosi', 'operasional', 'semua'];
export const PROMO_JENIS_USAHA = ['makanan', 'fashion', 'jasa', 'umum'];
export const KONTRAK_TERMIN = ['dp', 'selesai', 'per-tahap'];
export const KONTRAK_HAK_CIPTA = ['pekerja', 'pemberi', 'bersama'];
export const KONTRAK_DP_DEFAULT = 50;
export const BUNDLING_MIN_ITEM = 2;
export const BUNDLING_MAX_ITEM = 6;
export const BUNDLING_DISKON_HEMAT = 5;
export const BUNDLING_DISKON_LENGKAP = 10;
export const RETUR_MAX = 200;
export const RETUR_ALASAN = ['rusak', 'salah', 'expired', 'lain'];
export const RETUR_TINDAKAN = ['ganti', 'refund', 'perbaiki'];

const bersih = (v) => String(v ?? '').replace(/\s+/g, ' ').trim();
const rupiah = (n) => `Rp ${Math.round(Math.abs(n)).toLocaleString('id-ID')}`;

const angkaInt = (nilai, pesan, min, maks) => { const n = Math.round(Number(nilai)); if (!Number.isFinite(n) || n < min || n > maks) throw new Error(pesan); return n; };
const wajibTeks = (nilai, label, maks) => { const s = bersih(nilai); if (!s) throw new Error(`${label} wajib diisi.`); if (s.length > maks) throw new Error(`${label} maksimal ${maks} karakter.`); return s; };
const pilih = (nilai, label, pilihan) => { const k = bersih(nilai).toLowerCase(); if (!pilihan.includes(k)) throw new Error(`${label} "${k}" tidak dikenal. Pilihan: ${pilihan.join(', ')}.`); return k; };
const unikId = (items, prefix, len) => { const ada = new Set(items.map((r) => r.ref)); let id = `${prefix}-${randomUUID().slice(0, len)}`; while (ada.has(id)) id = `${prefix}-${randomUUID().slice(0, len)}`; return id; };

const WIB_OFFSET_MS = 7 * 60 * 60_000;
const tanggalIso = (d) => `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`;

/** Tanggal hari ini zona WIB, format YYYY-MM-DD. */
function wibToday(now = Date.now()) {
  return tanggalIso(new Date(now + WIB_OFFSET_MS));
}

/** Validasi string tanggal YYYY-MM-DD (menolak tanggal maya seperti 2026-02-30). */
function validTanggal(nilai, label) {
  const s = bersih(nilai);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) throw new Error(`${label} harus format YYYY-MM-DD.`);
  const d = new Date(`${s}T00:00:00Z`);
  if (Number.isNaN(d.getTime()) || tanggalIso(d) !== s) throw new Error(`${label} bukan tanggal valid: ${s}.`);
  return s;
}

// ── #316 Deskripsi produk marketplace ──────────────────────────────────────

/** @typedef {{ nama: string, kategori: string, gaya: 'singkat'|'lengkap', fitur: string[], teks: string }} DeskripsiProduk */

/**
 * Susun deskripsi jual rapi (buka, fitur bullet, closing CTA). Gaya 'lengkap'
 * ditambah blok spesifikasi template untuk dilengkapi penjual.
 * @param {{ nama: string, fitur: string[], kategori?: string, gaya?: string }} opts
 * @returns {DeskripsiProduk}
 */
export function deskripsiProduk(opts) {
  const d = opts ?? {};
  const nama = wajibTeks(d.nama, 'Nama produk', 60);
  const kategori = bersih(d.kategori).slice(0, 40);
  const gaya = bersih(d.gaya || 'singkat').toLowerCase();
  if (!DESKRIPSI_GAYA.includes(gaya)) {
    throw new Error(`Gaya deskripsi "${gaya}" tidak dikenal. Pilihan: ${DESKRIPSI_GAYA.join(', ')}.`);
  }
  const daftar = (Array.isArray(d.fitur) ? d.fitur : []).map((f, i) => {
    const t = bersih(f);
    if (!t) throw new Error(`Fitur ke-${i + 1} wajib diisi.`);
    if (t.length > 100) throw new Error(`Fitur ke-${i + 1} maksimal 100 karakter.`);
    return t;
  });
  if (!daftar.length) throw new Error('Minimal 1 fitur produk.');
  if (daftar.length > DESKRIPSI_FITUR_MAX) throw new Error(`Maksimal ${DESKRIPSI_FITUR_MAX} fitur produk.`);

  const buka = gaya === 'lengkap'
    ? `✨ ${nama}${kategori ? ` — ${kategori}` : ''} yang layak masuk daftar belanja Kakak.\nSetiap unit dicek satu per satu sebelum dikirim.`
    : `✨ ${nama} siap kirim hari ini!${kategori ? ` (${kategori})` : ''}`;
  const bullet = daftar.map((f) => `◉ ${f}`).join('\n');
  const spesifikasi = gaya === 'lengkap'
    ? '\n\n📋 *Spesifikasi (lengkapi sebelum posting):*\n◉ Bahan/material : …\n◉ Isi paket      : …\n◉ Warna/varian   : …\n◉ Garansi        : …'
    : '';
  const teks = `${buka}\n\nKeunggulan:\n${bullet}${spesifikasi}\n\nChat sekarang untuk order — stok cepat habis, kami balas cepat juga. 🙌`;
  return { nama, kategori, gaya: /** @type {'singkat'|'lengkap'} */ (gaya), fitur: daftar, teks };
}

/** Format deskripsi produk untuk balasan chat. @param {DeskripsiProduk|null} hasil */
export function formatDeskripsiProduk(hasil) {
  if (!hasil) return '';
  return `🛍️ *Deskripsi Produk (${hasil.gaya})*\n\n${hasil.teks}`;
}

// ── #317 Ongkir volumetrik ─────────────────────────────────────────────────

/** @typedef {{ beratAktual: number, volumetrik: number, tagihKg: number, biaya: number, tarifPerKg: number, minKg: number }} OngkirVolumetrik */

/**
 * Hitung ongkir volumetrik: berat ditagih = maks(berat aktual, p×l×t÷6000),
 * dibulatkan ke atas, minimal tagih 1 kg.
 * @param {{ panjangCm: number, lebarCm: number, tinggiCm: number, beratKg: number, tarifPerKg?: number, minKg?: number }} opts
 * @returns {OngkirVolumetrik}
 */
export function ongkirVolumetrik(opts) {
  const d = opts ?? {};
  const dim = (v, label) => {
    const n = Number(v);
    if (!Number.isFinite(n) || n < 1 || n > 200) throw new Error(`${label} harus angka 1-200 cm.`);
    return n;
  };
  const p = dim(d.panjangCm, 'Panjang');
  const l = dim(d.lebarCm, 'Lebar');
  const t = dim(d.tinggiCm, 'Tinggi');
  const berat = Number(d.beratKg);
  if (!Number.isFinite(berat) || berat < 0.1 || berat > 100) throw new Error('Berat harus angka 0,1-100 kg.');
  const tarif = angkaInt(d.tarifPerKg ?? ONGKIR_TARIF_DEFAULT, 'Tarif per kg harus angka 1-1000000.', 1, 1_000_000);
  const minKg = d.minKg == null ? 1 : Number(d.minKg);
  if (!Number.isFinite(minKg) || minKg < 0 || minKg > 100) throw new Error('Minimal tagih harus angka 0-100 kg.');

  const beratAktual = Math.round(berat * 1000) / 1000;
  const volumetrik = Math.round(((p * l * t) / 6000) * 1000) / 1000;
  const tagihKg = Math.max(Math.ceil(Math.max(beratAktual, volumetrik)), Math.ceil(minKg), 1);
  return { beratAktual, volumetrik, tagihKg, biaya: tagihKg * tarif, tarifPerKg: tarif, minKg };
}

/** Format ongkir volumetrik untuk balasan chat. @param {OngkirVolumetrik|null} hasil */
export function formatOngkirVolumetrik(hasil) {
  if (!hasil) return '';
  const kg = (n) => `${Number(n).toLocaleString('id-ID', { maximumFractionDigits: 3 })} kg`;
  return (
    `📦 *Hitung Ongkir Volumetrik*\n` +
    `◉ Berat aktual : ${kg(hasil.beratAktual)}\n` +
    `◉ Volumetrik   : ${kg(hasil.volumetrik)} (p×l×t ÷ 6000)\n` +
    `◉ Ditagih      : ${kg(hasil.tagihKg)}\n` +
    `◉ Biaya kirim  : ${rupiah(hasil.biaya)} (${rupiah(hasil.tarifPerKg)}/kg)`
  );
}

// ── #318 Template balasan komplain & retur ─────────────────────────────────

/** @typedef {{ key: string, judul: string, alias: string[], teks: string, tindakan: string[] }} EntriKomplain */

/** @type {EntriKomplain[]} */
const KOMPLAIN_BANK = [
  {
    key: 'barang rusak', judul: 'Barang Rusak', alias: ['rusak', 'pecah', 'bocor', 'cacat'],
    teks: 'Mohon maaf banget Kak, sampainya dalam kondisi rusak pasti bikin kesal 🙏\nBoleh kirim foto/video barang + kemasan + nomor pesanan ya.\nBegitu data masuk, kami proses penggantian unit dan kabari progres maksimal 1×24 jam.',
    tindakan: ['Minta bukti foto/video & nomor pesanan', 'Rusak karena pengiriman → ongkir ganti ditanggung toko', 'Proses ganti unit/kompensasi, catat di log retur'],
  },
  {
    key: 'salah kirim', judul: 'Salah Kirim/Varian', alias: ['salah', 'salah ukuran', 'salah warna', 'keliru'],
    teks: 'Maaf Kak, kesalahan pengiriman dari kami — Kakak tidak perlu repot 🙏\nKami kirim barang yang benar dan ambil kembali yang salah, ongkir kami tanggung.\nSebelum kami jadwalkan kirim ulang, konfirmasi dulu ya varian/ukuran yang benar.',
    tindakan: ['Konfirmasi varian/ukuran yang benar', 'Kirim ulang + penjemputan barang salah (ongkir toko)', 'Cek proses picking gudang supaya tidak terulang'],
  },
  {
    key: 'belum sampai', judul: 'Belum Sampai Lewat Estimasi', alias: ['belum sampai', 'telat', 'lewat estimasi', 'lambat', 'hilang'],
    teks: 'Mohon maaf paketnya melewati estimasi, Kak 🙏\nKami cek resi ke kurir sekarang dan chase sampai jelas posisinya.\nKalau 2×24 jam tidak ada pergerakan, kami kirim ulang atau refund sesuai pilihan Kakak.',
    tindakan: ['Cek status resi & hubungi ekspedisi', 'Kabari pelanggan hasil chase-nya', 'Eskalasi kirim ulang/refund bila paket bermasalah'],
  },
  {
    key: 'minta retur', judul: 'Permintaan Retur', alias: ['retur', 'return', 'kirim balik', 'tukar barang'],
    teks: 'Siap Kak, retur bisa kami proses 🙏\nSyaratnya maksimal 3 hari sejak barang diterima dan kondisi sesuai kebijakan toko.\nKirim nomor pesanan + alasan retur, nanti kami balas persetujuan dan alamat pengirimannya.',
    tindakan: ['Cek syarat retur (masa & kondisi barang)', 'Kirim persetujuan + alamat retur', 'Cek barang saat tiba, proses ganti/refund 2×24 jam'],
  },
  {
    key: 'minta refund', judul: 'Permintaan Refund', alias: ['refund', 'uang kembali', 'balikin uang', 'reversal'],
    teks: 'Baik Kak, pengajuan refund kami bantu proses 🙏\nMohon tunggu verifikasi pesanan & kondisi barang, maksimal 1×24 jam.\nRefund hanya ke rekening pemesan — nomor rekening bisa dikirim di chat ini.',
    tindakan: ['Verifikasi pesanan & alasan refund', 'Transfer hanya ke rekening pemesan, simpan bukti', 'Konfirmasi bukti refund + catat di pembukuan'],
  },
  {
    key: 'produk beda foto', judul: 'Produk Beda dengan Foto', alias: ['beda foto', 'beda gambar', 'tidak sesuai', 'foto menyesatkan'],
    teks: 'Mohon maaf kalau penerimaannya beda ekspektasi, Kak 🙏\nFoto katalog kami usahakan sesuai aslinya, boleh kirim foto barang yang Kakak terima?\nKalau memang tidak sesuai deskripsi, kami tanggung ongkir tukar atau proses refund.',
    tindakan: ['Bandingkan foto pelanggan dengan katalog', 'Putuskan: tukar (ongkir toko) atau kompensasi/refund', 'Perbarui foto katalog bila foto lama menyesatkan'],
  },
  {
    key: 'kemasan penyok', judul: 'Kemasan Penyok/Lecet', alias: ['penyok', 'kemasan penyok', 'dus lecek', 'kemasan rusak'],
    teks: 'Maaf ya Kak, kemasannya sampai penyok 🙏\nBoleh cek dulu isi di dalamnya apakah aman?\nIsi utuh → kami kasih kompensasi kecil untuk order berikutnya; isi rusak → langsung kami ganti.',
    tindakan: ['Minta foto kemasan & isi barang', 'Kompensasi bila isi aman, ganti unit bila rusak', 'Catat kurir/rute yang sering bermasalah'],
  },
  {
    key: 'komplain emosional', judul: 'Komplain Emosional', alias: ['emosional', 'marah', 'kecewa', 'kesal', 'toxic'],
    teks: 'Kami mohon maaf sebesar-besarnya, Kak 🙏 Kami paham banget kekecewaannya.\nTidak perlu balas panjang — titipkan saja keluhannya, kami catat dan eskalasi ke pemilik toko.\nMaksimal 1×24 jam ada kabar solusi konkret dari kami, bukan cuma permintaan maaf.',
    tindakan: ['Jangan debat — akui perasaan pelanggan dulu', 'Eskalasi ke owner, satu penanggung jawab jelas', 'Tawarkan solusi konkret + follow up terjadwal'],
  },
];

export const KOMPLAIN_SITUASI = KOMPLAIN_BANK.map((e) => e.key);

/** @param {string} input @returns {EntriKomplain|null} */
function cariKomplain(input) {
  const q = String(input ?? '').trim().toLowerCase();
  if (!q) return null;
  for (const it of KOMPLAIN_BANK) {
    if (it.key === q || it.judul.toLowerCase().includes(q) || q.includes(it.key)) return it;
    if (it.alias.some((a) => a === q || a.includes(q) || q.includes(a))) return it;
  }
  return null;
}

/**
 * Template balasan komplain siap kirim. Lookup substring (kunci/alias/judul).
 * @param {string} situasi
 * @returns {{ situasi: string, teks: string, tindakan: string[] }}
 */
export function komplainTemplate(situasi) {
  const entri = cariKomplain(situasi);
  if (!entri) {
    throw new Error(`Situasi komplain "${bersih(situasi)}" tidak dikenal. Pilihan: ${KOMPLAIN_SITUASI.join(', ')}.`);
  }
  return { situasi: entri.key, teks: entri.teks, tindakan: [...entri.tindakan] };
}

/** Format template komplain untuk balasan chat. @param {{ situasi: string, teks: string, tindakan: string[] }|null} hasil */
export function formatKomplain(hasil) {
  if (!hasil) return '';
  const langkah = hasil.tindakan.map((t) => `◉ ${t}`).join('\n');
  return `🤝 *Template Komplain — ${hasil.situasi}*\n${hasil.teks}\n\n*Langkah internal:*\n${langkah}`;
}

// ── #322 Kontrak kerja freelance ───────────────────────────────────────────

/** @typedef {{ label: string, nominal: number }} RincianBayar */
/** @typedef {{ pekerja: string, pemberi: string, jenisPekerjaan: string, nilai: number, termin: string, dpPersen: number, tenggat: string, hakCipta: string, rincianBayar: RincianBayar[], teks: string }} KontrakFreelance */

/**
 * Kontrak kerja freelance sederhana: pihak, lingkup, nilai & termin, tenggat,
 * hak cipta, dan pembatalan. Bukan pengganti hukum.
 * @param {{ pekerja: string, pemberi: string, jenisPekerjaan: string, nilai: number, termin: string, dpPersen?: number, tenggat: string, hakCipta?: string }} opts
 * @returns {KontrakFreelance}
 */
export function kontrakFreelance(opts) {
  const d = opts ?? {};
  const pekerja = wajibTeks(d.pekerja, 'Nama pekerja', 60);
  const pemberi = wajibTeks(d.pemberi, 'Nama pemberi kerja', 60);
  const jenisPekerjaan = wajibTeks(d.jenisPekerjaan, 'Lingkup pekerjaan', 100);
  const nilai = angkaInt(d.nilai, 'Nilai kontrak harus angka 1-10000000000.', 1, 10_000_000_000);
  const termin = pilih(d.termin, 'Termin pembayaran', KONTRAK_TERMIN);
  const dpPersen = termin === 'dp'
    ? angkaInt(d.dpPersen ?? KONTRAK_DP_DEFAULT, 'DP harus angka 1-99 persen.', 1, 99)
    : 0;
  const tenggat = validTanggal(d.tenggat, 'Tenggat');
  const hakCipta = d.hakCipta == null ? 'pekerja' : pilih(d.hakCipta, 'Hak cipta', KONTRAK_HAK_CIPTA);

  /** @type {RincianBayar[]} */
  const rincianBayar = [];
  if (termin === 'dp') {
    const dp = Math.round((nilai * dpPersen) / 100);
    rincianBayar.push({ label: `DP ${dpPersen}% saat tanda tangan`, nominal: dp });
    rincianBayar.push({ label: `Pelunasan ${100 - dpPersen}% saat serah terima`, nominal: nilai - dp });
  } else if (termin === 'per-tahap') {
    const t1 = Math.round(nilai * 0.4);
    const t2 = Math.round(nilai * 0.3);
    rincianBayar.push({ label: 'Tahap 1 — awal kerja (40%)', nominal: t1 });
    rincianBayar.push({ label: 'Tahap 2 — progress (30%)', nominal: t2 });
    rincianBayar.push({ label: 'Tahap 3 — serah terima (30%)', nominal: nilai - t1 - t2 });
  } else {
    rincianBayar.push({ label: 'Bayar penuh saat serah terima', nominal: nilai });
  }

  const barisBayar = rincianBayar.map((r) => `   ◉ ${r.label} : ${rupiah(r.nominal)}`).join('\n');
  const teks =
    `📄 *KONTRAK KERJA FREELANCE*\n\n` +
    `1. PIHAK\n◉ Pemberi kerja : ${pemberi}\n◉ Pekerja       : ${pekerja}\n\n` +
    `2. LINGKUP PEKERJAAN\n◉ ${jenisPekerjaan}\n  (Rinci deliverable, jumlah revisi, dan hal di luar lingkup sebelum tanda tangan.)\n\n` +
    `3. NILAI & TERMIN\n◉ Nilai total : ${rupiah(nilai)}\n◉ Termin (${termin}):\n${barisBayar}\n  Pembayaran ke rekening atas nama pekerja; bukti transfer diarsipkan kedua pihak.\n\n` +
    `4. TENGGAT\n◉ Pekerjaan selesai paling lambat ${tenggat}.\n  Perubahan tenggat hanya sah bila disepakati tertulis oleh kedua pihak.\n\n` +
    `5. HAK CIPTA\n◉ Hak cipta hasil kerja beralih ke ${hakCipta} setelah pembayaran lunas.\n  Pekerja tetap boleh menampilkan hasil kerja sebagai portofolio kecuali disepakati lain.\n\n` +
    `6. PEMBATALAN\n◉ Batal sebelum pekerjaan dimulai: DP dikembalikan penuh.\n◉ Batal di tengah pengerjaan: pekerja dibayar proporsi pekerjaan yang sudah selesai.\n◉ Setelah pekerjaan 80% selesai, pembatalan wajib disertai kompensasi nilai kontrak.\n\n` +
    '_Dokumen ini kerangka kesepakatan sederhana — bukan pengganti hukum. Untuk nilai besar, pakai kontrak resmi/legal._';
  return { pekerja, pemberi, jenisPekerjaan, nilai, termin, dpPersen, tenggat, hakCipta, rincianBayar, teks };
}

/** Format kontrak freelance untuk balasan chat. @param {KontrakFreelance|null} hasil */
export function formatKontrak(hasil) {
  if (!hasil) return '';
  return hasil.teks;
}

// ── #323 Surat jalan & nota ────────────────────────────────────────────────

/** @typedef {{ nomor: string, tanggal: string, penerima: string, pengirim: string, kendaraan: string, items: Array<{ nama: string, qty: number }>, totalPcs: number, teks: string }} SuratJalan */

/** Nomor otomatis SJ-XXXXXX (6 karakter acak). */
function nomorSuratJalan() {
  return `SJ-${randomUUID().replace(/-/g, '').slice(0, 6).toUpperCase()}`;
}

/**
 * Surat jalan/nota serah terima barang dengan rincian item dan kolom tanda tangan.
 * @param {{ nomor?: string, penerima: string, items: Array<{ nama: string, qty: number }>, pengirim?: string, kendaraan?: string }} opts
 * @returns {SuratJalan}
 */
export function suratJalan(opts) {
  const d = opts ?? {};
  const nomor = bersih(d.nomor) || nomorSuratJalan();
  if (nomor.length > 24) throw new Error('Nomor surat jalan maksimal 24 karakter.');
  const penerima = wajibTeks(d.penerima, 'Nama penerima', 60);
  const pengirim = bersih(d.pengirim).slice(0, 60);
  const kendaraan = bersih(d.kendaraan).slice(0, 30);
  const items = (Array.isArray(d.items) ? d.items : []).map((it, i) => {
    const nama = bersih(it?.nama);
    if (!nama) throw new Error(`Nama item ke-${i + 1} wajib diisi.`);
    if (nama.length > 60) throw new Error(`Nama item ke-${i + 1} maksimal 60 karakter.`);
    const qty = angkaInt(it?.qty, `Qty item ke-${i + 1} harus angka 1-9999.`, 1, 9999);
    return { nama, qty };
  });
  if (!items.length) throw new Error('Minimal 1 item surat jalan.');
  if (items.length > SURAT_JALAN_MAX) throw new Error(`Maksimal ${SURAT_JALAN_MAX} item surat jalan.`);

  const totalPcs = items.reduce((s, it) => s + it.qty, 0);
  const baris = items.map((it, i) => `${i + 1}. ${it.nama} — ${it.qty} pcs`).join('\n');
  const teks =
    '🚚 *SURAT JALAN / NOTA*\n' +
    `◉ Nomor    : ${nomor}\n` +
    `◉ Tanggal  : ${wibToday()}\n` +
    `◉ Pengirim : ${pengirim || '(toko)'}\n` +
    `◉ Penerima : ${penerima}\n` +
    (kendaraan ? `◉ Kendaraan: ${kendaraan}\n` : '') +
    `*Rincian barang:*\n${baris}\n◉ Total: ${items.length} jenis / ${totalPcs} pcs\n` +
    '*Pemeriksaan penerima:* barang diterima lengkap & kondisi baik. ⬜ Ya  ⬜ Tidak\n' +
    'Tanda tangan:\nPenerima: ________________________\nPengirim: ________________________';
  return { nomor, tanggal: wibToday(), penerima, pengirim, kendaraan, items, totalPcs, teks };
}

/** Format surat jalan untuk balasan chat. @param {SuratJalan|null} hasil */
export function formatSuratJalan(hasil) {
  if (!hasil) return '';
  return hasil.teks;
}

// ── #324 Checklist pameran/bazar ───────────────────────────────────────────

/** @typedef {{ label: string, offset: number, judul: string, kategori: string, items: string[] }} FaseBazar */

/** @type {FaseBazar[]} */
const BAZAR_FASE = [
  {
    label: 'H-30', offset: -30, judul: 'Stok & Perizinan', kategori: 'siap',
    items: ['Tetapkan target omzet, modal, dan harga jual stand bazar.', 'Siapkan stok ± 2× penjualan harian normal.', 'Urus izin pameran, sewa stand, dan listrik ke penyelenggara.'],
  },
  {
    label: 'H-14', offset: -14, judul: 'Promosi', kategori: 'promosi',
    items: ['Umumkan tanggal & lokasi bazar di semua kanal (status, feed, grup).', 'Siapkan promo khusus bazar: paket hemat, harga bazar.', 'Minta pelanggan dekat share lokasi stand.'],
  },
  {
    label: 'H-7', offset: -7, judul: 'Perlengkapan', kategori: 'siap',
    items: ['Cek perlengkapan: meja, spanduk, display, pouch/kemasan.', 'Siapkan alat bayar: Qris + kembalian pecahan kecil.', 'Uji setup stand di rumah, catat yang kurang.'],
  },
  {
    label: 'H-1', offset: -1, judul: 'Setup Awal', kategori: 'siap',
    items: ['Muat barang & perlengkapan sesuai checklist, jangan menit-menit.', 'Tempel harga di semua produk, siapkan buku catatan order.', 'Posting "besok kami di bazar" + share pin lokasi.'],
  },
  {
    label: 'H', offset: 0, judul: 'Hari Operasional', kategori: 'operasional',
    items: ['Datang lebih awal, setup selesai sebelum pengunjung masuk.', 'Catat tiap transaksi (jam, item, nominal) untuk rekap malam.', 'Cek stok tiap 2 jam, simpan stok cadangan tersembunyi.'],
  },
  {
    label: 'H+1', offset: 1, judul: 'Evaluasi', kategori: 'operasional',
    items: ['Rekap omzet, modal, sisa stok; hitung untung/rugi bazar.', 'Chat terima kasih ke pelanggan baru yang order lanjut.', 'Tulis 3 pelajaran untuk bazar berikutnya.'],
  },
];

/**
 * Timeline checklist bazar sesuai jenis; fase yang sudah terlewat dihilangkan.
 * @param {{ hariSisa: number, jenis?: string }} opts
 * @returns {{ hariSisa: number, jenis: string, fases: FaseBazar[] }}
 */
export function bazarChecklist(opts) {
  const d = opts ?? {};
  const hariSisa = angkaInt(d.hariSisa, 'Hari sisa harus angka 0-90.', 0, 90);
  const jenis = d.jenis == null ? 'semua' : pilih(d.jenis, 'Jenis checklist', BAZAR_JENIS);
  const fases = BAZAR_FASE
    .filter((f) => (jenis === 'semua' || f.kategori === jenis) && f.offset >= -hariSisa)
    .map((f) => ({ ...f, items: [...f.items] }));
  return { hariSisa, jenis, fases };
}

/** Format checklist bazar untuk balasan chat. @param {{ hariSisa: number, jenis: string, fases: FaseBazar[] }|null} hasil */
export function formatBazarChecklist(hasil) {
  if (!hasil) return '';
  if (!hasil.fases.length) {
    return `🧾 *Checklist Bazar (${hasil.jenis})*\n◉ Tidak ada fase tersisa untuk ${hasil.hariSisa} hari lagi.`;
  }
  const rows = hasil.fases
    .map((f) => `◉ *${f.label} — ${f.judul}*\n${f.items.map((i) => `  ◻ ${i}`).join('\n')}`)
    .join('\n');
  return `🧾 *Checklist Bazar (${hasil.jenis}) — ${hasil.hariSisa} hari lagi*\n${rows}`;
}

// ── #325 Kalender promo Ramadan-Lebaran ────────────────────────────────────

/** @typedef {{ fase: string, rentang: string, ide: string[] }} FaseRamadan */

/** @type {Record<string, string>} */
const RAMADAN_FOKUS = {
  makanan: 'Fokus paket berbuka/sahur, hampers kue, dan preorder antar.',
  fashion: 'Fokus koleksi Lebaran, gamis/baju muslim, dan bundling keluarga.',
  jasa: 'Fokus voucher layanan pasca-Lebaran dan slot preorder.',
  umum: 'Fokus bundling hadiah THR dan restock barang musiman.',
};

const RAMADAN_CATATAN = 'Tanggal memakai label ± karena awal Ramadan bergeser tiap tahun — cocokkan dengan kalender hijriah.';

/** @type {FaseRamadan[]} */
const RAMADAN_FASE = [
  {
    fase: 'Persiapan', rentang: '± 3 minggu sebelum Ramadan (H-21)',
    ide: ['Naikkan stok/produksi 1,5-2× biasa; aman bahan baku sebelum harga naik.', 'Siapkan kemasan & kartu ucapan tema Ramadan.', 'Konten teaser + daftar tunggu preorder.'],
  },
  {
    fase: 'THR Sale', rentang: '± pekan sebelum s.d. pekan pertama Ramadan',
    ide: ['Bundling hemat untuk hadiah THR.', 'Flash sale gajian/THR tanggal tua-tengah bulan.', 'Gratis ongkir untuk paket hadiah minimum tertentu.'],
  },
  {
    fase: 'Ramadan Sale Mingguan', rentang: '± pekan 1-3 Ramadan',
    ide: ['Tema bergilir per pekan: buka bersama, sahur, hampers, kolaborasi.', 'Diskon jam sibuk order: sore pukul 15-18.', 'Paket hemat stok mingguan untuk pelanggan repeat order.'],
  },
  {
    fase: 'Minggu Terakhir Ramadan', rentang: '± 7 hari sebelum Lebaran (H-7)',
    ide: ['Tegas soal batas tanggal kirim terakhir sebelum mudik.', 'Hampers korporat: paket minimal 10 box harga khusus.', 'Voucher layanan setelah Lebaran agar omzet tidak mati saat libur.'],
  },
  {
    fase: 'Hari Lebaran', rentang: '± 1 Syawal (H)',
    ide: ['Tutup sementara, kirim ucapan + katalog preorder balik.', 'Auto-reply chat: tanggal buka kembali & link katalog.'],
  },
  {
    fase: 'THR Kedua / Lebaran Ketiga', rentang: '± H+2 s.d. H+7 setelah Lebaran',
    ide: ['Clearance stok Lebaran dengan diskon "THR kedua".', 'Bundling keluarga untuk open house/balik kampung.', 'Buka preorder normal + bonus kecil untuk order pertama.'],
  },
];

/**
 * Kalender promo Ramadan-Lebaran dengan ide promo per fase. Tanggal bersifat
 * relatif (label ±), tanpa tanggal hijriah pasti.
 * @param {{ jenisUsaha?: string }} [opts]
 * @returns {{ jenisUsaha: string, fokus: string, catatan: string, fases: FaseRamadan[] }}
 */
export function promoRamadan(opts) {
  const jenisUsaha = opts?.jenisUsaha == null ? 'umum' : pilih(opts.jenisUsaha, 'Jenis usaha', PROMO_JENIS_USAHA);
  return {
    jenisUsaha,
    fokus: RAMADAN_FOKUS[jenisUsaha],
    catatan: RAMADAN_CATATAN,
    fases: RAMADAN_FASE.map((f) => ({ ...f, ide: [...f.ide] })),
  };
}

/** Format kalender promo Ramadan untuk balasan chat. @param {{ jenisUsaha: string, fokus: string, catatan: string, fases: FaseRamadan[] }|null} hasil */
export function formatPromoRamadan(hasil) {
  if (!hasil) return '';
  const rows = hasil.fases
    .map((f) => `◉ *${f.fase}* (${f.rentang})\n${f.ide.map((i) => `  ◻ ${i}`).join('\n')}`)
    .join('\n');
  return `🌙 *Promo Ramadan-Lebaran (${hasil.jenisUsaha})*\n◉ Fokus: ${hasil.fokus}\n${rows}\n_${hasil.catatan}_`;
}

// ── #326 Bundling ──────────────────────────────────────────────────────────

/** @typedef {{ paket: string, diskonPersen: number, items: string[], harga: number, hemat: number }} SaranBundling */
/** @typedef {{ subtotal: number, diskonPersen: number, diskon: number, ongkir: number, gratisOngkir: boolean, ongkirFinal: number, total: number, hemat: number, items: Array<{ nama: string, harga: number }>, saran: SaranBundling[] }} Bundling */

/**
 * Hitung total bundling (diskon + gratis ongkir) dan sarankan paket hemat
 * (2 item termurah) serta paket lengkap (semua item).
 * @param {{ items: Array<{ nama: string, harga: number }>, diskonPersen?: number, gratisOngkir?: boolean, ongkir?: number }} opts
 * @returns {Bundling}
 */
export function bundlingHitung(opts) {
  const d = opts ?? {};
  const items = (Array.isArray(d.items) ? d.items : []).map((it, i) => {
    const nama = bersih(it?.nama);
    if (!nama) throw new Error(`Nama item ke-${i + 1} wajib diisi.`);
    if (nama.length > 60) throw new Error(`Nama item ke-${i + 1} maksimal 60 karakter.`);
    const harga = angkaInt(it?.harga, `Harga item "${nama}" harus angka 1-10000000000.`, 1, 10_000_000_000);
    return { nama, harga };
  });
  if (items.length < BUNDLING_MIN_ITEM) throw new Error(`Minimal ${BUNDLING_MIN_ITEM} item untuk bundling.`);
  if (items.length > BUNDLING_MAX_ITEM) throw new Error(`Maksimal ${BUNDLING_MAX_ITEM} item bundling.`);
  const diskonPersen = angkaInt(d.diskonPersen ?? 0, 'Diskon harus angka 0-100 persen.', 0, 100);
  const ongkir = angkaInt(d.ongkir ?? 0, 'Ongkir harus angka 0-1000000.', 0, 1_000_000);
  const gratisOngkir = Boolean(d.gratisOngkir);

  const subtotal = items.reduce((s, it) => s + it.harga, 0);
  const diskon = Math.round((subtotal * diskonPersen) / 100);
  const ongkirFinal = gratisOngkir ? 0 : ongkir;
  const hemat = diskon + (gratisOngkir ? ongkir : 0);

  const termurah = [...items].sort((a, b) => a.harga - b.harga).slice(0, 2);
  const hargaHemat = termurah.reduce((s, it) => s + it.harga, 0);
  const hematHemat = Math.round((hargaHemat * BUNDLING_DISKON_HEMAT) / 100);
  const hematLengkap = Math.round((subtotal * BUNDLING_DISKON_LENGKAP) / 100);
  const saran = [
    { paket: 'Paket Hemat', diskonPersen: BUNDLING_DISKON_HEMAT, items: termurah.map((it) => it.nama), harga: hargaHemat - hematHemat, hemat: hematHemat },
    { paket: 'Paket Lengkap', diskonPersen: BUNDLING_DISKON_LENGKAP, items: items.map((it) => it.nama), harga: subtotal - hematLengkap, hemat: hematLengkap },
  ];
  return { subtotal, diskonPersen, diskon, ongkir, gratisOngkir, ongkirFinal, total: subtotal - diskon + ongkirFinal, hemat, items, saran };
}

/** Format bundling untuk balasan chat. @param {Bundling|null} hasil */
export function formatBundling(hasil) {
  if (!hasil) return '';
  const rows = hasil.items.map((it) => `◉ ${it.nama} — ${rupiah(it.harga)}`).join('\n');
  const paket = hasil.saran
    .map((p) => `◉ *${p.paket}* (-${p.diskonPersen}%): ${p.items.join(' + ')} → ${rupiah(p.harga)} (hemat ${rupiah(p.hemat)})`)
    .join('\n');
  const ongkirBaris = hasil.gratisOngkir && hasil.ongkir
    ? `◉ Ongkir      : GRATIS (hemat ${rupiah(hasil.ongkir)})`
    : `◉ Ongkir      : ${rupiah(hasil.ongkirFinal)}`;
  return (
    `🎁 *Hitung Bundling*\n${rows}\n` +
    `◉ Subtotal    : ${rupiah(hasil.subtotal)}\n` +
    (hasil.diskon ? `◉ Diskon ${hasil.diskonPersen}% : -${rupiah(hasil.diskon)}\n` : '') +
    `${ongkirBaris}\n` +
    `◉ Total bayar : ${rupiah(hasil.total)}\n` +
    `◉ Hemat total : ${rupiah(hasil.hemat)}\n\n*Saran paket:*\n${paket}`
  );
}

// ── #327 Pencatat retur (in-memory per chat) ───────────────────────────────

/** @typedef {{ ref: string, produk: string, jumlah: number, alasan: string, tindakan: string, dibuat: string, ts: number }} Retur */
/** @typedef {{ jumlahCatatan: number, totalUnit: number, perAlasan: Record<string, { catatan: number, unit: number }>, perTindakan: Record<string, { catatan: number, unit: number }>, produkTerbanyak: { nama: string, unit: number }|null }} ReturRekap */

/** @type {Map<string, Retur[]>} */
const returDb = new Map();

/**
 * @param {string} chatId
 * @returns {Retur[]}
 */
function dataRetur(chatId) {
  const key = wajibTeks(chatId, 'ID chat', 60);
  if (!returDb.has(key)) returDb.set(key, []);
  return /** @type {Retur[]} */ (returDb.get(key));
}

/**
 * Catat retur/barang rusak (maks 200 catatan per chat, in-memory).
 * @param {string} chatId
 * @param {{ produk: string, jumlah?: number, alasan: string, tindakan: string }} opts
 * @returns {Retur}
 */
export function returCatat(chatId, opts) {
  const d = opts ?? {};
  const list = dataRetur(chatId);
  const produk = wajibTeks(d.produk, 'Nama produk', 60);
  const jumlah = angkaInt(d.jumlah ?? 1, 'Jumlah retur harus angka 1-9999.', 1, 9999);
  const alasan = pilih(d.alasan, 'Alasan retur', RETUR_ALASAN);
  const tindakan = pilih(d.tindakan, 'Tindakan retur', RETUR_TINDAKAN);
  if (list.length >= RETUR_MAX) throw new Error(`Maksimal ${RETUR_MAX} catatan retur per chat. Hapus dulu dengan returHapus.`);
  const rec = { ref: unikId(list, 'rt', 5), produk, jumlah, alasan, tindakan, dibuat: wibToday(), ts: Date.now() };
  list.push(rec);
  return { ...rec };
}

/** Daftar retur per chat. @param {string} chatId @returns {Array<Retur>} */
export function returList(chatId) {
  return dataRetur(chatId).map((r) => ({ ...r }));
}

/**
 * Rekap retur per chat: jumlah per alasan & tindakan + produk terbanyak.
 * @param {string} chatId
 * @returns {ReturRekap}
 */
export function returRekap(chatId) {
  const list = dataRetur(chatId);
  const rekapKosong = (keys) => Object.fromEntries(keys.map((k) => [k, { catatan: 0, unit: 0 }]));
  const perAlasan = /** @type {ReturRekap['perAlasan']} */ (rekapKosong(RETUR_ALASAN));
  const perTindakan = /** @type {ReturRekap['perTindakan']} */ (rekapKosong(RETUR_TINDAKAN));
  /** @type {Record<string, number>} */
  const perProduk = {};
  for (const r of list) {
    perAlasan[r.alasan].catatan += 1;
    perAlasan[r.alasan].unit += r.jumlah;
    perTindakan[r.tindakan].catatan += 1;
    perTindakan[r.tindakan].unit += r.jumlah;
    perProduk[r.produk] = (perProduk[r.produk] || 0) + r.jumlah;
  }
  /** @type {{ nama: string, unit: number }|null} */
  let produkTerbanyak = null;
  for (const [nama, unit] of Object.entries(perProduk)) {
    if (!produkTerbanyak || unit > produkTerbanyak.unit) produkTerbanyak = { nama, unit };
  }
  return { jumlahCatatan: list.length, totalUnit: list.reduce((s, r) => s + r.jumlah, 0), perAlasan, perTindakan, produkTerbanyak };
}

/**
 * Hapus catatan retur by ref (id atau nama produk, case-insensitive).
 * @param {string} chatId
 * @param {string} ref
 * @returns {boolean}
 */
export function returHapus(chatId, ref) {
  const key = wajibTeks(chatId, 'ID chat', 60);
  const q = String(ref ?? '').trim().toLowerCase();
  const list = returDb.get(key) || [];
  const sisa = list.filter((r) => r.ref.toLowerCase() !== q && r.produk.toLowerCase() !== q);
  if (sisa.length === list.length) return false;
  returDb.set(key, sisa);
  return true;
}

/** Format catatan retur untuk balasan chat. @param {Retur|null} rec */
export function formatReturCatat(rec) {
  if (!rec) return '';
  return (
    `📥 *Retur Dicatat*\n` +
    `◉ Ref     : \`${rec.ref}\`\n` +
    `◉ Produk  : ${rec.produk} (${rec.jumlah} unit)\n` +
    `◉ Alasan  : ${rec.alasan}\n` +
    `◉ Tindakan: ${rec.tindakan}\n` +
    `◉ Tanggal : ${rec.dibuat}`
  );
}

/** Format rekap retur untuk balasan chat. @param {ReturRekap|null} rekap */
export function formatReturRekap(rekap) {
  if (!rekap) return '';
  const alasan = RETUR_ALASAN.map((a) => `◉ ${a}: ${rekap.perAlasan[a].catatan} catatan / ${rekap.perAlasan[a].unit} unit`).join('\n');
  const tindakan = RETUR_TINDAKAN.map((t) => `◉ ${t}: ${rekap.perTindakan[t].catatan} catatan / ${rekap.perTindakan[t].unit} unit`).join('\n');
  const terbanyak = rekap.produkTerbanyak ? `${rekap.produkTerbanyak.nama} (${rekap.produkTerbanyak.unit} unit)` : '(belum ada)';
  return (
    `📊 *Rekap Retur*\n` +
    `◉ Total: ${rekap.jumlahCatatan} catatan / ${rekap.totalUnit} unit\n\n` +
    `*Per alasan:*\n${alasan}\n\n` +
    `*Per tindakan:*\n${tindakan}\n` +
    `◉ Produk terbanyak: ${terbanyak}`
  );
}
