// Command ekonomi: saldo (profil lengkap), checkin harian, referral,
// game tebak. Reward mengikuti konstanta di lib/users.js & lib/games.js.

import { website, thumbnail } from '../config.js';
import {
  doCheckin,
  refCodeFor,
  claimReferral,
  findReferrer,
  REF_REWARD_REFERRER,
  REF_REWARD_CLAIMER,
  REF_CLAIM_WINDOW,
  msUntilLimitReset,
  expForNext,
  LIMIT_MAX,
  getLeaderboard,
  transferBalance,
  addLimitBonus,
  addBalance,
  addExp,
  getUser,
} from '../lib/users.js';
import {
  mulaiTebak,
  soalAktif,
  akhiriTebak,
  pasangTimer,
  GAME_DURATION,
} from '../lib/games.js';
import {
  mulaiFamily100,
  family100Aktif,
  akhiriFamily100,
  pasangTimerFamily100,
  cekJawabanFamily100,
  mulaiSusunkata,
  susunkataAktif,
  akhiriSusunkata,
  pasangTimerSusunkata,
  cekJawabanSusunkata,
  mulaiAsotika,
  asotikaAktif,
  akhiriAsotika,
  pasangTimerAsotika,
  cekJawabanAsotika,
} from '../lib/games-extra.js';
import {
  setBirthday,
  getBirthday,
  isBirthdayToday,
  startVote,
  castVote,
  closeVote,
  getActiveVote,
  hasVoted,
} from '../lib/engagement.js';
import { box, bar, hms, styleContext } from '../lib/style.js';
import { claimOperation } from '../lib/idempotency.js';
import { coinBalance, convertToSaldo, COIN_TO_SALDO, addCoins } from '../lib/coins.js';
import { recordIncident } from '../lib/incidents.js';

/** Alasan gagal klaim referral → pesan ramah. */
const REF_FAIL_TEXT = {
  format: 'Format kode salah. Kodenya bentuknya SHIRO-XXXX (contoh: SHIRO-A2B9).',
  'not-found': 'Kode referral tidak ditemukan. Cek lagi tulisannya.',
  self: 'Itu kode kamu sendiri 😅 — ajak orang lain saja!',
  claimed: 'Kamu sudah pernah klaim kode referral.',
  'too-old': `Klaim referral hanya untuk akun baru (daftar maksimal ${REF_CLAIM_WINDOW / 86400_000} hari).`,
};

