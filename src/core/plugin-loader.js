// Loader plugin ESM tunggal.
//
// Penggabungan Library/handler.js (CJS) + Library/handle.mjs (ESM) —
// setelah migrasi ke ESM penuh, semua plugin ada di src/plugins/ dan
// dimuat dengan dynamic import + cache-busting query agar plugin yang
// ditambah/dihapus lewat WhatsApp langsung terbaca tanpa restart.

import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { PLUGINS_DIR } from '../paths.js';
import { createLogger } from '../infrastructure/logger/logger.js';

const log = createLogger('plugin-loader');

export async function loadPlugins() {
  const plugins = [];
  if (!fs.existsSync(PLUGINS_DIR)) return plugins;

  const files = fs
    .readdirSync(PLUGINS_DIR)
    .filter((f) => f.endsWith('.js') && !f.startsWith('_'));

  for (const file of files) {
    const filePath = path.join(PLUGINS_DIR, file);
    try {
      const pluginUrl = `${pathToFileURL(filePath).href}?v=${Date.now()}`;
      const imported = await import(pluginUrl);
      const plugin = imported.default;

      const validCommand =
        Array.isArray(plugin?.command) || plugin?.command instanceof RegExp;

      if (typeof plugin === 'function' && validCommand) {
        plugins.push(plugin);
      } else {
        log.warn(
          `Plugin '${file}' tidak valid: harus default export function + property .command (array/regex).`,
        );
      }
    } catch (err) {
      log.error(`Gagal memuat plugin '${file}'`, { error: err });
    }
  }

  return plugins;
}

function matchCommand(plugin, commandText) {
  if (plugin.command instanceof RegExp) {
    return plugin.command.test(commandText);
  }
  return plugin.command.some((c) => c.toLowerCase() === commandText.toLowerCase());
}

/** Command plugin cocok dengan nama/teks? (dipakai handler untuk gate). */
export function pluginMatches(plugin, commandText) {
  try {
    return matchCommand(plugin, commandText);
  } catch {
    return false;
  }
}

export async function handlePlugins(m, commandText, ctx, plugins = null) {
  // Daftar plugin boleh dipass dari handler yang sudah memuatnya sekali
  // per pesan (hot-reload tetap jalan karena loadPlugins cache-busting).
  // Return true kalau plugin consume command (dijalankan ATAU ditolak
  // permission) — handler pakai ini supaya command yang sudah dilayani
  // tidak ikut dikartukan "tidak ditemukan" oleh dispatcher.
  for (const plugin of plugins ?? (await loadPlugins())) {
    if (!matchCommand(plugin, commandText)) continue;

    // Permission otomatis berdasarkan property di plugin — penolakan lewat
    // alert interaktif biar seragam dengan command bawaan.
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

    try {
      await plugin(m, ctx);
    } catch (err) {
      log.error('Error eksekusi plugin', { error: err, command: commandText });
    }
    return true;
  }
  return false;
}
