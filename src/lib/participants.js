// Handler event group-participants.update: welcome, goodbye, promote, demote.
// Welcome bisa custom per grup (fitur premium — placeholder {user} {grup}
// {total} dipakai di sini).

import { thumb } from '../config.js';
import { state } from '../state.js';
import { getGroup } from './groups.js';

export default async function GroupParticipants(conn, { id, participants, action, author }) {
  try {
    const meta = await conn.groupMetadata(id);
    const subject = meta.subject;
    const totalMember = meta.participants.length;

    for (const jid of participants) {
      let avatar;
      try {
        avatar = await conn.profilePictureUrl(jid, 'image');
      } catch {
        avatar = thumb;
      }

      const sisaMember = action === 'remove' ? totalMember - 1 : totalMember;
      const number = jid.split('@')[0];

      switch (action) {
        case 'add': {
          if (!state.welcome) return;
          const custom = getGroup(id).customWelcome;
          const teks = custom
            ? custom
                .replaceAll('{user}', `@${number}`)
                .replaceAll('{grup}', subject)
                .replaceAll('{total}', String(sisaMember))
            : `👋 Selamat datang @${number} di *${subject}*\n\n👥 Total member: ${sisaMember}`;
          await conn.sendMessage(id, {
            text: teks,
            mentions: [jid],
            contextInfo: { mentionedJid: [jid] },
          });
          break;
        }

        case 'remove':
          if (!state.goodbye) return;
          await conn.sendMessage(id, {
            text: `👋 Selamat tinggal @${number}\n👥 Sisa member: ${sisaMember}`,
            mentions: [jid],
            contextInfo: { mentionedJid: [jid] },
          });
          break;

        case 'promote':
          if (!author) return;
          await conn.sendMessage(id, {
            text: `👑 @${author.split('@')[0]} promote @${number} jadi admin`,
            mentions: [author, jid],
            contextInfo: { mentionedJid: [author, jid] },
          });
          break;

        case 'demote':
          if (!author) return;
          await conn.sendMessage(id, {
            text: `🚫 @${author.split('@')[0]} demote @${number}`,
            mentions: [author, jid],
            contextInfo: { mentionedJid: [author, jid] },
          });
          break;
      }
    }
  } catch (e) {
    console.error('GroupParticipants Error:', e);
  }
}
