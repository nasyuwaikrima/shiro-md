// Sastra & menulis (data tanam & persisten, tanpa jaringan): panduan majas,
// kamus istilah sastra, generator haiku/senryu 5-7-5, analisis unsur
// intrinsik, panduan naskah drama, naskah pidato, kuis kutipan sastra,
// padanan kata asing-Indonesia, pencatat bacaan & target literasi,
// rekomendasi buku, ringkasan buku populer, esai beasiswa, latihan membaca
// cepat, katalog perpustakaan pribadi, dan generator nama pena & bio.
// Dipakai command .majas, .istilahsastra, .haiku, .senryu, .intrinsik,
// .drama, .pidato, .kutipan, .padanan, .baca, .bukurekom, .bukuringkas,
// .esaibeasiswa, .bacacepat, .pustaka, .namapena.

import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';

const DATA_DIR = process.env.SHIRO_DATA_DIR || 'data';

/** Baca JSON dari data dir; bila tidak ada kembalikan default. */
function muat(namaFile, def) {
  try {
    const p = join(DATA_DIR, namaFile);
    if (!existsSync(p)) return def;
    return JSON.parse(readFileSync(p, 'utf8'));
  } catch {
    return def;
  }
}

/** Tulis JSON ke data dir (buat folder bila perlu). */
function simpan(namaFile, isi) {
  mkdirSync(DATA_DIR, { recursive: true });
  writeFileSync(join(DATA_DIR, namaFile), JSON.stringify(isi, null, 2));
}

const kunci = (x) => String(x ?? '').trim();

/** Cari entri bank via exact (case-insensitive) → substring. */
function cariBank(kata, nama, bank) {
  const k = kunci(kata).toLowerCase();
  const exact = Object.keys(bank).find((n) => n.toLowerCase() === k);
  if (exact) return { nama: exact, ...bank[exact] };
  const cocok = Object.keys(bank).find((n) => n.toLowerCase().includes(k) || k.includes(n.toLowerCase()));
  if (cocok) return { nama: cocok, ...bank[cocok] };
  throw new Error(`"${kata}" tidak ada di bank ${nama}. Pilihan: ${Object.keys(bank).slice(0, 8).join(', ')}${Object.keys(bank).length > 8 ? ', ...' : ''}`);
}

// ============================================================
// #546 MAJAS
// ============================================================
const MAJAS = {
  metafora: { def: 'Perbandingan langsung tanpa kata pembanding.', contoh: ['Ia adalah bintang di panggung seni.', 'Buku adalah jendela dunia.'] },
  personifikasi: { def: 'Benda mati diberi sifat manusia.', contoh: ['Angin menyapa daun-daun di halaman.', 'Matahari tersenyum dari timur.'] },
  hiperbola: { def: 'Melebih-lebihkan kenyataan.', contoh: ['Sudah seribu tahun aku menantimu.', 'Suaranya menggetarkan seluruh stadion.'] },
  litotes: { def: 'Merendahkan diri / mengungkapkan dengan cara berbalik.', contoh: ['Maaf, rumah saya mungil ini hanya cocok untuk istirahat sekejap.', 'Mohon maaf, hadiah kecil ini tak seberapa.'] },
  ironi: { def: 'Satir dengan menyebut hal berlawanan dari maksud.', contoh: ['Kamu pintar sekali, sampai lupa membawa bukumu sendiri.', 'Tepat sekali waktunya, tepat satu jam dari janjian.'] },
  simile: { def: 'Perbandingan dengan kata pembanding (seperti, bagai, laksana).', contoh: ['Wajahnya bersih seperti hamparan salju.', 'Suaranya lantang bagai gemuruh petir.'] },
  metonimia: { def: 'Menyebut nama lain yang masih berkaitan erat.', contoh: ['Rumah kami sudah makan nasi dari ladang.', 'Jakarta memutuskan kebijakan baru hari ini.'] },
  sinekdoke: { def: 'Sebagian mewakili seluruhnya, atau sebaliknya.', contoh: ['Pemerintah negara itu bertindak cepat (negara → penguasa).', 'Sudah berlayar puluhan layar sore itu (layar → kapal).'] },
  eufemisme: { def: 'Kata halus menggantikan kata kasar/tidak enak.', contoh: ['Beliau sudah berpulang ke rahmatullah.', 'Ia terlambat menghadiri rapat karena kendala di jalan.'] },
  pleonasme: { def: 'Penjelasan berlebih dengan kata yang maknanya sudah ada.', contoh: ['Para hadirat hadir semuanya di aula.', 'Dia turun ke bawah untuk menjemuku.'] },
  repetisi: { def: 'Pengulangan kata untuk penekanan.', contoh: ['Belajar, belajar, dan terus belajar.', 'Ia berlari, berlari, tanpa menoleh.'] },
  asonansi: { def: 'Pengulangan bunyi vokal.', contoh: ['Berlomba-lomba ke oasis yang jauh.', 'Indahnya malam itu di mata kuasa rasa.'] },
  aliterasi: { def: 'Pengulangan bunyi konsonan.', contoh: ['Buku berharga biasanya beliau bawa.', 'Si pucuk pimpin puncak pengelolaan.'] },
  paradoks: { def: 'Kalimat tampak bertentangan tetapi mengandung kebenaran.', contoh: ['Hadirnya ia justru membuat ruangan sepi.', 'Kekalahan itu adalah kemenangan pertamanya.'] },
  elipsis: { def: 'Penghilangan kata yang dianggap jelas dari konteks.', contoh: ['Dia membeli dua buah manga; saya, satu.', 'Kamu pergi kapan? Besok.'] },
};

/** @param {string} [jenis] */
export function majasInfo(jenis) {
  if (!kunci(jenis)) {
    const daftar = Object.keys(MAJAS).map((n) => `◉ ${n} — ${MAJAS[n].def.split('.')[0]}.`).join('\n');
    return { teks: `📚 *Panduan Majas* — cara cepat membedakan:\n◉ Perbandingan? metafora (langsung) vs simile (pakai "seperti/bagai").\n◉ Melebih-lebihkan? hiperbola. Merendahkan? litotes.\n◉ Satir? ironi (arti sebenarnya berlawanan).\n◉ Benda berperilaku manusia? personifikasi.\n\nDaftar lengkap:\n${daftar}\n\nContoh: .majas metafora` };
  }
  const m = cariBank(jenis, 'majas', MAJAS);
  return { item: m, teks: formatMajas(m) };
}

/** @param {{ nama: string, def: string, contoh: string[] }} m */
export function formatMajas(m) {
  return `📚 *Majas ${m.nama}*\n◉ Pengertian: ${m.def}\n${m.contoh.map((c) => `◉ Contoh: "${c}"`).join('\n')}`;
}

