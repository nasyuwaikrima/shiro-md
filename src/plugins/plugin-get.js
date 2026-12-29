// Plugin manager: lihat isi plugin.

import fs from 'node:fs';
import path from 'node:path';
import { PLUGINS_DIR } from '../paths.js';

const handler = async (m, { reply, isOwn, text, mess, alert }) => {
  if (!isOwn) return alert.ownerAccesAlert(mess.owner);
  if (!text) return reply('namafile plugins nya');
  if (!text.endsWith('.js')) return reply('Nama file harus berformat .js');

  const target = path.join(PLUGINS_DIR, path.basename(text.toLowerCase()));
  if (!fs.existsSync(target)) return reply('File plugins tidak ditemukan!');

  const res = fs.readFileSync(target, 'utf8');
  return reply(res);
};

handler.command = ['getp', 'gp', 'getplugins', 'getplugin'];

export default handler;
