// Kalkulator & checklist travel-properti lokal (tanpa jaringan, tanpa DB):
// servis kendaraan, inspeksi kendaraan bekas, pindahan rumah, keamanan rumah,
// bahan bangunan, itinerary, packing, budget liburan, dan bea cukai. Semua
// fungsi murni; angka adalah estimasi edukasi generik — ketentuan resmi
// (mis. bea cukai) selalu rujuk sumber resmi.

const DAY_MS = 86_400_000;

/** Kurs ilustratif untuk konversi estimasi pajak USD, bukan kurs resmi. */
const KURS_EDUKASI = 16_000;

const NAMA_BULAN = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli',
  'Agustus', 'September', 'Oktober', 'November', 'Desember',
];

const rp = (n, desimal = 0) =>
  Number(n).toLocaleString('id-ID', { minimumFractionDigits: desimal, maximumFractionDigits: desimal });

const angka = (n, maksDesimal = 2) =>
  Number(n).toLocaleString('id-ID', { maximumFractionDigits: maksDesimal });

/** @param {number|null|undefined} nilai @param {string} nama @param {number} min @param {number} max @param {{ bulat?: boolean }} [opsi] @returns {number} */
function cekRentang(nilai, nama, min, max, { bulat = false } = {}) {
  let n = Number(nilai);
  if (!Number.isFinite(n) || n < min || n > max) {
    throw new Error(`${nama} harus angka ${angka(min)}-${angka(max)}.`);
  }
  if (bulat) n = Math.round(n);
  return n;
}

/** @param {string|null|undefined} iso tanggal 'YYYY-MM-DD' @param {string} nama @returns {Date} */
function parseTanggal(iso, nama) {
  const s = String(iso ?? '').trim();
  const cocok = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  if (!cocok) throw new Error(`${nama} harus format YYYY-MM-DD, contoh 2024-05-10.`);
  const tahun = Number(cocok[1]);
  const bulan = Number(cocok[2]);
  const hari = Number(cocok[3]);
  if (tahun < 1900 || tahun > 2100) throw new Error(`${nama} harus tahun 1900-2100.`);
  const d = new Date(Date.UTC(tahun, bulan - 1, hari));
  if (d.getUTCFullYear() !== tahun || d.getUTCMonth() + 1 !== bulan || d.getUTCDate() !== hari) {
    throw new Error(`${nama} tidak valid: ${s} bukan tanggal nyata.`);
  }
  return d;
}

const keIso = (/** @type {Date} */ d) => d.toISOString().slice(0, 10);

function tanggalId(iso) {
  const [t, b, h] = String(iso).split('-').map(Number);
  return `${h} ${NAMA_BULAN[b - 1]} ${t}`;
}

/** @param {string|null|undefined} nilai @param {string} nama @param {string[]} pilihan @returns {string} */
function cekPilihan(nilai, nama, pilihan) {
  const kunci = String(nilai ?? '').trim().toLowerCase();
  if (!pilihan.includes(kunci)) {
    throw new Error(`${nama} harus salah satu dari: ${pilihan.join(', ')}.`);
  }
  return kunci;
}

/** #261 Bank interval & item servis berkala per jenis kendaraan (umum bengkel). */
const SERVIS_BANK = {
  motor: {
    label: 'Motor', intervalKm: 2_500, rentang: '2.000-3.000 km', batasSegeraKm: 500,
    items: [
      { item: 'Oli mesin', intervalKm: 2_500 }, { item: 'Oli gardan / pelumas rantai', intervalKm: 5_000 }, { item: 'Kampas rem (cek)', intervalKm: 5_000 },
      { item: 'Filter udara', intervalKm: 8_000 }, { item: 'Busi', intervalKm: 8_000 }, { item: 'V-belt (matic)', intervalKm: 24_000 },
    ],
  },
  mobil: {
    label: 'Mobil', intervalKm: 7_500, rentang: '5.000-10.000 km', batasSegeraKm: 1_000,
    items: [
      { item: 'Oli mesin', intervalKm: 7_500 }, { item: 'Filter oli', intervalKm: 10_000 }, { item: 'Kampas rem & fluida rem (cek)', intervalKm: 10_000 },
      { item: 'Filter udara & AC', intervalKm: 20_000 }, { item: 'Busi', intervalKm: 40_000 }, { item: 'Coolant', intervalKm: 40_000 }, { item: 'Timing belt', intervalKm: 100_000 },
    ],
  },
};

/** Jadwal servis berkala: interval bank per jenis, item servis, status lewat/segera/aman. @param {{ kmSekarang?: number, kmServisTerakhir?: number, jenis?: string }} p @returns {{ jenis: string, label: string, intervalKm: number, rentang: string, kmServisTerakhir: number, kmSekarang: number, kmServisBerikut: number, kmLagi: number, status: 'aman'|'segera'|'lewat', items: Array<{ item: string, intervalKm: number }> }} */
export function servisJadwal({ kmSekarang, kmServisTerakhir, jenis } = {}) {
  const jenisKunci = cekPilihan(jenis, 'Jenis kendaraan', ['motor', 'mobil']);
  const bank = SERVIS_BANK[jenisKunci];
  const kini = cekRentang(kmSekarang, 'KM sekarang', 0, 500_000, { bulat: true });
  const terakhir = cekRentang(kmServisTerakhir, 'KM servis terakhir', 0, 500_000, { bulat: true });
  if (kini < terakhir) throw new Error('KM sekarang tidak boleh lebih kecil dari KM servis terakhir.');
  const kmServisBerikut = terakhir + bank.intervalKm;
  const kmLagi = kmServisBerikut - kini;
  /** @type {'aman'|'segera'|'lewat'} */
  const status = kmLagi < 0 ? 'lewat' : kmLagi <= bank.batasSegeraKm ? 'segera' : 'aman';
  return {
    jenis: jenisKunci, label: bank.label, intervalKm: bank.intervalKm, rentang: bank.rentang,
    kmServisTerakhir: terakhir, kmSekarang: kini, kmServisBerikut, kmLagi, status,
    items: bank.items.map((i) => ({ ...i })),
  };
}

