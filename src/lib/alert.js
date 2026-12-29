// Pesan notifikasi bergaya Shiro v2.1 — kartu OG (link-preview) + tombol
// alternatif untuk alert blokir.
//
// Sejarah bentuk (jangan diulang eksperimennya):
// - v1: kartu externalAdReply → DITOLAK server tanpa ack (PR #16).
// - v1.1: teks polos → owner: "kureng".
// - v1.2: header image besar / gambar utuh → owner: "jelek, besar".
// - v2.0: kartu OG (previewType 0) → owner: "bagus, cuma kurang besar
//   dan kurang tombol".
// - v2.1 (kini): thumbnail kotak 500px (kartu lebih besar) + STACK pesan
//   tombol untuk alert blokir. Satu pesan dengan OG + tombol tidak mungkin —
//   protokol WhatsApp memisahkan preview (extendedTextMessage) dari
//   tombol (nativeFlow/interactiveMessage), jadi stack dua pesan.
//
// Alert sesaat (processing/input) = kartu OG saja, tanpa tombol.
// Thumbnail gagal? Alert tetap terkirim sebagai teks + label (URL channel
// di teks memicu OG otomatis). Dekorasi tidak boleh mematikan pesan.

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

const MAX_DESC = 140;

// Jenis alert yang dapat pesan tombol (blokir = butuh aksi user).
const WITH_BUTTONS = new Set(['owner', 'premium', 'limit', 'error', undefined]);

// Pesan tombol kedua (stack) — plain tanpa contextInfo supaya kartu OG
// tetap jadi bintang pesan. Tombol selalu command yang bisa jalan.
function buttonContent() {
  return {
    interactive: {
      body: '👇 Alternatif — ketuk tombol:',
      footer: '◇ ꜱʜɪʀᴏ ʙᴏᴛ ◇',
      nativeFlow: {
        buttons: [
          { type: 'quick_reply', id: '.menu', text: '📜 Menu' },
          { type: 'quick_reply', id: '.owner', text: '👑 Owner' },
        ],
      },
    },
  };
}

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
    const sent = await sock.sendMessage(m.chat, content, { quoted: m });
    if (WITH_BUTTONS.has(thumbKind)) {
      await sock.sendMessage(m.chat, buttonContent(), { quoted: m });
    }
    return sent;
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

  systemErrorAlert(text) {
    return this.send(text, '⚠️ SYSTEM ERROR', 'error');
  }
}