export async function handle(ctx) {
  const { m, sock, command, args, reply, user, alert, sender } = ctx;

  switch (command) {
    // ================= SALDO / PROFIL =================
    case 'saldo': {
      const limitMax = user.limitMax ?? LIMIT_MAX;
      const expNext = expForNext(user.level);

      await alert.card({
        title: 'Saldo & Limit',
        thumbUrl: thumbnail,
        buttons: [
          { type: 'quick_reply', id: '.checkin', text: '🎁 Checkin' },
          { type: 'quick_reply', id: '.tebak', text: '🎮 Tebak' },
          { type: 'quick_reply', id: '.menu', text: '📜 Menu' },
        ],
        body: `${box('Akun Kamu', [
          `◉ Saldo  : ${user.balance}`,
          `◉ Level  : ${user.level} (exp ${user.exp}/${expNext} ${bar(user.exp, expNext)})`,
          `◉ Limit  : ${user.limit}/${limitMax} ${bar(user.limit, limitMax)}`,
          `◉ Reset  : ${hms(msUntilLimitReset())} lagi (00:00 WIB)`,
          `◉ Checkin: streak ${user.checkinStreak || 0} hari`,
          `◉ Referral: ${(user.refCount || 0)} orang berhasil aku ajak`,
          `◉ Tebak  : ${user.gameWins || 0}x menang`,
        ])}

Isi saldo & limit gratis: .checkin · .referral · main .tebak`,
      });
      return true;
    }

    // ================= CHECKIN HARIAN =================
    case 'checkin': {
      const res = doCheckin(m.sender);

      if (res.already) {
        return reply(
          `Kamu sudah checkin hari ini ✅\nStreak: *${user.checkinStreak} hari* — kembali besok biar streak tidak putus.`,
        );
      }

      const r = res.reward ?? { balance: 0, exp: 0, limit: 0 };
      const bonusTeks = r.limit ? ` dan *+${r.limit} limit*` : '';
      await alert.card({
        title: '🎁 Checkin',
        thumbUrl: thumbnail,
        body: `${box('Checkin Harian', [
          `◉ Streak : ${res.streak} hari ${res.streak > 1 ? '(nyambung terus 🔥)' : ''}`,
          `◉ Reward : +${r.balance} saldo, +${r.exp} exp${bonusTeks}`,
        ])}

Balik besok lagi — streak makin panjang, reward makin besar.`,
      });
      return true;
    }

    // ================= REFERRAL =================
    // Registry menemukan case dari pola "case 'nama'" yang diikuti kurung
    // buka — tanpa blok {}, .ref/.referral tidak muncul di menu.
    case 'ref':
    case 'referral': {
      return handleReferral(ctx);
    }

    // ================= GAME TEBAK =================
    case 'tebak': {
      const aktif = soalAktif(m.chat);
      if (aktif) {
        return reply(
          `Masih ada soal yang belum terjawab:\n\n"${aktif.question}"\n\nJawab langsung di chat ini (tanpa prefix).`,
        );
      }

      const sesi = mulaiTebak(m.chat);
      if (!sesi) return reply('Gagal mulai game, coba lagi.');

      await alert.card({
        title: '🎮 Tebak-Tebakan',
        thumbUrl: thumbnail,
        body: `${box('Tebak-Tebakan', [
          `◉ Soal   : ${sesi.question}`,
          `◉ Waktu  : ${GAME_DURATION / 1000} detik`,
          `◉ Reward : saldo acak + exp`,
        ])}

Jawab langsung di chat ini, siapa cepat dia dapat! ✦`,
      });

      // Timeout: sesi masih yang sama → ungkap jawaban.
      pasangTimer(m.chat, sesi, async () => {
        const sisa = soalAktif(m.chat);
        if (sisa?.id !== sesi.id) return;
        akhiriTebak(m.chat);
        await sock
          .sendMessage(
            m.chat,
            {
              text: `⏰ Waktu habis! Jawabannya: *${sesi.answerTeks}*\nKetik .tebak untuk main lagi.`,
              contextInfo: styleContext(),
            },
            { quoted: m },
          )
          .catch(() => {});
      });
      return true;
    }

    // ================= LEADERBOARD =================
    case 'top':
    case 'leaderboard':
    case 'lb': {
      const by = /level|exp/i.test(ctx.text || '') ? 'level' : 'balance';
      const rows = getLeaderboard(5, by);
      if (!rows.length) return reply('Belum ada data user untuk leaderboard.');

      const lines = rows.map((u, i) => {
        const name = String(u.id).split('@')[0];
        return `◉ ${i + 1}. ${name} — ${u.balance} saldo · Lv.${u.level}`;
      });

      await alert.card({
        title: `🏆 Leaderboard ${by === 'level' ? 'Level' : 'Saldo'}`,
        thumbUrl: thumbnail,
        buttons: [
          { type: 'quick_reply', id: '.saldo', text: '💳 Saldo' },
          { type: 'quick_reply', id: '.checkin', text: '🎁 Checkin' },
          { type: 'quick_reply', id: '.menu', text: '📜 Menu' },
        ],
        body: `${box('Top 5', lines)}\n\nLihat ranking level: .top level`,
      });
      return true;
    }

    // ================= TOKO COIN =================
    case 'shop':
    case 'toko': {
      return handleShop(ctx);
    }

    // ================= GACHA =================
    case 'gacha': {
      return handleGacha(ctx);
    }

    // ================= REPUTASI =================
    case 'rep':
    case 'reputasi':
    case 'reputation': {
      return handleReputation(ctx);
    }

    // ================= TRANSFER SALDO =================
    case 'tf':
    case 'transfer': {
      const amount = /^\d+$/.test(args[0] || '') ? Number(args[0]) : 0;
      if (!Number.isSafeInteger(amount) || amount <= 0) {
        return reply('Contoh: .tf 100 628xxx — atau reply pesan orangnya lalu ketik .tf 100');
      }

      let target = m.mentionedJid?.[0] || m.quoted?.sender || null;
      if (!target && args[1]) {
        let num = args[1].replace(/\D/g, '');
        if (num.startsWith('0')) num = `62${num.slice(1)}`;
        if (num.length >= 6) target = `${num}@s.whatsapp.net`;
      }
      if (!target) {
        return reply('Penerima tidak ditemukan. Tag, reply, atau tulis nomornya: .tf 100 628xxx');
      }

      // Idempotency: kunci per pesan (chatJid:messageId). Redelivery/replay
      // pesan yang sama setelah restart tidak boleh mengirim saldo dua kali.
      if (!claimOperation(`${m.chat}:${m.key?.id}`)) {
        return reply('Transfer ini sudah pernah diproses (pesan yang sama terkirim dua kali).');
      }

      const res = transferBalance(sender, target, amount);
      if (!res.ok) {
        const failText = {
          invalid: 'Jumlah transfer tidak valid.',
          self: 'Tidak bisa transfer ke diri sendiri.',
          insufficient: 'Saldo kamu tidak cukup untuk transfer ini.',
        };
        return reply(failText[res.reason] || 'Transfer gagal.');
      }

      await alert.card({
        title: '💸 Transfer Saldo',
        thumbUrl: thumbnail,
        buttons: [
          { type: 'quick_reply', id: '.saldo', text: '💳 Saldo' },
          { type: 'quick_reply', id: '.menu', text: '📜 Menu' },
        ],
        body: `${box('Transfer Berhasil', [
          `◉ Ke       : ${String(target).split('@')[0]}`,
          `◉ Jumlah   : ${amount} saldo`,
          `◉ Sisa kamu: ${res.balance} saldo`,
        ])}`,
      });
      return true;
    }

    // ================= GAME BARU =================

    case 'family100':
    case 'f100': {
      return handleFamily100(ctx);
    }

    case 'susunkata':
    case 'suskata': {
      return handleSusunkata(ctx);
    }

    case 'asotika':
    case 'emoji': {
      return handleAsotika(ctx);
    }

    // ================= BIRTHDAY =================

    case 'birthday':
    case 'ultah': {
      return handleBirthday(ctx);
    }

    // ================= VOTE =================

    case 'vote': {
      return handleVote(ctx);
    }

    case 'voteresult':
    case 'vresult': {
      return handleVoteResult(ctx);
    }

    default:
      return false;
  }
}

