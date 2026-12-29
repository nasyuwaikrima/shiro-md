// Pesan notifikasi bergaya (owner access, premium, limit, dll).
// Penggabungan Library/replyy + Library/alertMessage.js.
//
// Catatan Baileys 7: dekorasi externalAdReply/forwardedNewsletterMessageInfo
// sudah tidak diproses library lagi, jadi alert dikirim sebagai teks biasa
// dengan quoted. Untuk pesan bergambar, gunakan sendMessage({ image, caption }).

export function sendAlert(sock, m, title, text) {
  return sock.sendMessage(
    m.chat,
    { text: `【 ${title} 】\n\n${text}` },
    { quoted: m },
  );
}

export class AlertMessage {
  constructor(sock, m) {
    this.sock = sock;
    this.m = m;
  }

  send(text, title) {
    return sendAlert(this.sock, this.m, title, text);
  }

  ownerAccesAlert(text) {
    return this.send(text, '👑 OWNER ACCESS ONLY');
  }

  proccessAlert(text) {
    return this.send(text, '⏳ PROCESSING REQUEST');
  }

  queryAlert(text) {
    return this.send(text, '⚠️ INPUT REQUIRED');
  }

  premiumAlert(text) {
    return this.send(text, '💎 PREMIUM FEATURE');
  }

  limitAlert(text) {
    return this.send(text, '🚫 LIMIT HABIS');
  }
}
