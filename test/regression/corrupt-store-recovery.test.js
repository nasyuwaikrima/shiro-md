// REGRESSION F-15/TD-10: JSON korup dulu fallback {} tanpa jejak — data
// hilang senyap. Sekarang: file korup diarsip (.corrupt-*), recovery dari
// .bak, dan data kritis (saldo user) tidak lenyap tanpa catatan.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { importWithTestData } from '../helper.js';

const { users } = await importWithTestData(['src/lib/users.js']);
const dataDir = /** @type {string} */ (process.env.SHIRO_DATA_DIR);
const usersFile = path.join(dataDir, 'users.json');

test('users.json korup → recovery dari .bak, korup diarsip, user selamat', () => {
  users.createUser('user-a@s.whatsapp.net');
  users.addBalance('user-a@s.whatsapp.net', 500); // write kedua → .bak = versi pertama

  fs.writeFileSync(usersFile, '{ ini bukan json');
  users.loadDB(); // harus pulih, bukan diam-diam kosong

  assert.ok(users.getUser('user-a@s.whatsapp.net'), 'user harus tetap ada setelah recovery');

  const archived = fs.readdirSync(dataDir).filter((f) => f.includes('.corrupt-'));
  assert.equal(archived.length, 1, 'file korup harus diarsip untuk forensik');
  assert.equal(fs.existsSync(usersFile), false, 'file korup dipindah, bukan dibiarkan');

  // Setelah recovery, tulis baru harus sehat lagi. Saldo = 50 (bukan 550):
  // recovery dari .bak memang kehilangan mutasi sejak backup terakhir —
  // yang dijamin di sini adalah user SELAMAT dan file korup TERARSIP,
  // bukan hilang senyap seperti perilaku lama.
  users.addBalance('user-a@s.whatsapp.net', 50);
  assert.deepEqual(JSON.parse(fs.readFileSync(usersFile, 'utf8'))['user-a@s.whatsapp.net'].balance, 50);
});

test('korup total tanpa .bak → mulai kosong, TAPI file korup terarsip', () => {
  users.createUser('user-b@s.whatsapp.net');
  fs.rmSync(`${usersFile}.bak`, { force: true });
  fs.writeFileSync(usersFile, 'korup-parah');

  users.loadDB();
  assert.equal(users.getUser('user-b@s.whatsapp.net'), null);
  const archived = fs.readdirSync(dataDir).filter((f) => f.includes('.corrupt-'));
  assert.ok(archived.length >= 1, 'kehilangan data harus meninggalkan jejak forensik');
});