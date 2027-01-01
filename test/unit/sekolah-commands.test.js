// Test command sekolah & kuliah (user + grup).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { importWithTestData } from '../helper.js';

const { groups, utility, group } = await importWithTestData([
  'src/lib/groups.js',
  'src/lib/sekolah.js',
  'src/commands/utility.js',
  'src/commands/group.js',
]);
const handle = utility.handle;
const handleGrup = group.handle;

let CHAT = 'g-sekolah@g.us';
let n = 0;

function grupBaru() {
  CHAT = `g-sekolah${++n}@g.us`;
  groups.setGroupPremium(CHAT, null);
  return CHAT;
}

function ctx(text, overrides = {}) {
  const sent = {
    reply: /** @type {string[]} */ ([]),
    premium: /** @type {string[]} */ ([]),
    adminAlert: /** @type {string[]} */ ([]),
  };
  const trimmed = String(text).trim();
  const head = trimmed.match(/^(\S+)(?:\s+([\s\S]*))?$/);
  const rest = head?.[2] || '';
  const parts = rest ? rest.split(/\s+/).filter(Boolean) : [];
  const c = {
    m: { chat: overrides.groupChat || '6281@s.whatsapp.net', sender: '6281@s.whatsapp.net', key: { id: 'x' } },
    sock: { sendMessage: async () => ({}) },
    text: rest,
    args: parts,
    command: (head?.[1] || '').toLowerCase(),
    isPremium: true,
    isOwner: false,
    isGroup: Boolean(overrides.groupChat),
    mess: { group: 'Khusus grup', admin: 'Khusus admin' },
    can: () => false,
    reply: async (t) => sent.reply.push(t),
    alert: {
      card: async () => ({}),
      premiumAlert: async (t) => sent.premium.push(t),
      send: async (t) => sent.adminAlert.push(t),
    },
    ...overrides,
  };
  return { ctx: c, sent };
}

test('sekolah user: pengguna free ditolak (yang premium)', async () => {
  for (const cmd of ['kartuujian', 'ipk', 'kuliah', 'sastra']) {
    const { ctx: c, sent } = ctx(`${cmd} x`, { isPremium: false });
    await handle(c);
    assert.equal(sent.premium.length, 1, cmd);
  }
});

test('.undanganwali & .rapor & .proposal & .surataktif', async () => {
  const undangan = ctx('undanganwali SDN 1 Merdeka | Peringatan Kemerdekaan | 17 Agustus 2027 | Lapangan sekolah | Budi');
  await handle(undangan.ctx);
  assert.match(undangan.sent.reply[0], /SDN 1 Merdeka|Kepada/);

  const rapor = ctx('rapor Budi | 5A | MTK=90;IPA=85;BIndo=80 | Bu Sari');
  await handle(rapor.ctx);
  assert.match(rapor.sent.reply[0], /85|A|B/);

  const proposal = ctx('proposal Pentas Seni | Seni Budaya | 2500000 | 12 Maret 2027');
  await handle(proposal.ctx);
  assert.match(proposal.sent.reply[0], /Latar Belakang|2\.500\.000/);

  const surat = ctx('surataktif kampus | Rina Wijaya | 210101 | Teknik Informatika | lamaran magang');
  await handle(surat.ctx);
  assert.match(surat.sent.reply[0], /Rina|210101/);
});

test('.ipk: kalkulator & simulasi', async () => {
  const ipk = ctx('ipk 3=A 4=AB 2=B');
  await handle(ipk.ctx);
  assert.match(ipk.sent.reply[0], /IPK/);

  const sim = ctx('ipk sim 3.2 60 144 3.5');
  await handle(sim.ctx);
  assert.match(sim.sent.reply[0], /butuh|IPK/i);
});

