// Engagement: birthday, level-up announce, vote system.
// Pola: JsonStore + sweeper + predicate injeksi (bebas sock).

import { JsonStore } from '../infrastructure/storage/json-store.js';
import { USERS_DB } from '../paths.js';

// ==================== BIRTHDAY ====================

const BIRTHDAY_DB = 'data/birthdays.json';

const birthdayStore = new JsonStore({ file: BIRTHDAY_DB });
const birthdayDb = birthdayStore.load();

function saveBirthdays() {
  birthdayStore.write(birthdayDb);
}

/** Set ulang tahun user (format: DD-MM). */
export function setBirthday(userId, date) {
  if (!/^\d{2}-\d{2}$/.test(date)) return null;
  birthdayDb[userId] = { date, createdAt: Date.now() };
  saveBirthdays();
  return birthdayDb[userId];
}

/** Hapus birthday user. */
export function removeBirthday(userId) {
  delete birthdayDb[userId];
  saveBirthdays();
}

/** Cek apakah user punya birthday. */
export function getBirthday(userId) {
  return birthdayDb[userId] || null;
}

/** Cek apakah hari ini birthday user. */
export function isBirthdayToday(userId, now = new Date()) {
  const bday = birthdayDb[userId];
  if (!bday) return false;
  const today = `${String(now.getDate()).padStart(2, '0')}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  return bday.date === today;
}

/** Semua user yang birthday hari ini. */
export function getBirthdayToday(now = new Date()) {
  const today = `${String(now.getDate()).padStart(2, '0')}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  return Object.entries(birthdayDb)
    .filter(([, b]) => b.date === today)
    .map(([id]) => id);
}

// ==================== LEVEL-UP ANNOUNCE ====================

const LEVEL_DB = 'data/level-announcements.json';

const levelStore = new JsonStore({ file: LEVEL_DB });
const levelDb = levelStore.load();

function saveLevelAnnounce() {
  levelStore.write(levelDb);
}

/** Cek apakah level-up sudah diumumkan untuk user ini di level ini. */
export function isLevelAnnounced(userId, level) {
  const entry = levelDb[userId];
  return entry?.lastLevel === level;
}

/** Tandai level-up sudahumumkan. */
export function markLevelAnnounced(userId, level) {
  levelDb[userId] = { lastLevel: level, announcedAt: Date.now() };
  saveLevelAnnounce();
}

// ==================== VOTE SYSTEM ====================

const VOTE_DB = 'data/votes.json';

const voteStore = new JsonStore({ file: VOTE_DB });
const voteDb = voteStore.load();

function saveVotes() {
  voteStore.write(voteDb);
}

/** Mulai vote baru di chat. */
export function startVote(chatId, question, options, durationMs = 60_000) {
  const voteId = `vote-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
  voteDb[voteId] = {
    chatId,
    question,
    options: options.map((o) => ({ text: o, votes: [] })),
    status: 'active',
    createdAt: Date.now(),
    endsAt: Date.now() + durationMs,
  };
  saveVotes();
  return { voteId, ...voteDb[voteId] };
}

/** Ikut vote. Return true jika berhasil, false jika sudah vote. */
export function castVote(voteId, userId, optionIndex) {
  const vote = voteDb[voteId];
  if (!vote || vote.status !== 'active') return { ok: false, reason: 'not-found' };
  if (Date.now() > vote.endsAt) return { ok: false, reason: 'expired' };
  
  const option = vote.options[optionIndex];
  if (!option) return { ok: false, reason: 'invalid-option' };
  
  // Cek sudah vote belum
  if (option.votes.includes(userId)) {
    return { ok: false, reason: 'already-voted' };
  }
  
  option.votes.push(userId);
  saveVotes();
  return { ok: true, option, totalVotes: vote.options.reduce((sum, o) => sum + o.votes.length, 0) };
}

/** Tutup vote dan hitung hasil. */
export function closeVote(voteId) {
  const vote = voteDb[voteId];
  if (!vote) return null;
  
  vote.status = 'closed';
  vote.closedAt = Date.now();
  
  // Hitung pemenang
  const results = vote.options.map((o, i) => ({
    option: i + 1,
    text: o.text,
    votes: o.votes.length,
  }));
  results.sort((a, b) => b.votes - a.votes);
  
  vote.results = results;
  saveVotes();
  return vote;
}

/** Cek vote aktif di chat. */
export function getActiveVote(chatId) {
  return Object.entries(voteDb)
    .filter(([, v]) => v.chatId === chatId && v.status === 'active')
    .map(([id, v]) => ({ id, ...v }))[0] || null;
}

/** Cek apakah user sudah vote di vote ini. */
export function hasVoted(voteId, userId) {
  const vote = voteDb[voteId];
  if (!vote) return false;
  return vote.options.some((o) => o.votes.includes(userId));
}

/** Ambil vote terakhir di chat (untuk .voteresult). */
export function getVoteResult(chatId) {
  const votes = Object.entries(voteDb)
    .filter(([, v]) => v.chatId === chatId)
    .sort((a, b) => b[1].createdAt - a[1].createdAt);
  
  if (!votes.length) return null;
  
  const [id, vote] = votes[0];
  return { id, ...vote };
}

/** Bersihkan vote yang sudah expired (dipanggil sweeper). */
export function sweepVotes() {
  const now = Date.now();
  let changed = false;
  for (const [id, vote] of Object.entries(voteDb)) {
    if (vote.status === 'active' && now > vote.endsAt) {
      closeVote(id);
      changed = true;
    }
  }
  return changed;
}