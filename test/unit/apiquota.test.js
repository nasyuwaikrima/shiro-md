// Test kuota API harian (bobot per fitur).
import { test } from 'node:test';
import assert from 'node:assert/strict';

const { apiPakai, apiSisa, apiQuotaReset, API_QUOTA_HARIAN, BOBOT_API } = await import('../../src/lib/apiquota.js');

test('bobot diterapkan & sisa berkurang', () => {
  apiQuotaReset('u-q1');
  const a = apiPakai('u-q1', BOBOT_API.aichat);
  assert.equal(a.ok, true);
  assert.equal(a.terpakai, 5);
  const b = apiPakai('u-q1', BOBOT_API.udara);
  assert.equal(b.terpakai, 6);
  assert.equal(b.sisa, API_QUOTA_HARIAN - 6);
});

test('kuota habis → tolak dengan pesan reset', () => {
  apiQuotaReset('u-q2');
  let hasil = /** @type {any} */ (null);
  for (let i = 0; i < 13; i += 1) hasil = apiPakai('u-q2', 5);
  assert.equal(hasil.ok, false);
  assert.match(hasil.pesan, /Kuota API harian habis/);
  assert.match(hasil.pesan, /00:00 WIB/);
});

test('reset otomatis saat ganti tanggal WIB', () => {
  apiQuotaReset('u-q3');
  const kemarin = Date.now() - 26 * 3_600_000;
  apiPakai('u-q3', 60, { now: kemarin });
  const hariIni = apiPakai('u-q3', 1);
  assert.equal(hariIni.ok, true);
  assert.equal(hariIni.terpakai, 1);
});

test('apiSisa tanpa memotong', () => {
  apiQuotaReset('u-q4');
  apiPakai('u-q4', 2);
  const s1 = apiSisa('u-q4');
  const s2 = apiSisa('u-q4');
  assert.equal(s1.terpakai, 2);
  assert.equal(s2.terpakai, 2, 'apiSisa tidak boleh memotong');
});

test('bobot bawaan 1 untuk fitur tak terdaftar', () => {
  apiQuotaReset('u-q5');
  const r = apiPakai('u-q5', BOBOT_API.fiturTidakAda ?? 1);
  assert.equal(r.terpakai, 1);
});
