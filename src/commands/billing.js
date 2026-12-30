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
import { activateLegacy } from '../lib/subscription.js';
import { premiumJids } from '../lib/roster.js';
import { listLegacyPremiumGroups } from '../lib/groups.js';
import { ALERT_THUMBS, AlertMessage } from '../lib/alert.js';
import { sisaWaktu } from '../lib/bans.js';
import { box } from '../lib/style.js';

const PREMIUM_THUMB = ALERT_THUMBS.premium;
const rp = (n) => `Rp ${Number(n || 0).toLocaleString('id-ID')}`;

async function daftarOrder(ctx) {
  const semua = ctx.args[0] === 'semua';
  const orders = listOrders(semua ? {} : { status: 'pending' }).slice(0, 15);
  if (!orders.length) {
    await ctx.alert.card({
      title: semua ? '🧾 Semua Order' : '⏳ Order Menunggu Verifikasi',
      body: semua
        ? 'Belum ada order sama sekali.'
        : 'Tidak ada order yang menunggu. Santai dulu.',
      thumbUrl: PREMIUM_THUMB,
      buttons: [{ type: 'quick_reply', id: '.subs semua', text: '🧾 Semua' }],
    });
    return true;
  }

  const pending = orders.filter((o) => o.status === 'pending');
  const lines = orders.map((o) => {
    const p = getPlan(o.planId);
    return `◉ *${o.id}*\n  ${p?.name || o.planId} • ${o.type} • ${rp(o.amount)}\n  ${o.subjectId}${semua ? ` • ${o.status}` : ''}`;
  });
  // Tombol ACC maks 3 (batas tombol WhatsApp) — sisanya lewat .subacc manual.
  const tombol = pending
    .slice(0, 3)
    .map((o) => ({ type: 'quick_reply', id: `.subacc ${o.id}`, text: '✅ ACC' }));

  await ctx.alert.card({
    title: semua ? '🧾 Semua Order' : `⏳ ${pending.length} Order Menunggu`,
    body: lines.join('\n\n'),
    thumbUrl: PREMIUM_THUMB,
    buttons: [
      ...tombol,
      ...(pending.length === 0 || pending.length > 3
        ? [{ type: 'quick_reply', id: '.subs', text: '🔄 Refresh' }]
        : []),
    ].slice(0, 3),
  });
  return true;
}

/** Beri tahu pelanggan lewat kartu — gagal kirim tidak menggagalkan proses. */
async function kabari(ctx, subjectId, { title, body, buttons }) {
  try {
    await new AlertMessage(ctx.sock, null).card({
      title,
      body,
      chat: subjectId,
      quoted: null,
      thumbUrl: PREMIUM_THUMB,
      buttons,
    });
  } catch {
    // jid tidak valid / privacy setting — status order tetap benar
  }
}

async function setujui(ctx) {
  const kode = ctx.args[0];
  if (!kode) {
    await ctx.alert.card({
      title: '⚠️ Format Kurang',
      body: 'Tap order di daftar, atau pakai *.subacc <kode-order>*:',
      thumbUrl: PREMIUM_THUMB,
      buttons: [{ type: 'quick_reply', id: '.subs', text: '🧾 Daftar Order' }],
    });
    return true;
  }
  const order = getOrder(kode);
  if (!order) {
    await ctx.alert.card({
      title: 'ℹ️ Order Tidak Ditemukan',
      body: `Order *${kode}* tidak ada.`,
      thumbUrl: PREMIUM_THUMB,
      buttons: [{ type: 'quick_reply', id: '.subs', text: '🧾 Daftar Order' }],
    });
    return true;
  }
  if (order.status !== 'pending') {
    await ctx.alert.card({
      title: 'ℹ️ Sudah Diproses',
      body: `Order *${kode}* statusnya *${order.status}* — tidak bisa diproses ulang.`,
      thumbUrl: PREMIUM_THUMB,
      buttons: [{ type: 'quick_reply', id: '.subs', text: '🧾 Daftar Order' }],
    });
    return true;
  }

  const hasil = approveOrder(kode, ctx.senderPn || 'owner');
  if (!hasil) {
    await ctx.reply(`Gagal memproses *${kode}* — cek log.`);
    return true;
  }

  const p = getPlan(hasil.order.planId);
  const sub = hasil.subscription;
  await ctx.alert.card({
    title: '✅ Order Disetujui',
    body: [
      `◉ ${hasil.order.id} — ${p?.name || hasil.order.planId}`,
      `◉ Subject: ${hasil.order.subjectId}`,
      `◉ Status: *${sub.status}*${sub.expiresAt ? `\n◉ Berakhir: ${sisaWaktu(sub.expiresAt)} lagi` : ''}`,
    ].join('\n'),
    thumbUrl: PREMIUM_THUMB,
    buttons: [{ type: 'quick_reply', id: '.subs', text: '🧾 Order Lain' }],
  });
  await kabari(ctx, hasil.order.subjectId, {
    title: '✅ Pembayaran Terverifikasi',
    body: `Paket *${p?.name || hasil.order.planId}* kamu *${sub.status}*${sub.expiresAt ? ` — berakhir ${sisaWaktu(sub.expiresAt)} lagi.` : ''}`,
    buttons: [{ type: 'quick_reply', id: '.myplan', text: '💎 Cek Status' }],
  });
  return true;
}

