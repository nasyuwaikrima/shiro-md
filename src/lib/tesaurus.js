// Kamus sinonim & antonim lokal (data tanam, tanpa jaringan): bank kata
// umum beserta sinonim, antonim, dan contoh. Dipakai command .sinonim,
// .antonim, dan .tesaurus.

export const TESAURUS = [
  { kata: 'rajin', sinonim: ['tekun', 'giat'], antonim: ['malas'], contoh: 'Ia anak yang rajin belajar.' },
  { kata: 'malas', sinonim: ['enggan', 'berat hati'], antonim: ['rajin', 'giat'], contoh: 'Jangan malas membersihkan kamar.' },
  { kata: 'pintar', sinonim: ['cerdas', 'pandai', 'cerdik'], antonim: ['bodoh', 'dungu'], contoh: 'Murid itu pintar matematika.' },
  { kata: 'bodoh', sinonim: ['dungu', 'tolol'], antonim: ['pintar', 'cerdas'], contoh: 'Perbuatan itu sungguh bodoh.' },
  { kata: 'besar', sinonim: ['raya', 'agung', 'luas'], antonim: ['kecil', 'mungil'], contoh: 'Ada gajah berbadan besar.' },
  { kata: 'kecil', sinonim: ['mungil', 'mini'], antonim: ['besar', 'raksasa'], contoh: 'Kucing itu berbadan kecil.' },
  { kata: 'tinggi', sinonim: ['menjulang', 'junjung'], antonim: ['rendah', 'pendek'], contoh: 'Menara itu sangat tinggi.' },
  { kata: 'rendah', sinonim: ['dangkal', 'lumpuh (suara)'], antonim: ['tinggi', 'menjulang'], contoh: 'Suaranya pelan dan rendah.' },
  { kata: 'cepat', sinonim: ['kencang', 'gesit', 'sigap'], antonim: ['lambat', 'pelan'], contoh: 'Kereta itu berjalan cepat.' },
  { kata: 'lambat', sinonim: ['perlahan', 'lola'], antonim: ['cepat', 'gesit'], contoh: 'Internet di sini lambat sekali.' },
  { kata: 'baik', sinonim: ['elok', 'mulia', 'manis'], antonim: ['buruk', 'jahat'], contoh: 'Ia orang yang baik hati.' },
  { kata: 'buruk', sinonim: ['jelek', 'hina'], antonim: ['baik', 'elok'], contoh: 'Kabar itu ternyata buruk.' },
  { kata: 'cantik', sinonim: ['ayu', 'elok', 'menawan'], antonim: ['jelek', 'buruk rupa'], contoh: 'Bunga itu cantik sekali.' },
  { kata: 'gembira', sinonim: ['riang', 'senang', 'sukacita'], antonim: ['sedih', 'duka'], contoh: 'Anak-anak terlihat gembira.' },
  { kata: 'sedih', sinonim: ['duka', 'nestapa', 'pilu'], antonim: ['gembira', 'riang'], contoh: 'Ia sedih mendengar kabar itu.' },
  { kata: 'marah', sinonim: ['geram', 'murka'], antonim: ['tenang', 'sabar'], contoh: 'Ayah marah karena ujian kusut.' },
  { kata: 'tenang', sinonim: ['tentrem', 'damai', 'ayem'], antonim: ['gelisah', 'panik'], contoh: 'Laut terlihat tenang pagi ini.' },
  { kata: 'kaya', sinonim: ['makmur', 'berharta'], antonim: ['miskin', 'fakir'], contoh: 'Ia kaya akan ilmu.' },
  { kata: 'miskin', sinonim: ['fakir', 'susah'], antonim: ['kaya', 'makmur'], contoh: 'Ia miskin tetapi suka berbagi.' },
  { kata: 'kuat', sinonim: ['gagah', 'perkasa', 'kokoh'], antonim: ['lemah', 'ringkih'], contoh: 'Talinya kuat menahan beban.' },
  { kata: 'lemah', sinonim: ['layu', 'ringkih'], antonim: ['kuat', 'perkasa'], contoh: 'Badannya lemah setelah sakit.' },
  { kata: 'jauh', sinonim: ['terpencil', 'rancu (jauh)'], antonim: ['dekat', 'berdekatan'], contoh: 'Rumahku jauh dari sekolah.' },
  { kata: 'dekat', sinonim: ['bersebelahan', 'tanggung'], antonim: ['jauh'], contoh: 'Warung itu dekat dengan masjid.' },
  { kata: 'panas', sinonim: ['hangat', 'membakar'], antonim: ['dingin', 'sejuk'], contoh: 'Kopi ini masih panas.' },
  { kata: 'dingin', sinonim: ['sejuk', 'adem'], antonim: ['panas', 'hangat'], contoh: 'Air dingin menyegarkan.' },
  { kata: 'terang', sinonim: ['cerah', 'menyala'], antonim: ['gelap', 'remang'], contoh: 'Ruangan itu terang sekali.' },
  { kata: 'gelap', sinonim: ['pekat', 'remang'], antonim: ['terang', 'cerah'], contoh: 'Langit mulai gelap.' },
  { kata: 'mulia', sinonim: ['agung', 'terhormat', 'luhur'], antonim: ['hina', 'rendah'], contoh: 'Itu perbuatan yang mulia.' },
  { kata: 'berani', sinonim: ['pemberani', 'nekat', 'gagah'], antonim: ['penakut', 'gentar'], contoh: 'Ia berani membela temannya.' },
  { kata: 'penakut', sinonim: ['gentar', 'cemas'], antonim: ['berani', 'pemberani'], contoh: 'Jangan penakut, coba lagi.' },
  { kata: 'rahasia', sinonim: ['tersembunyi', 'gaib'], antonim: ['terbuka', 'umum'], contoh: 'Itu rahasia antara kami.' },
  { kata: 'terbuka', sinonim: ['jelas', 'nyata'], antonim: ['rahasia', 'tertutup'], contoh: 'Ia orang yang terbuka.' },
  { kata: 'sibuk', sinonim: ['ramai (kesibukan)', 'tak henti'], antonim: ['lowong', 'santai'], contoh: 'Ia sibuk menyiapkan laporan.' },
  { kata: 'santai', sinonim: ['rileks', 'enteng'], antonim: ['sibuk', 'tegang'], contoh: 'Akhir pekan ini kami santai saja.' },
  { kata: 'tegas', sinonim: ['lugas', 'pasti'], antonim: ['ragu', 'bimbang'], contoh: 'Jawabannya tegas dan jelas.' },
  { kata: 'ragu', sinonim: ['bimbang', 'dua pikir'], antonim: ['yakin', 'percaya'], contoh: 'Ia ragu memilih jawaban.' },
  { kata: 'yakin', sinonim: ['percaya', 'positif'], antonim: ['ragu', 'curiga'], contoh: 'Aku yakin kamu bisa.' },
  { kata: 'bersih', sinonim: ['suci', 'cermat'], antonim: ['kotor', 'cemar'], contoh: 'Kelas kami selalu bersih.' },
  { kata: 'kotor', sinonim: ['cemar', 'kumuh'], antonim: ['bersih', 'suci'], contoh: 'Jangan buang sampah sembarangan.' },
  { kata: 'penuh', sinonim: ['sesak', 'melimpah'], antonim: ['kosong', 'lowong'], contoh: 'Bus penuh penumpang.' },
  { kata: 'kosong', sinonim: ['hampa', 'lowong'], antonim: ['penuh', 'sesak'], contoh: 'Kursi itu masih kosong.' },
];

