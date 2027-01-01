// Fitur event & kegiatan komunitas per grup (10 fitur, tanpa jaringan):
// RSVP event, polling jadwal ala Doodle, pengingat acara berulang, daftar
// tamu undangan, generator undangan teks, pembagi kelompok, undian pemenang,
// buku kas komunitas, pinjam barang, dan laporan pertumbuhan member bulanan.
// Semua persisten per grup dalam satu JsonStore (event.json) namespaced per
// fitur: { [chatId]: { rsvp, polling, ulang, tamu, kas, pinjam, pertumbuhan } }.
// Dipakai command .rsvp / .polling / .ulang / .tamu / .undangan / .bagi /
// .undian / .kask / .pinjam / .pertumbuhan.

import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { DATA_DIR } from '../paths.js';
import { JsonStore } from '../infrastructure/storage/json-store.js';

const DAY_MS = 86_400_000;
const WIB_OFFSET_MS = 7 * 60 * 60_000;

export const EVENT_DB = path.join(DATA_DIR, 'event.json');

export const RSVP_STATUS = ['hadir', 'ragu', 'tidak'];
export const RSVP_ARSIP_MAX = 20;
export const POLLING_OPSI_MIN = 2, POLLING_OPSI_MAX = 8, POLLING_ARSIP_MAX = 20;
export const ULANG_POLA = ['harian', 'mingguan', 'bulanan'];
export const ULANG_MAX = 10;
export const TAMU_KATEGORI = ['keluarga', 'teman', 'kerja', 'tetangga'];
export const TAMU_MAX = 200;
export const UNDANGAN_JENIS = ['pernikahan', 'khitan', 'syukuran', 'rapat'];
export const KELOMPOK_MIN = 2, KELOMPOK_MAX = 10, PESERTA_MAX = 100, UNDIAN_MAX = 10;
export const KAS_MAX = 300;
export const KAS_JUMLAH_MAX = 10_000_000_000;
export const KAS_RENTANG = ['7', '30', 'semua'];
export const BARANG_MAX = 50, BARANG_JUMLAH_MAX = 100_000;
export const PERTUMBUHAN_ANGGOTA_MAX = 10_000;

/** Nama hari; index = getUTCDay() pada waktu WIB. */
const HARI_NAMA = ['minggu', 'senin', 'selasa', 'rabu', 'kamis', 'jumat', 'sabtu'];

const store = new JsonStore({ file: EVENT_DB });
const db = store.load();
const save = () => store.write(db);

