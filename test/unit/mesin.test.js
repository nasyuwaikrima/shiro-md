// Test lib mesin eksternal (rute + generator OCR/Whisper).
import { test } from 'node:test';
import assert from 'node:assert/strict';

const m = await import('../../src/lib/mesin.js');

test('haversine: Jakarta-Surabaya & Jakarta-Bandung', () => {
  const jktSby = m.haversineKm(-6.2, 106.8, -7.25, 112.75);
  assert.ok(jktSby > 655 && jktSby < 680, `got ${jktSby}`);
  const jktBdg = m.haversineKm(-6.2, 106.8, -6.9176, 107.6191);
  assert.ok(jktBdg > 115 && jktBdg < 126, `got ${jktBdg}`);
});

test('ruteCek: fallback haversine bila OSRM mati', async () => {
  const mockMati = async () => { throw new Error('koneksi putus'); };
  const r = await m.ruteCek({
    asalLat: -6.2, asalLon: 106.8, tujuanLat: -7.25, tujuanLon: 112.75,
    namaAsal: 'Jakarta', namaTujuan: 'Surabaya', fetchImpl: mockMati,
  });
  assert.match(r.teks, /Jakarta.*Surabaya/);
  assert.match(r.teks, /haversine/);
});

test('ruteCek: pakai OSRM bila tersedia (mock)', async () => {
  const mock = async (url) => {
    assert.match(String(url), /router\.project-osrm\.org/);
    return { status: 200, json: async () => ({ routes: [{ distance: 783_000 }] }) };
  };
  const r = await m.ruteCek({
    asalLat: -6.2, asalLon: 106.8, tujuanLat: -7.25, tujuanLon: 112.75, fetchImpl: mock,
  });
  assert.equal(r.jarakKm, 783);
  assert.match(r.teks, /OSRM/);
});

test('ocrPerintah: builder & validasi', () => {
  const r = m.ocrPerintah('/tmp/foto.jpg', { bahasa: 'ind+eng' });
  assert.match(r.perintah, /tesseract "\/tmp\/foto\.jpg"/);
  assert.match(r.perintah, /-l ind\+eng/);
  assert.match(r.teks, /apt install tesseract/);
  assert.throws(() => m.ocrPerintah(''), /wajib diisi/);
  assert.throws(() => m.ocrPerintah('/tmp/x.jpg', { bahasa: 'klingon' }), /tidak dikenal/);
});

test('whisperPerintah: builder & validasi', () => {
  const r = m.whisperPerintah('/tmp/audio.mp3', { model: 'small' });
  assert.match(r.perintah, /whisper "\/tmp\/audio\.mp3" --model small/);
  assert.match(r.perintah, /--language id/);
  assert.match(r.teks, /openai-whisper/);
  assert.throws(() => m.whisperPerintah(''), /wajib diisi/);
  assert.throws(() => m.whisperPerintah('/tmp/a.mp3', { model: 'gpt-5' }), /tidak dikenal/);
});
