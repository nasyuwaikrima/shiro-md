// Fitur toko online bagian 2 (16 fitur, tanpa jaringan): ide nama domain,
// kalkulator ROAS & budget iklan, biaya packing & label kirim, template
// deskripsi toko, generator syarat & ketentuan, kebijakan privasi, checklist
// peluncuran produk digital, perencana harga langganan, kalkulator refund &
// retur, template email follow-up keranjang, skrip live selling, pencatat
// lead & prospek (persisten per chatId), forecast penjualan moving average
// (persisten per chatId), checklist kepatuhan UMKM Indonesia, template FAQ,
// dan generator kode & tautan afiliasi.
// Angka rupiah & tarif adalah estimasi edukasi 2025-2026 dari harga pasar
// lokal (kios kemasan, kurir, iklan marketplace), bukan kutipan resmi.
// Dipakai command .domain .roas .budgetiklan .packing .deskripsitoko .sk
// .privasi .luncur .langganan .refund .followup .liveselling .lead .rekaplead
// .forecast .patuh .faq .afiliasi.

import path from 'node:path';
import { DATA_DIR } from '../paths.js';
import { JsonStore } from '../infrastructure/storage/json-store.js';

const WIB_MS = 7 * 3_600_000;

/** File data lead & prospek penjualan (persisten per chatId). */
export const LEAD_DB = path.join(DATA_DIR, 'lead.json');
/** File data penjualan bulanan untuk forecast (persisten per chatId). */
export const PENJUALAN_DB = path.join(DATA_DIR, 'penjualan.json');
/** Tahap pipeline lead; urutan menentukan tampilan rekap. */
export const LEAD_TAHAP = ['baru', 'negosiasi', 'closing', 'menang', 'kalah'];
/** Batas lead tersimpan per chatId. */
export const LEAD_MAX = 200;
/** Batas bulan data penjualan per chatId. */
export const PENJUALAN_MAKS = 36;
/** Jenis produk digital yang didukung checklist peluncuran. */
export const LUNCUR_JENIS = ['ebook', 'kursus', 'template', 'aplikasi'];
/** Platform live selling yang didukung skrip. */
export const LIVESELLING_PLATFORM = ['whatsapp', 'instagram', 'tiktok', 'facebook'];
/** Kupon contoh untuk varian insentif email follow-up. */
export const KUPON_FOLLOWUP = 'KODE10';
/** Potongan kupon follow-up dalam persen. */
export const POTONGAN_FOLLOWUP_PERSEN = 10;
/** Biaya bubble wrap per order (estimasi grosir kios kemasan). */
export const BUBBLE_PER_ORDER = 1_000;
/** Alphabet kode afiliasi tanpa karakter ambigu O, 0, I, 1. */
export const ALFABET_AFIILIASI = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

/** Disclaimer umum templat dokumen & materi kepatuhan. */
export const DISCLAIMER_HUKUM = '_Materi ini edukasi umum, bukan nasihat hukum — untuk keputusan penting (izin, pajak, sertifikasi) cek kanal resmi (oss.go.id, BPJPH, BPOM, DJP) atau konsultasikan ke ahlinya._';

const angka = (nilai, maksDesimal = 2) => Number(nilai).toLocaleString('id-ID', { maximumFractionDigits: maksDesimal });

const rupiah = (nilai) => `Rp ${Math.round(nilai).toLocaleString('id-ID')}`;

/** Salin dalam (JSON) supaya pemanggil tidak memegang referensi db. @template T @param {T} x @returns {T} */
function salin(x) { return JSON.parse(JSON.stringify(x)); }

/** @param {unknown} nilai @param {string} nama @param {number} min @param {number} max @param {{ bulat?: boolean }} [opts] @returns {number} */
function cekRentang(nilai, nama, min, max, { bulat = false } = {}) {
  let n = Number(nilai);
  if (!Number.isFinite(n) || n < min || n > max) throw new Error(`${nama} harus angka ${angka(min)}-${angka(max)}.`);
  if (bulat) n = Math.round(n);
  return n;
}

/** @param {unknown} nilai @param {string} nama @param {number} [min] @param {number} [maks] @returns {string} */
function cekTeks(nilai, nama, min = 1, maks = 100) {
  const s = String(nilai ?? '').trim();
  if (s.length < min || s.length > maks) throw new Error(`${nama} wajib diisi (${min}-${maks} karakter).`);
  return s;
}

/** @param {unknown} chatId @returns {string} */
function cekChatId(chatId) {
  const id = String(chatId ?? '').trim();
  if (!id) throw new Error('Chat ID wajib diisi.');
  return id;
}

/** Cocokkan pilihan secara longgar (spasi/garis bawah diabaikan); error menyertakan daftar opsi. @param {unknown} nilai @param {string} nama @param {string[]} opsi @returns {string} */
function cekPilihan(nilai, nama, opsi) {
  const kunci = String(nilai ?? '').toLowerCase().replace(/[^a-z0-9]+/g, '');
  const cocok = opsi.find((o) => o.toLowerCase().replace(/[^a-z0-9]+/g, '') === kunci);
  if (!cocok) throw new Error(`${nama} harus salah satu dari: ${opsi.join(', ')}.`);
  return cocok;
}

/** Tanggal WIB (UTC+7) hari ini format YYYY-MM-DD. @param {number} [now] @returns {string} */
function wibTanggal(now = Date.now()) {
  return new Date(Number(now) + WIB_MS).toISOString().slice(0, 10);
}

