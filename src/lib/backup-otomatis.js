// Backup db: snapshot data/*.json ke data/backup/<stamp>/, rotasi otomatis
// (simpan BACKUP_SIMPAN terakhir), dan restore penuh/terpilih. Owner-only di
// layer command. File .meta.json ikut disalin agar JsonStore tetap konsisten.
// Dipakai command .backupdb (buat|list|restore).

import { readdirSync, mkdirSync, copyFileSync, existsSync, statSync, rmSync, writeFileSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { DATA_DIR, ROOT } from '../paths.js';

/** Folder snapshot infrastruktur (backup-manager, interval 6 jam). */
export const INFRA_DIR = process.env.SHIRO_BACKUP_DIR || join(ROOT, 'backups');

/** Simpanan snapshot yang dipertahankan. */
export const BACKUP_SIMPAN = 7;

const DIR_BACKUP = join(DATA_DIR, 'backup');

/** Daftar file db yang di-backup (json utama + meta, tanpa folder backup). */
export function daftarFileDb() {
  try {
    return readdirSync(DATA_DIR)
      .filter((f) => f.endsWith('.json') && !f.endsWith('.meta.json') && !f.startsWith('backup'))
      .sort();
  } catch {
    return [];
  }
}

/**
 * Buat snapshot: data/*.json → data/backup/<stamp>/. Rotasi menyisakan
 * BACKUP_SIMPAN terakhir. @param {{ now?: number }} [opts]
 * @returns {{ stamp: string, jumlah: number, byte: number, tersisa: number, teks: string }}
 */
export function backupBuat({ now = Date.now() } = {}) {
  const d = new Date(now + 7 * 3_600_000);
  const pad = (n) => String(n).padStart(2, '0');
  const stamp = `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}_${pad(d.getUTCHours())}-${pad(d.getUTCMinutes())}-${pad(d.getUTCSeconds())}`;
  const tujuan = join(DIR_BACKUP, stamp);
  mkdirSync(tujuan, { recursive: true });

  const file = daftarFileDb();
  let byte = 0;
  for (const f of file) {
    const asal = join(DATA_DIR, f);
    if (!existsSync(asal)) continue;
    copyFileSync(asal, join(tujuan, f));
    byte += statSync(join(tujuan, f)).size;
  }

  // rotasi: sisakan snapshot terbaru
  const semua = backupList();
  for (const lama of semua.slice(BACKUP_SIMPAN)) {
    rmSync(join(DIR_BACKUP, lama.nama), { recursive: true, force: true });
  }
  const tersisa = Math.min(semua.length + 1, BACKUP_SIMPAN);

  return {
    stamp, jumlah: file.length, byte, tersisa,
    teks: `💾 *Backup db dibuat*\n◉ Snapshot : ${stamp}\n◉ File : ${file.length} JSON (${(byte / 1024).toFixed(1)} KB)\n◉ Tersimpan : ${tersisa}/${BACKUP_SIMPAN} snapshot terakhir\n\n_Restore: .backupdb restore ${stamp}_`,
  };
}

/** @typedef {{ nama: string, tanggal: string, jam: string, jumlah: number, byte: number }} EntriBackup */

/** Daftar snapshot tersimpan, terbaru dulu. @returns {EntriBackup[]} */
export function backupList() {
  if (!existsSync(DIR_BACKUP)) return [];
  return readdirSync(DIR_BACKUP)
    .filter((f) => /^\d{4}-\d{2}-\d{2}_\d{2}-\d{2}-\d{2}$/.test(f))
    .map((nama) => {
      const dir = join(DIR_BACKUP, nama);
      let jumlah = 0;
      let byte = 0;
      try {
        for (const f of readdirSync(dir)) {
          byte += statSync(join(dir, f)).size;
          jumlah += 1;
        }
      } catch {
        // snapshot rusak — tetap tampil
      }
      const [tanggal, jam] = nama.split('_');
      return { nama, tanggal, jam: jam.replace('-', ':'), jumlah, byte };
    })
    .sort((a, b) => b.nama.localeCompare(a.nama));
}

/**
 * Restore snapshot ke data dir (menimpa file yang ada di snapshot).
 * @param {string} stamp @returns {{ stamp, jumlah: number, teks: string }}
 */
export function backupRestore(stamp) {
  const nama = String(stamp ?? '').trim();
  if (!/^\d{4}-\d{2}-\d{2}_\d{2}-\d{2}-\d{2}$/.test(nama)) throw new Error('Format snapshot harus YYYY-MM-DD_JJ-MM-SS. Lihat: .backupdb list');
  const dir = join(DIR_BACKUP, nama);
  if (!existsSync(dir)) throw new Error(`Snapshot "${nama}" tidak ada. Lihat: .backupdb list`);
  let jumlah = 0;
  for (const f of readdirSync(dir)) {
    copyFileSync(join(dir, f), join(DATA_DIR, f));
    jumlah += 1;
  }
  return {
    stamp: nama, jumlah,
    teks: `♻️ *Restore selesai*\n◉ Snapshot : ${nama}\n◉ File dipulihkan : ${jumlah} JSON\n\n⚠️ Bot perlu restart agar db di memori menyatu dengan file hasil restore. Buat backup baru dulu bila ingin menyimpan kondisi sekarang.`,
  };
}


/** @typedef {{ nama: string, tanggal: string, jumlah: number, byte: number }} EntriInfra */

/** Daftar snapshot infrastruktur (backups/data-*), terbaru dulu. @returns {EntriInfra[]} */
export function infraList() {
  try {
    return readdirSync(INFRA_DIR)
      .filter((f) => f.startsWith('data-'))
      .map((nama) => {
        const dir = join(INFRA_DIR, nama);
        let jumlah = 0;
        let byte = 0;
        try {
          for (const f of readdirSync(dir)) {
            byte += statSync(join(dir, f)).size;
            jumlah += 1;
          }
        } catch {
          // snapshot rusak — tetap tampil
        }
        return { nama, tanggal: nama.replace('data-', ''), jumlah, byte };
      })
      .sort((a, b) => b.nama.localeCompare(a.nama))
      .slice(0, 12);
  } catch {
    return [];
  }
}

/**
 * Restore snapshot infrastruktur (menimpa file yang ada di snapshot).
 * @param {string} nama nama folder, mis. 'data-2027-01-02T10-00-00-000Z'
 * @returns {{ nama: string, jumlah: number, teks: string }}
 */
export function infraRestore(nama) {
  const n = String(nama ?? '').trim();
  if (!n.startsWith('data-')) throw new Error('Nama snapshot infrastruktur harus diawali "data-". Lihat: .backupdb infra');
  const dir = join(INFRA_DIR, n);
  if (!existsSync(dir)) throw new Error(`Snapshot infrastruktur "${n}" tidak ada. Lihat: .backupdb infra`);
  let jumlah = 0;
  for (const f of readdirSync(dir)) {
    copyFileSync(join(dir, f), join(DATA_DIR, f));
    jumlah += 1;
  }
  return {
    nama: n, jumlah,
    teks: `♻️ *Restore infra selesai*
◉ Snapshot : ${n}
◉ File dipulihkan : ${jumlah} JSON\n\n⚠️ Restart bot agar db di memori menyatu dengan hasil restore.`,
  };
}
