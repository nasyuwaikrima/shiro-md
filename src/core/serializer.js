// Serializer pesan: mengubah pesan mentah Baileys menjadi objek `m`
// yang nyaman dipakai command & plugin (reply, quoted, download, dll).
//
// Penggabungan smsg dari System/message.js + Library/myfunction.js.
// Helper mati dari fork lawas (copyNForward, appenTextMessage) dibuang.

import { proto, getContentType, jidDecode } from '@whiskeysockets/baileys';
import { loadMessage } from './store.js';

const decodeJid = (jid) => {
  if (!jid) return jid;
  if (!/:\d+@/.test(jid)) return jid;
  const decoded = jidDecode(jid);
  return decoded?.user && decoded?.server
    ? `${decoded.user}@${decoded.server}`
    : jid;
};

export function smsg(conn, m) {
  if (!m) return m;

  const M = proto.WebMessageInfo;

  if (m.key) {
    m.id = m.key.id;
    m.isBaileys = m.id?.startsWith('BAE5') && m.id.length === 16;
    m.chat = m.key.remoteJid;
    m.fromMe = m.key.fromMe;
    m.isGroup = m.chat?.endsWith('@g.us') || false;
    m.sender = decodeJid(
      (m.fromMe && conn.user?.id) || m.participant || m.key.participant || m.chat || '',
    );
    // JID alternatif (LID <-> nomor HP) sejak Baileys 7 / WhatsApp LID rollout.
    m.senderAlt = decodeJid(m.key.participantAlt || m.key.remoteJidAlt || '') || null;
    if (m.isGroup) m.participant = decodeJid(m.key.participant) || '';
  }

  if (m.message) {
    m.mtype = getContentType(m.message);
    m.msg =
      m.mtype === 'viewOnceMessage'
        ? m.message[m.mtype].message[getContentType(m.message[m.mtype].message) ?? '']
        : m.message[m.mtype];

    m.body =
      m.message.conversation ||
      m.msg?.caption ||
      m.msg?.text ||
      (m.mtype === 'listResponseMessage' &&
        m.msg?.singleSelectReply?.selectedRowId) ||
      (m.mtype === 'buttonsResponseMessage' && m.msg?.selectedButtonId) ||
      (m.mtype === 'templateButtonReplyMessage' &&
        (m.msg?.selectedDisplayText || m.msg?.selectedId)) ||
      (m.mtype === 'viewOnceMessage' && m.msg?.caption) ||
      m.text;

    let quoted = (m.quoted = m.msg?.contextInfo?.quotedMessage || null);
    m.mentionedJid = m.msg?.contextInfo?.mentionedJid || [];

    if (quoted) {
      let type = Object.keys(quoted)[0];
      quoted = m.quoted = quoted[type];
      if (['productMessage'].includes(type)) {
        type = Object.keys(m.quoted)[0];
        m.quoted = m.quoted[type];
      }
      if (typeof m.quoted === 'string') m.quoted = { text: m.quoted };

      const ctx = m.msg.contextInfo;
      m.quoted.mtype = type;
      m.quoted.id = ctx.stanzaId;
      m.quoted.chat = ctx.remoteJid || m.chat;
      m.quoted.isBaileys = m.quoted.id
        ? m.quoted.id.startsWith('BAE5') && m.quoted.id.length === 16
        : false;
      m.quoted.sender = decodeJid(ctx.participant);
      m.quoted.fromMe = m.quoted.sender === decodeJid(conn.user?.id);
      m.quoted.text =
        m.quoted.text ||
        m.quoted.caption ||
        m.quoted.conversation ||
        m.quoted.contentText ||
        m.quoted.selectedDisplayText ||
        m.quoted.title ||
        '';
      m.quoted.mentionedJid = ctx.mentionedJid || [];

      m.quoted.delete = () =>
        conn.sendMessage(m.quoted.chat, { delete: buildFakeKey(m.quoted) });

      m.quoted.download = () => conn.downloadMediaMessage(m.quoted, 'buffer', {});

      m.getQuotedObj = m.getQuotedMessage = async () => {
        if (!m.quoted.id) return false;
        const q = loadMessage(m.quoted.chat, m.quoted.id);
        return q ? smsg(conn, q) : false;
      };

      // Objek pesan pura untuk fitur forward (hidetag dll).
      // some quoted shapes (mis. interactiveMessage anomali) ditolak proto
      // encoder — dekorasi forward tidak boleh mematikan pemrosesan pesan.
      try {
        m.quoted.fakeObj = M.fromObject({
          key: {
            remoteJid: m.quoted.chat,
            fromMe: m.quoted.fromMe,
            id: m.quoted.id,
          },
          message: { [type]: quoted[type] ?? quoted },
          ...(m.isGroup ? { participant: m.quoted.sender } : {}),
        });
      } catch {
        m.quoted.fakeObj = null;
      }
    }
  }

  if (m.msg?.url) m.download = () => conn.downloadMediaMessage(m.msg, 'buffer', {});

  m.text =
    m.msg?.text ||
    m.msg?.caption ||
    m.message?.conversation ||
    m.msg?.contentText ||
    m.msg?.selectedDisplayText ||
    m.msg?.title ||
    '';

  /**
   * Balas pesan ini. Buffer dikirim sebagai dokumen.
   * @param {String|Buffer} text
   */
  m.reply = (text, chatId = m.chat, options = {}) =>
    Buffer.isBuffer(text)
      ? conn.sendMessage(
          chatId,
          {
            document: text,
            mimetype: 'application/octet-stream',
            fileName: 'file',
            ...options,
          },
          { quoted: m },
        )
      : conn.sendMessage(chatId, { text, ...options }, { quoted: m });

  /** Salin pesan ini (round-trip proto). */
  m.copy = () => smsg(conn, M.fromObject(M.toObject(m)));

  return m;
}

function buildFakeKey(quoted) {
  return {
    remoteJid: quoted.chat,
    id: quoted.id,
    fromMe: quoted.fromMe,
  };
}
