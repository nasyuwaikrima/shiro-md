// JsonStore — satu kontrak penyimpanan JSON untuk semua data aplikasi
// (Phase 04). Menggantikan pola copy-paste baca/mutasi/atomic-write yang
// dulu hidup terpisah di users.js, bans.js, groups.js, idempotency.js.
//
// Jaminan:
// - Atomic write: tmp + rename (POSIX) — crash di tengah tulis tidak
//   meninggalkan file setengah jadi.
// - Corruption detection + recovery: parse/gagal validasi saat load → file
//   korup dipindah ke <file>.corrupt-<ts> (forensik), recovery dari
//   <file>.bak (versi tulis SEBELUMNYU yang sehat), fallback data kosong
//   dengan log keras. .bak disegarkan tiap write (isi = versi sebelumnya).
// - Schema versioning + migration: versi tersimpan di sidecar
//   <file>.meta.json (format data LAMA tidak diubah — kompatibel). Data
//   lebih baru dari aplikasi tidak disentuh (hanya log). Snapshot sebelum
//   migrasi disimpan ke backups/migrations/.
//
// Semua operasi sinkron: fs di modul ini selalu *_sync dan bot penulis
// tunggal satu proses — tidak ada interleaving yang perlu diserialkan,
// dan persistensi selesai sebelum fungsi pemanggil kembali (semantik
// sama dengan save() lama, plus recovery & backup).
//
// Batasan yang disadari (R-12): multi-proses menulis file yang sama tetap
// last-writer-wins. Single-instance by design.

import fs from 'node:fs';
import path from 'node:path';
import { ROOT } from '../../paths.js';
import { createLogger } from '../logger/logger.js';
import { StorageError } from '../../errors/index.js';

const log = createLogger('json-store');

const DEFAULT_BACKUP_DIR = path.join(ROOT, 'backups');

/** Shape default semua db aplikasi: objek key-value, bukan array. */
export function validateKeyValue(data) {
  if (data === null || typeof data !== 'object' || Array.isArray(data)) {
    throw new StorageError('shape data bukan objek key-value');
  }
}

export class JsonStore {
  #file;
  #validate;
  #schemaVersion;
  #migrations;
  #backupDir;
  #metaFile;
  #bakFile;
  #current;

  /**
   * @param {object} options
   * @param {string} options.file            path file data
   * @param {number} [options.schemaVersion] versi schema aplikasi (default 1)
   * @param {Array<{version:number, up:Function}>} [options.migrations]
   *        migrasi dengan `version` tujuan; up(data) → data baru
   * @param {Function} [options.validate]    (data) → throw StorageError bila tidak valid
   * @param {string} [options.backupDir]     direktori snapshot migrasi (default ROOT/backups)
   */
  constructor(options) {
    if (!options?.file) throw new StorageError('JsonStore: options.file wajib');
    this.#file = options.file;
    this.#schemaVersion = options.schemaVersion ?? 1;
    this.#migrations = options.migrations ?? [];
    this.#validate = options.validate ?? validateKeyValue;
    this.#backupDir = options.backupDir ?? DEFAULT_BACKUP_DIR;
    this.#metaFile = `${this.#file}.meta.json`;
    this.#bakFile = `${this.#file}.bak`;
    this.#current = {};
  }

  get file() {
    return this.#file;
  }

