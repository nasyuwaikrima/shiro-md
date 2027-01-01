// Test zona waktu lokal: resolusi alias/IANA/offset, jam & selisih WIB,
// daftar waktu Indonesia/dunia, dan command .zona (gate premium).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { importWithTestData } from '../helper.js';

const { timezone: tz, utility } = await importWithTestData([
  'src/lib/timezone.js',
  'src/commands/utility.js',
]);

test('resolveZone: alias kota, IANA, offset tetap, dan input liar', () => {
  assert.equal(tz.resolveZone('Jakarta'), 'Asia/Jakarta');
  assert.equal(tz.resolveZone('  new   york '), 'America/New_York');
  assert.equal(tz.resolveZone('Tokyo'), 'Asia/Tokyo');
  assert.equal(tz.resolveZone('jogja'), 'Asia/Jakarta');
  assert.equal(tz.resolveZone('Asia/Jayapura'), 'Asia/Jayapura');
  assert.equal(tz.resolveZone('+8'), 'Etc/GMT-8');
  assert.equal(tz.resolveZone('UTC+7'), 'Etc/GMT-7');
  assert.equal(tz.resolveZone('UTC-5'), 'Etc/GMT+5');
  assert.equal(tz.resolveZone('+0'), 'UTC');
  assert.equal(tz.resolveZone('+15'), null);
  assert.equal(tz.resolveZone('Asia/Ngawur'), null);
  assert.equal(tz.resolveZone(''), null);
  assert.equal(tz.resolveZone(null), null);

  assert.equal(tz.zoneLabel('Etc/GMT-8'), 'UTC+8');
  assert.equal(tz.zoneLabel('Etc/GMT+5'), 'UTC-5');
  assert.equal(tz.zoneLabel('Asia/Tokyo'), 'Asia/Tokyo');
});

test('formatClock & offsetMinutesAt: tanggal tetap, DST London, selisih WIB', () => {
  const now = Date.UTC(2027, 0, 1, 0, 0, 0);
  const wib = tz.formatClock('Asia/Jakarta', now);
  assert.equal(wib.time, '07.00');
  assert.equal(wib.timeWithSeconds, '07.00.00');
  assert.equal(wib.date, 'Jumat, 1 Januari 2027');

  assert.equal(tz.formatClock('Asia/Tokyo', now).time, '09.00');
  assert.equal(tz.formatClock('America/New_York', now).time, '19.00');
  assert.equal(tz.formatClock('America/New_York', now).date, 'Kamis, 31 Desember 2026');
  assert.equal(tz.formatClock('Australia/Sydney', now).time, '11.00');

  assert.equal(tz.offsetMinutesAt('Asia/Jakarta', new Date(now)), 420);
  assert.equal(tz.offsetMinutesAt('Europe/London', new Date(now)), 0);
  // London musim panas = BST (+60).
  assert.equal(tz.offsetMinutesAt('Europe/London', new Date(Date.UTC(2027, 6, 1))), 60);
  assert.equal(tz.offsetMinutesAt('America/New_York', new Date(now)), -300);

  assert.equal(tz.formatWibDiff(420), 'sama dengan WIB');
  assert.equal(tz.formatWibDiff(540), '+2 jam');
  assert.equal(tz.formatWibDiff(330), '-1 jam 30 menit');
  assert.equal(tz.formatWibDiff(840), '+7 jam');
  assert.equal(tz.formatWibDiff(945), '+8 jam 45 menit');
});

test('getZoneInfo, indonesiaTime, worldTime, suggestZones', () => {
  const now = Date.UTC(2027, 0, 1, 0, 0, 0);
  const tokyo = tz.getZoneInfo('Tokyo', now);
  assert.equal(tokyo.ok, true);
  assert.equal(tokyo.zone, 'Asia/Tokyo');
  assert.equal(tokyo.clock.time, '09.00');
  assert.equal(tokyo.diffFromWib, '+2 jam');

  const invalid = tz.getZoneInfo('ngawur', now);
  assert.equal(invalid.ok, false);

  const id = tz.indonesiaTime(now);
  assert.deepEqual(id.map((z) => z.code), ['WIB', 'WITA', 'WIT', 'UTC']);
  assert.equal(id[0].clock.time, '07.00');
  assert.equal(id[1].clock.time, '08.00');
  assert.equal(id[2].clock.time, '09.00');
  assert.equal(id[3].clock.time, '00.00');

  const world = tz.worldTime(now);
  assert.equal(world.length, tz.WORLD_ZONES.length);
  const london = world.find((z) => z.city === 'London');
  assert.equal(london.clock.time, '00.00');
  assert.equal(london.diffFromWib, '-7 jam');

  assert.deepEqual(tz.suggestZones('tok'), ['tokyo']);
  assert.ok(tz.suggestZones('york').includes('new york'));
  assert.deepEqual(tz.suggestZones(''), []);
});

function ctxZona(text, overrides = {}) {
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
    command: 'zona',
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

test('.zona: pengguna free ditolak dengan promo premium', async () => {
  const { ctx, sent } = ctxZona('zona tokyo', { isPremium: false });
  await utility.handle(ctx);
  assert.equal(sent.premium.length, 1);
  assert.match(sent.premium[0], /premium/i);
  assert.equal(sent.reply.length, 0);
});

test('.zona: waktu Indonesia default dan daftar dunia', async () => {
  const id = ctxZona('zona');
  await utility.handle(id.ctx);
  assert.match(id.sent.reply[0], /Waktu Indonesia/);
  assert.match(id.sent.reply[0], /WIB/);
  assert.match(id.sent.reply[0], /WITA/);
  assert.match(id.sent.reply[0], /WIT/);
  assert.match(id.sent.reply[0], /UTC/);

  const dunia = ctxZona('zona dunia');
  await utility.handle(dunia.ctx);
  assert.match(dunia.sent.reply[0], /Waktu Dunia/);
  assert.match(dunia.sent.reply[0], /Tokyo/);
  assert.match(dunia.sent.reply[0], /London/);
  assert.match(dunia.sent.reply[0], /New York/);
  assert.match(dunia.sent.reply[0], /sama dengan WIB/);
});

test('.zona: satu kota, multi kata, multi kota, offset, dan tidak dikenal', async () => {
  const tokyo = ctxZona('zona tokyo');
  await utility.handle(tokyo.ctx);
  assert.match(tokyo.sent.reply[0], /\*Asia\/Tokyo\*/);
  assert.match(tokyo.sent.reply[0], /Tanggal :/);
  assert.match(tokyo.sent.reply[0], /\+2 jam dari WIB/);

  const ny = ctxZona('zona new york');
  await utility.handle(ny.ctx);
  assert.match(ny.sent.reply[0], /\*America\/New_York\*/);

  const offset = ctxZona('zona +8');
  await utility.handle(offset.ctx);
  assert.match(offset.sent.reply[0], /\*UTC\+8\*/);
  assert.match(offset.sent.reply[0], /\+1 jam dari WIB/);

  const multi = ctxZona('zona tokyo london');
  await utility.handle(multi.ctx);
  assert.match(multi.sent.reply[0], /Waktu Dunia/);
  assert.match(multi.sent.reply[0], /Asia\/Tokyo/);
  assert.match(multi.sent.reply[0], /Europe\/London/);

  const salah = ctxZona('zona tok');
  await utility.handle(salah.ctx);
  assert.match(salah.sent.reply[0], /tidak dikenali/);
  assert.match(salah.sent.reply[0], /tokyo/);
});
