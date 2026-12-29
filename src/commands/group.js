// Command group: promote/demote, buka/tutup, tagall, hidetag, kick, link.

export async function handle(ctx) {
  const {
    m,
    sock,
    conn,
    text,
    args,
    command,
    reply,
    alert,
    isGroup,
    isOwner,
    isAdmins,
    isBotAdmins,
    participants,
    groupMetadata,
    mess,
    quoted,
    q,
  } = ctx;

  switch (command) {
    // ================= PROMOTE / DEMOTE =================
    case 'demote':
    case 'promote': {
      if (!isGroup) return reply(mess.group);
      if (!isAdmins && !isOwner) return alert.send(mess.admin, '🛡️ ADMIN GROUP ONLY', 'owner');
      if (!isBotAdmins) return alert.send(mess.botadmin, '🛡️ BOT BUKAN ADMIN', 'owner');

      let target;
      if (m.mentionedJid?.[0]) {
        target = m.mentionedJid[0];
      } else if (m.quoted) {
        target = m.quoted.sender;
      } else if (text) {
        target = `${text.replace(/[^0-9]/g, '')}@s.whatsapp.net`;
      } else {
        return reply('@tag/6285###');
      }

      const action = /demote/.test(command) ? 'demote' : 'promote';
      await sock.groupParticipantsUpdate(m.chat, [target], action);
      await sock.sendMessage(
        m.chat,
        {
          text: `Sukses ${action} @${target.split('@')[0]}`,
          mentions: [target],
          contextInfo: { mentionedJid: [target] },
        },
        { quoted: m },
      );
      return true;
    }

    // ================= BUKA / TUTUP GROUP =================
    case 'closegc':
    case 'close':
    case 'opengc':
    case 'open': {
      if (!isGroup) return reply(mess.group);
      if (!isAdmins && !isOwner) return alert.send(mess.admin, '🛡️ ADMIN GROUP ONLY', 'owner');
      if (!isBotAdmins) return alert.send(mess.botadmin, '🛡️ BOT BUKAN ADMIN', 'owner');

      if (/open/.test(command)) {
        if (groupMetadata.announce === false) return true;
        await sock.groupSettingUpdate(m.chat, 'not_announcement');
        reply('✅ Group dibuka untuk semua member');
      } else {
        if (groupMetadata.announce === true) return true;
        await sock.groupSettingUpdate(m.chat, 'announcement');
        reply('🔒 Group ditutup (hanya admin)');
      }
      return true;
    }

    // ================= TAGALL =================
    case 'tagall': {
      if (!isGroup) return reply(mess.group);
      if (!isAdmins && !isOwner) return alert.send(mess.admin, '🛡️ ADMIN GROUP ONLY', 'owner');
      if (!isBotAdmins) return alert.send(mess.botadmin, '🛡️ BOT BUKAN ADMIN', 'owner');

      const textMessage = args.join(' ') || 'nothing';
      let teks = `—tagall message :\n> *${textMessage}*\n\n`;
      for (const mem of participants) {
        teks += `@${(mem.id || '').split('@')[0]}\n`;
      }
      await sock.sendMessage(
        m.chat,
        {
          text: teks,
          mentions: participants.map((a) => a.id),
          contextInfo: { mentionedJid: participants.map((a) => a.id) },
        },
        { quoted: m },
      );
      return true;
    }

    // ================= HIDETAG =================
    case 'h':
    case 'hidetag': {
      if (!isGroup) return reply(mess.group);
      if (!isAdmins && !isOwner) return alert.send(mess.admin, '🛡️ ADMIN GROUP ONLY', 'owner');
      if (!isBotAdmins) return alert.send(mess.botadmin, '🛡️ BOT BUKAN ADMIN', 'owner');

      const mentions = participants.map((a) => a.id);

      if (m.quoted?.fakeObj) {
        await sock.sendMessage(m.chat, {
          forward: m.quoted.fakeObj,
          mentions,
          contextInfo: { mentionedJid: mentions },
        });
      } else {
        await sock.sendMessage(
          m.chat,
          {
            text: q ? q : '',
            mentions,
            contextInfo: { mentionedJid: mentions },
          },
          { quoted: m },
        );
      }
      return true;
    }

    // ================= KICK =================
    case 'kick': {
      if (!isGroup) return reply(mess.group);
      if (!isAdmins && !isOwner) return reply('Khusus Admin!!');
      if (!isBotAdmins) return reply('_Bot Harus Menjadi Admin Terlebih Dahulu_');

      let users;
      if (m.mentionedJid?.[0]) {
        users = m.mentionedJid[0];
      } else if (m.quoted) {
        users = m.quoted.sender;
      } else if (text) {
        users = `${text.replace(/[^0-9]/g, '')}@s.whatsapp.net`;
      } else {
        return reply('Siapa yang mau di kick? @tag atau reply pesan nya.');
      }

      await conn.groupParticipantsUpdate(m.chat, [users], 'remove');
      await reply('*[ Done ]*');
      return true;
    }

    // ================= LINK GROUP =================
    case 'linkgc': {
      if (!isGroup) return reply(mess.group);
      if (!isAdmins && !isOwner) return alert.send(mess.admin, '🛡️ ADMIN GROUP ONLY', 'owner');
      if (!isBotAdmins) return alert.send(mess.botadmin, '🛡️ BOT BUKAN ADMIN', 'owner');

      const code = await sock.groupInviteCode(m.chat);
      const urlGrup = `https://chat.whatsapp.com/${code}`;
      await sock.sendMessage(
        m.chat,
        { text: urlGrup, matchedText: urlGrup },
        { quoted: m },
      );
      return true;
    }

    case 'resetlinkgc': {
      if (!isGroup) return reply(mess.group);
      if (!isAdmins && !isOwner) return alert.send(mess.admin, '🛡️ ADMIN GROUP ONLY', 'owner');
      if (!isBotAdmins) return alert.send(mess.botadmin, '🛡️ BOT BUKAN ADMIN', 'owner');

      await sock.groupRevokeInvite(m.chat);
      reply('Berhasil mereset link grup ✅');
      return true;
    }

    default:
      return false;
  }
}