/** #262 Bank harga servis umum bengkel biasa (bukan bengkel resmi ATPM). */
const BIAYA_SERVIS_BANK = {
  motor: {
    oli: { label: 'Ganti oli', total: 80_000, rincian: [{ nama: 'Oli mesin', jumlah: 60_000 }, { nama: 'Jasa bengkel', jumlah: 20_000 }] },
    tuneup: { label: 'Tune up', total: 150_000, rincian: [{ nama: 'Oli mesin', jumlah: 60_000 }, { nama: 'Busi + filter udara', jumlah: 50_000 }, { nama: 'Jasa tune up', jumlah: 40_000 }] },
    besar: { label: 'Servis besar', total: 400_000, rincian: [{ nama: 'Paket tune up', jumlah: 150_000 }, { nama: 'Kampas rem + rantai', jumlah: 150_000 }, { nama: 'Jasa perapihan & penyetelan', jumlah: 100_000 }] },
  },
  mobil: {
    oli: { label: 'Ganti oli', total: 400_000, rincian: [{ nama: 'Oli mesin (±4 liter)', jumlah: 300_000 }, { nama: 'Filter oli', jumlah: 60_000 }, { nama: 'Jasa ganti oli', jumlah: 40_000 }] },
    tuneup: { label: 'Tune up', total: 800_000, rincian: [{ nama: 'Oli + filter oli', jumlah: 400_000 }, { nama: 'Busi (4 pcs) + filter udara', jumlah: 250_000 }, { nama: 'Jasa tune up & penyetelan', jumlah: 150_000 }] },
    besar: { label: 'Servis besar', total: 2_000_000, rincian: [{ nama: 'Paket tune up', jumlah: 800_000 }, { nama: 'Kampas rem + fluida', jumlah: 500_000 }, { nama: 'Belt, coolant, dll', jumlah: 400_000 }, { nama: 'Jasa servis besar', jumlah: 300_000 }] },
  },
};

/** Frekuensi servis per tahun, asumsi pemakaian biasa. */
const FREKUENSI_TAHUN = {
  motor: { oli: 4, tuneup: 2, besar: 1 },
  mobil: { oli: 2, tuneup: 1, besar: 1 },
};

/** Estimasi biaya satu paket servis dari bank harga umum. @param {{ jenis?: string, paket?: string }} p @returns {{ jenis: string, paket: string, label: string, total: number, rincian: Array<{ nama: string, jumlah: number }> }} */
export function servisBiaya({ jenis, paket } = {}) {
  const jenisKunci = cekPilihan(jenis, 'Jenis kendaraan', ['motor', 'mobil']);
  const paketKunci = cekPilihan(paket, 'Paket servis', ['oli', 'tuneup', 'besar']);
  const data = BIAYA_SERVIS_BANK[jenisKunci][paketKunci];
  return {
    jenis: jenisKunci, paket: paketKunci, label: data.label, total: data.total,
    rincian: data.rincian.map((r) => ({ ...r })),
  };
}

/** Estimasi total biaya servis per tahun (frekuensi bank × harga paket). @param {string} jenis 'motor' | 'mobil' @param {number} tahun @returns {{ jenis: string, tahun: number, rincian: Array<{ paket: string, label: string, frekuensi: number, biayaPaket: number, subtotal: number }>, total: number, catatan: string }} */
export function servisTotal(jenis, tahun) {
  const jenisKunci = cekPilihan(jenis, 'Jenis kendaraan', ['motor', 'mobil']);
  const tahunAngka = cekRentang(tahun, 'Tahun', 2000, 2100, { bulat: true });
  const rincian = ['oli', 'tuneup', 'besar'].map((p) => {
    const data = BIAYA_SERVIS_BANK[jenisKunci][p];
    const frekuensi = FREKUENSI_TAHUN[jenisKunci][p];
    return { paket: p, label: data.label, frekuensi, biayaPaket: data.total, subtotal: frekuensi * data.total };
  });
  return {
    jenis: jenisKunci, tahun: tahunAngka, rincian,
    total: rincian.reduce((s, r) => s + r.subtotal, 0),
    catatan: 'Asumsi pemakaian biasa & harga bengkel umum; bengkel resmi biasanya lebih mahal.',
  };
}

