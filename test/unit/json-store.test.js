// Test JsonStore: round-trip, atomic write + .bak, corrupt recovery,
// schema migration + snapshot, data lebih baru tidak disentuh, validasi.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { JsonStore } from '../../src/infrastructure/storage/json-store.js';

function tmpFile(name = 'data.json') {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'shiro-store-'));
  return { dir, file: path.join(dir, name) };
}

test('round-trip: load kosong → write → load ulang', () => {
  const { file } = tmpFile();
  const a = new JsonStore({ file });
  assert.deepEqual(a.load(), {});
  a.write({ x: 1 });
  const b = new JsonStore({ file });
  assert.deepEqual(b.load(), { x: 1 });
});

test('write atomic meninggalkan .bak yang sehat', () => {
  const { file } = tmpFile();
  const s = new JsonStore({ file });
  s.load();
  s.write({ v: 1 });
  s.write({ v: 2 });
  assert.deepEqual(JSON.parse(fs.readFileSync(`${file}.bak`, 'utf8')), { v: 1 });
  assert.deepEqual(JSON.parse(fs.readFileSync(file, 'utf8')), { v: 2 });
  // tidak ada file tmp tertinggal
  const tmp = fs.readdirSync(path.dirname(file)).filter((f) => f.includes('.tmp-'));
  assert.deepEqual(tmp, []);
});

test('file korup dipindah ke .corrupt-* dan dipulihkan dari .bak', () => {
  const { file } = tmpFile();
  const s = new JsonStore({ file });
  s.load();
  s.write({ v: 1 });
  s.write({ v: 2 });
  fs.writeFileSync(file, '{rusak total');

  const s2 = new JsonStore({ file });
  const data = s2.load();
  assert.deepEqual(data, { v: 1 }); // isi .bak

  const dir = path.dirname(file);
  const corrupt = fs.readdirSync(dir).filter((f) => f.includes('.corrupt-'));
  assert.equal(corrupt.length, 1, 'file korup harus diarsip untuk forensik');
  assert.equal(fs.existsSync(file), false); // file rusak sudah dipindah
});

test('korup tanpa .bak → data kosong, tidak melempar', () => {
  const { file } = tmpFile();
  fs.writeFileSync(file, 'bukan json');
  const s = new JsonStore({ file });
  assert.deepEqual(s.load(), {});
});

test('shape tak valid (array) ditolak saat load → recovery', () => {
  const { file } = tmpFile();
  fs.writeFileSync(file, '[1,2,3]');
  const s = new JsonStore({ file });
  assert.deepEqual(s.load(), {});
});

test('write menolak shape tak valid', () => {
  const { file } = tmpFile();
  const s = new JsonStore({ file });
  s.load();
  assert.throws(() => s.write([1, 2]), /key-value/);
});

test('migrasi legacy v1 → v2: data ditransformasi, meta ditulis, snapshot tersimpan', () => {
  const { dir, file } = tmpFile();
  const backupDir = path.join(dir, 'backups');
  // Data legacy: tanpa meta sidecar, versi dianggap 1.
  fs.writeFileSync(file, JSON.stringify({ a: { old: true } }));

  const s = new JsonStore({
    file,
    schemaVersion: 2,
    backupDir,
    migrations: [
      {
        version: 2,
        up: (data) => {
          for (const v of Object.values(data)) v.new = true;
          return data;
        },
      },
    ],
  });
  const data = s.load();
  assert.equal(data.a.new, true);
  assert.equal(data.a.old, true);

  const meta = JSON.parse(fs.readFileSync(`${file}.meta.json`, 'utf8'));
  assert.equal(meta.version, 2);

  const snapDir = path.join(backupDir, 'migrations');
  const snaps = fs.readdirSync(snapDir);
  assert.equal(snaps.length, 1);
  assert.deepEqual(JSON.parse(fs.readFileSync(path.join(snapDir, snaps[0]), 'utf8')), {
    a: { old: true },
  });
});

test('migrasi tidak dijalankan dua kali (meta sudah versi terbaru)', () => {
  const { dir, file } = tmpFile();
  const backupDir = path.join(dir, 'backups');
  fs.writeFileSync(file, JSON.stringify({ x: 1 }));
  let runs = 0;
  const opts = {
    file,
    schemaVersion: 2,
    backupDir,
    migrations: [
      { version: 2, up: (d) => ((runs++), { ...d, migrated: true }) },
    ],
  };
  const first = new JsonStore(opts).load();
  assert.equal(runs, 1);
  assert.deepEqual(first, { x: 1, migrated: true });

  const second = new JsonStore(opts).load(); // meta v2 → tidak migrasi lagi
  assert.equal(runs, 1);
  assert.deepEqual(second, { x: 1, migrated: true });
});

test('data lebih baru dari aplikasi tidak dimigrasikan (hanya dicatat)', () => {
  const { file } = tmpFile();
  fs.writeFileSync(file, JSON.stringify({ v: 'baru' }));
  fs.writeFileSync(`${file}.meta.json`, JSON.stringify({ version: 99 }));
  let migrated = false;
  const s = new JsonStore({
    file,
    schemaVersion: 2,
    migrations: [{ version: 2, up: () => ((migrated = true), { v: 'lagu' }) }],
  });
  assert.deepEqual(s.load(), { v: 'baru' });
  assert.equal(migrated, false);
});

test('validate kustom: array valid untuk format roster', () => {
  const { file } = tmpFile();
  const s = new JsonStore({
    file,
    validate: (v) => {
      if (!Array.isArray(v)) throw new Error('harus array');
    },
  });
  s.load();
  s.write(['6281', '6282']);
  assert.deepEqual(JSON.parse(fs.readFileSync(file, 'utf8')), ['6281', '6282']);
});

test('constructor menolak tanpa file', () => {
  assert.throws(() => new JsonStore(/** @type {any} */ ({})), /wajib/);
});