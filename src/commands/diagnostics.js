// Command diagnostik (Phase 07): .health, .diagnostic, .logs — owner only.
//
// Semua angka dibaca on-demand dari sumbernya masing-masing:
// ConnectionMonitor (state & reconnect), MessageQueue (stats antrean),
// PluginRegistry (kesehatan plugin), metrics counter, dan file log JSONL.
// Tidak ada state baru di modul ini — dia cuma perakit laporan.

import fs from 'node:fs';
import { runtime } from '../utils/message.js';
import { box, styleContext } from '../lib/style.js';
import { thumbnail } from '../config.js';
import { connectionMonitor } from '../core/connection.js';
import { messageQueue } from '../core/message-processing.js';
import { pluginRegistry } from '../core/plugin-runtime.js';
import { metricSnapshot } from '../infrastructure/metrics/metrics.js';
import { logFilePath, createLogger } from '../infrastructure/logger/logger.js';
import { listIncidents, countIncidents, incidentStats } from '../lib/incidents.js';
import { listBans } from '../lib/bans.js';

const log = createLogger('cmd:diagnostics');

const MB = (bytes) => `${(bytes / 1048576).toFixed(1)}MB`;

/** Baris mentah terakhir dari file log (JSONL) — kosong kalau belum ada. */
function tailLogLines(maxLines) {
  try {
    const raw = fs.readFileSync(logFilePath(), 'utf8');
    const trimmed = raw.trimEnd();
    if (!trimmed) return [];
    return trimmed.split('\n').slice(-maxLines);
  } catch {
    return [];
  }
}

/** Entri error terakhir dari log — ringkas (ts, ctx, msg) untuk kartu. */
function recentErrors(n) {
  const out = [];
  for (const line of tailLogLines(1000)) {
    try {
      const entry = JSON.parse(line);
      if (entry.level === 'error') out.push(entry);
    } catch {
      // baris non-JSON (tidak seharusnya ada) — lewati
    }
  }
  return out.slice(-n);
}

export async function handle(ctx) {
  const { command, isOwner, reply, sock, m, alert, mess } = ctx;

  switch (command) {
    // ================= HEALTH =================
    case 'health': {
      if (!isOwner) return alert.ownerAccesAlert(mess.owner);

      const conn = connectionMonitor.stats();
      const q = messageQueue.getStats();
      const plugins = pluginRegistry.health();
      const failed = plugins.filter((p) => p.state === 'failed').length;
      const mem = process.memoryUsage();

      await alert.card({
        title: '🩺 Health',
        thumbUrl: thumbnail,
        body: box('Status runtime', [
          `Koneksi   : ${conn.state}${conn.degraded ? ' ⚠️ DEGRADED' : ''}`,
          `Reconnect : ${conn.reconnects}x`,
          `Pesan     : ${q.enqueued} masuk | ${q.processed} selesai | ${q.failed} gagal`,
          `Antrean   : ${q.active} aktif | ${q.pending} menunggu | ${q.dropped} dibuang`,
          `Plugin    : ${plugins.length - failed} aktif | ${failed} gagal`,
          `Memori    : rss ${MB(mem.rss)} | heap ${MB(mem.heapUsed)}`,
          `Uptime    : ${runtime(process.uptime())}`,
        ]),
      });
      return true;
    }

    // ================= DIAGNOSTIC =================
    case 'diagnostic':
    case 'diag': {
      if (!isOwner) return alert.ownerAccesAlert(mess.owner);

      const conn = connectionMonitor.stats();
      const transitions = connectionMonitor
        .history()
        .slice(-6)
        .map((h) => `${h.from}→${h.to}${h.code !== undefined ? ` (${h.code})` : ''}`);
      const errors = recentErrors(5).map((e) => `${e.ts} [${e.ctx}] ${e.msg}`);
      const metrics = metricSnapshot();
      const metricLines = Object.entries(metrics)
        .slice(-8)
        .map(([k, v]) => `${k}: ${v}`);

      await alert.card({
        title: '🔬 Diagnostic',
        thumbUrl: thumbnail,
        body: box('Detail', [
          `Node     : ${process.version} (${process.platform})`,
          `PID      : ${process.pid}`,
          `Memori   : rss ${MB(process.memoryUsage().rss)}`,
          `Koneksi  : ${conn.state} | reconnect ${conn.reconnects}x | kode terakhir ${conn.lastDisconnectCode ?? '-'}`,
          ...(transitions.length ? [`Transisi  : ${transitions.join(' · ')}`] : []),
          ...(metricLines.length ? metricLines : ['Metrics  : (belum ada)']),
          ...(errors.length ? errors : ['Error    : (bersih)']),
        ]),
      });
      return true;
    }

    // ================= LOGS =================
    case 'logs': {
      if (!isOwner) return alert.ownerAccesAlert(mess.owner);

      const lines = tailLogLines(500);
      if (!lines.length) return reply('Log belum ada (proses baru hidup / log kosong).');

      try {
        await sock.sendMessage(
          m.chat,
          {
            document: Buffer.from(lines.join('\n'), 'utf8'),
            fileName: 'shiro-tail.log',
            mimetype: 'text/plain',
            contextInfo: styleContext(),
          },
          { quoted: m },
        );
      } catch (err) {
        log.error('gagal mengirim log', { error: err });
        reply(`Gagal kirim log: ${err.message}`);
      }
      return true;
    }

    case 'incidents': {
      if (!isOwner) return alert.ownerAccesAlert(mess.owner);
      const n = Number(ctx.args[0]) || 10;
      const daftar = listIncidents(n);
      if (!daftar.length) {
        return reply('Belum ada insiden tercatat. Semua aman ✅');
      }

      const waktu = (at) =>
        new Date(at).toLocaleString('id-ID', {
          timeZone: 'Asia/Jakarta',
          dateStyle: 'short',
          timeStyle: 'short',
        });
      const lines = daftar.map((i) => {
        const label = { antilink: '🔗', ban: '🚫', unban: '♻️', 'coin-grant': '🪙' }[i.type] || '•';
        return `${label} ${waktu(i.at)}\n   ${i.type} — ${i.detail}\n   ${i.actor} → ${i.target}`;
      });
      await ctx.alert.card({
        title: '🛡️ Incident Log',
        thumbUrl: thumbnail,
        body: `${box(`Inciden terakhir (${countIncidents()} tersimpan)`, lines)}`,
      });
      return true;
    }

    case 'security': {
      if (!isOwner) return alert.ownerAccesAlert(mess.owner);
      const stats = incidentStats(24);
      const bansAktif = listBans();
      const rincian = Object.entries(stats.per24)
        .map(([tipe, n]) => `${n}x ${tipe}`)
        .join(', ') || 'bersih';

      const lines = [
        `◉ Insiden 24 jam: ${stats.dalamWindow} (${rincian})`,
        `◉ Total tersimpan: ${stats.total} (cap 500)`,
        `◉ Ban aktif: ${bansAktif.length}`,
      ];
      for (const b of bansAktif.slice(0, 3)) {
        lines.push(`   🚫 ${b.jid} — ${b.reason} (oleh ${b.by})`);
      }
      if (bansAktif.length > 3) lines.push(`   …+${bansAktif.length - 3} lainnya (.banlist)`);
      lines.push('◉ Detail kejadian: .incidents');

      await ctx.alert.card({
        title: '🛡️ Security Overview',
        thumbUrl: thumbnail,
        body: box('Ringkasan Keamanan', lines),
      });
      return true;
    }

    default:
      return false;
  }
}