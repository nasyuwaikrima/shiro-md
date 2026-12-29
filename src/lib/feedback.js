// Pacing pesan (feedback loop) — rangkaian loading sebelum hasil dikirim
// biar bot tidak terasa mekanis:
//
//   1. react ⏳ di pesan user (key asli — fix #42)
//   2. jeda pendek → sticker processing (aset owner; hilang → fallback
//      alert interaktif, dekorasi tidak boleh mematikan pesan)
//   3. presence "composing" (bot terlihat mengetik)
//   4. jeda kerja acak manusiawi → command jalan, hasil terkirim
//   5. endFeedback: presence "paused" → react ✅ (atau ❌ kalau gagal)
//
// Jeda dibuat acak dalam rentang, bukan angka mati — balasan bot yang
// selalu sama persis timing-nya mudah dikenali sebagai mesin.

import { sleep } from '../utils/message.js';

/** Jeda setelah react ⏳ sebelum sticker terkirim (ms). */
const JEDA_STICKER = [350, 700];

/** Jeda "sedang bekerja" setelah sticker sebelum hasil (ms). */
const JEDA_KERJA = [900, 2100];

/** Delay acak dalam rentang [min, max]. */
export function jeda([min, max]) {
  return sleep(Math.floor(min + Math.random() * (max - min)));
}

async function react(ctx, emoji) {
  try {
    // Key asli pesan user — remoteJid jangan dinormalisasi (insiden
    // 29 Des: reaction tak tampil kalau referensi tidak match).
    await ctx.sock.sendMessage(ctx.m.key.remoteJid, {
      react: { key: ctx.m.key, text: emoji },
    });
  } catch (err) {
    console.warn('[react] gagal:', err?.message || err);
  }
}

/** React satu emoji — dipakai modul lain (mis. pacing ringan AI). */
export async function reactOnly(ctx, emoji) {
  return react(ctx, emoji);
}

/** Presence typing — best effort, gagal diabaikan. */
async function presence(ctx, mode) {
  try {
    await ctx.sock.sendPresenceUpdate(mode, ctx.m.chat);
  } catch {
    // beberapa server menolak presence di chat tertentu — bukan fatal
  }
}

/** Pacing ringan tanpa sticker: ⏳ + typing + jeda pendek. */
export async function lightFeedback(ctx) {
  await react(ctx, '⏳');
  await jeda(JEDA_STICKER);
  await presence(ctx, 'composing');
}

/**
 * Rangkaian pembuka: ⏳ → sticker → typing → jeda kerja.
 * Dipanggil handler untuk SEMUA command sebelum dispatch.
 */
export async function startFeedback(ctx) {
  await react(ctx, '⏳');
  await jeda(JEDA_STICKER);

  const stickerTerkirim = await ctx.alert.sendProcessingSticker();
  if (!stickerTerkirim) {
    // Aset sticker hilang / kirim gagal — jangan biarkan user nunggu
    // tanpa kabar, cukup alert interaktif PROCESSING.
    await ctx.alert
      .proccessAlert('Permintaan sedang diproses...')
      .catch(() => {});
  }

  await presence(ctx, 'composing');
  await jeda(JEDA_KERJA);
}

/**
 * Rangkaian penutup: typing berhenti → react ✅ / ❌.
 * ok=false dipakai jalur gagal (error command, limit habis).
 */
export async function endFeedback(ctx, ok = true) {
  await presence(ctx, 'paused');
  await react(ctx, ok ? '✅' : '❌');
}
