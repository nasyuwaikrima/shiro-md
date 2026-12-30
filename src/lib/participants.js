// Handler event group-participants.update: welcome, goodbye, promote, demote.
// Welcome bisa custom per grup (fitur premium — placeholder {user} {grup}
// {total} dipakai di sini).
//
// Desain pesan biasa v2 (approve 30 Des): semua event grup = kartu
// interaktif bentuk .groupinfo — header foto grup (fallback banner bot) +
// kotak + tombol. Mention hanya JID PN: mention @lid bisa bikin pesan
// di-drop senyap oleh WhatsApp (insiden 29 Des).

import { thumbnail } from '../config.js';
import { state } from '../state.js';
import { getGroup } from './groups.js';
import { AlertMessage } from './alert.js';
import { box } from './style.js';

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

    // Header kartu: foto grup asli; gagal/null → banner bot (pola groupinfo).
    let header = thumbnail;
    try {
      header = (await conn.profilePictureUrl(id, 'image')) || thumbnail;
    } catch {
      // grup tanpa foto / API menolak — pakai banner bot
    }

    const card = new AlertMessage(conn, { chat: id });

    for (const jid of jids) {
      const sisaMember = action === 'remove' ? totalMember - 1 : totalMember;
      const number = jid.split('@')[0];
      const pnJid = jid.endsWith('@s.whatsapp.net') ? jid : null;
      const mentions = pnJid ? [pnJid] : [];
      const authorJid = author
        ? String(typeof author === 'string' ? author : author?.id || author?.pn || '')
        : '';

      const kirim = (title, body, mentionList) =>
        card.card({
          title,
          body,
          thumbUrl: header,
          mentions: mentionList,
          chat: id,
          quoted: null,
        });

      // Judul kartu = nama event (pola sama dengan kartu hasil command:
      // tujuan di judul 【 】, konteks di kotak) — dulu judul kartu berisi
      // nama grup, tidak konsisten dengan permukaan lain.
      switch (action) {
        case 'add': {
          if (!state.welcome) return;
          const custom = getGroup(id).customWelcome;
          if (custom) {
            // Template custom owner/premium — teks apa adanya, tanpa kotak.
            const teks = custom
              .replaceAll('{user}', `@${number}`)
              .replaceAll('{grup}', subject)
              .replaceAll('{total}', String(sisaMember));
            await kirim('👋 Welcome', teks, mentions);
          } else {
            await kirim(
              '👋 Welcome',
              box(subject, [
                `@${number} baru join`,
                `👥 Member sekarang: ${sisaMember}`,
              ]),
              mentions,
            );
          }
          break;
        }

        case 'remove':
          if (!state.goodbye) return;
          await kirim(
            '👋 Goodbye',
            box(subject, [
              `@${number} sudah keluar`,
              `👥 Sisa member: ${sisaMember}`,
            ]),
            mentions,
          );
          break;

        case 'promote': {
          if (!authorJid) return;
          const list = [authorJid, ...mentions];
          await kirim(
            '👑 Promote',
            box(subject, [
              `@${authorJid.split('@')[0]} promote @${number}`,
              'jadi admin grup',
            ]),
            list,
          );
          break;
        }

        case 'demote': {
          if (!authorJid) return;
          const list = [authorJid, ...mentions];
          await kirim(
            '🚫 Demote',
            box(subject, [
              `@${authorJid.split('@')[0]} demote @${number}`,
              'jadi anggota',
            ]),
            list,
          );
          break;
        }
      }
    }
  } catch (e) {
    console.error('GroupParticipants Error:', e);
  }
}
