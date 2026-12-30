// Command utama: menu (kategori + status user + info bot), ping, runtime,
// owner, saldo, info channel, fitur.

import { botName, thumbnail, owner, website, speedThumb } from '../config.js';
import { runtime } from '../utils/message.js';
import {
  styleContext,
  box,
  hms,
  bar as limitBar,
  speedBanner,
} from '../lib/style.js';
import { tanyaShiro, resetRiwayat } from '../lib/ai.js';
import { state } from '../state.js';
import { msUntilLimitReset, LIMIT_MAX } from '../lib/users.js';
import {
  buildRegistry,
  pluginCommands,
  CATEGORY_META,
  CATEGORY_ALIAS,
} from '../lib/registry.js';

function greetingByHour() {
  const hours = new Date().getHours();
  if (hours < 12) return 'Selamat pagi';
  if (hours < 15) return 'Selamat siang';
  if (hours < 18) return 'Selamat sore';
  return 'Selamat malam';
}

/** Uptime ringkas untuk kotak form banner .speed: "2h 15m 3s". */
function compactUptime(seconds) {
  const s = Math.max(0, Math.floor(seconds));
  const parts = [
    [Math.floor(s / 86400), 'd'],
    [Math.floor((s % 86400) / 3600), 'h'],
    [Math.floor((s % 3600) / 60), 'm'],
    [s % 60, 's'],
  ];
  const out = parts.filter(([v]) => v > 0).map(([v, u]) => `${v}${u}`);
  return out.length ? out.join(' ') : '0s';
}

/** Penanda fitur: 🆕 baru · Ⓛ limit · Ⓟ premium. */
function marksOf(item) {
  return [item.baru ? '🆕' : '', item.limit ? 'Ⓛ' : '', item.prem ? 'Ⓟ' : '']
    .filter(Boolean)
    .join(' ');
}

/**
 * .menu — interactiveMessage utuh (banner + caption kotak Shiro + ✦)
 * dengan SATU button list (single_select "Buka Menu"): sheet berisi
 * semua command per kategori; ketuk baris = command langsung jalan.
 * Tombol quick-reply berbaris pernah dianggap "kebanyakan" — ganti satu
 * button list, struktur pesan TETAP (owner: jangan rombak message-nya).
 *
 * Catatan docs Baileys: single_select tidak tampil di iPhone & WhatsApp
 * Web — Android aman.
 */
async function renderMainMenu(ctx) {
  const { sock, m, user, isOwner, isPremium, pushname } = ctx;
  const greeting = greetingByHour();

  const t0 = Date.now();
  const reg = buildRegistry();
  const plg = await pluginCommands();
  const speed = Date.now() - t0;

  const role = isOwner ? 'Owner' : isPremium ? 'Premium' : 'Free';
  const limitMax = user.limitMax ?? LIMIT_MAX;
  const cmdCount = Object.values(reg).reduce((a, b) => a + b.length, 0);
  const mode = state.self ? 'Self (hanya owner)' : 'Public';

  const infoLines = [
    `◉ Runtime : ${runtime(process.uptime())}`,
    `◉ Fitur   : ${cmdCount} command, ${plg.length} plugin`,
    `◉ Mode    : ${mode}`,
    `◉ Speed   : ±${speed} ms`,
  ];
  if (website) infoLines.push(`◉ Website : ${website}`);

  const body = `${greeting}, ${pushname}! ✦

${box('Status Kamu', [
  `◉ Role   : ${role}`,
  `◉ Saldo  : ${user.balance}`,
  `◉ Limit  : ${user.limit}/${limitMax} ${limitBar(user.limit, limitMax)}`,
  `◉ Reset  : ${hms(msUntilLimitReset())} lagi`,
])}

${box('Info Bot', infoLines)}

Semua command ada di sheet — ketuk tombol di bawah. ✦`;

  // Button list: section = kategori, baris = command primary (ketuk = jalan).
  const sections = [];
  for (const [cat, meta] of Object.entries(CATEGORY_META)) {
    const items = cat === 'plugin' ? plg : reg[cat] || [];
    if (!items.length) continue;
    sections.push({
      title: meta.label,
      rows: items.map((it) => ({
        id: `.${it.cmd}`,
        title: `.${it.cmd} ${marksOf(it)}`.trimEnd(),
      })),
    });
  }

  try {
    return await sock.sendMessage(
      m.chat,
      {
        interactive: {
          header: { image: { url: thumbnail } },
          body,
          footer: '◇ Shiro MD ◇',
          nativeFlow: {
            buttons: [
              { type: 'single_select', title: '📂 Buka Menu', sections },
            ],
          },
        },
        contextInfo: styleContext(),
      },
      { quoted: m },
    );
  } catch (err) {
    // Host thumbnail mati/404 (kejadian 29 Des: .menu → SYSTEM ERROR) —
    // dekorasi tidak boleh membunuh command; menu tetap sampai sebagai
    // teks + label, tanpa tombol.
    console.error('Menu interactive gagal, fallback teks:', err.message);
    return sock.sendMessage(
      m.chat,
      { text: body, contextInfo: styleContext() },
      { quoted: m },
    );
  }
}

