// Ringkasan materi pelajaran lokal (data tanam, tanpa jaringan): rangkuman
// poin per topik umum SD/SMP/SMA. Dipakai command .materi / .pelajaran.

export const MATERI = [
  {
    topik: 'fotosintesis',
    jenjang: 'SD/SMP',
    mapel: 'IPA',
    poin: [
      'Fotosintesis = proses tumbuhan hijau membuat makanan sendiri.',
      'Bahan: air (H2O) + karbon dioksida (CO2); butuh cahaya matahari.',
      'Tempat: klorofil di daun (kloroplas).',
      'Hasil: glukosa (makanan) + oksigen (O2).',
      'Rumus umum: 6CO2 + 6H2O + cahaya → C6H12O6 + 6O2.',
    ],
  },
  {
    topik: 'siklus air',
    jenjang: 'SD',
    mapel: 'IPA',
    poin: [
      'Evaporasi: air laut/sungai menguap karena panas matahari.',
      'Kondensasi: uap air naik lalu mengembun jadi awan.',
      'Presipitasi: turun sebagai hujan, salju, atau es.',
      'Infiltrasi: sebagian air meresap ke tanah menjadi air tanah.',
      'Siklus berputar terus dan menjaga ketersediaan air.',
    ],
  },
  {
    topik: 'tata surya',
    jenjang: 'SD/SMP',
    mapel: 'IPA',
    poin: [
      'Tata surya = Matahari + 8 planet + satelit, asteroid, komet.',
      'Urutan planet: Merkurius, Venus, Bumi, Mars, Jupiter, Saturnus, Uranus, Neptunus.',
      'Planet terdekat Matahari: Merkurius; terbesar: Jupiter.',
      'Bumi mengelilingi Matahari = revolusi (365,25 hari); berputar pada poros = rotasi (24 jam).',
      'Bulan adalah satelit alam Bumi.',
    ],
  },
  {
    topik: 'proklamasi',
    jenjang: 'SD/SMP',
    mapel: 'IPS',
    poin: [
      'Proklamasi dibacakan 17 Agustus 1945, Jalan Pegangsaan Timur 56, Jakarta.',
      'Soekarno membacakan teks; Mohammad Hatta mendampingi.',
      'Teks dikarang Soekarno, Hatta, dan Ahmad Soebardjo.',
      'Proklamasi dikibarkan Latief Hendraningrat, diketik Sayuti Melik, dipancarkan oleh Yusuf Ronodipuro.',
      'Latar belakang: kekosongan kekuasaan setelah Jepang menyerah pada Sekutu.',
    ],
  },
  {
    topik: 'perang dunia 2',
    jenjang: 'SMP/SMA',
    mapel: 'IPS',
    poin: [
      'Berlangsung 1939-1945; pihak Sekutu vs Poros.',
      'Sekutu: Inggris, AS, Uni Soviet, dll. Poros: Jerman, Italia, Jepang.',
      'Mulai: Jerman menginvasi Polandia 1 September 1939.',
      'Berakhir di Eropa: Jerman menyerah Mei 1945; di Pasifik: 2 September 1945 (kapal USS Missouri).',
      'Dampak: terbentuknya PBB (1945) dan perubahan peta politik dunia.',
    ],
  },
  {
    topik: 'bangun datar',
    jenjang: 'SD',
    mapel: 'Matematika',
    poin: [
      'Persegi: sisi sama panjang; luas = s × s; keliling = 4 × s.',
      'Persegi panjang: luas = p × l; keliling = 2 × (p + l).',
      'Segitiga: luas = ½ × alas × tinggi.',
      'Lingkaran: luas = πr²; keliling = 2πr (π ≈ 3,14 atau 22/7).',
      'Trapesium: luas = ½ × (a + b) × t.',
    ],
  },
  {
    topik: 'persamaan kuadrat',
    jenjang: 'SMA',
    mapel: 'Matematika',
    poin: [
      'Bentuk umum: ax² + bx + c = 0 dengan a ≠ 0.',
      'Rumus abc: x = (-b ± √(b² - 4ac)) / 2a.',
      'Diskriminan D = b² - 4ac: D > 0 dua akhir berbeda; D = 0 kembar; D < 0 tidak real.',
      'Jumlah akar = -b/a; hasil kali akar = c/a.',
      'Faktorisasi dan melengkapkan kuadrat sempurna juga bisa dipakai.',
    ],
  },
  {
    topik: 'teks eksposisi',
    jenjang: 'SMP/SMA',
    mapel: 'Bahasa',
    poin: [
      'Teks eksposisi memaparkan pendapat penulis disertai argumen.',
      'Struktur: tesis, rangkaian argumen, penegasan ulang.',
      'Ciri kebahasaan: kata penghubung sebab-akibat, kalimat opini, istilah teknis.',
      'Tujuan: meyakinkan pembaca terhadap suatu pandangan.',
      'Contoh tema: pentingnya sarapan, bahaya sampah plastik.',
    ],
  },
  {
    topik: 'hukum newton',
    jenjang: 'SMA',
    mapel: 'IPA',
    poin: [
      'Hukum I (inersia): benda tetap diam/bergerak lurus bila gaya resultan nol.',
      'Hukum II: F = m × a (gaya = massa × percepatan).',
      'Hukum III (aksi-reaksi): gaya aksi muncul reaksi sama besar berlawanan arah.',
      'Satuan gaya: newton (N); massa: kilogram (kg).',
      'Contoh III: roket mendorong gas ke bawah, roket terdorong ke atas.',
    ],
  },
  {
    topik: 'sistem pencernaan',
    jenjang: 'SMP',
    mapel: 'IPA',
    poin: [
      'Jalur makanan: mulut → kerongkongan → lambung → usus halus → usus besar.',
      'Pencernaan mekanis: mengunyah dan gerak peristaltik.',
      'Pencernaan kimiawi: enzim memecah makanan (amilase, pepsin, lipase).',
      'Penyerapan zat gizi terjadi di usus halus (vili).',
      'Usus besar menyerap air dan membentuk feses.',
    ],
  },
];

function norm(topik) {
  return String(topik ?? '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}

/** Cari materi berdasarkan topik (kata kunci sebagian) atau nomor 1-based. */
export function resolveMateri(input) {
  const key = String(input ?? '').trim();
  if (!key) return null;
  if (/^\d+$/.test(key)) {
    const idx = Number(key) - 1;
    return idx >= 0 && idx < MATERI.length ? MATERI[idx] : null;
  }
  const target = norm(key);
  return (
    MATERI.find((m) => norm(m.topik) === target) ||
    MATERI.find((m) => norm(m.topik).includes(target) || target.includes(norm(m.topik))) ||
    null
  );
}

export function formatListMateri() {
  const rows = MATERI.map(
    (m, i) => `◉ ${i + 1}. ${m.topik} — ${m.mapel} (${m.jenjang})`,
  ).join('\n');
  return `📚 *Materi Tersedia*\n${rows}\n\nBaca: .materi <topik|nomor>`;
}

/** Format rangkuman materi untuk balasan chat. */
export function formatMateri(item) {
  if (!item) return '';
  const poin = item.poin.map((p, i) => `${i + 1}. ${p}`).join('\n');
  return (
    `📚 *${item.topik}* — ${item.mapel} (${item.jenjang})\n\n${poin}\n\n` +
    '_Rangkuman ringkas — pelajari buku untuk detail lengkap._'
  );
}
