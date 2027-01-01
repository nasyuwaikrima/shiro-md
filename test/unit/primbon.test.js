// Test primbon weton: parsing nama weton, kecocokan neptu (7 hasil),
// mode tanggal/weton, dan command .primbon / .kecocokan (gate premium).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { importWithTestData } from '../helper.js';

const { 'calendar-id': cal, utility } = await importWithTestData([
  'src/lib/calendar-id.js',
  'src/commands/utility.js',
]);

async function withNow(ms, fn) {
  const orig = Date.now;
  Date.now = () => ms;
  try {
    return await fn();
  } finally {
    Date.now = orig;
  }
}

test('parseWetonInput: nama hari + pasaran, urutan bebas, ejaan Jawa', () => {
  const legi = cal.parseWetonInput('Jumat Legi');
  assert.equal(legi.weekday, 'Jumat');
  assert.equal(legi.weekdayJawa, 'Jumat');
  assert.equal(legi.pasaran, 'Legi');
  assert.equal(legi.weton, 'Jumat Legi');
  assert.equal(legi.weekdayNeptu, 6);
  assert.equal(legi.pasaranNeptu, 5);
  assert.equal(legi.neptu, 11);

  assert.equal(cal.parseWetonInput('jumat pon').neptu, 13);
  assert.equal(cal.parseWetonInput('legi jumat').weton, 'Jumat Legi');

  const ahad = cal.parseWetonInput('Minggu Kliwon');
  assert.equal(ahad.weekday, 'Minggu');
  assert.equal(ahad.weekdayJawa, 'Ahad');
  assert.equal(ahad.weton, 'Ahad Kliwon');
  assert.equal(ahad.neptu, 13);

  const setu = cal.parseWetonInput('setu pahing');
  assert.equal(setu.weekday, 'Sabtu');
  assert.equal(setu.weton, 'Setu Pahing');
  assert.equal(setu.neptu, 18);

  assert.equal(cal.parseWetonInput('jumat'), null);
  assert.equal(cal.parseWetonInput('jumat ngawur'), null);
  assert.equal(cal.parseWetonInput(''), null);
  assert.equal(cal.parseWetonInput(null), null);
});

test('cekKecocokan: jumlah neptu bagi 7 menghasilkan tujuh kategori', () => {
  assert.equal(cal.WETON_COCOK[1].nama, 'Pegat');
  assert.equal(cal.WETON_COCOK[7].nama, 'Sujanan');

  const cases = [
    ['Jumat Legi', 'Jumat Legi', 22, 1, 'Pegat'],
    ['Jumat Legi', 'Ahad Kliwon', 24, 3, 'Jodoh'],
    ['Jumat Legi', 'Selasa Wage', 18, 4, 'Topo'],
    ['Jumat Legi', 'Selasa Legi', 19, 5, 'Tinari'],
    ['Jumat Legi', 'Minggu Wage', 20, 6, 'Padu'],
    ['Jumat Legi', 'Selasa Pon', 21, 7, 'Sujanan'],
  ];
  for (const [a, b, total, sisa, nama] of cases) {
    const wa = cal.parseWetonInput(a);
    const wb = cal.parseWetonInput(b);
    const res = cal.cekKecocokan(wa, wb);
    assert.equal(res.totalNeptu, total, `${a} + ${b}`);
    assert.equal(res.sisa, sisa, `${a} + ${b}`);
    assert.equal(res.nama, nama, `${a} + ${b}`);
    assert.ok(res.arti.length > 10);
    assert.ok(res.saran.length > 10);
  }
  // 11 + 12 = 23 → sisa 2 = Ratu.
  const ratu = cal.cekKecocokan({ neptu: 11 }, { neptu: 12 });
  assert.equal(ratu.totalNeptu, 23);
  assert.equal(ratu.sisa, 2);
  assert.equal(ratu.nama, 'Ratu');
});

