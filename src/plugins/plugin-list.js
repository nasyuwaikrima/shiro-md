// Plugin manager: daftar semua plugin.

import fs from 'node:fs';
import { PLUGINS_DIR } from '../paths.js';
import { createLogger } from '../infrastructure/logger/logger.js';

const log = createLogger('plugin:list');

const handler = async (m, { reply }) => {
  try {
    const files = fs
      .readdirSync(PLUGINS_DIR)
      .filter((f) => f.endsWith('.js') && !f.startsWith('_'));
    if (files.length < 1) return reply('Tidak ada file plugin');

    let teks = `\nTotal file plugins: ${files.length}\n\n`;
    for (const f of files) {
      teks += `- ${f}\n`;
    }
    return reply(teks);
  } catch (err) {
    log.error('gagal daftar plugin', { error: err });
    return reply(`Gagal: ${err.message}`);
  }
};

handler.command = ['listplugin', 'listp', 'listplugins'];

export default handler;
