import { ShiroError } from './base-error.js';

/** Gangguan lapisan koneksi: socket, reconnect, session, disconnect fatal. */
export class ConnectionError extends ShiroError {
  constructor(message, options = {}) {
    super(message, { category: 'connection', code: 'ERR_CONNECTION', ...options });
  }
}