/** .referral (info+link) / .ref SHIRO-XXXX (klaim). */
async function handleReferral({ sender, user, text, reply, pushname, alert }) {
  const code = (text || '').trim().split(/\s+/)[0] || '';

  // ---- Klaim kode ----
  if (code) {
    const res = claimReferral(sender, code);
    if (!res.ok) {
      return reply(REF_FAIL_TEXT[res.reason] || 'Gagal klaim referral.');
    }

    return alert.card({
      title: '🎉 Referral',
      thumbUrl: thumbnail,
      body: `${box('Referral Berhasil', [
        `◉ Kamu    : +${REF_REWARD_CLAIMER.balance} saldo, +${REF_REWARD_CLAIMER.limit} limit`,
        `◉ Temanmu : +${REF_REWARD_REFERRER.balance} saldo, +${REF_REWARD_REFERRER.limit} limit`,
      ])}

Terima kasih sudah ikut ajak-ajak, ${pushname}! ✦`,
    });
  }

  // ---- Info referral sendiri ----
  const myCode = refCodeFor(sender);
  const link = `${website}/ref/${myCode}`;
  const joined = user.refBy
    ? 'Ya — kamu diundang teman, reward klaim sudah masuk.'
    : 'Belum. Klaim kode temanmu dengan:\n.ref SHIRO-XXXX';

  return alert.card({
    title: '🔗 Referral',
    thumbUrl: thumbnail,
    body: `${box('Ajak Teman, Dapat Reward', [
      `◉ Kode   : ${myCode}`,
      `◉ Link   : ${link}`,
      `◉ Berhasil mengajak: ${user.refCount || 0} orang`,
    ])}

Cara kerjanya:
1. Bagikan kode/link di atas ke teman.
2. Teman pakai bot, lalu kirim .ref ${myCode}
3. Berdua langsung dapat reward:
   +${REF_REWARD_CLAIMER.balance} saldo untuk teman, +${REF_REWARD_REFERRER.balance} untuk kamu — plus bonus limit.

Sudah pakai kode teman? ${joined}`,
  });
}

