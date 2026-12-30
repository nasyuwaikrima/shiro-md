// Test logger terpusat: penulisan file JSONL, serialisasi error, ketahanan.
// node --test menjalankan tiap file di proses terpisah — env log di-set
// sebelum import supaya konfigurasi logger terbaca saat modul dimuat.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const logDir = fs.mkdtempSync(path.join(os.tmpdir(), 'shiro-log-'));
process.env.SHIRO_LOG_DIR = logDir;
process.env.LOG_LEVEL = 'debug';

const { createLogger } = await import(
  pathToFileURL(
    path.join(import.meta.dirname, '..', '..', 'src', 'infrastructure', 'logger', 'logger.js'),
  ).href
);

const logFile = path.join(logDir, 'shiro.log');

function readEntries() {
  return fs
    .readFileSync(logFile, 'utf8')
    .trim()
    .split('\n')
    .map((line) => JSON.parse(line));
}

test('logger menulis JSONL dengan ts, level, ctx, msg', () => {
  createLogger('unit').info('pesan uji', { angka: 1 });

  const entry = readEntries().at(-1);
  assert.equal(entry.level, 'info');
  assert.equal(entry.ctx, 'unit');
  assert.equal(entry.msg, 'pesan uji');
  assert.equal(entry.data.angka, 1);
  assert.match(entry.ts, /^\d{4}-\d{2}-\d{2}T/);
});

test('logger menserialisasi Error beserta stack & cause', () => {
  const cause = new Error('akar');
  createLogger('unit').error('gagal uji', { error: new Error('kulit', { cause }) });

  const entry = readEntries().at(-1);
  assert.equal(entry.level, 'error');
  assert.equal(entry.data.error.message, 'kulit');
  assert.match(entry.data.error.stack, /Error/);
  assert.equal(entry.data.error.cause.message, 'akar');
});

test('child logger membawa konteks berjenjang', () => {
  createLogger('main').child('socket').warn(' anak ');
  assert.equal(readEntries().at(-1).ctx, 'main:socket');
});

test('data sirkular tidak membuat logger melempar', () => {
  const a = {};
  a.self = a;
  assert.doesNotThrow(() => createLogger('unit').info('sirkular', { a }));
});

test('LOG_LEVEL=silent membungkam semua level (subprocess, TD-18)', async () => {
  // Level dibaca saat import modul — diuji di proses terpisah dengan env silent.
  const { execFile } = await import('node:child_process');
  const { promisify } = await import('node:util');
  const run = promisify(execFile);
  const silentDir = fs.mkdtempSync(path.join(os.tmpdir(), 'shiro-log-silent-'));
  const loggerUrl = pathToFileURL(
    path.join(import.meta.dirname, '..', '..', 'src', 'infrastructure', 'logger', 'logger.js'),
  ).href;
  const { stderr } = await run(
    process.execPath,
    [
      '--input-type=module',
      '-e',
      `import { createLogger } from ${JSON.stringify(loggerUrl)};
       const log = createLogger('silent');
       log.error('harus senyap');
       log.info('harus senyap');
       console.error('MARKER_OK');`,
    ],
    { env: { ...process.env, LOG_LEVEL: 'silent', SHIRO_LOG_DIR: silentDir } },
  );
  assert.match(stderr, /MARKER_OK/);
  assert.ok(!fs.existsSync(path.join(silentDir, 'shiro.log')), 'file log tidak boleh terbentuk saat silent');
});