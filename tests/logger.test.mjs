import { test } from 'node:test';
import assert from 'node:assert/strict';
import { logger } from '../src/app/services/logger.ts';
import { readScores } from '../src/app/services/local-data.ts';
import { EdgeService } from '../src/app/services/edge.service.ts';

function replace(t, key, value) {
  const original = Object.getOwnPropertyDescriptor(globalThis, key);
  Object.defineProperty(globalThis, key, { configurable: true, value });
  t.after(() => {
    if (original) Object.defineProperty(globalThis, key, original);
    else delete globalThis[key];
  });
}

test('storage and HTTP failures log metadata only, retaining the local fallback', async t => {
  const lines = [];
  t.mock.method(console, 'warn', line => lines.push(line));
  replace(t, 'localStorage', { getItem() { throw new Error('private-detail'); } });
  assert.equal(readScores(), null);
  replace(t, 'window', { setTimeout, clearTimeout, __PAPERBENDER_EDGE_URL__: 'https://example.invalid' });
  t.mock.method(globalThis, 'fetch', async () => new Response('private-detail', { status: 503 }));
  const result = await new EdgeService().fetchLeaderboard();
  assert.deepEqual(result, { source: 'local', entries: [] });
  assert.equal(lines.join('').includes('private-detail'), false);
  const logs = lines.map(line => JSON.parse(line));
  assert.deepEqual(logs.map(row => row.event), [
    'storage.read_failed', 'edge.leaderboard_failed', 'storage.read_failed',
  ]);
  assert.equal(logs[1].httpStatus, 503);
  assert.ok(logs.every(row => row.level === 'warn' && Number.isFinite(Date.parse(row.timestamp))));
});

test('bootstrap failures use error level and a broken console does not interrupt execution', t => {
  const output = t.mock.method(console, 'error', () => {});
  logger.error('app.bootstrap_failed');
  const row = JSON.parse(output.mock.calls[0].arguments[0]);
  assert.equal(row.level, 'error');
  assert.equal(row.event, 'app.bootstrap_failed');
  t.mock.method(console, 'warn', () => { throw new Error('unavailable'); });
  assert.doesNotThrow(() => logger.warn('storage.read_failed'));
});
