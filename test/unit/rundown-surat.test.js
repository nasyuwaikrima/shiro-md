// Test pembuat rundown acara & template surat lokal: parsing sesi,
// durasi, template placeholder, dan command premium .rundown/.surat.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { importWithTestData } from '../helper.js';

const { rundown, surat, utility } = await importWithTestData([
  'src/lib/rundown.js',
  'src/lib/surat.js',
  'src/commands/utility.js',
]);

test('parseRundown: rentang jam, jam tunggal, dan durasi', () => {
  const p = rundown.parseRundown('10:00-10:15 Buka acara | 10:15 Sambutan | 10.15-11.00 Diskusi');
  assert.equal(p.ok, true);
  assert.equal(p.items.length, 3);
  assert.equal(p.items[0].waktu, '10:00-10:15');
  assert.equal(p.items[0].judul, 'Buka acara');
  assert.equal(p.items[0].menit, 15);
  assert.equal(p.items[1].menit, null);
  assert.equal(p.items[2].waktu, '10:15-11:00');
  assert.equal(p.items[2].menit, 45);
  assert.equal(p.totalMenit, 60);
  assert.equal(p.sesi, 3);
});

test('parseRundown: validasi kosong, kelebihan sesi, format, dan jam', () => {
  assert.equal(rundown.parseRundown('').ok, false);
  assert.match(rundown.parseRundown('').error, /Rundown kosong/);

  const banyak = Array.from({ length: 21 }, (_, i) => `10:00 Sesi ${i + 1}`).join(' | ');
  assert.equal(rundown.parseRundown(banyak).ok, false);

  const salahFormat = rundown.parseRundown('10:00-10:15 Buka | cuma judul tanpa jam');
  assert.equal(salahFormat.ok, false);
  assert.match(salahFormat.error, /Format sesi tidak dikenal/);

  const jamSalah = rundown.parseRundown('25:00 Buka');
  assert.equal(jamSalah.ok, false);
  assert.match(jamSalah.error, /Jam tidak valid/);

  const judulPanjang = rundown.parseRundown(`10:00 ${'a'.repeat(61)}`);
  assert.equal(judulPanjang.ok, false);
  assert.match(judulPanjang.error, /maksimal 60 karakter/);
});

test('formatRundown: tabel sesi, total durasi, dan judul kustom', () => {
  const p = rundown.parseRundown('09:00-09:30 Pembukaan | 09:30-10:30 Materi 1');
  const out = rundown.formatRundown(p, { judul: 'Seminar Affiliate' });
  assert.match(out, /🗓️ \*Seminar Affiliate\*/);
  assert.ok(out.includes('09:00-09:30 — Pembukaan (30 mnt)'));
  assert.ok(out.includes('09:30-10:30 — Materi 1 (60 mnt)'));
  assert.match(out, /Total durasi terjadwal: 90 menit \(2 sesi\)/);

  const tanpaDurasi = rundown.parseRundown('09:00 Pembukaan');
  const out2 = rundown.formatRundown(tanpaDurasi);
  assert.match(out2, /total durasi tidak dihitung/);
  assert.equal(rundown.formatRundown(null), '');
});

test('resolveSuratJenis & buatSurat: tiga jenis + tanggal WIB', () => {
  assert.equal(surat.resolveSuratJenis('Perjanjian'), 'perjanjian');
  assert.equal(surat.resolveSuratJenis('moa'), 'perjanjian');
  assert.equal(surat.resolveSuratJenis('kontrak'), 'sewa');
  assert.equal(surat.resolveSuratJenis('suratkuasa'), 'kuasa');
  assert.equal(surat.resolveSuratJenis('ngawur'), null);

  const t0 = Date.UTC(2027, 0, 1, 3, 0, 0);
  const perjanjian = surat.buatSurat({
    jenis: 'perjanjian',
    nama: 'PT Maju',
    lawan: 'CV Berkah',
    now: t0,
  });
  assert.equal(perjanjian.label, 'Perjanjian Kerjasama');
  assert.ok(perjanjian.teks.includes('PT Maju, selaku Pihak Pertama'));
  assert.ok(perjanjian.teks.includes('CV Berkah, selaku Pihak Kedua'));
  assert.ok(perjanjian.teks.includes('1 Januari 2027'));

  const sewa = surat.buatSurat({ jenis: 'sewa', nama: 'Budi', lawan: 'Sari', now: t0 });
  assert.ok(sewa.teks.includes('Budi, selaku Penyewa'));
  assert.ok(sewa.teks.includes('Sari, selaku Pemilik Ruang'));

  const kuasa = surat.buatSurat({ jenis: 'kuasa', nama: 'Budi', now: t0 });
  assert.ok(kuasa.teks.includes('Budi, selaku Pemberi Kuasa'));
  assert.ok(kuasa.teks.includes('........................, selaku Penerima Kuasa'));

  assert.throws(() => surat.buatSurat({ jenis: 'ngawur', nama: 'Budi' }), /Jenis surat/);
  assert.throws(() => surat.buatSurat({ jenis: 'sewa', nama: '' }), /Nama pihak wajib/);
  assert.throws(
    () => surat.buatSurat({ jenis: 'sewa', nama: 'x'.repeat(41) }),
    /maksimal 40 karakter/,
  );
});

