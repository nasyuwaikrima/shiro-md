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
import { ROOT, SESSION_DIR } from '../paths.js';

// ID pesan yang dikirim bot disimpan PERSISTEN ke session/sent-ids.json.
// Kenapa? Setelah restart, cache memory kosong — WhatsApp bisa merahdelivered
// pesan lama (termasuk balasan bot sendiri) dan tanpa catatan ini bot akan
// membalas pesan basi = spam. File kecil, di-debounce, cap 2000 entri.
const MAX_SENT_IDS = 2000;
const SENT_IDS_FILE = path.join(SESSION_DIR, 'sent-ids.json');
const sentIds = new Set();
let saveTimer = null;

export function initSentCache() {
  try {
    const arr = JSON.parse(fs.readFileSync(SENT_IDS_FILE, 'utf8'));
    if (Array.isArray(arr)) {
      for (const id of arr) sentIds.add(id);
    }
  } catch {
    // belum ada / korup — mulai kosong
  }
}

function scheduleSaveSentIds() {
  if (saveTimer) return;
  saveTimer = setTimeout(() => {
    saveTimer = null;
    try {
      fs.mkdirSync(SESSION_DIR, { recursive: true });
      fs.writeFileSync(SENT_IDS_FILE, JSON.stringify([...sentIds]));
    } catch {
      // abaikan gagal tulis cache
    }
  }, 2000);
  saveTimer.unref?.();
}

function recordSentId(id) {
  if (!id || sentIds.has(id)) return;
  sentIds.add(id);
  if (sentIds.size > MAX_SENT_IDS) {
    const oldest = sentIds.values().next().value;
    sentIds.delete(oldest);
  }
  scheduleSaveSentIds();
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

    // [DIAG-SEND] jenis konten + dekorasi per kiriman — dikorelasikan dengan
    // log [DIAG] receipt (messages.update) lewat id pesan, supaya ketemu
    // persis kombinasi konten yang di-drop server/klien.
    try {
      const [jid, content] = args;
      const kind =
        Object.keys(content || {}).find((k) => k !== 'contextInfo') || '?';
      const ctx = content?.contextInfo;
      const deco = ctx?.forwardedNewsletterMessageInfo
        ? 'newsletter'
        : ctx?.externalAdReply
          ? 'card'
          : 'plain';
      console.log(
        `[DIAG-SEND] → ${jid} kind=${kind} deco=${deco} id=${sent[0]?.key?.id || '?'}`,
      );
    } catch {
      // diagnostik saja — jangan pernah gagalkan pengiriman
    }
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
