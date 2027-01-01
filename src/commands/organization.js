// Command .org — kelola struktur komunitas Organization → Workspace →
// Groups (Pillar 03) langsung dari chat.
//
// Matriks akses (fail-closed — peran tidak dikenali = ditolak):
//   owner bot (isOwner)      : semua, semua organisasi
//   owner organisasi         : kelola org-nya (ws, grup, setorg/setws)
//   admin workspace          : daftar/lepaskan grup + config di ws-nya saja
//
// Referensi org/workspace menerima id penuh ATAU nama persis.
// Config berjenjang: grup > workspace > organisasi (paling spesifik menang).
// Antilink terpusat dieksekusi handler via getGroupConfig().

import {
  addGroup,
  addWorkspace,
  createOrganization,
  findOrganization,
  findWorkspace,
  getGroupConfig,
  isWorkspaceAdmin,
  listOrganizations,
  loadOrganization,
  moveGroup,
  removeGroup,
  resolveGroupOrg,
  roleInOrganization,
  updateGroupConfig,
  updateOrgConfig,
  updateOrgOwner,
  updateWorkspaceConfig,
} from '../lib/organization.js';
import { box } from '../lib/style.js';
import { hasEntitlement } from '../lib/subscription.js';
import { ensureShiroId, getShiroId, findByShiroId, parsePunishment } from '../lib/groups.js';
import { findNameByJid, findUserByRef } from '../lib/users.js';
import { isShiroUserId } from '../lib/shiro-ids.js';

const BANTUAN = [
  '🏢 *Kelola Organisasi*',
  '',
  '◉ .org daftar — organisasimu (owner bot: semua)',
  '◉ .org dashboard — pohon org + badge fitur aktif',
  '◉ .org buat <nama> — buat organisasi (maks 3 / nomor)',
  '◉ .org ws <org> <nama> — tambah workspace (owner org)',
  '◉ .org grup <ws> [grup] — daftarkan grup (di DM: ref grup wajib)',
  '◉ .org pindah <ws> [grup] — pindahkan grup (owner org)',
  '◉ .org lepas [grup] — lepaskan grup',
  '◉ .org info [grup] — struktur & peranmu',
  '◉ .org config [grup] — config efektif grup',
  '◉ .org set — daftar key & nilai config (set: .org set <key> <value>)',
  '◉ .org setws — config workspace (DM: .org setws <ws> <key> <value>)',
  '◉ .org setorg — config organisasi (DM: .org setorg <org> <key> <value>)',
  '◉ .org owner <org> <nomor|shiro-us-id> — transfer owner (owner bot)',
  '',
  'Ref grup: ID `shiro-grb-*` (lihat *.id* di grup) / JID / nama terdaftar.',
  'Config berjenjang: grup > workspace > organisasi. Key lengkap: .org set.',
];

const LEVEL = {
  set: { target: 'grup', label: 'grup ini', minRank: 1 },
  setws: { target: 'ws', label: 'semua grup di workspace ini', minRank: 2 },
  setorg: { target: 'org', label: 'semua grup di organisasi ini', minRank: 2 },
};

/** PN JID akun pengirim — utamakan hasil resolve LID dari handler. */
function pnJid(ctx) {
  if (ctx.senderPn) return ctx.senderPn;
  return `${String(ctx.senderNumber || '').replace(/\D/g, '')}@s.whatsapp.net`;
}

/** M19: label orang — nama pushname bila pernah terlihat, selain itu @digits. */
function labelOrang(jid) {
  const nama = findNameByJid(jid);
  const d = String(jid || '').replace(/\D/g, '');
  if (nama) return `*${nama}*${d ? ` (@${d})` : ''}`;
  return d ? `@${d}` : String(jid || '-');
}

/**
 * M19: resolve referensi grup — grup saat ini (bila di grup), ID
 * `shiro-grb-*`, JID mentah `@g.us`, atau nama persis grup terdaftar.
 * Null bila tidak ketemu.
 */
function resolveGrupRef(ctx, ref) {
  const r = String(ref || '').trim();
  if (!r) return ctx.isGroup ? ctx.m.chat : null;
  if (r.endsWith('@g.us')) return r;
  const byId = findByShiroId(r);
  if (byId) return byId;
  for (const org of listOrganizations()) {
    for (const ws of Object.values(org.workspaces || {})) {
      for (const [gid, g] of Object.entries(ws.groups || {})) {
        if (g.nama && g.nama === r) return gid;
      }
    }
  }
  return null;
}