/** #266 Titik cek inspeksi kendaraan bekas. */
const INSPEKSI_TITIK = [
  { titik: 'Mesin', cara: 'Nyalakan saat mesin dingin, dengarkan suara kasar/knocking, cek rembes oli.', tandaBahaya: 'Suara metal, asap biru/putih tebal, oli berwarna susu (tanda air masuk).' },
  { titik: 'Bodi & rangka', cara: 'Lihat celah panel & pantulan warna dari sudut, periksa rangka bawah.', tandaBahaya: 'Warna tidak rata, celah panel melar, bekas dempul, rangka bengkok.' },
  { titik: 'Dokumen (STNK/BPKB)', cara: 'Cocokkan nomor rangka & mesin fisik dengan STNK dan BPKB asli.', tandaBahaya: 'Nomor tidak cocok, dokumen cuma fotokopi, STNK mati bertahun-tahun.' },
  { titik: 'Kaki-kaki & suspensi', cara: 'Tekan bodi tiap sudut, coba jalan lewat polisi tidur.', tandaBahaya: 'Suara gekgek, bodi memantul berlebihan, ban aus tidak merata.' },
  { titik: 'Kilometer vs kondisi', cara: 'Bandingkan odometer dengan keausan pedal, stang, dan kursi.', tandaBahaya: 'Odometer rendah tapi pedal/kursi aus parah — indikasi km disetel ulang.' },
  { titik: 'Riwayat kecelakaan', cara: 'Cek simetri kap & bagasi, garis las, konsistensi cerita pemilik.', tandaBahaya: 'Kap/bagasi tidak simetris, las baru, cerita pemilik berubah-ubah.' },
  { titik: 'Ban', cara: 'Cek umur (kode DOT), kedalaman alur min 1,6 mm, keausan merata.', tandaBahaya: 'Alur licin, terkelupas, umur > 5 tahun, aus sebelah (geometri bermasalah).' },
  { titik: 'Kelistrikan', cara: 'Tes semua lampu, klakson, wiper, power window, dan panel indikator.', tandaBahaya: 'Lampu check engine/airbag menyala, sekring sering lepas, aki lemah.' },
  { titik: 'AC', cara: 'Nyalakan setting terdingin, rasakan kedinginan & dengarkan kompresor.', tandaBahaya: 'Tidak dingin, bau apak, suara berdecak (kurang freon/kompresor lemah).' },
  { titik: 'Interior', cara: 'Cek kursi, sabuk pengaman, karpet dasar, dan semua tombol.', tandaBahaya: 'Karpet bau/lembap (bekas banjir), sabuk kaku, banyak tombol mati.' },
  { titik: 'Undercarriage', cara: 'Minta mobil diangkat di bengkel, periksa lantai & tangki bahan bakar.', tandaBahaya: 'Karat menembus, las lantai, tangki bocor, rembesan transmisi.' },
  { titik: 'Test drive', cara: 'Jalankan minimal 15 menit: akselerasi, rem, pergantian gigi.', tandaBahaya: 'Rem bergetar/menarik ke sisi, gigi tersendat, setir kembar ke satu sisi.' },
  { titik: 'Cek bengkel tepercaya', cara: 'Bawa ke bengkel independen untuk cek menyeluruh sebelum deal.', tandaBahaya: 'Penjual menolak mobil dicek bengkel — tanda bahaya terbesar.' },
];

/** Checklist inspeksi kendaraan bekas (13 titik cek). @returns {Array<{ titik: string, cara: string, tandaBahaya: string }>} */
export function inspeksiBekas() {
  return INSPEKSI_TITIK.map((t) => ({ ...t }));
}

/** #264 Fase pindahan rumah, offset hari dari H. */
const FASE_PINDAH = [
  { fase: 'H-14', offset: -14, tugas: ['De-clutter: pisahkan barang untuk dibuang/didonasi/dijual', 'Buat daftar inventaris per ruangan', 'Cari & bandingkan harga jasa alat angkut'] },
  { fase: 'H-10', offset: -10, tugas: ['Siapkan kardus, lakban, bubble wrap, spidol', 'Kardus barang yang jarang dipakai (buku, dekorasi)', 'Kabari alamat baru untuk tagihan & langganan'] },
  { fase: 'H-7', offset: -7, tugas: ['Jadwalkan cabut-pasang listrik, air, internet', 'Booking alat angkut & bayar DP', 'Kardus pakaian musiman & peralatan dapur cadangan'] },
  { fase: 'H-3', offset: -3, tugas: ['Kardus mayoritas barang, labeli per ruangan tujuan', 'Siapkan kotak esensial: charger, obat, alat mandi', 'Siapkan uang tunai & isi bensin kendaraan'] },
  { fase: 'H-1', offset: -1, tugas: ['Amankan dokumen penting dalam map, bawa sendiri', 'Kosongkan kulkas & matikan gas', 'Foto kondisi rumah lama sebagai bukti'] },
  { fase: 'H', offset: 0, tugas: ['Awasi bongkar-muat, cocokkan daftar inventaris', 'Bawa dokumen, perhiasan & kotak esensial di kendaraan sendiri', 'Hitung jumlah kardus saat dimuat dan diturunkan'] },
  { fase: 'H+1', offset: 1, tugas: ['Bersih-bersih rumah lama & serahkan kunci', 'Cek listrik, air, internet rumah baru', 'Laporkan alamat baru ke bank, sekolah, dan instansi'] },
];

/** Bank jumlah kardus per jumlah kamar (index 0 = 1 kamar). */
const KARDUS_BANK = [
  { min: 8, max: 12 }, { min: 15, max: 25 }, { min: 25, max: 40 },
  { min: 40, max: 60 }, { min: 55, max: 75 },
];

/** Timeline checklist pindahan H-14 sampai H+1 dari tanggal H. @param {{ hariH?: string }} p hariH = tanggal pindah 'YYYY-MM-DD' @returns {{ hariH: string, tanggalH: string, timeline: Array<{ fase: string, tanggal: string, tanggalId: string, tugas: string[] }> }} */
export function checklistPindah({ hariH } = {}) {
  const d = parseTanggal(hariH, 'Tanggal H pindah');
  const timeline = FASE_PINDAH.map((f) => {
    const tgl = keIso(new Date(d.getTime() + f.offset * DAY_MS));
    return { fase: f.fase, tanggal: tgl, tanggalId: tanggalId(tgl), tugas: [...f.tugas] };
  });
  return { hariH: keIso(d), tanggalH: tanggalId(keIso(d)), timeline };
}

/** Estimasi jumlah kardus dari jumlah kamar (bank 1-5 kamar, sisanya ekstrapolasi). @param {number} jumlahKamar @returns {{ jumlahKamar: number, min: number, max: number, catatan: string }} */
export function kardusEstimasi(jumlahKamar) {
  const kamar = cekRentang(jumlahKamar, 'Jumlah kamar', 1, 10, { bulat: true });
  let min;
  let max;
  if (kamar <= KARDUS_BANK.length) {
    ({ min, max } = KARDUS_BANK[kamar - 1]);
  } else {
    const ekstra = kamar - KARDUS_BANK.length;
    const dasar = KARDUS_BANK[KARDUS_BANK.length - 1];
    min = dasar.min + ekstra * 12; max = dasar.max + ekstra * 16;
  }
  return {
    jumlahKamar: kamar, min, max,
    catatan: 'Estimasi kasar; jumlah riil tergantung banyak barang & tingkat de-clutter.',
  };
}

