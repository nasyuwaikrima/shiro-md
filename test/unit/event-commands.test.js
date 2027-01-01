// Test command event komunitas.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { importWithTestData } from '../helper.js';

const { groups, event, group } = await importWithTestData([
  'src/lib/groups.js',
  'src/lib/event.js',
  'src/commands/group.js',
]);

let CHAT = 'g-event@g.us';
let n = 0;

function grupBaru() {
  CHAT = `g-event${++n}@g.us`;
  groups.setGroupPremium(CHAT, null);
  return CHAT;
}

function ctx(text, overrides = {}) {
  /** @type {{ reply: string[], adminAlert: string[], premium: string[] }} */
  const sent = { reply: [], adminAlert: [], premium: [] };
  const parts = String(text).trim().split(/\s+/).filter(Boolean);
  const c = {
    m: { chat: CHAT, key: { id: 'x' }, sender: '628100@s.whatsapp.net' },
    sock: { sendMessage: async () => ({}) },
    text: parts.slice(1).join(' '),
    args: parts.slice(1),
    command: parts[0].toLowerCase(),
    isGroup: true,
    isOwner: false,
    isAdmins: true,
    isBotAdmins: true,
    senderPn: '628100@s.whatsapp.net',
    mess: { group: 'Khusus grup', admin: 'Khusus admin' },
    can: () => false,
    reply: async (t) => sent.reply.push(t),
    alert: {
      send: async (msg, title) => sent.adminAlert.push(title || msg),
      premiumAlert: async (msg) => sent.premium.push(msg),
      card: async () => ({}),
    },
    ...overrides,
  };
  return { ctx: c, sent };
}

test('event: grup free ditolak', async () => {
  grupBaru();
  groups.setGroupPremium(CHAT, 0);
  const { ctx: c, sent } = ctx('rsvp rekap', { isAdmins: false });
  await group.handle(c);
  assert.equal(sent.premium.length, 1);
});

test('.rsvp: buat, konfirmasi, rekap, tutup', async () => {
  grupBaru();
  const buat = ctx('rsvp buat Syukuran Kiloan|2027-01-20|Aula masjid');
  await group.handle(buat.ctx);
  assert.match(buat.sent.reply[0], /Syukuran/);

  await group.handle(ctx('rsvp hadir').ctx);
  const rekap = ctx('rsvp');
  await group.handle(rekap.ctx);
  assert.match(rekap.sent.reply[0], /hadir|Hadir/i);

  const tutup = ctx('rsvp tutup');
  await group.handle(tutup.ctx);
  assert.match(tutup.sent.reply[0], /ditutup/);
});

test('.polling & .ulang & .tamu', async () => {
  grupBaru();
  const buat = ctx('polling buat Jadwal kajian|Jumat sore|Malam Minggu|Minggu pagi');
  await group.handle(buat.ctx);
  assert.match(buat.sent.reply[0], /Polling/);

  const pilih = ctx('polling 2');
  await group.handle(pilih.ctx);
  assert.match(pilih.sent.reply[0], /memilih|Malam/i);

  const rekap = ctx('polling');
  await group.handle(rekap.ctx);
  assert.match(rekap.sent.reply[0], /Malam/i);

  const ulang = ctx('ulang set Kajian Rutin|mingguan|19:00|6 ');
  await group.handle(ulang.ctx);
  assert.match(ulang.sent.reply[0], /Kajian Rutin/);

  const ulangList = ctx('ulang');
  await group.handle(ulangList.ctx);
  assert.match(ulangList.sent.reply[0], /Kajian/);

  await group.handle(ctx('tamu add Bu Sari|keluarga|kirim ').ctx);
  await group.handle(ctx('tamu rsvp Bu Sari|hadir ').ctx);
  const tamu = ctx('tamu');
  await group.handle(tamu.ctx);
  assert.match(tamu.sent.reply[0], /Sari|keluarga/i);
});

test('.undangan & .bagi & .undian & .kask & .pinjam & .pertumbuhan', async () => {
  grupBaru();
  const undangan = ctx('undangan pernikahan|Ahmad|Fatimah|2027-02-20|08:00|Masjid Agung|Keluarga Besar Hasan');
  await group.handle(undangan.ctx);
  assert.match(undangan.sent.reply[0], /Ahmad/);

  const bagi = ctx('bagi 2 Ali,Budi,Cici,Dodi,Edi');
  await group.handle(bagi.ctx);
  assert.match(bagi.sent.reply[0], /Kelompok|kelompok/i);

  const undian = ctx('undian 1 Ali,Budi,Cici');
  await group.handle(undian.ctx);
  assert.match(undian.sent.reply[0], /Ali|Budi|Cici/);

  await group.handle(ctx('kask catat masuk|500000|iuran').ctx);
  const saldo = ctx('kask saldo');
  await group.handle(saldo.ctx);
  assert.match(saldo.sent.reply[0], /Rp 500\.000/);

  await group.handle(ctx('pinjam add Speaker|2 ').ctx);
  await group.handle(ctx('pinjam ambil Speaker|1|Budi').ctx);
  const barang = ctx('pinjam list');
  await group.handle(barang.ctx);
  assert.match(barang.sent.reply[0], /Speaker/);

  const pertumbuhan = ctx('pertumbuhan 2027-01|45');
  await group.handle(pertumbuhan.ctx);
  assert.match(pertumbuhan.sent.reply[0], /45 member/i);

  const salah = ctx('bagi 3 Ali');
  await group.handle(salah.ctx);
  assert.match(salah.sent.reply[0], /❌/);
});
