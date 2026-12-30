import { ShiroError } from './base-error.js';

/** Gangguan lapisan plugin: validasi, load, reload, eksekusi plugin. */
export class PluginError extends ShiroError {
  constructor(message, options = {}) {
    super(message, { category: 'plugin', code: 'ERR_PLUGIN', ...options });
  }
}