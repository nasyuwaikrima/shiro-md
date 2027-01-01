// Test generator pantun & puisi lokal: tema/alias, rima tiap paket,
// batch maks 5, puisi per tema, dan command premium .pantun/.puisi/.sajak.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { importWithTestData } from '../helper.js';

const { pantun, utility } = await importWithTestData([
  'src/lib/pantun.js',
  'src/commands/utility.js',
]);

test('resolvePantunTheme & listPantunThemes: alias dan daftar 6 tema', () => {
  assert.equal(pantun.resolvePantunTheme('Cinta'), 'cinta');
  assert.equal(pantun.resolvePantunTheme('sahabat'), 'persahabatan');
  assert.equal(pantun.resolvePantunTheme('belajar'), 'sekolah');
  assert.equal(pantun.resolvePantunTheme('nature'), 'alam');
  assert.equal(pantun.resolvePantunTheme('humor'), 'lucu');
  assert.equal(pantun.resolvePantunTheme('motivasi'), 'nasihat');
  assert.equal(pantun.resolvePantunTheme('ngawur'), null);
  assert.equal(pantun.resolvePantunTheme(''), null);
  assert.equal(pantun.resolvePantunTheme(null), null);

  const list = pantun.listPantunThemes();
  assert.equal(list.length, 6);
  assert.deepEqual(
    list.map((t) => t.key),
    ['cinta', 'persahabatan', 'sekolah', 'alam', 'lucu', 'nasihat'],
  );
  assert.equal(list[0].label, 'Cinta');
});

test('generatePantun: 4 baris, rima baris 1=3 & 2=4 cocok dengan paket', () => {
  const themes = pantun.listPantunThemes().map((t) => t.key);
  for (const theme of themes) {
    for (let step = 0; step < 20; step++) {
      const r = step / 20;
      const poem = pantun.generatePantun(theme, () => r);
      assert.equal(poem.type, 'pantun');
      assert.equal(poem.theme, theme);
      assert.equal(poem.lines.length, 4);
      assert.equal(poem.text, poem.lines.join('\n'));
      const [r1, r2] = poem.pack.split('-');
      assert.ok(poem.lines[0].endsWith(r1), `${theme} ${poem.pack} baris 1`);
      assert.ok(poem.lines[2].endsWith(r1), `${theme} ${poem.pack} baris 3`);
      assert.ok(poem.lines[1].endsWith(r2), `${theme} ${poem.pack} baris 2`);
      assert.ok(poem.lines[3].endsWith(r2), `${theme} ${poem.pack} baris 4`);
    }
  }
  assert.equal(pantun.generatePantun('ngawur'), null);

  const acak = pantun.generatePantun(null, () => 0);
  assert.equal(acak.theme, 'cinta');
  const terakhir = pantun.generatePantun(null, () => 0.999);
  assert.equal(terakhir.theme, 'nasihat');
});

test('generatePantunBatch: jumlah dibatasi 1-5 dan hasil berurutan', () => {
  const dua = pantun.generatePantunBatch('cinta', 2, () => 0);
  assert.equal(dua.length, 2);
  assert.ok(dua.every((p) => p.theme === 'cinta'));

  const nol = pantun.generatePantunBatch('alam', 0, () => 0);
  assert.equal(nol.length, 1);

  const banyak = pantun.generatePantunBatch('alam', 99, () => 0);
  assert.equal(banyak.length, pantun.PANTUN_MAX_BATCH);
  assert.equal(pantun.PANTUN_MAX_BATCH, 5);

  const negatif = pantun.generatePantunBatch('lucu', -3, () => 0.5);
  assert.equal(negatif.length, 1);

  assert.equal(pantun.generatePantunBatch('ngawur', 1), null);
});

test('generatePuisi & format: 4 baris per tema, judul, dan blockquote', () => {
  const themes = pantun.listPantunThemes().map((t) => t.key);
  for (const theme of themes) {
    const puisi = pantun.generatePuisi(theme, () => 0);
    assert.equal(puisi.type, 'puisi');
    assert.equal(puisi.theme, theme);
    assert.equal(puisi.lines.length, 4);
    assert.ok(puisi.title.length > 0);
    const out = pantun.formatPuisi(puisi);
    assert.match(out, /^✒️ \*/);
    assert.equal(out.split('\n').filter((l) => l.startsWith('> ')).length, 4);
  }
  assert.equal(pantun.generatePuisi('ngawur'), null);

  const acak = pantun.generatePuisi(null, () => 0.999);
  assert.equal(acak.theme, 'nasihat');

  const poem = pantun.generatePantun('cinta', () => 0);
  const formatted = pantun.formatPantun(poem);
  assert.match(formatted, /^📜 \*Pantun Cinta\*/);
  assert.equal(formatted.split('\n').filter((l) => l.startsWith('> ')).length, 2);
  assert.equal(pantun.formatPantun(null), '');
  assert.equal(pantun.formatPuisi(null), '');
});

