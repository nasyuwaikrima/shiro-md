// Deduplication pesan masuk — mencegah eksekusi ganda saat WhatsApp
// me-redeliver pesan yang sama (terjadi setelah reconnect / redelivery
// history; age guard 10 menit di handler tidak menyaring ini karena
// timestamp pesan tetap muda).
//
// In-memory TTL map: key = "<remoteJid>:<messageId>". Catatan arsitektur
// (blueprint Phase 02): dedupe in-memory TIDAK menjamin exactly-once
// setelah restart — operasi sensitif (transfer saldo) punya lapisan
// idempotency persisten terpisah di lib/idempotency.js.
//
// Eviction: purge kedaluwarsa tiap `purgeIntervalMs`, plus cap `maxKeys`
// dengan eviction insertion-order (Map menjaga urutan sisip) — memori
// terikat meski flood pesan tanpa expire.

const DEFAULTS = {
  ttlMs: 5 * 60_000,
  maxKeys: 2000,
  purgeIntervalMs: 30_000,
};

export class MessageDeduplicator {
  #seen = new Map();
  #lastPurge = 0;
  #ttlMs;
  #maxKeys;
  #purgeIntervalMs;

  constructor(options = {}) {
    this.#ttlMs = options.ttlMs ?? DEFAULTS.ttlMs;
    this.#maxKeys = options.maxKeys ?? DEFAULTS.maxKeys;
    this.#purgeIntervalMs = options.purgeIntervalMs ?? DEFAULTS.purgeIntervalMs;
  }

  #purge(now) {
    for (const [key, expiresAt] of this.#seen) {
      if (now >= expiresAt) this.#seen.delete(key);
      else break; // Map urutan sisip ≈ urutan expire (ttl seragam)
    }
    this.#lastPurge = now;
  }

  /**
   * True kalau key sudah pernah dilihat (masih dalam TTL) — pemanggil
   * harus SKIP pemrosesan. False = pertama kali dilihat, key dicatat.
   */
  isDuplicate(key) {
    if (!key) return false;
    const now = Date.now();
    if (now - this.#lastPurge >= this.#purgeIntervalMs) this.#purge(now);

    if (this.#seen.has(key)) return true;

    this.#seen.set(key, now + this.#ttlMs);
    while (this.#seen.size > this.#maxKeys) {
      this.#seen.delete(this.#seen.keys().next().value);
    }
    return false;
  }

  get size() {
    return this.#seen.size;
  }

  clear() {
    this.#seen.clear();
  }
}