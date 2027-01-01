// Test command organisasi kerja & devkit2 & administrasi.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { importWithTestData } from '../helper.js';

const { utility } = await importWithTestData(['src/commands/utility.js']);
const handle = utility.handle;

function ctx(text, overrides = {}) {
  const sent = {
    reply: /** @type {string[]} */ ([]),
    premium: /** @type {string[]} */ ([]),
    documents: /** @type {{ fileName?: string }[]} */ ([]),
  };
  const trimmed = String(text).trim();
  const head = trimmed.match(/^(\S+)(?:\s+([\s\S]*))?$/);
  const rest = head?.[2] || '';
  const parts = rest ? rest.split(/\s+/).filter(Boolean) : [];
  const c = {
    m: { chat: '6281@s.whatsapp.net', sender: '6281@s.whatsapp.net', key: { id: 'x' } },
    sock: {
      sendMessage: async (_c, payload) => {
        if (payload.document) sent.documents.push({ fileName: payload.fileName });
        return {};
      },
    },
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

test('orgkerja: pengguna free ditolak', async () => {
  for (const cmd of ['pitch', 'swot', 'kas', 'formulirpdf', 'notulen', 'tugas', 'prioritas', 'lpj']) {
    const { ctx: c, sent } = ctx(cmd, { isPremium: false });
    await handle(c);
    assert.equal(sent.premium.length, 1, cmd);
  }
});

test('.pitch & .swot & .kas & .lpj', async () => {
  const pitch = ctx('pitch Konveksi Mini|Order manual berantakan|App order WA|Penjahit rumahan|Langganan bulanan');
  await handle(pitch.ctx);
  assert.match(pitch.sent.reply[0], /Problem|Masalah/i);
  assert.match(pitch.sent.reply[0], /10 slide|Cover|Ask/i);

  await handle(ctx('swot mulai').ctx);
  const s1 = ctx('swot jawab Kain murah langganan setia');
  await handle(s1.ctx);
  await handle(ctx('swot jawab Modal kecil mesin terbatas').ctx);
  await handle(ctx('swot jawab Marketplace makin besar').ctx);
  const s4 = ctx('swot jawab Pesaing online murah');
  await handle(s4.ctx);
  assert.match(s4.sent.reply[0], /SO|WO|ST|WT|strategi/i);

  await handle(ctx('kas masuk 1000000 modal awal').ctx);
  await handle(ctx('kas keluar 300000 bahan kain').ctx);
  const saldo = ctx('kas saldo');
  await handle(saldo.ctx);
  console.log('SALDO REPLY:', JSON.stringify(saldo.sent.reply[0]));
  assert.match(saldo.sent.reply[0], /Rp 700\.000/);

  const lpj = ctx('lpj Bakti Sosial|2027-01-10|sponsor:3000000;panitia:1000000|konsumsi:1500000;dekorasi:800000|500 penerima|dana terlambat');
  await handle(lpj.ctx);
  assert.match(lpj.sent.reply[0], /Selisih|surplus|defisit/i);
  assert.match(lpj.sent.reply[0], /Rp 1\.700\.000/); // selisih
});

test('.formulirpdf & .notulen & .tugas & .prioritas', async () => {
  const formulir = ctx('formulirpdf Pendaftaran Pelatihan|12 Januari 2027|Panitia Jahit|Nama|No HP|Alamat');
  await handle(formulir.ctx);
  assert.equal(formulir.sent.documents.length, 1);

  await handle(ctx('notulen Rapat Awal Tahun|Budi,Sari|Target 2027 dipaparkan;Anggaran disetujui|Buat timeline;Bagi tugas').ctx);
  const notulen = ctx('notulen terakhir');
  await handle(notulen.ctx);
  assert.match(notulen.sent.reply[0], /Rapat Awal Tahun/);

  await handle(ctx('tugas add Kirim proposal|Budi|2020-01-01|tinggi').ctx);
  await handle(ctx('tugas add Update katalog|Sari').ctx);
  const list = ctx('tugas list');
  await handle(list.ctx);
  assert.match(list.sent.reply[0], /proposal/i);

  const telat = ctx('tugas telat');
  await handle(telat.ctx);
  assert.match(telat.sent.reply[0], /proposal/i);

  const prioritas = ctx('prioritas');
  await handle(prioritas.ctx);
  assert.match(prioritas.sent.reply[0], /Terlambat|🔴/i);

  const selesai = ctx('tugas selesai 1');
  await handle(selesai.ctx);
  assert.match(selesai.sent.reply[0], /selesai/i);
});
