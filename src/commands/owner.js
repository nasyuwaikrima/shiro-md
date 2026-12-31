// Command owner: welcome/goodbye, pp bot, autoread, self/public,
// manage owner tambahan, dan case manager runtime.

import fs from 'node:fs';
import { getOwnerList as readOwnerList, setOwnerList as writeOwnerList } from '../lib/roster.js';
import { owner as configOwner, mess } from '../config.js';
import { state } from '../state.js';
import { styleContext } from '../lib/style.js';
import { Case } from '../lib/case-manager.js';
import {
  banUser,
  unbanUser,
  getBan,
  listBans,
  parseDuration,
  sisaWaktu,
} from '../lib/bans.js';
import {
  setGroupPremium,
  unsetGroupPremium,
  isPremiumGroup,
} from '../lib/groups.js';

/** LID → PN kalau bisa; kalau tidak, return null (jangan tebak). */
async function toPN(sock, jid) {
  if (!jid) return null;
  if (!String(jid).endsWith('@lid')) return jid;
  try {
    return (await sock.signalRepository?.lidMapping?.getPNForLID?.(jid)) || null;
  } catch {
    return null;
  }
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
    sender,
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

    // ================= BAN / UNBAN / BANLIST =================
    case 'ban': {
      if (!isOwner) return alert.ownerAccesAlert(messages.owner);

      // Target: tag > reply > argumen nomor. Sisanya = durasi + alasan.
      let target = m.mentionedJid?.[0] || m.quoted?.sender || null;
      let rest = args;
      if (!target && args.length) {
        const num = args[0].replace(/\D/g, '');
        if (num.length >= 6) {
          target = `${num}@s.whatsapp.net`;
          rest = args.slice(1);
        }
      }
      if (!target) {
        return reply(
          'Siapa yang mau dibanned? Tag/reply/nomor.\nContoh:\n.ban 628xxx 7d spam\n.ban @tag (permanen)',
        );
      }

      const pn = await toPN(sock, target);
      if (!pn) {
        return reply('Nomornya tidak terbaca (LID belum ter-map). Pakai nomor langsung: .ban 628xxx');
      }

      // Owner utama/tambahan & bot tidak bisa dibanned.
      const configJids = configOwner.map((v) => `${String(v).replace(/[^0-9]/g, '')}@s.whatsapp.net`);
      if (configJids.includes(pn) || pn === botNumber || readOwnerList().includes(pn)) {
        return reply('Owner bot tidak bisa dibanned.');
      }
      if (getBan(pn)) return reply('Dia memang sudah dibanned.');

      // Token pertama yang berformat durasi dipakai; sisanya alasan.
      /** @type {number|null} */
      let durationMs = null;
      if (rest.length) {
        const d = parseDuration(rest[0]);
        // Token mirip durasi tapi tidak valid (7dx, 7 jam) jangan diam-diam
        // jadi alasan + ban permanen — tolak dengan format yang benar.
        if (d === undefined && /^\d+\S*$/.test(rest[0])) {
          return reply(
            'Durasi tidak valid. Format: <angka>m|h|d|j atau perm\n' +
              'Contoh: .ban 628xxx 7d spam · .ban 628xxx perm',
          );
        }
        if (d !== undefined) {
          durationMs = d;
          rest = rest.slice(1);
        }
      }
      const reason = rest.join(' ') || '-';

      const record = banUser(pn, { durationMs, reason, by: sender });
      return reply(
        `🚫 Banned *${pn.split('@')[0]}*\nDurasi: ${sisaWaktu(record.until)}\nAlasan: ${reason}`,
      );
    }

    case 'unban': {
      if (!isOwner) return alert.ownerAccesAlert(messages.owner);

      let target = m.mentionedJid?.[0] || m.quoted?.sender || null;
      if (!target && args.length) {
        const num = args[0].replace(/\D/g, '');
        if (num.length >= 6) target = `${num}@s.whatsapp.net`;
      }
      if (!target) return reply('Siapa yang mau di-unban? Tag/reply/nomor.');

      const pn = await toPN(sock, target);
      const removed = pn ? unbanUser(pn) : false;
      return reply(
        removed
          ? `✅ ${pn.split('@')[0]} sudah bebas dari ban.`
          : 'Dia tidak sedang dibanned.',
      );
    }

    case 'banlist': {
      if (!isOwner) return alert.ownerAccesAlert(messages.owner);
      const bans = listBans();
      if (!bans.length) return reply('Tidak ada user yang dibanned.');

      const lines = bans.map((b) =>
        `◉ ${b.jid.split('@')[0]}\n  sisa ${sisaWaktu(b.until)} · oleh ${b.by.split('@')[0]} · ${b.reason}`,
      );
      return reply(`🚫 *Daftar Ban (${bans.length})*\n\n${lines.join('\n')}`);
    }

    // ================= TIER GRUP (PREMIUM) =================
    case 'setgroupprem': {
      if (!isOwner) return alert.ownerAccesAlert(messages.owner);
      if (!m.isGroup) return reply('Jalankan di dalam grup yang mau di-upgrade.');

      // .setgroupprem / .setgroupprem 30d / .setgroupprem perm
      const durationMs = args[0] ? parseDuration(args[0]) : null;
      if (args[0] && durationMs === undefined) {
        return reply('Durasi nggak valid. Contoh: .setgroupprem 30d · .setgroupprem perm');
      }

      const until = setGroupPremium(m.chat, durationMs);
      return reply(
        `💎 Grup ini sekarang *premium*.\n` +
          (until ? `Sewa berlaku sisa: ${sisaWaktu(until)}` : 'Berlaku permanen.'),
      );
    }

    case 'unsetgroupprem': {
      if (!isOwner) return alert.ownerAccesAlert(messages.owner);
      if (!m.isGroup) return reply('Jalankan di dalam grupnya.');

      const removed = unsetGroupPremium(m.chat);
      return reply(
        removed
          ? '✅ Grup ini diturunkan ke tier gratis.'
          : 'Grup ini memang bukan premium.',
      );
    }

    case 'cekpremgroup': {
      if (!isOwner) return alert.ownerAccesAlert(messages.owner);
      if (!m.isGroup) return reply('Jalankan di dalam grupnya.');
      return reply(
        isPremiumGroup(m.chat)
          ? '💎 Grup ini premium.'
          : '🆓 Grup ini tier gratis.',
      );
    }

    // ================= OWNER TAMBAHAN =================
    case 'addowner':
    case 'addown': {
      if (!isOwner) return alert.ownerAccesAlert(messages.owner);
      if (!m.quoted && !text) return reply('Contoh: .addowner 6285xxxx');

      const raw = m.quoted ? m.quoted.sender.split('@')[0] : text;
      let number = raw.replace(/\D/g, '');
      if (number.startsWith('0')) number = `62${number.slice(1)}`;
      if (number.length < 6) return reply('Nomor tidak valid!\nContoh: .addowner 6285xxxx (minimal 6 digit)');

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
        {
          text: teks,
          mentions: list,
          contextInfo: { ...styleContext(), mentionedJid: list },
        },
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
