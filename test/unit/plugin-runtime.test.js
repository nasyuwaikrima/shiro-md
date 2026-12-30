// Test plugin runtime 2.0: validasi, discovery, rollback reload, unload,
// duplikat command, timeout eksekusi, isolasi error, dan health status.
// Registry diuji dengan direktori plugin temp — tidak menyentuh src/plugins.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { PluginRegistry, validatePlugin, PLUGIN_API_VERSION } from '../../src/core/plugin-runtime.js';

function tmpDir() {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'shiro-plugins-'));
}

function writePlugin(dir, file, code) {
  const filePath = path.join(dir, file);
  fs.writeFileSync(filePath, code);
  return filePath;
}

const VALID = `
export default async function handler(m, ctx) { await ctx.reply('ok'); }
handler.command = ['uji'];
`;

function newRegistry(dir) {
  return new PluginRegistry({ dir, scanIntervalMs: 0, execTimeoutMs: 100 });
}

// ---- Validasi ----

test('validatePlugin menolak export bukan function', () => {
  assert.throws(() => validatePlugin({ command: ['x'] }, 'a.js'), /harus function/);
});

test('validatePlugin menolak tanpa .command valid', () => {
  assert.throws(() => validatePlugin(function f() {}, 'a.js'), /\.command/);
  assert.throws(() => validatePlugin(Object.assign(function f() {}, { command: [] }), 'a.js'), /\.command/);
  assert.throws(
    () => validatePlugin(Object.assign(function f() {}, { command: [''] }), 'a.js'),
    /\.command/,
  );
});

test('validatePlugin menerima array string & RegExp', () => {
  const a = Object.assign(function f() {}, { command: ['x', 'y'] });
  const r = Object.assign(function f() {}, { command: /^x$/i });
  assert.equal(validatePlugin(a, 'a.js'), a);
  assert.equal(validatePlugin(r, 'a.js'), r);
});

test('validatePlugin menolak apiVersion tidak cocok; tanpa apiVersion = kompatibel', () => {
  const lama = Object.assign(function f() {}, { command: ['x'] });
  assert.equal(validatePlugin(lama, 'a.js'), lama);
  const baru = Object.assign(function f() {}, { command: ['x'], apiVersion: PLUGIN_API_VERSION });
  assert.equal(validatePlugin(baru, 'a.js'), baru);
  const asing = Object.assign(function f() {}, { command: ['x'], apiVersion: 99 });
  assert.throws(() => validatePlugin(asing, 'a.js'), /apiVersion/);
});

// ---- Discovery & list ----

test('plugin valid masuk registry; invalid tidak', async () => {
  const dir = tmpDir();
  writePlugin(dir, 'valid.js', VALID);
  writePlugin(dir, 'rusak.js', 'export default 42;');
  writePlugin(dir, 'tanpa-command.js', 'export default function f() {}');

  const reg = newRegistry(dir);
  await reg.refresh({ force: true });

  assert.equal(reg.list().length, 1);
  const health = reg.health();
  assert.equal(health.filter((h) => h.state === 'failed').length, 2);
});

test('file _ prefix diabaikan', async () => {
  const dir = tmpDir();
  writePlugin(dir, '_helper.js', VALID);
  const reg = newRegistry(dir);
  await reg.refresh({ force: true });
  assert.equal(reg.list().length, 0);
});

test('command cocok array (case-insensitive) & RegExp', async () => {
  const dir = tmpDir();
  writePlugin(dir, 'a.js', VALID);
  writePlugin(
    dir,
    'b.js',
    "export default async function h() {}\nh.command = /^regex-abc$/i;",
  );
  const reg = newRegistry(dir);
  await reg.refresh({ force: true });
  const [a, b] = reg.list();
  // match via handle dengan ctx minimal
  let replied = false;
  const ctx = { reply: async () => (replied = true) };
  await reg.handle({}, 'UJI', ctx);
  assert.equal(replied, true);
  await reg.handle({}, 'REGEX-ABC', ctx);
  assert.ok(b.command instanceof RegExp);
  assert.equal(a.command[0], 'uji');
});

