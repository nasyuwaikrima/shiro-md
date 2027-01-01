// Test command trip & rumah hijau.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { importWithTestData } from '../helper.js';

const { utility } = await importWithTestData(['src/lib/trip2.js', 'src/commands/utility.js']);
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

test('trip2: pengguna free ditolak (yang premium)', async () => {
  for (const cmd of ['galon', 'jurnal', 'tempuh', 'listrikhemat', 'hijau']) {
    const { ctx: c, sent } = ctx(`${cmd} 2 7`, { isPremium: false });
    await handle(c);
    assert.equal(sent.premium.length, 1, cmd);
  }
});

test('.galon & .lpg & .tempuh', async () => {
  const { ctx: c, sent } = ctx('galon 2 7');
  await handle(c);
  assert.match(sent.reply[0], /2 galon|Rp 42\.000/);

  const lpg = ctx('lpg 4');
  await handle(lpg.ctx);
  assert.match(lpg.sent.reply[0], /7\.2|tabung/i);

  const tempuh = ctx('tempuh 240 80');
  await handle(tempuh.ctx);
  assert.match(tempuh.sent.reply[0], /3|tiba|istirahat/i);

  const tempuhSalah = ctx('tempuh');
  await handle(tempuhSalah.ctx);
  assert.match(tempuhSalah.sent.reply[0], /❌/);
});

test('.travel: tambah, rekap, list, hapus', async () => {
  const { ctx: c, sent } = ctx('travel tambah Yogyakarta | 5 | Malioboro enak');
  await handle(c);
  assert.match(sent.reply[0], /Yogyakarta/);

  const rekap = ctx('travel rekap');
  await handle(rekap.ctx);
  assert.match(rekap.sent.reply[0], /1|Yogyakarta/);

  const list = ctx('travel list');
  await handle(list.ctx);
  assert.match(list.sent.reply[0], /Yogyakarta/);

  const hapus = ctx('travel hapus 1');
  await handle(hapus.ctx);
  assert.match(hapus.sent.reply[0], /hapus|Sisa/i);
});

test('.visa & .bandara & error path', async () => {
  const { ctx: c, sent } = ctx('visa Jepang');
  await handle(c);
  assert.match(sent.reply[0], /Jepang|biometrik|bebas/i);

  const bandara = ctx('bandara CGK');
  await handle(bandara.ctx);
  assert.match(bandara.sent.reply[0], /Soekarno|kereta|Skytrain/i);

  const salah = ctx('visa Atlantis');
  await handle(salah.ctx);
  assert.match(salah.sent.reply[0], /❌/);
});

test('.hujan & .evakuasi & .kompos & .daurulang', async () => {
  const hujan = ctx('hujan motor');
  await handle(hujan.ctx);
  assert.match(hujan.sent.reply[0], /genangan|rem|jarak/i);

  const eva = ctx('evakuasi gempa');
  await handle(eva.ctx);
  assert.match(eva.sent.reply[0], /gempa|Gempa|sembunyi|berlindung|drop/i);

  const kompos = ctx('kompos takakura');
  await handle(kompos.ctx);
  assert.match(kompos.sent.reply[0], /hijau|cokelat|takakura/i);

  const daur = ctx('daurulang plastik');
  await handle(daur.ctx);
  assert.match(daur.sent.reply[0], /PET|plastik|bank sampah/i);

  const daurSalah = ctx('daurulang nebula');
  await handle(daurSalah.ctx);
  assert.match(daurSalah.sent.reply[0], /❌/);
});

test('.listrikhemat & .listrikbanding', async () => {
  const { ctx: c, sent } = ctx('listrikhemat AC 900 8');
  await handle(c);
  assert.match(sent.reply[0], /216|Rp 312/);

  const banding = ctx('listrikbanding AC:900:8, kulkas:100:24');
  await handle(banding.ctx);
  assert.match(banding.sent.reply[0], /AC|kulkas|total/i);
});

test('.hijau: mulai, cekin, status, hapus', async () => {
  const { ctx: c, sent } = ctx('hijau mulai plastik');
  await handle(c);
  assert.match(sent.reply[0], /plastik|7|mulai/i);

  const cekin = ctx('hijau cekin');
  await handle(cekin.ctx);
  assert.match(cekin.sent.reply[0], /cekin|tercatat|streak|selesai/i);

  const status = ctx('hijau status');
  await handle(status.ctx);
  assert.ok(status.sent.reply[0].length > 10);

  const hapus = ctx('hijau hapus');
  await handle(hapus.ctx);
  assert.match(hapus.sent.reply[0], /hapus/i);
});

test('.anakchecklist: rekomendasi per usia', async () => {
  const { ctx: c, sent } = ctx('anakchecklist 3 2');
  await handle(c);
  assert.match(sent.reply[0], /baju|obat|3-6|3–6/i);
});
