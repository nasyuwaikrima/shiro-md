// Dongeng anak lokal (data tanam, tanpa jaringan): cerita pendek yang
// dikirim bertahap per paragraf dengan sesi per chat. Dipakai command
// .dongeng (judul/nomor/acak/lanjut/stop).

export const DONGENG = [
  {
    judul: 'Kancil dan Buaya',
    kategori: 'Fabel',
    paragraf: [
      'Seorang kancil hendak menyeberang sungai lebar. Ia tidak bisa berenang, lalu berpikir cara cerdik. Di tepi sungai, banyak buaya sedang berbaring berjemur.',
      'Kancil berteriak, "Raja menyuruhku menghitung jumlah buaya di sungai ini!" Para buaya bangga dan berbaris dari tepi ke tepi. Kancil melompati punggung mereka sambil membilang satu, dua, tiga.',
      'Saat sampai di seberang, kancil berteriak, "Terima kasih, kalian semua bisa menghitung!" Para buaya sadar tertipu, tetapi kecerdikan kancil tetap jadi pelajaran: akal lebih kuat daripada tenaga.',
    ],
  },
  {
    judul: 'Semut dan Merpati',
    kategori: 'Fabel',
    paragraf: [
      'Seekor semut terhanyut di sungai. Merpati yang melihatnya segera menjatuhkan sehelai daun. Semut merangkak naik dan selamat, lalu mengingat kebaikan itu.',
      'Beberapa hari kemudian, seorang pemburu membidik merpati dengan karet. Semut yang melihatnya segera menggigit kaki pemburu.',
      'Pemburu berteriak dan bidikannya meleset. Merpati terbang selamat. Kebaikan sekecil apa pun akan kembali pada pemberinya.',
    ],
  },
  {
    judul: 'Timun Mas',
    kategori: 'Nusantara',
    paragraf: [
      'Nenek Bok Rondhon dan Bok Ijo menginginkan anak. Mereka menanam timun ajaib dari raksasa. Salah satu timun itu besar sekali, dan dari dalamnya keluar bayi cantik bernama Timun Mas.',
      'Raksasa menagih janji ketika Timun Mas remaja. Bok Ijo memberi empat butir kecil: biji mentimun, jarum, garam, dan udang rebus.',
      'Saat dikejar, Timun Mas melempar biji yang tumbuh jadi kebun raksasa, jarum yang jadi bambu runcing, garam yang jadi laut luas, dan udang yang jadi rawa. Raksasa tenggelam, dan Timun Mas hidup damai.',
    ],
  },
  {
    judul: 'Asal Mula Danau Toba',
    kategori: 'Nusantara',
    paragraf: [
      'Seorang pemancing menangkap ikan emas yang berbicara. Ikan itu ternyata putri kutukan. Pemancing menepati janji merahasiakan asal-usulnya, lalu menikah dan dikaruniai anak bernama Samosir.',
      'Samosir nakal. Ia diberi bekal ikan, dan ketika lapar ia memakannya semua, lalu disuruh mengantar ke ayahnya. Ketika dimarahi, Samosir membentak, "Dasar anak ikan!"',
      'Ayahnya sangat sedih dan berteriak bahwa istrinya melanggar janji. Hujan deras turun tanpa henti hingga daerah itu jadi danau, dan Samosir menjadi pulau di tengahnya. Itulah asal Danau Toba.',
    ],
  },
  {
    judul: 'Malin Kundang',
    kategori: 'Nusantara',
    paragraf: [
      'Malin Kundang anak nelayan miskin dari Sumatera. Ia berlayar mencari rezeki dan berhasil menjadi saudagar kaya dengan kapal besar.',
      'Ketika kembali ke kampung, ibunya yang tua menyambut hangat. Namun Malin malu mengakuinya di depan awak kapal. "Siapa wanita kusut ini?" katanya.',
      'Ibunya berdoa, "Tuhanku, kalau ia anakku, hukumlah ia." Badai datang, kapal hancur, dan Malin berubah menjadi batu. Sampai kini batu Malin Kundang bisa dilihat di Pantai Air Manis.',
    ],
  },
  {
    judul: 'Mengapa Semut Berpunggung Sempit',
    kategori: 'Moral',
    paragraf: [
      'Dahulu, semut dan burung pipit berteman akrab. Semut suka meminjam barang milik pipit, tetapi selalu lupa mengembalikannya.',
      'Suatu hari, pipit meminta ganti rugi. Semut marah dan berkata kasar, sambil meniupkan perutnya semakin besar karena sombong.',
      'Pipit menjatuhkan batu kecil ke perut semut yang menggelembung. Sejak itu, kata orang tua, semut tidak pernah bisa menggelembung lagi, dan punggungnya terlihat sempit sebagai pengingat agar tidak sombong.',
    ],
  },
];

