// Command utama: menu, ping, runtime, owner, saldo, info channel, fitur.

import fs from 'node:fs';
import { botName, thumbnail, owner } from '../config.js';
import { runtime } from '../utils/message.js';
import { styleContext } from '../lib/style.js';
import { COMMANDS_DIR, PLUGINS_DIR } from '../paths.js';

/** Hitung jumlah case di semua file command. */
function countCases() {
  let total = 0;
  for (const file of fs.readdirSync(COMMANDS_DIR)) {
    if (!file.endsWith('.js')) continue;
    const source = fs.readFileSync(`${COMMANDS_DIR}/${file}`, 'utf8');
    const matches = source.match(/case\s+['"`][^'"`]+['"`]\s*:/g);
    total += matches ? matches.length : 0;
  }
  return total;
}

/** Hitung jumlah file plugin. */
function countPlugins() {
  if (!fs.existsSync(PLUGINS_DIR)) return 0;
  return fs
    .readdirSync(PLUGINS_DIR)
    .filter((f) => f.endsWith('.js') && !f.startsWith('_')).length;
}

function totalFiturText() {
  const CASE = countCases();
  const PLG = countPlugins();
  return `CASE : ${CASE}\nPLUGIN : ${PLG}\n\nTOTAL FITUR : ${CASE + PLG}`;
}

function greetingByHour() {
  const hours = new Date().getHours();
  if (hours < 12)
    return { greeting: 'ꜱᴇʟᴀᴍᴀᴛ ᴘᴀɢɪ', mood: 'ꜱᴇᴍᴏɢᴀ ʜᴀʀɪᴍᴜ ᴍᴇɴʏᴇɴᴀɴɢᴋᴀɴ ✦' };
  if (hours < 15)
    return { greeting: 'ꜱᴇʟᴀᴍᴀᴛ ꜱɪᴀɴɢ', mood: 'ꜱᴇᴍᴏɢᴀ ʜᴀʀɪᴍᴜ ʙᴀɪᴋ ʜᴀʀɪ ɪɴɪ ◉' };
  if (hours < 18)
    return { greeting: 'ꜱᴇʟᴀᴍᴀᴛ ꜱᴏʀᴇ', mood: 'ɴɪᴋᴍᴀᴛɪ ꜱᴏʀᴇᴍᴜ ✦' };
  return { greeting: 'ꜱᴇʟᴀᴍᴀᴛ ᴍᴀʟᴀᴍ', mood: 'ɴɪᴋᴍᴀᴛɪ ᴍᴀʟᴀᴍᴍᴜ ◉' };
}

export async function handle(ctx) {
  const { m, sock, text, command, reply, user, isOwn, pushname, senderNumber, mess } =
    ctx;

  switch (command) {
    // ================= START / HELP =================
    case 'start':
    case 'help':
    case 'bantuan': {
      const { greeting, mood } = greetingByHour();

      const welcome = `
${greeting}, @${senderNumber}! ✦
${mood}

Selamat datang di *${botName}* 🤖

┎━━◈ ·「 ɪɴꜰᴏ ᴋᴀᴍᴜ 」· ━━━━◈
┃
┃  ◉ Nama     : ${pushname}
┃  ◉ Limit    : ${user.limit}
┃  ◉ Saldo    : ${user.balance}
┃  ◉ Level    : ${user.level}
┃
┖━━◇ ⟩ ━━━━━━━━━ ⟨ ◇━━►

Pilih command di bawah, atau ketik manual 👇
`.trim();

      const contextInfo = await styleContext({
        title: botName,
        body: 'Welcome message',
        thumbnailUrl: thumbnail,
      });
      contextInfo.mentionedJid = [m.sender];

      try {
        await sock.sendMessage(
          m.chat,
          {
            interactive: {
              header: { image: { url: thumbnail } },
              body: welcome,
              footer: '◇ ꜱʜɪʀᴏ ʙᴏᴛ ◇',
              nativeFlow: {
                buttons: [
                  { type: 'quick_reply', id: '.menu', text: '📜 Menu' },
                  { type: 'quick_reply', id: '.allmenu', text: '🗒️ All Menu' },
                  { type: 'quick_reply', id: '.owner', text: '👑 Owner' },
                  { type: 'quick_reply', id: '.ping', text: '🏓 Ping' },
                ],
              },
            },
            mentions: [m.sender],
            contextInfo,
          },
          { quoted: m },
        );
      } catch (err) {
        // Header image gagal (host mati/network) — tetap balas dengan teks.
        console.error('Start interactive gagal, fallback teks:', err.message);
        await sock.sendMessage(
          m.chat,
          { text: welcome, mentions: [m.sender], contextInfo },
          { quoted: m },
        );
      }
      return true;
    }

    // ================= MENU =================
    case 'menu': {
      const { greeting, mood } = greetingByHour();
      const date = new Date().toLocaleDateString('id-ID', {
        weekday: 'long',
        year: 'numeric',
        month: 'long',
        day: 'numeric',
      });

      const menuText = `
${greeting}, ${pushname} ✦
${mood}

┎━━◈ ·「 ɪɴꜰᴏ ᴜꜱᴇʀ 」· ━━━━◈
┃
┃  ◉ Nama     : ${pushname}
┃  ◉ Saldo    : ${user.balance}
┃  ◉ Level    : ${user.level}
┃  ◉ Exp      : ${user.exp}
┃  ◉ Limit    : ${user.limit}
┃  ◉ Tanggal  : ${date}
┃
┖━━◇ ⟩ ━━━━━━━━━ ⟨ ◇━━►

┎━━◈ ·「 ᴀʙᴏᴜᴛ ʙᴏᴛ 」· ━━━━◈
┃
┃  ◉ Nama Bot  : ${botName}
┃  ◉ Runtime   : ${runtime(process.uptime())}
┃  ◉ Feature   : ${countCases() + countPlugins()} command
┃
┖━━◇ ⟩ ━━━━━━━━━ ⟨ ◇━━►

Klik tombol di bawah, atau ketik .allmenu
untuk daftar lengkap semua command.
`.trim();

      const contextInfo = await styleContext({
        title: botName,
        body: 'Menu utama',
        thumbnailUrl: thumbnail,
      });
      contextInfo.mentionedJid = [m.sender];

      try {
        await sock.sendMessage(
          m.chat,
          {
            interactive: {
              header: { image: { url: thumbnail } },
              body: menuText,
              footer: '◇ ꜱʜɪʀᴏ ʙᴏᴛ ◇',
              nativeFlow: {
                buttons: [
                  { type: 'quick_reply', id: '.allmenu', text: '🗒️ All Menu' },
                  { type: 'quick_reply', id: '.ping', text: '🏓 Ping' },
                  { type: 'quick_reply', id: '.owner', text: '👑 Owner' },
                  { type: 'quick_reply', id: '.runtime', text: '🕒 Runtime' },
                  { type: 'quick_reply', id: '.saldo', text: '💰 Saldo' },
                ],
              },
            },
            mentions: [m.sender],
            contextInfo,
          },
          { quoted: m },
        );
      } catch (err) {
        // Header image gagal (host mati/network) — menu tetap terkirim sebagai teks.
        console.error('Menu interactive gagal, fallback teks:', err.message);
        await sock.sendMessage(
          m.chat,
          { text: menuText, mentions: [m.sender], contextInfo },
          { quoted: m },
        );
      }
      return true;
    }

    // ================= ALL MENU =================
    case 'allmenu': {
      const date = new Date().toLocaleDateString('id-ID', {
        weekday: 'long',
        year: 'numeric',
        month: 'long',
        day: 'numeric',
      });

      const text = `
◈━━━━━·「 ${botName.toUpperCase()} 」·━━━━━◈

┎━━◈ ·「 ɪɴꜰᴏ ᴜꜱᴇʀ 」· ━━━━◈
┃
┃  ◉ Tanggal  : ${date}
┃  ◉ Saldo    : ${user.balance}
┃  ◉ Limit    : ${user.limit}
┃
┖━━◇ ⟩ ━━━━━━━━━ ⟨ ◇━━►

┎━━◈ ·「 ᴍᴀɪɴ 」· ━━━━◈
┃
┃  [ ◈ ] .start
┃  [ ◈ ] .menu
┃  [ ◈ ] .ping
┃  [ ◈ ] .runtime
┃  [ ◈ ] .totalfitur
┃  [ ◈ ] .owner
┃  [ ◈ ] .saldo
┃
┖━━◇ ⟩ ━━━━━━━━━ ⟨ ◇━━►

┎━━◈ ·「 ᴏᴡɴᴇʀ 」· ━━━━◈
┃
┃  [ ◈ ] .goodbye on/off
┃  [ ◈ ] .welcome on/off
┃  [ ◈ ] .setppbot
┃  [ ◈ ] .delppbot
┃  [ ◈ ] .autoread
┃  [ ◈ ] .self / .public
┃  [ ◈ ] .backup
┃  [ ◈ ] .addplugin
┃  [ ◈ ] .delplugin
┃  [ ◈ ] .listplugin
┃  [ ◈ ] .getplugin
┃  [ ◈ ] .addowner
┃  [ ◈ ] .listowner
┃  [ ◈ ] .delowner
┃  [ ◈ ] .addcase
┃  [ ◈ ] .delcase
┃  [ ◈ ] .listcase
┃  [ ◈ ] .getcase
┃
┖━━◇ ⟩ ━━━━━━━━━ ⟨ ◇━━►

┎━━◈ ·「 ɢʀᴏᴜᴘ 」· ━━━━◈
┃
┃  [ ◈ ] .promote
┃  [ ◈ ] .demote
┃  [ ◈ ] .open
┃  [ ◈ ] .close
┃  [ ◈ ] .tagall
┃  [ ◈ ] .hidetag
┃  [ ◈ ] .linkgc
┃  [ ◈ ] .resetlinkgc
┃  [ ◈ ] .kick
┃
┖━━◇ ⟩ ━━━━━━━━━ ⟨ ◇━━►

┎━━◈ ·「 ᴛᴏᴏʟꜱ 」· ━━━━◈
┃
┃  [ ◈ ] .case2plugin
┃  [ ◈ ] .esm2cjs
┃  [ ◈ ] .cjs2esm
┃  [ ◈ ] .tourl
┃  [ ◈ ] .remini
┃
┖━━◇ ⟩ ━━━━━━━━━ ⟨ ◇━━►

┎━━◈ ·「 ꜱᴇᴀʀᴄʜ 」· ━━━━◈
┃
┃  [ ◈ ] .spotifyplay
┃  [ ◈ ] .pin
┃  [ ◈ ] .ytsearch
┃
┖━━◇ ⟩ ━━━━━━━━━ ⟨ ◇━━►

┎━━◈ ·「 ᴅᴏᴡɴʟᴏᴀᴅ 」· ━━━━◈
┃
┃  [ ◈ ] .play         [ ◈ ] .ytmp3
┃  [ ◈ ] .ytmp4        [ ◈ ] .download
┃  [ ◈ ] .tiktok       [ ◈ ] .instagram
┃  [ ◈ ] .facebook     [ ◈ ] .twitter
┃  [ ◈ ] .youtube      [ ◈ ] .aio
┃
┖━━◇ ⟩ ━━━━━━━━━ ⟨ ◇━━►

  ◇ ꜱʜɪʀᴏ ʙᴏᴛ ◇
`.trim();

      const contextInfo = await styleContext({
        title: botName,
        body: 'Daftar lengkap command',
        thumbnailUrl: thumbnail,
      });
      contextInfo.mentionedJid = [m.sender];

      await sock.sendMessage(
        m.chat,
        { text, mentions: [m.sender], contextInfo },
        { quoted: m },
      );
      return true;
    }

    // ================= PING =================
    case 'ping':
    case 'speed':
    case 'pings': {
      const start = Date.now();
      await sock.sendMessage(m.chat, { text: '🏓 Testing speed...' }, { quoted: m });
      const ping = Date.now() - start;

      const txt = `
⚡ *BOT SPEED TEST*

🏓 Ping: ${ping} ms
🕒 Uptime: ${runtime(process.uptime())}
🚀 Node: ${process.version}
🖥️ Platform: ${process.platform}
  `.trim();

      await sock.sendMessage(m.chat, { text: txt }, { quoted: m });
      return true;
    }

    // ================= RUNTIME =================
    case 'rt':
    case 'runtime':
    case 'uptime': {
      reply(runtime(process.uptime()));
      return true;
    }

    // ================= TOTAL FITUR =================
    case 'fitur':
    case 'ttf':
    case 'totalfitur': {
      reply(totalFiturText());
      return true;
    }

    // ================= OWNER =================
    case 'developerbot':
    case 'owner':
    case 'own':
    case 'dev': {
      await sock.sendContact(m.chat, owner, m);
      const contextInfo = await styleContext({
        title: '👑 OWNER',
        body: 'Kontak owner bot',
        thumbnailUrl: thumbnail,
      });
      contextInfo.mentionedJid = [m.sender];
      await sock.sendMessage(
        m.chat,
        {
          text: `Hai @${m.sender.split('@')[0]} ini adalah owner aku`,
          mentions: [m.sender],
          contextInfo,
        },
        { quoted: m },
      );
      return true;
    }

    // ================= SALDO =================
    case 'saldo': {
      reply(`
💰 SALDO USER

Balance : ${user.balance}
Level   : ${user.level}
Exp     : ${user.exp}
Limit   : ${user.limit}
`);
      return true;
    }

    // ================= CEK ID CHANNEL =================
    case 'cekidch': {
      if (!text) {
        return reply(
          'Masukkan link channel.\nContoh:\n.cekidch https://whatsapp.com/channel/xxxx',
        );
      }

      const code = text.split('/channel/')[1];
      if (!code) {
        return reply('Link channel tidak valid.');
      }

      try {
        const res = await sock.newsletterMetadata('invite', code);
        if (!res) return reply('Channel tidak ditemukan atau private.');

        const teks = `
CHANNEL INFO

Nama : ${res.name}
JID  : ${res.id}
Subscribers : ${res.subscribers || '-'}
`;
        await reply(teks);
      } catch {
        await reply('Channel tidak ditemukan atau private.');
      }
      return true;
    }

    default:
      return false;
  }
}
