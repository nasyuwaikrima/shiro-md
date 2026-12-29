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

    // Baileys 7 mengirim participants sebagai objek { id, pn, lid }, bukan
    // string — normalisasi dulu, kalau langsung jid.split() crash
    // (welcome/goodbye diam saja, kelihatan seperti fitur mati).
    const jids = participants
      .map((p) => (typeof p === 'string' ? p : p?.id || p?.pn || p?.lid))
      .filter(Boolean)
      .map(String);

    for (const jid of jids) {
      let avatar;
      try {
        avatar = await conn.profilePictureUrl(jid, 'image');
      } catch {
        avatar = thumb;
      }

      const sisaMember = action === 'remove' ? totalMember - 1 : totalMember;
      const number = jid.split('@')[0];
      // Mention hanya untuk JID PN — mention @lid bisa bikin pesan
      // di-drop senyap oleh WhatsApp (insiden 29 Des).
      const pnJid = jid.endsWith('@s.whatsapp.net') ? jid : null;
      const authorJid = author
        ? String(typeof author === 'string' ? author : author?.id || author?.pn || '')
        : '';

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
            mentions: pnJid ? [pnJid] : [],
            contextInfo: { mentionedJid: pnJid ? [pnJid] : [] },
          });
          break;
        }

        case 'remove':
          if (!state.goodbye) return;
          await conn.sendMessage(id, {
            text: `👋 Selamat tinggal @${number}\n👥 Sisa member: ${sisaMember}`,
            mentions: pnJid ? [pnJid] : [],
            contextInfo: { mentionedJid: pnJid ? [pnJid] : [] },
          });
          break;

        case 'promote':
          if (!authorJid) return;
          await conn.sendMessage(id, {
            text: `👑 @${authorJid.split('@')[0]} promote @${number} jadi admin`,
            mentions: [authorJid, pnJid].filter(Boolean),
            contextInfo: { mentionedJid: [authorJid, pnJid].filter(Boolean) },
          });
          break;

        case 'demote':
          if (!authorJid) return;
          await conn.sendMessage(id, {
            text: `🚫 @${authorJid.split('@')[0]} demote @${number}`,
            mentions: [authorJid, pnJid].filter(Boolean),
            contextInfo: { mentionedJid: [authorJid, pnJid].filter(Boolean) },
          });
          break;
      }
    }
  } catch (e) {
    console.error('GroupParticipants Error:', e);
  }
}