// ---- Cache: tidak re-import saat file tidak berubah ----

test('refresh berulang tanpa perubahan tidak re-import modul', async () => {
  const dir = tmpDir();
  const counterFile = path.join(dir, 'count.txt');
  fs.writeFileSync(counterFile, '0');
  writePlugin(
    dir,
    'hitung.js',
    `import fs from 'node:fs';
     export default async function h() {}
     h.command = ['hitung'];
     h.apiVersion = ${PLUGIN_API_VERSION};
     const n = Number(fs.readFileSync(${JSON.stringify(counterFile)}, 'utf8'));
     fs.writeFileSync(${JSON.stringify(counterFile)}, String(n + 1));`,
  );
  const reg = newRegistry(dir);
  await reg.refresh({ force: true });
  await reg.refresh({ force: true });
  await reg.refresh({ force: true });
  assert.equal(fs.readFileSync(counterFile, 'utf8'), '1'); // hanya sekali
});

// ---- Rollback reload transaksional ----

test('reload gagal mempertahankan versi aktif; fix lalu reload berhasil', async () => {
  const dir = tmpDir();
  const file = writePlugin(dir, 'p.js', VALID);
  const reg = newRegistry(dir);
  await reg.refresh({ force: true });
  assert.equal(reg.list().length, 1);

  // Sunting jadi syntax error → refresh harus keep versi lama.
  // Tulis dua kali dengan jeda supaya fingerprint (mtime+size) berubah.
  fs.writeFileSync(file, 'export default function ((( {');
  await new Promise((r) => setTimeout(r, 10));
  fs.writeFileSync(file, 'export default function ((( {');
  await reg.refresh({ force: true });

  assert.equal(reg.list().length, 1, 'versi aktif harus bertahan');
  const health = /** @type {any} */ (reg.health().find((h) => h.file === 'p.js'));
  assert.equal(health.state, 'active');
  assert.ok(health.lastError, 'error reload tercatat di health');

  // Perbaiki → versi baru aktif.
  fs.writeFileSync(file, VALID.replace("'ok'", 'ok-v3'));
  await new Promise((r) => setTimeout(r, 10));
  fs.writeFileSync(file, VALID.replace("'ok'", 'ok-v3'));
  await reg.refresh({ force: true });
  assert.equal(reg.list().length, 1);
  assert.equal(
    /** @type {any} */ (reg.health().find((h) => h.file === 'p.js')).lastError,
    null,
  );
});

test('file baru yang rusak tidak masuk registry & dicatat di health', async () => {
  const dir = tmpDir();
  writePlugin(dir, 'buruk.js', 'ini bukan javascript ===');
  const reg = newRegistry(dir);
  await reg.refresh({ force: true });
  assert.equal(reg.list().length, 0);
  const h = /** @type {any} */ (reg.health().find((x) => x.file === 'buruk.js'));
  assert.equal(h.state, 'failed');
});

test('fingerprint sama tidak dicoba ulang (file rusak statis)', async () => {
  const dir = tmpDir();
  const file = writePlugin(dir, 'r.js', 'xxx ===');
  const reg = newRegistry(dir);
  await reg.refresh({ force: true });
  const first = /** @type {any} */ (reg.health().find((h) => h.file === 'r.js'));
  await new Promise((r) => setTimeout(r, 5));
  await reg.refresh({ force: true });
  const second = /** @type {any} */ (reg.health().find((h) => h.file === 'r.js'));
  // count naik hanya jika retry; dengan fingerprint sama tidak boleh retry
  assert.equal(second.failCount, first.failCount);
  assert.ok(file);
});

// ---- Unload & hapus ----

test('plugin yang dihapus di-unload dan hilang dari list', async () => {
  const dir = tmpDir();
  const file = writePlugin(
    dir,
    'u.js',
    `export let unloaded = false;
     export default async function h() {}
     h.command = ['u'];
     h.unload = async () => { unloaded = true; };`,
  );
  const reg = newRegistry(dir);
  await reg.refresh({ force: true });
  fs.unlinkSync(file);
  await reg.refresh({ force: true });
  assert.equal(reg.list().length, 0);
});

