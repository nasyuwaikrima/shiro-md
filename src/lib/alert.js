// Pesan notifikasi bergaya Shiro v2.0 — kartu OG (link-preview):
// teks + linkPreview { matched-text, title, description, jpegThumbnail }
// + label channel. Ini bentuk yang owner minta: thumbnail + judul +
// deskripsi, seperti preview link Open Graph di WhatsApp.
//
// Sejarah bentuk (jangan diulang eksperimennya):
// - v1: kartu externalAdReply → DITOLAK server tanpa ack (PR #16).
// - v1.1: teks polos → owner: "kureng".
// - v1.2: header image besar / gambar utuh → owner: "jelek, besar".
// - v2.0 (final): previewType 0 extendedTextMessage — OG standar WhatsApp
//   (mekanisme link preview asli), terbukti diterima server.
//
// Thumbnail per jenis alert tetap (ALERT_THUMBS). Fetch thumbnail gagal?
// Alert tetap terkirim sebagai teks + label (URL channel di teks memicu
// OG otomatis dari halaman channel). Dekorasi tidak boleh mematikan pesan.

import { styleContext, ogThumb } from './style.js';
import { channelInvite } from '../config.js';

// Thumbnail asli base Shiro per jenis alert (masih hidup).
export const ALERT_THUMBS = {
  owner: 'https://files.catbox.moe/i5djoy',
  processing: 'https://files.catbox.moe/hfsd1x',
  input: 'https://files.catbox.moe/gnszki',
  premium: 'https://files.catbox.moe/7ollwi',
  limit: 'https://files.catbox.moe/ge5m7p',
};

const MAX_DESC = 140;

export async function sendAlert(sock, m, title, text, thumbKind) {
  const contextInfo = styleContext();
  const label = `【 ${title} 】\n\n${text}`;

  const content = { text: `${label}\n\n📢 ${channelInvite}`, contextInfo };

  const thumb = await ogThumb(ALERT_THUMBS[thumbKind]);
  if (thumb) {
    content.linkPreview = {
      'matched-text': channelInvite,
      title,
      description: text.replace(/\s*\n+\s*/g, ' ').slice(0, MAX_DESC),
      jpegThumbnail: thumb,
    };
  }

  try {
    return await sock.sendMessage(m.chat, content, { quoted: m });
  } catch (err) {
    // OG/gambar gagal — alert wajib tetap sampai sebagai teks + label.
    console.error('Alert OG gagal, fallback teks:', err.message);
    return sock.sendMessage(
      m.chat,
      { text: label, contextInfo },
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
}