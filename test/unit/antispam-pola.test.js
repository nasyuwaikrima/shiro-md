// Test Anti-Spam Pola (M18) — ring spam terkoordinasi (teks identik dari
// >= 3 member) dan pola ekstrem satu pesan (run huruf / emoji), gate
// policy `antispam`, isolasi chat, dan jendela 60 dtk.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { importWithTestData } from '../helper.js';

const { guardian, groups, subscription, incidents, analytics } = await importWithTestData([
  'src/lib/subscription-plan.js',
  'src/lib/subscription.js',
  'src/lib/groups.js',
  'src/lib/guardian.js',
  'src/lib/incidents.js',
  'src/lib/analytics.js',
]);

const DAY = 86_400_000;

function aktifkan(id) {
  const sub = subscription.createSubscription({
    subjectType: 'group', subjectId: id, planId: 'group_monthly',
  });
  subscription.activateSubscription(sub.id);
}

const base = (chat, extra = {}) => ({
  chat,
  sender: 'pelanggar@s.whatsapp.net',
  target: 'pelanggar@s.whatsapp.net',
  isBotAdmin: true,
  text: 'halo',
  now: Date.now(),
  ...extra,
});

const PROMO = 'promo luar biasa dari toko kami semua';

test('ring: teks identik dari 3 member berbeda → antispam_ring (member ke-3+)', () => {
  const chat = 'pola-ring@g.us';
  aktifkan(chat);
  groups.setAntispam(chat, true);
  const now = Date.now();

  const s1 = guardian.evaluate(base(chat, { sender: 's1@s.whatsapp.net', target: 's1@s.whatsapp.net', text: PROMO, now }));
  assert.equal(s1, null);
  const s2 = guardian.evaluate(base(chat, { sender: 's2@s.whatsapp.net', target: 's2@s.whatsapp.net', text: PROMO, now: now + 1000 }));
  assert.equal(s2, null);
  const s3 = guardian.evaluate(base(chat, { sender: 's3@s.whatsapp.net', target: 's3@s.whatsapp.net', text: PROMO, now: now + 2000 }));
  assert.equal(s3?.type, 'antispam_ring');
  assert.equal(guardian.warningCount(chat, 's3@s.whatsapp.net', now + 3000), 1);

  // member ke-4 juga kena (ring masih aktif)
  const s4 = guardian.evaluate(base(chat, { sender: 's4@s.whatsapp.net', target: 's4@s.whatsapp.net', text: PROMO, now: now + 3000 }));
  assert.equal(s4?.type, 'antispam_ring');

  // insiden + security report ikut menghitung tipe baru
  assert.ok(incidents.countByIncident('antispam_ring', { chat }) >= 2);
  const r = analytics.securityReport(chat, now + 5000, 7);
  assert.ok(r.deleted >= 2);
});

test('ring: normalisasi (case/spasi) — variasi whitespace tetap satu ring', () => {
  const chat = 'pola-norm@g.us';
  aktifkan(chat);
  groups.setAntispam(chat, true);
  const now = Date.now();
  const a = 'PROMO   MERDEKA 1234567890 X';
  guardian.evaluate(base(chat, { sender: 'n1@s.whatsapp.net', target: 'n1@s.whatsapp.net', text: a, now }));
  guardian.evaluate(base(chat, { sender: 'n2@s.whatsapp.net', target: 'n2@s.whatsapp.net', text: a.toLowerCase(), now: now + 500 }));
  const c = guardian.evaluate(base(chat, {
    sender: 'n3@s.whatsapp.net', target: 'n3@s.whatsapp.net',
    text: `  ${a.replace(/ +/g, ' ')}  `, now: now + 1000,
  }));
  assert.equal(c?.type, 'antispam_ring');
});

test('ring: teks pendek / policy off / chat lain / kedaluwarsa → tidak kena', () => {
  // teks pendek (< 15 char ternormalisasi) dari 3 member → bebas
  const cShort = 'pola-pendek@g.us';
  aktifkan(cShort);
  groups.setAntispam(cShort, true);
  const now = Date.now();
  for (let i = 1; i <= 3; i++) {
    const h = guardian.evaluate(base(cShort, { sender: `x${i}@s.whatsapp.net`, target: `x${i}@s.whatsapp.net`, text: 'ok siap', now: now + i * 100 }));
    assert.equal(h, null, `member ${i} harus bebas (teks pendek)`);
  }

  // policy antispam OFF → ring tidak jalan walau 3 member
  const cOff = 'pola-off@g.us';
  aktifkan(cOff);
  for (let i = 1; i <= 3; i++) {
    const h = guardian.evaluate(base(cOff, { sender: `y${i}@s.whatsapp.net`, target: `y${i}@s.whatsapp.net`, text: PROMO, now: now + i * 100 }));
    assert.equal(h, null);
  }

  // isolasi chat: 2 member di chat A + 1 di chat B → B bebas
  const cA = 'pola-iso-a@g.us';
  const cB = 'pola-iso-b@g.us';
  aktifkan(cA); aktifkan(cB);
  groups.setAntispam(cA, true); groups.setAntispam(cB, true);
  guardian.evaluate(base(cA, { sender: 'z1@s.whatsapp.net', target: 'z1@s.whatsapp.net', text: PROMO, now }));
  guardian.evaluate(base(cA, { sender: 'z2@s.whatsapp.net', target: 'z2@s.whatsapp.net', text: PROMO, now: now + 100 }));
  const bOnly = guardian.evaluate(base(cB, { sender: 'z1@s.whatsapp.net', target: 'z1@s.whatsapp.net', text: PROMO, now: now + 200 }));
  assert.equal(bOnly, null);

  // jendela 60 dtk: member ke-3 datang terlambat → ring lama sudah prune
  const cLate = 'pola-late@g.us';
  aktifkan(cLate);
  groups.setAntispam(cLate, true);
  const t0 = now + 10_000;
  guardian.evaluate(base(cLate, { sender: 'l1@s.whatsapp.net', target: 'l1@s.whatsapp.net', text: PROMO, now: t0 }));
  guardian.evaluate(base(cLate, { sender: 'l2@s.whatsapp.net', target: 'l2@s.whatsapp.net', text: PROMO, now: t0 + 59_000 }));
  const late = guardian.evaluate(base(cLate, { sender: 'l3@s.whatsapp.net', target: 'l3@s.whatsapp.net', text: PROMO, now: t0 + 120_000 }));
  assert.equal(late, null);
});