// ============================================================
// #547 ISTILAH SASTRA
// ============================================================
const ISTILAH_SASTRA = {
  plot: { def: 'Rangkaian peristiwa yang membentuk cerita (alur).', contoh: 'Plot "Laskar Pelangi" bergerak dari masa kecil hingga dewasa para tokoh.' },
  setting: { def: 'Latar tempat, waktu, dan suasana cerita.', contoh: 'Setting "Ronggeng Dukuh Paruk" adalah desa Paruk era 1950-1960-an.' },
  konflik: { def: 'Pertentangan yang menjadi penggerak cerita.', contoh: 'Konflik "Bumi Manusia" adalah ketidakadilan kolonial terhadap Minke.' },
  klimaks: { def: 'Puncak ketegangan cerita sebelum penyelesaian.', contoh: 'Klimaks terjadi saat tokoh harus memilih di persimpangan tanpa jalan kembali.' },
  tema: { def: 'Gagasan dasar yang menjadi tulang punggung cerita.', contoh: 'Tema "Sitti Nurbaya" adalah pengorbanan dan konflik adat.' },
  protagonis: { def: 'Tokoh pusat cerita yang didukung pembaca.', contoh: 'Minke adalah protagonis "Bumi Manusia".' },
  antagonis: { def: 'Tokoh atau kekuatan yang menghalangi protagonis.', contoh: 'Dalam "Bumi Manusia", kuasa kolonial dan pengadilan Hoofdbureau menjadi antagonis.' },
  'sudut pandang': { def: 'Posisi pengisah cerita (aku, dia, serba tahu).', contoh: '"Layar Terkembang" memakai sudut pandang orang ketiga serba tahu.' },
  'alur maju': { def: 'Cerita disusun kronologis dari awal ke akhir.', contoh: 'Kebanyakan novel remaja memakai alur maju.' },
  'alur mundur': { def: 'Cerita dibuka dari kejadian akhir/kenangan lampau.', contoh: 'Novel yang membuka cerita dengan pengadilan lalu mundur ke masa lalu memakai alur mundur.' },
  genre: { def: 'Kategori cerita berdasarkan ciri khasnya.', contoh: 'Fantasi, misteri, romansa, dan fiksi ilmiah adalah genre populer.' },
  fiksi: { def: 'Karya sastra rekaan, bukan kejadian nyata.', contoh: 'Novel dan cerpen adalah bentuk fiksi.' },
  nonfiksi: { def: 'Tulisan berbasis fakta.', contoh: 'Biografi dan esai termasuk nonfiksi.' },
  amanat: { def: 'Pesan moral yang ingin disampaikan penulis.', contoh: 'Amanat "Laskar Pelangi": jangan takut bermimpi walau kondisi terbatas.' },
  dialog: { def: 'Percakapan antartokoh dalam cerita/naskah.', contoh: 'Naskah drama hampir seluruhnya dibangun dari dialog dan petunjuk pentas.' },
  monolog: { def: 'Ungkapan batin tokoh yang diucapkan sendiri.', contoh: 'Monolog panjang Hamlet "To be or not to be" terkenal di dunia.' },
  tokoh: { def: 'Pelaku cerita, bisa manusia atau bukan.', contoh: 'Tokoh "Sang Pemimpi" adalah Ikal dan Arai.' },
  narasi: { def: 'Cara mengemukakan peristiwa secara berurutan.', contoh: 'Narasi efektif memakai kalimat aktif dan rincian indrawi.' },
};

/** @param {string} [istilah] */
export function istilahSastra(istilah) {
  if (!kunci(istilah)) {
    const daftar = Object.keys(ISTILAH_SASTRA).map((n) => `◉ ${n}`).join('\n');
    return { teks: `📖 *Istilah Sastra* tersedia:\n${daftar}\n\nContoh: .istilahsastra klimaks` };
  }
  const i = cariBank(istilah, 'istilah sastra', ISTILAH_SASTRA);
  return { item: i, teks: `📖 *${i.nama}*\n◉ ${i.def}\n◉ Contoh: ${i.contoh}` };
}

// ============================================================
// #548 HAIKU & SENRYU 5-7-5
// ============================================================
/** Hitung suku kata perkiraan bahasa Indonesia (tiap vokal = 1 suku). */
function sukuKata(kata) {
  return (kunci(kata).toLowerCase().match(/[aeiou]/g) || []).length;
}

const HAIKU_BANK = {
  alam: {
    b5: ['embun di rumput', 'angin lembut datang', 'kabut di lereng', 'hujan mengguyur'],
    b7: ['daun-daun ikut bergoyang', 'kicau burung memecah sepi', 'sungai mengalir tenang', 'pelangi membentang indah'],
    b5b: ['matahari naik', 'senja perlahan turun', 'bintang bertaburan', 'awan berarak jauh'],
  },
  kota: {
    b5: ['lampu kota menyala', 'sepeda motor melaju', 'kereta berangkat', 'tiang bendera angin'],
    b7: ['pejalan kaki bergegas pulang', 'suara klakson bersahutan', 'gedung tinggi memandang bawah', 'warung kopi menyala terang'],
    b5b: ['malam kota terjaga', 'fajar menyapu jalan', 'hujan membasahi trotoar', 'sinyal antre di angkot'],
  },
  keluarga: {
    b5: ['ibu menumbuk cabai', 'ayah membaca koran', 'adik tertawa kecil', 'piring berjajar rapi'],
    b7: ['aroma masakan memenuhi rumah', 'cerita meja makan tak habis', 'sore itu kami bermain hujan', 'lampu teras menunggu pulang'],
    b5b: ['rumah hangat selalu', 'kenangan manis tersimpan', 'hujan menemani tidur', 'damai di beranda tua'],
  },
  humor: {
    b5: ['kucing di atas meja', 'tukang bakso lewat', 'tenggorokan kering', 'sepatu kanan hilang'],
    b7: ['sinyal hilang saat dibutuhkan', 'gitar tua berbunyi nyaring', 'dompet kosong di akhir bulan', 'baju kesayangan bolong'],
    b5b: ['diet dimulai besok', 'kunci tertinggal lagi', 'rencana pagi gagal lagi', 'narik? tidur siang lebih dulu'],
  },
};

/** @param {{ tema?: string, rand?: () => number }} [o] */
export function haikuBuat(o = {}) {
  const tema = kunci(o.tema).toLowerCase() || 'alam';
  const bank = HAIKU_BANK[tema] || HAIKU_BANK.alam;
  const rand = o.rand || Math.random;
  const pick = (arr) => arr[Math.floor(rand() * arr.length)];
  const b1 = pick(bank.b5);
  const b2 = pick(bank.b7);
  const b3 = pick(bank.b5b);
  return {
    baris: [b1, b2, b3],
    tema: HAIKU_BANK[tema] ? tema : 'alam',
    sukuKata: [sukuKata(b1), sukuKata(b2), sukuKata(b3)],
    teks: `🌸 *Haiku (${HAIKU_BANK[tema] ? tema : 'alam'})*\n${b1}\n${b2}\n${b3}\n\n_Pola 5-7-5 suku kata — sebuah potret sekejap._`,
  };
}

/** @param {{ rand?: () => number }} [o] */
export function senryuBuat(o = {}) {
  const bank = HAIKU_BANK.humor;
  const rand = o.rand || Math.random;
  const pick = (arr) => arr[Math.floor(rand() * arr.length)];
  const b1 = pick(bank.b5);
  const b2 = pick(bank.b7);
  const b3 = pick(bank.b5b);
  return {
    baris: [b1, b2, b3],
    tema: 'keseharian',
    sukuKata: [sukuKata(b1), sukuKata(b2), sukuKata(b3)],
    teks: `😄 *Senryu (keseharian)*\n${b1}\n${b2}\n${b3}\n\n_Pola 5-7-5 — humor sehari-hari._`,
  };
}

