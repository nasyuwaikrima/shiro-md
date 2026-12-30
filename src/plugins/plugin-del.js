// Plugin manager: hapus plugin.

import fs from 'node:fs';
import path from 'node:path';
import { PLUGINS_DIR } from '../paths.js';
import { pluginRegistry } from '../core/plugin-runtime.js';
import { createLogger } from '../infrastructure/logger/logger.js';

const log = createLogger('plugin:del');

const handler = async (m, { reply, isOwn, text, command, mess, alert }) => {
  try {
    if (!isOwn) return alert.ownerAccesAlert(mess.owner);

    const files = fs.readdirSync(PLUGINS_DIR).filter((f) => f.endsWith('.js'));
    if (files.length < 1) return reply('Tidak ada file plugin');
    if (!text || !text.endsWith('.js')) {
      return reply(`*contoh:* ${command} ping.js`);
    }

    const name = text.toLowerCase().trim();
    if (!files.includes(name)) return reply('Plugin tidak ditemukan');

    fs.unlinkSync(path.join(PLUGINS_DIR, name));
    await pluginRegistry.refresh({ force: true });
    return reply(`Berhasil menghapus plugin *${name}*`);
  } catch (err) {
    log.error('gagal menghapus plugin', { error: err });
    return reply(`Gagal: ${err.message}`);
  }
};

handler.command = ['delp', 'dp', 'delplugin', 'delplugins'];

export default handler;
