// Handler event group-participants.update: welcome, goodbye, promote, demote.

import { thumb } from '../config.js';
import { state } from '../state.js';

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
        case 'add':
          if (!state.welcome) return;
          await conn.sendMessage(id, {
            text: `👋 Selamat datang @${number} di *${subject}*\n\n👥 Total member: ${sisaMember}`,
            mentions: [jid],
            contextInfo: { mentionedJid: [jid] },
          });
          break;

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
