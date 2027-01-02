// Command group: promote/demote, buka/tutup, tagall, hidetag, kick, link,
// plus pengelolaan tier (groupinfo, antilink, welcome custom).

import {
  getGroup,
  isPremiumGroup,
  setAntilink,
  setAntilinkStrict,
  setAntispam,
  setAntiflood,
  setPunishment,
  setMediaControl,
  MEDIA_CONTROL_KEYS,
  MEDIA_CONTROL_MODES,
  setRules,
  setLocked,
  exportGroupBackup,
  importGroupBackup,
  setCustomWelcome,
  setCustomGoodbye,
  setQuiet,
  setBotMode,
  effectiveBotMode,
  setEntrySecurity,
  setSmartModeration,
  setWordFilter,
  getWordFilter,
  WORDFILTER_MAX_WORDS,
  WORDFILTER_MAX_LEN,
  setFaq,
  getFaq,
  FAQ_MAX_ITEMS,
  FAQ_MAX_KEY,
  FAQ_MAX_ANSWER,
  setCatalog,
  getCatalog,
  findProduct,
  CATALOG_MAX_ITEMS,
  CATALOG_NAME_MAX,
  CATALOG_NOTE_MAX,
  getAttendance,
  getForm,
  setForm,
  FORM_TITLE_MAX,
  FORM_FIELD_MAX,
  FORM_MAX_FIELDS,
  getAfkStatus,
  setAfkStatus,
  clearAfkStatus,
  setWhitelist,
  getWhitelist,
  addToWhitelist,
  removeFromWhitelist,
  isWhitelisted,
  listPremiumGroups,
  isSharedBlacklistEnabled,
  setSharedBlacklist,
} from '../lib/groups.js';
import {
  pembukuanTambah,
  pembukuanRekap,
  formatPembukuan,
  stokAdd,
  stokMasuk,
  stokKeluar,
  stokList,
  formatStok,
  orderanBuat,
  orderanStatus,
  orderanList,
  orderanRekap,
  formatOrderan,
  formatOrderanRekap,
  kuponBuat,
  kuponPakai,
  kuponList,
  kuponHapus,
  formatKupon,
  iuranAnggota,
  iuranBayar,
  iuranTagihan,
  iuranRekap,
  formatIuran,
} from '../lib/toko.js';
import {
  arisanBuat,
  arisanPeserta,
  arisanPutar,
  arisanStatus,
  arisanTutup,
  formatArisanStatus,
  titipanCatat,
  titipanSaldo,
  titipanHapus,
  formatTitipanSaldo,
} from '../lib/syariah.js';
import {
  presensiCatat,
  presensiRekap,
  presensiHapus,
  nilaiCatat,
  nilaiRanking,
  nilaiHapus,
  jadwalGuru,
  jadwalBentrok,
  jadwalGuruHapus,
  jadwalGuruList,
  pelanggaranCatat,
  pelanggaranStatus,
  pelanggaranHapus,
  prokerTambah,
  prokerUpdate,
  prokerList,
  prokerHapus,
  bukuAdd,
  bukuList,
  bukuHapus,
  bukuPinjam,
  bukuKembali,
  bukuTelat,
} from '../lib/sekolah.js';
import {
  twibbonBuat,
  donasiSet,
  donasiMasuk,
  donasiStatus,
  donasiHapus,
  panitiaTugas,
  panitiaSelesai,
  panitiaHapus,
  panitiaList,
  panitiaBank,
  mcPanduan,
  sponsorshipBuat,
  biayaAcaraKalk,
  biayaAcaraRencana,
  izinKeramaianPdf,
  qrCheckinBuat,
  qrCheckinValid,
  checkinCatat,
  papanSet,
  papanTampil,
  papanHapus,
} from '../lib/acara.js';
import {
  prestasiTambah,
  prestasiList,
  prestasiRekap,
  prestasiHapus,
  apresiasiSet,
  apresiasiNominasi,
  apresiasiTutup,
  apresiasiStatus,
  kontakTambah,
  kontakCari,
  kontakHapus,
  kontakDarurat,
  strukturPengurusPanduan,
  adartBuat,
  bentukKomunitasChecklist,
  grupSehatPanduan,
  sanksiCatat,
  sanksiStatus,
  sanksiHapus,
  atributTambah,
  atributUpdate,
  atributList,
  atributHapus,
  kodeEtikBuat,
} from '../lib/komunitas2.js';
import {
  ramadanSet,
  ramadanCekin,
  ramadanStatus,
  ramadanHapus,
  talikasihCatat,
  talikasihRekap,
  talikasihHapus,
} from '../lib/islam4.js';
import {
  kuesionerBuat,
  kuesionerJawab,
  kuesionerRekap,
  kuesionerTutup,
  kuesionerHapus,
} from '../lib/riset.js';
import {
  welcomeCardBuat,
  rulesCardBuat,
  faqSet,
  faqList,
  faqHapus,
  faqHapusSemua,
  faqCari,
} from '../lib/varia.js';
import {
  turnamenBuat,
  turnamenLapor,
  turnamenStatus,
  formatTurnamen,
  poinCatat,
  poinTop,
  poinReset,
  formatPoinTop,
  piketSet,
  piketHariIni,
  piketList,
  formatPiket,
  tiketBuat,
  tiketTutup,
  tiketSet,
  tiketList,
  formatTiket,
  kartuAnggota,
  kartuCari,
  formatKartu,
  referralSet,
  referralPakai,
  referralTop,
  formatReferralTop,
  welcomeTemplateSet,
  welcomeTemplateGet,
  welcomeTemplateHapus,
  welcomeRender,
  pasifCatat,
  pasifList,
  formatPasif,
  anggotaExport,
  grupConfigBackup,
  grupConfigAmbil,
  grupConfigRestore,
  aturanTemplate,
  aturanSet,
  aturanGet,
  aturanHapus,
  namaGrupIde,
  formatNamaGrup,
  NAMA_GRUP_JENIS,
} from '../lib/komunitas.js';
import { parseAngka } from '../lib/premium-calc.js';
import {
  rsvpBuat,
  rsvpSet,
  rsvpRekap,
  rsvpTutup,
  pollingBuat,
  pollingPilih,
  pollingRekap,
  pollingTutup,
  ulangSet,
  ulangBerikutnya,
  ulangList,
  ulangHapus,
  tamuAdd,
  tamuRsvp,
  tamuRekap,
  tamuCari,
  undanganTeks,
  bagiKelompok,
  undian,
  kasKomunitasCatat,
  kasKomunitasSaldo,
  kasKomunitasRekap,
  barangAdd,
  barangPinjam,
  barangKembali,
  barangList,
  barangHapus,
  pertumbuhanCatat,
  pertumbuhanLaporan,
  formatRsvpRekap,
  formatPollingRekap,
  formatUlangList,
  formatTamuRekap,
  formatBagiKelompok,
  formatUndian,
  formatKasKomunitasSaldo,
  formatKasKomunitasRekap,
  formatBarangList,
  formatPertumbuhan,
} from '../lib/event.js';
import {
  addSharedBan,
  getSharedBan,
  removeSharedBan,
  listSharedBans,
  countSharedBans,
  normalizeSharedTarget,
  MAX_SHARED_BANS,
} from '../lib/shared-blacklist.js';
import { analyzeRisk, DEFAULT_SMART_MODERATION } from '../lib/smart-moderation.js';
import { listOrganizationGroupIds } from '../lib/organization.js';
import {
  listTemplates,
  getTemplate,
  policyOf,
  applyPolicy,
  applyPolicyMany,
  applyOrgPolicy,
  applyWorkspacePolicy,
  rollbackPolicy,
  previewPolicy,
  exportPolicy,
  importPolicy,
  listVersions,
} from '../lib/policy.js';
import {
  entryPolicy,
  entryStatus,
  setJoinApprovalMode,
  fetchPendingRequests,
  listPending,
  decideJoinRequests,
  verifyMember,
  isNewMemberRestricted,
} from '../lib/entry-security.js';
import {
  parsePunishment,
  guardianStatus,
  guardianPolicy,
  addWarning,
  removeWarning,
  listWarnings,
  warningCount,
  DEFAULT_PUNISHMENT,
  banMember,
  unbanMember,
  getGroupBan,
  muteMember,
  unmuteMember,
  getMute,
  resetMember,
  warningLeaderboard,
} from '../lib/guardian.js';
import { recordIncident, incidentsByTarget, incidentsByChat } from '../lib/incidents.js';
import { markIntentionalLeave, clearIntentionalLeave } from '../lib/recovery.js';
import {
  securityReport,
  memberReport,
  analyticsOverview,
  analyticsTrend,
  healthScore,
  healthSuggestions,
  adminAudit,
} from '../lib/analytics.js';
import {
  PERMISSIONS,
  roleMatrix,
  setRolePermission,
  setMemberPermission,
  setMemberRole,
  describePermissions,
} from '../lib/permissions.js';
import {
  scheduleAnnouncement,
  cancelAnnouncement,
  listAnnouncements,
  startLockdown,
  endLockdown,
  getLockdown,
} from '../lib/automation.js';
import fs from 'node:fs';
import { getUser, toggleMention, pakaiKuotaMingguan, setQuietUser } from '../lib/users.js';
import { quotaOf } from '../lib/subscription.js';
import { parseDuration, sisaWaktu } from '../lib/bans.js';
import { createOrder, listOrders, updateOrderStatus } from '../lib/shop.js';
import { openAttendance, closeAttendance, markAttendance } from '../lib/attendance.js';
import { chatStats, weeklyReport } from '../lib/chat-stats.js';
import { renderWordCloudPng } from '../lib/wordcloud.js';
import { startForm, cancelForm } from '../lib/forms.js';
import { botName, thumbnail } from '../config.js';
import { box, styleContext } from '../lib/style.js';
import { ALERT_THUMBS } from '../lib/alert.js';

// Batas polling — konservatif supaya payload pasti diterima server WhatsApp.
const POLL_QUESTION_MAX = 200;
const POLL_OPTION_MAX = 50;
const POLL_OPTION_MAX_COUNT = 12;

/** Ambil buffer media dari pesan yang di-reply. */
async function downloadMedia(sock, quoted) {
  if (typeof quoted?.download === 'function') return quoted.download();
  return sock.downloadMediaMessage(quoted, 'buffer', {});
}

/** Grup premium? Kalau bukan, kirim promosi upgrade — return true. */
function tolakGrupFree(alert, namafitur) {
  alert.premiumAlert(
    `${namafitur} ini fitur grup *premium* 💎\n\n` +
      'Grup kamu masih tier gratis — command dasar tetap jalan semua.\n' +
      'Mau upgrade grup ini? Owner saja: ketik .owner',
  );
  return true;
}

/**
 * Gate kuota mingguan "kelola grup" (kick/promote/demote/close/open).
 * Owner bot bebas; pelanggan dapat kuota paketnya; free dapat kuota kecil
 * (FREE_QUOTAS). Reset otomatis tiap Senin 00:00 WIB.
 */