function norm(kata) {
  return String(kata ?? '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}

/** Cari entri tesaurus; cocokkan kata, sinonim, atau antonim. */
export function cariTesaurus(kata) {
  const target = norm(kata);
  if (!target) return null;
  const langsung = TESAURUS.find((e) => norm(e.kata) === target);
  if (langsung) return { ...langsung, cocok: 'kata' };
  const viaSinonim = TESAURUS.find((e) => e.sinonim.some((s) => norm(s) === target));
  if (viaSinonim) return { ...viaSinonim, cocok: 'sinonim' };
  const viaAntonim = TESAURUS.find((e) => e.antonim.some((s) => norm(s) === target));
  if (viaAntonim) return { ...viaAntonim, cocok: 'antonim' };
  return null;
}

/** Saran kata lain di bank yang diawali huruf sama (untuk "tidak ditemukan"). */
export function saranTesaurus(kata, limit = 5) {
  const target = norm(kata);
  if (!target) return [];
  return TESAURUS.filter((e) => norm(e.kata).startsWith(target[0]))
    .slice(0, Math.max(1, Math.min(10, Number(limit) || 5)))
    .map((e) => e.kata);
}

export function formatTesaurus(entry, { fokus = 'semua' } = {}) {
  if (!entry) return '';
  const parts = [];
  if (fokus === 'sinonim') {
    parts.push(`🔁 *Sinonim "${entry.kata}"*: ${entry.sinonim.join(', ') || '-'}`);
    if (entry.antonim.length) parts.push(`↔️ *Antonim*: ${entry.antonim.join(', ')}`);
  } else if (fokus === 'antonim') {
    parts.push(`↔️ *Antonim "${entry.kata}"*: ${entry.antonim.join(', ') || '-'}`);
    if (entry.sinonim.length) parts.push(`🔁 *Sinonim*: ${entry.sinonim.join(', ')}`);
  } else {
    parts.push(`📖 *${entry.kata}*`);
    parts.push(`🔁 Sinonim: ${entry.sinonim.join(', ') || '-'}`);
    parts.push(`↔️ Antonim: ${entry.antonim.join(', ') || '-'}`);
  }
  if (entry.contoh) parts.push(`💬 Contoh: ${entry.contoh}`);
  return parts.join('\n');
}
