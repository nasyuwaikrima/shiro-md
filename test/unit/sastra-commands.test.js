// Test command sastra & menulis.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { importWithTestData } from '../helper.js';

const { utility } = await importWithTestData(['src/lib/sastra.js', 'src/commands/utility.js']);
const handle = utility.handle;

function ctx(text, overrides = {}) {
  const sent = {
    reply: /** @type {string[]} */ ([]),
    premium: /** @type {string[]} */ ([]),
  };
  const trimmed = String(text).trim();
  const head = trimmed.match(/^(\S+)(?:\s+([\s\S]*))?$/);
  const rest = head?.[2] || '';
  const parts = rest ? rest.split(/\s+/).filter(Boolean) : [];
  const c = {
    m: { chat: '6281@s.whatsapp.net', sender: '6281@s.whatsapp.net', key: { id: 'x' } },
    sock: { sendMessage: async () => ({}) },
    text: rest,
    args: parts,
    command: (head?.[1] || '').toLowerCase(),
    isPremium: true,
    isOwner: false,
    reply: async (t) => sent.reply.push(t),
    alert: {
      card: async () => ({}),
      premiumAlert: async (t) => sent.premium.push(t),
    },
    ...overrides,
  };
  return { ctx: c, sent };
}

test('sastra: pengguna free ditolak (yang premium)', async () => {
  for (const cmd of ['kutipan', 'baca', 'pustaka']) {
    const { ctx: c, sent } = ctx(cmd, { isPremium: false });
    await handle(c);
    assert.equal(sent.premium.length, 1, cmd);
  }
});

test('.majas & .istilahsastra & .drama & .padanan', async () => {
  const majas = ctx('majas metafora');
  await handle(majas.ctx);
  assert.match(majas.sent.reply[0], /Perbandingan langsung/);

  const istilah = ctx('istilahsastra klimaks');
  await handle(istilah.ctx);
  assert.match(istilah.sent.reply[0], /Puncak/);

  const drama = ctx('drama musikal');
  await handle(drama.ctx);
  assert.match(drama.sent.reply[0], /lagu/);

  const padanan = ctx('padanan deadline');
  await handle(padanan.ctx);
  assert.match(padanan.sent.reply[0], /tenggat/i);

  const padananSalah = ctx('padanan kereta luar angkasa');
  await handle(padananSalah.ctx);
  assert.match(padananSalah.sent.reply[0], /❌/);
});

test('.haiku & .senryu & .intrinsik', async () => {
  const haiku = ctx('haiku alam');
  await handle(haiku.ctx);
  assert.match(haiku.sent.reply[0], /5-7-5/);

  const senryu = ctx('senryu');
  await handle(senryu.ctx);
  assert.match(senryu.sent.reply[0], /Senryu/);

  const intrinsik = ctx('intrinsik tokoh=Aminah latar=desa pesisir konflik=perang memisahkan keluarga');
  await handle(intrinsik.ctx);
  assert.match(intrinsik.sent.reply[0], /Aminah/);

  const intrinsikSalah = ctx('intrinsik tokoh=Aminah');
  await handle(intrinsikSalah.ctx);
  assert.match(intrinsikSalah.sent.reply[0], /❌/);
});

test('.pidato & .esaibeasiswa & .namapena & .biope', async () => {
  const pidato = ctx('pidato Perpisahan | guru & siswa | 3 | kenangan;syukur');
  await handle(pidato.ctx);
  assert.match(pidato.sent.reply[0], /Perpisahan/);

  const pidatoSalah = ctx('pidato');
  await handle(pidatoSalah.ctx);
  assert.match(pidatoSalah.sent.reply[0], /❌/);

  const esai = ctx('esaibeasiswa LPDP');
  await handle(esai.ctx);
  assert.match(esai.sent.reply[0], /kontribusi/i);

  const pena = ctx('namapena fantasi');
  await handle(pena.ctx);
  assert.match(pena.sent.reply[0], /Nama Pena/);

  const bio = ctx('biope Bayu Aksara | fantasi | mitos nusantara');
  await handle(bio.ctx);
  assert.match(bio.sent.reply[0], /Bayu Aksara/);
});

test('.kutipan: mulai, jawab, batal', async () => {
  const mulai = ctx('kutipan');
  await handle(mulai.ctx);
  assert.match(mulai.sent.reply[0], /A\./);

  const jawab = ctx('kutipan A');
  await handle(jawab.ctx);
  assert.match(jawab.sent.reply[0], /Benar|Salah/);

  const batal = ctx('kutipan batal');
  await handle(batal.ctx);
  assert.match(batal.sent.reply[0], /dibatalkan|Tidak ada/);
});

test('.baca: catat, progres, selesai, hapus', async () => {
  const catat = ctx('baca catat Sapiens | 120 | 480');
  await handle(catat.ctx);
  assert.match(catat.sent.reply[0], /Sapiens/);

  const progres = ctx('baca progres');
  await handle(progres.ctx);
  assert.match(progres.sent.reply[0], /120\/480/);

  const selesai = ctx('baca selesai Sapiens');
  await handle(selesai.ctx);
  assert.match(selesai.sent.reply[0], /selesai/);
});

test('.bukurekom & .bukuringkas & .bacacepat', async () => {
  const rekom = ctx('bukurekom sejarah');
  await handle(rekom.ctx);
  assert.match(rekom.sent.reply[0], /Ricklefs|sejarah/i);

  const ringkas = ctx('bukuringkas Sapiens');
  await handle(ringkas.ctx);
  assert.match(ringkas.sent.reply[0], /Homo sapiens/);

  const cepat = ctx('bacacepat');
  await handle(cepat.ctx);
  assert.match(cepat.sent.reply[0], /60 detik/);

  const hasil = ctx('bacacepat selesai 250');
  await handle(hasil.ctx);
  assert.match(hasil.sent.reply[0], /KPM|250/);
});

test('.pustaka: add, cari, rekap, hapus', async () => {
  const add = ctx('pustaka add Sapiens | Harari | 2011 | utama | sains');
  await handle(add.ctx);
  assert.match(add.sent.reply[0], /Sapiens/);

  const cari = ctx('pustaka cari sapiens');
  await handle(cari.ctx);
  assert.match(cari.sent.reply[0], /Sapiens/);

  const rekap = ctx('pustaka rekap');
  await handle(rekap.ctx);
  assert.match(rekap.sent.reply[0], /Per rak/);

  const hapus = ctx('pustaka hapus Sapiens');
  await handle(hapus.ctx);
  assert.match(hapus.sent.reply[0], /hapus/i);
});
