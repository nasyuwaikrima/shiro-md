// Pesan notifikasi bergaya Shiro: kartu foto per-jenis alert + label channel.
// Penggabungan Library/replyy + Library/alertMessage.js + sistem dekorasi v7.

import { styleContext } from './style.js';

// Thumbnail asli base Shiro per jenis alert (masih hidup).
export const ALERT_THUMBS = {
  owner: 'https://files.catbox.moe/i5djoy',
  processing: 'https://files.catbox.moe/hfsd1x',
  input: 'https://files.catbox.moe/gnszki',
  premium: 'https://files.catbox.moe/7ollwi',
  limit: 'https://files.catbox.moe/ge5m7p',
};

export async function sendAlert(sock, m, title, text, thumbKind) {
  const contextInfo = await styleContext({
    title,
    thumbnailUrl: ALERT_THUMBS[thumbKind],
  });
  return sock.sendMessage(
    m.chat,
    { text: `【 ${title} 】\n\n${text}`, contextInfo },
    { quoted: m },
  );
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
