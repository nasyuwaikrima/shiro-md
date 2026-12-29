// Method bantu yang ditempelkan ke objek socket (pola umum base WhatsApp bot).
//
// Semua pengiriman pesan melewati sendMessage() di sini, sehingga ID pesan
// yang kita kirim bisa dicatat — dipakai handler untuk membedakan pesan
// ketikan owner dari HP-nya (self-bot, fromMe) dengan echo pesan kiriman
// bot sendiri, tanpa filter ID lawas (BAE5) yang sudah tidak berlaku.

import fs from 'node:fs';
import path from 'node:path';
import { jidDecode } from '@whiskeysockets/baileys';
import { getBuffer, getSizeMedia } from '../utils/message.js';
import { botName, namaown } from '../config.js';
import { ROOT } from '../paths.js';

const MAX_SENT_IDS = 2000;
const sentIds = new Set();

function recordSentId(id) {
  if (!id) return;
  sentIds.add(id);
  if (sentIds.size > MAX_SENT_IDS) {
    const oldest = sentIds.values().next().value;
    sentIds.delete(oldest);
  }
}

/** True kalau ID pesan ini dibuat oleh bot sendiri (via sendMessage). */
export function wasSentByUs(id) {
  return sentIds.has(id);
}

export function attachSocketExtras(sock) {
  const originalSendMessage = sock.sendMessage.bind(sock);

  sock.sendMessage = async (...args) => {
    const result = await originalSendMessage(...args);
    const sent = Array.isArray(result) ? result : [result];
    for (const msg of sent) recordSentId(msg?.key?.id);
    return result;
  };

  sock.decodeJid = (jid) => {
    if (!jid) return jid;
    if (!/:\d+@/.test(jid)) return jid;
    const decoded = jidDecode(jid) || {};
    return decoded.user && decoded.server
      ? `${decoded.user}@${decoded.server}`
      : jid;
  };

  sock.sendText = (jid, text, quoted = '', options = {}) =>
    sock.sendMessage(jid, { text, ...options }, { quoted });

  sock.getFile = async (input, save) => {
    let res;
    let data = Buffer.isBuffer(input)
      ? input
      : /^data:.*?\/.*?;base64,/i.test(input)
        ? Buffer.from(input.split`,`[1], 'base64')
        : /^https?:\/\//.test(input)
          ? await (res = await getBuffer(input))
          : fs.existsSync(input)
            ? fs.readFileSync(input)
            : typeof input === 'string'
              ? Buffer.from(input)
              : Buffer.alloc(0);

    const { fileTypeFromBuffer } = await import('file-type');
    const type =
      (await fileTypeFromBuffer(data)) || {
        mime: 'application/octet-stream',
        ext: '.bin',
      };

    const filename = path.join(ROOT, `temp_${Date.now()}.${type.ext}`);
    if (data && save) await fs.promises.writeFile(filename, data);
    return { res, filename, size: await getSizeMedia(data), ...type, data };
  };

  sock.sendMedia = async (jid, filePath, caption = '', quoted = '', options = {}) => {
    const { mime, data } = await sock.getFile(filePath, true);
    const messageType = mime.split('/')[0];

    let messageContent = {};
    if (messageType === 'image') {
      messageContent = { image: data, caption, ...options };
    } else if (messageType === 'video') {
      messageContent = { video: data, caption, ...options };
    } else if (messageType === 'audio') {
      messageContent = { audio: data, ptt: options.ptt || false, ...options };
    } else {
      messageContent = {
        document: data,
        mimetype: mime,
        fileName: options.fileName || 'file',
      };
    }

    return sock.sendMessage(jid, messageContent, { quoted });
  };

  sock.downloadAndSaveMediaMessage = async (message, filename, attachExtension = true) => {
    const quoted = message.msg ? message.msg : message;
    // Baileys 7: downloadMediaMessage(message, type, options) — type wajib.
    const buffer = await sock.downloadMediaMessage(quoted, 'buffer', {});
    const { fileTypeFromBuffer } = await import('file-type');
    const type = await fileTypeFromBuffer(buffer);
    const ext = type?.ext || 'bin';
    const trueFileName = attachExtension ? `${filename}.${ext}` : filename;
    await fs.writeFileSync(trueFileName, buffer);
    return trueFileName;
  };

  sock.sendContact = async (jid, numbers, quoted = '', opts = {}) => {
    const list = numbers.map((i) => ({
      displayName: namaown,
      // Format vcard mengikuti contoh docs: sending-messages#contact-cards
      vcard: [
        'BEGIN:VCARD',
        'VERSION:3.0',
        `FN:${namaown}`,
        `ORG:Bot;${botName};`,
        `TEL;type=CELL;type=VOICE;waid=${i}:${i}`,
        `X-WA-BIZ-NAME:${namaown}`,
        `X-WA-BIZ-DESCRIPTION:Owner ${botName}`,
        'END:VCARD',
      ].join('\n'),
    }));

    return sock.sendMessage(
      jid,
      {
        contacts: {
          displayName: `${list.length} Kontak`,
          contacts: list,
        },
        ...opts,
      },
      { quoted },
    );
  };

  sock.sendPoll = async (jid, question, options) =>
    sock.sendMessage(jid, {
      poll: { name: question, values: options, selectableCount: 1 },
    });
}
