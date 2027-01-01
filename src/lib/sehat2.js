// Fitur kesehatan lanjutan (data tanam, tanpa jaringan): 1RM & progres beban,
// tantangan olahraga per chat (in-memory Map), rencana makan mingguan, info
// obat umum, IMT anak, panduan tidur, alergi, dan zona detak jantung. Semua
// edukasi umum, bukan diagnosis; kondisi serius tetap ke dokter/IGD.
// Dipakai command .1rm, .tantangan, .mealkalori, .obat, .imtanak, .tidur,
// .alergi, dan .zona.

const DAY_MS = 86_400_000;

/** @param {number} nilai */
const bulat1 = (nilai) => Number(nilai.toFixed(1));
/** @param {number} nilai */
const bulat2 = (nilai) => Number(nilai.toFixed(2));
const angka = (nilai) => Number(nilai).toLocaleString('id-ID', { maximumFractionDigits: 2 });

/** @param {unknown} nilai @param {string} nama @param {number} min @param {number} max @param {{ bulat?: boolean }} [opts] @returns {number} */
function cekRentang(nilai, nama, min, max, { bulat = false } = {}) {
  let n = Number(nilai);
  if (!Number.isFinite(n) || n < min || n > max) throw new Error(`${nama} harus angka ${angka(min)}-${angka(max)}.`);
  if (bulat) n = Math.round(n);
  return n;
}

/** Untuk pencocokan jenis/kata kunci tanpa pemisah. @param {unknown} teks */
function norm(teks) {
  return String(teks ?? '').toLowerCase().replace(/[^a-z0-9]+/g, '').trim();
}

