// Command pelanggan Subscription Engine (M4) — etalase toko.
//
// UI: kartu interaktif + tombol quick_reply (ID tombol = command, tap =
// eksekusi) — bukan teks ketikan manual. Semua command di sini gratis &
// tanpa limit (kategori ekonomi). Pembayaran MVP manual: order PENDING
// diverifikasi owner (M5), gateway di ujung.

import { listPlans, getPlan } from '../lib/subscription-plan.js';
import { getActiveSubscription } from '../lib/subscription.js';
import {
  createOrder,
  findPendingOrder,
  cancelOrder,
} from '../lib/billing.js';
import { ALERT_THUMBS } from '../lib/alert.js';
import { sisaWaktu } from '../lib/bans.js';

const PREMIUM_THUMB = ALERT_THUMBS.premium;
const rp = (n) => `Rp ${Number(n || 0).toLocaleString('id-ID')}`;

/** Subject langganan: grup bila dijalankan di grup, else nomor pengirim. */
function subjectOf(ctx) {
  return ctx.isGroup
    ? { subjectType: 'group', subjectId: ctx.m.chat }
    : { subjectType: 'user', subjectId: ctx.senderPn || ctx.m.sender };
}

function tombolBeli(planAktif, extras = []) {
  const tombol = [];
  for (const p of listPlans()) {
    if (p.id === planAktif) continue;
    tombol.push({
      type: 'quick_reply',
      id: `.subscribe ${p.id}`,
      text: p.target === 'group' ? '👥 Grup Pro' : '🛒 Individual',
    });
  }
  return [...tombol, ...extras].slice(0, 3);
}

function ringkasPlan(p) {
  const benefit = Object.keys(p.entitlements)
    .map((k) => (k === 'dailyLimit' ? `limit ${p.entitlements[k]}/hari` : k))
    .join(', ');
  return `*${p.name}*\n${rp(p.price)} / ${p.durationDays} hari • ${p.target === 'group' ? 'untuk grup' : 'untuk nomor'}\n${benefit}`;
}

async function lihatPaket(ctx) {
  const id = ctx.args[0];
  if (!id) {
    await ctx.alert.card({
      title: '🛍️ Paket SHIRO',
      body: listPlans().map(ringkasPlan).join('\n\n'),
      thumbUrl: PREMIUM_THUMB,
      buttons: tombolBeli(null, [
        { type: 'quick_reply', id: '.myplan', text: '💎 Status Saya' },
      ]),
    });
    return true;
  }

  const p = getPlan(id);
  if (!p) {
    await ctx.alert.card({
      title: '⚠️ Paket Tidak Ditemukan',
      body: `*${id}* tidak ada di katalog. Ini yang tersedia:`,
      thumbUrl: PREMIUM_THUMB,
      buttons: tombolBeli(null),
    });
    return true;
  }

  await ctx.alert.card({
    title: p.name,
    body: [
      `◉ Harga: *${rp(p.price)}* / ${p.durationDays} hari`,
      `◉ Target: ${p.target === 'group' ? 'grup' : 'nomor pribadi'}`,
      `◉ Grace: ${p.graceDays} hari setelah habis`,
      ...Object.entries(p.entitlements).map(([k, v]) => `◉ ${k}: ${v}`),
    ].join('\n'),
    thumbUrl: PREMIUM_THUMB,
    buttons: [
      {
        type: 'quick_reply',
        id: `.subscribe ${p.id}`,
        text: p.target === 'group' ? '👥 Beli Grup' : '🛒 Beli Sekarang',
      },
      { type: 'quick_reply', id: '.plans', text: '🔙 Lihat Paket' },
    ],
  });
  return true;
}

async function kirimOrder(ctx, order) {
  const p = getPlan(order.planId);
  await ctx.alert.card({
    title: '🧾 Order Dibuat',
    body: [
      `Kode: *${order.id}*`,
      `Paket: ${p?.name || order.planId}`,
      `Nominal: *${rp(order.amount)}*`,
      ``,
      `Status: menunggu verifikasi owner. Selesaikan pembayaran, aku kabari begitu aktif.`,
    ].join('\n'),
    thumbUrl: PREMIUM_THUMB,
    buttons: [
      { type: 'quick_reply', id: '.myplan', text: '💎 Cek Status' },
      { type: 'quick_reply', id: '.subscribe batal', text: '❌ Batalkan' },
    ],
  });
}

