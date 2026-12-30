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
} from './lib/users.js';
import { AlertMessage } from './lib/alert.js';
import { startFeedback, endFeedback, lightFeedback, reactOnly } from './lib/feedback.js';
import { cekJawaban } from './lib/games.js';
import { tanyaShiro, teksDariMention, bolehTanya } from './lib/ai.js';
import { getBan, bolehNotifikasi, sisaWaktu } from './lib/bans.js';
import { isPremiumGroup, effectiveBotMode } from './lib/groups.js';
import { hasEntitlement, groupPremiumBuyer } from './lib/subscription.js';
import { getGroupConfig, isQuietHours, resolveGroupOrg } from './lib/organization.js';
import { recordIncident, countByIncident } from './lib/incidents.js';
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

      // Group Pro termasuk premium untuk usernya — TAPI hanya akun yang
      // membeli/klaim (boughtBy), bukan seluruh member. Berlaku konteks-
      // grup: di chat pribadi kembali ke status asalnya. Premium
      // individual tetap personal dan TIDAK membuat grup jadi premium.
      if (isPremiumGroup(m.chat)) {
        const buyer = groupPremiumBuyer(m.chat);
        if (buyer && senderNumbers.includes(buyer)) isPremium = true;
      }
    }

    // ---- User DB ----
    let user = getUser(sender);
    if (!user) user = createUser(sender);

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

    // ---- Antilink (grup premium ATAU grup terdaftar organisasi) ----
    // Link invite grup dari non-admin dihapus. Butuh bot admin (wewenang
    // delete). Admin & owner lolos — mereka berhak share link.
    // Config organisasi = kontrol terpusat owner bot: .org setorg antilink
    // on berlaku untuk semua grup dalam org, tanpa peduli tier grup;
    // .org set antilink on hanya grup ini.
    if (
      isGroup &&
      !isAdmins &&
      !isOwner &&
      isBotAdmins &&
      (isPremiumGroup(m.chat) || groupOrg) &&
      getGroupConfig(m.chat).antilink &&
      /chat\.whatsapp\.com\/\w+/i.test(m.body || '')
    ) {
      try {
        await sock.sendMessage(m.chat, { delete: m.key });
      } catch {
        // delete gagal (permission berubah) — lanjut kirim peringatan
      }
      // Peringatan TANPA quote pesan asli — kutipan masih menampilkan link
      // yang sudah terhapus. Pelanggar ditag via mention PN (mention @lid
      // terbukti di-drop senyap WhatsApp — insiden 29 Des). Jam tenang:
      // penghapusan tetap jalan, peringatan saja yang disenyapkan.
      const jamTenang = isQuietHours(m.chat);
      let detail = jamTenang ? 'link dihapus (jam tenang, senyap)' : 'link dihapus';

      // Eskalasi otomatis: antilinkKick (config berjenjang) = batas
      // pelanggaran sebelum pelanggar dikick. Kick superadmin pasti gagal
      // — tetap tercatat untuk ditinjau owner.
      const ambang = Number(getGroupConfig(m.chat).antilinkKick) || 0;
      if (ambang > 0) {
        const ke = countByIncident('antilink', { chat: m.chat, target: m.sender }) + 1;
        if (ke >= ambang) {
          try {
            await sock.groupParticipantsUpdate(m.chat, [m.sender], 'remove');
            detail = `kick otomatis — pelanggaran ke-${ke} (batas ${ambang})`;
          } catch {
            detail = `kick gagal (wewenang?) — pelanggaran ke-${ke} (batas ${ambang})`;
          }
        }
      }

      recordIncident({
        type: 'antilink',
        chat: m.chat,
        actor: senderPn || sender,
        target: m.sender,
        detail,
      });
      if (!jamTenang) {
        const pelanggarJid = senderNumbers.find((j) => j.endsWith('@s.whatsapp.net'));
        const contextInfo = styleContext();
        if (pelanggarJid) {
          contextInfo.mentionedJid = [pelanggarJid];
          await sock.sendMessage(m.chat, {
            text: `⚠️ @${pelanggarJid.split('@')[0]} link grup terdeteksi & dihapus (antilink ON).`,
            contextInfo,
          }).catch(() => {});
        } else {
          await sock.sendMessage(m.chat, {
            text: '⚠️ Link grup terdeteksi & dihapus (antilink ON).',
            contextInfo,
          }).catch(() => {});
        }
      }
      return;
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
      const win = cekJawaban(ctx);
      if (win) {
        await reply(
          `🎉 Benar, *${pushname}*! +${win.balance} saldo, +${win.exp} exp.\nKetik .tebak untuk main lagi.`,
        );
        return;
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
