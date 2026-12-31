// Incident log — jejak audit aksi keamanan (Pillar 01).
//
// data/incidents.json: { "<id>": { at, type, chat, actor, target, detail } }
//
// Semua aksi keamanan melewati satu pintu ini supaya owner bisa meninjau
// kembali keputusan bot (link dihapus, ban/unban) tanpa menggali log JSONL.
// Cap FIFO 500 entri — log audit, bukan arsip permanen; forensik berat
// tetap di file log. Data berisi nomor → gitignored.
//
// Tulis atomic via JsonStore (pola modul data lain). Single-writer by design.

import { randomUUID } from 'node:crypto';
import { INCIDENTS_DB } from '../paths.js';
import { JsonStore } from '../infrastructure/storage/json-store.js';
import { recordIncidentMetric } from './analytics-store.js';

const MAX_INCIDENTS = 500;

const store = new JsonStore({ file: INCIDENTS_DB });
const db = store.load();

// Penambah urutan monotonik — tie-break saat dua insiden tercatat di
// milidetik yang sama (sort by `at` saja tidak menjamin urutan).
let seq = 0;

function save() {
  store.write(db);
}

/**
 * Catat satu insiden. Field bebas string — pembentukan pesan user ada di
 * command, di sini murni data. Return id insiden.
 *
 * @param {{ type?: string, chat?: string, actor?: string, target?: string,
 *   detail?: string, result?: string, now?: number }} [opts]
 */
export function recordIncident({ type, chat, actor, target, detail, result, now = Date.now() } = {}) {
  if (!type) return null;
  const id = `inc-${now.toString(36)}-${randomUUID().slice(0, 4)}`;
  db[id] = {
    at: now,
    seq: ++seq,
    type: String(type).slice(0, 24),
    chat: String(chat || '-').slice(0, 64),
    actor: String(actor || '-').slice(0, 64),
    target: String(target || '-').slice(0, 64),
    detail: String(detail || '').slice(0, 200),
    ...(result ? { result: String(result).slice(0, 16) } : {}),
  };

  // Cap FIFO: buang entri terlama (urutan sisip) bila lewat batas.
  const keys = Object.keys(db);
  for (const k of keys.slice(0, Math.max(0, keys.length - MAX_INCIDENTS))) {
    delete db[k];
  }

  save();
  recordIncidentMetric(chat, type, { now });
  return id;
}

/** Insiden terbaru dulu. limit dibatasi [1, 100]. */
export function listIncidents(limit = 10) {
  const n = Math.min(Math.max(1, Number(limit) || 10), 100);
  return Object.entries(db)
    .sort((a, b) => b[1].at - a[1].at || b[1].seq - a[1].seq)
    .slice(0, n)
    .map(([id, v]) => ({ id, ...v }));
}

/** Jumlah insiden tersimpan — untuk .health/diagnostic. */
export function countIncidents() {
  return Object.keys(db).length;
}

/**
 * Hitung insiden per type + filter opsional (chat/target) — sumber
 * eskalasi pelanggar berulang (antilinkKick). Scan linear, data kecil.
 *
 * @param {string} type
 * @param {{ chat?: string, target?: string }} [filter]
 */
export function countByIncident(type, { chat, target } = {}) {
  return Object.values(db).filter(
    (v) => v.type === type &&
      (!chat || v.chat === chat) &&
      (!target || v.target === target),
  ).length;
}

/** Insiden terbaru di satu chat, opsional sejak `since` (epoch ms). */
export function incidentsByChat(chat, { since = 0, limit = 100 } = {}) {
  const n = Math.min(Math.max(1, Number(limit) || 100), 500);
  return Object.entries(db)
    .filter(([, v]) => v.chat === chat && v.at >= since)
    .sort((a, b) => b[1].at - a[1].at || b[1].seq - a[1].seq)
    .slice(0, n)
    .map(([id, v]) => ({ id, ...v }));
}

/** Insiden terbaru untuk satu target di satu chat — riwayat member. */
export function incidentsByTarget(chat, target, limit = 20) {
  const n = Math.min(Math.max(1, Number(limit) || 20), 100);
  return Object.entries(db)
    .filter(([, v]) => v.chat === chat && v.target === target)
    .sort((a, b) => b[1].at - a[1].at || b[1].seq - a[1].seq)
    .slice(0, n)
    .map(([id, v]) => ({ id, ...v }));
}

/**
 * Statistik ringkas untuk dashboard keamanan: total tersimpan + rincian
 * per type dalam window jam terakhir. `now` bisa disuntik untuk test.
 *
 * @param {number} [hours]
 * @param {number} [now]
 */
export function incidentStats(hours = 24, now = Date.now()) {
  const since = now - hours * 3600_000;
  const per24 = {};
  let dalamWindow = 0;
  for (const v of Object.values(db)) {
    if (v.at >= since) {
      dalamWindow++;
      per24[v.type] = (per24[v.type] || 0) + 1;
    }
  }
  return { total: Object.keys(db).length, window: hours, dalamWindow, per24 };
}