// ============================================================
// #549 ANALISIS UNSUR INTRINSIK
// ============================================================
/** @param {{ judul?: string, tokoh: string, latar: string, konflik: string, tema?: string, amanat?: string }} d */
export function intrinsikAnalisis(d) {
  if (!kunci(d.tokoh) || !kunci(d.latar) || !kunci(d.konflik)) {
    throw new Error('Isi tokoh, latar, dan konflik. Contoh: .intrinsik tokoh=Aminah latar=desa pesisir 1945 konflik=perang memisahkan keluarga');
  }
  const judul = kunci(d.judul) || 'cerita';
  const tema = kunci(d.tema) || 'perjuangan menghadapi keadaan';
  const amanat = kunci(d.amanat) || 'menghargai perjuangan orang sebelum kita';
  return {
    teks: `📝 *Kerangka Analisis Intrinsik — ${judul}*\n\n*1. Tema*\n◉ Cerita ini mengangkat tema ${tema}.\n\n*2. Tokoh & Penokohan*\n◉ Tokoh utama: ${d.tokoh} — gambarkan sikapnya lewat ucapan, pikiran, dan tindakan (metode dramatik).\n\n*3. Latar*\n◉ Latar tempat & waktu: ${d.latar}. Kaitkan latar dengan suasana dan konflik.\n\n*4. Alur*\n◉ Petakan tahapan: pengenalan situasi → munculnya masalah → klimaks → penyelesaian.\n\n*5. Sudut Pandang*\n◉ Tentukan pengisah: "aku", "dia", atau serba tahu.\n\n*6. Amanat*\n◉ Pesan yang bisa dipetik: ${amanat}.\n\n_Kalimat jembatan: "Unsur ${d.tokoh} dan latar ${d.latar} saling memperkuat konflik ${d.konflik} sehingga pesan ${amanat} semakin terasa."_"`,
  };
}

// ============================================================
// #550 PANDUAN NASKAH DRAMA
// ============================================================
/** @param {string} [jenis] */
export function dramaPanduan(jenis) {
  const j = kunci(jenis).toLowerCase() || 'satu_babak';
  const peta = {
    satu_babak: 'Satu babak: satu tempat, satu hari, konflik tunggal. Struktur: pengenalan (1-2 adegan) → pemicu → eskalasi → klimaks → penyelesaian singkat.',
    musikal: 'Musikal: dialog diselingi lagu & tarian yang membawa emosi. Setiap lagu harus menggerakkan cerita, bukan hiasan.',
    drama_komedi: 'Drama komedi: konflik sepele dibesarkan, dialog cepat, jeda komik. Hindari humor yang merendahkan kelompok tertentu.',
  };
  const isi = peta[j] || peta.satu_babak;
  return {
    teks: `🎭 *Panduan Naskah Drama*\n◉ ${isi}\n◉ Format dialog: NAMA TOKOH (nada) — kalimat.\n◉ Petunjuk pentas ditulis miring dalam kurung, mis. _(Rina masuk dari kiri, membawa kotak)_.\n◉ Satu adegan = satu tujuan dramatik; ganti adegan bila tempat/waktu berganti.\n◉ Uji baca: bacakan naskah keras, kalimat yang tercekat wajib dipendekkan.\n\n*Contoh format:*\n_(Dapur pagi. Suara gemuruh dari dalam.)_\nSARI (terkejut) — Siapa di dapur?!\nBU INDAH (tenang) — Tenang, cuma kucing.\nSARI (menghela) — Nenek, kucingnya hampir saya pukul dengan wajan!\n\n_Kerjakan revisi dua kali: pertama untuk cerita, kedua untuk durasi._`,
  };
}

// ============================================================
// #551 NASKAH PIDATO
// ============================================================
/** @param {{ acara: string, audiens?: string, durasiMenit?: number, poinKunci?: string[] }} d */
export function pidatoBuat(d) {
  if (!kunci(d.acara)) throw new Error('Isi acara pidato. Contoh: .pidato perpisahan sekolah | guru & siswa | 5 | kenangan;syukur;harapan');
  const durasi = Math.min(60, Math.max(1, Number(d.durasiMenit ?? 5)));
  const audiens = kunci(d.audiens) || 'bapak, ibu, dan teman-teman yang saya hormati';
  const poin = (d.poinKunci || []).filter(Boolean).slice(0, 5);
  const kataTarget = durasi * 110;
  const isiPoin = (poin.length ? poin : ['makna acara ini', 'pengalaman yang membekas', 'harapan ke depan'])
    .map((p, i) => `*${i + 1}. ${p}*\n◉ Pembuka: "Bila kita merenungkan ${p}, ada satu hal yang langsung teringat..."\n◉ Isi: berikan satu cerita/pengalaman konkret singkat.\n◉ Penutup poin: "Dari situ kita belajar bahwa ${p} bukan sekadar kata."`)
    .join('\n\n');
  return {
    kataTarget,
    teks: `🎤 *Naskah Pidato — ${d.acara}* (±${durasi} menit, target ±${kataTarget} kata)\n\n*Salam pembuka:*\nAssalamu'alaikum warahmatullahi wabarakatuh. ${audiens}, izinkan saya menyampaikan beberapa hal tentang ${d.acara}.\n\n*Pendahuluan:*\n◉ Satu kalimat pengait yang dekat dengan audiens (pengalaman bersama, angka, atau pertanyaan).\n\n*Isi:*\n\n${isiPoin}\n\n*Kesimpulan:*\n◉ Rangkum poin-poin dalam satu kalimat utuh.\n\n*Penutup:*\n◉ "Mari kita jaga amanah ini bersama." Sekian, wassalamu'alaikum warahmatullahi wabarakatuh.\n\n_Latih dengan timer; kalimat terpanjang wajib dipecah jadi dua._`,
  };
}

// ============================================================
// #552 KUIS KUTIPAN SASTRA
// ============================================================
const KUTIPAN_SOAL = [
  { kutip: 'Aku ini binatang jalang dari kumpulannya terbuang', pengarang: 'Chairil Anwar', karya: 'Aku', opsi: ['Chairil Anwar', 'Asrul Sani', 'Rivai Apin'] },
  { kutip: 'Aku ingin mencintaimu dengan sederhana: dengan kata yang tak sempat diucapkan kayu kepada api yang menjadikannya abu', pengarang: 'Sapardi Djoko Damono', karya: 'Hujan Bulan Juni', opsi: ['Sapardi Djoko Damono', 'Goenawan Mohamad', 'Abdul Wachid B.S.'] },
  { kutip: 'Sekali berarti, sudah itu mati', pengarang: 'Chairil Anwar', karya: 'Diponegoro', opsi: ['Chairil Anwar', 'Mohammad Yamin', 'Armijn Pane'] },
  { kutip: 'Kau tak usah menyoal silang nasibku / Untuk cari nama dan harum bau', pengarang: 'W.S. Rendra', karya: 'Potret Pembangunan', opsi: ['W.S. Rendra', 'Remy Sylado', 'Gunawan Maryanto'] },
  { kutip: 'Padamu jua sembah yang kuangkat dan kemuliaan bahagia yang kuharap', pengarang: 'Amir Hamzah', karya: 'Padamu Jua', opsi: ['Amir Hamzah', 'Sutan Takdir Alisjahbana', 'Sanusi Pane'] },
  { kutip: 'Bermimpilah, karena Tuhan akan memeluk mimpi-mimpi itu', pengarang: 'Andrea Hirata', karya: 'Sang Pemimpi', opsi: ['Andrea Hirata', 'Ahmad Fuadi', 'Habiburrahman El Shirazy'] },
  { kutip: 'Menulis adalah bekerja untuk keabadian', pengarang: 'Pramoedya Ananta Toer', karya: 'Jejak Langkah', opsi: ['Pramoedya Ananta Toer', 'Mochtar Lubis', 'Umar Kayam'] },
  { kutip: 'Seorang penyair harus memperjuangkan bahasanya sampai titik darah penghabisan', pengarang: 'Chairil Anwar', karya: 'Catatan perihal penulis muda? suratnya', opsi: ['Chairil Anwar', 'H.B. Jassin', 'Rendra'] },
];
const KUTIPAN_BANK_KUAT = KUTIPAN_SOAL.filter((s) => s.opsi.length === 3 && s.opsi[s.opsi.map((o) => o.toLowerCase()).indexOf(s.pengarang.toLowerCase())] === s.pengarang).filter((s) => !s.karya.includes('?'));

