// Test kartu pesan (AlertMessage.card): header + body + tombol, fallback
// teks kalau kirim interaktif gagal — dekorasi tidak boleh mematikan pesan.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { importWithTestData } from '../helper.js';

const { alert } = await importWithTestData(['src/lib/alert.js']);

function mockSock() {
  const terkirim = [];
  return {
    terkirim,
    sendMessage: async (j, c, o) => {
      terkirim.push({ jid: j, content: c, opts: o });
      return { id: 'terkirim' };
    },
  };
}

const m = { chat: '6280@s.whatsapp.net', key: { id: 'x' } };

test('card: header foto + body berjudul + tombol default', async () => {
  const sock = mockSock();
  const out = await new alert.AlertMessage(sock, m).card({
    title: 'Saldo & Limit',
    body: 'isi saldo',
    thumbUrl: 'http://x/y.jpg',
  });

  assert.equal(out.id, 'terkirim');
  const pesan = sock.terkirim[0].content;
  assert.equal(pesan.interactive.header.image.url, 'http://x/y.jpg');
  assert.match(pesan.interactive.body, /【 Saldo & Limit 】/);
  assert.match(pesan.interactive.body, /isi saldo/);
  assert.equal(pesan.interactive.footer, '◇ ꜱʜɪʀᴏ ʙᴏᴛ ◇');
  assert.equal(pesan.interactive.nativeFlow.buttons.length, 2);
  assert.equal(pesan.interactive.nativeFlow.buttons[0].id, '.menu');
  assert.equal(sock.terkirim[0].opts.quoted, m); // quoted ke pesan user
});

test('card: header Buffer gambar diteruskan apa adanya (banner dinamis)', async () => {
  const sock = mockSock();
  const buf = Buffer.from('bukan-url');
  await new alert.AlertMessage(sock, m).card({ body: 'x', thumbUrl: buf });
  assert.equal(sock.terkirim[0].content.interactive.header.image, buf);
});

test('card: tombol custom diteruskan apa adanya', async () => {
  const sock = mockSock();
  const tombol = [{ type: 'quick_reply', id: '.checkin', text: '🎁 Checkin' }];
  await new alert.AlertMessage(sock, m).card({
    title: 'Checkin',
    body: 'ok',
    thumbUrl: 'http://x/y.jpg',
    buttons: tombol,
  });
  assert.deepEqual(
    sock.terkirim[0].content.interactive.nativeFlow.buttons,
    tombol,
  );
});

test('card: tanpa thumbUrl → tanpa header, tetap terkirim', async () => {
  const sock = mockSock();
  await new alert.AlertMessage(sock, m).card({ body: 'teks saja' });
  const pesan = sock.terkirim[0].content;
  assert.equal(pesan.interactive.header, undefined);
  assert.equal(pesan.interactive.body, 'teks saja');
});

test('card: interactive gagal → fallback teks, isi tetap utuh', async () => {
  const terkirim = [];
  const sock = {
    sendMessage: async (_j, c) => {
      if (c.interactive) throw new Error('server menolak');
      terkirim.push(c);
      return { id: 'fallback' };
    },
  };
  const out = await new alert.AlertMessage(sock, m).card({
    title: 'Info Grup',
    body: 'data grup',
    thumbUrl: 'http://x/y.jpg',
  });

  assert.equal(out.id, 'fallback');
  assert.match(terkirim[0].text, /【 Info Grup 】/);
  assert.match(terkirim[0].text, /data grup/);
});

test('card: mentions + override chat/quoted untuk event grup', async () => {
  const sock = mockSock();
  await new alert.AlertMessage(sock, m).card({
    title: 'Shiro Group',
    body: '@6281 join',
    thumbUrl: 'http://x/y.jpg',
    mentions: ['6281@s.whatsapp.net'],
    chat: '120363@g.us',
    quoted: null,
  });

  const { jid, content, opts } = sock.terkirim[0];
  assert.equal(jid, '120363@g.us'); // tujuan = chat override, bukan m.chat
  assert.deepEqual(content.contextInfo.mentionedJid, ['6281@s.whatsapp.net']);
  assert.equal(content.contextInfo.forwardingScore, 999); // label channel tetap
  assert.equal(opts?.quoted, undefined); // event grup bukan balasan pesan user
});

test('send lama (alert owner dll) delegasi ke card — format tidak berubah', async () => {
  const sock = mockSock();
  await new alert.AlertMessage(sock, m).send('khusus owner', 'OWNER ONLY', 'owner');
  const pesan = sock.terkirim[0].content;
  assert.equal(pesan.interactive.header.image.url, alert.ALERT_THUMBS.owner);
  assert.match(pesan.interactive.body, /【 OWNER ONLY 】/);
  assert.match(pesan.interactive.body, /khusus owner/);
});
