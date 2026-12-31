// Integration test Command Proxy (M17): gerbang opt-in 403, auth,
// validasi body, rate limit, konkurensi 409, dan eksekusi nyata lewat
// handler (smsg → handler) dengan sock tiruan.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { importWithTestData } from '../helper.js';

const {
  server: centerMod,
  proxy: proxyMod,
  incidents,
  config,
} = await importWithTestData([
  'src/center/server.js',
  'src/center/proxy.js',
  'src/lib/incidents.js',
  'src/config.js',
]);

const TOKEN = 'token-proxy-uji-456';
const AUTH = { authorization: `Bearer ${TOKEN}` };
const JSONH = { ...AUTH, 'content-type': 'application/json' };

const OWNER_JID = `${String(config.owner[0]).replace(/[^0-9]/g, '')}@s.whatsapp.net`;

let srv;
let base;
let srvNoProxy;
let baseNoProxy;

before(async () => {
  const payloads = [];
  srv = centerMod.createOwnerCenter({
    token: TOKEN, host: '127.0.0.1', port: 0,
    proxy: { enabled: true, execute: async (p) => { payloads.push(p); return { target: p.group || 'dm', replies: ['ok'] }; } },
  });
  base = `http://127.0.0.1:${(await srv.start()).port}`;
  srvNoProxy = centerMod.createOwnerCenter({ token: TOKEN, host: '127.0.0.1', port: 0 });
  baseNoProxy = `http://127.0.0.1:${(await srvNoProxy.start()).port}`;
  srv.payloads = payloads;
});

after(async () => {
  await srv.close();
  await srvNoProxy.close();
});

const post = (b, body, headers = JSONH) =>
  fetch(`${b}/api/command`, { method: 'POST', headers, body: JSON.stringify(body) });

test('proxy opt-in: tanpa opt-in → 403; GET → 405', async () => {
  const r = await post(baseNoProxy, { text: '.subs' });
  assert.equal(r.status, 403);
  const g = await fetch(`${base}/api/command`);
  assert.equal(g.status, 405);
});

test('auth: tanpa/salah token → 401 (sebelum proxy dicek)', async () => {
  const r1 = await fetch(`${baseNoProxy}/api/command`, {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: '{"text":".x"}',
  });
  assert.equal(r1.status, 401);
  const r2 = await fetch(`${base}/api/command`, {
    method: 'POST', headers: { authorization: 'Bearer salah', 'content-type': 'application/json' },
    body: '{"text":".x"}',
  });
  assert.equal(r2.status, 401);
});

test('eksekusi: payload text+group sampai ke execute; hasil dibungkus ok', async () => {
  const r = await post(base, { text: '.subs list', group: '120363910001@g.us' });
  assert.equal(r.status, 200);
  const data = await r.json();
  assert.equal(data.ok, true);
  assert.deepEqual(data.replies, ['ok']);
  assert.equal(data.target, '120363910001@g.us');
  assert.deepEqual(srv.payloads.at(-1), { text: '.subs list', group: '120363910001@g.us' });
});

test('validasi: json rusak / text kosong / text kepanjangan / grup liar → 400', async () => {
  const bad = [
    { raw: '{rusak', headers: JSONH },
    { body: {}, headers: JSONH },
    { body: { text: '' }, headers: JSONH },
    { body: { text: 'a'.repeat(1001) }, headers: JSONH },
    { body: { text: '.x', group: 'bukan-jid' }, headers: JSONH },
    { body: { text: '.x', group: '628123@s.whatsapp.net' }, headers: JSONH },
  ];
  for (const item of bad) {
    const r = await fetch(`${base}/api/command`, {
      method: 'POST',
      headers: item.headers,
      body: item.raw ?? JSON.stringify(item.body),
    });
    assert.equal(r.status, 400, `harus 400: ${JSON.stringify(item).slice(0, 60)}`);
  }
});

test('content-type bukan json → 415; body > 4KB → 413', async () => {
  const r = await fetch(`${base}/api/command`, {
    method: 'POST', headers: AUTH, body: JSON.stringify({ text: '.x' }),
  });
  assert.equal(r.status, 415);
  const big = await post(base, { text: 'a'.repeat(5000) });
  assert.equal(big.status, 413);
});

