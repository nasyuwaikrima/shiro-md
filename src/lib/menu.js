// Renderer menu Shiro v4 — semua menu tampil sebagai carousel interaktif:
// .menu (kartu kategori + status), .menu <kategori> (halaman daftar fitur),
// dan .allmenu (semua kategori lengkap). Fallback teks tetap ada kalau
// server menolak carousel — dekorasi tidak boleh mematikan menu.

import { botName, thumbnail, website } from '../config.js';
import { runtime } from '../utils/message.js';
import { box, hms, bar as limitBar, styleContext } from './style.js';
import { state } from '../state.js';
import { msUntilLimitReset, LIMIT_MAX } from './users.js';
import {
  buildRegistry,
  pluginCommands,
  CATEGORY_META,
  CATEGORY_ALIAS,
} from './registry.js';
import { menuCardImage, sendCarousel } from './carousel.js';
import { createLogger } from '../infrastructure/logger/logger.js';

const log = createLogger('menu');

const FOOTER = '◇ ꜱʜɪʀᴏ ʙᴏᴛ ◇';
const PAGE_SIZE = 8;
const CATEGORY_ACCENT = {
  utama: '#a855f7',
  ekonomi: '#f59e0b',
  download: '#06b6d4',
  group: '#22c55e',
  tools: '#3b82f6',
  owner: '#ef4444',
  plugin: '#ec4899',
  tambahan: '#94a3b8',
};

function greetingByHour() {
  const hours = new Date().getHours();
  if (hours < 12) return 'Selamat pagi';
  if (hours < 15) return 'Selamat siang';
  if (hours < 18) return 'Selamat sore';
  return 'Selamat malam';
}

/** Penanda fitur: 🆕 baru · Ⓛ limit · Ⓟ premium. */
function marksOf(item) {
  return [item.baru ? '🆕' : '', item.limit ? 'Ⓛ' : '', item.prem ? 'Ⓟ' : '']
    .filter(Boolean)
    .join(' ');
}

function categoryEntries(reg, plg) {
  const out = [];
  for (const [cat, meta] of Object.entries(CATEGORY_META)) {
    const items = cat === 'plugin' ? plg : reg[cat] || [];
    if (!items.length) continue;
    out.push({ cat, meta, items });
  }
  return out;
}

function labelOf(meta) {
  return meta.label.replace(meta.icon, '').trim() || meta.label;
}

async function categoryHeader(cat, meta, subtitle, badge = '') {
  const image = await menuCardImage({
    icon: meta.icon,
    title: labelOf(meta),
    subtitle,
    accent: CATEGORY_ACCENT[cat] || '#a855f7',
    badge,
  });
  return image ? { image } : { image: { url: thumbnail } };
}

/** Ringkas penanda fitur yang dipakai di kategori (untuk legenda kartu). */
function markSummary(items) {
  const parts = [];
  if (items.some((it) => it.baru)) parts.push('🆕 baru');
  if (items.some((it) => it.limit)) parts.push('Ⓛ limit');
  if (items.some((it) => it.prem)) parts.push('Ⓟ premium');
  return parts.join(' · ');
}

function chunk(list, size) {
  const pages = [];
  for (let i = 0; i < list.length; i += size) {
    pages.push(list.slice(i, i + size));
  }
  return pages;
}

const tokensOf = (items) =>
  items.map((it) => `◉ .${it.cmd} ${marksOf(it)}`.trimEnd());

function packTokens(tokens, width) {
  const lines = [];
  for (const t of tokens) {
    const last = lines[lines.length - 1];
    if (last && last.length + t.length + 2 <= width) {
      lines[lines.length - 1] = `${last}  ${t}`;
    } else {
      lines.push(t);
    }
  }
  return lines;
}

/** Body kartu satu halaman kategori — dipadatkan kalau besar, tetap di bawah batas 1024. */
function categoryBody(label, tokens, info, legend) {
  const build = (ls) =>
    [box(label, ls), info, legend ? `Penanda: ${legend}` : null]
      .filter(Boolean)
      .join('\n\n');
  let lines = tokens;
  if (tokens.join('\n').length > 620) lines = packTokens(tokens, 52);
  const body = build(lines);
  return body.length >= 1000 ? build(packTokens(tokens, 90)) : body;
}

