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
import { botName, idch, speedThumb } from '../config.js';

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

// Kotak form pada banner speed test (kanvas 1672×941): teks ditulis rata
// kiri di dalam kotak kanan — x teks + y baseline per baris.
const SPEED_FORM_X = 1406;
const SPEED_FORM_ROWS = [
  ['ping', 534],
  ['uptime', 600],
  ['node', 662],
  ['platform', 722],
];
let speedBaseBuffer;

function escapeXml(text) {
  return String(text).replace(/[&<>"']/g, (c) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&apos;',
  })[c]);
}

/**
 * Banner .speed dengan kotak Ping/Uptime/Node/Platform terisi nilai asli.
 * Buffer JPEG, atau null kalau fetch/render gagal — pemanggil fallback ke
 * URL speedThumb apa adanya (dekorasi tidak boleh mematikan command).
 */
export async function speedBanner(values) {
  try {
    if (!speedBaseBuffer) {
      const res = await axios.get(speedThumb, {
        responseType: 'arraybuffer',
        timeout: 8000,
      });
      speedBaseBuffer = Buffer.from(res.data);
    }
    const texts = SPEED_FORM_ROWS.map(([key, y]) => {
      const raw = String(values[key] ?? '-');
      const fontSize = Math.max(
        14,
        Math.min(27, Math.floor(200 / (raw.length * 0.62))),
      );
      return `<text x="${SPEED_FORM_X}" y="${y}" font-family="DejaVu Sans" font-weight="700" font-size="${fontSize}" fill="#f6e8ff">${escapeXml(raw)}</text>`;
    }).join('');
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1672" height="941">${texts}</svg>`;
    return await sharp(speedBaseBuffer)
      .composite([{ input: Buffer.from(svg) }])
      .flatten({ background: '#000' })
      .jpeg({ quality: 90, mozjpeg: true })
      .toBuffer();
  } catch (err) {
    console.warn('[speedBanner] gagal:', err?.message || err);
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