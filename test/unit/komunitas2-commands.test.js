// Test command kelola komunitas (grup).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { importWithTestData } from '../helper.js';

const { groups, group } = await importWithTestData([
  'src/lib/groups.js',
  'src/lib/komunitas2.js',
  'src/commands/group.js',
]);
const handleGrup = group.handle;

let CHAT = 'g-kom2@g.us';
let n = 0;

function grupBaru() {
  CHAT = `g-kom2${++n}@g.us`;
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

test('.prestasi: tambah, list, rekap', async () => {
  grupBaru();
  const tambah = ctx('prestasi tambah Rina | Juara 2 lari 5K | 2025 | provinsi');
  await handleGrup(tambah.ctx);
  assert.match(tambah.sent.reply[0], /Rina/);

  const list = ctx('prestasi list');
  await handleGrup(list.ctx);
  assert.match(list.sent.reply[0], /Juara 2/);

  const rekap = ctx('prestasi rekap');
  await handleGrup(rekap.ctx);
  assert.match(rekap.sent.reply[0], /1|provinsi/i);
});

test('.apresiasi: buka, nominasi, tutup', async () => {
  grupBaru();
  const buka = ctx('apresiasi buka 2027-01 Dewi');
  await handleGrup(buka.ctx);
  assert.match(buka.sent.reply[0], /Januari 2027/);

  const nom1 = ctx('apresiasi nominasi Rina Rajin bantu kegiatan');
  await handleGrup(nom1.ctx);
  assert.match(nom1.sent.reply[0], /Rina/);

  const nom2 = ctx('apresiasi nominasi Rina Sopan ke anggota baru');
  await handleGrup(nom2.ctx);
  assert.ok(nom2.sent.reply[0]);

  const tutup = ctx('apresiasi tutup');
  await handleGrup(tutup.ctx);
  assert.match(tutup.sent.reply[0], /Rina|Pemenang/i);
});

test('.kontak: tambah, cari, darurat', async () => {
  grupBaru();
  const tambah = ctx('kontak tambah Bidan Sari | kesehatan | 081234567890 | siap 24 jam');
  await handleGrup(tambah.ctx);
  assert.match(tambah.sent.reply[0], /Bidan Sari/);

  const cari = ctx('kontak cari bidan');
  await handleGrup(cari.ctx);
  assert.match(cari.sent.reply[0], /Bidan Sari|kesehatan/i);

  const darurat = ctx('kontak darurat');
  await handleGrup(darurat.ctx);
  assert.match(darurat.sent.reply[0], /Bidan|kesehatan/i);
});

test('.pengurus & .adart & .bentukkomunitas & .grupsehat & .kodeetik', async () => {
  grupBaru();
  const pengurus = ctx('pengurus masjid');
  await handleGrup(pengurus.ctx);
  assert.match(pengurus.ctx && pengurus.sent.reply[0], /ketua|sekretaris/i);

  const adart = ctx('adart Karang Taruna Muda | kepemudaan | 2020-05-17');
  await handleGrup(adart.ctx);
  assert.match(adart.sent.reply[0], /Pasal/);

  const bentuk = ctx('bentukkomunitas bentuk');
  await handleGrup(bentuk.ctx);
  assert.match(bentuk.ctx && bentuk.sent.reply[0], /AD|nama|grup/i);

  const sehat = ctx('grupsehat aturan');
  await handleGrup(sehat.ctx);
  assert.match(sehat.ctx && sehat.sent.reply[0], /aturan|contoh/i);

  const etik = ctx('kodeetik Pemuda Desa | jujur;disiplin;gotong royong');
  await handleGrup(etik.ctx);
  assert.match(etik.sent.reply[0], /Pemuda Desa|sanksi/i);
});

test('.sanksi: catat, status', async () => {
  grupBaru();
  const catat = ctx('sanksi catat Doni | peringatan | spam stiker terus');
  await handleGrup(catat.ctx);
  assert.match(catat.sent.reply[0], /Doni/);

  const status = ctx('sanksi status Doni');
  await handleGrup(status.ctx);
  assert.match(status.sent.reply[0], /peringatan/i);
});

test('.atribut: tambah, update, list', async () => {
  grupBaru();
  const tambah = ctx('atribut tambah Bendera | 5 | baik | gudang balai');
  await handleGrup(tambah.ctx);
  assert.match(tambah.sent.reply[0], /Bendera/);

  const idAtr = tambah.sent.reply[0].match(/atr-\w+/)?.[0] || 'atr-x';
  const update = ctx(`atribut update ${idAtr} | 7 | perlu_reparasi`);
  await handleGrup(update.ctx);
  assert.match(update.sent.reply[0], /Bendera|7/);

  const list = ctx('atribut list');
  await handleGrup(list.ctx);
  assert.match(list.sent.reply[0], /Bendera/);
});
