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
  'coin.js': 'ekonomi',
  'subscription.js': 'ekonomi',
  'billing.js': 'owner',
  'download.js': 'download',
  'group.js': 'group',
  'tools.js': 'tools',
  'utility.js': 'tools',
  'owner.js': 'owner',
  'organization.js': 'owner',
  'diagnostics.js': 'owner',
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
  join: { baru: true },
  org: { baru: true },
  senyap: { baru: true, limit: false },
  // Ⓟ kandidat premium (download berat — enforcement menyusul)
  ytplay: { prem: true },
  ytmp4: { prem: true },
  douyin: { prem: true },
};

/** Ekstrak grup case dari file: primary + aliases. */
function casesFromFile(file) {
  const src = fs.readFileSync(file, 'utf8');
  const out = [];
  // Anchor di awal baris supaya teks contoh di dalam string (mis. pesan
  // "case 'x': { ... }") tidak ikut terbaca sebagai command.
  const re = /^[ \t]*((?:case\s+['"`][^'"`]+['"`]\s*:\s*)+)\{/gm;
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
/** @type {Map<string, any>|null} */
let commandIndex = null;
export function commandIndexCache() {
  if (commandIndex) return commandIndex;
  const idx = new Map();
  for (const items of Object.values(buildRegistry())) {
    for (const it of items) {
      idx.set(it.cmd.toLowerCase(), it);
      for (const a of it.aliases) idx.set(a.toLowerCase(), it);
    }
  }
  commandIndex = idx;
  return idx;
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

function levenshtein(a, b) {
  const m = a.length;
  const n = b.length;
  if (!m) return n;
  if (!n) return m;
  let prev = Array.from({ length: n + 1 }, (_, i) => i);
  for (let i = 1; i <= m; i++) {
    const cur = [i];
    for (let j = 1; j <= n; j++) {
      cur[j] = Math.min(
        prev[j] + 1,
        cur[j - 1] + 1,
        prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1),
      );
    }
    prev = cur;
  }
  return prev[n];
}

/**
 * Command mirip untuk balasan "command tidak ditemukan" — kandidat = nama
 * kanonik command bawaan + plugin (alias ikut dihitung sebagai kunci).
 * Maks `limit`, urut jarak edit terdekat; kosong kalau tidak ada yang dekat.
 */
export async function similarCommands(name, limit = 3) {
  const q = String(name || '').toLowerCase().trim();
  if (!q) return [];

  const entries = [];
  for (const items of Object.values(buildRegistry())) {
    for (const it of items) {
      entries.push({ cmd: it.cmd, keys: [it.cmd, ...it.aliases] });
    }
  }
  for (const it of await pluginCommands()) {
    entries.push({ cmd: it.cmd, keys: [it.cmd, ...it.aliases] });
  }

  const seen = new Set();
  const scored = [];
  for (const e of entries) {
    const canonical = e.cmd.toLowerCase();
    if (seen.has(canonical)) continue;
    seen.add(canonical);
    let best = { key: e.cmd, dist: Infinity };
    for (const key of e.keys) {
      const k = String(key).toLowerCase();
      if (!k || !k.trim()) continue;
      const prefix =
        (q.length >= 3 && k.startsWith(q)) ||
        (k.length >= 3 && q.startsWith(k));
      const d = prefix
        ? Math.max(0, Math.abs(k.length - q.length) - 1)
        : levenshtein(q, k);
      if (d < best.dist || (d === best.dist && key.length > best.key.length)) {
        best = { key: String(key), dist: d };
      }
    }
    scored.push(best);
  }

  const maxDist = Math.max(1, Math.min(3, Math.round(q.length / 3)));
  return [
    ...new Set(
      scored
        .filter((s) => s.dist <= maxDist)
        .sort(
          (a, b) =>
            a.dist - b.dist ||
            b.key.length - a.key.length ||
            a.key.localeCompare(b.key),
        )
        .slice(0, limit)
        .map((s) => s.key),
    ),
  ];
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