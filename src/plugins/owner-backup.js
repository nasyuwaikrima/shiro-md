// Plugin: backup script bot (zip tanpa node_modules & session).
// Command: .backup

import fs from 'node:fs';
import path from 'node:path';
import { ZipArchive } from 'archiver';
import { ROOT } from '../paths.js';
import { createLogger } from '../infrastructure/logger/logger.js';

const log = createLogger('plugin:backup');

async function handler(m, { conn }) {
  try {
    const botJid = conn.user.id.split(':')[0] + '@s.whatsapp.net';
    const date = new Date().toISOString().replace(/[:.]/g, '-');
    const fileName = `backup-bot-${date}.zip`;
    const filePath = path.join(ROOT, fileName);

    m.reply('📦 Membuat backup script (tanpa node_modules)...');

    await new Promise((resolve, reject) => {
      const output = fs.createWriteStream(filePath);
      // archiver v8: class ZipArchive, bukan factory archiver('zip').
      const archive = new ZipArchive({ zlib: { level: 9 } });

      output.on('close', resolve);
      archive.on('error', reject);
      archive.pipe(output);

      archive.glob('**/*', {
        cwd: ROOT,
        dot: false,
        ignore: [
          'node_modules/**',
          'session/**',
          'data/users.json',
          'package-lock.json',
          'backup-bot-*.zip',
          'temp_*',
          '*.log',
          '.git/**',
        ],
      });

      archive.finalize();
    });

    await conn.sendMessage(botJid, {
      document: fs.readFileSync(filePath),
      fileName,
      mimetype: 'application/zip',
      caption: '✅ Backup script bot (clean)',
    });

    fs.unlinkSync(filePath);

    m.reply('✅ Backup berhasil dikirim ke nomor bot!');
  } catch (e) {
    log.error('backup script gagal', { error: e });
    m.reply('❌ Backup gagal!');
  }
}

handler.help = ['backup'];
handler.tags = ['owner'];
handler.command = /^(backup|bckup|bc)$/i;
handler.owner = true;

export default handler;