async function tolak(ctx) {
  const kode = ctx.args[0];
  if (!kode) {
    await ctx.alert.card({
      title: '⚠️ Format Kurang',
      body: 'Pakai: *.subrej <kode-order> <alasan>* — daftar order lewat tombol:',
      thumbUrl: PREMIUM_THUMB,
      buttons: [{ type: 'quick_reply', id: '.subs', text: '🧾 Daftar Order' }],
    });
    return true;
  }
  const alasan = ctx.args.slice(1).join(' ') || 'ditolak owner';
  const order = getOrder(kode);
  if (!order || order.status !== 'pending') {
    await ctx.alert.card({
      title: 'ℹ️ Order Tidak Bisa Diproses',
      body: `Order *${kode}* tidak ada atau sudah diproses.`,
      thumbUrl: PREMIUM_THUMB,
      buttons: [{ type: 'quick_reply', id: '.subs', text: '🧾 Daftar Order' }],
    });
    return true;
  }

  const ditolak = rejectOrder(kode, ctx.senderPn || 'owner', alasan);
  if (!ditolak) {
    await ctx.reply(`Gagal menolak *${kode}*.`);
    return true;
  }
  await ctx.alert.card({
    title: '❌ Order Ditolak',
    body: `*${ditolak.id}* — ${alasan}`,
    thumbUrl: PREMIUM_THUMB,
    buttons: [{ type: 'quick_reply', id: '.subs', text: '🧾 Order Lain' }],
  });
  await kabari(ctx, ditolak.subjectId, {
    title: '❌ Order Ditolak',
    body: `Order *${ditolak.id}* ditolak: ${alasan}. Bisa minta ulang kapan saja.`,
    buttons: [{ type: 'quick_reply', id: '.plans', text: '🛍️ Lihat Paket' }],
  });
  return true;
}

/**
 * Migrasi premium legacy → subscription (M7), provenance legacy_migration.
 * - User premium.json (tanpa expiry) → individual_monthly, durasi argumen
 *   (default 30 hari, review owner).
 * - Grup tier premium groups.json → group_monthly, expiry = premiumUntil
 *   nyata; permanen → default durasi.
 * Idempotent: subject yang sudah punya sub aktif dilewati. Jalur legacy
 * tidak dimatikan — compatibility mode tetap jalan (M3).
 */
async function migrasi(ctx) {
  const days = Number.isInteger(Number(ctx.args[0])) && Number(ctx.args[0]) > 0
    ? Number(ctx.args[0])
    : null;

  let jadi = 0;
  let lewati = 0;
  for (const jid of premiumJids.get()) {
    const sub = activateLegacy({
      subjectType: 'user', subjectId: jid, planId: 'individual_monthly', days,
    });
    sub ? jadi++ : lewati++;
  }

  let grupJadi = 0;
  let grupLewati = 0;
  for (const g of listLegacyPremiumGroups()) {
    const sub = activateLegacy({
      subjectType: 'group',
      subjectId: g.id,
      planId: 'group_monthly',
      days,
      expiresAt: g.premiumUntil ?? undefined,
    });
    sub ? grupJadi++ : grupLewati++;
  }

  await ctx.reply(
    box(
      '🔁 Migrasi Premium Legacy',
      [
        `◉ User: ${jadi} dimigrasi, ${lewati} dilewati (sudah punya sub)`,
        `◉ Grup: ${grupJadi} dimigrasi, ${grupLewati} dilewati`,
        `◉ Durasi user premium.json: *${days ?? 30} hari* (tanpa expiry di file lama — review manual)`,
        '',
        `Jalur legacy belum dimatikan. Setelah yakin, kosongkan premium.json / turunkan tier grup manual.`,
      ],
    ),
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
    case 'submigrate': {
      return migrasi(ctx);
    }
    default:
      return false;
  }
}
