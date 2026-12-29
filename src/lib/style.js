// Sistem dekorasi pesan gaya Shiro: externalAdReply (kartu foto) +
// forwardedNewsletterMessageInfo (label channel) + contextInfo lengkap.
//
// Kartu pakai thumbnailUrl SAJA — mekanisme standar: klien penerima yang
// fetch gambarnya. Byte thumbnail mentah (sugar buatan base lama: fetch →
// sharp → field `thumbnail`) DIHUJAN setelah bisect .dbg membuktikan
// server menolak tanpa ack (zero status=2) setiap pesan yang memuat
// externalAdReply berisi byte mentah. Jangan pasang kembali tanpa bukti
// server menerima bentuk itu.

import { botName, idch, thumbnail as botThumbnail, website } from '../config.js';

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
