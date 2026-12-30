// Command .org — kelola struktur komunitas Organization → Workspace →
// Groups (Pillar 03) langsung dari chat. Owner-only: struktur ini
// dikendalikan pemilik bot, bukan admin grup.
//
// Referensi org/workspace menerima id penuh ATAU nama persis — id yang
// panjang tidak perlu diketik utuh kalau nama sudah unik.
//
// Config overlay (`.org set`) dieksekusi handler — saat ini antilink
// terpusat: satu key menyalakan antilink untuk semua grup dalam org,
// tanpa peduli tier premium grup (keputusan ada di tangan owner bot).

import {
  addGroup,
  addWorkspace,
  createOrganization,
  findOrganization,
  findWorkspace,
  getGroupConfig,
  listOrganizations,
  loadOrganization,
  removeGroup,
  resolveGroupOrg,
  updateGroupConfig,
  updateOrgConfig,
  updateWorkspaceConfig,
} from '../lib/organization.js';
import { box } from '../lib/style.js';

const BANTUAN = [
  '🏢 *Kelola Organisasi* (owner)',
  '',
  '◉ .org daftar — semua organisasi',
  '◉ .org buat <nama> — buat organisasi',
  '◉ .org ws <org> <nama> — tambah workspace',
  '◉ .org grup <ws> — daftarkan grup ini',
  '◉ .org lepas — lepaskan grup ini',
  '◉ .org info — struktur grup ini',
  '◉ .org config — config efektif grup ini',
  '◉ .org set <key> <value> — config grup ini (kosong = hapus)',
  '◉ .org setws <key> <value> — semua grup di workspace ini',
  '◉ .org setorg <key> <value> — semua grup di organisasi ini',
  '',
  'Config berjenjang: grup > workspace > organisasi. Nilai: on/off, angka, teks.',
];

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
  if (!entri.length) return '(kosong — semua mengikuti groups.json)';
  return entri.map(([k, v]) => `◉ ${k}: ${v}`).join('\n');
}

async function daftar(ctx) {
  const orgs = listOrganizations();
  if (!orgs.length) {
    await ctx.reply('Belum ada organisasi. Buat: *.org buat <nama>*');
    return true;
  }

  const lines = orgs.map((org) => {
    const ws = Object.values(org.workspaces || {});
    const grup = ws.reduce((n, w) => n + Object.keys(w.groups || {}).length, 0);
    const wsList = ws
      .map((w) => `${w.id} «${w.nama}»`)
      .join('\n   ') || '-';
    return `◉ *${org.nama}* (${org.id})\n   Owner: ${org.owner}\n   Workspace:\n   ${wsList}\n   Grup: ${grup}`;
  });
  await ctx.reply(box('🏢 Organisasi', lines));
  return true;
}

async function buat(ctx) {
  const nama = ctx.args.slice(1).join(' ').trim();
  if (!nama) {
    await ctx.reply('Format: *.org buat <nama>*\nContoh: .org buat Komunitas Shiro');
    return true;
  }

  const org = createOrganization(nama, ctx.senderNumber);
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

  const nama = ctx.args.slice(2).join(' ').trim();
  if (!nama) {
    await ctx.reply(`Format: *.org ws <org> <nama>*\nContoh: .org ws ${org.nama} Regional`);
    return true;
  }

  const ws = addWorkspace(org.id, nama, ctx.senderNumber);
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

async function lepaskanGrup(ctx) {
  if (!ctx.isGroup) {
    await ctx.reply('Command ini jalan di dalam grup.');
    return true;
  }
  if (!removeGroup(ctx.m.chat)) {
    await ctx.reply('Grup ini tidak terdaftar di organisasi manapun.');
    return true;
  }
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

  const org = loadOrganization(loc.orgId);
  const ws = org?.workspaces?.[loc.workspaceId];
  const lines = [
    `◉ Org: *${loc.orgNama}* (${loc.orgId})`,
    `◉ Workspace: *${loc.workspaceNama}*`,
    `◉ Admin WS: ${ws?.admin || '-'}`,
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

const LEVEL = {
  set: { target: 'grup', label: 'grup ini' },
  setws: { target: 'ws', label: 'semua grup di workspace ini' },
  setorg: { target: 'org', label: 'semua grup di organisasi ini' },
};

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

async function route(ctx, sub) {
  switch (sub) {
    case undefined:
    case '':
    case 'daftar':
    case 'list':
      return daftar(ctx);
    case 'buat':
      return buat(ctx);
    case 'ws':
      return tambahWs(ctx);
    case 'grup':
      return daftarkanGrup(ctx);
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
    default:
      await ctx.reply(BANTUAN.join('\n'));
      return true;
  }
}

export async function handle(ctx) {
  const { command, args, alert, isOwner, mess } = ctx;
  if (command !== 'org' && command !== 'organisasi') return false;
  if (!isOwner) {
    await alert.ownerAccesAlert(mess?.owner);
    return true;
  }
  return route(ctx, args[0]);
}
