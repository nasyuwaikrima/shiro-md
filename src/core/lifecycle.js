// Runtime lifecycle manager — satu pintu untuk state proses & shutdown.
//
// State: booting → running → shutting-down → stopped.
//
// Aturan main:
// - Semua cleanup (sweeper, timer, socket) mendaftar lewat onShutdown();
//   tidak ada modul yang dispose resource-nya sendiri saat sinyal datang.
// - shutdown() menjalankan cleanup LIFO dengan timeout per item — satu
//   cleanup yang macet tidak boleh menahan shutdown selamanya.
// - uncaughtException = fatal → shutdown terkontrol lalu exit(1).
//   unhandledRejection = non-fatal → dicatat, proses tetap melayani:
//   bot yang sedang membalas chat tidak boleh jatuh karena satu promise
//   liar di jalur decoration.
// - Test tidak pernah menyentuh process.exit: pakai runShutdown().

import { createLogger } from '../infrastructure/logger/logger.js';
import { classifyError } from '../errors/index.js';

const log = createLogger('lifecycle');

// Env override dipakai test supaya tidak menunggu 5 detik per cleanup macet.
const CLEANUP_TIMEOUT_MS = Number(process.env.SHIRO_CLEANUP_TIMEOUT_MS) || 5000;

export const runtime = {
  /** booting | running | shutting-down | stopped */
  state: 'booting',
  startedAt: Date.now(),
  exitReason: null,
};

/** @type {{name: string, fn: Function}[]} */
const cleanups = [];
let shuttingDown = false;

export function markRunning() {
  runtime.state = 'running';
}

/**
 * Daftarkan cleanup yang dijalankan saat shutdown (urutan LIFO).
 * Return fungsi unregister — dipakai modul yang bisa load/unload ulang.
 */
export function onShutdown(fn, name = `cleanup-${cleanups.length}`) {
  if (typeof fn !== 'function') throw new TypeError('onShutdown: fn harus function');
  cleanups.push({ name, fn });
  return () => {
    const i = cleanups.findIndex((c) => c.name === name && c.fn === fn);
    if (i >= 0) cleanups.splice(i, 1);
  };
}

function withTimeout(promise, ms, name) {
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error(`cleanup '${name}' timeout ${ms}ms`)), ms);
  });
  timeout.unref?.();
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

/**
 * Jalankan seluruh cleanup tanpa keluar dari proses — aman untuk test
 * dan bisa dipanggil manual (mis. sebelum restart in-place).
 */
export async function runShutdown() {
  if (shuttingDown) return;
  shuttingDown = true;
  runtime.state = 'shutting-down';

  const snapshot = [...cleanups].reverse();
  cleanups.length = 0;

  for (const { name, fn } of snapshot) {
    try {
      await withTimeout(Promise.resolve(fn()), CLEANUP_TIMEOUT_MS, name);
    } catch (err) {
      log.error(`cleanup '${name}' gagal`, { error: err, kategori: classifyError(err) });
    }
  }

  runtime.state = 'stopped';
  log.info('cleanup selesai');
}

/** Shutdown penuh: cleanup → exit(code). Idempoten — panggilan kedua no-op. */
export async function shutdown(reason, exitCode = 0) {
  if (shuttingDown) return;
  runtime.exitReason = reason;
  log.info(`shutdown: ${reason} (exit ${exitCode})`);
  await runShutdown();
  process.exit(exitCode);
}

/**
 * Reset state internal — KHUSUS test (berbagai test dalam satu file test
 * butuh state segar; tanpa reset, test kedua mendapat shuttingDown=true
 * dari test pertama). Jangan dipanggil dari kode produksi.
 */
export function __resetForTests() {
  cleanups.length = 0;
  shuttingDown = false;
  runtime.state = 'booting';
  runtime.exitReason = null;
}

/** Pasang guard proses. Dipanggil sekali di entry point, sebelum bootstrap. */
export function installProcessGuards() {
  process.on('uncaughtException', (err) => {
    log.error('uncaughtException — shutdown terkontrol', {
      error: err,
      kategori: classifyError(err),
    });
    void shutdown('uncaughtException', 1);
  });

  process.on('unhandledRejection', (reason) => {
    log.error('unhandledRejection (non-fatal)', {
      error: reason instanceof Error ? reason : new Error(String(reason)),
    });
  });
}