export const DONGENG_SESSION_TTL = 30 * 60_000;

function norm(judul) {
  return String(judul ?? '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}

/** Cari dongeng berdasarkan judul (cocok sebagian) atau nomor 1-based. */
export function resolveDongeng(input) {
  const key = String(input ?? '').trim();
  if (!key) return null;
  if (/^\d+$/.test(key)) {
    const idx = Number(key) - 1;
    return idx >= 0 && idx < DONGENG.length ? DONGENG[idx] : null;
  }
  const target = norm(key);
  return (
    DONGENG.find((d) => norm(d.judul) === target) ||
    DONGENG.find((d) => norm(d.judul).includes(target)) ||
    DONGENG.find((d) => target.includes(norm(d.judul))) ||
    null
  );
}

/**
 * Dongeng acak; rand bisa diinjeksi.
 * @param {() => number} [rand]
 */
export function randomDongeng(rand = Math.random) {
  const idx = Math.max(0, Math.min(DONGENG.length - 1, Math.floor(rand() * DONGENG.length)));
  return DONGENG[idx];
}

/** @type {Map<string, { chat: string, judul: string, index: number, startedAt: number, expiresAt: number }>} */
const sessions = new Map();

/**
 * Mulai sesi baca dongeng untuk chat (index 0 = paragraf pertama tampil).
 * @param {string} chat
 * @param {{ judul: string, now?: number }} opts
 */
export function startDongengSession(chat, { judul, now = Date.now() }) {
  const session = {
    chat,
    judul,
    index: 0,
    startedAt: now,
    expiresAt: now + DONGENG_SESSION_TTL,
  };
  sessions.set(chat, session);
  return { ...session };
}

/**
 * Sesi aktif untuk chat (null bila tidak ada / kedaluwarsa).
 * @param {string} chat
 * @param {number} [now]
 */
export function getDongengSession(chat, now = Date.now()) {
  const session = sessions.get(chat);
  if (!session) return null;
  if (now >= session.expiresAt) {
    sessions.delete(chat);
    return null;
  }
  return session;
}

/** Hapus sesi dongeng chat; return true bila ada yang dihapus. */
export function clearDongengSession(chat) {
  return sessions.delete(chat);
}

/**
 * Ambil paragraf berikutnya: { selesai: false, teks, index } atau
 * { selesai: true } bila cerita sudah tamat. Sesi dihapus saat tamat.
 * @param {string} chat
 * @param {number} now
 */
export function paragrafLanjutan(chat, now = Date.now()) {
  const session = getDongengSession(chat, now);
  if (!session) return null;
  const story = DONGENG.find((d) => d.judul === session.judul);
  if (!story) {
    sessions.delete(chat);
    return null;
  }
  const index = session.index + 1;
  if (index >= story.paragraf.length) {
    sessions.delete(chat);
    return { selesai: true, judul: story.judul, index: -1 };
  }
  session.index = index;
  sessions.set(chat, session);
  return { selesai: false, judul: story.judul, index, teks: story.paragraf[index], total: story.paragraf.length };
}

/**
 * Format satu bab dongeng untuk dikirim.
 * @param {{ judul: string, kategori?: string, paragraf: string[] }} story
 * @param {number} index
 */
export function formatBab(story, index) {
  const total = story.paragraf.length;
  const head = `📖 *${story.judul}*${story.kategori ? ` _(${story.kategori})_` : ''} — bagian ${index + 1}/${total}`;
  const body = story.paragraf[index];
  const lanjut = index + 1 < total ? `\n\n_Lanjut: .dongeng lanjut_` : '\n\n_Tamat. Dongeng lain: .dongeng list_';
  return `${head}\n\n${body}${lanjut}`;
}

export function formatListDongeng() {
  const rows = DONGENG.map(
    (d, i) => `◉ ${i + 1}. ${d.judul} — ${d.kategori} (${d.paragraf.length} bagian)`,
  ).join('\n');
  return `📚 *Dongeng Tersedia*\n${rows}\n\n` +
    'Baca: .dongeng <judul|nomor> · Lanjut: .dongeng lanjut · Acak: .dongeng acak';
}
