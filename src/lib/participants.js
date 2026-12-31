// Handler event group-participants.update: welcome, goodbye, promote, demote.
// Welcome custom berjenjang via getGroupConfig(): org → workspace → grup
// (groups.json / .welcomeset) — paling spesifik menang. Placeholder
// {user} {grup} {total} dipakai di sini.
//
// Desain pesan biasa v2 (approve 30 Des): semua event grup = kartu
// interaktif bentuk .groupinfo — header foto grup (fallback banner bot) +
// kotak + tombol. Mention hanya JID PN: mention @lid bisa bikin pesan
// di-drop senyap oleh WhatsApp (insiden 29 Des).
//
// Kartu batch (M15 / Fase 02): satu event dengan banyak member = SATU
// kartu gabungan, bukan N kartu — anti-spam dari bot sendiri (add
// massal / kick raid dulu membanjiri grup). Member tunggal tetap-format
// lama; aturan grup ikut terkirim sekali per event.

import { thumbnail } from '../config.js';
import { state } from '../state.js';
import { getGroupConfig, isQuietHours } from './organization.js';
import { processJoinEvent, jidOf } from './entry-security.js';
import { guardianActive } from './guardian.js';
import { recordMembership } from './analytics-store.js';
import { handleBotRoleChange } from './recovery.js';
import { findNameByJid, updateIdentity } from './users.js';
import { findRecentPushName } from '../core/store.js';
import { AlertMessage } from './alert.js';
import { box } from './style.js';
import { createLogger } from '../infrastructure/logger/logger.js';

const log = createLogger('participants');

/** LID → PN via signal repository lokal; PN lolos apa adanya. Gagal → null. */
async function resolvePn(sock, jid) {
  const j = String(jid || '');
  if (!j) return null;
  if (j.endsWith('@s.whatsapp.net')) return j;
  try {
    const pn = await sock.signalRepository?.lidMapping?.getPNForLID?.(j);
    return pn || null;
  } catch {
    return null;
  }
}

/**
 * Label orang untuk kartu (M19/M20): nama pushname bila pernah terlihat
 * (record user → fallback riwayat pesan store), plus mention PN yang
 * ter-resolve — di klien WhatsApp mention PN tampil sebagai nama
 * kontak yang tersimpan.
 */
async function resolveOrang(sock, jid) {
  const pn = await resolvePn(sock, jid);
  const mention = pn && pn.endsWith('@s.whatsapp.net') ? pn : null;
  const num = String(mention || jid).split('@')[0];
  let nama = findNameByJid(jid) || (pn ? findNameByJid(pn) : null);
  if (!nama) {
    // M20: fallback riwayat pesan (history-sync & drop queue tersimpan
    // di store meski tak lewat handler) — hasil dipakai sekaligus
    // dipersist ke record user supaya lookup berikutnya instan.
    const dariRiwayat =
      findRecentPushName(jid) || (pn ? findRecentPushName(pn) : null);
    if (dariRiwayat) {
      nama = dariRiwayat;
      updateIdentity(jid, { name: nama, pn: pn || null });
    }
  }
  return { mention, label: nama ? `*${nama}* (@${num})` : `@${num}` };
}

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

    if (!senyap && jids.length) {
      // M19: nama tampil alih-alih JID mentah — resolve LID→PN untuk
      // mention, lalu cari pushname di record user bila pernah terlihat.
      const people = [];
      for (const j of jids) {
        people.push(await resolveOrang(conn, j));
      }
      const userLabel = people.map((p) => p.label).join(', ');
      const pnList = people.map((p) => p.mention).filter(Boolean);
      const authorJid = author
        ? String(typeof author === 'string' ? author : author?.id || author?.pn || '')
        : '';
      const authorOrang = authorJid ? await resolveOrang(conn, authorJid) : null;
      const authorLabel = authorOrang?.label || authorJid;

      const kirim = (title, body, mentionList) =>
        card.card({
          title,
          body,
          thumbUrl: header,
          mentions: mentionList,
          chat: id,
          quoted: null,
        });

      if (action === 'add') {
        const cfgJoin = getGroupConfig(id);
        if (state.welcome) {
          const custom = cfgJoin.customWelcome;
          if (custom) {
            // Template custom owner/premium — teks apa adanya, tanpa kotak.
            const teks = custom
              .replaceAll('{user}', userLabel)
              .replaceAll('{grup}', subject)
              .replaceAll('{total}', String(totalMember));
            await kirim(subject, teks, pnList);
          } else {
            await kirim(
              subject,
              box('👋 Welcome', [
                `${userLabel} join di *${subject}*`,
                `👥 Member sekarang: ${totalMember}`,
              ]),
              pnList,
            );
          }
        }
        // Auto rules: peraturan grup ikut terkirim — sekali per event,
        // bukan sekali per member (batch anti-spam).
        if (cfgJoin.rules) {
          await kirim('📜 Peraturan Grup', cfgJoin.rules, pnList);
        }
      } else if (action === 'remove' && state.goodbye) {
        const sisaMember = Math.max(0, totalMember - jids.length);
        const customBye = getGroupConfig(id).customGoodbye;
        if (customBye) {
          const teksBye = customBye
            .replaceAll('{user}', userLabel)
            .replaceAll('{grup}', subject)
            .replaceAll('{total}', String(sisaMember));
          await kirim(subject, teksBye, pnList);
        } else {
          await kirim(
            subject,
            box('👋 Goodbye', [
              `${userLabel} sudah keluar`,
              `👥 Sisa member: ${sisaMember}`,
            ]),
            pnList,
          );
        }
      } else if (action === 'promote' && authorJid) {
        await kirim(
          subject,
          box('👑 Promote', [
            `${authorLabel} promote ${userLabel}`,
            `jadi admin *${subject}*`,
          ]),
          [authorOrang?.mention || authorJid, ...pnList],
        );
      } else if (action === 'demote' && authorJid) {
        await kirim(
          subject,
          box('🚫 Demote', [
            `${authorLabel} demote ${userLabel}`,
          ]),
          [authorOrang?.mention || authorJid, ...pnList],
        );
      }
    }
  } catch (e) {
    log.error('GroupParticipants error', { error: e, jid: id });
  }
}