/** Sesi generik: ambil bila belum kedaluwarsa. */
function ambilSesi(peta, chatId, now, ttl) {
  const s = peta.get(chatId);
  if (s && now - s.dibuat > ttl) {
    peta.delete(chatId);
    return null;
  }
  return s || null;
}

const kutipanSesi = new Map();

/** @param {string} chatId @param {{ jumlah?: number, rand?: () => number, now?: number }} [o] */
export function kutipanMulai(chatId, o = {}) {
  const sesi = ambilSesi(kutipanSesi, chatId, o.now ?? Date.now(), 10 * 60_000);
  if (sesi) throw new Error(`Masih ada kuis kutipan berjalan (soal ${sesi.idx + 1}/${sesi.soal.length}). Ketik .kutipan batal dulu.`);
  const rand = o.rand || Math.random;
  const jumlah = Math.min(5, Math.max(3, Number(o.jumlah ?? 5)));
  const soal = [...KUTIPAN_BANK_KUAT].sort(() => rand() - 0.5).slice(0, Math.min(jumlah, KUTIPAN_BANK_KUAT.length))
    .map((s) => {
      const opsi = [...s.opsi].sort(() => rand() - 0.5);
      return { kutip: s.kutip, karya: s.karya, opsi, kunci: opsi.indexOf(s.pengarang), pengarang: s.pengarang };
    });
  kutipanSesi.set(chatId, { soal, idx: 0, benar: 0, salah: 0, dibuat: o.now ?? Date.now() });
  return { nomor: 1, total: soal.length, kutip: soal[0].kutip, opsi: soal[0].opsi };
}

/** @param {string} chatId @param {string|number} pilihan */
export function kutipanJawab(chatId, pilihan) {
  const sesi = kutipanSesi.get(chatId);
  if (!sesi || Date.now() - sesi.dibuat > 10 * 60_000) {
    kutipanSesi.delete(chatId);
    return null;
  }
  const huruf = kunci(pilihan).toUpperCase().slice(0, 1);
  const indeks = 'ABC'.indexOf(huruf) >= 0 ? 'ABC'.indexOf(huruf) : Number(pilihan) - 1;
  if (!(indeks >= 0 && indeks < 3)) return { error: 'Jawaban A, B, atau C.' };
  const soal = sesi.soal[sesi.idx];
  const benar = indeks === soal.kunci;
  if (benar) sesi.benar += 1; else sesi.salah += 1;
  sesi.idx += 1;
  if (sesi.idx >= sesi.soal.length) {
    kutipanSesi.delete(chatId);
    return { benar, jawabanBenar: soal.pengarang, selesai: true, pesan: `🏁 Selesai! Benar ${sesi.benar} · salah ${sesi.salah}` };
  }
  const berikutnya = sesi.soal[sesi.idx];
  return {
    benar,
    jawabanBenar: soal.pengarang,
    nomor: sesi.idx + 1,
    total: sesi.soal.length,
    berikutnya: { kutip: berikutnya.kutip, opsi: berikutnya.opsi, nomor: sesi.idx + 1, total: sesi.soal.length },
  };
}

/** @param {string} chatId */
export function kutipanBatal(chatId) {
  return kutipanSesi.delete(chatId);
}

/** @param {{ kutip: string, opsi: string[], nomor?: number, total?: number }} t */
export function formatKutipanSoal(t) {
  const nomor = t.nomor ? `Soal ${t.nomor}${t.total ? `/${t.total}` : ''}` : 'Kuis Kutipan';
  return `💬 *${nomor}*\n"${t.kutip}"\n\nSiapa pengarangnya?\n${t.opsi.map((o, i) => `◉ ${'ABC'[i]}. ${o}`).join('\n')}\n\nJawab: .kutipan <A-C>`;
}

// ============================================================
// #553 PADANAN KATA ASING-INDONESIA
// ============================================================
const PADANAN = {
  update: 'pembaruan / memperbarui',
  feedback: 'umpan balik / masukan',
  deadline: 'tenggat / batas waktu',
  meeting: 'rapat',
  agenda: 'acara / rencana kerja',
  target: 'sasaran',
  manajemen: 'pengelolaan',
  rating: 'peringkat / penilaian',
  download: 'unduh',
  upload: 'unggah',
  login: 'masuk (log masuk)',
  logout: 'keluar (log keluar)',
  password: 'kata sandi',
  username: 'nama pengguna',
  team: 'tim / regu',
  leader: 'ketua / pemimpin',
  trend: 'tren / kecenderungan',
  quality: 'mutu / kualitas',
  control: 'kendali / pengendalian',
  budget: 'anggaran',
  schedule: 'jadwal',
  result: 'hasil',
  plan: 'rencana',
  strategy: 'strategi / siasat',
  performance: 'kinerja',
  output: 'keluaran / hasil kerja',
  input: 'masukan',
  system: 'sistem / tatalaku',
  process: 'proses / perlakuan',
  benefit: 'keuntungan / manfaat',
  risk: 'risiko / bahaya',
  data: 'data / butir data',
};

const PADANAN_POPULER = ['update', 'feedback', 'deadline', 'meeting', 'target', 'budget', 'schedule', 'performance', 'download', 'password'];

/** @param {string} [kata] */
export function padananCari(kata) {
  if (!kunci(kata)) {
    const daftar = PADANAN_POPULER.map((k) => `◉ ${k} → ${PADANAN[k]}`).join('\n');
    return { teks: `🔁 *10 Padanan Populer (asing → Indonesia)*\n${daftar}\n\nCari kata: .padanan feedback` };
  }
  const k = kunci(kata).toLowerCase();
  const exact = Object.keys(PADANAN).find((n) => n.toLowerCase() === k);
  if (exact) return { item: { nama: exact, arti: PADANAN[exact] }, teks: `🔁 *${exact}* → ${PADANAN[exact]}` };
  const cocok = Object.keys(PADANAN).filter((n) => n.toLowerCase().includes(k));
  if (!cocok.length) throw new Error(`"${kata}" tidak ada di bank padanan. Contoh yang ada: ${PADANAN_POPULER.join(', ')}, team, quality, output, input, system.`);
  const daftar = cocok.map((n) => `◉ ${n} → ${PADANAN[n]}`).join('\n');
  return { teks: `🔁 Padanan "${kata}":\n${daftar}` };
}

