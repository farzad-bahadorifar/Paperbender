import { test } from 'node:test';
import assert from 'node:assert/strict';
import '@angular/compiler';
import { signal } from '@angular/core';
import { App } from '../src/app/app.ts';
import { KaghazAfzarEngine } from '../src/app/game/engine.ts';
import { I18nService } from '../src/app/services/i18n.service.ts';

function deferred() {
  let resolve;
  let reject;
  const promise = new Promise((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

async function flushMicrotasks() {
  await Promise.resolve();
  await Promise.resolve();
}

function createLeaderboardHarness(fetchLeaderboard) {
  return Object.assign(Object.create(App.prototype), {
    mode: signal('1p'),
    difficulty: signal('normal'),
    leaderboardLoading: signal(false),
    leaderboardFilter: signal('all'),
    leaderboardEntries: signal([]),
    leaderboardSource: signal('local'),
    leaderboardRequestSeq: 0,
    showHelpModal: signal(false),
    showLeaderboardModal: signal(true),
    wasPlayingBeforeModal: false,
    edgeService: { fetchLeaderboard },
  });
}

function createSaveHarness(submitMatchScore) {
  const app = Object.assign(Object.create(App.prototype), {
    mode: signal('1p'),
    difficulty: signal('normal'),
    i18n: { lang: signal('en') },
    p1Commander: signal('fan_gust'),
    p2Commander: signal('archive_stamp'),
    hud: signal(null),
    saveState: signal({ status: 'idle', isNewRecord: false, source: 'local' }),
    endSummary: signal(null),
    saveRequestSeq: 0,
    showHelpModal: signal(false),
    showLeaderboardModal: signal(false),
    isPortraitMobile: signal(false),
    playerName: signal(''),
    dailyNote: signal(null),
    edgeService: {
      submitMatchScore,
      async fetchDailyDeskRule() {
        return null;
      },
    },
  });
  app.engine = new KaghazAfzarEngine(() => app.syncHudNow());
  app.startMatch();
  return app;
}

function finishMatch(app, loserSide) {
  app.engine.bases[loserSide].hp = 0;
  app.engine.update(0.01);
  app.syncHudNow();
}

test('leaderboard ignores stale response when filter switches rapidly (PB-06)', async () => {
  const pending = new Map();
  const app = createLeaderboardHarness((filter) => {
    const d = deferred();
    pending.set(filter, d);
    return d.promise;
  });

  const easyEntries = [{ playerName: 'EasyP', commanderId: 'fan_gust', difficulty: 'easy', score: 100, durationSeconds: 60, createdAt: 1 }];
  const hardEntries = [{ playerName: 'HardP', commanderId: 'ink_spring', difficulty: 'hard', score: 900, durationSeconds: 50, createdAt: 2 }];

  app.loadLeaderboard('easy');
  assert.equal(app.leaderboardFilter(), 'easy');
  assert.equal(app.leaderboardLoading(), true);

  app.loadLeaderboard('hard');
  assert.equal(app.leaderboardFilter(), 'hard');
  assert.equal(app.leaderboardLoading(), true);

  pending.get('hard').resolve({ entries: hardEntries, source: 'local' });
  await flushMicrotasks();

  assert.deepEqual(app.leaderboardEntries(), hardEntries);
  assert.equal(app.leaderboardSource(), 'local');
  assert.equal(app.leaderboardLoading(), false);

  // Late response from the previous 'easy' request must not overwrite 'hard'.
  pending.get('easy').resolve({ entries: easyEntries, source: 'edge' });
  await flushMicrotasks();

  assert.equal(app.leaderboardFilter(), 'hard');
  assert.deepEqual(app.leaderboardEntries(), hardEntries);
  assert.equal(app.leaderboardSource(), 'local');
  assert.equal(app.leaderboardLoading(), false);
});

test('closing leaderboard invalidates in-flight request and clears loading', async () => {
  const req = deferred();
  const app = createLeaderboardHarness(() => req.promise);

  app.loadLeaderboard('normal');
  assert.equal(app.leaderboardLoading(), true);

  app.closeLeaderboard();
  assert.equal(app.leaderboardLoading(), false);

  req.resolve({
    entries: [{ playerName: 'Late', commanderId: 'archive_stamp', difficulty: 'normal', score: 500, durationSeconds: 40, createdAt: 3 }],
    source: 'edge',
  });
  await flushMicrotasks();

  assert.deepEqual(app.leaderboardEntries(), []);
  assert.equal(app.leaderboardSource(), 'local');
  assert.equal(app.leaderboardLoading(), false);
});

test('leaderboard fetch rejection terminates loading with empty local list', async () => {
  const req = deferred();
  const app = createLeaderboardHarness(() => req.promise);

  app.loadLeaderboard('easy');
  req.reject(new Error('network error'));
  await flushMicrotasks();

  assert.deepEqual(app.leaderboardEntries(), []);
  assert.equal(app.leaderboardSource(), 'local');
  assert.equal(app.leaderboardLoading(), false);
});

test('save failure surfaces error without new-record flag and retry resubmits exact summary', async () => {
  const calls = [];
  const results = [
    () => Promise.resolve({ saved: false, isNewRecord: true, bestScore: 0, source: 'local' }),
    () => Promise.resolve({ saved: true, isNewRecord: true, bestScore: 1500, source: 'local' }),
  ];

  const app = createSaveHarness((summary) => {
    calls.push(summary);
    return results.shift()();
  });

  finishMatch(app, 'enemy');
  assert.equal(app.saveState().status, 'saving');
  await flushMicrotasks();

  assert.deepEqual(app.saveState(), { status: 'error', isNewRecord: false, source: 'local' });
  assert.equal(calls.length, 1);

  // Repeated HUD sync must not auto-resubmit.
  app.syncHudNow();
  assert.equal(calls.length, 1);

  // Explicit retry resubmits the exact same summary object.
  app.retrySaveScore();
  assert.equal(app.saveState().status, 'saving');
  // Duplicate retry while already saving must be ignored.
  app.retrySaveScore();
  assert.equal(calls.length, 2);
  assert.equal(calls[1], calls[0]);

  await flushMicrotasks();
  assert.deepEqual(app.saveState(), { status: 'saved', isNewRecord: true, source: 'local' });

  // Retry after successful save must be ignored.
  app.retrySaveScore();
  assert.equal(calls.length, 2);
});

test('rejected save promise enters error state and can recover via retry', async () => {
  const calls = [];
  const app = createSaveHarness((summary) => {
    calls.push(summary);
    if (calls.length === 1) return Promise.reject(new Error('storage failure'));
    return Promise.resolve({ saved: true, isNewRecord: false, bestScore: 1200, source: 'local' });
  });

  finishMatch(app, 'enemy');
  await flushMicrotasks();

  assert.deepEqual(app.saveState(), { status: 'error', isNewRecord: false, source: 'local' });

  app.retrySaveScore();
  await flushMicrotasks();

  assert.deepEqual(app.saveState(), { status: 'saved', isNewRecord: false, source: 'local' });
  assert.equal(calls.length, 2);
  assert.equal(calls[1], calls[0]);
});

test('late save resolution after restart does not overwrite new match state', async () => {
  const first = deferred();
  let count = 0;
  const app = createSaveHarness(() => {
    count++;
    if (count === 1) return first.promise;
    return Promise.resolve({ saved: true, isNewRecord: false, bestScore: 1000, source: 'local' });
  });

  finishMatch(app, 'enemy');
  assert.equal(app.saveState().status, 'saving');

  app.restartMatch();
  assert.deepEqual(app.saveState(), { status: 'idle', isNewRecord: false, source: 'local' });

  first.resolve({ saved: false, isNewRecord: false, bestScore: 0, source: 'local' });
  await flushMicrotasks();

  assert.deepEqual(app.saveState(), { status: 'idle', isNewRecord: false, source: 'local' });
});

test('i18n copy uses transparent local labels and avoids infrastructure or offline jargon', () => {
  const i18n = new I18nService();
  const forbidden = /آروان|arvan|پردازش لبه|\bedge\b|آفلاین|\boffline\b/i;

  for (const lang of ['fa', 'en']) {
    i18n.lang.set(lang);
    const dict = i18n.t();
    for (const [key, value] of Object.entries(dict)) {
      assert.equal(forbidden.test(value), false, `${lang}.${key} contains forbidden wording: ${value}`);
    }
  }

  i18n.lang.set('fa');
  assert.equal(i18n.t().leaderboardTitle, 'رکوردهای این دستگاه');
  assert.equal(i18n.t().endSavedLocal, 'ذخیره شد روی این دستگاه');
  assert.equal(i18n.t().endNewRecord, 'رکورد شخصی جدید!');
  assert.equal(i18n.t().endSaveFailed, 'ذخیره رکورد ناموفق بود');
  assert.equal(i18n.t().retrySaveBtn, 'تلاش مجدد');

  i18n.lang.set('en');
  assert.equal(i18n.t().leaderboardTitle, 'Local Records');
  assert.equal(i18n.t().endSavedLocal, 'Saved on this device');
  assert.equal(i18n.t().endNewRecord, 'New Personal Best!');
  assert.equal(i18n.t().endSaveFailed, 'Failed to save score');
  assert.equal(i18n.t().retrySaveBtn, 'Retry');
});
