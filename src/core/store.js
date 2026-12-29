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

function messageKey(key) {
  return `${key.remoteJid}:${key.id}:${key.fromMe ? 'me' : 'them'}`;
}

function evictIfNeeded() {
  while (messages.size > MAX_MESSAGES) {
    const oldest = messages.keys().next().value;
    messages.delete(oldest);
  }
}

/** Simpan satu pesan (dipanggil dari messages.upsert & messaging-history.set). */
export function storeMessage(msg) {
  if (!msg?.key?.id || !msg.key.remoteJid) return;
  messages.set(messageKey(msg.key), msg);
  evictIfNeeded();
}

/** Ambil pesan tersimpan berdasarkan key — untuk opsi `getMessage` socket. */
export function getStoredMessage(key) {
  return messages.get(messageKey(key))?.message;
}

/** Cari pesan berdasarkan jid + id — untuk quoted message (getQuotedObj). */
export function loadMessage(jid, id) {
  for (const msg of messages.values()) {
    if (msg.key.remoteJid === jid && msg.key.id === id) return msg;
  }
  return null;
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