/** Nama tampil grup: grup saat ini > nama terdaftar > shiro ID > JID. */
function namaGrup(ctx, gid) {
  if (ctx.isGroup && ctx.m.chat === gid) return ctx.groupName || gid;
  for (const org of listOrganizations()) {
    for (const ws of Object.values(org.workspaces || {})) {
      const g = ws.groups?.[gid];
      if (g?.nama) return g.nama;
    }
  }
  return getShiroId(gid) || gid;
}

/** 3 = owner bot, 2 = owner organisasi, 1 = admin ws, 0 = tanpa peran. */
function roleRank(ctx, orgId) {
  if (ctx.isOwner) return 3;
  const role = roleInOrganization(pnJid(ctx), orgId);
  return role === 'owner' ? 2 : role === 'ws-admin' ? 1 : 0;
}

/** ws-admin hanya boleh mengelola grup di workspace-nya sendiri. */
function adminWsCocok(ctx, loc) {
  if (roleRank(ctx, loc.orgId) >= 2) return true;
  const org = loadOrganization(loc.orgId);
  return org?.workspaces?.[loc.workspaceId]?.admin === pnJid(ctx);
}

async function tolak(ctx, pesan) {
  await ctx.reply(pesan);
  return true;
}

// M21: registry key config yang bisa di-set via .org set — satu sumber
// untuk bantuan & validasi. Key di luar registry ditolak (fail-closed)
// supaya tidak muncul config hantu yang tidak dibaca fitur mana pun.
const CONFIG_DOC = [
  { key: 'antilink', tipe: 'bool', nilai: 'on | off', contoh: 'on', ket: 'Hapus link grup WhatsApp dari non-admin' },
  { key: 'antilinkStrict', tipe: 'bool', nilai: 'on | off', contoh: 'on', ket: 'Antilink hapus semua tautan, bukan hanya link grup' },
  { key: 'antispam', tipe: 'bool', nilai: 'on | off', contoh: 'on', ket: 'Hapus pesan berulang (3x sama dalam 30 detik)' },
  { key: 'antiflood', tipe: 'bool', nilai: 'on | off', contoh: 'on', ket: 'Batas 8 pesan per 10 detik per member' },
  { key: 'punishment', tipe: 'punishment', nilai: 'warn:N mute:N kick:N', contoh: 'warn:1 mute:3 kick:5', ket: 'Ambang hukuman berdasar jumlah warning — mute:N = mute saat warning ke-N' },
  { key: 'customWelcome', tipe: 'teks', nilai: '<teks>', contoh: 'Selamat datang {user}!', ket: 'Pesan welcome — placeholder {user} {grup} {total}' },
  { key: 'customGoodbye', tipe: 'teks', nilai: '<teks>', contoh: 'Sampai jumpa {user}!', ket: 'Pesan goodbye — placeholder {user} {grup} {total}' },
  { key: 'rules', tipe: 'teks', nilai: '<teks>', contoh: '1. Dilarang spam 2. Dilarang link', ket: 'Peraturan grup — dikirim saat member baru masuk' },
  { key: 'quietStart', tipe: 'jam', nilai: '0-23', contoh: '22', ket: 'Jam mulai tenang — pasangan quietEnd' },
  { key: 'quietEnd', tipe: 'jam', nilai: '0-23', contoh: '6', ket: 'Jam selesai tenang — boleh lewat tengah malam (22-6)' },
];

// Key yang tidak di-set lewat .org set: strukturnya bersarang atau hanya
// dibaca dari basis groups.json — overlay organisasi tidak efektif.
const CONFIG_COMMAND = [
  { aliases: ['mediacontrol'], label: 'Kontrol media', cmd: '.mediacontrol <jenis> <all|admin|off>' },
  { aliases: ['wordfilter'], label: 'Filter kata terlarang', cmd: '.wordfilter on|off|add|del|list|clear' },
  { aliases: ['faq'], label: 'FAQ auto-reply', cmd: '.faq on|off|add|del|list|clear' },
  { aliases: ['katalog', 'produk'], label: 'Katalog produk', cmd: '.katalog add|del|list|clear' },
  { aliases: ['order', 'pesan'], label: 'Pesanan katalog', cmd: '.order <id> <jumlah> | list | done | cancel' },
  { aliases: ['absen', 'hadir'], label: 'Absensi event', cmd: '.absen buka|hadir|rekap|tutup' },
  { aliases: ['statistik', 'chatstats'], label: 'Statistik chat grup', cmd: '.statistik [1-30 hari]' },
  { aliases: ['wordcloud', 'wc'], label: 'Word cloud grup', cmd: '.wordcloud [1-30 hari]' },
  { aliases: ['laporan'], label: 'Laporan mingguan grup', cmd: '.laporan [1-30 hari]' },
  { aliases: ['form', 'formulir'], label: 'Formulir pendaftaran', cmd: '.form buat|isi|lihat|hasil|tutup|hapus' },
  { aliases: ['blacklist', 'sblacklist'], label: 'Blacklist bersama antar grup', cmd: '.blacklist on|off|add|del|cek|list' },
  { aliases: ['entrysecurity'], label: 'Keamanan member masuk', cmd: '.entrysecurity verification|restrict|cooldown|antiraid|threshold|window' },
  { aliases: ['smartmoderation'], label: 'Smart moderation', cmd: '.smartmod on|off|ai|escalate|threshold' },
  { aliases: ['locked'], label: 'Kunci config grup', cmd: '.grouplock on|off' },
  { aliases: ['botmode'], label: 'Mode bot (mutebot)', cmd: '.mutebot on|off' },
  { aliases: ['tier', 'premiumuntil'], label: 'Langganan grup (tier)', cmd: '.setgroupprem <durasi|perm> — owner bot' },
];

