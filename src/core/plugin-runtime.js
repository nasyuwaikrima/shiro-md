// Plugin Runtime 2.0 (Phase 03) — lifecycle, validasi, reload transaksional,
// timeout eksekusi, dan health status dalam satu registry.
//
// Masalah yang diselesaikan dari audit (TD-06/07/08):
// - loadPlugins() lama re-import SEMUA plugin setiap pesan (I/O + parse +
//   module registry ESM tumbuh tanpa batas). Sekarang: fingerprint
//   mtime+size per file — file yang tidak berubah TIDAK di-import ulang;
//   scan directory di-throttle (default 2 dtk), force refresh dari
//   .addplugin/.delplugin.
// - Reload gagal (syntax error/export invalid) tidak lagi menghapus versi
//   aktif: modul lama tetap dipakai sampai versi baru valid (rollback),
//   dan file rusak yang sama tidak dicoba ulang tiap refresh.
// - Plugin macet dibatasi timeout eksekusi; error terisolasi per plugin.
// - Health status per plugin untuk diagnostics (.plugins — Phase 07).
//
// Kompatibilitas: facade loadPlugins()/pluginMatches()/handlePlugins()
// dipertahankan (plugin-loader.js re-export) — plugin & pemanggil lama
// tidak perlu berubah. Plugin LAMA tetap valid selama default export
// function + .command array/RegExp; properti baru (unload, apiVersion)
// opsional.
//
// Catatan Node: modul ESM yang sudah di-import tidak bisa di-unload dari
// registry modul — entry lama registry ini yang dibuang supaya fungsi
// plugin lama bisa di-GC; sisa namespace modul bersifat nol-isi.

import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { PLUGINS_DIR } from '../paths.js';
import { createLogger } from '../infrastructure/logger/logger.js';
import { PluginError, ValidationError } from '../errors/index.js';

const log = createLogger('plugin-runtime');

/** Versi kontrak integrasi plugin. Plugin tanpa apiVersion = kompat lama. */
export const PLUGIN_API_VERSION = 1;

const DEFAULTS = {
  execTimeoutMs: Number(process.env.SHIRO_PLUGIN_TIMEOUT_MS) || 30_000,
  scanIntervalMs: 2000,
};

/**
 * Kontrak minimal modul plugin — default export function + properti opsional
 * yang dibaca runtime (gate permission & lifecycle).
 *
 * @typedef {Function & {
 *   command?: string[] | RegExp,
 *   apiVersion?: number,
 *   unload?: Function,
 *   owner?: boolean,
 *   premium?: boolean,
 *   group?: boolean,
 *   private?: boolean,
 * }} PluginModule
 */

/** @typedef {object} PluginEntry
 * @property {string} file
 * @property {string} path
 * @property {PluginModule} mod
 * @property {string[]|RegExp} command
 * @property {string} fingerprint
 * @property {'active'} state
 * @property {number} failCount
 * @property {Error|null} lastError
 * @property {number} loadedAt
 * @property {number} loadCount
 * @property {boolean} duplicate
 */

/** @typedef {object} PluginFailure
 * @property {string} file
 * @property {string} fingerprint
 * @property {Error} error
 * @property {number} count
 * @property {number} at
 * @property {Error|null} [lastError] ditulis ulang saat retry fingerprint sama
 */

/** Validasi export plugin — melempar ValidationError kalau tidak lolos. */
export function validatePlugin(mod, file) {
  if (typeof mod !== 'function') {
    throw new ValidationError(
      `Plugin '${file}': default export harus function`,
      { context: { file } },
    );
  }
  const cmd = mod.command;
  const validArray =
    Array.isArray(cmd) && cmd.length > 0 && cmd.every((c) => typeof c === 'string' && c.trim());
  if (!validArray && !(cmd instanceof RegExp)) {
    throw new ValidationError(
      `Plugin '${file}': properti .command harus array string non-kosong atau RegExp`,
      { context: { file } },
    );
  }
  if (mod.apiVersion !== undefined && mod.apiVersion !== PLUGIN_API_VERSION) {
    throw new ValidationError(
      `Plugin '${file}': apiVersion ${mod.apiVersion} tidak didukung (runtime v${PLUGIN_API_VERSION})`,
      { context: { file, apiVersion: mod.apiVersion } },
    );
  }
  return mod;
}

function fingerprintOf(stat) {
  return `${stat.mtimeMs}-${stat.size}`;
}

export class PluginRegistry {
  #dir;
  #execTimeoutMs;
  #scanIntervalMs;
  /** @type {Map<string, PluginEntry>} filePath → entry plugin aktif */
  #entries = new Map();
  /** @type {Map<string, PluginFailure>} filePath → info load gagal (belum pernah aktif) */
  #failures = new Map();
  #lastScan = 0;
  #listCache = [];
  #listDirty = true;

