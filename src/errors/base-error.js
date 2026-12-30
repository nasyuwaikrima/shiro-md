// Basis semua error terstruktur Shiro MD.
//
// Setiap error bawa aplikasi membawa kategori (untuk classification &
// metrik), kode mesin (ERR_*), dan konteks bebas (chat, command, plugin)
// supaya insiden bisa dibaca dari log tanpa reconstruct manual.

export class ShiroError extends Error {
  /**
   * @param {string} message
   * @param {object} [options]
   * @param {string} [options.category]  — runtime|connection|storage|plugin|handler|validation
   * @param {string} [options.code]      — ERR_* stabil untuk alert/metrics
   * @param {unknown} [options.cause]    — error asli (dirantai, tidak dibuang)
   * @param {object} [options.context]   — data diagnostik bebas
   */
  constructor(message, options = {}) {
    super(message, options.cause !== undefined ? { cause: options.cause } : undefined);
    this.name = new.target.name;
    this.category = options.category ?? 'runtime';
    this.code = options.code ?? 'ERR_RUNTIME';
    this.context = options.context ?? null;
    this.at = Date.now();
  }

  toJSON() {
    return {
      name: this.name,
      category: this.category,
      code: this.code,
      message: this.message,
      context: this.context,
      at: this.at,
      stack: this.stack,
    };
  }
}