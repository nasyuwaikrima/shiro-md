// Backup manager — snapshot berkala direktori data ke backups/ (TD-11).
//
// JsonStore sudah menjamin atomic write + .bak per file + snapshot pra-
// migrasi; ini lapis tambahan: snapshot seluruh data/*.json ke
// backups/data-<stamp>/ supaya ada titik pemulihan saat data rusak tanpa
// .bak sehat, atau saat kesalahan operasional (file terhapus, diedit salah).
//
// Retensi: keep N snapshot terbaru (env SHIRO_BACKUP_KEEP, default 12).
// Interval: env SHIRO_BACKUP_INTERVAL_MS, default 6 jam. Snapshot gagal
// tidak pernah melempar — backup tidak boleh menjatuhkan bot.

import fs from 'node:fs';
import path from 'node:path';
import { DATA_DIR, ROOT } from '../../paths.js';
import { createLogger } from '../logger/logger.js';

const log = createLogger('backup');

const BACKUP_ROOT = process.env.SHIRO_BACKUP_DIR || path.join(ROOT, 'backups');
const KEEP = Number(process.env.SHIRO_BACKUP_KEEP) || 12;
export const BACKUP_INTERVAL_MS = Number(process.env.SHIRO_BACKUP_INTERVAL_MS) || 6 * 3600_000;

function stamp() {
  return new Date().toISOString().replace(/[:.]/g, '-');
}

/** Snapshot semua *.json di DATA_DIR (skip artefak tulis/recovery). */
export function snapshotDataDir() {
  try {
    const files = fs
      .readdirSync(DATA_DIR)
      .filter(
        (f) =>
          f.endsWith('.json') &&
          !f.includes('.tmp-') &&
          !f.includes('.corrupt-') &&
          !f.endsWith('.bak'),
      );
    if (files.length === 0) return null;

    const dir = path.join(BACKUP_ROOT, `data-${stamp()}`);
    fs.mkdirSync(dir, { recursive: true });
    for (const f of files) {
      fs.copyFileSync(path.join(DATA_DIR, f), path.join(dir, f));
    }

    pruneOldBackups();
    log.info('snapshot data selesai', { dir: path.basename(dir), files: files.length });
    return dir;
  } catch (err) {
    log.error('snapshot data gagal', { error: err });
    return null;
  }
}

/** Buang snapshot tertua lewat batas retensi. */
function pruneOldBackups() {
  try {
    const dirs = fs
      .readdirSync(BACKUP_ROOT, { withFileTypes: true })
      .filter((d) => d.isDirectory() && d.name.startsWith('data-'))
      .map((d) => d.name)
      .sort(); // stamp ISO → urutan leksikografis = kronologis
    for (const name of dirs.slice(0, Math.max(0, dirs.length - KEEP))) {
      fs.rmSync(path.join(BACKUP_ROOT, name), { recursive: true, force: true });
    }
  } catch (err) {
    log.warn('prune backup gagal', { error: err });
  }
}