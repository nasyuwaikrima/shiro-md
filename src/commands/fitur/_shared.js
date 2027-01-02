// Helper bersama antar modul fitur — dipindah dari utility.js.
// Utility.js sendiri masih mengimpor dari sini bila dibutuhkan.
import { thumbnail } from '../../config.js';
import crypto from 'node:crypto';
const cryptoAny = /** @type {any} */ (crypto);
import {
  kuisMulai,
  kuisJawab,
  kuisBatal,
  kuisStatus,
  KUIS_TOPIK,
} from '../../lib/kuis.js';

export function formatNumber(n) {
  if (Number.isInteger(n)) return String(n);
  return String(Number(n.toFixed(10)));
}

export function formatRupiah(n) {
  return `Rp ${Math.round(Number(n) || 0).toLocaleString('id-ID')}`;
}

export function generatePassword(length = 16) {
  const lower = 'abcdefghijkmnopqrstuvwxyz';
  const upper = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  const digits = '23456789';
  const symbols = '!@#$%&*?-_';
  const all = lower + upper + digits + symbols;
  const pick = (set) => set[cryptoAny.randomInt(set.length)];
  const chars = [pick(lower), pick(upper), pick(digits), pick(symbols)];
  while (chars.length < length) chars.push(pick(all));
  for (let i = chars.length - 1; i > 0; i--) {
    const j = cryptoAny.randomInt(i + 1);
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }
  return chars.join('');
}

export function weatherLabel(code) {
  if (code === 0) return 'Cerah';
  if ([1, 2, 3].includes(code)) return 'Berawan';
  if ([45, 48].includes(code)) return 'Berkabut';
  if ([51, 53, 55, 56, 57].includes(code)) return 'Gerimis';
  if ([61, 63, 65, 66, 67, 80, 81, 82].includes(code)) return 'Hujan';
  if ([71, 73, 75, 77, 85, 86].includes(code)) return 'Salju';
  if ([95, 96, 99].includes(code)) return 'Badai petir';
  return 'Tidak diketahui';
}

export async function getJson(url, timeout = 12_000) {
  const res = await fetch(url, {
    signal: AbortSignal.timeout(timeout),
    headers: { 'User-Agent': 'ShiroMD/2.0' },
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

export async function downloadMedia(sock, quoted) {
  if (typeof quoted?.download === 'function') return quoted.download();
  return sock.downloadMediaMessage(quoted, 'buffer', {});
}

export function game3McqRoute(m, reply, sub, cfg) {
  const { mulai, jawab, batal, format, perintah } = cfg;
  try {
    const isi = (sub || '').trim().toLowerCase();
    if (isi === 'batal') return reply(batal(m.chat) ? 'Game dibatalkan.' : 'Tidak ada game aktif.');
    if (/^[abc]$|^[123]$/.test(isi)) {
      const r = /** @type {Record<string, any>} */ (jawab(m.chat, isi));
      if (!r) return reply(`Tidak ada game aktif. Mulai: ${perintah}`);
      if (r.error) return reply(`❌ ${r.error}`);
      if (r.selesai) return reply(`${r.benar ? '✅ Benar!' : `❌ Salah! Jawaban: *${r.jawabanBenar}*`}\n${r.pesan || '🏁 Game selesai!'}`);
      return reply(`${r.benar ? '✅ Benar!' : `❌ Salah! Jawaban: *${r.jawabanBenar}*`}${r.pembahasan ? `\n💡 ${r.pembahasan}` : ''}\n\n${format(r.berikutnya)}`);
    }
    return reply(format(mulai(m.chat)));
  } catch (err) {
    return reply(`❌ ${err.message}`);
  }
}

export function kuisBaruRoute(m, reply, sub) {
  try {
    if (sub === 'batal') {
      return reply(kuisBatal(m.chat) ? 'Kuis dibatalkan.' : 'Tidak ada kuis aktif.');
    }
    if (sub === 'status') {
      const s = kuisStatus(m.chat);
      if (!s) return reply('Tidak ada kuis aktif. Mulai: .kuis bendera|ibukota|sains|harga');
      return reply(
        `🧠 *Kuis ${KUIS_TOPIK[s.topik]}* — soal ${s.nomor}/${s.total}\n${s.pertanyaan}` +
          (s.opsi ? `\n${s.opsi.map((o, i) => `${'ABC'[i]}. ${o}`).join('\n')}` : '') +
          `\n\nBenar ${s.benar} · salah ${s.salah}`,
      );
    }
    const t = kuisMulai(m.chat, /** @type {import('../../lib/kuis.js').KuisTopik} */ (sub));
    return reply(
      `🧠 *Kuis ${KUIS_TOPIK[t.topik]}* — soal ${t.nomor}/${t.total}\n${t.pertanyaan}` +
        (t.opsi ? `\n${t.opsi.map((o, i) => `${'ABC'[i]}. ${o}`).join('\n')}` : '') +
        '\n\nJawab: .jawab <jawaban> · Batalkan: .kuis batal',
    );
  } catch (err) {
    return reply(`❌ ${err.message}`);
  }
}

/** Peta slot pemain duel per chat (jid → nomor pemain 1-999). */
export const duelSlot = new Map();
