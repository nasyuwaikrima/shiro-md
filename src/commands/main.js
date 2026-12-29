// Command utama: menu (kategori + status user + info bot), ping, runtime,
// owner, saldo, info channel, fitur.

import { botName, thumbnail, owner, website } from '../config.js';
import { runtime } from '../utils/message.js';
import { styleContext } from '../lib/style.js';
import { state } from '../state.js';
import { msUntilLimitReset, LIMIT_MAX } from '../lib/users.js';
import {
  buildRegistry,
  pluginCommands,
  CATEGORY_META,
  CATEGORY_ALIAS,
} from '../lib/registry.js';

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


/** Format ms → "HH:MM:SS" (countdown reset limit). */
function hms(ms) {
  const s = Math.floor(ms / 1000);
  const h = String(Math.floor(s / 3600)).padStart(2, '0');
  const m = String(Math.floor((s % 3600) / 60)).padStart(2, '0');
  const sec = String(s % 60).padStart(2, '0');
  return `${h}:${m}:${sec}`;
}

/** Bar limit 10 blok: ▰▰▰▱▱▱▱▱▱▱. */
function limitBar(cur, max) {
  const ratio = max > 0 ? Math.max(0, Math.min(1, cur / max)) : 0;
  const filled = Math.round(ratio * 10);
  return '▰'.repeat(filled) + '▱'.repeat(10 - filled);
}

/** Penanda fitur: 🆕 baru · Ⓛ limit · Ⓟ premium. */
function marksOf(item) {
  return [item.baru ? '🆕' : '', item.limit ? 'Ⓛ' : '', item.prem ? 'Ⓟ' : '']
    .filter(Boolean)
    .join(' ');
}

/** Tombol kategori (quick reply, maks 10) dari registry. */
function categoryButtons(reg, plgCount) {
  const buttons = [];
  for (const [cat, meta] of Object.entries(CATEGORY_META)) {
    const count = cat === 'plugin' ? plgCount : (reg[cat] || []).length;
    if (!count) continue;
    buttons.push({ type: 'quick_reply', id: `.menu ${cat}`, text: meta.btn });
  }
  return buttons.slice(0, 10);
}

/** .menu — status user + info bot + tombol kategori. */
async function renderMainMenu(ctx) {
  const { sock, m, user, isOwner, isPremium, pushname } = ctx;
  const { greeting, mood } = greetingByHour();

  const t0 = Date.now();
  const reg = buildRegistry();
  const plg = await pluginCommands();
  const speed = Date.now() - t0;

  const role = isOwner ? 'Owner 👑' : isPremium ? 'Premium 💎' : 'Free';
  const limitMax = user.limitMax ?? LIMIT_MAX;
  const cmdCount = Object.values(reg).reduce((a, b) => a + b.length, 0);
  const mode = state.self ? 'Self (owner only)' : 'Public';
  const websiteLine = website ? `\n┃  ◉ 🌐 Website : ${website}` : '';

  const body = `
${greeting}, ${pushname}! ✦
${mood}

┎━━◈ ·「 ꜱᴛᴀᴛᴜꜱ ᴋᴀᴍᴜ 」· ━━━━◈
┃
┃  ◉ Role   : ${role}
┃  ◉ Saldo  : ${user.balance}
┃  ◉ Limit  : ${limitBar(user.limit, limitMax)} ${user.limit}/${limitMax}
┃  ◉ Reset  : ${hms(msUntilLimitReset())} lagi
┃
┖━━◇ ⟩ ━━━━━━━━━ ⟨ ◇━━►

┎━━◈ ·「 ɪɴꜰᴏ ʙᴏᴛ 」· ━━━━◈
┃
┃  ◉ Runtime : ${runtime(process.uptime())}
┃  ◉ Fitur   : ${cmdCount} command + ${plg.length} plugin
┃  ◉ Mode    : ${mode}
┃  ◉ Speed   : ±${speed} ms${websiteLine}
┃
┖━━◇ ⟩ ━━━━━━━━━ ⟨ ◇━━►

📂 Pilih kategori di bawah 👇`.trim();

  await sock.sendMessage(
    m.chat,
    {
      interactive: {
        header: { image: { url: thumbnail } },
        body,
        footer: '◇ ꜱʜɪʀᴏ ʙᴏᴛ ◇',
        nativeFlow: { buttons: categoryButtons(reg, plg.length) },
      },
      contextInfo: styleContext(),
    },
    { quoted: m },
  );
  return true;
}

