// Plugin manager: tambah plugin baru dari kode yang di-reply.
// Versi lama yang ditimpa dicadangkan ke <nama>.js.bak (rollback manual);
// registry di-force refresh supaya plugin langsung aktif tanpa restart.

import fs from 'node:fs';
import path from 'node:path';
import { PLUGINS_DIR } from '../paths.js';
import { pluginRegistry } from '../core/plugin-runtime.js';
import { createLogger } from '../infrastructure/logger/logger.js';

const log = createLogger('plugin:add');

const handler = async (m, { reply, isOwn, text, command, mess, alert }) => {
  try {
    if (!isOwn) return alert.ownerAccesAlert(mess.owner);
    if (!text || !m.quoted?.text) {
      return reply(
        `Reply kode plugin & input nama file\n*contoh:* ${command} menu.js (reply kode ESM)`,
      );
    }
    if (!text.endsWith('.js')) {
      return reply(`Reply kode plugin & input nama file\n*contoh:* ${command} menu.js`);
    }

    const res = ['saveplugin', 'saveplugins', 'svp', 'sp'];
    const action = res.includes(command) ? 'save' : 'menambah';
    const target = path.join(PLUGINS_DIR, path.basename(text.trim()));

    // Cadangkan versi sebelumnya sebelum ditimpa — plugin rusak bisa
    // dipulihkan manual dari .bak.
    if (fs.existsSync(target)) {
      fs.copyFileSync(target, `${target}.bak`);
    }

    fs.writeFileSync(target, m.quoted.text);
    await pluginRegistry.refresh({ force: true });

    return reply(
      `Berhasil ${action} plugin *${text.trim()}*\n\nCatatan: plugin harus ESM — default export function + property .command`,
    );
  } catch (err) {
    log.error('gagal menambah plugin', { error: err });
    return reply(`Gagal: ${err.message}`);
  }
};

handler.command = [
  'addp',
  'addplugin',
  'addplugins',
  'saveplugin',
  'saveplugins',
  'svp',
  'sp',
];

export default handler;