function teks(nilai, pesan, min, maks) {
  const s = String(nilai ?? '').trim();
  if (s.length < min || s.length > maks) throw new Error(pesan);
  return s;
}
function angkaInt(nilai, pesan, min, maks) {
  const n = Math.round(Number(nilai));
  if (!Number.isFinite(n) || n < min || n > maks) throw new Error(pesan);
  return n;
}
function wibToday(now = Date.now()) {
  const d = new Date(now + WIB_OFFSET_MS);
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`;
}
function unikId(items, prefix, len) {
  const ada = new Set(items.map((r) => r.id));
  let id = `${prefix}-${randomUUID().slice(0, len)}`;
  while (ada.has(id)) id = `${prefix}-${randomUUID().slice(0, len)}`;
  return id;
}
/** Salin dalam (JSON) supaya pemanggil tidak memegang referensi db. */
function salin(x) { return JSON.parse(JSON.stringify(x)); }
function namaSama(a, b) { return String(a).toLowerCase() === String(b).toLowerCase(); }
/** Ambil namespace fitur untuk satu grup (dibuat bila belum ada). */
function ruang(chatId, key, def) {
  if (!db[chatId] || typeof db[chatId] !== 'object') db[chatId] = {};
  if (db[chatId][key] === undefined) db[chatId][key] = def();
  return db[chatId][key];
}
/** Validasi tanggal 'YYYY-MM-DD' — harus tanggal kalender sungguhan. */
function tanggalValid(iso, pesan) {
  const s = String(iso ?? '').trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) throw new Error(pesan);
  const t = Date.parse(`${s}T00:00:00Z`);
  if (!Number.isFinite(t) || new Date(t).toISOString().slice(0, 10) !== s) throw new Error(pesan);
  return s;
}
/** Validasi jam 'HH:mm' 00:00-23:59. */
function jamValid(v, pesan) {
  const s = String(v ?? '').trim();
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(s)) throw new Error(pesan);
  return s;
}
/** Normalisasi daftar nama: buang kosong, unik (case-insensitive), maks 100. */
function daftarPeserta(arr) {
  if (!Array.isArray(arr)) throw new Error('Peserta wajib berupa array nama.');
  const out = [];
  const ada = new Set();
  for (const v of arr) {
    const s = String(v ?? '').trim().slice(0, 40);
    if (s && !ada.has(s.toLowerCase())) {
      ada.add(s.toLowerCase()); out.push(s);
    }
  }
  if (!out.length) throw new Error('Daftar peserta wajib diisi.');
  if (out.length > PESERTA_MAX) throw new Error(`Maksimal ${PESERTA_MAX} peserta.`);
  return out;
}
/** Fisher-Yates dengan rand injeksi (default Math.random). */
function shuffle(arr, rand) {
  const a = [...arr];
  const rnd = typeof rand === 'function' ? rand : Math.random;
  for (let i = a.length - 1; i > 0; i--) {
    const j = (Math.floor(rnd() * (i + 1))) % (i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
const rp = (n) => Math.round(Number(n) || 0).toLocaleString('id-ID');

// ── 1. RSVP event ──────────────────────────────────────────────────────────

/** @typedef {{ status: 'hadir'|'ragu'|'tidak', ts: number }} RsvpAnggota */
/** @typedef {{ id: string, nama: string, tanggal: string, tempat: string, status: 'aktif'|'tutup', peserta: Record<string, RsvpAnggota>, dibuat: string, ditutup: string|null }} RsvpRec */

/** Buat event RSVP baru (id 'ev-xxx'). Satu event aktif per grup. @param {string} chatId @param {{ nama?: string, tanggal?: string, tempat?: string }} p @returns {RsvpRec} */
export function rsvpBuat(chatId, { nama, tanggal, tempat = '' } = {}) {
  const nm = teks(nama, 'Nama event wajib 1-60 karakter.', 1, 60);
  const tg = tanggalValid(tanggal, 'Tanggal event wajib format YYYY-MM-DD.');
  const slot = ruang(chatId, 'rsvp', () => ({ aktif: null, arsip: [] }));
  if (slot.aktif) throw new Error(`Masih ada event aktif (${slot.aktif.nama}). Tutup dulu lewat .rsvp tutup.`);
  /** @type {RsvpRec} */
  const rec = { id: unikId(slot.arsip, 'ev', 4), nama: nm, tanggal: tg, tempat: String(tempat ?? '').trim().slice(0, 80), status: 'aktif', peserta: {}, dibuat: wibToday(), ditutup: null };
  slot.aktif = rec;
  save();
  return salin(rec);
}
/** Set/ganti status RSVP member untuk event aktif (panggil ulang = ganti). @param {string} chatId @param {string} nomor @param {'hadir'|'ragu'|'tidak'} status @returns {{ id: string, nama: string, nomor: string, status: string, total: number }} */
export function rsvpSet(chatId, nomor, status) {
  const st = String(status ?? '').trim().toLowerCase();
  if (!RSVP_STATUS.includes(st)) throw new Error(`Status RSVP harus: ${RSVP_STATUS.join(', ')}.`);
  const no = teks(nomor, 'Nomor member wajib diisi.', 1, 30);
  const ev = db[chatId]?.rsvp?.aktif;
  if (!ev) throw new Error('Belum ada event aktif di grup ini. Buat dulu lewat .rsvp buat.');
  ev.peserta[no] = { status: st, ts: Date.now() };
  save();
  return { id: ev.id, nama: ev.nama, nomor: no, status: st, total: Object.keys(ev.peserta).length };
}
/** Rekap RSVP event aktif (atau arsip terakhir bila tidak ada yang aktif). @param {string} chatId
 * @returns {{ id: string, nama: string, tanggal: string, tempat: string, hadir: string[], ragu: string[], tidak: string[], total: number, aktif: boolean }} */
export function rsvpRekap(chatId) {
  const slot = db[chatId]?.rsvp;
  const ev = slot?.aktif || slot?.arsip?.[slot.arsip.length - 1];
  if (!ev) throw new Error('Belum ada event di grup ini. Buat dulu lewat .rsvp buat.');
  const kelompok = /** @type {Record<'hadir'|'ragu'|'tidak', string[]>} */ ({ hadir: [], ragu: [], tidak: [] });
  for (const [no, r] of Object.entries(ev.peserta)) kelompok[r.status].push(no);
  const { hadir, ragu, tidak } = kelompok;
  return { id: ev.id, nama: ev.nama, tanggal: ev.tanggal, tempat: ev.tempat, hadir, ragu, tidak, total: hadir.length + ragu.length + tidak.length, aktif: Boolean(slot?.aktif) };
}
/** Tutup event aktif → pindah ke arsip. @param {string} chatId @returns {RsvpRec} */
export function rsvpTutup(chatId) {
  const slot = db[chatId]?.rsvp;
  if (!slot?.aktif) throw new Error('Tidak ada event aktif untuk ditutup.');
  const ev = slot.aktif;
  ev.status = 'tutup';
  ev.ditutup = wibToday();
  slot.arsip.push(ev);
  if (slot.arsip.length > RSVP_ARSIP_MAX) slot.arsip = slot.arsip.slice(-RSVP_ARSIP_MAX);
  slot.aktif = null;
  save();
  return salin(ev);
}
/** @param {{ nama: string, tanggal: string, tempat?: string, hadir?: string[], ragu?: string[], tidak?: string[], aktif?: boolean }|null} r */
export function formatRsvpRekap(r) {
  if (!r) return '';
  const baris = [`📅 *RSVP ${r.nama}*`, `◉ Tanggal : ${r.tanggal}${r.tempat ? ` — ${r.tempat}` : ''}`];
  for (const st of RSVP_STATUS) {
    const list = r[st] || [];
    baris.push(`◉ ${st[0].toUpperCase()}${st.slice(1)} : ${list.length}${list.length ? ` — ${list.join(', ')}` : ''}`);
  }
  if (r.aktif === false) baris.push('◉ (arsip)');
  return baris.join('\n');
}

// ── 2. Polling jadwal ala Doodle ───────────────────────────────────────────

/** @typedef {{ id: string, judul: string, opsi: string[], status: 'aktif'|'tutup', pemilih: Record<string, number>, dibuat: string, ditutup: string|null }} PollRec */

/** Buat polling jadwal (id 'pl-xxx', 2-8 opsi). Satu polling aktif per grup. @param {string} chatId @param {{ judul?: string, opsi?: string[] }} p @returns {PollRec} */
export function pollingBuat(chatId, { judul, opsi } = {}) {
  const jd = teks(judul, 'Judul polling wajib 1-60 karakter.', 1, 60);
  if (!Array.isArray(opsi)) throw new Error('Opsi wajib berupa array teks.');
  const daftar = opsi.map((o) => String(o ?? '').trim().slice(0, 40)).filter(Boolean);
  if (daftar.length < POLLING_OPSI_MIN || daftar.length > POLLING_OPSI_MAX) {
    throw new Error(`Polling butuh ${POLLING_OPSI_MIN}-${POLLING_OPSI_MAX} opsi.`);
  }
  const slot = ruang(chatId, 'polling', () => ({ aktif: null, arsip: [] }));
  if (slot.aktif) throw new Error(`Masih ada polling aktif (${slot.aktif.judul}). Tutup dulu lewat .polling tutup.`);
  /** @type {PollRec} */
  const rec = { id: unikId(slot.arsip, 'pl', 4), judul: jd, opsi: daftar, status: 'aktif', pemilih: {}, dibuat: wibToday(), ditutup: null };
  slot.aktif = rec;
  save();
  return salin(rec);
}
/** Pilih satu opsi (nomor 1-n). Memilih ulang = ganti pilihan. @param {string} chatId @param {string} nomor @param {number} indeks @returns {{ id: string, judul: string, nomor: string, pilihan: string, ganti: boolean, totalPemilih: number }} */
export function pollingPilih(chatId, nomor, indeks) {
  const no = teks(nomor, 'Nomor member wajib diisi.', 1, 30);
  const poll = db[chatId]?.polling?.aktif;
  if (!poll) throw new Error('Belum ada polling aktif di grup ini. Buat dulu lewat .polling buat.');
  const n = angkaInt(indeks, `Pilihan harus angka 1-${poll.opsi.length}.`, 1, poll.opsi.length);
  const lama = poll.pemilih[no];
  poll.pemilih[no] = n;
  save();
  return { id: poll.id, judul: poll.judul, nomor: no, pilihan: poll.opsi[n - 1], ganti: lama !== undefined && lama !== n, totalPemilih: Object.keys(poll.pemilih).length };
}
/** Rekap polling aktif (atau arsip terakhir): per opsi jumlah pemilih + pemenang sementara (bisa seri). @param {string} chatId
 * @returns {{ id: string, judul: string, perOpsi: Array<{ nomor: number, opsi: string, jumlah: number, pemilih: string[] }>, pemenang: string[], totalPemilih: number, aktif: boolean }} */
export function pollingRekap(chatId) {
  const slot = db[chatId]?.polling;
  const poll = slot?.aktif || slot?.arsip?.[slot.arsip.length - 1];
  if (!poll) throw new Error('Belum ada polling di grup ini. Buat dulu lewat .polling buat.');
  const perOpsi = poll.opsi.map((o, i) => ({ nomor: i + 1, opsi: o, jumlah: 0, pemilih: [] }));
  for (const [no, idx] of Object.entries(poll.pemilih)) {
    perOpsi[idx - 1].jumlah += 1;
    perOpsi[idx - 1].pemilih.push(no);
  }
  const terbanyak = Math.max(...perOpsi.map((o) => o.jumlah));
  const pemenang = terbanyak > 0 ? perOpsi.filter((o) => o.jumlah === terbanyak).map((o) => o.opsi) : [];
  return { id: poll.id, judul: poll.judul, perOpsi, pemenang, totalPemilih: Object.keys(poll.pemilih).length, aktif: Boolean(slot?.aktif) };
}
/** Tutup polling aktif → pindah ke arsip. @param {string} chatId @returns {PollRec} */
export function pollingTutup(chatId) {
  const slot = db[chatId]?.polling;
  if (!slot?.aktif) throw new Error('Tidak ada polling aktif untuk ditutup.');
  const poll = slot.aktif;
  poll.status = 'tutup';
  poll.ditutup = wibToday();
  slot.arsip.push(poll);
  if (slot.arsip.length > POLLING_ARSIP_MAX) slot.arsip = slot.arsip.slice(-POLLING_ARSIP_MAX);
  slot.aktif = null;
  save();
  return salin(poll);
}
/** @param {{ judul: string, perOpsi?: Array<{ nomor: number, opsi: string, jumlah: number, pemilih: string[] }>, pemenang?: string[], totalPemilih?: number, aktif?: boolean }|null} r */
export function formatPollingRekap(r) {
  if (!r) return '';
  const baris = [`📊 *Polling: ${r.judul}*`, `◉ Total pemilih : ${r.totalPemilih ?? 0}`];
  for (const o of r.perOpsi || []) baris.push(`◉ ${o.nomor}. ${o.opsi} — ${o.jumlah} suara${o.pemilih.length ? ` (${o.pemilih.join(', ')})` : ''}`);
  if (r.pemenang?.length) baris.push(`🏆 Sementara: *${r.pemenang.join('*, *')}*`);
  if (r.aktif === false) baris.push('◉ (arsip)');
  return baris.join('\n');
}

// ── 3. Pengingat acara berulang ────────────────────────────────────────────

/** @typedef {{ id: string, nama: string, pola: 'harian'|'mingguan'|'bulanan', jam: string, hari: number|null, tgl: number|null, dibuat: string }} UlangRec */

/** Set pengingat berulang (id 'ul-xxx', maks 10 per grup; nama sama = update). Scheduler eksekusi di command layer/index nanti — lib hanya simpan & hitung.
 * @param {string} chatId @param {{ nama?: string, pola?: string, jam?: string, hari?: number, tgl?: number }} p
 *        hari 1-7 (1=senin … 7=minggu) untuk mingguan; tgl 1-28 untuk bulanan
 * @returns {UlangRec} */
export function ulangSet(chatId, { nama, pola, jam, hari, tgl } = {}) {
  const nm = teks(nama, 'Nama pengingat wajib 1-50 karakter.', 1, 50);
  const pl = String(pola ?? '').trim().toLowerCase();
  if (!ULANG_POLA.includes(pl)) throw new Error(`Pola harus salah satu: ${ULANG_POLA.join(', ')}.`);
  const jm = jamValid(jam, 'Jam wajib format HH:mm (00:00-23:59).');
  const list = ruang(chatId, 'ulang', () => []);
  const lama = list.find((u) => namaSama(u.nama, nm));
  /** @type {UlangRec} */
  const rec = {
    id: lama?.id || unikId(list, 'ul', 4), nama: nm, pola: /** @type {'harian'|'mingguan'|'bulanan'} */ (pl),
    jam: jm, hari: null, tgl: null, dibuat: lama?.dibuat || wibToday(),
  };
  if (pl === 'mingguan') rec.hari = angkaInt(hari, 'Pengingat mingguan butuh hari 1-7 (1=senin … 7=minggu).', 1, 7);
  else if (pl === 'bulanan') rec.tgl = angkaInt(tgl, 'Pengingat bulanan butuh tanggal 1-28.', 1, 28);
  if (lama) list[list.indexOf(lama)] = rec;
  else {
    if (list.length >= ULANG_MAX) throw new Error(`Maksimal ${ULANG_MAX} pengingat per grup. Hapus yang lama lewat .ulang hapus.`);
    list.push(rec);
  }
  save();
  return salin(rec);
}
/** Hitung timestamp epoch ms eksekusi berikutnya (WIB) untuk satu pengingat. @param {string} chatId @param {string} ref id atau nama pengingat @param {number} [now] epoch ms — override untuk test @returns {number|null} null bila pengingat tidak ditemukan */
export function ulangBerikutnya(chatId, ref, now = Date.now()) {
  const list = db[chatId]?.ulang || [];
  const key = String(ref ?? '').trim().toLowerCase();
  const rec = list.find((u) => String(u.id).toLowerCase() === key) || list.find((u) => namaSama(u.nama, ref));
  if (!rec) return null;
  const [h, m] = String(rec.jam).split(':').map(Number);
  const wib = new Date(now + WIB_OFFSET_MS);
  /** Epoch kandidat: offset hari dari "hari ini" WIB pada jam pengingat. */
  const pada = (offsetHari) =>
    Date.UTC(wib.getUTCFullYear(), wib.getUTCMonth(), wib.getUTCDate() + offsetHari, h, m, 0, 0) - WIB_OFFSET_MS;
  if (rec.pola === 'harian') return pada(pada(0) > now ? 0 : 1);
  if (rec.pola === 'mingguan') {
    const target = Number(rec.hari) % 7; // 1=senin … 6=sabtu, 7=minggu(0)
    for (let d = 0; d <= 7; d++) {
      const t = pada(d);
      if (t > now && new Date(t + WIB_OFFSET_MS).getUTCDay() === target) return t;
    }
    return null;
  }
  for (let i = 0; i <= 12; i++) {
    const t = Date.UTC(wib.getUTCFullYear(), wib.getUTCMonth() + i, Number(rec.tgl), h, m, 0, 0) - WIB_OFFSET_MS;
    if (t > now) return t;
  }
  return null;
}
/** Daftar pengingat grup. @param {string} chatId @returns {Array<UlangRec>} */
export function ulangList(chatId) { return salin(db[chatId]?.ulang || []); }
/** Hapus pengingat by id atau nama. @param {string} chatId @param {string} ref @returns {UlangRec} */
export function ulangHapus(chatId, ref) {
  const list = db[chatId]?.ulang;
  if (!list?.length) throw new Error('Belum ada pengingat di grup ini. Set dulu lewat .ulang set.');
  const key = String(ref ?? '').trim().toLowerCase();
  const idx = list.findIndex((u) => String(u.id).toLowerCase() === key || namaSama(u.nama, ref));
  if (idx < 0) throw new Error('Pengingat tidak ditemukan. Cek daftar di .ulang list.');
  const rec = list.splice(idx, 1)[0];
  save();
  return salin(rec);
}
/** @param {Array<UlangRec>|null} list */
export function formatUlangList(list) {
  if (!list) return '';
  if (!list.length) return '🔁 *Pengingat Berulang*\n◉ (belum ada)';
  const baris = list.map((u) => {
    const kapan = u.pola === 'mingguan' ? `tiap ${HARI_NAMA[Number(u.hari) % 7]}`
      : u.pola === 'bulanan' ? `tgl ${u.tgl}` : 'tiap hari';
    return `◉ \`${u.id}\` *${u.nama}* — ${kapan} pukul ${u.jam} WIB`;
  });
  return `🔁 *Pengingat Berulang*\n${baris.join('\n')}`;
}

