// Test roster: cache JID set dengan invalidasi fingerprint, normalisasi PN,
// setOwnerList atomic + .bak, cache invalid setelah tulis.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { importWithTestData } from '../helper.js';

const { roster } = await importWithTestData(['src/lib/roster.js']);
const dataDir = /** @type {string} */ (process.env.SHIRO_DATA_DIR);
const ownerFile = path.join(dataDir, 'owner.json');
const premiumFile = path.join(dataDir, 'premium.json');

function writeRaw(file, content) {
  fs.writeFileSync(file, typeof content === 'string' ? content : JSON.stringify(content));
}

test('getOwnerList normalisasi array; file hilang/rusak → []', () => {
  writeRaw(ownerFile, ['62811', '62812']);
  assert.deepEqual(roster.getOwnerList(), ['62811', '62812']);
  writeRaw(ownerFile, '{rusak');
  assert.deepEqual(roster.getOwnerList(), []);
  fs.rmSync(ownerFile);
  assert.deepEqual(roster.getOwnerList(), []);
});

test('ownerJids cache: normalisasi PN & invalid saat file berubah', async () => {
  writeRaw(ownerFile, ['628111']);
  let set = roster.ownerJids.get();
  assert.ok(set.has('628111@s.whatsapp.net'));

  // Fingerprint sama ( ISI identik) → cache dipakai, tidak baca ulang.
  assert.ok(roster.ownerJids.get() === set, 'cache harus dipakai ulang');

  // Ubah isi (size beda → fingerprint beda) → set baru.
  writeRaw(ownerFile, ['628111', '628222']);
  const baru = roster.ownerJids.get();
  assert.ok(baru.has('628222@s.whatsapp.net'));
  assert.ok(baru !== set, 'fingerprint berubah harus produce set baru');
});

test('premiumJids membaca premium.json', () => {
  writeRaw(premiumFile, ['081234']);
  const set = roster.premiumJids.get();
  assert.ok(set.has('81234@s.whatsapp.net') || set.has('081234@s.whatsapp.net'));
});

test('setOwnerList atomic: file valid, .bak dibuat, cache invalid', () => {
  writeRaw(ownerFile, ['628111']);
  roster.ownerJids.get(); // panaskan cache

  roster.setOwnerList(['628999']);
  assert.deepEqual(JSON.parse(fs.readFileSync(ownerFile, 'utf8')), ['628999']);
  assert.ok(fs.existsSync(`${ownerFile}.bak`), '.bak harus disegarkan');

  const set = roster.ownerJids.get();
  assert.ok(set.has('628999@s.whatsapp.net'));
  assert.ok(!set.has('628111@s.whatsapp.net'));
});

test('setOwnerList menolak shape non-array', () => {
  assert.throws(() => roster.setOwnerList({ a: 1 }), /array/);
});