// Plugin manager: daftar semua plugin.

import { pluginRegistry } from '../core/plugin-runtime.js';
import { createLogger } from '../infrastructure/logger/logger.js';

const log = createLogger('plugin:list');

const MARK = {
  active: '✅',
  'active-duplicate': '⚠️',
  failed: '❌',
};

const handler = async (m, { reply }) => {
  try {
    await pluginRegistry.refresh({ force: true });
    const health = pluginRegistry.health();
    if (health.length < 1) return reply('Tidak ada file plugin');

    const aktif = health.filter((h) => h.state !== 'failed').length;
    let teks = `\nTotal plugin: ${health.length} (aktif: ${aktif})\n\n`;
    for (const h of health) {
      teks += `${MARK[h.state] ?? '•'} ${h.file}`;
      if (h.state === 'active-duplicate') teks += ' — command bentrok, file pertama menang';
      if (h.lastError) teks += ` — error terakhir: ${h.lastError}`;
      teks += '\n';
    }
    return reply(teks);
  } catch (err) {
    log.error('gagal daftar plugin', { error: err });
    return reply(`Gagal: ${err.message}`);
  }
};

handler.command = ['listplugin', 'listp', 'listplugins', 'plugins'];

export default handler;
