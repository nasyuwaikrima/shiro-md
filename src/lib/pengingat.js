// Pengingat berulang/sekali jalan lokal: tersimpan di data/reminders.json
// (aman restart), dieksekusi tick 60 detik di index.js lewat runDue().
// Dipakai command .ingat / .pengingat (minum air, obat, kontrol kesehatan).

import { randomUUID } from 'node:crypto';
import { REMINDERS_DB } from '../paths.js';
import { JsonStore } from '../infrastructure/storage/json-store.js';

export const REMINDER_MAX_PER_CHAT = 10;
export const REMINDER_MIN_MENIT = 1;
export const REMINDER_MAX_MENIT = 10_080;
export const REMINDER_MAX_TEKS = 120;

const store = new JsonStore({ file: REMINDERS_DB });
const db = store.load();
if (!db.items) db.items = [];

function save() {
  store.write(db);
}

// Satu-shot yang jatuh tempo dihapus oleh runDue(); list tidak membuang
// item yang belum dieksekusi supaya tidak hilang diam-diam.
function bersihkan() {}

/**
 * Tambah pengingat.
 * @param {{ chat: string, userId: string, teks: string, intervalMenit: number, berulang?: boolean, now?: number }} opts
 */
export function tambahPengingat({ chat, userId, teks, intervalMenit, berulang = false, now = Date.now() }) {
  bersihkan();
  const isi = String(teks ?? '').trim().slice(0, REMINDER_MAX_TEKS);
  if (!chat || !isi) throw new Error('Teks pengingat wajib diisi.');
  const menit = Math.round(Number(intervalMenit));
  if (!Number.isFinite(menit) || menit < REMINDER_MIN_MENIT || menit > REMINDER_MAX_MENIT) {
    throw new Error(`Interval harus angka ${REMINDER_MIN_MENIT}-${REMINDER_MAX_MENIT} menit.`);
  }
  const milikChat = db.items.filter((r) => r.chat === chat);
  if (milikChat.length >= REMINDER_MAX_PER_CHAT) {
    throw new Error(`Maksimal ${REMINDER_MAX_PER_CHAT} pengingat per chat. Hapus dulu: .ingat hapus semua`);
  }
  const rec = {
    id: `rem-${randomUUID().slice(0, 6)}`,
    chat,
    userId,
    teks: isi,
    intervalMs: berulang ? menit * 60_000 : null,
    intervalMenit,
    nextAt: now + menit * 60_000,
    createdAt: now,
  };
  db.items.push(rec);
  save();
  return { ...rec };
}

/**
 * Eksekusi pengingat yang jatuh tempo. Berulang → nextAt maju; sekali →
 * dihapus. Return daftar yang harus dikirim.
 * @param {number} [now]
 */
export function runDuePengingat(now = Date.now()) {
  bersihkan();
  const due = [];
  for (const rec of db.items) {
    if (rec.nextAt > now) continue;
    due.push({ ...rec, berulang: Boolean(rec.intervalMs) });
    if (rec.intervalMs) {
      rec.nextAt = now + rec.intervalMs;
    } else {
      db.items = db.items.filter((r) => r.id !== rec.id);
    }
  }
  save();
  return due;
}

/** Daftar pengingat untuk satu chat. */
export function listPengingat(chat, now = Date.now()) {
  bersihkan();
  return db.items.filter((r) => r.chat === chat).map((r) => ({ ...r }));
}

/** Hapus pengingat by id atau semua milik chat. */
export function hapusPengingat(chat, id = null) {
  bersihkan();
  const sebelum = db.items.length;
  db.items = id
    ? db.items.filter((r) => !(r.chat === chat && r.id === id))
    : db.items.filter((r) => r.chat !== chat);
  const ada = db.items.length !== sebelum;
  if (ada) save();
  return ada;
}

/** Preset cepat: minum air / obat / kontrol dokter. */
export const PRESET_PENGINGAT = {
  air: { intervalMenit: 120, teks: 'Waktunya minum air putih 💧' },
  obat: { intervalMenit: 480, teks: 'Waktunya minum obat 💊' },
  kontrol: { intervalMenit: 10_080, teks: 'Jangan lupa jadwal kontrol kesehatan 🩺' },
};

/** Format daftar pengingat untuk balasan chat. */
export function formatListPengingat(items) {
  if (!items?.length) {
    return 'Belum ada pengingat aktif. Buat: .ingat <menit> <teks>';
  }
  const rows = items
    .map(
      (r) =>
        `◉ \`${r.id}\` — ${r.teks}\n  ${r.intervalMs ? `berulang tiap ${r.intervalMenit} mnt` : 'sekali jalan'} · pada ${new Date(r.nextAt).toISOString()}`,
    )
    .join('\n');
  return `⏰ *Pengingat Aktif* (${items.length})\n${rows}\n\nHapus: .ingat hapus <id|semua>`;
}
