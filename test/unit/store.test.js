// Test store in-memory: index jid+id (TD-16), cap FIFO, index basi bersih.
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  storeMessage,
  loadMessage,
  getStoredMessage,
} from '../../src/core/store.js';

function msg(jid, id, text = 'isi', fromMe = false) {
  return { key: { remoteJid: jid, id, fromMe }, message: { conversation: text } };
}

test('storeMessage + loadMessage round-trip via index', () => {
  const m = msg('chat1@s.whatsapp.net', 'IDX-1', 'halo');
  storeMessage(m);
  assert.equal(loadMessage('chat1@s.whatsapp.net', 'IDX-1'), m);
  assert.equal(loadMessage('chat1@s.whatsapp.net', 'IDX-X'), null);
  assert.equal(loadMessage('chat2@s.whatsapp.net', 'IDX-1'), null);
});

test('getStoredMessage tetap jalan (key termasuk fromMe)', () => {
  const m = msg('chat1@s.whatsapp.net', 'GET-1', 'x', true);
  storeMessage(m);
  assert.deepEqual(getStoredMessage(m.key), m.message);
});

test('cap FIFO 5000 — pesan tertua hilang, terbaru ada', () => {
  for (let i = 0; i < 5200; i++) {
    storeMessage(msg('flood@s.whatsapp.net', `F-${i}`));
  }
  assert.equal(loadMessage('flood@s.whatsapp.net', 'F-0'), null, 'terlama ter-evict');
  assert.ok(loadMessage('flood@s.whatsapp.net', 'F-5199'), 'terbaru harus ada');
});

test('index basi tidak mengembalikan pesan yang sudah ter-evict', () => {
  for (let i = 0; i < 5100; i++) {
    storeMessage(msg('stale@s.whatsapp.net', `S-${i}`));
  }
  // S-0 sudah ter-evict dari messages; lookup pertamanya bersih-bersih index.
  assert.equal(loadMessage('stale@s.whatsapp.net', 'S-0'), null);
  assert.equal(loadMessage('stale@s.whatsapp.net', 'S-0'), null);
});

test('pesan yang sama disimpan dua kali → satu entri, versi terakhir', () => {
  storeMessage(msg('dup@s.whatsapp.net', 'D-1', 'v1'));
  storeMessage(msg('dup@s.whatsapp.net', 'D-1', 'v2'));
  const found = loadMessage('dup@s.whatsapp.net', 'D-1');
  assert.equal(found?.message?.conversation, 'v2');
});