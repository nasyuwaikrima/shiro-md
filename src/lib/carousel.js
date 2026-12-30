// Pengirim carousel interaktif Baileys 7 + gambar kartu menu internal.
//
// Aturan wire (docs baileys.wiki/messaging/interactive-messages):
// - carousel = interactive.carousel.cards, tiap kartu WAJIB header image/video
// - tombol kartu memakai native flow (quick_reply dll), id-nya jadi command
// - carousel tidak tampil di WhatsApp for Mac (placeholder) — bukan error kirim
//
// Gambar kartu menu dibuat lokal via sharp (SVG -> JPEG) dan di-cache supaya
// menu tidak bergantung host gambar eksternal; kalau sharp gagal, pemanggil
// masih punya fallback URL thumbnail.

import sharp from 'sharp';
import { createLogger } from '../infrastructure/logger/logger.js';

const log = createLogger('carousel');

const CARD_WIDTH = 900;
const CARD_HEIGHT = 450;
const cardCache = new Map();
const MAX_CACHE = 64;

function escapeXml(text) {
  return String(text).replace(/[&<>"']/g, (c) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&apos;',
  })[c]);
}

function remember(key, buffer) {
  if (cardCache.size >= MAX_CACHE) {
    cardCache.delete(cardCache.keys().next().value);
  }
  cardCache.set(key, buffer);
  return buffer;
}

// Emoji berwarna tidak dirender librsvg/sharp (jadi kotak acak), jadi
// banner memakai monogram huruf dari judul — selalu bersih di semua server.
function monogram(title) {
  const words = String(title).trim().split(/\s+/).filter(Boolean);
  if (!words.length) return '✦';
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return `${words[0][0]}${words[1][0]}`.toUpperCase();
}

/**
 * Banner kartu menu: latar solid gelap + blok aksen + ikon, judul, subjudul.
 * Return Buffer JPEG (atau null kalau render gagal).
 */
export async function menuCardImage({
  icon = '✦',
  title = 'Shiro MD',
  subtitle = '',
  accent = '#a855f7',
  badge = '',
} = {}) {
  const key = `${title}|${subtitle}|${accent}|${badge}`;
  const cached = cardCache.get(key);
  if (cached) return cached;

  const titleSafe = escapeXml(title);
  const subtitleSafe = escapeXml(subtitle);
  const glyphSafe = escapeXml(monogram(title));
  const badgeSafe = escapeXml(badge);
  const badgeWidth = badge
    ? Math.max(132, Math.round(String(badge).length * 12.5 + 48))
    : 0;
  const badgeX = 808 - badgeWidth;
  const titleSize = Math.max(
    34,
    Math.min(60, Math.floor(560 / (String(title).length * 0.62))),
  );

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${CARD_WIDTH}" height="${CARD_HEIGHT}">
    <defs>
      <clipPath id="panel"><rect x="64" y="50" width="772" height="350" rx="28"/></clipPath>
    </defs>
    <rect width="100%" height="100%" fill="#0b0d12"/>
    <rect x="0" y="0" width="18" height="${CARD_HEIGHT}" fill="${accent}"/>
    <rect x="64" y="50" width="772" height="350" rx="28" fill="#151922" stroke="#2a3140" stroke-width="2"/>
    <g clip-path="url(#panel)">
      <circle cx="840" cy="70" r="170" fill="${accent}" opacity="0.07"/>
      <circle cx="740" cy="390" r="120" fill="${accent}" opacity="0.05"/>
    </g>
    <circle cx="150" cy="150" r="58" fill="${accent}" opacity="0.16"/>
    <circle cx="150" cy="150" r="58" fill="none" stroke="${accent}" stroke-opacity="0.45" stroke-width="2"/>
    <text x="150" y="168" text-anchor="middle" font-family="DejaVu Sans" font-weight="700" font-size="${glyphSafe.length > 1 ? 46 : 56}" letter-spacing="1" fill="#f8fafc">${glyphSafe}</text>
    <text x="244" y="158" font-family="DejaVu Sans" font-weight="700" font-size="${titleSize}" fill="#f8fafc">${titleSafe}</text>
    <text x="244" y="202" font-family="DejaVu Sans" font-size="23" fill="#94a3b8">${subtitleSafe}</text>
    <rect x="244" y="240" width="180" height="8" rx="4" fill="${accent}"/>
    ${
      badge
        ? `<rect x="${badgeX}" y="82" width="${badgeWidth}" height="42" rx="21" fill="${accent}" fill-opacity="0.16" stroke="${accent}" stroke-opacity="0.55" stroke-width="1.5"/>
    <text x="${badgeX + badgeWidth / 2}" y="109" text-anchor="middle" font-family="DejaVu Sans" font-weight="700" font-size="17" letter-spacing="1.5" fill="#f8fafc">${badgeSafe}</text>`
        : ''
    }
    <line x1="244" y1="292" x2="736" y2="292" stroke="#2a3140" stroke-width="2" stroke-dasharray="6 10"/>
    <circle cx="248" cy="292" r="5" fill="${accent}"/>
    <circle cx="732" cy="292" r="5" fill="${accent}" opacity="0.5"/>
    <text x="64" y="434" font-family="DejaVu Sans" font-size="19" fill="#64748b">◇ ꜱʜɪʀᴏ ᴍᴅ ◇</text>
    <text x="836" y="434" text-anchor="end" font-family="DejaVu Sans" font-size="18" fill="#475569">WHATSAPP BOT · v2</text>
  </svg>`;

  try {
    const buf = await sharp(Buffer.from(svg))
      .jpeg({ quality: 82, mozjpeg: true })
      .toBuffer();
    return remember(key, buf);
  } catch (err) {
    log.warn('menuCardImage render gagal', { error: err });
    return null;
  }
}

/**
 * Kirim satu pesan carousel. Return hasil sendMessage, atau null kalau
 * gagal/kartu tidak valid — pemanggil yang menampilkan fallback teks.
 *
 * @param {any} sock
 * @param {string} jid
 * @param {object} [opts]
 * @param {string} [opts.body]
 * @param {string} [opts.footer]
 * @param {Array<{ header?: any, body?: any, footer?: any, buttons?: any }>} [opts.cards]
 * @param {object} [opts.contextInfo]
 * @param {object|null} [opts.quoted]
 */
export async function sendCarousel(
  sock,
  jid,
  { body, footer, cards, contextInfo, quoted } = {},
) {
  const prepared = (cards || [])
    .filter((c) => c?.header?.image || c?.header?.video)
    .slice(0, 10)
    .map((c) => ({
      header: c.header,
      ...(c.body !== undefined ? { body: c.body } : {}),
      ...(c.footer !== undefined ? { footer: c.footer } : {}),
      buttons: c.buttons?.length
        ? c.buttons
        : [{ type: 'quick_reply', id: '.menu', text: '📜 Menu' }],
    }));

  if (!prepared.length) return null;

  try {
    return await sock.sendMessage(
      jid,
      {
        interactive: {
          ...(body !== undefined ? { body } : {}),
          ...(footer ? { footer } : {}),
          carousel: { cards: prepared },
        },
        ...(contextInfo ? { contextInfo } : {}),
      },
      quoted ? { quoted } : {},
    );
  } catch (err) {
    log.warn('carousel kirim gagal', { error: err });
    return null;
  }
}
