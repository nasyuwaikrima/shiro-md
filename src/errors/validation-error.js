import { ShiroError } from './base-error.js';

/** Input/metadata tidak lolos validasi (plugin manifest, argumen, schema data). */
export class ValidationError extends ShiroError {
  constructor(message, options = {}) {
    super(message, { category: 'validation', code: 'ERR_VALIDATION', ...options });
  }
}