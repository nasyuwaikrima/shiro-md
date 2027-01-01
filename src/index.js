// Entry point Shiro MD.
//
// Alur: installProcessGuards() → createSocket() (auth + koneksi + pairing) →
// pasangkan event messages.upsert / group events → handler.js memproses
// tiap pesan. Shutdown & cleanup terpusat di core/lifecycle.js.
//
// Jalankan:  npm start   (produksi)
//            npm run dev (auto-restart saat file berubah)

import pkg from '../package.json' with { type: 'json' };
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
import { sweepBans } from './lib/bans.js';
import { sweepGroups } from './lib/groups.js';
import { sweepGuardian, guardianActive } from './lib/guardian.js';
import { handleJoinRequest, sweepEntrySecurity } from './lib/entry-security.js';
import { sweepAnalytics } from './lib/analytics-store.js';
import { sweepChatStats } from './lib/chat-stats.js';
import { runDue as runDueAutomations } from './lib/automation.js';
import { runDuePengingat } from './lib/pengingat.js';
import { sweepIdempotency } from './lib/idempotency.js';
import {
  sweepSubscriptions,
  checkReminders,
  expiredGroupsPendingLeave,
  markGroupLeft,
} from './lib/subscription.js';
import { isUserQuietHours } from './lib/users.js';
import { snapshotDataDir, BACKUP_INTERVAL_MS } from './infrastructure/storage/backup-manager.js';
import { messageDedup as dedup, messageQueue as queue } from './core/message-processing.js';
import { count as metricsCount } from './infrastructure/metrics/metrics.js';
import { connectionMonitor } from './core/connection.js';
import { installProcessGuards, markRunning, onShutdown, shutdown, runtime } from './core/lifecycle.js';
import { createLogger } from './infrastructure/logger/logger.js';
import { classifyError } from './errors/index.js';
import {
  botName, ownerCenterToken, ownerCenterHost, ownerCenterPort, ownerCenterProxy,
} from './config.js';
import { createOwnerCenter } from './center/server.js';
import { runProxyCommand } from './center/proxy.js';

const log = createLogger('main');

installProcessGuards();

console.log(`
╔══════════════════════════════════════╗
║          ${botName.toUpperCase().padEnd(30)}║
║   WhatsApp Bot • Baileys 7 • ESM     ║
╚══════════════════════════════════════╝
`);
log.info(`${botName} boot dimulai`, { versi: pkg.version });

const sock = await createSocket();
markRunning();
log.info('socket siap — event terpasang', { state: runtime.state });

// Antrean preview desain pesan → WhatsApp owner (data/previews/*.json).
startPreviewQueue(sock);

// ---- Owner Center (M16 read-only + M17 command proxy) ----
// Matang TOTAL tanpa OWNER_CENTER_TOKEN (fail-closed) — tidak ada default
// token. Default bind loopback; ekspos ke jaringan hanya lewat
// OWNER_CENTER_HOST eksplisit. Jalur tulis POST /api/command opt-in
// via OWNER_CENTER_PROXY=1 (trust model: pemegang token = setara owner).
if (ownerCenterToken) {
  const proxyOn = ownerCenterProxy === '1' || ownerCenterProxy === 'true';
  const center = createOwnerCenter({
    token: ownerCenterToken,
    host: ownerCenterHost,
    port: ownerCenterPort,
    proxy: proxyOn
      ? { enabled: true, execute: (payload) => runProxyCommand(sock, payload) }
      : { enabled: false },
  });
  center
    .start()
    .catch((e) => log.error('Owner Center gagal start — bot tetap jalan', { error: e }));
  onShutdown(() => center.close(), 'owner-center');
  log.info('Owner Center dimuat', { proxy: proxyOn ? 'aktif' : 'nonaktif (read-only)' });
} else {
  log.info('Owner Center nonaktif — set OWNER_CENTER_TOKEN untuk aktivasi');
}

// ---- Message processing engine (Phase 02) ----
// Penerimaan event dipisah dari eksekusi: normalisasi → store → dedupe →
// queue (urutan per chat, concurrency terbatas, timeout per task).
// Instance singleton di core/message-processing.js — juga dibaca .health.
onShutdown(() => queue.stop(), 'message-queue');
onShutdown(() => connectionMonitor.markStopped(), 'connection-monitor');

