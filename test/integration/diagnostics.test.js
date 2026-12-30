// Test command diagnostik (.health/.diagnostic/.logs) dengan ctx stub —
// tidak menyentuh WhatsApp, log diarahkan ke file temp.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const logDir = fs.mkdtempSync(path.join(os.tmpdir(), 'shiro-diag-log-'));
process.env.SHIRO_LOG_DIR = logDir;
fs.writeFileSync(
  path.join(logDir, 'shiro.log'),
  [
    JSON.stringify({ ts: '2026-01-01T00:00:00.000Z', level: 'info', ctx: 'main', msg: 'boot' }),
    JSON.stringify({ ts: '2026-01-01T00:00:01.000Z', level: 'error', ctx: 'socket', msg: 'koneksi putus' }),
    JSON.stringify({ ts: '2026-01-01T00:00:02.000Z', level: 'warn', ctx: 'queue', msg: 'penuh' }),
  ].join('\n'),
);

const { handle } = await import('../../src/commands/diagnostics.js');

function stubCtx(overrides = {}) {
  const cards = [];
  const replies = [];
  const docs = [];
  return {
    cards,
    replies,
    docs,
    command: 'health',
    isOwner: true,
    mess: { owner: '628owner' },
    m: { chat: 'chat-1' },
    reply: async (t) => replies.push(t),
    alert: {
      card: async (c) => cards.push(c),
      ownerAccesAlert: async (t) => replies.push(`OWNER:${t}`),
    },
    sock: {
      sendMessage: async (_jid, msg) => docs.push(msg),
    },
    ...overrides,
  };
}

test('.health: kartu status lengkap untuk owner', async () => {
  const ctx = stubCtx({ command: 'health' });
  const handled = await handle(ctx);
  assert.equal(handled, true);
  assert.equal(ctx.cards.length, 1);
  const body = ctx.cards[0].body;
  assert.match(body, /Koneksi/);
  assert.match(body, /Reconnect/);
  assert.match(body, /Plugin/);
  assert.match(body, /Uptime/);
});

test('.health: bukan owner → ditolak, tanpa bocor data', async () => {
  const ctx = stubCtx({ command: 'health', isOwner: false });
  await handle(ctx);
  assert.equal(ctx.cards.length, 0);
  assert.match(ctx.replies[0], /^OWNER:/);
});

test('.diagnostic: merangkum transisi koneksi & error terakhir dari log', async () => {
  const ctx = stubCtx({ command: 'diagnostic' });
  await handle(ctx);
  assert.equal(ctx.cards.length, 1);
  // Log temp berisi 1 error — harus muncul di kartu (atau daftar error bersih
  // kalau logger test belum flush; di sini file ditulis langsung, jadi pasti ada).
  assert.match(ctx.cards[0].body, /Node/);
  assert.match(ctx.cards[0].body, /koneksi putus|Error/);
});

test('.logs: mengirim tail file log sebagai dokumen', async () => {
  const ctx = stubCtx({ command: 'logs' });
  await handle(ctx);
  assert.equal(ctx.docs.length, 1);
  assert.equal(ctx.docs[0].fileName, 'shiro-tail.log');
  const text = ctx.docs[0].document.toString('utf8');
  assert.match(text, /"msg":"boot"/);
  assert.match(text, /"msg":"penuh"/);
});

test('.logs: log kosong → pesan ramah, tanpa dokumen', async () => {
  const backup = fs.readFileSync(path.join(logDir, 'shiro.log'), 'utf8');
  fs.writeFileSync(path.join(logDir, 'shiro.log'), '');
  try {
    const ctx = stubCtx({ command: 'logs' });
    await handle(ctx);
    assert.equal(ctx.docs.length, 0);
    assert.match(ctx.replies[0], /belum ada/i);
  } finally {
    fs.writeFileSync(path.join(logDir, 'shiro.log'), backup);
  }
});

test('command lain di modul ini tidak ditangani (return false)', async () => {
  const ctx = stubCtx({ command: 'bukan' });
  assert.equal(await handle(ctx), false);
});