// Test regresi dispatch: SEMUA command di registry dipanggil dengan mock
// ctx lengkap. Command yang crash ReferenceError/TypeError (variabel tidak
// didestructure, dst) = gagal — ini yang bikin "command ada tapi hasil
// nihil". Command yang butuh jaringan lolos lewat timeout, bukan crash.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { importWithTestData } from './helper.js';

const { index, registry } = await importWithTestData([
  'src/commands/index.js',
  'src/lib/registry.js',
]);

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function buatCtx(command) {
  return {
    m: {
      key: { remoteJid: '628000@s.whatsapp.net', id: 'x', fromMe: false },
      chat: '628000@s.whatsapp.net',
      sender: '628000@s.whatsapp.net',
      text: command,
      body: '.' + command,
      mentionedJid: [],
    },
    sock: {
      sendMessage: async () => ({}),
      sendPresenceUpdate: async () => {},
      groupParticipantsUpdate: async () => {},
      groupSettingUpdate: async () => {},
      groupInviteCode: async () => 'abc',
      groupRevokeInvite: async () => {},
      sendContact: async () => {},
      readMessages: async () => {},
      removeProfilePicture: async () => {},
      user: { id: 'bot@s.whatsapp.net' },
    },
    conn: {},
    alert: {
      send: async () => {},
      card: async () => ({}),
      ownerAccesAlert: async () => {},
      premiumAlert: async () => {},
      limitAlert: async () => {},
      proccessAlert: async () => {},
      queryAlert: async () => {},
      sendProcessingSticker: async () => true,
    },
    reply: async () => {},
    command,
    prefix: '.',
    cmd: '.' + command,
    text: '',
    args: [],
    q: '',
    isCmd: true,
    isGroup: false,
    isOwner: true,
    isOwn: true,
    isAdmins: true,
    isBotAdmins: true,
    isPremium: false,
    participants: [
      { id: 'a@s.whatsapp.net', admin: 'admin' },
      { id: 'b@s.whatsapp.net' },
    ],
    groupMetadata: { subject: 'G', announce: false, creation: 1600000000 },
    groupName: 'G',
    groupOwner: 'own@s.whatsapp.net',
    mess: {},
    quoted: null,
    botNumber: 'bot@s.whatsapp.net',
    pushname: 'Tes',
    mime: '',
    user: { limit: 10, balance: 0, level: 1 },
  };
}

const daftar = [];
for (const [cat, items] of Object.entries(registry.buildRegistry())) {
  for (const it of items) daftar.push({ cat, cmd: it.cmd });
}

test(`semua ${daftar.length} command registry ter-handle tanpa crash variabel`, async () => {
  const bug = [];
  const takDikenal = [];

  for (const { cmd } of daftar) {
    const ctx = buatCtx(cmd);
    try {
      const handled = await Promise.race([
        index.dispatchCommand(ctx),
        sleep(4000).then(() => 'TIMEOUT'),
      ]);
      // TIMEOUT = butuh jaringan (download dll) — bukan crash, dilewati.
      if (handled === 'TIMEOUT') continue;
      if (!handled) takDikenal.push(cmd);
    } catch (err) {
      if (/^(ReferenceError|TypeError|SyntaxError)$/.test(err.name)) {
        bug.push(`${cmd}: ${err.name}: ${err.message}`);
      }
      // Error lain (fetch gagal dll) = jalur jaringan — bukan bug dispatch.
    }
  }

  assert.deepEqual(bug, [], 'command crash karena bug variabel');
  assert.deepEqual(takDikenal, [], 'command registry tidak ke-handle dispatch');
});

test('.groupinfo di grup: kartu berisi data asli (nama, member, admin, tier)', async () => {
  const kartu = [];
  const ctx = buatCtx('groupinfo');
  ctx.isGroup = true;
  ctx.alert.card = async (c) => {
    kartu.push(c);
    return {};
  };

  const handled = await index.dispatchCommand(ctx);
  assert.equal(handled, true);
  assert.equal(kartu.length, 1);
  const teks = `${kartu[0].title}\n${kartu[0].body}`;
  assert.match(teks, /Info Grup/);
  assert.match(teks, /Nama\s+: G/);
  assert.match(teks, /Member: 2 \(admin 1\)/);
  assert.match(teks, /@own/); // owner grup tercantum
  assert.match(teks, /Dibuat: /); // tanggal dari groupMetadata.creation
});

test('dispatch: command dikenal yang early-reply tidak dikartukan "tidak ditemukan"', async () => {
  // Konvensi `return reply(...)`/`return alert.queryAlert(...)` (contoh
  // .kalk tanpa argumen) membalik undefined/falsy — dispatcher harus tetap
  // menganggap command tertangani, bukan mengirim kartu "Command Tidak
  // Ditemukan" di atas balasan benar.
  const kartu = [];
  const balasan = [];
  const ctx = buatCtx('kalk');
  ctx.reply = async (t) => balasan.push(t);
  ctx.alert.card = async (c) => kartu.push(c);
  ctx.alert.queryAlert = async (t) => balasan.push(t);

  const handled = await index.dispatchCommand(ctx);
  assert.equal(handled, true);
  assert.equal(kartu.length, 0);
  assert.ok(balasan.some((t) => /Contoh: \.kalk/.test(t)));
});

test('dispatch: command tak dikenal tetap dapat kartu kemiripan', async () => {
  const kartu = [];
  const ctx = buatCtx('zzzzzzzz');
  ctx.alert.card = async (c) => kartu.push(c);

  const handled = await index.dispatchCommand(ctx);
  assert.equal(handled, true);
  assert.equal(kartu.length, 1);
  assert.match(kartu[0].title, /Tidak Ditemukan/);
});

test('dispatch: command plugin (pluginHandled) tidak dikartukan', async () => {
  const kartu = [];
  const ctx = buatCtx('plgtes'); // tidak ada di registry bawaan
  ctx.pluginHandled = true;
  ctx.alert.card = async (c) => kartu.push(c);

  const handled = await index.dispatchCommand(ctx);
  assert.equal(handled, true);
  assert.equal(kartu.length, 0);
});