sock.ev.on('messages.upsert', async ({ messages, type }) => {
  for (const mek of messages) {
    if (!mek.message) continue;
    metricsCount('messages.received');

    // Buka bungkus ephemeral (disappearing messages).
    let msg = mek;
    if (Object.keys(mek.message)[0] === 'ephemeralMessage') {
      const inner = mek.message.ephemeralMessage?.message;
      if (inner) msg = { ...mek, message: inner };
    }

    storeMessage(msg);

    if (type !== 'notify') continue;
    if (msg.key?.remoteJid === 'status@broadcast') continue;

    // Redelivery WhatsApp setelah reconnect membawa id pesan sama —
    // dedupe in-memory menahan eksekusi ganda sebelum reaching handler.
    const dedupeKey = `${msg.key?.remoteJid}:${msg.key?.id}`;
    if (dedup.isDuplicate(dedupeKey)) {
      metricsCount('messages.dedupe_skipped');
      log.debug('pesan duplikat dilewati', { key: dedupeKey });
      continue;
    }

    queue.enqueue({
      chatId: msg.key?.remoteJid,
      id: msg.key?.id,
      run: async () => {
        try {
          const m = smsg(sock, msg);
          await handler(sock, m);
        } catch (err) {
          metricsCount('errors.processing');
          log.error('gagal memproses pesan', {
            error: err,
            kategori: classifyError(err),
            chat: msg.key?.remoteJid,
          });
        }
      },
    });
  }
});

// ---- Update pesan: status, delete, vote poll (docs: data-store) ----
sock.ev.on('messages.update', (updates) => {
  for (const change of updates || []) applyMessageUpdate(change);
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

// Join approval request (M8) — event Baileys untuk permintaan join.
sock.ev.on('group.join-request', async (event) => {
  try {
    handleJoinRequest(event);
  } catch (e) {
    log.error('Group join-request error', { error: e });
  }
});

sock.ev.on('groups.update', async (updates) => {
  for (const { id } of updates || []) await refreshGroupMetadata(id);
});

// ---- Sweep kedaluwarsa (ban & premium grup) tiap jam — lazy check di
// handler tetap ada; sweep merapikan JSON tanpa menunggu dibaca.
// Reminder langganan H-7/H-3/H-1 + grace ikut di sini (M6). ----
let lastBackup = 0;
const sweeper = setInterval(() => {
  sweepBans();
  sweepGroups();
  sweepGuardian();
  sweepEntrySecurity();
  sweepAnalytics();
  sweepChatStats();
  sweepIdempotency();
  sweepSubscriptions();
  // M15: reminder langganan ditunda (bukan dibuang) saat user di jam
  // tenangnya — sweep berikutnya mencoba lagi karena belum ditandai.
  for (const [jid, text] of checkReminders(Date.now(), { isQuiet: isUserQuietHours })) {
    sock.sendMessage(jid, { text }).catch(() => {});
  }
  // Kebijakan keluar: langganan Group Pro yang grace-nya lewat tanpa
  // perpanjang → bot keluar dari grup (fitur sudah beku otomatis).
  for (const g of expiredGroupsPendingLeave()) {
    sock
      .groupLeave(g.subjectId)
      .then(() => markGroupLeft(g.id))
      .catch(() => {}); // gagal → dicoba lagi sweep berikutnya
  }
  if (Date.now() - lastBackup >= BACKUP_INTERVAL_MS) {
    lastBackup = Date.now();
    snapshotDataDir();
  }
}, 3600_000);
sweeper.unref?.();
onShutdown(() => clearInterval(sweeper), 'sweeper');

// ---- Tick automation (Phase 6) — 60 detik: pengumuman terjadwal +
// auto unlock lockdown. Satu loop ringan, tidak membuat antrean baru. ----
const automationTick = setInterval(async () => {
  try {
    const { announcements, unlocks } = runDueAutomations();
    for (const a of announcements) {
      // Fail-closed: pengumuman fitur Group Pro tidak dikirim bila
      // entitlement grup sudah hangus.
      if (!guardianActive(a.chat)) continue;
      sock.sendMessage(a.chat, { text: `📢 *Pengumuman*\n\n${a.text}` }).catch(() => {});
    }
    // ---- Pengingat premium (minum air/obat/kontrol) — dibuat via .ingat ----
    for (const r of runDuePengingat()) {
      sock
        .sendMessage(
          r.chat,
          {
            text:
              `⏰ *Pengingat*\n\n${r.teks}\n\n` +
              (r.berulang
                ? `_Berulang tiap ${r.intervalMenit} menit — hapus: .ingat hapus ${r.id}_`
                : '_Sekali jalan._'),
          },
        )
        .catch(() => {});
    }
    for (const chat of unlocks) {
      await sock.groupSettingUpdate(chat, 'not_announcement').catch(() => {});
      const meta = await sock.groupMetadata(chat).catch(() => null);
      if (meta) {
        sock.sendMessage(chat, { text: '🔓 Lockdown selesai — grup dibuka kembali.' }).catch(() => {});
      }
    }
  } catch {
    // gagal → dicoba lagi tick berikutnya
  }
}, 60_000);
automationTick.unref?.();
onShutdown(() => clearInterval(automationTick), 'automation-tick');

// ---- Graceful shutdown: semua cleanup terdaftar di lifecycle (LIFO) ----
for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => {
    log.info(`sinyal ${signal} diterima`);
    void shutdown(`signal ${signal}`, 0);
  });
}