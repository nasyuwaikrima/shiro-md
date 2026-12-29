// Pesan notifikasi bergaya Shiro v2.4 — FINAL: SATU pesan interaktif,
// header FOTO PENUH apa adanya (perlakuan sama dengan banner .menu yang
// owner bilang "bersih") + body + footer + tombol. TANPA komposisi blur.
//
// Sejarah bentuk (jangan diulang eksperimennya):
// - v1: kartu externalAdReply → DITOLAK server tanpa ack (PR #16).
// - v1.1: teks polos → "kureng". v1.2: header besar → "jelek".
// - v2.0: kartu OG → "bagus tapi kurang tombol". v2.1: stack 2 pesan →
//   "kurang menyatu". v2.2: header kotak → "kebesaran thumbnail".
// - v2.3: banner album-art (kotak kecil di tengah latar blur besar) →
//   owner: "jelek banget, latar blur apaan".
// - v2.4 (kini): foto penuh apa adanya — tanpa sharp, tanpa komposisi.
//
// Header gagal (host mati)? Interactive tanpa header tetap terkirim
// (gambar + tombol); kalau kirim interaktif gagal total → fallback teks
// + label. Dekorasi tidak boleh mematikan pesan.

import { styleContext } from './style.js';
import { thumbnail } from '../config.js';

// Foto per jenis alert — dipakai apa adanya sebagai header (standar
// ukuran bebas, ideal 1200–1920 px lebar, JPG/PNG ≤ 2MB). Foto Shiro
// owner di shirocloud; sisanya art lama base (ganti kapan saja).
export const ALERT_THUMBS = {
  owner: 'https://files.catbox.moe/i5djoy',
  processing: 'https://files.catbox.moe/hfsd1x',
  input: 'https://shirocloud.nasyuwaikrima.cv/f/shiro/inputrequired',
  premium: 'https://files.catbox.moe/7ollwi',
  limit: 'https://files.catbox.moe/ge5m7p',
  error: thumbnail,
};

export async function sendAlert(sock, m, title, text, thumbKind) {
  const contextInfo = styleContext();
  const body = `【 ${title} 】\n\n${text}`;
  const thumbUrl = ALERT_THUMBS[thumbKind];

  try {
    return await sock.sendMessage(
      m.chat,
      {
        interactive: {
          ...(thumbUrl ? { header: { image: { url: thumbUrl } } } : {}),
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