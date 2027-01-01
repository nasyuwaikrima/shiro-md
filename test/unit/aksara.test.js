// Test transliterasi aksara Jawa/Sunda: peta karakter, Latin → aksara,
// aksara → Latin (auto-deteksi blok Unicode), dan command premium .aksara.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { importWithTestData } from '../helper.js';

const { aksara, utility } = await importWithTestData([
  'src/lib/aksara.js',
  'src/commands/utility.js',
]);

test('resolveScript & detectScript: alias dan deteksi blok Unicode', () => {
  assert.equal(aksara.resolveScript('Jawa'), 'jawa');
  assert.equal(aksara.resolveScript('jv'), 'jawa');
  assert.equal(aksara.resolveScript('hanacaraka'), 'jawa');
  assert.equal(aksara.resolveScript('Sunda'), 'sunda');
  assert.equal(aksara.resolveScript('su'), 'sunda');
  assert.equal(aksara.resolveScript('ngawur'), null);
  assert.equal(aksara.resolveScript(''), null);
  assert.equal(aksara.resolveScript(null), null);

  assert.equal(aksara.detectScript('ꦲꦏꦸ'), 'jawa');
  assert.equal(aksara.detectScript('ᮃᮊᮥ'), 'sunda');
  assert.equal(aksara.detectScript('aku'), null);
  assert.equal(aksara.detectScript('halo ꦠꦲꦸ'), 'jawa');
});

test('toAksara Jawa: suku kata, sandhangan, angka, tanda baca, gugus', () => {
  assert.equal(aksara.toAksara('aku', 'jawa'), 'ꦲꦏꦸ');
  assert.equal(aksara.toAksara('basa', 'jawa'), 'ꦧꦱ');
  assert.equal(aksara.toAksara('tulis', 'jawa'), 'ꦠꦸꦭꦶꦱ꧀');
  assert.equal(aksara.toAksara('sekar', 'jawa'), 'ꦱꦼꦏꦂ');
  assert.equal(aksara.toAksara('rumah', 'jawa'), 'ꦫꦸꦩꦃ');
  assert.equal(aksara.toAksara('bang', 'jawa'), 'ꦧꦁ');
  assert.equal(aksara.toAksara('aksara', 'jawa'), 'ꦲꦏ꧀ꦱꦫ');
  assert.equal(aksara.toAksara('Bandung', 'jawa'), 'ꦧꦤ꧀ꦢꦸꦁ');
  assert.equal(aksara.toAksara('tangga', 'jawa'), 'ꦠꦁꦒ');
  assert.equal(aksara.toAksara('karta', 'jawa'), 'ꦏꦂꦠ');
  assert.equal(aksara.toAksara('tresna', 'jawa'), 'ꦠ꧀ꦫꦼꦱ꧀ꦤ');
  assert.equal(aksara.toAksara('prabu', 'jawa'), 'ꦥ꧀ꦫꦧꦸ');
  assert.equal(aksara.toAksara('tahu', 'jawa'), 'ꦠꦲꦸ');
  assert.equal(aksara.toAksara('é', 'jawa'), 'ꦲꦺ');
  assert.equal(aksara.toAksara('e', 'jawa'), 'ꦲꦼ');
  assert.equal(aksara.toAksara('o', 'jawa'), 'ꦲꦺꦴ');
  assert.equal(aksara.toAksara('aksara 2027!', 'jawa'), 'ꦲꦏ꧀ꦱꦫ ꧒꧐꧒꧗!');
  assert.equal(aksara.toAksara('x', 'jawa'), 'ꦏ꧀ꦱ꧀');
  assert.equal(aksara.toAksara('', 'jawa'), '');
});