const BOOL_ON = /^(on|aktif|nyala|true)$/i;
const BOOL_OFF = /^(off|mati|false)$/i;

/**
 * M21: validasi nilai sesuai tipe key. `-` menghapus key (kembali ke
 * layer di bawahnya). Return { nilai } atau { error } berisi penjelasan
 * nilai yang valid — pesan error selalu membawa contoh.
 */
function validasiNilai(doc, tokens, prefix) {
  const raw = tokens.join(' ').trim();
  if (raw === '-') return { nilai: null };
  if (doc.tipe === 'punishment') {
    const parsed = parsePunishment(raw);
    return parsed
      ? { nilai: parsed }
      : {
          error:
            `Format punishment: *${doc.nilai}*\nContoh: ${prefix}${doc.key} ${doc.contoh}\n` +
            'Harus urut naik warn ≤ mute ≤ kick.',
        };
  }
  if (doc.tipe === 'bool') {
    if (BOOL_ON.test(raw)) return { nilai: true };
    if (BOOL_OFF.test(raw)) return { nilai: false };
    return {
      error: `Nilai *${doc.key}* harus ${doc.nilai}.\nContoh: ${prefix}${doc.key} on · Hapus: ${prefix}${doc.key} -`,
    };
  }
  if (doc.tipe === 'jam') {
    const n = Number(raw);
    if (/^\d{1,2}$/.test(raw) && Number.isInteger(n) && n >= 0 && n <= 23) return { nilai: n };
    return { error: `Nilai *${doc.key}* harus jam ${doc.nilai}.\nContoh: ${prefix}${doc.key} ${doc.contoh}` };
  }
  if (!raw) {
    return { error: `Nilai *${doc.key}* harus ${doc.nilai}.\nContoh: ${prefix}${doc.key} ${doc.contoh}` };
  }
  return { nilai: raw };
}

/** Bantuan per key — ditampilkan saat value tidak diisi. */
function bantuanKey(doc, prefix) {
  return [
    `Key *${doc.key}* — ${doc.ket}`,
    `Nilai: ${doc.nilai}`,
    `Contoh: ${prefix}${doc.key} ${doc.contoh}`,
    `Hapus key: ${prefix}${doc.key} -`,
  ].join('\n');
}

/** Bantuan lengkap .org set — daftar semua key + nilai + arah command khusus. */
function bantuanConfig(prefix) {
  return [
    '⚙️ *Config Organisasi*',
    `Format: ${prefix}<key> <value>`,
    `Contoh: ${prefix}antilink on`,
    '',
    '*Key & nilai yang tersedia:*',
    ...CONFIG_DOC.map((d) => `◉ *${d.key}* — ${d.nilai}\n   ${d.ket}`),
    '',
    `*Hapus key* (kembali ke layer di bawahnya): nilai \`-\` — contoh: ${prefix}antilink -`,
    '',
    '*Pengaturan lain lewat command khusus:*',
    ...CONFIG_COMMAND.map((c) => `◉ ${c.label}: ${c.cmd}`),
  ].join('\n');
}

function ringkasConfig(config) {
  const entri = Object.entries(config);
  if (!entri.length) return '(kosong)';
  return entri
    .map(([k, v]) => `◉ ${k}: ${v !== null && typeof v === 'object' ? JSON.stringify(v) : v}`)
    .join('\n');
}

