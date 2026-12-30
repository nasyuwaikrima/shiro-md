// Command download: YouTube (play/search/mp3/mp4) dan downloader serba
// ada (aio) via on4t.com.

import axios from 'axios';
import * as cheerio from 'cheerio';
import { fileTypeFromBuffer } from 'file-type';
import yts from 'yt-search';
import SaveTube from '../lib/savetube.js';
import { styleContext, ogThumb } from '../lib/style.js';
import { sendCarousel } from '../lib/carousel.js';
import { createLogger } from '../infrastructure/logger/logger.js';

const log = createLogger('cmd:download');

const ytdl = new SaveTube();

const USER_AGENT =
  'Mozilla/5.0 (Linux; Android 10; RMX2185 Build/QP1A.190711.020) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/136.0.7103.60 Mobile Safari/537.36';

async function fetchInitialPage(initialUrl) {
  try {
    const headers = { 'User-Agent': USER_AGENT, Referer: initialUrl };
    const response = await axios.get(initialUrl, { headers });
    const $ = cheerio.load(response.data);
    const csrfToken = $('meta[name="csrf-token"]').attr('content');
    if (!csrfToken) throw new Error('Gagal nemu token keamanan, coba lagi!');

    let cookies = '';
    if (response.headers['set-cookie']) {
      cookies = response.headers['set-cookie'].join('; ');
    }
    return { csrfToken, cookies };
  } catch (error) {
    throw new Error(`Gagal ambil halaman awal: ${error.message}`);
  }
}

async function postDownloadRequest(downloadUrl, userUrl, csrfToken, cookies) {
  try {
    const headers = {
      'User-Agent': USER_AGENT,
      Referer: 'https://on4t.com/online-video-downloader',
      'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
      Accept: '*/*',
      'X-Requested-With': 'XMLHttpRequest',
      Cookie: cookies,
    };
    const postData = new URLSearchParams();
    postData.append('_token', csrfToken);
    postData.append('link[]', userUrl);

    const response = await axios.post(downloadUrl, postData.toString(), { headers });
    if (response.data?.result?.length) {
      return response.data.result.map((item) => ({
        title: item.title,
        thumb: item.image,
        url: item.video_file_url || item.videoimg_file_url,
      }));
    }
    throw new Error('Respons dari server gak sesuai harapan, coba link lain!');
  } catch (error) {
    throw new Error(`Gagal proses permintaan download: ${error.message}`);
  }
}

