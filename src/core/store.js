// Penyimpanan pesan & metadata group di memory.
//
// Pengganti `makeInMemoryStore` dari Baileys 6 yang sudah dihapus.
// Sesuai dokumentasi (baileys.wiki/concepts/data-store), Baileys 7 tidak
// menyimpan pesan — aplikasi yang menyimpan, lalu menyediakan `getMessage`
// ke socket supaya retry/resend dan quoted message bisa bekerja.
//
// Store ini bersifat in-memory (reset saat restart) dengan cap FIFO agar
// history sync ribuan pesan tidak menghabiskan memori.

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

// ---- Cache metadata group (untuk opsi `cachedGroupMetadata` socket) ----

/** @type {Map<string, object>} */
const groupCache = new Map();

export function cacheGroupMetadata(jid, meta) {
  if (jid && meta) groupCache.set(jid, meta);
}

export function getCachedGroupMetadata(jid) {
  return groupCache.get(jid);
}

export function invalidateGroupMetadata(jid) {
  groupCache.delete(jid);
}
