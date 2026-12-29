// Entry point Shiro MD.
//
// Alur: createSocket() (auth + koneksi + pairing) → pasangkan event
// messages.upsert / group events → handler.js memproses tiap pesan.
//
// Jalankan:  npm start   (produksi)
//            npm run dev (auto-restart saat file berubah)

import { createSocket } from './core/socket.js';
import { smsg } from './core/serializer.js';
import { storeMessage, invalidateGroupMetadata } from './core/store.js';
import GroupParticipants from './lib/participants.js';
import handler from './handler.js';
import { botName } from './config.js';

console.log(`
╔══════════════════════════════════════╗
║          ${botName.toUpperCase().padEnd(30)}║
║   WhatsApp Bot • Baileys 7 • ESM     ║
╚══════════════════════════════════════╝
`);

const sock = await createSocket();

// ---- Pesan masuk ----
// Hanya type 'notify' (real-time) yang diproses sebagai command.
// History sync masuk lewat event terpisah di bawah.
sock.ev.on('messages.upsert', async ({ messages, type }) => {
  if (type !== 'notify') return;

  for (const mek of messages) {
    if (!mek.message) continue;
    if (mek.key?.remoteJid === 'status@broadcast') continue;

    // Buka bungkus ephemeral (disappearing messages).
    let msg = mek;
    if (Object.keys(mek.message)[0] === 'ephemeralMessage') {
      msg = { ...mek, message: mek.message.ephemeralMessage.message };
    }

    storeMessage(msg);

    try {
      const m = smsg(sock, msg);
      await handler(sock, m);
    } catch (err) {
      console.error('Error memproses pesan:', err);
    }
  }
});

// ---- History sync: simpan ke store (untuk quoted message & resend) ----
sock.ev.on('messaging-history.set', ({ messages }) => {
  for (const msg of messages || []) storeMessage(msg);
});

// ---- Event group ----
sock.ev.on('group-participants.update', async (update) => {
  invalidateGroupMetadata(update.id);
  await GroupParticipants(sock, update);
});

sock.ev.on('groups.update', (updates) => {
  for (const u of updates) {
    if (u.id) invalidateGroupMetadata(u.id);
  }
});

// ---- Safety net ----
sock.ev.on('error', (err) => {
  console.error('Socket error:', err?.message || err);
});

// ---- Graceful shutdown ----
for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => {
    console.log(`\n👋 ${botName} shutdown...`);
    try {
      sock.destroy();
    } catch {
      // abaikan saat socket sudah ditutup
    }
    process.exit(0);
  });
}
