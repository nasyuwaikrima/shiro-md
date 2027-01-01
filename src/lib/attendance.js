// Absensi event grup — sesi disimpan di record grup (`attendance` di
// groups.json). Satu sesi aktif per grup; kode dipakai member untuk hadir.

import {
  getAttendance,
  setAttendance,
  ATTENDANCE_CODE_RE,
} from './groups.js';

export const ATTENDANCE_MIN_MINUTES = 1;
export const ATTENDANCE_MAX_MINUTES = 720;

export function normalizeAttendanceCode(raw) {
  return String(raw || '').trim().toLowerCase();
}

/** Buka sesi absensi baru. Return record atau null (validasi / sesi masih aktif). */
export function openAttendance(
  chat,
  { code, title = '', minutes, by = '', now = Date.now() },
) {
  const kode = normalizeAttendanceCode(code);
  if (!ATTENDANCE_CODE_RE.test(kode)) return null;
  const menit = Math.floor(Number(minutes));
  if (!Number.isInteger(menit) || menit < ATTENDANCE_MIN_MINUTES || menit > ATTENDANCE_MAX_MINUTES) {
    return null;
  }
  const cur = getAttendance(chat);
  if (cur && cur.endsAt > now) return null;
  return setAttendance(chat, {
    code: kode,
    title: String(title || '').trim() || 'Absensi',
    startedAt: now,
    endsAt: now + menit * 60_000,
    by,
    present: [],
  });
}

/** Tutup sesi absensi aktif dan kembalikan rekapnya. */
export function closeAttendance(chat, now = Date.now()) {
  const cur = getAttendance(chat);
  if (!cur) return null;
  setAttendance(chat, null);
  return { ...cur, closedAt: now };
}

/**
 * Catat kehadiran member.
 * @param {string} chat
 * @param {{ code: string, jid: string, name?: string, now?: number }} opts
 */
export function markAttendance(chat, { code, jid, name = '', now = Date.now() }) {
  const cur = getAttendance(chat);
  if (!cur) return { status: 'none' };
  if (now >= cur.endsAt) return { status: 'expired', record: cur };
  if (normalizeAttendanceCode(code) !== cur.code) return { status: 'wrong' };
  if (cur.present.some((p) => p.jid === jid)) return { status: 'duplicate', record: cur };
  cur.present.push({
    jid: String(jid),
    name: String(name || '').trim().slice(0, 60),
    at: now,
  });
  setAttendance(chat, cur);
  return { status: 'ok', record: getAttendance(chat), total: cur.present.length };
}