test('.kuliah: add, list, bentrok, hapus', async () => {
  const add = ctx('kuliah add senin 08:00 09:40 JaringanKomputer');
  await handle(add.ctx);
  assert.match(add.sent.reply[0], /JaringanKomputer/);

  const bentrok = ctx('kuliah add senin 09:00 10:00 BasisData');
  await handle(bentrok.ctx);
  assert.match(bentrok.sent.reply[0], /❌/);

  const list = ctx('kuliah list');
  await handle(list.ctx);
  assert.match(list.sent.reply[0], /JaringanKomputer/);

  const hapus = ctx('kuliah hapus kl-1');
  await handle(hapus.ctx);
  assert.ok(hapus.sent.reply[0]);
});

test('.ujiankul: add, list, hapus', async () => {
  const add = ctx('ujiankul add BasisData 2027-03-12 08:00 UTS');
  await handle(add.ctx);
  assert.match(add.sent.reply[0], /UTS BasisData/);

  const list = ctx('ujiankul list');
  await handle(list.ctx);
  assert.match(list.sent.reply[0], /BasisData/);

  const bentrok = ctx('ujiankul add BasisData 2027-03-12 08:00 UAS');
  await handle(bentrok.ctx);
  assert.match(bentrok.sent.reply[0], /❌/);
});

test('.sastra: mulai, jawab, batal', async () => {
  const mulai = ctx('sastra');
  await handle(mulai.ctx);
  assert.match(mulai.sent.reply[0], /A\./);

  const jawab = ctx('sastra A');
  await handle(jawab.ctx);
  assert.match(jawab.sent.reply[0], /Benar|Salah/);

  const batal = ctx('sastra batal');
  await handle(batal.ctx);
  assert.match(batal.sent.reply[0], /dibatalkan|Tidak ada/);
});

test('grup: .presensi & .nilai', async () => {
  grupBaru();
  const base = { groupChat: CHAT };
  const catat = ctx(`presensi catat 2027-01-04 Budi, Ani=sakit, Rina, Doni=alfa`, base);
  await handleGrup(catat.ctx);
  assert.match(catat.sent.reply[0], /2 hadir, 1 sakit/);

  const rekap = ctx('presensi rekap', base);
  await handleGrup(rekap.ctx);
  assert.match(rekap.sent.reply[0], /Budi|persen/i);

  const nilai = ctx('nilai catat Budi MTK 90', base);
  await handleGrup(nilai.ctx);
  assert.match(nilai.sent.reply[0], /90/);

  const ranking = ctx('nilai ranking', base);
  await handleGrup(ranking.ctx);
  assert.match(ranking.sent.reply[0], /Budi|🏆|peringkat/i);
});

test('grup: .jadwalguru & .pelanggaran & .proker & .perpus & .pinjambuku', async () => {
  grupBaru();
  const base = { groupChat: CHAT };
  const jadwal = ctx('jadwalguru add PakBudi senin 08:00 09:30 5A', base);
  await handleGrup(jadwal.ctx);
  assert.match(jadwal.sent.reply[0], /PakBudi/);

  const bentrok = ctx('jadwalguru add Bu Sari senin 09:00 10:30 5A', base);
  await handleGrup(bentrok.ctx);
  assert.ok(bentrok.sent.reply[0]);

  const bentrokCek = ctx('jadwalguru bentrok', base);
  await handleGrup(bentrokCek.ctx);
  assert.match(bentrokCek.sent.reply[0], /bentrok|Bentrok/i);

  const plg = ctx('pelanggaran catat Doni terlambat masuk sekolah', base);
  await handleGrup(plg.ctx);
  assert.match(plg.sent.reply[0], /poin/i);

  const status = ctx('pelanggaran status Doni', base);
  await handleGrup(status.ctx);
  assert.match(status.sent.reply[0], /25|Peringatan|Aman/);

  const proker = ctx('proker add Pentas_Seni Seni_Budaya Rina', base);
  await handleGrup(proker.ctx);
  assert.match(proker.sent.reply[0], /Pentas_Seni/);

  const buku = ctx('perpus add Laskar Andrea 2', base);
  await handleGrup(buku.ctx);
  assert.match(buku.sent.reply[0], /Laskar/);

  const pinjam = ctx('pinjambuku pinjam Laskar Rina 7', base);
  await handleGrup(pinjam.ctx);
  assert.ok(pinjam.sent.reply[0]);
});
