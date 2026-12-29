// Registry command: kategori + penanda fitur untuk menu.
//
// Nama command dienumerasi OTOMATIS dari sumber (grup case di file
// command + properti .command plugin) — sumber kebenaran tunggal; command
// baru langsung muncul di menu tanpa edit registry. Penanda (🆕/Ⓛ/Ⓟ)
// kurasi manual di MARKERS. Ⓛ default untuk semua command fitur (semua
// memakai limit harian — lihat handler), kecuali kategori owner.

import fs from 'node:fs';
import path from 'node:path';
import { COMMANDS_DIR } from '../paths.js';
import { loadPlugins } from '../core/plugin-loader.js';

/** File command → kategori. */
const CATEGORY_FILES = {
  'main.js': 'utama',
  'economy.js': 'ekonomi',
  'download.js': 'download',
  'group.js': 'group',
  'tools.js': 'tools',
  'owner.js': 'owner',
  'custom.js': 'tambahan',
};

export const CATEGORY_META = {
  utama: { label: '⭐ Utama', icon: '⭐', btn: '⭐ Utama' },
  ekonomi: { label: '💰 Ekonomi', icon: '💰', btn: '💰 Ekonomi' },
  download: { label: '📥 Download', icon: '📥', btn: '📥 Download' },
  group: { label: '👥 Group', icon: '👥', btn: '👥 Group' },
  tools: { label: '🛠️ Tools', icon: '🛠️', btn: '🛠️ Tools' },
  owner: { label: '👑 Owner', icon: '👑', btn: '👑 Owner' },
  plugin: { label: '🧩 Plugin', icon: '🧩', btn: '🧩 Plugin' },
  tambahan: { label: '🧪 Tambahan', icon: '🧪', btn: '🧪 Tambahan' },
};

/** Alias kategori untuk .menu <x>. */
export const CATEGORY_ALIAS = {
  dl: 'download',
  gc: 'group',
  tool: 'tools',
  own: 'owner',
  plg: 'plugin',
};

// Penanda kurasi manual — key = NAMA UTAMA command (alias ikut entri
// primary-nya). baru = 🆕, prem = Ⓟ (enforcement gating menyusul di fase
// siap-publik), limit default true kecuali owner.
const MARKERS = {
  // 🆕 fitur baru (kurasi — sesuaikan kebutuhan)
  ytmp3: { baru: true, prem: true },
  spotifyplay: { baru: true },
  pin: { baru: true },
  hd: { baru: true },
  tourl: { baru: true },
  // Ⓟ kandidat premium (download berat — enforcement menyusul)
  ytplay: { prem: true },
  ytmp4: { prem: true },
  douyin: { prem: true },
};

/** Ekstrak grup case dari file: primary + aliases. */
function casesFromFile(file) {
  const src = fs.readFileSync(file, 'utf8');
  const out = [];
  const re = /((?:case\s+['"`][^'"`]+['"`]\s*:\s*)+)\{/g;
  let match;
  while ((match = re.exec(src)) !== null) {
    const labels = [...match[1].matchAll(/case\s+['"`]([^'"`]+)['"`]/g)].map(
      (m) => m[1],
    );
    if (labels.length) {
      out.push({ cmd: labels[0], aliases: labels.slice(1) });
    }
  }
  return out;
}

/** Registry file-based: kategori → [{cmd, aliases, baru, limit, prem}]. */
export function buildRegistry() {
  const byCategory = {};
  for (const [file, cat] of Object.entries(CATEGORY_FILES)) {
    const full = path.join(COMMANDS_DIR, file);
    if (!fs.existsSync(full)) continue;
    byCategory[cat] ??= [];
    for (const c of casesFromFile(full)) {
      const mk = MARKERS[c.cmd] || {};
      byCategory[cat].push({
        ...c,
        baru: !!mk.baru,
        // Default limit per kategori: command informasi (utama), reward
        // (ekonomi) dan owner gratis; fitur kerja (download/group/tools)
        // memotong limit. MARKERS bisa menimpa per command.
        limit: mk.limit ?? (cat !== 'owner' && cat !== 'utama' && cat !== 'ekonomi'),
        prem: !!mk.prem,
      });
    }
  }
  return byCategory;
}

/** Lookup: nama command → entri registry-nya (dengan alias ter-map). */
let commandIndex = null;
export function commandIndexCache() {
  if (commandIndex) return commandIndex;
  commandIndex = new Map();
  for (const items of Object.values(buildRegistry())) {
    for (const it of items) {
      commandIndex.set(it.cmd.toLowerCase(), it);
      for (const a of it.aliases) commandIndex.set(a.toLowerCase(), it);
    }
  }
  return commandIndex;
}

/**
 * True kalau nama command dikenal (bawaan atau plugin).
 * Cache registry dibuang lewat invalidateCommandIndex() saat case ditambah
 * lewat .addcase — tanpa ini index bisa basi sampai bot restart.
 */
export function invalidateCommandIndex() {
  commandIndex = null;
}

/** Command dikenal registry bawaan? (plugin dicek terpisah — async). */
export function isKnownCommand(name) {
  if (!name) return false;
  return commandIndexCache().has(name.toLowerCase());
}

/** Entri registry untuk nama command (termasuk alias) — atau null. */
export function commandMeta(name) {
  if (!name) return null;
  return commandIndexCache().get(name.toLowerCase()) || null;
}

/** Nama command dari properti .command plugin (array atau regex). */
function namesFromCommand(command) {
  if (Array.isArray(command)) return command.map(String);
  if (command instanceof RegExp) {
    // Heuristik enumerasi: /^(backup|bckup|bc)$/i → [backup, bckup, bc].
    // Matcher sebenarnya tetap regex-nya; ini hanya untuk daftar menu.
    const src = command.source.replace(/^\^/, '').replace(/\$$/, '');
    const inner = /^\((.*)\)$/.test(src) ? src.slice(1, -1) : src;
    return inner.split('|').filter(Boolean);
  }
  return [];
}

/** Command plugin: 1 entri per plugin (primary + aliases). */
export async function pluginCommands() {
  const plugins = await loadPlugins();
  const out = [];
  for (const p of plugins) {
    const names = namesFromCommand(p.command);
    if (!names.length) continue;
    const [cmd, ...aliases] = names;
    const mk = MARKERS[cmd.toLowerCase()] || {};
    out.push({
      cmd,
      aliases,
      baru: !!mk.baru,
      limit: true,
      prem: !!mk.prem || !!p.premium,
    });
  }
  return out;
}