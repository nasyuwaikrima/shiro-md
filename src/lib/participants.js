// Handler event group-participants.update: welcome, goodbye, promote, demote.
// Welcome custom berjenjang via getGroupConfig(): org → workspace → grup
// (groups.json / .welcomeset) — paling spesifik menang. Placeholder
// {user} {grup} {total} dipakai di sini.
//
// Desain pesan biasa v2 (approve 30 Des): semua event grup = kartu
// interaktif bentuk .groupinfo — header foto grup (fallback banner bot) +
// kotak + tombol. Mention hanya JID PN: mention @lid bisa bikin pesan
// di-drop senyap oleh WhatsApp (insiden 29 Des).

import { thumbnail } from '../config.js';
import { state } from '../state.js';
import { getGroupConfig, isQuietHours } from './organization.js';
import { processJoinEvent, jidOf } from './entry-security.js';
import { guardianActive } from './guardian.js';
import { recordMembership } from './analytics-store.js';
import { handleBotRoleChange } from './recovery.js';
import { AlertMessage } from './alert.js';
import { box } from './style.js';
import { createLogger } from '../infrastructure/logger/logger.js';

const log = createLogger('participants');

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

    // Identitas bot ternormalisasi (device suffix dibuang) — dipakai
    // entry security & recovery.
    const norm = (j) => String(j).replace(/:\d+@/, '@');
    const botIds = [conn.user?.id, conn.user?.lid].filter(Boolean).map(norm);

    // Analitik agregat (M10): hanya grup aktif, angka saja tanpa identitas.
    if ((action === 'add' || action === 'remove') && jids.length && guardianActive(id)) {
      recordMembership(id, action === 'add' ? 'join' : 'leave', { count: jids.length });
    }

    // Entry Security (M8): audit join/leave + anti-raid/cooldown/verifikasi.
    // Dijalankan di luar loop kartu supaya kegagalan API tidak mematikan welcome.
    try {
      const sameUser = (p) => {
        const ids = [p.id, p.pn, p.lid].filter(Boolean).map(norm);
        return ids.some((x) => botIds.includes(x));
      };
      const isAdminEntry = (p) => p?.admin === 'admin' || p?.admin === 'superadmin';
      const botIsAdmin = meta.participants.some((p) => sameUser(p) && isAdminEntry(p));
      const authorJid = author ? jidOf(author) : null;
      const authorEntry = authorJid
        ? meta.participants.find((p) => [p.id, p.pn, p.lid].map(String).includes(authorJid))
        : null;
      const addedByNonAdmin = Boolean(
        action === 'add' && authorJid && !isAdminEntry(authorEntry),
      );
      await processJoinEvent(conn, {
        chat: id,
        jids,
        action,
        author: authorJid,
        botIsAdmin,
        addedByNonAdmin,
      });
    } catch (e) {
      log.error('Entry security error', { error: e, jid: id });
    }

    // Guardian Recovery (M12): bot dicabut admin / dikeluarkan → owner
    // dikabari proteksinya mati; dipromosikan lagi → kabar pulih. DM owner
    // bukan kartu grup, jadi tidak terpengaruh jam tenang.
    try {
      await handleBotRoleChange(conn, {
        chat: id, action, subject, jids, botIds, author,
      });
    } catch (e) {
      log.error('Recovery error', { error: e, jid: id });
    }

    const card = new AlertMessage(conn, { chat: id });

    // Jam tenang: kartu event grup (welcome/goodbye/promote/demote) tidak
    // dikirim — grup benar-benar hening. Keamanan (antilink) tetap jalan.
    const senyap = isQuietHours(id);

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

      switch (action) {
        case 'add': {
          if (senyap) break;
          const cfgJoin = getGroupConfig(id);
          if (state.welcome) {
            const custom = cfgJoin.customWelcome;
            if (custom) {
              // Template custom owner/premium — teks apa adanya, tanpa kotak.
              const teks = custom
                .replaceAll('{user}', `@${number}`)
                .replaceAll('{grup}', subject)
                .replaceAll('{total}', String(sisaMember));
              await kirim(subject, teks, mentions);
            } else {
              await kirim(
                subject,
                box('👋 Welcome', [
                  `@${number} join di *${subject}*`,
                  `👥 Member sekarang: ${sisaMember}`,
                ]),
                mentions,
              );
            }
          }
          // Auto rules: peraturan grup ikut dikirim saat member baru masuk.
          if (cfgJoin.rules) {
            await kirim('📜 Peraturan Grup', cfgJoin.rules, mentions);
          }
          break;
        }

        case 'remove': {
          if (senyap) break;
          if (!state.goodbye) return;
          const customBye = getGroupConfig(id).customGoodbye;
          if (customBye) {
            const teksBye = customBye
              .replaceAll('{user}', `@${number}`)
              .replaceAll('{grup}', subject)
              .replaceAll('{total}', String(sisaMember));
            await kirim(subject, teksBye, mentions);
          } else {
            await kirim(
              subject,
              box('👋 Goodbye', [
                `@${number} sudah keluar`,
                `👥 Sisa member: ${sisaMember}`,
              ]),
              mentions,
            );
          }
          break;
        }

        case 'promote': {
          if (senyap) break;
          if (!authorJid) return;
          const list = [authorJid, ...mentions];
          await kirim(
            subject,
            box('👑 Promote', [
              `@${authorJid.split('@')[0]} promote @${number}`,
              `jadi admin *${subject}*`,
            ]),
            list,
          );
          break;
        }

        case 'demote': {
          if (senyap) break;
          if (!authorJid) return;
          const list = [authorJid, ...mentions];
          await kirim(
            subject,
            box('🚫 Demote', [
              `@${authorJid.split('@')[0]} demote @${number}`,
            ]),
            list,
          );
          break;
        }
      }
    }
  } catch (e) {
    log.error('GroupParticipants error', { error: e, jid: id });
  }
}
