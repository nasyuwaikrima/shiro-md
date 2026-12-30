// Command pelanggan Subscription Engine (M4) — lihat paket, minta
// langganan, cek status, minta perpanjang.
//
// Akses: semua command di sini gratis & tanpa limit (kategori ekonomi) —
// ini etalase toko, bukan fitur kerja. Pembayaran MVP manual: order
// PENDING diverifikasi owner (M5), gateway di ujung.

import { listPlans, getPlan } from '../lib/subscription-plan.js';
import { getActiveSubscription } from '../lib/subscription.js';
import {
  createOrder,
  findPendingOrder,
  cancelOrder,
  ORDER_STATUS,
} from '../lib/billing.js';
import { sisaWaktu } from '../lib/bans.js';
import { box } from '../lib/style.js';

const rp = (n) => `Rp ${Number(n || 0).toLocaleString('id-ID')}`;

/** Subject langganan: grup bila dijalankan di grup, else nomor pengirim. */
function subjectOf(ctx) {
  return ctx.isGroup
    ? { subjectType: 'group', subjectId: ctx.m.chat }
    : { subjectType: 'user', subjectId: ctx.senderPn || ctx.m.sender };
}

function daftarPaket() {
  const lines = listPlans().map((p) => {
    const benefit = Object.keys(p.entitlements)
      .map((k) => (k === 'dailyLimit' ? `limit ${p.entitlements[k]}/hari` : k))
      .join(', ');
    return `◉ *${p.name}* (${p.id})\n  ${rp(p.price)} / ${p.durationDays} hari • ${p.target === 'group' ? 'untuk grup' : 'untuk nomor'}\n  Benefit: ${benefit}`;
  });
  return box(
    '🛍️ Paket SHIRO',
    [
      ...lines,
      '',
      `Minta langganan: *.subscribe <id-paket>*`,
      `Status langganan: *.myplan*`,
    ],
  );
}

async function lihatPaket(ctx) {
  const id = ctx.args[0];
  if (!id) {
    await ctx.reply(daftarPaket());
    return true;
  }
  const p = getPlan(id);
  if (!p) {
    await ctx.reply(`Paket *${id}* tidak ada.\n${daftarPaket()}`);
    return true;
  }
  const benefit = Object.entries(p.entitlements)
    .map(([k, v]) => `◉ ${k}: ${v}`)
    .join('\n');
  await ctx.reply(
    box(p.name, [
      `◉ Harga: ${rp(p.price)} / ${p.durationDays} hari`,
      `◉ Target: ${p.target === 'group' ? 'grup' : 'nomor pribadi'}`,
      `◉ Grace: ${p.graceDays} hari setelah habis`,
      benefit,
      '',
      `Minta: *.subscribe ${p.id}*`,
    ]),
  );
  return true;
}

async function subscribe(ctx) {
  const sub = subjectOf(ctx);
  const planId = ctx.args[0];
  if (!planId) {
    await ctx.reply(`Format: *.subscribe <id-paket>*\n${daftarPaket()}`);
    return true;
  }
  if (ctx.args[0] === 'batal') {
    const pending = findPendingOrder(sub.subjectId);
    if (!pending) {
      await ctx.reply('Tidak ada order yang menunggu verifikasi.');
      return true;
    }
    cancelOrder(pending.id, sub.subjectId);
    await ctx.reply(`Order *${pending.id}* dibatalkan.`);
    return true;
  }

  const pending = findPendingOrder(sub.subjectId);
  if (pending) {
    await ctx.reply(
      `Kamu masih punya order *${pending.id}* (${pending.planId}) menunggu verifikasi owner.\nBatal: *.subscribe batal*`,
    );
    return true;
  }

  const type = getActiveSubscription(sub.subjectId) ? 'renew' : 'new';
  const order = createOrder({ ...sub, planId, type });
  if (!order) {
    const plan = getPlan(planId);
    await ctx.reply(
      !plan
        ? `Paket *${planId}* tidak ada.\n${daftarPaket()}`
        : plan.target === 'group'
          ? `Paket ini untuk grup — jalankan *.subscribe ${planId}* di dalam grupnya.`
          : `Tidak bisa membuat order untuk paket *${planId}*.`,
    );
    return true;
  }

  const p = getPlan(order.planId);
  await ctx.reply(
    box(
      '🧾 Order Dibuat',
      [
        `◉ Kode: *${order.id}*`,
        `◉ Paket: ${p.name}`,
        `◉ Nominal: ${rp(order.amount)}`,
        `◉ Status: menunggu verifikasi owner`,
        '',
        `Selesaikan pembayaran lalu tunggu owner memverifikasi.\nCek status: *.myplan*`,
      ],
    ),
  );
  return true;
}

async function myplan(ctx) {
  const sub = subjectOf(ctx);
  const active = getActiveSubscription(sub.subjectId);
  const pending = findPendingOrder(sub.subjectId);

  if (!active && !pending) {
    await ctx.reply(`Belum langganan.\n${daftarPaket()}`);
    return true;
  }

  const lines = [];
  if (active) {
    lines.push(`◉ Status: *${active.status}*`);
    lines.push(`◉ Paket: ${active.planId}`);
    lines.push(`◉ Berakhir: ${sisaWaktu(active.expiresAt)} lagi`);
    if (active.cancelAtPeriodEnd) lines.push('◉ Tidak diperpanjang (dibatalkan)');
  }
  if (pending) {
    lines.push(`◉ Order *${pending.id}* (${pending.type} ${pending.planId}) — menunggu verifikasi owner`);
  }
  await ctx.reply(box('💎 Langganan Kamu', lines));
  return true;
}

async function renew(ctx) {
  const sub = subjectOf(ctx);
  const p = getPlan(ctx.args[0]);
  if (!p) {
    const active = getActiveSubscription(sub.subjectId);
    await ctx.reply(
      active
        ? `Format: *.renew ${active.planId}* — atau cek *.myplan*.`
        : `Belum punya langganan aktif — lihat *.plans*.`,
    );
    return true;
  }

  const order = createOrder({ ...sub, planId: p.id, type: 'renew' });
  if (!order) {
    const pending = findPendingOrder(sub.subjectId);
    await ctx.reply(
      pending
        ? `Masih ada order *${pending.id}* menunggu verifikasi owner — cek *.myplan*.`
        : `Tidak ada langganan aktif untuk diperpanjang — pakai *.subscribe ${p.id}*.`,
    );
    return true;
  }
  await ctx.reply(
    box(
      '🔄 Permintaan Perpanjang',
      [
        `◉ Kode: *${order.id}*`,
        `◉ Paket: ${p.name}`,
        `◉ Nominal: ${rp(order.amount)}`,
        `◉ Sisa masa aktif lama tetap berlaku — perpanjangan menumpuk di belakangnya.`,
        '',
        `Selesaikan pembayaran, owner akan verifikasi.`,
      ],
    ),
  );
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
