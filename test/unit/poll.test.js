// Test command .poll — polling WhatsApp native: validasi format/batas dan
// payload sendMessage ({ poll: { name, values, selectableCount } }).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { importWithTestData } from '../helper.js';

const { group } = await importWithTestData(['src/commands/group.js']);

/** Dispatcher memperlakukan return truthy sebagai "ditangani" — Promise selalu truthy. */
async function jalankan(ctx) {
  const hasil = group.handle(ctx);
  assert.ok(hasil);
  return hasil;
}

function buatCtx(text, overrides = {}) {
  /** @type {{ reply: string[], adminAlert: string[], terkirim: Array<{ jid: string, content: any }> }} */
  const sent = { reply: [], adminAlert: [], terkirim: [] };
  const parts = String(text || '').trim().split(/\s+/).filter(Boolean);
  const ctx = {
    m: { chat: 'g-poll@g.us', key: { id: 'x' }, sender: 'admin1@s.whatsapp.net' },
    sock: {
      sendMessage: async (jid, content) => {
        sent.terkirim.push({ jid, content });
        return { key: { id: 'y' } };
      },
    },
    text: parts.slice(1).join(' '),
    args: parts.slice(1),
    command: 'poll',
    reply: async (t) => {
      sent.reply.push(t);
    },
    alert: {
      send: async (msg, title) => {
        sent.adminAlert.push(title || msg);
      },
      premiumAlert: async () => {},
      limitAlert: async () => {},
      card: async () => ({}),
    },
    isGroup: true,
    isOwner: false,
    isAdmins: true,
    isBotAdmins: true,
    mess: { group: 'Khusus grup', admin: 'Khusus admin' },
    can: () => false,
    ...overrides,
  };
  return { ctx, sent };
}

test('.poll tanpa pemisah → bantuan format, tidak mengirim apa pun', async () => {
  const { ctx, sent } = buatCtx('poll');
  await jalankan(ctx);
  assert.equal(sent.terkirim.length, 0);
  assert.match(sent.reply[0], /Format: \.poll/);
});

test('.poll valid → payload poll single-select terkirim', async () => {
  const { ctx, sent } = buatCtx('poll Rapat Jumat? | Pagi | Sore');
  await jalankan(ctx);
  assert.equal(sent.terkirim.length, 1);
  assert.deepEqual(sent.terkirim[0].content.poll, {
    name: 'Rapat Jumat?',
    values: ['Pagi', 'Sore'],
    selectableCount: 1,
  });
  assert.match(sent.reply[0], /Polling "Rapat Jumat\?" dibuat \(2 pilihan\)/);
});

test('.poll < 2 pilihan / > 12 pilihan → ditolak', async () => {
  const satu = buatCtx('poll Q | cuma satu');
  await jalankan(satu.ctx);
  assert.match(satu.sent.reply[0], /Minimal 2 pilihan/);
  assert.equal(satu.sent.terkirim.length, 0);

  const banyak = buatCtx(`poll Q | ${Array.from({ length: 13 }, (_, i) => `p${i}`).join(' | ')}`);
  await jalankan(banyak.ctx);
  assert.match(banyak.sent.reply[0], /Maksimal 12 pilihan/);
  assert.equal(banyak.sent.terkirim.length, 0);
});

test('.poll pertanyaan/pilihan kepanjangan → ditolak dengan batas', async () => {
  const q = buatCtx(`poll ${'x'.repeat(201)} | a | b`);
  await jalankan(q.ctx);
  assert.match(q.sent.reply[0], /maksimal 200 karakter/);

  const p = buatCtx(`poll Q | ${'y'.repeat(51)} | b`);
  await jalankan(p.ctx);
  assert.match(p.sent.reply[0], /melebihi 50 karakter/);
});

test('.poll pilihan duplikat → ditolak', async () => {
  const { ctx, sent } = buatCtx('poll Q | ya | tidak | ya');
  await jalankan(ctx);
  assert.match(sent.reply[0], /ada dua/);
  assert.equal(sent.terkirim.length, 0);
});

test('.poll bukan admin / bukan grup → ditolak', async () => {
  const member = buatCtx('poll Q | a | b', { isAdmins: false });
  await jalankan(member.ctx);
  assert.equal(member.sent.adminAlert.length, 1);
  assert.equal(member.sent.terkirim.length, 0);

  const privat = buatCtx('poll Q | a | b', { isGroup: false });
  await jalankan(privat.ctx);
  assert.equal(privat.sent.reply[0], 'Khusus grup');
});

test('.poll gagal kirim (ditolak server) → pesan ramah, bukan crash', async () => {
  const { ctx, sent } = buatCtx('poll Q | a | b', {
    sock: {
      sendMessage: async () => {
        throw new Error('boom');
      },
    },
  });
  await jalankan(ctx);
  assert.equal(sent.terkirim.length, 0);
  assert.match(sent.reply[0], /Gagal membuat polling/);
});
