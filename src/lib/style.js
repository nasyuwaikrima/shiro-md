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
import { botName, idch, speedThumb, similarityThumb } from '../config.js';
import { createLogger } from '../infrastructure/logger/logger.js';

const log = createLogger('style');

/**
 * Fetch + resize thumbnail jadi buffer JPEG persegi — untuk kartu OG
 * link-preview (jpegThumbnail) atau header interactive. Size default 500.
 * Null kalau gagal — dekorasi tidak boleh mematikan pesan.
 */
export async function ogThumb(url, size = 500, height = size) {
  if (!url) return null;
  try {
    const res = await axios.get(url, {
      responseType: 'arraybuffer',
      timeout: 10_000,
    });
    return await sharp(Buffer.from(res.data))
      .resize({ width: size, height, fit: 'cover' })
      .jpeg({ quality: 78 })
      .toBuffer();
  } catch (err) {
    // Dekorasi gagal ≠ pesan gagal — tapi WAJIB tercatat (kejadian 29 Des:
    // thumbnail kosong tanpa jejak sebabnya).
    log.warn('ogThumb fetch/decode gagal', { error: err });
    return null;
  }
}

// ---- Banner form (speed test & command tidak ditemukan) ----
// Kanvas 1672×941; teks ditulis ke kotak-kotak form pada gambar lalu
// di-encode JPEG supaya ringan dikirim sebagai header interactive.

const BANNER_BASE_TIMEOUT_MS = 8000;
const bannerBaseCache = new Map();

function escapeXml(text) {
  return String(text).replace(/[&<>"']/g, (c) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&apos;',
  })[c]);
}

/** Font SVG yang menyusut kalau teks panjang supaya muat di kotak. */
function fitFont(text, maxWidth, maxSize, minSize = 14) {
  return Math.max(
    minSize,
    Math.min(maxSize, Math.floor(maxWidth / (String(text).length * 0.62))),
  );
}

function svgText(text, x, y, size) {
  return `<text x="${x}" y="${y}" font-family="DejaVu Sans" font-weight="700" font-size="${size}" fill="#f6e8ff">${escapeXml(text)}</text>`;
}

async function composeBanner(url, texts) {
  let base = bannerBaseCache.get(url);
  if (!base) {
    const res = await axios.get(url, {
      responseType: 'arraybuffer',
      timeout: BANNER_BASE_TIMEOUT_MS,
    });
    base = Buffer.from(res.data);
    bannerBaseCache.set(url, base);
  }
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1672" height="941">${texts}</svg>`;
  return sharp(base)
    .composite([{ input: Buffer.from(svg) }])
    .flatten({ background: '#000' })
    .jpeg({ quality: 90, mozjpeg: true })
    .toBuffer();
}

// Kotak form banner speed test: x rata kiri + baseline per baris.
const SPEED_FORM_X = 1406;
const SPEED_FORM_ROWS = [
  ['ping', 534],
  ['uptime', 600],
  ['node', 662],
  ['platform', 722],
];

/**
 * Banner .speed dengan kotak Ping/Uptime/Node/Platform terisi nilai asli.
 * Buffer JPEG, atau null kalau fetch/render gagal — pemanggil fallback ke
 * URL speedThumb apa adanya (dekorasi tidak boleh mematikan command).
 */
export async function speedBanner(values) {
  try {
    const texts = SPEED_FORM_ROWS.map(([key, y]) => {
      const raw = String(values[key] ?? '-');
      return svgText(raw, SPEED_FORM_X, y, fitFont(raw, 200, 27));
    }).join('');
    return await composeBanner(speedThumb, texts);
  } catch (err) {
    log.warn('speedBanner gagal', { error: err });
    return null;
  }
}

// Kotak form banner command tidak ditemukan: Command (1 baris) + daftar
// kemiripan (maks 3 baris) di kotak besar bawah.
const SIMILARITY_CMD = { x: 1182, y: 474, maxWidth: 400, maxSize: 32 };
const SIMILARITY_LIST = { x: 906, centerY: 648, step: 40, maxWidth: 620 };

/**
 * Banner balasan command tidak ditemukan — form Command + Kemiripan
 * terisi. Buffer JPEG, atau null kalau gagal (pemanggil fallback URL).
 */
/**
 * @param {{ command?: string, similar?: string[] }} opts
 */
export async function similarityBanner({ command, similar = [] }) {
  try {
    const cmd = String(command ?? '');
    const shown = cmd.length > 30 ? `${cmd.slice(0, 29)}…` : cmd;
    const cmdSvg = svgText(
      shown,
      SIMILARITY_CMD.x,
      SIMILARITY_CMD.y,
      fitFont(shown, SIMILARITY_CMD.maxWidth, SIMILARITY_CMD.maxSize),
    );

    const items = similar.length
      ? similar.slice(0, 3).map((c) => `• ${c}`)
      : ['Tidak ada command mirip'];
    const n = items.length;
    const firstY =
      SIMILARITY_LIST.centerY - ((n - 1) * SIMILARITY_LIST.step) / 2 + 11;
    const listSvg = items
      .map((raw, i) =>
        svgText(
          raw,
          SIMILARITY_LIST.x,
          Math.round(firstY + i * SIMILARITY_LIST.step),
          fitFont(raw, SIMILARITY_LIST.maxWidth, 30),
        ),
      )
      .join('');

    return await composeBanner(similarityThumb, cmdSvg + listSvg);
  } catch (err) {
    log.warn('similarityBanner gagal', { error: err });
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
 * @param {{ newsletter?: boolean, [key: string]: any }} [o]  Kunci lain
 *   (title/body/thumbnailUrl — opsi lama) diterima tapi diabaikan;
 *   externalAdReply sudah tidak dibuat lagi.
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

// ---- Dekorasi teks bersama (dipakai menu, saldo, checkin, game) ----

/** Bar 10 blok: ▰▰▰▱▱▱▱▱▱▱. */
export function bar(cur, max, width = 10) {
  const ratio = max > 0 ? Math.max(0, Math.min(1, cur / max)) : 0;
  const filled = Math.round(ratio * width);
  return '▰'.repeat(filled) + '▱'.repeat(width - filled);
}

/** Format ms → "HH:MM:SS" (countdown reset limit dsb). */
export function hms(ms) {
  const s = Math.max(0, Math.floor(ms / 1000));
  const h = String(Math.floor(s / 3600)).padStart(2, '0');
  const m = String(Math.floor((s % 3600) / 60)).padStart(2, '0');
  const sec = String(s % 60).padStart(2, '0');
  return `${h}:${m}:${sec}`;
}

/**
 * Bingkai kotak ala Shiro — GAYA dipertahankan (owner: "kotaknya jangan
 * dihilangkan"), kata di dalamnya biasa (tanpa small-cap Unicode).
 */
export function box(title, lines) {
  const inner = lines.map((l) => `┃  ${l}`.trimEnd()).join('\n');
  return [
    `┎━━◈ ·「 ${title} 」· ━━━━◈`,
    '┃',
    inner,
    '┃',
    '┖━━◇ ⟩ ━━━━━━━━━ ⟨ ◇━━►',
  ].join('\n');
}