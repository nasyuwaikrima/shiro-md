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
    botNumber,
  } = ctx;

  /**
   * Target user dari tag/reply/nomor. Return null kalau tidak ada target
   * valid — pemanggil yang membuat pesan penolakannya.
   */
  const resolveTarget = () => {
    if (m.mentionedJid?.[0]) return m.mentionedJid[0];
    if (m.quoted?.sender) return m.quoted.sender;
    const num = (text || '').replace(/[^0-9]/g, '');
    // Nomor terlalu pendek pasti bukan JID WA valid (biar tidak jadi
    // "@s.whatsapp.net" kosong yang membuat API error).
    return num.length >= 6 ? `${num}@s.whatsapp.net` : null;
  };

  switch (command) {
    // ================= PROMOTE / DEMOTE =================
    case 'demote':
    case 'promote': {
      if (!isGroup) return reply(mess.group);
      if (!isAdmins && !isOwner) return alert.send(mess.admin, '🛡️ ADMIN GROUP ONLY', 'owner');
      if (!isBotAdmins) return alert.send(mess.botadmin, '🛡️ BOT BUKAN ADMIN', 'owner');

      const target = resolveTarget();
      if (!target) return reply('Tag orangnya, reply pesannya, atau tulis nomornya (628xxx).');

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
      if (!isAdmins && !isOwner) return alert.send(mess.admin, '🛡️ ADMIN GROUP ONLY', 'owner');
      if (!isBotAdmins) return alert.send(mess.botadmin, '🛡️ BOT BUKAN ADMIN', 'owner');

      const target = resolveTarget();
      if (!target) return reply('Siapa yang mau di kick? @tag, reply pesannya, atau tulis nomornya.');

      // Jangan sampai bot meng-kick dirinya sendiri gara-gara user reply
      // pesan bot lalu .kick tanpa tag.
      if (target === botNumber) return reply('Aku nggak bisa kick diri sendiri 😅');
      if (target === groupOwner) return reply('Dia superadmin group — tidak bisa di-kick.');

      await conn.groupParticipantsUpdate(m.chat, [target], 'remove');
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
