#!/usr/bin/env node
// Synthetic soak harness — menguji engine pemrosesan pesan (dedupe → queue
// → task) di bawah beban berkelanjutan TANPA WhatsApp. Deliverable
// validasi produksi: tooling pengujian, bukan fitur produk.
//
// Yang diuji di sini adalah kode nyata repo (MessageDeduplicator,
// MessageQueue, PluginRegistry) — bukan simulasi engine. Trafik sintetis:
// chat/id acak, redelivery disuntik (dup-rate), task gagal (fail-rate),
// task macet melewati timeout (hang-rate).
//
// Pemakaian:
//   node scripts/soak-harness.js [--duration 240] [--rate 600] [--chats 50]
//     [--dup-rate 0.1] [--fail-rate 0.05] [--hang-rate 0.02]
//     [--plugin-stress] [--csv <path>]
//
// Exit 0 = semua invariant hold; 1 = ada pelanggaran (unhandled rejection,
// akuntansi queue bobrok, dedupe tidak menyaring).
//
// Invariant yang diperiksa di akhir:
//   1. enqueued == processed + failed + timedOut + dropped (+ active/pending
//      saat drain selesai keduanya 0)
//   2. nol unhandledRejection selama run
//   3. duplikat yang disuntik benar-benar terdeteksi dedupe

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { messageQueue as queueConfig } from '../src/config.js';
import { MessageDeduplicator } from '../src/core/message-deduplicator.js';
import { MessageQueue } from '../src/core/message-queue.js';
import { PluginRegistry } from '../src/core/plugin-runtime.js';

// ---- argumen ----
const argv = process.argv.slice(2);
function arg(name, fallback) {
  const i = argv.indexOf(`--${name}`);
  return i === -1 || argv[i + 1] === undefined ? fallback : argv[i + 1];
}
const DURATION_S = Number(arg('duration', 240));
const RATE_PER_MIN = Number(arg('rate', 600));
const CHATS = Number(arg('chats', 50));
const DUP_RATE = Number(arg('dup-rate', 0.1));
const FAIL_RATE = Number(arg('fail-rate', 0.05));
const HANG_RATE = Number(arg('hang-rate', 0.02));
const PLUGIN_STRESS = argv.includes('--plugin-stress');
const CSV = arg('csv', null);
// Timeout task kecil supaya skenario hang selesai dalam run pendek;
// sisanya memakai setelan produksi dari config.
const TASK_TIMEOUT_MS = Number(arg('task-timeout', 3000));

// ---- guard: harness tidak boleh mati karena rejection telat (task hang
// yang settle setelah timeout adalah kandidat utama) — dihitung, gagal di akhir.
let unhandledRejections = 0;
process.on('unhandledRejection', (/** @type {Error} */ err) => {
  unhandledRejections++;
  console.error('[soak] UNHANDLED REJECTION:', err?.message ?? String(err));
});

const mem0 = process.memoryUsage();
console.log(
  `[soak] start: duration=${DURATION_S}s rate=${RATE_PER_MIN}/min chats=${CHATS} ` +
    `dup=${DUP_RATE} fail=${FAIL_RATE} hang=${HANG_RATE} taskTimeout=${TASK_TIMEOUT_MS}ms ` +
    `concurrency=${queueConfig.concurrency ?? 5} pluginStress=${PLUGIN_STRESS}`,
);

// ---- CSV sampler (inkremental — bukti selamat walau run crash) ----
const CSV_HEADER =
  'elapsed_s,rss_mb,heap_mb,generated,dedup_skipped,enqueued,processed,failed,timed_out,dropped,active,pending';
if (CSV) fs.writeFileSync(CSV, `${CSV_HEADER}\n`);

function sample(elapsedS) {
  const s = queue.getStats();
  const mem = process.memoryUsage();
  const row = [
    elapsedS.toFixed(1),
    (mem.rss / 1048576).toFixed(1),
    (mem.heapUsed / 1048576).toFixed(1),
    generated,
    dedupSkipped,
    s.enqueued,
    s.processed,
    s.failed,
    s.timedOut,
    s.dropped,
    s.active,
    s.pending,
  ].join(',');
  if (CSV) fs.appendFileSync(CSV, `${row}\n`);
  else console.log(`[soak] t=${row}`);
}

// ---- plugin stress (V-04): plugin ok/macet/boom di direktori temp ----
async function pluginStress() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'soak-plugins-'));
  fs.writeFileSync(
    path.join(dir, 'ok.js'),
    `export default async function ok() { globalThis.__soakOk = (globalThis.__soakOk ?? 0) + 1; }\nok.command = ['soaok'];\n`,
  );
  fs.writeFileSync(
    path.join(dir, 'hang.js'),
    `export default async function hang() { await new Promise((r) => setTimeout(r, 10000)); }\nhang.command = ['soahang'];\n`,
  );
  fs.writeFileSync(
    path.join(dir, 'boom.js'),
    `export default function boom() { throw new Error('boom sengaja'); }\nboom.command = ['soaboom'];\n`,
  );

  const reg = new PluginRegistry({ dir, execTimeoutMs: 1000, scanIntervalMs: 500 });
  await reg.refresh({ force: true });
  const loaded = reg.health().length;

  const ctx = {
    isOwn: true,
    isPremium: true,
    isGroup: true,
    isPrivate: false,
    reply: async () => {},
    alert: {},
  };
  const m = { chat: 'soak@s.whatsapp.net' };
  globalThis.__soakOk = 0;

  const okHandled = await reg.handle(m, 'soaok', ctx);
  const t0 = Date.now();
  const hangHandled = await reg.handle(m, 'soahang', ctx);
  const hangMs = Date.now() - t0;
  const boomHandled = await reg.handle(m, 'soaboom', ctx);

  const result = {
    loaded,
    okRan: okHandled === true && globalThis.__soakOk === 1,
    hangTimedOut: hangHandled === true && hangMs >= 1000,
    hangMs,
    boomSurvived: boomHandled === true,
    healthAfter: reg.health().map((h) => `${h.file}:${h.state}`),
  };
  fs.rmSync(dir, { recursive: true, force: true });
  return result;
}

