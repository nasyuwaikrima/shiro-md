// Koneksi Baileys 7 — sesuai dokumentasi resmi (baileys.wiki):
//
// - `useSqliteAuthState`: session di SQLite (node:sqlite bawaan Node >= 22.13),
//   cross-process safe & atomik. Pengganti folder multi-file yang deprecated.
// - `autoConnect: false` + `defaultReconnectPolicy`: SATU socket seumur proses,
//   Baileys yang reconnect sendiri saat putus (backoff 1s→30s), dan berhenti
//   otomatis pada kode fatal (401 loggedOut, 440 replaced, 403, 411).
// - `version` tidak di-pin: pakai versi WhatsApp Web bawaan paket yang sudah
//   diuji rilis ini (anjuran dokumentasi).
// - Pairing code: tunggu event `qr` pertama, baru minta kode (8 karakter).

import fs from 'node:fs';
import readline from 'node:readline/promises';
import makeWASocket, {
  useSqliteAuthState,
  DisconnectReason,
  isJidBroadcast,
} from '@whiskeysockets/baileys';
import pino from 'pino';
import { SESSION_DIR, SESSION_DB } from '../paths.js';
import {
  logLevel,
  pairingCode,
  autoFollowChannels,
  botName,
} from '../config.js';
import { getStoredMessage, getCachedGroupMetadata } from './store.js';
import { attachSocketExtras, initSentCache } from './socket-extras.js';
import { createLogger } from '../infrastructure/logger/logger.js';
import { shutdown } from './lifecycle.js';
import { connectionMonitor } from './connection.js';

const log = createLogger('socket');

function askPhoneNumber() {
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });
  return rl
    .question('Masukkan nomor WhatsApp (contoh 628xxxx, tanpa +):\n> ')
    .then((answer) => {
      rl.close();
      return answer.replace(/\D/g, '');
    });
}

