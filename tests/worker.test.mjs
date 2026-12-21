import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { runInNewContext } from 'node:vm';

function bundle() {
  const cwd = mkdtempSync(join(tmpdir(), 'paperbender-worker-'));
  try {
    const dir = join(cwd, 'dist/paperbender/browser');
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, 'index.html'), '<html></html>');
    const script = fileURLToPath(new URL('../scripts/build-arvan-worker.mjs', import.meta.url));
    execFileSync(process.execPath, [script], { cwd });
    return readFileSync(join(cwd, 'dist/paperbender-arvan-edge.js'), 'utf8');
  } finally {
    rmSync(cwd, { force: true, recursive: true });
  }
}

function worker(source) {
  let listener;
  runInNewContext(source, {
    URL, Response,
    addEventListener(type, handler) {
      assert.equal(type, 'fetch');
      listener = handler;
    },
  });
  return (path, init) => {
    const request = new Request('https://example.invalid/api/edge/' + path, init);
    let response;
    listener({ request, respondWith(promise) { response = promise; } });
    return response;
  };
}

const sample = {
  playerName: 'Test', commanderId: 'fan_gust', mode: '1p', difficulty: 'hard',
  durationSeconds: 100, tacticalScore: 2000, playerUnitsFolded: 10,
  enemyUnitsCrumpled: 3, objectiveControlSeconds: 10,
};
const post = (call, changes = {}) =>
  call('score', { method: 'POST', body: JSON.stringify({ ...sample, ...changes }) });

for (const [name, source] of [
  ['proxy', readFileSync(new URL('../edge/worker.js', import.meta.url), 'utf8')],
  ['bundled', bundle()],
]) {
  test(name + ': OPTIONS, empty board and daily API', async () => {
    const call = worker(source);
    const preflight = await call('score', { method: 'OPTIONS' });
    assert.equal(preflight.status, 204);
    assert.match(preflight.headers.get('access-control-allow-methods'), /POST/);
    assert.deepEqual(await (await call('leaderboard')).json(), []);
    const response = await call('daily');
    assert.equal(response.status, 200);
    assert.match(response.headers.get('content-type'), /application\/json/);
    const daily = await response.json();
    assert.equal(daily.source, 'edge');
    assert.equal(daily.bestScore, 0);
    for (const field of ['title', 'id', 'description']) assert.ok(daily[field].length);
  });

  test(name + ': rejects malformed or inconsistent input without inserting', async () => {
    const call = worker(source);
    assert.equal((await call('score', { method: 'POST', body: '{' })).status, 400);
    for (const invalid of [
      { durationSeconds: 4 }, { durationSeconds: 3601 }, { tacticalScore: -1 },
      { tacticalScore: 9000 }, { playerUnitsFolded: 501 },
      { enemyUnitsCrumpled: -1 }, { objectiveControlSeconds: 106 },
    ]) {
      const response = await post(call, invalid);
      assert.equal(response.status, 422);
      assert.equal(typeof (await response.json()).error, 'string');
    }
    assert.deepEqual(await (await call('leaderboard')).json(), []);
  });

  test(name + ': score mapping, personal difficulty buckets, daily best and top 20', async () => {
    const call = worker(source);
    const first = await post(call);
    assert.equal(first.status, 200);
    assert.deepEqual(await first.json(), {
      saved: true, source: 'edge', isNewRecord: true, bestScore: 2000,
    });
    const lower = await post(call, { tacticalScore: 500 });
    assert.equal((await lower.json()).isNewRecord, false);
    await post(call, { difficulty: 'easy', tacticalScore: 700 });
    const easy = await (await call('leaderboard?difficulty=easy')).json();
    assert.equal(easy.length, 1);
    const { createdAt, ...entry } = easy[0];
    assert.ok(Number.isInteger(createdAt));
    assert.deepEqual(entry, {
      playerName: 'Test', commanderId: 'fan_gust', score: 700,
      difficulty: 'easy', durationSeconds: 100,
    });
    assert.equal((await (await call('daily')).json()).bestScore, 2000);
    for (let i = 1; i <= 21; i++) await post(call, { tacticalScore: i });
    for (const path of ['leaderboard', 'leaderboard?difficulty=hard']) {
      const rows = await (await call(path)).json();
      assert.equal(rows.length, 20);
      const scores = rows.map(r => r.score);
      assert.deepEqual(scores, [...scores].sort((a, b) => b - a));
      assert.equal(scores[0], 2000);
      assert.equal(scores.includes(700), path === 'leaderboard');
    }
  });
}
