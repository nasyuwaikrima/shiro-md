// Command owner: welcome/goodbye, pp bot, autoread, self/public,
// manage owner tambahan, dan case manager runtime.

import fs from 'node:fs';
import { OWNER_DB } from '../paths.js';
import { owner as configOwner, mess, thumbnail } from '../config.js';
import { state } from '../state.js';
import { styleContext, adReply } from '../lib/style.js';
import { Case } from '../lib/case-manager.js';

function readOwnerList() {
  try {
    const raw = JSON.parse(fs.readFileSync(OWNER_DB, 'utf8'));
    return Array.isArray(raw) ? raw : [];
  } catch {
    return [];
  }
}

function writeOwnerList(list) {
  fs.writeFileSync(OWNER_DB, JSON.stringify(list, null, 2));
}

export async function handle(ctx) {
  const {
    m,
    sock,
    text,
    args,
    command,
    cmd,
    reply,
    isOwn,
    isOwner,
    quoted,
    mime,
    mess: messCtx,
    botNumber,
  } = ctx;
  const messages = messCtx || mess;

  switch (command) {
    // ================= [TEMP] DBG — verifikasi fix kartu =================
    // Bisect ronde 1 membuktikan: externalAdReply = satu-satunya field yang
    // bikin server menolak tanpa ack. Ronde 2 ini memverifikasi kandidat
    // fix (kartu thumbnailUrl-only) + mengisolasi byte mentah. Habis
    // fix terkonfirmasi, case ini dihapus.
    case 'dbg': {
      if (!isOwner) return reply(messages.owner);

      const urlOnly = {
        forwardingScore: 999,
        isForwarded: true,
        externalAdReply: await adReply({ title: 'DBG2', body: 'kartu URL-only' }),
      };

      // Kartu bytes-only (tanpa thumbnailUrl) — isolasi apakah byte mentah
      // yang racun, atau externalAdReply-nya utuh. Gagal fetch → skip.
      let bytesOnly = null;
      try {
        const { default: axios } = await import('axios');
        const { default: sharp } = await import('sharp');
        const res = await axios.get(thumbnail, {
          responseType: 'arraybuffer',
          timeout: 10_000,
        });
        const jpeg = await sharp(Buffer.from(res.data))
          .resize(640, 360, { fit: 'cover' })
          .jpeg({ quality: 70 })
          .toBuffer();
        bytesOnly = {
          forwardingScore: 999,
          isForwarded: true,
          externalAdReply: {
            title: 'DBG3',
            body: 'kartu bytes-only',
            mediaType: 1,
            thumbnail: new Uint8Array(jpeg),
          },
        };
      } catch (err) {
        console.log('[DBG] bytes-only gagal dibuat:', err.message);
      }

      const quickButtons = { type: 'quick_reply', id: '.ping', text: '🏓 Ping' };

      const variants = [
        { text: 'DBG1 — teks polos (kontrol)' },
        {
          text: 'DBG2 — kartu URL-only (kandidat fix)',
          contextInfo: urlOnly,
        },
        ...(bytesOnly
          ? [
              {
                text: 'DBG3 — kartu bytes-only (isolasi byte mentah)',
                contextInfo: bytesOnly,
              },
            ]
          : []),
        {
          text: 'DBG4 — gaya Shiro penuh versi fix (URL card + channel)',
          contextInfo: await styleContext({ title: 'DBG4', body: 'fix terpasang' }),
        },
        {
          interactive: {
            header: { image: { url: thumbnail } },
            body: 'DBG5 — bentuk persis .menu: header image + tombol + kartu + channel',
            footer: '◇ ꜱʜɪʀᴏ ʙᴏᴛ ◇',
            nativeFlow: { buttons: [quickButtons] },
          },
          contextInfo: await styleContext({ title: 'DBG5', body: 'bentuk .menu' }),
        },
      ];

      reply(
        `🧪 Tes delivery ronde 2 — ${variants.length} varian dikirim berurutan. Catat mana yang masuk.`,
      );
      for (const content of variants) {
        await sock.sendMessage(m.chat, content, { quoted: m });
        await new Promise((r) => setTimeout(r, 800));
      }
      return true;
    }

    // ================= WELCOME / GOODBYE =================
    case 'welcome': {
      if (!isOwner) return reply(messages.owner);
      state.welcome = args[0] === 'on';
      reply(`—Welcome ${state.welcome ? 'ON' : 'OFF'}`);
      return true;
    }

    case 'goodbye': {
      if (!isOwner) return reply(messages.owner);
      state.goodbye = args[0] === 'on';
      reply(`—Goodbye ${state.goodbye ? 'ON' : 'OFF'}`);
      return true;
    }

    // ================= PROFILE PICTURE BOT =================
    case 'delppbot': {
      if (!isOwner) return reply(messages.owner);
      await sock.removeProfilePicture(sock.user.id);
      reply('Berhasil Menghapus Gambar Profil Bot');
      return true;
    }

    case 'setbotpp':
    case 'setppbot': {
      if (!isOwner) return reply(messages.owner);
      if (!quoted) return reply(`Kirim/kutip gambar dengan caption ${cmd}`);
      if (!/image/.test(mime)) {
        return reply(`Kirim/kutip gambar dengan caption ${cmd}`);
      }
      if (/webp/.test(mime)) {
        return reply(`Kirim/kutip gambar dengan caption ${cmd}`);
      }
      let media;
      try {
        media = await sock.downloadAndSaveMediaMessage(quoted);
        await sock.updateProfilePicture(botNumber, { url: media });
        reply('Sukses mengganti pp bot!');
      } catch (err) {
        reply(`Gagal mengganti pp bot: ${err.message}`);
      } finally {
        if (media) fs.unlinkSync(media);
      }
      return true;
    }

    // ================= AUTO READ =================
    case 'autoread': {
      if (!isOwner) return reply(messages.owner);
      if (args[0] === 'on') {
        state.autoread = true;
        reply('✅ Auto Read Message: ON');
      } else if (args[0] === 'off') {
        state.autoread = false;
        reply('❌ Auto Read Message: OFF');
      } else {
        reply(
          `*Auto Read Status:* ${state.autoread ? 'ON' : 'OFF'}\n\nContoh:\n.autoread on\n.autoread off`,
        );
      }
      return true;
    }

    // ================= SELF / PUBLIC =================
    case 'self': {
      if (!isOwner) return reply(messages.owner);
      state.self = true;
      reply('🤖 Bot mode SELF (hanya owner)');
      return true;
    }

    case 'public': {
      if (!isOwner) return reply(messages.owner);
      state.self = false;
      reply('🌍 Bot mode PUBLIC (semua user)');
      return true;
    }

    // ================= PREVIEW DEKORASI PESAN =================
    // .teststyle        → kirim showcase ke chat ini
    // .teststyle 628xxx → kirim showcase ke nomor lain
    case 'teststyle':
    case 'previewstyle': {
      if (!isOwner) return reply(messages.owner);

      const targetArg = (args[0] || '').replace(/[^0-9]/g, '');
      const target = targetArg ? `${targetArg}@s.whatsapp.net` : m.chat;
      const opts = target === m.chat ? { quoted: m } : {};

      // 1/3 — pesan teks + kartu externalAdReply (foto) + label channel
      const ctxCard = await styleContext({
        title: '🎨 TEST STYLE',
        body: 'Kartu dekorasi',
        thumbnailUrl: thumbnail,
      });
      await sock.sendMessage(
        target,
        {
          text: '【 1/3 】Kartu pesan: externalAdReply (foto thumbnail) + label channel + forwarding score.\n\nSemua dekorasi ini dari contextInfo — sekali build, bisa dipakai di pesan mana pun.',
          contextInfo: ctxCard,
        },
        opts,
      );

      // 2/3 — pesan interaktif: foto header + teks + tombol quick reply
      const ctxBtn = await styleContext({
        title: '🎨 TEST STYLE',
        body: 'Interaktif + tombol',
        thumbnailUrl: thumbnail,
      });
      await sock.sendMessage(
        target,
        {
          interactive: {
            header: { image: { url: thumbnail } },
            body: '【 2/3 】Pesan interaktif: foto header + teks + tombol quick reply yang bisa diklik.',
            footer: '◇ ꜱʜɪʀᴏ ʙᴏᴛ ◇',
            nativeFlow: {
              buttons: [
                { type: 'quick_reply', id: '.menu', text: '📜 Menu' },
                { type: 'quick_reply', id: '.ping', text: '🏓 Ping' },
              ],
            },
          },
          contextInfo: ctxBtn,
        },
        opts,
      );

      // 3/3 — contoh alert bergaya (premium/limit/owner-access)
      const ctxAlert = await styleContext({
        title: '💎 PREMIUM FEATURE',
        thumbnailUrl: 'https://files.catbox.moe/7ollwi',
      });
      await sock.sendMessage(
        target,
        {
          text: '【 3/3 】Contoh alert: tiap jenis (premium, limit, owner-access, processing, input) punya kartunya sendiri.',
          contextInfo: ctxAlert,
        },
        opts,
      );

      if (target === m.chat) {
        await reply(
          '✅ Itu 3 gaya pesan utama bot. Kalau suit tinggal bilang; kalau ada yang mau diubah, sebut bagiannya.',
        );
      } else {
        await reply(`✅ Preview dikirim ke ${targetArg}.`);
      }
      return true;
    }

    // ================= CASE MANAGER =================
    case 'getcase': {
      if (!isOwn) return reply(messages.owner);
      if (!text) return reply('namaCase');
      try {
        reply(Case.get(text));
      } catch (e) {
        reply(e.message);
      }
      return true;
    }

    case 'addcase': {
      if (!isOwn) return reply(messages.owner);
      if (!text) return reply('case "namacase":{ ... }');
      try {
        Case.add(text);
        reply('✅ Case berhasil ditambahkan ke custom.js.');
      } catch (e) {
        reply(e.message);
      }
      return true;
    }

    case 'delcase': {
      if (!isOwn) return reply(messages.owner);
      if (!text) return reply('namaCase');
      try {
        Case.delete(text);
        reply(`✅ Case "${text}" berhasil dihapus.`);
      } catch (e) {
        reply(e.message);
      }
      return true;
    }

    case 'listcase': {
      if (!isOwn) return reply(messages.owner);
      try {
        reply('📜 List Case:\n\n' + Case.list());
      } catch (e) {
        reply(e.message);
      }
      return true;
    }

    // ================= OWNER TAMBAHAN =================
    case 'addowner':
    case 'addown': {
      if (!isOwner) return reply(messages.owner);
      if (!m.quoted && !text) return reply('Contoh: .addowner 6285xxxx');

      const raw = m.quoted ? m.quoted.sender.split('@')[0] : text;
      let number = raw.replace(/\D/g, '');
      if (number.startsWith('0')) number = `62${number.slice(1)}`;
      if (number.length < 6) return reply('Nomor tidak valid!');

      const jid = `${number}@s.whatsapp.net`;
      const list = readOwnerList();
      if (list.includes(jid)) return reply(`Nomor ${number} sudah menjadi owner!`);
      if (jid === botNumber) return reply('Tidak bisa menambahkan bot sebagai owner!');

      list.push(jid);
      writeOwnerList(list);
      reply(`Owner berhasil ditambah: ${number} ✅`);
      return true;
    }

    case 'listowner':
    case 'listown': {
      if (!isOwner) return reply(messages.owner);
      const list = readOwnerList();
      if (list.length < 1) return reply('Tidak ada owner tambahan');
      let teks = '\n *#- List all owner tambahan*\n';
      for (const i of list) {
        teks += `\n* ${i.split('@')[0]}\n * *Tag :* @${i.split('@')[0]}\n`;
      }
      await sock.sendMessage(
        m.chat,
        { text: teks, mentions: list, contextInfo: { mentionedJid: list } },
        { quoted: m },
      );
      return true;
    }

    case 'delowner':
    case 'delown': {
      if (!isOwner) return reply(messages.owner);
      if (!m.quoted && !text) return reply('6285###');

      const input = m.quoted
        ? m.quoted.sender
        : `${text.replace(/[^0-9]/g, '')}@s.whatsapp.net`;
      const input2 = input.split('@')[0];

      const configJids = configOwner.map((v) => `${String(v).replace(/[^0-9]/g, '')}@s.whatsapp.net`);
      if (configJids.includes(input) || input === botNumber) {
        return reply('Tidak bisa menghapus owner utama!');
      }

      const list = readOwnerList();
      if (!list.includes(input)) return reply(`Nomor ${input2} bukan owner bot!`);

      list.splice(list.indexOf(input), 1);
      writeOwnerList(list);
      reply('Berhasil menghapus owner ✅');
      return true;
    }

    default:
      return false;
  }
}