function ctxPrimbon(text, overrides = {}) {
  const sent = {
    reply: /** @type {string[]} */ ([]),
    premium: /** @type {string[]} */ ([]),
  };
  const parts = String(text).trim().split(/\s+/).filter(Boolean);
  const ctx = {
    m: { chat: '6281@s.whatsapp.net', sender: '6281@s.whatsapp.net', key: { id: 'x' } },
    sock: { sendMessage: async () => ({}) },
    text: parts.slice(1).join(' '),
    args: parts.slice(1),
    command: parts[0].toLowerCase(),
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

test('.primbon: pengguna free ditolak dengan promo premium', async () => {
  const { ctx, sent } = ctxPrimbon('primbon', { isPremium: false });
  await utility.handle(ctx);
  assert.equal(sent.premium.length, 1);
  assert.match(sent.premium[0], /premium/i);
  assert.equal(sent.reply.length, 0);

  const kecocokan = ctxPrimbon('kecocokan 17-08-1945 01-01-2027', { isPremium: false });
  await utility.handle(kecocokan.ctx);
  assert.equal(kecocokan.sent.premium.length, 1);
});

test('.primbon: hari ini, tanggal, dan nama weton langsung', async () => {
  await withNow(Date.UTC(2027, 0, 1, 3), async () => {
    const hariIni = ctxPrimbon('primbon');
    await utility.handle(hariIni.ctx);
    assert.match(hariIni.sent.reply[0], /Jumat, 1 Januari 2027/);
    assert.match(hariIni.sent.reply[0], /Weton\s+: Jumat Pon/);
    assert.match(hariIni.sent.reply[0], /Neptu\s+: 13 \(hari 6 \+ pasaran 7\)/);
  });

  const tanggal = ctxPrimbon('primbon 17-08-1945');
  await utility.handle(tanggal.ctx);
  assert.match(tanggal.sent.reply[0], /Jumat, 17 Agustus 1945/);
  assert.match(tanggal.sent.reply[0], /Weton\s+: Jumat Legi/);
  assert.match(tanggal.sent.reply[0], /Neptu\s+: 11 \(hari 6 \+ pasaran 5\)/);

  const nama = ctxPrimbon('primbon minggu kliwon');
  await utility.handle(nama.ctx);
  assert.match(nama.sent.reply[0], /Weton\s+: Ahad Kliwon/);
  assert.match(nama.sent.reply[0], /Neptu\s+: 13/);
  assert.doesNotMatch(nama.sent.reply[0], /📅/);

  const salah = ctxPrimbon('primbon ngawur');
  await utility.handle(salah.ctx);
  assert.match(salah.sent.reply[0], /Format: \.primbon/);
});

test('.kecocokan: dua tanggal, dua weton, pipa, dan format salah', async () => {
  const tgl = ctxPrimbon('kecocokan 17-08-1945 01-01-2027');
  await utility.handle(tgl.ctx);
  const r1 = tgl.sent.reply[0];
  assert.match(r1, /Weton 1 : Jumat Legi \(neptu 11\)/);
  assert.match(r1, /Weton 2 : Jumat Pon \(neptu 13\)/);
  assert.match(r1, /Jumlah  : 24 → sisa 3 \(bagi 7\)/);
  assert.match(r1, /\*Jodoh\*/);
  assert.match(r1, /bukan penentu takdir/);

  const weton = ctxPrimbon('kecocokan jumat legi selasa kliwon');
  await utility.handle(weton.ctx);
  assert.match(weton.sent.reply[0], /Weton 2 : Selasa Kliwon \(neptu 11\)/);
  assert.match(weton.sent.reply[0], /Jumlah  : 22 → sisa 1/);
  assert.match(weton.sent.reply[0], /\*Pegat\*/);

  const pipa = ctxPrimbon('primbon cocok 17-08-1945 | minggu kliwon');
  await utility.handle(pipa.ctx);
  assert.match(pipa.sent.reply[0], /Weton 1 : Jumat Legi/);
  assert.match(pipa.sent.reply[0], /Weton 2 : Ahad Kliwon/);
  assert.match(pipa.sent.reply[0], /\*Jodoh\*/);

  const salah = ctxPrimbon('kecocokan 17-08-1945');
  await utility.handle(salah.ctx);
  assert.match(salah.sent.reply[0], /Format kecocokan weton/);
});
