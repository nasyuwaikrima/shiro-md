// Entry point Shiro MD.
//
// Alur: createSocket() (auth + koneksi + pairing) → pasangkan event
// messages.upsert / group events → handler.js memproses tiap pesan.
//
// Jalankan:  npm start   (produksi)
//            npm run dev (auto-restart saat file berubah)

import { createSocket } from './core/socket.js';
import { startPreviewQueue } from './core/preview.js';
import { smsg } from './core/serializer.js';
import {
  storeMessage,
  applyMessageUpdate,
  applyReaction,
  cacheGroupMetadata,
} from './core/store.js';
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

// Antrean preview desain pesan → WhatsApp owner (data/previews/*.json).
startPreviewQueue(sock);

// ---- Pesan masuk ----
// Semua pesan disimpan ke store (docs: data-store — resend & quoted).
// Hanya type 'notify' (real-time) yang diproses sebagai command.
sock.ev.on('messages.upsert', async ({ messages, type }) => {
  for (const mek of messages) {
    if (!mek.message) continue;

    // Buka bungkus ephemeral (disappearing messages).
    let msg = mek;
    if (Object.keys(mek.message)[0] === 'ephemeralMessage') {
      msg = { ...mek, message: mek.message.ephemeralMessage.message };
    }

    storeMessage(msg);

    if (type !== 'notify') continue;
    if (msg.key?.remoteJid === 'status@broadcast') continue;

    try {
      const m = smsg(sock, msg);
      await handler(sock, m);
    } catch (err) {
      console.error('Error memproses pesan:', err);
    }
  }
});

// ---- Update pesan: status, delete, vote poll (docs: data-store) ----
sock.ev.on('messages.update', (updates) => {
  for (const change of updates || []) applyMessageUpdate(change);

  // [DIAG] receipt pesan kiriman bot — bukti nyata sampai/tidaknya balasan
  // ke server. Status: 2=server_ack, 3=delivered, 4=read. Habis nanti
  // diagnosa, blok ini boleh dihapus.
  for (const change of updates || []) {
    if (change.key?.fromMe && change.update?.status !== undefined) {
      console.log(
        `[DIAG] → ${change.key.remoteJid} id=${change.key.id} status=${change.update.status}`,
      );
    }
  }
});

sock.ev.on('messages.reaction', (reactions) => {
  for (const item of reactions || []) applyReaction(item);
});

// ---- History sync: simpan ke store (untuk quoted message & resend) ----
sock.ev.on('messaging-history.set', ({ messages }) => {
  for (const msg of messages || []) storeMessage(msg);
});

// ---- Event group ----
// Cache metadata group di-refresh (bukan cuma di-invalidate) supaya
// cachedGroupMetadata selalu berisi data segar — pola docs: production.
async function refreshGroupMetadata(id) {
  if (!id) return;
  try {
    cacheGroupMetadata(id, await sock.groupMetadata(id));
  } catch {
    // group mungkin sudah ditinggalkan / tidak bisa dibaca
  }
}

sock.ev.on('group-participants.update', async (update) => {
  await refreshGroupMetadata(update.id);
  await GroupParticipants(sock, update);
});

sock.ev.on('groups.update', async (updates) => {
  for (const { id } of updates || []) {
    await refreshGroupMetadata(id);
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
