// Message queue — satu-satunya pintu eksekusi handler pesan.
//
// Kebijakan (blueprint Phase 02):
// - Per-chat ordering: pesan dalam satu chat dieksekusi berurutan (FIFO),
//   chat berbeda boleh paralel.
// - Concurrency global: maksimal `concurrency` task berjalan serentak.
// - Bounded: antrean per chat dibatasi `perChatLimit`; kebablasan → task
//   TERLAMA dibuang (proteksi flood — pesan terbaru lebih relevan dibalas).
// - Timeout per task: slot kembali walau run() masih hidup (promise yang
//   tertinggal tetap di-catch supaya tidak jadi unhandledRejection).
// - Error recovery: kegagalan satu task tidak memblokir antrean — dicatat,
//   statistik naik, scheduler lanjut.
//
// Scheduler: worker pool dengan fair round-robin antar chat — satu chat
// yang flood tidak kelaparan chat lain.
//
// task.promise TIDAK PERNAH reject: resolve { status: done|failed|timeout|
// dropped, error? } — pemanggil fire-and-forget cukup, test bisa await.

import { createLogger } from '../infrastructure/logger/logger.js';

const log = createLogger('queue');

const DEFAULTS = {
  concurrency: 5,
  perChatLimit: 20,
  taskTimeoutMs: 120_000,
};

const TIMEOUT = Symbol('queue-timeout');

/** @typedef {object} QueueTask
 * @property {string} chatId
 * @property {string|null} [id]
 * @property {Function} run
 * @property {number} enqueuedAt
 * @property {Promise<{status: string, error?: Error}>} promise
 * @property {(result: {status: string, error?: Error}) => void} resolve
 */

export class MessageQueue {
  /** @type {Map<string, QueueTask[]>} chatId → antrean task (FIFO) */
  #queues = new Map();
  /** @type {string[]} chat yang punya antrean, urutan giliran */
  #order = [];
  #active = 0;
  #concurrency;
  #perChatLimit;
  #taskTimeoutMs;
  #stopped = false;

  stats = {
    enqueued: 0,
    processed: 0,
    failed: 0,
    timedOut: 0,
    dropped: 0,
    active: 0,
    pending: 0,
  };

  constructor(options = {}) {
    this.#concurrency = options.concurrency ?? DEFAULTS.concurrency;
    this.#perChatLimit = options.perChatLimit ?? DEFAULTS.perChatLimit;
    this.#taskTimeoutMs = options.taskTimeoutMs ?? DEFAULTS.taskTimeoutMs;
  }

  /**
   * Daftarkan task. `run()` adalah fungsi tanpa argumen yang hasilnya
   * (termasuk rejection) ditangani queue. Return task — punya `.promise`
   * resolve { status, error }.
   *
   * @param {{ chatId?: string|null, id?: string|null, run: Function }} task
   */
  enqueue({ chatId, id, run }) {
    if (this.#stopped) {
      return this.#settledTask('dropped');
    }

    const task = {
      chatId: chatId ?? 'unknown',
      id: id ?? null,
      run,
      enqueuedAt: Date.now(),
      ...this.#deferred(),
    };

    let queue = this.#queues.get(task.chatId);
    if (!queue) {
      queue = [];
      this.#queues.set(task.chatId, queue);
      this.#order.push(task.chatId);
    }
    queue.push(task);
    this.stats.enqueued++;

    // Bound per chat: buang task TERLAMA saat limit terlampaui (flood).
    while (queue.length > this.#perChatLimit) {
      const victim = queue.shift();
      if (!victim) break;
      this.stats.dropped++;
      victim.resolve({ status: 'dropped' });
      log.warn('antrean chat penuh — pesan terlama dibuang', {
        chat: task.chatId,
        id: victim.id,
      });
    }

    this.#refreshPending();
    this.#schedule();
    return task;
  }

  #deferred() {
    let resolve;
    const promise = new Promise((r) => (resolve = r));
    return { promise, resolve };
  }

  #settledTask(status) {
    return { promise: Promise.resolve({ status }), status };
  }

  #refreshPending() {
    let pending = 0;
    for (const q of this.#queues.values()) pending += q.length;
    this.stats.pending = pending;
  }

  #schedule() {
    if (this.#stopped) return;
    while (this.#active < this.#concurrency && this.#order.length > 0) {
      // Round-robin: giliran chat terlama dipindah ke ekor setelah ambil 1.
      const chatId = this.#order.shift();
      if (chatId === undefined) break;
      const queue = this.#queues.get(chatId);
      const task = queue?.shift();
      if (queue && queue.length > 0) this.#order.push(chatId);
      else {
        this.#queues.delete(chatId);
      }
      if (!task) continue;
      void this.#execute(task);
    }
    this.#refreshPending();
  }

  async #execute(task) {
    this.#active++;
    this.stats.active = this.#active;

    let timer;
    const timeout = new Promise((resolve) => {
      timer = setTimeout(() => resolve(TIMEOUT), this.#taskTimeoutMs);
    });
    timer.unref?.();

    // run() bisa reject setelah timeout membebaskan slot — tangkap tetap
    // supaya rejection telat tidak naik jadi unhandledRejection.
    const work = Promise.resolve()
      .then(task.run)
      .catch((err) => ({ __rejected: err }));

    try {
      const outcome = await Promise.race([work, timeout]);
      if (outcome === TIMEOUT) {
        this.stats.timedOut++;
        log.error('task timeout — slot dibebaskan', { chat: task.chatId, id: task.id });
        task.resolve({ status: 'timeout' });
      } else if (outcome?.__rejected) {
        this.stats.failed++;
        log.error('task gagal', { chat: task.chatId, id: task.id, error: outcome.__rejected });
        task.resolve({ status: 'failed', error: outcome.__rejected });
      } else {
        this.stats.processed++;
        task.resolve({ status: 'done' });
      }
    } finally {
      clearTimeout(timer);
      this.#active--;
      this.stats.active = this.#active;
      this.#schedule();
    }
  }

  /** Snapshot metrik untuk monitoring/diagnostics (Phase 07). */
  getStats() {
    this.#refreshPending();
    return { ...this.stats, concurrency: this.#concurrency };
  }

  /** Hentikan scheduler: task dalam antrean di-drop, yang jalan diselesaikan. */
  stop() {
    this.#stopped = true;
    for (const queue of this.#queues.values()) {
      for (const task of queue) {
        this.stats.dropped++;
        task.resolve({ status: 'dropped' });
      }
    }
    this.#queues.clear();
    this.#order.length = 0;
    this.#refreshPending();
  }
}