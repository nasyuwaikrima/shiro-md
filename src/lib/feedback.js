// Pacing pesan (feedback loop) — rangkaian loading sebelum hasil dikirim
// biar bot tidak terasa mekanis:
//
//   1. react ⏳ di pesan user (key asli — fix #42)
//   2. react diganti-ganti otomatis (⌛ 🕐 🕑 🕒 …) — update reaction
//      dengan key yang sama MENGGANTI emoji lama, jadi terlihat seperti
//      animasi jam berjalan selama proses
//   3. jeda pendek → sticker processing (aset owner; hilang → fallback
//      alert interaktif, dekorasi tidak boleh mematikan pesan)
//   4. presence "composing" (bot terlihat mengetik)
//   5. jeda kerja acak manusiawi → command jalan, hasil terkirim
//   6. endFeedback: animasi berhenti → presence "paused" → react ✅/❌
//
// Jeda dibuat acak dalam rentang, bukan angka mati — balasan bot yang
// selalu sama persis timing-nya mudah dikenali sebagai mesin.

import { sleep } from '../utils/message.js';
import { createLogger } from '../infrastructure/logger/logger.js';

const log = createLogger('feedback');

/** Jeda setelah react ⏳ sebelum sticker terkirim (ms). */
/** @type {[number, number]} */
const JEDA_STICKER = [350, 700];

/** Jeda "sedang bekerja" setelah sticker sebelum hasil (ms). */
/** @type {[number, number]} */
const JEDA_KERJA = [900, 2100];

/**
 * Urutan emoji react animasi: pasir habis, lalu jarum jam berjalan.
 * Index 0 = emoji pembuka (⏳).
 */
export const REACT_ANIMASI = ['⏳', '⌛', '🕐', '🕑', '🕒', '🕓', '🕔', '🕕'];

/** Interval ganti emoji (ms) — setengah detik = terasa tick. */
const REACT_INTERVAL = 500;

/** Batas ganti emoji per sesi — jangan spam protokol untuk proses panjang. */
const REACT_MAKS_TICK = 12;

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
    log.warn('react gagal', { error: err });
  }
}

/**
 * Animasi react jam: ganti emoji pada key yang sama tiap interval sampai
 * stop() dipanggil atau tick habis. WhatsApp mengganti reaction lama
 * (bukan menambah) karena key-nya sama — itulah "animasi"-nya.
 * Return fungsi stop yang idempotent; timer unref agar tidak menggantung
 * proses.
 */
export function animasiReact(ctx, { interval = REACT_INTERVAL, maks = REACT_MAKS_TICK } = {}) {
  let tick = 0;
  let berhenti = false;

  const stop = () => {
    if (berhenti) return;
    berhenti = true;
    clearInterval(timer);
  };

  const timer = setInterval(() => {
    tick += 1;
    if (tick >= maks) return stop();
    react(ctx, REACT_ANIMASI[tick % REACT_ANIMASI.length]);
  }, interval);
  timer.unref?.();

  return stop;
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

/**
 * Pacing ringan tanpa sticker: ⏳ + animasi + typing.
 * Return fungsi stop — PEMANGGIL WAJIB memanggilnya sebelum react final
 * (✅/❌) supaya tick tak menimpa emoji akhir. Juga tersimpan di
 * ctx._stopAnimasiReact sebagai cadangan.
 */
export async function lightFeedback(ctx) {
  await react(ctx, REACT_ANIMASI[0]);
  ctx._stopAnimasiReact = animasiReact(ctx);
  await jeda(JEDA_STICKER);
  await presence(ctx, 'composing');
  return ctx._stopAnimasiReact;
}

/**
 * Rangkaian pembuka: ⏳ → animasi jam → sticker → typing → jeda kerja.
 * Dipanggil handler untuk SEMUA command sebelum dispatch. Animasi terus
 * berjalan selama command dieksekusi dan berhenti di endFeedback — jadi
 * proses lama (download, AI) tetap terlihat "jamnya berjalan".
 */
export async function startFeedback(ctx) {
  await react(ctx, REACT_ANIMASI[0]);
  ctx._stopAnimasiReact = animasiReact(ctx);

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
 * Rangkaian penutup: animasi berhenti DULU (tick terakhir jangan menimpa
 * emoji akhir) → typing berhenti → react ✅ / ❌.
 * ok=false dipakai jalur gagal (error command, limit habis).
 */
export async function endFeedback(ctx, ok = true) {
  ctx._stopAnimasiReact?.();
  ctx._stopAnimasiReact = null;

  await presence(ctx, 'paused');
  await react(ctx, ok ? '✅' : '❌');
}