/**
 * Pecah kategori besar jadi beberapa halaman kartu — body kartu WhatsApp
 * dibatasi 1024, growth command tidak boleh mematahkan kartu. Greedy
 * prefix: ambil bagian terpanjang yang muat (guard 980 menyisakan ruang
 * suffix "hal p/n"), ulang sampai habis; halaman berisi satu item selalu muat.
 */
function splitCategoryPages(items, label, legend) {
  const info = `${items.length} fitur`;
  const pages = [];
  let rest = items;
  while (rest.length) {
    let take = rest.length;
    while (
      take > 1 &&
      categoryBody(label, tokensOf(rest.slice(0, take)), info, legend).length >= 980
    ) {
      take -= 1;
    }
    pages.push(rest.slice(0, take));
    rest = rest.slice(take);
  }
  return pages;
}

/**
 * .menu — kartu menu asli (SATU pesan interaktif): banner + status user +
 * info bot + satu tombol dropdown "Buka Menu" berisi semua command per
 * kategori (ketuk baris = command langsung jalan). Carousel hanya untuk
 * .allmenu — owner minta menu utama tetap satu kartu seperti semula.
 */
export async function renderMainMenu(ctx) {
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
            buttons: [{ type: 'single_select', title: '📂 Buka Menu', sections }],
          },
        },
        contextInfo: styleContext(),
      },
      { quoted: m },
    );
  } catch (err) {
    // Host thumbnail mati/404 — dekorasi tidak boleh membunuh command;
    // menu tetap sampai sebagai teks (fallback asli sebelum carousel).
    log.warn('menu interactive gagal, fallback teks', { error: err });
    return sock.sendMessage(
      m.chat,
      { text: body, contextInfo: styleContext() },
      { quoted: m },
    );
  }
}

/** .menu <kategori> — carousel halaman daftar fitur kategori. */
export async function renderCategory(ctx, raw) {
  const { sock, m, reply } = ctx;
  const cat = CATEGORY_ALIAS[raw] || raw;

  if (!CATEGORY_META[cat]) {
    return reply(`Kategori "${raw}" tidak ditemukan.\nKetik .menu untuk daftar kategori.`);
  }

  const reg = buildRegistry();
  const items = cat === 'plugin' ? await pluginCommands() : reg[cat] || [];
  if (!items.length) {
    return reply(`Kategori ${CATEGORY_META[cat].label} masih kosong.`);
  }

  const meta = CATEGORY_META[cat];
  const pages = chunk(items, PAGE_SIZE);
  const cards = [];
  for (let i = 0; i < pages.length; i++) {
    const lines = pages[i].map((it) => `◉ .${it.cmd} ${marksOf(it)}`.trimEnd());
    cards.push({
      header: await categoryHeader(
        cat,
        meta,
        `${pages.length > 1 ? `Halaman ${i + 1}/${pages.length} · ` : ''}${items.length} fitur`,
        `HAL ${i + 1}/${pages.length}`,
      ),
      body: `${box(meta.label, lines)}\n\nKeterangan: 🆕 baru · Ⓛ pakai limit · Ⓟ premium`,
      footer: `${meta.label} · ${i + 1}/${pages.length}`,
      buttons: [
        { type: 'quick_reply', id: '.menu', text: '🔙 Menu Utama' },
        { type: 'quick_reply', id: '.allmenu', text: '📋 Semua Menu' },
      ],
    });
  }

  const body =
    `Kategori *${meta.label}* — ${items.length} fitur` +
    (pages.length > 1 ? ` dalam ${pages.length} kartu.` : '.') +
    '\nGeser kartu untuk melihat semua fitur, ketuk tombol untuk navigasi.';

  const sent = await sendCarousel(sock, m.chat, {
    body,
    footer: FOOTER,
    cards,
    contextInfo: styleContext(),
    quoted: m,
  });
  if (sent) return sent;

  const teks = pages
    .map((page) => box(meta.label, page.map((it) => `◉ .${it.cmd} ${marksOf(it)}`.trimEnd())))
    .join('\n\n');
  log.warn('kategori carousel gagal, fallback teks');
  return sock.sendMessage(
    m.chat,
    {
      text: `${teks}\n\nKeterangan: 🆕 baru · Ⓛ pakai limit · Ⓟ premium`,
      contextInfo: styleContext(),
    },
    { quoted: m },
  );
}

