// Test metrics counter: akumulasi, snapshot datar, reset.
import test from 'node:test';
import assert from 'node:assert/strict';
import { count, metricSnapshot, resetMetrics } from '../../src/infrastructure/metrics/metrics.js';

test.afterEach(resetMetrics);

test('count mengakumulasi per nama', () => {
  count('messages.received');
  count('messages.received');
  count('errors.processing', 3);
  const s = metricSnapshot();
  assert.equal(s['messages.received'], 2);
  assert.equal(s['errors.processing'], 3);
});

test('snapshot adalah salinan — mutasi tidak merusak counter', () => {
  count('a');
  const s = metricSnapshot();
  s.a = 999;
  assert.equal(metricSnapshot().a, 1);
});

test('reset mengosongkan semua', () => {
  count('x');
  resetMetrics();
  assert.deepEqual(metricSnapshot(), {});
});