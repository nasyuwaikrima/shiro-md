// Plugin manager: tambah plugin baru dari kode yang di-reply.

import fs from 'node:fs';
import path from 'node:path';
import { PLUGINS_DIR } from '../paths.js';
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

    fs.writeFileSync(target, m.quoted.text);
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
