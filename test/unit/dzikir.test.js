// Test dzikir/tasbih counter lokal: sesi, tambah/kurang/reset, target
// tercapai, format progress, dan command premium .dzikir.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { importWithTestData } from '../helper.js';

const { dzikir, utility } = await importWithTestData([
  'src/lib/dzikir.js',
  'src/commands/utility.js',
]);

const USER = '62810@s.whatsapp.net';

test('dzikirMulai & dzikirStatus: target default, kustom, dan validasi', () => {
  const s = dzikir.dzikirMulai(USER);
  assert.equal(s.target, dzikir.DZIKIR_TARGET_DEFAULT);
  assert.equal(s.hitung, 0);
  assert.equal(s.zikir, dzikir.DZIKIR_ZIKIR_DEFAULT);
  assert.equal(s.sisa, 33);

  const kustom = dzikir.dzikirMulai(USER, { target: 100, zikir: 'astaghfirullah' });
  assert.equal(kustom.target, 100);
  assert.equal(kustom.zikir, 'astaghfirullah');
  assert.equal(dzikir.dzikirStatus(USER).target, 100);

  assert.throws(() => dzikir.dzikirMulai(USER, { target: 0 }), /Target harus angka 1-1000/);
  assert.throws(() => dzikir.dzikirMulai(USER, { target: 1001 }), /Target harus angka 1-1000/);
  assert.throws(() => dzikir.dzikirMulai(USER, { target: 'lima' }), /Target harus angka 1-1000/);
});

test('dzikirTambah/Kurang/Reset: cap target, batas bawah, dan selesai', () => {
  dzikir.dzikirMulai(USER, { target: 33 });
  const tiga = dzikir.dzikirTambah(USER, { jumlah: 3 });
  assert.equal(tiga.hitung, 3);
  assert.equal(tiga.total, 3);

  const cap = dzikir.dzikirTambah(USER, { jumlah: 100 });
  assert.equal(cap.hitung, 33);
  assert.equal(cap.selesai, true);
  assert.equal(cap.sisa, 0);

  const kurang = dzikir.dzikirKurang(USER, { jumlah: 5 });
  assert.equal(kurang.hitung, 28);
  assert.equal(kurang.selesai, false);

  const nol = dzikir.dzikirKurang(USER, { jumlah: 100 });
  assert.equal(nol.hitung, 0);

  const reset = dzikir.dzikirReset(USER);
  assert.equal(reset.hitung, 0);
  assert.equal(reset.target, 33);
  assert.equal(dzikir.dzikirStatus(USER).total, 103);

  assert.throws(() => dzikir.dzikirTambah(USER, { jumlah: 0 }), /Jumlah tambah harus angka 1-100/);
  assert.throws(() => dzikir.dzikirKurang(USER, { jumlah: 101 }), /Jumlah kurang harus angka 1-100/);
});

test('formatDzikir: progress bar, sisa, dan tanda selesai', () => {
  dzikir.dzikirMulai(USER, { target: 33, zikir: 'alhamdulillah' });
  dzikir.dzikirTambah(USER, { jumlah: 11 });
  const out = dzikir.formatDzikir(dzikir.dzikirStatus(USER));
  assert.match(out, /📿 \*Dzikir: alhamdulillah\*/);
  assert.ok(out.includes('11/33'));
  assert.ok(out.includes('Sisa : 22'));
  assert.match(out, /\.dzikir 10 \(\+10\)/);
  assert.ok(!out.includes('Target tercapai'));

  const selesai = dzikir.formatDzikir(dzikir.dzikirTambah(USER, { jumlah: 22 }));
  assert.match(selesai, /✅ Target tercapai/);
  assert.equal(dzikir.formatDzikir(null), '');
});

function ctxDzikir(text, overrides = {}) {
  const sent = {
    reply: /** @type {string[]} */ ([]),
    premium: /** @type {string[]} */ ([]),
  };
  const trimmed = String(text).trim();
  const head = trimmed.match(/^(\S+)(?:\s+([\s\S]*))?$/);
  const rest = head?.[2] || '';
  const parts = rest ? rest.split(/\s+/).filter(Boolean) : [];
  const ctx = {
    m: { chat: '6281@s.whatsapp.net', sender: USER, key: { id: 'x' } },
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

test('dzikir/tasbih: pengguna free ditolak dengan promo premium', async () => {
  for (const cmd of ['dzikir', 'tasbih mulai', 'dzikir 5', 'dzikir status']) {
    const { ctx, sent } = ctxDzikir(cmd, { isPremium: false });
    await utility.handle(ctx);
    assert.equal(sent.premium.length, 1, cmd);
    assert.match(sent.premium[0], /premium/i);
    assert.equal(sent.reply.length, 0, cmd);
  }
});

test('.dzikir: tambah 1, tambah 10, mulai, kurang, reset, status, bantuan', async () => {
  dzikir.dzikirMulai(USER, { target: 5 });

  const tambah = ctxDzikir('dzikir');
  await utility.handle(tambah.ctx);
  assert.match(tambah.sent.reply[0], /1\/5/);

  const tambah10 = ctxDzikir('dzikir 10');
  await utility.handle(tambah10.ctx);
  assert.match(tambah10.sent.reply[0], /5\/5/);
  assert.match(tambah10.sent.reply[0], /Target tercapai/);

  const mulai = ctxDzikir('dzikir mulai 100 astaghfirullah');
  await utility.handle(mulai.ctx);
  assert.match(mulai.sent.reply[0], /Dzikir dimulai — target 100 astaghfirullah/);
  assert.match(mulai.sent.reply[0], /0\/100/);

  const kurang = ctxDzikir('dzikir');
  await utility.handle(kurang.ctx);
  const kurangLagi = ctxDzikir('dzikir kurang 2');
  await utility.handle(kurangLagi.ctx);
  assert.match(kurangLagi.sent.reply[0], /0\/100/);

  const status = ctxDzikir('dzikir status');
  await utility.handle(status.ctx);
  assert.match(status.sent.reply[0], /astaghfirullah/);

  const alias = ctxDzikir('tasbih');
  await utility.handle(alias.ctx);
  assert.match(alias.sent.reply[0], /1\/100/);

  const targetSalah = ctxDzikir('dzikir mulai 2000');
  await utility.handle(targetSalah.ctx);
  assert.match(targetSalah.sent.reply[0], /❌ Target harus angka 1-1000/);

  const reset = ctxDzikir('dzikir reset');
  await utility.handle(reset.ctx);
  assert.match(reset.sent.reply[0], /Hitungan direset/);

  const bantuan = ctxDzikir('dzikir bantuan');
  await utility.handle(bantuan.ctx);
  assert.match(bantuan.sent.reply[0], /Format:/);
  assert.match(bantuan.sent.reply[0], /\.dzikir mulai \[target/);
});
