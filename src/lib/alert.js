// Pesan notifikasi bergaya Shiro v1.2: interactiveMessage dengan header
// image per-jenis alert + body + SATU tombol fungsional.
//
// Sejarah bentuk (jangan diulang eksperimennya):
// - v1: kartu externalAdReply per-jenis → DITOLAK server tanpa ack (dibuang
//   PR #16; lihat DESIGN.md v1.1).
// - kandidat "gambar utuh + caption": ditolak owner — "fotonya jadi besar,
//   jelek di alert".
// - v1.2 (final): bentuk yang sama dengan .menu (di-approve owner) — banner
//   header image + teks + tombol.
//
// Tombol selalu command yang bisa langsung jalan (aturan desain) — jangan
// tombol hias. Header image gagal fetch? Alert fallback ke teks, pesan
// tidak pernah mati cuma karena dekorasi.

import { styleContext } from './style.js';

// Thumbnail asli base Shiro per jenis alert (masih hidup).
export const ALERT_THUMBS = {
  owner: 'https://files.catbox.moe/i5djoy',
  processing: 'https://files.catbox.moe/hfsd1x',
  input: 'https://files.catbox.moe/gnszki',
  premium: 'https://files.catbox.moe/7ollwi',
  limit: 'https://files.catbox.moe/ge5m7p',
};

const ALERT_BUTTONS = {
  owner: { id: '.owner', text: '👑 Owner' },
  premium: { id: '.owner', text: '👑 Owner' },
  limit: { id: '.owner', text: '👑 Owner' },
  processing: { id: '.menu', text: '📜 Menu' },
  input: { id: '.menu', text: '📜 Menu' },
};
const DEFAULT_BUTTON = { id: '.owner', text: '👑 Owner' };

export async function sendAlert(sock, m, title, text, thumbKind) {
  const contextInfo = styleContext();
  const label = `【 ${title} 】\n\n${text}`;
  const thumbUrl = ALERT_THUMBS[thumbKind];

  try {
    return await sock.sendMessage(
      m.chat,
      {
        interactive: {
          ...(thumbUrl ? { header: { image: { url: thumbUrl } } } : {}),
          body: label,
          footer: '◇ ꜱʜɪʀᴏ ʙᴏᴛ ◇',
          nativeFlow: { buttons: [ALERT_BUTTONS[thumbKind] || DEFAULT_BUTTON] },
        },
        contextInfo,
      },
      { quoted: m },
    );
  } catch (err) {
    // Header image gagal (host mati/network) — alert tetap terkirim.
    console.error('Alert interactive gagal, fallback teks:', err.message);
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