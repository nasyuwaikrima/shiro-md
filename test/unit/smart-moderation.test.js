// Test Smart Moderation (M11) — sanitasi konfigurasi, analisis risiko
// (sinyal teks + AI advisory), policy engine eskalasi, dan integrasi
// guardian: flag risk + eskalasi hukuman + isolasi grup.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { importWithTestData } from '../helper.js';

const {
  subscription,
  groups,
  guardian,
  incidents,
  'smart-moderation': smart,
} = await importWithTestData([
  'src/lib/subscription-plan.js',
  'src/lib/subscription.js',
  'src/lib/groups.js',
  'src/lib/guardian.js',
  'src/lib/incidents.js',
  'src/lib/smart-moderation.js',
]);

function aktifkanGrup(id) {
  const sub = subscription.createSubscription({
    subjectType: 'group',
    subjectId: id,
    planId: 'group_monthly',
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

test('sanitizeSmartModeration: default aman, urutan ambang diperbaiki', () => {
  assert.equal(smart.sanitizeSmartModeration(null), null);
  assert.equal(smart.sanitizeSmartModeration('ya'), null);
  assert.deepEqual(smart.sanitizeSmartModeration({}), {
    enabled: false, autoEscalate: true, ai: false, muteAt: 70, kickAt: 90,
  });
  // kick <= mute → kick dipaksa mute+1
  const r = smart.sanitizeSmartModeration({ muteAt: 99, kickAt: 99 });
  assert.equal(r.muteAt, 99);
  assert.equal(r.kickAt, 100);
  const liar = smart.sanitizeSmartModeration({ muteAt: 999, kickAt: -5, ai: 1 });
  assert.equal(liar.ai, false); // true hanya dari boolean true
});

test('analyzeRisk: sinyal teks terdeteksi, clamp 0-100, level', () => {
  assert.equal(smart.analyzeRisk({}).score, 0);
  const otp = smart.analyzeRisk({
    text: 'kirim OTP kamu sekarang ke saya ya',
  });
  assert.ok(otp.signals.includes('minta_otp'));
  assert.equal(otp.level, 'medium');

  const judi = smart.analyzeRisk({
    text: 'slot gacor jackpot maxwin hari ini',
  });
  assert.ok(judi.signals.includes('judi_online'));

  const bersih = smart.analyzeRisk({ text: 'halo semua, apa kabar?' });
  assert.equal(bersih.score, 0);
  assert.equal(bersih.level, 'low');

  const berat = smart.analyzeRisk({
    violationType: 'antilink',
    text: 'slot gacor klik link bonus jackpot',
    warnings: 5,
    ai: { score: 95, category: 'judi' },
  });
  assert.equal(berat.score, 100); // clamp
  assert.equal(berat.level, 'high');
  assert.ok(berat.reasons.length >= 4);
});

test('analyzeRisk: AI advisory menaikkan skor tapi tetap 0-100', () => {
  const tanpa = smart.analyzeRisk({ text: 'klik link di bio' });
  const dengan = smart.analyzeRisk({
    text: 'klik link di bio',
    ai: { score: 80, category: 'phishing' },
  });
  assert.ok(dengan.score > tanpa.score);
  assert.ok(dengan.score <= 100);
});

test('decideAction: ambang warning tetap, eskalasi hanya naik', () => {
  const p = { warn: 1, mute: 3, kick: 5 };
  // tanpa smart → murni ambang
  assert.equal(smart.decideAction({ risk: { score: 100 }, count: 1, punishment: p }).action, 'warn');
  // smart aktif, skor tinggi → eskalasi ke kick
  const smartCfg = { enabled: true, muteAt: 70, kickAt: 90 };
  const e = smart.decideAction({ risk: { score: 95 }, count: 1, punishment: p, smart: smartCfg });
  assert.equal(e.action, 'kick');
  assert.equal(e.base, 'warn');
  assert.equal(e.escalated, true);
  // skor medium → mute, tidak pernah turun
  const m = smart.decideAction({ risk: { score: 75 }, count: 1, punishment: p, smart: smartCfg });
  assert.equal(m.action, 'mute');
  // eskalasi mati → base
  const off = smart.decideAction({
    risk: { score: 95 }, count: 1, punishment: p, smart: { ...smartCfg, autoEscalate: false },
  });
  assert.equal(off.action, 'warn');
  // kick ambang tidak bisa diturunkan
  assert.equal(
    smart.decideAction({ risk: { score: 0 }, count: 5, punishment: p, smart: smartCfg }).action,
    'kick',
  );
});

test('aiRiskSignal: mati → null; aktif → verdict + cache; gagal → null', async () => {
  const cfgOn = { enabled: true, ai: true, muteAt: 70, kickAt: 90 };
  // AI mati / heuristik kosong → tidak memanggil API
  let calls = 0;
  const ask = async () => { calls += 1; return { score: 90, category: 'judi' }; };
  assert.equal(await smart.aiRiskSignal({ chat: 'a@g.us', text: 'x', config: { enabled: true, ai: false }, ask }), null);
  assert.equal(await smart.aiRiskSignal({ chat: 'a@g.us', text: 'singkat', config: cfgOn, ask }), null);
  assert.equal(await smart.aiRiskSignal({ chat: 'a@g.us', text: 'halo semua apa kabar', config: cfgOn, ask }), null);
  assert.equal(calls, 0);

  // teks mencurigakan → panggil sekali, hasil di-cache
  const chat = 'ai-on@s.whatsapp.net@g.us';
  const teks = 'slot gacor jackpot transfer bonus';
  const v1 = await smart.aiRiskSignal({ chat, text: teks, config: cfgOn, ask });
  const v2 = await smart.aiRiskSignal({ chat, text: teks, config: cfgOn, ask });
  assert.equal(calls, 1);
  assert.deepEqual(v1, { score: 90, category: 'judi' });
  assert.deepEqual(v2, v1);

  // API gagal → null (fail-closed, aturan deterministik tetap jalan)
  const gagal = await smart.aiRiskSignal({
    chat: 'ai-gagal@g.us',
    text: 'klik link bonus jackpot slot',
    config: cfgOn,
    ask: async () => { throw new Error('timeout'); },
  });
  assert.equal(gagal, null);
});

test('guardian + smart moderation: flag insiden tanpa hukuman untuk teks berisiko', () => {
  const chat = 'smart-flag@g.us';
  aktifkanGrup(chat);
  groups.setSmartModeration(chat, { enabled: true, muteAt: 35, kickAt: 80 });

  const now = Date.now();
  const hasil = guardian.evaluate(
    base(chat, { text: 'kirim OTP kamu sekarang ya', now }),
  );
  assert.equal(hasil?.action, 'flag');
  assert.equal(hasil?.type, 'risk_flag');
  assert.ok(hasil.risk.score >= 35);
  const inc = incidents.incidentsByChat(chat, { limit: 5 }).find((i) => i.type === 'risk_flag');
  assert.ok(inc);
  assert.match(inc.detail, /skor \d+ \(medium\)/);

  // pesan normal → null; cooldown: flag kedua tidak menumpuk insiden
  assert.equal(guardian.evaluate(base(chat, { text: 'baik', now: now + 1000 })), null);
  const kedua = guardian.evaluate(base(chat, { text: 'kirim OTP kamu sekarang ya', now: now + 2000 }));
  assert.equal(kedua, null); // dalam cooldown 5 menit
  const jumlahFlag = incidents.incidentsByChat(chat, { limit: 10 }).filter((i) => i.type === 'risk_flag').length;
  assert.equal(jumlahFlag, 1);
});

test('guardian + smart moderation: eskalasi mute/kick + insiden tercatat + isolasi', () => {
  const chat = 'smart-esc@g.us';
  const lain = 'smart-esc-lain@g.us';
  aktifkanGrup(chat);
  aktifkanGrup(lain);
  groups.setSmartModeration(chat, { enabled: true, muteAt: 40, kickAt: 80 });
  groups.setAntilink(chat, true);
  groups.setAntispam(lain, true);

  // pesan link + sinyal judi → eskalasi ke kick walau warning pertama
  const now = Date.now();
  const hasil = guardian.evaluate(
    base(chat, {
      text: 'slot gacor transfer bonus klik https://chat.whatsapp.com/abc123',
      now,
    }),
  );
  assert.equal(hasil.action, 'kick');
  assert.equal(hasil.base, 'warn');
  assert.equal(hasil.escalated, true);
  const inc = incidents.incidentsByChat(chat, { limit: 5 }).find((i) => i.type === 'antilink');
  assert.ok(inc);
  assert.match(inc.detail, /risiko \d+\/high, eskalasi/);

  // grup lain tanpa smart moderation → tetap murni ambang
  assert.equal(guardian.evaluate(base(lain, { text: 'spam', now })), null);
  assert.equal(guardian.warningCount(chat, 'pelanggar@s.whatsapp.net', now + 1), 1);
});

test('AI advisory masuk keputusan guardian: skor AI tinggi naikkan level', () => {
  const chat = 'smart-ai@g.us';
  aktifkanGrup(chat);
  groups.setSmartModeration(chat, { enabled: true, autoEscalate: true, ai: true, muteAt: 70, kickAt: 90 });
  groups.setAntispam(chat, true);
  const now = Date.now();

  const spammer = 'spammer-ai@s.whatsapp.net';
  // antispam butuh 3 pesan identik dalam jendela — dua pertama lolos
  const h1 = guardian.evaluate(base(chat, { sender: spammer, target: spammer, text: 'promo jebol', now }));
  assert.equal(h1, null);
  const h2 = guardian.evaluate(base(chat, { sender: spammer, target: spammer, text: 'promo jebol', now: now + 1000 }));
  assert.equal(h2, null);

  // ketiga + AI verdict 60 → antispam(25) + riwayat(10) + AI(42) = 77 → mute
  const h3 = guardian.evaluate(base(chat, {
    sender: spammer, target: spammer, text: 'promo jebol', now: now + 2000,
    aiRisk: { score: 60, category: 'phishing' },
  }));
  assert.equal(h3?.action, 'mute');
  assert.equal(h3?.escalated, true);
  assert.ok(h3.risk.signals.includes('ai'));
});

test('grup non-premium: smart moderation tidak pernah jalan', () => {
  const chat = 'smart-free@g.us';
  groups.setSmartModeration(chat, { enabled: true, muteAt: 10, kickAt: 20 });
  const hasil = guardian.evaluate(
    base(chat, { text: 'slot gacor jackpot transfer bonus' }),
  );
  assert.equal(hasil, null);
});