  constructor(options = {}) {
    this.#dir = options.dir ?? PLUGINS_DIR;
    this.#execTimeoutMs = options.execTimeoutMs ?? DEFAULTS.execTimeoutMs;
    this.#scanIntervalMs = options.scanIntervalMs ?? DEFAULTS.scanIntervalMs;
  }

  /**
   * Discovery → validasi → load file baru/berubah → buang yang hilang.
   * `force: true` melewati throttle (dipanggil .addplugin/.delplugin).
   */
  async refresh({ force = false } = {}) {
    const now = Date.now();
    if (!force && now - this.#lastScan < this.#scanIntervalMs) return this;
    this.#lastScan = now;

    let files = [];
    try {
      files = fs
        .readdirSync(this.#dir)
        .filter((f) => f.endsWith('.js') && !f.startsWith('_'))
        .sort();
    } catch {
      // direktori belum ada — plugin nol, bukan error
      this.#entries.clear();
      this.#listDirty = true;
      return this;
    }

    const seen = new Set();
    for (const file of files) {
      const filePath = path.join(this.#dir, file);
      seen.add(filePath);
      let stat;
      try {
        stat = fs.statSync(filePath);
      } catch {
        continue; // file hilang di antara readdir & stat
      }
      const fingerprint = fingerprintOf(stat);
      const entry = this.#entries.get(filePath);

      if (entry && entry.fingerprint === fingerprint) continue; // tidak berubah

      // File rusak statis: fingerprint gagal sama = jangan coba import ulang
      // tiap refresh. Retry hanya saat file disunting (fingerprint baru).
      const failed = this.#failures.get(filePath);
      if (failed && failed.fingerprint === fingerprint) continue;

      // Reload transaksional: coba muat versi baru; gagal → versi lama tetap.
      try {
        const loaded = await this.#importAndValidate(filePath, fingerprint);
        if (entry) await this.#unloadEntry(entry); // lepas resource versi lama
        this.#entries.set(filePath, {
          file,
          path: filePath,
          mod: loaded.mod,
          command: loaded.mod.command,
          fingerprint,
          state: 'active',
          failCount: entry?.failCount ?? 0,
          lastError: null,
          loadedAt: Date.now(),
          loadCount: (entry?.loadCount ?? 0) + 1,
          duplicate: false,
        });
        this.#failures.delete(filePath);
        this.#listDirty = true;
      } catch (err) {
        this.#recordFailure(filePath, file, fingerprint, err, entry);
      }
    }

    // File yang hilang: unload + buang entry.
    for (const [filePath, entry] of this.#entries) {
      if (seen.has(filePath)) continue;
      await this.#unloadEntry(entry);
      this.#entries.delete(filePath);
      this.#listDirty = true;
      log.info(`plugin '${entry.file}' dihapus — di-unload`);
    }

    this.#markDuplicates();
    return this;
  }

  async #importAndValidate(filePath, fingerprint) {
    // Cache-busting hanya saat fingerprint berubah — versi sama = URL sama,
    // cache ESM Node dipakai ulang (tidak ada re-parse per pesan).
    const url = `${pathToFileURL(filePath).href}?v=${fingerprint}`;
    let imported;
    try {
      imported = await import(url);
    } catch (err) {
      throw new PluginError(`Gagal import '${path.basename(filePath)}'`, {
        cause: err,
        context: { file: path.basename(filePath) },
      });
    }
    const mod = imported.default;
    validatePlugin(mod, path.basename(filePath));
    return { mod };
  }