// ── 4. Daftar tamu undangan ────────────────────────────────────────────────

/** @typedef {{ nama: string, kategori: string, undangan: 'kirim'|'datang'|null, rsvp: 'hadir'|'tidak'|null, ts: number }} TamuRec */

/** Tambah/perbarui tamu (kunci: nama, maks 200 per grup). @param {string} chatId @param {{ nama?: string, kategori?: string, undangan?: string, rsvp?: string }} p @returns {TamuRec} */
export function tamuAdd(chatId, { nama, kategori = '', undangan, rsvp } = {}) {
  const nm = teks(nama, 'Nama tamu wajib 1-50 karakter.', 1, 50);
  const kat = String(kategori ?? '').trim().toLowerCase() || 'teman';
  if (!TAMU_KATEGORI.includes(kat)) throw new Error(`Kategori harus salah satu: ${TAMU_KATEGORI.join(', ')}.`);
  const inv = undangan == null || undangan === '' ? null : String(undangan).trim().toLowerCase();
  if (inv !== null && inv !== 'kirim' && inv !== 'datang') throw new Error('Status undangan harus "kirim" atau "datang".');
  const rsv = rsvp == null || rsvp === '' ? null : String(rsvp).trim().toLowerCase();
  if (rsv !== null && rsv !== 'hadir' && rsv !== 'tidak') throw new Error('RSVP tamu harus "hadir" atau "tidak".');
  const list = ruang(chatId, 'tamu', () => []);
  const lama = list.find((t) => namaSama(t.nama, nm));
  if (lama) {
    lama.kategori = kat;
    if (inv !== null) lama.undangan = inv;
    if (rsv !== null) lama.rsvp = rsv;
    lama.ts = Date.now();
    save();
    return salin(lama);
  }
  if (list.length >= TAMU_MAX) throw new Error(`Maksimal ${TAMU_MAX} tamu per grup.`);
  /** @type {TamuRec} */
  const rec = { nama: nm, kategori: kat, undangan: inv, rsvp: rsv, ts: Date.now() };
  list.push(rec);
  save();
  return salin(rec);
}
/** Set kabar RSVP tamu (hadir/tidak) by nama. @param {string} chatId @param {string} nama @param {'hadir'|'tidak'} status @returns {TamuRec} */
export function tamuRsvp(chatId, nama, status) {
  const st = String(status ?? '').trim().toLowerCase();
  if (st !== 'hadir' && st !== 'tidak') throw new Error('Status RSVP tamu harus "hadir" atau "tidak".');
  const rec = (db[chatId]?.tamu || []).find((t) => namaSama(t.nama, nama));
  if (!rec) throw new Error(`Tamu "${String(nama ?? '').trim()}" tidak ada di daftar. Cek lewat .tamu cari.`);
  rec.rsvp = st;
  save();
  return salin(rec);
}
/** Rekap tamu per kategori (hadir/tidak/belum kabar) + total keseluruhan. @param {string} chatId
 * @returns {{ perKategori: Array<{ kategori: string, total: number, hadir: number, tidak: number, belum: number }>, total: { semua: number, hadir: number, tidak: number, belum: number, undangan: number } }} */