test('replace plugin memanggil unload versi lama', async () => {
  const dir = tmpDir();
  const flag = path.join(dir, 'unloaded.flag');
  const file = writePlugin(
    dir,
    'r.js',
    `import fs from 'node:fs';
     export default async function h() {}
     h.command = ['r'];
     h.unload = () => fs.writeFileSync(${JSON.stringify(flag)}, '1');`,
  );
  const reg = newRegistry(dir);
  await reg.refresh({ force: true });

  fs.writeFileSync(file, VALID);
  await new Promise((r) => setTimeout(r, 10));
  fs.writeFileSync(file, VALID);
  await reg.refresh({ force: true });

  assert.equal(fs.existsSync(flag), true, 'unload versi lama harus dipanggil');
});

// ---- Duplikat command ----

test('command duplikat: file pertama menang & ditandai duplicate', async () => {
  const dir = tmpDir();
  writePlugin(dir, 'a-first.js', VALID);
  writePlugin(dir, 'b-second.js', VALID); // command sama: 'uji'
  const reg = newRegistry(dir);
  await reg.refresh({ force: true });

  const health = reg.health();
  const dupes = health.filter((h) => h.state === 'active-duplicate');
  assert.equal(dupes.length, 1);
  assert.equal(dupes[0].file, 'b-second.js');
});

// ---- Eksekusi: isolasi error & timeout ----

function ctxStub() {
  const calls = [];
  return {
    calls,
    isOwn: false,
    isPremium: false,
    isGroup: true,
    isPrivate: false,
    reply: async (t) => calls.push(['reply', t]),
    alert: {
      ownerAccesAlert: async (t) => calls.push(['owner', t]),
      premiumAlert: async (t) => calls.push(['prem', t]),
    },
  };
}

test('error plugin terisolasi — handle tidak melempar, command tetap dikonsumsi', async () => {
  const dir = tmpDir();
  writePlugin(
    dir,
    'boom.js',
    "export default async function h() { throw new Error('boom'); }\nh.command = ['boom'];",
  );
  const reg = newRegistry(dir);
  await reg.refresh({ force: true });
  const ctx = ctxStub();
  const consumed = await reg.handle({}, 'boom', ctx);
  assert.equal(consumed, true);
});

test('plugin macet diputus timeout eksekusi', async () => {
  const dir = tmpDir();
  writePlugin(
    dir,
    'macet.js',
    "export default function h() { return new Promise(() => {}); }\nh.command = ['macet'];",
  );
  const reg = new PluginRegistry({ dir, scanIntervalMs: 0, execTimeoutMs: 50 });
  await reg.refresh({ force: true });
  const mulai = Date.now();
  const consumed = await reg.handle({}, 'macet', ctxStub());
  assert.equal(consumed, true);
  assert.ok(Date.now() - mulai < 2000, 'timeout harus potong eksekusi');
});

test('gate owner/premium/group menolak tanpa menjalankan plugin', async () => {
  const dir = tmpDir();
  writePlugin(
    dir,
    'g.js',
    `export let dijalankan = false;
     export default async function h() { dijalankan = true; }
     h.command = ['own-only'];
     h.owner = true;`,
  );
  const reg = newRegistry(dir);
  await reg.refresh({ force: true });
  const ctx = ctxStub();
  const consumed = await reg.handle({}, 'own-only', ctx);
  assert.equal(consumed, true);
  assert.equal(ctx.calls[0][0], 'owner');
});

test('command tidak dikenal → handle return false', async () => {
  const dir = tmpDir();
  writePlugin(dir, 'x.js', VALID);
  const reg = newRegistry(dir);
  await reg.refresh({ force: true });
  assert.equal(await reg.handle({}, 'bukan-command', ctxStub()), false);
});