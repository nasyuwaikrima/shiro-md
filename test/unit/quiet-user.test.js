// Test jam tenang per-user (M15 / Fase 02) — setQuietUser, isUserQuietHours
// (WIB, boleh lewat tengah malam), dan validasi nilai liar.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { importWithTestData } from '../helper.js';

const { users } = await importWithTestData(['src/lib/users.js']);

// now dengan jam WIB tertentu: WIB = UTC+7 → UTC hour = WIB - 7.
const wib = (day, hour) => Date.UTC(2026, 11, day, hour - 7, 30, 0);

test('setQuietUser: window normal + lewat tengah malam', () => {
  const id = '628111@s.whatsapp.net';
  assert.deepEqual(users.setQuietUser(id, 22, 6), { quietStart: 22, quietEnd: 6 });
  // di dalam window (malam)
  assert.equal(users.isUserQuietHours(id, wib(31, 23)), true);
  // di dalam window (dini hari, lewat tengah malam)
  assert.equal(users.isUserQuietHours(id, wib(1, 5)), true);
  // di luar window
  assert.equal(users.isUserQuietHours(id, wib(31, 12)), false);

  // window siangan: 8-12
  users.setQuietUser(id, 8, 12);
  assert.equal(users.isUserQuietHours(id, wib(1, 9)), true);
  assert.equal(users.isUserQuietHours(id, wib(1, 13)), false);
});

test('setQuietUser: nilai liar → OFF (null/null), bukan crash', () => {
  const id = '628222@s.whatsapp.net';
  users.setQuietUser(id, 22, 6);
  assert.deepEqual(users.setQuietUser(id, 24, 6), { quietStart: null, quietEnd: null });
  assert.deepEqual(users.setQuietUser(id, 5, 5), { quietStart: null, quietEnd: null });
  assert.deepEqual(users.setQuietUser(id, 1.5, 6), { quietStart: null, quietEnd: null });
  assert.equal(users.isUserQuietHours(id, wib(1, 23)), false);
  // off eksplisit
  users.setQuietUser(id, 22, 6);
  users.setQuietUser(id, null, null);
  assert.equal(users.isUserQuietHours(id, wib(1, 23)), false);
});

test('isUserQuietHours: user belum terdaftar → false, tidak membuat record', () => {
  assert.equal(users.isUserQuietHours('628999-belum-daftar@s.whatsapp.net', wib(1, 23)), false);
  assert.equal(users.getUser('628999-belum-daftar@s.whatsapp.net'), null);
});

test('user baru: field quiet ada dan OFF', () => {
  const u = users.createUser('628333@s.whatsapp.net');
  assert.equal(u.quietStart, null);
  assert.equal(u.quietEnd, null);
  assert.equal(users.isUserQuietHours('628333@s.whatsapp.net', wib(1, 23)), false);
});
