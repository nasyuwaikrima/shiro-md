// SHIRO Owner Center (M16/M17) — server HTTP: dashboard read-only +
// command proxy (satu-satunya jalur tulis, M17).
//
// Kontrak (ARCHITECTURE §10):
// - GET untuk semua data; TUNGGU POST /api/command sebagai jalur tulis —
//   opt-in via proxy.enabled (env OWNER_CENTER_PROXY), rate-limited,
//   satu konkurensi, audit insiden.
// - Auth: Bearer token (header `authorization`) untuk /api/*; halaman
//   dashboard menerima token via ?token= sekali lalu pindah ke
//   sessionStorage. Perbandingan timing-safe (sha256 + timingSafeEqual).
// - Fail-closed: token kosong → server tidak bisa dibuat sama sekali;
//   proxy mati tanpa opt-in eksplisit.
// - Default bind 127.0.0.1 — tidak terekspos jaringan kecuali host
//   diset eksplisit via OWNER_CENTER_HOST.
// - Tanpa CORS header → browser cross-origin tidak bisa membaca respon.
// - Query string TIDAK pernah di-log (berisi token).

import http from 'node:http';
import { createHash, timingSafeEqual } from 'node:crypto';
import { buildDashboard } from './dashboard.js';
import {
  collectStatus,
  collectGroups,
  collectSubscriptions,
  collectIncidents,
  collectAnalytics,
} from './api.js';
import { createLogger } from '../infrastructure/logger/logger.js';

const log = createLogger('center');

const CSP = [
  "default-src 'none'",
  "script-src 'unsafe-inline'",
  "style-src 'unsafe-inline'",
  "img-src 'self' data:",
  "connect-src 'self'",
  "base-uri 'none'",
  "frame-ancestors 'none'",
].join('; ');

const SECURITY_HEADERS = {
  'cache-control': 'no-store',
  'content-security-policy': CSP,
  'referrer-policy': 'no-referrer',
  'x-content-type-options': 'nosniff',
};

function tokenMatches(provided, expectedHash) {
  if (typeof provided !== 'string' || !provided) return false;
  const a = createHash('sha256').update(provided).digest();
  return timingSafeEqual(a, expectedHash);
}

/** Batas body POST /api/command (bytes) + rate limit + konkurensi. */
const MAX_BODY = 4096;
const RATE_MAX = 30;
const RATE_WINDOW = 60_000;

/**
 * Buat instance Owner Center. Return { start, close, address }.
 * start() resolve { address, port } setelah listen; port 0 = ephemeral
 * (dipakai test). Throw bila token kosong/pendek — fail-closed.
 * `proxy` = { enabled, execute(payload) } — jalur tulis POST /api/command;
 * tanpa opt-in (enabled !== true) endpoint menolak 403.
 *
 * @param {{ token?: string, host?: string, port?: number,
 *   proxy?: { enabled?: boolean,
 *     execute?: (payload: { text: string, group?: string }) => Promise<any> } }} [opts]
 */