  #recordFailure(filePath, file, fingerprint, err, previousEntry) {
    const prev = this.#failures.get(filePath);
    // File rusak yang sama tidak dicoba ulang tiap refresh — hanya saat
    // fingerprint berubah (file disunting lagi).
    if (prev && prev.fingerprint === fingerprint) {
      prev.count++;
      prev.lastError = err;
      prev.at = Date.now();
    } else {
      this.#failures.set(filePath, {
        file,
        fingerprint,
        error: err,
        count: 1,
        at: Date.now(),
      });
    }

    if (previousEntry) {
      // Rollback: versi aktif lama bertahan; error hanya dicatat.
      previousEntry.lastError = err;
      previousEntry.failCount++;
      log.error(
        `reload plugin '${file}' gagal — versi aktif lama tetap dipakai`,
        { error: err, file },
      );
    } else {
      log.error(`plugin '${file}' gagal dimuat`, { error: err, file });
    }
    this.#listDirty = true;
  }

  async #unloadEntry(entry) {
    if (typeof entry.mod?.unload !== 'function') return;
    try {
      await entry.mod.unload();
    } catch (err) {
      log.error(`unload plugin '${entry.file}' bermasalah`, { error: err });
    }
  }

  /** Command yang sama diklaim dua file → yang urutan pertama yang menang. */
  #markDuplicates() {
    const claimed = new Map();
    for (const entry of this.#entries.values()) {
      entry.duplicate = false;
      if (!(entry.command instanceof Array)) continue;
      for (const c of entry.command) {
        const key = c.toLowerCase();
        if (claimed.has(key)) {
          entry.duplicate = true;
          log.warn(
            `command '${c}' diklaim '${claimed.get(key)}' dan '${entry.file}' — yang pertama menang`,
          );
        } else {
          claimed.set(key, entry.file);
        }
      }
    }
  }

  /** Daftar plugin aktif (fungsinya langsung — kompatibel loadPlugins lama). */
  list() {
    if (this.#listDirty) {
      this.#listCache = [...this.#entries.values()]
        .sort((a, b) => a.file.localeCompare(b.file))
        .map((e) => e.mod);
      this.#listDirty = false;
    }
    return this.#listCache;
  }

  /** Status kesehatan per file — untuk .plugins & diagnostics. */
  health() {
    const active = [...this.#entries.values()].map((e) => ({
      file: e.file,
      state: e.duplicate ? 'active-duplicate' : e.state,
      commands: e.command instanceof RegExp ? e.command.source : e.command,
      failCount: e.failCount,
      lastError: e.lastError ? String(e.lastError?.message ?? e.lastError) : null,
      loadedAt: e.loadedAt,
      loadCount: e.loadCount,
    }));
    const failed = [...this.#failures.values()].map((f) => ({
      file: f.file,
      state: 'failed',
      failCount: f.count,
      lastError: String(f.error?.message ?? f.error),
      loadedAt: null,
      loadCount: 0,
    }));
    return [...active, ...failed].sort((a, b) => a.file.localeCompare(b.file));
  }

  /**
   * Jalankan plugin yang cocok dengan commandText. Return true kalau
   * command dikonsumsi (dijalankan ATAU ditolak permission) — semantik
   * handlePlugins lama, dipertahankan.
   */
  /**
   * @param {any} m
   * @param {string} commandText
   * @param {any} ctx
   * @param {PluginModule[]|null} [plugins]
   */
  async handle(m, commandText, ctx, plugins = null) {
    for (const plugin of plugins ?? this.list()) {
      if (!matchCommand(plugin, commandText)) continue;

      // Permission otomatis dari properti plugin — penolakan lewat alert
      // interaktif biar seragam dengan command bawaan.
      if (plugin.owner && !ctx.isOwn) {
        await ctx.alert?.ownerAccesAlert('Maaf hanya untuk owner bot');
        return true;
      }
      if (plugin.premium && !ctx.isPremium) {
        await ctx.alert?.premiumAlert('Fitur ini khusus pengguna premium');
        return true;
      }
      if (plugin.group && !ctx.isGroup) {
        await ctx.reply?.('❌ Group only!');
        return true;
      }
      if (plugin.private && !ctx.isPrivate) {
        await ctx.reply?.('❌ Private chat only!');
        return true;
      }

      await this.#execute(plugin, m, ctx, commandText);
      return true;
    }
    return false;
  }

  /** Eksekusi dengan timeout + isolasi error — plugin macet/rusak tidak menjatuhkan pesan lain. */
  async #execute(plugin, m, ctx, commandText) {
    let timer;
    const timeout = new Promise((resolve) => {
      timer = setTimeout(
        () => resolve(new PluginError(`plugin '${commandText}' timeout ${this.#execTimeoutMs}ms`, {
          context: { command: commandText },
        })),
        this.#execTimeoutMs,
      );
    });
    timer.unref?.();

    // Rejection telat setelah timeout tetap ditangkap (bukan unhandled).
    const work = Promise.resolve()
      .then(() => plugin(m, ctx))
      .catch((err) => err);

    try {
      const outcome = await Promise.race([work, timeout]);
      if (outcome instanceof Error) {
        log.error('error eksekusi plugin', {
          error: outcome,
          command: commandText,
          kategori: 'plugin',
        });
      }
    } finally {
      clearTimeout(timer);
    }
  }
}

function matchCommand(plugin, commandText) {
  if (plugin.command instanceof RegExp) {
    return plugin.command.test(commandText);
  }
  return plugin.command.some((c) => c.toLowerCase() === commandText.toLowerCase());
}

/** Registry proses tunggal — dipakai facade di bawah & command manajemen plugin. */
export const pluginRegistry = new PluginRegistry();

// ---- Facade kompatibel (dipakai handler.js & registry.js seperti sebelumnya) ----

export async function loadPlugins() {
  await pluginRegistry.refresh();
  return pluginRegistry.list();
}

/** Command plugin cocok dengan nama/teks? (dipakai handler untuk gate). */
export function pluginMatches(plugin, commandText) {
  try {
    return matchCommand(plugin, commandText);
  } catch {
    return false;
  }
}

/**
 * @param {any} m
 * @param {string} commandText
 * @param {any} ctx
 * @param {PluginModule[]|null} [plugins]
 */
export async function handlePlugins(m, commandText, ctx, plugins = null) {
  return pluginRegistry.handle(m, commandText, ctx, plugins);
}