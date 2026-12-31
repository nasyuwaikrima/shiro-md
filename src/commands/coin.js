// Command SHIRO Coin — cek saldo coin, konversi ke saldo, grant manual.
//
// Akses: .coin & .convert untuk semua (ekonomi, gratis); .coinadd owner bot
// saja — sumber coin saat ini sengaja manual, payment gateway menyusul
// terakhir (ARCHITECTURE.md §10). Grant uang = aksi keamanan → incident log.

import { COIN_TO_SALDO, coinBalance, addCoins, convertToSaldo } from '../lib/coins.js';
import { recordIncident } from '../lib/incidents.js';
import { box } from '../lib/style.js';

function pnJid(ctx) {
  if (ctx.senderPn) return ctx.senderPn;
  return `${String(ctx.senderNumber || '').replace(/\D/g, '')}@s.whatsapp.net`;
}

async function statusCoin(ctx) {
  const balance = coinBalance(ctx.m.sender);
  await ctx.reply(
    box(
      '🪙 SHIRO Coin',
      [
        `◉ Coin kamu: *${balance}*`,
        `◉ Kurs: 1 coin = ${COIN_TO_SALDO} saldo`,
        `◉ Konversi: .convert <jumlah>`,
        `◉ Sumber coin saat ini: grant owner (.coinadd)`,
        `   Pembayaran otomatis menyusul.`,
      ],
    ),
  );
  return true;
}

async function konversi(ctx) {
  const amount = Number(ctx.args[0]);
  if (!Number.isInteger(amount) || amount <= 0) {
    await ctx.reply(`Format: *.convert <jumlah>*\nContoh: .convert 5 → +${5 * COIN_TO_SALDO} saldo`);
    return true;
  }

  const hasil = convertToSaldo(ctx.m.sender, amount);
  if (!hasil) {
    await ctx.reply(
      `Coin tidak cukup.\n◉ Coin kamu: *${coinBalance(ctx.m.sender)}*\n◉ Butuh: *${amount}* coin`,
    );
    return true;
  }
  await ctx.reply(
    `✅ Konversi berhasil!\n◉ -${hasil.coins} coin\n◉ +${hasil.saldoAdded} saldo\n◉ Saldo sekarang: *${hasil.saldo}*`,
  );
  return true;
}

async function grantOwner(ctx) {
  if (!ctx.isOwner) {
    await ctx.reply('Penambahan coin hanya lewat owner bot.');
    return true;
  }
  const target = `${String(ctx.args[0] || '').replace(/\D/g, '')}@s.whatsapp.net`;
  const amount = Number(ctx.args[1]);
  if (!ctx.args[0] || !Number.isInteger(amount) || amount <= 0) {
    await ctx.reply('Format: *.coinadd <nomor> <jumlah>*\nContoh: .coinadd 6281234567890 10');
    return true;
  }

  const hasil = addCoins(target, amount, {
    source: 'manual-owner',
    note: `oleh ${pnJid(ctx)}`,
  });
  if (!hasil) {
    await ctx.reply('Gagal menambah coin.');
    return true;
  }

  // Pergerakan uang wajib meninggalkan jejak — grant manual pun tercatat.
  recordIncident({
    type: 'coin-grant',
    actor: pnJid(ctx),
    target,
    detail: `${amount} coin (manual) → balance ${hasil.balance}`,
  });
  await ctx.reply(
    `✅ ${amount} coin dikirim ke *${target}*.\nBalance dia sekarang: *${hasil.balance}* coin.`,
  );
  return true;
}

export async function handle(ctx) {
  switch (ctx.command) {
    case 'coin': {
      return statusCoin(ctx);
    }
    case 'convert': {
      return konversi(ctx);
    }
    case 'coinadd': {
      return grantOwner(ctx);
    }
    default:
      return false;
  }
}