// ================= TOKO COIN =================

const SHOP_ITEMS = {
  limit5: { label: '+5 Limit', cost: 2, coins: 2, type: 'limit', amount: 5 },
  limit10: { label: '+10 Limit', cost: 4, coins: 4, type: 'limit', amount: 10 },
  saldo: { label: `${COIN_TO_SALDO} Saldo`, cost: 1, coins: 1, type: 'saldo', amount: COIN_TO_SALDO },
  exp: { label: '+50 Exp', cost: 3, coins: 3, type: 'exp', amount: 50 },
};

async function handleShop(ctx) {
  const { m, sock, args, reply, alert, user } = ctx;
  const sub = (args[0] || '').toLowerCase();
  const balance = coinBalance(m.sender);

  if (!sub) {
    const items = Object.entries(SHOP_ITEMS)
      .map(([id, item]) => `◉ ${item.label} — ${item.coins} coin (beli: .shop ${id})`)
      .join('\n');
    await alert.card({
      title: '🛒 Toko Coin',
      thumbUrl: thumbnail,
      body: `${box('Barang Tersedia', items.split('\n'))}

Coin kamu: *${balance}* | Konversi: 1 coin = ${COIN_TO_SALDO} saldo

Beli: .shop <item>
Cek saldo coin: .coin`,
    });
    return true;
  }

  const item = SHOP_ITEMS[sub];
  if (!item) {
    await reply(
      `Item tidak dikenal. Lihat: .shop\n\n` +
        Object.entries(SHOP_ITEMS)
          .map(([id, i]) => `◉ ${id}: ${i.label} (${i.coins} coin)`)
          .join('\n'),
    );
    return true;
  }

  if (balance < item.cost) {
    await reply(
      `Coin tidak cukup.\n◉ Coin kamu: *${balance}*\n◉ Butuh: *${item.cost}* coin\n\nDapat coin: checkin harian, gacha, referral.`,
    );
    return true;
  }

  // Konversi coin → saldo jika item adalah saldo
  let hasil;
  if (item.type === 'saldo') {
    hasil = convertToSaldo(m.sender, item.cost);
    if (!hasil) {
      await reply('Gagal mengkonversi. Coba lagi.');
      return true;
    }
    await reply(
      `✅ Pembelian berhasil!\n◉ +${item.amount} saldo\n◉ Saldo sekarang: *${hasil.saldo}*\n◉ -${item.cost} coin (sisa: ${coinBalance(m.sender)})`,
    );
    return true;
  }

  // Konversi untuk limit/exp: potong coin dulu via convertToSaldo
  hasil = convertToSaldo(m.sender, item.cost);
  if (!hasil) {
    await reply('Gagal memotong coin.');
    return true;
  }

  if (item.type === 'limit') {
    addLimitBonus(m.sender, item.amount);
  } else if (item.type === 'exp') {
    addExp(m.sender, item.amount);
  }

  await reply(
    `✅ Pembelian berhasil!\n◉ +${item.amount} ${item.type}\n◉ -${item.cost} coin (sisa: ${coinBalance(m.sender)})`,
  );
  return true;
}

// ================= GACHA =================

const GACHA_REWARDS = [
  { weight: 30, type: 'coin', min: 1, max: 2, label: '1-2 Coin' },
  { weight: 25, type: 'saldo', min: 100, max: 300, label: '100-300 Saldo' },
  { weight: 20, type: 'exp', min: 20, max: 50, label: '20-50 Exp' },
  { weight: 15, type: 'limit', min: 2, max: 5, label: '2-5 Limit' },
  { weight: 10, type: 'jackpot', min: 5, max: 10, label: '5-10 Coin (JACKPOT!)' },
];

const GACHA_COST = 3; // coin per gacha

