// Test tools teks lokal: format/minify JSON, diff baris, uji regex,
// markdown → teks polos, ubah kapitalisasi, dan command premiumnya.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { importWithTestData } from '../helper.js';

const { 'text-tools': tt, utility } = await importWithTestData([
  'src/lib/text-tools.js',
  'src/commands/utility.js',
]);

test('formatJson: format rapi, minify, tipe data, dan JSON tidak valid', () => {
  const obj = tt.formatJson('{"nama":"SHIRO","aktif":true,"n":2}');
  assert.equal(obj.ok, true);
  assert.equal(obj.type, 'object');
  assert.equal(
    obj.output,
    '{\n  "nama": "SHIRO",\n  "aktif": true,\n  "n": 2\n}',
  );

  const min = tt.formatJson('{ "a" : 1, "b" : [1, 2] }', { minify: true });
  assert.equal(min.ok, true);
  assert.equal(min.output, '{"a":1,"b":[1,2]}');

  const arr = tt.formatJson('[1,2,3]', { indent: 4 });
  assert.equal(arr.type, 'array');
  assert.equal(arr.output, '[\n    1,\n    2,\n    3\n]');

  assert.equal(tt.formatJson('null').type, 'null');
  assert.equal(tt.formatJson('"halo"').type, 'string');
  assert.equal(tt.formatJson('').ok, false);
  assert.equal(tt.formatJson('   ').ok, false);
  const bad = tt.formatJson('{nama: "x"}');
  assert.equal(bad.ok, false);
  assert.match(bad.error, /JSON tidak valid/);
});

test('diffLines: tambah/hapus/sama, urutan LCS, CRLF, dan batas baris', () => {
  const same = tt.diffLines('a\nb', 'a\nb');
  assert.equal(same.same, true);
  assert.equal(same.added, 0);
  assert.equal(same.removed, 0);
  assert.equal(same.unchanged, 2);
  assert.deepEqual(same.ops.map((o) => o.type), ['same', 'same']);

  const beda = tt.diffLines('baris lama\nbaris sama', 'baris baru\nbaris sama');
  assert.equal(beda.same, false);
  assert.equal(beda.added, 1);
  assert.equal(beda.removed, 1);
  assert.equal(beda.unchanged, 1);
  assert.deepEqual(
    beda.ops.map((o) => `${o.type}:${o.text}`),
    ['del:baris lama', 'add:baris baru', 'same:baris sama'],
  );

  const crlf = tt.diffLines('a\r\nb\r\n', 'a\nb\n');
  assert.equal(crlf.same, true);

  const tambah = tt.diffLines('satu', 'satu\ndua\ntiga');
  assert.equal(tambah.added, 2);
  assert.equal(tambah.removed, 0);
  assert.equal(tambah.unchanged, 1);

  const banyak = Array.from({ length: 450 }, (_, i) => `b${i}`).join('\n');
  const batas = tt.diffLines(banyak, banyak);
  assert.equal(batas.truncated, true);
  assert.equal(batas.same, true);
  assert.equal(batas.unchanged, 400);
});

test('parseRegexSlash & runRegex: parse, flags, grup, nol-panjang, error', () => {
  assert.deepEqual(tt.parseRegexSlash('/shiro/gi halo'), {
    pattern: 'shiro',
    flags: 'gi',
    rest: 'halo',
  });
  assert.equal(tt.parseRegexSlash('/a\\/b/i teks').pattern, 'a/b');
  assert.equal(tt.parseRegexSlash('bukan slash'), null);
  assert.equal(tt.parseRegexSlash('/abc'), null);
  assert.equal(tt.parseRegexSlash('/abc/z'), null);

  const res = tt.runRegex('(\\d+)', 'g', 'order 12 dan 345');
  assert.equal(res.ok, true);
  assert.equal(res.count, 2);
  assert.equal(res.matches[0].text, '12');
  assert.equal(res.matches[0].index, 6);
  assert.equal(res.matches[0].end, 8);
  assert.deepEqual(res.matches[0].groups, ['12']);
  assert.equal(res.matches[1].text, '345');
  assert.match(res.flags, /g/);

  const named = tt.runRegex('(?<kata>[a-z]+)', '', 'halo shiro', { limit: 1 });
  assert.equal(named.ok, true);
  assert.equal(named.matches.length, 1);
  assert.deepEqual(named.matches[0].named, { kata: 'halo' });
  assert.equal(named.capped, true);

  const kosong = tt.runRegex('a*', 'g', 'ba');
  assert.equal(kosong.ok, true);
  assert.deepEqual(kosong.matches.map((m) => m.text), ['', 'a', '']);

  const invalid = tt.runRegex('(', 'g', 'x');
  assert.equal(invalid.ok, false);
  assert.match(invalid.error, /Regex tidak valid/);
  assert.equal(tt.runRegex('', 'g', 'x').ok, false);
  assert.equal(tt.runRegex('a', 'z', 'x').ok, false);
  assert.equal(tt.runRegex('a', 'i', 'A').count, 1);
});

