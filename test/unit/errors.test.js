// Test error taxonomy: field ShiroError, kategori subclass, classifyError,
// describeError — kontrak klasifikasi yang dipakai logger/metrics/guard.
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ShiroError,
  ConnectionError,
  StorageError,
  PluginError,
  ValidationError,
  HandlerError,
  classifyError,
  describeError,
} from '../../src/errors/index.js';

test('ShiroError membawa category, code, context, at', () => {
  const err = new ShiroError('boom', { code: 'ERR_TEST', context: { a: 1 } });
  assert.equal(err.category, 'runtime');
  assert.equal(err.code, 'ERR_TEST');
  assert.deepEqual(err.context, { a: 1 });
  assert.ok(err.at > 0);
  assert.ok(err instanceof Error);
});

test('cause dirantai, bukan dibuang', () => {
  const cause = new Error('asal');
  const err = new ShiroError('akibat', { cause });
  assert.equal(err.cause, cause);
});

test('subclass memakai kategori & code bawaannya', () => {
  assert.equal(new ConnectionError('x').category, 'connection');
  assert.equal(new StorageError('x').category, 'storage');
  assert.equal(new PluginError('x').category, 'plugin');
  assert.equal(new ValidationError('x').category, 'validation');
  assert.equal(new HandlerError('x').category, 'handler');
  assert.equal(new StorageError('x').code, 'ERR_STORAGE');
});

test('classifyError: ShiroError pakai kategorinya sendiri', () => {
  assert.equal(classifyError(new StorageError('x')), 'storage');
});

test('classifyError: error fs → storage', () => {
  const err = /** @type {any} */ (new Error('no file'));
  err.code = 'ENOENT';
  assert.equal(classifyError(err), 'storage');
});

test('classifyError: statusCode Baileys → connection', () => {
  const err = /** @type {any} */ (new Error('disconnect'));
  err.output = { statusCode: 401 };
  assert.equal(classifyError(err), 'connection');
});

test('classifyError: error biasa → runtime; null aman', () => {
  assert.equal(classifyError(new Error('biasa')), 'runtime');
  assert.equal(classifyError(null), 'runtime');
  assert.equal(classifyError(undefined), 'runtime');
});

test('describeError selalu string Ringkas', () => {
  const out = describeError(new StorageError('korup', { context: {} }));
  assert.match(out, /^\[storage\] StorageError: korup/);
  assert.equal(describeError(null), 'unknown');
});

test('toJSON siap untuk log/metrics', () => {
  const json = new PluginError('muat', { context: { file: 'a.js' } }).toJSON();
  assert.equal(json.category, 'plugin');
  assert.deepEqual(json.context, { file: 'a.js' });
  assert.ok(json.stack);
});