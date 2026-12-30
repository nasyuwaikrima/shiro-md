// Test backup manager: snapshot data dir, skip artefak, retensi prune.
// Env (SHIRO_DATA_DIR/SHIRO_BACKUP_DIR/SHIRO_BACKUP_KEEP) dibaca modul saat
// import — diset sebelum import dinamis.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'shiro-bak-data-'));
const backupDir = fs.mkdtempSync(path.join(os.tmpdir(), 'shiro-bak-root-'));
process.env.SHIRO_DATA_DIR = dataDir;
process.env.SHIRO_BACKUP_DIR = backupDir;
process.env.SHIRO_BACKUP_KEEP = '2';

const { snapshotDataDir } = await import('../../src/infrastructure/storage/backup-manager.js');

function writeData(name, obj) {
  fs.writeFileSync(path.join(dataDir, name), JSON.stringify(obj));
}

test('snapshot menyalin *.json dan skip artefak tulis/recovery', () => {
  writeData('users.json', { a: 1 });
  writeData('bans.json', {});
  fs.writeFileSync(path.join(dataDir, 'users.json.tmp-999'), 'setengah');
  fs.writeFileSync(path.join(dataDir, 'users.json.corrupt-2020'), 'rusak');
  fs.writeFileSync(path.join(dataDir, 'users.json.bak'), '{}');
  fs.writeFileSync(path.join(dataDir, 'catatan.txt'), 'bukan json');

  const dir = snapshotDataDir();
  assert.ok(dir);
  const names = fs.readdirSync(dir).sort();
  assert.deepEqual(names, ['bans.json', 'users.json']);
  assert.deepEqual(JSON.parse(fs.readFileSync(path.join(dir, 'users.json'), 'utf8')), { a: 1 });
});

test('retensi: snapshot tertua dibuang, keep terbaru tersisa', () => {
  // Snapshot asli + 3 snapshot pura-pura yang lebih lama (stamp ISO).
  snapshotDataDir();
  for (const stamp of ['2000-01-01', '2000-01-02', '2000-01-03']) {
    const d = path.join(backupDir, `data-${stamp}T00-00-00-000Z`);
    fs.mkdirSync(d, { recursive: true });
    fs.writeFileSync(path.join(d, 'x.json'), '{}');
  }
  snapshotDataDir(); // snapshot baru → prune harus sisa 2 terbaru

  const dirs = fs
    .readdirSync(backupDir)
    .filter((n) => n.startsWith('data-'))
    .sort();
  assert.equal(dirs.length, 2, `retensi jebol: ${dirs.join(', ')}`);
  assert.ok(!dirs.some((d) => d.includes('2000-01')));
});