// ============================================================
// #554 PENCATAT BACAAN (persisten per userId — bacaan.json)
// ============================================================
const BACA_MAX = 50;
const bacaDb = /** @type {Record<string, any>} */ (muat('bacaan.json', {}));

function simpanBaca() { simpan('bacaan.json', bacaDb); }

/** @param {unknown} userId @param {{ judul: string, halamanSekarang: number, halamanTotal?: number }} d */
export function bacaCatat(userId, d) {
  const id = kunci(userId);
  const akun = bacaDb[id] || (bacaDb[id] = { buku: {}, target: null });
  const judul = kunci(d.judul);
  if (!judul) throw new Error('Judul buku wajib diisi.');
  const sekarang = Number(d.halamanSekarang);
  if (!Number.isFinite(sekarang) || sekarang < 0) throw new Error('Halaman sekarang harus angka ≥ 0.');
  if (!akun.buku[judul] && Object.keys(akun.buku).length >= BACA_MAX) throw new Error(`Maksimal ${BACA_MAX} buku.`);
  if (akun.buku[judul] && akun.buku[judul].selesai) throw new Error(`"${judul}" sudah ditandai selesai.`);
  const total = Number(d.halamanTotal ?? akun.buku[judul]?.total ?? 0);
  akun.buku[judul] = { sekarang, total: total || akun.buku[judul]?.total || 0, selesai: false, diperbarui: Date.now() };
  simpanBaca();
  return { judul, ...akun.buku[judul] };
}

/** @param {unknown} userId @param {number} halaman */
export function bacaTarget(userId, halaman) {
  const id = kunci(userId);
  const akun = bacaDb[id] || (bacaDb[id] = { buku: {}, target: null });
  const n = Number(halaman);
  if (!Number.isFinite(n) || n < 1 || n > 500) throw new Error('Target halaman per hari 1-500.');
  akun.target = Math.round(n);
  simpanBaca();
  return { target: akun.target, teks: `🎯 Target literasi: ${akun.target} halaman/hari.` };
}

/** @param {unknown} userId */
export function bacaProgres(userId) {
  const akun = bacaDb[kunci(userId)];
  if (!akun || !Object.keys(akun.buku).length) throw new Error('Belum ada bacaan. Catat: .baca <judul> <halaman sekarang> [halaman total]');
  const baris = Object.entries(akun.buku).map(([judul, b]) => {
    const persen = b.total ? Math.min(100, Math.round((b.sekarang / b.total) * 100)) : null;
    const sisa = b.total ? b.total - b.sekarang : null;
    const estimasi = sisa != null && akun.target ? `selesai ±${Math.ceil(sisa / akun.target)} hari (target ${akun.target}/hari)` : null;
    return `◉ ${judul}: hal ${b.sekarang}${b.total ? `/${b.total} (${persen}%)` : ''}${b.selesai ? ' ✅ selesai' : ''}${estimasi && !b.selesai ? ` — ${estimasi}` : ''}`;
  });
  return { teks: `📚 *Progres Bacaan*${akun.target ? ` (target ${akun.target} halaman/hari)` : ''}\n${baris.join('\n')}` };
}

/** @param {unknown} userId @param {string} judul */
export function bacaSelesai(userId, judul) {
  const akun = bacaDb[kunci(userId)];
  const j = kunci(judul);
  const b = akun?.buku[j];
  if (!b) throw new Error(`"${judul}" belum tercatat.`);
  b.selesai = true;
  if (b.total) b.sekarang = b.total;
  simpanBaca();
  return { judul: j, teks: `🎉 *${j}* ditandai selesai! Selamat.` };
}

/** @param {unknown} userId @param {string} judul */
export function bacaHapus(userId, judul) {
  const id = kunci(userId);
  const akun = bacaDb[id];
  const j = kunci(judul);
  if (!akun?.buku[j]) throw new Error(`"${judul}" tidak ada.`);
  delete akun.buku[j];
  simpanBaca();
  return { judul: j };
}

// ============================================================
// #555 REKOMENDASI BUKU PER GENRE
// ============================================================
const BUKU_REKOM = {
  fiksi: [
    { judul: 'Laskar Pelangi', pengarang: 'Andrea Hirata', alasan: 'Siswa miskin bermimpi tinggi di Belitung.' },
    { judul: 'Cantik Itu Luka', pengarang: 'Eka Kurniawan', alasan: 'Realisme magis Indonesia yang memikat sejak halaman pertama.' },
    { judul: 'Home Sweet Loan', pengarang: 'Dhika Cengir', alasan: 'Sudut pandang milenial Jakarta yang ringan tapi mengena.' },
  ],
  sejarah: [
    { judul: 'Sejarah Indonesia Modern', pengarang: 'M.C. Ricklefs', alasan: 'Rujukan standar sejarah Indonesia sejak 1300.' },
    { judul: 'Bumi Manusia', pengarang: 'Pramoedya Ananta Toer', alasan: 'Sejarah kolonial lewat mata seorang pribumi terpelajar.' },
    { judul: 'Revolusi untuk Indonesia', pengarang: 'Sukarno', alasan: 'Pidato-pidato penggalang revolusi yang menyala.' },
  ],
  'self-help': [
    { judul: 'Atomic Habits', pengarang: 'James Clear', alasan: 'Sistem kebiasaan kecil yang terukur.' },
    { judul: 'Filosofi Teras', pengarang: 'Henry Manampiring', alasan: 'Stoisisme dalam konteks Indonesia.' },
    { judul: 'Sebuah Seni untuk Bersikap Indah', pengarang: 'Mark Manson', alasan: 'Cara memilih mana yang penting untuk pedulikan.' },
  ],
  bisnis: [
    { judul: 'Rich Dad Poor Dad', pengarang: 'Robert Kiyosaki', alasan: 'Pergeseran cara pandang aset vs liabilitas.' },
    { judul: 'Psikologi Uang', pengarang: 'Morgan Housel', alasan: 'Perilaku lebih menentukan daripada angka.' },
    { judul: 'The Lean Startup', pengarang: 'Eric Ries', alasan: 'Membangun produk lewat percobaan kecil.' },
  ],
  fantasi: [
    { judul: 'The Hobbit', pengarang: 'J.R.R. Tolkien', alasan: 'Petualangan kelas dunia yang hangat.' },
    { judul: 'Bumi', pengarang: 'Tere Liye', alasan: 'Fantasi dunia paralel karya penulis Indonesia.' },
    { judul: 'Harry Potter and the Philosopher\u2019s Stone', pengarang: 'J.K. Rowling', alasan: 'Gerbang standar masuk dunia fantasi.' },
  ],
  sastra: [
    { judul: 'Ronggeng Dukuh Paruk', pengarang: 'Ahmad Tohari', alasan: 'Bahasa halus dan latar desa yang hidup.' },
    { judul: 'Sitti Nurbaya', pengarang: 'Marah Rusli', alasan: 'Klasik konflik adat Minangkabau.' },
    { judul: 'Saman', pengarang: 'Ayu Utami', alasan: 'Prosa segar yang menandai era baru sastra Indonesia.' },
  ],
  biografi: [
    { judul: 'Soekarno: Biografi 1901-1950', pengarang: 'Bob Hering', alasan: 'Kajian mendalam masa awal Bung Karno.' },
    { judul: 'Steve Jobs', pengarang: 'Walter Isaacson', alasan: 'Biografi yang jujur, bukan pujian.' },
    { judul: 'Long Walk to Freedom', pengarang: 'Nelson Mandela', alasan: 'Perjuangan dengan harga yang nyata.' },
  ],
  sains: [
    { judul: 'A Brief History of Time', pengarang: 'Stephen Hawking', alasan: 'Kosmologi yang bisa dipahami awam.' },
    { judul: 'Sapiens', pengarang: 'Yuval Noah Harari', alasan: 'Sejarah ringkas umat manusia.' },
    { judul: 'The Selfish Gene', pengarang: 'Richard Dawkins', alasan: 'Evolusi dari sudut pandang gen.' },
  ],
  psikologi: [
    { judul: 'Thinking, Fast and Slow', pengarang: 'Daniel Kahneman', alasan: 'Dua sistem berpikir manusia.' },
    { judul: 'Atomic Habits', pengarang: 'James Clear', alasan: 'Psikologi kebiasaan yang praktis.' },
    { judul: 'Emotional Intelligence', pengarang: 'Daniel Goleman', alasan: 'Kecerdasan emosional yang terukur.' },
  ],
  islami: [
    { judul: 'Tazkiyatun Nafs', pengarang: 'Ibnu Qayyim', alasan: 'Pembersihan jiwa yang klasik.' },
    { judul: 'Sirah Nabawiyah', pengarang: 'Ibnu Hisham', alasan: 'Riwayat perjalanan hidup Nabi ﷺ.' },
    { judul: 'Fikih Sunnah', pengarang: 'Sayyid Sabiq', alasan: 'Rujukan praktis ibadah harian.' },
  ],
  remaja: [
    { judul: 'Dilan 1990', pengarang: 'Pidi Baiq', alasan: 'Bahasa remaja yang lucu dan ringan.' },
    { judul: 'Negeri 5 Menara', pengarang: 'A. Fuadi', alasan: 'Semangat santri menimba ilmu.' },
    { judul: 'Perahu Kertas', pengarang: 'Dee Lestari', alasan: 'Roman remaja dengan narasi rapi.' },
  ],
};

