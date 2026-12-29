// Command owner: welcome/goodbye, pp bot, autoread, self/public,
// manage owner tambahan, dan case manager runtime.

import fs from 'node:fs';
import { OWNER_DB } from '../paths.js';
import { owner as configOwner, mess } from '../config.js';
import { state } from '../state.js';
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
    alert,
    isOwn,
    isOwner,
    quoted,
    mime,
    mess: messCtx,
    botNumber,
  } = ctx;
  const messages = messCtx || mess;

  switch (command) {
    // ================= WELCOME / GOODBYE =================
    case 'welcome': {
      if (!isOwner) return alert.ownerAccesAlert(messages.owner);
      state.welcome = args[0] === 'on';
      reply(`—Welcome ${state.welcome ? 'ON' : 'OFF'}`);
      return true;
    }

    case 'goodbye': {
      if (!isOwner) return alert.ownerAccesAlert(messages.owner);
      state.goodbye = args[0] === 'on';
      reply(`—Goodbye ${state.goodbye ? 'ON' : 'OFF'}`);
      return true;
    }

    // ================= PROFILE PICTURE BOT =================
    case 'delppbot': {
      if (!isOwner) return alert.ownerAccesAlert(messages.owner);
      await sock.removeProfilePicture(sock.user.id);
      reply('Berhasil Menghapus Gambar Profil Bot');
      return true;
    }

    case 'setbotpp':
    case 'setppbot': {
      if (!isOwner) return alert.ownerAccesAlert(messages.owner);
      // mime kosong = pesan tanpa media (quoted dari ctx selalu terisi —
      // fallback ke m sendiri), jadi cukup satu cek mime di sini.
      if (!/image/.test(mime) || /webp/.test(mime)) {
        return reply(`Kirim/kutip gambar (bukan sticker) dengan caption ${cmd}`);
      }
      let media;
      try {
        media = await sock.downloadAndSaveMediaMessage(quoted);
        await sock.updateProfilePicture(botNumber, { url: media });
        reply('Sukses mengganti pp bot!');
      } catch (err) {
        reply(`Gagal mengganti pp bot: ${err.message}`);
      } finally {
        // File bisa saja belum terbentuk kalau download gagal — jangan
        // biarkan unlink menimpa error aslinya.
        if (media) fs.promises.unlink(media).catch(() => {});
      }
      return true;
    }

    // ================= AUTO READ =================
    case 'autoread': {
      if (!isOwner) return alert.ownerAccesAlert(messages.owner);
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
      if (!isOwner) return alert.ownerAccesAlert(messages.owner);
      state.self = true;
      reply('🤖 Bot mode SELF (hanya owner)');
      return true;
    }

    case 'public': {
      if (!isOwner) return alert.ownerAccesAlert(messages.owner);
      state.self = false;
      reply('🌍 Bot mode PUBLIC (semua user)');
      return true;
    }

    // ================= CASE MANAGER =================
    case 'getcase': {
      if (!isOwn) return alert.ownerAccesAlert(messages.owner);
      if (!text) return reply('namaCase');
      try {
        reply(Case.get(text));
      } catch (e) {
        reply(e.message);
      }
      return true;
    }

    case 'addcase': {
      if (!isOwn) return alert.ownerAccesAlert(messages.owner);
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
      if (!isOwn) return alert.ownerAccesAlert(messages.owner);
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
      if (!isOwn) return alert.ownerAccesAlert(messages.owner);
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
      if (!isOwner) return alert.ownerAccesAlert(messages.owner);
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
      if (!isOwner) return alert.ownerAccesAlert(messages.owner);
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
      if (!isOwner) return alert.ownerAccesAlert(messages.owner);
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
