import { ShiroError } from './base-error.js';

/** Kegagalan pemrosesan pesan di lapisan handler/dispatcher. */
export class HandlerError extends ShiroError {
  constructor(message, options = {}) {
    super(message, { category: 'handler', code: 'ERR_HANDLER', ...options });
  }
}