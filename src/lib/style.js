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
 * Fetch + resize thumbnail jadi buffer JPEG persegi — untuk kartu OG
 * link-preview (jpegThumbnail) atau header interactive. Size default 500.
 * Null kalau gagal — dekorasi tidak boleh mematikan pesan.
 */
export async function ogThumb(url, size = 500) {
  if (!url) return null;
  try {
    const res = await axios.get(url, {
      responseType: 'arraybuffer',
      timeout: 10_000,
    });
    return await sharp(Buffer.from(res.data))
      .resize({ width: size, height: size, fit: 'cover' })
      .jpeg({ quality: 78 })
      .toBuffer();
  } catch (err) {
    // Dekorasi gagal ≠ pesan gagal — tapi WAJIB tercatat (kejadian 29 Des:
    // thumbnail kosong tanpa jejak sebabnya).
    console.warn('[ogThumb] fetch/decode gagal:', err?.message || err);
    return null;
  }
}

/**
 * Banner "album art" (latar blur + thumbnail kecil tengah) SUDAH
 * DIHAPUS — owner menilai hasilnya jelek (29 Des). Header alert kini
 * pakai foto penuh apa adanya (lihat alert.js v2.4).
 */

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