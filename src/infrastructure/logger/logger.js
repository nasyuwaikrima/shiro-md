// Logger terpusat Shiro MD — satu-satunya jalur logging aplikasi.
//
// - Console: format manusia (timestamp + level + konteks), berwarna.
// - File: JSON Lines di logs/shiro.log — mesin-friendly, rotate berbasis
//   ukuran (5 MB) dengan retensi 5 file lama.
// - Tulis file pakai appendFileSync (bukan stream buffer): log terakhir
//   tidak boleh hilang saat proses mati mendadak — logger harus lebih
//   tahan crash daripada hal yang ia log.
// - Logger tidak boleh pernah melempar: semua operasi file dibungkus
//   try/catch. Logging yang gagal tidak boleh menjatuhkan bot.
//
// Konfigurasi via env:
//   SHIRO_LOG_DIR  — direktori log (default ROOT/logs; test pakai temp)
//   LOG_LEVEL      — silent|debug|info|warn|error (default info)

import fs from 'node:fs';
import path from 'node:path';
import chalk from 'chalk';
import { ROOT } from '../../paths.js';

const LEVELS = { silent: 0, debug: 10, info: 20, warn: 30, error: 40 };
const MAX_FILE_BYTES = 5 * 1024 * 1024;
const MAX_FILES = 5;

const LOG_DIR = process.env.SHIRO_LOG_DIR || path.join(ROOT, 'logs');
const LOG_FILE = path.join(LOG_DIR, 'shiro.log');
const currentLevel =
  LEVELS[process.env.LOG_LEVEL] !== undefined
    ? LEVELS[process.env.LOG_LEVEL]
    : LEVELS.info;

let dirReady = false;

function ensureDir() {
  if (dirReady) return;
  fs.mkdirSync(LOG_DIR, { recursive: true });
  dirReady = true;
}

/** Rotate berbasis ukuran: shiro.log → shiro.log.1 → … → shiro.log.5 (buang). */
function rotateIfNeeded() {
  let size = 0;
  try {
    size = fs.statSync(LOG_FILE).size;
  } catch {
    return; // belum ada file — tidak ada yang dirotate
  }
  if (size < MAX_FILE_BYTES) return;

  for (let i = MAX_FILES; i >= 1; i--) {
    const from = i === 1 ? LOG_FILE : `${LOG_FILE}.${i - 1}`;
    const to = `${LOG_FILE}.${i}`;
    if (!fs.existsSync(from)) continue;
    if (i === MAX_FILES) fs.unlinkSync(from);
    else fs.renameSync(from, to);
  }
}

/** Error → objek serializable berserta stack & cause (berantai, ber-batas). */
function serializeError(err, depth = 0) {
  if (!(err instanceof Error) || depth > 5) return String(err);
  return {
    name: err.name,
    message: err.message,
    code: /** @type {any} */ (err).code,
    stack: err.stack,
    cause: err.cause !== undefined ? serializeError(err.cause, depth + 1) : undefined,
  };
}

/** Data bebas → bentuk yang aman di-JSON.stringify (Error di-serialize, sirkular dipotong). */
function serializeData(data, depth = 0) {
  if (data instanceof Error) return serializeError(data);
  if (depth > 3 || data === null || typeof data !== 'object') return data;
  if (Array.isArray(data)) return data.map((v) => serializeData(v, depth + 1));
  const out = {};
  for (const [k, v] of Object.entries(data)) out[k] = serializeData(v, depth + 1);
  return out;
}

const COLOR = {
  debug: chalk.gray,
  info: (s) => s,
  warn: chalk.yellow,
  error: chalk.red,
};

function emit(level, ctx, msg, data) {
  // silent (0) harus membungkam SEMUA level — perbandingan LEVELS[level] < 0
  // tidak pernah true, jadi perlu cek eksplisit (temuan validasi, TD-18).
  if (currentLevel === LEVELS.silent || LEVELS[level] < currentLevel) return;

  const ts = new Date().toISOString();
  const suffix = data !== undefined ? ` ${safeConsole(data)}` : '';
  const line = `${ts} ${level.toUpperCase().padEnd(5)} [${ctx}] ${msg}${suffix}`;
  const paint = COLOR[level] ?? ((s) => s);
  if (level === 'error') console.error(paint(line));
  else if (level === 'warn') console.warn(paint(line));
  else console.log(paint(line));

  try {
    ensureDir();
    rotateIfNeeded();
    const entry = {
      ts,
      level,
      ctx,
      msg: String(msg),
      ...(data !== undefined ? { data: serializeData(data) } : {}),
    };
    fs.appendFileSync(LOG_FILE, `${JSON.stringify(entry)}\n`);
  } catch {
    // logging gagal tidak boleh melempar ke pemanggil
  }
}

function safeConsole(data) {
  try {
    return typeof data === 'string' ? data : JSON.stringify(serializeData(data));
  } catch {
    return '[data tidak ter-serialize]';
  }
}

/** Path file log aktif — untuk command diagnostik (.logs/.diagnostic). */
export function logFilePath() {
  return LOG_FILE;
}

/** Logger dengan konteks default (ctx muncul di setiap baris). */
export function createLogger(ctx) {
  return {
    debug: (msg, data) => emit('debug', ctx, msg, data),
    info: (msg, data) => emit('info', ctx, msg, data),
    warn: (msg, data) => emit('warn', ctx, msg, data),
    error: (msg, data) => emit('error', ctx, msg, data),
    child: (sub) => createLogger(`${ctx}:${sub}`),
  };
}

export const logger = createLogger('app');