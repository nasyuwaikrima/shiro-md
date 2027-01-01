// Test utang/piutang, fidyah/qadha, dan kalender puasa sunnah lokal.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { importWithTestData } from '../helper.js';

const { utang, 'fidyah-puasa': fidyahPuasa, utility } = await importWithTestData([
  'src/lib/utang.js',
  'src/lib/fidyah-puasa.js',
  'src/commands/utility.js',
]);

const USER = '62810@s.whatsapp.net';

test('utangTambah/List/Lunas/Hapus/Rekap: siklus lengkap + validasi', () => {
  utang.utangHapusSemua(USER);
  const utangA = utang.utangTambah({
    userId: USER, jenis: 'utang', nama: 'Warung Bu Siti', jumlah: 50_000, jatuhTempoHari: 7,
  });
  assert.match(utangA.id, /^ut-/);
  const piutangB = utang.utangTambah({
    userId: USER, jenis: 'piutang', nama: 'Andi', jumlah: 120_000, jatuhTempoHari: 0,
  });

  const list = utang.utangList(USER);
  assert.equal(list.length, 2);

  const rekap = utang.utangRekap(USER);
  assert.equal(rekap.totalUtang, 50_000);
  assert.equal(rekap.totalPiutang, 120_000);
  assert.equal(rekap.jatuhTempo.length, 0); // belum jatuh tempo / tanpa tempo

  const lunas = utang.utangLunas(USER, utangA.id);
  assert.equal(lunas.lunas, true);
  assert.equal(utang.utangRekap(USER).totalUtang, 0);

  assert.equal(utang.utangHapus(USER, piutangB.id), true);
  assert.equal(utang.utangHapus(USER, piutangB.id), false);
  assert.equal(utang.utangList(USER).length, 1);

  assert.throws(
    () => utang.utangTambah({ userId: USER, jenis: 'transfer', nama: 'X', jumlah: 1_000 }),
    /Jenis harus utang atau piutang/,
  );
  assert.throws(
    () => utang.utangTambah({ userId: USER, jenis: 'utang', nama: '', jumlah: 1_000 }),
    /Nama pihak wajib/,
  );
  assert.throws(
    () => utang.utangTambah({ userId: USER, jenis: 'utang', nama: 'X', jumlah: 0 }),
    /Jumlah harus angka/,
  );
  assert.throws(
    () => utang.utangTambah({ userId: USER, jenis: 'utang', nama: 'X', jumlah: 1_000, jatuhTempoHari: 4000 }),
    /Jatuh tempo harus 0-3650/,
  );
});

test('formatUtang: rekap, status tempo, dan petunjuk lunas', () => {
  const rekap = utang.utangRekap(USER);
  const out = utang.formatUtang(rekap);
  assert.match(out, /🧾 \*Utang & Piutang\*/);
  assert.match(out, /Total utang aktif/);
  assert.match(out, /\.utang lunas <id>/);
  assert.equal(utang.formatUtang(null), '');
});

test('hitungFidyah & infoQadha: takaran beras dan validasi', () => {
  const f = fidyahPuasa.hitungFidyah(30);
  assert.equal(f.berasKg, 75);
  assert.equal(f.total, 75 * 12_000);
  assert.equal(f.alternatifUang, 360_000);

  const kustom = fidyahPuasa.hitungFidyah(2, { hargaBerasKg: 15_000 });
  assert.equal(kustom.berasKg, 5);
  assert.equal(kustom.total, 75_000);

  assert.throws(() => fidyahPuasa.hitungFidyah(0), /harus angka 1-365/);
  assert.throws(
    () => fidyahPuasa.hitungFidyah(30, { hargaBerasKg: 500 }),
    /Harga beras per kg/,
  );

  const q = fidyahPuasa.infoQadha(5);
  assert.ok(q.pesan.includes('5 hari'));
  assert.throws(() => fidyahPuasa.infoQadha(400), /harus angka 1-365/);
});