/** .allmenu — carousel lengkap: kartu ringkasan + satu kartu per kategori. */
export async function renderAllMenu(ctx) {
  const { sock, m } = ctx;
  const reg = buildRegistry();
  const plg = await pluginCommands();
  const entries = categoryEntries(reg, plg);
  const total = entries.reduce((sum, e) => sum + e.items.length, 0);

  const overview = entries.map(
    ({ meta, items }, i) =>
      `◉ ${i + 1}. ${meta.label} — ${items.length} fitur`,
  );
  const introImage = await menuCardImage({
    icon: '🗂️',
    title: 'Semua Menu',
    subtitle: `${entries.length} kategori · ${total} fitur`,
    accent: '#a855f7',
    badge: 'ALL MENU',
  });

  const cards = [
    {
      header: introImage ? { image: introImage } : { image: { url: thumbnail } },
      body: `${box('Ringkasan Kategori', overview)}\n\n${box('Cara Pakai', [
        '◉ Geser kartu untuk lihat tiap kategori',
        '◉ Ketuk 📂 Detail untuk halaman fitur',
        '◉ Ketik .command untuk menjalankan fitur',
      ])}`,
      footer: `Semua Menu · ${total} fitur`,
      buttons: [
        { type: 'quick_reply', id: '.menu', text: '🏠 Menu Utama' },
        { type: 'quick_reply', id: '.fitur', text: '🧩 Total Fitur' },
      ],
    },
  ];

  for (let i = 0; i < entries.length; i++) {
    const { cat, meta, items } = entries[i];
    const legend = markSummary(items);
    const pages = splitCategoryPages(items, meta.label, legend);
    for (let p = 0; p < pages.length; p++) {
      const hal = pages.length > 1 ? ` · hal ${p + 1}/${pages.length}` : '';
      const info =
        `${items.length} fitur · kategori ${i + 1}/${entries.length}${hal}`;
      cards.push({
        header: await categoryHeader(
          cat,
          meta,
          `${items.length} fitur · ${i + 1}/${entries.length}${hal}`,
          `${items.length} FITUR`,
        ),
        body: categoryBody(meta.label, tokensOf(pages[p]), info, legend),
        footer: `${meta.label} · ${i + 1}/${entries.length}${hal}`,
        buttons: [
          { type: 'quick_reply', id: `.menu ${cat}`, text: `📂 Detail ${labelOf(meta)}` },
          { type: 'quick_reply', id: '.menu', text: '🏠 Menu Utama' },
        ],
      });
    }
  }

  const body = `📋 *Semua Menu* — ${entries.length} kategori, ${total} fitur.\nGeser kartu: kartu pertama ringkasan, kartu berikutnya seluruh fitur per kategori. Ketuk tombol untuk membuka detail atau kembali ke menu utama. ✦`;

  const sent = await sendCarousel(sock, m.chat, {
    body,
    footer: FOOTER,
    cards,
    contextInfo: styleContext(),
    quoted: m,
  });
  if (sent) return sent;

  const teks = entries
    .map(({ meta, items }) =>
      box(
        meta.label,
        items.map((it) => `◉ .${it.cmd} ${marksOf(it)}`.trimEnd()),
      ),
    )
    .join('\n\n');
  log.warn('allmenu carousel gagal, fallback teks');
  return sock.sendMessage(
    m.chat,
    {
      text: `📋 *Semua Menu* — ${entries.length} kategori, ${total} fitur.\n\n${teks}\n\nKeterangan: 🆕 baru · Ⓛ pakai limit · Ⓟ premium`,
      contextInfo: styleContext(),
    },
    { quoted: m },
  );
}