test('konkurensi: command berjalan → request kedua 409, lalu 200', async () => {
  let release;
  const hang = new Promise((r) => { release = r; });
  const c = centerMod.createOwnerCenter({
    token: TOKEN, host: '127.0.0.1', port: 0,
    proxy: { enabled: true, execute: async () => { await hang; return { replies: [] }; } },
  });
  const b = `http://127.0.0.1:${(await c.start()).port}`;
  try {
    const p1 = post(b, { text: '.lambat' });
    await new Promise((r) => setTimeout(r, 80));
    const p2 = await post(b, { text: '.lagi' });
    assert.equal(p2.status, 409);
    release();
    assert.equal((await p1).status, 200);
  } finally {
    await c.close();
  }
});

test('execute gagal → 500 (error tidak bocor ke client)', async () => {
  const c = centerMod.createOwnerCenter({
    token: TOKEN, host: '127.0.0.1', port: 0,
    proxy: { enabled: true, execute: async () => { throw new Error('rahasia internal'); } },
  });
  const b = `http://127.0.0.1:${(await c.start()).port}`;
  try {
    const r = await post(b, { text: '.gagal' });
    assert.equal(r.status, 500);
    const data = await r.json();
    assert.equal(data.error, 'eksekusi gagal');
    assert.doesNotMatch(JSON.stringify(data), /rahasia/);
  } finally {
    await c.close();
  }
});

test('rate limit: 30/menit → yang ke-31 ditolak 429', async () => {
  const c = centerMod.createOwnerCenter({
    token: TOKEN, host: '127.0.0.1', port: 0,
    proxy: { enabled: true, execute: async () => ({ replies: [] }) },
  });
  const b = `http://127.0.0.1:${(await c.start()).port}`;
  try {
    for (let i = 0; i < 30; i++) {
      const r = await post(b, { text: `.cepat ${i}` });
      assert.equal(r.status, 200, `request ${i + 1} harus 200`);
    }
    const lewat = await post(b, { text: '.kebablasan' });
    assert.equal(lewat.status, 429);
  } finally {
    await c.close();
  }
});

test('/api/status: flag proxy.enabled sesuai opt-in instance', async () => {
  const r1 = await fetch(`${base}/api/status`, { headers: AUTH });
  assert.equal((await r1.json()).proxy.enabled, true);
  const r2 = await fetch(`${baseNoProxy}/api/status`, { headers: AUTH });
  assert.equal((await r2.json()).proxy.enabled, false);
});

// ---- runProxyCommand: jalur handler asli ----

function fakeSock() {
  const base2 = {
    user: { id: '628000000000:57@s.whatsapp.net' },
    decodeJid: (j) => String(j || '').replace(/:\d+@/, '@'),
    sendMessage: async () => ({ key: { id: 'x' } }),
  };
  return new Proxy(base2, {
    get(t, p) {
      if (p in t) return t[p];
      if (typeof p === 'symbol') return undefined;
      return async () => ({}); // auto-stub metode sock lain (presence dll)
    },
  });
}

test('runProxyCommand DM: .saldo lewat handler asli → replies ter-capture + insiden center', async () => {
  const res = await proxyMod.runProxyCommand(fakeSock(), { text: '.saldo' });
  assert.equal(res.target, OWNER_JID);
  assert.ok(res.replies.length >= 1, 'reply command harus ter-capture');
  assert.match(res.replies.join('\n'), /Akun Kamu|Saldo/);
  // card "sedang diproses" (transien feedback) TIDAK ikut ter-capture
  assert.doesNotMatch(res.replies.join('\n'), /sedang diproses/i);

  const inc = incidents.incidentsByChat(OWNER_JID, { limit: 5 })
    .find((i) => i.type === 'center');
  assert.ok(inc, 'insiden audit center harus tercatat');
  assert.equal(inc.actor, 'owner-center');
  assert.equal(inc.result, 'ok');
  assert.match(inc.detail, /dm: \.saldo/);
});

test('runProxyCommand grup: target = grup, participant owner, insiden per chat', async () => {
  const chat = '120363999991@g.us';
  const res = await proxyMod.runProxyCommand(fakeSock(), { text: '.saldo', group: chat });
  assert.equal(res.target, chat);
  assert.ok(res.replies.length >= 1);
  const inc = incidents.incidentsByChat(chat, { limit: 5 })
    .find((i) => i.type === 'center');
  assert.ok(inc);
  assert.match(inc.detail, /^grup: \.saldo/);
});