test('formatSurat: judul, isi, dan disclaimer hukum', () => {
  const s = surat.buatSurat({ jenis: 'kuasa', nama: 'Budi' });
  const out = surat.formatSurat(s);
  assert.match(out, /📄 \*Surat Kuasa\*/);
  assert.match(out, /Draft edukasi — bukan nasihat hukum/);
  assert.match(out, /notaris/);
  assert.equal(surat.formatSurat(null), '');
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

test('rundown/surat: pengguna free ditolak dengan promo premium', async () => {
  for (const cmd of ['rundown 10:00 Buka', 'surat kuasa Budi', 'rundown', 'surat']) {
    const { ctx: c, sent } = ctx(cmd, { isPremium: false });
    await utility.handle(c);
    assert.equal(sent.premium.length, 1, cmd);
    assert.match(sent.premium[0], /premium/i);
    assert.equal(sent.reply.length, 0, cmd);
  }
});

test('.rundown: judul kustom, hasil, dan validasi', async () => {
  const dasar = ctx(
    'rundown judul: Seminar Affiliate | 09:00-09:30 Pembukaan | 09:30-10:30 Materi 1',
  );
  await utility.handle(dasar.ctx);
  assert.match(dasar.sent.reply[0], /🗓️ \*Seminar Affiliate\*/);
  assert.ok(dasar.sent.reply[0].includes('09:00-09:30 — Pembukaan (30 mnt)'));
  assert.match(dasar.sent.reply[0], /Total durasi terjadwal: 90 menit/);

  const formatSalah = ctx('rundown cuma teks tanpa jam');
  await utility.handle(formatSalah.ctx);
  assert.match(formatSalah.sent.reply[0], /❌ Format sesi tidak dikenal/);

  const tanpaArgs = ctx('rundown');
  await utility.handle(tanpaArgs.ctx);
  assert.match(tanpaArgs.sent.reply[0], /pisahkan dengan tanda \|/i);
});

test('.surat: list, tiga jenis, nama kedua, dan validasi', async () => {
  const list = ctx('surat list');
  await utility.handle(list.ctx);
  assert.match(list.sent.reply[0], /Jenis Surat/);
  assert.ok(list.sent.reply[0].includes('perjanjian — Perjanjian Kerjasama'));

  const perjanjian = ctx('surat perjanjian PT Maju | CV Berkah');
  await utility.handle(perjanjian.ctx);
  assert.match(perjanjian.sent.reply[0], /📄 \*Perjanjian Kerjasama\*/);
  assert.ok(perjanjian.sent.reply[0].includes('PT Maju, selaku Pihak Pertama'));
  assert.match(perjanjian.sent.reply[0], /bukan nasihat hukum/);

  const kuasa = ctx('surat kuasa Budi');
  await utility.handle(kuasa.ctx);
  assert.match(kuasa.sent.reply[0], /📄 \*Surat Kuasa\*/);

  const sewa = ctx('surat sewa Sari | Budi');
  await utility.handle(sewa.ctx);
  assert.match(sewa.sent.reply[0], /📄 \*Sewa Ruang\*/);

  const salah = ctx('surat ngawur Budi');
  await utility.handle(salah.ctx);
  assert.match(salah.sent.reply[0], /Jenis "ngawur" tidak dikenal/);

  const tanpaNama = ctx('surat kuasa');
  await utility.handle(tanpaNama.ctx);
  assert.match(tanpaNama.sent.reply[0], /❌ Nama pihak wajib diisi/);

  const bantuan = ctx('surat bantuan');
  await utility.handle(bantuan.ctx);
  assert.match(bantuan.sent.reply[0], /Format:/);
  assert.match(bantuan.sent.reply[0], /\.surat <jenis> <nama>/);
});