/** @param {string} [genre] */
export function bukuRekom(genre) {
  if (!kunci(genre)) {
    const daftar = Object.keys(BUKU_REKOM).map((n) => `◉ ${n}`).join('\n');
    return { teks: `📖 Genre tersedia:\n${daftar}\n\nContoh: .bukurekom sejarah` };
  }
  const g = kunci(genre).toLowerCase();
  const kunciGenre = Object.keys(BUKU_REKOM).find((n) => n.toLowerCase() === g) || Object.keys(BUKU_REKOM).find((n) => n.toLowerCase().includes(g));
  if (!kunciGenre) throw new Error(`Genre "${genre}" tidak ada. Pilihan: ${Object.keys(BUKU_REKOM).join(', ')}`);
  const daftar = BUKU_REKOM[kunciGenre].map((b) => `◉ *${b.judul}* — ${b.pengarang}\n  ${b.alasan}`).join('\n');
  return { teks: `📖 *Rekomendasi ${kunciGenre}*\n${daftar}` };
}

// ============================================================
// #556 RINGKASAN BUKU POPULER
// ============================================================
const BUKU_RINGKAS = {
  'Bumi Manusia': ['Minke, pribumi terpelajar era kolonial, menikah dengan Annelies.', 'Nyai Ontosoroh adalah titik kuat novel: budak yang membangun kemandirian.', 'Pengadilan menentukan nasib Annelies dipulangkan ke Belanda.', 'Pelajaran: martabat manusia bukan pemberian penjajah.', 'Karya Pramoedya Ananta Toer, lahir dari pembacaan di Pulau Buru.'],
  'Laskar Pelangi': ['Sepuluh siswa Muhammadiyah Belitung berjuang belajar di sekolah hampir bubar.', 'Ikal dan Lintang adalah pusat cerita persahabatan.', 'Bu Muslimah menjadi jangkar inspirasi mereka.', 'Pelajaran: kemiskinan bukan penghalang bermimpi.', 'Karya Andrea Hirata, berlatar 1970-an.'],
  'Atomic Habits': ['Perubahan besar lahir dari kebiasaan kecil 1% per hari.', 'Sistem lebih menentukan daripada target.', 'Empat hukum kebiasaan: jelas, menarik, mudah, memuaskan.', 'Pelajaran: identitas menuntun kebiasaan ("aku adalah pembaca").', 'Karya James Clear.'],
  'Filosofi Teras': ['Stoisisme mengajarkan fokus pada yang bisa dikendalikan.', 'Negatif visualisasi menyiapkan diri menghadapi kehilangan.', 'Amor fati: mencintai takdir sebagaimana adanya.', 'Pelajaran: tenang bukan berarti pasif.', 'Karya Henry Manampiring, konteks Indonesia.'],
  Sapiens: ['Homo sapiens menang lewat kemampuan bercerita dan berorganisasi.', 'Revolusi kognitif, pertanian, dan ilmiah mengubah cara hidup manusia.', 'Uang, imperium, dan agama adalah mitos bersama besar.', 'Pelajaran: pertanian belum tentu kemajuan bagi individu.', 'Karya Yuval Noah Harari.'],
  'Rich Dad Poor Dad': ['Aset mengalirkan uang masuk; liabilitas mengalirkan keluar.', 'Rumah tempat tinggal bukan aset dalam logika buku ini.', 'Literasi keuangan lebih penting dari gaji besar.', 'Pelajaran: buat uang bekerja untukmu.', 'Karya Robert Kiyosaki.'],
  'Cantik Itu Luka': ['Halimunda dan para perempuannya dihantui sejarah.', 'Realisme magis memadukan mitos dan politik.', 'Kekuasaan selalu berpihak; kisah pencari keindahan yang terluka.', 'Pelajaran: sejarah ditulis di kulit perempuan.', 'Karya Eka Kurniawan.'],
  'Home Sweet Loan': ['Dita dan Neneng mengupayakan rumah di Jakarta dengan gaji terbatas.', 'Bank, KPR, dan gaya hidup jadi musuh diam-diam.', 'Keluarga dan sahabat menjadi jaring pengaman.', 'Pelajaran: rumah bukan lomba, tapi keputusan matang.', 'Karya Dhika Cengir.'],
  'Sebuah Seni untuk Bersikap Indah': ['Pilih dengan sadar apa yang layak kamu pedulikan.', 'Menolak adalah keterampilan, bukan kekasaran.', 'Tanggung jawab pribadi menenangkan hidup.', 'Pelajaran: nilai hidup ditentukan oleh yang kamu pilih untuk dianggap penting.', 'Karya Mark Manson.'],
  'Psikologi Uang': ['Perilaku menentukan hasil keuangan lebih dari angka.', '"Cukup" adalah kata paling kuat dalam keuangan.', 'Tabungan memberi opsi; opsi memberi kebebasan.', 'Pelajaran: lama menabung menang atas kecerdasan sesaat.', 'Karya Morgan Housel.'],
  'Negeri 5 Menara': ['Alif dan kawan-kawan santri di pesantren Ponorogo.', 'Man jadda wajada: yang bersungguh pasti berhasil.', 'Menimba ilmu, mengelola, dan menyumbang menjadi tangga mimpi.', 'Pelajaran: mencintai tanah air lewat karya.', 'Karya A. Fuadi.'],
  'Sang Pemimpi': ['Ikal dan Arai mengejar mimpi dari Kumai hingga Prancis.', 'Persahabatan dan doa menjadi daya dorong.', 'Pelajaran: bermimpi besar walau hidup sederhana.', 'Lanjutan Laskar Pelangi.', 'Karya Andrea Hirata.'],
};