/** .menu <kategori> — isi kategori + penanda fitur. */
async function renderCategory(ctx, raw) {
  const { sock, m, reply } = ctx;
  const cat = CATEGORY_ALIAS[raw] || raw;

  if (!CATEGORY_META[cat]) {
    return reply(
      `Kategori "${raw}" tidak ditemukan.\nKetik .menu untuk daftar kategori.`,
    );
  }

  const reg = buildRegistry();
  const items = cat === 'plugin' ? await pluginCommands() : reg[cat] || [];
  if (!items.length) {
    return reply(`Kategori ${CATEGORY_META[cat].label} masih kosong.`);
  }

  const meta = CATEGORY_META[cat];
  const lines = items
    .map((it) => `┃  [ ◈ ] .${it.cmd} ${marksOf(it)}`.trimEnd())
    .join('\n');

  const body = `
${meta.icon} *KATEGORI ${meta.label.toUpperCase()}*

┎━━◈ ·「 ${meta.label.toUpperCase()} 」· ━━━━◈
┃
${lines}
┃
┖━━◇ ⟩ ━━━━━━━━━ ⟨ ◇━━►

🆕 Fitur baru · Ⓛ Pakai limit · Ⓟ Premium
Ketuk tombol di bawah, atau ketik .command untuk memakai.`.trim();

  await sock.sendMessage(
    m.chat,
    {
      interactive: {
        body,
        footer: '◇ ꜱʜɪʀᴏ ʙᴏᴛ ◇',
        nativeFlow: {
          buttons: [
            { type: 'quick_reply', id: '.menu', text: '🔙 Menu' },
            { type: 'quick_reply', id: '.allmenu', text: '📋 Semua' },
          ],
        },
      },
      contextInfo: styleContext(),
    },
    { quoted: m },
  );
  return true;
}

export async function handle(ctx) {
  const {
    m,
    sock,
    text,
    args,
    command,
    reply,
    user,
    isOwn,
    isOwner,
    isPremium,
    pushname,
    mess,
  } = ctx;

  switch (command) {
    // ================= START / HELP =================
    case 'start':
    case 'help':
    case 'bantuan': {
      const { greeting, mood } = greetingByHour();

      // Sapa pakai pushName, bukan @nomor — pengirim bisa berupa JID LID
      // (angka LID bukan nomor HP, jelek dirender) dan mention ke JID LID
      // dicurigai bikin pesan di-drop senyap oleh WhatsApp.
      const welcome = `
${greeting}, ${pushname}! ✦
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
            contextInfo,
          },
          { quoted: m },
        );
      } catch (err) {
        // Header image gagal (host mati/network) — tetap balas dengan teks.
        console.error('Start interactive gagal, fallback teks:', err.message);
        await sock.sendMessage(
          m.chat,
          { text: welcome, contextInfo },
          { quoted: m },
        );
      }
      return true;
    }

    // ================= MENU =================
    case 'menu': {
      const category = (args[0] || '').toLowerCase();
      if (category) return renderCategory(ctx, category);
      return renderMainMenu(ctx);
    }

    // ================= ALL MENU (ringkas) =================
    case 'allmenu': {
      const reg = buildRegistry();
      const plg = await pluginCommands();

      const rows = [];
      for (const [cat, meta] of Object.entries(CATEGORY_META)) {
        const count = cat === 'plugin' ? plg.length : (reg[cat] || []).length;
        if (!count) continue;
        rows.push(`┃  ${meta.btn.padEnd(14, ' ')} (${count} fitur)`);
      }

      const body = `
📋 *SEMUA KATEGORI*

┎━━◈ ·「 ᴋᴀᴛᴇɢᴏʀɪ 」· ━━━━◈
┃
${rows.join('\n')}
┖━━◇ ⟩ ━━━━━━━━━ ⟨ ◇━━►

Isi lengkap disembunyikan supaya chat tidak penuh.
Ketuk kategori di bawah, atau ketik .menu download.`.trim();

      await sock.sendMessage(
        m.chat,
        {
          interactive: {
            body,
            footer: '◇ ꜱʜɪʀᴏ ʙᴏᴛ ◇',
            nativeFlow: { buttons: categoryButtons(reg, plg.length) },
          },
          contextInfo: styleContext(),
        },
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
      const reg = buildRegistry();
      const plg = await pluginCommands();
      const cmdCount = Object.values(reg).reduce((a, b) => a + b.length, 0);
      reply(
        `CASE : ${cmdCount}\nPLUGIN : ${plg.length}\n\nTOTAL FITUR : ${cmdCount + plg.length}`,
      );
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
      await sock.sendMessage(
        m.chat,
        {
          text: `Hai ${pushname}, ini owner aku 👆 (kartu kontaknya di atas)`,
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
Limit   : ${user.limit}/${user.limitMax ?? LIMIT_MAX}
Reset   : ${hms(msUntilLimitReset())} lagi (00:00 WIB)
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