test('toAksara Sunda: vokal é/e/eu, konsonan khusus, angka, dan gugus', () => {
  assert.equal(aksara.toAksara('aku', 'sunda'), 'ᮃᮊᮥ');
  assert.equal(aksara.toAksara('sunda', 'sunda'), 'ᮞᮥᮔ᮪ᮓ');
  assert.equal(aksara.toAksara('Bandung', 'sunda'), 'ᮘᮔ᮪ᮓᮥᮀ');
  assert.equal(aksara.toAksara('aksara', 'sunda'), 'ᮃᮊ᮪ᮞᮛ');
  assert.equal(aksara.toAksara('tangga', 'sunda'), 'ᮒᮀᮌ');
  assert.equal(aksara.toAksara('karta', 'sunda'), 'ᮊᮁᮒ');
  assert.equal(aksara.toAksara('tresna', 'sunda'), 'ᮒ᮪ᮛᮨᮞ᮪ᮔ');
  assert.equal(aksara.toAksara('é', 'sunda'), 'ᮆ');
  assert.equal(aksara.toAksara('e', 'sunda'), 'ᮈ');
  assert.equal(aksara.toAksara('eu', 'sunda'), 'ᮉ');
  assert.equal(aksara.toAksara('meu', 'sunda'), 'ᮙᮩ');
  assert.equal(aksara.toAksara('syukur', 'sunda'), 'ᮯᮥᮊᮥᮁ');
  assert.equal(aksara.toAksara('kha', 'sunda'), 'ᮮ');
  assert.equal(aksara.toAksara('2027', 'sunda'), '᮲᮰᮲᮷');
});

test('fromAksara: bolak-balik Jawa/Sunda, auto-deteksi, dan HA awal/medial', () => {
  const words = [
    'aku',
    'basa',
    'tulis',
    'sekar',
    'rumah',
    'bang',
    'aksara',
    'sunda',
    'bandung',
    'tangga',
    'bangsa',
    'karta',
    'tresna',
    'prabu',
    'tahu',
    'bahu',
  ];
  for (const word of words) {
    assert.equal(
      aksara.fromAksara(aksara.toAksara(word, 'jawa')),
      word,
      `jawa ${word}`,
    );
    assert.equal(
      aksara.fromAksara(aksara.toAksara(word, 'sunda')),
      word,
      `sunda ${word}`,
    );
  }

  assert.equal(aksara.fromAksara('ꦲꦏꦸ ꦠꦲꦸ', 'jawa'), 'aku tahu');
  assert.equal(aksara.fromAksara('halo ꦲꦏꦸ!', 'jawa'), 'halo aku!');
  assert.equal(aksara.fromAksara('꧒꧐꧒꧗', 'jawa'), '2027');
  assert.equal(aksara.fromAksara('᮲᮰᮲᮷'), '2027');
  assert.equal(aksara.fromAksara('aku'), 'aku');
  assert.equal(aksara.fromAksara('꧀'), '');
});

test('getAksaraTable: konsonan unik, vokal, dan tanda final', () => {
  const jawa = aksara.getAksaraTable('jawa');
  assert.equal(jawa.label, 'Aksara Jawa');
  assert.equal(jawa.vowels.length, 6);
  assert.equal(jawa.finals.length, 3);
  assert.ok(jawa.consonants.some((c) => c.latin === 'ng' && c.char === 'ꦔ'));
  assert.equal(new Set(jawa.consonants.map((c) => c.char)).size, jawa.consonants.length);

  const sunda = aksara.getAksaraTable('sunda');
  assert.equal(sunda.label, 'Aksara Sunda');
  assert.equal(sunda.vowels.length, 7);
  assert.ok(sunda.vowels.some((v) => v.latin === 'eu' && v.char === 'ᮉ'));
  assert.ok(sunda.consonants.some((c) => c.latin === 'kh' && c.char === 'ᮮ'));
  assert.ok(sunda.finals.some((f) => f.latin === 'ng' && f.char === 'ᮀ'));
  assert.equal(aksara.getAksaraTable('ngawur').script, 'jawa');
});