/** @param {string} judul */
export function bukuRingkas(judul) {
  if (!kunci(judul)) {
    const daftar = Object.keys(BUKU_RINGKAS).map((n) => `◉ ${n}`).join('\n');
    return { teks: `📚 Buku tersedia:\n${daftar}\n\nContoh: .bukuringkas Atomic Habits` };
  }
  const k = kunci(judul).toLowerCase();
  const nama = Object.keys(BUKU_RINGKAS).find((n) => n.toLowerCase() === k) || Object.keys(BUKU_RINGKAS).find((n) => n.toLowerCase().includes(k) || k.includes(n.toLowerCase()));
  if (!nama) throw new Error(`"${judul}" tidak ada di bank ringkasan. Pilihan: ${Object.keys(BUKU_RINGKAS).slice(0, 8).join(', ')}, ...`);
  const poin = BUKU_RINGKAS[nama].map((p) => `◉ ${p}`).join('\n');
  return { teks: `📚 *Ringkasan ${nama}*\n${poin}` };
}

// ============================================================
// #557 ESAI BEASISWA
// ============================================================
/** @param {string} [tipe] */
export function esaiBeasiswaPanduan(tipe) {
  const t = kunci(tipe).toLowerCase() || 'lpdp';
  const khusus = t.includes('lpdp')
    ? 'LPDP menanyakan kontribusi bagi Indonesia & rencana studi; selaraskan esai dengan bidang prioritas dan pengalaman kepemimpinanmu.'
    : 'Beasiswa umum menekankan kecocokan profil dengan penyelenggara; baca situs mereka dan cermin diri pada nilai-nilai yang diusung.';
  return {
    teks: `✍️ *Panduan Esai Beasiswa*\n◉ ${khusus}\n\n*Struktur 5 paragraf:*\n◉ 1. Hook: momen nyata yang memicu tujuanmu (bukan generalisasi).\n◉ 2. Latar: pengalaman yang membuktikan konsistensi arah.\n◉ 3. Kenapa studi & kampus ini: sebutkan mata kuliah/laboratorium/dosen konkret.\n◉ 4. Rencana kontribusi: spesifik (masalah apa, siapa yang terbantu).\n◉ 5. Penutup: janji yang bisa dipertanggungjawabkan.\n\n*Contoh pembuka kuat:*\n"Ketika pabrik di kampung tutup tahun 2019, saya mulai mencatat satu hal: hampir semua orang kehilangan pekerjaan karena tidak punya keterampilan digital."\n\n*Contoh penutup kuat:*\n"Saya ingin kembali membawa pemetaan bencana berbasis satelit agar kampung-kampung seperti kampung saya tidak lagi menunggu bantuan terlambat."\n\n*Dos:* angka & bukti, satu ide per paragraf, bahasa lugas.\n*Don'ts:* kutipan motivasi generik, daftar prestasi panjang tanpa narasi, klaim besar tanpa rencana.`,
  };
}

// ============================================================
// #558 MEMBACA CEPAT (sesi per chat)
// ============================================================
const TEKS_BACA = [
  'Membaca adalah kebiasaan yang menumbuhkan daya imajinasi. Orang yang rajin membaca biasanya lebih mudah memahami pandangan orang lain karena terbiasa melihat dunia dari banyak sudut. Kecepatan membaca bisa dilatih: mulai dengan menghindari suara dalam hati yang mengucapkan setiap kata, lalu gunakan pandangan yang melompat dalam gugus kata. Latihan rutin sepuluh menit per hari sudah terasa manfaatnya dalam dua pekan. Yang paling penting bukan seberapa cepat, tetapi seberapa banyak yang kamu ingat esok hari. Pilih buku yang benar-benar kamu sukai agar latihan terasa seperti bermain.',
  'Kota besar hidup mengikuti ritme jam. Setiap pagi kereta penuh membawa pekerja ke pusat kota, dan sore harinya membawa mereka pulang dengan wajah lelah. Di sela jadwal itu, banyak orang menemukan cara kecil untuk tetap bahagia: kopi hangat sebelum bekerja, obrolan singkat di angkot, atau lagu favorit di perjalanan. Penelitian menyebut kebiasaan kecil yang menyenangkan membantu mengurangi stres harian. Kuncinya konsistensi, bukan kemewahan. Bahkan lima menit di taman dekat kantor sudah membantu pikiran kembali segar untuk sisa hari.',
  'Bumi menyimpan keanekaragaman hayati yang luar biasa. Dari hutan hujan Kalimantan sampai terumbu karang Raja Ampat, jutaan spesies saling terhubung dalam rantai makanan yang rumit. Ketika satu mata rantai hilang, dampaknya menjalar ke spesies lain yang tampak tak berkaitan. Oleh sebab itu konservasi bukan sekadar menyayangi hewan, tetapi menjaga keseimbangan yang membuat manusia tetap bisa bercocok tanam, bernapas dari udara bersih, dan memperoleh air bersih. Setiap orang bisa berkontribusi lewat kebiasaan kecil seperti mengurangi plastik sekali pakai dan menanam pohon di lahan kosong.',
];

const bacaCepatSesi = new Map();

/** @param {string} chatId @param {string} [teks] */
export function bacaCepatMulai(chatId, teks) {
  const sekarang = Date.now();
  const lama = bacaCepatSesi.get(chatId);
  if (lama && sekarang - lama.dibuat < 2 * 60_000) throw new Error('Sudah ada latihan berjalan. Selesaikan dulu: .bacacepat selesai <jumlah kata>');
  const isi = kunci(teks).length > 200 ? kunci(teks) : TEKS_BACA[Math.floor(Math.random() * TEKS_BACA.length)];
  bacaCepatSesi.set(chatId, { mulai: sekarang, dibuat: sekarang, kataTarget: isi.split(/\s+/).length });
  return {
    teks: `⏱️ *Latihan Membaca Cepat* (60 detik)\nBaca teks berikut sekali laju — hitung kata yang berhasil kamu baca:\n\n"${isi}"\n\nSetelah 60 detik berhenti, laporkan: .bacacepat selesai <jumlah kata>`,
  };
}

