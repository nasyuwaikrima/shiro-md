// Mood tracker lokal: catatan suasana hati harian per pengguna, tersimpan
// di data/mood.json (JsonStore) — aman restart. Dipakai command .mood.

import { MOOD_DB } from '../paths.js';
import { JsonStore } from '../infrastructure/storage/json-store.js';
import { wibDate } from './quotes.js';

export const MOOD_LEVELS = {
  1: { label: 'Berat sekali', emoji: '😖' },
  2: { label: 'Kurang baik', emoji: '😕' },
  3: { label: 'Biasa saja', emoji: '😐' },
  4: { label: 'Baik', emoji: '🙂' },
  5: { label: 'Ceria', emoji: '😄' },
};

export const MOOD_MAX_CATATAN = 100;

const store = new JsonStore({ file: MOOD_DB });
const db = store.load();

function save() {
  store.write(db);
}

function hariIni(now = Date.now()) {
  return wibDate(now).dateKey;
}

function akun(userId) {
  if (!db[userId]) db[userId] = { catatan: {} };
  return db[userId];
}

/**
 * Catat mood hari ini (menimpa catatan hari yang sama).
 * @param {string} userId
 * @param {{ level: number, catatan?: string, now?: number }} opts
 */
export function catatMood(userId, { level, catatan = '', now = Date.now() }) {
  const l = Math.round(Number(level));
  if (!MOOD_LEVELS[l]) {
    throw new Error('Level mood harus angka 1-5.');
  }
  const a = akun(userId);
  const tanggal = hariIni(now);
  const entry = {
    level: l,
    catatan: String(catatan ?? '').trim().slice(0, MOOD_MAX_CATATAN),
    at: now,
  };
  a.catatan[tanggal] = entry;
  // Simpan maksimal 90 hari terakhir.
  const kunci = Object.keys(a.catatan).sort();
  while (kunci.length > 90) {
    const hilang = kunci.shift();
    if (hilang) delete a.catatan[hilang];
  }
  save();
  return { tanggal, ...entry, label: MOOD_LEVELS[l].label, emoji: MOOD_LEVELS[l].emoji };
}

/**
 * Ringkasan mood: 7 hari terakhir, rata-rata, streak positif (level >= 4).
 * @param {string} userId
 * @param {{ now?: number, hari?: number }} [opts]
 */
export function ringkasanMood(userId, { now = Date.now(), hari = 7 } = {}) {
  const a = akun(userId);
  const jumlahHari = Math.max(1, Math.min(30, Math.round(Number(hari) || 7)));
  const tanggal = hariIni(now);
  const ms = 24 * 60 * 60 * 1000;
  const daftar = [];
  for (let i = jumlahHari - 1; i >= 0; i--) {
    const kunci = wibDate(now - i * ms).dateKey;
    const entry = a.catatan[kunci];
    daftar.push({ tanggal: kunci, ...entry });
  }
  const terisi = daftar.filter((d) => d.level);
  const rataRata = terisi.length
    ? Math.round((terisi.reduce((s, d) => s + d.level, 0) / terisi.length) * 10) / 10
    : 0;
  let streak = 0;
  for (let i = daftar.length - 1; i >= 0; i--) {
    if (daftar[i].level >= 4) streak++;
    else break;
  }
  const entriHariIni = a.catatan[tanggal];
  return {
    hariIni: entriHariIni ? { tanggal, ...entriHariIni } : null,
    daftar,
    terisi: terisi.length,
    rataRata,
    streak,
    selesaiHariIni: Boolean(entriHariIni),
  };
}

/** Format ringkasan untuk balasan chat. */
export function formatMood(r) {
  if (!r) return '';
  const baris = r.daftar
    .map((d) => {
      const info = d.level ? `${MOOD_LEVELS[d.level].emoji} ${MOOD_LEVELS[d.level].label}${d.catatan ? ` — ${d.catatan}` : ''}` : '· kosong';
      return `◉ ${d.tanggal}: ${info}`;
    })
    .join('\n');
  return (
    `🧠 *Mood Tracker* (terisi ${r.terisi}/${r.daftar.length})\n${baris}\n\n` +
    `◉ Rata-rata : ${r.rataRata || '-'}/5\n` +
    `◉ Streak baik: ${r.streak} hari\n` +
    (r.selesaiHariIni ? '✅ Hari ini sudah tercatat.' : 'Catat: .mood <1-5> [catatan]')
  );
}