async function subscribe(ctx) {
  const sub = subjectOf(ctx);
  const planId = ctx.args[0];

  if (!planId) {
    const aktif = getActiveSubscription(sub.subjectId);
    await ctx.alert.card({
      title: '🛍️ Mau Paket yang Mana?',
      body: listPlans().map(ringkasPlan).join('\n\n'),
      thumbUrl: PREMIUM_THUMB,
      buttons: tombolBeli(null, [
        { type: 'quick_reply', id: '.myplan', text: '💎 Status Saya' },
      ]),
    });
    return true;
  }

  if (planId === 'batal') {
    const pending = findPendingOrder(sub.subjectId);
    if (!pending) {
      await ctx.alert.card({
        title: 'ℹ️ Tidak Ada Order',
        body: 'Kamu tidak punya order yang menunggu verifikasi.',
        thumbUrl: PREMIUM_THUMB,
        buttons: [{ type: 'quick_reply', id: '.plans', text: '🛍️ Lihat Paket' }],
      });
      return true;
    }
    cancelOrder(pending.id, sub.subjectId);
    await ctx.alert.card({
      title: '✅ Order Dibatalkan',
      body: `Order *${pending.id}* dibatalkan. Kalau berubah pikiran, tinggal tap:`,
      thumbUrl: PREMIUM_THUMB,
      buttons: tombolBeli(pending.planId),
    });
    return true;
  }

  const pending = findPendingOrder(sub.subjectId);
  if (pending) {
    await ctx.alert.card({
      title: '⏳ Masih Ada Order',
      body: `Order *${pending.id}* (${pending.planId}) masih menunggu verifikasi owner.`,
      thumbUrl: PREMIUM_THUMB,
      buttons: [
        { type: 'quick_reply', id: '.myplan', text: '💎 Cek Status' },
        { type: 'quick_reply', id: '.subscribe batal', text: '❌ Batalkan' },
      ],
    });
    return true;
  }

  const type = getActiveSubscription(sub.subjectId) ? 'renew' : 'new';
  const order = createOrder({ ...sub, planId, type });
  if (!order) {
    const p = getPlan(planId);
    if (!p) {
      await lihatPaket(ctx);
      return true;
    }
    await ctx.alert.card({
      title: '⚠️ Belum Bisa',
      body:
        p.target === 'group'
          ? `Paket ini untuk grup — buka grupnya dulu, lalu tap tombol di bawah.`
          : `Order untuk paket *${p.name}* tidak bisa dibuat sekarang.`,
      thumbUrl: PREMIUM_THUMB,
      buttons: [{ type: 'quick_reply', id: '.plans', text: '🛍️ Lihat Paket' }],
    });
    return true;
  }

  await kirimOrder(ctx, order);
  return true;
}

async function myplan(ctx) {
  const sub = subjectOf(ctx);
  const active = getActiveSubscription(sub.subjectId);
  const pending = findPendingOrder(sub.subjectId);

  if (!active && !pending) {
    await ctx.alert.card({
      title: '💎 Belum Berlangganan',
      body: 'Kamu belum punya paket. Pilih dulu biar fiturnya kebuka:',
      thumbUrl: PREMIUM_THUMB,
      buttons: tombolBeli(null),
    });
    return true;
  }

  const lines = [];
  const tombol = [];
  if (active) {
    lines.push(`◉ Status: *${active.status}*`);
    lines.push(`◉ Paket: ${active.planId}`);
    lines.push(`◉ Berakhir: ${sisaWaktu(active.expiresAt)} lagi`);
    if (active.cancelAtPeriodEnd) lines.push('◉ Tidak diperpanjang (dibatalkan)');
    tombol.push({
      type: 'quick_reply',
      id: `.renew ${active.planId}`,
      text: '🔄 Perpanjang',
    });
  }
  if (pending) {
    lines.push(`◉ Order *${pending.id}* (${pending.type} ${pending.planId}) — menunggu verifikasi owner`);
    tombol.push({ type: 'quick_reply', id: '.subscribe batal', text: '❌ Batal Order' });
  }

  await ctx.alert.card({
    title: '💎 Langganan Kamu',
    body: lines.join('\n'),
    thumbUrl: PREMIUM_THUMB,
    buttons: [...tombol, { type: 'quick_reply', id: '.plans', text: '🛍️ Paket' }].slice(0, 3),
  });
  return true;
}

async function renew(ctx) {
  const sub = subjectOf(ctx);
  const p = getPlan(ctx.args[0]);
  if (!p) {
    const active = getActiveSubscription(sub.subjectId);
    await ctx.alert.card({
      title: '🔄 Perpanjang',
      body: active
        ? `Paketmu: *${active.planId}*. Tap tombol di bawah untuk minta perpanjang.`
        : 'Belum punya langganan aktif — pilih paket dulu:',
      thumbUrl: PREMIUM_THUMB,
      buttons: active
        ? [{ type: 'quick_reply', id: `.renew ${active.planId}`, text: '🔄 Perpanjang' }]
        : tombolBeli(null),
    });
    return true;
  }

  const order = createOrder({ ...sub, planId: p.id, type: 'renew' });
  if (!order) {
    const pending = findPendingOrder(sub.subjectId);
    await ctx.alert.card({
      title: pending ? '⏳ Order Masih Diproses' : 'ℹ️ Belum Berlangganan',
      body: pending
        ? `Order *${pending.id}* masih menunggu verifikasi owner.`
        : `Tidak ada langganan aktif untuk diperpanjang — ambil paketnya dulu.`,
      thumbUrl: PREMIUM_THUMB,
      buttons: pending
        ? [{ type: 'quick_reply', id: '.myplan', text: '💎 Cek Status' }]
        : [{ type: 'quick_reply', id: `.subscribe ${p.id}`, text: '🛒 Ambil Paket' }],
    });
    return true;
  }

  await ctx.alert.card({
    title: '🔄 Permintaan Perpanjang',
    body: [
      `Kode: *${order.id}*`,
      `Paket: ${p.name}`,
      `Nominal: *${rp(order.amount)}*`,
      ``,
      `Sisa masa aktif lama tetap berlaku — perpanjangan menumpuk di belakangnya.`,
    ].join('\n'),
    thumbUrl: PREMIUM_THUMB,
    buttons: [{ type: 'quick_reply', id: '.myplan', text: '💎 Cek Status' }],
  });
  return true;
}

export async function handle(ctx) {
  switch (ctx.command) {
    case 'plans': {
      return lihatPaket(ctx);
    }
    case 'subscribe':
    case 'beli': {
      return subscribe(ctx);
    }
    case 'myplan': {
      return myplan(ctx);
    }
    case 'renew': {
      return renew(ctx);
    }
    default:
      return false;
  }
}