async function handleGacha(ctx) {
  const { m, reply, alert } = ctx;
  const balance = coinBalance(m.sender);

  if (balance < GACHA_COST) {
    await reply(
      `Coin tidak cukup untuk gacha.\n◉ Coin kamu: *${balance}*\n◉ Butuh: *${GACHA_COST}* coin`,
    );
    return true;
  }

  // Potong coin untuk gacha
  const potong = convertToSaldo(m.sender, GACHA_COST);
  if (!potong) {
    await reply('Gagal memotong coin.');
    return true;
  }

  // Roll weighted random
  const totalWeight = GACHA_REWARDS.reduce((sum, r) => sum + r.weight, 0);
  let roll = Math.random() * totalWeight;
  let reward = GACHA_REWARDS[0];
  for (const r of GACHA_REWARDS) {
    roll -= r.weight;
    if (roll <= 0) {
      reward = r;
      break;
    }
  }

  const amount = Math.floor(Math.random() * (reward.max - reward.min + 1)) + reward.min;
  const isJackpot = reward.type === 'jackpot';
  const actualCoins = isJackpot ? amount : reward.type === 'coin' ? amount : 0;
  const actualSaldo = reward.type === 'saldo' ? amount : isJackpot ? amount * 100 : 0;
  const actualExp = reward.type === 'exp' ? amount : 0;
  const actualLimit = reward.type === 'limit' ? amount : 0;

  // Apply rewards
  if (actualCoins) addCoinsFromReward(m.sender, actualCoins);
  if (actualSaldo) addBalance(m.sender, actualSaldo);
  if (actualExp) addExp(m.sender, actualExp);
  if (actualLimit) addLimitBonus(m.sender, actualLimit);

  await alert.card({
    title: isJackpot ? '🎰 JACKPOT GACHA!' : '🎲 Gacha',
    thumbUrl: thumbnail,
    body: `${box('Hasil Gacha', [
      `◉ Reward: ${reward.label}`,
      `◉ Jumlah: ${amount}${reward.type === 'saldo' ? ' saldo' : reward.type === 'coin' ? ' coin' : reward.type === 'exp' ? ' exp' : ' limit'}`,
    ])}

${isJackpot ? '🎉 kamu beruntung! Hadiah besar!' : ''}Coba lagi: .gacha (${GACHA_COST} coin)`,
  });

  // Audit
  recordIncident({
    type: 'gacha',
    actor: m.sender,
    detail: `gacha: ${reward.label} (x${amount})`,
  });

  return true;
}

// Helper: tambah coin dari reward gacha (tanpa konversi)
function addCoinsFromReward(id, amount) {
  addCoins(id, amount, { source: 'gacha', note: 'reward gacha' });
}

// ================= GAME: FAMILY 100 =================

async function handleFamily100(ctx) {
  const { m, sock, reply, alert } = ctx;

  const aktif = family100Aktif(m.chat);
  if (aktif) {
    return reply(
      `Masih ada sesi Family 100!\n\n"${aktif.question}"\n\nJawaban sudah: ${aktif.answered.length}/${aktif.answers.length}\nJawab langsung di chat ini (tanpa prefix).`,
    );
  }

  const sesi = mulaiFamily100(m.chat);
  if (!sesi) return reply('Gagal mulai game, coba lagi.');

  await alert.card({
    title: '🎯 Family 100',
    thumbUrl: thumbnail,
    body: `${box('Family 100', [
      `◉ Soal   : ${sesi.question}`,
      `◉ Waktu  : ${90} detik`,
      `◉ Reward : 20 saldo per jawaban + bonus selesai`,
    ])}

Jawab langsung di chat ini, jawab benar dapat 20 saldo! ✦`,
  });

  pasangTimerFamily100(m.chat, sesi, async () => {
    const sisa = family100Aktif(m.chat);
    if (sisa?.id !== sesi.id) return;
    akhiriFamily100(m.chat);
    await sock
      .sendMessage(
        m.chat,
        {
          text: `⏰ Waktu habis!\nJawaban yang ditemukan: ${sesi.answered.length}/${sesi.answers.length}\nKetik .family100 untuk main lagi.`,
          contextInfo: styleContext(),
        },
        { quoted: m },
      )
      .catch(() => {});
  });

  return true;
}

// ================= GAME: SUSUNKATA =================