test('markdownToPlain: heading, tebal/miring, link, list, kode, kutipan', () => {
  const md = [
    '## Judul',
    '**tebal** dan *miring* serta ~~coret~~',
    '[SHIRO](https://shiro.id) dan ![logo](https://shiro.id/a.png)',
    '- item satu',
    '* item dua',
    '> kutipan',
    '---',
    '`kode` dan:',
    '```js',
    'const x = 1;',
    '```',
  ].join('\n');
  const plain = tt.markdownToPlain(md);
  assert.match(plain, /^Judul$/m);
  assert.ok(plain.includes('tebal dan miring serta coret'));
  assert.ok(plain.includes('SHIRO (https://shiro.id)'));
  assert.ok(plain.includes('logo (https://shiro.id/a.png)'));
  assert.ok(plain.includes('• item satu'));
  assert.ok(plain.includes('• item dua'));
  assert.ok(plain.includes('kutipan'));
  assert.ok(plain.includes('kode dan:'));
  assert.ok(plain.includes('const x = 1;'));
  assert.doesNotMatch(plain, /\*\*|~~|^## |^> |^---/m);
  assert.equal(tt.markdownToPlain('[https://a.id](https://a.id)'), 'https://a.id');
  assert.equal(tt.markdownToPlain(''), '');
});

test('changeCase: semua mode, alias Indonesia, multiline, dan mode asing', () => {
  assert.equal(tt.changeCase('Halo Dunia', 'upper'), 'HALO DUNIA');
  assert.equal(tt.changeCase('Halo Dunia', 'lower'), 'halo dunia');
  assert.equal(tt.changeCase('Halo Dunia', 'title'), 'Halo Dunia');
  assert.equal(tt.changeCase('HALO DUNIA', 'judul'), 'Halo Dunia');
  assert.equal(tt.changeCase('halo dunia. apa kabar!', 'sentence'), 'Halo dunia. Apa kabar!');
  assert.equal(tt.changeCase('Halo Dunia', 'snake'), 'halo_dunia');
  assert.equal(tt.changeCase('Halo Dunia', 'kebab'), 'halo-dunia');
  assert.equal(tt.changeCase('Halo Dunia', 'camel'), 'haloDunia');
  assert.equal(tt.changeCase('Halo Dunia', 'pascal'), 'HaloDunia');
  assert.equal(tt.changeCase('haloDunia', 'snake'), 'halo_dunia');
  assert.equal(tt.changeCase('Halo Dunia', 'kapital'), 'HALO DUNIA');
  assert.equal(tt.changeCase('Halo Dunia', 'ular'), 'halo_dunia');
  assert.equal(tt.changeCase('Halo Dunia', 'slug'), 'halo-dunia');
  assert.equal(tt.changeCase('Abc', 'toggle'), 'aBC');
  assert.equal(tt.changeCase('satu dua\nTiga Empat', 'snake'), 'satu_dua\ntiga_empat');
  assert.equal(tt.changeCase('  ', 'upper'), '');
  assert.equal(tt.changeCase('x', 'ngawur'), null);
  assert.equal(tt.changeCase('x', ''), null);
  assert.equal(tt.changeCase('', 'upper'), '');
});

function ctxTools(text, overrides = {}) {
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

test('tools teks: pengguna free ditolak dengan promo premium', async () => {
  for (const cmd of ['json {}', 'diff a | b', 'regex a | b', 'md **x**', 'case upper a']) {
    const { ctx, sent } = ctxTools(cmd, { isPremium: false });
    await utility.handle(ctx);
    assert.equal(sent.premium.length, 1, cmd);
    assert.match(sent.premium[0], /premium/i);
    assert.equal(sent.reply.length, 0, cmd);
  }
});

test('.json dan .diff: format, minify, reply JSON, help, dan format salah', async () => {
  const fmt = ctxTools('json {"nama":"SHIRO","aktif":true}');
  await utility.handle(fmt.ctx);
  assert.match(fmt.sent.reply[0], /JSON Format/);
  assert.ok(fmt.sent.reply[0].includes('"nama": "SHIRO"'));

  const min = ctxTools('json min { "a" : 1 }');
  await utility.handle(min.ctx);
  assert.match(min.sent.reply[0], /JSON Minify/);
  assert.ok(min.sent.reply[0].includes('{"a":1}'));

  const fromQuote = ctxTools('json', { quoted: { text: '[1, 2]' } });
  await utility.handle(fromQuote.ctx);
  assert.match(fromQuote.sent.reply[0], /\(array, \d+ karakter\)/);

  const kosong = ctxTools('json');
  await utility.handle(kosong.ctx);
  assert.match(kosong.sent.reply[0], /Format: \.json/);

  const invalid = ctxTools('json {nama: "x"}');
  await utility.handle(invalid.ctx);
  assert.match(invalid.sent.reply[0], /JSON tidak valid/);

  const diff = ctxTools('diff halo dunia | halo shiro');
  await utility.handle(diff.ctx);
  assert.match(diff.sent.reply[0], /Ditambah : 1 baris/);
  assert.match(diff.sent.reply[0], /Dihapus  : 1 baris/);
  assert.ok(diff.sent.reply[0].includes('- halo dunia'));
  assert.ok(diff.sent.reply[0].includes('+ halo shiro'));

  const reply = ctxTools('diff baris baru\nbaris sama', {
    quoted: { text: 'baris lama\nbaris sama' },
  });
  await utility.handle(reply.ctx);
  assert.ok(reply.sent.reply[0].includes('  baris sama'));
  assert.ok(reply.sent.reply[0].includes('- baris lama'));
  assert.ok(reply.sent.reply[0].includes('+ baris baru'));

  const sama = ctxTools('diff a | a');
  await utility.handle(sama.ctx);
  assert.match(sama.sent.reply[0], /Tidak ada perbedaan/);

  const salah = ctxTools('diff tanpa pemisah');
  await utility.handle(salah.ctx);
  assert.match(salah.sent.reply[0], /Format: \.diff/);
});

test('.regex dan .md: pola slash, pipa, grup, tanpa cocok, markdown polos', async () => {
  const slash = ctxTools('regex /\\b\\d+/g order 12 dan 345');
  await utility.handle(slash.ctx);
  assert.match(slash.sent.reply[0], /Cocok: 2/);
  assert.ok(slash.sent.reply[0].includes('"12" @6-8'));
  assert.ok(slash.sent.reply[0].includes('"345" @13-16'));

  const pipa = ctxTools('regex (\\w+) | halo shiro');
  await utility.handle(pipa.ctx);
  assert.match(pipa.sent.reply[0], /Cocok: 2/);
  assert.ok(pipa.sent.reply[0].includes('grup: halo'));
  assert.ok(pipa.sent.reply[0].includes('grup: shiro'));

  const quoted = ctxTools('regex /shiro/i', { quoted: { text: 'Halo SHIRO' } });
  await utility.handle(quoted.ctx);
  assert.match(quoted.sent.reply[0], /Cocok: 1/);
  assert.ok(quoted.sent.reply[0].includes('"SHIRO" @5-10'));

  const kosong = ctxTools('regex /zzz/i halo');
  await utility.handle(kosong.ctx);
  assert.match(kosong.sent.reply[0], /Tidak ada yang cocok/);

  const invalid = ctxTools('regex /(/g halo');
  await utility.handle(invalid.ctx);
  assert.match(invalid.sent.reply[0], /Regex tidak valid/);

  const formatSalah = ctxTools('regex abc');
  await utility.handle(formatSalah.ctx);
  assert.match(formatSalah.sent.reply[0], /Format: \.regex/);

  const md = ctxTools('md', {
    quoted: { text: '## Judul\n**tebal** [link](https://contoh.id)\n- item satu\n> kutipan' },
  });
  await utility.handle(md.ctx);
  assert.match(md.sent.reply[0], /Markdown → Teks Polos/);
  assert.ok(md.sent.reply[0].includes('Judul'));
  assert.ok(md.sent.reply[0].includes('tebal link (https://contoh.id)'));
  assert.ok(md.sent.reply[0].includes('• item satu'));
  assert.ok(md.sent.reply[0].includes('kutipan'));
  assert.doesNotMatch(md.sent.reply[0], /\*\*|##/);

  const mdKosong = ctxTools('md');
  await utility.handle(mdKosong.ctx);
  assert.match(mdKosong.sent.reply[0], /Format: \.md/);
});

test('.case dan alias: mode, reply, help, dan mode tidak dikenal', async () => {
  const snake = ctxTools('case snake Halo Dunia');
  await utility.handle(snake.ctx);
  assert.match(snake.sent.reply[0], /halo_dunia/);

  const camel = ctxTools('case camel Halo Dunia');
  await utility.handle(camel.ctx);
  assert.match(camel.sent.reply[0], /haloDunia/);

  const upper = ctxTools('upper halo dunia');
  await utility.handle(upper.ctx);
  assert.match(upper.sent.reply[0], /HALO DUNIA/);

  const judul = ctxTools('judul halo dunia');
  await utility.handle(judul.ctx);
  assert.match(judul.sent.reply[0], /Halo Dunia/);

  const reply = ctxTools('lower', { quoted: { text: 'HALO DUNIA' } });
  await utility.handle(reply.ctx);
  assert.match(reply.sent.reply[0], /halo dunia/);

  const tanpaMode = ctxTools('case');
  await utility.handle(tanpaMode.ctx);
  assert.match(tanpaMode.sent.reply[0], /Format: \.case <mode>/);
  assert.match(tanpaMode.sent.reply[0], /snake/);

  const salah = ctxTools('case ngawur halo');
  await utility.handle(salah.ctx);
  assert.match(salah.sent.reply[0], /tidak dikenal/);

  const kosong = ctxTools('case upper');
  await utility.handle(kosong.ctx);
  assert.match(kosong.sent.reply[0], /Teksnya kosong/);
});