/** Untuk pencarian substring nama (spasi dipertahankan). @param {unknown} teks */
function normSpasi(teks) {
  return String(teks ?? '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}

// --- #253 1RM & progres beban ---

/** Chart latihan kekuatan yang umum diajarkan (estimasi repetisi maksimal). */
/** @type {Array<{ persen: number, repetisi: number }>} */
export const TABEL_PERSEN_1RM = [
  { persen: 95, repetisi: 2 }, { persen: 90, repetisi: 4 }, { persen: 80, repetisi: 8 },
  { persen: 70, repetisi: 12 }, { persen: 60, repetisi: 16 },
];

/** Estimasi 1RM dengan tiga formula klasik + rata-rata + tabel persen; paling akurat untuk repetisi 1-10. */
/** @param {{ berat?: unknown, repetisi?: unknown }} p berat kg (1-500), repetisi (1-15)
 * @returns {{ berat: number, repetisi: number, epley: number, brzycki: number, lombardi: number, rataRata: number, tabel: Array<{ persen: number, repetisi: number, beban: number }> }} */
export function hitung1rm({ berat, repetisi } = {}) {
  const b = cekRentang(berat, 'Berat beban', 1, 500);
  const r = cekRentang(repetisi, 'Repetisi', 1, 15, { bulat: true });
  const epley = b * (1 + r / 30);
  const brzycki = (b * 36) / (37 - r);
  const lombardi = b * Math.pow(r, 0.1);
  const rata = (epley + brzycki + lombardi) / 3;
  return {
    berat: b, repetisi: r,
    epley: bulat2(epley), brzycki: bulat2(brzycki), lombardi: bulat2(lombardi), rataRata: bulat2(rata),
    tabel: TABEL_PERSEN_1RM.map((t) => ({ ...t, beban: bulat2((rata * t.persen) / 100) })),
  };
}

/** Program progresif: target 1RM naik 2,5% per minggu; beban latihan 70% dari target minggu itu (piringan 1,25 kg). */
/** @param {{ '1rmSekarang'?: unknown, rm1Sekarang?: unknown, minggu?: unknown }} [p]
 * @returns {{ rm: number, minggu: number, kenaikanPersenPerMinggu: number, program: Array<{ minggu: number, target1rm: number, bebanLatihan: number, repetisi: string }>, catatan: string }} */
export function progresBeban(p = {}) {
  const masukan = p ?? {};
  const rm = cekRentang(masukan['1rmSekarang'] ?? masukan.rm1Sekarang, '1RM sekarang', 1, 500);
  const minggu = cekRentang(masukan.minggu ?? 4, 'Minggu', 1, 12, { bulat: true });
  const program = [];
  for (let i = 0; i < minggu; i++) {
    const target = rm * Math.pow(1.025, i);
    program.push({
      minggu: i + 1, target1rm: bulat2(target),
      bebanLatihan: Math.round((target * 0.7) / 1.25) * 1.25, repetisi: '4 set × 6-8 repetisi',
    });
  }
  return {
    rm: bulat2(rm), minggu, kenaikanPersenPerMinggu: 2.5, program,
    catatan: 'Beban latihan = 70% target 1RM minggu itu (dibulatkan ke piringan 1,25 kg). Bila target repetisi gagal 2 minggu berturut-turut, turunkan beban 5% lalu naik lagi perlahan.',
  };
}

/** @param {ReturnType<typeof hitung1rm>|null} hasil @returns {string} */
export function format1rm(hasil) {
  if (!hasil) return '';
  return [
    '🏋️ *Estimasi 1RM*', '',
    `◉ Input : ${angka(hasil.berat)} kg × ${hasil.repetisi} repetisi`,
    `◉ Epley : ${angka(hasil.epley)} kg`, `◉ Brzycki : ${angka(hasil.brzycki)} kg`,
    `◉ Lombardi : ${angka(hasil.lombardi)} kg`, `◉ Rata-rata : ${angka(hasil.rataRata)} kg`,
    '', '*Tabel persen (beban → estimasi repetisi):*',
    ...hasil.tabel.map((t) => `◉ ${t.persen}% = ${angka(t.beban)} kg (±${t.repetisi}×)`),
    '', '_Paling akurat untuk repetisi 1-10; utamakan teknik yang benar._',
  ].join('\n');
}

/** @param {ReturnType<typeof progresBeban>|null} hasil @returns {string} */
export function formatProgresBeban(hasil) {
  if (!hasil) return '';
  return [
    `📈 *Program Progresif ${hasil.minggu} Minggu* (1RM ${angka(hasil.rm)} kg)`, '',
    ...hasil.program.map(
      (m) => `◉ Minggu ${m.minggu} : target 1RM ${angka(m.target1rm)} kg — latihan ${angka(m.bebanLatihan)} kg (${m.repetisi})`,
    ),
    '', `_${hasil.catatan}_`,
  ].join('\n');
}

// --- #254 tantangan push-up/sit-up/plank per chat (in-memory) ---

/** @typedef {'pushup'|'situp'|'plank'} JenisTantangan */

/** @type {Record<JenisTantangan, { label: string, unit: string }>} */
export const TANTANGAN_JENIS = {
  pushup: { label: 'Push-up', unit: 'repetisi' },
  situp: { label: 'Sit-up', unit: 'repetisi' },
  plank: { label: 'Plank', unit: 'detik' },
};

/** Sesi tantangan per chat: total gabungan, per peserta, dan tanggal catatan. */
/** @type {Map<string, { jenis: JenisTantangan, label: string, unit: string, target: number, hari: number, total: number, peserta: Map<number, number>, tanggal: Set<string>, mulai: number }>} */
const tantanganMap = new Map();

/** @param {unknown} jenis @returns {JenisTantangan|null} */
function resolveJenisTantangan(jenis) {
  const k = norm(jenis);
  return k === 'pushup' || k === 'push' ? 'pushup' : k === 'situp' || k === 'sit' ? 'situp' : k === 'plank' ? 'plank' : null;
}

/** @param {unknown} waktu @returns {string} tanggal ISO UTC */
function keIsoHari(waktu) {
  const t = Number(waktu);
  if (!Number.isFinite(t)) throw new Error('Waktu harus angka timestamp.');
  return new Date(t).toISOString().slice(0, 10);
}

/** Streak = rentetan hari berurutan berakhir di catatan terakhir. */
/** @param {Set<string>} tanggalSet @returns {number} */
function hitungStreak(tanggalSet) {
  const urut = [...tanggalSet].sort();
  if (urut.length === 0) return 0;
  let streak = 1;
  for (let i = urut.length - 1; i > 0; i--) {
    const kemarin = new Date(new Date(`${urut[i]}T00:00:00Z`).getTime() - DAY_MS).toISOString().slice(0, 10);
    if (kemarin === urut[i - 1]) streak += 1;
    else break;
  }
  return streak;
}

/** Mulai tantangan baru; satu tantangan aktif per chat. */
/** @param {string} chatId @param {unknown} jenis 'pushup'|'situp'|'plank' @param {unknown} target 10-100000 @param {{ hari?: unknown, now?: number }} [opts] @returns {{ jenis: JenisTantangan, label: string, unit: string, target: number, hari: number, total: number, peserta: Array<{ nomor: number, total: number }>, hariAktif: number }} */
export function tantanganMulai(chatId, jenis, target, { hari = 7, now = Date.now() } = {}) {
  const id = String(chatId ?? '').trim();
  if (!id) throw new Error('Chat ID wajib diisi.');
  if (tantanganMap.has(id)) throw new Error('Masih ada tantangan aktif di chat ini. Selesaikan targetnya dulu atau cek .tantangan status.');
  const kunci = resolveJenisTantangan(jenis);
  if (!kunci) throw new Error(`Jenis tantangan "${String(jenis ?? '')}" tidak dikenal. Pilihan: pushup, situp, plank.`);
  const t = cekRentang(target, 'Target', 10, 100000, { bulat: true });
  const h = cekRentang(hari, 'Durasi hari', 1, 90, { bulat: true });
  keIsoHari(now);
  const { label, unit } = TANTANGAN_JENIS[kunci];
  tantanganMap.set(id, {
    jenis: kunci, label, unit, target: t, hari: h,
    total: 0, peserta: new Map(), tanggal: new Set(), mulai: Number(now),
  });
  return { jenis: kunci, label, unit, target: t, hari: h, total: 0, peserta: [], hariAktif: 0 };
}

/** Catat kontribusi peserta (nomor); selesai otomatis saat total gabungan mencapai target. */
/** @param {string} chatId @param {unknown} nomor nomor peserta (1-500) @param {unknown} jumlah 1-100000 (repetisi/detik) @param {{ now?: number }} [opts] @returns {{ jenis: JenisTantangan, label: string, unit: string, target: number, nomor: number, totalNomor: number, total: number, sisa: number, streak: number, hariAktif: number, selesai: boolean }} */
export function tantanganCatat(chatId, nomor, jumlah, { now = Date.now() } = {}) {
  const sesi = tantanganMap.get(String(chatId ?? ''));
  if (!sesi) throw new Error('Tidak ada tantangan aktif di chat ini. Mulai dengan .tantangan mulai <jenis> <target>.');
  const n = cekRentang(nomor, 'Nomor peserta', 1, 500, { bulat: true });
  const j = cekRentang(jumlah, 'Jumlah', 1, 100000, { bulat: true });
  sesi.total += j;
  sesi.peserta.set(n, (sesi.peserta.get(n) ?? 0) + j);
  sesi.tanggal.add(keIsoHari(now));
  const selesai = sesi.total >= sesi.target;
  const hasil = {
    jenis: sesi.jenis, label: sesi.label, unit: sesi.unit, target: sesi.target, nomor: n, totalNomor: sesi.peserta.get(n) ?? 0,
    total: sesi.total, sisa: Math.max(0, sesi.target - sesi.total), streak: hitungStreak(sesi.tanggal), hariAktif: sesi.tanggal.size, selesai,
  };
  if (selesai) tantanganMap.delete(String(chatId));
  return hasil;
}

/** Tantangan aktif chat (null bila tidak ada). */
/** @param {string} chatId @returns {{ jenis: JenisTantangan, label: string, unit: string, target: number, hari: number, total: number, sisa: number, peserta: Array<{ nomor: number, total: number }>, hariAktif: number, streak: number, mulai: number } | null} */
export function tantanganAktif(chatId) {
  const sesi = tantanganMap.get(String(chatId ?? ''));
  if (!sesi) return null;
  return {
    jenis: sesi.jenis, label: sesi.label, unit: sesi.unit, target: sesi.target, hari: sesi.hari, total: sesi.total,
    sisa: Math.max(0, sesi.target - sesi.total), hariAktif: sesi.tanggal.size, streak: hitungStreak(sesi.tanggal), mulai: sesi.mulai,
    peserta: [...sesi.peserta.entries()].map(([nomor, total]) => ({ nomor, total })).sort((a, b) => a.nomor - b.nomor),
  };
}

/** @param {ReturnType<typeof tantanganAktif>} sesi @param {{ now?: number }} [opts] @returns {string} */
export function formatTantangan(sesi, { now = Date.now() } = {}) {
  if (!sesi) return 'Tidak ada tantangan aktif. Mulai dengan .tantangan mulai <jenis> <target>.';
  const sisaHari = Math.max(0, sesi.hari - Math.floor((Number(now) - sesi.mulai) / DAY_MS));
  const peserta = sesi.peserta.map((p) => `P${p.nomor}: ${angka(p.total)}`).join(', ') || 'belum ada';
  return [
    `💪 *Tantangan ${sesi.label}*`, '',
    `◉ Target : ${angka(sesi.target)} ${sesi.unit} dalam ${sesi.hari} hari`,
    `◉ Total : ${angka(sesi.total)} ${sesi.unit} — sisa ${angka(sesi.sisa)}`,
    `◉ Peserta : ${peserta}`,
    `◉ Hari aktif : ${sesi.hariAktif} — streak ${sesi.streak} hari`,
    `◉ Sisa waktu : ±${sisaHari} hari`, '',
    '_Bila punya kondisi kesehatan tertentu, konsultasikan program olahraga ke tenaga medis._',
  ].join('\n');
}

/** Ringkasan tantangan chat dalam bentuk pesan. */
/** @param {string} chatId @param {{ now?: number }} [opts] @returns {string} */
export function tantanganStatus(chatId, opts = {}) {
  return formatTantangan(tantanganAktif(chatId), opts);
}

// --- #255 rencana makan mingguan ---

/** @typedef {{ nama: string, kalori: number, kategori: 'pagi'|'siang'|'malam', hemat?: boolean }} MenuMakan */

/** @type {MenuMakan[]} Kalori per 1 porsi (pembulatan umum makanan Indonesia). */
export const BANK_MEAL = [
  { nama: 'bubur ayam', kalori: 300, kategori: 'pagi', hemat: true }, { nama: 'roti bakar selai kacang', kalori: 280, kategori: 'pagi', hemat: true },
  { nama: 'telur dadar + nasi', kalori: 350, kategori: 'pagi', hemat: true }, { nama: 'nasi uduk porsi kecil', kalori: 400, kategori: 'pagi', hemat: true },
  { nama: 'oatmeal susu + pisang', kalori: 320, kategori: 'pagi', hemat: true }, { nama: 'nasi goreng', kalori: 450, kategori: 'pagi' },
  { nama: 'sandwich telur keju', kalori: 420, kategori: 'pagi' },
  { nama: 'nasi + ayam goreng', kalori: 650, kategori: 'siang', hemat: true }, { nama: 'nasi + tempe goreng + sayur', kalori: 550, kategori: 'siang', hemat: true },
  { nama: 'nasi + ikan kembung bakar', kalori: 520, kategori: 'siang', hemat: true }, { nama: 'nasi + telur balado', kalori: 580, kategori: 'siang', hemat: true },
  { nama: 'nasi + tahu + sayur asem', kalori: 500, kategori: 'siang', hemat: true }, { nama: 'nasi + ayam bakar sambal', kalori: 600, kategori: 'siang' },
  { nama: 'nasi + rendang', kalori: 750, kategori: 'siang' }, { nama: 'nasi + ikan nila goreng', kalori: 640, kategori: 'siang' },
  { nama: 'nasi + sayur sop + tahu', kalori: 420, kategori: 'malam', hemat: true }, { nama: 'mi kuah sayur + telur', kalori: 480, kategori: 'malam', hemat: true },
  { nama: 'nasi + tempe bacem + tumis', kalori: 460, kategori: 'malam', hemat: true }, { nama: 'nasi + ikan lele goreng', kalori: 590, kategori: 'malam' },
  { nama: 'nasi + tumis kangkung + telur', kalori: 470, kategori: 'malam' },
];

/** @type {Array<{ waktu: string, kategori: 'pagi'|'siang'|'malam', share: number }>} */
const SLOT_MEAL = [
  { waktu: 'Pagi', kategori: 'pagi', share: 0.25 },
  { waktu: 'Siang', kategori: 'siang', share: 0.4 },
  { waktu: 'Malam', kategori: 'malam', share: 0.35 },
];

/** @typedef {{ menu: MenuMakan, porsi: number }} SlotMakan */

/** Rencana makan 7 hari × 3 makan mendekati target (±10%); deterministik, menu berputar per hari. */
/** @param {{ targetKalori?: unknown, gaya?: unknown }} p target 1200-4000, gaya 'hemat'|'standar'
 * @returns {{ targetKalori: number, gaya: string, rataRata: number, hari: Array<{ hari: number, total: number, selisihPersen: number, makan: Array<{ waktu: string, nama: string, porsi: number, kalori: number }> }> }} */
export function mealKalori({ targetKalori, gaya = 'standar' } = {}) {
  const target = cekRentang(targetKalori, 'Target kalori', 1200, 4000);
  const g = String(gaya ?? '').trim().toLowerCase();
  if (g !== 'hemat' && g !== 'standar') throw new Error(`Gaya "${String(gaya ?? '')}" tidak dikenal. Pilihan: hemat, standar.`);
  const pool = BANK_MEAL.filter((m) => g === 'standar' || m.hemat);
  const hariList = [];
  for (let d = 0; d < 7; d++) {
    /** @type {SlotMakan[]} */
    const makan = SLOT_MEAL.map((slot, s) => {
      const slotTarget = target * slot.share;
      const kategori = pool.filter((m) => m.kategori === slot.kategori);
      const kandidat = kategori.filter((m) => m.kalori >= slotTarget / 3 && m.kalori <= slotTarget * 3);
      const menu = kandidat.length > 0
        ? kandidat[(d + s) % kandidat.length]
        : kategori.reduce((a, b) => (Math.abs(b.kalori - slotTarget) < Math.abs(a.kalori - slotTarget) ? b : a));
      const porsi = Math.round(Math.min(3, Math.max(0.5, slotTarget / menu.kalori)) * 20) / 20;
      return { menu, porsi };
    });
    // Koreksi porsi bertahap (langkah 0,05) agar total harian dekat target.
    for (let guard = 0; guard < 100; guard++) {
      const total = makan.reduce((t, x) => t + x.menu.kalori * x.porsi, 0);
      const err = Math.abs(total - target);
      if (err <= target * 0.03) break;
      /** @type {{ i: number, porsi: number, err: number } | null} */
      let terbaik = null;
      const arah = total < target ? 0.05 : -0.05;
      for (let i = 0; i < makan.length; i++) {
        const porsiBaru = Math.round((makan[i].porsi + arah) * 20) / 20;
        if (porsiBaru < 0.5 || porsiBaru > 3) continue;
        const errBaru = Math.abs(total + makan[i].menu.kalori * (porsiBaru - makan[i].porsi) - target);
        if (errBaru < err && (!terbaik || errBaru < terbaik.err)) terbaik = { i, porsi: porsiBaru, err: errBaru };
      }
      if (!terbaik) break;
      makan[terbaik.i].porsi = terbaik.porsi;
    }
    const makanFix = makan.map((x, s) => ({ waktu: SLOT_MEAL[s].waktu, nama: x.menu.nama, porsi: bulat2(x.porsi), kalori: Math.round(x.menu.kalori * x.porsi) }));
    const total = makanFix.reduce((t, x) => t + x.kalori, 0);
    hariList.push({ hari: d + 1, total, selisihPersen: bulat1(((total - target) / target) * 100), makan: makanFix });
  }
  if (hariList.some((h) => Math.abs(h.total - target) > target * 0.1)) {
    throw new Error('Gagal menyusun rencana dalam toleransi ±10%. Coba target kalori lain.');
  }
  const rataRata = Math.round(hariList.reduce((t, h) => t + h.total, 0) / hariList.length);
  return { targetKalori: target, gaya: g, rataRata, hari: hariList };
}

/** @param {ReturnType<typeof mealKalori>|null} hasil @returns {string} */
export function formatMealKalori(hasil) {
  if (!hasil) return '';
  const baris = [`🍽️ *Rencana Makan Seminggu* (target ±${angka(hasil.targetKalori)} kkal, ${hasil.gaya})`, ''];
  for (const h of hasil.hari) {
    baris.push(`*Hari ${h.hari}* — ${angka(h.total)} kkal (${h.selisihPersen >= 0 ? '+' : ''}${angka(h.selisihPersen)}%)`);
    for (const m of h.makan) baris.push(`◉ ${m.waktu} : ${m.nama} ±${angka(m.porsi)} porsi = ${angka(m.kalori)} kkal`);
  }
  baris.push('', `◉ Rata-rata harian : ${angka(hasil.rataRata)} kkal`, '', '_Kalori pembulatan umum; sesuaikan porsi dengan bahan dan kebutuhan pribadi._');
  return baris.join('\n');
}

// --- #256 info obat umum ---

/** @typedef {{ obat: string, untuk: string, efekSamping: string[], janganDengan: string[], catatan: string }} InfoObat */

/** Nama lain yang tidak bisa dicakup nama utama. */
/** @type {Record<string, string[]>} */
const OBAT_ALIAS = { paracetamol: ['parasetamol'] };

/** @type {InfoObat[]} */
export const BANK_OBAT = [
  { obat: 'paracetamol', untuk: 'Demam & nyeri ringan-sedang (kepala, gigi, haid, otot).', efekSamping: ['mual', 'ruam (jarang)', 'kerusakan hati bila overdosis atau dicampur alkohol'], janganDengan: ['alkohol', 'obat lain bermuatan paracetamol (obat flu/sirup kombinasi) tanpa hitung total dosis'], catatan: 'Maksimal dewasa sehat 4.000 mg/hari; lebih rendah bila lansia atau gangguan hati.' },
  { obat: 'ibuprofen', untuk: 'Nyeri, radang, dan demam (NSAID).', efekSamping: ['nyeri & mual lambung', 'maag kambuh', 'retensi cairan dan beban ginjal bila berlebihan'], janganDengan: ['alkohol', 'NSAID lain atau obat pengencer darah tanpa arahan dokter', 'kondisi maag aktif dan gangguan ginjal berat'], catatan: 'Minum setelah makan; hati-hati pada penderita asma.' },
  { obat: 'asam mefenamat', untuk: 'Nyeri haid, gigi, dan otot (NSAID).', efekSamping: ['nyeri lambung', 'diare', 'pusing'], janganDengan: ['maag aktif', 'obat pengencer darah tanpa arahan dokter'], catatan: 'Umumnya maksimal 7 hari tanpa saran dokter; minum setelah makan.' },
  { obat: 'amoxicillin', untuk: 'Antibiotik infeksi bakteri (tenggorokan, telinga, gigi, saluran kencing).', efekSamping: ['diare', 'mual', 'ruam alergi'], janganDengan: ['riwayat alergi penisilin', 'efek pil KB bisa berkurang — pakai kontrasepsi cadangan'], catatan: 'Habiskan sesuai resep meski sudah membaik; tidak berguna untuk flu/virus.' },
  { obat: 'cetirizine', untuk: 'Alergi: rinitis, biduran, gatal-gatal.', efekSamping: ['kantuk ringan', 'mulut kering', 'sakit kepala'], janganDengan: ['alkohol & obat penenang', 'sesuaikan dosis bila gangguan ginjal'], catatan: 'Bila harus kerja atau bertugas siang hari, pertimbangkan loratadine.' },
  { obat: 'loratadine', untuk: 'Alergi: bersin, hidung tersumbat, gatal; lebih sedikit kantuk.', efekSamping: ['sakit kepala ringan', 'mulut kering', 'kelelahan ringan'], janganDengan: ['alkohol berlebih', 'hati-hati bila gangguan hati berat'], catatan: 'Pilihan bila harus aktif atau berkendara.' },
  { obat: 'klorfeniramin (CTM)', untuk: 'Alergi & flu pilek (antihistamin generasi pertama).', efekSamping: ['kantuk berat', 'mulut kering', 'penglihatan kabur'], janganDengan: ['alkohol & obat tidur', 'mengemudi atau kerja mesin setelah minum'], catatan: 'Sering tercampur di obat flu — hitung total agar dosis tidak dobel.' },
  { obat: 'dekstrometorfan (dextromethorphan)', untuk: 'Peredam batuk kering tanpa dahak.', efekSamping: ['kantuk ringan', 'mual', 'overdosis: gelisah/halusinasi'], janganDengan: ['alkohol', 'obat depresi tipe SSRI/MAOI tanpa arahan dokter'], catatan: 'Bukan untuk batuk berdahak; jangan diberikan ke balita tanpa saran dokter.' },
  { obat: 'ranitidine', untuk: 'Dulu umum untuk maag & asam lambung berlebih.', efekSamping: ['sakit kepala', 'sembelit atau diare'], janganDengan: ['interaksi umumnya ringan, tetap laporkan obat rutin ke apoteker'], catatan: 'Sudah ditarik dari peredaran di banyak negara (kotoran NDMA); tanyakan alternatif famotidin/omeprazol.' },
  { obat: 'omeprazole', untuk: 'Maag, GERD, penurunan produksi asam lambung (PPI).', efekSamping: ['sakit kepala', 'diare/sembelit', 'kurang B12-magnesium bila jangka panjang'], janganDengan: ['konsultasi bila rutin memakai clopidogrel'], catatan: 'Minum 30-60 menit sebelum makan; jangan >8 minggu tanpa kontrol dokter.' },
  { obat: 'antasida', untuk: 'Menetralkan asam lambung sesaat (maag, perih).', efekSamping: ['sembelit (formula aluminium)', 'diare (formula magnesium)'], janganDengan: ['beri jarak 2 jam dari antibiotik lain (tetraciklin, ofloksasin) dan obat tiroid'], catatan: 'Bila perih berlangsung >2 minggu atau berat, periksakan diri.' },
  { obat: 'metformin', untuk: 'Obat lini pertama diabetes tipe 2.', efekSamping: ['mual & diare di awal', 'rasa logam', 'asidosis laktat (sangat jarang)'], janganDengan: ['alkohol berlebih', 'jeda sebelum pemeriksaan dengan kontras yodium sesuai arah dokter'], catatan: 'Minum bersama makanan; rutin cek fungsi ginjal.' },
  { obat: 'amlodipine', untuk: 'Tekanan darah tinggi & angina.', efekSamping: ['bengkak pergelangan kaki', 'sakit kepala', 'wajah memerah'], janganDengan: ['konsultasi bila rutin memakai simvastatin dosis tinggi'], catatan: 'Jangan berhenti mendadak; bangun perlahan bila pusing.' },
  { obat: 'oralit (ORS)', untuk: 'Mengganti cairan & elektrolit saat diare/dehidrasi.', efekSamping: ['mual bila diminum terlalu cepat', 'muntah bila larutan terlalu pekat'], janganDengan: ['jangan ditambah gula atau sirup', 'jangan dicampur susu atau jus'], catatan: 'Larutkan persis sesuai takaran; selesaikan larutan dalam 24 jam.' },
  { obat: 'loperamid', untuk: 'Mengurangi frekuensi diare tanpa infeksi berat.', efekSamping: ['sembelit', 'kembung', 'overdosis: gangguan irama jantung'], janganDengan: ['jangan dipakai bila diare disertai demam tinggi atau darah', 'bukan untuk anak di bawah 2 tahun'], catatan: 'Diare >2 hari → ke dokter, bukan menambah dosis.' },
  { obat: 'simeticon', untuk: 'Perut kembung & gas berlebih.', efekSamping: ['sangat jarang; umumnya aman', 'reaksi alergi kulit sangat jarang'], janganDengan: ['interaksi obat minimal'], catatan: 'Dosis sesuai kemasan; perut terus membengkak & nyeri → periksa.' },
  { obat: 'mebendazol (obat cacing)', untuk: 'Infeksi cacing usus.', efekSamping: ['nyeri perut ringan', 'diare', 'pusing'], janganDengan: ['hindari saat hamil (terutama trimester awal) tanpa saran dokter'], catatan: 'Bisa sekali dosis; ulangi sesuai anjuran; cuci tangan & masak makanan matang.' },
  { obat: 'salbutamol', untuk: 'Melebarkan napas saat asma/sumbatan (inhaler/nebulizer).', efekSamping: ['gemetar tangan', 'jantung berdebar', 'sakit kepala'], janganDengan: ['obat beta-pemblokir bisa meniadakan efeknya'], catatan: 'Perbaiki teknik inhalasi; sesak tak membaik setelah inhaler → segera IGD.' },
  { obat: 'ketokonazol (salep)', untuk: 'Jamur kulit: kurap, kandida lipat tubuh, panu.', efekSamping: ['iritasi ringan', 'rasa panas'], janganDengan: ['jangan kena mata', 'jangan dipakai lama tanpa kontrol'], catatan: 'Lanjutkan 1-2 minggu setelah membaik agar tidak kambuh.' },
  { obat: 'povidon iodin (betadine)', untuk: 'Antiseptik luka kecil & kulit.', efekSamping: ['iritasi kulit sensitif', 'perubahan warna sementara'], janganDengan: ['jangan dicampur obat lain di luka yang sama', 'hemat pemakaian luas pada bayi'], catatan: 'Luka dalam, tusuk, atau tidak membaik 3-5 hari → ke dokter.' },
  { obat: 'dimenhidrinat (antimo)', untuk: 'Mencegah/meringankan mabuk perjalanan.', efekSamping: ['kantuk', 'mulut kering', 'pusing'], janganDengan: ['alkohol & obat penenang', 'hati-hati bila glaukoma atau pembesaran prostat'], catatan: 'Minum 30-60 menit sebelum berangkat.' },
];

export const DISCLAIMER_OBAT = 'Informasi obat bersifat edukasi umum, bukan pengganti resep — selalu konsultasikan ke dokter atau apoteker, terutama bila hamil, menyusui, untuk anak, atau punya penyakit kronis.';

/** @returns {string[]} nama semua obat di bank */
export function obatList() {
  return BANK_OBAT.map((o) => o.obat);
}

/** Cari info obat: cocok persis/alias dulu, lalu substring dua arah. */
/** @param {unknown} nama @returns {InfoObat} */
export function obatInfo(nama) {
  const q = normSpasi(nama);
  if (q) {
    const langsung = BANK_OBAT.find((o) => [o.obat, ...(OBAT_ALIAS[o.obat] ?? [])].map(normSpasi).includes(q));
    if (langsung) return langsung;
    if (q.length >= 3) {
      const sebagian = BANK_OBAT.find((o) => {
        const kunci = [normSpasi(o.obat), ...(OBAT_ALIAS[o.obat] ?? []).map(normSpasi)];
        return kunci.some((k) => k.includes(q) || q.includes(k));
      });
      if (sebagian) return sebagian;
    }
  }
  const contoh = BANK_OBAT.slice(0, 5).map((o) => o.obat).join(', ');
  throw new Error(`Obat "${String(nama ?? '')}" tidak ada di bank obat umum. Contoh yang ada: ${contoh}. ${DISCLAIMER_OBAT}`);
}

/** @param {InfoObat|null} info @returns {string} */
export function formatObat(info) {
  if (!info) return '';
  return [
    `💊 *${info.obat}*`, '',
    `◉ Untuk : ${info.untuk}`,
    `◉ Efek samping : ${info.efekSamping.join('; ')}`,
    `◉ Jangan bersama / hindari : ${info.janganDengan.join('; ')}`,
    `◉ Catatan : ${info.catatan}`, '', `_${DISCLAIMER_OBAT}_`,
  ].join('\n');
}

// --- #257 IMT anak (0-60 bulan) ---

/** @type {Array<{ dari: number, hingga: number, kelompok: string, buruk: number, kurang: number, berlebih: number }>} Ambang perkiraan IMT/umur (pembulatan referensi WHO). */
const IMT_ANAK_AMBANG = [
  { dari: 0, hingga: 5, kelompok: '0-5 bulan', buruk: 12.5, kurang: 14, berlebih: 18.5 },
  { dari: 6, hingga: 11, kelompok: '6-11 bulan', buruk: 12.8, kurang: 14.3, berlebih: 18.3 },
  { dari: 12, hingga: 23, kelompok: '12-23 bulan', buruk: 13, kurang: 14, berlebih: 17.5 },
  { dari: 24, hingga: 60, kelompok: '24-60 bulan', buruk: 13.5, kurang: 14.2, berlebih: 17 },
];

/** @type {Record<string, string>} */
const IMT_ANAK_SARAN = {
  'gizi buruk': 'Segera periksakan ke puskesmas; berikan makanan padat energi-protein sesuai anjuran tenaga kesehatan.',
  'gizi kurang': 'Tambah frekuensi makan bergizi (ASI/mp-ASI sesuai usia) dan pantau berat badan tiap bulan di posyandu.',
  'gizi baik': 'Pertahankan ASI/mp-ASI dan pola makan keluarga bergizi seimbang; lanjutkan penimbangan rutin di posyandu.',
  'gizi berlebih': 'Kurangi manisan, gorengan, dan minuman manis; ajak bergerak aktif; konsultasi ke puskesmas bila terus naik.',
};

const CATATAN_IMT_ANAK = 'Ambang di atas perkiraan pembulatan referensi WHO (IMT/umur); penilaian resmi memakai z-score dan grafik KMS oleh tenaga kesehatan.';

/** IMT & status gizi anak 0-60 bulan (perkiraan; bukan z-score resmi). */
/** @param {{ usiaBulan?: unknown, jenisKelamin?: unknown, beratKg?: unknown, tinggiCm?: unknown }} p
 * @returns {{ imt: number, usiaBulan: number, kelompok: string, jenisKelamin: 'l'|'p', beratKg: number, tinggiCm: number, status: 'gizi buruk'|'gizi kurang'|'gizi baik'|'gizi berlebih', saran: string, catatan: string }} */
export function imtAnak({ usiaBulan, jenisKelamin, beratKg, tinggiCm } = {}) {
  const usia = cekRentang(usiaBulan, 'Usia (bulan)', 0, 60, { bulat: true });
  const jk = norm(jenisKelamin);
  const kelamin = ['l', 'lk', 'laki', 'lakilaki', 'lelaki', 'cowok'].includes(jk) ? 'l'
    : ['p', 'pr', 'perempuan', 'wanita', 'cewek'].includes(jk) ? 'p' : null;
  if (!kelamin) throw new Error(`Jenis kelamin "${String(jenisKelamin ?? '')}" tidak dikenal. Pilihan: l (laki-laki), p (perempuan).`);
  const berat = cekRentang(beratKg, 'Berat badan', 1, 30);
  const tinggi = cekRentang(tinggiCm, 'Tinggi badan', 30, 120);
  const imt = berat / Math.pow(tinggi / 100, 2);
  const ambang = IMT_ANAK_AMBANG.find((a) => usia >= a.dari && usia <= a.hingga) ?? IMT_ANAK_AMBANG[IMT_ANAK_AMBANG.length - 1];
  const status = imt < ambang.buruk ? 'gizi buruk' : imt < ambang.kurang ? 'gizi kurang' : imt <= ambang.berlebih ? 'gizi baik' : 'gizi berlebih';
  return {
    imt: bulat1(imt), usiaBulan: usia, kelompok: ambang.kelompok, jenisKelamin: kelamin,
    beratKg: berat, tinggiCm: tinggi, status, saran: IMT_ANAK_SARAN[status], catatan: CATATAN_IMT_ANAK,
  };
}

/** @param {ReturnType<typeof imtAnak>|null} hasil @returns {string} */
export function formatImtAnak(hasil) {
  if (!hasil) return '';
  return [
    '👶 *IMT & Status Gizi Anak*', '',
    `◉ Usia : ${hasil.usiaBulan} bulan (${hasil.kelompok})`,
    `◉ Berat/tinggi : ${angka(hasil.beratKg)} kg / ${angka(hasil.tinggiCm)} cm`,
    `◉ IMT : ${angka(hasil.imt)}`, `◉ Status : *${hasil.status}*`, `◉ Saran : ${hasil.saran}`,
    '', `_${hasil.catatan}_`,
  ].join('\n');
}

// --- #258 panduan tidur ---

/** @type {string[]} */
export const TIDUR_TIPS = [
  'Tidur dan bangun di jam yang sama setiap hari, termasuk akhir pekan.',
  'Hindari kopi, teh, dan minuman berkafein 6-8 jam sebelum tidur.',
  'Matikan layar HP/TV 30-60 menit sebelum tidur; cahaya biru menunda kantuk.',
  'Kamar gelap, sejuk (24-27°C), dan senyap; pakai penutup mata/telinga bila perlu.',
  'Hindari makan berat, rokok, dan alkohol menjelang jam tidur.',
  'Olahraga rutin di siang hari, tapi bukan latihan berat 2-3 jam sebelum tidur.',
  'Tidur hanya saat mengantuk; bila melek >20 menit, bangun dan lakukan aktivitas tenang.',
  'Tidur siang maksimal 20-30 menit dan selesai sebelum pukul 15.00.',
  'Pakai kasur hanya untuk tidur; kerja dan main HP di tempat lain.',
  'Paparkan diri ke cahaya matahari pagi untuk memperkuat jam biologis.',
];

/** @param {number} menitTotal @returns {string} format HH.MM */
function formatJam(menitTotal) {
  const m = ((Math.round(menitTotal) % 1440) + 1440) % 1440;
  return `${String(Math.floor(m / 60)).padStart(2, '0')}.${String(m % 60).padStart(2, '0')}`;
}

/** Rekomendasi jam tidur berbasis siklus 90 menit: 4-6 siklus + waktu tertidur (latensi 15/30 menit). */
/** @param {{ bangunJam?: unknown, bangunMenit?: unknown }} p
 * @returns {{ bangun: string, pilihan: Array<{ siklus: number, latensiMenit: number, durasiJam: number, tidur: string }>, catatan: string }} */
export function tidurHitung({ bangunJam, bangunMenit = 0 } = {}) {
  const jam = cekRentang(bangunJam, 'Jam bangun', 4, 10, { bulat: true });
  const menit = cekRentang(bangunMenit ?? 0, 'Menit bangun', 0, 59, { bulat: true });
  const bangun = jam * 60 + menit;
  const pilihan = [];
  for (const siklus of [6, 5, 4]) {
    for (const latensi of [15, 30]) {
      const tidur = ((bangun - siklus * 90 - latensi) % 1440 + 1440) % 1440;
      pilihan.push({ siklus, latensiMenit: latensi, durasiJam: bulat1(siklus * 1.5), tidur: formatJam(tidur) });
    }
  }
  return {
    bangun: formatJam(bangun), pilihan,
    catatan: 'Latensi 15 menit untuk yang cepat lelap, 30 menit bila butuh waktu lama. Siklus 90 menit adalah rata-rata; tiap orang beda ±10 menit.',
  };
}

/** @returns {string[]} salinan daftar tips sleep hygiene */
export function tidurTips() {
  return [...TIDUR_TIPS];
}

/** @param {ReturnType<typeof tidurHitung>|null} hasil @returns {string} */
export function formatTidur(hasil) {
  if (!hasil) return '';
  return [
    `😴 *Rekomendasi Jam Tidur* (bangun ${hasil.bangun})`, '',
    ...hasil.pilihan.map((p) => `◉ Tidur ${p.tidur} — ${p.siklus} siklus (${angka(p.durasiJam)} jam, latensi ${p.latensiMenit} menit)`),
    '', `_${hasil.catatan}_`,
  ].join('\n');
}

// --- #259 alergi & pantangan ---

/** @typedef {{ alergen: string, gejala: string[], pantangan: string[], saran: string }} InfoAlergi */

/** @type {InfoAlergi[]} */
export const BANK_ALERGI = [
  { alergen: 'seafood', gejala: ['gatal & biduran', 'bibir bengkak', 'mual-muntah', 'sesak napas (berat)'], pantangan: ['semua jenis udang/kepiting/kerang', 'kerupuk & saus berbahan seafood', 'kaldu laut'], saran: 'Alergi seafood sering berat — bawa obat darurat sesuai anjuran dokter dan cek label makanan.' },
  { alergen: 'udang', gejala: ['gatal/biduran', 'bengkak bibir & wajah', 'diare', 'anafilaksis (berat)'], pantangan: ['udang & semua krustasea', 'kepiting/kerang (silang reaksi sering)', 'kuah & bumbu udang'], saran: 'Reaksi berat butuh penanganan segera; antar ke IGD bila sesak napas.' },
  { alergen: 'kepiting', gejala: ['gatal', 'bengkak bibir & kelopak mata', 'mual-muntah'], pantangan: ['kepiting & krustasea lain', 'saus seafood'], saran: 'Satu keluarga dengan udang; waspadai silang reaksi.' },
  { alergen: 'ikan', gejala: ['biduran', 'gatal', 'mual', 'sesak napas (berat)'], pantangan: ['semua jenis ikan (silang reaksi sering)', 'saus & kaldu ikan', 'kerupuk ikan'], saran: 'Cek label produk olahan (otak-otak, kerupuk); konsultasi uji alergi ke dokter.' },
  { alergen: 'telur', gejala: ['gatal/biduran', 'bibir & kelopak mata bengkak', 'mual-muntah'], pantangan: ['telur ayam/bebek/puyuh', 'kue, roti, mayones berbahan telur', 'mi & saus telur'], saran: 'Selalu baca label "mengandung telur"; sebagian vaksin juga menanyakan riwayat alergi telur.' },
  { alergen: 'susu sapi', gejala: ['diare (kadang berdarah) pada bayi', 'kolik & muntah', 'ruam kulit', 'sesak napas (berat)'], pantangan: ['susu & produk sapi (keju, yogurt, mentega)', 'formula biasa — ganti sesuai anjuran dokter', 'kue & roti bersusu'], saran: 'Alergi protein susu sapi berbeda dengan intoleransi laktosa — periksa ke dokter sebelum mengganti susu.' },
  { alergen: 'kacang tanah', gejala: ['gatal/biduran', 'bengkak', 'sesak napas', 'anafilaksis'], pantangan: ['kacang tanah & bumbunya (saat, sambal kacang)', 'selai & gula-gula kacang', 'minyak goreng bekas kacang'], saran: 'Alergi kacang tanah sering berat dan seumur hidup; bawa obat darurat bila diresepkan dokter.' },
  { alergen: 'kedelai', gejala: ['gatal', 'ruam', 'mual-muntah', 'diare'], pantangan: ['tahu, tempe, susu & saus kedelai', 'kecap & minyak kedelai', 'protein kedelai olahan'], saran: 'Kedelai ada di banyak produk olahan — baca label dengan teliti.' },
  { alergen: 'gandum (gluten)', gejala: ['gatal/biduran', 'diare & kembung', 'refluks'], pantangan: ['roti, mi, bakso berbahan tepung terigu', 'saus & kuah bertepung terigu'], saran: 'Bedakan alergi gandum dengan penyakit celiak — perlu pemeriksaan dokter sebelum diet bebas gluten.' },
  { alergen: 'wijen', gejala: ['gatal', 'bengkak bibir', 'mual'], pantangan: ['wijen & minyak wijen', 'roti, burger, takoyaki bertabur wijen'], saran: 'Wijen masuk daftar alergen wajib dilabeli di banyak negara.' },
  { alergen: 'stroberi', gejala: ['gatal di sekitar mulut', 'biduran', 'bibir bengkak ringan'], pantangan: ['stroberi segar & jus', 'susu & es krim rasa stroberi'], saran: 'Sindrom mulut gatal biasanya ringan; hentikan konsumsi bila muncul sesak.' },
  { alergen: 'coklat', gejala: ['gatal/biduran', 'sakit kepala', 'ruam'], pantangan: ['coklat & kakao', 'produk coklat campur susu/kacang (silang alergi lain)'], saran: 'Reaksi sering berasal dari campuran susu/kacang di dalamnya — perjelas pemicu dengan uji alergi.' },
  { alergen: 'nanas', gejala: ['gatal lidah & tenggorokan', 'bibir bengkak ringan', 'mual'], pantangan: ['nanas segar', 'jus & rujak bernanas'], saran: 'Enzim bromelin memicu iritasi/alergi; memasak mengurangi, tetap waspada.' },
  { alergen: 'alpukat', gejala: ['gatal di mulut', 'biduran', 'sesak (pada sindrom latex-buah)'], pantangan: ['alpukat segar & jus'], saran: 'Bila alergi karet lateks, risiko reaksi ke alpukat, pisang, dan kiwi lebih tinggi.' },
  { alergen: 'jagung', gejala: ['gatal', 'diare', 'mual'], pantangan: ['jagung & tepung jagung', 'sirup jagung & camilan jagung'], saran: 'Jarang, tapi jagung ada di banyak produk olahan; baca label.' },
  { alergen: 'penisilin', gejala: ['ruam/gatal', 'bengkak wajah & lidah', 'sesak napas & anafilaksis'], pantangan: ['semua obat golongan penisilin (amoksisilin, ampisilin)', 'antibiotik terkait lain sesuai konfirmasi dokter'], saran: 'Catat dan informasikan alergi ini setiap berobat; uji alergi obat hanya lewat dokter.' },
];

/** Cari alergen: cocok persis dulu, lalu substring dua arah. */
/** @param {unknown} nama @returns {InfoAlergi} */
export function alergiInfo(nama) {
  const q = normSpasi(nama);
  if (q) {
    const langsung = BANK_ALERGI.find((a) => normSpasi(a.alergen) === q);
    if (langsung) return langsung;
    const sebagian = BANK_ALERGI.find((a) => {
      const k = normSpasi(a.alergen);
      return k.includes(q) || q.includes(k);
    });
    if (sebagian) return sebagian;
  }
  const contoh = BANK_ALERGI.slice(0, 5).map((a) => a.alergen).join(', ');
  throw new Error(`Alergen "${String(nama ?? '')}" tidak ada di bank alergi umum. Contoh yang ada: ${contoh}.`);
}

/** @returns {string[]} nama semua alergen */
export function alergiList() {
  return BANK_ALERGI.map((a) => a.alergen);
}

/** @param {InfoAlergi|null} info @returns {string} */
export function formatAlergi(info) {
  if (!info) return '';
  return [
    `⚠️ *Alergi: ${info.alergen}*`, '',
    `◉ Gejala umum : ${info.gejala.join('; ')}`,
    `◉ Pantangan / hindari : ${info.pantangan.join('; ')}`,
    `◉ Saran : ${info.saran}`, '',
    '_Reaksi tiap orang berbeda; bila muncul sesak napas, bengkak wajah/tenggorokan, atau pingsan, segera ke IGD._',
  ].join('\n');
}

// --- #260 zona detak jantung ---

/** @typedef {{ zona: number, nama: string, deskripsi: string, dari: number, hingga: number }} BarisZona */

/** @type {BarisZona[]} Persen dari MHR (220 − usia). */
export const ZONA_DETAK = [
  { zona: 1, nama: 'Pemulihan', deskripsi: 'Sangat ringan: pemanasan, pendinginan, pemulihan.', dari: 50, hingga: 60 },
  { zona: 2, nama: 'Aerobik ringan', deskripsi: 'Ringan: daya tahan dasar & bakar lemak; masih bisa ngobrol santai.', dari: 60, hingga: 70 },
  { zona: 3, nama: 'Aerobik', deskripsi: 'Sedang: kapasitas jantung-paru naik; napas lebih berat, bicara mulai terpotong.', dari: 70, hingga: 80 },
  { zona: 4, nama: 'Anaerobik', deskripsi: 'Berat: ambang laktat & latihan kecepatan; bicara hanya beberapa kata.', dari: 80, hingga: 90 },
  { zona: 5, nama: 'Maksimal', deskripsi: 'Sangat berat: interval/sprint maksimal; hanya beberapa detik-menit.', dari: 90, hingga: 100 },
];

/** @typedef {{ zona: number, nama: string, deskripsi: string, dari: number, hingga: number, bpm: number[], bpmKarvonen?: number[] }} ZonaDenyut */

/** Zona latihan jantung dari usia (+ detak istirahat opsional untuk formula Karvonen). */
/** @param {{ usia?: unknown, restingHr?: unknown }} p usia 10-90, restingHr 60-100
 * @returns {{ usia: number, mhr: number, mhrTanaka: number, restingHr: number|null, zona: ZonaDenyut[], catatan: string }} */
export function zonaDetak({ usia, restingHr = null } = {}) {
  const u = cekRentang(usia, 'Usia', 10, 90, { bulat: true });
  const rest = restingHr == null || restingHr === ''
    ? null : cekRentang(restingHr, 'Detak jantung istirahat', 60, 100, { bulat: true });
  const mhr = 220 - u;
  const zona = ZONA_DETAK.map((z) => ({
    zona: z.zona, nama: z.nama, deskripsi: z.deskripsi, dari: z.dari, hingga: z.hingga,
    bpm: [Math.round((mhr * z.dari) / 100), Math.round((mhr * z.hingga) / 100)],
    bpmKarvonen: rest == null ? undefined
      : [Math.round(((mhr - rest) * z.dari) / 100 + rest), Math.round(((mhr - rest) * z.hingga) / 100 + rest)],
  }));
  return {
    usia: u, mhr, mhrTanaka: Math.round(208 - 0.7 * u), restingHr: rest, zona,
    catatan: 'MHR = 220 − usia (formula lama) dan Tanaka = 208 − 0,7 × usia; angka individu bisa bergeser ±10 bpm. Hentikan latihan bila nyeri dada atau pusing, lalu periksa ke dokter.',
  };
}

/** @param {ReturnType<typeof zonaDetak>|null} hasil @returns {string} */
export function formatZona(hasil) {
  if (!hasil) return '';
  const baris = [
    `❤️ *Zona Detak Jantung* (usia ${hasil.usia} th)`, '',
    `◉ MHR (220 − usia) : ${hasil.mhr} bpm`,
    `◉ MHR Tanaka : ${hasil.mhrTanaka} bpm`,
  ];
  if (hasil.restingHr != null) baris.push(`◉ Detak istirahat : ${hasil.restingHr} bpm (Karvonen)`);
  baris.push('');
  for (const z of hasil.zona) {
    const karvonen = z.bpmKarvonen ? ` — Karvonen ${z.bpmKarvonen[0]}-${z.bpmKarvonen[1]} bpm` : '';
    baris.push(`◉ Zona ${z.zona} ${z.nama} (${z.dari}-${z.hingga}% MHR) : ${z.bpm[0]}-${z.bpm[1]} bpm${karvonen}`, `  ↳ ${z.deskripsi}`);
  }
  baris.push('', `_${hasil.catatan}_`);
  return baris.join('\n');
}
