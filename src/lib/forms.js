// Wizard formulir pendaftaran grup — sesi pengisian bertahap di memori.
// Sesi kedaluwarsa otomatis setelah 5 menit tanpa jawaban (lazy check).
// Definisi + respons tersimpan di `form` pada groups.json.

import {
  getForm,
  saveFormResponse,
  FORM_ANSWER_MAX,
} from './groups.js';

export const FORM_SESSION_TTL_MS = 5 * 60_000;

/** @type {Map<string, { chat: string, jid: string, name: string, title: string, questions: string[], answers: string[], index: number, expiresAt: number }>} */
const sessions = new Map();

function sessionKey(chat, jid) {
  return `${chat}:${jid}`;
}

function questionReply(session, status = 'next') {
  return {
    status,
    title: session.title,
    question: session.questions[session.index],
    number: session.index + 1,
    total: session.questions.length,
  };
}

/** Mulai sesi wizard untuk member. Status: started | no-form | closed | already. */
export function startForm(chat, { jid, name = '', now = Date.now() }) {
  const form = getForm(chat);
  if (!form) return { status: 'no-form' };
  if (!form.open) return { status: 'closed', title: form.title };
  const key = sessionKey(chat, jid);
  const cur = sessions.get(key);
  if (cur && now < cur.expiresAt) {
    return questionReply(cur, 'already');
  }
  const session = {
    chat,
    jid: String(jid),
    name: String(name || '').trim().slice(0, 60),
    title: form.title,
    questions: [...form.fields],
    answers: [],
    index: 0,
    expiresAt: now + FORM_SESSION_TTL_MS,
  };
  sessions.set(key, session);
  return questionReply(session, 'started');
}

/** Batalkan sesi wizard (dipakai command .form batal / jawaban "batal"). */
export function cancelForm(chat, jid) {
  return sessions.delete(sessionKey(chat, jid));
}

/** Apakah member punya sesi wizard aktif (belum kedaluwarsa). */
export function hasFormSession(chat, jid, now = Date.now()) {
  const s = sessions.get(sessionKey(chat, jid));
  if (!s) return false;
  if (now >= s.expiresAt) {
    sessions.delete(sessionKey(chat, jid));
    return false;
  }
  return true;
}

/**
 * Proses jawaban member untuk wizard aktif. Return null bila member tidak
 * sedang mengisi formulir (biar handler lanjut ke obrolan biasa).
 */
export function answerForm(chat, { jid, name = '', text = '', now = Date.now() }) {
  const key = sessionKey(chat, jid);
  const session = sessions.get(key);
  if (!session) return null;
  if (now >= session.expiresAt) {
    sessions.delete(key);
    return {
      status: 'expired',
      title: session.title,
      answered: session.answers.length,
      total: session.questions.length,
    };
  }
  const input = String(text || '').trim();
  if (/^(batal|cancel|stop)$/i.test(input)) {
    sessions.delete(key);
    return { status: 'cancelled', title: session.title };
  }
  const form = getForm(chat);
  if (!form || !form.open) {
    sessions.delete(key);
    return { status: 'closed', title: session.title };
  }
  if (!input) return questionReply(session, 'empty');
  session.answers.push(input.slice(0, FORM_ANSWER_MAX));
  session.index += 1;
  if (session.index < session.questions.length) return questionReply(session, 'next');
  sessions.delete(key);
  const saved = saveFormResponse(chat, {
    jid,
    name: name || session.name,
    answers: session.answers,
    now,
  });
  if (!saved) return { status: 'closed', title: session.title };
  return {
    status: 'done',
    title: session.title,
    updated: saved.updated,
    count: saved.count,
  };
}
