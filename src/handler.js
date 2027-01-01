// Handler pesan masuk: bangun context (user, group, permission, quoted),
// teruskan ke plugin, lalu ke command.
//
// Restorasi dari Shiro.js (2300+ baris) — logika dispatch dipisah ke
// src/commands/, test-case mati dibuang, typo `relply` diperbaiki, dan
// check owner/premium kini sadar-LID (sender di group bisa berupa JID @lid).

import { getInteractiveResponse } from '@whiskeysockets/baileys';
import { ownerJids, premiumJids } from './lib/roster.js';
import { owner as configOwner, mess, prefa } from './config.js';
import { state } from './state.js';
import {
  getUser,
  createUser,
  kurangiLimit,
  addExp,
  EXP_PER_COMMAND,
  updateIdentity,
} from './lib/users.js';
import { AlertMessage } from './lib/alert.js';
import { startFeedback, endFeedback, lightFeedback, reactOnly } from './lib/feedback.js';
import { cekJawaban } from './lib/games.js';
import {
  cekJawabanFamily100,
  cekJawabanSusunkata,
  cekJawabanAsotika,
} from './lib/games-extra.js';
import { castVote, hasVoted, getActiveVote } from './lib/engagement.js';
import { answerForm } from './lib/forms.js';
import { tanyaShiro, teksDariMention, bolehTanya } from './lib/ai.js';
import { getBan, bolehNotifikasi, sisaWaktu } from './lib/bans.js';
import {
  effectiveBotMode,
  getAfkStatus,
  getFaqReply,
  isSharedBlacklistEnabled,
} from './lib/groups.js';
import { getSharedBan } from './lib/shared-blacklist.js';
import { cachePdf } from './lib/pdf-tool.js';
import { hasEntitlement } from './lib/subscription.js';
import { isQuietHours, resolveGroupOrg } from './lib/organization.js';
import { can as canPermission } from './lib/permissions.js';
import { isNewMemberRestricted } from './lib/entry-security.js';
import { recordMessage, recordCommand } from './lib/analytics-store.js';
import { recordChatMessage } from './lib/chat-stats.js';
import {
  evaluate as evaluateGuardian,
  guardianActive,
  guardianPolicy,
  isMuted,
  getMute,
  getGroupBan,
  bolehNotifMute,
} from './lib/guardian.js';
import { aiRiskSignal } from './lib/smart-moderation.js';
import { cacheGroupMetadata } from './core/store.js';
import { wasSentByUs } from './core/socket-extras.js';
import { handlePlugins, pluginMatches, loadPlugins } from './core/plugin-loader.js';
import { dispatchCommand } from './commands/index.js';
import { isKnownCommand, commandMeta } from './lib/registry.js';
import { fetchJson, sleep, formatSize } from './utils/message.js';
import { styleContext, newsletterInfo } from './lib/style.js';
import { smsg } from './core/serializer.js';
import { createLogger } from './infrastructure/logger/logger.js';
import { classifyError } from './errors/index.js';

const log = createLogger('handler');

const allIdsOf = (p) => [p.id, p.lid, p.pn].filter(Boolean);

/**
 * Resolve JID LID → PN (nomor HP) lewat lidMapping. Era LID WhatsApp memberi
 * dua ID untuk satu akun, dan kirim/referensi ke JID LID terbukti bisa gagal
 * senyap — jadi selalu coba resolve ke PN lebih dulu. Null kalau bukan LID,
 * mapping belum ada, atau lookup gagal; pemanggil yang memutuskan fallback.
 */
async function pnForLid(sock, jid) {
  if (!jid?.endsWith('@lid')) return null;
  try {
    return (await sock.signalRepository?.lidMapping?.getPNForLID?.(jid)) ?? null;
  } catch {
    return null;
  }
}