async function handleSusunkata(ctx) {
  const { m, sock, reply, alert } = ctx;

  const aktif = susunkataAktif(m.chat);
  if (aktif) {
    return reply(
      `Masih ada sesi Susunkata!\n\n"${aktif.question}"\n\nPetunjuk: ${aktif.hint}\nJawab langsung di chat ini (tanpa prefix).`,
    );
  }

  const sesi = mulaiSusunkata(m.chat);
  if (!sesi) return reply('Gagal mulai game, coba lagi.');

  await alert.card({
    title: '🔤 Susunkata',
    thumbUrl: thumbnail,
    body: `${box('Susunkata', [
      `◉ Soal   : ${sesi.question}`,
      `◉ Petunjuk: ${sesi.hint}`,
      `◉ Waktu  : 90 detik`,
      `◉ Reward : 150-250 saldo + 35 exp`,
    ])}

Susun huruf-hurufnya jadi kata yang benar! ✦`,
  });

  pasangTimerSusunkata(m.chat, sesi, async () => {
    const sisa = susunkataAktif(m.chat);
    if (sisa?.id !== sesi.id) return;
    akhiriSusunkata(m.chat);
    await sock
      .sendMessage(
        m.chat,
        {
          text: `⏰ Waktu habis!\nJawabannya: *${sesi.answer}*\nKetik .susunkata untuk main lagi.`,
          contextInfo: styleContext(),
        },
        { quoted: m },
      )
      .catch(() => {});
  });

  return true;
}

// ================= GAME: ASOTIKA =================

async function handleAsotika(ctx) {
  const { m, sock, reply, alert } = ctx;

  const aktif = asotikaAktif(m.chat);
  if (aktif) {
    return reply(
      `Masih ada sesi Asotika!\n\n${aktif.question}\n\nPetunjuk: ${aktif.hint}\nJawab langsung di chat ini (tanpa prefix).`,
    );
  }

  const sesi = mulaiAsotika(m.chat);
  if (!sesi) return reply('Gagal mulai game, coba lagi.');

  await alert.card({
    title: '🎭 Asotika',
    thumbUrl: thumbnail,
    body: `${box('Asotika (Tebak Emoji)', [
      `◉ soal   : ${sesi.question}`,
      `◉ Petunjuk: ${sesi.hint}`,
      `◉ Waktu  : 90 detik`,
      `◉ Reward : 180-300 saldo + 40 exp`,
    ])}

Tebak kata dari emoji di atas! ✦`,
  });

  pasangTimerAsotika(m.chat, sesi, async () => {
    const sisa = asotikaAktif(m.chat);
    if (sisa?.id !== sesi.id) return;
    akhiriAsotika(m.chat);
    await sock
      .sendMessage(
        m.chat,
        {
          text: `⏰ Waktu habis!\nJawabannya: *${sesi.answer}*\nKetik .asotika untuk main lagi.`,
          contextInfo: styleContext(),
        },
        { quoted: m },
      )
      .catch(() => {});
  });

  return true;
}

// ================= BIRTHDAY =================

async function handleBirthday(ctx) {
  const { m, reply, alert, user } = ctx;
  const sub = (ctx.args[0] || '').toLowerCase();

  if (!sub) {
    const bday = getBirthday(m.sender);
    if (!bday) {
      await alert.card({
        title: '🎂 Ulang Tahun',
        thumbUrl: thumbnail,
        body: `${box('Belum Diatur', [
          'Kamu belum set tanggal ulang tahun.',
          'Format: .birthday DD-MM',
          'Contoh: .birthday 25-12',
        ])}

Setelah diset, bot akan ingatkan saat hari-H!`,
      });
      return true;
    }

    const isToday = isBirthdayToday(m.sender);
    await reply(
      `🎂 Ulang tahunmu: *${bday.date}*\n${isToday ? '🎉 Selamat ulang tahun!' : 'Belum hari ini.'}`,
    );
    return true;
  }

  // Set birthday
  const match = sub.match(/^(\d{2})-(\d{2})$/);
  if (!match) {
    await reply('Format salah.\nContoh: .birthday 25-12 (tanggal-bulan)');
    return true;
  }

  const [, day, month] = match;
  const d = Number(day);
  const mth = Number(month);
  if (d < 1 || d > 31 || mth < 1 || mth > 12) {
    await reply('Tanggal tidak valid.\nContoh: .birthday 25-12');
    return true;
  }

  setBirthday(m.sender, `${day}-${month}`);
  await reply(
    `✅ Ulang tahun diset: *${day}-${month}*\nBot akan ingatkan saat hari-H! 🎂`,
  );
  return true;
}

// ================= VOTE =================

