// Generator surat teks WhatsApp lokal (tanpa jaringan): lamaran kerja,
// undangan acara, dan penawaran harga. Dua gaya: formal / singkat.
// Dipakai command .suratl, .suratu, .penawaran.

export const SURAT_ADV_MAX_TULIS = 60;
export const PENAWARAN_MAX_ITEM = 30;
export const PPN_PORSEN = 11;

const BULAN = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
];

const HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];

function bersih(v) {
  return String(v ?? '').replace(/\s+/g, ' ').trim();
}

function wajib(nilai, label) {
  const s = bersih(nilai);
  if (!s) throw new Error(`${label} wajib diisi.`);
  if (s.length > SURAT_ADV_MAX_TULIS) throw new Error(`${label} maksimal ${SURAT_ADV_MAX_TULIS} karakter.`);
  return s;
}

function tanggalCantik(nilai) {
  const s = bersih(nilai);
  if (!s) return '';
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) {
    const [y, mo, tgl] = s.split('-').map(Number);
    const d = new Date(Date.UTC(y, mo - 1, tgl));
    if (!Number.isNaN(d.getTime())) {
      return `${HARI[d.getUTCDay()]}, ${tgl} ${BULAN[mo - 1]} ${y}`;
    }
  }
  return s;
}

function pilihGaya(gaya) {
  const g = bersih(gaya).toLowerCase();
  if (g === 'singkat') return 'singkat';
  return 'formal';
}

/** Gabung baris, buang baris kosong kembar & trim ujung. */
function gabung(baris) {
  return baris
    .filter((b, i) => b !== '' || (baris[i - 1] ?? 'x') !== '')
    .join('\n')
    .trim();
}

/**
 * Surat lamaran kerja.
 * @param {{ nama: string, posisi: string, perusahaan: string, pengalaman?: string, telepon?: string, tanggal?: string, gaya?: string }} data
 * @returns {{ gaya: string, teks: string }}
 */
export function suratLamaran(data) {
  const d = data ?? {};
  const nama = wajib(d.nama, 'Nama');
  const posisi = wajib(d.posisi, 'Posisi');
  const perusahaan = wajib(d.perusahaan, 'Perusahaan');
  const pengalaman = bersih(d.pengalaman);
  const telepon = bersih(d.telepon);
  const tanggal = tanggalCantik(d.tanggal);
  const gaya = pilihGaya(d.gaya);

  const isi = {
    formal: [
      `*SURAT LAMARAN KERJA*`,
      ``,
      `Kepada Yth.`,
      `Bapak/Ibu HRD *${perusahaan}*`,
      `di Tempat`,
      ``,
      `Dengan hormat,`,
      ``,
      `Saya yang bertanda tangan di bawah ini:`,
      ``,
      `Nama    : ${nama}`,
      `Posisi  : Melamar posisi *${posisi}*`,
      pengalaman ? `Pengalaman: ${pengalaman}` : '',
      telepon ? `Kontak  : ${telepon}` : '',
      ``,
      `Bersama surat ini, saya bermaksud mengajukan lamaran untuk posisi *${posisi}* di ${perusahaan}. Saya siap mengikuti seluruh proses seleksi dan memberikan kontribusi terbaik bagi perusahaan.`,
      ``,
      `Demikian surat lamaran ini saya buat dengan sebenarnya. Atas perhatian Bapak/Ibu, saya ucapkan terima kasih.`,
      ``,
      `Hormat saya,`,
      ``,
      `*${nama}*`,
    ],
    singkat: [
      `*LAMARAN KERJA*`,
      ``,
      `Halo Bapak/Ibu HRD *${perusahaan}*,`,
      ``,
      `Saya *${nama}* ingin melamar posisi *${posisi}* di ${perusahaan}.`,
      pengalaman ? `Pengalaman: ${pengalaman}.` : '',
      telepon ? `Kontak: ${telepon}.` : '',
      ``,
      `Saya siap mengikuti proses seleksi berikutnya. Terima kasih atas waktu dan perhatiannya.`,
      ``,
      `Salam,`,
      `*${nama}*`,
    ],
  }[gaya];

  const baris = [...isi];
  if (tanggal) baris.push('', `Tanggal: ${tanggal}`);
  return { gaya, teks: gabung(baris) };
}

/**
 * Surat undangan acara.
 * @param {{ acara: string, tujuan?: string, hari?: string, tanggal: string, waktu: string, tempat: string, penyelenggara: string, gaya?: string }} data
 * @returns {{ gaya: string, teks: string }}
 */