  /**
   * Baca + pulihkan + migrasikan. Dipanggil sekali saat modul init.
   * Return data (referensi in-memory — pemanggil memegang objek yang sama
   * selama proses hidup).
   */
  load() {
    fs.mkdirSync(path.dirname(this.#file), { recursive: true });
    this.#current = this.#migrateIfNeeded(this.#readAndRepair());
    return this.#current;
  }

  #readAndRepair() {
    let raw;
    try {
      raw = fs.readFileSync(this.#file, 'utf8');
    } catch (err) {
      if (err.code === 'ENOENT') return {}; // belum pernah ada — normal
      throw new StorageError(`Gagal baca ${this.#file}`, {
        cause: err,
        context: { file: this.#file },
      });
    }

    try {
      const parsed = JSON.parse(raw);
      this.#validate(parsed);
      return parsed;
    } catch (err) {
      return this.#recoverCorrupt(err);
    }
  }

  /**
   * File ada tapi rusak/tak valid: simpan untuk forensik, coba .bak,
   * fallback kosong. Tidak pernah melempar — load harus selalu menghasilkan
   * data pakai; kehilangan data dicatat keras di log.
   */
  #recoverCorrupt(cause) {
    const stamp = new Date().toISOString().replace(/[:.]/g, '-');
    const corruptPath = `${this.#file}.corrupt-${stamp}`;
    try {
      fs.renameSync(this.#file, corruptPath);
    } catch {
      // file mungkin sudah hilang di antara read & rename — biarkan
    }

    log.error('data korup terdeteksi — mencoba recovery dari .bak', {
      error: cause,
      file: this.#file,
      corruptSavedAs: corruptPath,
    });

    try {
      const bak = JSON.parse(fs.readFileSync(this.#bakFile, 'utf8'));
      this.#validate(bak);
      log.warn('recovery dari .bak berhasil — mutasi sejak backup terakhir hilang', {
        file: this.#file,
      });
      return bak;
    } catch {
      log.error('TIDAK ADA backup yang bisa dipulihkan — data mulai kosong', {
        file: this.#file,
        corruptSavedAs: corruptPath,
      });
      return {};
    }
  }

  #readMeta() {
    try {
      const meta = JSON.parse(fs.readFileSync(this.#metaFile, 'utf8'));
      return typeof meta?.version === 'number' ? meta.version : null;
    } catch {
      return null;
    }
  }

  #writeMeta(version) {
    const tmp = `${this.#metaFile}.tmp-${process.pid}`;
    fs.writeFileSync(tmp, JSON.stringify({ version, updatedAt: Date.now() }, null, 2));
    fs.renameSync(tmp, this.#metaFile);
  }

  /**
   * Versi tanpa meta = format legacy (versi 1 — format sejak awal proyek).
   * Migrasi dijalankan berurutan ke arah versi lebih tinggi; snapshot file
   * asli disimpan dulu. Data LEBIH baru dari aplikasi tidak dimigrasikan
   * (downgrade bukan urusan runtime) — hanya dicatat.
   */
  #migrateIfNeeded(data) {
    const isEmpty = data === null || Object.keys(data).length === 0;
    const fromVersion = this.#readMeta() ?? (isEmpty ? this.#schemaVersion : 1);

    if (fromVersion > this.#schemaVersion) {
      log.error('data lebih baru dari versi aplikasi — tidak dimigrasikan, apa adanya', {
        file: this.#file,
        dataVersion: fromVersion,
        appVersion: this.#schemaVersion,
      });
      return data;
    }
    if (fromVersion === this.#schemaVersion) {
      // Data legacy pertama kali ketemu versi ber-meta: cap meta tanpa ubah data.
      if (this.#readMeta() === null && !isEmpty) this.#writeMeta(fromVersion);
      return data;
    }

    const applicable = this.#migrations
      .filter((m) => m.version > fromVersion && m.version <= this.#schemaVersion)
      .sort((a, b) => a.version - b.version);

    this.#snapshotForMigration();

    let out = data;
    for (const m of applicable) {
      try {
        const next = m.up(out);
        out = next === undefined ? out : next;
      } catch (err) {
        throw new StorageError(`migrasi v${m.version} '${path.basename(this.#file)}' gagal`, {
          cause: err,
          context: { file: this.#file, version: m.version },
        });
      }
    }

    this.#validate(out);
    this.#writeAtomic(out);
    this.#writeMeta(this.#schemaVersion);
    log.info('migrasi data selesai', {
      file: path.basename(this.#file),
      from: fromVersion,
      to: this.#schemaVersion,
      steps: applicable.length,
    });
    return out;
  }

  #snapshotForMigration() {
    try {
      if (!fs.existsSync(this.#file)) return;
      const dir = path.join(this.#backupDir, 'migrations');
      fs.mkdirSync(dir, { recursive: true });
      const stamp = new Date().toISOString().replace(/[:.]/g, '-');
      fs.copyFileSync(this.#file, path.join(dir, `${stamp}-${path.basename(this.#file)}`));
    } catch (err) {
      // Snapshot gagal bukan alasan membatalkan migrasi — data asli tetap
      // ada di file sampai write atomik; catat dan lanjut.
      log.warn('snapshot pra-migrasi gagal', { error: err, file: this.#file });
    }
  }

  /** Tulis atomic + segarkan .bak. */
  write(data) {
    this.#validate(data);
    this.#writeAtomic(data);
    this.#current = data;
    return this.#current;
  }

  #writeAtomic(data) {
    fs.mkdirSync(path.dirname(this.#file), { recursive: true });
    // Versi sehat SEBELUMNYU disimpan ke .bak sebelum ditimpa — kalau file
    // aktif korup, recovery punya versi berisi (bukan duplikat file aktif).
    try {
      if (fs.existsSync(this.#file)) fs.copyFileSync(this.#file, this.#bakFile);
    } catch (err) {
      log.warn('gagal menyegarkan .bak', { error: err, file: this.#file });
    }
    const tmp = `${this.#file}.tmp-${process.pid}`;
    fs.writeFileSync(tmp, JSON.stringify(data, null, 2));
    fs.renameSync(tmp, this.#file);
  }
}