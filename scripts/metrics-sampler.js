#!/usr/bin/env node
// Sampler metrik eksternal untuk proses yang sedang hidup (Linux /proc).
// Deliverable VALIDATION_PLAN.md V-02: mengambil RSS/process & error log
// dari proses bot TANPA menyentuh prosesnya (read-only).
//
// Pemakaian:
//   node scripts/metrics-sampler.js --pid <pid> [--interval 60] [--duration 900]
//     [--csv <path>] [--log <path>]
//
// Baris CSV: ts,pid,rss_kb,vmsize_kb,threads,new_error_lines
// new_error_lines = baris baru berisi "level":"error" di file log sejak
// sampel sebelumnya (offset inkremental; rotasi log dideteksi dari size
// yang mengecil). Proses target mati → sampler berhenti dengan exit 0.

import fs from 'node:fs';
import path from 'node:path';

const argv = process.argv.slice(2);
function arg(name, fallback) {
  const i = argv.indexOf(`--${name}`);
  return i === -1 || argv[i + 1] === undefined ? fallback : argv[i + 1];
}
const PID = Number(arg('pid', 0));
const INTERVAL_S = Number(arg('interval', 60));
const DURATION_S = Number(arg('duration', 900));
const CSV = arg('csv', null);
const LOG = arg('log', path.join(process.cwd(), 'logs', 'shiro.log'));

if (!PID) {
  console.error('pemakaian: node scripts/metrics-sampler.js --pid <pid> [--interval 60] [--duration 900] [--csv <path>] [--log <path>]');
  process.exit(2);
}

const MAX_READ = 5 * 1024 * 1024; // gap log > 5MB: lompat, jangan habiskan memori
let logOffset = 0;
try {
  logOffset = fs.statSync(LOG).size;
} catch {
  // log belum ada — mulai dari 0
}

function countNewErrors() {
  try {
    const size = fs.statSync(LOG).size;
    if (size < logOffset) logOffset = 0; // file di-rotate/truncate
    if (size === logOffset) return 0;
    let start = logOffset;
    let len = size - start;
    if (len > MAX_READ) {
      start = size - MAX_READ;
      len = MAX_READ;
    }
    const fd = fs.openSync(LOG, 'r');
    const buf = Buffer.alloc(len);
    fs.readSync(fd, buf, 0, len, start);
    fs.closeSync(fd);
    logOffset = size;
    return buf.toString('utf8').split('\n').filter((l) => l.includes('"level":"error"')).length;
  } catch {
    return 0;
  }
}

function readStatus() {
  const status = fs.readFileSync(`/proc/${PID}/status`, 'utf8');
  return {
    rss: /VmRSS:\s+(\d+) kB/.exec(status)?.[1] ?? '',
    vmsize: /VmSize:\s+(\d+) kB/.exec(status)?.[1] ?? '',
    threads: /Threads:\s+(\d+)/.exec(status)?.[1] ?? '',
  };
}

const CSV_HEADER = 'ts,pid,rss_kb,vmsize_kb,threads,new_error_lines';
if (CSV) fs.writeFileSync(CSV, `${CSV_HEADER}\n`);

function emit(st) {
  const row = [new Date().toISOString(), PID, st.rss, st.vmsize, st.threads, countNewErrors()].join(',');
  if (CSV) fs.appendFileSync(CSV, `${row}\n`);
  else console.log(`[sampler] ${row}`);
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const deadline = Date.now() + DURATION_S * 1000;
while (Date.now() < deadline) {
  let st;
  try {
    st = readStatus();
  } catch {
    console.log(`[sampler] proses ${PID} sudah tidak ada — berhenti`);
    process.exit(0);
  }
  emit(st);
  await sleep(Math.min(INTERVAL_S * 1000, Math.max(0, deadline - Date.now())));
}
console.log(`[sampler] selesai — ${CSV ?? 'stdout'}`);