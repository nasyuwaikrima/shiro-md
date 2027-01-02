// Test command bencana & cuaca (mock fetch global, tanpa jaringan).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { importWithTestData } from '../helper.js';

const { utility } = await importWithTestData(['src/commands/utility.js']);
const handle = utility.handle;

function ctx(text, overrides = {}) {
  const sent = {
    reply: /** @type {string[]} */ ([]),
    premium: /** @type {string[]} */ ([]),
  };
  const trimmed = String(text).trim();
  const head = trimmed.match(/^(\S+)(?:\s+([\s\S]*))?$/);
  const rest = head?.[2] || '';
  const parts = rest ? rest.split(/\s+/).filter(Boolean) : [];
  const c = {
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
  return { ctx: c, sent };
}

const XML_GEMPA = `<Infogempa><gempa><Tanggal>02 Januari 2026</Tanggal><Jam>10:23:45 WIB</Jam><Coordinates>-6.1,106.5</Coordinates><Lintang>6.1 LS</Lintang><Bujur>106.5 BT</Bujur><Magnitude>5.1</Magnitude><Kedalaman>10 km</Kedalaman><Wilayah>Pusat gempa di darat 12 km barat daya Sukabumi</Wilayah><Potensi>Tidak berpotensi TSUNAMI</Potensi><Dirasakan>II-III Sukabumi</Dirasakan></gempa></Infogempa>`;

function pasangMock() {
  const fetchAsli = globalThis.fetch;
  const resJson = (obj) => ({
    status: 200, ok: true,
    text: async () => JSON.stringify(obj),
    json: async () => obj,
  });
  globalThis.fetch = /** @type {any} */ (async (url) => {
    const u = String(url);
    if (u.includes('autogempa')) return { status: 200, ok: true, text: async () => XML_GEMPA };
    if (u.includes('4.5_day')) {
      return resJson({ features: [{ properties: { place: 'Sumatra', time: Date.now(), mag: 4.8 }, geometry: { coordinates: [100, -2, 15] } }] });
    }
    if (u.includes('petabencana')) {
      return resJson({ result: { floods: [{ area_name: 'Cengkareng', parent_name: 'Jakarta Barat', state: 1 }, { area_name: 'Jatinegara', parent_name: 'Jakarta Timur', state: 0 }] } });
    }
    if (u.includes('geocoding-api')) return resJson({ results: [{ name: 'Sukabumi', latitude: -6.92, longitude: 106.93, admin1: 'Jawa Barat', country: 'Indonesia' }] });
    if (u.includes('air-quality')) return resJson({ hourly: { time: ['2026-01-02T00:00'], pm2_5: [40], pm10: [60], uv_index: [8] } });
    return resJson({ daily: { time: Array.from({ length: 7 }, (_, i) => `2026-01-0${i + 2}`), weathercode: Array(7).fill(0), temperature_2m_max: Array(7).fill(32), temperature_2m_min: Array(7).fill(24), precipitation_sum: Array(7).fill(0) } });
  });
  return fetchAsli;
}

test('bencana: .gempa & .gempaglobal & .peringatan', async () => {
  const fetchAsli = pasangMock();
  try {
    const gempa = ctx('gempa');
    await handle(gempa.ctx);
    assert.match(gempa.sent.reply[0], /BMKG|5\.1|Sukabumi/i);

    const global_ = ctx('gempaglobal');
    await handle(global_.ctx);
    assert.match(global_.sent.reply[0], /Sumatra|gempa/i);

    const peringatan = ctx('peringatan');
    await handle(peringatan.ctx);
    assert.ok(peringatan.sent.reply[0].length > 10);
  } finally {
    globalThis.fetch = fetchAsli;
  }
});

test('bencana: .vulkanik & .banjir & .hotspot & .pemadaman', async () => {
  const fetchAsli = pasangMock();
  try {
    const vulkanik = ctx('vulkanik merapi');
    await handle(vulkanik.ctx);
    assert.match(vulkanik.sent.reply[0], /Merapi|level/i);

    const vulkanikSalah = ctx('vulkanik gunung buntu');
    await handle(vulkanikSalah.ctx);
    assert.match(vulkanikSalah.sent.reply[0], /❌/);

    const banjir = ctx('banjir jbd');
    await handle(banjir.ctx);
    assert.match(banjir.sent.reply[0], /Cengkareng|Jakarta/i);

    const hotspot = ctx('hotspot');
    await handle(hotspot.ctx);
    assert.ok(hotspot.sent.reply[0].length > 10);

    const pemadaman = ctx('pemadaman');
    await handle(pemadaman.ctx);
    assert.ok(pemadaman.sent.reply[0].length > 10);
  } finally {
    globalThis.fetch = fetchAsli;
  }
});

test('bencana: .cuacadetail & .udara (premium untuk detail)', async () => {
  const fetchAsli = pasangMock();
  try {
    const { ctx: c, sent } = ctx('cuacadetail Sukabumi', { isPremium: false });
    await handle(c);
    assert.equal(sent.premium.length, 1);

    const cuaca = ctx('cuacadetail Sukabumi');
    await handle(cuaca.ctx);
    assert.match(cuaca.sent.reply[0], /Sukabumi|Cerah/i);

    const udara = ctx('udara Sukabumi');
    await handle(udara.ctx);
    assert.match(udara.sent.reply[0], /PM|Baik|UV/i);
  } finally {
    globalThis.fetch = fetchAsli;
  }
});

test('bencana: layanan mati → pesan Indonesia', async () => {
  const fetchAsli = globalThis.fetch;
  globalThis.fetch = /** @type {any} */ (async () => ({ status: 500, ok: false, text: async () => '', json: async () => ({}) }));
  try {
    const { ctx: c, sent } = ctx('gempa');
    await handle(c);
    assert.match(sent.reply[0], /❌|tidak bisa dihubungi/i);
  } finally {
    globalThis.fetch = fetchAsli;
  }
});
