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

const BANTUAN = [
  '🏢 *Kelola Organisasi*',
  '',
  '◉ .org daftar — organisasimu (owner bot: semua)',
  '◉ .org dashboard — pohon org + badge fitur aktif',
  '◉ .org buat <nama> — buat organisasi (maks 3 / nomor)',
  '◉ .org ws <org> <nama> — tambah workspace (owner org)',
  '◉ .org grup <ws> — daftarkan grup ini (admin ws / owner org)',
  '◉ .org pindah <ws> — pindahkan grup ini (owner org)',
  '◉ .org lepas — lepaskan grup ini',
  '◉ .org info — struktur & peranmu',
  '◉ .org config — config efektif grup ini',
  '◉ .org set <key> <value> — config grup ini (kosong = hapus)',
  '◉ .org setws <key> <value> — semua grup di workspace (owner org)',
  '◉ .org setorg <key> <value> — semua grup di organisasi (owner org)',
  '◉ .org owner <org> <nomor> — transfer owner (owner bot)',
  '',
  'Config berjenjang: grup > workspace > organisasi. Nilai: on/off, angka, teks.',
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

/** on/off → boolean, angka → number, kosong → null (hapus key). */
function parseValue(tokens) {
  const raw = tokens.join(' ').trim();
  if (/^(on|aktif|nyala)$/i.test(raw)) return true;
  if (/^(off|mati)$/i.test(raw)) return false;
  if (/^-?\d+$/.test(raw)) return parseInt(raw, 10);
  return raw || null;
}

function ringkasConfig(config) {
  const entri = Object.entries(config);
  if (!entri.length) return '(kosong)';
  return entri.map(([k, v]) => `◉ ${k}: ${v}`).join('\n');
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
    return `◉ *${org.nama}* (${org.id})\n   Owner: ${org.owner}\n   Workspace:\n   ${wsList}\n   Grup: ${grup}`;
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
          .map(([gid, g]) => `      • ${g.nama} ${badgeFitur(gid)}`)
          .join('\n');
        return `   ◦ ${w.nama} — ${Object.keys(w.groups || {}).length} grup\n${grup || '      (kosong)'}`;
      })
      .join('\n');
    return `◉ *${org.nama}* (${org.id})\n   Owner: ${org.owner}\n   Config org: ${ringkasConfig(org.config || {})}\n${wsLines}`;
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
    `✅ Organisasi *${org.nama}* dibuat.\nID: \`${org.id}\`\nOwner: ${org.owner}\n\nTambah workspace: *.org ws ${org.nama} <nama>*`,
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
    `✅ Workspace *${ws.nama}* ditambahkan ke *${org.nama}*.\nID: \`${ws.id}\`\n\nDaftarkan grup ini: *.org grup ${ws.nama}*`,
  );
  return true;
}

async function daftarkanGrup(ctx) {
  if (!ctx.isGroup) {
    await ctx.reply('Command ini jalan di dalam grup.');
    return true;
  }

  const sudah = resolveGroupOrg(ctx.m.chat);
  if (sudah) {
    await ctx.reply(
      `Grup ini sudah terdaftar di *${sudah.orgNama}* / *${sudah.workspaceNama}*.\nPindahkan: *.org lepas* dulu.`,
    );
    return true;
  }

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

  const entry = addGroup(temuan.ws.id, ctx.m.chat, ctx.groupName);
  if (!entry) {
    await ctx.reply('Grup gagal didaftarkan.');
    return true;
  }
  await ctx.reply(
    `✅ Grup *${ctx.groupName}* masuk *${temuan.org.nama}* / *${temuan.ws.nama}*.\n\nConfig terpusat: *.org setorg antilink on* (semua grup) atau *.org set antilink on* (grup ini saja)`,
  );
  return true;
}

async function pindahkanGrup(ctx) {
  if (!ctx.isGroup) {
    await ctx.reply('Command ini jalan di dalam grup.');
    return true;
  }
  const loc = resolveGroupOrg(ctx.m.chat);
  if (!loc) {
    await ctx.reply('Grup ini belum terdaftar di organisasi.');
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
    await ctx.reply('Grup ini sudah berada di workspace itu.');
    return true;
  }

  const hasil = moveGroup(ctx.m.chat, temuan.ws.id);
  if (!hasil) {
    await ctx.reply('Gagal memindahkan grup.');
    return true;
  }
  await ctx.reply(
    `✅ Grup *${ctx.groupName}* pindah dari *${hasil.from.nama}* ke *${hasil.to.nama}*.\nConfig grup ikut pindah.`,
  );
  return true;
}

