// Guardian Recovery (M12) — saat bot dicabut admin atau dikeluarkan dari
// grup aktif, proteksi berhenti diam-diam (guardian fail-safe: tanpa hak
// admin ia diam saja). Owner wajib kabari bahwa proteksi grup itu tidak
// jalan lagi; saat bot dipromosikan kembali, kirim kabar pulih.
//
// Data hanya in-memory (cooldown notifikasi + tanda keluar sengaja) —
// tidak ada store JSON baru. Insiden masuk incident log yang ada.

import { owner as configOwner } from '../config.js';
import { ownerJids } from './roster.js';
import { guardianActive } from './guardian.js';
import { recordIncident } from './incidents.js';
import { styleContext } from './style.js';
import { createLogger } from '../infrastructure/logger/logger.js';

const log = createLogger('recovery');

/** Jeda notifikasi per (grup, jenis) — anti spam replay event. */
export const NOTIFY_COOLDOWN = 10 * 60_000;
/** Masa tanda "bot keluar atas permintaan sendiri" (.leavegc). */
export const LEAVE_TTL = 60_000;

const lastNotify = new Map(); // `${chat}|${kind}` → epoch
const intentional = new Map(); // chat → epoch

const norm = (j) => String(j).replace(/:\d+@/, '@');
const digits = (j) => String(j).replace(/[^0-9]/g, '');

/** Tandai bot keluar atas permintaan sendiri — redam alarm "dikeluarkan". */
export function markIntentionalLeave(chat, now = Date.now()) {
  if (chat) intentional.set(chat, now);
}

export function clearIntentionalLeave(chat) {
  intentional.delete(chat);
}

export function isIntentionalLeave(chat, now = Date.now()) {
  const at = intentional.get(chat);
  if (at == null) return false;
  if (now - at > LEAVE_TTL) {
    intentional.delete(chat);
    return false;
  }
  return true;
}

/** Semua JID owner notifikasi (roster + config.owner, dedup). */
export function ownerNotifyJids() {
  const out = new Set(ownerJids.get());
  for (const o of configOwner) {
    const d = digits(o);
    if (d) out.add(`${d}@s.whatsapp.net`);
  }
  return [...out];
}

const TEXT = {
  demoted: (nama, chat) =>
    `🚨 *Proteksi grup mati*\n` +
    `Bot dicabut admin di *${nama}* — antilink/antispam/antiflood berhenti jalan sampai bot dipromosikan lagi.\n` +
    `ID: ${chat}`,
  removed: (nama, chat) =>
    `🚨 *Bot dikeluarkan*\n` +
    `Bot dikeluarkan dari *${nama}* — proteksi grup itu berhenti total.\n` +
    `ID: ${chat}`,
  promoted: (nama, chat) =>
    `✅ *Proteksi pulih*\n` +
    `Bot kembali admin di *${nama}* — antilink/antispam/antiflood aktif lagi.\n` +
    `ID: ${chat}`,
};

/**
 * Deteksi perubahan peran bot dari event participants. Murni — tanpa efek
 * samping. Null bila tidak relevan (bukan bot / grup tidak aktif / aksi
 * bukan demote-remove-promote / keluar sedang ditandai sengaja).
 *
 * @param {{ chat: string, action: string, subject?: string, jids?: string[],
 *   botIds?: string[], now?: number }} event
 */
export function detectBotRoleChange(event) {
  const {
    chat, action, subject = '', jids = [], botIds = [], now = Date.now(),
  } = event || {};
  if (!chat || !['demote', 'remove', 'promote'].includes(action)) return null;
  if (!guardianActive(chat)) return null;

  const botNorm = botIds.filter(Boolean).map(norm);
  const botDigit = new Set(botNorm.map(digits));
  const hit = jids.find(
    (j) => botNorm.includes(norm(j)) || botDigit.has(digits(j)),
  );
  if (!hit) return null;
  if (action === 'remove' && isIntentionalLeave(chat, now)) return null;

  const kind = action === 'demote' ? 'demoted' : action === 'remove' ? 'removed' : 'promoted';
  const nama = subject || chat;
  return { kind, chat, subject: nama, botJid: hit, text: TEXT[kind](nama, chat) };
}

const AUTHOR_LABEL = {
  demoted: 'bot dicabut admin',
  removed: 'bot dikeluarkan',
  promoted: 'bot dipromosikan admin',
};

/**
 * Deteksi → cooldown → insiden → DM owner. Fail-soft per tujuan: satu
 * sendMessage gagal tidak mematikan sisanya. Return null bila tidak ada
 * yang dilakukan (tidak relevan / cooldown).
 *
 * @param {any} conn
 * @param {{ chat: string, action: string, subject?: string, jids?: string[],
 *   botIds?: string[], author?: any, now?: number }} event
 */
export async function handleBotRoleChange(conn, event) {
  const now = event?.now ?? Date.now();
  // Keluar sengaja (.leavegc) sekali pakai: event remove pertama menyerap
  // tanda lalu berhenti — remove nyata berikutnya tetap alarm.
  if (event?.action === 'remove' && isIntentionalLeave(event.chat, now)) {
    clearIntentionalLeave(event.chat);
    return null;
  }
  const found = detectBotRoleChange(event);
  if (!found) return null;

  const key = `${found.chat}|${found.kind}`;
  const last = lastNotify.get(key) || 0;
  if (now - last < NOTIFY_COOLDOWN) return null;
  if (lastNotify.size > 500) {
    for (const [k, at] of lastNotify) {
      if (now - at > NOTIFY_COOLDOWN) lastNotify.delete(k);
    }
  }
  lastNotify.set(key, now);

  const a = event?.author;
  const author = a
    ? String(typeof a === 'string' ? a : a?.id || a?.pn || '')
    : '';
  recordIncident({
    type: `bot_${found.kind}`,
    chat: found.chat,
    actor: author || 'system',
    target: found.botJid,
    detail: `${AUTHOR_LABEL[found.kind]} di ${found.subject}`,
  });

  let notified = 0;
  for (const jid of ownerNotifyJids()) {
    try {
      await conn.sendMessage(jid, {
        text: found.text,
        contextInfo: styleContext(),
      });
      notified += 1;
    } catch (e) {
      log.warn('Notif owner gagal', { error: e, jid, kind: found.kind });
    }
  }
  return { ...found, notified };
}