export function tamuRekap(chatId) {
  const list = db[chatId]?.tamu || [];
  const hitung = (arr, val) => arr.filter((t) => t.rsvp === val).length;
  const perKategori = TAMU_KATEGORI.map((kat) => {
    const isi = list.filter((t) => t.kategori === kat);
    return { kategori: kat, total: isi.length, hadir: hitung(isi, 'hadir'), tidak: hitung(isi, 'tidak'), belum: hitung(isi, null) };
  }).filter((k) => k.total > 0);
  return {
    perKategori,
    total: {
      semua: list.length, hadir: hitung(list, 'hadir'), tidak: hitung(list, 'tidak'), belum: hitung(list, null),
      undangan: list.filter((t) => t.undangan !== null).length,
    },
  };
}
/** Cari tamu by potongan nama/kategori (case-insensitive). @param {string} chatId @param {string} kata @returns {Array<TamuRec>} */
export function tamuCari(chatId, kata) {
  const k = String(kata ?? '').trim().toLowerCase();
  if (!k) throw new Error('Kata kunci pencarian wajib diisi.');
  return salin((db[chatId]?.tamu || [])
    .filter((t) => t.nama.toLowerCase().includes(k) || t.kategori.toLowerCase().includes(k)));
}
/** @param {{ perKategori?: Array<{ kategori: string, total: number, hadir: number, tidak: number, belum: number }>, total?: { semua: number, hadir: number, tidak: number, belum: number, undangan: number } }|null} r */
export function formatTamuRekap(r) {
  if (!r) return '';
  const t = r.total || { semua: 0, hadir: 0, tidak: 0, belum: 0, undangan: 0 };
  const baris = ['📨 *Rekap Tamu*',
    `◉ Total : ${t.semua} — hadir ${t.hadir}, tidak ${t.tidak}, belum kabar ${t.belum}, undangan tercatat ${t.undangan}`];
  if (!r.perKategori?.length) baris.push('◉ (daftar tamu kosong)');
  for (const k of r.perKategori || []) baris.push(`◉ ${k.kategori} : ${k.hadir} hadir / ${k.tidak} tidak / ${k.belum} belum — total ${k.total}`);
  return baris.join('\n');
}

