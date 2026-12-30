// Plugin: YTMP3 — download audio YouTube.
// Command: .ytmp3 <url>

import SaveTube from '../lib/savetube.js';
import { createLogger } from '../infrastructure/logger/logger.js';

const log = createLogger('plugin:ytmp3');
const ytdl = new SaveTube();

async function downloadMp3(url) {
  const res = await ytdl.download(url, 'mp3');
  if (!res.status) {
    throw new Error(res.msg || res.error || 'Gagal download');
  }
  return res;
}

async function handler(m, { text, usedPrefix, command, sock }) {
  if (!text) {
    return m.reply(
      `❌ Masukkan URL YouTube\n\nContoh:\n${usedPrefix + command} https://youtu.be/xxxx`,
    );
  }

  try {
    await m.reply('⏳ Mengunduh audio, mohon tunggu...');

    const data = await downloadMp3(text);

    await sock.sendMessage(
      m.chat,
      {
        audio: { url: data.dl },
        mimetype: 'audio/mpeg',
        fileName: `${data.title}.mp3`,
      },
      { quoted: m },
    );

    await m.reply(`🎵 ${data.title}\n⏱ Durasi: ${data.duration}`);
  } catch (err) {
    log.error('ytmp3 gagal', { error: err });
    await m.reply(`❌ Error: ${err.message}`);
  }
}

handler.help = ['ytmp3 <url>'];
handler.tags = ['downloader'];
handler.command = /^(ytmp3)$/i;
// Konsisten dengan MARKERS Ⓟ di registry — plugin-loader menegakkan.
handler.premium = true;

export default handler;