async function daftar(ctx) {
  const semua = listOrganizations();
  const orgs = ctx.isOwner
    ? semua
    : semua.filter((o) => roleRank(ctx, o.id) > 0);
  if (!orgs.length) {
    await ctx.reply('Belum ada organisasi yang bisa kamu kelola.\nBuat baru: *.org buat <nama>*');
    return true;
  }

  const lines = orgs.map((org) => {
    const ws = Object.values(org.workspaces || {});
    const grup = ws.reduce((n, w) => n + Object.keys(w.groups || {}).length, 0);
    const wsList = ws.map((w) => `${w.id} «${w.nama}»`).join('\n   ') || '-';
    return `◉ *${org.nama}* (${org.id})\n   Owner: ${labelOrang(org.owner)}\n   Workspace:\n   ${wsList}\n   Grup: ${grup}`;
  });
  await ctx.reply(box('🏢 Organisasi', lines));
  return true;
}

/** Badge fitur aktif dari config efektif grup (sumber: berjenjang). */
function badgeFitur(gid) {
  const cfg = getGroupConfig(gid);
  const badge = [];
  if (cfg.antilink) badge.push('⚡antilink');
  if (cfg.customWelcome) badge.push('✍welcome');
  return badge.length ? `(${badge.join(', ')})` : '';
}