// ── 5. Generator undangan teks ─────────────────────────────────────────────

const PEMBUKA_UNDANGAN = {
  pernikahan: 'Dengan memohon rahmat dan ridha Allah SWT, kami bermaksud menyelenggarakan pernikahan kami:',
  khitan: 'Dengan penuh rasa syukur, kami bermaksud menyelenggarakan acara khitan putra/putri kami:',
  syukuran: 'Alhamdulillah, atas limpahan rahmat dan karunia Allah SWT, kami bermaksud menyelenggarakan syukuran:',
  rapat: 'Dengan hormat, kami bermaksud mengundang untuk menghadiri rapat:',
};

/** Generator teks undangan formal — kalimat pembuka berbeda per jenis. @param {{ jenis?: string, nama1?: string, nama2?: string, tanggal?: string, waktu?: string, tempat?: string, penyelenggara?: string }} p @returns {string} teks undangan siap kirim */
export function undanganTeks({ jenis, nama1, nama2 = '', tanggal, waktu, tempat, penyelenggara } = {}) {
  const j = String(jenis ?? '').trim().toLowerCase();
  if (!UNDANGAN_JENIS.includes(j)) throw new Error(`Jenis undangan harus salah satu: ${UNDANGAN_JENIS.join(', ')}.`);
  const n1 = teks(nama1, 'Nama1 wajib 1-60 karakter.', 1, 60);
  const n2 = String(nama2 ?? '').trim().slice(0, 60);
  const tg = tanggalValid(tanggal, 'Tanggal wajib format YYYY-MM-DD.');
  const wk = jamValid(waktu, 'Waktu wajib format HH:mm.');
  const tp = teks(tempat, 'Tempat wajib 1-100 karakter.', 1, 100);
  const py = teks(penyelenggara, 'Penyelenggara wajib 1-60 karakter.', 1, 60);
  const hari = HARI_NAMA[new Date(`${tg}T00:00:00Z`).getUTCDay()];
  const siapa = n2 ? `${n1} & ${n2}` : n1;
  return [
    '*UNDANGAN*', '', PEMBUKA_UNDANGAN[j], '',
    `◉ Nama : ${siapa}`, `◉ Tanggal : ${hari}, ${tg}`, `◉ Waktu : ${wk} WIB`,
    `◉ Tempat : ${tp}`, `◉ Penyelenggara : ${py}`,
    '', 'Merupakan suatu kehormatan dan kebahagiaan bagi kami apabila berkenan hadir.',
  ].join('\n');
}

