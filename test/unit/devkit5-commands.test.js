// Test command devkit infra.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { importWithTestData } from '../helper.js';

const { utility } = await importWithTestData(['src/commands/utility.js']);
const handle = utility.handle;

function ctx(text, overrides = {}) {
  const sent = {
    reply: /** @type {string[]} */ ([]),
    premium: /** @type {string[]} */ ([]),
  };
  const trimmed = String(text).trim();
  const head = trimmed.match(/^(\S+)(?:\s+([\s\S]*))?$/);
  const rest = head?.[2] || '';
  const parts = rest ? rest.split(/\s+/).filter(Boolean) : [];
  const c = {
    m: { chat: '6281@s.whatsapp.net', sender: '6281@s.whatsapp.net', key: { id: 'x' } },
    sock: { sendMessage: async () => ({}) },
    text: rest,
    args: parts,
    command: (head?.[1] || '').toLowerCase(),
    isPremium: true,
    isOwner: false,
    reply: async (t) => sent.reply.push(t),
    alert: {
      card: async () => ({}),
      premiumAlert: async (t) => sent.premium.push(t),
    },
    ...overrides,
  };
  return { ctx: c, sent };
}

test('.systemd & .nginxproxy & .compose & .actions & .editorconfig', async () => {
  const systemd = ctx('systemd shiro-bot | /usr/bin/node /app/index.js | /app | bot');
  await handle(systemd.ctx);
  assert.match(systemd.sent.reply[0], /Restart=always|ExecStart/);

  const nginx = ctx('nginxproxy bot.contoh.id | 3000');
  await handle(nginx.ctx);
  assert.match(nginx.sent.reply[0], /proxy_pass/);

  const compose = ctx('compose botku bot:node:20:3000;db:postgres:5432');
  await handle(compose.ctx);
  assert.match(compose.sent.reply[0], /services:/);

  const actions = ctx('actions');
  await handle(actions.ctx);
  assert.match(actions.sent.reply[0], /runs-on|node-version/);

  const editor = ctx('editorconfig node');
  await handle(editor.ctx);
  assert.match(editor.sent.reply[0], /indent/);
});

test('.lisensi & .changeloggen & .semver & .sshconf', async () => {
  const lisensi = ctx('lisensi MIT | Budi | 2027');
  await handle(lisensi.ctx);
  assert.match(lisensi.sent.reply[0], /Copyright/);

  const changelog = ctx('changeloggen feat(pos): tambah kasir\nfix(ui): rapikan tombol');
  await handle(changelog.ctx);
  assert.match(changelog.sent.reply[0], /Ditambahkan|Diperbaiki/);

  const bump = ctx('semver bump 1.2.3 minor');
  await handle(bump.ctx);
  assert.match(bump.sent.reply[0], /1\.3\.0/);

  const parse = ctx('semver 2.0.1-beta.1');
  await handle(parse.ctx);
  assert.match(parse.sent.reply[0], /2 · 0 · 1|beta/);

  const ssh = ctx('sshconf vps | 1.2.3.4 | bot | 22');
  await handle(ssh.ctx);
  assert.match(ssh.sent.reply[0], /Host vps/);
});

test('.xmlcek & .toml & .sechdr & .htaccess', async () => {
  const xml = ctx('xmlcek <a><b>hai</b></a>');
  await handle(xml.ctx);
  assert.match(xml.sent.reply[0], /valid/);

  const xmlRusak = ctx('xmlcek <a><b>hai</a></b>');
  await handle(xmlRusak.ctx);
  assert.match(xmlRusak.sent.reply[0], /masalah/);

  const toml = ctx('toml kejson [a] | b = 1');
  await handle(toml.ctx);
  assert.match(toml.sent.reply[0], /"b":1/);

  const sechdr = ctx('sechdr express | SAMEORIGIN');
  await handle(sechdr.ctx);
  assert.match(sechdr.sent.reply[0], /setHeader/);

  const ht = ctx('htaccess /lama>/baru');
  await handle(ht.ctx);
  assert.match(ht.sent.reply[0], /RewriteRule/);

  const htSsl = ctx('htaccess ssl contoh.id');
  await handle(htSsl.ctx);
  assert.match(htSsl.sent.reply[0], /HTTPS/);
});

test('.secretgen & .basicauth & .ipcek & .chmod', async () => {
  const secret = ctx('secretgen 32 hex');
  await handle(secret.ctx);
  assert.match(secret.sent.reply[0], /[0-9a-f]{20,}/i);

  const auth = ctx('basicauth admin | rahasia');
  await handle(auth.ctx);
  assert.match(auth.sent.reply[0], /Authorization: Basic /);

  const ip = ctx('ipcek 192.168.1.1');
  await handle(ip.ctx);
  assert.match(ip.sent.reply[0], /✅/);

  const ipSalah = ctx('ipcek 999.1.1.1');
  await handle(ipSalah.ctx);
  assert.match(ipSalah.sent.reply[0], /❌/);

  const chmod = ctx('chmod 754');
  await handle(chmod.ctx);
  assert.match(chmod.sent.reply[0], /rwxr-xr--/);

  const chmodBalik = ctx('chmod rwxr-xr--');
  await handle(chmodBalik.ctx);
  assert.match(chmodBalik.sent.reply[0], /754/);
});

test('.sqlinsert & .csvbersih & .pivot & .outlier', async () => {
  const sql = ctx('sqlinsert siswa | nama,umur\nBudi,20\n"Ani",21');
  await handle(sql.ctx);
  assert.match(sql.sent.reply[0], /INSERT INTO siswa/);

  const csv = ctx('csvbersih a,b\n1,2\n\n1,2');
  await handle(csv.ctx);
  assert.match(csv.sent.reply[0], /Dihapus/);

  const pivot = ctx('pivot kota,produk,omzet | sum\nJakarta,A,100\nJakarta,B,50\nBandung,A,70');
  await handle(pivot.ctx);
  assert.match(pivot.sent.reply[0], /Pivot|Jakarta|Total/i);

  const outlier = ctx('outlier 1 2 3 4 5 100');
  await handle(outlier.ctx);
  assert.match(outlier.sent.reply[0], /100|outlier/i);

  const outlierSalah = ctx('outlier 1 2');
  await handle(outlierSalah.ctx);
  assert.match(outlierSalah.sent.reply[0], /❌/);
});
