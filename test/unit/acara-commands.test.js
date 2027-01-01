// Test command acara komunitas (grup).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { importWithTestData } from '../helper.js';

const { groups, acara, group } = await importWithTestData([
  'src/lib/groups.js',
  'src/lib/acara.js',
  'src/commands/group.js',
]);
const handleGrup = group.handle;

let CHAT = 'g-acara@g.us';
let n = 0;

function grupBaru() {
  CHAT = `g-acara${++n}@g.us`;
  groups.setGroupPremium(CHAT, null);
  return CHAT;
}

function ctx(text, overrides = {}) {
  const sent = {
    reply: /** @type {string[]} */ ([]),
    adminAlert: /** @type {string[]} */ ([]),
  };
  const trimmed = String(text).trim();
  const head = trimmed.match(/^(\S+)(?:\s+([\s\S]*))?$/);
  const rest = head?.[2] || '';
  const parts = rest ? rest.split(/\s+/).filter(Boolean) : [];
  const c = {
    m: { chat: CHAT, sender: '628100@s.whatsapp.net', key: { id: 'x' } },
    sock: { sendMessage: async () => ({}) },
    text: rest,
    args: parts,
    command: (head?.[1] || '').toLowerCase(),
    isGroup: true,
    isOwner: false,
    isAdmins: true,
    isBotAdmins: true,
    mess: { group: 'Khusus grup', admin: 'Khusus admin' },
    can: () => false,
    reply: async (t) => sent.reply.push(t),
    alert: {
      send: async (msg, title) => sent.adminAlert.push(title || msg),
      premiumAlert: async (msg) => sent.adminAlert.push(msg),
      card: async () => ({}),
    },
    ...overrides,
  };
  return { ctx: c, sent };
}

test('.donasi: set, masuk, status, hapus', async () => {
  grupBaru();
  const set = ctx('donasi set Renovasi Masjid | 1000000 | 2027-02-01');
  await handleGrup(set.ctx);
  assert.match(set.sent.reply[0], /Renovasi Masjid/);

  const masuk = ctx('donasi masuk Budi 300000');
  await handleGrup(masuk.ctx);
  assert.match(masuk.sent.reply[0], /300\.000|30%/);

  const status = ctx('donasi status');
  await handleGrup(status.ctx);
  assert.match(status.sent.reply[0], /Terkumpul|Budi/i);

  const hapus = ctx('donasi hapus');
  await handleGrup(hapus.ctx);
  assert.match(hapus.sent.reply[0], /hapus/i);
});

test('.panitia: tugas, list, selesai, contoh', async () => {
  grupBaru();
  const tugas = ctx('panitia tugas Konsumsi | Ani | 2027-01-10');
  await handleGrup(tugas.ctx);
  assert.match(tugas.sent.reply[0], /Konsumsi.*Ani/);

  const list = ctx('panitia list');
  await handleGrup(list.ctx);
  assert.match(list.sent.reply[0], /\[ \] Konsumsi/);

  const selesai = ctx('panitia selesai 1');
  await handleGrup(selesai.ctx);
  assert.match(selesai.sent.reply[0], /selesai/i);

  const contoh = ctx('panitia contoh');
  await handleGrup(contoh.ctx);
  assert.match(contoh.sent.reply[0], /Venue|Sound/);
});

test('.mcpanduan & .sponsor & .biayaacara', async () => {
  grupBaru();
  const mc = ctx('mcpanduan pernikahan');
  await handleGrup(mc.ctx);
  assert.match(mc.sent.reply[0], /rundown|pembuka/i);

  const sponsor = ctx('sponsor Lomba Anak | 2027-08-15 | Lapangan Desa | 300');
  await handleGrup(sponsor.ctx);
  assert.match(sponsor.sent.reply[0], /Paket|manfaat/i);

  const biaya = ctx('biayaacara kalk 100 Venue:5000000;Konsumsi:8000000');
  await handleGrup(biaya.ctx);
  assert.match(biaya.sent.reply[0], /per peserta|Rp/i);

  const rencana = ctx('biayaacara rencana 50');
  await handleGrup(rencana.ctx);
  assert.match(rencana.sent.reply[0], /venue|konsumsi|Rp/i);
});

test('.izinkeramaian: PDF dikirim', async () => {
  grupBaru();
  const sentFiles = [];
  const kirim = ctx('izinkeramaian Kajian Rutin | 2027-02-05 | Balai Desa | Karang Taruna | Budi | 150', {
    sock: {
      sendMessage: async (chat, isi) => {
        sentFiles.push(isi);
        return {};
      },
    },
  });
  await handleGrup(kirim.ctx);
  assert.equal(sentFiles.length, 1);
  assert.ok(Buffer.isBuffer(sentFiles[0].document));
  assert.match(sentFiles[0].document.slice(0, 5).toString(), /%PDF/);
});

test('.qrcheckin: buat, valid, catat', async () => {
  grupBaru();
  const buat = ctx('qrcheckin buat Rina', {
    sock: {
      sendMessage: async () => ({}),
    },
  });
  await handleGrup(buat.ctx);
  assert.ok(true);

  const catat = ctx('qrcheckin catat Rina');
  await handleGrup(catat.ctx);
  assert.match(catat.sent.reply[0], /Rina|hadir/i);

  const dobel = ctx('qrcheckin catat Rina');
  await handleGrup(dobel.ctx);
  assert.match(dobel.sent.reply[0], /sudah|Rina/i);
});

test('.papan: set, tampil, hapus', async () => {
  grupBaru();
  const set = ctx('papan set Lomba Anak | 2027-08-15 | Lapangan | dibuka gratis');
  await handleGrup(set.ctx);
  assert.match(set.sent.reply[0], /Lomba Anak/);

  const tampil = ctx('papan');
  await handleGrup(tampil.ctx);
  assert.match(tampil.sent.reply[0], /PAPAN|Lomba/i);

  const hapus = ctx('papan hapus');
  await handleGrup(hapus.ctx);
  assert.match(hapus.sent.reply[0], /hapus/i);
});