// ── 6. Pembagi kelompok ────────────────────────────────────────────────────

/** Acak lalu bagikan peserta ke kelompok dengan ukuran merata (selisih ≤ 1). @param {string[]} peserta @param {number} jumlahKelompok 2-10 @param {{ rand?: () => number }} [p] rand injeksi untuk test (default Math.random) @returns {{ kelompok: string[][], jumlah: number }} */
export function bagiKelompok(peserta, jumlahKelompok, { rand } = {}) {
  const daftar = daftarPeserta(peserta);
  const n = angkaInt(jumlahKelompok, `Jumlah kelompok harus angka ${KELOMPOK_MIN}-${KELOMPOK_MAX}.`, KELOMPOK_MIN, KELOMPOK_MAX);
  if (daftar.length < n) throw new Error(`Peserta (${daftar.length}) tidak boleh lebih sedikit dari jumlah kelompok (${n}).`);
  const acak = shuffle(daftar, rand);
  const kelompok = /** @type {string[][]} */ (Array.from({ length: n }, () => []));
  acak.forEach((nama, i) => kelompok[i % n].push(nama));
  return { kelompok, jumlah: n };
}
/** @param {{ kelompok?: string[][], jumlah?: number }|null} r */
export function formatBagiKelompok(r) {
  if (!r) return '';
  const baris = (r.kelompok || []).map((k, i) => `◉ Kelompok ${i + 1} (${k.length}): ${k.join(', ')}`);
  return `👥 *Pembagian Kelompok (${r.jumlah} kelompok)*\n${baris.join('\n')}`;
}

// ── 7. Undian pemenang adil ────────────────────────────────────────────────

/** Undi pemenang tanpa dobel (shuffle + slice). @param {string[]} peserta @param {number} jumlahPemenang 1-10 @param {{ rand?: () => number }} [p] rand injeksi untuk test @returns {{ pemenang: string[], peserta: string[] }} */
export function undian(peserta, jumlahPemenang, { rand } = {}) {
  const daftar = daftarPeserta(peserta);
  const n = angkaInt(jumlahPemenang, `Jumlah pemenang harus angka 1-${UNDIAN_MAX}.`, 1, UNDIAN_MAX);
  if (n > daftar.length) throw new Error(`Pemenang (${n}) tidak boleh lebih banyak dari peserta (${daftar.length}).`);
  return { pemenang: shuffle(daftar, rand).slice(0, n), peserta: daftar };
}
/** @param {{ pemenang?: string[] }|null} r */
export function formatUndian(r) {
  if (!r) return '';
  const baris = (r.pemenang || []).map((p, i) => `◉ ${i + 1}. *${p}*`);
  return `🎉 *Pemenang Undian*\n${baris.join('\n')}`;
}

// ── 8. Buku kas komunitas (event.json namespaced 'kas') ────────────────────

/** @typedef {{ id: string, jenis: 'masuk'|'keluar', jumlah: number, keterangan: string, tanggal: string, ts: number }} KasKomunitasRec */

/** Catat transaksi kas masuk/keluar (maks 300 per grup). @param {string} chatId @param {{ jenis?: string, jumlah?: number, keterangan?: string }} p @returns {KasKomunitasRec} */
export function kasKomunitasCatat(chatId, { jenis, jumlah, keterangan } = {}) {
  const j = String(jenis ?? '').trim().toLowerCase();
  if (j !== 'masuk' && j !== 'keluar') throw new Error('Jenis kas harus "masuk" atau "keluar".');
  const n = angkaInt(jumlah, `Jumlah kas harus angka 1-${KAS_JUMLAH_MAX}.`, 1, KAS_JUMLAH_MAX);
  const ket = teks(keterangan, 'Keterangan wajib 1-100 karakter.', 1, 100);
  const list = ruang(chatId, 'kas', () => []);
  if (list.length >= KAS_MAX) throw new Error(`Buku kas penuh (maks ${KAS_MAX} transaksi). Rekap dan arsipkan dulu.`);
  /** @type {KasKomunitasRec} */
  const rec = { id: unikId(list, 'kk', 4), jenis: /** @type {'masuk'|'keluar'} */ (j), jumlah: n, keterangan: ket, tanggal: wibToday(), ts: Date.now() };
  list.push(rec);
  save();
  return salin(rec);
}
function ringkasKas(list) {
  const masuk = list.reduce((a, t) => a + (t.jenis === 'masuk' ? t.jumlah : 0), 0);
  const keluar = list.reduce((a, t) => a + (t.jenis === 'keluar' ? t.jumlah : 0), 0);
  return { masuk, keluar, saldo: masuk - keluar, jumlahTransaksi: list.length };
}
/** Saldo kas keseluruhan chat. @param {string} chatId @returns {{ masuk: number, keluar: number, saldo: number, jumlahTransaksi: number }} */
export function kasKomunitasSaldo(chatId) { return ringkasKas(db[chatId]?.kas || []); }
/** Rekap kas rentang ('7'|'30'|'semua'): total dalam rentang + saldo akhir keseluruhan + 5 transaksi terakhir (terbaru dulu). @param {string} chatId @param {{ rentang?: string }} [p]
 * @returns {{ rentang: string, totalMasuk: number, totalKeluar: number, saldo: number, transaksi: KasKomunitasRec[] }} */