async function dashboard(ctx) {
  const semua = listOrganizations();
  const orgs = ctx.isOwner ? semua : semua.filter((o) => roleRank(ctx, o.id) > 0);
  if (!orgs.length) {
    await ctx.reply('Belum ada organisasi yang bisa kamu lihat.\nBuat: *.org buat <nama>*');
    return true;
  }

  let totalGrup = 0;
  const lines = orgs.map((org) => {
    const ws = Object.values(org.workspaces || {});
    const grupSemua = ws.flatMap((w) => Object.entries(w.groups || {}));
    totalGrup += grupSemua.length;
    const wsLines = ws
      .map((w) => {
        const grup = Object.entries(w.groups || {})
          .map(([gid, g]) => {
            // M19: SHIRO ID grup ikut tampil — bisa langsung dipakai
            // `.org set <id> ...` dari private chat.
            const sid = ensureShiroId(gid);
            return `      • ${g.nama}${sid ? ` \`${sid}\`` : ''} ${badgeFitur(gid)}`;
          })
          .join('\n');
        return `   ◦ ${w.nama} — ${Object.keys(w.groups || {}).length} grup\n${grup || '      (kosong)'}`;
      })
      .join('\n');
    return `◉ *${org.nama}* (${org.id})\n   Owner: ${labelOrang(org.owner)}\n   Config org: ${ringkasConfig(org.config || {})}\n${wsLines}`;
  });
  lines.push(`— ${orgs.length} organisasi • ${totalGrup} grup terdaftar —`);
  await ctx.reply(box('📊 Dashboard', lines));
  return true;
}

async function buat(ctx) {
  const nama = ctx.args.slice(1).join(' ').trim();
  if (!nama) {
    await ctx.reply('Format: *.org buat <nama>*\nContoh: .org buat Komunitas Shiro');
    return true;
  }
  if (!ctx.isOwner) {
    const milik = listOrganizations().filter((o) => o.owner === pnJid(ctx)).length;
    if (milik >= 3) {
      return tolak(ctx, 'Maksimal 3 organisasi per nomor.\nTransfer/hapus lewat owner bot: .developerbot');
    }
  }

  const org = createOrganization(nama, pnJid(ctx));
  if (!org) {
    await ctx.reply('Nama organisasi tidak boleh kosong.');
    return true;
  }
  await ctx.reply(
    `✅ Organisasi *${org.nama}* dibuat.\nID: \`${org.id}\`\nOwner: ${labelOrang(org.owner)}\n\nTambah workspace: *.org ws ${org.nama} <nama>*`,
  );
  return true;
}

async function tambahWs(ctx) {
  const org = findOrganization(ctx.args[1]);
  if (!org) {
    await ctx.reply(`Organisasi *${ctx.args[1] || ''}* tidak ditemukan. Cek: *.org daftar*`);
    return true;
  }
  if (roleRank(ctx, org.id) < 2) {
    return tolak(ctx, 'Hanya *owner organisasi* atau owner bot yang bisa menambah workspace.');
  }

  const nama = ctx.args.slice(2).join(' ').trim();
  if (!nama) {
    await ctx.reply(`Format: *.org ws <org> <nama>*\nContoh: .org ws ${org.nama} Regional`);
    return true;
  }

  const ws = addWorkspace(org.id, nama, pnJid(ctx));
  if (!ws) {
    await ctx.reply('Nama workspace tidak boleh kosong.');
    return true;
  }
  await ctx.reply(
    `✅ Workspace *${ws.nama}* ditambahkan ke *${org.nama}*.\nID: \`${ws.id}\`\n\n` +
      `Daftarkan grup: *.org grup ${ws.nama} <grup>*\n` +
      'ID grup (`shiro-grb-*`) didapat via *.id* di dalam grup — atau pakai JID lengkap.',
  );
  return true;
}

async function daftarkanGrup(ctx) {
  const temuan = findWorkspace(ctx.args[1]);
  if (!temuan) {
    await ctx.reply(`Workspace *${ctx.args[1] || ''}* tidak ditemukan.`);
    return true;
  }
  if (roleRank(ctx, temuan.org.id) === 0) {
    return tolak(ctx, 'Hanya owner bot, owner organisasi, atau admin workspace yang bisa mendaftarkan grup.');
  }
  if (roleRank(ctx, temuan.org.id) === 1 && !isWorkspaceAdmin(pnJid(ctx), temuan.ws.id)) {
    return tolak(ctx, 'Workspace itu di luar area admin kamu.');
  }

  // M19: jalan dari private chat juga — ref grup eksplisit (shiro-grb-*,
  // JID, atau nama terdaftar). Di dalam grup tanpa ref = grup ini.
  const ref = String(ctx.args[2] || '').trim();
  const gid = resolveGrupRef(ctx, ref);
  if (!gid) {
    await ctx.reply(
      ref
        ? `Referensi grup *${ref}* tidak ditemukan.\nCek ID (shiro-grb-*) / JID / nama terdaftar.`
        : 'Sebutkan grupnya: *.org grup <ws> <grup>*\nID grup (`shiro-grb-*`) didapat via *.id* di dalam grup — atau pakai JID lengkap.',
    );
    return true;
  }

  const sudah = resolveGroupOrg(gid);
  if (sudah) {
    await ctx.reply(
      `Grup *${namaGrup(ctx, gid)}* sudah terdaftar di *${sudah.orgNama}* / *${sudah.workspaceNama}*.\nPindahkan: *.org pindah <ws> ${ref || '<grup>'}* atau lepas dulu: *.org lepas ${ref || ''}*`,
    );
    return true;
  }

  // Nama grup: grup saat ini > metadata (DM) > ID/JID (fallback addGroup).
  let namaBaru = ctx.isGroup && ctx.m.chat === gid ? ctx.groupName : null;
  if (!namaBaru) {
    try {
      namaBaru = (await ctx.conn.groupMetadata(gid))?.subject || null;
    } catch {
      namaBaru = null;
    }
  }
  const shiroId = ensureShiroId(gid);
  const entry = addGroup(temuan.ws.id, gid, namaBaru || shiroId || gid);
  if (!entry) {
    await ctx.reply('Grup gagal didaftarkan.');
    return true;
  }
  await ctx.reply(
    `✅ Grup *${entry.nama}*${shiroId ? ` (\`${shiroId}\`)` : ''} masuk *${temuan.org.nama}* / *${temuan.ws.nama}*.\n\n` +
      `Config terpusat: *.org setorg antilink on* (semua grup) atau *.org set ${ref || (ctx.isGroup ? '' : '<grup> ')}antilink on* (grup ini saja)`,
  );
  return true;
}

async function pindahkanGrup(ctx) {
  // M19: DM boleh dengan ref eksplisit; di grup tanpa ref = grup ini.
  const ref = String(ctx.args[2] || '').trim();
  const gid = resolveGrupRef(ctx, ref);
  if (!gid) {
    await ctx.reply(
      ref
        ? `Referensi grup *${ref}* tidak ditemukan.`
        : 'Sebutkan grupnya: *.org pindah <ws> <grup>* (di DM ref wajib).',
    );
    return true;
  }
  const loc = resolveGroupOrg(gid);
  if (!loc) {
    await ctx.reply(`Grup *${namaGrup(ctx, gid)}* belum terdaftar di organisasi.`);
    return true;
  }
  if (roleRank(ctx, loc.orgId) < 2) {
    return tolak(ctx, 'Pindah workspace hanya untuk *owner organisasi* atau owner bot.');
  }

  const temuan = findWorkspace(ctx.args[1]);
  if (!temuan || temuan.org.id !== loc.orgId) {
    await ctx.reply(`Workspace *${ctx.args[1] || ''}* tidak ditemukan di organisasi ini.`);
    return true;
  }
  if (temuan.ws.id === loc.workspaceId) {
    await ctx.reply('Grup itu sudah berada di workspace ini.');
    return true;
  }

  const hasil = moveGroup(gid, temuan.ws.id);
  if (!hasil) {
    await ctx.reply('Gagal memindahkan grup.');
    return true;
  }
  await ctx.reply(
    `✅ Grup *${namaGrup(ctx, gid)}* pindah dari *${hasil.from.nama}* ke *${hasil.to.nama}*.\nConfig grup ikut pindah.`,
  );
  return true;
}

async function lepaskanGrup(ctx) {
  // M19: DM boleh dengan ref eksplisit; di grup tanpa ref = grup ini.
  const ref = String(ctx.args[1] || '').trim();
  const gid = resolveGrupRef(ctx, ref);
  if (!gid) {
    await ctx.reply(
      ref
        ? `Referensi grup *${ref}* tidak ditemukan.`
        : 'Sebutkan grupnya: *.org lepas <grup>* (di DM ref wajib).',
    );
    return true;
  }
  const loc = resolveGroupOrg(gid);
  if (!loc) {
    await ctx.reply(`Grup *${namaGrup(ctx, gid)}* tidak terdaftar di organisasi manapun.`);
    return true;
  }
  if (roleRank(ctx, loc.orgId) === 0 || !adminWsCocok(ctx, loc)) {
    return tolak(ctx, 'Hanya owner bot, owner organisasi, atau admin workspace-nya yang bisa melepas grup.');
  }

  removeGroup(gid);
  await ctx.reply(`✅ Grup *${namaGrup(ctx, gid)}* dilepaskan dari organisasi. Config organisasi tidak lagi berlaku di sana.`);
  return true;
}

async function info(ctx) {
  // M19: DM boleh dengan ref eksplisit; di grup tanpa ref = grup ini.
  const ref = String(ctx.args[1] || '').trim();
  const gid = resolveGrupRef(ctx, ref);
  if (!gid) {
    await ctx.reply(
      ref
        ? `Referensi grup *${ref}* tidak ditemukan.`
        : 'Sebutkan grupnya: *.org info <grup>* (di DM ref wajib — ID `shiro-grb-*` / JID / nama).',
    );
    return true;
  }
  const loc = resolveGroupOrg(gid);
  if (!loc) {
    await ctx.reply(`Grup *${namaGrup(ctx, gid)}* belum terdaftar di organisasi.\nDaftarkan: *.org grup <ws> <grup>*`);
    return true;
  }
  if (roleRank(ctx, loc.orgId) === 0) {
    return tolak(ctx, 'Struktur organisasi hanya tampil untuk owner bot, owner organisasi, atau admin workspace.');
  }

  const org = loadOrganization(loc.orgId);
  const ws = org?.workspaces?.[loc.workspaceId];
  const peran = ctx.isOwner ? 'owner bot' : roleInOrganization(pnJid(ctx), loc.orgId);
  const sid = getShiroId(gid);
  const lines = [
    `◉ Org: *${loc.orgNama}* (${loc.orgId})`,
    `◉ Workspace: *${loc.workspaceNama}*`,
    `◉ Grup: *${namaGrup(ctx, gid)}*${sid ? ` (\`${sid}\`)` : ''}`,
    `◉ Admin WS: ${ws?.admin ? labelOrang(ws.admin) : '-'}`,
    `◉ Peranmu: ${peran}`,
    `◉ Config org: ${ringkasConfig(org?.config || {})}`,
    `◉ Config ws: ${ringkasConfig(ws?.config || {})}`,
    `◉ Config grup: ${ringkasConfig(ws?.groups?.[gid]?.config || {})}`,
    `◉ Efektif: ${ringkasConfig(getGroupConfig(gid))}`,
  ];
  await ctx.reply(box('🏢 Struktur Grup', lines));
  return true;
}

async function configGrup(ctx) {
  // M19: DM boleh dengan ref eksplisit; di grup tanpa ref = grup ini.
  const ref = String(ctx.args[1] || '').trim();
  const gid = resolveGrupRef(ctx, ref);
  if (!gid) {
    await ctx.reply(
      ref
        ? `Referensi grup *${ref}* tidak ditemukan.`
        : 'Sebutkan grupnya: *.org config <grup>* (di DM ref wajib).',
    );
    return true;
  }
  const cfg = getGroupConfig(gid);
  await ctx.reply(
    box(
      '⚙️ Config Efektif',
      [
        `◉ Grup: *${namaGrup(ctx, gid)}*${getShiroId(gid) ? ` (\`${getShiroId(gid)}\`)` : ''}`,
        `◉ Sumber: ${resolveGroupOrg(gid) ? 'organisasi + groups.json' : 'groups.json'}`,
        `◉ tier: ${cfg.tier}`,
        `◉ antilink: ${cfg.antilink}`,
        `◉ customWelcome: ${cfg.customWelcome || '-'}`,
        ringkasConfig(
          Object.fromEntries(
            Object.entries(cfg).filter(([k]) => !['tier', 'antilink', 'customWelcome', 'premiumUntil', 'addedAt'].includes(k)),
          ),
        ),
      ],
    ),
  );
  return true;
}

async function setConfig(ctx, level) {
  const kind = LEVEL[level].target;
  const minRank = LEVEL[level].minRank;

  // M19: di dalam grup — format lama utuh (args mulai key). Di DM —
  // args mulai referensi scope (grup/ws/org), supaya semua config bisa
  // dikelola dari private chat.
  /** @type {string | null} */
  let target = null;
  /** @type {{ orgId: string, workspaceId: string | null, orgNama?: string, workspaceNama?: string } | null} */
  let loc = null;
  let key = '';
  let values = [];

  if (kind === 'grup') {
    if (ctx.isGroup) {
      target = ctx.m.chat;
      loc = resolveGroupOrg(target);
      key = String(ctx.args[1] || '').trim();
      values = ctx.args.slice(2);
    } else {
      const ref = String(ctx.args[1] || '').trim();
      target = resolveGrupRef(ctx, ref);
      if (!target) {
        await ctx.reply(
          ref
            ? `Referensi grup *${ref}* tidak ditemukan.`
            : 'Dari DM: *.org set <grup> <key> <value>*\nID grup (`shiro-grb-*`) didapat via *.id* di grup, atau pakai JID lengkap.',
        );
        return true;
      }
      loc = resolveGroupOrg(target);
      key = String(ctx.args[2] || '').trim();
      values = ctx.args.slice(3);
    }
  } else if (kind === 'ws') {
    if (ctx.isGroup) {
      loc = resolveGroupOrg(ctx.m.chat);
      target = loc?.workspaceId ?? null;
      key = String(ctx.args[1] || '').trim();
      values = ctx.args.slice(2);
    } else {
      const temuan = findWorkspace(ctx.args[1]);
      if (!temuan) {
        await ctx.reply(`Workspace *${ctx.args[1] || ''}* tidak ditemukan.\nDari DM: *.org setws <ws> <key> <value>*`);
        return true;
      }
      loc = { orgId: temuan.org.id, workspaceId: temuan.ws.id };
      target = temuan.ws.id;
      key = String(ctx.args[2] || '').trim();
      values = ctx.args.slice(3);
    }
  } else {
    if (ctx.isGroup) {
      loc = resolveGroupOrg(ctx.m.chat);
      target = loc?.orgId ?? null;
      key = String(ctx.args[1] || '').trim();
      values = ctx.args.slice(2);
    } else {
      const orgRef = findOrganization(ctx.args[1]);
      if (!orgRef) {
        await ctx.reply(`Organisasi *${ctx.args[1] || ''}* tidak ditemukan.\nDari DM: *.org setorg <org> <key> <value>*`);
        return true;
      }
      loc = { orgId: orgRef.id, workspaceId: null };
      target = orgRef.id;
      key = String(ctx.args[2] || '').trim();
      values = ctx.args.slice(3);
    }
  }

  if (!loc) {
    await ctx.reply(
      ctx.isGroup || kind !== 'grup'
        ? 'Grup belum terdaftar di organisasi — tidak ada config untuk diubah.\nDaftarkan: *.org grup <ws>*'
        : 'Grup itu belum terdaftar di organisasi — tidak ada config untuk diubah.\nDaftarkan: *.org grup <ws> <grup>*',
    );
    return true;
  }
  if (roleRank(ctx, loc.orgId) < minRank || !adminWsCocok(ctx, loc)) {
    return tolak(ctx, `Config *${LEVEL[level].label}* hanya untuk ${minRank >= 2 ? 'owner organisasi' : 'admin workspace / owner organisasi'}.`);
  }

  const hint = ctx.isGroup ? '' : kind === 'grup' ? '<grup> ' : kind === 'ws' ? '<ws> ' : '<org> ';
  const prefix = `.org ${level} ${hint}`;

  if (!key) {
    await ctx.reply(bantuanConfig(prefix));
    return true;
  }

  // M21: key dikenal lewat registry (case-insensitive; segment pertama
  // untuk notasi nested seperti mediaControl.image) — selain itu ditolak
  // supaya tidak ada config hantu yang tak dibaca fitur mana pun.
  const keyCek = key.split('.')[0].toLowerCase();
  const cmdKhusus = CONFIG_COMMAND.find((c) => c.aliases.includes(keyCek));
  if (cmdKhusus) {
    await ctx.reply(`Config *${key}* tidak diatur di sini — pakai command khusus:\n◉ ${cmdKhusus.cmd}`);
    return true;
  }
  const doc = CONFIG_DOC.find((d) => d.key.toLowerCase() === keyCek);
  if (!doc) {
    await ctx.reply(
      `Key config *${key}* tidak dikenal.\n` +
        `Key tersedia: ${CONFIG_DOC.map((d) => d.key).join(', ')}.\n` +
        `Bantuan lengkap: ${prefix.trim()} (tanpa argumen).`,
    );
    return true;
  }

  // M21: value kosong = bantuan key itu (bukan hapus diam-diam); hapus
  // eksplisit lewat nilai `-`.
  if (!values.length) {
    await ctx.reply(bantuanKey(doc, prefix));
    return true;
  }
  const valid = validasiNilai(doc, values, prefix);
  if (valid.error) {
    await ctx.reply(valid.error);
    return true;
  }

  const update =
    kind === 'org' ? updateOrgConfig : kind === 'ws' ? updateWorkspaceConfig : updateGroupConfig;

  const hasil = update(target, { [doc.key]: valid.nilai });
  if (hasil === null) {
    await ctx.reply('Gagal menyimpan config.');
    return true;
  }
  const label = ctx.isGroup || kind !== 'grup'
    ? LEVEL[level].label
    : `grup *${namaGrup(ctx, target)}*`;
  const ekor = ctx.isGroup
    ? `\n\n${ringkasConfig(getGroupConfig(ctx.m.chat))}`
    : kind === 'grup'
      ? `\n\n${ringkasConfig(getGroupConfig(target))}`
      : '';
  await ctx.reply(
    valid.nilai === null
      ? `✅ Config *${doc.key}* (${label}) dihapus — kembali ke layer di bawahnya.${ekor}`
      : `✅ Config *${doc.key}* (${label}) tersimpan.${ekor}`,
  );
  return true;
}

async function transferOwner(ctx) {
  if (!ctx.isOwner) {
    return tolak(ctx, 'Transfer owner organisasi hanya lewat owner bot.');
  }
  const org = findOrganization(ctx.args[1]);
  if (!org) {
    await ctx.reply(`Organisasi *${ctx.args[1] || ''}* tidak ditemukan. Cek: *.org daftar*`);
    return true;
  }
  const ref = String(ctx.args[2] || '').trim();
  let jidBaru = '';
  if (isShiroUserId(ref)) {
    // M19: SHIRO user ID → PN hasil resolve (u.pn) — bukan menebak
    // digit dari LID yang bukan nomor HP.
    const u = findUserByRef(ref);
    jidBaru = u?.pn || (String(u?.id || '').endsWith('@s.whatsapp.net') ? u.id : '');
    if (!jidBaru) {
      await ctx.reply(
        `User *${ref}* tidak ada di catatan Shiro (belum pernah kirim pesan/command).\nAlternatif: tulis nomor HP-nya langsung.`,
      );
      return true;
    }
  } else {
    const nomor = ref.replace(/\D/g, '');
    if (!nomor) {
      await ctx.reply(`Format: *.org owner <org> <nomor|shiro-us-id>*\nContoh: .org owner ${org.nama} 6281234567890`);
      return true;
    }
    jidBaru = nomor;
  }

  const baru = updateOrgOwner(org.id, jidBaru);
  await ctx.reply(
    `✅ Owner *${org.nama}* kini ${labelOrang(baru.owner)}.\nCatatan: peran admin workspace tidak berubah.`,
  );
  return true;
}

async function route(ctx, sub) {
  switch (sub) {
    case undefined:
    case '':
    case 'daftar':
    case 'list':
      return daftar(ctx);
    case 'dashboard':
    case 'dash':
      return dashboard(ctx);
    case 'buat':
      return buat(ctx);
    case 'ws':
      return tambahWs(ctx);
    case 'grup':
      return daftarkanGrup(ctx);
    case 'pindah':
      return pindahkanGrup(ctx);
    case 'lepas':
      return lepaskanGrup(ctx);
    case 'info':
      return info(ctx);
    case 'config':
      return configGrup(ctx);
    case 'set':
    case 'setws':
    case 'setorg':
      return setConfig(ctx, sub);
    case 'owner':
      return transferOwner(ctx);
    default:
      await ctx.reply(BANTUAN.join('\n'));
      return true;
  }
}

export async function handle(ctx) {
  // Switch case blok — registry menu membaca command dari pola `case 'x': {`.
  switch (ctx.command) {
    case 'org':
    case 'organisasi': {
      // Gate premium (kebijakan akses): fitur org khusus pelanggan SHIRO
      // aktif — free dibekukan (entitlement fail-closed saat langganan
      // habis). Owner bot bypass.
      if (
        !ctx.isOwner &&
        !hasEntitlement(ctx.senderPn || ctx.m.sender, 'orgAccess')
      ) {
        await ctx.alert.premiumAlert(
          'Fitur *organisasi* khusus pelanggan SHIRO aktif 💎\n' +
            'Ambil Trial 3 hari gratis: .claim',
        );
        return true;
      }
      return route(ctx, ctx.args[0]);
    }
    default:
      return false;
  }
}
