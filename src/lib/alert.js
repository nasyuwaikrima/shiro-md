// Pesan notifikasi bergaya Shiro v2.3 — FINAL (dipilih owner dari opsi
// A/B/C/D): SATU pesan interaktif — banner album-art (latar blur +
// thumbnail tajam di tengah) + body + footer + tombol. Tanpa link channel
// di teks (feedback: "lebih rapi tanpa link") — branding channel tetap
// lewat label forwardedNewsletterMessageInfo.
//
// Sejarah bentuk (jangan diulang eksperimennya):
// - v1: kartu externalAdReply → DITOLAK server tanpa ack (PR #16).
// - v1.1: teks polos → "kureng". v1.2: header landscape besar → "jelek".
// - v2.0: kartu OG (previewType 0) → "bagus tapi kurang besar + kurang
//   tombol". v2.1: stack OG + pesan tombol → "kurang menyatu, 2 pesan".
// - v2.2: SATU interactive header kotak → "kebesaran thumbnail".
// - v2.3 (kini): opsi B yang di-approve — banner album-art ogBanner()
//   (thumbnail proper di tengah latar blur) + tombol, link channel di
//   teks dibuang.
//
// Protokol WhatsApp tidak mengizinkan link-preview (extendedTextMessage)
// digabung tombol (nativeFlow) dalam satu pesan — interactiveMessage
// satu-satunya bentuk "gambar + tombol = 1 bubble".
//
// Banner gagal (host mati)? Interactive tanpa header tetap terkirim
// (gambar + tombol); kalau kirim interaktif gagal total → fallback teks
// + label. Dekorasi tidak boleh mematikan pesan.

import { styleContext, ogBanner } from './style.js';
import { thumbnail } from '../config.js';

// Thumbnail asli base Shiro per jenis alert (masih hidup) + logo bot
// untuk SYSTEM ERROR.
export const ALERT_THUMBS = {
  owner: 'https://files.catbox.moe/i5djoy',
  processing: 'https://files.catbox.moe/hfsd1x',
  // Standar owner (29 Des): master KOTAK 1:1 di shirocloud — bot crops
  // otomatis (500² kartu OG, 380² + latar blur 1200×675 banner).
  input: 'https://shirocloud.nasyuwaikrima.cv/f/shiro/inputrequired',
  premium: 'https://files.catbox.moe/7ollwi',
  limit: 'https://files.catbox.moe/ge5m7p',
  error: thumbnail,
};

export async function sendAlert(sock, m, title, text, thumbKind) {
  const contextInfo = styleContext();
  const body = `【 ${title} 】\n\n${text}`;

  // Banner album-art: thumbnail tajam di tengah latar blur — proper,
  // tidak melebar seperti header biasa (keputusan owner: opsi B).
  const banner = await ogBanner(ALERT_THUMBS[thumbKind]);

  try {
    return await sock.sendMessage(
      m.chat,
      {
        interactive: {
          ...(banner ? { header: { image: banner } } : {}),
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
    // Interaktif gagal total — alert wajib tetap sampai sebagai teks + label.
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