// ---- engine (kode nyata, setelan seperti index.js) ----
const dedup = new MessageDeduplicator({ ttlMs: queueConfig.dedupTtlMs });
const queue = new MessageQueue({ ...queueConfig, taskTimeoutMs: TASK_TIMEOUT_MS });

function makeTask(kind) {
  return async () => {
    // kerja handler simulasi: jeda I/O kecil
    await new Promise((r) => setTimeout(r, 5 + Math.random() * 25));
    if (kind === 'fail') throw new Error('simulasi gagal pemrosesan');
    if (kind === 'hang') await new Promise((r) => setTimeout(r, TASK_TIMEOUT_MS * 3));
  };
}

const pluginResult = PLUGIN_STRESS ? await pluginStress() : null;

// ---- load generator ----
const start = Date.now();
const deadline = start + DURATION_S * 1000;
const TICK_MS = 100;
const perTick = (RATE_PER_MIN / 60) * (TICK_MS / 1000);
const SAMPLE_MS = Number(arg('sample-interval', 5000));

let generated = 0;
let dedupSkipped = 0;
let seq = 0;
let carry = 0;
let nextSample = start + SAMPLE_MS;
const recentIds = []; // ring id terakhir — sumber "redelivery"

while (Date.now() < deadline) {
  carry += perTick;
  let n = Math.floor(carry);
  carry -= n;
  for (; n > 0; n--) {
    generated++;
    seq++;
    let chatId;
    let id;
    if (Math.random() < DUP_RATE && recentIds.length > 0) {
      // Simulasi redelivery WhatsApp: jid + id SAMA dengan pesan lama.
      ({ chatId, id } = recentIds[Math.floor(Math.random() * recentIds.length)]);
    } else {
      chatId = `chat-${(seq % CHATS) + 1}@s.whatsapp.net`;
      id = `msg-${seq}`;
      recentIds.push({ chatId, id });
      if (recentIds.length > 200) recentIds.shift();
    }
    if (dedup.isDuplicate(`${chatId}:${id}`)) {
      dedupSkipped++;
      continue;
    }
    const r = Math.random();
    const kind = r < FAIL_RATE ? 'fail' : r < FAIL_RATE + HANG_RATE ? 'hang' : 'ok';
    queue.enqueue({ chatId, id, run: makeTask(kind) });
  }
  const now = Date.now();
  if (now >= nextSample) {
    sample((now - start) / 1000);
    nextSample = now + SAMPLE_MS;
  }
  await new Promise((r) => setTimeout(r, TICK_MS));
}

// ---- drain: stop scheduler, tunggu task aktif selesai (hang butuh <= timeout*3) ----
queue.stop();
const drainDeadline = Date.now() + 60_000;
while (Date.now() < drainDeadline) {
  const s = queue.getStats();
  if (s.active === 0 && s.pending === 0) break;
  await new Promise((r) => setTimeout(r, 200));
}
sample((Date.now() - start) / 1000);

// ---- invariant ----
const s = queue.getStats();
const mem1 = process.memoryUsage();
const settled = s.processed + s.failed + s.timedOut + s.dropped;
const violations = [];
if (settled + s.active + s.pending !== s.enqueued) {
  violations.push(`akuntansi bobrok: enqueued=${s.enqueued} settled=${settled} active=${s.active} pending=${s.pending}`);
}
if (unhandledRejections > 0) violations.push(`unhandledRejection=${unhandledRejections}`);
if (dedupSkipped === 0) violations.push('dedupe tidak pernah menyaring — injeksi duplikat tidak efektif');
if (s.active !== 0 || s.pending !== 0) violations.push(`drain tidak tuntas: active=${s.active} pending=${s.pending}`);

const summary = {
  durationS: (Date.now() - start) / 1000,
  generated,
  dedupSkipped,
  queue: s,
  rssMbStart: +(mem0.rss / 1048576).toFixed(1),
  rssMbEnd: +(mem1.rss / 1048576).toFixed(1),
  heapMbStart: +(mem0.heapUsed / 1048576).toFixed(1),
  heapMbEnd: +(mem1.heapUsed / 1048576).toFixed(1),
  unhandledRejections,
  pluginStress: pluginResult,
  violations,
  verdict: violations.length === 0 ? 'PASS' : 'FAIL',
};
console.log(`[soak] summary: ${JSON.stringify(summary, null, 2)}`);
process.exit(violations.length === 0 ? 0 : 1);