// Helper test: direktori data terpisah per file test (SHIRO_DATA_DIR
// dibaca paths.js saat import), lalu import modul yang mau dites.
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname, basename } from 'node:path';
import { pathToFileURL } from 'node:url';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');

/** Direktori data unik untuk satu file test — data asli tidak disentuh. */
export function testDataDir() {
  return mkdtempSync(join(tmpdir(), 'shiro-test-'));
}

/**
 * Import modul dengan SHIRO_DATA_DIR yang sudah diset.
 * Nama modul relatif ke root proyek: importWithTestData(['src/lib/users.js']).
 */
export async function importWithTestData(modules) {
  process.env.SHIRO_DATA_DIR = testDataDir();
  const out = {};
  for (const name of modules) {
    // Key hasil = nama file tanpa path & ekstensi: 'src/lib/users.js' → users
    const key = basename(name).replace(/\.js$/, '');
    out[key] = await import(pathToFileURL(join(ROOT, name)).href);
  }
  return out;
}
