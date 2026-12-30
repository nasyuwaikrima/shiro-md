// Facade loader plugin — implementasi pindah ke core/plugin-runtime.js
// (Phase 03: lifecycle, validasi, reload transaksional, timeout, health).
//
// Export di bawah dipertahankan apa adanya supaya handler.js, registry.js,
// dan plugin pihak ketiga yang mengimpor modul ini tidak perlu berubah.
// Mekanisme hot-reload lama (cache-busting ?v=Date.now() per pesan) digantikan
// fingerprint mtime+size — lihat plugin-runtime.js.

export {
  loadPlugins,
  pluginMatches,
  handlePlugins,
  pluginRegistry,
  PLUGIN_API_VERSION,
} from './plugin-runtime.js';