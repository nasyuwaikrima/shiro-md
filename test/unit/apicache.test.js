// Test cache & rate limit API (env-gated — default off).
import { test } from 'node:test';
import assert from 'node:assert/strict';

const { denganCache, apiLaju, apiReset, apiStat } = await import('../../src/lib/apicache.js');

test('default off: fn selalu dipanggil ulang, laju selalu boleh', async () => {
  apiReset();
  delete process.env.SHIRO_API_CACHE;
  delete process.env.SHIRO_RATE_LIMIT;
  let hitung = 0;
  const fn = async () => { hitung += 1; return hitung; };
  assert.equal(await denganCache('k1', 60_000, fn), 1);
  assert.equal(await denganCache('k1', 60_000, fn), 2);
  assert.equal(hitung, 2);
  assert.equal(apiLaju('chat', 'fitur'), true);
  assert.equal(apiLaju('chat', 'fitur'), true);
});

test('cache aktif: hit sekali dalam TTL', async () => {
  apiReset();
  process.env.SHIRO_API_CACHE = '1';
  let hitung = 0;
  const fn = async () => { hitung += 1; return `nilai-${hitung}`; };
  assert.equal(await denganCache('k2', 60_000, fn), 'nilai-1');
  assert.equal(await denganCache('k2', 60_000, fn), 'nilai-1');
  assert.equal(hitung, 1);
  // kunci berbeda → fn jalan
  assert.equal(await denganCache('k3', 60_000, fn), 'nilai-2');
  delete process.env.SHIRO_API_CACHE;
  apiReset();
});

test('cache TTL kedaluwarsa', async () => {
  apiReset();
  process.env.SHIRO_API_CACHE = '1';
  let hitung = 0;
  const fn = async () => { hitung += 1; return hitung; };
  await denganCache('k4', 20, fn);
  await new Promise((r) => setTimeout(r, 30));
  await denganCache('k4', 20, fn);
  assert.equal(hitung, 2);
  delete process.env.SHIRO_API_CACHE;
  apiReset();
});

test('rate limit aktif: panggilan kedua dalam jeda ditolak', async () => {
  apiReset();
  process.env.SHIRO_RATE_LIMIT = '1';
  assert.equal(apiLaju('c1', 'gempa', 1000), true);
  assert.equal(apiLaju('c1', 'gempa', 1000), false);
  assert.equal(apiLaju('c2', 'gempa', 1000), true, 'chat lain tidak terpengaruh');
  delete process.env.SHIRO_RATE_LIMIT;
  apiReset();
});

test('apiStat: hitungan konsisten', async () => {
  apiReset();
  process.env.SHIRO_API_CACHE = '1';
  await denganCache('stat', 60_000, () => 1);
  const s = apiStat();
  assert.equal(s.entriCache, 1);
  assert.equal(s.cacheAktif, true);
  delete process.env.SHIRO_API_CACHE;
  apiReset();
});