async function gateKelola(ctx) {
  if (ctx.isOwner) return true;
  const pn = ctx.senderPn || ctx.m.sender;
  const max = quotaOf(pn, 'groupManageQuota');
  if (pakaiKuotaMingguan(pn, 'groupManage', max)) return true;
  await ctx.alert.limitAlert(
    `Kuota kelola grup mingguanmu habis (batas ${max}/minggu, reset Senin).\n` +
      'Pelanggan SHIRO aktif dapat hingga 200/minggu 💎 — cek .plans',
  );
  return false;
}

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
    groupName,
    groupOwner,
    mess,
    quoted,
    q,
    mime,
    botNumber,
  } = ctx;

  /**
   * Target user dari tag/reply/nomor. Return null kalau tidak ada target
   * valid — pemanggil yang membuat pesan penolakannya.
   */
  const boleh = (perm) => isAdmins || isOwner || ctx.can(perm);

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
      if (!boleh('promote')) return alert.send(mess.admin, '🛡️ ADMIN GROUP ONLY', 'owner');
      if (!isBotAdmins) return alert.send(mess.botadmin, '🛡️ BOT BUKAN ADMIN', 'owner');
      if (!(await gateKelola(ctx))) return true;

      const target = resolveTarget();
      if (!target) return reply('Tag orangnya, reply pesannya, atau tulis nomornya (628xxx).');

      const action = /demote/.test(command) ? 'demote' : 'promote';
      await sock.groupParticipantsUpdate(m.chat, [target], action);
      recordIncident({
        type: action,
        chat: m.chat,
        actor: ctx.senderPn || m.sender,
        target,
        detail: `${action} oleh admin`,
      });
      await sock.sendMessage(
        m.chat,
        {
          text: `Sukses ${action} @${target.split('@')[0]}`,
          mentions: [target],
          contextInfo: { ...styleContext(), mentionedJid: [target] },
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
      if (!boleh('config')) return alert.send(mess.admin, '🛡️ ADMIN GROUP ONLY', 'owner');
      if (!isBotAdmins) return alert.send(mess.botadmin, '🛡️ BOT BUKAN ADMIN', 'owner');
      if (!(await gateKelola(ctx))) return true;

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
      if (!boleh('tag')) return alert.send(mess.admin, '🛡️ ADMIN GROUP ONLY', 'owner');
      if (!isBotAdmins) return alert.send(mess.botadmin, '🛡️ BOT BUKAN ADMIN', 'owner');

      const textMessage = args.join(' ') || 'nothing';
      // Hormati preferensi .senyap — anggota yang memilih tidak di-tag.
      const aktif = participants.filter((a) => !getUser(a.id)?.mentionOff);
      if (!aktif.length) {
        return reply('Semua anggota memilih senyap — tidak ada yang di-tag.');
      }
      let teks = `—tagall message :\n> *${textMessage}*\n\n`;
      for (const mem of aktif) {
        teks += `@${(mem.id || '').split('@')[0]}\n`;
      }
      await sock.sendMessage(
        m.chat,
        {
          text: teks,
          mentions: aktif.map((a) => a.id),
          contextInfo: {
            ...styleContext(),
            mentionedJid: aktif.map((a) => a.id),
          },
        },
        { quoted: m },
      );
      return true;
    }

    // ================= HIDETAG =================
    case 'h':
    case 'hidetag': {
      if (!isGroup) return reply(mess.group);
      if (!boleh('tag')) return alert.send(mess.admin, '🛡️ ADMIN GROUP ONLY', 'owner');
      if (!isBotAdmins) return alert.send(mess.botadmin, '🛡️ BOT BUKAN ADMIN', 'owner');

      const mentions = participants
        .filter((a) => !getUser(a.id)?.mentionOff)
        .map((a) => a.id);

      if (m.quoted?.fakeObj) {
        await sock.sendMessage(m.chat, {
          forward: m.quoted.fakeObj,
          mentions,
          contextInfo: { ...styleContext(), mentionedJid: mentions },
        });
      } else {
        await sock.sendMessage(
          m.chat,
          {
            text: q ? q : '',
            mentions,
            contextInfo: { ...styleContext(), mentionedJid: mentions },
          },
          { quoted: m },
        );
      }
      return true;
    }

    // ================= KICK =================
    case 'kick': {
      if (!isGroup) return reply(mess.group);
      if (!boleh('kick')) return alert.send(mess.admin, '🛡️ ADMIN GROUP ONLY', 'owner');
      if (!isBotAdmins) return alert.send(mess.botadmin, '🛡️ BOT BUKAN ADMIN', 'owner');
      if (!(await gateKelola(ctx))) return true;

      const target = resolveTarget();
      if (!target) return reply('Siapa yang mau di kick? @tag, reply pesannya, atau tulis nomornya.');

      // Jangan sampai bot meng-kick dirinya sendiri gara-gara user reply
      // pesan bot lalu .kick tanpa tag.
      if (target === botNumber) return reply('Aku nggak bisa kick diri sendiri 😅');
      if (target === groupOwner) return reply('Dia superadmin group — tidak bisa di-kick.');

      await conn.groupParticipantsUpdate(m.chat, [target], 'remove');
      recordIncident({
        type: 'kick',
        chat: m.chat,
        actor: ctx.senderPn || m.sender,
        target,
        detail: 'kick manual oleh admin',
      });
      await reply('*[ Done ]*');
      return true;
    }

    // ================= MUTE BOT (FULL CONTROL) =================
    // Mode Full Control Group Pro: member biasa di-mute — bot hanya
    // menuruti admin grup & owner bot. Admin grup saja yang boleh
    // mengubah mode. Langganan hangus → mode otomatis tak efektif
    // (fail-closed), setting tidak perlu di-reset manual.
    case 'mutebot':
    case 'botmode': {
      if (!isGroup) return reply(mess.group);
      if (!boleh('config')) return alert.send(mess.admin, '🛡️ ADMIN GROUP ONLY', 'owner');
      if (!isPremiumGroup(m.chat)) return tolakGrupFree(alert, 'Mute bot (Full Control)');

      const status = () =>
        effectiveBotMode(m.chat) === 'admin'
          ? 'member di-mute (admin only)'
          : 'semua member bisa pakai bot';
      if (!args[0] || args[0] === 'status') {
        return reply(`Status mute: *${status()}*\nFormat: *.mutebot on* | *.mutebot off*`);
      }
      if (!['on', 'off'].includes(args[0])) {
        return reply(
          'Format: *.mutebot on* | *.mutebot off*\n' +
            'on = bot hanya menuruti admin & owner bot (member di-mute) · off = semua member bisa pakai bot',
        );
      }
      const mode = setBotMode(m.chat, args[0] === 'on' ? 'admin' : 'all');
      await reply(
        mode === 'admin'
          ? '*[ ON ]* Member di-mute — bot hanya menuruti admin & owner bot.'
          : '*[ OFF ]* Semua member bisa pakai bot lagi.',
      );
      return true;
    }

    // ================= JOIN GROUP =================
    // Masukin bot ke grup lewat link invite. Kebijakan akses: owner bot
    // bebas; pelanggan SHIRO aktif dapat kuota mingguan (joinQuota);
    // free dilarang total — kalau terbuka, bot bisa disuruh join grup
    // apa pun berulang kali → akun kena limit WA.
    case 'join': {
      if (!ctx.isOwner) {
        const pn = ctx.senderPn || m.sender;
        const max = quotaOf(pn, 'joinQuota');
        if (max <= 0) {
          await alert.premiumAlert(
            '`.join` khusus pelanggan SHIRO aktif 💎\n' +
              'Ambil Trial 3 hari gratis: .claim',
          );
          return true;
        }
        if (!pakaiKuotaMingguan(pn, 'join', max)) {
          await alert.limitAlert(
            `Kuota .join mingguan habis (batas ${max}/minggu, reset Senin).`,
          );
          return true;
        }
      }

      const input = (text || '').trim();
      if (!input) {
        return reply(
          'Kirim link grupnya.\nContoh: .join https://chat.whatsapp.com/xxxx',
        );
      }

      // Link penuh (chat.whatsapp.com/... atau .../invite/...) atau kode mentah.
      // URL domain lain dianggap tidak valid (bukan invite WA).
      const linkMatch = input.match(
        /chat\.whatsapp\.com\/(?:invite\/)?([A-Za-z0-9+/=_-]+)/i,
      );
      const code = linkMatch
        ? linkMatch[1]
        : /^https?:\/\//i.test(input)
          ? ''
          : input.replace(/[^A-Za-z0-9+/=_-]/g, '');
      if (code.length < 6) {
        return reply(
          'Link atau kode grup tidak valid.\nContoh: .join https://chat.whatsapp.com/xxxx',
        );
      }

      try {
        const jid = await sock.groupAcceptInvite(code);
        if (!jid) {
          return reply(
            'Gagal join — kode mungkin kedaluwarsa, grup penuh, atau perlu persetujuan admin.',
          );
        }
        // Nama grup biar konfirmasi ramah; metadata belum tentu sinkron
        // sesaat setelah join — fallback ke JID kalau belum ada.
        let label = jid;
        try {
          const meta = await sock.groupMetadata(jid);
          if (meta?.subject) label = `*${meta.subject}*`;
        } catch {
          // metadata belum siap — JID sudah cukup
        }
        await reply(`✅ Berhasil join ${label}.\nBot sudah masuk ke grup itu.`);
      } catch (err) {
        await reply(`❌ Gagal join: ${err.message}`);
      }
      return true;
    }

    // ================= LEAVE GROUP =================
    case 'leave':
    case 'leavegc':
    case 'outgc': {
      if (!isGroup) return reply(mess.group);
      if (!isOwner) return alert.ownerAccesAlert(mess.owner);

      try {
        // Kartu pamit + tombol (owner minta "kartu + tombol"), thumbnail
        // superowner (foto alert owner). Dekorasi tidak boleh membatalkan
        // perintah keluar — kalau kartu gagal, tetap coba groupLeave.
        await alert
          .card({
            title: `${botName} Pamit`,
            body:
              `${botName} keluar dari grup *${groupName || 'ini'}*.\n\n` +
              'Makasih semuanya, sampai jumpa lagi.',
            thumbUrl: ALERT_THUMBS.owner,
            buttons: [
              { type: 'quick_reply', id: '.owner', text: '👑 Owner' },
              { type: 'quick_reply', id: '.menu', text: '📜 Menu' },
            ],
          })
          .catch(() => {});
        // Tandai dulu: event remove yang menyusul tidak boleh alarm owner
        // ("bot dikeluarkan") — ini keluar atas permintaan sendiri.
        markIntentionalLeave(m.chat);
        await sock.groupLeave(m.chat);
      } catch (err) {
        clearIntentionalLeave(m.chat);
        await reply(`❌ Gagal keluar dari grup: ${err.message}`);
      }
      return true;
    }

    // ================= LINK GROUP =================
    case 'linkgc': {
      if (!isGroup) return reply(mess.group);
      if (!boleh('config')) return alert.send(mess.admin, '🛡️ ADMIN GROUP ONLY', 'owner');
      if (!isBotAdmins) return alert.send(mess.botadmin, '🛡️ BOT BUKAN ADMIN', 'owner');

      const code = await sock.groupInviteCode(m.chat);
      const urlGrup = `https://chat.whatsapp.com/${code}`;
      await sock.sendMessage(
        m.chat,
        { text: urlGrup, matchedText: urlGrup, contextInfo: styleContext() },
        { quoted: m },
      );
      return true;
    }

    case 'resetlinkgc': {
      if (!isGroup) return reply(mess.group);
      if (!boleh('config')) return alert.send(mess.admin, '🛡️ ADMIN GROUP ONLY', 'owner');
      if (!isBotAdmins) return alert.send(mess.botadmin, '🛡️ BOT BUKAN ADMIN', 'owner');

      await sock.groupRevokeInvite(m.chat);
      reply('Berhasil mereset link grup ✅');
      return true;
    }

    // ================= GROUP INFO =================
    case 'groupinfo': {
      if (!isGroup) return reply(mess.group);

      const g = getGroup(m.chat);
      const prem = isPremiumGroup(m.chat);
      const tierLine = prem
        ? `💎 Premium${g.premiumUntil ? ` (sewa sisa ${sisaWaktu(g.premiumUntil)})` : ''}`
        : '🆓 Gratis — fitur dasar terbuka semua';

      const tanggal = (ts) =>
        ts
          ? new Date(ts * 1000).toLocaleDateString('id-ID', {
              day: 'numeric',
              month: 'long',
              year: 'numeric',
            })
          : null;
      const adminCount = participants.filter((p) => p.admin).length;
      const desc = (groupMetadata.desc || '').trim();

      const lines = [
        `◉ Nama  : ${groupName}`,
        groupOwner ? `◉ Owner : @${String(groupOwner).split('@')[0]}` : null,
        groupMetadata.creation
          ? `◉ Dibuat: ${tanggal(groupMetadata.creation)}`
          : null,
        `◉ Member: ${participants.length} (admin ${adminCount})`,
        `◉ Setting: ${
          groupMetadata.announce
            ? 'hanya admin boleh chat'
            : 'semua member bebas chat'
        }`,
        `◉ Tier  : ${tierLine}`,
        `◉ Antilink: ${g.antilink ? 'ON' : 'OFF'}${prem ? '' : ' (premium)'}`,
        `◉ Welcome custom: ${g.customWelcome ? 'ada' : 'default'}${prem ? '' : ' (premium)'}`,
        desc
          ? `◉ Deskripsi: ${desc.length > 90 ? desc.slice(0, 90) + '…' : desc}`
          : null,
      ].filter(Boolean);

      // Header kartu: foto grup asli; gagal/null → banner bot.
      let header = thumbnail;
      try {
        header = (await sock.profilePictureUrl(m.chat, 'image')) || thumbnail;
      } catch {
        // grup tanpa foto / API menolak — pakai banner bot
      }

      await alert.card({
        title: groupName,
        thumbUrl: header,
        body: box('Info Grup', lines),
      });
      return true;
    }

    // ================= DAFTAR ADMIN =================
    case 'adminlist':
    case 'listadmin':
    case 'admins': {
      if (!isGroup) return reply(mess.group);

      const admins = participants
        .filter((p) => p.admin)
        .map((p) => {
          const jid = p.pn || p.id;
          return {
            jid,
            role: p.admin === 'superadmin' ? 'Owner' : 'Admin',
          };
        })
        .filter((p) => p.jid);

      if (!admins.length) return reply('Belum ada data admin di grup ini.');

      const lines = admins.map(
        (a, i) => `${i + 1}. @${String(a.jid).split('@')[0]} · ${a.role}`,
      );
      await alert.card({
        title: '🛡️ Admin Grup',
        thumbUrl: thumbnail,
        mentions: admins.map((a) => a.jid),
        body: `${box(groupName || 'Grup Ini', lines)}\n\nTotal admin: ${admins.length} dari ${participants.length} member`,
      });
      return true;
    }

    // ================= ANTILINK (premium grup) =================
    case 'antilink': {
      if (!isGroup) return reply(mess.group);
      if (!boleh('config')) return alert.send(mess.admin, '🛡️ ADMIN GROUP ONLY', 'owner');
      if (!isPremiumGroup(m.chat)) return tolakGrupFree(alert, 'Antilink');

      const g = getGroup(m.chat);
      const arg = (args[0] || '').toLowerCase();
      if (!arg || arg === 'status') {
        return reply(
          `Antilink: *${g.antilink ? 'ON' : 'OFF'}*` +
            (g.antilink ? ` (mode: ${g.antilinkStrict ? 'strict — semua URL' : 'WA — link grup saja'})` : '') +
            '\nContoh: .antilink on | .antilink strict | .antilink off',
        );
      }
      if (arg === 'strict') {
        setAntilinkStrict(m.chat, true);
        return reply('✅ Antilink STRICT ON — semua tautan dari non-admin dihapus otomatis.');
      }
      if (arg === 'on' || arg === 'aktif' || arg === 'wa') {
        if (arg === 'wa') setAntilinkStrict(m.chat, false);
        setAntilink(m.chat, true);
        return reply('✅ Antilink ON — link grup WhatsApp dari non-admin dihapus otomatis.');
      }
      if (arg === 'off' || arg === 'mati') {
        setAntilink(m.chat, false);
        return reply('❌ Antilink OFF.');
      }
      return reply(
        'Format: .antilink on | .antilink strict | .antilink off\n' +
          'on = hapus link grup WhatsApp · strict = hapus semua tautan · off = matikan',
      );
    }

    // ================= ANTISPAM / ANTIFLOOD =================
    case 'antispam': {
      if (!isGroup) return reply(mess.group);
      if (!boleh('config')) return alert.send(mess.admin, '🛡️ ADMIN GROUP ONLY', 'owner');
      if (!isPremiumGroup(m.chat)) return tolakGrupFree(alert, 'Antispam');
      const arg = (args[0] || '').toLowerCase();
      if (!['on', 'off'].includes(arg)) {
        return reply(
          `Antispam: *${getGroup(m.chat).antispam ? 'ON' : 'OFF'}*\n` +
            'Deteksi pesan berulang (3x sama dalam 30 detik).\nFormat: .antispam on | .antispam off',
        );
      }
      setAntispam(m.chat, arg === 'on');
      return reply(arg === 'on' ? '✅ Antispam ON.' : '❌ Antispam OFF.');
    }

    case 'antiflood': {
      if (!isGroup) return reply(mess.group);
      if (!boleh('config')) return alert.send(mess.admin, '🛡️ ADMIN GROUP ONLY', 'owner');
      if (!isPremiumGroup(m.chat)) return tolakGrupFree(alert, 'Antiflood');
      const arg = (args[0] || '').toLowerCase();
      if (!['on', 'off'].includes(arg)) {
        return reply(
          `Antiflood: *${getGroup(m.chat).antiflood ? 'ON' : 'OFF'}*\n` +
            'Batas 8 pesan per 10 detik per member.\nFormat: .antiflood on | .antiflood off',
        );
      }
      setAntiflood(m.chat, arg === 'on');
      return reply(arg === 'on' ? '✅ Antiflood ON.' : '❌ Antiflood OFF.');
    }

    // ================= WORD FILTER =================
    case 'wordfilter': {
      if (!isGroup) return reply(mess.group);
      if (!boleh('config')) return alert.send(mess.admin, '🛡️ ADMIN GROUP ONLY', 'owner');
      if (!isPremiumGroup(m.chat)) return tolakGrupFree(alert, 'Word filter');

      const sub = (args[0] || '').toLowerCase();
      const sisa = args.slice(1).join(' ').trim();
      const helpWordfilter =
        'Format:\n' +
        '◉ .wordfilter on | off\n' +
        '◉ .wordfilter add <kata> — contoh: .wordfilter add judi\n' +
        '◉ .wordfilter del <kata>\n' +
        '◉ .wordfilter list | clear\n' +
        'Pencocokan utuh & tidak peka huruf besar — "pak" tidak kena "paket".';

      if (!sub || sub === 'status' || sub === 'bantuan' || sub === 'help') {
        const wf = getWordFilter(m.chat);
        return reply(
          `Word filter: *${wf.enabled ? 'ON' : 'OFF'}* — ${wf.words.length}/${WORDFILTER_MAX_WORDS} kata.\n` +
            'Pesan non-admin yang mengandung kata terlarang dihapus + warning.\n\n' +
            helpWordfilter,
        );
      }

      if (sub === 'on' || sub === 'off') {
        setWordFilter(m.chat, { enabled: sub === 'on' });
        return reply(sub === 'on' ? '✅ Word filter ON.' : '❌ Word filter OFF.');
      }

      if (sub === 'list') {
        const wf = getWordFilter(m.chat);
        if (!wf.words.length) {
          return reply('Daftar kata masih kosong.\nTambah: .wordfilter add <kata>');
        }
        return reply(
          `📝 Kata terlarang (${wf.words.length}/${WORDFILTER_MAX_WORDS}):\n` +
            wf.words.map((w, i) => `${i + 1}. ${w}`).join('\n'),
        );
      }

      if (sub === 'clear') {
        setWordFilter(m.chat, { words: [] });
        return reply('🗑️ Daftar kata dikosongkan.');
      }

      if (sub === 'add') {
        const kata = sisa.toLowerCase();
        if (!kata) {
          return reply('Format: .wordfilter add <kata>\nContoh: .wordfilter add judi');
        }
        if (kata.length > WORDFILTER_MAX_LEN) {
          return reply(`Kata maksimal ${WORDFILTER_MAX_LEN} karakter.`);
        }
        const wf = getWordFilter(m.chat);
        if (wf.words.includes(kata)) return reply('Kata itu sudah ada di daftar.');
        if (wf.words.length >= WORDFILTER_MAX_WORDS) {
          return reply(`Batas maksimum ${WORDFILTER_MAX_WORDS} kata.\nHapus dulu: .wordfilter del <kata>`);
        }
        const hasil = setWordFilter(m.chat, { words: [...wf.words, kata] });
        return reply(
          `✅ Kata ditambahkan (${hasil.words.length}/${WORDFILTER_MAX_WORDS}).\nStatus filter: *${hasil.enabled ? 'ON' : 'OFF'}*.`,
        );
      }

      if (sub === 'del' || sub === 'hapus' || sub === 'remove') {
        const kata = sisa.toLowerCase();
        if (!kata) {
          return reply('Format: .wordfilter del <kata>\nContoh: .wordfilter del judi');
        }
        const wf = getWordFilter(m.chat);
        if (!wf.words.includes(kata)) {
          return reply(`Kata "${kata}" tidak ada di daftar.\nLihat: .wordfilter list`);
        }
        const hasil = setWordFilter(m.chat, { words: wf.words.filter((w) => w !== kata) });
        return reply(`🗑️ Kata "${kata}" dihapus. Sisa ${hasil.words.length} kata.`);
      }

      return reply(`Perintah tidak dikenal.\n${helpWordfilter}`);
    }

    // ================= KATALOG PRODUK =================
    case 'katalog':
    case 'produk': {
      if (!isGroup) return reply(mess.group);
      if (!isPremiumGroup(m.chat)) return tolakGrupFree(alert, 'Katalog produk');

      const sub = (args[0] || '').toLowerCase();
      const sisa = args.slice(1).join(' ').trim();
      const helpKatalog =
        'Format:\n' +
        '◉ .katalog list — daftar produk\n' +
        '◉ .katalog add <nama> | <harga> | <catatan> — khusus admin\n' +
        '◉ .katalog del <id> — khusus admin\n' +
        '◉ .katalog clear — khusus admin\n' +
        'Pesan: .order <id> <jumlah> [catatan]';

      if (!sub || sub === 'list' || sub === 'bantuan' || sub === 'help') {
        const items = getCatalog(m.chat).items;
        if (!items.length) {
          return reply('Katalog masih kosong.\nTambah: .katalog add <nama> | <harga> | <catatan>');
        }
        const lines = items.map(
          (it) => `◉ *${it.id}* — ${it.name}\n   Rp ${it.price.toLocaleString('id-ID')}${it.note ? ` · ${it.note}` : ''}`,
        );
        return reply(`🛍️ Katalog (${items.length}/${CATALOG_MAX_ITEMS}):\n${lines.join('\n')}\n\nPesan: .order <id> <jumlah>`);
      }

      if (!boleh('config')) return alert.send(mess.admin, '🛡️ ADMIN GROUP ONLY', 'owner');

      if (sub === 'add') {
        const parts = sisa.split('|').map((s) => s.trim());
        if (parts.length < 2) {
          return reply('Format: .katalog add <nama> | <harga> | <catatan>\nContoh: .katalog add Keripik 25000 | Renyah');
        }
        const [name, hargaRaw, ...rest] = parts;
        const price = Number(String(hargaRaw || '').replace(/[^0-9]/g, ''));
        const note = rest.join(' | ').trim();
        if (!name || !Number.isFinite(price) || price < 0) {
          return reply('Nama dan harga tidak valid.\nContoh: .katalog add Keripik 25000 | Renyah');
        }
        if (name.length > CATALOG_NAME_MAX) return reply(`Nama produk maksimal ${CATALOG_NAME_MAX} karakter.`);
        if (note.length > CATALOG_NOTE_MAX) return reply(`Catatan maksimal ${CATALOG_NOTE_MAX} karakter.`);
        const catalog = getCatalog(m.chat);
        if (catalog.items.length >= CATALOG_MAX_ITEMS) {
          return reply(`Batas maksimum ${CATALOG_MAX_ITEMS} produk.\nHapus dulu: .katalog del <id>`);
        }
        const hasil = setCatalog(m.chat, {
          items: [...catalog.items, { name, price, note }],
        });
        const added = hasil.items[hasil.items.length - 1];
        return reply(`✅ Produk ditambahkan: *${added.id}* — ${added.name} (Rp ${added.price.toLocaleString('id-ID')}).`);
      }

      if (sub === 'del' || sub === 'hapus' || sub === 'remove') {
        const ref = sisa.toLowerCase();
        if (!ref) return reply('Format: .katalog del <id>\nLihat: .katalog list');
        const prod = findProduct(m.chat, ref);
        if (!prod) return reply(`Produk "${ref}" tidak ada.\nLihat: .katalog list`);
        const catalog = getCatalog(m.chat);
        const hasil = setCatalog(m.chat, {
          items: catalog.items.filter((it) => it.id !== prod.id),
        });
        return reply(`🗑️ Produk "${prod.name}" dihapus. Sisa ${hasil.items.length} produk.`);
      }

      if (sub === 'clear') {
        setCatalog(m.chat, { items: [] });
        return reply('🗑️ Katalog dikosongkan.');
      }

      return reply(`Perintah tidak dikenal.\n${helpKatalog}`);
    }

    // ================= PESANAN KATALOG =================
    case 'order':
    case 'pesan': {
      if (!isGroup) return reply(mess.group);
      if (!isPremiumGroup(m.chat)) return tolakGrupFree(alert, 'Pesanan katalog');

      const sub = (args[0] || '').toLowerCase();
      if (sub === 'list') {
        if (!boleh('config')) return alert.send(mess.admin, '🛡️ ADMIN GROUP ONLY', 'owner');
        const list = listOrders(m.chat, { status: 'pending' });
        if (!list.length) return reply('Belum ada pesanan pending.');
        const lines = list.slice(0, 20).map(
          (o) => `◉ ${o.id} · ${o.productName} ×${o.qty} · Rp ${o.total.toLocaleString('id-ID')} · ${o.buyerName || o.buyer.split('@')[0]}${o.note ? ` · ${o.note}` : ''}`,
        );
        return reply(`🧾 Pesanan pending (${list.length}):\n${lines.join('\n')}\n\nSelesai: .order done <id>\nBatal: .order cancel <id>`);
      }

      if (sub === 'done' || sub === 'cancel' || sub === 'batal') {
        if (!boleh('config')) return alert.send(mess.admin, '🛡️ ADMIN GROUP ONLY', 'owner');
        const id = args[1] || '';
        if (!id) return reply('Sertakan ID pesanan. Lihat: .order list');
        const status = sub === 'done' ? 'done' : 'cancelled';
        const updated = updateOrderStatus(m.chat, id, status);
        if (!updated) return reply('ID tidak ditemukan atau pesanan sudah diproses.\nLihat: .order list');
        return reply(
          status === 'done'
            ? `✅ Pesanan ${id} ditandai selesai.`
            : `❌ Pesanan ${id} dibatalkan.`,
        );
      }

      const ref = sub;
      const qtyRaw = args[1];
      const note = args.slice(2).join(' ').trim();
      if (!ref || !qtyRaw) {
        return reply('Format: .order <id> <jumlah> [catatan]\nContoh: .order keripik 2 bungkus');
      }
      const qty = Number(qtyRaw);
      if (!Number.isInteger(qty) || qty < 1 || qty > 999) {
        return reply('Jumlah harus angka bulat 1–999.');
      }
      const prod = findProduct(m.chat, ref);
      if (!prod) return reply(`Produk "${ref}" tidak ada di katalog.\nLihat: .katalog list`);
      const order = createOrder({
        chat: m.chat,
        buyer: ctx.senderPn || m.sender,
        buyerName: ctx.pushname || '',
        productId: prod.id,
        productName: prod.name,
        price: prod.price,
        qty,
        note,
      });
      if (!order) return reply('Gagal membuat pesanan. Coba lagi.');
      return reply(
        `✅ Pesanan dibuat: *${order.id}*\n` +
          `◉ Produk : ${order.productName}\n` +
          `◉ Jumlah : ${order.qty}\n` +
          `◉ Total  : Rp ${order.total.toLocaleString('id-ID')}\n` +
          (order.note ? `◉ Catatan: ${order.note}\n` : '') +
          'Admin akan memproses pesanan ini.',
      );
    }

    // ================= STATISTIK CHAT =================
    case 'statistik':
    case 'chatstats': {
      if (!isGroup) return reply(mess.group);
      if (!boleh('info')) return alert.send(mess.admin, '🛡️ ADMIN GROUP ONLY', 'owner');
      if (!isPremiumGroup(m.chat) && !ctx.organization) {
        return tolakGrupFree(alert, 'Statistik chat');
      }
      const mDays = String(args[0] || '7').toLowerCase().match(/^(\d{1,2})d?$/);
      const days = mDays ? Number(mDays[1]) : NaN;
      if (!Number.isInteger(days) || days < 1 || days > 30) {
        return reply('Format: .statistik [1-30 hari]\nContoh: .statistik 7');
      }
      const s = chatStats(m.chat, { days });
      if (!s.trackingSince) {
        return reply(
          `Belum ada data chat ${days} hari terakhir.\n` +
            'Statistik mulai tercatat setelah fitur ini aktif di grup.',
        );
      }
      const jam = s.topHours
        .slice(0, 4)
        .map((h) => `${String(h.hour).padStart(2, '0')}:00 (${h.count})`)
        .join(', ') || '—';
      const pengirim = s.topSenders
        .slice(0, 5)
        .map((x, i) => `${i + 1}. ${x.name || x.jid.split('@')[0]} — ${x.count} pesan`)
        .join('\n') || '—';
      const kata = s.topWords
        .slice(0, 10)
        .map((w) => `${w.word} (${w.count})`)
        .join(', ') || '—';
      return reply(
        `📊 *Statistik chat (${days} hari)*\n` +
          `Periode: ${s.from} s/d ${s.to}\n` +
          `Total pesan: ${s.messages} · member aktif: ${s.uniqueSenders} · hari aktif: ${s.activeDays}\n\n` +
          `🕒 Jam aktif: ${jam}\n\n` +
          `🏆 Pengirim teratas:\n${pengirim}\n\n` +
          `💬 Kata populer: ${kata}`,
      );
    }

    // ================= LAPORAN MINGGUAN & WORD CLOUD =================
    case 'laporan': {
      if (!isGroup) return reply(mess.group);
      if (!boleh('info')) return alert.send(mess.admin, '🛡️ ADMIN GROUP ONLY', 'owner');
      if (!isPremiumGroup(m.chat) && !ctx.organization) {
        return tolakGrupFree(alert, 'Laporan mingguan');
      }
      const mDays = String(args[0] || '7').toLowerCase().match(/^(\d{1,2})d?$/);
      const days = mDays ? Number(mDays[1]) : NaN;
      if (!Number.isInteger(days) || days < 1 || days > 30) {
        return reply('Format: .laporan [1-30 hari]\nContoh: .laporan 7');
      }
      const rep = weeklyReport(m.chat, { days });
      if (!rep.trackingSince) {
        return reply(
          `Belum ada data untuk laporan ${days} hari terakhir.\n` +
            'Statistik mulai tercatat setelah fitur ini aktif di grup.',
        );
      }
      const jam = rep.topHours
        .slice(0, 4)
        .map((h) => `${String(h.hour).padStart(2, '0')}:00 (${h.count})`)
        .join(', ') || '—';
      const pengirim = rep.topSenders
        .slice(0, 5)
        .map((x, i) => `${i + 1}. ${x.name || x.jid.split('@')[0]} — ${x.count} pesan`)
        .join('\n') || '—';
      const kata = rep.topWords
        .slice(0, 10)
        .map((w) => `${w.word} (${w.count})`)
        .join(', ') || '—';
      return reply(
        `📋 *Laporan grup (${days} hari)*\n` +
          `Periode: ${rep.from} s/d ${rep.to}\n` +
          `💬 Pesan: ${rep.messages} · member aktif: ${rep.uniqueSenders} · hari aktif: ${rep.activeDays}\n` +
          `👥 Join: ${rep.joins} · keluar: ${rep.leaves} · insiden: ${rep.incidents} · command: ${rep.commands}\n\n` +
          `🕒 Jam aktif: ${jam}\n\n` +
          `🏆 Pengirim teratas:\n${pengirim}\n\n` +
          `💬 Kata populer: ${kata}\n\n` +
          'Word cloud: .wordcloud ' + days,
      );
    }

    case 'wordcloud':
    case 'wc': {
      if (!isGroup) return reply(mess.group);
      if (!boleh('info')) return alert.send(mess.admin, '🛡️ ADMIN GROUP ONLY', 'owner');
      if (!isPremiumGroup(m.chat) && !ctx.organization) {
        return tolakGrupFree(alert, 'Word cloud');
      }
      const mDays = String(args[0] || '7').toLowerCase().match(/^(\d{1,2})d?$/);
      const days = mDays ? Number(mDays[1]) : NaN;
      if (!Number.isInteger(days) || days < 1 || days > 30) {
        return reply('Format: .wordcloud [1-30 hari]\nContoh: .wordcloud 7');
      }
      const s = chatStats(m.chat, { days });
      if (!s.topWords.length) {
        return reply(
          `Belum ada kata populer untuk ${days} hari terakhir.\n` +
            'Word cloud butuh data chat yang sudah tercatat.',
        );
      }
      /** @type {Buffer | null} */
      let png = null;
      try {
        png = await renderWordCloudPng(s.topWords, {
          title: `Kata populer ${days} hari`,
        });
      } catch (err) {
        return reply(`❌ Gagal membuat word cloud: ${err.message}`);
      }
      if (!png) return reply('Belum ada kata populer untuk dibuat word cloud.');
      await sock.sendMessage(
        m.chat,
        {
          image: png,
          caption:
            `☁️ Word cloud grup — ${days} hari terakhir\n` +
            `Periode: ${s.from} s/d ${s.to} · ${s.messages} pesan`,
          contextInfo: styleContext(),
        },
        { quoted: m },
      );
      return true;
    }

    // ================= FORMULIR PENDAFTARAN =================
    case 'form':
    case 'formulir': {
      if (!isGroup) return reply(mess.group);
      if (!isPremiumGroup(m.chat)) return tolakGrupFree(alert, 'Formulir pendaftaran');

      const sub = (args[0] || '').toLowerCase();
      const jid = ctx.senderPn || m.sender;
      const helpForm =
        'Format:\n' +
        '◉ .form buat <judul> | <pertanyaan 1> | <pertanyaan 2> — khusus admin\n' +
        '◉ .form isi — mulai isi formulir aktif\n' +
        '◉ .form batal — batalkan pengisian\n' +
        '◉ .form lihat | buka | tutup | hasil | hapus — khusus admin';

      if (sub === 'isi' || sub === 'mulai') {
        const res = startForm(m.chat, { jid, name: ctx.pushname || '' });
        if (res.status === 'no-form') {
          return reply('Belum ada formulir di grup ini.\nAdmin: .form buat <judul> | <pertanyaan>');
        }
        if (res.status === 'closed') return reply(`Formulir "${res.title}" sedang ditutup.`);
        const pembuka = res.status === 'already'
          ? 'Kamu masih mengisi formulir ini.'
          : `📝 *${res.title}* (${res.total} pertanyaan)\nKirim "batal" untuk membatalkan.`;
        return reply(`${pembuka}\n\nSoal ${res.number}/${res.total}: ${res.question}`);
      }

      if (sub === 'batal') {
        return reply(
          cancelForm(m.chat, jid)
            ? '❌ Pengisian formulir dibatalkan.'
            : 'Tidak ada formulir yang sedang kamu isi.',
        );
      }

      if (!boleh('config')) return alert.send(mess.admin, '🛡️ ADMIN GROUP ONLY', 'owner');

      if (!sub || sub === 'lihat' || sub === 'status') {
        const form = getForm(m.chat);
        if (!form) return reply(`Belum ada formulir.\n${helpForm}`);
        const fields = form.fields.map((f, i) => `${i + 1}. ${f}`).join('\n');
        return reply(
          `📋 *${form.title}* — ${form.open ? 'BUKA' : 'TUTUP'}\n` +
            `Respons: ${form.responses.length} pendaftar\n\n${fields}\n\n` +
            'Isi: .form isi · Hasil: .form hasil',
        );
      }

      if (sub === 'buat' || sub === 'baru') {
        const parts = args.slice(1).join(' ').split('|').map((s) => s.trim());
        const title = parts[0] || '';
        const fields = parts.slice(1).filter(Boolean);
        if (!title || !fields.length) {
          return reply(
            'Format: .form buat <judul> | <pertanyaan 1> | <pertanyaan 2>\n' +
              'Contoh: .form buat Peserta | Nama lengkap | Nomor WA | Asal kota',
          );
        }
        if (title.length > FORM_TITLE_MAX) {
          return reply(`Judul maksimal ${FORM_TITLE_MAX} karakter.`);
        }
        if (fields.length > FORM_MAX_FIELDS) {
          return reply(`Maksimal ${FORM_MAX_FIELDS} pertanyaan.`);
        }
        if (fields.some((f) => f.length > FORM_FIELD_MAX)) {
          return reply(`Tiap pertanyaan maksimal ${FORM_FIELD_MAX} karakter.`);
        }
        const form = setForm(m.chat, {
          title,
          fields,
          open: true,
          createdAt: Date.now(),
          responses: [],
        });
        if (!form) return reply('Gagal membuat formulir.');
        return reply(
          `✅ Formulir dibuat: *${form.title}* (${form.fields.length} pertanyaan).\n` +
            'Member mulai: .form isi',
        );
      }

      if (sub === 'buka' || sub === 'tutup') {
        const form = getForm(m.chat);
        if (!form) return reply('Belum ada formulir. Buat dulu: .form buat <judul> | <pertanyaan>');
        const open = sub === 'buka';
        setForm(m.chat, { ...form, open });
        return reply(
          open
            ? `✅ Formulir "${form.title}" dibuka — member bisa .form isi.`
            : `🔒 Formulir "${form.title}" ditutup — jawaban baru tidak diterima.`,
        );
      }

      if (sub === 'hasil' || sub === 'rekap') {
        const form = getForm(m.chat);
        if (!form) return reply('Belum ada formulir.');
        if (!form.responses.length) return reply(`Belum ada pendaftar untuk "${form.title}".`);
        const tampil = form.responses.slice(0, 10).map((r, i) => {
          const identitas = r.name ? `${r.name} (@${r.jid.split('@')[0]})` : `@${r.jid.split('@')[0]}`;
          const jawaban = form.fields
            .map((f, idx) => `   ${idx + 1}) ${f}: ${r.answers[idx] || '-'}`)
            .join('\n');
          return `${i + 1}. ${identitas}\n${jawaban}`;
        });
        const sisa = form.responses.length - tampil.length;
        return reply(
          `📋 Pendaftar *${form.title}* (${form.responses.length}):\n` +
            `${tampil.join('\n')}` +
            (sisa > 0 ? `\n… dan ${sisa} pendaftar lain` : ''),
        );
      }

      if (sub === 'hapus') {
        if (!getForm(m.chat)) return reply('Belum ada formulir.');
        setForm(m.chat, null);
        return reply('🗑️ Formulir dan semua jawabannya dihapus.');
      }

      return reply(`Subcommand tidak dikenal.\n${helpForm}`);
    }

    // ================= ABSENSI EVENT =================
    case 'absen':
    case 'hadir': {
      if (!isGroup) return reply(mess.group);
      if (!isPremiumGroup(m.chat)) return tolakGrupFree(alert, 'Absensi event');

      const sub = (args[0] || '').toLowerCase();
      const helpAbsen =
        'Format:\n' +
        '◉ .absen buka <kode> <durasi> <judul> — khusus admin\n' +
        '◉ .absen hadir <kode> — catat kehadiran\n' +
        '◉ .absen rekap — daftar hadir (admin)\n' +
        '◉ .absen tutup — tutup sesi (admin)\n' +
        'Durasi: 15m, 2h, atau angka menit (1–720)';

      const catatHadir = (kode) => {
        if (!kode) return reply('Sertakan kode absensi.\nContoh: .absen hadir abc123');
        const hasil = markAttendance(m.chat, {
          code: kode,
          jid: ctx.senderPn || m.sender,
          name: ctx.pushname || '',
        });
        if (hasil.status === 'none') {
          return reply('Belum ada absensi aktif di grup ini.\nAdmin: .absen buka <kode> <durasi> <judul>');
        }
        if (hasil.status === 'expired') {
          return reply(`Absensi "${hasil.record?.title || 'ini'}" sudah berakhir.`);
        }
        if (hasil.status === 'wrong') {
          return reply('Kode absensi salah. Cek kode di pengumuman admin.');
        }
        if (hasil.status === 'duplicate') {
          return reply(`Kamu sudah tercatat hadir (${hasil.record?.present.length ?? 0} orang).`);
        }
        return reply(`✅ Hadir tercatat: ${ctx.pushname || 'Kamu'} (${hasil.total} orang).`);
      };

      if (command === 'hadir' || sub === 'hadir' || sub === 'isi') {
        return catatHadir(command === 'hadir' ? args[0] : args[1]);
      }

      if (!sub || sub === 'status') {
        const rec = getAttendance(m.chat);
        if (!rec) return reply(`Belum ada absensi aktif.\n${helpAbsen}`);
        if (Date.now() >= rec.endsAt) {
          return reply(
            `📋 Absensi "${rec.title}" sudah berakhir · ${rec.present.length} hadir.\n` +
              'Admin: .absen buka <kode> <durasi> <judul>',
          );
        }
        const sisa = Math.max(0, Math.ceil((rec.endsAt - Date.now()) / 60000));
        return reply(
          `📋 Absensi: *${rec.title}*\n` +
            `Kode: ${rec.code}\n` +
            `Sisa: ${sisa} menit · Hadir: ${rec.present.length} orang\n` +
            `Cara hadir: .absen hadir ${rec.code}`,
        );
      }

      if (sub === 'rekap') {
        if (!boleh('config')) return alert.send(mess.admin, '🛡️ ADMIN GROUP ONLY', 'owner');
        const rec = getAttendance(m.chat);
        if (!rec) return reply('Belum ada sesi absensi.');
        const lines = rec.present.map((p, i) => `${i + 1}. ${p.name || p.jid.split('@')[0]}`);
        const statusTeks = Date.now() >= rec.endsAt ? 'sudah berakhir' : 'aktif';
        return reply(
          `🧾 Rekap absensi: *${rec.title}* (${statusTeks})\n` +
            `Kode: ${rec.code} · Hadir: ${rec.present.length} orang\n` +
            (lines.length ? lines.join('\n') : 'Belum ada yang hadir.'),
        );
      }

      const adminSub = ['buka', 'mulai', 'start', 'tutup', 'close', 'selesai'].includes(sub);
      if (!adminSub) return catatHadir(sub);

      if (!boleh('config')) return alert.send(mess.admin, '🛡️ ADMIN GROUP ONLY', 'owner');

      if (sub === 'tutup' || sub === 'close' || sub === 'selesai') {
        const rec = closeAttendance(m.chat);
        if (!rec) return reply('Tidak ada sesi absensi aktif.');
        const lines = rec.present.map((p, i) => `${i + 1}. ${p.name || p.jid.split('@')[0]}`);
        return reply(
          `✅ Absensi "${rec.title}" ditutup · ${rec.present.length} hadir.` +
            (lines.length ? `\n${lines.join('\n')}` : ''),
        );
      }

      if (sub === 'buka' || sub === 'mulai' || sub === 'start') {
        const kode = args[1];
        const durasiToken = args[2];
        const judul = args.slice(3).join(' ').trim();
        const menitLangsung = /^\d+$/.test(String(durasiToken || '')) ? Number(durasiToken) : null;
        const parsed = menitLangsung == null ? parseDuration(durasiToken) : menitLangsung * 60_000;
        const menit = parsed == null || parsed === undefined ? NaN : Math.ceil(parsed / 60_000);
        if (!kode || !durasiToken || !Number.isFinite(menit)) {
          return reply(
            `Format: .absen buka <kode> <durasi> <judul>\n` +
              `Contoh: .absen buka rapat 2h Rapat Anggota\n${helpAbsen}`,
          );
        }
        const rec = openAttendance(m.chat, {
          code: kode,
          minutes: menit,
          title: judul,
          by: ctx.senderPn || m.sender,
        });
        if (!rec) {
          return reply(
            'Gagal membuka absensi. Cek kode (3–16 huruf/angka), durasi (1–720 menit), atau masih ada sesi aktif.\n' +
              'Tutup dulu: .absen tutup',
          );
        }
        return reply(
          `📋 Absensi dibuka: *${rec.title}*\n` +
            `Kode: *${rec.code}* · Durasi: ${menit} menit\n` +
            `Member hadir: .absen hadir ${rec.code}`,
        );
      }

      return catatHadir(sub);
    }

    // ================= FAQ AUTO-REPLY =================
    // ================= KOMUNITAS: TURNAMEN, POIN, PIKET, TIKET, DLL =================
    case 'turnamen': {
      if (!isGroup) return reply(mess.group);
      if (!isPremiumGroup(m.chat)) return tolakGrupFree(alert, 'Turnamen mini');
      const sub = (args[0] || '').toLowerCase();
      try {
        if (sub === 'buat') {
          if (!boleh('config')) return alert.send(mess.admin, '🛡️ ADMIN GROUP ONLY', 'owner');
          const pemain = (args.slice(1).join(' ') || '').split(',').map((s) => s.trim()).filter(Boolean);
          const t = turnamenBuat(m.chat, pemain, args.slice(2).join(' ') || null);
          return reply(formatTurnamen(t));
        }
        if (sub === 'lapor') {
          const pemenang = args.slice(1).join(' ').trim();
          const t = turnamenLapor(m.chat, pemenang);
          return reply(formatTurnamen(t));
        }
        const t = turnamenStatus(m.chat);
        return reply(t ? formatTurnamen(t) : 'Tidak ada turnamen. Buat: .turnamen buat A, B, C, D');
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'poin': {
      if (!isGroup) return reply(mess.group);
      if (!isPremiumGroup(m.chat)) return tolakGrupFree(alert, 'Poin & ranking');
      const sub = (args[0] || '').toLowerCase();
      try {
        if (sub === 'top') return reply(formatPoinTop(poinTop(m.chat, 10)));
        if (sub === 'reset') {
          if (!boleh('config')) return alert.send(mess.admin, '🛡️ ADMIN GROUP ONLY', 'owner');
          poinReset(m.chat);
          return reply('🗑️ Semua poin direset.');
        }
        if (sub === '+' || sub === '-') {
          if (!boleh('config')) return alert.send(mess.admin, '🛡️ ADMIN GROUP ONLY', 'owner');
          const nomor = (args[1] || '').replace(/[^0-9]/g, '');
          const nilai = Number((args[2] || '').replace(/[^\d-]/g, ''));
          const alasan = args.slice(3).join(' ').trim() || undefined;
          const rec = poinCatat(m.chat, nomor, sub === '-' ? -Math.abs(nilai) : Math.abs(nilai), alasan);
          return reply(`⭐ *${rec.nomor}* sekarang ${rec.total} poin${alasan ? ` (${alasan})` : ''}`);
        }
        return reply('Format:\n◉ .poin + <nomor> <angka> [alasan] — admin\n◉ .poin top');
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'piket': {
      if (!isGroup) return reply(mess.group);
      if (!isPremiumGroup(m.chat)) return tolakGrupFree(alert, 'Jadwal piket');
      const sub = (args[0] || '').toLowerCase();
      try {
        if (sub === 'hari' || sub === 'hariini') {
          const hari = piketHariIni(m.chat);
          return reply(hari.daftar.length
            ? `🧹 *Piket ${hari.hari}:*\n◉ ${hari.daftar.join('\n◉ ')}`
            : `Tidak ada piket ${hari.hari}.`);
        }
        if (sub === 'list') {
          const jadwal = piketList(m.chat);
          if (!jadwal.length) return reply('Belum ada jadwal piket. Set: .piket <hari> <nama1, nama2>');
          return reply(
            `🧹 *Jadwal Piket*\n${jadwal.map((j) => `◉ ${j.hari}: ${j.daftar.join(', ')}`).join('\n')}`,
          );
        }
        if (!sub) return reply('Format: .piket <senin..minggu> <nama1, nama2> · .piket hari · .piket list');
        if (!boleh('config')) return alert.send(mess.admin, '🛡️ ADMIN GROUP ONLY', 'owner');
        const daftar = args.slice(1).join(' ').split(',').map((s) => s.trim()).filter(Boolean);
        piketSet(m.chat, sub, daftar);
        return reply(`✅ Piket *${sub}*: ${daftar.join(', ')}`);
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'tiket': {
      if (!isGroup) return reply(mess.group);
      if (!isPremiumGroup(m.chat)) return tolakGrupFree(alert, 'Tiket helpdesk');
      const sub = (args[0] || '').toLowerCase();
      try {
        if (sub === 'buat') {
          const masalah = args.slice(1).join(' ').trim();
          const t = tiketBuat(m.chat, ctx.sender || m.sender || '', masalah);
          return reply(`🎫 *Tiket ${t.id} dibuka*\n◉ ${t.masalah}\nProses: .tiket proses ${t.id}`);
        }
        if (sub === 'proses' || sub === 'tutup') {
          if (!boleh('config')) return alert.send(mess.admin, '🛡️ ADMIN GROUP ONLY', 'owner');
          const t = sub === 'proses'
            ? tiketSet(m.chat, args[1] || '', 'proses')
            : tiketTutup(m.chat, args[1] || '');
          return reply(`🎫 *${t.id}* → *${t.status}*`);
        }
        const status = ['buka', 'proses', 'tutup'].includes(sub) ? sub : null;
        const list = tiketList(m.chat, status);
        return reply(list.length ? formatTiket(list) : 'Tidak ada tiket. Buat: .tiket buat <masalah>');
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'kartu': {
      if (!isGroup) return reply(mess.group);
      if (!isPremiumGroup(m.chat)) return tolakGrupFree(alert, 'Kartu anggota');
      const isi = args.join(' ').trim();
      if (!isi) return reply('Format: .kartu <nama> [jabatan]\nContoh: .kartu Budi Bendahara');
      try {
        const [nama, ...jabatan] = isi.split(' ');
        const nomor = (ctx.sender || m.sender || '').replace(/[^0-9]/g, '');
        const k = kartuAnggota(m.chat, {
          nama,
          jabatan: jabatan.join(' ') || null,
          nomor,
          grup: groupName || null,
        });
        return reply(k || formatKartu(kartuCari(m.chat, nomor)));
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'referral': {
      if (!isGroup) return reply(mess.group);
      if (!isPremiumGroup(m.chat)) return tolakGrupFree(alert, 'Referral grup');
      const sub = (args[0] || '').toLowerCase();
      try {
        if (sub === 'set') {
          if (!boleh('config')) return alert.send(mess.admin, '🛡️ ADMIN GROUP ONLY', 'owner');
          const r = referralSet(m.chat, args[1] || '', args[2] || '');
          return reply(`🔗 *Kode ${r.kode}* milik ${r.pemilik} aktif.\nPakai: .referral pakai ${r.kode}`);
        }
        if (sub === 'pakai') {
          const r = referralPakai(m.chat, args[1] || '', (ctx.sender || m.sender || '').replace(/[^0-9]/g, ''));
          return reply(`🎉 *${r.kode}* → ${r.pemilik} kini ${r.pakai} referral.`);
        }
        if (sub === 'top') return reply(formatReferralTop(referralTop(m.chat, 10)));
        return reply('Format: .referral set <kode> <pemilik> · .referral pakai <kode> · .referral top');
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'welcome': {
      if (!isGroup) return reply(mess.group);
      if (!isPremiumGroup(m.chat)) return tolakGrupFree(alert, 'Welcome template');
      const sub = (args[0] || '').toLowerCase();
      try {
        if (sub === 'set') {
          if (!boleh('config')) return alert.send(mess.admin, '🛡️ ADMIN GROUP ONLY', 'owner');
          welcomeTemplateSet(m.chat, args.slice(1).join(' '));
          return reply('✅ Template welcome disimpan. Placeholder: {nama}, {grup}');
        }
        if (sub === 'hapus') {
          if (!boleh('config')) return alert.send(mess.admin, '🛡️ ADMIN GROUP ONLY', 'owner');
          return reply(welcomeTemplateHapus(m.chat) ? 'Template dihapus.' : 'Belum ada template.');
        }
        const tpl = welcomeTemplateGet(m.chat);
        return reply(tpl ? `📜 *Template:*\n${tpl}\n\nContoh hasil:\n${welcomeRender(m.chat, 'Budi', groupName || 'Grup') || '(belum diset)'}` : 'Belum ada template. Set: .welcome set <teks>');
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'pasif': {
      if (!isGroup) return reply(mess.group);
      if (!isPremiumGroup(m.chat)) return tolakGrupFree(alert, 'Deteksi member pasif');
      try {
        pasifCatat(m.chat, (ctx.sender || m.sender || '').replace(/[^0-9]/g, ''));
        const hariMin = args[0] ? Number(args[0]) || 7 : 7;
        const rows = pasifList(m.chat, hariMin);
        return reply(rows.length ? formatPasif(rows, hariMin) : `Tidak ada member pasif ≥ ${hariMin} hari.`);
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'export': {
      if (!isGroup) return reply(mess.group);
      if (!isPremiumGroup(m.chat)) return tolakGrupFree(alert, 'Export anggota');
      try {
        const csv = anggotaExport(m.chat);
        await sock.sendMessage(
          m.chat,
          {
            document: Buffer.from(csv, 'utf8'),
            fileName: `anggota-${Date.now()}.csv`,
            mimetype: 'text/csv',
          },
          { quoted: m },
        );
        return reply('📄 CSV anggota terkirim.');
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'backup': {
      if (!isGroup) return reply(mess.group);
      if (!isPremiumGroup(m.chat)) return tolakGrupFree(alert, 'Backup config grup');
      const sub = (args[0] || '').toLowerCase();
      try {
        if (sub === 'simpan') {
          if (!boleh('config')) return alert.send(mess.admin, '🛡️ ADMIN GROUP ONLY', 'owner');
          const data = { antilink: true, aturan: args.slice(1).join(' ') || null, disimpan: Date.now() };
          grupConfigBackup(m.chat, data);
          return reply('💾 Config grup disimpan. Ambil: .backup ambil');
        }
        if (sub === 'pulihkan') {
          if (!boleh('config')) return alert.send(mess.admin, '🛡️ ADMIN GROUP ONLY', 'owner');
          const data = grupConfigRestore(m.chat, args.slice(1).join(' '));
          return reply(`♻️ Config dipulihkan: ${Object.keys(data).length} kunci.`);
        }
        const b = grupConfigAmbil(m.chat);
        return reply(b ? `💾 Backup terakhir (${b.ts ? new Date(b.ts).toISOString().slice(0, 10) : '?'}):\n\`\`\`\n${b.json.slice(0, 500)}\n\`\`\`` : 'Belum ada backup. Simpan: .backup simpan');
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'aturan': {
      if (!isGroup) return reply(mess.group);
      if (!isPremiumGroup(m.chat)) return tolakGrupFree(alert, 'Template aturan');
      const sub = (args[0] || '').toLowerCase();
      try {
        if (sub === 'template') {
          return reply(aturanTemplate(args[1] ? Number(args[1]) : undefined));
        }
        if (sub === 'set') {
          if (!boleh('config')) return alert.send(mess.admin, '🛡️ ADMIN GROUP ONLY', 'owner');
          aturanSet(m.chat, args.slice(1).join(' '));
          return reply('✅ Aturan grup disimpan. Lihat: .aturan lihat');
        }
        if (sub === 'hapus') {
          if (!boleh('config')) return alert.send(mess.admin, '🛡️ ADMIN GROUP ONLY', 'owner');
          return reply(aturanHapus(m.chat) ? 'Aturan dihapus.' : 'Belum ada aturan.');
        }
        const a = aturanGet(m.chat);
        return reply(a ? `📜 *Aturan Grup*\n${a}` : 'Belum ada aturan. Template: .aturan template');
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'namagrup': {
      if (!isGroup) return reply(mess.group);
      if (!isPremiumGroup(m.chat)) return tolakGrupFree(alert, 'Ide nama grup');
      const isi = args.join(' ').trim();
      if (!isi) {
        return reply(`Format: .namagrup <jenis> <tema>\nJenis: ${Object.keys(NAMA_GRUP_JENIS).join(', ')}\nContoh: .namagrup komunitas jahit`);
      }
      try {
        const [jenis, ...tema] = isi.split(/\s+/);
        const ide = namaGrupIde(jenis, tema.join(' ') || '');
        return reply(formatNamaGrup(ide, jenis));
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    // ================= EVENT KOMUNITAS =================
    case 'rsvp': {
      if (!isGroup) return reply(mess.group);
      if (!isPremiumGroup(m.chat)) return tolakGrupFree(alert, 'RSVP event');
      const sub = (args[0] || '').toLowerCase();
      try {
        if (sub === 'buat') {
          if (!boleh('config')) return alert.send(mess.admin, '🛡️ ADMIN GROUP ONLY', 'owner');
          const [nama, tanggal, tempat] = args.slice(1).join(' ').split('|').map((s) => s.trim());
          const r = rsvpBuat(m.chat, { nama, tanggal, tempat: tempat || undefined });
          return reply(`📅 *Event \`${r.id}\` dibuat*\n◉ ${r.nama}${r.tanggal ? ` · ${r.tanggal}` : ''}${r.tempat ? ` · ${r.tempat}` : ''}\nKonfirmasi: .rsvp hadir|ragu|tidak`);
        }
        if (['hadir', 'ragu', 'tidak'].includes(sub)) {
          const nomor = (ctx.senderPn || m.sender || '').replace(/[^0-9]/g, '');
          const r = rsvpSet(m.chat, nomor, sub);
          return reply(`✅ ${nomor} → *${sub}*`);
        }
        if (sub === 'tutup') {
          if (!boleh('config')) return alert.send(mess.admin, '🛡️ ADMIN GROUP ONLY', 'owner');
          const r = rsvpTutup(m.chat);
          const peserta = Object.values(r.peserta || {});
          const hadir = peserta.filter((p) => p.status === 'hadir').length;
          const ragu = peserta.filter((p) => p.status === 'ragu').length;
          return reply(`📁 Event ditutup. Hadir: ${hadir} · ragu: ${ragu} · tidak: ${peserta.length - hadir - ragu}`);
        }
        return reply(formatRsvpRekap(rsvpRekap(m.chat)));
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'polling': {
      if (!isGroup) return reply(mess.group);
      if (!isPremiumGroup(m.chat)) return tolakGrupFree(alert, 'Polling jadwal');
      const sub = (args[0] || '').toLowerCase();
      try {
        if (sub === 'buat') {
          if (!boleh('config')) return alert.send(mess.admin, '🛡️ ADMIN GROUP ONLY', 'owner');
          const [judul, ...opsi] = args.slice(1).join(' ').split('|').map((s) => s.trim());
          const p = pollingBuat(m.chat, { judul, opsi });
          return reply(`🗳️ *Polling \`${p.id}\`: ${p.judul}*\n${p.opsi.map((o, i) => `${i + 1}. ${o}`).join('\n')}\n\nPilih: .polling <nomor>`);
        }
        if (sub === 'tutup') {
          if (!boleh('config')) return alert.send(mess.admin, '🛡️ ADMIN GROUP ONLY', 'owner');
          const p = pollingTutup(m.chat);
          return reply(`📁 Polling ditutup.`);
        }
        if (/^[1-9]\d*$/.test(sub)) {
          const nomor = (ctx.senderPn || m.sender || '').replace(/[^0-9]/g, '');
          const r = pollingPilih(m.chat, nomor, parseAngka(sub) ?? 0);
          return reply(`🗳️ ${nomor} memilih *${r.pilihan}*${r.ganti ? ' (diperbarui)' : ''}`);
        }
        return reply(formatPollingRekap(pollingRekap(m.chat)));
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'ulang': {
      if (!isGroup) return reply(mess.group);
      if (!isPremiumGroup(m.chat)) return tolakGrupFree(alert, 'Pengingat berulang');
      const sub = (args[0] || '').toLowerCase();
      try {
        if (sub === 'set') {
          if (!boleh('config')) return alert.send(mess.admin, '🛡️ ADMIN GROUP ONLY', 'owner');
          const [nama, pola, jam, hari, tgl] = args.slice(1).join(' ').split('|').map((s) => s.trim());
          const r = ulangSet(m.chat, {
            nama, pola, jam,
            hari: hari ? parseAngka(hari) : undefined,
            tgl: tgl ? parseAngka(tgl) : undefined,
          });
          const ts = ulangBerikutnya(m.chat, r.id);
          return reply(`🔁 *${r.nama}* (${r.pola} · ${r.jam}) disimpan.\nID: \`${r.id}\`${ts ? ` · Berikutnya: ${new Date(ts).toISOString().slice(0, 16).replace('T', ' ')} WIB` : ''}`);
        }
        if (sub === 'hapus') {
          return reply(ulangHapus(m.chat, args[1] || '') ? 'Pengingat dihapus.' : 'Tidak ditemukan.');
        }
        if (sub === 'cek') {
          const ts = ulangBerikutnya(m.chat, args[1] || '');
          return reply(ts ? `⏰ Berikutnya: ${new Date(ts).toISOString().slice(0, 16).replace('T', ' ')} WIB` : 'Tidak ditemukan.');
        }
        const list = ulangList(m.chat);
        return reply(list.length ? formatUlangList(list) : 'Belum ada pengingat berulang.\nSet: .ulang set <nama>|<harian|mingguan|bulanan>|<HH:mm>[|<hari 1-7>|<tgl 1-28>]');
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'tamu': {
      if (!isGroup) return reply(mess.group);
      if (!isPremiumGroup(m.chat)) return tolakGrupFree(alert, 'Daftar tamu');
      const sub = (args[0] || '').toLowerCase();
      try {
        if (sub === 'add') {
          const [nama, kategori, undangan] = args.slice(1).join(' ').split('|').map((s) => s.trim());
          const r = tamuAdd(m.chat, { nama, kategori: kategori || undefined, undangan: undangan || undefined });
          return reply(`👥 *${r.nama}* masuk daftar tamu (${r.kategori || 'umum'}).`);
        }
        if (sub === 'rsvp') {
          const [nama, status] = args.slice(1).join(' ').split('|').map((s) => s.trim());
          const r = /** @type {Record<string, any>} */ (tamuRsvp(m.chat, nama || '', status || 'hadir'));
          return reply(`✅ *${r.nama}* → ${r.rsvp || status || 'hadir'}`);
        }
        if (sub === 'cari') {
          const hasil = tamuCari(m.chat, args[1] || '');
          return reply(`${formatTamuRekap(tamuRekap(m.chat))}\n\n${hasil.map((t) => `◉ ${t.nama} [${t.kategori}]`).join('\n')}`);
        }
        return reply(formatTamuRekap(tamuRekap(m.chat)));
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'undangan': {
      if (!isGroup) return reply(mess.group);
      if (!isPremiumGroup(m.chat)) return tolakGrupFree(alert, 'Generator undangan');
      const [jenis, nama1, nama2, tanggal, waktu, tempat, penyelenggara] = (text || '').trim().split('|').map((s) => s.trim());
      try {
        return reply(undanganTeks({
          jenis: jenis || '',
          nama1: nama1 || '',
          nama2: nama2 || undefined,
          tanggal: tanggal || '',
          waktu: waktu || '',
          tempat: tempat || undefined,
          penyelenggara: penyelenggara || undefined,
        }));
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'bagi': {
      if (!isGroup) return reply(mess.group);
      if (!isPremiumGroup(m.chat)) return tolakGrupFree(alert, 'Pembagi kelompok');
      const jumlah = parseAngka(args[0]) ?? 0;
      const peserta = args.slice(1).join(' ').split(',').map((s) => s.trim()).filter(Boolean);
      try {
        return reply(formatBagiKelompok(bagiKelompok(peserta, jumlah)));
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'undian': {
      if (!isGroup) return reply(mess.group);
      if (!isPremiumGroup(m.chat)) return tolakGrupFree(alert, 'Undian pemenang');
      const jumlah = parseAngka(args[0]) ?? 0;
      const peserta = args.slice(1).join(' ').split(',').map((s) => s.trim()).filter(Boolean);
      try {
        return reply(formatUndian(undian(peserta, jumlah)));
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'kask': {
      if (!isGroup) return reply(mess.group);
      if (!isPremiumGroup(m.chat)) return tolakGrupFree(alert, 'Kas komunitas');
      const sub = (args[0] || '').toLowerCase();
      try {
        if (sub === 'catat') {
          if (!boleh('config')) return alert.send(mess.admin, '🛡️ ADMIN GROUP ONLY', 'owner');
          const [jenis, jumlah, ket] = args.slice(1).join(' ').split('|').map((s) => s.trim());
          const r = kasKomunitasCatat(m.chat, { jenis, jumlah: parseAngka(jumlah) ?? 0, keterangan: ket || '' });
          return reply(`💰 Kas ${r.jenis} Rp ${r.jumlah.toLocaleString('id-ID')} — ${r.keterangan}\nID: \`${r.id}\``);
        }
        if (sub === 'saldo') return reply(formatKasKomunitasSaldo(kasKomunitasSaldo(m.chat)));
        if (sub === 'rekap') return reply(formatKasKomunitasRekap(kasKomunitasRekap(m.chat, { rentang: args[1] || undefined })));
        return reply('Format: .kask catat <masuk|keluar>|<jumlah>|<ket> · .kask saldo · .kask rekap');
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'pinjam': {
      if (!isGroup) return reply(mess.group);
      if (!isPremiumGroup(m.chat)) return tolakGrupFree(alert, 'Pinjam barang');
      const sub = (args[0] || '').toLowerCase();
      try {
        if (sub === 'add') {
          if (!boleh('config')) return alert.send(mess.admin, '🛡️ ADMIN GROUP ONLY', 'owner');
          const [nama, jumlah] = args.slice(1).join(' ').split('|').map((s) => s.trim());
          const r = barangAdd(m.chat, { nama, jumlah: parseAngka(jumlah) ?? 1 });
          return reply(`📦 *${r.nama}* × ${r.stok} terdaftar di inventaris.`);
        }
        if (sub === 'ambil') {
          const [nama, jumlah, peminjam] = args.slice(1).join(' ').split('|').map((s) => s.trim());
          const r = /** @type {Record<string, any>} */ (barangPinjam(m.chat, nama || '', parseAngka(jumlah) ?? 1, peminjam || ''));
          return reply(`📤 *${r.nama || nama}* dipinjam ${jumlah} oleh ${peminjam}`);
        }
        if (sub === 'balik') {
          const [nama, jumlah] = args.slice(1).join(' ').split('|').map((s) => s.trim());
          const r = barangKembali(m.chat, nama || '', parseAngka(jumlah) ?? 1);
          return reply(`📥 *${r.nama}* dikembalikan ${jumlah}`);
        }
        if (sub === 'hapus') {
          if (!boleh('config')) return alert.send(mess.admin, '🛡️ ADMIN GROUP ONLY', 'owner');
          return reply(barangHapus(m.chat, args[1] || '') ? 'Barang dihapus.' : 'Tidak ditemukan.');
        }
        return reply(formatBarangList(barangList(m.chat)));
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'pertumbuhan': {
      if (!isGroup) return reply(mess.group);
      if (!isPremiumGroup(m.chat)) return tolakGrupFree(alert, 'Laporan pertumbuhan member');
      const sub = (args[0] || '').toLowerCase();
      try {
        if (sub === 'laporan') return reply(formatPertumbuhan(pertumbuhanLaporan(m.chat)));
        if (!boleh('config')) return alert.send(mess.admin, '🛡️ ADMIN GROUP ONLY', 'owner');
        const [bulan, jumlah] = (text || '').trim().split('|').map((s) => s.trim());
        const r = pertumbuhanCatat(m.chat, { bulan: bulan || '', jumlahMember: parseAngka(jumlah) ?? 0 });
        return reply(`📈 Data ${r.bulan}: ${r.jumlahMember} member${r.diperbarui ? ' (diperbarui)' : ''}. Laporan: .pertumbuhan laporan`);
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    // ================= ARISAN & TITIPAN =================
    case 'arisan': {
      if (!isGroup) return reply(mess.group);
      if (!isPremiumGroup(m.chat)) return tolakGrupFree(alert, 'Arisan keluarga');
      const sub = (args[0] || 'status').toLowerCase();
      try {
        if (sub === 'buat') {
          const nama = (args[1] || '').trim();
          const anggota = parseAngka(args[2] || '') ?? 0;
          const iuran = parseAngka(args[3] || '') ?? 0;
          const r = arisanBuat(m.chat, { nama, jumlahAnggota: anggota, iuranRupiah: iuran });
          return reply(`🎯 *Arisan ${r.nama}* dibuat — ${anggota} anggota, iuran Rp ${Number(iuran).toLocaleString('id-ID')}/periode.\nDaftar peserta: .arisan ikut <nama>`);
        }
        if (sub === 'ikut') {
          const r = /** @type {Record<string, any>} */ (arisanPeserta(m.chat, (args[1] || '').trim()));
          return reply(`✅ ${r.nama} ikut arisan (${r.totalPeserta}).`);
        }
        if (sub === 'putar') {
          const r = arisanPutar(m.chat, (args[1] || '').trim());
          return reply(`🎉 *${r.nama}* dapat giliran arisan periode ini!`);
        }
        if (sub === 'tutup') {
          arisanTutup(m.chat);
          return reply('🏁 Arisan ditutup. Buat lagi: .arisan buat <nama> <anggota> <iuran>');
        }
        return reply(formatArisanStatus(arisanStatus(m.chat)));
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .arisan buat <nama> <anggota> <iuran> | ikut <nama> | putar <nama> | status | tutup`);
      }
    }

    case 'titipan': {
      if (!isGroup) return reply(mess.group);
      if (!isPremiumGroup(m.chat)) return tolakGrupFree(alert, 'Titipan keluarga');
      const sub = (args[0] || 'saldo').toLowerCase();
      try {
        if (sub === 'masuk' || sub === 'keluar') {
          const r = titipanCatat(m.chat, {
            nama: (args[1] || '').trim(),
            keterangan: args.slice(3).join(' '),
            rupiah: parseAngka(args[2] || '') ?? 0,
            arah: sub,
          });
          return reply(`💰 Titipan ${sub}: ${r.nama} Rp ${Number(r.rupiah).toLocaleString('id-ID')}${r.keterangan ? ` (${r.keterangan})` : ''}`);
        }
        if (sub === 'hapus') {
          titipanHapus(m.chat, args[1] || '');
          return reply('🗑️ Entri titipan dihapus.');
        }
        return reply(formatTitipanSaldo(titipanSaldo(m.chat, (text || '').trim() === 'titipan' ? '' : (args[1] || '').trim() || undefined)));
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .titipan masuk|keluar <nama> <nominal> [ket] | saldo [nama] | hapus <id>`);
      }
    }

    // ================= SEKOLAH (GRUP) =================
    case 'presensi': {
      if (!isGroup) return reply(mess.group);
      if (!isPremiumGroup(m.chat)) return tolakGrupFree(alert, 'Presensi kelas');
      const sub = (args[0] || 'rekap').toLowerCase();
      try {
        if (sub === 'hapus') {
          const r = presensiHapus(m.chat, args[1] || '');
          return reply(`🗑️ Presensi ${r.tanggal} dihapus (${r.dihapus} siswa).`);
        }
        if (sub === 'catat') {
          const r = presensiCatat(m.chat, args[1] || '', args.slice(2).join(' ').split(',').map((s) => s.trim()).filter(Boolean));
          return reply(`📋 *Presensi ${r.tanggal}*: ${r.hadir} hadir, ${r.sakit} sakit, ${r.izin} izin, ${r.alfa} alfa (${r.jumlahSiswa} siswa).\nRekap: .presensi rekap ${r.tanggal}`);
        }
        return reply(presensiRekap(m.chat, sub === 'rekap' ? args[1] || undefined : undefined).teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .presensi catat <YYYY-MM-DD> <nama[, nama=sakit|izin|alfa]> | rekap [tanggal] | hapus <tanggal>`);
      }
    }

    case 'nilai': {
      if (!isGroup) return reply(mess.group);
      if (!isPremiumGroup(m.chat)) return tolakGrupFree(alert, 'Rekap nilai kelas');
      const sub = (args[0] || 'ranking').toLowerCase();
      try {
        if (sub === 'catat') {
          const r = nilaiCatat(m.chat, { nama: args[1] || '', mapel: args[2] || '', nilai: parseAngka(args[3] || '') ?? 0 });
          return reply(`✏️ ${r.nama} — ${r.mapel}: ${r.nilai}${r.diperbarui ? ' (diperbarui)' : ''}`);
        }
        if (sub === 'hapus') {
          const r = nilaiHapus(m.chat, args[1] || '', args[2] || undefined);
          return reply(`🗑️ Nilai ${r.nama} dihapus.`);
        }
        return reply(nilaiRanking(m.chat, sub === 'ranking' ? args[1] || undefined : undefined).teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .nilai catat <nama> <mapel> <nilai> | ranking [mapel] | hapus <nama> [mapel]`);
      }
    }

    case 'jadwalguru': {
      if (!isGroup) return reply(mess.group);
      if (!isPremiumGroup(m.chat)) return tolakGrupFree(alert, 'Jadwal guru');
      const sub = (args[0] || 'list').toLowerCase();
      try {
        if (sub === 'add') {
          const r = jadwalGuru(m.chat, {
            guru: args[1] || '',
            hari: (args[2] || '').toLowerCase(),
            jamMulai: args[3] || '',
            jamSelesai: args[4] || '',
            kelas: args[5] || '',
          });
          return reply(`🗓️ Slot *${r.guru}* — ${r.hari} ${r.jamMulai}-${r.jamSelesai} (${r.kelas}) tersimpan. ID: \`${r.id}\``);
        }
        if (sub === 'bentrok') return reply(jadwalBentrok(m.chat).teks);
        if (sub === 'hapus') {
          jadwalGuruHapus(m.chat, args[1] || '');
          return reply('🗑️ Slot jadwal dihapus.');
        }
        const r = jadwalGuruList(m.chat, sub === 'list' ? undefined : undefined);
        return reply(r.teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .jadwalguru add <guru> <hari> <jam mulai> <jam selesai> <kelas> | bentrok | list | hapus <id>`);
      }
    }

    case 'pelanggaran': {
      if (!isGroup) return reply(mess.group);
      if (!isPremiumGroup(m.chat)) return tolakGrupFree(alert, 'Poin pelanggaran');
      const sub = (args[0] || 'status').toLowerCase();
      try {
        if (sub === 'catat') {
          const r = /** @type {Record<string, any>} */ (pelanggaranCatat(m.chat, { nama: args[1] || '', jenis: args.slice(2).join(' ') }));
          return reply(`⚠️ ${r.nama} dicatat: ${r.jenis} (+${r.poin} poin).\nCek total: .pelanggaran status ${r.nama}`);
        }
        if (sub === 'hapus') {
          pelanggaranHapus(m.chat, args[1] || '');
          return reply('🗑️ Catatan pelanggaran dihapus.');
        }
        return reply(pelanggaranStatus(m.chat, args[1] || '').teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .pelanggaran catat <nama> <jenis> | status <nama> | hapus <id>`);
      }
    }

    case 'proker': {
      if (!isGroup) return reply(mess.group);
      if (!isPremiumGroup(m.chat)) return tolakGrupFree(alert, 'Program kerja OSIS');
      const sub = (args[0] || 'list').toLowerCase();
      try {
        if (sub === 'add') {
          const r = prokerTambah(m.chat, {
            nama: args[1] || '',
            bidang: args[2] || 'Umum',
            penanggung: args[3] || '',
          });
          return reply(`📋 *${r.nama}* (${r.bidang}) — PIC ${r.penanggung}. ID: \`${r.id}\``);
        }
        if (sub === 'update') {
          const r = prokerUpdate(m.chat, args[1] || '', (args[2] || 'jalan').toLowerCase());
          return reply(`🔄 *${r.nama}* → status ${r.status}.`);
        }
        if (sub === 'hapus') {
          prokerHapus(m.chat, args[1] || '');
          return reply('🗑️ Program kerja dihapus.');
        }
        return reply(prokerList(m.chat, sub === 'list' ? undefined : undefined).teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .proker add <nama> <bidang> <penanggung> | update <id> <rencana|jalan|selesai> | list | hapus <id>`);
      }
    }

    case 'perpus': {
      if (!isGroup) return reply(mess.group);
      if (!isPremiumGroup(m.chat)) return tolakGrupFree(alert, 'Perpustakaan sekolah');
      const sub = (args[0] || 'list').toLowerCase();
      try {
        if (sub === 'add') {
          const r = bukuAdd(m.chat, { judul: args[1] || '', penulis: args[2] || undefined, jumlah: parseAngka(args[3] || '') ?? 1 });
          return reply(`📚 *${r.judul}* (${r.penulis || '-'}) × ${r.jumlah} terdaftar. Tersedia: ${r.tersedia}`);
        }
        if (sub === 'hapus') {
          bukuHapus(m.chat, args[1] || '');
          return reply('🗑️ Buku dihapus dari inventaris.');
        }
        return reply(bukuList(m.chat, sub === 'list' ? undefined : args.slice(1).join(' ')).teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .perpus add <judul> [penulis] [jumlah] | list [kata] | hapus <judul>`);
      }
    }

    case 'pinjambuku': {
      if (!isGroup) return reply(mess.group);
      if (!isPremiumGroup(m.chat)) return tolakGrupFree(alert, 'Peminjaman buku');
      const sub = (args[0] || '').toLowerCase();
      try {
        if (sub === 'pinjam') {
          const r = bukuPinjam(m.chat, args[1] || '', args[2] || '', args[3] ? parseAngka(args[3]) ?? undefined : undefined);
          return reply(`📖 *${args[1]}* dipinjam ${args[2]} — jatuh tempo ${r.jatuhTempo}.`);
        }
        if (sub === 'kembali') {
          const r = bukuKembali(m.chat, args[1] || '', args[2] || '');
          return reply(`📥 *${args[1]}* kembali${r.telat ? ` — telat ${r.telatHari} hari` : ' tepat waktu'}. Terima kasih!`);
        }
        if (sub === 'telat') return reply(bukuTelat(m.chat).teks);
        return reply('Format: .pinjambuku pinjam <judul> <nama> [hari] | kembali <judul> <nama> | telat');
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    // ================= ACARA KOMUNITAS =================
    case 'twibbon': {
      if (!/image/.test(mime)) return reply('Kirim/reply foto dengan caption: .twibbon <judul acara> | [teks bawah]');
      const [judul, teksBawah] = (text || '').split('|').map((s) => s.trim());
      if (!judul) return reply('Format: .twibbon <judul acara> | [teks bawah]');
      try {
        const media = await downloadMedia(sock, quoted);
        const out = await twibbonBuat(media, { judul, teksBawah });
        await sock.sendMessage(m.chat, { image: out, caption: `🖼️ Twibbon ${judul}` }, { quoted: m });
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
      return true;
    }

    case 'donasi': {
      if (!isGroup) return reply(mess.group);
      if (!isPremiumGroup(m.chat)) return tolakGrupFree(alert, 'Tracker donasi');
      const sub = (args[0] || 'status').toLowerCase();
      try {
        if (sub === 'set') {
          const [tujuan, target, tenggat] = args.slice(1).join(' ').split('|').map((s) => s.trim());
          const targetRupiah = parseAngka(target || '') ?? 0;
          const r = donasiSet(m.chat, { tujuan: tujuan || '', targetRupiah, tenggat: tenggat || undefined });
          return reply(`🎯 Target donasi *${r.tujuan}*: Rp ${Number(targetRupiah).toLocaleString('id-ID')}\nCatat masuk: .donasi masuk <nama> <nominal>`);
        }
        if (sub === 'masuk') {
          const r = donasiMasuk(m.chat, args[1] || '', parseAngka(args[2] || '') ?? 0);
          return reply(`🤲 ${r.teks}`);
        }
        if (sub === 'hapus') {
          donasiHapus(m.chat);
          return reply('🗑️ Tracker donasi dihapus.');
        }
        return reply(donasiStatus(m.chat).teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .donasi set <tujuan> | <target Rp> | [tenggat] | masuk <nama> <nominal> | status | hapus`);
      }
    }

    case 'panitia': {
      if (!isGroup) return reply(mess.group);
      if (!isPremiumGroup(m.chat)) return tolakGrupFree(alert, 'Checklist panitia');
      const sub = (args[0] || 'list').toLowerCase();
      try {
        if (sub === 'tugas') {
          const [tugas, penanggung, tenggat] = args.slice(1).join(' ').split('|').map((s) => s.trim());
          const r = panitiaTugas(m.chat, { tugas: tugas || '', penanggung: penanggung || '', tenggat: tenggat || undefined });
          return reply(`📋 Tugas *${r.tugas}* → ${r.penanggung}. ID: \`${r.id}\``);
        }
        if (sub === 'selesai') {
          const r = /** @type {Record<string, any>} */ (panitiaSelesai(m.chat, args[1] || ''));
          const tugasSelesai = /** @type {Record<string, any>} */ (r.selesai);
          return reply(`✅ *${tugasSelesai.tugas}* selesai (${tugasSelesai.penanggung}).`);
        }
        if (sub === 'hapus') {
          panitiaHapus(m.chat, args[1] || '');
          return reply('🗑️ Tugas panitia dihapus.');
        }
        if (sub === 'contoh') return reply(panitiaBank().teks);
        return reply(panitiaList(m.chat).teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .panitia tugas <nama> | <penanggung> | [tenggat] | list | selesai <id> | hapus <id> | contoh`);
      }
    }

    case 'mcpanduan': {
      try {
        return reply(mcPanduan((text || '').trim().toLowerCase() || undefined).teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .mcpanduan [pengajian|pernikahan|seminar|syukuran]`);
      }
    }

    case 'sponsor': {
      const [acara, tanggal, tempat, target] = (text || '').split('|').map((s) => s.trim());
      try {
        return reply(sponsorshipBuat({
          acara: acara || '',
          tanggal: tanggal || '',
          tempat: tempat || '',
          targetPengunjung: target ? parseAngka(target) ?? undefined : undefined,
        }).teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .sponsor <acara> | <tanggal> | <tempat> | [target pengunjung]`);
      }
    }

    case 'biayaacara': {
      if (!isGroup) return reply(mess.group);
      if (!isPremiumGroup(m.chat)) return tolakGrupFree(alert, 'Kalkulator acara');
      const sub = (args[0] || 'rencana').toLowerCase();
      try {
        if (sub === 'kalk') {
          const jumlah = parseAngka(args[1] || '') ?? 0;
          const komponen = (args.slice(2).join(' ') || '').split(';').map((s) => {
            const [nama, total] = s.split(':');
            return { nama: (nama || '').trim(), total: parseAngka(total || '') ?? 0 };
          }).filter((k) => k.nama);
          return reply(biayaAcaraKalk({ jumlahPeserta: jumlah, komponen }).teks);
        }
        return reply(biayaAcaraRencana(parseAngka(args[1] || '') ?? 50).teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .biayaacara kalk <jumlah peserta> <nama:Rp;nama:Rp> | rencana <jumlah peserta>`);
      }
    }

    case 'izinkeramaian': {
      if (!isGroup) return reply(mess.group);
      if (!isPremiumGroup(m.chat)) return tolakGrupFree(alert, 'Surat izin keramaian');
      const [namaAcara, tanggal, tempat, penyelenggara, ketua, jumlah] = (text || '').split('|').map((s) => s.trim());
      if (!namaAcara || !ketua) return reply('Format: .izinkeramaian <acara> | <tanggal> | <tempat> | <penyelenggara> | <ketua> | [jumlah peserta]');
      try {
        const r = await izinKeramaianPdf({
          namaAcara,
          tanggal: tanggal || '',
          tempat: tempat || '',
          penyelenggara: penyelenggara || '',
          ketua,
          jumlahPeserta: jumlah ? parseAngka(jumlah) ?? undefined : undefined,
        });
        await sock.sendMessage(
          m.chat,
          { document: r.buffer, fileName: r.nama, mimetype: 'application/pdf', caption: `📄 Surat izin keramaian — ${namaAcara}` },
          { quoted: m },
        );
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
      return true;
    }

    case 'qrcheckin': {
      if (!isGroup) return reply(mess.group);
      if (!isPremiumGroup(m.chat)) return tolakGrupFree(alert, 'QR check-in acara');
      const sub = (args[0] || '').toLowerCase();
      try {
        if (sub === 'buat') {
          const out = await qrCheckinBuat(m.chat, args[1] || '');
          await sock.sendMessage(m.chat, { image: out, caption: `🎫 QR check-in untuk ${args[1] || 'peserta'}. Pindai lalu .qrcheckin catat <nama>` }, { quoted: m });
          return true;
        }
        if (sub === 'valid') {
          const r = qrCheckinValid(args[1] || '', m.chat);
          return reply(r.valid ? `✅ QR valid — peserta *${r.nama}*${r.data ? ` (${r.data})` : ''}` : `❌ ${r.alasan}`);
        }
        if (sub === 'catat') {
          const r = checkinCatat(m.chat, args[1] || '');
          return reply(r.teks);
        }
        return reply('Format: .qrcheckin buat <nama> | valid <payload> | catat <nama>');
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'papan': {
      if (!isGroup) return reply(mess.group);
      if (!isPremiumGroup(m.chat)) return tolakGrupFree(alert, 'Papan informasi event');
      const sub = (args[0] || 'tampil').toLowerCase();
      try {
        if (sub === 'set') {
          const [acara, tanggal, tempat, ...catatan] = args.slice(1).join(' ').split('|').map((s) => s.trim());
          const r = papanSet(m.chat, { acara: acara || '', tanggal: tanggal || '', tempat: tempat || '', catatan: catatan.join('|') || undefined });
          return reply(`📌 Papan event *${r.acara}* terpasang. Lihat: .papan`);
        }
        if (sub === 'hapus') {
          papanHapus(m.chat);
          return reply('🗑️ Papan event dihapus.');
        }
        return reply(papanTampil(m.chat).teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .papan set <acara> | <tanggal> | <tempat> | [catatan] | tampil | hapus`);
      }
    }

    // ================= KELOLA KOMUNITAS =================
    case 'prestasi': {
      if (!isGroup) return reply(mess.group);
      if (!isPremiumGroup(m.chat)) return tolakGrupFree(alert, 'Prestasi anggota');
      const sub = (args[0] || 'list').toLowerCase();
      try {
        if (sub === 'tambah') {
          const [nama, prestasi, tahun, level] = args.slice(1).join(' ').split('|').map((s) => s.trim());
          const r = prestasiTambah(m.chat, { nama: nama || '', prestasi: prestasi || '', tahun: tahun ? parseAngka(tahun) ?? undefined : undefined, level: (level || 'kabupaten').toLowerCase() });
          return reply(`🏆 ${r.teks}`);
        }
        if (sub === 'rekap') return reply(prestasiRekap(m.chat).teks);
        if (sub === 'hapus') {
          const r = prestasiHapus(m.chat, args[1] || '');
          return reply(`🗑️ ${r.teks}`);
        }
        return reply(prestasiList(m.chat, sub === 'list' ? undefined : undefined).teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .prestasi tambah <nama> | <prestasi> | [tahun] | [level] | list | rekap | hapus <id>`);
      }
    }

    case 'apresiasi': {
      if (!isGroup) return reply(mess.group);
      if (!isPremiumGroup(m.chat)) return tolakGrupFree(alert, 'Apresiasi bulanan');
      const sub = (args[0] || 'status').toLowerCase();
      try {
        if (sub === 'buka') {
          const r = apresiasiSet(m.chat, { bulan: args[1] || '', ketua: args[2] || undefined });
          return reply(`👏 ${r.teks}\nNominasi: .apresiasi nominasi <nama> <alasan>`);
        }
        if (sub === 'nominasi') {
          const nama = args[1] || '';
          const alasan = args.slice(2).join(' ');
          const r = apresiasiNominasi(m.chat, nama, alasan);
          return reply(`🙋 ${r.teks}`);
        }
        if (sub === 'tutup') {
          const r = apresiasiTutup(m.chat);
          return reply(r.teks);
        }
        return reply(apresiasiStatus(m.chat).teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .apresiasi buka <YYYY-MM> [ketua] | nominasi <nama> <alasan> | tutup | status`);
      }
    }

    case 'kontak': {
      if (!isGroup) return reply(mess.group);
      if (!isPremiumGroup(m.chat)) return tolakGrupFree(alert, 'Kontak penting');
      const sub = (args[0] || 'cari').toLowerCase();
      try {
        if (sub === 'tambah') {
          const [nama, kategori, nomor, ...catatan] = args.slice(1).join(' ').split('|').map((s) => s.trim());
          const r = kontakTambah(m.chat, { nama: nama || '', kategori: (kategori || 'lainnya').toLowerCase(), nomor: nomor || '', catatan: catatan.join('|') || undefined });
          return reply(`☎️ ${r.teks}`);
        }
        if (sub === 'hapus') {
          const r = kontakHapus(m.chat, args[1] || '');
          return reply(`🗑️ ${r.teks}`);
        }
        if (sub === 'darurat') return reply(kontakDarurat(m.chat).teks);
        return reply(kontakCari(m.chat, sub === 'cari' ? args[1] || '' : '').teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .kontak tambah <nama> | <kategori> | <nomor> | [catatan] | cari [kata] | darurat | hapus <id>`);
      }
    }

    case 'pengurus': {
      try {
        return reply(strukturPengurusPanduan((text || '').trim().toLowerCase() || undefined).teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .pengurus [karang_taruna|rt|masjid|sekolah|umkm]`);
      }
    }

    case 'adart': {
      const [nama, bidang, tanggal] = (text || '').split('|').map((s) => s.trim());
      try {
        return reply(adartBuat({ namaKomunitas: nama || '', bidang: bidang || undefined, tanggalBerdiri: tanggal || undefined }).teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .adart <nama komunitas> | [bidang] | [tanggal berdiri YYYY-MM-DD]`);
      }
    }

    case 'bentukkomunitas': {
      try {
        return reply(bentukKomunitasChecklist((text || '').trim().toLowerCase() || undefined).teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .bentukkomunitas [ide|bentuk|jalan]`);
      }
    }

    case 'grupsehat': {
      try {
        return reply(grupSehatPanduan((text || '').trim().toLowerCase() || undefined).teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .grupsehat [aturan|moderasi|konflik|spam]`);
      }
    }

    case 'sanksi': {
      if (!isGroup) return reply(mess.group);
      if (!isPremiumGroup(m.chat)) return tolakGrupFree(alert, 'Sanksi anggota');
      const sub = (args[0] || 'status').toLowerCase();
      try {
        if (sub === 'catat') {
          const [nama, tingkat, ...pelanggaran] = args.slice(1).join(' ').split('|').map((s) => s.trim());
          const r = sanksiCatat(m.chat, { nama: nama || '', pelanggaran: pelanggaran.join('|') || '', tingkat: (tingkat || 'teguran').toLowerCase() });
          return reply(`⚠️ ${r.teks}`);
        }
        if (sub === 'hapus') {
          const r = sanksiHapus(m.chat, args[1] || '');
          return reply(`🗑️ ${r.teks}`);
        }
        return reply(sanksiStatus(m.chat, args[1] || '').teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .sanksi catat <nama> | <teguran|peringatan|skorsing> | <pelanggaran> | status <nama> | hapus <id>`);
      }
    }

    case 'atribut': {
      if (!isGroup) return reply(mess.group);
      if (!isPremiumGroup(m.chat)) return tolakGrupFree(alert, 'Inventaris atribut');
      const sub = (args[0] || 'list').toLowerCase();
      try {
        if (sub === 'tambah') {
          const [nama, jumlah, kondisi, penyimpanan] = args.slice(1).join(' ').split('|').map((s) => s.trim());
          const r = atributTambah(m.chat, { nama: nama || '', jumlah: parseAngka(jumlah || '') ?? 1, kondisi: (kondisi || 'baik').toLowerCase(), penyimpanan: penyimpanan || undefined });
          return reply(`🎽 ${r.teks}`);
        }
        if (sub === 'update') {
          const [id, jumlah, kondisi] = args.slice(1).join(' ').split('|').map((s) => s.trim());
          const r = atributUpdate(m.chat, id || '', { jumlah: jumlah ? parseAngka(jumlah) ?? undefined : undefined, kondisi: kondisi || undefined });
          return reply(`🔄 ${r.teks}`);
        }
        if (sub === 'hapus') {
          const r = atributHapus(m.chat, args[1] || '');
          return reply(`🗑️ ${r.teks}`);
        }
        return reply(atributList(m.chat, sub === 'list' ? undefined : undefined).teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .atribut tambah <nama> | <jumlah> | [baik|perlu_reparasi|rusak] | [penyimpanan] | update <id> | <jumlah> | <kondisi> | list | hapus <id>`);
      }
    }

    case 'kodeetik': {
      const [nama, nilai] = (text || '').split('|').map((s) => s.trim());
      try {
        return reply(kodeEtikBuat({ namaKomunitas: nama || '', nilai: (nilai || '').split(';').map((s) => s.trim()).filter(Boolean) }).teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .kodeetik <nama komunitas> | nilai1;nilai2`);
      }
    }

    // ================= IBADAH KELUARGA (GRUP) =================
    case 'ramadankeluarga': {
      if (!isGroup) return reply(mess.group);
      if (!isPremiumGroup(m.chat)) return tolakGrupFree(alert, 'Papan Ramadan keluarga');
      const sub = (args[0] || 'status').toLowerCase();
      try {
        if (sub === 'set') {
          const r = ramadanSet(m.chat, parseAngka(args[1] || '') ?? 30);
          return reply(`${r.teks}\nCekin: .ramadankeluarga cekin <sahur|tarawih|tilawah|sedekah|kajian>`);
        }
        if (sub === 'cekin') {
          const r = /** @type {Record<string, any>} */ (ramadanCekin(m.chat, (args[1] || '').toLowerCase(), args[2] || undefined));
          return reply(r.teks);
        }
        if (sub === 'hapus') {
          ramadanHapus(m.chat);
          return reply('🗑️ Papan Ramadan dihapus. Set lagi: .ramadankeluarga set <jumlah hari>');
        }
        return reply(ramadanStatus(m.chat).teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .ramadankeluarga set [hari] | cekin <item> | status | hapus`);
      }
    }

    case 'talikasih': {
      if (!isGroup) return reply(mess.group);
      if (!isPremiumGroup(m.chat)) return tolakGrupFree(alert, 'Tali kasih acara');
      const sub = (args[0] || 'rekap').toLowerCase();
      try {
        if (sub === 'catat') {
          const [nama, rupiah, jenis] = args.slice(1).join(' ').split('|').map((s) => s.trim());
          const r = /** @type {Record<string, any>} */ (talikasihCatat(m.chat, { nama: nama || '', rupiah: parseAngka(rupiah || '') ?? 0, jenis: (jenis || 'sumbangan').toLowerCase() }));
          return reply(`🤲 ${r.nama} — Rp ${Number(r.rupiah).toLocaleString('id-ID')} (${String(r.jenis).replace('_', ' ')}).`);
        }
        if (sub === 'hapus') {
          talikasihHapus(m.chat, args[1] || '');
          return reply('🗑️ Entri tali kasih dihapus.');
        }
        return reply(talikasihRekap(m.chat).teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .talikasih catat <nama> | <Rp> | [sumbangan|tali_kasih|amplop] | rekap | hapus <id>`);
      }
    }

    // ================= KUESIONER (GRUP) =================
    case 'kuesioner': {
      if (!isGroup) return reply(mess.group);
      if (!isPremiumGroup(m.chat)) return tolakGrupFree(alert, 'Kuesioner grup');
      const sub = (args[0] || 'rekap').toLowerCase();
      try {
        if (sub === 'buat') {
          const [judul, pertanyaanRaw] = args.slice(1).join(' ').split('|').map((s) => s.trim());
          const r = /** @type {Record<string, any>} */ (kuesionerBuat(m.chat, { judul: judul || '', pertanyaan: (pertanyaanRaw || '').split(';').map((s) => s.trim()).filter(Boolean) }));
          return reply(`📋 *Kuesioner ${r.judul}*\n◉ ${r.pertanyaan.length} pertanyaan, skala 1-5\nJawab: .kuesioner jawab <nama> | <skala1 skala2 ...>`);
        }
        if (sub === 'jawab') {
          const [nama, jawabanRaw] = args.slice(1).join(' ').split('|').map((s) => s.trim());
          const r = /** @type {Record<string, any>} */ (kuesionerJawab(m.chat, nama || '', (jawabanRaw || '').split(/[\s,]+/).map((s) => parseAngka(s) ?? 0)));
          return reply(r.teks || `✅ ${r.nama ?? nama} — jawaban tercatat (${Array.isArray(r.jawaban) ? r.jawaban.length : 0} pertanyaan).`);
        }
        if (sub === 'tutup') {
          const r = kuesionerTutup(m.chat);
          return reply(r.teks);
        }
        if (sub === 'hapus') {
          kuesionerHapus(m.chat);
          return reply('🗑️ Kuesioner dihapus. Buat lagi: .kuesioner buat <judul> | <p1;p2>');
        }
        return reply(kuesionerRekap(m.chat).teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .kuesioner buat <judul> | <p1;p2;p3> | jawab <nama> | <skala...> | rekap | tutup | hapus`);
      }
    }

    // ================= CARD & FAQ GRUP =================
    case 'welcomecard': {
      if (!/image/.test(mime)) return reply('Reply foto dengan caption .welcomecard <nama> | <grup>');
      if (!isPremiumGroup(m.chat)) return tolakGrupFree(alert, 'Welcome card');
      const [nama, grup] = (text || '').split('|').map((s) => s.trim());
      if (!nama) return reply('Format: .welcomecard <nama> | [nama grup]');
      try {
        const media = await downloadMedia(sock, quoted);
        const r = await welcomeCardBuat(media, { nama, grup: grup || groupName || 'Grup' });
        await sock.sendMessage(m.chat, { image: r.buffer, caption: r.teks }, { quoted: m });
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
      return true;
    }

    case 'rulescard': {
      if (!isPremiumGroup(m.chat)) return tolakGrupFree(alert, 'Rules card');
      const aturan = (text || '').split(';').map((s) => s.trim()).filter(Boolean);
      if (!aturan.length) return reply('Format: .rulescard <aturan1> ; <aturan2> ; ...');
      try {
        const r = await rulesCardBuat({ aturan });
        await sock.sendMessage(m.chat, { image: r.buffer, caption: r.teks }, { quoted: m });
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
      return true;
    }

    case 'papanfaq': {
      if (!isGroup) return reply(mess.group);
      if (!isPremiumGroup(m.chat)) return tolakGrupFree(alert, 'Papan FAQ');
      const sub = (args[0] || 'list').toLowerCase();
      try {
        if (sub === 'set') {
          const [pertanyaan, jawaban] = args.slice(1).join(' ').split('|').map((s) => s.trim());
          const r = faqSet(m.chat, { pertanyaan: pertanyaan || '', jawaban: jawaban || '' });
          return reply(`📌 FAQ #${r.id} tersimpan. Lihat: .papanfaq`);
        }
        if (sub === 'hapus') {
          faqHapus(m.chat, parseAngka(args[1] || '') ?? 0);
          return reply('🗑️ FAQ dihapus.');
        }
        if (sub === 'bersih') {
          faqHapusSemua(m.chat);
          return reply('🗑️ Semua FAQ dihapus.');
        }
        if (sub === 'cari') return reply(faqCari(m.chat, args.slice(1).join(' ')).teks);
        return reply(faqList(m.chat).teks);
      } catch (err) {
        return reply(`❌ ${err.message}\nFormat: .papanfaq set <pertanyaan> | <jawaban> | list | cari <kata> | hapus <no> | bersih`);
      }
    }

    // ================= PEMBUKUAN PENJUALAN =================
    case 'jual': {
      if (!isGroup) return reply(mess.group);
      if (!isPremiumGroup(m.chat)) return tolakGrupFree(alert, 'Pembukuan penjualan');

      const sub = (args[0] || '').toLowerCase();
      try {
        if (sub === 'tambah') {
          if (!boleh('config')) return alert.send(mess.admin, '🛡️ ADMIN GROUP ONLY', 'owner');
          const item = (args[1] || '').trim();
          const qty = Number((args[2] || '').replace(/\D/g, ''));
          const harga = Number((args[3] || '').replace(/\D/g, ''));
          const modal = args[4] ? Number(args[4].replace(/\D/g, '')) : 0;
          const rec = pembukuanTambah(m.chat, { item, qty, harga, modal });
          return reply(
            `🧾 *Terjual: ${rec.item}*\n` +
              `◉ Qty   : ${rec.qty}\n` +
              `◉ Harga : Rp ${rec.harga.toLocaleString('id-ID')}\n` +
              `◉ Laba  : Rp ${(rec.harga * rec.qty - rec.modal * rec.qty).toLocaleString('id-ID')}\nID: \`${rec.id}\``,
          );
        }
        const rentang = sub === 'hari' || sub === 'minggu' || sub === 'semua' ? sub : 'hari';
        return reply(formatPembukuan(pembukuanRekap(m.chat, { rentang })));
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    // ================= STOK / INVENTARIS =================
    case 'stok': {
      if (!isGroup) return reply(mess.group);
      if (!isPremiumGroup(m.chat)) return tolakGrupFree(alert, 'Manajemen stok');

      const sub = (args[0] || '').toLowerCase();
      try {
        if (sub === 'tambah') {
          if (!boleh('config')) return alert.send(mess.admin, '🛡️ ADMIN GROUP ONLY', 'owner');
          const toks = args.slice(1);
          let min = /** @type {number | null} */ (null);
          if (toks.length >= 2 && /^\d+$/.test(toks.at(-1) || '')) {
            min = Number(toks.pop());
          }
          const jumlah = Number((toks.at(-1) || '').replace(/\D/g, ''));
          const nama = toks.slice(0, -1).join(' ').trim();
          const rec = stokAdd(m.chat, nama, jumlah, { min: min ?? undefined });
          return reply(
            `📦 *Stok: ${rec.nama}*\n◉ Jumlah: ${rec.jumlah}\n◉ Min   : ${rec.min}\nID: \`${rec.id}\``,
          );
        }
        if (sub === 'masuk' || sub === 'keluar') {
          if (!boleh('config')) return alert.send(mess.admin, '🛡️ ADMIN GROUP ONLY', 'owner');
          const toks = args.slice(1);
          const qty = Number((toks.at(-1) || '').replace(/\D/g, ''));
          const ref = toks.slice(0, -1).join(' ').trim();
          if (sub === 'masuk') {
            const rec = stokMasuk(m.chat, ref, qty);
            return reply(`📥 *${rec.nama}* +${qty} → stok ${rec.jumlah}`);
          }
          const rec = stokKeluar(m.chat, ref, qty);
          return reply(`📤 *${rec.nama}* -${qty} → stok ${rec.jumlah}${rec.kurang ? '\n⚠️ Stok di bawah minimum!' : ''}`);
        }
        const items = stokList(m.chat);
        if (!items.length) {
          return reply('Stok masih kosong.\nTambah: .stok tambah <nama> <jumlah> [min]');
        }
        return reply(formatStok(items));
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    // ================= ORDERAN & STATUS =================
    case 'orderan': {
      if (!isGroup) return reply(mess.group);
      if (!isPremiumGroup(m.chat)) return tolakGrupFree(alert, 'Manajemen orderan');

      const sub = (args[0] || '').toLowerCase();
      try {
        if (sub === 'baru') {
          const pelanggan = (args[1] || '').trim();
          const total = Number(((args[2] || '') + '').replace(/\D/g, ''));
          const ringkasan = args.slice(3).join(' ').trim();
          const rec = orderanBuat(m.chat, { pelanggan, total, ringkasan });
          return reply(
            `🆕 *Order ${rec.id}*\n` +
              `◉ Pelanggan: ${rec.pelanggan}\n` +
              `◉ Isi      : ${rec.ringkasan}\n` +
              `◉ Total    : Rp ${rec.total.toLocaleString('id-ID')}\n` +
              `◉ Status   : ${rec.status}\nUpdate: .orderan status ${rec.id} <proses|jadi|kirim|selesai|batal>`,
          );
        }
        if (sub === 'status') {
          if (!boleh('config')) return alert.send(mess.admin, '🛡️ ADMIN GROUP ONLY', 'owner');
          const rec = orderanStatus(m.chat, args[1] || '', (args[2] || '').toLowerCase());
          return reply(`✅ *${rec.id}* → *${rec.status}*\n${rec.pelanggan} · Rp ${rec.total.toLocaleString('id-ID')}`);
        }
        if (sub === 'rekap') {
          return reply(formatOrderanRekap(orderanRekap(m.chat)));
        }
        const filterStatus = ['baru', 'proses', 'jadi', 'kirim', 'selesai', 'batal'].includes(sub) ? sub : null;
        const list = orderanList(m.chat, filterStatus);
        if (!list.length) {
          return reply('Belum ada orderan.\nBuat: .orderan baru <pelanggan> <total> <ringkasan>');
        }
        return reply(formatOrderan(list));
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    // ================= KUPON / VOUCHER =================
    case 'kupon': {
      if (!isGroup) return reply(mess.group);
      if (!isPremiumGroup(m.chat)) return tolakGrupFree(alert, 'Kupon & voucher');

      const sub = (args[0] || '').toLowerCase();
      try {
        if (sub === 'buat') {
          if (!boleh('config')) return alert.send(mess.admin, '🛡️ ADMIN GROUP ONLY', 'owner');
          const tipe = (args[1] || '').toLowerCase() === 'nominal' ? 'nominal' : 'persen';
          const potongan = Number((args[2] || '').replace(/\D/g, ''));
          const maksPakai = args[3] ? Number(args[3].replace(/\D/g, '')) : null;
          const masaHari = args[4] ? Number(args[4].replace(/\D/g, '')) : null;
          const rec = kuponBuat(m.chat, {
            tipe,
            potongan,
            maksPakai: maksPakai ?? undefined,
            masaHari: masaHari ?? undefined,
          });
          return reply(
            `🎟️ *Kupon ${rec.kode}*\n` +
              `◉ Potongan: ${rec.tipe === 'persen' ? `${rec.potongan}%` : `Rp ${rec.potongan.toLocaleString('id-ID')}`}\n` +
              `◉ Kuota   : ${rec.maksPakai ?? 'tanpa batas'}\n` +
              `◉ Berlaku : ${rec.masaHari ? `${rec.masaHari} hari` : 'selamanya'}\n\nPakai: .kupon pakai ${rec.kode}`,
          );
        }
        if (sub === 'pakai') {
          const rec = kuponPakai(m.chat, args[1] || '');
          return reply(
            `🎟️ *${rec.kode} valid!*\nPotongan: ${rec.tipe === 'persen' ? `${rec.potongan}%` : `Rp ${rec.potongan.toLocaleString('id-ID')}`}\nSisa kuota: ${rec.maksPakai ? Math.max(0, rec.maksPakai - rec.pakai) : 'tanpa batas'}`,
          );
        }
        if (sub === 'hapus') {
          if (!boleh('config')) return alert.send(mess.admin, '🛡️ ADMIN GROUP ONLY', 'owner');
          return reply(
            kuponHapus(m.chat, args[1] || '')
              ? `🗑️ Kupon ${args[1]} dihapus.`
              : 'Kupon tidak ditemukan.',
          );
        }
        const list = kuponList(m.chat);
        if (!list.length) {
          return reply('Belum ada kupon.\nBuat: .kupon buat <persen|nominal> <nilai> [kuota] [masa hari]');
        }
        return reply(formatKupon(list));
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    // ================= IURAN RUTIN GRUP =================
    case 'iuran': {
      if (!isGroup) return reply(mess.group);
      if (!isPremiumGroup(m.chat)) return tolakGrupFree(alert, 'Iuran rutin grup');

      const sub = (args[0] || '').toLowerCase();
      const bulan = args[2] || args[1] || null;
      const bulanKini = new Date(Date.now() + 7 * 3600 * 1000).toISOString().slice(0, 7);
      try {
        if (sub === 'anggota') {
          if (!boleh('config')) return alert.send(mess.admin, '🛡️ ADMIN GROUP ONLY', 'owner');
          const nomor = (args[1] || '').replace(/[^0-9]/g, '');
          const nominal = Number((args[2] || '').replace(/\D/g, ''));
          const rec = iuranAnggota(m.chat, nomor, nominal);
          return reply(
            `👥 *Anggota iuran: ${rec.nomor}*\n◉ Iuran/bulan: Rp ${rec.nominal.toLocaleString('id-ID')}\n${rec.baru ? '◉ Status: ditambahkan' : '◉ Status: nominal diperbarui'}`,
          );
        }
        if (sub === 'bayar') {
          if (!boleh('config')) return alert.send(mess.admin, '🛡️ ADMIN GROUP ONLY', 'owner');
          const nomor = (args[1] || '').replace(/[^0-9]/g, '');
          const periode = args[2] || bulanKini;
          iuranBayar(m.chat, nomor, periode);
          return reply(`✅ Iuran *${nomor}* untuk ${periode} dicatat lunas.`);
        }
        if (sub === 'tagihan') {
          const belum = iuranTagihan(m.chat, bulan || bulanKini);
          if (!belum.length) {
            return reply(`🎉 Semua anggota sudah bayar${bulan ? ` untuk ${bulan}` : ''}.`);
          }
          return reply(
            `📋 *Tagihan iuran ${bulan || 'bulan ini'}* (${belum.length} orang)\n` +
              `◉ ${belum.map((b) => `${b.nomor} (Rp ${b.nominal.toLocaleString('id-ID')})`).join('\n◉ ')}\n\nCatat: .iuran bayar <nomor>`,
          );
        }
        return reply(formatIuran(iuranRekap(m.chat, bulan)));
      } catch (err) {
        return reply(`❌ ${err.message}`);
      }
    }

    case 'faq': {
      if (!isGroup) return reply(mess.group);
      if (!boleh('config')) return alert.send(mess.admin, '🛡️ ADMIN GROUP ONLY', 'owner');
      if (!isPremiumGroup(m.chat)) return tolakGrupFree(alert, 'FAQ auto-reply');

      const sub = (args[0] || '').toLowerCase();
      const sisa = args.slice(1).join(' ').trim();
      const helpFaq =
        'Format:\n' +
        '◉ .faq on | off — nyalakan/matikan auto-reply\n' +
        '◉ .faq add <kata> | <jawaban> — contoh: .faq add jam buka | Buka 08.00–20.00\n' +
        '◉ .faq del <kata>\n' +
        '◉ .faq list | clear\n' +
        'Pencocokan utuh per kata, tidak peka huruf besar.';

      if (!sub || sub === 'status' || sub === 'bantuan' || sub === 'help') {
        const faq = getFaq(m.chat);
        return reply(
          `FAQ auto-reply: *${faq.enabled ? 'ON' : 'OFF'}* — ${faq.items.length}/${FAQ_MAX_ITEMS} entri.\n\n` +
            helpFaq,
        );
      }

      if (sub === 'on' || sub === 'off') {
        setFaq(m.chat, { enabled: sub === 'on' });
        return reply(sub === 'on' ? '✅ FAQ auto-reply ON.' : '❌ FAQ auto-reply OFF.');
      }

      if (sub === 'list') {
        const faq = getFaq(m.chat);
        if (!faq.items.length) {
          return reply('Daftar FAQ masih kosong.\nTambah: .faq add <kata> | <jawaban>');
        }
        const tampil = faq.items.slice(0, 20);
        const sisaTeks = faq.items.length > tampil.length
          ? `\n… dan ${faq.items.length - tampil.length} entri lain`
          : '';
        return reply(
          `📝 FAQ (${faq.items.length}/${FAQ_MAX_ITEMS}):\n` +
            tampil.map((it, i) => `${i + 1}. ${it.key} → ${it.answer}`).join('\n') +
            sisaTeks,
        );
      }

      if (sub === 'clear') {
        setFaq(m.chat, { items: [] });
        return reply('🗑️ Daftar FAQ dikosongkan.');
      }

      if (sub === 'add') {
        const pisah = sisa.indexOf('|');
        if (pisah < 0) {
          return reply('Format: .faq add <kata> | <jawaban>\nContoh: .faq add jam buka | Buka 08.00–20.00');
        }
        const kata = sisa.slice(0, pisah).trim().toLowerCase();
        const jawaban = sisa.slice(pisah + 1).trim();
        if (!kata || !jawaban) {
          return reply('Kata dan jawaban tidak boleh kosong.\nContoh: .faq add jam buka | Buka 08.00–20.00');
        }
        if (kata.length > FAQ_MAX_KEY) {
          return reply(`Kata kunci maksimal ${FAQ_MAX_KEY} karakter.`);
        }
        if (jawaban.length > FAQ_MAX_ANSWER) {
          return reply(`Jawaban maksimal ${FAQ_MAX_ANSWER} karakter.`);
        }
        const faq = getFaq(m.chat);
        if (faq.items.some((it) => it.key === kata)) {
          return reply(`Kata "${kata}" sudah ada. Hapus dulu: .faq del ${kata}`);
        }
        if (faq.items.length >= FAQ_MAX_ITEMS) {
          return reply(`Batas maksimum ${FAQ_MAX_ITEMS} entri.\nHapus dulu: .faq del <kata>`);
        }
        const hasil = setFaq(m.chat, {
          items: [...faq.items, { key: kata, answer: jawaban }],
        });
        return reply(
          `✅ FAQ ditambahkan (${hasil.items.length}/${FAQ_MAX_ITEMS}).\nStatus: *${hasil.enabled ? 'ON' : 'OFF'}*.`,
        );
      }

      if (sub === 'del' || sub === 'hapus' || sub === 'remove') {
        const kata = sisa.toLowerCase();
        if (!kata) {
          return reply('Format: .faq del <kata>\nContoh: .faq del jam buka');
        }
        const faq = getFaq(m.chat);
        if (!faq.items.some((it) => it.key === kata)) {
          return reply(`Kata "${kata}" tidak ada di daftar.\nLihat: .faq list`);
        }
        const hasil = setFaq(m.chat, {
          items: faq.items.filter((it) => it.key !== kata),
        });
        return reply(`🗑️ FAQ "${kata}" dihapus. Sisa ${hasil.items.length} entri.`);
      }

      return reply(`Perintah tidak dikenal.\n${helpFaq}`);
    }

    case 'afk': {
      if (!isGroup) return reply(mess.group);
      if (!boleh('config')) return alert.send(mess.admin, '🛡️ ADMIN GROUP ONLY', 'owner');
      if (!isPremiumGroup(m.chat)) return tolakGrupFree(alert, 'AFK');

      const sub = (args[0] || '').toLowerCase();

      if (!sub || sub === 'status' || sub === 'bantuan' || sub === 'help') {
        const afkStatus = getAfkStatus(m.chat);
        if (afkStatus.isAfk) {
          return reply(`🛌 Bot AFK — ${afkStatus.reason || 'Tidak ada alasan'}\nKetik .afk alasan <teks> untuk set alasan, .afk off untuk matikan.`);
        }
        return reply('✅ Bot tidak AFK. Akan merespon mention/tag jika ada.');
      }

      if (sub === 'on') {
        // Prompt for reason
        return reply('Ketik alasan AFK Anda (contoh: .afk sedang sibuk), atau .afk off untuk batal.');
      }

      if (sub === 'off') {
        clearAfkStatus(m.chat);
        return reply('✅ AFK dinonaktifkan.');
      }

      if (sub.startsWith('alasan ')) {
        const reason = sub.substring('alasan '.length).trim();
        if (!reason) return reply('Alasan tidak boleh kosong.');
        setAfkStatus(m.chat, { isAfk: true, reason });
        return reply(`🛌 Bot sekarang AFK: "${reason}". Akan merespon mention/tag.`);
      }

      return reply('Format:\n◉ .afk status — lihat status\n◉ .afk on — minta alasan\n◉ .afk off — matikan\n◉ .afk alasan <teks> — set alasan AFK');
    }

    // ================= PUNISHMENT ENGINE =================
    case 'setpunishment': {
      if (!isGroup) return reply(mess.group);
      if (!boleh('config')) return alert.send(mess.admin, '🛡️ ADMIN GROUP ONLY', 'owner');
      if (!isPremiumGroup(m.chat)) return tolakGrupFree(alert, 'Punishment engine');

      const now = guardianStatus(m.chat).policy.punishment;
      if (!text.trim() || /^status$/i.test(text.trim())) {
        return reply(
          `Ambang hukuman sekarang: *warn:${now.warn} mute:${now.mute} kick:${now.kick}*\n` +
            `Default: warn:${DEFAULT_PUNISHMENT.warn} mute:${DEFAULT_PUNISHMENT.mute} kick:${DEFAULT_PUNISHMENT.kick}\n` +
            'Format: .setpunishment warn:1 mute:3 kick:5',
        );
      }
      if (/^(reset|default)$/i.test(text.trim())) {
        setPunishment(m.chat, { ...DEFAULT_PUNISHMENT });
        return reply('✅ Ambang hukuman kembali ke default (warn:1 mute:3 kick:5).');
      }
      const parsed = parsePunishment(text);
      if (!parsed) {
        return reply(
          'Format salah. Harus urut warn ≤ mute ≤ kick.\n' +
            'mute:N = mute saat warning ke-N · kick:N = kick saat warning ke-N\n' +
            'Contoh: .setpunishment warn:1 mute:3 kick:5',
        );
      }
      setPunishment(m.chat, parsed);
      return reply(`✅ Ambang hukuman: warn:${parsed.warn} mute:${parsed.mute} kick:${parsed.kick}`);
    }

    // ================= GROUP ADMINISTRATION (Phase 4) =================
    case 'setname': {
      if (!isGroup) return reply(mess.group);
      if (!boleh('config')) return alert.send(mess.admin, '🛡️ ADMIN GROUP ONLY', 'owner');
      if (!isBotAdmins) return alert.send(mess.botadmin, '🛡️ BOT BUKAN ADMIN', 'owner');
      if (!isPremiumGroup(m.chat)) return tolakGrupFree(alert, 'Ubah nama grup');
      if (getGroup(m.chat).locked && !isOwner) return reply('🔒 Konfigurasi grup terkunci (.grouplock off).');
      if (!text.trim()) return reply('Nama barunya mana? Contoh: .setname Klub Jual Beli');
      await sock.groupUpdateSubject(m.chat, text.trim().slice(0, 100));
      recordIncident({ type: 'config', chat: m.chat, actor: ctx.senderPn || m.sender, target: 'setname', detail: text.trim().slice(0, 100) });
      return reply(`✅ Nama grup diubah ke *${text.trim().slice(0, 100)}*`);
    }

    case 'setdesc': {
      if (!isGroup) return reply(mess.group);
      if (!boleh('config')) return alert.send(mess.admin, '🛡️ ADMIN GROUP ONLY', 'owner');
      if (!isBotAdmins) return alert.send(mess.botadmin, '🛡️ BOT BUKAN ADMIN', 'owner');
      if (!isPremiumGroup(m.chat)) return tolakGrupFree(alert, 'Ubah deskripsi grup');
      if (getGroup(m.chat).locked && !isOwner) return reply('🔒 Konfigurasi grup terkunci (.grouplock off).');
      if (!text.trim()) return reply('Deskripsi barunya mana? Contoh: .setdesc Grup jual beli resmi');
      await sock.groupUpdateDescription(m.chat, text.trim().slice(0, 500));
      recordIncident({ type: 'config', chat: m.chat, actor: ctx.senderPn || m.sender, target: 'setdesc', detail: 'deskripsi diubah' });
      return reply('✅ Deskripsi grup diubah.');
    }

    case 'setppgc': {
      if (!isGroup) return reply(mess.group);
      if (!boleh('config')) return alert.send(mess.admin, '🛡️ ADMIN GROUP ONLY', 'owner');
      if (!isBotAdmins) return alert.send(mess.botadmin, '🛡️ BOT BUKAN ADMIN', 'owner');
      if (!isPremiumGroup(m.chat)) return tolakGrupFree(alert, 'Ubah foto grup');
      if (getGroup(m.chat).locked && !isOwner) return reply('🔒 Konfigurasi grup terkunci (.grouplock off).');
      if (!/image/.test(mime) || /webp/.test(mime)) {
        return reply('Kirim/kutip gambar (bukan sticker) dengan caption .setppgc');
      }
      let media;
      try {
        media = await sock.downloadAndSaveMediaMessage(quoted);
        await sock.updateProfilePicture(m.chat, { url: media });
        recordIncident({ type: 'config', chat: m.chat, actor: ctx.senderPn || m.sender, target: 'setppgc', detail: 'foto grup diubah' });
        reply('✅ Foto grup diubah.');
      } catch (err) {
        reply(`❌ Gagal ganti foto grup: ${err.message}`);
      } finally {
        if (media) fs.promises.unlink(media).catch(() => {});
      }
      return true;
    }

    case 'add': {
      if (!isGroup) return reply(mess.group);
      if (!boleh('add')) return alert.send(mess.admin, '🛡️ ADMIN GROUP ONLY', 'owner');
      if (!isBotAdmins) return alert.send(mess.botadmin, '🛡️ BOT BUKAN ADMIN', 'owner');
      if (!(await gateKelola(ctx))) return true;
      const target = resolveTarget();
      if (!target) return reply('Siapa yang mau ditambahkan? Tulis nomornya (628xxx) atau tag.');
      try {
        await sock.groupParticipantsUpdate(m.chat, [target], 'add');
        recordIncident({ type: 'add', chat: m.chat, actor: ctx.senderPn || m.sender, target, detail: 'add manual oleh admin' });
        return reply(`✅ @${target.split('@')[0]} ditambahkan ke grup.`);
      } catch (err) {
        return reply(`❌ Gagal menambahkan: ${err.message}`);
      }
    }

    case 'setrules': {
      if (!isGroup) return reply(mess.group);
      if (!boleh('config')) return alert.send(mess.admin, '🛡️ ADMIN GROUP ONLY', 'owner');
      if (!isPremiumGroup(m.chat)) return tolakGrupFree(alert, 'Atur peraturan grup');
      if (getGroup(m.chat).locked && !isOwner) return reply('🔒 Konfigurasi grup terkunci (.grouplock off).');
      if (!text.trim()) return reply('Teks peraturannya mana? Contoh: .setrules 1. Dilarang spam\n2. Dilarang link');
      if (/^(hapus|reset)$/i.test(text.trim())) {
        setRules(m.chat, null);
        return reply('✅ Peraturan grup dihapus.');
      }
      setRules(m.chat, text);
      recordIncident({ type: 'config', chat: m.chat, actor: ctx.senderPn || m.sender, target: 'setrules', detail: 'peraturan diubah' });
      return reply('✅ Peraturan grup tersimpan. Lihat: .rules');
    }

    case 'rules': {
      if (!isGroup) return reply(mess.group);
      const rules = getGroup(m.chat).rules;
      if (!rules) return reply('Belum ada peraturan grup. Admin bisa atur: .setrules <teks>');
      return reply(`📜 *Peraturan ${groupName || 'Grup'}*\n\n${rules}`);
    }

    case 'grouplock': {
      if (!isGroup) return reply(mess.group);
      if (!boleh('config')) return alert.send(mess.admin, '🛡️ ADMIN GROUP ONLY', 'owner');
      if (!isPremiumGroup(m.chat)) return tolakGrupFree(alert, 'Kunci konfigurasi');
      const arg = (args[0] || '').toLowerCase();
      if (!['on', 'off'].includes(arg)) {
        return reply(
          `Status kunci: *${getGroup(m.chat).locked ? 'ON' : 'OFF'}*\n` +
            'Format: .grouplock on | .grouplock off\n' +
            'on = kunci config grup (hanya owner bot yang bisa ubah) · off = buka lagi',
        );
      }
      setLocked(m.chat, arg === 'on');
      recordIncident({ type: 'config', chat: m.chat, actor: ctx.senderPn || m.sender, target: 'grouplock', detail: arg });
      return reply(
        arg === 'on'
          ? '🔒 Konfigurasi grup dikunci — hanya owner bot yang bisa ubah.'
          : '🔓 Konfigurasi grup dibuka.',
      );
    }

    case 'groupbackup': {
      if (!isGroup) return reply(mess.group);
      if (!boleh('config')) return alert.send(mess.admin, '🛡️ ADMIN GROUP ONLY', 'owner');
      if (!isPremiumGroup(m.chat)) return tolakGrupFree(alert, 'Backup konfigurasi');
      const backup = exportGroupBackup(m.chat);
      recordIncident({ type: 'config', chat: m.chat, actor: ctx.senderPn || m.sender, target: 'groupbackup', detail: 'backup konfigurasi' });
      return reply(
        `🗄️ *Backup Konfigurasi Grup*\nSalin JSON di bawah untuk restore:\n\n` +
          '```json\n' + JSON.stringify(backup) + '\n```',
      );
    }

    case 'grouprestore': {
      if (!isGroup) return reply(mess.group);
      if (!boleh('config')) return alert.send(mess.admin, '🛡️ ADMIN GROUP ONLY', 'owner');
      if (!isPremiumGroup(m.chat)) return tolakGrupFree(alert, 'Restore konfigurasi');
      if (getGroup(m.chat).locked && !isOwner) return reply('🔒 Konfigurasi grup terkunci (.grouplock off).');
      const raw = text.trim() || (m.quoted?.text || '').trim();
      let parsed;
      try {
        parsed = JSON.parse(raw);
      } catch {
        return reply('JSON tidak valid. Kirim hasil .groupbackup setelah .grouprestore.');
      }
      const result = importGroupBackup(m.chat, parsed);
      if (!result) return reply('Format backup tidak dikenali.');
      recordIncident({ type: 'config', chat: m.chat, actor: ctx.senderPn || m.sender, target: 'grouprestore', detail: 'restore konfigurasi' });
      return reply('✅ Konfigurasi grup direstore dari backup.');
    }

    // ================= MEDIA / CONTENT CONTROL (Phase 3) =================
    case 'mediacontrol': {
      if (!isGroup) return reply(mess.group);
      if (!boleh('config')) return alert.send(mess.admin, '🛡️ ADMIN GROUP ONLY', 'owner');
      if (!isPremiumGroup(m.chat)) return tolakGrupFree(alert, 'Media control');

      const mc = getGroup(m.chat).mediaControl || {};
      const key = (args[0] || '').toLowerCase();
      const mode = (args[1] || '').toLowerCase();
      if (!key) {
        const lines = MEDIA_CONTROL_KEYS.map((k) => `◉ ${k}: ${mc[k] || 'all'}`);
        return reply(
          `Kontrol konten grup:\n${lines.join('\n')}\n\n` +
            'Format: .mediacontrol <jenis> <all|admin|off>\n' +
            'Contoh: .mediacontrol image admin · .mediacontrol sticker all · .mediacontrol document off',
        );
      }
      if (!MEDIA_CONTROL_KEYS.includes(key)) {
        return reply(`Jenis tidak dikenal. Pilihan: ${MEDIA_CONTROL_KEYS.join(', ')}`);
      }
      if (!mode) return reply(`Mode ${key} sekarang: *${mc[key] || 'all'}*\nPilihan: all | admin | off`);
      if (!MEDIA_CONTROL_MODES.includes(mode)) {
        return reply('Mode harus all (semua bebas), admin (hanya admin), atau off (dilarang).');
      }
      setMediaControl(m.chat, key, mode);
      return reply(`✅ Kontrol ${key}: *${mode}*`);
    }

    // ================= POLICY MANAGEMENT (M9) =================
    case 'policy': {
      if (!isGroup) return reply(mess.group);
      const sub = (args[0] || '').toLowerCase();
      const actor = ctx.senderPn || m.sender;
      const butuhAdmin = () =>
        !boleh('config') ? alert.send(mess.admin, '🛡️ ADMIN GROUP ONLY', 'owner') : null;
      const butuhPremium = () =>
        !isPremiumGroup(m.chat) ? tolakGrupFree(alert, 'Policy management') : null;

      if (!sub || sub === 'help') {
        if (!boleh('info')) return alert.send(mess.admin, '🛡️ ADMIN GROUP ONLY', 'owner');
        return reply(
          '📦 *Policy Management*\n' +
            '◉ .policy templates — daftar template\n' +
            '◉ .policy show <template|current> — lihat policy\n' +
            '◉ .policy preview <template|json> — simulasi perubahan\n' +
            '◉ .policy apply <template> [grup...|all] — terapkan (all/multi khusus owner)\n' +
            '◉ .policy export — ekspor policy efektif (JSON)\n' +
            '◉ .policy import <json> — impor policy tervalidasi\n' +
            '◉ .policy history — riwayat versi\n' +
            '◉ .policy rollback <v> — kembalikan versi\n' +
            '◉ .policy org <orgId> <template> — policy organisasi (owner)\n' +
            '◉ .policy ws <wsId> <template> — policy workspace (owner)',
        );
      }

      if (sub === 'templates') {
        if (!boleh('info')) return alert.send(mess.admin, '🛡️ ADMIN GROUP ONLY', 'owner');
        const list = listTemplates();
        const lines = list.map((t) => `• *${t.id}* — ${t.name}\n  ${t.description}`);
        return reply(`📦 *Policy Templates (${list.length})*\n${lines.join('\n')}`);
      }

      if (sub === 'show') {
        if (!boleh('info')) return alert.send(mess.admin, '🛡️ ADMIN GROUP ONLY', 'owner');
        const key = (args[1] || 'current').toLowerCase();
        if (key === 'current') {
          const p = policyOf(m.chat);
          return reply(
            `📦 *Policy Efektif Grup*\n` +
              `◉ antilink=${p.antilink ? 'on' : 'off'} strict=${p.antilinkStrict ? 'on' : 'off'} antispam=${p.antispam ? 'on' : 'off'} antiflood=${p.antiflood ? 'on' : 'off'}\n` +
              `◉ punishment=${p.punishment ? `${p.punishment.warn}/${p.punishment.mute}/${p.punishment.kick}` : 'default'}\n` +
              `◉ mediaControl=${JSON.stringify(p.mediaControl)}\n` +
              `◉ quiet=${p.quietStart ?? '-'}–${p.quietEnd ?? '-'} · botMode=${p.botMode} · locked=${p.locked ? 'on' : 'off'}\n` +
              `◉ verifikasi=${p.entrySecurity.verification ? 'on' : 'off'} joinApproval=${p.entrySecurity.joinApproval ? 'on' : 'off'} antiraid=${p.entrySecurity.antiRaid.enabled ? `${p.entrySecurity.antiRaid.threshold}/${p.entrySecurity.antiRaid.action}` : 'off'}`,
          );
        }
        const tpl = getTemplate(key);
        if (!tpl) return reply('Template tidak ditemukan. Lihat: .policy templates');
        return reply(
          `📦 *${tpl.name}* (${tpl.id})\n${tpl.description}\n\n` +
            `◉ antilink=${tpl.policy.antilink ? 'on' : 'off'} strict=${tpl.policy.antilinkStrict ? 'on' : 'off'} antispam=${tpl.policy.antispam ? 'on' : 'off'} antiflood=${tpl.policy.antiflood ? 'on' : 'off'}\n` +
            `◉ punishment=${tpl.policy.punishment ? `${tpl.policy.punishment.warn}/${tpl.policy.punishment.mute}/${tpl.policy.punishment.kick}` : 'default'}\n` +
            `◉ mediaControl=${JSON.stringify(tpl.policy.mediaControl)}\n` +
            `◉ botMode=${tpl.policy.botMode} · locked=${tpl.policy.locked ? 'on' : 'off'} · verifikasi=${tpl.policy.entrySecurity.verification ? 'on' : 'off'}`,
        );
      }

      if (sub === 'preview') {
        const denied = butuhAdmin();
        if (denied) return denied;
        const raw = args.slice(1).join(' ');
        if (!raw) {
          return reply(
            'Format: .policy preview <template|json>\n' +
              'Simulasi perubahan tanpa disimpan — contoh: .policy preview community-standard\n' +
              'Lihat template: .policy templates',
          );
        }
        const res = previewPolicy(m.chat, raw);
        if (!res) {
          return reply(
            'Template/JSON tidak valid.\n' +
              'Cek nama template: .policy templates · JSON: hasil .policy export',
          );
        }
        if (!res.changes.length) return reply('✅ Tidak ada perubahan — policy sudah sama.');
        const lines = res.changes.map((c) => {
          const fmt = (v) => (typeof v === 'object' && v !== null ? JSON.stringify(v) : String(v));
          return `• ${c.key}: ${fmt(c.from)} → ${fmt(c.to)}`;
        });
        return reply(`🔎 *Preview Perubahan (${res.changes.length})*\n${lines.join('\n')}`);
      }

      if (sub === 'export') {
        if (!boleh('info')) return alert.send(mess.admin, '🛡️ ADMIN GROUP ONLY', 'owner');
        return reply(`📦 *Policy Export*\n\`\`\`json\n${JSON.stringify(exportPolicy(m.chat))}\n\`\`\``);
      }

      if (sub === 'apply') {
        const denied = butuhAdmin() || butuhPremium();
        if (denied) return denied;
        const tplId = (args[1] || '').toLowerCase();
        const tpl = getTemplate(tplId);
        if (!tpl) return reply('Template tidak ditemukan. Lihat: .policy templates');
        const rest = args.slice(2).map((a) => a.trim()).filter(Boolean);
        let targets = [];
        if (rest.length) {
          if (!isOwner) return alert.ownerAccesAlert(mess.owner);
          if (rest.length === 1 && rest[0].toLowerCase() === 'all') {
            targets = [
              ...new Set([
                ...listPremiumGroups().map((g) => g.id),
                ...listOrganizationGroupIds(),
                m.chat,
              ]),
            ];
          } else {
            targets = rest;
          }
        } else {
          targets = [m.chat];
        }
        const invalid = targets.filter((t) => !t.endsWith('@g.us'));
        if (invalid.length) return reply('Target grup harus JID @g.us yang valid.');
        const results = applyPolicyMany(targets, tplId, { by: actor, source: `template:${tplId}` });
        const applied = results.filter((r) => r.ok);
        return reply(
          `✅ Policy *${tplId}* diterapkan ke ${applied.length} grup.` +
            (applied.length === 1 ? ` (versi v${applied[0].version})` : ''),
        );
      }

      if (sub === 'org' || sub === 'ws') {
        if (!isOwner) return alert.ownerAccesAlert(mess.owner);
        const id = args[1] || '';
        const rawTpl = (args[2] || '').toLowerCase();
        if (!id || !getTemplate(rawTpl)) {
          return reply(
            `Format: .policy ${sub} ${sub === 'org' ? '<orgId>' : '<wsId>'} <template>\n` +
              `Contoh: .policy ${sub} ${sub === 'org' ? 'org-xxxx' : 'ws-xxxx'} community-standard\n` +
              'Template: .policy templates · ID: .org daftar',
          );
        }
        const res = sub === 'org'
          ? applyOrgPolicy(id, rawTpl, { by: actor, source: `template:${rawTpl}` })
          : applyWorkspacePolicy(id, rawTpl, { by: actor, source: `template:${rawTpl}` });
        if (!res) return reply(`❌ ${sub === 'org' ? 'Organisasi' : 'Workspace'} tidak ditemukan.`);
        return reply(`✅ Policy *${rawTpl}* diterapkan di ${sub} ${id} (versi v${res.version.v}).`);
      }

      if (sub === 'import') {
        const denied = butuhAdmin() || butuhPremium();
        if (denied) return denied;
        const raw = args.slice(1).join(' ').trim();
        if (!raw) {
          return reply(
            'Format: .policy import {json}\n' +
              'Tempel JSON hasil .policy export — contoh: .policy import {"antilink":true,...}',
          );
        }
        const res = importPolicy(m.chat, raw, { by: actor });
        if (!res) {
          return reply(
            '❌ JSON policy tidak valid.\n' +
              'Ambil JSON utuh dari .policy export (grup sumber) — jangan dipotong/diubah.',
          );
        }
        return reply(`✅ Policy diimpor (versi v${res.version.v}). Cek: .policy show current`);
      }

      if (sub === 'history') {
        if (!boleh('info')) return alert.send(mess.admin, '🛡️ ADMIN GROUP ONLY', 'owner');
        let scope = m.chat;
        const argScope = args[1] || '';
        if (argScope.startsWith('org:') || argScope.startsWith('ws:')) {
          if (!isOwner) return alert.ownerAccesAlert(mess.owner);
          scope = argScope;
        }
        const list = listVersions(scope);
        if (!list.length) return reply('Belum ada riwayat policy untuk scope ini.');
        const lines = list.slice(-10).reverse().map((v) => {
          const w = new Date(v.at).toLocaleString('id-ID', { dateStyle: 'short', timeStyle: 'short' });
          return `• v${v.v} · ${v.source} · ${v.by.split('@')[0]} · ${w}`;
        });
        return reply(`🕘 *Policy History* (${scope})\n${lines.join('\n')}\n\nRollback: .policy rollback <v>`);
      }

      if (sub === 'rollback') {
        const denied = butuhAdmin() || butuhPremium();
        if (denied) return denied;
        let scope = m.chat;
        let verArg = args[1];
        if ((args[1] || '').startsWith('org:') || (args[1] || '').startsWith('ws:')) {
          if (!isOwner) return alert.ownerAccesAlert(mess.owner);
          scope = args[1];
          verArg = args[2];
        }
        const v = Number(verArg);
        if (!Number.isInteger(v) || v < 1) {
          return reply(
            'Format: .policy rollback <versi>\n' +
              'Nomor versi dari .policy history — contoh: .policy rollback 3',
          );
        }
        const res = rollbackPolicy(scope, v, { by: actor });
        if (!res) return reply('Versi atau scope tidak ditemukan. Lihat: .policy history');
        return reply(`✅ Rollback ke v${v} selesai (tercatat v${res.version.v}).`);
      }

      return reply('Subcommand tidak dikenal. Ketik .policy untuk bantuan.');
    }

    // ================= ENTRY SECURITY (M8) =================
    case 'joinapproval': {
      if (!isGroup) return reply(mess.group);
      if (!boleh('config')) return alert.send(mess.admin, '🛡️ ADMIN GROUP ONLY', 'owner');
      if (!isBotAdmins) return alert.send(mess.botadmin, '🛡️ BOT BUKAN ADMIN', 'owner');
      if (!isPremiumGroup(m.chat)) return tolakGrupFree(alert, 'Join approval');

      const arg = (args[0] || '').toLowerCase();
      if (arg === 'status' || !arg) {
        const aktif = groupMetadata?.joinApprovalMode ?? entryPolicy(m.chat).joinApproval;
        return reply(
          `🚪 Join approval: *${aktif ? 'ON' : 'OFF'}*\n` +
            'Format: .joinapproval on|off\n' +
            'Saat ON, siapa pun yang minta join harus disetujui admin lewat .joinrequests.',
        );
      }
      if (!['on', 'off'].includes(arg)) {
        return reply(
          'Format: .joinapproval on|off\n' +
            'on = permintaan join harus disetujui admin (.joinrequests) · off = bebas masuk',
        );
      }
      const res = await setJoinApprovalMode(sock, m.chat, arg === 'on', {
        by: ctx.senderPn || m.sender,
      });
      if (!res.ok) return reply(`❌ Gagal mengatur join approval: ${res.error}`);
      setEntrySecurity(m.chat, { joinApproval: arg === 'on' });
      recordIncident({
        type: 'config',
        chat: m.chat,
        actor: ctx.senderPn || m.sender,
        target: 'joinapproval',
        detail: arg,
      });
      return reply(`✅ Join approval ${arg.toUpperCase()}.`);
    }

    case 'joinrequests': {
      if (!isGroup) return reply(mess.group);
      if (!boleh('info')) return alert.send(mess.admin, '🛡️ ADMIN GROUP ONLY', 'owner');
      if (!isBotAdmins) return alert.send(mess.botadmin, '🛡️ BOT BUKAN ADMIN', 'owner');
      if (!isPremiumGroup(m.chat)) return tolakGrupFree(alert, 'Join request');
      const res = await fetchPendingRequests(sock, m.chat);
      if (!res.ok) return reply(`❌ Gagal mengambil join request: ${res.error}`);
      const list = res.requests.length ? res.requests : listPending(m.chat);
      if (!list.length) return reply('✅ Tidak ada permintaan join yang menunggu.');
      const lines = list.slice(0, 20).map(
        (r) => `• @${r.jid.split('@')[0]}${r.at ? ` · ${new Date(r.at).toLocaleString('id-ID', { dateStyle: 'short', timeStyle: 'short' })}` : ''}`,
      );
      return reply(
        `📥 *Join Request (${list.length})*\n${lines.join('\n')}\n\n` +
          'Setujui: .joinapprove <nomor|tag|all>\nTolak: .joinreject <nomor|tag|all>',
      );
    }

    case 'joinapprove':
    case 'joinreject': {
      if (!isGroup) return reply(mess.group);
      if (!boleh('config')) return alert.send(mess.admin, '🛡️ ADMIN GROUP ONLY', 'owner');
      if (!isBotAdmins) return alert.send(mess.botadmin, '🛡️ BOT BUKAN ADMIN', 'owner');
      if (!isPremiumGroup(m.chat)) return tolakGrupFree(alert, 'Join approval');
      const action = command === 'joinapprove' ? 'approve' : 'reject';
      let targets = [];
      if ((args[0] || '').toLowerCase() === 'all') {
        const res = await fetchPendingRequests(sock, m.chat);
        if (!res.ok) return reply(`❌ Gagal mengambil join request: ${res.error}`);
        targets = res.requests.map((r) => r.jid);
      } else {
        if (m.mentionedJid?.length) targets = [...m.mentionedJid];
        const raw = args.join(' ').replace(/@\S+/g, ' ');
        for (const num of raw.match(/\d{6,15}/g) || []) targets.push(`${num}@s.whatsapp.net`);
        if (!targets.length) {
          const target = resolveTarget();
          if (target) targets = [target];
        }
      }
      if (!targets.length) {
        return reply(`Format: .${command} <nomor|tag|all>\nLihat daftar: .joinrequests`);
      }
      const res = await decideJoinRequests(sock, m.chat, targets, action, {
        by: ctx.senderPn || m.sender,
      });
      if (!res.ok) return reply(`❌ Gagal ${action} join request: ${res.error}`);
      const ok = res.results.filter((r) => r.status === '200').length;
      const gagal = res.results.length - ok;
      return reply(
        `✅ ${action === 'approve' ? 'Disetujui' : 'Ditolak'}: ${ok}` +
          (gagal ? ` · gagal: ${gagal}` : ''),
      );
    }

    case 'verify':
    case 'unverify': {
      if (!isGroup) return reply(mess.group);
      if (!boleh('warn')) return alert.send(mess.admin, '🛡️ ADMIN GROUP ONLY', 'owner');
      if (!isPremiumGroup(m.chat)) return tolakGrupFree(alert, 'Verifikasi member');
      const target = resolveTarget();
      if (!target) return reply('Siapa yang mau diverifikasi? @tag, reply, atau tulis nomornya.');
      const rec = verifyMember(m.chat, target, {
        by: ctx.senderPn || m.sender,
        verified: command === 'verify',
      });
      if (!rec) return reply('Gagal memperbarui status member.');
      return reply(
        command === 'verify'
          ? `✅ @${target.split('@')[0]} terverifikasi.`
          : `✅ Verifikasi @${target.split('@')[0]} dicabut.`,
      );
    }

    case 'entrysecurity': {
      if (!isGroup) return reply(mess.group);
      const sub = (args[0] || '').toLowerCase();
      if (!sub || sub === 'status') {
        if (!boleh('info')) return alert.send(mess.admin, '🛡️ ADMIN GROUP ONLY', 'owner');
        const s = entryStatus(m.chat);
        const p = s.policy;
        const joins = s.recentJoins.length
          ? s.recentJoins
              .slice(0, 5)
              .map((j) => `• @${j.jid.split('@')[0]} · ${new Date(j.at).toLocaleString('id-ID', { dateStyle: 'short', timeStyle: 'short' })}${j.flags?.length ? ` · ${j.flags.join(',')}` : ''}`)
              .join('\n')
          : '—';
        return reply(
          `🚪 *Entry Security* — ${s.active ? 'AKTIF' : 'NONAKTIF (butuh Group Pro)'}\n` +
            `◉ Join approval: ${p.joinApproval ? 'ON' : 'OFF'} · pending: ${s.pending.length}\n` +
            `◉ Verifikasi: ${p.verification ? 'ON' : 'OFF'} · belum verified: ${s.unverified}\n` +
            `◉ Restrict member baru: ${p.newMemberRestrictMs ? `${Math.round(p.newMemberRestrictMs / 60000)} menit` : 'OFF'}\n` +
            `◉ Join cooldown: ${p.joinCooldownMs ? `${Math.round(p.joinCooldownMs / 60000)} menit (${p.cooldownAction})` : 'OFF'}\n` +
            `◉ Anti-raid: ${p.antiRaid.enabled ? `ON · ${p.antiRaid.threshold} join/${Math.round(p.antiRaid.windowMs / 1000)}s · ${p.antiRaid.action}` : 'OFF'}\n\n` +
            `Join terakhir:\n${joins}\n\n` +
            'Atur: .entrysecurity verification on|off · restrict <durasi|off> ·\n' +
            'cooldown <durasi|flag|kick> · antiraid on|off|alert|kick · threshold <n> · window <durasi>',
        );
      }
      if (!boleh('config')) return alert.send(mess.admin, '🛡️ ADMIN GROUP ONLY', 'owner');
      if (!isPremiumGroup(m.chat)) return tolakGrupFree(alert, 'Entry security');
      const p = entryPolicy(m.chat);
      const arg2 = (args[1] || '').toLowerCase();
      const setAndReply = (patch, text) => {
        setEntrySecurity(m.chat, patch);
        recordIncident({
          type: 'config',
          chat: m.chat,
          actor: ctx.senderPn || m.sender,
          target: 'entrysecurity',
          detail: text.slice(0, 100),
        });
        return reply(`✅ ${text}`);
      };
      if (sub === 'verification') {
        if (!['on', 'off'].includes(arg2)) {
          return reply(
            'Format: .entrysecurity verification on|off\n' +
              'on = member baru wajib diverifikasi admin (.verify) dalam masa grace (default 24 jam)',
          );
        }
        return setAndReply({ verification: arg2 === 'on' }, `Verifikasi member: ${arg2.toUpperCase()}`);
      }
      if (sub === 'restrict') {
        if (arg2 === 'off') return setAndReply({ newMemberRestrictMs: 0 }, 'Restrict member baru: OFF');
        const ms = parseDuration(arg2);
        if (ms == null) {
          return reply(
            'Format: .entrysecurity restrict <durasi|off> (contoh: 1h)\n' +
              'Member baru dibatasi selama durasi setelah join — off = tanpa batas',
          );
        }
        return setAndReply(
          { newMemberRestrictMs: Number(ms) },
          `Restrict member baru: ${Math.round(Number(ms) / 60000)} menit`,
        );
      }
      if (sub === 'cooldown') {
        if (arg2 === 'off') return setAndReply({ joinCooldownMs: 0 }, 'Join cooldown: OFF');
        if (arg2 === 'flag' || arg2 === 'kick') {
          return setAndReply({ cooldownAction: arg2 }, `Aksi join cooldown: ${arg2}`);
        }
        const ms = parseDuration(arg2);
        if (ms == null) {
          return reply(
            'Format: .entrysecurity cooldown <durasi|flag|kick|off>\n' +
              'durasi = jeda minimum antar join member · flag/kick = aksi pelanggar · off = matikan\n' +
              'Contoh: .entrysecurity cooldown 10m',
          );
        }
        return setAndReply(
          { joinCooldownMs: Number(ms) },
          `Join cooldown: ${Math.round(Number(ms) / 60000)} menit`,
        );
      }
      if (sub === 'antiraid') {
        if (arg2 === 'on') return setAndReply({ antiRaid: { enabled: true } }, 'Anti-raid: ON');
        if (arg2 === 'off') return setAndReply({ antiRaid: { enabled: false } }, 'Anti-raid: OFF');
        if (arg2 === 'alert' || arg2 === 'kick') {
          return setAndReply({ antiRaid: { action: arg2 } }, `Aksi anti-raid: ${arg2}`);
        }
        return reply(
          'Format: .entrysecurity antiraid on|off|alert|kick\n' +
            'alert = kabari owner saat lonjakan join · kick = keluarkan terduga raid',
        );
      }
      if (sub === 'threshold') {
        const n = Number(arg2);
        if (!Number.isInteger(n) || n < 2 || n > 100) {
          return reply(
            'Format: .entrysecurity threshold <2-100>\n' +
              'Jumlah join dalam window yang dianggap raid — contoh: .entrysecurity threshold 5',
          );
        }
        return setAndReply({ antiRaid: { threshold: n } }, `Threshold anti-raid: ${n} join`);
      }
      if (sub === 'window') {
        const ms = parseDuration(arg2);
        if (ms == null) {
          return reply(
            'Format: .entrysecurity window <durasi> (contoh: 1m)\n' +
              'Rentang waktu pengamatan lonjakan join anti-raid',
          );
        }
        return setAndReply(
          { antiRaid: { windowMs: Number(ms) } },
          `Window anti-raid: ${Math.round(Number(ms) / 1000)} detik`,
        );
      }
      return reply(
        'Subcommand tidak dikenal.\n' +
          'Atur: .entrysecurity verification on|off · restrict <durasi|off> · cooldown <durasi|flag|kick|off> ·\n' +
          'antiraid on|off|alert|kick · threshold <2-100> · window <durasi>\n' +
          'Status lengkap: .entrysecurity',
      );
    }

    // ================= ANALYTICS & MONITORING (Phase 7) =================
    case 'analytics':
    case 'insight': {
      if (!isGroup) return reply(mess.group);
      if (!boleh('info')) return alert.send(mess.admin, '🛡️ ADMIN GROUP ONLY', 'owner');
      if (!isPremiumGroup(m.chat) && !ctx.organization) {
        return tolakGrupFree(alert, 'Analytics lanjutan');
      }
      const parseDays = (token) => {
        const mDays = String(token || '7d').toLowerCase().match(/^(\d{1,3})d?$/);
        if (!mDays) return null;
        const n = Number(mDays[1]);
        return n >= 1 && n <= 90 ? n : null;
      };

      if ((args[0] || '').toLowerCase() === 'trend') {
        const days = parseDays(args[1] || '14d');
        if (!days) {
          return reply(
            'Format: .analytics trend [1-90 hari] (contoh: .analytics trend 14d)\n' +
              'Tren harian: pesan, command, join/keluar, insiden — 1–90 hari',
          );
        }
        const trends = analyticsTrend(m.chat, { days });
        if (!trends.series.length) {
          return reply('Belum ada data analitik tercatat untuk grup ini. Pencatatan dimulai sejak fitur aktif dipakai.');
        }
        const lines = trends.series.map(
          (d) =>
            `• ${d.date} · ${d.messages} pesan · ${d.commands} cmd · +${d.joins}/-${d.leaves} · ${d.incidents} insiden`,
        );
        return reply(
          `📈 *Tren ${days} Hari* (sejak ${trends.trackingSince})\n${lines.join('\n')}\n\n` +
            'Data agregat, tanpa isi pesan/identitas member.',
        );
      }

      const days = parseDays(args[0] || '7d');
      if (!days) {
        return reply(
          'Format: .analytics [7d|30d|90d] atau .analytics trend [14d]\n' +
            'Ringkasan aktivitas grup N hari terakhir (default 7d) — angka 1–90',
        );
      }
      const r = analyticsOverview(m.chat, { days, now: Date.now() });
      if (!r.trackingSince) {
        return reply(
          '📊 *Analytics Lanjutan*\nBelum ada data tercatat untuk grup ini.\n' +
            'Pencatatan mulai berjalan sejak bot aktif — tidak ada data historis yang direkayasa.',
        );
      }
      const delta = (v) => (v == null ? '—' : `${v > 0 ? '+' : ''}${v}%`);
      const insiden = Object.entries(r.moderationByType).length
        ? Object.entries(r.moderationByType)
            .sort((a, b) => b[1] - a[1])
            .slice(0, 5)
            .map(([t, n]) => `${t} ${n}`)
            .join(', ')
        : '—';
      const jam = r.peakHours.length
        ? r.peakHours.map((h) => `${String(h.hour).padStart(2, '0')}:00`).join(', ')
        : '—';
      const risiko = r.riskMembers.length
        ? r.riskMembers
            .map((x) => `@${x.jid.split('@')[0]} (${x.warnings} warn, risiko ${x.risk})`)
            .join('\n')
        : '—';
      const lines = [
        `📊 *Analytics Lanjutan — ${days} hari*`,
        `◉ Periode: ${r.from} s/d ${r.to} (sejak ${r.trackingSince})`,
        `◉ Pesan: ${r.messages} · command: ${r.commands} · hari aktif: ${r.activeDays}/${days}`,
        `◉ Member: +${r.joins} join / -${r.leaves} keluar · net ${r.netMembers >= 0 ? '+' : ''}${r.netMembers}`,
        `◉ Insiden moderasi: ${r.moderationIncidents}${r.ratePer100 != null ? ` (${r.ratePer100}/100 pesan)` : ''}${r.moderationIncidents ? ` — ${insiden}` : ''}`,
        `◉ Jam sibuk WIB: ${jam}`,
        r.deltas
          ? `◉ vs ${days} hari sebelumnya: pesan ${delta(r.deltas.messages)} · command ${delta(r.deltas.commands)} · join ${delta(r.deltas.joins)} · insiden ${delta(r.deltas.incidents)}`
          : `◉ Pembanding: belum tersedia (pencatatan mulai ${r.trackingSince})`,
        '',
        '*Risiko member tertinggi:*',
        risiko,
        '',
        `Data agregat ${r.retentionDays} hari, tanpa isi pesan/identitas member.`,
        'Tren harian: .analytics trend 14d',
      ];
      return reply(lines.join('\n'));
    }

    // ================= GROUP HEALTH (M13) =================
    case 'grouphealth': {
      if (!isGroup) return reply(mess.group);
      if (!boleh('info')) return alert.send(mess.admin, '🛡️ ADMIN GROUP ONLY', 'owner');
      if (!isPremiumGroup(m.chat) && !ctx.organization) {
        return tolakGrupFree(alert, 'Group health');
      }
      const h = healthScore(m.chat);
      if (h.score == null) {
        return reply(
          '🩺 *Group Health*\nBelum ada data tercatat untuk grup ini.\n' +
            'Pencatatan mulai berjalan sejak bot aktif — tidak ada data historis yang direkayasa.',
        );
      }
      const icon = h.score >= 75 ? '🟢' : h.score >= 50 ? '🟡' : '🔴';
      const f = h.factors;
      const lines = [
        `🩺 *Group Health — ${icon} ${h.score}/100 (${h.level})*`,
        `◉ Proteksi (bobot 30): ${f.proteksi.score} — ${f.proteksi.detail}`,
        `◉ Stabilitas member (25): ${f.stabilitas.score} — ${f.stabilitas.detail}`,
        `◉ Beban moderasi (25): ${f.moderasi.score} — ${f.moderasi.detail}`,
        `◉ Konsentrasi risiko (20): ${f.risiko.score} — ${f.risiko.detail}`,
      ];
      const saran = healthSuggestions(f);
      if (saran.length) {
        lines.push('', '*Saran:*');
        for (const s of saran) lines.push(`◉ ${s}`);
      }
      lines.push('', `Window ${h.windowDays} hari · sejak ${h.trackingSince} · data agregat tanpa identitas member.`);
      return reply(lines.join('\n'));
    }

    case 'groupstats':
    case 'securityreport':
    case 'weeklyreport':
    case 'activity': {
      if (!isGroup) return reply(mess.group);
      if (!boleh('info')) return alert.send(mess.admin, '🛡️ ADMIN GROUP ONLY', 'owner');
      const r = securityReport(m.chat);
      const p = r.policy;
      const peringkat = r.riskMembers.length
        ? r.riskMembers
            .map((m, i) => `${i + 1}. @${m.jid.split('@')[0]} · ${m.warnings} warning · risiko ${m.risk}`)
            .join('\n')
        : '—';
      const lines = [
        `🛡️ *SHIRO — Security Report (${r.windowDays} hari)*`,
        `◉ Status: ${r.active ? (r.protectionActive ? 'Protection ACTIVE' : 'Guardian aktif, proteksi belum dinyalakan') : 'NONAKTIF (butuh Group Pro)'}`,
        `◉ Insiden: ${r.incidents} · dihapus: ${r.deleted} · warning: ${r.warningsGiven} · kick: ${r.kicks}`,
        `◉ Warning aktif: ${r.activeWarnings} · mute: ${r.mutes} · ban internal: ${r.bans}`,
        `◉ Policy: antilink=${p.antilink ? (p.antilinkStrict ? 'strict' : 'wa') : 'off'} · antispam=${p.antispam ? 'on' : 'off'} · antiflood=${p.antiflood ? 'on' : 'off'}`,
        '',
        '*Risiko member tertinggi:*',
        peringkat,
        '',
        'Detail: .incident · .modlog · .topwarn · .memberstats',
      ];
      return reply(lines.join('\n'));
    }

    case 'topwarn': {
      if (!isGroup) return reply(mess.group);
      if (!boleh('info')) return alert.send(mess.admin, '🛡️ ADMIN GROUP ONLY', 'owner');
      const list = warningLeaderboard(m.chat);
      if (!list.length) return reply('✅ Belum ada member dengan warning aktif.');
      const lines = list.map(
        (w, i) => `${i + 1}. @${w.jid.split('@')[0]} — ${w.count} warning (${w.types.join(', ')})`,
      );
      return reply(`⚠️ *Top Warning Member*\n\n${lines.join('\n')}`);
    }

    case 'incident':
    case 'modlog': {
      if (!isGroup) return reply(mess.group);
      if (!boleh('info')) return alert.send(mess.admin, '🛡️ ADMIN GROUP ONLY', 'owner');
      const list = incidentsByChat(m.chat, { limit: 15 });
      if (!list.length) return reply('Belum ada insiden tercatat di grup ini.');
      const lines = list.map((inc) => {
        const w = new Date(inc.at).toLocaleString('id-ID', { dateStyle: 'short', timeStyle: 'short' });
        return `• [${inc.type}] ${inc.detail} — ${inc.target.split('@')[0]} · ${w}`;
      });
      return reply(`📋 *Riwayat Insiden & Moderasi*\n\n${lines.join('\n')}`);
    }

    // ================= AUDIT AKTIVITAS ADMIN (M14) =================
    case 'audit': {
      if (!isGroup) return reply(mess.group);
      if (!boleh('info')) return alert.send(mess.admin, '🛡️ ADMIN GROUP ONLY', 'owner');
      const days = Number(String(args[0] || '7').replace(/d?$/i, ''));
      if (!Number.isInteger(days) || days < 1 || days > 90) {
        return reply(
          'Format: .audit [1-90 hari] (contoh: .audit 30)\n' +
            'Agregasi aksi admin & aksi otomatis (guardian/bot) per periode',
        );
      }
      const a = adminAudit(m.chat, { days });
      if (!a.admins.length && !a.systemActions) {
        return reply(`Belum ada aktivitas tercatat di grup ini (${days} hari terakhir).`);
      }
      const lines = [`🔍 *Audit Aktivitas Admin — ${days} hari*`];
      if (a.systemActions) {
        lines.push(`◉ Aksi otomatis (guardian/bot): ${a.systemActions}`);
      }
      a.admins.forEach((row, i) => {
        const w = new Date(row.lastAt).toLocaleString('id-ID', { dateStyle: 'short', timeStyle: 'short' });
        const label = row.actor.includes('@') ? `@${row.actor.split('@')[0]}` : row.actor;
        lines.push(
          `${i + 1}. ${label} — ${row.total} aksi\n` +
            `   ${row.topTypes.map((t) => `${t.type} ${t.count}`).join(' · ') || '—'} · terakhir: ${w}`,
        );
      });
      lines.push('', 'Sumber: incident log — semua aksi tercatat otomatis.');
      return reply(lines.join('\n'));
    }

    // ================= AUTOMATION (Phase 6) =================
    case 'announce': {
      if (!isGroup) return reply(mess.group);
      if (!boleh('config')) return alert.send(mess.admin, '🛡️ GROUP ADMIN ONLY', 'owner');
      if (!isPremiumGroup(m.chat)) return tolakGrupFree(alert, 'Pengumuman terjadwal');

      const sub = (args[0] || '').toLowerCase();
      if (sub === 'list') {
        const list = listAnnouncements(m.chat);
        if (!list.length) return reply('Belum ada pengumuman terjadwal di grup ini.');
        const lines = list.map((a) => {
          const sisa = Math.max(0, Math.ceil((a.nextAt - Date.now()) / 60000));
          return `◉ ${a.id} · ${sisa} menit lagi${a.intervalMs ? ` (berulang)` : ''} · ${a.text.slice(0, 40)}`;
        });
        return reply(`📢 Pengumuman terjadwal:\n${lines.join('\n')}\n\nCancel: .announce cancel <id>`);
      }
      if (sub === 'cancel') {
        const ok = cancelAnnouncement(m.chat, args[1] || '');
        return reply(ok ? '✅ Pengumuman dibatalkan.' : 'ID tidak ditemukan.\nLihat daftar: .announce list');
      }

      let recurring = false;
      let rest = args;
      if (sub === 'every') {
        recurring = true;
        rest = args.slice(1);
      }
      const durationToken = rest[0];
      const durationMs = parseDuration(durationToken);
      if (durationMs == null) {
        return reply(
          'Format: .announce <durasi> <teks> | .announce every <durasi> <teks>\n' +
            'Contoh: .announce 1h Rapat mulai jam 20.00 WIB\n' +
            'Durasi: 10m, 2h, 1d (minimal 1 menit untuk berulang).',
        );
      }
      const isi = rest.slice(1).join(' ').trim();
      if (!isi) return reply('Teks pengumumannya mana?');
      const dur = Number(durationMs);
      const rec = scheduleAnnouncement({
        chat: m.chat,
        text: isi,
        durationMs: dur,
        intervalMs: recurring ? dur : null,
        by: ctx.senderPn || m.sender,
      });
      if (!rec) return reply('Gagal menjadwalkan pengumuman.');
      recordIncident({ type: 'automation', chat: m.chat, actor: ctx.senderPn || m.sender, target: rec.id, detail: 'announce dijadwalkan' });
      return reply(
        `✅ Pengumuman dijadwalkan (${rec.id}) ${recurring ? 'berulang' : 'sekali'} dalam ${durationToken}.\nIsi: ${isi}`,
      );
    }

    case 'lockdown': {
      if (!isGroup) return reply(mess.group);
      if (!boleh('config')) return alert.send(mess.admin, '🛡️ GROUP ADMIN ONLY', 'owner');
      if (!isBotAdmins) return alert.send(mess.botadmin, '🛡️ BOT BUKAN ADMIN', 'owner');
      if (!isPremiumGroup(m.chat)) return tolakGrupFree(alert, 'Lockdown');

      const arg = (args[0] || '').toLowerCase();
      if (arg === 'off') {
        const rec = endLockdown(m.chat);
        if (!rec) return reply('Grup ini tidak sedang dalam lockdown.');
        await sock.groupSettingUpdate(m.chat, 'not_announcement');
        recordIncident({ type: 'automation', chat: m.chat, actor: ctx.senderPn || m.sender, target: 'lockdown', detail: 'lockdown dimatikan manual' });
        return reply('🔓 Lockdown dimatikan — grup dibuka kembali.');
      }
      const current = getLockdown(m.chat);
      if (!arg) {
        return reply(
          current
            ? `🔒 Lockdown aktif sampai ${new Date(current.until).toLocaleString('id-ID')}.\nMatikan: .lockdown off`
            : 'Format: .lockdown [durasi] | .lockdown off\nContoh: .lockdown 2h — grup ditutup sementara, terbuka otomatis.',
        );
      }
      const durationMs = parseDuration(arg);
      if (durationMs == null) return reply('Durasi tidak valid. Contoh: .lockdown 30m | .lockdown 2h');
      const rec = startLockdown(m.chat, Number(durationMs), { by: ctx.senderPn || m.sender });
      if (!rec) return reply('Gagal memulai lockdown.');
      await sock.groupSettingUpdate(m.chat, 'announcement');
      recordIncident({ type: 'automation', chat: m.chat, actor: ctx.senderPn || m.sender, target: 'lockdown', detail: `lockdown ${arg}` });
      return reply(
        `🔒 Lockdown aktif sampai ${new Date(rec.until).toLocaleString('id-ID')}.\nGrup ditutup; terbuka otomatis setelahnya.`,
      );
    }

    // ================= POLLING =================
    case 'poll':
    case 'voting': {
      if (!isGroup) return reply(mess.group);
      if (!boleh('tag')) return alert.send(mess.admin, '🛡️ ADMIN GROUP ONLY', 'owner');

      const helpPoll =
        'Format: .poll <pertanyaan> | <pilihan 1> | <pilihan 2> | ...\n' +
        'Contoh: .poll Rapat Jumat? | Pagi | Sore\n' +
        `2–12 pilihan · pertanyaan maks ${POLL_QUESTION_MAX} karakter · ` +
        `tiap pilihan maks ${POLL_OPTION_MAX} karakter · vote satu pilihan.`;

      const parts = text.split('|').map((s) => s.trim()).filter(Boolean);
      const pertanyaan = parts[0] || '';
      const pilihan = parts.slice(1);
      if (!pilihan.length) return reply(helpPoll);
      if (pertanyaan.length > POLL_QUESTION_MAX) {
        return reply(`Pertanyaan maksimal ${POLL_QUESTION_MAX} karakter.`);
      }
      if (pilihan.length < 2) return reply('Minimal 2 pilihan.\n' + helpPoll);
      if (pilihan.length > POLL_OPTION_MAX_COUNT) {
        return reply(`Maksimal ${POLL_OPTION_MAX_COUNT} pilihan.`);
      }
      const kelewat = pilihan.find((p) => p.length > POLL_OPTION_MAX);
      if (kelewat) return reply(`Pilihan "${kelewat.slice(0, 20)}…" melebihi ${POLL_OPTION_MAX} karakter.`);
      const duplikat = pilihan.find((p, i) => pilihan.indexOf(p) !== i);
      if (duplikat) return reply(`Pilihan "${duplikat}" ada dua — hapus salah satu.`);

      try {
        await sock.sendMessage(m.chat, {
          poll: { name: pertanyaan, values: pilihan, selectableCount: 1 },
        });
      } catch {
        return reply('Gagal membuat polling — pesan ditolak WhatsApp. Coba persingkat pertanyaan/pilihan.');
      }
      return reply(`✅ Polling "${pertanyaan}" dibuat (${pilihan.length} pilihan).`);
    }

    // ================= PERMISSION SYSTEM (Phase 5) =================
    case 'permission': {
      if (!isGroup) return reply(mess.group);
      if (!isAdmins && !isOwner) return alert.send(mess.admin, '🛡️ ADMIN GROUP ONLY', 'owner');
      if (!isPremiumGroup(m.chat)) return tolakGrupFree(alert, 'Custom permission');

      const matrix = roleMatrix(m.chat);
      if (!args[0]) {
        const lines = PERMISSIONS.map((p) => `◉ ${p}: ${matrix[p] ? 'ON' : 'OFF'}`);
        return reply(
          `Permission role *moderator* grup ini:\n${lines.join('\n')}\n\n` +
            'Format: .permission moderator <perm> on|off\n' +
            'Atau override member: .permission member <target> <perm> on|off',
        );
      }
      const targetKind = args[0].toLowerCase();
      if (targetKind === 'moderator') {
        const perm = (args[1] || '').toLowerCase();
        const mode = (args[2] || '').toLowerCase();
        if (!PERMISSIONS.includes(perm) || !['on', 'off'].includes(mode)) {
          return reply(
            `Format: .permission moderator <perm> on|off\n` +
              `Perm: ${PERMISSIONS.join(', ')}\n` +
              'Contoh: .permission moderator warn on — izinkan/larang moderator memberi warning',
          );
        }
        setRolePermission(m.chat, perm, mode === 'on', { by: ctx.senderPn || m.sender });
        return reply(`✅ Permission moderator *${perm}*: ${mode.toUpperCase()}`);
      }
      if (targetKind === 'member') {
        const target = resolveTarget();
        if (!target) return reply('Tag membernya atau tulis nomornya.');
        const cleanPerm = PERMISSIONS.find((p) => args.includes(p));
        const cleanMode = args.includes('on') ? 'on' : args.includes('off') ? 'off' : '';
        if (!cleanPerm || !cleanMode) {
          return reply(
            `Format: .permission member <target> <perm> on|off\n` +
              `Perm: ${PERMISSIONS.join(', ')}\n` +
              'Contoh: .permission member @tag warn off — override permission moderator untuk satu member',
          );
        }
        setMemberPermission(m.chat, target, cleanPerm, cleanMode === 'on', {
          by: ctx.senderPn || m.sender,
        });
        return reply(`✅ Override @${target.split('@')[0]}: *${cleanPerm}* ${cleanMode.toUpperCase()}`);
      }
      return reply('Target harus moderator atau member.');
    }

    case 'setrole': {
      if (!isGroup) return reply(mess.group);
      if (!isAdmins && !isOwner) return alert.send(mess.admin, '🛡️ ADMIN GROUP ONLY', 'owner');
      if (!isPremiumGroup(m.chat)) return tolakGrupFree(alert, 'Role internal');
      const target = resolveTarget();
      if (!target) return reply('Siapa yang mau diatur role-nya? @tag atau tulis nomornya.');
      const role = (args[1] || args[args.length - 1] || '').toLowerCase();
      if (role !== 'moderator' && role !== 'member') {
        return reply('Format: .setrole <target> <moderator|member>\nRole internal SHIRO bukan admin WhatsApp.');
      }
      setMemberRole(m.chat, target, role, { by: ctx.senderPn || m.sender });
      return reply(
        role === 'moderator'
          ? `✅ @${target.split('@')[0]} jadi *moderator* SHIRO.\nHak akses mengikuti .permission moderator.`
          : `✅ Role internal @${target.split('@')[0]} direset ke member.`,
      );
    }

    case 'permissions': {
      if (!isGroup) return reply(mess.group);
      if (!isAdmins && !isOwner) return alert.send(mess.admin, '🛡️ ADMIN GROUP ONLY', 'owner');
      const { matrix, members } = describePermissions(m.chat);
      const mat = PERMISSIONS.map((p) => `${p}:${matrix[p] ? '✓' : '✗'}`).join(' · ');
      const list = members.length
        ? members.map((m) => `• @${m.jid.split('@')[0]} — ${m.role}`).join('\n')
        : 'Belum ada role internal.';
      return reply(
        `🛡️ *Permission Matrix*\nModerator: ${mat}\n\nRole member:\n${list}\n\n` +
          'Atur: .setrole <target> moderator · .permission moderator warn on',
      );
    }

    // ================= GUARDIAN STATUS =================
    case 'guardian': {
      if (!isGroup) return reply(mess.group);
      if (!boleh('info')) return alert.send(mess.admin, '🛡️ ADMIN GROUP ONLY', 'owner');
      const s = guardianStatus(m.chat);
      const p = s.policy;
      return reply(
        `🛡️ *SHIRO Guardian* — ${s.active ? 'AKTIF' : 'NONAKTIF (butuh Group Pro)'}\n\n` +
          `◉ Antilink : ${p.antilink ? (p.antilinkStrict ? 'STRICT (semua URL)' : 'ON (link WA)') : 'OFF'}\n` +
          `◉ Antispam : ${p.antispam ? 'ON' : 'OFF'}\n` +
          `◉ Antiflood: ${p.antiflood ? 'ON' : 'OFF'}\n` +
          `◉ Hukuman  : warn:${p.punishment.warn} mute:${p.punishment.mute} kick:${p.punishment.kick}\n` +
          `◉ Smart moderation: ${p.smartModeration?.enabled ? `ON (mute≥${p.smartModeration.muteAt}, kick≥${p.smartModeration.kickAt}${p.smartModeration.ai ? ', AI' : ''})` : 'OFF'}\n` +
          `◉ Member dibisukan: ${s.mutes}\n\n` +
          'Atur: .antilink strict · .antispam on · .antiflood on · .setpunishment warn:1 mute:3 kick:5',
      );
    }

    // ================= SMART MODERATION (M11) =================
    case 'smartmod': {
      if (!isGroup) return reply(mess.group);
      const sub = (args[0] || '').toLowerCase();
      const actor = ctx.senderPn || m.sender;
      const butuhAdmin = () =>
        !boleh('config') ? alert.send(mess.admin, '🛡️ ADMIN GROUP ONLY', 'owner') : null;
      const butuhPremium = () =>
        !isPremiumGroup(m.chat) ? tolakGrupFree(alert, 'Smart moderation') : null;
      const cfg = () => guardianPolicy(m.chat).smartModeration || { ...DEFAULT_SMART_MODERATION };

      if (!sub || sub === 'status' || sub === 'help') {
        if (!boleh('info')) return alert.send(mess.admin, '🛡️ ADMIN GROUP ONLY', 'owner');
        const s = cfg();
        return reply(
          `🧠 *Smart Moderation* — ${s.enabled ? 'AKTIF' : 'NONAKTIF'}\n` +
            `◉ Eskalasi risiko: ${s.autoEscalate ? 'ON' : 'OFF'}\n` +
            `◉ Sinyal AI (advisory): ${s.ai ? 'ON' : 'OFF'}\n` +
            `◉ Ambang mute: skor ${s.muteAt} · kick: skor ${s.kickAt}\n\n` +
            'Keputusan tetap di policy engine; AI hanya menambah skor risiko.\n' +
            'Atur: .smartmod on|off · .smartmod ai on|off · .smartmod escalate on|off\n' +
            'Ambang: .smartmod threshold <mute> <kick> · Uji: .smartmod test <teks>',
        );
      }

      if (sub === 'test') {
        const sample = args.slice(1).join(' ') || quoted?.text || '';
        if (!sample.trim()) {
          return reply(
            'Format: .smartmod test <teks>\n' +
              'Simulasi skor risiko sebuah pesan tanpa eksekusi — contoh: .smartmod test klik link di sini',
          );
        }
        const s = cfg();
        const risk = analyzeRisk({ text: sample });
        return reply(
          `🧪 *Uji Risiko* — skor ${risk.score}/100 (${risk.level})\n` +
            `◉ Sinyal: ${risk.signals.length ? risk.signals.join(', ') : '—'}\n` +
            `◉ Alasan: ${risk.reasons.length ? risk.reasons.join('; ') : '—'}\n` +
            `◉ Aksi policy: ${risk.score >= s.kickAt ? 'kick (bila melanggar)' : risk.score >= s.muteAt ? 'mute/flag' : 'warn/normal'}`,
        );
      }

      const denied = butuhAdmin() || butuhPremium();
      if (denied) return denied;

      const toggle = (v) => (v === 'on' ? true : v === 'off' ? false : null);
      if (sub === 'on' || sub === 'off') {
        setSmartModeration(m.chat, { enabled: sub === 'on' });
        recordIncident({
          type: 'config', chat: m.chat, actor, target: 'smartmod',
          detail: `smart moderation ${sub}`,
        });
        return reply(`🧠 Smart moderation ${sub === 'on' ? 'diaktifkan' : 'dinonaktifkan'}.`);
      }
      if (sub === 'ai' || sub === 'escalate') {
        const val = toggle(args[1]);
        if (val == null) {
          return reply(
            `Format: .smartmod ${sub} on|off\n` +
              (sub === 'ai'
                ? 'on = sinyal AI advisory menambah skor risiko (butuh NVIDIA_API_KEY di bot)'
                : 'on = skor risiko tinggi langsung dieskalasi policy engine (mute/kick)'),
          );
        }
        setSmartModeration(
          m.chat,
          sub === 'ai' ? { ai: val } : { autoEscalate: val },
        );
        recordIncident({
          type: 'config', chat: m.chat, actor, target: `smartmod_${sub}`,
          detail: `${sub} ${args[1]}`,
        });
        return reply(
          sub === 'ai'
            ? `🧠 Sinyal AI ${val ? 'diaktifkan (advisory, butuh NVIDIA_API_KEY bot)' : 'dinonaktifkan'}.`
            : `🧠 Eskalasi risiko ${val ? 'diaktifkan' : 'dinonaktifkan'}.`,
        );
      }
      if (sub === 'threshold') {
        const muteAt = Number(args[1]);
        const kickAt = Number(args[2]);
        if (!Number.isInteger(muteAt) || !Number.isInteger(kickAt) ||
          muteAt < 1 || kickAt > 100 || muteAt >= kickAt) {
          return reply(
            'Format: .smartmod threshold <mute 1-99> <kick mute+1..100>\n' +
              'Skor risiko 0–100: mute saat skor ≥ ambang mute, kick saat ≥ ambang kick\n' +
              'Contoh: .smartmod threshold 40 70',
          );
        }
        setSmartModeration(m.chat, { muteAt, kickAt });
        recordIncident({
          type: 'config', chat: m.chat, actor, target: 'smartmod_threshold',
          detail: `muteAt=${muteAt} kickAt=${kickAt}`,
        });
        return reply(`✅ Ambang smart moderation: mute ${muteAt} · kick ${kickAt}`);
      }
      return reply('Subcommand tidak dikenal. Ketik .smartmod untuk bantuan.');
    }

    // ================= MUTE / UNMUTE (Phase 2) =================
    case 'mute': {
      if (!isGroup) return reply(mess.group);
      if (!boleh('mute')) return alert.send(mess.admin, '🛡️ ADMIN GROUP ONLY', 'owner');
      if (!isPremiumGroup(m.chat)) return tolakGrupFree(alert, 'Mute member');
      const target = resolveTarget();
      if (!target) return reply('Siapa yang mau di-mute? @tag, reply pesannya, atau tulis nomornya.');
      if (target === botNumber) return reply('Aku nggak bisa mute diri sendiri 😅');
      const durasiToken = args.find((a) => /^\d+(m|h|d|j)$|^perm$/i.test(a));
      const durasiMs = durasiToken ? parseDuration(durasiToken) : 60 * 60_000;
      const reason = text.replace(durasiToken || '', '').replace(/@\S+/g, '').trim() || 'tanpa alasan';
      const rec = muteMember(m.chat, target, durasiMs ?? 60 * 60_000, {
        by: ctx.senderPn || m.sender,
        reason,
      });
      recordIncident({
        type: 'mute',
        chat: m.chat,
        actor: ctx.senderPn || m.sender,
        target,
        detail: `mute manual: ${reason}`,
      });
      return reply(
        `🔇 @${target.split('@')[0]} dibisukan (${sisaWaktu(rec.until)}).\nAlasan: ${reason}`,
      );
    }

    case 'unmute': {
      if (!isGroup) return reply(mess.group);
      if (!boleh('mute')) return alert.send(mess.admin, '🛡️ ADMIN GROUP ONLY', 'owner');
      const target = resolveTarget();
      if (!target) return reply('Siapa yang mau di-unmute? @tag, reply pesannya, atau tulis nomornya.');
      if (!getMute(m.chat, target)) return reply('Member itu tidak sedang dibisukan.');
      unmuteMember(m.chat, target);
      recordIncident({
        type: 'unmute',
        chat: m.chat,
        actor: ctx.senderPn || m.sender,
        target,
        detail: 'unmute manual oleh admin',
      });
      return reply(`✅ @${target.split('@')[0]} dibuka bisunya.`);
    }

    // ================= BAN INTERNAL GRUP (Phase 2) =================
    // Beda dari .ban owner (global): ini hanya melarang member memakai
    // command SHIRO di grup ini. Owner tetap memakai .ban global.
    case 'ban': {
      if (isOwner) return false; // owner.js yang menangani ban global
      if (!isGroup) return reply(mess.group);
      if (!isAdmins) return alert.send(mess.admin, '🛡️ ADMIN GROUP ONLY', 'owner');
      if (!isPremiumGroup(m.chat)) return tolakGrupFree(alert, 'Ban member');
      const target = resolveTarget();
      if (!target) return reply('Siapa yang mau di-ban? @tag, reply pesannya, atau tulis nomornya.');
      if (target === botNumber) return reply('Aku nggak bisa ban diri sendiri 😅');
      const reason = m.mentionedJid?.[0] || !m.quoted?.sender
        ? args.slice(1).join(' ') || 'tanpa alasan'
        : text || 'tanpa alasan';
      banMember(m.chat, target, { by: ctx.senderPn || m.sender, reason });
      return reply(
        `🚫 @${target.split('@')[0]} dibanned dari bot di grup ini.\nAlasan: ${reason}\nCabut: .unban`,
      );
    }

    case 'unban': {
      if (isOwner) return false; // owner.js yang menangani unban global
      if (!isGroup) return reply(mess.group);
      if (!isAdmins) return alert.send(mess.admin, '🛡️ ADMIN GROUP ONLY', 'owner');
      const target = resolveTarget();
      if (!target) return reply('Siapa yang mau di-unban? @tag, reply pesannya, atau tulis nomornya.');
      if (!getGroupBan(m.chat, target)) return reply('Member itu tidak dibanned di grup ini.');
      unbanMember(m.chat, target, { by: ctx.senderPn || m.sender });
      return reply(`✅ Ban internal @${target.split('@')[0]} dicabut.`);
    }

    // ================= SHARED BLACKLIST ANTAR GRUP =================
    case 'blacklist':
    case 'sblacklist': {
      if (!isGroup) return reply(mess.group);
      if (!isPremiumGroup(m.chat) && !ctx.organization) {
        return tolakGrupFree(alert, 'Blacklist bersama');
      }
      if (!boleh('config')) return alert.send(mess.admin, '🛡️ ADMIN GROUP ONLY', 'owner');
      const sub = (args[0] || '').toLowerCase();
      const helpBl =
        'Format:\n' +
        '◉ .blacklist — status grup ini\n' +
        '◉ .blacklist on|off — aktifkan/nonaktifkan di grup ini\n' +
        '◉ .blacklist add <@tag/reply/nomor> [alasan] — tambah ke daftar bersama\n' +
        '◉ .blacklist del <@tag/reply/nomor> — hapus dari daftar\n' +
        '◉ .blacklist cek <@tag/reply/nomor> — cek entri\n' +
        '◉ .blacklist list — daftar tersimpan';

      const targetFromContext = async () => {
        let raw = m.mentionedJid?.[0] || m.quoted?.sender || null;
        if (!raw && args[1]) raw = args[1].replace(/^@/, '');
        if (!raw) return null;
        let jid = String(raw);
        if (jid.endsWith('@lid')) {
          try {
            const pn = await sock.signalRepository?.lidMapping?.getPNForLID?.(jid);
            if (pn) jid = pn;
          } catch {
            // biarkan LID tersimpan apa adanya bila mapping belum tersedia
          }
        }
        return normalizeSharedTarget(jid);
      };

      if (!sub || sub === 'status') {
        const aktif = isSharedBlacklistEnabled(m.chat);
        return reply(
          '🚫 *Blacklist Bersama Antar Grup*\n' +
            `◉ Status grup ini: ${aktif ? 'AKTIF' : 'NONAKTIF'}\n` +
            `◉ Total entri: ${countSharedBans()} (maks ${MAX_SHARED_BANS})\n\n` +
            (aktif
              ? 'Member terdaftar tidak bisa memakai command bot di grup ini (admin & owner dikecualikan).'
              : 'Aktifkan dengan .blacklist on bila admin sudah paham risiko false positive.') +
            `\n\n${helpBl}`,
        );
      }

      if (sub === 'on' || sub === 'off') {
        const on = sub === 'on';
        setSharedBlacklist(m.chat, on);
        return reply(
          on
            ? '✅ Blacklist bersama AKTIF di grup ini.\nMember terdaftar tidak bisa memakai command bot (admin & owner dikecualikan).\n⚠️ Verifikasi dulu setiap entri — risiko false positive.\nKelola: .blacklist add|del|list'
            : '🔕 Blacklist bersama dinonaktifkan di grup ini. Daftar global tetap tersimpan.',
        );
      }

      if (sub === 'add' || sub === 'tambah') {
        const hasCtxTarget = Boolean(m.mentionedJid?.[0] || m.quoted?.sender);
        const reasonStart = hasCtxTarget && !/^@?\d{6,}$/.test(args[1] || '') ? 1 : 2;
        const reason = args.slice(reasonStart).join(' ').trim() || 'tanpa alasan';
        const target = await targetFromContext();
        if (!target) {
          return reply(
            'Siapa yang mau ditambahkan? Tag, reply pesannya, atau tulis nomornya.\n' +
              'Contoh: .blacklist add 08123456789 spam link',
          );
        }
        if (botNumber && target === normalizeSharedTarget(botNumber)) {
          return reply('Bot tidak bisa ditambahkan ke blacklist bersama.');
        }
        const existed = Boolean(getSharedBan(target));
        const rec = addSharedBan(target, {
          reason,
          by: ctx.senderPn || m.sender,
          sourceChat: m.chat,
          sourceName: groupName || m.chat,
        });
        if (!rec) return reply('Target tidak valid.');
        const aktif = isSharedBlacklistEnabled(m.chat);
        return reply(
          `🚫 @${rec.jid.split('@')[0]} ${existed ? 'diperbarui di' : 'masuk'} blacklist bersama.\n` +
            `◉ Alasan: ${rec.reason}\n` +
            `◉ Sumber: ${rec.sourceName || 'grup ini'}\n` +
            `◉ Status di grup ini: ${aktif ? 'aktif' : 'belum aktif — jalankan .blacklist on'}`,
        );
      }

      if (sub === 'del' || sub === 'hapus' || sub === 'remove') {
        const target = await targetFromContext();
        if (!target) return reply('Siapa yang mau dihapus? Tag, reply, atau tulis nomornya.');
        const ok = removeSharedBan(target, { by: ctx.senderPn || m.sender });
        return reply(
          ok
            ? `✅ @${target.split('@')[0]} dihapus dari blacklist bersama.`
            : 'Nomor itu tidak ada di blacklist bersama.',
        );
      }

      if (sub === 'cek' || sub === 'check') {
        const target = await targetFromContext();
        if (!target) return reply('Siapa yang mau dicek? Tag, reply, atau tulis nomornya.');
        const rec = getSharedBan(target);
        if (!rec) return reply(`✅ @${target.split('@')[0]} tidak ada di blacklist bersama.`);
        const waktu = new Date(rec.at).toLocaleString('id-ID', {
          timeZone: 'Asia/Jakarta',
          dateStyle: 'medium',
          timeStyle: 'short',
        });
        return reply(
          `🚫 *Blacklist Bersama*\n` +
            `◉ Nomor : @${rec.jid.split('@')[0]}\n` +
            `◉ Alasan: ${rec.reason}\n` +
            `◉ Sumber: ${rec.sourceName || 'grup lain'}\n` +
            `◉ Oleh  : ${rec.by.split('@')[0]}\n` +
            `◉ Waktu : ${waktu} WIB`,
        );
      }

      if (sub === 'list' || sub === 'daftar') {
        const list = listSharedBans(20);
        if (!list.length) return reply('Daftar blacklist bersama kosong.');
        const total = countSharedBans();
        const rows = list.map(
          (r, i) =>
            `${i + 1}. @${r.jid.split('@')[0]} — ${r.reason} (dari ${r.sourceName || 'grup lain'})`,
        );
        return reply(
          `🚫 *Blacklist Bersama* (${total})\n${rows.join('\n')}` +
            (total > list.length ? `\n… dan ${total - list.length} entri lain` : '') +
            '\n\nHapus: .blacklist del <nomor>',
        );
      }

      return reply(`Subcommand tidak dikenal.\n${helpBl}`);
    }

    // ================= MEMBER INFO / CHECK (Phase 2) =================
    case 'memberinfo':
    case 'checkmember':
    case 'memberstats': {
      if (!isGroup) return reply(mess.group);
      if (!boleh('info')) return alert.send(mess.admin, '🛡️ ADMIN GROUP ONLY', 'owner');
      const target = resolveTarget() || m.sender;
      const p = participants.find((x) =>
        [x.id, x.lid, x.pn].filter(Boolean).includes(target),
      );
      const warns = listWarnings(m.chat, target);
      const mute = getMute(m.chat, target);
      const ban = getGroupBan(m.chat, target);
      const riwayat = incidentsByTarget(m.chat, target, 5);
      const stats = memberReport(m.chat, target);
      const lines = [
        `◉ Nama : ${p?.full?.name || p?.full?.notify || '-'}`,
        `◉ JID  : ${target.split('@')[0]}`,
        `◉ Role : ${p?.admin === 'superadmin' ? 'Owner grup' : p?.admin ? 'Admin' : 'Member'}`,
        `◉ Warning aktif: ${warns.length} · risiko: ${stats.risk}/100`,
        `◉ Mute : ${mute ? `ya (sisa ${sisaWaktu(mute.until)}) — ${mute.reason}` : 'tidak'}`,
        `◉ Ban internal bot: ${ban ? `ya — ${ban.reason}` : 'tidak'}`,
      ];
      if (riwayat.length) {
        lines.push('', 'Riwayat terakhir:');
        for (const r of riwayat) {
          const w = new Date(r.at).toLocaleString('id-ID', { dateStyle: 'short', timeStyle: 'short' });
          lines.push(`• [${r.type}] ${r.detail} — ${w}`);
        }
      }
      return reply(box(`Member Info`, lines));
    }

    case 'resetmember': {
      if (!isGroup) return reply(mess.group);
      if (!boleh('warn')) return alert.send(mess.admin, '🛡️ ADMIN GROUP ONLY', 'owner');
      const target = resolveTarget();
      if (!target) return reply('Siapa yang mau di-reset? @tag, reply pesannya, atau tulis nomornya.');
      const before = resetMember(m.chat, target, { by: ctx.senderPn || m.sender });
      return reply(
        `♻️ Data moderasi @${target.split('@')[0]} direset.\n` +
          `Sebelumnya: warning ${before.warnings}, mute ${before.mute ? 'ya' : 'tidak'}, ban ${before.ban ? 'ya' : 'tidak'}.`,
      );
    }

    // ================= WARNING ENGINE =================
    case 'warn': {
      if (!isGroup) return reply(mess.group);
      if (!boleh('warn')) return alert.send(mess.admin, '🛡️ ADMIN GROUP ONLY', 'owner');
      const target = resolveTarget();
      if (!target) return reply('Siapa yang mau di-warn? @tag, reply pesannya, atau tulis nomornya.');
      if (target === botNumber) return reply('Aku nggak bisa warn diri sendiri 😅');
      const reason = m.mentionedJid?.[0] || !m.quoted?.sender
        ? args.slice(1).join(' ') || 'tanpa alasan'
        : text || 'tanpa alasan';
      const count = addWarning(m.chat, target, {
        by: ctx.senderPn || m.sender,
        reason,
      });
      return reply(
        `⚠️ @${target.split('@')[0]} diberi peringatan (ke-${count}).\nAlasan: ${reason}`,
      );
    }

    case 'unwarn': {
      if (!isGroup) return reply(mess.group);
      if (!boleh('warn')) return alert.send(mess.admin, '🛡️ ADMIN GROUP ONLY', 'owner');
      const target = resolveTarget();
      if (!target) return reply('Siapa yang mau di-unwarn? @tag, reply pesannya, atau tulis nomornya.');
      const sisa = removeWarning(m.chat, target, { by: ctx.senderPn || m.sender });
      if (sisa < 0) return reply('Member itu tidak punya warning aktif.');
      return reply(`✅ Satu warning @${target.split('@')[0]} dicabut. Sisa: ${sisa}.`);
    }

    case 'warnings': {
      if (!isGroup) return reply(mess.group);
      const target = resolveTarget() || m.sender;
      const list = listWarnings(m.chat, target);
      if (!list.length) {
        return reply(`✅ @${target.split('@')[0]} bersih — tidak ada warning aktif.`);
      }
      const lines = list.map((w, i) => {
        const waktu = new Date(w.at).toLocaleString('id-ID', { dateStyle: 'short', timeStyle: 'short' });
        return `${i + 1}. [${w.type}] ${w.reason} — ${w.by.split('@')[0]} · ${waktu}`;
      });
      return reply(
        `⚠️ Warning aktif @${target.split('@')[0]} (${warningCount(m.chat, target)}):\n` +
          lines.join('\n'),
      );
    }

    // ================= ANTIDOC (premium grup) =================
    case 'antidoc': {
      if (!isGroup) return reply(mess.group);
      if (!boleh('config')) return alert.send(mess.admin, '🛡️ ADMIN GROUP ONLY', 'owner');
      if (!isPremiumGroup(m.chat)) return tolakGrupFree(alert, 'Antidoc');

      const sub = (args[0] || '').toLowerCase();

      if (!sub || sub === 'status') {
        const g = getGroup(m.chat);
        const docMode = g.mediaControl?.document || 'all';
        return reply(
          `📄 Antidoc: *${docMode === 'off' ? 'AKTIF' : docMode === 'admin' ? 'ADMIN SAJA' : 'NONAKTIF'}*\n\n` +
            `Mode:\n◉ .antidoc on — hapus dokumen dari non-admin\n◉ .antidoc admin — hanya admin yang boleh kirim\n◉ .antidoc off — matikan`,
        );
      }

      if (sub === 'on') {
        setMediaControl(m.chat, 'document', 'off');
        return reply('✅ Antidoc ON — dokumen dari non-admin akan dihapus.');
      }

      if (sub === 'admin') {
        setMediaControl(m.chat, 'document', 'admin');
        return reply('✅ Antidoc ADMIN — hanya admin yang boleh kirim dokumen.');
      }

      if (sub === 'off') {
        setMediaControl(m.chat, 'document', 'all');
        return reply('❌ Antidoc OFF — dokumen diizinkan untuk semua.');
      }

      return reply('Format: .antidoc on | admin | off');
    }

    // ================= WHITELIST (premium grup) =================
    case 'whitelist': {
      if (!isGroup) return reply(mess.group);
      if (!boleh('config')) return alert.send(mess.admin, '🛡️ ADMIN GROUP ONLY', 'owner');
      if (!isPremiumGroup(m.chat)) return tolakGrupFree(alert, 'Whitelist');

      const sub = (args[0] || '').toLowerCase();

      if (!sub || sub === 'list') {
        const list = getWhitelist(m.chat);
        if (!list.length) {
          return reply('Belum ada yang di-whitelist.\nTambah: .whitelist add @user');
        }
        return reply(
          `📋 Whitelist (${list.length}):\n` +
            list.map((j, i) => `${i + 1}. @${j.split('@')[0]}`).join('\n'),
        );
      }

      if (sub === 'add') {
        const target = resolveTarget();
        if (!target) return reply('Siapa yang mau di-whitelist? @tag, reply, atau nomor.');
        if (isWhitelisted(m.chat, target)) {
          return reply('Sudah di-whitelist.');
        }
        addToWhitelist(m.chat, target);
        return reply(`✅ @${target.split('@')[0]} di-whitelist. Pesan dari dia kebal lockdown/jam tenang.`);
      }

      if (sub === 'del' || sub === 'remove' || sub === 'hapus') {
        const target = resolveTarget();
        if (!target) return reply('Siapa yang mau dihapus? @tag, reply, atau nomor.');
        if (!isWhitelisted(m.chat, target)) {
          return reply('Tidak ada di whitelist.');
        }
        removeFromWhitelist(m.chat, target);
        return reply(`🗑️ @${target.split('@')[0]} dihapus dari whitelist.`);
      }

      if (sub === 'clear') {
        setWhitelist(m.chat, []);
        return reply('🗑️ Whitelist dikosongkan.');
      }

      return reply('Format:\n◉ .whitelist list\n◉ .whitelist add @user\n◉ .whitelist del @user\n◉ .whitelist clear');
    }

    // ================= WELCOME CUSTOM (premium grup) =================
    case 'welcomeset': {
      if (!isGroup) return reply(mess.group);
      if (!boleh('config')) return alert.send(mess.admin, '🛡️ ADMIN GROUP ONLY', 'owner');
      if (!isPremiumGroup(m.chat)) return tolakGrupFree(alert, 'Welcome custom');

      if (!text) {
        return reply(
          'Teks welcome-nya mana?\nPlaceholder: {user} {grup} {total}\nContoh: .welcomeset Selamat datang {user} di {grup}! Sekarang kita {total} orang.',
        );
      }
      if (/^(hapus|reset|default)$/i.test(text.trim())) {
        setCustomWelcome(m.chat, null);
        return reply('✅ Welcome kembali ke default.');
      }

      setCustomWelcome(m.chat, text);
      reply('✅ Welcome custom tersimpan.');
      return true;
    }

    case 'goodbyeset': {
      if (!isGroup) return reply(mess.group);
      if (!boleh('config')) return alert.send(mess.admin, '🛡️ ADMIN GROUP ONLY', 'owner');
      if (!isPremiumGroup(m.chat)) return tolakGrupFree(alert, 'Goodbye custom');

      if (!text) {
        return reply(
          'Teks goodbye-nya mana?\nPlaceholder: {user} {grup} {total}\nContoh: .goodbyeset Dadah {user}! Sisa kami {total} orang.',
        );
      }
      if (/^(hapus|reset|default)$/i.test(text.trim())) {
        setCustomGoodbye(m.chat, null);
        return reply('✅ Goodbye kembali ke default.');
      }

      setCustomGoodbye(m.chat, text);
      reply('✅ Goodbye custom tersimpan.');
      return true;
    }

    case 'quietset': {
      if (!isGroup) return reply(mess.group);
      if (!boleh('config')) return alert.send(mess.admin, '🛡️ ADMIN GROUP ONLY', 'owner');
      if (!isPremiumGroup(m.chat)) return tolakGrupFree(alert, 'Jam tenang');

      const g = getGroup(m.chat);
      if (!text) {
        return reply(
          'Jam tenang saat ini: ' +
            (g.quietStart == null ? 'OFF' : `${g.quietStart}:00–${g.quietEnd}:00 WIB`) +
            '\nFormat: .quietset 22-6 (boleh lewat tengah malam) atau .quietset off\nSelama jam tenang: welcome/goodbye/peringatan disenyapkan; antilink tetap menghapus.',
        );
      }
      if (/^(off|hapus|reset)$/i.test(text.trim())) {
        setQuiet(m.chat, null, null);
        return reply('✅ Jam tenang dimatikan.');
      }

      const cocok = text.trim().match(/^(\d{1,2})\s*-\s*(\d{1,2})$/);
      if (!cocok) {
        return reply(
          'Format: .quietset 22-6 atau .quietset off\n' +
            '22-6 = jam 22.00 sampai 06.00 WIB — boleh lewat tengah malam',
        );
      }
      const mulai = Number(cocok[1]);
      const selesai = Number(cocok[2]);
      if (mulai > 23 || selesai > 23 || mulai === selesai) {
        return reply('Jam harus 0-23 dan mulai ≠ selesai.\nContoh yang valid: .quietset 22-6');
      }

      setQuiet(m.chat, mulai, selesai);
      reply(
        `✅ Jam tenang ${mulai}:00–${selesai}:00 WIB.\nWelcome/goodbye/peringatan disenyapkan — antilink tetap bekerja.`,
      );
      return true;
    }

    case 'senyap': {
      if (!isGroup) return reply(mess.group);
      const senyap = toggleMention(m.sender);
      reply(
        senyap
          ? '🔇 Oke, kamu tidak akan di-tag lagi oleh .tagall/.hidetag.\nJalankan .senyap lagi kalau berubah pikiran.'
          : '✅ Kamu di-tag lagi oleh .tagall/.hidetag.',
      );
      return true;
    }

    // ================= JAM TENANG PER-USER (M15) =================
    case 'quietaku': {
      const user = getUser(m.sender);
      const aktif = user?.quietStart != null && user?.quietEnd != null;
      if (!text) {
        return reply(
          'Jam tenang kamu: ' +
            (aktif ? `${user.quietStart}:00–${user.quietEnd}:00 WIB` : 'OFF') +
            '\nFormat: .quietaku 22-6 (boleh lewat tengah malam) atau .quietaku off\n' +
            'Selama jam tenang: reminder/DM non-urgent ditunda ke sweep berikutnya — perintah bot tetap jalan.',
        );
      }
      if (/^(off|hapus|reset)$/i.test(text.trim())) {
        setQuietUser(m.sender, null, null);
        return reply('✅ Jam tenang dimatikan — reminder bisa masuk lagi.');
      }
      const cocok = text.trim().match(/^(\d{1,2})\s*-\s*(\d{1,2})$/);
      if (!cocok) {
        return reply(
          'Format: .quietaku 22-6 atau .quietaku off\n' +
            '22-6 = jam 22.00 sampai 06.00 WIB — boleh lewat tengah malam',
        );
      }
      const mulai = Number(cocok[1]);
      const selesai = Number(cocok[2]);
      if (mulai > 23 || selesai > 23 || mulai === selesai) {
        return reply('Jam harus 0-23 dan mulai ≠ selesai.\nContoh yang valid: .quietaku 22-6');
      }
      setQuietUser(m.sender, mulai, selesai);
      return reply(
        `✅ Jam tenang ${mulai}:00–${selesai}:00 WIB.\n` +
          'Reminder non-urgent ditunda sampai window ini lewat.',
      );
    }

    default:
      return false;
  }
}