export function kasKomunitasRekap(chatId, { rentang } = {}) {
  const r = rentang == null || String(rentang).trim() === '' ? 'semua' : String(rentang).trim().toLowerCase();
  if (!KAS_RENTANG.includes(r)) throw new Error('Rentang rekap harus "7", "30", atau "semua".');
  const list = db[chatId]?.kas || [];
  const dalam = list.filter((t) => r === 'semua' || t.ts >= Date.now() - Number(r) * DAY_MS);
  const total = ringkasKas(dalam);
  return { rentang: r, totalMasuk: total.masuk, totalKeluar: total.keluar, saldo: ringkasKas(list).saldo, transaksi: dalam.slice(-5).reverse().map(salin) };
}
/** @param {{ masuk?: number, keluar?: number, saldo?: number, jumlahTransaksi?: number }|null} s */
export function formatKasKomunitasSaldo(s) {
  if (!s) return '';
  return [
    '💰 *Saldo Kas Komunitas*',
    `◉ Masuk : Rp ${rp(s.masuk)}`, `◉ Keluar : Rp ${rp(s.keluar)}`,
    `◉ Saldo : Rp ${rp(s.saldo)}`,
    `◉ Transaksi tercatat : ${s.jumlahTransaksi ?? 0}`,
  ].join('\n');
}
/** @param {{ rentang?: string, totalMasuk?: number, totalKeluar?: number, saldo?: number, transaksi?: KasKomunitasRec[] }|null} r */
export function formatKasKomunitasRekap(r) {
  if (!r) return '';
  const label = r.rentang === 'semua' ? 'semua waktu' : `${r.rentang} hari terakhir`;
  const trx = r.transaksi || [];
  return [
    `📊 *Rekap Kas Komunitas (${label})*`,
    `◉ Total masuk : Rp ${rp(r.totalMasuk)}`, `◉ Total keluar : Rp ${rp(r.totalKeluar)}`,
    `◉ Saldo akhir : Rp ${rp(r.saldo)}`, '',
    '*5 transaksi terakhir:*',
    ...(trx.length
      ? trx.map((t) => `◉ ${t.tanggal} \`${t.id}\` ${t.jenis === 'masuk' ? '+' : '-'} Rp ${rp(t.jumlah)} — ${t.keterangan}`)
      : ['◉ (belum ada transaksi)']),
  ].join('\n');
}

// ── 9. Pinjam barang komunitas (event.json namespaced 'pinjam') ────────────

/** @typedef {{ nama: string, stok: number, pinjaman: Record<string, number> }} BarangRec */
/** @typedef {{ nama: string, tersedia: number, dipinjam: number, peminjam: Array<{ peminjam: string, jumlah: number }> }} BarangStatus */

/** Tambah stok barang (item baru atau nambah jumlah yang sudah ada; maks 50 item). @param {string} chatId @param {{ nama?: string, jumlah?: number }} p @returns {BarangRec} */
export function barangAdd(chatId, { nama, jumlah } = {}) {
  const nm = teks(nama, 'Nama barang wajib 1-40 karakter.', 1, 40);
  const n = angkaInt(jumlah, `Jumlah barang harus angka 1-${BARANG_JUMLAH_MAX}.`, 1, BARANG_JUMLAH_MAX);
  const gudang = ruang(chatId, 'pinjam', () => ({}));
  const key = nm.toLowerCase();
  if (!gudang[key]) {
    if (Object.keys(gudang).length >= BARANG_MAX) throw new Error(`Maksimal ${BARANG_MAX} item barang per grup.`);
    gudang[key] = { nama: nm, stok: n, pinjaman: {} };
  } else gudang[key].stok += n;
  save();
  return salin(gudang[key]);
}
/** @returns {BarangRec} */
function cariBarang(chatId, nama) {
  const key = String(nama ?? '').trim().toLowerCase();
  const rec = (db[chatId]?.pinjam || {})[key];
  if (!rec) throw new Error(`Barang "${String(nama ?? '').trim()}" belum terdaftar. Cek lewat .pinjam list.`);
  return rec;
}
/** Pinjam barang — stok harus cukup, stok berkurang (keluar). @param {string} chatId @param {string} nama @param {number} jumlah @param {string} peminjam @returns {BarangRec} */
export function barangPinjam(chatId, nama, jumlah, peminjam) {
  const pj = teks(peminjam, 'Nama peminjam wajib diisi.', 1, 40);
  const n = angkaInt(jumlah, `Jumlah pinjam harus angka 1-${BARANG_JUMLAH_MAX}.`, 1, BARANG_JUMLAH_MAX);
  const rec = cariBarang(chatId, nama);
  if (n > rec.stok) throw new Error(`Stok ${rec.nama} tidak cukup (tersedia ${rec.stok}, minta ${n}).`);
  rec.stok -= n;
  rec.pinjaman[pj] = (rec.pinjaman[pj] || 0) + n;
  save();
  return salin(rec);
}
/** Barang kembali — jumlah tidak boleh melebihi yang sedang keluar. @param {string} chatId @param {string} nama @param {number} jumlah @returns {BarangRec} */
export function barangKembali(chatId, nama, jumlah) {
  const n = angkaInt(jumlah, `Jumlah kembali harus angka 1-${BARANG_JUMLAH_MAX}.`, 1, BARANG_JUMLAH_MAX);
  const rec = cariBarang(chatId, nama);
  const dipinjam = Object.values(rec.pinjaman).reduce((a, c) => a + c, 0);
  if (n > dipinjam) throw new Error(`Tidak bisa kembali ${n} — yang sedang keluar hanya ${dipinjam}.`);
  rec.stok += n;
  let sisa = n;
  for (const [pj, jml] of Object.entries(rec.pinjaman).sort((a, b) => b[1] - a[1])) {
    const potong = Math.min(sisa, jml);
    if (potong >= jml) delete rec.pinjaman[pj];
    else rec.pinjaman[pj] = jml - potong;
    sisa -= potong;
    if (!sisa) break;
  }
  save();
  return salin(rec);
}
/** Daftar barang: tersedia + dipinjam + siapa peminjamnya. @param {string} chatId @returns {Array<BarangStatus>} */
export function barangList(chatId) {
  const gudang = db[chatId]?.pinjam || {};
  return salin(Object.values(gudang).map((b) => ({
    nama: b.nama, tersedia: b.stok, dipinjam: Object.values(b.pinjaman).reduce((a, c) => a + c, 0),
    peminjam: Object.entries(b.pinjaman).map(([pj, jml]) => ({ peminjam: pj, jumlah: jml })),
  })));
}
/** Hapus item barang dari daftar (ditolak bila masih ada yang dipinjam). @param {string} chatId @param {string} nama @returns {boolean} */
export function barangHapus(chatId, nama) {
  const gudang = db[chatId]?.pinjam;
  const key = String(nama ?? '').trim().toLowerCase();
  if (!gudang?.[key]) throw new Error(`Barang "${String(nama ?? '').trim()}" belum terdaftar. Cek lewat .pinjam list.`);
  const dipinjam = Object.values(gudang[key].pinjaman).reduce((a, c) => a + c, 0);
  if (dipinjam > 0) throw new Error(`Masih ada ${dipinjam} ${gudang[key].nama} di luar — kembalikan dulu.`);
  delete gudang[key];
  save();
  return true;
}
/** @param {Array<BarangStatus>|null} list */
export function formatBarangList(list) {
  if (!list) return '';
  if (!list.length) return '📦 *Barang Komunitas*\n◉ (belum ada item)';
  const baris = list.map((b) => {
    const siapa = b.peminjam.map((p) => `${p.peminjam} (${p.jumlah})`).join(', ');
    return `◉ *${b.nama}* — tersedia ${b.tersedia}, dipinjam ${b.dipinjam}${siapa ? ` oleh ${siapa}` : ''}`;
  });
  return `📦 *Barang Komunitas*\n${baris.join('\n')}`;
}

