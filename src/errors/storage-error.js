import { ShiroError } from './base-error.js';

/** Gangguan lapisan penyimpanan: baca/tulis JSON, korupsi data, backup. */
export class StorageError extends ShiroError {
  constructor(message, options = {}) {
    super(message, { category: 'storage', code: 'ERR_STORAGE', ...options });
  }
}