export function suratUndangan(data) {
  const d = data ?? {};
  const acara = wajib(d.acara, 'Nama acara');
  const tanggal = wajib(d.tanggal, 'Tanggal');
  const waktu = wajib(d.waktu, 'Waktu');
  const tempat = wajib(d.tempat, 'Tempat');
  const penyelenggara = wajib(d.penyelenggara, 'Penyelenggara');
  const tujuan = bersih(d.tujuan) || bersih(d.hari);
  const gaya = pilihGaya(d.gaya);
  const tanggalCantikHasil = tanggalCantik(tanggal);

  const detail = tujuan ? `${tujuan}` : tanggalCantikHasil;

  const isi = {
    formal: [
      `*UNDANGAN ${acara.toUpperCase()}*`,
      ``,
      `Kepada Yth. Bapak/Ibu/Saudara/i,`,
      ``,
      `Dengan hormat, kami mengundang Bapak/Ibu/Saudara/i untuk hadir pada acara *${acara}* yang akan diselenggarakan pada:`,
      ``,
      `Hari/Tanggal : ${detail}`,
      `Waktu        : ${waktu}`,
      `Tempat       : ${tempat}`,
      ``,
      `Merupakan suatu kehormatan bagi kami apabila Bapak/Ibu/Saudara/i berkenan hadir tepat waktu.`,
      ``,
      `Hormat kami,`,
      `*${penyelenggara}*`,
    ],
    singkat: [
      `*UNDANGAN*`,
      ``,
      `Halo Bapak/Ibu/Saudara/i,`,
      ``,
      `Kami mengundang Anda ke acara *${acara}*.`,
      ``,
      `◉ Waktu : ${detail}, ${waktu}`,
      `◉ Tempat: ${tempat}`,
      ``,
      `Ditunggu kehadirannya ya. Terima kasih.`,
      ``,
      `Salam,`,
      `*${penyelenggara}*`,
    ],
  }[gaya];

  return { gaya, teks: isi.join('\n') };
}

/**
 * Hitung penawaran harga: subtotal, diskon, PPN 11%, total.
 * @param {{ items: Array<{ nama: string, qty: number, harga: number }>, diskon?: number, ppn?: boolean }} data
 */
export function hitungPenawaran(data) {
  const items = (data.items ?? []).map((it, i) => {
    const nama = bersih(it?.nama);
    if (!nama) throw new Error(`Nama item ke-${i + 1} wajib diisi.`);
    const qty = Math.round(Number(it?.qty));
    const harga = Math.round(Number(it?.harga));
    if (!Number.isFinite(qty) || qty <= 0 || qty > 100_000) {
      throw new Error(`Qty item ke-${i + 1} harus angka 1-100000.`);
    }
    if (!Number.isFinite(harga) || harga < 0 || harga > 1_000_000_000) {
      throw new Error(`Harga item ke-${i + 1} harus angka 0-1000000000.`);
    }
    return { nama: nama.slice(0, 60), qty, harga };
  });
  if (!items.length) throw new Error('Minimal 1 item penawaran.');
  if (items.length > PENAWARAN_MAX_ITEM) {
    throw new Error(`Maksimal ${PENAWARAN_MAX_ITEM} item penawaran.`);
  }

  const subtotal = items.reduce((s, it) => s + it.qty * it.harga, 0);
  const diskon = Math.max(0, Math.min(100, Number(data.diskon) || 0));
  const nilaiDiskon = Math.round((subtotal * diskon) / 100);
  const dasar = subtotal - nilaiDiskon;
  const pakaiPpn = Boolean(data.ppn);
  const ppn = pakaiPpn ? Math.round((dasar * PPN_PORSEN) / 100) : 0;
  return { items, subtotal, diskon, nilaiDiskon, ppn, total: dasar + ppn, pakaiPpn };
}

/**
 * Surat penawaran harga dengan tabel teks.
 * @param {{ toko: string, tujuan: string, items: Array<{ nama: string, qty: number, harga: number }>, diskon?: number, ppn?: boolean, catatan?: string }} data
 * @returns {{ items: Array<{ nama: string, qty: number, harga: number }>, subtotal: number, total: number, teks: string }}
 */
export function penawaranHarga(data) {
  const d = data ?? {};
  const toko = wajib(d.toko, 'Nama toko');
  const tujuan = wajib(d.tujuan, 'Tujuan');
  const hit = hitungPenawaran(d);
  const rupiah = (n) => n.toLocaleString('id-ID');

  const lebar = Math.max(6, ...hit.items.map((it) => it.nama.length));
  const baris = [
    `*PENAWARAN HARGA*`,
    ``,
    `Kepada Yth. *${tujuan}*,`,
    ``,
    `Berikut kami sampaikan daftar penawaran harga dari *${toko}*:`,
    ``,
    '```\nNo  Item' + ' '.repeat(Math.max(0, lebar - 4)) + '  Qty    Harga          Jumlah',
  ];
  hit.items.forEach((it, i) => {
    const no = String(i + 1).padEnd(4);
    const nama = it.nama.padEnd(lebar);
    const qty = String(it.qty).padEnd(7);
    const harga = rupiah(it.harga).padEnd(15);
    const jumlah = rupiah(it.qty * it.harga);
    baris.push(`${no}${nama}  ${qty}${harga}${jumlah}`);
  });
  baris.push(
    '```',
    ``,
    `◉ Subtotal : Rp ${rupiah(hit.subtotal)}`,
    hit.diskon > 0 ? `◉ Diskon ${hit.diskon}% : -Rp ${rupiah(hit.nilaiDiskon)}` : '',
    hit.pakaiPpn ? `◉ PPN ${PPN_PORSEN}% : Rp ${rupiah(hit.ppn)}` : '',
    `*◉ TOTAL : Rp ${rupiah(hit.total)}*`,
  );
  const catatan = bersih(d.catatan);
  if (catatan) baris.push('', `Catatan: ${catatan}`);
  baris.push('', `Harga berlaku selama 30 hari. Terima kasih atas kepercayaan Anda.`, '', `Salam,`, `*${toko}*`);

  return {
    items: hit.items,
    subtotal: hit.subtotal,
    total: hit.total,
    teks: gabung(baris),
  };
}
