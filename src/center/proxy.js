// Command Proxy (M17) — satu-satunya jalur tulis dari Owner Center.
//
// Menjalankan teks command lewat jalur handler ASLI (smsg → handler)
// seolah pesan masuk dari owner — tidak ada logika command yang
// diduplikasi di sini, jadi perilaku 100% sama dengan ngetik di WA.
// Balasan tetap terkirim ke WhatsApp (DM owner / grup target) dan
// sekaligus di-capture untuk respons web.
//
// Keamanan lapisan server (token, rate limit, konkurensi, body cap)
// ditegakkan di center/server.js; modul ini menambah audit insiden.
// Trust model: pemegang token = setara owner bot.

import { randomUUID } from 'node:crypto';
import { owner as configOwner } from '../config.js';
import { smsg } from '../core/serializer.js';
import handler from '../handler.js';
import { recordIncident } from '../lib/incidents.js';
import { createLogger } from '../infrastructure/logger/logger.js';

const log = createLogger('center:proxy');
const MAX_CAPTURE = 10;
const CAPTURE_LEN = 600;

// Konten transien feedback (sticker processing gagal → card "sedang
// diproses") bukan hasil command — jangan ikut di-capture ke web.
const TRANSIENT = ['Permintaan sedang diproses'];

const ownerJid = () => {
  const d = String(configOwner[0] || '').replace(/[^0-9]/g, '');
  return d ? `${d}@s.whatsapp.net` : '';
};

/**
 * Wrap sock: capture balasan (teks/kartu interaktif) untuk respons web,
 * sisanya diteruskan apa adanya — side effect command tetap nyata.
 */
function wrapCapture(sock, captured) {
  return new Proxy(sock, {
    get(target, prop, receiver) {
      const value = Reflect.get(target, prop, receiver);
      if (typeof value !== 'function') return value;
      if (prop === 'sendMessage') {
        return async (jid, content, opts) => {
          const result = await value.call(target, jid, content, opts);
          if (captured.length < MAX_CAPTURE) {
            const teks = content?.text || content?.interactive?.body || '';
            const s = String(teks || '');
            if (s && !TRANSIENT.some((t) => s.includes(t))) {
              captured.push(s.slice(0, CAPTURE_LEN));
            }
          }
          return result;
        };
      }
      return value.bind(target);
    },
  });
}

/**
 * Eksekusi satu command. group kosong = konteks DM owner (reply ke DM);
 * group JID = konteks grup (participant disamarkan sebagai owner supaya
 * gate isOwner handler benar). Audit selalu tercatat (ok/failed).
 *
 * @param {any} sock
 * @param {{ text: string, group?: string }} payload
 */
export async function runProxyCommand(sock, payload) {
  const { text, group = '' } = payload || {};
  const target = group || ownerJid();
  if (!target) throw new Error('target tidak tersedia (config.owner kosong)');
  const owner = ownerJid();

  const raw = {
    key: {
      remoteJid: target,
      fromMe: false,
      id: `CENTER-${Date.now().toString(36)}-${randomUUID().slice(0, 4)}`,
      ...(group && owner ? { participant: owner } : {}),
    },
    message: { conversation: String(text) },
    messageTimestamp: Math.floor(Date.now() / 1000),
    pushName: 'Owner Center',
  };

  const captured = [];
  const wsock = wrapCapture(sock, captured);
  const m = smsg(wsock, raw);
  const started = Date.now();
  let status = 'ok';
  try {
    await handler(wsock, m);
  } catch (e) {
    status = 'failed';
    log.error('Command proxy gagal', { error: e, target });
    throw e;
  } finally {
    recordIncident({
      type: 'center',
      chat: target,
      actor: 'owner-center',
      target: String(text).split(/\s+/)[0].slice(0, 64),
      detail: `${group ? 'grup' : 'dm'}: ${String(text).slice(0, 150)}`,
      result: status,
    });
  }
  log.info('Command proxy dieksekusi', { target, ms: Date.now() - started });
  return { target, replies: captured };
}
