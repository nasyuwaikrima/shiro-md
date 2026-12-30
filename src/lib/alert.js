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

import fs from 'node:fs';
import path from 'node:path';
import { styleContext } from './style.js';
import { createLogger } from '../infrastructure/logger/logger.js';

const log = createLogger('alert');
import { DATA_DIR } from '../paths.js';

// Foto/video per jenis alert — dipakai apa adanya sebagai header.
// - .jpg/.png  → header foto (standar ukuran bebas, ideal 1200–1920 px
//                lebar, ≤ 2MB)
// - .mp4       → header VIDEO (animasi ala GIF): WA tidak terima .gif
//                mentah — file harus MP4 bisu, looping, 2–5 detik.
//                (ffmpeg tidak ada di server, konversi di HP dulu.)
export const ALERT_THUMBS = {
  owner: 'https://shirocloud.nasyuwaikrima.cv/f/shiro/supremeowner',
  processing: 'https://files.catbox.moe/hfsd1x',
  input: 'https://shirocloud.nasyuwaikrima.cv/f/shiro/inputrequired',
  premium: 'https://shirocloud.nasyuwaikrima.cv/f/shiro/premiumaccess',
  limit: 'https://shirocloud.nasyuwaikrima.cv/f/shiro/limireached',
  error: 'https://shirocloud.nasyuwaikrima.cv/f/shiro/systemerror',
};

/** Header media: Buffer → foto langsung, .mp4 → video (animasi), selain itu → foto. */
function alertHeader(thumbUrl) {
  if (!thumbUrl) return {};
  if (Buffer.isBuffer(thumbUrl)) return { image: thumbUrl };
  return /\.(mp4|mov)$/i.test(thumbUrl)
    ? { video: { url: thumbUrl } }
    : { image: { url: thumbUrl } };
}

export async function sendAlert(sock, m, title, text, thumbKind) {
  return new AlertMessage(sock, m).card({
    title,
    body: text,
    thumbUrl: ALERT_THUMBS[thumbKind],
  });
}

export class AlertMessage {
  constructor(sock, m) {
    this.sock = sock;
    this.m = m;
  }

  /**
   * Kartu interaktif: header foto + body + footer + tombol quick reply.
   * Dipakai hasil command (saldo, groupinfo, dll) supaya balasan bukan
   * teks polosan. Header isian bebas (foto grup, banner bot, foto alert);
   * kirim interaktif gagal → fallback teks biasa — dekorasi tidak boleh
   * mematikan pesan. Return pesan terkirim.
   *
   * Opsi tambahan untuk event tanpa pesan asal (welcome/goodbye grup):
   * `chat` tujuan lain + `quoted: null` tanpa kutipan, `mentions` JID
   * yang di-highlight di body (teks wajib memuat @nomor).
   *
   * `thumbUrl` boleh Buffer gambar (mis. hasil speedBanner) selain URL.
   *
   * @param {{ title?: string, body?: string, thumbUrl?: string|Buffer,
   *   buttons?: Array<object>, mentions?: string[], chat?: string,
   *   quoted?: object|null }} opts
   */
  async card({ title, body, thumbUrl, buttons, mentions, chat, quoted }) {
    const isi = title ? `【 ${title} 】\n\n${body}` : body;
    const tombol = buttons?.length
      ? buttons
      : [
          { type: 'quick_reply', id: '.menu', text: '📜 Menu' },
          { type: 'quick_reply', id: '.owner', text: '👑 Owner' },
        ];

    const contextInfo = styleContext();
    if (mentions?.length) contextInfo.mentionedJid = mentions;
    const tujuan = chat ?? this.m.chat;
    const kutip = quoted === undefined ? this.m : quoted;
    const opsi = kutip ? { quoted: kutip } : {};

    try {
      return await this.sock.sendMessage(
        tujuan,
        {
          interactive: {
            ...(thumbUrl ? { header: alertHeader(thumbUrl) } : {}),
            body: isi,
            footer: '◇ ꜱʜɪʀᴏ ʙᴏᴛ ◇',
            nativeFlow: { buttons: tombol },
          },
          contextInfo,
        },
        opsi,
      );
    } catch (err) {
      log.warn('card interactive gagal, fallback teks', { error: err });
      return this.sock.sendMessage(
        tujuan,
        { text: isi, contextInfo },
        opsi,
      );
    }
  }

  send(text, title, thumbKind) {
    return this.card({ title, body: text, thumbUrl: ALERT_THUMBS[thumbKind] });
  }

  ownerAccesAlert(text) {
    return this.send(text, '👑 OWNER ACCESS ONLY', 'owner');
  }

  /** Kirim sticker processing; false kalau aset hilang/kirim gagal. */
  async sendProcessingSticker() {
    const stickerPath = path.join(DATA_DIR, 'stickers', 'processing.webp');
    if (!fs.existsSync(stickerPath)) return false;
    try {
      return await this.sock.sendMessage(
        this.m.chat,
        { sticker: fs.readFileSync(stickerPath) },
        { quoted: this.m },
      );
    } catch (err) {
      log.warn('processing sticker gagal', { error: err });
      return false;
    }
  }

  async proccessAlert(text) {
    const sent = await this.sendProcessingSticker();
    if (sent) return sent;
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