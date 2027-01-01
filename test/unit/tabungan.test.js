// Test pencatat target tabungan: target, setor/tarik, progress, mutasi,
// hapus, dan command premium .tabungan/.nabung.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { importWithTestData } from '../helper.js';

const { tabungan, utility } = await importWithTestData([
  'src/lib/tabungan.js',
  'src/commands/utility.js',
]);

const USER = '62810@s.whatsapp.net';

test('tabunganMulai/Setor/Tarik: progres, cap, dan validasi', () => {
  const mulai = tabungan.tabunganMulai(USER, { target: 1_000_000, nama: 'Liburan' });
  assert.equal(mulai.target, 1_000_000);
  assert.equal(mulai.saldo, 0);
  assert.equal(mulai.nama, 'Liburan');

  const setor = tabungan.tabunganSetor(USER, { jumlah: 250_000, catatan: 'gaji' });
  assert.equal(setor.saldo, 250_000);
  assert.equal(setor.persen, 25);
  assert.equal(setor.sisa, 750_000);
  assert.equal(setor.transaksi[0].tipe, 'setor');

  const cap = tabungan.tabunganSetor(USER, { jumlah: 2_000_000 });
  assert.equal(cap.saldo, 2_250_000);
  assert.equal(cap.persen, 100);
  assert.equal(cap.selesai, true);

  const tarik = tabungan.tabunganTarik(USER, { jumlah: 1_250_000 });
  assert.equal(tarik.saldo, 1_000_000);
  assert.equal(tarik.persen, 100);
  assert.equal(tarik.transaksi[0].tipe, 'tarik');

  assert.throws(
    () => tabungan.tabunganMulai(USER, { target: 5_000 }),
    /Target harus angka 10000-100000000/,
  );
  assert.throws(() => tabungan.tabunganSetor(USER, { jumlah: 0 }), /Jumlah harus angka/);
  assert.throws(
    () => tabungan.tabunganSetor('user-baru', { jumlah: 5_000 }),
    /Belum ada target/,
  );
});

test('tabunganStatus/Hapus: status tanpa target dan penghapusan', () => {
  const kosong = tabungan.tabunganStatus('user-kosong');
  assert.equal(kosong.target, 0);
  assert.equal(kosong.persen, 0);
  assert.equal(kosong.selesai, false);

  assert.equal(tabungan.tabunganHapus(USER), true);
  assert.equal(tabungan.tabunganHapus(USER), false);
  assert.equal(tabungan.tabunganStatus(USER).target, 0);
});

test('formatTabungan: progress bar, rupiah, mutasi, target tercapai', () => {
  tabungan.tabunganMulai(USER, { target: 100_000, nama: 'Gadget' });
  tabungan.tabunganSetor(USER, { jumlah: 50_000, catatan: 'bulanan' });
  const out = tabungan.formatTabungan(tabungan.tabunganStatus(USER));
  assert.match(out, /💰 \*Tabungan — Gadget\*/);
  assert.ok(out.includes('50%'));
  assert.ok(out.includes('Rp 50.000'));
  assert.match(out, /Rp 100\.000/);
  assert.match(out, /\.tabungan set <jumlah>/);
  assert.ok(!out.includes('Target tercapai'));

  const selesai = tabungan.formatTabungan(
    tabungan.tabunganSetor(USER, { jumlah: 50_000 }),
  );
  assert.match(selesai, /🎉 Target tercapai/);

  const tanpaTarget = tabungan.formatTabungan(tabungan.tabunganStatus('tanpa-target'));
  assert.match(tanpaTarget, /Belum ada target/);
  assert.match(tabungan.formatTabungan(null), /Belum ada target/);
});

function ctxTab(text, overrides = {}) {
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

test('tabungan/nabung: pengguna free ditolak dengan promo premium', async () => {
  for (const cmd of ['tabungan mulai 100000', 'nabung set 50000', 'tabungan', 'nabung status']) {
    const { ctx, sent } = ctxTab(cmd, { isPremium: false });
    await utility.handle(ctx);
    assert.equal(sent.premium.length, 1, cmd);
    assert.match(sent.premium[0], /premium/i);
    assert.equal(sent.reply.length, 0, cmd);
  }
});

test('.tabungan: mulai, setor, tarik, status, reset, dan validasi', async () => {
  tabungan.tabunganHapus(USER);
  const mulai = ctxTab('tabungan mulai 1000000 Liburan Bali');
  await utility.handle(mulai.ctx);
  assert.match(mulai.sent.reply[0], /Target tabungan dibuat/);
  assert.match(mulai.sent.reply[0], /0%/);
  assert.match(mulai.sent.reply[0], /Liburan Bali/);

  const setor = ctxTab('tabungan set 250000 gaji');
  await utility.handle(setor.ctx);
  assert.ok(setor.sent.reply[0].includes('25%'));
  assert.ok(setor.sent.reply[0].includes('Rp 250.000'));
  assert.ok(setor.sent.reply[0].includes('+Rp 250.000 (gaji)'));

  const tarik = ctxTab('tabungan tarik 50000 jajan');
  await utility.handle(tarik.ctx);
  assert.ok(tarik.sent.reply[0].includes('Rp 200.000'));
  assert.ok(tarik.sent.reply[0].includes('-Rp 50.000 (jajan)'));

  const status = ctxTab('tabungan status');
  await utility.handle(status.ctx);
  assert.match(status.sent.reply[0], /20%/);

  const targetSalah = ctxTab('tabungan mulai 5000');
  await utility.handle(targetSalah.ctx);
  assert.match(targetSalah.sent.reply[0], /❌ Target harus angka 10000-100000000/);

  const jumlahSalah = ctxTab('tabungan set abc');
  await utility.handle(jumlahSalah.ctx);
  assert.match(jumlahSalah.sent.reply[0], /❌ Jumlah harus angka/);

  const reset = ctxTab('tabungan reset');
  await utility.handle(reset.ctx);
  assert.match(reset.sent.reply[0], /dihapus/);

  const resetLagi = ctxTab('tabungan reset');
  await utility.handle(resetLagi.ctx);
  assert.match(resetLagi.sent.reply[0], /Belum ada data tabungan/);

  const statusKosong = ctxTab('nabung status');
  await utility.handle(statusKosong.ctx);
  assert.match(statusKosong.sent.reply[0], /Belum ada target/);
});