/** @param {string} teksAsli @returns {string} slug ramah URL (default 'umum') */
function slug(teksAsli) {
  return String(teksAsli ?? '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'umum';
}

// --- #515 ide nama domain dari kata kunci ---

const TLD_INFO = /** @type {Record<string, { bonus: number, catatan: string }>} */ ({
  '.com': { bonus: 10, catatan: 'paling dikenal & dipercaya, cocok untuk pasar yang luas' },
  '.id': { bonus: 8, catatan: 'domain resmi Indonesia, menaikkan kepercayaan pembeli lokal' },
  '.co.id': { bonus: 6, catatan: 'untuk badan usaha Indonesia (butuh dokumen perusahaan)' },
  '.my.id': { bonus: 2, catatan: 'murah, cocok cadangan atau proyek sampingan' },
  '.biz.id': { bonus: 2, catatan: 'murah untuk keperluan usaha, cocok cadangan' },
  '.shop': { bonus: 5, catatan: 'langsung menyiratkan toko online' },
  '.store': { bonus: 4, catatan: 'sama kuat dengan .shop untuk etalase digital' },
});

const TIPS_DOMAIN = [
  'Utamakan .com atau .id — paling dikenal dan dipercaya pembeli Indonesia.',
  'Pilih maksimal 14 karakter dan mudah dieja saat disebut di live/konten video.',
  'Hindari tanda hubung dan angka kalau tidak perlu — rawan salah ketik.',
  'Amankan varian .com dan .id sekaligus supaya tidak diambil orang lain.',
  'Cek ketersediaan & harga lewat registrar resmi (mis. PANDI untuk .id); jangan pakai merek dagang orang lain.',
];

/** Skor keterbacaan: popularitas TLD + panjang nama + penalti tanda hubung. @param {string} nama @param {string} tld @returns {number} */
function skorDomain(nama, tld) {
  const info = TLD_INFO[tld];
  const len = nama.length + tld.length;
  const panjangSkor = len <= 10 ? 20 : len <= 14 ? 12 : len <= 18 ? 4 : -6;
  return 50 + info.bonus + panjangSkor - (nama.includes('-') ? 8 : 0);
}

/** Ide nama domain dari kata kunci: pola kata+shop/store/toko, getkata, kataku, kata-official × 7 TLD populer, diurutkan skor keterbacaan. */
/** @param {unknown} kataKunci @returns {{ kataKunci: string, dasar: string[], ide: Array<{ domain: string, nama: string, tld: string, panjang: number, skor: number, catatan: string }>, tips: string[], teks: string }} */
export function domainIde(kataKunci) {
  const kataAsli = cekTeks(kataKunci, 'Kata kunci', 2, 40);
  const token = kataAsli.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
  const dasarUtama = token.join('');
  if (dasarUtama.length < 2 || dasarUtama.length > 30) throw new Error('Kata kunci harus 2-30 karakter huruf/angka, contoh "batik nusantara".');
  const bases = [dasarUtama];
  if (token[0] && token[0].length >= 3 && token[0] !== dasarUtama) bases.push(token[0]);
  const tldDaftar = Object.keys(TLD_INFO);
  /** @type {Map<string, { domain: string, nama: string, tld: string, panjang: number, skor: number, catatan: string }>} */
  const hasil = new Map();
  for (const base of bases) {
    for (const nama of [`${base}shop`, `${base}store`, `${base}toko`, `get${base}`, `${base}ku`, `${base}-official`]) {
      for (const tld of tldDaftar) {
        const domain = `${nama}${tld}`;
        if (!hasil.has(domain)) {
          hasil.set(domain, { domain, nama, tld, panjang: domain.length, skor: skorDomain(nama, tld), catatan: TLD_INFO[tld].catatan });
        }
      }
    }
  }
  const ide = [...hasil.values()]
    .sort((a, b) => (b.skor - a.skor) || (a.panjang - b.panjang) || (a.domain < b.domain ? -1 : 1))
    .slice(0, 14);
  const teks = [
    `🌐 *Ide Nama Domain: “${kataAsli}”*`, '',
    ...ide.slice(0, 10).map((x, i) => `◉ ${i + 1}. *${x.domain}* — skor ${x.skor} (${x.panjang} karakter)`),
    '', '*Tips memilih:*', ...TIPS_DOMAIN.map((t) => `◉ ${t}`), '',
    '_Skor = gabungan popularitas TLD + panjang nama; makin tinggi makin mudah diingat pembeli._',
  ].join('\n');
  return { kataKunci: kataAsli, dasar: bases, ide, tips: TIPS_DOMAIN, teks };
}

// --- #516 kalkulator ROAS & budget iklan ---

/** Kalkulator ROAS: omzet vs biaya iklan + estimasi laba & margin pakai asumsi HPP + ongkir. */
/** @param {{ omzetIklan?: unknown, biayaIklan?: unknown, hppPersen?: unknown, targetRoaS?: unknown }} [p] omzetIklan & biayaIklan rupiah; hppPersen = HPP + ongkir dari omzet (default 60); targetRoaS = target ROAS (default 3)
 * @returns {{ omzetIklan: number, biayaIklan: number, hppPersen: number, targetRoaS: number, roas: number, hppNominal: number, laba: number, margin: number, bepRoas: number, capai: boolean, status: string, teks: string }} */
export function roasKalk(p = {}) {
  const masukan = p ?? {};
  const omzet = cekRentang(masukan.omzetIklan, 'Omzet dari iklan', 1, 1e12);
  const biaya = cekRentang(masukan.biayaIklan, 'Biaya iklan', 1, 1e12);
  const hpp = cekRentang(masukan.hppPersen ?? 60, 'HPP + ongkir (%)', 0, 95);
  const target = cekRentang(masukan.targetRoaS ?? 3, 'Target ROAS', 1, 50);
  const roas = Math.round((omzet / biaya) * 100) / 100;
  const hppNominal = Math.round((omzet * hpp) / 100);
  const laba = Math.round(omzet - hppNominal - biaya);
  const margin = Math.round((laba / omzet) * 1000) / 10;
  const bepRoas = hpp > 0 ? Math.round((100 / hpp) * 100) / 100 : 0;
  const capai = roas >= target;
  const bepLine = hpp > 0
    ? `◉ ROAS balik modal (BEP) : ${angka(bepRoas)}x — di bawah angka ini iklan merugi`
    : '◉ HPP 0% — ROAS berapa pun masih menyisakan kontribusi';
  const teks = [
    '📈 *Kalkulator ROAS Iklan*', '',
    `◉ Omzet dari iklan : ${rupiah(omzet)}`,
    `◉ Biaya iklan : ${rupiah(biaya)}`,
    `◉ ROAS : *${angka(roas)}x* (target ${angka(target)}x — ${capai ? 'tercapai ✅' : 'belum tercapai ❌'})`,
    `◉ Estimasi HPP + ongkir (${angka(hpp)}%) : ${rupiah(hppNominal)}`,
    `◉ Estimasi laba : ${rupiah(laba)} (margin ${angka(margin)}%)`,
    bepLine, '',
    '_Belum memotong gaji, sewa, dan biaya operasional lain. Standar sehat toko online: ROAS ≥ 3x dan margin bersih positif._',
  ].join('\n');
  return { omzetIklan: omzet, biayaIklan: biaya, hppPersen: hpp, targetRoaS: target, roas, hppNominal, laba, margin, bepRoas, capai, status: capai ? 'tercapai' : 'belum tercapai', teks };
}

/** Budget iklan yang perlu disiapkan untuk mencapai target omzet pada ROAS tertentu + skenario sekitarnya. */
/** @param {{ targetOmzet?: unknown, roasTarget?: unknown }} [p]
 * @returns {{ targetOmzet: number, roasTarget: number, budget: number, skenario: Array<{ roas: number, budget: number }>, teks: string }} */
export function biayaIklanKalk(p = {}) {
  const masukan = p ?? {};
  const target = cekRentang(masukan.targetOmzet, 'Target omzet', 1, 1e12);
  const roasTarget = cekRentang(masukan.roasTarget ?? 3, 'ROAS target', 1, 50);
  const budget = Math.round(target / roasTarget);
  const skenario = [roasTarget - 1, roasTarget, roasTarget + 1]
    .filter((r) => r >= 1)
    .map((r) => ({ roas: r, budget: Math.round(target / r) }));
  const teks = [
    '🎯 *Budget Iklan dari Target Omzet*', '',
    `◉ Target omzet : ${rupiah(target)}`,
    `◉ ROAS target : ${angka(roasTarget)}x`,
    `◉ Budget iklan yang perlu disiapkan : *${rupiah(budget)}*`, '',
    '*Skenario:*',
    ...skenario.map((s) => `◉ ROAS ${angka(s.roas)}x → iklan ${rupiah(s.budget)}`), '',
    '_Target ROAS realistis untuk toko baru: 2-3x. Naikkan lewat kualitas foto/video & isi halaman produk, bukan sekadar menaikkan budget._',
  ].join('\n');
  return { targetOmzet: target, roasTarget, budget, skenario, teks };
}

// --- #517 kalkulator biaya packing & label kirim ---

/** Estimasi biaya packing, label, dan bubble wrap per bulan + saran hemat (harga grosir kios kemasan). */
/** @param {{ jumlahOrder?: unknown, biayaKemasanPerOrder?: unknown, labelPerOrder?: unknown, bubbleWrap?: unknown, hargaLabelPoli?: unknown }} [p] jumlahOrder = order per bulan; hargaLabelPoli = harga polymailer per pcs sebagai alternatif kemasan
 * @returns {{ jumlahOrder: number, biayaKemasanPerOrder: number, labelPerOrder: number, bubbleWrap: boolean, bubblePerOrder: number, hargaLabelPoli: number, perOrder: number, biayaBulan: number, hematPoliPerOrder: number, hematBulan: number, saran: string[], teks: string }} */
export function packingKalk(p = {}) {
  const masukan = p ?? {};
  const n = cekRentang(masukan.jumlahOrder, 'Jumlah order per bulan', 1, 100_000, { bulat: true });
  const kemasan = cekRentang(masukan.biayaKemasanPerOrder ?? 1_500, 'Biaya kemasan per order', 0, 100_000);
  const label = cekRentang(masukan.labelPerOrder ?? 500, 'Biaya label per order', 0, 50_000);
  const bubble = masukan.bubbleWrap == null ? true : Boolean(masukan.bubbleWrap);
  const poli = cekRentang(masukan.hargaLabelPoli ?? 300, 'Harga polymailer per pcs', 100, 50_000);
  const bubbleBiaya = bubble ? BUBBLE_PER_ORDER : 0;
  const perOrder = Math.round(kemasan + label + bubbleBiaya);
  const biayaBulan = perOrder * n;
  const hematPoliPerOrder = Math.max(0, Math.round(kemasan - poli));
  const hematBulan = hematPoliPerOrder * n;
  const saran = [];
  if (hematPoliPerOrder > 0) {
    saran.push(`Untuk produk lentur (pakaian, kain), pakai polymailer ${rupiah(poli)}/pcs menggantikan kotak — hemat ${rupiah(hematPoliPerOrder)}/order (${rupiah(hematBulan)}/bulan).`);
  }
  saran.push('Beli kardus, bubble wrap, dan label per paket grosir (100 pcs ke atas) — biasanya 30-50% lebih murah dari beli satuan.');
  saran.push('Cetak label pakai printer thermal bekas layak pakai atau titip cetak per lembaran, bukan print satuan.');
  if (bubble) saran.push('Cek ulang kebutuhan bubble wrap — produk berbungkus tebal kadang cukup dibungkus koran/karton bekas.');
  const teks = [
    '📦 *Biaya Packing & Label Kirim*', '',
    `◉ Jumlah order/bulan : ${angka(n)}`,
    `◉ Kemasan (kardus/lakban) : ${rupiah(kemasan)}/order`,
    `◉ Label pengiriman : ${rupiah(label)}/order`,
    `◉ Bubble wrap : ${bubble ? rupiah(BUBBLE_PER_ORDER) : 'Rp 0'}/order`,
    `◉ Total per order : *${rupiah(perOrder)}*`,
    `◉ Total bulanan (${angka(n)} order) : *${rupiah(biayaBulan)}*`, '',
    '💡 *Saran hemat:*',
    ...saran.map((s) => `◉ ${s}`), '',
    '_Angka memakai harga grosir kios kemasan pasar/marketplace 2025-2026 — sesuaikan dengan belanjaanmu sendiri._',
  ].join('\n');
  return { jumlahOrder: n, biayaKemasanPerOrder: kemasan, labelPerOrder: label, bubbleWrap: bubble, bubblePerOrder: bubbleBiaya, hargaLabelPoli: poli, perOrder, biayaBulan, hematPoliPerOrder, hematBulan, saran, teks };
}

// --- #518 template deskripsi toko/etalase ---

/** Dua varian template deskripsi toko (formal & santai) siap tempel di etalase/marketplace/bio. */
/** @param {{ namaToko?: unknown, jenisUsaha?: unknown, keunggulan?: string[] }} [p] keunggulan 2-6 poin, masing-masing 3-60 karakter
 * @returns {{ namaToko: string, jenisUsaha: string, keunggulan: string[], formal: string, santai: string, teks: string }} */
export function deskripsiTokoTemplate(p = {}) {
  const masukan = p ?? {};
  const nama = cekTeks(masukan.namaToko, 'Nama toko', 2, 40);
  const jenis = cekTeks(masukan.jenisUsaha ?? 'produk kebutuhan harian & lifestyle', 'Jenis usaha', 3, 60);
  let daftar = ['diproses & dikirim cepat di hari yang sama', 'harga langsung dari produsen, tanpa perantara', 'garansi tukar barang 7 hari bila salah/kurang'];
  if (Array.isArray(masukan.keunggulan) && masukan.keunggulan.length > 0) {
    if (masukan.keunggulan.length > 6) throw new Error('Keunggulan maksimal 6 poin.');
    daftar = masukan.keunggulan.map((k, i) => cekTeks(k, `Keunggulan ke-${i + 1}`, 3, 60));
  }
  const poin = daftar.map((k) => `◉ ${k}`).join('\n');
  const formal = [
    `*${nama} — ${jenis}*`, '',
    `${nama} adalah usaha ${jenis} yang melayani pemesanan melalui WhatsApp dan marketplace lokal. Kami berkomitmen pada:`,
    poin, '',
    'Setiap pesanan diperiksa sebelum dikirim dan dikemas aman. Untuk stok, harga grosir, atau kerja sama reseller, hubungi admin di [nomor WhatsApp].',
    '',
    '_Jam operasional admin: [jam operasional]._',
  ].join('\n');
  const santai = [
    `Hai! Selamat datang di *${nama}* 👋`, '',
    `Kami jualan ${jenis}. Kenapa belanja di sini?`,
    poin, '',
    'Pesan langsung chat admin di [nomor WhatsApp] — ditanya dulu juga boleh, stok dicek dulu juga boleh.',
    '',
    '_Jam admin online: [jam operasional] (di luar jam dibalas besok pagi)._',
  ].join('\n');
  const teks = [
    `📝 *Template Deskripsi Toko — ${nama}*`, '',
    '— VARIAN FORMAL —', formal, '',
    '— VARIAN SANTAI —', santai, '',
    '_Ganti teks [dalam kurung siku] dengan data tokomu sebelum dipakai._',
  ].join('\n');
  return { namaToko: nama, jenisUsaha: jenis, keunggulan: daftar, formal, santai, teks };
}

// --- #519 generator syarat & ketentuan ---

/** Syarat & ketentuan sederhana untuk toko online: pemesanan, bayar, kirim, retur, garansi. Bagian [kurung siku] diisi sendiri. */
/** @param {{ namaToko?: unknown, kategoriUsaha?: unknown }} [p]
 * @returns {{ namaToko: string, kategoriUsaha: string, placeholder: string[], teks: string }} */
export function syaratKetentuanBuat(p = {}) {
  const masukan = p ?? {};
  const nama = cekTeks(masukan.namaToko, 'Nama toko', 2, 40);
  const kategori = cekTeks(masukan.kategoriUsaha ?? 'produk umum', 'Kategori usaha', 3, 40);
  const teks = [
    `📋 *Syarat & Ketentuan — ${nama}*`,
    `Kategori usaha: ${kategori}`, '',
    '*1. Ketentuan Umum*',
    `Dengan memesan di ${nama}, pembeli dianggap sudah membaca dan menyetujui syarat & ketentuan ini. ${nama} dapat memperbaruinya sewaktu-waktu; versi terbaru berlaku sejak dipublikasikan.`, '',
    '*2. Pemesanan*',
    '◉ Pesanan sah setelah pembeli melengkapi data (nama, alamat, nomor HP) dan dikonfirmasi admin.',
    '◉ Stok first come first served; bila habis setelah pesanan masuk, admin mengusulkan ganti produk atau pengembalian dana penuh.',
    '◉ Harga yang berlaku adalah harga saat pesanan dikonfirmasi admin.', '',
    '*3. Pembayaran*',
    '◉ Pembayaran ke [nama bank & nomor rekening] atau metode lain yang dipakai admin.',
    '◉ Bukti transfer wajib dikirim; pesanan dipegang maksimal [lama hold pesanan] sebelum dianggap batal.',
    `◉ Periksa ulang nomor rekening — ${nama} tidak bertanggung jawab atas transfer ke rekening di luar yang tercantum.`, '',
    '*4. Pengiriman*',
    '◉ Pesanan dikirim maksimal 2 hari kerja setelah pembayaran terverifikasi (pesanan custom mengikuti waktu produksi yang disepakati).',
    '◉ Resi dibagikan saat paket diserahkan ke kurir; keterlambatan ekspedisi di luar kendali kami.',
    `◉ Salah alamat yang dilaporkan setelah paket dikirim menambah biaya kirim ulang ditanggung pembeli.`, '',
    '*5. Retur & Pembatalan*',
    '◉ Pembatalan gratis selama paket belum dikirim.',
    `◉ Barang rusak/salah kirim: laporkan maksimal 1×24 jam sejak paket diterima dengan video unboxing; ${nama} ganti barang atau kirim ulang.`,
    '◉ Retur karena berubah pikiran: kasus per kasus, ongkir pulang ditanggung pembeli, barang lengkap & layak jual.', '',
    '*6. Garansi*',
    '◉ Garansi [lama garansi] untuk cacat produksi (bukan akibat pemakaian salah), dengan bukti pesanan/resi.', '',
    '*7. Kontak & Komplain*',
    '◉ Komplain ke [nomor WhatsApp] pada jam operasional [jam operasional] — dibalas maksimal 1×24 jam kerja.',
    `◉ Alamat toko: [alamat toko].`, '',
    DISCLAIMER_HUKUM,
  ].join('\n');
  return {
    namaToko: nama,
    kategoriUsaha: kategori,
    placeholder: ['[nama bank & nomor rekening]', '[lama hold pesanan]', '[lama garansi]', '[nomor WhatsApp]', '[jam operasional]', '[alamat toko]'],
    teks,
  };
}

// --- #520 template kebijakan privasi ---

/** Kebijakan privasi ringkas untuk toko online: data dikumpulkan, penggunaan, berbagi, dan hak pembeli. */
/** @param {{ namaToko?: unknown }} [p]
 * @returns {{ namaToko: string, placeholder: string[], teks: string }} */
export function privasiBuat(p = {}) {
  const masukan = p ?? {};
  const nama = cekTeks(masukan.namaToko, 'Nama toko', 2, 40);
  const teks = [
    `🔒 *Kebijakan Privasi — ${nama}*`, '',
    '*1. Data yang kami kumpulkan*',
    '◉ Data pesanan: nama, nomor WhatsApp/HP, dan alamat pengiriman.',
    '◉ Data transaksi: produk, nominal, tanggal beli, dan metode bayar (kami tidak menyimpan PIN/OTP/data kartu kamu).',
    '◉ Riwayat percakapan dengan admin untuk keperluan layanan.', '',
    '*2. Penggunaan data*',
    '◉ Memproses dan mengirim pesanan.',
    '◉ Membalas komplain dan melayani garansi.',
    '◉ Mengirim info promo — opsional, bisa diminta berhenti kapan saja.', '',
    '*3. Berbagi data*',
    '◉ Alamat penerima hanya dibagikan ke jasa kurir/ekspedisi untuk pengiriman.',
    '◉ Bila diwajibkan hukum, data dapat diberikan kepada otoritas yang berwenang.',
    '◉ Kami TIDAK menjual atau menyewakan data pembeli untuk iklan pihak ketiga.', '',
    '*4. Penyimpanan & keamanan*',
    '◉ Data disimpan di catatan pesanan/chat kami, aksesnya dibatasi ke admin, dan dihapus bila tidak lagi diperlukan.',
    '◉ Mohon jangan kirim data sensitif (KTP penuh, kartu kredit) kecuali diminta untuk keperluan tertentu.', '',
    '*5. Hak pembeli*',
    '◉ Meminta salinan, koreksi, atau penghapusan data pribadinya.',
    '◉ Menarik persetujuan penggunaan data untuk promo.',
    '◉ Mengajukan keluhan bila merasa datanya disalahgunakan.', '',
    `Permintaan & pertanyaan privasi: [kontak admin/email toko].`, '',
    `_Selaraskan dengan UU No. 27/2022 tentang Pelindungan Data Pribadi bila usahamu sudah berkembang. ${DISCLAIMER_HUKUM.slice(1, -1)}_`,
  ].join('\n');
  return { namaToko: nama, placeholder: ['[kontak admin/email toko]'], teks };
}

// --- #521 checklist peluncuran produk digital ---

const LUNCUR_FASE_PRA = [
  'Tentukan persona pembeli & harga jual (hitung HPP, ongkir/fee, dan margin)',
  'Rapikan produk: foto 5+ angle, video singkat, dan contoh nyata isi/konten',
  'Susun halaman/etalase: judul, deskripsi, harga, dan tautan pembayaran',
  'Siapkan kanal jual: WhatsApp bisnis, marketplace lokal, atau landing page',
  'Uji produk ke 2-3 orang yang sesuai target pembeli (beta reader/uji coba)',
  'Siapkan materi promosi: 3 caption, 1 status/story, dan 1 poster',
  'Tentukan harga peluncuran & bonus untuk pembeli pertama',
];

const LUNCUR_FASE_RILIS = [
  'Umumkan tanggal & jam rilis di semua kanal minimal 3 hari sebelumnya',
  'Buka pemesanan + tawarkan harga/bonus pembeli pertama dengan batas waktu',
  'Bagikan ke grup/komunitas yang relevan (tanpa spam)',
  'Jawab pertanyaan cepat; siapkan template balasan admin',
  'Pantau pesanan pertama & pastikan pengiriman/akses produk lancar',
];

const LUNCUR_FASE_PASCA = [
  'Kirim pesan terima kasih + minta ulasan dari pembeli pertama',
  'Kumpulkan masukan & perbaiki halaman/deskripsi',
  'Posting bukti sosial (ulasan, testimoni) dalam 7 hari',
  'Evaluasi angka: pengunjung, konversi, dan biaya promosi',
  'Rencanakan konten lanjutan/versi kedua untuk menjaga momentum',
];

const LUNCUR_SPESIFIK = /** @type {Record<string, string[]>} */ ({
  ebook: [
    'Rapikan layout & daftar isi PDF; ekspor versi ringan (<25 MB)',
    'Siapkan PDF dengan watermark nama pembeli + halaman penjual',
    'Uji tautan unduhan di 2 perangkat berbeda sebelum dijual',
  ],
  kursus: [
    'Rekam & edit modul inti; siapkan silabus per sesi',
    'Pilih platform kelas (grup WA/Telegram/LMS) dan uji akses peserta',
    'Siapkan sesi tanya jawab/kelas live perdana',
  ],
  template: [
    'Bersihkan file dari data dummy pribadi + buat petunjuk pakai (1 halaman)',
    'Uji formula/format di versi aplikasi lama & baru (Excel/WPS)',
    'Siapkan 2 varian: gratis (demo) & berbayar (lengkap)',
  ],
  aplikasi: [
    'Uji install di Android/iOS target & siapkan APK/link unduh yang aman',
    'Siapkan akun sandbox pembayaran/langganan bila ada fitur bayar',
    'Siapkan changelog versi 1.0 & kanal laporan bug',
  ],
});

const LUNCUR_TIMELINE = /** @type {Record<string, { praRilis: string, rilis: string, pasca: string, total: string }>} */ ({
  ebook: { praRilis: '7-10 hari', rilis: '3-5 hari', pasca: '7-14 hari', total: '±2-3 minggu' },
  kursus: { praRilis: '2-3 minggu', rilis: '3-7 hari', pasca: '7-14 hari', total: '±3-5 minggu' },
  template: { praRilis: '7-10 hari', rilis: '3-5 hari', pasca: '7-14 hari', total: '±2-3 minggu' },
  aplikasi: { praRilis: '3-4 minggu', rilis: '1 minggu', pasca: '1-2 minggu', total: '±5-7 minggu' },
});

/** Checklist peluncuran produk digital: fase pra-rilis, rilis, dan pasca-rilis + estimasi timeline. */
/** @param {unknown} [jenis] 'ebook' | 'kursus' | 'template' | 'aplikasi' (default 'ebook')
 * @returns {{ jenis: string, fase: Array<{ fase: string, rentang: string, items: string[] }>, totalItem: number, timeline: { praRilis: string, rilis: string, pasca: string, total: string }, teks: string }} */
export function luncurChecklist(jenis = 'ebook') {
  const j = cekPilihan(jenis, 'Jenis', LUNCUR_JENIS);
  const timeline = LUNCUR_TIMELINE[j];
  const fase = [
    { fase: 'pra-rilis', rentang: timeline.praRilis, items: [...LUNCUR_FASE_PRA, ...LUNCUR_SPESIFIK[j]] },
    { fase: 'rilis', rentang: timeline.rilis, items: [...LUNCUR_FASE_RILIS] },
    { fase: 'pasca-rilis', rentang: timeline.pasca, items: [...LUNCUR_FASE_PASCA] },
  ];
  const totalItem = fase.reduce((t, f) => t + f.items.length, 0);
  const teks = [
    `🚀 *Checklist Peluncuran Produk Digital — ${j}*`, '',
    ...fase.flatMap((f, i) => [
      `— FASE ${i + 1}: ${f.fase.toUpperCase()} (${f.rentang}) —`,
      ...f.items.map((it, n) => `◉ ${n + 1}. ${it}`),
      '',
    ]),
    `◉ Total : ${totalItem} langkah — estimasi total ${timeline.total}`, '',
    '_Checklist untuk peluncuran pertama; ulangi fase pasca-rilis setiap kali merilis varian/produk baru._',
  ].join('\n');
  return { jenis: j, fase, totalItem, timeline, teks };
}

// --- #522 perencana harga langganan/membership ---

/** Tiga tier harga langganan (bulanan, tahunan berdiskon, founding member) + proyeksi pendapatan bertahap. */
/** @param {{ biayaBulanan?: unknown, targetMember?: unknown, diskonTahunanPersen?: unknown }} [p]
 * @returns {{ hargaBulanan: number, targetMember: number, diskonTahunanPersen: number, tahunan: { perBulan: number, total: number, hemat: number }, founding: { perBulan: number, total: number, diskon: number }, pendapatanPenuh: number, proyeksi: Array<{ bulan: number, member: number, pendapatan: number }>, teks: string }} */
export function langgananKalk(p = {}) {
  const masukan = p ?? {};
  const bulanan = cekRentang(masukan.biayaBulanan, 'Biaya bulanan', 1_000, 10_000_000);
  const target = cekRentang(masukan.targetMember, 'Target member', 1, 100_000, { bulat: true });
  const diskon = cekRentang(masukan.diskonTahunanPersen ?? 17, 'Diskon tahunan (%)', 0, 50);
  const tahunanPerBulan = Math.round(bulanan * (1 - diskon / 100));
  const tahunanTotal = tahunanPerBulan * 12;
  const tahunanHemat = bulanan * 12 - tahunanTotal;
  const foundingPersen = Math.min(diskon + 10, 40);
  const foundingPerBulan = Math.round(bulanan * (1 - foundingPersen / 100));
  const foundingTotal = foundingPerBulan * 12;
  // Campuran realistis: mayoritas member bayar bulanan, sisanya ambil paket tahunan.
  const perMember = 0.7 * bulanan + 0.3 * tahunanPerBulan;
  const pendapatanPenuh = Math.round(target * perMember);
  const proyeksi = [[3, 0.3], [6, 0.6], [12, 1]].map(([b, f]) => ({
    bulan: b, member: Math.round(target * f), pendapatan: Math.round(pendapatanPenuh * f),
  }));
  const teks = [
    '💳 *Perencana Harga Langganan/Membership*', '',
    `◉ Bulanan : ${rupiah(bulanan)}/bulan`,
    `◉ Tahunan : ${rupiah(tahunanPerBulan)}/bulan (bayar ${rupiah(tahunanTotal)}/tahun — diskon ${angka(diskon)}%, hemat ${rupiah(tahunanHemat)})`,
    `◉ Founding member : ${rupiah(foundingPerBulan)}/bulan (bayar ${rupiah(foundingTotal)}/tahun — diskon ${angka(foundingPersen)}%) — harga terkunci selama tetap langganan`, '',
    `*Proyeksi pendapatan menuju ${angka(target)} member* (asumsi 70% bulanan + 30% tahunan):`,
    ...proyeksi.map((pr) => `◉ Bulan ke-${pr.bulan} : ±${angka(pr.member)} member → ${rupiah(pr.pendapatan)}/bulan`), '',
    '_Asumsi pertumbuhan member bertahap 30% → 60% → 100% dari target; sesuaikan dengan ukuran audiens dan kemampuan produksi kontenmu._',
  ].join('\n');
  return {
    hargaBulanan: bulanan,
    targetMember: target,
    diskonTahunanPersen: diskon,
    tahunan: { perBulan: tahunanPerBulan, total: tahunanTotal, hemat: tahunanHemat },
    founding: { perBulan: foundingPerBulan, total: foundingTotal, diskon: foundingPersen },
    pendapatanPenuh,
    proyeksi,
    teks,
  };
}

// --- #523 kalkulator biaya refund & retur ---

const REFUND_JUDUL = /** @type {Record<string, string>} */ ({
  retur: 'retur (barang dikembalikan pembeli)',
  rusak: 'barang sampai dalam keadaan rusak',
  salah_kirim: 'penjual salah kirim barang',
  dibatalkan: 'pesanan dibatalkan sebelum dikirim',
});

const REFUND_SARAN = /** @type {Record<string, string>} */ ({
  retur: 'Tulis di profil: retur diterima maksimal 7 hari sejak paket diterima, barang lengkap + video unboxing, ongkir pulang mengikuti kesepakatan.',
  rusak: 'Jadikan video unboxing syarat klaim; sediakan opsi ganti baru atau refund penuh dalam 1×24 jam setelah laporan diverifikasi.',
  salah_kirim: 'Minta pembeli simpan paket + label resi; kirim ulang barang yang benar secepatnya dan ganti ongkir bila salah dari sisi admin.',
  dibatalkan: 'Setujui pembatalan cepat sebelum dikirim — pengalaman pembatalan yang ramah membuat pembeli kembali belanja.',
});

/** Rugi penjual per kasus refund/retur (uang kembali + ongkir + nasib barang) + saran kebijakan. */
/** @param {{ hargaBarang?: unknown, biayaKirim?: unknown, jenis?: unknown, penanggung?: unknown }} [p] jenis = 'retur'|'rusak'|'salah_kirim'|'dibatalkan'; penanggung = pihak yang menanggung ongkir pulang ('penjual'|'pembeli', default 'penjual')
 * @returns {{ jenis: string, penanggung: string, hargaBarang: number, biayaKirim: number, refundPembeli: number, rugiPenjual: number, rincian: string[], saran: string, teks: string }} */
export function refundKalk(p = {}) {
  const masukan = p ?? {};
  const jenis = cekPilihan(masukan.jenis, 'Jenis kasus', ['retur', 'rusak', 'salah_kirim', 'dibatalkan']);
  const penanggung = cekPilihan(masukan.penanggung ?? 'penjual', 'Penanggung ongkir', ['penjual', 'pembeli']);
  const harga = cekRentang(masukan.hargaBarang, 'Harga barang', 1_000, 1e9);
  const kirim = cekRentang(masukan.biayaKirim ?? 20_000, 'Biaya kirim', 0, 1e6);
  /** @type {string[]} */
  const rincian = [];
  let refundPembeli = 0;
  let rugi = 0;
  if (jenis === 'dibatalkan') {
    refundPembeli = harga + kirim;
    rugi = 0;
    rincian.push(`Seluruh pembayaran dikembalikan: ${rupiah(harga)} + ongkir ${rupiah(kirim)}.`);
    rincian.push('Barang tidak jadi keluar gudang — rugi kas Rp 0; yang terpakai hanya waktu admin dan sedikit reputasi bila batal dari sisi penjual.');
  } else if (jenis === 'retur') {
    refundPembeli = harga;
    rugi = penanggung === 'penjual' ? kirim : 0;
    rincian.push(`Uang barang kembali penuh (${rupiah(harga)}); barang kembali ke gudang dan berpotensi dijual lagi.`);
    rincian.push(`Ongkir pulang ditanggung ${penanggung} → beban penjual ${rupiah(penanggung === 'penjual' ? kirim : 0)}.`);
  } else if (jenis === 'rusak') {
    refundPembeli = harga + kirim;
    rugi = harga + kirim + (penanggung === 'penjual' ? kirim : 0);
    rincian.push(`Refund penuh ${rupiah(harga)} + ongkir ${rupiah(kirim)}; barang rusak hangus (tidak layak jual).`);
    rincian.push(penanggung === 'penjual'
      ? `Ongkir pulang barang rusak untuk verifikasi klaim ditanggung penjual (+${rupiah(kirim)}).`
      : 'Ongkir pulang barang rusak ditanggung pembeli.');
  } else {
    refundPembeli = harga + kirim;
    rugi = kirim * 2 + (penanggung === 'penjual' ? kirim : 0);
    rincian.push(`Refund ${rupiah(harga)} + ongkir ${rupiah(kirim)}; barang salah kirim kembali & bisa dijual lagi.`);
    rincian.push(`Rugi terbesar dari ongkir: kirim pertama hangus + kirim ulang yang benar${penanggung === 'penjual' ? ' + ongkir pulang ditanggung penjual' : ''}.`);
  }
  const teks = [
    '↩️ *Kalkulator Refund & Retur*', '',
    `◉ Kasus : ${REFUND_JUDUL[jenis]}`,
    `◉ Harga barang : ${rupiah(harga)}`,
    `◉ Biaya kirim : ${rupiah(kirim)}`,
    `◉ Penanggung ongkir pulang : ${penanggung}`,
    `◉ Refund ke pembeli : ${rupiah(refundPembeli)}`,
    `◉ Estimasi rugi penjual : *${rupiah(rugi)}*`, '',
    'Rincian:', ...rincian.map((r) => `◉ ${r}`), '',
    `◉ *Kebijakan yang disarankan:* ${REFUND_SARAN[jenis]}`, '',
    '_Untuk klaim asuransi/SOP internal, hitung kerugian pakai modal beli, bukan harga jual._',
  ].join('\n');
  return { jenis, penanggung, hargaBarang: harga, biayaKirim: kirim, refundPembeli, rugiPenjual: rugi, rincian, saran: REFUND_SARAN[jenis], teks };
}

// --- #524 template email follow-up keranjang ---

/** Tiga varian email follow-up keranjang (reminder sopan, insentif kupon, last chance) siap kirim. */
/** @param {{ namaPembeli?: unknown, produk?: unknown, harga?: unknown }} [p]
 * @returns {{ produk: string, harga: number, namaPembeli: string, kupon: string, potongan: number, hargaKupon: number, reminder: string, insentif: string, lastChance: string, teks: string }} */
export function emailFollowup(p = {}) {
  const masukan = p ?? {};
  const produk = cekTeks(masukan.produk, 'Nama produk', 2, 80);
  const harga = cekRentang(masukan.harga, 'Harga produk', 1_000, 1e9);
  const nama = masukan.namaPembeli == null ? 'Kak' : cekTeks(masukan.namaPembeli, 'Nama pembeli', 1, 40);
  const potongan = Math.round((harga * POTONGAN_FOLLOWUP_PERSEN) / 100);
  const hargaKupon = harga - potongan;
  const reminder = [
    `Subjek: ${produk} masih kamu simpan di keranjang`, '',
    `Hai ${nama},`, '',
    `Produk *${produk}* (${rupiah(harga)}) masih tersimpan di keranjang kamu dan stoknya masih tersedia hari ini.`,
    '',
    'Kalau ada yang ingin ditanyakan dulu — ukuran, warna, atau ongkir — cukup balas email ini, admin siap bantu.',
    '',
    'Buka keranjang: [tautan keranjang]',
    '',
    'Terima kasih,',
    '[nama toko]',
  ].join('\n');
  const insentif = [
    `Subjek: Kupon ${KUPON_FOLLOWUP} — potongan ${POTONGAN_FOLLOWUP_PERSEN}% untuk ${produk}`, '',
    `Hai ${nama},`, '',
    `Sebagai apresiasi sudah melihat ${produk}, kami kasih kupon *${KUPON_FOLLOWUP}* senilai ${POTONGAN_FOLLOWUP_PERSEN}% (${rupiah(potongan)}).`,
    '',
    `Harga setelah kupon: *${rupiah(hargaKupon)}* — berlaku 48 jam sejak email ini terkirim.`,
    '',
    'Pakai kodenya saat checkout: [tautan keranjang]',
    '',
    'Terima kasih,',
    '[nama toko]',
  ].join('\n');
  const lastChance = [
    `Subjek: Kupon ${KUPON_FOLLOWUP} hangus malam ini — ${produk}`, '',
    `Hai ${nama},`, '',
    `Pengingat terakhir: kupon ${KUPON_FOLLOWUP} untuk ${produk} habis malam ini pukul 23.59.`,
    '',
    `Setelah itu harga kembali normal ${rupiah(harga)}.`,
    '',
    'Checkout sekarang: [tautan keranjang]',
    '',
    '[nama toko]',
  ].join('\n');
  const teks = [
    `📧 *Template Email Follow-up Keranjang — ${produk}*`,
    `Kupon: ${KUPON_FOLLOWUP} (${POTONGAN_FOLLOWUP_PERSEN}% = ${rupiah(potongan)})`, '',
    '— VARIAN 1: REMINDER SOPAN —', reminder, '',
    '— VARIAN 2: INSENTIF KUPON —', insentif, '',
    '— VARIAN 3: LAST CHANCE —', lastChance, '',
    '_Jadwal kirim: varian 1 di H+1, varian 2 di H+2, varian 3 di H+4; berhenti bila pembeli sudah menyelesaikan pesanan._',
  ].join('\n');
  return { produk, harga, namaPembeli: nama, kupon: KUPON_FOLLOWUP, potongan, hargaKupon, reminder, insentif, lastChance, teks };
}

// --- #525 generator skrip live selling ---

const PLATFORM_LABEL = /** @type {Record<string, string>} */ ({
  whatsapp: 'WhatsApp Status/Grup',
  instagram: 'Instagram Live',
  tiktok: 'TikTok Live',
  facebook: 'Facebook Live',
});

/** Skrip live selling 15 menit terstruktur (opening, hook, demo, harga, urgensi, closing) dengan kalimat contoh. */
/** @param {{ produk?: unknown, harga?: unknown, stok?: unknown, platform?: unknown }} [p] stok opsional (dipakai untuk urgensi); platform default 'instagram'
 * @returns {{ produk: string, harga: number, stok: number|null, platform: string, platformLabel: string, segmen: Array<{ fase: string, menit: string, naskah: string[] }>, teks: string }} */
export function livesellingSkrip(p = {}) {
  const masukan = p ?? {};
  const produk = cekTeks(masukan.produk, 'Nama produk', 2, 80);
  const harga = cekRentang(masukan.harga, 'Harga produk', 1_000, 1e9);
  const stok = masukan.stok == null ? null : cekRentang(masukan.stok, 'Stok', 1, 100_000, { bulat: true });
  const platform = cekPilihan(masukan.platform ?? 'instagram', 'Platform', LIVESELLING_PLATFORM);
  const label = PLATFORM_LABEL[platform];
  const segmen = [
    { fase: 'Opening', menit: '0-2', naskah: [
      `Salam pembuka dan perkenalan singkat: “Hai semua! Live di ${label} lagi, aku admin ${produk}.”`,
      'Sebut rencana live: kapan demo, kapan bagian harga, dan kapan penutupan — supaya penonton bertahan.',
      'Ingatkan etika: pertanyaan lewat komen; alamat/no. rekening cukup lewat chat admin.',
    ] },
    { fase: 'Hook', menit: '2-4', naskah: [
      `Sebut satu masalah nyata yang diselesaikan ${produk} — misal: “capek pesan seragam harus datang ke konveksi? Ini solusinya.”`,
      stok ? `Tunjukkan stok fisik di depan kamera: “Stok siap kirim hari ini tinggal ${angka(stok)} pcs.”` : 'Sebut keterbatasan batch: produksi/warna tertentu hanya tersedia minggu ini.',
      'Ajak interaksi: “Komen ✋ kalau mau kuteruskan ke demo” — komentar menaikkan jangkauan live.',
    ] },
    { fase: 'Demo', menit: '4-9', naskah: [
      `Pakai ${produk} langsung: detail bahan, ukuran, tekstur, dan cara perawatan — tunjukkan dari dekat.`,
      'Tunjukkan bukti kualitas: jahitan, kemasan, atau hasil sebelum-sesudah (tanpa menjatuhkan merek lain).',
      'Jawab 2-3 pertanyaan komen di sela demo; ulangi info penting untuk penonton yang baru masuk.',
    ] },
    { fase: 'Harga', menit: '9-11', naskah: [
      `Sebut harga dengan jelas: “${rupiah(harga)} — khusus live ini, sudah termasuk kemasan aman.”`,
      'Sebut cara bayar (transfer/QRIS/COD area tertentu) dan format order: komen “mau” lalu chat admin.',
      'Sebut bonus bila ada (gratis ongkir, kartu ucapan, atau potongan beli 2).',
    ] },
    { fase: 'Urgensi', menit: '11-13', naskah: [
      stok ? `Update stok tiap 2-3 menit: “Tersisa ${angka(stok)} pcs — yang belum konfirmasi, buruan.”` : 'Ingatkan batch terbatas: setelah live, harga dan stok kembali normal.',
      'Bacakan pesanan yang sudah masuk (nama saja) sebagai bukti sosial.',
      'Tegaskan batas: harga live hangus begitu live ditutup, bukan janji abstrak.',
    ] },
    { fase: 'Closing', menit: '13-15', naskah: [
      `Ulangi ringkasan: ${produk}, ${rupiah(harga)}, cara bayar, dan estimasi kirim (H+1 s/d H+2 setelah pembayaran).`,
      'Tutup dengan ajakan tegas: “Order dikunci 10 menit setelah live berakhir — chat admin sekarang.”',
      'Ajak follow dan ingatkan jadwal live berikutnya, lalu ucapkan terima kasih kepada pembeli.',
    ] },
  ];
  const teks = [
    `🎥 *Skrip Live Selling — ${produk}*`,
    `Platform: ${label} — durasi 15 menit`, '',
    ...segmen.flatMap((s) => [
      `◉ [${s.menit} menit] *${s.fase}*`,
      ...s.naskah.map((n) => `   • ${n}`),
      '',
    ]),
    '_Latihan 1x penuh sebelum live; siapkan checklist meja (produk, spion, kertas harga, lampu)._',
  ].join('\n');
  return { produk, harga, stok, platform, platformLabel: label, segmen, teks };
}

// --- #526 pencatat lead & prospek penjualan (persisten per chatId, lead.json) ---

const leadStore = new JsonStore({ file: LEAD_DB });
const leadDb = leadStore.load();
const simpanLead = () => leadStore.write(leadDb);

/**
 * @typedef {Object} LeadToko
 * @property {number} id id unik per chatId (mulai 1)
 * @property {string} nama nama prospek
 * @property {string} produk produk/proyek yang ditawarkan ('' bila kosong)
 * @property {number} nilai estimasi nilai deal (rupiah)
 * @property {string} tahap salah satu LEAD_TAHAP
 * @property {string} dibuat tanggal buat 'YYYY-MM-DD' WIB
 * @property {number} ts epoch ms saat dibuat
 * @property {string} [ubah] tanggal terakhir tahap diubah 'YYYY-MM-DD' WIB
 */

/** Ambil daftar lead chatId (dibuat bila belum ada). @param {unknown} chatId @returns {LeadToko[]} */
function leadRuang(chatId) {
  const id = cekChatId(chatId);
  if (!Array.isArray(leadDb[id])) leadDb[id] = [];
  return leadDb[id];
}

/** Tambah lead/prospek baru (maks 200 per chatId, id otomatis per chatId). */
/** @param {unknown} chatId @param {{ nama?: unknown, produk?: unknown, nilai?: unknown, tahap?: unknown }} [data] @param {{ now?: number }} [opts] @returns {LeadToko} */
export function leadTambah(chatId, data = {}, { now = Date.now() } = {}) {
  const daftar = leadRuang(chatId);
  const masukan = data ?? {};
  const nama = cekTeks(masukan.nama, 'Nama prospek', 2, 60);
  const produk = masukan.produk == null ? '' : cekTeks(masukan.produk, 'Nama produk/proyek', 1, 60);
  const nilai = cekRentang(masukan.nilai, 'Nilai deal', 0, 1e12);
  const tahap = cekPilihan(masukan.tahap ?? 'baru', 'Tahap', LEAD_TAHAP);
  if (daftar.length >= LEAD_MAX) {
    throw new Error(`Daftar lead penuh (maks ${LEAD_MAX}). Hapus lead lama/kalah dulu bila ingin menambah.`);
  }
  /** @type {LeadToko} */
  const lead = {
    id: daftar.reduce((m, l) => Math.max(m, Number(l.id)), 0) + 1,
    nama,
    produk,
    nilai,
    tahap,
    dibuat: wibTanggal(now),
    ts: Number(now),
  };
  daftar.push(lead);
  simpanLead();
  return salin(lead);
}

/** Ubah tahap satu lead (mis. dari 'negosiasi' ke 'menang'). @param {unknown} chatId @param {unknown} id @param {unknown} tahapBaru @returns {LeadToko} */
export function leadUpdate(chatId, id, tahapBaru) {
  const daftar = leadRuang(chatId);
  const tahap = cekPilihan(tahapBaru, 'Tahap baru', LEAD_TAHAP);
  const target = daftar.find((l) => Number(l.id) === Number(id));
  if (!target) throw new Error(`Lead id ${String(id ?? '?')} tidak ditemukan. Cek daftar dulu dengan .lead daftar.`);
  target.tahap = tahap;
  target.ubah = wibTanggal();
  simpanLead();
  return salin(target);
}

/** Daftar lead chatId, terbaru dulu; opsional filter satu tahap. @param {unknown} chatId @param {unknown} [tahap] @returns {LeadToko[]} */
export function leadList(chatId, tahap) {
  let daftar = salin(leadRuang(chatId)).reverse();
  if (tahap != null) {
    const t = cekPilihan(tahap, 'Tahap', LEAD_TAHAP);
    daftar = daftar.filter((l) => l.tahap === t);
  }
  return daftar;
}

/** Rekap pipeline: jumlah & nilai per tahap + tingkat konversi lead tertutup. @param {unknown} chatId @returns {{ total: number, totalNilai: number, pipeline: Array<{ tahap: string, jumlah: number, nilai: number }>, tertutup: number, konversi: number|null, teks: string }} */
export function leadRekap(chatId) {
  const daftar = leadRuang(chatId);
  if (daftar.length === 0) throw new Error('Belum ada lead. Tambah dulu dengan .lead <nama> <nilai>.');
  const pipeline = LEAD_TAHAP.map((t) => {
    const isi = daftar.filter((l) => l.tahap === t);
    return { tahap: t, jumlah: isi.length, nilai: isi.reduce((s, l) => s + Number(l.nilai), 0) };
  });
  const menang = pipeline.find((p) => p.tahap === 'menang') ?? { jumlah: 0, nilai: 0, tahap: 'menang' };
  const kalah = pipeline.find((p) => p.tahap === 'kalah') ?? { jumlah: 0, nilai: 0, tahap: 'kalah' };
  const tertutup = menang.jumlah + kalah.jumlah;
  const konversi = tertutup > 0 ? Math.round((menang.jumlah / tertutup) * 1000) / 10 : null;
  const total = daftar.length;
  const totalNilai = daftar.reduce((s, l) => s + Number(l.nilai), 0);
  const teks = [
    '📊 *Pipeline Lead & Prospek*', '',
    ...pipeline.map((p) => `◉ ${p.tahap} : ${angka(p.jumlah)} lead — ${rupiah(p.nilai)}`),
    `◉ Total pipeline : ${angka(total)} lead — ${rupiah(totalNilai)}`,
    `◉ Lead tertutup : ${angka(tertutup)} (menang ${angka(menang.jumlah)}, kalah ${angka(kalah.jumlah)})${konversi === null ? '' : ` — tingkat menang ${angka(konversi)}%`}`, '',
    '_Lead menang jadi bahan testimoni; catat alasan lead kalah supaya penawaran berikutnya lebih tepat._',
  ].join('\n');
  return { total, totalNilai, pipeline, tertutup, konversi, teks };
}

/** Hapus satu lead berdasar id. @param {unknown} chatId @param {unknown} id @returns {{ dihapus: LeadToko, sisa: number }} */
export function leadHapus(chatId, id) {
  const daftar = leadRuang(chatId);
  const target = daftar.find((l) => Number(l.id) === Number(id));
  if (!target) throw new Error(`Lead id ${String(id ?? '?')} tidak ditemukan.`);
  const sisa = daftar.filter((l) => l !== target);
  leadDb[cekChatId(chatId)] = sisa;
  simpanLead();
  return { dihapus: salin(target), sisa: sisa.length };
}

// --- #527 forecast penjualan moving average (persisten per chatId, penjualan.json) ---

const penjualanStore = new JsonStore({ file: PENJUALAN_DB });
const penjualanDb = penjualanStore.load();
const simpanPenjualan = () => penjualanStore.write(penjualanDb);

/**
 * @typedef {Object} PenjualanBulan
 * @property {string} bulan 'YYYY-MM'
 * @property {number} total total penjualan bulan itu (rupiah)
 * @property {number} ts epoch ms saat terakhir dicatat
 */

/** Ambil data penjualan chatId (dibuat bila belum ada). @param {unknown} chatId @returns {PenjualanBulan[]} */
function penjualanRuang(chatId) {
  const id = cekChatId(chatId);
  if (!Array.isArray(penjualanDb[id])) penjualanDb[id] = [];
  return penjualanDb[id];
}

/** Validasi bulan 'YYYY-MM' (01-12, tahun wajar). @param {unknown} nilai @returns {string} */
function bulanValid(nilai) {
  const s = String(nilai ?? '').trim();
  const m = /^(\d{4})-(\d{2})$/.exec(s);
  if (!m) throw new Error('Bulan harus format YYYY-MM, contoh 2026-05.');
  const bulan = Number(m[2]);
  const tahun = Number(m[1]);
  if (bulan < 1 || bulan > 12 || tahun < 2000 || tahun > 2100) throw new Error('Bulan tidak valid: gunakan bulan 01-12 dan tahun wajar.');
  return s;
}

/** Geser bulan 'YYYY-MM' sebanyak n (bisa negatif). @param {string} iso @param {number} n @returns {string} */
function geserBulan(iso, n) {
  const [t, b] = iso.split('-').map(Number);
  const idx = t * 12 + (b - 1) + n;
  return `${Math.floor(idx / 12)}-${String((idx % 12) + 1).padStart(2, '0')}`;
}

/** Catat total penjualan satu bulan (upsert; sama bulan menimpa; maks 36 bulan per chatId). */
/** @param {unknown} chatId @param {unknown} bulan 'YYYY-MM' @param {unknown} total rupiah @param {{ now?: number }} [opts] @returns {PenjualanBulan} */
export function penjualanCatat(chatId, bulan, total, { now = Date.now() } = {}) {
  const daftar = penjualanRuang(chatId);
  const b = bulanValid(bulan);
  const n = cekRentang(total, 'Total penjualan', 0, 1e12);
  const ada = daftar.find((e) => e.bulan === b);
  if (ada) {
    ada.total = n;
    ada.ts = Number(now);
    simpanPenjualan();
    return salin(ada);
  }
  if (daftar.length >= PENJUALAN_MAKS) {
    throw new Error(`Data penjualan penuh (maks ${PENJUALAN_MAKS} bulan). Hapus data lama bila ingin menambah.`);
  }
  /** @type {PenjualanBulan} */
  const entri = { bulan: b, total: n, ts: Number(now) };
  daftar.push(entri);
  daftar.sort((x, y) => (x.bulan < y.bulan ? -1 : x.bulan > y.bulan ? 1 : 0));
  simpanPenjualan();
  return salin(entri);
}

/** Daftar data penjualan chatId terurut naik per bulan. @param {unknown} chatId @returns {PenjualanBulan[]} */
export function penjualanList(chatId) {
  return salin(penjualanRuang(chatId));
}

/** Forecast moving average sederhana: rata-rata jendela bulan terakhir + tren + proyeksi 1-2 bulan berikut. */
/** @param {unknown} chatId @param {{ jendela?: unknown }} [opts] jendela = jumlah bulan moving average 2-12 (default 3)
 * @returns {{ jendela: number, jumlahData: number, bulanTerakhir: string, ma: number, maPrev: number|null, delta: number, tren: 'naik'|'turun'|'datar', proyeksi: Array<{ bulan: string, nilai: number }>, teks: string }} */
export function penjualanForecast(chatId, opts = {}) {
  const daftar = penjualanRuang(chatId);
  if (daftar.length === 0) throw new Error('Belum ada data penjualan. Catat dulu dengan .forecast <bulan> <total>.');
  const opsi = opts ?? {};
  const jendela = cekRentang(opsi.jendela ?? 3, 'Jendela moving average', 2, 12, { bulat: true });
  if (daftar.length < jendela) {
    throw new Error(`Butuh minimal ${jendela} bulan data (baru ada ${daftar.length}). Catat lagi atau kecilkan jendela.`);
  }
  const terpilih = daftar.slice(-jendela).map((e) => Number(e.total));
  const ma = Math.round(terpilih.reduce((s, v) => s + v, 0) / jendela);
  const sebelumnya = daftar.slice(-jendela * 2, -jendela).map((e) => Number(e.total));
  /** @type {number|null} */
  let maPrev = null;
  let delta = 0;
  /** @type {'naik'|'turun'|'datar'} */
  let tren = 'datar';
  if (sebelumnya.length === jendela) {
    maPrev = Math.round(sebelumnya.reduce((s, v) => s + v, 0) / jendela);
    delta = ma - maPrev;
    const batas = Math.max(1, Math.round(maPrev * 0.01));
    tren = delta > batas ? 'naik' : delta < -batas ? 'turun' : 'datar';
  } else if (jendela >= 2) {
    // Data belum cukup untuk dua jendela penuh: tren dari bulan pertama vs terakhir jendela.
    const awal = terpilih[0];
    const akhir = terpilih[terpilih.length - 1];
    delta = akhir - awal;
    const batas = Math.max(1, Math.round(awal * 0.01));
    tren = delta > batas ? 'naik' : delta < -batas ? 'turun' : 'datar';
  }
  const bulanTerakhir = daftar[daftar.length - 1].bulan;
  const proyeksi1 = ma;
  // Bulan kedua: rolling MA — masukkan proyeksi pertama ke dalam jendela.
  const roll = terpilih.slice(-(jendela - 1)).concat([proyeksi1]);
  const proyeksi2 = Math.round(roll.reduce((s, v) => s + v, 0) / jendela);
  const proyeksi = [
    { bulan: geserBulan(bulanTerakhir, 1), nilai: proyeksi1 },
    { bulan: geserBulan(bulanTerakhir, 2), nilai: proyeksi2 },
  ];
  const trenLine = maPrev === null
    ? `◉ Tren : *${tren}* (data belum cukup untuk dua jendela — dihitung dari bulan pertama vs terakhir jendela)`
    : `◉ Tren : *${tren}* (MA sebelumnya ${rupiah(maPrev)} → selisih ${rupiah(delta)})`;
  const teks = [
    '📈 *Forecast Penjualan — Moving Average*', '',
    `◉ Data : ${angka(daftar.length)} bulan (${daftar[0].bulan} s/d ${bulanTerakhir})`,
    `◉ Moving average (jendela ${jendela} bulan) : *${rupiah(ma)}*`,
    trenLine,
    `◉ Proyeksi ${proyeksi[0].bulan} : ±${rupiah(proyeksi[0].nilai)}`,
    `◉ Proyeksi ${proyeksi[1].bulan} : ±${rupiah(proyeksi[1].nilai)}`, '',
    '_Moving average cocok untuk penjualan yang stabil; musim liburan/flash sale bisa membuat proyeksi meleset — bandingkan dengan data tahun lalu._',
  ].join('\n');
  return {
    jendela,
    jumlahData: daftar.length,
    bulanTerakhir,
    ma,
    maPrev,
    delta,
    tren: /** @type {'naik'|'turun'|'datar'} */ (tren),
    proyeksi,
    teks,
  };
}

// --- #528 checklist kepatuhan toko online (Indonesia) ---

/** Checklist kepatuhan toko online di Indonesia: legalitas, izin produk, label, pajak UMKM, hak konsumen. */
/** @returns {{ item: Array<{ nomor: number, judul: string, rincian: string }>, total: number, disclaimer: string, teks: string }} */
export function patuhChecklist() {
  const item = [
    { nomor: 1, judul: 'Legalisasi usaha (NIB via OSS)', rincian: 'Urus Nomor Induk Berusaha gratis di OSS (oss.go.id). NIB jadi dasar izin lain, syarat kemitraan marketplace, dan pembukaan rekening usaha.' },
    { nomor: 2, judul: 'Izin khusus bila produknya diatur', rincian: 'Beberapa produk wajib izin edar: pangan olahan (PIRT/BPOM MD), kosmetika (notifikasi BPOM), obat & suplemen (BPOM). Cek juga wajib SNI untuk kategori seperti mainan anak, kabel, dan besi beton.' },
    { nomor: 3, judul: 'Sertifikat halal bila makanan/minuman', rincian: 'UU No. 33/2014 mewajibkan produk makanan & minuman berhalal. UMKM bisa daftar gratis lewat program SEHATI BPJPH dengan pendamping.' },
    { nomor: 4, judul: 'Label kemasan yang jujur & lengkap', rincian: 'Cantumkan nama produk, berat/isi bersih, komposisi, tanggal kedaluwarsa/kedaluwarsa produksi, nama & alamat produsen, dan logo izin edar sesuai kategorinya.' },
    { nomor: 5, judul: 'Pajak UMKM (PPh final)', rincian: 'Omzet bruto sampai Rp 500 juta/tahun dibebaskan PPh final (PP 55/2022, berlaku sejak TA 2023); di atas itu tarif PPh final 0,5% dari omzet. NIK sudah berlaku sebagai NPWP — pisahkan rekening usaha & gunakan QRIS supaya pembukuan rapi.' },
    { nomor: 6, judul: 'Kanal komplain konsumen', rincian: 'UU No. 8/1999 melindungi konsumen: sediakan kontak & alamat yang jelas, tanggapi komplain dalam waktu wajar, dan cantumkan mekanisme tukar/retur. Konsumen bisa membawa sengketa ke pengadilan konsumen bila tidak sepakat.' },
    { nomor: 7, judul: 'Perlindungan data pribadi', rincian: 'UU No. 27/2022 (PDP): kumpulkan data secukupnya, jangan jual data pembeli, dan siapkan mekanisme hapus data saat diminta — selaraskan dengan kebijakan privasi tokomu.' },
    { nomor: 8, judul: 'Promosi yang tidak menyesatkan', rincian: 'Harga, diskon, dan stok yang diumumkan harus benar (UU ITE & aturan iklan marketplace); harga “coret” yang tidak pernah dijual bisa dianggap promosi menyesatkan.' },
  ];
  const teks = [
    '✅ *Checklist Kepatuhan Toko Online (Indonesia)*', '',
    ...item.map((it) => `◉ ${it.nomor}. *${it.judul}*\n   ${it.rincian}`),
    '', DISCLAIMER_HUKUM,
  ].join('\n');
  return { item, total: item.length, disclaimer: DISCLAIMER_HUKUM, teks };
}

// --- #529 template FAQ toko online ---

/** 10 tanya-jawab siap pakai untuk toko online: stok, bayar, kirim, retur, garansi, COD, resi, grosir, custom, komplain. */
/** @param {{ namaToko?: unknown, jenisUsaha?: unknown }} [p]
 * @returns {{ namaToko: string, jenisUsaha: string, faq: Array<{ q: string, a: string }>, total: number, teks: string }} */
export function faqTemplate(p = {}) {
  const masukan = p ?? {};
  const nama = cekTeks(masukan.namaToko, 'Nama toko', 2, 40);
  const jenis = cekTeks(masukan.jenisUsaha ?? 'produk', 'Jenis usaha', 3, 40);
  const faq = [
    { q: 'Barangnya ready stok?', a: `Hampir semua item ${nama} ready. Stok realtime bisa ditanyakan ke admin; bila habis, bisa pre-order sesuai ETA yang diumumkan.` },
    { q: 'Metode pembayarannya apa saja?', a: 'Transfer bank (BCA/BRI/BNI/Mandiri), QRIS, dan e-wallet (DANA/OVO/GoPay). Kirim bukti bayar ke admin supaya pesanan segera diproses.' },
    { q: 'Kirim pakai kurir apa & berapa lama?', a: 'Reguler (JNE/J&T/SiCepat/POS), instan (GoSend/Grab) untuk area tertentu, dan kargo untuk pesanan berat. JABODETABEK umumnya 1-2 hari, kota besar lain 2-4 hari, timur Indonesia 4-7 hari.' },
    { q: 'Bisa retur atau tukar barang?', a: 'Bisa dalam 7 hari sejak paket diterima untuk barang rusak/salah kirim, wajib disertai video unboxing; barang harus lengkap dengan kemasan asli.' },
    { q: 'Ada garansi?', a: 'Garansi 7 hari untuk cacat produksi (bukan karena pemakaian salah). Klaim cukup kirim photo/video kerusakan + nomor pesanan ke admin.' },
    { q: 'Bisa COD?', a: 'COD tersedia untuk area tertentu dengan biaya tambahan; untuk area lain transfer/QRIS lebih cepat diproses. Tanya admin untuk cek area COD.' },
    { q: 'Resi kok belum update?', a: `Resi dibagikan maksimal H+1 sejak paket diserahkan ke kurir. Update lacak kadang tertinggal di sistem kurir — tunggu 1×24 jam; bila masih diam, chat admin ${nama} kami bantu cek.` },
    { q: 'Beli banyak ada harga grosir?', a: 'Ada. Pembelian minimal 12 pcs per item berlaku harga reseller — chat admin dengan menyebut item & jumlah untuk daftar harga grosir.' },
    { q: 'Bisa custom desain/ukuran?', a: `Bisa untuk sebagian ${jenis}. Custom diawali DP 50%, waktu produksi 3-7 hari kerja (lebih untuk pesanan besar), dan desain disetujui dulu sebelum produksi.` },
    { q: 'Bagaimana kalau mau komplain?', a: `Komplain langsung ke admin ${nama} via WhatsApp — dibalas maksimal 1×24 jam di hari kerja. Bila belum sepakat, keluhan bisa dilanjutkan sesuai ketentuan perlindungan konsumen.` },
  ];
  const teks = [
    `❓ *FAQ ${nama}*`,
    `Kategori: ${jenis}`, '',
    ...faq.map((f, i) => `◉ ${i + 1}. *Q: ${f.q}*\n   A: ${f.a}`),
    '', '_Salin FAQ ini ke profil toko/pinned chat; sesuaikan jam, hari, dan angka ongkir dengan operasionalmu._',
  ].join('\n');
  return { namaToko: nama, jenisUsaha: jenis, faq, total: faq.length, teks };
}

// --- #530 generator kode afiliasi & tautan tracking ---

/** Kode afiliasi dari nama: huruf besar tanpa karakter ambigu (O, 0, I, 1); nama sama selalu menghasilkan kode sama. */
/** @param {{ nama?: unknown, panjang?: unknown }} [p] panjang kode 4-12 (default 6)
 * @returns {{ nama: string, kode: string, panjang: number, teks: string }} */
export function afiliasiBuat(p = {}) {
  const masukan = p ?? {};
  const nama = cekTeks(masukan.nama, 'Nama afiliasi', 2, 40);
  const panjang = cekRentang(masukan.panjang ?? 6, 'Panjang kode', 4, 12, { bulat: true });
  // Ganti karakter ambigu supaya kode aman dibacakan lewat telepon/chat.
  const dasar = nama.toUpperCase().replace(/[^A-Z0-9]+/g, '').replace(/[O0]/g, 'U').replace(/[I1]/g, 'J');
  const prefix = dasar.slice(0, Math.max(0, panjang - 2));
  const kode = (prefix + kodeAliran(dasar, panjang)).slice(0, panjang);
  const teks = [
    '🔗 *Generator Kode Afiliasi*', '',
    `◉ Nama : ${nama}`,
    `◉ Kode : *${kode}* (${panjang} karakter)`,
    `◉ Format : ${afiliasiValid(kode) ? 'valid ✅' : 'tidak valid ❌'} — huruf besar/angka tanpa O, 0, I, 1`, '',
    '_Nama sama selalu menghasilkan kode sama (deterministik) — ganti nama atau panjang bila butuh kode lain._',
  ].join('\n');
  return { nama, kode, panjang, teks };
}

/** Aliran karakter deterministik dari nama (LCG sederhana) — bukan kriptografi, cukup untuk kode afiliasi. @param {string} dasar @param {number} jumlah @returns {string} */
function kodeAliran(dasar, jumlah) {
  let h = 5381;
  for (const c of dasar) h = (((h << 5) + h) ^ (c.codePointAt(0) ?? 0)) >>> 0;
  let r = 0;
  let out = '';
  while (out.length < jumlah) {
    h = ((h * 31) + 12345 + (r += 7919)) >>> 0;
    out += ALFABET_AFIILIASI[h % ALFABET_AFIILIASI.length];
  }
  return out;
}

/** Tautan afiliasi dengan parameter tracking ref + utm (utm_source=afiliasi, utm_medium=whatsapp, utm_campaign dari nama produk). */
/** @param {{ baseUrl?: unknown, kode?: unknown, produk?: unknown }} [p]
 * @returns {{ url: string, baseUrl: string, kode: string, kampanye: string, teks: string }} */
export function afiliasiLink(p = {}) {
  const masukan = p ?? {};
  const baseUrl = cekTeks(masukan.baseUrl, 'Base URL', 8, 300);
  if (!/^https?:\/\/.+/i.test(baseUrl)) throw new Error('Base URL harus dimulai http:// atau https://, contoh https://tokokamu.com.');
  const kode = String(masukan.kode ?? '').trim();
  if (!afiliasiValid(kode)) throw new Error('Kode afiliasi tidak valid: 4-12 karakter huruf besar/angka tanpa O, 0, I, 1.');
  const produk = masukan.produk == null ? null : cekTeks(masukan.produk, 'Nama produk', 2, 80);
  const kampanye = slug(produk ?? 'umum');
  const dasar = baseUrl.replace(/\/+$/, '');
  const sambung = dasar.includes('?') ? '&' : '?';
  const url = `${dasar}${sambung}ref=${encodeURIComponent(kode)}&utm_source=afiliasi&utm_medium=whatsapp&utm_campaign=${encodeURIComponent(kampanye)}`;
  const teks = [
    '🔗 *Tautan Afiliasi*', '',
    `◉ Kode : ${kode}`,
    `◉ Tautan : ${url}`,
    `◉ Parameter : ref=${kode}, utm_source=afiliasi, utm_medium=whatsapp, utm_campaign=${kampanye}`, '',
    '_Bagikan tautan ini ke mitra; komisi dihitung dari pesanan yang membawa parameter ref tersebut._',
  ].join('\n');
  return { url, baseUrl: dasar, kode, kampanye, teks };
}

/** Cek format kode afiliasi: 4-12 karakter huruf besar/angka tanpa O, 0, I, 1. @param {unknown} kode @returns {boolean} */
export function afiliasiValid(kode) {
  return /^[A-HJ-NP-Z2-9]{4,12}$/.test(String(kode ?? '').trim());
}
