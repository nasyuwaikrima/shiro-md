// Sistem dekorasi pesan gaya Shiro: contextInfo = flags forwarding +
// forwardedNewsletterMessageInfo (label channel).
//
// TANPA externalAdReply (kartu link) — sudah dibuktikan mati untuk akun ini:
// bisect .dbg + battery self-test T1–T7 (29 Des 2026) menunjukkan satu-
// satunya field yang membuat server menolak pesan TANPA ack (zero status=2)
// adalah externalAdReply, dalam bentuk apa pun (byte mentah sharp maupun
// thumbnailUrl saja). Elemen lain semuanya lolos status=3/4 ke JID sama:
// teks polos, flags forwardingScore 999, label channel, interactiveMessage
// dengan header image + tombol, dan gambar utuh.
//
// Foto alert v2.0: kartu OG link-preview (jpegThumbnail via ogThumb()) —
// mekanisme preview link standar WhatsApp, BUKAN externalAdReply. Jangan
// menambahkan kembali externalAdReply tanpa bukti server menerimanya.

import axios from 'axios';
import sharp from 'sharp';
import { botName, idch } from '../config.js';

/**
 * Fetch + resize thumbnail untuk kartu OG link-preview — KOTAK 500px
 * (fit cover). Rasio kotak = kartu OG lebih tinggi di client = tampil
 * lebih besar (feedback owner: 320px landscape "kurang besar"). Null
 * kalau gagal — dekorasi OG tidak boleh mematikan pesan.
 */
export async function ogThumb(url) {
  if (!url) return null;
  try {
    const res = await axios.get(url, {
      responseType: 'arraybuffer',
      timeout: 10_000,
    });
    return await sharp(Buffer.from(res.data))
      .resize({ width: 500, height: 500, fit: 'cover' })
      .jpeg({ quality: 78 })
      .toBuffer();
  } catch {
    return null;
  }
}

/** Label "diteruskan dari channel" — pakai idch dari config. */
export function newsletterInfo(name = botName) {
  if (!idch) return undefined;
  return {
    newsletterJid: idch,
    newsletterName: name,
    serverMessageId: 1,
  };
}

/**
 * contextInfo gaya Shiro (delivery-safe): flags forwarded + label channel.
 * Tempel di content sendMessage: `{ text, contextInfo: styleContext() }`.
 *
 * @param {object} o  { newsletter?: boolean }. Opsi lama (title/body/
 *   thumbnailUrl) diabaikan — externalAdReply sudah tidak dibuat lagi.
 */
export function styleContext(o = {}) {
  const { newsletter = true } = o;
  const contextInfo = {
    forwardingScore: 999,
    isForwarded: true,
  };
  if (newsletter) {
    const n = newsletterInfo();
    if (n) contextInfo.forwardedNewsletterMessageInfo = n;
  }
  return contextInfo;
}