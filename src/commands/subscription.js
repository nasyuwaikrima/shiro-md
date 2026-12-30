// Command pelanggan Subscription Engine (M4) — etalase toko.
//
// UI: kartu interaktif + tombol quick_reply (ID tombol = command, tap =
// eksekusi). Katalog: Trial 3 hari (gratis, khusus pengguna baru, tinggal
// .claim — aktif langsung), Mingguan, Bulanan, Group Pro. Di grup tombol
// menampilkan paket grup; di chat pribadi paket user. Semua command di
// sini gratis & tanpa limit (kategori ekonomi).

import { listPlans, getPlan } from '../lib/subscription-plan.js';
import {
  getActiveSubscription,
  claimTrial,
  claimGroupTrial,
  GROUP_TRIAL_LIMIT,
} from '../lib/subscription.js';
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

function labelTombol(p) {
  if (p.trial && p.target === 'group') return '🎁 Trial Grup 7 Hari';
  if (p.trial) return '🎁 Trial 3 Hari';
  if (p.target === 'group') return '👥 Group Pro';
  if (p.durationDays <= 7) return '🛒 Mingguan';
  return '🛒 Bulanan';
}

/** Tombol paket sesuai konteks (grup → paket grup; pribadi → paket user). */
function tombolBeli(ctx, extras = []) {
  const target = ctx.isGroup ? 'group' : 'user';
  const tombol = listPlans()
    .filter((p) => p.target === target)
    .map((p) => ({
      type: 'quick_reply',
      id: p.trial ? '.claim' : `.subscribe ${p.id}`,
      text: labelTombol(p),
    }));
  // Di grup, trial user tetap tersedia via tombol ketiga (klaim per nomor).
  if (ctx.isGroup) {
    tombol.push({ type: 'quick_reply', id: '.claim', text: '🎁 Trial Grup 7 Hari' });
  }
  return [...tombol, ...extras].slice(0, 3);
}

function ringkasPlan(p) {
  const benefit = Object.keys(p.entitlements)
    .map((k) => (k === 'dailyLimit' ? `limit ${p.entitlements[k]}/hari` : k))
    .join(', ');
  return `*${p.name}*\n${p.trial ? 'GRATIS' : rp(p.price)} / ${p.durationDays} hari • ${p.target === 'group' ? 'untuk grup' : 'untuk nomor'}\n${benefit}`;
}

