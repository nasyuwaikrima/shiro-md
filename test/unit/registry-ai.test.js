// Test registry (kategori + lookup meta) dan util AI non-network.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { importWithTestData } from '../helper.js';

const { registry, ai, config } = await importWithTestData([
  'src/lib/registry.js',
  'src/lib/ai.js',
  'src/config.js',
]);

test('registry: case terdeteksi + kategori benar', () => {
  const reg = registry.buildRegistry();
  assert.ok(reg.utama.some((c) => c.cmd === 'menu'));
  assert.ok(reg.ekonomi.some((c) => c.cmd === 'saldo'));
  assert.ok(reg.ekonomi.some((c) => c.cmd === 'checkin'));
  // 'referral' = alias dari primary 'ref'
  assert.ok(
    reg.ekonomi.some((c) => c.cmd === 'ref' && c.aliases.includes('referral')),
  );
  assert.ok(reg.ekonomi.some((c) => c.cmd === 'tebak'));
  assert.ok(reg.group.some((c) => c.cmd === 'antilink'));
  assert.ok(reg.owner.some((c) => c.cmd === 'ban'));
});

test('commandMeta: alias ter-map, marker limit/prem terbaca', () => {
  const menu = registry.commandMeta('menu');
  assert.ok(menu);
  assert.equal(menu.limit, false); // .menu gratis

  // douyin + alias-nya (tiktok dll) satu entri premium
  const tiktok = registry.commandMeta('tiktok');
  assert.ok(tiktok);
  assert.equal(tiktok.prem, true);
  assert.equal(registry.commandMeta('douyin')?.prem, true);

  assert.equal(registry.commandMeta('ngasal'), null);
  assert.equal(registry.isKnownCommand('menu'), true);
  assert.equal(registry.isKnownCommand('ngasal'), false);
});

test('similarCommands: typo dekat ketemu, acak kosong', async () => {
  assert.ok((await registry.similarCommands('sped')).includes('speed'));
  assert.ok((await registry.similarCommands('men')).includes('menu'));
  assert.deepEqual(await registry.similarCommands('zzzzzzzz'), []);
});

// ---- AI (tanpa network) ----

test('teksDariMention: mention pertama dibuang', () => {
  assert.equal(ai.teksDariMention('@shiro apa itu tailwind'), 'apa itu tailwind');
  assert.equal(ai.teksDariMention('@ShiroBot halo?'), 'halo?');
  assert.equal(ai.teksDariMention('tanpa mention'), 'tanpa mention');
  assert.equal(ai.teksDariMention('@solo'), '');
});

test('cooldown AI per user', () => {
  assert.equal(ai.bolehTanya('x1'), true);
  assert.equal(ai.bolehTanya('x1'), false);
});

test('persona & model terkonfigurasi', () => {
  assert.equal(config.nvidiaModel, 'z-ai/glm-5.3-flash');
  assert.match(config.nvidiaApiKey, /^nvapi-/);
});
