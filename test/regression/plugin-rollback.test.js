// REGRESSION F-12/TD-07: dulu `.addplugin` menimpa tanpa cadangan dan
// reload gagal menghapus versi aktif. Sekarang: versi lama bertahan sampai
// versi baru valid, dan file lama dicadangkan pemanggil (.bak).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { PluginRegistry } from '../../src/core/plugin-runtime.js';

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'shiro-reg-'));

test('reload rusak tidak menjatuhkan plugin aktif; plugin lama tetap menjawab', async () => {
  const file = path.join(dir, 'p.js');
  fs.writeFileSync(
    file,
    "export default async function h(m, ctx) { await ctx.reply('versi-lama'); }\nh.command = ['p'];",
  );
  const reg = new PluginRegistry({ dir, scanIntervalMs: 0 });
  await reg.refresh({ force: true });

  // Owner push versi rusak (skenario .addplugin tanpa validasi lama).
  fs.writeFileSync(file, 'export default function ((( {');
  await new Promise((r) => setTimeout(r, 10));
  fs.writeFileSync(file, 'export default function ((( {');
  await reg.refresh({ force: true });

  assert.equal(reg.list().length, 1, 'versi aktif harus bertahan');
  const replies = [];
  await reg.handle({}, 'p', { reply: async (t) => replies.push(t) });
  assert.deepEqual(replies, ['versi-lama']);
  assert.ok(reg.health().find((h) => h.file === 'p.js')?.lastError, 'error reload tercatat');
});