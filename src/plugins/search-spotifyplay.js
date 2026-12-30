// Plugin: cari & download audio ala Spotify (via SoundCloud).
// Command: .spotifyplay <judul>

import { createLogger } from '../infrastructure/logger/logger.js';

const log = createLogger('plugin:spotifyplay');

async function searchSoundcloud(query) {
  const res = await fetch(
    `https://x.0cd.fun/search/soundcloud?query=${encodeURIComponent(query)}`,
  );
  return res.json();
}

async function downloadSoundcloud(url) {
  const res = await fetch(
    `http://52.230.94.86:1464/download/aio?url=${encodeURIComponent(url)}`,
  );
  return res.json();
}

async function handler(m, { text, usedPrefix, command, conn }) {
  if (!text) return m.reply(`Contoh:\n${usedPrefix}${command} dance with the devil`);

  try {
    m.reply('🔎 Searching Spotify/SoundCloud...');

    const search = await searchSoundcloud(text);
    if (!search.status || !search.data?.data?.length) {
      return m.reply('❌ Lagu tidak ditemukan');
    }

    const song = search.data.data.find((v) => v.permalink_url) || search.data.data[0];

    m.reply('⏳ Downloading audio...');
    const dl = await downloadSoundcloud(song.permalink_url);
    if (!dl.status) return m.reply('❌ Gagal download audio');

    const media = dl.result.medias.find((v) => v.type === 'audio');
    if (!media) return m.reply('❌ Audio tidak tersedia');

    await conn.sendMessage(
      m.chat,
      {
        audio: { url: media.url },
        mimetype: 'audio/mpeg',
        fileName: `${dl.result.title}.mp3`,
      },
      { quoted: m },
    );

    await m.reply(
      `🎧 *Spotify Play*

🎵 Judul: ${dl.result.title}
👤 Author: ${dl.result.author || 'Unknown'}
⏱ Durasi: ${dl.result.duration}
🔗 Source: SoundCloud`,
    );
  } catch (e) {
    log.error('spotifyplay gagal', { error: e });
    m.reply('❌ Error SpotifyPlay');
  }
}

handler.help = ['spotifyplay <judul>'];
handler.tags = ['downloader'];
handler.command = /^spotifyplay$/i;

export default handler;
