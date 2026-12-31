// Test riwayat pesan store (M20) — scan pushName untuk nama yang belum
// ada di record user (history-sync & pesan yang ter-drop queue tidak
// lewat handler, tapi tersimpan di store).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { importWithTestData } from '../helper.js';

const { store } = await importWithTestData(['src/core/store.js']);

const pesan = (remoteJid, id, participant, pushName, fromMe = false) => ({
  key: { remoteJid, id, participant, fromMe },
  message: { conversation: 'hai' },
  ...(pushName ? { pushName } : {}),
});

test('findRecentPushName: pencocokan digit + entri terbaru menang', () => {
  store.storeMessage(pesan('g1@g.us', 'A1', '628555@s.whatsapp.net', 'Budi Lama'));
  store.storeMessage(pesan('g1@g.us', 'A2', '628555@s.whatsapp.net', 'Budi Baru'));
  assert.equal(store.findRecentPushName('628555@s.whatsapp.net'), 'Budi Baru');
});

test('findRecentPushName: DM (remoteJid = pengirim) & fromMe diabaikan', () => {
  store.storeMessage(pesan('628666@s.whatsapp.net', 'B1', undefined, 'Sari'));
  assert.equal(store.findRecentPushName('628666@s.whatsapp.net'), 'Sari');
  // fromMe = nama sendiri (bot/owner), bukan nama pengirim
  store.storeMessage(pesan('628777@s.whatsapp.net', 'B2', undefined, 'BukanDia', true));
  assert.equal(store.findRecentPushName('628777@s.whatsapp.net'), null);
});

test('findRecentPushName: entri tanpa nama dilewati — pesan bernama terakhir', () => {
  store.storeMessage(pesan('g3@g.us', 'D1', '628999@s.whatsapp.net', 'Tua'));
  store.storeMessage(pesan('g3@g.us', 'D2', '628999@s.whatsapp.net', null));
  assert.equal(store.findRecentPushName('628999@s.whatsapp.net'), 'Tua');
});

test('findRecentPushName: lintas chat tetap ketemu (nama universal per digit)', () => {
  store.storeMessage(pesan('g-lain@g.us', 'E1', '628111@s.whatsapp.net', 'Rina'));
  assert.equal(store.findRecentPushName('628111@s.whatsapp.net'), 'Rina');
});

test('findRecentPushName: tanpa history / input kosong → null', () => {
  assert.equal(store.findRecentPushName('628000-belumada'), null);
  assert.equal(store.findRecentPushName(''), null);
  assert.equal(store.findRecentPushName(null), null);
});