/** .menu <kategori> — isi kategori + penanda fitur. */
async function renderCategory(ctx, raw) {
  const { sock, m, reply } = ctx;
  const cat = CATEGORY_ALIAS[raw] || raw;

  if (!CATEGORY_META[cat]) {
    return reply(
      `Kategori "${raw}" tidak ditemukan.\nKetik .menu untuk daftar kategori.`,
    );
  }

  const reg = buildRegistry();
  const items = cat === 'plugin' ? await pluginCommands() : reg[cat] || [];
  if (!items.length) {
    return reply(`Kategori ${CATEGORY_META[cat].label} masih kosong.`);
  }

  const meta = CATEGORY_META[cat];
  const body = `${box(
    meta.label,
    items.map((it) => `◉ .${it.cmd} ${marksOf(it)}`.trimEnd()),
  )}

Keterangan: 🆕 baru · Ⓛ pakai limit · Ⓟ premium
Ketik .command untuk memakai.`;

  await sock.sendMessage(
    m.chat,
    {
      interactive: {
        body,
        footer: '◇ Shiro MD ◇',
        nativeFlow: {
          buttons: [
            { type: 'quick_reply', id: '.menu', text: '🔙 Menu' },
            { type: 'quick_reply', id: '.allmenu', text: '📋 Semua' },
          ],
        },
      },
      contextInfo: styleContext(),
    },
    { quoted: m },
  );
  return true;
}

