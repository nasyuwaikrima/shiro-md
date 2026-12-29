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
    getMessage: async (key) => getStoredMessage(key),
    // Cache member group supaya pengiriman ke group konsisten (docs: socket-config).
    cachedGroupMetadata: async (jid) => getCachedGroupMetadata(jid),
  });

  attachSocketExtras(sock);

  sock.ev.on('creds.update', saveCreds);

  let pairingRequested = false;

  sock.ev.on('connection.update', async (update) => {
    const { connection, lastDisconnect, qr } = update;

    // Pairing code: WhatsApp siap begitu event `qr` pertama muncul.
    if (qr && phoneNumber && !pairingRequested) {
      pairingRequested = true;
      try {
        const code = await sock.requestPairingCode(phoneNumber, pairingCode);
        console.log(`\n🔗 Pairing code: ${code}`);
        console.log(
          'WhatsApp > Perangkat tertaut > Tautkan perangkat > "Tautkan dengan nomor telepon"\n',
        );
      } catch (err) {
        pairingRequested = false; // coba lagi di qr berikutnya
        console.error('Gagal meminta pairing code:', err.message);
      }
    }

    if (connection === 'open') {
      console.log(`✅ ${botName} terhubung ke WhatsApp`);
      for (const jid of autoFollowChannels) {
        try {
          await sock.newsletterFollow(jid);
        } catch {
          // channel mungkin sudah di-follow / tidak valid — abaikan
        }
      }
    }

    if (connection === 'close') {
      const statusCode = lastDisconnect?.error?.output?.statusCode;

      if (statusCode === DisconnectReason.loggedOut) {
        console.log(
          '❌ Session di-logout dari HP. Hapus folder session/ lalu jalankan ulang untuk pair lagi.',
        );
        process.exit(1);
      }

      if (statusCode === DisconnectReason.connectionReplaced) {
        console.log('❌ Session ini dipakai client lain. Berhenti.');
        process.exit(1);
      }

      // Docs: 401/403/411/440 semuanya butuh tindakan manusia — policy
      // default berhenti reconnect, jadi proses harus dihentikan dengan jelas.
      if (statusCode === DisconnectReason.forbidden) {
        console.log(
          '❌ WhatsApp menolak session (403). Buka WhatsApp di HP dan cek notifikasi/ban.',
        );
        process.exit(1);
      }

      if (statusCode === DisconnectReason.multideviceMismatch) {
        console.log(
          '❌ Session multidevice tidak cocok (411). Hapus session/ dan pair ulang.',
        );
        process.exit(1);
      }

      // Kode lain (408, 500, 503, 515) di-reconnect otomatis oleh Baileys.
      if (statusCode) {
        console.log(`♻️  Terputus (kode ${statusCode}) — menunggu reconnect otomatis...`);
      }
    }
  });

  sock.ev.on('call', (call) => {
    console.log('📞 EVENT PANGGILAN:', call?.[0]?.id || call?.id || 'call');
  });

  try {
    await sock.connect();
  } catch (err) {
    // connect() reject kalau koneksi tutup sebelum open dan tidak ada
    // reconnect berikutnya (mis. session fatal). Handler di atas sudah
    // menampilkan alasannya.
    console.error('Koneksi pertama gagal:', err?.message || err);
  }

  return sock;
}
