// Smart Moderation (M11) — lapisan Risk Analysis + Policy Engine.
//
// Alur: WA Event → Guardian → Detection → Risk Analysis → Policy Engine →
// Action → Incident Log. Modul ini hanya menganalisis risiko dan memutuskan
// aksi; eksekusi WhatsApp tetap di handler. Sinyal AI (opt-in per grup)
// hanya menambah skor risiko — tidak pernah menjadi eksekutor.

import crypto from 'node:crypto';
import axios from 'axios';
import { nvidiaApiKey, nvidiaModel } from '../config.js';

export const DEFAULT_SMART_MODERATION = {
  enabled: false,
  autoEscalate: true,
  ai: false,
  muteAt: 70,
  kickAt: 90,
};

const clamp = (n, min, max) => Math.min(max, Math.max(min, n));
const plain = (v) => Boolean(v) && typeof v === 'object' && !Array.isArray(v);

/**
 * Normalisasi konfigurasi smart moderation. Input liar → default aman;
 * null/kosong berarti fitur tidak terkonfigurasi (nonaktif).
 *
 * @param {any} input
 */
export function sanitizeSmartModeration(input) {
  if (!plain(input)) return null;
  let muteAt = Number.isInteger(input.muteAt) && input.muteAt >= 1 && input.muteAt <= 100
    ? input.muteAt
    : DEFAULT_SMART_MODERATION.muteAt;
  let kickAt = Number.isInteger(input.kickAt) && input.kickAt >= 1 && input.kickAt <= 100
    ? input.kickAt
    : DEFAULT_SMART_MODERATION.kickAt;
  if (kickAt <= muteAt) {
    if (muteAt >= 100) muteAt = 99;
    kickAt = Math.min(100, muteAt + 1);
  }
  return {
    enabled: input.enabled === true,
    autoEscalate: input.autoEscalate !== false,
    ai: input.ai === true,
    muteAt,
    kickAt,
  };
}

const VIOLATION_SEVERITY = {
  antilink: 50,
  antilink_strict: 35,
  antispam: 25,
  antiflood: 30,
  content: 40,
};

const TEXT_SIGNALS = [
  {
    id: 'minta_otp',
    weight: 40,
    label: 'meminta OTP/PIN/kata sandi',
    test: (t) =>
      /\b(otp|kode\s+verifikasi|kode\s+otp|pin|password|kata\s+sandi)\b/i.test(t) &&
      /\b(kirim|kasih|bagikan|share|sebut|balas|reply|masukkan)\b/i.test(t),
  },
  {
    id: 'judi_online',
    weight: 30,
    label: 'indikasi judi online',
    test: (t) => /\b(slot|judi|judol|gacor|togel|kasino|casino|jackpot|maxwin|scatter|taruhan)\b/i.test(t),
  },
  {
    id: 'hadiah_uang',
    weight: 25,
    label: 'iming-iming hadiah/bonus uang',
    test: (t) =>
      /\b(transfer|tf|deposit|bayar|top\s?up|isi\s+saldo)\b/i.test(t) &&
      /\b(hadiah|bonus|klaim|menang|undian|cashback|gratis|prize)\b/i.test(t),
  },
  {
    id: 'investasi_cepat',
    weight: 25,
    label: 'indikasi investasi cepat',
    test: (t) =>
      /\b(investasi|robot\s+trading|penghasilan\s+pasif|quick\s+rich|profit\s+\d+%?)\b/i.test(t),
  },
  {
    id: 'ajakan_klik',
    weight: 15,
    label: 'ajakan membuka tautan',
    test: (t) => /\b(klik|buka|cek)\b.{0,25}\b(link|tautan)\b/i.test(t),
  },
];

/** Pindai teks untuk sinyal risiko heuristik (tanpa menyimpan teks). */
export function scanTextSignals(text) {
  const t = String(text || '');
  if (!t.trim()) return [];
  return TEXT_SIGNALS.filter((s) => s.test(t)).map((s) => ({
    id: s.id,
    weight: s.weight,
    label: s.label,
  }));
}

/**
 * Analisis risiko gabungan: pelanggaran aturan + sinyal teks + riwayat
 * warning + sinyal AI (opsional). Return skor 0-100 dan level.
 *
 * @param {{ violationType?: string | null, reason?: string, text?: string,
 *   warnings?: number, ai?: { score?: number, category?: string } | null }} [input]
 */
export function analyzeRisk(input = {}) {
  const {
    violationType = null,
    reason = '',
    text = '',
    warnings = 0,
    ai = null,
  } = input;
  const reasons = [];
  const signals = [];
  let score = 0;

  if (violationType) {
    const sev = VIOLATION_SEVERITY[violationType] ?? 30;
    score += sev;
    signals.push(violationType);
    if (reason) reasons.push(reason);
  }

  for (const s of scanTextSignals(text)) {
    score += s.weight;
    signals.push(s.id);
    reasons.push(s.label);
  }

  if (warnings > 0) {
    const repeat = Math.min(30, warnings * 10);
    score += repeat;
    reasons.push(`riwayat ${warnings} pelanggaran`);
  }

  if (ai && Number.isFinite(Number(ai.score)) && Number(ai.score) > 0) {
    const aiScore = clamp(Math.round(Number(ai.score)), 0, 100);
    score += Math.round(aiScore * 0.7);
    signals.push('ai');
    reasons.push(`AI: ${String(ai.category || 'risiko').slice(0, 40)}`);
  }

  score = clamp(score, 0, 100);
  const level = score >= 70 ? 'high' : score >= 40 ? 'medium' : 'low';
  return { score, level, signals, reasons };
}

