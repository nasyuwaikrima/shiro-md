// Sistem dekorasi pesan gaya Shiro: externalAdReply (kartu foto) +
// forwardedNewsletterMessageInfo (label channel) + contextInfo lengkap.
//
// Kenapa tidak cukup kirim contextInfo mentah seperti base Baileys 6?
// Baileys 7 TIDAK lagi memproses gula `externalAdReply.thumbnailUrl` —
// tidak ada kode processing di library-nya. Field proto-nya masih ada
// (protococktail), jadi kita bangun sendiri: fetch thumbnail → resize
// JPEG via sharp → kirim sebagai `thumbnail` (Uint8Array) + `thumbnailUrl`
// sekaligus, supaya klien mana pun yang bisa merender tetap merender.
//
// Gagal fetch thumbnail? Kartu tetap dikirim dengan thumbnailUrl saja —
// pesan tidak pernah gagal cuma karena dekorasi.

import axios from 'axios';
import sharp from 'sharp';
import { botName, idch, thumbnail as botThumbnail, website } from '../config.js';

const THUMB_CACHE = new Map();
const MAX_CACHE = 20;
const FETCH_TIMEOUT_MS = 10_000;

/** Fetch + resize thumbnail jadi JPEG 640x360 (16:9). Cache per URL. */
async function makeThumbnail(url) {
  if (!url) return null;
  if (THUMB_CACHE.has(url)) return THUMB_CACHE.get(url);

  const job = (async () => {
    try {
      const res = await axios.get(url, {
        responseType: 'arraybuffer',
        timeout: FETCH_TIMEOUT_MS,
      });
      const jpeg = await sharp(Buffer.from(res.data))
        .resize(640, 360, { fit: 'cover' })
        .jpeg({ quality: 70 })
        .toBuffer();
      if (THUMB_CACHE.size > MAX_CACHE) THUMB_CACHE.clear();
      return new Uint8Array(jpeg);
    } catch {
      return null; // dekorasi gagal ≠ pesan gagal
    }
  })();

  THUMB_CACHE.set(url, job);
  return job;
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
 * Bangun field externalAdReply.
 * @param {object} o
 * @param {string} [o.title]       Judul kartu (default: nama bot)
 * @param {string} [o.body]        Subtitle kartu
 * @param {string} [o.thumbnailUrl] Gambar kartu (default: thumbnail config)
 * @param {string} [o.sourceUrl]   URL tujuan saat kartu diklik
 * @param {boolean} [o.large=true] Render thumbnail besar
 */
export async function adReply({
  title,
  body = '',
  thumbnailUrl,
  sourceUrl,
  large = true,
} = {}) {
  const url = thumbnailUrl || botThumbnail;
  const info = {
    title: title || botName,
    body,
    thumbnailUrl: url,
    mediaType: 1, // IMAGE
    renderLargerThumbnail: large,
    showAdAttribution: false,
  };
  if (sourceUrl || website) info.sourceUrl = sourceUrl || website;

  const thumb = await makeThumbnail(url);
  if (thumb) info.thumbnail = thumb;
  return info;
}

/**
 * contextInfo lengkap gaya Shiro: label forwarded + newsletter + ad reply.
 * Tempel di content sendMessage: `{ text, contextInfo: await styleContext({...}) }`.
 *
 * @param {object} o        Opsi adReply() + { newsletter?: boolean }
 */
export async function styleContext(o = {}) {
  const { newsletter = true, ...adOptions } = o;
  const contextInfo = {
    forwardingScore: 999,
    isForwarded: true,
    externalAdReply: await adReply(adOptions),
  };
  if (newsletter) {
    const n = newsletterInfo();
    if (n) contextInfo.forwardedNewsletterMessageInfo = n;
  }
  return contextInfo;
}
