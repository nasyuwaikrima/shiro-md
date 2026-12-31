// Penyimpanan pesan & metadata group di memory.
//
// Pengganti `makeInMemoryStore` dari Baileys 6 yang sudah dihapus.
// Sesuai dokumentasi (baileys.wiki/concepts/data-store), Baileys 7 tidak
// menyimpan pesan — aplikasi yang menyimpan, lalu menyediakan `getMessage`
// ke socket supaya retry/resend dan quoted message bisa bekerja.
//
// Store ini bersifat in-memory (reset saat restart) dengan cap FIFO agar
// history sync ribuan pesan tidak menghabiskan memori.

import {
  updateMessageWithReaction,
  updateMessageWithPollUpdate,
  updateMessageWithEventResponse,
} from '@whiskeysockets/baileys';

const MAX_MESSAGES = 5000;

/** @type {Map<string, import('@whiskeysockets/baileys').WAMessage>} */
const messages = new Map();

// Index 'jid:id' → key messages (TD-16): loadMessage dulu scan linear O(n)
// sampai 5000 entri setiap quoted message — sekarang O(1). Cap & urutan
// sisip mengikuti `messages`; entri basi dibersihkan lazy saat lookup.
/** @type {Map<string, string>} */
const byId = new Map();

function messageKey(key) {
  return `${key.remoteJid}:${key.id}:${key.fromMe ? 'me' : 'them'}`;
}

function evictIfNeeded() {
  while (messages.size > MAX_MESSAGES) {
    const oldest = messages.keys().next().value;
    if (oldest === undefined) break;
    messages.delete(oldest);
  }
  while (byId.size > MAX_MESSAGES) {
    const oldestIdx = byId.keys().next().value;
    if (oldestIdx === undefined) break;
    byId.delete(oldestIdx);
  }
}

/** Simpan satu pesan (dipanggil dari messages.upsert & messaging-history.set). */
export function storeMessage(msg) {
  if (!msg?.key?.id || !msg.key.remoteJid) return;
  messages.set(messageKey(msg.key), msg);
  byId.set(`${msg.key.remoteJid}:${msg.key.id}`, messageKey(msg.key));
  evictIfNeeded();
}

/** Ambil pesan tersimpan berdasarkan key — untuk opsi `getMessage` socket. */
export function getStoredMessage(key) {
  return messages.get(messageKey(key))?.message;
}

/**
 * M20: pushName terakhir pengirim dari riwayat pesan — scan terbaru dulu
 * (urutan sisip dibalik), cocok DIGIT sehingga domain JID berbeda (PN vs
 * LID) tetap ketemu. Entri tanpa pushName dilewati — yang ditemukan
 * pesan bernama terakhir, bukan pesan terbaru.
 *
 * Sumber nama fallback welcome/goodbye: riwayat mencakup pesan
 * history-sync & yang ter-drop queue (disimpan sebelum dedupe/queue di
 * index.js — tidak lewat handler). Best-effort: null = tanpa history.
 *
 * @param {string} jid
 */
export function findRecentPushName(jid) {
  const digits = String(jid || '').replace(/\D/g, '');
  if (!digits) return null;
  const riwayat = [...messages.values()].reverse();
  for (const msg of riwayat) {
    if (!msg || msg.key?.fromMe) continue;
    const pengirim = msg.key?.participant || msg.key?.remoteJid || '';
    if (String(pengirim).replace(/\D/g, '') !== digits) continue;
    if (msg.pushName) return String(msg.pushName);
  }
  return null;
}

/** Cari pesan berdasarkan jid + id — untuk quoted message (getQuotedObj). */
export function loadMessage(jid, id) {
  const idx = `${jid}:${id}`;
  const key = byId.get(idx);
  if (key === undefined) return null;

  const msg = messages.get(key);
  if (!msg) {
    byId.delete(idx); // index menunjuk pesan yang sudah ter-evict
    return null;
  }
  return msg;
}

/**
 * Terapkan pembaruan pesan (status, delete, vote poll, jawaban event)
 * ke salinan yang tersimpan — pola docs data-store.
 *
 * Catatan: edit pesan TIDAK ditimpa kontennya di sini. Docs memperingatkan
 * edit hanya memuat caption, jadi menimpanya akan kehilangan media;
 * `applyMessageEdit` belum tersedia di 7.3.1, jadi pesan edit dibiarkan utuh.
 */
export function applyMessageUpdate(change) {
  if (!change?.key) return;
  const existing = messages.get(messageKey(change.key));
  if (!existing) return;

  const update = change.update || {};
  const { key, message, pollUpdates, eventResponses, ...rest } = update;
  Object.assign(existing, rest);

  // server_id baru dibutuhkan reaction/delete di channel.
  if (key?.server_id) existing.key.server_id = key.server_id;

  // Setiap update hanya membawa vote/jawaban baru — tambahkan, tak ganti.
  for (const vote of pollUpdates || []) updateMessageWithPollUpdate(existing, vote);
  for (const response of eventResponses || []) {
    updateMessageWithEventResponse(existing, response);
  }

  // message === null berarti dihapus untuk everyone; simpan apa adanya.
  if (message !== undefined && !message?.editedMessage) {
    existing.message = message;
  }
}

/** Terapkan reaksi pesan (docs: data-store — messages.reaction). */
export function applyReaction({ key, reaction }) {
  if (!key) return;
  const existing = messages.get(messageKey(key));
  if (existing && reaction) updateMessageWithReaction(existing, reaction);
}

// ---- Cache metadata group (untuk opsi `cachedGroupMetadata` socket) ----

/** @type {Map<string, object>} */
const groupCache = new Map();

export function cacheGroupMetadata(jid, meta) {
  if (jid && meta) groupCache.set(jid, meta);
}

export function getCachedGroupMetadata(jid) {
  return groupCache.get(jid);
}
