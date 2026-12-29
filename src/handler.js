// Handler pesan masuk: bangun context (user, group, permission, quoted),
// teruskan ke plugin, lalu ke command.
//
// Restorasi dari Shiro.js (2300+ baris) — logika dispatch dipisah ke
// src/commands/, test-case mati dibuang, typo `relply` diperbaiki, dan
// check owner/premium kini sadar-LID (sender di group bisa berupa JID @lid).

import fs from 'node:fs';
import chalk from 'chalk';
import { getInteractiveResponse } from '@whiskeysockets/baileys';
import { OWNER_DB, PREMIUM_DB } from './paths.js';
import { owner as configOwner, mess, prefa } from './config.js';
import { state } from './state.js';
import { getUser, createUser, kurangiLimit } from './lib/users.js';
import { AlertMessage } from './lib/alert.js';
import { cacheGroupMetadata } from './core/store.js';
import { wasSentByUs } from './core/socket-extras.js';
import { handlePlugins } from './core/plugin-loader.js';
import { dispatchCommand } from './commands/index.js';
import { fetchJson, sleep, formatSize } from './utils/message.js';
import { styleContext, newsletterInfo } from './lib/style.js';
import { smsg } from './core/serializer.js';

/** Baca file JSON berisi list nomor/JID → Set JIDPN ternormalisasi. */
function readJidSet(file) {
  try {
    const raw = JSON.parse(fs.readFileSync(file, 'utf8'));
    const list = Array.isArray(raw) ? raw : [];
    return new Set(
      list.map((v) => `${String(v).replace(/[^0-9]/g, '')}@s.whatsapp.net`),
    );
  } catch {
    return new Set();
  }
}

const allIdsOf = (p) => [p.id, p.lid, p.pn].filter(Boolean);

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

    // Fallback LID → PN via lidMapping (pasangan yang sudah dikenal Baileys)
    // supaya check owner/premium tetap benar saat WhatsApp hanya memberi LID.
    for (const j of [...senderNumbers]) {
      if (j?.endsWith('@lid')) {
        try {
          const pn = await sock.signalRepository?.lidMapping?.getPNForLID?.(j);
          if (pn && !senderNumbers.includes(pn)) senderNumbers.push(pn);
        } catch {
          // belum ada mapping — lewati
        }
      }
    }

    // Delivery: kalau JID chat berupa LID dan PN-nya dikenal, balas via PN.
    // Kirim langsung ke JID LID terbukti bisa gagal senyap (sendMessage
    // resolve tapi pesan tidak sampai); PN adalah arah yang reliable.
    // Thread DM-nya sama — LID dan PN hanya dua ID untuk satu akun.
    if (m.chat?.endsWith('@lid')) {
      try {
        const pn = await sock.signalRepository?.lidMapping?.getPNForLID?.(m.chat);
        if (pn) m.chat = pn;
      } catch {
        // tidak ada mapping — tetap pakai LID
      }
    }

    const ownerSet = new Set([
      botNumber,
      ...readJidSet(OWNER_DB),
      ...configOwner.map((v) => `${String(v).replace(/[^0-9]/g, '')}@s.whatsapp.net`),
    ]);
    const isOwner = senderNumbers.some((j) => ownerSet.has(j));

    const premiumSet = readJidSet(PREMIUM_DB);
    const isPremium = senderNumbers.some((j) => premiumSet.has(j));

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
      const botIds = new Set([botNumber, botParticipant?.lid].filter(Boolean));

      isBotAdmins = groupAdminIds.some((id) => botIds.has(id));
      isAdmins = participants.some(
        (p) => p.admin && senderNumbers.some((j) => allIdsOf(p).includes(j)),
      );
      isGroupOwner = senderNumbers.some((j) => j === groupOwner);
    }

    // ---- User DB ----
    let user = getUser(sender);
    if (!user) user = createUser(sender);

    // ---- Helpers ----
    const reply = (teks) => sock.sendMessage(m.chat, { text: teks }, { quoted: m });
    const alert = new AlertMessage(sock, m);

    // ---- Log pesan masuk ----
    console.log(
      chalk.hex('#00ff00')(
        `📨 [${isGroup ? 'GROUP' : 'PRIBADI'}] ${pushname} (${senderNumber}): ${m.body || m.mtype}`,
      ),
    );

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
      pushname,
      reply,
      quoted,
      qmsg,
      mime,
      isMedia,
      groupMetadata,
      groupName: groupMetadata.subject || '',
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

    // ---- Reaction feedback: pesan user direact lebih dulu (⏳), balasan
    // menyusul; ✅ kalau selesai, ❌ kalau error.
    //
    // Baileys 7 TIDAK punya sock.react() — reaction dikirim lewat
    // sendMessage { react: { key, text } }. Dan KEY WAJIB key asli pesan:
    // remoteJid jangan dinormalisasi ke PN — referensinya jadi tidak match
    // dan reaction diam-diam tidak tampil (insiden 29 Des 22.39, log tanpa
    // [react] gagal = terkirim tapi tidak match).
    const react = async (emoji) => {
      try {
        await sock.sendMessage(m.key.remoteJid, {
          react: { key: m.key, text: emoji },
        });
      } catch (err) {
        console.warn('[react] gagal:', err?.message || err);
      }
    };
    if (ctx.isCmd) await react('⏳');

    // ---- Sticker processing untuk SEMUA command — visual "sedang proses"
    // muncul sebelum hasil (owner: "semua proses kirim sticker dulu sama
    // reaction"). Aset data/stickers/processing.webp. ----
    if (ctx.isCmd) await alert.sendProcessingSticker();

    try {
      // ---- Plugin (command tambahan komunitas, tanpa edit core) ----
      await handlePlugins(m, command, ctx);

      // ---- Auto read ----
      if (state.autoread) {
        await sock.readMessages([m.key]).catch(() => {});
      }

      // ---- Limit untuk non-owner non-premium (perilaku lama: tiap pesan) ----
      if (!isOwner && !isPremium) {
        if (!kurangiLimit(sender, 1)) {
          await react('✅');
          return alert.limitAlert(
            'Limit harian kamu habis.\n\nReset otomatis besok — atau jadi premium untuk tanpa limit.',
          );
        }
      }

      // ---- Command bawaan (termasuk eval owner di blok default) ----
      await dispatchCommand(ctx);
      if (ctx.isCmd) await react('✅');
    } catch (err) {
      if (ctx.isCmd) await react('❌');
      throw err;
    }
  } catch (error) {
    // Detail teknis tetap di log server; user dapat alert OG ramah.
    // (Dulu: kirim ke 0@s.whatsapp.net — tidak pernah terlihat siapa pun.)
    console.error(chalk.red.bold('Error in message handler:'), error);
    if (m?.chat) {
      try {
        await new AlertMessage(sock, m).systemErrorAlert(
          'Terjadi kesalahan saat memproses permintaan kamu.\n\nCoba lagi sebentar — kalau terus-menerus, lapor owner: .owner',
        );
      } catch (sendError) {
        console.error('Failed to send error message:', sendError);
      }
    }
  }
}