async function handleVote(ctx) {
  const { m, reply, alert, user } = ctx;

  // Cek vote aktif
  const aktif = getActiveVote(m.chat);
  if (aktif) {
    return reply(
      `Masih ada vote aktif!\n\n"${aktif.question}"\nKetik .voteresult untuk lihat hasil.`,
    );
  }

  // Format: .vote <pertanyaan> | <pilihan1> | <pilihan2> | ...
  const text = ctx.text || '';
  const parts = text.split('|').map((s) => s.trim()).filter(Boolean);
  
  if (parts.length < 3) {
    await reply(
      'Format: .vote <pertanyaan> | <pilihan1> | <pilihan2> | ...\nContoh: .vote Rapat? | Jumat | Sabtu',
    );
    return true;
  }

  const question = parts[0];
  const options = parts.slice(1, 6); // max 5 options

  const vote = startVote(m.chat, question, options, 120_000); // 2 menit

  await alert.card({
    title: '🗳️ Voting',
    thumbUrl: thumbnail,
    body: `${box('Vote Baru', [
      `◉ Pertanyaan: ${question}`,
      `◉ Pilihan  : ${options.length}`,
      `◉ Durasi  : 2 menit`,
    ])}

Cara vote: ketik nomor pilihan (1-${options.length})
${options.map((o, i) => `${i + 1}. ${o}`).join('\n')}`,
  });

  return true;
}

async function handleVoteResult(ctx) {
  const { m, reply } = ctx;
  const { getVoteResult } = await import('../lib/engagement.js');
  
  const vote = getVoteResult(m.chat);
  
  if (!vote) {
    return reply('Belum ada vote di chat ini.');
  }
  
  if (vote.status === 'active') {
    return reply(
      `Vote masih aktif!\n\n"${vote.question}"\nTunggu sampai vote selesai.`,
    );
  }

  const lines = vote.results
    .map((r, i) => `◉ ${i + 1}. ${r.text} — ${r.votes} suara`)
    .join('\n');

  await reply(
    `📊 Hasil Voting\n\n"${vote.question}"\n\n${lines}\n\nPemenang: ${vote.results[0]?.text || 'Tidak ada'}`,
  );
  return true;
}

// ================= REPUTASI =================

const REP_COST = 1; // coin per rep

async function handleReputation(ctx) {
  const { m, reply, alert, user } = ctx;
  const sub = (ctx.args[0] || '').toLowerCase();

  // Cek reputasi sendiri
  if (!sub) {
    const rep = user.reputation ?? 0;
    await alert.card({
      title: '⭐ Reputasi',
      thumbUrl: thumbnail,
      body: `${box('Reputasimu', [
        `◉ Reputasi: ${rep}`,
        `◉ Dibuat: ${new Date(user.createdAt || Date.now()).toLocaleDateString('id')}`,
      ])}

Cara dapat rep:
◉ .rep <tag> — kasih rep ke orang (1 coin)
◉ Terima rep otomatis saat di-mention orang`,
    });
    return true;
  }

  // Kasih rep ke orang lain
  const target = m.mentionedJid?.[0] || m.quoted?.sender || null;
  if (!target) {
    await reply('Tag atau reply pesan orangnya dulu.\nContoh: .rep @user');
    return true;
  }

  if (target === m.sender) {
    await reply('Tidak bisa kasih rep ke diri sendiri.');
    return true;
  }

  const balance = coinBalance(m.sender);
  if (balance < REP_COST) {
    await reply(`Coin tidak cukup.\n◉ Coin kamu: *${balance}*\n◉ Butuh: *${REP_COST}* coin`);
    return true;
  }

  const targetUser = getUser(target);
  if (!targetUser) {
    await reply('User target tidak ditemukan.');
    return true;
  }

  // Potong coin pengirim
  const potong = convertToSaldo(m.sender, REP_COST);
  if (!potong) {
    await reply('Gagal memotong coin.');
    return true;
  }

  // Tambah reputasi target
  targetUser.reputation = (targetUser.reputation ?? 0) + 1;
  targetUser.reputationAt = Date.now();

  await reply(
    `✅ Reputasi terkirim!\n◉ -${REP_COST} coin (kamu)\n◉ +1 rep → *${targetUser.reputation}* (${String(target).split('@')[0]})`,
  );

  // Audit
  recordIncident({
    type: 'reputation',
    actor: m.sender,
    target,
    detail: `rep +1 → ${targetUser.reputation}`,
  });

  return true;
}
