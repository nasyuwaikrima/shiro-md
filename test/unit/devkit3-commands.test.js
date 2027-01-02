// Test command devkit generator.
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

test('.gitignore: template node & error', async () => {
  const { ctx: c, sent } = ctx('gitignore node');
  await handle(c);
  assert.match(sent.reply[0], /node_modules/);

  const salah = ctx('gitignore pascal');
  await handle(salah.ctx);
  assert.match(salah.sent.reply[0], /❌/);
});

test('.dockerfile & .curl', async () => {
  const { ctx: c, sent } = ctx('dockerfile {"name":"apik","scripts":{"start":"node index.js"},"dependencies":{"a":"1"}}');
  await handle(c);
  assert.match(sent.reply[0], /FROM node:/);

  const curl = ctx('curl curl -X POST https://api.contoh.com -H "Authorization: Bearer r" -d a=1');
  await handle(curl.ctx);
  assert.match(curl.sent.reply[0], /fetch\(/);

  const curlNode = ctx('curl node curl https://contoh.com');
  await handle(curlNode.ctx);
  assert.match(curlNode.sent.reply[0], /https\.request|node:https/);
});

test('.robots & .sitemap', async () => {
  const { ctx: c, sent } = ctx('robots /admin /private');
  await handle(c);
  assert.match(sent.reply[0], /Disallow: \/admin/);

  const { ctx: c2, sent: s2 } = ctx('sitemap https://a.com/ https://b.com/x');
  await handle(c2);
  assert.match(s2.reply[0], /urlset/);
});

test('.htmlcek & .csscek', async () => {
  const { ctx: c, sent } = ctx('htmlcek <div><p>hai</p></div>');
  await handle(c);
  assert.match(sent.reply[0], /valid/);

  const rusak = ctx('htmlcek <div><p>hai</div></p>');
  await handle(rusak.ctx);
  assert.match(rusak.sent.reply[0], /masalah|tidak cocok/i);

  const css = ctx('csscek .a { color: red; }');
  await handle(css.ctx);
  assert.match(css.sent.reply[0], /valid/);
});

test('.json2ts & .json2qs & .qs2json & .slug & .urlinfo', async () => {
  const ts = ctx('json2ts {"nama":"Rina"} Profil');
  await handle(ts.ctx);
  assert.match(ts.sent.reply[0], /interface Profil/);

  const json = ctx('json2qs {"a":1,"b":"x y"}');
  await handle(json.ctx);
  assert.match(json.sent.reply[0], /a=1/);

  const qs = ctx('qs2json a=1&b=x+y');
  await handle(qs.ctx);
  assert.match(qs.sent.reply[0], /"b":"x y"/);

  const slug = ctx('slug Café Ñoña Panduan #1');
  await handle(slug.ctx);
  assert.match(slug.sent.reply[0], /cafe-nona-panduan-1/);

  const urlinfo = ctx('urlinfo https://blog.contoh.co.id:8443/a?id=7');
  await handle(urlinfo.ctx);
  assert.match(urlinfo.sent.reply[0], /contoh|8443/);

  const urlSalah = ctx('urlinfo bukan-url');
  await handle(urlSalah.ctx);
  assert.match(urlSalah.sent.reply[0], /❌/);
});
