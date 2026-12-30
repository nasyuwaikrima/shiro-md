// AI Shiro — NVIDIA integrate API, model glm-5.3-flash (roadmap fase 8).
//
// Trigger: mention bot di grup (@shiro apa itu ...) dan command .ai.
// Persona mengikuti karakter bot: ceria, santai, Bahasa Indonesia.
//
// Riwayat percakapan per-chat di-memory (maks 20 pesan, TTL 30 menit) —
// restart bot berarti mulai percakapan baru; itu wajar.

import axios from 'axios';
import { nvidiaApiKey, nvidiaModel } from '../config.js';

const API_URL = 'https://integrate.api.nvidia.com/v1/chat/completions';
const HISTORY_MAX = 20;
const HISTORY_TTL = 30 * 60_000;
/** Jeda minimum antar jawaban AI per user — anti spam API. */
export const AI_COOLDOWN = 10_000;

const lastCall = new Map(); // userId → epoch

const PERSONA = `Kamu Shiro, bot WhatsApp pribadi. Karaktermu ceria, santai, dan suka banget membantu. Aturan bicaramu:
- Bahasa Indonesia santai, seperti ngobrol dengan teman. Boleh emoji secukupnya (jangan bertumpuk).
- Jawab singkat padat (1-5 kalimat) kecuali diminta menjelaskan detail.
- Panggil dirimu "Shiro". Jangan pernah menyebut nama model, vendor, atau bahwa kamu AI dari perusahaan tertentu.
- Tidak perlu formal korporat. Kalau bercanda, bercandalah — tapi tetap sopan.
- Kalau diminta hal ilegal/berbahaya/18+ ekstrem, tolak singkat tanpa menggurui.`;

// chatId → { msgs: [{role, content}], at: epoch }
const histories = new Map();

function history(chatId) {
  const h = histories.get(chatId);
  if (h && Date.now() - h.at > HISTORY_TTL) {
    histories.delete(chatId);
    return null;
  }
  return h || null;
}

/** Buang riwayat chat (command .aireset / manual). */
export function resetRiwayat(chatId) {
  histories.delete(chatId);
}

/**
 * Tanya Shiro. Return teks jawaban. Throw kalau API gagal — pemanggil
 * yang menyusun pesan error ramah.
 */
export async function tanyaShiro({ chatId, userText, pushname = '', groupName = '' }) {
  // Tanpa key (env belum diset) — gagal cepat dengan pesan jelas; pemanggil
  // sudah membalas error ramah, bot tidak mati.
  if (!nvidiaApiKey) {
    throw new Error('NVIDIA_API_KEY belum diset di environment');
  }

  const konteks =
    (groupName ? `Kamu sedang dipanggil di grup "${groupName}". ` : '') +
    (pushname ? `Yang bertanya: ${pushname}. ` : '');

  const h = history(chatId) || { msgs: [], at: Date.now() };
  h.msgs.push({ role: 'user', content: userText });
  while (h.msgs.length > HISTORY_MAX) h.msgs.shift();
  h.at = Date.now();

  const res = await axios.post(
    API_URL,
    {
      model: nvidiaModel,
      messages: [
        { role: 'system', content: `${PERSONA}\n\n${konteks}`.trim() },
        ...h.msgs,
      ],
      max_tokens: 500,
      temperature: 0.7,
    },
    {
      headers: {
        Authorization: `Bearer ${nvidiaApiKey}`,
        'Content-Type': 'application/json',
      },
      timeout: 30_000,
    },
  );

  const jawaban = res.data?.choices?.[0]?.message?.content?.trim();
  if (!jawaban) throw new Error('jawaban kosong');

  h.msgs.push({ role: 'assistant', content: jawaban });
  while (h.msgs.length > HISTORY_MAX) h.msgs.shift();
  histories.set(chatId, h);
  return jawaban;
}

/** Cooldown per user — true kalau boleh tanya sekarang. */
export function bolehTanya(userId) {
  const last = lastCall.get(userId) || 0;
  if (Date.now() - last < AI_COOLDOWN) return false;
  lastCall.set(userId, Date.now());
  return true;
}

/** Deteksi teks pertanyaan dari pesan yang me-mention bot. */
export function teksDariMention(body = '') {
  // Buang token mention pertama ("@shiro ...") — sisanya pertanyaan.
  return body.replace(/^\s*@\S+\s*/, '').trim();
}