async function lihatPaket(ctx) {
  const id = ctx.args[0];
  if (!id) {
    const target = ctx.isGroup ? 'group' : 'user';
    const paket = listPlans().filter((p) => p.target === target);
    await ctx.alert.card({
      title: '🛍️ Paket SHIRO',
      body:
        paket.map(ringkasPlan).join('\n\n') +
        (target === 'user' ? '\n\n_paket grup: jalankan .plans di dalam grup_' : ''),
      thumbUrl: PREMIUM_THUMB,
      buttons: tombolBeli(ctx),
    });
    return true;
  }

  const p = getPlan(id);
  if (!p) {
    await ctx.alert.card({
      title: '⚠️ Paket Tidak Ditemukan',
      body: `*${id}* tidak ada di katalog. Ini yang tersedia:`,
      thumbUrl: PREMIUM_THUMB,
      buttons: tombolBeli(ctx),
    });
    return true;
  }

  await ctx.alert.card({
    title: p.name,
    body: [
      `◉ Harga: *${p.trial ? 'GRATIS' : rp(p.price)}* / ${p.durationDays} hari`,
      `◉ Target: ${p.target === 'group' ? 'grup' : 'nomor pribadi'}`,
      `◉ Grace: ${p.graceDays} hari setelah habis`,
      ...Object.entries(p.entitlements).map(([k, v]) => `◉ ${k}: ${v}`),
      ...(p.trial ? ['\n_Khusus pengguna baru — sekali klaim per nomor._'] : []),
    ].join('\n'),
    thumbUrl: PREMIUM_THUMB,
    buttons: p.trial
      ? [
          { type: 'quick_reply', id: '.claim', text: '🎁 Klaim Sekarang' },
          { type: 'quick_reply', id: '.plans', text: '🔙 Lihat Paket' },
        ]
      : [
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

async function klaim(ctx) {
  if (ctx.isGroup) return klaimGrup(ctx);

  const hasil = claimTrial({
    subjectType: 'user',
    subjectId: ctx.senderPn || ctx.m.sender,
  });

  if (hasil.ok) {
    const trial = getPlan(hasil.sub.planId);
    await ctx.alert.card({
      title: '🎁 Trial Aktif!',
      body: [
        `3 hari premium langsung jalan — limit ${trial?.entitlements.dailyLimit ?? 20} command/hari.`,
        `Berakhir: *${sisaWaktu(hasil.sub.expiresAt)}* lagi.`,
        ``,
        `Suka? Paket berikutnya tinggal tap:`,
      ].join('\n'),
      thumbUrl: PREMIUM_THUMB,
      buttons: [
        { type: 'quick_reply', id: '.myplan', text: '💎 Cek Status' },
        { type: 'quick_reply', id: '.plans', text: '🛍️ Lihat Paket' },
      ],
    });
    return true;
  }

  if (hasil.reason === 'aktif') {
    const aktif = getActiveSubscription(ctx.senderPn || ctx.m.sender);
    await ctx.alert.card({
      title: '💎 Sudah Punya Paket',
      body: `Langgananmu masih *${aktif?.status}* sampai ${aktif ? sisaWaktu(aktif.expiresAt) : '—'} lagi. Trial cuma untuk pengguna baru.`,
      thumbUrl: PREMIUM_THUMB,
      buttons: [{ type: 'quick_reply', id: '.myplan', text: '💎 Cek Status' }],
    });
    return true;
  }

  if (hasil.reason === 'pernah') {
    await ctx.alert.card({
      title: '🎁 Trial Sudah Dipakai',
      body: 'Trial cuma sekali per nomor. Lanjut ke paket reguler biar premium tetap jalan:',
      thumbUrl: PREMIUM_THUMB,
      buttons: tombolBeli(ctx),
    });
    return true;
  }

  await ctx.alert.card({
    title: 'ℹ️ Trial Tidak Tersedia',
    body: 'Paket trial tidak bisa diklaim sekarang.',
    thumbUrl: PREMIUM_THUMB,
    buttons: [{ type: 'quick_reply', id: '.plans', text: '🛍️ Lihat Paket' }],
  });
  return true;
}

/** Klaim trial Group Pro (7 hari) untuk grup ini — admin grup saja. */
async function klaimGrup(ctx) {
  if (!ctx.isAdmins && !ctx.isOwner) {
    await ctx.alert.card({
      title: '🛡️ Admin Grup Saja',
      body: 'Trial Group Pro mengaktifkan fitur untuk seluruh grup — keputusan admin.',
      thumbUrl: PREMIUM_THUMB,
      buttons: [{ type: 'quick_reply', id: '.plans', text: '🛍️ Lihat Paket' }],
    });
    return true;
  }

  const actorId = ctx.senderPn || ctx.m.sender;
  const hasil = claimGroupTrial({
    subjectType: 'group',
    subjectId: ctx.m.chat,
    actorId,
  });

  if (hasil.ok) {
    await ctx.alert.card({
      title: '🎁 Group Pro Trial Aktif!',
      body: [
        `7 hari Full Control untuk grup ini — berakhir *${sisaWaktu(hasil.sub.expiresAt)}* lagi.`,
        ``,
        `Fitur yang langsung kebuka:`,
        `◉ Mute member: *.mutebot on* — bot hanya nurut admin`,
        `◉ Antilink, welcome custom, jam tenang`,
        `◉ Grup premium penuh`,
      ].join('\n'),
      thumbUrl: PREMIUM_THUMB,
      buttons: [
        { type: 'quick_reply', id: '.mutebot on', text: '🔇 Mute Member' },
        { type: 'quick_reply', id: '.myplan', text: '💎 Cek Status' },
      ],
    });
    return true;
  }

  if (hasil.reason === 'aktif') {
    const aktif = getActiveSubscription(ctx.m.chat);
    await ctx.alert.card({
      title: '💎 Grup Ini Sudah Premium',
      body: `Langganan grup masih *${aktif?.status}* — tidak perlu trial.`,
      thumbUrl: PREMIUM_THUMB,
      buttons: [{ type: 'quick_reply', id: '.myplan', text: '💎 Cek Status' }],
    });
    return true;
  }

  if (hasil.reason === 'pernah') {
    await ctx.alert.card({
      title: '🎁 Trial Grup Sudah Dipakai',
      body: 'Trial Group Pro cuma sekali per grup. Lanjut ke Group Pro biar fitur tetap jalan:',
      thumbUrl: PREMIUM_THUMB,
      buttons: [{ type: 'quick_reply', id: '.subscribe group_monthly', text: '👥 Group Pro' }],
    });
    return true;
  }

  if (hasil.reason === 'cap') {
    await ctx.alert.card({
      title: '🎁 Batas Trial Tercapai',
      body: `Kamu sudah klaim trial untuk *${GROUP_TRIAL_LIMIT} grup* (batas maksimal). Grup lainnya lewat Group Pro:`,
      thumbUrl: PREMIUM_THUMB,
      buttons: [{ type: 'quick_reply', id: '.subscribe group_monthly', text: '👥 Group Pro' }],
    });
    return true;
  }

  await ctx.alert.card({
    title: 'ℹ️ Trial Tidak Tersedia',
    body: 'Trial grup tidak bisa diklaim sekarang.',
    thumbUrl: PREMIUM_THUMB,
    buttons: [{ type: 'quick_reply', id: '.plans', text: '🛍️ Lihat Paket' }],
  });
  return true;
}

async function subscribe(ctx) {
  const sub = subjectOf(ctx);
  const planId = ctx.args[0];

  if (!planId) {
    await ctx.alert.card({
      title: '🛍️ Mau Paket yang Mana?',
      body: listPlans()
        .filter((p) => p.target === (ctx.isGroup ? 'group' : 'user'))
        .map(ringkasPlan)
        .join('\n\n'),
      thumbUrl: PREMIUM_THUMB,
      buttons: tombolBeli(ctx),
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
      buttons: tombolBeli(ctx),
    });
    return true;
  }

  const p = getPlan(planId);
  if (p?.trial) {
    await ctx.alert.card({
      title: '🎁 Trial Tinggal Klaim',
      body: 'Paket trial gratis dan aktif seketika — tanpa verifikasi:',
      thumbUrl: PREMIUM_THUMB,
      buttons: [{ type: 'quick_reply', id: '.claim', text: '🎁 Klaim Sekarang' }],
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
  const order = createOrder({
    ...sub,
    planId,
    type,
    boughtBy: ctx.senderPn || ctx.m.sender,
  });
  if (!order) {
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
      body: 'Kamu belum punya paket. Trial 3 hari gratis buat pengguna baru — atau pilih paket:',
      thumbUrl: PREMIUM_THUMB,
      buttons: tombolBeli(ctx),
    });
    return true;
  }

  const lines = [];
  const tombol = [];
  if (active) {
    lines.push(`◉ Status: *${active.status}*`);
    lines.push(`◉ Paket: ${active.planId}`);
    lines.push(`◉ Berakhir: ${sisaWaktu(active.expiresAt)} lagi`);
    if (active.subjectType === 'group' && active.boughtBy) {
      lines.push(`◉ Premium untuk akun: *${active.boughtBy.split('@')[0]}*`);
    }
    if (active.cancelAtPeriodEnd) lines.push('◉ Tidak diperpanjang (dibatalkan)');
    if (!getPlan(active.planId)?.trial) {
      tombol.push({
        type: 'quick_reply',
        id: `.renew ${active.planId}`,
        text: '🔄 Perpanjang',
      });
    }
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
        : tombolBeli(ctx),
    });
    return true;
  }

  const order = createOrder({
    ...sub,
    planId: p.id,
    type: 'renew',
    boughtBy: ctx.senderPn || ctx.m.sender,
  });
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
    case 'claim':
    case 'klaim': {
      return klaim(ctx);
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
