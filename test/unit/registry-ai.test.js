// Test registry (kategori + lookup meta) dan util AI non-network.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { importWithTestData } from '../helper.js';

// Key wajib via env (R-06: tidak ada lagi fallback hardcoded di config).
process.env.NVIDIA_API_KEY = 'nvapi-test-dummy';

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
  // coin & org dulu tidak terbaca registry (pola case tanpa blok `{`)
  assert.ok(reg.ekonomi.some((c) => c.cmd === 'coin'));
  assert.ok(reg.ekonomi.some((c) => c.cmd === 'convert'));
  assert.ok(reg.owner.some((c) => c.cmd === 'org' && c.aliases.includes('organisasi')));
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
  assert.equal(config.nvidiaApiKey, 'nvapi-test-dummy');
});

test('tanyaShiro tanpa NVIDIA_API_KEY gagal cepat (subprocess, tanpa network)', async () => {
  const { execFile } = await import('node:child_process');
  const { promisify } = await import('node:util');
  const run = promisify(execFile);
  const aiUrl = new URL('../../src/lib/ai.js', import.meta.url).href;
  const code = `
    import { tanyaShiro } from ${JSON.stringify(aiUrl)};
    try {
      await tanyaShiro({ chatId: 'c', userText: 'x' });
      console.log('NO_THROW');
    } catch (e) {
      console.log('THREW:' + e.message);
    }
  `;
  const { stdout } = await run(process.execPath, ['--input-type=module', '-e', code], {
    env: { ...process.env, NVIDIA_API_KEY: '' },
  });
  assert.match(stdout, /THREW:NVIDIA_API_KEY/);
});
