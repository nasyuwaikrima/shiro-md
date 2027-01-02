// Test command dokumen: .md, .suratl, .suratu, .penawaran, .invoice, .kpr.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { importWithTestData } from '../helper.js';

const { utility } = await importWithTestData(['src/commands/utility.js']);
const handle = utility.handle;

function ctx(text, overrides = {}) {
  const sent = {
    reply: /** @type {string[]} */ ([]),
    premium: /** @type {string[]} */ ([]),
    documents: /** @type {{ fileName?: string, buffer: Buffer, mimetype?: string }[]} */ ([]),
  };
  const trimmed = String(text).trim();
  const head = trimmed.match(/^(\S+)(?:\s+([\s\S]*))?$/);
  const rest = head?.[2] || '';
  const parts = rest ? rest.split(/\s+/).filter(Boolean) : [];
  const c = {
    m: { chat: '6281@s.whatsapp.net', sender: '6281@s.whatsapp.net', key: { id: 'x' } },
    sock: {
      sendMessage: async (_chat, payload) => {
        if (payload.document) {
          sent.documents.push({
            fileName: payload.fileName,
            buffer: payload.document,
            mimetype: payload.mimetype,
          });
        }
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

test('dokumen: pengguna free ditolak dengan promo premium', async () => {
  for (const cmd of ['mdhtml', 'suratl', 'suratu', 'penawaran', 'invoice', 'kpr']) {
    const { ctx: c, sent } = ctx(cmd, { isPremium: false });
    await handle(c);
    assert.equal(sent.premium.length, 1, cmd);
    assert.match(sent.premium[0], /premium/i);
  }
});

test('.md: kirim dokumen HTML dengan escape aman', async () => {
  const ok = ctx('mdhtml # Judul\nHalo *tebal* `<script>`');
  await handle(ok.ctx);
  assert.equal(ok.sent.documents.length, 1);
  assert.equal(ok.sent.documents[0].fileName, 'shiro.html');
  const isi = ok.sent.documents[0].buffer.toString('utf8');
  assert.match(isi, /<!DOCTYPE html>/i);
  assert.match(isi, /<h1[^>]*>Judul<\/h1>/);
  assert.ok(!/<script>/.test(isi));
  assert.match(ok.sent.reply[0], /HTML jadi/);
});

test('.suratl & .suratu: teks surat + validasi field wajib', async () => {
  const lamaran = ctx('suratl Budi|Penjahit|Konveksi Maju|5 tahun|0812xxx|2027-01-05 singkat');
  await handle(lamaran.ctx);
  assert.match(lamaran.sent.reply[0], /Budi/);
  assert.match(lamaran.sent.reply[0], /Penjahit/);

  const lamaranKosong = ctx('suratl |Penjahit|Konveksi');
  await handle(lamaranKosong.ctx);
  assert.match(lamaranKosong.sent.reply[0], /❌/);

  const undangan = ctx('suratu Walimatul khitan|2027-01-10|08.00|Kediaman keluarga|Bpk. Hasan');
  await handle(undangan.ctx);
  assert.match(undangan.sent.reply[0], /Walimatul khitan/);
  assert.match(undangan.sent.reply[0], /08\.00/);
});

test('.penawaran: subtotal, diskon, ppn, total', async () => {
  const ok = ctx('penawaran Jahitan Ibu|Bu Sari|Seragam;10;85000|Kemeja;5;120000|10|ppn');
  await handle(ok.ctx);
  const out = ok.sent.reply[0];
  assert.match(out, /Penawaran/i);
  assert.match(out, /1\.450\.000/); // subtotal
  assert.match(out, /Rp 1\.448\.550/); // (subtotal - diskon 10%) + PPN 11%

  const tanpaItem = ctx('penawaran Jahitan Ibu|Bu Sari');
  await handle(tanpaItem.ctx);
  assert.match(tanpaItem.sent.reply[0], /minimal satu item/i);
});

test('.invoice: PDF terkirim, kwitansi LUNAS', async () => {
  const ok = ctx('invoice Jahitan Ibu|Bu Sari|Seragam;10;85000');
  await handle(ok.ctx);
  assert.equal(ok.sent.documents.length, 1);
  assert.match(ok.sent.documents[0].fileName || '', /^invoice-\d+\.pdf$/);
  assert.match(ok.sent.documents[0].buffer.toString('utf8', 0, 5), /%PDF/);

  const kwitansi = ctx('invoice kwitansi Jahitan Ibu|Bu Sari|Seragam;10;85000');
  await handle(kwitansi.ctx);
  assert.match(kwitansi.sent.documents[0].fileName || '', /^kwitansi-/);
  assert.match(kwitansi.sent.reply[0], /LUNAS/);

  const kosong = ctx('invoice Jahitan Ibu|Bu Sari');
  await handle(kosong.ctx);
  assert.match(kosong.sent.reply[0], /minimal satu item/i);
});

test('.kpr: angsuran + ringkasan tahunan + bunga dua periode', async () => {
  const ok = ctx('kpr 500000000|20|6|15');
  await handle(ok.ctx);
  const out = ok.sent.reply[0];
  assert.match(out, /KPR/i);
  assert.match(out, /Rp 100\.000\.000/); // DP 20%
  assert.match(out, /Rp 400\.000\.000/); // pokok

  const duaPeriode = ctx('kpr 500000000|20|5|15|8,5|3');
  await handle(duaPeriode.ctx);
  assert.match(duaPeriode.sent.reply[0], /floating/i);

  const salah = ctx('kpr 500000000|95|6|15');
  await handle(salah.ctx);
  assert.match(salah.sent.reply[0], /❌/);
});