export async function handle(ctx) {
  const {
    m,
    sock,
    text,
    args,
    command,
    reply,
    user,
    isOwn,
    isOwner,
    isPremium,
    pushname,
    mess,
    groupName,
    alert,
  } = ctx;

  switch (command) {
    // ================= START / HELP =================
    case 'start':
    case 'help':
    case 'bantuan': {
      const greeting = greetingByHour();

      // Sapa pakai pushName, bukan @nomor — pengirim bisa berupa JID LID
      // (angka LID bukan nomor HP, jelek dirender) dan mention ke JID LID
      // dicurigai bikin pesan di-drop senyap oleh WhatsApp.
      const welcome = `
${greeting}, ${pushname}! ✦

Selamat datang di *${botName}*.

${box('Data Kamu', [
  `◉ Nama  : ${pushname}`,
  `◉ Limit : ${user.limit}`,
  `◉ Saldo : ${user.balance}`,
  `◉ Level : ${user.level}`,
])}

Ketik .menu untuk lihat semua fitur.
`.trim();

      const contextInfo = await styleContext({
        title: botName,
        body: 'Welcome message',
        thumbnailUrl: thumbnail,
      });

      try {
        await sock.sendMessage(
          m.chat,
          {
            interactive: {
              header: { image: { url: thumbnail } },
              body: welcome,
              footer: '◇ Shiro MD ◇',
              nativeFlow: {
                buttons: [
                  { type: 'quick_reply', id: '.menu', text: '📜 Menu' },
                  { type: 'quick_reply', id: '.allmenu', text: '🗒️ All Menu' },
                  { type: 'quick_reply', id: '.owner', text: '👑 Owner' },
                  { type: 'quick_reply', id: '.ping', text: '🏓 Ping' },
                ],
              },
            },
            contextInfo,
          },
          { quoted: m },
        );
      } catch (err) {
        // Header image gagal (host mati/network) — tetap balas dengan teks.
        console.error('Start interactive gagal, fallback teks:', err.message);
        await sock.sendMessage(
          m.chat,
          { text: welcome, contextInfo },
          { quoted: m },
        );
      }
      return true;
    }

    // ================= MENU =================
    case 'menu': {
      const category = (args[0] || '').toLowerCase();
      if (category) return renderCategory(ctx, category);
      return renderMainMenu(ctx);
    }

    // ================= ALL MENU (ringkas) =================
    case 'allmenu': {
      const reg = buildRegistry();
      const plg = await pluginCommands();

      const rows = [];
      for (const [cat, meta] of Object.entries(CATEGORY_META)) {
        const count = cat === 'plugin' ? plg.length : (reg[cat] || []).length;
        if (!count) continue;
        rows.push(`◉ ${meta.label}: ${count} fitur`);
      }

      const body = `${box('Semua Kategori', rows)}

Isi lengkapnya ada di sheet .menu — ketuk tombol "Buka Menu" di situ.
Atau ketik langsung per kategori: .menu download`;

      await sock.sendMessage(
        m.chat,
        { text: body, contextInfo: styleContext() },
        { quoted: m },
      );
      return true;
    }

    // ================= PING =================
    case 'ping':
    case 'speed':
    case 'pings': {
      const start = Date.now();
      await sock.sendMessage(m.chat, { text: '🏓 Testing speed...' }, { quoted: m });
      const ping = Date.now() - start;
      const uptimeRaw = process.uptime();
      const thumbUrl =
        (await speedBanner({
          ping: `${ping} ms`,
          uptime: compactUptime(uptimeRaw),
          node: process.version,
          platform: process.platform,
        })) || speedThumb;

      await alert.card({
        title: '⚡ Bot Speed',
        thumbUrl,
        body: box('Hasil', [
          `🏓 Ping: ${ping} ms`,
          `🕒 Uptime: ${runtime(uptimeRaw)}`,
          `🚀 Node: ${process.version}`,
          `🖥️ Platform: ${process.platform}`,
        ]),
      });
      return true;
    }

    // ================= RUNTIME =================
    case 'rt':
    case 'runtime':
    case 'uptime': {
      await alert.card({
        title: '🕒 Runtime',
        thumbUrl: thumbnail,
        body: box('Hasil', [`◉ Uptime : ${runtime(process.uptime())}`]),
      });
      return true;
    }

    // ================= TOTAL FITUR =================
    case 'fitur':
    case 'ttf':
    case 'totalfitur': {
      const reg = buildRegistry();
      const plg = await pluginCommands();
      const cmdCount = Object.values(reg).reduce((a, b) => a + b.length, 0);
      await alert.card({
        title: '🧩 Total Fitur',
        thumbUrl: thumbnail,
        body: box('Hasil', [
          `◉ CASE  : ${cmdCount}`,
          `◉ PLUGIN: ${plg.length}`,
          `◉ TOTAL : ${cmdCount + plg.length}`,
        ]),
      });
      return true;
    }

    // ================= OWNER =================
    case 'developerbot':
    case 'owner':
    case 'own':
    case 'dev': {
      await sock.sendContact(m.chat, owner, m);
      const contextInfo = await styleContext({
        title: '👑 OWNER',
        body: 'Kontak owner bot',
        thumbnailUrl: thumbnail,
      });
      await sock.sendMessage(
        m.chat,
        {
          text: `Hai ${pushname}, ini owner aku 👆 (kartu kontaknya di atas)`,
          contextInfo,
        },
        { quoted: m },
      );
      return true;
    }

    // ================= AI SHIRO =================
    case 'ai': {
      if (!text) {
        return reply(
          'Tanya apa ke Shiro?\nContoh:\n.ai jelaskan cara kerja kompresi gambar\n\nDi grup juga bisa: tag aku, contoh  @shiro apa itu tailwind',
        );
      }
      try {
        const jawaban = await tanyaShiro({
          chatId: m.chat,
          userText: text,
          pushname,
          groupName: groupName,
        });
        await reply(jawaban);
      } catch (err) {
        console.error('[ai] gagal:', err?.message || err);
        await reply('Aduh, otakku lagi nyetel ulang 🫠 Coba lagi sebentar ya!');
      }
      return true;
    }

    // Lupa konteks percakapan dengan AI di chat ini.
    case 'aireset': {
      resetRiwayat(m.chat);
      reply('🧹 Riwayat percakapan AI di chat ini sudah dibuang.');
      return true;
    }

    // ================= CEK ID CHANNEL =================
    case 'cekidch': {
      if (!text) {
        return reply(
          'Masukkan link channel.\nContoh:\n.cekidch https://whatsapp.com/channel/xxxx',
        );
      }

      // Ambil kode channel dari bentuk link apa pun (dengan/without query,
      // spasi, atau teks tambahan di belakangnya).
      const code = text.match(/channel\/([0-9A-Za-z_-]+)/)?.[1];
      if (!code) {
        return reply('Link channel tidak valid.\nContoh: https://whatsapp.com/channel/0029Vb...');
      }

      try {
        const res = await sock.newsletterMetadata('invite', code);
        if (!res) return reply('Channel tidak ditemukan atau private.');

        const teks = `
CHANNEL INFO

Nama : ${res.name}
JID  : ${res.id}
Subscribers : ${res.subscribers || '-'}
`;
        await reply(teks);
      } catch {
        await reply('Channel tidak ditemukan atau private.');
      }
      return true;
    }

    default:
      return false;
  }
}