function ctxPantun(text, overrides = {}) {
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

test('pantun/puisi: pengguna free ditolak dengan promo premium', async () => {
  for (const cmd of ['pantun cinta', 'pantun', 'puisi alam', 'sajak', 'pantun list']) {
    const { ctx, sent } = ctxPantun(cmd, { isPremium: false });
    await utility.handle(ctx);
    assert.equal(sent.premium.length, 1, cmd);
    assert.match(sent.premium[0], /premium/i);
    assert.equal(sent.reply.length, 0, cmd);
  }
});

test('.pantun: tema, batch, acak, list, bantuan, dan validasi input', async () => {
  const satu = ctxPantun('pantun cinta');
  await utility.handle(satu.ctx);
  assert.match(satu.sent.reply[0], /📜 \*Pantun Cinta\*/);
  assert.equal(satu.sent.reply[0].split('\n').filter((l) => l.startsWith('> ')).length, 2);
  assert.match(satu.sent.reply[0], /Buat lagi: \.pantun cinta/);

  const tiga = ctxPantun('pantun sekolah 3');
  await utility.handle(tiga.ctx);
  assert.equal((tiga.sent.reply[0].match(/📜 \*Pantun Sekolah\*/g) || []).length, 3);

  const acak = ctxPantun('pantun acak 2');
  await utility.handle(acak.ctx);
  assert.equal((acak.sent.reply[0].match(/📜 \*Pantun /g) || []).length, 2);
  assert.match(acak.sent.reply[0], /Tema acak/);

  const acakDefault = ctxPantun('pantun acak');
  await utility.handle(acakDefault.ctx);
  assert.equal((acakDefault.sent.reply[0].match(/📜 \*Pantun /g) || []).length, 1);

  const tanpaTema = ctxPantun('pantun');
  await utility.handle(tanpaTema.ctx);
  assert.match(tanpaTema.sent.reply[0], /📜 \*Pantun /);
  assert.match(tanpaTema.sent.reply[0], /Buat lagi: \.pantun/);

  const list = ctxPantun('pantun list');
  await utility.handle(list.ctx);
  assert.match(list.sent.reply[0], /Tema Pantun & Puisi/);
  assert.ok(list.sent.reply[0].includes('cinta — Cinta'));
  assert.ok(list.sent.reply[0].includes('nasihat — Nasihat'));

  const bantuan = ctxPantun('pantun bantuan');
  await utility.handle(bantuan.ctx);
  assert.match(bantuan.sent.reply[0], /Format:/);
  assert.match(bantuan.sent.reply[0], /\.pantun \[tema\] \[1-5\]/);

  const temaSalah = ctxPantun('pantun ngawur');
  await utility.handle(temaSalah.ctx);
  assert.match(temaSalah.sent.reply[0], /tidak dikenal/);
  assert.match(temaSalah.sent.reply[0], /cinta, persahabatan/);

  const jumlahSalah = ctxPantun('pantun cinta abc');
  await utility.handle(jumlahSalah.ctx);
  assert.match(jumlahSalah.sent.reply[0], /Jumlah "abc" tidak valid/);
});

test('.puisi / .sajak: tema, acak, subcommand pantun puisi, dan list', async () => {
  const puisi = ctxPantun('puisi alam');
  await utility.handle(puisi.ctx);
  assert.match(puisi.sent.reply[0], /^✒️ \*/);
  assert.match(puisi.sent.reply[0], /_Alam_/);
  assert.match(puisi.sent.reply[0], /Puisi lokal acak/);

  const sajak = ctxPantun('sajak');
  await utility.handle(sajak.ctx);
  assert.match(sajak.sent.reply[0], /^✒️ \*/);

  const sub = ctxPantun('pantun puisi cinta');
  await utility.handle(sub.ctx);
  assert.match(sub.sent.reply[0], /^✒️ \*/);
  assert.match(sub.sent.reply[0], /_Cinta_/);

  const acak = ctxPantun('puisi acak');
  await utility.handle(acak.ctx);
  assert.match(acak.sent.reply[0], /^✒️ \*/);

  const list = ctxPantun('puisi list');
  await utility.handle(list.ctx);
  assert.match(list.sent.reply[0], /Tema Pantun & Puisi/);

  const bantuan = ctxPantun('puisi bantuan');
  await utility.handle(bantuan.ctx);
  assert.match(bantuan.sent.reply[0], /\.puisi \[tema\]/);

  const salah = ctxPantun('puisi ngawur');
  await utility.handle(salah.ctx);
  assert.match(salah.sent.reply[0], /tidak dikenal/);

  const puisiSubSalah = ctxPantun('pantun puisi ngawur');
  await utility.handle(puisiSubSalah.ctx);
  assert.match(puisiSubSalah.sent.reply[0], /tidak dikenal/);
});