// ── 10. Laporan pertumbuhan member bulanan ─────────────────────────────────

/** @typedef {{ bulan: string, member: number, delta: number|null, persen: number|null }} PertumbuhanRow */

/** Catat jumlah member untuk bulan 'YYYY-MM'. Satu entri per bulan; catat ulang = update. @param {string} chatId @param {{ bulan?: string, jumlahMember?: number }} p @returns {{ bulan: string, jumlahMember: number, diperbarui: boolean }} */
export function pertumbuhanCatat(chatId, { bulan, jumlahMember } = {}) {
  const b = String(bulan ?? '').trim();
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(b)) throw new Error('Bulan wajib format YYYY-MM (bulan 01-12).');
  const n = angkaInt(jumlahMember, `Jumlah member harus angka 0-${PERTUMBUHAN_ANGGOTA_MAX}.`, 0, PERTUMBUHAN_ANGGOTA_MAX);
  const data = ruang(chatId, 'pertumbuhan', () => ({}));
  const diperbarui = data[b] !== undefined;
  data[b] = n;
  save();
  return { bulan: b, jumlahMember: n, diperbarui };
}
/** Laporan per bulan (urut): member, delta & persen vs bulan sebelumnya (butuh ≥ 2 bulan), tren naik/turun/stabil dari rata-rata 3 delta terakhir. @param {string} chatId @returns {{ rows: PertumbuhanRow[], tren: 'naik'|'turun'|'stabil'|null, jumlahBulan: number }} */
export function pertumbuhanLaporan(chatId) {
  const data = db[chatId]?.pertumbuhan || {};
  const bulan = Object.keys(data).sort();
  const rows = bulan.map((b, i) => {
    if (i === 0) return { bulan: b, member: data[b], delta: null, persen: null };
    const prev = data[bulan[i - 1]];
    const delta = data[b] - prev;
    const persen = prev === 0 ? null : Math.round((delta / prev) * 1000) / 10;
    return { bulan: b, member: data[b], delta, persen };
  });
  const deltaAda = rows.map((r) => r.delta).filter((d) => d !== null);
  let tren = /** @type {'naik'|'turun'|'stabil'|null} */ (null);
  if (deltaAda.length) {
    const terakhir = deltaAda.slice(-3);
    const rata = terakhir.reduce((a, b) => a + b, 0) / terakhir.length;
    tren = rata > 0 ? 'naik' : rata < 0 ? 'turun' : 'stabil';
  }
  return { rows, tren, jumlahBulan: bulan.length };
}
/** @param {{ rows?: PertumbuhanRow[], tren?: string|null }|null} r */
export function formatPertumbuhan(r) {
  if (!r) return '';
  const baris = ['📈 *Pertumbuhan Member*'];
  for (const row of r.rows || []) {
    const deltaTxt = row.delta === null ? '' : ` (${row.delta > 0 ? '+' : ''}${row.delta})${row.persen === null ? '' : ` (${row.persen > 0 ? '+' : ''}${row.persen}%)`}`;
    baris.push(`◉ ${row.bulan}: ${row.member} member${deltaTxt}`);
  }
  if (!r.rows?.length) baris.push('◉ (belum ada data)');
  else if (r.rows.length < 2) baris.push('◉ Butuh minimal 2 bulan data untuk delta & tren.');
  else baris.push(`◉ Tren (3 bulan terakhir): *${r.tren}*`);
  return baris.join('\n');
}
