// Test kamus sinonim & antonim lokal: cari via kata/sinonim/antonim,
// saran huruf awal, format fokus, dan command premium .sinonim/.antonim.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { importWithTestData } from '../helper.js';

const { tesaurus, utility } = await importWithTestData([
  'src/lib/tesaurus.js',
  'src/commands/utility.js',
]);

test('Bank tesaurus: entri lengkap, sinonim/antonim tidak bertabrakan', () => {
  assert.ok(tesaurus.TESAURUS.length >= 40);
  assert.ok(
    tesaurus.TESAURUS.every(
      (e) => e.kata && e.sinonim.length && e.antonim.length && e.contoh,
    ),
  );
  const kataSet = new Set(tesaurus.TESAURUS.map((e) => e.kata));
  assert.equal(kataSet.size, tesaurus.TESAURUS.length);
});

test('cariTesaurus: langsung, via sinonim, via antonim, dan kosong', () => {
  const langsung = tesaurus.cariTesaurus('Rajin');
  assert.equal(langsung.kata, 'rajin');
  assert.equal(langsung.cocok, 'kata');

  const viaSinonim = tesaurus.cariTesaurus('tekun');
  assert.equal(viaSinonim.kata, 'rajin');
  assert.equal(viaSinonim.cocok, 'sinonim');

  const viaAntonim = tesaurus.cariTesaurus('raksasa');
  assert.equal(viaAntonim.kata, 'kecil');
  assert.equal(viaAntonim.cocok, 'antonim');

  assert.equal(tesaurus.cariTesaurus('ngawurbanget'), null);
  assert.equal(tesaurus.cariTesaurus(''), null);
  assert.equal(tesaurus.cariTesaurus(null), null);
});

test('saranTesaurus: huruf awal sama dan batas jumlah', () => {
  const saran = tesaurus.saranTesaurus('rakus', 5);
  assert.ok(saran.includes('rajin'));
  assert.ok(saran.every((k) => k.startsWith('r')));
  assert.ok(saran.length <= 5);
  assert.deepEqual(tesaurus.saranTesaurus('', 5), []);
});

test('formatTesaurus: fokus sinonim, antonim, dan semua', () => {
  const entry = tesaurus.cariTesaurus('rajin');
  const semua = tesaurus.formatTesaurus(entry);
  assert.match(semua, /📖 \*rajin\*/);
  assert.match(semua, /🔁 Sinonim: tekun/);
  assert.match(semua, /↔️ Antonim: malas/);
  assert.match(semua, /💬 Contoh:/);

  const fokusSinonim = tesaurus.formatTesaurus(entry, { fokus: 'sinonim' });
  assert.match(fokusSinonim, /🔁 \*Sinonim "rajin"\*: tekun/);
  assert.match(fokusSinonim, /↔️ \*Antonim\*: malas/);

  const fokusAntonim = tesaurus.formatTesaurus(entry, { fokus: 'antonim' });
  assert.match(fokusAntonim, /↔️ \*Antonim "rajin"\*: malas/);
  assert.match(fokusAntonim, /🔁 \*Sinonim\*: tekun/);

  assert.equal(tesaurus.formatTesaurus(null), '');
});

function ctxTesaurus(text, overrides = {}) {
  const sent = {
    reply: /** @type {string[]} */ ([]),
    premium: /** @type {string[]} */ ([]),
  };
  const trimmed = String(text).trim();
  const head = trimmed.match(/^(\S+)(?:\s+([\s\S]*))?$/);
  const rest = head?.[2] || '';
  const parts = rest ? rest.split(/\s+/).filter(Boolean) : [];
  const ctx = {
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
  return { ctx, sent };
}

test('sinonim/antonim/tesaurus: pengguna free ditolak dengan promo premium', async () => {
  for (const cmd of ['sinonim rajin', 'antonim malas', 'tesaurus pintar', 'sinonim']) {
    const { ctx, sent } = ctxTesaurus(cmd, { isPremium: false });
    await utility.handle(ctx);
    assert.equal(sent.premium.length, 1, cmd);
    assert.match(sent.premium[0], /premium/i);
    assert.equal(sent.reply.length, 0, cmd);
  }
});

test('.sinonim/.antonim/.tesaurus: hasil, via sinonim/antonim, saran, dan batas', async () => {
  const sinonim = ctxTesaurus('sinonim rajin');
  await utility.handle(sinonim.ctx);
  assert.match(sinonim.sent.reply[0], /🔁 \*Sinonim "rajin"\*: tekun/);
  assert.match(sinonim.sent.reply[0], /Bank lokal/);

  const antonim = ctxTesaurus('antonim rajin');
  await utility.handle(antonim.ctx);
  assert.match(antonim.sent.reply[0], /↔️ \*Antonim "rajin"\*: malas/);

  const semua = ctxTesaurus('tesaurus pintar');
  await utility.handle(semua.ctx);
  assert.match(semua.sent.reply[0], /📖 \*pintar\*/);
  assert.match(semua.sent.reply[0], /🔁 Sinonim: cerdas/);
  assert.match(semua.sent.reply[0], /↔️ Antonim: bodoh/);

  const viaSinonim = ctxTesaurus('sinonim tekun');
  await utility.handle(viaSinonim.ctx);
  assert.match(viaSinonim.sent.reply[0], /ditemukan via sinonim "tekun"/);
  assert.ok(viaSinonim.sent.reply[0].includes('rajin'));

  const viaAntonim = ctxTesaurus('antonim raksasa');
  await utility.handle(viaAntonim.ctx);
  assert.match(viaAntonim.sent.reply[0], /ditemukan via antonim "raksasa"/);

  const tidakAda = ctxTesaurus('sinonim ngawurbanget');
  await utility.handle(tidakAda.ctx);
  assert.match(tidakAda.sent.reply[0], /tidak ada di bank tesaurus/);

  const tanpaArgs = ctxTesaurus('sinonim');
  await utility.handle(tanpaArgs.ctx);
  assert.match(tanpaArgs.sent.reply[0], /Format:/);
  assert.match(tanpaArgs.sent.reply[0], /\.tesaurus <kata>/);

  const kepanjangan = ctxTesaurus(`sinonim ${'a'.repeat(41)}`);
  await utility.handle(kepanjangan.ctx);
  assert.match(kepanjangan.sent.reply[0], /maksimal 40 karakter/);
});