test('puasaSunnahMendatang: Senin/Kamis pasti muncul dalam 7 hari', () => {
  const hasil = fidyahPuasa.puasaSunnahMendatang({ hari: 7 });
  assert.equal(hasil.jumlahHari, 7);
  assert.ok(hasil.daftar.length >= 2); // Senin & Kamis selalu ada dalam 7 hari
  assert.ok(hasil.daftar.every((d) => d.jenis.includes('Senin/Kamis')));

  const rentangPanjang = fidyahPuasa.puasaSunnahMendatang({ hari: 365 });
  assert.ok(rentangPanjang.daftar.some((d) => d.jenis.includes('Senin/Kamis')));
  assert.equal(fidyahPuasa.formatPuasaSunnah(null), '');
});

function ctx(text, overrides = {}) {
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

test('utang/fidyah/qadha/puasa: pengguna free ditolak dengan promo premium', async () => {
  for (const cmd of ['utang tambah Budi 50000', 'fidyah 30', 'qadha 5', 'puasa', 'piutang list']) {
    const { ctx: c, sent } = ctx(cmd, { isPremium: false });
    await utility.handle(c);
    assert.equal(sent.premium.length, 1, cmd);
    assert.match(sent.premium[0], /premium/i);
    assert.equal(sent.reply.length, 0, cmd);
  }
});

test('.utang/.piutang: tambah, rekap, lunas, hapus, dan validasi', async () => {
  utang.utangHapusSemua(USER);
  const tambah = ctx('utang tambah 50000 Warung Bu Siti 7');
  await utility.handle(tambah.ctx);
  assert.match(tambah.sent.reply[0], /🧾 \*Catatan utang dibuat\*/);
  assert.ok(tambah.sent.reply[0].includes('Warung Bu Siti'));
  assert.match(tambah.sent.reply[0], /Tempo : 7 hari/);
  assert.match(tambah.sent.reply[0], /`ut-/);

  const rekap = ctx('utang');
  await utility.handle(rekap.ctx);
  assert.match(rekap.sent.reply[0], /Total utang aktif : Rp 50\.000/);

  const idMatch = rekap.sent.reply[0].match(/`(ut-[a-z0-9]+)`/)?.[1];
  const lunas = ctx(`utang lunas ${idMatch}`);
  await utility.handle(lunas.ctx);
  assert.match(lunas.sent.reply[0], /ditandai lunas/);

  const piutang = ctx('piutang tambah 120000 Andi');
  await utility.handle(piutang.ctx);
  assert.match(piutang.sent.reply[0], /Catatan piutang dibuat/);

  const jumlahSalah = ctx('utang tambah kosong Budi');
  await utility.handle(jumlahSalah.ctx);
  assert.match(jumlahSalah.sent.reply[0], /❌ Jumlah harus angka/);

  const hapus = ctx(`utang hapus ${idMatch}`);
  await utility.handle(hapus.ctx);
  assert.match(hapus.sent.reply[0], /dihapus/);
});

test('.fidyah/.qadha/.puasa: hasil, kustom harga, dan validasi', async () => {
  const fidyah = ctx('fidyah 30');
  await utility.handle(fidyah.ctx);
  assert.match(fidyah.sent.reply[0], /🕌 \*Fidyah Puasa\*/);
  assert.ok(fidyah.sent.reply[0].includes('75 kg'));
  assert.match(fidyah.sent.reply[0], /Rp 900\.000/);

  const kustom = ctx('fidyah 2 15000');
  await utility.handle(kustom.ctx);
  assert.ok(kustom.sent.reply[0].includes('Rp 75.000'));

  const qadha = ctx('qadha 5');
  await utility.handle(qadha.ctx);
  assert.match(qadha.sent.reply[0], /mengganti 5 hari/);

  const fidyahSalah = ctx('fidyah 0');
  await utility.handle(fidyahSalah.ctx);
  assert.match(fidyahSalah.sent.reply[0], /❌ Jumlah hari puasa harus angka 1-365/);

  const puasa = ctx('puasa 7');
  await utility.handle(puasa.ctx);
  assert.match(puasa.sent.reply[0], /🌙 \*Puasa Sunnah 7 hari ke depan\*/);
  assert.match(puasa.sent.reply[0], /Senin\/Kamis/);
});