export async function createSocket() {
  fs.mkdirSync(SESSION_DIR, { recursive: true });
  initSentCache();

  const { state, saveCreds } = await useSqliteAuthState({ dbPath: SESSION_DB });

  // Session belum pair? Minta nomor dulu (hanya sekali, lalu tersimpan).
  /** @type {string|null} */
  let phoneNumber = null;
  if (!state.creds.registered) {
    phoneNumber = await askPhoneNumber();
  }

  const sock = makeWASocket({
    auth: state,
    autoConnect: false,
    logger: pino({ level: logLevel }),
    generateHighQualityLinkPreview: true,
    // Buang pesan broadcast list di sumber (docs: production — shouldIgnoreJid).
    shouldIgnoreJid: (jid) => !!isJidBroadcast(jid),
    // Required untuk resend/retry & quoted message (docs: data-store).
    // null → undefined: keduanya berarti "tidak ada" bagi Baileys.
    getMessage: async (key) => getStoredMessage(key) ?? undefined,
    // Cache member group supaya pengiriman ke group konsisten (docs: socket-config).
    cachedGroupMetadata: async (jid) =>
      /** @type {import('@whiskeysockets/baileys').GroupMetadata|undefined} */ (
        getCachedGroupMetadata(jid)
      ),
  });

  attachSocketExtras(sock);

  sock.ev.on('creds.update', saveCreds);

  // Watchdog monitor: kalau reconnect policy Baileys mandek (tidak online
  // dalam grace period) dan ws benar-benar closed, coba satu reconnect
  // manual. ReadyState lain berarti Baileys masih pegang koneksi — jangan
  // campur (reconnect ganda memicu connectionReplaced 440).
  connectionMonitor.setDegradeHook(() => {
    try {
      const readyState = /** @type {any} */ (sock.ws)?.readyState;
      if (readyState === undefined || readyState === 3) {
        log.warn('watchdog koneksi: mencoba reconnect manual');
        Promise.resolve(sock.connect()).catch((err) =>
          log.error('reconnect manual gagal', { error: err }),
        );
      }
    } catch (err) {
      log.warn('watchdog koneksi: cek reconnect manual gagal', { error: err });
    }
  });

  let pairingRequested = false;

  // ---- Batasan akun (docs: account-limits) ----
  // WhatsApp bisa membatasi akun: kuota pesan ke chat baru, atau blokir
  // outgoing sementara (time lock). Kalau kena, sendMessage tetap resolve
  // (server ack) tapi pesan TIDAK PERNAH sampai ke penerima — silent
  // suppression, persis gejala "sisi bot normal, sisi client kosong".
  async function reportAccountLimits() {
    try {
      const lock = await sock.fetchAccountReachoutTimelock();
      if (lock?.isActive) {
        const ends = lock.timeEnforcementEnds;
        log.warn(
          `TIME LOCK AKTIF — WhatsApp memblokir pesan keluar s.d. ${
            ends ? new Date(ends).toISOString() : ends
          } (tipe: ${lock.enforcementType || '?'})`,
        );
      } else {
        log.info('Reachout timelock: aman (tidak aktif).');
      }
    } catch (err) {
      log.warn(`Cek timelock gagal: ${err?.message || err}`);
    }
    try {
      const cap = await sock.fetchNewChatMessageCap();
      if (cap) {
        log.info(
          `Kuota chat baru: total=${cap.total_quota} used=${cap.used_quota} status=${cap.capping_status || '-'} cycleEnd=${cap.cycle_end_timestamp || '-'}`,
        );
      }
    } catch (err) {
      // WhatsApp boleh menolak query ini untuk akun tertentu — bukan error.
      log.info(`Kuota chat baru tidak bisa dibaca: ${err?.message || err}`);
    }
  }

  // Perubahan kuota dari server (docs: account-limits — watch for changes).
  sock.ev.on('message-capping.update', (info) => {
    log.info(
      `message-capping.update: total=${info?.total_quota} used=${info?.used_quota} status=${info?.capping_status || '-'}`,
    );
  });

  sock.ev.on('connection.update', async (update) => {
    const { connection, lastDisconnect, qr } = update;

    // Timelock juga dikirim berkala lewat connection.update (docs).
    if (update.reachoutTimeLock?.isActive) {
      const ends = update.reachoutTimeLock.timeEnforcementEnds;
      log.warn(
        `TIME LOCK (connection.update) — blokir outgoing s.d. ${
          ends ? new Date(ends).toISOString() : ends
        }`,
      );
    }

    // Pairing code: WhatsApp siap begitu event `qr` pertama muncul.
    if (qr) connectionMonitor.markConnecting();

    if (qr && phoneNumber && !pairingRequested) {
      pairingRequested = true;
      try {
        const code = await sock.requestPairingCode(phoneNumber, pairingCode);
        log.info(`Pairing code: ${code}`);
        log.info(
          'WhatsApp > Perangkat tertaut > Tautkan perangkat > "Tautkan dengan nomor telepon"',
        );
      } catch (err) {
        pairingRequested = false; // coba lagi di qr berikutnya
        log.error('Gagal meminta pairing code', { error: err });
      }
    }

    if (connection === 'open') {
      connectionMonitor.markOnline();
      log.info(`${botName} terhubung ke WhatsApp`);
      for (const jid of autoFollowChannels) {
        try {
          await sock.newsletterFollow(jid);
        } catch {
          // channel mungkin sudah di-follow / tidak valid — abaikan
        }
      }
      reportAccountLimits();
    }

    if (connection === 'close') {
      const statusCode = /** @type {any} */ (lastDisconnect?.error)?.output
        ?.statusCode;

      // Kode fatal = butuh tindakan manusia; sisanya Baileys reconnect sendiri.
      const FATAL_CODES = new Set([
        DisconnectReason.loggedOut,
        DisconnectReason.connectionReplaced,
        DisconnectReason.forbidden,
        DisconnectReason.multideviceMismatch,
      ]);
      if (statusCode) {
        connectionMonitor.markDisconnected(statusCode, {
          fatal: FATAL_CODES.has(statusCode),
          reason: statusCode === DisconnectReason.loggedOut ? 'loggedOut' : `code-${statusCode}`,
        });
      }

      if (statusCode === DisconnectReason.loggedOut) {
        log.error(
          'Session di-logout dari HP. Hapus folder session/ lalu jalankan ulang untuk pair lagi.',
        );
        void shutdown('loggedOut', 1);
      }

      if (statusCode === DisconnectReason.connectionReplaced) {
        log.error('Session ini dipakai client lain. Berhenti.');
        void shutdown('connectionReplaced', 1);
      }

      // Docs: 401/403/411/440 semuanya butuh tindakan manusia — policy
      // default berhenti reconnect, jadi proses harus dihentikan dengan jelas.
      if (statusCode === DisconnectReason.forbidden) {
        log.error(
          'WhatsApp menolak session (403). Buka WhatsApp di HP dan cek notifikasi/ban.',
        );
        void shutdown('forbidden', 1);
      }

      if (statusCode === DisconnectReason.multideviceMismatch) {
        log.error(
          'Session multidevice tidak cocok (411). Hapus session/ dan pair ulang.',
        );
        void shutdown('multideviceMismatch', 1);
      }

      // Kode lain (408, 500, 503, 515) di-reconnect otomatis oleh Baileys.
      if (statusCode) {
        log.warn(`Terputus (kode ${statusCode}) — menunggu reconnect otomatis...`);
      }
    }
  });

  sock.ev.on('call', (call) => {
    log.info(
      'Event panggilan masuk:',
      call?.[0]?.id || /** @type {any} */ (call)?.id || 'call',
    );
  });

  connectionMonitor.markConnecting();
  try {
    await sock.connect();
  } catch (err) {
    // connect() reject kalau koneksi tutup sebelum open dan tidak ada
    // reconnect berikutnya (mis. session fatal). Handler di atas sudah
    // menampilkan alasannya.
    log.error('Koneksi pertama gagal', { error: err });
  }

  return sock;
}
