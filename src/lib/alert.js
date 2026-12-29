// Pesan notifikasi bergaya Shiro v2.2 — SATU pesan interaktif utuh:
// header image (thumbnail kotak per jenis) + body + footer + tombol.
//
// Sejarah bentuk (jangan diulang eksperimennya):
// - v1: kartu externalAdReply → DITOLAK server tanpa ack (PR #16).
// - v1.1: teks polos → "kureng". v1.2: header landscape besar → "jelek".
// - v2.0: kartu OG (previewType 0) → "bagus tapi kurang besar + kurang
//   tombol". v2.1: stack OG + pesan tombol → "kurang menyatu, dipisah
//   2 pesan".
// - v2.2 (kini): SATU interactiveMessage — bentuk yang sama dengan .menu
//   (yang di-approve owner): header image KOTAK 500px (bukan landscape
//   lebar) + body + footer + tombol quick reply. Satu bubble, menyatu.
//
// Protokol WhatsApp tidak mengizinkan link-preview (extendedTextMessage)
// digabung tombol (nativeFlow) dalam satu pesan — jadi satu-satunya bentuk
// "gambar + tombol = 1 pesan" ya interactiveMessage. Thumbnail kotak,
// bukan landscape = header tidak melebar.
//
// Header image gagal (host mati)? Alert fallback teks + label — dekorasi
// tidak boleh mematikan pesan.

import { styleContext, ogThumb } from './style.js';
import { channelInvite, thumbnail } from '../config.js';

// Thumbnail asli base Shiro per jenis alert (masih hidup) + logo bot
// untuk SYSTEM ERROR.
export const ALERT_THUMBS = {
  owner: 'https://files.catbox.moe/i5djoy',
  processing: 'https://files.catbox.moe/hfsd1x',
  input: 'https://files.catbox.moe/gnszki',
  premium: 'https://files.catbox.moe/7ollwi',
  limit: 'https://files.catbox.moe/ge5m7p',
  error: thumbnail,
};

export async function sendAlert(sock, m, title, text, thumbKind) {
  const contextInfo = styleContext();
  const label = `【 ${title} 】\n\n${text}`;
  const body = `${label}\n\n📢 ${channelInvite}`;

  // Thumbnail kotak 500px — buffer, bukan URL: kontrol rasio supaya
  // header tidak render landscape melebar (keluhan v1.2).
  const thumb = await ogThumb(ALERT_THUMBS[thumbKind]);

  try {
    return await sock.sendMessage(
      m.chat,
      {
        interactive: {
          ...(thumb ? { header: { image: thumb } } : {}),
          body,
          footer: '◇ ꜱʜɪʀᴏ ʙᴏᴛ ◇',
          nativeFlow: {
            buttons: [
              { type: 'quick_reply', id: '.menu', text: '📜 Menu' },
              { type: 'quick_reply', id: '.owner', text: '👑 Owner' },
            ],
          },
        },
        contextInfo,
      },
      { quoted: m },
    );
  } catch (err) {
    // Header image gagal — alert wajib tetap sampai sebagai teks + label.
    console.error('Alert interactive gagal, fallback teks:', err.message);
    return sock.sendMessage(
      m.chat,
      { text: body, contextInfo },
      { quoted: m },
    );
  }
}

export class AlertMessage {
  constructor(sock, m) {
    this.sock = sock;
    this.m = m;
  }

  send(text, title, thumbKind) {
    return sendAlert(this.sock, this.m, title, text, thumbKind);
  }

  ownerAccesAlert(text) {
    return this.send(text, '👑 OWNER ACCESS ONLY', 'owner');
  }

  proccessAlert(text) {
    return this.send(text, '⏳ PROCESSING REQUEST', 'processing');
  }

  queryAlert(text) {
    return this.send(text, '⚠️ INPUT REQUIRED', 'input');
  }

  premiumAlert(text) {
    return this.send(text, '💎 PREMIUM FEATURE', 'premium');
  }

  limitAlert(text) {
    return this.send(text, '🚫 LIMIT HABIS', 'limit');
  }

  systemErrorAlert(text) {
    return this.send(text, '⚠️ SYSTEM ERROR', 'error');
  }
}