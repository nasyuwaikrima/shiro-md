// Connection monitor (Phase 05) — state machine koneksi + reconnect
// coordinator + health tracking (menutup F-05/TD-12).
//
// State: idle → connecting → online ⇄ reconnecting → (fatal | stopped).
// - `reconnecting`: koneksi putus non-fatal; Baileys defaultReconnectPolicy
//   yang kerja reconnect, monitor MENGAWASI (bukan menggemakan) — counter
//   reconnect, watchdog kalau online tidak kembali dalam grace period.
// - `fatal`: kode yang butuh tindakan manusia (401/403/411/440) — mesin
//   berhenti; shutdown dijalankan pemanggil (lifecycle), monitor tidak.
// - Transisi tak valid dicatat sebagai warning dan DIABAIKAN (state tidak
//   boleh korup cuma karena event Baileys datang tak berurutan).
//
// Monitor murni (tidak impor Baileys/socket) — statusCode & keputusan fatal
// dikirim pemanggil (socket.js punya DisconnectReason). Health snapshot
// dipakai command .health (Phase 07).

import { createLogger } from '../infrastructure/logger/logger.js';

const log = createLogger('connection');

export const ConnState = Object.freeze({
  IDLE: 'idle',
  CONNECTING: 'connecting',
  ONLINE: 'online',
  RECONNECTING: 'reconnecting',
  FATAL: 'fatal',
  STOPPED: 'stopped',
});

/** Transisi yang diizinkan per state. */
const ALLOWED = {
  [ConnState.IDLE]: [ConnState.CONNECTING, ConnState.FATAL, ConnState.STOPPED],
  [ConnState.CONNECTING]: [
    ConnState.ONLINE,
    ConnState.RECONNECTING,
    ConnState.FATAL,
    ConnState.STOPPED,
  ],
  [ConnState.ONLINE]: [
    ConnState.RECONNECTING,
    ConnState.CONNECTING,
    ConnState.FATAL,
    ConnState.STOPPED,
  ],
  [ConnState.RECONNECTING]: [
    ConnState.ONLINE,
    ConnState.RECONNECTING,
    ConnState.FATAL,
    ConnState.STOPPED,
  ],
  [ConnState.FATAL]: [ConnState.STOPPED],
  [ConnState.STOPPED]: [],
};

const DEFAULTS = {
  /** Online stabil selama ini →incident baru (counter reset). */
  stableMs: 5 * 60_000,
  /** Grace period reconnect sebelum dianggap degraded. */
  watchdogMs: 90_000,
  historyLimit: 50,
};

export class ConnectionMonitor {
  /** @type {string} */ #state = ConnState.IDLE;
  #history = [];
  #reconnects = 0;
  /** @type {number|null} */ #onlineSince = null;
  /** @type {number|null} */ #lastOnlineAt = null;
  /** @type {number|string|null} */ #lastDisconnectCode = null;
  /** @type {string|null} */ #fatalReason = null;
  #degraded = false;
  /** @type {NodeJS.Timeout|null} */ #watchdog = null;
  /** @type {Function|null} */ #degradeHook = null;
  #stableMs;
  #watchdogMs;
  #historyLimit;

  constructor(options = {}) {
    this.#stableMs = options.stableMs ?? DEFAULTS.stableMs;
    this.#watchdogMs = options.watchdogMs ?? DEFAULTS.watchdogMs;
    this.#historyLimit = options.historyLimit ?? DEFAULTS.historyLimit;
  }

  get state() {
    return this.#state;
  }

  /** Hook dipanggil saat watchdog menyala (degraded) — socket.js pakai untuk reconnect manual. */
  setDegradeHook(fn) {
    this.#degradeHook = typeof fn === 'function' ? fn : null;
  }

  #transition(to, meta = {}) {
    const from = this.#state;
    if (from === to) return;
    if (!ALLOWED[from]?.includes(to)) {
      log.warn(`transisi koneksi tak valid diabaikan: ${from} → ${to}`);
      return;
    }
    this.#state = to;
    this.#history.push({ from, to, at: Date.now(), ...meta });
    if (this.#history.length > this.#historyLimit) {
      this.#history.splice(0, this.#history.length - this.#historyLimit);
    }
    log.info(`koneksi: ${from} → ${to}`, Object.keys(meta).length ? meta : undefined);
  }

  #clearWatchdog() {
    if (this.#watchdog) {
      clearTimeout(this.#watchdog);
      this.#watchdog = null;
    }
  }

  markConnecting() {
    this.#clearWatchdog();
    this.#transition(ConnState.CONNECTING);
  }

  markOnline() {
    const now = Date.now();
    if (this.#state === ConnState.RECONNECTING) {
      // Online stabil sebelumnya = incident selesai; counter mulai dari nol
      // lalu hitung incident baru sebagai reconnect pertama.
      if (this.#onlineSince && now - this.#onlineSince >= this.#stableMs) {
        this.#reconnects = 0;
      }
      this.#reconnects++;
    }
    this.#onlineSince = now;
    this.#lastOnlineAt = now;
    this.#degraded = false;
    this.#clearWatchdog();
    this.#transition(ConnState.ONLINE);
  }

  /**
   * Koneksi close. `fatal` = butuh tindakan manusia (socket.js yang memutuskan
   * dari DisconnectReason); monitor berhenti, shutdown jadi urusan pemanggil.
   *
   * @param {number|string} code
   * @param {{ fatal?: boolean, reason?: string|null }} [opts]
   */
  markDisconnected(code, { fatal = false, reason = null } = {}) {
    this.#lastDisconnectCode = code ?? null;
    if (fatal) {
      this.#fatalReason = reason ?? `disconnect-${code}`;
      this.#clearWatchdog();
      this.#transition(ConnState.FATAL, { code, reason: this.#fatalReason });
      return;
    }
    this.#transition(ConnState.RECONNECTING, { code });
    this.#armWatchdog();
  }

  markStopped() {
    this.#clearWatchdog();
    this.#transition(ConnState.STOPPED);
  }

  #armWatchdog() {
    this.#clearWatchdog();
    this.#watchdog = setTimeout(() => {
      this.#watchdog = null;
      if (this.#state !== ConnState.RECONNECTING) return;
      this.#degraded = true;
      log.error(
        `reconnect tidak kembali online dalam ${this.#watchdogMs}ms — status degraded`,
        { code: this.#lastDisconnectCode },
      );
      try {
        this.#degradeHook?.();
      } catch (err) {
        log.warn('degrade hook bermasalah', { error: err });
      }
    }, this.#watchdogMs);
    this.#watchdog.unref?.();
  }

  /** Snapshot kesehatan — bahan command .health (Phase 07). */
  stats() {
    return {
      state: this.#state,
      degraded: this.#degraded,
      reconnects: this.#reconnects,
      lastDisconnectCode: this.#lastDisconnectCode,
      lastOnlineAt: this.#lastOnlineAt,
      onlineSinceMs: this.#state === ConnState.ONLINE ? Date.now() - (this.#onlineSince ?? 0) : null,
      fatalReason: this.#fatalReason,
      transitions: this.#history.length,
    };
  }

  /** Riwayat transisi (terbaru paling akhir) — untuk diagnostik mendalam. */
  history() {
    return [...this.#history];
  }
}

/** Registry proses tunggal — dipakai socket.js (write) & diagnostics (read). */
export const connectionMonitor = new ConnectionMonitor();