function ctxAksara(text, overrides = {}) {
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

test('aksara: pengguna free ditolak dengan promo premium', async () => {
  for (const cmd of ['aksara jawa aku', 'jawa aku', 'sunda sunda', 'aksara peta']) {
    const { ctx, sent } = ctxAksara(cmd, { isPremium: false });
    await utility.handle(ctx);
    assert.equal(sent.premium.length, 1, cmd);
    assert.match(sent.premium[0], /premium/i);
    assert.equal(sent.reply.length, 0, cmd);
  }
});

test('.aksara: arah Latin → aksara, auto-deteksi balik, alias, dan bantuan', async () => {
  const jawa = ctxAksara('aksara jawa aku');
  await utility.handle(jawa.ctx);
  assert.match(jawa.sent.reply[0], /Latin → Aksara Jawa/);
  assert.ok(jawa.sent.reply[0].includes('aku → ꦲꦏꦸ'));

  const sunda = ctxAksara('aksara sunda sunda');
  await utility.handle(sunda.ctx);
  assert.match(sunda.sent.reply[0], /Latin → Aksara Sunda/);
  assert.ok(sunda.sent.reply[0].includes('sunda → ᮞᮥᮔ᮪ᮓ'));

  const defaultJawa = ctxAksara('aksara aku');
  await utility.handle(defaultJawa.ctx);
  assert.ok(defaultJawa.sent.reply[0].includes('aku → ꦲꦏꦸ'));

  const aliasJawa = ctxAksara('jawa basa');
  await utility.handle(aliasJawa.ctx);
  assert.ok(aliasJawa.sent.reply[0].includes('basa → ꦧꦱ'));

  const aliasSunda = ctxAksara('sunda Bandung');
  await utility.handle(aliasSunda.ctx);
  assert.ok(aliasSunda.sent.reply[0].includes('Bandung → ᮘᮔ᮪ᮓᮥᮀ'));

  const balikJawa = ctxAksara('aksara ꦲꦏꦸ');
  await utility.handle(balikJawa.ctx);
  assert.match(balikJawa.sent.reply[0], /Aksara Jawa → Latin/);
  assert.ok(balikJawa.sent.reply[0].includes('ꦲꦏꦸ → aku'));

  const balikSunda = ctxAksara('aksara ᮞᮥᮔ᮪ᮓ');
  await utility.handle(balikSunda.ctx);
  assert.match(balikSunda.sent.reply[0], /Aksara Sunda → Latin/);
  assert.ok(balikSunda.sent.reply[0].includes('ᮞᮥᮔ᮪ᮓ → sunda'));

  const dariReply = ctxAksara('jawa', { quoted: { text: 'tulis' } });
  await utility.handle(dariReply.ctx);
  assert.ok(dariReply.sent.reply[0].includes('tulis → ꦠꦸꦭꦶꦱ꧀'));

  const bantuan = ctxAksara('aksara');
  await utility.handle(bantuan.ctx);
  assert.match(bantuan.sent.reply[0], /Format:/);
  assert.match(bantuan.sent.reply[0], /\.aksara jawa/);

  const bantuanSub = ctxAksara('aksara bantuan');
  await utility.handle(bantuanSub.ctx);
  assert.match(bantuanSub.sent.reply[0], /Format:/);

  const kepanjangan = ctxAksara(`jawa ${'a'.repeat(301)}`);
  await utility.handle(kepanjangan.ctx);
  assert.match(kepanjangan.sent.reply[0], /Maksimal 300 karakter/);
});

test('.aksara peta: tabel karakter Jawa/Sunda dan validasi nama aksara', async () => {
  const petaJawa = ctxAksara('aksara peta');
  await utility.handle(petaJawa.ctx);
  assert.match(petaJawa.sent.reply[0], /Peta Aksara Jawa/);
  assert.ok(petaJawa.sent.reply[0].includes('ng ꦔ'));
  assert.ok(petaJawa.sent.reply[0].includes('a ꦲ'));

  const petaSunda = ctxAksara('aksara peta sunda');
  await utility.handle(petaSunda.ctx);
  assert.match(petaSunda.sent.reply[0], /Peta Aksara Sunda/);
  assert.ok(petaSunda.sent.reply[0].includes('eu ᮉ'));
  assert.ok(petaSunda.sent.reply[0].includes('kh ᮮ'));

  const salah = ctxAksara('aksara peta ngawur');
  await utility.handle(salah.ctx);
  assert.match(salah.sent.reply[0], /tidak dikenal/);
  assert.match(salah.sent.reply[0], /jawa, sunda/);
});
