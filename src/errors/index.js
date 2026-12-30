// Pustaka error terpusat + klasifikasi.
//
// classifyError() dipakai logger/metrics/guard untuk memberi kategori pada
// error apa pun yang masuk — termasuk error Baileys & error fs bawa Node
// yang tidak pernah dibungkus ShiroError oleh kode yang ada.

import { ShiroError } from './base-error.js';
import { ConnectionError } from './connection-error.js';
import { StorageError } from './storage-error.js';
import { PluginError } from './plugin-error.js';
import { ValidationError } from './validation-error.js';
import { HandlerError } from './handler-error.js';

export {
  ShiroError,
  ConnectionError,
  StorageError,
  PluginError,
  ValidationError,
  HandlerError,
};

const FS_ERROR_CODES = new Set([
  'ENOENT',
  'ENOSPC',
  'EACCES',
  'EPERM',
  'EISDIR',
  'ENOTDIR',
  'EMFILE',
  'ENFILE',
  'EBUSY',
]);

/**
 * Kategori sebuah error: ShiroError pakai kategori bawaannya; error asing
 * diklasifikasi dari jejaknya (kode fs → storage, statusCode Baileys →
 * connection, sisanya runtime). Tidak pernah melempar.
 */
export function classifyError(err) {
  try {
    if (err instanceof ShiroError) return err.category;
    if (err?.code && FS_ERROR_CODES.has(err.code)) return 'storage';
    const status = err?.output?.statusCode;
    if (typeof status === 'number') return 'connection';
    if (err instanceof TypeError && /plugin/i.test(err.message ?? '')) return 'plugin';
    return 'runtime';
  } catch {
    return 'runtime';
  }
}

/** Ringkasan error untuk log/metrics — selalu string, aman untuk JSON. */
export function describeError(err) {
  if (!err) return 'unknown';
  const category = classifyError(err);
  const message = err?.message ? String(err.message).slice(0, 300) : String(err);
  return `[${category}] ${err?.name ?? 'Error'}: ${message}`;
}