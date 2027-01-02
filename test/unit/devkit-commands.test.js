// Test command devkit: .urlenc .jwt .cron .http .ts .uuid .pw .warna .char .minify .commit .subnet .readme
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
    quoted: null,
    mime: '',
    ...overrides,
  };
  return { ctx: c, sent };
}

test('devkit: kalkulasi dasar tiap command', async () => {
  const enc = ctx('urlenc halo dunia&anak');
  await handle(enc.ctx);
  assert.match(enc.sent.reply[0], /halo%20dunia%26anak/);

  const dec = ctx('urldec halo%20dunia');
  await handle(dec.ctx);
  assert.match(dec.sent.reply[0], /halo dunia/);

  const decSalah = ctx('urldec %zz');
  await handle(decSalah.ctx);
  assert.match(decSalah.sent.reply[0], /❌/);

  const cron = ctx('cron 0 8 * * 1');
  await handle(cron.ctx);
  assert.match(cron.sent.reply[0], /Senin/i);
  assert.match(cron.sent.reply[0], /◉/);

  const http = ctx('http 404');
  await handle(http.ctx);
  assert.match(http.sent.reply[0], /Not Found|404/i);

  const header = ctx('http content-type');
  await handle(header.ctx);
  assert.match(header.sent.reply[0], /content-type|Content-Type/i);

  const ts = ctx('ts 0');
  await handle(ts.ctx);
  assert.match(ts.sent.reply[0], /1970/);

  const uuid = ctx('uuid');
  await handle(uuid.ctx);
  assert.match(uuid.sent.reply[0], /[0-9a-f]{8}-[0-9a-f]{4}-4/);

  const pw = ctx('pw password123');
  await handle(pw.ctx);
  assert.match(pw.sent.reply[0], /lemah|Lemah/i);

  const warna = ctx('warna merah');
  await handle(warna.ctx);
  assert.match(warna.sent.reply[0], /#ff0000/i);
  assert.match(warna.sent.reply[0], /255/);
});

test('devkit: minify, commit, subnet, readme, char', async () => {
  const minify = ctx('minify css body { color: red; }');
  await handle(minify.ctx);
  assert.match(minify.sent.reply[0], /body\{color:red\}/);

  const commit = ctx('commit buat feat pos tambah printer');
  await handle(commit.ctx);
  assert.match(commit.sent.reply[0], /feat\(pos\): tambah printer/);

  const commitCek = ctx('commit cek feat(pos): tambah printer');
  await handle(commitCek.ctx);
  assert.match(commitCek.sent.reply[0], /valid/);

  const subnet = ctx('subnet 192.168.1.0/24');
  await handle(subnet.ctx);
  assert.match(subnet.sent.reply[0], /254 usable/);
  assert.match(subnet.sent.reply[0], /192\.168\.1\.255/);

  const pkg = JSON.stringify({ name: 'shiro-md', version: '2.4.1', description: 'Bot WA', scripts: { test: 'node --test' } });
  const readme = ctx(`readme ${pkg}`);
  await handle(readme.ctx);
  assert.match(readme.sent.reply[0], /# shiro-md/);
  assert.match(readme.sent.reply[0], /Install/);

  const char = ctx('char A');
  await handle(char.ctx);
  assert.match(char.sent.reply[0], /U\+0041/);
});

test('devkit: jwt decode + error path', async () => {
  const b64 = (obj) => Buffer.from(JSON.stringify(obj)).toString('base64url');
  const token = `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub: '123', exp: Math.floor(Date.now() / 1000) + 86400 * 5 })}.sig`;
  const ok = ctx(`jwt ${token}`);
  await handle(ok.ctx);
  assert.match(ok.sent.reply[0], /HS256/);
  assert.match(ok.sent.reply[0], /5 hari lagi/);

  const rusak = ctx('jwt bukan-jwt');
  await handle(rusak.ctx);
  assert.match(rusak.sent.reply[0], /❌/);
});
