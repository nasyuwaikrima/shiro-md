// Test command outdoor & alam.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { importWithTestData } from '../helper.js';

const { utility } = await importWithTestData(['src/lib/outdoor.js', 'src/commands/utility.js']);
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
    m: { chat: '6281@s.whatsapp.net', sender: '628100@s.whatsapp.net', key: { id: 'x' } },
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

test('outdoor: pengguna free ditolak (yang premium)', async () => {
  for (const cmd of ['tangkapan', 'waypoint']) {
    const { ctx: c, sent } = ctx(cmd, { isPremium: false });
    await handle(c);
    assert.equal(sent.premium.length, 1, cmd);
  }
});

test('.fasebulan & .kalenderbulan', async () => {
  const purnama = ctx('fasebulan 2024-01-25');
  await handle(purnama.ctx);
  assert.match(purnama.sent.reply[0], /Purnama/i);

  const baru = ctx('fasebulan 2024-01-11');
  await handle(baru.ctx);
  assert.match(baru.sent.reply[0], /Baru/i);

  const kalender = ctx('kalenderbulan 2024 1');
  await handle(kalender.ctx);
  assert.match(kalender.sent.reply[0], /Baru.*11 Januari 2024|Purnama.*26 Januari 2024/s);

  const salah = ctx('fasebulan bukan-tanggal');
  await handle(salah.ctx);
  assert.match(salah.sent.reply[0], /❌/);
});

test('.menyelam & .memancing & .navigasi & .trail & .etikaibadah & .cuacaekstrem & .luarnegeri', async () => {
  const selam = ctx('menyelam scuba');
  await handle(selam.ctx);
  assert.match(selam.sent.reply[0], /buddy|sertifikasi|dive master/i);

  const pancing = ctx('memancing kolam | nila');
  await handle(pancing.ctx);
  assert.match(pancing.sent.reply[0], /pelet|umpan/i);

  const navigasi = ctx('navigasi kompas');
  await handle(navigasi.ctx);
  assert.match(navigasi.sent.reply[0], /kompas/i);

  const trail = ctx('trail trail_run');
  await handle(trail.ctx);
  assert.ok(trail.sent.reply[0].length > 20);

  const etika = ctx('etikaibadah masjid');
  await handle(etika.ctx);
  assert.match(etika.sent.reply[0], /pakaian|pakaian wudhu|adab/i);

  const etikaSalah = ctx('etikaibadah diskotik');
  await handle(etikaSalah.ctx);
  assert.match(etikaSalah.sent.reply[0], /❌/);

  const cuaca = ctx('cuacaekstrem banjir');
  await handle(cuaca.ctx);
  assert.match(cuaca.sent.reply[0], /BMKG|banjir/i);

  const luar = ctx('luarnegeri 7 Jepang');
  await handle(luar.ctx);
  assert.match(luar.sent.reply[0], /paspor|asuransi/i);
});

test('.gps & .jarak & .cuacamini', async () => {
  const gps = ctx("gps 6°12'34.8\"S");
  await handle(gps.ctx);
  assert.match(gps.sent.reply[0], /-6\.20|6°12'34\.8"S/);

  const jarak = ctx('jarak -6.2,106.8 | -7.25,112.75');
  await handle(jarak.ctx);
  assert.match(jarak.sent.reply[0], /66[0-9]\.\d+ km/);

  const cuacamini = ctx('cuacamini 30 70');
  await handle(cuacamini.ctx);
  assert.match(cuacamini.sent.reply[0], /bahaya|indeks/i);
});

test('.tangkapan & .waypoint', async () => {
  const catat = ctx('tangkapan catat nila | 3 | 1.2 | Kolam Pak Budi | pelet');
  await handle(catat.ctx);
  assert.match(catat.sent.reply[0], /nila|tercatat/i);

  const rekap = ctx('tangkapan rekap');
  await handle(rekap.ctx);
  assert.match(rekap.sent.reply[0], /nila|total/i);

  const simpan = ctx('waypoint simpan Titik Kumpul | -6.2 | 106.8 | dekat gerbang');
  await handle(simpan.ctx);
  assert.match(simpan.sent.reply[0], /Titik Kumpul|tersimpan/i);

  const list = ctx('waypoint list');
  await handle(list.ctx);
  assert.match(list.sent.reply[0], /Titik Kumpul/);

  const jarak = ctx('waypoint jarak 1 1');
  await handle(jarak.ctx);
  assert.match(jarak.sent.reply[0], /0|km/i);
});
