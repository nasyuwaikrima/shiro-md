// Test dompet keuangan pribadi: masuk/keluar, saldo, laporan rekap
// kategori bulan WIB, reset, dan command premium .dompet.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { importWithTestData } from '../helper.js';

const { dompet, utility } = await importWithTestData([
  'src/lib/dompet.js',
  'src/commands/utility.js',
]);

const USER = '62810@s.whatsapp.net';

test('dompetCatat: masuk/keluar, kategori tak dikenal → lain, validasi', () => {
  const masuk = dompet.dompetCatat(USER, { tipe: 'masuk', jumlah: 500_000, kategori: 'lain', catatan: 'gaji' });
  assert.equal(masuk.saldo, 500_000);
  assert.equal(masuk.mutasi.kategori, 'lain');

  const keluar = dompet.dompetCatat(USER, { tipe: 'keluar', jumlah: 25_000, kategori: 'makan' });
  assert.equal(keluar.saldo, 475_000);
  assert.equal(keluar.mutasi.kategori, 'makan');

  const kategoriAneh = dompet.dompetCatat(USER, { tipe: 'keluar', jumlah: 1_000, kategori: 'ngawur' });
  assert.equal(kategoriAneh.mutasi.kategori, 'lain');

  assert.throws(
    () => dompet.dompetCatat(USER, { tipe: 'transfer', jumlah: 1_000 }),
    /Tipe mutasi/,
  );
  assert.throws(
    () => dompet.dompetCatat(USER, { tipe: 'keluar', jumlah: 0 }),
    /Jumlah harus angka/,
  );
  assert.throws(
    () => dompet.dompetCatat(USER, { tipe: 'keluar', jumlah: 'banyak' }),
    /Jumlah harus angka/,
  );
});

test('dompetLaporan: rekap kategori bulan WIB berjalan', () => {
  const l = dompet.dompetLaporan(USER);
  assert.equal(l.saldo, 474_000);
  assert.ok(l.totalMasuk >= 500_000);
  assert.ok(l.totalKeluar >= 26_000);
  assert.ok(l.rekap.length >= 1);
  assert.ok(l.rekap[0].jumlah >= l.rekap.at(-1).jumlah || l.rekap.length === 1);
  assert.ok(l.terakhir.length <= 5);
});

test('dompetReset: hapus data', () => {
  assert.equal(dompet.dompetReset(USER), true);
  assert.equal(dompet.dompetReset(USER), false);
  assert.equal(dompet.dompetLaporan(USER).saldo, 0);
});

test('formatDompet: saldo, rekap, mutasi terakhir', () => {
  dompet.dompetCatat(USER, { tipe: 'masuk', jumlah: 200_000, catatan: 'bonus' });
  dompet.dompetCatat(USER, { tipe: 'keluar', jumlah: 30_000, kategori: 'transport' });
  const out = dompet.formatDompet(dompet.dompetLaporan(USER));
  assert.match(out, /👛 \*Dompet\*/);
  assert.ok(out.includes('Rp 170.000'));
  assert.match(out, /◉ transport: Rp 30\.000/);
  assert.match(out, /-Rp 30\.000 \[transport\]/);
  assert.equal(dompet.formatDompet(null), '');
});

function ctxDompet(text, overrides = {}) {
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

test('dompet/keuangan: pengguna free ditolak dengan promo premium', async () => {
  for (const cmd of ['dompet masuk 50000', 'keuangan keluar 5000', 'dompet', 'dompet laporan']) {
    const { ctx, sent } = ctxDompet(cmd, { isPremium: false });
    await utility.handle(ctx);
    assert.equal(sent.premium.length, 1, cmd);
    assert.match(sent.premium[0], /premium/i);
    assert.equal(sent.reply.length, 0, cmd);
  }
});

test('.dompet: masuk, keluar, laporan, bantuan, reset, dan validasi', async () => {
  dompet.dompetReset(USER);
  const masuk = ctxDompet('dompet masuk 500000 lain gaji');
  await utility.handle(masuk.ctx);
  assert.match(masuk.sent.reply[0], /📈 \*Tercatat masuk\*/);
  assert.ok(masuk.sent.reply[0].includes('Rp 500.000'));

  const keluar = ctxDompet('dompet keluar 25000 makan bakso');
  await utility.handle(keluar.ctx);
  assert.match(keluar.sent.reply[0], /📉 \*Tercatat keluar\*/);
  assert.ok(keluar.sent.reply[0].includes('makan'));

  const laporan = ctxDompet('dompet laporan');
  await utility.handle(laporan.ctx);
  assert.match(laporan.sent.reply[0], /👛 \*Dompet\*/);
  assert.match(laporan.sent.reply[0], /Rp 475\.000/);
  assert.match(laporan.sent.reply[0], /Terakhir/);

  const jumlahSalah = ctxDompet('dompet masuk kosong');
  await utility.handle(jumlahSalah.ctx);
  assert.match(jumlahSalah.sent.reply[0], /❌ Jumlah harus angka/);

  const bantuan = ctxDompet('dompet bantuan');
  await utility.handle(bantuan.ctx);
  assert.match(bantuan.sent.reply[0], /\.dompet masuk <jumlah>/);

  const reset = ctxDompet('dompet reset');
  await utility.handle(reset.ctx);
  assert.match(reset.sent.reply[0], /dihapus/);

  const resetLagi = ctxDompet('dompet reset');
  await utility.handle(resetLagi.ctx);
  assert.match(resetLagi.sent.reply[0], /Belum ada data dompet/);
});