/** #265 Tips keamanan rumah. */
const TIPS_KEAMANAN = [
  { tip: 'Gembok & kunci ganda', detail: 'Gembok bagus di pintu utama + segel di pintu belakang; ganti silinder kunci yang sudah aus.' },
  { tip: 'Lampu timer / lampu halaman', detail: 'Atur nyala otomatis malam hari supaya rumah tidak terlihat kosong saat mudik atau dinas luar.' },
  { tip: 'Ajak tetangga jaga', detail: 'Titipkan kunci & nomor teleponmu pada tetangga terdekat; kabari kalau rumah ditinggal lama.' },
  { tip: 'CCTV murah di pintu', detail: 'Kamera IP dengan perekam SD card lokal cukup; arahkan ke pintu, jangan ke area privat tetangga.' },
  { tip: 'Jangan sebar rencana di medsos', detail: 'Tunda posting liburan/keberangkatan sampai pulang; status "rumah kosong" menarik maling.' },
  { tip: 'Kunci semua jendela & pintu belakang', detail: 'Pintu belakang, jendela dapur, dan gerbang samping adalah titik masuk favorit pencurian.' },
  { tip: 'Kunci cadangan jangan di bawah keset', detail: 'Titipkan pada tetangga atau keluarga; tempat sembunyi umum diketahui pencuri.' },
  { tip: 'Matikan gas & cabut elektronik', detail: 'Saat ditinggal lama: tutup keran gas, cabut TV/kompor listrik untuk cegah korsleting & kebakaran.' },
  { tip: 'Alarm murah / gembok alarm', detail: 'Gembok alarm atau sirine dorong di pintu cukup membuat pencuri panik & tetangga waspada.' },
  { tip: 'Rapikan halaman', detail: 'Tangga kayu, kursi, atau peti menumpuk bisa jadi alat bantu naik ke atap/jendela.' },
  { tip: 'Simulasi darurat keluarga', detail: 'Sepakati titik kumpul & nomor yang dihubungi kalau terjadi kebakaran atau pecah rumah.' },
  { tip: 'Tempel nomor darurat di kulkas', detail: 'Tulis 112/110/113/119 + nomor tetangga di tempat semua anggota keluarga melihat.' },
];

const NOMOR_DARURAT = [
  { layanan: 'Darurat nasional', nomor: '112', catatan: 'Call center darurat 24 jam, gratis dari semua operator.' },
  { layanan: 'Kepolisian', nomor: '110', catatan: 'Pengaduan kepolisian & keadaan darurat.' },
  { layanan: 'Pemadam kebakaran', nomor: '113', catatan: 'Kebakaran & pertolongan darurat terkait api.' },
  { layanan: 'Ambulans (mis. PSC DKI Jakarta)', nomor: '118', catatan: 'Ambulans daerah; nomor bisa beda per wilayah.' },
  { layanan: 'Layanan darurat kesehatan (PSC Kemenkes)', nomor: '119', catatan: 'Bantuan medis darurat & ambulans rujukan.' },
  { layanan: 'SAR / Basarnas', nomor: '115', catatan: 'Pencarian & pertolongan bencana/gunung/laut.' },
];

/** Checklist keamanan rumah (12 tips). @returns {{ tips: Array<{ tip: string, detail: string }> }} */
export function keamananRumah() {
  return { tips: TIPS_KEAMANAN.map((t) => ({ ...t })) };
}

/** Nomor darurat Indonesia (resmi generik) + slot kontak pribadi via param. @param {Record<string, string>} [pribadi] contoh { tetangga: '0812...' } @returns {{ nomorResmi: Array<{ layanan: string, nomor: string, catatan: string }>, pribadi: Array<{ nama: string, nomor: string }> }} */
export function kontakDarurat(pribadi = {}) {
  const slot = Object.entries(pribadi).map(([nama, nomor]) => {
    if (String(nama).trim() === '' || String(nomor ?? '').trim() === '') {
      throw new Error(`Kontak pribadi "${nama}" harus punya nomor tidak kosong.`);
    }
    return { nama: String(nama).trim(), nomor: String(nomor).trim() };
  });
  return { nomorResmi: NOMOR_DARURAT.map((n) => ({ ...n })), pribadi: slot };
}

/** #267 Kalkulator bahan bangunan: cat, keramik, semen. @param {{ jenis?: string, luasM2?: number, lapis?: number }} p @returns {{ jenis: string, luasM2: number, lapis: number|null, satuan: string, jumlah: number, catatan: string }} */
export function bangunanHitung({ jenis, luasM2, lapis = 2 } = {}) {
  const jenisKunci = cekPilihan(jenis, 'Jenis bahan', ['cat', 'keramik', 'semen']);
  const luas = cekRentang(luasM2, 'Luas', 1, 10_000);
  if (jenisKunci === 'cat') {
    const jumlahLapis = cekRentang(lapis, 'Jumlah lapis', 1, 4, { bulat: true });
    const kg = (luas * jumlahLapis) / 5;
    return {
      jenis: jenisKunci, luasM2: luas, lapis: jumlahLapis, satuan: 'kaleng 5 kg', jumlah: Math.ceil(kg / 5),
      catatan: `Butuh ±${angka(kg, 1)} kg cat (1 kg menutup ±5 m2 per lapis), dibulatkan atas per kaleng 5 kg. Daya sebenarnya tergantung tekstur dinding & warna dasar.`,
    };
  }
  if (jenisKunci === 'keramik') {
    return {
      jenis: jenisKunci, luasM2: luas, lapis: null, satuan: 'buah', jumlah: Math.ceil((luas / 0.25) * 1.1),
      catatan: 'Asumsi ubin 50x50 cm (0,25 m2/buah) + cadangan 10% untuk potongan & rusak.',
    };
  }
  return {
    jenis: jenisKunci, luasM2: luas, lapis: null, satuan: 'sak 50 kg', jumlah: Math.ceil(luas / 4),
    catatan: 'Asumsi 1 sak semen 50 kg untuk ±4 m2 plesteran/acian umum; kebutuhan riil tergantung tebal & campuran.',
  };
}