export async function handle(ctx) {
  const { m, sock, text, command, reply, quoted, q } = ctx;

  switch (command) {
    // ================= PLAY (YouTube → MP3) =================
    case 'ytplay':
    case 'song':
    case 'play': {
      if (!text) return reply('Contoh:\n.play Alan Walker Faded');

      const search = await yts(text);
      if (!search.videos.length) return reply('Video tidak ditemukan');

      const video = search.videos[0];
      reply(`🎵 ${video.title}\n⏳ Downloading...`);

      let res;
      try {
        res = await ytdl.download(video.url, 'mp3');
      } catch (e) {
        log.warn('play gagal', { error: e });
        return reply('Gagal mengambil audio dari YouTube, coba lagi nanti.');
      }
      if (!res?.status) {
        return reply(
          typeof res?.msg === 'string' && res.msg
            ? res.msg
            : 'Gagal mengambil audio, coba lagi nanti.',
        );
      }

      await sock.sendMessage(
        m.chat,
        {
          audio: { url: res.dl },
          mimetype: 'audio/mpeg',
          fileName: `${res.title}.mp3`,
          contextInfo: styleContext(),
        },
        { quoted: m },
      );
      return true;
    }

    // ================= YOUTUBE SEARCH =================
    case 'ytsearch':
    case 'youtubesearch':
    case 'yts': {
      if (!text) return reply('Contoh: .yts kucing');

      const res = await yts(text);
      const videos = res.videos.slice(0, 5);
      if (!videos.length) return reply('Video tidak ditemukan');

      const thumbnails = await Promise.all(
        videos.map((v) => ogThumb(v.thumbnail, 640, 360)),
      );
      const cards = videos
        .map((v, i) => {
          if (!thumbnails[i]) return null;
          const lines = [
            `◉ Durasi : ${v.timestamp || '-'}`,
            `◉ Channel: ${v.author?.name || '-'}`,
            `◉ Views  : ${v.views ? Number(v.views).toLocaleString('id-ID') : '-'}`,
          ];
          return {
            header: { image: thumbnails[i] },
            body: `【 ${i + 1}. ${v.title} 】\n\n${lines.join('\n')}`,
            footer: 'YouTube · pilih format',
            buttons: [
              { type: 'quick_reply', id: `.ytmp3 ${v.url}`, text: '🎵 MP3' },
              { type: 'quick_reply', id: `.ytmp4 ${v.url}`, text: '🎬 MP4' },
            ],
          };
        })
        .filter(Boolean);

      const sent = await sendCarousel(sock, m.chat, {
        body: `Hasil pencarian: *${text}*\nGeser kartu video, ketuk tombol untuk mengunduh.`,
        footer: '◇ ꜱʜɪʀᴏ ʙᴏᴛ ◇',
        cards,
        contextInfo: styleContext(),
        quoted: m,
      });
      if (sent) return true;

      const rows = videos.flatMap((v) => [
        {
          header: '🎵 MP3',
          title: v.title.slice(0, 72),
          description: 'Download MP3',
          id: `.ytmp3 ${v.url}`.slice(0, 256),
        },
        {
          header: '🎬 MP4',
          title: v.title.slice(0, 72),
          description: 'Download MP4',
          id: `.ytmp4 ${v.url}`.slice(0, 256),
        },
      ]);
      await sock.sendMessage(
        m.chat,
        {
          list: {
            title: '🎬 YouTube Downloader',
            body: `Hasil pencarian: ${text}\nPilih format download di bawah 👇`,
            buttonText: '📥 PILIH VIDEO',
            sections: [{ title: 'Hasil Video', rows }],
          },
          contextInfo: styleContext(),
        },
        { quoted: m },
      );
      return true;
    }

    // ================= YTMP4 =================
    case 'ytmp4': {
      if (!text) return reply('Contoh:\n.ytmp4 link | 720');

      const [link, qualityRaw] = text.split('|').map((v) => v?.trim());
      const quality = qualityRaw || '360';

      if (!link || !/^https?:\/\//i.test(link)) {
        return reply('Link YouTube-nya mana? Contoh:\n.ytmp4 https://youtu.be/xxxx | 720');
      }

      reply(`⏳ Processing MP4 ${quality}p...`);

      let res;
      try {
        res = await ytdl.download(link, quality);
      } catch (e) {
        log.warn('ytmp4 gagal', { error: e });
        return reply('Gagal mengambil video dari YouTube, coba lagi nanti.');
      }
      if (!res?.status) {
        return reply(
          typeof res?.msg === 'string' && res.msg
            ? res.msg
            : 'Gagal mengambil video, coba lagi nanti.',
        );
      }

      await sock.sendMessage(
        m.chat,
        {
          video: { url: res.dl },
          caption: `🎬 ${res.title}\n📺 ${quality}p\n⏱ ${res.duration}`,
          contextInfo: styleContext(),
        },
        { quoted: m },
      );
      return true;
    }

    // ================= DOWNLOADER SERBA ADA (aio) =================
    // Mendukung banyak situs via on4t.com — daftar command panjang,
    // semua dijinkan di sini.
    case 'douyin':
    case 'capcut':
    case 'threads':
    case 'kuaishou':
    case 'qq':
    case 'espn':
    case 'pinterest':
    case 'imdb':
    case 'imgur':
    case 'ifunny':
    case 'izlesene':
    case 'reddit':
    case 'youtube':
    case 'twitter':
    case 'vimeo':
    case 'snapchat':
    case 'bilibili':
    case 'dailymotion':
    case 'sharechat':
    case 'likee':
    case 'linkedin':
    case 'tumblr':
    case 'hipi':
    case 'telegram':
    case 'getstickerpack':
    case 'bitchute':
    case 'febspot':
    case '9gag':
    case 'oke.ru':
    case 'rumble':
    case 'streamable':
    case 'ted':
    case 'sohutv':
    case 'pornbox':
    case 'xvideos':
    case 'xnxx':
    case 'xiaohongshu':
    case 'ixigua':
    case 'weibo':
    case 'miaopai':
    case 'meipai':
    case 'xiaoying':
    case 'national video':
    case 'yingke':
    case 'sina':
    case 'bluesky':
    case 'soundcloud':
    case 'mixcloud':
    case 'spotify':
    case 'zingmp3':
    case 'bandcamp':
    case 'download':
    case 'tiktok':
    case 'instagram':
    case 'facebook':
    case 'aio': {
      if (!q) return reply('link Sosmed?');

      const sendMediaAutoType = async (url, title) => {
        try {
          const res = await axios.get(url, { responseType: 'arraybuffer' });
          const buff = Buffer.from(res.data);
          const fileInfo = await fileTypeFromBuffer(buff);
          if (!fileInfo) return reply(`Gagal deteksi tipe file: ${title}`);

          const mime = fileInfo.mime;
          if (mime.startsWith('video/')) {
            await sock.sendMessage(
              m.chat,
              { video: buff, caption: title, contextInfo: styleContext() },
              { quoted: m },
            );
          } else if (mime.startsWith('audio/')) {
            await sock.sendMessage(
              m.chat,
              { audio: buff, mimetype: mime, contextInfo: styleContext() },
              { quoted: m },
            );
          } else if (mime.startsWith('image/')) {
            await sock.sendMessage(
              m.chat,
              { image: buff, caption: title, contextInfo: styleContext() },
              { quoted: m },
            );
          } else {
            await sock.sendMessage(
              m.chat,
              {
                document: buff,
                fileName: `${title}.${fileInfo.ext}`,
                mimetype: mime,
                contextInfo: styleContext(),
              },
              { quoted: m },
            );
          }
        } catch (err) {
          reply(`Gagal kirim media: ${err.message}`);
        }
      };

      try {
        const initialUrl = 'https://on4t.com/online-video-downloader';
        const downloadUrl = 'https://on4t.com/all-video-download';
        const { csrfToken, cookies } = await fetchInitialPage(initialUrl);
        const results = await postDownloadRequest(downloadUrl, q, csrfToken, cookies);
        for (const item of results) {
          await sendMediaAutoType(item.url, item.title);
        }
        await sock.sendMessage(m.chat, { react: { text: '💕', key: m.key } });
      } catch (err) {
        await sock.sendMessage(m.chat, { react: { text: '😳', key: m.key } });
        reply(err.message);
      }
      return true;
    }

    default:
      return false;
  }
}