test('ring: satu pengirim mengulang ≠ ring (itu ranah antispam lama)', () => {
  const chat = 'pola-sendirian@g.us';
  aktifkan(chat);
  groups.setAntispam(chat, true);
  const now = Date.now();
  // 1 pengirim, teks sama 2x → belum ring (butuh 3 pengirim berbeda)
  const h1 = guardian.evaluate(base(chat, { sender: 'solo@s.whatsapp.net', target: 'solo@s.whatsapp.net', text: PROMO, now }));
  const h2 = guardian.evaluate(base(chat, { sender: 'solo@s.whatsapp.net', target: 'solo@s.whatsapp.net', text: PROMO, now: now + 1000 }));
  assert.equal(h1, null);
  assert.equal(h2, null);
});

test('pola ekstrem: run huruf >= 50 / >= 30 emoji → antispam_pola', () => {
  const chat = 'pola-eks@g.us';
  aktifkan(chat);
  groups.setAntispam(chat, true);
  const now = Date.now();

  const huruf = guardian.evaluate(base(chat, { sender: 'p1@s.whatsapp.net', target: 'p1@s.whatsapp.net', text: 'a'.repeat(60), now }));
  assert.equal(huruf?.type, 'antispam_pola');

  const emoji = guardian.evaluate(base(chat, { sender: 'p2@s.whatsapp.net', target: 'p2@s.whatsapp.net', text: '🔥'.repeat(35), now: now + 100 }));
  assert.equal(emoji?.type, 'antispam_pola');

  // insiden tercatat
  assert.ok(incidents.countByIncident('antispam_pola', { chat }) >= 2);
});

test('pola ekstrem: pemisah/whitespace/tanda baca & teks wajar → lolos', () => {
  const chat = 'pola-bersih@g.us';
  aktifkan(chat);
  groups.setAntispam(chat, true);
  const now = Date.now();

  // 100 tanda hubung (format pemisah wajar) bukan spam
  const dashes = guardian.evaluate(base(chat, { sender: 'b1@s.whatsapp.net', target: 'b1@s.whatsapp.net', text: '-'.repeat(100), now }));
  assert.equal(dashes, null);
  // run huruf di bawah 50
  const pendek = guardian.evaluate(base(chat, { sender: 'b2@s.whatsapp.net', target: 'b2@s.whatsapp.net', text: 'aaaaaaaaaa', now: now + 100 }));
  assert.equal(pendek, null);
  // emoji di bawah 30
  const emojiSedikit = guardian.evaluate(base(chat, { sender: 'b3@s.whatsapp.net', target: 'b3@s.whatsapp.net', text: '🎉'.repeat(10), now: now + 200 }));
  assert.equal(emojiSedikit, null);
  // teks normal
  const wajar = guardian.evaluate(base(chat, { sender: 'b4@s.whatsapp.net', target: 'b4@s.whatsapp.net', text: 'halo semua, apa kabar hari ini?', now: now + 300 }));
  assert.equal(wajar, null);
});

test('pola: eskalasi hukuman ikut policy engine (warning kumulatif)', () => {
  const chat = 'pola-eskalasi@g.us';
  aktifkan(chat);
  groups.setAntispam(chat, true);
  groups.setPunishment(chat, { warn: 1, mute: 2, kick: 9 });
  const now = Date.now();
  const teks = `ring eskalasi ${chat}`;

  // 3 pengirim → member ke-3 kena warning pertama → warn
  guardian.evaluate(base(chat, { sender: 'e1@s.whatsapp.net', target: 'e1@s.whatsapp.net', text: teks, now }));
  guardian.evaluate(base(chat, { sender: 'e2@s.whatsapp.net', target: 'e2@s.whatsapp.net', text: teks, now: now + 100 }));
  const w = guardian.evaluate(base(chat, { sender: 'e3@s.whatsapp.net', target: 'e3@s.whatsapp.net', text: teks, now: now + 200 }));
  assert.equal(w?.type, 'antispam_ring');
  assert.equal(w?.action, 'warn');

  // e2 posting lagi di luar jendela repeat 30 dtk → ring violation, warn
  // (jarak > 30 dtk sengaja: antispam repeat per-pengirim tidak boleh
  //  mengambil alih duluan — itu ranah deteksi lamanya)
  const m1 = guardian.evaluate(base(chat, { sender: 'e2@s.whatsapp.net', target: 'e2@s.whatsapp.net', text: teks, now: now + 35_000 }));
  assert.equal(m1?.type, 'antispam_ring');
  assert.equal(m1?.action, 'warn');

  // posting ring ketiga e2 → warning ke-2 ≥ mute:2 → mute
  const m2 = guardian.evaluate(base(chat, { sender: 'e2@s.whatsapp.net', target: 'e2@s.whatsapp.net', text: teks, now: now + 36_000 }));
  assert.equal(m2?.type, 'antispam_ring');
  assert.equal(m2?.action, 'mute');
});