export default async function handler(sock, m) {
  try {
    // ---- Filter protokol ----
    if (!m.message) return;
    // Echo pesan kiriman bot sendiri (pesan ketikan owner dari HP tetap diproses).
    if (m.fromMe && wasSentByUs(m.id)) return;

    // Age guard: setelah restart/redelivery, WhatsApp bisa menghantarkan
    // pesan lama lagi. Membalas pesan basi = spam. Lewati yang lebih tua
    // dari 10 menit.
    const rawTs = m.messageTimestamp;
    const tsSec =
      typeof rawTs === 'object' && rawTs?.toNumber
        ? rawTs.toNumber()
        : Number(rawTs ?? 0);
    if (tsSec && Date.now() - tsSec * 1000 > 10 * 60 * 1000) return;

    // ---- Identitas pengirim (bisa JIDPN atau LID) ----
    const sender = m.sender;
    const senderNumbers = [sender, m.senderAlt].filter(Boolean);
    const senderNumber = (sender || '').split('@')[0];
    const botNumber = sock.decodeJid(sock.user.id);

    // Sender: tambah PN ke daftar identitas (lewat pnForLid) supaya check
    // owner/premium tetap benar saat WhatsApp hanya memberi LID.
    for (const j of [...senderNumbers]) {
      const pn = await pnForLid(sock, j);
      if (pn && !senderNumbers.includes(pn)) senderNumbers.push(pn);
    }

    // Delivery: balas via PN kalau chat berupa LID — thread DM sama, PN arah
    // yang reliable (kirim ke JID LID bisa gagal senyap).
    const chatPn = await pnForLid(sock, m.chat);
    if (chatPn) m.chat = chatPn;

    const ownerSet = new Set([
      botNumber,
      ...ownerJids.get(),
      ...configOwner.map((v) => `${String(v).replace(/[^0-9]/g, '')}@s.whatsapp.net`),
    ]);
    const isOwner = senderNumbers.some((j) => ownerSet.has(j));
    // PN hasil resolve LID — dipakai fitur yang menyimpan/nyocokkan nomor
    // akun (role organisasi). Null bila LID belum ter-mapping (fail-closed).
    const senderPn = senderNumbers.find((j) => j.endsWith('@s.whatsapp.net')) || null;

    const premiumSet = premiumJids.get();
    // M3 compatibility mode: premium.json (legacy) ATAU langganan aktif
    // dengan entitlement premiumFeatures — subscription jadi lapisan
    // tambahan tanpa mengubah jalur lama (migrasi penuh di M7).
    // Diisi ulang di blok grup: member grup Group Pro ikut premium
    // selama berada di dalam grupnya.
    let isPremium =
      senderNumbers.some(
        (j) => premiumSet.has(j) || hasEntitlement(j, 'premiumFeatures'),
      );

    // ---- Mode self (hanya owner yang bisa pakai bot) ----
    if (state.self && !isOwner) return;

    // ---- Body & command ----
    // Balasan tombol/list interaktif jadi command lewat `id` tombol
    // (normalize oleh getInteractiveResponse, docs: interactive-messages).
    const interactive = getInteractiveResponse(m);
    const body = interactive?.id || (typeof m.body === 'string' ? m.body : '');
    // Prefix terpanjang yang cocok; '' di config.prefa = command tanpa prefix.
    const matchedPrefix = prefa
      .filter((p) => body.startsWith(p))
      .sort((a, b) => b.length - a.length)[0];
    const prefix = matchedPrefix ?? '';
    const isCmd = matchedPrefix !== undefined;
    const command = isCmd
      ? body
          .slice(prefix.length)
          .trim()
          .split(' ')
          .shift()
          .toLowerCase()
      : '';
    const cmd = prefix + command;
    const args = body.trim().split(/ +/).slice(1);
    const text = args.join(' ');
    const q = text;

    // Analitik agregat (M10): hanya grup aktif, angka tanpa isi/identitas.
    if (m.isGroup && guardianActive(m.chat)) {
      recordMessage(m.chat);
      recordChatMessage(m.chat, {
        sender: senderPn || sender,
        name: m.pushName || '',
        text: body,
      });
    }

    // ---- Ban enforcement (fase 6) ----
    // User banned ditolak di sini — SEBELUM group metadata & user DB
    // diproses (hemat kerja, spam ban tidak membebani). Satu pintu yang
    // tetap terbuka: command .owner, biar ada jalur lapor/minta ampun.
    // Owner tidak pernah kena (ban menyasar user biasa).
    if (!isOwner) {
      const ban = senderNumbers.map(getBan).find(Boolean);
      if (ban && command !== 'owner') {
        if (bolehNotifikasi(sender)) {
          await new AlertMessage(sock, m).send(
            `Kamu dibanned oleh owner.\n\n` +
              `Sisa: ${sisaWaktu(ban.until)}\nAlasan: ${ban.reason}\n\n` +
              `Kira-kira salah? Chat owner: .owner`,
            '🚫 KAMU DIBANNED',
            'limit',
          );
        }
        return;
      }
    }

    const pushname = m.pushName || 'No Name';

    // ---- Quoted & media ----
    const quoted = m.quoted || m;
    const mime = (quoted.msg || quoted).mimetype || '';
    const qmsg = quoted.msg || quoted;
    const isMedia = /image|video|sticker|audio/.test(mime);

    // ---- Group ----
    const isGroup = m.isGroup;
    const isPrivate = !isGroup;
    let groupMetadata = {};
    let participants = [];
    let groupOwner = '';
    let groupAdminIds = [];
    let isBotAdmins = false;
    let isAdmins = false;
    let isGroupOwner = false;
    /** ID bot dalam semua format yang dikenal grup (PN + LID). */
    let botIds = new Set();

    if (isGroup) {
      groupMetadata = await sock.groupMetadata(m.chat).catch(() => ({}));
      if (groupMetadata.id) cacheGroupMetadata(m.chat, groupMetadata);

      participants = (groupMetadata.participants || []).map((p) => ({
        id: p.id || null,
        jid: p.id || null, // kompatibilitas plugin lawas yang baca p.jid
        lid: p.lid || null,
        pn: p.phoneNumber || null,
        admin: p.admin === 'superadmin' || p.admin === 'admin' ? p.admin : null,
        full: p,
      }));

      groupAdminIds = participants.filter((p) => p.admin).flatMap(allIdsOf);

      const ownerCandidate = participants.find((p) => p.admin === 'superadmin');
      groupOwner = ownerCandidate?.pn || ownerCandidate?.id || '';

      // ID bot dalam semua format yang dikenal group (PN + LID).
      const botParticipant = participants.find(
        (p) => p.pn === botNumber || p.id === botNumber,
      );
      botIds = new Set([botNumber, botParticipant?.lid].filter(Boolean));

      isBotAdmins = groupAdminIds.some((id) => botIds.has(id));
      isAdmins = participants.some(
        (p) => p.admin && senderNumbers.some((j) => allIdsOf(p).includes(j)),
      );
      isGroupOwner = senderNumbers.some((j) => j === groupOwner);
    }

    // ---- User DB ----
    let user = getUser(sender);
    if (!user) user = createUser(sender);

    // Identitas (M19): pushname + PN resolve disimpan di record user —
    // sumber nama untuk welcome/goodbye & kartu organisasi. Hemat tulis
    // (updateIdentity save hanya saat nilai berubah).
    if (m.pushName || senderPn) {
      updateIdentity(sender, { name: m.pushName, pn: senderPn });
    }

    // ---- Helpers ----
    // Semua balasan teks wajib membawa contextInfo gaya Shiro — termasuk
    // label "Diteruskan dari channel" (forwardedNewsletterMessageInfo),
    // identitas inti pesan bot. styleContext terbukti delivery-safe.
    const reply = (teks) =>
      sock.sendMessage(
        m.chat,
        { text: teks, contextInfo: styleContext() },
        { quoted: m },
      );
    const alert = new AlertMessage(sock, m);

    // ---- Struktur komunitas (Pillar 03) — diresolvakan sekali per pesan,
    // dipakai antilink terpusat & ctx. ----
    const groupOrg = isGroup ? resolveGroupOrg(m.chat) : null;

    // ---- Guardian Engine (Phase 1 Full Control) ----
    // Satu pintu evaluasi: antilink WA, antilink strict, antispam,
    // antiflood → warning → punishment (warn/mute/kick) → incident.
    // Bot wajib admin untuk hak hapus/kick; tanpa hak, guardian diam
    // (fail-safe, tidak ada tindakan setengah jalan). Admin & owner lolos.
    if (isGroup && !isAdmins && !isOwner && isBotAdmins) {
      // Smart Moderation (M11): sinyal AI hanya advisory — policy engine
      // tetap yang memutuskan aksi; gagal/timeout = tanpa sinyal AI.
      let aiRisk = null;
      if (guardianActive(m.chat)) {
        const smart = guardianPolicy(m.chat).smartModeration;
        if (smart?.enabled && smart.ai) {
          aiRisk = await aiRiskSignal({ chat: m.chat, text: m.body || '', config: smart })
            .catch(() => null);
        }
      }
      const hasil = evaluateGuardian({
        chat: m.chat,
        sender: m.sender,
        target: senderPn || m.sender,
        isAdmin: isAdmins,
        isOwner,
        isBotAdmin: isBotAdmins,
        text: m.body || '',
        mtype: m.mtype || '',
        forwarded: Boolean(m.msg?.contextInfo?.isForwarded || m.message?.contextInfo?.isForwarded),
        mentionCount: (m.mentionedJid || []).length,
        aiRisk,
      });
      if (hasil && hasil.action !== 'flag') {
        try {
          await sock.sendMessage(m.chat, { delete: m.key });
        } catch {
          // delete gagal (permission berubah) — lanjut ke notifikasi
        }
        if (hasil.action === 'kick') {
          try {
            await sock.groupParticipantsUpdate(m.chat, [m.sender], 'remove');
          } catch {
            // superadmin / wewenang berubah — insiden sudah tercatat
          }
        }
        // Peringatan TANPA quote pesan asli (link sudah terhapus).
        // Jam tenang: penghapusan tetap jalan, peringatan disenyapkan.
        if (!isQuietHours(m.chat)) {
          const pelanggarJid =
            senderNumbers.find((j) => j.endsWith('@s.whatsapp.net')) || senderPn;
          const contextInfo = styleContext();
          const ekor =
            hasil.action === 'kick'
              ? ' → dikeluarkan dari grup'
              : hasil.action === 'mute'
                ? ' → dibisukan 1 jam'
                : '';
          const teks = `⚠️ ${hasil.reason} — dihapus (pelanggaran ke-${hasil.count})${ekor}.`;
          if (pelanggarJid) {
            contextInfo.mentionedJid = [pelanggarJid];
            await sock.sendMessage(m.chat, {
              text: `⚠️ @${pelanggarJid.split('@')[0]} ${hasil.reason} — dihapus (pelanggaran ke-${hasil.count})${ekor}.`,
              contextInfo,
            }).catch(() => {});
          } else {
            await sock.sendMessage(m.chat, { text: teks, contextInfo }).catch(() => {});
          }
        }
        return;
      }
    }

    // ---- Log pesan masuk ----
    log.info(`[${isGroup ? 'GROUP' : 'PRIBADI'}] ${pushname} (${senderNumber}): ${m.body || m.mtype}`);

    // ---- Context untuk plugin & command ----
    const ctx = {
      Shiro: sock,
      sock,
      conn: sock,
      m,
      text,
      q,
      args,
      command,
      cmd,
      prefix,
      usedPrefix: prefix,
      isCmd,
      isOwn: isOwner,
      isOwner,
      isPrem: isPremium,
      isPremium,
      isGroup,
      isPrivate,
      isBotAdmins,
      isAdmins,
      isGroupOwner,
      sender,
      senderNumber,
      senderPn,
      pushname,
      reply,
      quoted,
      qmsg,
      mime,
      isMedia,
      groupMetadata,
      groupName: groupMetadata.subject || '',
      // Struktur komunitas (Pillar 03) — null bila grup di luar organisasi.
      organization: groupOrg,
      participants,
      groupOwner,
      user,
      mess,
      state,
      alert,
      // Permission internal grup (Phase 5): admin/owner bypass di command;
      // member dengan role moderator dicek lewat matriks + override.
      can: (perm) =>
        isGroup && !isOwner && !isAdmins
          ? canPermission(m.chat, senderPn || m.sender, perm)
          : false,
      fetchJson,
      sleep,
      formatSize,
      smsg,
      botNumber,
      // Dekorasi pesan gaya Shiro untuk plugin (delivery-safe — tanpa
      // externalAdReply): ctx.style.styleContext() → contextInfo flags +
      // label channel. Foto: pakai header image interactive atau kirim
      // gambar terpisah.
      style: { styleContext, newsletterInfo },
    };

    // ---- Sesi game tebak aktif di chat ini? Jawaban dikirim sebagai teks
    // bebas tanpa prefix — dicek paling awal. Salah → lolos sebagai
    // obrolan biasa; benar → reward dikirim & sesi ditutup. ----
    if (prefix === '') {
      // ---- Formulir pendaftaran: jawaban wizard ditangkap sebelum hook
      // teks bebas lain supaya jawaban tidak kebaca sebagai game/vote. ----
      if (isGroup) {
        const res = answerForm(m.chat, {
          jid: senderPn || m.sender,
          name: pushname,
          text: m.body || '',
        });
        if (res) {
          if (res.status === 'next' || res.status === 'empty') {
            await reply(`Soal ${res.number}/${res.total}: ${res.question}`);
          } else if (res.status === 'done') {
            await reply(
              `✅ Jawaban formulir *${res.title}* tersimpan` +
                `${res.updated ? ' (diperbarui)' : ''}. Terima kasih, ${pushname}!`,
            );
          } else if (res.status === 'cancelled') {
            await reply('❌ Pengisian formulir dibatalkan.');
          } else if (res.status === 'expired') {
            await reply(
              `⏱️ Sesi formulir *${res.title}* kedaluwarsa. Mulai lagi dengan .form isi.`,
            );
          } else if (res.status === 'closed') {
            await reply(`🔒 Formulir *${res.title}* sudah ditutup.`);
          }
          return;
        }
      }

      const win = cekJawaban(ctx);
      if (win) {
        await reply(
          `🎉 Benar, *${pushname}*! +${win.balance} saldo, +${win.exp} exp.\nKetik .tebak untuk main lagi.`,
        );
        return;
      }

      // ---- Game tambahan: family100, susunkata, asotika ----
      const winF100 = cekJawabanFamily100(ctx);
      if (winF100) {
        if (winF100.correct) {
          if (winF100.complete) {
            await reply(
              `🎉 *${pushname}* selesai Family 100! +${winF100.balance} saldo bonus!`,
            );
          } else {
            await reply(
              `✅ Benar! +${winF100.balance} saldo. Sisa: ${winF100.remaining} jawaban.`,
            );
          }
        } else {
          await reply(winF100.message);
        }
        return;
      }

      const winSuskata = cekJawabanSusunkata(ctx);
      if (winSuskata) {
        await reply(
          `🔤 *${pushname}* benar! +${winSuskata.balance} saldo, +35 exp.\nKetik .susunkata untuk main lagi.`,
        );
        return;
      }

      const winAsotika = cekJawabanAsotika(ctx);
      if (winAsotika) {
        await reply(
          `🎭 *${pushname}* benar! +${winAsotika.balance} saldo, +40 exp.\nKetik .asotika untuk main lagi.`,
        );
        return;
      }

      // ---- Vote: angka 1-5 = vote ----
      const voteAktif = getActiveVote(m.chat);
      if (voteAktif && /^\d+$/.test(m.body)) {
        const idx = Number(m.body) - 1;
        const hasil = castVote(voteAktif.id, sender, idx);
        if (hasil.ok) {
          await reply(`✅ Suara kamu masuk ke: *${hasil.option.text}*`);
        } else if (hasil.reason === 'already-voted') {
          await reply('Kamu sudah vote!');
        } else if (hasil.reason === 'invalid-option') {
          await reply(`Pilihan tidak valid. Ketik 1-${voteAktif.options.length}`);
        }
        return;
      }
    }

    // ---- AFK: auto-balasan saat mention/tag ----
    // Jika bot AFK di group, mention akan mendapatkan balasan otomatis.
    if (isGroup && botIds.size && (m.mentionedJid || []).some((j) => botIds.has(j))) {
      const afk = getAfkStatus(m.chat);
      if (afk.isAfk) {
        return await reply(`🛌 *Bot AFK*\n\n${afk.reason || 'Tidak ada alasan'}\n\n*Balasan otomatis karena bot sedang tidak aktif.*`);
      }
    }

    // ---- AI Shiro: mention bot di grup (@shiro <pertanyaan>) ----
    // Hook setelah game check — keduanya trigger teks bebas. Di-DM pakai
    // command .ai (di main.js), di sini khusus mention grup.
    if (isGroup && botIds.size && (m.mentionedJid || []).some((j) => botIds.has(j))) {
      const tanya = teksDariMention(body);
      // Prefix jelas = dia memanggil command, bukan nanya ke AI.
      if (tanya && prefix === '') {
        if (bolehTanya(sender) || isOwner) {
          const stopAnimasi = await lightFeedback(ctx);
          try {
            const jawaban = await tanyaShiro({
              chatId: m.chat,
              userText: tanya,
              pushname,
              groupName: groupMetadata.subject || '',
            });
            // Animasi jam berhenti dulu — tick jangan menimpa emoji akhir.
            stopAnimasi();
            await reply(jawaban);
            await reactOnly(ctx, '✅');
          } catch (err) {
            stopAnimasi();
            log.error('AI Shiro gagal', { error: err, chat: m.chat });
            await reply('Aduh, otakku lagi nyetel ulang 🫠 Coba tanya lagi sebentar ya!').catch(() => {});
            await reactOnly(ctx, '❌');
          }
          return;
        }
        // Masih cooldown — diam saja biar tidak jadi spammer-friendly.
        return;
      }
    }

    // ---- Command beneran? ----
    // prefa memuat '' sehingga isCmd true untuk SEMUA teks — tanpa gate
    // tambahan, obrolan biasa ("halo") ikut dapat sticker + jeda + potong
    // limit. Feedback lengkap hanya untuk: berprefix jelas, ATAU kata
    // pertamanya memang command yang dikenal (registry/plugin).
    const plugins = await loadPlugins();
    const isRealCommand =
      isCmd && (prefix !== '' || isKnownCommand(command) ||
        plugins.some((p) => pluginMatches(p, command)));
    if (isRealCommand && isGroup && guardianActive(m.chat)) recordCommand(m.chat);

    // ---- Toolkit PDF: dokumen application/pdf tanpa command dicache
    // per chat untuk .pdf merge — hanya pengguna premium, maks 5 file. ----
    if (!isRealCommand && isPremium && mime && /pdf/i.test(mime)) {
      try {
        const media = await sock.downloadMediaMessage(quoted, 'buffer', {});
        const saved = await cachePdf(m.chat, {
          name: (quoted.msg || quoted).fileName || `dokumen-${Date.now()}.pdf`,
          buffer: media,
        });
        await reply(
          `📎 PDF *${saved.name}* (${saved.pages} halaman) tersimpan untuk merge — ` +
            `${saved.count}/${saved.max}. Gabung: .pdf merge`,
        ).catch(() => {});
      } catch {
        // Bukan PDF valid / gagal unduh — abaikan tanpa balasan.
      }
    }

    // ---- FAQ auto-reply (grup premium) ----
    if (isGroup && !isRealCommand) {
      const faqReply = getFaqReply(m.chat, m.body || '');
      if (faqReply) {
        await reply(faqReply).catch(() => {});
        return;
      }
    }

    // ---- Pacing & loading: ⏳ → sticker processing → typing → jeda acak
    // → hasil → ✅/❌. Semua di modul lib/feedback.js supaya rangkaiannya
    // satu sumber dan konsisten (reaction pakai key asli pesan — remoteJid
    // jangan dinormalisasi, insiden 29 Des 22.39). ----
    if (isRealCommand) await startFeedback(ctx);

    try {
      // ---- Mode mute member (Full Control, Group Pro): bot mengabaikan
      // perintah dari member biasa — hanya admin grup & owner bot bisa
      // memerintah. Fitur pasif (antilink, jam tenang) tetap jalan. Mode
      // hanya efektif selama grup premium — hangus → otomatis 'all'. ----
      if (
        isRealCommand &&
        isGroup &&
        !isOwner &&
        !isAdmins &&
        effectiveBotMode(m.chat) === 'admin'
      ) {
        await endFeedback(ctx, false);
        return true; // diabaikan senyap — member tidak memakai bot
      }

      // ---- Ban internal grup (Phase 2, fail-closed) ----
      // Member dibanned admin grup tidak bisa memakai command SHIRO di
      // grup ini (tidak dikeluarkan dari WhatsApp). Owner & admin bebas.
      if (
        isRealCommand &&
        isGroup &&
        !isOwner &&
        !isAdmins &&
        guardianActive(m.chat) &&
        getGroupBan(m.chat, senderPn || m.sender)
      ) {
        await endFeedback(ctx, false);
        if (bolehNotifMute(m.chat, senderPn || m.sender)) {
          const rec = getGroupBan(m.chat, senderPn || m.sender);
          await reply(
            `🚫 Kamu dibanned dari bot di grup ini.\nAlasan: ${rec.reason}`,
          ).catch(() => {});
        }
        return true;
      }

      // ---- Shared blacklist antar grup (opt-in per grup premium) ----
      // Admin & owner sengaja dikecualikan supaya entri keliru tidak
      // mengunci pengelola grup. Gagal-closed saat guardian tidak aktif.
      if (
        isRealCommand &&
        isGroup &&
        !isOwner &&
        !isAdmins &&
        guardianActive(m.chat) &&
        isSharedBlacklistEnabled(m.chat)
      ) {
        const rec =
          getSharedBan(senderPn || m.sender) ||
          (senderPn ? getSharedBan(m.sender) : null);
        if (rec) {
          await endFeedback(ctx, false);
          if (bolehNotifMute(m.chat, senderPn || m.sender)) {
            await reply(
              `🚫 Kamu masuk blacklist bersama antar grup.\n` +
                `Alasan: ${rec.reason}\n` +
                `Sumber: ${rec.sourceName || 'grup lain'}\n` +
                'Hubungi admin grup bila ini keliru.',
            ).catch(() => {});
          }
          return true;
        }
      }

      // ---- Mute internal Guardian (per member, fail-closed) ----
      // Hanya efektif selama guardian aktif (Group Pro/org); hangus →
      // mute beku otomatis. Ketikan perintah diabaikan, dengan kabar
      // ber-cooldown 5 menit supaya pelanggar tahu alasannya.
      if (
        isRealCommand &&
        isGroup &&
        !isOwner &&
        !isAdmins &&
        guardianActive(m.chat) &&
        isMuted(m.chat, senderPn || m.sender)
      ) {
        await endFeedback(ctx, false);
        if (bolehNotifMute(m.chat, senderPn || m.sender)) {
          const mute = getMute(m.chat, senderPn || m.sender);
          await reply(
            `🔇 Kamu sedang dibisukan di grup ini (sisa ${sisaWaktu(mute?.until)}).\n` +
              `Alasan: ${mute?.reason || '-'}`,
          ).catch(() => {});
        }
        return true;
      }

      // ---- New member restriction (M8): member baru belum verified /
      // masih dalam masa restrict tidak bisa memakai command SHIRO. ----
      if (
        isRealCommand &&
        isGroup &&
        !isOwner &&
        !isAdmins &&
        isNewMemberRestricted(m.chat, senderPn || m.sender)
      ) {
        await endFeedback(ctx, false);
        await reply(
          '⏳ Kamu member baru di grup ini. Tunggu verifikasi admin dulu sebelum memakai command.',
        ).catch(() => {});
        return true;
      }

      // ---- Premium gate: command bawaan bertanda Ⓟ (MARKERS) khusus
      // premium/owner. Pesan penolakan sekaligus promosi upgrade. Plugin
      // menegakkan sendiri lewat property .premium (plugin-loader). ----
      const meta = commandMeta(command);
      const isPluginCmd = plugins.some((p) => pluginMatches(p, command));
      if (isRealCommand && meta?.prem && !isOwner && !isPremium) {
        await endFeedback(ctx, false);
        return alert.premiumAlert(
          'Fitur ini khusus pengguna premium 💎\n\n' +
            'Premium: tanpa limit harian, semua fitur terbuka.\n' +
            'Mau upgrade? Ketik .owner dan chat aku.',
        );
      }

      // ---- Plugin (command tambahan komunitas, tanpa edit core) ----
      // pluginHandled dicatat supaya dispatcher tidak mengirim kartu
      // "command tidak ditemukan" untuk command yang sudah dilayani plugin.
      ctx.pluginHandled = await handlePlugins(m, command, ctx, plugins);

      // ---- Auto read ----
      if (state.autoread) {
        await sock.readMessages([m.key]).catch(() => {});
      }

      // ---- Limit: hanya command fitur yang memotong (bertanda limit di
      // registry atau command plugin). .menu/.start/.saldo gratis, command
      // tak dikenal tidak memotong — kebijakan lama "tiap pesan" memotong
      // limit sampai untuk obrolan biasa. ----
      const pakaiLimit =
        isRealCommand &&
        !isOwner &&
        !isPremium &&
        (isPluginCmd || (meta && meta.limit !== false));
      if (pakaiLimit && !kurangiLimit(sender, 1)) {
        await endFeedback(ctx, false);
        return alert.limitAlert(
          'Limit harian kamu habis.\n\nReset otomatis besok 00:00 WIB — atau isi lewat checkin & referral, atau jadi premium untuk tanpa limit.',
        );
      }

      // ---- Exp per command → naik level → reward saldo (dikabari setelah
      // hasil command, bukan sebelum). ----
      const beriExp = isRealCommand && !isOwner && (isPluginCmd || meta);
      /** @type {{ leveledUp: boolean, level: number, exp: number, reward: number }|null} */
      let levelUp = null;
      if (beriExp) {
        const up = addExp(sender, EXP_PER_COMMAND);
        if (up.leveledUp) levelUp = up;
      }

      // ---- Command bawaan (termasuk eval owner di blok default) ----
      await dispatchCommand(ctx);

      if (levelUp) {
        await reply(
          `🎉 Naik level! Sekarang *level ${levelUp.level}*.\nReward +${levelUp.reward} saldo masuk ke akunmu.`,
        );
      }
      if (isRealCommand) await endFeedback(ctx, true);
    } catch (err) {
      if (isRealCommand) await endFeedback(ctx, false);
      throw err;
    }
  } catch (error) {
    // Detail teknis tetap di log server; user dapat alert OG ramah.
    // (Dulu: kirim ke 0@s.whatsapp.net — tidak pernah terlihat siapa pun.)
    log.error('gagal memproses pesan', {
      error,
      kategori: classifyError(error),
      chat: m?.chat,
      sender: m?.sender,
      command: m?.body?.split(' ')[0],
    });
    if (m?.chat) {
      try {
        await new AlertMessage(sock, m).systemErrorAlert(
          'Terjadi kesalahan saat memproses permintaan kamu.\n\nCoba lagi sebentar — kalau terus-menerus, lapor owner: .owner',
        );
      } catch (sendError) {
        log.error('gagal mengirim alert error ke user', { error: sendError, chat: m.chat });
      }
    }
  }
}