/** #269 Bank aktivitas itinerary generik per minat. */
const ITINERARY_BANK = {
  kuliner: {
    pagi: ['Sarapan di warung legendaris kota', 'Jelajah pasar pagi & coba kue lokal', 'Kopi pagi di kedai lokal ikonik'],
    siang: ['Makan siang masakan khas daerah', 'Tur street food pusat kota', 'Makan siang di sentra kuliner'], malam: ['Wisata kuliner malam di alun-alun', 'Makan malam di restoran pemandangan', 'Jajanan malam di kawasan tua'],
  },
  alam: {
    pagi: ['Trekking singkat di bukit/air terjun sekitar', 'Sunrise viewing di titik terbaik kota', 'Morning walk di taman kota'],
    siang: ['Kunjungan ke taman/kebun raya', 'Wisata pantai/danau sekitar', 'Jelajah kawasan hijau luar pusat kota'], malam: ['Santai menikmati angin di tepi danau/laut', 'Makan malam dengan pemandangan alam', 'Istirahat awal untuk sunrise besok'],
  },
  belanja: {
    pagi: ['Belanja oleh-oleh di pasar tradisional', 'Kunjungan ke pusat oleh-oleh khas', 'Jelajah distrik kreatif lokal'],
    siang: ['Shopping di pusat perbelanjaan utama', 'Cari kerajinan tangan di kampung wisata', 'Belanja batik/tekstil khas daerah'], malam: ['Pasar malam & bazar akhir pekan', 'Kawasan belanja malam', 'Kuliner di pusat perbelanjaan'],
  },
  sejarah: {
    pagi: ['Kunjungan museum sejarah utama', 'Jelajah kawasan tua/istana', 'Tur arsitektur & benteng bersejarah'],
    siang: ['Candi/monumen bersejarah sekitar kota', 'Museum spesifik (batik, fotografi, dll)', 'Makam keramat & situs bersejarah'], malam: ['Jalan malam di kawasan tua', 'Pertunjukan budaya/tradisi malam', 'Cerita sejarah di kafe heritage'],
  },
  keluarga: {
    pagi: ['Kebun binatang/farm edukasi', 'Taman bermain anak pagi hari', 'Museum anak/sains interaktif'],
    siang: ['Tema park/water park', 'Picnic di taman kota', 'Workshop kreatif untuk anak'], malam: ['Makan malam keluarga ramah anak', 'Nonton pertunjukan keluarga', 'Santai di taman malam'],
  },
};

const KATEGORI_ROTASI = ['kuliner', 'alam', 'sejarah', 'keluarga', 'belanja'];

const CATATAN_TRANSPORT = [
  'Kelompokkan tujuan yang berdekatan dalam satu hari agar hemat waktu & biaya.',
  'Gunakan transportasi umum/ojek online di pusat kota; sewa mobil kalau tujuan menyebar.',
  'Cek jam buka tiap tempat sebelum berangkat; sisakan cadangan 1-2 jam untuk macet.',
];

/** Itinerary pagi/siang/malam dari bank aktivitas; rotasi deterministik. @param {{ kota?: string, hari?: number, minat?: string }} p @returns {{ kota: string, hari: number, minat: string, jadwal: Array<{ hari: number, label: string, minat: string, pagi: string, siang: string, malam: string }>, catatanTransport: string[] }} */
export function itinerary({ kota, hari, minat } = {}) {
  const kotaBersih = String(kota ?? '').trim();
  if (kotaBersih.length < 2 || kotaBersih.length > 40) {
    throw new Error('Nama kota harus diisi 2-40 karakter.');
  }
  const jumlahHari = cekRentang(hari, 'Jumlah hari', 1, 7, { bulat: true });
  const minatBersih = String(minat ?? '').trim().toLowerCase();
  if (minatBersih !== '' && !(minatBersih in ITINERARY_BANK)) {
    throw new Error(`Minat "${minat}" tidak dikenal. Pilihan: ${Object.keys(ITINERARY_BANK).join(', ')}.`);
  }
  const jadwal = [];
  for (let h = 1; h <= jumlahHari; h++) {
    const kategori = minatBersih !== '' ? minatBersih : KATEGORI_ROTASI[(h - 1) % KATEGORI_ROTASI.length];
    const bank = ITINERARY_BANK[kategori];
    jadwal.push({
      hari: h, label: `Hari ${h}`, minat: kategori,
      pagi: bank.pagi[(h - 1) % bank.pagi.length], siang: bank.siang[h % bank.siang.length], malam: bank.malam[(h + 1) % bank.malam.length],
    });
  }
  return {
    kota: kotaBersih, hari: jumlahHari, jadwal,
    minat: minatBersih !== '' ? minatBersih : 'campuran',
    catatanTransport: [...CATATAN_TRANSPORT],
  };
}

/** #270 Jumlah pakaian = hari + 1. */
const CHECKLIST_PAKAIAN = (hari) => [
  { item: 'Baju', jumlah: hari + 1 }, { item: 'Pakaian dalam', jumlah: hari + 1 },
  { item: 'Celana/rok', jumlah: Math.ceil(hari / 2) + 1 },
  { item: 'Jaket/outer', jumlah: 1 }, { item: 'Sandal', jumlah: 1 }, { item: 'Sepatu', jumlah: 1 },
];

