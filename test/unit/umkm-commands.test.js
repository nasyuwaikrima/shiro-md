// Test command UMKM.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { importWithTestData } from '../helper.js';

const { umkm, utility } = await importWithTestData(['src/lib/umkm.js', 'src/commands/utility.js']);
const handle = utility.handle;
const USER = '62810@s.whatsapp.net';

function ctx(text, overrides = {}) {
  const sent = {
    reply: /** @type {string[]} */ ([]),
    premium: /** @type {string[]} */ ([]),
    images: /** @type {Buffer[]} */ ([]),
    documents: /** @type {{ fileName?: string }[]} */ ([]),
  };
  const trimmed = String(text).trim();
  const head = trimmed.match(/^(\S+)(?:\s+([\s\S]*))?$/);
  const rest = head?.[2] || '';
  const parts = rest ? rest.split(/\s+/).filter(Boolean) : [];
  const c = {
    m: { chat: '6281@s.whatsapp.net', sender: USER, key: { id: 'x' } },
    sock: {
      sendMessage: async (_c, payload) => {
        if (payload.image) sent.images.push(payload.image);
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

test('umkm: pengguna free ditolak', async () => {
  for (const cmd of ['reseller', 'langganan', 'caption', 'namausaha', 'cs', 'konten', 'sop', 'bep', 'emailb2b']) {
    const { ctx: c, sent } = ctx(cmd, { isPremium: false });
    await handle(c);
    assert.equal(sent.premium.length, 1, cmd);
  }
});

test('.reseller & .bep & .emailb2b', async () => {
  const reseller = ctx('reseller 25000 15000 3000 4000 2 100');
  await handle(reseller.ctx);
  assert.match(reseller.sent.reply[0], /Rp 2\.500/); // laba per unit setelah ongkir+fee

  const bep = ctx('bep 1000000|10000|6000');
  await handle(bep.ctx);
  assert.match(bep.sent.reply[0], /250/);

  const bepSalah = ctx('bep 1000000|5000|6000');
  await handle(bepSalah.ctx);
  assert.match(bepSalah.sent.reply[0], /❌/);

  const bepTarget = ctx('bep target 10000000|20');
  await handle(bepTarget.ctx);
  assert.match(bepTarget.sent.reply[0], /Rp 12\.000\.000/);

  const email = ctx('emailb2b Ibu Sari|Bu Hasan|Penawaran seragam|Seragam SD;Diskon 10%;Serah terima 2 minggu');
  await handle(email.ctx);
  assert.match(email.sent.reply[0], /Penawaran Kerja Sama/i);
  assert.match(email.sent.reply[0], /Seragam SD/);
});

test('.langganan: add, list, total, hapus', async () => {
  umkm.langgananHapus(USER, null) || undefined;
  const add = ctx('langganan add Canva|59000|10');
  await handle(add.ctx);
  assert.match(add.sent.reply[0], /Canva/);

  const list = ctx('langganan list');
  await handle(list.ctx);
  assert.match(list.sent.reply[0], /Canva/);

  const total = ctx('langganan total');
  await handle(total.ctx);
  assert.match(total.sent.reply[0], /Rp 59\.000/);

  const hapus = ctx('langganan hapus canva');
  await handle(hapus.ctx);
  assert.match(hapus.sent.reply[0], /dihapus/);
});

test('.caption & .namausaha & .cs & .konten & .sop', async () => {
  const caption = ctx('caption Seragam sekolah|85000|Diskon awal tahun|lucu');
  await handle(caption.ctx);
  assert.match(caption.sent.reply[0], /Seragam/);
  assert.match(caption.sent.reply[0], /Rp 85\.000/);

  const nama = ctx('namausaha jahit makanan');
  await handle(nama.ctx);
  assert.match(nama.sent.reply[0], /tagline|nama/i);

  const cs = ctx('cs resi');
  await handle(cs.ctx);
  assert.match(cs.sent.reply[0], /resi|Resi/i);

  const konten = ctx('konten 8 makanan');
  await handle(konten.ctx);
  assert.match(konten.sent.reply[0], /promo|edukasi/i);

  const sop = ctx('sop kemas');
  await handle(sop.ctx);
  assert.match(sop.sent.reply[0], /1\./);
});

test('.katalogpdf & .posterdiskon & .walink', async () => {
  const katalog = ctx('katalogpdf Toko Ibu\nSeragam sekolah|85000|Set lengkap\nKemeja kerja|120000|Katun premium');
  await handle(katalog.ctx);
  assert.equal(katalog.sent.documents.length, 1);

  const poster = ctx('posterdiskon Gajian Sale|50|merah|Toko Ibu');
  await handle(poster.ctx);
  console.log('POSTER REPLY:', JSON.stringify(poster.sent.reply));
  assert.equal(poster.sent.images.length, 1);

  const posterSalah = ctx('posterdiskon Sale|200');
  await handle(posterSalah.ctx);
  assert.match(posterSalah.sent.reply[0], /❌/);

  const walink = ctx('walink 6281234567890|Halo kak');
  await handle(walink.ctx);
  assert.equal(walink.sent.images.length, 1);
  assert.equal(walink.sent.reply.length, 0); // QR terkirim tanpa reply error
});