const ACTION_RANK = { warn: 1, mute: 2, kick: 3 };
const higher = (a, b) => (ACTION_RANK[a] >= ACTION_RANK[b] ? a : b);

/**
 * Policy Engine: tentukan aksi final. Ambang punishment (jumlah warning)
 * tetap jadi dasar; smart moderation boleh menaikkan level aksi sesuai
 * skor risiko — tidak pernah menurunkan hukuman.
 *
 * @param {{ risk?: { score?: number } | null, count: number,
 *   punishment?: { warn: number, mute: number, kick: number } | null,
 *   smart?: any }} input
 */
export function decideAction(input) {
  const {
    risk = null,
    count,
    punishment = { warn: 1, mute: 3, kick: 5 },
    smart = null,
  } = input || {};
  const p = punishment || { warn: 1, mute: 3, kick: 5 };
  let base = 'warn';
  if (count >= p.kick) base = 'kick';
  else if (count >= p.mute) base = 'mute';

  let action = base;
  const cfg = sanitizeSmartModeration(smart);
  const skor = Number(risk?.score);
  if (cfg?.enabled && cfg.autoEscalate && Number.isFinite(skor)) {
    if (skor >= cfg.kickAt) action = higher(action, 'kick');
    else if (skor >= cfg.muteAt) action = higher(action, 'mute');
  }
  return { action, base, escalated: action !== base };
}

// ---- Sinyal AI advisory (opt-in, fail-closed) ----

const AI_TIMEOUT = 8_000;
const AI_CACHE_TTL = 10 * 60_000;
const AI_CACHE_MAX = 200;
const aiCache = new Map();

function cacheGet(key, now) {
  const hit = aiCache.get(key);
  if (!hit) return null;
  if (now - hit.at > AI_CACHE_TTL) {
    aiCache.delete(key);
    return null;
  }
  return hit.value;
}

function cacheSet(key, value, now) {
  if (aiCache.size >= AI_CACHE_MAX) {
    aiCache.delete(aiCache.keys().next().value);
  }
  aiCache.set(key, { at: now, value });
}

function parseAiVerdict(raw) {
  let data = raw;
  if (typeof raw === 'string') {
    const m = raw.match(/\{[\s\S]*\}/);
    if (!m) return null;
    try {
      data = JSON.parse(m[0]);
    } catch {
      return null;
    }
  }
  if (!plain(data)) return null;
  const score = Number(data.score);
  if (!Number.isFinite(score)) return null;
  return {
    score: clamp(Math.round(score), 0, 100),
    category: String(data.category || 'risiko').slice(0, 40),
  };
}

async function defaultAsk(text) {
  const res = await axios.post(
    'https://integrate.api.nvidia.com/v1/chat/completions',
    {
      model: nvidiaModel,
      messages: [
        {
          role: 'system',
          content:
            'Kamu penganalisis risiko pesan grup WhatsApp. Balas HANYA JSON ' +
            '{"score":0-100,"category":"singkat"} untuk indikasi penipuan, judi, ' +
            'phishing, atau pelecehan. Teks biasa yang wajar = skor rendah.',
        },
        { role: 'user', content: String(text).slice(0, 1000) },
      ],
      max_tokens: 60,
      temperature: 0,
    },
    {
      headers: {
        Authorization: `Bearer ${nvidiaApiKey}`,
        'Content-Type': 'application/json',
      },
      timeout: AI_TIMEOUT,
    },
  );
  return res.data?.choices?.[0]?.message?.content || null;
}

/**
 * Sinyal AI advisory untuk satu pesan. Hanya dipanggil bila policy grup
 * mengaktifkan ai; gagal/timeout → null (tidak pernah memblokir pesan).
 * Hanya pesan dengan sinyal heuristik yang dikirim ke API (hemat + privasi).
 *
 * @param {{ chat: string, text: string, config?: any, now?: number,
 *   ask?: (text: string) => Promise<any> | any }} input
 */
export async function aiRiskSignal(input) {
  const { chat, text, config, now = Date.now(), ask = defaultAsk } = input || {};
  const cfg = sanitizeSmartModeration(config);
  const t = String(text || '');
  if (!chat || !cfg?.enabled || !cfg.ai) return null;
  if (t.trim().length < 12) return null;
  if (!scanTextSignals(t).length && !/https?:\/\/|www\./i.test(t)) return null;
  if (!nvidiaApiKey && ask === defaultAsk) return null;

  const hash = crypto.createHash('sha256').update(t).digest('hex').slice(0, 24);
  const cached = cacheGet(hash, now);
  if (cached !== null) return cached;

  /** @type {{ score: number, category: string } | null} */
  let verdict = null;
  try {
    verdict = parseAiVerdict(await ask(t));
  } catch {
    verdict = null; // fail-closed: tanpa sinyal AI, aturan deterministik tetap jalan
  }
  cacheSet(hash, verdict, now);
  return verdict;
}