/** Checklist perlengkapan traveling per kategori; luar negeri + paspor/visa/asuransi/adaptor. @param {{ jenis?: string, hari?: number }} p jenis 'domestik' | 'luar negeri' @returns {{ jenis: string, hari: number, kategori: { dokumen: string[], elektronik: string[], pakaian: Array<{ item: string, jumlah: number }>, obat: string[], lainnya: string[] } }} */
export function travelChecklist({ jenis, hari } = {}) {
  const kunci = String(jenis ?? '').trim().toLowerCase();
  const jenisKunci = kunci === 'luar negeri' || kunci === 'luarnegeri' || kunci === 'ln' || kunci === 'internasional'
    ? 'luar negeri'
    : kunci === 'domestik' || kunci === 'dn' || kunci === 'lokal'
      ? 'domestik'
      : null;
  if (!jenisKunci) throw new Error('Jenis perjalanan harus domestik atau luar negeri.');
  const jumlahHari = cekRentang(hari, 'Jumlah hari', 1, 90, { bulat: true });
  const luarNegeri = jenisKunci === 'luar negeri';
  const dokumen = luarNegeri
    ? [
        'Paspor (masa berlaku minimal 6 bulan)', 'Visa negara tujuan (bila diperlukan)', 'Asuransi perjalanan',
        'Tiket & voucher penginapan (cetak + digital)', 'KTP/identitas pendukung', 'Dokumen imigrasi & izin bawa anak (bila perlu)',
      ]
    : ['KTP & kartu keluarga', 'SIM (bila menyewa kendaraan)', 'Tiket & voucher penginapan (cetak + digital)', 'Kartu berobat/asuransi kesehatan'];
  const elektronik = luarNegeri
    ? ['Charger HP & power bank', 'Kabel data & colokan', 'Headset/earphone', 'Adaptor colokan internasional', 'eSIM/roaming atau SIM lokal']
    : ['Charger HP & power bank', 'Kabel data & colokan', 'Headset/earphone', 'Kamera (opsional)'];
  const lainnya = luarNegeri
    ? ['Dompet & uang valuta/kartu internasional', 'Botol minum isi ulang', 'Gembok kecil koper', 'Salinan paspor terpisah dari asli', 'Bantal leher & eye mask']
    : ['Dompet & uang tunai', 'Botol minum isi ulang', 'Bantal leher & eye mask', 'Kantong plastik untuk cucian kotor'];
  return {
    jenis: jenisKunci, hari: jumlahHari,
    kategori: {
      dokumen, elektronik, lainnya,
      pakaian: CHECKLIST_PAKAIAN(jumlahHari),
      obat: ['Obat pribadi rutin (dengan resep)', 'P3K: plester & antiseptik', 'Obat mabuk perjalanan', 'Obat diare & penurun panas'],
    },
  };
}

/** #271 Budget liburan: transportasi & aktivitas total rombongan; penginapan per malam; makan per orang. @param {{ orang?: number, hari?: number, transportasi?: number, penginapanPerMalam?: number, makanPerHari?: number, aktivitas?: number }} p @returns {{ orang: number, hari: number, transportasi: number, penginapan: number, makan: number, aktivitas: number, total: number, perOrang: number, catatan: string }} */
export function budgetLiburan({
  orang, hari, transportasi, penginapanPerMalam, makanPerHari = 0, aktivitas = 0,
} = {}) {
  const jumlahOrang = cekRentang(orang, 'Jumlah orang', 1, 20, { bulat: true });
  const jumlahHari = cekRentang(hari, 'Jumlah hari', 1, 30, { bulat: true });
  const biayaTransport = cekRentang(transportasi, 'Biaya transportasi', 0, 100_000_000);
  const perMalam = cekRentang(penginapanPerMalam, 'Biaya penginapan per malam', 0, 50_000_000);
  const makanHari = cekRentang(makanPerHari, 'Biaya makan per hari (per orang)', 0, 5_000_000);
  const biayaAktivitas = cekRentang(aktivitas, 'Biaya aktivitas', 0, 100_000_000);
  const penginapan = perMalam * jumlahHari;
  const makan = makanHari * jumlahHari * jumlahOrang;
  const total = biayaTransport + penginapan + makan + biayaAktivitas;
  return {
    orang: jumlahOrang, hari: jumlahHari, transportasi: biayaTransport,
    penginapan, makan, aktivitas: biayaAktivitas, total,
    perOrang: Math.round(total / jumlahOrang),
    catatan: 'Penginapan dihitung per kamar (asumsi 1 kamar); makan dihitung per orang per hari.',
  };
}

/** #275 Info fasilitas bebas bea cukai barang bawaan (edukatif, generik). @param {number|null} [nilaiUSD] bila diisi, hasil beacukaiHitung disertakan @returns {{ batasUsd: number, tarifPersen: number, poin: string[], hitung: ReturnType<typeof beacukaiHitung>|null }} */
export function beacukaiInfo(nilaiUSD = null) {
  /** @type {{ batasUsd: number, tarifPersen: number, poin: string[], hitung: ReturnType<typeof beacukaiHitung>|null }} */
  const info = {
    batasUsd: 500,
    tarifPersen: 10,
    poin: [
      'Fasilitas kebebasan bea cukai barang bawaan penumpang internasional umumnya ±USD 500 per orang (barang pribadi).',
      'Angka & ketentuan bisa berubah; selalu cek situs resmi Bea Cukai (beacukai.go.id) sebelum terbang.',
      'Barang tertentu (alkohol, tembakau, elektronik dalam jumlah banyak) punya batas berbeda; barang dagangan tidak masuk fasilitas ini.',
    ],
    hitung: null,
  };
  if (nilaiUSD != null) info.hitung = beacukaiHitung(nilaiUSD);
  return info;
}

