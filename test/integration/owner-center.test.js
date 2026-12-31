// Integration test Owner Center (M16): auth timing-safe, read-only
// (GET saja), bentuk endpoint, dashboard, dan fail-closed tanpa token.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { importWithTestData } from '../helper.js';

const {
  server: centerMod,
  groups,
  subscription,
  incidents,
  'analytics-store': store,
} = await importWithTestData([
  'src/center/server.js',
  'src/lib/groups.js',
  'src/lib/subscription.js',
  'src/lib/incidents.js',
  'src/lib/analytics-store.js',
]);

const TOKEN = 'token-center-uji-123';
const AUTH = { authorization: `Bearer ${TOKEN}` };

let center;
let base;

before(async () => {
  center = centerMod.createOwnerCenter({ token: TOKEN, host: '127.0.0.1', port: 0 });
  const addr = await center.start();
  base = `http://127.0.0.1:${addr.port}`;
});

after(async () => {
  await center.close();
});

test('createOwnerCenter: token kosong/pendek → throw (fail-closed)', () => {
  assert.throws(() => centerMod.createOwnerCenter({ token: '' }));
  assert.throws(() => centerMod.createOwnerCenter({ token: 'pendek' }));
  assert.throws(() => centerMod.createOwnerCenter({}));
});

test('/api/status: tanpa/salah token → 401; benar → bentuk data', async () => {
  let r = await fetch(`${base}/api/status`);
  assert.equal(r.status, 401);
  r = await fetch(`${base}/api/status`, { headers: { authorization: 'Bearer salah' } });
  assert.equal(r.status, 401);
  // skema salah (bukan Bearer) juga ditolak
  r = await fetch(`${base}/api/status`, { headers: { authorization: TOKEN } });
  assert.equal(r.status, 401);

  r = await fetch(`${base}/api/status`, { headers: AUTH });
  assert.equal(r.status, 200);
  assert.match(String(r.headers.get('content-type')), /application\/json/);
  assert.equal(r.headers.get('cache-control'), 'no-store');
  assert.ok(r.headers.get('content-security-policy'));
  const st = await r.json();
  assert.equal(typeof st.uptimeSec, 'number');
  assert.equal(typeof st.memoryRssMB, 'number');
  assert.ok(st.connection);
  assert.ok(st.queue);
  assert.ok(st.version);
});

test('read-only: method selain GET → 405', async () => {
  const r = await fetch(`${base}/api/status`, { method: 'POST', headers: AUTH });
  assert.equal(r.status, 405);
  const r2 = await fetch(`${base}/api/groups`, { method: 'DELETE', headers: AUTH });
  assert.equal(r2.status, 405);
});

test('rute tak dikenal → 404', async () => {
  const r = await fetch(`${base}/api/ngawur`, { headers: AUTH });
  assert.equal(r.status, 404);
  const r2 = await fetch(`${base}/bukan-api`, { headers: AUTH });
  assert.equal(r2.status, 404);
});

test('/api/groups + /api/subscriptions + /api/incidents + /api/analytics: data seed terbaca', async () => {
  const chat = 'g-center@g.us';
  const sub = subscription.createSubscription({
    subjectType: 'group', subjectId: chat, planId: 'group_monthly',
  });
  subscription.activateSubscription(sub.id);
  groups.setAntilink(chat, true);
  groups.setAntispam(chat, true);
  store.recordMessage(chat);
  store.recordMembership(chat, 'join');
  incidents.recordIncident({ type: 'antilink', chat, actor: 'guardian', target: 'x@s.whatsapp.net', detail: 'link' });

  const gr = await (await fetch(`${base}/api/groups`, { headers: AUTH })).json();
  const row = gr.groups.find((g) => g.id === chat);
  assert.ok(row, 'grup seed harus ada');
  assert.equal(row.premiumActive, true);
  assert.equal(row.protections.antilink, true);
  assert.equal(row.protections.antispam, true);
  assert.ok(row.health, 'health terisi setelah ada data analitik');
  assert.equal(typeof row.guardian.active, 'boolean');

  const su = await (await fetch(`${base}/api/subscriptions`, { headers: AUTH })).json();
  const srow = su.subscriptions.find((s) => s.subjectId === chat);
  assert.ok(srow);
  assert.equal(srow.status, 'active');
  assert.ok(Array.isArray(su.pendingOrders));

  const ic = await (await fetch(`${base}/api/incidents?limit=50`, { headers: AUTH })).json();
  assert.ok(ic.incidents.some((i) => i.type === 'antilink' && i.chat === chat));
  assert.equal(ic.limit, 50);
  // limit liar di-clamp
  const ic2 = await (await fetch(`${base}/api/incidents?limit=9999`, { headers: AUTH })).json();
  assert.equal(ic2.limit, 100);

  const an = await (await fetch(`${base}/api/analytics?days=7`, { headers: AUTH })).json();
  const arow = an.groups.find((a) => a.id === chat);
  assert.ok(arow, 'grup dengan data analitik harus muncul');
  assert.equal(arow.messages, 1);
  assert.equal(arow.joins, 1);
});

test('dashboard: ?token valid → HTML; tanpa/salah token → 401', async () => {
  let r = await fetch(`${base}/`);
  assert.equal(r.status, 401);
  r = await fetch(`${base}/?token=salah`);
  assert.equal(r.status, 401);

  r = await fetch(`${base}/?token=${encodeURIComponent(TOKEN)}`);
  assert.equal(r.status, 200);
  assert.match(String(r.headers.get('content-type')), /text\/html/);
  const html = await r.text();
  assert.match(html, /SHIRO Owner Center/);
  assert.match(html, /sessionStorage/);
  // tidak memuat aset eksternal (CSP konsisten)
  assert.doesNotMatch(html, /src="http/);
  assert.doesNotMatch(html, /href="http/);
});

test('header keamanan: nosniff + no-referrer di semua respon JSON', async () => {
  const r = await fetch(`${base}/api/status`, { headers: AUTH });
  assert.equal(r.headers.get('x-content-type-options'), 'nosniff');
  assert.equal(r.headers.get('referrer-policy'), 'no-referrer');
});
