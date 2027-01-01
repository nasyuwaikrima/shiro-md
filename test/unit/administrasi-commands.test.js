// Test command administrasi & surat.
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

test('administrasi: pengguna free ditolak', async () => {
  for (const cmd of ['kuasa', 'izinsekolah', 'nosurat', 'arsip', 'resign', 'hadirpdf', 'beritaacara', 'klasifikasi', 'inv', 'memo', 'dinas']) {
    const { ctx: c, sent } = ctx(cmd, { isPremium: false });
    await handle(c);
    assert.equal(sent.premium.length, 1, cmd);
  }
});

test('.kuasa & .izinsekolah & .resign & .memo', async () => {
  const kuasa = ctx('kuasa Budi Santoso|Citra Dewi|Mengambil sertifikat|2027-01-15');
  await handle(kuasa.ctx);
  assert.match(kuasa.sent.reply[0], /Budi Santoso/);
  assert.match(kuasa.sent.reply[0], /Citra Dewi/);

  const kuasaSalah = ctx('kuasa |Citra|Mengambil');
  await handle(kuasaSalah.ctx);
  assert.match(kuasaSalah.sent.reply[0], /❌/);

  const izin = ctx('izinsekolah izin Siti|5A|2027-01-12|acara keluarga|Bpk. Hasan');
  await handle(izin.ctx);
  assert.match(izin.sent.reply[0], /Siti/);

  const sakit = ctx('izinsekolah sakit Siti 2 demam Dr. Andi');
  await handle(sakit.ctx);
  assert.match(sakit.sent.reply[0], /2 hari|demam/i);

  const resign = ctx('resign Budi|Penjahit|Konveksi Maju|2027-02-01|pindah domisili');
  await handle(resign.ctx);
  assert.match(resign.sent.reply[0], /Konveksi Maju/);

  const memo = ctx('memo Keuangan|Semua staf|Reimburse Januari|Kumpulkan nota;Batas 25 Januari;Format excel');
  await handle(memo.ctx);
  assert.match(memo.sent.reply[0], /Reimburse/);
  assert.match(memo.sent.reply[0], /nota/);
});

test('.nosurat & .arsip & .klasifikasi', async () => {
  const nomor1 = ctx('nosurat SK');
  await handle(nomor1.ctx);
  const nomor = nomor1.sent.reply[0].match(/\d{3}\/SK\//)?.[0];
  assert.ok(nomor);

  const nomor2 = ctx('nosurat SK');
  await handle(nomor2.ctx);
  assert.match(nomor2.sent.reply[0], /002\/SK\//);

  await handle(ctx('arsip add keuangan Nota bahan january').ctx);
  const cari = ctx('arsip cari nota');
  await handle(cari.ctx);
  assert.match(cari.sent.reply[0], /Nota bahan/i);

  const usul = ctx('klasifikasi usul surat keputusan pengangkatan');
  await handle(usul.ctx);
  assert.match(usul.sent.reply[0], /kode|Kode/i);
});

test('.hadirpdf & .beritaacara & .invoice & .dinas', async () => {
  const hadir = ctx('hadirpdf Rapat Bulanan 2027-01-10 Budi;Sari;Andi');
  await handle(hadir.ctx);
  assert.equal(hadir.sent.documents.length, 1);

  const ba = ctx('beritaacara 001/Rapat|Rapat Evaluasi|Sabtu|2027-01-10|Ruang utama|Budi;Sari|Target tercapai;Arsip rapi');
  await handle(ba.ctx);
  assert.match(ba.sent.reply[0], /Evaluasi/i);
  assert.match(ba.sent.reply[0], /Target tercapai/);

  await handle(ctx('inv add Sari 500000 2027-01-05').ctx);
  const list = ctx('inv list');
  await handle(list.ctx);
  assert.match(list.sent.reply[0], /Sari/i);

  const rekap = ctx('inv rekap');
  await handle(rekap.ctx);
  assert.match(rekap.sent.reply[0], /Tertagih/);
  assert.match(rekap.sent.reply[0], /Rp 500\.000/);

  const dinas = ctx('dinas cek Surabaya 3');
  await handle(dinas.ctx);
  assert.match(dinas.sent.reply[0], /SPPD|nota/i);

  const biaya = ctx('dinas biaya 3 400000 150000 500000');
  await handle(biaya.ctx);
  assert.match(biaya.sent.reply[0], /Rp 2\.150\.000/); // 3×400rb + 3×150rb + 500rb
});
