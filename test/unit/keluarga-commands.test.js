// Test command keluarga & kesehatan.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { importWithTestData } from '../helper.js';

const { utility } = await importWithTestData(['src/lib/keluarga.js', 'src/commands/utility.js']);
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

test('keluarga: pengguna free ditolak (yang premium)', async () => {
  for (const cmd of ['obatlansia', 'anc', 'tumbuhkel', 'screentime', 'terapi']) {
    const { ctx: c, sent } = ctx(cmd, { isPremium: false });
    await handle(c);
    assert.equal(sent.premium.length, 1, cmd);
  }
});

test('.lansia & .infeksi & .imundewasa & .persalinan & .nifas', async () => {
  const lansia = ctx('lansia mobilitas');
  await handle(lansia.ctx);
  assert.match(lansia.sent.reply[0], /jatuh|mobilitas/i);

  const lansiaDaftar = ctx('lansia');
  await handle(lansiaDaftar.ctx);
  assert.ok(lansiaDaftar.sent.reply[0].length > 20);

  const infeksi = ctx('infeksi');
  await handle(infeksi.ctx);
  assert.match(infeksi.sent.reply[0], /tangan|vaksin/i);

  const imun = ctx('imundewasa');
  await handle(imun.ctx);
  assert.match(imun.sent.reply[0], /Td|Influenza|HPV/);

  const persalinan = ctx('persalinan');
  await handle(persalinan.ctx);
  assert.match(persalinan.sent.reply[0], /tas|Tas|tanda/i);

  const nifas = ctx('nifas 2');
  await handle(nifas.ctx);
  assert.match(nifas.sent.reply[0], /minggu|Minggu|pekan/i);
});

test('.stimulasi & .gizihamil & .pubertas & .tersedak & .sekolahsiap', async () => {
  const stim = ctx('stimulasi 2-3');
  await handle(stim.ctx);
  assert.match(stim.sent.reply[0], /motorik|bicara/i);

  const gizi = ctx('gizihamil 2');
  await handle(gizi.ctx);
  assert.match(gizi.sent.reply[0], /folat|besi|kalori/i);

  const pubertas = ctx('pubertas putra');
  await handle(pubertas.ctx);
  assert.match(pubertas.sent.reply[0], /putra|fisik|emosi/i);

  const tersedak = ctx('tersedak balita');
  await handle(tersedak.ctx);
  assert.match(tersedak.ctx && tersedak.sent.reply[0], /tepa?kan|dada|IGD|119/i);

  const sekolah = ctx('sekolahsiap sd 1');
  await handle(sekolah.ctx);
  assert.match(sekolah.sent.reply[0], /Rp/);
});

test('.obatlansia: tambah, list, minum, hapus', async () => {
  const tambah = ctx('obatlansia tambah Amlodipin 5mg pagi,sore');
  await handle(tambah.ctx);
  assert.match(tambah.sent.reply[0], /Amlodipin/);

  const list = ctx('obatlansia list');
  await handle(list.ctx);
  assert.match(list.sent.reply[0], /Amlodipin/);

  const minum = ctx('obatlansia minum Amlodipin pagi');
  await handle(minum.ctx);
  assert.match(minum.sent.reply[0], /Amlodipin/);

  const dobel = ctx('obatlansia minum Amlodipin pagi');
  await handle(dobel.ctx);
  assert.match(dobel.sent.reply[0], /❌/);
});

test('.anc: mulai, jadwal, kontrol', async () => {
  const mulai = ctx('anc mulai 2026-11-01');
  await handle(mulai.ctx);
  assert.match(mulai.sent.reply[0], /HPL/);

  const jadwal = ctx('anc jadwal');
  await handle(jadwal.ctx);
  assert.match(jadwal.sent.reply[0], /K1|kontrol/i);

  const kontrol = ctx('anc kontrol');
  await handle(kontrol.ctx);
  assert.ok(kontrol.sent.reply[0]);
});

test('.tumbuhkel: log, status', async () => {
  const log = ctx('tumbuhkel log Bayu 12 75 9.5');
  await handle(log.ctx);
  assert.match(log.sent.reply[0], /Bayu/);

  const log2 = ctx('tumbuhkel log Bayu 24 87 12');
  await handle(log2.ctx);
  assert.match(log2.sent.reply[0], /Bayu/);

  const status = ctx('tumbuhkel status Bayu');
  await handle(status.ctx);
  assert.match(status.sent.reply[0], /87|12|posyandu/i);
});

test('.screentime: set, log, status', async () => {
  const set = ctx('screentime set 6 90');
  await handle(set.ctx);
  assert.match(set.sent.reply[0], /90/);

  const log = ctx('screentime log 30');
  await handle(log.ctx);
  assert.match(log.sent.reply[0], /tercatat hari ini/);

  const status = ctx('screentime status');
  await handle(status.ctx);
  assert.match(status.sent.reply[0], /sisa|Sisa|jatah/i);
});

test('.terapi & .alergikel', async () => {
  const terapi = ctx('terapi tambah Fisioterapi senin,rabu 09:00 Klinik Sehat');
  await handle(terapi.ctx);
  assert.match(terapi.sent.reply[0], /Fisioterapi/);

  const list = ctx('terapi list');
  await handle(list.ctx);
  assert.match(list.sent.reply[0], /Fisioterapi/);

  const alergi = ctx('alergikel tambah Budi telur gatal sedang');
  await handle(alergi.ctx);
  assert.match(alergi.sent.reply[0], /telur/);

  const listAlergi = ctx('alergikel list');
  await handle(listAlergi.ctx);
  assert.match(listAlergi.sent.reply[0], /telur/);

  const riwayat = ctx('alergikel riwayat tambah Ibu asma 2015');
  await handle(riwayat.ctx);
  assert.match(riwayat.sent.reply[0], /tercatat/);
});
