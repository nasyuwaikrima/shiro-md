// Verifikasi order manual (M5) — owner bot saja.
//
// Pelanggan membuat order lewat .subscribe/.renew (M4); owner cek bukti
// transfer lalu .subacc (aktivasi/perpanjangan) atau .subrej. Pelanggan
// diberi tahu langsung di chat subject (grup/PN) — gagal kirim tidak
// membatalkan aktivasi (status tetap tersimpan, .myplan tetap benar).

import {
  listOrders,
  approveOrder,
  rejectOrder,
  getOrder,
} from '../lib/billing.js';
import { getPlan } from '../lib/subscription-plan.js';
import { sisaWaktu } from '../lib/bans.js';
import { box } from '../lib/style.js';

const rp = (n) => `Rp ${Number(n || 0).toLocaleString('id-ID')}`;

function umurOrder(ts) {
  return sisaWaktu(ts) === 'kadaluarsa' ? 'baru saja' : sisaWaktu(ts);
}

async function daftarOrder(ctx) {
  const semua = ctx.args[0] === 'semua';
  const orders = listOrders(semua ? {} : { status: 'pending' }).slice(0, 15);
  if (!orders.length) {
    await ctx.reply(semua ? 'Belum ada order.' : 'Tidak ada order menunggu verifikasi.');
    return true;
  }
  const lines = orders.map((o) => {
    const p = getPlan(o.planId);
    return `◉ *${o.id}*\n  ${p?.name || o.planId} • ${o.type} • ${rp(o.amount)}\n  ${o.subjectId}${semua ? ` • ${o.status}` : ''}`;
  });
  await ctx.reply(
    box(semua ? '🧾 Semua Order' : '⏳ Order Menunggu Verifikasi', [
      ...lines,
      '',
      `Setujui: *.subacc <kode>*\nTolak: *.subrej <kode> <alasan>*`,
    ]),
  );
  return true;
}

/** Beri tahu pelanggan — gagal kirim tidak menggagalkan proses. */
async function kabari(ctx, subjectId, text) {
  try {
    await ctx.sock.sendMessage(subjectId, { text });
  } catch {
    // jid tidak valid /_privacy setting — status order tetap benar
  }
}

async function setujui(ctx) {
  const kode = ctx.args[0];
  if (!kode) {
    await ctx.reply('Format: *.subacc <kode-order>*\nDaftar: *.subs*');
    return true;
  }
  const order = getOrder(kode);
  if (!order) {
    await ctx.reply(`Order *${kode}* tidak ada.`);
    return true;
  }
  if (order.status !== 'pending') {
    await ctx.reply(`Order *${kode}* sudah *${order.status}* — tidak bisa diproses ulang.`);
    return true;
  }

  const hasil = approveOrder(kode, ctx.senderPn || 'owner');
  if (!hasil) {
    await ctx.reply(`Gagal memproses *${kode}* — cek log.`);
    return true;
  }

  const p = getPlan(hasil.order.planId);
  const sub = hasil.subscription;
  await ctx.reply(
    box(
      '✅ Order Disetujui',
      [
        `◉ ${hasil.order.id} — ${p?.name || hasil.order.planId}`,
        `◉ Subject: ${hasil.order.subjectId}`,
        `◉ Status: *${sub.status}*${sub.expiresAt ? `\n◉ Berakhir: ${sisaWaktu(sub.expiresAt)} lagi` : ''}`,
      ],
    ),
  );
  await kabari(
    ctx,
    hasil.order.subjectId,
    `✅ Pembayaran terverifikasi! Paket *${p?.name || hasil.order.planId}* kamu *${sub.status}*${sub.expiresAt ? ` — berakhir ${sisaWaktu(sub.expiresAt)} lagi` : ''}.\nCek: .myplan`,
  );
  return true;
}

async function tolak(ctx) {
  const kode = ctx.args[0];
  if (!kode) {
    await ctx.reply('Format: *.subrej <kode-order> <alasan>*\nDaftar: *.subs*');
    return true;
  }
  const alasan = ctx.args.slice(1).join(' ') || 'ditolak owner';
  const order = getOrder(kode);
  if (!order || order.status !== 'pending') {
    await ctx.reply(`Order *${kode}* tidak ada atau sudah diproses.`);
    return true;
  }

  const ditolak = rejectOrder(kode, ctx.senderPn || 'owner', alasan);
  if (!ditolak) {
    await ctx.reply(`Gagal menolak *${kode}*.`);
    return true;
  }
  await ctx.reply(`❌ Order *${kode}* ditolak: ${alasan}`);
  await kabari(
    ctx,
    ditolak.subjectId,
    `❌ Order *${ditolak.id}* ditolak owner: ${alasan}\nBisa minta ulang lewat .subscribe`,
  );
  return true;
}

export async function handle(ctx) {
  if (!ctx.isOwner) return false;
  switch (ctx.command) {
    case 'subs': {
      return daftarOrder(ctx);
    }
    case 'subacc': {
      return setujui(ctx);
    }
    case 'subrej': {
      return tolak(ctx);
    }
    default:
      return false;
  }
}
