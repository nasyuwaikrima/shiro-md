// Test trivia & fakta harian lokal: integritas bank data, pemilihan harian
// deterministik per WIB, kuis pilihan ganda, sesi TTL, dan command premium.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { importWithTestData } from '../helper.js';

const { trivia, utility } = await importWithTestData([
  'src/lib/trivia.js',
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

async function withRand(value, fn) {
  const orig = Math.random;
  Math.random = () => value;
  try {
    return await fn();
  } finally {
    Math.random = orig;
  }
}

test('bank trivia: kategori valid, fakta & kuis cukup, opsi unik, jawaban valid', () => {
  const cats = Object.keys(trivia.TRIVIA_CATEGORIES);
  assert.ok(cats.length >= 5);
  assert.deepEqual(trivia.listTriviaCategories().map((c) => c.key), cats);

  const factTexts = new Set();
  const quizQuestions = new Set();
  for (const key of cats) {
    const facts = trivia.FACTS.filter((f) => f.category === key);
    const quiz = trivia.QUIZ.filter((q) => q.category === key);
    assert.ok(facts.length >= 5, `fakta ${key} hanya ${facts.length}`);
    assert.ok(quiz.length >= 4, `kuis ${key} hanya ${quiz.length}`);
    for (const f of facts) {
      assert.ok(f.text.length > 20);
      assert.equal(factTexts.has(f.text), false, `fakta dobel: ${f.text}`);
      factTexts.add(f.text);
    }
    for (const q of quiz) {
      assert.ok(q.question.length > 10);
      assert.equal(q.options.length, 4);
      assert.equal(new Set(q.options).size, 4, `opsi dobel: ${q.question}`);
      assert.ok(q.answer >= 0 && q.answer < 4);
      assert.ok(q.explain.length > 10);
      assert.equal(quizQuestions.has(q.question), false);
      quizQuestions.add(q.question);
    }
  }
});

test('resolveTriviaCategory: lowercase, alias umum, dan input asing', () => {
  assert.equal(trivia.resolveTriviaCategory('Sains'), 'sains');
  assert.equal(trivia.resolveTriviaCategory('IPA'), 'sains');
  assert.equal(trivia.resolveTriviaCategory('indo'), 'indonesia');
  assert.equal(trivia.resolveTriviaCategory('history'), 'sejarah');
  assert.equal(trivia.resolveTriviaCategory('geo'), 'geografi');
  assert.equal(trivia.resolveTriviaCategory('tech'), 'teknologi');
  assert.equal(trivia.resolveTriviaCategory('hewan'), 'alam');
  assert.equal(trivia.resolveTriviaCategory('ngawur'), null);
  assert.equal(trivia.resolveTriviaCategory(''), null);
  assert.equal(trivia.resolveTriviaCategory(null), null);
});

test('factOfDay & randomFact: batas hari WIB, deterministik, kategori, rand', () => {
  // 1 Jan 2027 16:59 UTC = 23:59 WIB · 17:00 UTC = 2 Jan 00:00 WIB.
  const a = trivia.factOfDay(null, Date.UTC(2027, 0, 1, 16, 59));
  const b = trivia.factOfDay(null, Date.UTC(2027, 0, 1, 17, 0));
  assert.equal(a.dateKey, '2027-01-01');
  assert.equal(b.dateKey, '2027-01-02');
  assert.notEqual(a.offset, b.offset);

  const pagi = trivia.factOfDay(null, Date.UTC(2027, 0, 1, 1));
  const malam = trivia.factOfDay(null, Date.UTC(2027, 0, 1, 16));
  assert.equal(pagi.text, malam.text);
  assert.equal(pagi.dateKey, malam.dateKey);

  const besok = trivia.factOfDay(null, Date.UTC(2027, 0, 2, 1));
  assert.notEqual(besok.text, pagi.text);

  const sains = trivia.factOfDay('sains', Date.UTC(2027, 0, 1, 1));
  assert.equal(sains.category, 'sains');
  const sainsCount = trivia.FACTS.filter((f) => f.category === 'sains').length;
  assert.ok(sains.offset >= 0 && sains.offset < sainsCount);

  const first = trivia.randomFact('teknologi', () => 0);
  assert.equal(first.category, 'teknologi');
  assert.equal(first.text, trivia.FACTS.filter((f) => f.category === 'teknologi')[0].text);
  const last = trivia.randomFact('teknologi', () => 0.9999);
  assert.equal(
    last.text,
    trivia.FACTS.filter((f) => f.category === 'teknologi').at(-1).text,
  );
});

test('randomQuiz, quizOfDay, formatQuizOptions, dan checkQuizAnswer', () => {
  const sains = trivia.QUIZ.filter((q) => q.category === 'sains');
  const q0 = trivia.randomQuiz('sains', () => 0);
  assert.equal(q0.question, sains[0].question);
  assert.equal(q0.answer, 0);
  const qLast = trivia.randomQuiz('sains', () => 0.9999);
  assert.equal(qLast.question, sains.at(-1).question);

  const daily1 = trivia.quizOfDay('indonesia', Date.UTC(2027, 0, 1, 2));
  const daily2 = trivia.quizOfDay('indonesia', Date.UTC(2027, 0, 1, 15));
  assert.equal(daily1.question, daily2.question);
  assert.equal(daily1.dateKey, '2027-01-01');
  assert.equal(daily1.category, 'indonesia');

  const quiz = {
    question: 'Ibu kota Indonesia?',
    options: ['Jakarta', 'Bandung', 'Surabaya', 'Medan'],
    answer: 0,
    explain: 'Jakarta adalah ibu kota Indonesia.',
  };
  assert.deepEqual(trivia.formatQuizOptions(quiz), [
    'A. Jakarta',
    'B. Bandung',
    'C. Surabaya',
    'D. Medan',
  ]);

  const benar = trivia.checkQuizAnswer(quiz, 'a');
  assert.equal(benar.correct, true);
  assert.equal(benar.letter, 'A');
  assert.equal(benar.answerText, 'Jakarta');
  assert.equal(trivia.checkQuizAnswer(quiz, '1').correct, true);
  assert.equal(trivia.checkQuizAnswer(quiz, 'JAKARTA').correct, true);
  assert.equal(trivia.checkQuizAnswer(quiz, 'jakarta').correct, true);

  const salah = trivia.checkQuizAnswer(quiz, 'B');
  assert.equal(salah.correct, false);
  assert.equal(salah.index, 1);
  assert.equal(salah.answerLetter, 'A');
  assert.equal(salah.explain, quiz.explain);
  assert.equal(trivia.checkQuizAnswer(quiz, '3').correct, false);
  assert.equal(trivia.checkQuizAnswer(quiz, 'bandung').correct, false);

  assert.equal(trivia.checkQuizAnswer(quiz, 'z'), null);
  assert.equal(trivia.checkQuizAnswer(quiz, '5'), null);
  assert.equal(trivia.checkQuizAnswer(quiz, 'bukan opsi'), null);
  assert.equal(trivia.checkQuizAnswer(quiz, ''), null);
  assert.equal(trivia.checkQuizAnswer(quiz, null), null);
});

test('sesi kuis: mulai, ambil dalam TTL, kedaluwarsa, dan hapus', () => {
  const chat = 'g-sesi@g.us';
  const now = 1_700_000_000_000;
  assert.equal(trivia.getQuizSession(chat, now), null);

  const session = trivia.startQuizSession(chat, {
    category: 'alam',
    rand: () => 0,
    now,
  });
  assert.equal(session.chat, chat);
  assert.equal(session.quiz.category, 'alam');
  assert.equal(session.expiresAt, now + trivia.TRIVIA_SESSION_TTL);
  assert.equal(trivia.getQuizSession(chat, now + 1000).quiz.question, session.quiz.question);
  assert.equal(
    trivia.getQuizSession(chat, now + trivia.TRIVIA_SESSION_TTL - 1)?.chat,
    chat,
  );
  assert.equal(trivia.getQuizSession(chat, now + trivia.TRIVIA_SESSION_TTL), null);
  assert.equal(trivia.getQuizSession(chat, now + 1000), null);

  trivia.startQuizSession(chat, { now });
  assert.equal(trivia.clearQuizSession(chat), true);
  assert.equal(trivia.clearQuizSession(chat), false);
});

function ctxTrivia(text, overrides = {}, chat = 't-default@g.us') {
  const sent = {
    reply: /** @type {string[]} */ ([]),
    premium: /** @type {string[]} */ ([]),
  };
  const trimmed = String(text).trim();
  const head = trimmed.match(/^(\S+)(?:\s+([\s\S]*))?$/);
  const rest = head?.[2] || '';
  const parts = rest ? rest.split(/\s+/).filter(Boolean) : [];
  const ctx = {
    m: { chat, sender: '6281@s.whatsapp.net', key: { id: 'x' } },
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

test('trivia: pengguna free ditolak dengan promo premium', async () => {
  for (const cmd of ['trivia', 'fakta sains', 'kuis', 'kuis jawab A']) {
    const { ctx, sent } = ctxTrivia(cmd, { isPremium: false });
    await utility.handle(ctx);
    assert.equal(sent.premium.length, 1, cmd);
    assert.match(sent.premium[0], /premium/i);
    assert.equal(sent.reply.length, 0, cmd);
  }
});

test('.trivia: fakta harian, kategori, acak, daftar, dan kategori asing', async () => {
  const now = Date.UTC(2027, 0, 1, 3);
  const expected = trivia.factOfDay(null, now);
  await withNow(now, async () => {
    const harian = ctxTrivia('trivia', {}, 't-fact-1@g.us');
    await utility.handle(harian.ctx);
    assert.match(harian.sent.reply[0], /Fakta Hari Ini/);
    assert.ok(harian.sent.reply[0].includes(expected.text));
    assert.match(harian.sent.reply[0], /Fakta harian · 2027-01-01/);
  });

  const kategori = ctxTrivia('trivia sains', {}, 't-fact-2@g.us');
  await utility.handle(kategori.ctx);
  assert.match(kategori.sent.reply[0], /Fakta Hari Ini — Sains/);

  const aliasKategori = ctxTrivia('fakta tech', {}, 't-fact-3@g.us');
  await utility.handle(aliasKategori.ctx);
  assert.match(aliasKategori.sent.reply[0], /Fakta Hari Ini — Teknologi/);

  const acak = ctxTrivia('trivia acak sains', {}, 't-fact-4@g.us');
  await utility.handle(acak.ctx);
  assert.match(acak.sent.reply[0], /Fakta Acak — Sains/);

  const acakSalah = ctxTrivia('trivia acak ngawur', {}, 't-fact-5@g.us');
  await utility.handle(acakSalah.ctx);
  assert.match(acakSalah.sent.reply[0], /tidak dikenal/);

  const list = ctxTrivia('trivia list', {}, 't-fact-6@g.us');
  await utility.handle(list.ctx);
  assert.match(list.sent.reply[0], /Kategori Trivia/);
  assert.match(list.sent.reply[0], /teknologi/);

  const salah = ctxTrivia('trivia ngawur', {}, 't-fact-7@g.us');
  await utility.handle(salah.ctx);
  assert.match(salah.sent.reply[0], /tidak dikenal/);
  assert.match(salah.sent.reply[0], /Format:/);
});

test('.trivia kuis: mulai, masih aktif, jawab benar/salah, invalid, batal', async () => {
  await withRand(0, async () => {
    const chat = 't-kuis-1@g.us';
    const mulai = ctxTrivia('trivia kuis sains', {}, chat);
    await utility.handle(mulai.ctx);
    assert.match(mulai.sent.reply[0], /Kuis Trivia — Sains/);
    assert.match(mulai.sent.reply[0], /Planet terdekat dengan Matahari/);
    assert.match(mulai.sent.reply[0], /A\. Merkurius/);
    assert.match(mulai.sent.reply[0], /10 menit/);

    const lagi = ctxTrivia('trivia kuis sains', {}, chat);
    await utility.handle(lagi.ctx);
    assert.match(lagi.sent.reply[0], /Masih ada kuis/);
    assert.match(lagi.sent.reply[0], /Planet terdekat/);

    const kosong = ctxTrivia('trivia jawab', {}, chat);
    await utility.handle(kosong.ctx);
    assert.match(kosong.sent.reply[0], /Jawab dengan \.trivia jawab/);

    const invalid = ctxTrivia('trivia jawab zz', {}, chat);
    await utility.handle(invalid.ctx);
    assert.match(invalid.sent.reply[0], /Jawaban tidak dikenali/);

    const teksOpsi = ctxTrivia('trivia jawab merkurius', {}, chat);
    await utility.handle(teksOpsi.ctx);
    assert.match(teksOpsi.sent.reply[0], /Benar/);
    assert.match(teksOpsi.sent.reply[0], /Jawaban: A\. Merkurius/);
    assert.match(teksOpsi.sent.reply[0], /Merkurius mengorbit/);

    const habis = ctxTrivia('trivia jawab a', {}, chat);
    await utility.handle(habis.ctx);
    assert.match(habis.sent.reply[0], /Tidak ada kuis aktif/);
  });

  await withRand(0, async () => {
    const chat = 't-kuis-2@g.us';
    const mulai = ctxTrivia('trivia kuis sains', {}, chat);
    await utility.handle(mulai.ctx);
    assert.match(mulai.sent.reply[0], /Kuis Trivia — Sains/);

    const salah = ctxTrivia('trivia jawab b', {}, chat);
    await utility.handle(salah.ctx);
    assert.match(salah.sent.reply[0], /Salah/);
    assert.match(salah.sent.reply[0], /Jawaban: A\. Merkurius/);
    assert.match(salah.sent.reply[0], /Jawabanmu: B\. Venus/);

    const batalKosong = ctxTrivia('trivia batal', {}, chat);
    await utility.handle(batalKosong.ctx);
    assert.match(batalKosong.sent.reply[0], /Tidak ada kuis aktif/);
  });

  await withRand(0, async () => {
    const chat = 't-kuis-3@g.us';
    await utility.handle(ctxTrivia('kuis', {}, chat).ctx);
    const batal = ctxTrivia('trivia batal', {}, chat);
    await utility.handle(batal.ctx);
    assert.match(batal.sent.reply[0], /Kuis dibatalkan/);

    const list = ctxTrivia('kuis list', {}, 't-kuis-4@g.us');
    await utility.handle(list.ctx);
    assert.match(list.sent.reply[0], /Kategori Trivia/);

    const asing = ctxTrivia('kuis ngawur', {}, 't-kuis-5@g.us');
    await utility.handle(asing.ctx);
    assert.match(asing.sent.reply[0], /tidak dikenal/);
  });
});