export function createOwnerCenter(opts = {}) {
  const { token, host = '127.0.0.1', port = 8787, proxy = null } = opts;
  if (typeof token !== 'string' || token.trim().length < 8) {
    throw new Error('Owner Center: token wajib (min 8 karakter) — fail-closed');
  }
  const expectedHash = createHash('sha256').update(token).digest();
  const proxyExecute = proxy?.enabled === true && typeof proxy.execute === 'function'
    ? proxy.execute
    : null;

  const rateHits = [];
  let busy = false;

  async function handleCommand(req, res) {
    const header = String(req.headers.authorization || '');
    const m = header.match(/^Bearer\s+(.+)$/i);
    if (!m || !tokenMatches(m[1], expectedHash)) {
      return json(res, 401, { error: 'unauthorized' });
    }
    if (!proxyExecute) return json(res, 403, { error: 'proxy disabled' });
    if (!String(req.headers['content-type'] || '').includes('application/json')) {
      return json(res, 415, { error: 'content-type harus application/json' });
    }

    let raw = '';
    for await (const chunk of req) {
      if (raw.length <= MAX_BODY) raw += chunk;
    }
    if (raw.length > MAX_BODY) return json(res, 413, { error: 'body terlalu besar (max 4KB)' });

    let body;
    try {
      body = JSON.parse(raw || '{}');
    } catch {
      return json(res, 400, { error: 'json tidak valid' });
    }
    const text = typeof body.text === 'string' ? body.text.trim() : '';
    if (!text || text.length > 1000) {
      return json(res, 400, { error: 'text wajib (1-1000 karakter)' });
    }
    const group = typeof body.group === 'string' ? body.group.trim() : '';
    if (group && !/^[A-Za-z0-9.:+_-]+@g\.us$/.test(group)) {
      return json(res, 400, { error: 'format grup tidak valid' });
    }
    if (busy) return json(res, 409, { error: 'masih ada command berjalan' });
    const now = Date.now();
    while (rateHits.length && now - rateHits[0] > RATE_WINDOW) rateHits.shift();
    if (rateHits.length >= RATE_MAX) {
      return json(res, 429, { error: 'rate limit 30 command/menit' });
    }
    rateHits.push(now);

    busy = true;
    try {
      const result = await proxyExecute({ text, group });
      return json(res, 200, {
        ok: true,
        ...(result && typeof result === 'object' ? result : {}),
      });
    } catch (e) {
      log.error('Proxy execute gagal', { error: e });
      return json(res, 500, { error: 'eksekusi gagal' });
    } finally {
      busy = false;
    }
  }

  const send = (res, code, type, body) => {
    res.writeHead(code, {
      ...SECURITY_HEADERS,
      'content-type': type,
      'content-length': Buffer.byteLength(body),
    });
    res.end(body);
  };
  const json = (res, code, data) =>
    send(res, code, 'application/json; charset=utf-8', JSON.stringify(data));

  const server = http.createServer((req, res) => {
    let url;
    try {
      url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
    } catch {
      return json(res, 400, { error: 'bad request' });
    }
    const path = url.pathname;

    // Satu-satunya jalur tulis — POST /api/command (proxy opt-in).
    if (path === '/api/command') {
      if (req.method !== 'POST') return json(res, 405, { error: 'method not allowed' });
      void handleCommand(req, res).catch(() => {
        if (!res.headersSent) json(res, 500, { error: 'internal error' });
      });
      return;
    }

    if (req.method !== 'GET') return json(res, 405, { error: 'method not allowed' });

    // Halaman dashboard — token via query sekali pakai, lalu page JS
    // memindahkannya ke sessionStorage dan membersihkan URL.
    if (path === '/') {
      if (!tokenMatches(url.searchParams.get('token'), expectedHash)) {
        return send(res, 401, 'text/plain; charset=utf-8', 'Token tidak valid.');
      }
      return send(res, 200, 'text/html; charset=utf-8', buildDashboard());
    }

    if (!path.startsWith('/api/')) return json(res, 404, { error: 'not found' });
    const header = String(req.headers.authorization || '');
    const m = header.match(/^Bearer\s+(.+)$/i);
    if (!m || !tokenMatches(m[1], expectedHash)) {
      return json(res, 401, { error: 'unauthorized' });
    }

    try {
      const params = Object.fromEntries(url.searchParams);
      if (path === '/api/status') {
        return json(res, 200, { ...collectStatus(), proxy: { enabled: Boolean(proxyExecute) } });
      }
      if (path === '/api/groups') return json(res, 200, collectGroups());
      if (path === '/api/subscriptions') return json(res, 200, collectSubscriptions());
      if (path === '/api/incidents') return json(res, 200, collectIncidents(params));
      if (path === '/api/analytics') return json(res, 200, collectAnalytics(params));
    } catch (e) {
      // Error koleksi data tidak boleh merobohkan server — log tanpa query.
      log.error('API error', { error: e, path });
    }
    return json(res, 404, { error: 'not found' });
  });

  server.on('error', (e) => log.error('Server error', { error: e }));

  return {
    start: () =>
      new Promise((resolve, reject) => {
        server.once('error', reject);
        server.listen(port, host, () => {
          const addr = server.address();
          if (!addr || typeof addr === 'string') {
            reject(new Error('Owner Center: address server tidak tersedia'));
            return;
          }
          log.info('Owner Center aktif', {
            host: addr.address,
            port: addr.port,
            proxy: Boolean(proxyExecute),
          });
          resolve({ address: addr.address, port: addr.port });
        });
      }),
    close: async () => {
      server.closeAllConnections?.();
      await new Promise((resolve) => server.close(resolve));
    },
    address: () => server.address(),
  };
}