async function lepaskanGrup(ctx) {
  if (!ctx.isGroup) {
    await ctx.reply('Command ini jalan di dalam grup.');
    return true;
  }
  const loc = resolveGroupOrg(ctx.m.chat);
  if (!loc) {
    await ctx.reply('Grup ini tidak terdaftar di organisasi manapun.');
    return true;
  }
  if (roleRank(ctx, loc.orgId) === 0 || !adminWsCocok(ctx, loc)) {
    return tolak(ctx, 'Hanya owner bot, owner organisasi, atau admin workspace-nya yang bisa melepas grup.');
  }

  removeGroup(ctx.m.chat);
  await ctx.reply('✅ Grup dilepaskan dari organisasi. Config organisasi tidak lagi berlaku di sini.');
  return true;
}

async function info(ctx) {
  if (!ctx.isGroup) {
    await ctx.reply('Command ini jalan di dalam grup.');
    return true;
  }
  const loc = resolveGroupOrg(ctx.m.chat);
  if (!loc) {
    await ctx.reply('Grup ini belum terdaftar di organisasi.\nDaftarkan: *.org grup <ws>*');
    return true;
  }
  if (roleRank(ctx, loc.orgId) === 0) {
    return tolak(ctx, 'Struktur organisasi hanya tampil untuk owner bot, owner organisasi, atau admin workspace.');
  }

  const org = loadOrganization(loc.orgId);
  const ws = org?.workspaces?.[loc.workspaceId];
  const peran = ctx.isOwner ? 'owner bot' : roleInOrganization(pnJid(ctx), loc.orgId);
  const lines = [
    `◉ Org: *${loc.orgNama}* (${loc.orgId})`,
    `◉ Workspace: *${loc.workspaceNama}*`,
    `◉ Admin WS: ${ws?.admin || '-'}`,
    `◉ Peranmu: ${peran}`,
    `◉ Config org: ${ringkasConfig(org?.config || {})}`,
    `◉ Config ws: ${ringkasConfig(ws?.config || {})}`,
    `◉ Config grup: ${ringkasConfig(ws?.groups?.[ctx.m.chat]?.config || {})}`,
    `◉ Efektif: ${ringkasConfig(getGroupConfig(ctx.m.chat))}`,
  ];
  await ctx.reply(box('🏢 Struktur Grup', lines));
  return true;
}

async function configGrup(ctx) {
  if (!ctx.isGroup) {
    await ctx.reply('Command ini jalan di dalam grup.');
    return true;
  }
  const cfg = getGroupConfig(ctx.m.chat);
  await ctx.reply(
    box(
      '⚙️ Config Efektif',
      [
        `◉ Sumber: ${resolveGroupOrg(ctx.m.chat) ? 'organisasi + groups.json' : 'groups.json'}`,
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
  if (!ctx.isGroup) {
    await ctx.reply('Command ini jalan di dalam grup.');
    return true;
  }
  const loc = resolveGroupOrg(ctx.m.chat);
  if (!loc) {
    await ctx.reply('Grup belum terdaftar di organisasi — tidak ada config untuk diubah.\nDaftarkan: *.org grup <ws>*');
    return true;
  }
  if (roleRank(ctx, loc.orgId) < LEVEL[level].minRank || !adminWsCocok(ctx, loc)) {
    return tolak(ctx, `Config *${LEVEL[level].label}* hanya untuk ${LEVEL[level].minRank >= 2 ? 'owner organisasi' : 'admin workspace / owner organisasi'}.`);
  }

  const key = String(ctx.args[1] || '').trim();
  if (!key) {
    await ctx.reply(`Format: *.org ${level} <key> <value>*\nContoh: .org ${level} antilink on`);
    return true;
  }

  const kind = LEVEL[level].target;
  const target =
    kind === 'org' ? loc.orgId : kind === 'ws' ? loc.workspaceId : ctx.m.chat;
  const update =
    kind === 'org' ? updateOrgConfig : kind === 'ws' ? updateWorkspaceConfig : updateGroupConfig;

  const hasil = update(target, { [key]: parseValue(ctx.args.slice(2)) });
  if (hasil === null) {
    await ctx.reply('Gagal menyimpan config.');
    return true;
  }
  await ctx.reply(
    `✅ Config *${key}* (${LEVEL[level].label}) tersimpan.\n\n${ringkasConfig(getGroupConfig(ctx.m.chat))}`,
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
  const nomor = String(ctx.args[2] || '').replace(/\D/g, '');
  if (!nomor) {
    await ctx.reply(`Format: *.org owner <org> <nomor>*\nContoh: .org owner ${org.nama} 6281234567890`);
    return true;
  }

  const baru = updateOrgOwner(org.id, nomor);
  await ctx.reply(
    `✅ Owner *${org.nama}* kini *${baru.owner}*.\nCatatan: peran admin workspace tidak berubah.`,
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