/** Kelebihan di atas batas bebas pajak & estimasi pajak 10% (generik). @param {number} nilaiUsd nilai barang dalam USD @param {number} [bebasUsd] batas bebas pajak USD, default 500 @returns {{ nilaiUsd: number, bebasUsd: number, kelebihan: number, tarifPersen: number, estimasiPajak: number, estimasiPajakRp: number, catatan: string }} */
export function beacukaiHitung(nilaiUsd, bebasUsd = 500) {
  const nilai = cekRentang(nilaiUsd, 'Nilai barang (USD)', 1, 1_000_000);
  const bebas = cekRentang(bebasUsd, 'Batas bebas pajak (USD)', 0, 10_000);
  const kelebihan = Math.max(0, nilai - bebas);
  const estimasiPajak = Math.round(kelebihan * 0.10 * 100) / 100;
  return {
    nilaiUsd: nilai, bebasUsd: bebas, kelebihan: Math.round(kelebihan * 100) / 100, tarifPersen: 10,
    estimasiPajak, estimasiPajakRp: Math.round(estimasiPajak * KURS_EDUKASI),
    catatan: 'Tarif 10% & kurs adalah angka generik edukasi; tarif resmi berbeda per jenis barang — cek beacukai.go.id.',
  };
}

/* ------------------------------------------------------------- format* ---- */

/** Format jadwal servis kendaraan. @param {ReturnType<typeof servisJadwal>|null} hasil @returns {string} */
export function formatServisJadwal(hasil) {
  if (!hasil) return '';
  const statusTeks = {
    aman: 'Aman', segera: 'Segera — siapkan jadwal bengkel', lewat: 'Lewat jadwal — servis secepatnya',
  }[hasil.status];
  const sisa = hasil.kmLagi >= 0
    ? `${angka(hasil.kmLagi)} km lagi`
    : `${angka(Math.abs(hasil.kmLagi))} km lewat jadwal`;
  return [
    `🛠️ *Jadwal Servis ${hasil.label}*`,
    '',
    `◉ Interval umum : ${hasil.rentang} (bank: ${angka(hasil.intervalKm)} km)`,
    `◉ KM servis terakhir : ${angka(hasil.kmServisTerakhir)} km`,
    `◉ KM sekarang : ${angka(hasil.kmSekarang)} km`,
    `◉ Servis berikutnya : ${angka(hasil.kmServisBerikut)} km`,
    `◉ Sisa : ${sisa}`,
    `◉ Status : ${statusTeks}`,
    '',
    '*Item servis rutin:*',
    ...hasil.items.map((i) => `◉ ${i.item} — tiap ${angka(i.intervalKm)} km`),
    '',
    '_Interval umum bengkel; ikuti buku servis resmi kendaraanmu._',
  ].join('\n');
}

/** Format estimasi biaya satu paket servis. @param {ReturnType<typeof servisBiaya>|null} hasil @returns {string} */
export function formatServisBiaya(hasil) {
  if (!hasil) return '';
  return [
    `💰 *Estimasi Biaya ${hasil.label} (${hasil.jenis})*`,
    '',
    ...hasil.rincian.map((r) => `◉ ${r.nama} : Rp ${rp(r.jumlah)}`),
    `◉ Total : Rp ${rp(hasil.total)}`,
    '',
    '_Harga bengkel umum bervariasi per kota; bengkel resmi biasanya lebih mahal._',
  ].join('\n');
}

/** Format estimasi biaya servis per tahun. @param {ReturnType<typeof servisTotal>|null} hasil @returns {string} */
export function formatServisTotal(hasil) {
  if (!hasil) return '';
  return [
    `📅 *Estimasi Servis ${hasil.jenis} per Tahun ${hasil.tahun}*`,
    '',
    ...hasil.rincian.map((r) =>
      `◉ ${r.label} : ${r.frekuensi}x × Rp ${rp(r.biayaPaket)} = Rp ${rp(r.subtotal)}`),
    `◉ Total per tahun : Rp ${rp(hasil.total)}`,
    '',
    `_${hasil.catatan}_`,
  ].join('\n');
}

/** Format checklist inspeksi kendaraan bekas. @param {ReturnType<typeof inspeksiBekas>|null} daftar @returns {string} */
export function formatInspeksiBekas(daftar) {
  if (!daftar) return '';
  return [
    '🔍 *Checklist Inspeksi Kendaraan Bekas*',
    '',
    ...daftar.map((t, i) => `◉ ${i + 1}. ${t.titik}\n   Cara : ${t.cara}\n   ⚠️ Bahaya : ${t.tandaBahaya}`),
    '',
    '_Cek menyeluruh sebelum deal; harga murah dengan dokumen meragukan bukan untung._',
  ].join('\n');
}

/** Format timeline pindahan rumah. @param {ReturnType<typeof checklistPindah>|null} hasil @returns {string} */
export function formatChecklistPindah(hasil) {
  if (!hasil) return '';
  return [
    `📦 *Checklist Pindahan (${hasil.tanggalH})*`,
    '',
    ...hasil.timeline.flatMap((f) => [
      `◉ *${f.fase} — ${f.tanggalId}*`,
      ...f.tugas.map((t) => `   ◉ ${t}`),
    ]),
    '',
    '_Tandai yang sudah selesai; dokumen & barang berharga selalu bawa sendiri._',
  ].join('\n');
}

/** Format estimasi jumlah kardus. @param {ReturnType<typeof kardusEstimasi>|null} hasil @returns {string} */
export function formatKardusEstimasi(hasil) {
  if (!hasil) return '';
  return [
    '📦 *Estimasi Jumlah Kardus*',
    '',
    `◉ Jumlah kamar : ${angka(hasil.jumlahKamar)}`,
    `◉ Perkiraan kardus : ${angka(hasil.min)}-${angka(hasil.max)} buah`,
    '',
    `_${hasil.catatan}_`,
  ].join('\n');
}

