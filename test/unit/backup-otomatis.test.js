// Test backup db: snapshot, rotasi, restore — data dir terisolasi per test.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync, existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { importWithTestData } from '../helper.js';

/** @type {any} */
const backup = (await importWithTestData(['src/lib/backup-otomatis.js']))['backup-otomatis'];
const { BACKUP_SIMPAN, INFRA_DIR, infraList, infraRestore } = backup;

/** @type {string} */ const DATA = process.env.SHIRO_DATA_DIR || '';

test('daftarFileDb: hanya json utama, tanpa meta & backup', () => {
  mkdirSync(DATA, { recursive: true });
  writeFileSync(join(DATA, 'users.json'), '{}');
  writeFileSync(join(DATA, 'users.json.meta.json'), '{}');
  const daftar = backup.daftarFileDb();
  assert.ok(daftar.includes('users.json'));
  assert.ok(!daftar.some((f) => f.includes('.meta.')), 'meta tidak ikut');
  assert.ok(!daftar.some((f) => f.startsWith('backup')), 'folder backup tidak ikut');
});

test('backupBuat: snapshot berisi file & meta tercatat', () => {
  writeFileSync(join(DATA, 'groups.json'), JSON.stringify({ g1: { nama: 'Grup' } }));
  const r = backup.backupBuat();
  assert.match(r.stamp, /^\d{4}-\d{2}-\d{2}_\d{2}-\d{2}-\d{2}$/);
  assert.ok(r.jumlah >= 2);
  assert.ok(existsSync(join(DATA, 'backup', r.stamp, 'users.json')));
  assert.match(r.teks, /Backup db dibuat/);
});

test('backupList: terbaru dulu', () => {
  const daftar = backup.backupList();
  assert.ok(daftar.length >= 1);
  assert.ok(daftar[0].nama >= daftar[daftar.length - 1].nama);
});

test('rotasi: maks BACKUP_SIMPAN snapshot', () => {
  // buat dari masa lalu menuju sekarang — nama stamp naik, rotasi menyisakan 7 terbaru
  for (let i = 0; i < BACKUP_SIMPAN + 2; i++) {
    backup.backupBuat({ now: Date.now() - (BACKUP_SIMPAN + 2 - i) * 3600_000 });
  }
  assert.ok(backup.backupList().length <= BACKUP_SIMPAN);
});

test('backupRestore: menimpa file dari snapshot', () => {
  writeFileSync(join(DATA, 'uji.json'), JSON.stringify({ versi: 1 }));
  const r = backup.backupBuat();
  writeFileSync(join(DATA, 'uji.json'), JSON.stringify({ versi: 2 }));
  const hasil = backup.backupRestore(r.stamp);
  assert.equal(hasil.jumlah >= 1, true);
  assert.match(hasil.teks, /Restore selesai/);
  const kembali = JSON.parse(readFileSync(join(DATA, 'uji.json'), 'utf8'));
  assert.equal(kembali.versi, 1);
});

test('backupRestore: format & snapshot salah → error', () => {
  assert.throws(() => backup.backupRestore('salah-format'), /Format snapshot/);
  assert.throws(() => backup.backupRestore('2099-01-01_00-00-00'), /tidak ada/);
});

test('infraList & infraRestore: jembatan snapshot infrastruktur', () => {
  const infraDir = join(INFRA_DIR, 'data-2027-01-02T00-00-00-000Z');
  mkdirSync(infraDir, { recursive: true });
  writeFileSync(join(infraDir, 'users.json'), JSON.stringify({ u: 1 }));
  const daftar = infraList();
  assert.ok(daftar.some((b) => b.nama === 'data-2027-01-02T00-00-00-000Z'));

  const r = infraRestore('data-2027-01-02T00-00-00-000Z');
  assert.equal(r.jumlah, 1);
  assert.match(r.teks, /Restore infra selesai/);
  assert.throws(() => infraRestore('data-tidak-ada'), /tidak ada/);
  assert.throws(() => infraRestore('salah'), /diawali "data-"/);
});