/** @param {string} chatId @param {number} kataDibaca @param {number} [detik] */
export function bacaCepatSelesai(chatId, kataDibaca, detik = 60) {
  const sesi = bacaCepatSesi.get(chatId);
  if (!sesi || Date.now() - sesi.dibuat > 2 * 60_000) {
    bacaCepatSesi.delete(chatId);
    throw new Error('Tidak ada latihan aktif. Mulai: .bacacepat');
  }
  bacaCepatSesi.delete(chatId);
  const det = Math.min(600, Math.max(10, Number(detik) || 60));
  const kpm = Math.round((Number(kataDibaca) / det) * 60);
  const level = kpm >= 350 ? 'Sangat cepat 🚀' : kpm >= 251 ? 'Cepat ⚡' : kpm >= 200 ? 'Rata-rata 👍' : 'Perlu latihan 🌱';
  return {
    kpm,
    level,
    teks: `📊 *Hasil Membaca Cepat*\n◉ ${kataDibaca} kata dalam ${det} detik\n◉ KPM (kata/menit): *${kpm}*\n◉ Level: ${level}\n\n_Tips: latih membaca gugus kata (3-4 kata sekali pandang), hindari membaca ulang baris yang sama._`,
  };
}

/** @param {string} chatId */
export function bacaCepatBatal(chatId) {
  return bacaCepatSesi.delete(chatId);
}

// ============================================================
// #559 PERPUSTAKAAN PRIBADI (persisten per userId — pustaka.json)
// ============================================================
const PUSTAKA_MAX = 300;
const pustakaDb = /** @type {Record<string, any[]>} */ (muat('pustaka.json', {}));

function simpanPustaka() { simpan('pustaka.json', pustakaDb); }

/** @param {unknown} userId @param {{ judul: string, pengarang?: string, tahun?: number, rak?: string, genre?: string }} d */
export function pustakaAdd(userId, d) {
  const id = kunci(userId);
  const daftar = pustakaDb[id] || (pustakaDb[id] = []);
  if (daftar.length >= PUSTAKA_MAX) throw new Error(`Perpustakaan penuh (maks ${PUSTAKA_MAX} judul).`);
  const judul = kunci(d.judul);
  if (!judul) throw new Error('Judul buku wajib diisi.');
  if (daftar.some((b) => b.judul.toLowerCase() === judul.toLowerCase())) throw new Error(`"${judul}" sudah ada di rak.`);
  const rec = { judul, pengarang: kunci(d.pengarang) || '-', tahun: Number(d.tahun) || null, rak: kunci(d.rak) || 'utama', genre: kunci(d.genre) || 'umum', t: Date.now() };
  daftar.push(rec);
  simpanPustaka();
  return { ...rec };
}

/** @param {unknown} userId @param {string} kata */
export function pustakaCari(userId, kata) {
  const daftar = pustakaDb[kunci(userId)] || [];
  if (!daftar.length) throw new Error('Rak kosong. Tambah: .pustaka add <judul> | [pengarang] | [tahun] | [rak]');
  const k = kunci(kata).toLowerCase();
  const cocok = k ? daftar.filter((b) => b.judul.toLowerCase().includes(k) || b.pengarang.toLowerCase().includes(k) || b.genre.toLowerCase().includes(k)) : daftar;
  if (!cocok.length) throw new Error(`Tidak ada buku dengan kata "${kata}".`);
  return cocok;
}

/** @param {unknown} userId */
export function pustakaRekap(userId) {
  const daftar = pustakaDb[kunci(userId)] || [];
  if (!daftar.length) throw new Error('Rak kosong. Tambah: .pustaka add <judul>');
  const perRak = {};
  const perGenre = {};
  for (const b of daftar) {
    perRak[b.rak] = (perRak[b.rak] || 0) + 1;
    perGenre[b.genre] = (perGenre[b.genre] || 0) + 1;
  }
  const rak = Object.entries(perRak).map(([r, n]) => `◉ Rak ${r}: ${n} buku`).join('\n');
  const genre = Object.entries(perGenre).map(([g, n]) => `◉ ${g}: ${n}`).join('\n');
  return { teks: `🏛️ *Perpustakaan Pribadi* — ${daftar.length} judul\n\n*Per rak:*\n${rak}\n\n*Per genre:*\n${genre}` };
}

/** @param {unknown} userId @param {string} judul */
export function pustakaHapus(userId, judul) {
  const id = kunci(userId);
  const daftar = pustakaDb[id] || [];
  const j = kunci(judul).toLowerCase();
  const i = daftar.findIndex((b) => b.judul.toLowerCase() === j);
  if (i < 0) throw new Error(`"${judul}" tidak ada di rak.`);
  const [dihapus] = daftar.splice(i, 1);
  simpanPustaka();
  return { dihapus, sisa: daftar.length };
}

// ============================================================
// #560 NAMA PENA & BIO
// ============================================================
const NAMA_PENA = {
  'sastra lama': ['Ardi Wangsa', 'Sari Puspitaningrum', 'Raden Kertanegara', 'Widya Wulandari', 'Ki Sudarno'],
  fantasi: ['Bayu Aksara', 'Kirana Samudra', 'Garuda Pertiwi', 'Nara Wijaya', 'Sakra Ardana'],
  romansa: ['Laras Kinarasih', 'Dewa Anggara', 'Maya Ayunda', 'Rendra Purnama', 'Anindya Sari'],
  nonfiksi: ['Bimasakti Narasi', 'Data Kurnia', 'Prakarsa Media', 'Sarana Wicara', 'Aksara Data'],
  remaja: ['Nayla Sabila', 'Rafi Andrata', 'Kanya Nadira', 'Zahra Alia', 'Bara Wirawan'],
};

/** @param {{ genre?: string, rand?: () => number }} [o] */
export function namaPena(o = {}) {
  const genre = kunci(o.genre).toLowerCase() || 'fantasi';
  const kunciGenre = Object.keys(NAMA_PENA).find((n) => n.toLowerCase().includes(genre) || genre.includes(n.toLowerCase()));
  const bank = NAMA_PENA[kunciGenre || 'fantasi'];
  const rand = o.rand || Math.random;
  const mulai = Math.floor(rand() * bank.length);
  const daftar = [0, 1, 2, 3, 4].map((i) => bank[(mulai + i) % bank.length]);
  return { teks: `✒️ *Nama Pena (${kunciGenre || genre})*\n${daftar.map((n) => `◉ ${n}`).join('\n')}` };
}

/** @param {{ namaPena?: string, genre?: string, minat?: string }} [d] */
export function bioPenaBuat(d = {}) {
  const nama = kunci(d.namaPena) || 'Aksara';
  const genre = kunci(d.genre) || 'sastra';
  const minat = kunci(d.minat) || 'cerita sehari-hari';
  return {
    teks: `✒️ *Bio Penulis — ${nama}*\n\n*Varian formal:*\n"${nama} menulis ${genre} tentang ${minat}. Percaya kalimat sederhana bisa membawa perubahan besar. Sedang menyusun karya pertama."\n\n*Varian santai:*\n"👋 ${nama} — penulis ${genre}. Suka ${minat} dan kopi pahit. Kalau tidak nulis, ya baca. DM terbuka untuk diskusi buku."`,
  };
}

/** Untuk bantuan integrasi. */
export function sastraBankList() {
  return {
    majas: Object.keys(MAJAS),
    istilah: Object.keys(ISTILAH_SASTRA),
    genre: Object.keys(BUKU_REKOM),
    buku: Object.keys(BUKU_RINGKAS),
  };
}