/** Format tips keamanan rumah. @param {ReturnType<typeof keamananRumah>|null} hasil @returns {string} */
export function formatKeamananRumah(hasil) {
  if (!hasil) return '';
  return [
    '🏠 *Tips Keamanan Rumah*',
    '',
    ...hasil.tips.map((t) => `◉ *${t.tip}* : ${t.detail}`),
    '',
    '_Sesuaikan dengan kondisi lingkungan; kewaspadaan tetangga adalah alarm termurah._',
  ].join('\n');
}

/** Format daftar kontak darurat. @param {ReturnType<typeof kontakDarurat>|null} hasil @returns {string} */
export function formatKontakDarurat(hasil) {
  if (!hasil) return '';
  const baris = [
    '🆘 *Kontak Darurat*',
    '',
    ...hasil.nomorResmi.map((n) => `◉ ${n.nomor} : ${n.layanan} — ${n.catatan}`),
  ];
  if (hasil.pribadi.length > 0) {
    baris.push('', '*Kontak pribadi:*', ...hasil.pribadi.map((p) => `◉ ${p.nama} : ${p.nomor}`));
  }
  baris.push('', '_Simpan di kulkas & bagikan ke anggota keluarga; nomor resmi bisa berubah._');
  return baris.join('\n');
}

/** Format hasil kalkulator bahan bangunan. @param {ReturnType<typeof bangunanHitung>|null} hasil @returns {string} */
export function formatBangunan(hasil) {
  if (!hasil) return '';
  const lapis = hasil.lapis != null ? `\n◉ Jumlah lapis : ${hasil.lapis}` : '';
  return [
    `🧱 *Kalkulator Bahan: ${hasil.jenis}*`,
    '',
    `◉ Luas : ${angka(hasil.luasM2)} m2${lapis}`,
    `◉ Kebutuhan : ${angka(hasil.jumlah)} ${hasil.satuan}`,
    '',
    `_${hasil.catatan}_`,
  ].join('\n');
}

/** Format itinerary per hari. @param {ReturnType<typeof itinerary>|null} hasil @returns {string} */
export function formatItinerary(hasil) {
  if (!hasil) return '';
  return [
    `🗺️ *Itinerary ${hasil.kota} — ${hasil.hari} hari (${hasil.minat})*`,
    '',
    ...hasil.jadwal.flatMap((h) => [
      `◉ *${h.label}* (tema: ${h.minat})`,
      `   Pagi : ${h.pagi}`,
      `   Siang : ${h.siang}`,
      `   Malam : ${h.malam}`,
    ]),
    '',
    '*Catatan transport:*',
    ...hasil.catatanTransport.map((c) => `◉ ${c}`),
    '',
    '_Template generik; sesuaikan jam buka & jarak antar tempat._',
  ].join('\n');
}

/** Format checklist perlengkapan traveling. @param {ReturnType<typeof travelChecklist>|null} hasil @returns {string} */
export function formatTravelChecklist(hasil) {
  if (!hasil) return '';
  const k = hasil.kategori;
  /** @type {Array<[string, string[]]>} */
  const kategori = [
    ['*Dokumen:*', k.dokumen],
    ['*Elektronik:*', k.elektronik],
    ['*Pakaian:*', k.pakaian.map((p) => `${p.item} × ${p.jumlah}`)],
    ['*Obat:*', k.obat],
    ['*Lainnya:*', k.lainnya],
  ];
  return [
    `🎒 *Checklist Traveling (${hasil.jenis}, ${hasil.hari} hari)*`,
    ...kategori.flatMap(([judul, daftar]) => ['', judul, ...daftar.map((d) => `◉ ${d}`)]),
    '',
    '_Sesuaikan dengan cuaca tujuan & aktivitas yang direncanakan._',
  ].join('\n');
}

/** Format budget liburan. @param {ReturnType<typeof budgetLiburan>|null} hasil @returns {string} */
export function formatBudgetLiburan(hasil) {
  if (!hasil) return '';
  return [
    `🏖️ *Budget Liburan (${hasil.orang} orang, ${hasil.hari} hari)*`,
    '',
    `◉ Transportasi : Rp ${rp(hasil.transportasi)}`,
    `◉ Penginapan : Rp ${rp(hasil.penginapan)}`,
    `◉ Makan : Rp ${rp(hasil.makan)}`,
    `◉ Aktivitas : Rp ${rp(hasil.aktivitas)}`,
    `◉ Total : Rp ${rp(hasil.total)}`,
    `◉ Per orang : Rp ${rp(hasil.perOrang)}`,
    '',
    `_${hasil.catatan}_`,
  ].join('\n');
}

/** Format info & hitung bea cukai barang bawaan. @param {ReturnType<typeof beacukaiInfo>|null} hasil @returns {string} */
export function formatBeacukai(hasil) {
  if (!hasil) return '';
  const baris = [
    '🛃 *Info Bea Cukai Barang Bawaan*',
    '',
    ...hasil.poin.map((p) => `◉ ${p}`),
  ];
  if (hasil.hitung) {
    baris.push(
      '',
      '*Estimasi dari nilai barang:*',
      `◉ Nilai barang : USD ${angka(hasil.hitung.nilaiUsd)}`,
      `◉ Batas bebas pajak : USD ${angka(hasil.hitung.bebasUsd)}`,
      `◉ Kelebihan : USD ${angka(hasil.hitung.kelebihan)}`,
      `◉ Estimasi pajak ${hasil.hitung.tarifPersen}% : USD ${angka(hasil.hitung.estimasiPajak)} (±Rp ${rp(hasil.hitung.estimasiPajakRp)})`,
    );
  }
  baris.push('', '_Edukasi umum; ketentuan resmi rujuk beacukai.go.id atau kantor bea cukai bandara._');
  return baris.join('\n');
}
