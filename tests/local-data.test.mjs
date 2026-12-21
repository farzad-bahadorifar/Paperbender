import { test, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import {
  readScores, saveMatch, languageStore, mutedStore, playerNameStore,
} from '../src/app/services/local-data.ts';

const original = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
const key = 'paperbender_scores';
const history = 'kaghazafzar_history_v1';
const flat = 'kaghazafzar_leaderboard_v1';
const grouped = 'kaghazafzar_leaderboard_v2';
const best = 'kaghazafzar_best_v1';
const summary = {
  mode: '1p', difficulty: 'hard', diffMult: 1.3, victory: true,
  durationSeconds: 100, playerUnitsFolded: 10, enemyUnitsFolded: 9,
  enemyUnitsCrumpled: 7, playerUnitsCrumpled: 4, objectiveControlSeconds: 25,
  enemyObjectiveControlSeconds: 2, tacticalScore: 2200, commanderId: 'fan_gust',
};
const previous = { ...summary, timestamp: 100, playerName: 'الف' };
const row = { playerName: 'الف', commanderId: 'fan_gust', difficulty: 'hard',
  durationSeconds: 100, score: 2200, createdAt: 101 };
let data;
let storage;

beforeEach(() => {
  data = new Map();
  storage = {
    getItem: k => data.get(k) ?? null,
    setItem: (k, v) => data.set(k, v),
  };
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: storage });
});

afterEach(() => {
  if (original) Object.defineProperty(globalThis, 'localStorage', original);
  else delete globalThis.localStorage;
});

test('both legacy layouts, best and full history survive migration and a later save', () => {
  const easy = { ...row, difficulty: 'easy', score: 900 };
  const normal = { ...row, difficulty: 'normal', score: 1500 };
  const old = [previous, { ...previous, timestamp: 50, tacticalScore: 500 }];
  data.set(history, JSON.stringify(old));
  data.set(flat, JSON.stringify([row, easy]));
  data.set(grouped, JSON.stringify({ easy: [], normal: [normal], hard: [row] }));
  data.set(best, '3000');
  const originals = new Map(data);
  const expected = { best: 3000, history: old, leaderboard: { easy: [easy], normal: [normal], hard: [row] } };
  assert.deepEqual(readScores(), expected);
  assert.deepEqual(JSON.parse(data.get(key)), { schemaVersion: 1, data: expected });
  assert.deepEqual(readScores(), expected);
  assert.deepEqual(saveMatch(summary, 'ب'), { saved: true, bestScore: 3000, isNewRecord: false });
  assert.deepEqual(readScores().history.slice(1), old);
  assert.equal(readScores().leaderboard.hard.length, 2);
  assert.equal(readScores().best, 3000);
  for (const [k, v] of originals) assert.equal(data.get(k), v);
});

test('flat table alone recovers missing best and keeps each difficulty', () => {
  data.set(flat, JSON.stringify([row, { ...row, difficulty: 'easy', score: 700 }]));
  assert.equal(readScores().best, 2200);
  assert.deepEqual(readScores().leaderboard.hard, [row]);
  assert.equal(readScores().leaderboard.easy[0].score, 700);
});

test('migration keeps all rows even if merged bucket exceeds normal limit', () => {
  data.set(flat, JSON.stringify([row]));
  data.set(grouped, JSON.stringify({ easy: [], normal: [],
    hard: Array.from({ length: 15 }, (_, i) => ({ ...row, createdAt: i })) }));
  assert.equal(readScores().leaderboard.hard.length, 16);
  assert.equal(readScores().leaderboard.hard.length, 16);
});

test('history alone recovers best and normal saves retain newest 20 and top 15', () => {
  data.set(history, JSON.stringify([previous]));
  assert.equal(readScores().best, 2200);
  for (let i = 0; i < 21; i++) {
    assert.equal(saveMatch({ ...summary, tacticalScore: 3000 + i }, 'ب').saved, true);
  }
  const scores = readScores();
  assert.equal(scores.history.length, 20);
  assert.equal(scores.history[0].tacticalScore, 3020);
  assert.equal(scores.leaderboard.hard.length, 15);
  assert.equal(scores.leaderboard.hard.at(-1).score, 3006);
  assert.equal(scores.best, 3020);
});

for (const [name, k, raw] of [
  ['malformed history', history, '{'],
  ['invalid history row', history, '[{}]'],
  ['invalid bucket', grouped, '{"easy":{},"normal":[],"hard":[]}'],
  ['invalid flat score', flat, JSON.stringify([{ ...row, score: 'bad' }])],
  ['unknown version', key, '{"schemaVersion":2,"data":{}}'],
  ['corrupt snapshot', key, '{"schemaVersion":1,"data":null}'],
]) {
  test(name + ' cannot be overwritten by defaults or a new match', () => {
    data.set(best, '5000');
    data.set(k, raw);
    const before = new Map(data);
    assert.equal(readScores(), null);
    assert.equal(saveMatch(summary, 'ب').saved, false);
    assert.deepEqual(data, before);
  });
}

test('quota failure allows legacy reads, retry and atomic rejection of later saves', () => {
  data.set(history, JSON.stringify([previous]));
  const set = storage.setItem;
  const fail = () => { throw new Error('quota'); };
  storage.setItem = fail;
  assert.deepEqual(readScores().history, [previous]);
  assert.equal(saveMatch(summary, 'ب').saved, false);
  assert.equal(data.has(key), false);
  storage.setItem = set;
  const recovered = readScores();
  assert.deepEqual(recovered.history, [previous]);
  assert.ok(data.has(key));
  storage.setItem = fail;
  assert.equal(saveMatch({ ...summary, tacticalScore: 9000 }, 'ب').saved, false);
  assert.deepEqual(readScores(), recovered);
});

test('first save migrates in one write and checks the value read back', () => {
  data.set(history, JSON.stringify([previous]));
  let writes = 0;
  storage.setItem = (k, raw) => {
    writes++;
    const snapshot = JSON.parse(raw);
    assert.deepEqual(snapshot.data.history[1], previous);
    data.set(k, '{"schemaVersion":9}');
  };
  assert.equal(saveMatch(summary, 'ب').saved, false);
  assert.equal(writes, 1);
  assert.equal(data.get(history), JSON.stringify([previous]));
  assert.equal(data.get(key), '{"schemaVersion":9}');
});

test('blocked storage and silently dropped writes never report success', () => {
  storage.getItem = () => { throw new Error('blocked'); };
  assert.equal(saveMatch(summary, 'ب').saved, false);
  assert.equal(languageStore.get(), 'fa');
  assert.equal(data.size, 0);
  storage.getItem = () => null;
  storage.setItem = () => {};
  assert.equal(saveMatch(summary, 'ب').saved, false);
});

test('preferences migrate independently and clearing a name does not resurrect it', () => {
  data.set('kaghazafzar_player_name_v1', 'الف');
  data.set('kaghazafzar_lang_v1', 'en');
  data.set('paperbender_muted', 'true');
  assert.equal(languageStore.get(), 'en');
  assert.equal(mutedStore.get(), true);
  assert.equal(playerNameStore.get(), 'الف');
  assert.equal(playerNameStore.set(''), true);
  assert.equal(playerNameStore.get(), '');
  assert.equal(data.get('kaghazafzar_player_name_v1'), 'الف');
  data.set('paperbender_language', '{"schemaVersion":9}');
  assert.equal(languageStore.set('fa'), false);
  assert.equal(data.get('paperbender_language'), '{"schemaVersion":9}');
});
