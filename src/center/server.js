// SHIRO Owner Center (M16) — server HTTP read-only.
//
// Kontrak (ARCHITECTURE §10 tahap 1):
// - HANYA baca: semua endpoint GET, tidak ada jalur tulis. Command proxy
//   (satu-satunya jalur tulis) sengaja BELUM dibangun.
// - Auth: Bearer token (header `authorization`) untuk /api/*; halaman
//   dashboard menerima token via ?token= sekali lalu pindah ke
//   sessionStorage. Perbandingan timing-safe (sha256 + timingSafeEqual).
// - Fail-closed: token kosong → server tidak bisa dibuat sama sekali.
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

/**
 * Buat instance Owner Center. Return { start, close, address }.
 * start() resolve { address, port } setelah listen; port 0 = ephemeral
 * (dipakai test). Throw bila token kosong/pendek — fail-closed.
 *
 * @param {{ token?: string, host?: string, port?: number }} [opts]
 */
export function createOwnerCenter(opts = {}) {
  const { token, host = '127.0.0.1', port = 8787 } = opts;
  if (typeof token !== 'string' || token.trim().length < 8) {
    throw new Error('Owner Center: token wajib (min 8 karakter) — fail-closed');
  }
  const expectedHash = createHash('sha256').update(token).digest();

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
    if (req.method !== 'GET') return json(res, 405, { error: 'method not allowed' });

    let url;
    try {
      url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
    } catch {
      return json(res, 400, { error: 'bad request' });
    }
    const path = url.pathname;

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
      if (path === '/api/status') return json(res, 200, collectStatus());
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
          log.info('Owner Center read-only aktif', {
            host: addr.address,
            port: addr.port,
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
